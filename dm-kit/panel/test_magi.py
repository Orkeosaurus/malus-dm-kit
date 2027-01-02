"""The MAGI board's feed (magi.py, bridge_magi.py; spec #112 Build 2, brief project-files/briefs/magi-names.md): what
the bridge writes to logs\\magi.json while the minds work. Tested where it is read: the file."""
import json, os, queue, shutil, sys, tempfile, threading, time, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bridge  # noqa: E402
import local_model as L  # noqa: E402
import magi as MG  # noqa: E402
import roll_desk as RD  # noqa: E402
import rule_zero as Z  # noqa: E402
import rules_clerk as R  # noqa: E402
import table_hand as TH  # noqa: E402
import watch as W  # noqa: E402


class FinishedJobs(unittest.TestCase):
    def test_a_usage_line_is_the_same_job_here_and_on_the_board_page(self):
        with open(os.path.join(HERE, "tests", "magi-lines.json"), encoding="utf-8") as f:
            cases = json.load(f)["lines"]
        for c in cases:
            with self.subTest(line=c["line"]):
                self.assertEqual(MG.finished(c["line"]), c["is"])


IDLE = {"melchior": {"state": "off", "doing": "Not available: no model file set up", "standin": None},
        "balthasar": {"state": "ready", "doing": "Gatekeeper warm", "standin": None},
        "casper": {"state": "ready", "doing": "Waiting for the table", "standin": None}}


