"""The bridge tells the table when the DM stops (bridge_stopped.py; issue #137, brief project-files/briefs/dm-stopped.md):
a whole turn with Claude Code's events played by a stand-in, seen where the windows see it, in GET /state and /events.
Run from the panel folder: python -m unittest test_dm_stopped_bridge -v"""
import json, os, queue, threading, time, unittest, unittest.mock

import bridge
import dm_stopped as S
from test_dm_stopped import EXPIRED, LIMIT, OFFLINE, OVERLOADED, failed
from test_do_lines import BridgeBase, FakeProc, RESULT, TXT, assistant, until

SPOKE = [assistant(TXT("The door creaks open.")), dict(RESULT, result="The door creaks open.")]
RETRY = {"type": "system", "subtype": "api_retry", "attempt": 4, "max_retries": 10, "retry_delay_ms": 4500,
         "error_status": 529, "error": "overloaded"}


def told_limits(used=0.31, status="allowed", resets=None):
    """Claude Code's rate_limit_event: the 5-hour window at `used`, back at `resets`."""
    resets = resets or time.time() + 2700
    return {"type": "rate_limit_event", "rate_limit_info": {
        "status": status, "resetsAt": resets, "rateLimitType": "five_hour", "isUsingOverage": False, "unifiedWindows": {
            "five_hour": {"utilization": used, "resetsAt": resets, "status": status},
            "seven_day": {"utilization": 0.62, "resetsAt": time.time() + 3 * 86400, "status": "allowed"}}}}


class Claude:
    """A Claude Code process: what it writes once it has been given a prompt, then its end if `ends`."""

    def __init__(self, events, ends=False):
        self.events, self.ends, self.lines, self.pid = events, ends, queue.Queue(), 1
        self.stdin, self.stdout, self.gone = self, iter(self.lines.get, None), threading.Event()

    def write(self, line):
        for e in self.events:
            self.lines.put(json.dumps(e) + "\n")
        if self.ends:
            self.end()

    def flush(self):
        pass

    def end(self):
        self.gone.set()
        self.lines.put(None)

    def poll(self):
        return 0 if self.gone.is_set() else None

    def wait(self):
        self.gone.wait(5)
        return 0


class Base(BridgeBase):
    def setUp(self):
        super().setUp()
        self.was = {k: getattr(bridge, k) for k in ("CLAUDE_PLAN_LOG", "CLAUDE_PLAN", "SANDBOX_DIR", "HANDOVER_DIR", "LOGDIR")}
        bridge.SANDBOX_DIR = bridge.HANDOVER_DIR = bridge.LOGDIR = self.tmp          # (a new session files the handover note away)
        self.presses = []
        bridge.CLAUDE_PLAN_LOG = os.path.join(self.tmp, "claude-plan.log")
        bridge.CLAUDE_PLAN = S.ClaudePlan(log=lambda line: bridge._append(bridge.CLAUDE_PLAN_LOG, line))
        bridge.DM_STOP_TEST.clear()
        self.dm._after_reply = lambda: None
        self.dm.kill = self.kill
        self.dm.proc = None
        self.seen = bridge.HUB.last()

    def tearDown(self):
        bridge.DM_STOP_TEST.clear()
        for t in self.presses:
            t.join(5)
        self.kill()
        for k, v in self.was.items():
            setattr(bridge, k, v)
        super().tearDown()

    def kill(self):
        p, self.dm.proc = self.dm.proc, None
        if p is not None:
            p.end()

    def press_new_session(self):
        """Somebody presses New session a moment into the turn. On the PC the DM's process takes a while to end, so the turn's
        own thread goes on before the new session has begun: stop_speaking stands between the two."""
        def press():
            time.sleep(0.05)
            with unittest.mock.patch.object(bridge.voice, "stop_speaking", lambda: time.sleep(0.2)):
                self.dm.new_session()
        self.presses.append(threading.Thread(target=press))
        self.presses[-1].start()

    def after_new_session(self):
        for t in self.presses:
            t.join(5)
        self.assertEqual(self.dm.state["history"], [])
        self.assertIsNone(self.state()["stopped"])
        self.assertEqual(self.news(), 0, "the table was told of a stop")

    def turn(self, *events, kind="player", ends=False, whisper=None):
        """One whole turn of the DM's; -> the history entries it left."""
        d, at = self.dm, len(self.dm.state["history"])

        def start():
            d.proc = Claude(list(events), ends)
            threading.Thread(target=d._reader, args=(d.proc,), daemon=True).start()
        d._start = start
        self.kill()
        d.lost = False
        d._dm_turn(kind, "I open the door", whisper, bridge.cfg())
        return d.state["history"][at:]

    def state(self):
        return self.dm.snapshot()

    def news(self):
        """How often the Gamemaster window was told to read /state since the last look."""
        new = bridge.HUB.wait(self.seen, 0)
        self.seen = bridge.HUB.last()
        return len([1 for _, kind, data in new if kind == "reply" and data["mode"] == "tutorial"])


