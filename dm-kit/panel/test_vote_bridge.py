"""Tests for the MAGI vote's place in the bridge (bridge_vote.py; brief project-files/briefs/magi-vote.md, issue #113). No
Claude, no Foundry: a fake answers for both minds by the words of the option it is to pick.
Run from the panel folder: python -m unittest test_vote_bridge -v"""
import json, os, re, threading, time, types, unittest

import bridge
import magi as MG
import magi_vote as V
import rules_clerk as R
import table_hand as TH
from test_do_lines import BridgeBase
from test_rule_zero_bridge import FakeCrew

USERS = [{"id": "uL", "name": "Lee", "pc": "Marten Rook", "active": True, "species": "Dwarf", "career": "Carter"},
         {"id": "uK", "name": "Kim", "pc": "Ysolde", "active": False, "species": "High Elf", "career": "Witch Hunter"},
         {"id": "g", "name": "Gamemaster", "pc": None, "active": True, "gm": True}]
ROPE = {"kind": "ruling", "question": "Does the wet rope hold the carter and the crate together?",
        "options": ["It holds, but slips a yard", "It snaps halfway"], "pick": 2,
        "why": "a snapped rope makes the better scene", "facts": "Old hemp, soaked.",
        "rule": "How much weight does a rope carry?", "pages": ["core 166"]}
PLOT = {"kind": "plot", "question": "Does the cult kill the magistrate tonight?", "options": ["He dies", "He lives, ruined"],
        "pick": 1, "why": "their one friend, gone", "secret": "His sister leads the cult."}
FOE = {"by": "code", "foe": "Bandit 2", "pc": "Ysolde", "standing": ["Marten Rook"], "facts": "Bandit 2: Wounds 9/12."}
HOLDS, SNAPS = "It holds", "It snaps"
RULES = "# Table rules\n\n## Optional rules\n- ON: Deathblow. A free attack.\n"
LOG = ("# Log\n\n## Table agreement\n- Lines (never in the game): harm to children\n- Veils: torture\n\n"
       "## Rulings and improvised facts\n(what goes here)\n")
SANDBOX = "# Sandbox log\n\n## Notes\n- 2026-01-02 21:00: Ruling: A bribe buys one night from the watch, no more.\n- 2026-01-02 21:05: The inn burned.\n"


class FakeClerk:
    def __init__(self, says):
        self.says, self.asked, self.lines = says, [], []
        self.gate = threading.Event()
        self.gate.set()
        self.work = MG.Work("balthasar", MG.BALTHASAR)
        self.log = self.lines.append

    def run(self, prompt):
        self.asked.append(prompt)
        self.gate.wait(5)
        return self.says


