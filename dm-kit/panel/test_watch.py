"""Unit tests for watch.py (the DM Helper digest and alert timing).
Run in the panel folder:  python -m unittest test_watch -v
"""
import json
import os
import tempfile
import unittest

import watch as W

CFG = dict(W.DEFAULTS)


def move(token, frm, to, by="Dustin (Player)", gm=False, pc=True, t=0.0, fl="A", tl="B", scene="S"):
    dist = ((to[0] - frm[0]) ** 2 + (to[1] - frm[1]) ** 2) ** 0.5
    return {"kind": "move", "token": token, "tokenId": token, "pc": pc, "from": list(frm), "to": list(to),
            "dist": dist, "fromLabel": fl, "toLabel": tl, "by": by, "gm": gm, "t": t, "scene": scene}


def drop(pc, frm, to, by="Sable", gm=False, t=0.0, at="at B", fr="A", **kw):
    return {"kind": "travel", "pc": pc, "token": pc, "actorId": pc.lower(), "by": by, "gm": gm, "t": t, "map": "The Reikland",
            "at": at, "from": fr, "fromW": list(frm) if frm else None, "toW": list(to), "mpp": 0.05, **kw}


class Travel(unittest.TestCase):
    """Travel maps (region travel, 2026-11-20): one line per PC from several drops, the last one winning."""

    def test_one_line_per_pc_last_drop_wins(self):
        evs = [drop("Miri", (1000, 1000), (1100, 1000), t=1, at="at Kemperbad", fr="Altdorf"),
               drop("Miri", (1100, 1000), (1000 - 297, 1000 + 297), t=2, at="at Weissbruck (printed on the map, not pinned)", fr="Kemperbad",
                    still=[{"who": ["Gundrik", "Lambert"], "at": "Altdorf"}], apart=True),
               drop("Gundrik", (1000, 1000), (1003, 1300), by="Dustin (Player)", t=3, at="about 15 miles south of Altdorf", fr="Altdorf")]
        d = W.render_digest(evs)
        lines = [l for l in d.splitlines() if l.startswith("- ")]
        self.assertEqual(len(lines), 2, d)
        self.assertIn('- Miri (Sable) dropped their token on "The Reikland" at Weissbruck (printed on the map, not pinned), '
                      'about 21 miles south-west of where it stood (Altdorf). The others\' tokens are still at Altdorf. '
                      'That is far from the others: ask before playing a split.', d)
        self.assertIn('- Gundrik (Dustin) dropped their token on "The Reikland" about 15 miles south of Altdorf, about 15 miles south of where it stood (Altdorf).', d)
        self.assertNotIn("Kemperbad", d)

    def test_extras_and_the_gm(self):
        evs = [drop("Gundrik", (0, 0), (0, 200), by="Dustin", gm=True, table="The Red Moon", fight=True,
                    still=[{"who": ["Miri"], "at": "about 3 miles north of Altdorf"}])]
        d = W.render_digest(evs)
        self.assertIn('The GM (Dustin) dragged Gundrik\'s token on "The Reikland" at B, about 10 miles south of where it stood (A).', d)
        self.assertIn("Miri's token is still about 3 miles north of Altdorf.", d)
        self.assertIn('The table is on "The Red Moon". A fight is running.', d)
        evs = [drop("Gundrik", (0, 0), (0, 200), by="Dustin", gm=True, asPlayer=True)]
        self.assertIn('- Gundrik (Dustin) dropped their token on "The Reikland" at B', W.render_digest(evs))

    def test_a_town_map_drop_is_a_walk_in_the_town(self):
        """Region travel Build 2 (R2-3): a drop on a book town's map, in yards when the map has a scale, no road."""
        evs = [drop("Miri", (1000, 1000), (1100, 1000), t=1, at="at Kemperbad", fr="Altdorf"),
               drop("Miri", (500, 500), (500, 300), t=2, town=True, map="Middenheim", mpp=1.0 / 1760,
                    at="about 40 yards east of the Square (printed on the map, not pinned)", fr="the way in"),
               drop("Gundrik", None, (10, 10), t=3, town=True, map="Bögenhafen", mpp=None, at="at the Market (printed on the map, not pinned)",
                    fr="the way in", still=[{"who": ["Miri"], "at": "the way in"}], apart=True)]
        d = W.render_digest(evs)
        self.assertIn('- Miri (Sable) dropped their token on "Middenheim" about 40 yards east of the Square (printed on the map, not pinned), '
                      'about 200 yards north of where it stood (the way in). That is inside the town: no road to play.', d)
        self.assertIn('- Gundrik (Sable) dropped their token on "Bögenhafen" at the Market (printed on the map, not pinned), from the way in. '
                      'That is inside the town: no road to play. Miri\'s token is still at the way in. That is far from the others: ask before playing a split.', d)
        self.assertNotIn("Kemperbad", d)

    def test_first_placement_and_ordinary_moves_still_in_yards(self):
        evs = [drop("Miri", None, (10, 10), fr=None), move("Gundrik", (0, 0), (12, 0))]
        d = W.render_digest(evs)
        self.assertIn('Miri (Sable) dropped their token on "The Reikland" at B (its first place on the travel maps).', d)
        self.assertIn("Gundrik (Dustin) walked 12 yd: A -> B.", d)


