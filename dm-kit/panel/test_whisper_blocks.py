"""Whisper blocks cut out of a reply: each player gets their own, and only their own (bug hunt 12-28).

Through bridge.py's whisper cut and the roll desk's (it imports bridge.py but starts no DM)."""
import os
import sys
import tempfile
import threading
import time
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bridge as B  # noqa: E402
import roll_desk as RD  # noqa: E402
import watch as W  # noqa: E402

TWO = ("The stew arrives, thick and grey.\n\n"
       "[whisper Miri]\nThe pin on his cloak is the dead drop's sigil.\n\n"
       "[whisper Lambert]\nThe stew smells of warpstone: you have read of that smell.\n[/whisper]\n\n"
       "What do you do?")


class Cut(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.saved = {k: getattr(B, k) for k in ("HANDOUT_DIR", "SANDBOX_HANDOUT_DIR", "HAND_STATE", "add_whisper")}
        B.HANDOUT_DIR = os.path.join(self.tmp.name, "camp")
        B.SANDBOX_HANDOUT_DIR = os.path.join(self.tmp.name, "sand")
        for d in (B.HANDOUT_DIR, B.SANDBOX_HANDOUT_DIR):
            os.makedirs(d)
        B.HAND_STATE = {"tutorial": {"t": time.time(), "tokens": [], "score": {}, "users": [
            {"id": "u1", "name": "Sable", "pc": "Miri Starling", "active": True},
            {"id": "u2", "name": "Riki", "pc": "Lambert Georgroch", "active": True}]}}
        self.whispers = []
        B.add_whisper = lambda names, body, mode: self.whispers.append((names, body)) or {"clip": "c", "beats": []}
        d = B.DM.__new__(B.DM)
        d.mode, d.lock, d.turn_kind = "tutorial", threading.RLock(), "player"
        d.do_facts, d.turn_whispers = [], 0
        for k in ("note_whisper", "feed", "_render_beats", "add"):
            setattr(d, k, lambda *a, **kw: None)
        d._rule_zero = lambda body, what, whisper=None: body
        self.d = d

    def tearDown(self):
        for k, v in self.saved.items():
            setattr(B, k, v)
        self.tmp.cleanup()

    def test_two_closed_blocks(self):
        out = self.d._take_whispers("Rain.\n\n[whisper Miri]\nA pin.\n[/whisper]\n\n[whisper Lambert]\nA smell.\n[/whisper]\n\nWell?")
        self.assertEqual(out, "Rain.\n\nWell?")
        self.assertEqual(self.whispers, [(["Miri"], "A pin."), (["Lambert"], "A smell.")])

    def test_a_forgotten_close_never_hands_the_next_secret_to_the_wrong_player(self):
        # before: ONE whisper, to Miri, holding Lambert's secret and the words "[whisper Lambert]"; Lambert got nothing
        out = self.d._take_whispers(TWO)
        self.assertEqual(self.whispers, [(["Miri"], "The pin on his cloak is the dead drop's sigil."),
                                         (["Lambert"], "The stew smells of warpstone: you have read of that smell.")])
        self.assertEqual(out, "The stew arrives, thick and grey.\n\nWhat do you do?")

    def test_a_last_block_never_closed_still_runs_to_the_end(self):
        out = self.d._take_whispers("Rain.\n\n[whisper Miri]\nA pin.\n[/whisper]\n\n[whisper Lambert, Miri]\nA smell.\n\nWell?")
        self.assertEqual(out, "Rain.")                      # (what follows an open whisper is never shown: as before)
        self.assertEqual(self.whispers, [(["Miri"], "A pin."), (["Lambert", "Miri"], "A smell.\n\nWell?")])

    def test_the_early_beat_still_waits_on_it(self):
        self.assertTrue(W.open_whisper(TWO))

    def test_the_roll_desk_reads_them_the_same(self):
        self.assertEqual(RD.WHISPER.pattern, B.WHISPER_BLOCK.pattern)
        self.assertEqual([(m.group(1), m.group(2)) for m in RD.WHISPER.finditer(TWO)],
                         [("Miri", "The pin on his cloak is the dead drop's sigil."),
                          ("Lambert", "The stew smells of warpstone: you have read of that smell.")])


if __name__ == "__main__":
    unittest.main()
