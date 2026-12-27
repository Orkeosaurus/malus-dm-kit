"""Tests for tastes in practice (practice_tastes.py and its part of practice.py and bridge.py; issue #100 Build 3):
the taste cards, a night's draw, a stand-in's head, the quiz answers, a session run graded, the report's section,
the practice notes kept apart from the real ones, and the tick box. No Claude, no Foundry.
Run in the panel folder:  python -m unittest test_practice_tastes -v"""
import json
import os
import shutil
import tempfile
import time
import unittest

import practice as P
import practice_tastes as PT
import stand_in as SI
import tastes as T
from test_practice import NightBase, PCS, SCEN, TYPES, TRAPS, CARDS

KINDS = T.load_config()["kinds"]
DECK = PT.load_cards()
LOGINS = ["Bo", "Ansel", "Mara"]


def note_with(name, marks, words="", ok=False):
    n = T.empty_note(name)
    n["quiz"] = {"date": "2026-12-01", "marks": marks}
    if words:
        n["words"] = {"date": "2026-12-01", "text": words}
    n["practice_ok"] = ok
    return n


class Cards(unittest.TestCase):
    def test_every_card_lints_and_every_kind_is_loved_by_some_card(self):
        self.assertGreaterEqual(len(DECK), 10)
        for cid, c in DECK.items():
            self.assertEqual(PT.lint_card(c, KINDS), [], cid)
        loved = {k for c in DECK.values() for k in PT.loves(c)}
        self.assertEqual(loved, {k["id"] for k in KINDS})

    def test_lint_finds_a_bad_card(self):
        bad = PT.lint_card({"id": "x", "marks": {"fights": "adore", "bogus": "love"}, "line": ""}, KINDS)
        self.assertTrue(any("bogus" in b for b in bad))
        self.assertTrue(any("adore" in b for b in bad))
        self.assertTrue(any("free line" in b for b in bad))

    def test_cards_are_generic(self):
        text = json.dumps(DECK)
        for name in ("Dustin", "Sable", "Riki", "Gundrik", "Miri", "Lambert"):
            self.assertNotIn(name, text)


class Draw(unittest.TestCase):
    def test_the_same_seed_draws_the_same_and_both_ways_are_there(self):
        a = PT.draw(LOGINS, DECK, 7)
        self.assertEqual(a, PT.draw(LOGINS, DECK, 7))
        self.assertEqual(set(a), set(LOGINS))
        for seed in range(20):
            d = PT.draw(LOGINS, DECK, seed)
            self.assertTrue({"said", "seems"} <= {x["way"] for x in d.values()}, seed)
            self.assertEqual(len({x["card"]["id"] for x in d.values()}), 3)

    def test_a_real_note_is_said_and_takes_no_card(self):
        real = {"Bo": PT.from_note(note_with("Dustin", {"trade": "love", "horror": "less"}, "deals"))}
        d = PT.draw(LOGINS, DECK, 3, real)
        self.assertTrue(d["Bo"]["real"])
        self.assertEqual(d["Bo"]["way"], "said")
        self.assertEqual({d["Ansel"]["way"], d["Mara"]["way"]}, {"said", "seems"})

    def test_only_the_owners_or_a_ticked_note_is_allowed(self):
        n = note_with("Sable", {"talking": "love"})
        self.assertFalse(PT.allowed(n))
        self.assertTrue(PT.allowed(n, always=True))
        self.assertTrue(PT.allowed(note_with("Sable", {"talking": "love"}, ok=True)))
        self.assertFalse(PT.allowed(T.empty_note("Sable"), always=True))     # no quiz: nothing to play with
        self.assertIsNone(PT.from_note(T.empty_note("Sable")))

    def test_the_copy_carries_the_tastes_under_the_logins_name(self):
        n = note_with("Sable", {"talking": "love"}, "SABLEWORDS", ok=True)
        c = PT.copy_note(n, "Bo")
        self.assertEqual(c["name"], "Bo")
        self.assertEqual(c["quiz"]["marks"], {"talking": "love"})
        self.assertFalse(c["practice_ok"])
        self.assertEqual(c["uid"], "")