class Base(BridgeBase):
    SWAPPED = ("MAGI_CONFIG", "VOTE_LOG", "CAMPAIGN_LOG", "SANDBOX_LOG", "SANDBOX_DIR", "SANDBOX_NPC_DIR", "TABLE_RULES", "CLERK",
               "MEANING", "vote_run", "TUTORIAL_RUN_FILE", "RULE_ZERO", "HAND_CONFIG", "RULE_ZERO_LOG", "DMS")

    def setUp(self):
        super().setUp()
        self.was = {k: getattr(bridge, k) for k in self.SWAPPED}
        self.was_rules, R.RULES_DIR = R.RULES_DIR, os.path.join(self.tmp, "rules")
        for k in ("MAGI_CONFIG", "VOTE_LOG", "CAMPAIGN_LOG", "SANDBOX_LOG", "TABLE_RULES", "TUTORIAL_RUN_FILE", "RULE_ZERO_LOG"):
            setattr(bridge, k, os.path.join(self.tmp, k.lower()))
        bridge.SANDBOX_DIR = os.path.join(self.tmp, "sandbox")
        bridge.SANDBOX_NPC_DIR = os.path.join(bridge.SANDBOX_DIR, "npcs")
        self.put(bridge.CAMPAIGN_LOG, LOG)
        self.put(bridge.SANDBOX_LOG, SANDBOX)
        self.put(bridge.TABLE_RULES, RULES)
        self.put(os.path.join(R.RULES_DIR, "books", "core", "p166.txt"), "[Core p. 166]\nA rope of good hemp carries two grown men.")
        bridge.CLERK = bridge.MEANING = bridge.RULE_ZERO = None
        bridge.DMS = {"tutorial": self.dm}
        bridge.VOTE_HOLD.clear()
        bridge.HAND_STATE["tutorial"]["users"] = [dict(u) for u in USERS]
        self.switch("on")
        self.asked, self.wants = [], {"melchior": HOLDS, "balthasar": HOLDS}
        self.go = threading.Event()
        self.go.set()
        bridge.vote_run = self.run_mind

    def tearDown(self):
        for k, v in self.was.items():
            setattr(bridge, k, v)
        R.RULES_DIR = self.was_rules
        bridge.VOTE_HOLD.clear()
        super().tearDown()

    def put(self, path, text):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)

    def switch(self, to, campaign="off", **more):
        self.put(bridge.MAGI_CONFIG, json.dumps({"tutorial": to, "campaign": campaign, **more}))

    def run_mind(self, system, prompt, seconds, model, effort, gone=False):
        seat = "melchior" if "opus" in model else "balthasar"
        self.asked.append(types.SimpleNamespace(seat=seat, system=system, prompt=prompt, seconds=seconds, model=model, effort=effort))
        self.go.wait(5)
        if gone:
            raise FileNotFoundError("no-such-claude")
        letter = re.search(rf"^([ABC])\. .*(?:{self.wants[seat]})", prompt, re.M).group(1)
        return f"{letter}\nReason: the {seat} way\nChanges if: it dries", {"usage": {"output_tokens": 20}}

    def call(self, data=ROPE, **more):
        return self.dm.magi_op({**data, "mode": "tutorial", **more})

    def shown(self):
        return [e["text"] for e in self.dm.state["history"] if e["role"] == "dm"]

    def read(self, path):
        with open(path, encoding="utf-8") as f:
            return f.read()

    def votes(self):
        try:
            return [json.loads(x) for x in self.read(bridge.VOTE_LOG).splitlines()]
        except FileNotFoundError:
            return []

    def used(self):
        try:
            return [json.loads(x) for x in self.read(bridge.USAGE_LOG).splitlines()]
        except FileNotFoundError:
            return []

    def until(self, there):
        end = time.time() + 5
        while not there() and time.time() < end:
            time.sleep(0.005)
        self.assertTrue(there())


