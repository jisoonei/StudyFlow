# StudyFlow 双端上线与知识产权路线图

- 版本：v1.0（待执行）
- 状态：已确认四项架构决策，进入实施
- 适用范围：网页端、微信小程序、FastAPI 后端、微信云托管、知识产权准备
- 仓库分支：`feature/backend`

---

## 0. 决策记录（ADR）

| 编号 | 决策 | 结论 | 理由 |
|---|---|---|---|
| ADR-001 | 生产数据库 | 微信云托管 MySQL 8 | 与云托管同环境，少一套运维；SQLAlchemy 可平移 |
| ADR-002 | 网页静态托管 | 继续 Cloudflare Pages | 长期免费 CDN，国内可访问；与后端/小程序同步无关 |
| ADR-003 | 账号体系 | 网页账号与微信 openid 先各自可用，后续绑定到同一 user | 降低首版复杂度，避免强制绑定导致登录失败 |
| ADR-004 | 广告节奏 | 上线即预留广告位，但不展示 | 避免二次改版；待 UV 达标后再开启 |
| ADR-005 | 知识产权 | 软著可后补；专利必须在上线/公开前申请 | 公开 GitHub 或上线即公开，普通公开不在新颖性宽限期内 |

**硬约束**

1. 网页端与小程序端必须读写同一套 API、同一个数据库，数据实时互通。
2. 不删除、不降级网页端现有功能；接口字段只增不改。
3. 任何可专利的技术方案，在提交专利申请前不得推送到公开仓库或对外演示。
4. 全部改动通过分支 + PR 入库；`main` 保持可构建、可部署。

---

## 1. 目标架构

```
网页 (Cloudflare Pages，静态)
        │  HTTPS + CORS
        ├──────────────► 微信云托管（FastAPI 容器，唯一后端）
        │                        │
小程序 (Taro) ── HTTPS ──────────┤
        │                        ▼
        └── 微信登录 openid   MySQL 8（云托管）
                                 │
                          对象存储（头像，后期）
```

- 唯一数据源：`study_events`（学习事件表）。网页与小程序都只读写它。
- 身份：`users` + `user_identities(provider, external_id)`；网页密码登录、小程序 openid 登录最终指向同一 `user_id`。
- API 风格：REST + JSON，毫秒时间戳，Bearer Token，无 Cookie。
- 环境：本地 SQLite/MySQL → 云托管 MySQL；配置全部走环境变量。

---

## 2. 分支与协作规则

| 项 | 规则 |
|---|---|
| 分支 | `feature/backend`（后端/文档）、`feature/miniapp`（小程序）；禁止直接推 `main` |
| PR | 一个批次一个 PR；CI 通过 + 自测通过才合并 |
| 目录归属 | 后端 `backend/`、文档 `docs/` 由本路线图执行者维护；前端页面由 Codex 维护 |
| 同步 | 推送前 `git pull --rebase origin main`；冲突优先保留双方语义 |
| 提交信息 | `feat|fix|docs|chore|test(scope): 描述` |
| 单一事实来源 | 接口契约以 `docs/API_CONTRACT.md` 为准，前端 `types.ts` 与其对齐 |

---

## 3. 数据模型（生产库 MySQL 8）

| 表 | 关键字段 | 说明 |
|---|---|---|
| users | id, username, password_hash, status, created_at | 账号主体 |
| user_identities | id, user_id, provider, external_id, unique(provider, external_id) | provider: password/wechat |
| profiles | user_id(PK), name, signature, avatar_url, updated_at | 头像存 URL，不存二进制 |
| subjects | id, user_id, name, color, daily_goal | 旧接口保留 |
| goal | user_id(PK), daily_minutes | 旧接口保留 |
| collections | id, user_id, name, created_at | 任务集合 |
| tasks | id, user_id, title, description, planned_minutes, actual_minutes, status, collection_id, created_at, completed_at | 待办/完成 |
| study_events | id, user_id, subject_id, task_id, title, duration, notes, occurred_at, client_id, created_at | 唯一时长来源；`unique(user_id, client_id)` 幂等 |
| reminders | id, user_id, title, time, days(JSON), message, enabled | 跨端提醒定义 |
| exam_countdowns | id, user_id, name, date | 考试倒计时 |
| summary_preferences | user_id(PK), categories(JSON) | 历史分类展示偏好 |
| tutor_conversations / tutor_messages | 后期 | 学习搭子会话与消息 |

**迁移要求**

- 从第一天使用 Alembic，禁止 `create_all` 上生产。
- 所有时间存毫秒整数；时区在展示层处理。
- 删除任务不删除 `study_events`，历史保留 `title` 快照。

---

## 4. API 契约 v1

