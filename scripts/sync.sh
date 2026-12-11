#!/usr/bin/env bash
set -euo pipefail

# 一键将 Personal-skill-tool 的全局规则、Skills、Codex 自定义智能体、AGV 插件与 Cursor User Rules
# 实体同步到本机所有已装 Coding 工具。
# 规则：
#   1. 覆盖任意旧配置或 Cursor state.vscdb 前自动带时间戳备份；
#   2. 所有工具统一使用实体文件复制（Codex 严禁 symlink）；
#   3. Codex 目录自动保留 .system/ 与本地专用目录（如 hatch-pet）。

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"

SRC_AGENTS="${REPO_ROOT}/AGENTS.md"
SRC_LOCAL="${REPO_ROOT}/AGENTS.local.md"
SRC_SKILLS="${REPO_ROOT}/skills"
SRC_CODEX_AGENTS="${REPO_ROOT}/codex/agents"
SRC_CODEX_HOOKS="${REPO_ROOT}/codex/hooks"
SRC_AGV_PLUGINS="${REPO_ROOT}/antigravity/plugins"
SRC_REGISTRY="${REPO_ROOT}/docs/Skill总表.md"
PUBLIC_CONTRACT_DIR="/Users/zzk/项目/公共契约"

windows=false
case "$(uname -s)" in MINGW*|MSYS*) windows=true ;; esac
python_cmd=(python3)
if "$windows"; then
  if ! python3 -c 'import sqlite3' >/dev/null 2>&1; then
    bundled="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe"
    if [[ -x "$bundled" ]]; then python_cmd=("$bundled"); else python_cmd=(py -3); fi
  fi
  "${python_cmd[@]}" -c 'import sqlite3' || { echo "需要可用的 Python 3" >&2; exit 1; }
  export PYTHONUTF8=1
fi

