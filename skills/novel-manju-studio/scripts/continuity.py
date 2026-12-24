#!/usr/bin/env python3
"""两端共用本地拍摄台账。只读媒体，不访问网络或代替现场判断。"""
import argparse
import bisect
import hashlib
import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory

SKILL = Path(__file__).resolve().parents[1]
TEXT = (SKILL / "SKILL.md").read_text(encoding="utf8")
CRAFT = (SKILL / "references/cinema-transitions-and-director-craft.md").read_text(encoding="utf8")
RULES = TEXT[TEXT.index("3. **逐镜连戏"):TEXT.index("4. **画面视觉")] + CRAFT[CRAFT.index("### 9. "):CRAFT.index("### 10. ")]
VERSION = hashlib.sha256(RULES.encode() + (SKILL/"references/continuity.md").read_bytes()).hexdigest()
FIELDS = ("起始构图", "运动路径", "结束构图")
NOTES = ("人物与站位", "视线双手及道具", "光影和机位", "口型说话人与环境音")


def need(ok, message):
    if not ok:
        raise ValueError(message)


def digest(p):
    h = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1048576), b""):
            h.update(chunk)
    return h.hexdigest()


def read(p):
    return json.loads(p.read_text(encoding="utf8"))


def save(p, obj):
    tmp = p.with_suffix(".new")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    tmp.replace(p)


def detail(value):
    return isinstance(value, str) and value.strip().lower() not in {"", "待填", "待核", "略", "ok", "pass", "通过", "同上", "无", "n/a"}


def media(path):
    path = Path(path).resolve(strict=True)
    need(path.is_file(), "需要本地视频")
    return {"file": str(path), "sha256": digest(path)}


def times(src):
    # 按显示时间戳计数，兼容可变帧率，不假定每秒 24 帧。
    out = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0",
        "-show_frames", "-show_entries", "frame=best_effort_timestamp_time", "-of", "json", src])
    seq = [float(x["best_effort_timestamp_time"]) for x in json.loads(out)["frames"]]
    need(seq and all(x <= y for x, y in zip(seq, seq[1:])), "帧时间戳异常")
    return seq


def frames(src, folder, lo, hi):
    folder.mkdir()
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", src,
        "-map", "0:v:0", "-vf", f"trim=start_frame={lo}:end_frame={hi}",
        "-vsync", "0", "-start_number", str(lo), str(folder / "%08d.png")], check=True)
    need(len(list(folder.glob("*.png"))) == hi-lo, "逐帧导出不完整")
    return f"{folder.name} {lo}–{hi-1}"


def start(a, root, old):
    mode = a.mode
    need(a.shot and mode and a.agent, "begin 需要镜号、--mode、--agent")
    if old:
        if old["phase"] == "BLOCK":
            need(a.shot == old["shot"] and detail(a.retry), "先处理原镜，记录修复或已获准重拍的依据 --retry")
        else:
            need(old["phase"] == "PASS", "上一镜尚未验收，不能接拍")
            need(mode != "first", "同一集已有记录，不可冒充首镜")
            if mode != "edit":
                need(old["rules"] == VERSION, "规则已更新，先复验前镜")
                check_material(root/old["attempt"], old)
                need(old["review"] == digest(root/old["attempt"]/"review.json"), "前镜验收记录被改写")
    need((mode in ("start", "extend", "cut")) == bool(a.previous), "续拍或转场需 --previous，首镜和重剪不用")
    prev = media(a.previous) if a.previous else None
    if prev and old and old["phase"] == "PASS":
        need(prev == old["result"], "前镜不是刚通过的版本，剪过请先做 edit 复验")
    if old and old["phase"] == "BLOCK" and mode != "edit":
        need((mode == "first") == (old["mode"] == "first"), "重试不得改变首镜身份")
        need(old["mode"] != "edit" and prev == old["previous"], "重试前片已改变，请先复验剪辑")
    folder = root / datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    folder.mkdir()
    state = dict(shot=a.shot, agent=a.agent, mode=mode, previous=prev, attempt=folder.name,
                 rules=VERSION, reason=a.retry, phase="PLAN")
    if prev:
        seq = times(prev["file"])
        frames(prev["file"], folder/"tail", len(seq)-1, len(seq))
        tail = next((folder/"tail").glob("*.png"))
        state["tail"] = {"name": tail.name, "sha256": digest(tail)}
        print("实际出点", tail)
    if mode != "edit":
        plan = {"人物": None, "定稿": {"场景": ""}, "实挂": {}, "当前输入区依据": "",
                "首帧槽": "", "实际提示词": "", **dict.fromkeys(FIELDS, "")}
        save(folder/"plan.json", plan)
    return state


def ready(folder, state, agent):
    need(state["phase"] == "PLAN" and state["mode"] != "edit", "非待拍状态，禁止重复放行")
    need(agent == state["agent"], "提交人已变更，换端须重新核验")
    if state["previous"]:
        need(media(state["previous"]["file"]) == state["previous"], "前镜已被替换")
        tail = state["tail"]
        need(digest(folder/"tail"/tail["name"]) == tail["sha256"], "出点帧已改变")
    plan = read(folder/"plan.json")
    cast, expected = plan["人物"], plan["定稿"]
    need(isinstance(cast, list) and all(map(detail, cast)), "列全出镜人物，无人用 []")
    need(isinstance(expected, dict) and set(expected) == {"场景", *cast} and
         all(map(detail, expected.values())), "每位出镜人物和场景须有定稿标识")
    need(plan["实挂"] == expected and detail(plan["当前输入区依据"]), "本次挂图缺失、错版或没有实核依据")
    if state["mode"] == "start":
        need(plan["首帧槽"] == tail["name"],
             "Start 未绑定真实出点")
    prompt = plan["实际提示词"]
    need(detail(prompt) and all(detail(plan[k]) and plan[k] in prompt for k in FIELDS),
         "实际提示词须包含起始构图、运动路径和结束构图")
    state.update(plan=digest(folder/"plan.json"), phase="READY")


