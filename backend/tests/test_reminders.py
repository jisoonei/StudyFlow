"""B1 第 5 项验收：提醒、考试倒计时、历史分类偏好三组端点。"""


def _list(client, headers, path):
    r = client.get(path, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


def test_reminder_crud(client, user):
    headers, _ = user

    r = client.post(
        "/api/v1/reminders",
        json={"title": "背单词", "time": "08:00", "days": [0, 2, 4], "message": "起床后背 20 个"},
        headers=headers,
    )
    assert r.status_code == 201, r.text
    reminder_id = r.json()

    items = _list(client, headers, "/api/v1/reminders")
    assert len(items) == 1
    assert items[0]["title"] == "背单词"
    assert items[0]["time"] == "08:00"
    assert items[0]["days"] == [0, 2, 4]
    assert items[0]["enabled"] is True

    r = client.put(
        f"/api/v1/reminders/{reminder_id}",
        json={"enabled": False, "time": "09:30"},
        headers=headers,
    )
    assert r.status_code == 200, r.text
    updated = r.json()
    assert updated["enabled"] is False
    assert updated["time"] == "09:30"
    assert updated["title"] == "背单词"  # 未提交字段保持不变

    assert client.delete(f"/api/v1/reminders/{reminder_id}", headers=headers).status_code == 204
    assert _list(client, headers, "/api/v1/reminders") == []


def test_reminder_isolated_between_users(client, user, user2):
    headers_a, _ = user
    headers_b, _ = user2

    reminder_id = client.post(
        "/api/v1/reminders", json={"title": "喝水", "time": "15:00", "days": [1, 3]}, headers=headers_a
    ).json()

    assert _list(client, headers_b, "/api/v1/reminders") == []
    assert client.delete(f"/api/v1/reminders/{reminder_id}", headers=headers_b).status_code == 404
    assert len(_list(client, headers_a, "/api/v1/reminders")) == 1


def test_countdown_crud_and_order(client, user):
    headers, _ = user

    later = client.post("/api/v1/countdowns", json={"name": "期末考试", "date": 1_800_000_000_000}, headers=headers)
    earlier = client.post("/api/v1/countdowns", json={"name": "月考", "date": 1_700_000_000_000}, headers=headers)
    assert later.status_code == 201 and earlier.status_code == 201

    items = _list(client, headers, "/api/v1/countdowns")
    assert [c["name"] for c in items] == ["月考", "期末考试"]  # 按日期升序
    assert items[0]["date"] == 1_700_000_000_000

    assert client.delete(f"/api/v1/countdowns/{later.json()}", headers=headers).status_code == 204
    assert [c["name"] for c in _list(client, headers, "/api/v1/countdowns")] == ["月考"]


def test_countdown_isolated_between_users(client, user, user2):
    headers_a, _ = user
    headers_b, _ = user2

    countdown_id = client.post(
        "/api/v1/countdowns", json={"name": "四级", "date": 1_800_000_000_000}, headers=headers_a
    ).json()

    assert _list(client, headers_b, "/api/v1/countdowns") == []
    assert client.delete(f"/api/v1/countdowns/{countdown_id}", headers=headers_b).status_code == 404
    assert len(_list(client, headers_a, "/api/v1/countdowns")) == 1


def test_preferences_default_and_update(client, user):
    headers, _ = user

    assert _list(client, headers, "/api/v1/preferences/summary") == {"categories": []}

    r = client.put("/api/v1/preferences/summary", json={"categories": ["数学", "英语"]}, headers=headers)
    assert r.status_code == 200, r.text
    assert r.json() == {"categories": ["数学", "英语"]}
    assert _list(client, headers, "/api/v1/preferences/summary") == {"categories": ["数学", "英语"]}

    # 再次写入为整体替换，不累加
    client.put("/api/v1/preferences/summary", json={"categories": ["物理"]}, headers=headers)
    assert _list(client, headers, "/api/v1/preferences/summary") == {"categories": ["物理"]}


def test_preferences_isolated_between_users(client, user, user2):
    headers_a, _ = user
    headers_b, _ = user2

    client.put("/api/v1/preferences/summary", json={"categories": ["数学"]}, headers=headers_a)

    assert _list(client, headers_b, "/api/v1/preferences/summary") == {"categories": []}
