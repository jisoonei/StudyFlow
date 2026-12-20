"""Run against preview/build.sh output only, never use a network backend."""
import json
import os
import re
import subprocess
from pathlib import Path
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(sys.argv[1]).resolve()
wx = root / "weapp"
styles = sorted("./" + f.relative_to(wx).as_posix() for f in wx.rglob("*.wxss"))
assert styles, "No WXSS output"
for path in styles:
    css = re.sub(r"/\*.*?\*/", "", (wx / path).read_text(), flags=re.S)
    assert not re.search(r">\s*\*\s*[{,]", css), f"Unsupported WXSS wildcard in {path}"
if os.environ.get("WCSC_PATH"):
    subprocess.run([os.environ["WCSC_PATH"], *styles], cwd=wx, stdout=subprocess.DEVNULL, check=True)
    print("PASS WCSC")
manifest = json.loads((wx / "app.json").read_text())
assert len(manifest["pages"]) == 11 and len(manifest["tabBar"]["list"]) == 5
assert "本机体验" in manifest["window"]["navigationBarTitleText"]
for tab in manifest["tabBar"]["list"]:
    for key in ("iconPath", "selectedIconPath"):
        assert (wx / tab[key]).read_bytes().startswith(b"\x89PNG")
for page in manifest["pages"]:
    for ext in ("js", "json", "wxml"):
        assert (wx / f"{page}.{ext}").is_file()
js = "".join(p.read_text() for p in wx.rglob("*.js"))
assert "sf_preview_n_data" in js
for marker in ("sf_schedule:v1:", "sf_token", "sf_username", "sf_timer:", "sf_focus_task:", "/auth/login",
               "127.0.0.1", "api.linnai.online", "登录并绑定微信"):
    assert marker not in js, marker
