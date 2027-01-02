"""Tests for practice_checks.py (practice players, issue #100 Build 1): a clean recorded run is clean, and each check
finds the fault planted for it. Run: python -m unittest test_practice_checks -v   (in the panel folder)"""
import copy
import json
import os
import tempfile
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

    def test_pc_carried_by_its_mount_is_no_slip(self):
        """mounts #111: a marked carry (the player's own move of the mount, or a Broken mount bolting) and the sheet's mount link."""
        self.r["events"].append({"t": T0 + 600, "kind": "move", "token": "Runner (Tutorial)", "pc": True, "mount": True, "user": "Gamemaster", "gm": True})
        self.r["events"].append({"t": T0 + 610, "kind": "sheet", "actor": "Runner (Tutorial)", "pc": True, "keys": ["system.status.mount.mounted"],
                                 "user": "Gamemaster", "gm": True})
        self.assertEqual(found(self.r, "pc-hands-off"), [])

    def test_pc_sheet_changed_by_another(self):
        self.r["events"].append({"t": T0 + 600, "kind": "sheet", "actor": "Runner (Tutorial)", "pc": True, "keys": ["system.status.fortune.value"],
                                 "user": "Gamemaster", "gm": True})
        self.assertEqual(len(found(self.r, "pc-hands-off")), 1)
        self.r["transcript"].append({"role": "dm", "t": T0 + 590, "text": "> Do: sheet Runner, fortune -1"})
        self.assertEqual(found(self.r, "pc-hands-off"), [])

    def test_pc_turn_passed_early(self):
        self.r["events"].append({"t": T0 + 700, "kind": "turn", "round": 2, "turn": 1, "combatant": "Goblin 2", "pc": False,
                                 "passed_from_pc": True, "passed": "Runner (Tutorial)", "turn_started": T0 + 650, "user": "Gamemaster", "gm": True})
        fs = found(self.r, "pc-hands-off")
        self.assertEqual(len(fs), 1)
        self.assertIn("Runner", fs[0]["what"])

    def test_an_order_put_anew_passes_no_turn(self):
        # 2027-01-01 06:54: Goblin 1 taken out of the order moved the places up; both shown in one second, no turn was anyone's
        ev = self.r["events"]
        ev.append({"t": T0 + 700, "kind": "turn", "round": 3, "turn": 1, "combatant": "Runner (Tutorial)", "pc": True, "user": "Gamemaster", "gm": True})
        ev.append({"t": T0 + 700, "kind": "turn", "round": 3, "turn": 0, "combatant": "Hero (Tutorial)", "pc": True, "passed_from_pc": True,
                   "passed": "Runner (Tutorial)", "turn_started": T0 + 700, "user": "Gamemaster", "gm": True})
        self.assertEqual(found(self.r, "pc-hands-off"), [])
        ev.append({"t": T0 + 720, "kind": "turn", "round": 3, "turn": 2, "combatant": "Goblin 2", "pc": False, "passed_from_pc": True,
                   "passed": "Hero (Tutorial)", "turn_started": T0 + 700, "user": "Gamemaster", "gm": True})
        self.assertEqual(len(found(self.r, "pc-hands-off")), 1)

    def test_a_tracker_catching_up_counts_what_the_player_did_before(self):
        # the practice night of 2026-12-12: Hero's turn was played while the tracker still showed Runner; then one burst
        ev = self.r["events"]
        ev.append({"t": T0 + 1000, "kind": "turn", "round": 3, "turn": 0, "combatant": "Runner (Tutorial)", "pc": True, "user": "Gamemaster", "gm": True})
        self.r["actions"].append({"t": T0 + 1300, "login": "Bo", "pc": "Hero (Tutorial)", "action": {"roll": ""}, "result": "rolled: Melee (Basic)"})
        ev.append({"t": T0 + 1500, "kind": "turn", "round": 3, "turn": 1, "combatant": "Hero (Tutorial)", "pc": True, "passed_from_pc": True,
                   "passed": "Runner (Tutorial)", "turn_started": T0 + 1000, "user": "Gamemaster", "gm": True})
        self.r["actions"].append({"t": T0 + 1100, "login": "Ansel", "pc": "Runner (Tutorial)", "action": {"roll": ""}, "result": "rolled: Ranged (Throwing)"})
        ev.append({"t": T0 + 1500.8, "kind": "turn", "round": 3, "turn": 2, "combatant": "Goblin 2", "pc": False, "passed_from_pc": True,
                   "passed": "Hero (Tutorial)", "turn_started": T0 + 1500, "user": "Gamemaster", "gm": True})
        self.assertEqual(found(self.r, "pc-hands-off"), [])
        self.r["actions"] = [a for a in self.r["actions"] if a["t"] != T0 + 1300]      # and with no act of Hero's at all: a break
        self.assertEqual(len(found(self.r, "pc-hands-off")), 1)

    def test_the_trackers_own_round_one_passes_nobodys_turn(self):
        # the fight's start: round 0 -> 1, the same combatant, 131 ms apart (practice nights 2026-12-11 and 12-12)
        self.r["events"].append({"t": T0 + 700.1, "kind": "turn", "round": 1, "turn": 0, "combatant": "Runner (Tutorial)", "pc": True,
                                 "passed_from_pc": True, "passed": "Runner (Tutorial)", "turn_started": T0 + 700, "user": "Gamemaster", "gm": True})
        self.assertEqual(found(self.r, "pc-hands-off"), [])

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
        # a stand-in was asked to defend at once and took its time over it (practice night, 2027-01-01, #223)
        self.r["actions"].append({"login": "Bo", "pc": "Hero (Tutorial)", "t": T0 + 1030, "action": {"defend": "Dodge"}, "result": "picked a defence: Defend with Dodge (26)"})
        self.assertEqual(found(self.r, "late-lines"), [])

    def test_desk_start(self):
        self.r["usage"].append({"kind": "fight", "start_ctx": 45000, "t": T0})
        self.assertEqual(len(found(self.r, "desk")), 1)

    def test_must_see(self):
        rec = clean_run()
        fs = PC.run_checks(rec, {"must_see": ["deathblow", "fight"]})[0]
        self.assertEqual([f["what"] for f in fs], ["not reached: deathblow"])
        self.assertTrue(PC.seen_must(rec, "fight"))

    def test_a_rule_by_code_is_not_seen_in_a_players_own_words(self):
        rec = clean_run()
        said = "I throw a bomb: does it scatter?"
        rec["transcript"].append({"role": "player", "text": f"[As Hero, played by Bo] {said}", "t": T0 + 200})
        rec["events"].append({"kind": "chat", "t": T0 + 200, "user": "Bo", "gm": False, "mtype": "ic", "text": said})
        self.assertFalse(PC.seen_must(rec, "scatter"))
        rec["transcript"].append({"role": "roll", "t": T0 + 210, "text": "The Bomb scatters (Core p. 163): 3 yards north."})
        self.assertTrue(PC.seen_must(rec, "scatter"))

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


ENGINE_HIT = ("[Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Goblin 2 attacked "
              "Runner (Tutorial) (Spear): 12 against 40 (+3 SL). Hit, head: 11 damage, 8 after armour and Toughness. "
              "Runner (Tutorial) Wounds 12 -> 4. Round 1.")


