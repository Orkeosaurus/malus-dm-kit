"""Unit tests for the DM Helper local model: chat screen, scribe and process guard (2026-11-17).
The model is replaced by a fake; nothing is started, nothing on this PC is changed.
  python -m unittest test_scribe      (from the panel folder)"""
import glob, json, os, queue, shutil, sys, tempfile, threading, time, types, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.modules["voice"] = types.ModuleType("voice")       # the bridge's voice is not needed here
try:
    import beats  # noqa: F401
except Exception:
    b = types.ModuleType("beats")
    b.split_beats = lambda t: [{"say": t}]
    sys.modules["beats"] = b
import local_model as L
import table_hand as TH  # noqa: E402
import scribe as S  # noqa: E402
import watch as W  # noqa: E402
import world_cards as WC  # noqa: E402
import bridge  # noqa: E402


class FakeEngine:
    def __init__(self, answer="TABLE", ready=True, delay=0.0):
        self.answer, self._ready, self.delay, self.calls = answer, ready, delay, []

    def ready(self):
        return self._ready

    def status(self):
        return {"state": "ready" if self._ready else "off", "reason": ""}

    def ensure(self):
        return self.status()

    def call(self, messages, max_tokens=8, temperature=0.0, timeout=3.0, priority=False):
        self.calls.append(messages)
        if self.delay > timeout:
            return None                               # what ask() gives on a timeout
        a = self.answer
        return a(messages) if callable(a) else a


class FakeDM(bridge.DM):
    """A DM with no Claude process, worker thread or saved state."""
    def __init__(self, mode="campaign", session_id=None):
        self.mode = mode
        self.state = {"session_id": session_id, "history": [], "last_used": time.time()}   # a DM in play (the 8-hour rule)
        self.lock, self.ev_lock = threading.RLock(), threading.Lock()
        self.events, self.spans, self.turn_alerts, self.recent_chat = [], [], [], []
        self.sched = W.AlertScheduler()
        self.inbox = queue.Queue()
        self.busy = False
        self.added = []

    def add(self, role, text, **extra):
        self.added.append((role, text))
        self.state["history"].append({"role": role, "text": text, "t": time.time()})


class BridgeCase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.saved = {k: getattr(bridge, k) for k in ("LOCAL_CONFIG", "WATCH_CONFIG", "SCREEN_LOG", "LOG", "ENGINE", "SCRIBE")}
        bridge.LOCAL_CONFIG = os.path.join(self.tmp, "local-config.json")
        bridge.WATCH_CONFIG = os.path.join(self.tmp, "watch-config.json")
        bridge.SCREEN_LOG = os.path.join(self.tmp, "screen.log")
        bridge.LOG = os.path.join(self.tmp, "bridge.log")
        self.engine = FakeEngine()
        bridge.ENGINE = self.engine
        self.answers = []
        bridge.SCRIBE = S.Scribe(os.path.join(self.tmp, "scribe"), call=lambda m, **k: (self.answers.pop(0) if self.answers else None))

    def tearDown(self):
        for k, v in self.saved.items():
            setattr(bridge, k, v)
        shutil.rmtree(self.tmp, ignore_errors=True)

    def lset(self, **kw):
        L.set_config(bridge.LOCAL_CONFIG, **kw)

    def chat(self, dm, line):
        dm.say(f"[OOC chat] Ana: {line}", kind="chat", chat=line, author="Ana")


class Screen(BridgeCase):
    def test_named_line_never_asks_the_model(self):
        dm = FakeDM()
        self.chat(dm, "gm hold on a sec")
        self.assertEqual(self.engine.calls, [])
        self.assertEqual(dm.inbox.qsize(), 1)

    def test_table_holds_dm_and_unsure_send(self):
        for answer, sent in (("TABLE", False), ("DM", True), ("unsure.", True), ("Dm", True)):
            dm = FakeDM()
            self.engine.answer = answer
            self.chat(dm, "can I get advantage for that")
            self.assertEqual(dm.inbox.qsize(), 1 if sent else 0, answer)
            self.assertEqual(len(dm.events), 0 if sent else 1, answer)

    def test_garbage_none_and_timeout_give_the_plain_rule(self):
        for kw in ({"answer": "banana"}, {"answer": None}, {"answer": "DM", "delay": 10}):
            for line, rule in (("anyone want pizza?", True), ("lol", False)):
                dm = FakeDM()
                bridge.ENGINE = FakeEngine(**kw)
                self.chat(dm, line)
                self.assertEqual(dm.inbox.qsize() == 1, rule, (kw, line))
                self.assertEqual(W.chat_for_dm(line), rule)

    def test_disabled_or_not_ready_is_today(self):
        for setup in (lambda: self.lset(enabled=False), lambda: self.lset(screen_chat=False),
                      lambda: setattr(self.engine, "_ready", False)):
            self.tearDown(); self.setUp()
            setup()
            dm = FakeDM()
            self.chat(dm, "lol what?")            # the plain rule sends a question
            self.chat(dm, "nice one")              # and holds the rest
            self.assertEqual(self.engine.calls, [])
            self.assertEqual(dm.inbox.qsize(), 1)
            self.assertEqual(len(dm.events), 1)

    def test_screened_mark_only_when_the_rule_would_have_sent(self):
        dm = FakeDM()
        self.engine.answer = "TABLE"
        self.chat(dm, "Ben, you going left?")
        self.chat(dm, "haha")
        self.assertEqual([e.get("screened", False) for e in dm.events], [True, False])
        d = W.render_digest(dm.events)
        self.assertIn("Table chat: Ana: Ben, you going left? (held: read as player-to-player)", d)
        self.assertIn("Table chat: Ana: haha\n", d + "\n")

    def test_the_model_sees_recent_chat_and_the_dm_tail(self):
        dm = FakeDM()
        dm.state["history"].append({"role": "dm", "text": "The door creaks. Do you go in?", "t": time.time()})
        self.engine.answer = "TABLE"
        self.chat(dm, "brb")
        self.engine.answer = "DM"
        self.chat(dm, "yes")
        user = self.engine.calls[-1][1]["content"]
        self.assertIn("Do you go in?", user)
        self.assertIn("Ana: brb", user)
        self.assertIn("from Ana:\nyes", user)

    def test_screen_log_has_one_line_per_decision(self):
        dm = FakeDM()
        self.chat(dm, "gm wait")
        self.chat(dm, "lol")
        lines = open(bridge.SCREEN_LOG, encoding="utf-8").read().splitlines()
        self.assertEqual(len(lines), 2)
        self.assertIn("campaign named DM", lines[0])
        self.assertIn("model TABLE", lines[1])

    def test_hold_table_chat_off_sends_everything(self):
        W.save_config(bridge.WATCH_CONFIG, dict(W.DEFAULTS, hold_table_chat=False))
        dm = FakeDM()
        self.chat(dm, "lol")
        self.assertEqual(dm.inbox.qsize(), 1)
        self.assertEqual(self.engine.calls, [])


