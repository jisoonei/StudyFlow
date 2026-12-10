"""认证链路基线：注册 / 登录 / me / 错误分支。"""

import uuid


def _register(client, username, password="pass123456"):
    return client.post(
        "/api/auth/register", json={"username": username, "password": password}
    )


def _create_legacy_user(username, password):
    """直接写库模拟规则变更前创建的账号（无法再通过新注册接口产生）。"""
    from app import models
    from app.auth import hash_password
    from app.database import SessionLocal

    db = SessionLocal()
    try:
        db.add(
            models.User(
                username=username,
                password_hash=hash_password(password),
                created_at=0,
            )
        )
        db.commit()
    finally:
        db.close()


def test_register_and_me(client):
    import uuid

    username = f"u_{uuid.uuid4().hex[:8]}"
    r = client.post("/api/auth/register", json={"username": username, "password": "pass123456"})
    assert r.status_code == 201
    body = r.json()
    assert body["username"] == username and body["token"]

    r = client.get("/api/auth/me", headers={"Authorization": f"Bearer {body['token']}"})
    assert r.status_code == 200
    assert r.json()["username"] == username


def test_register_duplicate_username(client, user):
    _, username = user
    r = client.post("/api/auth/register", json={"username": username, "password": "pass123456"})
    assert r.status_code == 409


def test_register_short_password(client):
    r = client.post("/api/auth/register", json={"username": "u_short", "password": "123"})
    assert r.status_code == 400


def test_login_wrong_password(client, user):
    _, username = user
    r = client.post("/api/auth/login", json={"username": username, "password": "wrong-pass"})
    assert r.status_code == 401


def test_login_ok(client, user):
    _, username = user
    r = client.post("/api/auth/login", json={"username": username, "password": "pass123456"})
    assert r.status_code == 200
    assert r.json()["token"]


def test_me_without_token(client):
    r = client.get("/api/auth/me")
    assert r.status_code == 401


# ---- F2-06 注册规则：用户名 trim 后 1~10 码点，密码 8~16 码点且含 ASCII 字母和数字 ----


def test_register_username_length_boundaries(client):
    assert _register(client, uuid.uuid4().hex[0]).status_code == 201
    assert _register(client, uuid.uuid4().hex[:10]).status_code == 201
    assert _register(client, uuid.uuid4().hex[:11]).status_code == 400


def test_register_trims_username_and_rejects_blank(client):
    name = uuid.uuid4().hex[:8]
    r = _register(client, f"  {name}  ")
    assert r.status_code == 201
    assert r.json()["username"] == name

    # 首尾空格不计入长度，但空白用户名不允许
    assert _register(client, "     ").status_code == 400

    # 登录仍对用户名做 trim，兼容带空格输入
    r = client.post(
        "/api/auth/login", json={"username": f" {name} ", "password": "pass123456"}
    )
    assert r.status_code == 200


def test_register_password_length_boundaries(client):
    assert _register(client, uuid.uuid4().hex[:8], "abc12345").status_code == 201
    assert _register(client, uuid.uuid4().hex[:8], "abcdefgh12345678").status_code == 201
    assert _register(client, uuid.uuid4().hex[:8], "abc1234").status_code == 400
    assert _register(client, uuid.uuid4().hex[:8], "abcdefgh123456789").status_code == 400


def test_register_password_requires_ascii_letter_and_digit(client):
    assert _register(client, uuid.uuid4().hex[:8], "12345678").status_code == 400
    assert _register(client, uuid.uuid4().hex[:8], "abcdefgh").status_code == 400
    # 允许特殊符号
    assert _register(client, uuid.uuid4().hex[:8], "Ab!@#$%1").status_code == 201


def test_register_counts_unicode_code_points(client):
    # 10 个码点的 emoji 用户名允许，11 个拒绝（按 UTF-16 计数会误判）
    assert _register(client, "🦦" * 10).status_code == 201
    assert _register(client, "🦦" * 11).status_code == 400

    # 9 个 emoji + 6 个 ASCII = 15 码点（UTF-16 长度 24），应按码点判定为合法
    assert _register(client, uuid.uuid4().hex[:8], "🦦" * 9 + "abc123").status_code == 201


def test_login_keeps_legacy_rules_for_existing_accounts(client):
    legacy_name = "legacy_" + uuid.uuid4().hex[:6]  # 13 码点，旧账号允许
    legacy_password = "123456"  # 6 位，旧规则允许
    _create_legacy_user(legacy_name, legacy_password)

    r = client.post(
        "/api/auth/login",
        json={"username": legacy_name, "password": legacy_password},
    )
    assert r.status_code == 200
    assert r.json()["token"]

    # 新注册不再允许该用户名，但不影响已有账号登录
    assert _register(client, legacy_name).status_code == 400
