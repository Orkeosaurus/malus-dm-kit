"""Bridge tests for matching by meaning (meaning.py, world cards #114 Build 3): the "[Maybe meant ...]" line on the DM's
story prompts from players' own lines only, after the world block, never a summary, never a card the prompt brought,
once a conversation, nothing while off, not loaded, slow or failing, the peek and GET /world. A word-counting stand-in
embedder; no model, no Claude, no Foundry. Run in the panel folder:  python -m unittest test_meaning_bridge -v
"""
import json
import os
import time
import unittest
from unittest import mock

import bridge
import meaning as MN
import usage as U
import world_cards as WC
from test_meaning import Bag
from test_world_cards_bridge import Base

LEAD = MN.LINE_LEAD
BELL_LINE = "[As Miri, played by Sable] Could someone ring a temple bell to wake the whole town?"


class MeaningBase(Base):
    def setUp(self):
        super().setUp()
        # The game's limit is 300 ms a prompt (meaning.DEFAULTS), and these tests met it for real: on a busy machine the
        # stand-in itself was "slow" and a test failed now and then (review 2027-01-02). Here a prompt may wait 30 s; the
        # test of the limit sets its own.
        limit = mock.patch.dict(MN.DEFAULTS, {"max_ms": 30000})
        limit.start()
        self.addCleanup(limit.stop)
        self.saved_meaning, self.saved_npc_dir = bridge.MEANING, bridge.NPC_DIR
        bridge.NPC_DIR = os.path.join(self.tmp, "npcs")              # the campaign's: never the kit's own here
        os.makedirs(bridge.NPC_DIR)
        self.conf = os.path.join(self.tmp, "world-config.json")
        self.set_conf({"threshold": 0.3})
        self.bag = Bag()
        bridge.MEANING = MN.Host(bridge.DM_DIR, self.conf, os.path.join(self.tmp, "cache"), WC.load,
                                 bridge.N.load, log=lambda m: None, loader=lambda model, folder: self.bag)
        bridge.MEANING.start(wait=True)
        self.assertEqual(bridge.MEANING.state, "ready", bridge.MEANING.error)

    def tearDown(self):
        bridge.MEANING, bridge.NPC_DIR = self.saved_meaning, self.saved_npc_dir
        super().tearDown()

    def set_conf(self, data):
        with open(self.conf, "w", encoding="utf-8") as f:
            json.dump(data, f)

    def maybe(self, p):
        return next((l for l in p.splitlines() if l.startswith(LEAD)), None)


