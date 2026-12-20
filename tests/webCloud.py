"""Run from backend with a same-origin web dist path. No external database or API."""
import os
import secrets
import socket
import sys
import tempfile
import time
from threading import Thread

from playwright.sync_api import sync_playwright
import uvicorn
from fastapi.staticfiles import StaticFiles
from alembic import command
from alembic.config import Config

sys.path.insert(0, os.getcwd())
tmp = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = "sqlite:///" + tmp.name + "/cloud.db"
os.environ["STUDYFLOW_SECRET"] = secrets.token_hex(32)
from app.main import app

command.upgrade(Config("alembic.ini"), "head")
app.mount("/", StaticFiles(directory=sys.argv[1], html=True))
sock = socket.socket()
sock.bind(("127.0.0.1", 0))
url = "http://127.0.0.1:" + str(sock.getsockname()[1])
server = uvicorn.Server(uvicorn.Config(app, log_level="warning"))
Thread(target=server.run, kwargs={"sockets":[sock]}, daemon=True).start()
for _ in range(100):
    if server.started:
        break
    time.sleep(.05)
assert server.started

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    api = pw.request.new_context(base_url=url)
    def register(name):
        res = api.post("/api/auth/register", data={"username":name,"password":secrets.token_hex(6)+"G1"})
        assert res.ok, res.status
        assert api.put("/api/profile",data={"name":name},headers={"Authorization":"Bearer "+res.json()["token"]}).ok
        return res.json()["token"]

    token = register("clouduser")
    r = "studyflow:reminders:v2:clouduser"
    c = "studyflow:exam-countdowns:v2:clouduser"
    s = "studyflow:focus-start:clouduser"
    def page(t):
        p = browser.new_page(viewport={"width": 1280,"height":800})
        p.set_default_timeout(6000)
        p.goto(url)
        p.evaluate("t=>localStorage.setItem('studyneko_token',t)",t)
        return p

    def write(p,k,v):
        p.evaluate("""([k,v])=>{localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));
          window.dispatchEvent(new Event('studyflow:organizer-change'))}""",[k,v])

    def get():
        return api.get("/api/v1/organizer",headers={"Authorization":"Bearer "+token}).json()

    def until(n):
        for _ in range(60):
            if get()["revision"] >= n:
                return
            time.sleep(.1)
        raise AssertionError(get())

    def sync(p):
        p.evaluate("window.dispatchEvent(new Event('studyflow:sync-now'))")

    def check(p,k,v):
        p.wait_for_function("([k,v])=>localStorage.getItem(k)?.includes(v)",arg=[k,v])

    a=page(token)
    item=dict(id="a",name="交付",date="2034-12-31")
    reminder=dict(id="b",title="阅读",date="2034-10-01",time="09:00",enabled=True,days=[],
                  message="书",link={"kind":"exam","examId":"a"})
    write(a,c,[item])
    write(a,r,[reminder])
    write(a,s,"2025-12-01")
    a.reload()
    until(1)
    b=page(token)
    b.reload()
    check(b,c,"交付")
    check(b,r,"阅读")
    check(b,s,"2025-12-01")
    b.get_by_text("开始专注",exact=True).first.click()
    b.get_by_text("交付",exact=True).first.wait_for()
    print("PASS initial migration, second device and countdown UI")
    b.context.set_offline(True)
    write(b,c,[item,dict(id="cc",name="旅行",date="2031-01-01")])
    write(a,r,[dict(reminder,title="阅读计划")])
    until(2)
    b.context.set_offline(False)
    sync(b)
    until(3)
    check(b,r,"阅读计划")
    assert get()["reminders"][0]["link"]["examId"]=="a"
    sync(a)
    check(a,c,"旅行")
    print("PASS offline changes, merge and links")
    write(a,s,"2025-12-02")
    until(4)
    write(b,s,"2025-12-03")
    b.get_by_text("保留云端",exact=False).first.click()
    check(b,s,"2025-12-02")
    write(a,c,[])
    until(5)
    sync(b)
    b.wait_for_function("k=>localStorage.getItem(k)==='[]'",arg=c)
    b.reload()
    check(b,r,"阅读计划")
    assert get()["countdowns"]==[]
    assert get()["revision"]==5
    other=page(register("otheruser"))
    other.reload()
    other.get_by_text("开始专注",exact=True).first.click()
    other.get_by_text("↻ 已同步",exact=True).first.wait_for()
    assert other.evaluate("k=>localStorage.getItem(k)",c) is None
    print("PASS conflict resolution, deletion, retry and account isolation")
    browser.close()
server.should_exit=True
