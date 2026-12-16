"""Isolated task creation. The receipt is the transaction's first write."""

import hashlib
import hmac
import json
import os
import time
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, UUID4
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from . import auth
from .database import get_db
from .models import Task, TaskCreateReceipt, User

router = APIRouter(prefix="/api/v1/task-requests")
Owner = Annotated[User, Depends(auth.get_current_user)]
DB = Annotated[Session, Depends(get_db)]


class Create(BaseModel):
    model_config = ConfigDict(extra="forbid")
    clientRequestId: UUID4
    title: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)
    ]
    plannedMinutes: int = Field(strict=True, ge=1, le=1440)


class Result(BaseModel):
    taskId: int | None
    status: Literal["todo", "done", "deleted"]
    replayed: bool


def secret(user_id: int):
    allowed = [
        value.strip() for value in os.getenv("TASK_CREATE_USER_IDS", "").split(",")
    ]
    if not all(
        v.isascii() and v.isdecimal() and not v.startswith("0") for v in allowed
    ):
        return None
    if str(user_id) not in allowed:
        return None
    key = os.getenv("TASK_RECEIPT_SECRET", "")
    return (
        key.encode()
        if os.getenv("TASK_CREATE_V1") == "true" and len(key) >= 32
        else None
    )


@router.get("/capability")
def capability(owner: Owner, response: Response):
    response.headers["Cache-Control"] = "no-store"
    return {"taskCreateIdempotencyV1": bool(secret(owner.id))}


def existing(db, key, digest=None):
    receipt = db.get(TaskCreateReceipt, key)
    if receipt is None:
        return None
    if digest is not None and not hmac.compare_digest(digest, receipt.digest):
        raise HTTPException(409, "request parameters changed")
    task = db.get(Task, receipt.task_id) if receipt.task_id else None
    if not task or task.user_id != key[0]:
        return Result(taskId=None, status="deleted", replayed=True)
    return Result(taskId=task.id, status=task.status, replayed=True)


@router.get("")
def lookup(
    owner: Owner,
    db: DB,
    response: Response,
    x_task_request_id: Annotated[UUID4, Header()],
):
    response.headers["Cache-Control"] = "no-store"
    result = existing(db, (owner.id, x_task_request_id.hex))
    if not result:
        raise HTTPException(404, "not found", headers={"Cache-Control": "no-store"})
    return result


@router.post("", status_code=201)
def create(payload: Create, owner: Owner, db: DB, response: Response):
    response.headers["Cache-Control"] = "no-store"
    signing_key = secret(owner.id)
    if not signing_key:
        raise HTTPException(403, "creation disabled")
    key = (owner.id, payload.clientRequestId.hex)
    canonical = json.dumps(
        [*key, payload.title, payload.plannedMinutes], separators=(",", ":")
    )
    digest = hmac.new(signing_key, canonical.encode(), hashlib.sha256).hexdigest()
    now = time.time_ns() // 1_000_000
    receipt = TaskCreateReceipt(
        user_id=key[0], request_id=key[1], digest=digest, created_at=now
    )
    db.add(receipt)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        result = existing(db, key, digest)
        if result is None:
            raise
        response.status_code = 200
        return result
    task = Task(
        user_id=key[0],
        title=payload.title,
        planned_minutes=payload.plannedMinutes,
        created_at=now,
    )
    db.add(task)
    db.flush()
    task_id = receipt.task_id = task.id
    db.commit()
    return Result(taskId=task_id, status="todo", replayed=False)
