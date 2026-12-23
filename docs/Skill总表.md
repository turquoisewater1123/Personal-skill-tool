# Skill 总表

*最后更新：2026-12-23*  
*维护规则：所有 Skill 以 `/Users/zzk/项目/Personal-skill-tool/`（`git@github.com:turquoisewater1123/Personal-skill-tool.git`）为单一真源，增改删后通过 `scripts/sync.sh` 实体同步至全部本地 Coding 工具，并同步更新本表。*

## 一、目录约定

| 用途 | 路径 | 说明 |
| :--- | :--- | :--- |
| Git 单一真源仓库 | `/Users/zzk/项目/Personal-skill-tool/` | 统一维护 `AGENTS.md`、`skills/`、`scripts/` 与 `archive/` |
| 共享运行源（含 Antigravity） | `/Users/zzk/.agents/skills/` | 由 `sync.sh` 实体同步，Antigravity 直接挂载读取 |
| Cursor 读取目录 | `/Users/zzk/.cursor/skills/` | 由 `sync.sh` 实体同步 |
| Claude Code 读取目录 | `/Users/zzk/.claude/skills/` | 由 `sync.sh` 实体同步 |
| Codex 读取目录 | `/Users/zzk/.codex/skills/` | 由 `sync.sh` 实体同步，**严禁 symlink** |
| 全局 `AGENTS.md` | `~/.agents/AGENTS.md`、`~/.codex/AGENTS.md`、`~/.claude/CLAUDE.md`、`~/.gemini/config/GEMINI.md`、`~/.gemini/GEMINI.md` | 由 `sync.sh` 自动备份旧文件后实体同步 |
| 公共契约目录 | `/Users/zzk/项目/公共契约/` | 存放跨项目公共规范与本总表 |

## 二、公共契约文件

| 文件 | 用途 |
| :--- | :--- |
| `/Users/zzk/项目/公共契约/Skill总表.md` | 记录所有统一管理的 skill、用途、路径、同步状态（与 `Personal-skill-tool/docs/Skill总表.md` 同步） |
| `/Users/zzk/项目/公共契约/结构化日志/结构化日志公共契约-v1.md` | 跨项目结构化日志通用治理规则 |
| `/Users/zzk/项目/公共契约/结构化日志/结构化日志项目表.md` | 已接入结构化日志治理的项目注册表 |
| `/Users/zzk/项目/公共契约/结构化日志/项目/*.md` | ANPING、BridgeCap、地系梁、隧道破碎带、Algorithm Service、桥梁标高图纸复核的项目级日志维护 |

## 三、同步规则

- 新增或更新 skill 时，先在 `Personal-skill-tool/skills/` 修改，再执行 `python3 scripts/validate.py` 与 `bash scripts/sync.sh`。
- 所有工具目录一律使用实体文件（Codex 严禁 symlink）。
- 写完或更新本总表后必须读盘自检，确认改动真实落盘。
- 除 `Personal-skill-tool` 私有仓库（通过脱敏与校验后可直接提交推送 `main`）及个人游戏仓库（`turquoisewater1123/*`，正式上线前通过验证后可自动走完常规提交推送、同源服同步与小游戏开发版上传）外，其余业务仓库一律不得自动执行 `git commit`、`git push`、merge 或创建 PR，必须等用户明确发起并确认。
- Skill 清单按来源分为「用户自主引导设计」和「开源或外部引入」两区。

## 四、用户自主引导设计 Skill（22 个现役 + 1 个已无损并入全局 `AGENTS.md`）

