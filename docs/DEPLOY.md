# StudyFlow 部署与回滚

- 版本：v1.2
- 日期：2026-12-10
- 适用批次：B5 云托管正式部署暂缓；当前路线为「本地联调 → 阿里云 ECS 香港后端 → 小程序适配 → 国内正式部署」
- 变更：Beta 后端已部署到阿里云 ECS 免费试用（个人版）香港地域，Docker Compose 运行 FastAPI + MySQL 8；Beta 域名统一为 `api.linnai.online`（详见 §9）

---

## 1. 环境矩阵

| 环境 | 前端 | 后端 | 数据库 | 用途 |
|---|---|---|---|---|
| local | Vite dev server（`VITE_USE_MOCK=false`） | 本机 uvicorn 8000 | SQLite（隔离文件）或 compose MySQL | 日常开发与真实联调 |
| beta | Cloudflare Pages（`VITE_USE_MOCK=false` 指向云端后端） | 阿里云 ECS 香港，Docker Compose（FastAPI），`https://api.linnai.online` | 同机 Docker MySQL 8（数据卷持久化） | 云端后端，供正式站切换使用 |
| prod | Cloudflare 正式域名（studyflow.linnai.online，`VITE_USE_MOCK=false`） | 阿里云 ECS 香港，`https://api.linnai.online` | 同机 Docker MySQL 8（数据卷持久化） | 正式用户（2026-12-10 已切换） |

## 2. 环境变量清单

后端（阿里云 ECS / Docker Compose / 云托管控制台）：

| 变量 | 说明 | 示例 |
|---|---|---|
| `DATABASE_URL` | 数据库连接串 | `mysql+pymysql://user:pass@host:3306/studyflow?charset=utf8mb4` |
| `CORS_ORIGINS` | 网页域名白名单（逗号分隔） | `https://studyflow.linnai.online` |
| `STUDYFLOW_SECRET` | JWT 签名密钥（必须随机 ≥32 字节） | `openssl rand -hex 32` 生成 |
| `PORT` | 监听端口；平台注入优先 | 本地/容器默认 `8000` |
| `WECHAT_APPID` | 小程序 AppID（F3-01 微信登录；callContainer 场景可不需要） | `wx...` |
| `WECHAT_SECRET` | 小程序 AppSecret（仅 code2Session 用；禁止提交仓库） | 控制台获取 |
| `WECHAT_CONTAINER_TRUSTED` | 是否信任云托管注入的 `X-WX-OPENID` 头；**默认 false**，仅接入云托管后开启 | `true` / 留空 |

前端（Cloudflare Pages 构建变量）：

| 变量 | 说明 |
|---|---|
| `VITE_USE_MOCK` | `true`=Mock（现状）；`false`=真实 API |
| `VITE_API_BASE` | 后端地址，如 `https://<beta 后端域名>` |

本地开发：`cp backend/.env.example backend/.env` 后按需填（`.env` 不入库）。
容器编排：`cp .env.example .env`（仓库根，已忽略），填 `STUDYFLOW_SECRET` 与数据库口令。

## 3. 后端本地运行与验证

```bash
cd backend
pip install -r requirements-dev.txt
python -m alembic upgrade head      # 建表（唯一建表路径，已移除 create_all）
uvicorn app.main:app --reload       # http://127.0.0.1:8000/docs
pytest                              # 全量基线用例
curl http://127.0.0.1:8000/api/v1/health
```

## 4. 容器构建与发布

### 4.1 平台无关基线（本地 / 自托管 / 任意容器平台）

```bash
cp .env.example .env      # 填 STUDYFLOW_SECRET 与数据库口令
docker compose up -d --build
curl http://127.0.0.1:8000/api/v1/health   # {"status":"ok"}
```

- 镜像：`backend/Dockerfile`（python:3.12-slim，非 root 运行，内置 `HEALTHCHECK`）。
- 启动：`python -m alembic upgrade head && uvicorn ... --port ${PORT:-8000}`，迁移随容器启动、幂等。
- 数据库：compose 内 `mysql:8.0`（utf8mb4），带 `mysqladmin ping` 健康检查；数据卷 `mysql-data` 持久化。
- 前端为静态站点，不在编排内；把其部署域名写入 `CORS_ORIGINS`。
- Beta 在阿里云 ECS 香港使用同一 compose 基线：安全组只开 80/443，MySQL 不暴露公网，Nginx 反代 + HTTPS。

