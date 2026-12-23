# Codex (`codex-turn`) 调用实操手册（三档分级、桌面项目栏直达、散聊不建项目）

## 0. 调前必判三件事

1. **先判体量**：
   - 日常单点小功能、小脚本、本地配置、局部小微调：**AGV 自己直接干完，不用调 `codex-turn`**；
   - 小任务顺手借脑看一眼、单次生图比选、终稿零先验独立盲测：**一律加 `--ephemeral`**（跑完自动 `thread/archive` 归档，不在 Codex 侧栏留常驻对话）；
   - 正式工程项目长线开发、复杂架构、跨模块重构、代码书写大头：走下方 **1:1 常驻可见会话**（吃满 99.8% 缓存）。
2. **项目对项目、散聊对散聊**：
   - 当前在 AGV 某正式项目（如 `二期项目`）内：传 `--project-dir "$PROJ_DIR"` 自动镜像/命中 Codex 顶部「项目」栏同名项目；
   - 当前在 AGV `Conversations`（项目外无项目散聊）：**严禁传 `--project-name`**，脚本自动将对话落入 Codex「最近」普通无项目聊天，绝不会拿 `scratch` 等临时目录去 Codex 建垃圾项目。
3. **默认省略 `--title` 自动继承主对话标题**：
   - 常驻会话默认省略 `--title`，脚本自动继承当前 AGV 主对话同名标题；严禁拿单步子话题传给 `--title`（仅 Casper 明确指定新标题或 `--ephemeral` 盲测时可传）。

---

## 1. 场景 A：顺手借脑快调 / 独立盲测（`--ephemeral`，完即自动归档不占侧栏）

```bash
SCRIPT="$HOME/.agents/skills/dual-agent-collab/scripts/dual_session.py"
PROJ_DIR="<当前工作目录绝对路径>"

python3 "$SCRIPT" codex-turn \
  --project-dir "$PROJ_DIR" \
  --ephemeral \
  --effort max \
  --mode read-only <<'EOF'
你是独立审查员，请快速只读审视当前方案/产物的边界风险或体验硬伤，直接给结论，严禁修改任何文件与 git 状态。
EOF
```

---

## 2. 场景 B：正式工程项目 1:1 常驻可见配对（直达 Codex 桌面项目栏）

### 2.1 第 1 轮：方案互挑刺（`--mode read-only`，省略 `--title` 自动同名对齐）
```bash
SCRIPT="$HOME/.agents/skills/dual-agent-collab/scripts/dual_session.py"
PROJ_DIR="<正式工程项目根目录绝对路径>"

python3 "$SCRIPT" codex-turn \
  --project-dir "$PROJ_DIR" \
  --effort max \
  --mode read-only \
  --out "$PROJ_DIR/.tmp/dual-collab/codex-plan-review.md" <<'EOF'
请先阅读 .tmp/dual-collab/PLAN.md，以严苛架构师视角按 P0/P1/P2 挑刺目标偏差、边界风险、过度设计或更优方案。只读审查，严禁修改文件与 git 状态。
EOF
```
*(高难架构、核心算法或跨模块深改时，首轮设 `--effort ultra`，后续轮次自动锁死；需顺手唤起 Codex 窗口可加 `--focus-app`。)*

### 2.2 第 2 轮及后续：主力编码 / 原生生图（同一 1:1 会话切 `--mode write`，99.8% 缓存命中）
```bash
python3 "$SCRIPT" codex-turn \
  --project-dir "$PROJ_DIR" \
  --mode write \
  --out "$PROJ_DIR/.tmp/dual-collab/codex-impl.md" <<'EOF'
PLAN.md 已定稿。请按单方文件写锁表完成你负责的全部编码实现（细碎排查派你内部子智能体）：
1. 只改分配给 Codex 的文件，遵循中文关键注释与测试规范（非测试文件禁含 test 字样）；
2. 完成后运行真实命令/定向测试验证，汇报改动清单与实测结果；
3. 严禁执行 git commit / push / reset / 删分支 / 修改 .env。
EOF
```
- **传参考图**：追加 `--image "/绝对路径/参考图.png"`（可重复）。
- **原生生图（与 AGV 均分择优）**：`--mode write` 下要求调内置 `image_gen`（支持真透明 RGBA PNG，禁代码/SVG 冒充）。

### 2.3 换绑与跨项目跳转
- 跳指定正式项目：`--project-name "<正式项目名>"`；
- 弃旧换新：`--new-session`（旧会话自动归档）；
- 改绑已有会话：`--bind-id "<THREAD_ID>"`。
