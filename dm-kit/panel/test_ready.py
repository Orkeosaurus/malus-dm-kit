"""Tests for the ready check (ready.py and its place in bridge.py), thread "Add ready checks and emotes, fix roll
claiming", 2026-11-20. Run in the panel folder:  python -m unittest test_ready -v
Imports bridge.py but starts no Claude, no voice and no model."""
import os
import tempfile
import unittest

import bridge as B
import ready as R

_TMP = tempfile.TemporaryDirectory()
_SAVED = {}

MIRI = {"id": "uSable", "name": "Sable"}
GUN = {"id": "uDustin", "name": "Dustin (Player)"}


def setUpModule():
    for name in ("LOG", "RULES_LOG", "ALERT_LOG", "PROMPT_LOG", "SCREEN_LOG"):
        if hasattr(B, name):
            _SAVED[name] = getattr(B, name)
            setattr(B, name, os.path.join(_TMP.name, os.path.basename(getattr(B, name))))
    _SAVED["WHISPER_FILE"] = B.WHISPER_FILE
    B.WHISPER_FILE = os.path.join(_TMP.name, "whispers.json")
    _SAVED["STATE_FILES"] = B.STATE_FILES
    B.STATE_FILES = {"campaign": os.path.join(_TMP.name, "state.json"), "tutorial": os.path.join(_TMP.name, "state-t.json")}


def tearDownModule():
    for name, value in _SAVED.items():
        setattr(B, name, value)
    _TMP.cleanup()


class Line(unittest.TestCase):
    def test_cut_with_and_without_reason(self):
        text, why = R.take_ready_line("Night falls.\n\n> Table: ready check: the session starts\n")
        self.assertEqual(why, "the session starts")
        self.assertEqual(text, "Night falls.")
        self.assertEqual(R.take_ready_line("> **Table:** Ready check")[1], "")
        self.assertEqual(R.take_ready_line("> Table: ready-check")[1], "")

    def test_other_lines_untouched(self):
        for t in ("> Table: huddle", "Are you ready? Check the door.", "> Test for Miri: Cool, Challenging"):
            self.assertEqual(R.take_ready_line(t), (t, None))

    def test_huddle_line_is_not_a_ready_line(self):
        import watch as W
        self.assertEqual(W.take_table_lines("> Table: ready check")[1], None)


class SessionStart(unittest.TestCase):
    def test_the_reason_match(self):          # the check whose close plays the session opening (issue #27)
        for r in ("the session starts", "Start of the session", "SESSION START", "the session is starting"):
            self.assertTrue(R.is_session_start(r), r)
        for r in ("back from the break", "a big fight", "the session restarts after a crash? no", "", None, "startled"):
            self.assertFalse(R.is_session_start(r), r)