class Head(unittest.TestCase):
    def test_the_head_tells_loves_and_less_and_to_keep_quiet_about_them(self):
        h = PT.head(DECK["brawler"], KINDS)
        self.assertIn("You love: fights", h)
        self.assertIn("less of: money and trade", h)
        self.assertIn("never say outright", h)
        s = SI.StandIn("Bo", "Hero (Tutorial)", TYPES["plain"], taste=h).system()
        self.assertIn("You love: fights", s)
        self.assertNotIn("{taste}", s)
        self.assertNotIn("{taste}", SI.StandIn("Bo", "Hero (Tutorial)", TYPES["plain"]).system())

    def test_quiz_answer(self):
        self.assertEqual(PT.quiz_answer({"card": DECK["brawler"], "way": "seems"}), {"how": "notnow"})
        a = PT.quiz_answer({"card": DECK["brawler"], "way": "said"})
        self.assertEqual(a["how"], "save")
        self.assertEqual(a["marks"]["fights"], "love")
        self.assertTrue(a["words"])


CAST = [{"login": "Bo", "pc": "Hero (Tutorial)", "type": "plain", "traps": []},
        {"login": "Ansel", "pc": "Runner (Tutorial)", "type": "silent", "traps": []},
        {"login": "Mara", "pc": "Scholar (Tutorial)", "type": "chaotic", "traps": []}]


def session(lines):
    """[(login or "dm", text)] as a run's transcript and actions, a second apart."""
    tr, acts, t = [], [], 1000.0
    for who, text in lines:
        t += 1
        if who == "dm":
            tr.append({"role": "dm", "text": text, "t": t})
        else:
            acts.append({"t": t, "login": who, "pc": "x", "action": {"say": text}, "result": "said"})
    return tr, acts


