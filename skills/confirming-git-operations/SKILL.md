---
name: confirming-git-operations
description: Use before any git or repository-hosting operation that changes commit history, branches, remotes, pull requests, or merge state, including commit, push, merge, rebase, cherry-pick, revert, branch deletion, tag creation, release, or PR creation/merge.
---

# Confirming Git Operations

## 核心原则

任何提交、推送、合并、PR、分支或历史变更操作，都必须先确认这是用户发起的行为。不是用户发起的，直接驳回；不因为计划、skill、模板、自动流程或“顺手收尾”而执行。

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

**长期放行的常规提交范围（无需二次确认）**：
- **个人技能仓库（`Personal-skill-tool` 的 `main` 分支）**：在通过脱敏检查与 `validate.py` / `sync.sh` 校验后，可直接执行常规 `git commit` 与 `git push`。
- **个人游戏仓库**：在完成验证后，可直接执行常规 `git commit` 与 `git push`。
- 上述放行仅限常规 `add` / `commit` / `push`，仍严禁 `force-push`、重写历史、删除分支或提交密钥。

`git add` / staging 会改变 index。只有当用户已经明确要求准备提交，或你正在执行用户确认过的提交流程时，才可以 staging；否则先询问。

## 判定用户是否发起

允许执行必须满足其中之一：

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