class Coalescing(unittest.TestCase):
    def test_thirty_small_moves_make_one_line(self):
        evs = [move("Gundrik", (i, 0), (i + 1, 0), t=i, fl=f"L{i}", tl=f"L{i + 1}") for i in range(30)]
        d = W.render_digest(evs)
        lines = [l for l in d.splitlines() if l.startswith("- ")]
        self.assertEqual(len(lines), 1, d)
        self.assertIn("Gundrik (Dustin) walked 30 yd: L0 -> L30.", d)

    def test_net_move_under_a_yard_is_dropped(self):
        evs = [move("Gundrik", (0, 0), (5, 0)), move("Gundrik", (5, 0), (0.5, 0))]
        self.assertEqual(W.render_digest(evs), "")

    def test_gm_move_is_worded_as_the_gm(self):
        d = W.render_digest([move("Bruno", (0, 0), (10, 0), by="Gamemaster", gm=True, pc=False)])
        self.assertIn("The GM (Gamemaster) moved Bruno 10 yd: A -> B.", d)

    def test_a_routine_walk_is_no_news_but_its_watch_still_alerts(self):
        # NPC movement Build 2: routines.js walks with malusNpc "routine"; watch.js stamps it by the DM Helper
        ev = move("Watchman", (0, 0), (12, 0), by="DM Helper", gm=False, pc=False)
        ev["routine"] = True
        door = {"kind": "door", "door": "yard gate", "wallId": "w9", "prev": "closed", "state": "open", "by": "DM Helper",
                "routine": True, "t": 2}
        self.assertEqual(W.render_digest([ev, door]), "")
        tripped = dict(ev, alerts=[{"id": "w3", "name": "Watchman's next", "what": "the Watchman came within 5 yards"}])
        self.assertEqual(W.render_digest([tripped]), "")
        self.assertEqual(len(W.alert_lines([tripped])), 1)
        self.assertTrue(W.keep_event(tripped, [(0.0, None)], now=3.0))   # not the GM's hand: kept in a DM turn too

    def test_open_then_close_nets_out(self):
        evs = [{"kind": "door", "door": "front", "wallId": "w1", "prev": "closed", "state": "open", "by": "Sable", "t": 1},
               {"kind": "door", "door": "front", "wallId": "w1", "prev": "open", "state": "closed", "by": "Sable", "t": 2}]
        d = W.render_digest(evs)
        self.assertIn('Door "front": opened and closed again by Sable.', d)

    def test_door_final_state(self):
        evs = [{"kind": "door", "door": "front", "wallId": "w1", "prev": "closed", "state": "open", "by": "Dustin (Player)"}]
        self.assertIn('Door "front": opened by Dustin.', W.render_digest(evs))

    def test_wounds_first_old_to_last_new(self):
        evs = [{"kind": "vital", "actor": "Miri", "field": "wounds", "old": 12, "new": 9, "t": 1},
               {"kind": "vital", "actor": "Miri", "field": "wounds", "old": 9, "new": 7, "t": 2}]
        d = W.render_digest(evs)
        self.assertIn("Miri: Wounds 12 -> 7.", d)
        self.assertNotIn("9", d.split("Wounds")[1])

    def test_vital_back_where_it_was_is_dropped(self):
        evs = [{"kind": "vital", "actor": "Miri", "field": "fortune", "old": 2, "new": 1},
               {"kind": "vital", "actor": "Miri", "field": "fortune", "old": 1, "new": 2}]
        self.assertEqual(W.render_digest(evs), "")

    def test_conditions_and_items_net_out(self):
        evs = [{"kind": "condition", "actor": "Gundrik", "name": "Prone", "added": True},
               {"kind": "condition", "actor": "Gundrik", "name": "Prone", "added": False},
               {"kind": "condition", "actor": "Gundrik", "name": "Stunned", "added": True},
               {"kind": "item", "actor": "Gundrik", "name": "Rope", "gained": True},
               {"kind": "item", "actor": "Gundrik", "name": "Dagger", "gained": False}]
        d = W.render_digest(evs)
        self.assertIn("Gundrik is now Stunned.", d)
        self.assertNotIn("Prone", d)
        self.assertIn("Gundrik gained Rope; lost Dagger.", d)

    def test_cap_and_overflow_line(self):
        evs = [move(f"Tok{i}", (0, 0), (5, 0), t=i, pc=False, by="Gamemaster", gm=True) for i in range(15)]
        evs.append({"kind": "vital", "actor": "Miri", "field": "wounds", "old": 5, "new": 3, "t": 99})
        d = W.render_digest(evs, max_lines=12)
        lines = [l for l in d.splitlines() if l.startswith("- ")]
        self.assertEqual(len(lines), 12)
        self.assertIn("Miri: Wounds 5 -> 3.", d)          # the important line survives the cap
        self.assertIn("(+4 smaller changes; call status)", d)

    def test_header_and_held_chat(self):
        d = W.render_digest([{"kind": "chat", "author": "Sable", "text": "lol"}])
        self.assertTrue(d.startswith(W.HEADER))
        self.assertIn("- Table chat: Sable: lol", d)

    def test_presence_and_pause(self):
        evs = [{"kind": "presence", "who": "Sable", "on": True}, {"kind": "pause", "paused": True},
               {"kind": "pause", "paused": False}]
        d = W.render_digest(evs)
        self.assertIn("Sable logged in.", d)
        self.assertNotIn("paused", d)


