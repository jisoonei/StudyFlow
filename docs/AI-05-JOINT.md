# B1–B3 联合验收 · 2026-12-14

**结论：保留隔离候选，暂不发布。** 网页从 #46 的 9b7add9 增量修复。后端采用 [#48 ec95d8f](https://github.com/jisoonei/StudyFlow/pull/48)，累计包含 #45、#47。勿逐个重复合并。

## 已验证

- [CI 49144761174](https://github.com/jisoonei/StudyFlow/actions/runs/49144761174) 四项成功。MySQL 8 日志出现 MYSQL_JOINT_8_REPLAY_RESTORE_OK。八并发同键一次 201、七次 200、单任务、零事件。异参 409，跨账号回查 404，删除后重试不复活。把合成账号、任务、回执三表逻辑快照恢复至独立库后，同键返回原 ID。此证据仅覆盖临时测试库。
- 隔离后端 pytest 62 通过。创建能力及 POST 均检查账号，关闭后可查本人旧回执。ECS Compose 增加三个后端变量，未写真实名单或密钥。名单仅控制服务端创建。B2 本机计时和提醒仍为构建级开关，未实现网页按账号分流。
- 网页类型检查、构建、B1 80 条预览与原额外 20 条、B2、账号隔离及计时恢复通过。联合脚本在合成夹具上核对固定 75 条的任务、提醒、启动增量，另 20 条新同义输入通过。新输入由本轮执行者编写，独立盲测仍待补。不将模拟结果合并为 80 条完整端到端通过率。
- Chromium 320/390/1280 + 临时 FastAPI/SQLite 全部通过。含故障 68、69、72、75 的请求中断、跨标签换号、服务异常、401，另测旧版、丢响应、同键重试、回收、抢占及事件未增加。77 为小程序能力缺失，网页不能代验。输入法、微信真机、离线重开、生产旧缓存与实际系统通知仍需现场验收。
- 修复末尾取消、纠正、二选一仍会直接写入的问题，改为先澄清。修复“1 小时 15分钟”仅计 15 分钟，分开的数字不自行拼接。覆盖 12 条疑义、两个普通标题及 944 种整小时与分钟空格组合。

## 复现

依照 [B1](AI-05B1.md) 获取 f6cfc60 固定样本，将路径赋给 CASES。先执行 B1、[B2](AI-05B2.md) 原测试，再在网页仓库根执行以下命令。

```bash
set -e
out=$(mktemp -d)
node_modules/.pnpm/esbuild@*/node_modules/esbuild/bin/esbuild tests/companionJoint.ts --bundle --platform=node --define:import.meta.env='{"VITE_COMPANION_LOCAL":"true","VITE_COMPANION_ACTIONS":"true","VITE_COMPANION_CREATE":"true","VITE_USE_MOCK":"false"}' --outfile="$out/joint.cjs"
TZ=Asia/Shanghai node tests/companionJoint.test.cjs "$out/joint.cjs" "$CASES"
```

浏览器见 [B3](AI-05B3.md)。用 #48 后端，仅在每轮全新的一次性 SQLite 库中将 TASK_CREATE_USER_IDS 设为 1（该轮首位合成用户），每轮重建空库后分别执行 320、390、1280。生产禁止使用示例 ID。测试会创建临时账号，不得连接线上。

## 发布条件和恢复点

交接记录中的部署基线 863a7df 与 #48 存在未发布的微信身份代码和迁移 d4b8f1c7a2e9。新回执迁移依赖该版本，镜像启动会自动 upgrade head。正式 API 健康页只能证明服务响应。先核对运行版本，若仍在旧版，按真实基线单独准备兼容发布包和迁移路径，禁止直接替换镜像或手工改 Alembic 版本号。确认生产备份可恢复、原镜像和前端回退版本后再安排试用。先验证服务端关闭时的兼容性，再仅为指定体验账号放行。失败时关闭网页新开关并回退构建，服务端停止新写，保留回执及旧任务，禁止在线降表。

### 给 Trae 的指令（待转发）

基于 collab/ledger 最新 AI-05-JOINT，参照 #48 和网页 test/ai-05-joint。先在有授权的现场只读核对 ECS 实际后端提交或镜像摘要、当前 Alembic revision、最近备份及隔离恢复验证结果、Cloudflare Pages 正式构建提交和可回退版本。核对是否已包含微信身份迁移。若有隔离真机环境，补测中文输入法、切后台重开、重复提交、登录切换与本机提醒，核对只生成一条任务且不提前记账。仅回传脱敏版本号、时间和通过/失败/未测，登记交接簿。禁止发送密钥、密码、账号、IP、环境文件、业务数据。不得部署、合并、迁移、重启、开通付费服务或碰小程序分支。sudo 由用户本人输入。
