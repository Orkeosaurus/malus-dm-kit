"""The panel's unit tests never write into the live logs folder (found on the PC 2026-11-27: a test run put
fake lines such as "Handout for Miri: nope -> not carried out" into logs\\bridge.log, do.log and usage.jsonl).
An imported bridge (every test) logs to a folder of its own; only `python bridge.py` (Start Malus,
restart-bridge.mjs) uses logs\\."""
import os, subprocess, sys, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bridge  # noqa: E402

LIVE = os.path.join(HERE, "logs")


class LogIsolation(unittest.TestCase):
    def test_an_imported_bridge_never_logs_into_the_live_folder(self):
        self.assertNotEqual(os.path.realpath(bridge.LOGDIR), os.path.realpath(LIVE))
        for name in dir(bridge):
            v = getattr(bridge, name)
            if name.endswith("_LOG") or name == "LOG":
                self.assertFalse(os.path.realpath(v).startswith(os.path.realpath(LIVE) + os.sep), f"{name} is {v}")

    def test_the_running_bridge_keeps_the_live_folder(self):
        code = ("import runpy, sys; sys.argv = ['bridge.py']; sys.path.insert(0, %r);"
                "import bridge as B; print(B.live_logdir(%r))") % (HERE, "__main__")
        out = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, timeout=60)
        self.assertEqual(out.stdout.strip(), LIVE, out.stderr)


if __name__ == "__main__":
    unittest.main()