### 4.2 微信云托管（正式阶段暂缓）

1. 构建：`docker build -t studyflow-backend ./backend`（Dockerfile 已含 `alembic upgrade head` 前置步骤）。
2. 发布：微信云托管控制台 → 服务 → 创建/更新，选择镜像（或绑定代码仓自动构建）。
3. 配置环境变量（§2）→ 健康检查路径填 `/api/v1/health`。
4. 实例规格：起步最小规格；云托管按需缩容。
5. 首次部署后验证：公网 `GET /api/v1/health` 返回 `{"status":"ok"}`。



## 5. 数据库（云托管 MySQL）

- 建库与账号由云托管控制台完成；`DATABASE_URL` 写入连接串。
- 迁移：随容器启动自动执行；大版本变更先在 staging 验证 `upgrade` + `downgrade`。
- 备份：开启云托管自动备份；每月手动恢复演练一次（导出 SQL → 新建临时库导入 → 抽查行数）。
- SQLite 本地数据不迁入生产，仅在用户确认后走 B2 的导入脚本。

## 6. 回滚

| 对象 | 方式 |
|---|---|
| 后端版本 | 云托管控制台切回上一版本镜像（保留最近 3 个版本）；一次操作完成 |
| 数据库结构 | `python -m alembic downgrade -1`（迁移必须可反向） |
| 前端 | Cloudflare Pages → Deployments → Rollback（或回退 `main` 提交自动重构建） |
| 紧急止损 | 云托管服务暂停/缩容到 0（网页自动回落为静态可浏览状态） |

## 7. 发布清单（引用 ROADMAP §10.2）

1. CI 全绿（后端 pytest + 前端 typecheck/build）。
2. 迁移已在 staging 执行并验证回滚。
3. 环境变量与密钥已配置且未入库。
4. 健康检查通过。
5. 双端一致性矩阵通过。
6. 回滚方式确认（§6）。

## 8. 免费额度、成本控制与止损

### 8.1 额度与决策点

- 云托管新用户 3 个月免费额度（CPU/内存/MySQL），**从首次创建环境起算**，到期按量计费。
- **开发期不得提前开通云托管环境**，避免免费额度在纯开发阶段耗尽；在 B5 才开通。
- 控制手段：最小实例、日志保留期 7 天、图片 CDN 化、用量告警。
- 决策点：到期前 2 周复盘用量，三选一——续费云托管 / 迁学生机 / 停服下架。

### 8.2 低成本备选：腾讯云学生机

| 项 | 说明 |
|---|---|
| 购买 | 腾讯云「云+校园」学生认证后约 10 元/月、120 元/年（2核2G 轻量应用服务器） |
| 部署 | 装 Docker → 跑 `backend` 镜像（Dockerfile 已含迁移）→ 反向代理 + HTTPS |
| 域名 | 使用自有域名必须完成**域名 ICP 备案**（与小程序备案是两件事）；不使用自有域名则可先用 IP + 端口做内测 |
| 迁移成本 | 仅改 `DATABASE_URL` 一处 + 数据导出导入（见 §5 备份流程） |
| 缺点 | 需自行运维：HTTPS 证书续期、数据库备份、系统升级 |

**硬性规则**：必须先**按月**购买验证，禁止首次即预付年费；确认留存后再考虑年付。

### 8.3 止损：停服而非注销

| 做法 | 后果 | 结论 |
|---|---|---|
| 停用云托管服务 / 不续费学生机 | 服务不可访问，数据保留，可恢复 | ✅ 首选 |
| 小程序后台下架 / 暂停服务 | 账号与备案保留，可重新上架 | ✅ 可用 |
| 注销小程序账号 | 自动注销备案且不可逆，名称释放；重启需重新注册 + 重新备案 | ❌ 禁止作为止损手段 |

无人使用时标准动作：**停服务器 + 下架，保留账号与备案**，不作为注销处理。

