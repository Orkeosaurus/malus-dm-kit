"""Corruption whispers (dark_voice.py, rule_zero.outside(), the bridge's part in bridge_whispers.py; issue #187).
Run in the panel folder:  python -m unittest test_dark_voice -v
Starts no Claude, no voice and no model; the bridge's files go to a temporary folder."""
import os
import tempfile
import time
import unittest

import bridge as B
import dark_voice as DV
import pages as P
import rule_zero as Z
import watch as W

T0 = 1_800_000_000.0
MIN = 60.0


def row(pc="Ysolde Kranz", value=4, most=7, **more):
    return DV.clean([{"pc": pc, "user": "Kim", "value": value, "max": most, **more}])[0]


class HowOften(unittest.TestCase):
    def test_from_half_then_more_often(self):
        self.assertEqual([DV.wanted(v, 7) for v in range(0, 10)], [0, 0, 0, 0, 1, 1, 2, 3, 3, 3])
        self.assertEqual([DV.wanted(v, 8) for v in (3, 4, 5, 6, 7, 8)], [0, 1, 1, 2, 2, 3])
        self.assertEqual(DV.wanted(3, 0), 0)                     # a sheet with no limit on it


class TheReport(unittest.TestCase):
    def test_only_characters_with_corruption(self):
        got = DV.clean([{"pc": "Ysolde", "value": 0, "max": 7}, {"pc": "", "value": 3, "max": 7}, "x", {"pc": "Brakka", "value": "x"},
                        {"pc": "Marten (Tutorial)", "user": "Lee", "value": 4, "max": 7, "cause": " a  daemon ", "off": 1, "open": True}])
        self.assertEqual(got, [{"pc": "Marten (Tutorial)", "user": "Lee", "value": 4, "max": 7, "cause": "a daemon",
                                "off": False, "owed": False, "open": True}])
        self.assertEqual(DV.clean(None), [])

    def test_found_by_its_name_or_its_players(self):
        rows = [row(), row("Marten Voss (Tutorial)")]
        rows[1]["user"] = "Lee"
        self.assertIs(DV.row_of(rows, "Marten"), rows[1])
        self.assertIs(DV.row_of(rows, "lee"), rows[1])
        self.assertIsNone(DV.row_of(rows, "Otto"))


class TheAnswer(unittest.TestCase):
    def test_the_marks_come_out(self):
        body = "Voice: It is warm down here.\nNobody counts the dead.\nBargain: let the runner get away"
        self.assertTrue(DV.marked(body))
        self.assertEqual(DV.take(body), ("It is warm down here.\nNobody counts the dead.", "let the runner get away"))
        self.assertEqual(DV.take("**Voice:** {Something/deep} \"Come down.\"\n\n**Bargain:** sleep on your watch."),
                         ('"Come down."', "sleep on your watch."))
        self.assertEqual(DV.take("Voice: Warm.\nBargain: let the runner\n  get away")[1], "let the runner get away")

    def test_an_ordinary_whisper_is_none(self):
        for s in ("The guard's hand shakes.", "A voice: low, by the well.", '{Otto} "A bargain: two for one."', ""):
            self.assertFalse(DV.marked(s), s)

    def test_a_bargain_alone_is_a_voice_too(self):
        self.assertTrue(DV.marked("Let it run.\nBargain: let the runner get away"))


class TheLine(unittest.TestCase):
    def test_what_it_says(self):
        line = DV.nudge(row("Ysolde Kranz (Tutorial)", cause="the warpstone shard"))
        self.assertTrue(line.startswith("- Something may whisper to Ysolde now (Corruption 4 of 7; the points came last from the warpstone shard): "))
        for w in ("one or two sentences", "a voice outside them", "[whisper Ysolde]", '"Voice: <its words>"', '"Bargain: <one act>"', "write it with this answer"):
            self.assertIn(w, line)
        self.assertNotIn("points came", DV.nudge(row()))
        self.assertNotIn("Bargain:", DV.nudge(row(), bargain=False))

    def test_it_brings_how_to_write_it(self):
        self.assertEqual(P.events_in([DV.nudge(row())]), ["dark_voice"])
        self.assertEqual(P.events_in(["- A player asked: something may whisper to me now?"]), [])


