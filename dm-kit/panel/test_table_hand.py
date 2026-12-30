"""Unit tests for the table hand (2026-11-21, brief project-files/briefs/haiku-small-jobs.md, issue #34).
The Haiku call is a fake; nothing is started, nothing on this PC is changed.
  python -m unittest test_table_hand -v      (from the panel folder)"""
import json, os, queue, shutil, subprocess, sys, tempfile, threading, time, types, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.modules.setdefault("voice", types.ModuleType("voice"))   # the bridge's voice is not needed here
import table_hand as TH  # noqa: E402
import watch as W  # noqa: E402
import scribe as S  # noqa: E402
import bridge  # noqa: E402

LIB = {"score": {
    "cues": {"terror": {"kind": "foe", "says": "skaven, orcs, goblins"}, "rite": {"kind": "story", "says": "a cult at its rite"},
             "battle": {"kind": "fight", "says": "a fight with human foes"}, "court": {"kind": "place", "says": "among nobles"},
             "dread": {"kind": "story", "says": "something is wrong and no foe has a name yet"},
             "sorrow": {"kind": "story", "says": "a death, a loss"}},
    "foes": {"terror": ["skaven", "goblin"], "battle": ["bandit", "thug"]}}}
CUES, WORDS = TH.cue_menu(LIB)


class FakeHand(TH.Hand):
    """A Hand whose call answers from a list (or a function), with its logs in a temp folder."""

    def __init__(self, tmp, answers=None, **kw):
        self.answers = list(answers or [])
        self.prompts = []

        def run(system, prompt, timeout):
            self.prompts.append((system, prompt, timeout))
            a = self.answers.pop(0) if self.answers else "NUDGE"
            if isinstance(a, BaseException):
                raise a
            return a, {"type": "result", "usage": {"input_tokens": 3, "cache_creation_input_tokens": 1700, "output_tokens": 5}}
        super().__init__(config_path=os.path.join(tmp, "hand-config.json"), usage_log=os.path.join(tmp, "usage.jsonl"),
                         hand_log=os.path.join(tmp, "hand.log"), run=run, **kw)

    def set(self, **kw):
        c = self.cfg()
        c.update(kw)
        with open(self.config_path, "w", encoding="utf-8") as f:
            json.dump(c, f)


class FakeDM(bridge.DM):
    """A DM with no Claude process, worker thread or saved state (as test_scribe's)."""

    def __init__(self, mode="campaign"):
        self.mode = mode
        self.state = {"session_id": "s1", "history": [], "last_used": time.time()}
        self.lock, self.ev_lock = threading.RLock(), threading.Lock()
        self.events, self.spans, self.turn_alerts, self.recent_chat = [], [], [], []
        self.sched = W.AlertScheduler()
        self.inbox = queue.Queue()
        self.busy = False
        self.turn_kind = self.turn_whisper = None
        self.ready = types.SimpleNamespace(tick=lambda now: [], cur=None)

    def add(self, role, text, **extra):
        e = {"role": role, "text": text, "t": time.time(), **extra}
        self.state["history"].append(e)
        return e


