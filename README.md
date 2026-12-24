# Personal-skill-tool（Casper 跨工具 AI Coding 配置与 Skill 单一真源）

面向前沿编码模型（GPT Asra 6/6.2、Gemini 4 Neon 等）设计的统一全局规则与精选 Skill 仓库，支持一键同步至本机所有主流 AI 编程工具（**Antigravity、Codex、Cursor、Claude Code**），换设备 2 条命令无痛复刻。

## 仓库结构

```text
Personal-skill-tool/
├── AGENTS.md           # 跨工具全局规则单一真源
├── skills/             # 统一管理的 Skill，数量与适用场景见 docs/Skill总表.md
├── prompts/            # 自研插件与高价值工具的原始生成提示词（如 agy-glass-console）
├── codex/
│   ├── agents/         # Codex 12 个自定义智能体提示词（*.toml）
│   ├── automations/    # Codex 长期可复用定时自动化（周报、每日简报）
│   ├── hooks/          # Codex 本地 hook 脚本（gitnexus 等）
│   ├── plugins-marketplace/ # 本地个人插件市场清单（cowart 无限画布）
│   └── config.template.toml # Codex 脱敏配置模板（模型/桌面/插件/MCP）
├── antigravity/
│   ├── plugins/        # Antigravity 插件源码（agy-glass-console、demolab）
│   └── config.template.json # AGV 脱敏偏好与 Swarm Sidecar 配置模板
├── docs/
│   ├── Skill总表.md              # Skill 注册与分类总表
│   ├── Codex智能体使用规则与分类.md # Codex 12 个智能体选型规则
│   ├── 环境与插件复刻清单.md      # Codex 无限画布 / AGV Swarm / 插件 / MCP 完整复刻清单
│   └── Antigravity_MCP_App防闪烁与稳定性规范.md # MCP App 防闪烁准则与 macOS 客户端排障手册
├── scripts/
│   ├── sync.sh         # 一键同步本机所有已装 Coding 工具（含 Cursor User Rules 自动写库与备份）
│   └── validate.py     # 校验 Frontmatter、体积预算与无非法 symlink
└── archive/            # 退役的 18 个外部 Skill 归档备份（不参与同步，随时可恢复）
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
