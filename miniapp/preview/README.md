# F3-04D · 本机体验包

基线 #56 9e0068f，依次包含 #53 至 #56 的候选工作。仅在仓库内创建临时副本，退出时移除。体验数据、计时快照及关联任务使用独立键。仅本地示例身份，不加载正式登录、绑定或网络客户端。生产构建仍走原配置。

安装锁定依赖后，在 miniapp 目录以 Bash、Python 3、Node、Playwright 和 Chromium 运行。输出目录和压缩包必须为新路径。已有浏览器可用 CHROMIUM_PATH 指定。

```bash
set -e
out=$(mktemp -d)
bash preview/build.sh "$out/trial"
node --test tests/*.test.cjs preview/local.test.cjs
python preview/check.py "$out/trial"
python preview/pack.py "$out/trial" "$out/StudyFlow-Preview.zip"
```

导入解压后的 StudyFlow-Preview 文件夹。游客配置只面向开发者工具，域名校验开启。所有页面标题标出体验状态。禁止提审、发布或用真实数据测试。开发者工具要求正式身份时，先核实账号权限和备案状态。试用后移除体验项目即可，勿清除其他项目的本机存储。

本轮通过类型检查、微信与 H5 构建、包静态检查和 320/390 宽度的 H5 交互。新建任务后关联专注，模拟快进 7 分钟，今日合计 27 分钟，刷新及历史回读一致。测试覆盖存储失败后重试、重复完成、独立事件去重、目标、科目和集合变更。H5 入口有体积提示。模拟数据只验证交互，不代表后端校验、微信登录、开发者工具或真机通过。

撤回体验分支即可回退。即使本包能预览，正式包仍须通过 F3-04C 全部检查。
