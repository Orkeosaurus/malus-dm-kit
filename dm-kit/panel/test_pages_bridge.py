"""Bridge tests for the guide's look-ups (pages.py, #89, Build 1): a part on the DM's prompt at its moment, once a
conversation; never from a player's words; off by the switch; parts_brought and parts_read on the usage line.
No Claude, no Foundry. Run in the panel folder:  python -m unittest test_pages_bridge -v
"""
import json
import os
import shutil
import tempfile
import time
import unittest

import bridge
import pages as P
import usage as U
import watch as W

LOW = "- Miri's torch began to gutter at 21:40: 10 min left now; the flame flickers low on the map. Say it in the story."
PAY = "- Wages: payday tomorrow. Hans (h1) will be owed 1 GC 4 SS."


class Base(unittest.TestCase):
    KEYS = ("LOG", "ALERT_LOG", "PROMPT_LOG", "SCREEN_LOG", "USAGE_LOG", "WHISPER_FILE", "STATE_FILES", "TABLE", "cfg", "DMS")

    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.saved = {k: getattr(bridge, k) for k in self.KEYS}
        self.saved_worker = bridge.DM._worker
        for k in ("LOG", "ALERT_LOG", "PROMPT_LOG", "SCREEN_LOG"):
            setattr(bridge, k, os.path.join(self.tmp, k.lower() + ".log"))
        bridge.USAGE_LOG = os.path.join(self.tmp, "usage.jsonl")
        bridge.WHISPER_FILE = os.path.join(self.tmp, "whispers.json")
        bridge.STATE_FILES = {"campaign": os.path.join(self.tmp, "state.json"), "tutorial": os.path.join(self.tmp, "st.json")}
        bridge.TABLE = {"seen": time.time(), "paused": False, "scene": "Some Tavern", "mode": "tutorial", "combat": False}
        self.cfg = dict(W.DEFAULTS)
        bridge.cfg = lambda: self.cfg
        bridge.DM._worker = lambda dm: None              # no turn is ever sent to Claude
        bridge.DMS = {}
        self.dm = bridge.DM("tutorial")
        self.dm.state["session_id"] = "s1"
        self.dm.state["last_turn_end"] = time.time() - 60
        self.dm._fetch_state = lambda why: ""            # the table's state is not asked of Foundry here
        self.digest = ""
        self.dm._context = lambda c, alerts=True: ([], self.digest)
        bridge.DMS["tutorial"] = self.dm

    def tearDown(self):
        for k, v in self.saved.items():
            setattr(bridge, k, v)
        bridge.DM._worker = self.saved_worker
        shutil.rmtree(self.tmp, ignore_errors=True)

    def prompt(self, text="[As Miri] I look around.", digest=""):
        self.digest = (W.HEADER + "\n" + digest) if digest else ""
        return self.dm._compose("player", text, self.cfg)


class Prompt(Base):
    def test_a_light_low_line_brings_its_part_once(self):
        p = self.prompt(digest=LOW)
        self.assertIn("Look-up, brought by code for this moment: guide/lights/low.md", p)
        self.assertIn("Low and out go in the story", p)
        self.assertNotIn("guide/lights/out.md", p)
        self.assertEqual(self.dm.turn_parts, ["guide/lights/low.md"])
        self.assertNotIn("guide/lights/low.md", self.prompt(digest=LOW), "once a conversation")

    def test_payday_brings_the_payday_part(self):
        p = self.prompt(digest=PAY)
        self.assertIn("guide/hirelings/payday.md", p)
        self.assertIn("Payday is every Bezahltag", p)

    def test_a_players_words_bring_nothing(self):
        p = self.prompt("[As Miri] My torch began to gutter at 21:40: 10 min left now; the flame flickers low on the map.")
        self.assertNotIn("Look-up, brought by code", p)

    def test_a_sessions_first_prompt_brings_the_session_start(self):
        self.dm.state["session_id"] = None
        p = self.prompt()
        self.assertIn("guide/session/start.md", p)
        self.assertIn("Read `campaign-log.md` and `campaign-arc.md` in full", p)

    def test_after_a_long_gap_too(self):
        self.dm.state["last_turn_end"] = time.time() - 24 * 3600
        self.assertIn("guide/session/start.md", self.prompt())

    def test_the_switch_turns_it_off(self):
        self.cfg["guide_parts"] = False
        self.assertNotIn("Look-up, brought by code", self.prompt(digest=LOW))

    def test_a_squeeze_or_a_fresh_start_brings_it_again(self):
        self.prompt(digest=LOW)
        self.dm.pages.reset()
        self.assertIn("guide/lights/low.md", self.prompt(digest=LOW))

    def test_never_the_history(self):
        self.prompt(digest=LOW)
        self.assertFalse(any("Look-up, brought" in str(e.get("text")) for e in self.dm.state["history"]))


