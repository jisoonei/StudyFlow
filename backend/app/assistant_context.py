"""AI-03 deterministic, bounded, read-only data; never send data to a provider."""
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import and_, func, select

from .models import Collection, StudySession, Subject, Task

SHANGHAI = ZoneInfo("Asia/Shanghai")
PLAN_LIMIT, SUBJECT_LIMIT, LABEL_LIMIT = 5, 8, 80


def _label(value):
    return value[:LABEL_LIMIT] if value is not None else None


def _pending(db, uid):
    return db.scalar(select(func.count(Task.id)).where(
        Task.user_id == uid, Task.status == "todo"))


def _plan(db, uid, now_ms):
    # Scope both ends of the join. A corrupt/legacy foreign reference must
    # not expose another account's collection name.
    rows = db.execute(select(Task.id, Task.title, Task.planned_minutes, Collection.name)
        .outerjoin(Collection, and_(Collection.id == Task.collection_id,
                                    Collection.user_id == uid))
        .where(Task.user_id == uid, Task.status == "todo")
        .order_by(Task.planned_minutes.asc(), Task.id.asc()).limit(PLAN_LIMIT)).all()
    return {
        "mode": "plan", "pending": _pending(db, uid), "asOf": now_ms,
        "tasks": [{"id": rid, "title": _label(title), "plannedMinutes": minutes,
                   "collectionName": _label(name)} for rid, title, minutes, name in rows],
    }


def _recap(db, uid, now_ms):
    now = datetime.fromtimestamp(now_ms / 1000, SHANGHAI)
    midnight = now.replace(hour=0, minute=0, second=0, microsecond=0)
    start = midnight - timedelta(days=6)
    today_ms, start_ms = int(midnight.timestamp() * 1000), int(start.timestamp() * 1000)
    window = (StudySession.user_id == uid, StudySession.deleted_at.is_(None),
              StudySession.timestamp >= start_ms, StudySession.timestamp <= now_ms)
    total = func.coalesce(func.sum(StudySession.duration), 0)
    week = int(db.scalar(select(total).where(*window)))
    today = int(db.scalar(select(total).where(*window, StudySession.timestamp >= today_ms)))
    completed = db.scalar(select(func.count(Task.id)).where(
        Task.user_id == uid, Task.status == "done",
        Task.completed_at >= today_ms, Task.completed_at <= now_ms))
    # Unknown/deleted/foreign subject references share one unassigned group.
    # No notes, event titles, user identity or task actualMinutes are selected.
    rows = db.execute(select(Subject.id, Subject.name, total.label("minutes"))
        .select_from(StudySession)
        .outerjoin(Subject, and_(Subject.id == StudySession.subject_id,
                                 Subject.user_id == uid))
        .where(*window).group_by(Subject.id, Subject.name)
        .order_by(total.desc(), Subject.id.asc()).limit(SUBJECT_LIMIT)).all()
    subjects = [{"subjectId": sid, "name": _label(name), "minutes": int(minutes)}
                for sid, name, minutes in rows]
    return {
        "mode": "recap", "date": now.date().isoformat(), "windowStart": start.date().isoformat(),
        "todayMinutes": today, "weekMinutes": week, "completedToday": completed,
        "pending": _pending(db, uid), "subjects": subjects,
        "otherMinutes": week - sum(row["minutes"] for row in subjects), "asOf": now_ms,
    }


def build(db, uid, mode, now_ms):
    if mode == "plan":
        return _plan(db, uid, now_ms)
    if mode == "recap":
        return _recap(db, uid, now_ms)
    raise ValueError("unsupported context mode")
