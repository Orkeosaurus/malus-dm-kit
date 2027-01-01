"""Foundry's tracker on the DM's prompt (tracker.py; issue #141, brief project-files/briefs/rehearsal-fixes.md, part 3).
Run in the panel folder:  python -m unittest test_tracker -v"""
import time
import unittest

import bridge as B
import tracker as TR
import watch as W
from test_scene_view import SceneCase, setUpModule, tearDownModule  # noqa: F401  (its bridge with a faked Claude Code)

FIGHT = {"round": 2, "turn": "Brakka", "pc": True, "next": "Goblin 1", "nextPC": False, "hidden": False, "acted": False}


def state(fight=FIGHT, ago=0.0):
    return {"t": time.time() - ago, "users": [], "tokens": [], "fight": fight}


class Pure(unittest.TestCase):
    def test_the_line_says_whose_turn_and_who_ends_it(self):
        self.assertEqual(TR.line(state()), "[Tracker now: round 2, Brakka's turn (a player character: only their player ends it); "
                                           "then Goblin 1. The table sees this: name no other turn or round.]")
        self.assertIn("Goblin 1's turn (yours to play); then Ysolde (a player character).",
                      TR.line(state({"round": 3, "turn": "Goblin 1", "pc": False, "next": "Ysolde", "nextPC": True})))
        self.assertNotIn("then", TR.line(state(dict(FIGHT, next=None))))

    def test_a_foe_that_has_acted_is_not_told_to_play_its_turn(self):
        struck = dict(FIGHT, turn="Goblin 1", pc=False, acted=True)
        self.assertIn("Goblin 1's turn (yours, its Action this Round made: once any Deathblow or extra strike is done, end its turn with "
                      "\"> Combat: next\")", TR.line(state(struck)))
        self.assertIn("Brakka's turn (a player character, their Action this Round made, so offer no other but a Deathblow, a second strike or a Furious Assault code has told you of: only their player ends it)",
                      TR.line(state(dict(FIGHT, acted=True))))

    def test_what_an_oops_costs_this_round_is_on_the_line(self):   # (#199)
        costs = "By an Oops! (Core p. 160): they act last this Round"
        self.assertIn(f"then Goblin 1. {costs}. The table sees this:", TR.line(state(TR.clean(dict(FIGHT, oops=costs)))))
        self.assertNotIn("oops", TR.clean(dict(FIGHT, oops=" ")))
        self.assertNotIn("oops", TR.clean(dict(FIGHT, oops=["x"])))

    def test_no_fight_or_an_old_report_says_nothing(self):
        for st in (None, {}, state(None), state(ago=TR.SECONDS + 1), {"t": time.time()}):
            self.assertEqual(TR.line(st), "")
            self.assertIsNone(TR.now_on(st))

    def test_a_hidden_foes_turn_is_the_dms_alone(self):
        line = TR.line(state(dict(FIGHT, turn="Assassin", pc=False, hidden=True, next="Ysolde", nextPC=True)))
        self.assertEqual(line, "[Tracker now: round 2, Assassin's turn (yours to play; hidden: the table sees \"Someone unseen\", so "
                               "never name it); then Ysolde (a player character). Name no other turn or round.]")

    def test_clean_keeps_its_facts_and_nothing_odd(self):
        self.assertEqual(TR.clean(dict(FIGHT, more="x")), FIGHT)
        self.assertEqual(TR.clean({"turn": "A" * 90, "round": "x", "pc": "yes"}),
                         {"round": 1, "turn": "A" * 60, "pc": False, "next": None, "nextPC": False, "hidden": False, "acted": False})
        for bad in (None, [], "x", {}, {"round": 2}):
            self.assertIsNone(TR.clean(bad))


