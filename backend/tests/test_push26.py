import base64
from datetime import datetime,timezone
from app import push_worker as worker, push
from app.database import SessionLocal
from app.models import PushTarget

def test_devices(client,user,user2,monkeypatch):
    h=user[0]
    path="/api/v1/push/web"
    monkeypatch.setattr(push,"config",lambda:{"publicKey":"key","templateId":"tmpl"})
    monkeypatch.setattr(worker,"config",push.config)
    endpoint="https://fcm.googleapis.com/fcm/send/abcd"
    keys={k:base64.urlsafe_b64encode(b"a"*n).decode() for k,n in (("auth",16),("p256dh",65))}
    data=dict(endpoint=endpoint,keys=keys,zone="Asia/Shanghai")
    for bad in ["http://fcm.googleapis.com/path","https://localhost/abc","https://fcm.googleapis.com.evil.com/ok"]:
        assert client.put(path,json=dict(data,endpoint=bad),headers=h).status_code==422
    assert client.put(path,json=data,headers=h).status_code==200
    assert client.put(path,json=data,headers=user2[0]).status_code==409
    assert client.request("DELETE",path,headers=user2[0],json=dict(endpoint=endpoint)).is_success
    now=int(datetime(2030,1,1,1,0,tzinfo=timezone.utc).timestamp()*1000)
    reminder=dict(id="test",enabled=True,time="09:00",days=[],date="2030-01-01",title="跑步",message="")
    assert client.put("/api/v1/organizer",headers=h,json=dict(revision=0,start=None,reminders=[reminder],countdowns=[])).is_success
    sent=[]
    monkeypatch.setattr(worker,"deliver",lambda t,r,at,o:sent.append((r["title"],at)) or "sent")
    worker.tick(now)
    worker.tick(now+60000)
    assert sent==[("跑步",now)]
    assert client.request("DELETE",path,headers=h,json=dict(endpoint=endpoint)).is_success
    with SessionLocal() as db:
        assert not db.get(PushTarget,push.digest(endpoint))

def test_due():
    at=int(datetime(2026,12,21,1,0,tzinfo=timezone.utc).timestamp()*1000)
    item=dict(enabled=True,time="09:00",days=["周一"])
    def due(**kw):
        return worker.occurrence(dict(item,**kw),"Asia/Shanghai",at,0)
    assert due()==at
    assert not due(enabled=False)
    assert not due(lastOccurrence=at)
    assert not due(snoozeAt=at+1000)
    assert not due(date="2026-12-22")
    assert not due(days=["周日"])


def test_wechat_once(client,user,monkeypatch):
    from app.models import User, UserIdentity
    h=user[0]
    path="/api/v1/push/wechat"
    data=dict(reminderId="one",templateId="test",zone="Asia/Shanghai")
    monkeypatch.setattr(push,"config",lambda:{"publicKey":None,"templateId":"test"})
    monkeypatch.setattr(worker,"config",push.config)
    assert not client.post(path,json=data,headers=h).is_success
    with SessionLocal() as db:
        uid=db.query(User).filter_by(username=user[1]).one().id
        db.add(UserIdentity(user_id=uid,provider="wechat",external_id="fake",created_at=1))
        db.commit()
    now=int(datetime(2030,1,1,1,0,tzinfo=timezone.utc).timestamp()*1000)
    item=dict(id="one",enabled=True,time="09:00",days=[],date="2030-01-01",title="跑步",message="")
    assert client.put("/api/v1/organizer",headers=h,json=dict(revision=0,start=None,reminders=[item],countdowns=[])).is_success
    assert client.post(path,json=data,headers=h).is_success
    sent=[]
    monkeypatch.setattr(worker,"deliver",lambda t,r,at,o:sent.append(o) or "sent")
    worker.tick(now)
    worker.tick(now+1000)
    assert sent==["fake"]
    with SessionLocal() as db:
        assert not db.get(PushTarget,push.digest("wx",uid,"one"))
