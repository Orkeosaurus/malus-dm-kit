"""Tests for a reply the news overtook (overtaken.py, bridge_overtaken.py, issue #201).
Run in the panel folder:  python -m unittest test_overtaken -v
The lines are those of the practice fight night of 2026-12-30, evening. Imports bridge.py but starts no Claude, no voice, no model."""
import os
import tempfile
import threading
import time
import unittest

import bridge as B
import gather as GA
import overtaken as OV
from test_table_manner import RESULT, TOOL, TXT, FakeProc, assistant

ASK = ("Boots scuff on the mud somewhere along the road.\n\n"
       "> Test for Gundrik and Lambert: Stealth (Rural), Average (+20), against Road thief 1's Perception, hidden")
LINE = ASK.rsplit("\n", 1)[1]
GUNDRIK = "Gundrik rolled Stealth (Rural) Test: 13 against 120, +11 SL, Astounding Success. 'Yes, perfectly!'."
LAMBERT = "Lambert rolled Stealth (Rural) Test: 25 against 76, +5 SL, Impressive Success. 'Yes, and ...'."
AGAIN = "Lambert rolled Stealth (Rural) Test: 80 against 76, -1 SL, Failure. 'No'."
STILL = ("Gundrik's Stealth holds perfectly.\n\nAnsel, Lambert still has his Stealth test open. Roll it with the gold button on "
         "my earlier message.")
STARTED = "Combat started, round 1. Initiative order: 1. Lambert (33), 2. Road thief 1 (30). It is Lambert's turn."
START = "The thieves come level with the rocks.\n\n> Combat: start Road thief"
TWICE = "Combat didn't start last time, so I'm starting it again.\n\n> Combat: start Road thief"
SPOTTED = "Gundrik rolled Perception Test: 12 against 30, +2 SL, Success. 'Yes.'."
OLD_ROLL = ("Gundrik's eye slides over the cart and finds nothing. The goblin behind it holds still and keeps quiet.\n\n"
            "> Gundrik is Surprised: no Move, no Action and no defence until the Round ends.")
STRUCK = ("[Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) attacked Orc 1 (Dagger): "
          "83 against 85 (+0 SL). Orc 1 did not defend (Unconscious). Hit, body: 5 damage, 1 after armour and Toughness. Round 4.")
ENDED = ("[Fight, from the DM Helper.] Ansel ended Lambert (Tutorial)'s turn. It is Gundrik (Tutorial)'s turn, a PC's: wait for their player.")
SCATTERS = ("[Fight, from the DM Helper.] Lambert (Tutorial)'s Bomb missed and will scatter and go off where it lands, and it waits on Ansel (they "
            "may spend Fortune to reroll the throw; up to 30 seconds).")
MISFIRED = ("[Fight, from the DM Helper.] Gundrik (Tutorial)'s Pistol misfired, and it waits on Bo (they may spend Fortune to reroll the shot; "
            "up to 30 seconds).")
GOBLIN = "[Fight, from the DM Helper.] Goblin 2 attacked Lambert (Tutorial) (Weapon): 86 against 55 (-3 SL)."

_TMP = tempfile.TemporaryDirectory()
_SAVED = {}


def setUpModule():
    for name in ("LOG", "RULES_LOG", "ALERT_LOG", "PROMPT_LOG", "SCREEN_LOG", "WHISPER_FILE", "GATHER_LOG", "ROLL_LOG", "USAGE_LOG"):
        _SAVED[name] = getattr(B, name)
        setattr(B, name, os.path.join(_TMP.name, os.path.basename(getattr(B, name))))
    for name in ("STATE_FILES", "HAND_STATE", "TABLE"):
        _SAVED[name] = getattr(B, name)
    B.STATE_FILES = {m: os.path.join(_TMP.name, f"state-{m}.json") for m in ("campaign", "tutorial")}
    users = [{"id": f"u{i}", "name": n, "pc": pc, "active": True} for i, (n, pc) in enumerate((("Bo", "Gundrik Gimlisnev"), ("Ansel", "Lambert Georgroch")))]
    B.HAND_STATE = {"campaign": {"t": time.time(), "users": users, "tokens": [], "score": {}}}
    B.TABLE = {"seen": time.time(), "paused": False, "scene": "Road", "mode": None, "combat": False}