def inspect_clip(folder, state, a):
    edit = state["mode"] == "edit"
    need(state["phase"] == ("PLAN" if edit else "READY"), "流程顺序不符，先完成当前步骤")
    if not edit:
        need(digest(folder/"plan.json") == state["plan"], "放行后改词或改图，重新核验")
    result = media(a.video)
    src = result["file"]
    seq = times(src)
    prev = state["previous"]
    if prev:
        need(prev == media(prev["file"]), "前镜已被替换")
    if state["mode"] == "extend":
        # 原生合并文件的接缝取旧片帧数，不能用错位的手填时间跳过边界。
        boundary = len(times(prev["file"]))
        need(a.at is None or a.at == [boundary], "接缝不是原片真实边界")
        need(boundary < len(seq), "未见新增帧，须提供包含前镜的原生延续文件")
        a.at = [boundary]
    need(not edit or a.at, "重剪片需 --at 标明每个接缝后首帧，编号从 0 开始")
    need(not a.at or edit or state["mode"] == "extend", "独立片段自动比对前镜出点和本镜首帧")
    with TemporaryDirectory(dir=folder) as tmp:
        tmp = Path(tmp)
        seams = []
        for f in sorted(set(a.at or [])):
            need(0 < f < len(seq), "剪点超出视频")
            lo = bisect.bisect_left(seq, seq[f]-1-1e-6)
            hi = bisect.bisect_left(seq, seq[f]+1-1e-6)
            seams.append(frames(src, tmp/f"join_{f}", lo, hi))
        if not a.at:
            prior = prev["file"] if prev else src
            ps = times(prior) if prev else seq
            lo = bisect.bisect_right(ps, ps[-1]-1+1e-6)
            hi = bisect.bisect_left(seq, seq[0]+1-1e-6)
            seams.append(frames(prior, tmp/"tail_check", lo, len(ps)) + " / " +
                         frames(src, tmp/"head_check", 0, hi))
        index = {str(f.relative_to(tmp)): digest(f) for f in tmp.glob("*/*.png")}
        tmp.rename(folder/"frames")
    save(folder/"review.json", {key: {**dict.fromkeys(NOTES, ""), "结论": ""} for key in seams})
    state.update(phase="REVIEW", result=result, seams=seams, images=index)
    print("请逐帧查看并原速连看直听", *seams)


def check_material(folder, state):
    if "plan" in state:
        need(digest(folder/"plan.json") == state["plan"], "拍前记录已改变，须重新核验")
    need(state["result"] == media(state["result"]["file"]), "成片已改变，重做接缝验收")
    for file, sha in state["images"].items():
        need(digest(folder/"frames"/file) == sha, "帧证据已变化")


def finish(folder, state, agent):
    need(state["phase"] == "REVIEW" and agent, "需要验收材料和复核人")
    check_material(folder, state)
    report = read(folder/"review.json")
    need(set(report) == set(state["seams"]), "验收接缝不全")
    for checks in report.values():
        need(all(detail(checks.get(k)) for k in NOTES), "必须写各项实际观察结果")
        need(checks["结论"] == "PASS", "接缝未通过，禁止接拍或交片")
    state.update(phase="PASS", reviewer=agent, review=digest(folder/"review.json"))


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("action", choices=["begin","ready","inspect","accept","block","status"])
    cli.add_argument("root", type=Path)
    cli.add_argument("shot", nargs="?")
    cli.add_argument("--mode", choices=["first","extend","start","cut","edit"])
    cli.add_argument("--agent", choices=["AGV","Codex"])
    cli.add_argument("--previous", type=Path)
    cli.add_argument("--video", type=Path)
    cli.add_argument("--at", nargs="+", type=int)
    cli.add_argument("--retry")
    cli.add_argument("--reason")
    if len(sys.argv) == 1:
        print(RULES)
        cli.print_help()
        return
    a = cli.parse_args()
    root = a.root.resolve()
    if a.action == "begin":
        root.mkdir(parents=True, exist_ok=True)
    need(root.is_dir(), "找不到本集台账")
    # 同一集只允许一个写入者，防止两端同时领到同一镜的 READY。
    lock = root/".continuity-lock"
    lock.mkdir()
    try:
        current = root/"current.json"
        state = read(current) if current.exists() else {}
        if a.action == "begin":
            print(RULES)
            state = start(a, root, state)
        else:
            need(state, "尚未 begin")
            folder = root/state["attempt"]
            if a.action != "block":
                need(state["rules"] == VERSION, "规则已更新，重新核验")
            if a.action == "status" and state["phase"] == "PASS":
                check_material(folder, state)
                need(state["review"] == digest(folder/"review.json"), "验收记录被改写")
            if a.action == "ready":
                ready(folder, state, a.agent)
            elif a.action == "inspect":
                need(a.video, "需要 --video")
                inspect_clip(folder, state, a)
            elif a.action == "accept":
                finish(folder, state, a.agent)
            elif a.action == "block":
                need(detail(a.reason), "须记录停止原因")
                state.update(phase="BLOCK", stop=a.reason)
        folder = root/state["attempt"]
        if a.action != "status":
            save(folder/"state.json", state)
            save(current, state)
        print(state["phase"] if a.action != "status" else "上次状态 "+state["phase"],
              state["shot"], state["mode"], folder)
    finally:
        lock.rmdir()


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, TypeError, subprocess.CalledProcessError) as error:
        sys.exit(f"BLOCK {error}")
