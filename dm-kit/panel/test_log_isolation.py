"""The panel's unit tests never write into the live logs folder (found on the PC 2026-11-27: a test run put
fake lines such as "Handout for Miri: nope -> not carried out" into logs\\bridge.log, do.log and usage.jsonl).
An imported bridge (every test) logs to a folder of its own; only `python bridge.py` (Start Malus,
restart-bridge.mjs) uses logs\\.
The same for the files the bridge keeps its state in, in the panel folder itself (#213, 2027-01-01: a whole test run
added 242 turns to the guided tutorial under way on the PC)."""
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

    def test_an_imported_bridge_keeps_its_state_out_of_the_panel_folder(self):
        """Whatever path the bridge names in the panel folder is a settings file or the login's script: a new state file
        put there by name fails here, and belongs in STATE_DIR."""
        here = os.path.realpath(HERE) + os.sep
        for name in dir(bridge):
            if name.startswith("__") or name.endswith("_CONFIG") or name in ("HERE", "CLAUDE_LOGIN"):
                continue
            v = getattr(bridge, name)
            for x in v.values() if isinstance(v, dict) else [v]:
                if isinstance(x, str) and os.path.isabs(x):
                    self.assertFalse(os.path.realpath(x).startswith(here), f"{name} is {x}")
        for mode in ("campaign", "tutorial"):
            self.assertFalse(os.path.realpath(bridge.awards_path(mode)).startswith(here))
        self.assertIsNone(bridge.tutorial_load(), "no tutorial is under way for a test that starts none")

    def test_the_running_bridge_keeps_its_state_in_the_panel_folder(self):
        self.assertEqual(bridge.live_statedir("__main__"), HERE)


if __name__ == "__main__":
    unittest.main()
