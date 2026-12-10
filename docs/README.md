# StudyFlow 文档索引（先读我）

> 本目录维护项目决策与契约。实时进度见共享交接簿。
> 任何实现与本文档冲突时，先改文档、再改代码。

## 阅读顺序

1. [共享交接簿](https://github.com/jisoonei/StudyFlow/blob/collab/ledger/docs/HANDOFF.md) 的进行中表与上次确认以来的相关记录
2. 本文件中的项目决策与不可协商原则
3. [ROADMAP.md](./ROADMAP.md)：完整批次计划、数据模型、接口契约、验收标准
4. [API_CONTRACT.md](./API_CONTRACT.md)：逐端点契约 v1（含实现状态标注）
5. [DEPLOY.md](./DEPLOY.md)：部署与回滚步骤
6. [IP_STRATEGY.md](./IP_STRATEGY.md)：软著材料与专利门槛

## 项目一句话

StudyFlow 是一个学习时长管理工具：网页端（React + Vite，已上线）与微信小程序端（Taro，待开发）共享同一个 FastAPI 后端和同一个 MySQL 数据库。

## 当前状态

- 网页端：已部署在 Cloudflare Pages，生产环境仍使用前端 Mock（`VITE_USE_MOCK=true`），数据存浏览器 localStorage。
- 后端：`backend/` 为 FastAPI + SQLAlchemy + Alembic，本地可运行，尚未部署；Beta 计划使用阿里云 ECS 免费试用（个人版）香港 + Docker Compose MySQL 8（见 ADR-007）。
- 小程序：未开始。
- 数据互通：尚未实现，需要后端上线 + 网页关闭 Mock 后才能达成。
- 前端特性：「我的书桌」（原荣誉小窝）已在 main@c3f85ef 接入。协作分支的旧页面不代表线上版本。

## 已确认决策

| 编号 | 决策 | 结论 |
|---|---|---|
| ADR-001 | 生产数据库 | 微信云托管 MySQL 8 |
| ADR-002 | 网页静态托管 | 继续 Cloudflare Pages |
| ADR-003 | 账号体系 | 网页账号与微信 openid 先各自可用，后续可绑定到同一用户 |
| ADR-004 | 广告 | 上线即预留广告位，默认关闭，UV 达标后再开启 |
| ADR-005 | 知识产权 | 软著上线后可补；专利必须先申请后公开 |
| ADR-006 | 学习记录可视化 | 荣誉小窝改版为「我的书桌」：首页书桌＋单日手记＋三类猫评；只读 `study_events`，先 Mock 后接真实 API；规格见 ROADMAP F1/F2 |
| ADR-007 | Beta/内部后端 | 阿里云 ECS 免费试用（个人版）香港 + Docker Compose MySQL 8；非正式环境，正式仍按 ADR-001；试用 ECS 不支持备案，故选香港 |

## 不可协商原则

1. 网页端和小程序端读写同一套 API、同一个数据库，数据必须实时互通。
2. 不删除、不降级网页端现有功能；接口字段只增不改。
3. `study_events` 是唯一学习时长来源，统计不得再叠加任务表。
4. 任何可专利的技术方案，在提交专利申请前不得推送到公开仓库或对外演示。
5. 密钥、AppSecret、数据库密码只能放服务端环境变量，禁止入库。
6. `main` 分支始终保持可构建、可部署；改动走分支 + PR。
7. 涉及数据模型变更必须提供 Alembic 迁移，禁止直接改生产表。

## 任务协作

执行 [仓库协作规则](../AGENTS.md)。目录表示功能范围，任何执行者都能按已登记的任务跨端修改。改动者同步契约、测试和交接，接续者核对最新提交及受影响范围。

## 文档更新规则

- 接口变更：先改 `API_CONTRACT.md`，再改代码，最后同步前端 `types.ts`。
- 批次完成：更新 ROADMAP 中该批次状态与验收记录。
- 每次发布：记录版本号、部署时间、回滚方式。
