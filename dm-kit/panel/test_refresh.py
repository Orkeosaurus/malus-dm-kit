"""Fresh conversations in one night (2026-11-20, brief project-files/briefs/dm-fresh-conversations.md).
Run in the panel folder:  python -m unittest test_refresh -v
The pure rules (refresh.py) first, then the bridge with a faked Claude Code process: nothing is started,
killed, spoken or written outside a temporary folder.
"""
import json
import os
import queue
import shutil
import tempfile
import threading
import time
import unittest

import bridge as B
import npc_cards as N
import refresh as RF
import tone as TN
import world_cards as WC
import watch as W

C = dict(RF.DEFAULTS)
NOW = 1_800_000_000.0


def facts(**kw):
    f = {"idle": True, "fight": False, "table_state": "play", "roll_pending": False, "last_whisper_t": None,
         "seams": {}, "last_activity": NOW - 30, "last_reply_end": NOW - 30, "ctx": 80_000, "base": 80_000,
         "asked": False, "failures": 0, "last_fail_t": None, "has_conversation": True}
    f.update(kw)
    return f


# ---------------------------------------------------------------- the pure rules
class When(unittest.TestCase):
    def test_not_due_below_the_line_even_at_a_seam(self):
        self.assertIsNone(RF.decide(facts(ctx=169_000, base=80_000, last_activity=NOW - 600, last_reply_end=NOW - 600), C, NOW))

    def test_due_at_the_line_needs_a_seam(self):
        f = facts(ctx=171_000, base=80_000)                       # 91K grown, people still talking
        self.assertIsNone(RF.decide(f, C, NOW))
        f.update(last_activity=NOW - 121, last_reply_end=NOW - 121)
        self.assertEqual(RF.decide(f, C, NOW), "quiet")

    def test_hard_line_needs_no_seam(self):
        self.assertEqual(RF.decide(facts(ctx=261_000, base=80_000), C, NOW), "hard line")
        self.assertIsNone(RF.decide(facts(ctx=259_000, base=80_000), C, NOW))

    def test_the_other_modes_table_waits_unless_asked(self):
        self.assertIsNone(RF.decide(facts(ctx=900_000, base=80_000, elsewhere=True), C, NOW))
        self.assertEqual(RF.decide(facts(ctx=90_000, base=80_000, elsewhere=True, asked=True), C, NOW), "asked")

    def test_never_an_earlier_nights_conversation_not_even_asked(self):
        self.assertIsNone(RF.decide(facts(ctx=900_000, base=80_000, stale=True), C, NOW))
        self.assertIsNone(RF.decide(facts(ctx=900_000, base=80_000, stale=True, asked=True), C, NOW))

    def test_a_table_that_has_stopped_waits_unless_asked(self):
        quiet = dict(ctx=900_000, base=80_000, last_reply_end=NOW - 30)
        self.assertEqual(RF.decide(facts(last_activity=NOW - RF.ACTIVE_SECONDS + 60, **quiet), C, NOW), "hard line")
        self.assertIsNone(RF.decide(facts(last_activity=NOW - RF.ACTIVE_SECONDS, **quiet), C, NOW))
        self.assertIsNone(RF.decide(facts(last_activity=0, **quiet), C, NOW))          # a bridge just started
        self.assertEqual(RF.decide(facts(last_activity=0, asked=True, **quiet), C, NOW), "asked")

    def test_a_fight_is_never_interrupted_however_long(self):
        self.assertIsNone(RF.decide(facts(ctx=900_000, base=80_000, fight=True), C, NOW))

    def test_every_seam(self):
        grown = dict(ctx=171_000, base=80_000)
        for seam in ("fight end", "scene change", "time passed"):
            self.assertEqual(RF.decide(facts(seams={seam: NOW - 5}, **grown), C, NOW), seam)
        self.assertEqual(RF.decide(facts(table_state="break", **grown), C, NOW), "break")
        self.assertEqual(RF.decide(facts(last_activity=NOW - 120, last_reply_end=NOW - 200, **grown), C, NOW), "quiet")
        self.assertIsNone(RF.decide(facts(last_activity=NOW - 119, last_reply_end=NOW - 200, **grown), C, NOW))
        self.assertIsNone(RF.decide(facts(last_activity=NOW - 300, last_reply_end=NOW - 60, **grown), C, NOW))

    def test_break_share(self):
        self.assertEqual(RF.decide(facts(ctx=125_000, base=80_000, table_state="break"), C, NOW), "break")   # 45K
        self.assertIsNone(RF.decide(facts(ctx=124_000, base=80_000, table_state="break"), C, NOW))
        self.assertIsNone(RF.decide(facts(ctx=125_000, base=80_000, seams={"scene change": NOW}), C, NOW))   # only a break

    def test_every_block_holds_at_any_size_and_when_asked(self):
        blocked = [dict(fight=True), dict(table_state="huddle"), dict(table_state="ready"), dict(roll_pending=True),
                   dict(last_whisper_t=NOW - 119), dict(idle=False)]
        for b in blocked:
            for extra in (dict(ctx=900_000), dict(asked=True), dict(ctx=171_000, table_state=b.get("table_state", "break"))):
                f = facts(base=80_000, **{**extra, **b})
                self.assertIsNone(RF.decide(f, C, NOW), (b, extra))
                self.assertTrue(RF.blocks(f, NOW), b)
        self.assertEqual(RF.decide(facts(last_whisper_t=NOW - 121, ctx=900_000), C, NOW), "hard line")

    def test_asked_whatever_the_size(self):
        self.assertEqual(RF.decide(facts(asked=True, ctx=None, base=None), C, NOW), "asked")
        self.assertIsNone(RF.decide(facts(asked=True, has_conversation=False), C, NOW))
        self.assertEqual(RF.decide(facts(asked=True, failures=5, last_fail_t=NOW), C, NOW), "asked")

    def test_off_means_only_when_asked(self):
        off = dict(C, on=False)
        self.assertIsNone(RF.decide(facts(ctx=900_000), off, NOW))
        self.assertEqual(RF.decide(facts(ctx=900_000, asked=True), off, NOW), "asked")

    def test_retry_after_a_failure_and_stop_for_the_night(self):
        big = dict(ctx=900_000, base=80_000)
        self.assertIsNone(RF.decide(facts(failures=1, last_fail_t=NOW - 599, **big), C, NOW))
        self.assertEqual(RF.decide(facts(failures=1, last_fail_t=NOW - 601, **big), C, NOW), "hard line")
        self.assertIsNone(RF.decide(facts(failures=2, last_fail_t=NOW - 9999, **big), C, NOW))

    def test_no_size_known_no_refresh(self):
        self.assertIsNone(RF.decide(facts(ctx=None, last_activity=0, last_reply_end=0), C, NOW))