### 8.4 广告收益参考

- 开通条件：累计 UV > 500，无违规；个人主体可申请。
- 收益量级：工具类小程序月收入通常十几到几十元，不足以覆盖服务器成本。
- 处置：默认关闭；仅作部分回本手段，不作为运营目标。详见 ROADMAP §9.2。

## 9. 阿里云 ECS 香港 Beta 方案（2026-12-10 已部署内测）

> 结论：云端后端使用阿里云 **云服务器 ECS 免费试用（个人版）**，香港地域，Docker Compose 运行 FastAPI + MySQL 8；`api.linnai.online` 统一指向该实例，不再另建 Beta 环境。微信云托管（ADR-001）在试用期结束前再评估，本阶段不启用。

### 9.1 试用产品选型

| 试用产品 | 额度/期限 | 规格 | 地域 | 结论 |
|---|---|---|---|---|
| 云服务器 ECS 免费试用（个人版） | 300 元额度，3 个月内有效 | 8 个规格可选，最高 4vCPU/8GiB | 7 个地域，支持香港 | ✅ 选用：2vCPU/4GiB 起步，香港免备案 |
| 轻量应用服务器 2vCPU 1GiB | 额度 1 个月内有效 | 2vCPU/1GiB | 内地及海外，但不含香港/新加坡/东京 | ❌ 不选：1GiB 跑 MySQL 8 + FastAPI 余量不足，期限短 |

- 试用 ECS **不支持 ICP 备案**，因此选香港地域，避免备案阻塞；若改用内地节点，必须先完成域名备案。
- 300 元额度不等于永久免费；规格越高消耗越快，先按 2vCPU/4GiB 起步并开启余额告警。

### 9.2 云端目标架构

```
Cloudflare Pages（网页静态）
        │ HTTPS + CORS
        ▼
阿里云 ECS 香港（Docker Compose）
   ├─ Nginx（80/443，TLS）
   ├─ backend（FastAPI，8000，仅内网）
   └─ mysql:8（3306 不暴露公网，数据卷持久化）
```

- 安全组只开 22（限定来源）/80/443；不暴露 3306。
- Nginx 反代 `/api` 到 FastAPI；HTTPS 证书使用 Let's Encrypt 并自动续期。
- 前端仍在 Cloudflare Pages，`VITE_USE_MOCK=false`、`VITE_API_BASE=https://api.linnai.online`；`CORS_ORIGINS` 填 Pages 域名。
- 迁移随容器启动执行 `alembic upgrade head`；每日 `mysqldump` 备份并保留 7 天，上线前做一次恢复演练。
- 环境变量只放服务端：`DATABASE_URL`、`STUDYFLOW_SECRET`（≥32 字节随机）、`CORS_ORIGINS`、`PORT`。

### 9.3 风险与约束

1. 试用 ECS 不支持备案；选香港免备案，但若切内地节点需先备案。
2. 单机无高可用；试用不承诺 SLA，到期前需决定续费、迁移或停服。
3. 公网安全：强密码、限制 SSH 来源、及时更新系统、MySQL 不暴露公网。
4. 国内访问香港延迟可接受但不稳定，必要时再评估内地节点。
5. 前端切到真实 API 需单独授权；未授权前正式站保持 Mock。
6. 试用到期前 2 周复盘：续费、迁移或停服，禁止预付长期费用。

### 9.4 启用前置条件（需用户授权）

- 实名认证并领取阿里云 ECS 免费试用（个人版），确认香港地域与 2C4G 规格。
- 准备 `api.<域名>` DNS 与 HTTPS 证书；确认 `CORS_ORIGINS`。
- 创建 ECS、安全组、Docker/Compose、数据卷与备份策略。
- 首次部署后验证：`alembic upgrade head`、健康检查、pytest、双账号隔离冒烟。
- 注册/开通/付费资源均需明确授权；本轮**未执行**。

### 9.5 Beta 实际部署记录（2026-12-10 已上线内测）

实例：阿里云 ECS 香港，Ubuntu 22.04.5，2 vCPU / 3.6 GiB 可用内存 / 40 GiB 系统盘，公网 `47.83.154.10`，登录用户 `studyflow`（sudo 需密码）。试用额度 960 小时。

