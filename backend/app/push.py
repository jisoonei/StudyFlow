"""Explicit device registrations only. No browser permission state in the account."""
import base64
import hashlib
import json
import os
import re
import time
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .auth import get_current_user
from .database import get_db
from .models import Organizer, PushTarget, User, UserIdentity

router = APIRouter(prefix="/api/v1/push")


def digest(*parts):
    return hashlib.sha256(json.dumps(parts).encode()).hexdigest()


def config():
    web = all(os.getenv(k) for k in ("VAPID_PUBLIC_KEY","VAPID_PRIVATE_KEY","VAPID_SUBJECT"))
    wx = all(os.getenv(k) for k in ("WECHAT_APPID","WECHAT_SECRET","WECHAT_REMINDER_TEMPLATE",
                                     "WECHAT_TITLE_FIELD","WECHAT_TIME_FIELD"))
    enabled = os.getenv("PUSH_ENABLED") == "true"
    return {"publicKey":os.getenv("VAPID_PUBLIC_KEY") if web and enabled else None,
            "templateId":os.getenv("WECHAT_REMINDER_TEMPLATE") if wx and enabled else None}


@router.get("/config")
def capabilities(user=Depends(get_current_user)):
    return config()


class Device(BaseModel):
    model_config = ConfigDict(extra="forbid")
    zone: str = Field(max_length=64)


class Web(Device):
    endpoint: str = Field(max_length=2048)
    keys: dict[str,str]


class Subscription(Device):
    reminderId: str = Field(min_length=1,max_length=100)
    templateId: str = Field(max_length=128)


def check_endpoint(endpoint):
    # Only direct HTTPS requests to known browser push services, no redirect following.
    try:
        url = urlsplit(endpoint)
        return (endpoint.isascii() and not any(c.isspace() for c in endpoint)
                and url.scheme == "https" and url.path.startswith("/") and len(url.path)>1
                and not url.fragment and not url.query and "\\" not in endpoint
                and (url.netloc in {"fcm.googleapis.com","updates.push.services.mozilla.com","web.push.apple.com"}
                     or re.fullmatch(r"[a-z0-9-]+\.notify\.windows\.com",url.netloc)))
    except ValueError:
        return False


def save(db, uid, key, channel, zone, data):
    try:
        ZoneInfo(zone)
    except (ZoneInfoNotFoundError,ValueError):
        raise HTTPException(422,"时区无效")
    db.scalar(select(User).where(User.id==uid).with_for_update())
    target = db.get(PushTarget,key)
    if target and target.user_id!=uid:
        raise HTTPException(409,"请先取消原账号订阅")
    if not target:
        if db.query(PushTarget).filter_by(user_id=uid,channel=channel).count() >= (10 if channel=="web" else 100):
            raise HTTPException(409,"订阅数量已达上限")
        target = PushTarget(key=key,user_id=uid,channel=channel,created=int(time.time()*1000))
        db.add(target)
    target.data, target.zone = data, zone
    db.commit()
    return {"ok":True}


@router.put("/web")
def web(item:Web,db:Session=Depends(get_db),user=Depends(get_current_user)):
    if not config()["publicKey"]:
        raise HTTPException(503,"未启用后台推送")
    if not check_endpoint(item.endpoint) or set(item.keys)!={"auth","p256dh"}:
        raise HTTPException(422,"订阅格式无效")
    for name,length in (("auth",16),("p256dh",65)):
        value=item.keys[name]
        if not re.fullmatch(r"[\w-]{1,100}={0,2}",value,re.ASCII) or len(value.rstrip("=")) not in (22,87):
            raise HTTPException(422,"订阅密钥无效")
        if len(base64.urlsafe_b64decode(value.rstrip("=")+"=="))!=length:
            raise HTTPException(422,"订阅密钥长度无效")
    return save(db,user.id,digest(item.endpoint),"web",item.zone,item.model_dump(exclude={"zone"}))


class Remove(BaseModel):
    endpoint: str = Field(max_length=2048)


@router.delete("/web")
def remove(item:Remove,db:Session=Depends(get_db),user=Depends(get_current_user)):
    db.query(PushTarget).filter_by(key=digest(item.endpoint),user_id=user.id,channel="web").delete()
    db.commit()
    return {"ok":True}


@router.post("/wechat")
def subscribe(item:Subscription,db:Session=Depends(get_db),user=Depends(get_current_user)):
    if not item.templateId or item.templateId!=config()["templateId"]:
        raise HTTPException(503,"订阅模板不可用")
    if not db.query(UserIdentity).filter_by(user_id=user.id,provider="wechat").first():
        raise HTTPException(409,"请先绑定微信")
    org=db.get(Organizer,user.id)
    if not org or not any(r["id"]==item.reminderId and r["enabled"] for r in org.payload["reminders"]):
        raise HTTPException(409,"请先同步并启用提醒")
    return save(db,user.id,digest("wx",user.id,item.reminderId),"wechat",item.zone,item.model_dump(exclude={"zone"}))