class TestRuling(Base):
    def test_two_of_three_bind_the_dm_and_the_table_reads_it_on_the_next_reply(self):
        got = self.call()
        self.assertTrue(got["ok"])
        self.assertIn("MAGI: option 1, 2 to 1 (Melchior 1, Balthasar 1, Casper 2). Play it: It holds, but slips a yard.", got["text"])
        self.dm._deliver("The rope groans and holds.")
        self.dm._deliver("You are across.")
        line = "> MAGI, 2 to 1: it holds, but slips a yard. Casper dissents: a snapped rope makes the better scene."
        self.assertEqual(self.shown(), [f"{line}\n\nThe rope groans and holds.", "You are across."])
        beats = self.dm.state["history"][0]["beats"]
        self.assertEqual("".join(b.get("say") or "" for b in beats), "The rope groans and holds.")      # shown, never voiced

    def test_what_the_minds_are_given(self):
        self.dm.add("player", "Marten: I swing across!")
        self.dm.add("player", "Do they know I lied?", private=True)
        self.call(pcs=[{"name": "Marten Rook", "wounds": "3/14", "conditions": ["Fatigued"]}, {"name": "Someone Else", "wounds": "1/1"}])
        self.assertEqual({a.seat: (a.model, a.effort) for a in self.asked},
                         {"melchior": ("claude-opus-5-6", "low"), "balthasar": ("claude-haiku-5-5", "low")})
        for a in self.asked:
            self.assertIn("- Marten Rook: Dwarf Carter; played by Lee; Wounds 3/14; Fatigued", a.prompt)
            self.assertIn("- Ysolde: High Elf Witch Hunter; played by Kim; not at the table tonight", a.prompt)
            self.assertIn("I swing across!", a.prompt)
            self.assertIn("harm to children", a.prompt)
            self.assertIn("Deathblow", a.prompt)
            self.assertNotIn("Someone Else", a.prompt)
            self.assertNotIn("I lied", a.prompt)
            self.assertNotIn("better scene", a.prompt)                       # the DM's own pick is not told
            self.assertEqual("two grown men" in a.prompt, a.seat == "melchior")

    def test_the_wait_shows_and_ends(self):
        self.assertFalse(self.dm.snapshot()["voting"])
        self.go.clear()
        t = threading.Thread(target=self.call)
        t.start()
        self.until(lambda: len(self.asked) == 2)
        self.assertTrue(self.dm.snapshot()["voting"])
        self.assertTrue(self.dm.lock.acquire(timeout=1))                       # the bridge goes on meanwhile
        self.dm.lock.release()
        self.assertEqual(self.dm.vote_board["state"], "running")
        self.assertEqual(bridge.vote_status()["running"], ["tutorial"])
        self.assertIn("another vote", self.call(PLOT)["why"])                  # one at a time
        self.go.set()
        t.join(5)
        self.assertFalse(self.dm.snapshot()["voting"])
        self.assertEqual((self.dm.vote_board["state"], self.dm.vote_board["score"]), ("done", "2 to 1"))

    def test_it_is_logged_whole_and_each_call_has_its_usage_line(self):
        self.call()
        v = self.votes()[0]
        self.assertEqual((v["mode"], v["gate"], v["by"], v["kind"], v["result"]["option"]), ("tutorial", "on", "dm", "ruling", 0))
        self.assertIn("the melchior way", v["answers"]["melchior"]["answer"])
        self.assertEqual({(x["kind"], x["model"], x["mode"]) for x in self.used()},
                         {("magi:melchior", "claude-opus-5-6", "tutorial"), ("magi:balthasar", "claude-haiku-5-5", "tutorial")})
        self.assertNotIn("rope", self.read(bridge.LOG))                        # a page may show bridge.log

    def test_the_ruling_is_filed_and_the_same_question_gets_no_second_vote(self):
        self.call()
        self.assertIn("Ruling: Does the wet rope hold the carter and the crate together? It holds, but slips a yard. MAGI 2 to 1, "
                      "provisional: check.\n  Casper's case for \"It snaps halfway\": a snapped rope makes the better scene.\n"
                      "  It would change if: it dries.", self.read(bridge.SANDBOX_LOG))
        got = self.call(question="Would the wet rope hold a carter together with a crate?")
        self.assertEqual(len(self.asked), 2)
        self.assertIn("ruled before (by a vote tonight): It holds, but slips a yard. Play that", got["text"])
        self.assertIn("again: true", got["text"])
        self.assertEqual(len(self.votes()), 1)
        self.call(again=True)
        self.assertEqual(len(self.asked), 4)

    def test_the_same_question_with_another_number_is_another_question(self):
        leap = {"question": "Does the carter clear a leap of 4 yards in his mail?", "options": ["He lands it", "He falls short"], "rule": ""}
        self.wants = {"melchior": "He lands", "balthasar": "He lands"}
        self.call(**leap)
        self.assertIn("ruled before", self.call(**leap)["text"])
        self.assertIn("MAGI: option 1", self.call(**{**leap, "question": leap["question"].replace("4", "9")})["text"])

    def test_a_new_session_goes_by_its_log_alone(self):
        self.dm.kill = lambda: None
        self.dm.run_notes = lambda *a, **k: None                              # the note was not filed
        self.call()
        self.dm.new_session()
        self.assertIn("MAGI: option 1", self.call()["text"])

    def test_a_vote_in_a_whispers_answer_stays_between_the_two(self):
        self.dm.turn_whisper = "Marten"
        self.go.clear()
        t = threading.Thread(target=self.call)
        t.start()
        self.until(lambda: len(self.asked) == 2)
        self.assertFalse(self.dm.snapshot()["voting"])
        self.go.set()
        t.join(5)
        self.assertEqual(self.dm.vote_lines, [])
        self.assertEqual({k: v for k, v in self.dm.vote_board.items() if k != "t"},
                         {"kind": "ruling", "mode": "tutorial", "state": "done", "score": "2 to 1"})
        self.assertTrue(self.votes()[0]["whisper"])

    def test_a_ruling_of_the_log_or_a_card_is_kept_too(self):
        got = self.call(question="Does a bribe buy more than one night from the watch?")
        self.assertIn("ruled before (the log): A bribe buys one night from the watch, no more. Play that", got["text"])
        self.put(os.path.join(bridge.SANDBOX_DIR, "world", "swimming-in-mail.md"),
                 "---\nname: Swimming in mail\nkind: ruling\nabout: A swimmer in mail armour sinks after three rounds.\n---\n")
        got = self.call(question="Does a swimmer in mail armour sink at once?")
        self.assertIn("ruled before (its card sandbox\\world\\swimming-in-mail.md): A swimmer in mail", got["text"])
        self.assertEqual(self.asked, [])

    def test_the_same_question_in_wholly_other_words_is_found_by_meaning(self):
        seen = []

        def match(lines, items, exclude=(), given=()):
            seen.append((lines, [i["text"] for i in items]))
            return items[:1], "", 3.0
        bridge.MEANING = types.SimpleNamespace(gate=lambda: "", match=match)
        self.assertIn("A bribe buys one night", self.call(question="Will silver keep the guards away until Marktag?")["text"])
        self.assertEqual(seen, [(["Will silver keep the guards away until Marktag?"],
                                 ["A bribe buys one night from the watch, no more."])])
        bridge.MEANING.gate = lambda: "not ready"
        self.assertIn("MAGI: option 1", self.call()["text"])

    def test_what_was_ruled_before_and_bears_on_it_goes_to_the_minds(self):
        self.call(question="Does the watch take a second bribe?")
        self.assertTrue(all("Earlier rulings at this table:\n- A bribe buys one night" in a.prompt for a in self.asked))

    def test_a_name_the_party_does_not_know_is_not_told(self):
        self.put(os.path.join(bridge.SANDBOX_NPC_DIR, "rolf-brandt.md"), "---\nname: Rolf Brandt\nmet: false\n---\n")
        self.call(why="Rolf cut it half through")
        self.assertEqual(self.dm.vote_lines, ["> MAGI, 2 to 1: it holds, but slips a yard. Casper dissents."])


