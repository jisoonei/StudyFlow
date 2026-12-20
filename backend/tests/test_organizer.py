from copy import deepcopy

URL = "/api/v1/organizer"


def test_organizer(client, user, user2):
    a, name = user
    b, _ = user2
    assert client.get(URL).status_code == 401
    empty = client.get(URL, headers=a).json()
    assert empty == dict(revision=0, reminders=[], countdowns=[], start=None)
    data = dict(empty, start="2024-02-29", countdowns=[dict(id="date1", name="项目", date="2027-02-01")],
                reminders=[dict(id="r", title="阅读", time="12:20", days=[], message="", enabled=True,
                                date="2027-01-02", link=dict(kind="exam", examId="date1"))])
    assert client.put(URL, headers=a, json=data).json() == {"revision": 1}
    assert client.put(URL, headers=a, json=data).status_code == 409
    assert client.get(URL, headers=b).json() == empty
    assert client.get(URL+"?known=1", headers=a).status_code == 204
    current = client.get(URL, headers=a).json()
    assert current == dict(data, revision=1)
    edit = deepcopy(current)
    edit["reminders"][0].update(link=dict(kind="focus", mode="free", minutes=None, description=""),
                                 snoozeAt=1780000000000)
    assert client.put(URL, headers=a, json=edit).status_code == 200
    assert client.get(URL, headers=a).json() == dict(edit, revision=2)
    assert client.put(URL, headers=a, json=dict(empty, revision=1)).status_code == 409
    assert client.put(URL, headers=b, json=dict(empty, revision=2)).status_code == 409
    assert client.put(URL, headers=a, json=dict(empty, revision=2)).status_code == 200
    assert client.get(URL, headers=a).json() == dict(empty, revision=3)


def test_invalid_organizer(client, user):
    a, _ = user
    empty = client.get(URL, headers=a).json()
    row = dict(id="a", title="test", time="08:00", days=["周一"], enabled=True, message="")
    for patch in [dict(start="2025-02-29"), dict(user_id=1), dict(reminders=[row,row]),
                  dict(reminders=[dict(row,time="24:30")]),
                  dict(reminders=[dict(row,link=dict(kind="task",taskId=1,owner="other"))])]:
        assert client.put(URL, headers=a, json=dict(empty, **patch)).status_code == 422
    assert client.get(URL, headers=a).json() == empty