class OnThePrompt(SceneCase):
    def tearDown(self):
        B.HAND_STATE.pop("campaign", None)
        super().tearDown()

    def prompt(self, text="I swing at it.", kind="player"):
        self.d.say(text, kind)
        for _ in range(100):
            if self.procs and self.procs[-1].prompts and not self.d.busy and self.d.inbox.empty():
                return self.procs[-1].prompts[-1]
            time.sleep(0.05)
        self.fail("no prompt came")

    def test_a_prompt_in_a_fight_carries_the_tracker_just_above_the_line_it_answers(self):
        B.HAND_STATE["campaign"] = state()
        p = self.prompt("[As Ysolde, played by Kim] I swing at it.")
        self.assertIn("[Tracker now: round 2, Brakka's turn", p)
        self.assertLess(p.index("[Tracker now:"), p.index("[As Ysolde, played by Kim]"))

    def test_a_stop_tells_the_dm_to_leave_the_fight_on_the_tracker(self):
        B.HAND_STATE["campaign"] = state()
        p = self.prompt("[As Ysolde, played by Kim] (DM, can we stop here for tonight?)")
        self.assertIn("leave the fight on the tracker", p)
        B.HAND_STATE["campaign"] = state()
        self.assertNotIn("leave the fight", self.prompt("[As Ysolde, played by Kim] One more thing: I swing at it."))      # once

    def test_a_stop_stands_until_the_dm_plays_the_fight_on(self):
        B.HAND_STATE["campaign"] = state()
        for line, reply, stands in (("(DM, can we stop here for tonight?)", "Good night, all.", True),
                                    ("Thanks, good night!", "Sleep well.\n\n> Combat: end", True),
                                    ("Wait, one more Round!", "It swings.\n\n> Attack: Goblin 1 on Brakka", False)):
            self.replies = [reply]
            self.prompt("[As Ysolde, played by Kim] " + line)
            self.assertEqual(self.d._table_stopped(time.time()), stands, line)
        self.prompt("[As Ysolde, played by Kim] (DM, can we stop here for tonight?)")
        self.d.set_table("break", "the DM")                                 # the break's own state holds the nudges
        self.assertFalse(self.d._table_stopped(time.time()))

    def test_no_line_without_a_fight(self):
        B.HAND_STATE["campaign"] = state(None)
        self.assertNotIn("[Tracker now:", self.prompt())


class ASilentTable(SceneCase):
    """The nudges code sends without asking anybody (#142; the timer itself: test_watch.py, test_table_hand.py)."""
    def test_a_nudge_with_a_name_wants_a_line_and_the_usual_one_may_be_left(self):
        d = self.under_way()
        d.inbox.put(("quiet", W.FIGHT_NUDGE_PC.format(who="Brakka", minutes=5)))
        p = self.prompts(1, d)[-1]
        self.assertIn("Ask Brakka by name", p)
        self.assertNotIn(W.QUIET_TAIL, p)
        d.inbox.put(("quiet", ""))
        p = self.prompts(2, d)[-1]
        self.assertIn("If it would help, stir the scene", p)
        self.assertIn(W.QUIET_TAIL, p)

    def test_a_dm_that_says_nothing_to_a_nudge_is_asked_again_later(self):
        d = self.under_way()
        for reply, armed in (("> (quiet)", True), ("A shutter bangs. Who looks up?", False)):
            d.sched.activity(time.time() - 300)
            d.sched.fired("quiet", time.time())
            self.replies = [reply]
            n = sum(len(p.prompts) for p in self.procs)
            d.inbox.put(("quiet", ""))
            self.prompts(n + 1, d)
            self.assertEqual(d.sched.quiet_armed, armed, reply)
        d.sched.activity(time.time() - 300)
        d.sched.fired("quiet", time.time())
        d.stop_stands = time.time() - 300                                   # a table that has stopped is asked once
        self.replies = ["> (quiet)"]
        n = sum(len(p.prompts) for p in self.procs)
        d.inbox.put(("quiet", W.STOPPED_NUDGE.format(since=5)))
        self.assertNotIn(W.QUIET_TAIL, self.prompts(n + 1, d)[-1])
        self.assertFalse(d.sched.quiet_armed)


if __name__ == "__main__":
    unittest.main()
