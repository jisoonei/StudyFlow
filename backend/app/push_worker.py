"""Run one supervised worker. Claim before sending, never replay ambiguous deliveries."""
import json
import logging
import os
import time
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import requests
from pywebpush import webpush, WebPushException
from sqlalchemy.exc import IntegrityError

from .database import SessionLocal
from .models import Organizer, PushReceipt, PushTarget, Task, UserIdentity
from .push import check_endpoint, config, digest

log = logging.getLogger(__name__)
WEEK = ["周一","周二","周三","周四","周五","周六","周日"]


def occurrence(r, zone, now, created):
    if not r["enabled"] or r.get("completedAt") is not None:
        return
    at = r.get("snoozeAt") or r.get("pendingAt")
    if at is None:
        local = datetime.fromtimestamp(now/1000, ZoneInfo(zone))
        h,m = map(int,r["time"].split(":"))
        for d in (local,local-timedelta(days=1)):
            if (r["date"] != d.date().isoformat() if r.get("date") else WEEK[d.weekday()] not in r["days"]):
                continue
            candidate=int(d.replace(hour=h,minute=m,second=0,microsecond=0,fold=0).timestamp()*1000)
            if candidate<=now and candidate>r.get("lastOccurrence",-1):
                at=candidate
                break
    if at is not None and at>=max(created,r.get("createdAt",0)) and 0<=now-at<300000:
        return at


class Direct(requests.Session):
    def request(self,*args,**kwargs):
        kwargs["allow_redirects"]=False
        return super().request(*args,**kwargs)


def deliver(target, r, at, openid):
    if target.channel=="web":
        if not check_endpoint(target.data["endpoint"]):
            return "expired"
        try:
            with Direct() as session:
                result=webpush(subscription_info=target.data, data=json.dumps({
                    "title":r["title"][:100],"body":r["message"][:250],
                    "tag":f"studyflow-{r['id']}-{at}"},ensure_ascii=False),
                    vapid_private_key=os.environ["VAPID_PRIVATE_KEY"],
                    vapid_claims={"sub":os.environ["VAPID_SUBJECT"]},
                    requests_session=session,ttl=300,timeout=8)
                return "sent" if 200<=result.status_code<300 else "failed"
        except WebPushException as exc:
            return "expired" if getattr(exc.response,"status_code",0) in (404,410) else "failed"
    with Direct() as session:
        token=session.post("https://api.weixin.qq.com/cgi-bin/stable_token",json={
            "grant_type":"client_credential","appid":os.environ["WECHAT_APPID"],
            "secret":os.environ["WECHAT_SECRET"]},timeout=8).json()["access_token"]
        stamp=datetime.fromtimestamp(at/1000,ZoneInfo(target.zone)).strftime("%Y-%m-%d %H:%M")
        result=session.post("https://api.weixin.qq.com/cgi-bin/message/subscribe/send",
            params={"access_token":token},json={"touser":openid,"template_id":target.data["templateId"],
            "page":"pages/hub/index?mode=bell","data":{
                os.environ["WECHAT_TITLE_FIELD"]:{"value":r["title"][:20]},
                os.environ["WECHAT_TIME_FIELD"]:{"value":stamp}}},timeout=8).json()
        return {0:"sent",43101:"expired"}.get(result.get("errcode"),"failed")


def tick(now):
    cfg=config()
    if not any(cfg.values()):
        return
    with SessionLocal() as db:
        db.query(PushReceipt).filter(PushReceipt.created<now-86400000).delete()
        keys=[k for k, in db.query(PushTarget.key)]
        db.commit()
    for key in keys:
        with SessionLocal() as db:
            t=db.get(PushTarget,key)
            if not t:continue
            org=db.get(Organizer,t.user_id)
            if not org:continue
            wx=t.channel=="wechat"
            if not wx and not cfg["publicKey"]:continue
            if wx and t.data["templateId"]!=cfg["templateId"]:continue
            rules=org.payload["reminders"]
            if wx:
                rules=[r for r in rules if r["id"]==t.data["reminderId"]]
                if not rules:
                    db.delete(t)
                    db.commit()
                    continue
            for r in rules:
                at=occurrence(r,t.zone,now,t.created)
                if at is None:continue
                link=r.get("link") or {}
                if link.get("kind")=="task" and not db.query(Task.id).filter_by(
                        user_id=t.user_id,id=link["taskId"],status="todo").first():
                    continue
                openid=None
                if wx:
                    identity=db.query(UserIdentity).filter_by(user_id=t.user_id,provider="wechat").first()
                    if not identity:continue
                    openid=identity.external_id
                claim=digest(key,r["id"],at)
                db.add(PushReceipt(key=claim,created=now))
                try:
                    db.commit()
                except IntegrityError:
                    db.rollback()
                    continue
                try:
                    status=deliver(t,r,at,openid)
                except Exception:
                    status="failed"
                if status=="expired" or (wx and status=="sent"):
                    db.delete(t)
                    db.commit()
                    break
                if status=="failed":
                    log.warning("Delivery unconfirmed for %s",t.channel)


if __name__=="__main__":
    if not any(config().values()):
        raise SystemExit("Push is disabled or not configured")
    while True:
        try:
            tick(int(time.time()*1000))
        except Exception as exc:
            log.error("Worker tick failed: %s",type(exc).__name__)
        time.sleep(20)
