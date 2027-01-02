"""Old facts in the bridge (bridge_old_facts.py; issue #177, brief project-files/briefs/old-facts-check.md): the record lines
on the DM's prompt, the answer held back and written again, what is still wrong cut. No Claude, no Foundry: the DM's answers
are written out here, and the check's readers mark the sentences that hold a word a test names."""
import json
import os
import re
import threading
import types
import unittest

import bridge
import check_malus as CM
import old_facts as F
import old_records as R
import pages as PG
import rule_zero as Z
import table_hand as TH
from test_do_lines import TXT, BridgeBase, FakeProc, RESULT, assistant

ASK = "[As Marten Rook, played by Lee] Where did we leave the mule?"
HIDES = "[As Marten Rook, played by Lee] What is Odo hiding?"
DAY = "It was on 3 Jahrdrung."
GOOD = "You left Bramble with Odo Finch at the pithead."
LOG = "# Log\n## Session log\n### Session 18 (2025-05-24; 1 Jahrdrung 2513 IC to 3 Jahrdrung 2513 IC)\nThe party left their mule Bramble with the watchman Odo Finch at the pithead.\n"
OPEN = {"type": "tool_use", "name": "Grep", "id": "g1", "input": {"pattern": "mule", "path": "sandbox/sessions"}}
LOOK = {"type": "tool_use", "name": "Read", "id": "l1", "input": {"file_path": "sandbox/npcs/odo.md"}}
LIST = {"type": "tool_use", "name": "mcp__foundry-mcp__run", "id": "a1", "input": {"macroId": "x", "args": {"action": "accounts", "op": "list", "closed": True}}}


def answered(tool, text):
    return {"type": "user", "message": {"content": [{"type": "tool_result", "tool_use_id": tool["id"], "content": [{"type": "text", "text": text}]}]}}


class FakeCrew:
    """Every reader marks the sentences that hold one of these words: {words: kind}."""

    def __init__(self, marks=None, why=None):
        self.marks, self.why, self.reads, self.woken, self.idled = marks or {}, why, [], 0, 0

    def read(self, reply, question, asker, party, records, extra=(), mode="campaign", seconds=5.0):
        def ask(prompt, s):
            self.reads[-1]["prompt"] = prompt
            rows = []
            for p in F.pieces(reply):
                kind = next((k for m, k in self.marks.items() if m in p.text), None)
                rows.append(f"{p.n} | L1 | " + (f'slip: {kind} "{next(m for m in self.marks if m in p.text)}"' if kind else "same"))
            return ["\n".join(rows)] * 3, 800, self.why
        self.reads.append({"reply": reply, "question": question, "asker": asker, "extra": extra, "party": party, "seconds": seconds})
        return F.check(reply, question, asker, party, records, extra, ask, seconds)

    def ready(self):
        return True

    def wake(self):
        self.woken += 1

    def idle(self, now=None):
        self.idled += 1


