# 游戏开发技能中文触发索引

上游 [awesome-gamedev-agent-skills 3.1.0](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/2edd54a2af7234030770e862b155057df79988be)，采用 Apache-2.0。原版说明见 [routing-table.md](routing-table.md)。

## 怎么选

从用户的日常表达和当前场景主动判断。先看实屏、复现动作或核对已有数据，顺着证据定位。下表仅作举例，用户无需记住任何口令。

| 玩家或开发者的说法 | 先用 | 什么时候再补充 |
| --- | --- | --- |
| 先试试按住蓄力、松手弹跳有没有意思 | `prototype-fast` | 确定要做成可重复游玩的成品再用 `game-loop` |
| 角色空中手感发飘 | `platformer` | 落地时反馈太弱再用 `game-feel` |
| 做一套雨夜图标 | `create-game-assets` | 雨夜的路面需要动态反光时用 `game-visuals` |
| 子弹穿过薄墙 | `physics-tuning` | 引擎已知时先核对对应引擎的碰撞 API |
| 满屏特效一开就掉帧 | `performance-optimization` | 定位后按材质或特效问题补看相关指南 |
| 在手机上拖动角色后重开 | `web-game-playtest` | 浏览器触摸模拟不能代替真机 GPU 性能验证 |
| Unity 出包太大 | `unity-build-size` | 出包流程本身报错时选 `unity-build-pipeline` |
| 想做一个带随机地图的卡牌游戏 | `card-game` | 生成地图时再读 `procedural-gen` |

## 按证据选专项

先区分现象再读取相应指南。画面清楚但不懂目标时看首玩辨识。玩家能赢却没有继续的动力时查成长或回访。主观反馈先当线索，缺数据时不虚构流失原因。涉及广告只评估已提出的问题，不因留存差自动加入广告或付费。按项目规范验证结论。

| 何时考虑 | 读取的技能 | 解决的问题 |
| --- | --- | --- |
| 战斗时文字遮挡、提示一闪而过或小屏裁切 | `auditing-game-screen-readability` | 游戏实屏可读性 |
| 玩家看得清画面，仍不知道该点哪里、躲什么或怎么赢 | `gating-intent-legibility` | 首玩目标辨识 |
| 想把一个动作或单指操作做成有取舍的一局 | `designing-mini-games` | 微型玩法设计 |
| 怀疑一招通吃、无脑连点或存在永远达不到的目标 | `stress-testing-game-concepts` | 玩法规则漏洞检查 |
| 已有回放或数据，需要比较不同打法的成功率与得分 | `evaluating-gameplay-balance` | 实玩策略与收益对比 |
| 能复现重复结算、漏记奖励或存档数值漂移，需定位第一处错误 | `localizing-game-state-divergence` | 逐步追踪游戏状态 |
| 游戏首局结束后缺少次日回来的理由 | `gamedev-growth-designer` | 回访与留存 |
| 图鉴快集满后缺乏目标，升级、收集或解锁节奏失衡 | `gamedev-meta-progression-designer` | 局外成长与收集 |
| 限时活动重复、赛季节奏不合理或活动奖励互相挤占 | `gamedev-liveops-designer` | 游戏活动设计 |
| 要定义流失漏斗、核对留存口径或设计游戏对照实验 | `gamedev-analytics-engineer` | 游戏数据分析 |
| 已有广告打断对局或需评估付费设计、玩家选择和公平性 | `gamedev-monetization-designer` | 游戏商业化体验 |
| 多个解释都说得通，需要核查研究或 GDC 经验来判断设计取舍 | `game-development` | 游戏设计依据检索 |
| 对局崩溃、卡死、状态异常或升级后出现回归 | `game-debug` | 游戏故障复现 |
| 已确认是 Three.js 游戏，出现白屏、模型消失或帧耗时异常 | `threejs-debug-profiler` | Three.js 游戏渲染排障 |
| 已确认是 Three.js 游戏，造型、光影和材质整体显得粗糙 | `threejs-aaa-graphics-builder` | Three.js 游戏整体美术评估 |

随时间逐渐恶化的性能、稳定性或疲劳问题再看[长时间试玩检查表](long-session.md)。已有可复现的即时故障直接查出错路径。脚本操作和外部服务各自遵守项目授权。

