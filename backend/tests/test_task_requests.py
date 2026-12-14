from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest
from sqlalchemy import event

from app.models import Task, User
from app.database import SessionLocal

url = "/api/v1/task-requests"


def account_id(user):
    with SessionLocal() as db:
        return str(db.query(User).filter_by(username=user[1]).one().id)


@pytest.fixture
def request_data(monkeypatch, user, user2):
    monkeypatch.setenv(
        "TASK_CREATE_USER_IDS", account_id(user) + "," + account_id(user2)
    )
    monkeypatch.setenv("TASK_CREATE_V1", "true")
    monkeypatch.setenv("TASK_RECEIPT_SECRET", uuid4().hex)
    return {"clientRequestId": str(uuid4()), "title": "  读书  ", "plannedMinutes": 30}


def read(client, headers, data):
    return client.get(
        url, headers={**headers, "X-Task-Request-Id": data["clientRequestId"]}
    )


def test_gate_and_validation(client, user, request_data, monkeypatch):
    h, _ = user
    d = request_data
    assert client.post(url, json=d).status_code == 401
    for invalid in (
        {"plannedMinutes": 0},
        {"title": " "},
        {"plannedMinutes": True},
        {"clientRequestId": "bad"},
        {"thenStart": True},
        {"userId": 1},
    ):
        assert client.post(url, headers=h, json={**d, **invalid}).status_code == 422
    assert client.get(url + "/capability", headers=h).json()["taskCreateIdempotencyV1"]
    monkeypatch.delenv("TASK_RECEIPT_SECRET")
    assert client.post(url, headers=h, json=d).status_code == 403
    monkeypatch.delenv("TASK_CREATE_V1")
    assert not client.get(url + "/capability", headers=h).json()[
        "taskCreateIdempotencyV1"
    ]
    assert client.post(url, headers=h, json=d).status_code == 403
    assert read(client, h, d).status_code == 404


def test_replay_and_owner(client, user, user2, request_data, monkeypatch):
    h, _ = user
    other, _ = user2
    d = request_data
    result = client.post(url, headers=h, json=d)
    assert result.status_code == 201
    task = result.json()["taskId"]
    assert read(client, other, d).status_code == 404
    assert read(client, h, d).headers["cache-control"] == "no-store"
    replay = client.post(url, headers=h, json={**d, "title": "读书"})
    assert replay.status_code == 200
    assert replay.json() == {"taskId": task, "status": "todo", "replayed": True}
    assert (
        client.post(url, headers=h, json={**d, "plannedMinutes": 31}).status_code == 409
    )
    assert client.post(url, headers=other, json=d).json()["taskId"] != task
    assert not client.get("/api/v1/sessions", headers=h).json()
    assert (
        client.post(
            f"/api/v1/tasks/{task}/complete", headers=h, json={"actualSeconds": 120}
        ).status_code
        == 200
    )
    assert client.post(url, headers=h, json=d).json()["status"] == "done"
    monkeypatch.delenv("TASK_CREATE_V1")
    assert read(client, h, d).json()["status"] == "done"


def test_deleted_never_recreated(client, user, request_data):
    h, _ = user
    d = request_data
    task = client.post(url, headers=h, json=d).json()["taskId"]
    assert client.delete(f"/api/v1/tasks/{task}", headers=h).status_code == 204
    client.post(
        "/api/v1/tasks", headers=h, json={"title": "另一个", "plannedMinutes": 30}
    )
    assert client.post(url, headers=h, json=d).json() == {
        "taskId": None,
        "status": "deleted",
        "replayed": True,
    }
    assert len(client.get("/api/v1/tasks", headers=h).json()) == 1


def test_parallel(client, user, request_data):
    h, _ = user
    with ThreadPoolExecutor(max_workers=5) as pool:
        replies = list(
            pool.map(lambda _: client.post(url, headers=h, json=request_data), range(5))
        )
    assert sorted(r.status_code for r in replies) == [200] * 4 + [201]
    assert len({r.json()["taskId"] for r in replies}) == 1
    assert len(client.get("/api/v1/tasks", headers=h).json()) == 1