| # | Skill | 功能 | 典型触发场景 | 仓库主路径 | 同步状态 / 来源备注 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `algorithm-rule-governance` | 管理算法规则、阈值、兜底逻辑，防止样例补丁和无界黑名单 | OCR/CV/解析/评分算法新增规则或调阈值 | `skills/algorithm-rule-governance` | 全端实体同步；用户算法规则治理标准 |
| 2 | `confirming-git-operations` | 在提交、推送、合并、PR 等 git 状态变更前确认用户授权 | 即将执行 commit/push/merge/rebase/PR/删分支 | `skills/confirming-git-operations` | 全端实体同步；用户硬安全门禁（2026-12-16 明确个人游戏仓库 `turquoisewater1123/*` 正式上线前固定发版闭环免二次确认） |
| 3 | `execution-artifact-reporting` | 管理临时产物、图片展示、日志/报告路径、`.tmp/handoffs/` 交接与完成对账 | 任务生成图片、报告、日志、临时输出 | `skills/execution-artifact-reporting` | 全端实体同步；2026-12-01 补充 `.tmp/handoffs/` 阶段交接说明 |
| 4 | `feature-implementation-test-record` | 写代码同步维护「实现与测试记录」MD；默认放最小项目 `测试记录/` 且不提交 | 改代码、实现功能、修 bug、重构 | `skills/feature-implementation-test-record` | 全端实体同步；2026-12-01 瘦身：模板拆入 `references/record-template.md`，增加极小改动豁免，硬规则 100% 保留 |
| 5 | `gitignore-project-hygiene` | 主动治理 `.gitignore` 与工程卫生（`.DS_Store`、`.env`、`.gitnexus/`、`测试记录/`、`docs/`、`tests/`） | 整理提交边界、发现本地脏产物或编辑 `.gitignore` | `skills/gitignore-project-hygiene` | 全端实体同步；用户 `.gitignore` 治理规范 |
| 6 | `lark-cli` | 飞书 / Lark 统一 CLI 入口与路由规范，强制飞书链接与操作走 `lark-cli` 并按需加载内置 25 个子技能 | 任何 `*.feishu.cn` / `*.larksuite.com` 链接、云文档/Wiki/表格/云盘/消息/日历/任务/审批操作 | `skills/lark-cli` | 全端实体同步；2026-12-08 按 Casper 规则新建，路由至本机 `@larksuite/cli` |
| 7 | `maintainable-code-architecture` | 通用代码工程质量规范（功能子包、600 行拆分、中文 Google 风格 docstring、普通 logger 门禁、结构化日志触发） | 实现/重构代码、拆包、改 public API、超 600 行、加日志/依赖/并发 | `skills/maintainable-code-architecture` | 全端实体同步；用户工程质量规范 |
| 8 | `maintaining-skill-registry` | 维护 Skill 真源仓库、跨工具同步状态与本总表 | 新增、修改、同步、删除、校验 skill | `skills/maintaining-skill-registry` | 全端实体同步；2026-12-01 升级接入 `Personal-skill-tool` 与 `sync.sh` |
| 9 | `python-environment-governance` | 审计 Python 解释器与依赖声明（Conda/venv/uv），设置文件与环境双确认门 | 创建、固定或调整 Python 环境与依赖清单 | `skills/python-environment-governance` | 全端实体同步；用户 Python 环境治理规范 |
| 10 | `readable-multimodal-prompt` | 规范纯文本及多模态 Prompt 的完整可读正文与示例配对 | 写、改、优化或整理 Prompt／提示词 | `skills/readable-multimodal-prompt` | 全端实体同步；用户唯一正式 Prompt 编写规范 |
| 11 | `software-copyright-materials` (`chinese-copyright-application`) | 生成中国软件著作权申请材料（登记表、前后各 30 页源码、说明书） | 申请软著、生成软著材料 | `skills/software-copyright-materials` | 全端实体同步；业务型个人 skill |
| 12 | `structured-logging-governance` | 生产结构化日志治理执行规范，联动结构化日志公共契约与项目登记表 | 新增/修改/验证结构化日志、任务日志、进度事件 | `skills/structured-logging-governance` | 全端实体同步；用户结构化日志治理标准 |
| 13 | `test-and-verification-governance` | 防止代码变更偷懒不测，治理临时与持久化测试归属及 `tests/` 结构 | 改代码决定验证方式、写测试或组织 `tests/` | `skills/test-and-verification-governance` | 全端实体同步；用户测试治理规范 |
| 14 | `game-dev-workbench` | 通用游戏研发工具台（独立动作/特效审片台模板、蒙特卡洛经济/抽卡仿真脚本、微信/抖音零 DOM 与包体体检脚本） | 调游戏视觉/特效/换装、校准经济与抽卡曲线、小游戏包体体检 | `skills/game-dev-workbench` | 全端实体同步；2026-12-06 逆向沉淀自独立游戏研发实战 |
| 15 | `hit-game-patterns` | 爆款游戏核心循环、留存钩子与商业化模式库（支持持续追加爆款拆解卡片） | 游戏立项、玩法微创新、留存诊断、商业化定型 | `skills/hit-game-patterns` | 全端实体同步；2026-12-06 首批收录微信 5 款百小时小游戏 + 潜行休闲 IAA 模板 |
| 16 | `plannotator` | 通过本机 `plannotator` CLI 在浏览器中对文档、目录、网页或代码 Diff/PR 进行划词批量批注并自动回传修改 | 浏览器批注、划词审文档、审阅代码改动、PR 审查与批量修改反馈 | `skills/plannotator` | 全端实体同步；2026-12-11 按 Casper 工作流新建，路由至本机 `plannotator`（`--minimal` 纯二进制） |
| 17 | `casper-tech-doc` | 个人项目技术文档写作、SVG 转高清 PNG 配图与评审收口规范（去 AI 味与正向确定性陈述句、选型实查核实、飞书面向人读方案与本地实现细则分层、统一 SVG 转 2x PNG 插图、务实架构五问与评审三分类对账） | 写或改技术架构设计、系统改造方案、数据协议规范、技术评审回应与飞书架构文档 | `skills/casper-tech-doc` | 全端实体同步；2026-12-18 升级正向确定性句式、选型实查红线、飞书 SVG 转 2x PNG 上传及受众分层规范 |
| 18 | `weekly-work-report` | 个人周报整理与双端归档规范（跨工具全源采集、过滤游戏与个人工具链、去重防重复、去 AI 味五列表格、飞书 `lark-cli` 与本地累计文件同步） | 编写/更新/自动生成工作周报 | `skills/weekly-work-report` | 全端实体同步；2026-12-11 从周报实战与交接规范沉淀 |
| 19 | `meeting-minutes` | 会议纪要、逐字稿与周 Todo 写作归档规范（先查材料再提问、多轮可点选追问闭环、文档分流、事实与措辞红线、Delay 重算及本地/飞书 `lark-cli` 双端回读） | 写或改会议纪要、抠逐字稿、整理领导沟通稿/周 Todo、同步飞书 Wiki 与 SRT 附件 | `skills/meeting-minutes` | 全端实体同步；2026-12-11 从多轮会议纪要实战与交接习惯沉淀 |
| 20 | `google-ai-ultra-toolkit` | Google AI Ultra 20x 媒体与算力调度总纲（总-分 4 板块：`image-gen` 生图、`video-gen` 视频、`audio-and-compute` 音乐 BGM/配音/Colab+30TB、`billing-and-sharing` 计费与共享） | 查全套谷歌媒体/算力额度、零额外扣费生图/视频/BGM音乐/配音、Google Flow/Flow Music、Colab 算力规划、推荐第三方插件前核对已有资产 | `skills/google-ai-ultra-toolkit` | 全端实体同步；2026-12-12 按 Casper 总分结构精简为 4 大生产力板块，已无损整合原 `google-web-image-gen` |
| 21 | `novel-manju-studio` | 小说与 AI 漫剧双轨总控规范（协同 `short-drama-write`＋`visual-video-director`＋`short-drama-assets`＋`short-drama-review`；单事件因果完备、真实尾帧压首帧 Last-Frame Chaining + Action-Delta、画面 100% AI 原生零后期黑框贴纸、抽帧＋直听双检、随手清回收站） | 创作或审核小说＋AI 漫剧跨媒介项目、单事件尾帧接力实拍、资产锁版与连戏审查 | `skills/novel-manju-studio` | 全端实体同步；2026-12-20 瘦身重构：废弃后期黑框贴字与强塞王炸打卡，升级真实尾帧压首帧接力与陌生人盲看因果门禁 |
| 22 | `dual-agent-collab` | AGV ⇄ Codex 双脑对称协作规范（**免提醒默认主动触发 + 双端桌面侧栏原生可见的严格 1:1 主会话拓扑**：每项目默认锁死唯一 `primary` 1:1 主搭档会话吃满 85%~99.8% 缓存，细碎杂活走各自内部 Subagent，仅独立盲测/跨模型快活/双线并行三类场景用 `--ephemeral` 跑完自动归档；支持双向项目名与绑定文件夹自动镜像、Codex 顶部项目栏原生注册、以及通过 `dual-collab-bridge` 插件 Sidecar 直连 AGV 桌面左侧项目栏创建/续聊干净无 `/plan` 前缀会话；代码级锁死 `gpt-6.3-astra` `max`/`ultra` 与 AGV Carbon `medium+`/Neon/Helium `high+` 不切模型） | **默认主动触发**（无需点名）：实现功能、写技术方案/架构设计、跨文件重构、复杂排障、视觉生图或独立盲测时自动双脑联动（仅 <20 行极小微调或纯问答豁免） | `skills/dual-agent-collab` | 全端实体同步；2026-12-23 新增 `antigravity/plugins/dual-collab-bridge` 桌面原生会话桥接 Sidecar + `codex app` 桌面顶部项目栏原生注册，双端桌面左栏 1:1 可见并封禁浏览器改名绕路 |

