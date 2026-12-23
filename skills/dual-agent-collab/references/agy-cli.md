# Antigravity (`agy`) 调用实操手册（通过 `dual_session.py` 绑定共享项目与持久会话）

## 1. 为什么必须用 `dual_session.py agy-turn`

1. **自动匹配或创建 AGV 共享项目**：自动扫描 `~/.gemini/config/projects/*.json`（桌面端与 CLI 共用项目注册目录），支持按 `--project-name "<项目名>"` 或 `--project-dir` 自动归入已有项目（如 `二期项目`、`Claw`）；若项目尚不存在，自动创建标准项目配置并传 `--project <id>`。
2. **自动拉起 `agy server start` 热服务 + 单 Session 85%+ 缓存命中**：避免每次无头调用冷启动语言服务（从百秒级降至数秒级），首轮自动将 `agy_conversation_id` 与锁定模型存入 `.tmp/dual-collab/<task-slug>/session.json`，后续轮次自动传 `--conversation <id>` 续聊，实测缓存命中率 **85%+**。
3. **代码级模型白名单与单任务锁死**：硬性拦截低思考深度模型，并在多轮续聊中锁死首轮选定的精确模型 ID，防止切模型清零缓存。
4. **可视化查看对话过程**：所有会话均归属在对应 `--project` 下，Casper 可随时通过 `agy --hub`（本地 `http://127.0.0.1:4400` 完整 Web UI，注意若由 Agent 展示必须在内置浏览器打开，严禁调系统 `open` 拉起外置浏览器）或终端 `agy agentview` 实时查看每一轮交流。

---

## 2. 实测精确模型路由白名单（`agy 1.6.2`）

| 场景类型 | 首选家族 | 允许传入 `--model` 的精确 ID | 严禁使用的低档位 |
| :--- | :--- | :--- | :--- |
| **复杂规划 / 系统架构 / 方案深度挑刺** | **Carbon** | `gemini-4-carbon-medium`<br>`gemini-4-carbon-high` | `gemini-4-carbon-low` |
| **通用编码 / 模块实现 / 深度代码挑刺** | **Neon**（或 **Helium**） | `gemini-4-neon-high`<br>`gemini-4-neon-xhigh` | `gemini-4-neon-medium`<br>`gemini-4-neon-low` |
| **快速执行 / 轻量校验 / 生图调度** | **Helium** | `gemini-helium-high`<br>`gemini-helium-xhigh` | `gemini-helium-medium`<br>`gemini-helium-low` |

> 若新设备尚未安装 `agy` CLI，先告知 Casper 官方安装命令：`curl -fsSL https://antigravity.google/cli/install.sh | bash`（自动复用桌面端登录态）。

---

## 3. 标准多轮调用模板（同一任务保持 `--task` 不变）

### 3.1 架构设计 / 方案编写 / 方案挑刺（找 Carbon，`--mode plan`）
> 若 Casper 指定了项目名（如“在二期项目的会话里”），加上 `--project-name "二期项目"`。

```bash
SCRIPT="$HOME/.agents/skills/dual-agent-collab/scripts/dual_session.py"
PROJ_DIR="<项目根目录绝对路径>"
TASK_SLUG="<英文短横线任务名>"

python3 "$SCRIPT" agy-turn \
  --project-dir "$PROJ_DIR" \
  --task "$TASK_SLUG" \
  --title "[Codex协同] <简短中文任务标题>" \
  --model gemini-4-carbon-high \
  --mode plan \
  --out "$PROJ_DIR/.tmp/dual-collab/$TASK_SLUG/agy-design-r1.md" <<'EOF'
请先阅读 .tmp/dual-collab/<task-slug>/PLAN.md 与相关核心源码，以架构师视角完成以下工作：
1. 评审当前目标与架构设计，指出模块边界、耦合风险、数据契约漏洞或更简洁的方案；
2. 输出清晰可执行的架构方案或分级挑刺意见（P0 阻塞 / P1 重要 / P2 建议），写清修改建议与验收标准；
3. 本轮为只读规划/评审，严禁修改代码文件，严禁执行任何 git 写操作。
EOF
```

### 3.2 同 Session 第 2 轮复核或协作写码（锁死同一 `--task`，吃满 85%+ 缓存）
```bash
# 若首轮是 Carbon 做架构评审，第 2 轮在同一 --task 下继续让它复审代码 diff（自动沿用首轮模型与会话 ID）
python3 "$SCRIPT" agy-turn \
  --project-dir "$PROJ_DIR" \
  --task "$TASK_SLUG" \
  --model gemini-4-carbon-high \
  --mode plan \
  --out "$PROJ_DIR/.tmp/dual-collab/$TASK_SLUG/agy-review-r2.md" <<'EOF'
Codex 已按定稿方案完成代码实现并自测通过，请在同一上下文中复查当前 git diff，确认 P0/P1 是否全部闭环，并排查潜在边界漏洞。只读审查，严禁 git 写操作。
EOF
```
> 若某项独立子任务专门需要 AGV 动手写码（用 `gemini-4-neon-high` + `--mode accept-edits`）或快速校验（用 `gemini-helium-high`），为其指定独立的子任务 `--task <subtask-slug>`，使每个子会话内部始终锁定单一模型不断缓存。

### 3.3 原生内置生图（`image-generator` / Nano Banana 3，与 Codex 均分择优）
- 生图任务在 AGV 与 Codex 之间**均分调用、谁出图质量好用谁**（批量生图前先向 Casper 确认数量与规格）。
- 调用生图时传 `--model gemini-helium-high --mode auto --skip-permissions`（内置 `image-generator` 子代理原生输出 `.jpg` 至 `~/.gemini/antigravity-cli/brain/<conv_id>/`，提示词中要求复制到目标路径并汇报绝对路径）。
