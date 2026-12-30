"""Bridge tests for world cards and scene summaries (world_cards.py, #114 Build 1): the world block after the NPC block
on the DM's story prompts, the DM's own replies, arrival and a place's people, [note scene] filed into tonight's file,
the reminder once a seam, a conversation's first prompt, the peek endpoint and the sandbox reset.
No Claude, no Foundry. Run in the panel folder:  python -m unittest test_world_cards_bridge -v
"""
import json
import os
import shutil
import tempfile
import time
import unittest

import active as AC
import bridge
import npc_cards as N
import refresh as RF
import usage as U
import watch as W
import world_cards as WC

INN = """---
name: The Old Toll Inn
kind: place
aliases: [the toll inn]
words: [stable yard]
scene: [Toll Inn Map]
tied: [the-toll-rights, marta-holz]
status: standing
known: true
about: Coaching inn on the old toll road
---
## What it is
- A coaching inn by a disused toll gate
"""
RIGHTS = """---
name: The toll rights
kind: lore
words: [toll]
place: The Old Toll Inn
status: open
about: Who may take the toll at the old gate
---
## Said
- The toll died with Marta's husband
## Truth
- The right passed to Marta by his will
"""
BELL = """---
name: The bell rule
kind: ruling
words: [ring the bell]
about: Ringing a temple bell to wake a town
---
## Ruling
- Anyone may ring it; a Hard Strength test, Core p. 100 checked
"""
MARTA = "---\nname: Marta Holz\naliases: [Marta]\nplace: The Old Toll Inn\nmet: true\n---\n## Wants\n- Her toll back\n"
UDO = "---\nname: Udo Brenner\naliases: [Udo]\nplace: Elsewhere\nmet: true\n---\n## Wants\n- A drink\n"


class Base(unittest.TestCase):
    KEYS = ("LOG", "LOGDIR", "ALERT_LOG", "PROMPT_LOG", "SCREEN_LOG", "USAGE_LOG", "WHISPER_FILE", "STATE_FILES", "TABLE",
            "cfg", "DMS", "SANDBOX_DIR", "SANDBOX_NPC_DIR", "SANDBOX_START", "SANDBOX_HANDOUT_DIR", "SANDBOX_LOG",
            "NPCS_SANDBOX", "SCRIBE", "TABLEWATCH", "WORLD_DIR", "SCENE_DIR")

    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.saved = {k: getattr(bridge, k) for k in self.KEYS}
        self.saved_worker = bridge.DM._worker
        bridge.LOGDIR = os.path.join(self.tmp, "logs")
        os.makedirs(bridge.LOGDIR)
        for k in ("LOG", "ALERT_LOG", "PROMPT_LOG", "SCREEN_LOG"):
            setattr(bridge, k, os.path.join(self.tmp, k.lower() + ".log"))
        bridge.USAGE_LOG = os.path.join(self.tmp, "usage.jsonl")
        bridge.WHISPER_FILE = os.path.join(self.tmp, "whispers.json")
        bridge.STATE_FILES = {"campaign": os.path.join(self.tmp, "state.json"), "tutorial": os.path.join(self.tmp, "st.json")}
        bridge.SANDBOX_DIR = os.path.join(self.tmp, "sandbox")
        bridge.SANDBOX_NPC_DIR = os.path.join(bridge.SANDBOX_DIR, "npcs")
        bridge.SANDBOX_START = os.path.join(bridge.SANDBOX_DIR, "start")
        bridge.SANDBOX_HANDOUT_DIR = os.path.join(bridge.SANDBOX_DIR, "handouts")
        bridge.SANDBOX_LOG = os.path.join(bridge.SANDBOX_DIR, "sandbox-log.md")
        bridge.WORLD_DIR = os.path.join(self.tmp, "world")          # the campaign's: never the kit's own here
        bridge.SCENE_DIR = os.path.join(self.tmp, "scenes")
        bridge.SCRIBE = None
        bridge.TABLEWATCH = RF.TableWatch()
        self.world = os.path.join(bridge.SANDBOX_DIR, "world")
        self.scenes = os.path.join(bridge.SANDBOX_DIR, "scenes")
        for d in (bridge.SANDBOX_NPC_DIR, self.world):
            os.makedirs(d)
        self.write(self.world, "the-old-toll-inn", INN)
        self.write(self.world, "the-toll-rights", RIGHTS)
        self.write(self.world, "the-bell-rule", BELL)
        self.write(bridge.SANDBOX_NPC_DIR, "marta-holz", MARTA)
        self.write(bridge.SANDBOX_NPC_DIR, "udo-brenner", UDO)
        bridge.NPCS_SANDBOX = N.Recall(bridge.SANDBOX_NPC_DIR)
        bridge.TABLE = {"seen": time.time(), "paused": False, "scene": "Some Field", "mode": "tutorial", "combat": False}
        self.cfg = dict(W.DEFAULTS)
        bridge.cfg = lambda: self.cfg
        bridge.DM._worker = lambda dm: None              # no turn is ever sent to Claude
        bridge.DMS = {}
        self.dm = bridge.DM("tutorial")
        self.dm.state["session_id"] = "s1"
        self.dm.state["last_turn_end"] = time.time() - 60
        self.dm._fetch_state = lambda why: ""
        self.dm._render_beats = lambda clip, beats: None
        self.digest = ""
        self.dm._context = lambda c, alerts=True: ([], self.digest)
        bridge.DMS["tutorial"] = self.dm

    def tearDown(self):
        for k, v in self.saved.items():
            setattr(bridge, k, v)
        bridge.DM._worker = self.saved_worker
        bridge.WORLD_PEEK.clear()
        shutil.rmtree(self.tmp, ignore_errors=True)

    @staticmethod
    def write(folder, slug, text):
        os.makedirs(folder, exist_ok=True)
        with open(os.path.join(folder, slug + ".md"), "w", encoding="utf-8") as f:
            f.write(text)

    def prompt(self, text="[As Miri, played by Sable] I look around.", digest="", kind="player"):
        self.digest = (W.HEADER + "\n" + digest) if digest else ""
        return self.dm._compose(kind, text, self.cfg)


