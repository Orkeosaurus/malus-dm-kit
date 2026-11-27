"""Handouts Build 3 in the bridge (issue #28): pinned papers read by a player, "Read it to me" clips.
python -m unittest test_handouts_b3_bridge -v"""
import json
import os
import shutil
import tempfile
import unittest
from unittest import mock

import bridge
import handouts as HO


class B3Bridge(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.saved = {k: getattr(bridge, k) for k in ("SANDBOX_HANDOUT_DIR", "HANDOUT_DIR")}
        bridge.SANDBOX_HANDOUT_DIR = os.path.join(self.tmp, "sandbox")
        bridge.HANDOUT_DIR = os.path.join(self.tmp, "camp")
        os.makedirs(bridge.SANDBOX_HANDOUT_DIR)
        os.makedirs(bridge.HANDOUT_DIR)
        self.write("bill", {"title": "Notice on the inn board", "style": "bill", "headline": "Reward",
                            "text": 'Ten crowns for "the Runner".', "signed": "The Watch",
                            "pin": {"scene": "Old Toll Inn", "at": [10, 4], "label": "Notice board"}})
        self.write("letter", {"title": "A letter", "text": "Come at once.", "voice": "Otto Brenner"})
        self.write("odd", {"title": "Odd", "text": "x", "style": "scroll"})
        self.voice_dir = os.path.join(self.tmp, "narrator")
        os.makedirs(self.voice_dir)
        bridge.VOICE_RENDERS.clear()

    def tearDown(self):
        for k, v in self.saved.items():
            setattr(bridge, k, v)
        shutil.rmtree(self.tmp, ignore_errors=True)

    def write(self, hid, h, folder=None):
        with open(os.path.join(folder or bridge.SANDBOX_HANDOUT_DIR, hid + ".json"), "w", encoding="utf-8") as f:
            json.dump(h, f)

    def served(self, hid):
        return next(h for h in bridge.list_handouts("tutorial") if h["id"] == hid)

    def test_a_bad_style_is_an_error_the_module_shows(self):
        self.assertIn("style", self.served("sandbox-odd")["error"])

    def test_pinned_read_tells_the_dm_once(self):
        d = mock.MagicMock()
        d.do_facts = []
        with mock.patch.object(bridge, "dm_for", return_value=d):
            self.assertTrue(self.served("sandbox-bill")["pinned"])
            _, body = bridge.handout_read({"id": "sandbox-bill", "pc": "Miri Starling", "player": "Sable"})
            self.assertEqual(body["facts"], ['- Miri (Sable) read "Notice on the inn board" (pinned on "Old Toll Inn").'])
            bridge.handout_read({"id": "sandbox-bill", "pc": "Miri", "player": "Sable"})
        self.assertEqual(len(d.do_facts), 1)
        st = HO.load(bridge.SANDBOX_HANDOUT_DIR)
        self.assertTrue(st["papers"]["bill"]["readers"]["Miri"]["self"])

    def test_voice_text_is_the_writing_only(self):
        h = self.served("sandbox-bill")
        words = bridge.paper_voice_text(h)
        self.assertIn("Reward", words)
        self.assertIn("The Watch", words)
        self.assertNotIn('"', words)
        self.assertEqual(bridge.paper_voice_text({"text": "Come.", "voice": "Otto"}), '{Otto} "Come."')

    def test_read_it_to_me_renders_once_then_serves_the_clip(self):
        cfg = {"enabled": True, "foundry_data": self.tmp}
        with mock.patch.object(bridge.voice, "config", return_value=cfg), \
                mock.patch.object(bridge.voice, "foundry_dir", return_value=self.voice_dir), \
                mock.patch.object(bridge.voice, "TMP", self.tmp), \
                mock.patch.object(bridge.subprocess, "Popen") as pop:
            _, a = bridge.handout_voice({"id": "sandbox-letter"})
            self.assertTrue(a["pending"])
            _, b = bridge.handout_voice({"id": "sandbox-letter"})
            self.assertTrue(b["pending"])
            self.assertEqual(pop.call_count, 1)          # a second press makes no new clip
            clip = next(iter(bridge.VOICE_RENDERS))
            open(os.path.join(self.voice_dir, clip + ".mp3"), "wb").close()
            _, c = bridge.handout_voice({"id": "sandbox-letter"})
            self.assertEqual(c["src"], f"malus-narrator/{clip}.mp3")
            self.assertEqual(pop.call_count, 1)

    def test_voice_off_or_no_writing_says_so(self):
        with mock.patch.object(bridge.voice, "config", return_value={"enabled": False}):
            _, a = bridge.handout_voice({"id": "sandbox-letter"})
        self.assertFalse(a["ok"])
        self.assertIn("off", a["why"])
        _, b = bridge.handout_voice({"id": "sandbox-nothing"})
        self.assertFalse(b["ok"])



class B3Ledger(B3Bridge):  # (runs B3Bridge's checks again too; cheap)
    def test_a_ledger_of_rows_is_read_out(self):
        self.write("rows", {"title": "Book", "style": "ledger", "rows": [["cloth", "4 GC"]]})
        cfg = {"enabled": True}
        with mock.patch.object(bridge.voice, "config", return_value=cfg), \
                mock.patch.object(bridge.voice, "foundry_dir", return_value=self.voice_dir), \
                mock.patch.object(bridge.voice, "TMP", self.tmp), mock.patch.object(bridge.subprocess, "Popen"):
            _, a = bridge.handout_voice({"id": "sandbox-rows"})
        self.assertTrue(a["ok"], a)


if __name__ == "__main__":
    unittest.main()
