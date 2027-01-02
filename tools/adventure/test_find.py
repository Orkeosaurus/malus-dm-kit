"""Tests for find.py on made-up two-column book text (adventure loader Build 1).
Run: python3 -m unittest discover -s tools/adventure -p "test_*.py"
Every name, number and line below is made up.
"""
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("find", os.path.join(HERE, "find.py"))
fa = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fa)

HEAD = "M WS BS S           T    I   Agi Dex Int WP Fel W"


def row(left, right="", at=78):
    """One layout line: left column text, then right column text starting at column `at`."""
    return f"{left:<{at}}{right}".rstrip()


def page_one():
    # a block in the RIGHT column beside left-column prose (lines carry text from both columns)
    return [
        "                         The Made-up Road",
        "",
        row("The rain falls on the made-up road and the coach", "Made-up Wolfmen"),
        row("rattles on through the mud. Make a Challenging (+0)", ""),
        row("Perception Test to spot the lantern in the trees.", "  " + HEAD),
        row("A Hard (-20) Lore (Made-up Law) Test tells the", "  4    41 30 35 45 30 35 25 25 30 25 15"),
        row("Characters who owns the coach.", ""),
        row("", "  Traits: Bite +7, Night Vision, Armour (Fur) 1,"),
        row("Hand out the made-up letter (Handout 1) when the", "  Weapon (Claws) +6"),
        row("Characters open the box. Each Character earns 50 XP.", "  Optional: Fury, Frenzy"),
    ]


def page_two():
    # a LEFT block whose name runs over two lines, beside a right-column block's lists (as the books print them);
    # then a block with no name line; then two blocks in a row in the right column
    return [
        row("    MADE-UP HEIDI KRAUS – A", "Skills: Gossip 44, Haggle 51, Lore"),
        row("    TOLL KEEPER (BRASS 2)", "(Made-up Town) 40"),
        row("", "Talents: Dealmaker, Etiquette (Guilders) 2"),
        row("    " + HEAD, ""),
        row("    4    31 32 30 33 34 35 36 37 38 39 40 12", "The Bridge"),
        row("", "The bridge is made up of planks and the river is"),
        row("   Skills: Charm 45, Melee (Basic) 41, Lore (Made-up Town) 52, Percep-", "fast. An Opposed Athletics/Cool Test decides who"),
        row("   tion 40", "keeps their footing."),
        row("   Talents: Dealmaker 2, Read/Write", ""),
        row("   Traits: Weapon (Club) +7", ""),
        row("   Trappings: Toll box; a made-up key", ""),
        "",
        "",
        row("The guards below have no name in the text.", ""),
        "",
        row("    " + HEAD, "Made-up Ratling"),
        row("    4    35 30 30 30 30 30 30 30 30 30 11", "  " + HEAD),
        row("", "  4    25 –  20 25 40 30 30 30 20 20 8"),
        row("   Traits: Weapon +7", "  Traits: Bite +5, Size (Small)"),
        row("", ""),
        row("", "Made-up Ratling Chief"),
        row("", "  " + HEAD),
        row("", "  4    35 30 30 30 40 30 30 30 30 30 30 13"),
        row("", "  Traits: Bite +6, Daemonic 8+"),
    ]


def book():
    return "\n".join(page_one()) + "\n\f" + "\n".join(page_two()) + "\n\f"


