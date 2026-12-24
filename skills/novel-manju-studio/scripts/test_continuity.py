"""离线回归。只使用 96×54 的本地色块测试片，不访问生成服务。"""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

GATE = Path(__file__).with_name("continuity.py")


class ContinuityTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.home = Path(cls.tmp.name)
        cls.prev, cls.clip = [cls.home/name for name in ("prior.mp4", "clip.mp4")]
        for i, path in enumerate([cls.prev, cls.clip], 1):
            subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-f", "lavfi", "-i",
                            f"testsrc2=s=96x54:r=25:d={i}", "-an", "-c:v", "mpeg4", path], check=True)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def setUp(self):
        self.root = self.home/self.id()

    def run_gate(self, action, *args, ok=True):
        result = subprocess.run([sys.executable, GATE, action, self.root, *args],
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        self.assertEqual(result.returncode == 0, ok, result.stdout)
        if not ok:
            self.assertIn("BLOCK", result.stdout)
        return result.stdout

    def begin(self, mode="extend"):
        extra = [] if mode in ("edit", "first") else ["--previous", self.prev]
        self.run_gate("begin", "S2", "--agent", "AGV", "--mode", mode, *extra)
        self.folder = self.root/json.loads((self.root/"current.json").read_text())["attempt"]
        assets = {"甲": "actor_v2", "场景": "room_v1"}
        self.plan = {"人物":["甲"], "定稿":assets, "实挂":assets.copy(), "首帧槽":"",
                     "起始构图":"左侧中景", "运动路径":"向右摇", "结束构图":"手部近景",
                     "当前输入区依据":"模拟两槽按顺序核对甲与场景", "实际提示词":"左侧中景，向右摇至手部近景。"}

    def ready(self, ok=True):
        (self.folder/"plan.json").write_text(json.dumps(self.plan))
        self.run_gate("ready", "--agent", "AGV", ok=ok)

    def test_bindings(self):
        self.begin("start")
        self.ready(False)
        self.plan["首帧槽"] = "00000024.png"
        self.plan["实挂"]["甲"] = "actor_v1"
        self.ready(False)
        del self.plan["实挂"]["甲"]
        self.ready(False)
        self.plan["实挂"] = self.plan["定稿"].copy()
        self.plan["运动路径"] = ""
        self.ready(False)
        self.plan["运动路径"] = "向右摇"
        self.run_gate("ready", "--agent", "Codex", ok=False)
        self.ready()
        self.run_gate("ready", "--agent", "AGV", ok=False)
        (self.folder/"plan.json").write_text("{}")
        self.run_gate("inspect", "--video", self.clip, ok=False)

    def test_extension(self):
        self.begin()
        self.ready()
        self.run_gate("inspect", "--video", self.prev, ok=False)
        self.run_gate("inspect", "--video", self.clip, "--at", "24", ok=False)
        self.assertIn("join_25 0–49", self.run_gate("inspect", "--video", self.clip))
        self.run_gate("accept", "--agent", "Codex", ok=False)
        self.run_gate("begin", "S3", "--mode", "extend", "--previous", self.clip, "--agent", "Codex", ok=False)
        review = self.folder/"review.json"
        report = json.loads(review.read_text())
        for checks in report.values():
            checks.update({k:"模拟验收记录" for k in checks})
            checks["结论"] = "PASS"
        review.write_text(json.dumps(report))
        self.run_gate("accept", "--agent", "Codex")
        self.run_gate("begin", "S3", "--mode", "extend", "--previous", self.prev, "--agent", "Codex", ok=False)
        self.run_gate("begin", "S3", "--mode", "extend", "--previous", self.clip, "--agent", "Codex")

    def test_edit(self):
        self.begin("edit")
        self.run_gate("inspect", "--video", self.clip, ok=False)
        self.run_gate("inspect", "--video", self.clip, "--at", "21", "28")
        self.assertEqual(len(json.loads((self.folder/"review.json").read_text())), 2)
        self.run_gate("block", "--reason", "左侧人物跳位")
        self.run_gate("begin", "S3", "--mode", "first", "--agent", "AGV", ok=False)

    def test_retry(self):
        self.begin()
        self.run_gate("block", "--reason", "起幅跳位")
        args = ["--agent", "Codex", "--retry", "模拟修正起幅"]
        self.run_gate("begin", "S2", "--mode", "first", *args, ok=False)
        self.run_gate("begin", "S2", "--mode", "start", "--previous", self.clip, *args, ok=False)
        self.run_gate("begin", "S2", "--mode", "start", "--previous", self.prev, *args)

    def test_parallel(self):
        self.root.mkdir()
        cmd = [sys.executable, GATE, "begin", self.root, "S1", "--mode", "first", "--agent"]
        procs = [subprocess.Popen(cmd+[who], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                 for who in ("AGV", "Codex")]
        self.assertEqual(sorted(p.wait() for p in procs), [0, 1])


if __name__ == "__main__":
    unittest.main()
