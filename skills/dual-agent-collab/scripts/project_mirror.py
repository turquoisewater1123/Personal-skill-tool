#!/usr/bin/env python3
"""AGV ⇄ Codex 双向项目与文件夹自动镜像（严格「项目对项目、散聊对散聊」）及 `codex app-server` RPC 客户端模块。

核心边界规则：
1. 正式项目 ⇄ 正式项目：仅当发起方本身隶属于正式注册的桌面项目（AGV 非 `outside-of-project` 项目，
   或 Codex 桌面顶部「项目」栏已注册项目），或用户显式传入 `--project-name`（且目标目录非临时草稿目录）时，
   才在另一端匹配或自动镜像同名项目；
2. 普通散聊 ⇄ 普通散聊：当发起方处于无项目散聊（如 Codex `~/Documents/Codex/YYYY-MM-DD/...` 临时目录、
   AGV `outside-of-project` 普通 `Conversations`、`/tmp` 或任意未注册为项目的目录）时，
   一律返回空 `project_id=""`，直接落到对方普通对话区（AGV `Conversations` / Codex `最近`），
   严禁拿 `c`、`scratch` 等文件夹名乱建垃圾项目。
"""

from __future__ import annotations

import json
import os
import sqlite3
import subprocess
import time
import urllib.parse
import uuid
from pathlib import Path
from typing import Any

AGY_PROJECTS_DIR = Path.home() / ".gemini" / "config" / "projects"
CODEX_GLOBAL_STATE_DB = Path.home() / ".codex" / ".codex-global-state.sqlite"


def is_temp_or_scratch_dir(path: Path) -> bool:
    """判断路径是否属于 Codex / AGV 自动分配的无项目散聊草稿目录或系统临时目录。

    Args:
        path: 待判定的本地目录路径。

    Returns:
        若属于 `~/Documents/Codex/...`、`~/.gemini/...` 或系统临时目录则返回 True。
    """
    resolved = str(path.expanduser().resolve()).rstrip("/")
    home = str(Path.home().resolve()).rstrip("/")
    scratch_prefixes = (
        f"{home}/Documents/Codex/",
        f"{home}/.gemini/",
        "/tmp/",
        "/private/tmp/",
        "/var/folders/",
    )
    if resolved in (f"{home}/Documents/Codex", "/tmp", "/private/tmp"):
        return True
    return any(resolved.startswith(prefix) for prefix in scratch_prefixes)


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


def detect_current_agy_caller_project(project_dir: Path | None) -> tuple[str | None, list[str], bool]:
    """当从 AGV 内部发起调用时，读取当前 AGV 会话所属的项目名、绑定文件夹及是否明确为项目外散聊。

    Returns:
        `(project_name, folders, is_explicit_outside_project)` 三元组。
    """
    agy_pid = os.environ.get("ANTIGRAVITY_PROJECT_ID", "").strip()
    all_projs = read_all_agy_projects()
    if agy_pid in ("outside-of-project", "default-cli-project"):
        return None, [], True
    if agy_pid:
        for p in all_projs:
            if p.get("id") == agy_pid:
                return p.get("name"), p.get("_folders", []), False
    if project_dir is not None and not is_temp_or_scratch_dir(project_dir):
        target = str(project_dir).rstrip("/")
        best: tuple[int, str, list[str]] | None = None
        for p in all_projs:
            for folder in p.get("_folders", []):
                if target == folder or target.startswith(folder + "/"):
                    if best is None or len(folder) > best[0]:
                        best = (len(folder), p.get("name", ""), p.get("_folders", []))
        if best is not None and best[1]:
            return best[1], best[2], False
    return None, [], False


class CodexAppServerClient:
    """轻量封装官方 `codex app-server` stdio JSON-RPC 客户端。"""

    def __init__(self, codex_bin: str) -> None:
        self.codex_bin = codex_bin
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
                "clientInfo": {"name": "dual-agent-collab", "version": "1.3.0"},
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


