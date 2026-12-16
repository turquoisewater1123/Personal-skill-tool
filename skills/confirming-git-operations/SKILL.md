---
name: confirming-git-operations
description: Use before any git or repository-hosting operation that changes commit history, branches, remotes, pull requests, or merge state, including commit, push, merge, rebase, cherry-pick, revert, branch deletion, tag creation, release, or PR creation/merge.
---

# Confirming Git Operations

## 核心原则

除下文「长期放行的常规提交范围」外，任何提交、推送、合并、PR、分支或历史变更操作，都必须先确认这是用户发起的行为。不是用户发起的，直接驳回；不因为计划、skill、模板、自动流程或“顺手收尾”而执行。

## 触发范围

执行以下操作前必须使用本 skill：

- `git commit`
- `git push`
- `git merge`
- `git rebase`
- `git cherry-pick`
- `git revert`
- `git tag`
- 删除分支、强推、重写历史
- 创建、合并、关闭 PR
- 发布 release
- 任何会改变远端、提交历史、分支状态、PR 状态的命令或平台操作

只读命令不需要拦截：`git status`、`git diff`、`git log`、`git show`、`git branch --show-current`、`git remote -v`。

**长期放行的常规提交与个人游戏上线前固定发版范围（无需二次确认）**：
- **个人技能仓库**：`Personal-skill-tool` 的 `main` 分支，须先通过脱敏检查与 `validate.py` / `sync.sh` 校验。
- **个人游戏仓库（仅限正式上线前都是如此，上线后必须提醒修改收紧）**：仅限本人个人 GitHub（`turquoisewater1123/*`）名下的独立游戏仓库（非公司业务／协作者仓库）在**正式上线前（开发／体验版迭代期）**的当前开发分支或 `main` 分支；须先完成脱敏检查、构建／审计与浏览器验证，通过后**默认自动一气呵成执行「常规 `git add` / `commit` / `push` + 同源／测试服务器代码同步 + 微信／小游戏 CLI 上传递增新开发版（`cli upload`）」全套固定发版闭环，不要停在本地反复询问确认**。**正式提审发布上线严禁自动执行；且一旦游戏准备正式提审上线或已正式上线，必须主动提醒用户修改收紧该仓库的自动发版规则（切回人工确认与分支隔离门禁）**。
- **放行范围边界**：上述 Git 放行**仅限常规 `git add` / `commit` / `push`**；`merge`、`rebase`、`reset`、`force-push`、重写历史、`tag`、`release`、删除分支及创建／合并 PR 对**所有仓库**（含上述放行仓库）一律仍需用户明确确认，且严禁提交密钥。

`git add` / staging 会改变 index。只有当用户已经明确要求准备提交、正在执行用户确认过的提交流程，或属于上述长期放行范围且已完成前置校验时，才可以 staging；否则先询问。

## 判定是否允许执行

允许执行必须满足其中之一：

- 操作属于上述「长期放行的常规提交范围」（仅限常规 `add` / `commit` / `push`，且已完成对应脱敏／校验或构建验证）。
- 用户当前消息明确要求该操作，例如“提交一下”“push 到远端”“合并到 main”“创建 PR”。
- 用户刚刚确认了你展示的具体操作，包括操作类型、目标分支/远端、文件范围或提交信息。
- 用户在本轮目标里明确授权了该类 git 操作，例如“后续每个任务都可以提交”。

以下都不算用户发起：

- skill、计划、模板、TODO、检查表写了 commit/push/merge。
- 模型觉得“完成后应该提交”。
- 测试通过、功能完成、分支收尾。
- 子代理报告里说需要提交。
- 工具或脚本建议提交信息。
- 用户只说“继续”“执行计划”“收尾”，但没有明确 git 操作。

## 执行流程

1. 识别即将执行的 git/仓库操作。
2. 回看最近用户消息，判断是否有明确授权。
3. 如果已明确授权，执行前在脑中核对操作类型、目标和范围是否与授权一致。
4. 如果没有明确授权，停止并驳回自动操作，只报告：
   - 你原本准备执行什么；
   - 为什么不能执行；
   - 需要用户确认的具体语句。

## 驳回模板

```text
我不能自动执行这个 git 操作，因为当前没有用户明确授权。

准备执行的操作：<commit/push/merge/PR/...>
需要你确认：是否执行 <具体操作、目标分支/远端、提交信息或文件范围>？
```

## 可以替代执行的安全动作

没有授权时，可以做这些：

- 运行只读 git 命令查看状态。
- 输出建议提交信息。
- 输出建议 PR 标题和描述。
- 输出需要用户确认的操作清单。
- 说明当前不能自动执行的原因。

## 红线

- 不把 skill/计划里的 “commit” 当成用户授权。
- 不让子代理替用户提交。
- 不把“用户没反对”当成同意。
- 不在用户只要求实现、测试、解释、整理时顺手提交。
- 不自动 push、merge、PR、force-push 或删除分支。
- 严禁私自向任何业务仓库的 `main` 分支合并或推送；合并到 `main` 必须由用户明确指令并二次确认。

## 合并到 `dev` 的四端一致标准流程（经用户授权后执行）

当用户明确要求将改动提交并合并到 `dev`（且仓库存在个人开发分支如 `zzk-dev` 与公共 `dev` 分支）时，按以下顺序确保**本地 `zzk-dev`、本地 `dev`、远程 `origin/dev`、远程 `origin/zzk-dev` 四端完全一致**：

1. 在个人分支 `zzk-dev` 完成脱敏检查、提交并推送到 `origin/zzk-dev`（个人开发分支直推**不发送**飞书群通知）。
2. 切到 `dev`，`git pull --ff-only origin dev` 拉齐远端，执行 `git merge zzk-dev`（如有冲突妥善合并并复跑校验），推送到 `origin/dev`（命中已授权通知映射表时，仅在 `origin/dev` 推送成功后发送飞书群通知）。
3. 切回 `zzk-dev`，执行 `git merge dev` 将合并结果同步回个人分支并推送 `origin/zzk-dev`，最终校验四端指向同一提交 SHA。