class TestClerk(Base):
    def test_a_page_found_late_is_told_on_the_next_prompt(self):
        clerk = bridge.CLERK = FakeClerk("A rope of good hemp carries two grown men.\nSource: Core p. 166")
        clerk.gate.clear()
        self.assertIn("option 1", self.call()["text"])                         # the vote does not wait for it
        self.assertNotIn("wet rope", self.read(bridge.SANDBOX_LOG))
        clerk.gate.set()
        self.until(lambda: self.dm.do_facts)
        self.assertEqual(self.dm.do_facts, [
            "- The rules clerk: Core p. 166 answers tonight's ruling on \"Does the wet rope hold the carter and the crate "
            "together?\": \"A rope of good hemp carries two grown men.\". Read it. If it does, the book holds from now on, what "
            "happened stands, and you correct it openly."])
        self.assertIn("The rules clerk points at Core p. 166: check it.", self.read(bridge.SANDBOX_LOG))
        self.assertIn("How much weight does a rope carry?", clerk.asked[0])
        self.assertIsNone(clerk.work.now())

    def test_a_page_found_after_the_session_ended_is_in_the_note_alone(self):
        clerk = bridge.CLERK = FakeClerk("A rope of good hemp carries two grown men.\nSource: Core p. 166")
        clerk.gate.clear()
        self.dm.kill = lambda: None
        self.call()
        self.dm.new_session()
        clerk.gate.set()
        self.until(lambda: "wet rope" in self.read(bridge.SANDBOX_LOG))
        self.assertIn("The rules clerk points at Core p. 166: check it.", self.read(bridge.SANDBOX_LOG))
        self.assertFalse([x for x in self.dm.do_facts if "rules clerk" in x])

    def test_not_in_the_rulebooks_is_noted_beside_the_ruling(self):
        bridge.CLERK = FakeClerk("That isn't in the rulebooks I can open.")
        self.call()
        self.until(lambda: "wet rope" in self.read(bridge.SANDBOX_LOG))
        self.assertIn("  The rules clerk: not in the rulebooks.", self.read(bridge.SANDBOX_LOG))
        self.assertEqual(self.dm.do_facts, [])

    def test_a_clerk_that_breaks_costs_the_ruling_nothing(self):
        clerk = bridge.CLERK = FakeClerk("")
        clerk.run = lambda prompt: 1 / 0
        self.call()
        self.until(lambda: "wet rope" in self.read(bridge.SANDBOX_LOG))
        self.assertEqual(self.dm.do_facts, [])

    def test_he_is_asked_for_a_ruling_alone_and_never_on_watch(self):
        clerk = bridge.CLERK = FakeClerk("Source: Core p. 1")
        self.call(PLOT)
        self.call(rule="")
        self.switch("watch")
        self.call(again=True)
        self.until(lambda: len(self.votes()) == 3)
        self.assertEqual(clerk.asked, [])


