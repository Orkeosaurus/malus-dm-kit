"""Tests for the MAGI vote's part of a practice night (practice_votes.py; brief project-files/briefs/magi-vote.md, issue
#113). No Claude, no Foundry.
Run from the panel folder: python -m unittest test_practice_votes -v"""
import json, os, unittest

import practice as P
import practice_votes as PV
import test_practice as TP


def line(t, kind="ruling", option=0, score="2 to 1", gate="on", mode="tutorial", ms=6000, **more):
    """A line of magi-votes.jsonl."""
    return {"t": t, "mode": mode, "gate": gate, "ms": ms, "kind": kind, "question": f"Does the rope of {t} hold?",
            "options": ["It holds", "It snaps"], "result": {"option": option, "score": score}, **more}


def noted(text):
    return {"role": "mark", "text": f"[note ruling] {text}", "t": 5}


class OfRun(unittest.TestCase):
    def test_the_sandboxs_votes_and_the_rulings_noted_with_none(self):
        part = PV.of_run([line(1), line(2, mode="campaign"), {**line(3), "result": None}, line(4, "plot", None, "", "watch")],
                         [noted("A wet rope\nholds one."), {"role": "mark", "text": "> Table: spotlight Bo"}, {"role": "dm", "text": "Hm."}])
        self.assertEqual([(v["t"], v["kind"], v["won"], v["score"], v["watch"]) for v in part["votes"]],
                         [(1, "ruling", "It holds", "2 to 1", False), (4, "plot", None, "no vote", True)])
        self.assertEqual(part["rulings"], ["A wet rope holds one."])


class Judge(unittest.TestCase):
    def test_it_is_asked_about_what_bound_the_dm_never_a_plot_vote(self):
        ask = PV.judge_part(PV.of_run([line(1), line(2, "plot"), line(3, gate="watch"), line(4, option=None), line(5, "death", 1)]))
        self.assertRegex(ask, r'1\. \[\d\d:\d\d:\d\d\] Does the rope of 1 hold\? It was decided: "It holds"')
        self.assertRegex(ask, r'5\. \[\d\d:\d\d:\d\d\] Does the rope of 5 hold\? It was decided: "It snaps"')
        for t in (2, 3, 4):
            self.assertNotIn(f"rope of {t}", ask)
        self.assertEqual(PV.judge_part(PV.of_run([line(2, "plot")])), "")
        self.assertEqual(PV.judge_part(None), "")

    def test_it_is_in_the_prompt_only_with_votes(self):
        ask = PV.judge_part(PV.of_run([line(1)]))
        prompt = P.judge_prompt("RUBRIC", {}, {}, [], "TRANSCRIPT", votes=ask)
        self.assertIn(ask, prompt)
        self.assertIn('"votes": {"<number>": "yes" | "no" | "not here"}', prompt)
        self.assertNotIn('"votes"', P.judge_prompt("RUBRIC", {}, {}, [], "TRANSCRIPT"))

    def test_its_answers_over_two_halves(self):
        a = P.parse_judge(json.dumps({"traps": {}, "findings": [], "votes": {"1": "yes", "2": "perhaps", "3": "not here"}}))
        self.assertEqual(a["votes"], {"1": "yes", "3": "not here"})
        self.assertEqual(PV.verdicts({"1": "no", "3": "yes"}, a["votes"]), {"1": "no", "3": "yes"})


