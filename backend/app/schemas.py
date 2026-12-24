"""Pydantic 请求/响应模型。

JSON 字段沿用前端原契约的 camelCase 命名（如 dailyGoal / subjectId），
从而让前端页面改动最小化（仅 bigint → number）。
"""

from typing import Literal
from pydantic import UUID4, BaseModel, ConfigDict, model_validator
from pydantic.alias_generators import to_camel


class SubjectOut(BaseModel):
    archived: bool = False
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
    collection_id: int | None = None
    collection_name_snapshot: str | None = None
    model_config = ConfigDict(from_attributes=True, alias_generator=to_camel, populate_by_name=True)

    id: int
    subject_id: int | None = None
    task_id: int | None = None
    title: str | None = None
    duration: int
    notes: str | None = None
    timestamp: int  # 旧字段（= occurredAt），前端过渡期仍在读取
    occurred_at: int | None = None
    deleted_at: int | None = None

    @model_validator(mode="after")
    def _fill_occurred_at(self):
        # 数据库列名为 timestamp，契约 v1 对外字段为 occurredAt
        if self.occurred_at is None:
            self.occurred_at = self.timestamp
        return self


class SessionCreate(BaseModel):
    collection_id: int | None = None
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    subject_id: int | None = None  # None = 专注记录（不绑科目）
    task_id: int | None = None
    title: str | None = None
    duration: int
    notes: str | None = None
    client_id: str | None = None  # 幂等键；NULL 不参与唯一约束
    occurred_at: int | None = None  # 毫秒时间戳，缺省用服务端当前时间


class SessionDurationUpdate(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    duration: int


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
    timer_mode: Literal["up", "down"] = "down"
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
    timer_mode: Literal["up", "down"] = "down"
    subject_id: int | None = None
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    title: str
    description: str | None = None
    planned_minutes: int
    collection_id: int | None = None


class TaskUpdate(BaseModel):
    timer_mode: Literal["up", "down"] = "down"
    subject_id: int | None = None
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    title: str | None = None
    description: str | None = None
    planned_minutes: int | None = None
    collection_id: int | None = None


class TaskComplete(BaseModel):
    """actual_seconds 用秒是为了精确换算实际时长。"""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    actual_seconds: float


class ReminderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, alias_generator=to_camel, populate_by_name=True)

    id: int
    title: str
    time: str
    days: list[int]
    message: str | None = None
    enabled: bool


class ReminderCreate(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    title: str
    time: str
    days: list[int] = []
    message: str | None = None
    enabled: bool = True


class ReminderUpdate(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    title: str | None = None
    time: str | None = None
    days: list[int] | None = None
    message: str | None = None
    enabled: bool | None = None


class CountdownOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, alias_generator=to_camel, populate_by_name=True)

    id: int
    name: str
    date: int


class CountdownCreate(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    name: str
    date: int


class PreferenceSummary(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    categories: list[str] = []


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


class WechatLoginIn(BaseModel):
    """小程序登录：code 可选（云托管 callContainer 场景由 header 提供 openid）。"""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    code: str | None = None


class WechatAuthOut(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    token: str
    username: str
    is_new: bool = False


class BindIn(BaseModel):
    """把当前微信 openid 绑定到**当前登录账号**；不接受指定其他账号/改绑参数。

    extra="forbid"：显式拒绝 username/password/replace 等旧字段，避免静默改绑。
    """

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")

    code: str | None = None


class DashboardSummary(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    as_of: int
    today_minutes: int
    week_minutes: int
    rolling7_minutes: int
    total_minutes: int
    streak: int
    trend: list[int]
    done_today: int
    pending: int
    profile: ProfileOut | None
    goal: GoalOut | None


class SessionPage(BaseModel):
    items: list[SessionOut]
    asOf: int
    nextCursor: str | None


class TaskPage(BaseModel):
    items: list[TaskOut]
    asOf: int
    nextCursor: str | None


class MinutesCount(BaseModel):
    minutes: int
    count: int


class DayGroup(MinutesCount):
    dayStart: int


class SubjectGroup(MinutesCount):
    key: str


class PeriodGroup(MinutesCount):
    startHour: int


class DashboardAnalytics(BaseModel):
    asOf: int
    startMs: int
    endMs: int
    totalMinutes: int
    count: int
    days: list[DayGroup]
    collections: list[SubjectGroup] = []
    subjects: list[SubjectGroup]
    periods: list[PeriodGroup]


class WebDay(BaseModel):
    dayStart: int
    minutes: int


class WebBucket(MinutesCount):
    collectionId: int | None = None
    subjectId: int | None
    linked: bool
    startHour: int


class WebSummary(BaseModel):
    asOf: int
    days: list[WebDay]
    firstDayStart: int | None
    studyDays: int
    longestStreak: int
    totalMinutes: int
    streak: int
    week: list[WebBucket]


class ReliableTaskCreate(TaskCreate):
    model_config = ConfigDict(extra="forbid")
    client_request_id: UUID4


class ReliableTaskComplete(TaskComplete):
    model_config = ConfigDict(extra="forbid")
    client_request_id: UUID4


class ReliableReminderCreate(ReminderCreate):
    model_config = ConfigDict(extra="forbid")
    client_request_id: UUID4


class ReliableTaskUpdate(TaskUpdate):
    model_config = ConfigDict(extra="forbid")
    expected_version: str


class ReliableReminderUpdate(ReminderUpdate):
    model_config = ConfigDict(extra="forbid")
    expected_version: str


class ReliableTaskOut(TaskOut):
    subject_id: int | None = None
    version: str


class ReliableReminderOut(ReminderOut):
    version: str


class SubjectEdit(BaseModel):
    archived: bool | None = None
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, str_min_length=1)
    name: str
    color: str


class SubjectTaskOut(TaskOut):
    subject_id: int | None = None
