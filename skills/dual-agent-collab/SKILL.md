---
name: dual-agent-collab
description: Orchestrates Antigravity (architecture/review) and Codex (heavy coding execution) using a strict 3-tier triage — (1) single-agent direct execution for Q&A, small features, configs, themes, and minor tweaks; (2) ephemeral auto-archived background calls (--ephemeral) for quick second-opinion checks, single image-gen comparisons, or blind QA without cluttering the sidebar; (3) persistent 1:1 Desktop-visible paired sessions ONLY for formal engineering projects, multi-module features, architecture designs, deep refactors, or complex bugs. Enforces project-to-project vs chat-to-chat parity (never creating garbage projects from scratch dirs) and inherits main conversation titles.
---

# AGV ⇄ Codex 双脑对称协作规范（dual-agent-collab）

> 核心原则：**按体量三档分级，拒绝杀鸡用牛刀、拒绝乱建垃圾项目、拒绝拿子步骤乱起会话名。** 重型业务工程在双端桌面侧栏维持**唯一 1 对 1 常驻主搭档**（吃满 85%–99.8% 缓存）；顺手借脑快检一律走 `--ephemeral` 后台无痕归档；日常独立小活单端直接干完。

---

## 一、三档分级路由、「项目对项目／散聊对散聊」与标题维度铁律

### 1. 三档分级路由（动手前先判档，严禁小活乱开常驻窗口！）
| 档位 | 适用场景 | 执行方式（铁律） | 前端侧栏表现 |
| :--- | :--- | :--- | :--- |
| **第 1 档 · 单端直出（免联动）** | 问答／检索、只读排查、单文件微调，以及**日常单点小功能、小脚本、本地配置、主题／美化包小创作、局部小 Bug** | **当前端自己直接完成交付**，不建 `PLAN.md`，不调另一端 | 零新增项目、零新增对话 |
| **第 2 档 · 后台无痕快调（`--ephemeral`）** | 小任务里想**顺手让另一端冷眼审一下配色／文案／局部设计**、**单次生图质量比选**、**独立零先验盲测**、或跨模型档位快活 | **必须加 `--ephemeral`**，想调就调一下，拿回结论即自动归档 | **完即自动归档隐藏**，不在前端留绑定会话、不建项目 |
| **第 3 档 · 桌面 1:1 常驻配对（`primary`）** | **正式业务工程仓库的中大型功能开发、系统架构方案、跨模块重构、核心算法与疑难攻坚**，或 Casper 明确要求建跨端配对会话 | 免提醒主动建立并全程复用项目唯一 **1 对 1 常驻会话**（细碎杂活派各自内部 Subagent） | 双端桌面侧栏 1:1 常驻可见、连续复用高缓存 |

### 2. 「项目对项目、散聊对散聊」与主对话标题维度（严禁建 `c` / `scratch` 垃圾项目！）
所有跨端调用**必须通过 `dual_session.py` 执行**：
- **正式项目 ⇄ 正式项目，普通散聊 ⇄ 普通散聊（代码级硬约束）**：
  - **发起方在正式项目内**（如 AGV 的 `📁 二期项目`，或 Codex 顶部「项目」栏已注册的工程项目）：脚本才在另一端匹配或自动镜像同名项目并原样绑定文件夹；
  - **发起方在无项目普通散聊**（如 Codex「最近」里的普通聊天、默认临时目录 `~/Documents/Codex/YYYY-MM-DD/c`，或 AGV `Conversations` 项目外散聊）：**严禁传 `--project-name` 乱建项目**！脚本自动将会话落到对方的**普通对话区**（AGV `Conversations` / Codex `最近`），**绝不拿 `c`、`scratch` 等目录名在侧边栏新建垃圾项目**！
- **会话标题必须对齐「主对话维度」（默认省略 `--title` 自动同名继承）**：
  - 常驻 1:1 会话代表的是**两条主对话的配对**（例如主对话叫 `查找 Codex 图表美化包` 或 `图纸复核项目`）：调用 `dual_session.py` 时**默认省略 `--title`**，脚本会自动从 `~/.codex/session_index.jsonl` 或 AGV 桌面桥接读取当前主对话标题并在对方创建**同名对话**；
  - **严禁拿中途某一小步的子话题（如 `月下黑猫主题`、`接口字段检查`）传给 `--title` 去命名顶层常驻会话**！仅在 Casper 明确指定新会话名称或 `--ephemeral` 临时盲测时才传 `--title`。
- **双向互认、随时换绑与禁浏览器红线**：
  - **弃旧换新（`--new-session`）**：保留本端不变，自动将对端旧会话（含跨项目旧会话）归档隐藏并在目标位置新建绑定全新会话；桌面点 `+` 开新窗也会自动无感换绑；`--bind-id <ID>` 可改绑指定会话。
  - **硬性禁令**：**严禁启动任何浏览器标签页（`cua.createBrowserTab` / Chrome）、Computer Use 屏幕点击或手动起 `agy --hub` 网页去改会话标题或点界面**；**严禁在同一轮同步子进程内反向套娃回调正在等待你的父会话**。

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
| **快速执行 / 轻量校验 / 生图调度** | 快速校验、轻量顺手快审（配合 `--ephemeral`）、内置生图调度 | **`gemini-helium-high`** / **`gemini-helium-xhigh`** | 严禁 `medium` / `low` |

---

## 三、第 3 档正式工程四阶段防打架闭环

**只读评审不重复确认。** 复用 Casper 已授权的项目、配对会话、资料范围和用途。向 AGV 发送前按[评审范围](references/agy-cli.md#review-scope)核对并脱敏。自动审批独立生效，拒绝后停止该外发，改在本地复核并汇报，不循环索要授权。

1. **阶段 1 · 目标同步 & 方案互挑刺**：在 `<project-dir>/.tmp/dual-collab/PLAN.md` 写清「共同目标与验收标准、范围与禁区、单方文件写锁表、锁定模型档位」，在同一 1:1 主会话中只读互挑刺定稿（复杂需求先给 Casper 确认）。
2. **阶段 2 · 单方文件写锁 + Codex 占写码大头 + 生图均分择优**：同一文件同一时刻只允许一方写入；代码书写大头默认交 Codex，AGV 负责架构把关与真浏览器视觉自检；生图在 Codex（`image_gen` 透明 RGBA PNG）与 AGV（`image-generator` / Nano Banana 3）间均分择优（单次生图比选走 `--ephemeral`，严禁代码/SVG 画图冒充）。
3. **阶段 3 · 交叉验证与独立盲测（2–3 轮熔断）**：书写方交卷附实测命令结果，审查方读 `git diff` 实跑挑刺（P0/P1/P2）打回同一 1:1 主会话修复；需防护短时用 `--ephemeral` 零历史独立盲测；争议超 2–3 轮停转交 Casper 拍板。
4. **阶段 4 · 统一收口与安全红线**：被调起方**严禁自行执行 `git commit` / `push` / 删分支 / 改 `.env`**，全部由主控统一对账、维护 `测试记录/` 并执行 Git 门禁。

---

## 四、CLI 实操手册（按需读取）

- AGV 调 Codex 手册：[references/codex-cli.md](references/codex-cli.md)
- Codex 调 AGV 手册：[references/agy-cli.md](references/agy-cli.md)
