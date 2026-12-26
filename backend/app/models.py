"""SQLAlchemy ORM 模型。

字段对应前端契约，bigint/Principal 已转换为常规类型：
- id / duration / timestamp / planned_minutes 用 int（timestamp 为毫秒）
- user_id 关联 users 表，实现多用户数据隔离。
  旧数据 user_id 为空，首个注册用户时会归到其名下（见 main.register）。
"""

from uuid import uuid4

from sqlalchemy import (
    Index,
    BigInteger,
    Boolean,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from .database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(20), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[int] = mapped_column(BigInteger, nullable=False)


class UserIdentity(Base):
    """第三方身份绑定：provider = password / wechat，external_id 为 openid 等。

    约束：
    - unique(provider, external_id)：同一微信 openid 只能指向一个账号；
      external_id 在 MySQL 使用 utf8mb4_bin，保证 openid 大小写敏感精确匹配。
    - unique(user_id, provider)：一个账号同一 provider 只保留一条身份。
    """

    __tablename__ = "user_identities"
    __table_args__ = (
        UniqueConstraint("provider", "external_id", name="uq_user_identities_provider_external"),
        UniqueConstraint("user_id", "provider", name="uq_user_identities_user_provider"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", name="fk_user_identities_user"), index=True, nullable=False
    )
    provider: Mapped[str] = mapped_column(String(20), nullable=False)
    external_id: Mapped[str] = mapped_column(
        # MySQL 排序规则默认不区分大小写，openid 必须按二进制精确比较
        String(64).with_variant(String(64, collation="utf8mb4_bin"), "mysql"),
        nullable=False,
    )
    created_at: Mapped[int] = mapped_column(BigInteger, nullable=False)


class Subject(Base):
    __tablename__ = "subjects"
    archived: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default="0")

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int | None] = mapped_column(Integer, index=True, nullable=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    color: Mapped[str] = mapped_column(String(20), nullable=False, default="#FFB7C5")
    daily_goal: Mapped[int | None] = mapped_column(Integer, nullable=True)


class StudySession(Base):
    """学习事件（唯一时长来源）。表名沿用 sessions，字段按契约 v1 增量扩展。"""

    __tablename__ = "sessions"
    # client_id 由客户端生成，同一用户下重复提交只记一条；NULL 不参与唯一（SQLite/MySQL 均允许）
    __table_args__ = (
        UniqueConstraint("user_id", "client_id", name="uq_sessions_user_client"),
        Index("ix_sessions_active_time", "user_id", "deleted_at", "timestamp"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int | None] = mapped_column(Integer, index=True, nullable=True)
    collection_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    collection_name_snapshot: Mapped[str | None] = mapped_column(String(100), nullable=True)
    # subject_id 为空 = 专注记录（不绑科目）
    subject_id: Mapped[int | None] = mapped_column(Integer, index=True, nullable=True)
    task_id: Mapped[int | None] = mapped_column(Integer, index=True, nullable=True)
    title: Mapped[str | None] = mapped_column(String(255), nullable=True)  # 标题快照，任务删除后历史仍可读
    duration: Mapped[int] = mapped_column(Integer, nullable=False)  # 分钟
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    timestamp: Mapped[int] = mapped_column(BigInteger, nullable=False)  # 毫秒时间戳（= occurredAt）
    client_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    deleted_at: Mapped[int | None] = mapped_column(BigInteger, nullable=True)  # 软删除墓碑
    updated_at: Mapped[int | None] = mapped_column(BigInteger, nullable=True)  # 修正时长时间
    created_at: Mapped[int | None] = mapped_column(BigInteger, nullable=True)  # 服务端入库时间


class Goal(Base):
    __tablename__ = "goal"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int | None] = mapped_column(Integer, index=True, nullable=True)
    daily_minutes: Mapped[int] = mapped_column(Integer, nullable=False)


class Profile(Base):
    __tablename__ = "profile"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int | None] = mapped_column(Integer, index=True, nullable=True)
    name: Mapped[str] = mapped_column(String(50), nullable=False)
    signature: Mapped[str | None] = mapped_column(String(255), nullable=True)  # 个性签名
    avatar: Mapped[str | None] = mapped_column(String(16), nullable=True)  # 头像（emoji）


