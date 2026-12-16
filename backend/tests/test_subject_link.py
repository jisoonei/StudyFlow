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
