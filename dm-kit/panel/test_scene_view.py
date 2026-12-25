"""What the DM is told about what the players see (issue #25, Build 3, brief project-files/briefs/dm-in-chat.md):
the "In view" block a player's line carries, the "set the scene first" line and when it stands, and the catch-up
line for a player who joins late. Run in the panel folder:  python -m unittest test_scene_view -v
It imports bridge.py and fakes the Claude Code process: the tests read the prompts the DM is sent.
"""
import json
import os
import queue
import tempfile
import threading
import time
import unittest

import bridge as B
import refresh as RF
import scene as SC
import watch as W

GUNDRIK_VIEW = ("[In view of Gundrik, from Foundry (what Dustin's screen shows). Facts, not typed by anyone. "
                "North is the top of the map.]\n- Pedlar woman (real name Wilma Rook; a stranger to the party): 3 yd east.")


class FakeClaude:
    """A Claude Code process: every prompt is kept, and answered with the test's reply."""
    def __init__(self, test, pid):
        self.test, self.pid, self.sid = test, pid, f"sess-{pid}"
        self.q, self.alive, self.prompts = queue.Queue(), True, []
        self.stdin = self
        self.stdout = iter(self.q.get, None)

    def write(self, line):
        prompt = json.loads(line)["message"]["content"]
        self.prompts.append(prompt)
        if self.test.gate is not None:            # a slow reply: the test lets it go
            self.test.gate.wait(5)
        text = self.test.replies.pop(0) if self.test.replies else "The rain keeps on. What do you do?"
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
         "SANDBOX_NPC_DIR", "SANDBOX_HANDOUT_DIR")


def setUpModule():
    for name in PATHS + ("STATE_FILES", "NPCS", "NPCS_SANDBOX", "SCRIBE", "ENGINE"):
        _SAVED[name] = getattr(B, name)
    for name in PATHS:
        setattr(B, name, os.path.join(_TMP.name, os.path.basename(getattr(B, name))))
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


class SceneCase(unittest.TestCase):
    MODE = "campaign"

    def setUp(self):
        os.makedirs(B.LOGDIR, exist_ok=True)
        for f in B.STATE_FILES.values():
            if os.path.exists(f):
                os.remove(f)
        self.procs, self.replies, self.gate = [], [], None

        def popen(cmd, **kw):
            kw.get("stderr") and kw["stderr"].close()
            p = FakeClaude(self, 8000 + len(self.procs))
            self.procs.append(p)
            return p
        B.subprocess.Popen, B.subprocess.run = popen, lambda cmd, **kw: None
        B.TABLE.update(seen=time.time(), paused=False, scene="Yard", mode=None, combat=False)
        B.TABLE.pop("views", None)
        B.TABLEWATCH = RF.TableWatch()
        B.DMS.clear()
        self.d = self.make(self.MODE)

    def tearDown(self):
        for p in self.procs:
            p.end()
        B.DMS.clear()

    def make(self, mode, history=None):
        """A DM as the bridge makes it at start-up, from a state file (a conversation already under way, or none)."""
        if history is not None:
            with open(B.STATE_FILES[mode], "w", encoding="utf-8") as f:
                json.dump({"session_id": "old-sess", "last_used": time.time() - 60, "history": history}, f)
        d = B.DM(mode)
        d._render_beats = lambda clip, beats: None
        d.play_beat = lambda i, b: None
        d.play_whole = lambda i: None
        B.DMS[mode] = d
        return d

    def under_way(self, mode=None):
        """A DM whose conversation is already under way tonight: the scene has been told."""
        return self.make(mode or self.MODE, history=[
            {"role": "player", "text": "[As Gundrik] I look around.", "t": time.time() - 120},
            {"role": "dm", "text": "Rain on the cobbles. A pedlar woman shelters by the board. What do you do?",
             "t": time.time() - 110}])

    def prompts(self, n=1, d=None):
        """Wait for the DM to have been sent n prompts in all; return them."""
        d = d or self.d
        end = time.time() + 5
        while time.time() < end:
            sent = [p for proc in self.procs for p in proc.prompts]
            if len(sent) >= n and not d.busy and d.inbox.empty():
                return sent
            time.sleep(0.01)
        self.fail(f"the DM was sent {len(sent)} prompt(s), not {n}")


class InView(SceneCase):
    def test_a_player_line_carries_what_that_pc_can_see(self):
        d = self.under_way()
        d.say("[As Gundrik, played by Dustin] I talk to the woman next to me.", view=GUNDRIK_VIEW)
        p = self.prompts(1, d)[0]
        self.assertIn(GUNDRIK_VIEW, p)
        self.assertLess(p.index("[In view of Gundrik"), p.index("I talk to the woman next to me."))


