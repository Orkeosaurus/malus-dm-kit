"""Tests for tutorial_run.py, the guided tutorial's run record (issue #101 Build 1).
Run in the panel folder:  python -m unittest test_tutorial_run -v
No Foundry, no files: the record is a dict, the time is passed in."""
import unittest

import tutorial_run as R

T = {
    "plan": 60,
    "beats": [{"id": "before", "minutes": 10, "cut": False}, {"id": "town", "minutes": 20},
              {"id": "cellar", "minutes": 20, "cut": False}, {"id": "end", "minutes": 10}],
    "lessons": [
        {"id": "welcome", "track": "player", "per": "table", "beat": "before", "must": False},
        {"id": "talk", "track": "player", "per": "player", "beat": "town", "must": True},
        {"id": "opposed", "track": "player", "per": "table", "beat": "town", "must": True},
        {"id": "dark", "track": "player", "per": "table", "beat": "cellar", "must": True},
        {"id": "host-steer", "track": "host", "per": "table", "beat": "town", "must": True},
    ],
}
M = 60.0   # a minute in seconds


def run(now=0.0):
    r = R.new_run(T, now, host="Dustin")
    R.claim(r, "Sable", "Anke Hartmann")
    R.claim(r, "Riki", "Otto Lindner")
    R.claim(r, "Dustin", "Faelan")
    return r


class Claims(unittest.TestCase):
    def test_one_character_per_login_and_one_login_per_character(self):
        r = run()
        ok, why = R.claim(r, "Riki", "Anke Hartmann")
        self.assertFalse(ok)
        self.assertIn("Sable", why)
        ok, _ = R.claim(r, "Riki", "Lena Brauer")          # a login changing its pick before play
        self.assertTrue(ok)
        self.assertEqual(r["claims"]["Riki"], "Lena Brauer")
        self.assertEqual(R.players(r), ["Dustin", "Riki", "Sable"])

    def test_release_frees_the_character(self):
        r = run()
        R.release(r, "Sable")
        self.assertNotIn("Sable", r["claims"])
        self.assertTrue(R.claim(r, "Riki", "Anke Hartmann")[0])

    def test_a_death_is_recorded_and_frees_the_login_to_pick_again(self):
        r = run()
        R.death(r, "Sable", 30 * M)
        self.assertEqual(r["deaths"], [{"user": "Sable", "actor": "Anke Hartmann", "at": 30 * M}])
        self.assertNotIn("Sable", r["claims"])
        self.assertTrue(R.claim(r, "Sable", "Lena Brauer")[0])


class Lessons(unittest.TestCase):
    def test_a_player_lesson_is_marked_per_player_and_a_table_lesson_once(self):
        r = run()
        R.mark_beat(r, T, "town", 10 * M)
        self.assertTrue(R.mark_lesson(r, T, "talk", "Sable", 11 * M)[0])
        self.assertTrue(R.mark_lesson(r, T, "opposed", None, 12 * M)[0])
        due = dict(R.untaught(r, T))
        self.assertEqual(due["talk"], ["Dustin", "Riki"])
        self.assertNotIn("opposed", due)

    def test_a_player_lesson_with_no_who_counts_for_every_claimed_player(self):
        r = run()
        R.mark_lesson(r, T, "talk", None, 0)
        self.assertNotIn("talk", dict(R.untaught(r, T, beat="town")))

    def test_an_unknown_lesson_or_beat_is_refused(self):
        r = run()
        self.assertFalse(R.mark_lesson(r, T, "juggling", None, 0)[0])
        self.assertFalse(R.mark_beat(r, T, "moon", 0)[0])

    def test_only_lessons_due_by_the_current_beat_are_listed(self):
        r = run()
        self.assertEqual([i for i, _ in R.untaught(r, T)], ["welcome"])
        R.mark_beat(r, T, "town", 10 * M)
        self.assertEqual([i for i, _ in R.untaught(r, T)], ["welcome", "talk", "opposed"])

    def test_host_lessons_are_the_hosts(self):
        r = run()
        R.mark_beat(r, T, "town", 0)
        self.assertEqual(dict(R.untaught(r, T, track="host"))["host-steer"], ["Dustin"])


