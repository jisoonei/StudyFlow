"""B1 第 1-3 项验收：/api/v1 路由、sessions 字段与 clientId 幂等、软删除与修正时长。"""


def _create_session(client, headers, **body):
    return client.post("/api/v1/sessions", json=body, headers=headers)


def _list_sessions(client, headers):
    r = client.get("/api/v1/sessions", headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


def test_v1_and_legacy_paths_both_work(client, user):
    """旧 /api/* 与 /api/v1/* 命中同一实现，过渡期不破坏前端。"""
    headers, _ = user

    r = _create_session(client, headers, duration=20)
    assert r.status_code == 201, r.text
    session_id = r.json()

    r = client.post("/api/sessions", json={"duration": 15}, headers=headers)
    assert r.status_code == 201, r.text
    legacy_id = r.json()

    ids = [s["id"] for s in _list_sessions(client, headers)]
    assert session_id in ids and legacy_id in ids


def test_create_session_echoes_v1_fields(client, user):
    headers, _ = user
    occurred_at = 1_764_000_000_000

    r = _create_session(
        client,
        headers,
        title="线代刷题",
        duration=45,
        notes="第三章",
        occurredAt=occurred_at,
    )
    assert r.status_code == 201, r.text

    session = next(s for s in _list_sessions(client, headers) if s["id"] == r.json())
    assert session["title"] == "线代刷题"
    assert session["duration"] == 45
    assert session["occurredAt"] == occurred_at
    assert session["timestamp"] == occurred_at  # 旧字段兼容
    assert session["deletedAt"] is None


def test_create_session_defaults_occurred_at(client, user):
    headers, _ = user
    r = _create_session(client, headers, duration=10)
    session = next(s for s in _list_sessions(client, headers) if s["id"] == r.json())
    assert isinstance(session["occurredAt"], int) and session["occurredAt"] > 0


def test_client_id_idempotent(client, user):
    """同一 clientId 重复提交返回原 id，不新增记录。"""
    headers, _ = user
    body = {"duration": 30, "clientId": "cid-001"}

    first = _create_session(client, headers, **body)
    second = _create_session(client, headers, **body)
    assert first.status_code == 201 and second.status_code == 201
    assert first.json() == second.json()

    assert len([s for s in _list_sessions(client, headers) if s["id"] == first.json()]) == 1


def test_client_id_isolated_between_users(client, user, user2):
    """幂等键按用户隔离：两个用户可用同一 clientId 各记一条。"""
    headers_a, _ = user
    headers_b, _ = user2

    a = _create_session(client, headers_a, duration=10, clientId="same-cid")
    b = _create_session(client, headers_b, duration=20, clientId="same-cid")
    assert a.status_code == 201 and b.status_code == 201
    assert a.json() != b.json()


def test_soft_delete_hides_session(client, user):
    headers, _ = user
    session_id = _create_session(client, headers, duration=25).json()
    assert session_id in [s["id"] for s in _list_sessions(client, headers)]

    r = client.delete(f"/api/v1/sessions/{session_id}", headers=headers)
    assert r.status_code == 204

    assert session_id not in [s["id"] for s in _list_sessions(client, headers)]

    # 重复删除幂等，不报错
    assert client.delete(f"/api/v1/sessions/{session_id}", headers=headers).status_code == 204


def test_delete_others_session_returns_404(client, user, user2):
    headers_a, _ = user
    headers_b, _ = user2
    session_id = _create_session(client, headers_a, duration=15).json()

    r = client.delete(f"/api/v1/sessions/{session_id}", headers=headers_b)
    assert r.status_code == 404
    assert session_id in [s["id"] for s in _list_sessions(client, headers_a)]


def test_update_duration(client, user):
    headers, _ = user
    session_id = _create_session(client, headers, duration=50).json()

    r = client.put(f"/api/v1/sessions/{session_id}/duration", json={"duration": 20}, headers=headers)
    assert r.status_code == 200, r.text
    assert r.json()["duration"] == 20

    session = next(s for s in _list_sessions(client, headers) if s["id"] == session_id)
    assert session["duration"] == 20


def test_update_duration_syncs_task_actual_minutes(client, user):
    """契约 §13.2：修正事件时长同步任务 actual_minutes。"""
    headers, _ = user
    task_id = client.post(
        "/api/v1/tasks",
        json={"title": "阅读", "plannedMinutes": 30},
        headers=headers,
    ).json()
    session_id = _create_session(client, headers, duration=30, taskId=task_id).json()

    client.put(f"/api/v1/sessions/{session_id}/duration", json={"duration": 40}, headers=headers)

    tasks = client.get("/api/v1/tasks", headers=headers).json()
    task = next(t for t in tasks if t["id"] == task_id)
    assert task["actualMinutes"] == 40


def test_update_duration_rejects_legacy_minutes_field(client, user):
    """B2-01 回归：前端旧实现发送 minutes 时应 422，原值保持不变。"""
    headers, _ = user
    session_id = _create_session(client, headers, duration=17).json()

    r = client.put(
        f"/api/v1/sessions/{session_id}/duration",
        json={"minutes": 25},
        headers=headers,
    )
    assert r.status_code == 422

    session = next(s for s in _list_sessions(client, headers) if s["id"] == session_id)
    assert session["duration"] == 17


def test_update_duration_of_deleted_session_returns_404(client, user):
    headers, _ = user
    session_id = _create_session(client, headers, duration=30).json()
    client.delete(f"/api/v1/sessions/{session_id}", headers=headers)

    r = client.put(f"/api/v1/sessions/{session_id}/duration", json={"duration": 10}, headers=headers)
    assert r.status_code == 404


def test_create_session_with_unknown_task_rejected(client, user):
    headers, _ = user
    r = _create_session(client, headers, duration=10, taskId=999999)
    assert r.status_code == 400
