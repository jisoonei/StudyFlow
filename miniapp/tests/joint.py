"""Disposable loopback API only. See F3-04.md."""

import os, secrets, sys
from playwright.sync_api import sync_playwright

if os.getenv("STUDYFLOW_ISOLATED_TEST") != "1" or not __debug__:
    raise SystemExit("Use a disposable local API and enable assertions")
pw = sync_playwright().start()
b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
w = int(sys.argv[1])
p = b.new_page(
    viewport={"width": w, "height": 790},
    is_mobile=True,
    timezone_id="America/Los_Angeles",
)
p.set_default_timeout(8000)
errors = []
p.on("pageerror", lambda e: errors.append(str(e)[:120]))
root = "http://127.0.0.1:18772/api/"
site = "http://127.0.0.1:18773/"


def request(path, data=None, method="GET"):
    r = p.request.fetch(root + path, method=method, data=data, headers=h)
    assert r.ok, (path, r.status)
    return r.json() if r.status != 204 else None


def register():
    global h
    h = {}
    cred = dict(
        username="qa" + secrets.token_hex(3), password="Pa" + secrets.token_hex(5) + "5"
    )
    h = {"Authorization": "Bearer " + request("auth/register", cred, "POST")["token"]}
    return cred


def click(s):
    p.get_by_text(s, exact=True).filter(visible=True).last.click()
    p.wait_for_timeout(350)


def login(c):
    click("已有账号登录")
    p.locator('input[placeholder="用户名"]').fill(c["username"])
    p.locator('input[placeholder="密码"]').fill(c["password"])
    click("登录并绑定微信")
    p.wait_for_timeout(650)


a = register()
request("profile", dict(name="甲同学", signature="每天进步", avatar="🌟"), "PUT")
request("goal", dict(dailyMinutes=60), "PUT")
web = "http://127.0.0.1:18774/"
q = b.new_page(viewport={"width": 1360, "height": 900}, timezone_id="Asia/Shanghai")
q.set_default_timeout(8000)
q.on("pageerror", lambda e: errors.append(str(e)[:120]))


def local(route):
    if route.request.url.startswith((site, root, web)):
        route.continue_()
    else:
        route.abort()


for page in (p, q):
    page.route("**/*", local)
    page.clock.install()


def web_page(name):
    q.evaluate(
        "page=>window.dispatchEvent(new PopStateEvent('popstate',{state:{page}}))", name
    )
    q.locator('[data-ocid="' + name + '.page"]').wait_for()
    q.wait_for_timeout(600)


def check(page, text):
    page.get_by_text(text, exact=False).filter(visible=True).first.wait_for()
    if page == p:
        assert page.evaluate("document.documentElement.scrollWidth") <= w


def btn(name):
    q.get_by_role("button", name=name, exact=True).filter(visible=True).last.click()
    q.wait_for_timeout(450)


p.goto(site)
login(a)
q.goto(web)
q.locator("#login-username").fill(a["username"])
q.locator("#login-password").fill(a["password"])
q.locator(".sf-login-submit").click()
q.wait_for_timeout(850)
web_page("plan")
q.locator('[data-ocid="plan.open_task_modal_button"]').click()
q.get_by_placeholder("例如：操作系统").fill("网页代数")
q.get_by_placeholder("例如：45").fill("10")
q.locator("[role=dialog] button[type=submit]").click()
check(q, "网页代数")
click("计划")
check(p, "网页代数")
click("＋ 新建任务")
p.locator('input[placeholder="任务标题"]').fill("小程序几何")
p.locator('input[placeholder="预计分钟数"]').fill("10")
click("保存")
check(p, "小程序几何")
q.reload()
q.wait_for_timeout(600)
web_page("plan")
check(q, "小程序几何")
assert sorted(t["title"] for t in request("tasks")) == ["小程序几何", "网页代数"]
print("tasks OK")
q.locator(".sf-plan-task-row").filter(has_text="小程序几何").get_by_role(
    "button", name="开始", exact=True
).click()
q.wait_for_timeout(300)
q.clock.fast_forward(360000)
btn("结束")


def minutes(*expected):
    rows = request("sessions")
    assert sorted(x["duration"] for x in rows) == sorted(expected), [
        (r["duration"], r["taskId"]) for r in rows
    ]
    assert len({x["id"] for x in rows}) == len(rows)


minutes(6)
click("首页")
check(p, "还差 54 分钟")
click("统计与历史 ›")
check(p, "小程序几何")
p.go_back()
p.wait_for_timeout(500)
click("计划")
click("去专注")
check(p, "网页代数")
click("正计时")
click("开始专注")
p.clock.fast_forward(420000)
click("结束")
minutes(6, 7)
web_page("history")
check(q, "网页代数")
check(q, "小程序几何")
assert len(q.locator(".sf-history-record[data-source=task]").all()) == 2
assert all(t["status"] == "done" for t in request("tasks"))
print("complete OK")


def lose_first_response(page):
    keys = []

    def handle(route):
        if route.request.method != "POST":
            return route.continue_()
        keys.append(route.request.post_data_json["clientId"])
        if len(keys) == 1:
            response = route.fetch(max_redirects=0)
            assert response.status == 201
            return route.abort()
        return route.continue_()

    page.route(root + "sessions", handle)
    return keys


web_page("focus")
web_keys = lose_first_response(q)
btn("正计时")
q.locator('[data-ocid="focus.start_button"]').click()
q.wait_for_timeout(300)
q.clock.fast_forward(1800000)
btn("结束")
check(q, "已暂停")
minutes(6, 7, 30)
btn("结束")
assert len(web_keys) == 2 and web_keys[0] and web_keys[0] == web_keys[1]
minutes(6, 7, 30)
click("首页")
check(p, "还差 17 分钟")
click("统计与历史 ›")
check(p, "累计 43 分钟")
web_page("history")


def manage(action):
    row = q.locator(".sf-history-record[data-source=focus]").first
    row.get_by_role("button").click()
    q.get_by_role("menuitem", name=action).click()


manage("修正时长")
q.locator('[data-ocid="history.edit_minutes_input"]').fill("20")
q.locator('[data-ocid="history.edit_save_button"]').click()
q.wait_for_timeout(500)
minutes(6, 7, 20)
click("刷新记录")
check(p, "累计 33 分钟")
check(p, "20 分钟")
manage("删除记录")
btn("确认删除")
minutes(6, 7)
click("刷新记录")
check(p, "累计 13 分钟")
print("web focus, correction and deletion OK")
p.go_back()
p.wait_for_timeout(500)
click("专注")
click("正计时")
click("开始专注")
p.clock.fast_forward(1800000)
p.context.set_offline(True)
click("结束")
check(p, "已暂停")
minutes(6, 7)
p.context.set_offline(False)
mini_keys = lose_first_response(p)
click("结束")
check(p, "已暂停")
minutes(6, 7, 30)
click("结束")
assert len(mini_keys) == 2 and mini_keys[0] and mini_keys[0] == mini_keys[1]
minutes(6, 7, 30)
q.reload()
q.wait_for_timeout(650)
web_page("history")
assert q.locator(".sf-history-record[data-source=focus] b").all_text_contents() == [
    "30"
]
assert not errors, errors
print("offline retry PASS", w)
b.close()
pw.stop()