编排文件在 [deploy/ecs](../../deploy/ecs)：

| 文件 | 用途 |
|---|---|
| `docker-compose.ecs.yml` | `db`(mysql:8.0) / `backend`(FastAPI) / `nginx`，仅 nginx 映射 80/443 |
| `nginx/conf.d/default.conf` | HTTP 反代 `/api` 到 backend |
| `nginx/ssl.conf.template` | HTTPS 模板，证书签发后由 `certbot-init.sh` 启用 |
| `init-env.sh` | 服务器本地生成 `MYSQL_*` 与 `STUDYFLOW_SECRET`（64 hex = 32 字节），`.env` 权限 600 |
| `install-docker.sh` | 安装 Docker Engine + Compose v2 |
| `bootstrap.sh` | 一键：生成 env → 构建 → 启动 → 等健康检查 |
| `verify.sh` | 迁移版本、表结构、本机/公网健康检查、端口暴露 |
| `smoke.py` | 真实 HTTP 冒烟：注册/登录/写事件/幂等/统计隔离/401 |
| `backup-db.sh` / `restore-drill.sh` | mysqldump 备份与恢复演练 |
| `certbot-init.sh` | Let's Encrypt 签发并启用 HTTPS |

首次部署命令（在 ECS `~/studyflow`）：

```bash
bash deploy/ecs/init-env.sh
docker compose --env-file .env -f deploy/ecs/docker-compose.ecs.yml up -d --build
bash deploy/ecs/verify.sh 47.83.154.10
python3 deploy/ecs/smoke.py http://47.83.154.10
```

> 注意：编排在子目录，必须显式 `--env-file .env`，否则 compose 会到 `deploy/ecs/` 找 `.env` 并报缺少密钥。

已验证结果：

- 三个容器均 `healthy`；宿主机仅监听 22/80/443，`3306` 与 `8000` 未暴露公网。
- Alembic 版本 `c3d6e9f12a45 (head)`，10 张业务表齐全。
- `GET /api/v1/health` 本机与公网均返回 `{"status":"ok"}`。
- 冒烟 16 项全部通过（含注册规则拒绝、clientId 幂等、双账号统计隔离、B 读不到 A 的事件、无 token/伪造 token 401）。
- HTTPS 已启用：`https://api.linnai.online/api/v1/health` 返回 200，HTTP 301 跳转，证书 Let's Encrypt（2027-03-10 到期），`Strict-Transport-Security` 已下发。
- 续期：`certbot renew --dry-run` 模拟续签成功；cron `25 4 * * *` 每日检查。
- CORS 收敛为 `https://studyflow.linnai.online` 与 `https://api.linnai.online`；测试用的 localhost/IP 来源已移除。
- 备份 `studyflow-20261210-175433.sql.gz` 生成成功（4.0K），恢复演练 4 张表行数与源库一致；cron 每日 03:15 执行，保留 7 天。

已知偏差：

- F2-06 注册规则已合入 `feature/backend`（`7bea321`），现按「用户名 1–10 码点、密码 8–16 码点且含字母与数字」校验；`smoke.py --check-registration` 对应断言已通过。
- ECS 已现场确认 SSH 公钥登录和 VNC 可用，root、密码、键盘交互、Hostbased、Kerberos、GSSAPI 和空密码认证关闭。本次仅执行只读验收。仅使用本分支新版 [harden.sh](../deploy/ecs/harden.sh)，旧版无参数脚本会重置防火墙并升级系统，禁止混用。

#### ECS-SEC-01 操作与恢复

**本次只运行 check，不运行 apply、confirm 或 rollback。** 现场 authenticationmethods=any，结合已关闭的认证方式判断，无需为改成 publickey 而重复写入。保持 UFW、云安全组、Docker、证书、cron、系统更新策略原状。UFW 状态不能单独证明 Docker 映射端口的公网可达范围。对照阿里云安全组核查 SSH 来源、80/443、数据库及后端端口，异常先停。自动安全更新和防火墙整改单独安排。

