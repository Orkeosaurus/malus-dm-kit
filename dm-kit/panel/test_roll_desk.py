"""Tests for the roll desk (roll_desk.py and its place in bridge.py; brief project-files/briefs/haiku-rolls-nudges-alerts.md,
Build 1, issue #54). Faked processes and a faked desk throughout: nothing here starts Claude Code. Run from dm-kit/panel:
python3 -m unittest test_roll_desk"""
import json, os, queue, shutil, sys, tempfile, threading, time, types, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import roll_desk as RD  # noqa: E402
import bridge  # noqa: E402
import gather as GA  # noqa: E402
import table_hand as TH  # noqa: E402
import watch as W  # noqa: E402
from test_gate import FakeProc  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))

BRIEF = """[roll brief]
Pass: the lock gives; the cellar door swings in on a dark stair
Pass +2: the door makes no sound at all
Critical: a key hangs on a nail inside the door
Finds: wet bootprints on the stair; a smell of tallow; a dropped glove
Fail: the pick snaps in the lock with a loud crack
Fail -4: a dog starts barking in the yard
Fumble: the snapped pick jams the lock for good
Never: who owns the cellar
Then: what does Miri do now?
[/roll brief]"""

REPLY = """The cellar door is old oak, its lock rusted brown.

Make a Challenging Pick Lock test, Miri.
> Test for Miri: Pick Lock, Challenging

""" + BRIEF


def result(sl, success=None, critical=False, fumble=False):
    return {"sl": sl, "success": sl >= 0 if success is None else success, "critical": critical, "fumble": fumble}


# ---------- the brief ----------
class TestBrief(unittest.TestCase):
    def test_a_brief_is_cut_and_its_body_kept(self):
        rest, found = RD.take_briefs(REPLY)
        self.assertNotIn("roll brief", rest)
        self.assertNotIn("Pass:", rest)
        self.assertIn("> Test for Miri: Pick Lock, Challenging", rest)
        self.assertEqual(len(found), 1)
        self.assertTrue(found[0].startswith("Pass:"))

    def test_an_unclosed_brief_runs_to_the_end_and_is_never_shown(self):
        rest, found = RD.take_briefs("Story.\n\n[roll brief]\nPass: a secret")
        self.assertEqual(rest, "Story.")
        self.assertEqual(found, ["Pass: a secret"])
        self.assertTrue(RD.open_brief("Story.\n[Roll Brief]\nPass: x"))
        self.assertFalse(RD.open_brief(REPLY))

    def test_no_brief_leaves_the_text_alone(self):
        self.assertEqual(RD.take_briefs("Just story."), ("Just story.", []))

    def test_parse_reads_every_key(self):
        b = RD.parse_brief(RD.take_briefs(REPLY)[1][0])
        self.assertIsNone(b["bad"])
        self.assertEqual(b["plus"], [(2, "the door makes no sound at all")])
        self.assertEqual(b["minus"], [(-4, "a dog starts barking in the yard")])
        self.assertEqual(b["finds"], ["wet bootprints on the stair", "a smell of tallow", "a dropped glove"])
        self.assertEqual(b["never"], "who owns the cellar")
        self.assertFalse(b["private"])

    def test_parse_test_line_private_and_continued_lines(self):
        b = RD.parse_brief("Test: Lambert: Perception\n- **Pass:** a shape at the window\n  that ducks away\nPrivate: yes\n"
                           "Fail: nothing stirs")
        self.assertEqual(b["test"], {"who": "Lambert", "skill": "Perception"})
        self.assertEqual(b["pass"], "a shape at the window that ducks away")
        self.assertTrue(b["private"])
        b = RD.parse_brief("Test for Miri: Climb\nPass: up")
        self.assertEqual(b["test"], {"who": "Miri", "skill": "Climb"})

    def test_a_broken_brief_is_bad(self):
        self.assertIsNotNone(RD.parse_brief("the lock gives")["bad"])
        self.assertIsNotNone(RD.parse_brief("Pass -2: nonsense\nFail: x")["bad"])
        self.assertEqual(RD.parse_brief("")["bad"], "no lines")


class TestPicks(unittest.TestCase):
    def setUp(self):
        self.b = RD.parse_brief(RD.take_briefs(REPLY)[1][0])

    def labels(self, got):
        self.assertEqual(got[0], "tell", got)
        return [lab for lab, _ in got[1]]

    def test_a_pass_gets_pass_the_plus_lines_reached_and_its_finds(self):
        got = RD.picks(self.b, result(1))
        self.assertEqual(self.labels(got), ["Pass", "Finds", "Then", "Never"])
        self.assertEqual(dict(got[1])["Finds"], "wet bootprints on the stair; a smell of tallow")   # 1 + SL
        got = RD.picks(self.b, result(3))
        self.assertEqual(self.labels(got), ["Pass", "Pass +2", "Finds", "Then", "Never"])
        self.assertEqual(dict(got[1])["Finds"].count(";"), 2)
        self.assertEqual(dict(RD.picks(self.b, result(0))[1])["Finds"], "wet bootprints on the stair")

    def test_a_critical_adds_its_line(self):
        self.assertIn("Critical", self.labels(RD.picks(self.b, result(2, critical=True))))

    def test_a_failure_never_carries_a_success_line(self):
        got = RD.picks(self.b, result(-2, success=False))
        self.assertEqual(self.labels(got), ["Fail", "Then", "Never"])
        text = " ".join(t for _, t in got[1])
        for word in ("cellar door swings", "no sound", "key hangs", "bootprints"):
            self.assertNotIn(word, text)
        self.assertEqual(self.labels(RD.picks(self.b, result(-5, success=False))), ["Fail", "Fail -4", "Then", "Never"])
        self.assertIn("Fumble", self.labels(RD.picks(self.b, result(-3, success=False, fumble=True))))

    def test_what_the_brief_does_not_cover_is_the_dms(self):
        self.assertEqual(RD.picks(None, result(1)), ("dm", "no roll brief"))
        self.assertEqual(RD.picks(RD.parse_brief("Pass: in"), result(-1, success=False))[0], "dm")
        self.assertEqual(RD.picks(RD.parse_brief("Fail: no"), result(1))[0], "dm")
        self.assertEqual(RD.picks(RD.parse_brief("Pass: in\nFail: no"), result(2, critical=True))[0], "dm")
        self.assertEqual(RD.picks(RD.parse_brief("Pass: in\nFail: no"), result(-2, success=False, fumble=True))[0], "dm")
        self.assertEqual(RD.picks(RD.parse_brief("Pass: in\nFail: mine"), result(-1, success=False)),
                         ("dm", '"Fail: mine"'))
        self.assertEqual(RD.picks(RD.parse_brief("Pass: in\nFail: out\nFail -4: Mine."), result(-4, success=False))[0], "dm")
        self.assertEqual(RD.picks(RD.parse_brief("Pass: in\nFail: out\nFail -4: mine"), result(-1, success=False))[0], "tell")
        self.assertEqual(RD.picks(RD.parse_brief("Pass: in\nPass +2 x"), result(1))[0], "dm")      # a line with no key

    def test_private_goes_with_the_lines(self):
        got = RD.picks(RD.parse_brief("Pass: a glint\nFail: nothing\nPrivate: yes"), result(1))
        self.assertIn(("Private", "yes"), got[1])


