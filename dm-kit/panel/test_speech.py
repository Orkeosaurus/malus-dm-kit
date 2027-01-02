"""Unit tests for speech.py (how each people and trade talks, #206 Build 1; brief project-files/briefs/npc-speech.md,
"How to check it worked", cloud). Run in the panel folder: python -m unittest test_speech -v
"""
import os
import re
import shutil
import tempfile
import unittest

import speech as SP

HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.dirname(HERE)
REPO = os.path.dirname(KIT)
FOLDER = os.path.join(KIT, "speech")
SAMPLES = os.path.join(REPO, "project-files", "research", "npc-speech-samples.md")
BOOK = SP.load(FOLDER)

# Words no entry may hold (decision 4): real-world slurs, and Old World words that come from one.
REFUSED = ("panzee", "pansy", "pansies", "midget", "gypsy", "gypsies", "gyppo", "retard", "cripple", "spastic",
           "half-breed", "halfbreed", "mongrel", "darkie", "slant")

CORE_CAREERS = {   # each of the Core's 64 careers -> the entry it lands on
    "Apothecary": "Scholar", "Engineer": "Scholar", "Lawyer": "Official", "Nun": "Priest", "Physician": "Scholar",
    "Priest": "Priest", "Scholar": "Scholar", "Wizard": "Wizard", "Agitator": "Entertainer", "Artisan": "Artisan",
    "Beggar": "Beggar", "Investigator": "Official", "Merchant": "Merchant", "Rat Catcher": "Beggar",
    "Townsman": "Merchant", "Watchman": "Soldier", "Advisor": "Official", "Artist": "Artisan",
    "Duellist": "Bounty hunter", "Envoy": "Noble", "Noble": "Noble", "Servant": "Innkeeper", "Spy": "Thief",
    "Warden": "Official", "Bailiff": "Official", "Hedge Witch": "Wizard", "Herbalist": "Scholar", "Hunter": "Peasant",
    "Miner": "Peasant", "Mystic": "Wizard", "Scout": "Peasant", "Villager": "Peasant",
    "Bounty Hunter": "Bounty hunter", "Coachman": "Innkeeper", "Entertainer": "Entertainer",
    "Flagellant": "Warrior priest", "Messenger": "Innkeeper", "Pedlar": "Merchant", "Road Warden": "Soldier",
    "Witch Hunter": "Witch hunter", "Boatman": "Sailor", "Huffer": "Sailor", "Riverwarden": "Soldier",
    "Riverwoman": "Sailor", "Seaman": "Sailor", "Smuggler": "Thief", "Stevedore": "Sailor", "Wrecker": "Thief",
    "Bawd": "Thief", "Charlatan": "Entertainer", "Fence": "Thief", "Grave Robber": "Thief", "Outlaw": "Thief",
    "Racketeer": "Thief", "Thief": "Thief", "Witch": "Wizard", "Cavalryman": "Soldier", "Guard": "Soldier",
    "Knight": "Noble", "Pit Fighter": "Bounty hunter", "Protagonist": "Bounty hunter", "Slayer": "Slayer",
    "Soldier": "Soldier", "Warrior Priest": "Warrior priest",
}
MORE_CAREERS = {   # the other books' careers (Up in Arms, Winds of Magic, Dwarfs, Sea of Claws, the Archives)
    "Archer": "Soldier", "Greatsword": "Soldier", "Halberdier": "Soldier", "Handgunner": "Soldier",
    "Artillerist": "Soldier", "Camp Follower": "Innkeeper", "Magister": "Wizard", "Brewer": "Innkeeper",
    "Runesmith": "Dwarf", "Doom Priest": "Priest", "Beachcomber": "Sailor", "Chantyman": "Sailor",
    "Sailor": "Sailor", "Sailor-Priest of Manann": "Priest", "Priest of Handrich": "Priest",
    "Priestess of Rhya": "Priest", "Maneater": "Ogre", "Ogre Butcher": "Ogre", "Rhinox Herder": "Ogre",
}
BESTIARY = {       # the rules digest's bestiary lines -> the entry, or None for what does not talk or is nobody's
    "Human": None, "Dwarf": "Dwarf", "Halfling": "Halfling", "Elf": "High Elf", "Ogre": "Ogre", "Orc": "Orc",
    "Goblin": "Goblin", "Snotling": "Snotling", "Cave Squig": None, "Troll": "Troll", "Giant": "Giant", "Wolf": None,
    "Boar": None, "Bear": None, "Giant Spider": None, "Giant Rat": None, "Horse": None, "Basilisk": None,
    "Griffon": None, "Manticore": None, "Wyvern": None, "Dragon": "Dragon", "Hydra": None, "Fimir": None,
    "Skeleton": None, "Zombie": None, "Crypt Ghoul": "Ghoul", "Cairn Wraith": "Ghost", "Vampire": "Courtly vampire",
    "Gor": "Beastman", "Ungor": "Beastman", "Minotaur": "Minotaur", "Mutant / Cultist": "Cultist",
    "Chaos Warrior": "Chaos champion", "Bloodletter": "Daemon of Khorne", "Clanrat": "Skaven",
    "Stormvermin": "Skaven", "Rat Ogre": None,
}


