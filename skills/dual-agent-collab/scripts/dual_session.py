#!/usr/bin/env python3
"""AGV ⇄ Codex 双脑协作统一 1:1 会话锁、桌面侧栏原生桥接、双向互认换绑与盲测归档 CLI 主入口。

职责边界：
- 项目发现、双向项目/文件夹自动镜像与 `codex app-server` RPC 客户端见同目录 `project_mirror.py`；
- Antigravity 桌面端（AGV App）原生项目侧栏 UNIX Socket 桥接见同目录 `agv_desktop_bridge.py`；
- 跨进程排他文件锁、`session.json` 持久化与双向调用方身份互认见同目录 `session_state.py`；
- 本文件聚焦 `codex-turn` 与 `agy-turn` 两大子命令编排、单会话模型档位锁死与旧会话安全退役。
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path
from typing import Any

from agv_desktop_bridge import (
    agv_desktop_lookup_conversation,
    agv_desktop_run_turn,
    agv_desktop_update_conversation,
    build_agv_desktop_prompt,
    has_agv_desktop_installation,
    is_agv_desktop_bridge_ready,
    is_agv_desktop_conversation,
)
from project_mirror import (
    CodexAppServerClient,
    archive_codex_thread_reliable,
    resolve_binary,
    resolve_or_mirror_agy_project,
    resolve_or_mirror_codex_project,
    resume_or_fork_codex_thread,
)
from session_state import (
    acquire_slot_lock,
    load_session_state,
    lookup_agy_caller_title,
    lookup_codex_caller_title,
    record_agy_caller_identity,
    record_codex_caller_identity,
    resolve_slot_name,
    sanitize_session_title,
    save_session_state,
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


def run_codex_turn(args: argparse.Namespace) -> int:
    """执行一轮 AGV -> Codex 调用（支持双向互认、弃旧换新 `--new-session` 与精准指派 `--bind-id`）。"""
    if os.environ.get("CODEX_SESSION_ID") or os.environ.get("CODEX_THREAD_ID"):
        raise RuntimeError("防套娃熔断：检测到当前已在 Codex 运行时内，严禁调用自身 CLI。")
    if args.ephemeral and args.bind_id:
        raise ValueError("参数冲突：--ephemeral 一次性临时会话严禁与 --bind-id 同时使用，以防误归档已有会话。")
    if args.effort not in ALLOWED_CODEX_EFFORTS:
        raise ValueError(f"Codex 档位仅允许 {sorted(ALLOWED_CODEX_EFFORTS)}，收到: {args.effort}")

    prompt = sys.stdin.read().strip()
    if not prompt:
        raise ValueError("请通过 stdin 传入发送给 Codex 的提示词正文。")

    codex_bin = resolve_binary("codex")
    slot = resolve_slot_name(args)

    client = CodexAppServerClient(codex_bin)
    ephemeral_tid_to_cleanup: str | None = None
    eph_archived = False
    try:
        proj_id, proj_name, project_dir = resolve_or_mirror_codex_project(
            client, args.project_dir, args.project_name
        )
        session_file = project_dir / ".tmp" / "dual-collab" / slot / "session.json"
        with acquire_slot_lock(session_file, enabled=not args.ephemeral):
            state = {} if args.ephemeral else load_session_state(session_file)
            old_tid_to_retire: str | None = None

            if not args.ephemeral:
                record_agy_caller_identity(state)

            if args.bind_id:
                old_tid = state.get("codex_thread_id")
                if old_tid and old_tid != args.bind_id:
                    state["previous_codex_thread_id"] = old_tid
                    state.pop("codex_effort", None)
                    state.pop("codex_title", None)
                state["codex_thread_id"] = args.bind_id.strip()
                sys.stderr.write(f"[BIND] 已显式绑定至指定 Codex 会话: {state['codex_thread_id']}\n")
            elif (
                args.new_session
                or (state.get("codex_project_id") and state.get("codex_project_id") != proj_id)
            ) and state.get("codex_thread_id"):
                old_tid_to_retire = str(state["codex_thread_id"])
                state["previous_codex_thread_id"] = old_tid_to_retire
                for k in ("codex_thread_id", "codex_turns", "codex_last_usage", "codex_effort", "codex_title"):
                    state.pop(k, None)
                state["codex_project_id"] = proj_id
                sys.stderr.write(f"[SWITCH] 即将新建并绑定目标项目 Codex 会话（成功后归档旧会话 {old_tid_to_retire}）\n")

            thread_id = state.get("codex_thread_id")
            locked_effort = state.get("codex_effort") or args.effort
            if state.get("codex_effort") and state["codex_effort"] != args.effort:
                sys.stderr.write(
                    f"[LOCK] 单会话锁死档位生效：沿用首轮 {locked_effort}（忽略传入的 {args.effort}）\n"
                )

            default_tag = "[AGV盲测/临时]" if args.ephemeral else "[AGV协同]"
            clean_req_title = sanitize_session_title(args.title, "") if args.title else ""

            if not thread_id:
                start_params: dict[str, Any] = {
                    "cwd": str(project_dir),
                    "model": ALLOWED_CODEX_MODEL,
                    "sandbox": "workspace-write",
                    "approvalPolicy": "never",
                }
                if args.ephemeral:
                    start_params["ephemeral"] = True
                if proj_id:
                    start_params["projectId"] = proj_id
                tstart = client.call("thread/start", start_params)
                thread_id = tstart["thread"]["id"]
                if args.ephemeral:
                    ephemeral_tid_to_cleanup = thread_id
                caller_main_title = "" if args.ephemeral else (state.get("agy_caller_title") or lookup_agy_caller_title())
                title = clean_req_title or caller_main_title or f"{default_tag} {proj_name}"
                try:
                    client.call("thread/name/set", {"threadId": thread_id, "name": title})
                except Exception:
                    if not args.ephemeral:
                        raise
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
                inherit_title = (
                    clean_req_title
                    or state.get("codex_title")
                    or state.get("agy_caller_title")
                    or lookup_agy_caller_title()
                    or f"{default_tag} {proj_name}"
                )
                new_tid, forked_from = resume_or_fork_codex_thread(
                    client, thread_id, project_dir, ALLOWED_CODEX_MODEL, inherit_title
                )
                if forked_from:
                    old_tid_to_retire = forked_from
                    thread_id = new_tid
                    state["previous_codex_thread_id"] = forked_from
                    state["codex_thread_id"] = new_tid
                    state["codex_title"] = inherit_title
                    sys.stderr.write(
                        f"[FORK-UNLOCK] 原会话 {forked_from} 被桌面端占用，已无损继承历史至 {new_tid} 并将归档旧副本\n"
                    )
                state.setdefault("codex_project_id", proj_id)
                state.setdefault("codex_project_name", proj_name)
                state.setdefault("codex_model", ALLOWED_CODEX_MODEL)
                state.setdefault("codex_effort", locked_effort)
                if clean_req_title and state.get("codex_title") != clean_req_title:
                    client.call("thread/name/set", {"threadId": thread_id, "name": clean_req_title})
                    state["codex_title"] = clean_req_title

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
                if old_tid_to_retire and old_tid_to_retire != thread_id:
                    if not archive_codex_thread_reliable(client, old_tid_to_retire):
                        sys.stderr.write(f"[WARN] 旧 Codex 会话 {old_tid_to_retire} 归档兜底仍未成功\n")
            else:
                eph_archived = archive_codex_thread_reliable(client, thread_id)
                if eph_archived:
                    ephemeral_tid_to_cleanup = None
    finally:
        if ephemeral_tid_to_cleanup:
            eph_archived = archive_codex_thread_reliable(client, ephemeral_tid_to_cleanup) or eph_archived
        client.close()

    if args.focus_app:
        subprocess.run([codex_bin, "app", str(project_dir)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    if args.out:
        out_path = Path(args.out).expanduser().resolve()
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(reply_text + "\n", encoding="utf-8")

    eph_note = (
        (" | 已自动归档(ephemeral)" if eph_archived else " | 归档失败(请检查stderr)")
        if args.ephemeral
        else ""
    )
    print(
        f"[Codex Session] 项目={proj_name} ({project_dir}) | "
        f"标题={state.get('codex_title')} | Thread={thread_id} | "
        f"Turn=#{state['codex_turns']} | 模型={ALLOWED_CODEX_MODEL}@{locked_effort} | "
        f"缓存命中={cached_tok}/{in_tok} ({hit_pct:.1f}%){eph_note}"
    )
    print(reply_text)
    return 0


def ensure_agy_server_running(agy_bin: str) -> None:
    """确保独立 `agy server` 仅在显式 `--cli-only` 或无桌面安装环境下开启。"""
    st = subprocess.run([agy_bin, "server", "status"], capture_output=True, text=True)
    if "inactive" in (st.stdout + st.stderr).lower():
        subprocess.run(
            [agy_bin, "server", "start"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )


def _retire_old_agy_session(old_cid: str, agy_bin: str, desktop_ready: bool) -> bool:
    """在新会话落盘成功后归档或清理已退役的旧 AGV 会话，返回是否成功。"""
    if not old_cid:
        return True
    if desktop_ready and is_agv_desktop_conversation(old_cid):
        try:
            updated = agv_desktop_update_conversation(old_cid, archived=True)
            return bool(updated.get("annotations", {}).get("archived", True))
        except Exception as exc:
            sys.stderr.write(f"[WARN] 归档 AGV 桌面会话 {old_cid} 失败: {exc}\n")
            return False
    cli_db = Path.home() / ".gemini" / "antigravity-cli" / "conversations" / f"{old_cid}.db"
    if cli_db.exists():
        res = subprocess.run(
            [agy_bin, "conversations", "clean", "-y", old_cid],
            capture_output=True,
            text=True,
        )
        if res.returncode != 0:
            sys.stderr.write(f"[WARN] 清理旧 AGY CLI 会话 {old_cid} 失败: {res.stderr.strip()}\n")
            return False
    return True


def _proj_matches(meta_proj: str, target_proj: str) -> bool:
    """统一比较桌面会话所属项目与目标项目（将空串与 `outside-of-project` 视为等价的项目外散聊）。"""
    norm_meta = "" if meta_proj == "outside-of-project" else (meta_proj or "").strip()
    norm_target = "" if target_proj == "outside-of-project" else (target_proj or "").strip()
    return norm_meta == norm_target


def _select_or_stage_desktop_upgrade(
    state: dict[str, Any],
    proj_id: str,
) -> tuple[str | None, list[str]]:
    """在桌面桥接模式下选定可续聊的桌面会话 ID，或暂存全部待退役旧会话 ID 列表（绝不提前误删）。"""
    retire_ids: list[str] = []
    old_desk = (state.get("agv_desktop_conversation_id") or "").strip()
    conv_id = (state.get("agy_conversation_id") or "").strip()
    if conv_id:
        found, meta = agv_desktop_lookup_conversation(conv_id)
        if found and meta is not None:
            meta_proj = meta.get("metadata", {}).get("projectId", "")
            is_archived = bool(meta.get("annotations", {}).get("archived"))
            if not is_archived and _proj_matches(meta_proj, proj_id):
                return conv_id, []
            reason = "已归档" if is_archived else f"跨项目切换({meta_proj} -> {proj_id or 'outside-of-project'})"
            if not _proj_matches(meta_proj, proj_id):
                state.pop("agv_desktop_transcript", None)
        else:
            reason = "旧会话位于独立 CLI 库(桌面侧栏不可见)"

        retire_ids.append(conv_id)
        if old_desk and old_desk != conv_id:
            desk_found, desk_meta = agv_desktop_lookup_conversation(old_desk)
            if desk_found and desk_meta and not _proj_matches(desk_meta.get("metadata", {}).get("projectId", ""), proj_id):
                retire_ids.append(old_desk)
                state.pop("agv_desktop_transcript", None)

        sys.stderr.write(f"[UPGRADE] {reason} ({conv_id})，将在 AGV 桌面端新建原生会话成功后退役旧会话\n")
        state["previous_agy_conversation_id"] = conv_id
        for k in ("agy_conversation_id", "agy_backend", "agy_turns", "agy_last_usage", "agy_model", "agy_title"):
            state.pop(k, None)
        return None, retire_ids

    if old_desk:
        found, meta = agv_desktop_lookup_conversation(old_desk)
        if found and meta is not None:
            meta_proj = meta.get("metadata", {}).get("projectId", "")
            is_archived = bool(meta.get("annotations", {}).get("archived"))
            if _proj_matches(meta_proj, proj_id) and not is_archived:
                return old_desk, []
            if not _proj_matches(meta_proj, proj_id):
                retire_ids.append(old_desk)
                state.pop("agv_desktop_transcript", None)
    return None, retire_ids


def run_agy_turn(args: argparse.Namespace) -> int:
    """执行一轮 Codex -> AGV 调用（桌面环境默认强制走 AGV 桌面左栏桥接，禁止静默退回不可见 CLI）。"""
    if os.environ.get("ANTIGRAVITY_AGENT") or os.environ.get("ANTIGRAVITY_CONVERSATION_ID"):
        if not args.allow_from_agy:
            raise RuntimeError("防套娃熔断：检测到当前已在 Antigravity 运行时内，严禁常规套娃调用 agy。")
    if args.ephemeral and args.bind_id:
        raise ValueError("参数冲突：--ephemeral 一次性临时会话严禁与 --bind-id 同时使用，以防误归档已有会话。")
    if args.model not in ALLOWED_AGY_MODELS:
        raise ValueError(f"AGV 模型不在允许白名单 {sorted(ALLOWED_AGY_MODELS)} 中，收到: {args.model}")

    prompt = sys.stdin.read().strip()
    if not prompt:
        raise ValueError("请通过 stdin 传入发送给 AGV 的提示词正文。")

    agy_bin = resolve_binary("agy")
    slot = resolve_slot_name(args)
    bridge_ready = is_agv_desktop_bridge_ready()
    if not args.cli_only and not bridge_ready and has_agv_desktop_installation():
        raise RuntimeError(
            "检测到本机装有 Antigravity 桌面端，但 dual-collab-bridge 桌面桥接当前未在线（为避免再次落入左栏不可见的独立 CLI 库，已拦截静默回退）。"
            "请确认 Antigravity 桌面软件处于打开状态且 dual-collab-bridge 插件已启用；若确需仅用无头 CLI，请显式传入 --cli-only。"
        )
    desktop_ready = (not args.cli_only) and bridge_ready

    proj_id, proj_name, project_dir = resolve_or_mirror_agy_project(
        args.project_dir, args.project_name
    )
    session_file = project_dir / ".tmp" / "dual-collab" / slot / "session.json"

    with acquire_slot_lock(session_file, enabled=not args.ephemeral):
        state = {} if args.ephemeral else load_session_state(session_file)
        old_cids_to_retire: list[str] = []

        if not args.ephemeral:
            record_codex_caller_identity(state)

        if args.bind_id:
            target_bind = args.bind_id.strip()
            if desktop_ready:
                found, meta = agv_desktop_lookup_conversation(target_bind)
                if not found or meta is None:
                    raise ValueError(f"--bind-id 指定的会话 ({target_bind}) 不在 AGV 桌面端会话库中。")
            old_cid = state.get("agy_conversation_id")
            if old_cid and old_cid != target_bind:
                state["previous_agy_conversation_id"] = old_cid
                state.pop("agy_model", None)
                state.pop("agy_title", None)
            state["agy_conversation_id"] = target_bind
            if desktop_ready:
                state["agv_desktop_conversation_id"] = target_bind
            sys.stderr.write(f"[BIND] 已显式绑定至指定 AGV 会话: {target_bind}\n")
            conv_id: str | None = target_bind
        elif args.new_session:
            for cand in (state.get("agy_conversation_id"), state.get("agv_desktop_conversation_id")):
                cid_str = str(cand or "").strip()
                if cid_str and cid_str not in old_cids_to_retire:
                    old_cids_to_retire.append(cid_str)
            if old_cids_to_retire:
                state["previous_agy_conversation_id"] = old_cids_to_retire[0]
                sys.stderr.write(f"[SWITCH] 即将新建全新 AGV 会话（创建成功后归档旧会话 {old_cids_to_retire}）\n")
            for k in (
                "agy_conversation_id",
                "agy_backend",
                "agy_turns",
                "agy_last_usage",
                "agy_model",
                "agy_title",
                "agv_desktop_conversation_id",
                "agv_desktop_transcript",
            ):
                state.pop(k, None)
            conv_id = None
        elif desktop_ready and not args.ephemeral:
            conv_id, old_cids_to_retire = _select_or_stage_desktop_upgrade(state, proj_id)
        elif not desktop_ready and state.get("agy_backend") == "agv-desktop":
            conv_id = None
        else:
            conv_id = state.get("agy_conversation_id")

        locked_model = state.get("agy_model") or args.model
        if conv_id and state.get("agy_model") and state["agy_model"] != args.model:
            sys.stderr.write(
                f"[LOCK] 单会话锁死 AGV 模型生效：沿用首轮 {locked_model}（忽略传入的 {args.model}）\n"
            )

        default_tag = "[Codex盲测/临时]" if args.ephemeral else "[Codex协同]"
        caller_main_title = "" if args.ephemeral else (state.get("codex_title") or lookup_codex_caller_title())
        fallback_title = caller_main_title or f"{default_tag} {proj_name}"
        explicit_clean_title = sanitize_session_title(args.title, "") if args.title else ""
        title = explicit_clean_title or sanitize_session_title(state.get("agy_title"), fallback_title)
        force_rename = bool(explicit_clean_title)

        desk_log = state.get("agv_desktop_transcript")
        same_proj_log = bool(desk_log and _proj_matches(str(state.get("agy_project_id") or ""), proj_id))
        log_hint = (
            f"[关联同项目历史 AGV 桌面会话日志参考（按需只读末尾上下文）：{desk_log}]"
            if (not conv_id and same_proj_log and not args.ephemeral)
            else ""
        )

        if desktop_ready:
            effective_prompt = build_agv_desktop_prompt(prompt, args.mode, desk_log_hint=log_hint)
            payload = agv_desktop_run_turn(
                project_id=proj_id,
                conversation_id=conv_id,
                title=title,
                model=locked_model,
                prompt=effective_prompt,
                force_title=force_rename,
            )
            verified_title = sanitize_session_title(payload.get("verified_title"), title)
            backend_label = "AGV桌面左栏原生会话"
            if payload.get("transcript_path") and not args.ephemeral:
                state["agv_desktop_transcript"] = payload["transcript_path"]
        else:
            ensure_agy_server_running(agy_bin)
            effective_prompt = f"{title}\n{log_hint}\n\n{prompt}".strip() if not conv_id else prompt
            cmd = [agy_bin]
            if proj_id:
                cmd.extend(["--project", proj_id])
            cmd.extend(
                [
                    "--model",
                    locked_model,
                    "--mode",
                    args.mode,
                    "--output-format",
                    "json",
                ]
            )
            if args.skip_permissions:
                cmd.append("--dangerously-skip-permissions")
            if conv_id:
                cmd.extend(["--conversation", conv_id])
            cmd.extend(["-p", effective_prompt])
            res = subprocess.run(cmd, cwd=str(project_dir), capture_output=True, text=True)
            if res.returncode != 0:
                raise RuntimeError(f"agy 调用失败 (rc={res.returncode}): {res.stderr.strip() or res.stdout.strip()}")
            payload = {}
            for line in reversed(res.stdout.splitlines()):
                s = line.strip()
                if s.startswith("{") and s.endswith("}"):
                    payload = json.loads(s)
                    break
            if not payload:
                raise RuntimeError(f"未能解析 agy JSON 输出: {res.stdout[:500]}")
            verified_title = title
            backend_label = "agy独立CLI(--cli-only)"

        new_conv_id = payload.get("conversation_id") or conv_id
        reply_text = (payload.get("response") or "").strip()
        usage = payload.get("usage", {})
        in_tok = int(usage.get("input_tokens", 0))
        cached_tok = int(usage.get("cache_read_tokens", 0))
        if cached_tok > in_tok:
            in_tok = in_tok + cached_tok
        hit_pct = (cached_tok * 100.0 / in_tok) if in_tok > 0 else 0.0

        state.update(
            {
                "slot": slot,
                "project_dir": str(project_dir),
                "agy_project_id": payload.get("verified_project_id") or proj_id,
                "agy_project_name": proj_name,
                "agy_conversation_id": new_conv_id,
                "agy_backend": "agv-desktop" if desktop_ready else "agy-cli",
                "agy_title": verified_title,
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
        if desktop_ready and new_conv_id:
            state["agv_desktop_conversation_id"] = new_conv_id

        eph_note = ""
        if args.ephemeral and new_conv_id:
            if _retire_old_agy_session(str(new_conv_id), agy_bin, desktop_ready):
                eph_note = " | 已自动归档(ephemeral)"
            else:
                eph_note = " | 归档失败(请检查stderr)"
        else:
            save_session_state(session_file, state)
            for old_cid in old_cids_to_retire:
                if old_cid and old_cid != new_conv_id:
                    _retire_old_agy_session(old_cid, agy_bin, desktop_ready)

    if args.out:
        out_path = Path(args.out).expanduser().resolve()
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(reply_text + "\n", encoding="utf-8")

    print(
        f"[AGV Session] 通道={backend_label} | 项目={proj_name} ({project_dir}) | "
        f"标题={verified_title} | Conversation={new_conv_id} | Turn=#{state['agy_turns']} | "
        f"模型={locked_model} | 缓存命中={cached_tok}/{in_tok} ({hit_pct:.1f}%){eph_note}"
    )
    print(reply_text)
    return 0


def add_common_session_args(p: argparse.ArgumentParser) -> None:
    """为子命令挂载统一的跨项目跳转、双向换绑与临时盲测开关。"""
    p.add_argument("--project-dir", default=None, help="项目本地文件夹路径（仅传 --project-name 跳已有项目时可省略）")
    p.add_argument("--project-name", default=None, help="显式指定目标项目名（已有则跳过去，不存在则新建并绑文件夹）")
    p.add_argument("--slot", default=None, help="会话槽位（默认省略即固定为 primary 1:1 唯一主会话）")
    p.add_argument("--task", default=None, help="兼容旧参数（日常请省略以保持 primary 1:1 主会话）")
    p.add_argument("--title", default=None, help="桌面侧栏可见会话标题（干净无 /plan 前缀）")
    p.add_argument(
        "--new-session",
        action="store_true",
        help="弃用并归档之前的对端会话，保留本端不变，在对端新建并换绑一个全新会话（同时允许重新选模型档位）",
    )
    p.add_argument("--bind-id", default=None, help="显式改绑到指定的已有对端会话 ID（严禁与 --ephemeral 同用）")
    p.add_argument("--ephemeral", action="store_true", help="一次性临时会话（盲测/跨模型快活/双线并行，完即归档）")
    p.add_argument("--out", default=None, help="将本轮最终回复落盘到指定 Markdown 文件")


def build_parser() -> argparse.ArgumentParser:
    """构建命令行参数解析器。"""
    parser = argparse.ArgumentParser(description="AGV ⇄ Codex 1:1 持久会话、桌面侧栏桥接、双向互认换绑与盲测归档执行器")
    sub = parser.add_subparsers(dest="subcmd", required=True)

    p_codex = sub.add_parser("codex-turn", help="在目标项目下创建、续聊或换绑 1:1 Codex 桌面可见会话")
    add_common_session_args(p_codex)
    p_codex.add_argument("--effort", default="max", choices=["max", "ultra"], help="首轮锁定的推理档位")
    p_codex.add_argument("--mode", default="write", choices=["read-only", "write"], help="本轮读写沙箱模式")
    p_codex.add_argument("--image", action="append", default=[], help="可选附加本地图片路径（可重复）")
    p_codex.add_argument("--focus-app", action="store_true", help="顺手唤起 Codex 桌面软件并定位到目标项目目录")

    p_agy = sub.add_parser("agy-turn", help="在目标项目下创建、续聊或换绑 1:1 AGV 桌面左栏原生会话")
    add_common_session_args(p_agy)
    p_agy.add_argument("--model", required=True, choices=sorted(ALLOWED_AGY_MODELS), help="首轮锁定的 AGV 模型 ID")
    p_agy.add_argument("--mode", default="plan", choices=["plan", "accept-edits", "auto"], help="本轮执行权限模式")
    p_agy.add_argument("--skip-permissions", action="store_true", help="CLI 回退路径下放行子代理确认")
    p_agy.add_argument("--cli-only", action="store_true", help="仅在无桌面端无头环境显式强制走独立 agy CLI")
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