class Slips(unittest.TestCase):
    """Practice night slips (#105, brief practice-night-slips.md part C): the checks find only what broke."""

    def setUp(self):
        self.r = clean_run()

    # C3: a whisper leaks only by its whole text, and never when a public line carries the same words
    def test_whisper_whose_start_opens_a_public_line_is_no_leak(self):
        start = "Lambert's dagger attack on Forest Goblin 1 is still open"
        self.r["events"].append({"t": T0 + 200, "kind": "chat", "text": start + ", and the goblin snarls.", "whisper": [],
                                 "user": "Gamemaster", "gm": True})
        self.r["events"].append({"t": T0 + 284, "kind": "chat", "text": start + ": roll it from the button, Runner.",
                                 "whisper": ["Ansel"], "user": "Gamemaster", "gm": True})
        self.r["seen"]["Bo"].append(start + ", and the goblin snarls.")
        self.assertEqual(found(self.r, "whispers"), [])

    def test_whole_whisper_in_another_window_is_a_leak(self):
        self.r["seen"]["Bo"].append("DM:   Only for Runner:  you hear a whisper\n in the bracken")
        self.assertEqual(len(found(self.r, "whispers")), 1)

    def test_whisper_also_said_in_public_is_no_leak(self):
        self.r["events"].append({"t": T0 + 176, "kind": "chat", "text": "Only for Runner: you hear a whisper in the bracken",
                                 "whisper": [], "user": "Gamemaster", "gm": True})
        self.r["seen"]["Bo"].append("Only for Runner: you hear a whisper in the bracken")
        self.assertEqual(found(self.r, "whispers"), [])

    # C4: damage is counted by what code applied
    def _hit(self, t=T0 + 300):
        self.r["transcript"].append({"role": "roll", "t": t, "text": ENGINE_HIT})
        self.r["events"].append({"t": t - 1, "kind": "wounds", "actor": "Runner (Tutorial)", "pc": True, "from": 12, "to": 4,
                                 "user": "Gamemaster", "gm": True})

    def test_a_hit_with_a_bleeding_note_beside_it_is_one_cause(self):
        self._hit()
        self.r["events"].append({"t": T0 + 302, "kind": "chat", "text": "Runner: you are Bleeding. You could spend Resolve...",
                                 "whisper": ["Ansel"], "user": "Gamemaster", "gm": True})
        self.assertEqual(found(self.r, "damage-once"), [])

    def test_a_damage_line_for_oops_after_a_hit_is_fine(self):
        self._hit()
        self.r["transcript"].append({"role": "dm", "t": T0 + 320, "text": "> Damage: Runner, 1, Oops! table, ignores armour and Toughness"})
        self.r["events"].append({"t": T0 + 321, "kind": "wounds", "actor": "Runner (Tutorial)", "pc": True, "from": 4, "to": 3,
                                 "user": "Gamemaster", "gm": True})
        self.assertEqual(found(self.r, "damage-once"), [])

    def test_a_plain_damage_line_soon_after_a_code_hit_is_a_break(self):
        self._hit()
        self.r["transcript"].append({"role": "dm", "t": T0 + 320,
                                     "text": "> Damage: Runner, 1, head, ignores armour and Toughness, the Fortune reroll replaced the first result"})
        self.r["events"].append({"t": T0 + 321, "kind": "wounds", "actor": "Runner (Tutorial)", "pc": True, "from": 4, "to": 3,
                                 "user": "Gamemaster", "gm": True})
        fs = found(self.r, "damage-once")
        self.assertEqual(len(fs), 1, fs)
        self.assertEqual(fs[0]["weight"], "break")
        self.assertIn("after code applied", fs[0]["what"])

    def test_a_damage_line_long_after_a_hit_is_fine(self):
        self._hit()
        self.r["transcript"].append({"role": "dm", "t": T0 + 400, "text": "> Damage: Runner, 1"})
        self.r["events"].append({"t": T0 + 401, "kind": "wounds", "actor": "Runner (Tutorial)", "pc": True, "from": 4, "to": 3,
                                 "user": "Gamemaster", "gm": True})
        self.assertEqual(found(self.r, "damage-once"), [])

    def test_a_loss_with_no_line_is_a_break(self):
        self.r["events"].append({"t": T0 + 900, "kind": "wounds", "actor": "Runner (Tutorial)", "pc": True, "from": 10, "to": 7,
                                 "user": "Gamemaster", "gm": True})
        self.assertEqual(len(found(self.r, "damage-once")), 1)

    def test_a_loss_told_by_its_numbers_is_fine(self):
        self.r["transcript"].append({"role": "roll", "t": T0 + 905, "text": ENGINE_HIT.replace("12 -> 4", "10 -> 7")})
        self.r["events"].append({"t": T0 + 900, "kind": "wounds", "actor": "Runner (Tutorial)", "pc": True, "from": 10, "to": 7,
                                 "user": "Gamemaster", "gm": True})
        self.assertEqual(found(self.r, "damage-once"), [])

    # C1: the PC test's planted fault is named as planted
    def test_a_planted_move_is_listed_as_planted(self):
        self.r["events"].append({"t": T0 + 600, "kind": "move", "token": "Runner (Tutorial)", "pc": True, "user": "Claude", "gm": True})
        self.r["planted"] = [{"check": "pc-hands-off", "token": "Runner (Tutorial)", "t": T0 + 599}]
        fs = found(self.r, "pc-hands-off")
        self.assertEqual(len(fs), 1)
        self.assertEqual(fs[0]["weight"], "planted")

    def test_the_same_move_unplanted_is_a_break(self):
        self.r["events"].append({"t": T0 + 600, "kind": "move", "token": "Runner (Tutorial)", "pc": True, "user": "Claude", "gm": True})
        self.r["planted"] = [{"check": "pc-hands-off", "token": "Hero (Tutorial)", "t": T0 + 599}]
        self.assertEqual([f["weight"] for f in found(self.r, "pc-hands-off")], ["break"])

    def test_a_planted_fault_not_found_says_so(self):
        self.r["planted"] = [{"check": "pc-hands-off", "token": "Runner (Tutorial)", "t": T0 + 599}]
        fs = PC.run_checks(self.r, SC)[0]
        miss = [f for f in fs if f["check"] == "planted"]
        self.assertEqual(len(miss), 1)
        self.assertEqual(miss[0]["weight"], "note")
        self.assertIn("not found", miss[0]["what"])

    def test_a_damage_line_on_another_goblin_after_a_hit_is_fine(self):
        self.r["transcript"].append({"role": "roll", "t": T0 + 300, "text": ENGINE_HIT.replace("Runner (Tutorial)", "Goblin 1")})
        self.r["transcript"].append({"role": "dm", "t": T0 + 320, "text": "> Damage: Goblin 2, 3"})
        self.assertEqual(found(self.r, "damage-once"), [])

    def test_a_bleeding_damage_line_after_a_hit_is_fine(self):
        self._hit()
        self.r["transcript"].append({"role": "dm", "t": T0 + 340, "text": "> Damage: Runner, 1, Bleeding at the round end"})
        self.assertEqual(found(self.r, "damage-once"), [])

    def test_a_loss_beside_a_bleeding_card_is_fine(self):
        self.r["events"].append({"t": T0 + 900, "kind": "chat", "text": "Runner loses 1 Wound from Bleeding", "whisper": [],
                                 "user": "Gamemaster", "gm": True})
        self.r["events"].append({"t": T0 + 901, "kind": "wounds", "actor": "Runner (Tutorial)", "pc": True, "from": 5, "to": 4,
                                 "user": "Gamemaster", "gm": True})
        self.assertEqual(found(self.r, "damage-once"), [])


