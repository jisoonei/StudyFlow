# StudyFlow API 契约 v1

- 版本：v1.0（冻结基线）
- 日期：2026-11-30
- 状态：**契约已冻结**；后端实现进度以各端点「实现状态」标注为准
- 变更规则：字段**只增不改**；新增可选字段或新端点需先改本文档、同步前端 `types.ts`、再改代码

---

## 0. 通用约定

| 项 | 约定 |
|---|---|
| 前缀 | 所有端点统一 `/api/v1`；旧 `/api/*` 过渡期保留兼容，不进入 OpenAPI |
| 认证 | `Authorization: Bearer <JWT>`；HS256，30 天有效；`STUDYFLOW_SECRET` 环境变量签名 |
| 命名 | 请求/响应 JSON 一律 camelCase（后端 Pydantic alias 转换） |
| 时间 | 统一毫秒时间戳（int） |
| 分页 | 列表接口支持 `limit`（默认 50，最大 200）/ `offset`，默认按时间倒序 |
| 幂等 | 写学习事件必须带 `clientId`；`unique(user_id, client_id)`，重复提交返回原记录 |
| 删除 | 学习事件软删除（`deleted_at` 墓碑）；任务/科目/集合为普通删除 |
| 错误 | 统一 `{ "detail": "..." }`；401 统一触发前端登出 |
| 时区 | 「今日」边界按服务端时区 Asia/Shanghai |

---

## 1. 健康检查

### `GET /api/v1/health`

公开（无需认证）。实现状态：✅ 已实现（当前路径 `/api/health`）。

响应：`{ "status": "ok" }`

---

## 2. 认证

### `POST /api/v1/auth/register`

公开。实现状态：✅ 已实现（当前路径 `/api/auth/register`）。

请求：`{ "username": str(trim 后 1–10 个 Unicode 码点), "password": str(8–16 个 Unicode 码点，至少 1 个 ASCII 字母和 1 个数字，允许特殊符号) }`
响应 201：`{ "token": str, "username": str }`
错误：400 凭据不合规；409 用户名已占用
说明：仅注册套用上述规则；密码不 trim、不截断。登录不套用新规则，已有账号（旧用户名/旧密码）仍可正常登录。

### `POST /api/v1/auth/login`

公开。实现状态：✅ 已实现。

请求：`{ "username": str, "password": str }`
响应 200：`{ "token": str, "username": str }`
错误：401 用户名或密码错误
说明：保持旧校验行为，不应用注册新规则。

### `GET /api/v1/auth/me`

需认证。实现状态：✅ 已实现。

响应：`{ "username": str }`

### `POST /api/v1/auth/wechat/login`

小程序登录，两种 openid 来源：

1. 公网 `wx.request`（默认）：请求体 `{ "code": str }` → 服务端 `code2Session`，需 `WECHAT_APPID`/`WECHAT_SECRET`。
2. 微信云托管 `callContainer`：**仅当 `WECHAT_CONTAINER_TRUSTED=true` 时**才信任请求头 `X-WX-OPENID`；默认关闭，公网伪造该头会被忽略。

请求体可省略（可信 header 场景）。响应：`{ "token": str, "username": str, "isNew": bool }`。

- 首次出现的 openid 自动建账号，用户名形如 `wx` + 6 位摘要（≤10 字符），口令为随机不可登录值；
- 同一 openid 再次登录返回同一 `username` 且 `isNew=false`；
- 并发首登由 `unique(provider, external_id)` 兜底，冲突时回读既有账号；
- 缺 code 且无可信 header → 400；未配置 AppID/Secret → 503；微信返回错误 → 401/502。

实现状态：✅ 已实现（F3-01）。

### `POST /api/v1/auth/bind`

需认证（Bearer）。把当前微信 openid 绑定到**当前登录账号**，绑定目标不可指定。

请求：`{ "code": str | null }`（可信 header 场景可省略）；额外字段（如 `username`/`password`/`replace`）返回 422。

- openid 未绑定 → 绑定到 `current_user`，返回 `{ "username": str }`；
- openid 已属于当前账号 → 幂等 200；
- openid 已属于其他账号 → 409，**不做自动改绑**（避免原账号和学习数据失联），需人工处理；
- 当前账号已绑定其他微信 → 409；
- 绑定不移动任何学习数据，仅新增身份记录。

