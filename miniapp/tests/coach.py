"""Run only through run-joint.sh with the opt-in insights build."""

import os, secrets, sys, time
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
p.set_default_timeout(4000)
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
    p.get_by_text(s, exact=True).last.click()
    p.wait_for_timeout(350)


def login(c):
    click("已有账号登录")
    p.get_by_placeholder("用户名").last.fill(c["username"])
    p.get_by_placeholder("密码").last.fill(c["password"])
    click("登录并绑定微信")
    p.wait_for_timeout(650)


a = register()
request("profile", dict(name="甲同学", signature="每天进步", avatar="🌟"), "PUT")
request("goal", dict(dailyMinutes=60), "PUT")
tid = request("tasks", dict(title="复习概率论", plannedMinutes=40), "POST")
request("tasks", dict(title="背单词", plannedMinutes=15), "POST")
request("tasks/" + str(tid) + "/complete", dict(actualSeconds=2400), "POST")
sid = request("subjects", dict(name="英语", color="#abcdef"), "POST")
event = request(
    "sessions", dict(subjectId=sid, duration=15, clientId=secrets.token_hex(8)), "POST"
)
p.route(
    "**/*",
    lambda r: r.continue_() if r.request.url.startswith((site, root)) else r.abort(),
)
request("tasks", dict(title="听数学课", plannedMinutes=40), "POST")
p.clock.install()
p.goto(site)
p.wait_for_timeout(750)
login(a)


def check(*items):
    text = p.locator("body").inner_text()
    assert all(i in text for i in items), (items, text[:370])
    assert p.evaluate("document.documentElement.scrollWidth") <= w


click("学习搭子")
before = request("tasks"), request("sessions")
traffic = []
p.on("request", lambda r: traffic.append((r.method,r.url)) if r.url.startswith(root) else None)

def ask(text, expected):
    p.locator(".message-field input").fill(text)
    click("↑")
    bubble = p.locator(".bubble:not(.mine)").last
    bubble.filter(has_text=expected).wait_for()
    assert expected in bubble.inner_text(), bubble.inner_text()
    assert p.evaluate("document.documentElement.scrollWidth") <= w

ask("我有45分钟，帮我安排一项","建议先做「听数学课」")
click("换一个")
check("建议先做「背单词」")
ask("60分钟安排两项","共 55 分钟")
assert p.locator(".bubble").last.locator(".coach-choice").count()==2
click("＋ 新对话")
ask("今日复盘","今天已保存 55 分钟")
ask("近七天变化","较早的记录不足")
ask("近七天科目分布","英语 15 分钟")
assert before == (request("tasks"),request("sessions"))
assert traffic and all(m=="GET" and url[len(root):].split("?")[0] in ["sessions","tasks","subjects","collections"] for m,url in traffic),traffic
click("＋ 新对话")
ask("换一个","没有可替换")
ask("我有45分钟","建议先做「听数学课」")
click("我的")
click("退出登录")
login(register())
click("学习搭子")
assert "听数学课" not in p.locator("body").inner_text()
ask("换一个","没有可替换")
ask("今日复盘","今天还没有已保存的记录")
assert not errors,errors
print("PASS",w,"planning, replacement, recap, read-only traffic and user switch")
b.close()
pw.stop()