class Upkeep(unittest.TestCase):
    """The DM Helper's day engine lines (offstage clocks, wages), sent by upkeep.js."""
    def up(self, line, t=0.0):
        return {"kind": "upkeep", "line": line, "t": t, "by": "DM Helper", "gm": False, "mode": "campaign"}

    def test_printed_as_given(self):
        line = 'Offstage "The cult" (c1): step 2 of 5 on Bezahltag 17 Brauzeit 2512 IC: they move the book. Trace: a burned dead drop.'
        d = W.render_digest([self.up(line)])
        self.assertIn("- " + line, d)

    def test_exact_duplicates_once(self):
        d = W.render_digest([self.up("Wages: payday tomorrow.", 1), self.up("Wages: payday tomorrow.", 2)])
        self.assertEqual(d.count("Wages: payday tomorrow."), 1)

    def test_ahead_of_ordinary_changes_in_order(self):
        evs = [move("Gundrik", (0, 0), (10, 0), t=1),
               self.up("second", t=5), self.up("first", t=3),
               {"kind": "vital", "actor": "Miri", "field": "wounds", "old": 5, "new": 3, "t": 0}]
        lines = [l for l in W.render_digest(evs).splitlines() if l.startswith("- ")]
        self.assertEqual(lines[0], "- first")
        self.assertEqual(lines[1], "- second")
        self.assertIn("Miri: Wounds 5 -> 3.", lines[2])
        self.assertIn("Gundrik", lines[3])

    def test_never_cut_by_the_cap(self):
        evs = [self.up(f"Wages line {i}", t=i) for i in range(5)]
        evs += [move(f"Tok{i}", (0, 0), (5, 0), t=10 + i, pc=False, by="Gamemaster", gm=True) for i in range(15)]
        d = W.render_digest(evs, max_lines=12)
        for i in range(5):
            self.assertIn(f"Wages line {i}", d)
        self.assertIn("(+8 smaller changes; call status)", d)

    def test_kept_while_the_dm_is_busy(self):
        spans = [(100.0, None)]
        ev = dict(self.up("Wages: x"), gm=True, by="Gamemaster", t=105.0)
        self.assertTrue(W.keep_event(ev, spans, now=106.0))
        self.assertTrue(W.keep_event(self.up("Wages: x", t=105.0), spans, now=106.0))

    def test_empty_line_says_nothing(self):
        self.assertEqual(W.render_digest([self.up("  ")]), "")


