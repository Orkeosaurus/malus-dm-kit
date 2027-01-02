"""Tests for the Rule Zero check's place in the bridge (bridge_rule_zero.py; brief project-files/briefs/rule-zero-check.md,
issue #127). No Claude, no Foundry: the warm processes are a fake that marks the sentences a test names.
Run from the panel folder: python -m unittest test_rule_zero_bridge -v"""
import json, os, tempfile, threading, time, types, unittest
from unittest import mock

import bridge
import roll_desk as RD
import rule_zero as Z
import scene as SC
import table_hand as TH
import watch as W
from test_do_lines import BridgeBase, assistant, TXT, TOOL, RESULT

SLIP, SLIP2, CLEAN = "Marten leans on the bar.", "He sighs.", "The rain falls."
USERS = [{"id": "uL", "name": "Lee", "pc": "Marten Rook", "active": True, "species": "Dwarf", "career": "Carter"},
         {"id": "uK", "name": "Kim", "pc": "Ysolde", "active": True, "species": "High Elf", "career": "Witch Hunter"},
         {"id": "g", "name": "Gamemaster", "pc": None, "active": True, "gm": True}]


class FakeCrew:
    """The check's warm processes: every reader marks the parts that hold one of these words, and every second look agrees."""

    def __init__(self, *marks, why=None, ms=700):
        self.marks, self.why, self.ms, self.reads, self.woken, self.closed, self.idled = marks, why, ms, [], 0, 0, 0
        self.gate = threading.Event()
        self.gate.set()

    def read(self, text, party, entries, mode="campaign", seconds=Z.SECONDS, waits=False):
        self.reads.append({"text": text, "party": party, "entries": entries, "mode": mode, "seconds": seconds})
        self.gate.wait(5)

        def ask(prompt, s):
            rows = Z.questions(Z.pieces(text, party))
            said = [f"{n} | Marten | slip: acts" if any(m in row.words for m in self.marks) else f"{n} | the rain | other"
                    for n, row in rows.items()]
            return ["\n".join(said)], self.ms, self.why
        return Z.check(text, party, entries, ask, None, need=1)

    def ready(self):
        return True

    def gates(self):
        return []

    def wake(self):
        self.woken += 1

    def close(self):
        self.closed += 1

    def idle(self, now=None):
        self.idled += 1


class Base(BridgeBase):
    def setUp(self):
        super().setUp()
        self.was = {k: getattr(bridge, k) for k in ("RULE_ZERO", "RULE_ZERO_LOG", "HAND_CONFIG", "TUTORIAL_RUN_FILE", "SANDBOX_LOG")}
        bridge.SANDBOX_LOG = os.path.join(self.tmp, "sandbox-log.md")
        bridge.RULE_ZERO_LOG = os.path.join(self.tmp, "rule-zero.log")
        bridge.TUTORIAL_RUN_FILE = os.path.join(self.tmp, "tutorial-run.json")
        self.config = os.path.join(self.tmp, "hand-config.json")
        self.switch("cut")
        bridge.HAND = TH.Hand(self.config, usage_log=bridge.USAGE_LOG)
        bridge.HAND_STATE["tutorial"]["users"] = [dict(u) for u in USERS]
        bridge.RULE_ZERO_HOLD.clear()
        self.crew = bridge.RULE_ZERO = FakeCrew("leans", "sighs")
        self.dm._after_reply = lambda: None
        self.rendered = []
        self.dm._render_beats = lambda clip, beats: self.rendered.append((clip, [b.get("say") for b in beats]))

    def tearDown(self):
        for k, v in self.was.items():
            setattr(bridge, k, v)
        bridge.RULE_ZERO_HOLD.clear()
        super().tearDown()

    def switch(self, to, campaign="off", **more):
        with open(self.config, "w") as f:
            json.dump({"on": True, "rule_zero": {"tutorial": to, "campaign": campaign, **more}}, f)

    def told(self):
        return [line for _, line in self.dm.rz_told]

    def shown(self):
        return [e["text"] for e in self.dm.state["history"] if e["role"] == "dm"]

    def turn(self, *texts, kind="player", whisper=None):
        """A DM turn: a tool call between its texts."""
        ev = []
        for i, t in enumerate(texts):
            ev.append(assistant(*([TXT(t)] + ([TOOL] if i < len(texts) - 1 else []))))
        self.dm._begin_turn(kind, whisper)
        self.run_turn(kind, ev + [dict(RESULT, result=texts[-1])], whisper)

    def log(self, wait=None):
        until = time.time() + 5
        while True:
            got = Z.records(bridge.RULE_ZERO_LOG)
            if wait is None or len(got) >= wait or time.time() > until:
                return got
            time.sleep(0.01)

    def bridge_log(self):
        with open(bridge.LOG, encoding="utf-8") as f:
            return f.read()


