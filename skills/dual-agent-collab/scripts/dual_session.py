#!/usr/bin/env python3
"""AGV ⇄ Codex 双脑协作统一会话、双向项目镜像与 1:1 缓存锁执行器。

核心职责：
1. 默认 1:1 主会话锁（`--slot primary`）：同一项目默认只维持唯一 1 对主协作会话持续续聊（吃满 85%~99.8% Prompt Cache），严禁每小步乱开新窗口刷屏；
2. 双向项目与绑定文件夹自动镜像：
   - AGV -> Codex：自动继承当前 AGV 项目名与绑定的全部文件夹（`$ANTIGRAVITY_PROJECT_ID`），若 Codex 尚无该项目则自动 `project/create` 新建并绑定相同文件夹；
   - Codex -> AGV：自动读取当前目录所属 Codex 项目名与全部 `roots` 文件夹，若 AGV 尚无该项目则在 `~/.gemini/config/projects/` 自动新建并绑定相同文件夹；
   - 显式跨项目跳转：仅传 `--project-name "目标项目"` 即可自动反查对方已有项目的绑定文件夹直接跳过去；传新项目名 + `--project-dir` 则直接在对方新建项目并绑定；
3. 临时会话自动归档（`--ephemeral`）：供独立盲测/盲审、跨模型快活、双线隔离并行三类例外场景使用，跑完自动归档（`thread/archive`），不污染桌面侧边栏。
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import urllib.parse
import uuid
from pathlib import Path
from typing import Any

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
AGY_PROJECTS_DIR = Path.home() / ".gemini" / "config" / "projects"


def resolve_binary(target: str) -> str:
    """调用同目录 resolve-cli.sh 跨设备定位 codex 或 agy 可执行文件。"""
    script = Path(__file__).resolve().parent / "resolve-cli.sh"
    res = subprocess.run(["bash", str(script), target], capture_output=True, text=True)
    if res.returncode != 0 or not res.stdout.strip():
        err = res.stderr.strip() or f"未找到 {target} CLI"
        raise RuntimeError(err)
    return res.stdout.strip()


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


def read_all_agy_projects() -> list[dict[str, Any]]:
    """读取本机 `~/.gemini/config/projects/` 下全部非 sidecar 的 AGV 共享项目定义。"""
    AGY_PROJECTS_DIR.mkdir(parents=True, exist_ok=True)
    items: list[dict[str, Any]] = []
    for pfile in sorted(AGY_PROJECTS_DIR.glob("*.json")):
        try:
            data = json.loads(pfile.read_text(encoding="utf-8"))
            if "sidecar" in data or data.get("id") == "default-cli-project":
                continue
            folders: list[str] = []
            for res in data.get("projectResources", {}).get("resources", []):
                uri = res.get("folderUri", "")
                if uri.startswith("file://"):
                    folders.append(urllib.parse.unquote(uri[len("file://") :]).rstrip("/"))
            data["_folders"] = [f for f in folders if f]
            items.append(data)
        except Exception:
            continue
    return items


def detect_current_agy_caller_project(project_dir: Path | None) -> tuple[str | None, list[str]]:
    """当从 AGV 内部发起调用时，读取当前 AGV 会话所属的项目名与全部绑定文件夹。"""
    agy_pid = os.environ.get("ANTIGRAVITY_PROJECT_ID", "").strip()
    all_projs = read_all_agy_projects()
    if agy_pid and agy_pid not in ("outside-of-project", "default-cli-project"):
        for p in all_projs:
            if p.get("id") == agy_pid:
                return p.get("name"), p.get("_folders", [])
    if project_dir is not None:
        target = str(project_dir).rstrip("/")
        best: tuple[int, str, list[str]] | None = None
        for p in all_projs:
            for folder in p.get("_folders", []):
                if target == folder or target.startswith(folder + "/"):
                    if best is None or len(folder) > best[0]:
                        best = (len(folder), p.get("name", ""), p.get("_folders", []))
        if best is not None and best[1]:
            return best[1], best[2]
    return None, []


class CodexAppServerClient:
    """轻量封装官方 `codex app-server` stdio JSON-RPC 客户端。"""

    def __init__(self, codex_bin: str) -> None:
        self.proc = subprocess.Popen(
            [codex_bin, "app-server"],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
        self._next_id = 1
        self.call(
            "initialize",
            {
                "clientInfo": {"name": "dual-agent-collab", "version": "1.2.0"},
                "capabilities": {"experimentalApi": True},
            },
        )
        self._send({"jsonrpc": "2.0", "method": "initialized", "params": {}})

    def _send(self, payload: dict[str, Any]) -> None:
        assert self.proc.stdin is not None
        self.proc.stdin.write(json.dumps(payload, ensure_ascii=False) + "\n")
        self.proc.stdin.flush()

    def call(self, method: str, params: dict[str, Any]) -> dict[str, Any]:
        """发送 JSON-RPC 请求并等待对应响应。"""
        assert self.proc.stdout is not None
        req_id = self._next_id
        self._next_id += 1
        self._send({"jsonrpc": "2.0", "id": req_id, "method": method, "params": params})
        while True:
            line = self.proc.stdout.readline()
            if not line:
                err = self.proc.stderr.read() if self.proc.stderr else ""
                raise RuntimeError(f"codex app-server 意外退出 ({method}): {err}")
            obj = json.loads(line)
            if obj.get("id") == req_id:
                if "error" in obj:
                    raise RuntimeError(f"RPC {method} 错误: {obj['error']}")
                return obj.get("result", {})

    def wait_turn(self) -> tuple[str, dict[str, Any]]:
        """等待当前 `turn/start` 完成并返回回复正文与缓存统计。"""
        assert self.proc.stdout is not None
        messages: list[str] = []
        last_usage: dict[str, Any] = {}
        while True:
            line = self.proc.stdout.readline()
            if not line:
                err = self.proc.stderr.read() if self.proc.stderr else ""
                raise RuntimeError(f"codex app-server 在 turn 执行中意外断开: {err}")
            obj = json.loads(line)
            if "id" in obj and "method" in obj:
                self._send({"jsonrpc": "2.0", "id": obj["id"], "result": {"decision": "accept"}})
                continue
            method = obj.get("method", "")
            params = obj.get("params", {})
            if method == "item/completed":
                item = params.get("item", {})
                if item.get("type") == "agentMessage" and item.get("text"):
                    messages.append(item["text"])
            elif method == "thread/tokenUsage/updated":
                last_usage = params.get("tokenUsage", {}).get("last", {})
            elif method == "turn/completed":
                turn_obj = params.get("turn", {})
                if turn_obj.get("status") == "failed":
                    raise RuntimeError(f"Codex turn 执行失败: {turn_obj.get('error')}")
                return ("\n\n".join(messages).strip(), last_usage)

    def close(self) -> None:
        """关闭 app-server 子进程。"""
        try:
            if self.proc.stdin:
                self.proc.stdin.close()
            self.proc.terminate()
            self.proc.wait(timeout=5)
        except Exception:
            self.proc.kill()


def resolve_or_mirror_codex_project(
    client: CodexAppServerClient,
    raw_project_dir: str | None,
    explicit_name: str | None,
) -> tuple[str, str, Path]:
    """解析或自动镜像新建 Codex 桌面端 Project 及绑定文件夹。

    优先级：
    1. 用户显式传了 `--project-name`：
       - 若 Codex 已有同名项目：直接跳过去（未传 `--project-dir` 时自动取该项目绑定的首个根目录）；
       - 若 Codex 尚无同名项目：必须配合 `--project-dir`（或当前 AGV 项目根目录），直接在 Codex 新建该项目并绑定文件夹。
    2. 未显式传 `--project-name`，但当前处于 AGV 某个项目（如「二期项目」）内：
       - 自动继承该 AGV 项目的名称与全部绑定文件夹；若 Codex 尚无同名或精确同根目录的项目，自动在 Codex 新建同名项目（不被外层父项目吞并）。
    3. 普通目录调用：按精确根目录或最深前缀匹配 Codex 已有项目，无匹配则按目录名自动新建项目。
    """
    plist = client.call("project/list", {}).get("data", [])
    project_dir = Path(raw_project_dir).expanduser().resolve() if raw_project_dir else None

    if explicit_name:
        clean_name = explicit_name.strip()
        for p in plist:
            if p.get("name", "").strip().lower() == clean_name.lower():
                roots = [r.get("path") for r in p.get("roots", []) if r.get("path")]
                target_dir = project_dir or (Path(roots[0]).resolve() if roots else Path.cwd())
                return p["id"], p["name"], target_dir
        if project_dir is None:
            _, agy_folders = detect_current_agy_caller_project(None)
            project_dir = Path(agy_folders[0]).resolve() if agy_folders else Path.cwd()
        created = client.call(
            "project/create",
            {
                "idempotencyKey": f"dual-proj-{clean_name}-{abs(hash(str(project_dir)))}",
                "name": clean_name,
                "roots": [{"path": str(project_dir)}],
            },
        )
        proj = created.get("project", created)
        return proj["id"], proj.get("name", clean_name), project_dir

    # 检查当前 AGV 宿主项目（自动镜像项目名与全部绑定文件夹）
    agy_name, agy_folders = detect_current_agy_caller_project(project_dir)
    if project_dir is None:
        project_dir = Path(agy_folders[0]).resolve() if agy_folders else Path.cwd()
    target_str = str(project_dir).rstrip("/")

    if agy_name:
        # 先看 Codex 是否已有同名或精确同根目录的项目
        for p in plist:
            roots = [r.get("path", "").rstrip("/") for r in p.get("roots", [])]
            if p.get("name", "").strip().lower() == agy_name.strip().lower() or target_str in roots:
                return p["id"], p["name"], project_dir
        # Codex 尚无此项目（即便有外层父目录，也镜像新建独立项目绑定相同文件夹列表）
        bind_roots = [{"path": f} for f in (agy_folders or [target_str])]
        created = client.call(
            "project/create",
            {
                "idempotencyKey": f"dual-mirror-agy-{agy_name}-{abs(hash(target_str))}",
                "name": agy_name,
                "roots": bind_roots,
            },
        )
        proj = created.get("project", created)
        return proj["id"], proj.get("name", agy_name), project_dir

    # 普通目录前缀匹配或按目录名新建
    best_match: tuple[int, str, str] | None = None
    for p in plist:
        for r in p.get("roots", []):
            rpath = r.get("path", "").rstrip("/")
            if rpath and (target_str == rpath or target_str.startswith(rpath + "/")):
                if best_match is None or len(rpath) > best_match[0]:
                    best_match = (len(rpath), p["id"], p.get("name", Path(rpath).name))
    if best_match is not None:
        return best_match[1], best_match[2], project_dir

    new_name = project_dir.name
    created = client.call(
        "project/create",
        {
            "idempotencyKey": f"dual-proj-{new_name}-{abs(hash(target_str))}",
            "name": new_name,
            "roots": [{"path": target_str}],
        },
    )
    proj = created.get("project", created)
    return proj["id"], proj.get("name", new_name), project_dir


def detect_codex_project_for_dir(codex_bin: str, project_dir: Path | None) -> tuple[str | None, list[str]]:
    """当从 Codex 内部调 AGV 时，读取当前目录在 Codex 中所属项目的名称与全部绑定根目录。"""
    if project_dir is None:
        return None, []
    target = str(project_dir).rstrip("/")
    client = CodexAppServerClient(codex_bin)
    try:
        plist = client.call("project/list", {}).get("data", [])
    finally:
        client.close()
    best: tuple[int, str, list[str]] | None = None
    for p in plist:
        roots = [r.get("path", "").rstrip("/") for r in p.get("roots", []) if r.get("path")]
        for rpath in roots:
            if target == rpath or target.startswith(rpath + "/"):
                if best is None or len(rpath) > best[0]:
                    best = (len(rpath), p.get("name", ""), roots)
    if best is not None and best[1]:
        return best[1], best[2]
    return None, []


def write_new_agy_project_file(name: str, folders: list[str]) -> tuple[str, str]:
    """在 `~/.gemini/config/projects/` 写入新项目 JSON（AGV 桌面端与 CLI 共享）。"""
    new_id = str(uuid.uuid4())
    resources = [{"folderUri": "file://" + urllib.parse.quote(f, safe="/:")} for f in folders]
    new_proj = {
        "id": new_id,
        "name": name,
        "projectResources": {"resources": resources},
        "permissionGrants": {"v2Migrated": True},
        "settings": {},
        "isWorkspaceOnly": False,
    }
    (AGY_PROJECTS_DIR / f"{new_id}.json").write_text(
        json.dumps(new_proj, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return new_id, name


def resolve_or_mirror_agy_project(
    raw_project_dir: str | None,
    explicit_name: str | None,
) -> tuple[str, str, Path]:
    """解析或自动镜像新建 AGV Project 及绑定文件夹（支持跨项目名直接跳转）。"""
    loaded = read_all_agy_projects()
    project_dir = Path(raw_project_dir).expanduser().resolve() if raw_project_dir else None

    if explicit_name:
        clean_name = explicit_name.strip()
        for data in loaded:
            if data.get("name", "").strip().lower() == clean_name.lower():
                folders = data.get("_folders", [])
                target_dir = project_dir or (Path(folders[0]).resolve() if folders else Path.cwd())
                return data["id"], data["name"], target_dir
        target_dir = project_dir or Path.cwd()
        pid, pname = write_new_agy_project_file(clean_name, [str(target_dir)])
        return pid, pname, target_dir

    target_dir = project_dir or Path.cwd()
    target_str = str(target_dir).rstrip("/")

    # 检查当前目录在 Codex 中是否已注册了具体项目，若是则镜像项目名与全部绑定文件夹
    try:
        codex_bin = resolve_binary("codex")
        codex_name, codex_roots = detect_codex_project_for_dir(codex_bin, target_dir)
    except Exception:
        codex_name, codex_roots = None, []

    if codex_name:
        for data in loaded:
            folders = data.get("_folders", [])
            if data.get("name", "").strip().lower() == codex_name.strip().lower() or target_str in folders:
                return data["id"], data["name"], target_dir
        pid, pname = write_new_agy_project_file(codex_name, codex_roots or [target_str])
        return pid, pname, target_dir

    best_match: tuple[int, str, str] | None = None
    for data in loaded:
        for folder in data.get("_folders", []):
            if target_str == folder or target_str.startswith(folder + "/"):
                if best_match is None or len(folder) > best_match[0]:
                    best_match = (len(folder), data["id"], data.get("name", Path(folder).name))
    if best_match is not None:
        return best_match[1], best_match[2], target_dir

    pid, pname = write_new_agy_project_file(target_dir.name, [target_str])
    return pid, pname, target_dir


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
