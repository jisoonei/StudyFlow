import time

from app.database import SessionLocal
from app.models import User, Subject, StudySession


def test_history(client, user, user2):
    h = user[0]
    path = "/api/v1/chat/history"
    assert client.get(path).status_code == 401
    line = dict(type="ai", text="测试")
    body = dict(revision=0, epoch=0, threads=[
        dict(id=str(i), time=i, lines=[line]*20) for i in range(2)
    ])
    saved = client.put(path, headers=h, json=body).json()
    assert [len(t["lines"]) for t in saved["threads"]] == [20, 10]
    assert client.put(path, headers=h, json=body).status_code == 409
    assert client.get(path, headers=user2[0]).json()["threads"] == []
    assert client.put(path, headers=h, json=saved).json()["threads"] == saved["threads"]
    assert client.delete(path+"?revision=1", headers=h).status_code == 409
    assert client.delete(path+"?revision=2", headers=h).json()["epoch"] == 1
    assert client.put(path, headers=h, json=dict(body, revision=3)).status_code == 409
    assert client.get(path, headers=h).json()["threads"] == []
    line["action"] = "delete"
    assert client.put(path, headers=h, json=body).status_code == 422


def test_context(client, user, user2):
    with SessionLocal() as db:
        uid = db.query(User).filter_by(username=user[1]).one().id
        item = Subject(user_id=uid, name="运动")
        db.add(item)
        db.flush()
        for title, minutes in [("跑步", 45), ("瑜伽", 37), ("散步", 25), ("已删除", 10)]:
            db.add(StudySession(user_id=uid, title=title, duration=minutes,
                                subject_id=item.id, timestamp=int(time.time()*1000)-1000,
                                deleted_at=1 if minutes == 10 else None))
        db.commit()
    def ask(q, prev="", h=user[0]):
        return client.post("/api/v1/chat/assist", headers=h,
                           json=dict(question=q, previous=prev)).json()["answer"]
    q = "这周运动花了多长时间"
    assert "3 次，共 107 分钟" in ask(q)
    assert "0 次" in ask("那上周呢？", q)
    assert ask(q, h=user2[0]) is None
    assert ask("创建运动待办") is None


def test_assist_uses_historical_names_and_valid_events(client, user):
    from app.models import Task

    with SessionLocal() as db:
        uid = db.query(User).filter_by(username=user[1]).one().id
        sport = Subject(user_id=uid, name="运动", archived=True)
        book = Subject(user_id=uid, name="阅读")
        db.add_all([sport, book])
        db.flush()
        task = Task(user_id=uid, title="阅读", subject_id=book.id, planned_minutes=20, created_at=1)
        db.add(task)
        db.flush()

        def event(minutes, **fields):
            db.add(StudySession(user_id=uid, duration=minutes, timestamp=1000, **fields))

        event(10, task_id=task.id, title="运动")
        event(20, task_id=task.id, subject_id=sport.id, title="阅读")
        event(30, task_id=task.id, subject_id=book.id, title="阅读")
        event(5, notes="自由专注：运动")
        event(2, task_id=task.id, title="  ")
        event(3, notes="运动")  # unstructured notes are not item labels
        event(0, subject_id=sport.id)
        event(-1, subject_id=sport.id)
        db.commit()

    def ask(name):
        r = client.post("/api/v1/chat/assist", headers=user[0], json={"question": name+"多久"})
        return r.json()["answer"]

    assert ask("运动") == "累计「运动」专注 3 次，共 35 分钟。"
    assert ask("阅读") == "累计「阅读」专注 2 次，共 32 分钟。"


def test_clear_receipt_is_account_scoped_and_expires_on_next_clear(client, user, user2):
    path = "/api/v1/chat/history"
    h = user[0]
    check = path + "?clearId=first"
    assert client.delete(check + "&revision=0", headers=h).status_code == 200
    assert client.get(check, headers=h).json()["clearConfirmed"] is True
    assert client.get(check, headers=user2[0]).json()["clearConfirmed"] is False
    assert client.get(path+"?clearId=other", headers=h).json()["clearConfirmed"] is False
    assert client.delete(path+"?revision=0&clearId=other", headers=h).status_code == 409
    assert client.get(check, headers=h).json()["clearConfirmed"] is True
    assert client.delete(path+"?revision=1", headers=h).status_code == 200
    assert client.get(check, headers=h).json()["clearConfirmed"] is False
    assert client.get(path, headers=h).json() == dict(revision=2, epoch=2, threads=[])
