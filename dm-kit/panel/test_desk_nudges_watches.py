"""Tests for the roll desk's Build 2: quiet nudges and tripped watches (roll_desk.py, watch.py and their place in
bridge.py; brief project-files/briefs/haiku-rolls-nudges-alerts.md sections 8 to 10, issue #54). Faked processes and a
faked desk throughout: nothing here starts Claude Code. Run from dm-kit/panel:
python3 -m unittest test_desk_nudges_watches"""
import json, os, sys, time, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import roll_desk as RD  # noqa: E402
import bridge  # noqa: E402
import watch as W  # noqa: E402
import test_roll_desk as TR  # noqa: E402

SCENE = """Rain drums on the inn's shutters. The common room is half empty.

A hooded man sits by the fire, nursing a cup. What do you do, Miri?

[if quiet]
- A cart rattles into the yard; the carter shouts for the ostler. Not who sent him.
- Rain finds the leak by the bar; the innkeeper sets a bucket under it,
  muttering about the roof.
[/if quiet]"""

ON = {"tutorial": "haiku", "campaign": "sonnet"}


def hist(*lines):
    out = []
    for role, text in lines:
        out.append({"role": role, "text": text, "t": time.time()})
    return out


# ---------- the pure parts ----------
class TestQuietList(unittest.TestCase):
    def test_the_list_is_cut_and_read(self):
        shown, pushes = RD.take_quiet(SCENE)
        self.assertNotIn("if quiet", shown)
        self.assertNotIn("carter", shown)
        self.assertTrue(shown.endswith("What do you do, Miri?"))
        self.assertEqual(len(pushes), 2)
        self.assertIn("muttering about the roof", pushes[1])          # a line with no dash goes on the push before

    def test_no_block_unclosed_and_open(self):
        self.assertEqual(RD.take_quiet("Rain."), ("Rain.", None))
        shown, pushes = RD.take_quiet("Rain.\n[if quiet]\n- a dog barks")
        self.assertEqual((shown, pushes), ("Rain.", ["a dog barks"]))
        self.assertTrue(RD.open_quiet("Rain.\n[if quiet]\n- a dog"))
        self.assertFalse(RD.open_quiet(SCENE))

    def test_combat_start_is_seen(self):
        self.assertTrue(RD.COMBAT_START.search("Steel.\n> Combat: start Bandit"))
        self.assertFalse(RD.COMBAT_START.search("> Combat: next"))