class TestPlot(Base):
    def test_nobody_but_the_dm_and_the_log_has_a_word_of_it(self):
        self.wants = {"melchior": "He lives", "balthasar": "He lives"}
        self.go.clear()
        got = []
        t = threading.Thread(target=lambda: got.append(self.call(PLOT)))
        t.start()
        self.until(lambda: len(self.asked) == 2)
        self.assertFalse(self.dm.snapshot()["voting"])
        self.go.set()
        t.join(5)
        self.assertIn("Play it: He lives, ruined.", got[0]["text"])
        self.assertTrue(all("His sister leads the cult." in a.prompt for a in self.asked))
        self.dm._deliver("The bells ring.")
        self.assertEqual(self.shown(), ["The bells ring."])
        self.assertEqual({k: v for k, v in self.dm.vote_board.items() if k != "t"},
                         {"kind": "plot", "mode": "tutorial", "state": "done", "score": "2 to 1"})
        for text in (self.read(bridge.LOG), json.dumps(bridge.vote_status()), self.read(bridge.SANDBOX_LOG), self.read(bridge.USAGE_LOG)):
            self.assertNotRegex(text, r"magistrate|cult|ruined")
        self.assertEqual(self.votes()[0]["secret"], "His sister leads the cult.")
        self.assertEqual(bridge.vote_status()["tonight"]["tutorial"], {"death": 0, "ruling": 0, "plot": 1})