print("PASS preview bundle")


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(browser, origin, width, scenario):
    p = browser.new_page(viewport={"width": width, "height": 800}, timezone_id="Asia/Shanghai")
    p.set_default_timeout(5000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    def limit(route):
        if route.request.url.startswith(origin) and route.request.method == "GET":
            route.continue_()
        else:
            errors.append(route.request.resource_type)
            route.abort()
    p.route("**/*", limit)
    p.clock.install(time="2026-12-14T04:00:00Z")
    def see(text):
        p.get_by_text(text).filter(visible=True).first.wait_for()
        assert p.evaluate("document.documentElement.scrollWidth") <= width
    def click(text):
        p.get_by_text(text, exact=True).filter(visible=True).last.click()
        p.wait_for_timeout(350)
    p.goto(origin)
    see("还差 40 分钟")
    if scenario == 'prep':
        click("统计与历史 ›")
        see("备考全程")
        see("近 7 天比此前")
        p.wait_for_timeout(500)
        click("怎么算？")
        see("自然日均含休息日")
        click("收起")
        click("日")
        see("累计")
        assert '20' in p.locator('.pr-sum').last.inner_text()
        p.locator('.pr-arrow').first.click()
        see("25分钟")
        click("周")
        see("记录时间归类")
        click("月")
        see("学习节奏")
        click("自定义")
        see("时间花在哪")
        p.locator(".pr-subject").first.click()
        see("收起")
        p.locator('.pr-more').first.click()
        p.locator('.pr-plot').first.locator('.pr-hit').first.click()
        assert not errors,errors
        print('PASS prep',width)
        p.close()
        return
    if scenario == "guide":
        p.evaluate("""() => {
          const key='sf_preview_n_data', state=JSON.parse(localStorage.getItem(key))
          const user=JSON.parse(state.data)
          user.subjects=[]
          state.data=JSON.stringify(user)
          localStorage.setItem(key,JSON.stringify(state))
        }""")
        click("专注")
        see("＋ 新建科目")
        assert not p.locator(".sf-help").count()
        click("＋ 新建科目")
        see("继续新建")
        click("继续新建")
        p.locator('input[placeholder="科目名称"]').wait_for()
        click("计划")
        click("＋ 新建任务")
        click("＋ 新建科目")
        p.locator('input[placeholder="科目名称"]').last.wait_for()
        assert not p.locator(".sf-help").count()
        click("科目有什么用？")
        see("集合用来整理待办")
        click("知道了")
        assert not errors, errors
        print("PASS one-time cross-page help and manual revisit",width)
        p.close()
        return
    if scenario == 'subjects':
        click("计划")
        click("＋ 新建任务")
        p.locator('input[placeholder="任务标题"]').fill("精听训练")
        assert not p.locator(".sf-help").count()
        click("科目有什么用？")
        see("集合用来整理待办")
        click("知道了")
        click("＋ 新建科目")
        p.locator('input[placeholder="科目名称"]').fill("英语听力")
        click("保存并选择")
        see("英语听力")
        click("保存")
        row=p.locator(".sf-list-row").filter(has_text="精听训练")
        assert "英语听力" in row.inner_text()
        row.get_by_text("去专注").click()
        see("关联任务 · 英语听力")
        click("正计时")
        click("开始专注")
        p.clock.fast_forward(1080000)
        click("结束")
        see("本次专注 18 分钟，已计入「英语听力」")
        click("查看本周分布 ›")
        see("18 分钟 · 47%")
        p.go_back()
        p.wait_for_timeout(700)
        click("英语听力")
        click("正计时")
        click("开始专注")
        p.clock.fast_forward(360000)
        click("暂停")
        p.reload()
        see("继续")
        click("结束")
        see("本次专注 6 分钟，已计入「英语听力」")
        click("查看本周分布 ›")
        see("24 分钟 · 55%")
        assert not errors, errors
        print("PASS subject attribution, retained draft, timer restore and week total",width)
        p.close()
        return
    if scenario == 'agenda':
        click("倒数日")
        p.locator('input[placeholder="考试或目标名称"]').fill("计算机网络期末")
        click("添加倒数日")
        see("就是今天")
        p.go_back()
        p.wait_for_timeout(500)
        see("就是今天"); see("计算机网络期末")
        click("计划")
        p.locator(".sf-list-row").filter(has_text="画一张网络分层图").get_by_text("提醒",exact=True).click()
        see("新建提醒")
        click("新建提醒")
        see("关联 · 画一张网络分层图")
        click("暂停提醒")
        click("恢复提醒")
        p.go_back()
        p.wait_for_timeout(500)
        click("首页")
        see("今天 19:00"); see("画一张网络分层图")
        click("学习搭子")
        field=p.locator('input[placeholder="我有 15 分钟，学什么好？"]')
        for question,answer in [("下次提醒","每天 19:00 提醒"),("考试倒数","计算机网络期末」就是今天"),("我有15分钟","预计 15 分钟")]:
            field.fill(question)
            click("↑")
            see(answer)
        click("准备专注 ›")
        see("画一张网络分层图")
        click("正计时")
        click("开始专注")
        p.clock.fast_forward(120000)
        click("暂停")
        click("计划")
        p.locator(".sf-list-row").filter(has_text="复习十个单词").get_by_text("去专注").click()
        see("画一张网络分层图")
        see("继续")
        p.reload()
        see("继续")
        see("画一张网络分层图")
        click("继续")
        p.clock.fast_forward(300000)
        click("结束")
        click("首页")
        see("还差 33 分钟")
        click("学习提醒")
        see("任务已结束")
        assert not errors,errors
        print("PASS local agenda, chat, paused cold recovery and task isolation",width)
        p.close()
        return
    if scenario == 'catchup':
        click("学习提醒")
        p.locator('input[placeholder="提醒我做什么？"]').fill("背诵英语")
        click("新建提醒")
        see("暂停提醒")
        p.go_back()
        p.wait_for_timeout(500)
        p.clock.set_fixed_time("2026-12-14T11:10:00Z")
        p.reload()
        see("知道了")
        click("知道了")
        p.reload()
        see("还差 40 分钟")
        p.wait_for_timeout(600)
        assert not p.get_by_text("知道了",exact=True).filter(visible=True).count()
        assert not errors,errors
        print("PASS catch-up and once-only delivery",width)
        p.close()
        return
    click("荣誉小窝")
    see("我的书桌")
    p.locator(".spine").nth(-2).click()
    see("复习传输层")
    click("抽出小票 ✦")
    click("领取爪印 ›")
    click("返回手记")
    see("已签收")
    click("让水獭挑一本")
    p.go_back()
    p.wait_for_timeout(500)
    click("学习搭子")
    click("今日复盘")
    see("今天已保存 20 分钟")
    p.evaluate("localStorage.setItem('sf_token','sentinel')")
    click("计划")
    click("＋ 新建任务")
    p.locator('input[placeholder="任务标题"]').fill("离线任务")
    p.locator('input[placeholder="预计分钟数"]').fill("10")
    click("保存")
    see("离线任务")
    p.locator(".sf-list-row").filter(has_text="离线任务").get_by_text("去专注").click()
    see("离线任务")
    click("正计时")
    click("开始专注")
    p.clock.fast_forward(420000)
    click("结束")
    click("首页")
    see("还差 33 分钟")
    p.reload()
    see("还差 33 分钟")
    click("统计与历史 ›")
    see("备考全程")
    click("近期与足迹 ›")
    see("学习足迹")
    see("学习趋势")
    see("专注时段")
    p.locator(".ins-day").first.click()
    assert p.locator(".ins-point.chosen").count() == 1
    p.locator(".ins-key").first.click()
    assert p.locator(".ins-key.marked").count() == 1
    click("全部成就 ›")
    see("百项行动")
    click("收起")
    see("读一篇英语短文")
    see("离线任务")
    p.go_back()
    p.wait_for_timeout(500)
    click("我的")
    see("本机体验版")
    assert p.evaluate("localStorage.getItem('sf_token')") == "sentinel"
    click("预览登录页")
    see("仅预览")
    click("账号与同步说明")
    see("仅保存在本机")
    click("知道了")
    click("已有账号登录")
    assert p.locator('input[placeholder="密码"]').is_disabled()
    click("返回登录选择")
    click("微信登录")
    see("无法自动合并网页记录")
    click("模拟微信进入")
    see("还差 33 分钟")
    assert not errors, errors
    print("PASS", width, "task, focus, 27 minutes, reload, history, profile, storage isolation")
    p.close()


with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(root / "h5"))) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        for w in (320, 390):
            for scenario in ("prep", "guide", "subjects", "agenda", "core", "catchup"):
                exercise(browser, f"http://127.0.0.1:{server.server_port}/", w, scenario)
        browser.close()
    server.shutdown()