| 模块 | 端点 |
|---|---|
| 健康检查 | `GET /api/health` |
| 认证 | `POST /api/auth/register`、`POST /api/auth/login`、`GET /api/auth/me`、`POST /api/auth/wechat/login`、`POST /api/auth/bind` |
| 资料 | `GET/PUT /api/profile`；`POST /api/profile/avatar`（后期） |
| 任务 | `GET/POST /api/tasks`、`PUT/DELETE /api/tasks/{id}`、`POST /api/tasks/{id}/complete` |
| 集合 | `GET/POST /api/collections`、`PUT/DELETE /api/collections/{id}` |
| 学习事件 | `GET/POST /api/sessions`、`DELETE /api/sessions/{id}`、`PUT /api/sessions/{id}/duration` |
| 统计 | `GET /api/stats`（只读 `study_events`） |
| 旧接口 | `GET/POST/DELETE /api/subjects`、`GET/PUT /api/goal`（保留） |
| 提醒 | `GET/POST /api/reminders`、`PUT/DELETE /api/reminders/{id}` |
| 倒计时 | `GET/POST /api/countdowns`、`DELETE /api/countdowns/{id}` |
| 偏好 | `GET/PUT /api/preferences/summary` |
| 学习搭子 | 后期：`POST /api/tutor/chat`、`GET /api/tutor/messages` |

**契约要点**

- `POST /api/sessions` 接收 `subjectId?`、`taskId?`、`title?`、`duration`、`notes?`、`clientId?`；重复 `clientId` 返回已有记录 ID。
- `POST /api/tasks/{id}/complete` 必须同时写入一条 `study_events`，并返回任务。
- `GET /api/stats` 只从 `study_events` 聚合，禁止再叠加任务表。
- 所有列表接口支持 `limit/offset`，默认按时间倒序。

---

## 5. 批次计划

### B0 工程基线与契约冻结

**目标**：把项目变成可持续交付的工程，并启动最长周期的备案。

- 后端：`DATABASE_URL` 环境变量化；CORS；Alembic 初始化；`backend/Dockerfile`、`.dockerignore`；pytest 脚手架；`.env.example`。
- 前端：`VITE_API_BASE`；保留 Mock/HTTP 双实现；`types.ts` 与 `API_CONTRACT.md` 对齐。
- 文档：本文件、`docs/API_CONTRACT.md`、`docs/DEPLOY.md`、`docs/IP_STRATEGY.md`。
- 合规：注册小程序账号、确定类目、准备主体资料，**立即提交小程序备案**。
- 协作：建立分支保护与 PR 模板。
- **验收**：本地 `uvicorn` 启动、`/docs` 可访问；前端 `typecheck` 通过；备案已提交。

### B1 后端核心 API + 正式数据库

**目标**：实现双端共用的完整后端，本地可验证。

- 数据层：按第 3 节建表；Alembic 首版迁移；索引（`user_id`、`occurred_at`、`client_id`）。
- 认证：密码哈希、JWT、401 统一处理；`user_identities` 预留 wechat。
- 业务：任务/集合/学习事件/统计/提醒/倒计时/偏好/资料；旧接口保留。
- 一致性：完成任务写事件；修正时长同步任务；`clientId` 幂等；统计单一口径。
- 测试：pytest 覆盖注册登录、任务完成、事件幂等、统计、权限隔离；OpenAPI 快照。
- **验收**：`pytest` 全绿；OpenAPI 与契约一致；两个账号数据互不可见。

### B2 网页接真实后端

**目标**：网页可在 Mock / 真实 API 之间切换，业务数据不再依赖 localStorage。

- 前端：登录注册接真实接口；401 自动登出；错误与加载态；业务数据只走 API。
- 后端：CORS 白名单；token 过期；分页参数落地。
- 迁移：可选的 localStorage → API 导入脚本，默认关闭。
- **验收**：本机网页完成全流程；刷新/换浏览器数据不丢；切回 Mock 仍可运行。

### B3 小程序 MVP（Taro）

**目标**：核心五页可跑，与网页同库。

- 工程：Taro + React + TS；复用 `api/types.ts`；请求层与 token 复用。
- 页面：登录、首页、学习计划、开始专注、历史、我的；不含 3D、富文本、复杂图表。
- 能力：微信登录换 token；计时器单例；离线兜底；分包与体积控制。
- 验收：开发者工具中读到网页创建的任务；网页看到小程序记录；统计一致。

### B4 云托管部署 + 备案落地

**目标**：生产 API 上线，域名与备案闭环。

- 云托管：环境、MySQL、容器服务、环境变量、健康检查、缩容策略。
- 部署：镜像构建/发布/回滚；日志与告警；数据库备份策略。
- 小程序：配置 request 合法域名；上传体验版；真机验证。
- 备案：跟进平台初审、短信核验、管局审核、驳回补正。
- **验收**：公网 HTTPS 健康检查通过；体验版可登录读写云库；备案状态可追踪；备份可恢复演练通过。

### B5 小程序审核上线 + 网页正式切换

**目标**：双端正式互通。

- 小程序：提审、处理驳回、发布；线上回归清单。
- 网页：`VITE_USE_MOCK=false` + 正式 API；Cloudflare 重建；跨域与缓存验证。
- 验收用例：同一用户网页记 30 分钟 → 小程序可见；小程序记专注 → 网页统计变化；删除与修正时长双端一致。

