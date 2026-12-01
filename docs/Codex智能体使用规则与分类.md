# Codex 智能体使用规则与分类

更新日期：2026-07-09

## 定位

这里的“智能体”指从 Agency Agents 安装到 Codex 的自定义 Agent。它们主要是专家角色配置，不是 Skill，不是 Tool，也不是独立模型。

已安装位置：

- Codex Agent 目录：`/Users/zzk/.codex/agents/`
- 工作区备份：`/Users/zzk/Documents/Codex/2026-07-08/yo/work/agency-agents-install-set/`
- 来源目录：`/Users/zzk/.agency-agents/`

## 使用规则

1. 默认不把 Agent 当成自动插件使用。简单问题直接处理，复杂任务才引入对应专家视角。
2. Agent 通常需要明确触发，例如“用 Code Reviewer 复核一下”“从最小改动角度看”“先用 UX Architect 理顺结构”；常用说法写在各 Agent 表格里。
3. Agent 只提供角色、判断框架和执行风格，不自带新模型、不自带额外工具、不绕过当前 Codex 的权限和确认规则。
4. 涉及写文件、联网下载、安装依赖、修改环境、Git 状态变更、删除文件等操作时，仍按用户确认规则执行。
5. 大改动优先先用架构类 Agent 做方案和风险判断，再进入实现；小改动优先用 Minimal Change Engineer 控制范围。
6. UI 相关任务优先区分两步：UX Architect 先理顺结构和信息层级，UI Designer 再提升视觉质量，Frontend Developer 最后落代码。
7. 多 Agent 适合用在复杂任务、并行审查、架构取舍和交付前复核；不适合每个小问题都调用。
8. 新增 Agent 前先读它的说明，确认不会和本地工作习惯冲突，再安装到 Codex Agent 目录。

## 工程类 Agent

| Agent | 主要用途 | 适合场景 | 常用触发口令 |
|---|---|---|---|
| Code Reviewer | 从正确性、安全、性能、可维护性角度做代码审查 | 改完代码后复核，合并前查风险 | 找专家复核一下；用 Code Reviewer 看风险 |
| Minimal Change Engineer | 控制改动范围，避免顺手重构和过度设计 | 修 bug、小需求、用户强调“别乱改”时 | 从最小改动角度做；别扩大范围 |
| Codebase Onboarding Engineer | 阅读陌生代码库，追踪入口、模块和调用链 | 新项目摸底、理解旧逻辑、定位修改点 | 先读一下这个项目；帮我找入口和调用链 |
| Software Architect | 判断系统边界、模块职责、兼容性和架构取舍 | 大改动、拆模块、服务化、核心流程调整前 | 先做架构判断；先给我方案和风险 |
| Backend Architect | 设计 API、数据库、服务端模块和云端边界 | 后端接口、权限、数据模型、服务拆分 | 用后端架构视角看；接口和数据模型先设计 |
| Frontend Developer | 实现前端页面、组件、响应式和交互细节 | 页面开发、组件实现、前端体验优化 | 前端落代码；把这个页面实现出来 |
| Database Optimizer | 分析 schema、索引、查询计划和数据库性能 | 慢查询、报表性能、检索性能、数据结构设计 | 查数据库性能或索引；帮我看慢查询 |
| Technical Writer | 编写 README、API 文档、使用说明和工程记录 | 需要长期沉淀、交付说明、上手文档时 | 帮我沉淀说明文档；写成长期文档 |
| Prompt Engineer | 优化提示词结构、输入输出、约束和成功标准 | 复杂 prompt、要让另一个 AI 稳定执行时 | 帮我优化这个 prompt；先拆解这个提示词 |
| Multi-Agent Systems Architect | 设计多 Agent 协作、上下文交接、失败恢复和人工确认点 | 复杂任务需要多个专家并行或流水线协作时 | 开并行专家看一下；设计多 Agent 协作流程 |

## UI 与体验类 Agent

| Agent | 主要用途 | 适合场景 | 常用触发口令 |
|---|---|---|---|
| UX Architect | 做信息架构、页面结构、布局系统、CSS 基础和可落地 UX 方案 | 新页面开工前、页面结构混乱、交互路径不清楚时 | 这个页面先理顺结构；先做 UX 结构方案 |
| UI Designer | 做视觉设计系统、组件一致性、界面美感、状态和可访问性 | 页面“能用但不好看”、需要统一风格、提升质感时 | 这个页面做得更好看；用 UI Designer 提升质感 |

## Agent、Skill、Tool、模型区别

| 类型 | 它是什么 | 是否自动使用 | 是否带模型 |
|---|---|---|---|
| Agent | 专家角色配置，包含名称、描述和行为说明 | 通常需要明确调用或由主 Agent 说明后调度 | 不自带模型权重 |
| Skill | 可复用工作流，通常是 `SKILL.md` 加脚本、模板或参考材料 | 可以显式调用，也可以按描述隐式触发 | 不自带模型权重 |
| Tool | 可执行能力，例如终端、浏览器、MCP、文件读写、GitHub 等 | 由当前 Agent 在权限范围内调用 | 不自带模型权重 |
| 模型 | 真正进行推理和生成的 LLM | 每次对话都会使用 | 是运行时能力 |

一句话区分：

- Agent 解决“用什么专家视角做”。
- Skill 解决“按什么标准流程做”。
- Tool 解决“实际怎么执行动作”。
- 模型解决“谁在推理和生成”。

## 推荐组合

| 场景 | 推荐组合 |
|---|---|
| 新项目摸底 | Codebase Onboarding Engineer -> Software Architect |
| 小修小改 | Minimal Change Engineer -> Code Reviewer |
| 大功能设计 | Software Architect -> Backend Architect / Frontend Developer -> Code Reviewer |
| 页面体验优化 | UX Architect -> UI Designer -> Frontend Developer |
| 数据库性能问题 | Database Optimizer -> Backend Architect -> Code Reviewer |
| 复杂 AI 工作流 | Prompt Engineer -> Multi-Agent Systems Architect |
| 交付前沉淀 | Technical Writer -> Code Reviewer |

## 维护规则

1. 不建议一次性安装全部 Agency Agents。先保留高频 Agent，后续按真实需求补充。
2. 新增 Agent 时同步记录到本文档，至少写清楚类别、用途、适合场景和安装文件名。
3. 如果 Agent 的职责更像稳定流程，应考虑沉淀为 Skill；如果需要真实外部能力，应考虑 Tool 或 MCP。
4. Agent 文档只写长期规则和分类，不写临时翻译、临时截图、一次性探索结论。
5. 如果某个 Agent 长期不用、表达风格冲突或造成误触发，应移出常用清单。
