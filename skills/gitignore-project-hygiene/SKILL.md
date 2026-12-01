---
name: gitignore-project-hygiene
description: Use when inspecting repository hygiene or editing .gitignore, especially when .DS_Store, .env, env config, .gitnexus, .claude, doc, docs, tests, test records, caches, outputs, or local artifacts appear in a project.
---

# Gitignore Project Hygiene

## 核心目标

把 `.gitignore` 当成工程卫生治理的一部分，而不是提交前才临时补救。

当仓库里出现本机缓存、私密配置、工具目录、测试记录、临时验证产物、文档输出或不确定是否应提交的目录时，要主动检查、分类、建议治理，并尽早更新 `.gitignore`。

## 适用场景

看到以下内容时必须触发本 skill：

- `.DS_Store`、`__pycache__`、`.pytest_cache`、模型缓存、IDE 元数据。
- `.env`、`.env.*`、本地环境配置、API key、机器绝对路径。
- `.gitnexus/`、`.claude/`、`.codex/`、`.cursor/` 等工具状态目录。
- `测试记录/`、`doc/`、`docs/`、`test/`、`tests/`、调试输出、截图、批量结果、临时样本目录。
- 用户问“这个有用吗”“怎么产生的”“要不要提交”“要不要加到 .gitignore”。
- 整理工程卫生、准备提交范围、对比远程项目新增文件时。

## 默认治理倾向

默认主动建议忽略这些内容，除非项目契约明确要求提交：

- 系统元数据：`.DS_Store`、`**/.DS_Store`。
- Python 缓存：`__pycache__/`、`*.py[cod]`、`.pytest_cache/`、`.mypy_cache/`、`.ruff_cache/`。
- 私密和本地环境：`.env`、`.env.*`、`*.local`、本机环境配置。
- 工具状态：`.gitnexus/`、`.claude/`、`.codex/`、`.cursor/`、`.idea/`、`.vscode/`。
- 本地输出：`outputs/`、`runs/`、`tmp/`、`temp/`、临时截图、批量核验结果。
- 本地记录：`测试记录/`、仅本地使用的验证记录、一次性人工核验目录。
- 本地测试：任意路径名为 `test/` 或 `tests/` 的目录默认视为本地验证资产，不纳入提交范围，除非用户明确要求提交测试或 CI 回归用例。

不要等到提交或用户问起时才处理；在创建、发现或整理这些产物时就应主动治理。

## doc、docs 与 tests 的特殊规则

`doc/`、`docs/`、`test/` 和 `tests/` 影响较大，必须明确提交边界。通用默认是：`test/` 和 `tests/` 不提交，`doc/` 和 `docs/` 先按真实路径和项目契约判断。

目录命名约定：

- 新增正式长期文档目录统一使用 `docs/`。
- 不再新增 `doc/` 作为正式文档目录。
- 看到既有 `doc/` 时，必须视为历史目录或局部产物目录主动核查，不要忽略不管。
- 任意 `test/` 或 `tests/` 目录默认只作为本地验证目录；除非用户明确说“提交测试”“作为 CI/回归契约”，否则不要纳入提交范围。

这里不能凭感觉一次写泛路径，必须先基于当前仓库状态生成具体路径。

默认判断：