class Prompt(Base):
    def test_a_named_card_comes_after_the_npc_block(self):
        p = self.prompt("[As Miri, played by Sable] I ask Marta about the toll rights.")
        self.assertIn(WC.HEADER, p)
        self.assertIn("The toll rights (lore; The Old Toll Inn; open)", p)
        self.assertIn("Card: sandbox\\world\\the-toll-rights.md", p)
        self.assertLess(p.index("[NPC cards, from the DM Helper"), p.index(WC.HEADER))
        self.assertLess(p.index(WC.HEADER), p.index("I ask Marta about the toll rights."))
        self.assertIn("guide/records/world-cards.md", p)            # the part comes with the block, once
        self.assertEqual(self.dm.turn_world, ["the-toll-rights"])
        self.assertNotIn(WC.HEADER, self.prompt("[As Miri, played by Sable] The toll rights again."))

    def test_a_card_the_dms_reply_named_comes_on_the_next_prompt(self):
        self.dm._deliver("Marta mutters about the toll rights and spits.")
        self.assertIn("The toll rights (lore", self.prompt())

    def test_words_count_only_at_the_place_and_a_rulings_anywhere(self):
        p = self.prompt("[As Miri, played by Sable] Who takes the toll here? I ring the bell.")
        self.assertNotIn("The toll rights", p)                       # not at the inn
        self.assertIn("The bell rule (ruling)", p)                    # a ruling's words count anywhere
        bridge.TABLE["scene"] = "Toll Inn Map"
        self.dm._world().reset()
        p = self.prompt("[As Miri, played by Sable] Who takes the toll here?")
        self.assertIn("The toll rights (lore", p)

    def test_a_dms_line_never_counts_for_words(self):
        self.write(self.world, "the-stable-ghost", "---\nname: The stable ghost\nkind: lore\nwords: [ghost]\n"
                   "place: The Old Toll Inn\nabout: A tale the grooms tell\n---\n## Said\n- A groom hanged himself\n")
        bridge.TABLE["scene"] = "Toll Inn Map"
        self.prompt()                                                 # the place and its ties come first
        self.dm._deliver("Nobody sleeps in the loft for fear of the ghost.")
        self.assertNotIn("The stable ghost", self.prompt())
        self.assertIn("The stable ghost", self.prompt("[As Miri, played by Sable] What ghost?"))

    def test_arrival_brings_the_place_its_tie_and_its_people(self):
        bridge.TABLE["scene"] = "Toll Inn Map"
        p = self.prompt()
        self.assertIn("The Old Toll Inn (place; standing)", p)
        self.assertIn("The toll rights (lore", p)                     # tied
        self.assertIn("Marta Holz", p)                                # its people come in the NPC block
        self.assertIn("Her toll back", p)
        self.assertLess(p.index("Her toll back"), p.index(WC.HEADER))
        self.assertNotIn("Udo Brenner", p)
        self.assertEqual(self.dm._world().place, "the-old-toll-inn")

    def test_a_conversations_first_prompt_carries_the_active_list_in_the_names_place(self):
        """Campaign memory, Build 2 (ticket #8, answers 3 and 9): the cards in play now, a count of the rest, and the
        world cards' part still comes with it."""
        self.dm.state["session_id"] = None
        bridge.TABLE["scene"] = "Toll Inn Map"
        p = self.prompt()
        self.assertNotIn(WC.NAMES_HEADER.format(rel="sandbox\\world\\"), p)
        self.assertNotIn(N.NAMES_HEADER, p)
        self.assertIn(AC.HEADER, p)
        act = p.split(AC.HEADER)[1].split("\n\n")[0]
        self.assertIn("Where the party is (The Old Toll Inn):", act)
        self.assertIn("[sandbox\\world\\the-old-toll-inn.md]", act)
        self.assertIn("- Marta Holz:", act)
        self.assertIn("more card", act)
        self.assertNotIn("The bell rule", act)                        # a ruling tied to no place: it comes when named
        self.assertIn("guide/records/world-cards.md", p)
        self.dm.state["session_id"] = "s1"
        self.assertNotIn(AC.HEADER, self.prompt())                    # a conversation's first prompt only

    def test_the_active_list_switched_off_brings_the_lists_of_names_back(self):
        self.dm.state["session_id"] = None
        self.cfg["active_list"] = False
        p = self.prompt()
        self.assertIn(WC.NAMES_HEADER.format(rel="sandbox\\world\\"), p)
        self.assertIn("The bell rule", p)
        self.assertNotIn(AC.HEADER, p)

    def test_an_active_list_that_cannot_be_built_gives_the_lists_of_names(self):
        self.dm.state["session_id"] = None
        real = AC.build
        AC.build = lambda *a, **k: 1 / 0
        try:
            p = self.prompt()
        finally:
            AC.build = real
        self.assertIn(WC.NAMES_HEADER.format(rel="sandbox\\world\\"), p)
        self.assertIn(N.NAMES_HEADER, p)

    def test_the_switch_turns_it_off(self):
        self.cfg["world_cards"] = False
        self.assertNotIn(WC.HEADER, self.prompt("[As Miri, played by Sable] The toll rights?"))

    def test_the_fight_desk_gets_none(self):
        class Desk:
            cards = N.Recall(bridge.SANDBOX_NPC_DIR)
        p = self.dm._compose("player", "[As Miri, played by Sable] The toll rights?", self.cfg, desk=Desk())
        self.assertNotIn(WC.HEADER, p)

    def test_the_campaign_never_reads_the_sandboxs_cards(self):
        d = bridge.DM("campaign")
        d.state["session_id"] = "c1"
        d._context = lambda c, alerts=True: ([], "")
        d._fetch_state = lambda why: ""
        bridge.TABLE["mode"] = "campaign"
        self.assertNotIn(WC.HEADER, d._compose("player", "[As Miri, played by Sable] The toll rights?", self.cfg))
        self.assertEqual(d._world().folder, bridge.WORLD_DIR)

    def test_the_usage_line_counts_cards_and_scene_notes(self):
        self.prompt("[As Miri, played by Sable] The toll rights?")
        self.dm.run_notes([{"kind": "note", "target": "scene", "body": "At the field: Miri asked about the toll.",
                            "text": "[note scene]", "open": False}])
        self.dm.meter = U.TurnMeter()
        self.dm.turn_kind = "player"
        self.dm._metered({"type": "result", "usage": {"input_tokens": 1, "output_tokens": 1}})
        with open(bridge.USAGE_LOG, encoding="utf-8") as f:
            rec = [json.loads(l) for l in f if l.strip()][-1]
        self.assertEqual((rec["world_cards"], rec["scene_notes"]), (1, 1))


