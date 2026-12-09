# Antigravity MCP App 防闪烁与客户端稳定性规范

> 适用范围：所有自研 Antigravity MCP App 插件（如 `agy-glass-console`），以及 macOS Apple Silicon 下的 Antigravity / Electron 客户端界面排障。

---

## 一、自研 MCP App 防闪烁开发准则（通用公共能力）

在 Antigravity（基于 Electron + Chromium Skia Graphite / Metal）中，MCP App 运行在独立沙箱 `iframe` 内。以下 4 条准则用于根治渲染闪烁与 GPU 进程高负载：

1. **显式关闭 `@modelcontextprotocol/ext-apps` 默认 `autoResize`，且不主动调用 `sendSizeChanged()`**
   - 默认 `new App(info, caps)` 会开启 `autoResize: true`，其内部 `setupSizeChangedNotifications()` 在每帧 `requestAnimationFrame` 中将 `document.documentElement.style.height` 临时切为 `"max-content"` 再恢复，并触发 `ResizeObserver` → `ui/notifications/size-changed` 振荡。
   - **重要陷阱**：Antigravity 所有视图（含 `aux_pane` / `global`）上报的 `hostContext.displayMode` 均为 `"inline"`，不可用 `displayMode === 'inline'` 作为上报 `sendSizeChanged()` 的开关。
   - **标准写法**：
     ```js
     const app = new App({ name: '...', version: '1.0.0' }, {}, { autoResize: false });
     ```

2. **严禁跨 `iframe` 使用 `backdrop-filter`、`background-attachment: fixed`、`position: sticky` 与 `@keyframes` 动画**
   - 在 macOS Chromium（Skia Graphite / Dawn Metal）的跨进程 `iframe` 中，`backdrop-filter: blur()`、`background-attachment: fixed`、`position: sticky` 以及 CSS `@keyframes` 动画（尤其是无限呼吸动画）会持续推高 `gpu-process` 与 `WindowServer` 负载并引发闪烁。
   - **标准替代方案**：使用多层半透明渐变填充 + `1px` 顶部/侧边镜面高光描边 + 柔和静态投影呈现 Liquid Glass 质感；过渡仅限精确属性（如 `border-color`、`opacity`），禁止 `transition: all`，静止状态下保持 **0 帧重绘**。

3. **禁止后台 `setInterval` 轮询，改为按需/手动刷新 + 签名比对**
   - 仅在面板打开（`ontoolresult` / 首次加载）、切换会话或用户点击手动刷新按钮时拉取数据；不使用后台 `setInterval` 定时唤醒与重绘。
   - 渲染前先对核心字段做签名比对（`computeTelemetrySignature`），数据无变化时 **0 DOM 写入**。

4. **后端增量解析与 SQLite 单次查询**
   - `listSessions()` 合并单次只读查询并记录全部已知 `conversation_id`，避免每次遍历历史 `brain/` 全量目录；JSONL 增量读取配合有界 LRU 缓存（上限 30 条）与快速摘要缓存，保证热读取耗时控制在毫秒级（实测 `< 2 ms`）。

---

## 二、macOS 客户端整窗「若隐若现闪烁」快速排障手册

当插件已关闭或本身 CPU 为 `0%`，但 Antigravity 桌面端仍出现整屏微闪、`WindowServer` / `Antigravity Helper (gpu-process)` CPU 居高不下时，按以下顺序定位：

1. **退出 macOS 原生全屏 + 清理混用刷新率外接屏冲突**
   - 在 Apple Silicon（ProMotion `120Hz` 内建屏）外接 `60Hz` 显示器时，Electron 原生全屏（`isFullScreen: true`）叠加桌面悬浮球（高于 `layer=0` 的浮窗）会阻断 Direct-to-Display 直通渲染，触发高频合成闪烁。
   - 处理：按 `Ctrl + Cmd + F` 退出原生全屏改用普通窗口；必要时将内建屏刷新率对齐 `60Hz`；移开或关闭覆盖在全屏之上的第三方悬浮球。

2. **清理残留失效本地预览页**
   - 检查右侧栏 `aux-pane` 是否挂着指向已关闭本地端口（如 `127.0.0.1:4789`）的旧浏览器标签页并关闭。

3. **带独立参数重启兜底（注意 Electron 内部参数覆盖）**
   - Antigravity 内部自带 `--disable-features=...` 会覆盖外部传入的 `--disable-features=SkiaGraphite`；需强制绕过 GPU 合成闪烁时，完全退出（`Cmd + Q`）后使用独立开关启动：
     ```bash
     open -a /Applications/Antigravity.app --args --disable-gpu-compositing
     ```
