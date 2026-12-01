#!/usr/bin/env python3
"""校验 Personal-skill-tool 仓库与本机同步目录的 Skill 合规性、体积预算及无非法 symlink。"""

from __future__ import annotations

import os
import re
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
SKILLS_DIR = REPO_ROOT / "skills"
AGENTS_MD = REPO_ROOT / "AGENTS.md"
QUICK_VALIDATE = Path.home() / ".codex/skills/.system/skill-creator/scripts/quick_validate.py"

# 软告警阈值（不影响通过，提醒防止回涨）
MAX_FRONTMATTER_TOTAL_BYTES = 10_000
MAX_SINGLE_SKILL_BYTES = 20_000


def parse_frontmatter(text: str) -> dict[str, str]:
    """解析 YAML frontmatter 中的 name 与 description 字段。"""
    match = re.match(r"^---\s*\n(.*?)\n---", text, re.S)
    if not match:
        return {}
    fm_block = match.group(1)
    result: dict[str, str] = {"_raw": fm_block}
    for key in ("name", "description"):
        m = re.search(rf"^{key}:\s*(.+)$", fm_block, re.M)
        if m:
            result[key] = m.group(1).strip().strip("\"'")
    return result


def validate_repo() -> int:
    """校验仓库内 AGENTS.md 与全部 skills/。"""
    errors: list[str] = []
    warnings: list[str] = []
    try:
        import yaml  # noqa: F401
        has_yaml = True
    except ImportError:
        has_yaml = False

    if not AGENTS_MD.exists() or AGENTS_MD.stat().st_size == 0:
        errors.append(f"缺少或为空: {AGENTS_MD}")
    else:
        agents_bytes = AGENTS_MD.stat().st_size
        print(f"[OK] AGENTS.md: {agents_bytes} bytes")
        if agents_bytes > 20_000:
            warnings.append(f"AGENTS.md 体积偏大 ({agents_bytes} bytes > 20 KB)")

    if not SKILLS_DIR.is_dir():
        errors.append(f"缺少 skills 目录: {SKILLS_DIR}")
        return 1

    skill_dirs = sorted(
        p for p in SKILLS_DIR.iterdir() if p.is_dir() and not p.name.startswith(".")
    )
    total_fm_bytes = 0
    total_body_bytes = 0

    for sdir in skill_dirs:
        skill_md = sdir / "SKILL.md"
        if not skill_md.exists():
            errors.append(f"{sdir.name}: 缺少 SKILL.md")
            continue

        text = skill_md.read_text(encoding="utf-8")
        size = len(text.encode("utf-8"))
        total_body_bytes += size

        fm = parse_frontmatter(text)
        if not fm:
            errors.append(f"{sdir.name}: 缺少 YAML frontmatter")
        else:
            total_fm_bytes += len(fm["_raw"].encode("utf-8"))
            if not fm.get("name"):
                errors.append(f"{sdir.name}: frontmatter 缺少 name")
            if not fm.get("description"):
                errors.append(f"{sdir.name}: frontmatter 缺少 description")

        if size > MAX_SINGLE_SKILL_BYTES:
            warnings.append(f"{sdir.name}: SKILL.md 体积偏大 ({size} bytes)")

        # 检查是否残留软链接
        for root, dirs, files in os.walk(sdir):
            for entry in dirs + files:
                full = Path(root) / entry
                if full.is_symlink():
                    errors.append(f"{sdir.name}: 存在 symlink ({full})")

        # 若本机存在 Codex 官方 quick_validate.py 且当前解释器有 PyYAML，一并校验
        if QUICK_VALIDATE.exists() and has_yaml:
            proc = subprocess.run(
                [sys.executable, str(QUICK_VALIDATE), str(sdir)],
                capture_output=True,
                text=True,
            )
            if proc.returncode != 0:
                msg = (proc.stdout + proc.stderr).strip()
                warnings.append(f"{sdir.name} (quick_validate): {msg}")

    # 检查 Codex 目录是否出现 symlink
    codex_skills = Path.home() / ".codex/skills"
    if codex_skills.is_dir():
        for item in codex_skills.iterdir():
            if item.is_symlink():
                errors.append(f"Codex 目录发现非法 symlink: {item}")

    print(
        f"[SUMMARY] skills={len(skill_dirs)} | "
        f"frontmatter={total_fm_bytes} bytes (~{total_fm_bytes // 4} tokens/turn) | "
        f"body_total={total_body_bytes} bytes"
    )

    if total_fm_bytes > MAX_FRONTMATTER_TOTAL_BYTES:
        warnings.append(
            f"Frontmatter 总预算超软阈值 ({total_fm_bytes} > {MAX_FRONTMATTER_TOTAL_BYTES} bytes)"
        )

    for w in warnings:
        print(f"[WARN] {w}")
    for e in errors:
        print(f"[ERROR] {e}")

    if errors:
        return 1
    print("[PASS] 所有校验通过。")
    return 0


if __name__ == "__main__":
    raise SystemExit(validate_repo())
