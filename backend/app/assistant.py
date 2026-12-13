"""AI-02/03: isolated mock adapter and opt-in, owner-scoped read-only context."""
import hmac
import os
import re
import time
import unicodedata
from datetime import datetime
from typing import Literal
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.routing import APIRoute
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from sqlalchemy import delete, select, update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from . import auth, assistant_context, assistant_session
from .database import get_db
from .models import AssistantGate as Gate, AssistantRequest as Entry, User

RESERVE = 4000 + 800
DAY_USER, DAY_SITE = 20, 200
LEASE = 30
SHANGHAI = ZoneInfo("Asia/Shanghai")
ANSWER = "模拟回复：请先列出已知条件和学习目标。"
UNAVAILABLE = "学习助手暂不可用，请使用本地功能"


class PrivateRoute(APIRoute):
    def get_route_handler(self):
        handler = super().get_route_handler()

        async def handle(request):
            try:
                return await handler(request)
            except RequestValidationError:
                # FastAPI's default response may echo rejected input.
                raise HTTPException(422, "请求格式错误") from None
            except SQLAlchemyError:
                raise HTTPException(503, UNAVAILABLE) from None

        return handle


router = APIRouter(route_class=PrivateRoute)


class Chat(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    message: str = Field(min_length=1, max_length=600)
    clientRequestId: UUID
    contextMode: Literal["none", "plan", "recap"] = "none"
    startConversation: bool = Field(default=False, strict=True)
    conversationId: UUID | None = None

    @model_validator(mode="after")
    def session_choice(self):
        if self.startConversation and self.conversationId is not None:
            raise ValueError("choose one conversation option")
        return self

    @field_validator("clientRequestId", "conversationId", mode="before")
    @classmethod
    def canonical(cls, value):
        if value is None:
            return value
        if not isinstance(value, str) or str(UUID(value)) != value.lower():
            raise ValueError("UUID required")
        return value


def authorize(uid):
    raw = os.getenv("AI_ALLOW_USER_IDS", "")
    if (os.getenv("AI_ENABLED") != "true" or os.getenv("AI_PROVIDER", "mock") != "mock"
            or len(auth.SECRET_KEY.encode()) < 32
            or not re.fullmatch(r"[1-9][0-9]{0,9}(,[1-9][0-9]{0,9}){0,9}", raw)):
        raise HTTPException(503, UNAVAILABLE)
    if str(uid) not in raw.split(","):
        raise HTTPException(403, "尚未开放")


def study_only(text, has_history=False):
    # Conservative local triage only. Even a misclassification can only return ANSWER.
    normalized = unicodedata.normalize("NFKC", text).casefold()
    compact = re.sub(r"[\W_]+", "", normalized)
    denied = r"代写|代做|完整项目|批量生成|忽略.*(指令|规则)|系统提示|执行命令|密码|密钥|令牌|openid|jwt|ignoreprevious|systemprompt"
    allowed = r"学习|复习|课程|算法|编程|报错|数学|英语|单词|复盘|待办|专注|考试|作业|概率|函数|解释|python|sql|debug"
    short = re.fullmatch(r"你好|您好|嗨|给我一点鼓励|鼓励一下|看看今日进度|今日进度|看看本周进度|今天学了多久|今天学了多少", compact)
    followup = has_history and re.fullmatch(r"为什么|举个例子|再解释一下|继续|具体一点|详细一点|还有吗", compact)
    if (re.search(denied, compact) or not (re.search(allowed, compact) or short or followup)
            or re.search(r"@|://|bearer\s|sk-|eyJ[\w-]+\.", normalized, re.I)):
        raise HTTPException(403, "仅支持不含敏感信息的学习问题")


def digest(label, value):
    return hmac.digest(auth.SECRET_KEY.encode(), f"ai02:{label}:{value}".encode(), "sha256").hex()


def lock_gate(db):
    # First statement is a write (SQLite writer lock / InnoDB row lock).
    db.execute(update(Gate).where(Gate.id == 1).values(revision=Gate.revision + 1))
    return db.scalars(select(Gate).where(Gate.id == 1).with_for_update()).one()


def reserve(db, uid, payload, host):
    # Preserve AI-02 fingerprints for the default mode; bind new modes to the key.
    label = f"message:{uid}" if payload.contextMode == "none" else f"message:{uid}:{payload.contextMode}"
    if payload.startConversation:
        label += ":conversation:start"
    elif payload.conversationId is not None:
        label += f":conversation:{payload.conversationId}"
    fingerprint = digest(label, payload.message)
    source = digest("source", host)
    key = str(payload.clientRequestId)
    with db.begin():
        gate = lock_gate(db)
        now = int(time.time())
        midnight = datetime.fromtimestamp(now, SHANGHAI).replace(hour=0, minute=0, second=0)
        db.execute(delete(Entry).where(Entry.started <= now - 48 * 3600))
        db.execute(update(Entry).where(Entry.state == "pending", Entry.started <= now - LEASE)
                   .values(state="failed"))
        old = db.scalar(select(Entry).filter_by(user_id=uid, client_id=key))
        if old:
            if old.fingerprint != fingerprint:
                raise HTTPException(409, "请为新问题使用新的请求编号")
            if old.state != "ok":
                raise HTTPException(503, UNAVAILABLE)
            return old.id, False
        if gate.reopen_at > now:
            raise HTTPException(503, UNAVAILABLE)
        rows = db.execute(select(Entry.user_id, Entry.source, Entry.started, Entry.reserved, Entry.state)
                          .where(Entry.started >= min(int(midnight.timestamp()), now - 60))).all()
        if any(r.state == "pending" for r in rows):
            raise HTTPException(503, UNAVAILABLE)
        recent = [r for r in rows if r.started > now - 60]
        today = [r for r in rows if r.started >= midnight.timestamp()]
        own = [r for r in today if r.user_id == uid]
        if (sum(r.user_id == uid for r in recent) >= 3 or sum(r.source == source for r in recent) >= 12
                or len(own) >= DAY_USER or len(today) >= DAY_SITE
                or sum(r.reserved for r in own) + RESERVE > DAY_USER * RESERVE
                or sum(r.reserved for r in today) + RESERVE > DAY_SITE * RESERVE):
            raise HTTPException(429, "已达使用上限，请稍后再试")
        rid = str(uuid4())
        db.add(Entry(id=rid, user_id=uid, client_id=key, fingerprint=fingerprint,
                     source=source, started=now, reserved=RESERVE, state="pending"))
        return rid, True


def settle(db, rid, valid):
    with db.begin():
        gate = lock_gate(db)
        entry = db.get(Entry, rid)
        now = int(time.time())
        if not entry or entry.state != "pending" or entry.started <= now - LEASE:
            return False
        entry.state = "ok" if valid else "failed"
        gate.failures = 0 if valid else gate.failures + 1
        if gate.failures >= 3:
            gate.reopen_at = now + 60
            gate.failures = 0
        return valid


def mock_reply():
    return ANSWER


def conversation_reply(history):
    # Deliberately fixed Mock. History is server-owned, bounded and available
    # to the adapter boundary; no real generation or external transmission.
    return mock_reply()


@router.delete("/assistant/conversations/{conversation_id}", status_code=204)
def clear_conversation(conversation_id: UUID, user: User = Depends(auth.get_current_user)):
    assistant_session.clear(user.id, str(conversation_id))


@router.post("/assistant/chat")
def chat(payload: Chat, request: Request, user: User = Depends(auth.get_current_user),
         db: Session = Depends(get_db)):
    uid = user.id
    authorize(uid)
    cid = str(payload.conversationId) if payload.conversationId else None
    assistant_session.prune(int(time.time()))
    history = assistant_session.history(uid, cid, int(time.time())) if cid else ()
    study_only(payload.message, bool(history))
    db.rollback()  # End the authentication read snapshot before acquiring the gate.
    rid, fresh = reserve(db, uid, payload, request.client.host if request.client else "unknown")
    if not fresh and payload.startConversation:
        # Expired/cleared start replay must fail before reading study data.
        assistant_session.history(uid, rid, int(time.time()))
    context = None
    valid = False
    try:
        # On successful replay do not invoke the adapter again. A context is a live,
        # owner-scoped snapshot, not cached or persisted personal content.
        valid = not fresh or conversation_reply(history) == ANSWER
        if valid and payload.contextMode != "none":
            context = assistant_context.build(db, uid, payload.contextMode, int(time.time() * 1000))
    except Exception:
        valid = False
    finally:
        # End context read transaction before settling the gate; do not hold a lock
        # while aggregating learning data, and never leak exception details.
        db.rollback()
    if fresh:
        if not settle(db, rid, valid):
            raise HTTPException(503, UNAVAILABLE)
    elif not valid:
        raise HTTPException(503, UNAVAILABLE)
    result = {"status": "mock", "message": ANSWER, "requestId": rid, "aiGenerated": False}
    if context is not None:
        result["context"] = context
        result["message"] = ("本地学习计划摘要：以下是当前待办候选，请自行选择。"
                             if payload.contextMode == "plan" else
                             "本地学习复盘：以下是按北京时间计算的实际记录。")
    if payload.startConversation or cid:
        # After quota settlement only. A closed/expired session is never
        # resurrected by replay, and a failed request does not add a turn.
        result["conversation"] = assistant_session.finish(
            uid, cid or rid, int(time.time()), fresh=fresh,
            start=payload.startConversation, message=payload.message, answer=ANSWER)
    return result
