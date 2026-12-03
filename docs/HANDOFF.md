# 交接文档（HANDOFF）

> 用途：① 记录当前进度与下一步；② 新对话 / Codex 开工时的唯一入口。
> 规则：每完成一批工作，**在最上方追加一条**，控制在 15 行内；格式见 AGENTS.md「协作与交接协议」。
> 阅读方式：先读本文件顶部一条，再只打开「需要你重点看」列出的文件与行号，不要全量搜索仓库。

---

## 2026-12-02 F1 视觉资产交接（设计评审）

已核对品牌 v1.1、角色母版 v1.2、前爪设计板、表情 v1.3、manifest 和 JPG/HTML 预览。品牌历史与母版中“基础表情待交付”的记录已由 v1.3 更新。
P1–P8 对应 happy、expectant、playful、surprised、sleeping、aggrieved、angry、confused；仅 P2/P3 采用最后一轮。已验证八对 1254×1254 PNG/WebP 及 PNG 摘要。
水獭是初始学伴，拽猫为后续解锁。眉线可选，角色、服饰、前爪和符号沿用批准原图。24 款扩展草稿待单独验收。
接入关注 src/frontend/vite.config.js 的 publicDir、DashboardPage.tsx:75 和 StudyTipsPage.tsx:384。实际静态根为 frontend/public，子路径部署解析应用 base。
计划：先用正式 WebP 验证桌面和手机的学伴反馈，按需加载；压票/松爪等动作需独立对位验收。房间装扮、换装及解锁待排期。
当前仅更新交接；首页交互仍待评审，B1 进度见下条。验证：backend 下 pytest -q 33 passed；本条提交前未验证远端 CI。

---

## 2026-12-01 B1 第 5 项完成

改了什么：
1. 新增 `reminders`（GET/POST/PUT/DELETE）、`countdowns`（GET/POST/DELETE）、`preferences/summary`（GET/PUT）三组端点。
2. 新增三张表 `reminders`、`exam_countdowns`、`summary_preferences`；迁移 `c3d6e9f12a45`。

关键决策：
- `days`/`categories` 用 SQLAlchemy `JSON`（SQLite 与 MySQL 8 通用）；`summary_preferences` 以 `user_id` 为主键，每用户一行。
- 偏好 PUT 为整体替换；未设置时 GET 返回 `[]`，不自动建行。

需要你重点看（只给路径与行号）：
- `backend/app/main.py#L507-L617`（三组端点）
- `backend/app/models.py#L109-L143`（三张表）
- `backend/alembic/versions/c3d6e9f12a45_reminders_countdowns_preferences.py`
- `backend/tests/test_reminders.py`（6 个用例）

已知风险：`time` 仅存字符串 "HH:MM"，未做格式校验；需要严格校验时在 B2 前端接入阶段补。

验证结果：`pytest` 33 passed；迁移建表/回滚/再升级通过；CI 待跑

---

## 2026-12-01 B1 第 4 项完成

改了什么：
1. `POST /tasks/{id}/complete`：任务与学习事件同一次 commit 写入；事件带 `taskId/title/actualMinutes`，`clientId=task:{id}` 防重复。
2. `GET /stats`：去掉「已完成任务」叠加口径，只聚合未删除的学习事件。

关键决策：
- 任务完成事件的 `clientId` 由服务端确定性生成（`task:{task_id}`），复用唯一约束兜底并发重复完成。
- 不做历史回填：旧已完成任务没有事件，切换后其时长不再计入统计（当前无真实用户数据）。

需要你重点看（只给路径与行号）：
- `backend/app/main.py#L389-L421`（完成任务同事务写事件）
- `backend/app/main.py#L474-L504`（统计单一口径）
- `backend/tests/test_tasks.py`（6 个用例）

已知风险：若旧库已有「已完成任务」历史，统计会变小；如需保留可后补一次性回填脚本。

验证结果：`pytest` 27 passed；CI 待跑

---

## 2026-12-01 B1 第 1-3 项完成

改了什么：
1. 全部路由改挂 `APIRouter`，统一 `/api/v1`；旧 `/api/*` 兼容保留且不进入 OpenAPI。
2. `sessions` 增 `task_id/title/client_id/deleted_at/updated_at/created_at`；`unique(user_id, client_id)` 实现幂等；迁移 `a1c4e7f20b93`（旧数据回填 `created_at`，可回滚）。
3. `DELETE /sessions/{id}` 改软删除（重复删除幂等）；新增 `PUT /sessions/{id}/duration`，同步关联任务 `actual_minutes`。

关键决策：
- 数据库列名沿用 `timestamp`，对外同时返回 `occurredAt` 与旧 `timestamp`，避免前端过渡期断裂。

需要你重点看（只给路径与行号）：
- `backend/app/main.py#L172-L268`（事件创建/幂等/软删除/修正时长）
- `backend/app/main.py#L496-L499`（路由双挂载）
- `backend/alembic/versions/a1c4e7f20b93_sessions_v1_fields.py`（唯一约束与回填）
- `backend/tests/test_sessions.py`（11 个用例）

已知风险：
- 统计仍聚合已软删除事件与已完成任务（B1 第 4 项修复）。
- `GET /sessions` 的 `dateFrom/dateTo` 与分页仍未实现（第 4 项之后）。
- `complete_task` 尚未写事件（B1 第 4 项）。

验证结果：`pytest` 21 passed；迁移在旧库数据上升级/回滚均通过；CI 待跑。

---

## 2026-12-01 B0 完成