class Replies(unittest.TestCase):
    def test_roll_asks(self):
        for t in ("The door creaks.\n> Test for Miri: Perception, Hard (-20)", "> Roll for Gundrik: 1d10, the road's luck",
                  "Steel comes out.\n> Combat: start Bandit", "> **Test:** Cool, Challenging (+0)"):
            self.assertTrue(RF.asks_for_roll(t), t)
        for t in ("> Combat: next", "Make a test? No.", "> (quiet)", "> Perception (hidden): rolled 22", ""):
            self.assertFalse(RF.asks_for_roll(t), t)

    def test_fight_end(self):
        self.assertTrue(RF.ends_fight("The last bandit runs.\n> Combat: end"))
        self.assertFalse(RF.ends_fight("> Combat: next"))


class Table(unittest.TestCase):
    def test_seams_from_state_posts(self):
        tw = RF.TableWatch()
        self.assertEqual(tw.update({"scene": "Hub", "mode": "tutorial", "combat": False, "worldTime": 1000}), [])
        self.assertEqual(tw.update({"scene": "Hub", "mode": "tutorial", "combat": True, "worldTime": 1200}), [])
        self.assertTrue(tw.fight("tutorial"))
        self.assertFalse(tw.fight("campaign"))
        self.assertEqual(tw.update({"scene": "Hub", "mode": "tutorial", "combat": False, "worldTime": 1300}), [("tutorial", "fight end")])
        self.assertEqual(tw.update({"scene": "Hub", "mode": "tutorial", "worldTime": 2600}), [])
        self.assertEqual(tw.update({"scene": "Hub", "mode": "tutorial", "worldTime": 4600}), [("tutorial", "time passed")])  # an hour in all
        self.assertEqual(tw.update({"scene": "Cave", "mode": "tutorial", "worldTime": 4600}), [("all", "scene change")])

    def test_a_space_switch_is_no_time_passing(self):
        tw = RF.TableWatch()
        tw.update({"scene": "Hub", "space": "sandbox", "worldTime": 10})
        out = tw.update({"scene": "Inn", "space": "campaign", "worldTime": 9_000_000})
        self.assertEqual(out, [("all", "scene change")])
        self.assertEqual(tw.mode, "campaign")

    def test_post_mode(self):
        self.assertEqual(RF.post_mode({"mode": "tutorial"}), "tutorial")
        self.assertEqual(RF.post_mode({"space": "sandbox"}), "tutorial")
        self.assertIsNone(RF.post_mode({}))


def H(role, text, t=NOW, **kw):
    return {"role": role, "text": text, "t": t, **kw}


class Exchanges(unittest.TestCase):
    HIST = [H("player", "We enter."), H("dm", "Smoke."), H("note", "The DM sent Miri a private note.", secret=True),
            H("player", "I look."), H("roll", "Miri rolled Perception: 12 against 40"), H("dm", "Part one."),
            H("dm", "Part two.", follows=True), H("error", "oops"), H("dm", "A door bangs."),
            H("player", "psst", private=True, who="Sable (Miri)"), H("dm", "Nothing more."), H("player", "Still waiting")]

    def test_groups(self):
        g = RF.exchanges(self.HIST, 10)
        self.assertEqual([[e["text"] for e in x] for x in g],
                         [["We enter.", "Smoke."], ["I look.", "Miri rolled Perception: 12 against 40", "Part one.", "Part two."],
                          ["A door bangs."], ["psst", "Nothing more."], ["Still waiting"]])
        self.assertEqual(len(RF.exchanges(self.HIST, 2)), 2)
        self.assertEqual(RF.exchanges(self.HIST, 10, drop_unanswered=True)[-1][-1]["text"], "Nothing more.")

    def test_rendered_word_for_word_with_the_private_one_marked(self):
        out = RF.render_exchanges(RF.exchanges(self.HIST, 10))
        for t in ("We enter.", "Part two.", "Miri rolled Perception: 12 against 40"):
            self.assertIn(t, out)
        self.assertIn("PRIVATE from Sable (Miri) to the DM", out)
        self.assertNotIn("oops", out)
        self.assertNotIn("sent Miri a private note", out)

    def test_whispers_newest_kept(self):
        ws = [{"t": NOW, "dir": "in", "who": "Sable (Miri)", "pc": "Miri", "text": "Is he lying?"},
              {"t": NOW, "dir": "out", "to": ["Miri"], "text": "His left hand twitches."}]
        out = RF.render_whispers(ws)
        self.assertIn("Sable (Miri) to you, privately: Is he lying?", out)
        self.assertIn("you to Miri, privately: His left hand twitches.", out)
        many = [{"t": NOW, "dir": "out", "to": ["Miri"], "text": f"w{i} " + "x" * 200} for i in range(100)]
        out = RF.render_whispers(many, max_chars=2000)
        self.assertIn("w99 ", out)
        self.assertNotIn("w0 ", out)
        self.assertIn("older whispers not shown", out)
        self.assertEqual(RF.render_whispers([]), "")


