---
name: dual-agent-collab
description: Proactively use by DEFAULT (without waiting for the user to mention Codex or AGV) whenever implementing features, writing technical plans or architecture designs, refactoring across files, solving complex bugs/algorithms, or generating image assets. Orchestrates Antigravity (architecture/review) and Codex (heavy coding execution) with shared PLAN.md, file write locks, equal-split quality-first image generation, and mutual adversarial review. Skip only for Q&A, read-only lookups, or trivial under-20-line single-file tweaks.
---

# AGV ⇄ Codex 双脑对称协作规范（dual-agent-collab）

> 核心目标：让 **Antigravity（偏设计架构／全局把关／视觉自检）** 与 **Codex（偏代码书写与执行大头）** 围绕**同一份目标规划**双向协同、生图均分择优、互相挑刺验证、彻底杜绝互相覆盖打架，且跨设备自动可用。

---

## 一、触发时机与防套娃熔断（第一步必做）

### 1. 默认主动启用（严禁等用户提醒才调用）
- **默认主动触发**：只要用户提出**实现新功能、编写／评审技术方案与架构设计、跨文件重构、核心算法／复杂 Bug 攻坚、或生成视觉图片素材**，哪怕用户一句话都没提“Codex”或“AGV”，当前主控也**必须主动启用本 Skill 拉起另一端协同**，不得习惯性自己闷头单干。
- **仅以下轻量场景豁免单干**：纯问答／查资料、只读状态检查、单文件极小微调（<20 行文案／样式／配置小修且无接口或逻辑风险）、或用户明确说“这次不用双模型／你直接改”。

### 2. 身份判定与防套娃红线
动手前先判定当前运行宿主，**严禁调用自身 CLI 套娃**：
- **当前在 Antigravity / Cursor / Claude Code 中**：主控负责架构、规划、审阅与收口，通过 [references/codex-cli.md](references/codex-cli.md) 调用 **Codex CLI** 承担书写大头与反向挑刺（**禁止**套娃调 `agy -p`）。
- **当前在 Codex 中**（检测到 `$CODEX_SESSION_ID` 或 Codex 运行时）：主控负责主力执行，通过 [references/agy-cli.md](references/agy-cli.md) 调用 **AGV (`agy`) CLI** 做架构设计、方案评审、快速辅助任务或交叉挑刺（**禁止**套娃调 `codex exec`）。

### 3. 统一会话锁、桌面项目归属与缓存命中执行器（必用）
**严禁每轮裸调无 ID 的 CLI 命令另开新窗口**（会导致丢记忆、前缀缓存清零、且在对方软件里散落不可见）。所有跨端调用**统一走 `dual_session.py` 执行器**：
```bash
# AGV 调 Codex（自动挂入 Codex 桌面端对应项目、显示标题、锁死同一 Thread 吃满 ~99% 缓存）
python3 ~/.agents/skills/dual-agent-collab/scripts/dual_session.py codex-turn ...

# Codex 调 AGV（自动挂入 AGV 共享项目、常驻热服务、锁死同一 Conversation 吃满 ~85% 缓存）
python3 ~/.agents/skills/dual-agent-collab/scripts/dual_session.py agy-turn ...
```
- **持久化状态**：首轮自动将 `codex_thread_id` / `agy_conversation_id`、归属项目 ID、锁定模型与每轮缓存命中率落盘至 `<project-dir>/.tmp/dual-collab/<task-slug>/session.json`，后续所有轮次（方案挑刺 → 代码书写 → 审查返修 → 终验）**100% 在同一个 Session 内连续对话**。
- **自动匹配／新建项目与新建会话**：
  - **新建或指定项目**：若 Casper 指定了项目名（如“在某某新项目里开个会话”），传 `--project-name "<项目名>"`——已存在则归入该项目，**不存在则直接在对方软件中新建该独立项目**（不会被外层父目录吞并）；未指定项目名但目录也未注册时，同样自动以目录名新建项目。
  - **新建会话**：每个新 `--task <task-slug>` 首轮都会在目标项目下自动新建会话；若同一任务中途需要强制另开新会话（如阶段切换），传 `--new-session` 即可立即在该项目下新建全新会话。
  - **Codex 桌面端可见**：`codex-turn` 通过官方 `codex app-server` 创建 `source=vscode` 级交互会话并设置 `--title "[AGV协同] <任务标题>"`，直接在 **Codex 桌面端对应项目侧边栏**实时可见、可随时点开查看完整交流过程。
  - **AGV 可视化可见**：`agy-turn` 自动匹配／创建 `~/.gemini/config/projects/` 共享项目、开启后台热服务 `agy server start` 并绑定 `--project`；Casper 可随时通过 `agy --hub`（本地 `http://127.0.0.1:4400` Web 界面，注意只在内置浏览器打开，禁调外置浏览器）或 `agy agentview` 按项目查看完整多轮对话。

