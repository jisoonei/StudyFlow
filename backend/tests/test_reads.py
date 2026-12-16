from datetime import datetime

import pytest

from app import reads
from app.database import SessionLocal
from app.models import StudySession, Subject, Task, User

BASE = "/api/v1/"
NOW = int(datetime.fromisoformat("2026-06-01T18:00:00+08:00").timestamp() * 1000)
HOUR = 3600000
START = NOW - 18 * HOUR


@pytest.fixture
def data(user, user2, monkeypatch):
    monkeypatch.setattr(reads, "_now", lambda: NOW)
    with SessionLocal() as db:
        uid, other = [db.query(User).filter_by(username=u[1]).one().id for u in (user, user2)]
        subjects = [Subject(user_id=i, name="same") for i in (uid, other)]
        db.add_all(subjects)
        db.flush()
        own, foreign = (s.id for s in subjects)
        tasks = [Task(user_id=i, title="same", created_at=NOW, planned_minutes=99)
                 for i in [uid] * 5 + [other]]
        tasks[0].collection_id = 7
        tasks[1].status = "done"
        db.add_all(tasks)
        db.flush()
        ids = [task.id for task in tasks]
        for ts, minutes, subject, task in [
            (START - 1, 1, None, None), (START, 2, own, None),
            (START + 6 * HOUR, 3, foreign, None), (NOW - 6 * HOUR, 4, None, ids[0]),
            (NOW, 5, None, None), (NOW, 6, None, None), (NOW, 7, None, None),
            (NOW + 1, 10, None, None), (NOW, 0, None, None),
        ]:
            db.add(StudySession(user_id=uid, timestamp=ts, duration=minutes,
                                subject_id=subject, task_id=task))
        db.add(StudySession(user_id=other, timestamp=NOW, duration=888))
        db.add(StudySession(user_id=uid, timestamp=NOW, duration=888, deleted_at=NOW))
        db.commit()
        return uid, ids, own


def test_analytics(client, user, data):
    _, _, own = data
    def read(start, end):
        return client.get(BASE + "dashboard/analytics", headers=user[0],
                          params={"startMs": start, "endMs": end})

    result = read(START, NOW + 2).json()
    assert result["totalMinutes"] == 27 and result["count"] == 6
    assert result["days"] == [{"dayStart": START, "minutes": 27, "count": 6}]
    assert [p["minutes"] for p in result["periods"]] == [2, 3, 4, 18]
    assert {s["key"]: s["minutes"] for s in result["subjects"]} == {
        f"subject:{own}": 2, "missing-subject": 3, "task-unclassified": 4, "free": 18,
    }
    assert read(START - 1, START).json()["totalMinutes"] == 1
    assert read(START, NOW).json()["totalMinutes"] == 9
    assert read(NOW + 1, NOW + 2).json()["days"] == []
    assert read(0, 367 * reads.DAY).status_code == 422
    assert read(NOW, NOW).status_code == 422


@pytest.mark.parametrize("kind", ["sessions", "tasks"])
def test_walk(client, user, user2, data, kind):
    uid, ids, _ = data
    def page(headers=user[0], **params):
        return client.get(BASE + kind + "/page", headers=headers, params=params)

    first = page(limit=2).json()
    cursor = first["nextCursor"]
    assert cursor and page(user2[0], cursor=cursor).status_code == 400
    for bad in [cursor + "x", "invalid", "1.1.1.1.非"]:
        assert page(cursor=bad).status_code == 400
    assert page(limit=101).status_code == 422
    assert page(limit=0).status_code == 422
    params = {"collectionId": 7} if kind == "tasks" else {"startMs": START}
    assert page(cursor=cursor, **params).status_code == 400
    with SessionLocal() as db:
        row = (Task(user_id=uid, title="later", planned_minutes=1, created_at=NOW-1)
               if kind == "tasks" else StudySession(user_id=uid, duration=777, timestamp=NOW-1))
        db.add(row)
        db.commit()
        new_id = row.id
    items = first["items"]
    while cursor:
        result = page(limit=1, cursor=cursor).json()
        assert result["asOf"] == first["asOf"]
        items.extend(result["items"])
        cursor = result["nextCursor"]
        assert len(items) <= 7
    keys = [i["id"] for i in items]
    assert new_id not in keys
    assert len(keys) == len(set(keys))
    if kind == "tasks":
        assert keys == ids[:-1][::-1]
    else:
        assert [i["duration"] for i in items] == [7, 6, 5, 4, 3, 2, 1]


def test_filters_and_lookup(client, user, data):
    _, ids, own = data
    def get(path, **params):
        return client.get(BASE + path, headers=user[0], params=params)

    assert len(get("tasks/page", status="todo", collectionId=0).json()["items"]) == 3
    assert get("tasks/page", collectionId=7).json()["items"][0]["id"] == ids[0]
    assert get("tasks/page", status="unexpected").status_code == 422
    assert get("sessions/page", subjectId=own).json()["items"][0]["duration"] == 2
    assert get("sessions/page", taskId=ids[0]).json()["items"][0]["duration"] == 4
    assert len(get("sessions/page", startMs=START, endMs=NOW).json()["items"]) == 3
    assert get("sessions/page", startMs=NOW, endMs=NOW).status_code == 422
    cursor = get("tasks/page", limit=1).json()["nextCursor"]
    assert get("sessions/page", cursor=cursor).status_code == 400
    result = get("tasks/lookup", ids=[ids[2], ids[2], ids[-1], ids[0], 2147483647])
    assert [t["id"] for t in result.json()] == [ids[2], ids[0]]
    for invalid in [[0], [-1], [1] * 101]:
        assert get("tasks/lookup", ids=invalid).status_code == 422


def test_requires_auth(client):
    for path in ["tasks/page", "sessions/page", "tasks/lookup?ids=1",
                 "dashboard/analytics?startMs=0&endMs=1"]:
        assert client.get(BASE + path).status_code == 401


def test_full_list_compatibility(client, user, data):
    _, ids, _ = data
    headers = user[0]
    for prefix in ["/api/", BASE]:
        def read(path):
            response = client.get(prefix + path, headers=headers)
            assert response.status_code == 200
            return response.json()

        events = read("sessions")
        assert len(events) == 9  # Legacy lists include future and zero-duration rows.
        assert all(e["timestamp"] == e["occurredAt"] and e["deletedAt"] is None for e in events)
        assert set(events[0]) == {"id", "title", "subjectId", "taskId", "notes",
                                  "timestamp", "occurredAt", "duration", "deletedAt"}
        assert [e["timestamp"] for e in events] == sorted(
            [e["timestamp"] for e in events], reverse=True
        )
        tasks = read("tasks")
        assert len(tasks) == 5
        assert set(tasks[0]) == {"id", "title", "description", "plannedMinutes", "actualMinutes",
                                 "status", "collectionId", "createdAt", "completedAt"}
        assert [t["id"] for t in read("tasks?collection_id=7&status=todo")] == [ids[0]]
        assert read("profile") is read("goal") is None
        for path in ["sessions", "tasks", "profile", "goal"]:
            assert client.get(prefix + path).status_code == 401
