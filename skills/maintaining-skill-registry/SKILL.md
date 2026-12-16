---
name: maintaining-skill-registry
description: Use when creating, editing, installing, syncing, validating, deleting, or documenting skills across Personal-skill-tool, Antigravity, Codex, Cursor, Claude Code, or the shared agents skill directory.
---

# Maintaining Skill Registry

## 核心原则

任何 skill 的新增、修改、删除、安装、同步或校验，都必须以 `Personal-skill-tool` 仓库为单一真源，同步所有本地 Coding 工具并同步维护公共 Skill 总表。

仅以下两类仓库的**常规 `git add` / `commit` / `push`**无需二次确认：① `Personal-skill-tool` 私有仓库 `main` 分支（须先通过脱敏与校验）；② 本人个人 GitHub（`turquoisewater1123/*`）名下的独立游戏仓库当前开发分支或 `main` 分支（正式上线前通过验证后可直接执行常规 `add` / `commit` / `push` 及配套测试服同步与小游戏开发版上传）。除此之外，其余仓库的提交与推送，以及**所有仓库**（含上述放行仓库）的 `merge`、`rebase`、`force-push`、删分支、创建或合并 PR 等操作，均不得自动执行，必须等待用户明确发起并确认。

Skill 总表必须按来源分区维护：

- **用户自主引导设计**：由用户提出标准、流程、项目习惯或质量要求后定制出来的 skill，或已被用户深度改造成个人规范的 skill。
- **开源或外部引入**：从外部 skill 包、工具生态、插件、开源项目或第三方流程迁入的 skill；**必须 ≥90% 原件整包保留（含原版 `references/` 与脚本），仅做 <10% 的轻量增量微调或本地安全补丁，严禁粗暴压缩改写造成负面优化**，并在备注里写清楚本地改动。

不要把来源不明确的 skill 硬说成用户原创。来源不确定时，放入「开源或外部引入」，备注写「来源待确认」。

## 固定文件与目录

- Git 单一真源仓库：`/Users/zzk/项目/Personal-skill-tool/`（远程 `git@github.com:turquoisewater1123/Personal-skill-tool.git`）
- 仓库内 Skill 源：`/Users/zzk/项目/Personal-skill-tool/skills/`
- 仓库内总表副本：`/Users/zzk/项目/Personal-skill-tool/docs/Skill总表.md`
- 公共契约总表：`/Users/zzk/项目/公共契约/Skill总表.md`
- 结构化日志公共契约：`/Users/zzk/项目/公共契约/结构化日志/结构化日志公共契约-v1.md`
- 同步与校验脚本：
  - `/Users/zzk/项目/Personal-skill-tool/scripts/validate.py`
  - `/Users/zzk/项目/Personal-skill-tool/scripts/sync.sh`
- 本机同步目标（均由 `sync.sh` 实体同步）：
  - `/Users/zzk/.agents/skills/`（同时被 Antigravity 挂载读取）
  - `/Users/zzk/.cursor/skills/`
  - `/Users/zzk/.claude/skills/`
  - `/Users/zzk/.codex/skills/`（**必须是真实文件，严禁 symlink**）
  - 全局 `AGENTS.md`：同步至 `~/.agents/AGENTS.md`、`~/.codex/AGENTS.md`、`~/.claude/CLAUDE.md`、`~/.gemini/config/GEMINI.md`

## 必做动作

- 在 `/Users/zzk/项目/Personal-skill-tool/skills/` 中新增、修改或删除 skill（退役 skill 移入 `archive/` 留底）。
- 运行校验：`python3 /Users/zzk/项目/Personal-skill-tool/scripts/validate.py`（以及必要的 `quick_validate.py`），在最终回复中汇报校验结果。
- 运行一键同步：`bash /Users/zzk/项目/Personal-skill-tool/scripts/sync.sh`，确保 `.agents`、Antigravity、Cursor、Claude Code、Codex 实体文件一致，且 Codex 目录无 symlink。
- 同步更新 `docs/Skill总表.md` 与 `/Users/zzk/项目/公共契约/Skill总表.md`（按来源分区写清名称、功能、触发场景、主路径、同步状态与备注）。
- 写完 `.md` 后读盘自检，确认改动落盘。

## 常见错误

| 错误 | 正确做法 |
| :--- | :--- |
| 直接改 `~/.codex/skills/` 而不改真源仓库 | 始终先改 `Personal-skill-tool/skills/` 再跑 `sync.sh` |
| 只改 skill 不更新总表 | skill 变更、同步和总表更新必须在同一轮完成 |
| 用 symlink 同步 Codex | Codex 目录必须是真实文件 |
| 用户定制和外部 skill 混在一个表 | 按来源拆成两个表，备注本地改动 |