---

## 二、模型与思考深度铁律（单任务锁定，绝不中途切模型）

### 1. 调用 Codex 侧（只用 `gpt-6.3-astra`）
| 难度等级 | 适用场景 | 锁定模型 | 锁定档位（`model_reasoning_effort`） |
| :--- | :--- | :--- | :--- |
| **常规 / 中高难度（默认）** | 常规功能实现、重构、脚本／文档书写、方案初审、常规代码审查 | `gpt-6.3-astra` | **`max`** |
| **高难度攻坚** | 复杂核心算法、跨模块深度重构、底层架构设计、疑难根因排查 | `gpt-6.3-astra` | **`ultra`** |

- **铁律**：严禁使用非 `gpt-6.3-astra` 模型，严禁降级到 `max` 以下；**同一个任务（含续跑 `resume` 与返修）全程锁定同一模型与同一档位，不中途切换**。

### 2. 调用 Antigravity（`agy`）侧（按角色路由 + 实测精确模型 ID）
| 任务定位 | 适用场景 | 允许的精确 `--model` ID（`agy 1.6.2` 已实测） | 禁区 |
| :--- | :--- | :--- | :--- |
| **设计 / 架构 / 复杂规划** | 系统架构设计、技术方案选型、复杂需求拆解、方案深度挑刺 | **`gemini-4-carbon-medium`** / **`gemini-4-carbon-high`** | 严禁 `gemini-4-carbon-low` |
| **通用执行 / 编码 / 深度验审** | 协助编写代码、模块实现、深度代码交叉审查与重构建议 | **`gemini-4-neon-high`** / **`gemini-4-neon-xhigh`**（或 Helium `high+`） | 严禁 `medium` / `low` |
| **快速执行 / 轻量校验 / 生图调度** | 需要快速出结果的执行任务、轻量脚本、快速复核、内置生图调度 | **`gemini-helium-high`** / **`gemini-helium-xhigh`** | 严禁 `medium` / `low` |

- **铁律**：思考深度已在模型 ID 后缀中绑定，在允许区间内按任务难度灵活选定；**单个任务一旦定档，全程锁定同一模型 ID 不切换**（续跑用 `--conversation <id>`）。新版本可随时用 `"$AGY_BIN" models` 复核。

---

## 三、四阶段防打架协作闭环

### 阶段 1：目标同步 & 方案互挑刺（动手前必做）
1. 在项目临时目录创建共享契约：`.tmp/dual-collab/<task-slug>/PLAN.md`（确保 `.tmp/` 已入 `.gitignore`），写清 5 项内容：
   - **共同目标与完成标准**（一句话目标 + 可验证的客观验收标准）；
   - **范围边界与禁区**（明确哪些模块／文件禁止触碰）；
   - **分工与文件写锁表**（谁写哪些目录／文件、谁负责审查）；
   - **本任务锁定的模型与档位**（如 `Codex: gpt-6.3-astra @ max` / `AGV: gemini-4-carbon @ high`）；
   - **风险与未决歧义**。
