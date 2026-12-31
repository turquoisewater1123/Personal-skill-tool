# Skill 总表

*最后更新：2026-12-31*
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

## 四、用户自主引导设计 Skill（25 个现役 + 1 个已无损并入全局 `AGENTS.md`）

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
| 21 | `novel-manju-studio` | 小说与 AI 漫剧总控，因果剧本、角色场景锁定、真实尾帧接力与逐镜连戏 | 开拍、续拍、补拍、重剪与验收 | `skills/novel-manju-studio` | 全端实体同步，AGV 和 Codex 共用拍前检查与接缝前后各 1 秒逐帧验收脚本 |
| 22 | `dual-agent-collab` | AGV ⇄ Codex 双脑对称协作规范（**按体量三档分级 + 双端桌面侧栏原生 1:1 拓扑**：① 日常小功能/小配置/美化小活单端直出不折腾；② 顺手借脑快审/单次生图比选/零先验盲测走 `--ephemeral` 后台无痕调用完即自动归档；③ 仅正式业务工程/架构/跨模块重构建立双端桌面可见唯一 `primary` 1:1 常驻会话吃满 85%~99.8% 缓存；严格执行「项目对项目、散聊对散聊」严禁拿临时目录建垃圾项目，默认自动继承主对话同名标题，代码级锁死 `gpt-6.3-astra` `max`/`ultra` 与 AGV Carbon `medium+`/Neon/Helium `high+`） | 正式业务工程功能开发、技术方案/架构设计、跨模块重构、核心算法/复杂排障（1:1 常驻配对），或顺手独立盲测/生图比选（`--ephemeral` 无痕归档）；轻量独立小活豁免单端直出 | `skills/dual-agent-collab` | 全端实体同步；2026-12-26 加固 Codex 桌面 writer 锁冲突自动 `thread/fork` 无损续聊、原生 `ephemeral` 与 SQLite 归档兜底（彻底根治旧副本与临时盲测会话残留）；同范围已授权只读评审不重复确认 |
| 23 | `reverse-engineering` | 通用逆向工程，结合行为对照、文件样本和授权程序分析推断规则 | 逆向 App、反推交互与机制、旧版兼容、分析文件格式、检查工具状态 | `skills/reverse-engineering` | 全端实体同步，个人定制；外部工具独立存放，含离线检查和自建样本验收 |
| 24 | `temporary-artifact-cleanup` | 临时产物随用随清，保留有明确用途的成果、输入与复验依据 | 测试、渲染、批量导出、多步骤处理、授权清理旧文件 | `skills/temporary-artifact-cleanup` | 全局规则自动触发，含独占临时目录工具 |
| 25 | `wechat-minigame-fortify` | 微信小游戏代码混淆与水印保护，核对包体、映射和复验版本 | 官方高级加固、启动异常排查、体验版上传前核对 | `skills/wechat-minigame-fortify` | 全端实体同步，含多脚本离线校验工具 |

> **已无损合并至全局 `AGENTS.md`（1 个）**：`markdown-write-selfcheck`（原 12 行）已直接升格为 `AGENTS.md` 第 4 节常驻条款「写/改完任意 `.md` 后立即读盘核对」，原文件保留于 `archive/markdown-write-selfcheck`。

## 五、开源或外部引入 Skill（128 个现役）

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
| 28 | `novel-staging` | AI 短剧/漫剧开场物理空间站位（先认场景图→俯视平面排位→锁清玻璃/门窗内外与朝向→防人物钻同侧穿帮） | 拍片前锁死空间站位、群戏与隔断内外站位 | `skills/novel-staging` | 全端实体同步；2026-12-20 引入 `eternityspring/shuohao-skills`（★7.7k，Apache-2.0） |
| 29 | `muse-video` | 六角色虚拟剧组引擎（导演/编剧/摄影/美术/VFX/声音＋38 标杆大片技法库＋Google Flow Veo 专编译适配＋参考图优先级法则） | 电影级策划、分镜、转场技法、Google Flow Veo 编译与多参考图治理 | `skills/muse-video` | 全端实体同步；2026-12-20 引入 `LuoJiangYong/muse-video-skill`（★463，MIT） |
| 30 | `visual-video-director` | AI 电影导演与编剧视频提示词规范（含 `dramaturgy`/`retention`/`veo`/`kling`/`seedance` 全套 14 份原件） | 电影级运镜调度、留存审计与 Veo/Omni 提示词 | `skills/visual-video-director` | 全端实体同步；2026-12-13 原包引入 `smixs/visual-skills/video`（CC-BY-4.0，14 文件，仅改目录/frontmatter 名防冲突） |

