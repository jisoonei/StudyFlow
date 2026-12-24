"""Run in disposable SQLite files only, never use a configured application database."""
import os
import sqlite3
import subprocess
import sys
import tempfile
from pathlib import Path


for rev in ("d4b8f1c7a2e9", "f1a05b300001", "b21600000001", "b21700000001", "b22000000001","b22300000001","b22500000001"):
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp)/"old.db"
        env = dict(os.environ, DATABASE_URL="sqlite:///"+str(path))
        def upgrade(target):
            subprocess.run([sys.executable, "-m", "alembic", "upgrade", target], env=env, check=True)
        upgrade(rev)
        with sqlite3.connect(path) as db:
            db.execute("INSERT INTO sessions (user_id, duration, timestamp) VALUES (1,12,57599999),(1,18,57600000),(NULL,15,1)")
            db.execute("INSERT INTO tasks (id,user_id,title,status,created_at,planned_minutes) VALUES(1,1,'read','todo',1,30)")
            db.execute("INSERT INTO reminders (id,user_id,title,time,days,enabled) VALUES(1,1,'review','12:00','[]',1)")
            if rev.startswith("f"):
                db.execute("INSERT INTO task_create_receipts (user_id,request_id,digest,task_id,created_at) VALUES(1,'abc','xyz',1,1)")
            if rev.startswith("b"):
                db.execute("INSERT INTO write_receipts (user_id,kind,request_id,digest,target) VALUES(1,'task','abc','xyz',1)")
            if rev=="b22000000001":
                db.execute("INSERT INTO subjects(id,user_id,name,color) VALUES(1,1,'Reading','#A78BDC'),(2,2,'Reading','#A78BDC')")
                db.execute("INSERT INTO collections(id,user_id,name,created_at) VALUES(42,1,'Focus',1)")
                db.execute("UPDATE tasks SET subject_id=1, collection_id=42 WHERE id=1")
                db.execute("UPDATE sessions SET subject_id=1 WHERE user_id=1")
                db.execute("UPDATE sessions SET task_id=1 WHERE duration=12")
        upgrade("head")
        with sqlite3.connect(path) as db:
            assert db.execute("SELECT version_num FROM alembic_version").fetchall()==[("b22600000001",)]
            assert db.execute("SELECT day_no,minutes FROM study_days ORDER BY day_no").fetchall()==[(0,12),(1,18)]
            if rev=="b22000000001":
                assert db.execute("SELECT archived FROM subjects").fetchall()==[(0,),(0,)]
                assert db.execute("SELECT duration,collection_name_snapshot FROM sessions WHERE user_id=1 ORDER BY duration").fetchall()==[(12,"Focus"),(18,"Reading")]
                assert db.execute("SELECT COUNT(*) FROM collections WHERE name='Reading'").fetchone()==(2,)
            db.execute("UPDATE sessions SET user_id=1 WHERE user_id IS NULL")
            assert db.execute("SELECT minutes FROM study_days WHERE day_no=0").fetchone()==(27,)
            assert db.execute("SELECT title,subject_id FROM tasks").fetchall()==[("read",1 if rev=="b22000000001" else None)]
            assert db.execute("SELECT title FROM reminders").fetchall()==[("review",)]
            assert db.execute("SELECT count(*) FROM task_create_receipts WHERE task_id=1").fetchone()[0]==int(rev.startswith("f"))
            assert db.execute("SELECT count(*) FROM write_receipts WHERE target=1").fetchone()[0]==int(rev.startswith("b"))
        print("PASS",rev)
