# Antigravity (`agy`) CLI 实操手册（供 Codex / 其他主控调用 AGV）

## 1. 自动定位与安装检查（跨设备通用）

调用前先通过探测脚本定位 `agy` 二进制：

```bash
AGY_BIN="$(bash ~/.agents/skills/dual-agent-collab/scripts/resolve-cli.sh agy)"
"$AGY_BIN" --version
```

若本机尚未安装 `agy` CLI（仅装了桌面端 `Antigravity.app`），**不得静默跳过**，先告知 Casper 安装命令（需联网下载，遵守确认门禁）：
- macOS / Linux：`curl -fsSL https://antigravity.google/cli/install.sh | bash`
- Windows (PowerShell)：`irm https://antigravity.google/cli/install.ps1 | iex`
- 安装后首次运行 `agy` 完成 Google 账号登录即可。

---

## 2. 模型路由与思考深度硬规矩

每次在新机器首次使用前，先跑一次 `"$AGY_BIN" models` 核对当前 CLI 版本的确切模型 slug；以下为标准路由表：

| 场景类型 | 推荐模型（首选） | 常用 CLI 模型 ID | 允许思考深度（`--effort` 或带后缀 slug） | 禁区 |
| :--- | :--- | :--- | :--- | :--- |
| **复杂规划 / 系统架构 / 方案深度挑刺** | **Carbon** | `gemini-4-carbon` | **`medium` / `high`** | 严禁 `low` |
| **通用编码 / 模块实现 / 深度代码挑刺** | **Neon**（或 **Helium**） | `gemini-4-neon` | **`high` / `xhigh`** | 严禁 `low` / `medium` |
| **需要快速响应的执行 / 轻量验证** | **Helium** | `gemini-helium` | **`high` / `xhigh`** | 严禁 `minimal` / `low` / `medium` |

- **单任务锁定**：选定模型与思考深度后，同一任务全流程（含 `--conversation <id>` 续跑与复核）锁定不切换。
- **参数兼容**：不同版本 `agy` 支持 `--model gemini-4-carbon --effort high` 或带后缀 slug（如 `--model gemini-4-neon-high`），以本机 `"$AGY_BIN" models` 和 `"$AGY_BIN" --help` 实测为准。

---

## 3. 核心调用命令模板（无头非交互 `-p`）

> 优先在目标项目根目录执行（`cd "<项目根目录>"`），并要求输出落盘或结构化返回（`--output-format text|json`）。

### 3.1 架构设计 / 方案编写 / 方案挑刺（找 Carbon，`medium` 或 `high`）
```bash
cd "<项目根目录>"
TASK_DIR=".tmp/dual-collab/<task-slug>"
mkdir -p "$TASK_DIR"

"$AGY_BIN" -p "$(cat <<'EOF'
请先阅读 .tmp/dual-collab/<task-slug>/PLAN.md 与相关核心源码，以架构师视角完成以下工作：
1. 评审当前目标与架构设计，指出模块边界、耦合风险、数据契约漏洞或更简洁的方案；
2. 输出清晰可执行的架构方案或分级挑刺意见（P0 阻塞 / P1 重要 / P2 建议），写清修改建议与验收标准；
3. 本轮为只读规划/评审，严禁修改代码文件，严禁执行任何 git 写操作。
EOF
)" \
  --model gemini-4-carbon \
  --effort high \
  --mode plan \
  --output-format text | tee "$TASK_DIR/agy-design-r1.md"
```

### 3.2 协作编码 / 模块实现（找 Neon 或 Helium，`high` 或 `xhigh`）
```bash
cd "<项目根目录>"

# 常规/复杂实现用 Neon (high/xhigh)；偏快交付用 Helium (high/xhigh)
"$AGY_BIN" -p "$(cat <<'EOF'
请先完整阅读 .tmp/dual-collab/<task-slug>/PLAN.md，严格按「分工与文件写锁表」完成分配给 AGV 的实现：
1. 只修改分配给 AGV 的目录/文件，严禁触碰 Codex 写锁范围或禁区；
2. 遵循项目风格与中文关键步骤注释，非测试文件禁含 test 字样；
3. 改完必须运行真实验证命令，汇报改动文件、实测输出与剩余风险；
4. 严禁执行 git commit / push / reset / 删分支 / 修改 .env。
EOF
)" \
  --model gemini-4-neon \
  --effort high \
  --mode accept-edits \
  --output-format text | tee "$TASK_DIR/agy-impl-r1.md"
```

### 3.3 快速执行 / 轻量交叉校验（找 Helium，`high` 或 `xhigh`）
```bash
cd "<项目根目录>"

"$AGY_BIN" -p "$(cat <<'EOF'
请快速检查当前 git diff 是否符合 .tmp/dual-collab/<task-slug>/PLAN.md 的验收标准，并重点排查边界错误、空值、路径硬编码和遗漏测试。只读审查，按 P0/P1/P2 输出。
EOF
)" \
  --model gemini-helium \
  --effort high \
  --mode plan \
  --output-format text | tee "$TASK_DIR/agy-fast-check.md"
```

### 3.4 续跑同一会话（保持上下文与模型锁定）
使用 `--output-format json` 可直接拿到 `conversation_id`，或直接续跑当前目录最近会话：
```bash
# 推荐：显式指定会话 ID 续跑（保持原模型与思考深度）
"$AGY_BIN" --conversation "<CONVERSATION_ID>" \
  --model gemini-4-carbon \
  --effort high \
  --mode plan \
  -p "Codex 已按第 1 轮意见更新实现并自测通过，请复查最新 git diff，确认 P0/P1 是否全部闭环。"

# 当前目录单任务也可使用 --continue (-c)
# "$AGY_BIN" -c --mode plan -p "..."
```

---

## 4. 安全边界与注意事项

- **权限模式选择**：
  - 方案设计／挑刺／只读审查：一律用 `--mode plan`（只读最安全）。
  - 授权修改指定模块代码：优先用 `--mode accept-edits` 或 `--mode auto`；若需更强隔离可加 `--sandbox`。
  - 避免滥用 `--dangerously-skip-permissions`，仅在受控沙箱或用户明确授权的全自动流水线中使用。
- **跨目录协作**：若需要读取外部公共契约或相邻仓库，追加 `--add-dir <path>`。
- **严禁擅自提交 Git**：AGV 作为被调起方同样严禁执行 `git commit` / `push` / 删分支。