class Feed(BridgeCase):
    def test_feed_kinds_and_modes(self):
        dm = FakeDM("campaign")
        dm.say("I open the door", kind="player")
        dm.say("Perception 34 vs 45: success", kind="roll")
        self.engine.answer = "DM"
        self.chat(dm, "what did the note say again")
        dm.say("secret plan", kind="whisper", who="Ana", pc="Hero")
        items = bridge.SCRIBE.read_feed("campaign")
        self.assertEqual([i["kind"] for i in items], ["player", "roll", "ooc", "whisper_in"])
        tut = FakeDM("tutorial")
        tut.say("hello", kind="player")                              # the sandbox keeps its own notes (2026-11-19)
        self.assertEqual([i["kind"] for i in bridge.SCRIBE.read_feed("tutorial")], ["player"])
        self.assertEqual([i["kind"] for i in bridge.SCRIBE.read_feed("campaign")], ["player", "roll", "ooc", "whisper_in"])
        self.lset(scribe_modes=["campaign"])
        tut.say("again", kind="player")
        self.assertEqual(len(bridge.SCRIBE.read_feed("tutorial")), 1)    # a mode not in scribe_modes gets nothing

    def test_held_chat_is_not_fed(self):
        # held chatter is fed only as "talk", for the night's read of what each player enjoys (tastes.py, #77);
        # the scribe never writes it into its notes
        dm = FakeDM()
        self.chat(dm, "haha")
        items = bridge.SCRIBE.read_feed("campaign")
        self.assertEqual([i["kind"] for i in items], ["talk"])
        self.assertEqual(S.render(items[0]), "")
        self.assertNotIn("talk", S.TRANSCRIPT_KINDS)

    def test_scribe_off_feeds_nothing(self):
        self.lset(scribe=False)
        FakeDM().say("hello", kind="player")
        self.assertEqual(bridge.SCRIBE.read_feed("campaign"), [])

    def test_facts_from_the_digest(self):
        dm = FakeDM()
        dm.events = [{"kind": "vital", "actor": "Hero", "field": "wounds", "old": 10, "new": 6, "t": 1},
                     {"kind": "move", "token": "x", "from": [0, 0], "to": [5, 0], "dist": 5, "t": 2},
                     {"kind": "condition", "actor": "Hero", "name": "Bleeding", "added": True, "t": 3}]
        dm._context(W.DEFAULTS)
        f = bridge.SCRIBE.read_feed("campaign")
        self.assertEqual(f[0]["kind"], "facts")
        self.assertEqual(f[0]["lines"], ["Hero: Wounds 10 -> 6.", "Hero is now Bleeding."])


class Block(BridgeCase):
    def write_story(self):
        sc = bridge.SCRIBE
        sc._put_entry("campaign", "2026-11-20", "They reached the inn.\n\nLoose ends:\n- Who barred the gate?")

    def test_block_only_for_a_new_conversation_in_a_scribed_mode(self):
        self.write_story()
        p = FakeDM("campaign", None)._compose("player", "hello", W.DEFAULTS)
        self.assertIn("[Scribe's notes", p)
        self.assertTrue(p.splitlines()[0].startswith("[Clock "))   # after the clock line
        self.assertLess(p.index("[Scribe's notes"), p.index("hello"))
        self.assertNotIn("[Scribe's notes", FakeDM("campaign", "abc")._compose("player", "hello", W.DEFAULTS))
        self.assertNotIn("[Scribe's notes", FakeDM("tutorial", None)._compose("player", "hello", W.DEFAULTS))

    def test_the_block_names_the_scribe_not_the_model(self):
        # the notes may come from the local model or the table hand standing in (table_hand.py), and
        # dm-kit/CLAUDE.md ("DM Helper: the scribe") quotes this opening
        self.write_story()
        p = FakeDM("campaign", None)._compose("player", "hello", W.DEFAULTS)
        self.assertIn("[Scribe's notes, from the DM Helper's scribe.", p)
        self.assertNotIn("local model", S.BLOCK_HEAD)

    def test_no_notes_no_block(self):
        self.assertNotIn("Scribe", FakeDM("campaign", None)._compose("player", "hello", W.DEFAULTS))

    def test_block_is_not_in_the_panel_history(self):
        self.write_story()
        dm = FakeDM("campaign", None)
        dm.say("hello", kind="player")
        self.assertEqual(dm.added, [("player", "hello")])


class ScribeCase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.t = time.mktime((2026, 11, 20, 21, 0, 0, 0, 0, -1))
        self.prompts, self.answers = [], []
        self.sc = self.make()

    def make(self):
        def call(messages, **k):
            self.prompts.append(messages)
            return self.answers.pop(0) if self.answers else "- Something happened."
        return S.Scribe(self.tmp, call=call, now=lambda: self.t)

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def add(self, kind, minutes=1, **f):
        self.t += minutes * 60
        self.sc.append("campaign", kind, **f)

    def notes(self, date="2026-11-20"):
        with open(self.sc.notes_path("campaign", date), encoding="utf-8") as f:
            return f.read()