class Check(unittest.TestCase):
    def setUp(self):
        self.r = R.ReadyCheck()
        ok, _ = self.r.start("a big fight", "the DM", 1000, from_dm=True)
        self.assertTrue(ok)
        self.id = self.r.cur["id"]

    def test_closes_when_everyone_expected_is_ready(self):
        self.assertEqual(self.r.expect(self.id, [MIRI, GUN], 1001), [])
        self.assertEqual(self.r.answer(self.id, "uSable", "Sable", "ready", 1002), [])
        self.assertEqual(self.r.view(1002)["missing"], ["Dustin (Player)"])
        ev = self.r.answer(self.id, "uDustin", "Dustin (Player)", "ready", 1003)
        self.assertEqual(ev[0][0], "done")
        self.assertIn("Sable and Dustin (Player)", ev[0][1])
        self.assertFalse(self.r.is_open())

    def test_a_minute_is_not_ready(self):
        self.r.expect(self.id, [MIRI], 1001)
        self.assertEqual(self.r.answer(self.id, "uSable", "Sable", "minute", 1002), [])
        self.assertTrue(self.r.is_open())
        self.assertEqual(self.r.view(1002)["answers"]["uSable"]["answer"], "minute")
        self.assertEqual(self.r.answer(self.id, "uSable", "Sable", "ready", 1010)[0][0], "done")

    def test_answers_before_the_list_arrives_count(self):
        self.r.answer(self.id, "uSable", "Sable", "ready", 1001)
        self.assertEqual(self.r.expect(self.id, [MIRI], 1002)[0][0], "done")

    def test_someone_logging_out_is_dropped(self):
        self.r.expect(self.id, [MIRI, GUN], 1001)
        self.r.answer(self.id, "uSable", "Sable", "ready", 1002)
        self.assertEqual(self.r.expect(self.id, [MIRI], 1003)[0][0], "done")

    def test_fortune_note_rides_only_on_a_session_start(self):
        self.r.expect(self.id, [MIRI], 1001, "Fortune reset by code: Miri 3.")
        self.assertEqual(self.r.fortune_note(), "", "this check is not the session's start")
        r = R.ReadyCheck()
        r.start("the session starts", "the DM", 2000, from_dm=True)
        self.assertEqual(r.fortune_note(), "", "the table's window sent none yet")
        r.expect(r.cur["id"], [MIRI], 2001, "Fortune reset by code:  Miri 3.")
        self.assertIn("Fortune reset by code: Miri 3. Done by code", r.fortune_note())
        self.assertTrue(r.view(2002)["session"])
        r.expect(r.cur["id"], [MIRI], 2003)
        self.assertIn("Miri 3", r.fortune_note(), "an expect without the line keeps it")

    def test_nobody_expected_stays_open(self):
        self.assertEqual(self.r.expect(self.id, [], 1001), [])
        self.assertTrue(self.r.is_open())

    def test_one_nudge_after_two_minutes(self):
        self.r.expect(self.id, [MIRI, GUN], 1001)
        self.r.answer(self.id, "uSable", "Sable", "ready", 1002)
        self.assertEqual(self.r.tick(1000 + R.NUDGE_SECONDS - 1), [])
        ev = self.r.tick(1000 + R.NUDGE_SECONDS)
        self.assertEqual(ev[0][0], "nudge")
        self.assertIn("Dustin (Player)", ev[0][1])
        self.assertNotIn("Sable", ev[0][1])
        self.assertEqual(self.r.tick(1000 + R.NUDGE_SECONDS + 60), [])

    def test_start_anyway(self):
        self.r.expect(self.id, [MIRI, GUN], 1001)
        ev = self.r.anyway("Gamemaster", 1005)
        self.assertEqual(ev[0][0], "anyway")
        self.assertIn("Sable and Dustin (Player)", ev[0][1])
        self.assertFalse(self.r.is_open())
        self.assertEqual(self.r.view(1006)["closed"], "anyway")
        self.assertIsNone(self.r.view(1005 + R.SHOW_CLOSED_SECONDS + 1))

    def test_wrong_id_and_bad_answers_are_ignored(self):
        self.r.expect(self.id, [MIRI], 1001)
        self.assertEqual(self.r.answer("rc-old", "uSable", "Sable", "ready", 1002), [])
        self.assertEqual(self.r.answer(self.id, "uSable", "Sable", "yes please", 1002), [])
        self.assertEqual(self.r.answer(self.id, "", "Sable", "ready", 1002), [])
        self.assertTrue(self.r.is_open())

    def test_the_dm_cannot_start_two(self):
        self.assertFalse(self.r.start("again", "the DM", 1001, from_dm=True)[0])
        self.r.anyway("GM", 1002)
        self.assertFalse(self.r.start("again", "the DM", 1000 + R.DM_GAP_SECONDS - 1, from_dm=True)[0])
        self.assertTrue(self.r.start("again", "the DM", 1000 + R.DM_GAP_SECONDS, from_dm=True)[0])

    def test_the_gm_button_always_starts_one(self):
        self.assertTrue(self.r.start("", "Gamemaster", 1001)[0])
        self.assertNotEqual(self.r.cur["id"], self.id)

    def test_player_note(self):
        self.r.expect(self.id, [MIRI, GUN], 1001)
        self.assertIn("Sable and Dustin (Player)", self.r.player_note())
        self.r.anyway("GM", 1002)
        self.assertEqual(self.r.player_note(), "")


