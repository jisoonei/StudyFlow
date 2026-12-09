# StudyFlow 部署与回滚

- 版本：v1.1
- 日期：2026-12-07
- 适用批次：B5 云托管正式部署暂缓；当前路线为「本地联调 → 免费云端 Beta → 小程序适配 → 国内正式部署」
- 变更：新增平台无关容器基线（Dockerfile / docker compose / .env 模板 / 健康检查），补充免费云端 Beta 兼容性调查（§9）

---

## 1. 环境矩阵

| 环境 | 前端 | 后端 | 数据库 | 用途 |
|---|---|---|---|---|
| local | Vite dev server（`VITE_USE_MOCK=false`） | 本机 uvicorn 8000 | SQLite（隔离文件）或 compose MySQL | 日常开发与真实联调 |
| beta | Cloudflare Pages（仍 Mock 或指向 Beta 后端） | Render / Koyeb 免费实例（容器） | TiDB Cloud Starter 免费层 | 免费云端验证，非正式 |
| prod | Cloudflare 正式域名（studyflow.linnai.online） | 云托管正式服务 | 云托管 MySQL 8 | 正式用户（暂缓） |

## 2. 环境变量清单

后端（云托管控制台 / Render / Koyeb / compose 配置）：

| 变量 | 说明 | 示例 |
|---|---|---|
| `DATABASE_URL` | 数据库连接串 | `mysql+pymysql://user:pass@host:3306/studyflow?charset=utf8mb4` |
| `CORS_ORIGINS` | 网页域名白名单（逗号分隔） | `https://studyflow.linnai.online` |
| `STUDYFLOW_SECRET` | JWT 签名密钥（必须随机 ≥32 字节） | `openssl rand -hex 32` 生成 |
| `PORT` | 监听端口；平台注入优先 | 本地 `8000`，Render 默认 `10000` |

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

## 9. 免费云端 Beta 兼容性调查（2026-12-07，仅调查未开通）

> 结论先行：技术栈保持 FastAPI + MySQL（PyMySQL）+ JWT + Alembic。Beta 方案可选 Render 或 Koyeb 部署后端容器 + TiDB Cloud Starter 作 MySQL；均为免费层，**不用于正式环境**。本节只记录事实、风险与待验证项，未注册/未开通任何资源。

### 9.1 平台免费层事实

| 平台 | 免费规格 | 休眠/冷启动 | 持久化 | 其他限制 |
|---|---|---|---|---|
| Render（Free Web Service） | 512MB RAM / 0.1 CPU / 750 实例小时/月 | 15 分钟无流量休眠，约 1 分钟唤醒 | 免费实例**不能挂持久盘**，重启丢本地文件 | 免费 Postgres 30 天删除（本方案不用，改用 TiDB） |
| Koyeb（Free Instance） | 512MB RAM / 0.1 vCPU / 2GB SSD，每组织 1 个 | 1 小时无流量缩容到 0，唤醒数秒 | 免费实例**不能用 Volume** | 仅 Frankfurt / Washington 单区域；不能跑 Worker |
| TiDB Cloud Starter | 每组织前 5 个实例：行存 5GiB + 列存 5GiB + 5000 万 RU/月 | 无服务器，按 RU 计费 | 云端托管 | 强制 TLS；无触发器/存储过程/UDF；单实例默认 400 并发连接 |

### 9.2 风险与待验证项

1. **Koyeb 新账号免费层可用性存疑**：官方文档仍列 Free Instance，但第三方资料称 2026-02 起新用户被要求在 $29/月 Pro 上开始、需绑卡。→ 待验证：实际注册是否仍可选免费实例（不绑卡）。
2. **TiDB 空闲断连**：官方提示连接可能因维护/重启在 30 分钟后被断开，建议连接最大生命周期从 5 分钟起。→ 已适配：`database.py` 对非 SQLite 设 `pool_pre_ping=True`、`pool_recycle=300`；仍待真库验证。
3. **TiDB 强制 TLS**：`DATABASE_URL` 需带 CA/ssl 参数，PyMySQL 需正确配置证书链。→ 待验证：`ssl_ca` 或 `ssl_verify_cert` 具体写法与证书获取路径。
4. **冷启动 + 启动即迁移**：免费实例缩容后首次请求要唤醒并执行 `alembic upgrade head`，首屏可能明显变慢；TiDB 计费按 RU，频繁冷启动迁移会产生额外 RU。→ 待验证：唤醒耗时与 RU 增量；必要时改为部署时一次性迁移。
5. **SQL 兼容性**：TiDB 不支持触发器/存储过程/UDF；本项目现有表结构（唯一约束、JSON、BigInteger、软删除）未见冲突。→ 待验证：在 TiDB 跑 `alembic upgrade head` + `mysql_api_smoke.py` 全绿。
6. **免费层不适合正式流量**：休眠、无持久盘、连接数限制；正式阶段仍按 §4.2/§8 走云托管或学生机。
7. **跨区延迟与国内访问**：Render/Koyeb 节点在美/欧，国内访问延迟高且不稳定；Beta 仅用于功能验证，不对外承诺可用性。

### 9.3 Beta 启用前置条件（需用户另行授权）

- 注册平台、绑定支付方式、创建实例均需明确授权；本轮**未执行**。
- 前端 Beta 仍保持 Mock 或指向 Beta 后端，**不得关闭正式网站 Mock**。