def tearDownModule():
    for name, value in _SAVED.items():
        setattr(B, name, value)
    _TMP.cleanup()


class Words(unittest.TestCase):
    def test_a_reply_that_speaks_of_an_open_roll(self):
        for text in (STILL, "Gundrik's roll is still to come, so I'll wait for it.", "No Stealth result has reached me.",
                     "Please roll it again.", "I'm waiting for the results.", "Gundrik's Perception roll is still owed."):
            self.assertTrue(OV.speaks_of_rolls(text), text)
        for text in ("The barrels roll down the hill.", "Rain drums on the roof. What do you do?", "The dog is still asleep."):
            self.assertFalse(OV.speaks_of_rolls(text), text)

    def test_when_a_reply_is_overtaken(self):
        self.assertTrue(OV.wrong_now("Rain.", start=True))
        self.assertTrue(OV.wrong_now("Rain.", results=["x"], about=True))
        self.assertTrue(OV.wrong_now(STILL, results=["x"]))
        self.assertIsNone(OV.wrong_now("Rain.", results=["x"]))
        self.assertIsNone(OV.wrong_now(STILL))

    def test_a_reply_that_tells_what_the_rerolled_one_did(self):        # 2027-01-01 07:24:25
        self.assertTrue(OV.wrong_now(OLD_ROLL, results=[SPOTTED]))
        self.assertTrue(OV.wrong_now("> Gundrik rolled -5 SL to the goblin's -0 SL.", results=[SPOTTED]))
        self.assertIsNone(OV.wrong_now(OLD_ROLL, results=[LAMBERT]))    # somebody else's roll
        self.assertIsNone(OV.wrong_now("Gundrik, do you walk on?", results=[SPOTTED]))

    def test_an_answer_to_a_roll_starts_no_fight_again(self):           # 07:24:32: the DM's correction was hidden
        self.assertIsNone(OV.wrong_now("Gundrik spotted them.", start=True, about=True, starts=False))
        self.assertTrue(OV.wrong_now("Gundrik spotted them.", start=True, about=True, starts=True))
        self.assertTrue(OV.wrong_now("Nobody has moved yet.", start=True, starts=False))

    def test_a_turn_asked_for_whose_attack_is_in(self):                 # 07:11:52
        self.assertEqual(OV.strikers([STRUCK, GOBLIN], ["Lambert (Tutorial)", "Goblinbane Axe", ""]), {"Lambert"})
        for text in ("Lambert, it's your turn. What do you do?", "It's Lambert's turn."):
            self.assertTrue(OV.wrong_now(text, blows={"Lambert"}), text)
            self.assertIsNone(OV.wrong_now(text, blows={"Gundrik"}), text)
        self.assertIsNone(OV.wrong_now("Lambert shakes the mud off. Rain falls.", blows={"Lambert"}))

    def test_a_turn_that_is_over_and_a_shot_that_waits_are_in_too(self):     # 2027-01-01 21:47:47
        pcs = ["Lambert (Tutorial)", "Gundrik (Tutorial)"]
        self.assertEqual([OV.strikers([t], pcs) for t in (ENDED, SCATTERS, MISFIRED)], [{"Lambert"}, {"Lambert"}, {"Gundrik"}])
        self.assertEqual(OV.strikers(["[Fight, from the DM Helper.] Bo Smith ended Gundrik (Tutorial)'s turn."], pcs), {"Gundrik"})
        self.assertEqual(OV.strikers(["[Fight, from the DM Helper.] A hit on Lambert (Tutorial) waits on Ansel (they may spend Fortune)."], pcs), set())
        self.assertIsNone(OV.wrong_now("Lambert's turn is over. The goblins stir.", blows={"Lambert"}))     # that is so
        self.assertIsNone(OV.wrong_now("Lambert ends his turn.\n\nAfter Lambert's turn the goblins stir.", blows={"Lambert"}))

    def test_only_the_wrong_sentences_go(self):
        left, cut = OV.trim("The goblins howl.\n\nAnsel, it is Lambert's turn. What does he do?\n\n> Retreat and parley are open to you.", blows={"Lambert"})
        self.assertEqual(left, "The goblins howl.\n\n> Retreat and parley are open to you.")
        self.assertEqual(cut, ["Ansel, it is Lambert's turn.", "What does he do?"])
        left, cut = OV.trim("> Lambert is caught. Gundrik and Lambert are both Surprised.\n\n> Combat: start Goblin", results=[SPOTTED], pcs=["Gundrik", "Lambert"])
        self.assertEqual((left, cut), ("> Lambert is caught.\n\n> Combat: start Goblin", ["Gundrik and Lambert are both Surprised."]))
        left, cut = OV.trim(STILL, results=[LAMBERT], pcs=["Gundrik", "Lambert"])
        self.assertEqual(left, "Gundrik's Stealth holds perfectly.")
        for text in ("> Test for Lambert: Stealth, Average (+20)", "{Goblin} \"It is Lambert's turn to die!\"", "[whisper to Ansel]\nIt is Lambert's turn.\n[/whisper]",
                     "Gundrik's Stealth roll is still open.", "Bo, it is Gundrik's turn. What does he do?"):
            self.assertEqual(OV.trim(text, results=[LAMBERT], blows={"Lambert"}, pcs=["Gundrik", "Lambert"]), (text, []), text)
        self.assertEqual(OV.trim("Lambert's turn. Ansel?", blows={"Lambert"})[0], "")

    def test_the_note_says_what_was_read(self):
        self.assertIn("Your last reply was NOT shown", OV.note("the fight has begun"))
        self.assertIn("after your first words", OV.note("the fight has begun", shown=True))


