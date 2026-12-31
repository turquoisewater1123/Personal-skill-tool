#!/usr/bin/env python3
"""只读核对微信小游戏加固前后两个独立目录。不会调用加固、登录或上传服务。"""
import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path, PurePosixPath

CONFIG = "code.fortify.config.json"


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def load_object(path):
    value = json.loads(path.read_text(encoding="utf-8-sig"))
    require(isinstance(value, dict), "配置或映射不是 JSON 对象")
    return value


def inventory(root):
    require(root.is_dir() and not root.is_symlink(), "需要独立的真实目录")
    result = {}
    for item in root.rglob("*"):
        require(not item.is_symlink(), "发现软链接，请准备独立副本")
        if item.is_dir():
            continue
        require(item.is_file(), "发现非普通文件")
        result[item.relative_to(root).as_posix()] = hashlib.sha256(item.read_bytes()).hexdigest()
    require({"project.config.json", "game.json", "game.js"} <= result.keys(), "缺少小游戏根文件")
    return result


def names(values):
    require(isinstance(values, list) and values, "需要明确列出脚本相对路径")
    result = set()
    for value in values:
        require(isinstance(value, str) and "\\" not in value, "文件路径应使用正斜杠")
        path = PurePosixPath(value)
        require(not path.is_absolute() and ".." not in path.parts and path.suffix == ".js",
                "只接受项目内的相对 JS 路径")
        require(str(path) not in result, "脚本重复")
        result.add(str(path))
    return result


def check_config(config, expected, level, watermark):
    tasks = config["obfuscation"]["tasks"]
    require(isinstance(tasks, list) and tasks, "未配置混淆")
    covered = set()
    for task in tasks:
        require(type(task["level"]) is int and task["level"] == level, "混淆等级不符")
        paths = names(task["files"])
        require(covered.isdisjoint(paths), "混淆任务重复")
        covered.update(paths)
    require(covered == expected, "混淆名单不符")
    mark = config.get("watermark", {}).get("files", [])
    require(isinstance(mark, list), "水印配置无效")
    require((names(mark) if mark else set()) == (expected if watermark else set()), "水印名单不符")
    require(not set(config) - {"watermark", "obfuscation"}, "存在其他保护配置，请单独核对")


def check_script(original, protected):
    # 合并上游映射的场景无法通过单一 sourcesContent 证明输入，避免自动放行。
    mapping = load_object(protected.with_suffix(".js.map"))
    require(mapping.get("version") == 3 and isinstance(mapping.get("mappings"), str)
            and mapping["mappings"].strip(), "映射缺少有效的版本或映射段")
    if mapping.get("file"):
        require(PurePosixPath(mapping["file"]).name == protected.name, "映射文件名与脚本不匹配")
    require(isinstance(mapping.get("sources"), list) and len(mapping["sources"]) == 1,
            "需要单源直接映射")
    require(mapping.get("sourcesContent") == [original.read_bytes().decode("utf-8")],
            "映射与本次输入不一致或含上游映射，需要复核")
    require(protected.read_bytes().strip(), "加固脚本为空")
    # 仅读取语法，不执行游戏代码，不把源代码或 Node 的错误片段写入日志。
    result = subprocess.run(["node", "--check", str(protected.resolve())],
                            capture_output=True, timeout=30)
    require(result.returncode == 0, "加固脚本未通过 Node 语法检查")


def sizes(root, files):
    game = load_object(root / "game.json")
    packages = game.get("subpackages", game.get("subPackages", []))
    prefixes = {}
    for package in packages:
        folder = PurePosixPath(package["root"])
        require(not folder.is_absolute() and folder.parts and ".." not in folder.parts,
                "分包根路径不合法")
        prefix = str(folder) + "/"
        require(prefix + "game.js" in files and
                not any(prefix.startswith(p) or p.startswith(prefix) for p in prefixes),
                "分包入口缺失或目录重叠")
        prefixes[prefix] = 0
    main = 0
    for name in files:
        if name.endswith(".js.map"):
            continue
        size = (root / name).stat().st_size
        key = next((p for p in prefixes if name.startswith(p)), None)
        if key is None:
            main += size
        else:
            prefixes[key] += size
    return main, prefixes


def verify(args):
    plain, protected = args.plain, args.protected
    a, b = plain.resolve(), protected.resolve()
    require(a != b and a not in b.parents and b not in a.parents, "请使用两个互不嵌套的目录")
    before, after = inventory(plain), inventory(protected)
    project = load_object(plain / "project.config.json")
    require(project.get("compileType") == "game" and
            re.fullmatch(r"wx[0-9a-fA-F]{16}", project.get("appid", "")), "未绑定有效的小游戏项目")
    targets = names(args.file)
    require(targets <= before.keys(), "原包缺少待加固脚本")
    maps = {name + ".map" for name in targets}
    require(not maps.intersection(before), "原包已有映射，请单独核实映射链")
    require(set(after) == set(before) | {CONFIG} | maps, "文件增删异常或缺少配置、映射")
    check_config(load_object(protected / CONFIG), targets, args.level, args.watermark)
    for name in before:
        if name not in targets and name != CONFIG:
            require(before[name] == after[name], "非目标文件或项目绑定已变化")
    for name in sorted(targets):
        require(before[name] != after[name], "目标脚本未变化")
        check_script(plain / name, protected / name)
    main, parts = sizes(protected, after)
    total = main + sum(parts.values())
    for name, value in (("main", main), ("subpackage", max(parts.values(), default=0)), ("total", total)):
        limit = getattr(args, name + "_limit")
        if limit is not None:
            require(value <= limit, name + " 超出指定字节预算")
    # 全目录摘要也覆盖映射和配置，用于防止在复验后误换包。
    digest = hashlib.sha256(json.dumps(after, sort_keys=True).encode()).hexdigest()
    if args.expect_digest is not None:
        require(digest == args.expect_digest, "目录与先前实际跑过的包不一致")
    return {"directory_sha256": digest, "script_sha256": {n: after[n] for n in sorted(targets)},
            "main_bytes": main, "subpackages_bytes": parts, "total_bytes": total,
            "main_free_bytes": args.main_limit - main if args.main_limit else None,
            "other_js": sorted(n for n in before if n.endswith(".js") and n not in targets)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plain", type=Path)
    parser.add_argument("protected", type=Path)
    parser.add_argument("--file", action="append", required=True, help="相对路径，可重复")
    parser.add_argument("--level", type=int, choices=(1, 2, 3), required=True)
    parser.add_argument("--watermark", action="store_true", help="预期所有目标均配置水印")
    parser.add_argument("--expect-digest", help="上次运行验收时保存的 directory_sha256")
    for name in ("main", "subpackage", "total"):
        parser.add_argument("--" + name + "-limit", type=int, help="本地预算（字节）")
    try:
        print(json.dumps(verify(parser.parse_args()), ensure_ascii=False, indent=2))
    except (OSError, ValueError, KeyError, TypeError, AttributeError, subprocess.TimeoutExpired) as exc:
        message = str(exc) if type(exc) is ValueError else "目录、配置、映射或 Node.js 不可用"
        print("核验未通过，" + message, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
