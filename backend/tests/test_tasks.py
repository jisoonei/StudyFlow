"""B1 第 4 项验收：完成任务写事件（同事务）、统计只读未删除事件。"""


def _create_task(client, headers, title="背单词", planned_minutes=30):
    r = client.post("/api/v1/tasks", json={"title": title, "plannedMinutes": planned_minutes}, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


def _complete(client, headers, task_id, seconds):
    return client.post(f"/api/v1/tasks/{task_id}/complete", json={"actualSeconds": seconds}, headers=headers)


def _sessions(client, headers):
    return client.get("/api/v1/sessions", headers=headers).json()


def _total_today(client, headers):
    r = client.get("/api/v1/stats", headers=headers)
    assert r.status_code == 200, r.text
    return r.json()["totalToday"]


def test_complete_task_writes_event(client, user):
    headers, _ = user
    task_id = _create_task(client, headers)

    r = _complete(client, headers, task_id, 1200)
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "done"
    assert r.json()["actualMinutes"] == 20

    events = [s for s in _sessions(client, headers) if s["taskId"] == task_id]
    assert len(events) == 1
    event = events[0]
    assert event["title"] == "背单词"
    assert event["duration"] == 20
    assert event["subjectId"] is None


def test_complete_task_rounds_up_to_one_minute(client, user):
    headers, _ = user
    task_id = _create_task(client, headers)

    r = _complete(client, headers, task_id, 30)
    assert r.status_code == 200
    assert r.json()["actualMinutes"] == 1

    event = next(s for s in _sessions(client, headers) if s["taskId"] == task_id)
    assert event["duration"] == 1


def test_complete_twice_does_not_duplicate_event(client, user):
    headers, _ = user
    task_id = _create_task(client, headers)

    assert _complete(client, headers, task_id, 600).status_code == 200
    assert _complete(client, headers, task_id, 600).status_code == 400

    assert len([s for s in _sessions(client, headers) if s["taskId"] == task_id]) == 1


def test_stats_counts_event_once(client, user):
    """统计只读事件，不再叠加任务表：完成 20 分钟任务后今日合计应为 20。"""
    headers, _ = user
    task_id = _create_task(client, headers)
    _complete(client, headers, task_id, 1200)

    assert _total_today(client, headers) == 20


def test_stats_excludes_deleted_event(client, user):
    headers, _ = user
    session_id = client.post("/api/v1/sessions", json={"duration": 25, "clientId": "stats-del"}, headers=headers).json()
    assert _total_today(client, headers) == 25

    assert client.delete(f"/api/v1/sessions/{session_id}", headers=headers).status_code == 204
    assert _total_today(client, headers) == 0


def test_stats_drops_completed_task_event_after_delete(client, user):
    """删掉任务产生的事件后统计归零，证明任务表不参与统计。"""
    headers, _ = user
    task_id = _create_task(client, headers)
    _complete(client, headers, task_id, 900)
    event_id = next(s for s in _sessions(client, headers) if s["taskId"] == task_id)["id"]
    assert _total_today(client, headers) == 15

    client.delete(f"/api/v1/sessions/{event_id}", headers=headers)
    assert _total_today(client, headers) == 0
