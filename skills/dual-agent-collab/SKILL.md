---
name: dual-agent-collab
description: Proactively use by DEFAULT (without waiting for the user to mention Codex or AGV) whenever implementing features, writing technical plans or architecture designs, refactoring across files, solving complex bugs/algorithms, or generating image assets. Orchestrates Antigravity (architecture/review) and Codex (heavy coding execution) via a strict 1:1 persistent project session pair, bidirectional project/folder mirroring, file write locks, equal-split quality-first image generation, internal subagents for small chores, and ephemeral auto-archived sessions for blind QA. Skip only for Q&A, read-only lookups, or trivial under-20-line single-file tweaks.
---

# AGV ⇄ Codex 双脑对称协作规范（dual-agent-collab）

> 核心目标：让 **Antigravity（偏设计架构／全局把关／视觉自检）** 与 **Codex（偏代码书写与执行大头）** 围绕**同一份目标规划**在 **唯一 1 对 1 主搭档会话** 中持续协同（吃满 85%–99.8% 缓存）、双向自动镜像项目与绑定文件夹、生图均分择优、互相挑刺验证、彻底杜绝乱开窗口与互相覆盖打架。

---

## 一、默认主动触发、1:1 会话拓扑与防套娃红线

### 1. 默认主动启用（严禁等用户提醒才调用）
- **默认主动触发**：只要用户提出**实现新功能、编写／评审技术方案与架构设计、跨文件重构、核心算法／复杂 Bug 攻坚、或生成视觉图片素材**，无需用户点名“Codex”或“AGV”，当前主控**必须主动启用本 Skill 拉起另一端协同**，不得习惯性闷头单干。
- **轻量豁免**：纯问答／查资料、只读状态检查、单文件极小微调（<20 行且无接口或逻辑风险）、或用户明确说“这次不用双模型”。

### 2. 1:1 主搭档拓扑 + 杂活走内部子智能体 + 3 类临时盲测（铁律）
**严禁每做一小步就换名字跨端新开顶层 Session 刷屏！** 统一遵守 **Hub-and-Spoke（1:1 主干 + 内部分支）** 拓扑：
- **主干严格 1 对 1（默认 `--slot primary`）**：一个项目／大里程碑只维持 **唯一 1 对跨端主协作会话**（不传自定义 `--slot`，全程复用 `<project-dir>/.tmp/dual-collab/primary/session.json`），从方案挑刺、主力编码到返修验收都在这 1 对会话里连续聊，保持上下文记忆连贯与 85%–99.8% 缓存命中。仅当跨越大里程碑或连续 ~15–20 轮明显过重时，才传 `--new-session` 自动归档旧主会话并换新一届主会话。
- **细碎杂活一律走各自内部 Subagent**：扫几十个文件、查日志、局部单测、网页自检等碎活，**由 AGV 或 Codex 各自委派自己的内部子智能体（Subagent）完成**，只把精炼结论汇回主会话，**严禁为小杂活跨端新开顶层 Session**。
- **仅限 3 类场景允许加 `--ephemeral` 开一次性临时辅会话（跑完自动归档／清理，绝不占侧边栏）**：
  1. **独立盲测／零先验盲审**：需要隔离主会话讨论历史、防止顺着前文护短时（如新玩家冷启动盲玩、漫剧陌生人盲看因果、终稿冷眼挑刺）；
  2. **跨模型档位快活**：如主会话锁了 Carbon 做架构评审，中途需临时找 Helium 跑一批快活／生图且不想破坏主线缓存；
  3. **物理隔离双目录并行施工**：赶时间需同时写两个完全互不依赖的隔离目录。

### 3. 双向项目与文件夹自动镜像 & 跨项目跳转（统一走 `dual_session.py`）
所有跨端调用**必须通过 `dual_session.py` 执行**（内部自动调用 `resolve-cli.sh` 跨设备寻址，并拦截套娃自调用）：
- **双向自动镜像项目与文件夹**：
  - 在 AGV 某项目（如「二期项目」，已绑定本地文件夹）内调 Codex 时，若 Codex 还没有「二期项目」，脚本自动读取 `$ANTIGRAVITY_PROJECT_ID` 在 **Codex 桌面端新建同名项目、原样绑定全部文件夹并在其下开会话**（不会被外层父目录吞并）；
  - 反之在 Codex 某项目内调 AGV 时，若 AGV（`~/.gemini/config/projects/`）还没有该项目，同样自动读取 Codex 项目信息在 **AGV 新建同名共享项目并原样绑定文件夹**。
- **显式指定／跨项目直接跳转**：
  - 用户说“跳到那边的 XXX 项目里聊”：直接传 `--project-name "XXX"`（若对方已有该项目，脚本自动反查其绑定的本地文件夹跳过去；若对方还没有，配合 `--project-dir` 直接在对方新建该项目并绑定文件夹）；
  - 用户说“顺手打开那边窗口让我看”：在 `codex-turn` 追加 `--focus-app` 即可直接唤起 Codex 桌面软件定位到该项目。