2. **方案阶段互挑刺**：
   - 写方案时即拉对方以**只读模式**（Codex 用 `-s read-only`，AGV 用 `--mode plan`）评审 `PLAN.md`，重点挑刺：需求盲点、边界遗漏、过度设计、接口契约隐患、更优实现路径。
   - 吸收合理意见收敛出定稿 `PLAN.md`；复杂任务或涉及方向拍板时，先同步 Casper 确认后再进编码。

### 阶段 2：单方文件写锁 & Codex 占书写大头
1. **严格文件写锁**：同一批文件同一时刻**只允许一方写入**，严禁主控与协作者并发修改同一文件。
2. **书写分工**：
   - 功能实现、代码主力编写、测试脚本、长文档等**默认让 Codex 占大头**（`codex exec -s workspace-write`）；主控（AGV）专注架构纠偏、接口胶水、真浏览器视觉自检与最终把关。
   - 当主控为 Codex、需要 AGV 协助设计或写特定模块时，同样先在 `PLAN.md` 划清文件归属，再调用 `agy -p` 独立完成，不交叉抢写。
3. **双端 CLI 原生内置生图分工（均分调用、质量优先，免配 API Key）**：
   - **批量生图确认红线**：批量生图前必须先向 Casper 说明提示词、数量与规格，确认后再跑；严禁用 Python/PIL/SVG 代码画图冒充生图。
   - **均分与择优原则**：生图**不强制某一方占大头**，Codex（内置 `image_gen`）与 AGV（内置 `image-generator` / `gemini-nano-banana-3`）均可灵活均分调用，**谁出图质量好、质感更贴合当前需求就用谁**；关键主视觉／核心资产可让双端同题各出一版，肉眼对比挑刺后择优录用。
   - **格式互补提示**：需**原生真透明通道 RGBA PNG**（如免抠 UI 图标／精灵贴图）时 Codex `image_gen` 更省事；重光影构图、插画质感、海报／背景原画等场景两边均可出图择优（AGV 原生输出 `.jpg`，按需转格式或二次抠图）。
   - 任何生成的图片必须在回复与 `PLAN.md` 中登记最终绝对路径，并开图做视觉质量验收。
4. **同任务单 Session 到底（严禁重开会话丢缓存）**：同一任务从方案挑刺、主力编码到返修验收，必须保持同一个 `--task <task-slug>` 调用 `dual_session.py`，脚本会自动续跑同一会话并锁死首轮模型／档位（实测第 2 轮起前缀缓存命中率 Codex ~99.8%、AGV ~85.2%），并在向 Casper 汇报时附上会话标题与缓存命中摘要。

### 阶段 3：互相验证与对抗挑刺（带轮次熔断）
1. **交付必须带证据**：书写方交卷时必须列出「改动文件 + 实际执行的验证命令与输出」，不得只口头宣称完成。
2. **交叉挑刺**：
   - 审查方必须读取真实 `git diff` 并独立运行定向验证（前端改动由 AGV 做真浏览器视觉自检），按 **阻塞（P0）／重要（P1）／建议（P2）** 输出挑刺清单；
   - 发现 P0/P1 问题直接发回同一协作者 session 修复并重验；
   - 主控自己动手写的核心代码或方案，也应丢给对方只读模式反向挑刺。
3. **2–3 轮熔断机制**：同一问题互审不超过 **2–3 轮**；若双方仍有根本分歧或遇环境阻塞，立即停止空转，汇总双方论据与实测输出交 Casper 拍板。

### 阶段 4：统一收口与安全红线
- **严禁协作者擅自执行 Git 写操作**：传给 Codex / AGV 的提示词中必须显式写明「禁止执行 `git commit`、`git push`、删分支、改 `.env`、删除用户数据或修改范围外文件」。
- **统一对账**：最终由主控整理改动文件、真实验证结果、产物路径与剩余风险，并按 Casper 全局规则维护 `测试记录/` 与执行 Git 门禁。

---

## 四、CLI 实操手册（按需读取）

- 调用 Codex CLI 时读取：[references/codex-cli.md](references/codex-cli.md)
- 调用 Antigravity (`agy`) CLI 时读取：[references/agy-cli.md](references/agy-cli.md)
