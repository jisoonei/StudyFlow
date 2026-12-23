"""真实 HTTP 冒烟脚本，供 CI 的 MySQL / 容器 job 使用。

不依赖 pytest，也不直接连数据库；只通过 HTTP 验证真实服务。
"""

from concurrent.futures import ThreadPoolExecutor
import json
import os
import sys
import uuid
import urllib.error
import urllib.request

BASE = os.environ.get("SMOKE_BASE_URL", "http://127.0.0.1:8000/api/v1")


def call(method, path, token=None, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req, timeout=15) as res:
            raw = res.read()
            return res.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as exc:
        raw = exc.read()
        try:
            parsed = json.loads(raw) if raw else None
        except ValueError:
            parsed = raw.decode(errors="replace")
        return exc.code, parsed


def expect(name, cond, detail=""):
    if not cond:
        print(f"FAIL {name} :: {detail}")
        raise SystemExit(1)
    print(f"PASS {name}")


def register(prefix):
    # 注册规则：用户名 trim 后最多 10 个码点
    username = f"{prefix[:6]}_{uuid.uuid4().hex[:3]}"
    status, body = call("POST", "/auth/register", body={"username": username, "password": "pass123456"})
    expect(f"register {prefix}", status == 201, f"{status} {body}")
    return username, body["token"]