### 游戏开发技能库（82 项专业技能和 1 个路由）

引自 [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/2edd54a2af7234030770e862b155057df79988be)，3.1.0，Apache-2.0。保留全部专业技能、脚本与参考资料。路由补充中文提示和 `skills/router/references/zh-CN.md`，上游许可和署名保存在 `skills/router/`。

| # | Skill | 功能 | 典型触发场景 | 仓库主路径 | 同步状态 / 来源备注 |
| --- | --- | --- | --- | --- | --- |
| 31 | `router` | 按引擎、玩法和当前意图选技能 | 游戏场景中的模糊描述或跨领域需求 | `skills/router` | 全端实体同步，游戏开发 3.1.0，按全局游戏条款自动定位，补中文索引与长局检查表 |
| 32 | `game-loop` | 制作完整可玩版本并迭代 | 从点子做到能玩，或反复试玩后改进 | `skills/game-loop` | 全端实体同步，游戏开发 3.1.0 原包 |
| 33 | `prototype-fast` | 快速验证单个玩法假设 | 只验证一个机制是否值得继续 | `skills/prototype-fast` | 全端实体同步，游戏开发 3.1.0 原包 |
| 34 | `game-jam` | 限时开发与范围取舍 | 参加 Game Jam，按截止时间裁剪功能 | `skills/game-jam` | 全端实体同步，游戏开发 3.1.0 原包 |
| 35 | `game-docs` | 同步游戏设计文档 | 整理 GDD、功能索引或单项规格 | `skills/game-docs` | 全端实体同步，游戏开发 3.1.0 原包 |
| 36 | `steam-publish` | 准备 SteamPipe 构建与发布 | 配置 Depot、测试分支或核对上架步骤 | `skills/steam-publish` | 全端实体同步，游戏开发 3.1.0 原包 |
| 37 | `itch-publish` | 准备 itch.io 构建与发布 | 检查 butler 渠道、网页包或更新流程 | `skills/itch-publish` | 全端实体同步，游戏开发 3.1.0 原包 |
| 38 | `web-game-playtest` | 在浏览器里实操与断言 | 验证点击、拖动、长按、重开或触屏输入 | `skills/web-game-playtest` | 全端实体同步，游戏开发 3.1.0 原包 |
| 39 | `game-feel` | 调整动作的反馈强度与时间 | 命中太轻、跳跃落地发飘、震屏太猛 | `skills/game-feel` | 全端实体同步，游戏开发 3.1.0 原包 |
| 40 | `game-visuals` | 把氛围需求转为渲染方案 | 需要湿润反光、空气微粒或场景光影 | `skills/game-visuals` | 全端实体同步，游戏开发 3.1.0 原包 |
| 41 | `create-game-assets` | 制作和验收成组美术素材 | 一套角色、图标、贴图要统一尺寸和风格 | `skills/create-game-assets` | 全端实体同步，游戏开发 3.1.0 原包 |
| 42 | `game-ui-ux` | 设计可读、可操作的游戏界面 | HUD 挡视线、按键难点、手柄焦点混乱 | `skills/game-ui-ux` | 全端实体同步，游戏开发 3.1.0 原包 |
| 43 | `level-design` | 调整关卡教学、节奏和可达性 | 玩家卡关、路线难读或可能遇到死局 | `skills/level-design` | 全端实体同步，游戏开发 3.1.0 原包 |
| 44 | `physics-tuning` | 调校固定步长和连续碰撞 | 高速穿墙、帧率改变运动结果或碰撞抖动 | `skills/physics-tuning` | 全端实体同步，游戏开发 3.1.0 原包 |
| 45 | `performance-optimization` | 测量帧耗时并定位瓶颈 | 掉帧、内存回收尖峰、首个特效卡顿 | `skills/performance-optimization` | 全端实体同步，游戏开发 3.1.0 原包 |
| 46 | `camera-systems` | 设计跟随镜头和边界 | 镜头追不上、转向突兀或需要分屏 | `skills/camera-systems` | 全端实体同步，游戏开发 3.1.0 原包 |
| 47 | `input-systems` | 配置动作映射与输入缓冲 | 按键漏响应、摇杆漂移、改键冲突 | `skills/input-systems` | 全端实体同步，游戏开发 3.1.0 原包 |
| 48 | `save-systems` | 管理存档版本和故障恢复 | 扩关迁档、坏档恢复、自动保存或多槽位 | `skills/save-systems` | 全端实体同步，游戏开发 3.1.0 原包 |
| 49 | `audio-design` | 设计混音、动态音量与音效层级 | 对白被背景声盖住、连续命中声音重复 | `skills/audio-design` | 全端实体同步，游戏开发 3.1.0 原包 |
| 50 | `shader-programming` | 编写和调试着色器 | 实现溶解、描边、边缘光或后处理 | `skills/shader-programming` | 全端实体同步，游戏开发 3.1.0 原包 |
| 51 | `procedural-gen` | 用种子生成可复现的内容 | 随机关卡、地牢、地形、掉落表需要复现 | `skills/procedural-gen` | 全端实体同步，游戏开发 3.1.0 原包 |
| 52 | `game-ai` | 选择 NPC 决策和移动方式 | 敌人感知、追击、寻路或状态机选型 | `skills/game-ai` | 全端实体同步，游戏开发 3.1.0 原包 |
| 53 | `ai-behavior-trees-utility-ai` | 实现行为树与效用评分 | 黑板、反应式节点或多个动作按分数竞争 | `skills/ai-behavior-trees-utility-ai` | 全端实体同步，游戏开发 3.1.0 原包 |
| 54 | `dialogue-systems` | 实现对话分支和变量 | 对话选项、条件、Ink、Yarn 或本地化 ID | `skills/dialogue-systems` | 全端实体同步，游戏开发 3.1.0 原包 |
| 55 | `platformer` | 平台跳跃与容错 | 跳不稳、离开平台仍想起跳、调整下落速度 | `skills/platformer` | 全端实体同步，游戏开发 3.1.0 原包 |
| 56 | `roguelike` | 组织逐局挑战与成长 | 随机种子、局内重开、局外继承或每日挑战 | `skills/roguelike` | 全端实体同步，游戏开发 3.1.0 原包 |
| 57 | `rpg` | 搭建角色、战斗和任务数值 | 属性叠加、等级、伤害公式或装备成长 | `skills/rpg` | 全端实体同步，游戏开发 3.1.0 原包 |
| 58 | `fps-shooter` | 调校射击与命中 | 弹道、命中判定、击杀时间、后坐力 | `skills/fps-shooter` | 全端实体同步，游戏开发 3.1.0 原包 |
| 59 | `tower-defense` | 设计塔防波次与经济 | 敌人强度突然超出造塔预算、选敌不合理 | `skills/tower-defense` | 全端实体同步，游戏开发 3.1.0 原包 |
| 60 | `card-game` | 实现卡牌数据和效果结算 | 洗牌、牌堆流转、连锁触发与构筑 | `skills/card-game` | 全端实体同步，游戏开发 3.1.0 原包 |
| 61 | `visual-novel` | 组织视觉小说的叙事流程 | 多结局、回溯、已读快进或任意存档 | `skills/visual-novel` | 全端实体同步，游戏开发 3.1.0 原包 |
| 62 | `survival-crafting` | 设计生存与制作循环 | 采集、配方、科技树、饥饿和基地建设 | `skills/survival-crafting` | 全端实体同步，游戏开发 3.1.0 原包 |
| 63 | `puzzle` | 设计离散棋盘和求解器 | 三消、推箱子、唯一解校验或精确撤销 | `skills/puzzle` | 全端实体同步，游戏开发 3.1.0 原包 |
| 64 | `godot-gdscript` | Godot 脚本与类型 | GDScript 类型推断、导出变量、协程或迁移 | `skills/godot-gdscript` | 全端实体同步，游戏开发 3.1.0 原包 |
| 65 | `godot-nodes-scenes` | Godot 节点与场景生命周期 | 实例化场景、节点失效、自动加载或资源路径 | `skills/godot-nodes-scenes` | 全端实体同步，游戏开发 3.1.0 原包 |
| 66 | `godot-signals-groups` | Godot 信号与分组 | 信号重复触发、事件连接或组广播 | `skills/godot-signals-groups` | 全端实体同步，游戏开发 3.1.0 原包 |
| 67 | `godot-2d-movement` | Godot 二维角色移动 | 角色在斜坡、地面或单向平台上异常 | `skills/godot-2d-movement` | 全端实体同步，游戏开发 3.1.0 原包 |
| 68 | `godot-tilemap` | Godot 地图绘制与地形 | TileMapLayer、自动拼接或瓦片坐标 | `skills/godot-tilemap` | 全端实体同步，游戏开发 3.1.0 原包 |
| 69 | `godot-physics` | Godot 物理与检测 | 碰撞层、刚体、Area2D 信号或射线异常 | `skills/godot-physics` | 全端实体同步，游戏开发 3.1.0 原包 |
| 70 | `godot-ui-control` | Godot 控件与布局 | Control 锚点、主题、焦点或点击被拦截 | `skills/godot-ui-control` | 全端实体同步，游戏开发 3.1.0 原包 |
| 71 | `godot-animation` | Godot 动画播放与混合 | 动画状态过渡、混合树或 Tween | `skills/godot-animation` | 全端实体同步，游戏开发 3.1.0 原包 |
| 72 | `godot-shaders` | Godot 着色器与材质参数 | 引擎着色语言、空间材质或画布特效 | `skills/godot-shaders` | 全端实体同步，游戏开发 3.1.0 原包 |
| 73 | `godot-3d-essentials` | Godot 三维场景基础 | 搭建 3D 相机、光照、空间节点和模型 | `skills/godot-3d-essentials` | 全端实体同步，游戏开发 3.1.0 原包 |
| 74 | `godot-resources` | Godot 资源管理 | 自定义资源、实例间误共享或加载问题 | `skills/godot-resources` | 全端实体同步，游戏开发 3.1.0 原包 |
| 75 | `godot-audio` | Godot 播放器与音频总线 | 无声音、总线设置、空间音频或多音播放 | `skills/godot-audio` | 全端实体同步，游戏开发 3.1.0 原包 |
| 76 | `godot-multiplayer` | Godot 多人同步 | RPC、联机生成、权限或状态复制 | `skills/godot-multiplayer` | 全端实体同步，游戏开发 3.1.0 原包 |
| 77 | `godot-export` | 导出 Godot 游戏 | 导出预设、模板和平台构建故障 | `skills/godot-export` | 全端实体同步，游戏开发 3.1.0 原包 |
| 78 | `godot-csharp` | Godot 的 C# 开发 | 处理 .NET 构建、类型互通或脚本绑定 | `skills/godot-csharp` | 全端实体同步，游戏开发 3.1.0 原包 |
| 79 | `godot-gdscript-headless-testing` | Godot 无界面自动验证 | 在命令行执行 GDScript 回归和退出码断言 | `skills/godot-gdscript-headless-testing` | 全端实体同步，游戏开发 3.1.0 原包 |
| 80 | `unity-csharp-scripting` | Unity 组件与 C# 生命周期 | 脚本初始化、协程、组件引用或编译失败 | `skills/unity-csharp-scripting` | 全端实体同步，游戏开发 3.1.0 原包 |
| 81 | `unity-input-system` | Unity 输入系统 | Input Actions、设备方案或玩家输入绑定 | `skills/unity-input-system` | 全端实体同步，游戏开发 3.1.0 原包 |
| 82 | `unity-physics` | Unity 物理系统 | 刚体、碰撞器、触发器或分层检测异常 | `skills/unity-physics` | 全端实体同步，游戏开发 3.1.0 原包 |
| 83 | `unity-animation` | Unity 动画状态和混合 | Animator、混合树、动画过渡或根运动 | `skills/unity-animation` | 全端实体同步，游戏开发 3.1.0 原包 |
| 84 | `unity-scriptableobjects` | Unity 数据资产 | 用 ScriptableObject 组织物品或技能配置 | `skills/unity-scriptableobjects` | 全端实体同步，游戏开发 3.1.0 原包 |
| 85 | `unity-tilemap-2d` | Unity 二维瓦片地图 | Tile Palette、规则瓦片或复合碰撞体 | `skills/unity-tilemap-2d` | 全端实体同步，游戏开发 3.1.0 原包 |
| 86 | `unity-navmesh` | Unity 寻路网格 | 烘焙导航、动态障碍、跨越链接或更新路径 | `skills/unity-navmesh` | 全端实体同步，游戏开发 3.1.0 原包 |
| 87 | `unity-build-pipeline` | Unity 构建流程 | 脚本构建、IL2CPP、资源寻址或代码裁剪 | `skills/unity-build-pipeline` | 全端实体同步，游戏开发 3.1.0 原包 |
| 88 | `unity-build-size` | Unity 包体分析 | 从构建报告定位贴图、音频和平台体积问题 | `skills/unity-build-size` | 全端实体同步，游戏开发 3.1.0 原包 |
| 89 | `unreal-blueprints` | 虚幻引擎蓝图 | 事件图、接口、类型转换或事件分发 | `skills/unreal-blueprints` | 全端实体同步，游戏开发 3.1.0 原包 |
| 90 | `unreal-cpp-gameplay` | 虚幻引擎 C++ 玩法框架 | 反射宏、对象引用、角色框架或编译 | `skills/unreal-cpp-gameplay` | 全端实体同步，游戏开发 3.1.0 原包 |
| 91 | `unreal-enhanced-input` | 虚幻引擎增强输入 | 动作、映射上下文和触发事件绑定 | `skills/unreal-enhanced-input` | 全端实体同步，游戏开发 3.1.0 原包 |
| 92 | `unreal-behavior-trees` | 虚幻引擎 AI 决策 | 行为树、黑板、EQS 或 StateTree | `skills/unreal-behavior-trees` | 全端实体同步，游戏开发 3.1.0 原包 |
| 93 | `unreal-niagara` | 虚幻引擎粒子特效 | Niagara 发射器、参数、包围盒或模拟 | `skills/unreal-niagara` | 全端实体同步，游戏开发 3.1.0 原包 |
| 94 | `unreal-packaging` | 虚幻引擎打包 | 定位 Cook、UAT、Pak 或 IoStore 故障 | `skills/unreal-packaging` | 全端实体同步，游戏开发 3.1.0 原包 |
| 95 | `ebitengine-game` | Go 与 Ebitengine 二维游戏 | 输入、缩放、资源、桌面或 WASM 构建 | `skills/ebitengine-game` | 全端实体同步，游戏开发 3.1.0 原包 |
| 96 | `phaser-core` | Phaser 游戏场景与启动 | 场景生命周期、加载器、配置或版本迁移 | `skills/phaser-core` | 全端实体同步，游戏开发 3.1.0 原包 |
| 97 | `phaser-arcade-physics` | Phaser 街机物理 | 碰撞与重叠、重力、速度、弹丸对象池 | `skills/phaser-arcade-physics` | 全端实体同步，游戏开发 3.1.0 原包 |
| 98 | `pixijs-rendering` | PixiJS 渲染和交互 | 精灵、容器、资源加载、指针拖动或升级 | `skills/pixijs-rendering` | 全端实体同步，游戏开发 3.1.0 原包 |
| 99 | `threejs-scene-setup` | Three.js 场景初始化 | 搭建渲染器、相机、渲染循环和窗口适配 | `skills/threejs-scene-setup` | 全端实体同步，游戏开发 3.1.0 原包 |
| 100 | `threejs-gltf-loading` | Three.js 模型与骨骼动画 | GLB 加载、贴图压缩、动画混合或克隆 | `skills/threejs-gltf-loading` | 全端实体同步，游戏开发 3.1.0 原包 |
| 101 | `threejs-materials-lighting` | Three.js 材质与光照 | 金属质感、阴影、HDR 环境和色调映射 | `skills/threejs-materials-lighting` | 全端实体同步，游戏开发 3.1.0 原包 |
| 102 | `bevy-ecs` | Rust 与 Bevy 实体组件系统 | 查询、调度、状态切换或无界面验证 | `skills/bevy-ecs` | 全端实体同步，游戏开发 3.1.0 原包 |
| 103 | `pygame-core` | Python 与 pygame-ce 游戏循环 | 事件、渲染、矩形碰撞和精灵组 | `skills/pygame-core` | 全端实体同步，游戏开发 3.1.0 原包 |
| 104 | `love2d-core` | Lua 与 LÖVE 游戏框架 | 回调、像素缩放、时间步或文件保存 | `skills/love2d-core` | 全端实体同步，游戏开发 3.1.0 原包 |
| 105 | `defold-core` | Defold 场景与对象 | 消息、工厂、输入焦点、场景切换或 Bob 构建 | `skills/defold-core` | 全端实体同步，游戏开发 3.1.0 原包 |
| 106 | `roblox-luau` | Roblox 脚本开发 | Luau 类型、服务、实例与脚本运行位置 | `skills/roblox-luau` | 全端实体同步，游戏开发 3.1.0 原包 |
| 107 | `roblox-datastores` | Roblox 持久化 | 进出服存取、并发覆盖、会话锁和排行榜 | `skills/roblox-datastores` | 全端实体同步，游戏开发 3.1.0 原包 |
| 108 | `roblox-ui` | Roblox 用户界面 | 多屏布局、安全区、手柄焦点或触摸控件 | `skills/roblox-ui` | 全端实体同步，游戏开发 3.1.0 原包 |
| 109 | `roblox-networking` | Roblox 网络消息 | 远程事件、服务端校验、权限和同步 | `skills/roblox-networking` | 全端实体同步，游戏开发 3.1.0 原包 |
| 110 | `roblox-characters` | Roblox 角色生命周期 | 重生、骨架、工具和 Humanoid | `skills/roblox-characters` | 全端实体同步，游戏开发 3.1.0 原包 |
| 111 | `roblox-physics` | Roblox 物理模拟 | 约束、射线、碰撞组、物体抖动和网络归属 | `skills/roblox-physics` | 全端实体同步，游戏开发 3.1.0 原包 |
| 112 | `roblox-studio-workflow` | Roblox Studio 工程操作 | 编辑现有场景、Rojo 项目或在 Studio 验证 | `skills/roblox-studio-workflow` | 全端实体同步，游戏开发 3.1.0 原包 |
| 113 | `roblox-simulator-economy` | Roblox 模拟经营数值 | 放置收益、升级花费、重生周期和概率 | `skills/roblox-simulator-economy` | 全端实体同步，游戏开发 3.1.0 原包 |