class Base(BridgeBase):
    HELD = ("OLD_FACTS", "OLD_FACTS_LOG", "MODE_RECORDS", "RULE_ZERO", "HAND_CONFIG", "SANDBOX_DIR", "SANDBOX_LOG", "TUTORIAL_RUN_FILE")

    def setUp(self):
        super().setUp()
        self.was = {k: getattr(bridge, k) for k in self.HELD}
        bridge.SANDBOX_DIR = os.path.join(self.tmp, "sandbox")
        bridge.SANDBOX_LOG = os.path.join(bridge.SANDBOX_DIR, "sandbox-log.md")
        bridge.TUTORIAL_RUN_FILE = os.path.join(self.tmp, "tutorial-run.json")
        os.makedirs(bridge.SANDBOX_DIR)
        with open(bridge.SANDBOX_LOG, "w", encoding="utf-8") as f:
            f.write(LOG)
        bridge.MODE_RECORDS, bridge.OLD_FACTS_LOG = {}, os.path.join(self.tmp, "old-facts.log")
        bridge.OLD_FACTS_HOLD.clear()
        bridge.RULE_ZERO = None
        self.switch("on")
        bridge.HAND = TH.Hand(os.path.join(self.tmp, "hand-config.json"), usage_log=bridge.USAGE_LOG)
        bridge.HAND_STATE["tutorial"]["users"] = [{"id": "uL", "name": "Lee", "pc": "Marten Rook", "active": True}, {"id": "uK", "name": "Kim", "pc": "Ysolde", "active": True}]
        self.crew = bridge.OLD_FACTS = FakeCrew({"3 Jahrdrung": "adds"})
        self.dm._after_reply = lambda: None
        self.prompts, self.answers = [], []
        self.dm._start = lambda: setattr(self.dm, "proc", types.SimpleNamespace(poll=lambda: None))
        self.dm._prompt_to = self.prompt_to

    def tearDown(self):
        for k, v in self.was.items():
            setattr(bridge, k, v)
        bridge.OLD_FACTS_HOLD.clear()
        super().tearDown()

    def switch(self, to):
        with open(os.path.join(self.tmp, "hand-config.json"), "w") as f:
            json.dump({"on": True, "old_facts": {"tutorial": to, "campaign": "off"}}, f)

    def prompt_to(self, proc, prompt):
        """The DM: each prompt gets the next answer, a text or a list of stream events."""
        self.prompts.append(prompt)
        said = self.answers.pop(0)
        events = said if isinstance(said, list) else [assistant(TXT(said))]
        self.dm.turn_done.clear()
        done = [] if events[-1].get("type") == "result" else [dict(RESULT)]
        threading.Thread(target=self.dm._reader, args=(FakeProc(events + done),), daemon=True).start()

    def say(self, text, *answers, kind="player", whisper=None):
        self.answers = list(answers)
        self.dm._work((kind, text, whisper) if whisper else (kind, text))

    def shown(self):
        return [e["text"] for e in self.dm.state["history"] if e["role"] == "dm"]

    def whispers(self):
        with open(bridge.WHISPER_FILE, encoding="utf-8") as f:
            sent = json.load(f)
        return [w["text"] for w in (sent if isinstance(sent, list) else sent["whispers"])]

    def log(self):
        return Z.records(bridge.OLD_FACTS_LOG)


class TheSearch(Base):
    def test_a_question_about_the_past_brings_its_lines(self):
        self.say(ASK, GOOD)
        self.assertIn("- sandbox\\sandbox-log.md, Session 18", self.prompts[0])
        self.assertIn("The party left their mule Bramble with the watchman Odo Finch", self.prompts[0])
        self.assertLess(self.prompts[0].index("[Old records"), self.prompts[0].index("[As Marten"))
        self.assertEqual(self.crew.woken, 1)

    def test_no_other_line_does(self):
        self.say("[As Marten Rook, played by Lee] I feed the mule.", "It eats.")
        self.assertNotIn("[Old records", self.prompts[0])
        self.assertEqual((self.crew.reads, self.crew.woken, self.log()), ([], 0, []))

    def test_switched_off_or_to_the_lines_alone(self):
        self.switch("search")
        self.say(ASK, f"{GOOD} {DAY}")
        self.assertIn("[Old records", self.prompts[0])
        self.switch("off")
        self.say(ASK, f"{GOOD} {DAY}")
        self.assertNotIn("[Old records", self.prompts[1])
        self.assertEqual((self.crew.reads, len(self.shown())), ([], 2))

    def test_the_guides_steps_ride_along(self):
        self.assertEqual(PG.events_in([R.block(R.find(bridge.mode_records("tutorial"), "Where is the mule Bramble?"))]), ["old_records"])


