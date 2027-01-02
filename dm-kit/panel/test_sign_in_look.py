"""Tests for sign_in_look.py and the sign-in row's warning (check_malus.claude_row): python -m unittest test_sign_in_look"""
import datetime
import os
import shutil
import tempfile
import time
import unittest

import check_malus as cm
import sign_in_look as sl

NOW = time.mktime((2027, 1, 2, 12, 0, 0, 0, 0, -1))
UTC = datetime.timezone.utc


def signed_in(days, hours=1):
    """What Claude Code says with `days` whole days (and an hour) left."""
    end = datetime.datetime.now(UTC) + datetime.timedelta(days=days, hours=hours)
    return {"loggedIn": True, "loginExpiresAt": end.isoformat().replace("+00:00", "Z")}


class TheRow(unittest.TestCase):
    def test_it_warns_from_ten_days_before_the_end(self):
        self.assertEqual(cm.claude_row(signed_in(10), {})["state"], "ok")
        r = cm.claude_row(signed_in(9), {})
        self.assertEqual(r["state"], "warn")
        self.assertIn("in 9 days", r["detail"])
        self.assertIn("claude auth login", r["fix"])

    def test_the_last_days_are_named(self):
        self.assertIn("tomorrow", cm.claude_row(signed_in(1), {})["detail"])
        self.assertIn("today", cm.claude_row(signed_in(0), {})["detail"])

    def test_the_days_come_from_the_settings(self):
        self.assertEqual(cm.claude_row(signed_in(9), {"claude_warn_days": 3})["state"], "ok")
        self.assertEqual(cm.claude_row(signed_in(2), {"claude_warn_days": 3})["state"], "warn")
        self.assertEqual(cm.claude_row(signed_in(9), {"claude_warn_days": "x"})["state"], "warn")

    def test_signed_out_or_run_out_is_red(self):
        self.assertEqual(cm.claude_row({"loggedIn": False}, {})["state"], "fail")
        self.assertEqual(cm.claude_row(signed_in(-2), {})["state"], "fail")

    def test_no_end_date_is_fine_and_no_answer_is_a_warning(self):
        self.assertEqual(cm.claude_row({"loggedIn": True}, {})["state"], "ok")
        self.assertEqual(cm.claude_row({"loggedIn": True, "loginExpiresAt": "soon"}, {})["state"], "ok")
        self.assertEqual(cm.claude_row(None, {})["state"], "warn")

    def test_the_settings_file_warns_ten_days_ahead(self):
        self.assertEqual(cm.load_config()["claude_warn_days"], 10)


class WhenALookIsDue(unittest.TestCase):
    def test_never_looked_or_a_new_day(self):
        self.assertTrue(sl.due(None, NOW))
        self.assertTrue(sl.due({"t": NOW - 86400, "state": "ok"}, NOW))
        self.assertFalse(sl.due({"t": NOW - 3 * 3600, "state": "ok"}, NOW))

    def test_a_look_that_was_not_ok_is_made_again_each_hour(self):
        self.assertFalse(sl.due({"t": NOW - 1800, "state": "warn"}, NOW))
        self.assertTrue(sl.due({"t": NOW - 3700, "state": "warn"}, NOW))
        self.assertTrue(sl.due({"t": NOW - 3700, "state": "unknown"}, NOW))

    def test_a_record_from_the_future_is_looked_at_again(self):
        self.assertTrue(sl.due({"t": NOW + 999, "state": "ok"}, NOW))


