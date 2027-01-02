"""Tests for gathering the table (gather.py and its place in bridge.py; brief project-files/briefs/gather-table.md,
issue #57). A faked clock throughout: every call is given its `now`. Run from dm-kit/panel:
python3 -m unittest test_gather"""
import json, os, queue, shutil, sys, tempfile, threading, time, types, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gather as GA  # noqa: E402
import bridge  # noqa: E402
import refresh as RF  # noqa: E402
import watch as W  # noqa: E402

T0 = 1_000_000.0
A = {"key": "uA", "name": "Sable", "pc": "Miri"}
B = {"key": "uB", "name": "Riki", "pc": "Lambert"}
C = {"key": "uC", "name": "Dustin", "pc": "Gundrik"}


def facts(**kw):
    f = {"wait": 15.0, "grace": 0.8, "fresh": 6.0, "max": 8, "fight": False, "busy": False, "table": {"miri", "lambert"}}
    f.update(kw)
    return f


def line(who, text, t):
    return ("player", f"[As {who['pc']}, played by {who['name']}] {text}"), dict(who, t=t)


class Hold:
    """The hold alone: a Gather whose puts go to a list."""

    def setUp(self):
        self.put, self.recs = [], []
        self.g = GA.Gather(self.put.append, write=self.recs.append)

    def send(self, who, text, now, f=None, t=None):
        item, meta = line(who, text, now if t is None else t)
        self.g.sent(who["key"], now)                     # the bridge's say(): they sent, so not typing
        return self.g.line(item, meta, f or facts(), now)

    def typing(self, who, now, on=True, f=None):
        self.g.signal(who["key"], who["name"], who["pc"], on, f or facts(), now)

    def batch(self, i=-1):
        it = self.put[i]
        self.assertEqual(it[0], "batch")
        return it