class Prompt(MeaningBase):
    def test_a_line_in_other_words_brings_the_card_by_name_and_path_after_the_world_block(self):
        p = self.prompt(BELL_LINE)
        line = self.maybe(p)
        self.assertIsNotNone(line, p)
        self.assertIn("The bell rule (sandbox\\world\\the-bell-rule.md)", line)
        self.assertNotIn("Hard Strength", p)                         # never the card's summary
        self.assertNotIn(WC.HEADER, p)                               # nothing brought it by name or words
        self.assertLess(p.index(line), p.index("Could someone ring a temple bell"))
        self.assertIn("guide/records/world-cards.md", p)             # the part comes with the line
        self.assertEqual(self.dm.turn_meaning, 1)
        self.assertEqual(self.dm._world().meant, {"the-bell-rule"})

    def test_once_a_conversation_and_again_in_a_new_one(self):
        self.assertIsNotNone(self.maybe(self.prompt(BELL_LINE)))
        self.assertIsNone(self.maybe(self.prompt(BELL_LINE)))
        self.dm.state["session_id"] = None                          # a fresh conversation
        self.assertIsNotNone(self.maybe(self.prompt(BELL_LINE)))

    def test_a_card_named_in_the_prompt_is_never_pointed_to(self):
        p = self.prompt("[As Miri, played by Sable] The bell rule: may I ring a temple bell to wake the town?")
        self.assertIn("The bell rule (ruling)", p)                    # brought by name, summary and all
        line = self.maybe(p) or ""
        self.assertNotIn("the-bell-rule", line)

    def test_an_npc_named_or_brought_by_the_place_is_never_pointed_to(self):
        self.write(bridge.SANDBOX_NPC_DIR, "marta-holz", "---\nname: Marta Holz\naliases: [Marta]\nrole: keeper of the "
                   "toll inn\nseen_as: A brisk innkeeper\nplace: The Old Toll Inn\nmet: true\n---\n## Wants\n- Her toll\n")
        line = self.maybe(self.prompt("[As Miri, played by Sable] Marta, you brisk innkeeper, who keeps the toll inn?")) or ""
        self.assertNotIn("marta-holz", line)
        bridge.TABLE["scene"] = "Toll Inn Map"                       # the place brings its people
        self.dm.state["session_id"] = None
        line = self.maybe(self.prompt("[As Miri, played by Sable] I look for the brisk innkeeper keeper of this inn.")) or ""
        self.assertNotIn("marta-holz", line)
        self.assertNotIn("the-old-toll-inn", line)

    def test_code_lines_and_rolls_never_count(self):
        p = self.prompt("[As Miri, played by Sable] I look around.", digest="Someone rang a temple bell to wake the town.")
        self.assertIsNone(self.maybe(p))
        p = self.dm._compose("roll", "Miri rolled Perception: 23 against 30, a temple bell to wake the town", self.cfg)
        self.assertIsNone(self.maybe(p))

    def test_a_whisper_counts(self):
        p = self.prompt("[Private whisper from Sable (Miri). Only you and Miri's player can see it; answer in a "
                        "[whisper Miri] block.]\nCould I ring a temple bell to wake the whole town?")
        self.assertIsNotNone(self.maybe(p), p)

    def test_off_not_loaded_slow_or_failing_and_names_still_work(self):
        self.set_conf({"meaning": False, "threshold": 0.3})
        p = self.prompt("[As Miri, played by Sable] The toll rights, and a temple bell to wake the town?")
        self.assertIsNone(self.maybe(p))
        self.assertIn(WC.HEADER, p)                                  # names work as before
        self.set_conf({"threshold": 0.3})
        bridge.MEANING = None                                        # not loaded (a unit test, or before main())
        self.assertIsNone(self.maybe(self.prompt(BELL_LINE)))
        h = MN.Host(bridge.DM_DIR, self.conf, os.path.join(self.tmp, "cache2"), WC.load, bridge.N.load,
                    loader=lambda model, folder: Bag())
        h.start(wait=True)
        bridge.MEANING = h
        self.set_conf({"threshold": 0.3, "max_ms": 50})              # the limit, and an embedder far slower than it
        h.matcher.embed = Bag(delay=3.0)                             # slow: this prompt goes without
        self.dm.state["session_id"] = None
        t0 = time.time()
        p = self.prompt(BELL_LINE)
        self.assertLess(time.time() - t0, 2.5)
        self.assertIsNone(self.maybe(p))
        self.assertIn("Could someone ring a temple bell", p)
        with open(bridge.LOG, encoding="utf-8") as f:
            self.assertIn("meaning (tutorial): no line this prompt: slow", f.read())
        time.sleep(3.2)                                              # (its work ends in the background)
        self.set_conf({"threshold": 0.3})
        h.matcher.embed = Bag(fail=True)
        self.assertIsNone(self.maybe(self.prompt(BELL_LINE)))

    def test_world_cards_switched_off_are_never_pointed_to(self):
        self.cfg["world_cards"] = False
        self.assertIsNone(self.maybe(self.prompt(BELL_LINE)))

    def test_with_world_cards_off_an_npc_is_still_pointed_to_once_a_conversation(self):
        self.write(bridge.SANDBOX_NPC_DIR, "wilma-bell", "---\nname: Wilma\nrole: ringer of the temple bell that wakes "
                   "the whole town\nmet: true\n---\n## Wants\n- Quiet\n")
        self.cfg["world_cards"] = False
        line = "[As Miri, played by Sable] Who rings the temple bell to wake the whole town?"
        self.assertIn("wilma-bell", self.maybe(self.prompt(line)) or "")
        self.assertIsNone(self.maybe(self.prompt(line)))
        self.dm.state["session_id"] = None                          # a fresh conversation: once more
        self.assertIn("wilma-bell", self.maybe(self.prompt(line)) or "")

    def test_off_held_or_loading_reads_no_card(self):
        read = []
        saved = bridge.meaning_items
        bridge.meaning_items = lambda mode, c=None: (read.append(mode), saved(mode, c))[1]
        try:
            bridge.MEANING.held = True
            self.assertIsNone(self.maybe(self.prompt(BELL_LINE)))
            bridge.MEANING.held = False
            self.set_conf({"meaning": False})
            self.assertIsNone(self.maybe(self.prompt(BELL_LINE)))
            self.assertEqual(read, [])
            self.set_conf({"threshold": 0.3})
            bridge.MEANING.start(wait=True)
            self.assertIsNotNone(self.maybe(self.prompt(BELL_LINE)))
            self.assertEqual(read, ["tutorial"])
        finally:
            bridge.meaning_items = saved

    def test_the_fight_desk_gets_none(self):
        class Desk:
            cards = bridge.N.Recall(bridge.SANDBOX_NPC_DIR)
        p = self.dm._compose("player", BELL_LINE, self.cfg, desk=Desk())
        self.assertIsNone(self.maybe(p))

    def test_the_campaign_never_points_to_the_sandboxs_cards(self):
        d = bridge.DM("campaign")
        d.state["session_id"] = "c1"
        d._context = lambda c, alerts=True: ([], "")
        d._fetch_state = lambda why: ""
        bridge.TABLE["mode"] = "campaign"
        self.assertIsNone(self.maybe(d._compose("player", BELL_LINE, self.cfg)))

    def test_the_usage_line_counts_cards_pointed_to(self):
        self.prompt(BELL_LINE)
        self.dm.meter = U.TurnMeter()
        self.dm.turn_kind = "player"
        self.dm._metered({"type": "result", "usage": {"input_tokens": 1, "output_tokens": 1}})
        with open(bridge.USAGE_LOG, encoding="utf-8") as f:
            rec = [json.loads(l) for l in f if l.strip()][-1]
        self.assertEqual(rec["meaning"], 1)


