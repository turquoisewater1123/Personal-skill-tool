# Codex 调用实操手册（通过 `dual_session.py` 绑定桌面项目与持久会话）

## 1. 为什么必须用 `dual_session.py codex-turn`（而不是裸跑 `codex exec`）

1. **Codex 桌面端项目侧栏直接可见**：裸跑 `codex exec` 会被标记为 `source="exec"`，默认在 Codex 桌面端侧边栏隐藏；`dual_session.py codex-turn` 走官方 `codex app-server` JSON-RPC（`project/list` → 缺失自动 `project/create` → `thread/start` → `thread/name/set` → `turn/start`），创建的是与桌面端完全同级的 `source="vscode"` 会话，直接出现在 **Codex 桌面软件对应项目列表**下，标题清晰（如 `[AGV协同] 某某任务`），Casper 点开就能看到每一轮对话。
2. **同一 Session 全程记忆 + 99.8% 缓存命中**：首轮自动将 `codex_thread_id` 与锁定的 `gpt-6.3-astra` + `max`/`ultra` 写入 `.tmp/dual-collab/<task-slug>/session.json`；后续从 `--mode read-only`（方案挑刺）切到 `--mode write`（主力编码／返修）全程在**同一个 Thread** 内续跑，实测前缀缓存命中率 **99.8%**。
3. **代码级强制模型锁定**：若后续轮次误传不同档位，脚本自动拦截并沿用首轮锁定档位，防止切模型清零缓存。

---

## 2. 标准多轮调用模板（同一任务保持 `--task` 不变）

### 2.1 第 1 轮：方案互挑刺（只读模式 `--mode read-only`）
> 若 Casper 指定了归属项目名（例如“放到图纸复核项目的会话里”），加上 `--project-name "图纸复核项目"`；未指定则按 `--project-dir` 自动匹配已有项目或自动创建新项目。

```bash
SCRIPT="$HOME/.agents/skills/dual-agent-collab/scripts/dual_session.py"
PROJ_DIR="<项目根目录绝对路径>"
TASK_SLUG="<英文短横线任务名>"

python3 "$SCRIPT" codex-turn \
  --project-dir "$PROJ_DIR" \
  --task "$TASK_SLUG" \
  --title "[AGV协同] <简短中文任务标题>" \
  --effort max \
  --mode read-only \
  --out "$PROJ_DIR/.tmp/dual-collab/$TASK_SLUG/codex-plan-review.md" <<'EOF'
请先阅读 .tmp/dual-collab/<task-slug>/PLAN.md，以严苛架构师与审查者视角对方案挑刺：
1. 指出目标理解偏差、遗漏边界条件、并发/数据安全风险、过度设计或更优方案；
2. 按 P0（阻塞）/ P1（重要）/ P2（建议）分级列出具体位置、原因与修改建议；
3. 本轮为只读审查，严禁修改任何文件，严禁执行任何 git 写操作。
EOF
```
*(高难架构、复杂算法或跨模块深改时，首轮将 `--effort max` 设为 `--effort ultra`，后续轮次自动锁定。)*

### 2.2 第 2 轮：主力代码书写 / 原生生图（同 Session 切 `--mode write`，吃满 99.8% 缓存）
```bash
python3 "$SCRIPT" codex-turn \
  --project-dir "$PROJ_DIR" \
  --task "$TASK_SLUG" \
  --mode write \
  --out "$PROJ_DIR/.tmp/dual-collab/$TASK_SLUG/codex-impl-r1.md" <<'EOF'
PLAN.md 已吸收你的评审意见定稿。现在进入实施阶段，请严格按「分工与文件写锁表」完成你负责的全部编码实现：
1. 只修改分配给 Codex 的目录/文件，严禁触碰禁区或主控负责文件；
2. 遵循项目现有代码风格、中文关键步骤注释与测试规范（非测试文件禁含 test 字样）；
3. 实现完成后运行真实命令/定向测试验证，汇报改动文件清单、验证命令与实测结果、遗留风险；
4. 严禁执行 git commit / push / reset / 删分支 / 修改 .env 或删除无关文件。
EOF
```
- **附带参考图**：需要传设计稿或截图时，可重复追加 `--image "/绝对路径/参考图.png"`。
- **原生内置生图（与 AGV 均分择优，免 API Key）**：在 `--mode write` 下要求调用内置 `image_gen`（严禁用 Python/PIL/SVG 画图冒充），如需免抠透明底直接要求透明背景 RGBA PNG，并将产物从 `~/.codex/generated_images/...` 复制到目标路径。批量生图前必须先向 Casper 确认数量与规格。

### 2.3 第 3 轮：交叉挑刺打回修复（继续沿用同一 `--task`）
```bash
python3 "$SCRIPT" codex-turn \
  --project-dir "$PROJ_DIR" \
  --task "$TASK_SLUG" \
  --mode write \
  --out "$PROJ_DIR/.tmp/dual-collab/$TASK_SLUG/codex-impl-r2.md" <<'EOF'
主控已完成交叉审查，请在同一上下文中修复以下问题并重跑验证：
- [P0] ...
- [P1] ...
仍严禁 git commit / push。
EOF
```

---

## 3. 兜底说明（低层 `codex exec` 参考）

日常协作一律优先使用上方 `dual_session.py codex-turn`。仅当需要独立 worktree（`--worktree`）或纯代码 diff 子命令（`codex exec review`）时，才按需直接调用 `resolve-cli.sh codex`（注意 `--approve-for-me` 已含 `workspace-write`，不可与 `-s` 同传；推理档位统一用 `--effort max|ultra`）。