def _sqlite_archive_codex_thread(thread_id: str) -> bool:
    """当桌面端持有 writer 锁导致 RPC `thread/archive` 被拒时，安全落盘归档 SQLite 与 rollout 文件。"""
    tid = (thread_id or "").strip()
    if not tid:
        return True
    db_path = Path.home() / ".codex" / "state_5.sqlite"
    if not db_path.exists():
        return False
    conn = sqlite3.connect(str(db_path), timeout=5.0)
    try:
        row = conn.execute(
            "SELECT rollout_path, archived FROM threads WHERE id = ?",
            (tid,),
        ).fetchone()
        if row is None:
            return True
        rollout_str, archived_flag = row[0] or "", int(row[1] or 0)
        new_rollout_str = rollout_str
        if rollout_str:
            src = Path(rollout_str)
            arch_dir = Path.home() / ".codex" / "archived_sessions"
            if src.parent != arch_dir:
                arch_dir.mkdir(parents=True, exist_ok=True)
                dst = arch_dir / src.name
                if src.exists():
                    os.replace(str(src), str(dst))
                    new_rollout_str = str(dst)
                elif dst.exists():
                    new_rollout_str = str(dst)
        if archived_flag == 1 and new_rollout_str == rollout_str:
            return True
        now_sec = int(time.time())
        conn.execute(
            "UPDATE threads SET archived = 1, archived_at = ?, updated_at = ?, "
            "updated_at_ms = ?, rollout_path = ? WHERE id = ?",
            (now_sec, now_sec, now_sec * 1000, new_rollout_str, tid),
        )
        conn.commit()
        return True
    finally:
        conn.close()


def archive_codex_thread_reliable(
    client: CodexAppServerClient | None,
    thread_id: str | None,
) -> bool:
    """可靠归档指定 Codex 会话：先释放当前连接订阅并走 RPC，遇桌面 writer 锁占用自动走 SQLite 兜底。"""
    tid = (thread_id or "").strip()
    if not tid:
        return True
    if client is not None:
        try:
            client.call("thread/unsubscribe", {"threadId": tid})
        except Exception:
            pass
        try:
            client.call("thread/archive", {"threadId": tid})
            return True
        except Exception:
            pass
    try:
        return _sqlite_archive_codex_thread(tid)
    except Exception:
        return False


def resume_or_fork_codex_thread(
    client: CodexAppServerClient,
    thread_id: str,
    project_dir: Path,
    model: str,
    inherit_title: str,
) -> tuple[str, str | None]:
    """续聊已有 Codex 会话；若桌面端持有 writer 锁拒绝 `thread/resume`，自动 `thread/fork` 无损继承历史。"""
    try:
        client.call("thread/resume", {"threadId": thread_id})
        return thread_id, None
    except RuntimeError as exc:
        if "already has an active writer" not in str(exc):
            raise
        tfork = client.call(
            "thread/fork",
            {
                "threadId": thread_id,
                "cwd": str(project_dir),
                "model": model,
                "sandbox": "workspace-write",
                "approvalPolicy": "never",
                "excludeTurns": True,
            },
        )
        new_tid = tfork["thread"]["id"]
        if inherit_title:
            client.call("thread/name/set", {"threadId": new_tid, "name": inherit_title})
        return new_tid, thread_id


def _read_codex_ui_bound_project_ids() -> set[str]:
    """只读查询 Codex 桌面端 `.codex-global-state.sqlite` 中已挂载到顶部「项目」栏的 projectId 集合。"""
    if not CODEX_GLOBAL_STATE_DB.exists():
        return set()
    try:
        uri = f"file:{CODEX_GLOBAL_STATE_DB}?mode=ro"
        conn = sqlite3.connect(uri, uri=True, timeout=1.5)
        try:
            row = conn.execute(
                "SELECT value FROM settings WHERE scope='global' AND key='app-server-project-id-by-legacy-project-id-by-host'"
            ).fetchone()
        finally:
            conn.close()
        if not row or not row[0]:
            return set()
        mapping = json.loads(row[0])
        ids: set[str] = set()
        for host_map in mapping.values():
            if isinstance(host_map, dict):
                ids.update(str(v) for v in host_map.values() if v)
        return ids
    except Exception:
        return set()


