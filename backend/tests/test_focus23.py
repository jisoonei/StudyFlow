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
