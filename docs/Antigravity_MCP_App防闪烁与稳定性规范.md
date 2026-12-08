# Antigravity MCP App 防闪烁与客户端稳定性规范

> 适用范围：所有自研 Antigravity MCP App 插件（如 `agy-glass-console`），以及 macOS Apple Silicon 下的 Antigravity / Electron 客户端界面排障。

---

## 一、自研 MCP App 防闪烁开发准则（通用公共能力）

在 Antigravity（基于 Electron + Chromium Skia Graphite / Metal）中，MCP App 运行在独立沙箱 `iframe` 内。以下 4 条规范用于根治渲染闪烁与 GPU 进程高负载：

1. **显式关闭 `@modelcontextprotocol/ext-apps` 默认 `autoResize`**
   - 默认 `new App(info, caps)` 会开启 `autoResize: true`，其内部 `setupSizeChangedNotifications()` 在每帧 `requestAnimationFrame` 中将 `document.documentElement.style.height` 临时切为 `"max-content"` 再恢复，并触发 `ResizeObserver` → `ui/notifications/size-changed` 循环。
   - **标准写法**：
     ```js
     const app = new App({ name: '...', version: '1.0.0' }, {}, { autoResize: false });
     ```
   - `aux_pane` 和 `global` 视图会自动铺满宿主容器，无需上报尺寸；仅在 `displayMode === 'inline'` 且实际高度变化超过阈值（如 `> 4px`）时单次上报受限高度。

2. **严禁跨 `iframe` 堆叠高模糊 `backdrop-filter` 与 60fps 无限动画**
   - 在 macOS Chromium（Skia Graphite / Dawn Metal）的跨进程 `iframe` 中，多层嵌套 `backdrop-filter: blur()`、`background-attachment: fixed`、`position: sticky` 叠加模糊以及无限 `keyframes`（如 60fps `box-shadow` 呼吸动画）会持续使周边图层失效重算，推高 `gpu-process` 与 `WindowServer` 负载。
   - **标准替代方案**：使用多层半透明渐变填充 + `1px` 顶部/侧边镜面高光描边 + 柔和静态投影呈现 Liquid Glass 质感，静止状态下保持 **0 帧重绘**。

3. **前端轮询必须做签名比对，数据无变化时零 DOM 写入**
   - 轮询前计算关键字段签名（如 `stepCount`、`turnCount`、`totalTokens`、`sessions` 列表）；签名一致时直接跳过 `renderAll()`，禁止无条件全量重写 `innerHTML`（尤其避免重建 `<select>` 与 `<svg>` 渐变定义）。
   - 轮询周期建议 `>= 10s`，且绑定 `document.visibilityState === 'visible'`、并发锁 `isFetching` 与 `pagehide` 定时器清理。

4. **后端增量解析与 SQLite 单次查询**
   - `listSessions()` 合并单次只读查询并记录全部已知 `conversation_id`，避免每次轮询遍历历史 `brain/` 全量目录；JSONL 增量读取配合有界 LRU 缓存（如上限 30 条）与快速摘要缓存，保证热轮询耗时控制在毫秒级（实测 `< 2 ms`）。

---

## 二、macOS 客户端整窗「若隐若现闪烁」快速排障手册

当插件已关闭或本身 CPU 为 `0%`，但 Antigravity 桌面端仍出现整屏微闪、`WindowServer` / `Antigravity Helper (gpu-process)` CPU 居高不下时，按以下顺序定位：

1. **退出 macOS 原生全屏 + 清理混用刷新率外接屏冲突**
   - 在 Apple Silicon（ProMotion `120Hz` 内建屏）外接 `60Hz` 显示器时，Electron 原生全屏（`isFullScreen: true`）叠加桌面悬浮球（如高于 `layer=0` 的浮窗）会阻断 Direct-to-Display 直通渲染，触发高频合成闪烁。
   - 处理：按 `Ctrl + Cmd + F` 退出原生全屏改用普通窗口；或临时将内建屏刷新率对齐 `60Hz`；移开全屏上方的第三方悬浮球。

2. **清理残留失效本地预览页**
   - 检查右侧栏 `aux-pane` 是否挂着指向已关闭本地端口（如 `127.0.0.1:4789`）的旧浏览器标签页并关闭。

3. **带参数重启兜底（注意 Electron 内部参数覆盖）**
   - Antigravity 内部可能自带 `--disable-features=...` 覆盖外部同名参数；若需强制绕过 GPU 合成闪烁，完全退出（`Cmd + Q`）后使用独立开关启动：
     ```bash
     open -a /Applications/Antigravity.app --args --disable-gpu-compositing
     ```