## 随包实用工具

脚本路径从对应技能目录起算。Python 工具建议使用已有的 Python 3.11 或更高版本。素材检查依赖 Pillow 10 至 13。浏览器脚本从当前工作目录查找 Playwright，运行时需要可用的 Chromium。

| 任务 | 技能 | 工具路径 |
| --- | --- | --- |
| 检查游戏运行时导出的帧清单中是否有遮挡、越界等问题 | `auditing-game-screen-readability` | `scripts/check-screen-frames.mjs` |
| 在本地设计资料中按英文关键词检索 | `game-development` | `scripts/sources.py find onboarding --limit 1` |
| 留存迭代记录、重续上一次试玩 | `game-loop` | `scripts/game_loop.py` |
| 触屏、拖动、重开与截图 | `web-game-playtest` | `scripts/playtest.mjs` |
| 图片尺寸、颜色、透明通道检查 | `create-game-assets` | `scripts/asset_report.py` |
| 批量生成素材预览表 | `create-game-assets` | `scripts/build_preview_sheet.py` |
| 检查波次压力和造塔预算 | `tower-defense` | `scripts/td_curve_check.py` |
| 根据目标高度和时长推算跳跃参数 | `platformer` | `scripts/jump_tuner.py` |

后文列出原库的路由与 82 项专业技能。新增的 15 项专项见上文。使用原生引擎时先查项目锁定版本。脚本不会随安装自动执行。

## 入口

| 技能 | 主要用途 | 什么情况下用 |
| --- | --- | --- |
| `router` | 按引擎、玩法和当前意图选技能 | 游戏场景中的模糊描述或跨领域需求 |

## 流程与交付

| 技能 | 主要用途 | 什么情况下用 |
| --- | --- | --- |
| `game-loop` | 制作完整可玩版本并迭代 | 从点子做到能玩，或反复试玩后改进 |
| `prototype-fast` | 快速验证单个玩法假设 | 只验证一个机制是否值得继续 |
| `game-jam` | 限时开发与范围取舍 | 参加 Game Jam，按截止时间裁剪功能 |
| `game-docs` | 同步游戏设计文档 | 整理 GDD、功能索引或单项规格 |
| `steam-publish` | 准备 SteamPipe 构建与发布 | 配置 Depot、测试分支或核对上架步骤 |
| `itch-publish` | 准备 itch.io 构建与发布 | 检查 butler 渠道、网页包或更新流程 |

## 跨引擎开发与浏览器验证

| 技能 | 主要用途 | 什么情况下用 |
| --- | --- | --- |
| `web-game-playtest` | 在浏览器里实操与断言 | 验证点击、拖动、长按、重开或触屏输入 |
| `game-feel` | 调整动作的反馈强度与时间 | 命中太轻、跳跃落地发飘、震屏太猛 |
| `game-visuals` | 把氛围需求转为渲染方案 | 需要湿润反光、空气微粒或场景光影 |
| `create-game-assets` | 制作和验收成组美术素材 | 一套角色、图标、贴图要统一尺寸和风格 |
| `game-ui-ux` | 设计可读、可操作的游戏界面 | HUD 挡视线、按键难点、手柄焦点混乱 |
| `level-design` | 调整关卡教学、节奏和可达性 | 玩家卡关、路线难读或可能遇到死局 |
| `physics-tuning` | 调校固定步长和连续碰撞 | 高速穿墙、帧率改变运动结果或碰撞抖动 |
| `performance-optimization` | 测量帧耗时并定位瓶颈 | 掉帧、内存回收尖峰、首个特效卡顿 |
| `camera-systems` | 设计跟随镜头和边界 | 镜头追不上、转向突兀或需要分屏 |
| `input-systems` | 配置动作映射与输入缓冲 | 按键漏响应、摇杆漂移、改键冲突 |
| `save-systems` | 管理存档版本和故障恢复 | 扩关迁档、坏档恢复、自动保存或多槽位 |
| `audio-design` | 设计混音、动态音量与音效层级 | 对白被背景声盖住、连续命中声音重复 |
| `shader-programming` | 编写和调试着色器 | 实现溶解、描边、边缘光或后处理 |
| `procedural-gen` | 用种子生成可复现的内容 | 随机关卡、地牢、地形、掉落表需要复现 |
| `game-ai` | 选择 NPC 决策和移动方式 | 敌人感知、追击、寻路或状态机选型 |
| `ai-behavior-trees-utility-ai` | 实现行为树与效用评分 | 黑板、反应式节点或多个动作按分数竞争 |
| `dialogue-systems` | 实现对话分支和变量 | 对话选项、条件、Ink、Yarn 或本地化 ID |

