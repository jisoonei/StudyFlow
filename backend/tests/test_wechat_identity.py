"""F3-01 微信身份：登录、绑定、冲突与兼容性。

openid 来源两条路径都覆盖：
- 云托管 callContainer：请求头 X-WX-OPENID
- 公网：wx.login code → code2Session（测试中替换 exchange_code_for_openid）
"""

import uuid

from app import wechat as wechat_mod


def _register(client):
    username = f"u_{uuid.uuid4().hex[:8]}"
    resp = client.post("/api/auth/register", json={"username": username, "password": "pass123456"})
    assert resp.status_code == 201, resp.text
    return username, {"Authorization": f"Bearer {resp.json()['token']}"}


def _openid(prefix="oid"):
    return f"{prefix}_{uuid.uuid4().hex[:8]}"


def test_wechat_login_creates_user(client):
    openid = _openid()
    resp = client.post("/api/auth/wechat/login", json={}, headers={"X-WX-OPENID": openid})
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["isNew"] is True
    assert len(body["username"]) <= 10

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {body['token']}"})
    assert me.status_code == 200
    assert me.json()["username"] == body["username"]


def test_wechat_login_same_openid_is_idempotent(client):
    openid = _openid()
    first = client.post("/api/auth/wechat/login", json={}, headers={"X-WX-OPENID": openid}).json()
    second = client.post("/api/auth/wechat/login", json={}, headers={"X-WX-OPENID": openid}).json()
    assert first["username"] == second["username"]
    assert first["isNew"] is True and second["isNew"] is False


def test_wechat_login_requires_code_or_header(client, monkeypatch):
    monkeypatch.delenv("WECHAT_APPID", raising=False)
    monkeypatch.delenv("WECHAT_SECRET", raising=False)

    missing = client.post("/api/auth/wechat/login", json={})
    assert missing.status_code == 400

    not_configured = client.post("/api/auth/wechat/login", json={"code": "any"})
    assert not_configured.status_code == 503


def test_wechat_login_with_code(client, monkeypatch):
    monkeypatch.setattr(wechat_mod, "exchange_code_for_openid", lambda code: f"oid_code_{code}")
    resp = client.post("/api/auth/wechat/login", json={"code": "abc123"})
    assert resp.status_code == 200, resp.text
    assert resp.json()["isNew"] is True


def test_bind_links_openid_to_existing_account(client):
    username, auth_header = _register(client)
    openid = _openid("bind")

    resp = client.post(
        "/api/auth/bind",
        json={"username": username, "password": "pass123456"},
        headers={**auth_header, "X-WX-OPENID": openid},
    )
    assert resp.status_code == 200, resp.text
    assert resp.json()["username"] == username

    login = client.post("/api/auth/wechat/login", json={}, headers={"X-WX-OPENID": openid})
    assert login.status_code == 200
    assert login.json()["username"] == username
    assert login.json()["isNew"] is False


def test_bind_rejects_wrong_password(client):
    username, auth_header = _register(client)
    resp = client.post(
        "/api/auth/bind",
        json={"username": username, "password": "wrong1234"},
        headers={**auth_header, "X-WX-OPENID": _openid("bad")},
    )
    assert resp.status_code == 401


def test_bind_requires_login(client):
    username, _ = _register(client)
    resp = client.post(
        "/api/auth/bind",
        json={"username": username, "password": "pass123456"},
        headers={"X-WX-OPENID": _openid("anon")},
    )
    assert resp.status_code == 401


def test_bind_conflict_then_replace(client):
    user_a, auth_a = _register(client)
    user_b, auth_b = _register(client)
    openid = _openid("conflict")

    ok = client.post(
        "/api/auth/bind",
        json={"username": user_a, "password": "pass123456"},
        headers={**auth_a, "X-WX-OPENID": openid},
    )
    assert ok.status_code == 200, ok.text

    conflict = client.post(
        "/api/auth/bind",
        json={"username": user_b, "password": "pass123456"},
        headers={**auth_b, "X-WX-OPENID": openid},
    )
    assert conflict.status_code == 409

    replaced = client.post(
        "/api/auth/bind",
        json={"username": user_b, "password": "pass123456", "replace": True},
        headers={**auth_b, "X-WX-OPENID": openid},
    )
    assert replaced.status_code == 200, replaced.text

    login = client.post("/api/auth/wechat/login", json={}, headers={"X-WX-OPENID": openid})
    assert login.json()["username"] == user_b


def test_existing_password_login_still_works(client):
    username, _ = _register(client)
    resp = client.post("/api/auth/login", json={"username": username, "password": "pass123456"})
    assert resp.status_code == 200
    assert resp.json()["username"] == username


def test_wechat_user_cannot_password_login(client):
    openid = _openid("nopass")
    wechat_login = client.post("/api/auth/wechat/login", json={}, headers={"X-WX-OPENID": openid}).json()
    resp = client.post(
        "/api/auth/login",
        json={"username": wechat_login["username"], "password": "pass123456"},
    )
    assert resp.status_code == 401
