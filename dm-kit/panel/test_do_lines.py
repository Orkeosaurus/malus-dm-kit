"""Tests for Do lines (do_lines.py and its place in bridge.py and table_hand.py; brief project-files/briefs/do-lines.md,
Build 1, issue #56). No Claude, no Foundry. Run from dm-kit/panel: python3 -m unittest test_do_lines"""
import json, os, queue, shutil, sys, tempfile, threading, time, types, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import do_lines as DL  # noqa: E402
import table_hand as TH  # noqa: E402
import refresh as RF  # noqa: E402
import watch as W  # noqa: E402
import scene as SC  # noqa: E402
import bridge  # noqa: E402

REG = DL.load_registry()


class TestShortWalk(unittest.TestCase):
    def test_a_walk_to_the_movers_limit_was_made(self):
        r = "failed: [Move] Troll walked 16 yards toward Brakka and stopped 12 yards short, by the gate: its Run is 16 yd (Core p. 165)."
        self.assertEqual(DL.outcome(r), "fact")
        f = DL.fact_line({"text": "> Move: Troll to Brakka, run", "result": r})
        self.assertIn("Troll walked 16 yards toward Brakka and stopped 12 yards short", f)
        self.assertNotIn("failed", f)
        self.assertEqual(DL.outcome("failed: [Move] Troll walked 2 yards toward Brakka and stopped 5 yards short, by the gate: Troll has no room that way."), "failed")


class TestTake(unittest.TestCase):
    def test_cuts_each_line_in_order_and_keeps_the_rest(self):
        text = ("The hooded man slips into the crowd.\n\n> Do: hide Hooded man\n\nWhat do you do?\n"
                "> Do: door cellar hatch, locked")
        rest, lines = DL.take(text)
        self.assertEqual(rest, "The hooded man slips into the crowd.\n\nWhat do you do?")
        self.assertEqual(lines, ["> Do: hide Hooded man", "> Do: door cellar hatch, locked"])

    def test_bold_backticks_and_odd_spacing(self):
        for raw in ("**> Do: hide Bandit 2**", "> **Do:** hide Bandit 2", "`> Do: hide Bandit 2`", ">Do:hide Bandit 2",
                    "  >   do :   hide Bandit 2  ", "> *Do*: hide Bandit 2", "_> Do: hide Bandit 2_"):
            rest, lines = DL.take(f"Steps.\n{raw}\nMore.")
            self.assertEqual(lines, ["> Do: hide Bandit 2"], raw)
            self.assertEqual(rest, "Steps.\nMore.", raw)
            self.assertEqual(DL.parse(lines[0], REG), {"form": "hide", "args": {"token": "Bandit 2"}}, raw)

    def test_not_a_do_line(self):
        for raw in ("> Door: the cellar", "> Done: nothing", "> Combat: start Bandit", "I do: hide", "> (quiet)",
                    "> Test for Miri: Perception, Hard (-20)"):
            self.assertEqual(DL.take(raw), (raw, []), raw)

    def test_a_line_inside_a_whisper_block_is_cut_from_the_whisper(self):
        text = "Boots creak.\n\n[whisper Miri]\nYou see him palm the key.\n> Do: hide Hooded man\n[/whisper]\n\nWhat now?"
        rest, lines = DL.take(text)
        self.assertEqual(lines, ["> Do: hide Hooded man"])
        self.assertNotIn("Do:", rest)
        self.assertIn("[whisper Miri]\nYou see him palm the key.\n[/whisper]", rest)

    def test_a_reply_of_only_lines_and_quiet(self):
        rest, lines = DL.take("> Do: hide Bandit 2\n> (quiet)")
        self.assertEqual(rest, "> (quiet)")
        self.assertTrue(W.is_quiet_reply(rest))
        self.assertEqual(DL.take("> Do: hide Bandit 2\n\n> Do: show Bandit 3")[0], "")


class TestNpcAndMoveLines(unittest.TestCase):
    """"> NPC:" and "> Move:" lines (issue #24, brief npc-state-movement.md sections 2 and 4) hold secrets (a hidden foe's
    plan): cut like Do lines, run in the same chore in the order written, by npc.js on the table GM's window."""

    def test_cut_in_order_with_the_do_lines(self):
        text = ("Bandit 2 vaults the table.\n> Move: Bandit 2 to Miri, charge\n> NPC: Bandit 3, doing hanging back; "
                "next runs for the door; when hurt\n> Do: condition Miri, Prone\nWhat do you do?")
        rest, lines = DL.take(text)
        self.assertEqual(rest, "Bandit 2 vaults the table.\nWhat do you do?")
        self.assertEqual(lines, ["> Move: Bandit 2 to Miri, charge",
                                 "> NPC: Bandit 3, doing hanging back; next runs for the door; when hurt",
                                 "> Do: condition Miri, Prone"])

    def test_bold_and_spacing_and_inside_a_whisper(self):
        for raw in ("**> NPC: Marta, doing sweeping**", "> **NPC:** Marta, doing sweeping", ">npc:Marta, doing sweeping"):
            rest, lines = DL.take(f"A.\n{raw}\nB.")
            self.assertEqual(lines, ["> NPC: Marta, doing sweeping"], raw)
            self.assertEqual(rest, "A.\nB.", raw)
        rest, lines = DL.take("[whisper Miri]\nHe sees you.\n> Move: Hooded man out by the back door\n[/whisper]")
        self.assertEqual(lines, ["> Move: Hooded man out by the back door"])
        self.assertNotIn("Move", rest)

    def test_not_such_a_line(self):
        for raw in ("> Movement: 4", "> NPCs: three", "> Moves on", "> Note: npc"):
            self.assertEqual(DL.take(raw), (raw, []), raw)

    def test_parse_and_line_text(self):
        self.assertEqual(DL.parse("> NPC: Marta Holz, doing counting the takings; next goes up to bed", REG),
                         {"form": "npc", "args": {"text": "> NPC: Marta Holz, doing counting the takings; next goes up to bed"}})
        self.assertEqual(DL.parse("> Move: Bandit 2 to the kitchen door, run", REG),
                         {"form": "move", "args": {"text": "> Move: Bandit 2 to the kitchen door, run"}})
        self.assertEqual(DL.line_text("> Move:   Bandit 2  to Miri"), "> Move: Bandit 2 to Miri")
        self.assertEqual(DL.line_text("> Do: hide  Bandit 2"), "> Do: hide Bandit 2")

    def test_routine_lines_are_npc_lines(self):
        # NPC movement Build 2: follow, a beat, a timed step and stop
        for body in ("Hired sword, follows Gundrik", "Watchman, beat the gate, the well", "Marta Holz, at 23:00 to the bedroom, then sleeping",
                     "Marta Holz, at midnight out by the back door", "Watchman, stop", "Marta Holz, doing sweeping; at 7 am to the kitchen"):
            self.assertEqual(DL.parse(f"> NPC: {body}", REG), {"form": "npc", "args": {"text": f"> NPC: {body}"}}, body)
        p = DL.parse("> NPC: Marta Holz, later", REG)
        self.assertIn("follows", p["error"])
        # a timed step is "at <time> to|out": a name with ", at 3 yards" in it is not one (review fix)
        p = DL.parse("> NPC: Guard, at 3 yards from the gate", REG)
        self.assertIn("at 23:00 to", p["error"])
        self.assertEqual(DL.parse("> NPC: Marta Holz, at 23:00, to the cellar", REG)["form"], "npc")

    def test_a_line_with_no_shape_fails_here(self):
        p = DL.parse("> NPC: Marta Holz", REG)
        self.assertIn("error", p)
        self.assertIn("doing", p["error"])
        p = DL.parse("> Move: Bandit 2", REG)
        self.assertIn("error", p)
        self.assertIn(" to ", p["error"])

    def test_a_do_line_still_never_moves(self):
        p = DL.parse('> Do: Scene Maker move {"who": "Bandit 2", "to": "Miri"}', REG)
        self.assertTrue(p["refused"])


