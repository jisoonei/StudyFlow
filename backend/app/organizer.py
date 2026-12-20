"""Account-private organizer. A revision check covers linked records atomically."""
import json
from datetime import date as Day
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field, model_validator, AfterValidator
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from . import auth, models
from .database import get_db

router = APIRouter(prefix="/api/v1")
Key = Annotated[str, Field(min_length=1, max_length=100)]
Millis = Annotated[int, Field(ge=0, le=8640000000000000)]


def calendar_day(value: str) -> str:
    if Day.fromisoformat(value).isoformat() != value:
        raise ValueError("Invalid date")
    return value


DateString = Annotated[str, AfterValidator(calendar_day)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Task(Strict):
    kind: Literal["task"]
    owner: Key
    taskId: int = Field(gt=0)


class Focus(Strict):
    kind: Literal["focus"]
    mode: Literal["free", "recite", "problems", "mock"]
    minutes: Annotated[int, Field(ge=1, le=180)] | None
    description: str = Field(max_length=4096)


class Exam(Strict):
    kind: Literal["exam"]
    examId: Key


class Reminder(Strict):
    id: Key
    title: str = Field(min_length=1, max_length=1024)
    time: str = Field(pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")
    days: list[Literal["周一","周二","周三","周四","周五","周六","周日"]] = Field(max_length=7)
    message: str = Field(max_length=4096)
    enabled: bool
    date: DateString | None = None
    link: Task | Focus | Exam | None = None
    createdAt: Millis | None = None
    lastOccurrence: Millis | None = None
    pendingAt: Millis | None = None
    snoozeAt: Millis | None = None
    completedAt: Millis | None = None


class Countdown(Strict):
    id: Key
    name: str = Field(min_length=1, max_length=1024)
    date: DateString


class Organizer(Strict):
    revision: int = Field(ge=0, lt=2147483647)
    reminders: list[Reminder] = Field(max_length=2000)
    countdowns: list[Countdown] = Field(max_length=2000)
    start: DateString | None

    @model_validator(mode="after")
    def unique_keys(self):
        for rows in (self.reminders, self.countdowns):
            if len({r.id for r in rows}) != len(rows):
                raise ValueError("Duplicate id")
        return self


@router.get("/organizer")
def read(response: Response, known: int = -1, db: Session = Depends(get_db),
         user: models.User = Depends(auth.get_current_user)):
    response.headers["Cache-Control"] = "private, no-store"
    row = db.get(models.Organizer, user.id)
    revision = row.revision if row else 0
    if revision == known:
        return Response(status_code=204, headers={"Cache-Control":"private, no-store"})
    data = row.payload if row else {"reminders": [], "countdowns": [], "start": None}
    return {"revision": revision, **data}


@router.put("/organizer")
def write(doc: Organizer, db: Session = Depends(get_db),
          user: models.User = Depends(auth.get_current_user)):
    for r in doc.reminders:
        if isinstance(r.link, Task) and r.link.owner != user.username:
            raise HTTPException(422, "关联任务账号不匹配")
    data = doc.model_dump(exclude={"revision"}, exclude_none=True)
    data["start"] = doc.start
    # Preserve nullable focus duration (unlimited timer).
    for item, r in zip(data["reminders"], doc.reminders):
        if isinstance(r.link, Focus):
            item["link"]["minutes"] = r.link.minutes
    if len(json.dumps(data, ensure_ascii=False).encode()) > 512 * 1024:
        raise HTTPException(413, "同步数据过大")
    conflict = HTTPException(409, "内容已更新，请重新同步")
    if doc.revision == 0:
        db.add(models.Organizer(user_id=user.id, revision=1, payload=data))
    else:
        result = db.execute(update(models.Organizer).where(
            models.Organizer.user_id == user.id, models.Organizer.revision == doc.revision
        ).values(payload=data, revision=doc.revision + 1))
        if result.rowcount != 1:
            raise conflict
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise conflict from exc
    return {"revision": doc.revision + 1}
