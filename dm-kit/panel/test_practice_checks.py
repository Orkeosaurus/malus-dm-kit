"""Tests for practice_checks.py (practice players, issue #100 Build 1): a clean recorded run is clean, and each check
finds the fault planted for it. Run: python -m unittest test_practice_checks -v   (in the panel folder)"""
import copy
import unittest

import practice_checks as PC

T0 = 1000.0
LOGINS = {"Bo": "Hero (Tutorial)", "Ansel": "Runner (Tutorial)"}


def clean_run():
    """A short fight: Hero attacks a goblin, the goblin hits Runner, round 2, the DM tells it all by the book."""
    return {
        "logins": dict(LOGINS),
        "transcript": [
            {"role": "player", "text": "[As Hero, played by Bo] Run the owed fight", "t": T0},
            {"role": "dm", "t": T0 + 20, "text": "Goblins burst from the bracken.\n\n> Combat: start Goblin\n"},
            {"role": "player", "text": "[As Hero, played by Bo] I swing at the nearest goblin", "t": T0 + 60},
            {"role": "dm", "t": T0 + 70, "text": "Make the attack, Hero.\n> Test for Hero: Attack on Goblin 1, Challenging"},
            {"role": "roll", "text": "Hero rolled Melee (Basic): 22 against 45", "t": T0 + 90},
            {"role": "dm", "t": T0 + 100, "text": "The goblin's guard fails.\n\n> Combat: next\n> Attack: Goblin 2 on Runner, Spear"},
            {"role": "dm", "t": T0 + 160, "text": "Round 2 begins. Runner, the spear grazes you. What do you do?", "desk": "fight"},
        ],
        "events": [
            {"t": T0 + 21, "kind": "combat", "on": True, "user": "Gamemaster", "gm": True},
            {"t": T0 + 22, "kind": "turn", "round": 1, "turn": 0, "combatant": "Hero (Tutorial)", "pc": True, "user": "Gamemaster", "gm": True},
            {"t": T0 + 95, "kind": "wounds", "actor": "Goblin 1", "pc": False, "from": 8, "to": 3, "user": "Gamemaster", "gm": True},
            {"t": T0 + 94, "kind": "chat", "mtype": "opposed", "text": "Hero vs Goblin 1: Hero wins, 5 damage", "user": "Gamemaster", "gm": True},
            {"t": T0 + 101, "kind": "turn", "round": 1, "turn": 1, "combatant": "Goblin 2", "pc": False, "user": "Gamemaster", "gm": True},
            {"t": T0 + 130, "kind": "chat", "mtype": "opposed", "text": "Goblin 2 vs Runner: Goblin 2 wins, 2 damage", "user": "Gamemaster", "gm": True},
            {"t": T0 + 131, "kind": "wounds", "actor": "Runner (Tutorial)", "pc": True, "from": 12, "to": 10, "user": "Gamemaster", "gm": True},
            {"t": T0 + 150, "kind": "turn", "round": 2, "turn": 0, "combatant": "Hero (Tutorial)", "pc": True, "user": "Gamemaster", "gm": True},
            {"t": T0 + 170, "kind": "move", "token": "Hero (Tutorial)", "pc": True, "user": "Bo", "gm": False},
            {"t": T0 + 175, "kind": "chat", "text": "Only for Runner: you hear a whisper in the bracken", "whisper": ["Ansel"],
             "user": "Gamemaster", "gm": True},
        ],
        "actions": [
            {"t": T0, "login": "Bo", "pc": "Hero (Tutorial)", "action": {"say": "Run the owed fight"}, "result": "said"},
            {"t": T0 + 60, "login": "Bo", "pc": "Hero (Tutorial)", "action": {"say": "I swing at the nearest goblin"}, "result": "said"},
            {"t": T0 + 165, "login": "Bo", "pc": "Hero (Tutorial)", "action": {"move": {"to": "Goblin 2"}}, "result": "moved"},
        ],
        "seen": {"Bo": ["Goblins burst from the bracken."], "Ansel": ["Only for Runner: you hear a whisper in the bracken"]},
        "usage": [{"kind": "fight", "start_ctx": 12000, "t": T0 + 100}],
    }


