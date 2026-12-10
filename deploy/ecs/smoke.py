#!/usr/bin/env python3
"""Beta 云端冒烟：真实 HTTP，验证注册/登录、写事件、统计与双账号隔离。

用法（在 ECS 仓库根）：python3 deploy/ecs/smoke.py [http://47.83.154.10] [--check-registration]
--check-registration 仅在后端已含 F2-06 注册规则（feat/f2-06-registration-rules）时启用。
只使用本次随机生成的测试账号，不触碰任何真实用户数据。
"""
import json
import secrets
import sys
import time
import urllib.error
import urllib.request

args = [a for a in sys.argv[1:] if not a.startswith("--")]
CHECK_REG = "--check-registration" in sys.argv
BASE = (args[0] if args else "http://47.83.154.10").rstrip("/") + "/api/v1"
SUFFIX = secrets.token_hex(3)
PASS = "Beta1234"

results = []


def call(method, path, token=None, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = resp.read().decode()
            return resp.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode()
        try:
            return exc.code, json.loads(raw)
        except json.JSONDecodeError:
            return exc.code, raw


def check(name, ok, detail=""):
    results.append((name, ok, detail))
    print(("  PASS  " if ok else "  FAIL  ") + name + ((" | " + str(detail)) if detail and not ok else ""))


def register(username):
    status, body = call("POST", "/auth/register", body={"username": username, "password": PASS})
    return status, body


print("== 1. 健康检查 ==")
status, body = call("GET", "/health")
check("health 200 且 status=ok", status == 200 and body.get("status") == "ok", (status, body))

print("== 2. 注册两个测试账号 ==")
# 注册规则：用户名 1~10 个码点，故用 "a"+后缀 / "b"+后缀
user_a, user_b = "a" + SUFFIX, "b" + SUFFIX
status_a, body_a = register(user_a)
status_b, body_b = register(user_b)
check("账号 A 注册 201", status_a == 201, (status_a, body_a))
check("账号 B 注册 201", status_b == 201, (status_b, body_b))
token_a = (body_a or {}).get("token")
token_b = (body_b or {}).get("token")
check("A/B 拿到不同 token", bool(token_a) and bool(token_b) and token_a != token_b)

print("== 3. 注册规则校验（F2-06 后端契约，可选） ==")
if CHECK_REG:
    status, body = call("POST", "/auth/register", body={"username": "x" * 11, "password": PASS})
    check("用户名 11 码点被拒", status in (400, 422), (status, body))
    status, body = call("POST", "/auth/register", body={"username": "w" + SUFFIX, "password": "12345678"})
    check("纯数字密码被拒", status in (400, 422), (status, body))
else:
    print("  SKIP  当前后端未合并 F2-06 注册规则分支；需要时加 --check-registration")

print("== 4. 账号 A 写入学习事件 ==")
now_ms = int(time.time() * 1000)
event = {"title": "Beta 冒烟", "duration": 25, "occurredAt": now_ms, "clientId": "beta-" + SUFFIX}
status, body = call("POST", "/sessions", token_a, event)
check("A 创建事件 201", status == 201, (status, body))
status, again = call("POST", "/sessions", token_a, event)
check("同 clientId 幂等（返回同一 id）", status in (200, 201) and again == body, (status, again, body))

print("== 5. 统计与隔离 ==")
status, stats_a = call("GET", "/stats", token_a)
status_b2, stats_b = call("GET", "/stats", token_b)
check("A 统计 200", status == 200, (status, stats_a))
check("B 统计 200", status_b2 == 200, (status_b2, stats_b))
check("A/B 统计不同（不串数据）", stats_a != stats_b, (stats_a, stats_b))
status, sessions_b = call("GET", "/sessions", token_b)
check("B 读不到 A 的事件", status == 200 and sessions_b == [], (status, sessions_b))
status, sessions_a = call("GET", "/sessions", token_a)
check("A 能读到自己的事件", status == 200 and len(sessions_a or []) == 1, (status, sessions_a))

print("== 6. 未授权访问 ==")
status, _ = call("GET", "/sessions")
check("无 token 返回 401", status == 401, status)
status, _ = call("GET", "/sessions", "bad.token.value")
check("伪造 token 返回 401", status == 401, status)

print("== 7. 登录复用 ==")
status, body = call("POST", "/auth/login", body={"username": user_a, "password": PASS})
check("A 登录 200", status == 200 and body.get("token"), status)

failed = [r for r in results if not r[1]]
print("\n结果：%d 通过 / %d 失败" % (len(results) - len(failed), len(failed)))
if failed:
    print("失败项：" + ", ".join(n for n, _, _ in failed))
sys.exit(1 if failed else 0)