class TestNudge(unittest.TestCase):
    H = hist(("player", "[As Miri Starling (Tutorial), played by Sable] I watch the door."),
             ("dm", "The door stays shut. What do you do, Miri?"),
             ("player", "[As Miri Starling (Tutorial), played by Sable] I wait."),
             ("roll", "Miri rolled Perception: 23 against 40, +1 SL, Success."),
             ("player", "[As Gundrik Gimlisnev (Tutorial), played by Dustin] I drink."),
             ("dm", "Nothing moves. What do you do, Miri?"))
    PCS = ["Miri Starling (Tutorial)", "Lambert Georgroch (Tutorial)", "Gundrik Gimlisnev (Tutorial)"]

    def test_spotlight_counts_the_last_lines_per_pc(self):
        counts = RD.spotlight(self.H, self.PCS)
        self.assertEqual(counts, [("miri", 3), ("lambert", 0), ("gundrik", 1)])
        self.assertEqual(RD.least(counts), ["lambert"])

    def test_the_prompt_carries_counts_question_and_free_pushes(self):
        p = RD.nudge_prompt(5, "DM: x", [("Sable", "brb")], RD.spotlight(self.H, self.PCS), "What do you do, Miri?",
                            ["a cart", "the leak"], used=[1])
        self.assertIn("Miri 3, Lambert 0, Gundrik 1. Least to do: Lambert.", p)
        self.assertIn("ended by asking: What do you do, Miri?", p)
        self.assertIn("2. the leak", p)
        self.assertNotIn("1. a cart", p)                               # a used push is not offered again
        self.assertIn("- Sable: brb", p)
        self.assertIn("do not PUSH", RD.nudge_prompt(5, pushes=[]))

    def test_the_answer_is_read_from_the_menu(self):
        self.assertEqual(RD.parse_nudge("QUIET"), {"do": "quiet"})
        self.assertEqual(RD.parse_nudge("**DM**"), {"do": "dm"})
        self.assertEqual(RD.parse_nudge("ASK Lambert: Lambert, what do you make of it?"),
                         {"do": "ask", "pc": "Lambert", "text": "Lambert, what do you make of it?"})
        self.assertEqual(RD.parse_nudge("PUSH 2: The leak drips.\n\nWhat do you do, Lambert?"),
                         {"do": "push", "n": 2, "text": "The leak drips.\n\nWhat do you do, Lambert?"})
        for bad in ("", None, "NUDGE", "I think we should ask Lambert", "PUSH two: x"):
            self.assertIsNone(RD.parse_nudge(bad), bad)

    def test_an_ask_is_checked(self):
        here = self.PCS
        ok = RD.check_nudge({"do": "ask", "pc": "Lambert", "text": "Lambert, what do you do?"}, here)
        self.assertEqual(ok, (None, "Lambert, what do you do?", "Lambert"))
        for v, why in (({"do": "ask", "pc": "Hilde", "text": "Hilde, what?"}, "not at the table"),
                       ({"do": "ask", "pc": "Lambert", "text": "Lambert, look."}, "question mark"),
                       ({"do": "ask", "pc": "Lambert", "text": "What do you do?"}, "does not name"),
                       ({"do": "ask", "pc": "Lambert", "text": "Lambert " + "very " * 30 + "well?"}, "over 30"),
                       ({"do": "ask", "pc": "Lambert", "text": "Lambert, ask the DM?"}, "itself")):
            self.assertIn(why, RD.check_nudge(v, here)[0] or "", v)

    def test_a_push_is_checked(self):
        pushes = ["a cart", "the leak"]
        v = {"do": "push", "n": 2, "text": "Rain finds the leak.\n\nWhat do you do, Lambert?"}
        self.assertEqual(RD.check_nudge(v, self.PCS, pushes)[0], None)
        self.assertIn("used before", RD.check_nudge(v, self.PCS, pushes, used=[2])[0])
        self.assertIn("no push 3", RD.check_nudge(dict(v, n=3), self.PCS, pushes)[0])
        self.assertIn("question to a PC", RD.check_nudge(dict(v, text="Rain finds the leak."), self.PCS, pushes)[0])
        self.assertIn("question to a PC", RD.check_nudge(dict(v, text="Rain. What now?"), self.PCS, pushes)[0])
        self.assertIn("machine line", RD.check_nudge(dict(v, text="Rain.\n> Test for Lambert: Perception\nLambert?"),
                                                     self.PCS, pushes)[0])
        self.assertIn("voice tag", RD.check_nudge(dict(v, text='{Lambert} "Hm."\n\nLambert?'), self.PCS, pushes)[0])

    def test_an_unanswered_pc_is_not_asked_again(self):
        # PC step 2026-11-26: Lambert was asked nearly the same thing three times running
        t0 = time.time() - 100
        h = [{"role": "dm", "text": "Lambert, what do you do?", "t": t0 + 1},
             {"role": "player", "text": "[As Gundrik, played by Dustin] I sip my ale.", "t": t0 + 2}]
        self.assertEqual(RD.unanswered(h, {"pc": "Lambert", "t": t0}), "lambert")
        h.append({"role": "player", "text": "[As Lambert (Tutorial)] I look up.", "t": t0 + 3})
        self.assertIsNone(RD.unanswered(h, {"pc": "Lambert", "t": t0}))
        self.assertIsNone(RD.unanswered(h, None))
        v = {"do": "ask", "pc": "Lambert", "text": "Lambert, what do you do?"}
        self.assertIn("has not answered", RD.check_nudge(v, ["Lambert (Tutorial)"], waiting="lambert")[0])
        p = RD.nudge_prompt(5, "DM: x", (), [("lambert", 0)], "Ale or stew?", ["a cart"], (), "lambert")
        self.assertIn("do not ASK Lambert again", p)
        self.assertIn("stays with the PC it was put to", p)

    def test_an_ask_names_no_other_pc(self):
        here = ["Miri (Tutorial)", "Gundrik (Tutorial)"]
        v = {"do": "ask", "pc": "Miri", "text": "What does Miri do while Gundrik listens to the rain at the fire?"}
        self.assertIn("another PC (Gundrik)", RD.check_nudge(v, here)[0])

    def test_the_watch_names_the_pc_as_the_table_says_it(self):
        items = [{"kind": "watch", "note": "cold air up the stair", "what": "Gundrik (Tutorial) came to the stair",
                  "pc": "Gundrik (Tutorial)"}]
        p = RD.watch_prompt(items, "DM: x")
        self.assertIn("one question to Gundrik by name", p)
        self.assertIn("bring nobody and nothing from them", p)

    def test_a_push_never_names_what_it_keeps_back(self):
        # PC step 2026-11-26: "Not who sent the cart" came out as "nobody at the bar says who sent the cart"
        push = "A cart rattles into the inn yard and the carter bellows for the ostler. Not who sent the cart."
        self.assertEqual(RD.kept_back(push), "who sent the cart")
        self.assertEqual(RD.kept_back("Rain finds the leak; the barman curses the roof."), "")
        self.assertEqual(RD.kept_back("A dog barks, then stops. Nothing about the thief in the hay."), "the thief in the hay")
        v = {"do": "push", "n": 1, "text": "A cart rattles into the yard, but nobody says who sent the cart.\n\nMiri, what "
                                           "do you do?"}
        self.assertIn("keeps back", RD.check_nudge(v, self.PCS, [push])[0])
        ok = dict(v, text="A cart rattles into the yard and the carter bellows for the ostler.\n\nMiri, what do you do?")
        self.assertIsNone(RD.check_nudge(ok, self.PCS, [push])[0])

    def test_the_menu_says_add_nothing_and_keep_back(self):
        p = RD.nudge_prompt(5, "DM: x", (), [("miri", 0)], None, ["a cart. Not who sent it."], ())
        self.assertIn("adding nothing", p)
        self.assertIn("never mentioned, not even as unknown", p)