class TheFile(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.dir, True)
        self.usage, self.file = os.path.join(self.dir, "usage.jsonl"), os.path.join(self.dir, "magi.json")
        self.feed = MG.Feed(self.file, self.usage)

    def used(self, *lines, end="\n"):
        with open(self.usage, "a", encoding="utf-8") as f:
            f.write("".join(json.dumps(x) + "\n" for x in lines[:-1]) + json.dumps(lines[-1]) + end)

    def tick(self, now, casper=None, recent=(), emergencies=()):
        minds = dict(IDLE, casper=casper) if casper else IDLE
        return self.feed.tick({"minds": minds, "recent": list(recent), "emergencies": list(emergencies)}, now)

    def read(self):
        with open(self.file, encoding="utf-8") as f:
            return json.load(f)

    def test_it_holds_the_minds_and_the_night_s_last_jobs_newest_first(self):
        self.used({"t": 1.0, "mode": "campaign", "kind": "gate", "model": "claude-haiku-5-5", "answer": "DM"},
                  {"t": 2.0, "mode": "campaign", "kind": "player", "model": "claude-sonnet-5-5"})
        self.tick(10.0, emergencies=["The table has no answer"])
        got = self.read()
        self.assertEqual(got["t"], 10.0)
        self.assertEqual(got["minds"], IDLE)
        self.assertEqual([(r["mind"], r["job"]) for r in got["recent"]],
                         [("casper", "answered the table"), ("balthasar", "sorted a typed line")])
        self.assertEqual(got["emergencies"], ["The table has no answer"])

    def test_a_job_that_ends_later_joins_them_and_jobs_with_no_usage_line_fall_in_by_time(self):
        self.used({"t": 1.0, "mode": "campaign", "kind": "roll", "model": "claude-sonnet-5-5"})
        self.tick(5.0)
        self.used({"t": 8.0, "mode": "campaign", "kind": "player", "model": "claude-sonnet-5-5"})
        clerk = {"t": 6.0, "mind": "balthasar", "job": "answered a rules question", "mode": "", "v": "approval", "w": ""}
        self.tick(9.0, recent=[clerk])
        self.assertEqual([r["t"] for r in self.read()["recent"]], [8.0, 6.0, 1.0])

    def test_a_line_still_being_written_waits_for_its_end(self):
        self.used({"t": 1.0, "mode": "campaign", "kind": "roll", "model": "claude-sonnet-5-5"}, end="")
        self.tick(5.0)
        self.assertEqual(self.read()["recent"], [])
        with open(self.usage, "a", encoding="utf-8") as f:
            f.write("\n")
        self.tick(6.0)
        self.assertEqual(len(self.read()["recent"]), 1)

    def test_a_long_log_gives_only_its_last_jobs_and_one_started_over_is_read_again(self):
        self.used(*[{"t": float(i), "mode": "campaign", "kind": "roll", "model": "claude-sonnet-5-5", "ids": ["x" * 900]}
                    for i in range(400)])
        self.tick(500.0)
        self.assertEqual([r["t"] for r in self.read()["recent"]], [float(i) for i in range(399, 399 - MG.RECENT, -1)])
        os.remove(self.usage)
        self.used({"t": 501.0, "mode": "campaign", "kind": "player", "model": "claude-sonnet-5-5"})
        self.tick(502.0)
        self.assertEqual(self.read()["recent"][0]["t"], 501.0)

    def test_the_old_facts_check_s_three_calls_about_one_answer_are_one_job(self):
        self.used(*({"t": 20.0 + i / 10, "mode": "campaign", "kind": "oldfacts", "model": "claude-haiku-5-5"} for i in range(3)))
        self.tick(20.5)
        self.assertEqual([(r["job"], r["mind"]) for r in self.read()["recent"]], [("checked an old fact", "balthasar")])

    def test_the_rule_zero_check_s_several_calls_about_one_reply_are_one_job(self):
        def line(t, **more):
            return {"t": t, "mode": "campaign", "kind": "rulezero", "model": "claude-haiku-5-5", **more}

        def told():
            return [(r["job"], r["t"], r["v"]) for r in self.read()["recent"]]
        self.used(line(10.0, failed="slower than 2.5 s"), line(10.1), {**line(10.1), "mode": "tutorial"})
        self.tick(10.5)
        both = [("checked the DM's words", 10.1, "approval"), ("checked the DM's words", 10.0, "approval")]
        self.assertEqual(told(), both)                         # one a table, and gone well when one of its calls did
        self.used({"t": 10.8, "mode": "campaign", "kind": "player", "model": "claude-sonnet-5-5"}, line(11.0), line(11.1))
        self.tick(11.5)                                        # its second look, with the DM's own turn over meanwhile
        self.assertEqual(told(), [("answered the table", 10.8, "approval")] + both)
        self.used(line(40.0))                                  # the next reply
        self.tick(40.5)
        self.assertEqual(len(told()), 4)

    def test_the_last_vote_is_in_it_and_a_new_one_is_a_change(self):
        look = {"minds": IDLE, "recent": [], "emergencies": []}
        self.assertTrue(self.feed.tick(look, 1.0))
        self.assertIsNone(self.read()["vote"])
        vote = {"t": 1.2, "kind": "plot", "mode": "campaign", "state": "running"}
        self.assertTrue(self.feed.tick({**look, "vote": vote}, 1.5))
        self.assertEqual(self.read()["vote"], vote)
        self.assertFalse(self.feed.tick({**look, "vote": dict(vote)}, 2.0))

    def test_it_is_written_on_a_change_and_else_only_to_say_the_bridge_is_alive(self):
        busy = {"state": "working", "doing": "answering the table", "standin": None}
        self.assertTrue(self.tick(100.0))
        self.assertFalse(self.tick(100.5))                     # nothing changed
        self.assertTrue(self.tick(101.0, casper=busy))         # a job began
        self.assertFalse(self.tick(101.5, casper=busy))
        self.assertTrue(self.tick(106.0, casper=busy))         # the board drops a feed older than 15 s: a sign of life
        self.assertEqual(self.read()["t"], 106.0)

    def test_a_file_the_board_holds_open_is_written_at_the_next_look(self):
        real, held = MG.os.replace, [True]

        def replace(a, b):
            if held:
                raise PermissionError("the board is reading it")
            real(a, b)
        MG.os.replace = replace
        try:
            self.assertFalse(self.tick(1.0))
            held.clear()
            self.assertTrue(self.tick(1.5))
        finally:
            MG.os.replace = real
        self.assertEqual(self.read()["t"], 1.5)

    def test_a_file_that_can_not_be_written_at_all_is_said(self):
        feed = MG.Feed(os.path.join(self.dir, "gone", "magi.json"), self.usage)
        look = {"minds": IDLE, "recent": [], "emergencies": []}
        self.assertFalse(feed.tick(look, 1.0))
        with self.assertRaises(OSError):
            feed.tick(look, 20.0)


