"""Bridge tests for the round end's line (POST /round-end, issue #75 Build 1).
Run in the panel folder:  python -m unittest test_round_end -v
It imports bridge.py but starts no DM, no Claude and no model.
"""
import threading
import time
import unittest

import bridge as B

LINE = ("[Round end, from the DM Helper: round 2 over. Bandit lost 1 Wound to Bleeding (7 left). "
        "Already done by code: don't apply any of it again.]")


def fake_dm(mode="campaign"):
    d = B.DM.__new__(B.DM)           # no worker thread, no state file
    d.mode = mode
    d.lock = threading.RLock()
    d.state = {"session_id": None, "last_used": time.time(), "history": []}
    d.busy = False
    d.do_facts, d.do_fails = [], []
    d.said = []
    d.say = lambda text, kind="player", **kw: d.said.append((kind, text))
    return d


class RoundEndLine(unittest.TestCase):
    def setUp(self):
        self.saved = dict(B.DMS)
        B.DMS.clear()
        B.DMS["campaign"], B.DMS["tutorial"] = fake_dm("campaign"), fake_dm("tutorial")

    def tearDown(self):
        B.DMS.clear()
        B.DMS.update(self.saved)

    def test_the_line_rides_on_the_next_prompt_and_costs_no_turn(self):
        code, body = B.round_end_line({"mode": "tutorial", "text": LINE})
        self.assertEqual((code, body["ok"], body.get("rides")), (200, True, True))
        d = B.DMS["tutorial"]
        self.assertEqual(d.said, [], "no turn of its own")
        facts, fails = d._do_take()
        self.assertEqual(facts, [LINE], "it comes with the next prompt's facts, used up")
        self.assertEqual(fails, [])
        self.assertEqual(d._do_take()[0], [], "once")
        self.assertEqual(B.DMS["campaign"].do_facts, [], "the other conversation never sees it")

    def test_someone_fell_the_DM_hears_at_once(self):
        code, body = B.round_end_line({"mode": "campaign", "text": LINE, "now": True})
        self.assertEqual((code, body.get("turn")), (200, True))
        self.assertEqual(B.DMS["campaign"].said, [("roll", LINE)], "a turn at once, as a fight line")
        self.assertEqual(B.DMS["campaign"].do_facts, [])

    def test_a_private_line_reaches_the_DM_and_not_the_log(self):
        said, log = [], B.log
        B.log = said.append
        try:
            B.round_end_line({"mode": "campaign", "text": "[Book of Grudges: against Otto]", "private": True})
            B.round_end_line({"mode": "campaign", "text": LINE})
        finally:
            B.log = log
        self.assertEqual(B.DMS["campaign"].do_facts, ["[Book of Grudges: against Otto]", LINE])
        self.assertNotIn("Otto", said[0])
        self.assertIn("round 2 over", said[1])

    def test_no_text_is_refused(self):
        code, body = B.round_end_line({"mode": "campaign", "text": "  "})
        self.assertEqual((code, body["ok"]), (400, False))
        self.assertEqual(B.DMS["campaign"].do_facts, [])

    def test_a_line_on_several_lines_is_one_line(self):
        B.round_end_line({"mode": "campaign", "text": "[Round end, from the DM Helper:\n round 1 over.]"})
        self.assertEqual(B.DMS["campaign"].do_facts, ["[Round end, from the DM Helper: round 1 over.]"])


if __name__ == "__main__":
    unittest.main()