class TheTableIsTold(Base):
    def test_the_plan_s_limit(self):
        back = time.time() + 2700
        got = self.turn(told_limits(1, "rejected", back), LIMIT)
        self.assertEqual([e["role"] for e in got], ["error"])
        self.assertEqual(got[0]["text"], "The DM has stopped: the Claude plan it runs on has reached its 5-hour limit. It should "
                         f"be back {S.when(back, time.time())}. The last line said to it got no answer, so say it again then.")
        self.assertEqual({k: got[0]["stop"][k] for k in ("kind", "until")}, {"kind": "limit", "until": back})
        self.assertIn("{when}", got[0]["stop"]["say"])
        self.assertRegex(got[0]["clip"], r"^stop-")
        self.assertEqual(self.news(), 1)
        self.assertEqual(self.state()["stopped"], {"kind": "limit", "until": back, "strip": "The DM has stopped. Back {when}."})

    def test_a_passing_stop_is_told_each_time_a_line_was_lost(self):
        for ev, says in ((OVERLOADED, "Claude's own servers"), (OFFLINE, "over the internet"), (failed("Prompt is too long"),
                         '(Claude Code said: "Prompt is too long")')):
            for _ in range(2):
                got = self.turn(told_limits(), ev)
                self.assertIn(says, got[-1]["text"])
                self.assertIn("ay your last line again", got[-1]["text"])
                self.assertTrue(got[-1]["clip"])
                self.assertEqual(self.news(), 1)
        self.assertEqual(self.state()["stopped"]["strip"], "The DM couldn't answer. Say your last line again.")

    def test_its_process_ending_not_starting_and_taking_too_long(self):
        self.assertIn("in the middle of its answer", self.turn(ends=True)[-1]["text"])

        def gone():
            raise OSError("no such file")
        self.dm._start = gone
        self.kill()
        self.dm._dm_turn("player", "Hello?", None, bridge.cfg())
        self.assertIn("could not be started", self.dm.state["history"][-1]["text"])
        self.dm.turn_done.wait = lambda seconds: False
        self.assertIn("more than 15 minutes", self.turn()[-1]["text"])

    def test_its_process_ending_after_it_began_to_write(self):
        got = self.turn(assistant(TXT("The door creaks open.")), ends=True)
        self.assertEqual([(e["role"], e["stop"]["kind"]) for e in got], [("error", "died")])

    def test_a_new_session_in_the_middle_of_a_turn_is_no_stop(self):
        def start():
            self.dm.proc = Claude([])
            threading.Thread(target=self.dm._reader, args=(self.dm.proc,), daemon=True).start()
            self.press_new_session()
        self.dm._start = start
        self.dm._dm_turn("player", "I open the door", None, bridge.cfg())
        self.after_new_session()

    def test_a_new_session_keeps_only_a_stop_that_still_stands(self):
        self.turn(OVERLOADED)
        self.dm.new_session()
        self.assertIsNone(self.state()["stopped"])
        self.turn(EXPIRED)
        self.dm.new_session()
        self.assertEqual(self.state()["stopped"]["kind"], "signin")

    def test_a_lasting_stop_is_told_once_and_again_after_a_while(self):
        back = time.time() + 2700
        limit = (told_limits(1, "rejected", back), LIMIT)
        self.assertTrue(self.turn(*limit)[0].get("clip"))
        again = self.turn(*limit)
        self.assertEqual(len(again), 1, "the panel's log still has each")
        self.assertNotIn("clip", again[0])
        self.dm.stopped["told"] -= bridge.STOP_TOLD_SECONDS + 1
        self.assertTrue(self.turn(*limit)[0].get("clip"))
        self.assertEqual(self.news(), 2)
        self.assertTrue(self.turn(EXPIRED)[0].get("clip"), "another reason is news")

    def test_a_reset_time_that_wavers_is_the_same_stop_and_another_limit_is_not(self):
        back = time.time() + 2700
        self.turn(told_limits(1, "rejected", back), LIMIT)
        self.assertNotIn("clip", self.turn(told_limits(1, "rejected", back + 40), LIMIT)[0])
        self.assertAlmostEqual(self.state()["stopped"]["until"], back + 40, delta=1)
        self.assertIn("clip", self.turn(told_limits(1, "rejected", back + 5 * 3600), LIMIT)[0])

    def test_the_dm_s_own_turns(self):
        for kind in ("alert", "quiet", "fix"):
            self.assertNotIn("clip", self.turn(OVERLOADED, kind=kind)[0])
        self.assertIsNone(self.state()["stopped"], "nobody waits for an answer")
        got = self.turn(EXPIRED, kind="alert")
        self.assertTrue(got[0].get("clip"), "the next line would fail too")
        self.assertNotIn("last line", got[0]["text"])
        self.assertEqual(self.turn(EXPIRED, kind="quiet"), [], "once is enough")
        self.assertTrue(self.state()["stopped"])

    def test_it_is_over_with_the_next_answer(self):
        self.turn(told_limits(1, "rejected"), LIMIT)
        got = self.turn(told_limits(0.01), *SPOKE)
        self.assertEqual([e["role"] for e in got], ["dm"])
        self.assertIsNone(self.state()["stopped"])

    def test_a_stop_long_over_is_not_shown(self):
        self.turn(told_limits(1, "rejected", time.time() + 60), LIMIT)
        self.dm.stopped.update(t=time.time() - 7 * 3600, until=time.time() - 6.5 * 3600)
        self.assertIsNone(self.state()["stopped"])

    def test_a_whisper_with_no_name_is_no_stop(self):
        got = self.turn(assistant(TXT("[whisper ,]The cook is lying.[/whisper]\n\nRain.")), dict(RESULT, result="x"))
        self.assertEqual([(e["role"], "stop" in e, "clip" in e) for e in got if e["role"] == "error"], [("error", False, False)])
        self.assertIsNone(self.state()["stopped"])

    def test_a_fresh_conversation_that_does_not_start_says_why(self):
        self.dm.state["history"].append({"role": "dm", "text": "Rain.", "t": time.time()})
        self.dm.state["session_id"] = "old"
        runs = [[dict(failed("No conversation found with session ID: old"), num_turns=0)], [told_limits(1, "rejected"), LIMIT]]

        def start():
            self.dm.resumed = bool(self.dm.state.get("session_id"))
            self.dm.proc = Claude(runs.pop(0))
            threading.Thread(target=self.dm._reader, args=(self.dm.proc,), daemon=True).start()
        self.dm._start, self.dm._fetch_state = start, lambda why: ""
        self.dm._dm_turn("player", "I open the door", None, bridge.cfg())
        self.assertEqual(runs, [])
        last = self.dm.state["history"][-1]
        self.assertEqual((last["role"], last["stop"]["kind"]), ("error", "limit"))

    def test_a_recovery_that_breaks_is_told_too(self):
        def broken(*a):
            raise RuntimeError("no notes")
        self.dm._recover = broken
        self.dm.resumed = True
        got = self.turn(dict(failed("No conversation found with session ID: old"), num_turns=0))
        self.assertEqual([e["stop"]["kind"] for e in got], ["start"])
        self.assertFalse(self.state()["busy"])

    def test_a_new_session_while_a_lost_conversation_is_picked_up_is_no_stop(self):
        self.dm.state.update(history=[{"role": "dm", "text": "Rain.", "t": time.time()}], session_id="old")
        runs = [[dict(failed("No conversation found with session ID: old"), num_turns=0)], []]

        def start():
            self.dm.resumed = bool(self.dm.state.get("session_id"))
            self.dm.proc = Claude(runs.pop(0))
            threading.Thread(target=self.dm._reader, args=(self.dm.proc,), daemon=True).start()
            if not runs:
                self.press_new_session()
        self.dm._start, self.dm._fetch_state = start, lambda why: ""
        self.dm._dm_turn("player", "I open the door", None, bridge.cfg())
        self.assertEqual(runs, [])
        self.after_new_session()

    def handover(self, *events):
        self.dm.state.update(history=[{"role": "dm", "text": "Rain.", "t": time.time()}], session_id="old")
        self.dm._start = lambda: None
        self.dm.proc = Claude(list(events))
        threading.Thread(target=self.dm._reader, args=(self.dm.proc,), daemon=True).start()
        self.dm._one(("handover", "asked"))
        return [e for e in self.dm.state["history"] if e["role"] == "error"]

    def test_a_limit_met_while_the_dm_writes_its_own_notes(self):
        got = self.handover(told_limits(1, "rejected"), LIMIT)
        self.assertEqual([(e["stop"]["kind"], bool(e.get("clip"))) for e in got], [("limit", True)])
        self.assertNotIn("last line", got[0]["text"])
        self.assertTrue(self.state()["stopped"])

    def test_a_passing_failure_there_is_the_refresh_s_own(self):
        self.assertEqual(self.handover(OVERLOADED), [])
        self.assertIsNone(self.state()["stopped"])

    def test_an_event_nobody_expected_does_not_end_the_reader(self):
        got = self.turn({"type": "rate_limit_event", "rate_limit_info": {"unifiedWindows": {"five_hour": {"utilization": 0.3,
                         "resetsAt": "soon"}}}}, dict(RETRY, attempt="four"), *SPOKE)
        self.assertEqual([e["role"] for e in got], ["dm"])