### B6 商业化与合规

**目标**：在不破坏体验的前提下具备变现能力。

- 流量主：累计 UV > 500 后申请；个人主体可申请。
- 广告位：预留激励视频（解锁皮肤/统计报告）、历史页 banner、低频插屏；专注计时中禁止打断。
- 合规：隐私政策、用户协议、数据删除入口、未成年人保护、广告标识。
- **验收**：广告位默认关闭；开启开关可灰度；隐私政策可从「我的」进入。

### B7 稳定性与成本

- 索引与慢查询、限流、错误监控、备份与恢复演练、云托管用量告警、额度到期提醒。
- **验收**：故障可定位；月度成本可预估；恢复演练通过。

---

## 6. 知识产权策略（新增原则）

### 6.1 总原则

- **软著**：登记制，不要求新颖性，可上线后申请；关键是权属与材料完整。
- **专利**：必须先申请、后公开；公开仓库、上线、演示、路演都算公开。
- 本仓库为 **public**，任何推送即公开。可专利方案不得直接推公开分支。

### 6.2 软著就绪要求

- 保留完整提交历史；每个里程碑打 tag（如 `v1.0.0-miniapp`）。
- 归档源码快照与构建产物（zip + SHA256），作为开发过程证据。
- 准备：源码前后各 30 页、软件说明书（功能、流程、界面）、申请人信息。
- 材料中如实声明基于 MIT 开源脚手架二次开发，保留 `LICENSE` 与版权声明；不宣称整包原创。
- 建议申请时点：小程序上线、功能稳定后。

### 6.3 专利就绪要求

- 候选创新点（需先做检索再定）：
  1. 双端统一事件表 + 离线补传的 `clientId` 幂等机制；
  2. 计时器全局互斥与绝对时间戳断点恢复；
  3. 自然语言指令到任务/计时/集合的映射与自动跳转；
  4. 跨端提醒（网页站内 + 小程序订阅消息）的统一调度；
  5. 分类累计时长与用户偏好管理。
- 流程：`docs/IP_DISCLOSURE.md`（不公开）→ 专利检索 → 代理评估 → 提交发明专利 → 再公开实现。
- 提交前禁止：推送实现到 public 仓库、上线演示、公开文档描述具体方案。
- 专利类型：以发明专利为主；GUI 设计可评估外观设计专利。
- **注意**：上述候选点目前只有方向，是否具备创造性需检索确认；通用 CRUD、常规架构不可专利。

### 6.4 时间线约束

| 事项 | 时点 |
|---|---|
| 小程序备案 | B0 立即提交 |
| 软著申请 | B5 上线后 |
| 专利检索与披露文档 | B1 前完成候选点评估 |
| 专利申请 | 公开任何可专利实现之前 |
| 广告接入 | B6，UV > 500 后 |

---

## 7. 成本与免费额度

| 项 | 额度/价格 | 说明 |
|---|---|---|
| 微信云托管 | 新用户 3 个月免费额度（CPU 720 核时、内存 1440GB 时、MySQL 720 个时 + 720GB 时） | 非永久免费，到期按量计费 |
| 云开发免费环境 | 约 6 个月、每月 4 万资源点 | 仅适合体验，不适合长期商用 |
| Cloudflare Pages | 免费 | 网页静态托管长期零成本 |
| 域名/备案 | 域名年费；备案免费 | 小程序备案不收费 |
| 流量主 | UV > 500 可申请 | 前期收入有限，不能覆盖启动成本 |

**成本控制**：单实例小规格、按需缩容、图片走 CDN、日志保留期限制、设置用量告警；免费额度到期前评估迁移或付费。

---

## 8. 风险登记

| 风险 | 影响 | 对策 |
|---|---|---|
| 备案驳回/周期长 | 上线延期 | B0 提交，预留补正；开发不阻塞 |
| 云托管额度到期 | 成本上升 | 用量告警；备选低成本服务器 |
| 小程序包体积超限 | 无法上传 | 分包；砍 3D/富文本；资源 CDN 化 |
| Codex 并发改动冲突 | 覆盖代码 | 分支 + PR + 目录归属；推前 rebase |
| SQLite 本地数据 | 无法直接上线 | 正式库 MySQL；本地仅测试 |
| 公开仓库破坏专利新颖性 | 无法授权 | 专利先申请；敏感实现走私有仓库/本地分支 |
| 广告影响审核/体验 | 驳回或流失 | 广告默认关闭，灰度开启 |

---

## 9. Definition of Done（每批通用）

- 代码通过 lint / typecheck / 测试。
- 对应文档更新（契约、部署、变更记录）。
- 有可复现的验收步骤与结果记录。
- 涉及数据模型变更时，Alembic 迁移可正向/反向执行。
- 涉及公开接口时，OpenAPI 与前端类型一致。
- 涉及可专利内容时，已通过知识产权门槛检查。

---

## 10. 下一步

1. 审批本路线图。
2. 执行 B0：工程基线、契约文档、备案启动。
3. 进入 B1：后端核心 API 与数据库。
