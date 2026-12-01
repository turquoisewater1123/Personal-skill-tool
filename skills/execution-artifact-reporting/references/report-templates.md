# 执行产物汇报模板

## 单图或单文件结果

```md
结果已生成：

- 原始输入：`/absolute/path/input.png`
- 处理结果：`/absolute/path/output.png`
- 日志文件：`/absolute/path/run.log`

![原图](/absolute/path/input.png)
![处理结果](/absolute/path/output.png)

验证：已检查输出文件存在，图像可打开。
剩余风险：小字区域仍建议人工复核。
```

## 批处理结果

```md
批处理完成：

- 输入数量：36
- 成功：34
- 失败：2
- 产物目录：`/private/tmp/task-20260624-153000/`
- 汇总文件：`/private/tmp/task-20260624-153000/summary.md`

失败项：
- `a.png`：未检测到候选区域
- `b.png`：OCR 无有效数字行

验证：已生成逐张结果图和汇总表。
剩余风险：密集小字样例仍可能慢，需要继续看耗时日志。
```

## 完成后工程对账

```md
完成对账：

- 新增/修改文件：`module/a.py` 负责入口，`module/b.py` 负责规则。
- 测试结果：`pytest tests/test_a.py` 通过，8 张样例全部生成结果。
- 依赖变化：无新增依赖。
- 日志/产物：`/private/tmp/task-.../`
- 剩余风险：未覆盖低清晰度扫描件。
```

## 产物目录选择

```md
目录规则：

- 临时执行产物：`/private/tmp/<task-slug>-<timestamp>/`
- 实现与测试记录 MD：`{当前项目根}/测试记录/{功能名}实现与测试记录.md`
- 正式设计文档：仅在用户要求沉淀设计时放入 `doc/` 或 `docs/`
```