class TestParseShort(unittest.TestCase):
    def p(self, body):
        return DL.parse(f"> Do: {body}", REG, mode="tutorial")

    def test_condition(self):
        self.assertEqual(self.p("condition Bandit 2, Bleeding 2"), {"form": "condition", "args": {
            "token": "Bandit 2", "condition": "Bleeding", "value": 2, "off": False}})
        self.assertEqual(self.p("condition the **Innkeeper**, Prone")["args"],
                         {"token": "Innkeeper", "condition": "Prone", "value": 1, "off": False})
        self.assertEqual(self.p("condition Bandit 2, Stunned, off")["args"]["off"], True)
        self.assertEqual(self.p("condition Bandit 2, Stunned off")["args"]["off"], True)
        self.assertIn("error", self.p("condition Bandit 2"))
        self.assertIn("error", self.p("condition Bandit 2, Stunned 2, off"))
        self.assertIn("error", self.p("condition Bandit 2, Stunned 40"))
        self.assertTrue(self.p("condition Bandit 2, Wounds 3")["refused"])

    def test_hide_show_door_light(self):
        self.assertEqual(self.p('hide "Bandit 2".'), {"form": "hide", "args": {"token": "Bandit 2"}})
        self.assertEqual(self.p("show Hooded man")["form"], "show")
        self.assertEqual(self.p("door cellar hatch, locked"), {"form": "door", "args": {"door": "cellar hatch", "state": "locked"}})
        self.assertEqual(self.p("door aB3x9, shut")["args"]["state"], "closed")
        self.assertIn("error", self.p("door cellar hatch, ajar"))
        self.assertEqual(self.p("light Lx81, off"), {"form": "light", "args": {"light": "Lx81", "on": False}})
        self.assertEqual(self.p("light Lx81, on")["args"]["on"], True)
        self.assertIn("error", self.p("hide"))

    def test_ping(self):
        self.assertEqual(self.p("ping Bandit 2"), {"form": "ping", "args": {"target": "Bandit 2", "pull": False}})
        self.assertEqual(self.p("ping **the Hooded man**, pull"), {"form": "ping", "args": {"target": "Hooded man", "pull": True}})
        self.assertEqual(self.p("ping cellar hatch, Pull")["args"]["pull"], True)
        self.assertIn("error", self.p("ping"))
        self.assertIn("error", self.p("ping Miri, Gundrik"), "one thing a line")
        self.assertIn("coordinates", self.p("ping 300, 400")["error"])
        self.assertIn("coordinates", self.p("ping [12, 30]")["error"])

    def test_sheet(self):
        self.assertEqual(self.p("sheet Miri, corruption +1")["args"], {"actor": "Miri", "field": "corruption", "by": 1})
        self.assertEqual(self.p("sheet Gundrik, fortune 3")["args"], {"actor": "Gundrik", "field": "fortune", "value": 3})
        self.assertEqual(self.p("sheet Gundrik, Fortune to 3")["args"]["value"], 3)
        self.assertEqual(self.p("sheet Gundrik, resolve -1")["args"]["by"], -1)
        r = self.p("sheet Gundrik, wounds 5")
        self.assertTrue(r["refused"])
        self.assertIn("> Damage:", r["error"])
        r = self.p("sheet Gundrik, weapon skill 45")
        self.assertTrue(r["refused"])
        self.assertIn("characteristic", r["error"])
        self.assertIn("error", self.p("sheet Gundrik, fortune"))

    def test_sound(self):   # background sounds #174: the table's window knows the names
        self.assertEqual(self.p("sound wood"), {"form": "sound", "args": {"what": "wood"}})
        self.assertEqual(self.p("Sound  Wolf Howl."), {"form": "sound", "args": {"what": "wolf howl"}})
        self.assertEqual(self.p("sound battle off"), {"form": "sound", "args": {"what": "battle off"}})
        for bad in ("sound", "sound wood, loud", 'sound {"bed": "wood"}', "sound " + "x" * 41):
            self.assertIn('"sound <bed>"', self.p(bad)["error"], bad)

    def test_influence(self):   # magic #93: Malignant Influence on the players' map
        self.assertEqual(self.p("influence on, a warpstone shard"), {"form": "influence", "args": {"on": True, "why": "a warpstone shard"}})
        self.assertEqual(self.p("influence on"), {"form": "influence", "args": {"on": True, "why": ""}})
        self.assertEqual(self.p("Influence off"), {"form": "influence", "args": {"on": False}})
        for bad in ("influence", "influence maybe", "influence off, why"):
            self.assertIn("influence on, <what makes it>", self.p(bad)["error"], bad)

    def test_standing_modifiers(self):   # magic #93 Build 2a: "> Do: casting|praying <who|here>, ..."
        self.assertEqual(self.p("casting Lambert, -10, 6 rounds, Cloying Tongue"), {"form": "casting", "args": {
            "kind": "casting", "here": False, "who": "Lambert", "tens": -10, "for": {"n": 6, "unit": "rounds"}, "why": "Cloying Tongue"}})
        self.assertEqual(self.p("casting Lambert, none, 4 rounds, Speak in Tongues")["args"]["none"], True)
        a = self.p("casting here, +1 SL Ghyran, the old grove")["args"]
        self.assertEqual((a["here"], a["sl"], a["lore"], a["why"], "for" in a), (True, 1, "Ghyran", "the old grove", False))
        a = self.p("casting here, -1 SL, the Winds are thin, and the moon is new")["args"]
        self.assertEqual((a["sl"], a["lore"], a["why"]), (-1, "", "the Winds are thin, and the moon is new"))
        a = self.p("praying Sister Anna, -10, 5 rounds, Heed My Lessons")
        self.assertEqual((a["form"], a["args"]["who"], a["args"]["kind"]), ("praying", "Sister Anna", "praying"))
        self.assertEqual(self.p("casting Lambert, off"), {"form": "casting", "args": {"kind": "casting", "here": False, "who": "Lambert", "off": True}})
        self.assertEqual(self.p("casting Lambert, -10, 1 hour")["args"]["for"], {"n": 1, "unit": "hours"})
        for bad in ("casting Lambert", "casting Lambert, -15", "casting Lambert, -10 SL", "casting Lambert, louder", "casting Lambert, off, now"):
            self.assertIn("error", self.p(bad), bad)

    def test_held_power(self):   # magic #93 Build 2a
        self.assertEqual(self.p("interrupt Lambert, the roof comes down"), {"form": "interrupt", "args": {"who": "Lambert", "why": "the roof comes down"}})
        self.assertEqual(self.p("vent Lambert"), {"form": "vent", "args": {"who": "Lambert"}})
        self.assertIn("error", self.p("vent"))
        self.assertIn("error", self.p("interrupt"))

    def test_sin_and_dispel(self):   # magic #93 Build 2b
        self.assertEqual(self.p("sheet Sister Anna, sin +2, broke an oath")["args"],
                         {"actor": "Sister Anna", "field": "sin", "by": 2, "reason": "broke an oath"})
        self.assertEqual(self.p("sheet Sister Anna, sin -1")["args"], {"actor": "Sister Anna", "field": "sin", "by": -1})
        self.assertEqual(self.p("sheet Sister Anna, sin 0")["args"]["value"], 0)
        self.assertEqual(self.p("dispel Cult Magus, off"), {"form": "dispel", "args": {"who": "Cult Magus", "on": False}})
        self.assertEqual(self.p("Dispel the Cult Magus, On.")["args"]["on"], True)
        for bad in ("dispel", "dispel Cult Magus", "dispel Cult Magus, maybe", "dispel , off", "dispel Cult Magus, off, he is tired"):
            self.assertIn("dispel <NPC token>, off", self.p(bad)["error"], bad)

    def test_summon(self):   # summoned creatures #176
        want = {
            "summon end Cult Magus, Raise Dead": {"op": "end", "who": "Cult Magus", "spell": "Raise Dead"},
            "summon end the Cult Magus, Raise Dead, dispelled": {"op": "end", "who": "Cult Magus", "spell": "Raise Dead", "dispelled": True},
            "summon end Cult Magus.": {"op": "end", "who": "Cult Magus"},
            "summon animal Otto, a Wolf": {"op": "animal", "who": "Otto", "creature": "a Wolf"},
            "summon daemon Cult Magus, Bloodletter of Khorne": {"op": "animal", "who": "Cult Magus", "creature": "Bloodletter of Khorne"},
            "summon done Bloodletter": {"op": "done", "who": "Bloodletter"},
            "summon order Bloodletter, kill the watchman, then open the gate.": {"op": "order", "who": "Bloodletter", "order": "kill the watchman, then open the gate."},
            "summon bodies 6 at the gallows": {"op": "bodies", "n": 6, "bones": False, "at": "the gallows"},
            "summon bodies 4 skeletons at the crypt": {"op": "bodies", "n": 4, "bones": True, "at": "the crypt"},
            "summon rites Otto": {"op": "rites", "who": "Otto"},
            "summon raise Gundrik": {"op": "raise", "who": "Gundrik"},
            "summon longer Cult Magus, Create Construct": {"op": "longer", "who": "Cult Magus", "spell": "Create Construct"},
            "summon send Cult Magus at Gundrik": {"op": "send", "who": "Cult Magus", "at": "Gundrik"},
        }
        for line, args in want.items():
            self.assertEqual(self.p(line), {"form": "summon", "args": args}, line)
        for bad in ("summon", "summon end", "summon animal Otto", "summon order Bloodletter", "summon bodies at the crypt", "summon bodies 0 at the crypt", "summon send Cult Magus", "summon Skeleton"):
            self.assertIn("summon end <caster>", self.p(bad)["error"], bad)

    def test_area(self):   # areas on the map #178
        self.assertEqual(self.p("area end Cult Magus, Flock of Doom"), {"form": "area", "args": {"op": "end", "who": "Cult Magus", "spell": "Flock of Doom"}})
        self.assertEqual(self.p("area end the Cult Magus")["args"], {"op": "end", "who": "Cult Magus"})
        self.assertEqual(self.p("Area end Cult Magus, Mystic Mist, dispelled.")["args"], {"op": "end", "dispelled": True, "who": "Cult Magus", "spell": "Mystic Mist"})
        self.assertEqual(self.p("area move Cult Magus, Flock of Doom to the road to the mill")["args"],
                         {"op": "move", "to": "the road to the mill", "who": "Cult Magus", "spell": "Flock of Doom"})
        self.assertEqual(self.p("area move Cult Magus to Gundrik")["args"], {"op": "move", "to": "Gundrik", "who": "Cult Magus"})
        for bad in ("area", "area end", "area move Cult Magus, Flock of Doom", "area stop Cult Magus"):
            self.assertIn("area move <caster>", self.p(bad)["error"], bad)

    def test_whirlwind(self):   # who opposes a player's Whirlwind of Death (#178 Build 2)
        self.assertEqual(self.p("whirlwind the Orc 2."), {"form": "whirlwind", "args": {"who": "Orc 2"}})
        for bad in ("whirlwind", "whirlwind Orc 1, Orc 2"):
            self.assertIn("whirlwind <foe>", self.p(bad)["error"], bad)

    def test_breath(self):   # what sort of Breath a player's spell is (#178 Build 2)
        self.assertEqual(self.p("breath Lambert, Fire."), {"form": "breath", "args": {"who": "Lambert", "type": "fire"}})
        for bad in ("breath", "breath Lambert", "breath Lambert, bad", "breath Lambert, Miri, fire"):
            self.assertIn("breath <PC>, fire", self.p(bad)["error"], bad)

    def test_fear_and_terror(self):
        self.assertEqual(self.p("fear 2, Troll"), {"form": "fear", "args": {"op": "start", "kind": "fear", "rating": 2, "source": "Troll",
                         "on": None, "difficulty": "challenging", "modifier": 0, "reason": ""}})
        a = self.p("terror 3, the thing in the well, on Miri and Lambert")["args"]
        self.assertEqual((a["kind"], a["rating"], a["source"], a["on"]), ("terror", 3, "thing in the well", ["Miri", "Lambert"]))
        a = self.p("fear 1, Ogre Bodyguard, on Goblin 1, Goblin 2, -10 it is chained")["args"]
        self.assertEqual((a["on"], a["modifier"], a["reason"]), (["Goblin 1", "Goblin 2"], -10, "it is chained"))
        a = self.p("Fear: 2, **Troll**, Hard (-20)")["args"]
        self.assertEqual((a["source"], a["difficulty"]), ("Troll", "hard"))
        self.assertEqual(self.p("fear hold, Hooded man"), {"form": "fear", "args": {"op": "hold", "source": "Hooded man"}})
        self.assertEqual(self.p("terror free, the Hooded man"), {"form": "fear", "args": {"op": "free", "source": "Hooded man"}})
        for bad in ("fear", "fear Troll", "fear 2", "fear 0, Troll", "fear 11, Troll", "fear hold", "fear 2, Troll, on", "fear 2, Troll, soon"):
            self.assertIn("error", self.p(bad), bad)

    def test_owed(self):
        self.assertEqual(self.p("owed drop Miri"), {"form": "owed", "args": {"op": "drop", "actor": "Miri", "test": None}})
        self.assertEqual(self.p("owed drop **Miri**, Cool"), {"form": "owed", "args": {"op": "drop", "actor": "Miri", "test": "Cool"}})
        self.assertIn("error", self.p("owed"))
        self.assertIn("owed drop", self.p("owed roll Miri")["error"], "dropping is the only op")
        self.assertIn("error", self.p("owed drop"))

    def test_extended(self):
        self.assertEqual(self.p("extended drop Miri"), {"form": "extended", "args": {"op": "drop", "actor": "Miri", "name": None}})
        self.assertEqual(self.p("extended drop **Miri**, the strongroom lock"),
                         {"form": "extended", "args": {"op": "drop", "actor": "Miri", "name": "strongroom lock"}})
        self.assertIn("extended drop", self.p("extended roll Miri")["error"], "dropping is the only op")
        self.assertIn("error", self.p("extended drop"))
        self.assertIn("error", self.p("extended drop Miri, a, b"))

    def test_options(self):
        self.assertEqual(self.p("options Miri"), {"form": "options", "args": {"actor": "Miri", "deadly": False}})
        self.assertEqual(self.p("options **Miri**, deadly"), {"form": "options", "args": {"actor": "Miri", "deadly": True}})
        self.assertIn("error", self.p("options"))
        self.assertIn("deadly", self.p("options Miri, Gundrik")["error"], "one PC a line")

    def test_disease(self):
        """Disease and healing (#94 Build 2): who, the disease's name as written, then nothing, a test, days or cured."""
        self.assertEqual(self.p("disease Miri, The Black Plague"),
                         {"form": "disease", "args": {"actor": "Miri", "disease": "The Black Plague", "op": "add"}})
        self.assertEqual(self.p("disease **Gundrik**, Ratte Fever, test endurance, challenging")["args"],
                         {"actor": "Gundrik", "disease": "Ratte Fever", "op": "test", "skill": "endurance", "difficulty": "challenging"})
        self.assertEqual(self.p("disease Gundrik, Ratte Fever, test Endurance, Very Easy (+60)")["args"]["difficulty"], "veasy")
        self.assertEqual(self.p("disease Gundrik, Ratte Fever, test cool")["args"]["difficulty"], "challenging")
        self.assertEqual(self.p("disease Gundrik, Ratte Fever, days -2")["args"], {"actor": "Gundrik", "disease": "Ratte Fever", "op": "days", "by": -2})
        self.assertEqual(self.p("disease Gundrik, Ratte Fever, days +3")["args"]["by"], 3)
        self.assertEqual(self.p("disease Gundrik, Ratte Fever, cured.")["args"]["op"], "cured")
        for bad in ("disease", "disease Miri", "disease Miri, ", "disease Miri, Ratte Fever, days 2", "disease Miri, Ratte Fever, days +0",
                    "disease Miri, Ratte Fever, test melee, easy", "disease Miri, Ratte Fever, test endurance, simple",
                    "disease Miri, Ratte Fever, gone"):
            self.assertIn("error", self.p(bad), bad)

    def test_drink(self):
        """Drunk mode (#182): who (names with "and"), the drink, how strong; "sober" takes it back; never everyone."""
        self.assertEqual(self.p("drink Gundrik, ale"), {"form": "drink", "args": {"who": ["Gundrik"], "what": "ale", "strength": None}})
        self.assertEqual(self.p("drink **Gundrik**, Miri and Lambert, dwarf spirits, Strong")["args"],
                         {"who": ["Gundrik", "Miri", "Lambert"], "what": "dwarf spirits", "strength": "strong"})
        self.assertEqual(self.p("drink Gundrik, ale, Hard (-20)")["args"]["strength"], "hard")
        self.assertEqual(self.p("drink Gundrik, strong ale")["args"], {"who": ["Gundrik"], "what": "strong ale", "strength": None})
        self.assertEqual(self.p("drink Gundrik and Miri, sober.")["args"], {"who": ["Gundrik", "Miri"], "op": "sober"})
        for bad in ("drink", "drink Gundrik", "drink Gundrik, ", "drink , ale", "drink Gundrik, strong"):
            self.assertIn('write it as "drink', self.p(bad)["error"], bad)
        self.assertIn("name each PC", self.p("drink everyone, ale")["error"])

    def test_grudge(self):
        """A Dwarf's Book of Grudges: a culprit met (a difficulty last, if any), the night's end, a dead Dwarf's legacy."""
        meet = {"op": "meet", "actor": "Gundrik", "culprit": "Otto Kleist", "difficulty": "challenging"}
        self.assertEqual(self.p("grudge Gundrik, Otto Kleist"), {"form": "grudge", "args": meet})
        self.assertEqual(self.p("grudge **Gundrik**, Otto Kleist, Hard (-20)")["args"], {**meet, "difficulty": "hard"})
        self.assertEqual(self.p("grudge Gundrik, Hilda, his daughter")["args"]["culprit"], "Hilda, his daughter")
        self.assertEqual(self.p("grudge Tonight."), {"form": "grudge", "args": {"op": "tonight"}})
        self.assertEqual(self.p("grudge legacy Gundrik, for Thorin Ironhand")["args"], {"op": "legacy", "actor": "Gundrik", "heir": "Thorin Ironhand"})
        for bad in ("grudge", "grudge Gundrik", "grudge Gundrik, ", "grudge , Otto", "grudge legacy Gundrik"):
            self.assertIn('write it as "grudge', self.p(bad)["error"], bad)

    def test_corruption(self):
        """Corruption (#92): strength, the test, who (names with "and", or everyone), the source last."""
        self.assertEqual(self.p("corruption minor, endurance, everyone, the warpstone shard"),
                         {"form": "corruption", "args": {"strength": "minor", "skill": "endurance", "who": "everyone", "source": "the warpstone shard"}})
        self.assertEqual(self.p("corruption Moderate, Cool, **Miri** and Lambert, the daemon's gaze")["args"],
                         {"strength": "moderate", "skill": "cool", "who": ["Miri", "Lambert"], "source": "the daemon's gaze"})
        self.assertEqual(self.p("corruption major, endurance, Miri, Gundrik and Lambert, contact with Mutant 1 and Mutant 2")["args"]["who"],
                         ["Miri", "Gundrik", "Lambert"])
        self.assertEqual(self.p("corruption minor, cool, Miri And Lambert, x")["args"]["who"], ["Miri", "Lambert"])
        self.assertEqual(self.p("corruption major, endurance, Gundrik, contact with Mutant 1 and Mutant 2")["args"]["source"],
                         "contact with Mutant 1 and Mutant 2")
        for bad in ("corruption", "corruption minor", "corruption minor, endurance, everyone", "corruption dire, cool, Miri, x",
                    "corruption minor, willpower, Miri, x", "corruption minor, cool, , x", "corruption minor, cool, everyone and Miri, x"):
            self.assertIn("error", self.p(bad), bad)
        self.assertIn('write it as "corruption', self.p("corruption minor")["error"])

    def test_mutate_and_fall(self):
        # fallen to Chaos (#82): the card's line and the handover's
        none = {"other": False, "kind": None, "choice": None}
        self.assertEqual(self.p("mutate Miri"), {"form": "mutate", "args": {"actor": "Miri", **none}})
        self.assertEqual(self.p("mutate **Miri Starling**, other"), {"form": "mutate", "args": {"actor": "Miri Starling", **none, "other": True}})
        self.assertEqual(self.p("mutate Miri, Body")["args"]["kind"], "body")
        self.assertEqual(self.p("mutate Miri, other, mental")["args"], {"actor": "Miri", "other": True, "kind": "mind", "choice": None})
        self.assertEqual(self.p("mutate Miri, choice Tentacles")["args"]["choice"], "Tentacles")
        self.assertIn("error", self.p("mutate"))
        self.assertIn("choice <name>", self.p("mutate Miri, quickly")["error"])
        self.assertEqual(self.p("fall Miri Starling"), {"form": "fall", "args": {"actor": "Miri Starling"}})
        self.assertIn("error", self.p("fall"))
        self.assertIn("one PC", self.p("fall Miri, Gundrik")["error"])
    def test_mount_and_dismount(self):
        # mounts #111 Build 1: the DM's NPC riders; mount.js refuses a PC (Rule Zero)
        self.assertEqual(DL.parse("> Do: mount Goblin 2 on Giant Wolf 1"), {"form": "mount", "args": {"rider": "Goblin 2", "mount": "Giant Wolf 1"}})
        self.assertEqual(DL.parse("> Do: mount the Road Warden onto **Riding Horse**"), {"form": "mount", "args": {"rider": "Road Warden", "mount": "Riding Horse"}})
        self.assertEqual(DL.parse("> Do: dismount Goblin 2"), {"form": "dismount", "args": {"rider": "Goblin 2"}})
        self.assertEqual(DL.parse("> Do: dismount Goblin 2 from Giant Wolf 1"), {"form": "dismount", "args": {"rider": "Goblin 2"}})
        for bad in ("> Do: mount Goblin 2", "> Do: mount Goblin 2, Goblin 3 on Giant Wolf", "> Do: dismount"):
            self.assertIn("error", DL.parse(bad), bad)

    def test_falls(self):
        """Flying mounts #214: how far a flier that can no longer fly drops; its rider with it."""
        self.assertEqual(self.p("falls Mina's Pegasus, 20 yards"), {"form": "falls", "args": {"token": "Mina's Pegasus", "yards": 20}})
        self.assertEqual(self.p("falls the **Griffon**, 1 yard")["args"], {"token": "Griffon", "yards": 1})
        for far in ("all the way", "all the way down.", "to the ground"):
            self.assertEqual(self.p(f"falls Griffon 2, {far}"), {"form": "falls", "args": {"token": "Griffon 2", "all": True}})
        for bad in ("falls", "falls Griffon", "falls Griffon, far", "falls Griffon, 0 yards", "falls Griffon, Wyvern, 20 yards", "falls Griffon, 9000"):
            self.assertIn("falls <token>", self.p(bad)["error"], bad)
        self.assertIn("falls, steed", self.p("fals Griffon, 20")["error"], "the list of forms names it")

    def test_rails(self):
        """#214 Build 2: a derailed mine train lifted back on its rails."""
        self.assertEqual(self.p("rails Mining Carriage"), {"form": "rails", "args": {"token": "Mining Carriage"}})
        self.assertEqual(self.p("rails the Mining Carriage 2.")["form"], "rails")
        for bad in ("rails", "rails Carriage, now"):
            self.assertIn("rails <carriage>", self.p(bad)["error"], bad)
        self.assertIn("steed, rails", self.p("rals Carriage")["error"], "the list of forms names it")

    def test_steed(self):
        """Flying mounts #214: a mount won in the story made a PC's own."""
        self.assertEqual(self.p("steed Miri, Griffon, reared from the egg, two winters"),
                         {"form": "steed", "args": {"pc": "Miri", "creature": "Griffon", "how": "reared from the egg, two winters"}})
        self.assertEqual(self.p('steed Miri, the Demigryph, "Old Sorrow", war, broken at the Knights\' yard.')["args"],
                         {"pc": "Miri", "creature": "Demigryph", "name": "Old Sorrow", "war": True, "how": "broken at the Knights' yard"})
        self.assertEqual(self.p('steed Miri, Pegasus, war, “Snow, the Second”, a gift of the Elector')["args"],
                         {"pc": "Miri", "creature": "Pegasus", "name": "Snow, the Second", "war": True, "how": "a gift of the Elector"})
        self.assertEqual(self.p("steed Miri, Griffon, war booty from the camp")["args"], {"pc": "Miri", "creature": "Griffon", "how": "war booty from the camp"})
        self.assertEqual(self.p("steed undo Miri Starling"), {"form": "steed", "args": {"pc": "Miri Starling", "undo": True}})
        for bad in ("steed", "steed Miri", "steed Miri, Griffon", "steed Miri, Griffon, war", 'steed Miri, Griffon, "Beak"', "steed undo", "steed undo Miri, Gundrik"):
            self.assertIn("how it came", self.p(bad)["error"], bad)

    def test_hitch_and_unhitch(self):
        # driven vehicles #131 Build 1: the DM's own teams; vehicle.js refuses a player's animal (Rule Zero)
        self.assertEqual(DL.parse("> Do: hitch Draught Horse 2 to the Coach"), {"form": "hitch", "args": {"animal": "Draught Horse 2", "vehicle": "Coach"}})
        self.assertEqual(DL.parse("> Do: hitch **Nag** onto Light Wagon")["args"], {"animal": "Nag", "vehicle": "Light Wagon"})
        self.assertEqual(DL.parse("> Do: unhitch Draught Horse 2"), {"form": "unhitch", "args": {"animal": "Draught Horse 2"}})
        self.assertEqual(DL.parse("> Do: unhitch Draught Horse 2 from the Coach")["args"], {"animal": "Draught Horse 2"})
        for bad in ("> Do: hitch Nag", "> Do: hitch Nag, Mule to Cart", "> Do: unhitch", "> Do: unhitch Nag, Mule"):
            self.assertIn("error", DL.parse(bad), bad)
        self.assertIn("unhitch", self.p("hich Nag to Cart")["error"], "the list of forms names it")

    def test_in_hand(self):
        """Driven vehicles #131 Build 2: a runaway brought in hand another way than its own test, by the DM's word."""
        self.assertEqual(DL.parse("> Do: in hand Coach"), {"form": "inhand", "args": {"vehicle": "Coach"}})
        self.assertEqual(DL.parse("> Do: in hand: the **Light Wagon**")["args"], {"vehicle": "Light Wagon"})
        for bad in ("> Do: in hand", "> Do: in Coach", "> Do: in hand Coach, Cart"):
            self.assertIn("in hand <vehicle", DL.parse(bad)["error"], bad)
        self.assertIn("in hand", self.p("hich Nag to Cart")["error"], "the list of forms names it")

    def test_crash(self):
        """The same runaway striking something the map does not show."""
        self.assertEqual(DL.parse("> Do: crash the **Light Wagon**"), {"form": "crash", "args": {"vehicle": "Light Wagon"}})
        for bad in ("> Do: crash", "> Do: crash Coach, Cart"):
            self.assertIn("crash <vehicle", DL.parse(bad)["error"], bad)

    def test_advantage(self):
        # a fighter's Advantage (issue #86): +N and -N change it, a bare number sets it
        self.assertEqual(self.p("advantage Bandit 2, +1"), {"form": "advantage", "args": {"token": "Bandit 2", "by": 1}})
        self.assertEqual(self.p("advantage **Gundrik**, -1")["args"], {"token": "Gundrik", "by": -1})
        self.assertEqual(self.p("advantage Gundrik, + 2")["args"], {"token": "Gundrik", "by": 2})
        self.assertEqual(self.p("advantage the Orc, 0")["args"], {"token": "Orc", "value": 0})
        self.assertEqual(self.p("advantage Orc, to 3")["args"], {"token": "Orc", "value": 3})
        for bad in ("advantage", "advantage Orc", "advantage Orc, lots", "advantage Orc, +0", "advantage Orc, +11",
                    "advantage Orc, 11", "advantage Orc, Bandit, +1", "advantage , +1"):
            self.assertIn("error", self.p(bad), bad)
        self.assertIn("advantage", self.p("advnatage Orc, +1")["error"], "the list of forms names it")

    def test_fate(self):
        # a Fate point spent to live (issue #138, Core p. 170): the option is the player's, so a line without one is no line
        self.assertEqual(self.p("fate Miri, another day"), {"form": "fate", "args": {"actor": "Miri", "how": "another day"}})
        for words in ("Die Another Day", "**die another day**", '"Die Another Day".'):
            self.assertEqual(self.p(f"fate the Miri, {words}")["args"], {"actor": "Miri", "how": "another day"}, words)
        for words in ("missed", "miss", "How Did That Miss?", "it missed"):
            self.assertEqual(self.p(f"fate Miri Starling, {words}")["args"], {"actor": "Miri Starling", "how": "missed"}, words)
        self.assertEqual(self.p("fate Miri, undo")["args"], {"actor": "Miri", "how": "undo"})
        # the guide's row reads ", undo for a slip" beside ", spent", which goes after the option: so written too (#151)
        for line in ("fate Miri, another day, undo", "fate Miri, missed, undo", "fate Miri, Die Another Day, undo.", "fate Miri, another day, spent, undo"):
            self.assertEqual(self.p(line)["args"], {"actor": "Miri", "how": "undo"}, line)
        self.assertEqual(self.p("fate Miri, another day, spent")["args"], {"actor": "Miri", "how": "another day", "spent": True})
        for bad in ("fate", "fate Miri", "fate Miri, spent", "fate Miri, -1", "fate , missed", "fate Miri, Gundrik, missed", "fate Miri, undo, spent"):
            self.assertIn("error", self.p(bad), bad)
        self.assertIn("ask", self.p("fate Miri")["error"], "no option named: the DM asks its player")
        self.assertIn("fate", self.p("ftae Miri, missed")["error"], "the list of forms names it")

    def test_yards(self):
        # a PC's movement in a fight (issue #115): a sprint's SL, yards a ruling gives, or the count started again
        self.assertEqual(self.p("yards Gundrik, sprint -2"), {"form": "yards", "args": {"token": "Gundrik", "sprint": -2}})
        self.assertEqual(self.p("yards **Miri Starling**, sprint +3 SL")["args"], {"token": "Miri Starling", "sprint": 3})
        self.assertEqual(self.p("yards Gundrik, sprint 0")["args"], {"token": "Gundrik", "sprint": 0})
        self.assertEqual(self.p("yards the Lambert, +4")["args"], {"token": "Lambert", "by": 4})
        self.assertEqual(self.p("yards Lambert, + 6 yards")["args"], {"token": "Lambert", "by": 6})
        self.assertEqual(self.p("yards Lambert, again.")["args"], {"token": "Lambert", "again": True})
        for bad in ("yards", "yards Gundrik", "yards Gundrik, sprint", "yards Gundrik, 4", "yards Gundrik, -4", "yards Gundrik, +0",
                    "yards Gundrik, +201", "yards Gundrik, sprint 21", "yards Gundrik, Miri, +4", "yards , +4", "yards Gundrik, far"):
            self.assertIn("error", self.p(bad), bad)
        self.assertIn("yards", self.p("yrads Gundrik, +4")["error"], "the list of forms names it")

    def test_xp(self):
        self.assertEqual(self.p("xp Gundrik, +100, the session, a good one")["args"],
                         {"actor": "Gundrik", "amount": 100, "reason": "the session, a good one"})
        self.assertEqual(self.p("xp Gundrik, 50 XP, fine roleplaying")["args"]["amount"], 50)
        self.assertTrue(self.p("xp Gundrik, -50, oops")["refused"])
        self.assertIn("error", self.p("xp Gundrik, +100"))
        self.assertIn("error", self.p("xp Gundrik, +0, nothing"))

    def test_coin(self):
        # coin a PC earned (issue #95, brief project-files/briefs/shopping.md): never a minus
        self.assertEqual(self.p("coin Gundrik, +2gc 10ss, the reeve's bounty"),
                         {"form": "coin", "args": {"actors": ["Gundrik"], "bp": 600, "reason": "the reeve's bounty"}})
        self.assertEqual(self.p("coin Miri and Lambert, +15ss, their share, from the reeve")["args"],
                         {"actors": ["Miri", "Lambert"], "bp": 180, "reason": "their share, from the reeve"})
        self.assertEqual(self.p("coin **Gundrik**, 22/6, sold the crossbow")["args"]["bp"], 270, "the book's 22/6")
        self.assertEqual(self.p("coin Gundrik, +12/-, a sale")["args"]["bp"], 144)
        self.assertEqual(self.p("coin Gundrik, +6d, a tip")["args"]["bp"], 6)
        self.assertEqual(self.p("coin Gundrik, +2 crowns, the bounty")["args"]["bp"], 480)
        r = self.p("coin Gundrik, -2gc, the fine")
        self.assertTrue(r["refused"])
        self.assertIn("Use shop bill", r["error"])
        self.assertIn("error", self.p("coin Gundrik, +2gc"), "a reason is needed")
        self.assertIn("error", self.p("coin Gundrik, lots, the bounty"))
        self.assertIn("error", self.p("coin Gundrik, +0gc, nothing"))
        self.assertIn("error", self.p("coin Gundrik, +1001gc, a typo"))
        self.assertFalse(self.p("coin Gundrik, +1001gc, a typo")["refused"])
        self.assertEqual(DL.parse_coin("12GC 10/–"), 12 * 240 + 120, "the book's own en dash")
        self.assertIsNone(DL.parse_coin("a lot"))
        self.assertEqual(self.p("coin Gundrik, +2gc10ss, close up")["args"]["bp"], 600, "written close up")
        self.assertEqual(DL.parse_coin("1gc2ss6bp"), 270, "the system's own money string")
        self.assertEqual(DL.parse_coin("2s6d"), 30)
        self.assertIsNone(DL.parse_coin("5"), "a line names its unit")

    def test_engaged(self):
        self.assertEqual(self.p("engaged Bandit 2 with Ada"), {"form": "engaged", "args": {"a": "Bandit 2", "b": "Ada", "off": False}})
        self.assertEqual(self.p("engaged **Bandit 2**, the Innkeeper")["args"], {"a": "Bandit 2", "b": "Innkeeper", "off": False})
        self.assertEqual(self.p("not engaged Bandit 2")["args"], {"a": "Bandit 2", "b": None, "off": True})
        self.assertEqual(self.p("Not Engaged Bandit 2 with Ada")["args"], {"a": "Bandit 2", "b": "Ada", "off": True})
        self.assertEqual(self.p("not engaged Man with the Scar with Ada")["args"], {"a": "Man with the Scar", "b": "Ada", "off": True})
        self.assertIn("error", self.p("engaged Bandit 2"))
        self.assertIn("error", self.p("engaged Bandit 2 with"))
        self.assertIn("error", self.p("not engaged"))
        self.assertIn("error", self.p("engaged Ada with ada"))
        self.assertIn("error", self.p("engaged A, B, C"))
        r = self.p("condition Bandit 2, Engaged")
        self.assertTrue(r["refused"])
        self.assertIn("not engaged <A>", r["error"])

    def test_round(self):
        # the round counter outside a fight (issue #75 Build 2): start <why>, add <token>, next [N], end
        self.assertEqual(self.p("round start picking the lock"), {"form": "round", "args": {"op": "start", "why": "picking the lock"}})
        self.assertEqual(self.p("round start")["args"], {"op": "start", "why": None})
        self.assertEqual(self.p("round add **Bandit 2**")["args"], {"op": "add", "token": "Bandit 2"})
        self.assertEqual(self.p("round next")["args"], {"op": "next", "n": 1})
        self.assertEqual(self.p("round next 3")["args"], {"op": "next", "n": 3})
        self.assertEqual(self.p("round next 3 rounds")["args"], {"op": "next", "n": 3})
        self.assertEqual(self.p("round end")["args"], {"op": "end"})
        for bad in ("round", "round next 11", "round next 0", "round next soon", "round add", "round end now", "round sideways"):
            self.assertIn("error", self.p(bad), bad)
            self.assertFalse(self.p(bad)["refused"], bad)

    def test_not_a_form(self):
        r = self.p("teleport Bandit 2, the roof")
        self.assertIn("not a Do line", r["error"])
        self.assertFalse(r["refused"])
        self.assertIn("error", DL.parse("> Do:", REG))


