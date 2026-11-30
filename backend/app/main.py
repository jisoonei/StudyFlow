"""StudyFlow FastAPI 应用（多用户版）。

- 注册/登录：PBKDF2 哈希 + JWT 令牌
- 所有数据接口按当前用户隔离（user_id 过滤）
- 旧单用户数据在首个用户注册时归到其名下
"""

import os
from datetime import datetime, timedelta

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from . import auth, models, schemas
from .database import Base, engine, get_db

app = FastAPI(title="StudyFlow API")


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

# 启动时建表（SQLite 起步，无迁移工具）
Base.metadata.create_all(bind=engine)


def _migrate_add_user_id():
    """旧库没有 user_id 列时补上（SQLite 不支持改列，只能加列）。"""
    with engine.begin() as conn:
        for table in ("subjects", "sessions", "tasks", "collections", "goal", "profile"):
            cols = [row[1] for row in conn.exec_driver_sql(f"PRAGMA table_info({table})")]
            if "user_id" not in cols:
                conn.exec_driver_sql(f"ALTER TABLE {table} ADD COLUMN user_id INTEGER")


_migrate_add_user_id()


def _migrate_add_profile_fields():
    """旧库 profile 缺 signature/avatar 列时补上。"""
    with engine.begin() as conn:
        cols = [row[1] for row in conn.exec_driver_sql("PRAGMA table_info(profile)")]
        for col in ("signature", "avatar"):
            if col not in cols:
                conn.exec_driver_sql(f"ALTER TABLE profile ADD COLUMN {col} TEXT")


_migrate_add_profile_fields()


def _now_ms() -> int:
    return int(datetime.now().timestamp() * 1000)


CurrentUser = models.User


# ---- 健康检查（公开） ----
@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/v1/health")
def health_v1():
    """契约 v1 健康检查（ROADMAP §5）；/api/health 为过渡期兼容保留。"""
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


def _validate_credentials(username: str, password: str) -> None:
    if not (2 <= len(username) <= 20):
        raise HTTPException(status_code=400, detail="用户名需要 2~20 个字符")
    if len(password) < 6:
        raise HTTPException(status_code=400, detail="密码至少 6 位")


@app.post("/api/auth/register", response_model=schemas.AuthOut, status_code=201)
def register(payload: schemas.RegisterIn, db: Session = Depends(get_db)):
    username = payload.username.strip()
    _validate_credentials(username, payload.password)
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


@app.post("/api/auth/login", response_model=schemas.AuthOut)
def login(payload: schemas.LoginIn, db: Session = Depends(get_db)):
    user = (
        db.query(models.User)
        .filter(models.User.username == payload.username.strip())
        .first()
    )
    if user is None or not auth.verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="用户名或密码错误")
    return {"token": auth.create_token(user.id), "username": user.username}


@app.get("/api/auth/me", response_model=schemas.MeOut)
def me(current_user: CurrentUser = Depends(auth.get_current_user)):
    return {"username": current_user.username}


