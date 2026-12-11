---
name: writing-skills
description: Use when creating new skills, editing existing skills, or verifying skills work before deployment. Aligns with Personal-skill-tool single source of truth, frontmatter hygiene, and multi-tool sync.
---

# Writing Skills（精简执行版）

> 完整 TDD-for-Skills 方法论与示例已拆至 [references/full-methodology.md](references/full-methodology.md)，需要深度设计压力测试或反合理化表时按需查阅。

## 1. 什么时候值得新建 Skill

- **值得建**：跨项目可复用的个人规范、私有/团队契约、垂直 CLI 工具链、多步骤易错 SOP。
- **不该建**：前沿模型已经原生擅长的通用习惯（几句话写进 `AGENTS.md` 即可）、一次性项目技巧、与已有 Skill 触发高度重叠的流程。

## 2. 目录结构与体积预算

```text
Personal-skill-tool/skills/<skill-name>/
├── SKILL.md            # 核心入口（建议 ≤150 行 / ≤8 KB）
├── references/         # 长模板、详尽手册、子场景（按需读取）
└── scripts/            # 可执行校验或工具脚本（按需）
```

- **Frontmatter 必填**：仅使用 `name`（小写字母、数字、连字符）和 `description`（一句话写清触发条件，不写冗长流程总结，避免常驻 Token 膨胀）。
- **渐进披露**：高频判断与硬红线留主 `SKILL.md`，长模板与示例一律拆进 `references/`。

## 3. 创建与部署流程（强绑定 `maintaining-skill-registry`）

1. 在 `/Users/zzk/项目/Personal-skill-tool/skills/<skill-name>/` 编写或修改 `SKILL.md`。
2. 运行校验：
   ```bash
   python3 /Users/zzk/项目/Personal-skill-tool/scripts/validate.py
   ```
   （若本机存在 Codex `quick_validate.py`，`validate.py` 会一并验证标准合规性。）
3. 运行一键同步，实体分发到 `.agents` / Antigravity / Codex / Cursor / Claude Code（Codex 严禁 symlink）：
   ```bash
   bash /Users/zzk/项目/Personal-skill-tool/scripts/sync.sh
   ```
4. 按 `maintaining-skill-registry` 更新 `Personal-skill-tool/docs/Skill总表.md` 与公共契约 `Skill总表.md`（按「用户自主引导设计 / 开源或外部引入」分区），并读盘自检 `.md` 落盘。
5. **Git 门禁**：`Personal-skill-tool` 的 `main` 分支在通过脱敏检查与 `validate.py` / `sync.sh` 后可直接 `git commit` 并推送至 GitHub（个人游戏仓库常规提交亦放行）；其余业务仓库仍严格遵守不自动提交门禁。
