"""The card route for what code rolled (rolled.py): python -m unittest test_rolled -v"""
import os
import shutil
import tempfile
import unittest

import notes as NT
import npc_cards as N
import rolled as R

CARD = """---
name: Grukk
aliases: [the Broken Tooth]
status: alive            # alive | dead | gone
met: false
---
## Wants
- The pass.

## Players know
A big Orc.
"""


class Line(unittest.TestCase):
    def test_line_and_parse_round_trip(self):
        l = R.line("grukk", "nemesis", [("Nemesis traits (Tribes)", "Cunning Sly; Brutality Raider; Ambition Waaagh!")])
        self.assertEqual(l, "Card npcs\\grukk.md rolled: nemesis; lines: Nemesis traits (Tribes): Cunning Sly; Brutality Raider; Ambition Waaagh!")
        self.assertEqual(R.parse("Made.\n" + l + "\nmore"),
                         [("grukk", "nemesis", [("Nemesis traits (Tribes)", "Cunning Sly; Brutality Raider; Ambition Waaagh!")], [], False)])

    def test_many_lines_drops_and_sandbox(self):
        l = R.line("otto", "character", [("Trait", "Gloomy"), ("Looks", "No teeth (Up in Arms p. 116, roll 68)")], ["Hair", "Eyes"], sandbox=True)
        self.assertEqual(R.parse(l), [("otto", "character", [("Trait", "Gloomy"), ("Looks", "No teeth (Up in Arms p. 116, roll 68)")],
                                       ["Hair", "Eyes"], True)])

    def test_bare_value_and_two_cards(self):
        got = R.parse("Card npcs\\a.md rolled: none\nCard npcs\\b.md rolled: owed")
        self.assertEqual([(g[0], g[1]) for g in got], [("a", "none"), ("b", "owed")])

    def test_unknown_value_and_meets_line_are_not_ours(self):
        self.assertEqual(R.parse("Card npcs\\a.md rolled: twice"), [])
        self.assertEqual(R.parse("Card npcs\\otto.md must say: met: true (not yet: met)."), [])
        self.assertEqual(R.parse("Card npcs\\a.md rolled: character; lines: no label here"), [])


class Write(unittest.TestCase):
    def test_new_section_goes_before_players_know(self):
        out = R.write(CARD, "nemesis", [("Nemesis traits (Tribes)", "Cunning Sly")])
        self.assertIn("rolled: nemesis\n---", out)
        self.assertIn("- The pass.\n\n## Rolled\n- Nemesis traits (Tribes): Cunning Sly\n\n## Players know\nA big Orc.\n", out)
        self.assertEqual(R.read(out), ("nemesis", [("Nemesis traits (Tribes)", "Cunning Sly")]))

    def test_same_label_replaced_others_kept(self):
        one = R.write(CARD, "character", [("Trait", "Gloomy"), ("Hair", "Red")])
        two = R.write(one, "nemesis", [("Nemesis traits (Tribes)", "Cunning Sly")])
        three = R.write(two, "nemesis", [("Nemesis traits (Tribes)", "Cunning Sly, Fortifier")])
        self.assertEqual(R.read(three), ("nemesis", [("Trait", "Gloomy"), ("Hair", "Red"), ("Nemesis traits (Tribes)", "Cunning Sly, Fortifier")]))
        self.assertEqual(three.count("## Rolled"), 1)
        self.assertTrue(three.endswith("## Players know\nA big Orc.\n"))

    def test_drop_takes_one_line(self):
        one = R.write(CARD, "character", [("Trait", "Gloomy"), ("Hair", "Red")])
        self.assertEqual(R.read(R.write(one, "character", [], ["hair"]))[1], [("Trait", "Gloomy")])

    def test_value_alone_sets_only_the_marker(self):
        out = R.write(CARD, "owed")
        self.assertNotIn("## Rolled", out)
        self.assertEqual(R.read(out)[0], "owed")
        self.assertEqual(R.read(R.write(out, "none"))[0], "none")

    def test_no_players_know_goes_at_the_end(self):
        out = R.write(CARD.split("## Players know")[0], "nemesis", [("X", "y")])
        self.assertTrue(out.endswith("- The pass.\n\n## Rolled\n- X: y\n"))

    def test_refusals(self):
        self.assertIsNone(R.write("no frontmatter", "nemesis", [("X", "y")]))
        self.assertIsNone(R.write(CARD, "twice"))
        self.assertIsNone(R.write(CARD, "nemesis", [("X", "a | b")]))
        self.assertIsNone(R.write(CARD, "nemesis", [("X:y", "a")]))
        self.assertIsNone(R.write(CARD, "nemesis", [("X", "a\nb")]))

    def test_players_never_see_it(self):
        out = R.write(CARD, "nemesis", [("Nemesis traits (Tribes)", "Cunning Sly")])
        out = out.replace("met: false", "met: true")
        self.assertNotIn("Sly", repr(N.public(N.parse(out, "grukk.md"))))
        self.assertIn("big Orc", repr(N.public(N.parse(out, "grukk.md"))))

    def test_every_other_line_stays_byte_for_byte(self):
        odd = CARD.replace("- The pass.\n", "- The pass.  \n\n\n") + "\n\n"
        one = R.write(odd, "character", [("Trait", "Gloomy")])
        two = R.write(one, "character", [("trait", "Merry"), ("Hair", "Red")], ["Nothing there"])
        for out, block in ((one, "## Rolled\n- Trait: Gloomy\n\n"), (two, "## Rolled\n- trait: Merry\n- Hair: Red\n\n")):
            self.assertIn(block, out)
            self.assertEqual(out.replace(block, "").replace("rolled: character\n", ""), odd)