class TestSwitch(Base):
    def test_off_asks_nobody(self):
        self.switch("off")
        self.assertEqual(self.call(), {"ok": True, "text": "MAGI: your own pick stands, option 2: It snaps halfway. Do not mention a vote."})
        self.assertEqual((self.asked, self.votes(), self.dm.vote_lines, self.dm.vote_board), ([], [], [], None))

    def test_watch_votes_beside_the_dm_and_shows_nothing(self):
        self.switch("watch")
        self.go.clear()
        self.assertIn("your own pick stands", self.call()["text"])             # at once
        self.assertFalse(self.dm.snapshot()["voting"])
        self.go.set()
        self.until(lambda: self.votes() and self.dm.vote_now is None)
        self.assertEqual((self.votes()[0]["gate"], self.dm.vote_lines, self.dm.vote_board), ("watch", [], None))
        self.assertNotIn("wet rope", self.read(bridge.SANDBOX_LOG))
        self.assertTrue(all(x["watch"] for x in self.used()))
        self.switch("on")
        self.assertIn("MAGI: option 1", self.call()["text"])                   # and it is no kept ruling

    def test_a_vote_that_is_only_watched_holds_nobody_up(self):
        self.switch("watch")
        self.go.clear()
        self.call()
        t0 = time.monotonic()
        self.assertEqual(self.dm.magi_op(FOE), {"ok": True, "does": None, "text": ""})
        self.assertIn("your own pick stands", self.call(PLOT)["text"])
        self.assertLess(time.monotonic() - t0, 1)
        self.go.set()
        self.until(lambda: self.votes() and self.dm.vote_now is None)
        self.assertEqual(len(self.votes()), 1)

    def test_past_the_nights_cap_the_dms_pick_stands(self):
        self.switch("on", per_night=1)
        self.call()
        got = self.call(PLOT)
        self.assertIn("your own pick stands, option 1: He dies", got["text"])
        self.assertEqual((len(self.asked), len(self.votes())), (2, 1))
        self.assertIsNone(self.dm.vote_now)
        self.assertIsNone(self.dm.magi_op(FOE)["does"])                        # the blow that was written is rolled as ever
        self.switch("watch", per_night=1)
        self.call(PLOT)
        self.assertIsNone(self.dm.vote_now)

    def test_a_call_that_is_none_says_what_is_missing(self):
        self.assertEqual(self.call(pick=7), {"ok": False, "why": "pick: your own option, 1 to 2 (it is Casper's vote)"})

    def test_the_pc_tests_own_switch(self):
        self.switch("off")
        self.assertFalse(bridge.vote_hold({"mode": "tutorial", "set": "loud"})["ok"])
        self.assertTrue(bridge.vote_hold({"mode": "tutorial", "set": "on", "seconds": 60, "minds": "gone"})["ok"])
        got = self.call()
        self.assertIn("nobody else answered in time, so your own pick stands, option 2: It snaps halfway", got["text"])
        self.assertEqual(self.votes()[0]["result"]["how"], "no quorum")
        self.assertEqual({x["failed"] for x in self.used()}, {"FileNotFoundError"})
        self.assertEqual(self.dm.vote_lines, [])
        self.assertIn("It snaps halfway. The DM's own ruling, provisional: check.", self.read(bridge.SANDBOX_LOG))
        self.go.clear()
        bridge.vote_hold({"mode": "tutorial", "set": "on", "seconds": 60, "limit": 0.01})
        self.assertIn("nobody else answered in time", self.call(PLOT)["text"])
        self.go.set()
        self.until(lambda: len(self.used()) == 4)                              # the late ones are done: none writes into the next test
        self.assertLessEqual(bridge.vote_status()["held"]["tutorial"]["until"], 60)
        bridge.vote_hold({"mode": "tutorial", "set": "on", "seconds": 0})
        self.assertEqual((bridge.vote_status()["held"], self.dm.vote_cfg()[0]), ({}, "off"))

    def test_a_pc_tests_votes_have_no_cap_and_use_none_of_the_nights(self):
        self.switch("on", per_night=1)
        bridge.vote_hold({"mode": "tutorial", "set": "on", "seconds": 60})
        self.call(PLOT)
        self.call(PLOT)
        bridge.vote_hold({"mode": "tutorial", "set": "on", "seconds": 0})
        self.call(PLOT)
        self.call(PLOT)
        self.assertEqual([x.get("test") for x in self.votes()], [True, True, None])

    def test_the_pc_tests_minds_that_are_late(self):
        bridge.vote_hold({"mode": "tutorial", "set": "on", "seconds": 60, "limit": 0.05, "minds": "late"})
        bridge.vote_run = self.was["vote_run"]
        t0 = time.monotonic()
        self.assertIn("nobody else answered in time", self.call(PLOT)["text"])
        self.assertLess(time.monotonic() - t0, 2)
        self.assertEqual({a["why"] for a in self.votes()[0]["answers"].values()}, {"late"})
        self.until(lambda: len(self.used()) == 2)
        self.assertFalse(bridge.vote_hold({"mode": "tutorial", "set": "on", "seconds": 60, "minds": "loud"})["ok"])

    def test_the_pc_tests_minds_that_outvote_the_dm(self):
        bridge.vote_hold({"mode": "tutorial", "set": "on", "seconds": 60, "minds": "against"})
        for pick in (1, 2):
            got = self.call(pick=pick, again=True)
            self.assertIn(f"MAGI: option {3 - pick}, 2 to 1", got["text"])
        self.assertEqual(self.asked, [])

    def test_a_vote_that_breaks_leaves_the_dms_pick(self):
        was, V.settle = V.settle, lambda *a: 1 / 0
        try:
            self.assertIn("your own pick stands, option 2", self.call()["text"])
        finally:
            V.settle = was
        self.assertEqual((self.dm.vote_now, self.dm.vote_board, self.dm.vote_lines), (None, None, []))