# ---------- the bridge at work ----------
class FakeDM(bridge.DM):
    """A DM with no Claude process, worker thread, voice or saved state. on_turn(): what happens while its turn runs."""

    def __init__(self, mode="campaign"):
        self.mode, self.state = mode, {"session_id": "s1", "history": [], "last_used": time.time()}
        self.lock, self.ev_lock = threading.RLock(), threading.Lock()
        self.events, self.spans, self.turn_alerts = [], [], []
        self.sched, self.inbox = W.AlertScheduler(), queue.Queue()
        self.busy, self.status, self.turn_kind, self.turn_whisper = False, "ready", None, None
        self.turn_done = threading.Event()

    def _save(self):
        pass

    def _deliver(self, text, follows=False, mark=None):
        pass

    def _after_reply(self):
        pass


class AtWork(unittest.TestCase):
    KEYS = ("HAND", "GATE", "RULE_ZERO", "ENGINE", "CLERK", "ROLL_DESK", "DMS", "STANDIN", "LOG", "ALERT_LOG", "ROLL_LOG",
            "USAGE_LOG", "LOCAL_CONFIG", "roll_ok")

    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.dir, True)
        for k in self.KEYS:
            self.addCleanup(setattr, bridge, k, getattr(bridge, k))
        for k in ("LOG", "ALERT_LOG", "ROLL_LOG", "USAGE_LOG"):
            setattr(bridge, k, os.path.join(self.dir, k.lower()))
        bridge.LOCAL_CONFIG = os.path.join(self.dir, "local-config.json")
        bridge.HAND = bridge.GATE = bridge.RULE_ZERO = bridge.ENGINE = bridge.CLERK = bridge.ROLL_DESK = None
        bridge.STANDIN = dict(bridge.STANDIN, down_since=None, on=False)
        self.dm, self.box = FakeDM("campaign"), FakeDM("tutorial")
        bridge.DMS = {"campaign": self.dm, "tutorial": self.box}

    def mind(self, name):
        m = bridge.magi_look(time.time())["minds"][name]
        return m["state"], m["doing"]


class TheDMsTurns(AtWork):
    def test_a_player_s_line_keeps_casper_at_work_until_its_reply_is_done(self):
        self.assertEqual(self.mind("casper"), ("ready", "Waiting for the table"))
        self.dm._begin_turn("player", None)
        self.assertEqual(self.mind("casper"), ("working", "answering the table \u00b7 campaign"))
        self.assertNotEqual(self.mind("balthasar")[0], "working")
        self.dm.status = "checking Foundry"
        self.assertEqual(self.mind("casper"), ("working", "checking Foundry \u00b7 campaign"))
        self.dm._end_turn("player", bridge.cfg())
        self.assertEqual(self.mind("casper"), ("ready", "Waiting for the table"))

    def test_the_sandbox_s_turn_says_so(self):
        self.box._begin_turn("roll", None)
        self.assertEqual(self.mind("casper"), ("working", "reading a roll \u00b7 sandbox"))

    def test_a_private_line_looks_like_any_other(self):
        self.dm._begin_turn("player", "Miri Starling")
        self.assertEqual(self.mind("casper"), ("working", "answering the table \u00b7 campaign"))
        self.assertNotIn("Miri", json.dumps(bridge.magi_look(time.time())))

    def test_the_turns_nobody_sees_are_told_too(self):
        for kind, words in (("alert", "reading a tripped watch"), ("quiet", "looking at a quiet table"),
                            ("fix", "fixing a change"), ("handover", "writing the handover note"),
                            ("startup", "starting afresh")):
            with self.subTest(kind=kind):
                self.dm.turn_kind, self.dm.busy, self.dm.status = kind, True, "thinking"
                if kind in ("handover", "startup"):
                    self.dm.status = "checking its notes"
                self.assertEqual(self.mind("casper"), ("working", words + " \u00b7 campaign"))

    def test_the_fight_desk_s_turn_is_balthasar_s(self):
        self.box._begin_turn("roll", None)
        self.box.turn_desk = object()
        self.assertEqual(self.mind("balthasar"), ("working", "telling the fight"))
        self.assertEqual(self.mind("casper")[0], "ready")
        self.box.turn_kind = "handover"
        self.assertEqual(self.mind("balthasar"), ("working", "handing the fight back"))

    def test_a_blow_told_by_code_is_no_mind_s(self):
        self.box._begin_turn("blow", None)
        self.assertEqual(self.mind("casper")[0], "ready")
        self.assertNotEqual(self.mind("balthasar")[0], "working")

    def test_every_word_fits_its_block_on_the_board(self):
        for words in MG.CASPER.values():
            self.assertLessEqual(len(words + " \u00b7 campaign"), 36, words)
        for words in list(MG.BALTHASAR.values()) + ["telling Lambert's roll"]:
            self.assertLessEqual(len(words), 30, words)