class Collection(Base):
    __mapper_args__ = {"batch": False}
    """待办集合：用户自命名，把同科目/同类型的任务归到一起。"""

    __tablename__ = "collections"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int | None] = mapped_column(Integer, index=True, nullable=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    created_at: Mapped[int] = mapped_column(BigInteger, nullable=False)


class Task(Base):
    """学习计划任务。

    status: todo（待办）/ done（已完成，进入历史记录）
    planned_minutes: 设定时长（分钟），不限制下限
    actual_minutes: 实际完成分钟数，待办完成的全部记录
    """

    __tablename__ = "tasks"
    subject_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    version: Mapped[str] = mapped_column(String(32), server_default="0")
    __mapper_args__ = {"batch": False,"version_id_col": version, "version_id_generator": lambda _: uuid4().hex}


    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int | None] = mapped_column(Integer, index=True, nullable=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    timer_mode: Mapped[str] = mapped_column(String(8), default="down", server_default="down")
    planned_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    actual_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="todo")
    collection_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    created_at: Mapped[int] = mapped_column(BigInteger, nullable=False)
    completed_at: Mapped[int | None] = mapped_column(BigInteger, nullable=True)


class Reminder(Base):
    """站内提醒（网页仅站内提示，小程序订阅消息逐次授权）。

    time: "HH:MM"；days: 生效的星期列表（0=周一 … 6=周日），存 JSON。
    """

    __tablename__ = "reminders"
    version: Mapped[str] = mapped_column(String(32), server_default="0")
    __mapper_args__ = {"version_id_col": version, "version_id_generator": lambda _: uuid4().hex}


    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int | None] = mapped_column(Integer, index=True, nullable=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    time: Mapped[str] = mapped_column(String(5), nullable=False)
    days: Mapped[list[int]] = mapped_column(JSON, nullable=False, default=list)
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class ExamCountdown(Base):
    """复习 / 考试倒计时；date 为毫秒时间戳。"""

    __tablename__ = "exam_countdowns"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int | None] = mapped_column(Integer, index=True, nullable=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    date: Mapped[int] = mapped_column(BigInteger, nullable=False)


class SummaryPreference(Base):
    """历史分类展示偏好；每用户一行，user_id 即主键。"""

    __tablename__ = "summary_preferences"

    user_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    categories: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)



class WriteReceipt(Base):
    __tablename__ = "write_receipts"
    __table_args__ = (Index("ix_receipt_target", "user_id", "kind", "target"),)

    user_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    kind: Mapped[str] = mapped_column(String(16), primary_key=True)
    request_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    digest: Mapped[str] = mapped_column(String(64))
    target: Mapped[int | None] = mapped_column(Integer, nullable=True)

class TaskCreateReceipt(Base):
    __tablename__ = "task_create_receipts"

    user_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    request_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    digest: Mapped[str] = mapped_column(String(64))
    task_id: Mapped[int | None] = mapped_column(
        ForeignKey("tasks.id", ondelete="SET NULL"), index=True
    )
    created_at: Mapped[int] = mapped_column(BigInteger)



class StudyDay(Base):
    """Derived by sessions triggers. Never written by API endpoints."""
    __tablename__ = "study_days"
    user_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    day_no: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    minutes: Mapped[int] = mapped_column(BigInteger)


class Organizer(Base):
    """One versioned snapshot per account, independent of browser storage keys."""
    __tablename__ = "organizers"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    revision: Mapped[int] = mapped_column(Integer, nullable=False)
    payload: Mapped[dict] = mapped_column(JSON, nullable=False)


# SQLite can recycle the largest deleted rowid. A historical reference must
# never point at a newly created task or collection (including assistant writes).
from sqlalchemy import event, func, select


@event.listens_for(Task, "before_insert")
@event.listens_for(Collection, "before_insert")
def _retain_history_ids(mapper, connection, target):
    if connection.dialect.name != "sqlite" or target.id is not None:
        return
    column = StudySession.task_id if isinstance(target, Task) else StudySession.collection_id
    high = connection.scalar(select(func.max(column))) or 0
    if high:
        target.id = max(high, connection.scalar(select(func.max(type(target).id))) or 0) + 1


class ChatArchive(Base):
    __tablename__ = "chat_archives"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    revision: Mapped[int] = mapped_column(Integer)
    epoch: Mapped[int] = mapped_column(Integer)
    threads: Mapped[list] = mapped_column(JSON)


class PushTarget(Base):
    __tablename__ = "push_targets"
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    channel: Mapped[str] = mapped_column(String(12))
    zone: Mapped[str] = mapped_column(String(64))
    data: Mapped[dict] = mapped_column(JSON)
    created: Mapped[int] = mapped_column(BigInteger)


class PushReceipt(Base):
    __tablename__ = "push_receipts"
    key: Mapped[str] = mapped_column(String(64), primary_key=True)
    created: Mapped[int] = mapped_column(BigInteger, index=True)
