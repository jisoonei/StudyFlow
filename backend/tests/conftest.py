"""pytest 基线：导入 app 前把数据库指向临时 SQLite 文件，不碰开发库。

测试库结构由 Alembic 迁移创建，与生产走同一条建表路径。
"""

import os
import tempfile

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_TMP_DIR = tempfile.mkdtemp(prefix="studyflow-test-")
_DB_PATH = os.path.join(_TMP_DIR, "test.db").replace("\\", "/")
# Opt-in only for the dedicated disposable GitHub-hosted CI MySQL service.
# Never reuse an arbitrary inherited URL (including real deployment databases).
if os.environ.get("STUDYFLOW_TEST_MYSQL") == "1":
    expected = "mysql+pymysql://root:root@127.0.0.1:3306/studyflow_ai_ci?charset=utf8mb4"
    if (os.environ.get("GITHUB_ACTIONS") != "true" or
            os.environ.get("RUNNER_ENVIRONMENT") != "github-hosted" or
            os.environ.get("DATABASE_URL") != expected):
        raise RuntimeError("MySQL tests require the dedicated disposable CI database")
else:
    os.environ["DATABASE_URL"] = f"sqlite:///{_DB_PATH}"
os.environ.pop("CORS_ORIGINS", None)

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient

from app.main import app


def _alembic_config() -> Config:
    config = Config(os.path.join(_BACKEND_DIR, "alembic.ini"))
    config.set_main_option("script_location", os.path.join(_BACKEND_DIR, "alembic"))
    return config


@pytest.fixture(scope="session", autouse=True)
def migrated_database():
    """用 Alembic 建测试库（等价于生产启动前的 upgrade head）。"""
    command.upgrade(_alembic_config(), "head")


@pytest.fixture(scope="session")
def client(migrated_database):
    with TestClient(app) as c:
        yield c


@pytest.fixture
def user(client):
    """注册一个随机账号并返回 (token, username)。"""
    import uuid

    username = f"u_{uuid.uuid4().hex[:8]}"
    r = client.post("/api/auth/register", json={"username": username, "password": "pass123456"})
    assert r.status_code == 201, r.text
    token = r.json()["token"]
    return {"Authorization": f"Bearer {token}"}, username


@pytest.fixture
def user2(client):
    import uuid

    username = f"u_{uuid.uuid4().hex[:8]}"
    r = client.post("/api/auth/register", json={"username": username, "password": "pass123456"})
    assert r.status_code == 201, r.text
    token = r.json()["token"]
    return {"Authorization": f"Bearer {token}"}, username