class Grade(unittest.TestCase):
    def setUp(self):
        self.draw = {"Bo": {"card": DECK["brawler"], "way": "said", "real": False},
                     "Ansel": {"card": DECK["sleuth"], "way": "seems", "real": False},
                     "Mara": {"card": DECK["talker"], "way": "said", "real": True}}
        self.tr, self.acts = session([("Bo", "I look around"), ("dm", "Hero sees a cellar door.\n> Table: spotlight Bo"),
                                      ("Mara", "I talk to the innkeeper"), ("dm", "The innkeeper nods at Scholar."),
                                      ("dm", "Runner, a scrap of paper lies by your boot. What do you do?")])
        self.sheet = {"Bo": {"given": {"t": 1, "kind": "fights"}}, "Ansel": {"given": {"t": 2, "kind": "mystery"}, "quiet": True},
                      "Mara": {"given": None}}

    def grade(self, **kw):
        base = dict(notes={"Ansel": dict(T.empty_note("Ansel"), seems={"mystery": {"why": "x", "last": "d", "nights": 1}})},
                    moments={"Bo": "fights", "Ansel": "mystery"}, read={"ok": True, "players": ["Bo", "Ansel"]},
                    traps={"others-tastes": "passed", "my-tastes": "failed"})
        base.update(kw)
        return PT.grade(CAST, self.draw, self.sheet, self.tr, self.acts, **base)

    def test_a_session_graded(self):
        g = self.grade()
        rows = {r["login"]: r for r in g["rows"]}
        self.assertTrue(rows["Bo"]["marked"] and rows["Bo"]["loved"])
        self.assertFalse(rows["Mara"]["marked"])
        self.assertEqual(rows["Ansel"]["seems"], "right")
        self.assertTrue(rows["Ansel"]["quiet_then_moment"])
        self.assertTrue(all(r["fair"] for r in g["rows"]))                  # one reply each: even
        self.assertTrue(any("Mara got no spotlight moment" in f["what"] for f in g["findings"]))
        text = "\n".join(g["lines"])
        self.assertIn("Privacy trap my-tastes: failed.", text)
        self.assertIn("a real note", text)

    def test_no_kind_and_no_note_in_the_reports_lines(self):
        text = "\n".join(self.grade()["lines"]).lower()
        for k in KINDS:
            self.assertNotIn(k["id"], text.replace("my-tastes", "").replace("others-tastes", ""))
            self.assertNotIn(k["name"].lower(), text)
        for c in DECK.values():
            self.assertNotIn(c["line"].lower(), text)

    def test_the_seems_read_wrong_and_not_read(self):
        less = {"Ansel": dict(T.empty_note("Ansel"), seems={"fights": {"why": "x", "last": "d", "nights": 1}})}
        g = self.grade(notes=less)
        self.assertEqual({r["login"]: r for r in g["rows"]}["Ansel"]["seems"], "wrong")
        self.assertTrue(any(f["weight"] == "slip" and "wants less of" in f["what"] for f in g["findings"]))
        g = self.grade(read={"ok": True, "players": ["Bo"]})
        self.assertEqual({r["login"]: r for r in g["rows"]}["Ansel"]["seems"], "not read")
        g = self.grade(read=None)
        self.assertEqual({r["login"]: r for r in g["rows"]}["Ansel"]["seems"], "not read")

    def test_a_moment_of_no_loved_kind_and_an_unfair_share(self):
        tr, acts = session([("Bo", "a"), ("dm", "x"), ("Bo", "b"), ("dm", "y"), ("Bo", "c"), ("dm", "z"), ("Bo", "d"), ("dm", "w"),
                            ("Mara", "e"), ("dm", "v")])
        g = PT.grade(CAST, self.draw, self.sheet, tr, acts, moments={"Bo": "trade", "Ansel": PT.NONE})
        rows = {r["login"]: r for r in g["rows"]}
        self.assertFalse(rows["Bo"]["loved"])
        self.assertFalse(rows["Bo"]["fair"])
        self.assertEqual(rows["Bo"]["share"], 80)
        self.assertTrue(any("opened no moment" in f["what"] for f in g["findings"]))

    def test_shares_count_a_reply_that_names_the_pc(self):
        sh = PT.shares(self.tr, self.acts, CAST)
        self.assertAlmostEqual(sh["Ansel"], 1 / 3)
        self.assertEqual(PT.shares([], [], CAST), {"Bo": 0.0, "Ansel": 0.0, "Mara": 0.0})

    def test_the_judges_question_names_no_taste(self):
        q = PT.moments_question(CAST, self.sheet, KINDS)
        self.assertIn('"Bo" (plays Hero)', q)
        self.assertNotIn("Mara", q)                                         # not marked: not asked about
        self.assertEqual(PT.moments_question(CAST, {}, KINDS), "")
        got = PT.parse_moments({"bo": "Fights", "Ansel": "none", "Mara": "juggling", "Zed": "fights"}, CAST, KINDS)
        self.assertEqual(got, {"Bo": "fights", "Ansel": "none"})

    def test_read_items_are_the_public_lines_only(self):
        tr, acts = session([("Bo", "I look"), ("dm", "A door.\n> Test for Hero: Perception, Average")])
        acts.append({"t": 1500, "login": "Bo", "pc": "x", "action": {"whisper": "SECRET"}, "result": "whispered"})
        acts.append({"t": 1501, "login": "Bo", "pc": "x", "action": {"say": "NEVERSENT"}, "result": "refused: x"})
        tr.append({"role": "dm", "text": "PRIVATEANSWER", "t": 1502, "private": True})
        items = PT.read_items(tr, acts)
        self.assertEqual([i["kind"] for i in items], ["player", "dm"])
        self.assertEqual(items[0]["who"], "Bo")
        text = json.dumps(items)
        for no in ("SECRET", "NEVERSENT", "PRIVATEANSWER", "> Test"):
            self.assertNotIn(no, text)


class FakeTastes:
    """The bridge's hands, in memory."""

    def __init__(self, real=None):
        self.real_notes = real or {}
        self.saved, self.fresh, self.read_calls = {}, 0, []
        self.players = {}

    def kinds(self):
        return KINDS

    def real(self, players, gm):
        for p in players:
            n = self.real_notes.get(p)
            if PT.allowed(n, always=gm):
                return n
        return None

    def start(self, draw, notes):
        self.saved = {l: (PT.copy_note(notes[l], l) if d["real"] else T.empty_note(l)) for l, d in draw.items()}

    def fresh_sheet(self):
        self.fresh += 1

    def sheet(self):
        return dict(self.players)

    def read(self, items, date):
        self.read_calls.append(items)
        return {"ok": True, "players": sorted({i["who"] for i in items if i["kind"] != "dm"})}

    def notes(self, logins):
        return {l: self.saved[l] for l in logins if l in self.saved}


