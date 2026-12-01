# Agy Glass Console 插件生成提示词（原版留档）

> 触发 Skill：`/mcp-app-development`  
> 目标插件：`antigravity/plugins/agy-glass-console/`（已随本仓库备份源码，同步至 `~/.gemini/config/plugins/agy-glass-console/`）  
> 用途：用于在新环境复现、二次迭代或参考苹果级 Liquid Glass MCP App 插件的设计规范。

---

````markdown
/mcp-app-development 请为我的 Antigravity 桌面端开发一套名为「Agy Glass Console」的本地只读 MCP App 插件，包含两大部分：
1. 苹果级审美的「光感玻璃（Apple Liquid Glass）」上下文与模型使用详情工作台；
2. 与 agy 原生聊天输入框联动的「上下文 Chip（胶囊）」挂载与控制实现。

一、先调研再编码（关键前提）
1. 在写代码前，先只读检查我本机 ~/.gemini/ 下的真实会话日志与数据库结构（如 transcript.jsonl、conversations/*.db 等），确保解析器读取的是我本机真实存在的字段，不要盲写假数据。
2. 后端使用本机已有的 Node.js v22（优先用内置 node:sqlite 加 JSONL 增量解析，零外部服务、纯本地只读、不抓包、不触碰 OAuth 或 CDP）。
3. 所有供工作台 UI 轮询或读取数据的 MCP tool 必须声明 visibility 为 ["app"]，确保平时打开工作台不占用任何模型的上下文 Token。

二、苹果级「光感玻璃（Liquid Glass）」视觉规范
视觉质量与功能同等重要，请做成打磨精良的现代苹果成品，拒绝粗糙的极客仪表盘感：
1. 材质与光感：采用多层半透明毛玻璃（backdrop-filter: blur() saturate()）、1px 镜面高光描边（顶部柔和亮边加微妙渐变边框）、极淡的环境光折射底色与柔和多层弥散阴影。
2. 自适应主题：自动同步 Antigravity 宿主明暗主题（深色模式下为通透曜石光感玻璃，浅色模式下为温润磨砂白玻璃）。
3. 字体与排版：使用苹果系统字体栈（-apple-system, "SF Pro Display", "SF Pro Text"），所有 Token 数、百分比、缓存命中率、速率数字必须启用 font-variant-numeric: tabular-nums 等宽数字，刷新时不抖动；保持大量留白、精致的苹果风格分段控件（Segmented Control）与克制的细线条图标。
4. 动效与响应式：弹簧质感过渡动画（smooth cubic-bezier）；支持在 global 全屏视图展开为完整仪表盘，在窄宽度的 aux_pane 侧栏自动折叠为紧凑精致的垂直卡片与顶部悬浮玻璃胶囊条。

三、核心功能模块
1. 上下文窗口与压缩预警（Context Gauge）：
   双标尺展示，同时显示 Antigravity 的压缩触发预算（Compaction Budget）与模型原生上下文上限，支持一键切换视图。
   采用比例堆叠条加可切换的极简视觉网格，清晰拆解：Cached Prefix（命中缓存）、Fresh Input（新增输入）、Tool Outputs（工具输出）、Thinking（思考消耗）、Model Output（回复输出）。
2. 模型与缓存详情（Model & Telemetry）：
   展示当前会话使用的模型名称、最近轮次 Token 增长趋势图、Prompt Cache 命中率（单轮与会话均值）、生成速度（tok/s，若日志有时间戳则计算）以及 Top 5 最耗 Token 的高开销步骤或文件（仅展示脱敏后的路径和体积，不泄露正文）。
3. 输入框 Chip 联动实现（基于 app.updateModelContext()）：
   在工作台内设计一组可点选的光感玻璃 Chip（如：上下文快照、缓存诊断、Top 高耗文件清单、压缩前交接摘要）。
   点击任意 Chip 或切换勾选状态时，实时调用 Antigravity 官方 app.updateModelContext() 接口，把精简结构化的状态挂载到 agy 原生聊天输入框的下一条消息中（呈现为原生 Context Pill/Chip），并在工作台顶部用呼吸光效指示当前已挂载的 Chip 数量，同时提供一键「清空已挂载 Chip」按钮。
   若某条记录关联本地文件，支持点击通过 com.google.antigravity/toggle-aux-pane 直接在侧栏打开该文件。

四、入口、验证与交付
1. 通过 com.google.antigravity/ui 注册两个入口：aux_pane（侧栏面板）和 global（左侧全屏工作台）。
2. 开发完成后，先在内置浏览器中分别渲染明暗两种主题以及窄屏和宽屏布局，截图自检光感玻璃的对比度、文字清晰度与排版细节，把不精致的地方优化到位。
3. 运行 agy plugin validate --strict 确保插件结构完全合规。
4. 安装到本机插件目录前，先询问我确认，再给出安装和启用指引。
````
