---
name: worktrunk-project-workflow
description: Sets up and uses Worktrunk for local parallel development with one task per independent worktree directory. Use when the user asks in plain language to create a new task directory, open an independent workspace, work on a feature without affecting current changes, avoid stash, avoid switching branches, run multiple tasks in parallel, create a feature from dev/main/current branch, or configure a project for this workflow. Trigger examples include "从 dev 拉一个新任务目录", "基于当前分支开一个独立目录", "给这个重构任务单独开个工作目录", "不要影响我现在的改动", and "并行做支付功能". The user does not need to mention Worktrunk by name.
---

# Worktrunk Project Workflow

## Purpose

Use Worktrunk as the default tool for local Git worktree workflows:

- One task = one branch = one independent directory.
- Multiple features, fixes, refactors, or AI agents can run in parallel.
- Avoid `git stash` and frequent branch switching in the same directory.
- Keep each task's uncommitted files isolated from other tasks.

The user may describe the goal casually. Interpret phrases like "新任务目录", "独立目录", "单独开个工作目录", "不要影响当前改动", "并行开发", "从 dev 拉一个任务", or "基于当前分支开一个目录" as requests to use Worktrunk.

## First Check

Before using Worktrunk in a project:

1. Check whether `wt` is installed with `wt --version`.
2. If missing, install it when appropriate:
   - Homebrew: `brew install worktrunk`
   - Cargo: `cargo install worktrunk`
   - Conda: `conda install -c conda-forge worktrunk`
   - Pixi: `pixi global install worktrunk`
   - then run: `wt config shell install`
3. Ask the user to restart the terminal or source the shell config if directory switching does not work.
4. Confirm the current directory is inside the intended Git repository.

Do not clone the Worktrunk GitHub repository just to use Worktrunk. The installed `wt` CLI is the tool.

## Daily Task Flow

When the user asks to create a new independent task directory:

1. Identify the base branch:
   - If the user says `dev`, `main`, or another branch, use that.
   - If the user says "当前分支", use `--base=@`.
   - If unclear, ask one short question or infer conservatively from the current branch.
2. Identify or create a branch name:
   - Use a clear name like `feature/login`, `fix/order-status`, or `refactor/payment`.
   - If the user did not provide one, propose a concise branch name from the task.
3. Create and switch to the worktree:
   - From a named base branch: `wt switch --create <branch> --base <base>`
   - From the current branch: `wt switch --create <branch> --base=@`
4. After switching, tell the user:
   - the new branch name
   - the new directory/worktree
   - what base it was created from
   - the next useful command, such as installing deps or running tests

## Project Setup Flow

When the user asks to configure a project for this workflow:

1. Inspect the project first. Do not assume the stack.
2. Detect language, package manager, test commands, ignored env files, and existing project conventions.
3. Create minimal Worktrunk configuration only when useful:
   - `.config/wt.toml`
   - `.worktreeinclude`
   - optional project usage doc such as `worktrunk-local-best-practices.md`
4. Prefer copying safe ignored files like `.env.example`, `.env.local`, or `.env` only when appropriate for the project.
5. Configure lightweight hooks only when there is a reliable, fast command.
6. Do not hard-code example-specific environment names such as `viznow`.

## Plain-Language Examples

These should trigger this skill:

- "从 dev 拉一个新任务目录，做登录功能。"
- "基于当前分支开一个独立目录，修复订单状态 bug。"
- "给这个重构任务单独开个工作目录，不要影响我现在的改动。"
- "我想并行做支付功能，帮我从 dev 开一个新目录。"
- "帮我给当前项目配置成一个任务一个目录的并行开发方式。"
- "我不想 stash，也不想来回切分支，帮我开个新任务空间。"

The user does not need to say "Worktrunk".

## Safety Rules

- Never delete a worktree or branch unless the user clearly asks.
- Before merge or remove operations, check status and explain what will happen.
- Do not use destructive Git commands like hard reset unless explicitly approved.
- Respect existing uncommitted changes.
- If the current directory is not the intended repository, stop and ask.

## Minimal Commands To Remember

Use these commands when relevant:

```bash
wt list
wt switch --create feature/name --base dev
wt switch --create task/name --base=@
wt switch -
wt merge -y
wt remove task/name
wt config show
```