> **已无损合并至全局 `AGENTS.md`（1 个）**：`markdown-write-selfcheck`（原 12 行）已直接升格为 `AGENTS.md` 第 4 节常驻条款「写/改完任意 `.md` 后立即读盘核对」，原文件保留于 `archive/markdown-write-selfcheck`。

## 五、开源或外部引入 Skill（30 个现役）

| # | Skill | 功能 | 典型触发场景 | 仓库主路径 | 同步状态 / 来源备注 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `project-init` | 从零初始化长期维护正式项目的目录骨架、`.gitignore` 与三份根文档模板（`AGENTS.md`/`README.md`/`ROADMAP.md`） | 从零新建长期维护项目 | `skills/project-init` | 全端实体同步；2026-12-01 吸收自 `agents-config-kit/rules/project-init.md` 并深度适配本地 `docs/`/`测试记录/`/`tests/` 规范 |
| 2 | `gitnexus` | GitNexus 统一工作流（8 合 1 路由：CLI 索引、接入、探索、排障、影响面、重构、PR 审查、总览） | 使用 GitNexus 建索引、查调用链、影响分析或 PR 审查 | `skills/gitnexus` | 全端实体同步；2026-12-01 由原 8 个 `gitnexus-*` 合并为 1 个，子指南存于 `references/`；保留 `npx --no-install` 与 `--skip-agents-md` 补丁 |
| 3 | `douyin-ide` | 使用 `douyinide` CLI 完成抖音开发者工具编译、预览、上传与模拟器调试 | 打开抖音项目、编译、扫码预览、上传、模拟器交互 | `skills/douyin-ide` | 全端实体同步；2026-12-01 补齐跨端同步与总表登记 |
| 4 | `dashiai-ppt` | 生成可浏览器编辑并导出 PPTX/PDF 的网页 PPT | 制作可编辑网页 PPT / 演示文稿 | `skills/dashiai-ppt` | 全端实体同步；外部引入 `chuspeeism/dashi-ppt-skill`；2026-12-01 从 Codex 迁入统一真源 |
| 5 | `decision-log` | 记录 AI 辅助开发中的关键人工决策、理由、备选方案与影响 | 记录架构选择、技术路线、产品取舍 | `skills/decision-log` | 全端实体同步；外部引入 `wenboxia/decision-log` |
| 6 | `dependency-guard` | 安装/升级第三方依赖前扫描供应链风险、投毒、可疑维护者与替代方案 | 新增/升级 npm、pip、MCP、plugin 等依赖前 | `skills/dependency-guard` | 全端实体同步；外部引入 `aptratcn/skill-dependency-guard` |
| 7 | `frontend-design` | 新建或重塑前端界面时提供高辨识度视觉设计指导 | 创建网页、React/Vue 界面、重做 UI | `skills/frontend-design` | 全端实体同步；Anthropic 官方 `frontend-design` |
| 8 | `github-release` | 基于 git diff/tag 生成分类 Release Notes，显式确认后发布 Release | 生成 release notes / changelog / 准备发版 | `skills/github-release` | 全端实体同步；外部引入 `johankitti/github-release-skill` |
| 9 | `markdown-to-word-textutil` | macOS 下用 `textutil` 将 Markdown 转为 `.doc` / `.docx` | `.md` 转 Word 交付物 | `skills/markdown-to-word-textutil` | 全端实体同步；外部引入（来源待确认） |
| 10 | `mcp-builder` | 创建高质量 MCP Server（Python FastMCP / Node MCP SDK） | 构建 MCP server 封装外部 API 或本地工具 | `skills/mcp-builder` | 全端实体同步；Anthropic 官方 `mcp-builder` |
| 11 | `repo-cartographer` | 快速梳理陌生仓库架构、入口、数据流与低风险修改路径 | 接手陌生仓库、改代码前定位入口 | `skills/repo-cartographer` | 全端实体同步；外部引入 `tieJason/codex-skill-repo-cartographer` |
| 12 | `smart-screenshot-qa` | 结合 DOM、局部缩放与整页截图做高效前端视觉 QA | 浏览器视觉 QA、响应式检查 | `skills/smart-screenshot-qa` | 全端实体同步；外部引入 `tghoffdev/smart-screenshot-qa-skill` |
| 13 | `worktrunk-project-workflow` | 用 Worktrunk 为并行任务创建独立 worktree 工作目录 | 并行开发、基于分支开独立工作目录 | `skills/worktrunk-project-workflow` | 全端实体同步；外部引入 |
| 14 | `writing-skills` | 创建、编辑与校验 Skill 的精简执行规范（完整方法论拆入 `references/`） | 新增/修改/部署 skill | `skills/writing-skills` | 全端实体同步；2026-12-01 瘦身并接入 `Personal-skill-tool/scripts/sync.sh` |
| 15 | `gamestudio` | 通用游戏工作室全周期工作流（十视角按需协作、7 阶段门禁、6 寸手机屏 UI 专项打分、LiveOps、Debug 止损交接） | 游戏立项、原型、垂直切片、量产、移动端 UI 审查、提审上线 | `skills/gamestudio` | 全端实体同步；2026-12-06 引入 `guangyuspace/codex-gamestudio-skill`（含 12 份 `references/`）；2026-12-20 增补「成熟资产优先、严禁代码手绘 UI／手势／底框」铁律 |
| 16 | `game-design` | 游戏策划与美术方向（概念一票否决、世界规则、叙事/影游分镜、视听与胶囊避让规范） | 游戏概念比选、编写 `GAME_DESIGN` 与 `ART_DIRECTION` | `skills/game-design` | 全端实体同步；2026-12-06 引入 `zenstory-ai/novel-to-game` |
| 17 | `game-build` | 游戏构建执行（灰盒优先、去字可玩、微信/抖音小游戏与 TapTap 制造规范、生成式媒体质检与文案打磨） | 实现游戏策划案、构建微信/抖音小游戏或 Web/3D 游戏 | `skills/game-build` | 全端实体同步；2026-12-06 引入 `zenstory-ai/novel-to-game`（含微信/抖音小游戏规范）；2026-12-20 增补「成熟资产优先、严禁代码手绘 UI／手势／底框」铁律 |
| 18 | `game-qa` | 冷启动隔离盲玩与六项通关硬验收（`launch/render/input/coreLoop/outcome/restart`） | 新玩家视角盲玩验游、端到端通关验收 | `skills/game-qa` | 全端实体同步；2026-12-06 引入 `zenstory-ai/novel-to-game` |
| 19 | `novel-game-analyze` | 小说原著拆书分析，产出标注出处的 `SOURCE_BIBLE` 防止改编跑偏 | 小说/长文本改编游戏前的原著拆解 | `skills/novel-game-analyze` | 全端实体同步；2026-12-06 引入 `zenstory-ai/novel-to-game` |
| 20 | `novel-to-game` | 小说一键改编可通关游戏全流程总控（串联拆书、策划、构建与盲玩验收） | 将小说或剧本改编为可玩游戏 | `skills/novel-to-game` | 全端实体同步；2026-12-06 引入 `zenstory-ai/novel-to-game` |
| 21 | `story-long-write` | 长篇网文规划、大纲与正文写作（含 21 套题材文风与 15 个确定性脚本） | 开书、定设定、写卷纲、续写长篇网文 | `skills/story-long-write` | 全端实体同步；完整原包引入 `oh-story`（46 文件） |
| 22 | `story-deslop` | 网文三层去 AI 味诊断与修复（附确定性 AI 模式/退化检测脚本） | 网文去 AI 味与终稿洗稿 | `skills/story-deslop` | 全端实体同步；完整原包引入 `oh-story`（9 文件） |
| 23 | `story-review` | 多视角对抗式网文审查与质量打分 | 网文章节/批次多维度盲审 | `skills/story-review` | 全端实体同步；完整原包引入 `oh-story`（21 文件） |
| 24 | `webnovel-writing` | 中文网文选材、构思、开头、节奏与章末教程示例库 | 网文开头/转场/对话正反例对照 | `skills/webnovel-writing` | 全端实体同步；完整原包引入外部开源库（78 文件） |
| 25 | `short-drama-assets` | 短剧人物、造型、固定高频场景、道具、声线与 `LOCK-...` 跨场连戏锁拆解 | 固定场景库建档、角色声线与跨场连戏锁 | `skills/short-drama-assets` | 全端实体同步；2026-12-13 原包引入 `zenstory-ai/drama-skills`（MIT，6 文件） |
| 26 | `short-drama-write` | 短剧与漫剧单集可拍摄因果剧本写作（全网盲评第一：短台词、动作外化、情绪落物件、因果不跳步） | 编写/重构单集短剧因果剧本、对白润色与场次衔接 | `skills/short-drama-write` | 全端实体同步；2026-12-20 引入 `zenstory-ai/drama-skills`（MIT，8 文件），替代已淘汰的 `short-drama-storyboard`/`video-prompts`/`edit` |
| 27 | `short-drama-review` | 短剧上下游连戏审查、缩略图批量横排查穿帮与六档返工分流 | 审分镜/素材/成片切点与穿帮归因 | `skills/short-drama-review` | 全端实体同步；2026-12-13 原包引入 `zenstory-ai/drama-skills`（MIT，9 文件） |
| 30 | `visual-video-director` | AI 电影导演与编剧视频提示词规范（含 `dramaturgy`/`retention`/`veo`/`kling`/`seedance` 全套 14 份原件） | 电影级运镜调度、留存审计与 Veo/Omni 提示词 | `skills/visual-video-director` | 全端实体同步；2026-12-13 原包引入 `smixs/visual-skills/video`（CC-BY-4.0，14 文件，仅改目录/frontmatter 名防冲突） |