# ---------- the DM's test lines ----------
class TestLines(unittest.TestCase):
    PCS = ["Miri Starling", "Lambert Georgroch", "Gundrik Gimlisnev"]

    def test_named_everyone_and_guessed(self):
        raw = ("Miri, the lock.\n> Test for Miri: Pick Lock, Challenging\n\n"
               "> Test for Miri and Lambert: Perception, Hard (-20)\n\n"
               "Everyone listens.\n> Test for everyone: Listen\n\n"
               "Lambert, you squint at the page.\n> Test: Read/Write, Average (+20)\n\n"
               "> Test for Gundrik: Attack on Bandit 2\n> Test for Miri: Sword on Bandit 1")
        got = RD.test_lines(raw, self.PCS)
        self.assertEqual([(t["skill"], t["names"], t["everyone"]) for t in got],
                         [("Pick Lock", ["miri"], False), ("Perception", ["miri", "lambert"], False),
                          ("Listen", [], True), ("Read/Write", ["lambert"], False)])
        self.assertEqual(got[0]["line"], "> Test for Miri: Pick Lock, Challenging")

    def test_opposed_and_extended_lines_are_the_dms(self):
        raw = ("> Test for Miri: Cool, against the Orc Boss’s Intimidate\n> Test for Gundrik: Charm, against Miri's Cool\n"
               "> Test for Lambert: Strength, against 45, Hard for them\n> Test for Miri: Pick Lock, extended 5, the strongroom lock\n"
               "> Test for Lambert: Research, Hard, extended 3 SL\n> Test for Miri: Perception, Hard (-20, against the wind)\n"
               "> Test for Gundrik: Cool, hidden")
        got = RD.test_lines(raw, self.PCS)
        self.assertEqual([(t["skill"], t["names"]) for t in got], [("Perception", ["miri"]), ("Cool", ["gundrik"])])
        # what the engine does not read as an ending stays the desk's, as the player's button rolls it as a plain test
        got = RD.test_lines("> Test for Miri: Cool, against the odds\n> Test for Lambert: Research, extended 40\n"
                            "> Test for Gundrik: Strength, against 250", self.PCS)
        self.assertEqual([t["skill"] for t in got], ["Cool", "Research", "Strength"])

    def test_briefs_pair_by_their_test_line_else_in_order(self):
        tests = RD.test_lines("> Test for Miri: Climb\n> Test for Lambert: Perception", self.PCS)
        a, b = "Test: Lambert: Perception\nPass: x\nFail: y", "Test: Miri: Climb\nPass: up\nFail: down"
        got = RD.pair_briefs(tests, [a, b])
        self.assertEqual((got[0]["pass"], got[1]["pass"]), ("up", "x"))
        got = RD.pair_briefs(tests, ["Pass: 1\nFail: 1", "Pass: 2\nFail: 2"])
        self.assertEqual((got[0]["pass"], got[1]["pass"]), ("1", "2"))
        self.assertEqual(RD.pair_briefs(tests, ["Pass: 1\nFail: 1"]), [None, None])     # which one? the DM's
        one = RD.test_lines("> Test for Miri: Climb", self.PCS)
        self.assertEqual(RD.pair_briefs(one, ["Pass: 1\nFail: 1"])[0]["pass"], "1")

    def test_skill_matches(self):
        self.assertTrue(RD.skill_matches("Melee", "Melee (Basic)"))
        self.assertTrue(RD.skill_matches("Perception", "Perception Test"))
        self.assertFalse(RD.skill_matches("Charm", "Charm Animal"))
        self.assertFalse(RD.skill_matches("Lore (Reikland)", "Lore (Theology)"))
        self.assertFalse(RD.skill_matches("", "Perception"))

    def test_result_and_fact_lines(self):
        line = "Miri rolled Perception: 23 against 30, +1 SL, Success."
        r = RD.result_of(line, {"actor": "Miri Starling (Tutorial)"})
        self.assertEqual((r["pc"], r["what"], r["roll"], r["target"], r["sl"]), ("miri", "Perception", "23", "30", 1))
        self.assertEqual(RD.fact_line(line, {"actor": "Miri Starling"}), "Miri rolled Perception unasked: 23 against 30, +1 SL.")
        self.assertTrue(RD.names_skill("Make a Melee test", "Melee (Basic)"))
        self.assertFalse(RD.names_skill("The perceptive man", "Perception"))


