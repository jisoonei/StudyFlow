"""Run from repository root against a disposable loopback API only. See docs/AI-05B3.md."""

from playwright.sync_api import sync_playwright
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import os, time, sys

os.chdir("src/frontend/dist")


class H(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


server = ThreadingHTTPServer(("127.0.0.1", 0), H)
Thread(target=server.serve_forever, daemon=True).start()
url = "http://127.0.0.1:" + str(server.server_port) + "/"
pw = sync_playwright().start()
b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
w = int(sys.argv[1])
p = b.new_context(
    viewport={"width": w, "height": 800}, is_mobile=w < 600, timezone_id="Asia/Shanghai"
).new_page()
p.set_default_timeout(3000)
root = "http://127.0.0.1:18771/api/"
assert (
    os.environ.get("STUDYFLOW_ISOLATED_TEST") == "1"
), "Start the disposable local API before enabling the test"
import secrets

user = "qa" + secrets.token_hex(3)
tok = p.request.post(
    root + "auth/register",
    data={"username": user, "password": secrets.token_hex(5) + "F1"},
).json()["token"]
headers = {"Authorization": "Bearer " + tok}
for path, data in [
    ("profile", {"name": "QA"}),
    ("tasks", {"title": "听数学课", "plannedMinutes": 40}),
    ("tasks", {"title": "背单词", "plannedMinutes": 15}),
    ("subjects", {"name": "英语", "color": "#000000"}),
    ("sessions", {"duration": 18, "clientId": secrets.token_hex(6)}),
]:
    result = p.request.fetch(
        root + path,
        method="PUT" if path == "profile" else "POST",
        headers=headers,
        data=data,
    )
    assert result.ok, (path, result.status)
p.add_init_script(
    "if(!sessionStorage.seeded){localStorage.studyneko_token='"
    + tok
    + "';sessionStorage.seeded=1}"
)
posts = []
errors = []
external = []
mode = "normal"
ids = []


def route(r):
    req = r.request
    if not req.url.startswith(url):
        external.append(req.url.split("/")[2])
        return r.abort()
    if "/api/" not in req.url:
        return r.continue_()
    if req.method != "GET":
        posts.append(req.method)
    endpoint = req.url.split("/api/")[-1].split("?")[0]
    if mode == "disconnect" and endpoint == "tasks":
        return r.abort()
    if mode == "error" and endpoint == "sessions":
        return r.fulfill(status=503, body="{}")
    if mode == "unauthorized" and endpoint == "tasks":
        return r.fulfill(status=401, body="{}")
    if mode == "legacy" and endpoint.endswith("capability"):
        return r.fulfill(status=404, body="{}")
    if endpoint == "v1/task-requests":
        if req.method == "POST":
            assert set(req.post_data_json) == {
                "title",
                "plannedMinutes",
                "clientRequestId",
            }
            ids.append(req.post_data_json["clientRequestId"])
            if mode == "offline":
                return r.abort()
        elif mode in ["offline", "reopen"]:
            return r.abort()
    response = r.fetch(url=root + req.url.split("/api/")[-1], max_redirects=0)
    if endpoint == "v1/task-requests" and req.method == "POST" and mode == "race":
        p.evaluate(
            """account=>localStorage.setItem("studyflow:timer:v1:"+account,JSON.stringify({kind:"task",timer:{taskId:1,accumulatedSec:0,resumedAt:Date.now()}}))""",
            user,
        )
    if (
        endpoint == "v1/task-requests"
        and req.method == "POST"
        and mode in ["lost", "reopen"]
    ):
        return r.abort()
    return r.fulfill(response=response)


p.on("pageerror", lambda e: errors.append(str(e)[:130]))
p.route("**/*", route)
p.goto(url)
p.wait_for_timeout(600)


def chat():
    p.evaluate(
        "window.dispatchEvent(new PopStateEvent('popstate',{state:{page:'study-tips'}}))"
    )
    p.locator('[data-ocid="study_tips.input"]').wait_for()


def ask(s):
    f = p.locator('[data-ocid="study_tips.input"]')
    f.fill(s)
    f.press("Enter")
    p.wait_for_timeout(550)
    assert p.evaluate("document.documentElement.scrollWidth") <= w


def click(s):
    p.get_by_text(s, exact=True).last.click()
    p.wait_for_timeout(400)


def last():
    return p.locator(".sf-companion-message.is-companion").last.inner_text()


def data(key):
    return p.evaluate(
        "prefix=>JSON.parse(localStorage[Object.keys(localStorage).find(k=>k.startsWith('studyflow:'+prefix+':'))]||'null')",
        key,
    )


def timer():
    return data("timer")


def tasks():
    return p.request.get(root + "tasks", headers=headers).json()


try:
    chat()
    if os.getenv("VITE_COMPANION_INSIGHTS") == "true":
        ask("我有45分钟，帮我安排一项")
        assert "听数学课" in last() and "还剩 5 分钟" in last(), last()
        mode = "disconnect"
        ask("换一个")
        assert "读取失败" in last() and not posts and not timer(), last()
        keys = p.locator(".sf-companion-message").evaluate_all(
            "nodes => nodes.map(n => n.dataset.ocid.split('.').pop())"
        )
        assert len(set(keys)) == len(keys), keys
        mode = "normal"
        ask("换一个")
        assert "背单词" in last() and "听数学课" not in last(), last()
        p.locator(".sf-companion-task-row button").first.click()
        p.wait_for_timeout(150)
        assert "过期" in last() and not timer(), last()
        mode = "disconnect"
        ask("换一个")
        assert "读取失败" in last()
        mode = "normal"
        ask("开始第一个")
        assert "没有有效" in last() and not timer(), last()
        ask("60分钟安排两项")
        assert "共 55 分钟，余下 5 分钟" in last(), last()
        ask("看看今日进度")
        assert "18" in last() and "截至北京时间" in last(), last()
        ask("近七天科目分布")
        assert "未绑定 18 分钟" in last(), last()
        ask("我学不动了，鼓励我一下")
        assert "先歇一会儿" in last() and not posts and not timer(), last()
    mode = "disconnect"
    ask("建读书任务30分钟并开始")
    assert "读取失败" in last() and not data("create") and not timer()
    mode = "error"
    ask("今天学了多久")
    assert "读取失败" in last() and "0 分钟" not in last()
    p.evaluate("u=>localStorage.setItem('studyflow:create:v1:'+u,'null')",user)
    mode = "normal"
    ask("新建测试任务25分钟并开始")
    assert "核对" in last() and not posts and not timer()
    ask("已核对并放弃重试")
    assert not p.evaluate("u=>localStorage.getItem('studyflow:create:v1:'+u)",user)
    mode = "legacy"
    ask("新建任务听力25分钟")
    assert "预填待办" in last(), last()
    mode = "normal"
    for q in [
        "创建写提纲任务25分钟并立即计时？",
        "如果新建任务作文25分钟",
        "不要创建写作任务30分钟",
        "新建任务作文25分钟然后提醒我",
    ]:
        ask(q)
    for q in [
        "明天下午三点提醒我背单词算了",
        "明天早上八点提醒我上课换成九点",
        "新建任务背单词或跑步20分钟",
        "开始专注2 5分钟",
    ]:
        ask(q)
    assert not posts and not timer() and not data("reminders"), posts
    ask("新建待办，整理笔记，三十分钟")
    assert len(tasks()) == 3 and not timer(), last()
    mode = "lost"
    ask("建读书任务30分钟并开始")
    assert "未启动" in last() and len(tasks()) == 4 and not timer(), last()
    ask("继续启动刚才的任务")
    assert timer()["timer"]["taskId"] == next(
        t["id"] for t in tasks() if t["title"] == "读书"
    )

    def clear_timer():
        p.evaluate(
            "account=>localStorage.removeItem('studyflow:timer:v1:'+account)", user
        )

    clear_timer()
    chat()
    ask("建读书任务30分钟并开始")
    assert len(posts) == 2 and not timer()
    mode = "offline"
    ask("新建练口语任务20分钟并开始")
    assert "重试同一任务" in last(), last()
    mode = "normal"
    click("核对并重试同一任务")
    assert ids[-1] == ids[-2] and len(tasks()) == 5 and not timer(), last()
    mode = "reopen"
    ask("新增任务读文献，预计一小时一刻钟")
    assert data("create") and "读文献" not in str(data("create"))
    mode = "normal"
    p.reload()
    p.wait_for_timeout(700)
    chat()
    p.wait_for_timeout(600)
    assert "读文献" in last() and not data("create") and not timer(), last()
    mode = "race"
    ask("新建任务写作文30分钟并开始")
    assert timer()["timer"]["taskId"] == 1 and "未启动" in last(), last()
    clear_timer()
    mode = "normal"
    ask("创建写提纲任务25分钟并立即计时")
    row = next(t for t in tasks() if t["title"] == "写提纲")
    assert timer()["timer"]["taskId"] == row["id"]
    chat()
    ask("新建练字任务20分钟并开始")
    assert len(tasks()) == 8 and len(posts) == 7 and not errors, (posts, errors)
    assert len(p.request.get(root + "sessions", headers=headers).json()) == 1
    clear_timer()
    ask("开始独立专注1 小时 15分钟")
    assert timer()["timer"]["targetSec"] == 4500
    clear_timer()
    chat()
    ask("列出待办")
    assert "写提纲" in last()
    other = p.request.post(
        root + "auth/register",
        data={
            "username": "qb" + secrets.token_hex(3),
            "password": secrets.token_hex(5) + "F1",
        },
    ).json()["token"]
    assert p.request.put(
        root + "profile",
        headers={"Authorization": "Bearer " + other},
        data={"name": "QB"},
    ).ok
    if os.getenv("VITE_COMPANION_INSIGHTS") == "true":
        ask("45分钟帮我安排学习，优先听数学课")
        assert "听数学课" in last(), last()
        mode = "disconnect"
        ask("换一个")
        assert "读取失败" in last()
        mode = "normal"
    tab = p.context.new_page()
    tab.route("**/*", route)
    # Simulate another tab updating the shared token once. Do not seed
    # the new token on reload, which would silently sign in again after 401.
    tab.goto(url + "env.json")
    with p.expect_event("load"):
        tab.evaluate("value=>localStorage.setItem('studyneko_token',value)", other)
    tab.close()
    p.wait_for_function(
        "value=>localStorage.getItem('studyneko_token')===value", arg=other
    )
    p.wait_for_timeout(650)
    chat()
    if os.getenv("VITE_COMPANION_INSIGHTS") == "true":
        ask("换一个")
        assert "没有可替换" in last() and "听数学课" not in p.locator("body").inner_text()
        ask("看看今日进度")
        assert "还没有已保存" in last(), last()
    ask("开始第二个")
    assert not timer() and "写提纲" not in p.locator("body").inner_text()
    mode = "unauthorized"
    ask("列出待办")
    assert not p.evaluate("localStorage.getItem('studyneko_token')") and not timer()
    assert len(posts) == 7 and not errors, (posts, errors)
    print("PASS B3", w)
finally:
    b.close()
    pw.stop()
    server.shutdown()