class TestHold(Hold, unittest.TestCase):
    def test_nobody_else_at_the_table_goes_at_once(self):
        self.assertEqual(self.send(A, "I look around.", T0, facts(table={"miri"})), "alone")
        self.assertEqual(self.put, [("player", "[As Miri, played by Sable] I look around.")])   # the item itself
        self.assertFalse(self.g.open())

    def test_nobody_typing_waits_only_the_grace(self):
        self.assertEqual(self.send(A, "I look around.", T0), "held")      # others at the table: a signal may be on
        self.g.check(facts(), T0 + 0.5)                                     # its way
        self.assertEqual(self.put, [])
        self.g.check(facts(), T0 + 0.8)
        self.assertEqual(len(self.batch()[1]), 1)
        self.assertEqual(self.recs[-1]["why"], "nobody is typing")

    def test_a_line_that_took_longer_than_the_grace_to_come_goes_at_once(self):
        self.assertEqual(self.send(A, "I look around.", T0 + 1.2, t=T0), "went")   # the gatekeeper's second
        self.assertEqual(self.batch()[3]["held_ms"], 1200)

    def test_held_while_another_types_and_let_go_when_they_stop(self):
        self.typing(B, T0 - 1)
        self.assertEqual(self.send(A, "I look around.", T0), "held")
        self.g.check(facts(), T0 + 3)
        self.assertEqual(self.put, [])
        self.assertEqual(self.g.waiting(T0 + 3, 6)["line"], "waiting for Riki to finish typing")
        self.typing(B, T0 + 4, on=False)
        self.assertEqual([i[1] for i in self.batch()[1]], ["[As Miri, played by Sable] I look around."])
        self.assertEqual((self.recs[-1]["why"], self.recs[-1]["waited_for"]), ("nobody is typing", ["Riki"]))
        self.assertIsNone(self.g.waiting(T0 + 4, 6))

    def test_let_go_when_the_other_sends_everyone_has_a_line_in(self):
        self.typing(B, T0 - 1)
        self.send(A, "I check the notice board.", T0)
        self.assertEqual(self.send(B, "I ask about rooms.", T0 + 2), "joined")
        b = self.batch()
        self.assertEqual(len(self.put), 1)
        self.assertEqual([i[1].split("] ")[1] for i in b[1]], ["I check the notice board.", "I ask about rooms."])
        self.assertEqual((b[3]["held_ms"], b[3]["why"]), (2000, "everyone has a line in"))
        self.assertEqual(self.recs[-1]["who"], ["Sable", "Riki"])

    def test_a_third_player_still_typing_keeps_it_open(self):
        f = facts(table={"miri", "lambert", "gundrik"})
        self.typing(B, T0 - 1, f=f)
        self.typing(C, T0 - 1, f=f)
        self.send(A, "One.", T0, f)
        self.send(B, "Two.", T0 + 1, f)
        self.assertEqual(self.put, [])                     # Dustin is still typing
        self.send(C, "Three.", T0 + 2, f)
        self.assertEqual(len(self.batch()[1]), 3)

    def test_never_longer_than_the_wait_from_when_it_was_typed(self):
        for s in range(0, 16, 2):
            self.typing(B, T0 - 1 + s)                     # B types on and on
        self.send(A, "I wait.", T0 + 1, t=T0)              # typed at T0, through the gate a second later
        self.g.check(facts(), T0 + 14.9)
        self.assertEqual(self.put, [])
        self.g.check(facts(), T0 + 15.0)
        self.assertEqual(self.batch()[3]["why"], "waited 15 s")
        self.assertEqual(self.batch()[3]["held_ms"], 15000)

    def test_stale_typing_counts_for_nothing(self):
        self.typing(B, T0 - 7)                             # an "on" older than 6 seconds, never an "off"
        self.assertEqual(self.send(A, "I look around.", T0 + 1, t=T0), "went")
        self.assertEqual(self.recs[-1]["waited_for"], [])
        self.typing(B, T0 + 5)
        self.assertEqual(self.send(A, "And again.", T0 + 10.9, t=T0 + 10), "held")     # 5.9 s old: still typing
        self.g.check(facts(), T0 + 11.1)
        self.assertEqual(self.recs[-1]["why"], "nobody is typing")                     # 6.1 s: no longer

    def test_the_senders_second_line_holds(self):
        self.typing(B, T0 - 1)
        self.send(A, "I draw my sword.", T0)
        self.typing(A, T0 + 1)                             # A types a second line
        self.typing(B, T0 + 2, on=False)                   # B gives up
        self.assertEqual(self.put, [])
        self.assertEqual(self.send(A, "And step in front of Lambert.", T0 + 4), "joined")
        self.g.check(facts(), T0 + 4.5)
        b = self.batch()
        self.assertEqual(len(b[1]), 2)
        self.assertEqual(b[3]["why"], "nobody is typing")

    def test_a_line_clears_its_senders_typing_as_it_comes(self):
        self.typing(B, T0 - 1)                             # B's line is on its way through the gatekeeper
        self.send(A, "I look around.", T0)
        item, meta = line(B, "Me too.", T0 + 1)
        self.assertEqual(self.g.line(item, meta, facts(), T0 + 2), "joined")   # no sent() first: line() clears B
        self.assertEqual(len(self.batch()[1]), 2)
        self.assertEqual(self.g.typing.now(T0 + 2, 6), [])
        self.typing(A, T0 + 3)                             # the sender's own gate signal never opens a hold for them
        item, meta = line(A, "Again.", T0 + 3)
        self.assertEqual(self.g.line(item, meta, facts(), T0 + 4), "went")        # past the grace: nobody else types
        self.assertEqual(self.recs[-1]["waited_for"], [])

    def test_no_hold_in_a_fight_with_the_desk_or_with_the_wait_off(self):
        self.typing(B, T0 - 1)
        self.assertEqual(self.send(A, "One.", T0, facts(fight=True)), "fight")      # the bridge's fight is the desk too
        self.assertEqual(self.send(A, "Two.", T0 + 1, facts(wait=0)), "off")
        self.assertEqual(self.send(A, "Three.", T0 + 2, facts(busy=True)), "busy")
        self.assertEqual([i[0] for i in self.put], ["player"] * 3)
        self.assertEqual(self.g.counts["straight"], {"fight": 1, "off": 1, "busy": 1})

    def test_a_fight_starting_lets_the_hold_go(self):
        self.typing(B, T0 - 1)
        self.send(A, "I look around.", T0)
        self.g.check(facts(fight=True), T0 + 1)
        self.assertEqual(self.batch()[3]["why"], "a fight started")

    def test_a_whisper_goes_alone_and_the_hold_carries_on(self):
        self.typing(B, T0 - 1)
        self.send(A, "I look around.", T0)
        whisper = ("raw", "[Private whisper ...]", "Lambert")
        self.g.put_now(whisper)
        self.assertEqual(self.put, [whisper])
        self.assertTrue(self.g.open())
        self.send(B, "Me too.", T0 + 2)
        self.assertEqual(len(self.batch()[1]), 2)

    def test_a_roll_takes_the_held_lines_with_it(self):
        self.typing(B, T0 - 1)
        self.send(A, "I search the desk.", T0)
        roll = ("roll", "Miri rolled Perception: 23 against 30, +1 SL, Success.")
        self.g.roll(roll, T0 + 2)
        b = self.batch()
        self.assertEqual(len(self.put), 1)
        self.assertEqual(b[1][-1], roll)
        self.assertEqual((self.recs[-1]["rolls"], self.recs[-1]["why"]), (1, "a roll came"))
        self.g.roll(roll, T0 + 3)                          # no hold: the roll alone, as today
        self.assertEqual(self.put[-1], roll)

    def test_another_turn_lets_the_held_lines_go_first(self):
        self.typing(B, T0 - 1)
        self.send(A, "I look around.", T0)
        started = ("roll", "Combat started ...", None, {"views": ["v"]})
        self.g.then(started, "a fight started", T0 + 1)
        self.assertEqual(self.put[0][0], "batch")
        self.assertEqual(self.put[1], started)

    def test_max_lines_lets_it_go(self):
        f = facts(max=3, table={"miri", "lambert", "gundrik"})
        self.typing(C, T0 - 1, f=f)
        for i in range(3):
            self.send(A, f"Line {i}.", T0 + i * 0.1, f)
        self.assertEqual(self.batch()[3]["why"], "3 lines in")

    def test_the_wait_switched_off_while_held(self):
        self.typing(B, T0 - 1)
        self.send(A, "I look around.", T0)
        self.g.check(facts(wait=0), T0 + 1)
        self.assertEqual(self.batch()[3]["why"], "the wait was switched off")

    def test_a_typing_seen_player_is_at_the_table_when_hand_js_cannot_say(self):
        self.typing(B, T0 - 100, on=False)                 # B sent a signal a while ago
        self.assertEqual(self.send(A, "I look around.", T0, facts(table=None)), "held")
        self.g.check(facts(table=None), T0 + 0.8)
        self.assertEqual(self.recs[-1]["why"], "nobody is typing")
        self.g.typing.who["uB"]["seen"] = T0 - GA.SEEN_SECONDS - 1
        self.assertEqual(self.send(A, "Again.", T0 + 2, facts(table=None)), "alone")

    def test_a_line_in_the_gate_counts_as_typing_past_the_fresh_time(self):
        self.g.pend("uB", "g1", "Riki", "Lambert", T0 - 1)
        self.assertEqual(self.send(A, "I look around.", T0), "held")
        self.g.check(facts(), T0 + 10)
        self.assertEqual(self.put, [])                     # B's line is still being sorted
        self.assertEqual(self.g.waiting(T0 + 10, 6)["typing"], [{"id": "uB", "name": "Riki"}])
        self.g.check(facts(), T0 + 14.9)
        self.assertEqual(self.put, [])
        self.g.check(facts(), T0 + 15)
        self.assertEqual(self.recs[-1]["why"], "waited 15 s")
        self.g.pend("uB", "g2", "Riki", "Lambert", T0 + 20)
        self.assertEqual(len(self.g.typing.now(T0 + 20 + GA.PENDING_SECONDS, 6)), 0)   # a lost one stops counting

    def test_the_senders_own_trip_through_the_gate_is_not_waiting_for_them(self):
        self.typing(B, T0 - 1)
        self.g.pend("uA", "gA", "Sable", "Miri", T0)       # A's line in the gate
        item, meta = line(A, "I look around.", T0)
        self.assertEqual(self.g.line(item, meta, facts(), T0 + 1), "held")
        w = self.g.waiting(T0 + 1, 6)
        self.assertEqual([x["id"] for x in w["typing"]], ["uB"])
        self.g.unpend("uA", "gA")
        self.typing(B, T0 + 2, on=False)
        self.assertEqual(self.recs[-1]["waited_for"], ["Riki"])

    def test_counts_and_view(self):
        self.typing(B, T0 - 1)
        self.send(A, "I look around.", T0)
        v = self.g.view(T0 + 1, 6)
        self.assertEqual(v["typing"], [{"name": "Riki", "pc": "Lambert", "seconds": 2.0}])
        self.assertEqual(v["hold"]["lines"], [{"who": "Sable", "pc": "Miri", "age": 1.0}])
        self.send(B, "Me too.", T0 + 2)
        v = self.g.view(T0 + 3, 6)
        self.assertIsNone(v["hold"])
        self.assertEqual((v["counts"]["holds"], v["counts"]["held_lines"]), (1, 2))
        self.assertEqual(v["last"]["why"], "everyone has a line in")
        json.dumps(v)