class Session(unittest.TestCase):
    def setUp(self):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        self.path = os.path.join(d.name, "state-dark-voice.json")
        self.s = DV.Sheet(self.path, "campaign")

    def run_night(self, r, minutes, answers=True, start=T0):
        """A prompt every five minutes; each ask answered at once (or never). -> the minutes it asked at."""
        out = []
        for m in range(0, minutes + 1, 5):
            now = start + m * MIN
            if self.s.due([r], now):
                out.append(m)
                if answers:
                    self.s.sent(r["pc"], now + 1)
        return out

    def test_one_at_half_two_at_three_quarters_three_at_the_limit(self):
        self.assertEqual(self.run_night(row(value=3), 240), [])
        for value, at in ((4, [20]), (6, [20, 65]), (7, [20, 65, 110]), (9, [20, 65, 110])):
            self.s.forget()
            self.assertEqual(self.run_night(row(value=value), 240), at, value)

    def test_a_new_session_counts_again_and_a_gap_within_one_does_not(self):
        self.assertEqual(self.run_night(row(), 60), [20])
        self.assertEqual(self.run_night(row(), 60, start=T0 + 5 * 3600), [])
        self.assertEqual(self.run_night(row(), 60, start=T0 + 24 * 3600), [20])

    def test_left_alone_it_asks_again_later(self):
        self.assertEqual(self.run_night(row(), 60, answers=False), [20, 35, 50])

    def test_never_when_the_moment_is_not_theirs(self):
        late = T0 + 30 * MIN
        self.s.due([row()], T0)
        for more in ({"off": True}, {"owed": True}, {"open": True}):
            self.assertIsNone(self.s.due([row(**more)], late), more)
        self.assertIsNone(self.s.due([row()], late, talking={"ysolde"}))
        self.assertEqual(self.s.due([row()], late)["pc"], "Ysolde Kranz")

    def test_one_at_a_time_the_one_with_the_fewest_first(self):
        a, b = row("Ysolde", 7), row("Marten", 4)
        self.s.due([a, b], T0)
        self.assertEqual(self.s.due([a, b], T0 + 20 * MIN)["pc"], "Ysolde")        # none yet: the worse off
        self.s.sent("Ysolde", T0 + 20 * MIN)
        self.assertEqual(self.s.due([a, b], T0 + 21 * MIN)["pc"], "Marten")
        self.assertIsNone(self.s.due([a, b], T0 + 22 * MIN))

    def test_a_voice_is_sent_only_while_codes_ask_stands(self):
        self.assertFalse(self.s.asked("Ysolde", T0))
        self.s.ask("Ysolde Kranz", T0)
        self.assertTrue(self.s.asked("ysolde", T0 + 29 * MIN))
        self.assertFalse(self.s.asked("Ysolde", T0 + 31 * MIN))
        self.assertFalse(self.s.asked("Marten", T0))
        self.s.sent("Ysolde", T0 + MIN)
        self.assertFalse(self.s.asked("Ysolde", T0 + 2 * MIN))

    def test_one_bargain_a_session(self):
        self.s.due([row(value=7)], T0)
        self.assertTrue(self.s.due([row(value=7)], T0 + 20 * MIN)["bargain"])
        self.s.sent("Ysolde", T0 + 20 * MIN, bargain=True)
        self.assertTrue(self.s.offered("Ysolde"))
        self.assertFalse(self.s.offered("Marten"))
        self.assertFalse(self.s.due([row(value=7)], T0 + 60 * MIN)["bargain"])
        self.s.due([row(value=7)], T0 + 24 * 3600)
        self.assertFalse(self.s.offered("Ysolde"))

    def test_the_two_games_keep_their_own(self):
        other = DV.Sheet(self.path, "tutorial")
        self.s.sent("Ysolde", T0, bargain=True)
        self.assertFalse(other.offered("Ysolde"))
        other.ask("Ysolde", T0)
        self.assertTrue(other.shift(20 * MIN))
        other.forget()
        self.assertFalse(other.shift(MIN))
        self.assertTrue(self.s.offered("Ysolde"))

    def test_a_broken_file_is_a_new_session(self):
        with open(self.path, "w") as f:
            f.write("{")
        self.assertIsNone(self.s.due([row()], T0))


