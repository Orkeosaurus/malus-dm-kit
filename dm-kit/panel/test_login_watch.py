"""Tests for login_watch.py, the bridge keeping the hidden login in (issue #168, brief
project-files/briefs/one-window-player.md, decision 7): python -m unittest test_login_watch -v"""
import inspect
import threading
import time
import types
import unittest

import bridge
import login_watch as LW


class Night:
    """A table on a clock the test moves. table: is some window the table; comes: does a start bring one in."""

    def __init__(self, table=True, foundry=True, comes=True):
        self.t, self.table, self.foundry, self.comes = 100_000.0, table, foundry, comes
        self.seen, self.started, self.said, self.logged, self.coming = (self.t if table else 0.0), [], [], [], None
        self.w = LW.Watch(lambda: self.seen, lambda: self.foundry, self.start, self.say, now=lambda: self.t, log=self.logged.append)

    def start(self):
        self.started.append(self.t)
        self.coming = self.t + 45 if self.comes else None

    def say(self):
        self.said.append(self.t)

    def go(self, seconds, step=10):
        for _ in range(int(seconds // step)):
            self.t += step
            if self.coming and self.t >= self.coming:
                self.table, self.coming = True, None
            if self.table:
                self.seen = self.t
            self.w.look()

    def drop(self):
        self.table = False


class TheWatch(unittest.TestCase):
    def test_while_a_window_is_the_table_nothing_is_ever_started(self):
        n = Night()
        n.go(4 * 3600)
        self.assertEqual((n.started, n.said, n.w.trouble), ([], [], None))

    def test_a_reload_is_no_loss(self):
        n = Night()
        n.go(600)
        n.drop()
        n.go(50)
        n.table = True
        n.go(600)
        self.assertEqual(n.started, [])

    def test_gone_for_a_minute_it_is_started_once_and_the_table_is_told_once_when_it_is_back(self):
        n = Night()
        n.go(600)
        n.drop()
        t = n.t
        n.go(1800)
        self.assertEqual(len(n.started), 1)
        self.assertTrue(60 <= n.started[0] - t <= 80, n.started[0] - t)
        self.assertEqual(len(n.said), 1)
        self.assertIsNone(n.w.trouble)

    def test_it_waits_five_minutes_between_two_starts_and_stops_at_three_with_the_red_line(self):
        n = Night(comes=False)
        n.go(600)
        n.drop()
        n.go(700)
        self.assertGreaterEqual(n.started[1] - n.started[0], 300)
        self.assertIsNone(n.w.trouble, "it is still trying")
        n.go(3 * 3600)
        self.assertEqual(len(n.started), 3)
        self.assertGreaterEqual(n.started[2] - n.started[1], 300)
        self.assertIn("restart Malus", n.w.trouble)
        self.assertEqual(n.said, [])
        self.assertEqual(sum("restart Malus" in m for m in n.logged), 1, "one log line, not one a look")

    def test_the_third_start_has_its_time_before_the_red_line(self):
        n = Night(comes=False)
        n.go(600)
        n.drop()
        while len(n.started) < 3:
            n.go(10)
        n.go(100)
        self.assertIsNone(n.w.trouble)
        n.go(60)
        self.assertTrue(n.w.trouble)

    def test_a_window_that_comes_in_by_itself_ends_the_red_line_and_the_next_night_starts_afresh(self):
        n = Night(comes=False)
        n.go(600)
        n.drop()
        n.go(3600)
        self.assertTrue(n.w.trouble)
        n.table = True
        n.go(20)
        self.assertIsNone(n.w.trouble)
        n.go(13 * 3600)
        n.drop()
        n.go(100)
        self.assertEqual(len(n.started), 4)

    def test_with_foundry_closed_nothing_is_started(self):
        n = Night()
        n.go(600)
        n.drop()
        n.foundry = False
        n.go(3600)
        self.assertEqual((n.started, n.w.trouble), ([], None))

    def test_a_foundry_just_up_gets_its_login_from_whoever_started_it(self):
        """Start Malus and tools/start-foundry.mjs log the hidden login in themselves: two at once would close each other's."""
        n = Night()
        n.go(600)
        n.drop()
        n.foundry = False
        n.go(995)
        n.foundry = True
        t = n.t
        n.go(100)
        self.assertEqual(n.started, [])
        n.go(100)
        self.assertEqual(len(n.started), 1, "nobody did")
        self.assertGreaterEqual(n.started[0] - t, 110)

    def test_a_malus_just_starting_brings_its_own_login_in_first(self):
        n = Night(table=False)
        n.go(290)
        self.assertEqual(n.started, [])
        n.go(100)
        self.assertEqual(len(n.started), 1, "none came in five minutes")

    def test_a_pc_that_slept_gives_the_windows_their_minute(self):
        n = Night()
        n.go(600)
        n.t += 8 * 3600                    # asleep: nobody looked, nobody was heard
        n.w.look()
        n.go(50)
        self.assertEqual(n.started, [])

    def test_a_start_somebody_else_has_begun_is_left_to_them(self):
        """A practice night's windows.mjs and a PC step run claude-login.mjs too: the second one would close the first's."""
        n = Night()
        n.go(600)
        n.drop()
        n.go(50)
        n.w.coming()
        t = n.t
        n.go(100)
        self.assertEqual(n.started, [])
        n.go(100)
        self.assertEqual(len(n.started), 1, "it did not come in two minutes")
        self.assertGreaterEqual(n.started[0] - t, 110)

    def test_the_pc_tests_hold_and_an_error_in_a_look_or_a_start(self):
        n = Night()
        n.go(600)
        n.w.hold(True)
        n.drop()
        n.go(600)
        self.assertEqual(n.started, [])
        n.w.hold(False)
        n.w._start = lambda: (_ for _ in ()).throw(OSError("no node"))
        n.go(100)
        self.assertTrue(any("no node" in m for m in n.logged))
        self.assertEqual(n.w.status()["starts"], 1, "a start that failed counts as one")
        n.w._answers = lambda: 1 / 0
        n.go(600)                          # it goes on looking


class InTheBridge(unittest.TestCase):
    def setUp(self):
        self.was = (dict(bridge.HAND_SEEN), bridge.CHORES.polled, dict(bridge.TABLE), list(bridge.CHORES.items), bridge.LOGIN_WATCH.trouble)

    def tearDown(self):
        bridge.HAND_SEEN.update(self.was[0])
        bridge.CHORES.polled = self.was[1]
        bridge.TABLE.update(self.was[2])
        bridge.CHORES.items[:] = self.was[3]
        bridge.LOGIN_WATCH.trouble = self.was[4]

    def test_the_table_is_heard_by_its_map_or_by_its_asking_for_chores(self):
        now = time.time()
        bridge.HAND_SEEN["t"], bridge.CHORES.polled = now - 50, now - 5
        self.assertAlmostEqual(bridge.table_heard(), now - 5, delta=1)
        bridge.HAND_SEEN["t"], bridge.CHORES.polled = now - 3, None
        self.assertAlmostEqual(bridge.table_heard(), now - 3, delta=1)

    def test_back_is_one_table_help_line_on_the_map_in_play(self):
        bridge.CHORES.items[:] = []
        bridge.TABLE["mode"] = "tutorial"
        bridge.login_back()
        self.assertEqual([(c["mode"], c["kind"]) for c in bridge.CHORES.items], [("tutorial", "post")])
        self.assertIn("back", bridge.CHORES.items[0]["args"]["text"])

    def test_the_panel_reads_the_red_line_and_who_the_owners_are(self):
        bridge.LOGIN_WATCH.trouble = "gone: restart Malus"
        got = bridge.for_the_owner()
        self.assertEqual(got["table_login"], "gone: restart Malus")
        self.assertIsInstance(got["owners"], list)
        self.assertIn("for_the_owner()", inspect.getsource(bridge.DM.snapshot))


class TheTablesReading(unittest.TestCase):
    """The table's window reads the DM's replies on (combat.js, fight-run.js, panel.js). When it went without a word the next
    one asks with no place of its own, and what was written meanwhile is done once all the same."""

    def setUp(self):
        self.lines = []
        view = lambda since=0: {"count": len(self.lines), "history": self.lines[since:]}
        self.dm = types.SimpleNamespace(mode="tutorial", lock=threading.RLock(), state={"history": self.lines}, snapshot=view)
        bridge.TABLE_READ.clear()
        self.addCleanup(bridge.TABLE_READ.clear)

    def add(self, text, ago=0):
        self.lines.append({"role": "dm", "text": text, "t": time.time() - ago})

    def read(self, reader="combat", since=None):
        got = bridge.table_replies(self.dm, reader, since)
        return [e["text"] for e in got["history"]]

    def test_a_line_written_while_no_window_was_the_table_is_read_once_by_the_next(self):
        self.add("old")
        self.assertEqual(self.read(), [], "nobody has read here since the bridge began: from what is new now")
        self.add("start")
        self.assertEqual(self.read(since=1), ["start"], "a window that knows its place asks by it")
        self.add("next")
        self.add("end")
        self.assertEqual(self.read(), ["next", "end"])
        self.assertEqual(self.read(), [], "and only once")

    def test_each_reader_has_its_own_place(self):
        self.read("combat"), self.read("fight")
        self.add("start")
        self.assertEqual(self.read("combat"), ["start"])
        self.assertEqual(self.read("fight"), ["start"])
        self.assertEqual(self.read("ooc"), [], "one that never read here before")

    def test_a_line_of_a_game_that_has_moved_on_is_not_done_late(self):
        self.read()
        self.add("hours ago", ago=3 * 3600)
        self.add("just now", ago=100)
        self.assertEqual(self.read(), ["just now"])

    def test_a_new_session_begins_afresh(self):
        self.add("one"), self.add("two")
        self.read()
        self.lines[:] = []
        self.add("new")
        self.assertEqual(self.read(), [])

    def test_a_place_beyond_the_end_reads_nothing(self):
        self.add("one")
        self.assertEqual(self.read(since=7), [])


if __name__ == "__main__":
    unittest.main()