class Notes(ScribeCase):
    def test_whispers_never_reach_the_model_and_are_noted_word_for_word(self):
        self.add("player", text="I knock on the door.")
        self.add("whisper_in", who="Ana", pc="Hero", text="I pocket the silver key quietly.")
        self.add("whisper_out", to=["Hero"], text="You notice a second key under the mat.")
        self.add("dm", text="A woman opens the door.\n> (OOC) Roll Perception if you like.")
        self.assertTrue(self.sc.note_pass("campaign"))
        sent = json.dumps(self.prompts)
        self.assertNotIn("silver key", sent)
        self.assertNotIn("second key", sent)
        self.assertIn("[out of character] Roll Perception", sent)
        n = self.notes()
        self.assertIn('- (private, Hero to the DM) "I pocket the silver key quietly."', n)
        self.assertIn('- (private, the DM to Hero) "You notice a second key under the mat."', n)
        self.assertRegex(n, r"### \d\d:\d\d to \d\d:\d\d\n- Something happened\.")

    def test_private_lines_stay_out_of_later_prompts(self):
        self.add("whisper_in", who="Ana", pc="Hero", text="my secret")
        self.add("player", text="hello")
        self.sc.note_pass("campaign")
        self.add("player", text="next")
        self.sc.note_pass("campaign")
        self.assertNotIn("my secret", json.dumps(self.prompts))

    def test_facts_appended_unchanged(self):
        self.add("player", text="I attack.")
        self.add("facts", lines=["Hero: Wounds 10 -> 6."])
        self.sc.note_pass("campaign")
        self.assertIn("- [table] Hero: Wounds 10 -> 6.", self.notes())

    def test_bad_answer_retried_then_marked(self):
        self.add("player", text="hello")
        self.answers = ["Sure! Here are notes", "x" * 2000]
        self.sc.note_pass("campaign")
        self.assertEqual(len(self.prompts), 2)
        self.assertIn("- (not summarised; see the feed)", self.notes())
        self.assertEqual(self.sc._state()["pointers"]["campaign"], 1)

    def test_no_answer_keeps_the_pointer(self):
        sc = S.Scribe(self.tmp, call=lambda m, **k: None, now=lambda: self.t)
        sc.append("campaign", "player", text="hello")
        self.assertFalse(sc.note_pass("campaign"))
        self.assertEqual(sc._state()["pointers"].get("campaign", 0), 0)

    def test_pointer_survives_a_restart(self):
        self.add("player", text="one")
        self.sc.note_pass("campaign")
        self.add("player", text="two")
        sc2 = self.make()                         # a bridge restart
        self.assertTrue(sc2.note_pass("campaign"))
        self.assertIn("Player: two", json.dumps(self.prompts[-1]))
        self.assertNotIn("Player: one", self.prompts[-1][1]["content"].split("New transcript:")[1])
        self.assertFalse(sc2.note_pass("campaign"))

    def test_chunking(self):
        for i in range(10):
            self.add("player", text=f"line {i} " + "x" * 1000)
        self.sc.note_pass("campaign")
        first = self.prompts[0][1]["content"]
        self.assertIn("line 0", first)
        self.assertNotIn("line 6", first)
        self.assertLessEqual(len(first.split("New transcript:\n")[1]), S.MAX_PASS_CHARS + 200)
        while self.sc.note_pass("campaign"):
            pass
        self.assertEqual(self.sc._state()["pointers"]["campaign"], 10)

    def test_due(self):
        self.add("player", text="short")
        self.assertFalse(self.sc.due("campaign", 3000, 10))
        self.t += 11 * 60
        self.assertTrue(self.sc.due("campaign", 3000, 10))       # quiet for scribe_idle_minutes
        self.add("player", minutes=0, text="x" * 3000)
        self.assertTrue(self.sc.due("campaign", 3000, 10))       # enough new text
        self.sc.force.add("campaign")
        self.assertTrue(self.sc.work("campaign", 3000, 10))
        self.assertFalse(self.sc.due("campaign", 3000, 10))
        self.assertNotIn("campaign", self.sc.force)


class Unlocked(ScribeCase):
    """The model call runs without the scribe's lock, so the bridge's feed never waits on a notes pass
    (found 2026-11-26: a player's /say waited 10 s while the scribe summarised)."""
    def slow_scribe(self):
        self.entered, self.release = threading.Event(), threading.Event()
        def call(messages, **k):
            self.prompts.append(messages)
            self.entered.set()
            self.release.wait(10)
            return "- Something happened."
        return S.Scribe(self.tmp, call=call, now=lambda: self.t)

    def start_pass(self, sc, mode="campaign"):
        out = {}
        th = threading.Thread(target=lambda: out.setdefault("r", sc.note_pass(mode)), daemon=True)
        th.start()
        self.assertTrue(self.entered.wait(5), "the model was never called")
        return th, out

    def append_within(self, sc, seconds, mode="campaign", **f):
        th = threading.Thread(target=lambda: sc.append(mode, "player", **f), daemon=True)
        th.start()
        th.join(seconds)
        return not th.is_alive()

    def test_append_does_not_wait_for_the_model(self):
        sc = self.slow_scribe()
        sc.append("campaign", "player", text="one")
        th, out = self.start_pass(sc)
        try:
            self.assertTrue(self.append_within(sc, 1, text="two"), "append waited on the notes pass")
        finally:
            self.release.set()
            th.join(5)
        self.assertTrue(out["r"])
        self.assertEqual(sc._state()["pointers"]["campaign"], 1)    # the line that came meanwhile still waits
        self.assertEqual(len(sc.read_feed("campaign")), 2)
        self.assertTrue(sc.note_pass("campaign"))
        self.assertIn("Player: two", self.prompts[-1][1]["content"].split("New transcript:")[1])
        self.assertEqual(sc._state()["pointers"]["campaign"], 2)

    def test_forget_during_the_call_drops_the_pass(self):
        sc = self.slow_scribe()
        sc.append("tutorial", "player", text="old line")
        th, out = self.start_pass(sc, "tutorial")
        sc.forget("tutorial", os.path.join(self.tmp, "aside"))
        self.release.set()
        th.join(5)
        self.assertFalse(out["r"])
        self.assertNotIn("tutorial", sc._state()["pointers"])
        self.assertEqual(glob.glob(os.path.join(self.tmp, "notes", "tutorial-*.md")), [])

    def test_two_passes_never_note_the_same_lines(self):
        sc = self.slow_scribe()
        sc.append("campaign", "player", text="one")
        th, out = self.start_pass(sc)
        th2 = threading.Thread(target=lambda: out.setdefault("r2", sc.note_pass("campaign")), daemon=True)
        th2.start()
        time.sleep(0.2)
        self.release.set()
        th.join(5)
        th2.join(5)
        self.assertEqual(len(self.prompts), 1)
        self.assertEqual(self.notes().count("Something happened"), 1)
        self.assertEqual(sc._state()["pointers"]["campaign"], 1)


