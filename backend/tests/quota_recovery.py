"""Run in a fresh interpreter. Never open an existing application database."""
from contextlib import contextmanager
from multiprocessing import get_context
import os
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
CTX = get_context("spawn")
NOW = 1800000000000


@contextmanager
def sandbox(mysql):
    if not mysql:
        with TemporaryDirectory() as tmp:
            os.environ["DATABASE_URL"] = "sqlite:///" + str(Path(tmp) / "quota.db")
            yield
        return

    from sqlalchemy import create_engine, text
    from sqlalchemy.engine import make_url

    url = make_url(os.environ.get("DATABASE_URL", "sqlite://"))
    if not (
        os.getenv("GITHUB_ACTIONS") == "true" and os.getenv("GITHUB_JOB") == "mysql"
        and url.drivername == "mysql+pymysql" and url.database == "studyflow"
        and url.host == "127.0.0.1" and url.port == 3306 and not url.query
    ):
        raise RuntimeError("MySQL requires the disposable mysql CI job")
    admin = create_engine(url)
    name = "quota_" + uuid4().hex
    try:
        with admin.connect() as conn:
            if not conn.scalar(text("SELECT VERSION()")).startswith("8."):
                raise RuntimeError("Expected MySQL 8")
            conn.execute(text(f"CREATE DATABASE {name} CHARACTER SET utf8mb4"))
            try:
                os.environ["DATABASE_URL"] = url.set(database=name).render_as_string(
                    hide_password=False
                )
                yield
            finally:
                conn.execute(text(f"DROP DATABASE {name}"))
    finally:
        admin.dispose()


def ledger(now=NOW):
    from app.database import SessionLocal
    from app.quota import Ledger, Policy, Verified, DAY

    policy = Policy(enabled=True, expires_ms=NOW + 3 * DAY, free=1, account_cap=4,
                    site_cap=3, minute_cap=3, rewards=True, daily_grants=2,
                    per_grant_cap=1, net_ecpm=30000, share_bps=5000, worst_cost=10)
    return Ledger(SessionLocal, policy, clock=lambda: now,
                  verifier=lambda key: Verified(key, 1, now))


def worker(action, index, barrier, out):
    from app.database import engine
    db = ledger()
    # Each process imports the app and establishes an independent connection.
    with engine.connect():
        pass
    barrier.wait(timeout=40)
    if action == "credit":
        result = db.grant(1, "same-event")
    elif action == "claim":
        result = db.reserve(1, "same-request", "a" * 64)
    elif action == "settle":
        result = db.settle(1, "same-request")
    elif action == "budget":
        result = db.reserve(index + 2, "shared-key", "b" * 64)
    else:
        raise ValueError(action)
    out.put(result.status)
    engine.dispose()


def race(action, expected):
    from collections import Counter
    barrier = CTX.Barrier(8)
    out = CTX.Queue()
    children = [CTX.Process(target=worker, args=(action, i, barrier, out)) for i in range(8)]
    try:
        for child in children:
            child.start()
        for child in children:
            child.join(timeout=60)
            assert child.exitcode == 0, (action, child.exitcode)
        counts = Counter(out.get(timeout=5) for _ in children)
        assert counts == expected, (action, counts)
        print(action, dict(counts), flush=True)
    finally:
        for child in children:
            if child.is_alive():
                child.kill()
                child.join()
        out.close()


def interrupt(phase):
    from sqlalchemy import event
    from app.database import engine
    db = ledger()
    if phase == "before":
        # The INSERT has been flushed; the database has not committed it.
        event.listen(engine, "commit", lambda conn: os._exit(71))
    result = db.reserve(1, "crash", "c" * 64)
    assert result.status == "reserved"
    # Simulate loss of the response after the durable commit.
    os._exit(72)


def crash(phase, code):
    child = CTX.Process(target=interrupt, args=(phase,))
    child.start()
    child.join(timeout=30)
    if child.is_alive():
        child.kill()
        child.join()
        raise TimeoutError(phase)
    assert child.exitcode == code, (phase, child.exitcode)


def check():
    from alembic import command
    from alembic.config import Config
    from sqlalchemy import select
    from app.database import engine, SessionLocal
    from app.models import QuotaEvent, User
    from app.quota import Balance, DAY

    try:
        command.upgrade(Config("alembic.ini"), "head")
        with SessionLocal.begin() as session:
            for uid in range(1, 10):
                session.add(User(id=uid, username=f"demo{uid}", password_hash="fixture", created_at=NOW))

        crash("before", 71)
        assert ledger().balance(1) == Balance(1, 0, False)
        crash("after", 72)
        db = ledger()
        assert db.balance(1) == Balance(0, 0, True)
        assert db.reserve(1, "crash", "c"*64).status == "duplicate"
        assert db.reserve(1, "new", "a"*64).status == "busy"
        assert db.settle(1, "crash").status == "settled"
        print("PASS rollback before commit and replay after commit", flush=True)

        race("credit", {"credited": 1, "duplicate": 7})
        race("claim", {"reserved": 1, "duplicate": 7})
        race("settle", {"settled": 1, "unchanged": 7})
        assert db.balance(1) == Balance(0, 0, False)
        race("budget", {"reserved": 1, "cap": 7})
        with SessionLocal() as session:
            entries = session.scalars(select(QuotaEvent)).all()
            assert len(entries) == 4
            assert sum(r.units for r in entries) == -2
            pending, = [r for r in entries if r.state == "held"]
            uid = pending.user_id
        tomorrow = ledger(NOW + DAY)
        assert tomorrow.reserve(uid, "next", "d"*64).status == "busy"
        assert tomorrow.grant(1, "same-event").status == "duplicate"
        print("PASS ledger totals, midnight pending and receipt replay")
    finally:
        engine.dispose()


if __name__ == "__main__":
    if not __debug__ or sys.argv[1:] not in ([], ["--mysql"]):
        raise SystemExit("Run with assertions and optionally --mysql")
    os.chdir(ROOT)
    with sandbox("--mysql" in sys.argv):
        check()
