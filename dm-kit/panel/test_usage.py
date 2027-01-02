"""The DM's real token counts (2026-11-20, brief project-files/briefs/dm-fresh-conversations.md, section 1).
Run in the panel folder:  python -m unittest test_usage -v
Sample stream lines in Claude Code's stream-json shape; nothing is started.
"""
import json
import os
import tempfile
import time
import unittest

import usage as U
import usage_report as UR


def assistant(mid, content, input_tokens=3, read=80_000, write=1_000, out=40, parent=None, ttl=None):
    u = {"input_tokens": input_tokens, "cache_read_input_tokens": read, "cache_creation_input_tokens": write,
         "output_tokens": out, "service_tier": "standard"}
    if ttl:
        u["cache_creation"] = {"ephemeral_1h_input_tokens": ttl[0], "ephemeral_5m_input_tokens": ttl[1]}
    return {"type": "assistant", "parent_tool_use_id": parent, "session_id": "s1",
            "message": {"id": mid, "model": "claude-sonnet-5-5", "content": content, "usage": u}}


TEXT = lambda t: {"type": "text", "text": t}
MACRO = lambda tid, macro, action=None: {"type": "tool_use", "id": tid, "name": "mcp__foundry-mcp__execute-macro",
                                         "input": {"macroId": macro, **({"args": {"action": action}} if action else {})}}
READ = lambda tid: {"type": "tool_use", "id": tid, "name": "Read", "input": {"file_path": "campaign-log.md"}}


class Meter(unittest.TestCase):
    def test_one_turn_three_requests(self):
        m = U.TurnMeter()
        # request 1: text then a tool call, as two events carrying the same usage
        m.feed(assistant("msg_1", [TEXT("The door opens.")], out=5))
        m.feed(assistant("msg_1", [MACRO("t1", "DM Helper", "status")], out=60))
        m.feed({"type": "user", "message": {"content": [{"type": "tool_result", "tool_use_id": "t1"}]}})
        m.feed(assistant("msg_2", [READ("t2")], read=81_100, write=300, out=20))
        m.feed(assistant("x", [TEXT("sub-agent")], parent="toolu_9"))          # not the DM's own request
        m.feed(assistant("msg_3", [TEXT("What do you do?")], read=81_400, write=200, out=90, ttl=(200, 0)))
        rec = m.finish({"type": "result", "usage": {"input_tokens": 9, "cache_read_input_tokens": 242_500,
                        "cache_creation_input_tokens": 1500, "output_tokens": 175}, "total_cost_usd": 0.05, "num_turns": 3})
        self.assertEqual(rec["requests"], 3)
        self.assertEqual(rec["ids"], ["msg_1", "msg_2", "msg_3"])
        self.assertEqual((rec["input"], rec["cache_read"], rec["cache_write"]), (9, 242_500, 1500))
        self.assertEqual(rec["output"], 175)                    # the result's total wins: streamed counts can lag
        self.assertEqual(rec["output_requests"], 170)
        self.assertEqual(rec["ctx"], 3 + 81_400 + 200 + 90)     # what the next request re-reads
        self.assertEqual(rec["source"], "requests")
        self.assertEqual(rec["tools"], {"mcp__foundry-mcp__execute-macro": 1, "Read": 1})
        self.assertEqual(rec["macros"], {"DM Helper/status": 1})
        self.assertEqual(rec["total_cost_usd"], 0.05)
        self.assertEqual(rec["model"], "claude-sonnet-5-5")
        self.assertEqual((rec["cache_write_1h"], rec["cache_write_5m"]), (200, 0))

    def test_same_tool_block_counted_once(self):
        m = U.TurnMeter()
        m.feed(assistant("msg_1", [MACRO("t1", "Scene Maker", "cast")]))
        m.feed(assistant("msg_1", [MACRO("t1", "Scene Maker", "cast")]))
        m.feed(assistant("msg_2", [MACRO("t2", "YouTube Music", "score"), MACRO("t3", "DM Tools")]))
        rec = m.finish()
        self.assertEqual(rec["tools"], {"mcp__foundry-mcp__execute-macro": 3})
        self.assertEqual(rec["macros"], {"Scene Maker/cast": 1, "YouTube Music/score": 1, "DM Tools": 1})

    def test_only_the_result(self):
        rec = U.TurnMeter().finish({"type": "result", "usage": {"input_tokens": 5, "cache_read_input_tokens": 100,
                                    "cache_creation_input_tokens": 7, "output_tokens": 9}})
        self.assertEqual((rec["source"], rec["ctx"], rec["cache_read"], rec["output"]), ("result", None, 100, 9))

    def test_a_lost_resume_logs_nothing_much(self):
        ev = {"type": "result", "subtype": "error_during_execution", "is_error": True, "num_turns": 0,
              "usage": {"input_tokens": 0, "output_tokens": 0}, "errors": ["No conversation found with session ID: x"]}
        rec = U.TurnMeter().finish(ev)
        self.assertEqual((rec["requests"], rec["error"], rec["ctx"]), (0, True, None))

    def test_context_of(self):
        self.assertEqual(U.context_of({"input_tokens": 1, "cache_read_input_tokens": 2, "cache_creation_input_tokens": 3,
                                       "output_tokens": 4, "service_tier": "x"}), 10)
        self.assertEqual(U.context_of(None), 0)

    def test_log_line(self):
        with tempfile.TemporaryDirectory() as t:
            p = os.path.join(t, "logs", "usage.jsonl")
            U.log_line(p, {"mode": "campaign", "kind": "player", "requests": 2})
            U.log_line(p, {"mode": "campaign", "kind": "hand:quiet", "model": "claude-haiku-5-5"})
            with open(p, encoding="utf-8") as f:
                lines = [json.loads(l) for l in f]
            self.assertEqual([l["kind"] for l in lines], ["player", "hand:quiet"])
            self.assertIn("t", lines[0])


