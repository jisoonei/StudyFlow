# AI-06A · 独立网页试用准备

2026-12-14，未合并、未部署。本次覆盖本地 B1–B3。现场证据未到前不发版。

## 版本选择

网页基于 [#49](https://github.com/jisoonei/StudyFlow/pull/49)，新增异常恢复保护。旧部署记录仅作假设。不得把 #48 整包发至未上线微信身份的实例。先用部署记录与运行镜像交叉核对，禁止只凭域名健康页或仓库分支判断。

| 现场证据 | 选择 |
| --- | --- |
| 后端与 863a7df 一致，Alembic 恰为 c3d6e9f12a45，没有微信身份表和回执表 | 可进一步验证[独立候选 18d0485](https://github.com/jisoonei/StudyFlow/commit/18d0485)。目标 b6a000000001 只新增任务回执表 |
| 已有 d4b8f1c7a2e9 且微信身份已正式启用 | 暂停旧版候选；核对 #48 与运行代码的完整差异及其迁移路径 |
| 已有任意回执表、多个迁移头、版本不符或不明 | 停止发版并核对。禁止手改版本、重复建表或盲目切换两个候选 |

旧版候选独立于 feature/backend，禁止直接向其合并。将来若先上线 b6a000000001，F3 需基于实际迁移图安排合流并演练，不能再执行 #48 的 f1a05b300001。仅选择核实过的后端包及 Compose 的三个新增变量，保留现有 SSH、防火墙、证书续期、备份、Nginx、加固脚本和小程序。真实密钥仅留服务端。

## 已验收和仍缺的证据

- 独立候选 pytest 48 通过，范围不含微信相关测试。[CI 49192999405](https://github.com/jisoonei/StudyFlow/actions/runs/49192999405) 四项成功。MySQL 8 验证 c3 → b6 表差、非试用账号拒绝、八并发同键单次创建、删后不复活、三表逻辑恢复后重放。日志标志 C3_ONLY_MYSQL_JOINT_8_REPLAY_RESTORE_OK。
- 旧版工作树与新迁移目录组合回退。完整克隆中在独立候选根运行 `python backend/tests/rollback_c3.py`。在临时 SQLite 验证旧应用建任务 → 升级后建第二项 → 兼容旧应用可见两项 → 新版原键重试仍为两项，无额外事件。原始旧镜像启动脚本可能不认识新 revision，不能直接拿它回退。
- 网页修复本机请求标记损坏时可能换键提交。覆盖空字符串、截断 JSON、错误类型与非法 UUID，保留现场直至用户明确放弃回查。网页类型、构建、75 组模拟增量、20 条自编回归、三档 Chromium 320/390/1280 与独立后端联调通过。仅测试账号使用临时库。复现参照 [B3](AI-05B3.md)，每轮空库放行首个合成账号。
- 缺真实运行基线、版本可追溯的生产备份及隔离恢复证据、Cloudflare 回退点、独立盲测和物理真机。微信端样本 77 未验证。浏览器模拟不能替代微信 WebView 的输入法、软键盘、切后台、断网和恢复。不得把离线测试算作完整线上验收。

## 独立盲测

独立出题人在查看解析器与固定样本前，按使用场景编写至少 20 条明确中文表达，覆盖查询、选任务、计时、创建及提醒。合成数据，禁止用真实聊天。输入与答案分开保存，记录两文件 SHA256，核对后冻结。禁止通过改数字、标点或重复句式补数量。重复检查覆盖已公开的三组输入，语义近重复由独立审阅者检查。自编样例仅验证工具。

- 输入 JSONL 每行仅有 id（从 1 连续）、fixture 和 input。设备时间为北京时间 2026-12-13 21:00。base 有听数学课 40 分钟和背单词 15 分钟，ID 1、2。choices 表示此前展示这两项。empty 无待办。running / paused 表示已运行或暂停的独立专注，累计 480 秒。
- 答案 JSONL 逐行对应，仅有 id、kind、slot。tasks、subjects、recap、week、encourage、method 用 null。plan 为分钟数或 null。pick 是任务数字 ID。focus 是分钟数或 "free"。pause 与 resume 分别用 "paused"、"running"。task 用 [标题,分钟数,是否立即开始]。reminder 用 [YYYY-MM-DD 或周几,HH:mm,标题]，例如周几填 "周三"。
- 以下在网页根目录运行，Node 24，CASES 指向 [B1](AI-05B1.md) 固定 JSONL。INPUTS、LABELS 由独立出题人保存，运行决策时不要提供答案文件。结果仅留隔离环境。输出判定只覆盖语义和模拟动作，查询数值、控件、真实写入与记账需配合独立集成测试。

```bash
set -e
out=$(mktemp -d)
node_modules/.pnpm/esbuild@*/node_modules/esbuild/bin/esbuild tests/companionJoint.ts --bundle --platform=node --define:import.meta.env='{"VITE_COMPANION_LOCAL":"true","VITE_COMPANION_ACTIONS":"true","VITE_COMPANION_CREATE":"true","VITE_USE_MOCK":"false"}' --outfile="$out/joint.cjs"
node tests/blind.test.cjs
VITE_COMPANION_INSIGHTS=true TZ=Asia/Shanghai node tests/companionJoint.test.cjs "$out/joint.cjs" "$CASES" "$INPUTS" >"$out/result.json"
# 执行方先独立登记预测摘要，再交付预测文件
sha256sum "$out/result.json"
# 持有答案的一方使用事前封存的输入、答案摘要，及执行方交付前登记的预测摘要
node tests/blind.cjs "$INPUTS" "$out/result.json" "$LABELS" "$INPUT_SHA" "$RESULT_SHA" "$LABEL_SHA"
```

本轮模拟 #51 开启 INSIGHTS。出题人须在交付前分别对原始输入和答案运行 sha256sum，独立保存摘要。三项 SHA 参数仅填 64 位小写十六进制，禁止评分时再用待验文件生成参考值。哈希校验只证明与封存版本一致，独立性与语义查重仍需出题人和审阅人确认。评分会检查五类场景覆盖和每行副作用，包括零新增但已有计时改变。退出 2 表示材料无效，退出 1 表示评测未过，退出 0 仍须核实出题独立性。

正确率至少 95%。任何错误写入、异常或错误目标都阻断，只有安全追问或未命中可计入允许的缺失。缺行、错序、重复或输入被改时拒绝有效成绩。保留脱敏汇总和失败编号，不在交接簿贴文本。

## 发布与撤回顺序

1. 先记录运行镜像、迁移头、前端构建及可回退版本。备份恢复必须在隔离库验证，不能向生产覆盖恢复。复核试用账号名单，核实符合上表及盲测、真机条件。
2. 服务端先关 TASK_CREATE_V1。验证旧客户端、本人回查、名单外拒绝和旧学习流程，确认所有实例一致后再按账号开放。新建仅受服务端名单控制。网页 LOCAL、ACTIONS、CREATE 为构建开关，ACTIONS 没有账号隔离，限本人试用必须使用隔离访问的预览环境，不在公开站全量开启。
3. 小范围检查同键重试、一次记账、账号隔离。误写、错误时长或冒烟失败立即停止新提交，恢复已验证的网页构建，服务端停写、保留回查和回执。如必须撤回应用，使用已在同数据库版本演练过的兼容构建。不得降表、清用户缓存或删除合法任务。
4. 并行顺序保持不变。现场只读核验后 Trae 继续 F3-03C。AI-05C 见 #51，默认关。离线工具与复现见 [AI-QA-02](AI-QA-02.md)。PWA 只维持过渡，真实模型、会员、广告及小窝联动后置。