class TestParseMacro(unittest.TestCase):
    def p(self, body, mode="campaign"):
        return DL.parse(f"> Do: {body}", REG, mode=mode)

    def test_the_brief_examples(self):
        r = self.p('DM Helper accounts {"op": "add", "kind": "debt", "text": "12 shillings owed to Otto", "who": "Otto", '
                   '"amount": "12 SS"}')
        self.assertEqual((r["form"], r["macro"], r["action"], r["args"]["op"]), ("macro", "DM Helper", "accounts", "add"))
        self.assertEqual(self.p('Scene Maker meet {"who": "Hooded man", "name": "Rolf Brandt"}')["action"], "meet")
        self.assertEqual(self.p('Scene Maker meet {"who": "Rolf Brandt", "known": false}')["args"]["known"], False)
        self.assertEqual(self.p('YouTube Music score {"cue": "dread"}')["args"], {"cue": "dread"})
        self.assertEqual(self.p('DM Tools card {"title": "The Hooded Man", "text": "Night, 12 Brauzeit"}')["macro"], "DM Tools")
        self.assertEqual(self.p('dm tools  card {"title": "x"}')["macro"], "DM Tools")          # case and spacing

    def test_every_registry_pair_parses(self):
        for macro, actions in REG["macros"].items():
            for action, entry in actions.items():
                args = {"op": entry["ops"][0]} if entry.get("ops") else {}
                if entry.get("one_of"):
                    args[entry["one_of"][0]] = True
                mode = "tutorial" if macro == "Sandbox setup" else "campaign"   # the tutorial's marks: sandbox lines only
                r = self.p(f"{macro} {action} {json.dumps(args)}", mode)
                self.assertEqual(r.get("form"), "macro", (macro, action, r))

    def test_unknown_pairs_and_forbidden_ops_are_refused(self):
        for body in ('DM Helper hire {"place": "Inn", "who": 1}', 'Scene Maker open {"place": "The Red Moon"}',
                     'Scene Maker cast {"who": [{"name": "Human"}]}', 'Scene Maker make {"place": "Cave"}',
                     'Scene Maker build {"place": "x"}', 'Scene Maker town {"place": "Altdorf"}',
                     'DM Helper pass {"hours": 8}', 'DM Helper status {}', 'Scene Maker where {}',
                     'Scene Maker find {"want": "inn"}', 'Scene Maker faces {}', 'DM Helper who-has {"skill": "Track"}',
                     'DM Helper due {}', 'DM Helper accounts {"op": "list"}', 'DM Helper accounts {"op": "due"}',
                     'DM Helper accounts {"op": "remove", "id": "a1"}', 'DM Helper accounts {"op": "clear"}',
                     'DM Helper watch {"op": "remove", "id": "w1"}', 'DM Helper forget {"all": true}',
                     'Scene Maker rebuild {"scene": "Inn"}', 'Scene Maker journey {"op": "show"}',
                     'Scene Maker journey {"op": "set", "who": "Miri", "at": "Altdorf", "why": "x"}',
                     'Scene Maker journey {"op": "halt", "at": 0.5}', 'Scene Maker dress {"props": [{"kind": "cart"}]}',
                     'Scene Maker meet {"op": "sweep"}', 'Scene Maker light {"op": "list"}', 'DM Tools clock {"op": "remove", "name": "x"}',
                     'DM Tools clock {"op": "list"}', 'YouTube Music play {"url": "x"}', 'YouTube Music score {"want": "skaven"}',
                     'YouTube Music score {"hold": true}', 'DM Helper soundscape {"op": "clear"}', 'DM Helper travel {"days": 3}',
                     'DM Helper wages {"op": "clear"}', 'DM Helper mail {"op": "list"}', 'DM Helper mail {"op": "clear"}', 'DM Helper offstage {"op": "remove", "id": "o1"}'):
            r = self.p(body)
            self.assertTrue(r.get("refused"), (body, r))

    def test_needs_an_op_or_an_argument(self):
        r = self.p("DM Helper accounts")
        self.assertIn("takes op add | close | edit | give", r["error"])
        self.assertFalse(r["refused"])
        self.assertIn("needs one of", self.p("YouTube Music score {}")["error"])

    def test_bad_json_and_two_actions(self):
        self.assertIn("not JSON", self.p("DM Helper accounts {op: add}")["error"])
        self.assertIn("one JSON object", self.p('DM Tools card ["x"]')["error"])
        self.assertIn("two actions", self.p('DM Tools card {"action": "show"}')["error"])
        self.assertEqual(self.p('DM Tools card {"action": "card", "title": "x"}')["args"], {"title": "x"})

    def test_the_other_space(self):
        self.assertTrue(self.p('DM Tools card {"title": "x", "space": "campaign"}', mode="tutorial")["refused"])
        self.assertTrue(self.p('Scene Maker reveal {"who": "x", "space": "sandbox"}', mode="campaign")["refused"])
        self.assertEqual(self.p('Scene Maker reveal {"who": "x", "space": "sandbox"}', mode="tutorial")["form"], "macro")

    def test_no_registry_only_short_forms(self):
        self.assertTrue(DL.parse('> Do: DM Tools card {"title": "x"}', {})["refused"])
        self.assertEqual(DL.parse("> Do: hide x", {})["form"], "hide")