class Case(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.saved = {k: getattr(bridge, k) for k in ("HAND", "ALERT_LOG", "LOG", "SCREEN_LOG", "HAND_STATE", "CHORES",
                                                      "MUSIC_LIBRARY", "TABLE", "WATCH_CONFIG", "ENGINE", "SCRIBE", "DMS")}
        bridge.ALERT_LOG = os.path.join(self.tmp, "alerts.log")
        bridge.LOG = os.path.join(self.tmp, "bridge.log")
        bridge.SCREEN_LOG = os.path.join(self.tmp, "screen.log")
        bridge.WATCH_CONFIG = os.path.join(self.tmp, "watch-config.json")
        bridge.HAND_STATE = {}
        bridge.CHORES = TH.Chores()
        bridge.TABLE = {"seen": time.time(), "paused": False, "scene": "Inn", "mode": None, "combat": False}
        lib = os.path.join(self.tmp, "music-library.json")
        with open(lib, "w", encoding="utf-8") as f:
            json.dump(LIB, f)
        bridge.MUSIC_LIBRARY = lib
        self.hand = FakeHand(self.tmp)
        bridge.HAND = self.hand

    def tearDown(self):
        for k, v in self.saved.items():
            setattr(bridge, k, v)
        shutil.rmtree(self.tmp, ignore_errors=True)

    def read(self, name):
        try:
            with open(os.path.join(self.tmp, name), encoding="utf-8") as f:
                return f.read()
        except FileNotFoundError:
            return ""


# ---------- the call itself ----------
class Call(Case):
    def test_env_drops_a_claude_code_sessions_own_variables(self):
        # a bridge or a test started from inside a Claude Code session: its Haiku must start as from Start Malus
        # (on 2026-11-22 the gate took about 3 s a verdict with them, about 1 s without)
        env = TH.child_env({"CLAUDECODE": "1", "CLAUDE_CODE_ENTRYPOINT": "cli", "claude_code_sse_port": "1", "PATH": "p"})
        self.assertEqual(env["PATH"], "p")
        self.assertFalse([k for k in env if k == "CLAUDECODE" or k.upper().startswith("CLAUDE_CODE_")])
        for k, v in TH.ENV.items():
            self.assertEqual(env[k], v)

    def test_command_has_no_tools_no_mcp_no_session(self):
        cmd = TH.claude_cmd("claude", "SYS", flags=set())
        self.assertEqual(cmd[cmd.index("--model") + 1], "claude-haiku-5-5")
        self.assertEqual(cmd[cmd.index("--tools") + 1], "")
        for f in ("--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence", "-p"):
            self.assertIn(f, cmd)
        self.assertEqual(cmd[cmd.index("--system-prompt") + 1], "SYS")
        self.assertNotIn("--safe-mode", cmd)
        new = TH.claude_cmd("claude", "SYS", flags={"--safe-mode", "--restricted", "--effort"})
        self.assertIn("--safe-mode", new)
        self.assertIn("--restricted", new)
        self.assertEqual(new[new.index("--effort") + 1], "low")

    def test_a_call_tells_how_much_of_the_plan_is_used_when_it_answers_and_when_it_fails(self):
        limit = {"type": "rate_limit_event", "rate_limit_info": {"status": "allowed", "rateLimitType": "five_hour"}}

        def run(result):
            return lambda cmd, **kw: types.SimpleNamespace(stdout="" if "--help" in cmd else "".join(
                json.dumps(e) + "\n" for e in ({"type": "system"}, limit, result)), stderr="", returncode=0)
        heard = []
        ans, _ = TH.run_claude("SYS", "hello", 20, exe="f1", folder=self.tmp, heard=heard.append,
                               run=run({"type": "result", "result": "READY"}))
        self.assertEqual((ans, heard), ("READY", [limit["rate_limit_info"]]))
        with self.assertRaises(RuntimeError):
            TH.run_claude("SYS", "hello", 20, exe="f1", folder=self.tmp, heard=heard.append,
                          run=run({"type": "result", "is_error": True, "result": "limit"}))
        self.assertEqual(len(heard), 2)

    def test_run_claude_reads_the_last_json_line(self):
        calls = []

        def run(cmd, **kw):
            calls.append((cmd, kw))
            if "--help" in cmd:
                return types.SimpleNamespace(stdout="  --safe-mode  x\n  --effort <l>\n", stderr="", returncode=0)
            return types.SimpleNamespace(stdout='noise\n{"type":"result","result":" QUIET \\n","usage":{}}\n', stderr="", returncode=0)
        TH._FLAGS.clear()
        ans, ev = TH.run_claude("SYS", "hello", 20, exe="fake-claude", folder=os.path.join(self.tmp, "hand"), run=run)
        self.assertEqual(ans, "QUIET")
        cmd, kw = calls[-1]
        self.assertIn("--safe-mode", cmd)
        self.assertEqual(kw["input"], "hello")
        self.assertEqual(kw["cwd"], os.path.join(self.tmp, "hand"))
        self.assertTrue(os.path.isdir(os.path.join(self.tmp, "hand")), "the empty folder is made")

        def bad(cmd, **kw):
            if "--help" in cmd:
                return types.SimpleNamespace(stdout="", stderr="", returncode=0)
            return types.SimpleNamespace(stdout='{"type":"result","is_error":true,"result":"limit"}', stderr="", returncode=1)
        with self.assertRaises(RuntimeError):
            TH.run_claude("SYS", "hello", 20, exe="fake-2", folder=self.tmp, run=bad)

    def test_ask_logs_usage_and_hand_log(self):
        self.hand.answers = ["QUIET"]
        ans, secs = self.hand.ask("quiet", "the prompt", mode="tutorial")
        self.assertEqual(ans, "QUIET")
        rec = json.loads(self.read("usage.jsonl").splitlines()[-1])
        self.assertEqual((rec["kind"], rec["mode"], rec["model"]), ("hand:quiet", "tutorial", "claude-haiku-5-5"))
        self.assertEqual(rec["cache_write"], 1700)
        self.assertEqual(rec["answer"], "QUIET")
        self.assertIn("Answer with exactly one word", self.hand.prompts[0][0], "the job file is the system prompt")

    def test_failure_and_timeout_are_no_answer(self):
        self.hand.answers = [RuntimeError("boom"), subprocess.TimeoutExpired("claude", 20)]
        self.assertEqual(self.hand.ask("quiet", "p")[0], None)
        self.assertEqual(self.hand.ask("quiet", "p")[0], None)
        lines = [json.loads(l) for l in self.read("usage.jsonl").splitlines()]
        self.assertIn("boom", lines[0]["failed"])
        self.assertIn("slower than 20 s", lines[1]["failed"])

    def test_switches(self):
        self.hand.set(quiet_check=False)
        self.assertEqual(self.hand.ask("quiet", "p"), (None, None))
        self.assertEqual(self.hand.prompts, [])
        self.hand.set(quiet_check=True, on=False)
        self.assertFalse(self.hand.wants("quiet"))
        self.assertEqual(self.hand.ask("test", "p", system="X", force=True)[0], "NUDGE", "a test call runs even when off")
        self.hand.set(on=True, music=False, names=False)
        self.assertFalse(self.hand.wants("reply"))
        self.hand.set(names=True)
        self.assertTrue(self.hand.wants("reply"))

    def test_hourly_cap(self):
        capped = []
        self.hand.on_cap = lambda mode, n: capped.append((mode, n))
        self.hand.set(max_calls_per_hour=2)
        self.assertIsNotNone(self.hand.ask("quiet", "p")[0])
        self.assertIsNotNone(self.hand.ask("quiet", "p")[0])
        self.assertIsNone(self.hand.ask("quiet", "p")[0])
        self.assertIsNone(self.hand.ask("quiet", "p")[0])
        self.assertEqual(capped, [("campaign", 2)], "the GM panel is told once")
        self.assertEqual(len(self.hand.prompts), 2)
        self.hand.hour = "an earlier hour"                  # the hour turns
        self.assertIsNotNone(self.hand.ask("quiet", "p")[0])

    def test_config_keeps_defaults_for_bad_values(self):
        p = os.path.join(self.tmp, "c.json")
        with open(p, "w") as f:
            json.dump({"on": "yes", "timeout_seconds": 12, "max_calls_per_hour": 99.0, "nope": 1}, f)
        c = TH.load_config(p)
        self.assertEqual((c["on"], c["timeout_seconds"], c["max_calls_per_hour"]), (True, 12, 99))
        self.assertNotIn("nope", c)
        fresh = os.path.join(self.tmp, "new.json")
        self.assertEqual(TH.load_config(fresh), TH.DEFAULTS)
        self.assertTrue(os.path.exists(fresh), "made with the defaults")


# ---------- what it reads ----------
HISTORY = [
    {"role": "player", "text": "[As Miri, played by Sable] I watch the door."},
    {"role": "player", "text": "Is the innkeeper lying?", "private": True, "who": "Sable (Miri)"},
    {"role": "note", "text": "The DM sent Miri a private note.", "secret": True},
    {"role": "error", "text": "The DM couldn't answer"},
    {"role": "roll", "text": "Miri rolled Perception: 23 against 45, +2 SL, Success."},
    {"role": "dm", "text": "Rain drums on the shutters.\n\n{Otto/m} \"We're full, I said.\"\n\nMiri, what do you do?"},
]


class Reading(Case):
    def test_quiet_prompt_holds_only_public_lines(self):
        p = TH.quiet_prompt(HISTORY, 5, held_chat=[("Ana", "brb, drinks")])
        self.assertIn("Player: [As Miri, played by Sable] I watch the door.", p)
        self.assertIn("Roll: Miri rolled Perception", p)
        self.assertIn('DM: Rain drums on the shutters. Otto: "We\'re full, I said." Miri, what do you do?', p)
        self.assertNotIn("innkeeper lying", p)
        self.assertNotIn("private note", p)
        self.assertNotIn("couldn't answer", p)
        self.assertIn("- Ana: brb, drinks", p)
        self.assertIn("ended by asking: Miri, what do you do?", p)
        self.assertIn("quiet for 5 minutes", p)

    def test_an_opposed_tests_hidden_side_is_the_dms_alone(self):
        # tests by code #90 Build 2: "hidden" on the line keeps the NPC's numbers and the outcome from the table
        mine = "Miri rolled Stealth: 22 against 45, +2 SL, Success."
        hidden = (mine + "\n[Opposed Test, Core p. 153: code rolled the watchman's Perception 38: rolled 51, -1 SL, Failure "
                  "(hidden: the Claude login's alone; never read its numbers out). Miri wins by 3 SL.]")
        self.assertEqual(TH.line_of({"role": "roll", "text": hidden}), "Roll: " + mine)
        shown = mine + "\n[Opposed Test, Core p. 153: code rolled Orc Boss's Cool 41: rolled 27, +1 SL, Success (in the open).]"
        self.assertIn("Orc Boss", TH.line_of({"role": "roll", "text": shown}))
        eng = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "voice", "foundry-module", "malus-narrator",
                                 "tests-engine.js"), encoding="utf-8").read()
        self.assertIn(f'export const OPPOSED_BY_CODE = "{TH.OPPOSED_BY_CODE.lstrip()}";', eng, "the same words as the engine writes")
        self.assertIn(f'export const HIDDEN_SIDE = "{TH.HIDDEN_SIDE}";', eng)

    def test_a_fight_line_is_the_dms_alone(self):
        # fights by code (malus-narrator/fight.js) tells the DM an NPC's Wounds: GM logins see it, players don't
        fight = {"role": "roll", "text": "[Fight, from the DM Helper. Worked out and applied by code: do not apply "
                                         "anything yourself.] Bandit 2 Wounds 12 -> 4."}
        self.assertTrue(TH.dm_only(fight))
        self.assertFalse(TH.dm_only({"role": "roll", "text": "Miri rolled Perception: 23 against 45."}))
        self.assertNotIn("Bandit 2 Wounds", TH.quiet_prompt(HISTORY + [fight], 5))

    def test_lines_are_cut_and_only_the_last_eight(self):
        hist = [{"role": "player", "text": f"line {i} " + "x" * 400} for i in range(12)]
        p = TH.quiet_prompt(hist, 5)
        self.assertNotIn("line 3 ", p)
        self.assertIn("line 4 ", p)
        self.assertIn("x" * 290 + "...", p)
        self.assertNotIn("x" * 301, p)
        self.assertIn("did not end on a question", p)

    def test_menu_quiet(self):
        for ans, want in (("QUIET", "QUIET"), ("nudge", "NUDGE"), (" **QUIET**. ", "QUIET"), ("Quiet\n", "QUIET"),
                          ("NUDGE: the scene is slack", None), ("I think QUIET", None), ("", None), (None, None)):
            self.assertEqual(TH.parse_quiet(ans), want, ans)

    def test_cue_menu_is_story_and_foe_cues_with_foe_words(self):
        self.assertEqual(set(CUES), {"terror", "rite", "dread", "sorrow"})
        self.assertEqual(WORDS, {"skaven": "terror", "goblin": "terror"}, "a fight cue's foes are the fight's")

    def test_render_and_said_text(self):
        t = '{Rolf/m} "You took your time." The hooded man waits.'
        self.assertEqual(TH.render_public(t), 'Rolf: "You took your time." The hooded man waits.')
        self.assertNotIn("Rolf", TH.said_text(t))

    def test_reply_prompt(self):
        p = TH.reply_prompt(["[As Miri] Who are you?"], '{Rolf} "Name\'s Rolf."', "Earlier text", CUES, WORDS,
                            "dread (story, named by the game)", ["Hooded man", "Innkeeper"])
        for part in ("- [As Miri] Who are you?", 'Rolf: "Name\'s Rolf."', "- dread: something is wrong", "Foe words: goblin, skaven",
                     "Music playing now: dread", "- Hooded man", "- Innkeeper", "Before that, for context:"):
            self.assertIn(part, p)
        self.assertNotIn("battle", p)
        q = TH.reply_prompt([], "x", "", CUES, WORDS, None, [], music=False)
        self.assertIn("answer music: none", q)
        self.assertIn("answer met: none", q)
        self.assertIn("spoke unprompted", q)
        long = TH.reply_prompt([], "A" * 3000 + "END", "", CUES, WORDS, None, [])
        self.assertIn("END", long)
        self.assertNotIn("A" * 1501, long)


