# 小程序学习搭子只读验收

基线为 #64。安排、替换和时间窗口参考网页 #51 的 coach.ts，使用小程序已有的北京时间统计工具和当前会话的任务、集合、学习事件、科目接口。未引入新的服务、数据库表或模型。建议按时长顺序选取，不拆任务，不保证全局最优。换项仅限本账号当前建议，15 分钟内合计至多 6 轮。点击准备专注会重新核对待办，仍需手动开始。

常规构建默认关闭。仅显式开启的测试构建提供新能力。关闭开关重新构建即可恢复 H 版行为。不要将本机体验构建提交微信审核。

## 复现

从 miniapp 目录执行。准备当前项目依赖和 Chromium，设置 CHROMIUM_PATH。联合脚本要求 WEB_DIST 指向隔离的网页版构建目录，使用临时 SQLite。仅限本机回环地址。

```bash
set -eu
TZ=Asia/Shanghai node --test tests/*.test.cjs preview/local.test.cjs
TZ=America/Los_Angeles node --test tests/coach.test.cjs
export TARO_APP_COMPANION_INSIGHTS=true
TARO_APP_API_BASE=http://127.0.0.1:18772 npm run build:h5
STUDYFLOW_TEST_COACH=1 bash tests/run-joint.sh 320 390
out=$(mktemp -d)
bash preview/build.sh "$out/build"
python preview/check.py "$out/build"
python preview/pack.py "$out/build" "$out/StudyFlow-Mobile-J.zip" --insights
```

在初始示例数据下发送“25分钟安排两项”，检查 15 + 10 分钟。新对话发送“我有15分钟”，点“换一个”应改荐 10 分钟项。今日复盘和近七天变化仅计算已保存的事件，比较记录不足时不推断增减。切换账号后无法续接前一账号的建议。对话框中的文本由本地规则解析，未接入通用问答。
