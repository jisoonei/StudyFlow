"""微信身份适配层：同时支持两种 openid 来源，便于后续接入云托管。

1. callContainer（推荐，微信云托管）：请求由微信内网转发，后端直接从
   HTTP header `X-WX-OPENID` 取 openid，无需域名、无需备案、无需 code2Session。
2. wx.login + code2Session（公网 request 方式）：小程序前端拿 code，
   后端用 AppSecret 换 openid。AppSecret 只从环境变量读取，禁止入库/下发。

测试通过替换 `exchange_code_for_openid` 避免真实请求微信接口。
"""

import json
import os
import urllib.error
import urllib.parse
import urllib.request

from fastapi import HTTPException, Request

CONTAINER_OPENID_HEADER = "X-WX-OPENID"
CODE2SESSION_URL = "https://api.weixin.qq.com/sns/jscode2session"
HTTP_TIMEOUT = 10


def openid_from_container(request: Request) -> str | None:
    """云托管 callContainer 场景：微信注入的 openid，存在即直接用。"""
    value = request.headers.get(CONTAINER_OPENID_HEADER, "").strip()
    return value or None


def exchange_code_for_openid(code: str) -> str:
    """用 wx.login 的 code 换取 openid（公网方式）。"""
    appid = os.environ.get("WECHAT_APPID", "").strip()
    secret = os.environ.get("WECHAT_SECRET", "").strip()
    if not appid or not secret:
        raise HTTPException(status_code=503, detail="微信登录未配置")

    query = urllib.parse.urlencode(
        {
            "appid": appid,
            "secret": secret,
            "js_code": code,
            "grant_type": "authorization_code",
        }
    )
    try:
        with urllib.request.urlopen(f"{CODE2SESSION_URL}?{query}", timeout=HTTP_TIMEOUT) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
        raise HTTPException(status_code=502, detail="微信服务暂不可用，请稍后重试")

    if data.get("errcode"):
        raise HTTPException(status_code=401, detail=f"微信登录失败（{data['errcode']}）")
    openid = (data.get("openid") or "").strip()
    if not openid:
        raise HTTPException(status_code=502, detail="微信未返回 openid")
    return openid


def resolve_openid(request: Request, code: str | None) -> str:
    """优先取云托管 header，其次用 code 换取。"""
    openid = openid_from_container(request)
    if openid:
        return openid
    if not code or not code.strip():
        raise HTTPException(status_code=400, detail="缺少 code")
    return exchange_code_for_openid(code.strip())