class Apply(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.paths = NT.Paths(self.d, os.path.join(self.d, "log.md"), self.d)
        with open(os.path.join(self.d, "grukk.md"), "w", encoding="utf-8") as f:
            f.write(CARD)

    def tearDown(self):
        shutil.rmtree(self.d)

    def test_writes_the_card_and_says_so(self):
        said = R.apply(R.line("grukk", "nemesis", [("Nemesis traits (Tribes)", "Cunning Sly")]), self.paths)
        self.assertEqual(said, "code set npcs\\grukk.md: rolled: nemesis and its Rolled line (Nemesis traits (Tribes))")
        self.assertEqual(R.read(NT._read(os.path.join(self.d, "grukk.md")))[0], "nemesis")

    def test_other_space_and_no_line_write_nothing(self):
        self.assertIsNone(R.apply(R.line("grukk", "nemesis", sandbox=True), self.paths))
        self.assertIsNone(R.apply("Nothing here.", self.paths))
        self.assertIsNone(R.apply(None, self.paths))
        self.assertEqual(NT._read(os.path.join(self.d, "grukk.md")), CARD)

    def test_whoever_writes_first_wins(self):
        path = os.path.join(self.d, "grukk.md")
        self.assertIn("rolled: owed", R.apply(R.line("grukk", "owed"), self.paths))
        self.assertIn("rolled: character", R.apply(R.line("grukk", "character", [("Trait", "Gloomy")]), self.paths))
        self.assertIn("rolled: character", R.apply(R.line("grukk", "character", [("Trait", "Merry")]), self.paths))
        before = NT._read(path)
        said = R.apply(R.line("grukk", "nemesis", [("Nemesis traits (Tribes)", "Cunning Sly")]), self.paths)
        self.assertEqual(said, "code did NOT write npcs\\grukk.md: it already says rolled: character, and whoever wrote first wins")
        self.assertIn("did NOT", R.apply(R.line("grukk", "none"), self.paths))
        self.assertEqual(NT._read(path), before)
        self.assertEqual(R.read(before), ("character", [("Trait", "Merry")]))

    def test_missing_card_is_said_not_raised(self):
        self.assertIn("no such card", R.apply(R.line("nobody", "nemesis"), self.paths))


if __name__ == "__main__":
    unittest.main()