def who(*texts):
    got = SP.find(texts, BOOK)
    return None if got is None else {k: v["name"] for k, v in got.items() if v}


def main(*texts):
    got = who(*texts) or {}
    return got.get("people") or got.get("trade") or got.get("land")


class Entries(unittest.TestCase):
    def test_every_entry_has_all_its_lines_and_fits_its_size(self):
        self.assertTrue(BOOK["entries"])
        for e in BOOK["entries"].values():
            self.assertEqual([k for k in SP.LINES if k not in e["lines"]], [], e["name"])
            self.assertTrue(e["is"], e["name"])
            self.assertLessEqual(e["bytes"], SP.ENTRY_BYTES, e["name"])
            self.assertEqual(e["lines"]["Lines"].count(" / "), 1, f"{e['name']}: two samples")

    def test_the_rules_fit_and_say_what_the_brief_asks(self):
        self.assertLessEqual(os.path.getsize(os.path.join(FOLDER, SP.RULES)), SP.RULES_BYTES)
        r = BOOK["rules"].lower()
        for word in ("card", "slur", "round", "mould", "disguise", "player's character", "stupid", "joke"):
            self.assertIn(word, r)

    def test_the_groups_are_the_sample_pages(self):
        groups = {e["group"] for e in BOOK["entries"].values()}
        self.assertEqual(groups, {"greenskins", "dwarfs", "elves", "small-and-big", "skaven-and-wild", "dead", "chaos",
                                  "lands", "trades"})

    def test_every_approved_sample_line_is_in_an_entry(self):
        with open(SAMPLES, encoding="utf-8") as f:
            rows = re.findall(r"(?m)^(\d+)\. \*\*(.+?):\*\* (.+)$", f.read())
        self.assertEqual(len(rows), 82)
        held = "\n".join(e["lines"]["Lines"] for e in BOOK["entries"].values())
        for n, name, line in rows:
            self.assertIn(line.strip(), held, f"sample {n} ({name})")

    def test_every_people_of_the_research_page_has_an_entry_or_is_silent(self):
        for name in ("Orc boss", "Orc", "Black Orc", "Savage Orc", "Goblin", "Hobgoblin", "Gnoblar", "Snotling", "Dwarf",
                     "Slayer", "Norse Dwarf", "Chaos Dwarf", "High Elf", "Sea Elf", "Wood Elf", "Dark Elf", "Halfling",
                     "Gnome", "Ogre", "Giant", "Troll", "Dragon", "Skaven", "Beastman", "Gor", "Ungor", "Bray-shaman",
                     "Minotaur", "Slann", "Skink", "Saurus", "Dryad", "forest spirit", "Siren", "Wizard's familiar",
                     "Vampire", "von Carstein", "Lahmian", "Blood Dragon", "Strigoi", "Necromancer", "Liche",
                     "liche priest", "Tomb King", "Ghoul", "Ghost", "wraith", "banshee", "Cultist", "mutant",
                     "Chaos warrior", "Chaos champion", "Bloodletter", "Plaguebearer", "Daemonette", "Pink Horror",
                     "Daemon", "Bretonnian knight", "Bretonnian commoner", "Kislevite", "Norse", "Kurgan", "Tilean",
                     "Estalian", "Sartosan", "pirate", "Marienburger", "Arabyan", "Strigany", "Cathayan",
                     "Reiklander", "Middenlander", "Averlander", "Ostlander"):
            self.assertIsNotNone(main(name), name)
        for name in ("Fimir", "Zombie", "Skeleton", "Wight", "Kroxigor", "Triton", "Squig", "Harpy", "Chaos Spawn",
                     "Treeman", "Centigor", "Naiad", "Werewolf", "Skin Wolf"):
            self.assertIsNone(who(name), name)

    def test_no_refused_word_is_in_any_file(self):
        for n in os.listdir(FOLDER):
            with open(os.path.join(FOLDER, n), encoding="utf-8") as f:
                text = f.read().lower()
            for w in REFUSED:
                self.assertIsNone(re.search(rf"(?<!\w){re.escape(w)}(?!\w)", text), f"{n}: {w}")

    def test_no_phrase_means_two_entries(self):
        seen = {}
        for e in BOOK["entries"].values():
            for p in e["is"]:
                self.assertIn(seen.setdefault(p, e["name"]), (e["name"],), f"\"{p}\"")
        for p in BOOK["silent"]:
            self.assertNotIn(p, seen)


