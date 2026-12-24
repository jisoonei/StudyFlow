def test_rounds_and_check(client, user):
    h, _ = user
    def call(path, body=None, method="post"):
        r = client.request(method, "/api/v1/"+path, json=body, headers=h)
        assert r.is_success, r.text
        return r.json() if r.content else None
    cid = call("collections", {"name":"运动"})
    tid = call("tasks", {"title":"跑步","collectionId":cid,"timerMode":"up","plannedMinutes":25})
    path = f"tasks/{tid}"
    assert call("tasks?focus=1",method="get")[0]["timerMode"]=="up"
    for key in ("a","a","b"):
        call(path+"/sessions",{"duration":25,"clientId":key})
    assert call("tasks",method="get")[0]["status"]=="todo"
    for _ in range(2):
        assert call(path+"/mark-done")["actualMinutes"]==50
    call(path,method="delete")
    call(f"collections/{cid}",method="delete")
    rows=call("sessions?focus=1",method="get")
    assert len(rows)==2 and all(r["collectionNameSnapshot"]=="运动" for r in rows)
    other=call("tasks",{"title":"取快递","plannedMinutes":10})
    assert call(f"tasks/{other}/mark-done")["actualMinutes"]==0
    assert call("stats",method="get")["totalToday"]==50


def test_restore_same_item(client, user, user2):
    headers, _ = user
    url = "/api/v1/tasks"
    task = client.post(url, headers=headers, json={"title":"阅读","timerMode":"up","plannedMinutes":20}).json()
    url += f"/{task}"
    def post(path, h=headers, **data):
        return client.post(url+path, headers=h, json=data)
    assert post("/sessions", duration=8, clientId="r1").is_success
    stamp = post("/mark-done").json()["completedAt"]
    path = f"/restore?completedAt={stamp}"
    assert post(path, user2[0]).status_code == 404
    assert post("/restore?completedAt=0").status_code == 409
    for _ in range(2):
        r = post(path).json()
        assert r["id"] == task and r["status"] == "todo" and r["completedAt"] is None
    assert post("/sessions", duration=5, clientId="r2").is_success
    assert post("/mark-done").json()["actualMinutes"] == 13
    assert client.get("/api/v1/stats", headers=headers).json()["totalToday"] == 13