def _has_codex_desktop_app(codex_bin: str) -> bool:
    """判断本机是否安装 Codex / ChatGPT 桌面端应用。"""
    return (
        ".app/" in codex_bin
        or Path("/Applications/ChatGPT.app").exists()
        or Path("/Applications/Codex.app").exists()
    )


def _create_codex_project_with_ui_registration(
    client: CodexAppServerClient,
    name: str,
    roots: list[dict[str, str]],
    target_dir: Path,
    idempotency_key: str,
) -> tuple[str, str, Path]:
    """调用 `codex app <dir>` 让桌面端原生写入 UI 侧边栏映射，无桌面端时回退 `project/create`。"""
    target_str = str(target_dir).rstrip("/")
    if _has_codex_desktop_app(client.codex_bin):
        try:
            subprocess.run(
                [client.codex_bin, "app", str(target_dir)],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=8,
            )
            for _ in range(12):
                time.sleep(0.3)
                ui_ids = _read_codex_ui_bound_project_ids()
                plist = client.call("project/list", {}).get("data", [])
                for p in plist:
                    proots = [r.get("path", "").rstrip("/") for r in p.get("roots", [])]
                    if p.get("id") in ui_ids and target_str in proots:
                        pid = p["id"]
                        if p.get("name") != name or len(roots) > 1:
                            try:
                                client.call(
                                    "project/update",
                                    {"projectId": pid, "name": name, "roots": roots},
                                )
                            except Exception:
                                pass
                        return pid, name, target_dir
        except Exception:
            pass

    created = client.call(
        "project/create",
        {
            "idempotencyKey": idempotency_key,
            "name": name,
            "roots": roots,
        },
    )
    proj = created.get("project", created)
    return proj["id"], proj.get("name", name), target_dir


def resolve_or_mirror_codex_project(
    client: CodexAppServerClient,
    raw_project_dir: str | None,
    explicit_name: str | None,
) -> tuple[str, str, Path]:
    """解析或镜像 Codex 项目；若发起方为无项目散聊且目录未归属已有项目，则返回空 `proj_id` 走普通对话。"""
    ui_ids = _read_codex_ui_bound_project_ids()
    has_desktop = _has_codex_desktop_app(client.codex_bin)
    raw_plist = client.call("project/list", {}).get("data", [])
    plist = [
        p for p in raw_plist if (not has_desktop or not ui_ids or p.get("id") in ui_ids)
    ]
    project_dir = Path(raw_project_dir).expanduser().resolve() if raw_project_dir else None

    if explicit_name:
        clean_name = explicit_name.strip()
        for p in plist:
            if p.get("name", "").strip().lower() == clean_name.lower():
                roots = [r.get("path") for r in p.get("roots", []) if r.get("path")]
                target_dir = project_dir or (Path(roots[0]).resolve() if roots else Path.cwd())
                return p["id"], p["name"], target_dir
        if project_dir is None:
            _, agy_folders, _ = detect_current_agy_caller_project(None)
            project_dir = Path(agy_folders[0]).resolve() if agy_folders else Path.cwd()
        if is_temp_or_scratch_dir(project_dir):
            raise ValueError(
                f"禁止将临时草稿目录 ({project_dir}) 注册为正式 Codex 项目「{clean_name}」；请传入真实工程目录 --project-dir。"
            )
        return _create_codex_project_with_ui_registration(
            client,
            clean_name,
            [{"path": str(project_dir)}],
            project_dir,
            f"dual-proj-{clean_name}-{abs(hash(str(project_dir)))}",
        )

    agy_name, agy_folders, is_outside = detect_current_agy_caller_project(project_dir)
    if project_dir is None:
        project_dir = Path(agy_folders[0]).resolve() if agy_folders else Path.cwd()
    target_str = str(project_dir).rstrip("/")

    # 1. 若发起方在正式 AGV 项目内，执行项目对项目镜像
    if agy_name and not is_outside:
        for p in plist:
            roots = [r.get("path", "").rstrip("/") for r in p.get("roots", [])]
            if p.get("name", "").strip().lower() == agy_name.strip().lower() or target_str in roots:
                return p["id"], p["name"], project_dir
        if not is_temp_or_scratch_dir(project_dir):
            bind_roots = [{"path": f} for f in (agy_folders or [target_str])]
            return _create_codex_project_with_ui_registration(
                client,
                agy_name,
                bind_roots,
                project_dir,
                f"dual-mirror-agy-{agy_name}-{abs(hash(target_str))}",
            )

    # 2. 检查目标目录是否已属于 Codex 顶部「项目」栏中现有的正式项目
    if not is_temp_or_scratch_dir(project_dir):
        best_match: tuple[int, str, str] | None = None
        for p in plist:
            for r in p.get("roots", []):
                rpath = r.get("path", "").rstrip("/")
                if rpath and (target_str == rpath or target_str.startswith(rpath + "/")):
                    if best_match is None or len(rpath) > best[0] if (best := best_match) else True:
                        best_match = (len(rpath), p["id"], p.get("name", Path(rpath).name))
        if best_match is not None:
            return best_match[1], best_match[2], project_dir

    # 3. 散聊对散聊：发起方无项目且目标目录未注册为 Codex 项目时，绝不乱建新项目！
    return "", "普通聊天(无项目)", project_dir


