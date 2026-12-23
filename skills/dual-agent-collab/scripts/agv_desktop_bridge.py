#!/usr/bin/env python3
"""Antigravity 桌面端（AGV App）原生项目侧栏会话桥接客户端模块。

职责：
    通过 `dual-collab-bridge` 插件常驻 Sidecar 暴露的本地 `0600` UNIX Domain Socket
    （`~/.gemini/antigravity/dual-collab-bridge.sock`），让外部进程（如 Codex 桌面端或 CLI）
    直接在 Antigravity 桌面端指定项目（`projectId`）下创建干净标题会话、同会话多轮续聊、
    修改标题以及自动归档旧会话或盲测会话。

边界：
    本模块仅封装 AGV 桌面桥接 Socket 通信与会话归属判定，不负责项目目录发现或 `session.json` 持久化。
"""

from __future__ import annotations

import json
import logging
import socket
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

AGV_APP_DATA_DIR = Path.home() / ".gemini" / "antigravity"
AGV_BRAIN_DIR = AGV_APP_DATA_DIR / "brain"
AGV_BRIDGE_SOCKET = AGV_APP_DATA_DIR / "dual-collab-bridge.sock"
DEFAULT_TURN_TIMEOUT_SEC = 900


def _call_bridge_socket(payload: dict[str, Any], timeout_sec: float = 10.0) -> dict[str, Any]:
    """向本地 `dual-collab-bridge.sock` 发送单条 JSON 请求并按字节 `\\n` 分帧读取响应。

    为什么按 `b"\\n"` 切分而非 `str.splitlines()`：
        回复正文中若包含 `U+2028` / `U+2029` / `U+0085` 等 Unicode 行分隔符，
        `str.splitlines()` 会将单行合法 JSON 截断，按字节 `b"\\n"` 切分可彻底避免该问题。

    Args:
        payload: 发送给桥接 Sidecar 的请求字典（必须含 `action` 字段）。
        timeout_sec: Socket 连接与读取超时秒数。

    Returns:
        桥接 Sidecar 返回的 JSON 字典。

    Raises:
        RuntimeError: 当 Socket 不存在、连接超时/失败或服务端返回 `ok=False` 时抛出。
    """
    if not AGV_BRIDGE_SOCKET.exists():
        raise RuntimeError(f"未找到 AGV 桌面桥接 Socket: {AGV_BRIDGE_SOCKET}")

    raw_req = (json.dumps(payload, ensure_ascii=False) + "\n").encode("utf-8")
    chunks: list[bytes] = []
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as sock:
            sock.settimeout(timeout_sec)
            sock.connect(str(AGV_BRIDGE_SOCKET))
            sock.sendall(raw_req)
            while True:
                piece = sock.recv(65536)
                if not piece:
                    break
                chunks.append(piece)
                if b"\n" in piece:
                    break
    except OSError as exc:
        raise RuntimeError(f"连接 AGV 桌面桥接 Socket 失败: {exc}") from exc

    frame_bytes = b"".join(chunks).split(b"\n", 1)[0].strip()
    if not frame_bytes:
        raise RuntimeError("AGV 桌面桥接返回空响应")

    resp = json.loads(frame_bytes.decode("utf-8"))
    if not resp.get("ok"):
        raise RuntimeError(str(resp.get("error") or "AGV 桌面桥接调用失败"))
    return resp


def has_agv_desktop_installation() -> bool:
    """判断本机是否装有 Antigravity 桌面端（防止桌面桥接未启动时静默退回不可见的独立 CLI）。"""
    return AGV_APP_DATA_DIR.is_dir() or Path("/Applications/Antigravity.app").exists()


def is_agv_desktop_bridge_ready() -> bool:
    """快速探测 Antigravity 桌面端 `dual-collab-bridge` Sidecar 是否在线可用。

    Returns:
        若桌面端桥接 Socket 存活且已注入 Language Server 地址与 CSRF 凭证则返回 True。
    """
    if not AGV_BRIDGE_SOCKET.exists():
        return False
    try:
        resp = _call_bridge_socket({"action": "ping"}, timeout_sec=1.5)
        return bool(resp.get("ok") and resp.get("ls_address_present"))
    except Exception as exc:
        logger.debug("AGV 桌面桥接探测未就绪: %s", exc)
        return False


def is_agv_desktop_conversation(conversation_id: str | None) -> bool:
    """判断某个会话 ID 是否属于 Antigravity 桌面端本地会话目录。

    Args:
        conversation_id: 待判定的会话 UUID。

    Returns:
        若 `~/.gemini/antigravity/brain/<id>` 存在则返回 True，否则返回 False。
    """
    cid = (conversation_id or "").strip()
    if not cid:
        return False
    return (AGV_BRAIN_DIR / cid).is_dir()


