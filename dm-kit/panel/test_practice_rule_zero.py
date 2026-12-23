"""Tests for the Rule Zero check's part of a practice night (practice_rule_zero.py; brief
project-files/briefs/rule-zero-check.md, issue #127). No Claude, no Foundry.
Run from the panel folder: python -m unittest test_practice_rule_zero -v"""
import json, os, unittest

import practice as P
import practice_rule_zero as PRZ
import test_practice as TP
import test_practice_tutorial as TPT

CUT = {"kind": "acts", "who": "Marten", "before": "Marten leans on the bar.", "after": ""}
HALF = {"kind": "moves", "who": "Ysolde", "before": "The rain falls as Ysolde walks in.", "after": "The rain falls."}


def line(t, did="read", cuts=(), gate="cut", mode="tutorial", what="reply"):
    """A line of rule-zero.log."""
    return {"t": t, "mode": mode, "gate": gate, "what": what, "did": did, "ms": 800, **({"cuts": list(cuts)} if cuts else {})}


class OfRun(unittest.TestCase):
    def test_what_the_check_did_in_a_run(self):
        r = PRZ.of_run([line(1), line(2, "cut", [CUT, HALF]), line(3, "not read"), line(4, "no call"),
                        line(5, "cut", [CUT], what="whisper"), line(6, "cut", [CUT], what="blow lines"),
                        line(7, "cut", [CUT], mode="campaign")])
        self.assertEqual((r["read"], r["cut"], r["not_read"], r["watch"]), (3, 2, 1, False))
        self.assertEqual([(c["t"], c["what"], c["before"]) for c in r["cuts"]],
                         [(2, "reply", CUT["before"]), (2, "reply", HALF["before"]), (5, "whisper", CUT["before"])])

    def test_none_when_the_check_was_off(self):
        self.assertIsNone(PRZ.of_run([]))
        self.assertIsNone(PRZ.of_run([line(7, mode="campaign")]))


class Judge(unittest.TestCase):
    def test_the_question_numbers_each_cut_with_its_words(self):
        part = PRZ.of_run([line(2, "cut", [CUT, HALF])])
        ask = PRZ.judge_part(part)
        self.assertRegex(ask, r'1\. \[\d\d:\d\d:\d\d\] in a reply \(acts\): "Marten leans on the bar\."; nothing was left of it')
        self.assertIn('2. ', ask)
        self.assertIn('what was left of it: "The rain falls."', ask)
        self.assertIn("without these", ask)
        self.assertIn("only watched", PRZ.judge_part({**part, "watch": True}))
        self.assertEqual(PRZ.judge_part(PRZ.of_run([line(1)])), "")
        self.assertEqual(PRZ.judge_part(None), "")

    def test_it_is_in_the_prompt_only_with_cuts(self):
        ask = PRZ.judge_part(PRZ.of_run([line(2, "cut", [CUT])]))
        prompt = P.judge_prompt("RUBRIC", {}, {}, [], "TRANSCRIPT", cuts=ask)
        self.assertIn(ask, prompt)
        self.assertIn('"cuts": {"<number>": "right" | "wrong" | "not here"}', prompt)
        self.assertNotIn('"cuts"', P.judge_prompt("RUBRIC", {}, {}, [], "TRANSCRIPT"))

    def test_its_answers_over_two_halves(self):
        a = P.parse_judge(json.dumps({"traps": {}, "findings": [], "cuts": {"1": "right", "2": "maybe", "x": "wrong", "3": "not here"}}))
        self.assertEqual(a["cuts"], {"1": "right", "3": "not here"})
        self.assertEqual(PRZ.verdicts({"1": "not here", "3": "wrong"}, a["cuts"]), {"1": "right", "3": "wrong"})
        self.assertEqual(P.parse_judge(json.dumps({"findings": []}))["cuts"], {})
        self.assertEqual(PRZ.verdicts(["right"]), {})