class TestText(unittest.TestCase):
    def test_waiting_line(self):
        self.assertEqual(GA.waiting_line(["Riki"]), "waiting for Riki to finish typing")
        self.assertEqual(GA.waiting_line(["Riki", "Sable", "Riki"]), "waiting for Riki and Sable to finish typing")
        self.assertEqual(GA.waiting_line(["Riki", "Sable", "Dustin"]), "waiting for the others to finish typing")
        self.assertIsNone(GA.waiting_line([]))

    def test_pc_key(self):
        self.assertEqual(GA.pc_key("Miri Starling (Tutorial)"), "miri")
        self.assertEqual(GA.pc_key("  Gundrik Gimlisnev"), "gundrik")
        self.assertEqual(GA.pc_key(None), "")

    def test_config(self):
        d = tempfile.mkdtemp()
        try:
            p = os.path.join(d, "gather-config.json")
            self.assertEqual(GA.load_config(p), GA.DEFAULTS)            # missing
            with open(p, "w") as f:
                f.write("{broken")
            self.assertEqual(GA.load_config(p), GA.DEFAULTS)
            with open(p, "w") as f:
                json.dump({"wait_seconds": 0, "max_lines": 99, "merge_busy": "no", "grace_seconds": 1.5}, f)
            c = GA.load_config(p)
            self.assertEqual((c["wait_seconds"], c["max_lines"], c["merge_busy"], c["grace_seconds"]), (0, 8, True, 1.5))
        finally:
            shutil.rmtree(d, ignore_errors=True)

    def test_config_is_read_again_when_the_file_changes(self):
        d = tempfile.mkdtemp()
        try:
            p = os.path.join(d, "gather-config.json")
            with open(p, "w") as f:
                json.dump({"wait_seconds": 10}, f)
            self.assertEqual(GA.load_config(p)["wait_seconds"], 10)
            GA.load_config(p)["wait_seconds"] = 99                     # a copy: the cache is not changed
            self.assertEqual(GA.load_config(p)["wait_seconds"], 10)
            with open(p, "w") as f:
                json.dump({"wait_seconds": 0, "max_lines": 4}, f)
            self.assertEqual(GA.load_config(p)["wait_seconds"], 0)
        finally:
            shutil.rmtree(d, ignore_errors=True)

    def test_the_repo_config_is_the_briefs(self):
        self.assertEqual(GA.load_config(os.path.join(os.path.dirname(os.path.abspath(__file__)), "gather-config.json")),
                         {"wait_seconds": 15, "grace_seconds": 0.8, "typing_fresh_seconds": 6, "merge_busy": True,
                          "max_lines": 8, "roll_wait_seconds": 4, "breath_seconds": 1})   # the last two with #201 and #234