class Notes(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.p = os.path.join(self.tmp.name, "handover.md")

    def tearDown(self):
        self.tmp.cleanup()

    def test_note_checks(self):
        self.assertEqual(RF.note_ok(self.p, time.time()), (False, "no note was written"))
        os.mkdir(self.p)
        self.assertFalse(RF.note_ok(self.p, time.time())[0])
        os.rmdir(self.p)
        with open(self.p, "w", encoding="utf-8") as f:
            f.write("## Now\nshort")
        self.assertIn("too short", RF.note_ok(self.p, time.time() - 5)[1])
        with open(self.p, "w", encoding="utf-8") as f:
            f.write("## Now\n" + "fact\n" * 200)
        self.assertEqual(RF.note_ok(self.p, time.time() - 5), (True, ""))
        old = time.time() - 3600
        os.utime(self.p, (old, old))
        self.assertIn("older", RF.note_ok(self.p, time.time() - 5)[1])

    def test_stale_note_never_read(self):
        with open(self.p, "w", encoding="utf-8") as f:
            f.write("## Now\nthe inn")
        self.assertEqual(RF.read_note(self.p, 8 * 3600), "## Now\nthe inn")
        old = time.time() - 9 * 3600
        os.utime(self.p, (old, old))
        self.assertEqual(RF.read_note(self.p, 8 * 3600), "")

    def test_config(self):
        p = os.path.join(self.tmp.name, "refresh-config.json")
        self.assertEqual(RF.load_config(p), RF.DEFAULTS)
        self.assertTrue(os.path.exists(p))
        with open(p, "w", encoding="utf-8") as f:
            json.dump({"grow_tokens": 50000, "on": "yes", "quiet_seconds": -1, "break_share": 0.25}, f)
        c = RF.load_config(p)
        self.assertEqual((c["grow_tokens"], c["on"], c["quiet_seconds"], c["break_share"]), (50000, True, 120, 0.25))


class Prompts(unittest.TestCase):
    def test_startup_prompt(self):
        g = RF.exchanges([H("player", "[As Miri, played by Sable] I hand Otto the coin."), H("dm", "{Otto} \"Tuesday, then.\"")], 10)
        ws = [{"t": NOW, "dir": "out", "to": ["Miri"], "text": "The coin is clipped."}]
        p = RF.startup_prompt("campaign", "## Now\nThe Hooded Man, 9 pm", g, ws, clock="[Clock 02:14, real time at the table]")
        for want in ("NOT a new session", "Do NOT give a recap, reset Fortune, run session zero",
                     "`campaign-log.md` and `campaign-arc.md` in full", "> (ready)", "## Now\nThe Hooded Man, 9 pm",
                     "I hand Otto the coin.", "Tuesday, then.", "The coin is clipped.", "[Clock 02:14",
                     "I don't have that in my notes"):
            self.assertIn(want, p)
        s = RF.startup_prompt("tutorial", "", [], [], why="lost")
        self.assertIn("could not be resumed", s)
        self.assertIn("no handover note from tonight", s)
        self.assertIn("sandbox/SANDBOX.md", s)
        self.assertIn('space: "sandbox"', s)

    def test_handover_prompt(self):
        p = RF.handover_prompt("campaign")
        for want in ("panel/handover/campaign.md", "## Who is here", "## Unfinished", "> (handover written)", "campaign-log.md"):
            self.assertIn(want, p)
        t = RF.handover_prompt("tutorial")
        self.assertIn("sandbox/handover.md", t)
        self.assertIn("sandbox/sandbox-log.md", t)
        self.assertNotIn("campaign-log.md", t)
        self.assertNotIn("notes to fold", t)
        w = RF.handover_prompt("tutorial", waiting=["sandbox\\npcs\\marta-holz.md (1)"])
        self.assertIn("These have notes to fold now: sandbox\\npcs\\marta-holz.md (1)", w)

    def test_handover_note_keeps_the_scene_so_far(self):
        """World cards #114: tonight's earlier scenes are in the scene summaries; the note keeps the one running."""
        p = RF.handover_prompt("campaign")
        self.assertIn("## This scene so far\nTwo to four lines", p)
        self.assertNotIn("## Tonight so far", p)

    def test_startup_prompt_carries_tonights_summaries_after_the_note(self):
        g = RF.exchanges([H("player", "[As Miri, played by Sable] I wait."), H("dm", "Rain.")], 10)
        tonight = "[Tonight so far: your own scene summaries]\n## 1. 20:05\nAt the inn."
        p = RF.startup_prompt("campaign", "## Now\nThe inn", g, [], tonight=tonight)
        self.assertIn(tonight, p)
        self.assertLess(p.index("## Now\nThe inn"), p.index(tonight))
        self.assertLess(p.index(tonight), p.index("Rain."))
        self.assertNotIn("Tonight so far", RF.startup_prompt("campaign", "## Now", g, []))


# ---------------------------------------------------------------- the bridge, with a faked Claude Code
def usage(ctx, out=50):
    return {"input_tokens": 3, "cache_read_input_tokens": ctx - 1003 - out, "cache_creation_input_tokens": 1000,
            "output_tokens": out}


def said(sid, text, ctx, mid):
    return {"type": "assistant", "session_id": sid, "parent_tool_use_id": None,
            "message": {"id": mid, "model": "claude-sonnet-5-5", "content": [{"type": "text", "text": text}], "usage": usage(ctx)}}


def result(sid, error=False, text="done"):
    return {"type": "result", "session_id": sid, "is_error": error, "result": text, "num_turns": 1,
            "usage": usage(1000), "total_cost_usd": 0.01}


GOOD_NOTE = "## Now\nThe hub inn, 21 Brauzeit, 9 pm, rain.\n## Who is here\nOtto Brenner wants the debt paid.\n" + "- a fact\n" * 120


class FakeClaude:
    """A Claude Code process: each prompt written to it gets what the test's script says."""
    def __init__(self, test, pid, resume):
        self.test, self.pid, self.resume = test, pid, resume
        self.sid = resume or f"new-{pid}"
        self.q, self.alive, self.prompts = queue.Queue(), True, []
        self.stdin = self
        self.stdout = iter(self.q.get, None)

    def write(self, line):
        prompt = json.loads(line)["message"]["content"]
        self.prompts.append(prompt)
        threading.Thread(target=self._answer, args=(prompt,), daemon=True).start()

    def _answer(self, prompt):
        for ev in self.test.script(self, prompt):
            if isinstance(ev, (int, float)):
                time.sleep(ev)
            elif self.alive:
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
REAL_WORKER = B.DM._worker
PATHS = ("LOG", "LOGDIR", "USAGE_LOG", "REFRESH_CONFIG", "WATCH_CONFIG", "LOCAL_CONFIG", "ALERT_LOG", "PROMPT_LOG",
         "SCREEN_LOG", "WHISPER_FILE", "HANDOVER_DIR", "SANDBOX_DIR")


def setUpModule():
    for name in PATHS + ("STATE_FILES", "NPCS", "NPCS_SANDBOX", "SCRIBE", "ENGINE"):
        _SAVED[name] = getattr(B, name)
    for name in PATHS:
        setattr(B, name, os.path.join(_TMP.name, os.path.basename(getattr(B, name))))
    B.STATE_FILES = {"campaign": os.path.join(_TMP.name, "state.json"), "tutorial": os.path.join(_TMP.name, "state-t.json")}
    B.SCRIBE = B.ENGINE = None
    _SAVED["Popen"], _SAVED["run"] = B.subprocess.Popen, B.subprocess.run
    _SAVED["_worker"] = B.DM._worker


def tearDownModule():
    for name, value in _SAVED.items():
        if name in ("Popen", "run"):
            setattr(B.subprocess, name, value)
        elif name == "_worker":
            B.DM._worker = value
        else:
            setattr(B, name, value)
    _TMP.cleanup()


class BridgeCase(unittest.TestCase):
    MODE = "tutorial"

    def setUp(self):
        for name in ("LOGDIR", "HANDOVER_DIR", "SANDBOX_DIR"):
            os.makedirs(getattr(B, name), exist_ok=True)
        for f in list(B.STATE_FILES.values()) + [B.USAGE_LOG, B.REFRESH_CONFIG, B.note_path("tutorial"), B.note_path("campaign")]:
            if os.path.exists(f):
                os.remove(f)
        for n in os.listdir(B.LOGDIR):
            if n.startswith(("refresh-", "handover-")):
                os.remove(os.path.join(B.LOGDIR, n))
        self.npcs = os.path.join(_TMP.name, "npcs")
        os.makedirs(self.npcs, exist_ok=True)
        with open(os.path.join(self.npcs, "otto-brenner.md"), "w", encoding="utf-8") as f:
            f.write("---\nname: Otto Brenner\naliases: [Otto]\nplace: hub inn\nmet: true\n---\n## Wants\nThe debt paid by Festag.\n")
        B.NPCS = B.NPCS_SANDBOX = N.Recall(self.npcs)
        B.TABLE.update(seen=time.time(), paused=False, scene="Hub", mode=None, combat=False)
        B.TABLEWATCH = RF.TableWatch()
        self.procs, self.killed = [], []
        self.script = self.default_script
        self.note_text = GOOD_NOTE

        def popen(cmd, **kw):
            kw.get("stderr") and kw["stderr"].close()
            resume = cmd[cmd.index("--resume") + 1] if "--resume" in cmd else None
            p = FakeClaude(self, 7000 + len(self.procs), resume)
            self.procs.append(p)
            return p

        def run(cmd, **kw):
            pid = int(cmd[-1])
            self.killed.append(pid)
            for p in self.procs:
                if p.pid == pid:
                    p.end()
        B.subprocess.Popen, B.subprocess.run = popen, run
        B.DM._worker = lambda dm: None                   # each test drives the turns itself, or starts REAL_WORKER
        self.d = B.DM(self.MODE)
        self.d._render_beats = lambda clip, beats: None
        self.d.play_beat = lambda i, b: None
        self.d.play_whole = lambda i: None
        self.history = [H("player", "[As Miri, played by Sable] I ask Otto about the debt.", time.time() - 300),
                        H("dm", "{Otto} \"Festag, or the dogs.\"\n\nWhat do you do?", time.time() - 290),
                        H("player", "psst, is he armed?", time.time() - 200, private=True, who="Sable (Miri)", by="u1"),
                        H("note", "The DM sent Miri a private note.", time.time() - 190, secret=True),
                        H("dm", "Otto polishes a tankard.", time.time() - 185)]
        self.d.state.update(session_id="old-sess", last_used=time.time() - 60, history=[dict(e) for e in self.history],
                            ctx=171_000, ctx_base=80_000,
                            whispers=[{"t": time.time() - 200, "dir": "in", "who": "Sable (Miri)", "pc": "Miri", "text": "psst, is he armed?"},
                                      {"t": time.time() - 190, "dir": "out", "to": ["Miri"], "text": "A knife in his boot."}])
        self.d._save()

    def tearDown(self):
        for p in self.procs:
            p.end()
        B.DM._worker = REAL_WORKER

    def default_script(self, proc, prompt):
        """The handover writes the note; a fresh process answers the start-up prompt; anything else gets a line."""
        if prompt.startswith("[Clock") and "[Handover." in prompt:
            with open(B.note_path(self.MODE), "w", encoding="utf-8") as f:
                f.write(self.note_text)
            return [said(proc.sid, "> (handover written)", 172_000, f"m-h-{proc.pid}"), result(proc.sid)]
        if "[Fresh conversation" in prompt:
            return [{"type": "system", "subtype": "init", "session_id": proc.sid},
                    said(proc.sid, "> (ready)", 82_000, f"m-s-{proc.pid}"), result(proc.sid)]
        return [said(proc.sid, "The rain keeps on. What do you do?", 90_000, f"m-{len(proc.prompts)}-{proc.pid}"), result(proc.sid)]

    def usage_lines(self):
        if not os.path.exists(B.USAGE_LOG):
            return []
        with open(B.USAGE_LOG, encoding="utf-8") as f:
            return [json.loads(l) for l in f if l.strip()]

    def records(self):
        return sorted(n for n in os.listdir(B.LOGDIR) if n.startswith("refresh-"))

    def assertUntouched(self, why):
        d = self.d
        self.assertEqual(d.state["session_id"], "old-sess", why)
        self.assertEqual([e["text"] for e in d.state["history"]], [e["text"] for e in self.history], why)
        self.assertEqual(len(self.procs), 1, why)                   # no fresh process was started
        self.assertTrue(self.procs[0].alive, why)                   # and the old one was not ended
        self.assertEqual(d.state["refresh_failures"], 1, why)
        self.assertEqual(d.prefix, [RF.NOT_REFRESHED], why)
        self.assertFalse(d.busy)
        self.assertIsNone(d.turn_kind)
        rec = d.last_refresh
        self.assertFalse(rec["ok"])


class Bridge(BridgeCase):
    # ----- a handover accepted
    def test_refresh_accepted(self):
        d = self.d
        d._refresh("quiet")
        self.assertEqual(len(self.procs), 2)
        old, new = self.procs
        self.assertEqual(old.resume, "old-sess")
        self.assertIn("[Handover.", old.prompts[0])
        self.assertIn("sandbox/handover.md", old.prompts[0])
        self.assertFalse(old.alive)                                   # the old process was ended
        self.assertIsNone(new.resume)                                 # a fresh conversation, not a resume
        self.assertEqual(d.state["session_id"], new.sid)
        start = new.prompts[0]
        for want in ("NOT a new session", "Do NOT give a recap", "## Who is here\nOtto Brenner wants the debt paid.",
                     "I ask Otto about the debt.", "Festag, or the dogs.", "PRIVATE from Sable (Miri) to the DM",
                     "you to Miri, privately: A knife in his boot.", "[Active cards, from the DM Helper", "Otto Brenner",
                     "sandbox/SANDBOX.md"):
            self.assertIn(want, start)
        # the panel history carries on, with one GM-only line and nothing a player could see
        h = d.state["history"]
        self.assertEqual([e["text"] for e in h[:-1]], [e["text"] for e in self.history])
        self.assertEqual((h[-1]["role"], h[-1]["secret"]), ("note", True))
        self.assertRegex(h[-1]["text"], r"^Fresh conversation at \d\d:\d\d, 172K down to 82K$")
        self.assertEqual(d.state["ctx_base"], d.state["ctx"])         # the next round counts from the fresh start
        self.assertEqual(d.state["refresh_failures"], 0)
        # records: the refresh, the note's copy, the token counts of both turns
        self.assertEqual(len(self.records()), 1)
        self.assertTrue(any(n.startswith("handover-tutorial-") for n in os.listdir(B.LOGDIR)))
        kinds = [l["kind"] for l in self.usage_lines()]
        self.assertEqual(kinds, ["handover", "startup", "refresh"])
        self.assertTrue(d.last_refresh["ok"])
        self.assertEqual(d.last_refresh["old_session"], "old-sess")
        self.assertFalse(d.busy)

    def test_an_asked_refresh_may_carry_fewer_exchanges(self):
        d = self.d
        self.assertEqual(d.ask_refresh(0), {"ok": True, "asked": True, "keep": 0})
        self.assertFalse(d.ask_refresh("3")["ok"])
        d._refresh("asked")
        start = self.procs[1].prompts[0]
        self.assertIn("## Who is here", start)                         # the note is all it has
        self.assertNotIn("I ask Otto about the debt.", start)
        self.assertIsNone(d.refresh_keep)                               # this once only

    def test_card_memory_starts_over(self):
        B.NPCS_SANDBOX.block(["Otto"])                                # handed in the old conversation
        self.assertIn("otto-brenner", B.NPCS_SANDBOX.handed)
        self.d._refresh("asked")
        start = self.procs[1].prompts[0]
        self.assertIn("[NPC cards, from the DM Helper", start)        # handed over again
        self.assertIn("The debt paid by Festag.", start)

    def test_a_fresh_start_carries_tonights_summaries_and_the_cards_the_exchanges_name(self):
        """World cards #114, the brief's PC step 4: the fresh conversation's start has tonight's scene summaries and
        the world cards named in the kept exchanges (and the note)."""
        world, scenes = os.path.join(B.SANDBOX_DIR, "world"), os.path.join(B.SANDBOX_DIR, "scenes")
        os.makedirs(world, exist_ok=True)
        with open(os.path.join(world, "the-dogs-debt.md"), "w", encoding="utf-8") as f:
            f.write("---\nname: The dogs' debt\nkind: lore\naliases: [the dogs]\nknown: true\n"
                    "about: What Otto's dogs are owed\n---\n## Truth\n- Otto owes the kennel master, not the reverse\n")
        night = WC.night_date([e["t"] for e in self.history])
        self.assertEqual(WC.file_scene(scenes, night, "At the hub inn: Miri asked Otto about the debt.\nHe set Festag."),
                         "ok")
        try:
            self.d._refresh("asked")
            start = self.procs[1].prompts[0]
            self.assertIn("[Tonight so far: your own scene summaries", start)
            self.assertIn("At the hub inn: Miri asked Otto about the debt.\nHe set Festag.", start)
            self.assertIn(WC.HEADER, start)                                 # "the dogs" in "Festag, or the dogs."
            self.assertIn("Otto owes the kennel master", start)
            self.assertIn("Card: sandbox\\world\\the-dogs-debt.md", start)
            self.assertLess(start.index("## Who is here"), start.index("[Tonight so far"))
            self.assertEqual(self.d.last_refresh["world_cards"], 1)
        finally:
            shutil.rmtree(world, ignore_errors=True)
            shutil.rmtree(scenes, ignore_errors=True)

    def test_status_while_refreshing(self):
        d = self.d
        d.turn_kind, d.busy = "handover", True
        self.assertFalse(d.snapshot()["busy"])                        # nobody sees a refresh...
        d.inbox.put(("player", "hello?"))
        s = d.snapshot()
        self.assertEqual((s["busy"], s["status"]), (True, "checking its notes"))   # ...unless they are waiting

    # ----- each way a handover fails leaves the conversation as it was
    def test_handover_error(self):
        self.script = lambda proc, prompt: [said(proc.sid, "oops", 172_000, "m1"), result(proc.sid, error=True, text="Overloaded")]
        self.d._refresh("quiet")
        self.assertUntouched("error")
        self.assertIn("error", self.d.last_refresh["failed"])

    def test_handover_timeout(self):
        with open(B.REFRESH_CONFIG, "w", encoding="utf-8") as f:
            json.dump({"handover_timeout_seconds": 0.3}, f)
        base = self.default_script
        self.script = lambda proc, prompt: [0.8] + base(proc, prompt)   # a good note, but too late
        self.d._refresh("quiet")
        self.assertUntouched("timeout")
        self.assertIn("longer than", self.d.last_refresh["failed"])

    def test_no_note(self):
        self.script = lambda proc, prompt: [said(proc.sid, "> (handover written)", 172_000, "m1"), result(proc.sid)]
        self.d._refresh("quiet")
        self.assertUntouched("no note")
        self.assertEqual(self.d.last_refresh["failed"], "no note was written")

    def test_short_note(self):
        self.note_text = "## Now\nThe inn."
        self.d._refresh("quiet")
        self.assertUntouched("short note")
        self.assertIn("too short", self.d.last_refresh["failed"])

    def test_note_path_unwritable(self):
        os.mkdir(B.note_path(self.MODE))                              # the PC test's switch: a folder where the note goes
        self.script = lambda proc, prompt: [said(proc.sid, "I could not write it.", 172_000, "m1"), result(proc.sid)]
        try:
            self.d._refresh("asked")
            self.assertUntouched("unwritable")
        finally:
            os.rmdir(B.note_path(self.MODE))

    def test_the_next_prompt_says_it_carries_on(self):
        self.script = lambda proc, prompt: [said(proc.sid, "ok", 172_000, "m1"), result(proc.sid)]
        self.d._refresh("quiet")
        p = self.d._compose("player", "We leave.", W.DEFAULTS)
        self.assertIn(RF.NOT_REFRESHED, p)
        self.assertNotIn(RF.NOT_REFRESHED, self.d._compose("player", "Again.", W.DEFAULTS))

    def test_stops_for_the_night_after_max_failures(self):
        self.script = lambda proc, prompt: [said(proc.sid, "ok", 172_000, "m1"), result(proc.sid)]
        self.d._refresh("quiet")
        self.d._refresh("quiet")
        self.assertEqual(self.d.state["refresh_failures"], 2)
        h = self.d.state["history"]
        self.assertTrue(h[-1]["text"].startswith("Fresh conversations are off for tonight"))
        self.assertTrue(h[-1]["secret"])
        f = self.d.facts()
        f.update(ctx=900_000, last_fail_t=0)
        self.assertIsNone(RF.decide(f, RF.DEFAULTS, time.time()))

    # ----- the fresh start fails: back to the old conversation
    def test_fallback_to_the_old_session(self):
        base = self.default_script

        def script(proc, prompt):
            if "[Fresh conversation" in prompt:
                return [{"type": "system", "subtype": "init", "session_id": proc.sid}, result(proc.sid, error=True, text="boom")]
            return base(proc, prompt)
        self.script = script
        d = self.d
        d._refresh("quiet")
        self.assertEqual(d.state["session_id"], "old-sess")
        self.assertEqual((d.state["ctx"], d.state["ctx_base"]), (172_000, 80_000))
        self.assertEqual(d.state["refresh_failures"], 1)
        self.assertFalse(self.procs[1].alive)
        self.assertEqual(d.last_refresh["startup"], "error")
        self.assertEqual([e["text"] for e in d.state["history"]], [e["text"] for e in self.history])
        d._start()                                                    # the next turn resumes the old one
        self.assertEqual(self.procs[-1].resume, "old-sess")

    # ----- a conversation that cannot be resumed
    def test_lost_conversation_starts_fresh_from_tonights_note(self):
        with open(B.note_path(self.MODE), "w", encoding="utf-8") as f:
            f.write(GOOD_NOTE)
        base = self.default_script

        def script(proc, prompt):
            if proc.resume:                                           # Claude Code's answer to a lost session
                return [{"type": "result", "subtype": "error_during_execution", "is_error": True, "num_turns": 0,
                         "session_id": proc.resume, "errors": [f"No conversation found with session ID: {proc.resume}"]}]
            return base(proc, prompt)
        self.script = script
        d = self.d
        d.say("[As Miri, played by Sable] I pay Otto.")
        threading.Thread(target=REAL_WORKER, args=(d,), daemon=True).start()
        for _ in range(100):
            if any(e["role"] == "dm" and e["text"].startswith("The rain") for e in d.state["history"]):
                break
            time.sleep(0.05)
        self.assertEqual(len(self.procs), 2)
        start, again = self.procs[1].prompts[:2]
        self.assertIn("could not be resumed", start)
        self.assertIn("Otto Brenner wants the debt paid.", start)     # tonight's note
        self.assertNotIn("I pay Otto.", start)                         # the unanswered message goes next, once
        self.assertIn("I pay Otto.", again)
        self.assertEqual(d.state["session_id"], self.procs[1].sid)
        self.assertFalse(any(e["role"] == "error" for e in d.state["history"]))
        self.assertTrue(any(e["role"] == "note" and "could not be picked up again" in e["text"] for e in d.state["history"]))

    def test_stale_note_never_handed_over(self):
        p = B.note_path(self.MODE)
        with open(p, "w", encoding="utf-8") as f:
            f.write(GOOD_NOTE)
        old = time.time() - (B.RESUME_HOURS + 1) * 3600
        os.utime(p, (old, old))
        d = self.d
        d.lost = True
        d._recover("player", "[Clock 01:00]\nHello", None, W.DEFAULTS)
        start = self.procs[0].prompts[0]
        self.assertIn("no handover note from tonight", start)
        self.assertNotIn("Otto Brenner wants the debt paid.", start)

    def test_new_night_archives_the_note(self):
        p = B.note_path(self.MODE)
        with open(p, "w", encoding="utf-8") as f:
            f.write(GOOD_NOTE)
        self.d.state["last_used"] = time.time() - 9 * 3600
        self.assertTrue(self.d.fresh_if_stale())
        self.assertFalse(os.path.exists(p))
        self.assertTrue(any(n.startswith("handover-tutorial-") and n.endswith("-archived.md") for n in os.listdir(B.LOGDIR)))

    # ----- the squeeze
    def test_squeeze_block_on_the_next_prompt(self):
        d = self.d
        B.NPCS_SANDBOX.block(["Otto"])
        d.turn_kind = "player"
        d.proc = proc = FakeClaude(self, 99, "old-sess")
        for ev in ({"type": "system", "subtype": "compact_boundary", "session_id": "old-sess",
                    "compact_metadata": {"trigger": "auto", "pre_tokens": 300_000}},
                   said("old-sess", "The fire dies down.", 60_000, "m9"), result("old-sess")):
            proc.q.put(json.dumps(ev) + "\n")
        proc.end()
        d._reader(proc)
        self.assertEqual(B.NPCS_SANDBOX.handed, {})                    # cards are handed over again
        self.assertEqual(d.state["ctx_base"], d.state["ctx"])        # the squeezed conversation counts from here
        d.say("[As Miri, played by Sable] I stand up.")
        p = d._compose("player", d.inbox.get_nowait()[1], W.DEFAULTS)
        self.assertIn("Your conversation was just squeezed", p)
        self.assertIn("sandbox/SANDBOX.md", p)
        self.assertIn("Festag, or the dogs.", p)
        self.assertEqual(p.count("I stand up."), 1)                   # the message itself, not also as an exchange
        self.assertNotIn("just squeezed", d._compose("player", "next", W.DEFAULTS))
        self.assertEqual([l["kind"] for l in self.usage_lines()], ["squeeze", "player"])

    # ----- what a reply means, and when the bridge queues a refresh
    def test_roll_pending_and_fight_end(self):
        d = self.d
        d._read_reply("The lock is old.\n> Test for Miri: Sleight of Hand, Hard (-20)")
        self.assertTrue(d.roll_pending)
        d._read_reply("> (quiet)")
        self.assertTrue(d.roll_pending)                               # nothing new asked: still open
        d.say("Miri rolled Sleight of Hand: 12 against 30", "roll")
        self.assertFalse(d.roll_pending)
        d._read_reply("The last one runs.\n> Combat: end")
        self.assertIn("fight end", d.seams)

    def test_a_fight_the_dm_started_blocks_until_the_table_reports(self):
        d = self.d                                                    # watch.js not reloaded yet: no combat in its posts
        self.assertFalse(B.TABLEWATCH.combat_known)
        d._read_reply("Steel comes out.\n> Combat: start Bandit")
        d.say("[Roll made in Foundry] Combat started. Initiative order: Miri, Bandit.", "roll")
        self.assertFalse(d.roll_pending)
        self.assertTrue(d.facts()["fight"])
        self.assertIn("a fight is on", RF.blocks(d.facts(), time.time()))
        d._read_reply("The bandit drops.\n> Combat: end")
        self.assertFalse(d.facts()["fight"])
        d._read_reply("Steel comes out.\n> Combat: start Bandit")
        B.TABLEWATCH.update({"scene": "Hub", "mode": self.MODE, "combat": False})   # the table's word wins once known
        self.assertFalse(d.facts()["fight"])

    def test_tick_queues_a_handover_at_a_seam(self):
        d = self.d
        rc = dict(RF.DEFAULTS)
        d.sched.last_activity = d.sched.last_reply_end = time.time() - 200
        B.TABLE["mode"] = self.MODE
        B.TABLEWATCH.update({"scene": "Hub", "mode": self.MODE, "combat": True})
        d.tick(time.time(), W.DEFAULTS, rc)
        self.assertTrue(d.inbox.empty())                              # a fight is on
        B.TABLEWATCH.update({"scene": "Hub", "mode": self.MODE, "combat": False})
        d.tick(time.time(), W.DEFAULTS, rc)
        self.assertEqual(d.inbox.get_nowait(), ("handover", "quiet"))

    def test_no_refresh_after_a_restart_or_on_an_earlier_nights_conversation(self):
        d = self.d
        d.state["ctx"], d.state["ctx_base"] = 300_000, 80_000          # grown, from the state file
        d.sched = W.AlertScheduler()                                   # a bridge just started: no activity yet
        self.assertFalse(d.refresh_due(time.time(), dict(RF.DEFAULTS)))
        d.sched.activity(time.time() - 60)
        d.state["last_used"] = time.time() - (B.RESUME_HOURS + 1) * 3600
        self.assertFalse(d.refresh_due(time.time(), dict(RF.DEFAULTS)))
        self.assertFalse(d.ask_refresh()["ok"])
        d.state["last_used"] = time.time()
        self.assertTrue(d.ask_refresh()["ok"])
        d.state["last_used"] = time.time() - (B.RESUME_HOURS + 1) * 3600
        self.assertTrue(d.fresh_if_stale())
        self.assertFalse(d.refresh_asked)                              # the new night's conversation is not refreshed

    def test_asked_refresh(self):
        d = self.d
        self.assertEqual(d.ask_refresh(), {"ok": True, "asked": True})
        d.state["ctx"] = 90_000                                       # hardly grown
        d.tick(time.time(), W.DEFAULTS, dict(RF.DEFAULTS))
        self.assertEqual(d.inbox.get_nowait(), ("handover", "asked"))
        self.assertFalse(d.refresh_asked)
        d.state["session_id"] = None
        self.assertFalse(d.ask_refresh()["ok"])

    def test_observe_hands_out_seams_and_the_table_mode(self):
        saved = dict(B.DMS)
        B.DMS.clear()
        B.DMS[self.MODE] = self.d
        try:
            B.observe({"events": [], "state": {"scene": "Hub", "space": "sandbox", "combat": False, "worldTime": 0}})
            self.assertEqual(B.TABLE["mode"], "tutorial")
            B.observe({"events": [], "state": {"scene": "Cave", "mode": "tutorial", "combat": False, "worldTime": 0}})
            self.assertIn("scene change", self.d.seams)
        finally:
            B.DMS.clear()
            B.DMS.update(saved)

    def test_usage_line_per_turn(self):
        d = self.d
        d.turn_kind = "player"
        d.meter.feed(said("old-sess", "a", 175_000, "x1"))
        d._metered(result("old-sess"))
        line = self.usage_lines()[-1]
        self.assertEqual((line["mode"], line["kind"], line["requests"], line["ctx"], line["session"]),
                         ("tutorial", "player", 1, 175_000, "old-sess"))
        self.assertEqual(d.state["ctx"], 175_000)
        self.assertEqual(d.state["ctx_base"], 80_000)


class CampaignNudges(BridgeCase):
    """A mode's alert and quiet turns fire only while the table's active scene belongs to that mode."""
    MODE = "campaign"

    def test_no_campaign_nudge_while_the_table_is_in_the_sandbox(self):
        d = self.d
        d.state["ctx"] = d.state["ctx_base"] = 80_000                 # no refresh due: only the nudge is in question
        c = dict(W.DEFAULTS, quiet_minutes=5)
        d.sched.activity(time.time() - 600)
        d.sched.last_reply_end = time.time() - 600
        B.TABLE.update(mode="tutorial", seen=time.time())
        d.tick(time.time(), c, dict(RF.DEFAULTS))
        self.assertTrue(d.inbox.empty())
        d.sched.add(["Watch \"cellar\" tripped."], time.time() - 10)
        d.tick(time.time(), c, dict(RF.DEFAULTS))
        self.assertTrue(d.inbox.empty())                              # alerts wait too (they ride along later)
        B.TABLE["mode"] = "campaign"
        d.tick(time.time(), c, dict(RF.DEFAULTS))
        self.assertEqual(d.inbox.get_nowait()[0], "alert")

    def test_no_campaign_refresh_while_the_table_is_in_the_sandbox(self):
        d = self.d
        d.state["ctx"], d.state["ctx_base"] = 300_000, 80_000          # far past the hard line
        d.sched.activity(time.time() - 60)
        B.TABLE.update(mode="tutorial", seen=time.time())
        self.assertFalse(d.refresh_due(time.time(), dict(RF.DEFAULTS)))
        self.assertTrue(d.inbox.empty())
        B.TABLE["mode"] = "campaign"
        self.assertTrue(d.refresh_due(time.time(), dict(RF.DEFAULTS)))
        self.assertEqual(d.inbox.get_nowait(), ("handover", "hard line"))

    def test_campaign_note_path(self):
        self.d._refresh("asked")
        self.assertIn("panel/handover/campaign.md", self.procs[0].prompts[0])
        self.assertIn("campaign-arc.md", self.procs[1].prompts[0])



class ToneLine(BridgeCase):
    """The Tone line (tone.py, world cards #114 Build 2): the start-up prompt of a fresh conversation ends with it, the
    handover prompt never carries it."""

    def setUp(self):
        super().setUp()
        self.saved_tone = B.TONE
        B.TONE = TN.Tone(os.path.join(_TMP.name, "tone.json"))
        B.TONE_SEEN.clear()
        B.tone_post({"mode": self.MODE, "text": "Bleak, wet and afraid", "user": "Dustin", "gm": True})

    def tearDown(self):
        B.tone_post({"mode": self.MODE, "clear": True, "user": "Dustin", "gm": True})
        B.TONE = self.saved_tone
        B.TONE_SEEN.clear()
        super().tearDown()

    def test_the_start_up_prompt_carries_it_and_the_handover_never(self):
        self.d._refresh("quiet")
        old, new = self.procs
        self.assertNotIn(TN.HEAD, old.prompts[0])
        self.assertTrue(new.prompts[0].endswith(TN.line_for("Bleak, wet and afraid")))
        seen = B.TONE_SEEN[self.MODE]
        self.assertFalse(seen["handover"]["tone"])
        self.assertTrue(seen["startup"]["tone"])

if __name__ == "__main__":
    unittest.main()
