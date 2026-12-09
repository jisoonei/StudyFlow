"""数据库连接与会话管理。

本地默认 SQLite（backend/app/studyflow.db），生产通过 DATABASE_URL 环境变量
指向云托管 MySQL；Alembic 迁移与运行时共用同一连接配置。
"""

import os

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

BASE_DIR = os.path.dirname(os.path.abspath(__file__))


def _default_sqlite_url() -> str:
    # 数据库文件固定在 backend/app/ 目录下，避免受启动时工作目录影响
    return f"sqlite:///{os.path.join(BASE_DIR, 'studyflow.db')}"


# 优先读取 DATABASE_URL（含 alembic、测试）；未设置时回落到本地 SQLite
SQLALCHEMY_DATABASE_URL = os.environ.get("DATABASE_URL") or _default_sqlite_url()

_connect_args = {}
_engine_kwargs = {}
if SQLALCHEMY_DATABASE_URL.startswith("sqlite"):
    # SQLite 默认不允许跨线程共享连接；FastAPI 每请求一个会话，需关闭该校验
    _connect_args["check_same_thread"] = False
else:
    # 云数据库/连接代理常主动断开空闲连接（如 TiDB Cloud Starter 建议 ≤5 分钟），
    # 取连接前预检 + 定期回收，避免拿到失效连接
    _engine_kwargs.update(pool_pre_ping=True, pool_recycle=300)

engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args=_connect_args, **_engine_kwargs
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """所有 ORM 模型的基类。"""


def get_db():
    """FastAPI 依赖：为每个请求提供独立数据库会话。"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
