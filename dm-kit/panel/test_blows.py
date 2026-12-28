"""Routine blows told by code (#88 Build 1): python -m unittest test_blows -v"""
import json
import os
import unittest

import blows as BL
import bridge
from test_do_lines import BridgeBase, assistant, TXT, RESULT


def blow(hit=True, atk_pc=False, def_pc=True, atk="Bandit 2", dfn="Miri Starling (Tutorial)", lost=4, after=9, part="left arm",
         routine=True, why=None, ranged=False):
    return {"attacker": {"name": atk, "tokenId": "a", "pc": atk_pc}, "defender": {"name": dfn, "tokenId": "d", "pc": def_pc},
            "hit": hit, "part": part if hit else None, "lost": lost if hit else 0, "before": after + lost, "after": after,
            "max": 14, "ranged": ranged, "routine": routine, "why": why}


BLOCK = """[blow lines]
Bandit hits: The bandit's cudgel cracks against {pc}'s {part}.
Bandit hits: A second swing finds {pc}.
Bandit misses: The cudgel whistles past {pc}.
Bandit is hit: {pc}'s blade bites the bandit's {part}.
Bandit is missed: The bandit twists away from {pc}.
Bandit Chief hits: The chief's axe catches {pc} on the {part}.
[/blow lines]"""


class TestTheBlock(unittest.TestCase):
    def test_blocks_are_cut_and_an_open_one_is_seen(self):
        rest, bodies = BL.take_blocks("The fight is on.\n\n" + BLOCK + "\n\nWhat do you do?")
        self.assertEqual(rest, "The fight is on.\n\nWhat do you do?")
        self.assertEqual(len(bodies), 1)
        self.assertTrue(BL.open_block("x\n[blow lines]\nBandit hits: a"))
        self.assertFalse(BL.open_block("x\n" + BLOCK))
        self.assertEqual(BL.take_blocks("plain"), ("plain", []))

    def test_the_parser_refuses_what_code_cannot_fill(self):
        lines, refused = BL.parse("Bandit hits: It lands on {pc}.\n"
                                  "Bandit misses: It misses {pc}'s {part}.\n"
                                  "Bandit hits: {pc} loses 4 Wounds.\n"
                                  "Bandit hits: {name} is struck.\n"
                                  "Just a sentence.\n"
                                  "- **Bandit** is hit: {pc} strikes true.\n")
        self.assertEqual([(x["foe"], x["kind"]) for x in lines], [("Bandit", "hits"), ("Bandit", "is hit")])
        why = " | ".join(w for _, w in refused)
        self.assertIn("a miss has no hit location", why)
        self.assertIn("a number", why)
        self.assertIn("unknown gap {name}", why)
        self.assertIn("not \"<foe> hits", why)

    def test_a_line_is_used_once_and_a_used_up_kind_is_said_once(self):
        b = BL.Book()
        self.assertEqual(b.add(BL.take_blocks(BLOCK)[1], 3), (6, 0))
        self.assertEqual(b.add(BL.take_blocks(BLOCK)[1], 3), (0, 0))          # the same lines twice are one set
        got = [b.pick("Bandit 2", "hits"), b.pick("Bandit 1", "hits"), b.pick("Bandit 1", "hits")]
        self.assertEqual(got[2], None)
        self.assertEqual(len(set(got[:2])), 2)
        self.assertIn("chief's axe", b.pick("Bandit Chief", "hits"))          # the longest name wins
        self.assertIsNone(b.pick("Wolf", "hits"))                             # no line for it: no notice either
        b.pick("Bandit 1", "hits")
        n = b.notice()
        self.assertEqual(n.count("Bandit hits"), 1)
        self.assertIn("told by their facts alone", n)
        self.assertEqual(b.notice(), "")
        b.add(["Bandit hits: Once more {pc} is struck."])
        self.assertEqual(b.pick("Bandit 3", "hits"), "Once more {pc} is struck.")
        self.assertEqual(b.left()["Bandit hits"], 0)

    def test_refused_lines_are_named_once(self):
        b = BL.Book()
        b.add(["Bandit hits: {pc} takes 3 Wounds."])
        self.assertIn("were refused", b.notice())
        self.assertEqual(b.notice(), "")

    def test_a_new_fight_keeps_only_this_turns_lines(self):
        b = BL.Book()
        b.add(["Wolf hits: Teeth find {pc}."], 1)
        b.add(["Bandit hits: It lands on {pc}."], 2)
        b.start(2)
        self.assertEqual(list(b.left()), ["Bandit hits"])
        b.clear()
        self.assertEqual(b.left(), {})