# ---------- a telling ----------
class TestTelling(unittest.TestCase):
    def test_a_good_telling_is_told(self):
        t = "The lock gives with a click.\n\n> Pick Lock: 23 against 40, +1 SL\n\nWhat does Miri do now?"
        self.assertEqual(RD.read_answer(t, ["Miri"]), ("tell", t))

    def test_the_hand_back_is_never_told(self):
        self.assertEqual(RD.read_answer("> Desk: to the DM the player asked a question", ["Miri"]),
                         ("back", "the player asked a question"))
        # PC step 2 (2026-11-25): Haiku left the "> " off, and code told the table its reason
        for t in ("Desk: to the DM Miri's result and her line are missing", "**Desk: to the DM** Miri's line is missing",
                  "  desk: to the dm Miri's line is missing"):
            self.assertEqual(RD.read_answer(t, ["Gundrik", "Miri"])[0], "back", t)

    def test_a_telling_that_speaks_of_the_desk_or_the_dm_is_refused(self):
        for t in ("Gundrik sees the cart. Desk: Miri's line is missing.", "The DM's lines say nothing of Miri.",
                  "Gundrik sees the cart; the roll desk has no more."):
            self.assertEqual(RD.read_answer(t, ["Gundrik"])[0], "bad", t)
        self.assertEqual(RD.read_answer("The clerk's desk is bare. What now, Gundrik?", ["Gundrik"])[0], "tell")

    def test_a_telling_that_opens_on_the_desks_working_out_is_refused(self):
        # the MAGI feed's PC step (2026-12-23): Haiku told the table which lines applied, then told the result
        good = "Gundrik sees a note folded behind the board, sealed with green wax.\n\nWhat now, Gundrik?"
        for t in ("The pass line applies at +3 SL, and the +2 line sits beneath it, so both hold.", "The Pass +2 line adds "
                  "the wax and the smell, so I tell both.", "He has +3 SL, so the wax shows too.", "The `Finds` line gives two.",
                  "A fail line only, and no Then line.", "With 3 Success Levels, both apply."):
            for text in (f"{t}\n\n{good}", f"{good}\n\n{t}", f"{t} {good}"):
                self.assertEqual(RD.read_answer(text, ["Gundrik"]),
                                 ("bad", RD.check_telling(text, ["Gundrik"])), text)
                self.assertIn("working-out", RD.check_telling(text, ["Gundrik"]))
        for t in ("> Perception: 23 against 50, +3 SL\n\n" + good,                             # the result line keeps its SL
                  "Gundrik finds line after line of names.\n\nWhat now, Gundrik?",
                  "Carts pass lines of washing in the wind; Gundrik sees one stop.\n\nWhat now, Gundrik?",
                  "> Tutorial: each Success Level (SL) makes a pass better.\n\n" + good):
            self.assertEqual(RD.read_answer(t, ["Gundrik"])[0], "tell", t)

    def test_code_refuses_what_must_not_reach_the_table(self):
        for t in ("It opens.\n> Test for Miri: Climb, Hard", "It opens.\n> Combat: start Bandit", "> Do: door cellar, open",
                  "It opens. [roll brief] Pass: x", " ".join(["word"] * 151), '{Miri} "Got it."',
                  "[whisper Lambert]psst[/whisper]", ""):
            self.assertEqual(RD.read_answer(t, ["Miri"], pcs=["Miri Starling", "Lambert Georgroch"])[0], "bad", t)
        self.assertEqual(RD.read_answer('{Otto} "Not today."', ["Miri"], pcs=["Miri Starling"])[0], "tell")

    def test_a_private_result_goes_wholly_in_its_rollers_whisper(self):
        ok = "[whisper Miri]\nA glint at the window.\n[/whisper]"
        self.assertEqual(RD.read_answer(ok, ["Miri"], private=True), ("tell", ok))
        self.assertEqual(RD.read_answer("A glint at the window.", ["Miri"], private=True)[0], "bad")
        self.assertEqual(RD.read_answer("[whisper Miri, Lambert]x[/whisper]", ["Miri", "Lambert"], private=True)[0], "bad")
        self.assertEqual(RD.read_answer("[whisper Miri][/whisper]", ["Miri"], private=True)[0], "bad")
        self.assertEqual(RD.read_answer("[whisper Miri]A glint.[/whisper][whisper Lambert][/whisper]", ["Miri", "Lambert"],
                                        private=True)[0], "bad")
        two = "[whisper Miri]A glint.[/whisper]\n\n[whisper Lambert]Nothing.[/whisper]"
        self.assertEqual(RD.read_answer(two, ["Miri", "Lambert"], private=True), ("tell", two))
        self.assertEqual(RD.read_answer("[whisper Miri]A glint.[/whisper]", ["Miri", "Lambert"], private=True)[0], "bad")

    def test_nothing_outside_a_private_whisper_reaches_the_table(self):
        # PC step 1 (2026-11-25): a bare line spoke for the PC ("Miri goes still") or said the secret in the open
        for bare in ("Miri goes still for a moment.", "Miri, the barman's gaze keeps drifting to the stairs.",
                     "> Perception: 20 against 45, +2 SL"):
            how, told = RD.read_answer(f"{bare}\n\n[whisper Miri]\nHis gaze keeps drifting to the stairs.\n[/whisper]",
                                       ["Miri"], private=True)
            self.assertEqual(how, "tell", bare)
            self.assertEqual(told, "[whisper Miri]\nHis gaze keeps drifting to the stairs.\n[/whisper]")
            self.assertNotIn(bare, told)
            self.assertEqual(RD.told_entry(["x"], told)["public"], "")

    def test_a_result_that_is_not_private_is_told_in_the_open(self):
        # PC step 1: two results put in whispers, the table told nothing
        t = "[whisper Miri]Boots on the stair.[/whisper]\n\n[whisper Lambert]Only the rain.[/whisper]"
        self.assertEqual(RD.read_answer(t, ["Miri", "Lambert"]), ("bad", "a whisper in a test that is not private"))
        self.assertEqual(RD.read_answer("It opens.\n[whisper Miri]a key[/whisper]", ["Miri"])[0], "bad")

    def test_several_rollers_are_each_named(self):
        ok = "Miri hears boots on the stair, two men at least.\n\nLambert hears only the rain.\n\nWhat do you do, Miri?"
        self.assertEqual(RD.read_answer(ok, ["Miri Starling", "Lambert"]), ("tell", ok))
        self.assertEqual(RD.read_answer("Boots on the stair.\n\nWhat do you do, Miri?", ["Miri", "Lambert"]),
                         ("bad", "Miri, Lambert not named in a telling for several PCs"))     # Miri only asked
        self.assertEqual(RD.read_answer("Lambertine boots.\n\nMiri?", ["Miri", "Lambert"])[0], "bad")   # a whole name
        self.assertEqual(RD.read_answer("Boots on the stair. What now, Miri?", ["Miri"])[0], "tell")  # one roller: no rule
        # PC step 3: a test for two, one silent: the roller's result told as plain narration for everyone
        plain = "Someone stands at the top of the stairs, a shape against the lamp.\n\nWhat do you do, Gundrik?"
        self.assertEqual(RD.read_answer(plain, ["Gundrik"], several=True),
                         ("bad", "Gundrik not named in a telling for several PCs"))
        own = "Gundrik sees someone at the top of the stairs, a shape against the lamp.\n\nWhat do you do, Gundrik?"
        self.assertEqual(RD.read_answer(own, ["Gundrik"], several=True), ("tell", own))

    def test_a_pcs_name_as_a_label_is_refused(self):
        # PC step 3: "Miri: To Miri the road ..." is read aloud with its label, and looks like the PC speaking
        t = "Gundrik: A cart is coming up the road.\n\nMiri: To Miri the road looks empty.\n\nWhat do you do, Gundrik?"
        self.assertEqual(RD.read_answer(t, ["Gundrik", "Miri"]), ("bad", 'a PC\'s name as a label ("Gundrik:")'))
        self.assertEqual(RD.read_answer("**Miri:** the road looks empty. Miri?", ["Miri"])[0], "bad")
        self.assertEqual(RD.read_answer("> Perception: 12 against 45, +3 SL\n\nA cart. What now, Miri?", ["Miri"])[0], "tell")

    def test_the_prompt_says_who_did_not_roll_and_whose_result_was_told(self):
        one = [{"name": "Gundrik", "text": "Gundrik rolled Perception: 12 against 45, +3 SL, Success.",
                "lines": [("Pass", "a shape at the top of the stairs")]}]
        p = RD.tell_prompt("> Test for Gundrik and Miri: Perception", one, silent=["Miri"])
        self.assertIn("Miri did not roll: tell Gundrik's result alone as Gundrik's own, with Gundrik's name in its first "
                      "sentence (\"Gundrik sees ...\"), never as a label, and nothing of Miri's. Nothing is missing.", p)
        p = RD.tell_prompt("> Test for Gundrik and Miri: Perception", one, before=["Miri"])
        self.assertIn("Miri's result was told before: tell Gundrik's alone now as Gundrik's own", p)
        p = RD.tell_prompt("> Test for Gundrik: Perception", one)
        self.assertNotIn("did not roll", p)
        self.assertIn('"when you lift it"', p)
        self.assertIn("ending on the Then line if the DM wrote one, else on one question to Gundrik by name", p)
        two = one + [{"name": "Miri", "text": "Miri rolled Perception: 67 against 45, -2 SL, Failure.",
                      "lines": [("Fail", "only the old stairs settling")]}]
        p = RD.tell_prompt("> Test for Gundrik and Miri: Perception", two)
        self.assertIn("one question to one of them (Gundrik or Miri) by name", p)
        self.assertIn('never as a label ("Gundrik:")', p)
        self.assertIn("each complete as given", p)
        self.assertIn("how things look to them", p)

    def test_a_tutorial_telling_carries_the_lesson_line(self):   # issue #101 Build 2
        one = [{"name": "Miri", "text": "Miri rolled Perception: 20 against 45, +2 SL, Success.", "lines": [("Pass", "boots")]}]
        line = RD.TUTORIAL_LINE.format(lessons="test: A test (Miri)")
        p = RD.tell_prompt("> Test for Miri: Perception", one, tutorial=line)
        self.assertIn("Lessons not yet explained: test: A test (Miri)", p)
        self.assertNotIn("Tutorial running", RD.tell_prompt("> Test for Miri: Perception", one))
        self.assertEqual(RD.read_answer("Boots on the stair. What now, Miri?\n\n> A test: roll under your number.", ["Miri"])[0], "tell")

    def test_the_prompt_says_open_or_private_and_several(self):
        one = [{"name": "Miri", "text": "Miri rolled Perception: 20 against 45, +2 SL, Success.", "lines": [("Pass", "boots")]}]
        two = one + [{"name": "Lambert", "text": "Lambert rolled Perception: 80 against 35, -4 SL, Failure.",
                      "lines": [("Fail", "rain")]}]
        p = RD.tell_prompt("> Test for Miri: Perception", one)
        self.assertIn("in the open for the whole table, with no whisper block", p)
        self.assertNotIn("Several results", p)
        p = RD.tell_prompt("> Test for Miri and Lambert: Perception", two)
        self.assertIn("with their name in its first sentence", p)
        self.assertIn("never as the world being other than the pass shows", p)
        p = RD.tell_prompt("> Test for Miri: Perception", [dict(one[0], lines=[("Pass", "boots"), ("Private", "yes")])])
        self.assertIn("and nothing outside it", p)
        self.assertNotIn("in the open", p)

    def test_the_prompt_carries_only_the_lines_picked(self):
        b = RD.parse_brief(RD.take_briefs(REPLY)[1][0])
        _, lines = RD.picks(b, result(-2, success=False))
        view = ("[In view of Miri, from Foundry.]\n- Hooded man (real name Rolf Brandt; a stranger to the party): 3 yd east.\n"
                "- Hidden from Miri (yours alone): Bandit, 12 yd west (hidden)")
        p = RD.tell_prompt("> Test for Miri: Pick Lock, Challenging",
                           [{"name": "Miri", "text": "Miri rolled Pick Lock: 64 against 40, -2 SL, Failure.", "lines": lines}],
                           "Miri: I pick the lock.", "", [view])
        self.assertIn("the pick snaps", p)
        self.assertNotIn("swings in", p)
        self.assertNotIn("Hidden from", p)
        self.assertNotIn("Rolf Brandt", p)
        self.assertIn("> Desk: to the DM", p)

    def test_the_told_block(self):
        e = RD.told_entry(["Miri rolled Pick Lock: 23 against 40, +1 SL, Success."],
                          "The lock gives.\n\n[whisper Miri]A key on a nail.[/whisper]\n\nWhat now?")
        block = RD.told_block([e])
        self.assertTrue(block.startswith(RD.TOLD_HEAD))
        self.assertIn('Told: "The lock gives. What now?"', block)
        self.assertIn('Whispered to Miri: "A key on a nail."', block)
        self.assertEqual(RD.told_block([]), "")