**Windows 联合验收（推荐，替代下面的手工比对步骤）**。在日常执行备份的 Windows 电脑、StudyFlow 仓库目录打开 PowerShell。使用已核对主机指纹的账号和默认路径。脚本会临时上传一份校验过的 harden.sh，使用独立临时目录中的本地文件和服务器上的随机文件名，退出时尝试清理远端临时文件。仅运行 check，不修改配置，不启动或清理计划任务，不拉取数据库。首次连接提示主机指纹异常时停止。

```powershell
& {
  $ErrorActionPreference = 'Stop'
  git fetch origin fix/ecs-hardening
  if ($LASTEXITCODE) { throw 'fetch failed' }
  $d = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([guid]::NewGuid().ToString()))
  git archive --format=tar -o "$d/check.tar" FETCH_HEAD deploy/ecs/harden.sh deploy/ecs/verify-offsite.ps1
  if ($LASTEXITCODE) { throw 'archive failed' }
  tar -xf "$d/check.tar" -C "$d"
  if ($LASTEXITCODE) { throw 'extract failed' }
  & "$d/deploy/ecs/verify-offsite.ps1"
}
```

只在远端 sudo 提示符输入密码。脚本可传 -KeyPath 和 -BackupDir 指向实际位置。ECS CHECK PASS 表示服务预检通过，TASK PASS 表示根目录计划任务就绪、最近 36 小时运行且结果为 0，OFFSITE SHA256 PASS 表示第二次非特权 SSH 读取的最新 gzip 完整且与本机同名文件逐字节摘要一致。若任务不在根目录，先按实际路径核对。只反馈这三项或脱敏后的失败原因。原始输出包含地址和摘要，请勿转发。缺文件时先核对是否尚未到下次拉取时间。若本地脚本执行策略限制运行，使用下方手动步骤，不修改系统策略。

**准备**。保留原会话，不重启、不改 SSH 配置、不发布。下列 PowerShell 在已有 StudyFlow 仓库内执行，使用已核验主机指纹的电脑。命令只提取脚本，不切换分支。若 SSH 端口已调整，给 ssh、scp、sftp 分别补上 -p、-P、-P。

```powershell
git fetch origin fix/ecs-hardening
if ($LASTEXITCODE) { throw "fetch failed" }
$dst = "studyflow@47.83.154.10"
$key = "$HOME\.ssh\studyflow_ecs"
$opt = @("-i",$key,"-o","IdentitiesOnly=yes","-o","ControlPath=none","-o","PreferredAuthentications=publickey","-o","StrictHostKeyChecking=yes")
$tmp = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ([guid]::NewGuid().ToString()))
git archive --format=tar -o "$tmp/ssh.tar" FETCH_HEAD deploy/ecs/harden.sh
if ($LASTEXITCODE) { throw "archive failed" }
tar -xf "$tmp/ssh.tar" -C "$tmp"
$script = "$tmp/deploy/ecs/harden.sh"
if ((Get-FileHash $script).Hash -ne "32e1dd847e688321e7c9d8855ed926e64b0ad3e039359945e72054219bd03909") { throw "unexpected version" }
scp @opt $script "${dst}:ecs-sec-01-check-v2.sh"
if ($LASTEXITCODE) { throw "upload failed" }
ssh @opt $dst
```

**会话 A**。密码只输入到服务器 sudo 提示符。将脚本复制到 root 专用目录，再比对摘要。已有同名文件先核实。每段成功才继续。

```bash
sudo install -m 700 -o root -g root ~/ecs-sec-01-check-v2.sh /root/ecs-sec-01-check-v2.sh &&
echo '32e1dd847e688321e7c9d8855ed926e64b0ad3e039359945e72054219bd03909  /root/ecs-sec-01-check-v2.sh' | sudo sha256sum -c - &&
sudo bash /root/ecs-sec-01-check-v2.sh check "$SSH_CONNECTION"
```

**服务验收**。核对 global、studyflow、root 的输出与上述现场记录一致。检查实际监听、服务参数、Allow/Deny、端口映射。sshd -T/-C 只解析磁盘配置及当前来源，不能证明所有来源、运行进程或 VNC 状态。系统命令禁用分页。db 和 backend 必须 running 且 healthy。nginx 必须 running，如提供健康状态也必须 healthy。无 Health 字段显示 running absent，仍须本机 HTTPS 返回 ok。脚本核对 cron、03:15 备份、04:25 续签、最近 36 小时最新备份及 gzip 完整性。记下文件名与 SHA-256。末尾须出现 Read-only checks passed。若失败，保留输出排查，不改服务。