class TestReply(Base):
    def test_a_slip_never_reaches_the_table(self):
        heard = []
        self.dm.feed = lambda kind, **k: heard.append(k.get("text"))
        self.turn(f"{CLEAN} {SLIP}\n\nWhat do you do?")
        self.assertEqual(self.shown(), [f"{CLEAN}\n\nWhat do you do?"])
        self.assertEqual(heard, self.shown())
        self.assertEqual([t for _, t in self.dm.turn_public], self.shown())
        self.assertEqual(self.dm.state["history"][-1]["beats"][0]["say"].count("leans"), 0)

    def test_a_clean_reply_goes_out_word_for_word_with_the_clips_already_made(self):
        text = f"{CLEAN} Marten hears the crow.\n\n> Test for Marten: Perception, Hard (-20)"
        self.turn(text)
        self.assertEqual(self.shown(), [text])
        self.assertEqual([c for c, _ in self.rendered], [self.dm.state["history"][-1]["clip"]])
        self.assertEqual(self.told(), [])
        self.assertEqual(self.log()[0]["did"], "read")

    def test_the_voice_starts_with_the_check_and_a_cut_reply_has_clips_of_its_own(self):
        self.crew.gate.clear()
        t = threading.Thread(target=self.turn, args=(f"{CLEAN} {SLIP}",))
        t.start()
        until = time.time() + 5
        while not (self.rendered and self.crew.reads) and time.time() < until:
            time.sleep(0.005)
        self.assertEqual((len(self.rendered), self.shown()), (1, []))         # rendering while it is read
        self.assertTrue(self.dm.lock.acquire(timeout=1))                      # and the bridge goes on meanwhile
        self.dm.lock.release()
        self.crew.gate.set()
        t.join(5)
        entry = self.dm.state["history"][-1]
        self.assertEqual([c for c, _ in self.rendered][1:], [entry["clip"]])
        self.assertNotEqual(self.rendered[0][0], entry["clip"])
        self.assertEqual(self.rendered[1][1], [CLEAN])

    def test_the_lines_after_it_stay_and_so_does_their_order(self):
        self.turn(f"{SLIP} The goblin snarls.\n\n> Attack: Goblin on Marten\n> Damage: Marten, 3")
        entry = self.dm.state["history"][-1]
        self.assertEqual(entry["text"], "The goblin snarls.\n\n> Attack: Goblin on Marten\n> Damage: Marten, 3")
        self.assertIn("orders", entry)

    def test_an_open_roll_is_read_from_the_dms_own_words(self):
        got = []
        self.dm._read_reply = lambda raw, desk=None: got.append(raw)
        self.turn(f"{SLIP} {CLEAN}")
        self.assertEqual(got, [f"{SLIP} {CLEAN}"])

    def test_no_answer_or_an_error_leaves_it_as_written(self):
        self.crew.why = "slower than 2.5 s"
        self.turn(f"{CLEAN} {SLIP}")
        self.crew.read = lambda *a, **k: 1 / 0
        self.turn(f"{SLIP} {CLEAN}")
        self.assertEqual(self.shown(), [f"{CLEAN} {SLIP}", f"{SLIP} {CLEAN}"])
        self.assertEqual([(x["did"], x["why"]) for x in self.log()], [("not read", "slower than 2.5 s")])
        self.assertIn("rule zero check (tutorial) error", self.bridge_log())

    def test_off_reads_nothing(self):
        self.switch("off")
        self.turn(f"{CLEAN} {SLIP}")
        self.assertEqual((self.shown(), self.crew.reads, self.crew.woken), ([f"{CLEAN} {SLIP}"], [], 0))
        self.assertEqual(len(self.rendered), 1)

    def test_watch_changes_nothing_and_logs(self):
        self.switch("watch")
        self.turn(f"{CLEAN} {SLIP}")
        self.assertEqual((self.shown(), len(self.rendered), self.told()), ([f"{CLEAN} {SLIP}"], 1, []))
        rec = self.log(wait=1)[0]
        self.assertEqual((rec["gate"], rec["did"], rec["after"]), ("watch", "cut", CLEAN))
        self.assertNotIn("dm", [e["role"] for e in self.crew.reads[0]["entries"]])

    def test_the_games_own_record_goes_with_it(self):
        self.turn(CLEAN)                         # (no such file: nothing goes with it, and it is read all the same)
        with open(bridge.SANDBOX_LOG, "w", encoding="utf-8") as f:
            f.write("# Log\n\n- Marten hopes to find his old master.\n")
        self.turn(CLEAN)
        self.assertEqual([[e["text"] for e in r["entries"] if e["role"] == "record"] for r in self.crew.reads],
                         [[], ["Log", "Marten hopes to find his old master."]])

    def test_the_old_records_go_with_it(self):                       # (#175: a session the log no longer holds)
        def put(name, text, folder=None):
            path = os.path.join(folder or bridge.SANDBOX_DIR, *name.split("/"))
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w", encoding="utf-8") as f:
                f.write(text)

        def went():
            self.turn(CLEAN)
            return [s for e in self.crew.reads[-1]["entries"] if e["role"] == "filed" for s, _, _ in e["lines"]]
        with tempfile.TemporaryDirectory() as tmp, mock.patch.multiple(
                bridge, SANDBOX_DIR=os.path.join(tmp, "sandbox"), SANDBOX_NPC_DIR=os.path.join(tmp, "sandbox", "npcs"),
                NPC_DIR=os.path.join(tmp, "npcs"), WORLD_DIR=os.path.join(tmp, "world"), SCENE_DIR=os.path.join(tmp, "scenes"),
                CAMPAIGN_LOG=os.path.join(tmp, "campaign-log.md"), SANDBOX_LOG=os.path.join(tmp, "sandbox", "sandbox-log.md")):
            self.assertEqual(went(), [])                              # (no folder yet, and it is read all the same)
            put("sessions/003-2026-01-03.md", "# Session 3\n\n## Write-up\nMarten lost his hat.\n")
            put("sessions/README.md", "Code writes these files.")
            put("scenes/2026-01-03.md", "## 1. 21:40\nMarten bought a hat.\n")
            put("npcs/_template.md", "---\nname: x\n---\nThe form.")
            put("npcs/otto.md", "---\nname: Otto\n---\n## What happened\n- Marten paid Otto.\n")
            put("world/the-mill.md", "---\nname: The mill\n---\nMarten slept here.\n")
            put("sessions/004-2026-01-10.md", "Marten is in the campaign.", tmp)
            put("sandbox-log.md", "# Log\n## Session log\nMarten sold his hat.\n")
            put("chapters.md", "## 1. The hat\nMarten gave his hat away.\n")
            self.assertEqual(sorted(went()), ["Marten bought a hat.", "Marten gave his hat away.", "Marten lost his hat.", "Marten paid Otto.",
                                              "Marten slept here.", "Marten sold his hat."])
            put("sessions/003-2026-01-03.md", "Marten found his hat again.")
            self.assertIn("Marten found his hat again.", went())
            self.turn("He alone had the last hat. Marten leans on the bar. The rain falls.")       # (and a slip of now still goes)
            self.assertNotIn("leans", self.shown()[-1])

    def test_the_log_has_the_words_and_the_bridges_own_log_has_none(self):
        self.turn(f"{CLEAN} {SLIP}")
        rec = self.log()[0]
        self.assertEqual({k: rec[k] for k in ("mode", "gate", "what", "did", "before", "after", "ms")},
                         {"mode": "tutorial", "gate": "cut", "what": "reply", "did": "cut", "before": f"{CLEAN} {SLIP}", "after": CLEAN,
                          "ms": 700})
        self.assertEqual(rec["cuts"], [{"kind": "acts", "who": "Marten", "before": SLIP, "after": ""}])
        self.assertNotIn("tutorial", rec)
        self.assertNotIn("leans", self.bridge_log())
        self.assertIn("1 sentence(s) (acts)", self.bridge_log())

    def test_a_turn_wakes_the_processes(self):
        self.dm._begin_turn("player", None)
        self.assertEqual(self.crew.woken, 1)
        self.dm.typing_signal({"on": True, "user_id": "uL", "user": "Lee", "pc": "Marten"})
        self.assertEqual(self.crew.woken, 2)


