"""Private messages to the DM stay private (thread "Keep private messages to the DM private", 2026-11-20).
Players could read each other's Private messages: the panel log is one history for the whole table, and the
bridge put every Private message in it with nothing to say whose it was. Now the entry carries its sender
("by", "who") for the panels to filter (malus-narrator/private.js, tools/test/private.test.mjs), the line
"The DM sent <PC> a private note." is marked secret, and the answer to a whisper never reaches the table early,
nor at all when it has no [whisper] block.
Run in the panel folder:  python -m unittest test_private -v
Imports bridge.py but starts no Claude, no voice and no model."""
import json
import os
import tempfile
import threading
import time
import unittest
import urllib.request
from unittest import mock
from http.server import ThreadingHTTPServer

import bridge as B
import watch as W

_TMP = tempfile.TemporaryDirectory()
_SAVED = {}


def setUpModule():
    for name in ("LOG", "RULES_LOG", "ALERT_LOG", "PROMPT_LOG", "SCREEN_LOG"):
        if hasattr(B, name):
            _SAVED[name] = getattr(B, name)
            setattr(B, name, os.path.join(_TMP.name, os.path.basename(getattr(B, name))))
    _SAVED["WHISPER_FILE"] = B.WHISPER_FILE
    B.WHISPER_FILE = os.path.join(_TMP.name, "whispers.json")      # never the real panel\whispers.json
    _SAVED["STATE_FILES"] = B.STATE_FILES
    B.STATE_FILES = {"campaign": os.path.join(_TMP.name, "state.json"), "tutorial": os.path.join(_TMP.name, "state-t.json")}


def tearDownModule():
    for name, value in _SAVED.items():
        setattr(B, name, value)
    _TMP.cleanup()


class FakeProc:
    def __init__(self, events):
        self.stdout = [json.dumps(e) + "\n" for e in events]

    def wait(self):
        return 0


def assistant(*content):
    return {"type": "assistant", "message": {"content": list(content)}}


TXT = lambda t: {"type": "text", "text": t}
TOOL = lambda n="mcp__foundry-mcp__execute-macro": {"type": "tool_use", "name": n}
RESULT = {"type": "result", "result": "the last text", "is_error": False}


class Base(unittest.TestCase):
    def setUp(self):
        for f in list(B.STATE_FILES.values()) + [B.WHISPER_FILE]:
            if os.path.exists(f):
                os.remove(f)
        self.cfg = dict(W.DEFAULTS)
        self._cfg, B.cfg = B.cfg, (lambda: self.cfg)
        self._worker, B.DM._worker = B.DM._worker, (lambda dm: None)   # no turn is ever sent to Claude
        self.dm = B.DM("campaign")
        self.played = []
        self.dm._render_beats = lambda clip, beats: None
        self.dm.play_beat = lambda i, b: self.played.append(("beat", i, b))
        self.dm.play_whole = lambda i: self.played.append(("whole", i))
        self.dm.feed = lambda *a, **k: None

    def tearDown(self):
        B.cfg = self._cfg
        B.DM._worker = self._worker

    def run_turn(self, kind, events, whisper=None):
        d = self.dm
        d.turn_kind, d.turn_whisper, d.turn_text, d.delivered, d.tooled, d.early_sent = kind, whisper, [], 0, 0, False
        d._reader(FakeProc(events))
        d.turn_kind = d.turn_whisper = None
        return [e for e in d.state["history"] if e["role"] == "dm"]

    def whispers(self):
        return B._load_whispers()


class WhoSentIt(Base):
    def test_panel_whisper_carries_its_sender(self):
        self.dm.say("Is the innkeeper lying?", "whisper", who="Sable (Miri)", pc="Miri", in_log=True, user_id="uSable")
        e = self.dm.state["history"][-1]
        self.assertEqual((e["role"], e["text"], e["private"], e["by"], e["who"]),
                         ("player", "Is the innkeeper lying?", True, "uSable", "Sable (Miri)"))
        kind, prompt, pc = self.dm.inbox.get_nowait()
        self.assertEqual((kind, pc), ("raw", "Miri"))
        self.assertIn("[Private whisper from Sable (Miri)", prompt)

    def test_no_sender_known_still_private(self):
        self.dm.say("psst", "whisper", who="Sable (Miri)", pc="Miri", in_log=True)
        e = self.dm.state["history"][-1]
        self.assertTrue(e["private"])
        self.assertNotIn("by", e)                 # the panels then show it to nobody but GM logins, folded

    def test_chat_whisper_stays_out_of_the_log(self):
        self.dm.say("psst", "whisper", who="Sable (Miri)", pc="Miri")      # forwarded from Foundry's chat
        self.assertEqual(self.dm.state["history"], [])
        self.assertEqual(self.dm.inbox.get_nowait()[2], "Miri")

    def test_other_kinds_unchanged(self):
        self.dm.say("We go in.")
        self.assertEqual(self.dm.inbox.get_nowait(), ("player", "We go in."))
        self.assertNotIn("private", self.dm.state["history"][-1])


