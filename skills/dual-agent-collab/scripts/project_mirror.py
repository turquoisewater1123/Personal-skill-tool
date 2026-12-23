#!/usr/bin/env python3
"""AGV ⇄ Codex 双向项目与文件夹自动镜像及 `codex app-server` RPC 客户端模块。"""

from __future__ import annotations

import json
import os
import subprocess
import urllib.parse
import uuid
from pathlib import Path
from typing import Any

AGY_PROJECTS_DIR = Path.home() / ".gemini" / "config" / "projects"


def resolve_binary(target: str) -> str:
    """调用同目录 resolve-cli.sh 跨设备定位 codex 或 agy 可执行文件。"""
    script = Path(__file__).resolve().parent / "resolve-cli.sh"
    res = subprocess.run(["bash", str(script), target], capture_output=True, text=True)
    if res.returncode != 0 or not res.stdout.strip():
        err = res.stderr.strip() or f"未找到 {target} CLI"
        raise RuntimeError(err)
    return res.stdout.strip()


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
    """解析或自动镜像新建 Codex 桌面端 Project 及绑定文件夹。"""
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

    agy_name, agy_folders = detect_current_agy_caller_project(project_dir)
    if project_dir is None:
        project_dir = Path(agy_folders[0]).resolve() if agy_folders else Path.cwd()
    target_str = str(project_dir).rstrip("/")

    if agy_name:
        for p in plist:
            roots = [r.get("path", "").rstrip("/") for r in p.get("roots", [])]
            if p.get("name", "").strip().lower() == agy_name.strip().lower() or target_str in roots:
                return p["id"], p["name"], project_dir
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
