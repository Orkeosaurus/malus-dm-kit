"""Tests for the session opening, a spoken "Previously..." (issue #27, brief project-files/briefs/session-opening.md):
opening.py and its place in bridge.py (the ready check's close, /state, the DM's prompt, the hold on its reply,
POST /opening). Run in the panel folder:  python -m unittest test_opening -v
Imports bridge.py and fakes the Claude Code process; no voice is rendered or played."""
import json
import os
import queue
import struct
import tempfile
import threading
import time
import unittest
from unittest import mock

import bridge as B
import opening as OP
import refresh as RF

TEXT = ("Previously. The party reached the mill at dusk and found it burned to the beams. A boy hiding in the reeds "
        "told them riders came by night and took the miller away north. They followed the cart ruts to the ford, "
        "where the tracks went into the water and did not come out. Night fell with the river high, and somewhere "
        "upstream a bell was ringing.")


def recap(folder, date, previously=TEXT, title="Session 3: Ashes at the mill", name=None, mtime=None, **extra):
    os.makedirs(folder, exist_ok=True)
    path = os.path.join(folder, name or f"recap-{date}.json")
    h = {"title": title, "for": ["all"], "folder": "Recaps", "show": False, "style": "chronicle",
         "text": "The road to the mill was empty...", **extra}
    if previously is not None:
        h["previously"] = previously
    with open(path, "w", encoding="utf-8") as f:
        json.dump(h, f)
    if mtime is not None:
        os.utime(path, (mtime, mtime))
    return path


def frames(n, ver=2, kbps=48, rate_index=1):
    """n Layer III frames: MPEG-2 24 kHz 48 kbps mono (edge-tts) by default; ver 3 is MPEG-1."""
    table = OP._BITRATES[1 if ver == 3 else 2]
    rate = OP._RATES[ver][rate_index]
    head = bytes([0xFF, 0xE0 | (ver << 3) | (1 << 1) | 1, (table.index(kbps) << 4) | (rate_index << 2), 0xC4])
    size = (144000 if ver == 3 else 72000) * kbps // rate
    return (head + b"\0" * (size - 4)) * n


SESSION_ZERO_OWED = "## Table agreement\n_Not set yet._\n- Tone:\n"


class Text(unittest.TestCase):
    def test_clean_keeps_one_voice(self):
        got = OP.clean("Previously. **The** party [whisper Miri]a secret[/whisper] met {Otto/m} \"Hello\" Otto.\n"
                       "> Perception: 34 against 45\nThe end.")
        self.assertEqual(got, "Previously. The party met \"Hello\" Otto. The end.")

    def test_words_and_seconds(self):
        self.assertEqual(OP.words("Previously. The party's road - long and wet."), 7)
        self.assertAlmostEqual(OP.seconds_for(" ".join(["word"] * 75)), 30.0)


