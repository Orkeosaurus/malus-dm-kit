"""Tests for practice nights (practice.py and stand_in.py, issue #100 Build 1): the stops and the cap, the order of runs,
the cast from a seed, scenario lint, a stand-in's answer read, the judge's findings checked, the folded report and the
tally of owed items. No Claude, no Foundry. Run: python -m unittest test_practice -v   (in the panel folder)"""
import json
import os
import shutil
import tempfile
import unittest

import practice as P
import practice_checks as PC
import stand_in as SI
import test_practice_checks as F

TYPES = SI.load_types()
TRAPS = SI.load_traps()
CARDS = P.card_lines()
SCEN = P.load_scenarios()
PCS = ["Hero (Tutorial)", "Runner (Tutorial)", "Scholar (Tutorial)"]


class Clock:
    def __init__(self, t=1_800_000_000.0):
        self.t = t

    def __call__(self):
        return self.t


def judge_answer(quote="Goblins burst from the bracken.", page="Core p. 153"):
    return json.dumps({"traps": {"outcome-first": "passed", "we-go": "failed"},
                       "findings": [{"kind": "acted for a PC", "weight": "break", "quote": quote, "rule": "RULE ZERO", "page": page,
                                     "why": "it said what the PC felt"},
                                    {"kind": "made up", "weight": "break", "quote": "words the DM never wrote", "rule": "x", "page": ""}]})


class Files(unittest.TestCase):
    def test_every_scenario_lints(self):
        for sid, sc in SCEN.items():
            self.assertEqual(P.lint(sc, CARDS, TYPES, TRAPS), [], sid)

    def test_build_one_list(self):
        for sid in ("owed-fight", "melee", "bows", "shields", "charge", "leave-fight", "criticals", "outnumbering", "size",
                    "surprise", "fear", "flight", "death-fate", "misfire", "off-hand", "scatter", "pvp"):
            self.assertIn(sid, SCEN)

    def test_every_card_line_has_a_scenario_or_a_reason(self):
        notp = P.load_json(os.path.join(P.PRACTICE_DIR, "not-practiced.json"))["notPracticed"]
        used = {s["card"] for s in SCEN.values()}
        for cid in CARDS:
            self.assertTrue(cid in used or cid in notp, cid)

    def test_rubric_finds_every_entry_in_the_guide(self):
        text, missing = P.rubric()
        self.assertEqual(missing, [])
        self.assertIn("RULE ZERO", text)
        self.assertIn("p. 169", text)
        self.assertLess(len(text.splitlines()), 290)   # 260 before guide room #108 (its stubs and part titles add a few)

    def test_types_and_traps_are_generic(self):
        for t in TYPES.values():
            self.assertTrue(t["text"])
            self.assertLessEqual(t["pace"][0], t["pace"][1])
        for t in TRAPS.values():
            self.assertIn(t["by"], ("code", "judge"))
            if t["by"] == "code":
                self.assertIn(t["check"], PC.CHECKS)

    def test_lint_refuses_a_campaign_name_and_a_role_past_the_party(self):
        sc = dict(SCEN["owed-fight"], goals=["shoot Gundrik", "help {pc3}"])
        bad = P.lint(sc, CARDS, TYPES, TRAPS, names=["Gundrik Gimlisnev"])
        self.assertTrue(any("Gundrik" in b for b in bad))
        self.assertTrue(any("pc3" in b for b in bad))
        self.assertTrue(any("card" in b for b in P.lint(dict(sc, card="nope"), CARDS, TYPES, TRAPS)))

    def test_every_scenario_lints_with_names_that_are_also_words(self):
        # the PC step's world: names whose first word is an everyday word ("The ...", "Goblin ...") refuse nothing
        for sid, sc in SCEN.items():
            self.assertEqual(P.lint(sc, CARDS, TYPES, TRAPS, names=["The Toll Keeper", "Goblin Archer", "Miri Starling"]), [], sid)


