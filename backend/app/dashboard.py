"""Dashboard reads use integer Beijing day numbers independent of server TZ."""

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from .models import Goal, Profile, StudySession, Task
from .schemas import DashboardSummary

DAY = 86_400_000
OFFSET = 8 * 3_600_000


def daily_query(user_id: int, now: int, dialect: str):
    # Integer division avoids rounding at 23:59:59.999 in MySQL.
    event = StudySession
    op = "DIV" if dialect == "mysql" else "/"
    day = (event.timestamp + OFFSET).op(op, precedence=8)(DAY).label("study_day")
    return (
        select(day, func.sum(event.duration))
        .where(
            event.user_id == user_id,
            event.deleted_at.is_(None),
            event.duration > 0,
            event.timestamp.between(0, now),
        )
        .group_by(day)
    )


def summary(db: Session, user_id: int, now: int) -> DashboardSummary:
    today = (now + OFFSET) // DAY
    start = today * DAY - OFFSET
    query = daily_query(user_id, now, db.get_bind().dialect.name)
    daily = {day: int(minutes) for day, minutes in db.execute(query)}
    trend = [daily.get(day, 0) for day in range(today - 6, today + 1)]
    weekday = (today + 3) % 7  # 1970-01-01 was Thursday
    streak = 0
    while today - streak in daily:
        streak += 1

    done = (Task.status == "done") & Task.completed_at.between(start, now)
    todo = (Task.status == "todo") & (Task.created_at <= now)
    completed, pending = db.execute(
        select(func.count(case((done, 1))), func.count(case((todo, 1))))
        .where(Task.user_id == user_id)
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
        profile=db.scalar(select(Profile).where(Profile.user_id == user_id).limit(1)),
        goal=db.scalar(select(Goal).where(Goal.user_id == user_id).limit(1)),
    )