class TestEarlyBeat(Base):
    def test_each_piece_is_read_and_the_first_is_not_given_as_a_reply(self):
        self.turn(f"{CLEAN} {SLIP}", f"The bell tolls. {SLIP2}")
        self.assertEqual(self.shown(), [CLEAN, "The bell tolls."])
        self.assertEqual([e for e in self.crew.reads[1]["entries"] if e["role"] == "dm"], [])
        self.assertTrue(self.dm.state["history"][-1]["follows"])
        self.assertEqual(len(self.told()), 2)

    def test_an_emptied_one_leaves_the_rest_a_reply_of_its_own(self):
        self.turn(SLIP, CLEAN)
        self.assertEqual(self.shown(), [CLEAN])
        self.assertNotIn("follows", self.dm.state["history"][-1])
        self.assertEqual((len(self.told()), self.dm.rz_owed), (1, None))

    def test_an_emptied_one_alone_is_not_shown_from_the_result(self):
        self.dm._begin_turn("player", None)
        self.run_turn("player", [assistant(TXT(SLIP), TOOL), dict(RESULT, result=SLIP)])
        self.assertEqual(self.shown(), [])
        self.assertEqual((self.dm.rz_owed[0], self.dm.turn_outcome), ("raw", "nothing"))     # (the fight desk: it did answer)