class TestTheTelling(unittest.TestCase):
    def test_a_hit_on_a_pc_says_wounds_lost_and_left(self):
        t = BL.telling(blow(), "The cudgel cracks against {pc}'s {part}.")
        self.assertEqual(t, "The cudgel cracks against Miri's left arm.\n\n> Miri, left arm: 4 Wounds lost, 9 left.")

    def test_a_hit_on_a_foe_never_says_what_it_has_left(self):
        t = BL.telling(blow(atk_pc=True, def_pc=False, atk="Miri Starling", dfn="Bandit 2", lost=1), "{pc} cuts the {foe}.")
        self.assertEqual(t, "Miri cuts the Bandit 2.\n\n> Bandit 2, left arm: 1 Wound lost.")

    def test_a_miss_with_a_line_has_no_facts_and_without_one_says_so(self):
        self.assertEqual(BL.telling(blow(hit=False), "It whistles past {pc}."), "It whistles past Miri.")
        self.assertEqual(BL.telling(blow(hit=False)), "> Bandit 2's attack on Miri misses.")
        self.assertEqual(BL.telling(blow(hit=False, ranged=True)), "> Bandit 2's shot at Miri misses.")

    def test_no_line_left_tells_the_facts_alone(self):
        self.assertEqual(BL.telling(blow(lost=0)), "> Bandit 2 hits Miri, left arm: no Wounds lost: armour and Toughness took it, 9 left.")

    def test_kinds(self):
        self.assertEqual(BL.kind_of(blow())[:2], ("Bandit 2", "hits"))
        self.assertEqual(BL.kind_of(blow(hit=False))[1], "misses")
        self.assertEqual(BL.kind_of(blow(atk_pc=True, def_pc=False, atk="Miri", dfn="Bandit 2"))[:2], ("Bandit 2", "is hit"))
        self.assertIsNone(BL.kind_of(blow(atk_pc=False, def_pc=False)))       # an NPC on an NPC: facts alone

    def test_the_told_block_carries_the_full_result_without_sheets(self):
        t = BL.told_block([{"said": "It lands.\n\n> Miri, body: 2 Wounds lost, 7 left.",
                            "result": "[Fight, from the DM Helper.] Bandit 2 hit Miri.\n[Turn sheets, from the DM Helper. x]"}])
        self.assertTrue(t.startswith("[Told to the table by code, blows:"))
        self.assertIn('1. Told: "It lands. > Miri, body: 2 Wounds lost, 7 left."', t)
        self.assertIn("Result: [Fight, from the DM Helper.] Bandit 2 hit Miri.", t)
        self.assertNotIn("Turn sheets", t)


class TestOrders(unittest.TestCase):
    REPLY = ("The bandits close in.\n> Move: Bandit 1 to Miri\n> Attack: Bandit 1 -> Miri, Hand Weapon\n"
             "> Move: Bandit 2 to Gundrik\n> **Attack:** Bandit 2 -> Gundrik, Hand Weapon\n> Combat: next\n"
             "[whisper Miri]\n> Attack: never\n[/whisper]\n")

    def test_orders_are_in_the_order_written_and_a_leading_move_is_left_out(self):
        o = BL.orders(self.REPLY)
        self.assertEqual([x["k"] for x in o], ["attack", "move", "attack", "combat"])
        self.assertEqual(o[2]["line"], "> Attack: Bandit 2 -> Gundrik, Hand Weapon")
        self.assertEqual(BL.orders("> Move: Bandit 1 to Miri\nHe waits."), [])

    def test_magic_lines_are_orders_too(self):   # #93: a cast plays in its place among the attacks
        o = BL.orders("> Move: Cult Magus to the altar\n> **Cast:** Cult Magus, Dart on Miri\n> Attack: Bandit on Miri\n"
                      "> Channel: Cult Magus, Blast\n> Pray: Priest, Blessing of Healing on Bandit")
        self.assertEqual([x["k"] for x in o], ["cast", "attack", "channel", "pray"])
        self.assertEqual(o[0]["line"], "> Cast: Cult Magus, Dart on Miri")

    def test_the_do_chore_keeps_only_the_leading_move(self):
        lines = ["> Move: Bandit 1 to Miri", "> Do: light torch, on", "> Move: Bandit 2 to Gundrik"]
        self.assertEqual(BL.keep_do(lines, BL.orders(self.REPLY)), lines[:2])


