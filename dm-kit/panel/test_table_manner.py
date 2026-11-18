"""Tests for the table-manner build (2026-11-18): > Table: lines, the huddle and break, the early beat.
Run in the panel folder:  python -m unittest test_table_manner -v
Imports bridge.py but starts no Claude, no voice and no model."""
import json
import os
import tempfile
import time
import unittest

import bridge as B
import watch as W

_TMP = tempfile.TemporaryDirectory()
_SAVED = {}


def setUpModule():
    for name in ("LOG", "RULES_LOG", "ALERT_LOG", "PROMPT_LOG", "SCREEN_LOG"):
        if hasattr(B, name):
            _SAVED[name] = getattr(B, name)
            setattr(B, name, os.path.join(_TMP.name, os.path.basename(getattr(B, name))))
    _SAVED["WHISPER_FILE"] = B.WHISPER_FILE
    B.WHISPER_FILE = os.path.join(_TMP.name, "whispers.json")      # never the real panel\whispers.json
    _SAVED["STATE_FILES"] = B.STATE_FILES
    B.STATE_FILES = {"campaign": os.path.join(_TMP.name, "state.json"), "tutorial": os.path.join(_TMP.name, "state-t.json")}


def tearDownModule():
    for name, value in _SAVED.items():
        setattr(B, name, value)
    _TMP.cleanup()


class TableLines(unittest.TestCase):
    def test_cut_and_state(self):
        text, st = W.take_table_lines("Otto waits.\n\n> Table: huddle\n\nWhat do you plan?")
        self.assertEqual(st, "huddle")
        self.assertNotIn("Table:", text)
        self.assertIn("Otto waits.", text)
        self.assertIn("What do you plan?", text)

    def test_variants_and_last_wins(self):
        self.assertEqual(W.take_table_lines("> **Table:** Break\nx")[1], "break")
        self.assertEqual(W.take_table_lines("> Table: huddle\n> Table: play")[1], "play")
        self.assertEqual(W.take_table_lines("The table: huddle up!")[1], None)
        self.assertEqual(W.take_table_lines("> Test: Perception, Hard")[1], None)

    def test_open_whisper(self):
        self.assertTrue(W.open_whisper("Rain.\n[whisper Miri]\nYou see"))
        self.assertFalse(W.open_whisper("Rain.\n[whisper Miri]\nYou see[/whisper]\nMore"))
        self.assertFalse(W.open_whisper("plain"))


class Scheduler(unittest.TestCase):
    def setUp(self):
        self.c = dict(W.DEFAULTS)
        self.s = W.AlertScheduler()
        self.s.activity(0)

    def test_no_quiet_in_huddle_or_break(self):
        now = 10 * 60
        self.assertEqual(self.s.decide(now, self.c, True, True, False, True), "quiet")
        for st in ("huddle", "break"):
            self.assertIsNone(self.s.decide(now, self.c, True, True, False, True, table_state=st))

    def test_alerts_still_fire_in_huddle(self):
        self.s.add(["Miri dropped to 0 Wounds"], 100)
        self.assertEqual(self.s.decide(200, self.c, True, True, False, True, table_state="huddle"), "alert")


class FakeProc:
    def __init__(self, events):
        self.stdout = [json.dumps(e) + "\n" for e in events]

    def wait(self):
        return 0


def assistant(*content):
    return {"type": "assistant", "message": {"content": list(content)}}


TXT = lambda t: {"type": "text", "text": t}
TOOL = lambda n="mcp__foundry-mcp__execute-macro": {"type": "tool_use", "name": n}
RESULT = {"type": "result", "result": "the last text", "is_error": False}


