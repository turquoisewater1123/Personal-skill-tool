#!/usr/bin/env python3
"""检查本地工具，或在子进程中运行已授权的静态分析。默认不联网、不启动第三方代码。"""

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

HOME = Path.home()
ROOT = Path(os.environ.get("RE_TOOLS_HOME", HOME / ".local/share/reverse-engineering")).expanduser().resolve()
REA = ROOT / "runtime/rea/node_modules/rea-agents"
JADX = ROOT / "runtime/jadx/bin/jadx"
BRIDGE = ROOT / "packages/jadx-headless-mcp-0.8.0-all.jar"
BRIDGE_DIGEST = "4b9a01c23845c123c217840182d2b5f2c26a7ca20dec3d08810b310fc80a2372"
REA_INTEGRITY = "sha512-hUVnKHWF5V2E6S8qFzNsCb80Zy4agVynuv1+4ZzHV0Wt8vVZx2M3OESjrOKORLi5fPYysCnWhAoz4mh+obBkFg=="
SOURCES = {
    "rea": "src/android/JadxRelease.ts",
    "jadx": "jadx-core/src",
    "jadx-headless-mcp": "src",
    "ghidra": "Ghidra/Features/Decompiler/src",
    "craft-anything": "crates/analysis",
}


def executable(paths):
    for path in paths:
        if path and Path(path).is_file() and os.access(path, os.X_OK):
            return Path(path).resolve()
    return None


def runtimes():
    node = executable([os.getenv("RE_NODE"), ROOT / "runtime/node/bin/node",
                       HOME / ".cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node",
                       shutil.which("node")])
    jdk = None
    for base in (os.getenv("RE_JAVA_HOME"), ROOT / "runtime/jdk", os.getenv("JAVA_HOME"),
                 "/Applications/PyCharm.app/Contents/jbr/Contents/Home"):
        if base and all(executable([Path(base) / "bin" / tool]) for tool in ("java", "javac")):
            jdk = Path(base).resolve()
            break
    return node, jdk


def bridge_ok():
    h = hashlib.sha256()
    with BRIDGE.open("rb") as stream:
        for part in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(part)
    return h.hexdigest() == BRIDGE_DIGEST


def inventory():
    node, jdk = runtimes()
    print("工具目录", ROOT)
    for name, marker in SOURCES.items():
        repo = ROOT / "sources" / name
        state = "按需检出" if (repo / ".git/info/sparse-checkout").exists() else "已检出"
        print(name, state if (repo / marker).exists() else "未找到对应源码")
    print("Node", node or "未发现")
    print("JDK", jdk or "未发现")
    for label, path in (("REA", REA / "scripts/rea.mjs"), ("JADX", JADX), ("Android 组件", BRIDGE)):
        print(label, "已找到文件" if path.is_file() else "未找到运行文件")
    print("Ghidra / Craft Anything 按需选用。以上为文件检查，运行能力请用 verify 复验。")


def command(name):
    node, jdk = runtimes()
    env = os.environ.copy()
    # 只对当前子进程设置工具路径，忽略外部注入的启动参数。
    for key in ("NODE_OPTIONS", "JAVA_TOOL_OPTIONS", "_JAVA_OPTIONS", "JDK_JAVA_OPTIONS",
                "JAVA_OPTS", "JADX_OPTS", "REA_JADX_MCP_JAR"):
        env.pop(key, None)
    if jdk:
        env["JAVA_HOME"] = str(jdk)
        env["PATH"] = str(jdk / "bin") + os.pathsep + env.get("PATH", "")
    if name == "jadx":
        if not jdk or not executable([JADX]):
            raise ValueError("需要 JDK 和独立 JADX 发行包")
        return [str(JADX)], env
    if not node or not (REA / "scripts/rea.mjs").is_file():
        raise ValueError("需要兼容的 Node 与 REA 发行包")
    lock = json.loads((ROOT / "runtime/rea/package-lock.json").read_text())
    meta = json.loads((REA / "package.json").read_text())
    if (meta.get("version") != "7.1.0" or meta.get("name") != "rea-agents" or
            lock["packages"]["node_modules/rea-agents"]["integrity"] != REA_INTEGRITY):
        raise ValueError("REA 版本或锁文件与已登记来源不一致，先核对变更")
    if name == "android":
        if not jdk or not BRIDGE.is_file() or not bridge_ok():
            raise ValueError("需要 JDK 及校验通过的 0.8.0 组件")
        env["REA_JADX_MCP_JAR"] = str(BRIDGE)
    env["PATH"] = str(node.parent) + os.pathsep + env.get("PATH", "")
    return [str(node), str(REA / "scripts/rea.mjs")], env