class TestWatch(unittest.TestCase):
    def test_alert_items_carry_mine_and_who(self):
        evs = [{"kind": "move", "token": "Miri Starling (Tutorial)", "pc": True,
                "alerts": [{"id": "w1", "name": "cellar", "note": "cold air, a smell of tallow", "what": "Miri entered"},
                           {"id": "w2", "name": "ambush", "note": "bandits jump out", "what": "x", "mine": True}]},
               {"kind": "vital", "field": "wounds", "pc": True, "actor": "Gundrik", "old": 3, "new": 0}]
        items = W.alert_items(evs)
        self.assertEqual([i["kind"] for i in items], ["watch", "watch", "zero"])
        self.assertEqual((items[0]["pc"], items[0]["mine"], items[1]["mine"]), ("Miri Starling (Tutorial)", False, True))
        self.assertEqual(W.alert_lines(evs), [i["line"] for i in items])           # the DM's lines as before
        self.assertEqual(items[0]["line"], 'Watch "cellar" tripped: Miri entered. Your note: cold air, a smell of tallow')

    def test_the_route(self):
        ok = {"kind": "watch", "name": "c", "note": "cold air and a smell of tallow"}
        self.assertIsNone(RD.watch_route([ok]))
        self.assertIn("0 Wounds", RD.watch_route([ok, {"kind": "zero"}]))
        self.assertIn("mine", RD.watch_route([dict(ok, mine=True)]))
        self.assertIn("thin", RD.watch_route([dict(ok, note="cold")]))
        self.assertIn("no watch", RD.watch_route([None]))

    def test_the_answer_is_read_and_checked(self):
        self.assertEqual(RD.read_watch("> (quiet)"), ("quiet", ""))
        self.assertEqual(RD.read_watch("> Desk: to the DM an ambush"), ("back", "an ambush"))
        self.assertEqual(RD.read_watch("Cold air. What do you do, Miri?"), ("tell", "Cold air. What do you do, Miri?"))
        self.assertEqual(RD.read_watch("You have tripped something. Miri?")[0], "bad")
        self.assertEqual(RD.read_watch("Cold.\n> Do: door cellar, open")[0], "bad")
        self.assertEqual(RD.read_watch("")[0], "bad")

    def test_the_prompt_holds_the_note_and_the_view_without_its_hidden_line(self):
        items = [{"kind": "watch", "name": "cellar", "note": "cold air, tallow; the body stays hidden", "what": "Miri entered",
                  "pc": "Miri"}]
        view = "[In view of Miri, from Foundry]\n- Hooded man: 3 yd east.\n- Hidden from Miri (yours alone): Bandit"
        p = RD.watch_prompt(items, "DM: x", "", [view])
        self.assertIn("cold air, tallow", p)
        self.assertIn("one question to Miri", p)
        self.assertIn("Hooded man", p)
        self.assertNotIn("Bandit", p)
        # PC step 2026-11-26: the desk handed a plain note back because the last line was out of character
        self.assertIn("changes nothing", p)
        self.assertIn("Only if the note itself says", p)