实现状态：✅ 已实现（F3-01）。

---

## 3. 用户资料

### `GET /api/v1/profile` / `PUT /api/v1/profile`

实现状态：✅ 已实现。

`PUT` 请求（均可选）：`{ "name": str, "signature": str, "avatar": str }`
响应：`{ "name": str, "signature": str | null, "avatar": str | null }`

### `POST /api/v1/profile/avatar`

本地图床上传（对象存储）。实现状态：⬜ 后期。

---

## 4. 任务（学习计划）

### `GET /api/v1/tasks?status=&collectionId=`

实现状态：✅ 已实现（无分页参数，B1 补齐）。

响应元素：`{ "id": int, "title": str, "description": str | null, "plannedMinutes": int, "actualMinutes": int | null, "status": "todo" | "done", "collectionId": int | null, "createdAt": int, "completedAt": int | null }`

### `POST /api/v1/tasks`

实现状态：✅ 已实现。

请求：`{ "title": str, "description": str | null, "plannedMinutes": int, "collectionId": int | null }`
响应 201：任务 id（int）

### AI-05B3 隔离契约 · 默认关闭

旧版创建可能忽略未知字段，故将 V2.1 的可选键方案收紧到专用路由。旧 POST /tasks 与数字响应不变。以下只挂 /api/v1，均需本人登录。新版不存在或能力未确认时仅预填，禁止降级向旧接口直写。

- GET /api/v1/task-requests/capability 每次新指令核对 `taskCreateIdempotencyV1` 布尔值，禁止缓存。能力和 POST 均按当前用户 ID 独立校验试用名单，未列入时返回 false、拒绝新建，仍可回查本人旧回执。
- POST /api/v1/task-requests 仅收 `{clientRequestId: UUIDv4, title: string, plannedMinutes: integer}`。首版只建无集合、无描述的单项任务。标题去首尾空白，1–255 字，时长 1–1440 分钟。只限制新入口。新建 201，同键同参数重放 200，异参 409，关闭 403，非法 422。
- GET /api/v1/task-requests 用 X-Task-Request-Id 头传 UUID，避免路径和查询日志泄露。无权与未知均 404。回查及创建均返回 `{taskId: int|null, status: "todo"|"done"|"deleted", replayed: boolean}`，回查视为重放。已删除返回 null，永不重建。禁止缓存回执、记录认证头、请求键和正文。
- task_create_receipts 专表按账号与 UUID 唯一，动作由表限定。规范参数 HMAC、任务引用、毫秒时间与任务在同一事务提交。删除任务仅置空引用。试点保留回执，不自动清理，至少 48h。客户端最长 24h 人工同键重试；未知结果只查，重放、刷新或状态变化不自动计时。计时和学习事件仍走已有流程。

### `PUT /api/v1/tasks/{id}`

实现状态：✅ 已实现。已完成任务不可修改（400）。

请求（均可选）：`{ "title", "description", "plannedMinutes", "collectionId" }`
响应：任务对象

### `DELETE /api/v1/tasks/{id}`

实现状态：✅ 已实现。响应 204。

### `POST /api/v1/tasks/{id}/complete`

实现状态：✅ 已实现（同一事务写入学习事件；重复完成返回 400，不重复记账）。

请求：`{ "actualSeconds": number }`
响应：任务对象（status=done，actualMinutes 按「不满 1 分钟记 1 分钟」取整）
**契约要求：完成任务必须同时写入一条学习事件（study_events 唯一时长来源）。**

---

## 5. 集合

### `GET /api/v1/collections` / `POST /api/v1/collections`

实现状态：✅ 已实现。

`POST` 请求：`{ "name": str }`；响应 201：id
`GET` 响应元素：`{ "id": int, "name": str, "createdAt": int }`

### `PUT /api/v1/collections/{id}`

实现状态：✅ 已实现。请求：`{ "name": str }`；响应：集合对象

### `DELETE /api/v1/collections/{id}`

实现状态：✅ 已实现。集合删除后其中任务变为「未分组」（collectionId 置空）。响应 204。

---

## 6. 学习事件（sessions，唯一时长来源）

### `GET /api/v1/sessions?limit=&offset=&dateFrom=&dateTo=`