class ALineRightAfterAFailedOne(Base):
    def test_the_old_process_ending_late_does_not_end_the_new_turn(self):
        """Two lines waited: the first one's turn fails, and its process is gone only once the second one's turn has begun.
        That turn waits for its own answer, or its line would be lost with nobody told."""
        first, second = Claude([OVERLOADED]), Claude([])
        self.dm.kill = lambda: setattr(self.dm, "proc", None)
        self.dm._start = lambda: self.process(first)
        self.dm._dm_turn("player", "I open the door", None, bridge.cfg())

        def start():
            first.end()                                 # while the next process starts
            until(lambda: "exited" in self.log())
            self.process(second)
            threading.Timer(0.1, lambda: [second.lines.put(json.dumps(e) + "\n") for e in SPOKE]).start()
        self.dm._start = start
        self.dm._dm_turn("player", "I look inside", None, bridge.cfg())
        self.assertEqual([e["role"] for e in self.dm.state["history"]], ["error", "dm"])
        second.end()

    def log(self):
        with open(bridge.LOG) as f:
            return f.read()

    def process(self, proc):
        self.dm.proc = proc
        threading.Thread(target=self.dm._reader, args=(proc,), daemon=True).start()


class TheStatusLine(Base):
    def test_while_claude_code_tries_again(self):
        lines = []
        real = self.dm._trying_again

        def look(ev):
            real(ev)
            lines.append(self.state()["status"])
        self.dm._trying_again = look
        self.turn(dict(RETRY, attempt=1), RETRY, *SPOKE)
        self.assertEqual(lines, ["thinking", "having trouble reaching Claude"])
        self.assertIsNone(self.state()["stopped"])

    def test_the_words_after_the_trouble_put_it_back(self):
        self.dm.turn_kind, self.dm.busy, self.dm.status = "player", True, bridge.STATUS_TROUBLE
        self.dm.turn_text = []
        self.dm._reader(FakeProc([assistant(TXT("The door"))]))
        self.assertEqual(self.dm.status, "thinking")


