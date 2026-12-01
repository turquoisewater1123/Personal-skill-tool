---
name: project-init
description: Use when initializing a new long-term repository or project from scratch. Sets up standard root skeleton (.gitignore, AGENTS.md, README.md, ROADMAP.md, docs/), aligns with local hygiene rules (docs/, 测试记录/, tests/ local-default), and runs post-init self-check. Do not use for one-off scripts or existing project migrations.
---

# 新项目初始化规范（project-init）

> 触发场景：从零创建一个需要长期维护的正式项目时执行。临时实验、一次性脚本与已有项目迁移不套用本流程；后续开发与 Git 提交严格遵守全局 `AGENTS.md` 与 `confirming-git-operations`。

## 1. 初始化前确认

动手前向用户确认 4 项基础信息：
1. 项目名（小写英文连字符）
2. 一句话定位与基础技术栈
3. 本地路径（默认 `/Users/zzk/项目/<项目名>` 或用户指定路径；目录非空时按已有项目处理，不覆盖或清空）
4. `tests/` 是否作为长期 CI 回归入库（默认按 `gitignore-project-hygiene` 作为本地资产忽略，除非用户明确要提交）

## 2. 标准目录骨架与 `.gitignore`

默认建立根目录 4 文件与 `docs/` 目录，其余子目录按需创建，不预建空壳：

```text
<project>/
├── .gitignore
├── AGENTS.md       # 静态工程契约（AI 默认加载，控制在 150 行内）
├── README.md       # 面向人的功能说明与快速开始（按需读）
├── ROADMAP.md      # 动态进度与验证快照（按需读）
└── docs/           # 现行正式设计与架构文档
```

初始化命令（仅在用户确认路径后执行；不自动 `git commit`）：
```bash
mkdir -p "<项目路径>/docs" && cd "<项目路径>" && git init -b main
```

`.gitignore` 最小基线（按技术栈补充依赖与构建产物）：
```gitignore
# OS & Editor
.DS_Store
*.swp
.idea/
.vscode/

# Secrets & Local Env
.env
.env.*
!.env.example

# AI Working Artifacts & Local Records
.tmp/
.gitnexus/
.claude/settings.local.json
测试记录/
tests/
```
> 若用户明确要求将 `tests/` 作为长期回归入库，则从 `.gitignore` 中移除 `tests/`。

## 3. 三份根文档模板

写入时替换全部 `{{PLACEHOLDER}}` 并删去不适用章节，详细模板见 [root-templates.md](references/root-templates.md)：
- **`AGENTS.md`**：只写长期稳定信息（定位、核心顶层目录职责、约定与坑点、项目红线、常用验证命令、文档入口），不抄文件级细目录树、不重复全局 `AGENTS.md`。
- **`README.md`**：只写当前真实可用功能、快速开始、配置说明与文档链接。
- **`ROADMAP.md`**：同一事项只留一个当前状态，历史「下一步」不构成授权；「最近完成」「最近验证」按时间倒序保留最多 20 条，以 `YYYY-MM-DD HH:MM` 开头。

## 4. 初始化自检

写入完毕后执行以下命令确认无未替换占位符、无格式问题，并读盘核对 `.md` 落盘：
```bash
rg -n '\{\{[A-Z0-9_]+\}\}' AGENTS.md README.md ROADMAP.md || true
git diff --check
```
自检通过后将初始化验收结果记入 `ROADMAP.md`。
