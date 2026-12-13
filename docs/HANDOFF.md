# StudyFlow 共享交接簿 · Co-work v2.0

**用户已批准；适用于 GPT Chat、GPT Work、Trae 及任何接续 Agent。** 本页是唯一实时协作入口： [collab/ledger:docs/HANDOFF.md](https://github.com/jisoonei/StudyFlow/blob/collab/ledger/docs/HANDOFF.md)。旧分支 AGENTS.md、README、交接副本中的冲突流程以本页最新授权规则为准；其中未被修订的技术、安全、知识产权、费用和发布权限约束继续有效。协作分支代码是历史快照，禁止据此开发、合回业务分支或发布。

原则：每次实际修改必记录，按需读取、增量更新、分级测试、阶段归档；同一事实只维护一次，Git/PR 保存代码差异，不重复抄写。规范修订需明确授权并走独立文档 PR。

## 当前状态与进行中任务

| 编号 | 状态 / 执行者 | 目标与基线 | 范围 / 依赖 | 下一步 |
|---|---|---|---|---|
| B1-ENV | GPT Work 已提 3 个文档草稿 PR，未合并 | main@69cdb36、feature/backend@de9af6f、collab/ledger@56cf627 | #29 后端、#30 前端、#31 交接归档；仅 AGENTS.md、协作入口与交接历史 | 合入前核对并发更新，main 可能自动发布，合并和发布分别确认 |
| F2-MOBILE-01 | 修复候选已提交，待构建/预览及微信真机验收 / GPT Chat（L1） | main@69cdb36 ← fix/mobile-overlay-compat@a3b996d | 仅 sonner.tsx 有效不透明 A1 颜色、index.css 普通 Dialog/AlertDialog 实色 fallback；保留小票纸质样式 | 已回读并核对仅2文件；尚未构建/浏览器/真机复现，不能宣称故障闭环；未合并未部署 |
| F2-MOBILE-02 | 待 Work 认领（L3），优先于 AI-02 | main@69cdb36；独立分支待认领 | 网页计时刷新/回收/恢复、保存中断、账号隔离；与 F3-03B 共享恢复语义 | 不承诺后台常驻；本地持久化、幂等与重开复测，未授权部署 |
| F3-00 小程序接入调研 | 已选 B，暂不开通 / Trae | feature/backend@863a7df；ROADMAP §15.5 | 微信云托管 callContainer 路线已由用户选择；身份能力见 F3-01 | F3-04 再核实平台规则、可信入口及费用；开通/迁移另行授权 |
| F3-01 微信身份 | 复审通过，已合并 / Trae | feature/backend@5dc601f（merge 01dea40） | 信任边界、绑定会话化、唯一约束/FK/并发、MySQL 往返 | 默认忽略 X-WX-OPENID（需 `WECHAT_CONTAINER_TRUSTED=true`）；bind 仅绑当前账号、无 replace、越权 409/422；`unique(user_id,provider)`+`utf8mb4_bin`；pytest 56 passed；MySQL 8 迁移往返与约束核验通过 | 未部署（线上仍无该表）；云端联调前需再验公网头伪造隔离 |
| F3-02 小程序骨架 | 基本验收通过并修复，已合并 / Trae | feature/backend@266abf6（merge 1eae416 ← 9fc05ba） | Taro 4.3.3 + React + TS；四 tab + 登录分流；公共组件；契约与资产复用 | tsc/weapp/h5 全通过；H5 实测分流选择区、密码登录自动进首页、失效 token 401 清会话回登录页；`.npmrc` 固化 legacy-peer-deps | 已合并；F3-03A 见新登记；未部署、未开云托管、未改网页 |
| F3-03A | 实现完成，待验收 / Trae（L2，隔离 L3） | feature/backend@de9af6f ← feat/f3-03a-miniapp-plans@d602805 | 仅 miniapp 科目（查询/创建/删除）、集合 CRUD、任务 CRUD/状态展示、关联专注入口；沿用 API 与 A1 品牌，实际计时/完成记账留 B | 已推送独立分支（未合并、未部署）；tsc/weapp/H5 构建 exit 0；本地 SQLite+真实 API 19/19；浏览器端 UI 流程因浏览器 SDK capacity 不可用未测、窄屏未测，见 2026-12-10 记录 |
| AI-01 | V1.1 方案已定稿并回读 / GPT Chat | docs/ai-01-design@e3bbf29（独立文档，未合并） | [专项方案](https://github.com/jisoonei/StudyFlow/blob/e3bbf29/docs/AI_COMPANION_V1.1.md)、[路线图 §16](https://github.com/jisoonei/StudyFlow/blob/e3bbf29/docs/ROADMAP.md#16-ai-学习搭子独立专项2026-12-10)；0元优先、GLM免费候选、用途约束、降级 | AI-02 可认领；公开应用许可/连通性/真实限额待验；无真实调用、无付费、无部署 |
| AI-02 | 暂缓，移动端修复后由 GPT Work 认领 / L3 | 生产后端精确 SHA 待核对；网页 main@69cdb36；参考独立方案 e3bbf29 | 仅契约、Mock适配、默认关闭、权限/用途/额度/幂等/熔断；不改UI、不调用真API | 独立分支与本地测试；生产基线不明则仅隔离原型；验收后再推进 AI-03/04；未授权部署或合并 |
| F2-FREEZE / MINIAPP-PREP | F2 已冻结 / — | main@69cdb36；feature/backend@863a7df | F2 不改 UI、不加功能、不新增付费资源 | 备份双链路与巡检已补齐；小程序只做本地 UI 适配，不接真实后端 | 见 F3-00 / F3-01 |
| REMINDER-PUSH | 待后端方案 / 未认领 | feature/backend | 账号级提醒持久化、调度、Web Push/小程序订阅授权与跨设备幂等 | 不在#16实现；待契约、权限、费用及部署评审 |

### 待核对的历史状态

以下保留原执行者及未闭环内容，按相关任务核实，不能据此重复发布。

| 编号 | 状态 / 执行者 | 目标与基线 | 范围 / 依赖 | 下一步 |
|---|---|---|---|---|
| F2-05-QA | 隔离与编辑补齐，累计修复待联合回归 / Trae（L3） | qa/f2-05-a-regression@90bd1b6；后端@12ec0d2 | 账号隔离、失败计时恢复互斥、跨标签 token 会话绑定、任务编辑、旧数据 C 方案 | Chat 复审 90bd1b6；真实后端 API/浏览器双账号通过；真机统一后测；不合并、不发布 |
| F2-06 | 前端已提交、后端注册规则已同步 / GPT Chat + Trae；待联合验收 | ui/f2-06-login@31da5d5；后端 feat/f2-06-registration-rules@467acd7 ← feature/backend@12ec0d2 | 桌面左表单右品牌，Logo局部去白底；新注册用户名1–10码点、密码8–16码点含ASCII字母数字，旧登录兼容；后端同规则落地，已有账号不受影响 | #22 草稿；Pages成功；Vercel成功；[预览](https://20197215.studyflow-bpt.pages.dev)；后端 pytest 42 passed；Mock注册规则协调、真实网页/真机及前后端联合回归待做；不合并不发布 |
| F2-07 | 对话状态重构已提交 / GPT Chat；待验收 | ui/f2-07-companion-lite@f0c6119 ← a803d59 ← ui/f2-06-login@31da5d5 | 统一限宽工作台/身份栏/输入区，助手正文、用户短气泡、紧凑回合及滚动优化；原水獭/A1/业务请求不变 | #23 草稿；Pages成功；Vercel成功；[预览](https://7a0c33d7.studyflow-bpt.pages.dev)；代表性Chromium36/36；真实应用/真机待测；QA需独立审查，不合并不发布 |
| F2-05-QA-T | Chat 定向复审通过 / 待联合回归 | qa/f2-05-a-regression@90bd1b6 ← 5755d79 ← be80dba | 失败恢复遵守全局计时互斥（不覆盖/不双计时）；跨标签旧页面绑定会话 token，登出不清理新账号共享凭据；任务编辑保留 | 90bd1b6；accountIsolation 含故障注入通过；tsc/build 通过；真机统一后测；不合并、不发布 |
| F2-INTERNAL-RELEASE | main已合并 / 内部测试；生产Pages in_progress | main@2690b96 ← 3b829e8；QA@90bd1b6 + #23@f0c6119 + #24@821dbd1 | #25已合并；195 blob核对、预览Pages/Vercel构建通过；A版保留、后端分支不变 | 生产Pages in_progress；生产Vercel success；Workers in_progress；正式域名实测、整站typecheck/E2E、真实后端/MySQL/真机待验 |
| F2-06-MOCK | Mock 注册规则已同步 / GPT Chat；待联合回归 | ui/f2-06-mock-registration@821dbd1 ← qa/f2-05-a-regression@5755d79 | register 复用 #22 同一规则模块；拒绝非法注册后不写账号；旧 login 不变 | #24 草稿；隔离方法13/13；完整模块测试已提交尚未运行；不合并不发布 |
| F2-05-1 | 用户验收通过 / 技术联合回归待做 | ui/f2-05-1-layout@09206fd ← b347742 ← ui/plan-collections@37897f4 | 计划左右双区、历史标题主导/纯文字信息/右侧时长；A1及业务不变 | #17 草稿；Pages/Vercel success；[固定预览](https://ceccb61e.studyflow-bpt.pages.dev)；代表性布局90/90；真实应用/独立typecheck/真机待测；不合并 |
| F2-05-2 | 用户验收通过 / 技术联合回归待做 | ui/f2-05-2-reminders@7e4ec9d ← 4f24e39 ← ui/f2-05-1-layout@09206fd | 四类提醒联动；统一表单/选择器/调度时间校验；原业务/A1不变 | #18；Pages/Vercel success；[修复版预览](https://b2774088.studyflow-bpt.pages.dev)；远端校验规则1440合法+9非法通过；真实表单、整站typecheck及新增完整测试待跑；不合并 |
| F2-05-3 | 用户验收通过 / 技术联合回归待做 | ui/f2-05-3-companion@af17b5c ← 6d79a05 ← ui/f2-05-2-reminders@7e4ec9d | 双栏聊天/工具、统一输入区、真实复盘数据卡、窄屏工具折叠；原功能/A1/素材不变 | #19 草稿；Pages/Vercel success；[固定预览](https://12a46a22.studyflow-bpt.pages.dev)；隔离布局44/44；真实应用/整站typecheck/真机待测；不合并 |
| F2-05-4 | 用户验收通过 / 技术联合回归待做 | ui/f2-05-4-transition@da9bd37 ← ui/f2-05-3-companion@af17b5c | 统一轻渐显/微位移、取消叠加页头动画、减少动效兼容；A1/路由/计时/API不变 | #20 草稿；Pages/Vercel success；[固定预览](https://e7abf92c.studyflow-bpt.pages.dev)；模块测试及隔离浏览器28/28；真实整站/真机待测；不合并 |
| F2-05-4B | 用户未选用 / 对照分支留档 | ui/f2-05-4-transition-b@b335121 ← ui/f2-05-4-transition@da9bd37 | 仅参数65%/8px/260ms及测试文档；A版不变 | #21 不纳入发布候选；保留 b335121 供复查；不合并、不删除分支 |
| F2-04-R | 待用户验收 / GPT Chat | ui/plan-collections@37897f4 ← 0bc1917 | 提醒管理页、单次/重复、持久待确认/稍后、通知音测试；本机存储兼容 | #16；Pages success；Vercel success；Workers failure；纯逻辑测试通过；真机通知/全站typecheck待测 |
| F2-04-A1 | 用户已验收 / GPT Chat | ui/plan-collections@0bc1917 | A1 全站普通底面定稿；锁定三项色值及原保护项 | #16；Pages success；Vercel success；Workers failure；待最终技术验收/发布授权 |
| F2-03 | 待用户验收 / GPT Chat | ui/plan-collections@8b519fd ← 25e7f03 | 四类18项实时成就、两项首页代表目标、完整成就弹窗及会话提示 | #16；Pages/Vercel success；Workers failure；纯统计测试通过；永久解锁待后端 |
| F2-R | 用户已验收 / GPT Chat | ui/plan-collections@25e7f03 ← ace07d4 | 八项响应式与交互修订；原计时/记录操作/资料保存代码不变 | #16；Pages in_progress；Vercel success；真机键盘、整站浏览器、独立typecheck待测 |
| F2-02 | 用户已验收 / GPT Chat | ui/plan-collections@ace07d4 ← 7e591c6 | 专注大计时盘/考试卡/个人信息纵排；核心计时及导航不变 | #16；Pages in_progress；Vercel success；真实浏览器与独立typecheck待测 |
| F2-01 | 用户已验收 / GPT Chat | ui/plan-collections@7e591c6 | 新建任务/集合及集合入口浅紫默认、深一阶 hover | #16；Pages in_progress；Vercel success；不合并 |
| F2-04-H | 用户已验收 / GPT Chat | ui/plan-collections@7e591c6 | 历史概览四色、分类/日期/记录边界、来源及时间标签；分析不变 | #16；真实浏览器及独立typecheck待测 |
| F1-02-RELEASE | 已发布，待生产实测 / GPT Chat | main@3b829e8 ← PR #15@727d594 | 已保留原侧栏与其余修改；[PR #15](https://github.com/jisoonei/StudyFlow/pull/15) | Pages 发布成功；[部署检查](https://dash.cloudflare.com/?to=/2159e5682d1b64573581f6d56d2f4fb1/pages/view/studyflow/25b54a8a-aad2-4bda-8cf3-ce942d259e8d)；完整整站/独立 typecheck 未测 |
| F1-01 | 待验收 / 原开发者；GPT Chat 已执行授权发布 | main@3ce90c9（PR #9 头 a03be90，PR #6 已合并） | 学习面板、独立小窝、头像直编、手机更多 | [PR #9](https://github.com/jisoonei/StudyFlow/pull/9) 已合并；Pages 检查成功，生产交互/真机未复验；回退点 d3a225d |

### 已完成与历史待核

- ECS-SEC-01、ECS-HARDEN、F2-CLOSE、F2-BETA-DEPLOY 见[完整原表与过程记录](archive/HANDOFF-56cf627.md)。安全脚本已通过 #28 合入 feature/backend，现场验收已完成。此合并未部署后端业务。
- 网站已接入真实 Beta 后端。main 与 feature/backend 的分支头不等于线上精确部署版本。涉及发布时另查部署证据。
- 保留原表中尚未逐项复核的 F1/F2 条目，不能根据旧状态自行合并、重发、替他人签收或释放任务。表内时间较早的待办先对照 PR、后续验收与发布记录。

- 未登记不代表没有工作。首次接入还需核对相关未合并 PR、远端分支及本地未提交/未推送内容。完成/撤销后移出表并记结项，未闭环依赖留行。版本状态仅为最近核验快照。

## 1. 工作分配及风险等级

| 等级 | 范围 | 优先执行 | 最小交付 |
|---|---|---|---|
| L0 | 未定稿讨论、只读分析 | GPT Chat | 无实际变更不提交；正式决策有变化才记 |
| L1 | 文案、颜色、局部布局等低风险改动 | GPT Chat → Trae | 相关核对、针对性测试、简短批次记录 |
| L2 | 学习面板、计时、统计等功能模块 | GPT Work → Trae | 依赖核对、模块测试、受影响文档更新 |
| L3 | 权限、数据、迁移、接口不兼容、架构、重大上线 | GPT Work → Trae | 全面相关依赖核对、回归、恢复方案与必要阶段归档 |

按影响而非行数分级；不确定则提高等级。重要任务优先 Work，Work 额度不足由 Trae 接续；Chat 负责日常、设计、轻量修改、GitHub 管理及授权部署，能完成不必切换 Work。不固定前后端分工，不再将 Codex 作为计划执行者，历史记录保留原署名。

## 2. 开工与接续：最少读取

1. 在会话首次开工、恢复、切换目标或出现外部变化时，核对本地状态（可用时）、目标远端 SHA、共享簿 SHA、相关任务/PR/依赖。首次接手读取有关未闭环事项和最近验证点；后续按上次核对 SHA 查增量。记录账簿 SHA 与业务 SHA，二者不可混用。
2. 同一连续任务且基线、规范和依赖未变，复用上下文，不逐条消息重读。仅打开影响范围所需的产品、设计、契约、迁移、部署文档及代码；不默认扫描全仓库。缓存缺失、SHA 不一致、历史分叉或远端不可读时，重新核对必要范围，不把旧副本当最新。
3. 实际写入前在本页登记唯一编号、执行者、实际基线、目标/工作分支、拟写范围、依赖与状态，确认远端登记成功。只读调查或未定稿讨论无需认领；登记失败只做独立调查/隔离草稿。一次认领可覆盖同一批准范围内的一批修改。
4. 检查文件及语义重叠（字段、单位、日期口径、缓存、权限、迁移、图层锚点、资源名）。冲突以先成功登记的有效任务优先，后者协调或拆分；不替他人签收，不自动释放过期任务。

## 3. 执行与验证：批次化、按风险

- 在实际目标的独立工作分支实施；不得把账簿分支合进业务分支。不得强推、改写共享历史或覆盖他人改动。
- 一批范围一致的微调集中提交/记录；关键提交、范围变化、暂停/额度中断、移交、合并、预览、上线、回退等状态变化及时记录，可将同时发生的事件合并成一条。不能因批次化而丢失可恢复点。
- 提交/合入前刷新有关远端版本及协作簿，未变化则不重读全文；变化只查相关增量。用目标差异及实际合并结果确认兼容性。已有可信测试仅在代码树、依赖、环境与覆盖范围适用时复用；发生变化补测相关范围。L3 不跳过必要回归、迁移/安全验证；静态检查不冒充浏览器、真实服务或生产测试。
- 契约变更先更新契约，确认兼容、迁移顺序及恢复点；未适配时保留兼容或暂停冲突部分。影响他人时标记关联任务与待适配项，保留执行者，接续人自己核验。
- 产品正式上线、费用、正式数据处理、规则修订仍需用户明确授权。预览、验收、合并、上线分别标识；不得因 HTTP 200 或触发构建就宣称新版功能已验收。

## 4. 增量交付与并发保护

- **谁修改谁记录，谁接续谁核对。** 每批实际修改至少有可追溯记录，说明原因/行为、基线→产出 SHA、范围、影响/失效假设（如有）、验证及未测项、状态、恢复点和下一步。用 commit/PR/测试链接替代长篇代码复述。普通任务建议 3–8 行，复杂任务可链接详情。
- 只在实际变化时更新对应需求、品牌/资产、API、数据库、部署文档；新资产记录版本、路径和引用。无实际变更不制造提交。阶段完成、重大版本或不可从 Git 恢复资料才做必要备份/完整归档，日常不重复 ZIP。
- 共享登记只写 collab/ledger 上本文件；GitHub 内容 API 用刚读到的 blob SHA；Git 用最新远端独立工作树普通快进。表与对应日志同一次提交。规则/历史结构修订走独立 PR，确认最新基线且无冲突才合并。被拒绝先重读、合并自己的增量再提交，禁止盲重试。写后回读验证。若接口只支持整文件写入，在工具端保留原文并做局部替换，不让模型重写历史。
- 中断记未推送位置、可恢复版本及下一步；移交保留原记录。回退记反向影响。测试失败/未测/待授权如实标明；交接文档不会主动通知运行中的 Agent。
- 本页建议 ≤150 行（不硬截断未闭环事项）；超过或达到里程碑时将旧已记录历史迁入带版本的 archive，保留链接及 Git 历史，不删除未闭环状态。迁移前后核对原文/记录完整性。日常只读本页，不默认读 archive。

## 5. 文档职责与长期底线

- 本页维护当前状态、任务及最新协作规则；AGENTS.md 提供工程、安全和操作边界。项目决策、路线图、接口契约在 [feature/backend/docs](https://github.com/jisoonei/StudyFlow/tree/feature/backend/docs)；设计/素材以对应版本原始文档为准。按实际任务选择分支及版本，不新增重复的事实源。
- 网页与小程序共用 API/数据库；不降级既有功能；study_events 唯一时长来源；API、clientId、时间戳、软删除、Alembic 迁移等按现行技术契约。密钥、真实用户数据、可专利未获准公开内容不得提交公开仓库；原有费用、知识产权和生产授权规则不变。
- 实时仓库/部署证据优先于过期记录；批准的需求与规范决定目标，实际代码不自动推翻需求。GPT 记忆仅辅助，不替代核验。

## 最近记录

### 2026-12-13 · B1-ENV · GPT Work 提交审阅
- 后端 [#29](https://github.com/jisoonei/StudyFlow/pull/29) 481856b、前端 [#30](https://github.com/jisoonei/StudyFlow/pull/30) 036d84a 更新工程入口与分级授权。共享簿 [#31](https://github.com/jisoonei/StudyFlow/pull/31) 802baca 保存 56cf627 完整原件，原表 35 项保留 31 项，4 项转索引。保留 F2-MOBILE-01/02、AI-02 暂缓、F3-03A 和现有五节规则。
- 备份校验与隔离演练通过，远端文件回读一致。均未合并、未部署，业务代码不变。若弃用直接关闭草稿。合并前如有新日志须保留，禁止以快照覆盖当前共享簿。

### 2026-12-13 · F2-MOBILE-01 修复候选交接 · GPT Chat
- fix/mobile-overlay-compat@a3b996d，基线 main@69cdb36，两个提交仅改 src/frontend/src/components/ui/sonner.tsx 和 src/frontend/src/index.css；Toast 使用已有 A1 #FCFAFF/#49345F/#E6DAF5，普通 Dialog/AlertDialog 加不透明 fallback，排除 desk-receipt。仅静态核对，成就透明根因仍待实机确认；未跑构建、未预览、未合并、未发布。后续 Work/Trae 按认领协议补 PC/微信 H5 真机（任务完成 Toast、专注短时确认、成就、集合/普通确认弹窗，检查计算样式和层级）；仅证实问题才继续修。F2-MOBILE-02 独立执行，避免改到 AI/F3，用户确认后再决定发布。

### 2026-12-13 · B1-ENV · GPT Work 认领
- 已获准分级执行。备份与隔离回退验证通过。本轮仅修订工程入口和整理交接记录，按独立 PR 提交，保留协作分工、合并、发布、费用与安全约束。不接管移动端或 AI 工作。

### 2026-12-13 · 移动端体验优先修复 · GPT Chat
- 用户报告微信 H5 完成任务/成就弹窗透明叠字、后台久置被回收、浏览器入口不便。main@69cdb36：PlanPage 完成提示使用 Sonner，sonner.tsx 直接把 OKLCH 数字三元组 var(--popover/foreground/border) 作为 CSS 颜色，静态确认无效；普通 Dialog/AlertDialog 已有 A1 实色规则，成就弹窗依赖 compact-dialog.css，真机根因未复现。先独立修正 Toast 颜色，核验实际弹窗背景/层级，不改其他配色或小窝纸质小票。
- PlanPage 与 FocusPage 的活动计时和 timer.ts 互斥仅模块 Map，刷新/进程回收丢失；现有时间戳算法可复用。F2-MOBILE-02 由 Work 先核对持久化、冷启动认证、同账号双标签互斥、保存中的快照与固定幂等键、任务完成400后回查、倒计时到点封顶、暂停/正计时异常间隔确认；不因恢复重复写 study_events；存储失败明确提示。F3-03B 同步采用相同恢复语义，避免重复实现。手机入口优先推进小程序；可评估浏览器添加桌面快捷方式/PWA，非后台保活方案，不新增云资源。
- F3-03A 已实现待验收，优先补 H5 窄屏/真机可行范围，F3-03B 接续恢复设计；AI-02 暂缓至移动端关键修复验收。未修改线上、未操作 ECS、未新购资源。

### 2026-12-10 · F3-03A 实现完成，待验收 · Trae
- 认领并开工：回读本簿 `collab/ledger@0981f57`（首个读取为本簿 e8f1723，追平至 0981f57 后写入），基线 feature/backend@de9af6f，独立分支 [feat/f3-03a-miniapp-plans@d602805](https://github.com/jisoonei/StudyFlow/commit/d602805)，仅改 miniapp/src 9 个文件（+781/−13）；未合并不部署，网页/后端/main 未动。
- 范围落地：计划页待办/已完成切换、集合筛选 chips、任务新建/编辑/删除（已完成只读）；科目页仅查询/新建/删除（不造编辑接口）；集合页查询/新建/行内重命名/删除，删除后提示任务转未分组；专注页展示关联任务并禁用开始按钮（A 阶段不计时、不写 study_events、不改完成状态）；删除 H5 上会卡死自动化的 Picker，改页面内 chips。
- 会话隔离：client 请求发出时快照 token，响应返回后 token 已变则抛 stale 并静默丢弃；401 仍仅清对应会话并广播登录失效。
- 验证：`npm run typecheck`、`build:weapp`、`build:h5` 均 exit 0（H5 webpack 2 条警告，非失败）；本地 uvicorn + SQLite(`%TEMP%\sf-f303a.db`) + 静态 H5，真实 API 脚本 19/19：科目/集合/任务查询-新建-回读-编辑-删除、按集合筛选、集合删除后任务 collectionId 为 null、已完成任务 PUT 400、B 看不到/改不了/删不了 A 任务（404）、无效 token 401、刷新后回读。
- 未测：浏览器端 UI 全流程（3 次浏览器会话均报 `Browser SDK operation capacity is unavailable`，环境阻塞，非应用报错）、空态/失败重试的真实交互、窄屏真机、微信开发者工具与真机；H5 仅验证过登录后计划页渲染与任务显示。
- 回退点：d602805 之前为 de9af6f，删除该分支即恢复；无迁移、无数据变更、无线上资源。
- 下一步：待用户/复审安排后补浏览器端与窄屏验证；F3-03B（计时与完成记账）另行登记验收。不合并、不部署。

### 2026-12-10 · AI-01 V1.1 定稿 / AI-02 开工交接 · GPT Chat
- [独立设计分支 e3bbf29](https://github.com/jisoonei/StudyFlow/tree/e3bbf29) 已写入 docs/AI_COMPANION_V1.1.md 与 ROADMAP §16，均回读。原业务分支未修改，未合并；F3-03A 保持原登记。0元替代前30元预算建议；GLM-4.7-Flash 官方当前免费，免费服务可调整/终止；学校仅授权研发；腾讯体验候选未领取。未核实账户权限、真实连通性、实际配额及公开使用合规，未使用密钥或调用模型。
- AI-02 由 GPT Work 回读方案、自行认领；先核对生产基线和重叠任务，再在独立分支只实现 Mock、统一契约、默认关闭、限流/用途/预算/幂等/降级及定向回归。不要从含未部署 F3 的树直接发布；生产 SHA 无法核实时仅隔离原型。用户私下配置受限密钥及真实调用、ECS、付费资源、正式发布均另行授权。后续数据联动/网页接入分别验收；保留现有视觉与小窝，成长体系后置。

### 过往记录

[按原顺序查阅完整交接簿](archive/HANDOFF-56cf627.md) · [原始提交及原路径链接](https://github.com/jisoonei/StudyFlow/blob/56cf627d7f708a2e6a97d1b56b4d8c8ed3440c64/docs/HANDOFF.md)

## 历史档案（按需读取）

- [v2.0 迁移前完整交接簿](archive/HANDOFF-before-v2-20261207.md)：全部原任务、日志及规则保留；旧状态仅作追溯。
- [2026-12-02 及以前档案](https://github.com/jisoonei/StudyFlow/blob/040cd61b311446431fc5e4e8ad4de21a40a5a641/docs/HANDOFF.md)：旧目录分工及开场流程已废止。
