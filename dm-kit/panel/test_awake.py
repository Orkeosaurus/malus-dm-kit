"""Tests for awake.py: python -m unittest test_awake"""
import threading
import time
import unittest

import awake as A
import bridge


def said(t, *users):
    """What hand.js last said for a map: (active, gm) for each login."""
    return {"t": t, "users": [{"active": a, "gm": g} for a, g in users]}


PLAYER, GONE, GM = (True, False), (False, False), (True, True)


class WhoIsIn(unittest.TestCase):
    def test_a_player_logged_in_counts_and_a_gm_login_does_not(self):
        self.assertTrue(A.player_in([said(100, GM, PLAYER)], 110))
        self.assertFalse(A.player_in([said(100, GM, GONE)], 110))

    def test_an_old_word_counts_for_nothing(self):
        self.assertFalse(A.player_in([said(100, PLAYER)], 100 + A.FRESH))

    def test_either_map_counts(self):
        self.assertTrue(A.player_in([said(100, GM), said(100, PLAYER)], 101))

    def test_an_older_hand_js_or_nothing_said_is_nobody(self):
        self.assertFalse(A.player_in([{"t": 100, "users": [{"name": "x"}]}, {"t": 100}, {}], 101))


class TheTable(unittest.TestCase):
    def setUp(self):
        self.t = A.Table()

    def test_nobody_in(self):
        self.assertFalse(self.t.on([said(1000, GM)], None, 1000))

    def test_a_player_comes_and_goes(self):
        self.assertTrue(self.t.on([said(1000, PLAYER)], None, 1000))
        self.assertTrue(self.t.on([said(1500, GONE)], None, 1500), "an F5 or a dropped line")
        self.assertFalse(self.t.on([said(5000, GONE)], None, 1000 + A.GRACE + 1))

    def test_a_long_night_lasts_as_long_as_somebody_plays(self):
        for h in range(9):
            now = 1000 + h * 3600
            self.assertTrue(self.t.on([said(now, PLAYER)], now - 1800, now), f"hour {h}")

    def test_a_window_left_open_does_not_hold_the_pc_all_night(self):
        now = 1000
        while now < 1000 + A.QUIET:
            self.assertTrue(self.t.on([said(now, PLAYER)], 900, now))
            now += 60
        self.assertFalse(self.t.on([said(now + 60, PLAYER)], 900, now + 60))

    def test_the_first_line_after_that_holds_it_again(self):
        self.t.on([said(1000, PLAYER)], None, 1000)
        now = 1000
        while now < 1000 + 2 * A.QUIET:                # still logged in all the while
            now += 60
            self.t.on([said(now, PLAYER)], None, now)
        self.assertFalse(self.t.on([said(now, PLAYER)], None, now))
        self.assertTrue(self.t.on([said(now, PLAYER)], now - 5, now))

    def test_players_back_the_next_evening_hold_it_from_their_login(self):
        self.t.on([said(1000, PLAYER)], 1000, 1000)
        later = 1000 + 20 * 3600
        self.assertTrue(self.t.on([said(later, PLAYER)], 1000, later))


