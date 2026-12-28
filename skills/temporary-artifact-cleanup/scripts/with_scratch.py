"""在本步骤独占的临时目录中放置过程文件，原工作目录保持不变。"""
import os
import signal
import subprocess
import sys
import tempfile


def interrupt(signum, _frame):
    raise SystemExit(128 + signum)


def main(argv):
    if not argv:
        sys.exit("用法：with_scratch.py 命令 [参数 ...]")
    signal.signal(signal.SIGTERM, interrupt)
    # 只接受要运行的命令，不接收外部的清理路径。
    with tempfile.TemporaryDirectory(prefix="step-") as scratch:
        env = dict(os.environ, TASK_SCRATCH=scratch, TMPDIR=scratch, TMP=scratch, TEMP=scratch)
        try:
            code = subprocess.run(argv, env=env).returncode
        except KeyboardInterrupt:
            return 130
        return code if code >= 0 else 128 - code


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