class TestLine(Base):
    def setUp(self):
        super().setUp()
        self.dm.vote_lines = ["> MAGI, 3 to 0: the rope holds."]

    def test_the_rule_zero_check_never_reads_it_and_a_cut_reply_keeps_it(self):
        self.put(os.path.join(self.tmp, "hand-config.json"), json.dumps({"on": True, "rule_zero": {"tutorial": "cut"}}))
        bridge.HAND_CONFIG = os.path.join(self.tmp, "hand-config.json")
        bridge.HAND = TH.Hand(bridge.HAND_CONFIG, usage_log=bridge.USAGE_LOG)
        crew = bridge.RULE_ZERO = FakeCrew("leans")
        clips = []
        self.dm._render_beats = lambda clip, beats: clips.append([b.get("say") for b in beats])
        self.dm._deliver("The rain falls. Marten leans on the bar.")
        self.assertEqual(crew.reads[0]["text"], "The rain falls. Marten leans on the bar.")
        self.assertEqual(self.shown(), ["> MAGI, 3 to 0: the rope holds.\n\nThe rain falls."])
        self.assertEqual(len(clips[0]), len(clips[1]))
        self.dm.vote_lines = ["> MAGI, 3 to 0: the rope holds."]
        self.assertEqual(self.dm._deliver("Marten leans on the bar."), "")
        self.assertEqual(len(self.dm.vote_lines), 1)                           # nothing went out: it waits for the next one

    def test_the_roll_desk_leaves_it_for_the_dms_reply(self):
        self.dm._deliver("A hit.", mark={"desk": "roll"})
        self.assertEqual((self.shown(), len(self.dm.vote_lines)), (["A hit."], 1))

    def test_a_new_session_forgets_it(self):
        self.dm.kill = lambda: None
        self.dm.new_session()
        self.assertEqual(self.dm.vote_lines, [])

    def test_a_vote_that_ends_in_a_new_session_is_not_told_there(self):
        self.dm.vote_lines, self.dm.kill = [], lambda: None
        self.go.clear()
        t = threading.Thread(target=self.call)
        t.start()
        self.until(lambda: len(self.asked) == 2)
        self.dm.new_session()
        self.go.set()
        t.join(5)
        self.assertEqual(self.dm.vote_lines, [])