## 六、已退役归档 Skill（存于 `Personal-skill-tool/archive/`，不参与同步）

面向 GPT Asra 6/6.2 与 Gemini 4 Neon 等前沿模型及现代宿主原生能力，以下 18 个 Skill 已于 2026-12-01 退役归档（随时可从 `archive/` 恢复）：

- **无损升格进 `AGENTS.md`（1）**：`markdown-write-selfcheck`
- **弱模型元拐杖（1）**：`using-superpowers`
- **宿主原生编排已吞噬（5）**：`brainstorming`、`writing-plans`、`executing-plans`、`subagent-driven-development`、`dispatching-parallel-agents`
- **前沿模型默认能力 + `AGENTS.md` 兜底（6）**：`systematic-debugging`、`test-driven-development`、`verification-before-completion`、`requesting-code-review`、`receiving-code-review`、`code-simplifier`
- **重复、过重或强绑定插件（5）**：`finishing-a-development-branch`、`boost-prompt`、`prompt-clarity-review`、`frontend-app-builder`、`using-git-worktrees`
- **无损整合进新总-分 Skill（1，2026-12-12）**：`google-web-image-gen`（已整合升格至 `skills/google-ai-ultra-toolkit/references/image-gen.md`，原文件留底于 `archive/google-web-image-gen`）