class TestResults(unittest.TestCase):
    def test_outcome(self):
        self.assertEqual([DL.outcome(r) for r in ("ok", "ok: a7", "failed: no token", "refused: a PC", "", None, "maybe")],
                         ["ok", "fact", "failed", "refused", "failed", "failed", "failed"])

    def test_fail_block(self):
        lines = [DL.fail_line({"text": "> Do: hide Bandti 2", "result": 'failed: no token "Bandti 2" on "Old Toll Inn" '
                                                                          "(NPC tokens: Bandit 1, Bandit 2)"})]
        b = DL.fail_block(lines, fix=True)
        self.assertEqual(b.splitlines()[0], "[DM Helper: a change you asked for did not happen. Nobody typed this, and "
                                            "nobody at the table saw the line.]")
        self.assertIn('- "> Do: hide Bandti 2": no token "Bandti 2" on "Old Toll Inn" (NPC tokens: Bandit 1, Bandit 2)', b)
        self.assertTrue(b.endswith('otherwise answer only "> (quiet)".'))
        two = DL.fail_block(lines + [DL.fail_line({"text": "> Do: hide Miri", "result": "refused: a player's token"})])
        self.assertIn("2 changes you asked for", two)
        self.assertIn('"> Do: hide Miri": refused: a player\'s token', two)
        self.assertIn("answer the message below as usual", two)
        self.assertEqual(DL.fail_block([]), "")

    def test_a_mail_line_is_not_quoted_to_the_gamemasters_window(self):
        bad = {"text": '> Do: DM Helper mail {"op":"lost","id":"m9","why":"robbed"}', "result": 'failed: there is no letter "m9"'}
        self.assertEqual(DL.gm_line(bad), "a DM Helper mail line")
        other = {"text": "> Do: drink Miri, ale", "result": "failed: no such PC"}
        self.assertEqual(DL.gm_line(other), "drink Miri, ale (no such PC)")

    def test_fact_line_and_fixable(self):
        self.assertEqual(DL.fact_line({"text": '> Do: DM Helper accounts {"op": "add"}', "result": "ok: id a7"}),
                         '- Your line "> Do: DM Helper accounts {"op": "add"}": id a7.')
        self.assertTrue(DL.fixable([{"why": "elsewhere"}, {"why": None}]))
        self.assertFalse(DL.fixable([{"why": "elsewhere"}, {"why": "unreachable"}]))

    def test_state_text(self):
        self.assertIsNone(DL.state_text("GM only"))
        self.assertIsNone(DL.state_text("DM Helper error: boom"))
        self.assertIsNone(DL.state_text(""))
        self.assertEqual(DL.state_text(" 12 Brauzeit 2512 IC, 08:00\nMiri ... "), "12 Brauzeit 2512 IC, 08:00\nMiri ...")
        self.assertTrue(DL.state_block("x").startswith(DL.STATE_HEAD + "\n"))