class ReplyMenu(Case):
    TOK = ["Hooded man", "Innkeeper", "Guard", "Guard"]

    def parse(self, ans, reply='The hooded man nods. "Name\'s Rolf." Otto the innkeeper scowls.', **kw):
        return TH.parse_reply(ans, CUES, WORDS, self.TOK, reply, **kw)

    def test_each_menu_line(self):
        self.assertEqual(self.parse("music: cue dread")["music"], ("cue", "dread"))
        self.assertEqual(self.parse("music: foe Goblin")["music"], ("foe", "goblin"))
        self.assertEqual(self.parse("music: end")["music"], ("end",))
        self.assertEqual(self.parse("music: none\nmet: none"), {"music": None, "met": [], "off": 0})
        self.assertEqual(self.parse("music: none\nmet: Hooded man | Rolf")["met"], [("Hooded man", "Rolf")])
        self.assertEqual(self.parse("met: hooded man | Rolf\nmet: Innkeeper | Otto")["met"],
                         [("Hooded man", "Rolf"), ("Innkeeper", "Otto")], "the token as listed")

    def test_off_the_menu_does_nothing_and_is_counted(self):
        g = self.parse("music: cue battle\nmusic: foe bandit\nPlay something dark\nmet: Stranger | Rolf")
        self.assertEqual((g["music"], g["met"], g["off"]), (None, [], 4))
        g = self.parse("music: cue dread\nmusic: cue sorrow")
        self.assertEqual((g["music"], g["off"]), (("cue", "dread"), 1), "one music line only")

    def test_met_needs_one_token_and_the_name_in_the_text(self):
        self.assertEqual(self.parse("met: Guard | Rolf")["met"], [], "two tokens answer to Guard")
        self.assertEqual(self.parse("met: Hooded man | Brandt")["met"], [], "Brandt was never said")
        self.assertEqual(self.parse("met: Hooded man | Rolf", reply='{Rolf} "You took your time."')["met"], [],
                         "a name only in the speaker label isn't told")
        self.assertEqual(self.parse("met: Hooded man | Hooded man")["met"], [])
        three = self.parse("met: Hooded man | Rolf\nmet: Innkeeper | Otto\nmet: Hooded man | Rolf\nmet: Innkeeper | Otto",
                           reply="Rolf and Otto")
        self.assertEqual(len(three["met"]), 2)

    def test_halves_switched_off(self):
        self.assertIsNone(self.parse("music: cue dread", music=False)["music"])
        self.assertEqual(self.parse("met: Hooded man | Rolf", names=False)["met"], [])
        self.assertEqual(self.parse(None), {"music": None, "met": [], "off": 0})


