"""Offline F3-04B contract probe. No listener, cloud SDK or production database."""
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import tempfile

TESTS = Path(__file__).resolve().parent
BACKEND = TESTS.parents[1] / "backend"
ROUTES = {
    "POST": r"auth/(?:login|bind|wechat/login)|reliable/tasks|tasks/[1-9][0-9]*/complete|sessions",
    "GET": r"auth/me|dashboard/summary|reliable/tasks\?includeSubject=true(?:&status=(?:todo|done))?|sessions",
    "PUT": r"reliable/tasks/[1-9][0-9]*",
    "DELETE": r"tasks/[1-9][0-9]*",
}


def dispatch(api, msg, container=False):
    # Only this test's business operations. Never forward host or identity headers.
    method = msg["method"]
    prefix = "https://fixture.invalid/api/" + ("v1/" if container else "")
    url = msg["url"]
    path = url[len(prefix):]
    if not container and (path.startswith("v1/reliable/") or path == "v1/dashboard/summary"):
        path = path[3:]
    if not url.startswith(prefix) or not re.fullmatch(ROUTES[method], path):
        raise ValueError("outside test contract")
    headers = {}
    if "Authorization" in msg["header"]:
        headers["Authorization"] = msg["header"]["Authorization"]
    response = api.request(method, "/api/v1/" + path, headers=headers,
                           json=msg.get("data"), follow_redirects=False)
    return {"statusCode": response.status_code, "data": response.json()}


def exercise(api, container):
    for target in ("https://other.invalid/api/tasks", "https://fixture.invalid/api/../tasks",
                   "https://fixture.invalid/api/tasks?status=todo&extra=1"):
        try:
            dispatch(api, {"url": target, "method": "GET", "header": {}})
        except ValueError:
            continue
        raise AssertionError("unexpected route accepted")
    cred = {"username": "qa04b", "password": "Qa" + secrets.token_hex(5) + "1"}
    token = api.post("/api/v1/auth/register", json=cred).json()["token"]
    web = {"Authorization": "Bearer " + token}
    task = api.post("/api/v1/tasks", headers=web, json={"title": "网页任务", "plannedMinutes": 5})
    assert task.status_code == 201
    args = ["node", str(TESTS / "transport.cjs")]
    if container:
        args.append("--container")
    with subprocess.Popen(args, text=True,
                          encoding="utf8", stdin=subprocess.PIPE, stdout=subprocess.PIPE) as child:
        try:
            print(json.dumps(cred), file=child.stdin, flush=True)
            for line in child.stdout:
                msg = json.loads(line)
                if (msg["method"] == "PUT" and msg["data"]["title"] == "过期草稿"
                        and re.fullmatch(r"https://fixture\.invalid/api/v1/reliable/tasks/[1-9][0-9]*", msg["url"])):
                    tid = msg["url"].split("/")[-1]
                    current = api.get("/api/v1/reliable/tasks?status=todo", headers=web).json()[0]
                    assert str(current["id"]) == tid
                    updated = api.put("/api/v1/reliable/tasks/"+tid, headers=web,
                        json={"title":"网页修改", "expectedVersion":current["version"]})
                    assert updated.status_code == 200
                reply = dispatch(api, msg, container)
                print(json.dumps(reply), file=child.stdin, flush=True)
            assert child.wait(timeout=10) == 0
        finally:
            if child.poll() is None:
                child.kill()
    tasks = api.get("/api/v1/tasks", headers=web).json()
    assert sorted((t["title"], t["status"]) for t in tasks) == [("小程序任务", "todo"), ("网页任务", "done")]
    events = api.get("/api/v1/sessions", headers=web).json()
    assert sorted((e["duration"], e["taskId"]) for e in events) == [(2, task.json()), (3, None)]


def main():
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--container", action="store_true", help="simulate Taro cloud calls")
    container = parser.parse_args().container
    if not __debug__:
        raise RuntimeError("assertions required")
    with tempfile.TemporaryDirectory() as tmp:
        os.environ.update(DATABASE_URL=f"sqlite:///{tmp}/data.db",
                          STUDYFLOW_SECRET=secrets.token_hex(32), WECHAT_CONTAINER_TRUSTED="false")
        for key in ("WECHAT_SECRET", "WECHAT_APPID"):
            os.environ.pop(key, None)
        sys.path.insert(0, str(BACKEND))
        subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=BACKEND, check=True)
        from fastapi.testclient import TestClient
        from app import wechat
        from app.main import app
        from app.database import engine
        from unittest.mock import patch

        codes = {"bind-a": "fixture-a", "login-a": "fixture-a",
                 "conflict-a": "fixture-a", "login-b": "fixture-b"}
        try:
            with patch.object(wechat, "exchange_code_for_openid", side_effect=codes.pop), TestClient(app) as api:
                exercise(api, container)
                assert not codes
        finally:
            engine.dispose()
    print("PASS", "F3-04C simulated cloud" if container else "F3-04B direct",
          "binding, isolation, retries, stale 401, web readback (2 events / 5 min)")


if __name__ == "__main__":
    main()
