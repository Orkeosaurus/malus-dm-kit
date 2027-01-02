"""The bridge's side of issue #25 Build 1 (the DM speaks in Foundry's chat, each listener plays the voice):
a DM reply is published at once on GET /events, carries the beats its voice reads ("voiced"), and the bridge
plays nothing itself: each login plays the clips from its own queue (malus-narrator/chat-story.js).
python -m unittest test_chat_story"""
import json
import os
import tempfile
import threading
import time
import unittest
import urllib.request
from http.server import ThreadingHTTPServer

import bridge as B
import watch as W


class Base(unittest.TestCase):
    def setUp(self):
        own = tempfile.TemporaryDirectory()          # never the bridge's own state files: on the PC this folder is the live kit
        self.addCleanup(own.cleanup)
        self._state, B.STATE_FILES = B.STATE_FILES, {m: os.path.join(own.name, f"state-{m}.json") for m in B.STATE_FILES}
        self.cfg = dict(W.DEFAULTS)
        self._cfg, B.cfg = B.cfg, (lambda: self.cfg)
        self._worker, B.DM._worker = B.DM._worker, (lambda dm: None)   # no turn is ever sent to Claude
        self.dm = B.DM("tutorial")
        self.dm._render_beats = lambda clip, beats: None
        self.dm.feed = lambda *a, **k: None
        self.voice_calls = []
        self._voice = {n: getattr(B.voice, n) for n in ("replay", "launch", "stop_speaking", "config")}
        B.voice.replay = lambda *a, **k: self.voice_calls.append(("replay", a))
        B.voice.launch = lambda *a, **k: self.voice_calls.append(("launch", a))
        B.voice.config = lambda: {"enabled": True, "foundry_data": "/nowhere", "output": "foundry"}

    def tearDown(self):
        B.cfg, B.STATE_FILES = self._cfg, self._state
        B.DM._worker = self._worker
        for n, f in self._voice.items():
            setattr(B.voice, n, f)


class TheVoice(unittest.TestCase):
    def test_a_clip_the_voice_service_leaves_out_is_asked_again(self):
        import asyncio
        said, asked = [], []
        log, B.voice.log = B.voice.log, said.append
        self.addCleanup(setattr, B.voice, "log", log)

        def service(fails):
            async def make():
                asked.append(1)
                if len(asked) <= fails:
                    raise RuntimeError("No audio was received")
                return b"mp3"
            return make
        self.assertEqual(asyncio.run(B.voice.patiently(service(2), waits=(0, 0))), b"mp3")
        self.assertEqual((len(asked), len(said)), (3, 2))
        asked.clear()
        with self.assertRaises(RuntimeError):               # three times nothing: render_beats goes on without it
            asyncio.run(B.voice.patiently(service(9), waits=(0, 0)))
        self.assertEqual(len(asked), 3)


class Delivery(Base):
    def test_a_reply_is_published_at_once_and_the_bridge_plays_nothing(self):
        seen = B.HUB.last()
        self.dm._deliver('The gate creaks.\n\n{Otto/m} "Papers."\n> Test for Gundrik: Charm, Challenging\n\n| a | table |')
        new = B.HUB.wait(seen, timeout=1)
        self.assertEqual([(k, d) for _, k, d in new], [("reply", {"mode": "tutorial", "count": 1})])
        self.assertEqual(self.voice_calls, [])
        e = self.dm.state["history"][-1]
        self.assertEqual(e["voiced"], [0, 1])           # the table line has no words to say
        self.assertEqual([b["para"] for b in e["beats"]], [0, 1])

    def test_two_messages_in_one_second_get_their_own_clips(self):
        orig = B.time.strftime
        B.time.strftime = lambda fmt, *a: "dm-20261126-101500"
        try:
            self.dm._deliver("One.")
            self.dm._deliver("Two.")
            other = B.DM("campaign")
            other._render_beats = lambda clip, beats: None
            other.feed = lambda *a, **k: None
            other._deliver("Three.")
        finally:
            B.time.strftime = orig
        clips = [e["clip"] for e in self.dm.state["history"]] + [other.state["history"][-1]["clip"]]
        self.assertEqual(len(set(clips)), 3, clips)

    def test_with_the_voice_off_no_beat_has_a_clip(self):
        B.voice.config = lambda: {"enabled": False}
        self.dm._deliver("The gate creaks.")
        self.assertEqual(self.dm.state["history"][-1]["voiced"], [])

    def test_other_entries_are_not_news_for_the_chat(self):
        seen = B.HUB.last()
        self.dm.add("player", "I knock.")
        self.dm.add("note", "The DM sent Miri a private note.", secret=True)
        self.assertEqual(B.HUB.wait(seen, timeout=0.05), [])


class Events(Base):
    def setUp(self):
        super().setUp()
        self.saved_dms = dict(B.DMS)
        B.DMS.clear()
        B.DMS["tutorial"] = self.dm
        self.srv = ThreadingHTTPServer(("127.0.0.1", 0), B.Handler)
        self.url = f"http://127.0.0.1:{self.srv.server_address[1]}"
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()

    def tearDown(self):
        self.srv.shutdown()
        self.srv.server_close()
        B.DMS.clear(); B.DMS.update(self.saved_dms)
        super().tearDown()

    def test_get_events_streams_a_reply_within_a_moment(self):
        r = urllib.request.urlopen(self.url + "/events", timeout=5)
        self.assertEqual(r.headers.get("Content-Type"), "text/event-stream")
        self.assertIsNone(r.headers.get("Access-Control-Allow-Origin"))      # a script; the game's pages: test_origins.py
        self.assertTrue(r.readline().startswith(b"retry: "))
        r.readline()
        began = time.time()
        threading.Timer(0.2, lambda: self.dm._deliver("The bell tolls.")).start()
        lines = [r.readline() for _ in range(3)]
        self.assertLess(time.time() - began, 2)
        self.assertTrue(lines[0].startswith(b"id: "))
        self.assertEqual(lines[1], b"event: reply\n")
        self.assertEqual(json.loads(lines[2][len(b"data: "):]), {"mode": "tutorial", "count": 1})
        r.close()

    def test_the_old_voice_routes_are_gone(self):
        for path in ("/play-beat", "/replay"):
            req = urllib.request.Request(self.url + path, data=b"{\"mode\": \"tutorial\"}", method="POST", headers={"Content-Type": "application/json"})
            with self.assertRaises(urllib.error.HTTPError) as cm:
                urllib.request.urlopen(req, timeout=5)
            self.assertEqual(cm.exception.code, 404, path)


if __name__ == "__main__":
    unittest.main()
