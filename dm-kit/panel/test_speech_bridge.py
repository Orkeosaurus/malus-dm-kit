"""Bridge tests for how each people and trade talks (speech.py, #206 Build 1): the block on the DM's prompts for whoever
a player's character can see (the table's state), for the NPC cards a prompt names and for a name the DM voiced; never
a player's character; the switch; the fight desk's own memory. No Claude, no Foundry.
Run in the panel folder:  python -m unittest test_speech_bridge -v
"""
import fight_desk as FD
import speech as SP
import test_world_cards_bridge as T
import bridge

SMITH = "---\nname: Thrund Ironhand\naliases: [Thrund]\nrole: Dwarf smith\nplace: Elsewhere\nmet: true\n---\n## Wants\n- Coal\n"
ORCS = [{"name": "Hooded brute", "actor": "Orc Boss", "species": "Orc", "career": ""},
        {"name": "Snik", "actor": "Goblin", "species": "Goblin", "career": ""}]


class Base(T.Base):
    def setUp(self):
        super().setUp()
        self.write(bridge.SANDBOX_NPC_DIR, "thrund-ironhand", SMITH)
        bridge.NPCS_SANDBOX = T.N.Recall(bridge.SANDBOX_NPC_DIR)
        bridge.HAND_STATE["tutorial"] = {"users": [{"pc": "Miri Starling"}]}

    def tearDown(self):
        bridge.HAND_STATE.pop("tutorial", None)
        super().tearDown()

    def see(self, rows, mode="tutorial"):
        bridge.observe({"state": {"mode": mode, "scene": "Some Field", "talkers": rows}, "events": []})


class Prompt(Base):
    def test_whoever_a_pc_can_see_brings_their_entries_once(self):
        self.see(ORCS)
        p = self.prompt()
        self.assertIn(SP.HEADER, p)
        self.assertIn("Hooded brute: Orc boss.", p)
        self.assertIn("## Orc boss\nHow:", p)
        self.assertIn("## Goblin\nHow:", p)
        self.assertIn("Never for a player's character.", p)
        self.assertLess(p.index(SP.HEADER), p.index("I look around."))
        self.assertNotIn(SP.HEADER, self.prompt())                      # once a conversation

    def test_the_other_tables_list_is_never_read(self):
        self.see(ORCS, mode="campaign")
        self.assertNotIn(SP.HEADER, self.prompt())

    def test_a_card_the_prompt_names_and_its_trade(self):
        p = self.prompt("[As Miri, played by Sable] I ask Thrund about the grate.")
        self.assertIn("Thrund Ironhand: Dwarf.", p)
        self.assertIn("A touch of the trade (Artisan)", p)
        self.assertLess(p.index("[NPC cards, from the DM Helper"), p.index(SP.HEADER))

    def test_a_name_the_dm_voiced_comes_on_the_next_prompt(self):
        self.dm._deliver('A shape in the doorway.\n\n{Halfling cook} "Mind the step, my dears."')
        p = self.prompt()
        self.assertIn("Halfling cook: Halfling.", p)
        self.assertIn("A touch of the trade (Innkeeper)", p)

    def test_never_a_players_character(self):
        self.see([{"name": "Miri Starling", "actor": "Miri Starling", "species": "Wood Elf", "career": "Runner"}])
        self.dm._deliver('{Miri Starling} "Never voiced."')
        self.assertNotIn(SP.HEADER, self.prompt())

    def test_the_switch_off_hands_nothing_and_uses_nothing_up(self):
        self.see(ORCS)
        self.cfg["speech"] = False
        self.assertNotIn(SP.HEADER, self.prompt())
        self.cfg["speech"] = True
        self.assertIn("## Orc boss", self.prompt())

    def test_a_new_conversation_is_handed_them_again(self):
        self.see(ORCS)
        self.assertIn("## Orc boss", self.prompt())
        self.dm.state["session_id"] = None
        self.assertIn("## Orc boss", self.prompt())

    def test_a_quiet_table_prompt_carries_it_too(self):
        self.see(ORCS)
        self.assertIn("## Orc boss", self.prompt("", kind="quiet"))

    def test_a_fights_foes_come_with_its_first_prompt_and_the_desk_has_its_own_memory(self):
        self.see(ORCS)
        self.assertIn("## Orc boss", self.prompt())                     # the DM's conversation has them
        roll = "Combat started. Initiative order: 1. Miri Starling (40), 2. Hooded brute (30), 3. Wolf Rider 1 (20). It is Miri Starling's turn."
        desk = FD.Desk("tutorial", "brief", 0)
        p = self.dm._compose("roll", roll, self.cfg, desk=desk)
        self.assertIn("## Orc boss", p)                                 # the desk's own first prompt
        self.assertIn("Wolf Rider 1: Goblin.", p)
        self.assertNotIn("Miri Starling:", p)
        self.assertNotIn(SP.HEADER, self.dm._compose("player", "[As Miri, played by Sable] I duck.", self.cfg, desk=desk))
        again = FD.Desk("tutorial", "brief", 0)
        self.assertIn("## Orc boss", self.dm._compose("roll", roll, self.cfg, desk=again))   # one memory for each fight


if __name__ == "__main__":
    T.unittest.main()


class Switch(Base):
    def tearDown(self):
        bridge.speech_hold({"set": "config", "seconds": 0})
        super().tearDown()

    def test_the_pc_tests_own_switch_wins_for_a_while_and_the_status_says_what_was_handed(self):
        self.see(ORCS)
        st = bridge.speech_hold({"set": "off", "seconds": 60, "mode": "tutorial"})
        self.assertFalse(st["on"])
        self.assertEqual([t["name"] for t in st["talkers"]], ["Hooded brute", "Snik"])
        self.assertNotIn(SP.HEADER, self.prompt())
        self.assertEqual(bridge.speech_status("tutorial")["handed"], [])
        st = bridge.speech_hold({"set": "on", "seconds": 60, "mode": "tutorial"})
        self.assertTrue(st["on"] and st["held"])
        self.assertIn(SP.HEADER, self.prompt())
        st = bridge.speech_status("tutorial")
        self.assertEqual(st["handed"], ["goblin", "orc-boss"])
        self.assertGreater(st["chars"], 500)
        self.assertEqual(st["entries"], 80)
        self.assertEqual(bridge.speech_status("campaign")["talkers"], [])

    def test_a_wrong_word_changes_nothing_and_config_gives_the_switch_back(self):
        self.assertFalse(bridge.speech_hold({"set": "maybe"})["ok"])
        bridge.speech_hold({"set": "off", "seconds": 60})
        self.assertIsNone(bridge.speech_hold({"set": "config"})["held"])
        self.assertTrue(bridge.speech_status("tutorial")["on"])
