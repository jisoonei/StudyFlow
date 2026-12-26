# StudyFlow 共享交接簿 · Co-work v2.0

**用户已批准；适用于 GPT Chat、GPT Work、Trae 及任何接续 Agent。** 本页是唯一实时协作入口： [collab/ledger:docs/HANDOFF.md](https://github.com/jisoonei/StudyFlow/blob/collab/ledger/docs/HANDOFF.md)。旧分支 AGENTS.md、README、交接副本中的冲突流程以本页最新授权规则为准；其中未被修订的技术、安全、知识产权、费用和发布权限约束继续有效。协作分支代码是历史快照，禁止据此开发、合回业务分支或发布。

原则：每次实际修改必记录，按需读取、增量更新、分级测试、阶段归档；同一事实只维护一次，Git/PR 保存代码差异，不重复抄写。规范修订需明确授权并走独立文档 PR。

## 当前状态与进行中任务

| 编号 | 状态 / 执行者 | 目标与基线 | 范围 / 依赖 | 下一步 |
|---|---|---|---|---|
| FLOW-26-P2 | GPT Work 微信本地测试包已交付 | feature/focus-23@52c658d，未改代码 | 9 页 5 栏，开发测试 AppID，直连 ECS，域名校验开启 | 待测试号 request 域名、真机预览、正式主体 AppID 确认；未上传微信 |
| FLOW-26-CF | GPT Work 已关闭冗余 Worker 预览构建，刷新确认 | 60b2491 → Cloudflare studyflow 设置 | 生产构建原已禁用。保留 Git 连接、Pages、业务分支和现网 | 正式登录页和 API health 通过。旧红叉保留；用本条登记提交检查新触发情况 |
| FLOW-26-P1 | GPT Work 已发布 API 和 Web | #100 → #99 → feature/focus-23@52c658d，b226；[网页 #101](https://github.com/jisoonei/StudyFlow/pull/101) → main@4b6427d | Pages 正式成功，线上资源 index-C71EluU1.js，回滚式写入验证通过 | 待登录态跨设备实测、微信真机。推送关闭，无外部模型 |
| FLOW-26-P0 | 已随 P1 上线 | #100 → #99 | 事项统计、清空回执与冲突重试 | 旧 Workers 失败见 FLOW-26-CF |
| FLOW-26 | Web/API 已随 P1 上线，小程序未发布 | feature/focus-23@0aa80c8 → [#99 feature/flow-26@9ce2b09](https://github.com/jisoonei/StudyFlow/pull/99) · CI 51592008639、51926771334 成功 | 双端区间联动，miniapp 日程三方合并，chat 历史 30 条与事项时长追问（无外部模型），push 默认关闭。后端 89、小程序 43、SQLite 升级 7 条、Web 1360/390/320、H5 320、微信编译。离线预览 StudyFlow-FLOW26.html 已验 | 待 VAPID、微信正式凭据与模板、域名、真机送达验证。回退停 worker、回原服务保留新增表 |
| ITEM-25 | GPT Work 已获授权并发布 ECS 与网页，微信未正式发布 | [#97 0aa80c8](https://github.com/jisoonei/StudyFlow/pull/97) [#98 main f61acfa](https://github.com/jisoonei/StudyFlow/pull/98) · CI 51586983505 | 香港 ECS 16 表事务备份及 SHA256 已验，b22300000001 → b22500000001 新增 subjects.archived，行数/时长/触发器一致。sf-item25:bf15575 五文件摘要匹配，原 DB 未重建。应用事务双待办 75 分钟、重试、归档和回滚通过。HTTPS、401、CORS 通过。正式域名 index-v7rHBIYD.js 事项标记通过 | 回退先还原 #98，按 /home/studyflow/release-item25-bf15575/previous 恢复旧 compose sf-item23:c1225a0，仅重建 backend 并 reload nginx，保留新增列和原卷；同目录 pre.sql.gz。小程序 39 项、H5 320、微信编译通过，待正式 AppID、域名校验、真机及发布 |
| FOCUS-24 | GPT Work 网页已部署，小程序待正式配置和真机 | [#94 76d7a6f](https://github.com/jisoonei/StudyFlow/pull/94)、[#95 1af32eb](https://github.com/jisoonei/StudyFlow/pull/95)、[#96 d3e4802](https://github.com/jisoonei/StudyFlow/pull/96) | 首页去重、事项名、书桌、统计起点同步与微信发布检查 | 微信游客包 FOCUS24 已生成，提醒和倒数日仍为小程序本机数据 |
| ITEM-24 | GPT Work 网页已上线，小程序待正式上传 | [#92 a08362b](https://github.com/jisoonei/StudyFlow/pull/92)、[#93 90c75cc](https://github.com/jisoonei/StudyFlow/pull/93) | 双端统计按同名合并、色号按名称固定、原始明细保留 | 无 API 或数据变更 |
| ITEM-23 | GPT Work 网页和 ECS 已发布，小程序待正式上传 | [#90 a89261f](https://github.com/jisoonei/StudyFlow/pull/90) · [#91 main@0e1d34d](https://github.com/jisoonei/StudyFlow/pull/91) | 事项统计、固定色组、归档恢复、日期切换 | 微信开发包已验证，缺正式 AppID 和上传授权 |
| FOCUS-23 | GPT Work 网页、香港 ECS 生产已切换 | [#89 main@be75024](https://github.com/jisoonei/StudyFlow/pull/89) · [#88 后端及小程序 f642b14](https://github.com/jisoonei/StudyFlow/pull/88) | 集合、计时、书桌、历史、日期、迁移 | 微信游客包已生成，待正式配置及真机，详见最新记录 |
| CLOUD-20 | GPT Work 网页云同步隔离通过 | #87@2f6e884 ← #86 | 学习提醒、倒数日、统计起点 | 待正式授权和发布，小程序未接 |
| WEB-STATS-20 | GPT Work 网页实现与隔离验收通过 | #86@4708641 ← #85 | 累计区间、科目分布、自由专注归科及重试 | 待真实联调、未合并未部署 |
| PREP-20 | GPT Work 修订及本地验收完成 | #85@ec2cac3 | 专注统计、两端命名与 N2 | 待联网真机，未合并未部署 |
| RELEASE-17 | GPT Work 第一阶段技术收尾通过 | [#83@f222d01](https://github.com/jisoonei/StudyFlow/pull/83) | 正式备份隔离恢复、迁移、回退、联调、独立候选部署 | 微信真机及正式切换另行安排，未合并、未发布 |
| MINI-GUIDE-17 | GPT Work M 开发与模拟验收通过 | [#84@cf03f6d](https://github.com/jisoonei/StudyFlow/pull/84) ← #83 | 科目引导、归科回执、微信登录与同步说明 | 待用户自填 AppID 真机走查，未发布 |
| MINI-UX-L | L 游客包已有，隔离联调完成 | 保留 K 版，后续验证用最新整合版 | 科目关联、首页学习提醒与倒数日摘要 | 待微信真机验收 |
| PERF-B2 | GPT Work L3 隔离验收完成 | [后端 #78](https://github.com/jisoonei/StudyFlow/pull/78)@e8c3b42 ← #76；[Web #79](https://github.com/jisoonei/StudyFlow/pull/79)@034c295 ← #77 | 普通任务与服务端提醒重试去重、版本冲突、完成重试 | 双草稿未发布，待迁移整合与现场验收 |
| PERF-17 | 性能优化与现场验证完成 | #83 包含 #82 | 隔离压测见 PERF_17，生产仍运行旧版 | 原迁移权限阻塞已在 RELEASE-17 解决，禁止旧库直接启动迁移 |
| SYNC-17 | GPT Work 两项修复隔离验证通过 | #82@0885255 ← c9eae6b | 小程序待办去重和版本冲突 | 待合入与真机验收 |
| VAL-16 | GPT Work 隔离验证完成 | c9eae6b | 三路升级、逻辑恢复通过，旧接口复现重复及覆盖 | 小程序修复见 #82，未发布 |
| INT-16 | GPT Work 分支整合完成 | feature/integration-16@c9eae6b | #80 + #81 + #79 + #74 | 未合入正式分支、未部署 |
| B2-L | GPT Work 隔离联调完成 | #80@edfcef3 + #81@475d0c9 | 后端 CI 4/4，L 游客包已存 | 待微信工具和真机，未部署 |
| B1-WEB | GPT Work 双端隔离联调通过 | [Web #77](https://github.com/jisoonei/StudyFlow/pull/77)@2bfc53a 与 [后端 #76](https://github.com/jisoonei/StudyFlow/pull/76)@104acb4 | 首页摘要开关默认关，旧端回退已验 | 待 ECS 实测、B2，未合并发布 |
| PLAN-16 | GPT Work 近期计划已更新 | #74、#75 沿用 CHAT-16，#76 沿用 PERF-B1 | 当前只做 Web 对话验收，随后后端收尾 | 真实 AI、微信发布另候条件 |
| QA-16 | GPT Work Web 定向复测完成，独立盲测待验 | #74@f7380a4，替代 CHAT-16 的 Web 版本 | [24 条首测与追加记录](https://github.com/jisoonei/StudyFlow/blob/f7380a4/docs/QA-16.md) | #75 未同步，未合并发布 |
| CHAT-16 | GPT Work 双端草稿已更新，待验收 | #74@ee3e20f 和 #75@edb0c91 | 口语查询、预算、多科与追问，待独立盲测及微信真机 | 未合并未发布 |
| PERF-B1 | GPT Work 两阶段隔离验证完成 L3 | feature/backend@10f34f1 → [草稿 #76](https://github.com/jisoonei/StudyFlow/pull/76)@dd7a9dd | 67 项通过、CI 4/4，20 人混合 2100 请求零错误 | 30 人以上摘要超时延目标，待 ECS、客户端和 B2，未合并部署 |
| UX-DEC15 | GPT Work 草案待验收 | Web #74@1da5ac0、小程序 K #75@75a8a00 | WXSS、启动水獭、双端建议与连续追问，扩展表达仍有缺口 | 未合并、未上线 |
| PERF-B0 | GPT Work 隔离基线已测，现场待补 | Web 926f057、#69、后端 10f34f1 | 20 人突发 27/80 失败，B1 优先减小首页查询和连接占用 | 生产仅 GET，不扩容 |
| WEB-REL-03 | GPT Work 已正式发布并复核 | main@6360580 → [926f057](https://github.com/jisoonei/StudyFlow/commit/926f0574771a80845244daa644f67be87c7fdbe7) | #73 → #72 → main | 正式域名 7/7 匹配，API 健康 |
| WEB-PLAN-05 | WEB-REL-03 已发布 | #73@7d6e2f5 | 任务菜单和集合选择 | 未改后端 |
| WEB-CHAT-04 | WEB-REL-03 已发布 | #72 含 #73 | 下拉记录、紧凑表单及待办语句 | 替代 #71 |
| WEB-CHAT-03 | 已由 WEB-CHAT-04 取代，勿合入 | main@6360580 → [#71](https://github.com/jisoonei/StudyFlow/pull/71)@8ef98f1 | 左侧会话栏、全文搜索、分组与置顶改名 | 未合并未部署 |
| WEB-REL-02 | GPT Work 已上线并复核 | [#70](https://github.com/jisoonei/StudyFlow/pull/70) → main@6360580 | 首页双入口、任务草稿追问、本机历史 | 正式域名 7/7 匹配，未改后端 |
| WEB-CHAT-02 | 已通过 WEB-REL-02 发布 | #70@9819ace → main@6360580 | 网页学习搭子及移动入口 | 规则式对话，无模型调用 |
| MINI-REL-01 | GPT Work 隔离联合回归通过 | feature/backend@10f34f1 → [草稿 #69](https://github.com/jisoonei/StudyFlow/pull/69)@a0e2ade | 十批集成、云调用客户端、候选构建检查与文档 | 待微信环境和真机，未合并、未上传、未部署 |
| WEB-REL-01 | GPT Work 网页已上线并复核 | [#68](https://github.com/jisoonei/StudyFlow/pull/68) main@6c4af1b | 含 #43、44、46、49、50、51 网页增量。本机动作与只读复盘开启 | 对话直接建任务、真实模型、广告关闭，未改后端与小程序 |
| AUDIT-01 | 审计完成 | main@723e069、feature/backend@10f34f1、#65@a8baa98 | 67 PR、81 分支及发布依赖已核对 | 待正式配置预检与真机验收，未合并、未部署 |
| B1-ENV | GPT Work 已提 3 个文档草稿 PR，未合并 | main@69cdb36、feature/backend@de9af6f、collab/ledger@56cf627 | #29 后端、#30 前端、#31 交接归档；仅 AGENTS.md、协作入口与交接历史 | 合入前核对并发更新，main 可能自动发布，合并和发布分别确认 |
| ECS-SEC-01-ARCHIVE | 已合并归档 / GPT Chat（L3） | feature/backend@de9af6f ← fix/ecs-hardening@b40e61d | [PR #28](https://github.com/jisoonei/StudyFlow/pull/28)；合并前及合并后 CI success；合并树与安全分支无文件差异，仅4文件 | 现场三项 PASS 沿用；生产不变、未部署；回退点 266abf6（撤销合并，不强推） |
| F2-CLOSE | 已完成 / GPT Work | main@f89f82e + test/f2-final-joint@467acd7 | test/f2-close-mysql@e50cd80，21/21 通过，迁移往返通过 | Beta 按 F2-BETA-DEPLOY 阿里云 ECS 方案待授权；正式站保留 Mock |
| F2-BETA-DEPLOY | 已闭环 / Trae | main@69cdb36；feature/backend@863a7df | 阿里云 ECS 香港 47.83.154.10：mysql:8 + FastAPI + nginx；`https://api.linnai.online`；正式站已切真实后端 | 冒烟 16/16；pytest 42 passed；生产域名注册/写入/刷新/隔离 4 项通过；测试账号按精确名单清理（15→0，删前备份）；异地备份：服务器每日 03:15 + Windows 计划任务 `StudyFlow-DailyBackup` 10:30（StartWhenAvailable 开机补跑，LastResult=0）；巡检 cron 07:45；证书余 89 天 | ECS-SEC-01 只读验收已通过，无需 apply |
| ECS-HARDEN | 现场核心配置已通过，共享核验结果已归档 / GPT Chat（L3） | 与 GPT Work ECS-SEC-01 共用 fix/ecs-hardening@0555ff2 | 用户截图证实密钥登录、VNC studyflow 控制台、sshd -T/-C root/密码/交互均 no、公钥 yes、UFW active 默认拒绝入站，22/80/443；DB/backend healthy，HTTPS ok、备份存在、APT定时器启用 | 原预检阻塞已由 ECS-SEC-01 解决，用户确认三项通过，见最近记录；保留原执行者记录 |
| F2-05-QA | 隔离与编辑补齐，累计修复待联合回归 / Trae（L3） | qa/f2-05-a-regression@90bd1b6；后端@12ec0d2 | 账号隔离、失败计时恢复互斥、跨标签 token 会话绑定、任务编辑、旧数据 C 方案 | Chat 复审 90bd1b6；真实后端 API/浏览器双账号通过；真机统一后测；不合并、不发布 |
| F3-00 小程序接入调研 | 已选 B，暂不开通 / Trae | feature/backend@863a7df；ROADMAP §15.5 | 微信云托管 callContainer 路线已由用户选择；身份能力见 F3-01 | F3-04 再核实平台规则、可信入口及费用；开通/迁移另行授权 |
| F3-01 微信身份 | 复审通过，已合并 / Trae | feature/backend@5dc601f（merge 01dea40） | 信任边界、绑定会话化、唯一约束/FK/并发、MySQL 往返 | 默认忽略 X-WX-OPENID（需 `WECHAT_CONTAINER_TRUSTED=true`）；bind 仅绑当前账号、无 replace、越权 409/422；`unique(user_id,provider)`+`utf8mb4_bin`；pytest 56 passed；MySQL 8 迁移往返与约束核验通过 | 未部署（线上仍无该表）；云端联调前需再验公网头伪造隔离 |
| F3-02 小程序骨架 | 基本验收通过并修复，已合并 / Trae | feature/backend@266abf6（merge 1eae416 ← 9fc05ba） | Taro 4.3.3 + React + TS；四 tab + 登录分流；公共组件；契约与资产复用 | tsc/weapp/h5 全通过；H5 实测分流选择区、密码登录自动进首页、失效 token 401 清会话回登录页；`.npmrc` 固化 legacy-peer-deps | 已合并；F3-03A 见新登记；未部署、未开云托管、未改网页 |
| F3-03A | 已集成，H5 补验通过，未提审 / Trae + GPT Work | #36 → feature/backend@d993f21 | 计划页、科目与集合管理、关联入口及账号隔离；仅 miniapp/ | 继续真机验收与 F3-03B，不发布半成品 |
| AI-01 | V1.1 方案已定稿并回读 / GPT Chat | docs/ai-01-design@e3bbf29（独立文档，未合并） | [专项方案](https://github.com/jisoonei/StudyFlow/blob/e3bbf29/docs/AI_COMPANION_V1.1.md)、[路线图 §16](https://github.com/jisoonei/StudyFlow/blob/e3bbf29/docs/ROADMAP.md#16-ai-学习搭子独立专项2026-12-10)；0元优先、GLM免费候选、用途约束、降级 | AI-02 可认领；公开应用许可/连通性/真实限额待验；无真实调用、无付费、无部署 |
| F3-03B | 复审通过、已集成 / Trae + GPT Chat | #42 → feature/backend@10f34f1（head 78119cf） | 仅 miniapp/ 5文件；原专注/恢复/记账契约不变 | PR CI 49136628018 四项success；复用Trae API16/16、320px与断网/丢响应15/15、weapp/H5/tsc；真机留F3-04/05；未部署 |
| AI-05D-REPLY | GPT Work / 离线回复演练通过 | #59@0c5be0c → [#60](https://github.com/jisoonei/StudyFlow/pull/60)@5846b8b | 9 项双时区、额度回归与联合脚本通过 | 不含真实自由文本评测，无外发未部署 |
| AI-05D-QA | GPT Work / 离线预占演练通过 | #52@0ab2304 → [#59](https://github.com/jisoonei/StudyFlow/pull/59)@0c5be0c | 临时 SQLite 9 项连续三轮、每轮四组八进程 | 无真实模型、无部署、未合并 |
| F3-AI-QA | GPT Work / 隔离联验及恢复演练通过 | #48@ec95d8f → [#58](https://github.com/jisoonei/StudyFlow/pull/58)@a48efbc，联合 #52/#57 | SQLite 64 项、三宽度、双通道，保留微信 77、独立盲测及生产恢复核验 | 未合并、未部署、未调用模型 |
| M-01-QA | GPT Work SQLite 隔离通过 | #66 → Draft #67@79a68de | 中断、多进程竞争、跨日重放 | MySQL 8 待实测，未部署 |
| M-01-PREP | GPT Work 隔离候选完成 | #48@ec95d8f → Draft #66@50f0667 | 后端额度分账、预占、激励核销预留 | 默认关闭，无广告无真实调用，未部署 |
| AI-05C-M | GPT Work 候选完成，待统一验收 | #64 → Draft #65@a8baa98 | 本地安排、换项、复盘及隔离验证 | 常规默认关，无模型未部署 |
| F3-04I | GPT Work 双端回归通过 | #64@d16cd3a + main@723e069 | 临时 SQLite、H5 和网页双端 320/390 | 仍用 H 统一验收，不部署 |
| F3-04H | GPT Work 候选完成，待统一验收 | #63@20cf03e → Draft #64@d16cd3a | 本机日程、搭子联动、计时归属与前后台恢复 | 未合并未部署 |
| F3-04G | GPT Work 候选完成，待微信真机 | #62@a0dae8a → Draft #63@20cf03e | 网页同口径统计、时段、里程碑与足迹 | 未合并未部署 |
| F3-04F | GPT Work 候选完成，待微信真机 | #61@3463ff1 → Draft #62@a0dae8a | 同源书桌、全屏登录、五栏搭子与移动布局 | 未合并未部署 |
| F3-04E | GPT Work / 水獭体验包已构建，待用户及真机验收 | #57@74cb27a → [#61](https://github.com/jisoonei/StudyFlow/pull/61)@3463ff1 | 标准源码水獭、图标、月历；仅体验包有本机扩展 | 未合并未部署 |
| F3-04D | GPT Work / 本机体验包已交付，工具与真机待验 | #56@9e0068f → [#57](https://github.com/jisoonei/StudyFlow/pull/57)@74cb27a | 9 项 Node、320/390 H5 任务专注与回读、微信包静态检查通过 | 未开通、未合并、未部署 |
| F3-04C | GPT Work / 离线验证完成，正式 SDK 与真机待验 | #55@ea5d5fa → [#56](https://github.com/jisoonei/StudyFlow/pull/56)@9e0068f | Taro 类型、8 项测试、模拟调用、开发包构建通过 | 仍有四项发布阻断，未开通、未合并、未部署 |
| F3-04B | GPT Work / 单库应用层验证完成，真实通道待验 | #54@916b908 → [#55](https://github.com/jisoonei/StudyFlow/pull/55)@ea5d5fa | 绑定、双向读写、重试与切号通过，微信换码模拟 | 未开通、未合并、未部署 |
| F3-04 | GPT Work / 隔离双端联测完成，正式接入与真机待验 | #53@c5c0fc8 + main@723e069 → [#54](https://github.com/jisoonei/StudyFlow/pull/54)@916b908 | H5/网页双向任务、事件及重试，微信身份模拟 14 项通过 | 本地开发包阻断发布，未开通资源、未合并未部署 |
| F3-03C | GPT Work / H5、四项 CI 通过，待微信真机 | feature/backend@10f34f1 → [#53](https://github.com/jisoonei/StudyFlow/pull/53)@c5c0fc8 | 仅 miniapp/；首页、统计历史、资料和目标 | 未合并未部署，Trae 勿重复认领 |
| AI-02 | GPT Work 隔离原型完成，草案 #37 @2b28197 / L3 | feature/backend@d993f21 隔离原型；网页 main@723e069；参考 e3bbf29 | 仅契约、Mock适配、默认关闭、权限/用途/额度/幂等/熔断；不改UI、不调用真API | 独立分支与本地测试；生产基线不明则仅隔离原型；AI-03 联合 Mock CI 通过，见 #38；AI-04 待认领；未授权部署或合并 |
| AI-03 | 学习数据联动实现、AI-02/03 Mock 联合验收通过 / GPT Chat（L3） | feat/ai-02-mock@2b28197 → feat/ai-03-context@2e63e14；草案 #38 | 显式 plan/recap、当前账号及关联隔离、北京时间/单 SQL 一致快照、只读、幂等限额；相对 AI-02 增量7文件 | CI 49117388468 success；SQLite 106 passed、临时 MySQL 专项50 passed、迁移/HTTP/容器/前端通过；短期服务端多轮会话未实现；不合并、不部署 |
| AI-04 | 双分支 Mock 联合验收通过 / GPT Chat（L3） | 后端 feat/ai-04-session@649f5d0（#39）；网页 feat/ai-04-web@35c7551（#40） | 15分钟/6轮/账号隔离短期会话；现有学伴接入、显式上下文、取消/新对话、降级；本机显式开启 | CI 49118575263 五项 success，SQLite109/MySQL53，Chromium 联合通过；真实模型、生产基线与跨进程待验，未合并/未生产发布；AI-05 待认领 |
| AI-05 | GLM 隔离适配、离线验收通过；首次试验失败，脱敏诊断修复CI通过；第二次试验超时，第三次等待响应头超时；智谱初测结束，暂停接入，供应商试验暂停；V2.0 改为本地任务优先 / GPT Chat（L3） | feat/ai-05-glm@69096e4（#41），父 #39@649f5d0；网页 #40@35c7551 不变 | 固定免费模型、34合成场景、保守输入/输出/用量校验、本机手动3次初测；公共 chat 仍 Mock | 上一版本CI 49128478066 四项通过，SQLite138；当前CI 49129202665 success；3次预占全部保留；腾讯云TokenHub/百炼为待选方案；真实模型质量及实际账单待核；不合并、不部署、不充值 |
| AI-ARCH-21 | GPT Work 方案已归档并回读 | [V2.1](https://github.com/jisoonei/StudyFlow/blob/f6cfc60/docs/AI_COMPANION_V2.1.md) · [路线图 v1.6](https://github.com/jisoonei/StudyFlow/blob/f6cfc60/docs/ROADMAP.md#sf21) · [验收说明](https://github.com/jisoonei/StudyFlow/blob/f6cfc60/docs/ai-v21/README.md) | docs/ai-architecture-v2-1@f6cfc60，保留 V2.0 功能边界 | 仅设计，未开发、未合并、未部署 |
| AI-05-JOINT | GPT Work / 隔离联合回归完成，正式发布暂缓 | [后端 #48](https://github.com/jisoonei/StudyFlow/pull/48) ec95d8f（含 #45/#47）+ [网页 #49](https://github.com/jisoonei/StudyFlow/pull/49) 3a17a03（基于 #46） | 待核 ECS 实际版本、微信迁移边界、恢复点及真机和独立盲测 | 未合并未部署，现场指令待转发 |
| AI-05B3 | GPT Work 隔离联调完成 / L3 | feature/backend@10f34f1 → feat/ai-05b3-api@647d174 [#45](https://github.com/jisoonei/StudyFlow/pull/45)；#44@9f94474 → feat/ai-05b3-web@9b7add9 [#46](https://github.com/jisoonei/StudyFlow/pull/46) | 已评审并实现专用任务回执、回查、同键重试和本机启动；待真实 MySQL 并发与恢复、真机和盲测 | 默认关，未合并未部署 |
| AI-05B2 | GPT Work 隔离实现及回归完成 | feat/ai-05b1-local@a15fb52 → feat/ai-05b2-local@9f94474（草案 [#44](https://github.com/jisoonei/StudyFlow/pull/44)） | 既有待办与独立计时、暂停继续、提醒读回；B3 见上 | 双开关默认关，未合并未部署 |
| AI-05B | GPT Work B1 隔离实现与回归完成，B2 见上，B3 见上 | main@723e069 → feat/ai-05b1-local@a15fb52（草案 #43）；[V2.1@f6cfc60](https://github.com/jisoonei/StudyFlow/blob/f6cfc60/docs/AI_COMPANION_V2.1.md)，开发前核对最新基线 | B1 解析、澄清、只读与预填；B2 复用本机能力；B3 契约评审后幂等写入 | 80 条固定样本及另留盲测；明确≥95%，零错误写入、越权、重复记账、模型调用及扣次；不部署 |
| AI-05C | GPT Work / 异常回归通过，待独立验收 | #50 → [#51](https://github.com/jisoonei/StudyFlow/pull/51)@bb3f50e | 只读安排、复盘、鼓励及换项恢复，详见该分支 docs/AI-05C.md | 默认关闭，草稿未合并未部署，沿用 AI-06A 现场前置条件 |
| AI-QA-02 | GPT Work / 离线核验完成 | #51@bb3f50e → [#52](https://github.com/jisoonei/StudyFlow/pull/52)@0ab2304 | 现场只读工具、评分校验、源码包回退演练、AI-05D 离线演算 | 未独立盲测、未接模型、未上线 |
| AI-06A | GPT Work / 隔离发布准备完成，待现场、真机和独立盲测 | 863a7df → feature/ai-06a-c3@18d0485；#49 → [#50](https://github.com/jisoonei/StudyFlow/pull/50)@343e700 | 仅供旧 c3 基线评估，独立于 #48，不合并两条迁移 | 未部署未合并，AI-05C 另排 |
| AI-05D / AI-06B | 后置独立可选 / L3 | V2.0 §4 | 单一轻量模型，仅情绪支持、学习方法；限额/零费用、拒绝深度问答 | 6–10h估算，不阻塞网页或小程序；真实授权与质量另验 |
| AI-07 | 待小程序核心验收 / L2 | 复用本地学伴契约 | 小程序自然语言入口 | 4–6h估算，不阻塞核心提审 |
| M-01 / M-02 | 后置规划，未认领 | V2.0 §5 | 自愿激励视频兑换次数、可选会员 | 资质/规则/净收益核验后另决策；不提前开发、付费或取消基础权益 |
| MOBILE-RELEASE | GPT Work 已验收发布 | main@723e069（#35）；feature/backend@d993f21（#36） | 正式网页与本地生产构建 7 文件逐字节一致，API 健康正常；小程序仅源码集成 | 未部署 ECS，微信未提审，真机体验待核 |
| PWA-TEMP | 亲友临时入口已上线 | #32 经 #35 → main@723e069 | 仅在线，原域名；桌面安装见 docs/PWA-TEMP.md | 小程序可用后单独撤回 1874cf3，不回退其他稳定性修复 |
| F3-03A-ISO | 已集成 / GPT Work | #34 → #36 → d993f21 | 关联任务按用户名隔离，旧键不认领 | H5 双账号通过，微信真机待核 |
| MOBILE-QA | 模拟与隔离服务通过 / GPT Work | 723e069、d993f21 | 网页上线回读正常，微信与手机桌面实机另核 | 见最近记录 |
| F2-MOBILE-01 | 已发布，待微信真机反馈 | a3b996d 经 #35 → main@723e069 | 保留配色和小票，短时确认及成功提示模拟通过 | 微信成就弹层尚未实测 |
| F2-MOBILE-02 | 已发布 / GPT Work | #33 经 #35 → main@723e069 | 隔离 FastAPI 模拟丢响应，通过刷新、暂停、重试与去重 | 微信回收待实测，不承诺后台常驻 |
| F2-FREEZE / MINIAPP-PREP | F2 已冻结 / — | main@69cdb36；feature/backend@863a7df | F2 不改 UI、不加功能、不新增付费资源 | 备份双链路与巡检已补齐；小程序只做本地 UI 适配，不接真实后端 | 见 F3-00 / F3-01 |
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
| REMINDER-PUSH | 待后端方案 / 未认领 | feature/backend | 账号级提醒持久化、调度、Web Push/小程序订阅授权与跨设备幂等 | 不在#16实现；待契约、权限、费用及部署评审 |
| F2-04-A1 | 用户已验收 / GPT Chat | ui/plan-collections@0bc1917 | A1 全站普通底面定稿；锁定三项色值及原保护项 | #16；Pages success；Vercel success；Workers failure；待最终技术验收/发布授权 |
| F2-03 | 待用户验收 / GPT Chat | ui/plan-collections@8b519fd ← 25e7f03 | 四类18项实时成就、两项首页代表目标、完整成就弹窗及会话提示 | #16；Pages/Vercel success；Workers failure；纯统计测试通过；永久解锁待后端 |
| F2-R | 用户已验收 / GPT Chat | ui/plan-collections@25e7f03 ← ace07d4 | 八项响应式与交互修订；原计时/记录操作/资料保存代码不变 | #16；Pages in_progress；Vercel success；真机键盘、整站浏览器、独立typecheck待测 |
| F2-02 | 用户已验收 / GPT Chat | ui/plan-collections@ace07d4 ← 7e591c6 | 专注大计时盘/考试卡/个人信息纵排；核心计时及导航不变 | #16；Pages in_progress；Vercel success；真实浏览器与独立typecheck待测 |
| F2-01 | 用户已验收 / GPT Chat | ui/plan-collections@7e591c6 | 新建任务/集合及集合入口浅紫默认、深一阶 hover | #16；Pages in_progress；Vercel success；不合并 |
| F2-04-H | 用户已验收 / GPT Chat | ui/plan-collections@7e591c6 | 历史概览四色、分类/日期/记录边界、来源及时间标签；分析不变 | #16；真实浏览器及独立typecheck待测 |
| F1-02-RELEASE | 已发布，待生产实测 / GPT Chat | main@3b829e8 ← PR #15@727d594 | 已保留原侧栏与其余修改；[PR #15](https://github.com/jisoonei/StudyFlow/pull/15) | Pages 发布成功；[部署检查](https://dash.cloudflare.com/?to=/2159e5682d1b64573581f6d56d2f4fb1/pages/view/studyflow/25b54a8a-aad2-4bda-8cf3-ce942d259e8d)；完整整站/独立 typecheck 未测 |
| F1-01 | 待验收 / 原开发者；GPT Chat 已执行授权发布 | main@3ce90c9（PR #9 头 a03be90，PR #6 已合并） | 学习面板、独立小窝、头像直编、手机更多 | [PR #9](https://github.com/jisoonei/StudyFlow/pull/9) 已合并；Pages 检查成功，生产交互/真机未复验；回退点 d3a225d |

- main@3b829e8：#15 单次整合发布，合并树与 727d594 完全相同；侧栏锁定原 3ce90c9。Pages 发布成功，Vercel success；生产仍为 Mock，未更改 .env.production。#11 自动关闭并合入，#13/#14 提交已纳入 #15，中间 PR 关闭但保留分支。回退点 3ce90c9（用 revert #15 合并提交，不强推）。
- feature/backend@12ec0d2：#12 部署基线已合入（本地 no-ff 合并 2c64c6e 后推送）；B1、B2-01 接口修复、Alembic 建表（#7）、MySQL 兼容（#8）均已合入；pytest 36 passed。合并后回归：空库 upgrade→downgrade→upgrade 至 c3d6e9f12a45，真实 HTTP 冒烟全通过（含 clientId 幂等、duration 25 同步 actualMinutes、legacy minutes 422、账户隔离）。未部署。
- 未登记不代表没有工作。首次接入还需核对相关未合并 PR、远端分支及本地未提交/未推送内容。完成/撤销后移出表并记结项，未闭环依赖留行。版本状态仅为最近核验快照。

## 1. 工作分配及风险等级

用户要求每次安排 Trae 工作时，同步在给用户的回复中附可直接复制转发的指令，列明基线、范围、验收、交接与发布边界。区分待转发和已认领。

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

### 2026-12-26 · FLOW-26-P2 测试包已构建

- 资料库 StudyFlow-Mini-FLOW26-Test.zip（SHA256 87ecc2be658a8e15473dd4bbb5695e3b4d343e72360d8268b16d54a312340bb3）。测试 AppID 末四位 f8c5，直连 https://api.linnai.online。类型检查与编译通过，交付副本 srcMiniprogramRoot 对齐 ./，解压复查 1615521 字节、零阻断，2 张图片超 webpack 推荐值。health 返回 ok，微信后台配置未核验。

### 2026-12-26 · FLOW-26-P2 微信测试包准备

- 继承双会话结果，按用户提供的测试 AppID 在临时副本构建，非正式发布。

### 2026-12-26 · FLOW-26-P2 双会话与小程序客户端联调

- 账号 qa96c55878 按授权保留。正式 API A 建待办 B 可读，B 以相同 clientId 两次提交 7 分钟，A 仅一笔、统计 7。两个独立 Chromium 上下文 1360/390 登录刷新后均见待办与 7 分钟。无业务代码变更。
- 双端同版 chatSync 对正式 API 并发写，实遇 409，模拟丢失一次成功响应，重试后双方均恰有两段。初次资料为空时 ProfileSetup 阻挡操作，Esc 无效，App.tsx 未传关闭回调。未写资料，仅历史展示测试模拟 GET /api/profile，其余真实，双端 PageUp 均读到两段且无水平溢出。
- 小程序 client.ts 以 Node 模拟 Taro 存储及网络适配，直连正式 API 登录、待办、专注、摘要和历史一致。未验物理双机、微信登录/后台恢复/域名，未制作正式包或上传，未开推送。下一步核实 AppID 和 https://api.linnai.online 合法域名后按 miniapp/RELEASE.md 构建。

### 2026-12-26 · FLOW-26-P2 同步验收认领

- 交接 40d5c2c。用户明确允许创建并保留一个正式验收账号，仅模拟待办、专注及对话，不清理账号。

### 2026-12-26 · FLOW-26-P1 正式发布

- 香港 ECS /home/studyflow/release-flow26-52c658d 留存 pre.sql.gz、backup.sha256、previous.yml。断网副本首次因本机身份检查中止，临时库限定 127.0.0.1 后通过，副本已清理。生产 b22500000001 → b22600000001，仅增 chat_archives、push_targets、push_receipts。16 旧表行数、每日合计、3 触发器及索引通过。
- 仅换 backend 为 sf-flow26:52c658d，Nginx reload，DB 实例未变。health 200、chat/history 与 push/config 未登录 401 后合入 #101。随后 tasks、organizer 401，CORS 正确，应用写入与对话隔离、清空回执事务回滚通过。Pages 成功，桌面/手机 UA 取到同版脚本，桌面登录页 1363px 无溢出。未做正式账号跨设备和微信真机验收，未启用推送。
- 如需回退，网页恢复 f61acfa，核对配置漂移后按 previous.yml 切回 sf-item25:bf15575，仅重建 backend 并重载 Nginx，保留新增表和数据卷。

### 2026-12-26 · FLOW-26-P1 整合完成，待控制台登录

- 已按授权合入 #100、#99，aaf3c34 两组 CI 全通过，合并 52c658d 代码树与 77c92b7 相同。网页仅取 13 路径，#101 Pages 构建通过，仍为草稿。未更改 ECS、正式库或 main。待恢复阿里云会话后核实实际镜像和回滚点，不能用旧备份代替本轮备份。

### 2026-12-26 · FLOW-26-P1 认领

- 用户指示开始 P1，交接 ac2b545。按顺序合入 #100 与 #99，网页单独提取。正式变更前核对现场和恢复点，保留数据卷。

### 2026-12-26 · FLOW-26-CF 构建设置已核实

- 独立 Worker 的 pnpm run build 成功，#100 在 npx wrangler preview 因缺 previews 配置而失败。确认无域名路由或绑定、无定时任务，workers.dev 和预览 URL 均禁用、24 小时调用为 0。已在该 Worker 设置的「构建 → 预览基础」关闭「预览分支构建」，保存并刷新核实；main 禁用构建仍为开。未动 Pages、DNS、Git 授权、ECS、库或业务代码。正式站登录页正常，API health 返回 ok。后台另有获取 GitHub 组织信息提示，未调整授权。需要恢复时重新打开同一开关，使用前先补齐独立 Worker 预览配置。

### 2026-12-26 · FLOW-26-CF 认领

- Worker 的 pnpm run build 成功，wrangler preview 缺 previews 配置失败。生产构建及预览 URL 已禁用，分支构建仍启动。无启用域名、路由、绑定或定时触发，过去 24 小时调用 0。仅调整预览开关，不改业务代码。

### 2026-12-26 · FLOW-26-P0 隔离收尾

- 认领 acb8a07，#99 的 9ce2b09 → [77c92b7](https://github.com/jisoonei/StudyFlow/commit/77c92b74769dda3b4fd991f3c5ac6557947b6df6)。按 ITEM-25 优先事件事项现名、事件标题、旧任务名。修正未绑定时改名重分历史、模式备注解析及无效时长，旧测试改为分别验证有无标题。65 分钟样本原运动双端 25、对话 30，现均为运动 35、阅读 30。仅改变统计，不重写历史。
- 对话 409 限三次，清空回执丢失后按可选 clearId 和本人 epoch 确认，仅保留本次清空后的新消息。其他端清空后不会重传旧记录。复用 write_receipts，无额外结构迁移。详见 docs/API_CONTRACT.md。回退恢复 #99 版本，保留数据。
- 隔离临时 SQLite + FastAPI HTTP，同账号双端 TS 模块互读，离线重启、跨端清空、并发 409、丢失 DELETE 响应通过。真实日程同步组件模拟设备环境，5 次更新覆盖暂停、倒数日、保留高级规则和起点、断网及编辑删除冲突。定向 pytest 6、Node 25、严格 TS、focusRange 通过。[CI](https://github.com/jisoonei/StudyFlow/actions/runs/51929638353) 4/4，pytest 91、前端检查构建、MySQL 迁移启动、容器恢复通过。未做真机、正式迁移或真实推送。
- main@f61acfa 与 feature/focus-23@0aa80c8 对应网页 13 路径基线一致（10 个相同、3 个新增）。#99 和 #100 的 Pages 均成功，额外 Workers 均失败，原因未核实，不据此变更生产配置。#100 仍未并入 #99，预览与正式发布另行确认，先验证备份恢复、b226 迁移、API，再独立发布网页。

### 2026-12-26 · FLOW-26-P0 认领

- 交接 d52ad84，#99 基线未变。核对旧记录、事项改绑、离线冲突和清空防回灌。复用已有验收，不改生产及 UI。

### 2026-12-24 · FOCUS-24 两端专注收尾

- #95 仅 8 个网页文件，main@1af32eb 与 #94 的网页改动逐一比对一致。#96 仅测试。首页保留摘要、足迹、书桌，趋势和统计集中到历史，去掉分组旧引导和错误回执。明细、书桌与饼图共用同名规则，旧记录使用发生日期。网页未登录时不再提前请求 profile。无 API、数据库或 ECS 变更，回退按 PR 逆序，保留设备缓存。
- 小程序同步累计起始日期，复用 /api/v1/organizer，账号校验、版本冲突重读及日期选择，保留其他提醒和倒数日。不能据此认为小程序本机日程已经同步。网页直连生产脚本 index-LeRtbLzD.js，API health ok。正式静态文件接隔离 FastAPI 复验 320/390/1360 和 H5 320，同名三笔 107 分钟、日期往返、累计起点网页写入与小程序恢复默认、倒数日不变。未写生产测试数据。CI 51550597084、51551135342 成功，39 项小程序测试通过，另美西时区 14 项通过。网页统计、首页三月摘要、账号隔离、计时恢复通过。
- 微信正式构建检查更新为 9 页 5 栏，支持显式选择 ECS 直连，保留云托管路径。仅用模拟标识进行临时静态构建检查并清理。StudyFlow-Mini-FOCUS24.zip 为 touristappid 开发包，指向正式 API。正式待真实 AppID、服务端 WECHAT_APPID/WECHAT_SECRET 安全配置、后台合法域名与上传授权，真机验收及提审。

### 2026-12-24 · FOCUS-24 两端专注收尾

- 按用户继续推进要求，已查明重复趋势图、旧分组引导、明细与统计名称不一致和统计起点本机缓存。保持现有配色和布局。

### 2026-12-24 · ITEM-24 同名事项合并

- 已替代 ITEM-23 的任务编号聚合。按显示名称合并，清理首尾和重复空白，跨任务、分组与归档状态。配色组不变，色号按名称固定。不同名称不自动合并。仅影响统计，独立待办和每次记录保留。
- CI 51545605175、类型检查、统计测试、双端构建和隔离 API 联调通过。网页 1360/390/320 和小程序 H5 320 验证，3 次 107 分钟、96.4%，总 111 分钟 5 次。正式域名 index-CvNv1Jag.js 已核实并连接隔离 API 复验桌面及 320 和日期切换。StudyFlow-Mini-ITEM24.zip 游客开发包，未上传微信。

### 2026-12-24 · ITEM-24 同名事项合并

- 用户截图复现，同名待办因编号不同被分为三块。双端按显示名称合并，保留每次记录，按既有发布要求验证后部署。

### 2026-12-24 · ITEM-23 发布核对（北京时间）

- 用户确认改好即部署。#90 合入 feature/focus-23@a89261f（继续保留 #88 分支关系），#91 仅网页 10 个文件合入 main@0e1d34d，两分支涉及的网页文件逐项一致。专注按事项统计，历史科目和自由事件兼容，分组仅整理。固定 12 色按 ID 映射，色组可复用。专注时段按结束时间和时长回推。完成后归档，恢复复用原 ID，时长不重复。
- ECS 原镜像 sf-focus23:f642b14，基于相同代码生成 sf-item23:c1225a0，仅变更 /app/app/main.py，构建前后校验一致。配置 /home/studyflow/studyflow/deploy/ecs/docker-compose.ecs.yml，环境文件项目根 .env。/home/studyflow/release-item23-c1225a0/previous 保留前版 compose。单独更新 backend，重载 nginx。未切换数据库、未迁移，保留原卷。勿重跑 FOCUS-23 切库脚本或重置原目录。HTTPS health ok，未认证 POST restore 401，正式站 CORS 预检 200。
- 本地后端 83 项、两端类型、网页时长和小程序统计 6 项通过。CI 51541366983 四项成功。Pages 与 Vercel 成功，旧 Workers 预览失败与正式网页分开。正式域名脚本 index-Dc5yzMxa.js、样式 index-CgtIpztF.css 已核验，浏览器正式站登录页正常。生产静态文件连接隔离 API 复测 1360/390/320，4 项同组独立图例，日期往返、归档恢复、直接计时通过。未向生产账号写入测试记录。
- 小程序 H5 隔离联调通过。StudyFlow-Mini-ITEM23.zip 已生成，直连正式 API，touristappid，未真机验收、未上传微信。正式发行还需正式 AppID、上传权限与平台审核。

### 2026-12-23 · ITEM-23 事项统计与归档

- 已确认预览 v3。分组只整理，固定 12 色按事项，保留历史时长。核对线上 API 的恢复能力及微信发布配置。旧集合分布口径失效。

### 2026-12-23 · FOCUS-23 正式发布记录

- 用户已要求联调通过后部署。香港 ECS 在断网项目恢复备份，跨账号及任务归属不一致、历史时长差均为 0。应用权限写入和回滚通过，HTTP 冒烟 50 项通过，临时演练容器和卷已清理。停写后制作最终一致性备份，验证摘要，在专用新库迁移 c3d6e9f12a45 → b22300000001，核对表行数、用户日时长、触发器与应用写入回滚。新备份和 HTTPS 验收标记均通过。正式 API 健康、Web CORS、POST 预检正常。恢复会话后回读 ecs-backend-1 sf-focus23:f642b14、数据库健康，正式库版本正确。
- 部署目录 /home/studyflow/release-focus23-f642b14/live 保留脚本、前版配置、最终备份摘要与执行标记。原项目 /home/studyflow/studyflow 没有切换 Git 工作树，其 deploy/ecs/docker-compose.ecs.yml、backup-db.sh 有正式运行覆盖，不能用 git 重置或直接拉旧版重建。当前使用固定镜像、外部卷 sffocus23_mysql-data 和含触发器的备份脚本。旧镜像 ecs-backend 和原卷 ecs_mysql-data 保留。已开放写入，回退必须先停写并核对增量，禁止直接切回旧卷或重跑切换脚本。
- 单独发布 #89 仅 31 个网页文件，main 从 926f057 到 be75024，src/frontend 树与 #88 完全相同。Cloudflare Pages https://61b0f112.studyflow-bpt.pages.dev 与 Vercel 成功，https://studyflow.linnai.online 浏览器可打开登录页。ECS 脚本直读网页返回 403，未以正式账号复测。预览分支旧 Workers 构建失败与 Pages 分开。#83–88 原始分支未合入 main，以此记录覆盖旧条目的未发布状态。#87 网页云同步随本次发布，旧科目分布由集合替代。
- 微信开发包 StudyFlow-Mini-FOCUS23.zip 使用 touristappid，直连 https://api.linnai.online。正式容器未设置微信 AppID 及 Secret，需通过服务器安全配置注入并在 Compose 映射，检查合法域名，真机测试、微信提审均未完成。一键登录和绑定未验收。不要通过聊天或仓库传密钥。

### 2026-12-22 · FOCUS-23 双端专注与集合

- feature/focus-23 从 #87 2f6e884 到 #88 f642b14，依赖 #83–87，替代原计划入口和按科目统计。创建或编辑时设置正向或倒计时，开始后直接计时，可重复记时，手动完成不记时且保留。首页书桌与摘要，历史统一集合分布与最近三天展开。小程序搭子替换小窝，Web 保留。契约见 docs/API_CONTRACT.md，旧版分页默认不追加字段，新端传 focus=1。
- b22300000001 保留旧字段，按同账号任务集合、旧科目、未分类顺序回填，记录集合快照。82 项 pytest、5 条 SQLite 迁移、Actions 51285215997 和 51285204950（含 MySQL 及容器）通过。测试库真实 HTTP 走查网页 320/375/430/1280 和小程序 H5 390，验证日期往返、计时保存及集合。双端创建正向、改倒计时 37 分钟、开始直接 37:00。微信游客包编译通过，尚未真机验收。
- ECS 登录过期，未触及正式库或切换。登录后按 RELEASE_17 在隔离新库验证备份、归属和时长，核实正式 AppID、微信真机与旧端兼容后发布。保留旧服务，放写前可切回，放写后须先停写核对增量，勿直接降级丢弃快照。

### 2026-12-20 · CLOUD-20 网页云同步

- #87 2f6e884 为草稿。新表 organizers、b22000000001、/api/v1/organizer。按登录账号合并旧缓存与云端，版本冲突需选择。旧提醒/倒数日 API 独立，通知权限和提示音仍本机。见 docs/CLOUD_20.md。
- 81 项后端测试，4 条 SQLite 升级，真实 FastAPI + 两浏览器临时库验证迁移、离线合并、冲突选择、删除、账号隔离；额外验证丢响应重试及旧后端本机回退。CI 50644276731 四项成功，包括 MySQL 迁移、读写冒烟、容器临时备份恢复。未操作香港 ECS 生产库，未合并、未部署。
- 正式发布按 RELEASE_17 单独授权后先备份和新版候选迁移再切换，不能直接启动旧项目自动迁移。后续小程序接同一接口、后台通知投递和网页待办归科仍独立。

### 2026-12-20 · CLOUD-20

- 继续网站端云端持久化，保留本机已有数据，未改生产库。

### 2026-12-20 · WEB-STATS-20 完成网页第一批

- 主分支仍为上次发布记录 926f057，线上只检查登录页。#86 4708641 为草稿，原分析页上方增加独立累计与自定义统计卡，起点按账号存本机。历史与月历采用发生时间。自由专注可建选科目，快照与重试保留科目。通知继承页面字体，解决测试 Chromium 133 通知渲染崩溃。
- CI 50642226571 通过。构建、类型、区间、计时恢复、账号隔离通过。本地同源构建模拟接口 320/390/1280，跨年两笔、科目、暂停刷新及 500 重试同编号通过。没有修改线上库或发布。
- 后续优先网页待办选科及双端核账，网页长期趋势和区间明细、学习搭子独立盲测、轻量 AI 分流。提醒和倒数日仍本机。首页摘要与可靠写入开关需配套后端验收。

### 2026-12-20 · WEB-STATS-20

- 对照主分支与 #85，补齐网页长期专注统计。

### 2026-12-20 · PREP-20 专注统计 N2

- 用户要求适用于所有专注场景。后续网站与小程序固定功能直接用简洁名称，不用说明句或问句做标题，不默认用户备考。保留场景示例、对话与操作确认。
- #85 ec2cac3。小程序专注统计、累计、专注趋势、时间分布、本周科目统计等。两端倒数日及网页关联提醒保留存储键。N2 为本机模拟包，替代 N，仍待联网、微信真机。CI 50637870013、33 测试、320/390 H5、微信编译、网页类型与构建和提醒测试通过。未发布。

### 2026-12-20 · PREP-20 命名修订

- 按用户反馈，固定功能用简明名称，专注统计适用各类人群。

### 2026-12-20 · PREP-20 备考全程与 N 版

- #85 叠在 #84，05ad11e，CI 50623550716 通过。首页 → 统计与历史 → 备考全程，保留近期与足迹。基于已保存记录按北京时间整笔统计，不能推断学习效果。起点本机按账号存储，双日均、科目明细、时段、趋势、截至昨天的连续两段七日对比。
- 33 项本地测试、类型检查、微信构建、离线包 WXML/WXSS 编译、320/390 H5 走查与起点刷新恢复通过。StudyFlow-Mobile-N.zip 为 180 天模拟，SHA256 17c4d8972aae9a67ff2b26653271a9a4d7352ef4ea2e267527408c5308a0436a。自行填 AppID，勿提审体验包。
- 尚待微信真机、联网长历史与网页核账，核对多端新增记录后刷新、弱网和账号隔离。保留对话智能化首版任务。未合并、部署或修改线上数据。

### 2026-12-20 · PREP-20 认领

- 按用户反馈优先推进备考期统计，保留近期统计、学习足迹和里程碑。对话智能化仍属 V1 必做。

### 2026-12-20 · 第二阶段 M 体验包

- #83@f222d01 → feature/mini-guide-20@cf03f6d，13 个文件回读一致。无科目账号首次新建弹出说明，待办与专注共用已读状态，已有科目可手动查看。保存成功显示实际时长和归属，保留本周入口。登录分流说明未绑定新建独立账号、云端和本机范围。延迟微信凭证不能绑定到新会话。网址展示规则未能核实，界面暂不展示。
- [CI 4/4](https://github.com/jisoonei/StudyFlow/actions/runs/50611956619)，Node 28 项、5 个模拟登录分支、TypeScript、双构建、WXML/WXSS、320/390 H5 共 10 组走查通过，含首页提醒、倒数日和补提醒。修复 H5 底栏挡住说明按钮。
- StudyFlow-Mobile-M.zip 已存，解压导入 StudyFlow-Preview，用户选择自行填写 AppID。只含本机示例和模拟登录，未上传或提审。用户已确认小程序备案通过。下一步需微信扫码真机验收，联网另核合法域名、微信换码和新版后端。未动生产，K、L 保留。

### 2026-12-20 · MINI-GUIDE-17 认领

- 第二阶段仅小程序与验收，保留已有分支及游客包。

### 2026-12-18 · RELEASE-17 第一阶段技术收尾通过

- 用户授权在香港 ECS 对现有备份做断网临时演练。11 表旧库恢复，15 表、3 条触发器、应用写入回滚通过。初次完整程序尝试在恢复后中止并清理，显式使用回环账号后以 1f66173 验证真实 Alembic c3d6e9f12a45 → b21700000001、行数、逐日汇总、新版 API 冒烟通过。副本已清理，未导出数据、修改线上库或切流。
- 62c5d89 → 1f66173 → [f222d01](https://github.com/jisoonei/StudyFlow/commit/f222d01d9bd2503cbdd880ee60c3e7d15aebb747)。首次新版备份迁移在 CI 复现 1449，修复后合成库验证旧 DEFINER 不存在时重新创建本机触发器。普通账号不负责迁移，未放宽全局设置。升级、退至 b21600000003 再升、备份异库恢复均通过，错误摘要、缺表、缺触发器和每日合计错误均拒绝。
- [PR CI 4/4](https://github.com/jisoonei/StudyFlow/actions/runs/50295689432) 及 [push CI 4/4](https://github.com/jisoonei/StudyFlow/actions/runs/50295677187) 含独立容器部署。本地 pytest 79、Node 26。恢复后普通账号 MySQL + Web + 小程序 H5 320/390 均通过待办、完成、专注、修正、删除及断网重试。未用微信真机。
- [部署与恢复说明](https://github.com/jisoonei/StudyFlow/blob/f222d01d9bd2503cbdd880ee60c3e7d15aebb747/docs/RELEASE_17.md)。新项目部署至内部 API，保留原服务。正式发布前另行授权、停写并校验最终备份，未开放写入前可退回原服务。禁止直接对旧库运行新版默认入口。

### 2026-12-18 · RELEASE-17 接续

- 以 #83 为基线在该开发分支补充隔离部署与迁移工具、验证和操作说明。保留生产边界。

### 2026-12-17 · GPT Work · 用户确认将小程序方案列入待办

- MINI-GUIDE-17 科目说明退出常驻区域。无科目的用户首次点科目时用底部弹窗说明集合整理待办、科目统计时长。关闭后同账号在本机不重复自动弹出，已有科目跳过自动引导。保留手动帮助入口，专注保存成功后显示实际时长及归属科目。
- 登录页说明网页账号登录后尝试绑定，已绑定微信可继续使用原账号。新建独立账号前明确不自动合并，区分登录和绑定结果。帮助页区分云端待办、科目、专注记录与本机提醒、倒数日。先核实微信展示规则，允许后再列 https://studyflow.linnai.online。
- RELEASE-17 延续 PERF-17。候选开发与隔离验证已完成，生产发布未完成。状态表纠正 L 版旧标记。本次仅更新待办。

### 2026-12-17 · GPT Work · PERF-17 现场只读核验和迁移复演

- 香港 ECS 2C4G，系统及实例检查通过，负载 0.07/0.08/0.03，可用内存 2405 MiB，磁盘使用 17%。后端健康，镜像 sha256 前缀 67c3eaf6d96c，main.py 和 models.py 与 863a7df 一致，未确认完整提交。线上仍为 c3d6e9f12a45。
- 10 份压缩备份，最新北京时间 12 月 17 日 03:15，2046 字节，gzip -t 通过。最近两份各有 11 个建表语句。未导出或恢复生产数据。此前 15 表恢复为隔离候选库。
- MySQL 8.0.46，log_bin=1，ROW，log_bin_trust_function_creators=0，应用账号有 TRIGGER、无 SUPER、无角色。隔离同配置库级全权账号创建测试触发器复现 ERROR 1419，隔离管理员由 c3d6e9f12a45 升到 b21700000001 成功，三条 sf_day 触发器齐全。正式升级前先用独立授权迁移身份在副本验证权限和 DEFINER、恢复及写入。禁止直接用现有应用身份升库，避免 DDL 部分提交。未改线上权限、配置或业务数据，未线上压测、合并或发布。
- 小程序体验建议待确认，不计入第一阶段。科目说明按需弹出、首次使用引导、专注完成反馈。区分已绑定微信与新建独立账号，说明云端数据范围和绑定结果。网址展示待核微信规则。未改界面。

### 2026-12-17 · GPT Work · PERF-17 第一阶段候选

- feature/integration-16@c9eae6b → #82@0885255 → [#83@62c5d89](https://github.com/jisoonei/StudyFlow/pull/83)。包含 #82，不重复合入。增量 19 文件均回读，保留旧分支，未合入或部署。未开启生产 Web 开关。
- [性能记录与回退](https://github.com/jisoonei/StudyFlow/blob/62c5d89/docs/PERF_17.md)。API 与 MySQL 共两逻辑 CPU，发压进程分离。配对测试 2520 次计时请求全部通过。50 并发核心 P95 889 → 290 / 328 ms，Web 摘要 1353 → 292 / 316 ms。只代表隔离摘要。小程序首页摘要 + 待办，H5 320/390 验证正常不拉历史、500 不回退、404 回退、跨账号及计时，微信编译通过，未真机。
- [CI 4/4](https://github.com/jisoonei/StudyFlow/actions/runs/49999991282)，本地 pytest 79、Node 27、直连和模拟云测试通过。隔离 MySQL 8.0.46 全量 mysqldump 恢复另库 15 表校验一致，恢复库触发器写入通过。新迁移 b21700000001 需先确认权限、备份、停写，禁止盲升。回退应用基线 0885255。
- 生产站首页、/api/health、/api/v1/health 只读返回 200。阿里云控制台停在登录页，当前无 SSH 会话。下一步仅核对 ECS 运行镜像、迁移版本、资源、触发器条件、备份与 gzip 有效性。生产恢复及部署未执行。

### 2026-12-17 · GPT Work · PERF-17 认领

- 在整合及同步修复后核验后端摘要性能与只读现场条件，不改线上数据。

### 2026-12-16 · GPT Work · SYNC-17 修复验证

- [草稿 #82](https://github.com/jisoonei/StudyFlow/pull/82) fix/task-sync-17@0885255，基线及恢复点 feature/integration-16@c9eae6b。仅小程序任务列表、新增和编辑接入已有可靠接口。防连点，同一打开草稿重试复用 UUID，提交编辑时校验原版本，409 保留草稿并刷新列表。
- SQLite 直连与模拟云、MySQL 8 直连验证响应丢失重试仅一条、网页抢先更新后旧提交 409、读取新版本再编辑成功。表单模拟事件验证双击、重试和冲突保留输入。Node 27 项、类型检查、Taro 微信构建通过。未验真机。
- 新开草稿属于独立提交。需先部署整合后端，旧客户端和 Web 关闭可靠写时仍可无版本写入。未改正式开关、未合入或部署。修正状态表中 INT-16 误标为 B2-L 的重复编号。

### 2026-12-16 · GPT Work · SYNC-17 认领

- 在独立分支修复 VAL-16 两处任务写入问题，复用已验证接口。

### 2026-12-16 · GPT Work · VAL-16 结果

- feature/integration-16@c9eae6b 无业务改动。隔离 MySQL 8.0.46，空库升降升及 check 通过。从 d4b8f1c7a2e9、f1a05b300001、b21600000001 带样本升级至 b21600000003，任务、提醒、对应回执保留。自建一致性快照 gzip 逻辑导出至新库恢复，14 表 18 行结构及内容一致，切换数据库后原键重试返回原任务，学习记录一致。未运行 ECS 生产备份脚本，未接触正式数据。
- 回环 HTTP 同账号两端接口互读，Web 可靠写与小程序旧接口同时完成，返回 400 / 200，只有一条英语 18 分钟，老 Web 回读一致。可靠接口任务、服务端提醒同键各 5 次仅一个 ID，旧版本写 409。小程序直连和模拟云跨端读回、账号隔离、401 回归通过，未真机。
- 未修复项：小程序 POST /tasks 无请求键，同一内容连续提交得到 ID 4、5。网页先更新标题后小程序旧 PUT 无版本仍 200 并覆盖。Web 可靠写开关默认关。后续需两端统一请求键和版本保护、完成竞争失败回读。不同键独立创建不按标题合并。本轮仅排查，不压测、不部署。

### 2026-12-16 · GPT Work · VAL-16 认领

- 仅临时库迁移、备份恢复和跨端同步去重验证。

### 2026-12-16 · GPT Work · INT-16 整合完成

- [候选 c9eae6b](https://github.com/jisoonei/StudyFlow/commit/c9eae6bb94f4515409aff12a2b2ee84828137766) 四个父提交依次为 #80 edfcef3、#81 475d0c9、#79 034c295、#74 f7380a4。远端回读 identical。原分支及草稿保留，未改 main 或 feature/backend，弃用候选即可回退。
- 对比确认后端及部署目录同 #80，miniapp 同 #81，网页合并两支，公共类型保留科目、会话、版本和重试字段。保留后端侧工作流和协作文档入口。
- 两端类型检查、网页双开关构建及微信端 Taro 编译通过，资源体积和分包警告保留。仅整合，未做三端运行联调、真机、生产验证或部署。

### 2026-12-16 · GPT Work · INT-16 认领

- 仅整合三端候选，保留现有草稿及正式分支。

### 2026-12-16 · GPT Work · B2-L 隔离联调

- 后端 #80@edfcef3 基于 #78@e8c3b42，吸收 #48@ec95d8f 变更，避免重复合入。两条回执迁移合流后添加可空任务科目。原列表默认兼容，L 用 includeSubject=true。SQLite 三个旧版本升级保留任务、提醒及对应回执，pytest 78 通过。隔离 MySQL 8.0.46 升降升及结构校验、三轮 HTTP 回环通过。GitHub Actions 49833393485 四项全过，已核对 MySQL 八并发重放及三表逻辑恢复成功标记。
- 小程序 #81@475d0c9 基于 #75@edb0c91，保留 K。集合组织待办，科目统计实际时长。新建待办或自由专注时可选、新建科目，支持周占比、改名改色、删除保时长。首页显示下一条提醒、倒数日及数量，可置顶倒数日。
- 类型检查、Node 27 项、双端构建、直连及模拟云传输通过。H5 320/390 验证任务 18 分钟加自由专注 6 分钟，暂停刷新恢复，累计 24 分钟。#81 未见独立 Actions 记录。
- StudyFlow-Mobile-L.zip 存于 Library libfile_c079a188e07881919caba4b5fc1830af，解压独立目录导入 StudyFlow-Preview。游客离线，无云同步、微信推送或模型。K 仅模拟器走查，L 待微信开发者工具编译与真机验收。
- 两份均草稿，未合并、未部署。回退客户端用 #75，后端基线 #78。正式变更前需完整备份和恢复演练，禁止在有数据的库照搬测试降级。先迁移和升级服务端，再启用依赖客户端，试点开关保持关闭。

### 2026-12-16 · GPT Work · B2-L 认领

- 基于两份后端草稿隔离整合回执、验证迁移及业务保留，先修订科目关联契约，再联调 L 版。K 保留，正式开关不变。

### 2026-12-16 · GPT Work · PERF-B2 结果

- #76@104acb4 → #78@e8c3b42，#77@2bfc53a → #79@034c295。新 /api/v1/reliable 分开承载带版本列表/编辑和 UUIDv4 回执写入，旧列表格式原样。专用对话 #48、K 版、本机提醒不变。
- 临时 SQLite 71 通过。SQLite、MySQL 8.0.46 升降升 + alembic check 通过，回环 MySQL + Uvicorn 三轮 HTTP 冒烟，任务、提醒各 5 并发同键仅一 ID，编辑同版本各 200/409，5 次完成仅一事件。未见两提交的 GitHub Actions 记录。
- Web 类型、双开关打开构建、写入开关两态 API 测试通过。Chromium 390px + 临时 SQLite 连续两次丢成功响应，手动重试，三请求同键一条任务，双窗口过期写 409，原修改保留。只保证同一键，关表单、刷新、改内容或不同设备独立新建不承诺去重。老版本未携版本仍可能覆盖。
- 先处理 #48 和 #78 分叉迁移头（如联合），确认回执保留和备份恢复。后端先迁移，再启用 VITE_RELIABLE_WRITES=true，回退先关闭客户端开关并重建，保留回执表。未改 ECS，未合并部署，待真实负载及跨端验收。

### 2026-12-16 · GPT Work · PERF-B2 认领

- 已核 #45/#48 为体验账号限用、无集合的专用对话入口。普通表单单独兼容，先更新契约、迁移及隔离验证，保留 K 版。不合并或部署。

### 2026-12-16 · GPT Work · MINI-UX-L 用户反馈回填

- 用户在微信开发者工具中已能查看 K 版页面，本轮展示走查结束。用户反馈游客 ID 无法扫码到手机，未验真机操作、后台恢复或数据同步。沿用下方 MINI-UX-L 需求，不重复安排 K 版页面走查。后续具备真机预览条件时集中验证。

### 2026-12-16 · GPT Work · MINI-UX-L 小程序下一批验收方案

- 用户目标：第一次添加待办就能区分集合与科目，并知道学完去哪里看。沿用现有表单和结果页，不加必读弹窗。待办示例「做一套英语真题」，集合（选填）「期末冲刺」用于整理待办，科目（选填）「英语」用于统计实际学习时长。首次就地提示，后续收起，可点“有什么区别？”重看。无科目时可原地新建并返回，保留表单内容。
- 待办新建、编辑可选科目，自由专注也能选。任务专注继承已选科目，开始前明确显示归属。预计 30 分钟、实际 18 分钟，保存成功后结果页显示「英语 +18 分钟 · 查看本周分布」，直接进入现有统计。未选可正常完成，计入总时长，沿用未归科分类。未写入不提示成功，重试只累计一次。
- 科目页首屏用「本周各科学了多久」和实际时长说明价值，空态提示「在待办或专注里选科目，学完就能在这里看到用时」。保留颜色，名称、颜色编辑及删除收进更多菜单，删除需确认且保留历史总时长。移除开发说明。先核对任务 subjectId、科目编辑契约、跨账号校验和存量兼容，避免只改表单或凭标题猜科目。
- 首页沿用双卡。提醒展示下一条日期、时间、标题，倒数日展示最近或用户置顶的一项，多条显示数量，点击看全部，空态可添加。复现 K 版提醒未显示，区分暂停、关联任务状态、加载失败和跨日刷新。不承诺后台推送。
- 验收用未看教程的新用户完成建待办、专注、查统计，能解释两个字段区别。补测跳过科目、跨集合汇总、切账号、删除、断网重试、窄屏与微信真机。仅登记，未改 K 包、未发布，不阻塞 B2。

### 2026-12-16 · GPT Work · MINI-UX-L 需求登记

- 仅在 collab/ledger 更新小程序后续任务。区分 K 体验包与 #75 后续提交，不改代码或测试包。

### 2026-12-16 · GPT Work · B1-WEB 隔离验收与 B2 复现

- main 926f057 → perf/web-summary 2bfc53a，perf/b1-summary dd7a9dd → 104acb4。两草稿远端回读，后端 68 项通过，[CI 成功](https://github.com/jisoonei/StudyFlow/actions/runs/49822945480)。Web 类型及开关两种构建、上海/洛杉矶三个月日历与全历史成就对照通过，Web 未查到 Actions。
- Chromium 390px + FastAPI 临时 SQLite，3000 条每小时合成事件，学习记录未压缩 JSON 450394 → 5073 字节。首页文字及上月日历一致。空账号隔离正常，模拟 404/405 回退一次，500 显示错误，401 退出，无越权回退。任务仍读列表，资料有重复 GET。未验生产 ECS、跨午夜长驻、在线并发；旧 B1 压测不是新增投影性能。先服务端再启用 VITE_DASHBOARD_SUMMARY=true，回退先关开关重建，再按需撤回 104acb4。
- B2 临时库顺序复现：重复 POST 任务和提醒各产生两条，连续改同一标题均 200 后写覆盖，完成重试 200/400 仅一个事件。下一步先核对 AI-05B3 既有契约与实现，再做写入去重、版本冲突及丢响应重试并发验收。未修改写入、小程序、正式站。

### 2026-12-16 · GPT Work · B1-WEB 补充依赖

- 现有摘要缺历史成就及热力图。先补充 #76 契约与只读数据投影，复用每日聚合，保留旧接口。Web 通过独立开关使用，未提供时回退。

### 2026-12-16 · GPT Work · B1-WEB 认领

- 独立 Web 草稿，保留旧后端及 Mock 兼容。仅首页查询、关联刷新和测试，不改小程序安装包或生产环境。

### 2026-12-16 · GPT Work · QA-16 Web 定向修复

- #74 ee3e20f → f7380a4，3 文件已回读。修正多科时长对应与追问、限时建议、提醒与题干识别、请求词混入标题。可 revert f7380a4。小程序仍 edb0c91。
- 合成数据 390px 离线页面 24 条首测 19 符合目标（另 2 标题有杂词），同集复测 24，另 11 轮含否定和追问。仅为开发回归，题目不得再用于独立盲测。Web 类型、构建及原套件通过，联合 95 pass、5 external。Library StudyFlow-Chat-QA16.html。
- 待独立新题 ≥20 且 ≥95% 及真实开关下的隔离操作验证。未调用模型、未合并部署。依 PLAN-16，停止围绕已知样本扩写，后端待验摘要接入与回退。

### 2026-12-16 · GPT Work · QA-16 认领

- main@926f057 → fix/ux15-otter-guidance@ee3e20f，仅 Web 隔离验证。按 PLAN-16 执行，开发后新样本与独立盲测分开记录。

### 2026-12-16 · GPT Work · PLAN-16 近期执行顺序

- ① 当前只验 Web #74@ee3e20f。UX-DEC15 与 CHAT-16 是同一批草稿的前后版本，勿重复开发。先锁定独立同义改写，明确输入至少 20 条，意图、参数和处理方式同时正确 ≥95%，另验追问、纠错、零误写、零越权、零扣次。只修复可复现的核心流程问题，开放式建议单列，不靠补测试原句达标。
- 混合对话沿用 [V2.1](https://github.com/jisoonei/StudyFlow/blob/f6cfc60/docs/AI_COMPANION_V2.1.md)，本轮只标注预期去向。能核验的业务本地完成，缺参数先问，复杂建议或反复未解决列为轻量 AI 候选，越界说明限制。候选不触发调用。未校准的置信度、调用占比、每日次数均不作为验收条件。真实试点须另获授权并验证隐私、零元硬上限、预占和防重复扣次。
- ② 随后收尾后端。#76@dd7a9dd 复用隔离结果，先验证 Web 摘要接入、旧接口回退与 ECS 只读基线，记录 30 人以上延迟缺口。B2 限任务创建去重、编辑冲突、完成与提醒重试，隔离并发验证无重复和静默覆盖。未接入的客户端不计为已提速。
- 微信 #75@edb0c91 基于 #69@a0e2ade，待环境、备案及真机条件，独立验收，不阻塞 Web。暂缓广告会员、新界面和深度问答。四项均为开放草稿。仅计划更新，无代码、合并、发布、采购或真实模型调用。

### 2026-12-16 · GPT Work · PLAN-16 认领

- 仅整理 collab/ledger 的近期任务、验收边界与暂缓项，沿用 V2.1，不改协作规范或业务分支。

### 2026-12-16 · GPT Work · CHAT-16 对话泛化第一轮

- 复现整句匹配遗漏和提醒查询误入创建。Web #74 1da5ac0 → ee3e20f，小程序 #75 75a8a00 → edb0c91。两端各 4 文件回读一致，均保留 draft。回退可分别 revert 本次提交。
- 双端本地识别时长查询、自然周对比、提醒、限时待办、分科与选择、调整方向和时长、换方法。题面不足先追问。未接真实模型，仍有限定表达范围。未变更后端、UI、生产数据或付费资源。
- Web 类型与构建、新增对话断言、原 80+20 解析及既有套件通过，原联合用例 95 通过、5 external 未执行。小程序类型、25 项测试及微信/H5 构建通过，H5 体积警告。两提交未查到关联 Actions 运行。
- 真实 Web 页面离线示例数据 Chromium 320/390/1280 各试 10 句，无横向溢出。Library StudyFlow-Chat-Preview.html 和 StudyFlow-Chat-Example.png。未完成独立留出 ≥20、微信真机和生产验收。未合并、未部署、未提审。B2 可靠性留待继续。

### 2026-12-16 · GPT Work · CHAT-16 认领

- 用户反馈换说法无法识别，优先修双端助手。沿用 #74 和 #75 草稿各自分支，核对正式站入口 index-D0mE7egY.js。先复现再改，不调用外部模型。B2 保留待办。

### 2026-12-16 · GPT Work · PERF-B1 两阶段隔离交付

- #76@dd7a9dd（代码 441d9dd），[报告](https://github.com/jisoonei/StudyFlow/blob/dd7a9dd07685b5ef57a71d49f0217ffc508fbc1e/docs/PERF_B1.md) 与 [CI](https://github.com/jisoonei/StudyFlow/actions/runs/49714373877) 已回读。原 24 路径、32 模型和 28 份旧响应不变。摘要、分析、分页、任务查找及全量读取优化。未扩大连接池，无迁移。
- MySQL 合成库 600 秒 60 批 20 人，2100/2100 成功，900 次摘要 P95 442.43 ms，旧历史 2206.35 ms。单独 20/30/40/50 人各三批摘要 P95 487/616/748/1030 ms。另测进程连接借还 941/941。原始记录和复核脚本保存在 StudyFlow-B1-Phase2-20261216.zip。隔离服务正常退出。
- 后续 B2 任务创建幂等、编辑冲突、完成与提醒重试。ECS 镜像、统计信息、账单、实际负载与双端接入另验。旧客户端仍读全量，未上线。第二阶段回退 dd7dfaa，整体保留 10f34f1；客户端切换后需先回切客户端。

### 2026-12-16 · GPT Work · PERF-B1 第二阶段提交

- #76@441d9dd 增量六文件远端已核对。全量 sessions 与 tasks 读取分别在取连接前排队，返回字段和旧筛选保持兼容。隔离验证 67 项通过，MySQL 每页 100 实翻 10000 事件和 500 项任务、批查 100 项通过。未部署。回退上一阶段 dd7dfaa。混合测试按 10 秒一批，若中断不拼接样本。

### 2026-12-16 · GPT Work · PERF-B1 混合验证

- MySQL 真实翻页 10000 事件及 500 任务无重漏。15 旧 + 5 新时摘要 P95 4362.7 ms。针对复现问题在同一后端分支补旧 sessions/tasks/profile/goal 四个 GET 的连接释放，保持原字段、顺序和全量兼容，复测混合访问。

### 2026-12-16 · GPT Work · PERF-B1 第二阶段认领

- 核对 3948cc6、#76@dd7dfaa。继续在该草稿分支实现分析、双键游标、按 ID 查任务与隔离回归。仅后端、测试和契约，不切客户端和生产。

### 2026-12-16 · GPT Work · PERF-B1 首页摘要

- 由 2db219d 登记恢复。临时工作区清理后从 10f34f1 重建，#76 perf/b1-summary@dd7dfaa 六文件回读相符。[隔离报告](https://github.com/jisoonei/StudyFlow/blob/dd7dfaa0b1778868bfa6cd8fccf598ec960f6be3/docs/PERF_B1.md) 分开记录前轮及恢复后测试。今日、本周、七天、连续、任务、目标和资料按账号读取，查询与归还同一线程。不改 /stats、连接池、客户端和迁移。
- 61 项通过，[CI](https://github.com/jisoonei/StudyFlow/actions/runs/49711182811) 四项成功。MySQL 跨年及账号隔离、事务回滚通过。55 人合成库，20 人每 10 秒一批，更新隔离库统计信息前后各 120 请求，均无错误，P95 2057.7 → 333.6 ms，全表扫描转为已有索引。生产未知。恢复后原始读数已存 StudyFlow-B1-20261216.zip。
- 旧四路仍有超时风险。下一步分析、双键游标分页、任务查找、混合负载与长测，双端切换另验。ECS 现场和余额未核，不自动部署。回退保留 10f34f1，#69/#74/#75 未动。

### 2026-12-15 · GPT Work · B0 及双端体验反馈

- B0 · 真实 FastAPI 和 MySQL 8.0.46 隔离测试。每账号一万条历史、500 任务，四路并行，10 秒一批。1 人 10 分钟 60 次 P95 472.6 ms、5 人 10 分钟 300 次 P95 1900.5 ms、5 人 30 分钟 900 次 P95 2054.5 ms。三段全部 200。最后一段 API/MySQL 峰值 231/542 MiB。另测 20 人同时打开，80 请求中 27 次 QueuePool 超时，未升至 50。不能据此推算生产人数上限。重复提交相同新任务两次得到不同 ID，独立计时同 clientId 可去重。合成库备份还原四表计数相符。
- 正式站首页和两条健康路径仅只读确认。ECS 镜像、生产峰值、余额、异地恢复待现场核实。B0 报告、逐分钟证据及只读脚本交付给项目方。B1 先定位连接持有时长，做兼容摘要和分页，保留统计口径。
- [Web #74](https://github.com/jisoonei/StudyFlow/pull/74) 基于 926f057。[小程序 #75](https://github.com/jisoonei/StudyFlow/pull/75) 基于 #69@a0e2ade。两份草案均未合并。网页改启动图及本机查询，双端同步本地学习建议及多轮追问，不启用外部模型。320/390px 浏览器已测科目、改时长、任务预填、专注准备。Web 80+20 回归通过，另测 20 句网页表达有 4 句不合格（预算、今日统计、跨周和提醒查询），不视为独立盲测通过。
- J 的四个 WXSS 通配选择器导致编译错误。K 包 SHA256 4a2dbef7545a6a9fd79d4e77e774c1cc9337caf68fffc71de37e60993a3ff140，离线 11 页 5 栏。源码检查、24 项 Node 测试、离线 H5 和解包 WCSC/WCC/JS 检查通过。微信开发者工具及真机未测。私有预览只用示例数据，不替换生产。回退保留两条基线，停止分发候选即可。

### 2026-12-15 · GPT Work · WEB-REL-03 网页正式发布

- 用户批准全部已完成修改。#73 合入 #72，#72 合入 main@926f057，与 7d6e2f5 文件相同。相对 6360580 共 7 文件。tsc、生产构建、80+20 语句、历史与账号隔离回归通过。正式域名首轮仍旧，复查首页、JS、CSS、清单、三图标均 200 且字节匹配，普通路径首页/JS/CSS 也匹配。/api/health 200 ok。无正式账号写入或物理真机测试。
- 任务菜单同层移动、紧凑表单、待办草稿识别；本机按账号近 30 条消息、下拉每次 5 条，写入裁剪后无法靠回退恢复超限内容。回退可 revert #72 主线合并至 6360580 文件状态。后端统计与分页为评估建议，未改服务端或云资源。下一步真机体验。

- 2026-12-15 WEB-PLAN-05 · #73@7d6e2f5 仅 PlanPage.tsx / plan.css，撤回可回到 #72@f208fab。tsc、Vite 生产和模拟构建通过，Chromium 模拟数据 320/390/1280 验证菜单不越界、移动回读、删除取消、编辑、提醒入口。仅私有演示更新，真机待验。容量分析仅静态核对，统计接口全量读用户有效记录，建议先监控并评估 SQL 聚合和列表分页；未改后端、云资源或生产。

### 2026-12-15 · GPT Work · WEB-CHAT-04 下拉历史与移动表单

- 线上核实为 #70。用户取消侧栏和历史按钮，#71 不再推进。#72 从 #70 独立修改，首次不显示旧记录，顶部下拉每次增加 5 条，账号本机共 30 条消息，双方分别计数。下次保存裁剪超限旧内容，代码回滚不能恢复，发布前确认。
- 截图原句「开始一个背单词待办 20分钟」生成可确认草稿。任务和集合编辑器留边、内部滚动。类型、构建、80+20 解析及新增单测已过。临时 SQLite/FastAPI 与 Chromium 模拟触屏 320/360/390 验证轻拉、每次 5 条至 30、确认后只新增一项和窗口缩短。任务弹窗左右各 20px。未真机未部署。

### 2026-12-15 · GPT Work · WEB-CHAT-03 历史对话重构

- 正式域名仍返回 #70 的 index-BLUOPR8m.js 和 index-B7oqdidD.css，用户截图只有新对话且仍显示预设互动，无法由截图确定设备加载原因。不要通过清理站点数据排障。
- #71 保留本机账号键和 20 段 × 60 条文字。左侧栏支持分组、标题正文搜索、置顶、改名、二次确认删除及底部设置。单纯打开不改时间，旧消息不恢复操作权限。临时 FastAPI 与 Chromium 320/390/1280、构建与解析及历史单测通过。另交付可点击示例，未改生产站。回退 6360580。

### 2026-12-15 · GPT Work · WEB-REL-02 网页反馈版本发布

- 用户要求上线后合并 #70，main@6360580 与 9819ace 文件一致。正式域名完成切换，首页、脚本、样式、清单、三图标 7/7 类型和字节匹配。API 健康检查 200 ok。
- 同一生产构建在 Chromium 320、390 以隔离 API 验证两个首页入口、截图原句、改时长、确认后单次写入、历史删除和换号隔离。未写生产账号。旧对话无法补回，后续默认在本浏览器分账号保存，可关闭。未新增模型调用或改后端。回退点 6c4af1b。

### 2026-12-15 · GPT Work · WEB-CHAT-02 网页体验反馈

- 原句「给我设置一个背单词的任务 20分钟」原判 tasks，现走草稿。可追问怎么背、调整时间及确认进入计划页，最后点添加才写入。保留原有底栏，手机首页学习搭子、学习提醒并列直达。按账号本机保存 20 段、每段 60 条，支持关闭、删除和文字回看，不恢复操作权限。旧版本未存的聊天无法找回。
- #70 对应 9819ace，类型与构建、80+20 和新增单测通过。隔离 FastAPI/SQLite 与 Chromium 320/390/1280 复现原有计算机网络待办、改为 15 分钟及只新增一次，验证刷新后回看、删除、换号隔离。未在微信或物理真机验证，未部署。回退 6c4af1b。仍是规则式对话，未接真实模型。

### 2026-12-15 · GPT Work · MINI-REL-01 小程序累计候选

- #53–57、#61–65 已串联在 a8baa98。以此为父提交的 #69 直接面向 feature/backend，11 个独有提交、94 文件，除 docs/README.md 外均在 miniapp。远端树 2418392 与本地测试树一致。保留旧草稿供比较，不重复合入。网页 main@6c4af1b、后端、微信后台和云资源均未改。
- 客户端选用云托管时执行 wx.cloud.callContainer，开发默认直连。统一云路径 /api/v1，不自动降级或重放写入。发布步骤见 [RELEASE.md](https://github.com/jisoonei/StudyFlow/blob/a0e2ade/miniapp/RELEASE.md)。修正体验文档旧页数与旧注入说明。
- 类型、微信与 H5 构建通过，仍有构建体积提示。Node 23 项及另时区 4 项通过。真实客户端直连与模拟 wx.cloud 分别通过临时 FastAPI/SQLite 绑定、迟到 401、账号隔离、重试，均为 2 条共 5 分钟。320/390 隔离网页与 H5 联调通过任务互通、计时修正删除、离线重试，另测助手建议、复盘、换号。J 版两宽度各三场景通过。
- 普通开发包、体验包均被检查拦截。模拟标识候选包 1533257 字节，11 页 5 栏，静态零阻断仅验证流程。真实 AppID、云环境与服务、备案、预算、换码绑定及真机仍未验。无对外发布。撤回新增适配回到 #65，保留体验数据。

### 2026-12-15 · GPT Work · WEB-REL-01 网页正式发布

- 用户授权发布。main@723e069 → [#68](https://github.com/jisoonei/StudyFlow/pull/68) → main@6c4af1b，合并树与候选 9586041 无差异。此前 B1/B2/C 默认关闭的记录仅代表当时状态。正式版启用 LOCAL、ACTIONS、INSIGHTS，CREATE 关闭。桌面侧栏「学习搭子」，手机首页「更多 → 学习搭子」。计时、提醒仅在支持本机能力时执行，创建任务保留手动确认。
- 类型检查、正式参数构建、80+20 解析、动作与账号隔离、计时恢复、双时区复盘与开关对照通过。Chromium 320/390/1280 使用合成接口数据，从菜单进入并验证推荐、断网换项重试、复盘、提醒和计时。未用真实生产账号做写入验收。
- 正式域名首页、主 JS/CSS、清单与三张图标共 7 项 HTTP 200 且与构建逐字节一致。中断恢复后再次核实 main、首页及 index-hbmMvAp3.js 一致，API /api/v1/health 返回 200 ok。未改 ECS、数据库、小程序，未调用模型或开启广告。
- 回退可恢复 723e069 对应网页产物，保留本机计时和提醒数据。B3 直接新建仍需生产基线与恢复演练，未随本次启用。

### 2026-12-15 · GPT Work · AUDIT-01 发布审计完成

- 以交接簿 9df0dbe 为起点。67 个 PR 中 23 已合并、3 关闭未合、41 草稿。#17–20、#22–24 的提交已在 main 历史内，勿重复合入。#21 为备选，#29–31 需重审最新基线。未关 PR 或删分支。
- 网站沿用既有验收，暂留联网 PWA。生产后端上次记录 863a7df，本轮未查线上镜像、迁移版本或账单。main 与 feature/backend 已分叉，禁止在本轮整枝互合。
- 小程序 #53→54→55→56→57→61→62→63→64→65 累计仅 miniapp 90 文件。#65 直接目标为 #64。建议在隔离分支对最新 feature/backend 做一次整体集成审查。J 本地体验仅验交互，助手只读建议不代表真实模型或完整 AI-07。
- 下一步先区分体验和正式构建，校正 preview/README.md 旧页数。已有常规包 11 页 5 栏，需核实 AppID、启用域名校验、阻止本机 API 回退。云托管传输尚待实接。备案与费用确认后，隔离环境演练备份恢复，再验微信登录绑定、换号隔离、同步、重试及进程恢复。
- 网页 #51 写操作上线前核验 #48 回执与幂等，旧 c3 迁移和 #48 路线不能直接叠加。#66–67 内部额度逻辑待 MySQL 并发、资格和真实验奖。广告及模型不作为基础版发布依赖。本次仅审计，未部署或开通付费资源。

### 2026-12-15 · GPT Work · M-01-QA 额度恢复演练
- #67 test/m01-recovery@79a68de 基于 #66。临时 SQLite 连续三轮提交前后异常退出、每轮四组八进程争用、跨日去重及未决保留通过。原 12 项回归通过。
- 本机无 MySQL 或 Docker，已离线生成 MySQL 迁移 SQL，非 CI 环境脚本拒绝运行符合预期。真实命令和隔离前提见 docs/M-01-PREP.md。仅测试和文档，回退至 #66，不影响 J 版、服务或开关。未接广告、未调用模型、未部署。

### 2026-12-15 · GPT Work · M-01-PREP 后台额度与奖励预留
- #66 feat/m01-quota-reserve@50f0667 基于 #48，f1 → f2a010000001。仅内部服务与迁移，默认关闭，无路由、SDK、真实核验器、模型、广告或支付，例示次数未定为运营参数。J 版不变。
- 临时 SQLite 12 项连续三轮通过，含 8 线程同凭证去重、上限、跨日、回退保护。独立回环 HTTP 冒烟 14 项通过，业务新增额度事件 0。未验真实 MySQL 并发、平台资质、可信核销、生产恢复和模型预算。详见 docs/M-01-PREP.md，优先退应用保留台账。未合并、未部署。

### 2026-12-15 · GPT Work · AI-05C-M 小程序学习搭子
- feat/ai-05c-miniapp@a8baa98，#65 基于 #64，适配 #51 只读规则。StudyFlow-Mobile-J.zip 包含 H，体验构建显式开启 TARO_APP_COMPANION_INSIGHTS，常规默认关闭。仅当前会话学习数据，无模型、广告、外发或部署。
- 类型、微信和 H5 构建、Node 19 项及另时区 4 项、320/390 临时 FastAPI + SQLite 只读及切号、六组离线回归通过。复现见 miniapp/tests/coach.md。真机、正式接入和真实模型仍待验，回退 #64。

### 2026-12-15 · GPT Work · F3-04I 双端隔离回归
- #64 暂存树 cf3cf2a 对应 d16cd3a。H5 常规构建指向 127.0.0.1:18772，网页 main@723e069，使用项目 FastAPI 和临时 SQLite。tests/run-joint.sh 320 390 退出 0，双向任务、关联完成、历史修正删除、断网/已写入但响应丢失后重试去重均通过。
- 临时扩展 tests/home.py，在 320/390 以甲账号新建倒数日，学习搭子读回并复盘，再登出换乙账号检查首页和搭子均无甲数据，资料、目标、401、暂停恢复和分页均通过。临时测试服务已关闭。未改业务源码或体验包，无需重下。未连接正式站或真实模型，微信真机、授权与正式通道仍待验。

### 2026-12-15 · GPT Work · F3-04H 统一体验候选
- feat/f3-04h-study-links@d16cd3a（#64，回退 #63@20cf03e）。StudyFlow-Mobile-H.zip 包含此前 F/G。按账号隔离本机日程、提醒关联待办、首页下一项与倒数日、搭子查询及准备专注。任务完成停止提醒。仅本机前台，同日 30 分钟内返回可补提醒。无模型、广告、微信后台推送。
- 保护原计时任务，暂停和保存中也不切换，隐藏页停止轮询。typecheck、weapp、离线 H5、Node 15 项、320/390 各三组离线浏览器流程通过，含暂停刷新、切换任务、补提醒去重。GitHub PR 首尾提交与本地暂存树一致，当前工作区的本地 HEAD 仍是 #62，续接请用远端 #64。
- 微信真机后台回收、日期时间选择、键盘、图表、登录与绑定待验。正式包仍待 AppID、域名校验、API 地址和云托管路径确认。未合并、未部署。

### 2026-12-15 · GPT Work · F3-04G 小程序学习统计
- feat/f3-04g-analytics@20cf03e（Draft #63，回退 #62@a0dae8a），对齐网页近七日趋势、本周科目与专注时段、近三月足迹及 18 项成就。只从学习事件累计时长，无模型或广告调用。
- typecheck、weapp、离线 H5、Node 12/12、320/390 浏览器验收通过。StudyFlow-Mobile-G.zip 包含 F 版。重现见 miniapp/preview/build.sh 与 check.py。
- 微信真机图表、软键盘、授权与绑定待验，正式包 AppID、域名校验、API 地址和云托管路径仍待确认。未合并、未部署。

### 2026-12-14 · GPT Work · F3-04F 小程序与网页一致性
- feat/f3-04f-web-continuity@a0dae8a（#62，回退 #61@3463ff1），按 main@723e069 移植水獭素材、七日分册与回访小票，重排首页、计划、专注、我的和登录。底栏中央学习搭子仅本地规则，未接模型、广告、手机号验证。
- 类型检查、weapp、离线 H5、Node 10/10 通过。320/390 浏览器验证小票签收、复盘、计时回写、存储隔离与模拟登录。StudyFlow-Mobile-F.zip 仅离线体验，前台提醒和倒数日只在体验包。无正式发布。
- 微信真机布局、软键盘、真实微信授权和绑定未验，正式包检查仍有 AppID、域名校验、本地 API 地址、callContainer 路径四项待确认。

### 2026-12-14 · GPT Work · F3-04E 小程序体验补充
- #57 → feat/f3-04e-preview@3463ff1，草稿 #61 已回读。按用户截图修正猫咪、纯文字底栏、不可见登录及缺失入口。标准候选保留真实登录路径，换水獭、补图标和月历。体验包使用本机小窝、助手、前台提醒、倒数日与模拟登录。回退 #57。
- 类型检查、微信构建及 H5 320/390 联测通过。未在真实微信验证，网页完整书桌与图表尚未全量移植，无模型或后台推送，正式上线仍需另验。未合并、未部署。

### 2026-12-14 · GPT Work · AI-05D 回复降级与会话隔离
- #59@0c5be0c → test/ai-05d-reply@5846b8b，草稿 #60 已回读。仅 tests 与 docs/AI-QA-02.md。网页原有本地模板与四个模拟选项，未改产品。撤回草稿即可。
- 演练修复可变请求对象影响归属、异常时间类型抛错。双时区回复 9 项、原并发 9 项通过，联合 95 条自动通过、5 条外部验证。评分工具通过不计独立盲测。
- 无真实模型调用、未合并部署。四项固定短句不代表真实自由文本质量。真实供应商、独立题、微信 77 和现场核验仍待办。

### 2026-12-14 · GPT Work · AI-05D 预占与异常演练
- #52@0ab2304 → test/ai-05d-reservations@0c5be0c，草稿 #59 远端回读一致。仅 tests 与 docs/AI-QA-02.md，撤回草稿即可。#58 保持独立。
- 9 项合成演练三轮通过。同键、同账号、共享包与全站末次额度每组 8 个进程仅预占一次。跨日未知状态保留，单次同意不可重复，迟到确认不释放其他请求。旧预算、盲测评分器回归通过，非独立盲测成绩。
- 仍需独立盲测、微信 77、真实供应商硬停付、真实计数、生产基线与恢复验证。智谱历史预占不变。未开通、未外发、未合并、未部署。

### 2026-12-14 · GPT Work · F3 与学习搭子恢复演练
- #48@ec95d8f → test/f3-ai-recovery@a48efbc，草稿 #58 已远端回读。仅测试及 docs/F3-AI-RECOVERY.md，撤回草稿即可。main@723e069 与移动候选 a915b7d 树一致，不重复移植 PWA。AI-02 至 04 历史 Mock 不重复实现，按 V2.1 本地优先。
- SQLite 64 项通过，c3 → d4 → f1 备份恢复、独立副本降级和跨端同键重试通过。旧 b6 与 f1 不可直接叠加。#57 直连及模拟云调用通过。#52 网页类型、构建、联合 75 固定 + 20 自编、双时区及 Chromium 320/390/1280 通过，覆盖 68/69/72/75。
- 微信 77、真机、独立盲测、生产版本、MySQL 现场备份恢复和发布回退点待核实。未调用模型、未开通资源、未合并未部署。

### 2026-12-14 · GPT Work · F3-04D 独立本机体验包
- 核对 #53 至 #56 版本。#56@9e0068f → test/f3-04d-preview@74cb27a，草稿 #57 远端回读一致。仅 miniapp/preview，临时构建副本使用独立数据与计时键，无正式账号登录。回退到 #56 即可。
- 类型、微信包与 H5 构建、9 项 Node 测试、320/390 H5 新建任务与专注 7 分钟、合计 27 分钟刷新历史回读、41 项压缩包条目核对通过。游客配置供开发者工具导入，未实测微信开发者工具与真机，禁止发布。
- 备案审核中。F3-04C 正式接入条件不变，未开通云资源、未合并部署。AI-02 暂停。

### 2026-12-14 · GPT Work · F3-04C 微信调用与发布预检
- #55@ea5d5fa → test/f3-04c-sdk@9e0068f，草稿 #56 已远端回读。仅改 miniapp/tests 和 miniapp/F3-04C.md。Node 测试支持批量运行，保留原统计回归命令。撤回草稿即可回退。
- 类型检查、8 项 Node、上海与洛杉矶双时区、直连与模拟 callContainer 临时库联测通过。均为两条事件 5 分钟。微信开发包构建通过，预检拦截游客 AppID、域名校验关闭、本机地址、无云调用标识。未接入 SDK 或真实云环境。
- F3-04/05 下一步核实主体、备案、地域与预算，按文档真机交接单复验。模拟结果不作真实接入凭据。未开通、未合并、未部署，AI-02 暂停。

### 2026-12-14 · GPT Work · F3-04B 单库契约
- #54@916b908 → test/f3-04b-transport@ea5d5fa，草稿 #55，远端回读一致。仅 miniapp/tests/transport.py、transport.cjs 和 miniapp/F3-04B.md。无需小程序或云服务直连数据库，两端共用现有 API，生产行为不变。
- 临时 SQLite + 真实 FastAPI 和客户端，模拟 Taro 与微信换码。网页令牌回读 120 秒任务与丢响应重试的 3 分钟独立记录，共 2 条 5 分钟。切号、401、404、409 通过，后端身份套件 14 项通过。
- F3-04/05 仍需核实主体、备案、隐私、地域、调用许可、出流量及预算、迁移与恢复，再做真实 SDK 与真机验证。应用层通过不代表云通道可用。未开通、未合并、未部署，撤回草稿可回到 916b908，AI-02 不变。

### 2026-12-14 · GPT Work · F3-04 双端隔离验收
- [#54 记录与复现](https://github.com/jisoonei/StudyFlow/blob/916b908/miniapp/F3-04.md) 已回读，4 个文件仅测试与文档，可回到 #53。网页 main@723e069 + H5 320/390 + 临时 FastAPI/SQLite。任务双向创建完成 6+7 分钟，网页独立 30、改 20、删除，H5 读回累计 43→33→13。H5 离线后恢复手动重试，网页及 H5 都模拟已提交后丢响应，原 clientId 重试各仅一条。双端通过切页或刷新读回。小程序历史只读，反向修正删除未测，未改变功能。
- 微信身份 14 项模拟通过。开发包 8 页 4 tab，游客 AppID、域名校验关闭、本机地址、无 callContainer，检查按预期阻断。保留路线 B，须先核实主体、备案、隐私、成本、可信入口与共用数据库方案；未开资源、未真机、未发布。ECS 基线、备份恢复及网页回退点仍待现场核验。

### 2026-12-14 · GPT Work · F3-03C 及现场只读预检
- 用户指定接手 Trae 两项工作。小程序 [#53](https://github.com/jisoonei/StudyFlow/pull/53) 10f34f1 → c5c0fc8，13 个文件仅 miniapp/，已回读。首页、统计与历史、个人资料和目标。北京时间按事件汇总，本周从周一起，另列近七天。保持原四个 tab。回退用 10f34f1 小程序构建，不修改数据。
- typecheck、weapp、H5 构建和双时区测试通过。H5 webpack 有体积建议警告。Chromium 320/390/430 + 临时 FastAPI/SQLite 通过 55→51→40、暂停未记账、模拟 66 秒确认仅新增 1 分钟、历史分批、资料保留头像、目标、重试、两账号与 401。[CI 49227657689](https://github.com/jisoonei/StudyFlow/actions/runs/49227657689) 四项成功，小程序单独在本地验收。未验微信真机、正式双端。未合并未部署，Trae 无需重做。
- ECS 健康页刷新 ok，但无 SSH 运维会话、Cloudflare 停在登录页。#52 增补 [只读脚本](https://github.com/jisoonei/StudyFlow/blob/0ab2304/tests/onsite-readonly.sh)，已在两个固定版本和异常夹具模拟通过，未在生产执行。需在部署根目录用 bash 运行，核对镜像 ID、已知文件匹配、迁移头及两表可见性、最新 gzip。不能代替部署记录、隔离恢复、异地副本或 Cloudflare 回退点。sudo 仅本人输入，保持暂停发布。

### 2026-12-14 · GPT Work · F3-03C 提交与 AI-06A 现场核验接续
- #53 已回读，隔离 H5 三档通过，详见 miniapp/F3-03C.md。AI-06A 现场连接不可用，接续 #52@57b04d0，仅增加可在现场执行的只读核对工具，不修改服务器。

### 2026-12-14 · GPT Work 接手 Trae 待办
- F3-03C 从 10f34f1 接续，仅 miniapp/。AI-06A 现场只读核对接手，HTTPS health 返回 ok，当前无 ECS 运维会话，Cloudflare 未登录，生产基线与备份恢复不能由健康页推断。Trae 暂停，避免重复开工。

### 2026-12-14 · GPT Work · AI-QA-02 离线试用准备
- [#52](https://github.com/jisoonei/StudyFlow/pull/52) test/ai-readiness@57b04d0 已回读，仅文档和测试。评分工具原可漏判意外计时变化和缺失字段，改为验证实际效果、五类覆盖及输入、预测、答案独立封存摘要。新命令见 docs/AI-06A.md。95 条模拟回归、双时区、20 条自编流程自测通过。独立成绩尚无。
- [复现说明](https://github.com/jisoonei/StudyFlow/blob/57b04d0/docs/AI-QA-02.md)。18d0485 隔离 SQLite 原版升级回退重放与两套可复现源码包解包兼容演练通过。兼容包仅供已迁移 b6 的环境评估。未构建镜像、未验生产备份。AI-05D 仅离线演算，真实调用和扣次为零。
- Trae 待额度恢复。独立出题、物理真机、微信 77、生产基线、恢复证据和前端回退点未齐。未改运行时、未部署。需要撤销工具变更可使用 #51，旧评分结果不可作放行依据。

### 2026-12-14 · GPT Work · AI-05C 换项异常回归
- #51 aec7813 → [bb3f50e](https://github.com/jisoonei/StudyFlow/commit/bb3f50e)，已回读。320px 复现换项断网后丢失建议、消息键重复。修复后只允许同账号在原有效期内重新换项，不恢复旧卡片或启动授权。统一消息编号。
- 临时 18d0485 FastAPI + SQLite，INSIGHTS 开关两态分别通过类型检查、构建与 Chromium 320/390/1280。新增断网重读、旧卡片及序号不能启动、换号清除、空历史验证。双时区、75+20 增量、B1、B2、账号隔离和计时恢复通过。
- 回退该修复可恢复 aec7813，关闭 INSIGHTS 仍保留编号修复。未改后端、小程序、生产或付费服务。独立盲测、微信 77、物理真机和现场版本、备份恢复、回退点仍待核验。

### 2026-12-14 · GPT Work · AI-05C 本地安排与复盘
- [#51](https://github.com/jisoonei/StudyFlow/pull/51) feat/ai-05c-local@aec7813 以 #50@343e700 为基线，远端树回读一致。仅网页、测试和文档，未改后端、小程序、视觉或操作开关，未调用模型。建议不写入，鼓励不读取记录。
- 类型、构建、上海及洛杉矶时区验算通过。今日/七天 55/75，修正后 50/70，进行中 8 分钟另列。INSIGHTS 开关两态固定 75 + 自编 20 增量一致。模拟另列 5 项，68/69/72/75 已由 Chromium 320/390/1280 与临时 18d0485 FastAPI + SQLite 故障联测覆盖，77 待微信端。非独立盲测或真机。
- 默认关闭，需 LOCAL 与 VITE_COMPANION_INSIGHTS 同开。回退关闭后重建或恢复上一核验网页产物。不部署、不合并，仍缺独立盲测、物理真机、生产版本与备份恢复和前端回退点。Trae 既有分工不变。

### 2026-12-14 · GPT Work · AI-06A 发布准备
- 旧基线独立候选 [18d0485](https://github.com/jisoonei/StudyFlow/commit/18d0485)，未引入微信身份迁移。仅适用于核对无误的 863a7df/c3 环境。b6 与 #48 的 f1 不能串行创建相同表，严禁直接互并或覆盖现网安全配置。
- [CI 四项成功](https://github.com/jisoonei/StudyFlow/actions/runs/49192999405)，pytest 48，MySQL 8 表差、八并发、逻辑恢复及重放通过。SQLite 旧版→新版→兼容旧版→新版，回执保留，未重复创建。非生产备份演练。
- test/ai-06a-blind@343e700 修复损坏标记误提交，已回读两树。三档 Chromium、构建、类型与模拟回归通过。独立评分工具仅完成自测，未计盲测成绩。[验收与发布清单](https://github.com/jisoonei/StudyFlow/blob/343e700/docs/AI-06A.md)。
- 后续仍需现场版本、回退及备份恢复证据、真机和独立出题。原 Trae 任务顺序不变。未上线、未启用真实模型。

### 2026-12-14 · AI-05-JOINT · GPT Work
- #45@647d174 → #47@be5b2ec → fix/ai-05-pilot@ec95d8f；#46@9b7add9 → test/ai-05-joint@3a17a03。已核对远端树。修复末尾取消、改时误写与复合时长错读。后端新增体验账号限制和 Compose 变量，默认关闭。
- 后端 pytest 62 通过，[#48 CI 四项](https://github.com/jisoonei/StudyFlow/actions/runs/49144761174)成功，日志确认 MySQL 八并发、三表逻辑恢复及重放通过。网页类型/构建、固定 80 预览、75 组模拟增量、20 组新增同义回归、944 个时长组合通过。Chromium 320/390/1280 联调覆盖断网、503、401、跨标签切号等。
- 暂不部署。API 健康正常，仅凭健康页无法确认运行基线。旧登记 863a7df 与 #48 之间含未上线微信身份迁移，镜像启动自动 upgrade head，不能直接发。尚缺现场版本/备份恢复与回退点、物理真机、独立盲测和小程序 77。[联合报告与 Trae 现场指令](https://github.com/jisoonei/StudyFlow/blob/3a17a03/docs/AI-05-JOINT.md)。保留现网及全部旧入口。

### 2026-12-13 · GPT Work · AI-05B3 任务创建与计时
- [后端 #45](https://github.com/jisoonei/StudyFlow/pull/45) 10f34f1→647d174；[网页 #46](https://github.com/jisoonei/StudyFlow/pull/46) 9f94474→9b7add9，双树回读一致。旧接口可能忽略可选键，改用 /api/v1/task-requests，回查键走请求头。原接口、小程序、结算不变。
- 后端 pytest 61 通过（SQLite 五并发、回滚、跨账号、删后不重建等），SQLite 升降升及 schema check 通过；[#45 CI](https://github.com/jisoonei/StudyFlow/actions/runs/49143583931) 四项成功含 MySQL 迁移和容器启动。
- 网页本地类型、构建、B1 80+20 预览、B2/账号/计时及关闭 B3 回归通过。Chromium 320/1280 + 隔离 API 验证旧端预填、响应丢失、请求未送达、同键重试、刷新、显式继续、模拟抢占及学习事件零增量。
- 默认关闭，未合并、未部署、无模型。撤回先关闭网页 CREATE，服务端停写保留回执及查询。[复现](https://github.com/jisoonei/StudyFlow/blob/9b7add9/docs/AI-05B3.md)。下一步真实 MySQL 新路由并发与恢复、独立盲测、物理真机，未经联合验收不启用。

### 2026-12-13 · GPT Work · AI-05B2 本机动作
- 复核 #43 后从 a15fb52 分出 [#44](https://github.com/jisoonei/StudyFlow/pull/44)@9f94474，已回读树一致。网页复用原计时槽，核对账号、快照与提醒写入结果，编辑和触发同锁。[复现和回退](https://github.com/jisoonei/StudyFlow/blob/9f94474/docs/AI-05B2.md)。
- 通过类型、构建、B1 80+20 预览、B2 动作、账号隔离、计时恢复。隔离 FastAPI/SQLite + Chromium 320/1280，动作开启与关闭两态均通过，含刷新、双标签提醒、模拟写满、无锁退回、无新增学习事件。
- 未测物理真机、通知送达、旧版混开及盲测。未合并、未部署，无模型与后端改动。关闭 ACTIONS 重建退回 B1。下一步评审 B3 任务创建幂等和结果回查，不提前启用写入。

### 2026-12-13 · AI-05B1 · GPT Work

- [草案 #43](https://github.com/jisoonei/StudyFlow/pull/43) 基于 main@723e069，head a15fb52，9 文件远端树回读一致。仅网页与测试、[验收说明](https://github.com/jisoonei/StudyFlow/blob/a15fb52/docs/AI-05B1.md)。VITE_COMPANION_LOCAL=true 仅隔离构建显式开启，默认关闭，可撤回到原入口。未合并、未部署、未动 ECS、小程序、业务接口或外部模型。
- 中文规则、有限追问、候选重查、真实待办与科目、北京近七日统计、原表单预填。文字不自动执行，原按钮和原确认流程保留。本机提醒不承诺跨端。80 个固定样本仅核对 B1 预期，未按 B2/B3 写入效果评分。20 条自拟输入编码前固定，首轮 19/20，修复“从现在开始专注两刻钟”后 20/20；仍需独立未见盲测。
- 类型与两种构建通过。Chromium 模拟接口 320/390/1280px，隔离 FastAPI@10f34f1 + SQLite 320/1280px 通过，验证草稿纠正、取消及旧卡失效、复盘、科目、序号、待办/专注/提醒预填。测试账号预置后零业务写请求，任务及事件数不变，无模型调用；页面已有字体资源请求在测试中拦截。默认关闭 390px 原小结和鼓励回归通过。未测微信真机、独立盲测和后续执行链。
- 下一步 AI-05B2 核对本机计时互斥、启动回执及提醒保存能力，B3 先评审任务去重契约。Trae 的 F3-03C 分工不变。

### 2026-12-13 · 学习搭子架构 V2.1 与路线图 v1.6 · GPT Work

- 基于用户提供的 6152f7a 建立独立文档分支 docs/ai-architecture-v2-1@f6cfc60。原方案保留，架构建议与承诺实现分开。核对 main@723e069、feature/backend@10f34f1、#39 与 #42 后进度。四份文档与样本远端逐文件回读一致。
- 明确网页日期提醒与服务端重复规则差异、任务创建缺请求键、计时启动结果回传、sessions 单一事件源、部分成功及回查。未改变业务规则。先做 AI-05B1，Trae 继续 F3-03C；正式发布、跨端提醒、全局计时、真实模型与付费均无新增授权。
- [80 条样本](https://github.com/jisoonei/StudyFlow/blob/f6cfc60/docs/ai-v21/cases.jsonl) 的 JSON、编号、输入与夹具组合唯一性、分组 40/20/20、24 种夹具引用、预期增量及新增文档相对链接已静态检查。未运行未来解析器或真机，不能记为业务测试通过。

### 2026-12-13 · F3-03B 复审集成与 F3-03C 移交 · GPT Chat
- 核对 Trae 补验交接簿及 [#42](https://github.com/jisoonei/StudyFlow/pull/42)，head 78119cf、base d993f21、ahead2/behind0，仅 miniapp/ 五文件；PR [CI 49136628018](https://github.com/jisoonei/StudyFlow/actions/runs/49136628018) 四项 success，现有 workflow 无 ECS 部署。核查专注记录、恢复、幂等路径，沿用 Trae 报告真实 API16/16、320px与断网/丢响应15/15及构建证据，未重新运行本机测试或读取其临时证据目录。微信真机未验。
- 已用 merge commit 合入 feature/backend@10f34f1，回读 PR merged，合并树与78119cf无文件差异，main@723e069 不变；无正式部署、无新增资源。F3-03C 由 Trae 从新基线自行认领，按现有契约完善首页、统计、个人中心，维持原视觉、学习时长唯一来源及账号隔离；发现接口缺口先登记，不擅改后端。仅小程序独立分支，定向验收后提交PR。AI-05B 并行且不重叠。

### 2026-12-14 · F3-03B 窄屏/断网补验与合并申请 · Trae
- 核对 collab/ledger@6b6eca3、feature/backend@d993f21（未变）、V2.0 双线排期；F3-03B 未集成，不改变 Trae 认领。本轮仅补验与最小修复，不重复已通过测试，不擅自改 UI/功能。
- 用 Playwright + 缓存 Chromium 在真实 320px 视口验证：设置/运行/短时确认弹窗三态 documentElement.scrollWidth=320 无横向溢出，开始按钮（x26 w269）与暂停/结束可见，短时确认弹窗（x27 w266）完整在视口内。
- 真实断网（context.setOffline(true)）：离线时点记录不写入（netA=0），保留暂停快照可重试，恢复网络后重试恰好 1 条；响应丢失（route 拦截首个 POST /sessions：route.fetch 让服务器真实写入后 abort 响应）：服务器已写 1 条而客户端视为失败，重试复用同一 clientId，最终仍 1 条，未重复记账。合计 15/15。
- 实际复现并修复一个窄屏缺陷：320px 下自定义时长输入框被「确认时长」按钮（taro-button-core 默认宽 240px）挤压塌陷、内部 input 宽 0 无法输入。78119cf 仅改 .sf-focus-custom 行 flex（输入框 flex:1 1 auto+min-width:0、按钮 flex:0 0 auto+width:auto），修后输入框 164px、按钮 76px。typecheck/build:weapp/build:h5 均 exit 0（H5 仅体积告警）。
- 合并申请 [PR #42](https://github.com/jisoonei/StudyFlow/pull/42)（feat/f3-03b-miniapp-focus@78119cf → feature/backend，open 非草案），附验收证据；未合并、未部署、未开通付费资源。微信真机验收统一留 F3-04/05。F3-03C（首页/学习统计/个人中心/数据联动）待 #42 集成后认领，本轮未动其代码。

### 2026-12-13 · AI V2.0 定稿及双线排期 · GPT Chat
- [V2.0 方案](https://github.com/jisoonei/StudyFlow/blob/6152f7a/docs/AI_COMPANION_V2.0.md) 与 [ROADMAP v1.5](https://github.com/jisoonei/StudyFlow/blob/6152f7a/docs/ROADMAP.md) 已在独立 docs/ai-01-design@6152f7a 归档并回读。覆盖V1.1/§16模型路线，不删除历史成果。仅本地任务/动态陪伴+受限轻量模型，取消深度模型路线；不扣本地功能AI次数；实际操作经原业务接口与确认规则。广告会员仅规划，零元预算及原UI冻结不变。
- 当前 main@723e069、feature/backend@d993f21；F3-03B@1d83115 待复核/真机，不改变Trae认领。建议每日负责人投入2–3h（含验收），两线各3有效工时/日可并行；网页本地16–24h约6–8开发日，轻量模型另6–10h；小程序核心19–32h约7–11开发日，学伴复用另4–6h。技术准备约1–2周为条件估计，公开发布受备案/审核/资源授权制约，未核实备案状态。下一步AI-05B与F3-03B复核并行，先完成本地版，不被模型或商业化阻塞。方案分支未合并，未修改业务代码、开通资源、付费或部署。

### 2026-12-13 · AI V2.0 方案定稿认领 · GPT Chat
- 用户明确：所有可确定性实现的任务型对话均本地/后端执行，不扣模型次数；仅轻量语言模型提供有限情绪支持和学习方法，取消深度问答/推理/项目代做路线；后期按实际用户和收益评估自愿激励视频及会员。认领仅文档，基线 docs/ai-01-design@e3bbf29，F3 小程序继续独立。预计工时与发布依赖写入V2.0，不作为自动完成承诺；无代码、服务开通或部署。

### 2026-12-13 · AI-05 智谱初测结束，候选供应商重评 · GPT Chat
- 用户截图 M01 返回 headers_timeout（请求已发送，90秒未收到完整响应头），三次 Q01/P05/M01 本地预占已用完；不能确认上游未处理或排队原因。暂停智谱真实调用，不重置计数，不再反复排查、不部署。保留已验收隔离适配及 Mock。
- 官方资料复核：腾讯云 TokenHub 新人语言模型体验额度100万Token、有效期1年、活动截至2026-12-31，未开后付费额度耗尽自动停止；推荐先考察 DeepSeek-V4.1-Flash-1017 原厂直供（deepseek/deepseek-flash）或 Hy4 Flash。百炼部分模型90天免费额度且支持用完即停，作为次选。实际账户资格、服务地域、免费余额和授权待核；仅候选建议，未创建资源、未调用、未改业务代码，不将智谱失败归因于确定排队或全平台故障。其他专项继续。

### 2026-12-13 · AI-05 分阶段超时补修验收 · GPT Chat
- 69096e4 的 CI 49129202665 success；原有额度不重置，Q01/P05 已预占，余1次。用户截图确认标准 API Key 类型正确且显示未使用。官方价格仍免费，账户级欠费保护未独立证实；如已满足原授权及费用确认条件，可在本机用 M01 进行最后一次初测，否则暂停 live。不再重复网络/密钥检查，不部署。

### 2026-12-13 · AI-05 分阶段超时补修提交 · GPT Chat
- #41 候选 69096e4，仅探测器、CLI、测试、文档四文件；连接12秒，发送/响应90秒 socket 超时（非整体硬时限），区分 connect/send/headers/body timeout，新增5项假连接测试，未真实联网；原额度和确认门槛不变。Q01/P05 已预占2次，余1次；本次未调用模型，不动正式站，不部署。当前候选 CI 待核实，不能沿用前一版本通过结果作为本次通过。

### 2026-12-13 · AI-05 第二次探测超时 · GPT Chat
- 用户截图 P05 live 返回 transport_timeout，API Key 仍显示未使用；无法判断请求是否送达，按预占规则保留Q01/P05共2次，余1次。仅诊断补修：连接12秒、响应读取90秒，明确连接/发送/等待响应/读取阶段超时；不重置次数，不自动重试，不改公开路由、费用门槛、模型或部署。先检查控制台调用统计与账单，零扣费条件未核实前不得再 live。

### 2026-12-13 · AI-05 诊断补修验收 · GPT Chat
- bbae39c 的 [CI 49128478066](https://github.com/jisoonei/StudyFlow/actions/runs/49128478066) 四项 success，SQLite 138 passed，AI-04浏览器专属任务按条件跳过。用户截图证实本机已快进至 bbae39c，P05 dry-run 通过，剩余两次初测（Q01预占保留）；尚无新真实调用。当天官方定价仍免费，但账户级零扣费保障未证实，保持 live 门槛。无业务变更、无部署。

### 2026-12-13 · AI-05 探测诊断修复提交 · GPT Chat
- #41 候选 bbae39c，仅调整探测适配器、CLI、定向测试与说明4文件：固定白名单错误码、DNS/TLS/超时/HTTP 状态分类，密钥格式预检提前到额度预占之前；原3次上限与Q01记录保留，禁止重试、充值或输出原始错误/密钥。新增8项参数化/常规测试，CI尚待核实，不将原130通过当成新提交测试结果。无真实调用、无部署。账户级零扣费保护与授权仍待确认，若不能确认只做dry-run。

### 2026-12-13 · AI-05 本机探测诊断补修 · GPT Chat
- 用户报告 Q01 本地预占1次，探测失败，旧Key仍未使用、账户显示0元；curl HTTPS 200，Python 无认证 HEAD /api/paas/v4/chat/completions 返回401，证明目前网络可达但不证明鉴权或模型成功。旧Key未保存，建议删除后另建专用Key。剩余2次，不重置计数；仅改探测诊断及密钥格式预检，保留零费用前提、不真实调用、不部署。

### 2026-12-13 · AI-05 GLM 隔离适配及离线验收 · GPT Chat
- [#41@008317f](https://github.com/jisoonei/StudyFlow/pull/41) 相对 #39@649f5d0 新增5文件，含 assistant_glm/assistant_probe/assistant_probe_cases、test_assistant_glm、[本机操作说明](https://github.com/jisoonei/StudyFlow/blob/008317f/docs/AI05_GLM_PROBE.md)。官方价格/模型/协议本日核实，GLM-4.7-Flash 目前免费、FlashX 收费；免费政策可变、账户授权和上游零扣费保护未核。固定 TLS 主机/模型、禁重定向/工具/自动重试，3500字节输入代理（非精确 tokenizer）、800输出Token、usage/结构/基本泄密校验；真实传输尚未调用。12秒 socket timeout 非总时限，格式检查非语义审核。
- 34固定虚构文本场景（8本地拒绝、2隐蔽越界需人工审查），另含离线异常用例。CLI 默认 dry-run，live 仅用户本机交互终端、当天价格/权限/零扣费确认、专用密钥私下输入；本机持久化最多3次初测（失败亦占），非跨设备或上游硬预算。禁止 CI 真实调用，不发送用户数据。先 Q01，再核对账单后考虑 P05、M01；无法确认零扣费则暂停。不得发密钥给Agent/GitHub。真实回答质量、用量、延迟、账单、公开应用许可、香港ECS连通性和语义安全仍待验，完整评测扩容另行批准。
- [CI 49121089939](https://github.com/jisoonei/StudyFlow/actions/runs/49121089939) success：SQLite130 passed（新增21个参数化/常规用例），MySQL既有AI专项53 passed，迁移往返/HTTP smoke/容器/前端typecheck+build通过；AI-04浏览器专属任务按条件跳过，沿用上次结果。生产主线不变，#41草案未合并；公共chat仍Mock、未接真实网页、无模型调用/费用/ECS操作。AI-06 不得提前认领正式发布；F3-03B仍由Trae待验，不重叠。

### 2026-12-13 · AI-05 认领 · GPT Chat
- 用户同意继续，核对 #39@649f5d0、#40@35c7551、main@723e069、feature/backend@d993f21；F3-03B 已由 Trae 实现待验，避免重叠。官方定价仍为 GLM-4.7-Flash 输入/输出免费；账号授权、零扣费保护与真实连通性未核。仅实现隔离真实传输适配、合成评测和假上游测试；正式 chat 保持 Mock，未提供专用密钥，禁止真实调用、生产操作、付费、合并。真实网页开放另验。

### 2026-12-13 · F3-03B 小程序专注计时与记账实现完成 · Trae
- 认领自交接簿 1fb721d→908b1a0，基线 feature/backend@d993f21（含 F3-03A #36 与 #34 隔离修复），新建独立分支 [feat/f3-03b-miniapp-focus@1d83115](https://github.com/jisoonei/StudyFlow/tree/feat/f3-03b-miniapp-focus)，仅改 miniapp/，未碰后端、AI、网页端；不合并、不部署。契约核实无缺口（POST /sessions 重复 clientId 返回原记录 id、POST /tasks/{id}/complete 重复返回 400、GET /tasks 不传 status 含 done 可回查），未新增接口。
- 实现：独立专注（自由/背诵/刷题/真题模拟）与关联任务计时（复用计划页 focusTaskKey）；暂停/继续；切后台墙钟补算 + 重开按账号恢复（owner 持久化、同账号互斥、checkpoint 保留进行中暂停快照）；倒计时封顶只记目标时长；短时确认（<60s 不记、60–300s 页面内弹窗、≥300s 直记；H5 下用页面内弹窗替代 Taro.showModal）；401 清会话并保留原账号时长待重试。
- 去重与回查：独立记录重试复用固定 clientId（addSession 幂等）；关联任务完成传 actualSeconds，complete 失败（400/网络/迟到响应）先回查 listTasks + getSessions，任务 done 且有对应 taskId 事件即视为成功，避免重复记账；账号切换的迟到响应丢弃，时长留在原账号快照。
- 验证：隔离临时 SQLite + FastAPI 跑 API 契约脚本 16/16——切号隔离（B 看不到 A 任务/会话、B 完成 A 任务 404）、无效 token 401、clientId 重试同 id 且无重复事件、重复 complete→400 无重复 study_event、complete 写事件且 actualMinutes 换算正确；typecheck 与 build:weapp、build:h5 均 exit 0（H5 仅 2 条体积告警）；浏览器 H5 端到端（登录 f3bG→专注 UI→自定义 1 分钟→倒计时到点自动结束→短时确认弹窗→记录成功）；窄屏 320/390 经 rpx 响应式审查（圆环 380rpx、弹窗 max-width 86%、chips flex-wrap）无横向溢出。微信真机未测（单列）：真机冷启动恢复、切号、后台回收、布局与震动待核。回退点 d993f21（弃用独立分支即可，业务基线未改）。

### 2026-12-13 · AI-04 网页接入及短期会话联合验收 · GPT Chat
- 后端 [#39@649f5d0](https://github.com/jisoonei/StudyFlow/pull/39) 基于 AI-03@2e63e14，增量7文件；网页 [#40@35c7551](https://github.com/jisoonei/StudyFlow/pull/40) 基于正式 main@723e069，仅 StudyTipsPage、assistantClient、契约类型、标签样式4文件。两端契约后缀逐字一致；正式 main 和 feature/backend@d993f21 不变，不覆盖 PWA/计时修复，不改 miniapp。两 PR 仍草案，网页 Vercel 自动预览检查成功，未正式发布。
- 会话：服务端 UUID、按 JWT 用户隔离、空闲15分钟逻辑过期（按需清理）、最近6轮、每账号2/全站20个，单进程内存不落盘、不存学习摘要；每轮数据授权独立，重放不增加轮次或额度，过期/他人/已清除统一409，清除204不暴露归属。历史已进入 Mock 适配边界，固定答复不代表实际多轮理解；多 worker/重启不能共享，正式使用前评估。未新增迁移。
- 网页默认旧本地功能；仅 localhost/127.0.0.1/::1 且显式 VITE_ASSISTANT_MOCK_ENABLED=true、VITE_USE_MOCK=false 启用隔离 Mock。保留 A1 视觉、三快捷入口、真实待办及统计卡片；明确模拟标识、停止/新对话、迟到响应屏蔽、当前账号任务核验、拒绝/超限及异常降级；不自动重试、不发外部模型、不写学习事件。旧统计接口口径未改，Mock 复盘按北京时间。
- [CI 49118575263](https://github.com/jisoonei/StudyFlow/actions/runs/49118575263) 五项 success：SQLite109 passed、临时 MySQL53 passed、迁移往返/HTTP smoke/Docker、两端类型/构建；Chromium 使用正式网页基线+隔离真实 FastAPI：默认无 AI 请求，plan/recap、短追问/清除、390px 无横溢、429 本地降级、切号与失效任务、停止/迟到响应、新对话/503 降级通过。首次浏览器运行因 Ubuntu26.04 不支持 Playwright1.56.1 在安装阶段失败，固定 Ubuntu24.04 后通过；无微信/iOS 真机或真实模型质量测试。Vercel 自动预览不等于正式发布。
- AI-05 后续独立认领：先确认免费模型最新价格与权限、实际网络连通性、上游防扣费和合规，按用户授权做极少真实调用；先解决真实适配器、实际 Token 预算与输出审核，不将 Mock 成绩当真实模型认证。无真实 API Key、无外部模型请求、无新增费用、无 ECS 操作。生产构建 SHA 仍未知，不合并业务主线或执行生产迁移；回退为弃用独立草案/保持开关关闭。

### 2026-12-13 · AI-04 认领 · GPT Chat
- 用户要求继续；核对 31bff95、#38@2e63e14 与 main@723e069、feature/backend@d993f21。后端候选内网页仍为旧版本，禁止覆盖正式网页；采用独立后端短期会话分支和基于最新 main 的网页分支，类型契约同步。Mock 默认关闭，现有本地学伴功能保留；不碰小程序、计时、PWA 或其他视觉，不调用真实模型、不部署。联合测试仅隔离环境，生产后端 SHA 未知。

### 2026-12-13 · AI-03 学习数据联动与 AI-02/03 Mock 联合验收 · GPT Chat
- [草案 #38](https://github.com/jisoonei/StudyFlow/pull/38)，feat/ai-03-context@2e63e14，以 #37@2b28197 为父，feature/backend@d993f21 为 PR 目标，仅审阅与 CI。相对 AI-02 增量7文件：assistant.py、assistant_context.py、test_assistant.py、conftest.py、API_CONTRACT.md、前端契约类型及 CI。无新增迁移、UI/miniapp 改动。原 AI-02 分支不变。
- 请求 contextMode 默认 none，不读业务表；显式 plan 取最多5项真实待办/所属集合，recap 取上海自然日今日与近7日截至当前的有效 sessions、完成/待办数及最多8科目分组。单 SQL 一致快照；时长不叠加任务 actualMinutes，软删除/未来事件/他人关联排除，描述及备注不读。只读且不传外部模型。保留 AI-02 白名单、用途、额度、熔断；模式参与幂等指纹，重放不重复占额且实时读取当前快照，不保存个人上下文。
- 最终 [CI 49117388468](https://github.com/jisoonei/StudyFlow/actions/runs/49117388468) 四项 success：SQLite 全套106 passed（81 warnings），CI 专用临时 MySQL 库 AI-02/03 专项50 passed（3 warnings）；MySQL upgrade/downgrade base/upgrade、HTTP smoke、容器启动、前端 typecheck/build 均通过。新增实际任务完成、时长修正、软删除联动及所有权、日期边界、限额和重放回归。MySQL 定向 fixture 仅允许 GitHub-hosted CI 的固定本地测试库，非生产连接；未使用真实模型或凭证。
- 限制：原 /stats 采用运行时本地时区且未排除未来记录，AI-03 采用明确北京时间及截至时刻口径；未擅改原接口，AI-04 显示前需核对口径。服务端短期多轮会话/历史仍未实现，待独立评审，不能称真实 AI 上下文连续性已验收。AI-04 仅可在隔离候选上接入现有 UI；真实模型、生产基线及公开合规另验，零付费原则不变。回退仅关闭草案或弃用独立分支，未合并未部署，无生产数据或服务器操作。

### 2026-12-13 · AI-03 认领 · GPT Chat
- 用户明确要求完成 AI-03 与联合验收。核对 ad26cc6、#37 仍草案、feat/ai-02-mock@2b28197、feature/backend@d993f21；独立分支 feat/ai-03-context，以 AI-02 原型为父提交。仅按需当前账号学习数据摘要与确定性结果，默认无数据，保留 Mock 安全边界和额度，不做 AI-04、不碰 F3、正式站或真实模型。无本地 Git 远端网络，使用 GitHub 接口，CI 及隔离测试证据分开记录。

### 2026-12-13 · AI-02 隔离原型与 F3-03B 分工 · GPT Work

- [草案 #37](https://github.com/jisoonei/StudyFlow/pull/37) feat/ai-02-mock@2b28197，基于 feature/backend@d993f21，远端 7 文件及树回读一致。未合入业务基线，未部署。生产健康接口未提供构建 SHA，禁止据此推断 ECS 版本。
- 仅 Mock，默认关闭。新增 POST /api/v1/assistant/chat、类型与契约、JWT+白名单、用途检查、请求去重、按账号/来源/全站限额、固定保守预占、并发租约和熔断，迁移 f8d1ab03e217。无真实模型、无 UI 与小程序改动。仅固定答复，不代表真实内容质量或安全认证。
- 隔离 SQLite 全套 100 passed；另以临时 MySQL 8.0.46 替换测试连接，专项 44 passed，包含并发、跨午夜、失效租约、共享来源及重放。两库均验证升级、回退 d4b8f1c7a2e9、再升级。前端类型检查通过。停用保留默认关闭即可，回退只在隔离库测试。
- F3-03B 已备好转发指令，待 Trae 认领。后续 AI-03 负责按需上下文和确定性数据，AI-04 网页接入，均未启动。不得自动开通真实模型、付费或上线。

### 2026-12-13 · F3-03A 补验 · GPT Work

- 核对 feature/backend@d993f21（#36，含 #34）及交接簿 f95744b，Trae 的 d50aedc 为合并前记录。已核对本地测试源码与合入版一致。
- Chromium H5 320px、390px 两档均通过。隔离 FastAPI + SQLite，注入首次任务请求 503 后点击重试，验证待办及已完成空态、集合和未分组筛选、已完成任务点击不进入编辑且无删除或去专注操作；注入 401 后令牌清除并出现登录页。操作时页面无横向溢出。
- 未改业务代码或部署。保留微信真机冷启动、切号、授权与布局验收。F3-03B 负责计时记账，AI-02 仍暂停，未调用模型。

### 2026-12-13 · 正式网页上线及小程序集成 · GPT Work

- 用户本轮授权验收后正式部署。#35 合并 main@723e069，树与联合候选 a915b7d 一致。首次访问尚为旧版，发布完成后无参数访问 https://studyflow.linnai.online/ 首页、主 JS/CSS、清单和三张图标均 HTTP 200、类型正确，逐字节匹配本地真实 API 生产构建。JS 包含正式 API 地址和恢复键，/api/v1/health 返回 ok。未写入生产测试数据。
- 隔离 SQLite + Alembic + FastAPI 后端 56 passed。Chromium 测试中专注和任务分别在服务写入后中断响应，专注重试、任务回查，最终 sessions 共 2 条。小程序 #34、#36 已合入 feature/backend@d993f21，与 a330b34 树一致，仅 miniapp 10 文件；未部署后端或提审微信。下一步真机验证，再推进 B，AI-02 暂缓。
- 如需回退网页，基于最新 main 执行 git revert -m 1 723e069，走 PR 并核对目标 69cdb36。仅移除临时入口按 docs/PWA-TEMP.md。小程序如需整批回退在 feature/backend 撤销合并 d993f21（主父 de9af6f），保留隔离缺陷修复需求。
- 用户核实 12-10 16 时至 12-13 21 时共 77 小时消耗 23.07 元，非中国公网流量 0.029 G。按此速度约 7.19 元/日。剩余额度、现金账单与到期策略未提供；不据此推算保证免费天数。未改变云资源或续费设置。

### 2026-12-13 · 移动端补验与亲友临时入口 · GPT Work

- 用户要求保持既有功能设定，涉及改变先告知。主线先完成移动端与小程序验收，再推进 F3-03B 计时和记账。AI-02 继续暂停。未合并、未部署、未动云资源或生产数据。
- #32 @1874cf3 和 #33 @dc62b36 均从 main@69cdb36 独立切出。撤回可分别关闭草案，若以后合入则单独回退对应变更。#32 仅亲友联网使用，见 docs/PWA-TEMP.md。Chromium 360px 清单及可安装性无报错，180/192/512 图标可解码，SW 0。仍需安卓和 iOS 实装。小程序亲友验收后移除声明和资源，桌面图标由用户移除。
- a3b996d 与网页草案本地组合验证，类型和构建通过。短时确认框、成功 Toast 背景均为 rgb(252,250,255)。微信内任务、成就弹窗与层级待核。#33 原账号隔离、timerRecovery 单测通过，模拟接口验证刷新、暂停、保存失败复用 clientId、400 回查、双标签同时启动仅一份快照、25 分钟倒计时延迟恢复仅提交 25 分钟。按账号本地存储未结束计时含描述，不保证后台常驻。无 Web Locks 时互斥尽力而为。正计时异常长间隔未新增自动裁剪规则。仍需真实后端重连、微信回收复测。
- F3-03A d602805 模拟接口 H5 320/390px 任务增改删与取消、集合增改删、科目增删通过。发现退出换号后专注页仍展示前账号标题。#34 a330b34 仅基于 Trae 候选修复，忽略无归属旧关联，必要时重新关联，不删原任务。修后 320px 失败重试、甲关联和乙不显示通过，390px 上述增删改通过。tsc、weapp、H5 构建成功，H5 两项体积告警。进入 B 前验证微信真机冷启动、切号、401 和任务关联。撤回 #34 保留 Trae 原分支，原缺陷未解决前勿发布。

### 2026-12-13 · F2-MOBILE-02 / MOBILE-QA / PWA-TEMP · GPT Work
- 用户明确 PWA 仅供亲友过渡。两组独立变更，保持原功能与视觉，不新增离线缓存、付费、AI 接入或生产部署。补验移动端候选和小程序 H5。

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

### 2026-12-10 · AI-01 V1.1 定稿认领 · GPT Chat
- 用户批准基于免费 API 调整方案并准备开工；核对 feature/backend@de9af6f、main@69cdb36，F3-03A 保持原范围与执行者。仅独立文档分支与本簿，AI-02 后续由执行者认领；无业务修改、无真实请求、无费用。

### 2026-12-10 · F3-03A 开工交接 · GPT Chat（Trae 待认领）
- Trae 经用户转述：本地 feature/backend@de9af6f 与远端一致、工作区干净；PR #28 为 Chat 合并；miniapp 骨架已合入 266abf6，登录分流/绑定提示/401 同步已验收；微信身份表与接口仅开发分支，线上未部署。F3-03 尚未开始；harden.sh、DEPLOY.md 存在。本轮远端 de9af6f 与合并后 CI 48571940915 success 已核对，本机及线上状态沿用报告，不重复测试。
- 开工：Trae 回读本簿、刷新实际基线和本地状态，自行认领 F3-03A 后独立分支实施。复用 miniapp/src/api/types.ts 与 client、现有契约；科目只做现有 GET/POST/DELETE（不另造编辑接口）；集合 CRUD、任务 CRUD（仅未完成任务可编辑）、待办/已完成和集合筛选；删除集合后任务未分组。关联专注入口传递合法任务 ID，未实现计时前明确不可用或留待 B，不制造假计时/假记录。完成任务的写入/时长联动统一由 F3-03B 验证，A 不直接改变完成状态、不写学习事件。
- 验收：本地 SQLite+真实 API，新增/编辑/删除/刷新回读、空态/失败重试、集合删除后未分组、已完成任务不可编辑；A/B 用户数据隔离及退出/切换后迟到请求不得污染新会话，401 仅影响对应会话；窄屏可操作。typecheck、weapp、H5 构建及相关测试，必要时补临时 MySQL 受影响项，不重复身份迁移/生产验收。提交 SHA、证据、未测真机项、回退点与下一步后回读；不合并、不部署、不改网页、不购资源。F3-03B/C 待逐批验收。

### 2026-12-10 · AI-01 学习搭子方案补充：用途边界及反滥用 · GPT Chat
- 首版允许学习方法、课程概念解释、合理的学习编程辅导（小例子/思路/纠错）、任务计划、真实学习数据复盘、专注联动；拒绝与学习无关的通用问答、代做完整个人/商业项目、批量生成代码/文案、自动化代理、API 中转/套壳、刷额度及提示词绕过。不能简单屏蔽编程关键词，以任务范围、规模和目的区分。拒绝时简短引导至学习场景。
- 强制服务端多层约束：登录后可用，初期白名单；输入长度/上下文/输出上限、廉价本地规则先拦明确越界、模糊请求用受限分类且计入额度；模型提示词仅辅助，输出结构及用途校验，不暴露通用模型代理、任意工具、SQL、文件执行或用户自定义系统提示词。按账号/IP/设备风险、短时频率、单用户并发及全站预算限流；检测多号、批量重复及脚本刷量，避免误封共享校园网。并发原子预算预占，失败/超时/重试及分类调用计入实际费用，幂等请求、供应商额度告警/可用硬上限、熔断和后台紧急关闭；预算耗尽回退现有本地能力，不自动升级模型或充值。
- 建议内测月30元、日1元、每账号日20次、并发1、输入4000/输出800 Token、最多最近6轮（均为待批准初值，含分类/重试费用，按实际地域费率重新核算）；对话用途和反滥用须写入正式专项设计及验收，测试越界、伪装学习、拆分长项目、提示注入、多账号并发、额度耗尽、正常课程编程辅导等。模型/价格/地域、数据合规及上游可用性尚需官方核验和实测；未开通、充值、调用或实施。AI 后续独立基于已验收生产业务版本发布，不夹带未部署 F3；小窝深度成长后置仍属路线建议。

### 2026-12-10 · ECS-SEC-01-ARCHIVE 结项 · GPT Chat
- 用户授权；PR #28 的 [CI](https://github.com/jisoonei/StudyFlow/actions/runs/48571430635) success，基线及头不变，无冲突；merge → feature/backend@de9af6f，PR 已 merged，合并树与 b40e61d 无差异，较 266abf6 仅4个安全专项文件。main@69cdb36 不变；保留分支与回退点 266abf6。
- 复用 Work/用户现场三项 PASS，未重新登录 ECS、apply、升级、重启或部署。F3-03A 可从新基线独立认领；AI 学伴 API 与小窝阶段排序正在讨论，未授权实施、购资源或改变 F2 冻结范围。

### 2026-12-10 · ECS-SEC-01-ARCHIVE · GPT Chat
- 用户授权归档；266abf6...b40e61d 领先3、落后0，仅 harden.sh、test-harden.sh、verify-offsite.ps1、DEPLOY.md；PR #28 无冲突。仓库 CI 仅隔离测试/构建，无 ECS 发布步骤；CI 48571430635 运行中，尚未合并。未重跑现场、未操作 ECS、未改 main。
- F3-03A 建议由 Trae 在归档后独立认领，先接通小程序科目、集合、任务及专注入口；保持既有契约、账号隔离和时长单一来源，计时实际写入留 F3-03B。仅本地测试，未开始开发；云托管路线 B 已由用户选定、暂不开通。

### 2026-12-10 · ECS-SEC-01 现场验收结项 · GPT Work
- 接续 4a646fa，用户在 Windows 备份机确认 fix/ecs-hardening@b40e61d 三项全部通过：ECS CHECK PASS、TASK PASS、OFFSITE SHA256 PASS。新版 check 已通过原 Nginx 阻塞点，计划任务状态及最近结果正常，最新备份与 Windows 同名副本 SHA256 一致。未进行新一轮数据库恢复演练。
- 结合既有 SSH、VNC、所示安全组与公网 HTTPS 证据，本次验收结束。ECS-HARDEN 共用本次结果。未执行 apply、未重启或重置防火墙、未全量升级或部署业务。无需线上回滚。脚本与文档仍在独立分支，未合并，后续合并另行决定。


### 2026-12-10 · ECS-SEC-01 · Windows 联合验收入口
- 833cda9 接续。fix/ecs-hardening@b40e61d 新增 deploy/ecs/verify-offsite.ps1 及 docs/DEPLOY.md 操作入口，固定校验 bec015b 的 harden.sh，仅 check、查询任务并比对已有副本。不运行拉取或清理，不改线上。代码回退点 bec015b。
- PowerShell 7.4.19 Linux 隔离测试，模拟 SSH、sudo 和 Windows 任务，真实 gzip、SHA256。正常通过，SSH、预检、任务、缺文件、摘要不符五项异常均拒绝。未合并未部署，实际 Windows 与 ECS 待用户本机反馈 ECS CHECK / TASK / OFFSITE SHA256 三项状态。


### 2026-12-10 · ECS-SEC-01 · 安全组脱敏复核
- 用户提供普通安全组入出方向。所示 IPv4 入站共 5 条，SSH 仅 Workbench 私网段及单一 /32（归属由用户本地核对），80/443 对公网，允许 ICMPv4；未见 3306、8000 或全端口 TCP 放行。出站无显式规则，默认允许。仅覆盖所示组，未改任何规则。若管理出口变化需复核异地拉取连通性。
- 仍待 bec015b 只读 check、Windows 任务及副本 SHA256 比对。不需上传地址、摘要、备份文件或口令。


### 2026-12-10 · ECS-SEC-01 · GPT Work 只读收尾
- 接续 e81018f 与用户现场确认，公钥、VNC 正常，root、密码、交互、Hostbased、Kerberos、GSSAPI、空密码均关闭。无需重复写入。公网浏览器直验 https://api.linnai.online/api/v1/health 返回 {"status":"ok"}。
- [bec015b 操作说明](https://github.com/jisoonei/StudyFlow/blob/bec015b/docs/DEPLOY.md#ecs-sec-01-操作与恢复) 取代旧现场步骤。严格 Go 模板复现旧错误，新版 db/backend 必须 healthy，nginx 仅缺健康检查时允许 running 并核 TLS。禁分页、异常状态、备份过期/损坏、SSH 与回滚隔离回归通过，三文件回读一致。脚本 SHA256 32e1dd847e688321e7c9d8855ed926e64b0ad3e039359945e72054219bd03909。
- 尚无 ECS/Windows 终端和安全组规则，待新版 check 现场结果、所有关联组入出方向及 Windows 最近任务与 SHA256。未执行 PowerShell 或真实 Docker/systemd 回归。未 apply、未改线上、未升级、未重启、未合并或部署。无需服务器回退，代码对照点 0555ff2。


### 2026-12-10 · ECS-HARDEN · Chat 现场预检增量
- 用户现场截图：VNC studyflow 登录成功；SSH 公钥登录及 sudo 可用；sshd -T/-C global/studyflow/root 一致：root/password/kbdinteractive=no，pubkey=yes，authenticationmethods=any；UFW active、默认拒绝入站，22/80/443；宿主机无3306/8000监听；DB/backend healthy，nginx运行，HTTPS ok、三份近期备份、APT周期任务正常。未见自动重启显式配置；已提示暂不重启。
- 0555ff2 上传并执行 check，因 nginx 无 State.Health 而模板报错中止；并非容器故障。建议 Work 修复为 map index/with 安全判断缺失 Health，db/backend 必须 healthy，nginx 无健康检查时允许 running 并配合 HTTPS；systemctl show 加 --no-pager；补回归及同步摘要。未执行 apply，未修改 SSH/UFW/业务服务。现有核心配置已落实，先核对其余认证方式、云安全组和备份拉取，不为形式重复改配置。

### 2026-12-10 · ECS-SEC-01 · GPT Work
- 3c756a4 登记，d8bd5b7 新增同范围 ECS-HARDEN，保留对方记录。请共用 [本次操作说明](https://github.com/jisoonei/StudyFlow/blob/0555ff2/docs/DEPLOY.md#ecs-sec-01-操作与恢复)，勿并行执行或使用线上旧脚本。
- fix/ecs-hardening@0555ff2 仅改 deploy/ecs/harden.sh、test-harden.sh、docs/DEPLOY.md。移除 UFW 与软件包变更，检查 sshd -T/-C、容器、本机 TLS、备份和续签任务。真实 OpenSSH 解析与模拟服务回归通过，远端文件一致。无 ECS 会话，未核实线上、Windows 拉取及真实计时器。应用后 10 分钟未确认自动回滚，手动 sudo bash /root/ecs-sec-01.sh rollback。未合并未部署。


### 2026-12-10 · ECS-HARDEN · GPT Chat 认领
- F3-02 已合并，F3-03 暂缓；核对 feature/backend@266abf6、原 harden.sh、AGENTS 与部署备份说明。旧脚本无生效配置核验、UFW reset、全量 apt upgrade，暂禁执行。
- 先由用户通过密钥与 Workbench 完成只读预检，再定向修订隔离分支及回滚方案。Chat 无本机/服务器 SSH 权限；不索取私钥或 sudo 密码，不部署 F3，不新增资源。待预检输出后实施。

### 2026-12-10 · F3-01 · Chat 定向复审通过
- 核对远端01dea40实际 wechat.py/main.py/models.py/schemas.py/迁移及测试：默认关闭可信头模式，当前账号绑定且拒绝旧字段与自动改绑；两条唯一约束、外键及MySQL大小写排序规则一致；并发完整性错误回滚/回读、有界用户名生成。原四项按当前未启用云托管的开发阶段关闭。56 passed、MySQL/SQLite往返及约束验证为Trae实测报告，本轮未独立重跑。
- 云端启用 WECHAT_CONTAINER_TRUSTED=true 前必须验证可信入口及公网伪造头隔离；配置开关本身不构成来源认证。现阶段保持默认false且不部署微信功能。小程序首次进入先提供已有账号登录并绑定微信、或新用户微信建号两条路径，避免先自动建号再出现409；已有数据合并/改绑暂不实现，不允许静默合并。建议待用户授权将01dea40合并至feature/backend，后续F3-02独立开发小程序框架，复用现有API/类型、保持网页UI及ECS不变，暂不开云托管、不购买资源。

### 2026-12-10 · F3-01 · Chat 定向安全复审（暂不合并）
- 远端 eefb16e 源码：wechat.py resolve_openid 无条件优先信任任意请求的 X-WX-OPENID；main.py 微信登录直接按 openid 签发 JWT；公网调用必须默认拒绝该身份头，仅可在验证可信云托管入口/身份来源后启用，未开通时关闭该模式；当前测试直接发送 header 并预期成功，不构成可信来源证明。
- bind_wechat 接收 current_user 但未校验其与待绑定微信身份/目标账号关系；replace 可移走原微信唯一身份，原随机密码账号及学习数据可能无法访问，旧 JWT 仍有效。先冻结自动改绑，明确绑定身份、旧会话处理和已有数据保留；禁止静默合并、丢弃账号数据。若身份冲突请安全返回409。数据库补 user_id/provider 唯一约束与 ORM/迁移 FK 一致性，验证并发首次登录/绑定冲突、MySQL迁移往返及旧网页账号兼容性。openid 采用精确比较，避免默认 MySQL 不区分大小写的排序规则。生成用户名冲突重试需有界。
- Trae 52 passed/SQLite 往返为其报告，本次仅独立源码复审，未执行真实云托管或MySQL测试。保持原分支、仅定向修复，不开云资源、不部署、不改现有网页；合并待用户批准。当前 ECS 上未部署该新功能。

### 2026-12-10 · F3-02 验收修复与合并 · Trae
- 用户基本验收通过，要求修三处后合并：新建账号后的误导绑定文案、绑定失败提示、401 登录态同步；并固化依赖安装规范。
- 修复（`feat/f3-02-miniapp-skeleton@1eae416`，已合并 `feature/backend@266abf6`）：
  - 微信入口先展示「是否已有网页账号？」分流（我有账号，去登录 / 新用户，用微信创建账号），不再一进来就建号；建号后文案改为“已绑定此新账号，系统不会自动与旧账号合并，如确有旧账号请联系管理员”，不再暗示会自动合并。放弃 `Taro.showModal`（H5 下报 `Failed to resolve module specifier '@tarojs/taro'`），改为页面内选择区。
  - 绑定失败直接展示服务端 `detail`（409 已绑他人/已绑其他微信、401 过期），H5 取不到 code 时提示“当前环境无法获取微信身份”，不再静默或统一文案。
  - `client.ts` 新增 401 广播；`AuthProvider` 启动时用 `/auth/me` 校验会话，任意接口 401 立即清空状态并跳登录页。登录跳转改用 `reLaunch`（`switchTab` 在 H5 从非 tab 页调用会静默失败，导致停在登录页）。
  - `miniapp/.npmrc` 写 `legacy-peer-deps=true`，`npm install`/`npm ci` 不再需要额外参数。
- 验证（本地 SQLite + uvicorn + H5 静态服务，验后已停服、未入库）：
  - `tsc --noEmit` 通过；`build:weapp`、`build:h5` 均成功。
  - 点击微信入口出现分流区，文案与两个按钮符合预期；选「我有账号」回到登录区。
  - 密码登录后无需手动操作自动进入 `#/pages/index/index`，显示问候与四个 tab。
  - 注入 `bad.jwt.token` 后刷新：`GET /api/auth/me` 返回 401，`sf_token` 被清空，停留登录页且不再显示已登录问候。
- 未做：未部署、未改网页、未开云托管、未新增资源；F3-03 按要求暂缓；微信 code 真实链路仍需开发者工具/真机验证。

### 2026-12-10 · F3-01 合并 + F3-02 小程序骨架 · Trae
- F3-01 复审通过后合入 `feature/backend@5dc601f`（no-ff，未部署）。线上 ECS 仍为旧版本，不含 `user_identities` 表；按用户要求不部署。
- F3-02 分支 `feat/f3-02-miniapp-skeleton@9fc05ba`（同样未合并、未部署）：
  - `miniapp/` 独立 Taro 4.3.3 + React 18 + TS 工程，`npm install` 需 `--legacy-peer-deps`（Taro 依赖 peer 冲突）；package-lock 已提交。
  - 导航：`app.config.ts` 四 tab（首页/计划/专注/我的）+ 非 tab 登录页；自定义 `src/index.html` 以生成 H5 入口。
  - 登录：`pages/login` 分两块——「微信一键登录」（新用户建号，`isNew` 时弹窗说明）与「已有账号登录」（密码登录成功后顺带 `bindWechat`，409 只提示不打断），从 UI 层避免重复建号；「我的」页可单独绑定/退出。
  - 复用：`src/api/types.ts` 直接 re-export `src/frontend/src/api/types`（单一事实源）；吉祥物压缩为 `src/assets/mascot.webp`（12.7KB）；配色沿用 A1 紫色。
  - 请求层：`src/api/client.ts` 用 `Taro.request` + Bearer，401 清会话，`TARO_APP_API_BASE` 默认 `http://127.0.0.1:8000`。
- 验证：`tsc --noEmit` 通过；`taro build --type weapp` 成功（dist 约 340KB）；`taro build --type h5` 成功（dist-h5）；本地起 uvicorn + http.server 后，浏览器在 `localhost:5174` 用 mini01/mini1234 完成账号密码登录，跳转 `#/pages/index/index`，显示「你好，mini01」与四个 tab，网络请求命中 `127.0.0.1:8000/api/auth/login` 200。H5 下 `Taro.login` 不可用（控制台 warn「暂时不支持 API」），微信 code 路径需开发者工具/真机验证。
- 未做：未接计划/专注/历史业务接口（占位）、未开通云托管、未上传体验版、未改网页端、未新增付费资源。
- 本地测试库与临时服务已停止并清理（sqlite 临时文件、build 日志、dist 产物均未入库）。

### 2026-12-10 · F3-01 复审修复 · Trae
- 分支 `feat/f3-01-wechat-identity@01dea40`（未合并、未部署）。仅改身份相关代码与文档，网页业务未动。
- 1) 信任边界：新增 `WECHAT_CONTAINER_TRUSTED`（默认 false），未开启时 `X-WX-OPENID` 一律忽略，公网只能走 code2Session；测试覆盖伪造 header 被忽略（400）。
- 2) 绑定会话化：`/auth/bind` 目标固定为 `current_user`，删除 `username`/`password`/`replace` 并设 `extra="forbid"`（旧字段 422）；openid 属他人返回 409，**不自动改绑**；绑定不移动任何学习数据。
- 3) 约束与并发：`unique(user_id, provider)` 新增；ORM 补 `ForeignKey(users.id)` 与迁移一致；`external_id` 用 `utf8mb4_bin`（MySQL 默认 `utf8mb4_0900_ai_ci` 不区分大小写）；登录/绑定捕获 `IntegrityError` 回读；微信用户名生成改为有界 20 次重试后随机回退。
- 4) 测试：pytest 56 passed（42 原 + 14 新），含伪造身份、越权绑定、二次绑定冲突、openid 大小写、并发插入恢复；`/auth/bind` 无会话 401。
- MySQL 实库验证（ECS 临时容器 mysql:8.0，用完即删，未触碰线上库）：`alembic upgrade head → downgrade -1 → upgrade head` 全部通过，head=`d4b8f1c7a2e9`；`information_schema` 确认 FK→users(id)、两条唯一约束、`external_id collation=utf8mb4_bin`；插入 `OID_Case_X` 与 `oid_case_x` 两行成功（大小写敏感）。临时网络/容器/克隆均已清理，线上三容器仍 healthy。
- 文档：API_CONTRACT 两接口语义更新；ROADMAP §15.5.4 同步；DEPLOY §2 与两份 .env.example 增加 `WECHAT_CONTAINER_TRUSTED`。
- 未做：未合并、未部署、未开通云托管；小程序端与网页合并流程（微信账号→既有账号的数据合并）仍未设计，按用户要求暂缓。

### 2026-12-10 · F3-01 微信身份 · Trae
- 用户确定走 B（微信云托管，暂不开通环境），启动 F3-01：只做后端身份能力，不部署、不购资源、不改网页 UI。
- 分支 `feat/f3-01-wechat-identity@eefb16e`（基于 feature/backend@863a7df，未合并）。改动：
  - `models.py` 新增 `UserIdentity`；迁移 `d4b8f1c7a2e9` 建 `user_identities`（`unique(provider, external_id)`、`user_id` 索引、FK→users）。
  - `app/wechat.py` 适配层：`X-WX-OPENID`（callContainer 内网）优先，其次 `code2Session`；AppID/Secret 仅读环境变量，未配置返回 503。
  - `POST /auth/wechat/login`：新 openid 自动建号（`wx`+6 位摘要，随机不可登录口令），重复登录幂等返回同一账号并 `isNew=false`。
  - `POST /auth/bind`：需 Bearer；校验目标账号密码；openid/账号冲突返回 409，`replace=true` 才改绑；重复绑定幂等 200。
  - 网页注册/登录逻辑与数据结构未改动；未调用 `_claim_orphans`（避免微信新号继承旧孤儿数据）。
- 验证：本地 pytest 52 passed（原 42 + 新 10，覆盖 header/code/未配置/绑定/冲突/改绑/口令登录兼容/微信号不可密码登录）；临时 SQLite 上 Alembic upgrade→downgrade→upgrade 往返通过，`user_identities` 存在。
- 文档：API_CONTRACT 两接口改为已实现并写明请求/响应与错误码；ROADMAP §15.2/§15.5.4 更新；DEPLOY §2 与两份 .env.example 增加 `WECHAT_APPID`/`WECHAT_SECRET`。
- 未做：未部署到 ECS（线上仍为 feature/backend 版本，无该表）、未开通云托管、未写小程序代码。MySQL 实库迁移未跑（沿用 F2 结论，需临时 MySQL 环境）。

### 2026-12-10 · F2 闭环 + F3-00 调研 · Trae
- Windows 异地备份任务补齐：`StudyFlow-DailyBackup`，每日 10:30 触发（本机时区 UTC-09:00，约北京次日 03:30），动作 `pull-backup-task.ps1` → `fetch-backups.ps1`；`StartWhenAvailable=true`（错过时间点后开机补跑），`LastResult=0`，日志 `C:\projects_code\backups\studyflow\pull.log`。首次因参数内联重定向失败（result=1），改为包装脚本后通过。
- F2-BETA-DEPLOY 闭环：文档 feature/backend@863a7df。唯一遗留为 `harden.sh` 需用户输入 sudo。
- F3-00 调研（只调研，未开发、未迁移、未付费）：
  - 微信官方文档明确小程序 `request` 合法域名与服务域名必须完成 ICP 备案、仅 HTTPS、不支持 IP；备案时填写的服务器域名也需已备案。
  - 香港 ECS（试用实例不可备案）因此不能作为小程序后端域名；网页端不受影响。
  - 微信云托管 `callContainer` 可在不配置服务器域名、不备案的前提下调用后端（内网、免公网流量、后端可直接取 openid），但需新建云托管环境（会开始消耗 3 个月免费额度期）。
  - 三条路径对比与推荐写入 docs/ROADMAP.md §15.5；账号绑定设计：新增 `user_identities(unique(provider, external_id))`，`/auth/wechat/login` 用 code2Session 换 openid，`/auth/bind` 绑定已有账号，冲突返回 409；后端目前**无**该表与端点，均需 F3-01 实现。
  - 未决：A（内地备案域名）还是 B（云托管 callContainer），以及云托管开通时机。
- 参考：[小程序网络文档](https://developers.weixin.qq.com/miniprogram/dev/framework/ability/network.html)、[业务域名](https://developers.weixin.qq.com/miniprogram/dev/framework/ability/domain.html)、[callContainer 调用](https://developers.weixin.qq.com/miniprogram/dev/wxcloudservice/wxcloudrun/src/development/call/mini.html)、[云托管开发常识](https://developers.weixin.qq.com/miniprogram/dev/wxcloudservice/wxcloudrun/src/guide/debug/know.html)。

### 2026-12-10 · F2-BETA-DEPLOY · Trae 测试数据清理、异地备份与监控补齐，F2 冻结
- 清理：先备份 `studyflow-20261210-202423.sql.gz`，再按**精确用户名**删除 15 个验收测试账号（脚本 [cleanup-test-accounts.sh](https://github.com/jisoonei/StudyFlow/blob/feature/backend/deploy/ecs/cleanup-test-accounts.sh)，名单硬编码，无 LIKE/前缀匹配）。结果 users 15→0、sessions 7→0、tasks/subjects 0；复核 `health` 200、已删账号登录 401、站点 200。删除前的最新备份已保留在 ECS 与本机。
- 异地备份：新增 [fetch-backups.ps1](https://github.com/jisoonei/StudyFlow/blob/feature/backend/deploy/ecs/fetch-backups.ps1)，scp 拉取到 `C:\projects_code\backups\studyflow`，保留 30 天；首次已执行，本机 3 份（每份约 3.2KB）。
- 额度/健康监控：新增 [quota-check.sh](https://github.com/jisoonei/StudyFlow/blob/feature/backend/deploy/ecs/quota-check.sh)，cron `45 7 * * *`；检查磁盘、内存、容器异常状态、证书剩余天数（≤30 告警）、备份新鲜度（≥48h 告警）。实测：磁盘 15%、内存 867/3623MB、证书余 89 天、备份 0 小时。
- 试用剩余额度/到期时间无法由脚本读取（不引入 AccessKey），需在阿里云控制台查看；到期迁移三方案（续费/迁移/停服）与 7 步迁移流程写入 docs/DEPLOY.md §9.8。
- 阶段：F2 功能冻结（不改 UI、不加功能、不新增付费资源），进入微信小程序准备，方案与风险见 docs/ROADMAP.md §15（含小程序 request 域名备案风险）。文档提交 feature/backend@c9003f4。

### 2026-12-10 · F2-BETA-DEPLOY · Trae 正式站已切真实 HTTPS API，任务闭环
- 用户在 Cloudflare Pages 设置 Production 变量 `VITE_USE_MOCK=false`、`VITE_API_BASE=https://api.linnai.online` 并重新部署；线上已非 Mock。
- 发现并修复阻塞：main 的 `src/frontend/src/api/client.ts` 写死同源 `/api`，不读 `VITE_API_BASE`，导致注册 POST 被 Pages 返回 405。从 main 开 `fix/web-api-base`，仅新增 `API_BASE` 读取（保留 main 原有 401 隔离逻辑），tsc 通过、构建产物含 API 域名，合入 main@69cdb36 并推送。
- 生产域名实测（https://studyflow.linnai.online）：117 条 `/api` 请求全部指向 `api.linnai.online`；`POST /api/auth/register` 201；专注 1 分钟记入历史 1 条；F5 后仍 1 条；新账号 prodB9 历史 0 条，隔离正常；无控制台/CORS 报错。
- 文档：feature/backend@b2a8f76 更新 docs/DEPLOY.md（环境矩阵 prod 行、§9.6 切换与回滚、新增 §9.7 生产验证表）。
- 遗留：`harden.sh`（SSH 仅密钥/ufw/自动更新）仍需用户输入 sudo 密码执行；验收遗留测试账号 prodA9/prodB9/h1k9z 等可按需清理；正式站回滚方式为 `VITE_USE_MOCK=true` + Redeploy。

### 2026-12-10 · F2-BETA-DEPLOY · Trae HTTPS 已启用，正式站切换交用户执行
- 用户确认 DNS：`A api → 47.83.154.10`（Cloudflare 灰云）。`certbot-init.sh api.linnai.online linnaibest@gmail.com` 签发成功，证书 2027-03-10 到期，`ssl.conf` 生效、`default.conf` 移除。
- 验证：`https://api.linnai.online/api/v1/health` 200；HTTP 301；HSTS `max-age=31536000`；`certbot renew --dry-run` 模拟续签成功（certbot 5.11 自带最长 5 分钟随机延迟，非故障）；续期 cron `25 4 * * *`。
- CORS 收敛为 `https://studyflow.linnai.online` 与 `https://api.linnai.online`，测试用的 localhost/IP 已移除；HTTPS 下冒烟 16/16。
- 真实前端（`VITE_API_BASE=https://api.linnai.online`）浏览器端到端通过：注册 201、专注 1 分钟写库 201、历史 1 条，无 CORS/混合内容错误。
- 正式站切换方式由用户选择在 Cloudflare Pages 控制台改：Production 环境变量 `VITE_USE_MOCK=false`、`VITE_API_BASE=https://api.linnai.online` 后 Redeploy；回滚改回 `true` 即可。**用户尚未执行，正式站当前仍为 Mock。**
- 未完成：`harden.sh`（SSH 仅密钥/ufw/自动更新）需用户输入 sudo 密码执行，本轮未跑。文档已同步 docs/DEPLOY.md §9.5/§9.6（feature/backend@f732383）。

### 2026-12-10 · F2-BETA-DEPLOY · Trae 阿里云 ECS 已部署并完成真实前后端联合验收
- 用户开通阿里云 ECS 试用（960 小时）：香港 2C4G / 40GiB / Ubuntu 22.04.5，公网 47.83.154.10，登录用户 studyflow（sudo 需密码，由用户手动输入）。域名统一 `api.linnai.online`，不再另建 Beta 环境。
- feature/backend@3d78903 → 7bea321（merge 已验收的 feat/f2-06-registration-rules@467acd7，无冲突）→ 4260e5d（DEPLOY 文档）。新增 [deploy/ecs](https://github.com/jisoonei/StudyFlow/tree/feature/backend/deploy/ecs)：compose（db/backend 仅 expose，nginx 映射 80/443）、nginx 反代与 HTTPS 模板、init-env/backup/restore-drill/verify/smoke/certbot/certbot-renew/harden 脚本；.gitattributes 固定 LF。
- 部署结果：mysql 8 + FastAPI + nginx 三容器 healthy；Alembic `c3d6e9f12a45 (head)`，10 表齐全；公网仅 22/80/443，8000/3306 拒绝连接；`/api/v1/health` 本机与公网 `{"status":"ok"}`；CORS 仅放行 Pages 域名与 IP。
- 验证：云端 API 冒烟 16/16（含注册规则拒绝 11 码点用户名与纯数字密码、clientId 幂等、A/B 统计隔离、伪造 token 401）；后端 pytest 42 passed（容器内运行）。真实前端：`VITE_USE_MOCK=false`+`VITE_API_BASE=http://47.83.154.10` 构建，浏览器完成注册/资料保存/1 分钟专注记录/刷新持久化/第二账号 0 条隔离，4 项全通过。
- 备份：mysqldump 生成 4.0K 备份，恢复演练 4 表行数与源库一致；cron 每日 03:15 备份保留 7 天，04:15 检查证书续期。
- 未完成：`api.linnai.online` 尚无 A 记录（Cloudflare NS mallory/wilson），需用户加 A → 47.83.154.10 仅 DNS；安全加固 harden.sh（SSH 仅密钥/ufw/自动更新）待用户输入 sudo 密码执行；HTTPS 与正式站切真实后端均未执行，正式站保持 Mock。

### 2026-12-10 · F2-BETA-DEPLOY · Trae 阿里云 ECS 方案定稿
- 用户决定不使用 TiDB Cloud Starter/Render/Koyeb，改用阿里云 ECS 免费试用（个人版）香港地域，Docker Compose 运行 FastAPI + MySQL 8；2vCPU/4GiB 起步，300 元额度/3 个月，试用 ECS 不支持备案故选香港。该决定替代 F2-CLOSE 中未执行的 Render+TiDB 方案。
- feature/backend@12ec0d2 → 2443837（已推送）。更新 docs/DEPLOY.md（环境矩阵、§9 全量改写）、docs/README.md（ADR-007）、docs/ROADMAP.md（staging/部署/成本）、根 README、两份 .env.example、Dockerfile 与 database.py 注释；旧 Beta 引用除“不再采用”说明外已清除。
- 未开通任何云资源、未部署后端、未改业务代码。正式仍按 ADR-001（微信云托管 MySQL 8）暂缓；后续需用户实名领取 ECS 并授权创建实例。

### 2026-12-10 · F2-CLOSE · GPT Work
- 收尾完成。交接簿推送已恢复并回读 d8399ed。远端 main@f89f82e、feature/backend@12ec0d2、test/f2-final-joint@467acd7 保持不变。无可复现业务缺陷，未改 UI 或业务代码，未合并、购买或发布。
- [临时 MySQL 8.0 CI](https://github.com/jisoonei/StudyFlow/actions/runs/48499552058) 仅 test/f2-close-mysql@e50cd80 新增工作流。兼容性 2 通过（2 警告），实库 Alembic head → base → head 通过，真实 HTTP 14 通过（含幂等、统计、跨账号隔离、软删除），容器已清理。
- Playwright Chromium + 非 Mock 构建 + 本地 FastAPI + 临时 SQLite，5/5 通过。浏览器时钟推进，独立专注 5 分钟、无任务关联、刷新后单条及统计一致。任务提醒 03:46 本地保存、到时跳转并定位目标。集合 UI 创建、刷新读取、改名、删除及接口回查。搭子选待办启动、完成 2 分钟、关联记录与复盘一致。资料首次保存、取消、390px 重开编辑回写通过。合计 21 通过、0 失败、0 跳过，迁移另计。浏览器未连云库，未测系统推送。
- 方案（未执行）按 docs/DEPLOY.md §9，另授权后隔离 Beta 用 Render 单实例 Docker（backend/）和同区域 TiDB Cloud Starter 测试库。仅测试账号，DATABASE_URL 用 mysql+pymysql、utf8mb4，校验 CA 和主机名，独立随机 STUDYFLOW_SECRET、CORS_ORIGINS 仅 Beta 域，平台注入 PORT。单实例启动迁移，检查 /api/v1/health 和数据库读写。预览域同源代理 /api/*，仅预览构建 VITE_USE_MOCK=false。先验 TiDB TLS、迁移、延迟和备份恢复，再评估正式环境。失败撤预览代理、退回 Mock，保留隔离备份。
- [Render Free](https://render.com/docs/free) 每工作区每月 750 小时，闲置 15 分钟休眠。[TiDB 免费额度](https://docs.pingcap.com/tidbcloud/serverless-limitations/) 行存 5 GiB、每月 5000 万 RU。额度内增量约 0 美元/月，禁用付费扩容。[常驻计算参考](https://render.com/pricing) 0.5 CPU、512 MB 约 7 美元/月，数据库、流量及备份超额另计。

### 2026-12-10 · F2-CLOSE · GPT Work
- 复核远端 ledger@26318e、feature/backend@12ec0d2、联合后端 467acd7、main@f89f82e。交接簿恢复写入。仅隔离 CI 和定向补测，沿用已通过检查。

### 2026-12-09 · F2-07-Q · GPT Work 已发布
- 用户授权测试通过即部署。[#27](https://github.com/jisoonei/StudyFlow/pull/27) c91f1d8 → main@f89f82e，仅 StudyTipsPage.tsx。移除快捷入口仅欢迎页显示的条件，保留草稿、焦点和读取锁。回退可撤销该合并，基线 a3eb1ff。无接口、样式、数据变更。
- tsc --noEmit、Vite build 通过。隔离 Mock Chromium 280/320/390/768/1024/1440，每组连续 8 次操作，复盘、计划、鼓励、滚动、草稿发送和新对话通过。窄屏缩至 395px 高模拟键盘，非真机。Vercel success，正式域名登录页已加载与测试一致的 index-DvPJLLye.js 和 index-oebqNOvI.css，未登录正式站。

### 2026-12-09 · F2-07-V · GPT Work 正式部署完成
- 用户明确授权。[#26](https://github.com/jisoonei/StudyFlow/pull/26) f8078f0 已合入 main@a3eb1ff，整树与预览一致。仅学习搭子页面和样式，原 Mock 配置不变，无后端或数据操作。回退可撤销该合并，基线 2690b96。
- Vercel success。正式域名 https://studyflow.linnai.online/ 登录页正常，默认入口已由 C8UUc33R / C_zMIywi 切换至与 Pages 预览一致的 BhAmIzmc.js / oebqNOvI.css。未登录生产账号。复验可登录→学习搭子→查看「本地陪伴中」、快捷入口及窄屏发送。真机和真实后端仍未测。

### 2026-12-09 · F2-07-V · GPT Work
- 核对 9ce231d，回退点 2690b96。仅 StudyTipsPage.tsx、companion.css，保留原水獭、数据与预设交互。修复窄屏输入失焦引起按钮移位漏发。
- 完整 typecheck/build 通过，Chromium Mock 280/320/390/768/1024/1424/1440 七组通过，覆盖气泡联动、三入口、长消息列表滚动、新对话和发送，320 减少动效，窄屏模拟键盘。未测真机与后端。Pages 预览资源匹配、Vercel success；未合并未发布。

### 2026-12-09 · F2-07-V · GPT Work
- 核对 5af071c、#25 已合并、#23 已包含在 main。使用独立工作树，不覆盖 Trae 的 QA。按参考图精简欢迎页与对话态，验证多宽度、滚动、联动及减少动态效果。

### 2026-12-09 · F2-INTERNAL-RELEASE · 已授权前端合并及部署状态
- 候选2690b96的Vercel与Pages预览构建均成功；[固定集成预览](https://96e00a63.studyflow-bpt.pages.dev)。再次核对main/QA/PR头与构建门槛后，非强推快进main@3b829e8→2690b96，读回一致，#25已merged。原开发分支不动，后端注册分支467acd7未部署；不纳入B版，不操作正式数据。main触发原平台生产流水线。
- 当前生产Pages in_progress；[生产Pages检查](https://dash.cloudflare.com/?to=/2159e5682d1b64573581f6d56d2f4fb1/pages/view/studyflow/7b59967f-9230-469d-b91f-92cb79506bfc)；生产Vercel success；Workers in_progress。仅内部测试，不等于真实环境运营发布；正式域名未独立浏览器确认。现有旧本机共享数据保留不自动迁移。完整整合后typecheck、真实浏览器/后端联调、MySQL、真机仍需统一检查。回退点3b829e8；失败先核对流水线及影响，不覆盖任何协作者分支。

### 2026-12-09 · F2-INTERNAL-RELEASE · 集成候选锁定
- 以90bd1b6为第一父、f0c6119及821dbd1为附加父建立2690b96；全树195个blob逐项与预期匹配，QA追加10文件，main相对52文件均为前端/测试/迁移脚本/F1-01，未改后端或全局构建配置。#21 B不纳入。#25 [集成PR](https://github.com/jisoonei/StudyFlow/pull/25) Vercel构建成功，[集成预览](https://study-flow-frontend-git-release-f2-frontend-internal-jisoonei.vercel.app)；Pages success。本地网络不能拉取仓库，未独立整站typecheck/E2E；此前各专项结果保留但不能当整合回归。正式域名按用户授权仅内部Mock测试；当前main仍3b829e8，生产发布前核对目标分支及构建状态。

### 2026-12-09 · F2-INTERNAL-RELEASE · 用户授权集成与内部测试发布
- 用户认可先统一前端成果、合并后构建检查、更新正式域名供内部体验；后端真实服务/真机后续统一。main@3b829e8是回退点；QA@90bd1b6包含#16–20依赖，另合#23@f0c6119（含#22@31da5d5）及#24@821dbd1。三方树差异核对无重叠冲突，公共注册规则与测试同blob；仅10个追加文件，保留QA所有修复，排除B版，不更改UI和后端。旧Mock/无归属本机数据不会自动迁移，仍保留旧键，内部测试用虚拟账号。
- 执行环境无法解析github.com，采用远端Git树/多父提交，独立PR构建成功后才推进main；不把Vite构建视为完整typecheck/真机/真实后端验收。若构建或基线核对失败则停止发布。正式域名仅内部测试版本，非正式对外运营。禁止改Trae分支、后端分支或生产数据库。

### 2026-12-09 · F2-05-QA-T · 90bd1b6 定向复审通过
- 核对远端90bd1b6，差异6文件。实际提取远端timer.ts的claim/restore逻辑（去TS类型）执行4个隔离场景通过：跨类新计时阻止旧恢复、同类不覆盖、空闲恢复、跨账号独立。Plan/Focus均改用统一恢复入口；Focus保存锁前置。实际提取account/authToken模块（去TS类型、模拟存储）执行旧标签身份快照、旧标签退出保留新凭据、重新加载绑定新token三个检查均通过。client仍通过getToken发请求。此前两个定向问题按源码和模块模拟复审通过；Trae tsc/build及专项测试为其报告，不等于完整浏览器/生产验收。
- 已知限制：失败时若已开始新计时，旧时长不保留（有提示）；仅内部测试阶段接受，后续评估失败待保存队列等方案，不扩张本轮范围。真实双标签、完整Mock/真实后端联合回归、真机及MySQL仍待统一。仓库.env.production仍为VITE_USE_MOCK=true，发布时须核对实际构建配置；Mock非真实认证，仅测试数据。候选整合基线为QA@90bd1b6 + #22@31da5d5 + #23@f0c6119 + #24@821dbd1（保留QA最新认证修复），后端注册feat/f2-06-registration-rules@467acd7另行合入后端目标。先独立集成与检查，生产合并/部署须用户明确授权。此次只审查/记录，未修改业务代码、未合并发布。

### 2026-12-09 · F2-05-QA-T · Trae 修复剩余两项隔离风险
- 5755d79 → qa/f2-05-a-regression@90bd1b6（已推送）。仅 account.ts、authToken.ts、timer.ts、PlanPage.tsx、FocusPage.tsx、tests/accountIsolation.test.cjs；UI 布局与任务编辑未动。
- 计时恢复：新增 restoreTimerIfIdle，恢复前先确认账号空闲并重新占用全局互斥，失败即不写入；PlanPage/FocusPage 失败恢复改用该入口，保存期间已开始新计时（同类或跨类）时不覆盖、不双计时；FocusPage 结束前若上一条记录仍在保存则保留当前计时并提示稍后结束，自动到点静默等待。失败提示按是否恢复成功区分。
- Token：getToken 改为本标签页会话快照（页面加载/本页登录时确定），其他标签改写共享 localStorage 不影响旧页面请求身份；本页登出只清除自己仍持有的 token/账号键，不抹掉新标签页登录；跨标签重载后重新绑定。
- 验证：accountIsolation 专项新增故障注入（新计时占互斥时旧计时写入 0 次且互斥不变、同账号空闲才恢复、跨账号不互斥）；跨标签改写共享 token 后旧页仍用 token-A、旧页登出保留 token-B 与账号键、重载后绑定 B。tsc --noEmit、vite build 通过。
- 未做：真实浏览器双标签/真机，Mock 与真实后端联调统一后测。不合并、不发布。

### 2026-12-09 · F2-06-MOCK · 注册规则同步交付及定向复审证据
- #24@821dbd1 基于 QA@5755d79；仅 mock.ts 的 register、与 #22 完全相同的 registrationRules.ts 及原规则测试、Mock专项测试/入口5文件。规则模块 Git blob SHA 与 #22 一致。实际提取远端 register/login 方法与校验函数（去 TS 类型标注），用内存存储运行13/13用例通过；覆盖合法边界、非法注册不写账号、旧登录兼容。完整 Mock 模块测试、整站 typecheck/build、真实联调未运行，Mock 仍为测试模拟而非真实认证。合入时规则文件两边字节一致，禁止用旧 #22 覆盖 QA 最新 mock.ts，先解决安全边界，再联合 #22/#23/#24 与后端分支。
- 定向风险补充证据：执行从远端5755d79提取的实际 claimTimer/restore 逻辑（去TS类型、内存状态），A已有focus占用时旧task恢复仍写入task Map，实测 claimed=focus/taskRestored=true。提取实际client request，模拟旧A页面重载前共享token已变B，捕获请求头 Bearer token-B。两个是隔离模拟实证，不是完整React/真实浏览器故障注入；应针对性修复与实机回归。QA远端核对 5755d79；未修改Trae分支、不合并、不发布。

### 2026-12-09 · F2-05-QA-T / F2-06 · Chat 复审及 Mock 同步认领
- 5755d79、467acd7 远端核对一致。旧Mock自动迁移已移除、旧401校验及账号级缓存已实现、失败计时恢复绑定owner，认可原正常路径修复与Trae报告；未独立复跑浏览器/后端。剩余定向风险：PlanPage.finishTimer/FocusPage.recordFocus 恢复前仅检查同类Map，先写旧计时再claim且忽略false；若同账号保存中已开始另一类计时，失败后可能出现两个运行状态。Focus finish 在savingFocus锁前清空新计时亦需定向验证。client.ts request每次读共享localStorage token，storage事件异步，跨标签切号到reload之前旧页面可能以新token发请求；须用请求所属会话token/身份原子快照或拒绝过期身份，并故障注入验证。仅补相关场景，不重跑无关测试；真机/MySQL最终统一。C脚本已加异常处理，正式人工迁移仍需确认目标与归属，不处理不明数据。
- 后端注册规则源码与契约验收认可：trim后1–10码点、密码原样8–16码点且ASCII字母数字、旧登录兼容；42 passed为Trae报告。MySQL/真实联调未复跑。Mock 仍任意register通过，因此从最新QA另建独立分支同步；不从旧 #22 覆盖 mock.ts 的安全改动，复用 #22 同一规则模块。此处不修改Trae分支，不合并或发布。

### 2026-12-09 · F2-06 · Trae 后端注册规则同步
- feature/backend@12ec0d2 → feat/f2-06-registration-rules@467acd7（已推送，未合并、未建 PR）。仅 backend/app/main.py、backend/tests（conftest/test_auth 用户名长度适配、mysql_api_smoke 注册名适配）、docs/API_CONTRACT.md。注册规则：用户名 trim 后 1–10 个 Unicode 码点；密码 8–16 个 Unicode 码点，至少 1 个 ASCII 字母和 1 个数字，允许特殊符号、不 trim 不截断；登录保持旧校验、不套用新规则；无迁移、无已有账号改动。
- 验证：pytest 42 passed（原 36 + 新增 6 项：用户名 1/10/11 码点、trim/空白/登录 trim、密码 7/8/16/17、缺字母/缺数字/特殊符号、emoji 按码点计数、旧账号 13 码点用户名+6 位密码仍可登录且同名新注册被拒）。
- 未做：真实服务/MySQL 冒烟（脚本已适配未运行）、真机、前后端联合回归。Mock 注册规则尚未同步（qa 分支 mock 无长度校验），需 GPT Chat 在 ui/f2-06-login 协调；不合并不发布。

### 2026-12-09 · F2-05-QA · Trae 修复复审阻断
- be80dba → 5755d79：计时保存绑定发起账号，失败仅恢复原账号、已有新计时不覆盖、重复结束幂等；移除按 MOCK_USERNAME 的 Mock 旧数据自动迁移（旧键不读不删，脚本需显式确认）；401 仅在 token 未变时登出；查询缓存键按账号作用域；跨标签 token/账号变化整页重载；迁移脚本增加损坏/账号不一致中止、去重与 Mock 显式开关。
- 验证：tsc、build 通过；accountIsolation 增补 token 守卫与指定账号计时；migrationScript 新增损坏目标、账号不一致、预览、归属过滤/去重、Mock 未确认不迁移。Mock 双标签：切号后标签1不再持有 A 数据，手动刷新后确认归属 B（能看到 B 任务、无 A 任务）。
- 未做：异步保存失败的真实故障注入（无注入手段），以代码路径与单元约束覆盖；真机统一后测。任务编辑与已验收 UI 未动；不合并、不发布。

### 2026-12-09 · F2-07 · 实机对话状态修订交付
- a803d59 → f0c6119；仅 StudyTipsPage.tsx、companion.css、docs/F1-01.md。单工作台最大960px，阅读列780px，固定身份栏/输入区，消息独立滚动；用户短气泡、助手正文，任务/复盘数据卡保留；回合间距缩小、减少重复身份和兜底文案，简单问候本地预设。用户上滚时不强制拉到底，新发送跟随最新。原欢迎主视觉、原水獭、A1、请求逻辑逐字核对不变，无新增依赖/接口。
- 实际 Chromium 代表性 HTML/CSS（复刻关键布局规则、占位头像与字体，不是完整React应用）9屏幕尺寸×4场景（短对话、长对话、任务/复盘卡、超长文字）36/36通过无横向溢出、固定区边界、滚动到底和消息边界检查；查看1440/390截图。真实网页、美感、键盘、滚动状态联动与整站typecheck未验证；当前环境curl无法解析Vercel域名。Pages成功；Vercel成功；[预览](https://7a0c33d7.studyflow-bpt.pages.dev)。QA远端5755d79，未修改Trae工作；仍须独立审查安全修复及合入联合回归。未合并或发布。

### 2026-12-09 · F2-07 · 实机对话状态反馈修订认领
- 用户截图反馈对话状态布局不协调。仅 StudyTipsPage.tsx、companion.css、验收文档：限制同一工作台宽度、独立固定身份栏/消息滚动/输入区、助手正文与用户气泡分层、紧凑回合、合理自动滚动，精简重复兜底文案。原欢迎能力、水獭、A1、业务调用、其他页面不改；不接AI、不加依赖。QA远端已到5755d79，与本次文件无交叉；不动Trae分支，不合并/生产。

### 2026-12-09 · F2-07 · 水獭视觉修订交付
- 9c55765 → a803d59；仅 StudyTipsPage.tsx、companion.css、docs/F1-01.md。原 reach.webp 用于欢迎主视觉，idle.webp 用于对话头像；图文正常流双区，移动堆叠；保留三建议、输入、消息、新对话与原A1。源码差异检查确认意图/请求/键盘/计时联动函数逐字不变，无常驻轮询。未新增素材或依赖。Pages尚未确认；Vercel成功；[预览](https://study-flow-frontend-git-ui-f2-07-companion-lite-jisoonei.vercel.app)。未做实际浏览器/整站typecheck/真机，不宣称视觉验收通过。QA远端核对 be80dba，未改Trae分支；仅隔离测试账号，禁止生产发布。未来主题构想见上次认领记录，未实施。

### 2026-12-09 · F2-07 · 水獭品牌视觉修订认领
- 用户确认学习搭子欢迎页双区方案：保留极简三建议、对话输入和原业务功能，换用仓库原水獭，欢迎区域图文并列、移动端自然堆叠；避免重叠和装饰堆砌。仅 StudyTipsPage.tsx、companion.css、验收文档；基于 #23@9c55765，不修改其他页面/全局A1/后端/Trae分支，不合并不发布。
- 未来产品构想（仅存档、未立项）：节日/主题皮肤优先沉浸专注态局部美术，后续评估少量语义设计令牌轻换肤。默认A1静态配色不动；热力图和数据色阶与主题解耦；双端共享主题JSON及素材映射，按平台实际兼容性生成/应用令牌，不假定WXSS等同Web。重素材按需加载、优先静态/轻动效，计时业务不耦合皮肤，先评估性能/维护成本再批准实施。不在当前F2-07或QA收尾中执行。

### 2026-12-09 · F2-07 · 学习搭子极简版交付
- 31da5d5 → 9c55765，[独立草稿 #23](https://github.com/jisoonei/StudyFlow/pull/23)。仅 StudyTipsPage.tsx、companion.css、docs/F1-01.md。删除风格模式、右侧工具/统计、输入框上话题、重复内部页头；欢迎三建议首次对话收起，新对话仅有内容时出现。八类友好预设、鼓励、任务/专注/复盘联动保留为自然输入与消息卡，明确非AI。待办最多五项及完整计划入口；复盘使用真实统计。
- 取消页面主动查询及30秒轮询；按需待办1次API、复盘2次并行API，其余本地处理，无新依赖/服务/存储；通过请求序号及当前账号检查避免卸载后的迟到消息。远端实际源码中三条意图正则提取执行14/14通过；未做完整React/独立typecheck/真实API/真机；容器curl实际无法解析Vercel预览域名。Pages成功；Vercel成功，[预览](https://1e14bfb5.studyflow-bpt.pages.dev)。QA当前be80dba，本次未修改Trae分支；继承尚未闭环的安全阻断及登录注册待后端同步，仅隔离测试账号预览，不合并不发布。

### 2026-12-09 · F2-07 · 学习搭子轻量化认领
- 用户认可极简入口方案，删除模式选择、重复工具栏/话题栏和常驻统计；只留欢迎三建议及输入，首次对话后建议收起。八类本地技巧、鼓励、真实复盘、待办与专注联动通过输入/按需消息卡提供；无AI调用/新后端/额外依赖，移除常驻轮询，按请求读取学习数据，避免跨账号异步回显。仅该页面及局部CSS/验收文档，独立基线 #22@31da5d5（继承 QA@be80dba，仍有安全阻断，预览仅隔离测试账号）。不修改 Trae 分支、登录页、全站配色/导航，不合并不发布。

### 2026-12-09 · F2-05-QA · Trae 接续修正 Chat 阻断
- 仅修 Chat 指出的三类阻断及迁移脚本容错：异步保存绑定发起账号且不覆盖新计时；旧 Mock 共享数据停止自动迁移，旧键保留待显式确认；请求 401 校验发起 token，跨标签认证变化重载以避免 UI 与 token 不一致。任务编辑与已验收 UI 不动，不重跑无关测试。

### 2026-12-09 · F2-05-QA · Chat 独立源码验收（be80dba）
- 核对 QA 远端为 be80dba，acea198→be80dba 共6文件；任务编辑、同页面文档会话内按账号 Map 计时恢复、C 方案任务提醒迁移脚本及账号级键已存在。认可 Trae 报告的正常路径测试进展，但 Chat 未取得原始日志、未独立运行真实浏览器/服务，不将其升级为全面安全验收。
- 阻断 1：PlanPage.tsx:158–181、FocusPage.tsx:230–261，保存前释放计时，await 失败后 saveTimer/saveFocus、claimTimer 通过当时 getActiveAccount() 选择账号；A 保存中退出、B 登录后 A 请求失败时可将 A 的计时/任务ID/描述/clientId 写入 B 的 Map，且可能覆盖 B 新计时。须绑定发起账号/请求会话与唯一保存操作，失败仅恢复原账号、不得覆盖新计时；补延迟失败/成功及重登/快速切换/幂等测试。
- 阻断 2：mock.ts:179–203、464–472，login/register 先覆写 MOCK_USERNAME，再以其等于 owner 作为旧共享数据归属依据；无账号分区数据的 B 首次登录会满足条件并可能复制 A 的旧数据，旧键未删还可能重复迁给其他账号。最后登录者本身不是可靠旧数据归属证据；禁止自动迁移无可验证归属的旧 Mock 记录，保留旧键、明确确认归属后迁移，补旧共享数据 A→B、重复迁移和重登测试。仓库 .env.production 为 VITE_USE_MOCK=true，需核对实际部署配置。
- 额外高风险待验证：authToken.ts 共享 localStorage token；client.ts:21–32 每次请求读取该 token，401 无请求身份检查；useAuth.tsx 无跨标签认证同步。A/B 双标签切换可能造成 UI 账号与请求 token 不一致，延迟旧401可能登出新账号。必须测试双标签及延迟响应，明确隔离/同步策略，避免旧请求副作用。计时 Map 仅内存，不把同标签重登恢复承诺为刷新/跨设备恢复。
- C 脚本仅 link.owner 匹配才复制且默认预览、不删旧键，方向通过；建议补目标键损坏时停止、重复id去重及错误账号测试；无归属旧数据不自动分配。此次仅审查/记录，无代码改动，不合并/不发布；先补齐上述 L3 安全问题再推进后端注册规则，最终整站/真机仍待验收。

### 2026-12-09 · F2-06 · 登录页定稿前端提交
- dc20f8f → 31da5d5。桌面左表单右品牌，移动品牌在上；Logo 行局部 multiply 解决原白底叠层（真实视觉待验收），源图不改。注册校验独立 registrationRules.ts：用户名 trim 后1–10 Unicode码点；密码原样8–16 Unicode码点，至少一个 ASCII 字母和数字，允许特殊符号，不截断；登录保留旧校验行为。页面仅注册长度提示，失败再 toast。前端测试实际执行：远端两文件 Git blob SHA 与本地完全一致；严格TS独立编译及24项注册边界断言全通过。
- 用户要求后端由 Trae 处理；需同步服务端注册规则、Mock 注册规则与接口契约（含1字符账号、码点计数、ASCII类别、旧账号登录兼容），不改已有账户记录，不将注册限制用于登录。前端暂未改后端、Mock、Token、账号存储或Trae分支；后端可能仍拒绝1字符账号。Pages成功；Vercel成功；[预览](https://20197215.studyflow-bpt.pages.dev)；真实页面、整站独立typecheck、真机、前后端联调待验收，禁止合并发布。

### 2026-12-09 · F2-06 · 布局及注册规则定稿认领
- 用户明确授权前端：桌面左表单右品牌、Logo 不显白底、注册用户名1–10 Unicode码点（trim后）、密码8–16 Unicode码点且至少一个ASCII字母及数字，允许特殊符号；页面仅简洁长度提示，错误时提示具体规则。登录兼容旧账号，不应用新注册限制。仅登录页、局部CSS、独立前端规则及测试、验收文档；后端/Mock/接口/存储由 Trae 另行处理，不修改其分支。待后端同步、联合回归后才可发布。

### 2026-12-09 · F2-06 · 左栏重叠修订提交
- 2390c15 → dc20f8f，独立 #22；检查仓库现有 idle、hold、peek、reach、offer 原素材后采用托腮 idle.webp，删除「今天也一起学习吧」气泡、外圈与星星，独立布局区域防止图文重叠；Logo 局部混合去白底感，不改源图。右栏 JSX 与上一版逐字一致，认证和 Trae 分支未改。
- 实测 Chromium 代表性 HTML/CSS（手工摘录布局、占位图，不是实际 React/原素材）：12 宽度×3 高度共 36/36 左栏布局区域无重叠、无越界及页面横向溢出。Pages成功；Vercel成功；[预览](https://7472dff3.studyflow-bpt.pages.dev)。真实网页视觉、表单、真机及联合回归待做，不合并不发布。

### 2026-12-09 · F2-06 · 左栏重叠反馈修订认领
- 用户实机截图显示插画/文案重叠，要求查阅现有素材并删除「今天也一起学习吧」。仅修改登录页左栏 TSX/CSS 和验收记录；原素材与右栏表单/认证不变。改用原 idle.webp 托腮水獭，插画、文案、功能行正常布局；Logo 仅局部混合模式消除白底感，不修改原图。#22 同分支修订，不合并不发布。

### 2026-12-09 · F2-06 · 登录注册视觉升级提交
- 基于 be80dba，提交 2390c15，独立 [#22](https://github.com/jisoonei/StudyFlow/pull/22)，仅 LoginPage.tsx、login.css、docs/F1-01.md。实际查看原 desk/logo.webp 与 offer.webp，未改素材。桌面品牌/表单双栏，移动单栏短屏滚动；密码显隐、autocomplete、可访问状态及防止待提交切换模式。远端读回核对 handleSubmit 与基线逐字一致；无全局 CSS、API、Token、存储或其他页面改动。
- Pages成功；Vercel成功，[预览](https://a1366a3d.studyflow-bpt.pages.dev)。当前容器无法解析 GitHub/Vercel 域名，未执行真实网页视觉、表单测试、独立整站typecheck或真机键盘，不以部署构建冒充完整回归。QA 远端核对 be80dba，本次未改 Trae 分支；最终合入前须重新对照依赖和测试。待用户验收，不合并不发布。

### 2026-12-09 · F2-05-QA · 用户决策后补做与真实后端验证
- acea198 → be80dba：任务菜单新增「编辑任务」（复用新建弹窗，更新标题/描述/计划时长/集合）；计时占用与页面计时改为按账号保留，同账号重登恢复、跨账号不可见；新增 scripts/migrate-legacy-local-data.js（C 方案，仅迁移 link.owner 匹配的任务关联提醒，默认预览、旧键不删）。
- Mock 浏览器：编辑后标题/时长生效；qa-t1 计时 00:13 退出重登恢复为 01:01，qa-t2 全程无计时。真实后端 API：A 任务 1、事件 25 分钟，B 任务 0、事件 0，B 删 A 任务 404；真实后端浏览器双账号 5/5（A/B 任务互不可见、B 无计时）。
- tsc、vite build 通过；账号隔离、reminders、reminderLinks 测试通过。未做：真机测试（用户要求最后统一进行）。无归属的自定义提醒、提醒音、倒计时、分类偏好未迁移。不合并、不发布。

### 2026-12-09 · F2-06 · 登录页认领
- 用户批准登录页并行优化。远端 QA 已由 acea198 更新到 be80dba（计时/任务/迁移脚本等，不涉及 LoginPage）；从实际 QA 版本独立建分支，避免预览复用旧账号隔离缺陷。保留原认证、注册、校验、Token 与存储，使用已查验的 `/desk/logo.webp` 和 `/desk/offer.webp`，桌面双栏、移动单栏。仅登录页与局部 CSS/验收文档；不改全站色值、其他页面或 Trae 分支；不发布生产。

### 2026-12-09 · F2-05-QA · Trae 隔离修复提交
- da9bd37 → acea198（qa/f2-05-a-regression）。新增 lib/account.ts 账号作用域与切换 epoch；timer 互斥按账号失效；PlanPage/FocusPage 模块级计时按 epoch 丢弃旧账号状态；Mock 数据分账号键（旧 v2/v1 仅在记录账号与当前一致时迁移）；提醒、提醒设置、考试倒计时、历史分类偏好改账号级。旧键 studyneko_reminders、reminder-settings:v1、studyneko_exam_countdowns、mock:summary-preferences 保留不读不删。
- 验证：tsc --noEmit 通过；vite build 通过；既有 reminders、reminderLinks（49+4332）、dashboardAnalytics、pageTransition 全通过；新增 accountIsolation 测试通过；本地 Mock 真实浏览器双账号 8/8（B 未见 A 的任务/计时/提醒，A 重登任务仍在）。
- 未测：真实后端多账号浏览器回归（后端未改，复用 12ec0d2 的 36 项通过）、真机键盘、整站视觉/typecheck 之外回归。旧数据迁移方案待用户评审后实施；任务编辑入口只评估未改。不合并、不发布。

### 2026-12-09 · F2-05-QA · Trae 接续认领
- 核对账簿@3a2e93d、qa/f2-05-a-regression@da9bd37 与远端一致，Work 无新增修复提交或回归 PR；本地仅 feature/backend 与账簿两个工作树，无其他 StudyFlow 检出或未提交 diff，原测试日志不可恢复，按受影响范围重做验证。
- 仅改本机账号隔离：计时互斥与计划/专注模块级计时状态、提醒与提醒设置、考试倒计时、Mock 数据分账号；保留 A 版界面/配色/动效与业务功能，任务编辑入口只评估不改。旧无归属提醒与倒计时保留原键、不读不删，迁移规则待用户评审后实施；不合并、不发布。

### 2026-12-09 · F2-05-QA · Work 额度中断与续接节点
- 用户转述 Work 执行日志：前端完整 typecheck、生产构建、四套测试通过；后端 feature/backend@12ec0d2 临时 SQLite 36 项通过；真实服务复现同一浏览器甲退出乙登录后可见甲计时和提醒；任务菜单缺少编辑入口。上述为执行者报告，Chat 尚未取得完整测试日志或重跑，不标记联合回归通过。
- Chat 核对远端 qa/f2-05-a-regression 仍为 da9bd37，无新增修复提交/回归 PR；原 #16–21 保持开放，main 不变。源码静态证据：timer.ts 模块级 activeTimer、FocusPage 模块级 focusStore、reminders.ts 共享 localStorage 键 studyneko_reminders；与报告的隔离风险一致，不替代真实复现。未接管或覆盖 Work 本地修改。
- 按现行 L3 协作规则，Work 额度不足由 Trae 接续；先确认原工作区未提交 diff、测试日志及临时数据能否恢复，若不可恢复仅重做受影响的验证。按登录账号隔离任务/专注计时及互斥状态，验证退出/切换/重登、未决异步写入与幂等；提醒按账号隔离读写、调度、待确认/稍后及设置，审查其他共享本机键。旧无归属提醒不得自动归给当前账号、跨账号暴露或静默删除；保留隔离备份，迁移规则经用户评审再实施。任务编辑入口单列功能缺口，不擅自重设计。原 A 版视觉及其他已验收范围冻结；安全阻断解除、全站联合回归和真机验收后再申请发布授权。
- 当前仅记录中断与接续，未执行代码修复、未认领 Trae 的任务，未合并或发布。

### 2026-12-09 · F2-05-QA · GPT Work
- 核对 adead58、main@3b829e8、#16–20 与 #21。仅基于 #20 A 版，排除 B。覆盖类型、构建、现有测试、跨页面业务及响应式。

### 2026-12-09 · F2-05 · 四批用户验收通过 / 动效 A 定稿
- 用户明确确认四批全部验收通过并选 A（200ms、.88→1、5px，特殊页纯渐显）。锁定最终候选 ui/f2-05-4-transition@da9bd37（包含 #17@09206fd、#18@7e4ec9d、#19@af17b5c、#20@da9bd37，继承 #16@37897f4）。B #21@b335121 不纳入候选，保留对照分支；不再进行无收益的设计迭代。
- 远端核对 #16–21 均尚未合并、main@3b829e8 不变。用户验收不等于独立整站 typecheck/build、实际联动/通知、计时与真机联合回归通过；此前未测项继续保留。此确认仅覆盖 F2-05 四批，不单独推定 #16 其他待验收项已通过。下一步联合回归与发布准备，生产合并/部署另需授权。

### 2026-12-09 · F2-05-4B · 对照版提交
- A保留 da9bd37（200ms/.88/5px），[A固定预览](https://e7abf92c.studyflow-bpt.pages.dev)。B b335121（260ms/.65/8px），[草稿#21](https://github.com/jisoonei/StudyFlow/pull/21)，仅动效模块、相应测试及验收文档3文件；差异范围已核对，更新测试尚未独立运行，实际体验待验收。Pages未确认；Vercel成功，[B预览](https://study-flow-frontend-git-ui-f2-05-4-transition-b-jisoonei.vercel.app)；未合并或发布生产，等待用户选择。

### 2026-12-09 · F2-05-4B · A/B 对照认领
- 用户要求体验两个版本再选。A=#20@da9bd37 保持原样；B 从 A 建独立分支，仅增强进场透明度、位移、时长及对应测试/文档，不改导航、业务、页面布局及色值，不合并。

### 2026-12-09 · F2-05-4 · 全站页面切换动效交付
- af17b5c → da9bd37；[独立草稿 #20](https://github.com/jisoonei/StudyFlow/pull/20)。页面切换统一200ms渐显（.88→1），支持translate的常规页微位移5px，小窝/搭子仅渐显；不动画导航、页脚，无退出等待和包装层，保留既有路由、计时、数据、A1/素材及局部微交互。移除原workspace-enter与History页头重复进入。
- 实际执行：远端模块与测试Git blob SHA匹配，严格TS单模块编译、Node七页参数/回退/取消测试通过；Chromium代表性HTML调用实际编译模块，4宽度×7页28/28通过初始/结束样式、导航/页脚稳定、焦点/输入保留与无横向溢出，4×40快速取消检查通过。非真实React路由；整站独立typecheck、真实页面与计时/提醒/键盘交互、真机尚未验证，当前环境无法解析预览域名。 
- Pages/Vercel 对da9bd37均成功；[固定预览](https://e7abf92c.studyflow-bpt.pages.dev)。恢复点af17b5c；未合并、未发布正式站。四批代码提交完成，第四批视觉验收及四批联合真实回归待做。

### 2026-12-09 · F2-05-4 · 认领
- 用户要求继续，授权第四批，不代表第三批整站技术复验完成。基于 #19@af17b5c；仅 Layout、专属动效模块、index.css 原进入规则、HistoryPage 重复页头进入、验收文档和专项测试。只动主内容，导航/Logo/头像/底栏/页脚、计时、路由、滚动、数据、品牌/A1不变，不引入依赖。

### 2026-12-09 · F2-05-3 · 实机反馈视觉重构交付
- 6d79a05 → af17b5c；仅 StudyTipsPage.tsx、companion.css、docs/F1-01.md。桌面完整聊天工作区与学伴工具栏并列；对话限宽、统一底部输入区、真实今日复盘三项数据卡与历史入口；窄屏折叠工具且保持原键盘适配。保留五项功能、四风格八话题、原素材、数据口径和现有A1/全局布局。
- 实际运行 Chromium 代表性 HTML/CSS（手工重建而非真实React，学伴使用占位）：10种宽度×欢迎/对话/长消息/工具展开，以及4种模拟键盘缩小，44/44通过页面横向溢出、输入区、聊天滚动及侧栏边界检查；审视1440和390对话截图。仍未完成真实应用视觉、真实操作、独立整站typecheck和真机键盘。
- Pages/Vercel 对 af17b5c 均成功；[新版预览](https://12a46a22.studyflow-bpt.pages.dev)。恢复点6d79a05；未合并、未发布生产，不进入第四批。

### 2026-12-09 · F2-05-3 · 实机视觉反馈重构认领
- 用户反馈 #19@6d79a05 对话页面宽度过大、整体缺乏美感。仅重构 StudyTipsPage.tsx、companion.css 与验收记录，桌面聊天主区+学伴工具右栏，移动聊天主区+可展开工具；复盘结构化展示，输入区与消息区统一。原素材、现有功能/数据、A1、其他页面、导航不改。不合并、不发布生产。

### 2026-12-09 · F2-05-3 · 学习搭子空间提交待验收
- 7e4ec9d → 8df9aff → 6d79a05；[独立草稿 #19](https://github.com/jisoonei/StudyFlow/pull/19)，仅 StudyTipsPage.tsx、companion.css、App 路由传参、验收文档。原猫咪素材及四风格八话题保留，真实任务/专注入口、今日复盘复用 dashboardAnalytics、预设互动标注；对话后欢迎区收起、工具可折叠，手机视觉视口缩小时临时适配。无 AI/后端/API/生产配置变更。
- 静态核对8类×4风格内容仍存在、真实数据调用/任务ID/能力说明/视口清理；实际 Chromium 10宽度、24个代表性HTML/CSS场景（欢迎/长对话/模拟键盘缩小），无横向溢出、输入发送区相互覆盖或超出外壳。390px占位图布局已查看；非真实React/真实素材/真机键盘，未完成实际联动/独立整站类型检查。
- Pages/Vercel 对6d79a05均成功；[新版预览](https://f79fe5e6.studyflow-bpt.pages.dev)。main@3b829e8不变，恢复点7e4ec9d；未合并、不发生产、不启动第四批。

### 2026-12-09 · F2-05-3 · 认领
- 用户要求继续，视为授权第三批，不代表第二批真实表单技术复验通过。继承 #18@7e4ec9d；重构 StudyTipsPage、局部 CSS、App 路由传参及验收文档；五项快捷操作使用真实数据/现有流程，明确本地预设话术，不接外部AI、不换素材、不发生产。

### 2026-12-09 · F2-05-2 · 时间校验修复
- 4f24e39 → 7e4ec9d；根因 RemindersPage 正则双反斜杠导致合法 03:46 被拒。共享 isReminderTime/normalizeReminderTime，表单、选择器、调度复用；仅3个源码文件及测试。远端实际正则及长度规则检查1440合法/9非法全部符合预期，确认三个调用点；新增全分钟调度及规范化回归测试尚未完整执行，真实表单复验待做。
- Vercel success；最新 Pages 尚未确认；[修复版预览](https://study-flow-frontend-git-ui-f2-05-2-reminders-jisoonei.vercel.app)；不合并、不发生产，恢复点4f24e39。

### 2026-12-09 · F2-05-2 · 创建提醒校验缺陷认领
- 用户实测 03:46 每天提醒被拒绝。核对 #18@4f24e39：RemindersPage 提交正则实际含两个反斜杠，合法时间被拒；与选择器及调度校验不一致。仅修正共享时间校验、表单/选择器调用和回归测试，不改视觉、其他业务或生产。

### 2026-12-09 · F2-05-2 · 提交待验收
- 09206fd → 4f8dfd0 → 768eaba → 4f24e39；[独立草稿 #18](https://github.com/jisoonei/StudyFlow/pull/18)，目标 #17 分支。仅11文件（App、ReminderWatcher、reminders/countdowns、四页面及局部CSS、验收文档、新测试）。本机可选关联 task/focus/exam，旧自定义兼容；首页可见真实日期/时间，任务菜单/专注预约/考试行创建，用户确认定位待办或考试、预填专注；不自动开始或记账；跨入口重复点击和活动计时守卫，实时核验当前账号待办。旧本地提醒库非账号隔离；离线推送/同步 REMINDER-PUSH 不变。
- 最新提醒模块及测试复制后 Git blob SHA 与远端一致，严格 TypeScript 单模块编译；既有调度测试与新增49断言分别在 Asia/Shanghai、America/Los_Angeles 通过。实际 Chromium 10宽度×3状态（正常/超长/空）代表性 HTML/CSS 30/30无子区重叠或横向溢出，移动右侧时间/开关/菜单重排后复跑；非真实 React 应用。未测真实关联点击/通知、独立整站typecheck、本地build、手机真机，环境无法解析预览域名。
- Pages/Vercel success；[预览](https://e53948aa.studyflow-bpt.pages.dev)；main@3b829e8 不变，未合并、未发布、未改后端/生产配置；恢复点09206fd（保留#17），等待用户验收及补测再推进 F2-05-3。

### 2026-12-09 · F2-05-2 · 认领
- 用户明确要求继续下一批，视为第一批视觉验收通过，不代表技术补测或正式发布授权。基于 #17@09206fd（#16@37897f4），独立分支 ui/f2-05-2-reminders，优先复用本地提醒调度、真实任务/考试、专注准备流程；四类提醒、首页入口及任务/专注创建入口。只新增可选本机关联字段，核心计时/后端/API/A1/导航不变；后端推送另行，不合并、不发生产。

### 2026-12-09 · F2-05-1 · 整体视觉重构提交待验收
- b347742 → 09206fd，#17；仅 PlanPage.tsx/plan.css、HistoryPage.tsx/history.css、docs/F1-01.md。手机计划左标题/描述/集合，右时长/开始/菜单；历史全端取消左侧独立图标和胶囊、多重单行边框，改连续列表、左标题/描述/来源、右时钟/时长/时间。原计时、编辑删除、数据、公共容器及全站配色不变；局部标签外观调整为用户授权例外。
- 本次实际运行本地 Chromium 代表性 HTML（手工重建相关 CSS/DOM，非真实 React）：320/375/390/430/768/1060/1061/1280/1440/1920，5任务+4记录/宽度，90/90行子区无重叠、越界，10/10视口无水平滚动；含长标题集合、无描述、大数字及运行态样例；390截图已审视。未验证真实菜单/计时、独立typecheck/build、真机；环境无法解析 Pages 域名。此前记录的80/80未在本轮复核，不作为新版测试证据。
- Pages、Vercel 对09206fd报告成功，固定预览 https://ceccb61e.studyflow-bpt.pages.dev 。恢复点 b347742；未合并或发布，不提前开始第二批。学习提醒首页明显入口及真实安排留 F2-05-2。

### 2026-12-09 · F2-05-1 · 整体视觉重构认领
- 用户反馈移动布局未解决重心失衡，历史不需要左侧独立图标及多重标签，并授权目标区域较大视觉调整。基于 #17@b347742、#16@37897f4；仅计划与历史明细四个展示文件及既有验收文档；锁定全站配色、公共容器、统计与业务。提醒入口随第二批实施，不提前启动。不合并、不发布。

### 2026-12-09 · F2-05-1 · 补充修订已提交待验收
- c5c249c → b347742，[#17](https://github.com/jisoonei/StudyFlow/pull/17) 独立草稿；仅 PlanPage.tsx/plan.css、HistoryPage.tsx/history.css、docs/F1-01.md（63行新增、11行删除）。桌面主信息/辅助信息/操作分区，手机分两组排列，保留超时提示、原菜单、计时、数据、色值及极窄屏原图标规则。原公共容器、全局CSS、业务/API未改。
- 隔离 Chromium 相关CSS摘录及代表性DOM：320/375/390/430/768/1060/1061/1280/1440/1920，四种任务及四种记录（含长标题/集合/描述、9位时长、无描述、运行态），80/80 行盒无横向溢出及子区重叠；非实际React应用，不代表菜单/计时等功能回归。本环境无法解析 GitHub 与预览域名，无法本地 clone、独立typecheck/build、真实浏览器/真机测试。
- Pages 对 b347742 报告成功，[固定预览](https://f440e03a.studyflow-bpt.pages.dev)；Vercel success。恢复点 c5c249c（独立 revert 本次提交），全批恢复点37897f4；未合并、未发正式站，等用户验收及补测后才进入 F2-05-2。

### 2026-12-09 · F2-05-1 · 补充修订认领
- 用户提供 v1.1，明确仅授权第一批补充修订。核对 main@3b829e8、#16@37897f4、#17@c5c249c、账簿 cdacbe3；无登记范围冲突。仅上述四个列表展示文件及既有验收文档，保留计时、数据、按钮原色和公共容器；恢复点 c5c249c。不合并、不发生产；本地无法解析 github.com，真实整站验证待核实。

### 2026-12-09 · F2-05-1 · 提交待验收
- 37897f4 → 1b73d7f → c5c249c；[独立草稿 #17](https://github.com/jisoonei/StudyFlow/pull/17)，目标 ui/plan-collections，main@3b829e8 不变。仅 home.css + docs/F1-01.md（88行新增、0删除）；原 CSS 前缀保留，新增无配色声明，业务/导航/小窝场景/动效不改。移动统一17/14px（≤359px 10px）和安全区、普通模块间距及标题；专注考试区缩留白、桌面1.18:1、计时盘上限280px。不新增统计。
- 隔离 Chromium 代表性DOM 11宽度、10容器共110/110对齐，无横向溢出；非真实应用。GitHub 无法本地 clone；整站 typecheck/构建实测、实际计时/提醒/聊天及真机未验证。Vercel success；Pages success（PR机器人报告 c5c249c 部署成功）；[固定预览](https://c6eccb42.studyflow-bpt.pages.dev) · [Vercel预览](https://study-flow-frontend-git-ui-f2-05-1-layout-jisoonei.vercel.app)。未在真实浏览器验证预览访问。恢复点37897f4，先验收本批，#16既有未闭环事项保留；未合并、不发正式站、不开始第二批。

### 2026-12-09 · F2-05-1 · 认领
- 用户明确授权第一批；核对 main@3b829e8、#16@37897f4、共享簿与 AGENTS.md、F1-01.md。基于含 A1 定稿及最新提醒的 #16 头提交建立独立分支；#16 内成就/提醒仍待验收，本批不替代其验收。仅公共页面几何和局部布局样式、规范与验证；保留业务/导航/配色，不合并、不发生产；本地无法解析 GitHub，独立整站验证受限。

### 2026-12-09 · F2-04-R · 提交待验收
- 0bc1917 → 5f98f3d → 37897f4，#16。提醒管理优先、单次/重复、编辑/暂停/删除确认、下一次时间、持久待确认/5分钟稍后；旧提醒原存储键保留，10秒和聚焦/可见性恢复检查；单次确认保留已完成，重复次日可触发。授权系统通知及用户交互解锁提示音、测试按钮。网页关闭/冻结不能保证实时送达；本机存储非账号隔离/跨设备同步，多标签并发去重非原子。原 A1、导航、小窝与其他模块不变；书桌视觉延期 F3。后端推送另列 REMINDER-PUSH。
- 远端统计源/测试 Git blob 校验一致，tsc --strict 单模块编译、Asia/Shanghai 和 America/Los_Angeles 下 reminders.test.cjs 均通过（触发边界、去重、次日、稍后、单次保留、暂停、星期、旧数据、补发窗口）。Pages success；Vercel success；Workers failure；固定预览 https://dd8a6d2f.studyflow-bpt.pages.dev；真实手机通知、声音、弹窗交互、整站typecheck尚未实测。未合并发布；恢复点0bc1917。待验收后全站回归。

### 2026-12-09 · F2-04-R · 认领
- 用户批准提醒前端重构及后续小窝统一设计。#16@0bc1917、main@3b829e8；仅提醒模块、测试、对应规范。保留旧提醒数据，按日期区分触发，明确网页关闭后不能依赖前端定时；不改 A1、其他模块、API、部署或小窝。推送接入另行设计。

### 2026-12-09 · F2-04-A1 · 用户验收通过
- 用户确认 0bc1917 预览 A1 配色通过，冻结画布 #F3EFFA、普通卡片 #FCFAFF、次级 #F5EFFC；未经明确授权不再改背景及其他保护项。Pages success；Vercel success；Workers failure。仅登记本轮用户视觉验收；F2-03 成就专项仍需独立确认，整站技术回归及 Workers 异常仍按实际状态追踪。PR #16 维持草稿，未合并、未发布正式站。

### 2026-12-09 · F2-04-A1 · 提交待验收
- 8b519fd → 0bc1917，#16。新增三项独立底面变量 #F3EFFA/#FCFAFF/#F5EFFC，覆盖现行全站登录/初始化、面板、计划、专注设置与运行态、历史/分析、提醒、搭子、小窝外框和普通弹窗。13文件含既有验收文档；远端逐行差异核对仅背景声明、内容背景类及文档；不改原全局主题token、普通操作按钮/导航/头像/图表/热力图/指标/书本/场景/票据/素材/文字/边框/布局/逻辑。模式卡片仅普通未选中底面，交互状态不变。Pages in_progress；Vercel success；未执行整站真实浏览器视觉/类型检查，待用户验收。不合并、不发生产；恢复点8b519fd（保留成就）。

### 2026-12-09 · F2-04-A1 · 认领
- 用户明确批准 A1 全站背景替换，非单页。核对 #16@8b519fd、main@3b829e8、开放PR、交接簿；只修改普通画布、内容卡、次级内容、普通弹窗底面，保留主题原变量与非背景属性，书本/家具/票据、导航、按钮状态、指标/热力图、图形颜色不动。成就仍待验收，不合并发布。

### 2026-12-09 · DEPLOY-BASE-01 · 已合入 feature/backend（结项）
- feature/backend@fd6131d → @12ec0d2（本地 `--no-ff` 合并 2c64c6e 后推送，用户明确授权）；[PR #12](https://github.com/jisoonei/StudyFlow/pull/12) 页面状态 Merged，7 文件 +175/−22。
- 合并前核对 origin/main@3b829e8、origin/feature/backend@fd6131d、origin/feature/deploy-baseline@2c64c6e 与记录一致；base 未前进，合并树与 CI 已测组合一致。合并后 feature/backend 最新 Actions 运行 completed successfully；Workers Builds 仍 failure（既知非阻塞，位于 2c64c6e）。
- 未部署、未改 main、未关闭 Mock、未开通免费层资源。恢复点 fd6131d（回退用 revert 合并提交，不强推）。下一步免费云端 Beta 仍需用户另行授权注册/绑卡/开实例。

### 2026-12-09 · F2-03 · 成长里程碑预览
- 25e7f03 → 8b519fd，PR #16；新增四类18项实时推导成就、首页两项代表目标、全部成就分类筛选及本浏览器会话新达成提示。基于现有有效事件/现存完成任务，不重复累计时长；永久解锁、跨设备及小窝奖励未实现。仅6文件（含测试和现有规范），原面板其他统计/样式、API、导航、小窝不动。
- 从远端取统计源与测试，Git blob 校验完全一致，tsc --strict 单模块编译及完整 dashboardAnalytics.test.cjs 通过（含原回归、18项规则、纠错、阈值、去重）。Pages/Vercel 成功；[固定预览](https://560b1dd5.studyflow-bpt.pages.dev)。Workers Builds failure，未查明具体原因；整站 typecheck、真实浏览器/移动端未执行。main@3b829e8 不变；待验收，不合并或正式发布。恢复点25e7f03。

### 2026-12-09 · F2-03 · 认领
- 用户验收 F2-R 通过，接续已批准成就方案。main@3b829e8、#16@25e7f03、#12 无重叠。仅统计新增成就指标、里程碑组件/局部样式/测试与验收文档，保持原面板数据和其他模块。现有 API 无永久成就实体，实时根据有效学习记录及现存已完成任务推导，轻量反馈不冒充跨设备永久解锁；不合并、不生产发布。

### 2026-12-09 · F2-R · 提交待验收
- ace07d4 → 55b18ba → 25e7f03，#16。移动空闲快捷入口隐藏、计时返回保留，桌面入口移至概览后；头像与问候整合、签名展示。集合弹窗左右20px、资料/考试16px，VisualViewport键盘定位及内部滚动；计划筛选按范围隔离离场动画；历史默认最近一天展开、7个日期分批、记录更多菜单及本月筛选；分析仅科目/集合，非计划专注单列；考试内嵌中文年月日历、最近3场及全部入口。
- 静态原文比对确认专注核心与运行态、计划计时、资料保存、历史修改/删除代码不变，原 home.css 完整保留，仅追加首页作用域规则。无 API/小窝/全局导航改动。Pages in_progress；Vercel success；未执行真机键盘、整站浏览器或独立typecheck。main@3b829e8 未变；草稿未合并、不发生产。恢复点 ace07d4。待验收后 F2-03 成长里程碑。

### 2026-12-09 · F2-R · 认领
- 用户批准上一轮8项修订；核对 #16@ace07d4、main@3b829e8、#12无重叠。仅上述相关页面/局部样式与既有验收规范，保持已验收视觉和数据逻辑。移动端软键盘需真机复测，不以构建替代。

### 2026-12-08 · F2-02 · 提交待验收
- 7e591c6 → 49add7b → ace07d4，#16。专注大计时盘、正/倒计时、25/45/60预设、1–180自定义、±5分钟、考试卡片/浅紫添加按钮，桌面头像54px在上、昵称居中在下，短屏收缩。保留原默认不限时，倒计时首次25分钟；核心计时/运行态和个人信息之外的 Layout/home.css 逐段一致；时长边界样例10/10。仅5个文件（含局部CSS/验收文档）；未进行独立typecheck或真实整站交互/视觉回归。Pages in_progress；Vercel success。未合并、未授权正式发布；恢复点7e591c6，待用户验收后推进 F2-03。

### 2026-12-08 · F2-02 · 认领
- 用户验收通过 7e591c6 并授权继续已批准方案：专注设置以计时为核心，默认展示25/45/60分钟、自定义与正计时，考试倒计时卡片；桌面头像在上昵称在下，仅解锁个人信息区域。保留计时/记录/考试存储及原导航、Logo、其他页面。沿用 #16 草稿，main@3b829e8，#12 无重叠。未授权正式发布。

### 2026-12-07 · F2-01 / F2-04-H 局部精修提交
- 37f40c1 → 7e591c6，PR #16；仅 plan.css/history.css/HistoryPage.tsx/既有验收文档。局部按钮选择器增强，默认 #F4EAFD、hover #E9DCFF，取消新增任务虚线；历史概览复用面板四色梯度，分类轻底描边、日期分区、记录来源和时长标签。比对历史数据及分类逻辑原文一致；分析、侧栏、小窝、计时/全局/API 不变。Pages in_progress；Vercel success；未执行真实浏览器/独立typecheck。未合并或发布正式站，回退点 37f40c1，等待用户验收。

### 2026-12-07 · F2-01 / F2-04-H 验收反馈精修
- 用户反馈新建任务米黄默认/白色 hover 不自然，历史记录全白且文字缺少边界。基于 #16@37f40c1，仅计划局部按钮与历史页局部 CSS/必要展示标签；学习面板四色作为参考，不改全局、其他模块、数据与计时，不合并发布。

### 2026-12-07 · F2-01 / F2-04-H 联合预览
- 9e7473c → 37f40c1，PR #16 沿用草稿；历史与分析独立提交。分类0/1/5/6/20项展开逻辑样例通过，静态确认历史过滤、编辑删除、分类偏好、分析聚合及任务计时原代码不变；Layout.tsx/home.css/index.css/API client/mock/useQueries 在修订间 blob 一致；StudyDesk.css 仅外框背景。未做真实浏览器、多尺寸截图及独立typecheck。
- Cloudflare Pages、Vercel 预览构建成功；[固定预览](https://7fdb82e5.studyflow-bpt.pages.dev) / [分支预览](https://ui-plan-collections.studyflow-bpt.pages.dev)。Workers 独立构建查询时尚在进行；main 仍 3b829e8，未合并或授权正式发布。恢复点 a5399bf（原双栏）、9e7473c（白底单列）。下一步用户验收后续 F2-02 专注及个人信息、F2-03 成就、剩余 F2-04。

### 2026-12-07 · F2-01 修订提交 / F2-04-H 认领
- a5399bf → 9e7473c，#16。白底单列任务面板、固定筛选与集合管理弹层；保留底部新建任务及计时。普通卡片显式白色替换，书本/场景/原全局主题保留，计划次级按钮白底描边、开始按钮粉底深字。静态差异待联合验收。
- 用户同批批准历史记录与学习分析优化；从 9e7473c 接续，仅 HistoryPage.tsx、Analysis.tsx、局部 CSS、既有验收文档。保留原记录来源、范围过滤、分类偏好、修正/删除、年月日切换与分组口径。未合并、未发布。

### 2026-12-07 · F2-01 · 用户反馈后修订认领
- a5399bf 双栏未通过：左长右短不对称，米黄色普通卡片不符合面板白底。用户批准单主列、集合收纳、普通卡片白底（保留按钮语义、马卡龙指标及小窝书本/场景）、次级按钮轻量调整；沿用 PR #16，历史/学习分析另批。保留已实现的集合管理/筛选与计时；不改侧栏、接口、数据、全局色板，不合并发布。核对 main@3b829e8、账簿 ed17ae9。

### 2026-12-07 · F2-01 · GPT Chat · 待验收
- 3b829e8 → 9a23a62 → a5399bf，[草稿 #16](https://github.com/jisoonei/StudyFlow/pull/16)。仅 PlanPage.tsx、局部 plan.css、useQueries.ts（新增 rename hook）及既有验收文档。右侧集合区 ≥1061px、窄屏弹层；集合搜索/折叠/独立滚动、重命名/删除确认，任务列表底部新增、预选集合、三点管理、计时返回。复核发现 Mock/HTTP 客户端及 backend API_CONTRACT 已支持 PUT collections/{id}，无新增契约。计时函数原文一致，侧栏、home.css、index.css 与 API client/mock blob 一致。隔离 JS 数据用例 81/81，不是 React/浏览器回归。Pages in_progress；Vercel success，独立 typecheck/真实整站未测（环境无法 clone）；正式站未改，回退点 3b829e8。用户验收后再推进 F2-02 专注与个人信息。

### 2026-12-07 · F2-01 · GPT Chat · L2 认领
- 用户确认非小窝收尾设计：先学习计划主任务区+右侧纵向集合管理，窄屏弹层；随后专注及个人信息、成就、全站收尾。核对 main@3b829e8、账簿 blob 1d87800、开放 #12 无文件重叠。仅改计划模块和既有验收文档；不合并、不发布生产，不改 API。现有集合接口无重命名，待后端确认，不模拟持久化功能。

### 2026-12-07 · F1-02-RELEASE · GPT Chat · Pages 发布成功
- 用户授权保留原侧栏且合并发布。1661ca2 → 727d594 → main@3b829e8，[PR #15](https://github.com/jisoonei/StudyFlow/pull/15)。仅移除侧栏新增 CSS 并更新 docs/F1-01.md；与原 main 的 18 项完整侧栏规则一致，Layout.tsx/index.css/.env.production blob 一致；隔离 Chromium 390/768/1060/1280/1440/1920 默认/hover/focus 对照 18/18 一致。保留 #11/#13/#14 其他改动，合并树无差异。Vercel build success；既有隔离测试记录保留。环境无法 clone，未执行整站浏览器及独立 typecheck，不宣称技术验收完成。
- Cloudflare Pages：Pages 发布成功（[检查](https://dash.cloudflare.com/?to=/2159e5682d1b64573581f6d56d2f4fb1/pages/view/studyflow/25b54a8a-aad2-4bda-8cf3-ce942d259e8d)）。#13/#14 已由 #15 整合、关闭中间 PR，不删除分支；#11 自动合入。回退点 3ce90c9，revert #15 merge；正式域交互尚待用户/Trae 核验。

### 2026-12-07 · F1-02-RELEASE · GPT Chat · 认领
- 用户批准以现行 main@3ce90c9 为侧栏锁定基线，基于 #14@1661ca2 局部去除 #11 新增侧栏规则；保留其他修改。核对 #11@9b1d6e1、#13@ffdea09、#14 与账簿 blob d0c3ef8。用户授权必要验证后合并 main 并发布；避免将带侧栏改动的中间版本先发生产。

### 2026-12-07 · F1-02-LAYOUT · 隔离验证补记
- 1661ca2 未改代码。Chromium 使用实际相关 CSS 的摘录和代表性 DOM（非真实应用）：768/1061/1280/1440/1920px，每种七个常规页面容器共 35/35，左右内容边界和页首 y 一致，横向溢出 0；1280/1440/1920 左移分别 0/14/28px，宽度与旧面板一致。四科样例图例右侧 padding 12px、悬浮前后文字位置/圆环尺寸不变；390px 隔离样例未变。真实页面截图、真实图表联动、聊天滚动及独立 build/typecheck 尚未执行。Vercel [分支预览](https://study-flow-frontend-git-ui-desktop-layout-legend-jisoonei.vercel.app) Ready，等待验收，不合并。

### 2026-12-07 · F1-02-LAYOUT · GPT Chat · 待整站复测
- ffdea09 → 1661ca2，[草稿 #14](https://github.com/jisoonei/StudyFlow/pull/14)，仅九个前端文件及既有 docs/F1-01.md。统一桌面容器 1200px、上下 28px、左移最多 28px，移动原断点和特殊模块内部布局保留；图例 8px 12px、圆角 10px、指定浅紫悬浮及键盘焦点。静态差异核对无后端、侧栏、其他配色或热力图改动。
- Vercel success；本地 git ls-remote 无法解析 github.com，未运行整站截图、独立 build/typecheck、回归，不能宣称技术验收完成。恢复点 ffdea09；未合并、未发布正式站。

### 2026-12-07 · F1-02-LAYOUT · GPT Chat · L2 认领
- 用户确认 #13@ffdea09 验收通过，授权继续此前两项：统一桌面外层容器、科目图例包裹；基线 main@3ce90c9、#11@9b1d6e1、#13@ffdea09。保持 Tooltip 修复及原静态色、侧栏、移动端、业务逻辑；特殊模块保留内部结构。前端独立分支，不合并不发生产。

### 2026-12-07 · F1-02-TIP · GPT Chat · L1 待整站复测
- 9b1d6e1 → ffdea09，[草稿 #13](https://github.com/jisoonei/StudyFlow/pull/13) 以 #11 分支为目标，只有 Footprints.tsx、home.css 热力图差异。实际列 (offset+i)%7+1；边缘贴左/右，中间居中；未缩放的网格项承载 Tooltip，原按钮仍 1.08，保留原字号色值、提示内容和交互。无 overflow 裁切、无根布局修改。
- 本地 Chromium 隔离 HTML/CSS（按实际相关 CSS 重建网格，非整站）1280/1366/1440、1366@110%/1440@125% CSS zoom、旧问题宽度 768/1061，三种月首偏移、周一/周日共 42 次悬停，scrollWidth-clientWidth=0、提示在卡片内、按钮缩放 1.08/提示 1。Vercel success；无法克隆/安装依赖，未跑整站浏览器、typecheck 或独立 build。未合并或发布生产；回退点 9b1d6e1。下一步整站复测后等用户授权；公共布局和图例另行实施。

### 2026-12-07 · F1-02-TIP · GPT Chat · L1 认领
- 用户确认 #11@9b1d6e1 原版通过；本次仅 Tooltip 溢出（原记录 768/1061px），独立于前述公共容器/图例任务。核对 main@3ce90c9、#11、#12 与账簿 blob fa4656e。仅热力图局部代码，保持配色、字号、其他样式及功能；不合并、不发生产。

### 2026-12-07 · F1-02-S1 · GPT Work · L1 待验收
- 核对 834310e 后提交 9b1d6e1，回退点 57a4a3f。只改 DashboardPage.tsx、home.css。桌面双入口 7:5、小窝图标、六张白卡原 1px 边框悬浮淡紫。未合并、未发生产。
- 统计测试、类型与构建通过，三入口跳转、六卡移入移出、390/1280/1440 原色比对通过，分支预览资源匹配。未测真机。旧热力格提示在 768/1061px 鼠标环境引起 2/1px 横向溢出，隔离确认与入口无关，按范围未改。

### 2026-12-07 · F1-02-S1 · GPT Work · L1 接续
- 已核对交接簿 0d564d6、main@3ce90c9 与 #11@57a4a3f。按用户截图仅改 DashboardPage.tsx、home.css 的桌面双入口和小窝样式、下方白卡悬浮边框。保留静态配色与移动端布局。

### 2026-12-07 · ROUTE-01 / ROUTE-02 · Trae · 路线调整与本地联调落地
- 用户调整路线：本地联调 → 免费云端 Beta → 小程序适配 → 国内正式部署；暂缓云托管与服务器采购。
- PR #6 合并：核验与 main@8903d6a 无冲突（仅 client.ts 1 行 `{ minutes }` → `{ duration }`），typecheck/build 通过后合并为 main@3ce90c9；生产 `.env.production` 仍 `VITE_USE_MOCK=true`，Mock 未关闭。
- 本地真实联调（后端 feature/backend@fd6131d + main 前端、隔离 SQLite 迁移建库）：API 42/42、双浏览器 UI 15/15 全通过；覆盖注册登录、计时、任务关联、时长修改、统计一致、clientId 幂等/并发、账户隔离、软删除。
- PR #12（2c64c6e）补齐容器基线：非 root + PORT 注入 + HEALTHCHECK、compose（MySQL 8 健康检查）、根/后端 env 模板、非 SQLite 连接池预检与回收、DEPLOY v1.1 §9 免费层调查。CI 全绿，pytest 36。未合并、未部署。
- 未测项：本机无 Docker（compose 未实跑，容器由 CI 验证）；TiDB TLS/真库连接、Render/Koyeb 注册可用性均未验证（§9.2）。恢复点：main 8903d6a、feature/backend fd6131d
- 补充核验：main@3ce90c9 Cloudflare Pages success；Workers Builds 仍 failure（Cloudflare 侧 Worker 生产构建，历史已知，与本批无关）。PR #12 待授权合并到 feature/backend；本地临时 uvicorn/vite 与联调工作树已清理，未开通付费资源。。


### 2026-12-07 · F1-02-S1 · GPT Work · 待验收
- 核对 777d036。592fda3 → 57a4a3f。恢复 #11 前原始树 3ce90c9，废止前轮换色和重排。最终仅 home.css、DashboardCharts.tsx 与 Footprints.tsx 有差异，未改数据或契约。
- 390/1280/1440 Chromium 核对画布、侧栏、入口、KPI、计划按钮、热力五阶及图表原色一致。原计划页 primary 本为浅粉，保留原值。仅新增指定昵称容器与头像浅底。
- 桌面比例、悬浮按压、日历提示与图表联动实测通过。类型、构建、统计测试通过。Pages 入口匹配本地构建；真机未测，未合并或发布正式站。回退点 592fda3，原色基线 3ce90c9。

### 2026-12-07 · F1-02-S1 · GPT Work 接续 · L1
- 核对 5a054d6、#11@592fda3 与 main@3ce90c9。用户否决改色，原 v1.1 换色指令失效。按 Git 原版逐项验证静态颜色，仅调桌面侧栏比例和指定动效。无接口依赖，不合并发布。

### 2026-12-07 · F1-02-S1 · 精确悬浮反馈 · 待验收
- e0b78f7 → 592fda3；PR #11。仅 index.css、home.css、Footprints.tsx、DashboardCharts.tsx；侧栏胶囊淡入/图标 1.06、日期格 1.08/品牌浮层、趋势自定义提示与激活点、圆环外扩和中心联动；侧栏白底用于保证 70% 浅紫 hover 可见。减少动态模式保留。
- 静态核对十色、五阶、指定冷紫无残留（五个展示文件）、原日历数据/点击回调与图表 dataKey 不变、原 DashboardPage 未改。Vercel success；1280/1440 与移动真机/交互未测。未合并、未正式发布；回退点 e0b78f7。

### 2026-12-07 · F1-02-S1 · 品牌恢复与微交互 · 待验收
- 用户新指令覆盖上一轮冷紫配色和静态卡片限制。保留 7:5、5:7 布局，定义 v1.1 十色、五阶热力及图例、环图色序、薰衣草柔光、220ms hover/active、侧栏和减少动态模式；末条侧栏指令截断，按浅紫淡入处理。
- ui/dashboard-phase1@1d5b193 → e0b78f7，[PR #11](https://github.com/jisoonei/StudyFlow/pull/11)。仅 index.css、home.css、DashboardPage.tsx、DashboardCharts.tsx、Footprints.tsx；静态核对禁用冷紫无残留，数据/导航点击处理与图表 dataKey 不变。Vercel success；1280/1440、真实交互及移动回归未测。未合并、未正式发布；回退点 1d5b193。

### 2026-12-07 · F1-02-S1 · GPT Chat · 阶段一待验收
- main@3ce90c9d → ui/dashboard-phase1@1d5b193，草稿 [PR #11](https://github.com/jisoonei/StudyFlow/pull/11)。改 DashboardPage.tsx、DashboardCharts.tsx、home.css：桌面白底 Token、行动 7:5、计划/趋势 5:7、KPI、图标、文案；新增计划快捷入口复用原 onStartPlan，不新增接口或路由。移动旧布局及原断点保留。
- 对比确认只改三个展示文件，原 Dashboard 查询/计算代码一致；阶段二动画/联动未做。Vercel 状态 pending；构建/typecheck、1280/1440 浏览器与手机回归未验证。未合并、未发布正式站，回退点 main@3ce90c9d。待预览与用户确认。

### 2026-12-07 · BRAND-01 · GPT Chat · 微信图标 v1.1 定版
- 用户确认微信方形及圆形预览通过，采用紫色满幅背景的微信专用适配图。Google Drive `StudyFlow_正式品牌资产_v1.0` 新增 icon-wechat-v1.1-master.png（1254×1254，1749927 字节，SHA-256 a6204ff0f141160b6ad6f90cfe816a02f1e7b57fd3cde38ca48a80ad08783723）和 icon-wechat-v1.1-144.png（144×144，28211 字节）。原 README.md 原位更新并回读核验。注册优先使用已验收高清原图；旧 icon-wechat-144.png 仅历史参考。六款通用品牌资产保持不变。
- 未改业务代码、未部署、未核实微信审核结果；小程序名称推荐萌爪伴学StudyFlow，实际注册结果未核实。后续直接复用定稿，禁止擅自重绘。

### 2026-12-07 · BRAND-01 · GPT Chat · 资产验收归档完成
- 用户已验收六款高清 PNG：logo-primary、logo-horizontal、icon-app-square、avatar-round、icon-otter-minimal、wordmark；为基于原定稿生成后获准的正式生产图，不是原图逐像素提取。另派生 icon-wechat-144.png（144×144，34,222 字节）。
- 已归档至授权 Google Drive 的 `StudyFlow_正式品牌资产_v1.0`（README.md 含用途、尺寸、SHA-256）；8 文件上传并回读目录核对大小成功。私有链接不写公开仓库。后续复用原件，禁止擅自重绘。
- 未替换仓库品牌资产、未部署；接入时核对小尺寸及圆形裁切。中文小程序名称待最终确认（候选萌爪伴学等），英文品牌仍 StudyFlow。

### 2026-12-07 · B5-PREP-01 · Trae · 已合入 feature/backend
- 用户授权合并；PR #8（头 14bf949）→ feature/backend，合并提交 fd6131d，非 main、未部署。
- 合并后 L3 回归：pytest 36 passed；隔离空库 Alembic upgrade→downgrade→upgrade 至 c3d6e9f12a45；uvicorn 真实 HTTP 冒烟 12 项全 PASS（MYSQL_API_SMOKE_OK）。
- 未测项：微信云托管生产容器连真实 MySQL 的运行验证（需生产凭据/部署授权）。恢复点 abe89f8（合并前）。
- 下一步：等学习小窝接口契约；PR #6 待授权。

### 2026-12-07 · CO-002 · GPT Chat · 规范修订
- 用户批准 v2.0；本次仅协作分支文档，不改 main、feature/backend、PR #6/#8 或生产配置。基线 a300df09；迁移前完整快照见下方。
- 采用增量核对、风险分级、批次记录、同源文档、SHA 并发保护。正式生效以本 PR 合并至 collab/ledger 为准；无业务测试需求，核对文档差异与历史完整性。

### 2026-12-07 · F1-01 · GPT Chat · 发布状态补记
- #9 已由 a03be90 合入 main@8903d6a，文件差异为 0；Cloudflare Pages 对该提交报告 Deploy successful（[部署记录](https://dash.cloudflare.com/?to=/2159e5682d1b64573581f6d56d2f4fb1/pages/view/studyflow/d849ebbf-b1f7-4d56-b02e-217aa51650be)）。
- 生产仍 Mock；未复验正式域名交互/微信真机。#6/#8 未合并，恢复点 d3a225d。不替原开发者签收。

### 2026-12-07 15:20 北京时间 · B5-PREP-01 · Trae · 待验收（原记录摘要）
- 14bf949 修复 MySQL 毫秒时间戳 INT 溢出为 BIGINT，补真实 HTTP 冒烟；4 jobs 全绿，pytest 36 passed。#8 未合并、未部署，回退 abe89f8。完整记录见迁移前快照。

## 历史档案（按需读取）

- [v2.0 迁移前完整交接簿](archive/HANDOFF-before-v2-20261207.md)：全部原任务、日志及规则保留；旧状态仅作追溯。
- [2026-12-02 及以前档案](https://github.com/jisoonei/StudyFlow/blob/040cd61b311446431fc5e4e8ad4de21a40a5a641/docs/HANDOFF.md)：旧目录分工及开场流程已废止。
