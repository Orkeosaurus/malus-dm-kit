"""Notes for the records in the bridge (do-lines Build 2): python -m unittest test_notes_bridge -v"""
import json
import os
import time
import unittest

import bridge
import npc_cards as N
from test_do_lines import BridgeBase, assistant, TXT, TOOL, RESULT, until

CARD = "---\nname: Otto Brenner\naliases: [Otto]\nmet: false               # once met\nseen_as: Innkeeper\ntoken:\n---\n## Wants\n- Guests.\n"


class NotesBase(BridgeBase):
    def setUp(self):
        super().setUp()
        self.saved_dirs = {k: getattr(bridge, k) for k in ("SANDBOX_NPC_DIR", "SANDBOX_LOG", "SANDBOX_HANDOUT_DIR")}
        bridge.SANDBOX_NPC_DIR = os.path.join(self.tmp, "npcs")
        bridge.SANDBOX_HANDOUT_DIR = os.path.join(self.tmp, "handouts")
        bridge.SANDBOX_LOG = os.path.join(self.tmp, "sandbox-log.md")
        os.makedirs(bridge.SANDBOX_NPC_DIR)
        with open(os.path.join(bridge.SANDBOX_NPC_DIR, "otto.md"), "w", encoding="utf-8") as f:
            f.write(CARD)
        with open(bridge.SANDBOX_LOG, "w", encoding="utf-8") as f:
            f.write("# Sandbox log\n\n## Now\nx\n\n## Notes\n")
        bridge.TABLE["dates"] = {"tutorial": "13 Brauzeit 2512 IC"}

    def tearDown(self):
        for k, v in self.saved_dirs.items():
            setattr(bridge, k, v)
        super().tearDown()

    def card(self, slug="otto"):
        with open(os.path.join(bridge.SANDBOX_NPC_DIR, slug + ".md"), encoding="utf-8") as f:
            return f.read()


class TestNotesInTheBridge(NotesBase):
    def test_a_note_is_cut_and_filed_and_never_shown(self):
        self.run_turn("player", [assistant(TXT("Otto nods.\n\n[note otto]\nPromised beds for two nights.\n> Do: hide Bandit 2\n"
                                               "[/note]\n\nWhat do you do?")), RESULT])
        self.assertEqual(self.table_text(), "Otto nods.\n\nWhat do you do?")
        card = self.card()
        self.assertIn("## Notes from play (to file)\n- ", card)
        self.assertIn(", 13 Brauzeit 2512 IC: Promised beds for two nights.\n  > Do: hide Bandit 2\n", card)
        recs = self.log_lines()
        self.assertEqual([(r["line"], r["form"], r["result"]) for r in recs], [("[note otto]", "note", "ok")])
        self.assertEqual(self.queued(), [])
        self.assertEqual(bridge.CHORES.take(), [])            # the Do line inside the note never ran

    def test_the_early_beat_waits_for_an_open_note(self):
        self.run_turn("player", [assistant(TXT("Otto nods.\n[note log]\nThe bridge is out."), TOOL),
                                 assistant(TXT("[/note]\nWhat now?")), RESULT])
        dms = [e["text"] for e in self.dm.state["history"] if e["role"] == "dm"]
        self.assertEqual(dms, ["Otto nods.\nWhat now?"])     # no early beat: the note was still open
        with open(bridge.SANDBOX_LOG, encoding="utf-8") as f:
            self.assertIn(": The bridge is out.", f.read())

    def test_a_note_in_a_whisper(self):
        self.run_turn("player", [assistant(TXT("[whisper Miri]\nHe slips you a key.\n[note otto]\nGave Miri the key.\n[/note]\n"
                                               "[/whisper]\nThe fire crackles.")), RESULT])
        self.assertEqual([w["text"] for w in bridge._load_whispers()], ["He slips you a key."])
        self.assertIn("Gave Miri the key.", self.card())

    def test_a_failed_block_gets_a_fix_turn_and_its_block(self):
        self.run_turn("player", [assistant(TXT("Fine.\n[note greta]\nOwes 3 shillings.\n[/note]")), RESULT])
        self.assertEqual(self.table_text(), "Fine.")
        self.assertEqual(self.queued(), [("fix", "")])
        p = self.dm._fix_prompt()
        self.assertIn('- "[note greta]": no card "greta": make one with a [card <slug>] block', p)
        self.assertIn("did not happen", p)

    def test_a_new_card_and_a_handout(self):
        new = "---\nname: Rolf Brandt\nmet: false\nseen_as: Hooded man\n---\n## Wants\n- Out.\n"
        self.run_turn("player", [assistant(TXT(f"Ok.\n[card rolf-brandt]\n{new}[/card]\n[handout note]\n"
                                               '{"title": "Note", "for": ["Miri"], "text": "Meet at dawn."}\n[/handout]')), RESULT])
        self.assertEqual(self.table_text(), "Ok.")
        self.assertEqual(self.card("rolf-brandt"), new)
        with open(os.path.join(bridge.SANDBOX_HANDOUT_DIR, "note.json"), encoding="utf-8") as f:
            self.assertEqual(json.load(f)["for"], ["Miri"])
        self.assertEqual([r["result"] for r in self.log_lines()], ["ok", "ok"])

    def test_notes_off_cuts_but_files_nothing(self):
        self.set_config(notes="off")
        self.run_turn("player", [assistant(TXT("Ok.\n[note otto]\nx\n[/note]")), RESULT])
        self.assertEqual(self.table_text(), "Ok.")
        self.assertNotIn("Notes from play", self.card())
        self.assertEqual(self.queued(), [("fix", "")])
        self.assertIn("Notes are switched off", self.dm._fix_prompt())

    def test_a_handover_turns_blocks_are_cut_and_not_filed(self):
        self.dm.turn_kind = "handover"
        self.assertEqual(self.dm._take_notes("x\n[note otto]\ny\n[/note]"), "x")
        self.assertNotIn("Notes from play", self.card())
        self.assertEqual(self.queued(), [])

    def test_post_do_text_runs_blocks_for_the_test(self):
        rs = self.dm.run_notes(bridge.NT.take("[note log]\nx\n[/note]\n[card otto]\n" + CARD + "[/card]")[1], kind="test")
        self.assertEqual([r["result"][:6] for r in rs], ["ok", "failed"])
        self.assertEqual(self.queued(), [])                    # a test's results go back to the caller only


