"""Nemesis traits, the bridge's side (nemeses.py, issue #98): python -m unittest test_nemeses -v"""
import unittest

import nemeses as NM

LINE = "Grukk, a nemesis (Tribes; the GM's secret): Cunning Sly; Brutality Raider; Ambition Waaagh!. Luck 1 of 2. The party knows none of his traits."
GRUKK = {"id": "n1", "name": "Grukk", "aliases": ["the Broken Tooth", "Broken Tooth boyz"], "card": "grukk", "line": LINE}
MORG = {"id": "n2", "name": "Morg", "aliases": [], "card": "", "line": "Morg, a nemesis: x."}


class Clean(unittest.TestCase):
    def test_keeps_what_it_needs_and_drops_the_rest(self):
        got = NM.clean([GRUKK, {"name": "", "line": "x"}, {"name": "No line"}, "junk", {**MORG, "card": "../x", "aliases": "one"}])
        self.assertEqual(got[0], GRUKK)
        self.assertEqual(got[1], {"id": "n2", "name": "Morg", "aliases": [], "card": "", "line": "Morg, a nemesis: x."})
        self.assertEqual(len(got), 2)
        self.assertEqual(NM.clean(None), [])
        self.assertEqual(NM.clean({"a": 1}), [])


class Named(unittest.TestCase):
    def test_a_name_or_an_alias_as_a_whole_phrase(self):
        both = [GRUKK, MORG]
        self.assertEqual(NM.named("We ask the trapper about Grukk's camp.", both), [GRUKK])
        self.assertEqual(NM.named("who are the broken tooth?", both), [GRUKK])
        self.assertEqual(NM.named("Morg first, then Grukk", both), [MORG, GRUKK])
        self.assertEqual(NM.named("the Morgenstern road; Grukkson", both), [])
        self.assertEqual(NM.named("", both), [])


class Block(unittest.TestCase):
    def test_handed_once_then_again_when_the_line_changes_or_after_a_while(self):
        rec = NM.Recall(rehand_turns=3)
        first = rec.block(["[As Miri] I look for Grukk."], [GRUKK, MORG], first=True)
        self.assertEqual(first, NM.HEADER + "\n- " + LINE + " Card: npcs\\grukk.md")
        self.assertEqual(rec.block(["Grukk again"], [GRUKK]), "")
        changed = {**GRUKK, "line": LINE.replace("Luck 1", "Luck 2")}
        self.assertIn("Luck 2 of 2", rec.block(["Grukk again"], [changed]))
        self.assertEqual(rec.block(["Grukk"], [changed]), "")
        self.assertEqual(rec.block(["nobody"], [changed]), "")
        self.assertIn("Luck 2", rec.block(["Grukk"], [changed]))          # three prompts on
        self.assertIn("Luck 2", rec.block(["Grukk"], [changed], first=True))  # a new conversation

    def test_no_card_gets_the_nudge_and_the_sandbox_its_own_folder(self):
        rec = NM.Recall()
        out = rec.block(["Morg and the Broken Tooth boyz"], [GRUKK, MORG], sandbox=True)
        self.assertIn('- Morg, a nemesis: x. No card yet: write one, then DM Helper nemesis {op: "card", name: "Morg", card: "<its slug>"}.', out)
        self.assertIn("Card: sandbox\\npcs\\grukk.md", out)

    def test_peek_uses_nothing_up(self):
        rec = NM.Recall()
        self.assertIn("Grukk", rec.block(["Grukk"], [GRUKK], peek=True))
        self.assertIn("Grukk", rec.block(["Grukk"], [GRUKK]))
        self.assertEqual(rec.block(["Grukk"], [GRUKK]), "")
        self.assertIn("Grukk", rec.block(["Grukk"], [GRUKK], peek=True))


if __name__ == "__main__":
    unittest.main()
