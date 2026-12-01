# 根文档模板（供 `project-init` 按需参考）

## 1. `AGENTS.md` 模板

````markdown
# {{PROJECT_NAME}} 项目规范

## 项目定位与核心功能

{{ONE_SENTENCE_POSITIONING_AND_STACK}}

- {{CORE_CAPABILITY_1}}
- {{CORE_CAPABILITY_2}}

## 核心目录结构

```text
{{PROJECT_NAME}}/
├── {{CORE_DIR_1}}/        # {{RESPONSIBILITY_1}}
├── {{CORE_DIR_2}}/        # {{RESPONSIBILITY_2}}
└── docs/                  # 现行产品与架构文档
```

## 文档入口

- 项目说明与使用手册：`README.md`
- 当前进度与验证快照：`ROADMAP.md`
- 其他现行文档：`docs/{{DOC_PATH}}`

## 约定与红线

- 工具与风格：{{PACKAGE_MANAGER_OR_NON_OBVIOUS_CONVENTIONS}}
- 常见雷区：{{RECURRING_GOTCHAS}}
- 项目红线：{{PROJECT_SPECIFIC_RED_LINES}}

## 常用命令与验证

安装与开发启动：
```bash
{{INSTALL_AND_DEV_COMMANDS}}
```

局部定向快验：
```bash
{{FAST_TARGETED_VALIDATION_COMMAND}}
```

全量校验（跨模块或发布前）：
```bash
{{FULL_VALIDATION_COMMAND}}
```
````

## 2. `README.md` 模板

````markdown
# {{PROJECT_NAME}}

{{WHAT_IT_DOES_AND_WHY_IT_EXISTS}}

## 核心功能

- {{FEATURE_1}}
- {{FEATURE_2}}

## 快速开始

运行前提：{{PREREQUISITES}}

```bash
{{INSTALL_AND_RUN_COMMANDS}}
```

## 配置说明（按需）

- `{{ENV_OR_CONFIG_KEY}}`：{{REQUIRED_OR_DEFAULT_AND_PURPOSE}}

## 相关文档

- [项目进度与验证](ROADMAP.md)
````

## 3. `ROADMAP.md` 模板

```markdown
# {{PROJECT_NAME}} ROADMAP

> 本项目进度快照源；同一事项只留一个当前状态，历史「下一步」不构成授权。

## 当前阶段

{{CURRENT_PHASE}}

## 进行中

- 无

## 待办

- {{NEXT_TODOS_OR_NONE}}

## 阻塞与待确认

- 无

## 最近完成

- {{YYYY-MM-DD HH:MM}}：{{COMPLETED_ITEM_WITH_EVIDENCE}}

## 最近验证

- {{YYYY-MM-DD HH:MM}}：{{VALIDATION_TARGET_METHOD_RESULT_AND_LIMITS}}
```