class TestNothingLeft(Base):
    def answers(self, *texts):
        """The turns the worker runs from here on, each answered with the next of these."""
        ran, left = [], list(texts)

        def turn(kind, prompt, whisper_pc, c, **k):
            ran.append((kind, prompt, whisper_pc))
            self.turn(left.pop(0), kind=kind, whisper=whisper_pc)
        self.dm._dm_turn = turn
        return ran

    def test_it_is_written_again_before_the_next_players_line(self):
        ran = self.answers(SLIP, "The rain stops.", "A bell tolls.")
        self.dm.inbox.put(("player", "[As Ysolde, played by Kim] I listen."))
        self.dm._work(("raw", "[As Marten, played by Lee] I wait."))
        self.assertEqual((self.shown(), len(ran), self.dm.inbox.qsize()), (["The rain stops."], 2, 1))
        self.assertIn(f'Nothing of your last reply was shown: "{SLIP}"', ran[1][1])
        self.dm._work(self.dm.inbox.get_nowait())
        self.assertEqual((self.shown(), self.told()), (["The rain stops.", "A bell tolls."], []))

    def test_it_is_written_again_once(self):
        ran = self.answers(SLIP, "Marten sighs.", SLIP, "> (quiet)", SLIP, CLEAN)
        self.dm._work(("raw", "I wait."))                                # and nothing left of the second: as written
        self.assertEqual((self.shown(), len(ran)), (["Marten sighs."], 2))
        self.assertIn("a second time", self.log()[-1]["why"])
        self.dm._work(("raw", "I wait."))                                # another reply starts afresh, also after a quiet one
        self.dm._work(("raw", "I wait."))
        self.assertEqual((self.shown(), len(ran)), (["Marten sighs.", CLEAN], 6))

    def test_a_whispers_answer_stays_private(self):
        self.turn(f"[whisper Marten]\n{SLIP}\n[/whisper]", kind="raw", whisper="Marten Rook")
        kind, text, pc = self.dm.rz_owed
        self.assertEqual((kind, pc), ("raw", "Marten Rook"))
        self.assertIn("your whisper to Marten Rook", text)

    def test_a_reply_that_was_a_whisper_alone_stays_with_whom_it_was_for(self):
        self.turn(f"[whisper Ysolde]\n{SLIP}\n[/whisper]")
        kind, text, pc = self.dm.rz_owed
        self.assertEqual((kind, pc), ("raw", "Ysolde"))
        self.assertIn("your whisper to Ysolde", text)

    def test_a_quiet_reply_asks_for_nothing(self):
        self.turn("> (quiet)", kind="alert")
        self.assertEqual((self.shown(), self.dm.rz_owed, self.crew.reads), ([], None, []))