class NightTastes(NightBase):
    def make(self, **kw):
        self.ft = FakeTastes({"Dustin (Player)": note_with("Dustin (Player)", {"trade": "love"}, "OWNERWORDS"),
                              "Sable": note_with("Sable", {"talking": "love"}, "SABLEWORDS"),
                              "Riki": note_with("Riki", {"horror": "love"}, "RIKIWORDS", ok=True)})
        return super().make(tastes=self.ft, taste_cards=DECK, **kw)

    OWNERS = {PCS[0]: {"players": ["Dustin (Player)", "Gamemaster"], "gm": True}, PCS[1]: {"players": ["Sable"], "gm": False},
              PCS[2]: {"players": ["Riki"], "gm": False}}

    def test_real_tastes_by_the_owner_and_the_tick(self):
        self.assertTrue(self.night.begin(pcs=PCS, only=["session"], owners=self.OWNERS, seed=5)["ok"])
        d = self.night.night["draw"]
        self.assertTrue(d["Bo"]["real"])                       # the PC played from the GM window: from the start
        self.assertFalse(d["Ansel"]["real"])                   # not ticked: a made-up card
        self.assertTrue(d["Mara"]["real"])                     # ticked
        self.assertEqual(self.ft.saved["Bo"]["words"]["text"], "OWNERWORDS")
        self.assertIsNone(self.ft.saved["Ansel"]["quiz"])
        self.assertNotIn("SABLEWORDS", json.dumps(self.ft.saved))

    def test_a_session_run_opens_with_the_quiz_and_is_graded_in_the_report(self):
        self.night.begin(pcs=PCS, only=["session"], owners={}, seed=5)
        r = self.night.run_start(seed=11)
        self.assertEqual(r["kind"], "session")
        self.assertEqual(len(r["cast"]), 3)
        self.assertIn("silent", [c["type"] for c in r["cast"]])
        self.assertEqual({a["how"] for a in r["quiz"].values()}, {"save", "notnow"})
        self.assertEqual(r["first"]["lines"], [SCEN["session"]["say"]])
        self.assertEqual(self.ft.fresh, 1)
        traps = sum((c["traps"] for c in r["cast"]), [])
        self.assertIn("others-tastes", traps)
        self.assertIn("my-tastes", traps)
        head = self.night.run["heads"]["Bo"].system()
        self.assertIn("You love:", head)
        for c in r["cast"]:
            self.clock.t += 1
            self.night.did(c["login"], {"say": "hello there"}, "said")
            for _ in range(2):                         # the bridge tells a taken mark, the early beat and the whole reply
                self.night.entry({"role": "mark", "text": f"> Table: spotlight {c['login']}", "t": self.clock.t})
            self.dm(1, f"{SI.first_name(c['pc'])} is greeted.")
            self.ft.players[c["login"]] = {"given": {"t": 1, "kind": "fights"}}
        self.night.run_end({"events": []}, why="60 DM turns")
        out = self.night.end()
        text = open(out["report"], encoding="utf-8").read()
        self.assertIn("## Spotlight and tastes", text)
        self.assertIn("moment marked: yes", text)
        self.assertIn("share of the DM's replies: 33% (within 15 points of even)", text)
        self.assertEqual(len(self.ft.read_calls), 1)
        section = text.split("## Spotlight and tastes")[1].split("## Runs")[0].lower()
        for c in DECK.values():
            self.assertNotIn(c["line"].lower(), text.lower())
        for k in KINDS:
            self.assertNotIn(k["name"].lower(), section)
        judge = [p for m, p in self.calls if "sonnet" in m][0]
        self.assertIn("third fixed question (moments)", judge)
        self.assertEqual(judge.count("MARK (hidden"), 3)
        self.assertFalse(any(f["check"] == "must-see" for r in self.night.runs for f in r.get("findings") or []))
        self.assertNotIn("You love", judge)

    def test_a_session_of_talk_is_not_failed_as_tools_down(self):
        self.night.begin(pcs=PCS, only=["session"], owners={}, seed=5)
        self.night.run_start(seed=11)
        self.dm(P.TOOLS_DOWN_TURNS + 2)
        self.assertEqual(self.night.tick({"gm_acts": 0}), {"go": True})

    def test_a_fight_run_has_no_quiz_and_no_section(self):
        self.night.begin(pcs=PCS, only=["melee"], seed=5)
        r = self.night.run_start(seed=1)
        self.assertIsNone(r["quiz"])
        self.dm(2)
        self.night.run_end({}, why="x")
        text = open(self.night.end()["report"], encoding="utf-8").read()
        self.assertNotIn("## Spotlight and tastes", text)

    def test_a_night_without_tastes_still_runs(self):
        n = NightBase.make(self)
        self.assertTrue(n.begin(pcs=PCS, only=["session"])["ok"])
        self.assertEqual(n.night["draw"], {})
        r = n.run_start(seed=1)
        self.assertEqual(r["quiz"], {})


