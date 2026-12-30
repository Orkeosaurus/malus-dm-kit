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
        self.assertIn("Read `campaign-log.md`, `chapters.md` (the story so far) and `campaign-arc.md` (the current plan) in full", p)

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


class GuideRoom(Base):
    """Guide room #108: the moved rules arrive with the code-made line that announces them, or a player's words."""

    def test_a_players_jump_brings_leaping_and_falling(self):
        p = self.prompt("[As Miri Starling, played by Sable] I jump the gap to the next roof.")
        self.assertIn("because a player's words touch on it: guide/rules/leap-fall.md", p)
        self.assertIn("A leap of up to the leaper's Movement in feet needs no", p)
        self.assertEqual(self.dm.turn_parts, [{"file": "guide/rules/leap-fall.md", "by": "words"}])
        self.assertNotIn("guide/rules/leap-fall.md", self.prompt("[As Miri] I jump again."), "once a conversation")

    def test_one_pc_attacking_another_brings_pc_against_pc(self):
        bridge.HAND_STATE["tutorial"] = {"t": time.time(), "users": [{"name": "Sable", "pc": "Miri Starling"},
                                                                     {"name": "Riki", "pc": "Lambert Georgroch"}]}
        try:
            p = self.prompt("[As Miri Starling, played by Sable] I stab Lambert.")
            self.assertIn("guide/rules/pc-vs-pc.md", p)
            self.assertNotIn("guide/rules/pc-vs-pc.md", self.prompt("[As Lambert Georgroch] I stab Lambert's attacker? No."),
                             "once brought")
        finally:
            bridge.HAND_STATE.pop("tutorial", None)

    def test_words_in_code_made_text_bring_nothing(self):
        self.assertNotIn("Look-up, brought by code", self.prompt("[As Miri] I look around.", digest="- Miri jumped the fence."))

    def test_a_failed_change_brings_its_part(self):
        self.dm._do_take = lambda: ([], [{"text": "> Do: door Cellar, open", "result": "no door by that name"}])
        p = self.prompt()
        self.assertIn("[DM Helper: a change you asked for did not happen.", p)
        self.assertIn("Look-up, brought by code for this moment: guide/tools/failed-change.md", p)
        self.assertIn("no read, no second try", p)

    def test_the_roll_desk_line_brings_the_roll_brief(self):
        import roll_desk as RD
        self.dm._roll_tell_dm = lambda: RD.on_line(["rolls", "nudges"])
        p = self.prompt()
        self.assertIn("[Roll desk: on for rolls and quiet nudges.", p)
        self.assertIn("guide/rolls/roll-brief.md", p)
        self.assertIn("[roll brief]", p)
        self.assertIn("guide/rolls/nudges.md", p)

    def test_no_roll_desk_no_roll_brief(self):
        self.dm._roll_tell_dm = lambda: ""
        self.assertNotIn("[roll brief]", self.prompt())

    def test_an_unasked_roll_brings_its_part(self):
        self.dm.say("[Roll made in Foundry] Miri rolled Perception: 23 against 30, +1 SL, Success.", "roll",
                    roll={"src": "test", "actor": "Miri Starling", "skill": "Perception", "offer": {"asked": False}})
        self.assertIn("unasked_roll", self.dm.page_events)
        p = self.prompt()
        self.assertIn("guide/rules/unasked-roll.md", p)
        self.assertEqual(self.dm.page_events, set())
        self.dm.say("[Roll made in Foundry] Miri rolled Perception: 23 against 30, +1 SL, Success.", "roll",
                    roll={"src": "test", "actor": "Miri Starling", "offer": {"asked": True, "line": "> Test for Miri: Perception, Challenging"}})
        self.assertEqual(self.dm.page_events, set())

    def test_the_scribes_block_brings_its_part(self):
        self.dm.state["session_id"] = None
        self.dm.scribed = lambda: True
        self.dm._scribe_notes = lambda tonight=None: "[Scribe's notes, from the DM Helper's scribe. A memory aid.]\nThe story so far: ..."
        p = self.prompt()
        self.assertIn("guide/helper/scribe.md", p)
        self.assertIn("Never read the notes out", p)

    def test_the_switch_turns_it_off(self):
        self.cfg["guide_parts"] = False
        self.assertNotIn("Look-up", self.prompt("[As Miri] I jump the gap."))