class TestToldToTheDM(Base):
    def test_the_next_prompt_has_one_line(self):
        self.turn(f"{CLEAN} {SLIP}")
        prompt = self.dm._compose("player", "I wait", self.cfg, {})
        self.assertIn('- Rule Zero check: the table did not see "Marten leans on the bar." in your last reply. Marten\'s player', prompt)
        self.assertNotIn("Rule Zero check", self.dm._compose("player", "I wait", self.cfg, {}))

    def test_a_new_session_forgets(self):
        self.dm.rz_kept, self.dm.rz_told, self.dm.rz_owed = [{"t": 1}], [(None, "- x")], ("raw", "x")
        self.dm._rz_forget()
        self.assertEqual((self.dm.rz_kept, self.dm.rz_told, self.dm.rz_owed), ([], [], None))

    def test_each_writer_hears_of_its_own_reply_only(self):
        """The DM's reply that starts a fight is the DM's to hear of, not the fight desk's that answers next."""
        self.turn(f"{CLEAN} {SLIP}")
        self.dm.desk = desk = types.SimpleNamespace(back=None, ended=False, brief="", cards=None, at=0)
        self.assertEqual(self.dm._rz_tell(desk), [])
        self.dm.rz_told.append((desk, "- the desk's own"))
        self.assertEqual(self.dm._rz_report_top(desk), f"{W.HEADER}\n- the desk's own\n\n")
        self.dm.rz_told.append((desk, "- and one more"))
        self.dm.desk = None                                              # its fight is over: nobody's any more
        self.assertIn("the table did not see", "".join(self.dm._rz_tell()))
        self.assertEqual(self.dm.rz_told, [])


class TestTurnGone(Base):
    """The turn ends while its words are read: a new session, or the fight desk out of time."""

    def held(self, text, then):
        self.crew.gate.clear()
        done = []
        t = threading.Thread(target=lambda: done.append(self.turn(text)))
        t.start()
        until = time.time() + 5
        while not self.crew.reads and time.time() < until:
            time.sleep(0.005)
        then()
        self.dm.turn_done.clear()
        self.crew.gate.set()
        t.join(5)

    def test_a_new_session_does_not_get_the_old_reply(self):
        def new():
            self.dm.state = dict(self.dm.state, history=[])
        self.held(f"{CLEAN} {SLIP}", new)
        self.assertEqual((self.shown(), self.told(), self.log()), ([], [], []))
        self.assertIn("not shown", self.bridge_log())

    def test_the_next_turn_is_left_alone(self):
        def later():
            self.dm._begin_turn("roll", None)
            self.dm.turn_proc = object()                                 # the DM's own process now, not the desk's
        self.held(f"[whisper Marten]\nThe key is cold.\nMarten hears it.\n[/whisper]\n\n{CLEAN}", later)
        self.assertEqual((self.shown(), bridge._load_whispers(), self.dm.turn_outcome, self.dm.turn_done.is_set()), ([], [], None, False))


class TestWhispers(Base):
    def sent(self):
        return [(w["to"], w["text"]) for w in bridge._load_whispers()]

    def test_a_whisper_is_read_before_it_is_sent(self):
        self.turn(f"{CLEAN}\n\n[whisper Marten]\nThe key is cold. {SLIP}\n[/whisper]")
        self.assertEqual((self.sent(), self.shown()), ([(["Marten"], "The key is cold.")], [CLEAN]))
        self.assertIn("Marten did not see", self.told()[0])
        self.assertEqual([x["what"] for x in self.log()], ["whisper", "reply"])

    def test_nothing_left_of_it_sends_nothing(self):
        self.turn(f"{CLEAN}\n\n[whisper Marten]\n{SLIP}\n[/whisper]")
        self.assertEqual((self.sent(), self.shown(), self.dm.rz_owed), ([], [CLEAN], None))
        self.assertEqual([e for e in self.dm.state["history"] if e["role"] == "note"], [])

    def test_they_share_one_time_limit(self):
        self.turn(f"{CLEAN}\n\n[whisper Marten]\nThe key is cold.\nMarten hears it.\n[/whisper]\n\n[whisper Ysolde]\nYou hear it.\n[/whisper]")
        self.assertEqual([round(r["seconds"], 2) for r in self.crew.reads], [2.5, 1.8, 1.1])
        self.turn(CLEAN)
        self.assertEqual(self.crew.reads[-1]["seconds"], 2.5)


