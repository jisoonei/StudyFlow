"""多用户数据隔离基线（B1 验收项的前置检查）。"""


def test_subjects_isolated_between_users(client, user, user2):
    headers_a, _ = user
    headers_b, _ = user2

    r = client.post("/api/subjects", json={"name": "英语", "color": "#FFB7C5", "daily_goal": 30}, headers=headers_a)
    assert r.status_code == 201
    subject_a = r.json()

    list_a = client.get("/api/subjects", headers=headers_a).json()
    list_b = client.get("/api/subjects", headers=headers_b).json()
    assert any(s["id"] == subject_a for s in list_a)
    assert all(s["id"] != subject_a for s in list_b)


def test_delete_others_subject_returns_404(client, user, user2):
    headers_a, _ = user
    headers_b, _ = user2

    r = client.post("/api/subjects", json={"name": "数学", "color": "#FFB7C5"}, headers=headers_a)
    subject_a = r.json()

    # B 尝试删除 A 的科目：查不到归属 → 404
    r = client.delete(f"/api/subjects/{subject_a}", headers=headers_b)
    assert r.status_code == 404

    # 归属者删除成功
    r = client.delete(f"/api/subjects/{subject_a}", headers=headers_a)
    assert r.status_code == 204
