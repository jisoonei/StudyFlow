# StudyFlow 共享交接簿 v2.0 迁移前完整快照

来源：collab/ledger@a300df09。以下保留迁移前原文；其中任务状态、规则与提交号只作历史参考，不可作为当前指令。

# StudyFlow 共享交接簿

唯一写入位置为 [collab/ledger 的 docs/HANDOFF.md](https://github.com/jisoonei/StudyFlow/blob/collab/ledger/docs/HANDOFF.md)。分支内代码仅为建簿时的快照，禁止据此开发、合并到业务分支或发布。只在本文件登记任务和追加记录。规则修订需明确授权。

**按任务协作，任何人都可跨端。谁修改谁记录，谁接续谁核对。** 这里记录实际发生的工作，需求和接口仍按已批准方案及对应版本契约执行。聊天、旧交接和本地副本都可能过期。公开仓库不写凭据、用户数据、私有链接或未获准公开的技术细节。

## 进行中与待接续

| 编号 | 状态 / 执行者 | 目标分支与起点 | 写入范围 / 依赖 | 影响与下一步 |
|---|---|---|---|---|
| B5-PREP-01 | 待验收 / Trae | feature/b5-mysql-compat@14bf949（←feature/backend@abe89f8） | models、3 个迁移、requirements、test_mysql_compat、mysql_api_smoke、ci.yml | [PR #8](https://github.com/jisoonei/StudyFlow/pull/8) 4 jobs 全绿（真库迁移往返与 API 冒烟、容器+MySQL 冒烟、pytest 36、前端构建）；未合并、未部署 |
| B2-01-web | 暂缓 / Trae | feat/b2-01-duration-web@3cfecd2（←main@d3a225d） | client.ts | 网页 [PR #6](https://github.com/jisoonei/StudyFlow/pull/6) 暂缓合入 main，待授权；合入会触发 Pages/Workers 发布。接口部分已随 PR #5 合入 feature/backend |
| F1-01 | 进行中 / Codex（开发），ChatGPT（授权发布） | feat/f1-mobile-home@a03be90 → main@d3a225d | 学习面板、独立小窝、头像直编与手机更多；仅合并发布 | [PR #9](https://github.com/jisoonei/StudyFlow/pull/9) · 用户已授权正式发布，#6/#8 不动；待生产验证 |

| CO-002 | 进行中 / GPT Chat | collab/ledger@ab43c32 | 仅协作规则 v2.0、交接簿压缩与历史归档 | 用户明确批准；独立文档分支提 PR，不改业务分支或发布配置 |

未登记不代表没人工作。首次接入还要检查未合并 PR、远端分支和本地未推送工作。任务状态用进行中、暂停、待适配、待验收、已完成或已撤销。完成或撤销时同步追加结项记录后移出表，未闭环依赖单独留行。

## 当前起点

- 网页 main@d3a225d 已接入书桌、手记与小票。生产配置仍为本地 Mock。固定预览和设计分支保留作参考。不要用旧分支覆盖网页。B2-01 网页 PR #6 暂缓，未合入 main。
- feature/backend@abe89f8 已合入 B1 全部 7 项与 B2-01 接口修复，合并后 pytest 34 passed、CI 全绿。建表只走 Alembic（PR #7）。main 未改动、未部署；PR #6 仍暂缓，B2 真实联调已在隔离环境完成（见 B2-INT-01）。MySQL 字段长度修复在 PR #8（待授权），合入前不要用 feature/backend 直接连 MySQL。
- [2026-12-02 及以前的交接存档](https://github.com/jisoonei/StudyFlow/blob/040cd61b311446431fc5e4e8ad4de21a40a5a641/docs/HANDOFF.md)仅作历史依据，其中的目录分工与旧开场指令已废止。各分支最新提交和实际部署分别核实。

## 每次开工、恢复和合入

1. 先检查本地未提交内容，刷新远端。读进行中表和自己上次核对的交接簿提交以来所有相关记录。第一次接手读全部有关未闭环事项和最近验证点。另查目标分支、依赖分支与相关 PR 的实际差异。交接簿 SHA 与代码 SHA 分开记。旧 SHA 缺失、历史分叉或记录与实现不符时，先核实差异并补记，再做依赖性修改。
2. 登记唯一编号、执行者、目标和工作分支、实际基线、拟写范围及依赖。检查同一文件、接口字段、单位、日期口径、缓存、数据库迁移、图层锚点、资源名等重叠。明确重叠部分谁先合入、谁跟进适配。确认登记已到远端后再改。不能更新时只做独立调查或隔离草稿，不把它视作已认领。
3. 范围变化、中断、提交、合并、预览、上线和回退分别更新。写清旧行为、现行为和失效假设。影响其他任务时，在其行标注关联编号及待核对项，保留原执行者与进度。接续人自己追加已核对版本、适配内容和验证结果。不要替别人签收。文档不会主动通知正在工作的会话。
4. 提交前和合入前再次刷新交接簿、目标及依赖分支。用目标差异与实际合并结果复测。若有新改动，重新核对相关部分。无文本冲突也要查业务兼容。未适配时保留兼容或仅暂停冲突部分。先确认契约、迁移顺序及回退，再合入不兼容改动。验收和正式发布分开记录。
5. 中断时写明未推送工作的位置、可恢复版本及下一步。转交时保留原记录并明确接手人。过期不自动释放，查清原工作后再接管。回退也要写一条反向影响记录。

## 防止同时写入互相覆盖

仅交接登记允许直接更新 collab/ledger。读最新文件和版本，在同一次提交中更新表与日志。通过 GitHub 更新文件时传读取时的文件 blob SHA。用 Git 时基于刚读到的远端提交在独立工作树编辑，普通快进推送。禁止强推、改写历史、删除别人的条目或用整份旧文件覆盖。写入被拒时重新读取，重新判断重叠和先后关系，再按编号合并自己的增量，禁止盲目重试。写后回读确认。两个任务冲突以先成功登记的有效任务为先，后者协调或拆分。登记只提供协调，不能替代代码审查和测试。

## 记录格式

每条建议 15 行内，长说明附可访问的 PR。新记录置于下方时间线顶部，旧记录有误时追加更正。未测、未推送、待审批如实注明。

~~~text
北京时间 / 任务编号 / 执行者 / 状态
上次核对的交接簿 SHA / 目标、工作与依赖分支及代码 SHA / PR
原因、复现方式、修改前后、失效假设
关键文件和符号 / 契约、数据与兼容影响
影响的任务编号 / 待适配动作 / 合入顺序
验证命令、环境、实际结果、未测项
合并、预览、生产状态 / 恢复点 / 未推送工作 / 下一步
接续人另记已核对 SHA、适配与复测结果
~~~

## 时间线

### 2026-12-07 北京时间 · CO-002 · GPT Chat · 认领

- 用户批准 Co-work v2.0：增量核验、分级测试、批次记录、阶段归档，保留权限和并发保护。目标仅 collab/ledger；main、feature/backend 与 PR #6/#8 不改。
- 核对 main@8903d6a、feature/backend@abe89f8、#6 3cfecd2、#8 14bf949。#9 已合并且 Pages 检查成功，生产交互尚未复验；此次同步纠正交接状态，不替其他执行者签收。

### 2026-12-07 15:20 北京时间 · B5-PREP-01 · Trae · 待验收（补充）

- 在 e68c9a1 基础上新增真实 HTTP 冒烟 backend/tests/mysql_api_smoke.py，接入 mysql 与 container 两个 CI job。
- 首次真库运行失败：users.created_at 毫秒值约 1.79e12 超出 MySQL INT 上限 2.1e9（DataError 1264），所有毫秒时间戳列均有此风险。
- 已修：models 与 3 个迁移中的毫秒时间戳列改为 BIGINT（含 sessions.timestamp/created_at/updated_at/deleted_at、tasks.completed_at、exam_countdowns.date 等）。
- 14bf949：pytest 36 passed；离线 DDL 全部 BIGINT；push 47770549489、PR 47770557093 的 4 jobs 全绿（MySQL 迁移往返、MySQL API 冒烟、容器+MySQL 冒烟、前端构建）。
- [PR #8](https://github.com/jisoonei/StudyFlow/pull/8) 待授权合入 feature/backend；未合并、未部署；未删除数据库、未执行 stamp。回退点 abe89f8。

### 2026-12-07 北京时间 · F1-01 · ChatGPT · 授权发布登记

- 用户明确请求将 PR #9 发布正式站；接续仅负责发布，不接管 Codex 开发或 Trae 任务。
- 核对交接簿 548a0aa、main d3a225d、#9 a03be90（领先 2、落后 0）、#6 3cfecd2、#8 e68c9a1 / feature/backend abe89f8。#6 仅改 client.ts，与 #9 无文件重叠；生产 Mock 配置未变。
- #9 Pages 检查成功，Workers 既有失败；沿用 Codex 对同一提交的本地数据/类型/构建/浏览器验证。当前环境无法克隆重跑测试，真实接口与真机未测；#6 暂缓，仍不得将 Mock 验证视为真实联调。
- 拟将 #9 转 ready 后普通 merge（保留历史，预期合并树与已测头一致），记录恢复点 d3a225d，验证 Pages；无代码、契约或生产配置额外修改。

### 2026-12-07 14:55 北京时间 · F1-01 · Codex · 返修待验收

- 核对 2b61486、main d3a225d、feature/backend abe89f8。#9 从 0118bb6 更新到 a03be90。复现旧版二次点击，已移除中间页。电脑侧栏与手机头像直开编辑，更多保留提醒、搭子、退出，倒计时保留在专注页。
- 数据测试、类型检查、构建通过。本地 Chromium 320/390/768/1280 编辑保存及关闭通过，复测手机更多和专注倒计时。Pages 预览 390、1280 直接点开编辑，未验真机。
- 工作区干净，未合入 main 或改生产配置。可回退至 0118bb6。等待用户验收。

### 2026-12-07 14:52 北京时间 · F1-01 · Codex · 返修

- 核对 51dd646、main d3a225d、工作线 0118bb6 与 #9。复核截图和源码，头像先到我的，需再点一次才编辑，倒计时入口重复。
- 拟直接打开资料弹窗，手机更多承接提醒、搭子、退出，保留侧栏和五项底栏。无接口或数据变化，恢复点 0118bb6，仅更新预览。

### 2026-12-07 14:49 北京时间 · F1-01 · Codex · 待验收

- 核对交接簿 44bcfd0、main d3a225d、feature/backend abe89f8。工作线 feat/f1-mobile-home@0118bb6 已推送，远端树与测试树一致，工作区干净。[草稿 #9](https://github.com/jisoonei/StudyFlow/pull/9) 未合并。#6/#8 未改。
- 旧首页内嵌书桌方案已替换。DashboardPage 四卡六模块，Layout 手机首页/计划/专注/历史/小窝，头像进入我的。保留 StudyDesk 取书、票根与本地签收。两幅 A1 及验收说明见 docs/F1-01.md。
- dashboardAnalytics 从有效事件按北京时间计算本周与近七天。useCompleteTask 追加 sessions 刷新。暂含延续待办，时段按完成笔数。历史不限三个月。分页前须更新聚合。无 API、迁移或生产配置变化。
- pnpm 9 typecheck、build、数据测试通过。Chromium 320/375/390/430/768/1280、长文本与 125% 字体、0/1/4/7 本、取书、签收刷新、日历返回、计时恢复与 45→46→70→45 通过。已修正提示遮挡。两个浏览器上下文仅测 Mock。
- [Pages 样例](https://feat-f1-mobile-home.studyflow-bpt.pages.dev/?books=4) HTTP 200。390 触屏模拟读到四卡、四本及水獭图，入口和 JS/CSS、两幅 A1 与递书图逐字节一致。未验真机、微信、真实账户、合并结果与生产。
- 恢复点 0118bb6，基线 d3a225d，无待推送业务改动。用户验收后再议合入，届时先复核 #6、目标和共享簿，复测历史修改与时长统计。

### 2026-12-07 14:42 北京时间 · F1-01 · Codex · 恢复

- 核对 48006eb、main d3a225d、feature/backend abe89f8。#5/#7 已合入后端，#2 关闭。#6 暂缓、#8 待验收，均不改动。
- 已找到原工作区未提交代码、A1 文件和截图。原「需重建」已失效。仍用 feat/f1-mobile-home，不重做取书与签章。
- 按新版学习面板 V1 交接调整范围。首页四卡六模块，手机底栏独立小窝，移除小窝横幅。接入纯 TS 统计与测试，修正完成任务后的 sessions 缓存，按北京时间区分自然周与近七天。样例独立，保留历史、提醒、搭子与资料。
- 数据仍取全量事件。未来分页前需适配。无契约/库表/生产配置变更。待构建、浏览器和预览检查，回退 d3a225d。

### 2026-12-07 12:01 北京时间 · B5-PREP-01 · Trae · 待验收

- 核对 f391739、feature/backend@abe89f8。发现阻塞：全部 `sa.String()` 未指定长度，MySQL 方言在首个表 `collections.name` 即报 `CompileError: VARCHAR requires a length`，真实 MySQL 无法迁移。
- 已修：models.py 与 3 个迁移文件补长度（username 20、password_hash 255、name 100/50、color 20、title 255、client_id 64、signature 255、avatar 16、status 16、time 5）；requirements.txt 增加 cryptography（MySQL 8 caching_sha2_password 认证需要）。
- 新增 backend/tests/test_mysql_compat.py：ORM 元数据 MySQL 方言编译 + Alembic 离线 SQL 生成；本地 pytest 36 passed，离线 DDL 含 `VARCHAR(n)`。
- CI 新增 mysql job（真实 MySQL 8：upgrade→downgrade→upgrade + uvicorn 健康检查）与 container job（docker build + MySQL + 容器启动健康检查）。
- 分支 feature/b5-mysql-compat@e68c9a1，[PR #8](https://github.com/jisoonei/StudyFlow/pull/8) → feature/backend；push 47745985860 与 PR 47746002924 的 4 个 job 全部 success。未合并、未部署；回退点 abe89f8。
- 限制：本机无 Docker/MySQL，真库验证由 GitHub Actions 完成；未对微信云托管真实实例做长连接/压测。数据库未删除、未执行 stamp。

### 2026-12-07 12:01 北京时间 · CI-WK-01 · Trae · 已完成

- 核对 abe89f8 的 check-runs。`Workers Builds: studyflow` 属 Cloudflare Workers 服务 studyflow（production）构建失败；API 仅返回 Build ID/脚本名，日志需 Cloudflare 控制台登录。
- 同 commit 的 `Cloudflare Pages` 成功并产出 preview/branch URL；仓库仅有 vercel.json、netlify.toml，无 wrangler 配置，说明该 Worker 构建在 Cloudflare 控制台侧配置。
- main 无分支保护（protection API 404），该红叉不阻塞合并；当前 B5 架构为 Pages + 微信云托管 MySQL，不依赖该 Worker。
- 结论：不影响正式部署路径；建议所有者在控制台停用或修复该 Worker 构建，未改生产配置。

### 2026-12-07 11:51 北京时间 · B2-INT-01 · Trae · 已完成

- 核对 69fa32a。隔离环境：临时 SQLite `C:\Users\29828\AppData\Local\Temp\sf-b2-int-20261207\app.db`（未删除）；后端 127.0.0.1:8000，前端 Vite 5173（VITE_USE_MOCK=false，/api 代理）。
- 前端直接使用 feature/backend@abe89f8 的 client.ts（含 PR #6 同等 duration 修复与 VITE_API_BASE），未改代码，无新分支/PR。
- API 42/42：注册/登录/校验、任务关联、时长修改同步 actualMinutes、旧字段 minutes→422 且原值不变、删除/重复删除、同 clientId 幂等（含 5 路并发同一 id）、跨用户同 clientId 隔离、统计 today/week 与昨天边界一致、双账户隔离（404/400）、CORS 预检。
- UI 双浏览器（Edge 两个独立上下文）15/15：A/B 分别登录，学习计划与历史互不可见；计时结束写入记录；修改时长 3 分钟；删除后后端仅剩 1 条；localStorage 令牌不同；无 JS 异常。
- 未测：真实 MySQL（转 B5-PREP-01）；未部署、未改 main。测试脚本仅存临时目录，未入库。

### 2026-12-07 11:36 北京时间 · 第二批开工 · Trae · 进行中

- 核对交接簿 63d5f78、feature/backend@abe89f8、origin/main@d3a225d。PR #2 已关、PR #6 open。PR #6 相对 main 实际仅改 client.ts；feature/backend 已含 duration 修复及 VITE_API_BASE，联调直接复用。
- 本批三条工作线：B2-INT-01 真实接口联调（隔离 SQLite + 前端真实模式）、B5-PREP-01 MySQL/Alembic/启动预检、CI-WK-01 Workers 调查。
- 环境：Python 3.14、Node 25.6；无 Docker、无 MySQL 服务、无 pnpm。MySQL 先做方言与迁移离线校验、启动序列模拟；真实 MySQL/容器为阻塞项，方案另行汇报。
- 隔离环境文件放临时目录，不写入业务库；不改 main、不部署。每完成一个模块提交并追加记录。

### 2026-12-07 11:19 北京时间 · 授权合入 · Trae · 已完成

- 核对交接簿 e11afc8。按用户明确授权执行：验收并合入 PR #5、#7，关闭 PR #2；PR #6 与 B5 部署暂缓；main 未改、未部署。
- PR #5（B2-01 接口）验收：diff 仅 test_sessions.py、API_CONTRACT.md、client.ts；在 c823426 上本地 pytest 34 passed；CI 后端 pytest、前端 typecheck+build success（Workers Builds 失败为既有配置问题）。draft 转 ready 后 merge，merge commit 106679e → feature/backend。
- PR #7（B1-06）验收：迁移链 upgrade→downgrade→upgrade 通过，import app 不建表，pytest 33 passed，CI success。merge commit abe89f8 → feature/backend。
- 合并后 feature/backend@abe89f8 全量回归：本地 pytest 34 passed；空库迁移往返再次通过；push CI 47741197590、PR CI 47741202280 均 success。
- PR #2 已关闭（state=closed、未合并），feature/backend 分支保留；main 仍 d3a225d。
- PR #6 暂缓；B5 正式部署暂缓。未测：真实 MySQL、生产容器启动、Pages 预览。
- 后续：PR #6 待授权（涉及 main 与自动发布）；F1-01 待接续；B2 真实联调待 #6 合入后执行。

### 2026-12-07 10:49 北京时间 · B1-06 · Trae · 待验收

- 核对交接簿 3318d2e。基线 feature/backend@b90fa08；工作分支 feature/b1-06-alembic-only@8e1cc95；[PR #7](https://github.com/jisoonei/StudyFlow/pull/7) → feature/backend，未合并、未部署。
- 旧行为：import app 时 create_all 建表，并用两个 PRAGMA 函数补列（仅 SQLite）。现行为：main.py 只保留业务路由与 get_db，建表只走 Alembic；conftest 改为 session 级 autouse fixture 对临时库执行 `alembic upgrade head`；DEPLOY.md 同步说明。失效假设「import app 即建表」。
- 验证：临时空库 `upgrade head → downgrade base → upgrade head` 通过（current c3d6e9f12a45 head）；backend `pytest` 33 passed；CI 47737652747（push）与 47738024741（PR）后端 pytest、前端 typecheck+build 均 success。
- 本地 backend/app/studyflow.db 不存在（gitignore，未跟踪），无需迁移或删除；新建本地库须先 `python -m alembic upgrade head`。Dockerfile 与 CI 已有该前置步骤，未改。
- 与 B2-01（PR #5）无文件重叠，可先合 #5 再合 #7；若反向合入，复测 test_sessions。
- 未测：真实 MySQL 连接、生产容器启动、Pages 预览。回退点 b90fa08。

### 2026-12-07 10:42 北京时间 · B1-06 · Trae · 进行中

- 核对交接簿 f9282d9、feature/backend@b90fa08，本地工作区干净。B1 第 1–5 项已推送（b710540、1d73a34），pytest 34 passed。
- 目标：删除 backend/app/main.py 顶部 `Base.metadata.create_all(bind=engine)`、`_migrate_add_user_id`、`_migrate_add_profile_fields`（PRAGMA 仅 SQLite，MySQL 不兼容），建表只走 Alembic；Dockerfile 已为 `alembic upgrade head && uvicorn`，不改。
- 连带：backend/tests/conftest.py 依赖 import app 时 create_all，改为 fixture 内对临时库执行 `alembic upgrade head`（先设 DATABASE_URL 再 import）。
- 迁移链 e7e77a8d05e2 → a1c4e7f20b93 → c3d6e9f12a45 不变。本地 backend/app/studyflow.db 由 create_all 建、无 alembic_version，计划删除重建（本地无真实数据）并在结果中写明。
- 分支 feature/b1-06-alembic-only ← feature/backend；完成后提 PR 到 feature/backend，不合并 main、不部署。
- 验证：空库 upgrade→downgrade→upgrade；pytest 全绿。回退点 b90fa08。

### 2026-12-07 10:19 北京时间 · 接续核对 · Trae · 记录

- 核对交接簿 513930c。B2-01 草稿 PR #5/#6 已由 Codex 代建，归属仍为 Trae，均未合并。
- #5（api→feature/backend）check-runs：后端 pytest、前端 typecheck+build 均 success；#6（web→main）无 Actions CI，原因：main 无 .github/workflows，workflow 只存在于 feature/backend。
- 两 PR 均出现 "Workers Builds: studyflow" 失败、Cloudflare Pages 成功；该 Workers check 与本次改动无关，待确认是否既有配置问题。
- F1-01：ls-remote 未见 feat/f1-mobile-home；Codex 报告的首页改动与插画接入未推送，GitHub 上无法恢复。恢复点 main@d3a225d，任务表已改为中断/待接续，未代签。
- 未合并、未部署；main d3a225d、feature/backend b90fa08 未变。

### 2026-12-07 10:12 北京时间 · B2-01 · Codex 协助提审 · 执行者仍为 Trae

- 核对 ec1a6b6 和两条分支差异，已补开 [API 草稿 #5](https://github.com/jisoonei/StudyFlow/pull/5) c823426 → feature/backend@b90fa08、[网页草稿 #6](https://github.com/jisoonei/StudyFlow/pull/6) 3cfecd2 → main@d3a225d。
- 原「PR 未创建」已过期。未改动 Trae 分支、未代签验收、未合并。CI 与真实双浏览器等仍需核对。F1-01 不依赖该请求字段，合入前复测历史页。

### 2026-12-07 10:11 北京时间 · F1-01 · Codex · 进行中

- 核对交接簿 aec9694、main d3a225d、feature/backend b90fa08、草稿 PR #2。新克隆无遗留改动。Trae 已提交 B2-01，工作线 3cfecd2 / c823426，未代签。
- 从 main 建 feat/f1-mobile-home，拟改 App、Layout、Dashboard、StudyDesk 入口、历史分析与个人入口、计时互斥、预览及测试。A1 两件透明快捷图由生图协作者准备，Codex 接入 frontend/public/shortcuts/ 和版本清单。
- 当前入口在小窝内，手机用抽屉。隔离样例，保留取书、签收及辅助功能。避开 client.ts、契约、数据库及生产配置。合并前复核 B2-01 与计时路径。
- 恢复点 d3a225d。未修改业务、未部署，待验证手机与桌面。

### 2026-12-07 10:09 北京时间 · B2-01 · Trae · 待验收

- 已核对交接簿 a62ebff。改动基于 main@d3a225d 与 feature/backend@b90fa08；未合并共享分支，未部署。
- [feat/b2-01-duration-web@3cfecd2](https://github.com/jisoonei/StudyFlow/tree/3cfecd2)（←main）：client.ts 改发 `{"duration": minutes}`。前端 typecheck、vite build 通过。
- [feat/b2-01-duration-api@c823426](https://github.com/jisoonei/StudyFlow/tree/c823426)（←feature/backend）：同一行修复 + API_CONTRACT 补请求示例 + test_sessions 新增 minutes→422 且原值不变回归。pytest 34 passed；typecheck、vite build 通过。
- 数值边界未调整，不兼容旧字段 minutes；无数据库变更与迁移。
- PR 未创建：环境无 gh 与建 PR 工具。compare 链接：[web→main](https://github.com/jisoonei/StudyFlow/compare/main...feat/b2-01-duration-web?expand=1)、[api→feature/backend](https://github.com/jisoonei/StudyFlow/compare/feature/backend...feat/b2-01-duration-api?expand=1)。
- CI 未运行：workflow 仅监听 main 与 feature/**，当前分支为 feat/*；开 PR 后触发。未测：真实测试服务、第二浏览器、账户 B 隔离、Pages 预览。
- 合入顺序待负责人验收；两分支对同一行做相同修改，预期无冲突，但仍需按目标分支差异复测。

### 2026-12-07 10:04 北京时间 · B2-01 · Trae · 进行中

- 核对：交接簿 dee8ba8；main@d3a225d、feature/backend@b90fa08。本地工作区干净，feature/backend 已快进到 b90fa08。基线差异：main 含 StudyDesk 三件提交、client.ts 仍用固定 /api；feature/backend 含 VITE_API_BASE 与 B1 全部后端，但缺 StudyDesk。两分支均有 backend/，不合并共享分支。
- 复现（临时 SQLite + TestClient，真实路由）：同一 clientId 两次 17 分钟 → 同一 ID；PUT {"minutes":25} → 422 missing duration；PUT {"duration":25} → 200 且事件 25；GET /stats totalToday=25（未叠加任务）。
- 认领范围：前端 client.ts 改发 {"duration": minutes}；API_CONTRACT 补请求示例；test_sessions.py 加 minutes→422 回归。数值边界暂不调整，不兼容旧字段 minutes。
- 分支：feat/b2-01-duration-web 基于 main；feat/b2-01-duration-api 基于 feature/backend。分别提 PR，不合并、不部署。以 main 的 StudyDesk 版本为准，不覆盖新版网页。
- 影响/回退：仅 B2-01；无数据库变更与迁移。旧假设「前端发 minutes」失效。回退点为两条分支基线 SHA。
- 未完成：真实测试服务、双浏览器、账户 B 隔离验证待 PR 后执行。

### 2026-12-07 08:31 北京时间 · CO-001 · Codex · 已完成

- 已核对交接簿 224e7c6。[PR #3](https://github.com/jisoonei/StudyFlow/pull/3) 将 main 从 c3f85ef 更新到 d3a225d。[PR #4](https://github.com/jisoonei/StudyFlow/pull/4) 将 feature/backend 从 040cd61 更新到 b90fa08。
- 两条线的 AGENTS.md、README.md、docs/HANDOFF.md、PR 模板已逐字比对一致。旧记录见协作分支 docs/archive/HANDOFF-20261202.md。废止仅按目录分工、仅读一条及共享分支统一变基。老分支接续时先读本簿。
- 只改 Markdown。远端树与审核版本一致，链接及差异检查通过。隔离 Git 双写模拟拒绝了过时推送，重读后两条记录均保留。[PR #4 CI](https://github.com/jisoonei/StudyFlow/actions/runs/47722743265) 后端 pytest、前端类型检查与构建通过。
- 没有改动应用、数据库或部署配置。未验证 Pages 部署状态。回退可分别还原对应文档 PR，保留本簿及新增记录。
- B2-01 只完成静态核对。网页 src/frontend/src/api/client.ts 的 updateSessionDuration 发送 minutes，服务端 backend/app/schemas.py 的 SessionDurationUpdate 要求 duration。真实请求尚未复现，未修改业务代码。

### 2026-12-07 · CO-001 · Codex · 启动

已核对两条开发线的基线。旧规则按目录分工且只读最新一条。着手修订共享入口、接续与并发更新规则。此次仅处理文档。
