"""Exercise the d4 -> f1 path on scratch SQLite files only, never the c3 -> b6 fork."""
from contextlib import closing
import os
from pathlib import Path
import sqlite3
import subprocess
import sys

import pytest

ROOT = Path(__file__).resolve().parents[1]
C3 = "c3d6e9f12a45"
D4 = "d4b8f1c7a2e9"
F1 = "f1a05b300001"


def migrate(path, action, revision):
    # A new process prevents reuse of the session fixture's cached engine.
    env = dict(os.environ, DATABASE_URL="sqlite:///" + path.as_posix())
    subprocess.run(
        [sys.executable, "-m", "alembic", action, revision],
        cwd=ROOT, env=env, check=True, timeout=60,
    )


def backup(source, dest):
    assert source.is_file() and not dest.exists()
    with closing(sqlite3.connect(source)) as src, closing(sqlite3.connect(dest)) as dst:
        src.backup(dst)


def snapshot(path, revision):
    with closing(sqlite3.connect(path)) as db:
        assert db.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
        assert not db.execute("PRAGMA foreign_key_check").fetchall()
        assert db.execute("SELECT version_num FROM alembic_version").fetchall() == [(revision,)]
        tables = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        assert ("user_identities" in tables) == (revision in (D4, F1))
        assert ("task_create_receipts" in tables) == (revision == F1)
        assert db.execute("SELECT sum(duration) FROM sessions WHERE deleted_at IS NULL").fetchone() == (7,)
        return sorted(db.iterdump())


def test_joint_upgrade_and_snapshot_restore(tmp_path):
    live = tmp_path / "fixture.db"
    migrate(live, "upgrade", C3)
    with closing(sqlite3.connect(live)) as db:
        db.executescript("""
            INSERT INTO users VALUES (1,'first','fixture',1),(2,'second','fixture',1);
            INSERT INTO tasks (id,user_id,title,planned_minutes,status,created_at)
              VALUES (1,1,'保留任务',7,'done',1),(2,2,'待办',15,'todo',1);
            INSERT INTO sessions (user_id,duration,timestamp,client_id,task_id,deleted_at)
              VALUES (1,7,1,'task:1',1,NULL),(2,9,2,'removed',NULL,3);
        """)
    baseline = snapshot(live, C3)
    backup(live, tmp_path / "before-wechat.db")
    migrate(live, "upgrade", D4)
    with closing(sqlite3.connect(live)) as db:
        db.executescript("""
            INSERT INTO user_identities (user_id,provider,external_id,created_at)
              VALUES (1,'wechat','FixtureA',1),(2,'wechat','fixturea',2);
        """)
    identities = snapshot(live, D4)
    backup(live, tmp_path / "before-receipts.db")
    migrate(live, "upgrade", F1)
    with closing(sqlite3.connect(live)) as db:
        assert db.execute("SELECT user_id,external_id FROM user_identities ORDER BY user_id").fetchall() == [
            (1, "FixtureA"), (2, "fixturea")
        ]
        with db:
            db.executemany(
                "INSERT INTO task_create_receipts (user_id,request_id,digest,task_id,created_at) VALUES (?,?,?,?,1)",
                [(i, "b" * 32, "a" * 64, i) for i in (1, 2)],
            )
    full = snapshot(live, F1)
    archive = tmp_path / "joint.db"
    backup(live, archive)
    restored = tmp_path / "recovered.db"
    backup(archive, restored)
    assert snapshot(restored, F1) == full
    # On a recovered copy, delete a task and reuse its ID. Old receipts must stay detached.
    with closing(sqlite3.connect(restored)) as db:
        db.executescript("""
            DELETE FROM tasks WHERE id=2;
            INSERT INTO tasks (id,user_id,title,planned_minutes,status,created_at)
              VALUES (2,1,'另一任务',10,'todo',2);
        """)
        assert db.execute("SELECT user_id,task_id FROM task_create_receipts ORDER BY user_id").fetchall() == [
            (1, 1), (2, None)
        ]
        with pytest.raises(sqlite3.IntegrityError, match="UNIQUE"):
            db.execute("INSERT INTO task_create_receipts SELECT * FROM task_create_receipts WHERE user_id=2")
    # Only exercise destructive downgrades on a separate sacrificial clone.
    clone = tmp_path / "downgrade.db"
    backup(archive, clone)
    migrate(clone, "downgrade", D4)
    assert snapshot(clone, D4) == identities == snapshot(tmp_path / "before-receipts.db", D4)
    migrate(clone, "downgrade", C3)
    assert snapshot(clone, C3) == baseline == snapshot(tmp_path / "before-wechat.db", C3)
    assert snapshot(live, F1) == full == snapshot(archive, F1)