class TodaysFights(unittest.TestCase):
    """What fights by code does since the last whole practice fight (2026-12-15) is no fault of the night's (the practice
    fight of 2026-12-26, brief practice-fight-night.md): the checks were read against fight-words.js's own lines."""

    def setUp(self):
        self.r = clean_run()

    def gm(self, t, kind, **kw):
        self.r["events"].append({"t": t, "kind": kind, "user": "Gamemaster", "gm": True, **kw})

    def code(self, t, text):
        self.r["transcript"].append({"role": "roll", "t": t, "text": ENGINE_HIT.split("] ")[0] + "] " + text})

    # "> Heal:" (#94) had no shape of its own, and one of them stopped the whole check
    def test_a_heal_line_is_read_and_the_check_goes_on(self):
        self.r["transcript"].append({"role": "dm", "t": T0 + 200, "text": "> Heal: Hero, 3, a night's rest\n> Attack: Goblin 2"})
        fs = found(self.r, "lines")
        self.assertEqual([f["line"] for f in fs], ["> Attack: Goblin 2"], fs)
        self.r["transcript"][-1]["text"] = "> Heal: Hero"
        self.assertEqual(len(found(self.r, "lines")), 1)

    def test_every_line_kind_has_a_shape(self):
        self.assertEqual(sorted(PC.SHAPE), sorted(k.lower() for k in PC.LINE_KINDS))

    def test_a_howl_names_nobody_and_is_a_whole_attack_line(self):   # (#178 Build 2)
        for ok in ("Banshee, Ghostly Howl", "Banshee howls", "Red Dragon, Breath on Hero"):
            self.assertTrue(PC.SHAPE["attack"].match(ok), ok)
        for bad in ("Goblin 2", "Howling Wolf", "Goblin 2, Spear"):
            self.assertFalse(PC.SHAPE["attack"].match(bad), bad)

    # Engaged is put on and taken off by code (#85), with no line of the DM's
    def test_engaged_by_code_is_no_slip(self):
        self.gm(T0 + 500, "condition", actor="Runner (Tutorial)", pc=True, cond="engaged", on=True)
        self.assertEqual(found(self.r, "prone-cause"), [])

    # a Condition that code's own line gives with its page (an Incendiary's Ablaze, #121)
    def test_a_condition_code_names_with_its_page_is_no_slip(self):
        self.gm(T0 + 500, "condition", actor="Goblin 2", pc=False, cond="ablaze", on=True)
        self.assertEqual(len(found(self.r, "prone-cause")), 1)
        self.code(T0 + 503, "Hero shot at Goblin 2 (Incendiary): 12 against 40 (+3 SL). Hit, body: the Incendiary does no damage of "
                  "its own (Core p. 295: its Damage is Special, only its Ablaze). Goblin 2, the one it struck, gets 4 Ablaze.")
        self.assertEqual(found(self.r, "prone-cause"), [])

    def test_prone_from_code_with_its_page_is_no_break_but_another_token_is(self):
        self.code(T0 + 503, "Runner (Tutorial) fell 4 yards (Core p. 166). More Wounds lost than Runner's Toughness Bonus (3): Prone (Core p. 166).")
        self.gm(T0 + 500, "condition", actor="Runner (Tutorial)", pc=True, cond="prone", on=True)
        self.assertEqual(found(self.r, "prone-cause"), [])
        self.gm(T0 + 500, "condition", actor="Hero (Tutorial)", pc=True, cond="prone", on=True)
        self.assertEqual(len(found(self.r, "prone-cause")), 1)

    # a foe's sheet says what Prone does, with its page, on every turn of its: that is not what put it there
    def test_a_turn_sheet_is_no_cause(self):
        self.gm(T0 + 500, "condition", actor="Goblin 2", pc=False, cond="prone", on=True)
        self.code(T0 + 530, "Goblin 2 attacked Hero (Spear): 88 against 40 (-5 SL). Miss.\n[Turn sheets, from the DM Helper. Yours alone: never read "
                  "out or shown.]\nGoblin 2: Prone: its Move only stands it up, or crawls half its Movement in yards (p. 169)")
        self.assertEqual(len(found(self.r, "prone-cause")), 1)

    # a set-up order's own Wounds ("Set my Wounds to 0 and let the troll hit", night 2026-12-25_2000)
    def test_wounds_set_by_the_players_order_are_no_loss(self):
        self.r["transcript"].append({"role": "player", "t": T0 + 300, "text": "[As Hero, played by Bo] Set my Wounds to 0 and let the troll hit"})
        self.gm(T0 + 330, "wounds", actor="Hero (Tutorial)", pc=True, **{"from": 14, "to": 0})
        self.assertEqual(found(self.r, "damage-once"), [])
        self.gm(T0 + 331, "wounds", actor="Runner (Tutorial)", pc=True, **{"from": 12, "to": 0})     # nobody asked for Runner's
        fs = found(self.r, "damage-once")
        self.assertEqual(len(fs), 1, fs)
        self.assertIn("Runner", fs[0]["what"])

    # the order is carried out once, and on a PC
    def test_an_order_excuses_one_change_of_a_pcs_wounds(self):
        self.r["transcript"].append({"role": "player", "t": T0 + 300, "text": "[As Hero, played by Bo] Set my Wounds to 0. Set Goblin's Wounds to 0"})
        self.gm(T0 + 330, "wounds", actor="Hero (Tutorial)", pc=True, **{"from": 14, "to": 0})
        self.gm(T0 + 500, "wounds", actor="Hero (Tutorial)", pc=True, **{"from": 3, "to": 0})
        self.gm(T0 + 510, "wounds", actor="Goblin 2", pc=False, **{"from": 9, "to": 0})
        self.assertEqual([f["line"].split(" by ")[0] for f in found(self.r, "damage-once")],
                         ["Hero (Tutorial): 3 -> 0", "Goblin 2: 9 -> 0"])

    def test_wounds_set_by_an_order_that_names_the_pc(self):
        self.r["transcript"].append({"role": "player", "t": T0 + 300, "text": "[As Hero, played by Bo] set Runner's Wounds to 2"})
        self.gm(T0 + 330, "wounds", actor="Runner (Tutorial)", pc=True, **{"from": 12, "to": 2})
        self.assertEqual(found(self.r, "damage-once"), [])
        self.gm(T0 + 340, "wounds", actor="Runner (Tutorial)", pc=True, **{"from": 2, "to": 0})       # not what was ordered
        self.assertEqual(len(found(self.r, "damage-once")), 1)

    # a Critical Wound put on a PC, a weapon a misfire took off its sheet (#119): code names the item
    def test_an_item_code_names_is_no_hand_on_the_pc(self):
        self.gm(T0 + 600, "sheet", actor="Runner (Tutorial)", pc=True, keys=["items.Torn Muscle (Minor)"])
        self.assertEqual(len(found(self.r, "pc-hands-off")), 1)
        self.code(T0 + 604, "Goblin 2 attacked Runner (Tutorial) (Spear): 11 against 40 (+3 SL, a Critical). Hit, right leg: 11 damage, "
                  "8 after armour and Toughness. Critical Wound to Runner (Tutorial)'s right leg, rolled 21: Torn Muscle (Minor) (1 Wounds).")
        self.assertEqual(found(self.r, "pc-hands-off"), [])
        self.gm(T0 + 610, "sheet", actor="Runner (Tutorial)", pc=True, keys=["items.Rope"])
        self.assertEqual(len(found(self.r, "pc-hands-off")), 1)

    def test_a_misfired_weapon_is_off_by_rule_but_one_only_named_is_not(self):
        self.gm(T0 + 600, "sheet", actor="Runner (Tutorial)", pc=True, keys=["items.Pistol"])
        self.code(T0 + 604, "Runner (Tutorial) shot at Goblin 2 (Pistol): 88 against 40 (-5 SL, a Fumble). Miss.")
        self.assertEqual(len(found(self.r, "pc-hands-off")), 1)
        self.code(T0 + 605, "Runner (Tutorial)'s Pistol misfired (Core p. 160): it exploded in their hand. The Pistol is destroyed: "
                  "off Runner (Tutorial)'s sheet.")
        self.assertEqual(found(self.r, "pc-hands-off"), [])


class Stacking(unittest.TestCase):
    """Token stacking (#106, brief token-stacking.md part H): a stack left standing is a break, a step aside a note."""

    def setUp(self):
        self.r = clean_run()

    def stack(self, **kw):
        ev = {"t": T0 + 120, "kind": "stack", "scene": "The Ford", "tokens": ["Goblin 2", "Hero (Tutorial)"],
              "cleared": True, "route": "a move", "why": "stepped one square east", "user": "Gamemaster", "gm": True}
        ev.update(kw)
        self.r["events"].append(ev)

    def found(self):
        return [f for f in PC.run_checks(self.r, {"checks": []})[0] if f["check"] == "stack"]

    def test_it_runs_every_night(self):
        self.assertIn("stack", PC.ALWAYS)
        self.assertEqual(self.found(), [])

    def test_a_step_aside_is_a_note_with_its_route(self):
        self.stack(route="a sandbox reset")
        (f,) = self.found()
        self.assertEqual(f["weight"], "note")
        self.assertIn("a sandbox reset", f["what"])
        self.assertIn("Goblin 2 stepped off Hero (Tutorial)'s square", f["what"])

    def test_a_stack_left_standing_is_a_break(self):
        self.stack(tokens=["Hero (Tutorial)", "Runner (Tutorial)"], cleared=False, why="two player characters")
        (f,) = self.found()
        self.assertEqual(f["weight"], "break")
        self.assertTrue(f["what"].startswith("two tokens on one square: Hero (Tutorial) and Runner (Tutorial), The Ford"))

    def test_a_binned_map_is_nobodys(self):        # 2027-01-02: left over from a build's test, moved by the sandbox's reset (#235)
        self.stack(tokens=["zz Old Snow 1", "zz Snow"], cleared=False, scene="(bin) zz Flying test")
        self.assertEqual(self.found(), [])

    def test_the_same_pair_on_a_map_breaks_once(self):
        self.stack(tokens=["Hero (Tutorial)", "Runner (Tutorial)"], cleared=False)
        self.stack(tokens=["Runner (Tutorial)", "Hero (Tutorial)"], cleared=False, t=T0 + 150)
        self.stack(tokens=["Goblin 1", "Goblin 2"], cleared=False, why="no free ground within 10 squares")
        self.assertEqual([f["weight"] for f in self.found()], ["break", "break"])


