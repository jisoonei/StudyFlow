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

## AI-02 · 隔离原型

仅新增 `POST /api/v1/assistant/chat`，沿用 JWT。无旧路径别名。仅模拟，网页未接入。
请求仅允许 message（去首尾空白后 1–600 字）及 clientRequestId（标准 UUID）。
AI-03 再引入服务端会话和学习数据，当前拒绝客户端指定身份、模型、历史、工具和额外字段。

- 200 返回 `{"status":"mock","message":"模拟回复：请先列出已知条件和学习目标。","requestId":"服务端 UUID","aiGenerated":false}`。仅固定提示，不包含统计或操作。
- 401 未登录，403 非白名单或超出学习用途，409 同账号同键不同内容，422 参数错误，429 频率或额度超限，503 关闭、占用、熔断或服务异常。错误仅含 detail，保留本地功能，不自动重试。
- 同账号同键 48 小时内重放不重复预占。成功返回同一标识，失败保持失败。按上海自然日每人 20 次、全站 200 次，每人每分钟 3 次，同来源每分钟 12 次，全站同时仅 1 次。每次按输入 4000、输出 800 的上限保守预留，失败不退。模拟阶段无实际模型用量。
- 开发库先执行 Alembic upgrade head。默认关闭。仅 STUDYFLOW_SECRET 已配置至少 32 字节的独立随机值、AI_ENABLED=true、AI_PROVIDER=mock（默认）、AI_ALLOW_USER_IDS 为最多十个逗号分隔的正整数用户 ID 时可用。无真实供应商实现。仅持久化账号编号、不可逆摘要、随机请求号、时间、状态及预留量，不存正文。超过 48 小时的记录在后续请求时清理。
- 关闭 AI_ENABLED 并重启隔离进程即可停用。仅对本次隔离库测试回退至 d4b8f1c7a2e9，会删除模拟额度记录。勿在生产库执行。

## AI-03 · 学习数据只读上下文（隔离原型）

沿用 AI-02 的 JWT、白名单、用途判断、限流、请求编号和错误码。请求新增可选 `contextMode: "none" | "plan" | "recap"`，默认 `none`；由用户明确选择/请求，未来 AI-04 UI 应告知读取范围，不能默认读取。仍拒绝客户端提供 userId、任意 ID 列表、历史、系统提示、工具、模型或 URL。普通问答不查询学习业务表。
- `none` 保持原 200 响应完全兼容。
- `plan` 返回附加 `context: { "mode":"plan", "pending":int, "tasks":[{"id":int,"title":str,"plannedMinutes":int,"collectionName":str|null}],"asOf":int }`；按计划分钟升序、ID 升序取最多5项当前用户待办，标题/集合名最多80字符；仅关联当前用户拥有的集合，描述不读取。只是确定性候选，非 AI 智能排序，不自动开始/完成。
- `recap` 返回附加 `context: { "mode":"recap", "date":"YYYY-MM-DD", "windowStart":"YYYY-MM-DD", "todayMinutes":int, "weekMinutes":int,"completedToday":int,"pending":int,"subjects":[{"subjectId":int|null,"name":str|null,"minutes":int}],"otherMinutes":int,"asOf":int }`。北京时间今天及最近7自然日截至 asOf（毫秒，含该时刻）；仅当前用户未软删除 sessions 汇总，不叠加任务 actualMinutes。任务完成数按当前任务 status=done 且 completedAt 当日计，独立于时长；历史已删除/缺失/他人科目均归为 null，科目名最多80字符；近7天按分钟降序、科目ID升序取最多8组，otherMinutes 为未展示组之和。旧 /stats 未改；其运行时本地时区及未来记录处理与该严格窗口可能不同，后续需单独统一。
- 计划与复盘分别使用单条只读 SQL 获取一致快照（包含计数/总量与有限分组），避免并发任务或记录编辑导致合计与分组不一致。
- contextMode 非 none 纳入幂等指纹；同键不同模式或内容返回409。成功重放保留 requestId、无新增 Mock 调用或配额消耗；上下文为当前账号的实时只读快照（可能反映任务编辑/删除/时间变化，不保证原快照），不存正文、标题或上下文。失败仍失败；拒绝或超额不读取业务数据。
- 响应 status=mock、aiGenerated=false；context 与文字均由服务端确定性生成，未发送模型、未执行动作。无新增表、迁移、长期记忆或对话历史；服务端短期多轮会话及真实模型仍待后续独立评审实施，不接受客户端拼接历史。不改变网页和小程序当前行为。

## AI-04 · 短期会话与网页隔离接入（仅 Mock）

可选 `startConversation: true` 开启服务端会话；后续请求可选 `conversationId: UUID`，两者互斥；均省略保持 AI-02/03 无会话兼容。服务端生成会话 ID（首轮 requestId），按 JWT 用户隔离；仅保留最近6轮已接受的用户问题与固定模拟回复，单进程内存、空闲15分钟失效、每账号最多2个、全站最多20个；按需清理过期及最旧会话，不落盘，不保存学习数据摘要。关闭或重启进程即丢失，多 worker 不共享；生产若需多进程连续性须另行设计，不得声称跨设备持久会话。
- 成功响应附加 `conversation: {"id":UUID,"turns":int,"expiresAt":int}`（turns 为当前保留轮数，expiresAt 毫秒）。续轮使用服务端历史，Mock 仍固定答复，不代表真实多轮理解；仅在已有有效会话时允许少量明确的短追问，仍执行用途检查。每次学习数据读取仍需显式 contextMode，不继承前轮数据授权。
- 会话选项参与幂等指纹；重放不重复追加/占额，返回当前会话状态及实时上下文；失效、他人或已清除的会话统一409，不暴露归属，不自动重试。关闭 `DELETE /api/v1/assistant/conversations/{id}` 仅当前 JWT 用户可清除其会话，未知/他人 ID 同样204，非法格式422；不需要模型调用。清除不退额度。
- 网页候选单独基于最新 main。仅本机回环地址、VITE_ASSISTANT_MOCK_ENABLED=true 且非 VITE_USE_MOCK=true 时尝试专用后端；默认保持本地交互，不新增公开入口。模拟明确标识，取消/新对话/退出后丢弃迟到响应；429/503/404/网络错误降级原有本地功能，403 不再尝试模型，409 提示新对话，不自动重发。真实模型尚未接入。