class SetTheScene(SceneCase):
    def test_a_new_conversation_asks_for_the_scene_until_story_has_gone_out(self):
        d = self.d                                    # no conversation yet: the bridge has just started
        d.say("[As Gundrik, played by Dustin] Where are we?")
        first = self.prompts(1)[-1]
        self.assertIn("[Set the scene first: ", first)
        self.assertLess(first.index("[Set the scene first"), first.index("Where are we?"))
        d.say("[As Gundrik, played by Dustin] I walk to the gate.")
        self.assertNotIn("[Set the scene first", self.prompts(2)[-1])

    def test_table_business_first_keeps_the_mark_for_the_first_real_line(self):
        d = self.d
        self.replies = ["> Tavern music is playing."]
        d.say("[As Gundrik, played by Dustin] play music suitable for this map")
        self.assertIn("[Set the scene first", self.prompts(1)[-1])
        d.say("[As Gundrik, played by Dustin] I look around.")
        self.assertIn("[Set the scene first", self.prompts(2)[-1])

    def test_a_conversation_already_under_way_is_not_asked_again(self):
        d = self.under_way()
        d.say("[As Gundrik, played by Dustin] I nod.")
        self.assertNotIn("[Set the scene first", self.prompts(1, d)[-1])

    def asks(self, d, line="[As Gundrik, played by Dustin] I wait."):
        before = sum(len(p.prompts) for p in self.procs)
        d.say(line)
        return self.prompts(before + 1, d)[-1]

    def test_new_session_asks_for_the_scene(self):
        d = self.under_way()
        d.new_session()
        self.assertIn("[Set the scene first: a new session", self.asks(d))

    def test_a_new_night_asks_for_the_scene(self):
        d = self.under_way()
        d.state["last_used"] = time.time() - (B.RESUME_HOURS + 1) * 3600
        self.assertIn("[Set the scene first: a new session", self.asks(d))

    def test_a_sandbox_reset_asks_the_sandbox_dm_for_the_scene(self):
        os.makedirs(B.SANDBOX_START, exist_ok=True)
        with open(os.path.join(B.SANDBOX_START, "sandbox-log.md"), "w", encoding="utf-8") as f:
            f.write("# Sandbox log\n")
        camp, sand = self.under_way("campaign"), self.under_way("tutorial")
        self.assertTrue(B.sandbox_reset()["ok"])
        self.assertIn("[Set the scene first: the sandbox has just been reset", self.asks(sand))
        self.assertNotIn("[Set the scene first", self.asks(camp))

    def test_a_new_map_asks_that_space_for_the_scene(self):
        camp, sand = self.under_way("campaign"), self.under_way("tutorial")
        B.observe({"state": {"scene": "Yard", "mode": "campaign"}})
        B.observe({"state": {"scene": "Smithy", "mode": "campaign"}})
        self.assertIn('[Set the scene first: the table is on a new map, "Smithy"', self.asks(camp))
        self.assertNotIn("[Set the scene first", self.asks(sand))

    def test_a_fight_that_starts_while_a_reply_is_written_is_still_asked_for(self):
        d = self.under_way()
        self.gate = threading.Event()
        before = sum(len(p.prompts) for p in self.procs)
        d.say("[As Gundrik, played by Dustin] I draw my axe.")
        end = time.time() + 5
        while sum(len(p.prompts) for p in self.procs) <= before and time.time() < end:
            time.sleep(0.01)
        d.say("Combat started, round 1. Initiative order: Bandit, Gundrik. It is Bandit's turn.", kind="roll")
        self.gate.set()                           # the reply to the axe goes out after the fight has started
        self.assertIn("[Set the scene first: a fight has started", self.prompts(before + 2, d)[-1])

    def test_back_from_the_gm_screen_to_the_same_map_is_not_asked_again(self):
        d = self.under_way()
        B.observe({"state": {"scene": "Smithy", "mode": "campaign"}})
        self.asks(d)                              # the new map is set (the reply has story)
        B.observe({"state": {"scene": "GM Screen (player side)", "mode": "campaign"}})   # a break
        B.observe({"state": {"scene": "Smithy", "mode": "campaign"}})
        self.assertNotIn("[Set the scene first", self.asks(d))

    def test_a_map_the_dm_opened_and_set_in_its_own_reply_is_not_asked_again(self):
        d = self.under_way()
        B.observe({"state": {"scene": "Yard", "mode": "campaign"}})
        self.replies = ["You cross the yard to the smithy.\n\nInside, the forge roars. What do you do, Gundrik?"]
        switched = time.time()                  # the DM's `open` switched the map while it wrote this reply
        self.asks(d, "[As Gundrik, played by Dustin] We go into the smithy.")
        for _ in range(100):
            if any("forge roars" in e.get("text", "") for e in d.state["history"]):
                break
            time.sleep(0.02)
        B.observe({"state": {"scene": "Smithy", "mode": "campaign", "sceneAt": switched}})   # watch.js posts it late
        self.assertNotIn("[Set the scene first", self.asks(d))

    def test_the_gm_screen_is_not_a_new_place(self):
        d = self.under_way()
        B.observe({"state": {"scene": "Yard", "mode": "campaign"}})
        B.observe({"state": {"scene": "GM Screen (player side)", "mode": "campaign"}})
        self.assertNotIn("[Set the scene first", self.asks(d))

    def test_a_fight_starting_asks_for_the_scene_with_every_pcs_view(self):
        d = self.under_way()
        miri = GUNDRIK_VIEW.replace("Gundrik", "Miri").replace("Dustin's", "Sable's")
        B.observe({"state": {"scene": "Yard", "mode": "campaign", "views": {"Gundrik": GUNDRIK_VIEW, "Miri": miri}}})
        d.say("Combat started, round 1. Initiative order: Miri, Bandit, Gundrik. It is Miri's turn.", kind="roll")
        p = self.prompts(1, d)[-1]
        self.assertIn("[Set the scene first: a fight has started", p)
        self.assertIn(GUNDRIK_VIEW, p)
        self.assertIn(miri, p)
        self.assertNotIn("[Set the scene first", self.asks(d))     # the reply to it set the scene

    def test_other_rolls_carry_no_view(self):
        d = self.under_way()
        B.observe({"state": {"scene": "Yard", "mode": "campaign", "views": {"Gundrik": GUNDRIK_VIEW}}})
        d.say("Gundrik rolled Perception: 23 against 30, +1 SL, Success.", kind="roll")
        p = self.prompts(1, d)[-1]
        self.assertNotIn("[In view of", p)
        self.assertNotIn("[Set the scene first", p)