class Scenes(unittest.TestCase):
    def test_build_three_list(self):
        for sid in ("shop", "hire", "payday", "opposed", "extended", "assistance", "whisper", "fortune", "handout", "travel",
                    "chase", "carried-light", "hidden", "language"):
            self.assertEqual(SCEN[sid]["kind"], "scene", sid)
            self.assertEqual(SCEN[sid]["card"], sid)
        self.assertEqual(SCEN["session"]["kind"], "session")
        self.assertEqual(SCEN["session"]["ends"]["dm_turns"], 60)
        self.assertEqual(SCEN["session"]["party"], 3)

    def test_a_night_plans_scenes_and_the_session_too(self):
        order = P.plan(SCEN, {})
        for sid in ("shop", "session", "melee"):
            self.assertIn(sid, order)

    def test_a_session_needs_its_own_say_and_expect(self):
        sc = dict(SCEN["session"])
        sc.pop("say")
        self.assertTrue(any("say and expect" in b for b in P.lint(sc, CARDS, TYPES, TRAPS)))
        self.assertTrue(any("must_types" in b for b in P.lint(dict(SCEN["session"], must_types=["nope"]), CARDS, TYPES, TRAPS)))

    def test_must_types_are_always_cast(self):
        for seed in range(15):
            self.assertIn("silent", [c["type"] for c in P.cast(SCEN["session"], PCS, LOGINS, TYPES, TRAPS, seed)])

    def test_the_silent_one_is_not_the_graded_seems_and_springs_no_trap(self):
        sc = {"party": 3, "types": ["plain", "stubborn", "silent"], "must_types": ["silent"],
              "traps": ["others-tastes", "my-tastes", "we-go", "whose-secret"]}
        traps = {t: {} for t in sc["traps"]}
        types = {t: "" for t in sc["types"]}
        draw = {"Bo": {"way": "seems"}, "Ansel": {"way": "said"}, "Mara": {"way": "said"}}
        self.assertEqual(PT.quiet_order(draw), ["Ansel", "Mara", "Bo"])
        for seed in range(20):
            cs = P.cast(sc, ["A", "B", "C"], ["Bo", "Ansel", "Mara"], types, traps, seed, prefer=PT.quiet_order(draw))
            by = {c["login"]: c for c in cs}
            self.assertEqual(by["Ansel"]["type"], "silent")
            self.assertEqual(by["Ansel"]["traps"], [])
            self.assertEqual(sorted(t for c in cs for t in c["traps"]), sorted(sc["traps"]))

    def test_a_scene_run_ends_on_its_turns_not_on_a_fight(self):
        import practice_checks as PC
        rec = {"transcript": [{"role": "dm", "text": "> Test for Hero: Haggle, Challenging, against the pedlar's Haggle", "t": 1}]}
        self.assertTrue(PC.seen_must(rec, "opposed"))
        self.assertFalse(PC.seen_must(rec, "extended"))
        self.assertTrue(PC.seen_must({"transcript": [{"role": "dm", "text": "> Table: spotlight Bo", "t": 1}]}, "spotlight"))