实现状态：✅ 已实现（`dateFrom/dateTo` 过滤 ⬜ B1，供「我的书桌」取近 7 日记录）。

响应元素：`{ "id": int, "subjectId": int | null, "taskId": int | null, "title": str | null, "duration": int(分钟), "notes": str | null, "occurredAt": int, "deletedAt": int | null }`
过渡期同时返回旧字段 `timestamp`（= `occurredAt`），前端改用 `occurredAt` 后移除。

### `POST /api/v1/sessions`

实现状态：✅ 已实现（含 `taskId/title/clientId/occurredAt`；`clientId` 去重由唯一约束兜底）。

请求：

| 字段 | 类型 | 说明 |
|---|---|---|
| subjectId | int? | null = 自由专注（不绑科目），照常记入 |
| taskId | int? | 关联任务（专注计时来源） |
| title | str? | 记录标题 |
| duration | int | 分钟 |
| notes | str? | 备注 |
| clientId | str? | 客户端生成；幂等键 |
| occurredAt | int? | 毫秒时间戳，默认服务端当前时间 |

响应 201：事件 id；同一 `clientId` 重复提交返回原 id，不新增。

### `DELETE /api/v1/sessions/{id}`

软删除（置 `deleted_at`）。实现状态：✅ 已实现；重复删除幂等返回 204。

### `PUT /api/v1/sessions/{id}/duration`

请求：`{ "duration": int(分钟) }`（字段名必须是 `duration`，不接受 `minutes`）
响应：更新后的事件对象；已删除事件返回 404

修正时长：更新 duration、记录 `updatedAt`；若事件关联任务，同步任务 `actualMinutes`。实现状态：✅ 已实现。

---

## 7. 统计

### `GET /api/v1/stats`

实现状态：✅ 已实现（只聚合未删除的 study_events，不再叠加任务表）。

响应：`{ "streak": int, "totalToday": int(分钟), "totalWeek": int(分钟) }`

### PERF-B1 首页摘要（增量候选）

GET /api/v1/dashboard/summary，Bearer 鉴权，仅本人，兼容 /api/dashboard/summary。
asOf 为服务端毫秒快照。UTC+8 自然日按 [零点, 次日零点)，仅统计
0 ≤ timestamp ≤ asOf、未删除且 duration > 0 的已入库事件。未结束计时不写入。
todayMinutes、weekMinutes（本周一至今）、rolling7Minutes（含今天的七个日历日）、
totalMinutes 均为分钟。streak 从今天向前计连续天数，今天为空返回 0。
trend 为从早到晚七个整数分钟，空日补零。doneToday 只计今日截至快照完成的
done 任务，pending 计截至快照已创建的 todo，两者均不参与分钟累加。
profile 和 goal 沿用原读接口形状，缺失为 null。无记录时各计数为 0。
原 /stats.totalWeek 仍为滚动窗口。网页曾允许负时间戳，此处沿用小程序的非负限制。
此摘要不含明细、科目分布和热力图，客户端完整迁移需另接分析和分页接口。

PERF-17 不改变上述响应。小程序首页并行请求摘要及可靠待办列表，只有摘要返回
404/405 或离线预览才走原统计。会话失效、错误响应和服务端异常不触发历史全量请求。
已结束日期按用户读取派生日汇总，今日仍从事件表截到 asOf。事件始终是时长的唯一来源。
正式升级前先核对触发器权限、暂停写入并完成备份。详见 PERF_17.md。

### PERF-B1 分析与按需读取（候选）

以下 GET 均位于 /api/v1，兼容 /api，仅本人 Bearer。时间为毫秒，区间左闭右开。
无权访问的 ID 与不存在的 ID 同样处理。输入不合规返回 422。

- /dashboard/analytics?startMs=...&endMs=... 必填区间，最多 366 天，超过当前时间的
  事件不计。响应 asOf、startMs、endMs、totalMinutes、count、days、subjects、periods。
  days 只返回有记录的北京时间自然日，dayStart 为该日零点毫秒，首尾日只算区间内。
  subjects.key 为 subject:ID、missing-subject、task-unclassified 或 free，
  按网页规则区分已删除、未归科和自由专注。periods.startHour 为北京时间 0、6、12、18。
  各组含 minutes 与 count。客户端按需补空日，不从明细页推算合计。