class TheAnswer(Base):
    def test_one_the_records_bear_goes_out_as_written(self):
        self.say(ASK, GOOD)
        self.assertEqual(self.shown(), [GOOD])
        self.assertEqual((self.crew.reads[0]["question"], self.crew.reads[0]["asker"]), ("Where did we leave the mule?", "Marten"))
        self.assertEqual([p["name"] for p in self.crew.reads[0]["party"]], ["Marten Rook", "Ysolde"])
        self.assertEqual(self.log()[0]["did"], "read")

    def test_a_slip_is_written_again_before_the_table_sees_it(self):
        self.say(ASK, f"{GOOD} {DAY}\n> Do: DM Helper note x", GOOD)
        self.assertEqual(self.shown(), [GOOD])
        self.assertEqual(len(self.prompts), 2)
        self.assertIn(f'- "{DAY}": no record line gives "3 Jahrdrung"', self.prompts[1])
        self.assertIn("None of it was shown, and nothing in it was run or filed", self.prompts[1])
        self.assertEqual([x["did"] for x in self.log()], ["again", "read"])
        self.assertEqual(self.crew.reads[1]["question"], "Where did we leave the mule?", "the second try answers the same question")
        self.assertEqual([e["role"] for e in self.dm.state["history"]], ["dm"])
        self.assertEqual(self.dm.do_fails + self.dm.do_facts, [], "its Do line was not run")

    def test_what_is_wrong_a_second_time_is_cut_and_never_asked_a_third(self):
        self.say(ASK, f"{GOOD} {DAY}", f"{GOOD} {DAY}")
        self.assertEqual((self.shown(), len(self.prompts)), ([GOOD], 2))
        self.assertEqual(self.log()[1]["did"], "cut")

    def test_an_answer_that_is_nothing_else_goes_out_the_second_time(self):
        self.say(ASK, DAY, DAY)
        self.assertEqual(self.shown(), [DAY])

    def test_the_next_question_starts_afresh(self):
        self.say(ASK, f"{GOOD} {DAY}", GOOD)
        self.say(ASK, f"{GOOD} {DAY}", GOOD)
        self.assertEqual([x["did"] for x in self.log()], ["again", "read"] * 2)
        self.assertFalse(self.dm.of_again)

    def test_its_first_words_wait_for_the_rest(self):
        self.say(ASK, [assistant(TXT("Bramble stands by a fence."), OPEN), answered(OPEN, "x"), assistant(TXT(f"{GOOD} {DAY}"))], GOOD)
        self.assertEqual(self.shown(), [GOOD])
        self.assertIn("None of it was shown", self.prompts[1])

    def test_a_search_makes_an_answer_one_about_the_past(self):
        self.say("[As Marten Rook, played by Lee] What is Odo hiding?", [assistant(TXT("The rain falls on the yard."), OPEN), answered(OPEN, "x"), assistant(TXT(DAY))], GOOD)
        self.assertEqual(self.shown(), [GOOD])

    def test_what_went_out_before_the_search_stays_and_the_rest_is_written_again(self):
        self.say(HIDES, [assistant(TXT("The rain falls on the yard."), LOOK), answered(LOOK, "x"), assistant(OPEN), answered(OPEN, "x"), assistant(TXT(DAY))], GOOD)
        self.assertEqual(self.shown(), ["The rain falls on the yard.", GOOD])
        self.assertIn('Its start ("The rain falls on the yard.") is out already', self.prompts[1])
        self.assertIn("Write only the rest again", self.prompts[1])

    def test_a_whisper_that_is_out_already_is_never_asked_for_again(self):
        early = "[whisper Ysolde]\nYou notice the lock is scratched.\n[/whisper]"
        self.say(HIDES, [assistant(TXT(early), LOOK), answered(LOOK, "x"), assistant(OPEN), answered(OPEN, "x"), assistant(TXT(f"{GOOD} {DAY}"))], GOOD)
        self.assertIn("never send those again", self.prompts[1])
        self.assertNotIn("None of it was shown", self.prompts[1])
        self.assertEqual((self.whispers(), self.shown()), (["You notice the lock is scratched."], [GOOD]))

    def test_nothing_goes_out_unread_between_two_searches_nor_on_the_second_try(self):
        more = dict(OPEN, id="g2")
        self.say(HIDES, [assistant(OPEN), answered(OPEN, "x"), assistant(TXT(f"{GOOD} {DAY}"), more), answered(more, "y"), assistant(TXT("What do you do next?"))],
                 [assistant(TXT(f"{GOOD} {DAY}"), dict(LOOK, id="l2")), answered(dict(LOOK, id="l2"), "y"), assistant(TXT("The rain falls on the yard."))])
        self.assertEqual(self.shown(), [f"{GOOD}\n\nThe rain falls on the yard."])

    def test_code_asks_and_no_player_does(self):
        self.say("[Ready check, from the DM Helper: everyone is ready. Begin.]", [assistant(OPEN), answered(OPEN, "x"), assistant(TXT(f"{GOOD} {DAY}"))], kind="raw")
        self.assertEqual((self.shown(), self.crew.reads), ([f"{GOOD} {DAY}"], []))

    def test_a_question_about_the_scene_under_way_is_play(self):
        self.say("[As Marten Rook, played by Lee] I listen.", "A noise comes from the mule.")
        self.say("[As Marten Rook, played by Lee] What was that noise?", f"Only the mule. {DAY}")
        self.assertEqual((len(self.shown()), self.crew.reads), (2, []))

    def test_a_follow_up_to_an_old_question_is_one_too(self):
        self.say(ASK, GOOD)
        self.say("[As Marten Rook, played by Lee] Who was with us?", "Odo Finch was.")
        self.assertEqual(len(self.crew.reads), 2)

    def test_an_answer_the_rule_zero_check_has_written_again_is_read(self):
        cut, real = [], self.dm._rule_zero

        def rule_zero(text, what, whisper=None):
            if cut:
                return text
            cut.append(text)
            self.dm.turn_cuts.append({"cuts": [{"kind": "acts", "before": text, "after": "", "words": ""}], "whisper": None, "empty": True})
            return ""
        self.dm._rule_zero = rule_zero
        self.say(ASK, GOOD, f"{GOOD} {DAY}")
        self.dm._rule_zero = real
        self.assertEqual((self.shown(), [x["did"] for x in self.log()]), ([GOOD], ["read", "cut"]))

    def test_a_second_try_that_brings_nothing_leaves_the_first_answer(self):
        self.dm.kill = lambda *a, **k: None
        for again in ("> (quiet)", [dict(RESULT, is_error=True, result="usage limit reached")]):
            self.dm.state["history"], self.dm.turn_outcome = [], None
            self.say(ASK, f"{GOOD} {DAY}", again)
            self.assertEqual(self.shown(), [GOOD], again)
            self.assertFalse(self.dm.of_again or self.dm.of_passed or self.dm.snapshot()["busy"])

    def test_nor_does_a_new_session_bring_it_back(self):
        real = self.dm._one

        def one(item, held=None):
            real(item, held)
            if self.dm.of_again:
                self.dm.state = {**self.dm.state, "history": []}
        self.dm._one = one
        self.say(ASK, f"{GOOD} {DAY}", "> (quiet)")
        self.assertEqual(self.shown(), [])

    def test_a_whispers_answer_stays_a_whisper(self):
        text = bridge.WHISPER_PROMPT.format(who="Lee", pc="Marten Rook", text="Where did we leave the mule?")
        self.say(text, f"[whisper Marten]\n{GOOD} {DAY}\n[/whisper]", f"[whisper Marten]\n{GOOD}\n[/whisper]", kind="raw", whisper="Marten Rook")
        self.assertEqual(self.crew.reads[0]["asker"], "Marten")
        self.assertEqual(self.whispers(), [GOOD])
        self.assertEqual(self.shown(), [])

    def test_what_the_dms_tools_answered_is_a_record_too(self):
        self.say("[As Marten Rook, played by Lee] Did we ever pay the smith?", [assistant(LIST), answered(LIST, "debt: 14 shillings to Brann Oster\\nclosed 2 Pflugzeit: paid in full"), assistant(TXT("You paid Brann Oster in full."))])
        lines = [(x.file, x.text) for x in self.crew.reads[0]["extra"]]
        self.assertIn(("DM Helper: accounts", "closed 2 Pflugzeit: paid in full"), lines)
        self.assertIn("[DM Helper: accounts]", self.crew.reads[0]["prompt"])

    def test_tonights_story_is_one_and_a_gm_note_is_not(self):
        self.dm.add("dm", "Brann Oster waves from the forge.")
        self.dm.add("note", "Brann Oster is a spy.", secret=True)
        self.dm.add("dm", "Brann Oster serves the burgomaster.", private=True)
        self.say("[As Marten Rook, played by Lee] Where did we meet Brann Oster?", "Brann Oster waved from the forge.")
        said = " ".join(x.text for x in self.crew.reads[0]["extra"])
        self.assertIn("waves from the forge", said)
        self.assertNotIn("spy", said)
        self.assertNotIn("burgomaster", said)

    def test_the_lines_on_the_prompt_are_no_second_source(self):
        self.say(ASK, GOOD)
        self.assertFalse([x for x in self.crew.reads[0]["extra"] if "Bramble" in x.text])

    def test_a_late_read_lets_it_out(self):
        self.crew.why = "slower than 5 s"
        self.say(ASK, f"{GOOD} {DAY}")
        self.assertEqual((self.shown(), self.log()[0]["did"]), ([f"{GOOD} {DAY}"], "not read"))

    def test_an_error_lets_it_out(self):
        self.crew.read = lambda *a, **k: 1 / 0
        self.say(ASK, f"{GOOD} {DAY}")
        self.assertEqual(self.shown(), [f"{GOOD} {DAY}"])

    def test_a_turn_that_ended_meanwhile_shows_nothing(self):
        real = self.crew.read

        def read(*a, **k):
            self.dm.turn_seq += 1
            self.dm.turn_done.set()
            return real(*a, **k)
        self.crew.read = read
        self.say(ASK, GOOD)
        self.assertEqual(self.shown(), [])

    def test_the_table_sees_the_dm_at_work_between_the_two(self):
        busy = []
        real = self.dm._compose
        self.dm._compose = lambda *a, **k: (busy.append(self.dm.snapshot()["busy"]), real(*a, **k))[1]
        self.say(ASK, f"{GOOD} {DAY}", GOOD)
        self.assertEqual(busy[1], True)
        self.assertFalse(self.dm.snapshot()["busy"])


