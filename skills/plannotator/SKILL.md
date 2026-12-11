---
name: plannotator
description: Use when the user wants to review, batch-annotate, or edit local documents (Markdown, text, HTML, folders, URLs) or code diffs/PRs in a browser and send structured feedback back to the AI agent. Triggers on "plannotator", "浏览器批注", "划词批注", "浏览器审文档", "浏览器看改动", "审阅反馈".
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
- `--browser none`：仅在无图形界面或不想自动弹窗时使用，将打印的 `http://localhost:<port>` 发给用户手动打开。

## 3. 调起与回传闭环规范

1. **后台运行与等待**：`plannotator annotate` / `review` 会持续阻塞直到用户提交或关闭页面。调起后将本地链接告知用户并等待命令自然结束，**禁止轮询或提前终止进程**。
2. **解析回传并精准落盘**：
   - **有批注反馈（Send Feedback / annotated）**：逐条落实 Comment、Delete、Replace 意见到对应原文件；修改 `.md` 后读盘核对确认真实落盘。
   - **通过（Approve / approved）**：若无备注直接进入下一步；若为「Approved with Notes」，将备注作为补充指导吸收。
   - **直接关闭（dismissed / 空输出）**：说明未收到批注，不擅自改动文件。
3. **完成对账**：回复中简要列出「批注条目 → 实际修改点」，并询问是否需要再开一轮 `plannotator` 复核。

## 4. 安全与卫生红线

- 默认仅限本机 `127.0.0.1` 回环访问；**禁止擅自添加** `--tailscale` 或 `--cloudflare-access` 暴露到外部网络，除非用户明确要求。
- 临时演练或草稿文档放在 `/private/tmp/`，不散落到业务仓库根目录。
