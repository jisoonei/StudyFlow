# AGENTS.md

本文件供自动化编码代理（Codex）在改动仓库前阅读。人类协作者同样适用。

## 先读什么

1. [docs/HANDOFF.md](docs/HANDOFF.md)：当前进度与下一步（只读顶部最新一条）
2. [docs/README.md](docs/README.md)：现状、决策、不可协商原则
3. [docs/ROADMAP.md](docs/ROADMAP.md)：批次计划、数据模型、接口契约、验收标准
4. [docs/API_CONTRACT.md](docs/API_CONTRACT.md)：逐端点契约 v1（接口变更先改这里）

文档与代码冲突时，以文档为准；确需变更，先改文档再改代码。

## 项目现状

- 网页端：React + Vite，已部署 Cloudflare Pages；生产仍为 Mock（`VITE_USE_MOCK=true`）。
- 后端：`backend/` FastAPI + SQLAlchemy，本地可运行，未部署。
- 小程序：未开始，计划 Taro。
- 目标：网页与小程序共用同一后端和 MySQL，数据互通。
- 前端特性：「我的书桌」（原荣誉小窝改版，ROADMAP F1/F2）先出静态稿确认后实施；书桌/手记/猫评只读 `study_events`，基于 Mock 开发，不新增表。

## 不可协商原则

1. 网页端与小程序端共用同一套 API、同一个数据库。
2. 不删除、不降级网页现有功能；接口字段只增不改。
3. `study_events` 是唯一学习时长来源；统计不得再叠加任务表。
4. 任何可专利的技术方案，在专利申请前不得推送到公开仓库或公开展示。
5. 密钥、AppSecret、数据库密码只放服务端环境变量，禁止提交到仓库。
6. 数据模型变更必须配 Alembic 迁移，禁止直接改生产表。
7. API 前缀统一为 `/api/v1`；不要另起前缀。

## 目录边界

| 路径 | 归属 | 规则 |
|---|---|---|
| `src/frontend/` | 网页前端 | 可改页面与组件；不要改后端契约 |
| `backend/` | 后端 | 前端代理不要直接改；如需接口变更先提 PR |
| `docs/` | 契约与计划 | 改契约必须同步 `API_CONTRACT.md` |
| `miniapp/` | 小程序 | 新建前先确认目录与构建方案 |

## 常用命令

前端（仓库根目录）：

```bash
pnpm --dir src/frontend build
pnpm --dir src/frontend typecheck
```

后端：

```bash
cd backend
pip install -r requirements-dev.txt
uvicorn app.main:app --reload
pytest
```

Alembic（迁移一律用它，禁止 `create_all` 上生产）：

```bash
cd backend
python -m alembic revision --autogenerate -m "描述"
python -m alembic upgrade head
```

## 接口与数据约定

- 请求/响应使用 camelCase（后端已配置 alias）。
- 时间统一毫秒时间戳。
- 列表接口支持 `limit` / `offset`，默认按时间倒序。
- 写学习事件必须带 `clientId`；重复 `clientId` 不得重复记账。
- 完成任务必须同时写一条学习事件。
- 删除事件使用软删除（`deleted_at`），不要物理删除历史。

## 分支与发布

- 前端日常改动：可继续 `main` 自动构建部署。
- 涉及 `backend/`、`docs/API_CONTRACT.md`、数据库结构：使用 `feature/*` 分支 + PR。
- 推送前先 `git pull --rebase origin main`。
- 禁止 force push 到 `main`。
- 提交信息：`feat|fix|docs|chore|test(scope): 描述`。

## 安全与知识产权

- 不提交 `.env`、密钥、数据库文件、构建产物。
- 公开仓库即公开：可专利实现先不要推。
- 保留 `LICENSE` 与开源声明，不宣称整包原创。

## 成本与商业化纪律

- 不得自行接入广告 SDK、付费入口或推广逻辑；广告位默认关闭，等明确指令。
- 不得在开发期开通云托管等付费资源，部署在 B5 按 `DEPLOY.md` 执行。
- 不得建议或执行「注销小程序账号」来止损；标准动作是停服务 + 下架（见 ROADMAP §9.4）。
- 付费方案一律按月，禁止预付年费或预充值。

## 协作与交接协议

### 分工边界（不交叉）

| 执行者 | 负责目录 |
|---|---|
| 后端执行者（AI 助手） | `backend/`、`docs/` |
| Codex | `src/frontend/`、`miniapp/` |

不互改对方目录；接口只通过 `docs/API_CONTRACT.md` 对齐。

### 交接文档（强制）

每完成一批工作，在 `docs/HANDOFF.md` **最上方追加一条**，控制在 15 行内：

```markdown
## YYYY-MM-DD 批次编号 一句话标题

改了什么：
1. ...
2. ...

关键决策：
- ...

需要你重点看（只给路径与行号）：
- `backend/app/main.py#L172-L210`（要判断的问题）

已知风险：...

验证结果：`pytest` ? passed；CI ? 绿
```

### Codex 审查规则（省额度）

1. 先读 `docs/HANDOFF.md` 顶部一条，再只打开「需要你重点看」里列出的文件与行号。
2. **只指出问题，不要改写代码**；先给问题清单，由人决定改不改。
3. 在同一会话内继续工作，不要新开会话重建上下文。
4. 只有高风险改动（数据模型、迁移、接口语义）才做深度审查；UI、文案、文档不审。
5. 禁止让 Codex `git diff` 全量自查；核查职责交给 CI 与 pytest。

### 额度使用原则

- 额度花在「写」上，不花在「看」上。
- 每次提交前本地跑通，并在交接文档里写明验证结果与命令。
- 无 CI 覆盖的结论必须写明复现步骤。

## 完成定义

- lint / typecheck / 测试通过。
- 契约文档与前端类型一致。
- 有可复现的验收步骤。
- 数据变更含可回滚迁移。
- 涉及可专利内容时，先确认知识产权门槛。
