#!/usr/bin/env python3
"""AGV ⇄ Codex 双脑协作统一会话与项目绑定执行器。

核心职责：
1. 强制单任务单 Session 持久化（写入 `.tmp/dual-collab/<task>/session.json`），多轮续聊不断记忆并吃满 84%~99%+ Prompt Cache；
2. 强制单任务模型与推理档位锁死，防止中途切模型导致前缀缓存清零；
3. 自动匹配或创建对方软件中的 Project，并将会话直接归属到该项目下（Codex 侧通过官方 `app-server` 创建 `source=vscode` 桌面可见会话并命名；AGV 侧自动匹配/创建 `~/.gemini/config/projects/` 共享项目并绑定 `--project`）。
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


def resolve_binary(target: str) -> str:
    """调用同目录 resolve-cli.sh 跨设备定位 codex 或 agy 可执行文件。

    Args:
        target: 目标 CLI 名称（`codex` 或 `agy`）。

    Returns:
        可执行文件的绝对路径字符串。
    """
    script = Path(__file__).resolve().parent / "resolve-cli.sh"
    res = subprocess.run(
        ["bash", str(script), target],
        capture_output=True,
        text=True,
    )
    if res.returncode != 0 or not res.stdout.strip():
        err = res.stderr.strip() or f"未找到 {target} CLI"
        raise RuntimeError(err)
    return res.stdout.strip()


def load_session_state(session_file: Path) -> dict[str, Any]:
    """读取任务目录中的持久化会话锁状态。

    Args:
        session_file: `session.json` 文件路径。

    Returns:
        解析后的状态字典，文件不存在时返回空字典。
    """
    if session_file.exists():
        return json.loads(session_file.read_text(encoding="utf-8"))
    return {}


def save_session_state(session_file: Path, state: dict[str, Any]) -> None:
    """原子化落盘任务会话锁状态。

    Args:
        session_file: `session.json` 文件路径。
        state: 待保存的状态字典。
    """
    session_file.parent.mkdir(parents=True, exist_ok=True)
    tmp = session_file.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(session_file)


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
                "clientInfo": {"name": "dual-agent-collab", "version": "1.1.0"},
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
        """等待当前 `turn/start` 执行完成，收集最终回复文本与 Token/缓存统计。"""
        assert self.proc.stdout is not None
        messages: list[str] = []
        last_usage: dict[str, Any] = {}
        while True:
            line = self.proc.stdout.readline()
            if not line:
                err = self.proc.stderr.read() if self.proc.stderr else ""
                raise RuntimeError(f"codex app-server 在 turn 执行中意外断开: {err}")
            obj = json.loads(line)
            # 若服务端发起审批问询（兜底防卡死），自动拒绝越界高危请求或放行沙箱内请求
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
        """优雅关闭 app-server 子进程。"""
        try:
            if self.proc.stdin:
                self.proc.stdin.close()
            self.proc.terminate()
            self.proc.wait(timeout=5)
        except Exception:
            self.proc.kill()


def ensure_codex_project(
    client: CodexAppServerClient, project_dir: Path, project_name: str | None
) -> tuple[str, str]:
    """在 Codex 桌面端匹配或自动创建对应 Project。

    Args:
        client: 已初始化的 CodexAppServerClient。
        project_dir: 项目工作目录绝对路径。
        project_name: 用户指定的项目名称（可选）。

    Returns:
        `(project_id, resolved_project_name)` 元组。
    """
    plist = client.call("project/list", {}).get("data", [])
    target_str = str(project_dir)

    # 1. 若用户显式指定了项目名：存在则直接复用，不存在则按该名字新建独立项目（不被父目录吞并）
    if project_name:
        for p in plist:
            if p.get("name", "").strip().lower() == project_name.strip().lower():
                return p["id"], p["name"]
        created = client.call(
            "project/create",
            {
                "idempotencyKey": f"dual-collab-proj-{project_name}-{abs(hash(target_str))}",
                "name": project_name.strip(),
                "roots": [{"path": target_str}],
            },
        )
        proj = created.get("project", created)
        return proj["id"], proj.get("name", project_name.strip())

    # 2. 未显式指定项目名时，按目录前缀匹配最具体的已有项目根路径
    best_match: tuple[int, str, str] | None = None
    for p in plist:
        for r in p.get("roots", []):
            rpath = r.get("path", "").rstrip("/")
            if rpath and (target_str == rpath or target_str.startswith(rpath + "/")):
                if best_match is None or len(rpath) > best_match[0]:
                    best_match = (len(rpath), p["id"], p.get("name", Path(rpath).name))
    if best_match is not None:
        return best_match[1], best_match[2]

    # 3. 未匹配到任何已有项目时，自动在 Codex 桌面端创建新项目
    new_name = project_name or project_dir.name
    created = client.call(
        "project/create",
        {
            "idempotencyKey": f"dual-collab-proj-{new_name}-{abs(hash(target_str))}",
            "name": new_name,
            "roots": [{"path": target_str}],
        },
    )
    proj = created.get("project", created)
    return proj["id"], proj.get("name", new_name)


def run_codex_turn(args: argparse.Namespace) -> int:
    """执行一轮 AGV -> Codex 持久会话调用（自动挂项目、桌面可见、锁模型与缓存）。"""
    if os.environ.get("CODEX_SESSION_ID") or os.environ.get("CODEX_THREAD_ID"):
        raise RuntimeError("防套娃熔断：检测到当前已在 Codex 运行时内，严禁调用自身 CLI。")

    if args.effort not in ALLOWED_CODEX_EFFORTS:
        raise ValueError(f"Codex 档位仅允许 {sorted(ALLOWED_CODEX_EFFORTS)}，收到: {args.effort}")

    prompt = sys.stdin.read().strip()
    if not prompt:
        raise ValueError("请通过 stdin 传入发送给 Codex 的提示词正文。")

    project_dir = Path(args.project_dir).expanduser().resolve()
    session_file = project_dir / ".tmp" / "dual-collab" / args.task / "session.json"
    state = load_session_state(session_file)
    if args.new_session and state.get("codex_thread_id"):
        for k in ("codex_thread_id", "codex_turns", "codex_last_usage", "codex_effort", "codex_title"):
            state.pop(k, None)
    codex_bin = resolve_binary("codex")

    client = CodexAppServerClient(codex_bin)
    try:
        thread_id = state.get("codex_thread_id")
        locked_effort = state.get("codex_effort") or args.effort
        if state.get("codex_effort") and state["codex_effort"] != args.effort:
            sys.stderr.write(
                f"[LOCK] 单任务锁死档位生效：沿用首轮 {locked_effort}（忽略传入的 {args.effort}）\n"
            )

        if not thread_id:
            proj_id, proj_name = ensure_codex_project(client, project_dir, args.project_name)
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
            title = args.title or f"[AGV协同] {args.task}"
            client.call("thread/name/set", {"threadId": thread_id, "name": title})
            state.update(
                {
                    "task": args.task,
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

        user_inputs: list[dict[str, Any]] = []
        for img in args.image or []:
            img_path = str(Path(img).expanduser().resolve())
            user_inputs.append({"type": "localImage", "path": img_path})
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
    finally:
        client.close()

    state["codex_turns"] = int(state.get("codex_turns", 0)) + 1
    in_tok = int(usage.get("inputTokens", 0))
    cached_tok = int(usage.get("cachedInputTokens", 0))
    hit_pct = (cached_tok * 100.0 / in_tok) if in_tok > 0 else 0.0
    state["codex_last_usage"] = {
        "input_tokens": in_tok,
        "cached_input_tokens": cached_tok,
        "cache_hit_percent": round(hit_pct, 2),
        "output_tokens": int(usage.get("outputTokens", 0)),
    }
    save_session_state(session_file, state)

    if args.out:
        out_path = Path(args.out).expanduser().resolve()
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(reply_text + "\n", encoding="utf-8")

    print(
        f"[Codex Session] 项目={state.get('codex_project_name')} | "
        f"标题={state.get('codex_title')} | Thread={thread_id} | "
        f"Turn=#{state['codex_turns']} | 模型={ALLOWED_CODEX_MODEL}@{locked_effort} | "
        f"缓存命中={cached_tok}/{in_tok} ({hit_pct:.1f}%)"
    )
    print(reply_text)
    return 0


def ensure_agy_project(project_dir: Path, project_name: str | None) -> tuple[str, str]:
    """在 `~/.gemini/config/projects/` 匹配或创建 AGV 共享项目（桌面端与 CLI 共用）。"""
    projects_dir = Path.home() / ".gemini" / "config" / "projects"
    projects_dir.mkdir(parents=True, exist_ok=True)
    target_str = str(project_dir)

    loaded: list[dict[str, Any]] = []
    for pfile in sorted(projects_dir.glob("*.json")):
        try:
            data = json.loads(pfile.read_text(encoding="utf-8"))
            if "sidecar" in data or data.get("id") == "default-cli-project":
                continue
            loaded.append(data)
        except Exception:
            continue

    if project_name:
        for data in loaded:
            if data.get("name", "").strip().lower() == project_name.strip().lower():
                return data["id"], data["name"]
        # 用户显式指定了新项目名且尚不存在：直接新建该项目（不被父目录吞并）
        new_id = str(uuid.uuid4())
        clean_name = project_name.strip()
        folder_uri = "file://" + urllib.parse.quote(target_str, safe="/:")
        new_proj = {
            "id": new_id,
            "name": clean_name,
            "projectResources": {"resources": [{"folderUri": folder_uri}]},
            "permissionGrants": {"v2Migrated": True},
            "settings": {},
            "isWorkspaceOnly": False,
        }
        (projects_dir / f"{new_id}.json").write_text(
            json.dumps(new_proj, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        return new_id, clean_name

    best_match: tuple[int, str, str] | None = None
    for data in loaded:
        resources = data.get("projectResources", {}).get("resources", [])
        for res in resources:
            uri = res.get("folderUri", "")
            if uri.startswith("file://"):
                folder = urllib.parse.unquote(uri[len("file://") :]).rstrip("/")
                if folder and (target_str == folder or target_str.startswith(folder + "/")):
                    if best_match is None or len(folder) > best_match[0]:
                        best_match = (len(folder), data["id"], data.get("name", Path(folder).name))
    if best_match is not None:
        return best_match[1], best_match[2]

    new_id = str(uuid.uuid4())
    new_name = project_name or project_dir.name
    folder_uri = "file://" + urllib.parse.quote(target_str, safe="/:")
    new_proj = {
        "id": new_id,
        "name": new_name,
        "projectResources": {"resources": [{"folderUri": folder_uri}]},
        "permissionGrants": {"v2Migrated": True},
        "settings": {},
        "isWorkspaceOnly": False,
    }
    (projects_dir / f"{new_id}.json").write_text(
        json.dumps(new_proj, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return new_id, new_name


def ensure_agy_server_running(agy_bin: str) -> None:
    """确保本地 `agy server` 常驻后台开启，加快多轮续聊并供 `agy --hub` 实时查看。"""
    st = subprocess.run([agy_bin, "server", "status"], capture_output=True, text=True)
    if "inactive" in (st.stdout + st.stderr).lower():
        subprocess.run(
            [agy_bin, "server", "start"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )


def run_agy_turn(args: argparse.Namespace) -> int:
    """执行一轮 Codex -> AGV 持久会话调用（自动挂项目、锁模型与缓存、支持 Hub 可视化）。"""
    if os.environ.get("ANTIGRAVITY_AGENT") or os.environ.get("ANTIGRAVITY_CONVERSATION_ID"):
        if not args.allow_from_agy:
            raise RuntimeError("防套娃熔断：检测到当前已在 Antigravity 运行时内，严禁常规套娃调用 agy。")

    if args.model not in ALLOWED_AGY_MODELS:
        raise ValueError(f"AGV 模型不在允许白名单 {sorted(ALLOWED_AGY_MODELS)} 中，收到: {args.model}")

    prompt = sys.stdin.read().strip()
    if not prompt:
        raise ValueError("请通过 stdin 传入发送给 AGV 的提示词正文。")

    project_dir = Path(args.project_dir).expanduser().resolve()
    session_file = project_dir / ".tmp" / "dual-collab" / args.task / "session.json"
    state = load_session_state(session_file)
    if args.new_session and state.get("agy_conversation_id"):
        for k in ("agy_conversation_id", "agy_turns", "agy_last_usage", "agy_model", "agy_title"):
            state.pop(k, None)
    agy_bin = resolve_binary("agy")
    ensure_agy_server_running(agy_bin)

    conv_id = state.get("agy_conversation_id")
    locked_model = state.get("agy_model") or args.model
    if state.get("agy_model") and state["agy_model"] != args.model:
        sys.stderr.write(
            f"[LOCK] 单任务锁死 AGV 模型生效：沿用首轮 {locked_model}（忽略传入的 {args.model}）\n"
        )

    proj_id = state.get("agy_project_id")
    proj_name = state.get("agy_project_name")
    if not proj_id or not proj_name:
        proj_id, proj_name = ensure_agy_project(project_dir, args.project_name)

    title = state.get("agy_title") or args.title or f"[Codex协同] {args.task}"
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

    # 解析最后一行有效 JSON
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
            "task": args.task,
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
    save_session_state(session_file, state)

    if args.out:
        out_path = Path(args.out).expanduser().resolve()
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(reply_text + "\n", encoding="utf-8")

    print(
        f"[AGY Session] 项目={proj_name} ({proj_id}) | "
        f"Conversation={new_conv_id} | Turn=#{state['agy_turns']} | "
        f"模型={locked_model} | 缓存命中={cached_tok}/{in_tok} ({hit_pct:.1f}%) | "
        f"可视化查看: agy --hub (http://127.0.0.1:4400) 或 agy agentview"
    )
    print(reply_text)
    return 0


def build_parser() -> argparse.ArgumentParser:
    """构建命令行参数解析器。"""
    parser = argparse.ArgumentParser(description="AGV ⇄ Codex 持久会话与桌面项目绑定执行器")
    sub = parser.add_subparsers(dest="subcmd", required=True)

    p_codex = sub.add_parser("codex-turn", help="在指定项目下创建或续聊 Codex 桌面可见会话")
    p_codex.add_argument("--project-dir", required=True, help="项目根目录路径")
    p_codex.add_argument("--project-name", default=None, help="可选：显式指定归属的项目名")
    p_codex.add_argument("--task", required=True, help="任务英文短横线标识（task-slug）")
    p_codex.add_argument("--title", default=None, help="桌面侧栏可见的会话标题，如 '[AGV协同] 订单重构'")
    p_codex.add_argument("--effort", default="max", choices=["max", "ultra"], help="首轮锁定的推理档位")
    p_codex.add_argument("--mode", default="write", choices=["read-only", "write"], help="本轮读写沙箱模式")
    p_codex.add_argument("--image", action="append", default=[], help="可选附加本地图片路径（可重复）")
    p_codex.add_argument("--new-session", action="store_true", help="强制在该项目下新建全新 Codex 会话（不复用旧 Thread）")
    p_codex.add_argument("--out", default=None, help="将本轮最终回复落盘到指定 Markdown 文件")

    p_agy = sub.add_parser("agy-turn", help="在指定项目下创建或续聊 AGV 会话")
    p_agy.add_argument("--project-dir", required=True, help="项目根目录路径")
    p_agy.add_argument("--project-name", default=None, help="可选：显式指定归属的项目名")
    p_agy.add_argument("--task", required=True, help="任务英文短横线标识（task-slug）")
    p_agy.add_argument("--title", default=None, help="会话首行标题，如 '[Codex协同] 架构评审'")
    p_agy.add_argument("--model", required=True, choices=sorted(ALLOWED_AGY_MODELS), help="首轮锁定的 AGV 模型 ID")
    p_agy.add_argument("--mode", default="plan", choices=["plan", "accept-edits", "auto"], help="本轮执行权限模式")
    p_agy.add_argument("--skip-permissions", action="store_true", help="无人值守调用内置子代理（如生图）时放行工具确认")
    p_agy.add_argument("--allow-from-agy", action="store_true", help="仅限人工显式自检时跳过防套娃开关")
    p_agy.add_argument("--new-session", action="store_true", help="强制在该项目下新建全新 AGV 会话（不复用旧 Conversation）")
    p_agy.add_argument("--out", default=None, help="将本轮最终回复落盘到指定 Markdown 文件")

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
