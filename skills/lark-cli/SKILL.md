---
name: lark-cli
description: Use whenever a task involves Feishu or Lark URLs (*.feishu.cn, *.larksuite.com) or Feishu/Lark docs, wiki, sheets, base, slides, drive, IM, calendar, tasks, approvals, mail, or minutes. Always use lark-cli instead of opening a browser.
---

# 飞书 / Lark CLI 路由规范

## 硬规则

- **禁止默认打开浏览器**：凡涉及飞书 / Lark 链接（`*.feishu.cn`、`*.larksuite.com`）或飞书生态内读取与操作，**一律优先通过本机 `lark-cli` 执行**。
- **唯一例外**：仅当用户明确要求打开浏览器界面，或核实 `lark-cli` 不支持该产品形态（例如纯前端第三方网页）且向用户说明后，才可使用浏览器。
- **不直接硬猜子命令**：`lark-cli` 二进制内嵌 25 个官方子技能；遇到不熟悉域或写操作前，先用 `lark-cli skills read <skill>` 或 `lark-cli <domain> --help` 查用法。

## 快速上手与内置技能发现

```bash
lark-cli doctor                 # 检查 CLI 版本、配置与 user/bot 登录态
lark-cli skills list            # 列出全部 25 个内置官方 skill
lark-cli skills read <name>     # 读取具体领域规范（如 lark-doc、lark-wiki、lark-shared）
```

## 常用链接与领域路由

| 链接路径 / 场景 | 首选命令与内置 Skill |
| :--- | :--- |
| Wiki 节点 (`/wiki/<token>`) | 先 `lark-cli wiki +node-get --node-token "<url>" --as user` 查 `obj_type`；若为 `docx` 则 `lark-cli docs +fetch --doc "<url>" --doc-format markdown --as user`（`lark-wiki`、`lark-doc`） |
| 云文档 (`/docx/<token>`) | `lark-cli docs +fetch --doc "<url>" --doc-format markdown --as user`（`lark-doc`） |
| Markdown 文件 | `lark-cli markdown ...`（`lark-markdown`） |
| 多维表格 (`/base/<token>`) | `lark-cli base ...`（`lark-base`） |
| 电子表格 (`/sheets/<token>`) | `lark-cli sheets ...`（`lark-sheets`） |
| 幻灯片 (`/slides/<token>`) | `lark-cli slides ...`（`lark-slides`） |
| 云盘 / 权限 / 下载 | `lark-cli drive ...`（`lark-drive`） |
| 消息 / 群聊 / 日历 / 任务 / 审批 / 邮件 / 妙记 / 会议纪要 / 妙搭 | `im` / `calendar` / `task` / `approval` / `mail` / `minutes` / `note` / `apps`（先 `lark-cli skills read lark-<domain>`） |

## 身份、路径与安全红线

1. **优先 `--as user` 读个人资源**：用户自己的文档、Wiki、日历、云盘需使用 `--as user`；`bot` 身份看不到未授权给应用的个人资源（常返回空结果而非明确报错）。
2. **输出契约**：`--format json`（默认）下以 `ok == true` 或退出码 `0` 判断成功，勿按旧 OpenAPI `code == 0` 判定。
3. **相对路径限制**：`--file`、`--output`、`--output-dir`、`@file` 仅接受当前工作目录内的相对路径；大 JSON 优先走 stdin。
4. **写操作与高风险门禁**：写入或删除前必须确认用户意图；支持 `--dry-run` 时先预览；若遇到退出码 `10`（`high-risk-write`），停下向用户确认后再追加确认 flag 重试，严禁静默绕过。
5. **严禁泄露凭证**：禁止在终端或文档输出 `appSecret`、`accessToken` 等敏感凭据；若 `lark-cli doctor` 显示未登录或缺权限，按 `lark-cli skills read lark-shared` 引导用户授权，不要擅自切回浏览器绕过。
