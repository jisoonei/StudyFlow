"""Isolated SQLite rehearsal. Requires a full clone containing the pinned old app."""
import os
import secrets
import shutil
import sqlite3
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = "863a7dfe1b5fbc8c6f8a087012ec443ef1d630a0"
REV = "b6a000000001"
MIGRATION = f"alembic/versions/{REV}_task_create_receipts.py"

# Execute old and candidate code in separate interpreters. No live credentials
# or filesystem paths from the caller's deployment environment are needed.
CHECK = """
import os, sys
from fastapi.testclient import TestClient
from app.main import app

phase = sys.argv[1]
path = "/api/v1/task-requests"
data = {"title":"second","plannedMinutes":25,"clientRequestId":os.environ["TEST_UUID"]}
with TestClient(app) as c:
    login = "register" if phase=="old" else "login"
    r = c.post("/api/v1/auth/"+login, json={"username":"test06","password":"Test12345"})
    assert r.is_success, r.status_code
    h = {"Authorization":"Bearer "+r.json()["token"]}
    if phase=="old":
        assert c.post("/api/v1/tasks",json={"title":"first","plannedMinutes":30},headers=h).status_code==201
    if phase in ("new","replay"):
        res=c.post(path,json=data,headers=h)
        assert res.status_code==(201 if phase=="new" else 200), res.status_code
        assert res.json()["taskId"]==2
    else:
        assert c.get(path+"/capability",headers=h).status_code==404
    tasks=c.get("/api/v1/tasks",headers=h).json()
    assert sorted(t["title"] for t in tasks)==(["first"] if phase=="old" else ["first","second"])
    assert c.get("/api/v1/sessions",headers=h).json()==[]
    assert not any("wechat" in p or "/auth/bind" in p for p in app.openapi()["paths"])
"""


def main():
    from uuid import uuid4

    with tempfile.TemporaryDirectory() as scratch:
        temp = Path(scratch)
        old = temp / "backend"
        bundle = temp / "baseline.zip"
        subprocess.run(["git", "archive", "--format=zip", "-o", str(bundle), BASE, "backend"],
                       cwd=ROOT.parent, check=True)
        shutil.unpack_archive(bundle, temp)
        db = temp / "fixture.db"
        env = dict(os.environ, DATABASE_URL="sqlite:///" + str(db),
                   TASK_RECEIPT_SECRET=secrets.token_hex(32), TEST_UUID=str(uuid4()),
                   TASK_CREATE_USER_IDS="1", STUDYFLOW_SECRET=secrets.token_hex(32))
        for phase, cwd in [("old",old),("new",ROOT),("rollback",old),("replay",ROOT)]:
            if phase=="rollback":
                shutil.copy2(ROOT / MIGRATION, old / MIGRATION)
            env["TASK_CREATE_V1"] = "true" if phase in ("new","replay") else "false"
            subprocess.run([sys.executable,"-m","alembic","upgrade","head"], cwd=cwd,env=env,check=True)
            subprocess.run([sys.executable,"-c",CHECK,phase],cwd=cwd,env=env,check=True)
            with sqlite3.connect(db) as con:
                assert con.execute("SELECT version_num FROM alembic_version").fetchall()==[
                    ("c3d6e9f12a45" if phase=="old" else REV,)]
                tables={r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
                assert "user_identities" not in tables
                if phase!="old":
                    assert con.execute("SELECT count(*) FROM task_create_receipts").fetchone()==(1,)
            print(phase,"OK")


if __name__=="__main__":
    main()
