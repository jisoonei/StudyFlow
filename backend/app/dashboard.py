"""Dashboard reads use integer Beijing day numbers independent of server TZ."""

import json

from anyio import CapacityLimiter, to_thread
from anyio.lowlevel import RunVar

from sqlalchemy import case, func, literal, select
from sqlalchemy.orm import Session

from .models import Goal, Profile, StudyDay, StudySession, Task
from .schemas import DashboardSummary

DAY = 86_400_000
OFFSET = 8 * 3_600_000


_summary_limit = RunVar("summary_workers")


async def run_summary(fn, request, db):
    # Queue before authentication checks out a connection. Both paths share
    # the limit and leave pool capacity available for foreground writes.
    limit = _summary_limit.get(None)
    if limit is None:
        limit = CapacityLimiter(4)
        _summary_limit.set(limit)
    return await to_thread.run_sync(fn, request, db, limiter=limit)


def daily_minutes(db: Session, user_id: int, now: int) -> dict[int, int]:
    # Future entries may already exist, so only closed days use the derived totals.
    today = (now + OFFSET) // DAY
    history = select(StudyDay.day_no, StudyDay.minutes).where(
        StudyDay.user_id == user_id, StudyDay.day_no < today, StudyDay.minutes > 0,
    )
    event = StudySession
    current = select(literal(today), func.sum(event.duration)).where(
        event.user_id == user_id, event.deleted_at.is_(None), event.duration > 0,
        event.timestamp.between(max(0, today * DAY - OFFSET), now),
    ).having(func.sum(event.duration) > 0)
    days = history.union_all(current)
    if db.get_bind().dialect.name == "mysql":
        # Return a single compact row instead of decoding a Python row per day.
        rows = days.subquery()
        value = db.scalar(select(func.json_objectagg(rows.c.day_no, rows.c.minutes)))
        return {int(day): int(minutes) for day, minutes in json.loads(value or "{}").items()}
    return {day: int(minutes) for day, minutes in db.execute(days)}


def summary(db: Session, user_id: int, now: int) -> DashboardSummary:
    today = (now + OFFSET) // DAY
    start = today * DAY - OFFSET
    daily = daily_minutes(db, user_id, now)
    trend = [daily.get(day, 0) for day in range(today - 6, today + 1)]
    weekday = (today + 3) % 7  # 1970-01-01 was Thursday
    streak = 0
    while today - streak in daily:
        streak += 1

    done = (Task.status == "done") & Task.completed_at.between(start, now)
    todo = (Task.status == "todo") & (Task.created_at <= now)
    counts = (
        select(literal(user_id).label("owner"),
               func.count(case((done, 1))).label("completed"),
               func.count(case((todo, 1))).label("pending"))
        .where(Task.user_id == user_id).subquery()
    )
    completed, pending, profile, goal = db.execute(
        select(counts.c.completed, counts.c.pending, Profile, Goal).select_from(counts)
        .outerjoin(Profile, Profile.user_id == counts.c.owner)
        .outerjoin(Goal, Goal.user_id == counts.c.owner).limit(1)
    ).one()
    return DashboardSummary(
        as_of=now,
        today_minutes=trend[-1],
        week_minutes=sum(trend[-weekday - 1:]),
        rolling7_minutes=sum(trend),
        total_minutes=sum(daily.values()),
        streak=streak,
        trend=trend,
        done_today=completed,
        pending=pending,
        profile=profile,
        goal=goal,
    )
