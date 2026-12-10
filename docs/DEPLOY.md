# StudyFlow 部署与回滚

- 版本：v1.1
- 日期：2026-12-07
- 适用批次：B5 云托管正式部署暂缓；当前路线为「本地联调 → 阿里云 ECS 香港 Beta → 小程序适配 → 国内正式部署」
- 变更：Beta 后端选定阿里云 ECS 免费试用（个人版）香港地域，Docker Compose 运行 FastAPI + MySQL 8；不再采用 TiDB Cloud Starter + Render/Koyeb 组合（详见 §9）

---

## 1. 环境矩阵

| 环境 | 前端 | 后端 | 数据库 | 用途 |
|---|---|---|---|---|
| local | Vite dev server（`VITE_USE_MOCK=false`） | 本机 uvicorn 8000 | SQLite（隔离文件）或 compose MySQL | 日常开发与真实联调 |
| beta | Cloudflare Pages（仍 Mock 或指向 Beta 后端） | 阿里云 ECS 免费试用（个人版）香港，Docker Compose（FastAPI） | 同机 Docker MySQL 8（数据卷持久化） | 云端验证，非正式 |
| prod | Cloudflare 正式域名（studyflow.linnai.online） | 云托管正式服务 | 云托管 MySQL 8 | 正式用户（暂缓） |

## 2. 环境变量清单

后端（阿里云 ECS / Docker Compose / 云托管控制台）：

| 变量 | 说明 | 示例 |
|---|---|---|
| `DATABASE_URL` | 数据库连接串 | `mysql+pymysql://user:pass@host:3306/studyflow?charset=utf8mb4` |
| `CORS_ORIGINS` | 网页域名白名单（逗号分隔） | `https://studyflow.linnai.online` |
| `STUDYFLOW_SECRET` | JWT 签名密钥（必须随机 ≥32 字节） | `openssl rand -hex 32` 生成 |
| `PORT` | 监听端口；平台注入优先 | 本地/容器默认 `8000` |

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

## 9. 阿里云 ECS 香港 Beta 方案（2026-12-10 已选定，未开通）

> 结论：Beta/内部联调使用阿里云 **云服务器 ECS 免费试用（个人版）**，香港地域，Docker Compose 运行 FastAPI + MySQL 8。不再采用 TiDB Cloud Starter + Render/Koyeb 组合。正式生产仍按 §4.2 / ADR-001（微信云托管 MySQL 8）暂缓。

### 9.1 试用产品选型

| 试用产品 | 额度/期限 | 规格 | 地域 | 结论 |
|---|---|---|---|---|
| 云服务器 ECS 免费试用（个人版） | 300 元额度，3 个月内有效 | 8 个规格可选，最高 4vCPU/8GiB | 7 个地域，支持香港 | ✅ 选用：2vCPU/4GiB 起步，香港免备案 |
| 轻量应用服务器 2vCPU 1GiB | 额度 1 个月内有效 | 2vCPU/1GiB | 内地及海外，但不含香港/新加坡/东京 | ❌ 不选：1GiB 跑 MySQL 8 + FastAPI 余量不足，期限短 |

- 试用 ECS **不支持 ICP 备案**，因此选香港地域，避免备案阻塞；若改用内地节点，必须先完成域名备案。
- 300 元额度不等于永久免费；规格越高消耗越快，先按 2vCPU/4GiB 起步并开启余额告警。

### 9.2 Beta 目标架构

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
- 前端仍在 Cloudflare Pages，`VITE_USE_MOCK=false`、`VITE_API_BASE=https://api.<域名>`；`CORS_ORIGINS` 填 Pages 域名。
- 迁移随容器启动执行 `alembic upgrade head`；每日 `mysqldump` 备份并保留 7 天，上线前做一次恢复演练。
- 环境变量只放服务端：`DATABASE_URL`、`STUDYFLOW_SECRET`（≥32 字节随机）、`CORS_ORIGINS`、`PORT`。

### 9.3 风险与约束

1. 试用 ECS 不支持备案；选香港免备案，但若切内地节点需先备案。
2. 单机无高可用；Beta 不承诺 SLA，正式仍需云托管或独立 MySQL。
3. 公网安全：强密码、限制 SSH 来源、及时更新系统、MySQL 不暴露公网。
4. 国内访问香港延迟可接受但不稳定；Beta 仅用于功能验证。
5. 不得把正式网站 Mock 直接切到 Beta；正式切换需单独授权。
6. 试用到期前 2 周复盘：续费、迁移或停服，禁止预付长期费用。

### 9.4 启用前置条件（需用户授权）

- 实名认证并领取阿里云 ECS 免费试用（个人版），确认香港地域与 2C4G 规格。
- 准备 `api.<域名>` DNS 与 HTTPS 证书；确认 `CORS_ORIGINS`。
- 创建 ECS、安全组、Docker/Compose、数据卷与备份策略。
- 首次部署后验证：`alembic upgrade head`、健康检查、pytest、双账号隔离冒烟。
- 注册/开通/付费资源均需明确授权；本轮**未执行**。