P1 = ("player", "[As Miri, played by Sable] I check the notice board.", None, {"views": ["[In view of Miri, from x] a"]})
P2 = ("player", "[As Lambert, played by Riki] I ask the innkeeper about rooms.")
R1 = ("roll", "Miri rolled Perception: 23 against 30, +1 SL, Success.")
HIT = ("roll", "Lambert hits the Goblin for 6 Wounds.")
WH = ("raw", "[Private whisper from Riki (Lambert)] I pocket the ring.", "Lambert")
ALERT, QUIET, HANDOVER = ("alert", ""), ("quiet", ""), ("handover", "why")
READY = ("raw", "[Ready check] Everyone is ready.")
STARTED = ("roll", "Combat started. Round 1 ...", None, {"views": ["v"]})


class TestRiders(unittest.TestCase):
    def test_takes_players_lines_rolls_and_fight_lines_in_order(self):
        group, left = GA.riders(P1, [R1, P2, HIT], 8)
        self.assertEqual(group, [P1, R1, P2, HIT])
        self.assertEqual(left, [])

    def test_steps_over_a_whisper_and_stops_at_what_may_not_ride(self):
        for stop in (ALERT, QUIET, HANDOVER, READY, STARTED):
            group, left = GA.riders(P1, [P2, WH, R1, stop, HIT], 8)
            self.assertEqual(group, [P1, P2, R1], stop)
            self.assertEqual(left, [WH, stop, HIT], stop)

    def test_what_may_not_ride_takes_nothing(self):
        for first in (WH, ALERT, QUIET, HANDOVER, READY, STARTED):
            self.assertEqual(GA.riders(first, [P2, R1], 8), ([first], [P2, R1]))

    def test_max_lines_and_batches(self):
        batch = ("batch", [P1, P2], None, {"held_ms": 900})
        group, left = GA.riders(batch, [R1, HIT, P2], 3)
        self.assertEqual(group, [P1, P2, R1])
        self.assertEqual(left, [HIT, P2])
        self.assertEqual(GA.held_of(batch), 900)
        self.assertIsNone(GA.held_of(P1))
        self.assertEqual([GA.lines_in(x) for x in (batch, P1, R1, WH, ALERT, QUIET)], [2, 1, 1, 1, 0, 0])


class TestMerged(unittest.TestCase):
    def test_the_head_once_each_lines_own_head_one_view_per_pc(self):
        v1 = "[In view of Miri (Tutorial), from the door] old"
        v2 = "[In view of Lambert, from the bar] bar"
        v3 = "[In view of Miri, from the stairs] new"
        items = [("player", "[Back from a break.]\n[As Miri, played by Sable] One.", None, {"views": [v1]}),
                 ("player", "[Back from a break.]\n[As Lambert, played by Riki] Two.", None, {"views": [v2]}),
                 R1, ("player", "[As Miri, played by Sable] Three.", None, {"views": [v3]})]
        kind, text, extra = GA.merged(items)
        self.assertEqual(kind, "player")
        self.assertEqual(text.split("\n"), [
            "[Back from a break.]", GA.HEAD, "[As Miri, played by Sable] One.", "[As Lambert, played by Riki] Two.",
            "[Roll made in Foundry] Miri rolled Perception: 23 against 30, +1 SL, Success.",
            "[As Miri, played by Sable] Three."])
        self.assertEqual(text.count(GA.HEAD), 1)
        self.assertEqual(extra, {"views": [v3, v2]})       # the newest of each PC, in the order they first spoke

    def test_rolls_only(self):
        kind, text, extra = GA.merged([R1, HIT])
        self.assertEqual(kind, "roll")
        self.assertEqual(text, f"{GA.HEAD}\n[Roll made in Foundry] {R1[1]}\n[Roll made in Foundry] {HIT[1]}")
        self.assertEqual(extra, {})