class Report(unittest.TestCase):
    def lines(self):
        t0 = time.mktime((2026, 11, 20, 23, 30, 0, 0, 0, -1))    # a night that runs past midnight
        mk = lambda dt, **kw: {"t": t0 + dt, "mode": "campaign", "model": "claude-sonnet-5-5", **kw}
        return [
            mk(0, kind="player", requests=2, input=6, cache_read=160_000, cache_write=80_000, output=300, ctx=81_000, source="requests",
               tools={"Read": 2}),
            mk(60, kind="player", requests=3, input=9, cache_read=500_000, cache_write=3_000, output=400, ctx=171_000, source="requests",
               tools={"mcp__foundry-mcp__execute-macro": 1}, macros={"DM Helper/status": 1}),
            mk(3600, kind="handover", requests=4, input=12, cache_read=690_000, cache_write=2_000, output=2_000, ctx=172_000),
            mk(3660, kind="startup", requests=3, input=9, cache_read=160_000, cache_write=82_000, output=50, ctx=82_000),
            mk(3661, kind="refresh", ok=True, why="refresh", reason="quiet", before=172_000, after=82_000, seconds=61.0),
            mk(3700, kind="squeeze", pre_tokens=300_000),
            mk(3800, kind="hand:quiet", model="claude-haiku-5-5", requests=0, input=2, cache_write=1_680, cache_write_1h=1_680,
               cache_write_5m=0, output=7, source="result", ctx=None, seconds=3.2, answer="QUIET"),
            mk(3900, kind="hand:quiet", model="claude-haiku-5-5", requests=0, input=2, cache_read=1_680, output=7,
               source="result", seconds=2.8, answer="NUDGE"),
            mk(3950, kind="hand:reply", model="claude-haiku-5-5", requests=0, source="result", seconds=20.0, failed="timeout"),
            mk(3960, kind="player", model="claude-mystery-1", requests=1, input=5, output=5),
            {"t": t0 + 30 * 3600, "mode": "campaign", "kind": "player", "requests": 1, "ctx": 1},   # 05:30 two days on: the next night
        ]

    def test_night_of(self):
        date, chosen = UR.night_lines(self.lines(), UR.night_of(self.lines()[0]["t"]))
        self.assertEqual(str(date), "2026-11-20")
        self.assertEqual(len(chosen), 10)                         # 00:30 next day is still the same night
        self.assertEqual(str(UR.night_lines(self.lines())[0]), "2026-11-21")   # before 06:00 counts as the night before

    def test_summary(self):
        s = UR.summarize(UR.night_lines(self.lines(), UR.night_of(self.lines()[0]["t"]))[1])["campaign"]
        self.assertEqual((s["turns"], s["requests"]), (5, 13), "the table hand's calls are not DM turns")
        self.assertEqual(s["kinds"]["player"], [3, 6])
        self.assertEqual(len(s["refreshes"]), 1)
        self.assertEqual(len(s["squeezes"]), 1)
        self.assertEqual(max(c for _, c, _ in s["sizes"]), 172_000)
        self.assertEqual(s["unpriced"], {"claude-mystery-1": 1})
        h = s["hand"]
        self.assertEqual((h["calls"], h["jobs"], h["failed"], h["quiet_saved"], h["unpriced"]),
                         (3, {"quiet": 2, "reply": 1}, 1, 1, 0))
        self.assertAlmostEqual(h["dollars"], (4 * 0.10 + 14 * 0.50 + 1_680 * 0.20 + 1_680 * 0.01) / 1e6)
        self.assertEqual(s["tools"], {"Read": 2, "mcp__foundry-mcp__execute-macro": 1})
        total, parts = UR.cost({"model": "claude-sonnet-5-5", "input": 1_000_000, "output": 1_000_000,
                                "cache_read": 1_000_000, "cache_write": 1_000_000})
        self.assertAlmostEqual(total, 2 + 10 + 0.10 + 4)
        out = UR.render(UR.summarize(UR.night_lines(self.lines(), UR.night_of(self.lines()[0]["t"]))[1]), "Night")
        for want in ("campaign: 5 turns, 13 requests", "refreshes: 1 done, 0 failed", "172K -> 82K", "squeezed by Claude Code: 1",
                     "DM Helper/status 1", "no price in PRICES", "Night total, API-equivalent: $",
                     "table hand: 3 call(s) (quiet 2, reply 1), 1 failed, average 8.7 s",
                     "quiet table: 1 of 2 nudge(s) answered QUIET"):
            self.assertIn(want, out)
        self.assertNotIn("lines per DM turn", out)              # lines from before gather.py say nothing

    def test_look_ups(self):
        """The guide's look-ups (#89): each part's counts and conversations, the start of each conversation, and the
        move-back rule's mark on a part had in more than half of four or more conversations."""
        t0 = time.mktime((2026, 12, 4, 20, 0, 0, 0, 0, -1))
        mk = lambda dt, sess, ctx, **kw: {"t": t0 + dt, "mode": "tutorial", "kind": "player", "requests": 1,
                                          "session": sess, "ctx": ctx, **kw}
        recs = [mk(0, "a", 90_000, parts_brought=["guide/session/start.md"], parts_read=[]),
                mk(60, "a", 95_000, parts_brought=["guide/lights/low.md"], parts_read=["guide/hirelings/hiring.md"]),
                mk(120, "b", 88_000, parts_brought=["guide/session/start.md"]),
                mk(180, "c", 87_000, parts_brought=["guide/session/start.md"]),
                mk(240, "d", 86_000, parts_read=["guide/hirelings/hiring.md"])]
        s = UR.summarize(recs)["tutorial"]
        self.assertEqual(s["convs"]["a"], (t0, 90_000))
        self.assertEqual(s["lookups"]["guide/session/start.md"]["parts_brought"], 3)
        self.assertEqual(s["lookups"]["guide/hirelings/hiring.md"]["parts_read"], 2)
        out = UR.render(UR.summarize(recs), "Night")
        self.assertIn("conversation starts: 4: 20:00 90K", out)
        self.assertIn("guide/session/start.md: 3 / 0 / 3 of 4 MORE THAN HALF", out)
        self.assertIn("guide/hirelings/hiring.md: 0 / 2 / 2 of 4\n", out + "\n")
        self.assertIn("guide/lights/low.md: 1 / 0 / 1 of 4", out)

    def test_world_cards_and_scene_summaries(self):
        """World cards #114: the cards code brought and the scene summaries filed; older lines say nothing."""
        t0 = time.mktime((2026, 12, 19, 20, 0, 0, 0, 0, -1))
        mk = lambda dt, **kw: {"t": t0 + dt, "mode": "tutorial", "kind": "player", "requests": 1, "session": "a", **kw}
        out = UR.render(UR.summarize([mk(0, world_cards=2, scene_notes=0), mk(60, world_cards=0, scene_notes=1),
                                      mk(120, world_cards=1, scene_notes=0)]), "Night")
        self.assertIn("world cards: 3 brought on 2 prompt(s); scene summaries filed: 1\n", out + "\n")
        self.assertNotIn("world cards:", UR.render(UR.summarize([mk(0)]), "Night"))
        out = UR.render(UR.summarize([mk(0, world_cards=0, scene_notes=0, meaning=1),
                                      mk(60, world_cards=1, scene_notes=0, meaning=2)]), "Night")   # Build 3
        self.assertIn("world cards: 1 brought on 1 prompt(s); scene summaries filed: 0; cards pointed to by meaning: 3", out)

    def test_read_paths_stay_on_the_meter(self):
        m = U.TurnMeter()
        m.feed(assistant("msg_1", [READ("t1"), {"type": "tool_use", "id": "t2", "name": "Read",
                                                 "input": {"file_path": "guide/lights/low.md"}}]))
        rec = m.finish()
        self.assertEqual(m.reads, ["campaign-log.md", "guide/lights/low.md"])
        self.assertNotIn("reads", rec)

    def test_lines_per_dm_turn(self):
        t0 = time.mktime((2026, 11, 25, 20, 0, 0, 0, 0, -1))
        mk = lambda dt, **kw: {"t": t0 + dt, "mode": "tutorial", "kind": "player", "requests": 1, **kw}
        recs = [mk(0, lines=1, held_ms=0), mk(60, lines=3, held_ms=4200), mk(120, lines=2, held_ms=800),
                mk(180, kind="alert", lines=0), mk(240, kind="roll", lines=1, held_ms=0), mk(300, kind="player")]
        g = UR.summarize(recs)["tutorial"]["gather"]
        self.assertEqual((g["lines"], g["turns"], g["together"], g["waits"]), (7, 4, 2, [4.2, 0.8]))
        out = UR.render(UR.summarize(recs), "Night")
        self.assertIn("lines per DM turn: 7 line(s) and roll(s) in 4 turn(s), 3 turn(s) saved (2 answered several "
                      "together)", out)
        self.assertIn("held: 2 turn(s), longest wait 4.2 s, median 2.5 s", out)

    def test_fight_desk(self):
        """The fight desk's turns and closes (issue #33) are their own section, never DM turns."""
        t0 = time.mktime((2026, 11, 20, 21, 0, 0, 0, 0, -1))
        mk = lambda dt, **kw: {"t": t0 + dt, "mode": "tutorial", **kw}
        haiku = {"model": "claude-haiku-5-5", "requests": 2, "input": 10, "cache_read": 20_000, "cache_write": 8_000,
                 "output": 500}
        lines = [
            mk(0, kind="player", model="claude-sonnet-5-5", requests=1, input=5, cache_read=50_000, output=200, ctx=60_000),
            mk(10, kind="fight:player", desk="fight-210010", ctx=8_000, base=8_000, **haiku),
            mk(20, kind="fight:roll", desk="fight-210010", ctx=12_000, base=8_000, **haiku),
            mk(30, kind="fight:report", desk="fight-210010", ctx=14_000, base=8_000, **haiku),
            mk(31, kind="fight", desk="fight-210010", how="ended", turns=3, start_ctx=8_000, ctx=14_000, report=True,
               seconds=31.0),
            mk(40, kind="fight:player", desk="fight-210040", ctx=9_000, base=9_000, **haiku),
            mk(41, kind="fight", desk="fight-210040", how="handback", why="a parley", turns=1, start_ctx=9_000, ctx=9_000,
               report=True, seconds=1.0),
            mk(50, kind="fight", desk="fight-210050", how="failed", why="it took too long", turns=0, start_ctx=None, ctx=0,
               report=False, seconds=360.0),
        ]
        s = UR.summarize(lines)["tutorial"]
        self.assertEqual((s["turns"], s["kinds"]), (1, {"player": [1, 1]}), "the desk's turns are not DM turns")
        f = s["fight"]
        self.assertEqual((f["turns"], f["kinds"], f["fights"]), (4, {"player": 2, "roll": 1, "report": 1},
                                                                 {"ended": 1, "handback": 1, "failed": 1}))
        self.assertEqual((f["starts"], f["peak"]), ([8_000, 9_000], 14_000))
        one = (10 * 0.10 + 20_000 * 0.01 + 8_000 * 0.20 + 500 * 0.50) / 1e6
        self.assertAlmostEqual(f["dollars"], 4 * one)
        out = UR.render(UR.summarize(lines), "Night")
        for want in ("sandbox: 1 turns", "fight desk: 3 fight(s) (ended 1, handed back 1, failed 1), 4 turn(s) "
                     "(player 2, roll 1, report 1)", "start 8K, 9K; peak 14K", "it took too long"):
            self.assertIn(want, out)
        self.assertAlmostEqual(float(out.rsplit("$", 1)[1]), round(4 * one + (5 * 2.00 + 50_000 * 0.10 + 200 * 10.00) / 1e6, 2))

    def test_practice(self):
        """Practice nights' stand-ins and judge (issue #100) are their own line, never DM turns."""
        t0 = time.mktime((2026, 12, 9, 1, 0, 0, 0, 0, -1))
        lines = [{"t": t0, "mode": "tutorial", "kind": "player", "model": "claude-sonnet-5-5", "requests": 1, "input": 5, "output": 10},
                 {"t": t0 + 1, "mode": "tutorial", "kind": "practice:stand-in", "model": "claude-haiku-5-5", "input": 1000, "output": 50},
                 {"t": t0 + 2, "mode": "tutorial", "kind": "practice:stand-in", "model": "claude-haiku-5-5", "failed": "slow"},
                 {"t": t0 + 3, "mode": "tutorial", "kind": "practice:judge", "model": "claude-sonnet-5-5", "input": 40000, "output": 900}]
        s = UR.summarize(lines)["tutorial"]
        self.assertEqual(s["turns"], 1)
        self.assertEqual(s["practice"]["calls"], {"stand-in": 2, "judge": 1})
        out = UR.render(UR.summarize(lines), "Night")
        self.assertIn("practice: judge 1, stand-in 2, 1 failed", out)

    def test_roll_desk(self):
        """The roll desk's tellings (issue #54) are their own lines, never DM turns."""
        t0 = time.mktime((2026, 11, 25, 21, 0, 0, 0, 0, -1))
        mk = lambda dt, **kw: {"t": t0 + dt, "mode": "tutorial", **kw}
        haiku = {"model": "claude-haiku-5-5", "requests": 1, "input": 10, "cache_read": 5_000, "cache_write": 0, "output": 120,
                 "ctx": 5_200}
        lines = [mk(0, kind="roll:tell", rolls=1, since_roll=3.2, **haiku),
                 mk(10, kind="roll:tell", rolls=2, since_roll=5.0, **haiku),
                 mk(20, kind="roll:back", rolls=1, since_roll=12.4, failed="slower than 12 s", **haiku),
                 mk(21, kind="roll", model="claude-sonnet-5-5", requests=1, input=5, cache_read=50_000, output=200)]
        s = UR.summarize(lines)["tutorial"]
        self.assertEqual((s["turns"], s["kinds"]), (1, {"roll": [1, 1]}), "a telling is not a DM turn")
        r = s["rolls"]
        self.assertEqual((r["tell"], r["back"], r["rolls"], r["since"]), (2, 1, 4, [3.2, 5.0]))
        out = UR.render(UR.summarize(lines), "Night")
        for want in ("roll desk: 2 told (4 result(s) in all), 1 back to the DM; roll to telling median 4.1 s, longest "
                     "5.0 s", "back: 21:00 slower than 12 s"):
            self.assertIn(want, out)

    def test_changes_by_code(self):
        """The Do lines (issue #56): do.log's lines, the fix turns and the state blocks, and requests per player turn."""
        t0 = time.mktime((2026, 11, 25, 20, 0, 0, 0, 0, -1))
        mk = lambda dt, **kw: {"t": t0 + dt, "mode": "campaign", "model": "claude-sonnet-5-5", **kw}
        usage = [mk(0, kind="player", requests=2, input=5, output=100), mk(60, kind="roll", requests=1, input=5, output=50),
                 mk(90, kind="alert", requests=4, input=5, output=50),
                 mk(120, kind="fix", requests=3, input=1_000_000, output=0)]
        do = [mk(1, line="> Do: condition Bandit 2, Prone", form="condition", result="ok", by="dm"),
              mk(2, line="> Do: door cellar hatch, open", form="door", result="failed: no door \"cellar hatch\"", by="dm"),
              mk(3, line="> Do: pass 2 hours", form=None, result="refused: time moves with pass", by="desk"),
              mk(4, line="> Do: xp Miri, 25, a good night", form="xp", result="ok: Miri XP 120 -> 145", by="dm"),
              mk(121, fix_turn="ok"),
              mk(5, state="new conversation", ok=True, chars=900), mk(6, state="scene change", ok=False, miss="no answer"),
              mk(7, line="> Do: hide Bandit 3", form="hide", result="ok", by="dm", turn="test"),
              mk(8, state="asked by POST /do", ok=True)]
        ds = UR.do_summary(do)["campaign"]
        self.assertEqual((ds["run"], ds["ok"], ds["failed"], ds["refused"]), (4, 2, 1, 1))
        self.assertEqual(ds["kinds"], {"no door ...": 1, "refused: time moves with pass": 1})
        self.assertEqual(ds["forms"], {"condition": 1, "door": 1, "unread": 1, "xp": 1})
        self.assertEqual((ds["fix"], ds["state"], ds["state_missed"], ds["by"]), ({"ok": 1}, 1, 1, {"dm": 3, "desk": 1}))
        s = UR.summarize(usage)
        self.assertEqual(s["campaign"]["turns"], 4, "a fix turn is a DM turn")
        out = UR.render(s, "Night", UR.do_summary(do))
        for want in ("requests per player turn: 1.50 (3 in 2)",
                     "changes by code: 4 Do line(s), 2 ok, 1 failed, 1 refused (", ", 1 from the fight desk",
                     "fix turns: 1 (3 req, $2.00): ok 1", "table state handed over: 1 time(s), 1 not in time"):
            self.assertIn(want, out)
        self.assertNotIn("changes by code", UR.render(UR.summarize(usage[:2]), "Night", {}))   # a night with none says nothing
        only = UR.render({}, "Night", UR.do_summary(do[:1]))          # do.log alone still reports
        self.assertIn("changes by code: 1 Do line(s), 1 ok", only)

    def test_failed_lines_by_kind_and_what_is_no_failure(self):
        """Review 2027-01-02: the failed Do lines by kind, most first; a walk that ended at its Run (however the token got
        there) and a change held on Dustin's card are no failures."""
        t0 = time.mktime((2026, 12, 8, 20, 0, 0, 0, 0, -1))
        mk = lambda n, result: {"t": t0 + n, "mode": "tutorial", "line": "> Move: x", "form": "move", "result": result, "by": "dm"}
        do = [mk(1, 'failed: [Move] Snotling 1: no spot, room or way in called "Lambert" here. Not moved.'),
              mk(2, 'failed: [Move] Goblin 2: no spot, room or way in called "the moon" here. Not moved.'),
              mk(3, "failed: [Move] Test Bandit stays where it is: it is walled off from there."),
              mk(4, "failed: [Move] Snotling 2 walked (finished by a plain move) 16 yards toward outside and stopped 2 yards "
                    "short, outside: its Run is 16 yd (Core p. 165)."),
              mk(5, "held: on Dustin's card (nothing is on the sheet until he approves)"),
              mk(6, "refused: [Move] Gundrik pilots Gundrik's Gyrocopter: only their player flies it (Rule Zero)"),
              mk(7, "ok: moved")]
        ds = UR.do_summary(do)["tutorial"]
        self.assertEqual((ds["run"], ds["ok"], ds["failed"], ds["refused"], ds["held"]), (7, 2, 3, 1, 1))
        out = UR.render({}, "Night", UR.do_summary(do))
        self.assertIn("changes by code: 7 Do line(s), 2 ok, 3 failed, 1 refused", out)
        self.assertIn("held on Dustin's card: 1 (no failure)", out)
        self.assertIn("failed and refused by kind: 2 x a Move to a place the map does not name; "
                      "1 x a Move to a spot that is walled off; 1 x refused: Rule Zero", out)

    def test_the_wait_at_the_table(self):
        """Review 2027-01-02: each turn is timed from the player's line to the first words shown (usage.wait_record, a line
        of waits.jsonl), and the night's waits are in the report."""
        rec = U.wait_record("player", "campaign", began=100.0, end=130.0, shown=112.5, line_at=96.0, lines=2, outcome="spoke")
        self.assertEqual(rec, {"mode": "campaign", "turn": "player", "lines": 2, "turn_ms": 30000, "first_ms": 12500,
                               "queued_ms": 4000, "wait_ms": 16500, "outcome": "spoke"})
        quiet = U.wait_record("roll", "campaign", began=100.0, end=105.0, shown=0.0, line_at=99.0, lines=1, outcome="quiet")
        self.assertEqual((quiet["queued_ms"], "first_ms" in quiet, "wait_ms" in quiet), (1000, False, False))
        alert = U.wait_record("alert", "campaign", began=100.0, end=104.0, shown=103.0, line_at=None, lines=0)
        self.assertEqual(alert, {"mode": "campaign", "turn": "alert", "lines": 0, "turn_ms": 4000, "first_ms": 3000})
        self.assertIsNone(U.wait_record("player", "campaign", began=0.0, end=5.0))
        stale = U.wait_record("player", "campaign", began=100.0, end=110.0, shown=90.0, line_at=500.0, lines=1)   # not this turn's
        self.assertEqual(stale, {"mode": "campaign", "turn": "player", "lines": 1, "turn_ms": 10000})
        t0 = time.mktime((2027, 1, 2, 20, 0, 0, 0, 0, -1))
        waits = [{"t": t0 + i, "mode": "campaign", "turn": k, "lines": 1, "turn_ms": 40000, "first_ms": f, "queued_ms": q,
                  "wait_ms": f + q} for i, (k, f, q) in enumerate([("player", 8000, 0), ("player", 12000, 2000),
                                                                  ("roll", 5000, 1000), ("player", 20000, 30000)])]
        waits += [quiet | {"t": t0 + 9}, alert | {"t": t0 + 10}]
        ws = UR.wait_summary(waits)["campaign"]
        self.assertEqual((ws["turns"], len(ws["waits"]), ws["silent"]), (5, 4, 1))
        out = UR.render(UR.summarize([{"t": t0, "mode": "campaign", "kind": "player", "requests": 1, "model": "claude-sonnet-5-5"}]),
                        "Night", {}, UR.wait_summary(waits))
        self.assertIn("the wait at the table: from a player's line to the DM's first words, median 11.0 s, "
                      "9 in 10 within 50.0 s, longest 50.0 s (4 turn(s); 1 more showed nothing)", out)
        self.assertIn("of that: waiting for its turn, median 1.5 s, the turn's start to its first words, median 10.0 s. "
                      "By kind, median: player 14.0 s (3); roll 6.0 s (1)", out)

    def test_the_inbox_remembers_when_a_line_arrived(self):
        box = U.Inbox()
        a, b = ("player", "hello"), ("roll", "12")
        before = time.time()
        box.put(a)
        box.put(b)
        got = box.get()
        self.assertIs(got, a)
        self.assertTrue(before <= box.arrived(got) <= time.time())
        self.assertIsNone(box.arrived(got), "once")
        self.assertIsNone(box.arrived(("alert", "never put")))
        with box.mutex:                     # gather's riders leave by the queue itself
            box.queue.clear()
        self.assertEqual(box.qsize(), 0)

    def test_the_minds_by_name(self):
        """The MAGI (spec #112): each line's mind comes from its model (MINDS, one table), the dollars still from the
        model; the practice stand-ins and judge are outside the MAGI; Melchior's work costs no Claude usage."""
        self.assertEqual(UR.mind_of("claude-sonnet-5-5"), "Casper 3 (Sonnet)")
        self.assertEqual(UR.mind_of("claude-haiku-5-5"), "Balthasar 2 (Haiku)")
        self.assertIsNone(UR.mind_of(None))
        self.assertIsNone(UR.mind_of("claude-mystery-1"))
        night = UR.night_lines(self.lines(), UR.night_of(self.lines()[0]["t"]))[1]
        s = UR.summarize(night)["campaign"]
        m = s["minds"]
        self.assertEqual((m["Casper 3 (Sonnet)"]["calls"], m["Balthasar 2 (Haiku)"]["calls"]), (4, 3))
        self.assertAlmostEqual(m["Casper 3 (Sonnet)"]["dollars"], s["dollars"])
        self.assertAlmostEqual(m["Balthasar 2 (Haiku)"]["dollars"], s["hand"]["dollars"])
        self.assertEqual((m["claude-mystery-1"]["calls"], m["claude-mystery-1"]["unpriced"]), (1, 1))
        out = UR.render(UR.summarize(night), "Night")
        c, b = m["Casper 3 (Sonnet)"]["dollars"], m["Balthasar 2 (Haiku)"]["dollars"]
        for want in (f"campaign: 5 turns, 13 requests, 23:30 to 00:36\n  MAGI: Casper 3 (Sonnet) 4 call(s), ${c:.2f}; "
                     f"Balthasar 2 (Haiku) 3 call(s), ${b:.2f}; claude-mystery-1 1 call(s), unpriced\n",
                     f"By mind, API-equivalent: Casper 3 (Sonnet) ${c:.2f}; Balthasar 2 (Haiku) ${b:.2f}; "
                     f"claude-mystery-1 unpriced\n",
                     "Melchior 1 (local model): runs on the PC, so its work costs no Claude usage.\n"
                     "Night total, API-equivalent: $"):
            self.assertIn(want, out)

    def test_desks_are_balthasar_and_practice_is_outside(self):
        t0 = time.mktime((2026, 12, 9, 1, 0, 0, 0, 0, -1))
        mk = lambda dt, **kw: {"t": t0 + dt, "mode": "tutorial", **kw}
        haiku = {"model": "claude-haiku-5-5", "requests": 1, "input": 1_000_000, "output": 0}
        lines = [mk(0, kind="player", model="claude-sonnet-5-5", requests=1, input=1_000_000, output=0),
                 mk(1, kind="fight:player", desk="f", ctx=8_000, **haiku),
                 mk(2, kind="fight", desk="f", how="ended", start_ctx=8_000),      # a fight's close: no call
                 mk(3, kind="roll:tell", rolls=1, since_roll=2.0, **haiku),
                 mk(4, kind="roll:nudge", did="quiet", **haiku),
                 mk(4.5, kind="roll:back", rolls=1, failed="the desk's hourly cap"),   # no call made: no model
                 mk(4.6, kind="player", requests=1, input=1_000_000, output=0),       # a DM turn from before models
                 mk(5, kind="gate", **haiku),
                 mk(5.5, kind="rulezero", **haiku),
                 mk(6, kind="blow", told=True, line=True),                         # code: no mind
                 mk(7, kind="practice:stand-in", model="claude-haiku-5-5", input=1_000_000, output=0),
                 mk(8, kind="practice:judge", model="claude-sonnet-5-5", input=1_000_000, output=0)]
        m = UR.summarize(lines)["tutorial"]["minds"]
        self.assertEqual({k: v["calls"] for k, v in m.items()}, {"Casper 3 (Sonnet)": 2, "Balthasar 2 (Haiku)": 5})
        self.assertAlmostEqual(m["Balthasar 2 (Haiku)"]["dollars"], 5 * 0.10)
        self.assertAlmostEqual(m["Casper 3 (Sonnet)"]["dollars"], 4.00)
        out = UR.render(UR.summarize(lines), "Night")
        self.assertIn("By mind, API-equivalent: Casper 3 (Sonnet) $4.00; Balthasar 2 (Haiku) $0.50\n", out)
        self.assertIn("Rule Zero check", out)
        self.assertIn("Outside the MAGI: practice $2.10\n", out)
        self.assertIn("Night total, API-equivalent: $6.60", out)

    def test_a_magi_votes_calls_are_their_seats(self):
        """The MAGI vote (#113): a line for each seat, the seat's own mind whichever model holds it, and no DM turn."""
        t0 = time.mktime((2026, 12, 24, 23, 0, 0, 0, 0, -1))
        mk = lambda dt, kind, model, **kw: {"t": t0 + dt, "mode": "tutorial", "kind": kind, "model": model, **kw}
        lines = [mk(0, "player", "claude-sonnet-5-5", requests=1, input=1_000_000, output=0),
                 mk(1, "magi:melchior", "claude-opus-5-6", seconds=6.0, input=100_000, output=10_000),
                 mk(2, "magi:balthasar", "claude-haiku-5-5", seconds=2.0, input=1_000_000, output=0),
                 mk(3, "magi:melchior", "claude-opus-5-6", seconds=15.0, failed="late", input=0, output=0),
                 mk(4, "magi:balthasar", "claude-sonnet-5-5", seconds=3.0, input=100_000, output=0, watch=True)]
        s = UR.summarize(lines)["tutorial"]
        self.assertEqual((s["turns"], s["votes"]["Melchior"]["calls"], s["votes"]["Balthasar"]["calls"]), (1, 2, 2))
        self.assertEqual({k: v["calls"] for k, v in s["minds"].items()},
                         {"Casper 3 (Sonnet)": 1, "Melchior's seat (Opus)": 2, "Balthasar 2 (Haiku)": 1, "Balthasar's seat (Sonnet)": 1})
        out = UR.render(UR.summarize(lines), "Night")
        self.assertIn("sandbox: 1 turns, 1 requests", out)
        self.assertIn("  MAGI vote, Melchior's seat: 2 call(s), 1 failed, average 10.5 s; API-equivalent $0.60\n"
                      "  MAGI vote, Balthasar's seat: 2 call(s), 0 failed, average 2.5 s; API-equivalent $0.30\n", out)
        self.assertIn("Night total, API-equivalent: $2.90", out)

    def test_check_malus_test_calls_are_not_play(self):
        """Check Malus asks the table hand one test call each run, logged as hand:test in the campaign (seen 12-16:
        "campaign: 0 turns" on a night nobody played). It is its own line, still Balthasar's and in the night's total."""
        t0 = time.mktime((2026, 12, 16, 3, 43, 0, 0, 0, -1))
        haiku = {"model": "claude-haiku-5-5", "input": 1_000_000, "output": 0, "seconds": 1.8}
        lines = [{"t": t0, "mode": "campaign", "kind": "hand:test", **haiku},
                 {"t": t0 + 60, "mode": "tutorial", "kind": "hand:test", "failed": True, "model": "claude-haiku-5-5"},
                 {"t": t0 + 120, "mode": "tutorial", "kind": "player", "model": "claude-sonnet-5-5", "requests": 1,
                  "input": 1_000_000, "output": 0}]
        s = UR.summarize(lines)
        self.assertNotIn("campaign", s)
        self.assertNotIn("hand", s["tutorial"])
        self.assertEqual(s[UR.CHECKS]["hand"]["calls"], 2)
        out = UR.render(s, "Night")
        self.assertNotIn("campaign:", out)
        self.assertIn("\nsandbox: 1 turns, 1 requests", out)
        self.assertIn("\nCheck Malus: 2 test call(s) to the table hand, 03:43 to 03:44, 1 failed; "
                      "API-equivalent $0.10\n  MAGI: Balthasar 2 (Haiku) 2 call(s), $0.10\n", out)
        self.assertLess(out.index("sandbox:"), out.index("Check Malus:"))
        self.assertIn("By mind, API-equivalent: Casper 3 (Sonnet) $2.00; Balthasar 2 (Haiku) $0.10\n", out)
        self.assertIn("Night total, API-equivalent: $2.10", out)

    def test_empty(self):
        self.assertIn("no lines", UR.render({}, "Night"))



class TestWritersAtOnce(unittest.TestCase):
    """Two of the MAGI vote's minds end at once (#113): every line of the log stays whole."""

    def test_lines_written_from_many_threads_each_stay_whole(self):
        import threading
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "usage.jsonl")
            def write(i):
                for n in range(100):
                    U.log_line(path, {"i": i, "n": n, "pad": "x" * 300})
            threads = [threading.Thread(target=write, args=(i,)) for i in range(6)]
            for t in threads:
                t.start()
            for t in threads:
                t.join()
            with open(path, encoding="utf-8") as f:
                lines = [json.loads(x) for x in f.read().splitlines()]
            self.assertEqual(len(lines), 600)

if __name__ == "__main__":
    unittest.main()