class FindAdventure(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.path = os.path.join(self.dir.name, "made_up_adventure.txt")
        with open(self.path, "w", encoding="utf-8") as f:
            f.write(book())
        self.res = fa.find(self.path)

    def tearDown(self):
        self.dir.cleanup()

    def block(self, name):
        hits = [b for b in self.res["blocks"] if b["name"] == name]
        self.assertEqual(len(hits), 1, [b["name"] for b in self.res["blocks"]])
        return hits[0]

    def test_pages_lines_and_hash(self):
        self.assertEqual(self.res["pages"], 2)
        self.assertEqual(self.res["lines"], len(page_one()) + len(page_two()) + 1, "the closing form feed is a line, as grep -n counts")
        self.assertEqual(len(self.res["sha256"]), 64)

    def test_every_block_found(self):
        self.assertEqual(len(self.res["blocks"]), 5)
        self.assertEqual(self.res["counts"]["blocks"], 5)

    def test_right_column_block_beside_prose(self):
        b = self.block("Made-up Wolfmen")
        self.assertEqual(b["line"], 5)
        self.assertEqual(b["page"], 1)
        self.assertEqual(b["numbers"], dict(zip(fa.KEYS, [4, 41, 30, 35, 45, 30, 35, 25, 25, 30, 25, 15])))
        traits = [(x["name"], x.get("spec"), x.get("value")) for x in b["lists"]["traits"]]
        self.assertEqual(traits, [("Bite", None, "+7"), ("Night Vision", None, None), ("Armour", "Fur", "1"), ("Weapon", "Claws", "+6")])
        self.assertEqual([x["name"] for x in b["lists"]["optional"]], ["Fury", "Frenzy"])
        self.assertEqual(b["problems"], [])

    def test_left_block_with_two_line_name_beside_another_blocks_lists(self):
        b = self.block("MADE-UP HEIDI KRAUS – A TOLL KEEPER (BRASS 2)")
        self.assertEqual(b["page"], 2)
        self.assertEqual(b["name_lines"], [len(page_one()) + 1, len(page_one()) + 2])
        skills = [(x["name"], x.get("spec"), x.get("value")) for x in b["lists"]["skills"]]
        self.assertEqual(skills, [("Charm", None, "45"), ("Melee", "Basic", "41"), ("Lore", "Made-up Town", "52"), ("Perception", None, "40")])
        self.assertEqual([(x["name"], x.get("value")) for x in b["lists"]["talents"]], [("Dealmaker", "2"), ("Read/Write", None)])
        self.assertEqual([x["printed"] for x in b["lists"]["trappings"]], ["Toll box", "a made-up key"])
        self.assertNotIn("Gossip", json.dumps(b), "the right column's skills belong to another block")

    def test_block_with_no_name_line(self):
        nameless = [b for b in self.res["blocks"] if b["name"] is None]
        self.assertEqual(len(nameless), 1)
        self.assertIn("no name line above the header", nameless[0]["problems"])
        self.assertEqual(nameless[0]["numbers"]["w"], 11)
        self.assertEqual([x["printed"] for x in nameless[0]["lists"]["traits"]], ["Weapon +7"])

    def test_two_blocks_in_a_row(self):
        a, b = self.block("Made-up Ratling"), self.block("Made-up Ratling Chief")
        self.assertEqual(a["numbers"]["bs"], None, "a dash is no number")
        self.assertEqual(a["numbers"]["w"], 8)
        self.assertEqual([x["name"] for x in a["lists"]["traits"]], ["Bite", "Size"])
        self.assertEqual([x["printed"] for x in b["lists"]["traits"]], ["Bite +6", "Daemonic 8+"])
        self.assertEqual(b["lists"]["traits"][1].get("value"), "8+")
        self.assertLess(a["end_line"], b["line"])

    def test_tests_across_lines_and_columns(self):
        got = [(t["difficulty"], t["modifier"], t["skill"]) for t in self.res["tests"]]
        self.assertIn(("Challenging", "+0", "Perception"), got)
        self.assertIn(("Hard", "-20", "Lore (Made-up Law)"), got)
        self.assertIn(("Opposed", None, "Athletics/Cool"), got)
        self.assertEqual(self.res["tests"][0]["line"], 4)

    def test_mentions_rewards_and_headings(self):
        kinds = [m["kind"] for m in self.res["mentions"]]
        self.assertIn("handout", kinds)
        self.assertTrue(any("50 XP" in r["text"] for r in self.res["rewards"]))
        heads = [h["text"] for h in self.res["headings"]]
        self.assertIn("The Made-up Road", heads)
        self.assertIn("The Bridge", heads)
        self.assertNotIn("Made-up Wolfmen", heads, "a stat block's name is not a heading")

    def test_hash_is_of_the_files_own_bytes(self):
        import hashlib
        with open(self.path, "rb") as f:
            self.assertEqual(self.res["sha256"], hashlib.sha256(f.read()).hexdigest())
        crlf = os.path.join(self.dir.name, "made_up_crlf.txt")
        with open(crlf, "wb") as f:
            f.write(book().replace("\n", "\r\n").encode("utf-8"))
        res = fa.find(crlf)
        self.assertNotEqual(res["sha256"], self.res["sha256"], "another file's bytes, another hash")
        self.assertEqual((res["lines"], len(res["blocks"])), (self.res["lines"], len(self.res["blocks"])), "the same lines, as grep -n counts them")

    def test_block_whose_lists_run_on_elsewhere_is_a_problem(self):
        text = "\n".join([
            row("    MADE-UP BOATMAN", "Its lists are at the top of the next column."),
            row("    " + HEAD, ""),
            row("    4    33 30 31 32 30 34 29 28 27 26 12", ""),
            "", "", "", "", "",
            row("The made-up river runs on.", ""),
        ]) + "\n\f"
        f = os.path.join(self.dir.name, "made_up_runon.txt")
        with open(f, "w", encoding="utf-8") as fh:
            fh.write(text)
        b = fa.find(f)["blocks"][0]
        self.assertEqual(b["lists"], {})
        self.assertTrue(any("run on" in p for p in b["problems"]), b["problems"])

    def test_footnote_mark_and_bracketed_move_in_the_number_row(self):
        # a row whose Wounds is a footnote mark ("*": each of several people has their own, in a note below) and a
        # row whose Move carries a second speed in brackets ("1(50)") are still rows of twelve
        page = ["Made-up Three Brothers", "  " + HEAD, "  4    35 30 35 35 30 35 30 30 35 25 *", "  Traits: Weapon +7", "",
                "Made-up Floater", "  " + HEAD, "  1(50) 40 — 51 56 55 44 25 44 58 — 20", "  Traits: Flight 50"]
        path = os.path.join(self.dir.name, "marks.txt")
        with open(path, "w", encoding="utf-8") as f:
            f.write("\n".join(page) + "\n\f")
        res = fa.find(path)
        a, b = res["blocks"]
        self.assertEqual(a["problems"], [])
        self.assertEqual(a["numbers"]["fel"], 25)
        self.assertIsNone(a["numbers"]["w"])
        self.assertEqual(a["marked"], ["w"], "the footnote mark says which number is given elsewhere")
        self.assertEqual(b["problems"], [])
        self.assertEqual(b["numbers"]["m"], 1)
        self.assertEqual(b["numbers"]["w"], 20)
        self.assertNotIn("marked", b)

    def blocks_of(self, page):
        path = os.path.join(self.dir.name, "made_up_page.txt")
        with open(path, "w", encoding="utf-8") as f:
            f.write("\n".join(page) + "\n\f")
        return fa.find(path)["blocks"]

    def test_a_line_only_the_other_column_has_does_not_cut_a_list(self):
        b = self.blocks_of([
            row("    MADE-UP CLERK", "The lane bends here and the"),
            row("    " + HEAD, ""),
            row("    4    33 30 31 32 30 34 29 28 27 26 12", ""),
            row("   Skills: Haggle 51, Lore (Made-up", "made-up cart is"),
            row("", "stuck fast in the"),
            row("   Town) 47, Entertain", ""),
            row("", "mud, as ever it was."),
            row("   (Storytelling) 66, Gossip 41", ""),
            row("   Trappings: Made-up Pen,", ""),
            row("", "MADE-UP CARTER"),
            row("   Ink", "  " + HEAD),
            row("", "  4    35 30 30 30 30 30 30 30 30 30 11"),
            row("   Prose that is no list.", "  Traits: Weapon +7"),
        ])[0]
        self.assertEqual([x["printed"] for x in b["lists"]["skills"]],
                         ["Haggle 51", "Lore (Made-up Town) 47", "Entertain (Storytelling) 66", "Gossip 41"])
        self.assertEqual([x["printed"] for x in b["lists"]["trappings"]], ["Made-up Pen", "Ink"])

    def test_two_such_lines_do_not_cut_it_either(self):
        b = self.blocks_of([row("    MADE-UP CLERK", "The lane bends here"), row("    " + HEAD, ""), row("    4    33 30 31 32 30 34 29 28 27 26 12", ""),
                            row("   Talents: Luck 2,", "and the cart is"), row("", "stuck in the mud"), row("", "as ever it was."), row("   Hardy", "")])[0]
        self.assertEqual([x["printed"] for x in b["lists"]["talents"]], ["Luck 2", "Hardy"])

    def test_a_finished_list_still_ends_at_a_gap(self):
        b = self.blocks_of([
            row("    MADE-UP CLERK", "The lane bends here"),
            row("    " + HEAD, ""),
            row("    4    33 30 31 32 30 34 29 28 27 26 12", ""),
            row("   Traits: Weapon +7", ""),
            row("", "and the cart is stuck."),
            row("   The clerk keeps the toll, and a dog.", ""),
        ])[0]
        self.assertEqual([x["printed"] for x in b["lists"]["traits"]], ["Weapon +7"])

    def test_prose_after_the_last_item_is_kept_apart(self):
        b = self.blocks_of(["Made-up Bear", "  " + HEAD, "  4    35 — 55 45 20 25 15 10 15 — 56",
                            "  Traits: Bite +9, Stride, Weapon+8", "  Because of its great size, the made-up bear hits hard"])[0]
        self.assertEqual([x["printed"] for x in b["lists"]["traits"]], ["Bite +9", "Stride", "Weapon+8"])
        self.assertEqual(b["after"], "Because of its great size, the made-up bear hits hard")
        b = self.blocks_of(["Made-up Teller", "  " + HEAD, "  4    35 31 25 25 20 25 15 10 15 30 10",
                            "  Skills: Cool 40 Lore (Tales of the made-up road) 30, Dodge 44"])[0]
        self.assertNotIn("after", b)               # a comma the book left out is no prose: the item is seen to be wrong, not lost
        b = self.blocks_of(["Made-up Crows", "  " + HEAD, "  2    25 — 6 15 25 40 — 15 20 15 10",
                            "  Traits: Swarm, Weapon (Beaks) +1", "  Special: anyone pecked hears them, and talks"])[0]
        self.assertEqual([x["printed"] for x in b["lists"]["traits"]], ["Swarm", "Weapon (Beaks) +1"])

    def test_a_bracket_holding_several_is_several_items(self):
        b = self.blocks_of(["Made-up Hunter", "  " + HEAD, "  4    44 61 38 47 32 31 42 27 56 47 16",
                            "  Traits: Weapon (Club +7, Silvered Sword) +8, Prejudice (Carters, Clerks), Ranged +5 (6)",
                            "  Skills: Lore (Law 45, Made-up Town 55), Melee (Basic) 65, Language (Magick) 75)",
                            "  Talents: Read/", "  Write, Luck 2"])[0]
        self.assertEqual([(x["name"], x.get("spec"), x.get("value")) for x in b["lists"]["traits"]],
                         [("Weapon", "Club", "+7"), ("Weapon", "Silvered Sword", "+8"), ("Prejudice", "Carters, Clerks", None), ("Ranged", "6", "+5")])
        self.assertEqual([x["printed"] for x in b["lists"]["skills"]], ["Lore (Law) 45", "Lore (Made-up Town) 55", "Melee (Basic) 65", "Language (Magick) 75"])
        self.assertEqual([x["printed"] for x in b["lists"]["talents"]], ["Read/Write", "Luck 2"])

    def test_ammunition_and_a_second_bracket_are_kept(self):
        b = self.blocks_of(["Made-up Coachman", "  " + HEAD, "  4    44 41 38 47 32 31 42 27 56 47 16",
                            "  Traits: Ranged (Whip) +6 (6), Ranged +5 (20)",
                            "  Trappings: Crossbow with 10 Bolts, Sling and 12 Lead Bullets, Cloak with 3 Pockets, 2 GC 17 shillings and 45d"])[0]
        self.assertEqual([(x.get("spec"), x["value"], x.get("range")) for x in b["lists"]["traits"]], [("Whip", "+6", "6"), ("20", "+5", None)])
        self.assertEqual([x["printed"] for x in b["lists"]["trappings"]],
                         ["Crossbow", "10 Bolts", "Sling", "12 Lead Bullets", "Cloak with 3 Pockets", "2 GC 17 shillings and 45d"])

    def test_lines_range(self):
        part = fa.find(self.path, (1, len(page_one())))
        self.assertEqual([b["name"] for b in part["blocks"]], ["Made-up Wolfmen"])
        self.assertEqual(part["range"], [1, len(page_one())])

    def test_counts_on_the_command_line(self):
        out = subprocess.run([sys.executable, os.path.join(HERE, "find.py"), self.path, "--counts"], capture_output=True, text=True, check=True)
        c = json.loads(out.stdout)
        self.assertEqual((c["blocks"], c["pages"]), (5, 2))
        self.assertNotIn("Wolfmen", out.stdout, "counts only: no book text")


MODULE = "\n".join([
    "",
    "######## JOURNAL: Made-up Journal",
    "",
    "==== PAGE: The Made-up Mill",
    "The miller @UUID[Actor.AAAAAAAAAAAAAAA1]{Made-up Miller} waits at @UUID[Scene.SSSSSSSSSSSSSSS1]{The Made-up Mill}.",
    "A Challenging (+0) Perception Test finds the made-up sack. See @UUID[.PPPPPPPPPPPPPPP1]{the yard}.",
    "",
    "==== PAGE: The Made-up Yard",
    "Give the Characters @UUID[JournalEntry.JJJJJJJJJJJJJJJ1]{Handout 1}. @Exp[10,Found the sack]{10 points}.",
    "######## JOURNAL: Another Made-up Journal  [folder: Made-up Folder]",
    "",
    "==== PAGE: The Made-up Road",
    "A rumour of @UUID[Compendium.wfrp4e-made-up-other.actors.CCCCCCCCCCCCCCC1]{Made-up Captain} and @UUID[Compendium.wfrp4e-core.journals.KKKKKKKKKKKKKKK1#falls]{falling}.",
    "The @UUID[Compendium.wfrp4e-made-up.items.IIIIIIIIIIIIIII1]{made-up charm} is the module's own.",
    "",
])


class ModuleText(unittest.TestCase):
    """A Foundry module's journal text (adventure loader Build 2): pages are journal pages, links are listed."""

    @classmethod
    def setUpClass(cls):
        cls.dir = tempfile.TemporaryDirectory()
        cls.path = os.path.join(cls.dir.name, "foundry_wfrp4e-made-up.txt")
        with open(cls.path, "w", encoding="utf-8") as f:
            f.write(MODULE)
        cls.res = fa.find(cls.path)

    @classmethod
    def tearDownClass(cls):
        cls.dir.cleanup()

    def test_pages_are_journal_pages(self):
        r = self.res
        self.assertEqual((r["kind"], r["module"], r["pages"]), ("module", "wfrp4e-made-up", 3))
        self.assertEqual([(x["page"], x["journal"], x["name"]) for x in r["pageNames"]],
                         [(1, "Made-up Journal", "The Made-up Mill"), (2, "Made-up Journal", "The Made-up Yard"), (3, "Another Made-up Journal", "The Made-up Road")])
        self.assertEqual([h["text"] for h in r["headings"]][0], "Made-up Journal > The Made-up Mill")
        self.assertEqual([j["name"] for j in r["journals"]], ["Made-up Journal", "Another Made-up Journal"])
        self.assertEqual(r["tests"][0]["page"], 1)
        self.assertEqual(r["tests"][0]["line"], 6)

    def test_folder_note_and_the_journal_lines_before_its_first_page(self):
        self.assertEqual(self.res["journals"][1]["name"], "Another Made-up Journal")
        with open(self.path, encoding="utf-8") as fh:
            n = fh.read().split("\n").index("######## JOURNAL: Another Made-up Journal  [folder: Made-up Folder]") + 1
        self.assertEqual([x["page"] for x in fa.find(self.path, (n, n + 1))["headings"]], [])
        pages, *_ = fa.module_pages(MODULE.split("\n"))
        self.assertEqual((pages[n], pages[n + 1]), (3, 3), "a journal's lines before its first page are on that page")

    def test_links(self):
        by = {}
        for x in self.res["links"]:
            by.setdefault(x["kind"], []).append(x)
        self.assertEqual([(x["id"], x["label"], x["line"], x["page"]) for x in by["actor"]], [("AAAAAAAAAAAAAAA1", "Made-up Miller", 5, 1)])
        self.assertEqual(by["scene"][0]["id"], "SSSSSSSSSSSSSSS1")
        self.assertEqual(by["journal"][0]["label"], "Handout 1")
        self.assertEqual(by["page"][0]["id"], "PPPPPPPPPPPPPPP1")
        comp = {x["module"]: x for x in by["compendium"]}
        self.assertFalse(comp["wfrp4e-made-up-other"]["own"])
        self.assertTrue(comp["wfrp4e-made-up"]["own"])
        self.assertEqual(comp["wfrp4e-made-up-other"]["pack"], "wfrp4e-made-up-other.actors")
        self.assertEqual(self.res["counts"]["otherModules"], {"wfrp4e-made-up-other": 1, "wfrp4e-core": 1})

    def test_rewards_and_handouts_without_link_markup(self):
        self.assertTrue(any(r["line"] == 9 for r in self.res["rewards"]))
        self.assertTrue(any(m["kind"] == "handout" and m["line"] == 9 for m in self.res["mentions"]))
        self.assertFalse(any("@UUID" in m["text"] for m in self.res["mentions"]), "the link markup is not book text to quote")

    def test_lines_range(self):
        part = fa.find(self.path, (10, 15))
        self.assertEqual([x["kind"] for x in part["links"]], ["compendium", "compendium", "compendium"])
        self.assertEqual([j["name"] for j in part["journals"]], ["Another Made-up Journal"])


if __name__ == "__main__":
    unittest.main()
