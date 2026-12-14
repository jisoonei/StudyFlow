# AI-05C · 本地学习安排与复盘

2026-12-14，基于 [#50](https://github.com/jisoonei/StudyFlow/pull/50) 的独立网页增量。默认关闭。仅隔离构建同时设置 `VITE_COMPANION_LOCAL=true` 和 `VITE_COMPANION_INSIGHTS=true`。不需要新后端、模型密钥或数据库变更。此开关对整个构建生效，不提供账号灰度。B2 动作、B3 新建仍受各自开关约束，建议本身没有写权限。原任务卡的开始按钮仍需用户点击并核验状态。

## 体验路径

用隔离账号准备听数学课 40 分钟、背单词 15 分钟两项待办。

| 输入 | 应看到的结果 |
| --- | --- |
| 我有45分钟，帮我安排一项 | 主选听数学课，余 5 分钟。背单词是备选 |
| 换一个 | 重读待办，仅推荐背单词。上下文只存于本页，同账号限 15 分钟、6 轮 |
| 60分钟安排两项 | 按顺序合计 55 分钟，余 5 分钟 |
| 安排45分钟，优先背单词 | 背单词在前。名称需完整，同名时先核对 |
| 我累了，帮我安排45分钟 | 短项在前。无可用时长时不拆单，不自动启动 |
| 看看今日进度 | 按北京时间显示已记录时长、今天完成数及当前待办数，本机计时另列 |
| 近七天变化 / 近七天科目分布 | 分别查询，缺少可比历史时不报增减，未绑定和科目不可用分列 |
| 学不动了，给我鼓励 | 使用本地文案，这一请求不读取学习数据 |

规则匹配支持明确的单项偏好和 1 至 5 项顺序安排。多项按剩余时间依次选取，不承诺全局最优。按账号由现有接口过滤，页面在展示前核对会话。只汇总有效事件，使用 timestamp 归日，不叠加任务 actualMinutes。近七天含今日及前六日，对照窗口截止至七天前同一时刻。依赖 /sessions 返回完整可见历史，至少有一条事件不晚于对照窗口起点才比较。若接口改为分页或截断，需先补全历史。任务读取另标时间，跨接口没有事务快照。

## 复现与验收范围

先按[联合测试](AI-05-JOINT.md)复现节生成 joint.cjs 并设置 CASES。在同一终端运行以下命令。

```bash
set -e
for zone in Asia/Shanghai America/Los_Angeles; do
  TZ="$zone" node tests/companionCoach.test.cjs "$out/joint.cjs"
done
for flag in false true; do
  TZ=Asia/Shanghai VITE_COMPANION_INSIGHTS="$flag" node tests/companionJoint.test.cjs "$out/joint.cjs" "$CASES" > "$out/$flag.txt"
done
cmp "$out/false.txt" "$out/true.txt"
```

- 合成事件验算今日 55、近七天 75。修改事件后为 50、70。运行中 8 分钟未叠加。覆盖北京零点、过期、拒绝换项、缺失时长、无记录与读取失败。
- 开关两态的 75 条固定增量和 20 条自编回归结果相同。模拟脚本另列 5 条 external。按 [B3](AI-05B3.md) 在构建及执行 Python 时均导出 VITE_COMPANION_INSIGHTS=true。本轮使用 [18d0485](https://github.com/jisoonei/StudyFlow/commit/18d0485) 临时 FastAPI、SQLite 和三个合成账号，Chromium 320、390、1280 覆盖推荐、换项、多项、复盘、分布、鼓励和原故障场景 68、69、72、75。77 仍需微信端。
- 不计独立盲测或物理真机。发布仍受 [AI-06A](AI-06A.md) 现场基线、备份恢复、前端回退点与独立验收约束。撤销本增量可关闭 INSIGHTS 后重新构建，或恢复此前核验过的网页产物。无需改数据库。
