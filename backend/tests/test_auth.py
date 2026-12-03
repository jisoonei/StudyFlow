"""认证链路基线：注册 / 登录 / me / 错误分支。"""


def test_register_and_me(client):
    import uuid

    username = f"u_{uuid.uuid4().hex[:10]}"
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