class Table(unittest.TestCase):
    def setUp(self):
        self._worker, B.DM._worker = B.DM._worker, (lambda dm: None)   # no turn is ever sent to Claude
        self.dm = dm = B.DM("campaign")
        dm._render_beats = lambda clip, beats: None
        dm.feed = lambda *a, **k: None
        dm.gate_mode = lambda: "off"
        dm.fresh_if_stale = lambda *a: False
        dm.rule_zero_cfg = lambda: ("off", 0)
        dm.state["history"].clear()
        self.alive, B.hand_alive = B.hand_alive, (lambda: True)
        self.wait, OV.START_WAIT = OV.START_WAIT, 1.0

    def tearDown(self):
        B.DM._worker, B.hand_alive, OV.START_WAIT = self._worker, self.alive, self.wait

    def roll(self, text, reroll=False, src="opposed"):
        self.dm.say(text, "roll", user_id="u0", roll={"src": src, "actor": text.split()[0], "skill": "Stealth (Rural)", "sl": 1,
                    "success": True, "reroll": reroll, "offer": {"asked": True, "line": LINE}})

    def queued(self):
        out = []
        while not self.dm.inbox.empty():
            out += [i[1] for i in GA.expand(self.dm.inbox.get_nowait())]
        return out

    def told(self):
        return [e["text"] for e in self.dm.state["history"] if e["role"] == "dm"]

    def turn(self, *texts, kind="player", prompt="[As Gundrik] I wait.", meanwhile=(), end=(RESULT,)):
        """One turn of the DM's: texts with a tool call after each but the last; meanwhile[n]: what comes in after text n."""
        dm = self.dm
        dm._begin_turn(kind, None)
        dm._over_turn(prompt)
        events = [assistant(TXT(t), TOOL()) for t in texts[:-1]] + [assistant(TXT(texts[-1])), *end]

        def stream():
            for n, e in enumerate(FakeProc(events).stdout):
                yield e
                for act in dict(meanwhile).get(n, ()):
                    act()
        proc = FakeProc([])
        proc.stdout = stream()
        dm._reader(proc)
        dm._over_end(kind)
        dm.busy, dm.turn_kind = False, None
        return dm.turn_outcome