class ToolAnswers(Base):
    """Build 2: GET /part hands the part for the DM's own macro call, seen in its stream."""
    def stream(self, *blocks):
        evs = [{"type": "assistant", "message": {"id": "m1", "content": list(blocks)}}]
        proc = type("P", (), {"stdout": [json.dumps(e) + "\n" for e in evs], "wait": lambda self: 0})()
        self.dm.proc = proc
        self.dm.turn_proc = proc
        self.dm._reader(proc)

    def call(self, macro, action, i="t1"):
        return {"type": "tool_use", "id": i, "name": "mcp__foundry-mcp__execute-macro",
                "input": {"macroId": macro, "args": {"action": action}}}

    def test_the_dms_hire_call_gets_the_hiring_part(self):
        self.stream(self.call("DM Helper", "hire"))
        got = bridge.part_get({"mode": ["tutorial"], "macro": ["DM Helper"], "action": ["hire"]})
        self.assertEqual(got["files"], ["guide/hirelings/hiring.md"])
        self.assertIn("with this answer to your DM Helper/hire call", got["text"])
        self.assertEqual(self.dm.turn_parts, ["guide/hirelings/hiring.md"])
        self.assertEqual(bridge.part_get({"mode": ["tutorial"], "macro": ["DM Helper"], "action": ["hire"]})["files"], [])

    def test_a_call_not_in_the_stream_gets_nothing(self):
        self.assertEqual(bridge.part_get({"mode": ["tutorial"], "macro": ["DM Helper"], "action": ["hire"]}),
                         {"text": "", "files": []})

    def test_the_other_mode_gets_nothing(self):
        self.stream(self.call("DM Helper", "hire"))
        bridge.DMS["campaign"] = bridge.DM("campaign")
        self.assertEqual(bridge.part_get({"mode": ["campaign"], "macro": ["DM Helper"], "action": ["hire"]})["files"], [])

    def test_the_switch_turns_it_off(self):
        self.cfg["guide_parts"] = False
        self.stream(self.call("DM Helper", "hire"))
        self.assertEqual(bridge.part_get({"mode": ["tutorial"], "macro": ["DM Helper"], "action": ["hire"]})["files"], [])

    def test_a_read_of_the_part_counts(self):
        self.stream({"type": "tool_use", "id": "r1", "name": "Read",
                     "input": {"file_path": "J:\\Malus DM\\guide\\hirelings\\hiring.md"}}, self.call("DM Helper", "hire", "t2"))
        self.assertEqual(bridge.part_get({"mode": ["tutorial"], "macro": ["DM Helper"], "action": ["hire"]})["files"], [])


class PartTest(Base):
    def test_a_stand_in_call_then_forget(self):
        self.assertFalse(bridge.part_test({"mode": "campaign", "macro": "DM Helper", "action": "hire"})["ok"])
        self.assertEqual(bridge.part_test({"mode": "tutorial", "macro": "DM Helper", "action": "hire"})["key"], "DM Helper/hire")
        got = bridge.part_get({"mode": ["tutorial"], "macro": ["DM Helper"], "action": ["hire"]})
        self.assertEqual(got["files"], ["guide/hirelings/hiring.md"])
        self.assertEqual(self.dm.turn_parts, [], "a stand-in's part is on no turn's usage line")
        bridge.part_test({"mode": "tutorial", "forget": got["files"]})
        bridge.part_test({"mode": "tutorial", "macro": "DM Helper", "action": "hire"})
        self.assertEqual(bridge.part_get({"mode": ["tutorial"], "macro": ["DM Helper"], "action": ["hire"]})["files"], got["files"])


class UsageLine(Base):
    def test_parts_brought_and_read_on_the_dms_usage_line(self):
        self.prompt(digest=LOW)
        self.dm.turn_kind = "player"
        self.dm.meter = U.TurnMeter()
        self.dm.meter.feed({"type": "assistant", "message": {"id": "m1", "content": [
            {"type": "tool_use", "id": "t1", "name": "Read",
             "input": {"file_path": "J:\\warhammer fantasy roleplay\\Malus DM\\guide\\hirelings\\hiring.md"}}],
            "usage": {"input_tokens": 1, "cache_read_input_tokens": 100, "cache_creation_input_tokens": 0, "output_tokens": 1}}})
        self.dm._metered({"type": "result", "usage": {}})
        with open(bridge.USAGE_LOG, encoding="utf-8") as f:
            rec = json.loads(f.readlines()[-1])
        self.assertEqual(rec["parts_brought"], ["guide/lights/low.md"])
        self.assertEqual(rec["parts_read"], ["guide/hirelings/hiring.md"])
        self.assertEqual(self.dm.turn_parts, [])


if __name__ == "__main__":
    unittest.main()