改了什么：
1. 后端 B0 工程基线：`DATABASE_URL`/`CORS_ORIGINS` 环境变量化、Alembic 初始迁移 `e7e77a8d05e2`（7 张表）、Dockerfile、pytest 10 个基线用例。
2. 契约三文档：`API_CONTRACT.md`（冻结）、`DEPLOY.md`、`IP_STRATEGY.md`；PR 模板与 CI 骨架。
3. 修复 CI：新增 `backend/pytest.ini`（`pythonpath = .`），纯 `pytest` 不再 ModuleNotFoundError。
4. 前端 B0（Codex，提交 `33bf391`）：`VITE_API_BASE` 可配置、`types.ts` 补齐 v1 类型、Mock 开关保留。

关键决策：
- 本地开发用 SQLite，**不装 MySQL**；生产只改 `DATABASE_URL` 一行。不使用 SQL Server（方言差异大）。
- 现有接口仍为 `/api/*`，B1 统一挂 `/api/v1` 且保留旧路径兼容。
- `sessions` 表即事件物理表（增量加列，不改表名），契约里的 `/sessions` 就是事件接口。

需要你重点看（只给路径与行号）：
- `backend/app/main.py#L160-L200`（session 创建与删除，B1 要改幂等与软删除的位置）
- `backend/alembic/versions/e7e77a8d05e2_initial_tables.py`（B1 增量迁移的基线）

已知风险：
- `app/main.py` import 时仍执行 `create_all`，并有 SQLite 专用 PRAGMA 兼容函数；B1 需移除，改为 Alembic 唯一建表路径。
- SQLite 与 MySQL 的 JSON、唯一索引（NULL 不参与唯一）差异，B1 加 `unique(user_id, client_id)` 时需验证。

验证结果：`pytest` 10 passed；CI `33bf391` 两个 job 全绿。

---

## 项目当前状态（2026-12-01）

| 项 | 状态 |
|---|---|
| 分支 | `feature/backend`（远端同步，最新 `33bf391`） |
| 网页端 | 已部署 Cloudflare Pages，生产仍为 Mock（`VITE_USE_MOCK=true`） |
| 后端 | 本地可运行，未部署；B1 第 1-5 项完成，第 6-7 项未开始 |
| 小程序 | 未开始 |
| 数据库 | 本地 SQLite；生产计划云托管 MySQL 8 |
| 备案 | 未提交。图标可用占位（换图标不触发变更备案），真正要定稿的是名称与类目 |
| 服务器 | 未购买。开发期禁止开通云托管；B5 才开，先按月，学生机为备选 |
| 形象资产 | 用户自行打磨中；第一版只需 6 张（主形象 1 + 空状态 1 + 四时机表情 4），其余进 ROADMAP §14 |

---

## 里程碑与批次映射

| 里程碑 | 包含批次 | 完成后的可交付 |
|---|---|---|
| M1 可用网页 | B1 + B2（前端接真实 API） | 真的能注册、记学习、看统计，数据不再存浏览器 |
| M2 差异化体验 | F1 书桌 + F2 返场券 | 「我的书桌」核心体验 |
| M3 小程序 | B3 + B4 | 双端数据互通 |
| M4 正式上线 | B5 + B6 + B7 | 真实用户可用，广告默认关闭 |

---

## B1 拆解（1-5 已完成，按顺序，每项都可本地验证）

1. ✅ 接口统一挂 `/api/v1`，旧 `/api/*` 保留兼容。
2. ✅ `sessions` 增加 `clientId`/`taskId`/`title`/`occurredAt`，实现幂等（`unique(user_id, client_id)`，重复提交返回原记录）。
3. ✅ 软删除（`deletedAt` 墓碑）+ `PUT /sessions/{id}/duration` 修正时长。
4. ✅ 完成任务与学习事件同事务写入；统计只读未删除事件。
5. ✅ 补 `reminders`、`countdowns`、`preferences/summary` 端点。
6. ⬜ 移除 `create_all` 与 PRAGMA 兼容函数，改为 Alembic 唯一建表路径。
7. ⬜ 每项配 pytest 用例，保持 CI 绿；完成后在本文档顶部追加交接记录。

---

## 人工待办（非 AI 执行）

1. 小程序注册 + 定稿名称与类目 → **提交备案**（周期最长，越早越好）。
2. GitHub 分支保护：`main` 要求 PR、禁止 force push。
3. 形象资产按 6 张最小集推进，超出部分延后。

---

## 新对话开场提示词（复制即用）

```text
你在 StudyFlow 仓库 c:\projects_code\study-tracker_18 继续工作。
先执行：
  git fetch origin
  git checkout feature/backend
  git pull origin feature/backend

然后按顺序读，不要跳读，也不要全量搜索仓库：
  1. AGENTS.md（协作与交接协议、硬性纪律）
  2. docs/HANDOFF.md 顶部最新一条（当前进度与下一步）
  3. docs/ROADMAP.md 中对应的批次小节
  4. docs/API_CONTRACT.md 中本次涉及的端点

工作方式：
- 只改你负责的目录（后端执行者：backend/ docs/；Codex：src/frontend/）。
- 每次提交前本地跑 pytest；完成后在 docs/HANDOFF.md 顶部追加一条交接记录。
- 审查别人代码时，只读交接记录 + 指定文件行号，只指出问题、不改写，同一会话内继续。
- 不接广告、不开通付费资源、不做「注销小程序」类操作、不预付年费。
- 遇到与文档冲突或不明确，先提问，不要自行假设。

本次要做的事：<在这里写具体批次，例如 B1 第 1-3 项>
```