- **双向自动互认与随时弃旧换新（换会话 3 种方式）**：
  - **双向互认**：Codex 调 `agy-turn` 时自动把自身 `$CODEX_THREAD_ID` 反向写入 `session.json`；AGV 调 `codex-turn` 时也自动把自身 `$ANTIGRAVITY_CONVERSATION_ID`（含桌面端实时 `transcript.jsonl` 路径）写入 `session.json`，两边双向认人不断片。
  - **弃旧换新（例如“之前的 AGV 会话不用了，从这个 Codex 连一个新 AGV 会话”或反之）**：
    1. **指令新建换绑（`--new-session`）**：传 `--new-session` 即可**保留本端当前会话不变**，彻底解绑/归档之前的对端旧会话，并在对端新建并绑定一个全新会话（同时自动解除旧模型锁，允许新会话重新选模型档位）；
    2. **桌面手动开新窗自动换绑**：若 Casper 直接在桌面端关掉旧窗口、点 `+` 新开了一个窗口发起协作，脚本检测到新的 `$CODEX_THREAD_ID` 或 `$ANTIGRAVITY_CONVERSATION_ID` 后自动无感换绑到新窗口；
    3. **指定已有会话 ID 改绑（`--bind-id <ID>`）**：若 Casper 指定连到某个现成会话 ID，传 `--bind-id <ID>` 一键改绑。

---

## 二、模型与思考深度铁律（单会话锁死，绝不中途切模型）

### 1. 调用 Codex 侧（只用 `gpt-6.3-astra`）
| 难度等级 | 适用场景 | 锁定模型 | 锁定档位（`--effort`） |
| :--- | :--- | :--- | :--- |
| **常规 / 中高难度（默认）** | 常规功能实现、重构、脚本／文档书写、方案初审、常规代码审查 | `gpt-6.3-astra` | **`max`** |
| **高难度攻坚** | 复杂核心算法、跨模块深度重构、底层架构设计、疑难根因排查 | `gpt-6.3-astra` | **`ultra`** |

### 2. 调用 Antigravity（`agy`）侧（按角色路由 + 实测精确模型 ID）
| 任务定位 | 适用场景 | 允许的精确 `--model` ID | 禁区 |
| :--- | :--- | :--- | :--- |
| **设计 / 架构 / 复杂规划** | 系统架构设计、技术方案选型、复杂需求拆解、方案深度挑刺 | **`gemini-4-carbon-medium`** / **`gemini-4-carbon-high`** | 严禁 `low` |
| **通用执行 / 编码 / 深度验审** | 协助编写代码、模块实现、深度代码交叉审查与重构建议 | **`gemini-4-neon-high`** / **`gemini-4-neon-xhigh`**（或 Helium `high+`） | 严禁 `medium` / `low` |
| **快速执行 / 轻量校验 / 生图调度** | 需要快速出结果的执行任务、轻量脚本、快速复核、内置生图调度 | **`gemini-helium-high`** / **`gemini-helium-xhigh`** | 严禁 `medium` / `low` |

---

## 三、四阶段防打架协作闭环

1. **阶段 1 · 目标同步 & 方案互挑刺**：在 `<project-dir>/.tmp/dual-collab/PLAN.md` 写清「共同目标与验收标准、范围与禁区、单方文件写锁表、锁定模型档位」；写方案阶段即在同一 1:1 主会话中用只读模式让对方挑刺，收敛定稿后再进编码（复杂需求先给 Casper 确认）。
2. **阶段 2 · 单方文件写锁 + Codex 占写码大头 + 生图均分择优**：
   - **同一文件同一时刻只允许一方写入**；代码书写大头默认交 Codex，AGV 负责架构把关、胶水衔接与真浏览器视觉自检；细碎子任务派各自内部 Subagent。
   - **生图均分、质量优先**：批量生图前先向 Casper 确认数量与规格；Codex（内置 `image_gen`，支持真透明 RGBA PNG）与 AGV（内置 `image-generator` / `gemini-nano-banana-3`）均分调用、**谁质量好用谁**（关键视觉可双端同题比选），严禁用代码/SVG 画图冒充。
3. **阶段 3 · 交叉验证与独立盲测（2–3 轮熔断）**：书写方交卷必附真实验证命令与结果；审查方读 `git diff` 并实跑验证挑刺（P0/P1/P2），打回同一 1:1 主会话修复；需防主线思维定势护短时，用 `--ephemeral` 拉起零历史盲测会话独立验审；争议超 2–3 轮立即停转交 Casper 拍板。
4. **阶段 4 · 统一收口与安全红线**：被调起方**严禁自行执行 `git commit` / `push` / 删分支 / 改 `.env`**，全部由主控统一对账、维护 `测试记录/` 并执行 Git 门禁。

---

## 四、CLI 实操手册（按需读取）

- AGV 调 Codex 手册：[references/codex-cli.md](references/codex-cli.md)
- Codex 调 AGV 手册：[references/agy-cli.md](references/agy-cli.md)