**Windows 异地备份与公网验收**。在执行每日任务的 Windows 电脑上另开 PowerShell。以下命令仅查询公网接口、任务与已有文件，不运行带清理功能的拉取脚本。输入上一步备份的文件名和摘要，不输入密码或文件内容。

```powershell
& {
  $ErrorActionPreference = "Stop"
  $r = Invoke-RestMethod https://api.linnai.online/api/v1/health -TimeoutSec 15 -MaximumRedirection 0
  if ($r.status -ne "ok") { throw "Public health failed" }
  "Public HTTPS OK"
  $task = Get-ScheduledTask -TaskName StudyFlow-DailyBackup
  $info = $task | Get-ScheduledTaskInfo
  $info | Format-List LastRunTime,LastTaskResult,NextRunTime
  if ($task.State -ne "Ready" -or $info.LastTaskResult -ne 0 -or $info.LastRunTime -lt (Get-Date).AddHours(-36)) { throw "Check task state and last run" }
  $name = Read-Host "ECS backup filename only"
  if ($name -notmatch '^studyflow-[0-9]{8}-[0-9]{6}\.sql\.gz$') { throw "Invalid name" }
  $expected = (Read-Host "ECS SHA256").Trim()
  if ($expected -notmatch '^[0-9a-f]{64}$') { throw "Invalid digest" }
  $file = Join-Path 'C:\projects_code\backups\studyflow' $name
  if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $expected) { throw "Hash mismatch" }
  "Offsite SHA256 OK $name"
}
```

若 ECS 最新文件在上次计划任务之后生成，等下一次 10:30 拉取或开机补跑后再比对。缺文件、非零结果或摘要不一致均不能签收。检查只证明副本一致，不替代恢复演练。不要分享数据库文件、密钥或口令。

**安全组**。阿里云 ECS 香港实例 → 安全组 → 逐一查看所有关联组及网卡的入方向规则，核对优先级、允许/拒绝、协议、端口范围、来源及 IPv6（如有）。80/443 为公开 Web 入口，22 核对管理员及异地拉取机器来源。若 SSH 对全网开放，记录风险并单独评审，未经确认不收窄。排查覆盖 3306、8000、其他管理端口的宽范围及全协议规则。核对出方向不妨碍 DNS、HTTPS 和续期。记录实际规则与例外，不以 UFW、单个端口探测或 HTTPS 成功代替安全组核验。

**恢复边界**。本次没有 SSH 事务，不需要回滚。旧版 0555ff2 仅用于对照。若以后另行批准配置变更，先复核救援入口、独立公钥连接、依赖账号和 MFA，再单独制定执行步骤。已有未确认事务从创建定时器起约 10 分钟自动撤销，定时器不跨重启。只有确认存在本脚本创建的事务，才可从原会话或控制台用对应版本执行 `sudo bash /root/ecs-sec-01-check-v2.sh rollback`。只移除与保存策略一致的新增文件。遇外部修改或重载失败，保留会话，核查 `/var/lib/studyflow-ssh/<事务号>/` 快照及 `journalctl --no-pager -u ssh.service`，禁止直接覆盖配置。

离线回归使用非 root 账号运行 `bash deploy/ecs/test-harden.sh`，需要 OpenSSH Server、gzip、Go 1.18+。真实 OpenSSH 与 Go 严格模板解析，模拟 Docker、systemd、网络和任务，不连接 ECS。

### 9.5.1 真实前后端联合验收（2026-12-10）

前端以 `VITE_USE_MOCK=false` 构建静态包，`vite preview` 于 `localhost:4173` 运行，浏览器直连 ECS 真实后端（先 HTTP，后 HTTPS）：

