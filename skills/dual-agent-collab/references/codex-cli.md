# Codex 调用实操手册（1:1 持久会话、双向项目镜像与盲测自动归档）

## 1. 标准 1:1 主搭档调用（不要自定义 `--slot`，全程复用项目唯一 `primary` 会话）

### 1.1 第 1 轮：方案挑刺（`--mode read-only`）
- **自动镜像当前 AGV 项目**：若当前在 AGV 的某个项目（如「二期项目」）内，直接传 `--project-dir`（甚至可省），脚本会自动读取 `$ANTIGRAVITY_PROJECT_ID` 在 Codex 桌面端新建同名项目并绑定完全一致的文件夹。
- **跨项目跳转**：若 Casper 说“跳到 Codex 那边的 `claw` 项目聊”，直接传 `--project-name "claw"`（无需手填路径，脚本自动反查 `claw` 绑定的本地文件夹跳过去；若那边还没有该项目，配合 `--project-dir` 自动新建）。
- **唤起桌面窗口**：若 Casper 希望直接跳过去打开 Codex 界面查看，追加 `--focus-app`。

```bash
SCRIPT="$HOME/.agents/skills/dual-agent-collab/scripts/dual_session.py"
PROJ_DIR="<项目根目录绝对路径>"

python3 "$SCRIPT" codex-turn \
  --project-dir "$PROJ_DIR" \
  --title "[AGV协同] <简短中文里程碑标题>" \
  --effort max \
  --mode read-only \
  --out "$PROJ_DIR/.tmp/dual-collab/codex-plan-review.md" <<'EOF'
请先阅读 .tmp/dual-collab/PLAN.md，以严苛架构师与审查者视角对方案挑刺：
1. 指出目标理解偏差、遗漏边界条件、并发/数据安全风险、过度设计或更优方案；
2. 按 P0（阻塞）/ P1（重要）/ P2（建议）分级列出具体位置、原因与修改建议；
3. 本轮为只读审查，严禁修改任何文件，严禁执行任何 git 写操作。
EOF
```
*(高难架构、复杂算法或跨模块深改时，首轮设 `--effort ultra`，后续轮次自动锁死。)*

### 1.2 第 2 轮及后续返修：主力编码 / 原生生图（同一 1:1 会话切 `--mode write`，99.8% 缓存命中）
```bash
python3 "$SCRIPT" codex-turn \
  --project-dir "$PROJ_DIR" \
  --mode write \
  --out "$PROJ_DIR/.tmp/dual-collab/codex-impl.md" <<'EOF'
PLAN.md 已定稿。请严格按「分工与文件写锁表」完成你负责的全部编码实现（细碎文件排查可派你内部的子智能体协助）：
1. 只修改分配给 Codex 的目录/文件，严禁触碰禁区或主控负责文件；
2. 遵循项目代码风格、中文关键步骤注释与测试规范（非测试文件禁含 test 字样）；
3. 完成后运行真实命令/定向测试验证，汇报改动文件清单、验证命令与实测结果、遗留风险；
4. 严禁执行 git commit / push / reset / 删分支 / 修改 .env 或删除无关文件。
EOF
```
- **传参考图**：追加 `--image "/绝对路径/参考图.png"`（可重复）。
- **原生内置生图（与 AGV 均分择优）**：在 `--mode write` 下要求调用内置 `image_gen`（禁代码/SVG 冒充），需透明底直接要求透明 RGBA PNG 并复制到目标路径（批量生图前先向 Casper 确认数量与规格）。

---

## 2. 独立盲测 / 临时辅会话（`--ephemeral`，跑完自动 `thread/archive` 归档）

仅限 **独立盲测／零先验盲审**、**双目录物理隔离并行** 时使用，绝不污染 Codex 桌面侧边栏顶层列表：

```bash
python3 "$SCRIPT" codex-turn \
  --project-dir "$PROJ_DIR" \
  --ephemeral \
  --title "[AGV盲测] 终稿冷启动验收" \
  --effort max \
  --mode read-only \
  --out "$PROJ_DIR/.tmp/dual-collab/codex-blind-qa.md" <<'EOF'
你是零历史背景的独立盲审员（不要读取 .tmp/dual-collab/ 下的讨论过程），直接以第一视角审查/实测当前产物，指出任何费解、穿帮、边界缺陷或未闭环项。严禁修改业务代码与 git 状态。
EOF
```

## 3. 弃用旧 Codex 会话换新（`--new-session` / `--bind-id`）

- 当 Casper 说**“之前的 Codex 会话不用了，换个新 Codex 会话”**（或同一会话超 15–20 轮大里程碑换届）：加 `--new-session`（脚本自动把旧 Codex 会话 `thread/archive` 归档收起，在同项目下新建并换绑到全新 Codex 会话，同时允许重新选定 `max`/`ultra`）。
- 当 Casper 指定改绑到某个已有 Codex 会话 ID：传 `--bind-id "<THREAD_ID>"`。
