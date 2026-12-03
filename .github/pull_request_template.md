# 变更说明

<!-- 做了什么、为什么；涉及哪一端（网页/后端/小程序/文档） -->

## 关联批次 / 文档

<!-- 如 B1 数据层、ROADMAP §5 契约、API_CONTRACT.md 章节；接口变更必须先改契约 -->

## 检查清单

- [ ] 接口字段只增不改；如改契约已同步 `docs/API_CONTRACT.md` 与前端 `types.ts`
- [ ] 数据模型变更已附 Alembic 迁移，且 downgrade 可用
- [ ] `cd backend && pytest` 全绿
- [ ] 前端 `pnpm --dir src/frontend typecheck` 通过
- [ ] 未引入密钥 / .env / 数据库文件 / 可专利未申请实现
- [ ] 对另一端的影响已在 PR 描述中说明

## 验收方式

<!-- 可复现的验证步骤（命令或页面操作） -->