class Scenes(Base):
    def note(self, body="At the inn: Miri asked Marta about the toll.\nMarta said it was hers."):
        return self.dm.run_notes([{"kind": "note", "target": "scene", "body": body, "text": "[note scene]",
                                   "open": False}])

    def test_a_scene_summary_is_filed_in_tonights_file(self):
        self.dm.state["history"] = [{"role": "player", "text": "x", "t": time.time() - 3600}]
        bridge.TABLE["dates"] = {"tutorial": "13 Brauzeit 2512 IC"}
        self.assertEqual(self.note()[0]["result"], "ok")
        night = self.dm._night()
        es = WC.read_scenes(WC.scene_file(self.scenes, night))
        self.assertEqual(len(es), 1)
        self.assertEqual(es[0]["game"], "13 Brauzeit 2512 IC")
        self.assertEqual(es[0]["text"], "At the inn: Miri asked Marta about the toll.\nMarta said it was hers.")
        self.assertFalse(os.path.exists(bridge.SCENE_DIR))             # never the campaign's

    def test_a_world_block_files_a_new_card_once(self):
        body = "---\nname: The Crooked Mill\nkind: place\nabout: A mill\n---\n## What it is\n- Old\n"
        r = self.dm.run_notes([{"kind": "world", "target": "crooked-mill", "body": body, "text": "[world crooked-mill]",
                                "open": False}], kind="test")
        self.assertEqual(r[0]["result"], "ok")
        self.assertTrue(os.path.exists(os.path.join(self.world, "crooked-mill.md")))
        r = self.dm.run_notes([{"kind": "world", "target": "marta-holz", "body": body, "text": "[world marta-holz]",
                                "open": False}], kind="test")
        self.assertTrue(r[0]["result"].startswith("failed"), r)      # an NPC card has that slug

    def test_the_reminder_comes_once_a_seam_and_never_after_a_summary(self):
        self.dm._deliver("The rain goes on.")
        bridge.observe({"state": {"scene": "Some Field", "space": "sandbox"}})
        bridge.observe({"state": {"scene": "Toll Inn Map", "space": "sandbox"}})   # the map changed
        p = self.prompt()
        self.assertIn(WC.REMIND.format(why="the table's map changed"), p)
        self.assertIn("guide/records/scenes.md", p)
        self.assertLess(p.index("[Scene summary"), p.index("I look around."))
        self.note()                                                    # its reply: the summary for the scene before
        self.assertNotIn("[Scene summary", self.prompt())              # once
        self.dm.scene_watch.last_seam -= 600                           # (seams 90 seconds apart are one)
        self.dm._deliver("Marta wipes the bar.")
        bridge.observe({"state": {"scene": "Some Field", "space": "sandbox"}})
        self.assertIn("[Scene summary", self.prompt())                 # the inn's scene had none

    def test_a_summary_in_the_reply_that_ends_the_scene_owes_nothing(self):
        bridge.observe({"state": {"scene": "Some Field", "space": "sandbox"}})
        self.dm._deliver("You ride off.")
        self.note()
        bridge.observe({"state": {"scene": "Toll Inn Map", "space": "sandbox"}})
        self.assertNotIn("[Scene summary", self.prompt())

    def test_never_while_a_roll_is_waiting(self):
        self.dm._deliver("Roll Perception.")
        self.dm.set_table("break", "the GM")
        self.dm.set_table("play", "the GM")
        self.dm.roll_pending = True
        self.assertNotIn("[Scene summary", self.prompt())
        self.dm.roll_pending = False
        self.assertIn(WC.REMIND.format(why="the table went on a break"), self.prompt())

    def test_a_long_scene_is_reminded_after_twenty_replies(self):
        for i in range(WC.REMIND_REPLIES):
            self.dm._deliver(f"Reply {i}.")
        self.assertIn(WC.REMIND_LONG.format(n=WC.REMIND_REPLIES), self.prompt())

    def test_a_new_conversation_starts_from_tonights_summaries(self):
        self.dm.state["history"] = [{"role": "player", "text": "x", "t": time.time() - 600}]
        self.note()
        self.dm.state["session_id"] = None
        p = self.prompt()
        self.assertIn("[Tonight so far: your own scene summaries", p)
        self.assertIn("Marta said it was hers.", p)

    def test_a_new_night_owes_no_scene_of_the_night_before(self):
        self.dm._deliver("The rain goes on.")
        self.dm.scene_watch.seam("scene change", time.time())
        self.assertTrue(self.dm.scene_watch.owed)
        self.dm.state.update(session_id="s1", last_used=time.time() - 9 * 3600,
                             history=[{"role": "player", "text": "x", "t": time.time() - 9 * 3600}])
        self.assertTrue(self.dm.fresh_if_stale())
        self.assertNotIn("[Scene summary", self.prompt())

    def test_a_new_session_past_midnight_keeps_the_night_it_is_in(self):
        os.makedirs(self.scenes)
        with open(WC.scene_file(self.scenes, "2026-01-02"), "w", encoding="utf-8") as f:
            f.write("# Scene summaries, 2026-01-02\n\n## 1. 22:00\nAt the inn.\n\n## 2. 01:00\nOn the road.\n")
        self.dm.new_session()                                          # an empty history
        at = time.mktime((2026, 1, 3, 2, 0, 0, 0, 0, -1))              # 2 AM: the summary came an hour ago
        self.assertEqual(self.dm._night(now=at), "2026-01-02")
        self.assertEqual(self.dm._night(now=at + 8 * 3600), "2026-01-03")   # not after 6 hours with none

    def test_a_new_night_points_at_the_last_nights_file(self):
        os.makedirs(self.scenes)
        with open(os.path.join(self.scenes, "2026-01-02.md"), "w", encoding="utf-8") as f:
            f.write("# Scene summaries, 2026-01-02\n\n## 1. 20:00\nAt the inn.\n")
        self.dm.state["session_id"] = None
        p = self.prompt()
        self.assertIn(WC.LAST_NIGHT.format(date="2026-01-02", path="sandbox\\scenes\\2026-01-02.md"), p)


