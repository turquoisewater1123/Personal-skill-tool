# 代码说明契约

本契约规定生成、拆分或实质修改源码时，如何写包入口说明、函数 docstring、数据类说明和职责命名。主 skill 负责触发门禁，本文件负责给出可执行模板。

## 适用范围

- 新增源码文件、拆分出的模块、功能子包入口。
- 本轮触碰到的包入口文件、public class、public def、内部关键 def。
- 当前改动依赖且影响理解的旧函数、旧类或旧模块入口。
- 内部关键 def 必须使用中文 Google 风格 docstring。
- 非关键、非常短小且只服务当前局部流程的私有 helper，可以不写完整 Google 模板，但函数名或调用处必须清楚表达用途。

## 包入口 `__init__.py` 合格示例

```python
# -*- coding: utf-8 -*-
"""承台参数抽取 pipeline 编排包。

职责：
    组织单图全流程、已绑定 ROI 样本执行、过滤样本执行、LLM 调用、
    H2 算法上下文和结果行组装，保证不同运行模式复用同一套核心步骤。

主流程：
    1. 根据运行模式准备输入：原图检测，或使用已绑定 bbox 重构 ROI。
    2. 执行过滤、H2 选择、参数抽取和程序化计算。
    3. 汇总结果、成本、诊断信息和 review-tool 所需字段。

公开入口：
    process_one_image: 全流程入口，输入原图并执行 YOLO 到抽取。
    process_one_bound_roi_sample: 已绑定 ROI 样本入口，供抽取样本回归使用。
    process_one_bound_filter_sample: 已绑定过滤样本入口，供过滤样本回归使用。

边界：
    本包只做 pipeline 编排，不实现 H2 选择、墩号定位、LLM provider 或 Mongo 持久化细节。
"""
```

## 旧代码补说明边界

生成、拆分或修改代码时，不只要求新代码有说明。凡是本轮触碰到的 public class、public def、包入口文件、内部关键 def，都必须补齐中文 Google 风格 docstring。

如果新增代码依赖某个旧函数、旧类或旧模块入口，而它没有说明，且读者必须理解它才能看懂当前改动，也要顺手补最小 docstring；如果它属于内部关键 def，也要补齐中文 Google 风格 docstring。

不要无计划地全仓库补文档；无关历史文件不碰。大范围补文档属于单独重构任务，需要先列范围、风险和验证方式。

## public 函数 Google 风格示例

Google Python 风格 docstring 使用 `Args` / `Returns` / `Raises` 组织函数说明。新增或实质修改 public def 时，必须按这个结构写中文说明。

```python
def select_h2_from_roi(
    roi_image: np.ndarray,
    pier_circle: PierCircle,
    config: H2SelectorConfig | None = None,
) -> H2SelectionResult:
    """从 ROI 图中选择距离墩号中心线最近的地面标高。

    Args:
        roi_image: 承台 ROI 图像，通常包含上半承台结构和底部地面标高表格。
        pier_circle: 已定位到的墩号圆圈，用于生成竖向参考线。
        config: 地面标高选择配置；为 None 时使用默认阈值和候选筛选规则。

    Returns:
        H2SelectionResult: 地面标高选择结果，包含选中的 H2_m、候选列表、
        参考线位置、失败原因和可视化诊断信息。

    Raises:
        ValueError: 当 roi_image 为空、尺寸非法，或 pier_circle 不包含有效圆心时抛出。
    """
```

## 内部关键函数示例

```python
def _rank_candidates_by_line_distance(
    candidates: Sequence[H2Candidate],
    reference_x: float,
) -> list[H2CandidateScore]:
    """按候选数字到参考线的水平距离排序。

    这个函数单独存在，是为了把“距离排序规则”和 OCR/表格检测解耦。
    后续优化候选识别时，不应该改动这里的评分语义。

    Args:
        candidates: 已识别出的完整地面标高数字候选。
        reference_x: 墩号圆圈中心对应的竖向参考线 x 坐标。

    Returns:
        list[H2CandidateScore]: 按距离从近到远排列的候选评分结果。
    """
```

## 数据类示例

```python
@dataclass(frozen=True)
class H2Candidate:
    """地面标高候选数字及其图面位置。

    Attributes:
        value: OCR 或解析得到的标高数值。
        text: 原始识别文本，保留用于诊断和复核。
        bbox: 数字外接框，格式为 ``(x1, y1, x2, y2)``。
        center_x: 数字中心点 x 坐标，用于计算到参考线的水平距离。
    """
```

## 命名要求

命名要表达“功能角色 + 调用场景”，不要只描述输入细节。

| 不合格命名 | 问题 | 推荐命名 |
|---|---|---|
| `manual_roi` / 人工 ROI | 看不出谁调用，也误导为人工操作 | `sample_mode_execution` / 样本子模式共用执行层 |
| `standard_roi` | 只描述样本标准，不表达执行能力 | `sample_mode_execution` |
| `utils` / `helpers` | 职责边界消失 | 按功能域命名，如 `h2_selector`、`costing`、`result_rows` |
| `process_data` | 动作和对象都泛 | `select_h2_from_roi`、`run_roi_sample_mode` |

如果一个模块给多个 pipeline 子模式复用，名称应优先表达“子模式共用执行能力”，例如：

```text
sample_mode_execution.py
```

## 完成检查

- `__init__.py` 是否写清职责、主流程、公开入口、边界。
- public def/class 是否有中文 Google 风格 docstring。
- 内部关键 def 是否补齐中文 Google 风格 docstring。
- 本轮依赖且影响理解的旧函数、旧类或旧模块入口是否已补齐必要说明。
- 命名是否能让读者从文件名看出功能角色和调用场景。
- 注释是否解释“为什么”，而不是重复代码表面行为。
