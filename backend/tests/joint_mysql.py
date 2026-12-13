"""Run only inside the disposable MySQL 8 service of the mysql CI job."""

import os
import secrets
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Barrier
from uuid import uuid4

from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

ROOT = Path(__file__).resolve().parents[1]


def main():
    url = make_url(os.environ["DATABASE_URL"])
    if not (
        os.getenv("GITHUB_ACTIONS") == "true"
        and os.getenv("GITHUB_JOB") == "mysql"
        and url.host == "127.0.0.1"
        and url.database == "studyflow"
        and url.drivername == "mysql+pymysql"
        and url.port == 3306
    ):
        raise RuntimeError("requires disposable CI service")
    admin = create_engine(url)
    source = "joint_" + uuid4().hex
    restored = "restore_" + uuid4().hex
    with admin.connect() as conn:
        assert conn.scalar(text("SELECT VERSION()")).startswith("8.")
        for name in (source, restored):
            conn.execute(text(f"CREATE DATABASE {name} CHARACTER SET utf8mb4"))
    os.environ.update(
        TASK_CREATE_V1="true",
        TASK_RECEIPT_SECRET=secrets.token_hex(32),
        STUDYFLOW_SECRET=secrets.token_hex(32),
    )
    for name in (restored, source):
        os.environ["DATABASE_URL"] = url.set(database=name).render_as_string(
            hide_password=False
        )
        subprocess.run(
            [sys.executable, "-m", "alembic", "upgrade", "head"], cwd=ROOT, check=True
        )
    sys.path.insert(0, str(ROOT))
    from app.database import engine
    from app.main import app
    from fastapi.testclient import TestClient

    path = "/api/v1/task-requests"
    with TestClient(app) as client:

        def register():
            response = client.post(
                "/api/v1/auth/register",
                json={"username": "u" + uuid4().hex[:8], "password": "Test12345"},
            )
            assert response.status_code == 201
            return {"Authorization": "Bearer " + response.json()["token"]}

        a, b = register(), register()
        with engine.connect() as conn:
            ids_in_fixture = (
                conn.execute(text("SELECT id FROM users ORDER BY id")).scalars().all()
            )
        assert len(ids_in_fixture) == 2
        os.environ["TASK_CREATE_USER_IDS"] = str(ids_in_fixture[0])
        data = {
            "title": "学习计划",
            "plannedMinutes": 30,
            "clientRequestId": str(uuid4()),
        }
        barrier = Barrier(8, timeout=15)

        def create(_):
            barrier.wait()
            return client.post(path, headers=a, json=data)

        with ThreadPoolExecutor(max_workers=8) as workers:
            responses = list(workers.map(create, range(8)))
        assert sorted(r.status_code for r in responses) == [200] * 7 + [201]
        ids = {r.json()["taskId"] for r in responses}
        assert len(ids) == 1
        task = ids.pop()
        assert (
            client.post(
                path, headers=a, json={**data, "plannedMinutes": 31}
            ).status_code
            == 409
        )
        header = {"X-Task-Request-Id": data["clientRequestId"]}
        assert client.get(path, headers={**b, **header}).status_code == 404

        # Logical snapshot of the three related tables in one consistent read.
        from app.models import User, Task, TaskCreateReceipt

        target = create_engine(url.set(database=restored))
        with engine.begin() as src, target.begin() as dst:
            assert src.scalar(text("SELECT count(*) FROM tasks")) == 1
            assert src.scalar(text("SELECT count(*) FROM task_create_receipts")) == 1
            assert src.scalar(text("SELECT count(*) FROM sessions")) == 0
            for model in (User, Task, TaskCreateReceipt):
                table = model.__table__
                rows = [dict(r) for r in src.execute(table.select()).mappings()]
                dst.execute(table.insert(), rows)
        assert client.delete(f"/api/v1/tasks/{task}", headers=a).status_code == 204
        assert client.post(path, headers=a, json=data).json()["status"] == "deleted"
        from sqlalchemy.orm import sessionmaker
        from app.database import get_db

        sessions = sessionmaker(target)

        def recovered():
            with sessions() as session:
                yield session

        app.dependency_overrides[get_db] = recovered
        try:
            receipt = client.get(path, headers={**a, **header}).json()
            assert receipt == {"taskId": task, "status": "todo", "replayed": True}
            assert client.post(path, headers=a, json=data).json() == receipt
            assert len(client.get("/api/v1/tasks", headers=a).json()) == 1
            assert client.get("/api/v1/sessions", headers=a).json() == []
        finally:
            app.dependency_overrides.clear()
            target.dispose()
    print("MYSQL_JOINT_8_REPLAY_RESTORE_OK")


if __name__ == "__main__":
    main()
