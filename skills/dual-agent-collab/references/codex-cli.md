# Codex CLI 实操手册（供 AGV / 其他主控调用 Codex）

## 1. 自动定位 Codex 二进制（跨设备通用）

不要硬编码路径，优先用脚本探测（macOS 默认 `PATH` 常不含 `codex`，本脚本会自动回退到 ChatGPT.app 内置二进制）：

```bash
CODEX_BIN="$(bash ~/.agents/skills/dual-agent-collab/scripts/resolve-cli.sh codex)"
"$CODEX_BIN" --version
```

> macOS 常见内置路径：`/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex`。

---

## 2. 固定模型与档位规则

- **模型固定**：`-m gpt-6.3-astra`（严禁换成其他模型）
- **档位二选一**：
  - 常规／中高难度：`-c model_reasoning_effort=max`
  - 高难度架构／复杂算法／深度重构／疑难排障：`-c model_reasoning_effort=ultra`
- **单任务锁死**：同一任务从首次 `exec` 到所有 `resume` 续跑，保持同一模型与同一档位。

---

## 3. 核心调用命令模板

> 提示词一律通过 **stdin（heredoc + 末尾 `-`）** 传入，避免多行中文与引号转义失败；同时使用 `-o <summary.md>` 捕获最终精炼总结，防止终端噪声污染主控上下文。

### 3.1 只读模式：方案挑刺 / 架构审阅 / 代码审查
```bash
TASK_DIR=".tmp/dual-collab/<task-slug>"
mkdir -p "$TASK_DIR"

"$CODEX_BIN" exec \
  -m gpt-6.3-astra \
  -c model_reasoning_effort=max \
  -s read-only \
  -C "<项目根目录>" \
  -o "$TASK_DIR/codex-review-r1.md" \
  - <<'EOF'
请先阅读 .tmp/dual-collab/<task-slug>/PLAN.md，以严苛架构师与审查者视角对方案/当前 git diff 挑刺：
1. 指出目标理解偏差、遗漏边界条件、并发/数据安全风险、过度设计或更优方案；
2. 按 P0（阻塞）/ P1（重要）/ P2（建议）分级列出具体位置、原因与修改建议；
3. 本轮为只读审查，严禁修改任何文件，严禁执行任何 git 写操作。
EOF
```
> 审查已有代码改动也可直接用子命令：`"$CODEX_BIN" exec review -m gpt-6.3-astra -c model_reasoning_effort=max -C "<项目根目录>"`。

### 3.2 写入模式：Codex 主力写代码 / 脚本 / 文档（代码书写占大头）

> **参数注意（已实测）**：`--approve-for-me` 本身已内置启用 `workspace-write` 沙箱，**严禁**与 `-s workspace-write` 同时传入（否则 CLI 会报错 `--sandbox cannot be used with --approve-for-me`）。

```bash
"$CODEX_BIN" exec \
  -m gpt-6.3-astra \
  -c model_reasoning_effort=max \
  --approve-for-me \
  -C "<项目根目录>" \
  -o "$TASK_DIR/codex-impl-r1.md" \
  - <<'EOF'
请先完整阅读 .tmp/dual-collab/<task-slug>/PLAN.md，严格按照其中「分工与文件写锁表」完成你负责的全部实现：
1. 只修改分配给 Codex 的目录/文件，严禁触碰禁区或主控负责文件；
2. 遵循项目现有代码风格、中文关键步骤注释与测试规范（非测试文件禁含 test 字样）；
3. 实现完成后必须运行真实命令/定向测试验证，并在最终总结中汇报：改动文件清单、验证命令与实测结果、遗留风险；
4. 严禁执行 git commit / push / reset / 删分支 / 修改 .env 或删除无关文件。
EOF
```
> 若遇到高难核心算法或大型跨模块重构，将上面 `max` 替换为 `ultra` 并写进 `PLAN.md` 锁定。  
> 若需附加设计图或截图供 Codex 参考，可加 `-i <image_path>`。

### 3.3 续跑同一会话（互审打回修复 / 连续推进）
首次 `codex exec` 会持久化会话（或在输出日志中给出 session/thread id）。后续打回挑刺与修复优先续跑，避免重复读仓：

```bash
# 按明确 SESSION_ID 续跑（推荐，多任务并行不串台）
"$CODEX_BIN" exec resume "<SESSION_ID>" \
  -m gpt-6.3-astra \
  -c model_reasoning_effort=max \
  -o "$TASK_DIR/codex-impl-r2.md" \
  - <<'EOF'
主控已完成第 1 轮交叉审查，请逐项处理以下挑刺意见并重新运行验证：
- [P0] ...
- [P1] ...
仍遵守原 PLAN.md 写锁边界，严禁 git commit/push。
EOF

# 若当前目录仅有一个协作会话，也可用 --last
# "$CODEX_BIN" exec resume --last -o "$TASK_DIR/codex-impl-r2.md" - <<'EOF' ... EOF
```

---

## 4. 原生内置生图与隔离工作区说明（已实测跑通）

- **CLI 原生内置生图（无需 `OPENAI_API_KEY`，与 AGV 均分择优）**：
  - 生图任务在 Codex 与 AGV 之间**灵活均分、谁质量好用谁**（关键视觉可双端同题比选）。
  - `codex exec --approve-for-me` 默认已启用 `image_generation`（内置工具 `image_gen` / `image_gen__imagegen`，原生支持透明背景 RGBA PNG、多尺寸及参考图编辑）。
  - **路径机制**：内置 `image_gen` 默认先落盘到 `~/.codex/generated_images/<session_id>/exec-*.png`；在提示词中明确指定目标项目路径（如 `assets/ui/icon.png`）后，Codex 会自动复制并校验 PNG 落盘，严禁用 Python/PIL/SVG 代码画图冒充生图。
  - **生图调用示例**：
    ```bash
    "$CODEX_BIN" exec \
      -m gpt-6.3-astra \
      -c model_reasoning_effort=max \
      --approve-for-me \
      -C "<项目根目录>" \
      -o "$TASK_DIR/codex-imagegen.md" \
      - <<'EOF'
    请调用你内置的 image_gen 原生生图工具（不要用代码/SVG 画图）按 PLAN.md 要求生成指定视觉素材（如需透明底请开启透明背景），并将生成的 PNG 复制到 <目标路径>，核验尺寸与文件完整性后汇报原始路径与目标路径。
    EOF
    ```
  - 批量生图前仍遵守全局规则：先向 Casper 说明提示词、数量与规格并获确认。
- **高风险大重构隔离**：如需完全隔离当前脏工作区，可追加 `--worktree` 在独立 Git worktree 中让 Codex 施工，验收后再由主控合回（合并前确认）。

## 5. 常见问题排查

- **参数互斥**：只读用 `-s read-only`（不加 `--approve-for-me`）；写入用 `--approve-for-me`（不加 `-s`）。
- **超时或长任务**：主力编码或生图耗时约 1–3 分钟，主控调用终端命令时应允许后台异步运行并等待完成通知，不要用 `sleep` 轮询或提前强杀。
- **非 Git 目录**：若工作目录尚未初始化 Git，追加 `--skip-git-repo-check`。
- **严禁 `--dangerously-bypass-approvals-and-sandbox`**：日常协作默认使用 `-s read-only` 或 `--approve-for-me`，绝不绕过安全沙箱。