class TestCatchUp(Base):
    """The private catch-up for a player who joins tells what happened before, which the check has not seen: it is not read."""
    JOINED = SC.JOINED.format(pc="Marten", player="Lee (Player)") + "\n" + SC.JOINED.format(pc="Ysolde", player="Kim")

    def joins(self, prompt, text):
        self.dm._begin_turn("player", None)
        self.dm._rz_prompt(prompt)
        self.run_turn("player", [assistant(TXT(text)), dict(RESULT, result=text)], None)

    def sent(self):
        return [w["text"] for w in bridge._load_whispers()]

    def test_a_joiners_whisper_goes_out_as_written_and_takes_no_time_from_the_reply(self):
        for who in ("Marten", "Lee", "Marten, Ysolde"):
            self.crew.reads.clear()
            self.joins(f"12:00\n{self.JOINED}\n\nhello", f"{CLEAN} {SLIP}\n\n[whisper {who}]\n{SLIP}\n[/whisper]")
            self.assertEqual((self.sent()[-1], self.shown()[-1]), (SLIP, CLEAN), who)
            self.assertEqual([(r["text"], r["seconds"]) for r in self.crew.reads], [(f"{CLEAN} {SLIP}", 2.5)])
        self.assertEqual([(x["what"], x["did"], x.get("why")) for x in self.log()][:2],
                         [("whisper", "no call", Z.CATCH_UP), ("reply", "cut", None)])

    def test_anybody_elses_whisper_and_the_next_turns_are_read(self):
        one = SC.JOINED.format(pc="Marten", player="Lee")
        text = "[whisper {}]\nThe key is cold. " + SLIP + "\n[/whisper]\n\n" + CLEAN
        self.joins(one, text.format("Ysolde"))
        self.joins(one, text.format("Marten, Ysolde"))
        self.turn(text.format("Marten"))
        self.assertEqual(self.sent(), ["The key is cold."] * 3)

    def test_the_turn_reads_its_own_prompt(self):
        """_turn and the fight desk's hand their prompt over, so a prompt sent again after a lost conversation counts too."""
        for name in ("bridge_turns.py", "bridge_fight.py"):
            with open(os.path.join(os.path.dirname(bridge.__file__), name), encoding="utf-8") as f:
                self.assertIn("self._rz_prompt(prompt)", f.read(), name)


class TestWhatItIsGiven(Base):
    def test_the_party_with_its_players_species_and_careers(self):
        bridge.HAND_STATE["tutorial"]["users"] += [{"name": "Kim's old login", "pc": "Ysolde", "active": False}]
        bridge.TABLE["views"] = {"Ysolde": "x", "Brakka": "x"}
        self.assertEqual(self.dm._rz_party(), [
            {"name": "Marten Rook", "player": "Lee", "species": "Dwarf", "career": "Carter"},
            {"name": "Ysolde", "player": "Kim", "species": "High Elf", "career": "Witch Hunter"}, {"name": "Brakka", "player": None}])
        bridge.TABLE["mode"] = "campaign"                                # another map's views name nobody here
        self.assertEqual(len(self.dm._rz_party()), 2)

    def test_a_guided_tutorials_own_characters(self):
        with open(bridge.TUTORIAL_RUN_FILE, "w") as f:
            json.dump({"claims": {"Lee": "Otto Kranz"}}, f)
        self.assertEqual(self.dm._rz_party(), [{"name": "Otto Kranz", "player": "Lee", "species": "Dwarf", "career": "Carter"}])
        self.turn(CLEAN)
        self.assertTrue(self.log()[0]["tutorial"])

    def test_nobody_known_reads_nothing(self):
        bridge.HAND_STATE.clear()
        self.turn(f"You leans on it. {CLEAN}")
        self.assertEqual((self.shown(), self.log()[0]["why"]), ([f"You leans on it. {CLEAN}"], "no player character is known"))

    def test_the_players_hands_are_kept_when_a_prompt_empties_the_events(self):
        now = time.time()
        self.dm.observe([{"kind": "move", "t": now, "by": "Lee", "pc": True, "token": "Marten Rook (Tutorial)", "dist": 6,
                          "fromLabel": "the gate", "toLabel": "the well", "mode": "tutorial"},
                         {"kind": "move", "t": now, "by": "Gamemaster", "gm": True, "token": "Goblin", "dist": 6, "mode": "tutorial"}], now)
        self.dm._compose("player", "hello", self.cfg, {})
        self.assertEqual(self.dm.events, [])
        self.turn(CLEAN)
        self.assertEqual([(e["login"], e["text"]) for e in self.crew.reads[0]["entries"] if e["role"] == "hand"],
                         [("Lee", "moved Marten's token 6 yards, from the gate to the well")])

    def test_what_code_told_the_dm_of_a_pc_is_kept_too(self):
        now = time.time()
        self.dm.observe([{"kind": "upkeep", "t": now, "by": "DM Helper", "line": "Marten got off Gyrocopter 1.", "mode": "tutorial"},
                         {"kind": "upkeep", "t": now, "by": "DM Helper", "line": "A day passes.", "mode": "tutorial"},
                         {"kind": "vital", "t": now, "by": "Lee", "pc": True, "actor": "Marten Rook", "field": "fortune", "old": 3,
                          "new": 2, "mode": "tutorial"}], now)
        self.assertIn("Marten got off Gyrocopter 1.", self.dm._compose("player", "hello", self.cfg, {}))
        self.turn(CLEAN)
        self.assertEqual([(e["role"], e["text"]) for e in self.crew.reads[0]["entries"] if e["role"] in ("code", "hand")],
                         [("code", "Marten got off Gyrocopter 1."), ("hand", "spent a point of Fortune")])

    def test_held_table_chat_and_whispers_to_the_dm_count(self):
        self.dm._hold_chat("Lee as Marten", "lol I lean on the bar")
        self.dm.note_whisper(dir="in", who="Kim (Ysolde)", pc="Ysolde", text="I palm the key")
        self.turn(CLEAN)
        old, new = Z.given(self.crew.reads[0]["entries"], self.crew.reads[0]["party"])
        self.assertEqual(new, ["Lee, as Marten, in the table chat: lol I lean on the bar",
                               "Kim (Ysolde), to the game master alone: I palm the key"])


