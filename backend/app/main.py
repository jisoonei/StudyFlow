"""StudyFlow FastAPI 应用（多用户版）。

- 注册/登录：PBKDF2 哈希 + JWT 令牌
- 所有数据接口按当前用户隔离（user_id 过滤）
- 旧单用户数据在首个用户注册时归到其名下
"""

import hashlib
import os
import secrets
from datetime import datetime, timedelta

from anyio import CapacityLimiter, to_thread
from anyio.lowlevel import RunVar
from fastapi.responses import Response
from pydantic import TypeAdapter
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import StaleDataError
from fastapi.responses import JSONResponse

from . import auth, dashboard, models, organizer, reads, reliable, schemas, task_requests, wechat
from .database import get_db
from . import push, chat

app = FastAPI(title="StudyFlow API")
app.include_router(task_requests.router)
app.include_router(organizer.router)
app.include_router(push.router)
app.include_router(chat.router)

# 所有业务路由挂在 router 上，下面统一挂 /api/v1（旧 /api 兼容保留）
router = APIRouter()


@app.exception_handler(StaleDataError)
async def concurrent_edit(request: Request, error: StaleDataError):
    return JSONResponse(status_code=409, content={"detail": "内容已变化，请刷新后重新编辑"})


def _cors_origins() -> list[str]:
    """CORS 白名单：CORS_ORIGINS 环境变量（逗号分隔）；未配置时开发模式放行所有来源。"""
    raw = os.environ.get("CORS_ORIGINS", "")
    return [origin.strip() for origin in raw.split(",") if origin.strip()] or ["*"]


app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins(),
    allow_methods=["*"],
    allow_headers=["*"],
)

def _now_ms() -> int:
    return int(datetime.now().timestamp() * 1000)


CurrentUser = models.User


# ---- 健康检查（公开） ----
@router.get("/health")
def health():
    return {"status": "ok"}


# ---- 注册 / 登录（公开） ----
def _claim_orphans(db: Session, user_id: int) -> None:
    """把旧单用户时代的数据（user_id 为空）归到该用户名下。"""
    for model in (
        models.Subject,
        models.StudySession,
        models.Task,
        models.Collection,
        models.Goal,
        models.Profile,
    ):
        db.query(model).filter(model.user_id.is_(None)).update(
            {model.user_id: user_id}
        )
    db.commit()


def _validate_registration(username: str, password: str) -> None:
    """注册规则（仅注册使用；登录保持旧行为，不套用这些限制）。

    用户名：trim 后 1~10 个 Unicode 码点（Python len 即码点数）。
    密码：8~16 个 Unicode 码点，至少一个 ASCII 字母和一个 ASCII 数字；
    允许特殊符号，不 trim、不截断。
    """
    if not (1 <= len(username) <= 10):
        raise HTTPException(status_code=400, detail="用户名需为 1~10 个字符")
    if not (8 <= len(password) <= 16):
        raise HTTPException(status_code=400, detail="密码长度需为 8~16 位")
    has_letter = any(("A" <= ch <= "Z") or ("a" <= ch <= "z") for ch in password)
    has_digit = any("0" <= ch <= "9" for ch in password)
    if not (has_letter and has_digit):
        raise HTTPException(status_code=400, detail="密码需同时包含字母和数字")