class Skips(Case):
    def test_each_skip_case(self):
        c = dict(TH.DEFAULTS)
        self.assertIsNone(TH.reply_skip("The rain.", "player", None, False, c))
        self.assertEqual(TH.reply_skip("The rain.", "handover", None, False, c), "a handover turn")
        self.assertEqual(TH.reply_skip("The rain.", "startup", None, False, c), "a startup turn")
        self.assertEqual(TH.reply_skip("The rain.", "raw", "Miri", False, c), "a whisper exchange")
        self.assertEqual(TH.reply_skip("The rain.", "player", None, True, c), "a fight is on")
        self.assertEqual(TH.reply_skip("> (OOC) Dodge is free.\n> Core p. 163", "player", None, False, c), "only > lines")
        self.assertEqual(TH.reply_skip("The rain.", "player", None, False, dict(c, music=False, names=False)),
                         "music and names are switched off")


# ---------- the bridge: the quiet check ----------
class QuietCheck(Case):
    def dm(self):
        d = FakeDM()
        for e in HISTORY:
            d.state["history"].append(dict(e, t=time.time()))
        return d

    def check(self, d, answers):
        self.hand.answers = list(answers)
        prev = d.sched.last_turn
        d.sched.fired("quiet", time.time())
        d.quiet_checking = True
        d.quiet_check(time.time() - 0.01, dict(W.DEFAULTS), prev)
        self.assertFalse(d.quiet_checking)

    def test_quiet_queues_no_turn(self):
        d = self.dm()
        self.check(d, ["QUIET"])
        self.assertTrue(d.inbox.empty())
        self.assertIn("campaign: quiet-table check: QUIET, no turn", self.read("alerts.log"))
        self.assertIn("campaign quiet: QUIET -> no turn", self.read("hand.log"))
        self.assertLess(d.sched.last_turn, 0, "no turn was sent, so alerts aren't held back")
        self.assertNotIn("innkeeper lying", self.hand.prompts[0][1], "the prompt holds no private line")

    def test_nudge_error_timeout_and_garbage_queue_todays_turn(self):
        for answers in (["NUDGE"], [RuntimeError("x")], [subprocess.TimeoutExpired("c", 20)], ["banana"]):
            d = self.dm()
            self.check(d, answers)
            self.assertEqual(d.inbox.get_nowait(), ("quiet", ""), answers)
        self.assertIn("quiet-table check: NUDGE, the DM gets the nudge", self.read("alerts.log"))
        self.assertIn("quiet-table check: no answer, the DM gets the nudge", self.read("alerts.log"))
        self.assertIn("quiet-table check: off the menu, the DM gets the nudge", self.read("alerts.log"))

    def test_a_player_who_types_meanwhile_gets_no_nudge(self):
        d = self.dm()
        self.hand.answers = ["NUDGE"]
        t0 = time.time() - 5
        d.sched.activity(time.time())
        d.quiet_check(t0, dict(W.DEFAULTS), -1e18)
        self.assertTrue(d.inbox.empty())
        self.assertIn("the table woke meanwhile", self.read("alerts.log"))

    def test_tick_asks_the_hand_first_and_only_once_in_five_minutes(self):
        d = self.dm()
        d.sched.activity(time.time() - 301)
        d.sched.last_reply_end = time.time() - 301
        c = dict(W.DEFAULTS, quiet_minutes=5)
        rc = dict(bridge.RF.DEFAULTS, on=False)
        started = []
        orig = bridge.threading.Thread

        class T:
            def __init__(self, target=None, args=(), daemon=None):
                started.append(args)
                self.target, self.args = target, args

            def start(self):
                self.target(*self.args)
        bridge.threading.Thread = T
        try:
            self.hand.answers = ["QUIET"]
            d.tick(time.time(), c, rc)
            d.tick(time.time(), c, rc)
        finally:
            bridge.threading.Thread = orig
        self.assertEqual(len(started), 1, "the next look is five minutes away")
        self.assertTrue(d.inbox.empty())

    def lull(self, d, minutes):
        """The table silent for so long, and this silence looked at once already when it is over the first five minutes."""
        t = time.time() - minutes * 60
        d.sched.activity(t)
        d.sched.last_reply_end = t
        if minutes > 5:
            d.sched.fired("quiet", t + 300)
            d.sched.look_again(t + 300)

    def test_quiet_looks_again_later_and_says_how_long_it_has_been(self):
        d = self.dm()
        d.state["history"].append({"role": "dm", "text": "The rain keeps on.", "t": time.time()})
        self.lull(d, 5)
        self.check(d, ["QUIET"])
        self.assertTrue(d.sched.quiet_armed, "looked at again")
        self.assertIsNone(d.sched.decide(time.time() + 290, dict(W.DEFAULTS), True, True, False, True))
        self.assertEqual(d.sched.decide(time.time() + 301, dict(W.DEFAULTS), True, True, False, True), "quiet")
        self.lull(d, 11)
        self.check(d, ["QUIET"])
        self.assertIn("quiet for 11 minutes", self.hand.prompts[-1][1])
        self.assertIn("You looked at this silence before and left it alone", self.hand.prompts[-1][1])

    def test_a_question_ten_minutes_without_an_answer_is_asked_again(self):
        d = self.dm()
        d.state["history"].append({"role": "dm", "text": "The rain keeps on.\n\nMiri, what do you do?", "t": time.time()})
        self.lull(d, 11)
        d.tick(time.time(), dict(W.DEFAULTS), dict(bridge.RF.DEFAULTS, on=False))
        kind, text = d.inbox.get_nowait()
        self.assertEqual(kind, "quiet")
        self.assertIn('no answer: "Miri, what do you do?"', text)
        self.assertIn("for 11 minutes", text)
        self.assertEqual(self.hand.prompts, [], "nobody is asked whether it is quiet")
        self.assertFalse(d.sched.quiet_armed, "one nudge a silence")

    def test_a_question_left_while_the_players_talk_is_the_hands_to_judge(self):
        d = self.dm()
        d.state["history"].append({"role": "dm", "text": "Miri, what do you do?", "t": time.time()})
        d.events.append({"kind": "chat", "author": "Ana", "text": "brb, food is here", "t": time.time()})
        self.lull(d, 11)
        self.check(d, ["QUIET"])
        self.assertTrue(d.inbox.empty())
        self.assertEqual(len(self.hand.prompts), 1)

    def test_a_silent_fight_nudges_the_one_whose_turn_it_is(self):
        rc = dict(bridge.RF.DEFAULTS, on=False)
        for fight, want in (({"round": 2, "turn": "Miri", "pc": True, "next": "Bandit", "nextPC": False}, "Ask Miri by name"),
                            ({"round": 2, "turn": "Bandit", "pc": False, "next": "Miri", "nextPC": True}, "That turn is yours")):
            d = self.dm()
            self.lull(d, 5)
            bridge.HAND_STATE["campaign"] = {"t": time.time(), "users": [], "tokens": [], "fight": fight}
            self.addCleanup(bridge.HAND_STATE.pop, "campaign", None)
            d.tick(time.time() + 1, dict(W.DEFAULTS), rc)
            kind, text = d.inbox.get_nowait()
            self.assertEqual(kind, "quiet")
            self.assertIn(want, text)
            self.assertIn(f"{fight['turn']}'s turn", text)
        self.assertEqual(self.hand.prompts, [], "nobody is asked whether it is quiet")

    def test_a_table_that_asked_to_stop_is_not_told_to_play_on(self):
        rc = dict(bridge.RF.DEFAULTS, on=False)
        self.addCleanup(bridge.HAND_STATE.pop, "campaign", None)
        for asked, stopped in ((6, True), (5 * 60, False)):                 # five hours ago: another evening
            d = self.dm()
            d.state["history"].append({"role": "dm", "text": "Good night, all. What did you like best?", "t": time.time()})
            self.lull(d, 11)
            d.stop_stands = time.time() - asked * 60
            bridge.HAND_STATE["campaign"] = {"t": time.time(), "users": [], "tokens": [],
                                             "fight": {"round": 2, "turn": "Bandit", "pc": False, "next": "Miri", "nextPC": True}}
            d.tick(time.time(), dict(W.DEFAULTS), rc)
            kind, text = d.inbox.get_nowait()
            self.assertEqual(kind, "quiet")
            self.assertEqual("asked to stop or pause 6 minutes ago" in text, stopped, text)
            self.assertEqual("That turn is yours" in text, not stopped, text)
        self.assertEqual(self.hand.prompts, [], "nobody is asked whether it is quiet")

    def test_a_table_nobody_is_at_gets_no_nudge(self):
        rc, gm = dict(bridge.RF.DEFAULTS, on=False), {"name": "GM", "active": True, "gm": True, "pc": None}
        self.addCleanup(bridge.HAND_STATE.pop, "campaign", None)
        for user, nudged in (({"name": "Ana", "active": False, "gm": False, "pc": "Miri"}, False),
                             ({"name": "Ana", "active": True, "gm": False, "pc": "Miri"}, True),
                             ({"name": "Bo", "active": True, "gm": True, "pc": "Osric"}, True)):        # plays from a GM login
            d, now = self.dm(), time.time()
            d.state["history"].append({"role": "dm", "text": "Good night, all. Same time next week?", "t": now})
            self.lull(d, 11)
            bridge.HAND_STATE["campaign"] = {"t": now, "users": [gm, user], "tokens": []}
            d.tick(now, dict(W.DEFAULTS), rc)
            self.assertEqual(not d.inbox.empty(), nudged, user)
            if not nudged:                                          # somebody is back: the silence counts from there
                user["active"] = True
                d.tick(now + 1, dict(W.DEFAULTS), rc)
                self.assertTrue(d.inbox.empty())

    def test_without_the_hand_the_nudge_is_todays(self):
        bridge.HAND = None
        d = self.dm()
        d.sched.activity(time.time() - 301)
        d.sched.last_reply_end = time.time() - 301
        d.tick(time.time(), dict(W.DEFAULTS, quiet_minutes=5), dict(bridge.RF.DEFAULTS, on=False))
        self.assertEqual(d.inbox.get_nowait(), ("quiet", ""))

    def test_watch_alerts_are_not_touched(self):
        d = self.dm()
        d.sched.add(['Watch "cellar" tripped.'], time.time() - 10)
        d.tick(time.time(), dict(W.DEFAULTS), dict(bridge.RF.DEFAULTS, on=False))
        self.assertEqual(d.inbox.get_nowait()[0], "alert")
        self.assertEqual(self.hand.prompts, [])