class TheRollDesk(AtWork):
    """A telling, run by the bridge's own code with a desk that looks at the board while it is asked."""

    def tell(self, names, private=False):
        seen = []
        test = self

        class Desk:
            def slot(self):
                return True

            def ask(self, text, timeout):
                seen.append(test.mind("balthasar"))
                return "> Desk: to the DM: a hard one", 900, None, {"model": RD.MODEL}
        bridge.ROLL_DESK, bridge.roll_ok = Desk(), lambda: True
        self.box.roll_desk_on = lambda: True
        self.box._roll_failed = lambda p, why: None
        rolls = [{"name": n, "item": ("roll", f"{n} rolled 34"), "lines": [], "t": time.time()} for n in names]
        self.box._roll_tell({"test": 1, "line": "Perception", "private": private, "rolls": rolls})
        return seen[0]

    def test_a_roll_told_aloud_is_its_player_s_by_first_name(self):
        name = self.box._roll_name({"actor": "Miri Starling (Tutorial)"})
        self.assertEqual(self.tell([name]), ("working", "telling Miri's roll"))
        self.assertEqual(self.mind("balthasar")[0], "idle")

    def test_several_rolls_are_counted(self):
        self.assertEqual(self.tell(["Miri", "Lambert"]), ("working", "telling 2 rolls"))

    def test_a_roll_answered_in_private_looks_like_any_other(self):
        self.assertEqual(self.tell(["Lambert"], private=True), self.tell(["Lambert"]))

    def test_a_roll_handed_back_is_logged_as_that_and_a_failure_as_one(self):
        self.tell(["Miri"])
        with open(bridge.USAGE_LOG, encoding="utf-8") as f:
            job = MG.finished(json.loads(f.readlines()[-1]))
        self.assertEqual((job["job"], job["v"], job["w"]), ("handed a roll back", "discussion", "casper"))