class TestToldAndOn(unittest.TestCase):
    def test_the_told_block_names_the_notes_for_build_2(self):
        roll = RD.told_entry(["Miri rolled x"], "It opens.")
        self.assertTrue(RD.told_block([roll]).startswith(RD.TOLD_HEAD))
        nudge = dict(RD.told_entry(["The table had gone quiet"], "Lambert, what do you do?"), job="nudge")
        watch = dict(RD.told_entry(['Watch "cellar" tripped'], ""), job="watch")
        b = RD.told_block([roll, nudge, watch])
        self.assertTrue(b.startswith(RD.TOLD_HEAD_ALL))
        self.assertIn('Told: "Lambert, what do you do?"', b)
        self.assertIn("Told: nothing", b)

    def test_the_on_line(self):
        self.assertEqual(RD.on_line(["rolls"]), RD.ON_LINE)
        self.assertEqual(RD.on_line([]), "")
        line = RD.on_line(["rolls", "nudges", "watches"])
        for want in ("rolls, quiet nudges and watches", "[if quiet] list", "mine: true"):
            self.assertIn(want, line)


# ---------- in the bridge ----------
class Bridge(unittest.TestCase):
    KEYS = TR.Bridge.KEYS + ("ALERT_LOG",)
    setUp_rolls = TR.Bridge.setUp
    tearDown = TR.Bridge.tearDown
    config = TR.Bridge.config
    queued = TR.Bridge.queued
    work = TR.Bridge.work
    log_lines = TR.Bridge.log_lines

    def setUp(self):
        self.setUp_rolls()
        bridge.ALERT_LOG = os.path.join(self.tmp, "alerts.log")
        self.config(nudges=ON, watches=ON)
        self.dm.state["history"] = hist(
            ("player", "[As Miri Starling (Tutorial), played by Sable] I watch the door."),
            ("dm", "The door stays shut. What do you do, Miri?"))

    def told(self, job):
        return [e for e in self.dm.state["history"] if e.get("role") == "dm" and e.get("desk") == job]

    def usage(self):
        with open(bridge.USAGE_LOG, encoding="utf-8") as f:
            return [json.loads(x) for x in f]

    def nudge(self, answer):
        self.desk.answer = answer
        self.dm.sched.last_turn = -5.0
        self.dm.inbox.put(("nudgedesk", {"t": time.time(), "prev": -5.0, "minutes": 5}))
        self.work()

    # -- the [if quiet] list --
    def test_the_list_is_never_shown_and_is_kept_until_the_scene_changes(self):
        shown = self.dm._take_table(self.dm._take_whispers(self.dm._take_roll_briefs(SCENE)))
        self.assertNotIn("carter", shown)
        self.dm._roll_reply(SCENE)
        self.assertEqual(len(self.dm.quiet_list["pushes"]), 2)
        self.dm._roll_reply("Steel comes out.\n> Combat: start Bandit")
        self.assertIsNone(self.dm.quiet_list)
        self.dm._roll_reply(SCENE)
        self.dm.mark_scene("a new map")
        self.assertIsNone(self.dm.quiet_list)

    # -- the nudge --
    def test_the_quiet_timer_goes_to_the_desk_when_its_switch_is_on(self):
        self.dm.sched.activity(time.time() - 300)
        self.dm.sched.decide = lambda *a, **k: "quiet"
        self.dm.tick(time.time(), dict(W.DEFAULTS), dict(bridge.RF.DEFAULTS, on=False))
        got = self.queued()
        self.assertEqual([g[0] for g in got], ["nudgedesk"])
        self.config(nudges={"tutorial": "sonnet"}, watches=ON)
        self.dm.tick(time.time(), dict(W.DEFAULTS), dict(bridge.RF.DEFAULTS, on=False))
        self.assertEqual(self.queued(), [("quiet", "")])              # the switch on sonnet: today's way

    def test_a_table_the_desk_leaves_alone_is_looked_at_again(self):
        self.dm.sched.activity(time.time() - 300)
        self.dm.sched.fired("quiet", time.time())
        self.nudge("QUIET")
        self.assertTrue(self.dm.sched.quiet_armed)
        self.dm.sched.fired("quiet", time.time())
        self.nudge("ASK Lambert: Lambert, what do you do?")
        self.assertFalse(self.dm.sched.quiet_armed, "one nudge a silence")

    def test_a_silent_fight_is_not_the_roll_desks(self):
        bridge.HAND_STATE = {"tutorial": {"t": time.time(), "users": [], "tokens": [],
                                          "fight": {"round": 1, "turn": "Lambert", "pc": True, "next": None, "nextPC": False}}}
        self.dm.sched.activity(time.time() - 301)
        self.dm.tick(time.time(), dict(W.DEFAULTS), dict(bridge.RF.DEFAULTS, on=False))
        kind, text = self.queued()[0]
        self.assertEqual(kind, "quiet")
        self.assertIn("Ask Lambert by name", text)

    def test_an_ask_turns_to_the_pc_with_least_to_do(self):
        self.nudge("ASK Lambert: Lambert, the hooded man is looking your way. What do you do?")
        self.assertEqual(self.dm.turns, [])                           # no DM turn
        told = self.told("nudge")
        self.assertEqual(told[0]["text"], "Lambert, the hooded man is looking your way. What do you do?")
        self.assertIn("Least to do: Lambert and Gundrik.", self.desk.asked[0])
        pre = self.dm._take_prefix()
        self.assertTrue(pre.startswith(RD.TOLD_HEAD_ALL))
        self.assertIn("the desk asked Lambert a question", pre)
        self.assertEqual(self.usage()[-1]["kind"], "roll:nudge")
        self.assertEqual(self.log_lines()[-1]["did"], "tell")

    def test_the_same_pc_is_not_asked_twice_without_an_answer(self):
        self.nudge("ASK Lambert: Lambert, what do you do?")
        self.assertEqual(len(self.told("nudge")), 1)
        self.nudge("ASK Lambert: Lambert, do you hold back?")
        self.assertIn("do not ASK Lambert again", self.desk.asked[-1])
        self.assertEqual(len(self.told("nudge")), 1)                  # refused: asked last time, no answer
        self.assertIn("has not answered", self.log_lines()[-1]["why"])

    def test_a_push_is_used_once(self):
        self.dm._roll_reply(SCENE)
        self.nudge("PUSH 1: A cart rattles into the yard.\n\nWhat do you do, Miri?")
        self.assertEqual(len(self.told("nudge")), 1)
        self.assertEqual(self.dm.quiet_list["used"], [1])
        self.assertIn("used your quiet push 1 (A cart rattles", self.dm._take_prefix())
        self.nudge("PUSH 1: A cart rattles into the yard again.\n\nWhat do you do, Miri?")
        self.assertNotIn("1. A cart", self.desk.asked[-1])
        self.assertEqual(len(self.told("nudge")), 1)                  # refused: used before
        self.assertEqual(self.queued(), [("quiet", "")])              # today's way (no table hand here)

    def test_quiet_makes_no_turn_and_dm_gets_todays_nudge(self):
        self.nudge("QUIET")
        self.assertEqual((self.dm.turns, self.told("nudge"), self.queued()), ([], [], []))
        self.assertEqual(self.dm.sched.last_turn, -5.0)               # no turn was sent: alerts aren't held back
        self.nudge("DM")
        self.assertEqual(self.queued(), [("quiet", "")])

    def test_off_the_menu_a_failure_and_the_cap_go_todays_way(self):
        for setup in (lambda: setattr(self.desk, "answer", "banana"),
                      lambda: setattr(self.desk, "err", "slower than 12 s"),
                      lambda: setattr(self.desk, "cap", True)):
            self.desk.err, self.desk.cap = None, False
            setup()
            self.dm.inbox.put(("nudgedesk", {"t": time.time(), "prev": -5.0, "minutes": 5}))
            self.work()
            self.assertEqual(self.queued(), [("quiet", "")])
            self.assertEqual(self.told("nudge"), [])

    def test_nobody_to_ask_and_no_push_reaches_the_dm_with_no_desk_call(self):
        bridge.HAND_STATE = {"tutorial": {"t": time.time(), "users": [], "tokens": [], "score": {}}}
        self.nudge("ASK Miri: Miri?")
        self.assertEqual(self.desk.asked, [])
        self.assertEqual(self.queued(), [("quiet", "")])

    def test_a_table_that_woke_meanwhile_gets_nothing(self):
        self.desk.answer = "ASK Lambert: Lambert, what do you do?"
        self.dm.inbox.put(("nudgedesk", {"t": time.time() - 10, "prev": -5.0, "minutes": 5}))
        self.dm.sched.activity(time.time())
        self.work()
        self.assertEqual((self.desk.asked, self.told("nudge"), self.queued()), ([], [], []))

    # -- the watch --
    def trip(self, mine=False, note="cold air from below, a smell of tallow; the body under the sacks stays hidden"):
        ev = {"kind": "move", "token": "Miri Starling (Tutorial)", "pc": True, "t": time.time(), "mode": "tutorial",
              "alerts": [{"id": "w1", "name": "cellar", "note": note, "what": "Miri Starling (Tutorial) entered",
                          **({"mine": True} if mine else {})}]}
        self.dm.observe([ev])

    def test_a_watch_is_told_from_its_note(self):
        self.trip()
        self.assertTrue(self.dm._watch_take(time.time()))
        self.assertEqual(self.dm.sched.pending, [])
        self.desk.answer = "Cold air breathes up the stair, thick with tallow.\n\nWhat do you do, Miri?"
        self.work()
        self.assertEqual(self.dm.turns, [])
        self.assertIn("Cold air breathes", self.told("watch")[0]["text"])
        self.assertIn("the body under the sacks stays hidden", self.desk.asked[0])
        pre = self.dm._take_prefix()
        self.assertIn('Watch "cellar" tripped', pre)
        self.assertIn('Told: "Cold air breathes', pre)
        self.assertEqual(self.usage()[-1]["kind"], "roll:watch")

    def test_a_mine_watch_a_thin_note_and_zero_wounds_stay_the_dms(self):
        for setup in (lambda: self.trip(mine=True), lambda: self.trip(note="cellar"),
                      lambda: self.dm.observe([{"kind": "vital", "field": "wounds", "pc": True, "actor": "Miri",
                                                "old": 2, "new": 0, "t": time.time()}])):
            self.dm.sched.take()
            setup()
            self.assertFalse(self.dm._watch_take(time.time()))
            self.assertTrue(self.dm.sched.pending)                    # left for today's alert turn
        self.assertEqual(self.desk.asked, [])

    def test_a_hand_back_or_a_refusal_is_todays_alert_turn(self):
        for answer in ("> Desk: to the DM the note means an ambush", "You tripped a watch. Miri?"):
            self.dm.turns.clear()
            self.dm.prefix = []
            self.trip()
            self.assertTrue(self.dm._watch_take(time.time()))
            self.desk.answer = answer
            self.work()
            self.assertEqual([t["kind"] for t in self.dm.turns], ["alert"], answer)
            self.assertIn(RD.NOTHING_TOLD_ALERT, self.dm.prefix)
            self.assertTrue(self.dm.sched.pending)                    # the lines are back for the DM's prompt
            self.assertEqual(self.told("watch"), [])
            self.dm.sched.take()

    def test_quiet_tells_nothing_and_says_so(self):
        self.trip()
        self.dm._watch_take(time.time())
        self.desk.answer = "> (quiet)"
        self.work()
        self.assertEqual((self.dm.turns, self.told("watch")), ([], []))
        self.assertIn("Told: nothing", self.dm._take_prefix())

    def test_with_the_switch_on_sonnet_nothing_differs(self):
        self.config(nudges=ON, watches={"tutorial": "sonnet"})
        self.trip()
        self.assertFalse(self.dm._watch_take(time.time()))

    def test_get_rolldesk_shows_the_nudges_and_watches_switches(self):
        # PC step 2026-11-26: GET /rolldesk's config left them out
        self.config(nudges=ON, watches=ON)
        c = bridge.roll_status()["config"]
        self.assertEqual(c["nudges"]["tutorial"], "haiku")
        self.assertEqual(c["watches"]["campaign"], "sonnet")

    def test_the_on_line_names_the_jobs_once_per_conversation(self):
        line = self.dm._roll_tell_dm()
        self.assertEqual(line, RD.on_line(["rolls", "nudges", "watches"]))
        with self.dm.lock:
            self.dm._roll_said()
        self.assertEqual(self.dm._roll_tell_dm(), "")
        self.config(nudges=ON)                                        # watches back to sonnet: said again
        self.assertEqual(self.dm._roll_tell_dm(), RD.on_line(["rolls", "nudges"]))


if __name__ == "__main__":
    unittest.main()
