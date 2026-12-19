"""Spotlight moments in the bridge (issue #100 Build 2; spotlight.py): the block on a night's first prompt, the DM's
mark cut and counted, the reminder on a player's prompt and never in a fight, the tally, the PC test's switches, and
nothing of a kind in a log. No Claude, no Foundry. Run in the panel folder:  python -m unittest test_spotlight_bridge -v
"""
import json
import os
import time

import bridge
import tastes as T
from test_pages_bridge import Base as PagesBase

ANA = {"id": "uA", "name": "Ana", "pc": "Brakk", "owner": False, "active": True}
BEN = {"id": "uB", "name": "Ben", "pc": "Cyra", "owner": False, "active": True}


class Base(PagesBase):
    KEYS = PagesBase.KEYS + ("TASTES", "TASTES_LOG", "HAND_STATE", "SPOT_TEST_TABLE", "SPOT_LIVE", "PRACTICE")

    def setUp(self):
        super().setUp()
        self.cfg_path = os.path.join(self.tmp, "tastes-config.json")
        bridge.TASTES = T.Notes(os.path.join(self.tmp, "players"), config_path=self.cfg_path)
        bridge.TASTES_LOG = os.path.join(self.tmp, "tastes.log")
        bridge.HAND_STATE = {"tutorial": {"t": time.time(), "users": [ANA, BEN]}}
        bridge.SPOT_TEST_TABLE = {}
        bridge.SPOT_LIVE = True
        bridge.PRACTICE = None
        bridge.TASTES.save_quiz("Ana", {"talking": "love"}, "")
        self.dm.state["session_id"] = None            # a new conversation: a night's first prompt

    def sheet(self):
        with open(os.path.join(self.tmp, "players", "spotlight-tutorial.json"), encoding="utf-8") as f:
            return json.load(f)

    def begin(self):
        p = self.prompt()
        self.dm.state["session_id"] = "s1"
        bridge.spot_story("tutorial")
        return p

    def shift(self, minutes):
        return self.dm.tastes_op({"op": "spotlight", "what": "shift", "minutes": minutes})


class Prompt(Base):
    def test_the_first_prompt_carries_the_block_after_the_notes(self):
        p = self.begin()
        self.assertIn("[Spotlight tonight, from the DM Helper.", p)
        self.assertIn("Ana (plays Brakk): a moment of talking to people", p)
        self.assertIn("Ben (plays Cyra): no kind known", p)
        self.assertLess(p.index("[What each player enjoys"), p.index("[Spotlight tonight"))
        self.assertNotIn("[Spotlight", self.prompt(), "once a night")

    def test_a_fresh_conversation_the_same_night_gets_it_again(self):
        self.begin()
        self.dm.state["session_id"] = None
        self.assertIn("[Spotlight tonight", self.prompt())

    def test_off_by_either_switch(self):
        for off in ({"spotlight": False}, {"on": False}):
            with open(self.cfg_path, "w") as f:
                json.dump(off, f)
            self.assertNotIn("[Spotlight", self.prompt())
            self.assertEqual(self.dm._take_table("Hello.\n> Table: spotlight Ana"), "Hello.")
        self.assertFalse(os.path.exists(os.path.join(self.tmp, "players", "spotlight-tutorial.json")))

    def test_nobody_at_the_table_writes_nothing(self):
        bridge.HAND_STATE = {}
        self.assertNotIn("[Spotlight", self.prompt())
        bridge.spot_story("tutorial")
        self.assertFalse(os.path.exists(os.path.join(self.tmp, "players", "spotlight-tutorial.json")))


