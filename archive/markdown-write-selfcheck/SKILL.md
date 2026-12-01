---
name: markdown-write-selfcheck
description: After creating or editing Markdown files, always verify on disk that changes applied. Use when the user mentions MD not updating, IDE cache, writes not sticking, or wants post-write checks for .md files.
---

# Markdown 写入后自检

写完或改完任意 `.md` 后**必须**立刻自检，不要只信编辑器缓冲。

1. **读盘核对**：用工具读该文件路径的当前内容（或 `wc -l` / 搜索关键句），确认与本次写入一致。
2. **不一致时**：重试写入；仍失败则如实说明，并给出路径与期望片段，不要假定已成功。
3. **简短原则**：自检只做必要一步（读回或行数/关键字），不展开无关流程。
