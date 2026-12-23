# Antigravity (`agy-turn`) 调用实操手册（AGV 桌面左栏原生直达、1:1 持久会话与盲测归档）

## 0. 核心机制与硬红线（必读，严禁绕路）

1. **为什么严禁裸调 `agy` CLI 建会话**：
   - 独立命令行 `agy` 把会话写进 `~/.gemini/antigravity-cli/`，**不会出现在 Antigravity 桌面端左侧项目栏**（`~/.gemini/antigravity/`），且 `--mode plan` 会强加 `/plan ` 标题前缀。
   - **正确唯一入口**：一律调用 `dual_session.py agy-turn`！脚本默认强制连接本机 `dual-collab-bridge` 插件 Sidecar（`~/.gemini/antigravity/dual-collab-bridge.sock`），通过官方 `ConversationService/CreateConversation` 与 `agentapi send-message --as-user` **直接在 Antigravity 桌面端左侧对应项目（如 `📁 二期项目`）下创建和续聊原生可见会话**，回读服务端真实 `projectId` 与 `annotations.title` 核验无误后输出 `通道=AGV桌面左栏原生会话`，标题干净无 `/plan ` 前缀；若桌面桥接未在线会立即报错提醒（禁止静默退回独立 CLI，仅无头环境显式传 `--cli-only` 例外）。
   - **旧 CLI 会话自动安全升级上桌面**：若某项目 `session.json` 之前存过独立 `agy` CLI 的旧会话 ID，**无需手工清理**，直接运行一次下方 `dual_session.py agy-turn`（带 `--project-name` 与 `--title`），脚本会在**新建并成功绑定 AGV 桌面左栏会话后再自动清理退役旧 CLI 会话**！
2. **三条硬禁令**：
   - **严禁启动浏览器 / `cua.createBrowserTab` / Computer Use / `agy --hub` 网页去改标题、登录或点 UI**（改名直接传 `--title "新标题"`，脚本会走 `ConversationService/UpdateConversation` 秒改桌面左栏标题）；
   - **严禁每步乱换 `--slot`**（日常全程省略 `--slot`，固定复用唯一 `primary` 1:1 主会话，第 2 轮起自动命中 85%–99% Prompt Cache）；
   - **严禁一链多**：当 Casper 要求在指定项目下重开或换一个新 AGV 会话时，传 `--new-session`（脚本会自动将旧桌面会话归档 `archived: true` 并换绑新会话）。

---

## 1. 实测精确模型路由白名单

| 场景类型 | 首选家族 | 允许传入 `--model` 的精确 ID | 严禁使用的低档位 |
| :--- | :--- | :--- | :--- |
| **复杂规划 / 系统架构 / 方案深度挑刺** | **Carbon** | `gemini-4-carbon-medium`<br>`gemini-4-carbon-high` | `gemini-4-carbon-low` |
| **通用编码 / 模块实现 / 深度代码挑刺** | **Neon**（或 **Helium**） | `gemini-4-neon-high`<br>`gemini-4-neon-xhigh` | `gemini-4-neon-medium`<br>`gemini-4-neon-low` |
| **快速执行 / 轻量校验 / 生图调度** | **Helium** | `gemini-helium-high`<br>`gemini-helium-xhigh` | `gemini-helium-medium`<br>`gemini-helium-low` |

---

## 2. 标准 1:1 主搭档调用（直达 AGV 桌面端左侧项目栏）

- **自动对齐项目与标题**：
  - 传 `--project-dir "$PROJ_DIR"`（或显式传 `--project-name "二期项目"`）会自动匹配 `~/.gemini/config/projects/` 中的 AGV 项目（若不存在则自动镜像新建项目并原样绑定 Codex 项目的全部文件夹）；
  - 传 `--title "图纸复核项目"` 即可在 AGV 桌面左栏该项目下直接显示干净标题 `图纸复核项目`（无任何 `/plan` 前缀；若省略 `--title`，默认自动沿用当前配对 Codex 会话的同名标题）。

### 2.1 首轮建立 / 自动迁移上 AGV 桌面项目左栏（架构设计 / 方案互挑刺）
```bash
SCRIPT="$HOME/.agents/skills/dual-agent-collab/scripts/dual_session.py"
PROJ_DIR="<项目根目录绝对路径>"

python3 "$SCRIPT" agy-turn \
  --project-dir "$PROJ_DIR" \
  --project-name "<目标AGV项目名，如：二期项目>" \
  --title "<干净会话标题，如：图纸复核项目>" \
  --model gemini-4-carbon-high \
  --mode plan \
  --out "$PROJ_DIR/.tmp/dual-collab/agy-design-r1.md" <<'EOF'
请先阅读 .tmp/dual-collab/PLAN.md 与相关核心源码（细碎检索可派你内部的 research 子智能体），以架构师视角评审目标与方案，按 P0/P1/P2 输出挑刺意见与更优路径。只读评审，严禁修改代码与 git 状态。
EOF
```
> 核验标志：命令首行打印 `[AGV Session] 通道=AGV桌面左栏原生会话 | 项目=... | 标题=...`，即代表该会话已真实出现在 Casper 的 Antigravity 桌面软件左侧项目列表下！

### 2.2 第 2 轮及后续复核：同一 AGV 桌面会话内续聊（90%+ 缓存命中）
```bash
python3 "$SCRIPT" agy-turn \
  --project-dir "$PROJ_DIR" \
  --model gemini-4-carbon-high \
  --mode plan \
  --out "$PROJ_DIR/.tmp/dual-collab/agy-review-r2.md" <<'EOF'
Codex 已按定稿方案完成代码实现并自测通过，请在同一上下文中复查最新 git diff，确认 P0/P1 是否全部闭环并排查边界隐患。只读审查，严禁 git 写操作。
EOF
```

### 2.3 原地改名、弃旧换新（`--new-session`）或改绑指定会话（`--bind-id`）
- **原地改桌面会话标题**：在同一 1:1 会话续聊时带上 `--title "新标题"`，脚本自动调桌面 `UpdateConversation` 同步改名，无需重开会话；
- **弃用旧 AGV 会话、重开并绑定全新 AGV 桌面会话**：加 `--new-session`（当前 Codex 会话保持不变，旧 AGV 会话自动归档停用，立即在目标项目下新建全新桌面会话并解除旧模型锁）；
- **改绑到已有的指定 AGV 桌面会话 ID**：传 `--bind-id "<CONVERSATION_ID>"`。

---

## 3. 独立盲测 / 跨模型快活（`--ephemeral`，跑完自动归档不占桌面左栏）

仅限以下 3 类场景使用 `--ephemeral`（不会覆盖或打断 1:1 Carbon 主会话）：
1. **独立盲测／零先验盲审**（隔离主会话记忆，防顺着前文护短）；
2. **跨模型档位快活／原生生图**（主线锁 Carbon，临时拉 `gemini-helium-high` 快速跑生图或快检）；
3. **双目录物理隔离并行施工**。

```bash
# 示例 A：零先验独立盲审（跑完自动在桌面端归档 archived=true）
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
