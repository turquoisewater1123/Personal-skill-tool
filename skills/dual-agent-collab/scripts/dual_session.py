#!/usr/bin/env python3
"""AGV ⇄ Codex 双脑协作统一 1:1 会话锁与盲测归档 CLI 主入口。

职责边界：
- 项目发现、双向项目/文件夹自动镜像与 `codex app-server` RPC 客户端见同目录 `project_mirror.py`；
- 本文件负责 1:1 `primary` 会话锁状态持久化、模型档位代码级锁定、多轮续聊与 `--ephemeral` 自动归档。
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import uuid
from pathlib import Path
from typing import Any

from project_mirror import (
    CodexAppServerClient,
    resolve_binary,
    resolve_or_mirror_agy_project,
    resolve_or_mirror_codex_project,
)

ALLOWED_CODEX_MODEL = "gpt-6.3-astra"
ALLOWED_CODEX_EFFORTS = {"max", "ultra"}
ALLOWED_AGY_MODELS = {
    "gemini-4-carbon-medium",
    "gemini-4-carbon-high",
    "gemini-4-neon-high",
    "gemini-4-neon-xhigh",
    "gemini-helium-high",
    "gemini-helium-xhigh",
}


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


def run_codex_turn(args: argparse.Namespace) -> int:
    """执行一轮 AGV -> Codex 调用（默认 1:1 主会话、双向项目镜像、临时盲测自动归档）。"""
    if os.environ.get("CODEX_SESSION_ID") or os.environ.get("CODEX_THREAD_ID"):
        raise RuntimeError("防套娃熔断：检测到当前已在 Codex 运行时内，严禁调用自身 CLI。")
    if args.effort not in ALLOWED_CODEX_EFFORTS:
        raise ValueError(f"Codex 档位仅允许 {sorted(ALLOWED_CODEX_EFFORTS)}，收到: {args.effort}")

    prompt = sys.stdin.read().strip()
    if not prompt:
        raise ValueError("请通过 stdin 传入发送给 Codex 的提示词正文。")

    codex_bin = resolve_binary("codex")
    slot = resolve_slot_name(args)

    client = CodexAppServerClient(codex_bin)
    try:
        proj_id, proj_name, project_dir = resolve_or_mirror_codex_project(
            client, args.project_dir, args.project_name
        )
        session_file = project_dir / ".tmp" / "dual-collab" / slot / "session.json"
        state = {} if args.ephemeral else load_session_state(session_file)

        if args.new_session and state.get("codex_thread_id"):
            try:
                client.call("thread/archive", {"threadId": state["codex_thread_id"]})
            except Exception:
                pass
            for k in ("codex_thread_id", "codex_turns", "codex_last_usage", "codex_effort", "codex_title"):
                state.pop(k, None)

        thread_id = state.get("codex_thread_id")
        locked_effort = state.get("codex_effort") or args.effort
        if state.get("codex_effort") and state["codex_effort"] != args.effort:
            sys.stderr.write(
                f"[LOCK] 单任务锁死档位生效：沿用首轮 {locked_effort}（忽略传入的 {args.effort}）\n"
            )

        if not thread_id:
            tstart = client.call(
                "thread/start",
                {
                    "cwd": str(project_dir),
                    "projectId": proj_id,
                    "model": ALLOWED_CODEX_MODEL,
                    "sandbox": "workspace-write",
                    "approvalPolicy": "never",
                },
            )
            thread_id = tstart["thread"]["id"]
            default_tag = "[AGV盲测/临时]" if args.ephemeral else "[AGV协同]"
            title = args.title or f"{default_tag} {proj_name}"
            client.call("thread/name/set", {"threadId": thread_id, "name": title})
            state.update(
                {
                    "slot": slot,
                    "project_dir": str(project_dir),
                    "codex_project_id": proj_id,
                    "codex_project_name": proj_name,
                    "codex_thread_id": thread_id,
                    "codex_title": title,
                    "codex_model": ALLOWED_CODEX_MODEL,
                    "codex_effort": locked_effort,
                    "codex_turns": 0,
                }
            )
        else:
            client.call("thread/resume", {"threadId": thread_id})
            if args.title and args.title != state.get("codex_title"):
                client.call("thread/name/set", {"threadId": thread_id, "name": args.title})
                state["codex_title"] = args.title

        user_inputs: list[dict[str, Any]] = [
            {"type": "localImage", "path": str(Path(img).expanduser().resolve())}
            for img in (args.image or [])
        ]
        user_inputs.append({"type": "text", "text": prompt})

        turn_params: dict[str, Any] = {
            "threadId": thread_id,
            "cwd": str(project_dir),
            "model": ALLOWED_CODEX_MODEL,
            "effort": locked_effort,
            "approvalPolicy": "never",
            "input": user_inputs,
        }
        if args.mode == "read-only":
            turn_params["sandboxPolicy"] = {"type": "readOnly", "networkAccess": False}

        client.call("turn/start", turn_params)
        reply_text, usage = client.wait_turn()

        if args.ephemeral:
            client.call("thread/archive", {"threadId": thread_id})
    finally:
        client.close()

    if args.focus_app:
        subprocess.run([codex_bin, "app", str(project_dir)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    in_tok = int(usage.get("inputTokens", 0))
    cached_tok = int(usage.get("cachedInputTokens", 0))
    hit_pct = (cached_tok * 100.0 / in_tok) if in_tok > 0 else 0.0
    state["codex_turns"] = int(state.get("codex_turns", 0)) + 1
    state["codex_last_usage"] = {
        "input_tokens": in_tok,
        "cached_input_tokens": cached_tok,
        "cache_hit_percent": round(hit_pct, 2),
        "output_tokens": int(usage.get("outputTokens", 0)),
    }
    if not args.ephemeral:
        save_session_state(session_file, state)

    if args.out:
        out_path = Path(args.out).expanduser().resolve()
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(reply_text + "\n", encoding="utf-8")

    eph_note = " | 已自动归档(ephemeral)" if args.ephemeral else ""
    print(
        f"[Codex Session] 项目={proj_name} ({project_dir}) | "
        f"标题={state.get('codex_title')} | Thread={thread_id} | "
        f"Turn=#{state['codex_turns']} | 模型={ALLOWED_CODEX_MODEL}@{locked_effort} | "
        f"缓存命中={cached_tok}/{in_tok} ({hit_pct:.1f}%){eph_note}"
    )
    print(reply_text)
    return 0


def ensure_agy_server_running(agy_bin: str) -> None:
    """确保本地 `agy server` 常驻后台开启。"""
    st = subprocess.run([agy_bin, "server", "status"], capture_output=True, text=True)
    if "inactive" in (st.stdout + st.stderr).lower():
        subprocess.run(
            [agy_bin, "server", "start"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )


def run_agy_turn(args: argparse.Namespace) -> int:
    """执行一轮 Codex -> AGV 调用（默认 1:1 主会话、双向项目镜像、临时盲测完即清理/隔离）。"""
    if os.environ.get("ANTIGRAVITY_AGENT") or os.environ.get("ANTIGRAVITY_CONVERSATION_ID"):
        if not args.allow_from_agy:
            raise RuntimeError("防套娃熔断：检测到当前已在 Antigravity 运行时内，严禁常规套娃调用 agy。")
    if args.model not in ALLOWED_AGY_MODELS:
        raise ValueError(f"AGV 模型不在允许白名单 {sorted(ALLOWED_AGY_MODELS)} 中，收到: {args.model}")

    prompt = sys.stdin.read().strip()
    if not prompt:
        raise ValueError("请通过 stdin 传入发送给 AGV 的提示词正文。")

    agy_bin = resolve_binary("agy")
    ensure_agy_server_running(agy_bin)
    slot = resolve_slot_name(args)

    proj_id, proj_name, project_dir = resolve_or_mirror_agy_project(
        args.project_dir, args.project_name
    )
    session_file = project_dir / ".tmp" / "dual-collab" / slot / "session.json"
    state = {} if args.ephemeral else load_session_state(session_file)

    if args.new_session and state.get("agy_conversation_id"):
        for k in ("agy_conversation_id", "agy_turns", "agy_last_usage", "agy_model", "agy_title"):
            state.pop(k, None)

    conv_id = state.get("agy_conversation_id")
    locked_model = state.get("agy_model") or args.model
    if state.get("agy_model") and state["agy_model"] != args.model:
        sys.stderr.write(
            f"[LOCK] 单任务锁死 AGV 模型生效：沿用首轮 {locked_model}（忽略传入的 {args.model}）\n"
        )

    default_tag = "[Codex盲测/临时]" if args.ephemeral else "[Codex协同]"
    title = state.get("agy_title") or args.title or f"{default_tag} {proj_name}"
    effective_prompt = f"{title}\n\n{prompt}" if not conv_id else prompt

    cmd = [
        agy_bin,
        "--project",
        proj_id,
        "--model",
        locked_model,
        "--mode",
        args.mode,
        "--output-format",
        "json",
    ]
    if args.skip_permissions:
        cmd.append("--dangerously-skip-permissions")
    if conv_id:
        cmd.extend(["--conversation", conv_id])
    cmd.extend(["-p", effective_prompt])

    res = subprocess.run(cmd, cwd=str(project_dir), capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"agy 调用失败 (rc={res.returncode}): {res.stderr.strip() or res.stdout.strip()}")

    payload: dict[str, Any] = {}
    for line in reversed(res.stdout.splitlines()):
        s = line.strip()
        if s.startswith("{") and s.endswith("}"):
            payload = json.loads(s)
            break
    if not payload:
        raise RuntimeError(f"未能解析 agy JSON 输出: {res.stdout[:500]}")

    new_conv_id = payload.get("conversation_id") or conv_id
    reply_text = (payload.get("response") or "").strip()
    usage = payload.get("usage", {})
    in_tok = int(usage.get("input_tokens", 0))
    cached_tok = int(usage.get("cache_read_tokens", 0))
    hit_pct = (cached_tok * 100.0 / in_tok) if in_tok > 0 else 0.0

    state.update(
        {
            "slot": slot,
            "project_dir": str(project_dir),
            "agy_project_id": proj_id,
            "agy_project_name": proj_name,
            "agy_conversation_id": new_conv_id,
            "agy_title": title,
            "agy_model": locked_model,
            "agy_turns": int(state.get("agy_turns", 0)) + 1,
            "agy_last_usage": {
                "input_tokens": in_tok,
                "cache_read_tokens": cached_tok,
                "cache_hit_percent": round(hit_pct, 2),
                "output_tokens": int(usage.get("output_tokens", 0)),
            },
        }
    )
    if args.ephemeral and new_conv_id:
        subprocess.run(
            [agy_bin, "conversations", "clean", "-y", new_conv_id],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    else:
        save_session_state(session_file, state)

    if args.out:
        out_path = Path(args.out).expanduser().resolve()
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(reply_text + "\n", encoding="utf-8")

    eph_note = " | 已自动清理(ephemeral)" if args.ephemeral else ""
    print(
        f"[AGY Session] 项目={proj_name} ({project_dir}) | "
        f"Conversation={new_conv_id} | Turn=#{state['agy_turns']} | "
        f"模型={locked_model} | 缓存命中={cached_tok}/{in_tok} ({hit_pct:.1f}%){eph_note} | "
        f"可视化查看: agy --hub (http://127.0.0.1:4400) 或 agy agentview"
    )
    print(reply_text)
    return 0


def add_common_session_args(p: argparse.ArgumentParser) -> None:
    """为子命令挂载统一的跨项目跳转、1:1 主槽位与临时盲测开关。"""
    p.add_argument(
        "--project-dir",
        default=None,
        help="项目本地文件夹路径（若仅指定 --project-name 跳往已有项目，可省略并自动反查该项目绑定路径）",
    )
    p.add_argument("--project-name", default=None, help="显式指定目标项目名（已有则直接跳过去，不存在则新建并绑定文件夹）")
    p.add_argument("--slot", default=None, help="会话槽位（默认省略即固定为 primary，维持全项目 1:1 唯一主搭档会话）")
    p.add_argument("--task", default=None, help="兼容旧参数（未指定 --slot 时回退，日常请保持默认 primary）")
    p.add_argument("--title", default=None, help="桌面侧栏可见会话标题")
    p.add_argument("--new-session", action="store_true", help="大里程碑切换时归档旧主会话并在该项目下新建主会话")
    p.add_argument(
        "--ephemeral",
        action="store_true",
        help="一次性临时会话（仅限独立盲测/跨模型快活/双线并行，跑完自动归档清理不占侧边栏）",
    )
    p.add_argument("--out", default=None, help="将本轮最终回复落盘到指定 Markdown 文件")


def build_parser() -> argparse.ArgumentParser:
    """构建命令行参数解析器。"""
    parser = argparse.ArgumentParser(description="AGV ⇄ Codex 1:1 持久会话、双向项目镜像与盲测归档执行器")
    sub = parser.add_subparsers(dest="subcmd", required=True)

    p_codex = sub.add_parser("codex-turn", help="在目标项目下创建或续聊 1:1 Codex 桌面可见会话")
    add_common_session_args(p_codex)
    p_codex.add_argument("--effort", default="max", choices=["max", "ultra"], help="首轮锁定的推理档位")
    p_codex.add_argument("--mode", default="write", choices=["read-only", "write"], help="本轮读写沙箱模式")
    p_codex.add_argument("--image", action="append", default=[], help="可选附加本地图片路径（可重复）")
    p_codex.add_argument("--focus-app", action="store_true", help="顺手唤起 Codex 桌面软件并定位到目标项目目录")

    p_agy = sub.add_parser("agy-turn", help="在目标项目下创建或续聊 1:1 AGV 会话")
    add_common_session_args(p_agy)
    p_agy.add_argument("--model", required=True, choices=sorted(ALLOWED_AGY_MODELS), help="首轮锁定的 AGV 模型 ID")
    p_agy.add_argument("--mode", default="plan", choices=["plan", "accept-edits", "auto"], help="本轮执行权限模式")
    p_agy.add_argument("--skip-permissions", action="store_true", help="无人值守调用内置子代理（如生图）时放行工具确认")
    p_agy.add_argument("--allow-from-agy", action="store_true", help="仅限人工显式自检时跳过防套娃开关")

    return parser


def main() -> int:
    """命令行主入口。"""
    args = build_parser().parse_args()
    if args.subcmd == "codex-turn":
        return run_codex_turn(args)
    if args.subcmd == "agy-turn":
        return run_agy_turn(args)
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