class Dates(unittest.TestCase):
    def test_a_game_past_midnight_stays_on_one_date(self):
        t = time.mktime((2026, 11, 20, 22, 30, 0, 0, 0, -1))
        items = [{"t": t}, {"t": t + 2 * 3600}, {"t": t + 3.5 * 3600}]        # 22:30, 00:30, 02:00
        self.assertEqual(S.session_dates(items), ["2026-11-20"] * 3)

    def test_a_six_hour_gap_starts_a_new_date(self):
        t = time.mktime((2026, 11, 20, 22, 0, 0, 0, 0, -1))
        items = [{"t": t}, {"t": t + 7 * 3600}, {"t": t + 30 * 3600}]
        self.assertEqual(S.session_dates(items), ["2026-11-20", "2026-11-21", "2026-11-22"])

    def test_a_pass_never_mixes_dates(self):
        tmp = tempfile.mkdtemp()
        try:
            t = [time.mktime((2026, 11, 20, 21, 0, 0, 0, 0, -1))]
            sc = S.Scribe(tmp, call=lambda m, **k: "- noted", now=lambda: t[0])
            sc.append("campaign", "player", text="night one")
            t[0] += 24 * 3600
            sc.append("campaign", "player", text="night two")
            sc.note_pass("campaign")
            sc.note_pass("campaign")
            self.assertEqual(sc.note_dates("campaign"), ["2026-11-20", "2026-11-21"])
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


class Rollup(ScribeCase):
    def test_rollup_writes_and_replaces_the_entry_for_a_date(self):
        self.add("player", text="We reach the inn.")
        self.sc.note_pass("campaign")
        self.answers = ["They reached the inn in the storm.\n\nLoose ends:\n- Who barred the gate?"]
        self.assertTrue(self.sc.rollup("campaign", "2026-11-20"))
        self.add("player", text="We go upstairs.")
        self.sc.note_pass("campaign")
        self.assertEqual(self.sc.rollups_due("campaign", include_latest=True), ["2026-11-20"])
        self.answers = ["They reached the inn and went upstairs.\n\nLoose ends:\n- Who barred the gate?"]
        self.sc.rollup("campaign", "2026-11-20")
        es = self.sc.entries("campaign")
        self.assertEqual(len(es), 1)
        self.assertIn("went upstairs", es[0][1])
        self.assertEqual(self.sc.rollups_due("campaign", include_latest=True), [])

    def test_private_lines_left_out_of_the_rollup(self):
        self.add("whisper_in", who="Ana", pc="Hero", text="the secret word is mango")
        self.add("player", text="hello")
        self.sc.note_pass("campaign")
        self.answers = ["Hello was said."]
        self.sc.rollup("campaign", "2026-11-20")
        self.assertNotIn("mango", json.dumps(self.prompts))

    def test_paragraph_cut_to_150_words_and_five_loose_ends(self):
        e = S.Scribe._entry(" ".join(["word"] * 200) + "\nLoose ends:\n" + "\n".join(f"- end {i}" for i in range(8)))
        para, ends = e.split("\n\nLoose ends:\n")
        self.assertLessEqual(len(para.split()), 150)
        self.assertEqual(len(ends.splitlines()), 5)

    def test_long_story_moves_old_entries_to_the_archive(self):
        for d in range(1, 16):
            self.sc._put_entry("campaign", f"2026-11-{d:02d}", " ".join(["word"] * 150))
        self.answers = ["Long ago they met."]
        self.sc._archive_if_long("campaign")
        es = self.sc.entries("campaign")
        self.assertEqual(es[0], ("Earlier", "Long ago they met."))
        self.assertLessEqual(sum(S.words(b) for _, b in es), 1400)
        self.assertIn("## 2026-11-01", open(self.sc.archive_path("campaign"), encoding="utf-8").read())

    def test_the_latest_date_waits_for_the_end_of_the_night(self):
        self.add("player", text="hello")
        self.sc.note_pass("campaign")
        self.assertEqual(self.sc.rollups_due("campaign"), [])
        self.assertEqual(self.sc.rollups_due("campaign", include_latest=True), ["2026-11-20"])

    def test_block_carries_unrolled_notes(self):
        self.add("player", text="hello")
        self.sc.note_pass("campaign")
        b = self.sc.block("campaign")
        self.assertIn("Notes from 2026-11-20, not yet rolled up:\n- Something happened.", b)
        self.assertIn("Full notes: panel\\scribe\\notes\\2026-11-20.md and panel\\scribe\\story-so-far.md", b)


