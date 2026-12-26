# 小程序发布准备 · MINI-REL-01

当前版本使用香港 ECS 的 HTTPS API。以下步骤仅生成本地候选包，不上传、不提审。不要在仓库写入微信密钥。

## 正式域名直连

在 miniapp 目录执行。通过环境变量 SF_WECHAT_APPID 传入实际小程序 AppID。先核实微信后台 request 合法域名已配置为 https://api.linnai.online 。

```bash
set -e
unset TARO_APP_CLOUD_ENV TARO_APP_CLOUD_SERVICE
export TARO_APP_TRANSPORT=direct TARO_APP_API_BASE=https://api.linnai.online
export TARO_APP_COMPANION_INSIGHTS=true
out=$(mktemp -d)
node tests/release.cjs "$out/weapp"
node tests/check-package.cjs --release "$out/weapp"
```

正式包需启用域名校验。检查覆盖 9 页、5 栏，首页已内含书桌，学习搭子是第四个入口。游客包仅供开发工具验证。

| 用途 | 构建入口 | 数据与限制 |
| --- | --- | --- |
| 本机体验 | preview/build.sh | 独立示例数据，禁止上传 |
| 开发直连 | npm run build:weapp 或 build:h5 | 默认本机 FastAPI，保留旧 /api 兼容前缀 |
| 微信云托管候选 | node tests/release.cjs | 仅微信端，固定 /api/v1，显式配置，人工复核 |

## 隔离回归

在 miniapp 安装锁定依赖，准备后端开发依赖、Playwright 与 Chromium。联调所用 WEB_DIST 需单独从网页版本构建，使用 VITE_USE_MOCK=false、VITE_API_BASE=http://127.0.0.1:18772。联调脚本只使用临时 SQLite 和回环服务，不指向现有数据库。

```bash
set -e
npm run typecheck
node_modules/.bin/tsc -p tests/tsconfig.probe.json
TZ=Asia/Shanghai node --test tests/*.test.cjs preview/local.test.cjs
TZ=America/Los_Angeles node --test tests/coach.test.cjs
python tests/transport.py
python tests/transport.py --container
TARO_APP_API_BASE=http://127.0.0.1:18772 TARO_APP_COMPANION_INSIGHTS=true npm run build:h5
STUDYFLOW_TEST_COACH=1 bash tests/run-joint.sh 320 390
bash tests/run-joint.sh 320 390
```

两种传输均调用 src/api/client.ts。云模式只模拟 wx.cloud 边界。客户端初始化一次，使用业务 Bearer，不信任来自客户端的微信身份。超时不自动重发，不降级为直连。未知写入先回读，专注重试沿用同一 clientId。验证范围含换号丢弃旧 401、绑定、重复完成和响应丢失。

## 备用云托管构建（仅限已配置环境）

通过本机环境设置 SF_WECHAT_APPID、TARO_APP_CLOUD_ENV、TARO_APP_CLOUD_SERVICE。三项为公开配置，不得放 AppSecret、密钥或个人令牌。不要设置 TARO_APP_API_BASE。学习搭子只读建议由 TARO_APP_COMPANION_INSIGHTS=true 显式开启，默认关闭。使用 Bash、Node 与 npm，输出目录必须不存在。

```bash
set -e
unset TARO_APP_API_BASE
export TARO_APP_TRANSPORT=container
out=$(mktemp -d)
node tests/release.cjs "$out/weapp"
node tests/check-package.cjs --release "$out/weapp"
```

构建在临时目录中开启域名校验，校验通过后才复制产物。静态检查核对 9 页、5 栏、配置标识、云调用、项目 2 MiB 目标、体验数据键、本机地址及可疑文件。零阻断仅表示结构通过，模拟标识也能通过格式检查。不要将测试目录用于提审。

## 放行与回退

1. 在微信后台独立比对 AppID、环境、服务、备案、计费和权限，核实服务确实连接同一套授权 API 与数据源。未配置时停止。
2. 先用隔离环境和合成账号验证真实换码、已有账号绑定、401、换号、断网重试、退出后台恢复、跨端记录一致。核验生产镜像版本、迁移和隔离恢复证据后再考虑发布。
3. 失败则停止提审、保留网站，丢弃候选目录即可。勿将游客包或直连开发包作为正式回退包，勿清除用户数据。