# Windows 做增量复制，保留客户端专用目录；其他平台沿用原有同步方式。
sync_tree() {
  local source="$1" target="$2" mode="$3" mask rc
  shift 3
  if "$windows"; then
    local options=(/E /R:1 /W:1 /XJ /NFL /NDL /NJH /NJS /NP)
    if (( $# )); then options+=(/XD "$@" /XF "$@"); fi
    rc=0
    MSYS2_ARG_CONV_EXCL='*' robocopy.exe "$(cygpath -aw "$source")" "$(cygpath -aw "$target")" "${options[@]}" || rc=$?
    # Robocopy 以 0–7 表示成功或差异提示，8 及以上表示复制失败。
    if (( rc >= 8 )); then echo "Robocopy 失败 ($rc): $target" >&2; return 1; fi
  else
    local options=(-a --copy-links)
    if [[ "$mode" == mirror ]]; then options+=(--delete); fi
    for mask in "$@"; do options+=("--exclude=$mask"); done
    rsync "${options[@]}" "$source/" "$target/"
  fi
}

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
  sync_tree "$SRC_SKILLS" "$target" mirror .DS_Store __pycache__ "$@"
  local count
  count="$(find "${target}" -mindepth 1 -maxdepth 1 -type d ! -name '.*' | wc -l | tr -d ' ')"
  echo "  [SYNC]   ${label} -> ${target} (${count} 个目录)"
}

sync_cursor_user_rules() {
  local db="${HOME}/Library/Application Support/Cursor/User/globalStorage/state.vscdb"
  if "$windows"; then
    db="$(cygpath -u "$APPDATA")/Cursor/User/globalStorage/state.vscdb"
  fi
  if [[ ! -f "${db}" ]]; then
    return 0
  fi
  if { "$windows" && powershell.exe -NoProfile -Command 'if (Get-Process Cursor -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }'; } ||
     { ! "$windows" && pgrep -x Cursor >/dev/null 2>&1; }; then
    echo "  [SKIP]   Cursor 正在运行，跳过直接写 state.vscdb（退出 Cursor 后重跑 sync.sh 即可自动写入 User Rules）"
    return 0
  fi

  local backup="${db}.bak.${TIMESTAMP}"
  "${python_cmd[@]}" - "${db}" "${MERGED_AGENTS}" "${backup}" <<'PYEOF'
import sqlite3, sys
db_path, md_path = sys.argv[1], sys.argv[2]
content = open(md_path, "r", encoding="utf-8").read()
conn = sqlite3.connect(db_path)
current = conn.execute("SELECT value FROM ItemTable WHERE key = ?", ("aicontext.personalContext",)).fetchone()
if current == (content,):
    conn.close()
    print("  [OK] Cursor User Rules 内容一致")
    sys.exit(0)
# 在线备份包含 WAL 中已提交的修改。
with sqlite3.connect(sys.argv[3]) as snapshot:
    conn.backup(snapshot)
print(f"  [BACKUP] Cursor state.vscdb -> {sys.argv[3]}")
cur = conn.cursor()
cur.execute(
    "INSERT OR REPLACE INTO ItemTable (key, value) VALUES (?, ?)",
    ("aicontext.personalContext", content),
)
conn.commit()
row = cur.execute(
    "SELECT length(value) FROM ItemTable WHERE key = ?",
    ("aicontext.personalContext",),
).fetchone()
conn.close()
print(f"  [SYNC]   Cursor User Rules (aicontext.personalContext) -> {db_path} ({row[0]} chars)")
PYEOF
}

echo "=== 1. 同步共享真源 ~/.agents ==="
sync_file_with_backup "${HOME}/.agents/AGENTS.md" "Shared AGENTS.md"
sync_skills_dir "${HOME}/.agents/skills" "Shared skills (Antigravity 同步挂载)"

echo "=== 2. 同步各本地 Coding 工具 ==="

# Antigravity / Gemini
if [[ -d "${HOME}/.gemini" ]]; then
  sync_file_with_backup "${HOME}/.gemini/config/GEMINI.md" "Antigravity GEMINI.md"
  sync_file_with_backup "${HOME}/.gemini/GEMINI.md" "Gemini CLI GEMINI.md"
  if [[ -d "${SRC_AGV_PLUGINS}" ]]; then
    mkdir -p "${HOME}/.gemini/config/plugins"
    for pdir in "${SRC_AGV_PLUGINS}"/*; do
      [[ -d "${pdir}" ]] || continue
      pname="$(basename "${pdir}")"
      mkdir -p "${HOME}/.gemini/config/plugins/${pname}"
      sync_tree "$pdir" "$HOME/.gemini/config/plugins/$pname" merge \
        node_modules .DS_Store .bundle-cache.json .daemon.pid .relaunch-prompt-state.json daemon.log '*.bak*'
      echo "  [SYNC]   Antigravity plugin -> ~/.gemini/config/plugins/${pname}"
    done
  fi
  SRC_PRISM_OVERLAY="${REPO_ROOT}/antigravity/obsidian-prism-app-support"
  PRISM_APP_DIR="${HOME}/Library/Application Support/obsidian-prism"
  if "$windows"; then
    PRISM_APP_DIR="$(cygpath -u "$APPDATA")/obsidian-prism"
  fi
  if [[ -d "${SRC_PRISM_OVERLAY}" && -d "${PRISM_APP_DIR}" ]]; then
    sync_tree "${SRC_PRISM_OVERLAY}" "${PRISM_APP_DIR}" merge .DS_Store
    echo "  [SYNC]   Obsidian Prism App Support overlay -> ${PRISM_APP_DIR}"
  fi
fi

# Codex（严禁 symlink，保留 .system 与 hatch-pet）
if [[ -d "${HOME}/.codex" ]]; then
  sync_file_with_backup "${HOME}/.codex/AGENTS.md" "Codex AGENTS.md"
  sync_skills_dir "${HOME}/.codex/skills" "Codex skills" \
    .system hatch-pet
  if [[ -d "${SRC_CODEX_AGENTS}" ]]; then
    mkdir -p "${HOME}/.codex/agents"
    sync_tree "$SRC_CODEX_AGENTS" "$HOME/.codex/agents" merge .DS_Store
    acount="$(find "${HOME}/.codex/agents" -maxdepth 1 -name '*.toml' | wc -l | tr -d ' ')"
    echo "  [SYNC]   Codex custom agents -> ~/.codex/agents (${acount} 个)"
  fi
  if [[ -d "${SRC_CODEX_HOOKS}" ]]; then
    mkdir -p "${HOME}/.codex/hooks"
    sync_tree "$SRC_CODEX_HOOKS" "$HOME/.codex/hooks" merge .DS_Store
    echo "  [SYNC]   Codex hooks -> ~/.codex/hooks"
  fi
fi

# Claude Code
if [[ -d "${HOME}/.claude" ]]; then
  sync_file_with_backup "${HOME}/.claude/CLAUDE.md" "Claude Code CLAUDE.md"
  sync_skills_dir "${HOME}/.claude/skills" "Claude Code skills"
fi

# Cursor
if [[ -d "${HOME}/.cursor" ]]; then
  sync_skills_dir "${HOME}/.cursor/skills" "Cursor skills"
  sync_cursor_user_rules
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
"${python_cmd[@]}" "${REPO_ROOT}/scripts/validate.py"

echo ""
echo "[DONE] 全部本地工具已同步完成，请新开会话验证生效。"
