---
name: dual-agent-collab
description: Proactively use by DEFAULT (without waiting for the user to mention Codex or AGV) whenever implementing features, writing technical plans or architecture designs, refactoring across files, solving complex bugs/algorithms, or generating image assets. Orchestrates Antigravity (architecture/review) and Codex (heavy coding execution) via a strict 1:1 persistent Desktop-visible project session pair, bidirectional project/folder mirroring, file write locks, equal-split quality-first image generation, internal subagents for small chores, and ephemeral auto-archived sessions for blind QA. Skip only for Q&A, read-only lookups, or trivial under-20-line single-file tweaks.
---

# AGV ⇄ Codex 双脑对称协作规范（dual-agent-collab）

> 核心目标：让 **Antigravity（偏设计架构／全局把关／视觉自检）** 与 **Codex（偏代码书写与执行大头）** 围绕**同一份目标规划**在 **双端桌面侧栏均直接可见的唯一 1 对 1 主搭档会话** 中持续协同（吃满 85%–99.8% 缓存）、双向自动镜像项目与绑定文件夹、生图均分择优、互相挑刺验证、彻底杜绝乱开窗口与互相覆盖打架。

---

## 一、默认主动触发、1:1 会话拓扑与防绕路铁律

### 1. 默认主动启用（严禁等用户提醒才调用）
- **默认主动触发**：只要用户提出**实现新功能、编写／评审技术方案与架构设计、跨文件重构、核心算法／复杂 Bug 攻坚、或生成视觉图片素材**，无需用户点名“Codex”或“AGV”，当前主控**必须主动启用本 Skill 拉起另一端协同**，不得习惯性闷头单干。
- **轻量豁免**：纯问答／查资料、只读状态检查、单文件极小微调（<20 行且无接口或逻辑风险）、或用户明确说“这次不用双模型”。

### 2. 1:1 主搭档拓扑 + 杂活走内部子智能体 + 3 类临时盲测（铁律）
**严禁每做一小步就换名字跨端新开顶层 Session 刷屏！** 统一遵守 **Hub-and-Spoke（1:1 主干 + 内部分支）** 拓扑：
- **主干严格 1 对 1（默认 `--slot primary`）**：一个项目／大里程碑只维持 **唯一 1 对跨端主协作会话**（不传自定义 `--slot`，全程复用 `<project-dir>/.tmp/dual-collab/primary/session.json`），从方案挑刺、主力编码到返修验收都在这 1 对会话里连续聊，保持上下文记忆连贯与 85%–99.8% 缓存命中。
- **细碎杂活一律走各自内部 Subagent**：扫几十个文件、查日志、局部单测、网页自检等碎活，**由 AGV 或 Codex 各自委派自己的内部子智能体（Subagent）完成**，只把精炼结论汇回主会话，**严禁为小杂活跨端新开顶层 Session**。
- **仅限 3 类场景允许加 `--ephemeral` 开一次性临时辅会话（跑完自动归档，绝不占桌面侧边栏）**：
  1. **独立盲测／零先验盲审**：需要隔离主会话讨论历史、防止顺着前文护短时（如新玩家冷启动盲玩、漫剧陌生人盲看因果、终稿冷眼挑刺）；
  2. **跨模型档位快活**：如主会话锁了 Carbon 做架构评审，中途需临时找 Helium 跑一批快活／生图且不想破坏主线缓存；
  3. **物理隔离双目录并行施工**：赶时间需同时写两个完全互不依赖的隔离目录。

### 3. 双端桌面项目侧栏原生直达、自动镜像与换绑（统一走 `dual_session.py`）
所有跨端调用**必须且只能通过 `dual_session.py` 执行**（严禁手拼裸 `agy` 或 `codex` CLI 创建/改名会话）：
- **双端桌面侧栏原生直达（彻底告别 CLI 孤岛与 `/plan` 前缀）**：
  - **AGV 调 `codex-turn`**：自动经 `codex app` + `codex app-server` 在 **Codex 桌面顶部「项目」栏**对应项目下创建/续聊原生可见会话；
  - **Codex 调 `agy-turn`**：默认强制经本机 `dual-collab-bridge` 插件常驻 Sidecar（`~/.gemini/antigravity/dual-collab-bridge.sock`）直连 Antigravity 桌面端 `ConversationService` + `agentapi send-message --as-user`，直接在 **AGV 桌面左侧项目栏（如 `📁 二期项目`）下创建/续聊干净标题会话（无 `/plan` 前缀）**，并在回读确认真实 `projectId` 与标题后落盘；若桌面桥接未在线将直接明确报错拦截（除非无头环境显式传 `--cli-only`），绝不静默落回不可见的独立 CLI 库。若 `session.json` 旧记录还是以前落在独立 CLI 库的不可见会话，跑一轮 `agy-turn` 会在**新桌面会话创建成功并落盘后自动清理退役旧 CLI 会话**。
