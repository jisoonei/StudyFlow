"""Disposable loopback API only. See F3-03C.md."""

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
request("tasks", dict(title="词汇" + "X" * 70, plannedMinutes=15), "POST")
request("tasks/" + str(tid) + "/complete", dict(actualSeconds=2400), "POST")
sid = request("subjects", dict(name="英语", color="#abcdef"), "POST")
event = request(
    "sessions", dict(subjectId=sid, duration=15, clientId=secrets.token_hex(8)), "POST"
)
p.route(
    "**/*",
    lambda r: r.continue_() if r.request.url.startswith((site, root)) else r.abort(),
)
reads = []
p.on("request", lambda r: reads.append(r.url) if r.method == "GET" else None)
p.clock.install()
p.goto(site)
p.wait_for_timeout(750)
login(a)


def check(*items):
    text = p.locator("body").inner_text()
    assert all(i in text for i in items), (items, text[:370])
    assert p.evaluate("document.documentElement.scrollWidth") <= w


check("55 分钟", "还差 5 分钟", "词汇")
assert root+"v1/dashboard/summary" in reads
assert root+"sessions" not in reads
click("统计与历史 ›")
check("英语", "未绑定科目", "复习概率论", "累计 55 分钟")
p.go_back()
p.wait_for_timeout(500)
click("我的")
check("编辑资料", "每日目标")
click("编辑资料")
p.get_by_placeholder("昵称").last.fill("新昵称")
click("保存")
check("新昵称")
assert request("profile") == dict(name="新昵称", signature="每天进步", avatar="🌟")
click("每日目标")
p.get_by_placeholder("每天想学多少分钟").last.fill("0")
click("保存")
check("正整数")
p.get_by_placeholder("每天想学多少分钟").last.fill("50")
click("保存")
assert request("goal")["dailyMinutes"] == 50
request("sessions/" + str(event) + "/duration", dict(duration=11), "PUT")
click("首页")
check("新昵称", "51 分钟", "已达成")
request("sessions/" + str(event), method="DELETE")
click("我的")
reads.clear()
p.route("**/api/v1/dashboard/summary", lambda route: route.fulfill(status=500, json={}))
click("首页")
check("读取失败")
assert root+"sessions" not in reads
p.unroute("**/api/v1/dashboard/summary")
p.route("**/api/v1/dashboard/summary", lambda route: route.fulfill(status=404, json={}))
click("读取失败，点击重试")
assert reads.count(root+"sessions") == 1
p.unroute("**/api/v1/dashboard/summary")
check("40 分钟")
click("开始专注")
click("正计时")
click("开始专注")
click("暂停")
click("首页")
check("计时已暂停", "40 分钟")
click("返回专注")
click("继续")
p.clock.fast_forward(66000)
click("结束")
click("记录")
p.wait_for_timeout(600)
assert sorted(r["duration"] for r in request("sessions")) == [1, 40]
click("首页")
check("41 分钟")
for i in range(15):
    request(
        "sessions",
        dict(
            duration=2,
            clientId=secrets.token_hex(8),
            title="历史样本" + str(i),
            occurredAt=int(time.time() * 1000) - 864000000 - i * 1000,
        ),
        "POST",
    )
click("统计与历史 ›")
check("累计 71 分钟", "显示更多")
assert "历史样本14" not in p.locator("body").inner_text()
click("显示更多")
check("历史样本14")
p.go_back()
p.wait_for_timeout(500)
click("我的")
click("退出登录")
c = register()
login(c)
check("0 分钟", "还没有待办")
assert "新昵称" not in p.locator("body").inner_text()
click("统计与历史 ›")
check("还没有已保存")
p.go_back()
p.wait_for_timeout(550)
p.route("**/api/profile", lambda r: r.fulfill(status=401, json={}))
click("我的")
check("已有账号登录")
assert not errors, errors
print("PASS", w)
b.close()
pw.stop()
