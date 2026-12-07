"""MySQL 8 兼容性回归：DDL 必须能在 MySQL 方言下编译且离线迁移可生成。

不需要本机安装 MySQL；真实 MySQL 迁移与启动由 CI 的 mysql/container job 覆盖。
"""

import os
import subprocess
import sys
from pathlib import Path

from sqlalchemy.dialects import mysql
from sqlalchemy.schema import CreateTable

from app import models  # noqa: F401  # 注册全部模型
from app.database import Base

BACKEND_DIR = Path(__file__).resolve().parents[1]
MYSQL_URL = "mysql+pymysql://user:pass@127.0.0.1:3306/studyflow?charset=utf8mb4"


def test_metadata_compiles_for_mysql():
    dialect = mysql.dialect()
    for table in Base.metadata.sorted_tables:
        CreateTable(table).compile(dialect=dialect)


def test_alembic_offline_sql_for_mysql():
    env = os.environ.copy()
    env["DATABASE_URL"] = MYSQL_URL
    result = subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head", "--sql"],
        cwd=BACKEND_DIR,
        env=env,
        capture_output=True,
        text=True,
        timeout=60,
    )
    assert result.returncode == 0, result.stderr
    assert "CREATE TABLE" in result.stdout
    assert "VARCHAR" in result.stdout