- **跨项目跳转与实时改名**：
  - 跳指定项目：传 `--project-name "<目标项目名>"`（如 `--project-name "二期项目"`，已有则自动跳过去，不存在则配合 `--project-dir` 在对方桌面端自动新建同名项目并原样绑定全部文件夹）；
  - 指定或修改会话标题：直接传 `--title "<干净中文标题>"`（如 `--title "图纸复核项目"`），脚本直接通过原生 RPC 写入或更新桌面侧栏标题。
- **双向互认与弃旧换新（绝不出现一链多）**：
  1. **弃旧换新（`--new-session`）**：保留本端当前会话不变，自动将对端旧会话置为 `archived` 归档解绑，并在对端目标项目下新建绑定全新会话（同时允许重选模型档位）；
  2. **桌面手动新开窗口自动换绑**：若用户在任一端桌面点 `+` 新开窗口发起协作，脚本检测到新的 `$CODEX_THREAD_ID` 或 `$ANTIGRAVITY_CONVERSATION_ID` 后自动换绑；
  3. **显式绑定已有会话（`--bind-id <ID>`）**：直接改绑到指定已有桌面会话 ID。
- **硬性禁令（违者视为严重事故）**：
  - **严禁启动任何浏览器标签页（`cua.createBrowserTab` / Chrome / Playwright）、Computer Use 屏幕点击、或手动拉起 `agy --hub` 网页去改会话标题、查会话列表或人工点界面**！改标题、换项目、换绑会话一律只传 `dual_session.py` 的 `--title`、`--project-name`、`--new-session`、`--bind-id`。
  - **严禁同轮同步反向套娃死锁**：当本端正在被另一端通过 `dual_session.py` 同步调用时，直接在当前标准输出给出评审/执行结果返回给调用方即可，严禁在同一轮子进程里反向回调正在等待你的那个父会话。

---

## 二、模型与思考深度铁律（单会话锁死，绝不中途切模型）

### 1. 调用 Codex 侧（只用 `gpt-6.3-astra`）
| 难度等级 | 适用场景 | 锁定模型 | 锁定档位（`--effort`） |
| :--- | :--- | :--- | :--- |
| **常规 / 中高难度（默认）** | 常规功能实现、重构、脚本／文档书写、方案初审、常规代码审查 | `gpt-6.3-astra` | **`max`** |
| **高难度攻坚** | 复杂核心算法、跨模块深度重构、底层架构设计、疑难根因排查 | `gpt-6.3-astra` | **`ultra`** |

### 2. 调用 Antigravity（`agy-turn`）侧（按角色路由 + 实测精确模型 ID）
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
   - **生图均分、质量优先**：批量生图前先向 Casper 确认数量与规格；Codex（内置 `image_gen`，支持真透明 RGBA PNG）与 AGV（内置 `image-generator` / `gemini-nano-banana-3`）均分调用、**谁质量好用谁**，严禁用代码/SVG 画图冒充。
3. **阶段 3 · 交叉验证与独立盲测（2–3 轮熔断）**：书写方交卷必附真实验证命令与结果；审查方读 `git diff` 并实跑验证挑刺（P0/P1/P2），打回同一 1:1 主会话修复；需防主线护短时用 `--ephemeral` 拉起零历史盲测会话独立验审；争议超 2–3 轮立即停转交 Casper 拍板。
4. **阶段 4 · 统一收口与安全红线**：被调起方**严禁自行执行 `git commit` / `push` / 删分支 / 改 `.env`**，全部由主控统一对账、维护 `测试记录/` 并执行 Git 门禁。

---

## 四、CLI 实操手册（按需读取）

- AGV 调 Codex 手册：[references/codex-cli.md](references/codex-cli.md)
- Codex 调 AGV 手册：[references/agy-cli.md](references/agy-cli.md)
