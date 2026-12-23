# Dual Collab Desktop Bridge (`dual-collab-bridge`)

为 `dual-agent-collab` Skill 提供 **Antigravity 桌面端（AGV App）原生项目侧栏会话桥接** 的官方本地 Sidecar 插件。

## 解决的问题

- 独立 `agy` CLI 使用 `~/.gemini/antigravity-cli/` 存储会话，不会出现在 Antigravity 桌面端左侧项目栏（`~/.gemini/antigravity/`）；且 `agy --mode plan` 会强制添加 `/plan ` 标题前缀。
- 本插件通过 Antigravity 官方 `sidecars/bridge` 常驻进程，复用桌面端注入的 `ANTIGRAVITY_LS_ADDRESS`、`ANTIGRAVITY_CSRF_TOKEN` 与 `ANTIGRAVITY_AGENTAPI_EXE`：
  1. **首轮建会话**：调用 `ConversationService/CreateConversation` 直接在指定 `projectId` 下创建桌面左栏可见会话，写入干净 `annotations.title`（无 `/plan ` 前缀）；
  2. **多轮续聊**：调用 `agentapi send-message --as-user --model=<locked_model>` 在同一桌面会话内续聊，吃满上下文记忆与 Prompt Cache；
  3. **弃旧换新与盲测归档**：调用 `ConversationService/UpdateConversation` 将旧会话或 `--ephemeral` 临时盲测会话自动设为 `archived: true`；
  4. **安全边界**：仅监听本机当前用户 `0600` UNIX Domain Socket `~/.gemini/antigravity/dual-collab-bridge.sock`，零公网/局域网端口暴露、零外部依赖。