def main():
    status, body = call("GET", "/health")
    expect("health", status == 200 and body.get("status") == "ok", f"{status} {body}")

    _, token_a = register("mysql_a")
    _, token_b = register("mysql_b")
    headers_a = {"token": token_a}
    snapshot = {"revision": 0, "start":"2025-12-31", "reminders":[],
                "countdowns":[{"id":"test","name":"项目","date":"2030-01-01"}]}
    status, body = call("PUT", "/organizer", token_a, snapshot)
    expect("organizer upload", status == 200 and body == {"revision":1})
    expect("organizer conflict", call("PUT", "/organizer", token_a, snapshot)[0] == 409)
    expect("organizer read", call("GET", "/organizer", token_a) == (200, dict(snapshot, revision=1)))
    expect("organizer isolation", call("GET", "/organizer", token_b)[1]["countdowns"] == [])
    expect("organizer update", call("PUT", "/organizer", token_a, dict(snapshot, revision=1, countdowns=[])) == (200, {"revision":2}))

    status, task_id = call("POST", "/tasks", token_a, {"title": "MySQL 冒烟任务", "plannedMinutes": 60})
    expect("create task", status == 201, f"{status} {task_id}")

    client_id = "mysql-" + uuid.uuid4().hex
    payload = {"taskId": task_id, "duration": 10, "title": "MySQL 冒烟任务", "clientId": client_id}
    status, session_id = call("POST", "/sessions", token_a, payload)
    expect("create session", status == 201, f"{status} {session_id}")
    status, same_id = call("POST", "/sessions", token_a, payload)
    expect("duplicate clientId same id", status == 201 and same_id == session_id, f"{status} {same_id}")

    status, updated = call("PUT", f"/sessions/{session_id}/duration", token_a, {"duration": 25})
    expect("update duration 25", status == 200 and updated.get("duration") == 25, f"{status} {updated}")
    status, tasks = call("GET", "/tasks", token_a)
    task = next((t for t in tasks if t["id"] == task_id), None)
    expect("task actualMinutes synced", task is not None and task.get("actualMinutes") == 25, str(task))

    status, _ = call("PUT", f"/sessions/{session_id}/duration", token_a, {"minutes": 30})
    expect("legacy minutes rejected", status == 422, str(status))

    status, sessions = call("GET", "/sessions", token_a)
    expected_today = sum(s["duration"] for s in sessions)
    status, stats = call("GET", "/stats", token_a)
    expect("stats match sessions", status == 200 and stats.get("totalToday") == expected_today, f"{stats} expected={expected_today}")

    status, summary = call("GET", "/dashboard/summary", token_a)
    expect("summary counts actual time once",
           status == 200 and summary["totalMinutes"] == 25, str(summary))
    at = sessions[0]["timestamp"]
    status, analysis = call("GET", f"/dashboard/analytics?startMs={at}&endMs={at+1}", token_a)
    expect("analysis includes exact millisecond",
           status == 200 and analysis["totalMinutes"] == 25
           and sum(p["minutes"] for p in analysis["periods"]) == 25
           and analysis["subjects"] == [{"key": "task-unclassified", "minutes": 25, "count": 1}],
           str(analysis))
    status, page = call("GET", "/sessions/page?limit=1", token_a)
    expect("event page matches legacy",
           status == 200 and page["items"] == sessions and page["nextCursor"] is None, str(page))
    status, page = call("GET", "/tasks/page?limit=1", token_a)
    expect("task page matches legacy", status == 200 and page["items"] == tasks, str(page))
    status, linked = call("GET", f"/tasks/lookup?ids={task_id}&ids={task_id}", token_a)
    expect("lookup deduplicates IDs", status == 200 and linked == tasks, str(linked))
    status, hidden = call("GET", f"/tasks/lookup?ids={task_id}", token_b)
    expect("foreign task hidden", status == 200 and hidden == [], str(hidden))

    status, sessions_b = call("GET", "/sessions", token_b)
    expect("account isolation list", sessions_b == [], str(sessions_b))
    status, _ = call("PUT", f"/sessions/{session_id}/duration", token_b, {"duration": 99})
    expect("account isolation update 404", status == 404, str(status))

    status, _ = call("DELETE", f"/sessions/{session_id}", token_a)
    expect("delete session", status == 204, str(status))
    status, sessions = call("GET", "/sessions", token_a)
    expect("deleted session hidden", all(s["id"] != session_id for s in sessions), str(sessions))

    status, page = call("GET", "/sessions/page", token_a)
    expect("page excludes deleted event", status == 200 and not page["items"], str(page))
    status, summary = call("GET", "/dashboard/summary", token_a)
    expect("summary excludes deleted event",
           status == 200 and summary["totalMinutes"] == 0, str(summary))

    for path, values in [("/tasks", {"plannedMinutes": 15}), ("/reminders", {"time": "12:00"})]:
        url = "/reliable" + path
        payload = dict(values, clientRequestId=str(uuid.uuid4()), title="retry")
        with ThreadPoolExecutor(5) as pool:
            results = list(pool.map(lambda _: call("POST", url, token_b, payload), range(5)))
        expect(path + " retry", all(s == 201 for s, _ in results) and len({v for _, v in results}) == 1)
        item = results[0][1]
        _, records = call("GET", url, token_b)
        row = next(r for r in records if r["id"] == item)
        def edit(title):
            return call("PUT", url + "/" + str(item), token_b,
                        {"title": title, "expectedVersion": row["version"]})[0]
        with ThreadPoolExecutor(2) as pool:
            expect(path + " conflict", sorted(pool.map(edit, ["first", "second"])) == [200, 409])
        if path == "/tasks":
            done = url + f"/{item}/complete"
            body = {"clientRequestId": str(uuid.uuid4()), "actualSeconds": 600}
            with ThreadPoolExecutor(5) as pool:
                codes = list(pool.map(lambda _: call("POST", done, token_b, body)[0], range(5)))
            _, events = call("GET", "/sessions", token_b)
            expect("completion replay", codes == [200]*5 and
                   sum(e["taskId"] == item for e in events) == 1)
    # Historical data must change in the same transaction as the session.
    body = {"duration": 17, "occurredAt": 1700000000000, "clientId": str(uuid.uuid4())}
    code, event_id = call("POST", "/sessions", token_a, body)
    expect("closed day insert", code == 201)
    expect("closed day replay", call("POST", "/sessions", token_a, body) == (201, event_id))
    for expected in (17, 21, 0):
        if expected == 21:
            expect("closed day edit", call("PUT", f"/sessions/{event_id}/duration", token_a,
                                          {"duration": 21})[0] == 200)
        if expected == 0:
            expect("closed day delete", call("DELETE", f"/sessions/{event_id}", token_a)[0] == 204)
        for suffix in ("", "/web"):
            status, result = call("GET", "/dashboard/summary" + suffix, token_a)
            expect(f"historical total {expected} {suffix}", status == 200 and result["totalMinutes"] == expected)
    _, cid = call("POST", "/collections", token_a, {"name": "Focus"})
    code, tid = call("POST", "/tasks", token_a, {"title":"run", "timerMode":"up",
                         "plannedMinutes":25, "collectionId":cid})
    expect("new task", code==201)
    for key in ("first","first","next"):
        code, result = call("POST", f"/tasks/{tid}/sessions", token_a, {"clientId":key,"duration":12})
        expect("round", code==201, str(result))
    for _ in range(2):
        code, result = call("POST", f"/tasks/{tid}/mark-done", token_a, {})
        expect("manual completion", code==200 and result["actualMinutes"]==24, str(result))
    _, events = call("GET", "/sessions/page?focus=1", token_a)
    expect("collection history", len(events["items"])==2 and all(
        row["collectionNameSnapshot"]=="Focus" for row in events["items"]))
    _, summary = call("GET", "/dashboard/summary/web?focus=1", token_a)
    expect("collection summary", summary["totalMinutes"]==24 and summary["week"][0]["collectionId"]==cid, str(summary))
    print("MYSQL_API_SMOKE_OK")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:  # noqa: BLE001
        print(f"SMOKE_ERROR: {exc}")
        sys.exit(1)

# The container smoke remains HTTP-only. Use separate schemas in the ephemeral
# MySQL service job for concurrency and logical recovery tests.
if __name__ == "__main__" and os.getenv("GITHUB_JOB") == "mysql":
    import subprocess
    subprocess.run([sys.executable, "tests/joint_mysql.py"], check=True)