class ThePlan(Base):
    def test_what_is_used_and_its_log(self):
        self.assertIsNone(bridge.claude_plan()["plan"])
        self.turn(told_limits(0.31), *SPOKE)
        got = bridge.claude_plan()["plan"]
        self.assertEqual([(w["name"], w["used"]) for w in got["windows"]], [("5-hour", 31), ("weekly", 62)])
        with open(bridge.CLAUDE_PLAN_LOG) as f:
            self.assertIn("5-hour 31% (resets ", f.read())

    def test_the_test_s_switch_fails_the_sandbox_s_turns_with_no_call(self):
        self.assertFalse(bridge.dm_stop_hold({"mode": "campaign", "fail": "limit"})["ok"])
        self.assertFalse(bridge.dm_stop_hold({"mode": "tutorial", "fail": "nonsense"})["ok"])
        self.assertFalse(bridge.dm_stop_hold({"mode": "tutorial", "fail": "limit", "via": "relay"})["ok"])
        self.assertTrue(bridge.dm_stop_hold({"mode": "tutorial", "fail": "limit", "back_in": 90})["ok"])
        got = self.turn()                         # a stand-in that never answers: it would hang if it were asked
        self.assertEqual(got[0]["stop"]["kind"], "limit")
        self.assertAlmostEqual(got[0]["stop"]["until"], time.time() + 90, delta=5)
        self.assertIsNone(self.dm.proc)
        self.assertFalse(self.state()["busy"])
        bridge.dm_stop_hold({"mode": "tutorial", "fail": None})
        self.assertEqual(self.turn(*SPOKE)[-1]["role"], "dm")


if __name__ == "__main__":
    unittest.main()
