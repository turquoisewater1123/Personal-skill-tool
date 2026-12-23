#!/usr/bin/env python3
"""AGV ⇄ Codex 双脑协作 1:1 槽位文件锁、会话状态持久化与双向调用方身份登记模块。

职责：
    1. 提供跨进程排他文件锁 `acquire_slot_lock`，防止并发调用覆盖 `session.json`；
    2. 提供 `session.json` 原子化读写与会话标题清洗（剥离误传的 `/plan ` 前缀）；
    3. 自动识别并反向登记调用方自身 `$ANTIGRAVITY_CONVERSATION_ID` 与 `$CODEX_THREAD_ID`。
"""

from __future__ import annotations

import argparse
from contextlib import contextmanager
import fcntl
import json
import os
import re
import sys
import uuid
from pathlib import Path
from typing import Any, Iterator

from agv_desktop_bridge import is_agv_desktop_conversation


def sanitize_session_title(raw_title: str | None, fallback: str) -> str:
    """清洗会话显示标题，剥离可能误传的 `/plan ` 前缀以保持桌面侧栏标题干净。

    Args:
        raw_title: 调用方传入的原始标题文本。
        fallback: 清洗后为空时的兜底标题。

    Returns:
        不含 `/plan ` 前缀的干净标题字符串。
    """
    cleaned = re.sub(r"^/plan\s+", "", (raw_title or "").strip(), flags=re.IGNORECASE).strip()
    return cleaned or fallback


@contextmanager
def acquire_slot_lock(session_file: Path, enabled: bool) -> Iterator[None]:
    """对持久槽位加跨进程排他文件锁，防止并发调用覆盖 `session.json` 或同会话串话。

    Args:
        session_file: 目标槽位的 `session.json` 路径。
        enabled: 是否启用文件锁（`--ephemeral` 临时会话无需锁主槽位）。
    """
    if not enabled:
        yield
        return
    session_file.parent.mkdir(parents=True, exist_ok=True)
    lock_path = session_file.with_suffix(".lock")
    with lock_path.open("w", encoding="utf-8") as lock_fh:
        fcntl.flock(lock_fh.fileno(), fcntl.LOCK_EX)
        try:
            yield
        finally:
            fcntl.flock(lock_fh.fileno(), fcntl.LOCK_UN)


def load_session_state(session_file: Path) -> dict[str, Any]:
    """读取槽位目录中的持久化会话锁状态。"""
    if session_file.exists():
        return json.loads(session_file.read_text(encoding="utf-8"))
    return {}


def save_session_state(session_file: Path, state: dict[str, Any]) -> None:
    """原子化落盘会话锁状态。"""
    session_file.parent.mkdir(parents=True, exist_ok=True)
    tmp = session_file.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(session_file)


def resolve_slot_name(args: argparse.Namespace) -> str:
    """统一槽位命名：默认全部走唯一 `primary` 1:1 主会话，防模型每小步乱建新窗口。"""
    if args.ephemeral:
        return f"ephemeral-{uuid.uuid4().hex[:8]}"
    return (args.slot or args.task or "primary").strip()


def record_agy_caller_identity(state: dict[str, Any]) -> None:
    """当从 AGV（桌面端或 agy CLI）调用 Codex 时，反向登记/更新当前 AGV 会话身份与日志路径。"""
    agv_cid = os.environ.get("ANTIGRAVITY_CONVERSATION_ID", "").strip()
    if not agv_cid:
        return

    cli_db = Path.home() / ".gemini" / "antigravity-cli" / "conversations" / f"{agv_cid}.db"
    desk_transcript = (
        Path.home()
        / ".gemini"
        / "antigravity"
        / "brain"
        / agv_cid
        / ".system_generated"
        / "logs"
        / "transcript.jsonl"
    )

    if cli_db.exists() and not is_agv_desktop_conversation(agv_cid):
        prev = state.get("agy_conversation_id")
        if prev and prev != agv_cid:
            sys.stderr.write(f"[REBIND] 检测到新 AGY CLI 会话，已从 {prev} 换绑至 {agv_cid}\n")
            state.pop("agy_model", None)
            state["agy_turns"] = 0
        state["agy_conversation_id"] = agv_cid
        state["agy_backend"] = "agy-cli"
    else:
        prev_desk = state.get("agv_desktop_conversation_id")
        if prev_desk and prev_desk != agv_cid:
            sys.stderr.write(f"[REBIND] 检测到新 AGV 桌面窗口，已从 {prev_desk} 换绑至 {agv_cid}\n")
            state["previous_agv_desktop_conversation_id"] = prev_desk
            if state.get("agy_backend") == "agv-desktop":
                state["agy_conversation_id"] = agv_cid
                state.pop("agy_model", None)
                state.pop("agy_title", None)
                state["agy_turns"] = 0
        state["agv_desktop_conversation_id"] = agv_cid
        if desk_transcript.exists():
            state["agv_desktop_transcript"] = str(desk_transcript)


def record_codex_caller_identity(state: dict[str, Any]) -> None:
    """当从 Codex 桌面端/CLI 调用 AGV 时，自动反向登记或无感换绑当前 `$CODEX_THREAD_ID`。"""
    caller_tid = (
        os.environ.get("CODEX_THREAD_ID", "").strip()
        or os.environ.get("CODEX_SESSION_ID", "").strip()
    )
    if not caller_tid:
        return
    prev_tid = state.get("codex_thread_id")
    if prev_tid and prev_tid != caller_tid:
        sys.stderr.write(f"[REBIND] 检测到新 Codex 会话窗口，已从 {prev_tid} 换绑至 {caller_tid}\n")
        state["previous_codex_thread_id"] = prev_tid
        state.pop("codex_effort", None)
        state["codex_turns"] = 0
    state["codex_thread_id"] = caller_tid
