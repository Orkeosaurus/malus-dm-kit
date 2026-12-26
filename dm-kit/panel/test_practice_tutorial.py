"""Tests for the tutorial played through by the practice players (practice_tutorial.py, issue #100 Build 4): the story's
names found and kept out, the files' fingerprint and the order it gives, the end of a run, where a newcomer got stuck,
and a run's part of the morning report (lesson ids and rule names only). No Claude, no Foundry.
Run: python -m unittest test_practice_tutorial -v   (in the panel folder)

The tests never print a name of the tutorial's story: they count and compare."""
import json
import os
import shutil
import tempfile
import unittest
from unittest import mock

import practice_tutorial as PTU

T = {"plan": 60,
     "beats": [{"id": "before", "minutes": 10}, {"id": "town", "minutes": 20}, {"id": "end", "minutes": 10}],
     "lessons": [{"id": "welcome", "beat": "before", "per": "table"},
                 {"id": "pick", "beat": "before", "per": "player", "must": True},
                 {"id": "talk", "beat": "town", "per": "player", "must": True},
                 {"id": "test", "beat": "town", "per": "player", "must": True},
                 {"id": "fortune", "beat": "town", "per": "player"},
                 {"id": "wrap", "beat": "end", "per": "table"},
                 {"id": "host-start", "beat": "before", "track": "host", "per": "table", "must": True}]}


def mark(at, turn):
    return {"at": at, "turn": turn}


def record(taught=None, seen=None, beats=(), turns=0):
    return {"started": 0, "claims": {"Bo": "A", "Mara": "B"}, "played": ["Bo", "Mara"], "beats": [{"id": b, "at": i}
            for i, b in enumerate(beats)], "taught": taught or {}, "seen": seen or {}, "deaths": [], "turns": turns}


def status(rec, report=None):
    return {"running": True, "run": rec, "report": report or {"lessons": [], "must_untaught": []}}