class Finding(unittest.TestCase):
    def test_the_longest_phrase_wins(self):
        self.assertEqual(who("Troll Slayer"), {"people": "Slayer"})
        self.assertEqual(who("Rat Catcher"), {"trade": "Beggar"})
        self.assertEqual(who("Chaos Dwarf"), {"people": "Chaos Dwarf"})
        self.assertEqual(who("Orc Boss"), {"people": "Orc boss"})
        self.assertEqual(who("Orc"), {"people": "Orc"})
        self.assertEqual(who("Hobgoblin"), {"people": "Hobgoblin"})
        self.assertEqual(who("Liche Priest"), {"people": "Liche"})
        self.assertEqual(who("Witch Hunter"), {"trade": "Witch hunter"})
        self.assertEqual(who("Bretonnian Knight"), {"land": "Bretonnian knight"})
        self.assertEqual(who("Lord of Change"), {"people": "Daemon of Tzeentch"})
        self.assertEqual(who("Dwarf Slayer"), {"people": "Slayer"})

    def test_what_does_not_talk_is_nobody(self):
        self.assertIsNone(who("Giant Spider"))
        self.assertIsNone(who("Rat Ogre"))
        self.assertIsNone(who("Giant Rat", "", "Giant Rat"))
        self.assertEqual(who("Horse trader"), {"trade": "Merchant"})      # a person, not a horse

    def test_names_then_career_then_species(self):
        self.assertEqual(who("Gundar", "Slayer", "Dwarf"), {"people": "Slayer"})
        self.assertEqual(who("Old Borin | Dwarf", "Slayer", "Dwarf"), {"people": "Slayer"})
        self.assertEqual(who("Borin", "Artisan", "Dwarf"), {"people": "Dwarf", "trade": "Artisan"})
        self.assertEqual(who("Hans", "Innkeeper", "Human (Reiklander)"), {"trade": "Innkeeper", "land": "Reiklander"})
        self.assertEqual(who("Orc Boss | Orc", "", "Orc"), {"people": "Orc boss"})
        self.assertEqual(who("Rat Catcher", "Rat Catcher", "Human"), {"trade": "Beggar"})
        self.assertIsNone(who("Hans", "", "Human"))
        self.assertIsNone(who("", "", ""))

    def test_plurals_hyphens_and_case(self):
        self.assertEqual(main("GOBLINS"), "Goblin")
        self.assertEqual(main("Sailor-Priest"), "Priest")
        self.assertEqual(main("witch-hunter"), "Witch hunter")
        self.assertIsNone(who("Orchard keeper's lad"))

    def test_every_career_lands_on_its_trade(self):
        for table in (CORE_CAREERS, MORE_CAREERS):
            for career, entry in table.items():
                self.assertEqual(main("", career, ""), entry, career)
        self.assertEqual(len(CORE_CAREERS), 64)

    def test_every_bestiary_creature_lands_on_its_entry_or_on_none(self):
        for name, entry in BESTIARY.items():
            self.assertEqual(main(name, "", name), entry, name)