def agv_desktop_lookup_conversation(conversation_id: str) -> tuple[bool, dict[str, Any] | None]:
    """精确查询桌面会话是否存在，严格区分「明确不存在 (404)」与「通信/超时异常」。

    为什么不能吞掉异常返回 None：
        若将瞬时超时误判为「不在桌面库」，上游会误以为该 ID 是旧独立 CLI 会话而触发迁移。
        因此通信异常直接向上抛出 `RuntimeError`，仅当服务端明确返回 `found=False` 时才返回 `(False, None)`。

    Args:
        conversation_id: 目标桌面会话 UUID。

    Returns:
        `(found, conversation_dict)` 二元组。

    Raises:
        RuntimeError: 当桥接通信超时或服务端发生非 404 错误时抛出。
    """
    cid = conversation_id.strip()
    if not cid:
        return False, None
    resp = _call_bridge_socket(
        {"action": "get_conversation", "conversationId": cid},
        timeout_sec=5.0,
    )
    if "found" in resp and not resp.get("found"):
        return False, None
    conv = resp.get("conversation")
    return (True, conv) if isinstance(conv, dict) else (False, None)


def agv_desktop_update_conversation(
    conversation_id: str,
    *,
    title: str | None = None,
    archived: bool | None = None,
) -> dict[str, Any]:
    """更新 Antigravity 桌面会话的标题或归档状态并返回更新后的元数据。

    Args:
        conversation_id: 目标桌面会话 UUID。
        title: 若提供则更新左栏显示标题（干净无 `/plan` 前缀）。
        archived: 若提供则归档（True）或取消归档（False）该桌面会话。

    Returns:
        更新后的 `Conversation` 字典。
    """
    annotations: dict[str, Any] = {}
    if title is not None:
        annotations["title"] = title
    if archived is not None:
        annotations["archived"] = archived
    if not annotations:
        return {}
    resp = _call_bridge_socket(
        {
            "action": "update_conversation",
            "conversationId": conversation_id.strip(),
            "annotations": annotations,
        },
        timeout_sec=8.0,
    )
    return resp.get("conversation") or {}


def build_agv_desktop_prompt(prompt: str, mode: str, desk_log_hint: str = "") -> str:
    """按执行模式组装桌面会话提示词，避免使用 `/plan` 斜杠命令污染会话标题。

    Args:
        prompt: 原始任务提示词。
        mode: 执行权限模式（`plan` / `accept-edits` / `auto`）。
        desk_log_hint: 首轮可选附加的同项目历史上下文日志路径提示。

    Returns:
        可直接投递至桌面会话的完整文本。
    """
    parts: list[str] = []
    if mode == "plan":
        parts.append(
            "[本轮协作模式：只读规划与评审（plan）——请仅执行代码/文档检索、架构设计与挑刺输出，"
            "严禁修改业务源码或执行 git 写操作]"
        )
    if desk_log_hint.strip():
        parts.append(desk_log_hint.strip())
    parts.append(prompt.strip())
    return "\n\n".join(parts)


def agv_desktop_run_turn(
    *,
    project_id: str,
    conversation_id: str | None,
    title: str,
    model: str,
    prompt: str,
    force_title: bool = False,
    timeout_sec: int = DEFAULT_TURN_TIMEOUT_SEC,
) -> dict[str, Any]:
    """在 Antigravity 桌面端指定项目下新建或续聊会话并等待本轮回复落盘。

    Args:
        project_id: 目标 AGV 项目 UUID（对应桌面左栏项目分组）。
        conversation_id: 已有桌面会话 UUID；为空时在 `project_id` 下新建桌面会话。
        title: 桌面左栏显示的会话标题（不加 `/plan` 前缀）。
        model: 锁定的 AGV 模型精确 ID。
        prompt: 投递给 AGV 的提示词正文。
        force_title: 续聊已有会话时，是否强制对比并同步更新真实桌面侧栏标题。
        timeout_sec: 等待本轮完成的最大秒数。

    Returns:
        包含 `conversation_id`、`verified_project_id`、`verified_title`、`response`、`usage` 的结果字典。
    """
    return _call_bridge_socket(
        {
            "action": "run_turn",
            "projectId": project_id,
            "conversationId": (conversation_id or "").strip(),
            "title": title,
            "model": model,
            "prompt": prompt,
            "forceTitle": force_title,
            "timeoutMs": int(timeout_sec * 1000),
        },
        timeout_sec=float(timeout_sec + 15),
    )
