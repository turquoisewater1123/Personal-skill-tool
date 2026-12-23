# Antigravity (`agy-turn`) 调用实操手册（三档分级、AGV 桌面左栏直达、散聊不建项目）

## 0. 调前必判三件事（严禁乱建项目、严禁小活留常驻窗口、严禁开浏览器）

1. **先判走「后台无痕快调（`--ephemeral`）」还是「1:1 常驻可见会话」**：
   - **日常独立小活**（改个配置、做个本地主题美化包、写个独立小脚本）：**直接单端干完，不用调 `agy-turn`！**
   - **顺手借脑看一眼 / 单次配色或文案把关 / 单次生图比选 / 独立盲测**：**必须加 `--ephemeral`**！想调就调一下，跑完自动归档隐藏，**不在 Casper 的 AGV 左侧栏留下常驻会话**。
   - **正式工程项目长线开发 / 系统架构设计 / 跨模块重构**：不加 `--ephemeral`，建立并全程复用唯一 1:1 常驻可见会话（第 2 轮起命中 90%+ 缓存）。
2. **项目对项目、散聊对散聊（严禁拿临时目录建项目）**：
   - 若当前 Codex 对话本身在 Codex 顶部「项目」栏某正式项目下（如 `二期项目`），传 `--project-dir "$PROJ_DIR"` 即可自动落入 AGV 桌面左栏同名项目下；
   - 若当前 Codex 对话只是「最近」里的**无项目散聊**（例如工作目录在 `~/Documents/Codex/2026-12-23/c`）：**严禁传 `--project-name`**！脚本会自动识别散聊草稿目录并将其落入 AGV 普通 `Conversations`（项目外），**绝不会在 AGV 左栏新建 `c` 这种垃圾项目**。
3. **标题与浏览器禁令**：
   - **常驻会话默认不要传 `--title`**：脚本会自动从 `~/.codex/session_index.jsonl` 读取你当前这条 Codex 主对话的标题（例如 `图纸复核项目` 或 `查找 Codex 图表美化包`）在 AGV 创建同名会话；**严禁拿某一步的子话题（如 `月下黑猫主题`）传给 `--title`**（除非 Casper 明确指定新名字）。
   - **严禁启动浏览器 / `cua.createBrowserTab` / Computer Use / `agy --hub` 网页去改标题或点界面**！

---

## 1. 实测精确模型路由白名单

| 场景类型 | 首选家族 | 允许传入 `--model` 的精确 ID | 严禁使用的低档位 |
| :--- | :--- | :--- | :--- |
| **复杂规划 / 系统架构 / 方案深度挑刺** | **Carbon** | `gemini-4-carbon-medium`<br>`gemini-4-carbon-high` | `gemini-4-carbon-low` |
| **通用编码 / 模块实现 / 深度代码挑刺** | **Neon**（或 **Helium**） | `gemini-4-neon-high`<br>`gemini-4-neon-xhigh` | `gemini-4-neon-medium`<br>`gemini-4-neon-low` |
| **快速执行 / 顺手快审 / 生图调度** | **Helium** | `gemini-helium-high`<br>`gemini-helium-xhigh` | `gemini-helium-medium`<br>`gemini-helium-low` |

---

## 2. 场景 A：顺手借脑快调 / 独立盲测 / 生图比选（`--ephemeral`，完即自动归档不占侧栏）

小任务想顺手问一下 AGV 意见、零先验盲审或临时调 Nano Banana 3 生图时，**一律带 `--ephemeral`**：

```bash
SCRIPT="$HOME/.agents/skills/dual-agent-collab/scripts/dual_session.py"
PROJ_DIR="<当前工作目录绝对路径>"

# 示例 1：顺手借脑快速评审一眼（跑完自动归档，不在 AGV 前端留新项目或常驻对话）
python3 "$SCRIPT" agy-turn \
  --project-dir "$PROJ_DIR" \
  --ephemeral \
  --model gemini-helium-high \
  --mode plan <<'EOF'
请快速只读审一眼以下设计要点，指出潜在硬伤（限 200 字以内，严禁修改任何文件）：
<粘贴待审摘要或文件路径>
EOF

# 示例 2：临时调 Helium 内置 image-generator (Nano Banana 3) 生图
python3 "$SCRIPT" agy-turn \
  --project-dir "$PROJ_DIR" \
  --ephemeral \
  --model gemini-helium-high \
  --mode auto \
  --skip-permissions <<'EOF'
请直接调用内置 image-generator 子代理生成指定视觉素材（禁代码/SVG 冒充），复制到 <目标绝对路径> 并汇报路径。要求：<视觉提示词>
EOF
```

---

## 3. 场景 B：正式工程项目 1:1 常驻可见配对（直达 AGV 桌面左侧项目栏）

仅用于**正式工程项目／跨模块重构／复杂系统长线协作**（默认**省略 `--title`**，自动继承当前 Codex 主对话同名标题；仅在 Casper 显式指定目标项目名或自定义标题时才传 `--project-name` / `--title`）：

```bash
SCRIPT="$HOME/.agents/skills/dual-agent-collab/scripts/dual_session.py"
PROJ_DIR="<正式工程项目根目录绝对路径>"

# 第 1 轮：架构方案互挑刺（自动落位 AGV 桌面对应项目栏、自动同名对齐主对话标题）
python3 "$SCRIPT" agy-turn \
  --project-dir "$PROJ_DIR" \
  --model gemini-4-carbon-high \
  --mode plan \
  --out "$PROJ_DIR/.tmp/dual-collab/agy-design-r1.md" <<'EOF'
请阅读 .tmp/dual-collab/PLAN.md 与核心源码（细碎检索派你内部 research 子智能体），按 P0/P1/P2 输出架构挑刺与更优方案。只读评审，严禁改代码与 git 状态。
EOF

# 第 2 轮起：同一 AGV 桌面会话续聊复核（90%+ 缓存命中）
python3 "$SCRIPT" agy-turn \
  --project-dir "$PROJ_DIR" \
  --model gemini-4-carbon-high \
  --mode plan \
  --out "$PROJ_DIR/.tmp/dual-collab/agy-review-r2.md" <<'EOF'
已按定稿方案完成实现并自测通过，请在同一会话复查最新 git diff 确认 P0/P1 是否全部闭环。只读审查。
EOF
```

### 换绑与改名参数（仅在 Casper 明确要求时使用）
- 跨项目跳转：`--project-name "<目标正式项目名>"`（严禁对临时草稿目录使用）；
- 原地修改桌面会话标题：`--title "<新标题>"`；
- 弃用并归档旧 AGV 会话、重开全新桌面会话：`--new-session`；
- 改绑到已有 AGV 桌面会话 ID：`--bind-id "<CONVERSATION_ID>"`。