class Pick(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = os.path.join(self.tmp.name, "handouts")
        self.logs = []

    def tearDown(self):
        self.tmp.cleanup()

    def pick(self, played=None, **k):
        return OP.pick(self.dir, played, OP.DEFAULTS["max_words"], log=self.logs.append, **k)

    def test_the_newest_by_the_date_in_its_name(self):
        recap(self.dir, "2026-12-01", title="Session 4: The ford", mtime=1000)
        recap(self.dir, "2026-11-24", title="Session 3: Ashes", mtime=5000)
        recap(self.dir, "2026-12-01", name="recap-2026-12-01-opening-test.json", title="Session 9: Test", mtime=2000)
        with open(os.path.join(self.dir, "miri-wanted-poster.json"), "w") as f:
            f.write("{}")
        got = self.pick()
        self.assertEqual(got["id"], "recap-2026-12-01-opening-test", "the same date: the one written last")
        self.assertEqual(got["text"], TEXT)
        self.assertEqual(got["folder"], "Recaps")

    def test_unusable_recaps_are_skipped_and_logged(self):
        recap(self.dir, "2026-11-20")                                       # the usable one, oldest
        recap(self.dir, "2026-11-21", previously=None)
        recap(self.dir, "2026-11-22", previously="Previously. Too short to be an opening.")
        recap(self.dir, "2026-11-23", previously=" ".join(["word"] * 130))
        recap(self.dir, "2026-11-24", previously=["not", "a", "string"])
        with open(os.path.join(self.dir, "recap-2026-11-25.json"), "w") as f:
            f.write("{not json")
        self.assertEqual(self.pick()["id"], "recap-2026-11-20")
        said = " | ".join(self.logs)
        for why in ("recap-2026-11-25: does not parse", "recap-2026-11-24: no \"previously\"", "130 words, more than 120",
                    "recap-2026-11-22: \"previously\" has 7 words, fewer than 20", "recap-2026-11-21: no \"previously\""):
            self.assertIn(why, said)

    def test_the_one_already_played_is_not_played_again(self):
        recap(self.dir, "2026-11-20")
        recap(self.dir, "2026-11-27")
        self.assertIsNone(self.pick(played="recap-2026-11-27"))
        self.assertEqual(self.pick(played="recap-2026-11-20")["id"], "recap-2026-11-27", "a newer one plays")

    def test_by_id_played_or_not(self):
        recap(self.dir, "2026-11-20")
        recap(self.dir, "2026-11-27")
        self.assertEqual(self.pick(played="recap-2026-11-20", rid="recap-2026-11-20")["id"], "recap-2026-11-20")
        self.assertIsNone(self.pick(rid="recap-1999-01-01"))

    def test_no_folder_or_no_recap(self):
        self.assertIsNone(self.pick())
        os.makedirs(self.dir)
        self.assertIsNone(self.pick())

    def test_the_card(self):
        self.assertEqual(OP.card("Session 3: Ashes at the mill"), {"title": "Session 4", "text": "Previously: Ashes at the mill"})
        self.assertEqual(OP.card("session 12 - The ford"), {"title": "Session 13", "text": "Previously: The ford"})
        self.assertEqual(OP.card("The night of the fire"), {"title": "Previously", "text": "The night of the fire"})

    def test_the_block_and_the_journal_line(self):
        self.assertEqual(OP.dm_block("Previously. X."), "[The opening has just played to the table: a title card, then "
                         "the narrator reading this, word for word: \"Previously. X.\" The table has heard it. Do not recap again.]")
        self.assertEqual(OP.journal_line("Session 3: Ashes"), "> The full account is in the Journal under Recaps: \"Session 3: Ashes\".")


class Config(unittest.TestCase):
    def test_defaults_bad_values_and_off(self):
        with tempfile.TemporaryDirectory() as t:
            p = os.path.join(t, "opening-config.json")
            self.assertEqual(OP.load_config(p), OP.DEFAULTS)
            with open(p, "w") as f:
                json.dump({"on": "yes", "card_seconds": "x", "max_words": 5, "hold_seconds": -3, "other": 1}, f)
            c = OP.load_config(p)
            self.assertEqual(c, {"on": False, "card_seconds": 5, "max_words": OP.MIN_WORDS, "hold_seconds": 0})
            self.assertEqual(OP.load_config(os.path.join(os.path.dirname(B.__file__), "opening-config.json")), OP.DEFAULTS,
                             "the shipped settings are the brief's")


class Clip(unittest.TestCase):
    def test_mp3_length_frame_by_frame(self):
        with tempfile.TemporaryDirectory() as t:
            p = os.path.join(t, "c.mp3")
            tag = b"ID3\x04\x00\x00\x00\x00\x00\x0a" + b"\0" * 10
            with open(p, "wb") as f:
                f.write(tag + frames(1250) + tag + frames(383, ver=3, kbps=128, rate_index=0))   # 30 s + 10 s joined
            self.assertAlmostEqual(OP.mp3_seconds(p), 30 + 383 * 1152 / 44100, places=1)
            with open(p, "wb") as f:
                f.write(b"not an mp3 at all" * 50)
            self.assertIsNone(OP.mp3_seconds(p))
            self.assertIsNone(OP.mp3_seconds(os.path.join(t, "gone.mp3")))


class RunTimes(unittest.TestCase):
    REC = {"id": "recap-2026-11-20", "title": "Session 3: Ashes", "text": TEXT, "folder": "Recaps"}

    def test_card_then_words_then_over_and_the_hold(self):
        r = OP.Run(self.REC, 100.0, OP.DEFAULTS)
        self.assertEqual(r.view()["card"], {"title": "Session 4", "text": "Previously: Ashes", "seconds": 5})
        self.assertTrue(r.view()["theme"])
        self.assertFalse(r.due_to_speak(104.9))
        self.assertTrue(r.holding(104.9), "the reply waits through the card")
        self.assertTrue(r.due_to_speak(105))
        r.speak(105)
        self.assertFalse(r.due_to_speak(106))
        self.assertTrue(r.entry_text().endswith("\n\n> The full account is in the Journal under Recaps: \"Session 3: Ashes\"."))
        r.clip_started(107, 33.0)
        self.assertFalse(r.over(141.4))
        self.assertTrue(r.over(141.5), "33 s of clip, and a second and a half for Foundry to pick it up")
        self.assertFalse(r.holding(141.5))

    def test_the_hold_gives_up_after_hold_seconds(self):
        r = OP.Run(self.REC, 100.0, dict(OP.DEFAULTS, hold_seconds=20))
        r.speak(105)
        r.clip_started(107, 60.0)
        self.assertTrue(r.holding(119.9))
        self.assertFalse(r.holding(120), "the reply goes out after hold_seconds even while the clip plays")

    def test_no_clip_the_words_time(self):
        r = OP.Run(self.REC, 0.0, OP.DEFAULTS)
        r.speak(5)
        self.assertAlmostEqual(r.ends, 5 + OP.words(TEXT) / 2.5 + OP.CLIP_SLACK)

    def test_the_journal_folder(self):
        self.assertIn('under Recaps: "Session 3', OP.Run(self.REC, 0.0, OP.DEFAULTS).entry_text())
        self.assertIn("under Sandbox recaps:", OP.Run(self.REC, 0.0, OP.DEFAULTS, folder="Sandbox recaps").entry_text())


# ---------- in the bridge ----------
class FakeClaude:
    """A Claude Code process: every prompt is kept, and answered at once with the test's reply."""
    def __init__(self, test, pid):
        self.test, self.pid, self.sid = test, pid, f"sess-{pid}"
        self.q, self.alive, self.prompts = queue.Queue(), True, []
        self.stdin = self
        self.stdout = iter(self.q.get, None)

    def write(self, line):
        prompt = json.loads(line)["message"]["content"]
        self.prompts.append(prompt)
        text = self.test.replies.pop(0) if self.test.replies else "Rain on the mill pond. Miri, what do you do?"
        for ev in ({"type": "assistant", "session_id": self.sid, "message": {"content": [{"type": "text", "text": text}]}},
                   {"type": "result", "session_id": self.sid, "result": text, "is_error": False}):
            self.q.put(json.dumps(ev) + "\n")

    def flush(self):
        pass

    def poll(self):
        return None if self.alive else 0

    def wait(self):
        return 0

    def end(self):
        if self.alive:
            self.alive = False
            self.q.put(None)


_TMP = tempfile.TemporaryDirectory()
_SAVED = {}
PATHS = ("LOG", "LOGDIR", "USAGE_LOG", "REFRESH_CONFIG", "WATCH_CONFIG", "LOCAL_CONFIG", "ALERT_LOG", "PROMPT_LOG",
         "SCREEN_LOG", "WHISPER_FILE", "HANDOVER_DIR", "SANDBOX_DIR", "SANDBOX_START", "SANDBOX_LOG", "FINDINGS_DIR",
         "SANDBOX_NPC_DIR", "SANDBOX_HANDOUT_DIR", "HANDOUT_DIR", "OPENING_CONFIG", "CAMPAIGN_LOG")


def setUpModule():
    for name in PATHS + ("STATE_FILES", "NPCS", "NPCS_SANDBOX", "SCRIBE", "ENGINE"):
        _SAVED[name] = getattr(B, name)
    for name in PATHS:
        setattr(B, name, os.path.join(_TMP.name, name.lower()))
    B.STATE_FILES = {"campaign": os.path.join(_TMP.name, "state.json"), "tutorial": os.path.join(_TMP.name, "state-t.json")}
    B.SCRIBE = B.ENGINE = B.NPCS = B.NPCS_SANDBOX = None
    _SAVED["Popen"], _SAVED["run"] = B.subprocess.Popen, B.subprocess.run


def tearDownModule():
    for name, value in _SAVED.items():
        if name in ("Popen", "run"):
            setattr(B.subprocess, name, value)
        else:
            setattr(B, name, value)
    _TMP.cleanup()


class Bridge(unittest.TestCase):
    MODE = "campaign"

    def setUp(self):
        os.makedirs(B.LOGDIR, exist_ok=True)
        # each test's own state files: a DM left from an earlier test (its threads still running) writes only its own
        own = tempfile.mkdtemp(dir=_TMP.name)
        B.STATE_FILES = {"campaign": os.path.join(own, "state.json"), "tutorial": os.path.join(own, "state-t.json")}
        if os.path.exists(B.OPENING_CONFIG):
            os.remove(B.OPENING_CONFIG)
        for d in (B.HANDOUT_DIR, B.SANDBOX_HANDOUT_DIR):
            for p in (os.listdir(d) if os.path.isdir(d) else []):
                os.remove(os.path.join(d, p))
        self.procs, self.replies, self.played, self.made = [], [], [], []

        def popen(cmd, **kw):
            kw.get("stderr") and kw["stderr"].close()
            p = FakeClaude(self, 9000 + len(self.procs))
            self.procs.append(p)
            return p
        B.subprocess.Popen, B.subprocess.run = popen, lambda cmd, **kw: None
        B.TABLE.update(seen=time.time(), paused=False, scene="Yard", mode=None, combat=False)
        B.TABLEWATCH = RF.TableWatch()
        B.DMS.clear()
        self.d = self.make(self.MODE)

    def tearDown(self):
        # every prompt this test's DMs still hold goes out now: a late one would start a Claude through the next
        # test's Popen and land in its prompts
        for d in self.made:
            d.opening = None                      # no reply left waiting on an opening
        for d in self.made:
            for _ in range(3):                    # idle three looks in a row: inbox.get() comes before busy is set
                self.until(lambda: not d.busy and d.inbox.empty())
                time.sleep(0.02)
        # ... and a DM that is still at something after that wait (a busy PC: #224, three runs in seven failed there with
        # another test's "[The opening" in a prompt) is cut off from Claude for good: whatever turn it starts from here
        # on sends nothing, so it can never reach the next test's Popen
        for d in self.made:
            d._turn = lambda *a, **k: None
            d._start = lambda *a, **k: None
        for p in self.procs:
            p.end()
        B.DMS.clear()

    def make(self, mode, history=None, **state):
        if history is not None or state:
            with open(B.STATE_FILES[mode], "w", encoding="utf-8") as f:
                json.dump({"session_id": "old-sess", "last_used": time.time() - 60, "history": history or [], **state}, f)
        d = B.DM(mode)
        d._render_beats = lambda clip, beats: None
        d.play_beat = lambda i, b: None
        d.play_whole = lambda i: None
        d._opening_render = lambda run: self.played.append(("render", run.clip, run.text))
        d._opening_voice = lambda run: self.played.append(("voice", run.clip))
        B.DMS[mode] = d
        self.made.append(d)
        return d

    def prompts(self, n=1, d=None, wait=5):
        d = d or self.d
        end = time.time() + wait
        sent = []
        while time.time() < end:
            sent = [p for proc in self.procs for p in proc.prompts]
            if len(sent) >= n:
                return sent
            time.sleep(0.01)
        self.fail(f"the DM was sent {len(sent)} prompt(s), not {n}")

    def until(self, fn, wait=5):
        end = time.time() + wait
        while time.time() < end:
            if fn():
                return True
            time.sleep(0.01)
        return False

    def ready(self, reason="the session starts", d=None, how="anyway", test=False):
        d = d or self.d
        d.ready_op({"op": "start", "reason": reason, "by": "Gamemaster", **({"test": True} if test else {})})
        if how == "anyway":
            d.ready_op({"op": "anyway", "by": "Gamemaster"})
        else:
            rid = d.ready.cur["id"]
            d.ready_op({"op": "expect", "id": rid, "people": [{"id": "uSable", "name": "Sable"}]})
            d.ready_op({"op": "answer", "id": rid, "user_id": "uSable", "user": "Sable", "answer": "ready"})

    def history(self, d=None):
        d = d or self.d
        with d.lock:
            return list(d.state["history"])

    def play_out(self, d=None):
        """The card's seconds pass and the words go out, then the clip ends."""
        d = d or self.d
        run = d.opening
        d.tick(run.started + run.card_seconds + 0.01, B.cfg())
        d.tick(run.ends + 0.01, B.cfg())

    def test_the_session_start_check_plays_it_and_the_dm_is_told(self):
        recap(B.HANDOUT_DIR, "2026-11-20")
        self.ready(how="done")
        run = self.d.opening
        self.assertIsNotNone(run)
        st = self.d.snapshot()
        self.assertEqual(st["mode"], "campaign")
        self.assertEqual(st["opening"]["card"], {"title": "Session 4", "text": "Previously: Ashes at the mill", "seconds": 5})
        self.assertEqual(self.played[0], ("render", run.clip, TEXT), "the clip renders while the card is up")
        p = self.prompts(1)[0]
        self.assertIn("[Ready check: everyone is ready (Sable).", p)
        self.assertIn(OP.dm_block(TEXT), p)
        with open(B.LOG, encoding="utf-8") as f:
            self.assertIn(f"opening (campaign) {run.id}: the DM's prompt carries {OP.dm_block(TEXT)}", f.read(), "bridge.log shows the block")
        self.assertEqual(self.d.state["opening_played"], "recap-2026-11-20")
        self.assertFalse(any(e["role"] in ("dm", "opening") for e in self.history()), "the card first: no words yet, no reply")

    # session zero before the first scene (session_zero.py, #140)
    def owe(self, log_text=SESSION_ZERO_OWED, users=({"id": "uK", "name": "Kim", "pc": "Ysolde", "active": True},)):
        with open(B.CAMPAIGN_LOG, "w", encoding="utf-8") as f:
            f.write(log_text)
        self.addCleanup(os.remove, B.CAMPAIGN_LOG)
        B.HAND_STATE["campaign"] = {"t": time.time(), "users": list(users)}
        self.addCleanup(B.HAND_STATE.pop, "campaign", None)

    def test_session_zero_owed_rides_on_the_dms_prompt(self):
        self.owe()
        self.d.say("[As Ysolde, played by Kim] hello", "player")
        self.assertIn("[Session zero is not finished:", self.prompts(1)[0])

    def test_session_zero_is_not_brought_up_with_no_player_in(self):
        self.owe(users=[{"id": "uG", "name": "Gamemaster", "pc": "Brakka", "gm": True, "active": True},
                        {"id": "uK", "name": "Kim", "pc": "Ysolde", "active": False}])
        self.d.say("[As Brakka] help me prepare", "player")
        self.assertNotIn("Session zero", self.prompts(1)[0])

    def test_session_zero_never_in_the_sandbox(self):
        self.owe()
        d = self.make("tutorial")
        B.HAND_STATE["tutorial"] = B.HAND_STATE["campaign"]
        self.addCleanup(B.HAND_STATE.pop, "tutorial", None)
        self.assertEqual(d.session_zero(), "")

    def test_the_dms_check_waits_for_session_zero(self):
        self.owe()
        text = self.d._take_table("Ready?\n\n> Table: ready check: the session starts")
        self.assertEqual(text, "Ready?")
        self.assertFalse(self.d.ready.is_open(), "no popup at the table")
        p = self.prompts(1)[0]
        self.assertIn("[Ready check not opened: session zero comes first", p)
        self.assertIn("[Session zero is not finished:", p)
        self.d._take_table("> Table: ready check: back from the break")
        self.assertTrue(self.d.ready.is_open(), "a break's check is no scene")

    def test_the_dms_check_opens_once_it_is_written(self):
        self.owe(SESSION_ZERO_OWED.replace("_Not set yet._\n", "").replace("Tone:", "Tone: grim"))
        self.d._take_table("> Table: ready check: the session starts")
        self.assertTrue(self.d.ready.is_open())

    def test_the_gamemasters_check_leads_to_session_zero(self):
        self.owe()
        recap(B.HANDOUT_DIR, "2026-11-20")
        self.ready(how="done")
        self.assertIsNone(self.d.opening, "no opening before session zero")
        p = self.prompts(1)[0]
        self.assertIn("everyone is ready", p)
        self.assertIn("[Session zero comes before the session's opening", p)

    def test_the_words_then_the_reply_after_the_clip(self):
        recap(B.HANDOUT_DIR, "2026-11-20")
        self.ready()
        self.prompts(1)
        time.sleep(0.3)
        self.assertFalse(any(e["role"] == "dm" for e in self.history()), "the reply waits for the opening")
        run = self.d.opening
        self.d.tick(run.started + 5.01, B.cfg())
        h = self.history()
        self.assertEqual(h[-1]["role"], "opening")
        self.assertTrue(h[-1]["opening"])
        self.assertEqual(h[-1]["text"], TEXT + "\n\n> The full account is in the Journal under Recaps: \"Session 3: Ashes at the mill\".")
        self.assertNotIn("beats", h[-1], "one clip, never paged through the dialogue box")
        self.assertEqual(self.played[-1], ("voice", run.clip))
        time.sleep(0.3)
        self.assertFalse(any(e["role"] == "dm" for e in self.history()), "still waiting while the clip plays")
        self.d.tick(run.ends + 0.01, B.cfg())
        self.assertIsNone(self.d.snapshot()["opening"], "gone from /state: the theme's sign to fade")
        self.assertTrue(self.until(lambda: any(e["role"] == "dm" for e in self.history())), "the reply went out")
        roles = [e["role"] for e in self.history()]
        self.assertLess(roles.index("opening"), roles.index("dm"))

    def test_the_hold_gives_up_after_hold_seconds(self):
        with open(B.OPENING_CONFIG, "w") as f:
            json.dump({"hold_seconds": 0.4, "card_seconds": 0}, f)
        recap(B.HANDOUT_DIR, "2026-11-20")
        t0 = time.time()
        self.ready()
        self.assertTrue(self.until(lambda: any(e["role"] == "dm" for e in self.history())), "the reply went out")
        self.assertGreaterEqual(time.time() - t0, 0.35)
        self.assertIsNotNone(self.d.opening, "the opening itself plays on")

    def test_the_opening_is_never_a_dm_reply(self):
        recap(B.HANDOUT_DIR, "2026-11-20")
        self.ready()
        self.prompts(1)
        run = self.d.opening
        self.d.tick(run.started + 5.01, B.cfg())
        self.assertEqual(self.d.scene_due, B.SC.NEW_SESSION, "the scene mark stands: the DM's first story reply sets it")
        self.assertIsNone(B.last_reply_seconds(), "not the DM's last reply")
        self.assertFalse(self.d.live(), "the DM has not spoken yet")
        self.assertEqual(RF.exchanges(self.history(), 10), [], "no exchange for a refresh to carry")
        self.d.tick(run.ends + 0.01, B.cfg())

    def test_a_break_or_a_test_check_plays_nothing_and_the_prompt_is_todays(self):
        recap(B.HANDOUT_DIR, "2026-11-20")
        self.ready(reason="back from the break")
        p = self.prompts(1)[0]
        self.assertIsNone(self.d.opening)
        self.assertNotIn("[The opening", p)
        self.assertNotIn("opening_played", self.d.state)
        self.d.ready.last_start = None
        self.ready(test=True)
        time.sleep(0.2)
        self.assertIsNone(self.d.opening)
        self.assertEqual(len(self.prompts(1)), 1, "a test check never reaches the DM")

    def test_nothing_to_play_leaves_the_prompt_unchanged(self):
        self.ready()                                          # the first session: no recap yet
        p = self.prompts(1)[0]
        self.assertIsNone(self.d.opening)
        self.assertNotIn("[The opening", p)
        self.assertIsNone(self.d.snapshot()["opening"])

    def test_switched_off(self):
        with open(B.OPENING_CONFIG, "w") as f:
            json.dump({"on": False}, f)
        recap(B.HANDOUT_DIR, "2026-11-20")
        self.ready()
        self.assertNotIn("[The opening", self.prompts(1)[0])
        self.assertIsNone(self.d.opening)

    def test_once_a_night_and_across_nights(self):
        recap(B.HANDOUT_DIR, "2026-11-20")
        self.ready()
        self.prompts(1)
        self.play_out()
        self.assertTrue(self.until(lambda: not self.d.busy and self.d.inbox.empty()))
        self.d.ready.last_start = None
        self.ready()
        self.assertNotIn("[The opening", self.prompts(2)[-1], "a second session-start check plays nothing")
        self.assertIsNone(self.d.opening)
        # a new night: the conversation is archived, the recap that played is remembered
        d = self.make("campaign", history=[{"role": "dm", "text": "x", "t": 1}], opening_played="recap-2026-11-20")
        d.state["last_used"] = time.time() - (B.RESUME_HOURS + 1) * 3600
        d.fresh_if_stale()
        self.assertEqual(d.state.get("opening_played"), "recap-2026-11-20")
        with mock.patch.object(B.voice, "stop_speaking", lambda: None, create=True):   # another test file's stub voice
            d.new_session()
        self.assertEqual(d.state.get("opening_played"), "recap-2026-11-20")

    def test_post_opening_plays_it_again_and_tells_the_dm(self):
        recap(B.HANDOUT_DIR, "2026-11-20", title="Session 2: Old")
        recap(B.HANDOUT_DIR, "2026-11-27")
        self.d.state["opening_played"] = "recap-2026-11-27"
        got = self.d.opening_op({})
        self.assertTrue(got["ok"], got)
        self.assertEqual(got["opening"]["recap"], "recap-2026-11-27")
        self.assertEqual(self.d.opening_op({})["error"], "an opening is playing now")
        self.play_out()
        got = self.d.opening_op({"id": "recap-2026-11-20", "tell": False})
        self.assertEqual(got["opening"]["card"]["title"], "Session 3")
        self.assertEqual(self.d.prefix, [OP.dm_block(TEXT)], "the first told the DM's next prompt, the second did not")
        self.play_out()
        self.assertFalse(self.d.opening_op({"id": "recap-1999-01-01"})["ok"])
        self.assertNotIn("tracks", got["opening"], "the music library's theme")
        got = self.d.opening_op({"tracks": ["https://youtu.be/AAAAAAAAAAA", " ", 7], "tell": False})
        self.assertEqual(got["opening"]["tracks"], ["https://youtu.be/AAAAAAAAAAA", "7"], "the PC test's own track for the theme")
        self.assertEqual(self.d.snapshot(0)["opening"]["tracks"], got["opening"]["tracks"])

    def test_the_sandbox_reads_only_its_own_folder(self):
        recap(B.HANDOUT_DIR, "2026-11-27")
        sand = self.make("tutorial")
        self.ready(d=sand)
        self.assertIsNone(sand.opening, "the campaign's recap never plays in the sandbox")
        recap(B.SANDBOX_HANDOUT_DIR, "2026-11-21", title="Session 1: The inn")
        sand.ready.last_start = None
        self.ready(d=sand)
        self.assertEqual(sand.opening.recap["id"], "recap-2026-11-21")
        self.assertIsNone(self.d.opening)
        self.assertNotIn("opening_played", self.d.state, "the campaign state is untouched")
        sand.tick(sand.opening.started + 5.01, B.cfg())
        self.assertIn("under Sandbox recaps:", sand.state["history"][-1]["text"])

    def test_the_sandbox_reset_forgets_which_recap_played(self):
        os.makedirs(B.SANDBOX_START, exist_ok=True)
        with open(os.path.join(B.SANDBOX_START, "sandbox-log.md"), "w", encoding="utf-8") as f:
            f.write("# Sandbox log\n")
        sand = self.make("tutorial", history=[], opening_played="recap-2026-11-21-opening-test")
        self.d.state["opening_played"] = "recap-2026-11-20"
        self.assertIn("the opening: no recap has played", B.sandbox_reset()["done"])
        self.assertNotIn("opening_played", sand.state, "a PC test run twice the same day plays it again")
        with open(B.STATE_FILES["tutorial"], encoding="utf-8") as f:
            self.assertNotIn("opening_played", json.load(f))
        self.assertEqual(self.d.state["opening_played"], "recap-2026-11-20", "the campaign's stays")
        self.assertNotIn("the opening: no recap has played", B.sandbox_reset()["done"])

    def test_the_clip_goes_out_once_rendered_and_a_late_one_says_so(self):
        recap(B.HANDOUT_DIR, "2026-11-20")
        self.ready()
        run, sent = self.d.opening, []
        clips = tempfile.mkdtemp(dir=_TMP.name)
        with open(os.path.join(clips, run.clip + ".mp3"), "wb") as f:
            f.write(b"")
        with mock.patch.object(B.voice, "config", lambda: {"enabled": True}, create=True), \
                mock.patch.object(B.voice, "foundry_dir", lambda c: clips, create=True), \
                mock.patch.object(B.voice, "replay", lambda clip: sent.append(clip) or True, create=True):
            B.DM._opening_voice(self.d, run)
            self.assertEqual(sent, [run.clip])
            self.assertIsNotNone(run.clip_at)
            self.d.opening = None                    # over (its words' time passed) before the clip came
            os.remove(os.path.join(clips, run.clip + ".mp3"))
            B.DM._opening_voice(self.d, run)
        self.assertEqual(sent, [run.clip], "a clip after the opening never plays")
        with open(B.LOG, encoding="utf-8") as f:
            self.assertIn(f"opening (campaign): it was over before its clip came ({run.clip})", f.read())

    def test_hush_ends_it_once_the_clip_plays(self):
        recap(B.HANDOUT_DIR, "2026-11-20")
        self.ready()
        run = self.d.opening
        self.d.opening_hush()
        self.assertIs(self.d.opening, run, "nothing is speaking yet during the card")
        self.d.tick(run.started + 5.01, B.cfg())
        run.clip_started(time.time(), 30.0)
        self.d.opening_hush()
        self.d.tick(time.time() + 0.01, B.cfg())
        self.assertIsNone(self.d.opening)


if __name__ == "__main__":
    unittest.main()