## 玩法品类

| 技能 | 主要用途 | 什么情况下用 |
| --- | --- | --- |
| `platformer` | 平台跳跃与容错 | 跳不稳、离开平台仍想起跳、调整下落速度 |
| `roguelike` | 组织逐局挑战与成长 | 随机种子、局内重开、局外继承或每日挑战 |
| `rpg` | 搭建角色、战斗和任务数值 | 属性叠加、等级、伤害公式或装备成长 |
| `fps-shooter` | 调校射击与命中 | 弹道、命中判定、击杀时间、后坐力 |
| `tower-defense` | 设计塔防波次与经济 | 敌人强度突然超出造塔预算、选敌不合理 |
| `card-game` | 实现卡牌数据和效果结算 | 洗牌、牌堆流转、连锁触发与构筑 |
| `visual-novel` | 组织视觉小说的叙事流程 | 多结局、回溯、已读快进或任意存档 |
| `survival-crafting` | 设计生存与制作循环 | 采集、配方、科技树、饥饿和基地建设 |
| `puzzle` | 设计离散棋盘和求解器 | 三消、推箱子、唯一解校验或精确撤销 |

## Godot

| 技能 | 主要用途 | 什么情况下用 |
| --- | --- | --- |
| `godot-gdscript` | Godot 脚本与类型 | GDScript 类型推断、导出变量、协程或迁移 |
| `godot-nodes-scenes` | Godot 节点与场景生命周期 | 实例化场景、节点失效、自动加载或资源路径 |
| `godot-signals-groups` | Godot 信号与分组 | 信号重复触发、事件连接或组广播 |
| `godot-2d-movement` | Godot 二维角色移动 | 角色在斜坡、地面或单向平台上异常 |
| `godot-tilemap` | Godot 地图绘制与地形 | TileMapLayer、自动拼接或瓦片坐标 |
| `godot-physics` | Godot 物理与检测 | 碰撞层、刚体、Area2D 信号或射线异常 |
| `godot-ui-control` | Godot 控件与布局 | Control 锚点、主题、焦点或点击被拦截 |
| `godot-animation` | Godot 动画播放与混合 | 动画状态过渡、混合树或 Tween |
| `godot-shaders` | Godot 着色器与材质参数 | 引擎着色语言、空间材质或画布特效 |
| `godot-3d-essentials` | Godot 三维场景基础 | 搭建 3D 相机、光照、空间节点和模型 |
| `godot-resources` | Godot 资源管理 | 自定义资源、实例间误共享或加载问题 |
| `godot-audio` | Godot 播放器与音频总线 | 无声音、总线设置、空间音频或多音播放 |
| `godot-multiplayer` | Godot 多人同步 | RPC、联机生成、权限或状态复制 |
| `godot-export` | 导出 Godot 游戏 | 导出预设、模板和平台构建故障 |
| `godot-csharp` | Godot 的 C# 开发 | 处理 .NET 构建、类型互通或脚本绑定 |
| `godot-gdscript-headless-testing` | Godot 无界面自动验证 | 在命令行执行 GDScript 回归和退出码断言 |

## Unity