class DMTests(unittest.TestCase):
    def setUp(self):
        for f in B.STATE_FILES.values():
            if os.path.exists(f):
                os.remove(f)
        self.cfg = dict(W.DEFAULTS)
        self._cfg, B.cfg = B.cfg, (lambda: self.cfg)
        self._worker, B.DM._worker = B.DM._worker, (lambda dm: None)   # no turn is ever sent to Claude
        self.dm = B.DM("campaign")
        self.played = []
        self.dm._render_beats = lambda clip, beats: None
        self.dm.play_beat = lambda i, b: self.played.append(("beat", i, b))
        self.dm.play_whole = lambda i: self.played.append(("whole", i))
        self.dm.feed = lambda *a, **k: None

    def tearDown(self):
        B.cfg = self._cfg
        B.DM._worker = self._worker

    def run_turn(self, kind, events):
        self.dm.turn_kind, self.dm.turn_text, self.dm.delivered, self.dm.early_sent = kind, [], 0, False
        self.dm._reader(FakeProc(events))
        return [e for e in self.dm.state["history"] if e["role"] == "dm"]

    def test_early_beat_then_rest(self):
        dms = self.run_turn("player", [assistant(TXT("Steel rings. Gundrik, what do you do?"), TOOL()),
                                        assistant(TXT("> Combat: started")), RESULT])
        self.assertEqual([e["text"] for e in dms], ["Steel rings. Gundrik, what do you do?", "> Combat: started"])
        self.assertTrue(dms[1].get("follows"))
        self.assertNotIn("follows", dms[0])
        self.assertEqual(self.played, [("beat", 0, 0)])        # the rest waits for the dialogue box
        self.assertEqual(self.dm.turn_outcome, "spoke")

    def test_early_beat_only_once_and_nothing_left(self):
        dms = self.run_turn("player", [assistant(TXT("A beat."), TOOL()), assistant(TXT("Second."), TOOL()), RESULT])
        self.assertEqual([e["text"] for e in dms], ["A beat.", "Second."])
        dms = self.run_turn("player", [assistant(TXT("Only this."), TOOL()), assistant(TOOL()), RESULT])
        self.assertEqual([e["text"] for e in dms][-1], "Only this.")   # no duplicate from the result field
        self.assertEqual(len(dms), 3)

    def test_no_early_beat_in_open_whisper_or_alert_or_off(self):
        dms = self.run_turn("player", [assistant(TXT("Rain.\n[whisper Miri]\nYou see a pin"), TOOL()),
                                        assistant(TXT("[/whisper]\nWhat now?")), RESULT])
        self.assertEqual(len(dms), 1)
        self.assertFalse(dms[0].get("follows"))
        self.dm.state["history"].clear()
        dms = self.run_turn("alert", [assistant(TXT("The door bangs."), TOOL()), assistant(TXT("More.")), RESULT])
        self.assertEqual([e["text"] for e in dms], ["The door bangs.\n\nMore."])
        self.dm.state["history"].clear()
        self.cfg["early_beat"] = False
        dms = self.run_turn("player", [assistant(TXT("One."), TOOL()), assistant(TXT("Two.")), RESULT])
        self.assertEqual(len(dms), 1)
        self.cfg["early_beat"] = True
        self.dm.story_box = False
        self.dm.state["history"].clear()
        dms = self.run_turn("player", [assistant(TXT("One."), TOOL()), assistant(TXT("Two.")), RESULT])
        self.assertEqual(len(dms), 1)

    def test_machine_lines_stay_in_order(self):
        dms = self.run_turn("player", [assistant(TXT("Make a test.\n> Test: Perception, Hard"), TOOL()),
                                        assistant(TXT("> Test for Miri: Cool, Challenging")), RESULT])
        self.assertIn("> Test: Perception", dms[0]["text"])
        self.assertIn("> Test for Miri", dms[1]["text"])

    def test_table_line_sets_state_and_is_hidden(self):
        dms = self.run_turn("player", [assistant(TXT("Talk it over.\n> Table: huddle")), RESULT])
        self.assertEqual(dms[-1]["text"], "Talk it over.")
        self.assertEqual(self.dm.state["table_state"], "huddle")
        self.assertEqual(self.dm.snapshot()["table"]["state"], "huddle")

    def test_huddle_holds_chat_and_panel_message_resumes(self):
        self.dm.set_table("huddle", "test")
        self.dm.say("I think we should go left", kind="chat", chat="I think we should go left?", author="Sable")
        self.assertTrue(self.dm.inbox.empty())              # a question, but not for the DM in a huddle
        self.assertTrue(any(e.get("kind") == "chat" for e in self.dm.events))
        self.dm.say("We go to the mill.", kind="player")
        kind, text = self.dm.inbox.get_nowait()
        self.assertEqual(kind, "player")
        self.assertTrue(text.startswith("[The table is back from the huddle.]\nWe go to the mill."))
        self.assertEqual(self.dm.state["table_state"], "play")
        self.assertEqual(self.dm.state["history"][-1]["text"], "We go to the mill.")   # the log stays clean

    def test_break_chat_naming_dm_goes(self):
        self.dm.set_table("break", "test")
        self.dm.say("dm we're back", kind="chat", chat="dm we're back", author="Riki")
        kind, text = self.dm.inbox.get_nowait()
        self.assertTrue(text.startswith("[The table is back from the break.]"))
        self.dm.say("hello", kind="player")
        self.assertEqual(self.dm.inbox.get_nowait()[1], "hello")   # already back: no prefix

    def test_quiet_reply_still_quiet(self):
        dms = self.run_turn("quiet", [assistant(TXT("> (quiet)")), RESULT])
        self.assertEqual(dms, [])
        self.assertEqual(self.dm.turn_outcome, "quiet")


if __name__ == "__main__":
    unittest.main()