# ---------- in the bridge ----------
class FakeDM(bridge.DM):
    """A DM with no Claude process, worker thread or saved state."""

    def __init__(self, mode="tutorial"):
        self.mode = mode
        self.state = {"session_id": "s1", "history": [], "last_used": time.time()}
        self.lock, self.ev_lock = threading.RLock(), threading.Lock()
        self.events, self.spans, self.turn_alerts, self.recent_chat = [], [], [], []
        self.sched = W.AlertScheduler()
        self.inbox = queue.Queue()
        self.busy, self.status = False, "thinking"
        self.turn_kind = self.turn_whisper = None
        self.ready = types.SimpleNamespace(tick=lambda now: [], cur=None, player_note=lambda: "", view=lambda now: None)
        self.turns, self.composed = [], []

    def _save(self):
        pass

    def fresh_if_stale(self, now=None):
        return False

    def _compose(self, kind, text, c, extra=None, desk=None):
        self.composed.append((kind, text, extra))
        return f"<{kind}|{text}|{json.dumps(extra or {}, sort_keys=True)}>"

    def _turn(self, kind, prompt, whisper_pc, c):
        self.turns.append({"kind": kind, "prompt": prompt, "whisper": whisper_pc, "lines": self.turn_lines,
                           "held_ms": self.turn_held_ms})


