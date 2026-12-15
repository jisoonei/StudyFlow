# AGENTS.md

本文件供参与项目的开发者和 AI 助手在改动前阅读。执行范围以本次授权和实际能力为准。

## 开工和恢复

按任务认领，所有协作者均可跨网页、服务端、小程序、素材、测试和文档完成一项工作。谁修改谁记录，谁接续谁核对。旧会话中的目录分工已废止。

1. 先看本地状态，核对远端分支头，读 [唯一共享交接簿](https://github.com/jisoonei/StudyFlow/blob/collab/ledger/docs/HANDOFF.md) 的进行中表和上次核对以来所有相关记录。首次接手读有关未闭环事项与最近验证点。不要直接在当前分支的交接副本登记。
2. 对照任务目标、工作和依赖分支的实际提交、PR 与未提交改动。查看 [项目决策](https://github.com/jisoonei/StudyFlow/blob/feature/backend/docs/README.md)、[路线图](https://github.com/jisoonei/StudyFlow/blob/feature/backend/docs/ROADMAP.md)、[接口契约](https://github.com/jisoonei/StudyFlow/blob/feature/backend/docs/API_CONTRACT.md) 对应版本。业务基线按任务选择，交接分支只承载记录。
3. 在共享簿登记编号、执行者、基线、影响范围和依赖，回读确认后再改。改动契约先更新文档。发现代码与记录不符，标明实际行为和受影响任务，核实后继续。
4. 仅审查时报告问题与证据。获准实施时可跨目录修改并验证。用户反馈先复现。已授权且范围明确的修复可直接验证，涉及设计方向或扩大范围时先确认。产品改动先给独立预览，用户验收并授权后才发布。

只读盘点可在仓库内使用下列命令，并通过 GitHub 按查到的提交读取对应文件。不要用旧的远端跟踪引用替代实时结果。

~~~sh
git --no-optional-locks status --short --branch
git ls-remote origin refs/heads/main refs/heads/feature/backend refs/heads/collab/ledger
~~~

同一授权范围内，常规修改、测试、文档维护和独立分支提交可连续完成，不重复请求确认。删除重要数据、扩大权限或超出原范围时先确认。

只读阶段不改索引、引用或交接簿。实施阶段如需更新本地引用，按目标分支获取，不例行清理其他引用。保留未提交工作。

若读取失败，禁止把本地缓存当作最新。可继续独立调查，恢复连接后补查并核对。

## 不可协商原则

1. 网页端与小程序端共用同一套 API、同一个数据库。
2. 不删除、不降级网页现有功能；接口字段只增不改。
3. `study_events` 是唯一学习时长来源；统计不得再叠加任务表。
4. 任何可专利的技术方案，在专利申请前不得推送到公开仓库或公开展示。
5. 密钥、AppSecret、数据库密码只放服务端环境变量，禁止提交到仓库。
6. 数据模型变更必须配 Alembic 迁移，禁止直接改生产表。
7. API 前缀统一为 `/api/v1`；不要另起前缀。

## 目录用途

- 网页代码在 src/frontend/，实际静态根为 frontend/public/。素材需记录版本及引用位置。
- backend/ 包含服务、迁移和测试。docs/ 维护决策与契约。miniapp/ 是 Taro 小程序工程，在含此目录的目标分支核对构建脚本。
- 不同分支进度不同。网页已上线部分以 main 和部署记录核实，服务端进度按目标分支核实。区分 Mock、真实测试服务及正式环境。

## 常用命令

网页端（在含 src/frontend/package.json 的仓库根目录执行）：

```bash
pnpm --dir src/frontend build
pnpm --dir src/frontend typecheck
```

小程序（在含 miniapp/package.json 的分支，按任务选择检查与构建目标）：

```bash
npm --prefix miniapp run typecheck
npm --prefix miniapp run build:weapp
npm --prefix miniapp run build:h5
```

后端（以 feature/backend 工程为准，确认存在 requirements-dev.txt，使用隔离环境及测试数据库）：

```bash
cd backend
pip install -r requirements-dev.txt
uvicorn app.main:app --reload
pytest
```

Alembic（从仓库根目录单独开始，仅限已确认的隔离测试库，生成迁移后先审查再升级，禁止 `create_all` 上生产）：

```bash
cd backend
python -m alembic revision --autogenerate -m "描述"
python -m alembic upgrade head
```

## 接口与数据约定

- 请求/响应使用 camelCase（后端已配置 alias）。
- 时间统一毫秒时间戳。
- 列表接口支持 `limit` / `offset`，默认按时间倒序。
- 新调用写学习事件必须带 `clientId`；重复 `clientId` 不得重复记账。旧调用继续兼容，强制校验另行评审。
- 完成任务必须同时写一条学习事件。
- 删除事件使用软删除（`deleted_at`），不要物理删除历史。

## 分支与发布

- 实现与规则修订从实际目标分支建立独立分支并提 PR。只有交接登记直接更新 collab/ledger 上的 docs/HANDOFF.md。不要将交接分支合回业务分支。
- 合入前再次刷新目标和依赖版本，检查新增差异并复测。保留未完成工作，不在共享分支 rebase、强推或覆盖他人提交。main 可能触发自动发布。
- 提交使用 feat、fix、docs、chore 或 test 加范围和说明。迁移需有恢复方案。合并、费用、正式数据处理与产品上线分别核对负责人明确授权。若合并会自动发布，执行前还需核对发布授权。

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

执行 [共享簿中的并发更新与接续流程](https://github.com/jisoonei/StudyFlow/blob/collab/ledger/docs/HANDOFF.md)。按读取时的文件 SHA 或普通快进推送更新。遇到冲突先重读，合并自己的增量并回读。按任务核对字段、单位、缓存、日期、迁移与素材依赖，即使代码没有文件冲突也要检查语义。

- 扩大范围、提交、暂停、移交、回退和发布均更新记录。写明基线到新版本、原因、行为差异、失效假设、关键路径、受影响任务、验证、回退与下一步。
- 依赖失效时标记相关任务待核对。接续者亲自记录核对版本与复测结果。未适配时保留兼容或暂停冲突部分，独立工作照常推进。
- 对照已登记的变更运行相应检查，区分未测、失败和通过。交接记录不等于已合并、已验收或已发布。

## 完成定义

- 受影响范围的检查通过，纯文档核对链接、规则一致性和差异范围。
- 契约文档与前端类型一致。
- 有可复现的验收步骤。
- 数据变更含可回滚迁移。
- 涉及可专利内容时，先确认知识产权门槛。
