# Antigravity (`agy`) CLI 实操手册（供 Codex / 其他主控调用 AGV）

## 1. 自动定位与安装检查（跨设备通用）

调用前先通过探测脚本定位 `agy` 二进制（默认安装在 `~/.local/bin/agy`，自动复用 Antigravity 桌面端 Google 登录态）：

```bash
AGY_BIN="$(bash ~/.agents/skills/dual-agent-collab/scripts/resolve-cli.sh agy)"
"$AGY_BIN" --version
```

若新设备尚未安装 `agy` CLI，先告知 Casper 安装命令（联网下载前遵守确认门禁）：
- macOS / Linux：`curl -fsSL https://antigravity.google/cli/install.sh | bash`
- Windows (PowerShell)：`irm https://antigravity.google/cli/install.ps1 | iex`
- 若未复用桌面登录态，首次执行 `"$AGY_BIN" login` 完成账号授权即可。

---

## 2. 实测精确模型路由与思考深度硬规矩（`agy 1.6.2` 已验证）

`agy models` 的模型 ID 已将思考深度编码在后缀中，直接传 `--model <精确ID>` 即可：

| 场景类型 | 首选家族 | 允许的精确 `--model` ID | 严禁使用的低档位 |
| :--- | :--- | :--- | :--- |
| **复杂规划 / 系统架构 / 方案深度挑刺** | **Carbon** | `gemini-4-carbon-medium`<br>`gemini-4-carbon-high` | `gemini-4-carbon-low` |
| **通用编码 / 模块实现 / 深度代码挑刺** | **Neon**（或 **Helium**） | `gemini-4-neon-high`<br>`gemini-4-neon-xhigh` | `gemini-4-neon-medium`<br>`gemini-4-neon-low` |
| **快速执行 / 轻量校验 / 生图调度** | **Helium** | `gemini-helium-high`<br>`gemini-helium-xhigh` | `gemini-helium-medium`<br>`gemini-helium-low` |

- **单任务锁定**：选定某一个精确 `--model` ID 后，同一任务全流程（含 `--conversation <id>` 续跑与复核）锁定不切换。
- 如后续 CLI 大版本升级改名，运行 `"$AGY_BIN" models` 实时核对。

---

## 3. 核心调用命令模板（无头非交互 `-p`）

### 3.1 架构设计 / 方案编写 / 方案挑刺（找 Carbon：`medium` 或 `high`）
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
  --model gemini-4-carbon-high \
  --mode plan \
  --output-format text | tee "$TASK_DIR/agy-design-r1.md"
```

### 3.2 协作编码 / 模块实现（找 Neon 或 Helium：`high` 或 `xhigh`）
```bash
cd "<项目根目录>"

# 常规/复杂实现用 gemini-4-neon-high 或 gemini-4-neon-xhigh；偏快交付用 gemini-helium-high
"$AGY_BIN" -p "$(cat <<'EOF'
请先完整阅读 .tmp/dual-collab/<task-slug>/PLAN.md，严格按「分工与文件写锁表」完成分配给 AGV 的实现：
1. 只修改分配给 AGV 的目录/文件，严禁触碰 Codex 写锁范围或禁区；
2. 遵循项目风格与中文关键步骤注释，非测试文件禁含 test 字样；
3. 改完必须运行真实验证命令，汇报改动文件、实测输出与剩余风险；
4. 严禁执行 git commit / push / reset / 删分支 / 修改 .env。
EOF
)" \
  --model gemini-4-neon-high \
  --mode accept-edits \
  --output-format text | tee "$TASK_DIR/agy-impl-r1.md"
```

### 3.3 快速交叉校验（找 Helium：`high` 或 `xhigh`）
```bash
cd "<项目根目录>"

"$AGY_BIN" -p "$(cat <<'EOF'
请快速检查当前 git diff 是否符合 .tmp/dual-collab/<task-slug>/PLAN.md 的验收标准，并重点排查边界错误、空值、路径硬编码和遗漏测试。只读审查，按 P0/P1/P2 输出。
EOF
)" \
  --model gemini-helium-high \
  --mode plan \
  --output-format text | tee "$TASK_DIR/agy-fast-check.md"
```

### 3.4 原生内置生图（`image-generator` 子代理 / Nano Banana 3，与 Codex 均分择优）
- **均分与择优原则**：生图任务由 AGV 与 Codex **均分承担、谁出图质量好用谁**（关键资产可双端同题出图对比择优）。`agy -p` 内置 `image-generator` 子代理（底层 `generate_image`，模型 `gemini-nano-banana-3`，无需 API Key），原始文件输出在 `~/.gemini/antigravity-cli/brain/<conversation_id>/*.jpg`（原生为 RGB JPEG；若刚需直出真透明 Alpha 通道免抠图可搭配 Codex `image_gen`）。遇瞬时 `503` 容量波动时让子代理自动重试 1 次即可。
- **调用命令模板**（推荐用 `gemini-helium-high` 快速调度生图子代理，并加 `--disable-slash-commands` 避免无关技能干扰）：
```bash
cd "<项目根目录>"

"$AGY_BIN" -p "$(cat <<'EOF'
请直接调用你内置的 image-generator 子代理生成指定视觉素材（禁止用 Python/PIL/SVG 代码画图），生成后将图片复制到 <目标绝对路径>（若需 PNG 容器可用 sips -s format png 转换），核验文件尺寸后汇报原始生成路径与最终保存路径。
素材要求：<在此填写具体视觉提示词与比例>
EOF
)" \
  --model gemini-helium-high \
  --mode auto \
  --dangerously-skip-permissions \
  --disable-slash-commands \
  --output-format text | tee "$TASK_DIR/agy-imagegen.md"
```

### 3.5 续跑同一会话（保持上下文与模型锁定）
```bash
# 推荐：显式指定会话 ID 续跑（保持原 --model 锁定）
"$AGY_BIN" --conversation "<CONVERSATION_ID>" \
  --model gemini-4-carbon-high \
  --mode plan \
  -p "Codex 已按第 1 轮意见更新实现并自测通过，请复查最新 git diff，确认 P0/P1 是否全部闭环。"

# 当前目录单任务也可使用 --continue (-c)
# "$AGY_BIN" -c --model gemini-4-carbon-high --mode plan -p "..."
```

---

## 4. 安全边界与注意事项

- **权限模式选择**：
  - 方案设计／挑刺／只读审查：一律用 `--mode plan`。
  - 授权修改指定模块代码：优先用 `--mode accept-edits` 或 `--mode auto`（纯后台无人值守需调用子代理或终端验证时，可在明确写清禁区的前提下配 `--dangerously-skip-permissions` 或 `--sandbox`）。
- **跨目录读取**：需读取外部公共契约或相邻仓库时，追加 `--add-dir <path>`。
- **严禁擅自提交 Git**：AGV 作为被调起方同样严禁执行 `git commit` / `push` / 删分支。