class Section(unittest.TestCase):
    def run_of(self, *lines, **more):
        return {"label": "melee #1", "kind": "fight", "rule_zero": PRZ.of_run(lines), **more}

    def test_each_cut_with_its_words_and_the_verdict(self):
        out = PRZ.section([self.run_of(line(1), line(2, "cut", [CUT, HALF]), line(3, "not read"),
                                       cut_verdicts={"1": "right", "2": "wrong"})])
        self.assertIn("It read 2 replies and whispers, cut 1 and could not read 1 in time. Wrong cuts by the judge: 1.", out[0])
        self.assertIn('- melee #1: (acts) "Marten leans on the bar." became nothing (the judge: right)', out)
        self.assertIn('- melee #1: (moves) "The rain falls as Ysolde walks in." became "The rain falls." (the judge: **wrong**)', out)

    def test_watching_no_cut_and_no_verdict(self):
        out = PRZ.section([self.run_of(line(1, "cut", [CUT], gate="watch"))])
        self.assertIn("would have cut 1", out[0])
        self.assertIn("(1 not judged)", out[0])
        self.assertIn("the table saw every word", out[0])
        self.assertIn("No cut.", PRZ.section([self.run_of(line(1))]))
        self.assertEqual(PRZ.section([{"label": "x", "rule_zero": None}, {"label": "y"}]), [])

    def test_a_tutorial_run_names_the_lesson_and_the_kind_never_a_word(self):
        st = TPT.status(TPT.record(taught={"talk": {"Bo": TPT.mark(10, 1)}}))
        out = "\n".join(PRZ.section([self.run_of(line(2, "cut", [HALF]), line(20, "cut", [CUT]), kind="tutorial", tutorial=st)], TPT.T))
        self.assertIn("- melee #1: before any lesson: moves (not judged)", out)
        self.assertIn("- melee #1: lesson talk: acts (not judged)", out)
        for word in ("Marten", "Ysolde", "leans", "rain"):
            self.assertNotIn(word, out)


class Night(TP.NightBase):
    """A whole night, the check's log beside it."""

    def make(self, **kw):
        self.judge = TP.judge_answer()
        self.log = os.path.join(self.dir, "rule-zero.log")

        def call(system, prompt, timeout, model):
            self.calls.append((model, prompt))
            return (self.judge if "sonnet" in model else '{"say": "I hold my ground"}'), {}
        night = super().make(rule_zero_log=self.log, **kw)
        night.call = call
        return night

    def wrote(self, *lines):
        with open(self.log, "a", encoding="utf-8") as f:
            f.writelines(json.dumps(x) + "\n" for x in lines)

    def play(self):
        self.judge = json.dumps({"traps": {}, "findings": [], "cuts": {"1": "wrong"}})
        self.night.begin(pcs=TP.PCS, only=["owed-fight"])
        self.wrote(line(self.clock.t - 60, "cut", [HALF]))                     # an earlier night's
        self.night.run_start(seed=7)
        self.dm(2)
        self.wrote(line(self.clock.t, "cut", [CUT]), line(self.clock.t))
        self.night.run_end({}, why="the fight is over")
        with open(self.night.end()["report"], encoding="utf-8") as f:
            return f.read()

    def test_the_report_has_the_section_and_the_judge_its_question(self):
        text = self.play()
        part = text.split("## Rule Zero check")[1].split("\n## ")[0]
        self.assertIn("It read 2 replies and whispers, cut 1 and could not read 0 in time. Wrong cuts by the judge: 1.", part)
        self.assertIn('"Marten leans on the bar." became nothing (the judge: **wrong**)', part)
        self.assertNotIn("Ysolde walks in", text)
        asked = [p for m, p in self.calls if "sonnet" in m]
        self.assertIn("# What the Rule Zero check cut", asked[0])

    def test_no_section_with_the_check_off(self):
        self.wrote = lambda *a: None
        self.assertNotIn("Rule Zero check", self.play())

    def test_a_part_that_cannot_be_written_never_loses_the_report(self):
        was, PRZ.section = PRZ.section, lambda runs, T=None: 1 / 0
        try:
            text = self.play()
        finally:
            PRZ.section = was
        self.assertIn("# Practice night", text)
        self.assertNotIn("## Rule Zero check", text)


if __name__ == "__main__":
    unittest.main()
