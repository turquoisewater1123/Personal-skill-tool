# Personal-skill-tool（Casper 跨工具 AI Coding 配置与 Skill 单一真源）

面向前沿编码模型（GPT Asra 6/6.2、Gemini 4 Neon 等）设计的统一全局规则与精选 Skill 仓库，支持一键同步至本机所有主流 AI 编程工具（**Antigravity、Codex、Cursor、Claude Code**），换设备 2 条命令无痛复刻。

## 仓库结构

```text
Personal-skill-tool/
├── AGENTS.md           # 跨工具全局规则单一真源
├── skills/             # 精选且精简后的统一管理 Skill（24 个）
├── docs/
│   └── Skill总表.md    # Skill 注册与分类总表
├── scripts/
│   ├── sync.sh         # 一键同步本机所有已装 Coding 工具（自动带时间戳备份）
│   └── validate.py     # 校验 Frontmatter、体积预算与无非法 symlink
└── archive/            # 退役的外部 Skill 归档备份（不参与同步，随时可恢复）
```

## 新设备无痛切换（2 步完成）

```bash
git clone git@github.com:turquoisewater1123/Personal-skill-tool.git ~/项目/Personal-skill-tool
bash ~/项目/Personal-skill-tool/scripts/sync.sh
```

同步完成后新开会话即生效。

## 工具挂载映射

| 工具 | 全局规则同步目标 | Skills 同步目标 | 同步方式 |
| :--- | :--- | :--- | :--- |
| **共享源** | `~/.agents/AGENTS.md` | `~/.agents/skills/` | 实体复制 |
| **Codex** | `~/.codex/AGENTS.md` | `~/.codex/skills/` | 实体复制（严禁 symlink，保留 `.system/` 与本地专用目录） |
| **Cursor** | 客户端 User Rules（脚本自动提示） | `~/.cursor/skills/` | 实体复制 |
| **Claude Code** | `~/.claude/CLAUDE.md` | `~/.claude/skills/` | 实体复制 |
| **Antigravity** | `~/.gemini/config/GEMINI.md` | 复用 `~/.agents/skills/` | 实体复制（规则）+ 原生挂载（Skills） |

## 日常更新流程

1. 在本仓库修改 `AGENTS.md` 或 `skills/<name>/`。
2. 运行校验与同步：
   ```bash
   python3 scripts/validate.py
   bash scripts/sync.sh
   ```
3. 更新 `docs/Skill总表.md`（同步脚本也会自动同步到 `/Users/zzk/项目/公共契约/Skill总表.md`）。
4. 确认无误后按常规 Git 流程提交并推送。
