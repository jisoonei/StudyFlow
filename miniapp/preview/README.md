# 萌爪伴学 · N2 版本机体验

当前版本基于 #84，含 11 页、5 个底栏入口（首页、计划、学习搭子、专注、我的）。书桌、学习提醒、倒数日和统计页面来自共享小程序源码。体验脚本临时替换身份、数据源和存储键，禁用真实凭证输入，移除云端配置，退出后清理副本。导入时自行填写小程序 AppID，无需提供微信密钥。体验数据不会上传或同步。

安装锁定依赖后，在 miniapp 目录以 Bash、Python 3、Node、Playwright 和 Chromium 运行。输出目录和压缩包必须为新路径。已有浏览器可用 CHROMIUM_PATH 指定。

```bash
set -e
out=$(mktemp -d)
TARO_APP_COMPANION_INSIGHTS=true bash preview/build.sh "$out/trial"
node --test tests/*.test.cjs preview/local.test.cjs
python preview/check.py "$out/trial"
python preview/pack.py "$out/trial" "$out/StudyFlow-Preview.zip" --insights
```

导入解压后的 StudyFlow-Preview 文件夹。使用自己的 AppID 预览，域名校验开启。所有页面标题标出体验状态。禁止提审、发布或用真实数据测试。开发者工具要求正式身份时，先核实账号权限和备案状态。试用后移除体验项目即可，勿清除其他项目的本机存储。

## 一次验收

1. 检查水獭、底栏图标、书桌和登录分流。登录页可打开账号与同步说明，所有登录均为模拟。新建待办和自由专注共用科目说明，在无科目时首次新建会提示。
2. 用初始示例发送「25分钟安排两项」，应选 15 和 10 分钟。切换建议后手动确认专注。见[学习搭子验收](../tests/coach.md)。
3. 新建任务、提醒和倒数日，专注结束后查看统计、历史和书桌，刷新不重复记账。提醒仅能在前台检查，当天错过 30 分钟以内可补提醒。
4. 首页进入统计与历史，核对 180 天模拟记录、双日均、区间切换、点柱和科目明细。起点仅保留在当前设备，按账号区分。
5. 以上不验证真实换码、账号合并、跨设备同步或微信后台推送。联网验收见[发布准备](../RELEASE.md)。