class TestMeetSetsTheCard(NotesBase):
    ANS = 'Known now on "Inn": "Innkeeper" -> "Otto Brenner" (picture innkeeper).\nCard sandbox\\npcs\\otto.md must say: ' \
          'met: true, token: innkeeper, seen_as: Innkeeper (not yet: met, token).'

    def test_a_meet_line_sets_the_card_lines(self):
        def hand(ch):
            if ch["kind"] != "do":
                return "x"
            return json.dumps(["ok: " + " ".join(self.ANS.split("\n")[1:])])
        self.start_hand(hand)
        res = self.dm.run_lines(['> Do: Scene Maker meet {"who": "Innkeeper"}'], kind="test", wait=True)
        self.assertTrue(res[0]["result"].startswith("ok: code set sandbox\\npcs\\otto.md: met: true, token: innkeeper"), res)
        c = N.load(bridge.SANDBOX_NPC_DIR)["otto"]
        self.assertTrue(c["met"])
        self.assertEqual(c["token"], "innkeeper")
        self.assertIn("met: true               # once met", self.card())

    def test_the_helpers_meet_chore_answer(self):
        said = self.dm._meet_card(self.ANS)
        self.assertIn("code set sandbox\\npcs\\otto.md", said)
        self.assertIsNone(self.dm._meet_card(self.ANS.replace("(not yet: met, token)", "(it does)")))


class TestGameDate(unittest.TestCase):
    def test_observe_keeps_the_game_date_per_space(self):
        saved = dict(bridge.TABLE)
        try:
            bridge.observe({"state": {"mode": "tutorial", "space": "sandbox", "date": "13 Brauzeit 2512 IC"}, "events": []})
            self.assertEqual(bridge.TABLE["dates"]["tutorial"], "13 Brauzeit 2512 IC")
        finally:
            bridge.TABLE.clear()
            bridge.TABLE.update(saved)


if __name__ == "__main__":
    unittest.main()
