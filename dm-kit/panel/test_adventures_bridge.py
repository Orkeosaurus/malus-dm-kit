"""Bridge tests for loaded adventures at the table (issue #55, the table half; adventures.py): the scene notes on
the DM's prompt, GET and POST /adventures. Made-up packs; no Claude, no Foundry.
Run in the panel folder:  python -m unittest test_adventures_bridge -v
"""
import json
import os
import shutil
import tempfile
import time
import unittest

import adventures as AD
import bridge
import watch as W
from test_adventures import make_pack


class Base(unittest.TestCase):
    KEYS = ("LOG", "ALERT_LOG", "PROMPT_LOG", "SCREEN_LOG", "USAGE_LOG", "WHISPER_FILE", "STATE_FILES", "TABLE", "cfg",
            "ADVENTURE_DIR", "ADVENTURE_STATE_FILE", "DMS")

    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.saved = {k: getattr(bridge, k) for k in self.KEYS}
        self.saved_state = dict(bridge.ADVENTURE_STATE)
        self.saved_worker = bridge.DM._worker
        for k in ("LOG", "ALERT_LOG", "PROMPT_LOG", "SCREEN_LOG"):
            setattr(bridge, k, os.path.join(self.tmp, k.lower() + ".log"))
        bridge.USAGE_LOG = os.path.join(self.tmp, "usage.jsonl")
        bridge.WHISPER_FILE = os.path.join(self.tmp, "whispers.json")
        bridge.STATE_FILES = {"campaign": os.path.join(self.tmp, "state.json"), "tutorial": os.path.join(self.tmp, "st.json")}
        bridge.ADVENTURE_DIR = os.path.join(self.tmp, "adventures")
        bridge.ADVENTURE_STATE_FILE = os.path.join(self.tmp, "state-adventures.json")
        make_pack(bridge.ADVENTURE_DIR, "mill", "The Mill", [("gate", "The Old Mill"), ("wheel", "The Old Mill")])
        make_pack(bridge.ADVENTURE_DIR, "bog", "The Bog", [("hut", "Witch Hut")])
        bridge.ADVENTURE_STATE.clear()
        bridge.TABLE = {"seen": time.time(), "paused": False, "scene": "Some Tavern", "mode": "campaign", "combat": False}
        self.cfg = dict(W.DEFAULTS)
        bridge.cfg = lambda: self.cfg
        bridge.DM._worker = lambda dm: None              # no turn is ever sent to Claude
        bridge.DMS = {}
        self.dm = bridge.DM("campaign")
        self.dm.state["session_id"] = "s1"
        bridge.DMS["campaign"] = self.dm

    def tearDown(self):
        for k, v in self.saved.items():
            setattr(bridge, k, v)
        bridge.ADVENTURE_STATE.clear()
        bridge.ADVENTURE_STATE.update(self.saved_state)
        bridge.DM._worker = self.saved_worker
        shutil.rmtree(self.tmp, ignore_errors=True)

    def start(self, slug="mill", **more):
        code, body = bridge.adventures_post({"mode": "campaign", "state": {slug: dict({"state": "started", "part": 1}, **more)}})
        self.assertEqual(code, 200)
        return body

    def prompt(self, text="[As Miri] I look around."):
        return self.dm._compose("player", text, self.cfg)