class MarkAndRemind(Base):
    def test_the_mark_is_cut_and_counted(self):
        self.begin()
        text = self.dm._take_table("A pedlar waves Brakk over.\n\n> Table: spotlight Ana\n\nWhat do you do?")
        self.assertEqual(text, "A pedlar waves Brakk over.\n\nWhat do you do?")
        self.assertTrue(self.sheet()["night"]["players"]["Ana"]["given"])
        self.assertFalse(self.sheet()["night"]["players"]["Ben"]["given"])

    def test_the_fight_desks_mark_is_dropped(self):
        self.begin()
        self.dm.turn_desk = object()
        self.assertEqual(self.dm._take_table("Steel rings.\n> Table: spotlight Ana"), "Steel rings.")
        self.assertFalse(self.sheet()["night"]["players"]["Ana"]["given"])

    def test_a_mark_for_nobody_comes_back_on_the_next_prompt(self):
        self.begin()
        self.dm._take_table("> Table: spotlight Zed")
        p = self.prompt()
        self.assertIn('Your mark named nobody at the table: "Zed"', p)
        self.assertNotIn("named nobody", self.prompt())

    def test_the_reminder_rides_on_a_players_prompt_after_ninety_minutes(self):
        self.begin()
        self.dm._take_table("> Table: spotlight Ben")
        self.assertNotIn("[Spotlight", self.prompt())
        self.assertTrue(self.shift(91)["ok"])
        self.assertNotIn("[Spotlight", self.dm._compose("roll", "Brakk rolled Charm: 20 against 40.", self.cfg), "never on a roll")
        p = self.prompt()
        self.assertIn("Ana (plays Brakk) (talking to people) has not had theirs tonight", p)
        self.assertNotIn("Ben", p.split("[Spotlight")[1].split("]")[0])
        self.assertNotIn("[Spotlight", self.prompt(), "once")
        self.shift(46)
        self.assertIn("has not had theirs tonight", self.prompt())

    def test_never_during_a_fight(self):
        self.begin()
        self.shift(91)
        bridge.TABLE["combat"] = True
        self.dm.facts = lambda: {"fight": True}
        self.assertNotIn("[Spotlight", self.prompt())
        self.dm.facts = lambda: {"fight": False}
        self.assertIn("[Spotlight", self.prompt())

    def test_a_players_lines_are_counted_and_the_quiet_one_is_named(self):
        self.begin()
        self.shift(31)
        for _ in range(8):
            bridge.spot_line("tutorial", "Ana")
        bridge.spot_line("tutorial", "Nobody")
        p = self.prompt()
        self.assertIn("Ben (plays Cyra) (any kind) has had little of the table these last 30 minutes", p)
        self.assertEqual(self.sheet()["night"]["players"]["Ana"]["lines"], 8)

    def test_the_tally_the_dm_asked_for(self):
        self.begin()
        self.dm._take_table("> Table: spotlight Ana")
        self.assertEqual(self.dm._take_table("Good night.\n> Table: spotlight tally"), "Good night.")
        p = self.dm._compose("roll", "Brakk rolled.", self.cfg)
        self.assertIn("[Spotlight tally tonight", p)
        self.assertIn("Had theirs: Ana. Not tonight: Ben, who comes first next time.", p)


class Walls(Base):
    def test_no_kind_in_any_log_or_in_state(self):
        self.cfg["debug_log_prompts"] = False
        self.begin()
        self.dm._take_table("> Table: spotlight Ana, mystery")
        self.shift(91)
        self.prompt()
        logs = ""
        for name in os.listdir(self.tmp):
            if name.endswith(".log"):
                with open(os.path.join(self.tmp, name), encoding="utf-8") as f:
                    logs += f.read()
        self.assertIn("1 spotlight mark(s) taken, 0 named nobody at the table (1 of 2 given tonight)", logs)
        for word in ("talking", "mystery", "any kind", "ana", "ben", "brakk"):
            self.assertNotIn(word, logs.lower())
        self.assertNotIn("talking", json.dumps(bridge.tastes_status()))
        self.assertEqual(bridge.tastes_status()["spotlight"]["tutorial"]["planned"], 2)

    def test_the_switches_are_the_pcs_and_the_sandboxs(self):
        self.assertFalse(self.dm.tastes_op({"op": "spotlight", "what": "shift", "via": "relay"})["ok"])
        self.dm.mode = "campaign"
        self.assertFalse(self.dm.tastes_op({"op": "spotlight", "what": "table", "table": {"X": "Y"}})["ok"])
        self.assertTrue(self.dm.tastes_op({"op": "spotlight", "what": "counts"})["ok"])

    def test_a_made_up_table_stands_in_and_is_cleared(self):
        r = self.dm.tastes_op({"op": "spotlight", "what": "table", "table": {"Test A": "PC A", "Test B": "PC B"}})
        self.assertEqual(r["table"], {"Test A": "PC A", "Test B": "PC B"})
        self.assertIn("Test A (plays PC A)", self.prompt())
        self.assertEqual(self.dm.tastes_op({"op": "spotlight", "what": "sent"})["sent"][-1]["what"], "block")
        self.assertEqual(self.dm.tastes_op({"op": "spotlight", "what": "table", "table": {}})["table"], {"Ana": "Brakk", "Ben": "Cyra"})

    def test_a_practice_nights_sheet_is_kept_apart(self):
        class Night:
            state = "running"
        bridge.PRACTICE = Night()
        bridge.HAND_STATE = {"tutorial": {"t": time.time(), "users": [dict(ANA, name="Bo"), dict(BEN, name="Ansel")]}}   # its table: the stand-ins alone
        self.begin()
        self.assertTrue(os.path.exists(os.path.join(self.tmp, "players", "practice", "spotlight-tutorial.json")))
        self.assertFalse(os.path.exists(os.path.join(self.tmp, "players", "spotlight-tutorial.json")))


if __name__ == "__main__":
    import unittest
    unittest.main()
