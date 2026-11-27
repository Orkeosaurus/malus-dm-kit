"""Unit tests for roster.py: the DM's "Who is here" block (issue #24, brief project-files/briefs/npc-state-movement.md,
section 3). Run in the panel folder:  python -m unittest test_roster -v
"""
import unittest

import roster as RO


def e(key, line, by="dm", yards=5.0, **more):
    return {"key": key, "line": line, "by": by, "yards": yards, **more}


INN = [e("marta|bar|serving", "Marta Holz: behind the bar, taproom, 6 yd from Gundrik. Doing: serving.", yards=6),
       e("bandit|yard|wait", "Bandit 1 to 3 (hidden): behind the yard wall, 14 yd from Miri. Doing: lying in wait.", yards=14)]
WILMA = [{"key": "wilma", "name": "Wilma Rook", "place": "stable yard"}]


class WholeList(unittest.TestCase):
    def test_first_prompt_hands_the_whole_list_with_the_header(self):
        r = RO.Roster()
        r.post("s1", "The Seven Rays", INN, WILMA)
        b = r.block(first=True)
        self.assertTrue(b.startswith(RO.HEADER))
        self.assertIn("- Marta Holz: behind the bar", b)
        self.assertIn("- Bandit 1 to 3 (hidden)", b)
        self.assertIn("No state yet: Wilma Rook (stable yard)", b)

    def test_a_scene_change_hands_the_whole_list(self):
        r = RO.Roster()
        r.post("s1", "Inn", INN, [])
        r.block(first=True)
        r.post("s2", "Yard", [e("horse", "Horse 1: pen. Doing: eating.")], [])
        self.assertIn("- Horse 1: pen", r.block())

    def test_a_full_post_after_a_rebuild_hands_the_whole_list(self):
        r = RO.Roster()
        r.post("s1", "Inn", INN, [])
        r.block(first=True)
        r.post("s1", "Inn", INN, [], full=True)
        self.assertIn("- Marta Holz", r.block())

    def test_twelve_lines_at_most_then_a_count(self):
        r = RO.Roster()
        many = [e(f"k{i}", f"Patron {i}: taproom.", yards=i) for i in range(15)]
        r.post("s1", "Inn", many, [])
        b = r.block(first=True)
        self.assertEqual(sum(1 for l in b.splitlines() if l.startswith("- Patron")), 12)
        self.assertIn("(+3 more: call status)", b)
        self.assertIn("- Patron 0:", b, "nearest first, as posted")