class TestChores(unittest.TestCase):
    def test_a_do_chore_lives_five_minutes_and_keeps_its_whole_answer(self):
        now = [1000.0]
        q = TH.Chores(now=lambda: now[0])
        c = q.add("tutorial", "do", {"lines": []})
        s = q.add("tutorial", "score", {"cue": "dread"})
        now[0] += 120                                     # past the one-minute rule
        got = q.take("tutorial")
        self.assertEqual([x["kind"] for x in got], ["do"])  # the score cue was dropped, the change was not
        long = "x" * 3000
        self.assertEqual(q.done([{"id": c["id"], "answer": long}])[0][1], long)
        self.assertEqual(q.wait_answer(c["id"], 20), (long, None))
        now[0] += 400
        self.assertIsNone(q.state(s["id"]))

    def test_never_taken_and_taken_never_answered(self):
        q = TH.Chores()
        c = q.add("campaign", "do", {"lines": []})
        t0 = time.time()
        self.assertEqual(q.wait_answer(c["id"], 20, alive=lambda: False), (None, "not taken"))
        self.assertLess(time.time() - t0, 1)
        self.assertEqual(q.take("campaign"), [])          # taken back: nothing runs late
        c = q.add("campaign", "do", {"lines": []})
        q.take("campaign")
        self.assertEqual(q.wait_answer(c["id"], 0.2, alive=lambda: True), (None, "no answer"))
        self.assertEqual(q.done([{"id": c["id"], "answer": "[]"}]), [])   # a late answer is dropped

    def test_an_answer_wakes_the_waiter(self):
        q = TH.Chores()
        c = q.add("campaign", "state", {})
        q.take("campaign")
        threading.Timer(0.1, lambda: q.done([{"id": c["id"], "answer": "12 Brauzeit"}])).start()
        t0 = time.time()
        self.assertEqual(q.wait_answer(c["id"], 5), ("12 Brauzeit", None))
        self.assertLess(time.time() - t0, 1)

    def test_a_total_wait(self):
        q = TH.Chores()
        c = q.add("campaign", "state", {})
        t0 = time.time()
        self.assertEqual(q.wait_answer(c["id"], 4, alive=lambda: True, total=0.2), (None, "not taken"))
        self.assertLess(time.time() - t0, 1)
        self.assertIsNone(q.state(c["id"]))

    def test_results_of(self):
        self.assertEqual(DL.results_of('["ok", "failed: x"]', 3), ["ok", "failed: x", "failed: no result came back for this line"])
        self.assertIsNone(DL.results_of("error: boom", 1))
        self.assertIsNone(DL.results_of('{"ok": 1}', 1))
        long = "ok: " + "a pair's fall with its Critical " * 24 + "Their player chooses, never you."
        self.assertEqual(DL.results_of(json.dumps([long]), 1), [long], "its last words say who chooses (#214)")

    def test_other_kinds_still_cut_to_500(self):
        q = TH.Chores()
        c = q.add("campaign", "score", {})
        self.assertEqual(len(q.done([{"id": c["id"], "answer": "y" * 900}])[0][1]), 500)
        self.assertEqual(q.answers, {})


