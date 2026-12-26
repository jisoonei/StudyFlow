"""Account history and read-only, contextual focus queries."""
import hashlib
import re
import time
from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .auth import get_current_user
from .database import get_db
from .models import ChatArchive, StudySession, Subject, Task, WriteReceipt

router = APIRouter(prefix="/api/v1/chat")


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Line(Strict):
    type: Literal["user", "ai"]
    text: str = Field(max_length=1500)


class Thread(Strict):
    id: str = Field(min_length=1, max_length=100)
    time: int = Field(ge=0, le=9007199254740991)
    lines: list[Line] = Field(min_length=1, max_length=30)


class Changes(Strict):
    revision: int = Field(ge=0)
    epoch: int = Field(ge=0)
    threads: list[Thread] = Field(min_length=1, max_length=30)


def clear_digest(clear_id):
    return hashlib.sha256(clear_id.encode()).hexdigest()


@router.get("/history")
def history(response: Response, clear_id: str | None = Query(None, alias="clearId", pattern="^[a-zA-Z0-9]{1,32}$"),
            user=Depends(get_current_user), db: Session = Depends(get_db)):
    response.headers["Cache-Control"] = "no-store"
    row = db.get(ChatArchive, user.id)
    data = (dict(revision=row.revision, epoch=row.epoch, threads=row.threads)
            if row else dict(revision=0, epoch=0, threads=[]))
    if clear_id:
        receipt = db.get(WriteReceipt, (user.id, "chat-clear", "latest"))
        data["clearConfirmed"] = bool(row and receipt and receipt.target == row.epoch
                                      and receipt.digest == clear_digest(clear_id))
    return data


def commit(db, uid, revision, epoch, threads, clear_id=None):
    values = dict(revision=revision+1, epoch=epoch, threads=threads)
    if not revision:
        db.add(ChatArchive(user_id=uid, **values))
    else:
        result = db.execute(update(ChatArchive).where(
            ChatArchive.user_id == uid, ChatArchive.revision == revision
        ).values(**values))
        if result.rowcount != 1:
            raise HTTPException(409, "记录已更新")
    try:
        if clear_id:
            # Only the most recent clear can authorize a post-clear retry.
            db.merge(WriteReceipt(user_id=uid, kind="chat-clear", request_id="latest",
                                  digest=clear_digest(clear_id), target=epoch))
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "记录已更新")
    return values


@router.put("/history")
def save(body: Changes, user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(ChatArchive, user.id)
    if (body.revision, body.epoch) != ((row.revision, row.epoch) if row else (0, 0)):
        raise HTTPException(409, "记录已更新")
    by_id = {t["id"]: t for t in row.threads} if row else {}
    now = int(time.time()*1000)
    for item in body.threads:
        data = item.model_dump()
        data["time"] = min(now, item.time)
        if data["time"] >= by_id.get(item.id, {}).get("time", 0):
            by_id[item.id] = data
    recent = []
    left = 30
    for t in sorted(by_id.values(), key=lambda x: x["time"], reverse=True):
        recent.append(dict(t, lines=t["lines"][-left:]))
        left -= len(recent[-1]["lines"])
        if not left:
            break
    return commit(db, user.id, body.revision, body.epoch, recent)


@router.delete("/history")
def clear(revision: int, clear_id: str | None = Query(None, alias="clearId", pattern="^[a-zA-Z0-9]{1,32}$"),
          user=Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.get(ChatArchive, user.id)
    if revision != (row.revision if row else 0):
        raise HTTPException(409, "记录已更新")
    return commit(db, user.id, revision, (row.epoch if row else 0)+1, [], clear_id)


class Question(Strict):
    question: str = Field(max_length=500)
    previous: str = Field(default="", max_length=500)


PERIOD = r"今天|今日|昨天|昨日|前天|本周|这周|上周|本月|这个月|上个月|上月|最近七天|最近7天|累计|总共"
QUERY = r"多久|多长时间|多少(?:分钟|小时|时间|次)|几次|几分钟|几小时|时长"


def window(now, label):
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    start, end = today, today + timedelta(days=1)
    if label in ("累计", "总共"):
        return 0, int(now.timestamp()*1000) + 1
    if "周" in label:
        start -= timedelta(days=today.weekday() + (7 if label == "上周" else 0))
        end = start + timedelta(days=7)
    elif "月" in label:
        start = today.replace(day=1)
        if label.startswith("上"):
            end, start = start, (start-timedelta(days=1)).replace(day=1)
    elif label.startswith("最近"):
        start -= timedelta(days=6)
    else:
        offset = timedelta(days={"昨天":1,"昨日":1,"前天":2}.get(label, 0))
        start, end = start-offset, end-offset
    return int(start.timestamp()*1000), min(int(end.timestamp()*1000), int(now.timestamp()*1000) + 1)


def display_name(value):
    return " ".join((value or "").split())


def item_name(subject, title, task, notes, task_id, subject_id):
    """Same precedence as both clients' focusItems.itemName."""
    label = subject or display_name(title)
    if label:
        return label
    if task_id is not None:
        return display_name(task) or "任务专注"
    if subject_id is not None:
        return "历史专注"
    match = re.fullmatch(r"(?:自由专注|背诵|刷题|真题模拟)：(.+)", (notes or "").strip(), re.S)
    return (display_name(match[1]) if match else "") or "自由专注"


@router.post("/assist")
def assist(body: Question, user=Depends(get_current_user), db: Session = Depends(get_db)):
    q = re.sub(r"\s+", "", body.question)
    prior = re.sub(r"\s+", "", body.previous)
    follow = re.fullmatch(rf"(?:那|那么)?(?:{PERIOD})[呢啊吗？?。]*", q)
    if not re.search(QUERY, prior if follow else q):
        return {"answer": None}
    source = prior if follow else q
    periods = re.findall(PERIOD, q)
    names = {s.id:display_name(s.name) for s in db.query(Subject).filter_by(user_id=user.id)}
    candidates = sorted({n for n in names.values() if n and n.replace(" ", "") in source}, key=len, reverse=True)
    if not candidates or len(periods)>1 or any(n not in candidates[0] for n in candidates):
        return {"answer": None}
    name = candidates[0]
    label = periods[0] if periods else "累计"
    now = datetime.now(timezone(timedelta(hours=8)))
    begin, end = window(now, label)
    s = StudySession
    rows = db.query(s.subject_id, s.task_id, s.title, Task.title, s.notes, s.duration).outerjoin(
        Task, (Task.id == s.task_id) & (Task.user_id == user.id)
    ).filter(s.user_id == user.id, s.deleted_at.is_(None), s.duration > 0,
             s.timestamp >= begin, s.timestamp < end)
    durations = [duration for sid,tid,title,task,notes,duration in rows
                 if item_name(names.get(sid), title, task, notes, tid, sid) == name]
    return {"answer":f"{label}「{name}」专注 {len(durations)} 次，共 {sum(durations)} 分钟。"}