# ---- 科目（旧接口，过渡期保留） ----
@app.get("/api/subjects", response_model=list[schemas.SubjectOut])
def list_subjects(db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    return (
        db.query(models.Subject)
        .filter(models.Subject.user_id == current_user.id)
        .order_by(models.Subject.id)
        .all()
    )


@app.post("/api/subjects", response_model=int, status_code=201)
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


@app.delete("/api/subjects/{subject_id}", status_code=204)
def delete_subject(subject_id: int, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    subject = db.get(models.Subject, subject_id)
    if subject is None or subject.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="subject not found")
    db.delete(subject)
    db.commit()


# ---- 学习记录 ----
@app.get("/api/sessions", response_model=list[schemas.SessionOut])
def list_sessions(db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    return (
        db.query(models.StudySession)
        .filter(models.StudySession.user_id == current_user.id)
        .order_by(models.StudySession.timestamp.desc())
        .all()
    )


@app.post("/api/sessions", response_model=int, status_code=201)
def create_session(payload: schemas.SessionCreate, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    # subject_id 为空 = 专注记录（不绑科目）
    if payload.subject_id is not None:
        subject = db.get(models.Subject, payload.subject_id)
        if subject is None or subject.user_id != current_user.id:
            raise HTTPException(status_code=400, detail="subject not found")
    session = models.StudySession(
        user_id=current_user.id,
        subject_id=payload.subject_id,
        duration=payload.duration,
        notes=payload.notes,
        timestamp=_now_ms(),
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session.id


@app.delete("/api/sessions/{session_id}", status_code=204)
def delete_session(session_id: int, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    session = db.get(models.StudySession, session_id)
    if session is None or session.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="session not found")
    db.delete(session)
    db.commit()


# ---- 待办集合 ----
@app.get("/api/collections", response_model=list[schemas.CollectionOut])
def list_collections(db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    return (
        db.query(models.Collection)
        .filter(models.Collection.user_id == current_user.id)
        .order_by(models.Collection.created_at)
        .all()
    )


@app.post("/api/collections", response_model=int, status_code=201)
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


@app.put("/api/collections/{collection_id}", response_model=schemas.CollectionOut)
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


@app.delete("/api/collections/{collection_id}", status_code=204)
def delete_collection(collection_id: int, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    collection = db.get(models.Collection, collection_id)
    if collection is None or collection.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="collection not found")
    # 集合删除后，其中的任务自动变为「未分组」
    db.query(models.Task).filter(models.Task.collection_id == collection_id).update(
        {models.Task.collection_id: None}
    )
    db.delete(collection)
    db.commit()


# ---- 学习计划任务 ----
@app.get("/api/tasks", response_model=list[schemas.TaskOut])
def list_tasks(
    status: str | None = None,
    collection_id: int | None = None,
    db: Session = Depends(get_db),
    current_user: CurrentUser = Depends(auth.get_current_user),
):
    query = db.query(models.Task).filter(models.Task.user_id == current_user.id)
    if status is not None:
        query = query.filter(models.Task.status == status)
    if collection_id is not None:
        query = query.filter(models.Task.collection_id == collection_id)
    return query.order_by(models.Task.created_at.desc()).all()


@app.post("/api/tasks", response_model=int, status_code=201)
def create_task(payload: schemas.TaskCreate, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    # 任务时长不限制下限，由用户自行设定
    if payload.collection_id is not None:
        collection = db.get(models.Collection, payload.collection_id)
        if collection is None or collection.user_id != current_user.id:
            raise HTTPException(status_code=400, detail="collection not found")
    task = models.Task(
        user_id=current_user.id,
        title=payload.title,
        description=payload.description,
        planned_minutes=payload.planned_minutes,
        collection_id=payload.collection_id,
        created_at=_now_ms(),
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task.id


@app.put("/api/tasks/{task_id}", response_model=schemas.TaskOut)
def update_task(task_id: int, payload: schemas.TaskUpdate, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    task = db.get(models.Task, task_id)
    if task is None or task.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="task not found")
    if task.status == "done":
        raise HTTPException(status_code=400, detail="已完成的任务不能修改")
    data = payload.model_dump(exclude_unset=True)
    if data.get("collection_id") is not None:
        collection = db.get(models.Collection, data["collection_id"])
        if collection is None or collection.user_id != current_user.id:
            raise HTTPException(status_code=400, detail="collection not found")
    for key, value in data.items():
        setattr(task, key, value)
    db.commit()
    db.refresh(task)
    return task


@app.delete("/api/tasks/{task_id}", status_code=204)
def delete_task(task_id: int, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    task = db.get(models.Task, task_id)
    if task is None or task.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="task not found")
    db.delete(task)
    db.commit()


@app.post("/api/tasks/{task_id}/complete", response_model=schemas.TaskOut)
def complete_task(task_id: int, payload: schemas.TaskComplete, db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    """结束任务：待办完成的全部记录，不满 1 分钟按 1 分钟计。"""
    task = db.get(models.Task, task_id)
    if task is None or task.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="task not found")
    if task.status == "done":
        raise HTTPException(status_code=400, detail="任务已完成")
    task.status = "done"
    task.actual_minutes = max(1, round(payload.actual_seconds / 60))
    task.completed_at = _now_ms()
    db.commit()
    db.refresh(task)
    return task


# ---- 目标 ----
@app.get("/api/goal", response_model=schemas.GoalOut | None)
def get_goal(db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    return db.query(models.Goal).filter(models.Goal.user_id == current_user.id).first()


@app.put("/api/goal", response_model=schemas.GoalOut)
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
@app.get("/api/profile", response_model=schemas.ProfileOut | None)
def get_profile(db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    return db.query(models.Profile).filter(models.Profile.user_id == current_user.id).first()


@app.put("/api/profile", response_model=schemas.ProfileOut)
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
def _day_key(timestamp_ms: int) -> str:
    return datetime.fromtimestamp(timestamp_ms / 1000).strftime("%Y-%m-%d")


@app.get("/api/stats", response_model=schemas.StatsOut)
def get_stats(db: Session = Depends(get_db), current_user: CurrentUser = Depends(auth.get_current_user)):
    now = datetime.now()
    start_of_today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    today_ms = int(start_of_today.timestamp() * 1000)
    day_ms = 24 * 60 * 60 * 1000

    # 学习事件 = 旧学习记录(sessions) + 已完成任务(tasks)，统计口径统一
    events: list[tuple[int, int]] = [
        (s.timestamp, s.duration)
        for s in db.query(models.StudySession)
        .filter(models.StudySession.user_id == current_user.id)
        .all()
    ]
    done_tasks = (
        db.query(models.Task)
        .filter(models.Task.user_id == current_user.id)
        .filter(models.Task.status == "done")
        .filter(models.Task.completed_at.isnot(None))
        .filter(models.Task.actual_minutes.isnot(None))
        .all()
    )
    events += [(t.completed_at, t.actual_minutes) for t in done_tasks]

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