class TestTheSwitch(unittest.TestCase):
    def test_the_file_and_the_tests_own(self):
        self.assertEqual(BL.load_config("/nowhere")["blows"], {"campaign": "dm", "tutorial": "dm"})
        cfg = {"blows": {"campaign": "dm", "tutorial": "code"}}
        self.assertEqual(BL.switch(cfg, "tutorial"), "code")
        self.assertEqual(BL.switch(cfg, "tutorial", ("dm", 100), now=50), "dm")
        self.assertEqual(BL.switch(cfg, "tutorial", ("dm", 100), now=150), "code")

    def test_the_shipped_file_parses(self):
        with open(os.path.join(os.path.dirname(os.path.abspath(BL.__file__)), "blows-config.json"), encoding="utf-8") as f:
            self.assertEqual(set(json.load(f)["blows"]), {"campaign", "tutorial"})


RESULT_LINE = "[Fight, from the DM Helper.] Bandit 2 hit Miri Starling (Tutorial): 4 Wounds.\n[Turn sheets, from the DM Helper. Bandit 2]"


class TestTheBridge(BridgeBase):
    def setUp(self):
        super().setUp()
        self.saved_blows = (bridge.BLOWS_CONFIG, bridge.BLOWS_LOG)
        bridge.BLOWS_CONFIG = os.path.join(self.tmp, "blows-config.json")
        bridge.BLOWS_LOG = os.path.join(self.tmp, "blows.log")
        bridge.BLOW_HOLD.clear()
        self.switch("code")
        self.dm.fresh_if_stale = lambda: None
        self.dm._roll_take = lambda *a, **k: False

    def tearDown(self):
        bridge.BLOWS_CONFIG, bridge.BLOWS_LOG = self.saved_blows
        bridge.BLOW_HOLD.clear()
        super().tearDown()

    def switch(self, to):
        with open(bridge.BLOWS_CONFIG, "w") as f:
            json.dump({"blows": {"campaign": "dm", "tutorial": to}}, f)

    def usage(self):
        try:
            with open(bridge.USAGE_LOG) as f:
                return [json.loads(l) for l in f]
        except FileNotFoundError:
            return []

    def test_a_routine_blow_is_told_by_code_and_waits_in_the_told_block(self):
        self.run_turn("player", [assistant(TXT("Steel rings.\n\n" + BLOCK + "\n\nWhat do you do?")), RESULT])
        self.assertEqual(self.table_text(), "Steel rings.\n\nWhat do you do?")
        self.assertEqual(self.dm.say(RESULT_LINE, kind="roll", blow=blow()), "told")
        item = self.queued()[0]
        self.assertEqual(item[0], "blow")
        self.dm._blow_tell(item[1])
        e = self.dm.state["history"][-1]
        self.assertEqual((e["role"], e["desk"]), ("dm", "blow"))
        self.assertIn("Miri", e["text"])
        self.assertIn("> Miri, left arm: 4 Wounds lost, 9 left.", e["text"])
        self.assertEqual([r["kind"] for r in self.usage() if r["kind"] != "player"], ["blow"])
        pre = self.dm._take_prefix()
        self.assertIn("[Told to the table by code, blows:", pre)
        self.assertIn("Result: [Fight, from the DM Helper.] Bandit 2 hit Miri Starling (Tutorial): 4 Wounds.", pre)
        self.assertNotIn("Turn sheets", pre)
        self.assertEqual(self.dm._take_prefix(), "")
        self.assertEqual(bridge.blows_status()["config"]["tutorial"], "code")

    def test_a_blow_told_from_an_empty_set_asks_the_holder_for_lines_once_a_foe(self):
        # a fight code started (the PC step's played fight, 2026-12-13): no "Combat started" note ever asked
        for _ in range(2):
            self.assertEqual(self.dm.say(RESULT_LINE, kind="roll", blow=blow()), "told")
            self.dm._blow_tell(self.queued()[-1][1])
        pre = self.dm._take_prefix()
        self.assertEqual(pre.count("the set has no line for Bandit 2."), 1)
        self.assertIn("[blow lines]", pre)
        self.assertEqual(self.dm.say(RESULT_LINE, kind="roll", blow=blow()), "told")
        self.dm._blow_tell(self.queued()[-1][1])
        self.assertNotIn("the set has no line", self.dm._take_prefix())

    def test_the_switch_on_dm_and_a_blow_that_is_not_routine_go_to_the_holder(self):
        self.assertEqual(self.dm.say(RESULT_LINE, kind="roll", blow=blow(routine=False, why="a Critical")), "dm")
        self.switch("dm")
        self.assertEqual(self.dm.say(RESULT_LINE, kind="roll", blow=blow(), stop=" The run stopped here."), "dm")
        with open(bridge.BLOWS_LOG) as f:
            whys = [json.loads(l)["why"] for l in f]
        self.assertEqual(whys, ["a Critical", "the switch is on dm"])
        self.assertFalse(any(e.get("desk") == "blow" for e in self.dm.state["history"]))
        rolls = [e["text"] for e in self.dm.state["history"] if e["role"] == "roll"]
        self.assertEqual(len(rolls), 2)

    def test_the_tests_own_switch(self):
        self.switch("dm")
        self.assertTrue(bridge.blows_hold({"mode": "tutorial", "set": "code", "seconds": 60})["ok"])
        self.assertEqual(self.dm.blow_switch(), "code")
        self.assertFalse(bridge.blows_hold({"mode": "tutorial", "set": "haiku"})["ok"])
        bridge.blows_hold({"mode": "tutorial", "seconds": 0})
        self.assertEqual(self.dm.blow_switch(), "dm")

    def test_a_replys_fight_lines_ride_on_its_entry_in_order(self):
        self.run_turn("player", [assistant(TXT(TestOrders.REPLY)), RESULT])
        e = [x for x in self.dm.state["history"] if x["role"] == "dm"][-1]
        self.assertEqual([o["k"] for o in e["orders"]], ["attack", "move", "attack", "combat"])
        self.switch("dm")                                   # the order is kept whatever the switch says
        self.run_turn("player", [assistant(TXT(TestOrders.REPLY)), RESULT])
        e = [x for x in self.dm.state["history"] if x["role"] == "dm"][-1]
        self.assertEqual(len(e["orders"]), 4)
        self.run_turn("player", [assistant(TXT("He waits.\n> Move: Bandit 1 to Miri")), RESULT])
        e = [x for x in self.dm.state["history"] if x["role"] == "dm"][-1]
        self.assertNotIn("orders", e)

    def test_fight_lines_never_delivered_are_not_the_next_replys(self):
        self.dm.turn_orders = [{"k": "attack", "line": "> Attack: Bandit 1 on Miri"}]
        self.dm._begin_turn("player", None)
        self.assertIsNone(self.dm.turn_orders)

    def test_a_fight_with_no_lines_asks_for_some_once(self):
        self.dm.say("Combat started. Round 1.", kind="roll")
        self.queued()
        pre = self.dm._take_prefix()
        self.assertIn("Put a [blow lines] block in your next reply", pre)
        self.assertIn(BL.PART_GUIDE, pre)
        self.assertEqual(self.dm._take_prefix(), "")