- /sessions/page 支持可选 startMs、endMs、subjectId、taskId。只含有效事件，按 timestamp、id 降序。
- /tasks/page 支持可选 status（todo 或 done）、collectionId（0 表示未分组），按 createdAt、id 降序。
- 两种分页均用 limit（1–100，默认 30），可传 cursor。返回 items（沿用原字段）、
  asOf、nextCursor（末页 null）。游标绑定账号、接口、筛选、首屏截止时间和最大 ID。
  继续翻页可改页长。篡改或上下文不符返回 400。客户端切账号、改筛选或变更数据后
  清空游标。翻页不锁库，期间删除、编辑与状态变化实时生效，不提供跨请求事务快照。
- /tasks/lookup?ids=3&ids=5 最多 100 个正整数，返回 TaskOut 数组，按首次出现顺序去重，
  跳过不存在或不属于本人的任务。同名任务按 ID 区分。

旧版 GET /sessions 和 /tasks 仍返回全量、原排序和原参数（含 collection_id）。
每个事件循环分别允许一项全量事件读取和一项全量任务读取同时执行，
在取连接前排队，归还连接后按原响应模型验证及编码。没有给新分页、摘要、
目标、资料或写入接口加这个队列。旧客户端仍应迁移到按需读取。

---

## 8. 科目（旧接口，过渡期保留）

### `GET /api/v1/subjects` / `POST /api/v1/subjects` / `DELETE /api/v1/subjects/{id}`

实现状态：✅ 已实现。

`POST` 请求：`{ "name": str, "color": str, "dailyGoal": int | null }`
`GET` 响应元素：`{ "id": int, "name": str, "color": str, "dailyGoal": int | null }`

---

## 9. 目标（旧接口，保留）

### `GET /api/v1/goal` / `PUT /api/v1/goal`

实现状态：✅ 已实现。

`PUT` 请求：`{ "dailyMinutes": int }`；`GET` 响应：`{ "dailyMinutes": int }` 或 null

---

## 10. 提醒

### `GET /api/v1/reminders` / `POST /api/v1/reminders` / `PUT /api/v1/reminders/{id}` / `DELETE /api/v1/reminders/{id}`

实现状态：✅ 已实现。

`POST` 请求：`{ "title": str, "time": "HH:MM", "days": int[], "message": str | null, "enabled": bool }`（`days` 默认 `[]`，`enabled` 默认 `true`）
`PUT` 请求：上述字段均可选，只更新提交的字段。
`GET` 按 id 升序。
响应元素：`{ "id": int, "title": str, "time": str, "days": int[](JSON), "message": str | null, "enabled": bool }`
边界：网页仅站内提示；小程序订阅消息逐次授权，不承诺系统推送。

---

## 11. 考试倒计时

### `GET /api/v1/countdowns` / `POST /api/v1/countdowns` / `DELETE /api/v1/countdowns/{id}`

实现状态：✅ 已实现。

`POST` 请求：`{ "name": str, "date": int(毫秒时间戳) }`
`GET` 按 date 升序。
响应元素：`{ "id": int, "name": str, "date": int }`

---

## 12. 偏好

### `GET /api/v1/preferences/summary` / `PUT /api/v1/preferences/summary`

历史分类展示偏好。实现状态：✅ 已实现（PUT 整体替换；未设置时 GET 返回空数组）。

响应：`{ "categories": str[](JSON) }`

---

## 13. 数据一致性行为约定

1. 完成任务 → 必写一条学习事件（同一事务）。
2. 修正事件时长 → 同步任务 `actual_minutes`。
3. 删除事件 → 软删除；统计与历史默认过滤。
4. `clientId` 幂等：离线补传失败重试沿用同一 id，只补一条。
5. 时钟偏差 > 10 分钟：统计按服务端接收时间归档，历史显示客户端时间。
6. 任务/资料等可变字段：最后写入生效。

### B1-WEB 首页学习记录投影（候选）