class Prompt(Base):
    def test_the_table_on_a_prepared_map_puts_its_notes_on_the_next_prompt_once(self):
        self.start()
        bridge.TABLE["scene"] = "The Old Mill"
        p = self.prompt()
        self.assertIn(AD.HEADER, p)
        self.assertIn("scene: gate", p)
        self.assertNotIn(AD.HEADER, self.prompt(), "handed once")
        self.assertFalse(any(AD.HEADER in str(e.get("text")) for e in self.dm.state["history"]), "never the history")

    def test_a_player_line_naming_a_started_place(self):
        self.start()
        self.assertIn("scene: gate", self.prompt("[As Miri] Let's go to the Old Mill."))

    def test_the_dms_reply_naming_a_place(self):
        self.start()
        self.dm._render_beats = lambda clip, beats: None
        self.dm.feed = lambda *a, **k: None
        self.dm._deliver("The road climbs towards the Old Mill.")
        self.assertIn("scene: gate", self.prompt())

    def test_handed_again_after_the_file_changed(self):
        self.start()
        bridge.TABLE["scene"] = "The Old Mill"
        self.prompt()
        path = os.path.join(bridge.ADVENTURE_DIR, "mill", "scenes", "01-gate.md")
        with open(path, "a", encoding="utf-8") as f:
            f.write("\nAdded in play.\n")
        bridge.TABLE["scene"] = "Some Tavern"
        self.prompt()
        bridge.TABLE["scene"] = "The Old Mill"
        self.assertIn("Added in play.", self.prompt())

    def test_never_in_the_sandbox(self):
        self.start()
        sb = bridge.DM("tutorial")
        sb.state["session_id"] = "s2"
        bridge.TABLE.update(scene="The Old Mill", mode="tutorial")
        self.assertNotIn(AD.HEADER, sb._compose("player", "[As Miri] the Old Mill", self.cfg))
        self.assertEqual(sb._adventure_block(["the Old Mill"], self.cfg), "")

    def test_the_table_on_another_modes_map_is_not_the_campaigns(self):
        self.start()
        bridge.TABLE.update(scene="The Old Mill", mode="tutorial")
        self.assertNotIn(AD.HEADER, self.prompt())

    def test_two_packs_only_the_started_one_in_a_new_conversations_list(self):
        self.start()
        self.dm.state["session_id"] = None
        p = self.prompt()
        self.assertIn(AD.LIST_HEADER, p)
        self.assertIn("The Mill", p)
        self.assertNotIn("The Bog", p)

    def test_the_switch(self):
        self.start()
        bridge.TABLE["scene"] = "The Old Mill"
        self.cfg["adventure_notes"] = False
        self.assertNotIn(AD.HEADER, self.prompt())

    def test_a_quiet_turn_carries_them_too(self):
        self.start()
        bridge.TABLE["scene"] = "The Old Mill"
        self.assertIn("scene: gate", self.dm._compose("quiet", "", self.cfg) or "")


class Endpoints(Base):
    def test_get_serves_packs_and_state(self):
        self.start(visited=["gate"])
        out = bridge.adventures_get("campaign")
        self.assertEqual([p["slug"] for p in out["packs"]], ["bog", "mill"])
        self.assertEqual(out["state"]["mill"]["visited"], ["gate"])
        self.assertNotIn("notes", out)

    def test_get_for_the_sandbox_has_no_packs(self):
        self.assertEqual(bridge.adventures_get("tutorial")["packs"], [])

    def test_peek_at_a_scene_uses_nothing_up(self):
        self.start()
        out = bridge.adventures_get("campaign", "The Old Mill")
        self.assertIn("scene: gate", out["notes"])
        bridge.TABLE["scene"] = "The Old Mill"
        self.assertIn("scene: gate", self.prompt())

    def test_post_saves_the_state_for_a_restarted_bridge(self):
        body = self.start()
        self.assertEqual(body["started"], ["mill"])
        with open(bridge.ADVENTURE_STATE_FILE, encoding="utf-8") as f:
            self.assertEqual(json.load(f)["campaign"]["mill"]["state"], "started")
        bridge.ADVENTURE_STATE.clear()
        bridge.adventures_load_state()
        self.assertEqual(AD.started(bridge.ADVENTURE_STATE["campaign"]), ["mill"])

    def test_post_refuses_a_bad_state(self):
        self.assertEqual(bridge.adventures_post({"mode": "campaign", "state": "x"})[0], 400)


if __name__ == "__main__":
    unittest.main()