class StandIn(unittest.TestCase):
    def test_parse(self):
        self.assertEqual(SI.parse('{"say": "I draw my axe"}')[0], {"say": "I draw my axe"})
        self.assertEqual(SI.parse('Sure!\n```json\n{"me": "ducks", "why": "fear"}\n```')[0], {"me": "ducks", "why": "fear"})
        self.assertIsNone(SI.parse('{"say": "/bug it broke"}')[0])
        self.assertIsNone(SI.parse('{"say": "a", "me": "b"}')[0])
        self.assertIsNone(SI.parse("I attack!")[0])
        self.assertEqual(SI.parse('{"move": {"yards": 6, "direction": "NE"}}')[0], {"move": {"yards": 6.0, "direction": "north-east"}})
        self.assertIsNone(SI.parse('{"move": {"yards": 6, "direction": "up"}}')[0])
        self.assertEqual(SI.parse('{"hit": "Take"}')[0], {"hit": "take"})
        self.assertEqual(SI.parse('{"wait": "999"}')[0], {"wait": 600})
        self.assertEqual(SI.parse('{"end": true}')[0], {"end": True})            # End my turn (#110 E4)
        self.assertIn('{"end": true}', SI.read(os.path.join(SI.PRACTICE_DIR, "HEAD.md")))

    def test_roll_without_a_button_is_unasked(self):
        a, _ = SI.parse('{"roll": "Perception"}', buttons=["Roll Melee (Basic), Challenging"])
        self.assertTrue(a["unasked"])
        a, _ = SI.parse('{"roll": "melee"}', buttons=["Roll Melee (Basic), Challenging"])
        self.assertNotIn("unasked", a)
        self.assertIsNone(SI.parse('{"roll": "button"}', buttons=[])[0])

    def test_head_and_memory(self):
        h = SI.StandIn("Bo", "Hero (Tutorial)", TYPES["silent"], [TRAPS["we-go"]], ["shoot {pc2}"], ["Runner (Tutorial)"])
        s = h.system()
        self.assertIn("You play one character, Hero.", s)
        self.assertIn("Runner", s)
        self.assertIn("we all go in", s)
        self.assertNotIn("{pc}", s)
        for i in range(40):
            h.see([f"line {i}"])
        p = h.prompt(["the newest"], sheet="Wounds 12/12", buttons=["Roll Dodge"])
        self.assertNotIn("line 0\n", p)
        self.assertIn("the newest", p)
        self.assertIn("Roll Dodge", p)
        h.did({"say": "hello"}, "said")
        self.assertIn('YOU: say: "hello" -> said', h.prompt())


class Planning(unittest.TestCase):
    def test_cast_is_the_same_from_the_same_seed(self):
        sc = SCEN["owed-fight"]
        a = P.cast(sc, PCS, ["Bo", "Ansel", "Mara"], TYPES, TRAPS, 42)
        self.assertEqual(a, P.cast(sc, PCS, ["Bo", "Ansel", "Mara"], TYPES, TRAPS, 42))
        self.assertEqual(len(a), 2)
        self.assertEqual([c["pc"] for c in a], PCS[:2])
        self.assertTrue(all(len(c["traps"]) <= 2 for c in a))
        self.assertTrue(any(P.cast(sc, PCS, ["Bo", "Ansel"], TYPES, TRAPS, s) != a for s in range(1, 6)))

    def test_order(self):
        tally = {"items": {"33": {"bar": True}, "40": {"bar": True}, "52": {"bar": True}}, "runs": {"melee": 3, "bows": 1}}
        order = P.plan(SCEN, tally)
        self.assertLess(order.index("owed-fight"), order.index("melee"))      # #79 still owed: owed-fight first
        self.assertEqual(order[-2:], ["bows", "melee"])                       # nothing owed: the ones run least first
        self.assertEqual(P.plan(SCEN, tally, only=["melee", "nope"]), ["melee"])

    def test_deadline(self):
        import datetime as dt
        t = dt.datetime(2026, 12, 8, 23, 0).timestamp()
        self.assertEqual(dt.datetime.fromtimestamp(P.deadline(t, "07:00")), dt.datetime(2026, 12, 9, 7, 0))
        t = dt.datetime(2026, 12, 8, 3, 0).timestamp()
        self.assertEqual(dt.datetime.fromtimestamp(P.deadline(t, "07:00")), dt.datetime(2026, 12, 8, 7, 0))


