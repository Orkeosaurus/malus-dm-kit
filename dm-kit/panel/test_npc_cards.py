"""Unit tests for npc_cards.py (NPC cards: recall and "People you've met").
Run in the panel folder:  python -m unittest test_npc_cards -v
"""
import os
import tempfile
import time
import unittest

import npc_cards as N

SECRET_CARD = """---
name: Brother Anselm
aliases: [Anselm, the sexton]
role: sexton of the temple, secretly a cultist
place: Temple of Sigmar
status: alive
met: true
source: improvised 2026-11-18
portrait: true
actor: Brother Anselm
---
## Wants
- The grey book delivered to his sister SECRETWANT
## Knows
- Who stole the relic: hides (says "a stranger") SECRETKNOW
## Secrets
- He wears the eye sigil under his robe SECRETSECRET
## Feels about each PC
- Alda: wary (-1). Why: she asked about the strongroom SECRETFEEL
## Promises, debts and grudges
- Owes the fence 3 GC SECRETDEBT
## What happened
- 2026-11-18 (Marktag 12th Brauzeit): showed the party the shrine SECRETNEWS
## Players know
A stooped, ink-stained sexton who keeps the temple keys. Met at the Temple of Sigmar.
"""

TEMPLATE = """---
name: <the name the party knows them by>
aliases: []
---
## Wants
## Players know
<The ONLY text that reaches the players>
"""


def card(name, aliases=(), met=False, know="", extra=""):
    al = "[" + ", ".join(aliases) + "]"
    return f"---\nname: {name}\naliases: {al}\nmet: {'true' if met else 'false'}\n---\n## Wants\n- coin\n{extra}" + (
        f"## Players know\n{know}\n" if know else "")


class Folder:
    def __init__(self, files):
        self.dir = tempfile.mkdtemp()
        for k, v in files.items():
            self.write(k, v)

    def write(self, name, text):
        with open(os.path.join(self.dir, name), "w", encoding="utf-8") as f:
            f.write(text)


class Parsing(unittest.TestCase):
    def test_fields_and_sections(self):
        c = N.parse(SECRET_CARD, "brother-anselm.md")
        self.assertEqual(c["name"], "Brother Anselm")
        self.assertEqual(c["aliases"], ["Anselm", "the sexton"])
        self.assertTrue(c["met"])
        self.assertTrue(c["portrait"])
        self.assertEqual(c["status"], "alive")
        self.assertIn("SECRETSECRET", c["sections"]["secrets"])
        self.assertIn("ink-stained", c["sections"]["players know"])

    def test_comment_after_value_is_dropped(self):
        c = N.parse("---\nname: Otto\nstatus: dead      # alive | dead | gone\n---\n", "otto.md")
        self.assertEqual(c["status"], "dead")

    def test_no_name_is_an_error(self):
        with self.assertRaises(ValueError):
            N.parse("---\nrole: x\n---\n", "x.md")

    def test_broken_and_template_files_are_skipped(self):
        logged = []
        f = Folder({"_template.md": TEMPLATE, "README.md": "# cards", "bad.md": "no front matter",
                    "otto.md": card("Otto Kessler", ["Otto"])})
        cards = N.load(f.dir, log=logged.append)
        self.assertEqual(list(cards), ["otto"])
        self.assertTrue(any("bad.md" in l for l in logged))

    def test_template_placeholder_is_not_content(self):
        c = N.parse("---\nname: X Y\nmet: true\n---\n## Players know\n<The ONLY text>\n", "x.md")
        self.assertIsNone(N.public(c))


class Matching(unittest.TestCase):
    def setUp(self):
        f = Folder({"otto.md": card("Otto Kessler", ["Otto", "the innkeeper"]),
                    "al.md": card("Al", ["Al"]),
                    "greta.md": card("Greta Holm", ["Greta"])})
        self.cards = N.load(f.dir)

    def test_whole_words_any_case(self):
        names = [c["name"] for c in N.match("we ask OTTO about the road", self.cards)]
        self.assertEqual(names, ["Otto Kessler"])

    def test_part_of_a_word_does_not_match(self):
        self.assertEqual(N.match("the ottoman empire", self.cards), [])
        self.assertEqual(N.match("Gretas", self.cards), [])

    def test_phrase_alias_and_order(self):
        names = [c["name"] for c in N.match("Greta waves; the  innkeeper scowls", self.cards)]
        self.assertEqual(names, ["Greta Holm", "Otto Kessler"])

    def test_two_letter_single_word_alias_never_matches(self):
        self.assertEqual(N.match("al fresco, Al", self.cards), [])