### 游戏专项补充（15 项）

游戏语境下的简短反馈由现有 `router` 根据当前画面、操作和目标分流。按证据读取所需专项，不需要用户指定名称。见[中文索引](../skills/router/references/zh-CN.md)。下列技能保留原版脚本和参考资料，每个目录附 MIT 许可。来源链接指向本次选用的版本。

| # | Skill | 功能 | 典型触发场景 | 仓库主路径 | 同步状态 / 来源备注 |
| --- | --- | --- | --- | --- | --- |
| 114 | `auditing-game-screen-readability` | 游戏实屏可读性 | 战斗时文字遮挡、提示一闪而过或小屏裁切 | `skills/auditing-game-screen-readability` | 四端实体同步，[abagames/agentic-gamedev-skills](https://github.com/abagames/agentic-gamedev-skills/tree/85d072d6237d8b4531fcdb31ca6fe3d413d11200)，原包 |
| 115 | `gating-intent-legibility` | 首玩目标辨识 | 玩家看得清画面，仍不知道该点哪里、躲什么或怎么赢 | `skills/gating-intent-legibility` | 四端实体同步，[abagames/agentic-gamedev-skills](https://github.com/abagames/agentic-gamedev-skills/tree/85d072d6237d8b4531fcdb31ca6fe3d413d11200)，原包 |
| 116 | `designing-mini-games` | 微型玩法设计 | 想把一个动作或单指操作做成有取舍的一局 | `skills/designing-mini-games` | 四端实体同步，[abagames/agentic-gamedev-skills](https://github.com/abagames/agentic-gamedev-skills/tree/85d072d6237d8b4531fcdb31ca6fe3d413d11200)，原包 |
| 117 | `stress-testing-game-concepts` | 玩法规则漏洞检查 | 怀疑一招通吃、无脑连点或存在永远达不到的目标 | `skills/stress-testing-game-concepts` | 四端实体同步，[abagames/agentic-gamedev-skills](https://github.com/abagames/agentic-gamedev-skills/tree/85d072d6237d8b4531fcdb31ca6fe3d413d11200)，原包 |
| 118 | `evaluating-gameplay-balance` | 实玩策略与收益对比 | 已有回放或数据，需要比较不同打法的成功率与得分 | `skills/evaluating-gameplay-balance` | 四端实体同步，[abagames/agentic-gamedev-skills](https://github.com/abagames/agentic-gamedev-skills/tree/85d072d6237d8b4531fcdb31ca6fe3d413d11200)，原包 |
| 119 | `localizing-game-state-divergence` | 逐步追踪游戏状态 | 能复现重复结算、漏记奖励或存档数值漂移，需定位第一处错误 | `skills/localizing-game-state-divergence` | 四端实体同步，[abagames/agentic-gamedev-skills](https://github.com/abagames/agentic-gamedev-skills/tree/85d072d6237d8b4531fcdb31ca6fe3d413d11200)，原包 |
| 120 | `gamedev-growth-designer` | 回访与留存 | 游戏首局结束后缺少次日回来的理由 | `skills/gamedev-growth-designer` | 四端实体同步，[bindaksu/gamedev-skills](https://github.com/bindaksu/gamedev-skills/tree/1ec60d3ba6585021c8d16a5c6db77c8c14425d9e)，限定游戏语境，精简触发说明 |
| 121 | `gamedev-meta-progression-designer` | 局外成长与收集 | 图鉴快集满后缺乏目标，升级、收集或解锁节奏失衡 | `skills/gamedev-meta-progression-designer` | 四端实体同步，[bindaksu/gamedev-skills](https://github.com/bindaksu/gamedev-skills/tree/1ec60d3ba6585021c8d16a5c6db77c8c14425d9e)，限定游戏语境，精简触发说明 |
| 122 | `gamedev-liveops-designer` | 游戏活动设计 | 限时活动重复、赛季节奏不合理或活动奖励互相挤占 | `skills/gamedev-liveops-designer` | 四端实体同步，[bindaksu/gamedev-skills](https://github.com/bindaksu/gamedev-skills/tree/1ec60d3ba6585021c8d16a5c6db77c8c14425d9e)，限定游戏语境，精简触发说明 |
| 123 | `gamedev-analytics-engineer` | 游戏数据分析 | 要定义流失漏斗、核对留存口径或设计游戏对照实验 | `skills/gamedev-analytics-engineer` | 四端实体同步，[bindaksu/gamedev-skills](https://github.com/bindaksu/gamedev-skills/tree/1ec60d3ba6585021c8d16a5c6db77c8c14425d9e)，限定游戏语境，精简触发说明 |
| 124 | `gamedev-monetization-designer` | 游戏商业化体验 | 已有广告打断对局或需评估付费设计、玩家选择和公平性 | `skills/gamedev-monetization-designer` | 四端实体同步，[bindaksu/gamedev-skills](https://github.com/bindaksu/gamedev-skills/tree/1ec60d3ba6585021c8d16a5c6db77c8c14425d9e)，限定游戏语境，精简触发说明 |
| 125 | `game-development` | 游戏设计依据检索 | 多个解释都说得通，需要核查研究或 GDC 经验来判断设计取舍 | `skills/game-development` | 四端实体同步，[sbenson2/game-development](https://github.com/sbenson2/game-development/tree/de100b6f8c16edd4164a0e899e8650ec2c53fec3)，收窄为查证与诊断 |
| 126 | `game-debug` | 游戏故障复现 | 对局崩溃、卡死、状态异常或升级后出现回归 | `skills/game-debug` | 四端实体同步，[ThiagoFdaSLopes/game-dev-skills](https://github.com/ThiagoFdaSLopes/game-dev-skills/tree/0b57f930cee5fcb5fb4b3f90cf6e41b180e43445)，限定游戏故障，兼容字段，补模板，移除默认建分支 |
| 127 | `threejs-debug-profiler` | Three.js 游戏渲染排障 | 已确认是 Three.js 游戏，出现白屏、模型消失或帧耗时异常 | `skills/threejs-debug-profiler` | 四端实体同步，[uustudy/game-threejs-game-skills](https://github.com/uustudy/game-threejs-game-skills/tree/8286774b22a2566bf894dbc825825c16921866af)，限定 Three.js 游戏，移除外部生成器依赖 |
| 128 | `threejs-aaa-graphics-builder` | Three.js 游戏整体美术评估 | 已确认是 Three.js 游戏，造型、光影和材质整体显得粗糙 | `skills/threejs-aaa-graphics-builder` | 四端实体同步，[uustudy/game-threejs-game-skills](https://github.com/uustudy/game-threejs-game-skills/tree/8286774b22a2566bf894dbc825825c16921866af)，限定 Three.js 游戏，移除外部生成器依赖，移除凭据探测，使用现有指标 |

另参考 [pa4uslf/Codex-Game-Studios](https://github.com/pa4uslf/Codex-Game-Studios/tree/6035b28fd6f89c382b4d6216d47cf0c2d0105d9f)（MIT）整理[长时间试玩检查表](../skills/router/references/long-session.md)，用于反复重开、长局性能与疲劳观察。随原路由同步，仅作参考，未启用该库的代理、钩子或工作流。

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
