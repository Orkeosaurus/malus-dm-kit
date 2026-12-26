"""The table is told when the DM stops (dm_stopped.py, bridge_stopped.py; issue #137, brief
project-files/briefs/dm-stopped.md). The events are what Claude Code 2.1.358 really wrote on 2026-12-26, run against a
stand-in for Claude's servers, cut to the fields that matter."""
import os, sys, time, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import dm_stopped as S  # noqa: E402

NOW = time.mktime((2026, 12, 25, 20, 10, 0, 0, 0, -1))          # a Friday evening on this PC's clock
RESET5, RESET7 = NOW + 45 * 60, NOW + 4 * 86400 - 70 * 60       # 8:55 PM the same day; Tuesday at 7:00 PM


def limit_event(status="allowed", kind="five_hour", five=0.31, week=0.62, five_status="allowed", week_status="allowed"):
    return {"status": status, "resetsAt": RESET5 if kind == "five_hour" else RESET7, "rateLimitType": kind,
            "isUsingOverage": False, "unifiedWindows": {
                "five_hour": {"utilization": five, "resetsAt": RESET5, "status": five_status},
                "seven_day": {"utilization": week, "resetsAt": RESET7, "status": week_status}}}


OUT5 = limit_event("rejected", five=1, five_status="rejected")
OUT7 = limit_event("rejected", "seven_day", week=1, week_status="rejected")


def failed(result, **more):
    return {"type": "result", "subtype": "success", "is_error": True, "num_turns": 1, "api_error_status": None,
            "api_error_type": None, "api_error": None, "result": result, **more}


LIMIT = failed("You've hit your 5-hour limit \u00b7 resets 8:55pm (America/New_York)", api_error_status=429,
               api_error_type="rate_limit_error", api_error="usage_limit_reached")
WEEKLY = failed("You've hit your weekly limit \u00b7 resets Dec 29, 7pm (America/New_York)", api_error_status=429,
                api_error_type="rate_limit_error", api_error="usage_limit_reached")
EXPIRED = failed("Failed to authenticate. API Error: 401 OAuth token has expired.", api_error_status=401,
                 api_error_type="authentication_error")
SIGNED_OUT = failed("Not logged in \u00b7 Please run /login", api_error="no_credential")
OVERLOADED = failed("API Error: 529 Overloaded. This is a server-side issue, usually temporary", api_error_status=529,
                    api_error_type="overloaded_error")
BROKEN = failed("API Error: 500 Internal server error.", api_error_status=500, api_error_type="api_error")
OFFLINE = failed("API Error: Connection refused \u2014 a firewall or proxy may be blocking it (ECONNREFUSED)",
                 api_error="connection_failed")


class WhichStop(unittest.TestCase):
    def test_a_limit_is_known_with_the_time_it_resets(self):
        self.assertEqual(S.why(ev=LIMIT, limit=OUT5), {"kind": "limit", "window": "five_hour", "until": RESET5})
        self.assertEqual(S.why(ev=WEEKLY, limit=OUT7), {"kind": "limit", "window": "seven_day", "until": RESET7})

    def test_a_limit_without_its_event_is_still_a_limit(self):
        self.assertEqual(S.why(ev=WEEKLY), {"kind": "limit", "window": "seven_day", "until": None})
        self.assertEqual(S.why(ev=failed("Claude AI usage limit reached")), {"kind": "limit", "window": None, "until": None})

    def test_a_turn_that_waited_for_the_reset_until_it_was_ended_is_a_limit_too(self):
        self.assertEqual(S.why("timeout", limit=OUT5)["kind"], "limit")

    def test_a_used_up_window_that_extra_usage_pays_for_is_no_limit(self):
        paid = {**limit_event(five=1, five_status="rejected"), "isUsingOverage": True}
        self.assertEqual(S.why(ev=OVERLOADED, limit=paid), {"kind": "servers"})

    def test_signed_out_servers_and_no_connection(self):
        for ev, kind in ((EXPIRED, "signin"), (SIGNED_OUT, "signin"), (OVERLOADED, "servers"), (BROKEN, "servers"),
                         (OFFLINE, "offline")):
            with self.subTest(said=ev["result"]):
                self.assertEqual(S.why(ev=ev, limit=limit_event()), {"kind": kind})

    def test_a_turn_with_no_result(self):
        for how in ("timeout", "died", "start"):
            self.assertEqual(S.why(how), {"kind": how})

    def test_anything_else_keeps_what_claude_code_said(self):
        self.assertEqual(S.why(ev=failed("Prompt is too long\n(try again)")), {"kind": "other", "said": "Prompt is too long (try again)"})
        self.assertEqual(S.why(ev={"type": "result", "is_error": True, "errors": ["odd", "thing"]}), {"kind": "other", "said": "odd thing"})