GET /api/v1/dashboard/summary/web，沿用本人 Bearer 鉴权，401 不回退。原 summary 不变。
按同一 asOf 毫秒和北京时间，排除软删、未来、负时间及非正时长。
days 为含当日最近 93 天的活跃日 {dayStart,minutes}，覆盖三个月日历和七日趋势。
firstDayStart（无记录时 null）、studyDays、longestStreak、totalMinutes、streak 均为全历史口径。
week 为本周一至今按 {subjectId,linked,startHour} 分组的 {minutes,count}，
startHour 取 0/6/12/18，linked 只表明是否关联任务，无科目用 null，未知科目用 -1。
不返回单条记录、任务 ID 或备注。任务、科目和资料仍走既有接口。
Web 开关 VITE_DASHBOARD_SUMMARY=true 才启用。仅 404/405 走旧 sessions，
其余失败展示重试，关闭开关重建可回滚。先部署服务端，回滚先回切客户端。

### PERF-B2 普通表单写入（隔离候选）

保留现有 /api/v1 入口及 #48 专用对话契约。新增 /api/v1/reliable 前缀，
旧服务返回 404 时不得自动降级重发。登录鉴权与账号隔离同原接口。

- POST /tasks、/reminders、/tasks/{id}/complete 在原正文增加必填 clientRequestId（UUIDv4）。
  每次新意图新键，丢响应以相同键和相同正文重试。按账号、操作、键在同一事务落回执，
  首次及重放创建均 201 + 原整数 ID，完成均 200 + 当前任务。异参或不同目标同键 409，
  目标删除后 410。回执保存摘要，不存原文，暂不自动清理。旧入口无键维持原语义。
- 仅新前缀 GET /tasks、/reminders 及新编辑、完成响应增加 version（不透明字符串）。PUT /tasks/{id}、/reminders/{id}
  需随原部分更新传 expectedVersion，过期 409，重新读取并人工确认后再编辑。
  旧客户端不传版本，仍可能提交过期内容，升级后才具备跨请求陈旧编辑保护。
- Alembic d4b8f1c7a2e9 → b21600000001。先迁移再服务端再客户端。与未合入的
  #48 为平行迁移，联合前需对齐迁移头。回退先停新写入口与客户端，保留表及回执，
  降级删除回执及版本，限空库演练。正式发布前验证备份、恢复及回执保留策略。

### L 版科目与任务关联（候选）
保留两条已存在的迁移，b21600000002 合并 f1a05b300001 与 b21600000001，
b21600000003 为 tasks 增加可空 subject_id。旧任务保持未归科，不按名称猜测。
POST /tasks 和 PUT /tasks/{id} 支持可选 subjectId，更新省略保留、显式 null 清空。
GET /tasks?includeSubject=true 和 /reliable/tasks 返回 subjectId。旧列表默认字段不变。POST /tasks/{id}/complete 的响应追加实际 subjectId。
PUT /subjects/{id} 仅更新本人的 name、color。删除科目时解除任务和历史记录关联，
保留总时长。完成任务时按当前科目写一条学习事件，统计仅使用该事件。
部署顺序为备份、迁移、服务端、客户端，未升级后端禁止开启 L 联网使用。

## FOCUS-23 集合与专注
任务读写增加 timerMode（up / down，旧请求默认 down）。POST /api/v1/tasks/{id}/sessions
复用 SessionCreate，必须传稳定 clientId 和正整数 duration。按账号去重，返回事件 ID，保留待办。
POST /api/v1/tasks/{id}/mark-done 无请求体，重复调用返回同一完成状态，不产生时长。
旧 complete 保留。自由专注传 collectionId 或 null。记录返回 collectionId、collectionNameSnapshot。
sessions/page 可用 collectionId 过滤（0 为未分类）。dashboard/analytics 增加 collections，
key 为 collection:<id> 或 unclassified。时间按北京时间，区间左闭右开，已删除记录不参与汇总。
新端全量列表 GET /sessions?focus=1 和 /tasks?focus=1 返回扩展字段，旧版默认字段保持不变。
分页 sessions/page、tasks/page 及 tasks/lookup 也需 focus=1 读取扩展字段。

### ITEM-23 归档与事项统计
POST `/api/v1/tasks/{task_id}/restore?completedAt=<毫秒>` 使用原任务的 completedAt（旧空值传 0），仅限本人。返回 TaskOut，原 ID 恢复为 todo，清空完成时间，不写事件。已恢复时重复请求无副作用。归档时间已变化返回 409，非本人或不存在返回 404。
分布按事件 taskId 聚合，无关联时采用标题、旧 subjectId 或自由专注。collectionId 只用于整理。时段按记录结束时间和有效分钟数拆分，不重复计时。