| 技能 | 主要用途 | 什么情况下用 |
| --- | --- | --- |
| `unity-csharp-scripting` | Unity 组件与 C# 生命周期 | 脚本初始化、协程、组件引用或编译失败 |
| `unity-input-system` | Unity 输入系统 | Input Actions、设备方案或玩家输入绑定 |
| `unity-physics` | Unity 物理系统 | 刚体、碰撞器、触发器或分层检测异常 |
| `unity-animation` | Unity 动画状态和混合 | Animator、混合树、动画过渡或根运动 |
| `unity-scriptableobjects` | Unity 数据资产 | 用 ScriptableObject 组织物品或技能配置 |
| `unity-tilemap-2d` | Unity 二维瓦片地图 | Tile Palette、规则瓦片或复合碰撞体 |
| `unity-navmesh` | Unity 寻路网格 | 烘焙导航、动态障碍、跨越链接或更新路径 |
| `unity-build-pipeline` | Unity 构建流程 | 脚本构建、IL2CPP、资源寻址或代码裁剪 |
| `unity-build-size` | Unity 包体分析 | 从构建报告定位贴图、音频和平台体积问题 |

## Unreal Engine

| 技能 | 主要用途 | 什么情况下用 |
| --- | --- | --- |
| `unreal-blueprints` | 虚幻引擎蓝图 | 事件图、接口、类型转换或事件分发 |
| `unreal-cpp-gameplay` | 虚幻引擎 C++ 玩法框架 | 反射宏、对象引用、角色框架或编译 |
| `unreal-enhanced-input` | 虚幻引擎增强输入 | 动作、映射上下文和触发事件绑定 |
| `unreal-behavior-trees` | 虚幻引擎 AI 决策 | 行为树、黑板、EQS 或 StateTree |
| `unreal-niagara` | 虚幻引擎粒子特效 | Niagara 发射器、参数、包围盒或模拟 |
| `unreal-packaging` | 虚幻引擎打包 | 定位 Cook、UAT、Pak 或 IoStore 故障 |

## Go 与 Web

| 技能 | 主要用途 | 什么情况下用 |
| --- | --- | --- |
| `ebitengine-game` | Go 与 Ebitengine 二维游戏 | 输入、缩放、资源、桌面或 WASM 构建 |
| `phaser-core` | Phaser 游戏场景与启动 | 场景生命周期、加载器、配置或版本迁移 |
| `phaser-arcade-physics` | Phaser 街机物理 | 碰撞与重叠、重力、速度、弹丸对象池 |
| `pixijs-rendering` | PixiJS 渲染和交互 | 精灵、容器、资源加载、指针拖动或升级 |
| `threejs-scene-setup` | Three.js 场景初始化 | 搭建渲染器、相机、渲染循环和窗口适配 |
| `threejs-gltf-loading` | Three.js 模型与骨骼动画 | GLB 加载、贴图压缩、动画混合或克隆 |
| `threejs-materials-lighting` | Three.js 材质与光照 | 金属质感、阴影、HDR 环境和色调映射 |

## Bevy、Pygame、LÖVE 与 Defold

| 技能 | 主要用途 | 什么情况下用 |
| --- | --- | --- |
| `bevy-ecs` | Rust 与 Bevy 实体组件系统 | 查询、调度、状态切换或无界面验证 |
| `pygame-core` | Python 与 pygame-ce 游戏循环 | 事件、渲染、矩形碰撞和精灵组 |
| `love2d-core` | Lua 与 LÖVE 游戏框架 | 回调、像素缩放、时间步或文件保存 |
| `defold-core` | Defold 场景与对象 | 消息、工厂、输入焦点、场景切换或 Bob 构建 |

## Roblox

| 技能 | 主要用途 | 什么情况下用 |
| --- | --- | --- |
| `roblox-luau` | Roblox 脚本开发 | Luau 类型、服务、实例与脚本运行位置 |
| `roblox-datastores` | Roblox 持久化 | 进出服存取、并发覆盖、会话锁和排行榜 |
| `roblox-ui` | Roblox 用户界面 | 多屏布局、安全区、手柄焦点或触摸控件 |
| `roblox-networking` | Roblox 网络消息 | 远程事件、服务端校验、权限和同步 |
| `roblox-characters` | Roblox 角色生命周期 | 重生、骨架、工具和 Humanoid |
| `roblox-physics` | Roblox 物理模拟 | 约束、射线、碰撞组、物体抖动和网络归属 |
| `roblox-studio-workflow` | Roblox Studio 工程操作 | 编辑现有场景、Rojo 项目或在 Studio 验证 |
| `roblox-simulator-economy` | Roblox 模拟经营数值 | 放置收益、升级花费、重生周期和概率 |