def test_rollback_after_flush(client, user, request_data):
    h, _ = user

    def crash(*args):
        raise RuntimeError("test rollback")

    event.listen(Task, "after_insert", crash)
    try:
        with pytest.raises(RuntimeError, match="test rollback"):
            client.post(url, headers=h, json=request_data)
    finally:
        event.remove(Task, "after_insert", crash)
    assert read(client, h, request_data).status_code == 404
    assert not client.get("/api/v1/tasks", headers=h).json()
    assert client.post(url, headers=h, json=request_data).status_code == 201


def test_pilot_fail_closed(client, user, user2, request_data, monkeypatch):
    h, _ = user
    other, _ = user2
    good = account_id(user)
    monkeypatch.setenv("TASK_CREATE_USER_IDS", good)
    assert client.get(url + "/capability", headers=h).json()["taskCreateIdempotencyV1"]
    assert not client.get(url + "/capability", headers=other).json()[
        "taskCreateIdempotencyV1"
    ]
    assert client.post(url, headers=other, json=request_data).status_code == 403
    assert client.post(url, headers=h, json=request_data).status_code == 201
    for bad in ("", "*", good + ",*", good + ",", "0" + good, account_id(user2)):
        monkeypatch.setenv("TASK_CREATE_USER_IDS", bad)
        assert not client.get(url + "/capability", headers=h).json()[
            "taskCreateIdempotencyV1"
        ]
        assert client.post(url, headers=h, json=request_data).status_code == 403
        assert read(client, h, request_data).json()["status"] == "todo"


def test_web_create_wechat_completion_and_late_retry(client, user, user2, request_data, monkeypatch):
    """A lost web reply followed by a mobile completion must not create a second task."""
    from app import wechat

    web, name = user
    other, _ = user2
    identity = "fixture_" + uuid4().hex
    codes = {"bind": identity, "login": identity}
    monkeypatch.setenv("WECHAT_CONTAINER_TRUSTED", "false")
    monkeypatch.setattr(wechat, "exchange_code_for_openid", codes.pop)
    bound = client.post("/api/v1/auth/bind", headers=web, json={"code": "bind"})
    assert bound.status_code == 200
    created = client.post(url, headers=web, json=request_data)
    assert created.status_code == 201

    login = client.post("/api/v1/auth/wechat/login", json={"code": "login"}).json()
    assert login["username"] == name and not login["isNew"] and not codes
    mobile = {"Authorization": "Bearer " + login["token"]}
    tasks = client.get("/api/v1/tasks", headers=mobile).json()
    assert len(tasks) == 1
    task_id = tasks[0]["id"]
    assert task_id == created.json()["taskId"]
    finish = f"/api/v1/tasks/{task_id}/complete"
    for headers, status in [(other, 404), (mobile, 200), (mobile, 400)]:
        assert client.post(finish, headers=headers, json={"actualSeconds": 420}).status_code == status

    replay = client.post(url, headers=web, json=request_data)
    assert replay.status_code == 200
    assert replay.json() == {"taskId": task_id, "status": "done", "replayed": True}
    assert read(client, other, request_data).status_code == 404
    assert not client.get("/api/v1/sessions", headers=other).json()
    monkeypatch.setenv("TASK_CREATE_V1", "false")
    assert read(client, web, request_data).json()["status"] == "done"
    assert client.post(url, headers=web, json=request_data).status_code == 403
    for headers in (web, mobile):
        events = client.get("/api/v1/sessions", headers=headers).json()
        assert [(e["taskId"], e["duration"]) for e in events] == [(task_id, 7)]
        assert len(client.get("/api/v1/tasks", headers=headers).json()) == 1