class Ownership(unittest.TestCase):
    def test_gm_events_during_a_dm_turn_are_dropped_player_events_kept(self):
        spans = [(100.0, None)]                           # the DM is busy since t=100
        self.assertFalse(W.keep_event({"gm": True, "by": "Gamemaster", "t": 105.0}, spans, now=106.0))
        self.assertTrue(W.keep_event({"gm": False, "by": "Sable", "t": 105.0}, spans, now=106.0))

    def test_grace_after_turn_end(self):
        spans = [(100.0, 110.0)]
        self.assertFalse(W.keep_event({"gm": True, "by": "Gamemaster", "t": 111.5}, spans, now=112.0))
        self.assertTrue(W.keep_event({"gm": True, "by": "Gamemaster", "t": 113.0}, spans, now=114.0))
        self.assertTrue(W.keep_event({"gm": True, "by": "Gamemaster", "t": 99.0}, spans, now=114.0))

    def test_claude_login_is_always_ignored(self):
        self.assertFalse(W.keep_event({"gm": True, "by": "Claude", "t": 1.0}, [], now=2.0))


class Alerts(unittest.TestCase):
    def test_alert_and_zero_wounds_lines(self):
        evs = [{"kind": "move", "alerts": [{"id": "w1", "name": "cellar", "note": "the ghoul is hidden",
                                             "what": 'Gundrik entered "Cellar"'}]},
               {"kind": "vital", "field": "wounds", "pc": True, "actor": "Miri", "old": 3, "new": 0},
               {"kind": "vital", "field": "wounds", "pc": False, "actor": "Rat", "old": 3, "new": 0}]
        lines = W.alert_lines(evs)
        self.assertEqual(lines[0], 'Watch "cellar" tripped: Gundrik entered "Cellar". Your note: the ghoul is hidden')
        self.assertEqual(lines[1], "Miri is down to 0 Wounds (was 3).")
        self.assertEqual(len(lines), 2)
        self.assertEqual(len(W.alert_lines(evs, zero_wounds=False)), 1)

    def test_an_urgent_helper_line_is_an_alert_of_the_dms_own(self):
        # a PC falling to Chaos (#82, watch.js tell): the line as given, never the roll desk's, and not in the digest too
        ev = {"kind": "upkeep", "by": "DM Helper", "gm": False, "t": 10.0, "urgent": "falling",
              "line": "[Mutation, from the DM Helper.] Miri took Horns and is FALLING to Chaos."}
        items = W.alert_items([ev])
        self.assertEqual([(a["line"], a["kind"], a["mine"]) for a in items],
                         [("[Mutation, from the DM Helper.] Miri took Horns and is FALLING to Chaos.", "urgent", True)])
        self.assertEqual(W.alert_items([{"kind": "upkeep", "line": "Wages: Karl is owed 2 SS."}]), [])
        self.assertTrue(W.keep_event(ev, [(0.0, None)], now=11.0), "kept whoever's window it came from")

    def live(self, s, now, idle=True, paused=False, live=True, cfg=CFG):
        return s.decide(now, cfg, idle=idle, live=live, paused=paused, table_alive=True)

    def test_bundling_waits_then_fires_once(self):
        s = W.AlertScheduler()
        s.add(["a"], now=0)
        s.add(["b"], now=2)
        self.assertIsNone(self.live(s, 2.9))
        self.assertEqual(self.live(s, 3.0), "alert")
        self.assertEqual(s.take(), ["a", "b"])

    def test_thirty_second_gap(self):
        s = W.AlertScheduler()
        s.add(["a"], now=0)
        self.assertEqual(self.live(s, 3), "alert")
        s.fired("alert", 3); s.take()
        s.add(["b"], now=10)
        self.assertIsNone(self.live(s, 13))           # inside 30 s of the last alert turn
        self.assertIsNone(self.live(s, 32.9))
        s.add(["c"], now=20)
        self.assertEqual(self.live(s, 33), "alert")    # one turn, b and c merged
        self.assertEqual(s.take(), ["b", "c"])

    def test_busy_alerts_ride_on_the_next_prompt(self):
        s = W.AlertScheduler()
        s.add(["a"], now=0, busy=True)
        self.assertIsNone(self.live(s, 5, idle=False))
        s.turn_ended(10, CFG)
        self.assertIsNone(self.live(s, 20))            # waiting for a prompt to carry it
        self.assertEqual(s.take(), ["a"])              # a player message took it
        self.assertIsNone(self.live(s, 60))

    def test_busy_alerts_get_a_turn_if_nobody_types(self):
        s = W.AlertScheduler()
        s.add(["a"], now=0, busy=True)
        s.turn_ended(10, CFG)
        self.assertIsNone(self.live(s, 39))
        self.assertEqual(self.live(s, 40), "alert")

    def test_no_alert_turn_when_paused_off_or_not_live(self):
        s = W.AlertScheduler()
        s.add(["a"], now=0)
        self.assertIsNone(self.live(s, 5, paused=True))
        self.assertIsNone(self.live(s, 5, live=False))
        self.assertIsNone(self.live(s, 5, cfg=dict(CFG, alerts_on=False)))
        self.assertEqual(s.take(), ["a"])              # still delivered with the next prompt

    def test_quiet_timer_fires_once_and_rearms_on_activity(self):
        s = W.AlertScheduler()
        self.assertIsNone(self.live(s, 10_000))        # never armed: nobody has played yet
        s.activity(100)
        s.turn_ended(110, CFG)
        self.assertIsNone(self.live(s, 409))
        self.assertEqual(self.live(s, 410), "quiet")   # 5 minutes after the DM's last word
        s.fired("quiet", 410)
        s.turn_ended(415, CFG)
        self.assertIsNone(self.live(s, 2000))          # once per lull
        s.activity(2100)
        self.assertIsNone(self.live(s, 2399))
        self.assertEqual(self.live(s, 2400), "quiet")

    def test_a_quiet_table_is_looked_at_again_until_somebody_acts(self):
        s = W.AlertScheduler()
        s.activity(100)
        s.turn_ended(110, CFG)
        self.assertEqual(self.live(s, 410), "quiet")
        s.fired("quiet", 410)
        s.look_again(412)                              # the look found nothing to do
        self.assertIsNone(self.live(s, 711))
        self.assertEqual(self.live(s, 712), "quiet")   # and comes back 5 minutes later
        self.assertEqual(W.minutes(s.silence(712)), 10, "the real time, not the timer's")
        s.fired("quiet", 712)
        self.assertIsNone(self.live(s, 5000))          # a nudge went out: one a silence
        s.activity(5100)
        self.assertEqual(s.silence(5160), 60)
        self.assertEqual(s.looks, 0)

    def test_a_look_that_is_over_after_somebody_acted_changes_nothing(self):
        s = W.AlertScheduler()
        s.activity(0)
        s.fired("quiet", 300)
        s.activity(301)
        s.look_again(302)
        self.assertEqual(self.live(s, 601), "quiet", "5 minutes from what they did")

    def test_the_looks_of_one_silence_end(self):
        s = W.AlertScheduler()
        s.activity(0)
        t = 0
        for _ in range(W.QUIET_LOOKS):
            t += 300
            self.assertEqual(self.live(s, t), "quiet")
            s.fired("quiet", t)
            s.look_again(t)
        self.assertIsNone(self.live(s, t + 100_000))

    def test_quiet_never_when_paused_or_off(self):
        s = W.AlertScheduler()
        s.activity(0)
        self.assertIsNone(self.live(s, 1000, paused=True))
        self.assertIsNone(self.live(s, 1000, cfg=dict(CFG, quiet_minutes=0)))
        self.assertIsNone(self.live(s, 1000, idle=False))
        self.assertEqual(self.live(s, 1000), "quiet")


