---
name: dual-agent-collab
description: Use when collaborating between Antigravity (AGV) and Codex for medium-to-complex features, architecture design, plan cross-review, heavy code/asset generation, or adversarial code verification. Supports bidirectional invocation (AGV calling Codex CLI with gpt-6.3-astra max/ultra; Codex calling agy CLI with Carbon/Neon/Helium), shared goal locking, file write locks to prevent conflicts, and cross-checking. Do not force on trivial single-file edits.
---

# AGV ⇄ Codex 双脑对称协作规范（dual-agent-collab）

> 核心目标：让 **Antigravity（偏设计架构／全局把关／视觉自检）** 与 **Codex（偏执行书写大头／主力编码）** 围绕**同一份目标规划**双向协同、互相挑刺验证、彻底杜绝互相覆盖打架，且跨设备自动可用。

---

## 一、触发时机与防套娃熔断（第一步必做）

### 1. 什么时候启用
- **应当启用**：明确要求双模型协作／互相挑刺、中大型功能开发、方案与架构评审、复杂算法／跨模块重构、需要大段代码／脚本／文档／生图产出且希望独立交叉验审时。
- **不强行启用**：单文件小修小补、简单问答、纯查资料，直接由当前主控完成即可（避免无谓耗时）。

### 2. 身份判定与防套娃红线
动手前先判定当前运行宿主，**严禁调用自身 CLI 套娃**：
- **当前在 Antigravity / Cursor / Claude Code 中**：主控负责架构、规划、审阅与收口，通过 [references/codex-cli.md](references/codex-cli.md) 调用 **Codex CLI** 承担书写大头与反向挑刺（**禁止**套娃调 `agy -p`）。
- **当前在 Codex 中**（检测到 `$CODEX_SESSION_ID` 或 Codex 运行时）：主控负责主力执行，通过 [references/agy-cli.md](references/agy-cli.md) 调用 **AGV (`agy`) CLI** 做架构设计、方案评审、快速辅助任务或交叉挑刺（**禁止**套娃调 `codex exec`）。

### 3. 跨设备 CLI 自动探测（换电脑零配置）
调用前先运行本 Skill 自带的探测脚本，自动定位真实二进制路径（不依赖用户手动配 `PATH`）：
```bash
CODEX_BIN="$(bash ~/.agents/skills/dual-agent-collab/scripts/resolve-cli.sh codex)"
AGY_BIN="$(bash ~/.agents/skills/dual-agent-collab/scripts/resolve-cli.sh agy)"
```
若目标 CLI 未安装，立即如实告知缺失与官方安装方式，不静默假装已调用。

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
3. **双端 CLI 原生内置生图分工（均已实测跑通，免配 API Key）**：
   - **批量生图确认红线**：批量生图前必须先向 Casper 说明提示词、数量与规格，确认后再跑；严禁用 Python/PIL/SVG 代码画图冒充生图。
   - **Codex CLI 生图（主力／真透明底首选）**：`codex exec --approve-for-me` 内置 `image_gen`（`image_gen__imagegen`），**原生支持透明通道 RGBA PNG**（默认落盘 `~/.codex/generated_images/<session_id>/exec-*.png` 并复制到目标路径），优先负责 UI 图标、游戏精灵抠图与大头素材产出。
   - **AGV CLI 生图（Nano Banana 3／场景与插画）**：`agy -p` 内置 `image-generator` 子代理（调用 `gemini-nano-banana-3`），原生输出 `.jpg` 到 `~/.gemini/antigravity-cli/brain/<conv_id>/` 并复制到目标路径，适合场景背景、概念插画或与 Codex 双模型出图比选。
   - 任何生成的图片必须在回复与 `PLAN.md` 中登记最终绝对路径，并由审查方开图做视觉验收。
4. **同任务续跑**：同一任务后续修改统一沿用 `codex exec resume <session_id>` 或 `agy --conversation <id>`，复用上下文与 Prompt Cache，避免重复探索仓库。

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