class EachMind(AtWork):
    """The table hand, the gatekeeper, the rules clerk and the local model, each seen while its own call runs."""

    def hand(self, answer="QUIET"):
        seen = []

        def run(system, prompt, timeout):
            seen.append(self.mind("balthasar"))
            if isinstance(answer, Exception):
                raise answer
            return answer, {}
        bridge.HAND = TH.Hand(os.path.join(self.dir, "hand-config.json"), run=run)
        return seen

    def test_the_table_hand_s_jobs(self):
        seen = self.hand()
        for job in ("quiet", "reply", "scribe", "tastes", "test"):
            bridge.HAND.ask(job, "a prompt", system="S", force=True)
        self.assertEqual([w for _, w in seen], ["looking at a quiet table", "picking music and names",
                         "writing the night's notes", "reading what players enjoy", "answering Check Malus"])
        self.assertEqual({s for s, _ in seen}, {"working"})
        self.assertEqual(self.mind("balthasar")[0], "idle")

    def test_a_job_that_fails_is_over_too(self):
        self.hand(RuntimeError("no answer"))
        bridge.HAND.ask("quiet", "a prompt", system="S")
        self.assertEqual(self.mind("balthasar")[0], "idle")

    def test_the_gatekeeper_warm_and_sorting(self):
        class Proc:
            alive = staticmethod(lambda: True)
        gate = bridge.GATE = bridge.G.Gate(system=lambda: "S", start=lambda fn: None)
        self.assertEqual(self.mind("balthasar"), ("idle", "Gatekeeper asleep"))
        gate.wake()
        self.assertEqual(self.mind("balthasar"), ("idle", "Gatekeeper warming up"))
        gate.cur, gate.starting = Proc, False
        self.assertEqual(self.mind("balthasar"), ("ready", "Gatekeeper warm"))
        with gate.turn:
            self.assertEqual(self.mind("balthasar"), ("working", "sorting a typed line"))

    def test_the_rule_zero_check_at_a_reply(self):
        crew = bridge.RULE_ZERO = Z.Crew(lambda job: bridge.G.Gate(system=lambda: "S", start=lambda fn: None))
        self.assertNotEqual(self.mind("balthasar")[0], "working")
        with crew.reading:
            self.assertEqual(self.mind("balthasar"), ("working", "checking the DM's words"))

    def clerk(self, answer):
        seen = []

        def run(prompt):
            seen.append(self.mind("balthasar"))
            if isinstance(answer, Exception):
                raise answer
            return answer
        bridge.CLERK = R.Clerk(os.path.join(self.dir, "rules.json"), run=run, start=False, folder=self.dir)
        return seen

    def recent(self):
        return [(r["mind"], r["job"], r["v"], r["w"]) for r in bridge.magi_look(time.time())["recent"]]

    def test_the_rules_clerk_at_a_question_and_after_it(self):
        seen = self.clerk("Fortune points let you reroll a failed test (Core p. 171).")
        bridge.CLERK.ask("How does Fortune work?", "u1", "Sable")
        bridge.CLERK.answer_one(bridge.CLERK.q.get())
        self.assertEqual(seen, [("working", "answering a rules question")])
        self.assertEqual(self.recent(), [("balthasar", "answered a rules question", "approval", "")])
        said = json.dumps(bridge.magi_look(time.time()))
        self.assertFalse([w for w in ("Sable", "Fortune", "Core") if w in said])

    def test_a_question_the_clerk_gives_to_the_dm_or_can_not_answer(self):
        for answer, on_pass, want in (("FOR THE DM", lambda why: None, ("discussion", "casper")),
                                      ("FOR THE DM", None, ("opposite", "")),
                                      (RuntimeError("no answer"), None, ("opposite", ""))):
            with self.subTest(answer=answer, gate=bool(on_pass)):
                self.clerk(answer)
                bridge.CLERK.ask("Is the innkeeper lying?", "u1", "Sable", public=bool(on_pass), on_pass=on_pass)
                bridge.CLERK.answer_one(bridge.CLERK.q.get())
                self.assertEqual(self.recent()[0][2:], want)

    def test_a_one_click_answer_made_ahead(self):
        seen = self.clerk("A book answer (Core p. 1).")
        bridge.CLERK.answer_one({"id": "quick-a", "quick": "a", "question": "How?", "user_id": "", "user": ""})
        self.assertEqual(seen, [("working", "making a one-click answer")])
        self.assertEqual(self.recent(), [("balthasar", "made a one-click answer", "approval", "")])

    def engine(self, state="ready", reason="on the graphics card"):
        e = bridge.ENGINE = L.Engine(os.path.join(self.dir, "local-config.json"), pid_file=os.path.join(self.dir, "m.pid"),
                                     log_file=os.path.join(self.dir, "m.log"), tmp_dir=os.path.join(self.dir, "kt"))
        e.state, e.reason = state, reason
        return e

    def test_melchior_s_own_state(self):
        self.assertEqual(self.mind("melchior")[0], "off")
        for state, reason, want in (("ready", "on the graphics card", ("ready", "Running on the graphics card")),
                                    ("ready", "a server was already answering", ("ready", "Running")),
                                    ("starting", "on the graphics card", ("working", "Starting up")),
                                    ("unavailable", "KoboldCpp not found", ("off", "Not available: KoboldCpp not found")),
                                    ("unavailable", r"could not start KoboldCpp ([WinError 5] C:\Users\sable\k.exe)",
                                     ("off", "Not available: could not start KoboldCpp")),
                                    ("off", "", ("off", "Starts when someone talks to the DM")),
                                    ("off", "switched off", ("off", "Switched off"))):
            with self.subTest(state=state, reason=reason):
                self.engine(state, reason)
                self.assertEqual(self.mind("melchior"), want)

    def test_melchior_at_work(self):
        seen, real = [], L.ask

        def ask(*a, **k):
            seen.append(self.mind("melchior"))
            return "TABLE" if len(seen) < 3 else None
        L.ask = ask
        self.addCleanup(setattr, L, "ask", real)
        e = self.engine()
        e.call([{"role": "user", "content": "anyone want pizza"}], priority=True)
        e.call([{"role": "user", "content": "the night"}])
        e.call([{"role": "user", "content": "the night"}])
        self.assertEqual(seen, [("working", "sorting table chat"), ("working", "writing the night's notes"),
                                ("working", "writing the night's notes")])
        self.assertEqual(self.recent(), [("melchior", "sorted table chat", "approval", ""),
                                         ("melchior", "wrote the night's notes", "approval", ""),
                                         ("melchior", "wrote the night's notes", "opposite", "")])

    def test_balthasar_stands_in_only_once_the_notes_are_his(self):
        self.hand()
        self.engine("unavailable", "KoboldCpp not found")
        look = lambda: bridge.magi_look(time.time())["minds"]["balthasar"]["standin"]
        self.assertIsNone(look())
        bridge.STANDIN["down_since"] = time.time() - 60          # not yet: standin_after_seconds is 180
        self.assertIsNone(look())
        bridge.STANDIN["down_since"] = time.time() - 600
        self.assertEqual(look(), "melchior")
        L.set_config(bridge.LOCAL_CONFIG, scribe=False)          # no notes at all: nobody stands in
        self.assertIsNone(look())