class TestDesks(Base):
    """The roll desk's tellings, nudges and watches, and the fight desk."""

    def test_the_told_block_has_the_words_as_shown(self):
        self.dm._begin_turn("rolldesk", None)
        self.assertEqual(self.dm._desk_deliver(f"{CLEAN} {SLIP}", "roll"), f"{CLEAN} ")
        self.assertEqual((self.shown(), self.dm.state["history"][-1]["desk"], self.told()), ([CLEAN], "roll", []))
        self.assertEqual(self.log()[0]["what"], "roll")

    def test_nothing_left_is_the_dms_to_tell(self):
        self.dm._begin_turn("rolldesk", None)
        self.assertEqual((self.dm._desk_deliver(SLIP, "roll"), self.shown()), ("", []))
        self.assertEqual(self.dm._desk_deliver(f"[whisper Marten]\n{SLIP}\n[/whisper]", "roll"), "")

    def test_a_roll_told_with_nothing_left_goes_back(self):
        failed, asked = [], []
        self.dm.roll_desk_on = lambda: True
        self.dm._roll_failed = lambda p, why: failed.append(why)
        desk, bridge.ROLL_DESK = bridge.ROLL_DESK, type("D", (), {"slot": lambda s: True, "ask": lambda s, p, t: (asked.append(p), 5, None, {})})()
        read, RD.read_answer = RD.read_answer, lambda *a, **k: ("tell", SLIP)
        try:
            self.dm._roll_tell({"rolls": [{"name": "Marten", "item": ("roll", "Marten: 40 against 50, Success."), "lines": [], "t": time.time()}],
                                "line": "> Test for Marten: Climb", "private": None, "test": 1})
        finally:
            bridge.ROLL_DESK, RD.read_answer = desk, read
        self.assertEqual((self.shown(), len(asked), self.dm.roll_told), ([], 1, []))
        self.assertEqual(failed, [f"not told: {RD.NOTHING_LEFT}"])

    def test_the_fight_desks_words_are_read_too(self):
        self.dm.turn_desk = object()
        self.assertEqual(self.dm._deliver(f"{SLIP} The goblin snarls."), "The goblin snarls.")
        self.assertEqual(self.log()[0]["what"], "fight")

    def test_a_blow_told_by_code_is_not(self):
        self.assertEqual(self.dm._deliver(f"{SLIP}", mark={"desk": "blow"}), SLIP)
        self.assertEqual(self.crew.reads, [])