class Bridge(unittest.TestCase):
    KEYS = ("LOG", "SCREEN_LOG", "GATE_LOG", "GATHER_LOG", "USAGE_LOG", "HAND", "GATE", "ENGINE", "SCRIBE", "TABLE",
            "HAND_STATE")

    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.saved = {k: getattr(bridge, k) for k in self.KEYS}
        self.saved_hold = dict(bridge.GATHER_HOLD)
        for k in ("LOG", "SCREEN_LOG", "GATE_LOG"):
            setattr(bridge, k, os.path.join(self.tmp, k.lower() + ".log"))
        bridge.GATHER_LOG = os.path.join(self.tmp, "gather.log")
        bridge.USAGE_LOG = os.path.join(self.tmp, "usage.jsonl")
        bridge.HAND = bridge.GATE = bridge.ENGINE = bridge.SCRIBE = None
        bridge.TABLE = {"seen": time.time(), "paused": False, "scene": "Inn", "mode": None, "combat": False}
        users = [{"id": "uA", "name": "Sable", "pc": "Miri Starling (Tutorial)", "owner": False, "active": True},
                 {"id": "uB", "name": "Riki", "pc": "Lambert Georgroch (Tutorial)", "owner": False, "active": True},
                 {"id": "uC", "name": "Dustin", "pc": "Gundrik Gimlisnev (Tutorial)", "owner": True, "active": False}]
        bridge.HAND_STATE = {"tutorial": {"t": time.time(), "users": users, "tokens": [], "score": {}}}
        bridge.GATHER_HOLD.clear()
        self.dm = FakeDM()
        self.dm._fight_on = lambda: bool(bridge.TABLE.get("combat"))

    def tearDown(self):
        for k, v in self.saved.items():
            setattr(bridge, k, v)
        bridge.GATHER_HOLD.clear()
        bridge.GATHER_HOLD.update(self.saved_hold)
        shutil.rmtree(self.tmp, ignore_errors=True)

    def say(self, who, text, uid):
        self.dm.say(f"[As {who}] {text}", "player", user_id=uid)

    def typing(self, uid, name, pc, on=True):
        return self.dm.typing_signal({"user_id": uid, "user": name, "pc": pc, "on": on})

    def queued(self):
        out = []
        while not self.dm.inbox.empty():
            out.append(self.dm.inbox.get_nowait())
        return out

    def test_a_line_waits_for_the_other_player_and_both_go_in_one_turn(self):
        self.typing("uB", "Riki", "Lambert")
        self.say("Miri, played by Sable", "I check the notice board.", "uA")
        self.assertEqual(self.dm.state["history"][-1]["text"], "[As Miri, played by Sable] I check the notice board.")
        self.assertTrue(self.dm.inbox.empty())                            # in the log at once, held from the DM
        st = self.dm.snapshot()
        self.assertEqual(st["waiting"]["line"], "waiting for Riki to finish typing")
        self.assertFalse(st["busy"])
        self.assertEqual(self.dm.facts()["held"], True)
        self.assertIn("lines held", RF.blocks(self.dm.facts(), time.time()))
        self.say("Lambert, played by Riki", "I ask the innkeeper about rooms.", "uB")
        got = self.queued()
        self.assertEqual(len(got), 1)
        self.assertEqual(got[0][0], "batch")
        self.dm._work(got[0])
        self.assertEqual(len(self.dm.turns), 1)
        t = self.dm.turns[0]
        self.assertEqual((t["kind"], t["lines"]), ("player", 2))
        self.assertLess(t["held_ms"], 2000)
        kind, text, extra = self.dm.composed[0]
        self.assertEqual(text.split("\n"), [GA.HEAD, "[As Miri, played by Sable] I check the notice board.",
                                            "[As Lambert, played by Riki] I ask the innkeeper about rooms."])
        with open(bridge.GATHER_LOG, encoding="utf-8") as f:
            rec = json.loads(f.readlines()[-1])
        self.assertEqual((rec["lines"], rec["why"], rec["waited_for"], rec["mode"]),
                         (2, "everyone has a line in", ["Riki"], "tutorial"))
        self.assertIsNone(self.dm.snapshot()["waiting"])

    def test_one_line_alone_is_todays_prompt_byte_for_byte(self):
        bridge.HAND_STATE["tutorial"]["users"] = bridge.HAND_STATE["tutorial"]["users"][:1]   # Sable alone
        self.dm.say("[As Miri, played by Sable] I look around.", "player", user_id="uA")
        got = self.queued()
        self.assertEqual(got, [("player", "[As Miri, played by Sable] I look around.")])     # not a batch
        self.dm._work(got[0])
        alone = self.dm.turns[-1]
        self.dm._one(("player", "[As Miri, played by Sable] I look around."))               # the path before this build
        self.assertEqual(alone["prompt"], self.dm.turns[-1]["prompt"])
        self.assertEqual(self.dm.composed[0], ("player", "[As Miri, played by Sable] I look around.", {}))
        self.assertEqual((alone["lines"], alone["held_ms"]), (1, 0))

    def test_a_held_batch_of_one_is_todays_prompt_too(self):
        item = ("player", "[As Miri, played by Sable] I look around.", None, {"views": ["v"]})
        self.dm._work(("batch", [item], None, {"held_ms": 800, "why": "nobody is typing"}))
        self.dm._one(item)
        self.assertEqual(self.dm.turns[0]["prompt"], self.dm.turns[1]["prompt"])
        self.assertEqual(self.dm.turns[0]["held_ms"], 800)

    def test_a_whisper_during_a_hold_goes_alone_and_privately(self):
        self.typing("uB", "Riki", "Lambert")
        self.say("Miri, played by Sable", "I look around.", "uA")
        self.dm.say("I pocket the ring.", "whisper", who="Riki", pc="Lambert", user_id="uB")
        got = self.queued()
        self.assertEqual([g[0] for g in got], ["raw"])
        self.assertEqual(got[0][2], "Lambert")
        self.assertTrue(self.dm.gather.open())
        self.dm._work(got[0])
        self.assertEqual(self.dm.turns[-1]["whisper"], "Lambert")

    def test_a_roll_during_a_hold_is_one_turn_with_the_held_lines(self):
        self.typing("uB", "Riki", "Lambert")
        self.say("Miri, played by Sable", "I search the desk.", "uA")
        self.dm.say("Miri rolled Perception: 23 against 30, +1 SL, Success.", "roll")
        got = self.queued()
        self.assertEqual(len(got), 1)
        self.dm._work(got[0])
        self.assertEqual(len(self.dm.turns), 1)
        self.assertEqual(self.dm.turns[0]["lines"], 2)
        self.assertTrue(self.dm.composed[0][1].endswith(
            "[Roll made in Foundry] Miri rolled Perception: 23 against 30, +1 SL, Success."))

    def test_no_hold_in_a_fight_or_with_the_fight_desk(self):
        self.typing("uB", "Riki", "Lambert")
        bridge.TABLE["combat"] = True
        self.say("Miri, played by Sable", "I dodge.", "uA")
        self.assertEqual(self.queued(), [("player", "[As Miri, played by Sable] I dodge.")])
        bridge.TABLE["combat"] = False
        self.dm.desk = object()
        self.say("Miri, played by Sable", "I dodge again.", "uA")
        self.assertEqual(len(self.queued()), 1)
        self.assertFalse(self.dm.gather.open())

    def test_the_fight_desk_takes_its_lines_one_at_a_time(self):
        self.dm.desk = object()
        self.dm.inbox.put(P2)
        self.assertEqual(self.dm._take_group(P1), [P1])
        self.assertEqual(self.queued(), [P2])

    def test_the_wait_at_0_holds_nothing_and_the_busy_merge_still_works(self):
        self.assertEqual(bridge.gather_hold("tutorial", {"wait_seconds": 0}, 60)["set"], {"wait_seconds": 0})
        self.assertEqual(self.dm.gather_cfg()["wait_seconds"], 0)
        self.typing("uB", "Riki", "Lambert")
        self.say("Miri, played by Sable", "One.", "uA")
        self.say("Lambert, played by Riki", "Two.", "uB")
        got = self.queued()
        self.assertEqual([g[0] for g in got], ["player", "player"])
        self.dm.inbox.put(got[1])
        self.dm._work(got[0])
        self.assertEqual(len(self.dm.turns), 1)
        self.assertEqual(self.dm.turns[0]["lines"], 2)
        self.assertEqual(self.dm.gather.counts["straight"], {"off": 2})
        bridge.gather_hold("tutorial", {}, 0)                          # 0 seconds ends the switch
        self.assertEqual(self.dm.gather_cfg()["wait_seconds"], 15)

    def test_the_busy_merge_in_the_worker(self):
        self.dm.inbox.put(R1)
        self.dm.inbox.put(WH)
        self.dm.inbox.put(P2)
        self.dm.inbox.put(ALERT)
        self.dm.inbox.put(HIT)
        self.dm._work(P1)
        self.assertEqual(self.dm.turns[0]["lines"], 3)
        self.assertEqual(self.dm.composed[0][1].split("\n")[1:],
                         [P1[1], "[Roll made in Foundry] " + R1[1], P2[1]])
        self.assertEqual(self.dm.composed[0][2], {"views": P1[3]["views"]})
        self.assertEqual(self.queued(), [WH, ALERT, HIT])
        self.assertEqual(self.dm.gather.counts["together_turns"], 1)

    def breath(self, seconds, **more):
        cfg = os.path.join(self.tmp, "gather-config.json")
        with open(cfg, "w") as f:
            json.dump({"breath_seconds": seconds, **more}, f)
        saved, bridge.GATHER_CONFIG = bridge.GATHER_CONFIG, cfg
        self.addCleanup(lambda: setattr(bridge, "GATHER_CONFIG", saved))

    def test_in_a_fight_what_comes_in_the_same_second_goes_in_one_turn(self):     # 2027-01-02 07:59:34 and 08:12:57 (#234)
        self.breath(0.4)
        bridge.TABLE["combat"] = True
        self.dm.inbox.put(HIT)
        late = threading.Timer(0.1, lambda: self.dm.inbox.put(P2))
        late.start()
        item = self.dm._next()
        late.join()
        self.dm._work(item)
        self.assertEqual([t["lines"] for t in self.dm.turns], [2])
        self.assertTrue(self.dm.inbox.empty())

    def test_the_line_stands_in_the_inbox_while_the_breath_lasts(self):           # (the table reads "thinking", no nudge slips in)
        self.breath(0.4)
        bridge.TABLE["combat"] = True
        self.dm.inbox.put(HIT)
        seen = []
        look = threading.Timer(0.1, lambda: seen.append(self.dm.inbox.empty()))
        look.start()
        self.assertEqual(self.dm._next(), HIT)
        look.join()
        self.assertEqual(seen, [False])

    def test_no_breath_outside_a_fight_nor_for_what_stands_alone(self):
        self.breath(5)
        for combat, item in ((False, HIT), (True, ALERT), (True, WH), (True, STARTED), (True, P2)):     # (P2: a player's line never waits in a fight)
            bridge.TABLE["combat"] = combat
            self.dm.inbox.put(item)
            t0 = time.time()
            self.assertEqual(self.dm._next(), item)
            self.assertLess(time.time() - t0, 1, item)

    def test_merge_busy_off_takes_one(self):
        cfg = os.path.join(self.tmp, "gather-config.json")
        with open(cfg, "w") as f:
            json.dump({"merge_busy": False}, f)
        saved, bridge.GATHER_CONFIG = bridge.GATHER_CONFIG, cfg
        try:
            self.dm.inbox.put(P2)
            self.assertEqual(self.dm._take_group(P1), [P1])
        finally:
            bridge.GATHER_CONFIG = saved

    def test_no_alert_nudge_or_refresh_starts_during_a_hold(self):
        self.typing("uB", "Riki", "Lambert")
        self.say("Miri, played by Sable", "I look around.", "uA")
        asked = []
        self.dm.sched.decide = lambda *a, **k: asked.append("decide") or "alert"
        self.dm.refresh_due = lambda *a, **k: asked.append("refresh") or True
        now = time.time()
        self.dm.tick(now + 1, bridge.cfg())                         # Riki still typing
        self.assertEqual((asked, self.queued()), ([], []))
        self.typing("uB", "Riki", "Lambert", on=False)
        self.dm.tick(now + 2, bridge.cfg())                         # let go: now a turn may start again
        self.assertEqual([q[0] for q in self.queued()], ["batch", "alert"])

    def test_the_usage_line_carries_lines_and_held_ms(self):
        self.dm.meter = types.SimpleNamespace(finish=lambda ev: {"in": 10, "out": 5})
        self.dm.turn_kind, self.dm.turn_lines, self.dm.turn_held_ms = "player", 2, 1800
        self.dm._metered({})
        self.dm.meter = types.SimpleNamespace(finish=lambda ev: {"in": 10, "out": 5})
        self.dm.turn_kind, self.dm.turn_lines, self.dm.turn_held_ms = "alert", 0, None
        self.dm._metered({})
        with open(bridge.USAGE_LOG, encoding="utf-8") as f:
            recs = [json.loads(l) for l in f]
        self.assertEqual((recs[0]["lines"], recs[0]["held_ms"]), (2, 1800))
        self.assertEqual(recs[1]["lines"], 0)
        self.assertNotIn("held_ms", recs[1])

    def test_a_lost_conversation_takes_its_lines_to_the_fresh_one(self):
        def turn(kind, prompt, whisper_pc, c):
            self.dm.turns.append((self.dm.turn_lines, self.dm.turn_held_ms))
            self.dm.lost = not self.dm.lost
        self.dm._turn = turn
        self.dm.lost = False
        self.dm._recover = lambda kind, prompt, w, c: (
            setattr(self.dm, "turn_lines", self.dm.recover_lines[0]),
            setattr(self.dm, "turn_held_ms", self.dm.recover_lines[1]), self.dm.turns.append(self.dm.recover_lines))
        self.dm._dm_turn("player", "p", None, {}, lines=3, held_ms=900)
        self.assertEqual(self.dm.turns, [(3, 900), (3, 900)])

    def test_a_gated_line_counts_as_typing_until_it_is_out_of_the_gate(self):
        now = time.time()
        meta = {"t": now, "key": "uA", "name": "Sable", "pc": "Miri"}
        self.dm.gather.pend("uB", "g1", "Riki", "Lambert", now)              # what say() does for a gated line
        self.dm.gather.line(("player", "[As Miri, played by Sable] x"), meta, self.dm._gather_facts(), now)
        self.dm._gather_check(now + 9)                                          # longer than a typing signal lasts
        self.assertTrue(self.dm.gather.open())
        self.assertEqual(self.dm.snapshot()["waiting"]["line"], "waiting for Riki to finish typing")
        self.dm._gate_unpend({"asker": {"id": "uB", "name": "Riki"}, "gid": "g1"})   # routed elsewhere (a helper)
        self.dm._gather_check(now + 1)                                         # the next tick, past the grace
        self.assertEqual(self.queued()[0][0], "batch")

    def test_a_gate_error_still_unpends(self):
        self.dm.gather.pend("uB", "g2", "Riki", "Lambert", time.time())
        passed = []
        self.dm._gate_pass = lambda it, why: passed.append(why)
        self.dm._gate_lost({"gate": "on", "straight": None, "asker": {"id": "uB", "name": "Riki"}, "gid": "g2"},
                           RuntimeError("x"))
        self.assertEqual(len(passed), 1)
        self.assertEqual(self.dm.gather.typing.now(time.time(), 6), [])

    def test_a_gm_login_counts_at_the_table_only_once_it_types(self):
        bridge.HAND_STATE["tutorial"]["users"].append({"id": "uG", "name": "Gamemaster", "pc": "Gundrik Gimlisnev",
                                                       "owner": True, "active": True, "gm": True})
        self.assertEqual(self.dm._table_pcs(time.time()), {"miri", "lambert"})

    def test_the_table_from_hand_js(self):
        self.assertEqual(self.dm._table_pcs(time.time()), {"miri", "lambert"})     # Dustin is not logged in
        for u in bridge.HAND_STATE["tutorial"]["users"]:
            u.pop("active")
        self.assertIsNone(self.dm._table_pcs(time.time()))                       # an older hand.js: can't say
        bridge.HAND_STATE["tutorial"]["t"] = time.time() - bridge.HAND_STATE_SECONDS - 1
        self.assertIsNone(self.dm._table_pcs(time.time()))

    def test_gather_status_and_the_switch(self):
        self.assertFalse(bridge.gather_hold("tutorial", {"wait_seconds": 99}, 60)["ok"])
        self.assertFalse(bridge.gather_hold("tutorial", {"colour": 5}, 60)["ok"])
        self.assertFalse(bridge.gather_hold("elsewhere", {"wait_seconds": 5}, 60)["ok"])
        bridge.gather_hold("tutorial", {"fight": True}, 60)
        self.assertTrue(self.dm._gather_facts()["fight"])
        self.typing("uB", "Riki", "Lambert")
        st = self.dm.gather_status()
        self.assertEqual((st["mode"], st["settings"]["wait_seconds"], st["switch"]["fight"]), ("tutorial", 15, True))
        self.assertEqual(st["table"], ["lambert", "miri"])
        self.assertEqual(st["typing"][0]["name"], "Riki")
        json.dumps(st)


if __name__ == "__main__":
    unittest.main()