def detect_codex_project_for_dir(codex_bin: str, project_dir: Path | None) -> tuple[str | None, list[str]]:
    """当从 Codex 内部调 AGV 时，仅匹配 Codex 桌面顶部「项目」栏中已正式注册的项目。"""
    if project_dir is None or is_temp_or_scratch_dir(project_dir):
        return None, []
    target = str(project_dir).rstrip("/")
    ui_ids = _read_codex_ui_bound_project_ids()
    has_desktop = _has_codex_desktop_app(codex_bin)
    client = CodexAppServerClient(codex_bin)
    try:
        raw_plist = client.call("project/list", {}).get("data", [])
    finally:
        client.close()
    plist = [
        p for p in raw_plist if (not has_desktop or not ui_ids or p.get("id") in ui_ids)
    ]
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
    """在 `~/.gemini/config/projects/` 写入新项目 JSON（仅限正式项目镜像或显式新项目）。"""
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
    """解析或镜像 AGV 项目；若发起方为 Codex 无项目散聊，则返回空 `proj_id` 落 AGV 普通 `Conversations`。"""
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
        if is_temp_or_scratch_dir(target_dir):
            raise ValueError(
                f"禁止将临时草稿目录 ({target_dir}) 注册为正式 AGV 项目「{clean_name}」；无项目散聊请勿传 --project-name，或传入真实工程目录 --project-dir。"
            )
        pid, pname = write_new_agy_project_file(clean_name, [str(target_dir)])
        return pid, pname, target_dir

    target_dir = project_dir or Path.cwd()
    target_str = str(target_dir).rstrip("/")

    # 1. 若属于临时草稿目录（如 ~/Documents/Codex/2026-12-23/c），直接走散聊对散聊（outside-of-project）
    if is_temp_or_scratch_dir(target_dir):
        return "", "项目外(Conversations)", target_dir

    # 2. 若在 Codex 桌面顶部「项目」栏属于正式项目，执行项目对项目匹配/镜像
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

    # 3. 检查是否已属于 AGV 现有的正式项目
    best_match: tuple[int, str, str] | None = None
    for data in loaded:
        for folder in data.get("_folders", []):
            if target_str == folder or target_str.startswith(folder + "/"):
                if best_match is None or len(folder) > best_match[0]:
                    best_match = (len(folder), data["id"], data.get("name", Path(folder).name))
    if best_match is not None:
        return best_match[1], best_match[2], target_dir

    # 4. 既不在 Codex 正式项目内，也不在 AGV 正式项目内 -> 散聊对散聊，绝不拿文件夹名乱建项目！
    return "", "项目外(Conversations)", target_dir