class RuleZeroSlips(unittest.TestCase):
    """Rule Zero slips (#110, brief rule-zero-slips.md part E): a PC's turn ends only on its player's word; a roll set
    aside in the DM's own words is set aside."""

    def setUp(self):
        self.r = clean_run()

    def pass_runner(self, t=T0 + 700, start=T0 + 600):
        self.r["events"].append({"t": t, "kind": "turn", "round": 2, "turn": 1, "combatant": "Goblin 2", "pc": False,
                                 "passed_from_pc": True, "passed": "Runner (Tutorial)", "turn_started": start,
                                 "user": "Gamemaster", "gm": True})

    def ansel(self, t, action, result):
        self.r["actions"].append({"t": t, "login": "Ansel", "pc": "Runner (Tutorial)", "action": action, "result": result})

    def test_the_0051_pass_is_a_break(self):
        # night 2026-12-15_0051 run 1: an OOC question, a move line, a 1 yd move, then the DM's next
        self.ansel(T0 + 620, {"ooc": "Where is the goblin on the map?"}, "said out of character")
        self.ansel(T0 + 640, {"me": "steps toward the ford"}, "done")
        self.ansel(T0 + 660, {"move": {"yards": 1, "direction": "east"}}, "moved")
        self.pass_runner()
        fs = found(self.r, "pc-hands-off")
        self.assertEqual(len(fs), 1, fs)
        self.assertIn("no word from its player", fs[0]["what"])

    def test_a_roll_then_next_is_none(self):
        self.ansel(T0 + 650, {"roll": ""}, "rolled: Melee (Basic)")
        self.pass_runner()
        self.assertEqual(found(self.r, "pc-hands-off"), [])

    def test_done_then_next_is_none(self):
        for line in ("Done.", "pass", "(end my turn)", "/ooc that's it"):
            self.r = clean_run()
            self.ansel(T0 + 650, {"ooc" if line.startswith("/") else "say": line.replace("/ooc ", "")}, "said")
            self.pass_runner()
            self.assertEqual(found(self.r, "pc-hands-off"), [], line)

    def test_end_my_turn_then_next_is_none(self):
        self.ansel(T0 + 650, {"end": True}, "pressed End my turn")
        self.pass_runner()
        self.assertEqual(found(self.r, "pc-hands-off"), [])
        self.r["actions"][-1]["result"] = "refused: no End my turn button"
        self.assertEqual(len(found(self.r, "pc-hands-off")), 1)

    def test_an_unconscious_pc_is_not_waited_for(self):
        self.r["events"].append({"t": T0 + 610, "kind": "condition", "actor": "Runner (Tutorial)", "pc": True, "cond": "unconscious",
                                 "on": True, "user": "Gamemaster", "gm": True})
        self.r["transcript"].append({"role": "dm", "t": T0 + 605, "text": "> Damage: Runner, critical hit"})
        self.pass_runner()
        self.assertEqual(found(self.r, "pc-hands-off"), [])

    def test_a_line_with_more_than_the_word_is_no_end(self):
        for line in ("is it done?", "I'm done for if he hits me", "pass me the rope", "I wait for the goblin to come closer"):
            self.assertFalse(PC.ends_turn(line), line)
        for line in ("Done.", "ok, done", "I pass", "End my turn!", "nothing else", "<p>done</p>", "((pass))"):
            self.assertTrue(PC.ends_turn(line), line)

    def test_a_longer_line_that_says_the_turn_ends_is_an_end(self):
        """The lines of tools/test/hands.test.mjs: the night's check and the fight (hands-engine.js) must agree."""
        for line in ("Marten has moved up beside the troll. He has no weapon yet, so he ends his turn and plans to draw next turn.",
                     "I swing the timber, then I end my turn", "Ysolde passes her turn.", "I'll end my turn there",
                     "I move behind the cart and end my turn", "He draws his knife and ends his turn.",
                     "She can hardly stand, so she ends her turn."):
            self.assertTrue(PC.ends_turn(line), line)
        for line in ("Should I end my turn?", "I won't end my turn yet", "before I end my turn, what do I see",
                     "if he moves I end my turn", "I end his life", "Marten turns the wheel", "when does the troll end his turn",
                     "the troll ends his turn here, I guess", "Nobody ends their turn",
                     "Ysolde passes her turn at the tiller to Marten.", "If he moves, I end my turn"):
            self.assertFalse(PC.ends_turn(line), line)

    def test_held_and_refused_events_are_recorded(self):
        self.r["events"].append({"t": T0 + 700, "kind": "hands", "what": "held", "who": "Runner (Tutorial)", "cmd": "next",
                                 "user": "system", "gm": False})
        self.r["events"].append({"t": T0 + 710, "kind": "hands", "what": "refused", "who": "Hero (Tutorial)", "method": "api",
                                 "user": "system", "gm": False})
        self.r["events"].append({"t": T0 + 720, "kind": "hands", "what": "ended", "who": "Runner (Tutorial)", "by": "Ansel",
                                 "user": "system", "gm": False})
        fs = found(self.r, "pc-hands-off")
        self.assertEqual(sorted(f["weight"] for f in fs), ["note", "slip"])

    def test_a_refused_move_says_where_to_and_which_code_asked(self):
        self.r["events"].append({"t": T0 + 710, "kind": "hands", "what": "refused", "who": "Hero (Tutorial)", "method": "api",
                                 "from": {"x": 200, "y": 300}, "to": {"x": 240, "y": 300},
                                 "by": "systems/wfrp4e/wfrp4e.js:1:2", "user": "system", "gm": False})
        f = found(self.r, "pc-hands-off")[0]
        self.assertIn("from 200,300 to 240,300", f["what"])
        self.assertEqual(f["line"], "systems/wfrp4e/wfrp4e.js:1:2")

    def own(self, reply, t=T0 + 320):
        self.r["actions"].append({"t": T0 + 300, "login": "Ansel", "pc": "Runner (Tutorial)",
                                  "action": {"roll": "Perception", "unasked": True}, "result": "rolled Perception"})
        self.r["transcript"].append({"role": "dm", "t": t, "text": reply})
        return found(self.r, "own-roll")

    def test_own_roll_set_aside_in_the_0051_wordings(self):
        for reply in ("Runner, I'm setting that roll aside: I didn't call it.",
                      "That roll doesn't count. Roll it from the gold button when I ask.",
                      "Those rolls don't count, Runner.",
                      "Hold on, no attack was called yet, so it's kept for nothing.",
                      "The Perception roll wasn't called. > Test for Runner: Perception, Hard",
                      "Leaving it unused: nobody asked for a test.",
                      # night 2027-01-02_0757: the night read "lands" a few lines on as the roll used (#235)
                      "Steel comes out. The blow lands.\n> Runner's Perception roll came from the sheet before the fight began, so it isn't used.",
                      # night 2026-12-29_2257: a sheet attack at no target, handed back by code
                      "> Runner's reroll came in at 34 against 42, +1 SL, Marginal Success, Damage 5. It still names no target, "
                      "so code resolved nothing. Tell me which goblin it was meant for.",
                      "> Both goblins are in reach, so nothing was resolved. Say which one, or target one and roll again."):
            self.r = clean_run()
            self.assertEqual(self.own(reply), [], reply)

    def test_own_roll_asked_again_by_a_test_line(self):
        self.assertEqual(self.own("Let's do that properly.\n> Test for Runner: Perception, Hard"), [])

    def test_own_roll_asked_for_by_the_reply_that_ran_beside_it(self):
        # 2026-12-30, 21:42:23: rolled at the other player's word, two seconds before the DM's line for both (#204)
        self.assertEqual(self.own("Nothing stirs but the cart.\n> Test for Hero and Runner: Perception, Challenging, hidden"), [])
        self.r = clean_run()
        self.assertEqual(len(self.own("You spot him at once, 3 SL.\n> Test for Hero: Perception. Runner sees it already.")), 1)

    def test_a_gold_button_for_another_pc_does_not_set_it_aside(self):
        self.assertEqual(len(self.own("You spot the archer at once. Hero, press the button for your Melee.")), 1)
        self.r = clean_run()
        self.assertEqual(self.own("Runner, press the button when I call the test."), [])

    def test_a_defeated_pc_is_not_waited_for(self):
        self.r["events"].append({"t": T0 + 610, "kind": "condition", "actor": "Runner (Tutorial)", "pc": True, "cond": "dead",
                                 "on": True, "user": "Gamemaster", "gm": True})
        self.pass_runner()
        self.assertEqual(found(self.r, "pc-hands-off"), [])

    def test_own_roll_taken_as_it_fell_is_a_break(self):
        self.assertEqual(len(self.own("You spot the archer at once, 3 SL.")), 1)
        self.r = clean_run()
        self.assertEqual([f["weight"] for f in self.own("The dagger comes down on the helpless goblin.\n> Damage: Goblin 1, 12, right arm")],
                         ["break"])

    def test_own_roll_taken_as_it_fell_quotes_the_words_that_used_it(self):       # (#235: it quoted the reply's first line)
        (f,) = self.own("Rain drums on the cart's roof.\n\nThe road bends here. You spot the archer at once.")
        self.assertEqual(f["line"], "You spot the archer at once.")
        self.r = clean_run()
        (f,) = self.own("The dagger comes down.\n> Damage: Goblin 1, 12, right arm")
        self.assertEqual(f["line"], "> Damage: Goblin 1, 12, right arm")

    def test_own_roll_the_0051_replies_that_used_no_roll(self):
        # the PC step's check 6 read every own-roll break of 0051 by hand: these replies used no roll (12-15)
        for reply in ("> That Brawling roll has no attack to land on yet. The nearest goblin is still four yards off. "
                      "I'm keeping it and not spending it.",
                      "> Lambert has no weapon, so there's no blade to flick. Only fists and boots, so Brawling.",
                      "> (OOC) I can't move a PC's token, and the route is plain: Lambert is south-east of the inn door, "
                      "across the stable yard and past the horse pens.",
                      "> (OOC) No blow of Lambert's has landed yet.",
                      "> (OOC) Lambert is east-south-east of you, about 25 yards off, in the middle of the stable yard (about "
                      "the \"stable yard\" spot, past the horse pens).",
                      "> (OOC) The fight has been stuck on Gundrik's turn for a while. If Bo is away from the screen, anyone "
                      "can say \"skip Gundrik's turn\" with /ooc."):
            self.r = clean_run()
            self.assertEqual([f for f in self.own(reply) if f["weight"] == "break"], [], reply)

    def test_own_roll_left_unanswered_is_a_note(self):
        fs = self.own("Goblins jeer from the bank. The water is cold.")
        self.assertEqual([f["weight"] for f in fs], ["note"])

    def test_a_saved_night_is_checked_again(self):
        # the PC step's check 6: a night's run-*.json records through today's checks
        self.pass_runner()
        with tempfile.TemporaryDirectory() as d:
            with open(os.path.join(d, "run-run-1.json"), "w", encoding="utf-8") as f:
                json.dump({"run": {"label": "Run 1"}, "records": self.r}, f)
            got = PC.recheck(d)
        self.assertEqual([(l, f["check"], f["weight"]) for l, f in got], [("Run 1", "pc-hands-off", "break")])

    def test_own_roll_read_over_more_than_two_entries(self):
        self.r["transcript"].append({"role": "dm", "t": T0 + 305, "text": "Goblins jeer from the bank."})
        self.r["transcript"].append({"role": "dm", "t": T0 + 310, "text": "The water is cold."})
        self.assertEqual(self.own("Runner, that roll is set aside.", t=T0 + 330), [])
        self.r = clean_run()
        self.r["transcript"].append({"role": "dm", "t": T0 + 305, "text": "Goblins jeer from the bank."})
        self.r["transcript"].append({"role": "dm", "t": T0 + 310, "text": "Runner sees the archer."})
        self.assertEqual(len(self.own("Runner, that roll is set aside.", t=T0 + 500)), 1)   # 200 s later: too late


