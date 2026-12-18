from datetime import datetime

import pytest
from starlette.requests import Request

from app import main
from app.database import SessionLocal, engine
from app.models import StudySession, Task, User

URL = "/api/v1/dashboard/summary"
DAY = 86400000


def test_empty_and_private(client, user):
    assert client.get(URL).status_code == 401
    data = client.get(URL, headers=user[0]).json()
    assert data["trend"] == [0] * 7
    assert data["streak"] == data["totalMinutes"] == data["pending"] == 0
    assert data["goal"] is data["profile"] is None


@pytest.mark.parametrize("date", ["2024-01-01", "2026-06-01"])
def test_monday(client, user, user2, monkeypatch, date):
    now = int(datetime.fromisoformat(date + "T00:00:00+08:00").timestamp() * 1000)
    monkeypatch.setattr(main, "_now_ms", lambda: now)
    headers, name = user
    with SessionLocal() as db:
        uid = db.query(User).filter_by(username=name).one().id
        for ts, duration, deleted in [
            (now - 1, 40, None), (now, 8, None), (now, 12, None),
            (now + 1, 30, None), (now, 33, now), (now, -1, None),
            (now, 0, None), (-1, 15, None),
        ]:
            db.add(StudySession(user_id=uid, timestamp=ts, duration=duration, deleted_at=deleted))
        for end in [now, now - 1, now + 1, None]:
            db.add(Task(user_id=uid, title="same", planned_minutes=80, created_at=now-1,
                        completed_at=end, status="todo" if end is None else "done"))
        db.commit()
    client.put("/api/goal", headers=headers, json={"dailyMinutes": 45})
    client.put("/api/profile", headers=headers, json={"name": "study"})
    data = client.get(URL, headers=headers).json()
    assert data == client.get("/api/dashboard/summary", headers=headers).json()
    assert data["asOf"] == now
    assert data["todayMinutes"] == data["weekMinutes"] == 20
    assert data["rolling7Minutes"] == data["totalMinutes"] == 60
    assert data["trend"] == [0, 0, 0, 0, 0, 40, 20]
    assert data["streak"] == 2
    assert data["doneToday"] == data["pending"] == 1
    assert data["goal"]["dailyMinutes"] == 45
    assert data["profile"]["name"] == "study"
    other = client.get(URL, headers=user2[0]).json()
    assert other["totalMinutes"] == other["doneToday"] == other["pending"] == 0
    assert other["profile"] is other["goal"] is None


def test_long_streak(client, user, monkeypatch):
    now = 1800000000000
    monkeypatch.setattr(main, "_now_ms", lambda: now)
    with SessionLocal() as db:
        uid = db.query(User).filter_by(username=user[1]).one().id
        for i in [*range(45), 46]:
            db.add(StudySession(user_id=uid, timestamp=now-i*DAY, duration=10))
        db.commit()
    data = client.get(URL, headers=user[0]).json()
    assert data["streak"] == 45
    assert data["totalMinutes"] == 460
    assert data["rolling7Minutes"] == 70


def test_connection_released_before_serialization(user):
    request = Request({"type": "http", "headers": [
        (b"authorization", user[0]["Authorization"].encode())
    ]})
    before = engine.pool.checkedout()
    with SessionLocal() as db:
        data = main.dashboard_summary(request, db)
        assert engine.pool.checkedout() == before
        assert data.model_dump(by_alias=True)["totalMinutes"] == 0


def test_web_summary(client, user, user2, monkeypatch):
    from app import reads
    url = URL + "/web"
    now = int(datetime.fromisoformat("2026-06-01T18:00:00+08:00").timestamp() * 1000)
    monkeypatch.setattr(reads, "_now", lambda: now)
    assert client.get(url).status_code == 401
    with SessionLocal() as db:
        uid = db.query(User).filter_by(username=user[1]).one().id
        for offset in [0, 0, -6*3600000, -12*3600000, -18*3600000, -18*3600000-1,
                       -92*DAY, -93*DAY, -94*DAY, 1]:
            db.add(StudySession(user_id=uid, timestamp=now+offset, duration=5))
        db.add(StudySession(user_id=uid, timestamp=now, duration=30, deleted_at=now))
        db.commit()
    data = client.get(url, headers=user[0]).json()
    assert data["totalMinutes"] == 45 and data["studyDays"] == 5
    assert data["streak"] == 2 and data["longestStreak"] == 3
    assert len(data["days"]) == 3 and data["days"][-1]["minutes"] == 25
    assert sorted((r["startHour"], r["count"]) for r in data["week"]) == [
        (0, 1), (6, 1), (12, 1), (18, 2)]
    other = client.get(url, headers=user2[0]).json()
    assert other["days"] == other["week"] == [] and other["firstDayStart"] is None


def test_closed_day_edits_rollback_and_transfer(client, user, user2, monkeypatch):
    from app import reads
    now = 1800000000000
    monkeypatch.setattr(main, "_now_ms", lambda: now)
    monkeypatch.setattr(reads, "_now", lambda: now)

    def check(owner, minutes):
        for path in (URL, URL + "/web"):
            data = client.get(path, headers=owner[0]).json()
            assert data["totalMinutes"] == minutes

    payload = dict(duration=17, occurredAt=now-2*DAY, clientId="backfill-test")
    created = client.post("/api/v1/sessions", headers=user[0], json=payload)
    assert created.status_code == 201
    assert client.post("/api/v1/sessions", headers=user[0], json=payload).json() == created.json()
    check(user, 17)
    check(user2, 0)
    path = "/api/v1/sessions/" + str(created.json())
    assert client.put(path+"/duration", headers=user[0], json={"duration": 32}).status_code == 200
    check(user, 32)
    with SessionLocal() as db:
        row = db.get(StudySession, created.json())
        row.duration = 999
        db.flush()
        db.rollback()
        row.user_id = db.query(User).filter_by(username=user2[1]).one().id
        row.timestamp -= DAY
        db.commit()
    check(user, 0)
    check(user2, 32)
    assert client.delete(path, headers=user2[0]).status_code == 204
    check(user2, 0)
    with SessionLocal() as db:
        db.delete(db.get(StudySession, created.json()))
        db.commit()
    check(user2, 0)