class Replies(unittest.TestCase):
    def test_quiet_detection(self):
        for t in ["> (quiet)", "  >(quiet)  ", "(quiet)", "`> (quiet)`", "> quiet", "> (Quiet)."]:
            self.assertTrue(W.is_quiet_reply(t), t)
        for t in ["The cellar is quiet.", "> (quiet)\nBut a rat squeaks.", "Quiet.", ""]:
            self.assertFalse(W.is_quiet_reply(t), t)


class ChatScreen(unittest.TestCase):
    def test_questions_and_names_go_now(self):
        for t in ["is Dodge an action?", "DM: can I climb it", "hey claude", "Tutor, help", "gm pls"]:
            self.assertTrue(W.chat_for_dm(t), t)

    def test_table_talk_is_held(self):
        for t in ["lol", "brb getting a drink", "Admiral Gundrik strikes again", "nice roll"]:
            self.assertFalse(W.chat_for_dm(t), t)


class Config(unittest.TestCase):
    def test_created_with_defaults_and_bad_values_ignored(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "watch-config.json")
            self.assertEqual(W.load_config(p), W.DEFAULTS)
            self.assertTrue(os.path.exists(p))
            with open(p, "w") as f:
                json.dump({"alerts_on": "yes", "min_gap_seconds": 45, "bogus": 1}, f)
            c = W.load_config(p)
            self.assertTrue(c["alerts_on"])
            self.assertEqual(c["min_gap_seconds"], 45)
            self.assertNotIn("bogus", c)