| 用例 | 结果 | 证据 |
|---|---|---|
| 注册新账号并进入应用 | 通过 | `POST /api/auth/register` 201；资料 `PUT /api/profile` 200 |
| 专注 1 分钟并记入历史 | 通过 | 提示「已记录 1 分钟专注」，历史显示「共 1 条 · 1 分钟」 |
| 刷新后记录仍在 | 通过 | F5 后历史仍为 1 条 |
| 第二个账号看不到旧账号数据 | 通过 | 新账号历史显示「共 0 条 · 0 分钟」 |
| HTTPS 端到端（注册 + 写记录） | 通过 | `POST /api/sessions` 201，无 CORS/混合内容错误 |
| 后端 pytest | 42 passed | 容器内 `python -m pytest` |
| 云端 API 冒烟 | 16/16 | `smoke.py --check-registration` |

### 9.6 域名与 HTTPS（2026-12-10 已完成）

域名统一为 `api.linnai.online`（`linnai.online` 托管在 Cloudflare）。

1. Cloudflare DNS 已加 `A api → 47.83.154.10`，代理状态**仅 DNS（灰云）**；Let's Encrypt HTTP-01 需直连。
2. 证书已签发并启用：`bash deploy/ecs/certbot-init.sh api.linnai.online linnaibest@gmail.com`，`conf.d/default.conf` 换为 `conf.d/ssl.conf`。
3. 验证：`https://api.linnai.online/api/v1/health` 200；`http` 301；证书 CN 与有效期正确。
4. 续期：cron `25 4 * * *` 执行 [certbot-renew.sh](../../deploy/ecs/certbot-renew.sh)，到期前 30 天才续签并重载 Nginx；已用 `--dry-run` 验证成功。
5. 正式站已切换（2026-12-10，main@69cdb36）：Cloudflare Pages Production 变量 `VITE_USE_MOCK=false`、`VITE_API_BASE=https://api.linnai.online`；同时修复 main 上 API 客户端写死同源 `/api` 的问题（`src/frontend/src/api/client.ts` 新增 `API_BASE` 读取，保留原 401 隔离逻辑）。线上 `/api` 请求已全部指向 `api.linnai.online`。
6. 回滚：把 `VITE_USE_MOCK` 改回 `true` 并 Redeploy；如需回到旧前端版本用 Pages Deployments → Rollback。

### 9.7 正式站接入验证（2026-12-10）

生产域名 `https://studyflow.linnai.online`，浏览器实测：

| 用例 | 结果 | 证据 |
|---|---|---|
| 关闭 Mock | 通过 | 全部 `/api` 请求指向 `https://api.linnai.online`（117 条请求无他域） |
| 注册 | 通过 | `POST /api/auth/register` 201，进入登录后界面 |
| 数据写入 | 通过 | 专注 1 分钟后「已记录」，历史显示 1 条 |
| 刷新持久化 | 通过 | F5 后仍为 1 条「学习记录 1 次」 |
| 账号隔离 | 通过 | 新账号 prodB9 历史「0 次」，看不到 prodA9 数据 |

清理：验收测试账号已按精确名单删除（[cleanup-test-accounts.sh](../../deploy/ecs/cleanup-test-accounts.sh)，15 个用户、7 条记录 → 0），删除前已备份 `studyflow-20261210-202423.sql.gz`；未使用前缀/模糊匹配。`harden.sh` 仍待用户执行。

### 9.8 备份、额度监控与到期迁移（2026-12-10）

#### 9.8.1 备份（两条链路）

| 层级 | 位置 | 频率 | 保留 | 操作 |
|---|---|---|---|---|
| 本地卷 | ECS `~/studyflow/deploy/ecs/backups` | 每日 03:15 | 7 天 | [backup-db.sh](../../deploy/ecs/backup-db.sh)（cron） |
| 异地 | 本机 `C:\projects_code\backups\studyflow` | Windows 计划任务每日 10:30 | 30 天 | `StudyFlow-DailyBackup` → [pull-backup-task.ps1](../../deploy/ecs/pull-backup-task.ps1) → [fetch-backups.ps1](../../deploy/ecs/fetch-backups.ps1) |