class TestTheReportAndTheCheck(unittest.TestCase):
    def test_the_usage_report_counts_blows_apart_from_turns(self):
        import usage_report as UR
        recs = [{"t": 1.0, "mode": "tutorial", "kind": "blow", "told": True, "line": True},
                {"t": 2.0, "mode": "tutorial", "kind": "blow", "told": True, "line": False},
                {"t": 3.0, "mode": "tutorial", "kind": "blow", "told": False, "why": "a Critical"}]
        s = UR.summarize(recs)["tutorial"]
        self.assertEqual(s["turns"], 0)
        self.assertEqual((s["blows"]["told"], s["blows"]["lines"], s["blows"]["holder"]), (2, 1, 1))
        self.assertEqual(s["blows"]["why"], {"a Critical": 1})

    def test_check_malus_says_where_blows_go(self):
        import tempfile
        import check_malus as cm
        r = cm.check_blows({}, {})                                  # the repo's own file
        self.assertEqual(r["id"], "blows")
        self.assertIn("blows", cm.ORDER)
        with tempfile.TemporaryDirectory() as d:
            cfg = os.path.join(d, "b.json")
            with open(cfg, "w") as f:
                json.dump({"blows": {"campaign": "dm", "tutorial": "code"}}, f)
            r = cm.check_blows({}, {}, config=cfg)
            self.assertEqual(r["state"], "ok")
            self.assertIn("told by code, no DM turn in the sandbox", r["detail"])
            self.assertIsNone(cm.check_blows({}, {}, config=os.path.join(d, "none.json")))


if __name__ == "__main__":
    unittest.main()