class ThePcTest(Base):
    def test_the_switch_and_the_planted_sentence(self):
        self.switch("off")
        self.assertTrue(bridge.old_facts_hold({"mode": "tutorial", "set": "on", "seconds": 60, "plant": DAY})["ok"])
        self.say(ASK, GOOD, GOOD)
        self.assertEqual(self.shown(), [GOOD])
        self.assertIn(DAY, self.prompts[1])
        self.assertTrue(self.log()[0]["planted"])
        self.say(ASK, GOOD)
        self.assertEqual(len(self.log()), 3, "planted once")
        bridge.old_facts_hold({"mode": "tutorial", "set": "on", "seconds": 0})
        self.assertIsNone(bridge.old_facts_held("tutorial"))

    def test_a_planted_sentence_nobody_finds_is_never_shown(self):
        bridge.old_facts_hold({"mode": "tutorial", "set": "on", "seconds": 60, "plant": "The mule is blue and green."})
        self.say(ASK, GOOD)
        self.assertEqual(self.shown(), [GOOD])

    def test_never_planted_in_the_campaign(self):
        self.assertFalse(bridge.old_facts_hold({"mode": "campaign", "set": "on", "seconds": 60, "plant": DAY})["ok"])

    def test_the_status_and_check_malus_say_no_word_of_it(self):
        self.say(ASK, f"{GOOD} {DAY}", GOOD)
        st = bridge.old_facts_status()
        self.assertEqual(st["tonight"]["again"], 1)
        row = CM.check_old_facts({"bridge_url": "http://x"}, {"health": {}}, get=lambda url: st)
        self.assertEqual(row["state"], "ok")
        self.assertIn("1 written again", row["text"] if "text" in row else str(row))
        for said in (json.dumps(st), str(row)):
            self.assertIsNone(re.search("Bramble|Jahrdrung|mule", said))


if __name__ == "__main__":
    unittest.main()