- 计划任务已设 `StartWhenAvailable`，机器关机/休眠错过时间点后，开机联网时自动补跑；日志 `C:\projects_code\backups\studyflow\pull.log`。
- 触发时间按本机时区（当前系统为 UTC-09:00，10:30 约等于北京时间次日 03:30），晚于服务器 03:15 的 dump；若系统时区改回中国时区，则 10:30 北京时间运行，仍晚于备份。
- 手动补跑：`Start-ScheduledTask -TaskName StudyFlow-DailyBackup`；查看结果 `Get-ScheduledTaskInfo -TaskName StudyFlow-DailyBackup`。

- 异地副本与阿里云香港不在同一地域，规避单账号/单地域故障；不含密钥，仅 `.sql.gz`。
- 恢复演练：[restore-drill.sh](../../deploy/ecs/restore-drill.sh) 导入临时库并核对行数，已验证通过。
- 首次异地备份已于 2026-12-10 执行，本机存 3 份。

#### 9.8.2 额度与健康监控

- [quota-check.sh](../../deploy/ecs/quota-check.sh) 每日 07:45 巡检：磁盘（≥80% 告警）、内存、容器状态、证书剩余天数（≤30 天告警）、备份新鲜度（≥48h 告警），日志在 `~/quota.log`。
- **试用额度与到期时间需在阿里云控制台查看**：脚本不持有 AccessKey，避免新增凭据。建议每周看一次「免费试用」页的剩余时长与余额。
- 触发条件速查：磁盘告警 → 清理旧镜像 `docker image prune`；备份告警 → 查 `~/backup.log`；证书告警 → 查 `~/certbot.log`。

#### 9.8.3 试用到期迁移方案

试用 ECS 不支持 ICP 备案，因此**不要**把正式域名迁到需要备案的内地实例；优先在到期前 2 周做三选一决策：

| 方案 | 前提 | 操作要点 | 影响 |
|---|---|---|---|
| A. 续费该 ECS | 接受按月付费 | 控制台续费，服务不动 | 无停机，成本最低路径 |
| B. 迁到另一台香港/海外主机 | 新主机已就绪 | 见下方迁移步骤 | 停机约 10-30 分钟 |
| C. 停服下架 | 暂停项目 | 停容器保留数据卷，保留备份与 DNS 记录 | 域名 502，可随时恢复 |

迁移步骤（B/C 复用）：

1. 新机装 Docker（`install-docker.sh`），拉取 `feature/backend`（或届时主干）。
2. 复制 `.env`（含 `MYSQL_*`、`STUDYFLOW_SECRET`、`CORS_ORIGINS`）与最近备份 `.sql.gz`。
3. `docker compose --env-file .env -f deploy/ecs/docker-compose.ecs.yml up -d --build`，等待健康检查。
4. 导入备份到 MySQL（`gunzip -c x.sql.gz | docker compose exec -T db mysql -u... studyflow`），核对 `users`/`sessions` 行数。
5. 把 Cloudflare `A api` 改指向新 IP（灰云），重新签发证书（`certbot-init.sh`）。
6. 验证 `/api/v1/health`、注册登录、历史记录，然后下线旧机（先停容器、保留 7 天再释放）。
7. 记录到交接簿，更新 `CORS_ORIGINS` 与备份 cron。



## AI-05B3 隔离验证与撤回

仅隔离环境。先备份并演练 Alembic d4b8f1c7a2e9 → f1a05b300001，核对表、唯一键和删除置空。所有副本使用相同、独立且稳定的 TASK_RECEIPT_SECRET（至少 32 字符，服务端随机生成），将已核对的体验账号数字 ID 写入 TASK_CREATE_USER_IDS（英文逗号分隔，留空或格式无效全部拒绝，不支持通配符）。只在服务端维护，不提交真实名单。确认路由与数据库就绪后才设 TASK_CREATE_V1=true。默认关闭。不得记录请求头或正文。回查允许在关闭创建后继续使用，保留迁移及密钥。关闭网页直写并重建，关闭服务端开关并核对创建拒绝、旧任务接口和回查后，再考虑撤回应用。不要在线降表，丢失回执会破坏幂等；降级仅空测试库演练。密钥轮换需先停写并排空重试窗口。正式启用前须验证 MySQL 并发、回执清理策略和备份恢复。