class Waits(Table):
    def test_the_first_result_waits_for_the_other_player(self):
        self.turn(ASK)
        self.roll(GUNDRIK)
        self.assertEqual(self.queued(), [])
        self.assertTrue(self.dm._held())
        self.roll(LAMBERT)
        self.assertEqual(self.queued(), [GUNDRIK, LAMBERT])
        self.assertFalse(self.dm._held())

    def test_a_test_for_everyone_waits_for_those_at_the_table(self):
        was = B.HAND_STATE.get("campaign")
        self.addCleanup(lambda: B.HAND_STATE.pop("campaign", None) if was is None else B.HAND_STATE.update(campaign=was))
        B.HAND_STATE["campaign"] = {"t": time.time(), "users": [{"id": "u0", "pc": "Gundrik", "active": True}, {"id": "u1", "pc": "Lambert", "active": True},
                                                                  {"id": "u2", "pc": "Miri", "active": False}]}
        self.turn(ASK.replace("for Gundrik and Lambert", "for everyone"))
        self.roll(GUNDRIK)
        self.assertEqual(self.queued(), [])
        self.roll(LAMBERT)                                     # Miri's player is not in: nobody waits for her
        self.assertEqual(self.queued(), [GUNDRIK, LAMBERT])

    def test_it_goes_alone_after_its_moment(self):
        self.turn(ASK)
        self.roll(GUNDRIK)
        self.dm._ask_tick(time.time() + 3)
        self.assertEqual(self.queued(), [])
        self.dm._ask_tick(time.time() + 5)
        self.assertEqual(self.queued(), [GUNDRIK])
        self.roll(LAMBERT)                                     # the last one waits for nobody
        self.assertEqual(self.queued(), [LAMBERT])

    def test_a_typed_line_ends_the_wait(self):
        self.turn(ASK)
        self.roll(GUNDRIK)
        self.dm.say("[As Lambert] I hold my breath.", "player", user_id="u1")
        self.assertEqual(self.queued()[0], GUNDRIK)

    def test_a_reroll_and_a_roll_nobody_asked_for_go_at_once(self):
        self.turn(ASK)
        self.roll(GUNDRIK)
        self.roll(LAMBERT)
        self.queued()
        self.roll(AGAIN, reroll=True)
        self.assertEqual(self.queued(), [AGAIN])
        self.dm.say("Lambert rolled Climb Test: 12 against 30, +1 SL.", "roll", user_id="u1", roll={"src": "opposed", "actor": "Lambert", "skill": "Climb"})
        self.assertEqual(len(self.queued()), 1)

    def test_a_new_session_forgets_them(self):
        self.turn(ASK)
        self.roll(GUNDRIK)
        self.dm._roll_forget()
        self.assertEqual((self.dm.asked, self.dm.asked_news, self.dm._held()), ([], [], False))