class TestBlowLines(Base):
    BLOCK = ("[blow lines]\nBandit hits: The cudgel cracks against {pc}'s {part}.\nBandit misses: {pc} leans back and grins.\n"
             "Bandit is hit: {pc}'s blade bites the {foe}'s {part}.\n[/blow lines]")

    def lines(self):
        return [x["kind"] for x in self.dm.blow_book.lines]

    def test_a_line_that_acts_for_a_character_leaves_the_set(self):
        self.turn(f"{CLEAN}\n\n{self.BLOCK}")
        self.assertEqual(self.log(wait=2)[1]["what"], "blow lines")
        until = time.time() + 5
        while len(self.lines()) > 2 and time.time() < until:
            time.sleep(0.01)
        self.assertEqual(self.lines(), ["hits", "is hit"])
        read = self.crew.reads[1]
        self.assertIn("The cudgel cracks against Marten's left arm.", read["text"])
        self.assertEqual([Z.given_line(e)[1] for e in read["entries"]], ["Dice and rules, by code: Bandit hits Marten in the left arm.",
                         "Dice and rules, by code: Bandit misses Marten.", "Dice and rules, by code: Marten hits Bandit in the left arm."])
        self.assertIn("Bandit misses: {pc} leans back and grins.", self.dm.blow_book.notice())

    def test_watch_drops_none(self):
        self.switch("watch")
        self.turn(f"{CLEAN}\n\n{self.BLOCK}")
        self.assertEqual({x["what"] for x in self.log(wait=2)}, {"reply", "blow lines"})
        self.assertEqual(len(self.lines()), 3)


class TestSwitch(Base):
    def test_the_tests_own_switch(self):
        self.switch("off")
        self.assertEqual(bridge.rule_zero_hold({"mode": "tutorial", "set": "cut", "seconds": 60, "limit": 0.01})["ok"], True)
        self.assertEqual((self.dm.rule_zero_cfg(), self.crew.woken), (("cut", 0.01), 1))
        self.assertEqual(bridge.rule_zero_status()["held"]["tutorial"]["set"], "cut")
        bridge.rule_zero_hold({"mode": "tutorial", "set": "cut", "seconds": 0})
        self.assertEqual(self.dm.rule_zero_cfg()[0], "off")
        for bad in ({"set": "on"}, {"set": "cut", "seconds": "long"}, {"set": "cut", "limit": "x"}):
            self.assertFalse(bridge.rule_zero_hold({"mode": "tutorial", **bad})["ok"])
        self.assertEqual(self.dm.rule_zero_cfg()[0], "off")

    def test_no_processes_or_no_table_hand_is_off(self):
        bridge.RULE_ZERO = None
        self.assertEqual(self.dm.rule_zero_cfg()[0], "off")
        self.assertFalse(bridge.rule_zero_kill()["ok"])
        self.assertEqual((bridge.rule_zero_status()["ready"], bridge.rule_zero_status()["warm"]), (False, 0))

    def test_tonights_counts_and_no_words(self):
        self.turn(f"{CLEAN} {SLIP}")
        self.turn(f"{CLEAN} Marten hears it.")
        st = bridge.rule_zero_status()
        self.assertEqual(st["tonight"], {"read": 2, "cut": 1, "not_read": 0, "ms": 700})
        self.assertNotIn("leans", json.dumps(st))

    def test_ending_the_processes(self):
        self.assertTrue(bridge.rule_zero_kill()["ok"])
        self.assertEqual(self.crew.closed, 1)

    def test_a_planted_reply_takes_the_dms_road_in_the_sandbox_only(self):
        self.assertFalse(self.dm.rule_zero_plant(SLIP)["ok"])                       # no test holds the switch
        bridge.rule_zero_hold({"mode": "tutorial", "set": "cut", "seconds": 60})
        self.assertTrue(self.dm.rule_zero_plant(f"{CLEAN} {SLIP}")["ok"])
        self.dm._one(self.dm.inbox.get_nowait())
        self.assertEqual((self.shown(), len(self.told()), self.dm.busy), ([CLEAN], 1, False))
        self.dm.rule_zero_plant(f"{CLEAN}\n\n> Combat: next\n\n> Attack: Troll on Marten")   # its fight lines in order, as any reply's
        self.dm._one(self.dm.inbox.get_nowait())
        self.assertEqual([o["line"] for o in self.dm.state["history"][-1]["orders"]], ["> Combat: next", "> Attack: Troll on Marten"])
        campaign = bridge.DM("campaign")
        bridge.rule_zero_hold({"mode": "campaign", "set": "cut", "seconds": 60})
        self.assertFalse(campaign.rule_zero_plant(CLEAN)["ok"])


if __name__ == "__main__":
    unittest.main()