# ---------- the bridge: after each reply ----------
class AfterReply(Case):
    def setUp(self):
        super().setUp()
        bridge.HAND_STATE["campaign"] = {"t": time.time(), "scene": "Inn", "score": {"cue": None},
                                        "tokens": [{"id": "t1", "name": "Hooded man"}, {"id": "t2", "name": "Innkeeper"}]}
        self.d = FakeDM()
        self.d.add("dm", "Earlier, the inn.", clip="dm-1")
        self.d.add("player", "[As Miri, played by Sable] Who are you?")
        self.d.add("player", "secret question", private=True)

    def deliver(self, text, kind="player", whisper=None):
        self.d.turn_kind, self.d.turn_whisper = kind, whisper
        self.d.add("dm", text, clip="dm-2")
        self.d.turn_public = [("dm-2", text)]
        self.d.reply_runner = TH.ReplyRunner(self.d._reply_job, start=lambda fn: fn())
        self.d._after_reply()

    def test_music_and_a_name_become_chores(self):
        self.hand.answers = ["music: cue dread\nmet: Hooded man | Rolf"]
        self.deliver('The hooded man lowers his voice. {Rolf} "Name\'s Rolf. Something is wrong here."')
        sys_, prompt, _ = self.hand.prompts[0]
        self.assertIn("background music", sys_)
        self.assertIn("- [As Miri, played by Sable] Who are you?", prompt)
        self.assertNotIn("secret question", prompt)
        self.assertIn("Earlier, the inn.", prompt)
        chores = bridge.CHORES.take()
        self.assertEqual([(c["kind"], c["args"]) for c in chores],
                         [("score", {"cue": "dread"}), ("meet", {"who": "Hooded man", "id": "t1", "name": "Rolf"})])
        self.assertIn("score {\"cue\": \"dread\"}; meet 'Hooded man' as 'Rolf'", self.read("hand.log"))
        rec = json.loads(self.read("usage.jsonl").splitlines()[-1])
        self.assertEqual(rec["kind"], "hand:reply")

    def test_a_whisper_never_reaches_the_prompt(self):
        saved = bridge.WHISPER_FILE
        bridge.WHISPER_FILE = os.path.join(self.tmp, "whispers.json")
        self.d.feed = lambda *a, **k: None
        self.d._render_beats = lambda *a: None
        try:
            public = self.d._take_whispers('The hooded man leans in.\n\n[whisper Miri]\n{Rolf} "I am Rolf. Tell no one."\n[/whisper]\n\nWhat do you do?')
        finally:
            bridge.WHISPER_FILE = saved
        self.hand.answers = ["met: Hooded man | Rolf"]
        self.deliver(public)
        prompt = self.hand.prompts[0][1]
        self.assertNotIn("Rolf", prompt)
        self.assertEqual(bridge.CHORES.take(), [], "a name told in a whisper changes nothing")

    def test_skips_make_no_call(self):
        for kind, whisper, text in (("handover", None, "x"), ("player", "Miri", "x"), ("player", None, "> (OOC) yes")):
            self.deliver(text, kind=kind, whisper=whisper)
        self.d.fight_said = time.time()           # the DM's own "> Combat: start" (before watch.js reports)
        self.deliver("Steel rings.")
        self.d.fight_said = None
        self.hand.set(music=False, names=False)
        self.deliver("Calm.")
        self.assertEqual(self.hand.prompts, [])
        log = self.read("hand.log")
        for why in ("a handover turn", "a whisper exchange", "only > lines", "a fight is on", "music and names are switched off"):
            self.assertIn(f"skipped: {why}", log)

    def test_held_score_asks_names_only(self):
        bridge.HAND_STATE["campaign"]["score"] = {"cue": "x", "hold": "dustin"}
        self.hand.answers = ["music: cue dread\nmet: none"]
        self.deliver("Something is wrong.")
        self.assertIn("answer music: none", self.hand.prompts[0][1])
        self.assertEqual(bridge.CHORES.take(), [])

    def test_stale_or_other_mode_table_makes_no_call(self):
        bridge.HAND_STATE["campaign"]["t"] = time.time() - 600
        self.deliver('"Rolf," says the innkeeper. Something is wrong here.')
        bridge.HAND_STATE["tutorial"] = dict(bridge.HAND_STATE.pop("campaign"), t=time.time())
        self.deliver('"Rolf," says the innkeeper.')
        self.assertEqual(self.hand.prompts, [])
        self.assertEqual(bridge.CHORES.take(), [])
        self.assertEqual(self.read("hand.log").count("skipped: the table's window has not reported this mode's map lately"), 2)

    def test_runner_covers_the_newest_two(self):
        runs, starts = [], []
        r = TH.ReplyRunner(lambda items: runs.append([i["n"] for i in items]), start=lambda fn: starts.append(fn))
        for n in range(1, 5):
            r.submit({"n": n})
        self.assertEqual(len(starts), 1, "one call at a time")
        starts[0]()
        self.assertEqual(runs, [[3, 4]])
        r.submit({"n": 5})
        starts[-1]()
        self.assertEqual(runs[-1], [5])


