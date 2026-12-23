"""Receipts are inserted before the business write, never committed separately."""
import hashlib
import json

from fastapi import HTTPException
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError

from .models import WriteReceipt


def reserve(db, uid, kind, payload, task_id=None):
    key = (uid, kind, payload.client_request_id.hex)
    values = payload.model_dump(mode="json", exclude={"client_request_id"})
    if "timer_mode" not in payload.model_fields_set:
        values.pop("timer_mode", None)
    digest = hashlib.sha256(json.dumps([task_id, values], sort_keys=True).encode()).hexdigest()
    row = WriteReceipt(user_id=uid, kind=kind, request_id=key[2], digest=digest)
    db.add(row)
    try:
        db.flush()
    except IntegrityError:
        # A concurrent winner committed. Start a fresh snapshot before looking it up.
        db.rollback()
        row = db.get(WriteReceipt, key)
        if row is None:
            raise
        if row.digest != digest:
            raise HTTPException(409, "同一请求编号不能用于不同内容")
        if row.target is None:
            raise HTTPException(410, "原记录已删除")
    return row


def retire(db, uid, kinds, target):
    db.execute(update(WriteReceipt).where(
        WriteReceipt.user_id == uid, WriteReceipt.kind.in_(kinds),
        WriteReceipt.target == target,
    ).values(target=None))


def checked_patch(payload, entity):
    if hasattr(payload, "expected_version") and payload.expected_version != entity.version:
        raise HTTPException(409, "内容已变化，请刷新后重新编辑")
    return payload.model_dump(exclude_unset=True, exclude={"expected_version"})