def presence(who, pc, on, ago=0.0):
    t = time.time() - ago
    return {"kind": "presence", "t": t, "by": who, "gm": False, "mode": "all", "who": who, "pc": pc, "on": on}


class LateJoiner(SceneCase):
    JOINED = "[Miri (Sable) has just joined. Give them a private catch-up in a whisper block"

    def table(self, *events):
        B.observe({"state": {"scene": "Yard", "mode": "campaign"}, "events": list(events)})

    def asks(self, d, line="[As Gundrik, played by Dustin] I wait."):
        before = sum(len(p.prompts) for p in self.procs)
        d.say(line)
        return self.prompts(before + 1, d)[-1]

    def test_a_player_who_logs_in_mid_session_gets_a_catch_up_once(self):
        d = self.under_way()
        self.table(presence("Sable", "Miri", True))
        self.assertIn(self.JOINED, self.asks(d))
        self.assertNotIn("has just joined", self.asks(d))

    def test_a_prompt_says_whom_its_catch_ups_are_for(self):
        lines = "\n".join(SC.JOINED.format(pc=pc, player=who) for pc, who in (("Miri", "Sable"), ("Gundrik", "Dustin (Player)")))
        self.assertEqual(SC.joined_in(f"12:00\n{lines}\n\n[As Miri] hello"), ["Miri", "Gundrik"])
        self.assertEqual(SC.joined_in("hello"), [])

    def test_the_catch_up_carries_what_the_joiner_can_see(self):
        d = self.under_way()
        miri = ("[In view of Miri, from Foundry (walls only: light and darkness are yours to judge). Facts, not typed "
                "by anyone. North is the top of the map.]\n- Hooded man: 4 yd east.")
        views = {"Miri Starling": miri, "Gundrik": "[In view of Gundrik, x]"}     # keyed by the PC's name, first name or not
        B.observe({"state": {"scene": "Yard", "mode": "campaign", "views": views},
                   "events": [presence("Sable", "Miri", True)]})
        p = self.asks(d)
        self.assertIn(self.JOINED, p)
        self.assertIn(miri, p)
        self.assertNotIn("[In view of Gundrik, x]", p)

    def test_back_after_ten_minutes_away_counts(self):
        d = self.under_way()
        self.table(presence("Sable", "Miri", False, ago=700), presence("Sable", "Miri", True))
        self.assertIn(self.JOINED, self.asks(d))

    def test_a_reload_does_not_count(self):
        d = self.under_way()
        self.table(presence("Sable", "Miri", False, ago=5), presence("Sable", "Miri", True))
        self.assertNotIn("has just joined", self.asks(d))

    def test_before_the_scene_is_set_the_opening_covers_them(self):
        d = self.d                                    # a new session: nothing told yet
        d.state.update(session_id="s1", last_used=time.time())
        self.table(presence("Sable", "Miri", True))
        p = self.asks(d)
        self.assertIn("[Set the scene first", p)
        self.assertNotIn("has just joined", p)

    def test_a_login_while_a_new_map_waits_to_be_set_still_counts(self):
        d = self.under_way()
        B.observe({"state": {"scene": "Smithy", "mode": "campaign"}})     # mid-session: a new map, not yet told
        self.table(presence("Sable", "Miri", True))
        p = self.asks(d)
        self.assertIn("[Set the scene first: the table is on a new map", p)
        self.assertIn(self.JOINED, p)

    def test_a_new_session_opening_covers_who_logged_in_before_it(self):
        d = self.under_way()
        self.table(presence("Sable", "Miri", True))
        d.new_session()
        p = self.asks(d)
        self.assertIn("[Set the scene first: a new session", p)
        self.assertNotIn("has just joined", p)

    def test_the_other_space_is_not_told(self):
        camp, sand = self.under_way("campaign"), self.under_way("tutorial")
        self.table(presence("Sable", "Miri", True))
        self.assertNotIn("has just joined", self.asks(sand))
        self.assertIn(self.JOINED, self.asks(camp))