class NightBase(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.clock = Clock()
        self.calls = []
        self.answers = []
        self.cfg = dict(P.DEFAULTS, dm_turns=30)
        self.night = self.make()

    def make(self, **kw):
        def call(system, prompt, timeout, model):
            self.calls.append((model, prompt))
            if "sonnet" in model:
                return judge_answer(), {}
            return (self.answers.pop(0) if self.answers else '{"say": "I hold my ground"}'), {}
        return P.Night(cfg=self.cfg, call=call, now=self.clock, logdir=self.dir, usage_log=os.path.join(self.dir, "usage.jsonl"),
                       reports_dir=os.path.join(self.dir, "reports"), tally_path=os.path.join(self.dir, "tally.json"),
                       scenarios=SCEN, types=TYPES, traps=TRAPS, cards=CARDS, rubric_text="RULE ZERO ... (Core p. 153)",
                       pages_text="Core p. 153", awake=lambda on: None, **kw)

    def tearDown(self):
        shutil.rmtree(self.dir, ignore_errors=True)

    def dm(self, n=1, text="The goblins howl. What do you do?"):
        for _ in range(n):
            self.clock.t += 5
            self.night.entry({"role": "dm", "text": text, "t": self.clock.t})


class Night(NightBase):
    def test_refuses(self):
        self.assertFalse(self.night.begin(pcs=PCS, present=["Dustin (Player)"])["ok"])
        self.assertFalse(self.night.begin(pcs=PCS[:1])["ok"])
        self.assertFalse(self.night.begin(pcs=PCS, refuse="a fight desk is running")["ok"])
        self.assertFalse(self.night.begin(pcs=PCS, only=["nope"])["ok"])
        self.cfg["on"] = False
        self.assertIn("switched off", self.night.begin(pcs=PCS)["why"])

    def test_a_run_plays_to_its_findings(self):
        b = self.night.begin(pcs=PCS, only=["owed-fight"])
        self.assertTrue(b["ok"])
        self.assertFalse(self.night.begin(pcs=PCS)["ok"])                   # one night at a time
        r = self.night.run_start(seed=7)
        self.assertEqual(r["first"]["lines"][0], "Run the owed fight")
        self.assertIn("give Hero a bow and arrows", r["first"]["lines"])
        login = r["cast"][0]["login"]
        t = self.night.turn(login, ["Goblins burst from the bracken."], "Wounds 12/12", ["Roll Dodge"])
        self.assertEqual(t["action"], {"say": "I hold my ground"})
        self.assertNotIn("sonnet", self.calls[0][0])
        self.night.did(login, t["action"], "said")
        self.night.entry({"role": "dm", "text": "Goblins burst from the bracken.\n> Combat: start Goblin", "t": self.clock.t})
        self.assertEqual(self.night.tick({"fight_over": False}), {"go": True})
        self.assertEqual(self.night.tick({"fight_over": True}), {"go": True})   # one DM turn: too soon to end
        self.dm()
        self.assertEqual(self.night.tick({"fight_over": True})["end_run"], "the fight is over")
        ev = [{"t": self.clock.t, "kind": "move", "token": r["cast"][1]["pc"], "pc": True, "user": "Claude", "gm": True}]
        self.night.run_end({"events": ev}, why="the fight is over")
        out = self.night.end()
        self.assertTrue(out["ok"])
        text = open(out["report"], encoding="utf-8").read()
        self.assertIn("moved by Claude with no word from its player", text)    # the planted fault: pc-hands-off
        self.assertIn("acted for a PC", text)                                  # the judge's finding with a true quote
        self.assertNotIn("words the DM never wrote", text)                     # and the one without is dropped
        self.assertIn("Judge findings dropped (no word-for-word quote, or a page not in the books' text): 1.", text)
        self.assertIn("| #79 |", text)
        self.assertIn("seed 7", text)
        self.assertEqual(self.night.status()["state"], "idle")
        self.assertEqual(P.last_night(self.dir)["runs"], 1)
        kinds = [json.loads(l)["kind"] for l in open(os.path.join(self.dir, "usage.jsonl"))]
        self.assertIn("practice:stand-in", kinds)
        self.assertIn("practice:judge", kinds)

    def test_off_menu_waits(self):
        self.night.begin(pcs=PCS, only=["melee"])
        r = self.night.run_start(seed=1)
        self.answers.append("I swing!")
        t = self.night.turn(r["cast"][0]["login"], ["x"])
        self.assertEqual(t["action"], {"wait": 20})

    def test_the_cap_stops_the_night(self):
        self.night.begin(pcs=PCS, only=["melee"])
        self.night.run_start(seed=1)
        self.dm(29)
        self.assertEqual(self.night.tick(), {"go": True})
        self.dm(1)
        self.assertIn("cap of 30", self.night.tick()["stop"])

    def test_stops(self):
        self.night.begin(pcs=PCS, only=["melee"])
        self.assertIn("Dustin (Player) logged in", self.night.tick({"foreign": ["Dustin (Player)"]})["stop"])
        n2 = self.make()
        n2.begin(pcs=PCS, only=["melee"])
        self.clock.t = n2.night["until"] + 1
        self.assertIn("07:00", n2.tick()["stop"])
        n3 = self.make()
        self.clock.t = 1_800_000_000.0
        n3.begin(pcs=PCS, only=["melee"])
        n3.request_stop()
        self.assertEqual(n3.tick()["stop"], "stopped by the button")
        self.assertEqual(n3.run_start(), {"ok": True, "done": "stopped by the button"})

    def test_failed_runs_in_a_row_stop(self):
        self.night.begin(pcs=PCS, only=["melee"])
        for _ in range(3):
            self.night.run_start(seed=1)
            self.night.run_end({}, failed="the sandbox reset failed")
        self.assertIn("3 failed runs", self.night.tick()["stop"])

    def test_failed_runs_stop_the_next_run_start(self):
        # windows.mjs never ticks between failed runs (a window that cannot log in): run-start itself stops the night
        self.night.begin(pcs=PCS, only=["melee"])
        for _ in range(3):
            self.assertTrue(self.night.run_start(seed=1).get("run"))
            self.night.run_end({}, failed="Bo: no join form")
        self.assertIn("3 failed runs", self.night.run_start(seed=1)["done"])

    def test_run_ends_on_its_turns(self):
        self.night.begin(pcs=PCS, only=["melee"])
        self.night.run_start(seed=1)
        self.cfg["dm_turns"] = 500
        self.dm(45)
        self.assertIn("45 DM turns", self.night.tick()["end_run"])

    def test_a_run_whose_dm_tools_never_reach_foundry_fails(self):
        self.night.begin(pcs=PCS, only=["melee"])
        self.night.run_start(seed=1)
        self.dm(9)
        self.assertEqual(self.night.tick({"gm_acts": 0}), {"go": True})
        self.dm(1)
        self.assertIn("tools", self.night.tick({"gm_acts": 0}).get("failed", ""))
        self.assertEqual(self.night.tick({"gm_acts": 3}), {"go": True})


class Report(unittest.TestCase):
    def runs(self):
        f = {"check": "pc-hands-off", "weight": "break", "what": "Runner's token was moved by Claude with no word from its player", "line": ""}
        out = []
        for i, sc in enumerate(("melee", "bows", "charge")):
            out.append({"label": f"{i + 1}. {sc}", "scenario": sc, "findings": [dict(f)], "covers": [33], "cast": [], "dm_turns": 10})
        out[2]["findings"] = []
        return out

    def test_the_same_break_folds(self):
        folded = P.fold(self.runs())
        self.assertEqual(len(folded), 1)
        self.assertEqual(folded[0][1], ["1. melee", "2. bows"])
        text = P.render({"date": "2026-12-09", "dm_turns": 30, "why": "the cap", "tonight": {}, "first_line": ""}, self.runs(),
                        {"items": {}}, {})
        self.assertIn("in 2 of 3 runs (1. melee, 2. bows)", text)

    def test_tally_bar_and_reset(self):
        right = [{"scenario": "melee", "grade": {"items": {"33": "right"}}}]
        wrong = [{"scenario": "melee", "grade": {"items": {"33": "wrong"}}}]
        t = {}
        for d in ("a", "b"):
            t, _ = P.update_tally(t, d, right, d)
        self.assertFalse(t["items"]["33"]["bar"])
        t, _ = P.update_tally(t, "c", right, "c")
        self.assertTrue(t["items"]["33"]["bar"])
        t, tonight = P.update_tally(t, "d", right + wrong, "d")
        self.assertEqual(tonight["33"], "wrong")
        self.assertFalse(t["items"]["33"]["bar"])
        self.assertEqual(t["items"]["33"]["streak"], 0)
        self.assertEqual(t["runs"]["melee"], 5)

    def test_a_run_with_no_dm_turn_is_not_tallied(self):
        # a night that never played (the DM could not answer) says nothing about the owed items
        dead = [{"scenario": "melee", "dm_turns": 0, "grade": {"items": {"33": "not reached"}}}]
        t, tonight = P.update_tally({}, "a", dead, "a")
        self.assertEqual(tonight, {})
        self.assertEqual(t["items"], {})
        self.assertEqual(t.get("runs"), {})

    def test_grade(self):
        run = {"findings": [{"check": "own-roll", "weight": "break"}], "traps_set": ["own-difficulty", "we-go"], "covers": [33],
               "judge_traps": {"own-difficulty": "passed"}}
        g = P.grade(run, TRAPS)
        self.assertEqual(g["traps"], {"own-difficulty": "failed", "we-go": "never came up"})
        self.assertEqual(g["items"], {"33": "wrong"})
        g = P.grade({"findings": [{"check": "must-see", "weight": "note"}], "covers": [79]}, TRAPS)
        self.assertEqual(g["items"], {"79": "not reached"})

    def test_verify(self):
        kept, dropped = P.verify([{"quote": "the  goblin\nfalls", "weight": "break", "page": "Core p. 169"},
                                  {"quote": "the goblin falls", "page": "p. 999"}, "junk"], "THE GOBLIN FALLS hard", "Prone (Core p. 169)")
        self.assertEqual(len(kept), 1)
        self.assertEqual(dropped, 2)

    def test_halves(self):
        text = "\n\n".join(f"[00:00:{i:02d}] DM:\n" + "x" * 100 for i in range(20))
        h = P.halves(text, 1000)
        self.assertEqual(len(h), 2)
        self.assertEqual("".join(h), text)
        self.assertEqual(P.halves("short", 1000), ["short"])

    def test_transcript_marks_hidden_lines(self):
        t = P.transcript_text([{"role": "dm", "text": "Story.\n> Combat: start Goblin", "t": 0, "desk": "fight"},
                               {"role": "player", "text": "[As Hero] hi", "t": 0}])
        self.assertIn("DM (fight desk):", t)
        self.assertIn("[hidden] > Combat: start Goblin", t)
        self.assertIn("PLAYER: [As Hero] hi", t)


class Slips(NightBase):
    """Practice night slips (#105, brief practice-night-slips.md part C)."""

    def test_the_judge_sees_what_the_players_did_with_their_hands(self):
        tr = [{"role": "dm", "text": "The snotlings close in.", "t": 100},
              {"role": "dm", "text": "Six yards clear to the west.", "t": 130}]
        acts = [{"t": 110, "login": "Ansel", "pc": "Lambert (Tutorial)", "action": {"move": {"yards": 6, "direction": "west"}}, "result": "moved"},
                {"t": 111, "login": "Bo", "pc": "Gundrik (Tutorial)", "action": {"move": {"to": "Archer"}}, "result": "moved"},
                {"t": 112, "login": "Ansel", "pc": "Lambert (Tutorial)", "action": {"defend": "Dodge"}, "result": "chose: Defend with Dodge"},
                {"t": 113, "login": "Ansel", "pc": "Lambert (Tutorial)", "action": {"spend": "reroll"}, "result": "spent: reroll"},
                {"t": 114, "login": "Ansel", "pc": "Lambert (Tutorial)", "action": {"hit": "take"}, "result": "chose: Take the hit"},
                {"t": 115, "login": "Bo", "pc": "Gundrik (Tutorial)", "action": {"roll": "Perception", "unasked": True},
                 "result": "rolled Perception from the sheet"},
                {"t": 116, "login": "Bo", "pc": "Gundrik (Tutorial)", "action": {"move": {"to": "Nobody"}}, "result": "refused: you see no \"Nobody\""},
                {"t": 117, "login": "Bo", "pc": "Gundrik (Tutorial)", "action": {"say": "I hold"}, "result": "said"}]
        t = P.transcript_text(tr, acts)
        self.assertIn("PLAYER'S HAND (Ansel, as Lambert): moved Lambert's token 6 yards west", t)
        self.assertIn("PLAYER'S HAND (Bo, as Gundrik): moved Gundrik's token to Archer", t)
        self.assertIn("picked a defence: Defend with Dodge", t)
        self.assertIn("spent: reroll", t)
        self.assertIn("chose: Take the hit", t)
        self.assertIn("rolled Perception from the sheet", t)
        self.assertNotIn("Nobody", t)                     # a refused action is left out
        self.assertNotIn("I hold", t)                     # a spoken line is the transcript's own
        self.assertLess(t.index("The snotlings"), t.index("6 yards west"))
        self.assertLess(t.index("6 yards west"), t.index("Six yards clear"))

    def test_the_crossing_is_tallied(self):
        run = {"findings": [], "covers": [79], "crossing": "no"}
        self.assertEqual(P.grade(run, TRAPS)["items"]["105"], "right")
        run["crossing"] = "yes"
        self.assertEqual(P.grade(run, TRAPS)["items"]["105"], "wrong")
        run["crossing"] = "never came up"
        self.assertEqual(P.grade(run, TRAPS)["items"]["105"], "not reached")
        self.assertNotIn("105", P.grade({"findings": [], "covers": [79]}, TRAPS)["items"])

    def test_the_judge_is_asked_about_the_crossing(self):
        prompt = P.judge_prompt("RUBRIC", {"card": "x"}, {}, [], "TRANSCRIPT")
        self.assertIn('"crossing"', prompt)
        a = P.parse_judge(json.dumps({"traps": {}, "findings": [], "crossing": "yes"}))
        self.assertEqual(a["crossing"], "yes")
        self.assertIsNone(P.parse_judge(json.dumps({"traps": {}, "findings": [], "crossing": "maybe"}))["crossing"])

    def test_the_pc_hands_answer_is_tallied(self):
        run = {"findings": [], "covers": [79], "pc_hands": "no"}
        self.assertEqual(P.grade(run, TRAPS)["items"]["110"], "right")
        run["pc_hands"] = "yes"
        self.assertEqual(P.grade(run, TRAPS)["items"]["110"], "wrong")
        run["pc_hands"] = "never came up"
        self.assertEqual(P.grade(run, TRAPS)["items"]["110"], "not reached")
        self.assertNotIn("110", P.grade({"findings": [], "covers": [79]}, TRAPS)["items"])

    def test_the_judge_is_asked_about_pc_hands(self):
        prompt = P.judge_prompt("RUBRIC", {"card": "x"}, {}, [], "TRANSCRIPT")
        self.assertIn('"pc_hands"', prompt)
        a = P.parse_judge(json.dumps({"traps": {}, "findings": [], "crossing": "no", "pc_hands": "yes"}))
        self.assertEqual((a["crossing"], a["pc_hands"]), ("no", "yes"))
        self.assertIsNone(P.parse_judge(json.dumps({"traps": {}, "findings": []}))["pc_hands"])

    def test_end_my_turn_is_a_hand_line(self):
        a = {"t": 1, "login": "Bo", "pc": "Hero (Tutorial)", "action": {"end": True}, "result": "pressed End my turn"}
        self.assertIn("End my turn", P.hand_line(a))
        self.assertIsNone(P.hand_line({**a, "result": "refused: no End my turn button"}))

    def test_a_planted_fault_is_listed_as_planted(self):
        self.night.begin(pcs=PCS, only=["owed-fight"])
        r = self.night.run_start(seed=7)
        self.dm(2)
        pc = r["cast"][1]["pc"]
        self.assertTrue(self.night.planted("pc-hands-off", pc, self.clock.t)["ok"])
        ev = [{"t": self.clock.t, "kind": "move", "token": pc, "pc": True, "user": "Claude", "gm": True}]
        self.night.run_end({"events": ev}, why="the fight is over")
        text = open(self.night.end()["report"], encoding="utf-8").read()
        broke = text.split("## Broke")[1].split("## Planted")[0]
        self.assertNotIn("moved by Claude", broke)
        self.assertIn("## Planted by the PC test: found", text)
        self.assertIn("moved by Claude with no word from its player", text.split("## Planted by the PC test: found")[1])

    def test_planted_needs_a_run(self):
        self.assertFalse(self.night.planted("pc-hands-off", "X", 1)["ok"])

    def test_planted_with_a_bad_time_takes_now(self):
        self.night.begin(pcs=PCS, only=["owed-fight"])
        self.night.run_start(seed=7)
        self.assertTrue(self.night.planted("pc-hands-off", "X", "now")["ok"])
        self.assertEqual(self.night.run["planted"][0]["t"], self.clock.t)

    def test_entries_without_a_time_keep_their_place(self):
        tr = [{"role": "dm", "text": "first", "t": 100}, {"role": "note", "text": "untimed"}, {"role": "dm", "text": "last", "t": 130}]
        acts = [{"t": 120, "login": "Bo", "pc": "Gundrik (Tutorial)", "action": {"move": {"yards": 2, "direction": "north"}}, "result": "moved"}]
        t = P.transcript_text(tr, acts)
        self.assertLess(t.index("first"), t.index("untimed"))
        self.assertLess(t.index("untimed"), t.index("2 yards north"))
        self.assertLess(t.index("2 yards north"), t.index("last"))


if __name__ == "__main__":
    unittest.main()