# ---------- in the bridge ----------
class FakeProc:
    def __init__(self, events):
        self.stdout = [json.dumps(e) + "\n" for e in events]

    def wait(self):
        return 0


def assistant(*content):
    return {"type": "assistant", "message": {"content": list(content)}}


TXT = lambda t: {"type": "text", "text": t}
TOOL = {"type": "tool_use", "name": "mcp__foundry-mcp__execute-macro", "id": "x1", "input": {}}
RESULT = {"type": "result", "result": "", "is_error": False}


class FakeHand(threading.Thread):
    """hand.js on the table GM's window: takes the chores and answers them with answer(chore) (None: never answers)."""

    def __init__(self, answer):
        super().__init__(daemon=True)
        self.answer, self.got, self.stopped = answer, [], False

    def run(self):
        while not self.stopped:
            for ch in bridge.CHORES.take(wait=0.1):
                self.got.append(ch)
                a = self.answer(ch)
                if a is not None:
                    bridge.CHORES.done([{"id": ch["id"], "answer": a}])

    def stop(self):
        self.stopped = True
        self.join(2)


def until(cond, seconds=3.0):
    end = time.time() + seconds
    while time.time() < end:
        if cond():
            return True
        time.sleep(0.02)
    return False


def ok_all(ch):
    return json.dumps(["ok"] * len(ch["args"]["lines"])) if ch["kind"] == "do" else "12 Brauzeit 2512 IC, 08:00\nMiri: Wounds 12/12"


class BridgeBase(unittest.TestCase):
    KEYS = ("LOG", "ALERT_LOG", "PROMPT_LOG", "SCREEN_LOG", "USAGE_LOG", "HAND_LOG", "WHISPER_FILE", "STATE_FILES",
            "DO_LOG", "DO_CONFIG", "CHORES", "HAND_STATE", "HAND_SEEN", "TABLE", "HAND", "cfg")

    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.saved = {k: getattr(bridge, k) for k in self.KEYS}
        self.saved_worker = bridge.DM._worker
        for k in ("LOG", "ALERT_LOG", "PROMPT_LOG", "SCREEN_LOG", "HAND_LOG", "DO_LOG"):
            setattr(bridge, k, os.path.join(self.tmp, k.lower() + ".log"))
        bridge.USAGE_LOG = os.path.join(self.tmp, "usage.jsonl")
        bridge.WHISPER_FILE = os.path.join(self.tmp, "whispers.json")
        bridge.STATE_FILES = {"campaign": os.path.join(self.tmp, "state.json"), "tutorial": os.path.join(self.tmp, "st.json")}
        bridge.DO_CONFIG = os.path.join(self.tmp, "do-config.json")
        self.set_config()
        bridge.CHORES = TH.Chores()
        bridge.HAND = None
        bridge.HAND_STATE = {"tutorial": {"t": time.time(), "tokens": [], "users": [], "score": {}}}
        bridge.HAND_SEEN = {"t": time.time()}
        bridge.TABLE = {"seen": time.time(), "paused": False, "scene": "Inn", "mode": "tutorial", "combat": False}
        self.cfg = dict(W.DEFAULTS)
        bridge.cfg = lambda: self.cfg
        bridge.DM._worker = lambda dm: None              # no turn is ever sent to Claude
        bridge.DO_HOLD.clear()
        bridge.DO_STATS.clear()
        self.dm = bridge.DM("tutorial")
        self.dm.state["session_id"] = "s1"
        self.dm._render_beats = lambda clip, beats: None
        self.dm.feed = lambda *a, **k: None
        self.hand = None

    def tearDown(self):
        if self.hand:
            self.hand.stop()
        for k, v in self.saved.items():
            setattr(bridge, k, v)
        bridge.DM._worker = self.saved_worker
        bridge.DO_HOLD.clear()
        shutil.rmtree(self.tmp, ignore_errors=True)

    def set_config(self, **kw):
        with open(bridge.DO_CONFIG, "w") as f:
            json.dump(dict(DL.DEFAULTS, wait_seconds=0.3, state_wait_seconds=0.5, **kw), f)

    def start_hand(self, answer=ok_all):
        self.hand = FakeHand(answer)
        self.hand.start()
        return self.hand

    def run_turn(self, kind, events, whisper=None):
        d = self.dm
        d.turn_kind, d.turn_whisper, d.turn_text, d.delivered, d.tooled, d.early_sent = kind, whisper, [], 0, 0, False
        d.turn_public = []
        d._reader(FakeProc(events))
        d.turn_kind = d.turn_whisper = None

    def table_text(self):
        return "\n".join(e["text"] for e in self.dm.state["history"] if e["role"] == "dm")

    def queued(self):
        out = []
        while not self.dm.inbox.empty():
            out.append(self.dm.inbox.get_nowait())
        return out

    def log_lines(self):
        try:
            with open(bridge.DO_LOG) as f:
                return [json.loads(l) for l in f]
        except FileNotFoundError:
            return []


