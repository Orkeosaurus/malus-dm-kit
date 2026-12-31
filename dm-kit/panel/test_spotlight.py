"""Tests for spotlight moments (spotlight.py, issue #100 Build 2; brief project-files/briefs/practice-players.md
section 10). Run in the panel folder:  python -m unittest test_spotlight -v      (no Claude, no Foundry)"""
import json
import os
import shutil
import tempfile
import unittest

import spotlight as SP
import tastes as T

KINDS = T.DEFAULTS["kinds"]
T0 = 1_800_000_000.0
MIN = 60.0
TABLE = {"Ana": "Brakk", "Ben": "Cyra", "Cal": "Dov"}
PART = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "guide", "session", "spotlight.md")


class Base(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.cfg_path = os.path.join(self.dir, "tastes-config.json")
        self.notes = T.Notes(os.path.join(self.dir, "players"), config_path=self.cfg_path)
        self.sheet = SP.Sheet(os.path.join(self.dir, "players", "spotlight-campaign.json"), self.notes)

    def tearDown(self):
        shutil.rmtree(self.dir, ignore_errors=True)

    def set_cfg(self, **kw):
        with open(self.cfg_path, "w") as f:
            json.dump(kw, f)

    def quiz(self, name, **marks):
        self.notes.save_quiz(name, marks, "", now=T0)

    def seems(self, name, *kinds):
        note = self.notes.load(name)
        for i, k in enumerate(kinds):
            note["seems"][k] = {"why": "kept at it", "last": "2026-12-01", "nights": len(kinds) - i}
        self.notes.save(note)

    def begin(self, table=TABLE, now=T0):
        """A night's first prompt and its first story reply."""
        block = self.sheet.block(table, now)
        self.sheet.story(table, now)
        return block

    def night(self):
        return self.sheet.load()["night"]


class Picking(Base):
    def test_said_beats_seems(self):
        self.quiz("Ana", talking="love")
        self.seems("Ana", "fights")
        self.assertEqual(SP.pick_kind(self.notes.load("Ana"), KINDS), "talking")

    def test_seems_when_nothing_is_loved(self):
        self.quiz("Ana", trade="fine")
        self.seems("Ana", "mystery", "fights")
        self.assertEqual(SP.pick_kind(self.notes.load("Ana"), KINDS), "mystery")

    def test_never_a_less_please_kind(self):
        self.quiz("Ana", fights="less")
        note = self.notes.load("Ana")
        note["seems"]["fights"] = {"why": "x", "last": "2026-12-01", "nights": 3}   # (save_quiz would drop it)
        self.assertIsNone(SP.pick_kind(note, KINDS))

    def test_the_one_had_least_recently(self):
        self.quiz("Ana", fights="love", talking="love", horror="love")
        note = self.notes.load("Ana")
        self.assertEqual(SP.pick_kind(note, KINDS, {}), "fights")
        self.assertEqual(SP.pick_kind(note, KINDS, {"fights": "2026-12-01"}), "talking")
        self.assertEqual(SP.pick_kind(note, KINDS, {"fights": "2026-12-03", "talking": "2026-12-01", "horror": "2026-12-02"}),
                         "talking")

    def test_no_note_no_kind(self):
        self.assertIsNone(SP.pick_kind(None, KINDS))
        self.assertIn("Ana (plays Brakk): " + SP.NO_KIND, self.begin())


class Block(Base):
    def test_one_line_a_player_with_kind_and_last(self):
        self.quiz("Ana", talking="love", fights="love")
        self.quiz("Ben", horror="love")
        b = self.begin()
        self.assertTrue(b.startswith("[Spotlight tonight, from the DM Helper."))
        self.assertIn("Ana (plays Brakk): a moment of fights", b)
        self.assertIn("Ben (plays Cyra): a moment of horror and dread", b)
        self.assertEqual(len(b.splitlines()), 4)

    def test_only_once_a_night_unless_a_new_conversation(self):
        self.begin()
        self.assertEqual(self.sheet.block(TABLE, T0 + MIN, first=False), "")
        self.assertIn("Ana", self.sheet.block(TABLE, T0 + MIN, first=True))

    def test_the_next_night_shows_last_and_puts_the_missed_first(self):
        self.quiz("Ana", talking="love", fights="love")
        self.begin()
        self.sheet.mark("Ana", "", TABLE, T0 + 10 * MIN)
        b = self.begin(now=T0 + 24 * 3600)
        lines = b.splitlines()[1:]
        self.assertIn("missed last time", lines[0])
        self.assertTrue(lines[2].startswith("Ana (plays Brakk): a moment of talking to people (last: fights, "), lines)
        self.assertNotIn("missed", lines[2])
        self.assertEqual(self.sheet.load()["nights"][-1]["given"], 1)
        self.assertEqual(self.sheet.load()["nights"][-1]["planned"], 3)

    def test_a_night_nobody_played_counts_nobody_missed(self):
        self.sheet.block(TABLE, T0)                    # a prompt, and then no story reply ever went out
        b = self.sheet.block(TABLE, T0 + 24 * 3600)
        self.assertNotIn("missed", b)
        self.assertEqual(self.sheet.load()["nights"], [])

    def test_the_block_and_the_guide_part_answer_a_player_the_same_way(self):
        # #126: the DM always gets the block but opens the part only by its Look-ups row, and the block's old "say only
        # that ..." went with "I won't say more than that" (seen 2026-12-20). Both hold the answer and both slips.
        block = self.begin()
        with open(PART, encoding="utf-8") as f:
            part = " ".join(f.read().split())
        for phrase in ("what the story had there", "anyone may step into any", "fair share of the table",
                       "turn order", "I won't say more"):
            self.assertIn(phrase, block)
            self.assertIn(phrase, part)
        self.assertNotIn("say only", block)

    def test_off_gives_nothing(self):
        self.set_cfg(spotlight=False)
        self.assertEqual(self.begin(), "")
        self.assertEqual(self.sheet.due(TABLE, T0 + 200 * MIN), [])

    def test_the_hidden_login_is_never_on_it(self):
        self.begin(table={**TABLE, T.CLAUDE: "x"})
        self.assertNotIn(T.CLAUDE, self.night()["players"])


class Mark(Base):
    def test_take_lines(self):
        text, marks, tally = SP.take_spot_lines("The door creaks.\n\n> Table: spotlight Ana\n\nWhat do you do?")
        self.assertEqual((text, marks, tally), ("The door creaks.\n\nWhat do you do?", [("Ana", "")], False))
        self.assertEqual(SP.take_spot_lines("> **Table:** spotlight Ben, Mystery and clues")[1], [("Ben", "Mystery and clues")])
        self.assertEqual(SP.take_spot_lines("> Table: spotlight tally")[1:], ([], True))
        self.assertEqual(SP.take_spot_lines("> Table: quiz"), ("> Table: quiz", [], False))

    def test_marked_by_login_pc_or_first_name(self):
        self.begin(table={"Ana (Player)": "Brakk Ironfoot", "Ben": "Cyra"})
        table = {"Ana (Player)": "Brakk Ironfoot", "Ben": "Cyra"}
        self.assertEqual(self.sheet.mark("ana", "", table, T0 + MIN), "Ana (Player)")
        self.assertEqual(self.sheet.mark("Cyra", "", table, T0 + MIN), "Ben")
        self.assertEqual(self.sheet.mark("Brakk", "", table, T0 + MIN), "Ana (Player)")
        self.assertIsNone(self.sheet.mark("Zed", "", table, T0 + MIN))
        self.assertTrue(all(p["given"] for p in self.night()["players"].values()))

    def test_another_kind_is_kept_and_the_first_mark_stands(self):
        self.quiz("Ana", talking="love")
        self.begin()
        self.sheet.mark("Ana", "mystery", TABLE, T0 + MIN)
        self.sheet.mark("Ana", "fights", TABLE, T0 + 2 * MIN)
        self.assertEqual(self.night()["players"]["Ana"]["given"]["kind"], "mystery")
        self.sheet.mark("Ben", "something else", TABLE, T0 + MIN)
        self.assertIsNone(self.night()["players"]["Ben"]["given"]["kind"])

    def test_a_mark_for_nobody_tells_the_dm_who_is_there(self):
        line = self.sheet.unknown(["Zed"], TABLE)
        self.assertIn('"Zed"', line)
        self.assertIn("Ana, Ben and Cal", line)


class Reminders(Base):
    def test_forty_five_minutes_then_thirty_more_each_once(self):
        self.quiz("Ana", talking="love")
        self.begin()
        self.sheet.mark("Ben", "", TABLE, T0 + 5 * MIN)
        self.assertEqual(self.sheet.due(TABLE, T0 + 44 * MIN), [])
        got = self.sheet.due(TABLE, T0 + 45 * MIN)
        self.assertEqual(len(got), 1)
        self.assertIn("Ana (plays Brakk) (talking to people) and Cal (plays Dov) (any kind) have not had theirs tonight", got[0])
        self.assertNotIn("Ben", got[0])
        self.assertEqual(self.sheet.due(TABLE, T0 + 55 * MIN), [])
        self.assertEqual(self.sheet.due(TABLE, T0 + 74 * MIN), [])
        self.assertEqual(len(self.sheet.due(TABLE, T0 + 75 * MIN)), 1)
        self.assertEqual(self.sheet.due(TABLE, T0 + 300 * MIN), [])

    def test_the_shipped_clock_is_the_defaults(self):
        shipped = T.load_config()
        self.assertEqual((shipped["remind_minutes"], shipped["again_minutes"], shipped["quiet_window"]), (45, 30, 30))
        self.assertEqual((T.DEFAULTS["remind_minutes"], T.DEFAULTS["again_minutes"], T.DEFAULTS["quiet_window"]), (45, 30, 30))

    def test_held_during_a_fight_and_given_after_it(self):
        self.begin()
        self.assertEqual(self.sheet.due(TABLE, T0 + 50 * MIN, fight=True), [])
        self.assertEqual(len(self.sheet.due(TABLE, T0 + 54 * MIN)), 1)

    def test_a_reminder_a_fight_held_is_not_followed_at_once_by_the_second(self):
        self.begin()
        self.assertEqual(self.sheet.due(TABLE, T0 + 55 * MIN, fight=True), [])
        self.assertEqual(len(self.sheet.due(TABLE, T0 + 80 * MIN)), 1)
        self.assertEqual(self.sheet.due(TABLE, T0 + 81 * MIN), [])
        self.assertEqual(self.sheet.due(TABLE, T0 + 109 * MIN), [])
        self.assertEqual(len(self.sheet.due(TABLE, T0 + 110 * MIN)), 1)

    def test_nothing_before_the_first_story_reply(self):
        self.sheet.block(TABLE, T0)
        self.assertEqual(self.sheet.due(TABLE, T0 + 95 * MIN), [])

    def test_a_marked_player_is_never_reminded(self):
        self.begin()
        for name in TABLE:
            self.sheet.mark(name, "", TABLE, T0 + MIN)
        self.assertEqual(self.sheet.due(TABLE, T0 + 200 * MIN), [])

    def test_a_late_joiner_is_told_once_and_counted_from_arrival(self):
        two = {"Ana": "Brakk", "Ben": "Cyra"}
        self.quiz("Cal", trade="love")
        self.begin(table=two)
        got = self.sheet.due(TABLE, T0 + 20 * MIN)
        self.assertEqual(len(got), 1)
        self.assertIn("Joined since the night began: Cal (plays Dov): money and trade", got[0])
        got = self.sheet.due(TABLE, T0 + 45 * MIN)
        self.assertIn("Ana", got[0])
        self.assertNotIn("Cal", got[0])
        got = self.sheet.due(TABLE, T0 + 75 * MIN)         # Ana and Ben's second (45 + 30), and Cal's first (20 + 45)
        self.assertIn("Cal", got[0])
        self.assertIn("Ana", got[0])

    def test_a_player_who_left_is_not_named(self):
        self.begin()
        got = self.sheet.due({"Ana": "Brakk"}, T0 + 45 * MIN)
        self.assertIn("Ana", got[0])
        self.assertNotIn("Ben", got[0])

    def test_the_test_switch_moves_the_clock_on(self):
        self.begin()
        self.assertEqual(self.sheet.due(TABLE, T0 + MIN), [])
        self.assertTrue(self.sheet.shift(45))
        self.assertEqual(len(self.sheet.due(TABLE, T0 + MIN)), 1)
        self.assertEqual(self.night()["date"], T.today(T0))


class Quiet(Base):
    def talk(self, name, n, start, table=TABLE):
        for i in range(n):
            self.sheet.line(name, table, start + i)

    def test_under_half_an_even_share_gets_the_line_once(self):
        self.begin()
        self.talk("Ana", 10, T0 + 20 * MIN)
        self.talk("Ben", 9, T0 + 20 * MIN)
        self.talk("Cal", 1, T0 + 20 * MIN)          # 1 of 20: an even share is 6.7, half of it 3.3
        got = self.sheet.due(TABLE, T0 + 31 * MIN)
        self.assertEqual(len(got), 1)
        self.assertIn("Cal (plays Dov) (any kind) has had little of the table these last 30 minutes", got[0])
        self.assertNotIn("Ana", got[0])
        self.assertEqual(self.sheet.due(TABLE, T0 + 40 * MIN), [])
        self.assertEqual(self.night()["players"]["Ana"]["lines"], 10)

    def test_still_quiet_a_window_later_gets_the_line_again(self):
        # review item 18 (2026-12-22): the line was told once a night, so a player quiet all evening got one line
        self.set_cfg(remind_minutes=500)
        self.begin()
        self.talk("Ana", 10, T0 + 20 * MIN)
        self.talk("Ben", 9, T0 + 20 * MIN)
        self.talk("Cal", 1, T0 + 20 * MIN)
        self.assertEqual(len(self.sheet.due(TABLE, T0 + 31 * MIN)), 1)
        self.talk("Ana", 10, T0 + 50 * MIN)
        self.talk("Ben", 9, T0 + 50 * MIN)
        self.assertEqual(self.sheet.due(TABLE, T0 + 60 * MIN), [])          # 29 minutes since it was told
        got = self.sheet.due(TABLE, T0 + 61 * MIN)
        self.assertEqual(len(got), 1)
        self.assertIn("Cal (plays Dov) (any kind) has had little of the table", got[0])
        self.assertEqual(self.sheet.due(TABLE, T0 + 62 * MIN), [])
        self.talk("Ana", 10, T0 + 85 * MIN)
        self.talk("Ben", 9, T0 + 85 * MIN)
        self.assertEqual(len(self.sheet.due(TABLE, T0 + 91 * MIN)), 1)      # and a third time, a window after the second

    def test_no_second_line_once_they_talk_again_or_have_had_theirs(self):
        self.set_cfg(remind_minutes=500)
        self.begin()
        self.talk("Ana", 10, T0 + 20 * MIN)
        self.talk("Ben", 9, T0 + 20 * MIN)
        self.assertEqual(len(self.sheet.due(TABLE, T0 + 31 * MIN)), 1)      # Cal
        self.talk("Ana", 6, T0 + 50 * MIN)
        self.talk("Ben", 6, T0 + 50 * MIN)
        self.talk("Cal", 6, T0 + 50 * MIN)
        self.assertEqual(self.sheet.due(TABLE, T0 + 62 * MIN), [])          # a fair share now
        self.talk("Ana", 10, T0 + 85 * MIN)
        self.talk("Ben", 9, T0 + 85 * MIN)
        self.sheet.mark("Cal", "", TABLE, T0 + 86 * MIN)
        self.assertEqual(self.sheet.due(TABLE, T0 + 95 * MIN), [])          # quiet again, but has had theirs (decision 10)

    def test_a_sheet_from_before_the_repeat_and_the_moved_clock(self):
        self.set_cfg(remind_minutes=500)
        self.begin()
        self.talk("Ana", 10, T0 + 20 * MIN)
        self.talk("Ben", 9, T0 + 20 * MIN)
        self.assertEqual(len(self.sheet.due(TABLE, T0 + 31 * MIN)), 1)
        self.sheet.shift(30)                                                # the PC test's switch moves the telling too
        self.talk("Ana", 10, T0 + 31 * MIN)
        self.talk("Ben", 9, T0 + 31 * MIN)
        self.assertEqual(len(self.sheet.due(TABLE, T0 + 32 * MIN)), 1)
        s = self.sheet.load()                                               # a night in hand written by the old code
        del s["night"]["players"]["Cal"]["quiet_at"]
        self.sheet.save(s)
        self.assertEqual(len(self.sheet.due(TABLE, T0 + 33 * MIN)), 1)      # told, no time kept: told again, then spaced
        self.assertEqual(self.sheet.due(TABLE, T0 + 34 * MIN), [])

    def test_not_in_the_first_half_hour_and_not_on_a_dead_table(self):
        self.set_cfg(remind_minutes=500)                # the plain reminder out of the way: only the quiet line is read
        self.begin()
        self.talk("Ana", 10, T0 + MIN)
        self.assertEqual(self.sheet.due(TABLE, T0 + 20 * MIN), [])
        self.assertEqual(self.sheet.due(TABLE, T0 + 80 * MIN), [])      # the ten lines are out of the window now

    def test_a_fair_share_and_a_player_who_had_theirs_get_nothing(self):
        self.begin()
        self.talk("Ana", 8, T0 + 20 * MIN)
        self.talk("Ben", 7, T0 + 20 * MIN)
        self.talk("Cal", 4, T0 + 20 * MIN)
        self.assertEqual(self.sheet.due(TABLE, T0 + 31 * MIN), [])
        self.talk("Ana", 20, T0 + 32 * MIN)
        self.sheet.mark("Cal", "", TABLE, T0 + 33 * MIN)
        self.sheet.mark("Ben", "", TABLE, T0 + 33 * MIN)
        self.assertEqual(self.sheet.due(TABLE, T0 + 34 * MIN), [])

    def test_never_with_one_player_and_never_in_a_fight(self):
        self.begin(table={"Ana": "Brakk"})
        self.assertEqual(self.sheet.due({"Ana": "Brakk"}, T0 + 40 * MIN), [])
        self.begin(now=T0 + 24 * 3600)
        t = T0 + 24 * 3600
        self.talk("Ana", 10, t + 20 * MIN)
        self.assertEqual(self.sheet.due(TABLE, t + 31 * MIN, fight=True), [])

    def test_nothing_of_it_reaches_a_note(self):
        self.quiz("Cal", trade="love")
        def read():
            with open(self.notes.path("Cal")) as f:
                return f.read()
        before = read()
        self.begin()
        self.talk("Ana", 12, T0 + 20 * MIN)
        self.assertEqual(len(self.sheet.due(TABLE, T0 + 31 * MIN)), 1)
        self.assertEqual(read(), before)
        self.assertEqual(sorted(os.listdir(self.notes.folder)), ["cal.md", "spotlight-campaign.json"])


class Closing(Base):
    def test_the_tally_names_who_had_theirs_and_who_comes_first(self):
        self.quiz("Ana", talking="love")
        self.begin()
        self.sheet.mark("Ana", "", TABLE, T0 + MIN)
        t = self.sheet.tally(TABLE, T0 + 120 * MIN)
        self.assertIn("Had theirs: Ana.", t)
        self.assertIn("Not tonight: Ben and Cal, who come first next time.", t)
        self.assertNotIn("talking", t)

    def test_counts_hold_no_kind_and_no_name(self):
        self.quiz("Ana", talking="love")
        self.assertIsNone(self.sheet.counts())
        self.begin()
        self.sheet.mark("Ana", "", TABLE, T0 + MIN)
        self.assertEqual(self.sheet.counts(), {"date": T.today(T0), "planned": 3, "given": 1})
        self.sheet.block(TABLE, T0 + 24 * 3600)        # the next night's first prompt: last night still shows
        self.assertEqual(self.sheet.counts(), {"date": T.today(T0), "planned": 3, "given": 1})
        self.assertEqual(self.sheet.closed, {"date": T.today(T0), "planned": 3, "given": 1})
        self.sheet.story(TABLE, T0 + 24 * 3600)        # and once it is being played, tonight does
        self.assertEqual(self.sheet.counts(), {"date": T.today(T0 + 24 * 3600), "planned": 3, "given": 0})

    def test_check_malus_shows_counts_and_no_kind(self):
        import check_malus as C
        self.quiz("Ana", talking="love")
        self.begin()
        self.sheet.mark("Ana", "", TABLE, T0 + MIN)
        r = C.check_tastes({}, {}, folder=self.notes.folder, state_file=os.path.join(self.dir, "none.json"))
        self.assertIn(f"Spotlight, {T.today(T0)} (campaign): 3 planned, 1 given.", r["detail"])
        self.assertNotIn("talking", r["detail"].lower())

    def test_a_broken_sheet_starts_over(self):
        os.makedirs(os.path.dirname(self.sheet.path))
        with open(self.sheet.path, "w") as f:
            f.write("{not json")
        self.assertIn("Ana", self.begin())


if __name__ == "__main__":
    unittest.main()
