# StudyFlow · 学习伙伴 🐾

[协作规则](AGENTS.md) · [实时交接与任务认领](https://github.com/jisoonei/StudyFlow/blob/collab/ledger/docs/HANDOFF.md)

一个可爱猫咪风格的个人学习追踪应用：记录学习时长、管理科目、设定目标、番茄钟专注、学习提醒，并规划加入 AI 自适应学习建议。

> ⚠️ **当前为个人学习 / 自用项目，正在积极改造中。**

---

## 来源与版权声明（重要）

本项目**基于 [Caffeine](https://caffeine.ai/) 导出的开源脚手架二次开发**，原始代码遵循 **MIT 协议**（见 [LICENSE](./LICENSE)，已保留）。

原始脚手架提供了：

- React + TypeScript + Vite 前端框架与页面骨架
- 猫咪主题的配色、圆角卡片、吉祥物图片等视觉资产
- 基于 Internet Computer（Motoko 智能合约）的后端示例，以及一个前端内存 Mock 后端

我（本仓库作者）在此基础上进行的修改与新增包括：

- 界面**全面中文化**，导航与文案重命名（如「荣誉小窝」）
- 新增删除确认、番茄钟未完成时段记录、统一卡片悬浮动效、**手机端响应式抽屉导航**等交互
- 规划并逐步将后端**替换为自研的 Python + FastAPI + SQL 实现**（进行中）
- 规划加入 **AI 自适应学习建议**，后续迁移为**微信小程序**

> 本项目不是从零原创，也不声称原始框架为本人所写。开源协议要求的版权与许可声明均已保留。

---

## 技术栈

| 层 | 当前 | 规划 |
|---|---|---|
| 前端 | React 19 + TypeScript + Vite + Tailwind CSS + Framer Motion | 迁移到 Taro，打包微信小程序 |
| 后端 | 前端内存 Mock（`src/frontend/src/mocks/backend.ts`）/ Motoko 示例 | **Python + FastAPI + SQLAlchemy** |
| 数据库 | 无（Mock 数据存内存，刷新即重置；提醒用 localStorage） | **SQLite（开发）→ PostgreSQL（上线）** |
| 智能 | 静态学习贴士 | **AI 自适应学习算法** |

---

## 当前状态

- ✅ 前端 8 个页面可用：荣誉小窝 / 科目 / 记录学习 / 历史记录 / 目标 / 番茄钟 / 提醒 / 学习建议
- ✅ 桌面端 + 手机端响应式布局
- ✅ Mock 模式下可完整体验流程（数据不持久化）
- 🚧 FastAPI + SQL 后端：接口契约见 `src/frontend/src/backend.d.ts`
- 🚧 AI 自适应建议、微信小程序：未开始

---

## 本地开发

```bash
# 1. 安装依赖（需要 Node.js 18+，推荐 pnpm）
pnpm install

# 2. 启动前端开发服务器（Mock 模式）
cd src/frontend
pnpm exec vite --port 5173 --host
# 打开 http://localhost:5173
```

Mock 开关在 `src/frontend/.env`：

```
VITE_USE_MOCK=true
```

设为 `true` 时，前端不连接任何真实后端，直接使用内存假数据。

---

## 部署（前端静态托管）

前端是纯静态站点，可一键部署到 Vercel 或 Netlify：

- **构建根目录（Root Directory）**：`src/frontend`
- **构建命令（Build Command）**：`vite build`
- **输出目录（Output Directory）**：`dist`

> 注意：仓库内已附带 `vercel.json` 与 `netlify.toml` 作为参考。由于公共静态资源位于仓库根的 `frontend/public`，部署时需保留整个仓库结构（Vite 配置会按相对路径引用）。
>
> 当前部署的是 **Mock 版本**，数据不持久化；待 FastAPI 后端上线后，Beta 使用阿里云 ECS 香港（Docker Compose + MySQL 8），正式阶段按 ADR-001 走微信云托管；前端通过 `VITE_API_BASE` 指向后端。

---

## 路线图

1. **Python + FastAPI + SQL 后端**：按 `backend.d.ts` 的接口契约逐个实现，前端从 Mock 切换到真实 HTTP API
2. **数据持久化**：学习记录、科目、目标存入数据库
3. **AI 自适应学习建议**：基于学习数据给出个性化建议
4. **微信小程序**：用 Taro 复用 React 代码打包，免安装 App 即可使用
5. （可选）App 上架 / 广告变现等

---

## 许可证

MIT License。原始框架版权归原作者所有；本仓库的二次修改部分同样以 MIT 协议发布。
