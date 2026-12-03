"""pytest 基线：导入 app 前把数据库指向临时 SQLite 文件，不碰开发库。"""

import os
import tempfile

_TMP_DIR = tempfile.mkdtemp(prefix="studyflow-test-")
_DB_PATH = os.path.join(_TMP_DIR, "test.db").replace("\\", "/")
os.environ["DATABASE_URL"] = f"sqlite:///{_DB_PATH}"
os.environ.pop("CORS_ORIGINS", None)

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture
def user(client):
    """注册一个随机账号并返回 (token, username)。"""
    import uuid

    username = f"u_{uuid.uuid4().hex[:10]}"
    r = client.post("/api/auth/register", json={"username": username, "password": "pass123456"})
    assert r.status_code == 201, r.text
    token = r.json()["token"]
    return {"Authorization": f"Bearer {token}"}, username


@pytest.fixture
def user2(client):
    import uuid

    username = f"u_{uuid.uuid4().hex[:10]}"
    r = client.post("/api/auth/register", json={"username": username, "password": "pass123456"})
    assert r.status_code == 201, r.text
    token = r.json()["token"]
    return {"Authorization": f"Bearer {token}"}, username