@router.post("/auth/register", response_model=schemas.AuthOut, status_code=201)
def register(payload: schemas.RegisterIn, db: Session = Depends(get_db)):
    username = payload.username.strip()
    _validate_registration(username, payload.password)
    if db.query(models.User).filter(models.User.username == username).first():
        raise HTTPException(status_code=409, detail="用户名已被占用")
    user = models.User(
        username=username,
        password_hash=auth.hash_password(payload.password),
        created_at=_now_ms(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    _claim_orphans(db, user.id)
    return {"token": auth.create_token(user.id), "username": user.username}


@router.post("/auth/login", response_model=schemas.AuthOut)
def login(payload: schemas.LoginIn, db: Session = Depends(get_db)):
    user = (
        db.query(models.User)
        .filter(models.User.username == payload.username.strip())
        .first()
    )
    if user is None or not auth.verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="用户名或密码错误")
    return {"token": auth.create_token(user.id), "username": user.username}


@router.get("/auth/me", response_model=schemas.MeOut)
def me(current_user: CurrentUser = Depends(auth.get_current_user)):
    return {"username": current_user.username}


# ---- 微信身份（F3-01；网页账号与数据完全兼容） ----
WECHAT_PROVIDER = "wechat"


def _find_identity(db: Session, openid: str) -> models.UserIdentity | None:
    return (
        db.query(models.UserIdentity)
        .filter(
            models.UserIdentity.provider == WECHAT_PROVIDER,
            models.UserIdentity.external_id == openid,
        )
        .first()
    )


def _generate_wechat_username(db: Session, openid: str) -> str:
    """生成 ≤10 字符、唯一的用户名：wx+6 位摘要，冲突时有界重试后回退随机。"""
    digest = hashlib.sha1(openid.encode()).hexdigest()
    base = f"wx{digest[:6]}"
    for suffix in range(20):
        candidate = base if suffix == 0 else f"{base[:8]}{suffix:02d}"
        if not db.query(models.User).filter(models.User.username == candidate).first():
            return candidate
    # 极少见：摘要前缀连续冲突，退回随机后缀
    return f"wx{secrets.token_hex(4)}"


@router.post("/auth/wechat/login", response_model=schemas.WechatAuthOut)
def wechat_login(
    request: Request,
    payload: schemas.WechatLoginIn | None = None,
    db: Session = Depends(get_db),
):
    """小程序登录：默认只用 code2Session；可信云托管模式下才接受 X-WX-OPENID。

    已有 openid 直接签发令牌；新 openid 建账号（随机不可登录口令）并返回 isNew=true。
    并发首次登录由 (provider, external_id) 唯一约束兜底，冲突时回读已存在身份。
    """
    openid = wechat.resolve_openid(request, payload.code if payload else None)
    identity = _find_identity(db, openid)
    if identity is not None:
        user = db.get(models.User, identity.user_id)
        if user is None:
            raise HTTPException(status_code=500, detail="身份指向的账号不存在")
        return {"token": auth.create_token(user.id), "username": user.username, "is_new": False}

    user = models.User(
        username=_generate_wechat_username(db, openid),
        # 随机口令：微信账号不用于密码登录，绑定动作只做身份关联
        password_hash=auth.hash_password(secrets.token_urlsafe(32)),
        created_at=_now_ms(),
    )
    db.add(user)
    try:
        db.flush()
        db.add(
            models.UserIdentity(
                user_id=user.id,
                provider=WECHAT_PROVIDER,
                external_id=openid,
                created_at=_now_ms(),
            )
        )
        db.commit()
    except IntegrityError:
        # 并发首登：另一请求已先建号，回读其身份（本事务已回滚）
        db.rollback()
        identity = _find_identity(db, openid)
        if identity is None:
            raise HTTPException(status_code=409, detail="登录冲突，请重试")
        existing_user = db.get(models.User, identity.user_id)
        if existing_user is None:
            raise HTTPException(status_code=409, detail="登录冲突，请重试")
        return {
            "token": auth.create_token(existing_user.id),
            "username": existing_user.username,
            "is_new": False,
        }

    db.refresh(user)
    return {"token": auth.create_token(user.id), "username": user.username, "is_new": True}


@router.post("/auth/bind", response_model=schemas.MeOut)
def bind_wechat(
    payload: schemas.BindIn,
    request: Request,
    db: Session = Depends(get_db),
    current_user: CurrentUser = Depends(auth.get_current_user),
):
    """把当前微信 openid 绑定到**当前登录账号**（不支持绑定到其他账号）。

    安全边界：
    - 只能由已登录账号发起，绑定目标固定为 current_user，防止越权绑定他人账号；
    - openid 已属于其他账号时返回 409，**不做自动改绑**，避免原账号及其学习数据失联；
    - 不移动任何学习数据，仅新增身份记录。
    """
    openid = wechat.resolve_openid(request, payload.code)

    existing = _find_identity(db, openid)
    if existing is not None:
        if existing.user_id == current_user.id:
            return {"username": current_user.username}  # 幂等
        raise HTTPException(
            status_code=409,
            detail="该微信已绑定其他账号，请联系管理员处理，系统不会自动改绑",
        )

    own = (
        db.query(models.UserIdentity)
        .filter(
            models.UserIdentity.user_id == current_user.id,
            models.UserIdentity.provider == WECHAT_PROVIDER,
        )
        .first()
    )
    if own is not None:
        raise HTTPException(status_code=409, detail="当前账号已绑定其他微信，系统不会自动改绑")

    db.add(
        models.UserIdentity(
            user_id=current_user.id,
            provider=WECHAT_PROVIDER,
            external_id=openid,
            created_at=_now_ms(),
        )
    )
    try:
        db.commit()
    except IntegrityError:
        # 并发绑定：唯一约束兜底，回读后给出明确结果
        db.rollback()
        raced = _find_identity(db, openid)
        if raced is not None and raced.user_id == current_user.id:
            return {"username": current_user.username}
        raise HTTPException(status_code=409, detail="该微信或账号已被绑定，请刷新后重试")
    return {"username": current_user.username}


# ---- 科目（旧接口，过渡期保留） ----
@router.get("/subjects", response_model=list[schemas.SubjectOut])
def list_subjects(db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    return (
        db.query(models.Subject)
        .filter(models.Subject.user_id == current_user.id)
        .order_by(models.Subject.id)
        .all()
    )


@router.post("/subjects", response_model=int, status_code=201)
def create_subject(payload: schemas.SubjectCreate, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    subject = models.Subject(
        user_id=current_user.id,
        name=payload.name,
        color=payload.color,
        daily_goal=payload.daily_goal,
    )
    db.add(subject)
    db.commit()
    db.refresh(subject)
    return subject.id


def owned_subject(db, uid, subject_id):
    subject = db.query(models.Subject).filter_by(id=subject_id, user_id=uid).with_for_update().first()
    if subject is None:
        raise HTTPException(status_code=404, detail="subject not found")
    return subject


@router.put("/subjects/{subject_id}", response_model=schemas.SubjectOut)
def edit_subject(subject_id: int, payload: schemas.SubjectEdit, db: Session = Depends(get_db),
                 current_user: CurrentUser = Depends(auth.get_current_user)):
    subject = owned_subject(db, current_user.id, subject_id)
    if len(payload.name) > 20 or len(payload.color) > 20:
        raise HTTPException(422, "名称或颜色过长")
    if payload.archived is not None:
        subject.archived = payload.archived
    subject.name, subject.color = payload.name, payload.color
    db.commit()
    db.refresh(subject)
    return subject


@router.delete("/subjects/{subject_id}", status_code=204)
def delete_subject(subject_id: int, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    uid = current_user.id
    subject = owned_subject(db, uid, subject_id)
    db.query(models.Task).filter_by(user_id=uid, subject_id=subject_id).update(
        {models.Task.subject_id: None, models.Task.version: secrets.token_hex(16)})
    db.query(models.StudySession).filter_by(user_id=uid, subject_id=subject_id).update(
        {models.StudySession.subject_id: None})
    db.delete(subject)
    db.commit()


# ---- 学习事件（sessions 为物理表名，唯一时长来源） ----
# Limit each full-list read independently, before checkout. A slow history
# download must not monopolize the pool or queue lightweight task reads.
_history_limit = RunVar("studyflow_history_limit")
_task_limit = RunVar("studyflow_task_limit")
_session_list = TypeAdapter(list[schemas.SessionOut])
_task_list = TypeAdapter(list[schemas.TaskOut])
_subject_tasks = TypeAdapter(list[schemas.SubjectTaskOut])
_versioned_tasks = TypeAdapter(list[schemas.ReliableTaskOut])


def _limiter(slot):
    limiter = slot.get(None)
    if limiter is None:
        limiter = CapacityLimiter(1)
        slot.set(limiter)
    return limiter


def _list_response(request, db, model, fields, predicates, stamp, adapter):
    with db:
        uid = auth.get_current_user(request, db).id
        rows = (
            db.query(*(getattr(model, key) for key in fields))
            .filter(model.user_id == uid, *predicates)
            .order_by(stamp.desc())
            .all()
        )
    # Validate and encode off the event loop and outside the transaction.
    items = adapter.validate_python([dict(zip(fields, row)) for row in rows])
    exclude = None
    if request.query_params.get("focus") != "1":
        if model is models.StudySession:
            exclude = {"__all__": {"collection_id", "collection_name_snapshot"}}
        if model is models.Task and not request.url.path.endswith("/reliable/tasks"):
            exclude = {"__all__": {"timer_mode"}}
    return Response(adapter.dump_json(items, by_alias=True, exclude=exclude), media_type="application/json")


@router.get("/sessions", response_model=list[schemas.SessionOut])
async def list_sessions(request: Request, db: Session = Depends(get_db)):
    event = models.StudySession
    fields = ("id", "collection_id", "collection_name_snapshot", "subject_id", "task_id", "title", "duration", "notes", "timestamp", "deleted_at")
    return await to_thread.run_sync(
        _list_response, request, db, event, fields, [event.deleted_at.is_(None)],
        event.timestamp, _session_list, limiter=_limiter(_history_limit),
    )


def collection_snapshot(db, uid, cid):
    if cid is None:
        return {}
    group = db.query(models.Collection).filter_by(id=cid, user_id=uid).first()
    if group is None:
        raise HTTPException(400, "collection not found")
    return dict(collection_id=cid, collection_name_snapshot=group.name)


def refresh_minutes(db, task):
    from sqlalchemy import func
    db.flush()
    task.actual_minutes = db.query(func.sum(models.StudySession.duration)).filter_by(
        user_id=task.user_id, task_id=task.id, deleted_at=None).scalar() or 0


def owned_task(db, uid, tid):
    task = db.query(models.Task).filter_by(id=tid, user_id=uid).with_for_update().first()
    if task is None:
        raise HTTPException(404, "task not found")
    return task


@router.post("/tasks/{task_id}/mark-done", response_model=schemas.TaskOut)
def mark_done(task_id: int, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    task = owned_task(db, current_user.id, task_id)
    if task.status != "done":
        task.status, task.completed_at = "done", _now_ms()
        refresh_minutes(db, task)
        db.commit()
    return task


@router.post("/tasks/{task_id}/restore", response_model=schemas.TaskOut)
def restore_task(task_id: int, completedAt: int, db: Session = Depends(get_db),
                 current_user: CurrentUser = Depends(auth.get_current_user)):
    task = owned_task(db, current_user.id, task_id)
    if task.status == "done":
        if (task.completed_at or 0) != completedAt:
            raise HTTPException(409, "archive changed")
        task.status, task.completed_at = "todo", None
        db.commit()
    return task


@router.post("/tasks/{task_id}/sessions", response_model=int, status_code=201)
def record_round(task_id: int, payload: schemas.SessionCreate, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    if not payload.client_id or len(payload.client_id)>64 or payload.duration < 1:
        raise HTTPException(422, "invalid round")
    uid = current_user.id
    previous = db.query(models.StudySession).filter_by(user_id=uid, client_id=payload.client_id).first()
    if previous:
        if previous.task_id != task_id or previous.duration != payload.duration:
            raise HTTPException(409, "round conflict")
        return previous.id
    task = owned_task(db, uid, task_id)
    if task.status != "todo":
        raise HTTPException(409, "任务已完成")
    return create_session(payload.model_copy(update=dict(task_id=task_id, title=task.title,
                          subject_id=task.subject_id, collection_id=task.collection_id)), db, current_user)


@router.post("/sessions", response_model=int, status_code=201)
def create_session(payload: schemas.SessionCreate, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    if payload.subject_id is not None:
        subject = db.get(models.Subject, payload.subject_id)
        if subject is None or subject.user_id != current_user.id:
            raise HTTPException(status_code=400, detail="subject not found")
    if payload.task_id is not None:
        task = db.get(models.Task, payload.task_id)
        if task is None or task.user_id != current_user.id:
            raise HTTPException(status_code=400, detail="task not found")

    # 幂等：同一用户下同一 clientId 只记一条，重复提交返回原记录 id
    if payload.client_id:
        existing = (
            db.query(models.StudySession)
            .filter(models.StudySession.user_id == current_user.id)
            .filter(models.StudySession.client_id == payload.client_id)
            .first()
        )
        if existing is not None:
            return existing.id

    now = _now_ms()
    session = models.StudySession(
        **collection_snapshot(db, current_user.id, task.collection_id if payload.task_id is not None else payload.collection_id),
        user_id=current_user.id,
        subject_id=payload.subject_id,
        task_id=payload.task_id,
        title=payload.title,
        duration=payload.duration,
        notes=payload.notes,
        client_id=payload.client_id,
        timestamp=payload.occurred_at or now,
        created_at=now,
    )
    db.add(session)
    try:
        if payload.task_id is not None:
            refresh_minutes(db, task)
        db.commit()
    except IntegrityError:
        # 并发重复提交时由唯一约束兜底，回滚后返回已存在记录
        db.rollback()
        if payload.client_id:
            existing = (
                db.query(models.StudySession)
                .filter(models.StudySession.user_id == current_user.id)
                .filter(models.StudySession.client_id == payload.client_id)
                .first()
            )
            if existing is not None:
                return existing.id
        raise HTTPException(status_code=409, detail="session conflict")
    db.refresh(session)
    return session.id


@router.delete("/sessions/{session_id}", status_code=204)
def delete_session(session_id: int, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    """软删除：置 deleted_at 墓碑，历史与统计默认过滤，不做物理删除。"""
    session = db.get(models.StudySession, session_id)
    if session is None or session.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="session not found")
    if session.deleted_at is None:
        session.deleted_at = _now_ms()
        if session.task_id is not None:
            task = db.get(models.Task, session.task_id)
            if task and task.user_id == current_user.id:
                refresh_minutes(db, task)
        db.commit()


@router.put("/sessions/{session_id}/duration", response_model=schemas.SessionOut)
def update_session_duration(
    session_id: int,
    payload: schemas.SessionDurationUpdate,
    db: Session = Depends(get_db),
    current_user: CurrentUser = Depends(auth.get_current_user),
):
    """修正事件时长；若来自任务，同步任务 actual_minutes（契约 §13.2）。"""
    session = db.get(models.StudySession, session_id)
    if session is None or session.user_id != current_user.id or session.deleted_at is not None:
        raise HTTPException(status_code=404, detail="session not found")
    session.duration = payload.duration
    session.updated_at = _now_ms()
    if session.task_id is not None:
        task = db.get(models.Task, session.task_id)
        if task is not None and task.user_id == current_user.id:
            refresh_minutes(db, task)
    db.commit()
    db.refresh(session)
    return session


# ---- 待办集合 ----
@router.get("/collections", response_model=list[schemas.CollectionOut])
def list_collections(db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    return (
        db.query(models.Collection)
        .filter(models.Collection.user_id == current_user.id)
        .order_by(models.Collection.created_at)
        .all()
    )


@router.post("/collections", response_model=int, status_code=201)
def create_collection(payload: schemas.CollectionCreate, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    collection = models.Collection(
        user_id=current_user.id,
        name=payload.name,
        created_at=_now_ms(),
    )
    db.add(collection)
    db.commit()
    db.refresh(collection)
    return collection.id


@router.put("/collections/{collection_id}", response_model=schemas.CollectionOut)
def rename_collection(
    collection_id: int,
    payload: schemas.CollectionRename,
    db: Session = Depends(get_db),
    current_user: CurrentUser = Depends(auth.get_current_user),
):
    collection = db.get(models.Collection, collection_id)
    if collection is None or collection.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="collection not found")
    collection.name = payload.name
    db.commit()
    db.refresh(collection)
    return collection


@router.delete("/collections/{collection_id}", status_code=204)
def delete_collection(collection_id: int, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    collection = db.get(models.Collection, collection_id)
    if collection is None or collection.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="collection not found")
    # 集合删除后，其中的任务自动变为「未分组」
    db.query(models.Task).filter(models.Task.user_id == current_user.id, models.Task.collection_id == collection_id).update(
        {models.Task.collection_id: None, models.Task.version: secrets.token_hex(16)}
    )
    db.delete(collection)
    db.commit()


# ---- 学习计划任务 ----
@router.get("/reliable/tasks", response_model=list[schemas.ReliableTaskOut])
@router.get("/tasks", response_model=list[schemas.TaskOut])
async def list_tasks(
    request: Request,
    status: str | None = None,
    collection_id: int | None = None,
    includeSubject: bool = False,
    db: Session = Depends(get_db),
):
    task = models.Task
    fields = ("id", "timer_mode", "title", "description", "planned_minutes", "actual_minutes",
              "status", "collection_id", "created_at", "completed_at")
    versioned = request.url.path.endswith("/reliable/tasks")
    if includeSubject or versioned:
        fields += ("subject_id",)
    if versioned:
        fields += ("version",)
    predicates = []
    if status is not None:
        predicates.append(task.status == status)
    if collection_id is not None:
        predicates.append(task.collection_id == collection_id)
    return await to_thread.run_sync(
        _list_response, request, db, task, fields, predicates, task.created_at,
        _versioned_tasks if versioned else (_subject_tasks if includeSubject else _task_list), limiter=_limiter(_task_limit),
    )


@router.post("/tasks", response_model=int, status_code=201)
def create_task(payload: schemas.TaskCreate, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    receipt = None
    if isinstance(payload, schemas.ReliableTaskCreate):
        receipt = reliable.reserve(db, current_user.id, "task", payload)
        if receipt.target is not None:
            return receipt.target
    # 任务时长不限制下限，由用户自行设定
    if payload.collection_id is not None:
        collection = db.get(models.Collection, payload.collection_id)
        if collection is None or collection.user_id != current_user.id:
            raise HTTPException(status_code=400, detail="collection not found")
    if payload.subject_id is not None:
        owned_subject(db, current_user.id, payload.subject_id)
    task = models.Task(
        subject_id=payload.subject_id,
        user_id=current_user.id,
        title=payload.title,
        description=payload.description,
        timer_mode=payload.timer_mode,
        planned_minutes=payload.planned_minutes,
        collection_id=payload.collection_id,
        created_at=_now_ms(),
    )
    db.add(task)
    db.flush()
    target = task.id
    if receipt is not None:
        receipt.target = target
    db.commit()
    return target


@router.post("/reliable/tasks", response_model=int, status_code=201)
def reliable_create_task(payload: schemas.ReliableTaskCreate, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    return create_task(payload, db, current_user)


@router.put("/tasks/{task_id}", response_model=schemas.TaskOut)
def update_task(task_id: int, payload: schemas.TaskUpdate, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    task = db.get(models.Task, task_id)
    if task is None or task.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="task not found")
    if task.status == "done":
        raise HTTPException(status_code=400, detail="已完成的任务不能修改")
    data = reliable.checked_patch(payload, task)
    if data.get("subject_id") is not None:
        owned_subject(db, current_user.id, data["subject_id"])
    if data.get("collection_id") is not None:
        collection = db.get(models.Collection, data["collection_id"])
        if collection is None or collection.user_id != current_user.id:
            raise HTTPException(status_code=400, detail="collection not found")
    for key, value in data.items():
        setattr(task, key, value)
    db.commit()
    db.refresh(task)
    return task


@router.put("/reliable/tasks/{task_id}", response_model=schemas.ReliableTaskOut)
def reliable_update_task(task_id: int, payload: schemas.ReliableTaskUpdate, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    return update_task(task_id, payload, db, current_user)


@router.delete("/tasks/{task_id}", status_code=204)
def delete_task(task_id: int, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    task = db.get(models.Task, task_id)
    if task is None or task.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="task not found")
    reliable.retire(db, current_user.id, ("task", "complete"), task_id)
    db.query(models.TaskCreateReceipt).filter_by(user_id=current_user.id, task_id=task_id).update({"task_id": None})
    db.delete(task)
    db.commit()


@router.post("/tasks/{task_id}/complete", response_model=schemas.SubjectTaskOut)
def complete_task(task_id: int, payload: schemas.TaskComplete, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    """结束任务：更新任务并在同一事务写入一条学习事件（唯一时长来源）。"""
    receipt = None
    if isinstance(payload, schemas.ReliableTaskComplete):
        receipt = reliable.reserve(db, current_user.id, "complete", payload, task_id)
    task = db.get(models.Task, task_id)
    if task is None or task.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="task not found")
    if receipt is not None and receipt.target is not None:
        return task
    if task.status == "done":
        raise HTTPException(status_code=400, detail="任务已完成")

    now = _now_ms()
    actual_minutes = max(1, round(payload.actual_seconds / 60))
    task.status = "done"
    task.actual_minutes = (task.actual_minutes or 0) + actual_minutes
    task.completed_at = now
    # 与任务同一次 commit 写入事件；client_id 用任务号，重复完成由唯一约束兜底
    db.add(
        models.StudySession(
            user_id=current_user.id,
            **collection_snapshot(db, current_user.id, task.collection_id),
            task_id=task.id,
            subject_id=task.subject_id,
            title=task.title,
            duration=actual_minutes,
            client_id=f"task:{task.id}",
            timestamp=now,
            created_at=now,
        )
    )
    if receipt is not None:
        receipt.target = task.id
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="任务已完成")
    db.refresh(task)
    return task


@router.post("/reliable/tasks/{task_id}/complete", response_model=schemas.ReliableTaskOut)
def reliable_complete_task(task_id: int, payload: schemas.ReliableTaskComplete, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    return complete_task(task_id, payload, db, current_user)


# ---- 目标 ----
@router.get("/goal", response_model=schemas.GoalOut | None)
def get_goal(request: Request, db: Session = Depends(get_db)):
    with db:
        uid = auth.get_current_user(request, db).id
        return db.query(models.Goal).filter(models.Goal.user_id == uid).first()


@router.put("/goal", response_model=schemas.GoalOut)
def set_goal(payload: schemas.GoalSet, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    goal = db.query(models.Goal).filter(models.Goal.user_id == current_user.id).first()
    if goal is None:
        goal = models.Goal(user_id=current_user.id, daily_minutes=payload.daily_minutes)
        db.add(goal)
    else:
        goal.daily_minutes = payload.daily_minutes
    db.commit()
    db.refresh(goal)
    return goal


# ---- 用户资料 ----
@router.get("/profile", response_model=schemas.ProfileOut | None)
def get_profile(request: Request, db: Session = Depends(get_db)):
    with db:
        uid = auth.get_current_user(request, db).id
        return db.query(models.Profile).filter(models.Profile.user_id == uid).first()


@router.put("/profile", response_model=schemas.ProfileOut)
def set_profile(payload: schemas.ProfileSet, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    profile = db.query(models.Profile).filter(models.Profile.user_id == current_user.id).first()
    data = payload.model_dump(exclude_unset=True)
    if profile is None:
        profile = models.Profile(
            user_id=current_user.id,
            name=data.get("name") or current_user.username,
            signature=data.get("signature"),
            avatar=data.get("avatar"),
        )
        db.add(profile)
    else:
        for key, value in data.items():
            setattr(profile, key, value)
    db.commit()
    db.refresh(profile)
    return profile


# ---- 统计 ----
@router.get("/dashboard/summary", response_model=schemas.DashboardSummary)
async def dashboard_read(request: Request, db: Session = Depends(get_db)):
    return await dashboard.run_summary(dashboard_summary, request, db)


def dashboard_summary(request: Request, db: Session):
    # Keep checkout, authenticated read and release in one worker invocation.
    # No ORM object escapes into response serialization.
    try:
        user = auth.get_current_user(request, db)
        return dashboard.summary(db, user.id, _now_ms())
    finally:
        db.close()



def _day_key(timestamp_ms: int) -> str:
    return datetime.fromtimestamp(timestamp_ms / 1000).strftime("%Y-%m-%d")


@router.get("/stats", response_model=schemas.StatsOut)
def get_stats(db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    now = datetime.now()
    start_of_today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    today_ms = int(start_of_today.timestamp() * 1000)
    day_ms = 24 * 60 * 60 * 1000

    # 单一事实源：只聚合未删除的学习事件（完成任务时已写入事件，不再叠加任务表）
    events: list[tuple[int, int]] = [
        (s.timestamp, s.duration)
        for s in db.query(models.StudySession)
        .filter(models.StudySession.user_id == current_user.id)
        .filter(models.StudySession.deleted_at.is_(None))
        .all()
    ]

    total_today = sum(m for ts, m in events if ts >= today_ms)
    total_week = sum(m for ts, m in events if ts >= today_ms - 6 * day_ms)

    study_days = {_day_key(ts) for ts, _ in events}
    streak = 0
    cursor = now.date()
    while cursor.strftime("%Y-%m-%d") in study_days:
        streak += 1
        cursor -= timedelta(days=1)

    return {
        "streak": streak,
        "total_today": total_today,
        "total_week": total_week,
    }


# ---- 提醒 ----
@router.get("/reliable/reminders", response_model=list[schemas.ReliableReminderOut])
@router.get("/reminders", response_model=list[schemas.ReminderOut])
def list_reminders(db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    return (
        db.query(models.Reminder)
        .filter(models.Reminder.user_id == current_user.id)
        .order_by(models.Reminder.id)
        .all()
    )


@router.post("/reminders", response_model=int, status_code=201)
def create_reminder(payload: schemas.ReminderCreate, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    receipt = None
    if isinstance(payload, schemas.ReliableReminderCreate):
        receipt = reliable.reserve(db, current_user.id, "reminder", payload)
        if receipt.target is not None:
            return receipt.target
    reminder = models.Reminder(
        user_id=current_user.id,
        title=payload.title,
        time=payload.time,
        days=payload.days,
        message=payload.message,
        enabled=payload.enabled,
    )
    db.add(reminder)
    db.flush()
    target = reminder.id
    if receipt is not None:
        receipt.target = target
    db.commit()
    return target


@router.post("/reliable/reminders", response_model=int, status_code=201)
def reliable_create_reminder(payload: schemas.ReliableReminderCreate, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    return create_reminder(payload, db, current_user)


@router.put("/reminders/{reminder_id}", response_model=schemas.ReminderOut)
def update_reminder(
    reminder_id: int,
    payload: schemas.ReminderUpdate,
    db: Session = Depends(get_db),
    current_user: CurrentUser = Depends(auth.get_current_user),
):
    reminder = db.get(models.Reminder, reminder_id)
    if reminder is None or reminder.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="reminder not found")
    for key, value in reliable.checked_patch(payload, reminder).items():
        setattr(reminder, key, value)
    db.commit()
    db.refresh(reminder)
    return reminder


@router.put("/reliable/reminders/{reminder_id}", response_model=schemas.ReliableReminderOut)
def reliable_update_reminder(
    reminder_id: int,
    payload: schemas.ReliableReminderUpdate,
    db: Session = Depends(get_db),
    current_user: CurrentUser = Depends(auth.get_current_user),
):
    return update_reminder(reminder_id, payload, db, current_user)


@router.delete("/reminders/{reminder_id}", status_code=204)
def delete_reminder(reminder_id: int, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    reminder = db.get(models.Reminder, reminder_id)
    if reminder is None or reminder.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="reminder not found")
    reliable.retire(db, current_user.id, ("reminder",), reminder_id)
    db.delete(reminder)
    db.commit()


# ---- 考试倒计时 ----
@router.get("/countdowns", response_model=list[schemas.CountdownOut])
def list_countdowns(db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    return (
        db.query(models.ExamCountdown)
        .filter(models.ExamCountdown.user_id == current_user.id)
        .order_by(models.ExamCountdown.date)
        .all()
    )


@router.post("/countdowns", response_model=int, status_code=201)
def create_countdown(payload: schemas.CountdownCreate, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    countdown = models.ExamCountdown(
        user_id=current_user.id,
        name=payload.name,
        date=payload.date,
    )
    db.add(countdown)
    db.commit()
    db.refresh(countdown)
    return countdown.id


@router.delete("/countdowns/{countdown_id}", status_code=204)
def delete_countdown(countdown_id: int, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    countdown = db.get(models.ExamCountdown, countdown_id)
    if countdown is None or countdown.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="countdown not found")
    db.delete(countdown)
    db.commit()


# ---- 历史分类展示偏好 ----
@router.get("/preferences/summary", response_model=schemas.PreferenceSummary)
def get_summary_preference(db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    pref = (
        db.query(models.SummaryPreference)
        .filter(models.SummaryPreference.user_id == current_user.id)
        .first()
    )
    return {"categories": pref.categories if pref is not None else []}


@router.put("/preferences/summary", response_model=schemas.PreferenceSummary)
def set_summary_preference(payload: schemas.PreferenceSummary, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    pref = (
        db.query(models.SummaryPreference)
        .filter(models.SummaryPreference.user_id == current_user.id)
        .first()
    )
    if pref is None:
        pref = models.SummaryPreference(user_id=current_user.id, categories=payload.categories)
        db.add(pref)
    else:
        pref.categories = payload.categories
    db.commit()
    return {"categories": pref.categories}


# ---- 路由挂载 ----
# 契约路径统一 /api/v1；旧 /api/* 为过渡期兼容，保留但不进入 OpenAPI 文档
router.include_router(reads.router)
app.include_router(router, prefix="/api/v1")
app.include_router(router, prefix="/api", include_in_schema=False)