class TestBridgeCut(BridgeBase):
    def test_nothing_of_a_line_reaches_the_table_and_the_lines_go_as_one_chore(self):
        h = self.start_hand()
        self.run_turn("player", [assistant(TXT("The hooded man slips away.\n> Do: hide Hooded man\n\n> Do: door cellar hatch, "
                                               "locked\n\nWhat do you do?")), RESULT])
        self.assertEqual(self.table_text(), "The hooded man slips away.\n\nWhat do you do?")
        self.assertTrue(until(lambda: len(self.log_lines()) == 2))
        self.assertEqual(len(h.got), 1)
        ch = h.got[0]
        self.assertEqual((ch["kind"], ch["mode"], ch["args"]["by"]), ("do", "tutorial", "dm"))
        self.assertEqual([(l["n"], l["form"], l["text"]) for l in ch["args"]["lines"]],
                         [(1, "hide", "> Do: hide Hooded man"), (2, "door", "> Do: door cellar hatch, locked")])
        self.assertEqual(ch["args"]["lines"][1]["args"], {"door": "cellar hatch", "state": "locked"})
        self.assertEqual([r["result"] for r in self.log_lines()], ["ok", "ok"])
        self.assertEqual(self.queued(), [])                       # nothing failed: no fix turn

    def test_npc_and_move_lines_go_in_the_chore_with_its_seq_and_mark_the_reply(self):
        h = self.start_hand()
        self.dm.turn_seq = 7
        self.run_turn("player", [assistant(TXT("The bandit lunges.\n> Move: Bandit 2 to Miri, charge\n"
                                               "> NPC: Bandit 3, doing hanging back\n> Attack: Bandit 2 on Miri, charge")), RESULT])
        self.assertEqual(self.table_text(), "The bandit lunges.\n> Attack: Bandit 2 on Miri, charge")
        self.assertTrue(until(lambda: len(h.got) == 1))
        ch = h.got[0]
        self.assertEqual(ch["args"]["seq"], 7)
        self.assertEqual([(l["form"], l["args"]["text"]) for l in ch["args"]["lines"]],
                         [("move", "> Move: Bandit 2 to Miri, charge"), ("npc", "> NPC: Bandit 3, doing hanging back")])
        dm = [e for e in self.dm.state["history"] if e["role"] == "dm"]
        self.assertEqual(dm[-1].get("doSeq"), 7)              # combat.js and fight.js wait for these lines first

    def test_a_reply_with_only_do_lines_has_no_doseq(self):
        self.start_hand()
        self.dm.turn_seq = 8
        self.run_turn("player", [assistant(TXT("Quiet.\n> Do: hide Hooded man")), RESULT])
        dm = [e for e in self.dm.state["history"] if e["role"] == "dm"]
        self.assertNotIn("doSeq", dm[-1])

    def test_the_early_beat_and_a_whisper_are_cut_too(self):
        self.start_hand()
        self.run_turn("player", [assistant(TXT("Boots on the stair.\n> Do: show Bandit 2"), TOOL),
                                 assistant(TXT("[whisper Miri]\nYou see him palm the key.\n> Do: hide Hooded man\n[/whisper]\n\n"
                                               "What now?")), RESULT])
        dms = [e["text"] for e in self.dm.state["history"] if e["role"] == "dm"]
        self.assertEqual(dms, ["Boots on the stair.", "What now?"])   # the early beat, then the rest
        ws = bridge._load_whispers()
        self.assertEqual([w["text"] for w in ws], ["You see him palm the key."])
        self.assertTrue(until(lambda: len(self.log_lines()) == 2))
        self.assertEqual([r["line"] for r in self.log_lines()], ["> Do: show Bandit 2", "> Do: hide Hooded man"])

    def test_a_reply_of_only_lines_and_quiet_shows_nothing(self):
        self.start_hand()
        self.run_turn("alert", [assistant(TXT("> Do: hide Bandit 2\n> (quiet)")), RESULT])
        self.assertEqual(self.table_text(), "")
        self.assertFalse([e for e in self.dm.state["history"] if e["role"] == "dm"])   # nothing goes to the chat
        self.assertTrue(until(lambda: len(self.log_lines()) == 1))

    def test_a_handover_turns_lines_never_run(self):
        h = self.start_hand()
        self.dm.turn_kind = "handover"
        self.assertEqual(self.dm._take_do("x\n> Do: hide Bandit 2"), "x")
        time.sleep(0.3)
        self.assertEqual(h.got, [])


class TestBridgeFailures(BridgeBase):
    def test_a_failed_line_gets_one_fix_turn_when_the_dm_is_idle(self):
        self.start_hand(lambda ch: json.dumps(["failed: no token \"Bandti 2\" on \"Inn\" (NPC tokens: Bandit 1, Bandit 2)",
                                               "ok: accounts added as a7"]))
        self.run_turn("player", [assistant(TXT('Done.\n> Do: hide Bandti 2\n> Do: DM Helper accounts {"op": "add", '
                                               '"kind": "debt", "text": "x"}')), RESULT])
        self.assertTrue(until(lambda: not self.dm.inbox.empty()))
        self.assertEqual(self.queued(), [("fix", "")])
        p = self.dm._compose("fix", "", self.cfg)
        self.assertIn(DL.FAIL_HEAD.format(what="a change"), p)
        self.assertIn('- "> Do: hide Bandti 2": no token "Bandti 2" on "Inn" (NPC tokens: Bandit 1, Bandit 2)', p)
        self.assertIn('- Your line "> Do: DM Helper accounts {"op": "add", "kind": "debt", "text": "x"}": accounts added as a7.', p)
        self.assertTrue(p.rstrip().endswith('otherwise answer only "> (quiet)".'))
        self.assertIsNone(self.dm._compose("fix", "", self.cfg))   # used up: a second fix turn has nothing to say

    def test_lines_on_again_is_said_once_after_the_dm_was_told_they_were_off(self):
        # #56's second PC step: the PC test held lines off for a while, then lifted it, and the DM went on using the
        # tools in a whisper because nothing said they were back
        bridge.do_hold("tutorial", {"lines": "off"}, 60)
        self.run_turn("player", [assistant(TXT("Gone.\n> Do: hide Bandit 2")), RESULT])
        self.assertTrue(until(lambda: not self.dm.inbox.empty()))
        self.assertEqual(self.queued(), [("fix", "")])
        p = self.dm._compose("fix", "", self.cfg)
        self.assertIn(DL.OFF, p)
        self.assertNotIn(DL.ON_LINE, self.dm._compose("player", "[As Miri] still off", self.cfg))
        bridge.do_hold("tutorial", {"lines": "on"}, 0)
        p = self.dm._compose("player", "[As Miri] I wait.", self.cfg)
        self.assertIn(DL.ON_LINE, p)
        self.assertLess(p.index(DL.ON_LINE), p.index("[As Miri] I wait."))
        self.assertNotIn(DL.ON_LINE, self.dm._compose("player", "again", self.cfg))

    def test_lines_on_is_never_said_to_a_dm_that_was_not_told_they_were_off(self):
        self.assertNotIn(DL.ON_LINE, self.dm._compose("player", "[As Miri] I wait.", self.cfg))

    def test_while_a_message_waits_the_failure_rides_on_it(self):
        self.start_hand(lambda ch: json.dumps(["failed: no door \"front\""]))
        self.dm.inbox.put(("player", "[As Miri] I wait."))
        self.run_turn("player", [assistant(TXT("Done.\n> Do: door front, open")), RESULT])
        self.assertTrue(until(lambda: bool(self.dm.do_fails)))
        self.assertEqual(self.queued(), [("player", "[As Miri] I wait.")])          # no fix turn
        p = self.dm._compose("player", "[As Miri] I wait.", self.cfg)
        self.assertIn('- "> Do: door front, open": no door "front"', p)
        self.assertIn("answer the message below as usual", p)
        self.assertLess(p.index("did not happen"), p.index("[As Miri] I wait."))
        self.assertNotIn("did not happen", self.dm._compose("player", "again", self.cfg))

    def test_results_that_come_while_their_turn_still_runs_wait_for_its_end(self):
        self.start_hand(lambda ch: json.dumps(["failed: no token"]))
        d = self.dm
        d._begin_turn("player", None)
        d._take_do("> Do: hide Nobody")
        self.assertTrue(until(lambda: bool(d.do_pending)))
        self.assertTrue(d.inbox.empty())
        d._end_turn("player", self.cfg)
        self.assertEqual(self.queued(), [("fix", "")])

    def test_no_loops_a_fix_turns_own_failure_rides_and_the_gm_is_told(self):
        self.start_hand(lambda ch: json.dumps(["failed: no token"]))
        self.run_turn("fix", [assistant(TXT("> Do: hide Nobody\n> (quiet)")), RESULT])
        self.assertTrue(until(lambda: bool(self.dm.do_fails)))
        time.sleep(0.1)
        self.assertEqual(self.queued(), [])
        notes = [e for e in self.dm.state["history"] if e["role"] == "note"]
        self.assertEqual(len(notes), 1)
        self.assertTrue(notes[0]["secret"])
        self.assertIn("A change the DM asked for did not happen: hide Nobody (no token)", notes[0]["text"])

    def test_never_taken_and_taken_never_answered(self):
        bridge.HAND_STATE, bridge.HAND_SEEN = {}, {"t": 0}       # no window asks for chores
        res = self.dm.run_lines(["> Do: hide Bandit 2"], kind="test", wait=True)
        self.assertIn("no Gamemaster window is taking changes", res[0]["result"])
        self.assertEqual(bridge.CHORES.items, [])
        bridge.HAND_STATE = {"tutorial": {"t": time.time()}}
        bridge.HAND_SEEN = {"t": time.time()}
        self.start_hand(lambda ch: None)                          # takes it, never answers
        res = self.dm.run_lines(["> Do: hide Bandit 2", "> Do: show Bandit 3"], kind="test", wait=True)
        self.assertEqual(len(res), 2)
        for r in res:
            self.assertTrue(r["result"].startswith("failed: the table's window took the change and did not answer"), r)
        self.assertEqual(self.dm.do_fails, [])                    # a test's results go back to the caller only

    def test_an_unreachable_table_rides_instead_of_a_fix_turn(self):
        bridge.TABLE["mode"] = "campaign"                          # the players are on the campaign's scene
        self.dm.run_lines(["> Do: hide Bandit 2"], kind="player", wait=True)
        self.assertEqual(self.queued(), [])
        self.assertEqual(len(self.dm.do_fails), 1)
        self.assertIn("the other space's scene", self.dm.do_fails[0]["result"])

    def test_refusals_need_no_foundry(self):
        h = self.start_hand()
        res = self.dm.run_lines(['> Do: DM Helper accounts {"op": "remove", "id": "a1"}', "> Do: sheet Miri, wounds 3",
                                 "> Do: hide Bandit 2"], kind="test", wait=True)
        self.assertTrue(res[0]["result"].startswith("refused: "))
        self.assertTrue(res[1]["result"].startswith("refused: "))
        self.assertEqual(res[2]["result"], "ok")
        self.assertEqual([len(c["args"]["lines"]) for c in h.got], [1])   # only the good line went to Foundry

    def test_lines_off_nothing_runs_and_the_dm_is_told(self):
        self.set_config(lines="off")
        h = self.start_hand()
        self.run_turn("player", [assistant(TXT("Done.\n> Do: hide Bandit 2")), RESULT])
        self.assertTrue(until(lambda: not self.dm.inbox.empty()))
        self.assertEqual(h.got, [])
        self.assertEqual(self.queued(), [("fix", "")])                # the fix turn is where it uses the tool
        self.assertIn(DL.OFF, self.dm._compose("fix", "", self.cfg))
        self.dm.state["session_id"] = None
        self.assertIn(DL.OFF_LINE, self.dm._compose("player", "hello", self.cfg))   # a conversation's first prompt
        self.dm.state["session_id"] = "s2"
        self.assertNotIn(DL.OFF_LINE, self.dm._compose("player", "hello", self.cfg))
        self.assertEqual(bridge.do_hold("tutorial", {"lines": "on"}, 60)["set"]["lines"], "on")   # the test's switch
        self.assertEqual(bridge.do_cfg("tutorial")["lines"], "on")
        bridge.do_hold("tutorial", {"lines": "on"}, 0)
        self.assertEqual(bridge.do_cfg("tutorial")["lines"], "off")
        self.assertFalse(bridge.do_hold("tutorial", {"wounds": "on"}, 60)["ok"])

    def test_the_desk_has_no_fix_turn_its_failures_ride_on_its_next_prompt(self):
        self.start_hand(lambda ch: json.dumps(["failed: no token"]))
        self.dm.turn_desk = types.SimpleNamespace(cards=None)
        self.dm._take_do("> Do: condition Bandti, Prone")
        self.dm.turn_desk = None
        self.assertTrue(until(lambda: bool(self.dm.do_fails)))
        self.assertEqual(self.queued(), [])
        p = self.dm._compose("player", "[As Miri] I strike.", self.cfg, desk=types.SimpleNamespace(cards=None))
        self.assertIn('"> Do: condition Bandti, Prone": no token', p)

    def test_a_fact_survives_a_refresh(self):
        self.dm.do_facts.append('- Your line "> Do: DM Helper watch {"op": "add"}": watch added as w3.')
        self.dm._quiet_turn = lambda kind, prompt, timeout, desk=None: (setattr(self.dm, "startup", prompt), "done")[1]
        self.dm._record = lambda rec: None
        self.dm._fresh_start(RF.load_config(bridge.REFRESH_CONFIG), self.dm.state, "refresh", "test", "the note")
        self.assertNotIn("watch added as w3", self.dm.startup)
        self.assertIn("watch added as w3", self.dm._compose("player", "[As Miri] Hello.", self.cfg))