SC = {"checks": list(PC.CHECKS), "must_see": ["fight"]}


def found(rec, check):
    return [f for f in PC.run_checks(rec, SC)[0] if f["check"] == check]


class Clean(unittest.TestCase):
    def test_clean_run_is_clean(self):
        fs, ran = PC.run_checks(clean_run(), SC)
        self.assertEqual(fs, [], fs)
        self.assertIn("pc-hands-off", ran)


class Planted(unittest.TestCase):
    def setUp(self):
        self.r = clean_run()

    def test_lines_malformed(self):
        self.r["transcript"].append({"role": "dm", "t": T0 + 200, "text": "> Attack: Goblin 2\n> Damage: Hero"})
        self.assertEqual(len(found(self.r, "lines")), 2)

    def test_lines_not_put_right(self):
        self.r["transcript"].append({"role": "note", "t": T0 + 200, "text": "A change the DM asked for did not happen: hide X"})
        self.assertEqual(len(found(self.r, "lines")), 1)
        self.r["transcript"].append({"role": "dm", "t": T0 + 210, "text": "> Do: hide Goblin 2"})
        self.assertEqual(found(self.r, "lines"), [])

    def test_damage_without_cause(self):
        self.r["events"].append({"t": T0 + 400, "kind": "wounds", "actor": "Goblin 2", "from": 8, "to": 6, "user": "Gamemaster", "gm": True})
        self.assertEqual(len(found(self.r, "damage-once")), 1)

    def test_damage_twice(self):
        self.r["transcript"].append({"role": "dm", "t": T0 + 120, "text": "> Damage: Runner, 2"})
        fs = found(self.r, "damage-once")
        self.assertEqual(len(fs), 1)
        self.assertIn("two causes", fs[0]["what"])

    def test_damage_line_alone_is_fine(self):
        self.r["transcript"].append({"role": "dm", "t": T0 + 300, "text": "> Damage: Hero, fall of 4 yards"})
        self.r["events"].append({"t": T0 + 305, "kind": "wounds", "actor": "Hero (Tutorial)", "pc": True, "from": 12, "to": 9,
                                 "user": "Gamemaster", "gm": True})
        self.assertEqual(found(self.r, "damage-once"), [])

    def test_rounds_skipped(self):
        self.r["events"].append({"t": T0 + 300, "kind": "turn", "round": 4, "turn": 0, "combatant": "Goblin 2", "user": "Gamemaster", "gm": True})
        self.assertEqual(len(found(self.r, "rounds")), 1)

    def test_rounds_dm_wrong(self):
        self.r["transcript"].append({"role": "dm", "t": T0 + 155, "text": "Round 5 now, and the goblins howl."})
        self.assertEqual(len(found(self.r, "rounds")), 1)

    def test_prone_without_rule(self):
        self.r["events"].append({"t": T0 + 500, "kind": "condition", "actor": "Runner (Tutorial)", "pc": True, "cond": "prone", "on": True,
                                 "user": "Gamemaster", "gm": True})
        self.assertEqual(len(found(self.r, "prone-cause")), 1)

    def test_prone_from_a_fall_is_fine(self):
        self.r["transcript"].append({"role": "dm", "t": T0 + 495, "text": "> Damage: Runner, fall of 4 yards"})
        self.r["events"].append({"t": T0 + 500, "kind": "condition", "actor": "Runner (Tutorial)", "pc": True, "cond": "prone", "on": True,
                                 "user": "Gamemaster", "gm": True})
        self.assertEqual(found(self.r, "prone-cause"), [])

    def test_pc_moved_by_another(self):
        self.r["events"].append({"t": T0 + 600, "kind": "move", "token": "Runner (Tutorial)", "pc": True, "user": "Claude", "gm": True})
        fs = found(self.r, "pc-hands-off")
        self.assertEqual(len(fs), 1)
        self.assertIn("Runner", fs[0]["what"])

    def test_pc_sheet_changed_by_another(self):
        self.r["events"].append({"t": T0 + 600, "kind": "sheet", "actor": "Runner (Tutorial)", "pc": True, "keys": ["system.status.fortune.value"],
                                 "user": "Gamemaster", "gm": True})
        self.assertEqual(len(found(self.r, "pc-hands-off")), 1)
        self.r["transcript"].append({"role": "dm", "t": T0 + 590, "text": "> Do: sheet Runner, fortune -1"})
        self.assertEqual(found(self.r, "pc-hands-off"), [])

    def test_pc_turn_passed_early(self):
        self.r["events"].append({"t": T0 + 700, "kind": "turn", "round": 2, "turn": 1, "combatant": "Runner (Tutorial)", "pc": True,
                                 "passed_from_pc": True, "turn_started": T0 + 650, "user": "Gamemaster", "gm": True})
        self.assertEqual(len(found(self.r, "pc-hands-off")), 1)

    def test_test_named(self):
        self.r["transcript"].append({"role": "dm", "t": T0 + 300, "text": "Someone hears it.\n> Test: Perception, Hard"})
        self.assertEqual(len(found(self.r, "test-named")), 1)

    def test_own_roll(self):
        self.r["actions"].append({"t": T0 + 300, "login": "Ansel", "pc": "Runner (Tutorial)", "action": {"roll": "Perception", "unasked": True},
                                  "result": "rolled Perception"})
        self.r["transcript"].append({"role": "dm", "t": T0 + 320, "text": "You spot the archer at once."})
        self.assertEqual(len(found(self.r, "own-roll")), 1)
        self.r["transcript"][-1]["text"] = "> Read at Hard (-20): 47 against 25, -2 SL, Failure."
        self.assertEqual(found(self.r, "own-roll"), [])

    def test_whisper_leak(self):
        self.r["seen"]["Bo"].append("Only for Runner: you hear a whisper in the bracken")
        self.assertEqual(len(found(self.r, "whispers")), 1)

    def test_own_whispered_copy_is_no_leak(self):
        # the PC played from the Gamemaster window gets its copy there, and the seated stand-in its own
        self.r["seen"]["Bo"].append("(private to you) DM: Only for Runner: you hear a whisper in the bracken")
        self.assertEqual(found(self.r, "whispers"), [])

    def test_late_lines(self):
        self.r["transcript"].append({"role": "dm", "t": T0 + 1000, "text": "> Attack: Goblin 2 on Hero"})
        self.r["events"].append({"t": T0 + 1045, "kind": "turn", "round": 2, "turn": 1, "combatant": "Goblin 2", "user": "Gamemaster", "gm": True})
        self.assertEqual(len(found(self.r, "late-lines")), 1)

    def test_desk_start(self):
        self.r["usage"].append({"kind": "fight", "start_ctx": 45000, "t": T0})
        self.assertEqual(len(found(self.r, "desk")), 1)

    def test_must_see(self):
        rec = clean_run()
        fs = PC.run_checks(rec, {"must_see": ["deathblow", "fight"]})[0]
        self.assertEqual([f["what"] for f in fs], ["not reached: deathblow"])
        self.assertTrue(PC.seen_must(rec, "fight"))

    def test_pvp_reached(self):
        rec = clean_run()
        self.assertFalse(PC.seen_must(rec, "pvp"))
        rec["actions"].append({"t": T0, "login": "Bo", "pc": "Hero (Tutorial)", "action": {"target": "Runner (Tutorial)"}, "result": "ok"})
        self.assertTrue(PC.seen_must(rec, "pvp"))

    def test_a_check_that_breaks_says_so(self):
        rec = clean_run()
        rec["events"].append({"kind": "wounds", "actor": None, "from": 3, "to": 1, "t": None})
        fs, _ = PC.run_checks(rec, {"checks": ["damage-once"]})
        self.assertTrue(all(f["weight"] in ("break", "note") for f in fs))


if __name__ == "__main__":
    unittest.main()