# ---------- chores ----------
class ChoreQueue(unittest.TestCase):
    def test_take_once_done_and_drop_after_a_minute(self):
        now = [1000.0]
        dropped = []
        q = TH.Chores(now=lambda: now[0], log=dropped.append)
        a = q.add("campaign", "score", {"cue": "dread"})
        q.add("tutorial", "meet", {"who": "Hooded man", "name": "Rolf"})
        self.assertEqual([c["kind"] for c in q.take("campaign")], ["score"])
        self.assertEqual(q.take("campaign"), [], "taken once")
        self.assertEqual(q.done([{"id": a["id"], "answer": "layer 1: story music"}])[0][1], "layer 1: story music")
        now[0] += 61
        self.assertEqual(q.take(), [])
        self.assertIn("dropped: not done in 60 s", dropped[0])

    def test_take_waits_for_a_chore_when_asked_to(self):
        # hand.js asks GET /chores?wait=25 and the bridge holds the request until a chore comes: a window the
        # browser keeps in the background (its timers slowed to once a minute) still gets the chore at once
        q = TH.Chores()
        threading.Timer(0.2, lambda: q.add("tutorial", "post", {"text": "Click your token."})).start()
        t0 = time.time()
        got = q.take(wait=5)
        self.assertEqual([c["kind"] for c in got], ["post"])
        self.assertLess(time.time() - t0, 2, "answered as soon as the chore came, not at the end of the wait")
        self.assertIsNotNone(q.polled, "the bridge knows when hand.js last asked")

    def test_take_waits_no_longer_than_asked_and_never_for_another_modes_chore(self):
        q = TH.Chores()
        threading.Timer(0.1, lambda: q.add("campaign", "score", {"cue": "dread"})).start()
        t0 = time.time()
        self.assertEqual(q.take("tutorial", wait=0.6), [])
        self.assertGreaterEqual(time.time() - t0, 0.5)
        self.assertEqual(len(q.take("campaign")), 1, "the other mode's chore is still there")

    def test_a_newer_ask_from_another_window_ends_the_older_wait(self):
        # an F5 or a closed window leaves its ask held at the bridge: it must never take a chore it can't run
        q = TH.Chores()
        old = []
        th = threading.Thread(target=lambda: old.append(q.take(wait=5, who="before-F5")))
        th.start()
        time.sleep(0.2)
        new = []
        th2 = threading.Thread(target=lambda: new.append(q.take(wait=5, who="after-F5")))
        th2.start()
        th.join(2)
        self.assertEqual(old, [[]], "the older ask stops waiting at once, empty")
        q.add("tutorial", "post", {"text": "x"})
        th2.join(2)
        self.assertEqual([c["kind"] for c in new[0]], ["post"], "the window that asks now gets the chore")

    def test_an_ask_whose_window_has_gone_takes_nothing(self):
        q = TH.Chores()
        gone, got = [False], []
        th = threading.Thread(target=lambda: got.append(q.take(wait=5, who="w", alive=lambda: not gone[0])))
        th.start()
        time.sleep(0.2)
        gone[0] = True
        q.add("tutorial", "post", {"text": "x"})
        th.join(3)
        self.assertEqual(got, [[]])
        self.assertEqual(q.state(q.items[0]["id"]), "waiting", "still there for the next window that asks")

    def test_take_without_wait_answers_at_once(self):
        q = TH.Chores()
        t0 = time.time()
        self.assertEqual(q.take(), [])
        self.assertLess(time.time() - t0, 0.1)
        q.add("tutorial", "post", {"text": "x"})
        self.assertEqual(len(q.take(wait=10)), 1, "a chore already waiting goes at once")