# ---------- settings and instructions ----------
class TestSeen(unittest.TestCase):
    def test_the_desk_hears_only_what_the_players_could_see(self):
        evs = [{"kind": "move", "token": "Cultist", "hidden": True, "gm": True},
               {"kind": "move", "token": "Miri Starling", "pc": True},
               {"kind": "upkeep", "line": "Clock \"The ritual\" 3/6"},
               {"kind": "vital", "actor": "Bandit", "field": "wounds", "old": 10, "new": 4, "gm": True},
               {"kind": "vital", "actor": "Miri Starling (Tutorial)", "field": "wounds", "old": 12, "new": 9},
               {"kind": "door", "door": "Cellar", "gm": True, "prev": "locked", "state": "closed"},
               {"kind": "door", "door": "Front", "by": "Sable", "prev": "closed", "state": "open"},
               {"kind": "chat", "machine": True, "text": "a blind roll"},
               {"kind": "chat", "text": "lol", "author": "Sable"},
               {"kind": "help", "line": "Miri rolled Gamble unasked"}]
        got = RD.desk_events(evs, ["Miri Starling"])
        self.assertEqual([e.get("token") or e.get("actor") or e.get("door") or e.get("text") for e in got],
                         ["Miri Starling", "Miri Starling (Tutorial)", "Front", "lol"])