class TheKeeper(unittest.TestCase):
    def setUp(self):
        self.asked, self.lines, self.game = [], [], False
        self.k = A.Keeper(look=lambda now: self.game, ask=lambda on: self.asked.append(on) or True, log=self.lines.append)

    def test_it_asks_only_when_something_changes(self):
        self.k.step()
        self.game = True
        self.k.step(), self.k.step()
        self.game = False
        self.k.step(), self.k.step()
        self.assertEqual(self.asked, [True, False])
        self.assertEqual(self.lines, ["awake: the PC is kept awake (players)", "awake: the PC may sleep again"])

    def test_a_practice_night_and_players_each_hold_it(self):
        self.game = True
        self.k.hold("practice")
        self.k.step()
        self.assertEqual(self.k.status(), {"held": True, "why": ["players", "practice"], "trouble": None})
        self.k.hold("practice", False)
        self.k.step()
        self.assertEqual(self.asked, [True], "the players still hold it")

    def test_a_refusal_is_tried_again_and_said_once(self):
        answers = [False, False, True]
        self.k.ask = lambda on: answers.pop(0)
        self.k.hold("practice")
        self.k.step(), self.k.step()
        self.assertFalse(self.k.status()["held"])
        self.assertEqual(len(self.lines), 1)
        self.k.step()
        self.assertEqual(self.k.status(), {"held": True, "why": ["practice"], "trouble": None})

    def test_an_error_in_the_look_does_not_end_the_keeper(self):
        self.k.look = lambda now: 1 / 0
        self.k.step(), self.k.step()
        self.assertEqual(len(self.lines), 1)
        self.k.look = lambda now: True
        self.k.step()
        self.assertTrue(self.k.status()["held"])

    def test_one_thread_asks_whoever_names_the_reason(self):
        """Windows drops a request when the thread that made it ends."""
        threads, asked = [], threading.Event()
        k = A.Keeper(ask=lambda on: threads.append(threading.current_thread().name) or asked.set() or True)
        k.start()
        for on in (True, False):
            asked.clear()
            th = threading.Thread(target=k.hold, args=("practice", on))
            th.start(), th.join()
            self.assertTrue(asked.wait(5))
        self.assertEqual(threads, ["awake", "awake"])


class TheBridge(unittest.TestCase):
    """What the keeper looks at: hand.js's logins and the players' last line, in either conversation."""

    def setUp(self):
        keep = dict(bridge.DMS), dict(bridge.HAND_STATE), bridge.AWAKE_TABLE, bridge.AWAKE
        def back():
            bridge.DMS.clear(), bridge.DMS.update(keep[0])
            bridge.HAND_STATE.clear(), bridge.HAND_STATE.update(keep[1])
            bridge.AWAKE_TABLE, bridge.AWAKE = keep[2:]
        self.addCleanup(back)
        bridge.DMS.clear(), bridge.HAND_STATE.clear()
        bridge.AWAKE_TABLE, bridge.AWAKE = A.Table(), A.Keeper(ask=lambda on: True)

    @staticmethod
    def dm(*history):
        d = bridge.DM.__new__(bridge.DM)
        d.state = {"history": [{"role": r, "t": t} for r, t in history]}
        return d

    def test_the_last_line_is_a_players_or_a_roll_never_the_dms(self):
        self.assertIsNone(bridge.last_player_line())
        bridge.DMS.update(campaign=self.dm(("player", 50), ("dm", 90)), tutorial=self.dm(("roll", 70), ("note", 95)))
        self.assertEqual(bridge.last_player_line(), 70)

    def test_a_player_on_the_sandbox_map_holds_it_as_well(self):
        now = time.time()
        bridge.HAND_STATE["campaign"] = said(now - 900, GM)
        self.assertFalse(bridge.game_on(now))
        bridge.HAND_STATE["tutorial"] = said(now, GM, PLAYER)
        self.assertTrue(bridge.game_on(now))

    def test_a_practice_night_names_its_reason(self):
        night = bridge.PRACTICE
        self.addCleanup(setattr, bridge, "PRACTICE", night)
        made = {}
        class Night:
            def __init__(self, **kw): made.update(kw)
            def begin(self, **kw): return {"ok": False}
        for where, name, new in ((bridge.PR, "Night", Night), (bridge, "practice_refuse", lambda: None)):
            self.addCleanup(setattr, where, name, getattr(where, name))
            setattr(where, name, new)
        bridge.PRACTICE = None
        bridge.DMS["tutorial"] = type("D", (), {"vote_cfg": lambda self: ("off",)})()
        bridge.practice_op({"op": "begin"})
        made["awake"](True)
        self.assertEqual(bridge.AWAKE.status()["why"], ["practice"])
        made["awake"](False)
        self.assertEqual(bridge.AWAKE.status()["why"], [])


if __name__ == "__main__":
    unittest.main()