class HeldHit(unittest.TestCase):
    """#103: a hit held for its player is told in the digest while it waits, never once it landed."""
    LINE = "[Fight, from the DM Helper.] A hit on Gundrik waits on Dustin (they may spend Fortune; up to 15 seconds)."

    def hold(self, t, **kw):
        return dict({"kind": "hold", "t": t, "by": "DM Helper", "gm": False, "mode": "tutorial", "id": "h1"}, **kw)

    def test_a_hold_prints_its_line(self):
        lines = [l for _, _, l in W.coalesce([self.hold(100, line=self.LINE, until=115)], now=105)]
        self.assertEqual(lines, [self.LINE])
        self.assertTrue(W.keep_event(self.hold(100, line=self.LINE), [(99, None)], now=100), "never the DM's own doing")

    def test_hold_then_done_prints_nothing(self):
        evs = [self.hold(100, line=self.LINE, until=115), self.hold(110, done=True)]
        self.assertEqual(W.coalesce(evs, now=111), [])
        self.assertEqual(W.render_digest([self.hold(110, done=True)]), "", "a lone done")

    def test_the_moment_prints_the_two_minute_words(self):
        moment = self.LINE.replace("they may spend Fortune; up to 15 seconds", "they asked for a moment; up to 2 minutes")
        evs = [self.hold(100, line=self.LINE, until=115), self.hold(105, line=moment, until=225)]
        self.assertEqual([l for _, _, l in W.coalesce(evs, now=120)], [moment])

    def test_past_its_time_prints_nothing(self):
        self.assertEqual(W.coalesce([self.hold(100, line=self.LINE, until=115)], now=116), [])

    def test_two_hits_each_their_own(self):
        evs = [self.hold(100, line=self.LINE, until=200), self.hold(101, id="h2", line="other", until=200),
               self.hold(102, done=True)]
        self.assertEqual([l for _, _, l in W.coalesce(evs, now=150)], ["other"])

    def test_kept_under_the_line_cap(self):
        evs = [{"kind": "presence", "t": 90 + i, "who": f"P{i}", "on": True} for i in range(5)]
        out = W.render_digest(evs + [self.hold(time_now(), line=self.LINE, until=time_now() + 60)], max_lines=2)
        self.assertIn(self.LINE, out)


class CardGMOnly(unittest.TestCase):
    def test_a_private_machine_post(self):
        ev = {"kind": "chat", "machine": True, "private": True, "author": "Gundrik", "text": "Fortune use", "t": 1}
        self.assertEqual([l for _, _, l in W.coalesce([ev])], ["Card, GM only: Gundrik: Fortune use"])


def time_now():
    import time
    return time.time()


if __name__ == "__main__":
    unittest.main()