class PromptLine(unittest.TestCase):
    def test_on_plan(self):
        r = run()
        R.mark_beat(r, T, "town", 10 * M)
        line = R.prompt_line(r, T, 15 * M)
        self.assertTrue(line.startswith("[Tutorial running"))
        self.assertIn("TUTORIAL.md", line)
        self.assertIn("story/outline.md", line)
        self.assertIn("beat town (2 of 4)", line)
        self.assertIn("15 real minutes played", line)
        self.assertIn("on plan", line)
        self.assertIn("talk (Dustin, Riki, Sable)", line)
        self.assertIn("opposed (the table)", line)
        self.assertIn("Host only (Dustin): host-steer", line)
        self.assertNotIn("short form", line)

    def test_behind_plan_asks_for_short_forms_but_never_cuts_the_marked_beats(self):
        r = run()
        R.mark_beat(r, T, "town", 10 * M)
        line = R.prompt_line(r, T, 45 * M)          # town was planned to end at 30
        self.assertIn("15 minutes behind", line)
        self.assertIn("short form", line)
        self.assertIn("never cut cellar", line)

    def test_nothing_left_to_teach(self):
        r = run()
        R.mark_beat(r, T, "before", 0)
        R.mark_lesson(r, T, "welcome", None, 0)
        self.assertIn("Not yet taught: none due", R.prompt_line(r, T, 0))


class Report(unittest.TestCase):
    def test_the_report_says_who_saw_what_was_taught_and_how_many_turns_later(self):
        r = run()
        R.mark_beat(r, T, "before", 0)
        R.mark_lesson(r, T, "welcome", None, 1 * M)
        R.mark_beat(r, T, "town", 8 * M)
        R.mark_seen(r, T, "talk", "Sable", 9 * M)
        R.turn(r)
        R.turn(r)
        R.mark_lesson(r, T, "talk", "Sable", 10 * M)
        R.mark_beat(r, T, "cellar", 40 * M)
        R.death(r, "Riki", 50 * M)
        rep = R.report(r, T, 62 * M)
        by = {l["id"]: l for l in rep["lessons"]}
        self.assertEqual(by["talk"]["seen"], ["Sable"])
        self.assertEqual(by["talk"]["taught"], [{"who": "Sable", "turns_later": 2}])
        self.assertEqual(by["talk"]["not_taught"], ["Dustin", "Riki"])
        self.assertTrue(by["dark"]["never_came_up"])
        self.assertFalse(by["welcome"]["never_came_up"])
        beats = {b["id"]: b for b in rep["beats"]}
        self.assertEqual(beats["before"]["minutes"], 8)
        self.assertEqual(beats["town"]["minutes"], 32)
        self.assertEqual(beats["town"]["planned"], 20)
        self.assertEqual(beats["cellar"]["minutes"], 22)       # still running at the report
        self.assertIsNone(beats["end"]["minutes"])
        self.assertEqual(rep["deaths"], [{"user": "Riki", "actor": "Otto Lindner", "minute": 50}])
        self.assertEqual(rep["minutes"], 62)
        self.assertEqual(rep["must_untaught"], ["talk", "opposed", "dark", "host-steer"])
        text = R.report_text(rep)
        self.assertIn("talk", text)
        self.assertIn("never came up", text)

    def test_a_reset_keeps_the_claims_but_clears_the_rest(self):
        r = run()
        R.mark_lesson(r, T, "welcome", None, 0)
        R.turn(r)
        r2 = R.reset(r, T, 100.0)
        self.assertEqual(r2["claims"], r["claims"])
        self.assertEqual(r2["taught"], {})
        self.assertEqual(r2["turns"], 0)
        self.assertEqual(r2["started"], 100.0)
        self.assertEqual(R.reset(r, T, 100.0, claims=False)["claims"], {})



class Build2(unittest.TestCase):
    """The desks' lesson line and the report's journal page (issue #101 Build 2)."""
    def test_the_desk_line_lists_the_player_lessons_due_and_owed(self):
        r = run()
        R.mark_beat(r, T, "town", 0)
        R.mark_lesson(r, T, "talk", "Sable", 1)
        line = R.desk_line(r, T, "[lessons: {lessons}]")
        self.assertIn("talk", line)
        self.assertIn("Dustin, Riki", line)
        self.assertNotIn("Sable", line)
        self.assertIn("opposed", line)
        self.assertNotIn("host-steer", line)                    # a desk never teaches the host
        self.assertNotIn("dark", line)                          # not due before the cellar
        for lid in ("welcome", "opposed"):
            R.mark_lesson(r, T, lid, None, 2)
        for who in ("Dustin", "Riki"):
            R.mark_lesson(r, T, "talk", who, 3)
        self.assertEqual(R.desk_line(r, T, "[lessons: {lessons}]"), "")

    def test_the_report_page_carries_the_report_with_no_markup_from_names(self):
        r = run()
        R.claim(r, "<b>x</b>", "Lena Brauer")
        R.mark_seen(r, T, "talk", "Sable", 9 * M)
        R.mark_lesson(r, T, "talk", "Sable", 10 * M)
        page = R.report_html(R.report(r, T, 20 * M))
        self.assertIn("<h2>Tutorial report</h2>", page)
        self.assertIn("talk", page)
        self.assertIn("never came up", page)
        self.assertIn("&lt;b&gt;x&lt;/b&gt;", page)
        self.assertNotIn("<b>x</b>", page)


if __name__ == "__main__":
    unittest.main()