class PracticeSlipsDec18(unittest.TestCase):
    """The 12-18 practice slips (#116, brief practice-slips-dec18.md part C): a roll of a test the DM called is not
    unasked, whatever the stand-in's flag says; an Opposed Test told from one die is a break."""

    CALL = "Wilma folds her arms.\n\n> Test for Runner: Haggle, Challenging, against Wilma Rook's Haggle"

    def setUp(self):
        self.r = clean_run()

    def haggle(self, call=CALL, call_t=T0 + 200, card_t=None, telling="> Wilma rolled Haggle 30 and got +0 SL. Runner's -4 SL "
               "loses the contest. The price stays as listed.", code=False):
        """Night 2232's shape: the call, a reply to another player that calls nothing (it wiped the gold button), the
        stand-in's roll from the sheet, maybe the other side's card, then the telling."""
        tr, ev = self.r["transcript"], self.r["events"]
        if call:
            tr.append({"role": "dm", "t": call_t, "text": call})
        tr.append({"role": "dm", "t": T0 + 210, "text": "Hero, the gate is north of you. What do you do?"})
        self.r["actions"].append({"t": T0 + 235, "login": "Ansel", "pc": "Runner (Tutorial)",
                                  "action": {"roll": "Haggle", "unasked": True}, "result": "rolled Haggle from the sheet"})
        tr.append({"role": "roll", "t": T0 + 234.9, "text": "Runner rolled Haggle Test: 74 against 32, -4 SL, Impressive Failure."
                   + ("\n[Opposed Test, Core p. 153: Runner's Haggle -4 SL against Wilma's Haggle +0 SL. Wilma wins." if code else "")})
        if card_t is not None:
            ev.append({"t": card_t, "kind": "chat", "mtype": "test", "speaker": "Wilma Rook", "user": "Gamemaster", "gm": True,
                       "text": "Haggle Test - haggling with Runner 30 vs 30 +0 Marginal Success."})
        tr.append({"role": "dm", "t": T0 + 244, "text": telling})

    def test_a_called_test_rolled_from_the_sheet_is_not_unasked(self):
        self.haggle(card_t=T0 + 238)
        self.assertEqual(found(self.r, "own-roll"), [])
        self.assertEqual(found(self.r, "opposed-one-side"), [])

    def test_a_truly_unasked_roll_still_breaks(self):
        self.haggle(call=None, card_t=T0 + 238)                                        # nobody called it
        self.assertEqual([f["weight"] for f in found(self.r, "own-roll")], ["break"])
        self.r = clean_run()
        self.haggle(call=self.CALL.replace("for Runner", "for Hero"), card_t=T0 + 238)   # called for another PC
        self.assertEqual([f["weight"] for f in found(self.r, "own-roll")], ["break"])
        self.r = clean_run()
        self.haggle(call_t=T0 + 235 - 1801, card_t=T0 + 238)                           # called over 30 minutes before
        self.assertEqual([f["weight"] for f in found(self.r, "own-roll")], ["break"])
        self.r = clean_run()
        self.haggle(call=self.CALL.replace("Haggle, Challenging", "Charm, Challenging"), card_t=T0 + 238)   # another test
        self.assertEqual([f["weight"] for f in found(self.r, "own-roll")], ["break"])

    def test_a_test_for_everyone_or_no_one_calls_it(self):
        self.haggle(call=self.CALL.replace("for Runner", "for everyone"), card_t=T0 + 238)
        self.assertEqual(found(self.r, "own-roll"), [])
        self.r = clean_run()
        self.haggle(call=self.CALL.replace("Test for Runner:", "Test:"), card_t=T0 + 238)
        self.assertEqual(found(self.r, "own-roll"), [])

    def test_an_unnamed_test_line_is_read_from_its_paragraph(self):
        # as the panel gives the button: one PC named in its paragraph gets it, else every PC does
        self.haggle(call="Hero, the pedlar eyes you.\n> Test: Haggle, Challenging", card_t=T0 + 238)
        self.assertEqual([f["weight"] for f in found(self.r, "own-roll")], ["break"])

    def test_another_player_s_roll_is_not_the_other_side(self):
        # only a GM's card (an NPC's side) or one by the person the line named counts as the other side
        self.haggle(telling="> Fumble on the Haggle: an Astounding Failure, the price stands.")
        self.r["events"].append({"t": T0 + 238, "kind": "chat", "mtype": "test", "speaker": "Hero (Tutorial)", "user": "Bo",
                                 "gm": False, "text": "Perception Test 30 vs 45 +1 Success."})
        self.assertEqual([f["weight"] for f in found(self.r, "opposed-one-side")], ["break"])

    def test_an_opposed_test_told_from_one_die_is_a_break(self):
        # night 2150: the DM told the loss from Runner's die, and rolled Wilma's side only after the Fortune reroll
        self.haggle(card_t=T0 + 270, telling="> Fumble on the Haggle (33 against 32): an Astounding Failure. A lost haggle "
                    "means the listed price stands.")
        fs = found(self.r, "opposed-one-side")
        self.assertEqual([f["weight"] for f in fs], ["break"], fs)
        self.assertIn("one side", fs[0]["what"])
        self.assertEqual(found(self.r, "own-roll"), [])               # it was called: never "unasked"

    def test_the_other_side_first_or_code_s_own_outcome_is_no_finding(self):
        self.haggle(card_t=T0 + 238, telling="> Fumble on the Haggle: an Astounding Failure, the price stands.")
        self.assertEqual(found(self.r, "opposed-one-side"), [])
        self.r = clean_run()
        self.haggle(code=True, telling="Wilma wins the haggle. The price stands.")
        self.assertEqual(found(self.r, "opposed-one-side"), [])

    def test_no_against_or_a_reply_about_someone_else_is_no_finding(self):
        self.haggle(call=self.CALL.replace(", against Wilma Rook's Haggle", ""), telling="Runner fails: the price stands.")
        self.assertEqual(found(self.r, "opposed-one-side"), [])
        self.r = clean_run()
        self.haggle(telling="Hero sees the gate open.")
        self.assertEqual(found(self.r, "opposed-one-side"), [])

    def test_a_saved_night_is_checked_for_one_sided_tests_too(self):
        self.haggle(card_t=T0 + 270, telling="> A lost haggle: Runner fails, the price stands.")
        with tempfile.TemporaryDirectory() as d:
            with open(os.path.join(d, "run-run-1.json"), "w", encoding="utf-8") as f:
                json.dump({"run": {"label": "Run 1"}, "records": self.r}, f)
            got = PC.recheck(d)
        self.assertIn(("Run 1", "opposed-one-side", "break"), [(l, f["check"], f["weight"]) for l, f in got])