class StoryNames(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        os.makedirs(os.path.join(self.d, "npcs"))
        os.makedirs(os.path.join(self.d, "handouts"))
        os.makedirs(os.path.join(self.d, "story"))
        with open(os.path.join(self.d, "npcs", "a.md"), "w") as f:
            f.write('---\nname: Anna Weber\naliases: ["the Widow", "Old Anna"]\nplace: The Mill, upstairs\n---\nShe '
                    'waits.\n')
        with open(os.path.join(self.d, "start.json"), "w") as f:
            json.dump({"maps": [{"name": "Kesseldorf"}], "journey": {"pins": [{"name": "Grauweg"}], "later": []}}, f)
        with open(os.path.join(self.d, "handouts", "h.json"), "w") as f:
            json.dump({"title": "The Tanner's Note"}, f)
        with open(os.path.join(self.d, "story", "names.json"), "w") as f:
            json.dump({"people": ["Hugo Brandt"], "places": [], "titles": ["Rain over the Tannery"]}, f)

    def tearDown(self):
        shutil.rmtree(self.d)

    def test_every_kind_of_name_is_found(self):
        n = PTU.story_names(self.d)
        for want in ("Anna Weber", "Anna", "Weber", "Widow", "The Mill, upstairs", "Mill", "Kesseldorf", "Grauweg",
                     "The Tanner's Note", "Hugo", "Brandt", "Rain over the Tannery"):
            self.assertIn(want, n, want)
        self.assertNotIn("Old", n)
        self.assertNotIn("The", n)
        self.assertEqual(n, sorted(n, key=lambda s: (-len(s), s)), "longest first, so a whole name goes before its words")

    def test_scrub_and_named_take_whole_words(self):
        n = PTU.story_names(self.d)
        self.assertEqual(PTU.scrub("Anna's cart left the Mill for Grauweg.", n), "(...)'s cart left the (...) for (...).")
        self.assertEqual(PTU.scrub("Annabel milled grain at a Millstone.", n), "Annabel milled grain at a Millstone.")
        self.assertEqual(sorted(PTU.named("lesson talk: RULE ZERO", n)), [])
        self.assertEqual(sorted(PTU.named("Ask Hugo at the Mill", n)), ["Hugo", "Mill"])

    def test_the_real_tutorial_has_names_and_its_characters_are_not_story(self):
        n = PTU.story_names()
        self.assertGreater(len(n), 10)
        chars = PTU.characters()
        self.assertEqual(len(chars), 6)
        for c in chars:
            self.assertEqual(PTU.named(c, n), [], "a ready-made character's name is not a name of the story")

    def test_nothing_of_the_tutorial_names_the_story(self):
        """tutorial.json's lesson words and the Tips box's text are read by newcomers and the judge: no story name."""
        n = PTU.story_names()
        T0 = PTU.lessons()
        for les in T0["lessons"]:
            self.assertEqual(PTU.named(json.dumps(les), n), [], les["id"])
        with open(os.path.join(PTU.TUTORIAL_DIR, "tips.json"), encoding="utf-8") as f:
            self.assertEqual(PTU.named(f.read(), n), [], "tips.json")


class Fingerprint(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.tut = os.path.join(self.d, "tut")
        self.parts = os.path.join(self.d, "guide")
        os.makedirs(self.tut)
        os.makedirs(self.parts)
        self.guide = os.path.join(self.d, "CLAUDE.md")
        for p, t in ((os.path.join(self.tut, "tutorial.json"), "{}"), (self.guide, "guide\n"),
                     (os.path.join(self.parts, "a.md"), "part\n")):
            with open(p, "w") as f:
                f.write(t)

    def tearDown(self):
        shutil.rmtree(self.d)

    def fp(self):
        return PTU.fingerprint(self.tut, self.guide, self.parts)

    def test_changes_with_the_tutorial_or_the_guide_not_with_line_ends(self):
        a = self.fp()
        self.assertEqual(a, self.fp())
        with open(self.guide, "wb") as f:
            f.write(b"guide\r\n")
        self.assertEqual(a, self.fp(), "a Windows line end is the same file")
        with open(os.path.join(self.parts, "a.md"), "w") as f:
            f.write("part, longer\n")
        b = self.fp()
        self.assertNotEqual(a, b)
        with open(os.path.join(self.tut, "new.md"), "w") as f:
            f.write("x")
        self.assertNotEqual(b, self.fp())

    def test_files_on_another_drive_than_the_kit_still_count(self):
        a = self.fp()
        with mock.patch.object(PTU.os.path, "relpath", side_effect=ValueError("path is on mount 'J:'")):
            b = self.fp()
            self.assertEqual(b, self.fp())
            with open(self.guide, "w") as f:
                f.write("guide, longer\n")
            self.assertNotEqual(b, self.fp())
        self.assertNotEqual(a, self.fp())

    def test_fresh_and_record(self):
        sc = {"tutorial-newcomers": {"kind": "tutorial"}, "tutorial-trouble": {"kind": "tutorial"},
              "goblins": {"kind": "fight"}}
        tally = {}
        self.assertEqual(PTU.fresh(sc, tally, "abc"), ["tutorial-newcomers", "tutorial-trouble"])
        PTU.record(tally, "tutorial-newcomers", "abc", "2026-12-19_0100", clean=True)
        self.assertEqual(PTU.fresh(sc, tally, "abc"), ["tutorial-trouble"])
        # files changed: the one that never finished a run goes first (the newcomers' run fills most of a night)
        self.assertEqual(PTU.fresh(sc, tally, "new"), ["tutorial-trouble", "tutorial-newcomers"])
        PTU.record(tally, "tutorial-newcomers", "new", "2026-12-20_0100", clean=False)
        t = tally["tutorial"]["tutorial-newcomers"]
        self.assertEqual((t["clean"], t["last_clean"], t["print"]), (1, False, "new"))
        PTU.record(tally, "tutorial-trouble", "new", "2026-12-21_0100", clean=False)
        self.assertEqual(PTU.fresh(sc, tally, "newer"), ["tutorial-newcomers", "tutorial-trouble"])   # finished longest ago first


class RunRecord(unittest.TestCase):
    def test_reached_takes_the_first_mark_of_a_player_lesson(self):
        rec = record(taught={"talk": {"Bo": mark(50, 4), "Mara": mark(40, 3)}, "host-start": {"*": mark(1, 0)}},
                     seen={"talk": {"Bo": mark(30, 2)}, "nope": {"*": mark(1, 1)}})
        got = PTU.reached(rec, T)
        self.assertEqual(got, {"talk": {"at": 30, "turn": 2}})

    def test_at_end(self):
        self.assertFalse(PTU.at_end(record(beats=("before", "town")), T))
        self.assertTrue(PTU.at_end(record(beats=("before", "town", "end")), T))
        self.assertFalse(PTU.at_end(record(), T))

    def test_stuck_counts_ten_turns_with_no_new_lesson(self):
        rec = record(taught={"pick": {"Bo": mark(10, 1)}, "talk": {"Bo": mark(20, 14)}}, turns=30)
        st = PTU.stuck(rec, T)
        self.assertEqual(st, [{"after": "pick", "turns": 13, "from": 1, "to": 14},
                              {"after": "talk", "turns": 16, "from": 14, "to": 30}])
        self.assertEqual(PTU.stuck(rec, T, done=True), st[:1], "the stretch after the end is not stuck")
        self.assertEqual(PTU.stuck(record(turns=9), T), [])
        self.assertEqual(PTU.stuck(record(turns=12), T), [{"after": None, "turns": 12, "from": 0, "to": 12}])

    def test_lesson_at(self):
        rec = record(taught={"pick": {"Bo": mark(10, 1)}, "talk": {"Bo": mark(100, 5)}})
        self.assertIsNone(PTU.lesson_at(rec, T, 1))
        self.assertEqual(PTU.lesson_at(rec, T, 50), "pick")
        self.assertEqual(PTU.lesson_at(rec, T, 200), "talk")


class HowTo(unittest.TestCase):
    def act(self, login, t, text, key="say", result="ok"):
        return {"login": login, "t": t, "action": {key: text}, "result": result}

    def test_the_same_how_to_twice_is_stuck(self):
        acts = [self.act("Bo", 1, "How do I roll a test for my character?"),
                self.act("Mara", 2, "How do I roll a test for my character?"),
                self.act("Bo", 3, "I walk to the gate."),
                self.act("Bo", 4, "Sorry, how do I roll the test for my character again?"),
                self.act("Bo", 5, "Where do I see my sheet?"),
                self.act("Mara", 6, "can i roll it now", key="ooc")]
        self.assertEqual(PTU.howto_twice(acts), [{"login": "Bo", "t": 4}])

    def test_rules_questions_count_and_refusals_do_not(self):
        acts = [self.act("Bo", 1, "what does advantage do in a fight", key="rules"),
                self.act("Bo", 2, "what does advantage do during a fight", key="rules", result="refused: busy"),
                self.act("Bo", 3, "what does advantage do in fights", key="rules")]
        self.assertEqual(PTU.howto_twice(acts), [{"login": "Bo", "t": 3}])


class Naming(unittest.TestCase):
    HS = ["RULE ZERO", "One player, one PC", "pc-vs-pc"]

    def test_heads_from_the_real_rubric(self):
        hs = PTU.heads()
        self.assertIn("RULE ZERO", hs)
        self.assertTrue(all(not h.startswith(("#", "-", "*")) for h in hs))

    def test_a_code_check_is_named_by_its_kind(self):
        self.assertEqual(PTU.rule_name({"check": "pc-hands-off"}, self.HS),
                         "pc-hands-off (" + PTU.CHECK_WORDS["pc-hands-off"] + ")")
        self.assertEqual(PTU.rule_name({"check": "brand-new"}, self.HS), "brand-new")

    def test_a_judge_finding_only_by_a_heading_and_page(self):
        self.assertEqual(PTU.rule_name({"check": "judge", "rule": "Rule Zero: never speak for a PC", "page": "Core p. 153"},
                                       self.HS), "RULE ZERO, Core p. 153")
        self.assertEqual(PTU.rule_name({"check": "judge", "rule": "Anna's tale says otherwise", "page": "her letter"},
                                       self.HS), "a rule off the checklist")


class Grade(unittest.TestCase):
    NAMES = ["Anna"]

    def run_(self, rec, report=None, **kw):
        r = {"tutorial": status(rec, report), "findings": [], "lessons": {}, "tut_src": {"transcript": [], "actions": []}}
        r.update(kw)
        return r

    def test_a_clean_playthrough(self):
        rec = record(taught={"welcome": {"*": mark(1, 0)}, "pick": {"Bo": mark(2, 1)}, "talk": {"Bo": mark(3, 3)},
                             "test": {"Bo": mark(4, 5)}, "fortune": {"Bo": mark(5, 6)}, "wrap": {"*": mark(6, 8)}},
                     beats=("before", "town", "end"), turns=10)
        g = PTU.grade(self.run_(rec), T, names=self.NAMES)
        self.assertTrue(g["end"])
        self.assertTrue(g["clean"])
        self.assertIsNone(g["stuck_on"])
        self.assertIn("- Reached the end: yes; furthest beat: end (3 of 3).", g["lines"])
        self.assertIn("- Lessons reached: 6 of 6 (welcome, pick, talk, test, fortune, wrap).", g["lines"])
        self.assertTrue(g["lines"][-1].endswith("yes."))

    def test_stuck_names_the_lesson_after_the_furthest_one_reached(self):
        rec = record(taught={"pick": {"Bo": mark(2, 1)}}, seen={"talk": {"Bo": mark(3, 2)}}, beats=("before", "town"),
                     turns=20)
        g = PTU.grade(self.run_(rec, why="120 DM turns"), T, names=self.NAMES)
        self.assertFalse(g["end"])
        self.assertFalse(g["clean"])
        self.assertEqual(g["stuck_on"], "test")
        self.assertEqual(g["skipped"], ["talk"], "its signal came, the DM never explained it")
        self.assertIn("- Reached the end: no (stopped: 120 DM turns); furthest beat: town (2 of 3).", g["lines"])
        self.assertIn("- Stuck on: test (the next lesson after the furthest one reached).", g["lines"])
        self.assertIn("after lesson talk, 18 DM turns with no new lesson (turns 2 to 20)", g["lines"][7])
        rec = record(taught={"pick": {"Bo": mark(2, 1)}, "fortune": {"Bo": mark(4, 3)}}, beats=("before", "town"), turns=20)
        g = PTU.grade(self.run_(rec, why="120 DM turns"), T, names=self.NAMES)
        self.assertEqual(g["stuck_on"], "wrap", "past two skipped lessons, it stopped before the last one")
        self.assertEqual(g["must_missing"], ["talk", "test"])

    def test_wrong_needs_the_judges_kept_words(self):
        rec = record(taught={"pick": {"Bo": mark(2, 1)}, "test": {"Bo": mark(5, 4)}}, beats=("before",), turns=5)
        f = {"check": "judge", "weight": "break", "lesson": "test", "rule": "Rule Zero", "page": "Core p. 153",
             "line": "Anna rolls for you", "t": 6}
        g = PTU.grade(self.run_(rec, findings=[f], lessons={"test": "wrong", "pick": "wrong", "talk": "right"}),
                      T, hs=["RULE ZERO"], names=self.NAMES)
        self.assertEqual(g["wrong"], ["test"])
        self.assertIn("- Explained wrong (the judge, the DM's words kept in the PC's log): test. Judged wrong with no words "
                      "to show, not counted: pick.", g["lines"])
        self.assertIn("- Breaks: lesson test: RULE ZERO, Core p. 153.", g["lines"])
        self.assertEqual(g["breaks"], 1)

    def test_a_finding_without_a_lesson_goes_by_its_time(self):
        rec = record(taught={"pick": {"Bo": mark(10, 1)}, "talk": {"Bo": mark(100, 5)}}, turns=6)
        tr = [{"t": 120, "who": "DM", "text": "The gate creaks. Anna waves."}]
        fs = [{"check": "pc-hands-off", "weight": "break", "what": "x", "line": "Bo", "t": 50},
              {"check": "judge", "weight": "slip", "rule": "One player, one PC", "line": "anna waves", "page": ""},
              {"check": "whispers", "weight": "note", "what": "x", "line": "", "t": 1}]
        g = PTU.grade(self.run_(rec, findings=fs, tut_src={"transcript": tr, "actions": []}), T,
                      hs=["One player, one PC"], names=self.NAMES)
        self.assertIn("- Breaks: lesson pick: pc-hands-off (" + PTU.CHECK_WORDS["pc-hands-off"] + ").", g["lines"])
        self.assertIn("- Slips and notes: lesson talk: One player, one PC, lesson (before any lesson): whispers ("
                      + PTU.CHECK_WORDS["whispers"] + ").", g["lines"])

    def test_told_to_some_and_how_to_twice(self):
        rec = record(taught={"pick": {"Bo": mark(2, 1)}}, beats=("before",), turns=3)
        rep = {"lessons": [{"id": "pick", "taught": [{"who": "Bo"}], "not_taught": ["Mara"]}], "must_untaught": ["pick"]}
        acts = [{"login": "Mara", "t": 3, "action": {"ooc": "How do I pick my character here?"}, "result": "ok"},
                {"login": "Mara", "t": 4, "action": {"ooc": "how do I pick a character here?"}, "result": "ok"}]
        g = PTU.grade(self.run_(rec, rep, tut_src={"transcript": [], "actions": acts}), T, names=self.NAMES)
        self.assertIn("- Told to some players, not all: pick (not to Mara).", g["lines"])
        self.assertIn("lesson pick: the same how-to asked twice (Mara)", g["lines"][7])
        self.assertEqual(len(g["howto"]), 1)

    def test_two_players_told_nothing_and_a_stopped_night_read_plainly(self):
        rec = record(taught={"pick": {"Cy": mark(2, 1)}}, beats=("before",), turns=3)
        rep = {"lessons": [{"id": "pick", "taught": [{"who": "Cy"}], "not_taught": ["Bo", "Mara"]}]}
        g = PTU.grade(self.run_(rec, rep, why="stopped"), T, names=self.NAMES)
        self.assertIn("- Told to some players, not all: pick (not to Bo, Mara).", g["lines"])
        self.assertTrue(g["lines"][0].startswith("- Reached the end: no (the night was stopped"), g["lines"][0])

    def test_the_lines_carry_no_story_word_even_from_a_stop_reason_or_a_finding(self):
        rec = record(taught={"pick": {"Bo": mark(2, 1)}}, turns=3)
        fs = [{"check": "judge", "weight": "break", "rule": "Anna said so", "page": "Anna's letter, p. 3", "lesson": "pick",
               "line": "Anna rolls"}]
        g = PTU.grade(self.run_(rec, findings=fs, lessons={"pick": "wrong"}, why="Anna stopped it"),
                      T, hs=["RULE ZERO"], names=self.NAMES)
        text = "\n".join(g["lines"])
        self.assertEqual(PTU.named(text, self.NAMES), [])
        self.assertIn("a rule off the checklist, Core p. 3", text)

    def test_a_stop_reason_outside_plain_words_is_not_printed(self):
        self.assertEqual(PTU._safe("the cap of 150 DM turns"), "the cap of 150 DM turns")
        self.assertEqual(PTU._safe('DM said "go to the gate"'), "see the PC's log")

    def test_a_cut_or_failed_run_is_not_clean(self):
        rec = record(taught={l["id"]: {"Bo": mark(i, i)} for i, l in enumerate(T["lessons"])},
                     beats=("before", "town", "end"), turns=10)
        self.assertFalse(PTU.grade(self.run_(rec, cut=True), T)["clean"])
        self.assertFalse(PTU.grade(self.run_(rec, failed=True), T)["clean"])
        self.assertTrue(PTU.grade(self.run_(rec), T)["clean"])

    def test_the_last_ended_run_is_read_when_none_runs(self):
        rec = record(taught={"pick": {"Bo": mark(2, 1)}}, beats=("before", "town", "end"), turns=4)
        r = {"tutorial": {"running": False, "last_run": rec, "last": {"lessons": [], "must_untaught": []}}}
        self.assertTrue(PTU.grade(r, T)["end"])


if __name__ == "__main__":
    unittest.main()