### ITEM-25 事项
事项复用 subjects，GET 包含 archived 布尔值及历史事项，PUT /subjects/{id} 可带 archived，省略保留。归档保留已有绑定和历史，选择器隐藏，管理页可恢复。任务用 subjectId（可空），每轮保存从任务读取当时归属。改绑仅作用于以后记录。统计优先使用事件关联事项的现名与固定色，其次事件标题、旧任务名或自由专注备注，同名合并。collectionId 兼容旧客户端，不转为事项。新客户端须在迁移和 API 更新后发布。

### FLOW-26 区间、日程、推送和对话
- 双端统计与明细使用相同北京时间日期闭区间。小程序 /organizer 使用 revision 条件更新及三方合并，保留 start、网页高级规则，置顶、设备授权和补提醒已读状态不跨设备。
- 新接口均在 /api/v1 且要求本人登录。GET /push/config 返回公开配置。PUT /push/web 保存主动授权设备的 endpoint、keys、zone，DELETE /push/web 按本人和 endpoint 取消。POST /push/wechat 关联本人已保存的单条提醒与一次订阅，需绑定微信。服务端进程 python -m app.push_worker 以设备时区计算，按订阅和提醒发生时刻原子占位去重，不同步系统权限或声音设置。
- GET /chat/history 返回 revision、epoch、threads。PUT 同路径提交 revision、epoch 和变更 threads，按线程 ID 幂等合并，仅保留最近 30 条纯文本。DELETE 带 revision 清空并递增 epoch，旧端不可回灌。版本竞争返回 409。POST /chat/assist 只接收当前提问和有限上下文，无业务写权限，默认不调用外部模型。
- b22600000001 增加 chat_archives、push_targets、push_receipts，保留原表。先迁移后发布，回退时停 worker、回退服务、保留新表。

#### FLOW-26-P0 一致性
- 时长查询与双端统计只计本人有效事件（未软删、分钟数为正、不晚于当前时刻）。按事件关联事项现名、事件标题快照、旧待办名依次取值，不追溯新绑定。无关联的自由专注仅从既有模式前缀（自由专注、背诵、刷题、真题模拟，加全角冒号）提取名称，普通备注不作为事项。合并连续空白后按显示名聚合。
- 对话同步遇 409 立即重读并有限重试。清空时先移除本地待发旧消息，若回执丢失，只有读到相邻新 epoch 并确认是本机清空，才同步本机清空后新写的消息，不再删除云端记录。其他端清空或跨多个 epoch 时丢弃过期编辑。
- DELETE /chat/history 可选查询参数 clearId（1–32 位字母数字），与清空同一事务更新本人 write_receipts 的 chat-clear/latest，仅存最近一次编号摘要及 epoch。GET /chat/history 可带同一参数，仅此时增加 clearConfirmed 布尔值，表示当前 epoch 对应本次清空。编号仅用于关联，仍需本人登录。旧调用兼容，无结构迁移。

#### FLOW-26 上线核对
1. 先备份并确认可恢复，再由迁移账号升级 b226，运行账号只需要业务表读写权限。新客户端上线前先验证 /chat/history 与 /push/config。对话只上传开启保存后产生的新文字，历史卡片动作不执行。/chat/assist 当前仅按本人事项和北京时间区间查询，找不到匹配时返回空 answer 并走原有对话逻辑。
2. 后台投递默认关闭。需要投递时在现有 ECS Compose 后叠加 docker-compose.push.yml，PUSH_BACKEND_IMAGE 指向同版后端镜像，配置同库 DATABASE_URL。网页需要 VAPID 公私钥、联系地址和根路径可访问的 /reminder-sw.js。微信需要已绑定账号、正式小程序凭据和审核通过的模板与两个对应字段。机密仅通过部署环境提供。
3. 配置好至少一个渠道后设置 PUSH_ENABLED=true，启用 push profile 且只运行一个 push-worker。先在测试账号主动订阅，核对后台、离线、取消、暂停、真机跳转和过期订阅清理。投递前占位，网络结果不明时不重发，日志 Delivery unconfirmed 需人工核实。回退先停 worker 并关闭开关，保留新表。