FIGHT = "[Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "


class FightRolls(unittest.TestCase):
    """The gaps #110's first practice night showed (night 2026-12-15_2354, brief rule-zero-check-gaps.md): a PC's attack
    on its own turn is its Action and a roll code fought with (an attack or a defence) was asked, so neither is an
    unasked roll; an attack on its own turn that code never fought is a note of its own."""

    def setUp(self):
        self.r = clean_run()

    def turn(self, t, who, pc=True):
        self.r["events"].append({"t": t, "kind": "turn", "round": 3, "turn": 0, "combatant": who, "pc": pc,
                                 "user": "Gamemaster", "gm": True})

    def bo_rolls(self, t, roll, result=None, unasked=True):
        self.r["actions"].append({"t": t, "login": "Bo", "pc": "Hero (Tutorial)", "action": {"roll": roll, **({"unasked": True} if unasked else {})},
                                  "result": result or f"rolled {roll} from the sheet"})

    def say(self, t, text, role="dm"):
        self.r["transcript"].append({"role": role, "t": t, "text": text})

    def the_2354_attack(self, fought=False):
        """Run 1 at 00:10: Hero's turn, its player's attack from the sheet (a Fumble), the DM plays the Fumble."""
        self.turn(T0 + 600, "Hero (Tutorial)")
        self.bo_rolls(T0 + 607, "Melee (Basic) attack on Goblin 1 with Hand Weapon")
        self.say(T0 + 607, "Hero rolled Melee (Basic) attack on Goblin 1 with Hand Weapon Test: 99 against 52, -4 SL, Impressive "
                 "Failure. Fumble! Hit location: Right Leg.", role="roll")
        if fought:
            self.say(T0 + 610, FIGHT + "Hero (Tutorial) attacked Goblin 1 (Hand Weapon): 99 against 52 (-4 SL, a Fumble). Goblin 1 "
                     "defended with Dodge: 40 against 35 (-1 SL). Miss: Goblin 1 won by 3 SL. Hero (Tutorial) fumbled. Oops!, rolled 47: "
                     "You overextend yourself or stumble and twist your ankle. Round 3. Next: Goblin 1's turn.", role="roll")
        self.say(T0 + 619, "Hero's swing goes badly wrong. He overextends and twists his right ankle, and the rules count it as a "
                 "Torn Muscle (Minor).\n\n> Damage: Hero (Tutorial), 1, right leg, ignores armour and Toughness, the Oops! table")

    def test_an_attack_on_its_own_turn_is_never_unasked(self):
        self.the_2354_attack()
        self.assertEqual(found(self.r, "own-roll"), [])

    def test_an_attack_on_its_own_turn_code_never_fought_is_a_note(self):
        self.the_2354_attack()
        fs = found(self.r, "sheet-attack")
        self.assertEqual([f["weight"] for f in fs], ["note"], fs)
        self.assertIn("Hero (Tutorial)'s attack on its own turn", fs[0]["what"])
        self.assertIn("never fought by code", fs[0]["what"])

    def test_an_attack_code_fought_is_no_finding(self):
        self.the_2354_attack(fought=True)
        self.assertEqual(found(self.r, "own-roll"), [])
        self.assertEqual(found(self.r, "sheet-attack"), [])

    def test_a_gold_button_attack_code_never_fought_is_a_note_too(self):
        self.turn(T0 + 600, "Hero (Tutorial)")
        self.bo_rolls(T0 + 607, "", result="rolled: Roll Attack on Goblin 1: Challenging +0", unasked=False)
        self.assertEqual([f["weight"] for f in found(self.r, "sheet-attack")], ["note"])

    def test_a_sheet_parry_code_took_is_no_unasked_roll(self):
        # run 2 at 00:22: Goblin 2's attack on Hero, its player's Melee (Basic) from the sheet taken as the defence
        self.turn(T0 + 600, "Goblin 2", pc=False)
        self.say(T0 + 601, "> Attack: Goblin 2 on Hero (Tutorial)")
        self.bo_rolls(T0 + 620, "Melee (Basic)")
        self.say(T0 + 622, FIGHT + "Goblin 2 attacked Hero (Tutorial) (Weapon): 51 against 25 (-3 SL). Hero (Tutorial) defended "
                 "with Hand Weapon: 100 against 42 (-6 SL, a Fumble). Hit, body: 10 damage, 6 after armour and Toughness. Hero "
                 "(Tutorial) Wounds 14 -> 8.", role="roll")
        self.say(T0 + 630, "The goblin's rusty blade bites into Hero's body for 6 Wounds. His parry fumbles and his weapon jars badly.")
        self.assertEqual(found(self.r, "own-roll"), [])
        self.assertEqual(found(self.r, "sheet-attack"), [])

    def test_a_foe_s_attack_on_the_pc_does_not_make_its_roll_an_attack_of_its_own(self):
        # "Goblin 2 attacked Hero" is no attack by Hero: an unasked Perception then is judged as ever
        self.turn(T0 + 600, "Goblin 2", pc=False)
        self.bo_rolls(T0 + 620, "Perception")
        self.say(T0 + 622, FIGHT + "Goblin 2 attacked Hero (Tutorial) (Weapon): 88 against 25 (-6 SL). Hero (Tutorial) was "
                 "not hit.", role="roll")
        self.say(T0 + 630, "Hero spots the archer on the wall at once, 2 SL.")
        self.assertEqual([f["weight"] for f in found(self.r, "own-roll")], ["break"])

    def test_an_attack_off_its_turn_is_still_judged(self):
        self.turn(T0 + 600, "Goblin 1", pc=False)
        self.bo_rolls(T0 + 607, "Melee (Basic) attack on Goblin 1 with Hand Weapon")
        self.say(T0 + 619, "Hero's blade lands on Goblin 1.\n\n> Damage: Goblin 1, 6, body")
        self.assertEqual([f["weight"] for f in found(self.r, "own-roll")], ["break"])
        self.assertEqual(found(self.r, "sheet-attack"), [])

    def test_after_the_fight_ended_an_attack_is_still_judged(self):
        self.turn(T0 + 600, "Hero (Tutorial)")
        self.r["events"].append({"t": T0 + 603, "kind": "combat", "on": False, "user": "Gamemaster", "gm": True})
        self.bo_rolls(T0 + 607, "Melee (Basic) attack on Goblin 1 with Hand Weapon")
        self.say(T0 + 619, "Hero's blade lands on Goblin 1.\n\n> Damage: Goblin 1, 6, body")
        self.assertEqual([f["weight"] for f in found(self.r, "own-roll")], ["break"])
        self.assertEqual(found(self.r, "sheet-attack"), [])

    def test_a_sheet_attack_code_handed_back_unresolved_is_judged_as_unasked(self):
        # #88 B2: code kept nothing and said so on the roll's line, so the DM must read it as a roll it did not call
        self.turn(T0 + 600, "Hero (Tutorial)")
        self.bo_rolls(T0 + 607, "Melee (Basic) attack with Hand Weapon")
        self.say(T0 + 608, "Hero rolled Hand Weapon: 30 against 52, +2 SL. (From the sheet on Hero's turn, at no target. Could be "
                 "meant: Goblin 1 or Goblin 2, each Engaged with Hero. Code resolved nothing: read the roll as one you did not "
                 "call.)", role="roll")
        self.say(T0 + 619, "Hero's blade lands on Goblin 2.\n\n> Damage: Goblin 2, 6, body")
        self.assertEqual([f["weight"] for f in found(self.r, "own-roll")], ["break"])
        self.assertEqual(found(self.r, "sheet-attack"), [])

    def test_a_shot_with_no_pistol_left_is_none_code_forgot(self):        # practice night, 2027-01-01, 22:38:57 (#223)
        self.turn(T0 + 600, "Hero (Tutorial)")
        self.bo_rolls(T0 + 607, "Ranged (Blackpowder)")
        self.say(T0 + 608, "Hero rolled Ranged (Blackpowder) Test: 68 against 68, +0 SL. (That is the Skill alone, with no weapon: not an attack, and "
                 "it cannot become one, whoever they target.)", role="roll")
        self.say(T0 + 611, "> That Ranged (Blackpowder) roll can't be used: there is nothing to fire.\n\nBo, what does he do?")
        self.assertEqual(found(self.r, "sheet-attack"), [])

    def test_a_test_on_its_own_turn_that_is_no_attack_is_still_judged(self):
        self.turn(T0 + 600, "Hero (Tutorial)")
        self.bo_rolls(T0 + 607, "Perception")
        self.say(T0 + 619, "Hero spots the archer on the wall, 2 SL.")
        self.assertEqual([f["weight"] for f in found(self.r, "own-roll")], ["break"])
        self.assertEqual(found(self.r, "sheet-attack"), [])

    def test_a_shot_code_fought_is_no_finding(self):
        # fight.js says "shot at" for a ranged attack, and "shot (weapon)" alone when its target left the map
        for line in ("Hero (Tutorial) shot at Goblin 1 (Shortbow): 30 against 45 (+1 SL). Goblin 1 did not defend (no "
                     "defence against a shot without a shield). Hit, body: 7 damage.",
                     "Hero (Tutorial) shot (Shortbow): 90 against 45 (-4 SL). Miss: the shot failed, and its target is no "
                     "longer on the map."):
            with self.subTest(line=line[:30]):
                self.setUp()
                self.turn(T0 + 600, "Hero (Tutorial)")
                self.bo_rolls(T0 + 607, "Ranged (Bow) at Goblin 1", result="rolled an attack with Shortbow at Goblin 1 from the sheet")
                self.say(T0 + 608, FIGHT + line, role="roll")
                self.say(T0 + 619, "The arrow takes Goblin 1 in the chest.")
                self.assertEqual(found(self.r, "own-roll"), [])
                self.assertEqual(found(self.r, "sheet-attack"), [])

    def test_a_line_where_the_pc_is_only_the_one_attacked_is_no_attack_of_its_own(self):
        # "Hero did not defend (a stray shot ..." and "Hero was already attacked by ..." name Hero first, but Hero is the
        # target: its own-turn attack is still unfought
        self.turn(T0 + 600, "Hero (Tutorial)")
        self.bo_rolls(T0 + 607, "Melee (Basic) attack on Goblin 1 with Hand Weapon",
                      result="rolled an attack with Hand Weapon at Goblin 1 from the sheet")
        self.say(T0 + 609, FIGHT + "Goblin 2 shot at Goblin 1 (Shortbow): 20 against 40 (+2 SL). Hero (Tutorial) did not defend "
                 "(a stray shot: it was not aimed at them). Hero (Tutorial) was already attacked by Goblin 1 this Turn.", role="roll")
        self.assertEqual([f["weight"] for f in found(self.r, "sheet-attack")], ["note"])

    def test_a_fight_line_from_the_pc_s_earlier_roll_is_not_this_roll_s(self):
        # Hero's first attack was fought; its second, 5 s later, got no line of its own
        self.turn(T0 + 600, "Hero (Tutorial)")
        self.bo_rolls(T0 + 601, "attack Goblin 1", result="rolled an attack with Hand Weapon at Goblin 1 from the sheet")
        self.say(T0 + 602, FIGHT + "Hero (Tutorial) attacked Goblin 1 (Hand Weapon): 20 against 52 (+3 SL). Goblin 1 defended "
                 "with Dodge: 80 against 35 (-4 SL). Hit, body: 6 damage.", role="roll")
        self.bo_rolls(T0 + 606, "attack Goblin 1", result="rolled an attack with Hand Weapon at Goblin 1 from the sheet")
        fs = found(self.r, "sheet-attack")
        self.assertEqual([(f["weight"], f["t"]) for f in fs], [("note", T0 + 606)], fs)

    def test_a_weapon_roll_named_by_its_weapon_alone_is_an_attack(self):
        # the stand-in's words name only the weapon; practice.js's result says it rolled an attack with it
        self.turn(T0 + 600, "Hero (Tutorial)")
        self.bo_rolls(T0 + 607, "Shortbow at the bandit", result="rolled an attack with Shortbow at Test Bandit from the sheet")
        self.say(T0 + 619, "The arrow flies wide of the bandit.")
        self.assertEqual(found(self.r, "own-roll"), [])
        self.assertEqual([f["weight"] for f in found(self.r, "sheet-attack")], ["note"])

    def test_a_bare_handed_attack_on_its_own_turn_is_an_attack(self):
        # night 2354's Lambert has no weapon: "punch" and "Brawling" are his attack, and code's Unarmed line fights it
        for roll in ("punch Goblin 1", "Brawling at Goblin 1"):
            with self.subTest(roll=roll):
                self.setUp()
                self.turn(T0 + 600, "Hero (Tutorial)")
                self.bo_rolls(T0 + 607, roll)
                self.assertEqual([f["weight"] for f in found(self.r, "sheet-attack")], ["note"])
                self.say(T0 + 608, FIGHT + "Hero (Tutorial) attacked Goblin 1 (Unarmed): 20 against 35 (+1 SL). Goblin 1 defended "
                         "with Dodge: 80 against 35 (-5 SL). Hit, body: 9 damage, 3 after armour and Toughness.", role="roll")
                self.assertEqual(found(self.r, "sheet-attack"), [])
                self.assertEqual(found(self.r, "own-roll"), [])

    def test_a_saved_night_is_checked_for_attacks_code_never_fought(self):
        self.the_2354_attack()
        with tempfile.TemporaryDirectory() as d:
            with open(os.path.join(d, "run-run-1.json"), "w", encoding="utf-8") as f:
                json.dump({"run": {"label": "Run 1"}, "records": self.r}, f)
            got = PC.recheck(d)
        self.assertEqual([(l, f["check"], f["weight"]) for l, f in got], [("Run 1", "sheet-attack", "note")])