class TestConfig(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_missing_or_broken_is_every_switch_sonnet(self):
        c = RD.load_config(os.path.join(self.tmp, "none.json"))
        self.assertEqual(RD.switch(c, "tutorial"), "sonnet")
        p = os.path.join(self.tmp, "c.json")
        with open(p, "w") as f:
            f.write('{"rolls": {"tutorial": "opus"}, "wait_seconds": 5000, "per_hour": true}')
        c = RD.load_config(p)
        self.assertEqual(RD.switch(c, "tutorial"), "sonnet")
        self.assertEqual((c["wait_seconds"], c["per_hour"]), (90, 120))

    def test_the_shipped_config_puts_only_the_sandbox_on_the_desk(self):
        c = RD.load_config(RD.CONFIG)
        self.assertEqual({m: RD.switch(c, m) for m in RD.MODES}, {"tutorial": "haiku", "campaign": "sonnet"})
        # Build 2 (2026-11-26) turns the sandbox's nudges and watches on; the campaign stays the DM's (decision 7)
        self.assertEqual({m: RD.switch(c, m, "nudges") for m in RD.MODES}, {"tutorial": "haiku", "campaign": "sonnet"})
        self.assertEqual({m: RD.switch(c, m, "watches") for m in RD.MODES}, {"tutorial": "haiku", "campaign": "sonnet"})

    def test_the_instructions_are_cut_whole_from_the_guide(self):
        text, missing = RD.system_text(sections=RD.load_config(RD.CONFIG)["sections"])
        self.assertEqual(missing, [])
        self.assertTrue(text.startswith("# You are the roll desk"))
        for want in ("RULE ZERO", "Private whispers", "Narrator voice", "Strangers by what the eye can tell",
                     "Your second job: the quiet table", "Your third job: a tripped watch", "Quiet scenes get a push",
                     "**Alerts.**"):
            self.assertIn(want, text)
        self.assertNotIn("## The roll brief", text)          # the DM's own instructions for briefs are not the desk's
        self.assertLess(len(text) // 4, 10_000)                # the brief's check 1: under 10K tokens

    def test_a_section_the_guide_lost_is_missing(self):
        _, missing = RD.system_text(sections=["## RULE ZERO", "## No such heading"])
        self.assertEqual(missing, ["## No such heading"])


# ---------- the warm process ----------
class TestDesk(unittest.TestCase):
    def make(self, answer=lambda t: "READY" if "start-up" in t else "The lock gives.", **kw):
        self.procs = []

        def spawn(system):
            p = FakeProc(answer, **kw)
            self.procs.append(p)
            return p
        self.logs = []
        return RD.Desk(system=lambda: "system", spawn=spawn, log=self.logs.append, start=lambda fn: fn())

    def test_one_telling(self):
        d = self.make()
        ans, ms, err, rec = d.ask("tell it", 5)
        self.assertEqual((ans, err), ("The lock gives.", None))
        self.assertEqual(rec["model"], RD.MODEL)
        self.assertEqual(d.view()["told"], 1)

    def test_too_slow_is_an_error_and_a_fresh_process_starts(self):
        d = self.make(delay=0.3)
        d.warm_seconds = 2
        d.wake()
        ans, ms, err, rec = d.ask("tell it", 0.1)
        self.assertIsNone(ans)
        self.assertIn("slower than", err)
        self.assertGreaterEqual(len(self.procs), 2)

    def test_a_process_that_will_not_start_is_not_ready(self):
        def boom():
            raise RuntimeError("the guide no longer has: ## RULE ZERO")
        d = RD.Desk(system=boom, spawn=lambda s: None, start=lambda fn: fn())
        ans, ms, err, rec = d.ask("tell it", 0.2)
        self.assertEqual((ans, err), (None, "not ready"))

    def test_the_hourly_cap(self):
        d = RD.Desk(system=lambda: "", per_hour=lambda: 2)
        self.assertEqual([d.slot(), d.slot(), d.slot()], [True, True, False])
        self.assertTrue(d.view()["capped"])

    def test_let_go_when_idle_and_a_fresh_one_after_twelve(self):
        d = self.make()
        for _ in range(RD.SWAP_TELLINGS):
            d.ask("tell it", 5)
        self.assertEqual(len(self.procs), 2)            # a fresh process took over after twelve tellings
        d.idle(time.time() + RD.IDLE_SECONDS + 1)
        self.assertIsNone(d.cur)


# ---------- in the bridge ----------
class FakeDesk:
    def __init__(self, answer="The lock gives with a dry click.\n\nWhat does Miri do now?"):
        self.answer, self.asked, self.woken, self.cap, self.err = answer, [], 0, False, None

    def wake(self):
        self.woken += 1

    def slot(self):
        return not self.cap

    def ask(self, text, timeout):
        self.asked.append(text)
        if self.err:
            return None, int(timeout * 1000), self.err, {}
        a = self.answer(text) if callable(self.answer) else self.answer
        return a, 1500, None, {"model": RD.MODEL, "ctx": 5200, "seconds": 1.5}

    def idle(self, now=None):
        pass

    def view(self):
        return {"ready": True}

    def kill(self):
        return True


class FakeDM(bridge.DM):
    """A DM with no Claude process, worker thread, voice or saved state."""

    def __init__(self, mode="tutorial"):
        self.mode = mode
        self.state = {"session_id": "s1", "history": [], "last_used": time.time()}
        self.lock, self.ev_lock = threading.RLock(), threading.Lock()
        self.events, self.spans, self.turn_alerts, self.recent_chat = [], [], [], []
        self.sched = W.AlertScheduler()
        self.inbox = queue.Queue()
        self.busy, self.status = False, "ready"
        self.turn_kind = self.turn_whisper = None
        self.turn_done = threading.Event()
        self.ready = types.SimpleNamespace(tick=lambda now: [], cur=None, player_note=lambda: "", view=lambda now: None,
                                           is_open=lambda: False)
        self.turns, self.composed, self.fed = [], [], []

    def _save(self):
        pass

    def fresh_if_stale(self, now=None):
        return False

    def feed(self, kind, **kw):
        self.fed.append((kind, kw))

    def _render_beats(self, clip, beats):
        pass

    def play_whole(self, index):
        pass

    def play_beat(self, index, beat):
        pass

    def _fight_on(self):
        return bool(bridge.TABLE.get("combat"))

    def _compose(self, kind, text, c, extra=None, desk=None):
        self.composed.append((kind, text, extra))
        return f"<{kind}|{text}>"

    def _turn(self, kind, prompt, whisper_pc, c):
        self.turns.append({"kind": kind, "prompt": prompt, "lines": self.turn_lines})


MIRI = ("Miri Starling (Tutorial)", "uA")
LAMBERT = ("Lambert Georgroch (Tutorial)", "uB")
GUNDRIK = ("Gundrik Gimlisnev (Tutorial)", "uC")
BRIEF2 = "> Test for Miri and Lambert: Perception\n\n[roll brief]\nPass: boots\nFail: rain\n[/roll brief]"


class Bridge(unittest.TestCase):
    KEYS = ("LOG", "SCREEN_LOG", "GATE_LOG", "GATHER_LOG", "USAGE_LOG", "ROLL_LOG", "ROLL_CONFIG", "ROLL_DESK", "HAND",
            "GATE", "ENGINE", "SCRIBE", "TABLE", "HAND_STATE", "CHORES", "add_whisper")

    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.saved = {k: getattr(bridge, k) for k in self.KEYS}
        self.saved_check, self.saved_hold = dict(bridge.ROLL_CHECK), dict(bridge.ROLL_HOLD)
        self.saved_seen = bridge.HAND_SEEN["t"]
        for k in ("LOG", "SCREEN_LOG", "GATE_LOG", "GATHER_LOG", "ROLL_LOG"):
            setattr(bridge, k, os.path.join(self.tmp, k.lower() + ".log"))
        bridge.USAGE_LOG = os.path.join(self.tmp, "usage.jsonl")
        bridge.ROLL_CONFIG = os.path.join(self.tmp, "roll-config.json")
        self.config()
        bridge.ROLL_DESK = self.desk = FakeDesk()
        bridge.ROLL_CHECK.update(t=time.time(), missing=[], tokens=4000, error=None)
        bridge.ROLL_HOLD.clear()
        bridge.HAND = bridge.GATE = bridge.ENGINE = bridge.SCRIBE = None
        bridge.TABLE = {"seen": time.time(), "paused": False, "scene": "Inn", "mode": None, "combat": False}
        users = [{"id": "uA", "name": "Sable", "pc": "Miri Starling (Tutorial)", "owner": False, "active": True},
                 {"id": "uB", "name": "Riki", "pc": "Lambert Georgroch (Tutorial)", "owner": False, "active": True},
                 {"id": "uC", "name": "Dustin", "pc": "Gundrik Gimlisnev (Tutorial)", "owner": True, "active": True,
                  "gm": True}]
        bridge.HAND_STATE = {"tutorial": {"t": time.time(), "users": users, "tokens": [], "score": {}}}
        bridge.HAND_SEEN["t"] = time.time()                 # hand.js is there to post Table help
        bridge.CHORES = TH.Chores()
        self.whispers = []
        bridge.add_whisper = lambda names, body, mode="campaign": (self.whispers.append((names, body)) or
                                                                    {"clip": "w", "beats": []})
        self.dm = FakeDM()

    def tearDown(self):
        for k, v in self.saved.items():
            setattr(bridge, k, v)
        bridge.ROLL_CHECK.clear()
        bridge.ROLL_CHECK.update(self.saved_check)
        bridge.ROLL_HOLD.clear()
        bridge.ROLL_HOLD.update(self.saved_hold)
        bridge.HAND_SEEN["t"] = self.saved_seen
        shutil.rmtree(self.tmp, ignore_errors=True)

    def config(self, tutorial="haiku", **kw):
        c = {"rolls": {"tutorial": tutorial, "campaign": "sonnet"}, "wait_seconds": 90, "tell_timeout_seconds": 12,
             "per_hour": 120, **kw}
        with open(bridge.ROLL_CONFIG, "w") as f:
            json.dump(c, f)

    def reply(self, raw=REPLY):
        """The DM's reply came in: the reader's cut for the table, then _read_reply's look at the raw text."""
        shown = self.dm._take_table(self.dm._take_whispers(self.dm._take_roll_briefs(raw)))
        self.dm._roll_reply(raw)
        return shown

    def roll(self, who, skill, roll, target, sl, success, line=None, crit=False, fumble=False, src="test", left=None):
        actor, uid = who
        text = (f"{actor.split()[0]} rolled {skill}: {roll} against {target}, {sl:+d} SL, "
                f"{'Success' if success else 'Failure'}.")
        offer = {"asked": True, "line": line, "left": left or []} if line else {"asked": False}
        fields = {"src": src, "actor": actor, "skill": skill, "sl": sl, "success": success, "critical": crit,
                  "fumble": fumble, "reroll": False, "roll": roll, "target": target, "offer": offer}
        self.dm.say(text, "roll", user_id=uid, roll=fields if src else None)
        return text

    def queued(self):
        out = []
        while not self.dm.inbox.empty():
            out.append(self.dm.inbox.get_nowait())
        return out

    def work(self):
        for it in self.queued():
            self.dm._work(it)

    def told(self):
        return [e for e in self.dm.state["history"] if e.get("role") == "dm" and e.get("desk") == "roll"]

    def log_lines(self):
        with open(bridge.ROLL_LOG, encoding="utf-8") as f:
            return [json.loads(x) for x in f]

    # -- the brief and the one roll --
    def test_a_brief_is_never_shown_and_the_desk_tells_a_pass(self):
        shown = self.reply()
        self.assertNotIn("roll brief", shown)
        self.assertNotIn("cellar door swings", shown)
        self.assertEqual(self.desk.woken, 1)                       # the reply woke the desk: the player takes seconds
        line = "> Test for Miri: Pick Lock, Challenging"
        text = self.roll(MIRI, "Pick Lock", 23, 40, 1, True, line=line)
        got = self.queued()
        self.assertEqual([g[0] for g in got], ["rolldesk"])
        self.dm._work(got[0])
        self.assertEqual(self.dm.turns, [])                        # no DM turn
        told = self.told()
        self.assertEqual(len(told), 1)
        self.assertIn("dry click", told[0]["text"])
        prompt = self.desk.asked[0]
        self.assertIn("cellar door swings in", prompt)
        self.assertNotIn("pick snaps", prompt)                     # no Fail line on a pass
        for e in self.dm.state["history"]:
            self.assertNotIn("roll brief", str(e.get("text")))
        pre = self.dm._take_prefix()
        self.assertTrue(pre.startswith(RD.TOLD_HEAD))
        self.assertIn(f"- {text}", pre)
        self.assertIn('Told: "The lock gives with a dry click. What does Miri do now?"', pre)
        self.assertEqual(self.dm._take_prefix(), "")               # used up
        rec = self.log_lines()[-1]
        self.assertEqual((rec["did"], rec["sent"]), ("told", [["Pass", "Finds", "Then", "Never"]]))
        with open(bridge.USAGE_LOG, encoding="utf-8") as f:
            use = json.loads(f.readlines()[-1])
        self.assertEqual((use["kind"], use["rolls"]), ("roll:tell", 1))

    def test_a_failure_is_told_and_the_pass_marker_appears_nowhere(self):
        self.reply(REPLY.replace("the lock gives;", "MARKERWORD the lock gives;"))
        self.roll(MIRI, "Pick Lock", 64, 40, -2, False, line="> Test for Miri: Pick Lock, Challenging")
        self.work()
        self.assertNotIn("MARKERWORD", self.desk.asked[0])
        self.assertIn("pick snaps", self.desk.asked[0])
        self.assertNotIn("MARKERWORD", json.dumps(self.dm.state["history"]))

    def test_mine_no_brief_and_a_broken_brief_go_to_the_dm_with_no_desk_call(self):
        for raw in (REPLY.replace("Fail: the pick snaps in the lock with a loud crack", "Fail: mine"),
                    REPLY.split("[roll brief]")[0],
                    "The lock.\n> Test for Miri: Pick Lock\n\n[roll brief]\nthe lock gives\n[/roll brief]"):
            self.dm.turns.clear()
            self.reply(raw)
            self.roll(MIRI, "Pick Lock", 64, 40, -2, False, line="> Test for Miri: Pick Lock, Challenging")
            got = self.queued()
            self.assertEqual([g[0] for g in got], ["roll"], raw)
            self.dm._work(got[0])
            self.assertEqual(self.dm.turns[-1]["kind"], "roll")
        self.assertEqual(self.desk.asked, [])

    def test_a_private_result_goes_in_a_whisper(self):
        self.desk.answer = "Miri goes still for a moment.\n\n[whisper Miri]\nA glint at the window.\n[/whisper]"
        self.reply("A window.\n> Test for Miri: Perception\n\n[roll brief]\nPass: a glint at the window\nFail: nothing\n"
                   "Private: yes\n[/roll brief]")
        self.roll(MIRI, "Perception", 20, 45, 2, True, line="> Test for Miri: Perception")
        self.work()
        self.assertEqual(self.whispers, [(["Miri"], "A glint at the window.")])
        self.assertEqual(self.told(), [])                                   # the bare line never reaches the table
        self.assertNotIn("goes still", json.dumps(self.dm.state["history"]))
        self.assertIn("Private: yes", self.desk.asked[0])
        self.assertEqual(self.dm.roll_told[0]["whispers"], [(["miri"], "A glint at the window.")])
        self.assertEqual(self.dm.roll_told[0]["public"], "")

    # -- several PCs --
    def test_a_test_for_two_waits_for_both_and_is_told_once(self):
        self.desk.answer = "Miri hears boots on the stair.\n\nLambert hears only the rain.\n\nWhat do you do, Miri?"
        self.reply("Footsteps.\n> Test for Miri and Lambert: Perception\n\n[roll brief]\nPass: boots on the stair\n"
                   "Fail: only the rain\n[/roll brief]")
        line = "> Test for Miri and Lambert: Perception"
        self.roll(MIRI, "Perception", 20, 45, 2, True, line=line, left=["lambert"])
        self.assertEqual(self.queued(), [])
        self.assertEqual(self.dm.snapshot()["waiting"]["line"], "waiting for Lambert to roll")
        self.assertTrue(self.dm._held())
        self.roll(LAMBERT, "Perception", 80, 35, -4, False, line=line)
        got = self.queued()
        self.assertEqual([g[0] for g in got], ["rolldesk"])
        self.assertEqual(len(got[0][1]["rolls"]), 2)
        self.dm._work(got[0])
        self.assertEqual(len(self.desk.asked), 1)
        self.assertIn("boots on the stair", self.desk.asked[0])
        self.assertIn("only the rain", self.desk.asked[0])
        self.assertIsNone(self.dm.snapshot()["waiting"])
        self.assertEqual(len(self.told()), 1)
        self.assertEqual(self.dm.turns, [])                                 # no DM turn

    def test_a_telling_for_two_that_names_one_goes_to_the_dm(self):
        self.desk.answer = "Boots on the stair.\n\nWhat do you do, Miri?"
        self.reply("Footsteps.\n> Test for Miri and Lambert: Perception\n\n[roll brief]\nPass: boots on the stair\n"
                   "Fail: only the rain\n[/roll brief]")
        line = "> Test for Miri and Lambert: Perception"
        self.roll(MIRI, "Perception", 20, 45, 2, True, line=line, left=["lambert"])
        self.roll(LAMBERT, "Perception", 80, 35, -4, False, line=line)
        self.work()
        self.work()
        self.assertEqual(self.told(), [])
        self.assertEqual([t["kind"] for t in self.dm.turns], ["roll"])
        self.assertIn("Lambert not named", self.log_lines()[-1]["did"])

    def test_one_silent_pc_ends_the_wait_after_wait_seconds(self):
        self.reply("> Test for everyone: Perception\n\n[roll brief]\nPass: boots\nFail: rain\n[/roll brief]")
        self.roll(MIRI, "Perception", 20, 45, 2, True, line="> Test for everyone: Perception")
        self.assertEqual(self.queued(), [])                        # Lambert is logged in too, and Gundrik on the GM login
        self.dm._roll_tick(time.time() + 30)
        self.assertEqual(self.queued(), [])
        self.dm._roll_tick(time.time() + 91)
        got = self.queued()
        self.assertEqual([g[0] for g in got], ["rolldesk"])
        self.assertEqual(len(got[0][1]["rolls"]), 1)
        self.dm._work(got[0])
        self.assertIn("did not roll: tell Miri's result alone", self.desk.asked[-1])     # PC step 2: "her line is missing"
        self.assertIn("Lambert", self.desk.asked[-1].split("did not roll")[0])
        self.assertIn("Tell the table these results now", self.log_lines()[-1]["prompt"])
        # the fake desk's answer names Miri only in its question: in a test for several, that goes to the DM
        self.assertIn("Miri not named in a telling for several PCs", self.log_lines()[-1]["did"])

    def test_a_typed_line_ends_the_wait_and_the_results_go_first(self):
        self.reply("> Test for Miri and Lambert: Perception\n\n[roll brief]\nPass: boots\nFail: rain\n[/roll brief]")
        self.roll(MIRI, "Perception", 20, 45, 2, True, line="> Test for Miri and Lambert: Perception")
        self.dm.say("[As Lambert, played by Riki] I keep watch.", "player", user_id="uB")
        got = self.queued()
        self.assertEqual(got[0][0], "rolldesk")

    def test_never_half_and_half(self):
        self.reply("> Test for Miri and Lambert: Perception\n\n[roll brief]\nPass: boots\nFail: mine\n[/roll brief]")
        line = "> Test for Miri and Lambert: Perception"
        self.roll(MIRI, "Perception", 20, 45, 2, True, line=line, left=["lambert"])
        self.roll(LAMBERT, "Perception", 80, 35, -4, False, line=line)
        got = self.queued()
        self.assertEqual([g[0] for g in got], ["batch"])
        self.dm._work(got[0])
        self.assertEqual((self.dm.turns[-1]["kind"], self.dm.turns[-1]["lines"]), ("roll", 2))
        self.assertEqual(self.desk.asked, [])
        self.assertEqual(self.told(), [])

    # -- unasked --
    def test_an_unasked_roll_makes_no_turn_one_post_and_a_digest_fact(self):
        self.roll(MIRI, "Perception", 20, 45, 2, True)
        self.roll(MIRI, "Perception", 30, 45, 1, True)
        self.assertEqual(self.queued(), [])
        posts = [c for c in bridge.CHORES.items if c["kind"] == "post"]
        self.assertEqual(len(posts), 1)                            # once in ten minutes
        self.assertEqual(posts[0]["args"]["whisper"], ["uA"])
        self.assertIn("Miri", posts[0]["args"]["text"])
        lines = [e["line"] for e in self.dm.events if e.get("kind") == "help"]
        self.assertEqual(lines[0], "Miri rolled Perception unasked: 20 against 45, +2 SL.")
        self.assertIn("unasked", W.render_digest(self.dm.events))

    def test_the_guards_send_an_unasked_roll_to_the_dm(self):
        self.reply("> Test for Lambert: Climb\n\nThe wall is slick.")      # a test line asked for some roll
        self.roll(MIRI, "Perception", 20, 45, 2, True)
        self.assertEqual([g[0] for g in self.queued()], ["roll"])
        self.dm.roll_tests, self.dm.roll_last_dm = [], "Maybe a Perception check would help here."
        self.roll(MIRI, "Perception", 20, 45, 2, True)
        self.assertEqual([g[0] for g in self.queued()], ["roll"])
        self.dm.roll_last_dm = "The rain falls."
        bridge.HAND_SEEN["t"] = 0
        bridge.CHORES.polled = None
        self.roll(MIRI, "Perception", 20, 45, 2, True)
        self.assertEqual([g[0] for g in self.queued()], ["roll"])  # no table window to post Table help

    # -- today's path --
    def test_no_fields_a_world_roll_the_switch_on_sonnet_and_a_fight_are_todays_turn(self):
        self.reply()
        line = "> Test for Miri: Pick Lock, Challenging"
        self.roll(MIRI, "Pick Lock", 23, 40, 1, True, line=line, src=None)
        self.dm.say("Miri Starling rolled 1d10 for the road's luck: 7", "roll", user_id="uA",
                    roll={"src": "world"})
        bridge.TABLE["combat"] = True
        self.roll(MIRI, "Pick Lock", 23, 40, 1, True, line=line)
        bridge.TABLE["combat"] = False
        self.config(tutorial="sonnet")
        self.roll(MIRI, "Pick Lock", 23, 40, 1, True, line=line)
        self.assertEqual([g[0] for g in self.queued()], ["roll"] * 4)
        self.assertFalse(self.dm._roll_tell_dm())                  # nothing is said to the DM either
        self.assertEqual(self.desk.asked, [])

    def test_the_tests_switch_holds_a_mode_with_the_dm_and_never_turns_one_on(self):
        self.assertTrue(bridge.roll_hold({"mode": "tutorial", "set": "sonnet", "seconds": 60})["ok"])
        self.assertFalse(self.dm.roll_desk_on())
        self.assertFalse(bridge.roll_hold({"mode": "campaign", "set": "haiku", "seconds": 60})["ok"])
        self.assertTrue(bridge.roll_hold({"mode": "tutorial", "seconds": 0})["ok"])
        self.assertTrue(self.dm.roll_desk_on())
        self.assertEqual(bridge.roll_hold({"mode": "tutorial", "wait": 10, "seconds": 60})["held"], {"wait": 10})
        self.assertEqual(self.dm.roll_cfg()["wait"], 10.0)

    def test_the_on_line_is_said_once_a_conversation(self):
        self.assertTrue(self.dm._roll_tell_dm())
        with self.dm.lock:
            self.dm._roll_said()
        self.assertEqual(self.dm.state["roll_said_for"], "s1")
        self.assertFalse(self.dm._roll_tell_dm())
        self.dm.state["session_id"] = "s2"
        self.assertTrue(self.dm._roll_tell_dm())

    # -- failures are the DM's --
    def test_a_hand_back_a_refusal_an_error_and_the_cap_reach_the_dm(self):
        for setup in (lambda: setattr(self.desk, "answer", "> Desk: to the DM the player asked a question"),
                      lambda: setattr(self.desk, "answer", "Desk: to the DM the player asked a question"),
                      lambda: setattr(self.desk, "answer", "It opens.\n> Test for Miri: Climb"),
                      lambda: setattr(self.desk, "err", "slower than 12 s"),
                      lambda: setattr(self.desk, "cap", True)):
            self.desk.answer, self.desk.err, self.desk.cap = "fine", None, False
            setup()
            self.dm.turns.clear()
            self.dm.prefix = []
            self.reply()
            self.roll(MIRI, "Pick Lock", 23, 40, 1, True, line="> Test for Miri: Pick Lock, Challenging")
            self.work()
            self.assertEqual(self.dm.turns[-1]["kind"], "roll")
            self.assertIn(RD.NOTHING_TOLD, self.dm.prefix)
            self.assertEqual(self.told(), [])

    def test_a_reroll_of_a_told_test_is_told_again(self):
        self.reply()
        line = "> Test for Miri: Pick Lock, Challenging"
        self.roll(MIRI, "Pick Lock", 64, 40, -2, False, line=line)
        self.work()
        self.roll(MIRI, "Pick Lock", 23, 40, 1, True)              # Fortune: the panel's offer is gone
        got = self.queued()
        self.assertEqual([g[0] for g in got], ["rolldesk"])
        self.assertTrue(got[0][1]["reroll"])
        self.dm._work(got[0])
        self.assertIn("reroll", self.desk.asked[-1])
        self.assertIn("cellar door swings", self.desk.asked[-1])
        self.assertEqual(len(self.told()), 2)

    def test_a_roll_while_a_turn_runs_waits_for_its_end(self):
        self.dm.busy = True
        self.roll(MIRI, "Pick Lock", 23, 40, 1, True, line="> Test for Miri: Pick Lock, Challenging")
        self.assertEqual(self.queued(), [])
        self.dm._roll_reply(REPLY)                                 # the turn's reply asked for it
        self.dm._begin_turn("player", None)
        self.dm._end_turn("player", bridge.cfg())
        self.assertEqual([g[0] for g in self.queued()], ["rolldesk"])

    def test_a_reply_with_no_story_keeps_the_open_test(self):
        self.reply()
        self.dm._roll_reply("> (OOC) Pick Lock is a Dexterity skill.")
        self.assertEqual(len(self.dm.roll_tests), 1)
        self.dm._roll_reply("The rain goes on.")
        self.assertEqual(self.dm.roll_tests, [])
        self.roll(MIRI, "Pick Lock", 23, 40, 1, True)              # a late roll of the closed test: the DM's
        self.assertEqual([g[0] for g in self.queued()], ["roll"])

    # -- the code review's cases (2026-11-25) --
    def test_a_test_is_released_once_when_the_wait_and_a_typed_line_race(self):
        self.reply(BRIEF2)
        self.roll(MIRI, "Perception", 20, 45, 2, True, line="> Test for Miri and Lambert: Perception", left=["lambert"])
        t = self.dm.roll_tests[0]
        self.dm._roll_release(t, "waited 90 s")
        self.dm._roll_release(t, "a line was typed")               # another thread had picked it as due too
        self.assertEqual([g[0] for g in self.queued()], ["rolldesk"])

    def test_a_roll_parked_during_a_failed_telling_goes_to_the_dm_too(self):
        line = "> Test for Miri and Lambert: Perception"
        self.reply(BRIEF2)
        self.roll(MIRI, "Perception", 20, 45, 2, True, line=line, left=["lambert"])
        self.dm._roll_tick(time.time() + 91)                       # Lambert is slow: Miri's result goes on alone
        got = self.queued()
        self.desk.err = "slower than 12 s"
        ask = self.desk.ask

        def late(text, timeout):                                   # Lambert rolls while the desk is telling
            self.roll(LAMBERT, "Perception", 80, 35, -4, False, line=line)
            return ask(text, timeout)
        self.desk.ask = late
        self.dm._work(got[0])
        self.assertEqual(len(self.desk.asked), 1)
        self.assertEqual(self.dm.turns[-1]["kind"], "roll")       # Miri's result: the DM's
        self.assertEqual([g[0] for g in self.queued()], ["roll"])  # Lambert's: the DM's too, never a telling
        self.assertEqual(self.told(), [])

    def test_everyone_waits_for_a_pc_played_from_a_gm_window_and_for_all_when_hand_is_stale(self):
        line = "> Test for everyone: Perception"
        brief = line + "\n\n[roll brief]\nPass: boots\nFail: rain\n[/roll brief]"
        self.reply(brief)
        self.roll(MIRI, "Perception", 20, 45, 2, True, line=line)
        self.roll(LAMBERT, "Perception", 30, 45, 1, True, line=line)
        self.assertEqual(self.queued(), [])
        self.assertEqual(self.dm.snapshot()["waiting"]["for"], ["Gundrik"])
        self.roll(GUNDRIK, "Perception", 40, 45, 0, True, line=line)
        got = self.queued()
        self.assertEqual(([g[0] for g in got], len(got[0][1]["rolls"])), (["rolldesk"], 3))
        st = bridge.HAND_STATE["tutorial"]
        st["t"] = time.time() - bridge.HAND_STATE_SECONDS - 1     # hand.js gone quiet: every PC it last named
        for u in st["users"]:
            u["active"] = False
        self.reply(brief)
        self.roll(MIRI, "Perception", 20, 45, 2, True, line=line)
        self.assertEqual(self.queued(), [])
        self.assertEqual(sorted(self.dm.snapshot()["waiting"]["for"]), ["Gundrik", "Lambert"])

    def test_table_chat_held_for_the_digest_does_not_end_the_wait(self):
        self.reply(BRIEF2)
        self.roll(MIRI, "Perception", 20, 45, 2, True, line="> Test for Miri and Lambert: Perception", left=["lambert"])
        self.dm._hold_chat("Sable", "ok rolling next")             # the chat screen held it: never the DM's
        self.assertEqual(self.queued(), [])
        self.assertTrue(self.dm._roll_waiting())
        self.dm._to_dm(("player", "[As Lambert, played by Riki] I wait."), user_id="uB")
        self.assertEqual(self.queued()[0][0], "rolldesk")         # a line on its way to the DM ends it, first

    def test_a_reply_that_is_only_a_whisper_keeps_the_open_test(self):
        self.reply()
        self.dm._roll_reply("[whisper Lambert] The coin is false; nobody else saw. [/whisper]")
        self.assertEqual(len(self.dm.roll_tests), 1)

    def test_the_desk_sees_no_hidden_token_and_refuses_any_pcs_voice_tag(self):
        now = time.time()
        self.dm.events += [{"kind": "move", "token": "Cultist", "hidden": True, "gm": True, "by": "Dustin", "from": [0, 0],
                            "to": [600, 0], "dist": 600, "t": now},
                           {"kind": "move", "token": "Miri Starling", "pc": True, "by": "Sable", "from": [0, 0],
                            "to": [300, 0], "dist": 300, "t": now}]
        bridge.TABLE["views"] = {"Jorek Halm": "[In view of Jorek Halm, from the stair]\nthe yard"}
        self.desk.answer = 'The lock gives.\n{Jorek} "Well done."'
        self.reply()
        self.roll(MIRI, "Pick Lock", 23, 40, 1, True, line="> Test for Miri: Pick Lock, Challenging")
        self.work()
        self.assertNotIn("Cultist", self.desk.asked[0])
        self.assertIn("Miri Starling", self.desk.asked[0])
        self.assertEqual(self.told(), [])                          # Jorek has no login, still a PC: refused
        self.assertEqual(self.dm.turns[-1]["kind"], "roll")

    def test_nothing_told_never_waits_on_the_prefix_while_a_fight_desk_runs(self):
        self.reply()
        self.roll(MIRI, "Pick Lock", 23, 40, 1, True, line="> Test for Miri: Pick Lock, Challenging")
        got = self.queued()
        self.dm.prefix = []
        self.dm.desk = types.SimpleNamespace()                     # a fight started before the telling ran
        self.dm._one = lambda item, held=None: None
        self.dm._roll_tell(got[0][1])
        self.assertNotIn(RD.NOTHING_TOLD, self.dm.prefix)

    def test_the_bridge_says_where_things_stand(self):
        self.reply()
        st = bridge.roll_status()
        self.assertTrue(st["ok"])
        self.assertEqual(st["config"]["rolls"]["tutorial"], "haiku")
        v = self.dm.roll_view()
        self.assertEqual((v["on"], v["tests"][0]["skill"], v["tests"][0]["brief"]), (True, "Pick Lock", True))


# ---------- the GM guide reread (#87, 2026-12-03) ----------
class TestGMGuideLines(unittest.TestCase):
    NEW = ["- **The easy way is unclean.**", "- **Give with one hand", "- **A win gets its moment.**", "- **Doomings.**"]

    def test_the_desk_and_the_nudge_copy_the_four_lines_and_the_shipped_list_matches(self):
        self.assertEqual(RD.load_config(RD.CONFIG)["sections"], RD.SECTIONS)
        for entry in self.NEW:
            self.assertIn(entry, RD.SECTIONS)
        text, missing = RD.system_text(sections=RD.SECTIONS)
        self.assertEqual(missing, [])
        for want in ("The easy way is unclean.", "Give with one hand", "A win gets its moment.", "Doomings."):
            self.assertIn(want, text)

    def test_the_copied_text_grew_by_at_most_1_kb(self):
        with open(RD.GUIDE, encoding="utf-8") as f:
            guide = f.read()
        old = [s for s in RD.SECTIONS if s not in self.NEW]
        grew = len(RD.FD.cut(guide, RD.SECTIONS)[0].encode()) - len(RD.FD.cut(guide, old)[0].encode())
        self.assertLessEqual(grew, 1024, grew)


if __name__ == "__main__":
    unittest.main()
