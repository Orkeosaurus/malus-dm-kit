"""The DM process loads no claude.ai account connectors (2026-11-18).
Run in the panel folder:  python -m unittest test_dm_env -v
It imports bridge.py and fakes the Claude Code process: nothing is started, nothing is logged in panel\\logs.
"""
import os
import tempfile
import threading
import time
import unittest

import bridge as B


class FakeProc:
    pid = 0
    stdout = iter(())

    def wait(self):
        return 0

    def poll(self):
        return 0


class DMEnv(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.saved = (B.LOG, B.LOGDIR, B.subprocess.Popen)
        B.LOG = os.path.join(self.tmp.name, "bridge.log")
        B.LOGDIR = self.tmp.name
        self.calls = []

        def fake_popen(cmd, **kw):
            kw.get("stderr") and kw["stderr"].close()
            self.calls.append((cmd, kw))
            return FakeProc()
        B.subprocess.Popen = fake_popen

    def tearDown(self):
        B.LOG, B.LOGDIR, B.subprocess.Popen = self.saved
        self.tmp.cleanup()

    def start(self, mode):
        d = B.DM.__new__(B.DM)           # no worker thread, no state file
        d.mode, d.lock, d.turn_done, d.proc = mode, threading.RLock(), threading.Event(), None
        d.state = {"session_id": None, "last_used": time.time(), "history": []}
        d._start()
        d.turn_done.wait(5)
        return self.calls[-1]

    def test_both_modes_switch_connectors_off(self):
        for mode in ("campaign", "tutorial"):
            cmd, kw = self.start(mode)
            self.assertEqual(kw["env"]["ENABLE_CLAUDEAI_MCP_SERVERS"], "false", mode)
            self.assertEqual(kw["env"]["MALUS_PANEL"], "1", mode)
            self.assertEqual(cmd[cmd.index("--permission-mode") + 1], "dontAsk", mode)   # its lists: test_dm_access
            self.assertNotIn("--strict-mcp-config", cmd)   # foundry-mcp still comes from ~/.claude.json
        with open(B.LOG, encoding="utf-8") as f:
            self.assertIn("ENABLE_CLAUDEAI_MCP_SERVERS=false", f.read())

    def test_overrides_a_true_in_the_parent(self):
        os.environ["ENABLE_CLAUDEAI_MCP_SERVERS"] = "true"
        try:
            _, kw = self.start("campaign")
        finally:
            del os.environ["ENABLE_CLAUDEAI_MCP_SERVERS"]
        self.assertEqual(kw["env"]["ENABLE_CLAUDEAI_MCP_SERVERS"], "false")


if __name__ == "__main__":
    unittest.main()
