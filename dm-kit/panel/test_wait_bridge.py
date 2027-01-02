"""The wait at the table, through the bridge (project review 2027-01-02, finding 12): a whole turn with Claude Code's
events played by a stand-in leaves one line in waits.jsonl, timed from the player's line to the first words shown.
Run from the panel folder: python -m unittest test_wait_bridge -v"""
import json, os, time, unittest

import bridge
import usage as U
from test_dm_stopped_bridge import Base, SPOKE
from test_do_lines import RESULT, TXT, assistant


class TheWait(Base):
    def setUp(self):
        super().setUp()
        self.log_was, bridge.WAIT_LOG = bridge.WAIT_LOG, os.path.join(self.tmp, "waits.jsonl")

    def tearDown(self):
        bridge.WAIT_LOG = self.log_was
        super().tearDown()

    def waits(self):
        try:
            with open(bridge.WAIT_LOG, encoding="utf-8") as f:
                return [json.loads(line) for line in f]
        except FileNotFoundError:
            return []

    def test_a_players_line_is_timed_to_the_first_words(self):
        self.dm.line_at = time.time() - 3           # the worker took a line that arrived three seconds ago
        self.dm.turn_lines = 0
        got = self.turn(*SPOKE)
        self.assertEqual([e["role"] for e in got], ["dm"])
        w = self.waits()
        self.assertEqual(len(w), 1)
        self.assertEqual((w[0]["mode"], w[0]["turn"], w[0]["outcome"]), (self.dm.mode, "player", "spoke"))
        self.assertEqual(w[0]["lines"], 0)          # (_dm_turn was given no line count here: no wait is claimed)
        self.assertNotIn("wait_ms", w[0])
        self.assertLessEqual(w[0]["first_ms"], w[0]["turn_ms"])

    def test_the_wait_counts_from_the_lines_arrival(self):
        d = self.dm
        d.line_at = time.time() - 3

        def start():
            from test_dm_stopped_bridge import Claude
            import threading
            d.proc = Claude(list(SPOKE))
            threading.Thread(target=d._reader, args=(d.proc,), daemon=True).start()
        d._start = start
        self.kill()
        d.lost = False
        d._dm_turn("player", "I open the door", None, bridge.cfg(), lines=1, held_ms=1200)
        w = self.waits()[-1]
        self.assertEqual(w["lines"], 1)
        self.assertGreaterEqual(w["queued_ms"], 3000)
        self.assertEqual(w["wait_ms"], w["queued_ms"] + w["first_ms"])
        self.assertIsNone(d.line_at, "the next turn does not inherit it")
        d.turn_lines = 0
        self.turn(*SPOKE, kind="alert")             # a turn nobody's line began
        self.assertNotIn("queued_ms", self.waits()[-1])

    def test_a_turn_that_says_nothing_has_no_first_words(self):
        self.dm.line_at = time.time() - 1
        self.turn(assistant(TXT("> (quiet)")), dict(RESULT, result="> (quiet)"), kind="quiet")
        w = self.waits()[-1]
        self.assertNotIn("first_ms", w)
        self.assertEqual(w["outcome"], "quiet")

    def test_the_worker_takes_the_arrival_from_the_inbox_less_the_hold(self):
        d = self.dm
        d.inbox = U.Inbox()
        item = ("batch", [("player", "hello")], None, {"held_ms": 2000, "why": "waited"})
        d.inbox.put(item)
        got = d.inbox.get()
        before = time.time()
        d._line_arrived(got, 2000)
        self.assertAlmostEqual(d.line_at, before - 2, delta=0.5)
        d._line_arrived(("alert", "x"), None)       # an item the inbox never saw
        self.assertIsNone(d.line_at)


if __name__ == "__main__":
    unittest.main()