class SceneSummaries(ScribeCase):
    """World cards #114: the DM's own scene summaries head the notes pass and make the night's rollup."""
    def setUp(self):
        super().setUp()
        self.summaries = {}                  # (mode, date) -> [summary]
        self.sc = S.Scribe(self.tmp, call=self.sc.call, now=lambda: self.t,
                           scenes=lambda mode, date: self.summaries.get((mode, date), []))

    def summary(self, text, date="2026-11-20"):
        hm = time.strftime("%H:%M", time.localtime(self.t))
        es = self.summaries.setdefault(("campaign", date), [])
        es.append({"n": len(es) + 1, "hm": hm, "game": "", "text": text, "t": self.t - self.t % 60})

    def test_the_head_is_the_summaries_and_the_transcript_only_what_came_after(self):
        self.add("player", text="We walk to the mill.")
        self.add("dm", text="The miller waves.")
        self.t += 60                                          # the summary's clock is to the minute
        self.summary("At the mill: the party met Old Hans.\nHe owes the toll-keeper.")
        self.add("player", text="I ask Hans about the toll.")
        self.assertTrue(self.sc.note_pass("campaign"))
        user = self.prompts[-1][1]["content"]
        self.assertTrue(user.startswith(S.SCENES_LEAD))
        self.assertIn("At the mill: the party met Old Hans. He owes the toll-keeper.", user)
        self.assertNotIn("Notes already written", user)
        self.assertIn("I ask Hans about the toll.", user)
        self.assertNotIn("We walk to the mill.", user)
        self.assertNotIn("The miller waves.", user)

    def test_a_pass_the_summaries_cover_asks_no_model_and_moves_on(self):
        self.add("player", text="We walk to the mill.")
        self.add("facts", lines=["Hero: Wounds 10 -> 8."])
        self.add("dm", minutes=1, text="The miller waves.")
        self.t += 60
        self.summary("At the mill.")
        self.assertTrue(self.sc.note_pass("campaign"))
        self.assertEqual(self.prompts, [])
        n = self.notes()
        self.assertIn("(covered by the DM's scene summaries, to ", n)
        self.assertIn("- [table] Hero: Wounds 10 -> 8.", n)
        self.assertEqual(self.sc._state()["pointers"]["campaign"], 3)

    def test_the_head_is_capped_and_the_whole_prompt_fits_the_small_model(self):
        for i in range(40):
            self.summary(f"Scene {i}: " + "the party argued over the toll and the miller's debt " * 5)
        self.t += 60
        for i in range(60):
            self.add("dm", minutes=0, text="The rain goes on and on. " * 20)
        self.assertTrue(self.sc.note_pass("campaign"))
        user = self.prompts[-1][1]["content"]
        head = user.split("\n\nNew transcript:")[0][len(S.SCENES_LEAD) + 1:]
        self.assertLessEqual(len(head), WC.SCRIBE_HEAD_CHARS)
        self.assertIn("Scene 39:", head)                     # the newest are kept
        self.assertNotIn("Scene 0:", head)
        whole = sum(len(m["content"]) for m in self.prompts[-1])
        self.assertLess(whole / 3, 8192)

    def test_the_rollup_of_a_night_with_summaries_is_made_from_them(self):
        self.add("player", text="hello")
        self.sc.note_pass("campaign")
        self.summary("At the mill: the party met Old Hans.")
        self.answers = ["They met Old Hans at the mill."]
        self.assertTrue(self.sc.rollup("campaign", "2026-11-20"))
        user = self.prompts[-1][1]["content"]
        self.assertIn("from the game master's own scene summaries", user)
        self.assertIn("- At the mill: the party met Old Hans.", user)
        self.assertNotIn("Something happened", user)
        self.assertEqual(self.sc._state()["rollups"]["campaign:2026-11-20"]["s"], 1)
        self.assertEqual(self.sc.rollups_due("campaign", include_latest=True), [])
        self.summary("Back on the road.")
        self.assertEqual(self.sc.rollups_due("campaign", include_latest=True), ["2026-11-20"])

    def test_an_old_rollup_with_no_summaries_is_not_due_again(self):
        self.add("player", text="hello")
        self.sc.note_pass("campaign")
        self.answers = ["Hello was said."]
        self.assertTrue(self.sc.rollup("campaign", "2026-11-20"))
        st = self.sc._state()
        del st["rollups"]["campaign:2026-11-20"]["s"]         # written before #114
        self.sc._save_state(st)
        self.assertEqual(self.sc.rollups_due("campaign", include_latest=True), [])

    def test_the_block_keeps_only_notes_after_tonights_last_summary(self):
        self.add("player", text="before")
        self.answers = ["- Before the summary."]
        self.sc.note_pass("campaign")
        self.t += 120
        self.summary("At the mill.")
        last = self.summaries[("campaign", "2026-11-20")][-1]["t"]
        self.add("player", minutes=2, text="after")
        self.answers = ["- After the summary."]
        self.sc.note_pass("campaign")
        b = self.sc.block("campaign", tonight=("2026-11-20", last))
        self.assertIn("Notes from 2026-11-20 after your last scene summary:\n- After the summary.", b)
        self.assertNotIn("Before the summary.", b)
        self.assertIn("Before the summary.", self.sc.block("campaign"))     # no summaries handed: as before
        self.assertNotIn("after your last", self.sc.block("campaign", tonight=("2026-11-19", last)))

    def test_a_night_past_midnight_keeps_its_late_notes(self):
        self.t = time.mktime((2026, 11, 20, 23, 50, 0, 0, 0, -1))
        self.add("player", text="late")
        self.sc.note_pass("campaign")
        self.summary("Late scene.")
        last = self.summaries[("campaign", "2026-11-20")][-1]["t"]
        self.add("player", minutes=20, text="after midnight")
        self.answers = ["- After midnight."]
        self.sc.note_pass("campaign")
        self.assertEqual(self.sc.bullets_after("campaign", "2026-11-20", last + 600), ["- After midnight."])

    def test_a_pass_that_ends_past_midnight_says_so_in_its_heading(self):
        self.t = time.mktime((2026, 11, 20, 23, 50, 0, 0, 0, -1))
        self.add("player", text="late")
        self.sc.note_pass("campaign")
        self.add("player", minutes=20, text="after midnight")
        self.sc.note_pass("campaign")
        with open(self.sc.notes_path("campaign", "2026-11-20"), encoding="utf-8") as f:
            n = f.read()
        self.assertIn("### 23:51 to 23:51\n", n)                      # (the rig's add() moves the clock a minute on)
        self.assertIn("### 00:11 to 00:11 +1d\n", n)

    def test_notes_begun_again_after_midnight_are_not_read_a_day_early(self):
        # #167's mirror: the night's notes file was moved away (a reset) and its next pass came after midnight
        self.t = time.mktime((2026, 11, 20, 23, 50, 0, 0, 0, -1))
        self.add("player", text="late")
        self.sc.note_pass("campaign")
        self.summary("Late scene.")
        last = self.summaries[("campaign", "2026-11-20")][-1]["t"]
        os.remove(self.sc.notes_path("campaign", "2026-11-20"))
        self.add("player", minutes=20, text="after midnight")
        self.answers = ["- After midnight."]
        self.sc.note_pass("campaign")
        self.assertEqual(self.sc.bullets_after("campaign", "2026-11-20", last + 600), ["- After midnight."])

    def test_headings_from_before_the_day_mark_read_as_they_did(self):
        path = self.sc.notes_path("campaign", "2026-11-20")
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write("# Scribe's notes\n\n### 23:40 to 23:50\n- Early.\n\n### 23:55 to 00:10\n- Over midnight.\n\n"
                    "### 00:30 to 00:40\n- Late.\n")
        base = time.mktime((2026, 11, 20, 0, 0, 0, 0, 0, -1))
        self.assertEqual(self.sc.bullets_after("campaign", "2026-11-20", base + 86400 + 5 * 60), ["- Over midnight.", "- Late."])
        self.assertEqual(self.sc.bullets_after("campaign", "2026-11-20", base + 86400 + 35 * 60), ["- Late."])

    def test_a_failing_reader_leaves_the_scribe_as_it_was(self):
        def boom(mode, date):
            raise OSError("disk")
        sc = S.Scribe(self.tmp, call=self.sc.call, now=lambda: self.t, scenes=boom)
        sc.append("campaign", "player", text="hello")
        self.assertTrue(sc.note_pass("campaign"))
        self.assertIn("Notes already written", self.prompts[-1][1]["content"])


