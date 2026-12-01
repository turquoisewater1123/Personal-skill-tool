---
name: gitnexus
description: Use when working with GitNexus code knowledge graph — indexing/analyzing a repo, checking status, onboarding a repo, exploring architecture/call chains, tracing bugs, impact analysis before edits, safe refactoring, or PR review via GitNexus CLI/MCP.
---

# GitNexus 统一工作流（8 合 1）

本 Skill 合并了原 GitNexus 8 个子场景，按任务类型按需读取 `references/` 中对应子指南，避免常驻占用多个 Skill 槽位。

## 场景路由（按需读取）

| 场景 | 触发示例 | 参考子指南 |
| :--- | :--- | :--- |
| CLI 建索引 / 刷新 / Wiki / 查状态 | “给这个仓库建索引”“刷新 GitNexus” | [references/cli.md](references/cli.md) |
| 新项目最小侵入接入 | “把这个项目接入 GitNexus” | [references/onboard.md](references/onboard.md) |
| 探索代码架构与调用链 | “这个模块怎么工作”“谁调用了它” | [references/exploring.md](references/exploring.md) |
| 追踪 Bug 与错误来源 | “为什么失败”“错误从哪来” | [references/debugging.md](references/debugging.md) |
| 改动前影响面与安全评估 | “改这个函数会影响什么” | [references/impact-analysis.md](references/impact-analysis.md) |
| 安全重命名 / 拆分 / 迁移重构 | “安全重构这个模块” | [references/refactoring.md](references/refactoring.md) |
| PR 风险与测试缺口审查 | “Review 这个 PR” | [references/pr-review.md](references/pr-review.md) |
| GitNexus 工具与图谱总览 | “GitNexus 有哪些工具怎么用” | [references/guide.md](references/guide.md) |

## 本地铁律（跨场景通用）

1. 运行 CLI 优先使用 `npx --no-install`，建索引加 `--skip-agents-md`，避免覆盖项目自有 `AGENTS.md`。
2. 确保 `.gitnexus/` 已加入当前仓库 `.gitignore`。
3. 目标仓库未索引或索引过期时，先按 [references/cli.md](references/cli.md) 建立或刷新索引。
4. 涉及任何 `git commit` / `push` / PR 变更，必须遵守 `confirming-git-operations`，未经用户明确确认不得执行。