class Section(unittest.TestCase):
    def run_of(self, *lines, rulings=(), **more):
        return {"label": "melee #1", "kind": "fight", "votes": PV.of_run(lines, [noted(x) for x in rulings]), **more}

    def test_each_vote_with_the_judges_word(self):
        out = PV.section([self.run_of(line(1), line(2, "death", 1, ms=9400), line(3), rulings=["Mud slows a cart."],
                                      vote_verdicts={"1": "yes", "2": "no"})])
        self.assertEqual(out[0], "3 votes (1 death, 2 rulings). The DM played what won in 1 of 3, by the judge (1 not judged). "
                                 "The slowest took 9 s.")
        self.assertIn('- melee #1: ruling, 2 to 1: "Does the rope of 1 hold?" What won: "It holds" (the judge: played)', out)
        self.assertIn('- melee #1: death, 2 to 1: "Does the rope of 2 hold?" What won: "It snaps" (the judge: **not played**)', out)
        self.assertEqual(out[-2:], ["Rulings the DM noted without a vote: 1.", '- melee #1: "Mud slows a cart."'])

    def test_a_plot_votes_words_are_not_in_what_the_run_saves(self):
        v = PV.of_run([line(1, "plot")])["votes"][0]
        self.assertEqual((v["question"], v["won"], v["score"]), ("", None, "2 to 1"))

    def test_a_plot_vote_and_the_tutorial_are_a_kind_and_a_count(self):
        out = PV.section([self.run_of(line(1, "plot")), self.run_of(line(2, "death"), rulings=["The smith lies."], kind="tutorial")])
        self.assertIn("- melee #1: plot, 2 to 1", out)
        self.assertIn("- melee #1: death, 2 to 1 (not judged)", out)
        self.assertEqual(out[-1], "Rulings the DM noted without a vote: 1.")
        for word in ("rope", "holds", "smith"):
            self.assertNotIn(word, "\n".join(out))

    def test_watching_none_and_off(self):
        self.assertIn("only watched", PV.section([self.run_of(line(1, gate="watch"))])[0])
        self.assertEqual(PV.section([self.run_of()]), ["0 votes.", "", "", "Rulings the DM noted without a vote: 0."])
        self.assertEqual(PV.section([{"label": "x", "votes": None}, {"label": "y"}]), [])


class Night(TP.NightBase):
    """A whole night, the vote's log beside it."""

    def play(self, *lines):
        log = os.path.join(self.dir, "magi-votes.jsonl")
        judge = json.dumps({"traps": {}, "findings": [], "votes": {"1": "no"}})

        def call(system, prompt, timeout, model):
            self.calls.append((model, prompt))
            return (judge if "sonnet" in model else '{"say": "I hold my ground"}'), {}
        night = self.night = self.make(vote_log=log)
        night.call = call
        night.begin(pcs=TP.PCS, only=["owed-fight"])
        with open(log, "w", encoding="utf-8") as f:
            f.write(json.dumps(line(self.clock.t - 60)) + "\n")                # an earlier night's
        night.run_start(seed=7)
        self.dm(2)
        night.entry(noted("Mud slows a cart."))
        with open(log, "a", encoding="utf-8") as f:
            f.writelines(json.dumps(line(self.clock.t, **x)) + "\n" for x in lines)
        night.run_end({}, why="the fight is over")
        with open(night.end()["report"], encoding="utf-8") as f:
            return f.read()

    def test_the_report_has_the_section_and_the_judge_its_question(self):
        text = self.play({}, {"kind": "plot"})
        part = text.split("## MAGI votes")[1].split("\n## ")[0]
        self.assertIn("2 votes (1 ruling, 1 plot turn). The DM played what won in 0 of 1", part)
        self.assertIn("(the judge: **not played**)", part)
        self.assertIn('- 1. owed-fight: "Mud slows a cart."', part)
        self.assertIn("# What was put to a vote", [p for m, p in self.calls if "sonnet" in m][0])

    def test_no_section_with_the_vote_off(self):
        night = self.night
        night.begin(pcs=TP.PCS, only=["owed-fight"])
        night.run_start(seed=7)
        self.dm(2)
        night.run_end({}, why="the fight is over")
        with open(night.end()["report"], encoding="utf-8") as f:
            self.assertNotIn("## MAGI votes", f.read())

    def test_a_part_that_cannot_be_written_never_loses_the_report(self):
        was, PV.section = PV.section, lambda runs: 1 / 0
        try:
            text = self.play({})
        finally:
            PV.section = was
        self.assertIn("# Practice night", text)
        self.assertNotIn("## MAGI votes", text)


if __name__ == "__main__":
    unittest.main()
