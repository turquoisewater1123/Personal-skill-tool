# 通用逆向工具清单

## 何时使用

- 已有可读源码或公开规范，先核对它和实际行为。只有截图、录屏或交互结果时，先做黑盒对照。Craft Anything 仍在早期阶段，只作可选参考。音视频工具只承担取样。
- 自有或已获授权的 JavaScript / Electron 模块，使用 REA 的静态报告定位模块和导出，再回到可观察的输入输出验证。尽量只给最小目录。
- 自有或获准分析的 Android 程序，用 JADX 查看 Java / DEX 层，REA 的 Android 集成单独依赖 headless 组件。JADX 无法说明所有原生逻辑，更不能证明服务端如何实现。
- 原生程序确有必要时，再准备 Ghidra。仅有源码目录不代表已有发行包。其他以格式或行为为主的问题用目标平台的公开规范及相应解析器即可。

## 入口

在此技能的目录中执行。脚本默认只检查本地文件。仅在工具来源已确认、允许执行且目标属于当前授权范围时运行其他命令。需要时用 `RE_TOOLS_HOME`、`RE_NODE`、`RE_JAVA_HOME` 指定独立目录、Node 可执行文件或 JDK 根目录。

```sh
python3 scripts/tools.py status
python3 scripts/tools.py verify
python3 scripts/tools.py verify rea
python3 scripts/tools.py android doctor --provider jadx --json
python3 scripts/tools.py rea --version
python3 scripts/tools.py jadx --version
```

`verify` 只在临时目录生成无敏感信息的 JavaScript 与 Java 样本。分别检查 JS 模块导出、Android 组件握手和 JAR 反编译。每项独立报错，任一失败就返回非零。握手不代表已处理真实 APK。工具不在目标机器时，优先完成不依赖它的部分。

## 来源与复装

工具均在个人目录 `~/.local/share/reverse-engineering` 下。源码放 `sources/`，独立运行包放 `runtime/`，官方原包放 `packages/`。个人仓库仅保存工作流、诊断脚本和版本依据。恢复运行环境不需要下载全部源码。

| 项目 | 记录版本与源码提交 | 本机用途 |
| --- | --- | --- |
| [REA](https://github.com/morluto/rea) | npm 7.1.0，参考源码 `a4d0ef1` | 通用 CLI，按需检出相关模块 |
| [JADX](https://github.com/skylot/jadx/releases/tag/v1.5.7) | 1.5.7，`c1ef501` | 独立 CLI |
| [jadx-headless-mcp](https://github.com/1013503897/jadx-headless-mcp/releases/tag/v0.8.0) | 0.8.0，`2b2a560` | REA 版本指定的 Android 后端 |
| [Ghidra](https://github.com/NationalSecurityAgency/ghidra/releases/tag/Ghidra_12.2_build) | 12.2，`8ca9077` | 原生分析参考源码，按需检出。运行时另需对应正式发行包和 64 位 JDK 25 |
| [Craft Anything](https://github.com/storytold/craft-anything/tree/v0.7.0) | 0.7.0，`147ae6f` | 按需检出分析、证据和格式模块，无常驻服务 |

### 在新设备准备核心 CLI

先检查已有工具。联网或安装前按用户规则确认范围。以下是 Apple Silicon 的复装方式，其他平台应核对各自架构的依赖包。只在新的空目录中操作，避免覆盖用户原有配置。

1. 准备符合 REA 7.1.0 要求的 Node（`^22.23.4 || ^24.22.1 || >=26.12.1`）和带 javac 的 JDK 17+。本机已验证的组合为 Node 24.22.3、Java 21。macOS 使用系统开发者命令行工具编译 REA 辅助组件。
2. 通过 [npm 官方包](https://www.npmjs.com/package/rea-agents/v/7.1.0) 核对项目来源与完整性。以下命令仅在已授权安装时运行，不启用全局安装、安装脚本、常驻服务或可选动态分析组件。

```sh
base="${RE_TOOLS_HOME:-$HOME/.local/share/reverse-engineering}"
mkdir -p "$base/runtime/rea" "$base/packages"
npm install --prefix "$base/runtime/rea" --registry=https://registry.npmjs.org --save-exact --ignore-scripts --omit=optional --no-fund --no-audit rea-agents@7.1.0 @napi-rs/lzma-darwin-arm64@1.5.3 @lydell/node-pty-darwin-arm64@1.1.0
```

3. 下载 [JADX 跨平台 zip](https://github.com/skylot/jadx/releases/expanded_assets/v1.5.7) 与 [REA 指定的组件](https://github.com/morluto/rea/blob/a4d0ef1d207adedfcfa1bafe2a6a08a5c7ddabc5/src/android/JadxRelease.ts)。用 `shasum -a 256` 分别与下表比对。校验失败立即停用该包。JADX 解压至 `runtime/jadx`，JAR 保持原名放入 `packages/`。

| 官方文件名 | SHA-256 |
| --- | --- |
| `jadx-1.5.7.zip` | `1755e4242ade71a077438723689f404079592ec7764a3a0572f98fef94ebcbf3` |
| `jadx-headless-mcp-0.8.0-all.jar` | `4b9a01c23845c123c217840182d2b5f2c26a7ca20dec3d08810b310fc80a2372` |

4. 从本技能目录运行 `python3 scripts/tools.py verify`。升级时一起核对官方发布说明、REA 和后端的配套版本、摘要及自测断言。保留原版本直至新版本通过。

## 常见误判

- 只有摘要时看不到导出名，需要核对完整的分析结果。不要从进度日志或输入文件名推断成功。
- macOS 如果提示 Swift 模块缓存不可写，检查 `REA_DARWIN_MODULE_CACHE_PATH`。脚本默认使用临时缓存。若出现 baseline_unavailable 或进程归属检查失败，先核对本地执行权限；需要提升权限时明确请求，禁止关闭系统保护。
- JADX 可能把默认包写到 `sources/defpackage/`。检查唯一输出文件的内容，不依赖固定层级。
- 只校验过来源版本或下载包时，还不能宣称目标分析成功。报告不粘贴凭据、完整应用源码或原始私有数据。