class ItsWords(unittest.TestCase):
    def test_the_time_it_is_back(self):
        for until, told in ((RESET5, "at 8:55 PM"), (RESET5 - 12, "at 8:55 PM"), (NOW + 5 * 3600, "tomorrow at 1:10 AM"),
                            (RESET7, "Tuesday at 7:00 PM"), (NOW + 8 * 86400, "January 2 at 8:10 PM")):
            with self.subTest(told=told):
                self.assertEqual(S.when(until, NOW), told)

    def test_the_limit(self):
        w = S.words(S.why(ev=LIMIT, limit=OUT5))
        self.assertEqual(w["say"], "The DM has stopped: the Claude plan it runs on has reached its 5-hour limit. "
                                   "It should be back {when}.")
        self.assertEqual(w["strip"], "The DM has stopped. Back {when}.")
        self.assertEqual(S.fill(w["say"], RESET5, NOW), "The DM has stopped: the Claude plan it runs on has reached its "
                                                        "5-hour limit. It should be back at 8:55 PM.")

    def test_no_stop_leaves_a_time_open_that_nobody_knows(self):
        for stop in (S.why(ev=WEEKLY), S.why(ev=failed("usage limit reached")), S.why(ev=SIGNED_OUT), S.why(ev=OFFLINE),
                     S.why(ev=BROKEN), S.why("timeout"), S.why("died"), S.why("start"), S.why(ev=failed("odd"))):
            with self.subTest(stop=stop):
                w = S.words(stop)
                self.assertTrue(w["say"] and w["strip"])
                self.assertNotIn("{", w["say"] + w["strip"])
                self.assertNotIn("None", w["say"] + w["strip"])

    def test_a_lost_line_is_to_be_said_again(self):
        for stop in (S.why(ev=LIMIT, limit=OUT5), S.why(ev=SIGNED_OUT), S.why("died"), S.why(ev=failed("odd"))):
            self.assertIn("again", S.words(stop, lost=True)["say"].split(". ")[-1])
        self.assertNotIn("again then", S.words(S.why(ev=LIMIT, limit=OUT5))["say"])


class ThePlan(unittest.TestCase):
    def setUp(self):
        self.lines = []
        self.plan = S.ClaudePlan(log=self.lines.append)

    def view(self, now=NOW):
        return self.plan.view(now)

    def test_nothing_is_known_before_the_first_answer(self):
        self.assertIsNone(self.view())
        self.plan.heard(None, NOW)
        self.plan.heard({"status": "allowed"}, NOW)
        self.assertIsNone(self.view())

    def test_it_keeps_both_windows_and_when_they_reset(self):
        self.plan.heard(limit_event(), NOW)
        self.assertEqual(self.view(), {"t": NOW, "out": None, "windows": [
            {"window": "five_hour", "name": "5-hour", "used": 31, "resets": RESET5, "warn": False},
            {"window": "seven_day", "name": "weekly", "used": 62, "resets": RESET7, "warn": False}]})

    def test_claude_s_own_warning_stands_on_the_window_not_on_the_event(self):
        self.plan.heard(limit_event(five=0.92, five_status="allowed_warning"), NOW)
        self.assertEqual([w["warn"] for w in self.view()["windows"]], [True, False])

    def test_a_limit_reached_ends_at_its_reset_or_at_the_next_answer(self):
        self.plan.heard(OUT5, NOW)
        self.assertEqual(self.view()["out"], {"window": "five_hour", "name": "5-hour", "until": RESET5})
        later = self.view(RESET5 + 1)
        self.assertIsNone(later["out"])
        self.assertEqual([w["window"] for w in later["windows"]], ["seven_day"], "nobody knows the new window's share yet")
        self.plan.heard(limit_event(five=0.02), NOW + 60)
        self.assertIsNone(self.view(NOW + 60)["out"])

    def test_a_limit_of_the_dm_s_own_model_stands_until_the_dm_answers(self):
        """The small calls run on another model: their answer says nothing of the DM's."""
        self.plan.heard({**limit_event("rejected"), "rateLimitType": "seven_day_sonnet", "resetsAt": RESET7}, NOW, dm=True)
        self.plan.heard(limit_event(), NOW + 5)
        self.assertEqual(self.view()["out"], {"window": "seven_day_sonnet", "name": "weekly Sonnet", "until": RESET7})
        self.plan.heard(limit_event(), NOW + 9, dm=True)
        self.assertIsNone(self.view()["out"])

    def test_numbers_that_are_no_numbers_are_left_out(self):
        odd = limit_event("rejected", five=1)
        odd["resetsAt"] = odd["unifiedWindows"]["five_hour"]["resetsAt"] = "8:55pm"
        self.plan.heard(odd, NOW)
        self.assertEqual((self.view()["out"]["until"], self.view()["windows"][0]["resets"]), (None, None))
        self.assertEqual(S.why(ev=dict(LIMIT, api_error_status="429"), limit=odd), {"kind": "limit", "window": "five_hour", "until": None})

    def test_an_older_claude_code_names_one_window_only(self):
        self.plan.heard({"status": "allowed_warning", "rateLimitType": "seven_day", "utilization": 0.83, "resetsAt": RESET7}, NOW)
        self.assertEqual(self.view()["windows"], [{"window": "seven_day", "name": "weekly", "used": 83, "resets": RESET7, "warn": True}])

    def test_the_log_gets_a_line_when_a_share_moves_not_for_each_answer(self):
        for five in (0.31, 0.312, 0.33):
            self.plan.heard(limit_event(five=five), NOW)
        self.assertEqual(self.lines, ["5-hour 31% (resets at 8:55 PM), weekly 62% (resets Tuesday at 7:00 PM)",
                                      "5-hour 33% (resets at 8:55 PM), weekly 62% (resets Tuesday at 7:00 PM)"])


if __name__ == "__main__":
    unittest.main()