## 七、非统一同步说明

| 项 | 位置 | 说明 |
| :--- | :--- | :--- |
| Codex 系统内置 skill | `/Users/zzk/.codex/skills/.system/` | Codex 系统管理，`sync.sh` 自动排除 |
| Codex 本地专用 skill：`hatch-pet` | `/Users/zzk/.codex/skills/hatch-pet` | Codex 本地娱乐插件，`sync.sh` 自动保留但不跨端同步 |
| 50 | `novel-staging` | AI 短剧/漫剧开场物理空间站位（先认场景图→俯视平面排位→锁清玻璃/门窗内外与朝向→防人物钻同侧穿帮） | 拍片前锁死空间站位、群戏与隔断内外站位 | `skills/novel-staging` | 全端实体同步；2026-12-20 引入 `eternityspring/shuohao-skills`（★7.7k，Apache-2.0） |
| 51 | `muse-video` | 六角色虚拟剧组引擎（导演/编剧/摄影/美术/VFX/声音＋38 标杆大片技法库＋Google Flow Veo 专编译适配＋参考图优先级法则） | 电影级策划、分镜、转场技法、Google Flow Veo 编译与多参考图治理 | `skills/muse-video` | 全端实体同步；2026-12-20 引入 `LuoJiangYong/muse-video-skill`（★463，MIT） |
