"""Tests for awake.py: python -m unittest test_awake"""
import threading
import time
import types
import unittest

import awake as A
import bridge

HOUR = 3600


def said(t, *users):
    """What hand.js last said for a map: (login, active, gm) for each."""
    return {"t": t, "users": [{"id": i, "active": a, "gm": g} for i, a, g in users]}


class WhoIsIn(unittest.TestCase):
    def test_a_player_logged_in_counts_on_either_map_and_a_gm_login_does_not(self):
        self.assertEqual(A.players_in([said(1, ("gm", True, True), ("ann", True, False)), said(1, ("ben", True, False), ("cat", False, False))]),
                         {"ann", "ben"})

    def test_an_older_hand_js_or_nothing_said_is_nobody(self):
        self.assertEqual(A.players_in([{"users": [{"id": "ann"}]}, {"users": None}, {}]), set())


class TheTable(unittest.TestCase):
    def setUp(self):
        self.t = A.Table()

    def night(self, players, start, end, line=None):
        """A look a minute from start to end; -> the last one's answer."""
        for now in range(start, end + 1, 60):
            on = self.t.look(players, line, now)
        return on

    def test_nobody_in(self):
        self.assertFalse(self.t.look(set(), None, 1000))
        self.assertFalse(self.t.look(set(), 990, 1000), "a line of a player who is not in")

    def test_a_player_comes_and_goes(self):
        self.assertTrue(self.t.look({"ann"}, None, 1000))
        self.assertTrue(self.t.look(set(), None, 1000 + A.GRACE), "an F5 or a dropped line")
        self.assertFalse(self.t.look(set(), None, 1001 + A.GRACE))

    def test_a_long_night_lasts_as_long_as_somebody_plays(self):
        for now in range(1000, 1000 + 9 * HOUR, 60):
            self.assertTrue(self.t.look({"ann"}, now - now % HOUR, now))

    def test_a_window_left_open_does_not_hold_the_pc_all_night(self):
        self.assertTrue(self.night({"ann"}, 1000, 1000 + A.QUIET, line=900))
        self.assertFalse(self.night({"ann"}, 1000 + A.QUIET, 1100 + A.QUIET, line=900))

    def test_after_that_a_line_or_another_players_login_holds_it_again(self):
        end = 1000 + 20 * HOUR
        self.assertFalse(self.night({"ann"}, 1000, end))
        self.assertTrue(self.t.look({"ann"}, end - 5, end))
        self.assertFalse(self.t.look({"ann"}, None, end))
        self.assertTrue(self.t.look({"ann", "ben"}, None, end + 60))
        self.assertTrue(self.t.look({"ann", "ben"}, None, end + 600))

    def test_a_dropped_line_is_no_new_login(self):
        self.night({"ann"}, 1000, 1000 + A.QUIET)
        self.t.look(set(), None, 1100 + A.QUIET)
        self.assertFalse(self.t.look({"ann"}, None, 1200 + A.QUIET))


class TheKeeper(unittest.TestCase):
    def setUp(self):
        self.why, self.asked, self.lines = [], [], []
        self.k = A.Keeper(lambda: self.why, ask=lambda on: self.asked.append(on) or True, log=self.lines.append)

    def test_it_asks_only_when_something_changes(self):
        for why in ([], ["players"], ["players", "practice"], ["practice"], [], []):
            self.why = why
            self.k.step()
        self.assertEqual(self.asked, [True, False])
        self.assertEqual(self.lines, ["awake: the PC is kept awake (players)", "awake: the PC may sleep again"])

    def test_a_refusal_is_tried_again_and_said_once(self):
        answers = [False, False, True]
        self.k.ask = lambda on: answers.pop(0)
        self.why = ["players"]
        self.k.step(), self.k.step()
        self.assertFalse(self.k.status()["held"])
        self.assertEqual(len(self.lines), 1)
        self.k.step()
        self.assertEqual(self.k.status(), {"held": True, "why": ["players"], "trouble": None})

    def test_an_error_in_the_look_does_not_end_the_keeper(self):
        self.k.look = lambda: 1 / 0
        self.k.step(), self.k.step()
        self.assertEqual(len(self.lines), 1)
        self.k.look = lambda: ["players"]
        self.k.step()
        self.assertTrue(self.k.status()["held"])

    def test_one_thread_asks_all_along(self):
        """Windows drops a request when the thread that made it ends."""
        threads, twice = [], threading.Event()

        def ask(on):
            threads.append(threading.current_thread().name)
            if len(threads) == 2:
                twice.set()
            return True
        looks = iter([["players"], []])
        A.Keeper(lambda: next(looks, []), ask=ask, every=0.01).start()
        self.assertTrue(twice.wait(10))
        self.assertEqual(threads, ["awake", "awake"])


class TheBridge(unittest.TestCase):
    """What the keeper looks at: hand.js's logins, the players' last line, a practice night."""

    def setUp(self):
        keep = dict(bridge.DMS), dict(bridge.HAND_STATE), bridge.AWAKE_TABLE, bridge.PRACTICE

        def back():
            bridge.DMS.clear(), bridge.DMS.update(keep[0])
            bridge.HAND_STATE.clear(), bridge.HAND_STATE.update(keep[1])
            bridge.AWAKE_TABLE, bridge.PRACTICE = keep[2:]
        self.addCleanup(back)
        bridge.DMS.clear(), bridge.HAND_STATE.clear()
        bridge.AWAKE_TABLE, bridge.PRACTICE = A.Table(), None

    @staticmethod
    def dm(*history):
        return types.SimpleNamespace(state={"history": [{"role": r, "t": t} for r, t in history]})

    def test_the_last_line_is_a_players_or_a_roll_never_the_dms(self):
        self.assertIsNone(bridge.last_player_line())
        bridge.DMS.update(campaign=self.dm(("player", 50), ("dm", 90)), tutorial=self.dm(("roll", 70), ("note", 95)))
        self.assertEqual(bridge.last_player_line(), 70)

    def test_a_player_on_the_sandbox_map_counts_and_an_old_word_does_not(self):
        now = time.time()
        bridge.HAND_STATE["campaign"] = said(now - bridge.HAND_STATE_SECONDS - 1, ("ann", True, False))
        self.assertEqual(bridge.awake_for(), [])
        bridge.HAND_STATE["tutorial"] = said(now, ("gm", True, True), ("ben", True, False))
        self.assertEqual(bridge.awake_for(), ["players"])

    def test_a_practice_night_counts_until_it_is_idle_or_long_past_its_end(self):
        now = time.time()
        for state, until, want in (("on", now + 60, ["practice"]), ("ending", now - 60, ["practice"]), ("idle", now + 60, []),
                                   ("on", now - 2 * HOUR, [])):
            bridge.PRACTICE = types.SimpleNamespace(state=state, night={"until": until})
            self.assertEqual(bridge.awake_for(), want, state)

    def test_the_bridges_keeper_looks_there(self):
        bridge.HAND_STATE["campaign"] = said(time.time(), ("ann", True, False))
        self.assertEqual(bridge.AWAKE.look(), ["players"])


if __name__ == "__main__":
    unittest.main()
