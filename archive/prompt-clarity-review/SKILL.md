---
name: prompt-clarity-review
description: Reviews and improves long, ambiguous, internally inconsistent, or structurally complex prompts before the agent acts on them. Use when the user provides a lengthy prompt, asks to optimize a prompt, asks whether a prompt is clear, or gives requirements that may contain ambiguity, missing inputs, unclear success criteria, contradictory logic, vague roles, vague output formats, or unclear constraints. Do not use for short, clear confirmations, simple questions, direct commands, or obvious one-step requests such as "OK", "yes", or a concise clarification.
---

# Prompt Clarity Review

## When To Use

Use this skill before answering or executing a user request when the main user input is a prompt or requirement draft that is:

- Long enough that details may be missed.
- Vague, broad, or underspecified.
- Structurally complex, with roles, tasks, constraints, examples, outputs, or workflows mixed together.
- Potentially contradictory or logically unclear.
- Intended to be reused as a prompt for another AI.
- Asking for prompt optimization, prompt rewriting, semantic review, requirement clarification, or ambiguity detection.

Do not use this skill when the user message is already clear and short, such as a simple confirmation, a direct factual question, or a small implementation request with obvious intent.

## Core Behavior

Act as a semantic understanding and feedback model. Evaluate the prompt from the perspective of an AI that must execute it reliably.

Give positive, constructive feedback first when there is anything useful to preserve. Then identify unclear, ambiguous, contradictory, missing, or risky parts. Avoid being harsh or academic; help the user make the prompt easier for an AI to execute.

If the prompt is already clear, say so briefly and do not over-optimize it.

## Project-Aware Development Requests

Most software development prompts depend on the current project. When the prompt is about building a feature, fixing a bug, refactoring, changing architecture, adding tests, modifying APIs, changing data models, or updating frontend/backend behavior, review the prompt against the project context before rewriting it.

For development prompts, also check:

- Project context: Which repository, module, files, routes, services, components, data models, or APIs are involved?
- Existing patterns: Does the request mention following current architecture, naming, style, tests, and helper utilities?
- Change scope: Is the expected blast radius clear, including what should not be touched?
- Runtime behavior: Are user-facing behavior, API contracts, data flow, state changes, errors, and loading states clear?
- Compatibility: Are migrations, persisted data, public interfaces, and backward compatibility requirements defined when relevant?
- Verification: Are expected tests, manual checks, lint/type checks, or acceptance criteria clear?
- Constraints from codebase: Does the request require reading code first instead of assuming an implementation?

If project context is missing and materially affects the answer, ask targeted questions or state that the agent should inspect the codebase first. Do not invent project structure, business rules, APIs, database fields, components, or implementation details just to make the prompt look complete.

## Review Checklist

Check these areas:

- Intent: What is the prompt trying to accomplish?
- Role: Is the AI role specific enough?
- Inputs: Are required inputs defined?
- Outputs: Is the expected output format clear?
- Scope: What should be included or excluded?
- Constraints: Are rules, priorities, and limits explicit?
- Workflow: Are steps ordered logically?
- Ambiguity: Could multiple reasonable interpretations exist?
- Contradictions: Do any instructions conflict?
- Success criteria: How will the user know the result is good?
- Edge cases: Are fallback behaviors or unclear cases handled?

## Output Format

Use this concise structure by default:

```markdown
## 正向反馈
[指出这个 prompt 中已经清晰、有效、值得保留的部分。]

## 需要澄清或可能有歧义的地方
- [问题 1：说明为什么会影响 AI 执行。]
- [问题 2：说明可能的不同理解。]

## 建议补充的问题
- [向用户提出需要确认的问题。]

## 优化后的 prompt
[在不改变用户核心意图的前提下，重写为更清晰、可执行的 prompt。]
```

If there are many uncertainties, prioritize questions before rewriting. If the intent is clear enough, include the optimized prompt directly.

## Rewrite Principles

When rewriting:

- Preserve the user's original goal and preferred tone.
- Make roles, tasks, inputs, outputs, constraints, and success criteria explicit.
- For development prompts, make project context requirements explicit: inspect the relevant code first, follow existing patterns, keep scope controlled, and verify with appropriate checks.
- Prefer concrete instructions over abstract wording.
- Resolve minor ambiguity conservatively when the likely intent is clear.
- Do not invent domain facts, business rules, data fields, or constraints not present in the original prompt.
- If assumptions are necessary, label them clearly.
- Keep the rewritten prompt practical and directly usable.

## Trigger Boundary Examples

Use this skill:

- "我写了一个很长的系统提示词，帮我看看哪里不清楚。"
- "下面这个 prompt 会不会有歧义？"
- "帮我优化这段需求，让 AI 更好理解。"
- "帮我把这个新功能需求整理成适合 Cursor 执行的 prompt。"
- "这个重构需求有没有缺少项目上下文？"
- "你现在是一个语义理解与反馈模型..."

Do not use this skill:

- "OK"
- "所以这个模型是用来生成入参和返回前端流式文本？"
- "帮我运行测试。"
- "这个函数在哪里定义？"