class AVote(AtWork):
    """The MAGI vote (#113) on the board: who works, and the newest vote of the two conversations."""
    def test_melchior_s_seat_and_balthasar_are_at_work_while_one_runs(self):
        self.box.vote_now = {"shown": False, "on": True}                          # a plot vote
        self.assertEqual(self.mind("melchior"), ("working", "holding a vote (Opus)"))
        self.assertEqual(self.mind("balthasar"), ("working", "weighing a big call"))
        self.box.vote_now = {"shown": False, "on": False}                         # on `watch` nobody is told
        self.assertEqual((self.mind("melchior")[0], self.mind("balthasar")[0]), ("off", "idle"))

    def test_the_newest_vote_of_the_two_shows(self):
        self.assertIsNone(bridge.magi_look(time.time())["vote"])
        self.dm.vote_board = {"t": 5.0, "kind": "ruling"}
        self.box.vote_board = {"t": 9.0, "kind": "plot"}
        self.assertEqual(bridge.magi_look(time.time())["vote"], {"t": 9.0, "kind": "plot"})


class Emergencies(AtWork):
    def look(self, now=None):
        return bridge.magi_look(now or time.time())["emergencies"]

    def test_a_turn_of_the_dm_s_that_failed_until_somebody_says_something(self):
        self.assertEqual(self.look(), [])
        self.dm.state["history"] = [{"role": "player", "text": "I open the door", "t": time.time()},
                                    {"role": "error", "text": "The DM has stopped: Claude is signed out.", "t": time.time(),
                                     "stop": {"kind": "signin"}}]
        self.assertEqual(self.look(), ["Campaign: The DM has stopped: Claude is signed out."])
        self.dm.state["history"][-1].update(text='The DM couldn\'t answer (Claude Code said: "odd").', stop={"kind": "other"})
        self.assertEqual(self.look(), ["Campaign: the DM's last turn failed, the DM panel says why."], "an error's own text stays off the board")
        del self.dm.state["history"][-1]["stop"]
        self.assertEqual(self.look(), ["Campaign: the DM's last turn failed, the DM panel says why."])
        self.dm.state["history"].append({"role": "player", "text": "Hello?", "t": time.time()})
        self.assertEqual(self.look(), [])

    def test_a_whisper_held_back_is_no_failed_turn(self):
        real, bridge.add_whisper = bridge.add_whisper, lambda *a: {"clip": None, "beats": []}
        self.addCleanup(setattr, bridge, "add_whisper", real)
        self.dm.add = lambda role, text, **k: self.dm.state["history"].append({"role": role, "text": text, "t": time.time(), **k})
        self.dm._take_whispers("[whisper ,]The cook is lying.[/whisper]")
        self.assertEqual(self.dm.state["history"][-1]["role"], "error")
        self.assertEqual(self.look(), [])

    def test_one_from_long_ago_is_no_emergency(self):
        self.dm.state["history"] = [{"role": "error", "text": "x", "t": time.time() - 3600}]
        self.assertEqual(self.look(), [])


class TheLoop(AtWork):
    def test_both_tables_at_once_show_the_campaign(self):
        self.dm._begin_turn("player", None)
        self.box._begin_turn("roll", None)
        self.assertEqual(self.mind("casper"), ("working", "answering the table \u00b7 campaign"))

    def test_the_file_says_what_the_bridge_is_doing(self):
        feed = MG.Feed(os.path.join(self.dir, "magi.json"), bridge.USAGE_LOG)
        self.dm._begin_turn("player", None)
        feed.tick(bridge.magi_look(time.time()), time.time())
        with open(feed.path, encoding="utf-8") as f:
            got = json.load(f)
        self.assertEqual(got["minds"]["casper"]["state"], "working")
        self.assertEqual(set(got["minds"]), {"melchior", "balthasar", "casper"})
        for m in got["minds"].values():
            self.assertTrue(m["doing"])


if __name__ == "__main__":
    unittest.main()
