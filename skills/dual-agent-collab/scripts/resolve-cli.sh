#!/usr/bin/env bash
set -euo pipefail

# 跨设备自动探测 codex 与 agy CLI 的真实可执行路径
# 用法：bash resolve-cli.sh <codex|agy>

TARGET="${1:-}"
if [[ -z "${TARGET}" ]]; then
  echo "Usage: resolve-cli.sh <codex|agy>" >&2
  exit 2
fi

resolve_codex() {
  if command -v codex >/dev/null 2>&1; then
    command -v codex
    return 0
  fi

  local candidates=(
    "/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex"
    "${HOME}/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex"
    "${HOME}/.local/bin/codex"
    "/opt/homebrew/bin/codex"
    "/usr/local/bin/codex"
  )
  for p in "${candidates[@]}"; do
    if [[ -x "${p}" ]]; then
      echo "${p}"
      return 0
    fi
  done

  echo "[ERROR] 未找到 codex CLI。请确认已安装 Codex/ChatGPT 桌面端或全局 codex CLI。" >&2
  return 1
}

resolve_agy() {
  if command -v agy >/dev/null 2>&1; then
    command -v agy
    return 0
  fi

  local candidates=(
    "${HOME}/.local/bin/agy"
    "${HOME}/.antigravity/bin/agy"
    "${HOME}/.gemini/antigravity/bin/agy"
    "/opt/homebrew/bin/agy"
    "/usr/local/bin/agy"
  )
  for p in "${candidates[@]}"; do
    if [[ -x "${p}" ]]; then
      echo "${p}"
      return 0
    fi
  done

  echo "[ERROR] 未找到 agy CLI。官方安装命令：curl -fsSL https://antigravity.google/cli/install.sh | bash" >&2
  return 1
}

case "${TARGET}" in
  codex) resolve_codex ;;
  agy) resolve_agy ;;
  *)
    echo "[ERROR] 不支持的目标: ${TARGET}（仅支持 codex 或 agy）" >&2
    exit 2
    ;;
esac