class FromOutside(unittest.TestCase):
    """rule_zero.outside(): what the voice says of the character's own mind is cut."""
    party = [{"name": "Ysolde Kranz", "player": "Kim"}]

    def kept(self, s):
        return Z.outside(s, self.party)[0]

    def test_cut(self):
        for s in ("You feel it under the floor.", "You want this.", "You've always wanted it.", "You can feel it breathe.",
                  "You are tired of them.", "You're angry.", "Your heart knows.", "Your hunger is sweet.", "A part of you agrees.",
                  "Ysolde wants it too.", "Deep down, you agree.", "You long to go back.", "You like it here.", "You'd love to see it.", "A voice in your head says yes.",
                  "You do not fear it.", "You remember the barn.", "You long for it.",
                  "You want this, don't you?", "You are so afraid, are you not?", "That is what you want.", "I can give you what you crave.",
                  "You should be afraid.", "You thirst for it.", "You are wanting it again.", "You're thinking of the barn."):
            self.assertEqual(self.kept(s), "", s)

    def test_left_alone(self):
        for s in ("It is warm down here.", "Nobody counts the dead, Ysolde.", "I want what is under the floor.", "Do you want it?",
                  "If you want it, come down.", "Leave the door open.", "Your friends sleep so deeply.", "They fear you.",
                  "You stand so close to it.", "As you wish.", "We have waited such a long time for you.",
                  "You need only lift the latch.", "You can trust me.", "They look at you like a dog.", "I kept you long enough.",
                  "I hear your heart beating.", "Deep down in the well it turns.", "Remember the barn.", "You are ours.",
                  "You missed one.", "You are wanted in this town.", "Should you fear them, or they you?", "You are loved by nobody here."):
            self.assertEqual(self.kept(s), s, s)

    def test_the_rest_of_it_stays(self):
        left, cuts = Z.outside("“The stone is still warm. You want to hold it. Nobody would see.”", self.party, "Ysolde")
        self.assertEqual(left, "The stone is still warm. Nobody would see.")
        self.assertEqual([(c["before"], c["kind"], c["who"]) for c in cuts], [("You want to hold it.", "feels", "Ysolde")])
        self.assertIn('"You want to hold it."', Z.told_line(cuts, "Ysolde"))
        self.assertEqual(self.kept("Come.\nYou feel it.\nCome down."), "Come.\nCome down.")
        self.assertEqual(self.kept('It says: "You want it. Come down."'), "Come down.")