class Summary(unittest.TestCase):
    def test_length_and_contents(self):
        c = N.parse(SECRET_CARD, "brother-anselm.md")
        s = N.summary(c)
        self.assertLessEqual(len(s), N.SUMMARY_CHARS)
        self.assertIn("Brother Anselm", s)
        self.assertIn("Alda: wary (-1)", s)
        self.assertIn("npcs\\brother-anselm.md", s)

    def test_very_long_card_still_fits(self):
        long = "x" * 900
        c = N.parse(card("Long Name", extra=f"## Feels about each PC\n- A: warm (+1). Why: {long}\n## Knows\n- {long}\n"), "long.md")
        s = N.summary(c)
        self.assertLessEqual(len(s), N.SUMMARY_CHARS)
        self.assertTrue(s.endswith("npcs\\long.md"))


class Public(unittest.TestCase):
    def test_secrets_never_leak(self):
        c = N.parse(SECRET_CARD, "brother-anselm.md")
        p = N.public(c)
        blob = repr(p)
        for secret in ("SECRETWANT", "SECRETKNOW", "SECRETSECRET", "SECRETFEEL", "SECRETDEBT", "SECRETNEWS",
                       "cultist", "sigil", "grey book"):
            self.assertNotIn(secret, blob)
        self.assertEqual(set(p), {"name", "text", "actor", "portrait", "group"})   # group: as the party knows it
        self.assertIn("ink-stained", p["text"])

    def test_not_met_or_empty_is_none(self):
        self.assertIsNone(N.public(N.parse(card("A B", met=False, know="seen"), "a.md")))
        self.assertIsNone(N.public(N.parse(card("A B", met=True), "a.md")))

    def test_people_sorted_with_rev(self):
        f = Folder({"z.md": card("Zelda Z", met=True, know="z"), "a.md": card("anna A", met=True, know="a"),
                    "h.md": card("Hidden H", met=False, know="h")})
        p = N.people(N.load(f.dir))
        self.assertEqual([x["name"] for x in p["people"]], ["anna A", "Zelda Z"])
        self.assertTrue(p["rev"])


class Handing(unittest.TestCase):
    def setUp(self):
        self.f = Folder({"otto.md": card("Otto Kessler", ["Otto"]), "greta.md": card("Greta Holm", ["Greta"])})
        self.r = N.Recall(self.f.dir)

    def test_first_prompt_lists_names(self):
        b = self.r.block(["hello"], first=True)
        self.assertIn(N.NAMES_HEADER, b)
        self.assertIn("Greta Holm, Otto Kessler", b)
        self.assertNotIn(N.HEADER, b)

    def test_handed_once_until_changed(self):
        self.assertIn("Otto Kessler", self.r.block(["Otto?"]))
        self.assertEqual(self.r.block(["Otto again"]), "")
        time.sleep(0.01)
        self.f.write("otto.md", card("Otto Kessler", ["Otto"], extra="## What happened\n- lied to us\n"))
        self.assertIn("lied to us", self.r.block(["Otto"]))

    def test_handed_again_after_twenty_turns(self):
        self.r.block(["Otto"])
        for _ in range(N.REHAND_TURNS - 1):
            self.assertEqual(self.r.block(["Otto"]), "")
        self.assertIn("Otto Kessler", self.r.block(["Otto"]))

    def test_new_conversation_starts_over(self):
        self.r.block(["Otto"])
        self.assertIn("Otto Kessler [not met yet]", self.r.block(["Otto"], first=True))

    def test_at_most_three(self):
        f = Folder({f"n{i}.md": card(f"Name{i} X", [f"Name{i}"]) for i in range(5)})
        b = N.Recall(f.dir).block(["Name0 Name1 Name2 Name3 Name4"])
        self.assertEqual(sum(1 for l in b.splitlines() if l.startswith("Name")), 3)

    def test_empty_folder(self):
        self.assertEqual(N.Recall(tempfile.mkdtemp()).block(["x"], first=True), "")


if __name__ == "__main__":
    unittest.main()