class Endpoints(MeaningBase):
    def peek(self, **kw):
        return bridge.world_peek(dict({"mode": "tutorial"}, **kw))

    def test_peek_brings_the_line_with_its_own_recall(self):
        r = self.peek(said=BELL_LINE, reset=True)
        self.assertIn("The bell rule (sandbox\\world\\the-bell-rule.md)", r["meaning"])
        self.assertEqual((r["meaning_why"], r["meant"]), ("", ["the-bell-rule"]))
        self.assertEqual(self.peek(said=BELL_LINE)["meaning"], "")             # once a conversation
        self.assertIn("the-bell-rule", self.peek(said=BELL_LINE, reset=True)["meaning"])
        self.assertEqual(self.dm._world().meant, set())                        # never the DM's
        self.assertEqual(self.peek(text="a temple bell to wake the town", reset=True)["meaning"], "")   # code's text

    def test_held_off_for_a_while_and_let_go_never_over_the_relay(self):
        self.assertFalse(bridge.meaning_post({"hold": True, "via": "relay"})["ok"])
        r = bridge.meaning_post({"hold": True})
        self.assertTrue(r["ok"] and r["held"])
        p = self.prompt("[As Miri, played by Sable] The toll rights, and a temple bell to wake the town?")
        self.assertIsNone(self.maybe(p))
        self.assertIn(WC.HEADER, p)                                  # names work as before
        self.assertEqual(self.peek(said=BELL_LINE, reset=True)["meaning_why"], "held")
        self.assertFalse(bridge.meaning_post({"hold": False})["held"])
        self.assertIn("the-bell-rule", self.peek(said=BELL_LINE, reset=True)["meaning"])
        bridge.MEANING = None
        self.assertFalse(bridge.meaning_post({"hold": True})["ok"])

    def test_get_world_says_how_it_stands(self):
        r = bridge.world_get("tutorial")
        m = r["meaning"]
        self.assertEqual((m["state"], m["threshold"], m["pinned"], m["model"]), ("ready", 0.3, True, "BAAI/bge-small-en-v1.5"))
        self.assertEqual(m["paraphrases"][1], 20)
        self.assertIn("meant", r)
        bridge.MEANING = None
        self.assertEqual(bridge.world_get("tutorial")["meaning"]["state"], "idle")


if __name__ == "__main__":
    unittest.main()
