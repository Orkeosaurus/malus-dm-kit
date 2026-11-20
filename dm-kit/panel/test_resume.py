"""The 8-hour rule before each prompt, not only at start-up (2026-11-19, map #3, issue #4's finding).
Run in the panel folder:  python -m unittest test_resume -v
It imports bridge.py and fakes the Claude Code process: nothing is started, killed or logged in panel\\logs.
"""
import json
import os
import queue
import tempfile
import threading
import time
import unittest

import bridge as B
import watch as W

HOUR = 3600


class FakeProc:
    """A Claude Code process that is still running (poll() is None) and has nothing to say."""
    def __init__(self, pid=4242):
        self.pid = pid
        self.stdout = iter(())

    def poll(self):
        return None

    def wait(self):
        return 0


class Resume(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.saved = (B.LOG, B.LOGDIR, B.subprocess.Popen, B.subprocess.run, B.SCRIBE, B.ENGINE, B.HANDOVER_DIR, B.SANDBOX_DIR)
        B.LOG = os.path.join(self.tmp.name, "bridge.log")
        B.LOGDIR = self.tmp.name
        B.HANDOVER_DIR = B.SANDBOX_DIR = os.path.join(self.tmp.name, "notes")   # never a real handover note
        B.SCRIBE = B.ENGINE = None
        self.killed, self.started = [], []
        B.subprocess.run = lambda cmd, **kw: self.killed.append(cmd)

        def fake_popen(cmd, **kw):
            kw.get("stderr") and kw["stderr"].close()
            self.started.append(cmd)
            return FakeProc(pid=5151)
        B.subprocess.Popen = fake_popen

    def tearDown(self):
        B.LOG, B.LOGDIR, B.subprocess.Popen, B.subprocess.run, B.SCRIBE, B.ENGINE, B.HANDOVER_DIR, B.SANDBOX_DIR = self.saved
        self.tmp.cleanup()

    def dm(self, mode="campaign", hours_ago=9.0, session="old-session", proc=True):
        """A DM as a running bridge holds it: last used hours_ago, its process still up. No worker thread."""
        d = B.DM.__new__(B.DM)
        d.mode, d.lock, d.inbox, d.busy = mode, threading.RLock(), queue.Queue(), False
        d.state_file = os.path.join(self.tmp.name, f"state-{mode}.json")
        d.turn_done, d.sched, d.ev_lock, d.events = threading.Event(), W.AlertScheduler(), threading.Lock(), []
        then = time.time() - hours_ago * HOUR
        d.state = {"session_id": session, "last_used": then,
                   "history": [{"role": "player", "text": "We make camp.", "t": then},
                               {"role": "dm", "text": "The fire crackles.", "t": then}] if session else []}
        d.proc = FakeProc() if proc else None
        return d

    def archives(self, prefix):
        return sorted(n for n in os.listdir(self.tmp.name) if n.startswith(prefix) and n.endswith(".json"))

    def test_next_night_starts_a_fresh_conversation(self):
        d = self.dm(hours_ago=9)
        d.say("Let's begin the session.")
        # the old conversation is archived whole, as at start-up
        names = self.archives("session-")
        self.assertEqual(len(names), 1, names)
        with open(os.path.join(self.tmp.name, names[0]), encoding="utf-8") as f:
            old = json.load(f)
        self.assertEqual(old["session_id"], "old-session")
        self.assertEqual([e["text"] for e in old["history"]], ["We make camp.", "The fire crackles."])
        # the process holding it is ended, and the fresh state is saved with only tonight's message
        self.assertEqual(self.killed, [["taskkill", "/T", "/F", "/PID", "4242"]])
        self.assertIsNone(d.proc)
        self.assertIsNone(d.state["session_id"])
        self.assertEqual([e["text"] for e in d.state["history"]], ["Let's begin the session."])
        with open(d.state_file, encoding="utf-8") as f:
            self.assertIsNone(json.load(f)["session_id"])
        self.assertEqual(d.inbox.get_nowait(), ("player", "Let's begin the session."))
        # the next process is a new conversation, not a resume of the old one
        d._start()
        self.assertNotIn("--resume", self.started[-1])
        with open(B.LOG, encoding="utf-8") as f:
            self.assertIn("conversation archived", f.read())

    def test_same_night_carries_on(self):
        d = self.dm(hours_ago=7.5)
        d.say("I watch the road.")
        self.assertEqual(self.killed, [])
        self.assertEqual(self.archives("session-"), [])
        self.assertEqual(d.state["session_id"], "old-session")
        self.assertEqual(len(d.state["history"]), 3)
        d.proc = None                         # had it died, the restart resumes the same conversation
        d._start()
        self.assertIn("--resume", self.started[-1])
        self.assertIn("old-session", self.started[-1])

    def test_sandbox_too(self):
        d = self.dm(mode="tutorial", hours_ago=30)
        d.say("Test the chase rules.")
        self.assertEqual(len(self.archives("tutorial-")), 1)
        self.assertEqual(self.archives("session-"), [])        # never filed as a campaign session
        self.assertEqual(len(self.killed), 1)
        self.assertIsNone(d.state["session_id"])
        d._start()
        self.assertNotIn("--resume", self.started[-1])
        self.assertIn(B.SANDBOX_PROMPT, self.started[-1])

    def test_every_kind_of_prompt(self):
        for kind, extra in (("roll", {}), ("whisper", {"pc": "Miri", "who": "Sable"})):
            d = self.dm(hours_ago=12)
            d.say("Miri rolled Perception: 23 against 30" if kind == "roll" else "Is he lying?", kind, **extra)
            self.assertIsNone(d.state["session_id"], kind)
            self.assertFalse(d.inbox.empty(), kind)
        self.assertEqual(len(self.killed), 2)

    def test_never_during_a_turn(self):
        d = self.dm(hours_ago=9)
        d.busy = True
        self.assertFalse(d.fresh_if_stale())
        d.busy = False
        d.inbox.put(("player", "queued"))
        self.assertFalse(d.fresh_if_stale())
        self.assertEqual(self.killed, [])
        self.assertEqual(d.state["session_id"], "old-session")

    def test_nothing_to_roll_over(self):
        # just after start-up _load() has already started fresh (last_used 0): no second archive, no log line
        d = self.dm(session=None, proc=False)
        d.state["last_used"] = 0
        self.assertFalse(d.fresh_if_stale())
        self.assertFalse(os.path.exists(B.LOG))
        d.say("Hello?")
        self.assertEqual(len(d.state["history"]), 1)
        self.assertEqual(self.archives("session-"), [])

    def test_once_a_night(self):
        d = self.dm(hours_ago=9)
        self.assertTrue(d.fresh_if_stale())
        d.say("Second message, same night")
        self.assertFalse(d.fresh_if_stale())
        self.assertEqual(len(self.killed), 1)
        self.assertEqual(len(self.archives("session-")), 1)


if __name__ == "__main__":
    unittest.main()
