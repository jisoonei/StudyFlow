"""Run inside the candidate network only. The API never needs migration credentials."""
import os
import secrets
import sys

from alembic import command
from alembic.config import Config
from alembic.script import ScriptDirectory
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import make_url


def require(ok, msg):
    if not ok:
        raise SystemExit(msg)


def verify(conn, head):
    require(conn.execute(text("SELECT version_num FROM alembic_version")).scalars().all()
            == [head], "Unexpected schema revision")
    names = set(conn.exec_driver_sql(
        "SELECT trigger_name FROM information_schema.triggers "
        "WHERE trigger_schema=DATABASE() AND event_object_table='sessions'"
    ).scalars())
    require(names == {"sf_day_insert", "sf_day_update", "sf_day_delete"},
            "Missing or unexpected session trigger")
    require("ix_sessions_active_time" in {
        i["name"] for i in inspect(conn).get_indexes("sessions")
    }, "Missing session index")
    # Compare each user/day pair, including unexpected nonzero derived rows.
    mismatch = conn.exec_driver_sql("""
        SELECT 1 FROM (
          SELECT user_id, (timestamp DIV 86400000) +
            ((timestamp MOD 86400000)>=57600000) AS day_no, duration AS delta
          FROM sessions WHERE user_id IS NOT NULL AND timestamp>=0
            AND duration>0 AND deleted_at IS NULL
          UNION ALL SELECT user_id, day_no, -minutes FROM study_days
        ) d GROUP BY user_id, day_no HAVING SUM(delta)<>0 LIMIT 1
    """).first()
    require(mismatch is None, "Daily totals mismatch")


def migrate(url):
    # Only a fresh candidate can be targeted. Reject any remote host.
    require(url.host == "127.0.0.1" and url.username == "root"
            and not url.query, "Use local candidate database only")
    cfg = Config("alembic.ini")
    head = ScriptDirectory.from_config(cfg).get_current_head()
    engine = create_engine(url, hide_parameters=True)
    with engine.connect() as conn:
        require(conn.scalar(text("SELECT CURRENT_USER()")) in ("root@localhost", "root@127.0.0.1"),
                "Expected local migration identity")
        tables = set(inspect(conn).get_table_names())
        require("alembic_version" in tables, "Not a StudyFlow backup")
        version = conn.execute(text("SELECT version_num FROM alembic_version")).scalars().all()
        require(version in (["c3d6e9f12a45"], ["b21700000001"], ["b22000000001"], ["b22300000001"], ["b22500000001"], [head]), "Unsupported backup version")
        from app.models import Base
        expected = set(Base.metadata.tables) | {"alembic_version"}
        if version != [head]:
            expected -= {"chat_archives", "push_targets", "push_receipts"}
        if version not in (["b22000000001"], ["b22300000001"], ["b22500000001"], [head]):
            expected.discard("organizers")
        if version == ["c3d6e9f12a45"]:
            expected -= {"user_identities", "task_create_receipts", "write_receipts", "study_days"}
        require(tables == expected, "Incomplete or unexpected source schema")
        counts = {t: conn.exec_driver_sql(f"SELECT COUNT(*) FROM `{t}`").scalar_one()
                  for t in tables}
    command.upgrade(cfg, "head")
    with engine.connect() as conn:
        verify(conn, head)
        # A restored trigger may refer to a user that only existed on the source.
        # Recreate only our verified set, from the pinned migration, before API startup.
        if version in (["b21700000001"], ["b22000000001"], ["b22300000001"], ["b22500000001"], [head]):
            require(head == "b22600000001", "Review trigger definitions for new revision")
            revision = ScriptDirectory.from_config(cfg).get_revision("b21700000001")
            for action, sql in revision.module.trigger_statements(True):
                conn.exec_driver_sql(f"DROP TRIGGER sf_day_{action}")
                conn.exec_driver_sql(sql)
        require(conn.exec_driver_sql(
            "SELECT COUNT(*) FROM information_schema.triggers WHERE trigger_schema=DATABASE() "
            "AND event_object_table='sessions' AND definer=CURRENT_USER()"
        ).scalar_one() == 3, "Unexpected trigger owner")
        for table, count in counts.items():
            actual = conn.exec_driver_sql(f"SELECT COUNT(*) FROM `{table}`").scalar_one()
            require(actual == count or (table == "collections" and count <= actual <= count + counts["subjects"]),
                    "Row count changed during migration")
    print(f"PASS {version[0]} -> {head}, row counts and daily totals")


def probe(url):
    require(url.username != "root" and url.host == "db" and url.database == "studyflow"
            and url.port == 3306 and dict(url.query) == {"charset": "utf8mb4"},
            "Unexpected candidate application URL")
    check_writes(url)


def check_writes(url):
    with create_engine(url, hide_parameters=True).connect() as conn:
        user = "sf" + secrets.token_hex(4)
        uid = conn.execute(text("INSERT INTO users(username,password_hash,created_at) "
                                "VALUES(:u,'disabled',1)"), {"u": user}).lastrowid
        for sql, expected in (
            ("INSERT INTO sessions(user_id,duration,timestamp,title) VALUES(:u,12,1700000000000,'probe')", 12),
            ("UPDATE sessions SET duration=24 WHERE user_id=:u", 24),
            ("DELETE FROM sessions WHERE user_id=:u", 0),
        ):
            conn.execute(text(sql), {"u": uid})
            require(conn.scalar(text("SELECT SUM(minutes) FROM study_days WHERE user_id=:u"),
                                {"u": uid}) == expected, "Trigger probe failed")
        conn.rollback()
        require(conn.scalar(text("SELECT COUNT(*) FROM users WHERE id=:u"), {"u": uid}) == 0,
                "Probe rollback failed")
    print("PASS application write and rollback")


if __name__ == "__main__":
    if sys.argv[1:] == ["migrate"]:
        secret = sys.stdin.readline().strip()
        require(secret.isalnum() and secret.isascii(), "Expected init-env.sh password")
        os.environ["DATABASE_URL"] = f"mysql+pymysql://root:{secret}@127.0.0.1:3306/studyflow"
        migrate(make_url(os.environ["DATABASE_URL"]))
    elif sys.argv[1:] == ["probe"]:
        probe(make_url(os.environ["DATABASE_URL"]))
    else:
        raise SystemExit("Expected migrate or probe")