class Bridge(unittest.TestCase):
    def setUp(self):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        keep = {n: getattr(B, n) for n in ("LOG", "WHISPER_FILE", "DARK_FILE", "STATE_FILES", "cfg", "tutorial_load")}
        self.addCleanup(lambda: [setattr(B, n, v) for n, v in keep.items()])
        for n in ("LOG", "WHISPER_FILE", "DARK_FILE"):
            setattr(B, n, os.path.join(d.name, n.lower() + ".json"))
        B.STATE_FILES = {m: os.path.join(d.name, f"state-{m}.json") for m in ("campaign", "tutorial")}
        self.cfg = dict(W.DEFAULTS)
        B.cfg, B.tutorial_load = (lambda: self.cfg), (lambda: None)
        worker, B.DM._worker = B.DM._worker, (lambda dm: None)
        self.addCleanup(lambda: setattr(B.DM, "_worker", worker))
        self.dm = B.DM("campaign")
        self.rendered, self.fed = [], []
        self.dm._render_beats = lambda clip, beats: self.rendered.append(clip)
        self.dm.feed = lambda kind, **k: self.fed.append((kind, k))
        self.dm._fight_on = lambda: False
        self.addCleanup(lambda: B.HAND_STATE.pop("campaign", None))
        self.report(row())

    def report(self, *rows, at=None):
        B.HAND_STATE["campaign"] = {"t": at or time.time(), "users": [{"id": "u1", "name": "Kim", "pc": "Ysolde Kranz"}], "dark": list(rows)}

    def sheet(self):
        return B.dark_sheet("campaign")

    def ripe(self):
        self.dm._dark_lines("player")
        self.sheet().shift(30 * MIN)

    def test_the_line_rides_on_a_quiet_players_prompt(self):
        self.assertEqual(self.dm._dark_lines("player"), [])                     # the session has only begun
        self.sheet().shift(30 * MIN)
        for kind in ("raw", "roll", "alert", "quiet"):
            self.assertEqual(self.dm._dark_lines(kind), [], kind)
        prompt = self.dm._compose("player", "[As Ysolde] I wait.", self.cfg)
        self.assertEqual(prompt.count("Something may whisper to Ysolde now (Corruption 4 of 7)"), 1)
        self.assertNotIn("Something may whisper", self.dm._compose("player", "[As Ysolde] I wait.", self.cfg))   # asked once

    def test_a_prompt_that_asks_a_catch_up_leaves_it_to_the_next(self):
        self.ripe()
        self.dm.arrivals.presence("Kim", "Ysolde Kranz", True, time.time(), True)
        prompt = self.dm._compose("player", "[As Ysolde] I sit down.", self.cfg)
        self.assertIn("has just joined. Give them a private catch-up", prompt)
        self.assertNotIn("Something may whisper", prompt)
        self.dm._dark_unmarked(["Ysolde"])                                      # the catch-up itself is no voice without its mark
        self.assertEqual(self.dm.dark_told, [])
        self.assertIn("Something may whisper to Ysolde now", self.dm._compose("player", "[As Ysolde] I wait.", self.cfg))

    def test_never_in_a_fight_with_a_test_open_or_on_a_break(self):
        self.ripe()
        busy = (("_fight_on", lambda: True), ("desk_pending", object()), ("roll_pending", True))
        for name, value in busy:
            keep = getattr(self.dm, name)
            setattr(self.dm, name, value)
            self.assertEqual(self.dm._dark_lines("player"), [], name)
            setattr(self.dm, name, keep)
        self.dm.state["table_state"] = "huddle"
        self.assertEqual(self.dm._dark_lines("player"), [])
        self.dm.state["table_state"] = "play"
        self.dm.mode, B.tutorial_load = "tutorial", lambda: {"claims": {}}       # the guided tutorial runs
        B.HAND_STATE["tutorial"] = B.HAND_STATE["campaign"]
        self.assertEqual(self.dm._dark_lines("player"), [])
        self.assertIsNone(B.dark_sheet("tutorial").load())
        B.HAND_STATE.pop("tutorial")
        self.dm.mode, B.tutorial_load = "campaign", lambda: None
        self.cfg["dark_voice"] = False
        self.assertEqual(self.dm._dark_lines("player"), [])
        self.cfg["dark_voice"] = True
        self.report(row(), at=time.time() - 600)                               # the table's window has gone quiet
        self.assertEqual(self.dm._dark_lines("player"), [])
        self.report(row())
        self.dm.note_whisper(dir="in", who="Kim (Ysolde)", pc="Ysolde", text="psst")
        self.assertEqual(self.dm._dark_lines("player"), [])                     # a private talk is open
        self.dm.state["whispers"] = []
        self.assertEqual(len(self.dm._dark_lines("player")), 1)

    def say(self, body, who="Ysolde"):
        return self.dm._take_whispers(f"The fire sinks.\n\n[whisper {who}]\n{body}\n[/whisper]")

    def test_a_voice_goes_to_its_player_silent_and_marked(self):
        self.sheet().ask("Ysolde", time.time())
        self.assertEqual(self.say("Voice: The stone is still warm.\nBargain: let the runner get away"), "The fire sinks.")
        w = B._load_whispers()[0]
        self.assertEqual((w["to"], w["text"], w["voice"], w["bargain"], w["beats"]),
                         (["Ysolde"], "The stone is still warm.", True, "let the runner get away", []))
        self.assertEqual(self.rendered, [])                                    # the DM's voice never reads it aloud
        sent = B.list_whispers()[0]
        self.assertEqual((sent["voice"], sent["bargain"], sent["ready"]), (True, "let the runner get away", True))
        self.assertTrue(self.sheet().offered("Ysolde"))
        self.assertIn("let the runner get away", self.dm.state["whispers"][-1]["text"])      # a fresh conversation knows
        self.assertEqual(self.dm.dark_told, [])
        note = self.dm.state["history"][-1]
        self.assertTrue(note["secret"])
        self.assertNotIn("stone", str(self.dm.state["history"]))

    def test_an_ordinary_whisper_is_as_it_was(self):
        self.say("The guard's hand shakes.")
        w = B._load_whispers()[0]
        self.assertNotIn("voice", w)
        self.assertTrue(w["beats"])
        self.assertEqual(len(self.rendered), 1)
        self.assertNotIn("voice", B.list_whispers()[0])

    def test_the_second_bargain_is_refused_and_the_whisper_goes_without_it(self):
        self.sheet().sent("Ysolde", time.time() - 3600, bargain=True)
        self.sheet().ask("Ysolde", time.time())
        self.say("Voice: Still warm.\nBargain: sleep on your watch")
        w = B._load_whispers()[0]
        self.assertEqual((w["text"], w["bargain"]), ("Still warm.", None))
        self.assertIn("refused the bargain in your whisper to Ysolde", self.dm.dark_told[0])

    def test_one_nobody_asked_for_is_not_sent(self):
        self.assertEqual(self.say("Voice: Still warm."), "The fire sinks.")
        self.sheet().ask("Ysolde", time.time())
        self.say("Voice: Still warm.", "Ysolde and Marten")
        self.report(row(off=True))
        self.say("Voice: Still warm.")
        self.assertEqual(B._load_whispers(), [])
        for line, why in zip(self.dm.dark_told, (DV.NOT_ASKED, DV.NOT_ONE, DV.SWITCHED_OFF)):
            self.assertIn(why, line)

    def test_quiet_is_looked_at_again_when_it_is_sent(self):
        def refused(why):
            self.assertEqual(self.say("Voice: Still warm."), "The fire sinks.", why)
            self.assertEqual(B._load_whispers(), [], why)
            self.assertIn(DV.NOT_QUIET, self.dm.dark_told.pop(), why)
        self.sheet().ask("Ysolde", time.time())
        for name, value in (("_fight_on", lambda: True), ("roll_pending", True), ("desk_pending", object())):
            keep = getattr(self.dm, name)
            setattr(self.dm, name, value)
            refused(name)
            setattr(self.dm, name, keep)
        for more in ({"owed": True}, {"open": True}):
            self.report(row(**more))
            refused(more)
        self.report(row())
        self.dm.turn_text = ["The fire sinks.\n> Test for Marten: Perception"]
        refused("this reply calls a test")
        self.dm.turn_text = []
        self.dm.note_whisper(dir="in", who="Kim (Ysolde)", pc="Ysolde", text="psst")
        refused("a private talk is open")
        self.dm.state["whispers"] = []
        self.say("Voice: Still warm.")
        self.assertEqual(len(B._load_whispers()), 1)

    def test_an_answer_with_no_mark_goes_as_the_dms_own_and_the_dm_hears_how_to_mark_it(self):
        self.ripe()
        self.assertEqual(len(self.dm._dark_lines("player")), 1)
        self.say("The stone is still warm.")
        self.assertNotIn("voice", B._load_whispers()[0])
        self.assertIn('first line is "Voice:', self.dm.dark_told[0])
        self.dm._dark_lines("roll")                                            # the next prompt asked for none
        self.say("The guard's hand shakes.")
        self.assertEqual(self.dm.dark_told, [])

    def test_a_bargains_answer_waits_for_the_dms_own_prompt(self):
        t = {"op": "answer", "pc": "Ysolde Kranz (Tutorial)", "act": "let the runner get away", "value": 3, "max": 7}
        self.assertTrue(self.dm.dark_op({**t, "state": "taken"})["ok"])
        self.assertTrue(self.dm.dark_op({**t, "state": "refused"})["ok"])
        self.assertFalse(self.dm.dark_op({**t, "state": "open"})["ok"])
        self.assertEqual(self.dm.do_facts, [])                                 # a desk's prompt uses those up
        taken, refused = self.dm._dark_lines("alert")
        self.assertIn('Ysolde\'s player took the bargain ("let the runner get away"). Code took the 1 Corruption point off: now 3 of 7. '
                      "The act is theirs to play", taken)
        self.assertIn("refused the bargain", refused)
        self.assertIn("no price and no pressure", refused)
        self.assertEqual(self.dm._dark_lines("player"), [])
        with open(B.LOG, encoding="utf-8") as f:
            self.assertNotIn("runner", f.read())

    def test_what_it_says_of_their_mind_is_cut(self):
        self.sheet().ask("Ysolde", time.time())
        self.say("Voice: The stone is warm. You want to hold it.")
        self.assertEqual(B._load_whispers()[0]["text"], "The stone is warm.")
        self.dm._rz_settle()
        self.assertIn('"You want to hold it."', self.dm._rz_tell()[0])

    def test_nothing_left_is_not_sent_and_not_counted(self):
        self.sheet().ask("Ysolde", time.time())
        self.assertEqual(self.say("Voice: You want to hold it.\nBargain: let the runner get away"), "The fire sinks.")
        self.assertEqual(B._load_whispers(), [])
        self.assertFalse(self.sheet().offered("Ysolde"))
        self.assertTrue(self.sheet().asked("Ysolde", time.time()))

    def test_a_bargain_with_no_words_is_not_sent(self):
        self.sheet().ask("Ysolde", time.time())
        self.say("Bargain: let the runner get away")
        self.assertEqual(B._load_whispers(), [])
        self.assertIn(DV.NO_WORDS, self.dm.dark_told[0])

    def test_a_bargain_that_speaks_of_their_mind_is_no_bargain(self):
        self.sheet().ask("Ysolde", time.time())
        self.say("Voice: Still warm.\nBargain: admit that you want it")
        self.assertIsNone(B._load_whispers()[0]["bargain"])
        self.assertFalse(self.sheet().offered("Ysolde"))

    def test_the_log_holds_no_word_of_it(self):
        self.sheet().ask("Ysolde", time.time())
        self.say("Voice: The stone is warm.\nBargain: let the runner get away")
        with open(B.LOG, encoding="utf-8") as f:
            log = f.read()
        self.assertIn("a voice to Ysolde", log)
        self.assertNotIn("stone", log)
        self.assertNotIn("runner", log)

    def test_the_pc_tests_switches_are_the_sandboxs(self):
        self.assertFalse(self.dm.dark_op({"op": "ask", "pc": "Ysolde"})["ok"])
        self.assertTrue(self.dm.dark_op({})["ok"])
        t = B.DM("tutorial")
        self.assertTrue(t.dark_op({"op": "ask", "pc": "Ysolde"})["ok"])
        self.assertTrue(B.dark_sheet("tutorial").asked("Ysolde", time.time()))
        t.note_whisper(dir="in", who="Kim (Ysolde)", pc="Ysolde", text="psst")
        self.assertEqual(t._dark_talking([], time.time()), {"ysolde"})
        self.assertTrue(t.dark_op({"op": "shift", "minutes": 30})["ok"])
        self.assertEqual(t._dark_talking([], time.time()), set())
        self.assertIn("ysolde", t.dark_op({"op": "state"})["session"]["pcs"])
        t._dark_tell("- one of the last session's")
        self.assertEqual(t.dark_op({"op": "reset"})["told"], 0)
        self.assertIsNone(t.dark_op({"op": "state"})["session"])


if __name__ == "__main__":
    unittest.main()