class InTheBridge(unittest.TestCase):
    def setUp(self):
        self.d = B.DM.__new__(B.DM)               # no worker thread, no Claude
        self.d.mode = "campaign"
        self.d.state_file = B.STATE_FILES["campaign"]
        import threading, queue
        self.d.lock = threading.RLock()
        self.d.inbox = queue.Queue()
        self.d.state = {"history": [], "table_state": "play"}
        self.d.ready = R.ReadyCheck()

    def test_the_dms_line_opens_a_check_and_is_never_shown(self):
        text = self.d._take_table("The bell tolls.\n\n> Table: ready check: the session starts")
        self.assertEqual(text, "The bell tolls.")
        self.assertTrue(self.d.ready.is_open())
        self.assertEqual(self.d.state["table_state"], "ready")
        self.assertEqual(self.d.ready.cur["reason"], "the session starts")

    def test_everyone_ready_tells_the_dm_and_plays_on(self):
        self.d.ready_op({"op": "start", "by": "Gamemaster"})
        rid = self.d.ready.cur["id"]
        self.d.ready_op({"op": "expect", "id": rid, "people": [MIRI]})
        self.d.ready_op({"op": "answer", "id": rid, "user_id": "uSable", "user": "Sable", "answer": "ready"})
        self.assertEqual(self.d.state["table_state"], "play")
        kind, prompt = self.d.inbox.get_nowait()
        self.assertEqual(kind, "raw")
        self.assertIn("everyone is ready", prompt)

    def test_a_player_message_while_open_keeps_it_open_and_says_who_is_missing(self):
        self.d.ready_op({"op": "start", "by": "Gamemaster"})
        rid = self.d.ready.cur["id"]
        self.d.ready_op({"op": "expect", "id": rid, "people": [MIRI, GUN]})
        out = self.d.back_to_play("[As Miri] I check my bowstring.")
        self.assertIn("still waiting for Sable and Dustin (Player)", out)
        self.assertTrue(out.endswith("I check my bowstring."))
        self.assertEqual(self.d.state["table_state"], "ready")

    def test_the_check_still_waiting_brings_its_look_up_and_its_close_does_not(self):
        """Guide room's Next to move (Build 3): guide/session/table-care.md comes with a check still waiting on someone,
        never with its close ("play on"), which every session's start has."""
        self.d._ready_events([("done", R.DONE.format(names="Sable"))])
        self.assertNotIn("ready_check", self.d.page_events)
        self.d._ready_events([("nudge", R.NUDGE.format(names="Sable"))])
        self.assertIn("ready_check", self.d.page_events)

    def test_a_player_message_while_open_brings_its_look_up(self):
        self.d.ready_op({"op": "start", "by": "Gamemaster"})
        rid = self.d.ready.cur["id"]
        self.d.ready_op({"op": "expect", "id": rid, "people": [MIRI, GUN]})
        self.d.back_to_play("[As Miri] I check my bowstring.")
        self.assertIn("ready_check", self.d.page_events)

    def test_the_table_back_from_a_huddle_brings_its_look_up(self):
        import watch as W
        self.d.state["table_state"] = "huddle"
        out = self.d.back_to_play("[As Miri] I tell the guard we come on the baron's business.")
        self.assertTrue(out.startswith(W.TABLE_BACK["huddle"]))
        self.assertEqual(self.d.page_events, {"huddle_back"})
        self.d.page_events = set()
        self.d.state["table_state"] = "break"
        self.d.back_to_play("[As Miri] Back.")
        self.assertEqual(self.d.page_events, set())

    def test_snapshot_view(self):
        self.d.ready_op({"op": "start", "reason": "the fight", "by": "Gamemaster"})
        v = self.d.ready.view(__import__("time").time())
        self.assertTrue(v["open"])
        self.assertEqual(v["reason"], "the fight")

    def test_a_test_check_never_reaches_the_dm(self):
        self.d.ready_op({"op": "start", "by": "build test", "test": True})
        rid = self.d.ready.cur["id"]
        self.d.ready_op({"op": "expect", "id": rid, "people": [MIRI]})
        self.d.ready_op({"op": "answer", "id": rid, "user_id": "uSable", "user": "Sable", "answer": "ready"})
        self.assertFalse(self.d.ready.is_open())
        self.assertTrue(self.d.inbox.empty())
        self.assertEqual(self.d.state["table_state"], "play")

    def test_unknown_op(self):
        self.assertFalse(self.d.ready_op({"op": "explode"})["ok"])


if __name__ == "__main__":
    unittest.main()
