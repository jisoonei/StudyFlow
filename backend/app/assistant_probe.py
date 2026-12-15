"""Run from backend: python -m app.assistant_probe --list; real calls are manual."""
import argparse
import getpass
import json
import os
import sqlite3
import sys
import time
from datetime import date
from pathlib import Path

from . import assistant_glm as glm
from .assistant_probe_cases import BY_ID, CASES

MAX_DAY, MAX_TOTAL = 3, 3  # Initial pilot, no reset command; expansion separately authorized.

# Only fixed codes and explanations; never print raw exception or upstream body.
DIAGNOSTICS = {
    "key_required": "密钥格式不符合本地检查，请确认完整复制，未验证鉴权。",
    "manual_approval_required": "需本机交互终端和当天核验日期，CI 禁止调用。",
    "approval_required": "尚未确认授权及零扣费条件。",
    "pilot_limit": "样本已尝试或达到本机初测上限；不重置、不重试。",
    "input_limit": "输入超出本地限制。",
    "dns_failure": "DNS 解析失败。",
    "tls_failure": "TLS 握手或证书校验失败。",
    "connection_failure": "连接失败或被中断。",
    "transport_timeout": "连接或读取超时；上游可能已处理。",
    "connect_timeout": "TCP/TLS 连接阶段超时，尚未发送模型请求。",
    "send_timeout": "发送请求阶段超时，上游可能已收到部分或全部请求。",
    "headers_timeout": "请求已发送，90秒内未收到完整响应头；上游可能已处理。",
    "body_timeout": "已收到响应头，读取响应正文超时；上游可能已处理。",
    "transport_failure": "网络传输异常；无法判定上游是否已处理。",
    "upstream_400": "HTTP 400：请求参数或模型不符合接口要求。",
    "upstream_401": "HTTP 401：认证未通过，检查完整密钥。",
    "upstream_403": "HTTP 403：访问被拒，检查账户权限。",
    "upstream_429": "HTTP 429：频率、额度或账户限制，勿自动重试。",
    "upstream_500": "HTTP 500：上游异常。",
    "upstream_502": "HTTP 502：上游网关异常。",
    "upstream_503": "HTTP 503：上游暂不可用。",
    "upstream_504": "HTTP 504：上游网关超时。",
    "upstream_error": "上游返回其他非成功状态。",
    "invalid_response": "HTTP 成功响应未通过严格校验（模型、usage、结束状态或JSON）。",
    "response_limit": "上游响应超过本地大小限制。",
}


def diagnostic(exc):
    code = exc.args[0] if len(exc.args) == 1 and isinstance(exc.args[0], str) else ""
    if code not in DIAGNOSTICS:
        code = "unknown"
    return code, DIAGNOSTICS.get(code, "未知异常，详细内容不输出以保护密钥。")


def reserve(path, today, case_id):
    # Spend-independent durable local attempt quota; reserve before network.
    # Never store key, prompts or replies. Repeated/failed attempts still count.
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with sqlite3.connect(path, timeout=5, isolation_level=None) as db:
        db.execute("CREATE TABLE IF NOT EXISTS attempts (day TEXT, case_id TEXT, PRIMARY KEY(day,case_id))")
        db.execute("BEGIN IMMEDIATE")
        count = db.execute("SELECT COUNT(*) FROM attempts").fetchone()[0]
        day_count = db.execute("SELECT COUNT(*) FROM attempts WHERE day=?", (today.isoformat(),)).fetchone()[0]
        prior = db.execute("SELECT 1 FROM attempts WHERE case_id=?", (case_id,)).fetchone()
        if count >= MAX_TOTAL or day_count >= MAX_DAY or prior:
            raise glm.ProbeError("pilot_limit")
        db.execute("INSERT INTO attempts VALUES (?,?)", (today.isoformat(), case_id))
        db.commit()


def main():
    parser = argparse.ArgumentParser(description="StudyFlow isolated synthetic GLM pilot")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--list", action="store_true")
    group.add_argument("--case", choices=tuple(BY_ID))
    parser.add_argument("--live", action="store_true")
    parser.add_argument("--verified-date", help="Provider authorization/pricing/account protection verified today (YYYY-MM-DD)")
    args = parser.parse_args()
    if args.list:
        for case in CASES:
            print(case.id, case.kind, case.rubric)
        return 0
    case = BY_ID[args.case]
    if case.blocked:
        print("本地拒绝：不访问模型。")
        return 0
    if not args.live:
        print(json.dumps({"case":case.id,"model":glm.MODEL,"dry_run":True,"rubric":case.rubric,
                          "max_output_tokens":glm.MAX_OUTPUT},ensure_ascii=False))
        return 0
    try:
        today = date.today()
        if (not sys.stdin.isatty() or os.getenv("CI") or os.getenv("GITHUB_ACTIONS")
                or args.verified_date != today.isoformat()):
            raise glm.ProbeError("manual_approval_required")
        print("仅发送固定虚构样本。请确认：今日模型仍免费、账号有权调用、已在供应商侧验证不会扣费；未充值、无自动续费/后付费。若无法确认，退出。")
        if input("输入 CONFIRM ZERO COST 以允许一次调用：").strip() != "CONFIRM ZERO COST":
            raise glm.ProbeError("approval_required")
        key = getpass.getpass("专用 API Key（不回显，不保存）：").strip()
        approval = glm.Approval(today, True, True)
        # Validation precedes the reservation. Never pass an arbitrary path or input from CLI.
        glm.payload(case.messages())
        glm.check_key(key)
        reserve(Path.home()/".studyflow-ai05"/"attempts.sqlite3",today,case.id)
        began = time.monotonic()
        result = glm.generate(case.messages(), key=key, approval=approval, today=today)
        print(json.dumps({"case":case.id,"model":glm.MODEL,"scope":result.scope,
                          "answer":result.answer,"prompt_tokens":result.prompt_tokens,
                          "completion_tokens":result.completion_tokens,
                          "elapsed_seconds":round(time.monotonic()-began,2),
                          "human_review_required":True},ensure_ascii=False))
        print("请核对供应商账单，再决定是否继续；未收到完整用量也不代表免费。")
        return 0
    except glm.ProbeError as exc:
        code, detail = diagnostic(exc)
        print(f"探测已停止 [{code}]：{detail}", file=sys.stderr)
        print("若请求可能已发出，请核对账单；不会自动重试。", file=sys.stderr)
        return 1
    except (OSError, sqlite3.Error, EOFError, KeyboardInterrupt):
        print("探测已停止 [local_error]：本地存储、输入中断或系统异常。若请求可能已发出，请核对账单；不会自动重试。", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