class Recalling(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.folder = os.path.join(self.tmp, "speech")
        shutil.copytree(FOLDER, self.folder)
        self.rec = SP.Recall(self.folder)

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def token(self, name, actor="", species="", career=""):
        return SP.from_token({"name": name, "actor": actor, "species": species, "career": career})

    def test_a_first_entry_brings_the_rules_once(self):
        got = self.rec.block([self.token("Grubnash", "Orc Boss", "Orc")], first=True)
        self.assertTrue(got["block"].startswith(SP.HEADER))
        self.assertIn("Never for a player's character.", got["block"])
        self.assertIn("Grubnash: Orc boss.", got["block"])
        self.assertIn("## Orc boss\nHow:", got["block"])
        self.assertNotIn("is:", got["block"])
        self.assertEqual(got["handed"], ["orc-boss"])
        again = self.rec.block([self.token("Snik", "Goblin", "Goblin")])
        self.assertNotIn("Never for a player's character.", again["block"])
        self.assertEqual(again["handed"], ["goblin"])

    def test_once_a_conversation_and_again_after_thirty_prompts_or_a_change(self):
        orc = [self.token("Orc", "Orc", "Orc")]
        self.assertTrue(self.rec.block(orc, first=True)["block"])
        for _ in range(SP.REHAND_TURNS - 1):
            self.assertEqual(self.rec.block(orc)["block"], "")
        self.assertEqual(self.rec.block(orc)["handed"], ["orc"])         # still there after 30 prompts
        path = os.path.join(self.folder, "greenskins.md")
        with open(path, encoding="utf-8") as f:
            text = f.read()
        with open(path, "w", encoding="utf-8") as f:
            f.write(text.replace("Never: long words, a plan, waiting quietly.", "Never: long words, a plan."))
        os.utime(path, (1, 1))
        self.assertEqual(self.rec.block(orc)["handed"], ["orc"])         # its text changed
        self.assertEqual(self.rec.block(orc, first=True)["handed"], ["orc"])   # a new conversation

    def test_three_entries_a_prompt_at_most(self):
        rows = [self.token(n, n) for n in ("Orc", "Goblin", "Dwarf", "High Elf", "Halfling")]
        got = self.rec.block(rows, first=True)
        self.assertEqual(got["handed"], ["orc", "goblin", "dwarf"])
        self.assertEqual(got["block"].count("\n## "), 3)
        self.assertEqual(self.rec.block(rows)["handed"], ["high-elf", "halfling"])

    def test_a_human_gets_the_land_and_the_trade_and_another_people_a_touch(self):
        got = self.rec.block([self.token("Hans", "Innkeeper", "Human (Reiklander)", "Innkeeper")], first=True)
        self.assertEqual(got["handed"], ["reiklander", "innkeeper"])
        got = self.rec.block([self.token("Borin", "Dwarf", "Dwarf", "Artisan")])
        self.assertEqual(got["handed"], ["dwarf"])
        self.assertIn("A touch of the trade (Artisan): returns to the joint", got["block"])

    def test_a_second_speaker_of_a_handed_people_gets_one_line(self):
        self.rec.block([self.token("Borin", "Dwarf")], first=True)
        got = self.rec.block([self.token("Borin", "Dwarf"), self.token("Thrund", "Dwarf")])
        self.assertEqual(got["handed"], [])
        self.assertEqual(got["block"], SP.HEADER + "\nThrund: Dwarf. As handed before.")
        self.assertEqual(self.rec.block([self.token("Borin", "Dwarf"), self.token("Thrund", "Dwarf")])["block"], "")

    def test_one_who_hides_is_marked(self):
        got = self.rec.block([SP.from_card({"name": "Frau Kessel", "role": "innkeeper, a cultist", "actor": "",
                                            "seen_as": "Innkeeper"})], first=True)
        self.assertEqual(got["handed"], ["cultist"])
        self.assertIn("Hides what they are", got["block"])
        self.assertIn("A touch of the trade (Innkeeper)", got["block"])

    def test_nobody_found_and_the_switch_off_hand_nothing(self):
        self.assertEqual(self.rec.block([self.token("Hans", "Hans", "Human")], first=True), {"block": "", "handed": []})
        self.assertEqual(self.rec.block([self.token("Giant Spider", "Giant Spider")]), {"block": "", "handed": []})
        orc = [self.token("Orc", "Orc")]
        self.assertEqual(self.rec.block(orc, on=False), {"block": "", "handed": []})
        self.assertEqual(self.rec.block(orc)["handed"], ["orc"])         # nothing was used up while it was off

    def test_a_name_the_dm_voiced_comes_on_the_next_prompt(self):
        self.rec.heard('The smith looks up.\n\n{Dwarf smith} "Aye?"\n\n{Otto/m} "Evening."')
        got = self.rec.block([], first=False)
        self.assertEqual(got["handed"], ["dwarf"])
        self.assertIn("Dwarf smith: Dwarf.", got["block"])
        self.assertEqual(self.rec.block([])["block"], "")

    def test_tags(self):
        self.assertEqual(SP.tags('{Orc boss} "Oi." and {Orc boss} "Oi!" then {Ulla/f} "No."'), ["Orc boss", "Ulla"])

    def test_no_folder_hands_nothing(self):
        self.assertEqual(SP.Recall(os.path.join(self.tmp, "none")).block([self.token("Orc", "Orc")], first=True),
                         {"block": "", "handed": []})


class Judge(unittest.TestCase):
    """tests/run_speech_judge.py: the PC test's blind reading, with the model stood in for."""

    def setUp(self):
        import importlib.util
        spec = importlib.util.spec_from_file_location("run_speech_judge", os.path.join(HERE, "tests", "run_speech_judge.py"))
        self.J = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.J)
        self.rows = [{"who": "Orc boss", "line": "Oi. Mine."}, {"who": "Dwarf", "line": "Aye."},
                     {"who": "Halfling", "line": "Sit, my dears."}]
        self.peoples = [r["who"] for r in self.rows]

    def by_line(self, wrong=None):
        key = {r["line"]: r["who"] for r in self.rows}

        def ask(system, prompt):
            lines = [ln.split(". ", 1)[1] for ln in prompt.split("Lines:\n")[1].split("\n\n")[0].splitlines()]
            return "Here: " + __import__("json").dumps([wrong if wrong and key[ln] == "Dwarf" else key[ln] for ln in lines])
        return ask

    def test_all_right_whatever_the_order(self):
        got = self.J.judge(self.peoples, self.rows, self.by_line())
        self.assertEqual((got["right"], got["of"], got["missed"]), (3, 3, []))

    def test_a_miss_is_named(self):
        got = self.J.judge(self.peoples, self.rows, self.by_line(wrong="Halfling"))
        self.assertEqual(got["right"], 2)
        self.assertEqual(got["missed"], [{"who": "Dwarf", "said": "Halfling", "line": "Aye."}])

    def test_no_list_is_an_error_not_a_score(self):
        got = self.J.judge(self.peoples, self.rows, lambda s, p: "I cannot tell.")
        self.assertEqual(got["right"], 0)
        self.assertIn("no list of 3 names", got["error"])


if __name__ == "__main__":
    unittest.main()
