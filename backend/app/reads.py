"""Authenticated bounded dashboard reads. No session crosses response encoding."""
import hashlib
import hmac
import json
import time
from typing import Annotated, Literal

from fastapi.responses import JSONResponse
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import and_, case, func, select
from sqlalchemy.orm import Session

from . import auth, schemas
from .dashboard import DAY, OFFSET, daily_minutes, run_summary
from .database import get_db
from .models import StudySession as Event, Subject, Task

router = APIRouter()
Millis = Annotated[int, Query(ge=0, le=8640000000000000)]
Id = Annotated[int, Query(ge=1, le=2147483647)]
Limit = Annotated[int, Query(ge=1, le=100)]
Cursor = Annotated[str, Query(min_length=1, max_length=256)]


def _now():
    return time.time_ns() // 1_000_000


def _events(uid, start, end, now):
    return (
        Event.user_id == uid, Event.deleted_at.is_(None), Event.duration > 0,
        Event.timestamp >= start, Event.timestamp < min(end, now + 1),
    )


def _sign(scope, values):
    payload = json.dumps(["page-v1", scope, values], separators=(",", ":")).encode()
    return hmac.new(auth.SECRET_KEY.encode(), payload, hashlib.sha256).hexdigest()


def _position(scope, cursor):
    try:
        *parts, signature = cursor.split(".")
        if len(parts) == 4 and all(part.isascii() and part.isdecimal() for part in parts):
            values = [int(part) for part in parts]
            if hmac.compare_digest(cursor, _encode(scope, values)):
                return values
    except (ValueError, TypeError):
        pass
    raise HTTPException(400, "游标无效，请重新加载第一页")


def _encode(scope, values):
    return ".".join([*map(str, values), _sign(scope, values)])


def _page(db, uid, model, stamp, filters, where, limit, cursor):
    scope = [uid, model.__tablename__, filters]
    clauses = [model.user_id == uid]
    if cursor:
        now, ceiling, last_time, last_id = _position(scope, cursor)
        clauses.append((stamp < last_time) | ((stamp == last_time) & (model.id < last_id)))
    else:
        now = _now()
        ceiling = db.scalar(select(func.max(model.id)).where(*clauses)) or 0
    query = (
        select(model)
        .where(*clauses, model.id <= ceiling, stamp.between(0, now), *where)
        .order_by(stamp.desc(), model.id.desc())
        .limit(limit + 1)
    )
    rows = db.scalars(query).all()
    token = None
    if len(rows) > limit:
        last = rows[limit - 1]
        token = _encode(scope, [now, ceiling, getattr(last, stamp.key), last.id])
    page = schemas.SessionPage if model is Event else schemas.TaskPage
    return page(items=rows[:limit], asOf=now, nextCursor=token)


def page_response(request, page, fields):
    if request.query_params.get("focus") == "1":
        return page
    return JSONResponse(page.model_dump(mode="json", by_alias=True,
                        exclude={"items": {"__all__": fields}}))


@router.get("/sessions/page")
def sessions_page(
    request: Request, db: Session = Depends(get_db), limit: Limit = 30,
    cursor: Cursor | None = None, startMs: Millis = 0, endMs: Millis | None = None,
    collectionId: Annotated[int, Query(ge=0)] | None = None,
    subjectId: Id | None = None, taskId: Id | None = None,
) -> schemas.SessionPage:
    with db:
        uid = auth.get_current_user(request, db).id
        if endMs is not None and endMs <= startMs:
            raise HTTPException(422, "结束时间须晚于开始时间")
        where = [Event.deleted_at.is_(None), Event.duration > 0, Event.timestamp >= startMs]
        if endMs is not None:
            where.append(Event.timestamp < endMs)
        if collectionId is not None:
            where.append(Event.collection_id == (collectionId or None))
        if subjectId is not None:
            where.append(Event.subject_id == subjectId)
        if taskId is not None:
            where.append(Event.task_id == taskId)
        page = _page(db, uid, Event, Event.timestamp, [startMs, endMs, subjectId, taskId, collectionId],
                     where, limit, cursor)
        return page_response(request, page, {"collection_id", "collection_name_snapshot"})


@router.get("/tasks/page")
def tasks_page(
    request: Request, db: Session = Depends(get_db), limit: Limit = 30,
    cursor: Cursor | None = None, status: Literal["todo", "done"] | None = None,
    collectionId: Annotated[int, Query(ge=0, le=2147483647)] | None = None,
) -> schemas.TaskPage:
    with db:
        uid = auth.get_current_user(request, db).id
        where = []
        if status is not None:
            where.append(Task.status == status)
        if collectionId is not None:
            where.append(Task.collection_id == (collectionId or None))
        page = _page(db, uid, Task, Task.created_at, [status, collectionId], where, limit, cursor)
        return page_response(request, page, {"timer_mode"})


