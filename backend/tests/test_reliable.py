from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest


@pytest.mark.parametrize("route,fields", [
    ("tasks", {"plannedMinutes": 25, "description": "notes"}),
    ("reminders", {"time": "08:30", "days": [1, 3]}),
])
def test_retry_edit_delete(client, user, user2, route, fields):
    url = "/api/v1/reliable/" + route
    old = "/api/v1/" + route
    a, b = user[0], user2[0]
    body = dict(fields, title="same", clientRequestId=str(uuid4()))

    def submit():
        return client.post(url, headers=a, json=body)

    with ThreadPoolExecutor(5) as pool:
        responses = list(pool.map(lambda _: submit(), range(5)))
    assert all(r.status_code == 201 for r in responses)
    target, = {r.json() for r in responses}
    item = url + "/" + str(target)
    row, = client.get(url, headers=a).json()
    assert row["id"] == target
    assert client.post(url, headers=b, json=body).json() != target
    assert client.post(url, headers=a, json=dict(body, title="changed")).status_code == 409
    assert client.post(url, headers=a, json=dict(body, clientRequestId=str(uuid4()))).json() != target
    patch = {"expectedVersion": row["version"], "title": "edited"}
    assert client.put(item, headers=b, json=patch).status_code == 404
    assert client.put(item, headers=a, json={"title": "bad"}).status_code == 422
    with ThreadPoolExecutor(2) as pool:
        results = list(pool.map(lambda title: client.put(
            item, headers=a, json=dict(patch, title=title)), ["A", "B"]))
    assert sorted(r.status_code for r in results) == [200, 409]
    changed = next(r.json() for r in results if r.status_code == 200)
    assert changed["version"] != row["version"]
    assert submit().json() == target
    assert client.put(old + "/" + str(target), headers=a, json={"title":"legacy"}).status_code == 200
    assert client.put(item, headers=a, json=dict(patch, expectedVersion=changed["version"])).status_code == 409
    assert client.delete(old + "/" + str(target), headers=a).status_code == 204
    assert submit().status_code == 410


def test_retry_completion_and_rollback(client, user):
    a = user[0]
    url = "/api/v1/reliable/tasks"
    body = dict(title="study", plannedMinutes=25, clientRequestId=str(uuid4()))
    bad = client.post(url, headers=a, json=dict(body, collectionId=999999))
    assert bad.status_code == 400
    task = client.post(url, headers=a, json=body).json()
    done = url + f"/{task}/complete"
    record = dict(actualSeconds=720, clientRequestId=str(uuid4()))
    with ThreadPoolExecutor(5) as pool:
        results = list(pool.map(lambda _: client.post(done, headers=a, json=record), range(5)))
    assert all(r.status_code == 200 and r.json()["actualMinutes"] == 12 for r in results)
    assert client.post(done, headers=a, json=dict(record, actualSeconds=90)).status_code == 409
    event, = client.get("/api/v1/sessions", headers=a).json()
    assert event["taskId"] == task and event["duration"] == 12