class Forget(ScribeCase):
    """A sandbox reset forgets the sandbox's notes (issue #25's fourth PC step, 2026-11-21: a reset or New
    session still handed the sandbox DM an earlier test's "a watchman's lantern ... past a wall")."""
    def note(self, mode, text):
        self.t += 60
        self.sc.append(mode, "player", text=text)
        self.sc.note_pass(mode)
        self.sc.rollup(mode, "2026-11-20")

    def test_the_sandbox_starts_over_and_the_campaign_keeps_its_notes(self):
        self.answers = ["- Sandbox thing.", "A sandbox story.", "- Campaign thing.", "A campaign story."]
        self.note("tutorial", "sandbox line")
        self.note("campaign", "campaign line")
        self.assertIn("A sandbox story.", self.sc.block("tutorial"))
        dest = os.path.join(self.tmp, "aside")
        moved = self.sc.forget("tutorial", dest)
        self.assertEqual(self.sc.block("tutorial"), "")
        self.assertEqual(self.sc.pending("tutorial")[0], [])
        self.assertIn("A campaign story.", self.sc.block("campaign"))
        self.assertTrue(moved and all(os.path.exists(os.path.join(dest, n)) for n in moved))   # moved aside, not deleted
        self.t += 60
        self.sc.append("tutorial", "player", text="after the reset")
        self.answers = ["- After."]
        self.sc.note_pass("tutorial")
        self.assertIn("- After.", open(self.sc.notes_path("tutorial", "2026-11-20"), encoding="utf-8").read())

    def test_the_campaign_is_never_forgotten(self):
        with self.assertRaises(ValueError):
            self.sc.forget("campaign", os.path.join(self.tmp, "aside"))


