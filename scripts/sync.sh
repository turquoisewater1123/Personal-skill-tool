#!/usr/bin/env bash
set -euo pipefail

# 一键将 Personal-skill-tool 的 AGENTS.md 与 skills/ 实体同步到本机所有已装 Coding 工具
# 规则：
#   1. 覆盖任意旧 AGENTS.md / CLAUDE.md / GEMINI.md 前自动带时间戳备份；
#   2. 所有工具统一使用实体文件复制（Codex 严禁 symlink）；
#   3. Codex 目录自动保留 .system/ 与本地专用目录（如 hatch-pet）。

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"

SRC_AGENTS="${REPO_ROOT}/AGENTS.md"
SRC_LOCAL="${REPO_ROOT}/AGENTS.local.md"
SRC_SKILLS="${REPO_ROOT}/skills"
SRC_REGISTRY="${REPO_ROOT}/docs/Skill总表.md"
PUBLIC_CONTRACT_DIR="/Users/zzk/项目/公共契约"

if [[ ! -f "${SRC_AGENTS}" || ! -d "${SRC_SKILLS}" ]]; then
  echo "[ERROR] 未找到 ${SRC_AGENTS} 或 ${SRC_SKILLS}" >&2
  exit 1
fi

# 组装最终 AGENTS.md 内容（若存在 AGENTS.local.md 则自动追加）
MERGED_AGENTS="$(mktemp)"
trap 'rm -f "${MERGED_AGENTS}"' EXIT
cat "${SRC_AGENTS}" > "${MERGED_AGENTS}"
if [[ -f "${SRC_LOCAL}" ]]; then
  printf "\n\n" >> "${MERGED_AGENTS}"
  cat "${SRC_LOCAL}" >> "${MERGED_AGENTS}"
fi

sync_file_with_backup() {
  local target="$1"
  local label="$2"
  mkdir -p "$(dirname "${target}")"

  if [[ -L "${target}" ]]; then
    local backup="${target}.bak.${TIMESTAMP}"
    cp -L "${target}" "${backup}" 2>/dev/null || true
    rm -f "${target}"
    echo "  [BACKUP] ${label}: 原软链接已备份至 ${backup}"
  elif [[ -f "${target}" ]]; then
    if ! cmp -s "${MERGED_AGENTS}" "${target}"; then
      local backup="${target}.bak.${TIMESTAMP}"
      cp -p "${target}" "${backup}"
      echo "  [BACKUP] ${label}: 旧文件已备份至 ${backup}"
    fi
  fi

  cp "${MERGED_AGENTS}" "${target}"
  echo "  [SYNC]   ${label} -> ${target}"
}

sync_skills_dir() {
  local target="$1"
  local label="$2"
  shift 2
  mkdir -p "${target}"
  rsync -a --copy-links --delete \
    --exclude='.DS_Store' \
    --exclude='__pycache__' \
    "$@" \
    "${SRC_SKILLS}/" "${target}/"
  local count
  count="$(find "${target}" -mindepth 1 -maxdepth 1 -type d ! -name '.*' | wc -l | tr -d ' ')"
  echo "  [SYNC]   ${label} -> ${target} (${count} 个目录)"
}

echo "=== 1. 同步共享真源 ~/.agents ==="
sync_file_with_backup "${HOME}/.agents/AGENTS.md" "Shared AGENTS.md"
sync_skills_dir "${HOME}/.agents/skills" "Shared skills (Antigravity 同步挂载)"

echo "=== 2. 同步各本地 Coding 工具 ==="

# Antigravity / Gemini
if [[ -d "${HOME}/.gemini" ]]; then
  sync_file_with_backup "${HOME}/.gemini/config/GEMINI.md" "Antigravity GEMINI.md"
  sync_file_with_backup "${HOME}/.gemini/GEMINI.md" "Gemini CLI GEMINI.md"
fi

# Codex（严禁 symlink，保留 .system 与 hatch-pet）
if [[ -d "${HOME}/.codex" ]]; then
  sync_file_with_backup "${HOME}/.codex/AGENTS.md" "Codex AGENTS.md"
  sync_skills_dir "${HOME}/.codex/skills" "Codex skills" \
    --exclude='.system/' \
    --exclude='hatch-pet/'
fi

# Claude Code
if [[ -d "${HOME}/.claude" ]]; then
  sync_file_with_backup "${HOME}/.claude/CLAUDE.md" "Claude Code CLAUDE.md"
  sync_skills_dir "${HOME}/.claude/skills" "Claude Code skills"
fi

# Cursor
if [[ -d "${HOME}/.cursor" ]]; then
  sync_skills_dir "${HOME}/.cursor/skills" "Cursor skills"
  echo "  [INFO]   Cursor 全局规则请在 Cursor Settings -> Rules 中粘贴 ${SRC_AGENTS}（Skills 已自动同步）"
fi

# OpenCode（如已安装）
if [[ -d "${HOME}/.config/opencode" ]]; then
  sync_file_with_backup "${HOME}/.config/opencode/AGENTS.md" "OpenCode AGENTS.md"
fi

# 同步公共契约 Skill 总表（若本机存在公共契约目录）
if [[ -f "${SRC_REGISTRY}" && -d "${PUBLIC_CONTRACT_DIR}" ]]; then
  cp "${SRC_REGISTRY}" "${PUBLIC_CONTRACT_DIR}/Skill总表.md"
  echo "  [SYNC]   公共契约 Skill总表 -> ${PUBLIC_CONTRACT_DIR}/Skill总表.md"
fi

echo "=== 3. 运行校验脚本 ==="
python3 "${REPO_ROOT}/scripts/validate.py"

echo ""
echo "[DONE] 全部本地工具已同步完成，请新开会话验证生效。"
