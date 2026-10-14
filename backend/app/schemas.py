"""Pydantic 请求/响应模型。

JSON 字段沿用前端原契约的 camelCase 命名（如 dailyGoal / subjectId），
从而让前端页面改动最小化（仅 bigint → number）。
"""

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class SubjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, alias_generator=to_camel, populate_by_name=True)

    id: int
    name: str
    color: str
    daily_goal: int | None = None


class SubjectCreate(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    name: str
    color: str
    daily_goal: int | None = None


class SessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, alias_generator=to_camel, populate_by_name=True)

    id: int
    subject_id: int | None = None
    duration: int
    notes: str | None = None
    timestamp: int


class SessionCreate(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    subject_id: int | None = None  # None = 专注记录（不绑科目）
    duration: int
    notes: str | None = None


class GoalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, alias_generator=to_camel, populate_by_name=True)

    daily_minutes: int


class GoalSet(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    daily_minutes: int


class ProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, alias_generator=to_camel, populate_by_name=True)

    name: str
    signature: str | None = None
    avatar: str | None = None


class ProfileSet(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    name: str | None = None
    signature: str | None = None
    avatar: str | None = None


class StatsOut(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    streak: int
    total_today: int
    total_week: int


class CollectionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, alias_generator=to_camel, populate_by_name=True)

    id: int
    name: str
    created_at: int


class CollectionCreate(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    name: str


class CollectionRename(BaseModel):
    name: str


class TaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, alias_generator=to_camel, populate_by_name=True)

    id: int
    title: str
    description: str | None = None
    planned_minutes: int
    actual_minutes: int | None = None
    status: str
    collection_id: int | None = None
    created_at: int
    completed_at: int | None = None


class TaskCreate(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    title: str
    description: str | None = None
    planned_minutes: int
    collection_id: int | None = None


class TaskUpdate(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    title: str | None = None
    description: str | None = None
    planned_minutes: int | None = None
    collection_id: int | None = None


class TaskComplete(BaseModel):
    """actual_seconds 用秒是为了精确换算实际时长。"""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    actual_seconds: float


class RegisterIn(BaseModel):
    username: str
    password: str


class LoginIn(BaseModel):
    username: str
    password: str


class AuthOut(BaseModel):
    token: str
    username: str


class MeOut(BaseModel):
    username: str