class Guard(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.cfgp = os.path.join(self.tmp, "local-config.json")
        self.exe = os.path.join(self.tmp, "koboldcpp.exe")
        self.model = os.path.join(self.tmp, "m.gguf")
        for p in (self.exe, self.model):
            open(p, "w").close()
        L.set_config(self.cfgp, exe=self.exe, model_file=self.model, min_free_vram_mb=3000)
        self.launched, self.killed, self.envs = [], [], []

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def engine(self, free=4000, up=False, alive=False):
        class P:
            pid = 4242
            def poll(self):
                return None
        def popen(args, **k):
            self.launched.append(args)
            self.envs.append(k.get("env"))
            return P()
        def run(args, **k):
            if args and args[0] == "taskkill":
                self.killed.append(args)
            return types.SimpleNamespace(stdout="", returncode=0)
        return L.Engine(self.cfgp, pid_file=os.path.join(self.tmp, "local-model.pid"),
                        log_file=os.path.join(self.tmp, "local-model.log"), run=run, popen=popen,
                        up=lambda url: up, vram=lambda: free, alive=lambda pid, exe: alive,
                        tmp_dir=os.path.join(self.tmp, "kt"))

    def test_refuses_below_min_free_vram(self):
        self.assertEqual(L.load_config(self.cfgp)["gpu"], "always")   # the card or nothing (Dustin, 2026-11-20)
        e = self.engine(free=2500)
        st = e.ensure()
        self.assertEqual(st["state"], "unavailable")
        self.assertIn("not enough free video memory (2500 MB free, 3000 MB needed)", st["reason"])
        self.assertEqual(self.launched, [])
        e.ensure()                                  # not checked again for 5 minutes
        self.assertEqual(self.launched, [])

    def test_launches_on_its_own_port_and_stops_only_its_own(self):
        e = self.engine()
        self.assertEqual(e.ensure()["state"], "starting")
        args = self.launched[0]
        self.assertIn("--port", args)
        self.assertEqual(args[args.index("--port") + 1], "5002")
        self.assertTrue(os.path.exists(os.path.join(self.tmp, "local-model.pid")))
        e.stop("test")
        self.assertEqual(self.killed[0][-1], "4242")
        self.assertFalse(os.path.exists(os.path.join(self.tmp, "local-model.pid")))
        e2 = self.engine(up=True)                    # someone else's server answering
        e2.ensure()
        e2.stop("test")
        self.assertEqual(len(self.killed), 1)        # nothing stopped that it didn't start

    def test_unpacks_in_its_own_folder(self):
        e = self.engine()
        e.ensure()
        env = self.envs[0]
        kt = os.path.join(self.tmp, "kt")
        self.assertEqual((env["TMP"], env["TEMP"]), (kt, kt))
        self.assertTrue(os.path.isdir(kt))
        self.assertIn("PATH", env)                    # the rest of the environment is kept

    def test_sweep_deletes_only_unused_unpack_folders(self):
        kt = os.path.join(self.tmp, "kt")
        for d in ("_MEI1001", "_MEI1002", "_gone1003", "keep-me", "_MEIlocked", "_MEIyoung", "_MEIhalf"):
            os.makedirs(os.path.join(kt, d, "sub"))
            open(os.path.join(kt, d, "sub", "f.dll"), "w").close()
            if d != "_MEIhalf":                      # half-deleted already: no python DLL left
                for f in ("python311.dll", "python3.dll"):
                    open(os.path.join(kt, d, f), "w").close()
        open(os.path.join(kt, "_MEIfile"), "w").close()
        t = time.time()
        for d in os.listdir(kt):
            if d != "_MEIyoung":
                os.utime(os.path.join(kt, d), (t - 600, t - 600))
        removed = []
        def remove(f):
            removed.append(os.path.basename(f))
            if os.path.basename(os.path.dirname(f)) == "_MEIlocked":
                raise PermissionError("in use")      # what Windows says while a server runs from it
            os.remove(f)
        self.assertEqual(L.sweep(kt, remove=remove, now=lambda: t), 4)
        self.assertEqual(sorted(os.listdir(kt)), ["_MEIfile", "_MEIlocked", "_MEIyoung", "keep-me"])
        self.assertNotIn("python3.dll", removed)     # only the DLL a running server has loaded is tried
        locked = os.listdir(os.path.join(kt, "_MEIlocked"))
        self.assertEqual(sorted(locked), ["python3.dll", "python311.dll", "sub"])   # untouched
        self.assertEqual(len(os.listdir(os.path.join(kt, "_MEIyoung"))), 3)          # may still be unpacking
        self.assertEqual(L.sweep(kt, remove=remove, now=lambda: t + 600), 1)        # old enough later on
        self.assertEqual(L.sweep(os.path.join(self.tmp, "missing")), 0)

    def test_sweep_skips_after_a_new_launch(self):
        e = self.engine()
        kt = os.path.join(self.tmp, "kt")
        os.makedirs(os.path.join(kt, "_MEI77"))
        t = time.time() - 600
        os.utime(os.path.join(kt, "_MEI77"), (t, t))
        th = e._sweep_later(0.3)
        e.gen += 1                                   # a launch while it waits
        th.join(5)
        self.assertTrue(os.path.isdir(os.path.join(kt, "_MEI77")))
        e._sweep_later(0).join(5)
        self.assertFalse(os.path.isdir(os.path.join(kt, "_MEI77")))

    def test_stop_sweeps_its_folder(self):
        e = self.engine()
        e.ensure()
        kt = os.path.join(self.tmp, "kt")
        os.makedirs(os.path.join(kt, "_MEI4242"))
        swept = []
        e._sweep_later = lambda delay: swept.append(delay)
        e.stop("test")
        self.assertEqual(swept, [5])
        e.stop("again")                              # nothing running: nothing to sweep
        self.assertEqual(swept, [5])

    def test_port_5001_is_never_used(self):
        L.set_config(self.cfgp, port=5001)
        self.assertEqual(L.load_config(self.cfgp)["port"], 5002)

    def test_disabled_starts_nothing(self):
        L.set_config(self.cfgp, enabled=False)
        self.assertEqual(self.engine().ensure()["state"], "off")
        self.assertEqual(self.launched, [])

    def test_adopts_its_own_earlier_process(self):
        with open(os.path.join(self.tmp, "local-model.pid"), "w") as f:
            json.dump({"pid": 777, "exe": self.exe}, f)
        e = self.engine(alive=True, up=False)
        self.assertEqual(e.state, "starting")
        e.stop("test")
        self.assertEqual(self.killed[0][-1], "777")

    def test_idle_due(self):
        t = [1000.0]
        e = self.engine()
        e.now = lambda: t[0]
        e.ensure()
        L.set_config(self.cfgp, idle_stop_minutes=2)
        t[0] += 119
        self.assertFalse(e.idle_due())
        t[0] += 2
        self.assertTrue(e.idle_due())

    def test_bad_config_values_fall_back(self):
        with open(self.cfgp, "w") as f:
            json.dump({"idle_stop_minutes": "soon", "scribe_modes": "campaign", "enabled": 1}, f)
        c = L.load_config(self.cfgp)
        self.assertEqual((c["idle_stop_minutes"], c["scribe_modes"], c["enabled"]), (30, ["campaign", "tutorial"], True))


class Where(unittest.TestCase):
    """The "auto" setting, built 2026-11-20 and not in use ("no dont put it on the cpu"): the graphics card when
    it has room, else the processor; off the card when Foundry fills it. The default is "always"."""
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.cfgp = os.path.join(self.tmp, "local-config.json")
        self.exe = os.path.join(self.tmp, "koboldcpp.exe")
        self.model = os.path.join(self.tmp, "m.gguf")
        for p in (self.exe, self.model):
            open(p, "w").close()
        L.set_config(self.cfgp, exe=self.exe, model_file=self.model, min_free_vram_mb=3850, gpu_floor_mb=300,
                     gpu="auto")              # the processor path, kept but not used (Dustin, 2026-11-20)
        self.launched, self.flags, self.killed, self.looked = [], [], [], 0
        self.free = 4000
        self.pids = iter(range(100, 200))

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def engine(self):
        t = self
        class P:
            def __init__(self):
                self.pid = next(t.pids)
            def poll(self):
                return None
        def popen(args, **k):
            self.launched.append(args)
            self.flags.append(k.get("creationflags", 0))
            return P()
        def run(args, **k):
            if args and args[0] == "taskkill":
                self.killed.append(args[-1])
            return types.SimpleNamespace(stdout="", returncode=0)
        def vram():
            self.looked += 1
            return self.free
        return L.Engine(self.cfgp, pid_file=os.path.join(self.tmp, "local-model.pid"),
                        log_file=os.path.join(self.tmp, "local-model.log"), run=run, popen=popen,
                        up=lambda url: False, vram=vram, alive=lambda pid, exe: True,
                        tmp_dir=os.path.join(self.tmp, "kt"))

    def test_card_with_room_is_used(self):
        st = self.engine().ensure()
        self.assertEqual((st["state"], st["mode"], st["reason"]), ("starting", "gpu", "on the graphics card"))
        self.assertIn("--usecublas", self.launched[0])
        self.assertNotIn("--usecpu", self.launched[0])
        self.assertFalse(self.flags[0] & L.BELOW_NORMAL)

    def test_full_card_goes_to_the_processor(self):
        self.free = 812
        st = self.engine().ensure()
        self.assertEqual((st["state"], st["mode"]), ("starting", "cpu"))
        self.assertEqual(st["reason"], "on the processor: not enough free video memory (812 MB free, 3850 MB needed)")
        args = self.launched[0]
        self.assertIn("--usecpu", args)
        self.assertNotIn("--usecublas", args)
        self.assertNotIn("--gpulayers", args)
        self.assertEqual(args[args.index("--port") + 1], "5002")
        self.assertTrue(self.flags[0] & L.BELOW_NORMAL)       # Foundry comes first on the processor
        self.assertTrue(self.flags[0] & L.NOWIN)

    def test_unreadable_card_goes_to_the_processor(self):
        self.free = None
        st = self.engine().ensure()
        self.assertEqual(st["mode"], "cpu")
        self.assertIn("nvidia-smi could not be read", st["reason"])

    def test_never_uses_the_processor_without_looking(self):
        L.set_config(self.cfgp, gpu="never")
        self.free = 8000
        st = self.engine().ensure()
        self.assertEqual((st["mode"], st["reason"]), ("cpu", "on the processor"))
        self.assertEqual(self.looked, 0)

    def test_ready_keeps_saying_where(self):
        self.free = 500
        e = self.engine()
        e.ensure()
        e.up = lambda url: True
        e.state = "off"                     # as if the load watcher had not looked yet
        e.retry_after = 0
        with e.lock:
            st = e.ensure()
        self.assertEqual((st["state"], st["reason"]), ("ready", "on the processor: not enough free video memory "
                                                                "(500 MB free, 3850 MB needed)"))

    def test_moves_off_the_card_when_it_fills(self):
        e = self.engine()
        e.ensure()
        e.state = "ready"
        self.free = 1200
        self.assertFalse(e.check_room())    # room enough: stays
        self.free = 250
        self.assertTrue(e.check_room())
        self.assertEqual(self.killed, ["100"])
        self.assertIn("--usecpu", self.launched[1])
        st = e.status()
        self.assertEqual((st["state"], st["mode"]), ("starting", "cpu"))
        self.assertEqual(st["reason"], "on the processor: moved off the graphics card at 250 MB free")
        with open(os.path.join(self.tmp, "local-model.pid"), encoding="utf-8") as f:
            self.assertEqual(json.load(f)["mode"], "cpu")
        e.state = "ready"
        self.free = 100
        self.assertFalse(e.check_room())    # on the processor already: never moves again
        self.assertEqual(len(self.launched), 2)

    def test_waits_for_a_scribe_call_before_moving(self):
        e = self.engine()
        e.ensure()
        e.state = "ready"
        self.free = 100
        with e.call_lock:
            self.assertFalse(e.check_room())
        self.assertEqual(self.killed, [])
        self.assertTrue(e.check_room())

    def test_stays_on_the_card_unless_auto(self):
        L.set_config(self.cfgp, gpu="always")
        e = self.engine()
        e.ensure()
        e.state = "ready"
        self.free = 100
        self.assertFalse(e.check_room())
        L.set_config(self.cfgp, gpu="auto", gpu_floor_mb=0)
        self.assertFalse(e.check_room())
        self.assertEqual(self.killed, [])

    def test_adopts_with_its_mode(self):
        self.free = 600
        self.engine().ensure()              # a processor launch writes its pid file
        e = self.engine()                   # a new bridge adopts it
        self.assertEqual((e.state, e.mode), ("starting", "cpu"))
        self.assertTrue(e.where.startswith("on the processor"))
        with open(os.path.join(self.tmp, "local-model.pid"), "w") as f:
            json.dump({"pid": 777, "exe": self.exe}, f)   # a record from before 2026-11-20
        self.assertEqual(self.engine().mode, "gpu")

    def test_on_hold_nothing_is_looked_for_or_started(self):
        """#104 is on hold: the model is not started, a missing KoboldCpp is not logged at each start of the DM, and the
        scribe's switch stays on, so the table hand keeps the notes."""
        os.remove(self.exe)
        L.set_config(self.cfgp, on_hold=True)
        e, said = self.engine(), []
        e.log = said.append
        for _ in range(3):
            e.ensure()
        self.assertEqual(e.status(), {"state": "off", "reason": "on hold", "mode": ""})
        self.assertEqual(self.launched, [])
        log = "\n".join(said)
        self.assertNotIn("not found", log)
        self.assertEqual(log.count("on hold"), 1, log)
        c = L.load_config(self.cfgp)
        self.assertTrue(c["enabled"] and c["scribe"])
        self.assertTrue(TH.standin_due({"on": True, "scribe_standin": True}, c, 0, 1000))

    def test_put_on_hold_while_it_runs_it_is_stopped(self):
        e = self.engine()
        e.ensure()
        self.assertEqual(len(self.launched), 1)
        L.set_config(self.cfgp, on_hold=True)
        e.ensure()
        self.assertEqual(len(self.killed), 1)
        self.assertEqual(e.status()["reason"], "on hold")
        L.set_config(self.cfgp, on_hold=False)
        e.ensure()
        self.assertEqual(len(self.launched), 2)

    def test_the_kit_keeps_the_local_model_on_hold(self):
        """While #104 waits for a hard drive (Dustin 2026-12-23). Take this test out with the switch when it resumes."""
        c = L.load_config(os.path.join(HERE, "local-config.json"))
        self.assertTrue(c["on_hold"] and c["enabled"])

    def test_stop_clears_the_mode(self):
        e = self.engine()
        e.ensure()
        e.stop("test")
        self.assertEqual(e.status(), {"state": "off", "reason": "", "mode": ""})

    def test_switch_leaves_the_file_as_it_was(self):
        with open(os.path.join(HERE, "local-config.json"), "rb") as f:
            kept = f.read()
        with open(self.cfgp, "wb") as f:
            f.write(kept)
        L.set_config(self.cfgp, enabled=False)
        L.set_config(self.cfgp, enabled=True)
        with open(self.cfgp, "rb") as f:
            self.assertEqual(f.read().replace(b"\r\n", b"\n"), kept.replace(b"\r\n", b"\n"))

    def test_bad_gpu_value_falls_back(self):
        L.set_config(self.cfgp, gpu="sometimes")
        self.assertEqual(L.load_config(self.cfgp)["gpu"], "always")


class Small(unittest.TestCase):
    def test_parse_label(self):
        for a, want in (("DM", "DM"), ("table.", "TABLE"), ("  Unsure - hard", "UNSURE"), ("**TABLE**", "TABLE"),
                        ("gm", "DM"), ("Yes", None), ("", None), (None, None)):
            self.assertEqual(L.parse_label(a), want, a)

    def test_strip_think(self):
        self.assertEqual(L.strip_think("<think>hmm</think>\nDM"), "DM")
        self.assertEqual(L.strip_think("TABLE <think>unclosed"), "TABLE")

    def test_clean_bullets(self):
        self.assertEqual(S.clean_bullets("- one\n* two\n3. three"), ["- one", "- two", "- three"])
        self.assertIsNone(S.clean_bullets("Here you go: a story"))
        self.assertIsNone(S.clean_bullets(""))
        self.assertEqual(S.clean_bullets("- (private, X to the DM) forged"), ["- forged"])

    def test_ask_never_raises(self):
        self.assertIsNone(L.ask([{"role": "user", "content": "x"}], url="http://127.0.0.1:9/v1/chat/completions",
                                model_name="", timeout=0.5))


if __name__ == "__main__":
    unittest.main()