- `test/` / `tests/`：默认本地化，不提交；新增、修改、删除都只作为本地验证资产，除非用户明确要求提交测试或 CI 回归用例。
- `test/` / `tests/` 已经被 Git 跟踪时，`.gitignore` 不会自动让它消失；默认不要 stage，用户要求彻底取消跟踪时，先说明需要 `git rm --cached -r <tests路径>` 并等待确认。
- 新增测试文件后，优先检查对应 `test/` / `tests/` 路径是否被 `.gitignore` 命中；未命中时主动建议补充忽略规则。
- `doc/`、`docs/`：如果当前项目约定只是本地说明、手动验证或临时归档，主动建议加入 `.gitignore`。
- `doc/`、`docs/` 如果是正式文档、公开接口说明或长期契约，不忽略整个目录。
- 对 `doc/`、`docs/` 不确定时先问用户；对 `test/` / `tests/` 不因“有回归价值”而建议提交，除非用户明确要求。
- 如果只有部分子目录是本地产物，优先忽略具体子路径，而不是忽略整个源码式目录。
- `test/` / `tests/` 的提交边界优先用当前仓库真实路径表达；可写全仓通用规则时，也要先说明会影响所有 `test/` / `tests/` 目录。
- 禁止因为看到某个子项目存在 `docs/`，就直接写全局 `docs/`，除非确认仓库根 `docs/` 本身就是本地目录。
- 禁止因为看到某个子项目存在 `doc/`，就直接写全局 `doc/`。
- 对子项目目录优先写具体路径，例如 `cap_parameter_extraction/docs/`、`cap_parameter_extraction/tests/`、`review-tool/projects/承台/tests/`。
- 对单数 `doc/` 也必须写具体路径，例如 `review-tool/doc/`；不要把它误认为已被 `docs/` 规则覆盖。

示例：

```gitignore
# 本地实现与验证记录
测试记录/

# 当前仓库根 docs 若确认只本地使用，才写根路径
docs/

# 子项目本地文档或验证目录写精确路径
cap_parameter_extraction/docs/
cap_parameter_extraction/tests/
review-tool/projects/承台/tests/
review-tool/doc/
```

## 工作流程

1. 先看当前状态：`git status --short`。
2. 查找已有忽略规则：`rg --files -g '.gitignore'`。
3. 对可疑文件分类：
   - 项目源码或正式契约；
   - 本机缓存或私密配置；
   - 工具状态；
   - 生成输出；
   - 本地测试、记录或人工核验产物；
   - 不确定。
4. 对 `doc/`、`docs/`、`test/`、`tests/`、`测试记录/`、权重、样本、数据集等有业务含义的目录，先列出当前实际路径和判断理由；`test/` / `tests/` 默认不提交，其他无法确认时先问用户。
5. 生成 `.gitignore` 候选规则时，优先使用当前仓库真实路径；不要把一个子项目的路径泛化成全仓库规则。
6. 编辑最近且合适的 `.gitignore`；通常用仓库根 `.gitignore`，除非子项目有独立提交边界。
7. 使用尽量窄的规则；能忽略子路径就不忽略整个源码式目录。
8. 验证规则是否生效：`git check-ignore -v <path>` 或 `git status --short --ignored`。

## 删除与提交边界

- 不要把应忽略文件加入暂存区或提交。
- 不要自动删除文件，除非用户明确要求。
- 删除 `.DS_Store`、缓存、临时输出通常风险较低；删除文档、样本、权重、测试资产、数据集前必须确认。
- 如果文件已经被 git 跟踪，单纯加入 `.gitignore` 不会让它从版本控制中消失；需要单独说明并等待用户确认是否从索引移除。

## 常见判断

| 现象 | 正确处理 |
|---|---|
| `.DS_Store` 出现在项目里 | 说明是 macOS Finder 元数据，建议删除并加入忽略 |
| `.env` 出现在状态里 | 加入忽略；如项目需要示例，建议单独维护 `.env.example` |
| `.gitnexus/`、`.claude/` 出现 | 作为本地工具状态目录处理，默认加入忽略 |
| `测试记录/` 出现 | 通常是本地执行记录，默认加入忽略 |
| `doc/` 出现 | 先列出真实路径；新建目录不使用 `doc/`，既有目录按项目契约判断，确认本地不用提交时写具体路径忽略 |
| `docs/` 出现 | 先列出真实路径；一般不用提交时写具体路径忽略 |
| `test/` / `tests/` 出现 | 默认本地验证目录，不提交；列出真实路径，主动补 `.gitignore`，已跟踪文件默认不 stage |
| 权重或样本目录出现 | 先问用户，因为可能是正式资产，也可能太大或仅本地使用 |

## 完成汇报

完成工程卫生治理后，向用户说明：

- 新增或修改了哪个 `.gitignore`。
- 哪些文件/目录被判定为本地忽略项。
- 哪些内容因为可能是正式资产而没有忽略。
- 用什么命令验证了忽略规则。
- 是否还有已跟踪文件需要后续从索引移除。