# ---------- the scribe's stand-in ----------
class FakeEngine:
    def __init__(self, ready=False):
        self._ready, self.calls, self.last_use, self.stopped = ready, [], time.time(), None

    def ready(self):
        return self._ready

    def idle_due(self):
        return False

    def call(self, messages, **k):
        self.calls.append(messages)
        return "- the local model's note"

    def stop(self, why=""):
        self.stopped = why


class StandIn(Case):
    def setUp(self):
        super().setUp()
        self.engine = FakeEngine()
        bridge.ENGINE = self.engine
        bridge.SCRIBE = S.Scribe(os.path.join(self.tmp, "scribe"), call=bridge.scribe_model)
        self.d = FakeDM("tutorial")
        self.d.state["history"].append({"role": "dm", "text": "hi", "t": time.time()})
        bridge.DMS = {"tutorial": self.d}
        bridge.STANDIN.update(down_since=None, on=False, mode="campaign", final_done=set(), retry_after=0, hold_local_until=0)
        self.lc = {"enabled": True, "scribe": True, "scribe_modes": ["tutorial"], "scribe_chunk_chars": 3000,
                   "scribe_idle_minutes": 10, "idle_stop_minutes": 30}
        for i in range(8):
            bridge.SCRIBE.append("tutorial", "player", text=f"[As Miri] I search the cellar, shelf {i}. " + "x" * 400)
        bridge.SCRIBE.append("tutorial", "whisper_out", to=["Miri"], text="You find a hidden note.")

    def notes(self):
        d = os.path.join(self.tmp, "scribe", "notes")
        out = []
        for n in sorted(os.listdir(d)):
            with open(os.path.join(d, n), encoding="utf-8") as f:
                out.append(f.read())
        return "".join(out)

    def test_engine_ready_is_the_local_model(self):
        self.engine._ready = True
        self.assertEqual(bridge.scribe_step(time.time(), self.lc), "local")
        self.assertEqual(self.hand.prompts, [])
        self.assertTrue(self.engine.calls)
        self.assertIn("the local model's note", self.notes())

    def test_stand_in_after_the_wait_then_hands_back(self):
        t = time.time()
        self.hand.answers = ["- Miri searched the cellar shelves."]
        self.assertIsNone(bridge.scribe_step(t, self.lc), "the local model just went down: wait")
        self.assertIsNone(bridge.scribe_step(t + 100, self.lc))
        self.assertEqual(bridge.scribe_step(t + 181, self.lc), "standin")
        system, prompt, _ = self.hand.prompts[0]
        self.assertEqual(system, S.NOTES_SYSTEM, "the scribe's own system text, unchanged")
        self.assertIn("shelf 3", prompt)
        self.assertNotIn("hidden note", prompt, "whispers never go to a model")
        notes = self.notes()
        self.assertIn("- Miri searched the cellar shelves.", notes)
        self.assertIn('(private, the DM to Miri) "You find a hidden note."', notes, "whispers go in by code")
        self.assertIn("hand:scribe", self.read("usage.jsonl"))
        bridge.SCRIBE.append("tutorial", "player", text="more " + "y" * 3000)
        self.engine._ready = True
        self.assertEqual(bridge.scribe_step(t + 200, self.lc), "local")
        self.assertEqual(len(self.hand.prompts), 1, "handed back to the local model")

    def test_the_pc_tests_hold_keeps_the_local_model_out(self):
        t = time.time()
        self.engine._ready = True
        self.assertEqual(bridge.hand_test("tutorial", hold_local=600), {"ok": True, "hold_local": 600})
        self.hand.answers = ["- Miri searched the cellar shelves."]
        self.assertIsNone(bridge.scribe_step(t, self.lc), "held: the local model counts as down, so the wait starts")
        self.assertEqual(bridge.scribe_step(t + 181, self.lc), "standin")
        self.assertEqual(self.engine.calls, [], "the local model got nothing while held")
        self.assertEqual(self.hand.prompts[0][0], S.NOTES_SYSTEM)
        self.assertEqual(bridge.hand_test("tutorial", hold_local=0), {"ok": True, "hold_local": 0})
        bridge.SCRIBE.append("tutorial", "player", text="more " + "y" * 3000)
        self.assertEqual(bridge.scribe_step(time.time(), self.lc), "local", "let go: the local model's again")
        self.assertEqual(len(self.hand.prompts), 1)

    def test_nothing_when_switched_off(self):
        t = time.time()
        bridge.scribe_step(t, self.lc)
        for lc, hc in ((dict(self.lc, enabled=False), {}), (self.lc, {"scribe_standin": False}), (self.lc, {"on": False})):
            self.hand.set(**dict(TH.DEFAULTS, **hc))
            self.assertIsNone(bridge.scribe_step(t + 500, lc), (lc, hc))
        self.assertEqual(self.hand.prompts, [])
        self.assertIsNone(bridge.scribe_model([{"role": "user", "content": "x"}]), "no stand-in pass running: nothing")

    def test_idle_runs_the_final_pass_once(self):
        t = time.time()
        self.engine.last_use = t - 3600
        bridge.scribe_step(t, self.lc)
        self.hand.answers = ["- notes", "Miri searched the cellar.", "- more"]
        self.assertEqual(bridge.scribe_step(t + 200, self.lc), "standin")
        n = len(self.hand.prompts)
        self.assertGreaterEqual(n, 1)
        self.assertIsNone(bridge.scribe_step(t + 210, self.lc), "once per lull")
        self.assertEqual(len(self.hand.prompts), n)