class Overtaken(Table):
    def test_still_open_is_not_told_of_a_roll_that_is_in(self):         # 21:39:33
        self.turn(ASK)
        self.roll(GUNDRIK)
        self.dm._ask_flush("its moment passed")
        self.queued()
        n = len(self.told())
        out = self.turn(STILL, kind="roll", prompt=f"[Roll made in Foundry] {GUNDRIK}", meanwhile={0: [lambda: self.roll(LAMBERT)]})
        self.assertEqual((out, len(self.told())), ("overtaken", n))
        self.assertEqual(self.queued(), [LAMBERT])
        self.assertIn("NOT shown", self.dm._take_prefix())

    def test_a_reroll_overtakes_what_the_first_roll_gave(self):         # 21:42:52
        self.turn(ASK)
        self.roll(GUNDRIK)
        self.roll(LAMBERT)
        self.queued()
        out = self.turn("Lambert is Surprised.\n\n> Combat: start Goblin", kind="player", prompt=f"[Roll made in Foundry] {LAMBERT}",
                        meanwhile={0: [lambda: self.roll(AGAIN, reroll=True)]})
        self.assertEqual(out, "overtaken")
        self.assertIsNone(self.dm.fight_said)                           # none of its lines ran
        self.assertNotIn("Surprised", " ".join(self.told()))

    def test_only_one_reply_in_a_row_is_held_back(self):
        self.turn(ASK)
        self.roll(GUNDRIK)
        self.roll(LAMBERT)
        self.queued()
        late = {0: [lambda: self.roll(AGAIN, reroll=True)]}
        self.assertEqual(self.turn("One.", kind="roll", prompt=LAMBERT, meanwhile=late), "overtaken")
        self.assertEqual(self.turn("Two.", kind="roll", prompt=AGAIN, meanwhile=late), "spoke")
        self.assertEqual(self.told()[-1], "Two.")
        self.assertEqual(self.turn("Three.", kind="roll", prompt=AGAIN, meanwhile=late), "overtaken")

    def test_the_first_roll_is_not_told_over_its_reroll(self):          # 2027-01-01 07:24:25: the turn began on the player's words
        self.turn(ASK.replace("Stealth (Rural)", "Perception"))
        said = {0: [lambda: self.dm.say(SPOTTED, "roll", user_id="u0", roll={"src": "opposed", "actor": "Gundrik", "skill": "Perception", "reroll": True})]}
        self.assertEqual(self.turn(OLD_ROLL, meanwhile=said), "overtaken")
        self.assertNotIn("Surprised", " ".join(self.told()))

    def test_a_turn_is_not_asked_for_over_the_attack_that_is_in(self):  # 07:11:52
        said = {0: [lambda: self.dm.say(STRUCK, "roll", blow=None)]}
        self.assertEqual(self.turn("Lambert, it's your turn. What do you do?", kind="roll", prompt="[Round end]", meanwhile=said), "overtaken")

    def test_the_reply_after_one_held_back_loses_what_is_wrong(self):   # 2027-01-01 21:47:47
        ended = {0: [lambda: self.dm.say(ENDED, "roll")]}
        self.assertEqual(self.turn("Lambert, it's your turn.", meanwhile=ended), "overtaken")
        self.queued()
        out = self.turn("> (OOC) The goblins are the three tokens east of the board.\n\nAnsel, it is Lambert's turn. What does he do?", meanwhile=ended)
        self.assertEqual((out, self.told()[-1]), ("spoke", "> (OOC) The goblins are the three tokens east of the board."))
        self.assertIn("it is Lambert's turn", self.dm._take_prefix())            # the DM is told which words nobody read
        out = self.turn("Ansel, it is Lambert's turn. What does he do?", meanwhile=ended)
        self.assertEqual(out, "overtaken")                              # the turn before was shown: as ever
        self.assertEqual(self.turn("Ansel, it is Lambert's turn. What does he do?", meanwhile=ended), "overtaken")    # nothing of it is left

    def test_a_shot_that_waits_on_fortune_takes_only_the_question(self):    # no news has the DM's next turn yet: the rest is shown
        hold = {"kind": "hold", "t": time.time(), "mode": "campaign", "id": "scatter:m1", "line": SCATTERS, "until": time.time() + 30}
        out = self.turn("The goblins jeer.\n\nAnsel, it is Lambert's turn. What does he do?", meanwhile={0: [lambda: self.dm.events.append(hold)]})
        self.assertEqual((out, self.told()[-1]), ("spoke", "The goblins jeer."))

    def test_an_answer_about_something_else_is_shown(self):
        self.turn(ASK)
        out = self.turn("The rope is hemp, forty feet of it.", meanwhile={0: [lambda: self.roll(LAMBERT)]})
        self.assertEqual((out, self.told()[-1]), ("spoke", "The rope is hemp, forty feet of it."))

    def test_a_blow_never_holds_a_reply_back(self):
        blow = "[Fight, from the DM Helper.] Lambert attacked Orc 1: 14 against 92 (+8 SL)."
        out = self.turn("Still waiting for the roll.", meanwhile={0: [lambda: self.dm.say(blow, "roll", blow=None)]})
        self.assertEqual(out, "spoke")

    def test_a_whisper_is_answered(self):
        self.turn(ASK)
        dm = self.dm
        self.roll(GUNDRIK)
        dm._begin_turn("raw", "Lambert")
        self.assertIsNone(dm._overtaken(STILL))
        dm.busy = False


