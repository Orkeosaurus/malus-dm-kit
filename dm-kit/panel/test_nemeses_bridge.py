"""Nemesis traits in the bridge (nemeses.py, issue #98): the helper's copy, and the line after the NPC cards block.
python -m unittest test_nemeses_bridge -v"""
import json
import os
import tempfile
import unittest

import bridge as B
import nemeses as NM
import npc_cards as N
from test_bridge_extras import fake_dm

LINE = "Grukk, a nemesis (Tribes; the GM's secret): Cunning Sly; Brutality Raider; Ambition Waaagh!. Luck 0 of 2. The party knows none of his traits."
GRUKK = {"id": "n1", "name": "Grukk", "aliases": ["the Broken Tooth"], "card": "grukk", "line": LINE}
CARD = "---\nname: Grukk\naliases: []\nrole: Orc chief\nstatus: alive\nmet: true\nrolled: nemesis\n---\n## Wants\n- The pass.\n\n## Players know\nA big Orc.\n"


class TestNemesesInTheBridge(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        with open(os.path.join(self.tmp.name, "grukk.md"), "w", encoding="utf-8") as f:
            f.write(CARD)
        self.saved = (B.NPCS, B.NPCS_SANDBOX, B.NEMESIS_STATE_FILE, {m: list(v) for m, v in B.NEMESIS_STATE.items()})
        B.NPCS = N.Recall(self.tmp.name)
        B.NPCS_SANDBOX = N.Recall(os.path.join(self.tmp.name, "none"))
        B.NEMESIS_STATE_FILE = os.path.join(self.tmp.name, "state-nemeses.json")
        for m in B.NEMESIS_STATE:
            B.NEMESIS_STATE[m] = []

    def tearDown(self):
        B.NPCS, B.NPCS_SANDBOX, B.NEMESIS_STATE_FILE, state = self.saved
        B.NEMESIS_STATE.update(state)
        self.tmp.cleanup()

    def test_post_keeps_the_copy_for_that_mode_and_on_disk(self):
        self.assertEqual(B.nemeses_post({"mode": "campaign", "list": [GRUKK]}), (200, {"ok": True, "n": 1}))
        self.assertEqual(B.nemeses_get("campaign")["list"], [GRUKK])
        self.assertEqual(B.nemeses_get("tutorial")["list"], [])
        self.assertEqual(B.nemeses_post({"mode": "campaign"})[0], 400)
        with open(B.NEMESIS_STATE_FILE, encoding="utf-8") as f:
            self.assertEqual(json.load(f)["campaign"], [GRUKK])
        B.NEMESIS_STATE["campaign"] = []
        B.nemeses_load_state()                                 # a restarted bridge knows
        self.assertEqual(B.nemeses_get("campaign")["list"], [GRUKK])

    def test_the_line_rides_with_his_cards_summary_when_a_prompt_names_him(self):
        B.nemeses_post({"mode": "campaign", "list": [GRUKK]})
        d = fake_dm(session="s1")
        block = d._npc_block(["[As Miri] What do we know of Grukk?"], {"npc_cards": True})
        self.assertIn(N.HEADER, block)
        self.assertTrue(block.endswith(NM.HEADER + "\n- " + LINE + " Card: npcs\\grukk.md"))
        self.assertEqual(d._npc_block(["Grukk again"], {"npc_cards": True}), "")
        self.assertEqual(d._npc_block(["the rain"], {"npc_cards": True}), "")

    def test_an_alias_brings_the_line_alone_and_the_other_mode_gets_nothing(self):
        B.nemeses_post({"mode": "campaign", "list": [GRUKK]})
        block = fake_dm(session="s1")._npc_block(["Tracks of the Broken Tooth, heading north."], {"npc_cards": True})
        self.assertEqual(block, NM.HEADER + "\n- " + LINE + " Card: npcs\\grukk.md")
        self.assertEqual(fake_dm("tutorial", session="s1")._npc_block(["Grukk"], {"npc_cards": True}), "")
        self.assertEqual(fake_dm(session="s1")._npc_block(["Grukk"], {"npc_cards": False}), "")

    def test_get_with_text_peeks_and_uses_nothing_up(self):
        B.nemeses_post({"mode": "tutorial", "list": [{**GRUKK, "card": ""}]})
        got = B.nemeses_get("tutorial", "where is Grukk")
        self.assertIn("No card yet", got["block"])
        self.assertEqual(B.nemeses_get("tutorial", "nobody")["block"], "")
        self.assertIn("Grukk", fake_dm("tutorial", session="s1")._npc_block(["Grukk"], {"npc_cards": True}))


    def test_the_reply_to_a_held_hit_ends_with_one_pass_chore(self):
        """Build 2: only a turn whose prompt carried the hold line tells the engine when its reply has ended."""
        dm = fake_dm("campaign")
        added = []
        real_add, real_sleep = B.CHORES.add, B.time.sleep
        B.CHORES.add = lambda mode, kind, args, why="": added.append((mode, kind, args))
        B.time.sleep = lambda s: None
        try:
            dm._luck_pass()
        finally:
            B.CHORES.add, B.time.sleep = real_add, real_sleep
        self.assertEqual(len(added), 1)
        self.assertEqual(added[0][:2], ("campaign", "do"))
        self.assertEqual(added[0][2]["lines"], [NM.PASS_LINE])
        for part in ("bridge_turns.py", "bridge_fight.py"):                 # the DM's turn and the fight desk's
            with open(os.path.join(B.HERE, part), encoding="utf-8") as f:
                self.assertEqual(f.read().count("self.turn_luck = NM.HOLD_MARK in str(prompt or \"\")"), 1, part)


if __name__ == "__main__":
    unittest.main()