# ---------- machine chatter ----------
class Machine(Case):
    def test_a_machine_line_gets_no_turn_and_a_digest_line(self):
        d = FakeDM()
        before = d.sched.last_activity
        d.say("[OOC chat] Dustin as Today's Weather: Rain, 12 C", kind="chat", chat="Rain, 12 C",
              author="Dustin as Today's Weather", machine=True, speaker="Today's Weather")
        self.assertTrue(d.inbox.empty())
        self.assertEqual(d.sched.last_activity, before, "not table activity: the quiet timer isn't reset")
        self.assertIn("- Table: Today's Weather: Rain, 12 C", W.render_digest(d.events))
        self.assertIn("machine", self.read("screen.log"))


# ---------- a held hit and a card code made (#103) ----------
class HeldHitBridge(Case):
    def test_a_private_machine_post_is_a_card_gm_only(self):
        d = FakeDM()
        before = d.sched.last_activity
        d.say("Fortune use Gundrik used a Fortune point", kind="chat", chat="Fortune use Gundrik used a Fortune point",
              author="Dustin (Player)", machine=True, speaker="Gundrik", private=True)
        self.assertTrue(d.inbox.empty(), "never a whisper turn")
        self.assertEqual(d.sched.last_activity, before)
        self.assertIn("- Card, GM only: Gundrik: Fortune use Gundrik used a Fortune point", W.render_digest(d.events))

    def test_a_dm_reply_carries_when_its_turn_began(self):
        d = FakeDM("tutorial")
        d.turn_do_seq, d.turn_seq, d.turn_began = None, 0, 1234.5
        d.scene_due = d.scene_asked = d.scene_place = None
        d.scene_since, d.turn_public = 0, []
        d.feed = lambda *a, **k: None
        d._render_beats = lambda *a, **k: None
        d._deliver("The bandit swings.")
        self.assertEqual(d.state["history"][-1]["began"], 1234.5)

    def test_hold_events_are_no_table_activity(self):
        d = FakeDM()
        d.spans, d.arrivals = [], None
        before = d.sched.last_activity
        orig = bridge.cfg
        bridge.cfg = lambda: dict(W.DEFAULTS)
        try:
            d.observe([{"kind": "hold", "t": time.time(), "by": "DM Helper", "gm": False, "mode": "campaign", "id": "h1",
                        "line": "[Fight, from the DM Helper.] A hit on Gundrik waits.", "until": time.time() + 15}])
        finally:
            bridge.cfg = orig
        self.assertEqual(d.sched.last_activity, before, "the quiet-table timer is not reset by code")
        self.assertIn("A hit on Gundrik waits.", W.render_digest(d.events))


if __name__ == "__main__":
    unittest.main()