class Fight(Table):
    def start(self):
        self.dm.say(STARTED, "roll")

    def test_the_fight_is_not_started_twice(self):                      # 21:39:49 to 21:39:59
        out = self.turn(START, TWICE, meanwhile={0: [self.start]})
        self.assertEqual((out, len(self.told())), ("overtaken", 1))
        self.assertNotIn("again", self.told()[0])
        self.assertTrue(self.dm.fight_said)                             # what the table read of it counts
        self.assertIn("after your first words", self.dm._take_prefix())
        self.assertEqual(self.queued(), [STARTED])

    def test_the_answer_to_a_roll_is_shown_though_its_fight_has_begun(self):   # 2027-01-01 07:24:32
        self.turn(ASK)
        self.roll(GUNDRIK)
        self.roll(LAMBERT)
        self.queued()
        out = self.turn("Lambert is not Surprised after all.", kind="roll", prompt=f"[Roll made in Foundry] {LAMBERT}", meanwhile={0: [self.start]})
        self.assertEqual((out, self.told()[-1]), ("spoke", "Lambert is not Surprised after all."))

    def test_the_rest_of_the_reply_waits_for_the_tracker(self):         # the word was four to five seconds late
        threading.Timer(0.4, self.start).start()
        self.assertEqual(self.turn(START, TWICE), "overtaken")

    def test_no_word_and_the_rest_is_shown(self):
        t = time.time()
        self.assertEqual(self.turn(START, "The road is quiet for a breath."), "spoke")
        self.assertLess(time.time() - t, 3)
        self.assertEqual(self.told()[-1], "The road is quiet for a breath.")

    def test_no_wait_with_no_table_window_and_none_for_the_fight_desk(self):
        OV.START_WAIT = 30
        B.hand_alive = lambda: False
        self.assertEqual(self.turn(START, "The road is quiet."), "spoke")
        B.hand_alive = lambda: True
        brief = "They close in.\n\n[fight brief]\nTwo road thieves, out for a purse.\n[/fight brief]"
        self.dm._desk_offer = lambda raw, b: self.offers.append(b)
        self.offers = []
        self.turn(START, brief, meanwhile={0: [self.start]})
        self.assertEqual(len(self.offers), 1)
        self.assertIn("road thieves", self.offers[0] or "")

    def test_an_early_beat_the_news_already_makes_wrong_is_not_shown(self):
        self.dm._begin_turn("player", None)
        self.start()
        self.dm.turn_text = ["Nobody has moved yet."]
        self.dm._early_beat()
        self.assertEqual((self.dm.delivered, self.told()), (0, []))
        self.dm.busy = False