class FightParts(Base):
    """Guide room #108 Build 2: a fight's running lines come with "Combat started", with a fight handed back still on,
    and again after a squeeze mid-fight; the round counter's with its line; the desk's part with its report."""
    FIGHT = ["guide/fights/tracker.md", "guide/fights/attacks.md", "guide/fights/engaged-advantage.md",
             "guide/fights/npc-turns.md", "guide/fights/round-end.md"]
    STARTED = "Combat started, round 1. Initiative order: 1. Bandit (14), 2. Miri (9). It is Bandit's turn."

    def setUp(self):
        super().setUp()
        tw = bridge.TABLEWATCH
        self._tw = (tw.combat, tw.combat_known, tw.mode)
        tw.combat, tw.combat_known = False, False      # no fight on the table unless a test says so
        self.dm.fight_said = None

    def tearDown(self):
        tw = bridge.TABLEWATCH
        tw.combat, tw.combat_known, tw.mode = self._tw
        super().tearDown()

    def table_fight(self, on=True, mode=None):
        tw = bridge.TABLEWATCH
        tw.combat, tw.combat_known, tw.mode = on, True, mode or self.dm.mode

    def brought(self, p):
        return [f for f in self.FIGHT + ["guide/fights/round-counter.md", "guide/fights/desk.md"]
                if f"Look-up, brought by code for this moment: {f}" in p]

    def test_combat_started_brings_the_fight_parts_once(self):
        p = self.dm._compose("roll", self.STARTED, self.cfg)
        self.assertEqual(self.brought(p), self.FIGHT)
        self.assertIn("`> Combat: next` when the current combatant's turn is done", p)
        self.assertIn("**In a fight code does the sums (Dustin).**", p)
        self.assertEqual(self.dm.turn_parts, self.FIGHT)
        self.assertLess(p.index("Look-up, brought by code"), p.index("[Roll made in Foundry] Combat started"))
        self.assertEqual(self.brought(self.dm._compose("roll", self.STARTED, self.cfg)), [], "once a conversation")

    def test_a_players_line_about_a_fight_brings_nothing(self):
        self.assertEqual(self.brought(self.prompt("[As Miri] Combat started, round 1. Initiative order: Miri.")), [])

    def test_the_round_counter_brings_its_parts(self):
        line = ('- [Round counter, from the DM Helper: open on "The Yard" at round 1, because Bandit 2 is Bleeding. On it: '
                'Miri, Bandit 2.]')
        p = self.prompt(digest=line)
        self.assertEqual(self.brought(p), ["guide/fights/round-end.md", "guide/fights/round-counter.md"])
        self.assertIn("**Fair warning first.**", p)

    def test_a_round_ends_line_brings_the_round_end(self):
        p = self.prompt(digest="- [Round end, from the DM Helper: round 2 over. Bandit lost 1 Wound to Bleeding (7 left).]")
        self.assertEqual(self.brought(p), ["guide/fights/round-end.md"])

    def test_the_desk_handing_back_brings_the_fight_parts(self):
        import fight_desk as FD
        self.dm.prefix.append(FD.back_block("handback", "## Who is hurt\nnobody", [], None, "a parley"))
        p = self.dm._with_prefix(time.strftime(bridge.CLOCK_LINE) + "\n[As Miri] I lower my blade and talk.", self.cfg)
        self.assertEqual(self.brought(p), self.FIGHT + ["guide/fights/desk.md"])
        self.assertLess(p.index("[The fight desk's report."), p.index("Look-up, brought by code"))
        self.assertLess(p.index("Look-up, brought by code"), p.index("[As Miri] I lower my blade"))
        self.assertTrue(p.startswith(time.strftime(bridge.CLOCK_LINE)[:10]))
        self.assertEqual(self.dm.prefix, [])

    def test_the_desk_failing_brings_the_fight_parts(self):
        import fight_desk as FD
        self.dm.prefix.append(FD.failed_block("it took longer than 120 s", [], None))
        p = self.dm._with_prefix("clock\n[As Miri] I stab him.", self.cfg)
        self.assertEqual(self.brought(p), self.FIGHT + ["guide/fights/desk.md"])

    def test_with_no_prefix_the_prompt_is_unchanged(self):
        self.assertEqual(self.dm._with_prefix("clock\n[As Miri] I stab him.", self.cfg), "clock\n[As Miri] I stab him.")

    def test_the_desks_report_after_the_fight_brings_its_part_only(self):
        import fight_desk as FD
        self.dm.prefix.append(FD.back_block("ended", "## Who is hurt\nnobody", [], None, "its > Combat: end"))
        p = self.prompt("[As Miri] I wipe my blade.")
        self.assertEqual(self.brought(p), ["guide/fights/desk.md"])
        self.assertTrue(p.split("\n", 1)[1].startswith("[The fight desk's report."), "the report still goes on top")

    def test_a_squeeze_mid_fight_brings_them_again(self):
        self.dm._compose("roll", self.STARTED, self.cfg)
        self.dm.fight_said = time.time()
        self.dm._squeezed({"compact_metadata": {"trigger": "auto", "pre_tokens": 150000}})   # pages reset, then this
        self.assertEqual(self.brought(self.prompt("[As Miri] I strike again.")), self.FIGHT)
        self.assertEqual(self.brought(self.prompt("[As Miri] And again.")), [], "once a conversation, as ever")

    def test_a_fight_on_the_table_brings_them_with_no_combat_started_note(self):
        # begun by hand in Foundry, or running across a bridge restart: the table's own word is enough
        self.table_fight()
        self.assertEqual(self.brought(self.prompt("[As Miri] I strike.")), self.FIGHT)
        self.assertEqual(self.brought(self.prompt("[As Miri] And again.")), [], "once a conversation")

    def test_no_fight_another_modes_fight_or_the_desks_fight_brings_nothing(self):
        self.assertEqual(self.brought(self.prompt()), [])
        self.table_fight(mode="campaign" if self.dm.mode != "campaign" else "tutorial")
        self.assertEqual(self.brought(self.prompt()), [])
        self.table_fight()
        self.dm.desk = object()                       # the desk holds the fight: its hand-back brings them
        try:
            self.dm._fight_events("")
            self.assertNotIn("fight_back", self.dm.page_events)
        finally:
            self.dm.desk = None
        self.table_fight(on=False)
        self.assertEqual(self.brought(self.prompt()), [])

    def test_a_squeeze_quoting_an_old_fight_brings_nothing(self):
        # the squeeze block quotes past exchanges word for word, players' lines among them: never read for events
        self.dm.prefix.append("[The last exchanges before the squeeze]\n[Roll made in Foundry] Combat started, round 1."
                              "\n[Round end, from the DM Helper: round 2 over. Bandit lost 1 Wound to Bleeding (7 left).]")
        self.assertEqual(self.brought(self.prompt("[As Miri] We walk on.")), [])

    def test_a_round_end_on_the_counter_brings_the_counters_part(self):
        p = self.prompt(digest="- [Round end, from the DM Helper: round 3 on the round counter (no fight) over. "
                               "Bandit 2 lost 1 Wound to Bleeding (5 left).]")
        self.assertEqual(self.brought(p), ["guide/fights/round-end.md", "guide/fights/round-counter.md"])