class TheAnswer(Base):
    def test_answer_without_a_block_goes_to_the_whisperer_alone(self):
        dms = self.run_turn("raw", [assistant(TXT("{Otto} \"Aye, he lies.\"\n\nHis hand shakes on the tankard.")), RESULT],
                            whisper="Miri")
        self.assertEqual(dms, [])                                    # nothing for the table
        self.assertEqual(self.played, [])                            # and nothing spoken to it
        ws = self.whispers()
        self.assertEqual(len(ws), 1)
        self.assertEqual(ws[0]["to"], ["Miri"])
        self.assertIn("he lies", ws[0]["text"])
        note = self.dm.state["history"][-1]
        self.assertEqual((note["role"], note.get("secret")), ("note", True))

    def test_answer_with_a_block_keeps_the_dms_split(self):
        dms = self.run_turn("raw", [assistant(TXT("Miri leans close to the bar for a moment.\n\n"
                                                  "[whisper Miri]\nOtto mutters: the stranger paid in Altdorf silver.\n[/whisper]")),
                                    RESULT], whisper="Miri")
        self.assertEqual([e["text"] for e in dms], ["Miri leans close to the bar for a moment."])
        self.assertIn("Altdorf silver", self.whispers()[0]["text"])
        self.assertNotIn("Altdorf silver", json.dumps(self.dm.state["history"]))

    def test_no_early_beat_on_a_whisper_answer(self):
        dms = self.run_turn("raw", [assistant(TXT("He lies, and you know it."), TOOL()),
                                    assistant(TXT("> Intuition (hidden): 31 against 45")), RESULT], whisper="Miri")
        self.assertEqual(dms, [])
        self.assertIn("He lies, and you know it.", self.whispers()[0]["text"])
        self.assertIn("Intuition (hidden)", self.whispers()[0]["text"])

    def test_quiet_and_table_lines(self):
        dms = self.run_turn("raw", [assistant(TXT("> (quiet)")), RESULT], whisper="Miri")
        self.assertEqual((dms, self.whispers()), ([], []))
        dms = self.run_turn("raw", [assistant(TXT("> Table: huddle\n\nYou could slip out the back.")), RESULT], whisper="Miri")
        self.assertEqual(dms, [])
        self.assertEqual(self.dm.state.get("table_state"), "huddle")
        self.assertNotIn("Table:", self.whispers()[0]["text"])

    def test_a_fights_lines_in_a_private_answer_are_the_tables(self):
        """In the campaign rehearsal of 2026-12-26 the whole answer went to one player: the table heard nothing for three
        minutes, and its fight lines were played in front of the next reply's (#141)."""
        said = ("Miri, the blow went wide of your throat.\n\n> Attack: Troll on Otto\n> Test for Otto: Attack on Troll, Challenging\n"
                "> Heal: Miri, 1\n> Combat: next")
        with mock.patch.object(self.dm, "_fight_on", return_value=True):
            dms = self.run_turn("raw", [assistant(TXT(said)), RESULT], whisper="Miri")
        self.assertEqual([w["text"] for w in self.whispers()], ["Miri, the blow went wide of your throat."])
        self.assertEqual([e["text"] for e in dms], ["> Attack: Troll on Otto\n> Test for Otto: Attack on Troll, Challenging\n> Heal: Miri, 1\n> Combat: next"])
        self.assertEqual([o["k"] for o in dms[0]["orders"]], ["attack", "combat"])
        self.assertNotIn("throat", json.dumps(dms))
        self.assertIn("Miri's player alone read its words", " ".join(self.dm.do_facts))
        dms = self.run_turn("raw", [assistant(TXT("> Combat: next")), RESULT], whisper="Miri")     # no words: nothing to keep
        self.assertEqual((dms[-1]["text"], len(self.whispers()), len(self.dm.do_facts)), ("> Combat: next", 1, 1))

    def test_a_fate_point_spent_is_the_tables(self):
        said = "The blow lands, and Miri goes down in the mud.\n\n> Do: fate Miri, another day\n\nThe Troll turns away.\n\n> Combat: next"
        dms = self.run_turn("raw", [assistant(TXT(said)), RESULT], whisper="Miri")
        self.assertEqual(self.whispers(), [])
        self.assertIn("goes down in the mud", dms[0]["text"])
        self.assertEqual([o["k"] for o in dms[0]["orders"]], ["combat"])
        dms = self.run_turn("raw", [assistant(TXT("Miri never chose it, sorry.\n\n> Do: fate Miri, undo")), RESULT], whisper="Miri")
        self.assertEqual((len(dms), self.whispers()[0]["text"]), (1, "Miri never chose it, sorry."))      # (the first one alone)

    def test_a_players_own_test_stays_private(self):
        self.run_turn("raw", [assistant(TXT("You lean in.\n\n> Test for Miri: Perception, Average (+20)")), RESULT], whisper="Miri")
        self.assertIn("> Test for Miri: Perception", self.whispers()[0]["text"])
        self.assertEqual(self.run_turn("raw", [assistant(TXT("Quietly, then.\n\n> Test for Miri: Attack on Otto, Challenging")), RESULT],
                                       whisper="Miri"), [])                              # no fight on: nobody else has seen the knife
        self.assertIn("Attack on Otto", self.whispers()[1]["text"])
        self.assertEqual(self.dm.do_facts, [])

    def test_player_turn_unchanged(self):
        dms = self.run_turn("player", [assistant(TXT("Rain hammers the shutters. What do you do?")), RESULT])
        self.assertEqual([e["text"] for e in dms], ["Rain hammers the shutters. What do you do?"])
        self.assertEqual(self.whispers(), [])
        dms = self.run_turn("player", [assistant(TXT("A beat."), TOOL()), assistant(TXT("More.")), RESULT])
        self.assertEqual([e["text"] for e in dms][-2:], ["A beat.", "More."])    # the early beat still works


