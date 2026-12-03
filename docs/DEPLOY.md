# StudyFlow 部署与回滚

- 版本：v1.0
- 日期：2026-11-30
- 适用批次：B5（云托管部署）前作为手册基线；命令以「本地可先验证」为原则

---

## 1. 环境矩阵

| 环境 | 前端 | 后端 | 数据库 | 用途 |
|---|---|---|---|---|
| local | Vite dev server | 本机 uvicorn | SQLite（`backend/app/studyflow.db`） | 日常开发 |
| staging | Cloudflare 预览部署 | 云托管测试服务 | 云托管测试库 | 上线前回归 |
| prod | Cloudflare 正式域名（studyflow.linnai.online） | 云托管正式服务 | 云托管 MySQL 8 | 正式用户 |

## 2. 环境变量清单

后端（云托管控制台配置）：

| 变量 | 说明 | 示例 |
|---|---|---|
| `DATABASE_URL` | 数据库连接串 | `mysql+pymysql://user:pass@host:3306/studyflow` |
| `CORS_ORIGINS` | 网页域名白名单（逗号分隔） | `https://studyflow.linnai.online` |
| `STUDYFLOW_SECRET` | JWT 签名密钥（必须随机 ≥32 字节） | `openssl rand -hex 32` 生成 |

前端（Cloudflare Pages 构建变量）：

| 变量 | 说明 |
|---|---|
| `VITE_USE_MOCK` | `true`=Mock（现状）；`false`=真实 API（B7 切换） |
| `VITE_API_BASE` | 后端地址，如 `https://<云托管域名>` |

本地开发：`cp backend/.env.example backend/.env` 后按需填（`.env` 不入库）。

## 3. 后端本地运行与验证

```bash
cd backend
pip install -r requirements-dev.txt
python -m alembic upgrade head      # 建表（唯一建表路径；B1 移除 create_all）
uvicorn app.main:app --reload       # http://127.0.0.1:8000/docs
pytest                              # 基线用例（当前 10 个）
curl http://127.0.0.1:8000/api/v1/health
```

## 4. 容器构建与发布（B5）

1. 构建：`docker build -t studyflow-backend ./backend`（Dockerfile 已含 `alembic upgrade head` 前置步骤）。
2. 发布：微信云托管控制台 → 服务 → 创建/更新，选择镜像（或绑定代码仓自动构建）。
3. 配置环境变量（§2 后端三项）→ 健康检查路径填 `/api/v1/health`。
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
