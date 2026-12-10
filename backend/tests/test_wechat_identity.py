"""F3-01 微信身份：信任边界、会话绑定、并发与兼容性。"""

import uuid

import pytest

from app import main as main_mod
from app import wechat as wechat_mod


def _register(client):
    username = f"u_{uuid.uuid4().hex[:8]}"
    resp = client.post("/api/auth/register", json={"username": username, "password": "pass123456"})
    assert resp.status_code == 201, resp.text
    return username, {"Authorization": f"Bearer {resp.json()['token']}"}


def _openid(prefix="oid"):
    return f"{prefix}_{uuid.uuid4().hex[:8]}"


def _trusted(monkeypatch, value="true"):
    monkeypatch.setenv("WECHAT_CONTAINER_TRUSTED", value)


# ---- 1. 身份信任边界 ----

def test_container_header_ignored_by_default(client):
    """公网请求伪造 X-WX-OPENID 必须被忽略。"""
    resp = client.post("/api/auth/wechat/login", json={}, headers={"X-WX-OPENID": _openid("fake")})
    assert resp.status_code == 400, resp.text


def test_container_header_works_only_when_explicitly_trusted(client, monkeypatch):
    _trusted(monkeypatch)
    openid = _openid("trusted")
    resp = client.post("/api/auth/wechat/login", json={}, headers={"X-WX-OPENID": openid})
    assert resp.status_code == 200, resp.text
    assert resp.json()["isNew"] is True


def test_code_login_still_default_path(client, monkeypatch):
    monkeypatch.delenv("WECHAT_CONTAINER_TRUSTED", raising=False)
    monkeypatch.setattr(wechat_mod, "exchange_code_for_openid", lambda code: f"oid_code_{code}")
    resp = client.post("/api/auth/wechat/login", json={"code": "abc"})
    assert resp.status_code == 200, resp.text


def test_missing_code_and_unconfigured(client, monkeypatch):
    monkeypatch.delenv("WECHAT_CONTAINER_TRUSTED", raising=False)
    monkeypatch.delenv("WECHAT_APPID", raising=False)
    monkeypatch.delenv("WECHAT_SECRET", raising=False)

    assert client.post("/api/auth/wechat/login", json={}).status_code == 400
    assert client.post("/api/auth/wechat/login", json={"code": "x"}).status_code == 503


# ---- 2. 绑定与当前会话 ----

def test_bind_attaches_openid_to_current_session_account(client, monkeypatch):
    _trusted(monkeypatch)
    username, auth_header = _register(client)
    openid = _openid("bind")

    resp = client.post("/api/auth/bind", json={}, headers={**auth_header, "X-WX-OPENID": openid})
    assert resp.status_code == 200, resp.text
    assert resp.json()["username"] == username

    login = client.post("/api/auth/wechat/login", json={}, headers={"X-WX-OPENID": openid})
    assert login.json()["username"] == username
    assert login.json()["isNew"] is False


def test_bind_is_idempotent_for_same_user(client, monkeypatch):
    _trusted(monkeypatch)
    _, auth_header = _register(client)
    openid = _openid("idem")
    first = client.post("/api/auth/bind", json={}, headers={**auth_header, "X-WX-OPENID": openid})
    second = client.post("/api/auth/bind", json={}, headers={**auth_header, "X-WX-OPENID": openid})
    assert first.status_code == 200 and second.status_code == 200


def test_bind_requires_login(client, monkeypatch):
    _trusted(monkeypatch)
    resp = client.post("/api/auth/bind", json={}, headers={"X-WX-OPENID": _openid("anon")})
    assert resp.status_code == 401


def test_bind_rejects_legacy_payload(client, monkeypatch):
    """显式拒绝 username/password/replace，防止静默改绑到他人账号。"""
    _trusted(monkeypatch)
    _, auth_header = _register(client)
    resp = client.post(
        "/api/auth/bind",
        json={"username": "someone", "password": "pass123456", "replace": True},
        headers={**auth_header, "X-WX-OPENID": _openid("legacy")},
    )
    assert resp.status_code == 422


def test_bind_cannot_hijack_other_users_openid(client, monkeypatch):
    """越权绑定：B 登录后不能把 A 的 openid 绑到自己账号。"""
    _trusted(monkeypatch)
    user_a, auth_a = _register(client)
    _, auth_b = _register(client)
    openid = _openid("hijack")

    ok = client.post("/api/auth/bind", json={}, headers={**auth_a, "X-WX-OPENID": openid})
    assert ok.status_code == 200

    denied = client.post("/api/auth/bind", json={}, headers={**auth_b, "X-WX-OPENID": openid})
    assert denied.status_code == 409

    login = client.post("/api/auth/wechat/login", json={}, headers={"X-WX-OPENID": openid})
    assert login.json()["username"] == user_a


def test_bind_second_wechat_on_same_account_conflicts(client, monkeypatch):
    _trusted(monkeypatch)
    _, auth_header = _register(client)
    first = _openid("one")
    second = _openid("two")
    assert client.post("/api/auth/bind", json={}, headers={**auth_header, "X-WX-OPENID": first}).status_code == 200
    conflict = client.post("/api/auth/bind", json={}, headers={**auth_header, "X-WX-OPENID": second})
    assert conflict.status_code == 409


# ---- 3. 唯一约束、大小写与并发 ----

def test_openid_is_case_sensitive(client, monkeypatch):
    _trusted(monkeypatch)
    lower = "oid_case_lower"
    upper = "OID_CASE_LOWER"
    a = client.post("/api/auth/wechat/login", json={}, headers={"X-WX-OPENID": lower})
    b = client.post("/api/auth/wechat/login", json={}, headers={"X-WX-OPENID": upper})
    assert a.status_code == 200 and b.status_code == 200
    assert a.json()["username"] != b.json()["username"]


def test_login_recovers_from_concurrent_insert(client, monkeypatch):
    """模拟并发首登：首次查询未命中但插入撞唯一约束，应回读既有账号。"""
    _trusted(monkeypatch)
    openid = _openid("race")
    first = client.post("/api/auth/wechat/login", json={}, headers={"X-WX-OPENID": openid}).json()

    real_find = main_mod._find_identity
    calls = {"n": 0}

    def flaky_find(db, oid):
        calls["n"] += 1
        if calls["n"] == 1:
            return None
        return real_find(db, oid)

    monkeypatch.setattr(main_mod, "_find_identity", flaky_find)
    second = client.post("/api/auth/wechat/login", json={}, headers={"X-WX-OPENID": openid})
    assert second.status_code == 200, second.text
    assert second.json()["username"] == first["username"]
    assert second.json()["isNew"] is False


# ---- 4. 网页账号兼容 ----

def test_password_account_unaffected(client):
    username, _ = _register(client)
    resp = client.post("/api/auth/login", json={"username": username, "password": "pass123456"})
    assert resp.status_code == 200
    assert resp.json()["username"] == username


def test_wechat_account_has_no_password_login(client, monkeypatch):
    _trusted(monkeypatch)
    created = client.post(
        "/api/auth/wechat/login", json={}, headers={"X-WX-OPENID": _openid("nopass")}
    ).json()
    resp = client.post("/api/auth/login", json={"username": created["username"], "password": "pass123456"})
    assert resp.status_code == 401
