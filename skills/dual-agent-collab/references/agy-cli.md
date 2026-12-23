# Antigravity (`agy`) 调用实操手册（1:1 持久会话、双向项目镜像与盲测自动清理）

## 1. 实测精确模型路由白名单（`agy 1.6.2`）

| 场景类型 | 首选家族 | 允许传入 `--model` 的精确 ID | 严禁使用的低档位 |
| :--- | :--- | :--- | :--- |
| **复杂规划 / 系统架构 / 方案深度挑刺** | **Carbon** | `gemini-4-carbon-medium`<br>`gemini-4-carbon-high` | `gemini-4-carbon-low` |
| **通用编码 / 模块实现 / 深度代码挑刺** | **Neon**（或 **Helium**） | `gemini-4-neon-high`<br>`gemini-4-neon-xhigh` | `gemini-4-neon-medium`<br>`gemini-4-neon-low` |
| **快速执行 / 轻量校验 / 生图调度** | **Helium** | `gemini-helium-high`<br>`gemini-helium-xhigh` | `gemini-helium-medium`<br>`gemini-helium-low` |

---

## 2. 标准 1:1 主搭档调用（不要自定义 `--slot`，全程复用项目唯一 `primary` 会话）

- **自动镜像当前 Codex 项目**：若当前目录在 Codex 中已归属某项目（如「新业务A」），脚本自动读取 Codex 项目名与全部绑定 `roots`，在 `~/.gemini/config/projects/`（AGV 桌面端与 CLI 共用）自动新建同名项目并原样绑定全部文件夹。
- **跨项目直接跳转**：若 Casper 说“跳到 AGV 的 `二期项目` 里聊”，直接传 `--project-name "二期项目"`（脚本自动反查 `二期项目` 绑定的本地文件夹跳过去；若尚不存在，配合 `--project-dir` 自动新建）。
- **可视化查看**：脚本自动保持 `agy server start` 常驻，Casper 可随时通过 `agy --hub`（本地 `http://127.0.0.1:4400` Web UI，注意 Agent 仅可在内置浏览器展示，严禁调外置浏览器）或 `agy agentview` 按项目查看完整对话。

### 2.1 第 1 轮：架构设计 / 方案互挑刺（找 Carbon，`--mode plan`）
```bash
SCRIPT="$HOME/.agents/skills/dual-agent-collab/scripts/dual_session.py"
PROJ_DIR="<项目根目录绝对路径>"

python3 "$SCRIPT" agy-turn \
  --project-dir "$PROJ_DIR" \
  --title "[Codex协同] <简短中文里程碑标题>" \
  --model gemini-4-carbon-high \
  --mode plan \
  --out "$PROJ_DIR/.tmp/dual-collab/agy-design-r1.md" <<'EOF'
请先阅读 .tmp/dual-collab/PLAN.md 与相关核心源码（细碎检索可派你内部的 research 子智能体），以架构师视角评审目标与方案，按 P0/P1/P2 输出挑刺意见与更优路径。只读评审，严禁修改代码与 git 状态。
EOF
```

### 2.2 第 2 轮及后续复核：同 1:1 主会话续聊（85%+ 缓存命中）
```bash
python3 "$SCRIPT" agy-turn \
  --project-dir "$PROJ_DIR" \
  --model gemini-4-carbon-high \
  --mode plan \
  --out "$PROJ_DIR/.tmp/dual-collab/agy-review-r2.md" <<'EOF'
Codex 已按定稿方案完成代码实现并自测通过，请在同一上下文中复查最新 git diff，确认 P0/P1 是否全部闭环并排查边界隐患。只读审查，严禁 git 写操作。
EOF
```

### 2.3 弃用旧 AGV 会话、从当前 Codex 换绑到一个全新 AGV 会话（`--new-session` / `--bind-id`）
- 当 Casper 说**“之前的 AGV 会话不用了，换一个新的 AGV 会话”**：直接加 `--new-session`（当前 Codex 会话保持不变，旧 AGV 会话及旧桌面日志引用自动解绑停用，立即新建并绑定全新 AGV 会话，且可自由选定新模型 ID）。
- 当 Casper 指定连到某一个已有 AGV 会话 ID：传 `--bind-id "<CONVERSATION_ID>"`。

---

## 3. 独立盲测 / 跨模型快活（`--ephemeral`，跑完自动清理不留垃圾会话）

仅限以下 3 类场景使用 `--ephemeral`（不会覆盖或打断 1:1 Carbon 主会话的缓存锁）：
1. **独立盲测／零先验盲审**（隔离主会话记忆，防顺着前文护短）；
2. **跨模型档位快活／原生生图**（主线锁 Carbon，临时拉 `gemini-helium-high` 快速跑生图或快检）；
3. **双目录物理隔离并行施工**。

```bash
# 示例 A：零先验独立盲审
python3 "$SCRIPT" agy-turn \
  --project-dir "$PROJ_DIR" \
  --ephemeral \
  --title "[Codex盲测] 冷启动独立盲审" \
  --model gemini-4-neon-high \
  --mode plan \
  --out "$PROJ_DIR/.tmp/dual-collab/agy-blind-qa.md" <<'EOF'
你是未参与前期讨论的独立盲审员（不要读取 .tmp/dual-collab/ 讨论记录），请冷启动检查当前实现/作品的上手体验、因果闭环与边界缺陷。只读审查。
EOF

# 示例 B：临时调 Helium 调用内置 image-generator (Nano Banana 3) 生图（与 Codex 均分择优）
python3 "$SCRIPT" agy-turn \
  --project-dir "$PROJ_DIR" \
  --ephemeral \
  --model gemini-helium-high \
  --mode auto \
  --skip-permissions \
  --out "$PROJ_DIR/.tmp/dual-collab/agy-imagegen.md" <<'EOF'
请直接调用内置 image-generator 子代理生成指定视觉素材（禁代码/SVG 冒充），复制到 <目标绝对路径> 并汇报原始路径与最终路径。素材要求：<填写视觉提示词>
EOF
```