class Endpoints(Base):
    def peek(self, **kw):
        return bridge.world_peek(dict({"mode": "tutorial"}, **kw))

    def test_peek_keeps_its_own_conversation(self):
        r = self.peek(text="The toll rights?", reset=True)
        self.assertEqual(r["handed"], ["the-toll-rights"])
        self.assertEqual(self.peek(text="The toll rights?")["handed"], [])           # once a conversation
        self.assertEqual(self.peek(text="The toll rights?", reset=True)["handed"], ["the-toll-rights"])
        self.assertEqual(self.dm._world().handed, {})                                 # never the DM's

    def test_peek_words_at_and_away_from_the_place_and_arrival(self):
        said = "[As Miri, played by Sable] Who takes the toll?"
        self.assertEqual(self.peek(said=said, reset=True)["handed"], [])
        r = self.peek(said=said, scene="Toll Inn Map")
        self.assertEqual(r["handed"], ["the-toll-rights", "the-old-toll-inn"])
        self.assertEqual(r["npcs"], ["marta-holz"])
        self.assertEqual(self.peek(heard="The bell rule, then.", reset=True)["handed"], ["the-bell-rule"])

    def test_get_world(self):
        r = bridge.world_get("tutorial")
        self.assertEqual((r["cards"], r["tonight"], r["folder"]), (3, 0, "sandbox\\world\\"))
        self.assertEqual(r["lint"], [])
        self.assertIn("watch", r)

    def test_the_sandbox_reset_moves_cards_and_summaries_aside_and_puts_the_starts_back(self):
        start = os.path.join(bridge.SANDBOX_START, "world")
        self.write(start, "the-old-toll-inn", INN)
        for sub in ("npcs", "handouts"):
            os.makedirs(os.path.join(bridge.SANDBOX_START, sub), exist_ok=True)
        with open(os.path.join(bridge.SANDBOX_START, "sandbox-log.md"), "w", encoding="utf-8") as f:
            f.write("# Sandbox log\n")
        self.write(self.scenes, "2026-01-02", "# Scene summaries\n\n## 1. 20:00\nAt the inn.\n")
        self.dm._world().handed["the-bell-rule"] = ("x", 1)
        r = bridge.sandbox_reset()
        self.assertTrue(r["ok"], r)
        self.assertEqual(sorted(os.listdir(self.world)), ["the-old-toll-inn.md"])
        self.assertEqual(os.listdir(self.scenes), [])
        aside = [d for d in os.listdir(bridge.LOGDIR) if d.startswith("world-tutorial-")]
        self.assertEqual(len(aside), 1)
        kept = os.path.join(bridge.LOGDIR, aside[0])
        self.assertEqual(sorted(os.listdir(os.path.join(kept, "world"))),
                         ["the-bell-rule.md", "the-old-toll-inn.md", "the-toll-rights.md"])
        self.assertEqual(os.listdir(os.path.join(kept, "scenes")), ["2026-01-02.md"])
        self.assertEqual(self.dm._world().handed, {})
        self.assertTrue(any("world cards and scene summaries: 4 moved" in x for x in r["done"]), r["done"])


class KitFolders(unittest.TestCase):
    def test_the_kit_reads_its_own_folders(self):
        kit = os.path.dirname(bridge.HERE)
        self.assertEqual(bridge.WORLD_DIR, os.path.join(kit, "world"))
        self.assertEqual(bridge.SCENE_DIR, os.path.join(kit, "scenes"))
        self.assertEqual(bridge.world_folder("tutorial"), os.path.join(bridge.SANDBOX_DIR, "world"))
        self.assertEqual(bridge.scene_folder("tutorial"), os.path.join(bridge.SANDBOX_DIR, "scenes"))


if __name__ == "__main__":
    unittest.main()
