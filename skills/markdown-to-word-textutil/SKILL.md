---
name: markdown-to-word-textutil
description: Converts Markdown files to Word documents on macOS using the built-in textutil command. Use when the user asks to convert .md files to .doc or .docx, generate Word deliverables from Markdown drafts, batch convert Markdown documents, or create a conversion script. Only accepts Markdown (.md) as input; do not convert .txt drafts in this workflow.
---

# Markdown To Word With textutil

## Purpose

Convert `.md` drafts into Word documents on macOS using the built-in `textutil` command.

Use this for workflows where content is first reviewed as Markdown, then exported to `.doc` or `.docx` for delivery.

## Input Rule

Only accept `.md` files as source input.

- Good: `软件说明书模板.md` -> `软件说明书模板.doc`
- Good: `软件登记信息表.md` -> `软件登记信息表.docx`
- Bad: `软件源程序模板.txt` -> Word

If the source is `.txt`, ask the user to convert or regenerate it as `.md` first. Do not silently convert `.txt`.

## Conversion Commands

Use `textutil`:

```bash
textutil -convert docx "input.md" -output "output.docx"
textutil -convert doc "input.md" -output "output.doc"
```

Prefer explicit `-output` so filenames are predictable.

## Batch Conversion

When converting a soft-copyright material folder, a typical mapping is:

```bash
textutil -convert doc "软件源程序模板.md" -output "软件源程序模板.doc"
textutil -convert doc "软件说明书模板.md" -output "软件说明书模板.doc"
textutil -convert docx "软件登记信息表.md" -output "软件登记信息表.docx"
textutil -convert doc "！软著登记准备文件—项目名.md" -output "！软著登记准备文件—项目名.doc"
```

If the user asks for a reusable script, create `tools/convert_md_to_word.sh` that:

1. checks `textutil` exists
2. fails if any input is not `.md`
3. creates the output directory if needed
4. runs explicit `textutil -convert ... -output ...` commands
5. verifies each Word output file exists and is non-empty

## Verification

After conversion:

- confirm output files exist
- confirm file sizes are non-zero
- tell the user that content was converted, but Word pagination, table layout, headers/footers, and generated TOC fields may still need manual review in Word/WPS

Do not claim exact Word template formatting is preserved unless it has been manually verified.

## Safety

- Do not overwrite existing Word files unless the user explicitly requested replacement or the file is clearly generated in this workflow.
- Prefer writing converted files into a separate output folder such as `word_output/`.
- Keep the original `.md` drafts unchanged.