@router.get("/tasks/lookup")
def lookup(
    request: Request, ids: Annotated[list[int], Query(min_length=1, max_length=100)],
    db: Session = Depends(get_db),
) -> list[schemas.TaskOut]:
    with db:
        uid = auth.get_current_user(request, db).id
        if any(not 0 < i <= 2147483647 for i in ids):
            raise HTTPException(422, "任务 ID 无效")
        rows = db.scalars(select(Task).where(Task.user_id == uid, Task.id.in_(ids)))
        found = {row.id: schemas.TaskOut.model_validate(row) for row in rows}
        result = [found[i] for i in dict.fromkeys(ids) if i in found]
        if request.query_params.get("focus") == "1":
            return result
        return JSONResponse([row.model_dump(by_alias=True, exclude={"timer_mode"}) for row in result])


@router.get("/dashboard/analytics")
def analytics(
    request: Request, startMs: Millis, endMs: Millis, db: Session = Depends(get_db),
) -> schemas.DashboardAnalytics:
    with db:
        uid = auth.get_current_user(request, db).id
        if not 0 < endMs - startMs <= 366 * DAY:
            raise HTTPException(422, "时间区间应大于零且不超过 366 天")
        now = _now()
        where = _events(uid, startMs, endMs, now)
        local = Event.timestamp + OFFSET
        div = "DIV" if db.get_bind().dialect.name == "mysql" else "/"
        day = local.op(div, precedence=8)(DAY).label("day_index")
        period = (local % DAY).op(div, precedence=8)(DAY // 4).label("period_index")
        category = case(
            (Subject.id.is_not(None), Subject.id),
            (Event.subject_id.is_not(None), -2),
            (Event.task_id.is_not(None), -1),
            else_=0,
        ).label("category")
        totals = func.sum(Event.duration), func.count()
        daily = db.execute(select(day, *totals).where(*where).group_by(day).order_by(day))
        days = [schemas.DayGroup(dayStart=d * DAY - OFFSET, minutes=m, count=n)
                for d, m, n in daily]
        buckets = db.execute(select(period, *totals).where(*where).group_by(period))
        hours = {p * 6: (m, n) for p, m, n in buckets}
        groups = db.execute(
            select(category, *totals).select_from(Event)
            .outerjoin(Subject, and_(Subject.user_id == uid, Subject.id == Event.subject_id))
            .where(*where).group_by(category).order_by(category)
        )
        labels = {-2: "missing-subject", -1: "task-unclassified", 0: "free"}
        collections = db.execute(select(Event.collection_id, *totals).where(*where)
                                 .group_by(Event.collection_id).order_by(Event.collection_id))
        return schemas.DashboardAnalytics(
            collections=[schemas.SubjectGroup(key=f"collection:{cid}" if cid else "unclassified",
                          minutes=m,count=n) for cid,m,n in collections],
            asOf=now, startMs=startMs, endMs=endMs,
            totalMinutes=sum(d.minutes for d in days), count=sum(d.count for d in days),
            days=days,
            subjects=[schemas.SubjectGroup(key=labels.get(k, f"subject:{k}"), minutes=m, count=n)
                      for k, m, n in groups],
            periods=[schemas.PeriodGroup(startHour=h, minutes=hours.get(h, (0, 0))[0],
                                         count=hours.get(h, (0, 0))[1])
                     for h in range(0, 24, 6)],
        )


@router.get("/dashboard/summary/web")
async def web_summary(request: Request, db: Session = Depends(get_db)) -> schemas.WebSummary:
    return await run_summary(_web_summary, request, db)


def _web_summary(request: Request, db: Session) -> schemas.WebSummary:
    """Keep the historical scan grouped by day. Only the current week needs detail."""

    with db:
        uid = auth.get_current_user(request, db).id
        now = _now()
        today = (now + OFFSET) // DAY
        start = (today - (today + 3) % 7) * DAY - OFFSET
        dialect = db.get_bind().dialect.name
        daily = daily_minutes(db, uid, now)
        longest = run = 0
        previous = None
        days = []
        for day in sorted(daily):
            run = run + 1 if previous == day - 1 else 1
            previous = day
            longest = max(longest, run)
            if day >= today - 92:
                days.append(schemas.WebDay(dayStart=day * DAY - OFFSET, minutes=daily[day]))

        div = "DIV" if dialect == "mysql" else "/"
        period = ((Event.timestamp + OFFSET) % DAY).op(div, precedence=8)(DAY // 4).label("bucket")
        subject = case((Event.subject_id.is_(None), None),
                       (Subject.id.is_(None), -1), else_=Subject.id).label("category")
        linked = Event.task_id.is_not(None).label("linked")
        collection_view = request.query_params.get("focus") == "1"
        if collection_view:
            subject = Event.collection_id
        groups = db.execute(
            select(subject, linked, period, func.sum(Event.duration), func.count())
            .select_from(Event)
            .outerjoin(Subject, and_(Subject.user_id == uid, Subject.id == Event.subject_id))
            .where(*_events(uid, max(0, start), now + 1, now))
            .group_by(subject, linked, period)
        )
        week = [schemas.WebBucket(subjectId=None if collection_view else s, collectionId=s if collection_view else None, linked=link, startHour=h * 6,
                                   minutes=m, count=n) for s, link, h, m, n in groups]
        return schemas.WebSummary(
            asOf=now, days=days, week=week, studyDays=len(daily),
            firstDayStart=min(daily) * DAY - OFFSET if daily else None,
            streak=run if previous == today else 0, longestStreak=longest,
            totalMinutes=sum(daily.values()),
        )
