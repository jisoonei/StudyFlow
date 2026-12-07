# 变更说明

<!-- 做了什么、为什么；涉及哪一端（网页/后端/小程序/文档） -->

## 关联批次 / 文档

<!-- 如 B1 数据层、ROADMAP §5 契约、API_CONTRACT.md 章节；接口变更必须先改契约 -->

## [共享交接簿](https://github.com/jisoonei/StudyFlow/blob/collab/ledger/docs/HANDOFF.md)

- 任务编号、目标分支、基线与最后核对的交接簿版本
- 修改前后、失效假设、受影响任务、依赖版本与适配状态
- 合入顺序、回退点及未验证项

## 检查清单

每项填写结果或不适用原因。合入前重读共享簿和目标分支，重新验证受影响部分。

- [ ] 已核对并发改动、契约和实际合并结果，已记录需要接续的任务

- [ ] 接口字段只增不改；如改契约已同步 `docs/API_CONTRACT.md` 与前端 `types.ts`
- [ ] 数据模型变更已附 Alembic 迁移，且 downgrade 可用
- [ ] `cd backend && pytest` 全绿
- [ ] 前端 `pnpm --dir src/frontend typecheck` 通过
- [ ] 未引入密钥 / .env / 数据库文件 / 可专利未申请实现
- [ ] 对另一端的影响已在 PR 描述中说明

## 验收方式

<!-- 可复现的验证步骤（命令或页面操作） -->