class TheLook(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.dir, True)
        self.record, self.page = os.path.join(self.dir, "logs", "look.json"), os.path.join(self.dir, "logs", "page.html")
        self.asked, self.opened, self.said = 0, [], []

    def run_look(self, argv, data, now=NOW):
        def ask():
            self.asked += 1
            return data
        return sl.main(argv, now=now, ask=ask, config={}, record=self.record, page_path=self.page,
                       opener=self.opened.append, out=self.said.append)

    def test_plenty_of_days_asks_once_a_day_and_owes_nothing(self):
        self.assertEqual(self.run_look([], signed_in(20)), 0)
        self.assertEqual(self.run_look([], signed_in(20), NOW + 900), 0)
        self.assertEqual(self.asked, 1)
        self.assertTrue(self.said[-1].startswith("ok Signed in"))
        self.assertEqual(self.run_look([], signed_in(19), NOW + 86400), 0)
        self.assertEqual(self.asked, 2)

    def test_under_ten_days_a_page_is_owed_until_it_is_shown(self):
        self.assertEqual(self.run_look([], signed_in(4)), sl.OWED)
        self.assertTrue(self.said[-1].startswith("warn Signed in, but the sign-in runs out in 4 days"))
        self.assertEqual(self.opened, [])
        self.assertEqual(self.run_look(["--show"], signed_in(4), NOW + 900), 0)
        self.assertEqual(self.opened, [self.page])
        with open(self.page, encoding="utf-8") as f:
            html = f.read()
        self.assertIn("ends soon", html)
        self.assertIn("claude auth login", html)
        self.assertEqual(self.run_look(["--show"], signed_in(4), NOW + 1800), 0)      # once a day
        self.assertEqual(len(self.opened), 1)
        self.assertEqual(self.asked, 1)

    def test_the_page_is_owed_again_the_next_day(self):
        self.run_look(["--show"], signed_in(4))
        self.assertEqual(self.run_look([], signed_in(3), NOW + 86400), sl.OWED)
        self.run_look(["--show"], signed_in(3), NOW + 86400 + 900)
        self.assertEqual(len(self.opened), 2)

    def test_a_new_sign_in_clears_the_warning_within_the_hour(self):
        self.assertEqual(self.run_look([], signed_in(2)), sl.OWED)
        self.assertEqual(self.run_look([], signed_in(30), NOW + 1800), sl.OWED)      # not asked again yet
        self.assertEqual(self.run_look([], signed_in(30), NOW + 3700), 0)
        self.assertTrue(self.said[-1].startswith("ok "))

    def test_signed_out_is_told_in_red(self):
        self.assertEqual(self.run_look(["--show"], {"loggedIn": False}), 0)
        with open(self.page, encoding="utf-8") as f:
            self.assertIn("signed out", f.read())
        self.assertTrue(self.said[-1].startswith("fail "))

    def test_no_answer_from_claude_code_owes_no_page(self):
        self.assertEqual(self.run_look(["--show"], None), 0)
        self.assertEqual(self.opened, [])
        self.assertTrue(self.said[-1].startswith("unknown "))
        self.assertEqual(self.run_look(["--show"], "none", NOW + 3700), 0)
        self.assertIn("isn't installed", self.said[-1])

    def test_force_looks_now(self):
        self.run_look([], signed_in(20))
        self.run_look(["--force"], signed_in(20), NOW + 60)
        self.assertEqual(self.asked, 2)


class WhereItIsRun(unittest.TestCase):
    """PowerShell runs only on the PC: here, that the sync job and the local model's row still name what they must."""
    REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

    def test_the_sync_job_runs_the_look_and_shows_the_page_only_with_no_game_on(self):
        with open(os.path.join(self.REPO, "tools", "sync-to-repo.ps1"), encoding="utf-8") as f:
            ps = f.read()
        self.assertIn('Join-Path $repo "dm-kit\\panel\\sign_in_look.py"', ps)
        self.assertRegex(ps, r'\$code -eq 3 -and \$Auto -and \(GameState\) -eq "off"\) \{ & \$python \$look --show')
        self.assertRegex(ps, r"finally \{\s+SignInLook\s+try \{ WriteStatus \}")
        self.assertEqual(sl.OWED, 3)

    def test_the_local_model_on_hold_says_so(self):
        r = cm.check_local({}, {"state": {"local": {"state": "off", "reason": "on hold"}}})
        self.assertEqual(r["state"], "info")
        self.assertIn("On hold", r["detail"])
        r = cm.check_local({}, {"state": {"local": {"state": "off", "reason": ""}}})
        self.assertIn("Starts by itself", r["detail"])


if __name__ == "__main__":
    unittest.main()
