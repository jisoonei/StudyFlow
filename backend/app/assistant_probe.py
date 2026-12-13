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
    except (glm.ProbeError, OSError, sqlite3.Error, EOFError, KeyboardInterrupt):
        print("探测已停止。若请求可能已发出，请核对账单；不会自动重试。", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
