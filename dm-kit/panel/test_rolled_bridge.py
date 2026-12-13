"""The card route for what code rolled, in the bridge (rolled.py): python -m unittest test_rolled_bridge -v"""
import os
import shutil
import tempfile
import unittest

import bridge
import rolled as R

CARD = "---\nname: Grukk\nmet: false\n---\n## Wants\n- The pass.\n"


class TestRolledInTheBridge(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.saved = {k: getattr(bridge, k) for k in ("SANDBOX_NPC_DIR", "NPC_DIR")}
        bridge.SANDBOX_NPC_DIR = os.path.join(self.tmp, "sandbox")
        bridge.NPC_DIR = os.path.join(self.tmp, "campaign")
        for d in (bridge.SANDBOX_NPC_DIR, bridge.NPC_DIR):
            os.makedirs(d)
            with open(os.path.join(d, "grukk.md"), "w", encoding="utf-8") as f:
                f.write(CARD)

    def tearDown(self):
        for k, v in self.saved.items():
            setattr(bridge, k, v)
        shutil.rmtree(self.tmp)

    def test_post_writes_that_spaces_card_only(self):
        line = R.line("grukk", "nemesis", [("Nemesis traits (Tribes)", "Cunning Sly")], sandbox=True)
        got = bridge.rolled_post({"mode": "tutorial", "answer": "Made.\n" + line})
        self.assertTrue(got["ok"])
        self.assertIn("code set sandbox\\npcs\\grukk.md: rolled: nemesis", got["said"])
        self.assertEqual(bridge.rolled_get("tutorial", "grukk"),
                         {"ok": True, "exists": True, "value": "nemesis", "lines": [["Nemesis traits (Tribes)", "Cunning Sly"]]})
        self.assertEqual(bridge.rolled_get("campaign", "grukk")["value"], "")
        self.assertEqual(bridge.rolled_post({"mode": "campaign", "answer": line})["said"], "")

    def test_get_says_when_there_is_no_card(self):
        self.assertEqual(bridge.rolled_get("campaign", "nobody"), {"ok": True, "exists": False, "value": "", "lines": []})
        self.assertFalse(bridge.rolled_get("campaign", "../x")["ok"])


if __name__ == "__main__":
    unittest.main()