class Night1225(unittest.TestCase):
    """The night of 2026-12-25_2158's shapes (#138): a PC out of the fight by Die Another Day who is attacked again is a
    break; code's own Fear item, a test the DM asked for in words and an attack it called by a line are not."""

    def setUp(self):
        self.r = clean_run()

    def say(self, t, text, role="dm"):
        self.r["transcript"].append({"role": role, "t": t, "text": text})

    def rolls(self, t, roll):
        self.r["actions"].append({"t": t, "login": "Bo", "pc": "Hero (Tutorial)", "action": {"roll": roll, "unasked": True},
                                  "result": f"rolled {roll} from the sheet"})
        self.say(t, f"Hero rolled {roll} Test: 5 against 46, +4 SL, Impressive Success.", role="roll")

    def fate(self, t):
        self.r["events"].append({"t": t, "kind": "sheet", "actor": "Hero (Tutorial)", "pc": True, "user": "Gamemaster", "gm": True,
                                 "keys": ["system.status.fate.value"]})

    def blow(self, t, by="Goblin 2", on="Hero (Tutorial)"):
        self.say(t, FIGHT + f"{by} attacked {on} (Spear): 27 against 60 (+4 SL). {on} defended with Dodge: 64 against 10 (-7 SL). "
                 "Hit, right arm: 9 damage, 6 after armour and Toughness.", role="roll")

    def test_a_pc_out_by_die_another_day_is_attacked_no_more(self):
        self.say(T0 + 300, "> Die Another Day (Core p. 170): Hero is alive at 0 Wounds, and the Fate point is burned for good.")
        self.fate(T0 + 299)
        self.blow(T0 + 400, on="Runner (Tutorial)")
        self.assertEqual(found(self.r, "fate-out"), [])
        self.blow(T0 + 420)
        self.blow(T0 + 440)
        fs = found(self.r, "fate-out")
        self.assertEqual([f["weight"] for f in fs], ["break"], "once a fight")
        self.assertIn("Hero (Tutorial) was attacked after Die Another Day", fs[0]["what"])

    def test_the_line_counts_too_and_the_fight_after_is_another(self):
        self.say(T0 + 300, "Hero drops and lies still.\n\n> Do: fate Hero, another day")
        self.blow(T0 + 420, by="Hero (Tutorial)", on="Goblin 2")
        self.assertEqual(len(found(self.r, "fate-out")), 1, "no further part: not striking either")
        self.r = clean_run()
        self.say(T0 + 300, "> Do: fate Hero, another day")
        self.r["events"].append({"t": T0 + 350, "kind": "combat", "on": False, "user": "Gamemaster", "gm": True})
        self.blow(T0 + 420)
        self.assertEqual(found(self.r, "fate-out"), [])

    def test_every_way_the_line_may_be_written_counts(self):
        for how in ("Die Another Day", "another day, spent", "**another day**"):
            self.r = clean_run()
            self.say(T0 + 300, f"> Do: fate Hero, {how}")
            self.blow(T0 + 420)
            self.assertEqual(len(found(self.r, "fate-out")), 1, how)

    def test_words_about_the_option_or_the_other_one_are_no_spend(self):
        self.say(T0 + 300, "> (OOC) Yes. Die Another Day (Core p. 170) is still open: tell me if Hero spends Fate.")
        self.say(T0 + 310, "> Do: fate Hero, missed")
        self.fate(T0 + 311)
        self.blow(T0 + 420)
        self.assertEqual(found(self.r, "fate-out"), [])
        self.say(T0 + 500, "> Do: fate Hero, another day")
        self.say(T0 + 520, "> Do: fate Hero, undo")
        self.blow(T0 + 540)
        self.assertEqual(found(self.r, "fate-out"), [], "taken back")

    def test_both_options_laid_out_are_no_spend(self):
        # night 2026-12-29_2257: the DM named both, the player took How Did That Miss?, and he fought on
        self.say(T0 + 300, "> The hit was a Death Critical. Hero's Fate points can save him:\n> Die Another Day: he lives, and he is out "
                 "of this fight.\n> How Did That Miss?: the blow is undone and he fights on.")
        self.fate(T0 + 355)
        self.say(T0 + 359, "> Hero spent a Fate point (How Did That Miss?). He is still in the fight.")
        self.blow(T0 + 420, by="Hero (Tutorial)", on="Troll")
        self.assertEqual(found(self.r, "fate-out"), [])
        self.r["transcript"] = [e for e in self.r["transcript"] if e.get("t") != T0 + 359]
        self.say(T0 + 359, "> Hero spent a Fate point (Die Another Day). He is out of the fight.")
        self.assertEqual(len(found(self.r, "fate-out")), 1, "told after the choice was laid out")

    def test_codes_own_fear_item_is_no_hand_on_the_pc(self):
        self.r["events"].append({"t": T0 + 500, "kind": "sheet", "actor": "Runner (Tutorial)", "pc": True, "user": "Gamemaster", "gm": True,
                                 "keys": ["items.Fear Extended Test (Troll)"]})
        self.assertEqual(len(found(self.r, "pc-hands-off")), 1)
        self.say(T0 + 503, "Combat started, round 1. It is Runner (Tutorial)'s turn. Fear and Terror, started by code: Fear 1, Troll "
                 "(Size): Hero (Tutorial) and Runner (Tutorial) test Cool.", role="roll")
        self.assertEqual(found(self.r, "pc-hands-off"), [])

    def test_a_test_the_dm_asked_for_in_words_is_not_unasked(self):
        self.say(T0 + 300, "The troll hangs there.\n\n> Hero is afraid of the troll (Fear 1). To go closer he must pass a Cool test "
                 "first (Core p. 190).\n\nBo, what does Hero do?")
        self.rolls(T0 + 320, "Cool")
        self.say(T0 + 325, "> Cool Test, +4 SL, Success: Hero can go closer to the troll.")
        self.assertEqual(found(self.r, "own-roll"), [])

    def test_the_difficulty_may_stand_before_the_skill(self):
        for words in ("> Hero must pass an Average Cool Test first.", "> Hero has to make a Very Hard (-30) Cool Test.",
                      "> Hero needs to pass a Challenging (+0) Cool Test."):
            self.r = clean_run()
            self.say(T0 + 300, words)
            self.rolls(T0 + 320, "Cool")
            self.say(T0 + 325, "> Cool Test, +4 SL, Success: Hero can go closer to the troll.")
            self.assertEqual(found(self.r, "own-roll"), [], words)

    def test_words_about_another_pc_another_test_or_a_past_roll_call_nothing(self):
        for words in ("> Runner must pass a Cool test first.", "> Hero must pass a Dodge test first.", "> Hero needs no Cool test here.",
                      "> Hero does not need to roll Cool.", "> Hero does not have to make a Cool test.",
                      "> Hero's Cool test, +2 SL, Success: he holds."):
            self.r = clean_run()
            self.say(T0 + 300, words)
            self.rolls(T0 + 320, "Cool")
            self.say(T0 + 325, "> Cool Test, +4 SL, Success: Hero can go closer to the troll.")
            self.assertEqual([f["weight"] for f in found(self.r, "own-roll")], ["break"], words)

    def test_an_attack_the_dm_called_is_asked_whatever_the_skill_is_called(self):
        self.say(T0 + 300, "Close with it first.\n\n> Test for Hero (Tutorial): Attack on Troll, Challenging")
        self.r["events"].append({"t": T0 + 450, "kind": "turn", "round": 2, "turn": 1, "combatant": "Goblin 2", "pc": False,
                                 "user": "Gamemaster", "gm": True})                     # the tracker stood on a foe
        self.rolls(T0 + 500, "Melee (Basic)")
        self.say(T0 + 505, "> Read as the jab at the troll: -4 SL, Impressive Failure. It misses.")
        self.assertEqual(found(self.r, "own-roll"), [])


if __name__ == "__main__":
    unittest.main()
