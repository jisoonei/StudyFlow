"""Run from src/frontend after a same-origin HTTP build, passing viewport width 390 or 1280. Mock API only."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory='dist'))
Thread(target=server.serve_forever, daemon=True).start()
from playwright.sync_api import sync_playwright
import os, sys
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    p = b.new_page(viewport={'width': int(sys.argv[1]), 'height': 850})
    p.set_default_timeout(3500)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.add_init_script("localStorage.setItem('studyneko_token','isolated-test')")
    logs = []
    subj = [dict(id=1, name='英语', color='#9988cc')]

    def api(r):
        k = r.request.url.split('/api/')[-1].split('?')[0]
        data = {'auth/me': dict(username='isolated'), 'subjects': subj, 'stats': dict(totalToday=0, totalWeek=0, totalAll=0, streak=0), 'sessions': [dict(id=1, timestamp=1735657200000, duration=30, subjectId=1), dict(id=2, timestamp=1735664400000, duration=60)]}.get(k, [])
        if k == 'sessions' and r.request.method == 'POST':
            logs.append(r.request.post_data_json)
            if len(logs) == 1:
                return r.fulfill(status=500, json={'detail': 'offline'})
            data = 3
        if k == 'subjects' and r.request.method == 'POST':
            subj.append(dict(id=2, name='阅读', color='#9374cf'))
            data = 2
        r.fulfill(json=data)
    p.route('**/api/**', api)
    p.goto(f'http://127.0.0.1:{server.server_port}/')
    p.wait_for_timeout(650)

    def click(t):
        p.get_by_text(t, exact=True).filter(visible=True).first.click()
    small = int(sys.argv[1]) < 700
    click('历史' if small else '历史记录')
    click('学习分析')
    p.locator('.fr-metrics').wait_for()
    click('自定义')
    p.locator('.fr-dates input').first.fill('2024-12-31')
    p.locator('.fr-dates input').last.fill('2025-01-01')
    click('时间分布')
    assert '1小时30分钟' in p.locator('.fr-metrics').inner_text()
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    click('专注' if small else '开始专注')
    click('＋ 新建科目')
    p.get_by_placeholder('科目名称').fill('阅读')
    click('保存')
    p.wait_for_function("document.querySelector('#focus-subject')?.value==='2'")
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    p.clock.install()
    p.locator('.sf-focus-start').click()
    p.get_by_text('暂停', exact=True).wait_for()
    p.clock.fast_forward(376000)
    click('暂停')
    p.reload()
    if not p.get_by_text('结束', exact=True).count():
        click('专注' if small else '开始专注')
    click('结束')
    p.wait_for_timeout(450)
    click('结束')
    p.wait_for_timeout(500)
    assert len(logs) == 2 and logs[0]['subjectId'] == 2 and (logs[0]['clientId'] == logs[1]['clientId'])
    assert not errors, errors
    assert logs[0] == logs[1] and logs[0]['duration'] == 6
    p.locator('.sf-focus-start').wait_for()
    print('PASS focus stats and retry', sys.argv[1])
    b.close()
server.shutdown()
