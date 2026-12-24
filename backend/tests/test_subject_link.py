def test_subject_link(client, user, user2):
    base = "/api/v1"
    a, b = user[0], user2[0]
    fields = {"name":"英语","color":"#123456"}
    sid = client.post(base+"/subjects",headers=a,json=fields).json()
    sub = base+f"/subjects/{sid}"
    assert client.put(sub,headers=b,json=fields).status_code == 404
    assert client.put(sub,headers=a,json=dict(fields,name="听力")).json()["name"]=="听力"
    task = {"title":"training","plannedMinutes":30,"subjectId":sid}
    assert client.post(base+"/tasks",headers=b,json=task).status_code == 404
    tid = client.post(base+"/tasks",headers=a,json=task).json()
    url = base+f"/tasks/{tid}"
    def read():
        return client.get(base+"/tasks?includeSubject=true",headers=a).json()[0]
    assert read()["subjectId"] == sid
    client.put(url,headers=a,json={"subjectId":None})
    assert read()["subjectId"] is None
    client.put(url,headers=a,json={"subjectId":sid})
    assert client.post(url+"/complete",headers=a,json={"actualSeconds":1080}).json()["subjectId"]==sid
    def event():
        row, = client.get(base+"/sessions",headers=a).json()
        return row
    assert event()["subjectId"]==sid and event()["duration"]==18
    assert client.delete(sub,headers=a).status_code==204
    assert read()["subjectId"] is None
    assert event()["subjectId"] is None and event()["duration"]==18


def test_item_rounds(client, user, user2):
    h = user[0]
    base = "/api/v1/"
    fields = {"name":"健身","color":"#94DFCC"}
    sid = client.post(base+"subjects",headers=h,json=fields).json()
    url = base+f"subjects/{sid}"
    for title, duration in [("跑步",45), ("瑜伽",30)]:
        tid = client.post(base+"tasks",headers=h,json=dict(title=title,plannedMinutes=duration,subjectId=sid)).json()
        task = base+f"tasks/{tid}"
        for _ in range(2):
            assert client.post(task+"/sessions",headers=h,json=dict(clientId=title,duration=duration)).is_success
        assert client.put(task,headers=h,json={"subjectId":None}).is_success
    fields.update(name="运动",archived=True)
    assert client.put(url,headers=user2[0],json=fields).status_code == 404
    assert client.put(url,headers=h,json=fields).json()["archived"]
    rows = client.get(base+"sessions?focus=1",headers=h).json()
    assert sum(r["duration"] for r in rows if r["subjectId"] == sid)==75
    assert {r["title"] for r in rows}=={"跑步","瑜伽"}
    assert not client.put(url,headers=h,json=dict(fields,archived=False)).json()["archived"]