class TestFoe(Base):
    """Code's own vote: a foe's blow written on a player character who lies unconscious."""

    def test_the_blow_is_let_through_after_a_warning(self):
        self.wants = {"melchior": "kills Ysolde", "balthasar": "turns on Marten"}
        got = self.dm.magi_op(FOE)
        self.assertEqual(got["does"], "finish")
        self.assertIn("Bandit 2 kills Ysolde on its next Turn unless somebody stops it", got["text"])
        self.assertEqual(self.dm.vote_lines, ["> MAGI, 2 to 1: Bandit 2 kills Ysolde on its next Turn, unless somebody stops it. "
                                              "Balthasar dissents: the balthasar way."])
        self.assertIn("Wounds 9/12", self.asked[0].prompt)
        self.assertEqual((self.votes()[0]["by"], self.votes()[0]["kind"]), ("code", "death"))

    def test_it_leaves_or_takes_them(self):
        self.wants = {"melchior": "turns on Marten", "balthasar": "turns on Marten"}
        got = self.dm.magi_op(FOE)
        self.assertEqual((got["does"], got["text"]), ("leave", "Bandit 2 leaves Ysolde lying. Write its line at Marten Rook instead. Do not mention a vote."))
        self.wants = {"melchior": "takes Ysolde", "balthasar": "takes Ysolde"}
        self.assertEqual(self.dm.magi_op({**FOE, "standing": []})["does"], "take")

    def test_without_the_switch_the_blow_goes_on_as_ever(self):
        for to in ("off", "watch"):
            self.switch(to)
            self.assertEqual(self.dm.magi_op({**FOE, "stopped": True}), {"ok": True, "does": None, "text": ""})
            self.assertEqual(self.dm.magi_op(FOE), {"ok": True, "does": None, "text": ""})
        self.until(lambda: self.votes())

    def test_a_practice_run_records_a_ruling_noted_without_a_vote(self):
        class Night:
            state, seen = "on", []

            def entry(self, e):
                self.seen.append(e)
        was, bridge.PRACTICE = bridge.PRACTICE, Night()
        try:
            note = {"kind": "note", "target": "Ruling", "body": "Mud slows a cart.", "text": "[note Ruling]", "open": False}
            self.dm.run_notes([note])
            self.dm.run_notes([{**note, "target": "log", "text": "[note log]"}])
            self.dm.run_notes([note], by="code", kind="magi")                       # a vote's own note
            self.assertEqual([(e["role"], e["text"]) for e in Night.seen], [("mark", "[note ruling] Mud slows a cart.")])
        finally:
            bridge.PRACTICE = was

    def test_a_blow_that_could_not_land_is_not_voted_on(self):
        self.assertEqual(self.dm.magi_op({**FOE, "stopped": True}), {"ok": True, "does": "stopped", "text": ""})
        self.assertEqual((self.asked, self.votes()), ([], []))

    def test_a_vote_that_fails_kills_nobody_and_the_blow_is_rolled_as_ever(self):
        bridge.vote_hold({"mode": "tutorial", "set": "on", "seconds": 60, "minds": "gone"})
        self.assertEqual(self.dm.magi_op(FOE), {"ok": True, "does": None, "text": ""})
        bridge.vote_hold({"mode": "tutorial", "set": "on", "seconds": 0})
        self.run_mind = lambda *a, **k: ("off the form", {}) if "haiku" in a[3] else Base.run_mind(self, *a, **k)
        bridge.vote_run = lambda *a, **k: self.run_mind(*a, **k)
        self.wants = {"melchior": "turns on Marten"}
        self.assertIsNone(self.dm.magi_op(FOE)["does"])                        # one against code's own voice, and no third
        self.wants = {"melchior": "kills Ysolde"}
        self.assertEqual(self.dm.magi_op(FOE)["does"], "finish")               # two of two
        self.assertEqual(self.dm.vote_lines, ["> MAGI, 2 to 0: Bandit 2 kills Ysolde on its next Turn, unless somebody stops it."])

    def test_the_dms_own_call_about_such_a_blow_is_left_to_code(self):
        table = {"pcs": [{"name": "Ysolde", "wounds": "0/12", "conditions": ["Prone", "Unconscious"]}, {"name": "Marten Rook", "conditions": []}],
                 "foes": ["Innkeeper", "Bandit 2"]}
        death = {"kind": "death", "question": "Does the Bandit cut Ysolde's throat?", "options": ["He does", "He runs"], "pick": 1, "why": "x"}
        got = self.call(death, **table)
        self.assertFalse(got["ok"])
        self.assertIn('write "> Attack: Bandit 2 on Ysolde" and follow what comes back', got["why"])
        self.assertEqual((self.asked, self.dm.vote_now), ([], None))
        self.wants = {"melchior": "He does", "balthasar": "He does"}
        for other in ({"again": True}, {"question": "Does the Bandit cut Marten's throat?"}, {"question": "Does the fire reach Ysolde?"}):
            self.assertIn("it does not land at once", self.call({**death, **other}, **table)["text"])
        self.wants = {"melchior": HOLDS, "balthasar": HOLDS}
        self.assertIn("MAGI: option 1", self.call(**table)["text"])            # a ruling is no blow

    def test_has_a_player_answered_the_warning(self):
        ask = lambda: self.dm.magi_op({"by": "code", "warned": at})["heard"]
        self.dm.add("player", "I look around.")
        time.sleep(0.01)
        at = 1000 * time.time()
        time.sleep(0.01)
        self.assertFalse(ask())
        self.dm.add("player", "I open the door.")                              # typed before the warning was told
        self.assertFalse(ask())
        self.dm.add("dm", "The bandit stands over Ysolde.\n\n> It kills her next.")
        self.assertFalse(ask())
        self.dm.add("player", "I throw myself at him!")
        self.assertTrue(ask())
        self.assertEqual(self.asked, [])

    def test_it_waits_for_a_vote_that_runs(self):
        self.wants = {"melchior": f"{HOLDS}|takes Ysolde", "balthasar": f"{HOLDS}|takes Ysolde"}
        self.go.clear()
        a = threading.Thread(target=self.call)
        a.start()
        self.until(lambda: len(self.asked) == 2)
        got = []
        b = threading.Thread(target=lambda: got.append(self.dm.magi_op(FOE)))
        b.start()
        time.sleep(0.1)
        self.assertEqual(len(self.asked), 2)
        self.go.set()
        a.join(5)
        b.join(5)
        self.assertEqual(got[0]["does"], "take")


class TestTutorial(Base):
    def test_a_guided_tutorials_vote_is_a_kind_and_a_count(self):
        self.put(bridge.TUTORIAL_RUN_FILE, json.dumps({"claims": {}, "started": time.time()}))
        self.assertIsNotNone(bridge.tutorial_load())
        self.call()
        self.assertEqual({k: v for k, v in self.dm.vote_board.items() if k != "t"},
                         {"kind": "ruling", "mode": "tutorial", "state": "done", "score": "2 to 1"})
        self.assertTrue(self.votes()[0]["guided"])


if __name__ == "__main__":
    unittest.main()