class Endpoint(Base):
    def setUp(self):
        super().setUp()
        self.saved_dms = dict(B.DMS)
        B.DMS.clear()
        B.DMS["campaign"] = self.dm
        self.srv = ThreadingHTTPServer(("127.0.0.1", 0), B.Handler)
        self.url = f"http://127.0.0.1:{self.srv.server_address[1]}"
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()

    def tearDown(self):
        self.srv.shutdown()
        self.srv.server_close()
        B.DMS.clear(); B.DMS.update(self.saved_dms)
        super().tearDown()

    def test_say_records_the_sender(self):
        body = {"text": "Can I pick his pocket unseen?", "kind": "whisper", "from": "Sable (Miri)", "pc": "Miri",
                "in_log": True, "user_id": "uSable", "mode": "campaign"}
        req = urllib.request.Request(self.url + "/say", data=json.dumps(body).encode(), method="POST",
                                     headers={"Content-Type": "application/json"})
        urllib.request.urlopen(req, timeout=5).read()
        with urllib.request.urlopen(self.url + "/state?since=0&mode=campaign", timeout=5) as r:
            st = json.loads(r.read())
        e = st["history"][-1]
        self.assertEqual((e["private"], e["by"], e["who"]), (True, "uSable", "Sable (Miri)"))

    def test_the_tables_window_reads_on_from_where_the_last_one_stopped(self):
        def get(more):
            with urllib.request.urlopen(f"{self.url}/state?mode=campaign{more}", timeout=5) as r:
                return json.loads(r.read())
        B.TABLE_READ.clear()
        self.addCleanup(B.TABLE_READ.clear)
        self.assertEqual(get("&table=combat")["history"], [])
        self.dm.add("dm", "Steel is drawn.\n\n> Combat: start")
        self.assertNotIn("left", get("&since=0"), "a panel's own look is no reading of the table's")
        got = get("&table=combat")
        self.assertEqual([len(got["history"]), got["left"], got["count"]], [1, got["count"] - 1, got["count"]])
        self.assertEqual(get("&table=combat")["history"], [])
        self.assertEqual(len(get(f"&table=combat&since={got['left']}")["history"]), 1)

    def test_the_table_hears_when_play_was_asked_to_stop(self):
        def at():
            with urllib.request.urlopen(self.url + "/state?since=0&mode=campaign", timeout=5) as r:
                return json.loads(r.read())["stopAt"]
        self.assertEqual(at(), 0)
        self.dm.say("DM, can we stop here for tonight?", "whisper", who="Sable (Miri)", pc="Miri")
        asked = at()
        self.assertGreater(asked, 0)
        self.dm._begin_turn("roll", None)                 # a roll that waited already: the DM has not read the whisper
        self.assertGreater(at(), self.dm.turn_began)
        time.sleep(0.01)
        self.dm._begin_turn("player", "Miri")             # now it has
        self.assertLess(at(), self.dm.turn_began)
        self.dm._begin_turn("player", None)
        self.dm._take_table("The fight waits.\n\n> Table: break")
        self.assertEqual(at(), self.dm.turn_began)        # (this reply's own lines began no earlier: they play)


if __name__ == "__main__":
    unittest.main()