class StillPlaying(Table):
    """A turn that begins while the last reply's fight lines are still being carried out is told so (#234)."""
    ORDERS = [{"k": "combat", "line": "> Combat: next"}, {"k": "attack", "line": "> Attack: Goblin 2 on Gundrik"}]

    def setUp(self):
        super().setUp()
        self.saved = dict(B.HAND_STATE)
        self.hand(0)

    def tearDown(self):
        B.HAND_STATE.clear()
        B.HAND_STATE.update(self.saved)
        super().tearDown()

    def hand(self, played, age=0):
        B.HAND_STATE["campaign"] = {"t": time.time() - age, "users": [], "tokens": [], "score": {}, **({} if played is None else {"played": played})}

    def reply(self):
        self.dm.turn_orders = list(self.ORDERS)
        self.dm._deliver("The goblins close in.\n\n> Combat: next\n\n> Attack: Goblin 2 on Gundrik")
        return self.dm.state["history"][-1]["t"]

    def test_the_lines_are_named_until_the_table_has_played_them(self):
        t = self.reply()
        for _ in range(2):                       # (not used up: as long as it is so)
            said = self.dm._still_playing()
            self.assertIn("> Combat: next | > Attack: Goblin 2 on Gundrik", said)
            self.assertIn("Do not write them again", said)
        self.hand(t)
        self.assertEqual(self.dm._still_playing(), "")

    def test_a_reply_with_no_fight_line_leaves_nothing(self):
        self.dm._deliver("Rain drums on the roof.")
        self.assertEqual(self.dm._still_playing(), "")

    def test_nothing_is_said_without_a_table_window_that_plays_them(self):
        self.reply()
        self.hand(0, age=B.HAND_STATE_SECONDS + 1)
        self.assertEqual(self.dm._still_playing(), "")
        self.hand(None)                          # a hand.js from before this build
        self.assertEqual(self.dm._still_playing(), "")

    def test_it_ends_by_itself(self):
        self.reply()
        self.assertEqual(self.dm._still_playing(time.time() + OV.PLAYING_S + 1), "")

    def test_a_run_that_stopped_at_a_blow_the_dm_tells_has_none_left(self):
        self.reply()
        self.dm._blow_take = lambda text, blow: False
        self.dm.say(STRUCK, "roll", blow={"routine": True}, stop=" The run stopped here.")
        self.assertEqual(self.dm._still_playing(), "")

    def test_a_new_night_knows_of_none(self):
        self.reply()
        self.dm._roll_forget()
        self.assertEqual(self.dm._still_playing(), "")

    def test_it_stands_on_top_of_the_next_prompt(self):
        self.reply()
        self.assertIn("still being carried out", self.dm._compose("roll", STRUCK, B.cfg()))


class BetweenRuns(Table):
    def test_a_blow_of_a_run_that_is_over_is_not_told(self):            # practice nights, 2026-12-30 21:38:22 and 21:42:00 (#204)
        was, B.PRACTICE = B.PRACTICE, type("N", (), {"state": "on", "setting_up": lambda s: True, "entry": lambda s, e: None})()
        mode, self.dm.mode = self.dm.mode, "tutorial"
        try:
            self.dm.say("[Fight, from the DM Helper.] Gundrik attacked Orc 1 (Dagger): 41 against 102 (+7 SL).", "roll")
            self.assertEqual((self.queued(), self.dm.state["history"][:]), ([], []))
            type(B.PRACTICE).setting_up = lambda s: False
            self.roll(AGAIN, reroll=True)
            self.assertEqual(self.queued(), [AGAIN])
        finally:
            B.PRACTICE, self.dm.mode = was, mode

    def test_the_last_words_of_a_run_are_not_answered_in_the_next(self):      # practice night, 2027-01-01, 22:00:44 (#223)
        was, B.DMS["tutorial"] = B.DMS.get("tutorial"), self.dm
        self.addCleanup(lambda: B.DMS.update(tutorial=was) if was else B.DMS.pop("tutorial"))
        fresh = []
        self.dm.new_session = lambda: fresh.append(1)
        self.dm.inbox.put(("player", "Lambert croaks for linen."))
        self.dm.gather.lines.append({"item": ("player", "Leave the arm."), "t": 0, "key": "b", "name": "Bo", "pc": "Gundrik", "at": 0})
        B.practice_fresh("a practice run starts")
        self.assertEqual((fresh, self.dm.inbox.empty(), self.dm.gather.open()), ([1], True, False))


if __name__ == "__main__":
    unittest.main()