def probe(cmd, env, cwd):
    r = subprocess.run(cmd, env=env, cwd=cwd, capture_output=True, text=True, timeout=100)
    if r.returncode:
        try:
            error = json.loads(r.stdout)
            detail = error.get("details", {}).get("diagnostics", {}).get("message")
            checks = [item.get("detail") for item in error.get("scope_checks", []) if not item.get("ok")]
            reason = detail or next(iter(checks), None) or error.get("error")
        except (ValueError, AttributeError):
            reason = None
        raise ValueError((reason or r.stderr or r.stdout or "子进程异常")[:350])
    return r.stdout


def verify(name, folder):
    cmd, env = command(name)
    # 用临时目录隔离自建样本和工具首启缓存。
    env.update(HOME=str(folder), XDG_CACHE_HOME=str(folder / "cache"),
               REA_DARWIN_MODULE_CACHE_PATH=str(folder / "clang"),
               XDG_CONFIG_HOME=str(folder / "config"), XDG_DATA_HOME=str(folder / "data"))
    if name == "rea":
        version = probe(cmd + ["--version"], env, folder)
        js = folder / "example"
        js.mkdir()
        (js / "quantity.js").write_text("export function cartons(count) { return Math.ceil(count / 6) }\n")
        data = json.loads(probe(cmd + ["analyze-javascript-application", str(js),
                                      "--detail", "complete", "--json"], env, folder))
        nodes = data["normalized_result"]["graph"]["nodes"]
        modules = [obs["properties"] for node in nodes if node["kind"] == "javascript-module"
                   for obs in node["observations"]]
        if version.strip() != "7.1.0" or not any(
                m.get("path") == "quantity.js" and "cartons" in m.get("export_names", [])
                for m in modules):
            raise ValueError("JS 样本未被识别")
        return "REA 7.1.0 识别 quantity.js 导出的 cartons 函数"
    if name == "android":
        result = json.loads(probe(cmd + ["doctor", "--provider", "jadx", "--json"], env, folder))
        if not result.get("healthy") or not any(
                item.get("name") == "jadx" and item.get("ok")
                for item in result.get("scope_checks", [])):
            raise ValueError("Android 配套检查未通过，请检查 doctor 返回的状态")
        return "REA 与 Android 组件诊断通过，未分析实际 APK"
    if "1.5.7" not in probe(cmd + ["--version"], env, folder):
        raise ValueError("JADX 版本不符")
    src = folder / "OrderSample.java"
    src.write_text("public class OrderSample { public int total(int n) { return n * 17; } }\n")
    probe([str(Path(env["JAVA_HOME"]) / "bin/javac"), "--release", "11", str(src)], env, folder)
    with zipfile.ZipFile(folder / "sample.jar", "w") as jar:
        jar.write(folder / "OrderSample.class", "OrderSample.class")
    probe(cmd + ["-d", "out", "sample.jar"], env, folder)
    outputs = list((folder / "out/sources").rglob("OrderSample.java"))
    if len(outputs) != 1:
        raise ValueError("未找到唯一的反编译结果")
    data = outputs[0].read_text()
    if "total(" not in data or "* 17" not in data:
        raise ValueError("JADX 输出缺少样本方法或乘数")
    return "JADX 1.5.7 从自建 JAR 还原方法与乘数"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", nargs="?", default="status",
                        choices=("status", "verify", "rea", "android", "jadx"))
    parser.add_argument("args", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    if args.action == "status":
        inventory()
        return 0
    if args.action == "verify":
        failed = False
        for name in args.args or ("rea", "android", "jadx"):
            if name not in ("rea", "android", "jadx"):
                parser.error("仅支持 rea、android 和 jadx")
            try:
                with tempfile.TemporaryDirectory(prefix="re-check-") as tmp:
                    print("[PASS]", verify(name, Path(tmp)))
            except (OSError, ValueError, KeyError, subprocess.TimeoutExpired) as exc:
                print("[FAIL]", name, exc, file=sys.stderr)
                failed = True
        return int(failed)
    cmd, env = command(args.action)
    if sys.platform == "darwin" and args.action != "jadx" and not env.get("REA_DARWIN_MODULE_CACHE_PATH"):
        # 让系统编译器只在本次调用的临时目录生成模块缓存。
        with tempfile.TemporaryDirectory(prefix="rea-clang-") as tmp:
            env["REA_DARWIN_MODULE_CACHE_PATH"] = tmp
            return subprocess.call(cmd + args.args, env=env)
    return subprocess.call(cmd + args.args, env=env)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, KeyError) as exc:
        sys.exit(str(exc))