class ChangedLines(unittest.TestCase):
    def setUp(self):
        self.r = RO.Roster()
        self.r.post("s1", "Inn", INN, WILMA)
        self.r.block(first=True)

    def test_nothing_changed_gives_nothing(self):
        self.r.post("s1", "Inn", INN, WILMA)
        self.assertEqual(self.r.block(), "")

    def test_the_gm_hand_moving_a_token_gives_that_one_line(self):
        moved = [INN[0], e("bandit|cellar|wait", "Bandit 1 to 3 (hidden): cellar, 20 yd from Miri. Doing: lying in wait.", by="gm")]
        self.r.post("s1", "Inn", moved, WILMA)
        b = self.r.block()
        self.assertIn("- Bandit 1 to 3 (hidden): cellar", b)
        self.assertNotIn("Marta", b)
        self.assertNotIn("No state yet", b, "named once per visit")
        self.assertEqual(self.r.block(), "", "handed once")

    def test_the_dms_own_line_gives_nothing(self):
        own = [e("marta|bar|counting", "Marta Holz: behind the bar. Doing: counting the takings.", by="dm"), INN[1]]
        self.r.post("s1", "Inn", own, WILMA)
        self.assertEqual(self.r.block(), "")

    def test_a_routine_walking_gives_nothing_and_a_fight_stopping_it_gives_its_line(self):
        # NPC movement Build 2: a follow or a beat moved the token (the DM's own plan); a fight took the routine off
        walked = [e("marta|yard|counting", "Marta Holz: the yard. Doing: counting the takings. Routine: follows Miri.", by="routine"), INN[1]]
        self.r.post("s1", "Inn", walked, WILMA)
        self.assertEqual(self.r.block(), "")
        stopped = [e("marta|yard|counting|stopped", "Marta Holz: the yard. Routine stopped by the fight (was: follows Miri).", by="fight"), INN[1]]
        self.r.post("s1", "Inn", stopped, WILMA)
        self.assertIn("- Marta Holz: the yard. Routine stopped by the fight (was: follows Miri).", self.r.block())

    def test_peek_shows_the_last_post_and_hands_nothing(self):
        self.r.post("s1", "Inn", INN, WILMA)
        p = self.r.peek()
        self.assertEqual((p["scene"], p["sceneName"], len(p["lines"])), ("s1", "Inn", len(INN)))
        self.assertIn("- ", self.r.block(first=True), "peeking used nothing up")

    def test_a_trigger_or_someone_else_adding_a_token(self):
        more = INN + [e("guard", "Guard: by the door. Doing: watching.", by="trigger")]
        self.r.post("s1", "Inn", more, WILMA)
        self.assertIn("- Guard: by the door", self.r.block())

    def test_a_new_stateless_token_is_named_once(self):
        self.r.post("s1", "Inn", INN, WILMA + [{"key": "horse", "name": "Horse 2", "place": "pen"}])
        b = self.r.block()
        self.assertIn("No state yet: Horse 2 (pen)", b)
        self.assertNotIn("Wilma", b)

    def test_a_new_visit_names_the_stateless_again(self):
        self.r.post("s2", "Yard", [], [])
        self.r.block()
        self.r.post("s1", "Inn", INN, WILMA)
        self.assertIn("Wilma Rook", self.r.block())

    def test_no_post_gives_nothing(self):
        self.assertEqual(RO.Roster().block(first=True), "")


class Posts(unittest.TestCase):
    def test_a_bad_post_is_refused_and_keeps_the_last(self):
        r = RO.Roster()
        r.post("s1", "Inn", INN, [])
        self.assertFalse(r.post("s1", "Inn", "not a list", []))
        self.assertIn("Marta", r.block(first=True))

    def test_lines_are_cut_to_a_sane_length(self):
        r = RO.Roster()
        r.post("s1", "Inn", [e("x", "X: " + "y" * 500)], [])
        line = [l for l in r.block(first=True).splitlines() if l.startswith("- X")][0]
        self.assertLessEqual(len(line), RO.MAX_LINE + 2)


if __name__ == "__main__":
    unittest.main()


# ---------- in the bridge: POST /roster's store and the block's place in the prompt ----------
from test_do_lines import BridgeBase  # noqa: E402


class TestRosterInPrompt(BridgeBase):
    def test_the_block_rides_after_the_digest_and_once_until_something_changes(self):
        d = self.dm
        d.roster.post("s1", "Old Toll Inn", [{"key": "k1", "line": "Marta: by the bar, 3 yd from Miri. Doing: wiping.",
                                              "by": "dm", "yards": 3}], [])
        p = d._compose("player", "[As Miri] I order an ale.", self.cfg)
        self.assertIn(RO.HEADER, p)
        self.assertLess(p.index(RO.HEADER), p.index("[As Miri] I order an ale."))
        self.assertIn("- Marta: by the bar", p)
        p2 = d._compose("player", "[As Miri] And another.", self.cfg)
        self.assertNotIn(RO.HEADER, p2)                                 # nothing changed
        d.roster.post("s1", "Old Toll Inn", [{"key": "k2", "line": "Marta: at the stair. Doing: going up.",
                                              "by": "gm", "yards": 6}], [])
        p3 = d._compose("player", "[As Miri] I follow her.", self.cfg)
        self.assertIn("- Marta: at the stair", p3)

    def test_a_desk_prompt_has_none_and_a_bad_post_is_refused(self):
        d = self.dm
        self.assertFalse(d.roster.post("s1", "Inn", "not a list"))
        self.assertEqual(d._roster_block(), "")
