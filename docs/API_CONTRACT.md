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
