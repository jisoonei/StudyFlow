"""数据库连接与会话管理。

SQLite 起步，后续可无缝切换 PostgreSQL（只需改 DATABASE_URL）。
"""

import os

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

# 数据库文件固定在 backend/app/ 目录下，避免受启动时工作目录影响
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SQLALCHEMY_DATABASE_URL = f"sqlite:///{os.path.join(BASE_DIR, 'studyflow.db')}"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    # SQLite 默认不允许跨线程共享连接；FastAPI 每请求一个会话，需关闭该校验
    connect_args={"check_same_thread": False},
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
