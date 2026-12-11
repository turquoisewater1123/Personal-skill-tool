---
name: plannotator
description: Use when the user wants to review, batch-annotate, or iteratively edit local documents (Markdown, text, HTML, folders, URLs), Feishu/Lark docs (via lark-cli), or code diffs/PRs in a browser and send structured feedback back to the AI agent. Triggers on "plannotator", "浏览器批注", "划词批注", "浏览器审文档", "循环审阅", "浏览器看改动", "飞书文档批注".
---

# Plannotator 浏览器批注与审阅工作流

使用本机 `plannotator` CLI 在浏览器中打开文档或代码 Diff，让用户通过划词批注、标删除、写替换建议一次性批量反馈，并由 AI 自动回收 `stdout` 结果落盘修改。

## 1. 环境检查

先确认 `plannotator` 可用（默认安装于 `~/.local/bin/plannotator`）：

```bash
which plannotator && plannotator --version
```

若未安装，先向用户说明原因并经确认后，使用**纯二进制模式**安装（避免改写各 AI 工具的 Skill/Hook 配置）：

```bash
curl -fsSL https://plannotator.ai/install.sh | bash -s -- --minimal
```

## 2. 场景路由与常用命令

| 场景 | 推荐命令 | 说明 |
| :--- | :--- | :--- |
| 单篇或多篇文档批注 | `plannotator annotate <file1.md> [file2.md] --gate --title "<标题>"` | 支持 `.md` / `.txt` / `.html`，多文件合并为一次审阅 |
| 整目录文档批量审阅 | `plannotator annotate <dir/> --gate --title "<标题>"` | 浏览器左侧带文件树，一次打包回传多篇批注 |
| 网页内容批注 | `plannotator annotate <https://...> --gate` | 可加 `--no-jina` 改用本地抓取转换 |
| 本地 Git 改动审查 | `plannotator review --gate [DIRECTORY]` | 可选 `--diff-type uncommitted\|staged\|last-commit\|branch`、`--base <ref>` |
| PR / MR 审查 | `plannotator review --gate <PR_URL>` | 支持 GitHub / GitLab / Bitbucket / Gitea |

- `--gate`：在页面上同时提供 **Approve** 与 **Send Feedback** 按钮，适合审阅签字闭环。
- `--json`：需要机器可靠解析状态时添加，输出 `{ "decision": "approved" | "annotated" | "dismissed", "message": "..." }`。
- `--browser none`：禁止自动弹外部系统浏览器，仅打印 `http://localhost:<port>`（配合宿主内置浏览器或无头环境使用）。

## 3. 调起与回传闭环规范

1. **自适应打开方式（不写死特定宿主）**：
   - **有内置浏览器的宿主**（如 Antigravity、带内置浏览器的 Codex / Cursor 等）：启动 `plannotator` 时默认加 `--browser none`，拿到 `http://localhost:<port>` 后优先用**当前宿主自带的内置浏览器**打开，避免切到外部浏览器窗口；
   - **无内置浏览器的纯终端宿主**（如纯命令行 Claude Code / CLI）：不加 `--browser none`，让 `plannotator` 自动唤起系统默认浏览器，同时把本地链接发给用户备用。
2. **后台运行与等待**：`plannotator annotate` / `review` 会持续阻塞直到用户提交或关闭页面。调起后将本地链接告知用户并等待命令自然结束，**禁止轮询或提前终止进程**。
3. **解析回传并精准落盘**：
   - **有批注反馈（Send Feedback / annotated）**：逐条落实 Comment、Delete、Replace 意见到对应原文件；修改 `.md` 后读盘核对确认真实落盘。
   - **通过（Approve / approved）**：若无备注直接进入下一步；若为「Approved with Notes」，将备注作为补充指导吸收。
   - **直接关闭（dismissed / 空输出）**：说明未收到批注，不擅自改动文件。
4. **完成对账**：回复中简要列出「批注条目 → 实际修改点」，并询问是否需要再开一轮 `plannotator` 复核。

## 4. 自动多轮循环审阅（Loop until Approve）

当用户要求“循环审阅 / 持续改稿 / 改完自动弹下一轮直到点 Approve”时：
1. 每轮收到 **Send Feedback** 后，立即按批注逐条修改原文件并读盘核对；
2. 简要回报本轮修改摘要的同时，**自动拉起下一轮** `plannotator annotate <file> --gate --title "<标题>（第 N 轮）"`，让用户在浏览器里继续精修，无需手动刷新旧标签页；
3. 直到用户点击 **Approve**、直接关闭无反馈，或明确说结束为止。

## 5. 飞书文档 ↔ Plannotator 联动闭环（配合 `lark-cli`）

当用户给出飞书云文档 / Wiki 链接并希望用浏览器批量划词修改时，联动本机 `lark-cli`（遵守 `lark-cli` Skill 规范）：
1. **拉取正文**：Wiki 节点先 `lark-cli wiki +node-get --node-token "<url>" --as user` 确认 `obj_type` 为 `docx`，再执行 `lark-cli docs +fetch --doc "<url>" --doc-format markdown --as user`，将正文写入临时文件 `/private/tmp/plannotator-lark-<slug>.md`；
2. **浏览器批注与精修**：用 `plannotator annotate /private/tmp/plannotator-lark-<slug>.md --gate --title "<文档标题>"` 发起单轮或多轮循环审阅，按批注修改本地 `.md` 直至用户点 **Approve**；
3. **确认后回写飞书**：回写属于外发写操作，**执行前必须先向用户确认写回方式**（更新原文档 `lark-cli docs +update` 还是另建副本 `lark-cli docs +create`）；动手前先查阅 `lark-cli docs +update --help` 或 `lark-cli skills read lark-doc`，遇 `high-risk-write` 门禁先获确认再执行。

## 6. 安全与卫生红线

- 默认仅限本机 `127.0.0.1` 回环访问；**禁止擅自添加** `--tailscale` 或 `--cloudflare-access` 暴露到外部网络，除非用户明确要求。
- 临时演练或草稿文档放在 `/private/tmp/`，不散落到业务仓库根目录。