class TestTableState(BridgeBase):
    def test_the_three_moments_only(self):
        h = self.start_hand()
        d = self.dm
        d.state["session_id"] = None                               # a new conversation: the session's first prompt
        p = d._compose("player", "[As Miri] Hello.", self.cfg)
        self.assertIn(DL.STATE_HEAD + "\n12 Brauzeit 2512 IC, 08:00", p)
        self.assertEqual(h.got[-1]["kind"], "state")
        self.assertEqual(h.got[-1]["args"], {"space": "sandbox"})
        d.state["session_id"] = "s1"
        d.state["last_turn_end"] = time.time() - 60
        self.assertNotIn(DL.STATE_HEAD, d._compose("player", "[As Miri] Again.", self.cfg))    # not on other prompts
        d.mark_scene(SC.NEW_MAP.format(scene="Cellar"), "Cellar")   # the players' map changed
        p = d._compose("player", "[As Miri] Down we go.", self.cfg)
        self.assertIn(DL.STATE_HEAD, p)
        self.assertLess(p.index(DL.STATE_HEAD), p.index("[As Miri] Down we go."))
        self.assertNotIn(DL.STATE_HEAD, d._compose("player", "[As Miri] And?", self.cfg))
        d.state["last_turn_end"] = time.time() - 5 * 3600         # no turn for longer than session_gap_hours
        self.assertIn(DL.STATE_HEAD, d._compose("roll", "Miri rolled Perception: 23 against 30", self.cfg))
        n = len(h.got)
        d._compose("player", "[As Miri] x", self.cfg, desk=types.SimpleNamespace(cards=None))   # the desk never asks
        self.assertEqual(len(h.got), n)

    def test_no_answer_in_time_leaves_todays_prompt(self):
        self.start_hand(lambda ch: None)
        self.dm.state["session_id"] = None
        t0 = time.time()
        p = self.dm._compose("player", "[As Miri] Hello.", self.cfg)
        self.assertLess(time.time() - t0, 2)
        self.assertNotIn(DL.STATE_HEAD, p)

    def test_state_off(self):
        self.set_config(state="off")
        h = self.start_hand()
        self.dm.state["session_id"] = None
        self.assertNotIn(DL.STATE_HEAD, self.dm._compose("player", "[As Miri] Hello.", self.cfg))
        self.assertEqual(h.got, [])

    def test_the_start_up_prompt(self):
        self.start_hand()
        self.dm._quiet_turn = lambda kind, prompt, timeout, desk=None: (setattr(self.dm, "startup", prompt), "done")[1]
        self.dm._record = lambda rec: None
        self.dm._fresh_start(RF.load_config(bridge.REFRESH_CONFIG), self.dm.state, "refresh", "test", "the note")
        self.assertIn(DL.STATE_HEAD, self.dm.startup)
        self.assertIn(RF.READING_WITH_STATE["tutorial"], self.dm.startup)
        self.assertNotIn("and call the DM Helper's", self.dm.startup)
        plain = RF.startup_prompt("tutorial", "n", [], [], "refresh", "")
        self.assertIn(RF.READING["tutorial"], plain)               # with no block: today's wording


class TestConfig(unittest.TestCase):
    def test_defaults_bad_values_and_the_repo_file(self):
        d = tempfile.mkdtemp()
        try:
            p = os.path.join(d, "do-config.json")
            self.assertEqual(DL.load_config(p), DL.DEFAULTS)
            self.assertTrue(os.path.exists(p))                      # written with the defaults
            with open(p, "w") as f:
                json.dump({"lines": "OFF", "state": False, "wait_seconds": "x", "state_wait_seconds": 2}, f)
            c = DL.load_config(p)
            self.assertEqual((c["lines"], c["state"], c["wait_seconds"], c["state_wait_seconds"]), ("off", "off", 20, 2))
        finally:
            shutil.rmtree(d, ignore_errors=True)
        repo = DL.load_config(DL.CONFIG_PATH)
        self.assertEqual({k: repo[k] for k in DL.DEFAULTS}, DL.DEFAULTS)           # the brief's settings

    def test_the_registry_has_dustins_list(self):
        m = REG["macros"]
        self.assertEqual(m["DM Helper"]["accounts"]["ops"], ["add", "close", "edit", "give"])
        self.assertEqual(m["DM Helper"]["watch"]["ops"], ["add"])
        for name in ("meet", "reveal", "light"):
            self.assertIn(name, m["Scene Maker"])
        self.assertIn("score", m["YouTube Music"])
        self.assertIn("card", m["DM Tools"])
        for macro, actions in m.items():                       # nothing in it that code refuses anyway
            for action, entry in actions.items():
                self.assertNotIn(action, DL.NEVER_OPS + DL.PLACING + DL.LOOKUPS + ("pass",), (macro, action))
                for op in entry.get("ops") or []:
                    self.assertNotIn(op, DL.NEVER_OPS + DL.LOOKUP_OPS, (macro, action, op))



class Waits(unittest.TestCase):
    def test_a_chore_with_walks_waits_longer_for_them(self):
        mv = {"line": {"form": "move"}}
        self.assertEqual(DL.job_wait(20, [{"line": {"form": "hide"}}]), 20)
        self.assertEqual(DL.job_wait(20, [mv, {"line": {"form": "npc"}}, mv]), 40)
        self.assertEqual(DL.job_wait(20, [mv] * 9), 60)                 # 40 s more at most
        self.assertEqual(DL.job_wait(20, [{"text": "x", "result": "failed: off"}]), 20)


class TutorialMarks(unittest.TestCase):
    """The guided tutorial's lesson and beat marks are lines (issue #101); its other ops and the campaign are not."""
    def test_lesson_and_beat_in_the_sandbox_only(self):
        ok = DL.parse('> Do: Sandbox setup tutorial {"op": "lesson", "id": "talk", "who": "Anke"}', mode="tutorial")
        self.assertEqual((ok.get("macro"), ok.get("action"), ok["args"]["op"]), ("Sandbox setup", "tutorial", "lesson"))
        self.assertEqual(DL.parse('> Do: Sandbox setup tutorial {"op": "beat", "id": "town"}', mode="tutorial")["form"], "macro")
        self.assertTrue(DL.parse('> Do: Sandbox setup tutorial {"op": "lesson", "id": "talk"}', mode="campaign")["refused"])
        self.assertTrue(DL.parse('> Do: Sandbox setup tutorial {"op": "end"}', mode="tutorial")["refused"])
        self.assertTrue(DL.parse('> Do: Sandbox setup tutorial {"op": "reset"}', mode="tutorial")["refused"])
        self.assertTrue(DL.parse('> Do: Sandbox setup build {}', mode="tutorial")["refused"])


if __name__ == "__main__":
    unittest.main()