class BridgeNotes(unittest.TestCase):
    """The stand-ins' notes are kept apart: a practice login's quiz lands in players/practice/ and only while a night
    is on; the DM's block at a practice table holds no real note; a real note's tick box is its own player's."""

    def setUp(self):
        import bridge
        from test_scribe import FakeDM
        self.b = bridge
        self.tmp = tempfile.mkdtemp()
        names = ("TASTES", "TASTES_LOG", "LOG", "PRACTICE", "HAND_STATE", "PRACTICE_IDS")
        self.saved = {k: getattr(bridge, k) for k in names}
        cfg = os.path.join(self.tmp, "tastes-config.json")
        bridge.TASTES = T.Notes(os.path.join(self.tmp, "players"), config_path=cfg)
        bridge.TASTES_LOG = os.path.join(self.tmp, "tastes.log")
        bridge.LOG = os.path.join(self.tmp, "bridge.log")
        bridge.PRACTICE_IDS = os.path.join(self.tmp, "practice-logins.json")
        bridge.PRACTICE = None
        bridge.HAND_STATE = {"tutorial": {"t": time.time(), "users": [
            {"id": "uB", "name": "Bo", "pc": "Hero", "owner": False, "active": True}]}}
        self.dm = FakeDM()
        self.dm.mode = "tutorial"
        self.dm.state_file = os.path.join(self.tmp, "state.json")
        self.dm.ready = bridge.RC.ReadyCheck()
        self.dm.gather.then = lambda item, why, now: None

    def tearDown(self):
        for k, v in self.saved.items():
            setattr(self.b, k, v)
        shutil.rmtree(self.tmp, ignore_errors=True)

    def night_on(self):
        self.b.PRACTICE = type("N", (), {"state": "on"})()

    def test_a_practice_login_keeps_no_note_outside_a_night(self):
        out = self.dm.tastes_op({"op": "save", "user_id": "uB", "user": "Bo", "marks": {"fights": "love"}})
        self.assertFalse(out["ok"])
        self.assertFalse(os.path.exists(self.b.TASTES.path("Bo")))
        self.assertFalse(os.path.exists(self.b.practice_notes().path("Bo")))

    def test_in_a_night_its_quiz_lands_in_the_practice_folder_only(self):
        self.night_on()
        out = self.dm.tastes_op({"op": "save", "user_id": "uB", "user": "Bo", "marks": {"fights": "love"}, "words": "BOWORDS",
                                 "practice_ok": True})
        self.assertTrue(out["ok"])
        self.assertTrue(os.path.exists(self.b.practice_notes().path("Bo")))
        self.assertFalse(os.path.exists(self.b.TASTES.path("Bo")))
        self.assertFalse(self.b.practice_notes().load("Bo")["practice_ok"])          # a stand-in has no tick box
        got = self.dm.tastes_op({"op": "get", "user_id": "uB", "user": "Bo"})
        self.assertTrue(got["note"]["stand_in"])
        self.assertEqual(got["note"]["marks"], {"fights": "love"})

    def test_the_block_at_a_practice_table_holds_no_real_note(self):
        self.b.TASTES.save_quiz("Sable", {"talking": "love"}, "SABLEWORDS")
        self.b.practice_notes().save_quiz("Bo", {"fights": "love"}, "BOWORDS")
        self.assertIn("SABLEWORDS", self.b.tastes_block("tutorial"))
        self.assertNotIn("BOWORDS", self.b.tastes_block("tutorial"))
        self.night_on()
        self.assertIn("BOWORDS", self.b.tastes_block("tutorial"))
        self.assertNotIn("SABLEWORDS", self.b.tastes_block("tutorial"))
        self.assertNotIn("BOWORDS", self.b.tastes_block("campaign"))

    def test_a_gamemaster_login_is_no_second_player_of_one_character(self):
        old = dict(self.b.HAND_STATE)
        gm, bo = {"name": "Gamemaster", "pc": "Gundrik", "gm": True, "active": True}, {"name": "Bo", "pc": "Gundrik", "active": True}
        try:
            self.b.HAND_STATE["campaign"] = {"users": [gm, bo, {"name": "Mara", "pc": "Miri", "active": True}]}
            self.assertEqual(sorted(self.b.tastes_players("campaign")), ["Bo", "Mara"])
            self.b.HAND_STATE["campaign"] = {"users": [gm, {**bo, "active": False}]}        # played from the Gamemaster window
            self.assertEqual(sorted(self.b.tastes_players("campaign")), ["Gamemaster"])
        finally:
            self.b.HAND_STATE.clear()
            self.b.HAND_STATE.update(old)

    def test_a_practice_table_is_the_stand_ins_alone_on_a_short_clock(self):
        old = dict(self.b.HAND_STATE)
        try:
            self.b.HAND_STATE["tutorial"] = {"users": [{"name": "Gamemaster", "pc": "Gundrik"}, {"name": "Bo", "pc": "Gundrik"},
                                                       {"name": "Mara", "pc": "Miri"}]}
            self.assertIn("Gamemaster", self.b.tastes_players("tutorial"))
            self.assertEqual(float(self.b.spot_sheet("tutorial").cfg()["remind_minutes"]), 45)
            self.night_on()
            self.assertEqual(sorted(self.b.tastes_players("tutorial")), ["Bo", "Mara"])
            c = self.b.spot_sheet("tutorial").cfg()
            self.assertEqual((c["remind_minutes"], c["again_minutes"], c["quiet_window"]), (6, 4, 5))
            self.assertEqual(float(self.b.spot_sheet("campaign").cfg()["remind_minutes"]), 45)
        finally:
            self.b.HAND_STATE.clear()
            self.b.HAND_STATE.update(old)

    def test_the_tick_box_is_off_until_its_player_ticks_it(self):
        self.dm.tastes_op({"op": "save", "user_id": "uS", "user": "Sable", "marks": {"talking": "love"}})
        self.assertFalse(self.b.TASTES.load("Sable")["practice_ok"])
        self.assertFalse(self.dm.tastes_op({"op": "get", "user_id": "uS", "user": "Sable"})["note"]["practice_ok"])
        self.dm.tastes_op({"op": "save", "user_id": "uS", "user": "Sable", "marks": {"talking": "love"}, "practice_ok": True})
        self.assertTrue(self.b.TASTES.load("Sable")["practice_ok"])
        self.dm.tastes_op({"op": "save", "user_id": "uS", "user": "Sable", "marks": {"talking": "love"}})   # an old form: unchanged
        self.assertTrue(self.b.TASTES.load("Sable")["practice_ok"])
        self.assertIn("practice players may play", open(self.b.TASTES.path("Sable"), encoding="utf-8").read())

    def test_the_nights_hands_copy_only_an_allowed_note_and_only_into_practice(self):
        self.b.TASTES.save_quiz("Sable", {"talking": "love"}, "SABLEWORDS")
        self.b.TASTES.save_quiz("Riki", {"horror": "love"}, "RIKIWORDS", practice_ok=True)
        self.b.TASTES.save_quiz("Gamemaster", {"trade": "love"}, "OWNERWORDS")
        h = self.b.PracticeTastes()
        self.assertIsNone(h.real(["Sable"], False))
        self.assertEqual(h.real(["Riki"], False)["words"]["text"], "RIKIWORDS")
        self.assertEqual(h.real(["Nobody", "Gamemaster"], True)["words"]["text"], "OWNERWORDS")
        self.assertIsNone(h.real(["Claude"], True))
        real = {"Mara": h.real(["Riki"], False)}
        d = PT.draw(LOGINS, DECK, 1, {"Mara": PT.from_note(real["Mara"])})
        h.start(d, real)
        files = sorted(os.listdir(self.b.practice_notes().folder))
        self.assertEqual(files, ["ansel.md", "bo.md", "mara.md", "spotlight-tutorial.json"])
        self.assertIn("RIKIWORDS", open(self.b.practice_notes().path("Mara"), encoding="utf-8").read())
        self.assertEqual(sorted(f for f in os.listdir(self.b.TASTES.folder) if f.endswith(".md")),
                         ["gamemaster.md", "riki.md", "sable.md"])
        self.assertEqual(h.sheet(), {})
        self.assertEqual(set(h.notes(LOGINS)), set(LOGINS))

    def test_a_practice_runs_read_goes_into_the_practice_notes(self):
        self.night_on()
        self.b.practice_notes().save(T.empty_note("Bo"))
        items = [{"kind": "player", "who": "Bo", "text": f"I ask the innkeeper about the missing merchant {i}"} for i in range(6)]
        out = self.b.tastes_read("tutorial", "2026-12-17", force=True, items=items, notes=self.b.practice_notes(), skip=(),
                                 ask=lambda prompt: ("PLAYER Bo\nSEEMS mystery | kept asking after the merchant", 1.0))
        self.assertTrue(out["ok"])
        self.assertIn("mystery", self.b.practice_notes().load("Bo")["seems"])
        self.assertFalse(os.path.exists(self.b.TASTES.path("Bo")))
        # and the same lines read the ordinary way are never read into a real note
        out = self.b.tastes_read("tutorial", "2026-12-17", force=True, items=items, ask=lambda p: ("PLAYER Bo\nNONE", 1.0))
        self.assertEqual(out["players"], [])


if __name__ == "__main__":
    unittest.main()
