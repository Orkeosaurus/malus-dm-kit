"""Notes for the records (do-lines Build 2, notes.py): python -m unittest test_notes -v"""
import json
import os
import shutil
import tempfile
import time
import unittest

import notes as NT
import npc_cards as N

# notes.stamp() writes the PC's local clock; now=0 is 1970-01-01 00:00 only on a UTC machine.
T0 = time.strftime("%Y-%m-%d %H:%M", time.localtime(0))

CARD = """---
name: Otto Brenner
aliases: [Otto]
role: innkeeper
place: The Red Moon
status: alive            # alive | dead | gone
met: false               # true once the party has met them in play
seen_as: Innkeeper
token:                   # the known picture
---
## Wants
- Paying guests.

## What happened
- 2026-11-20 (12 Brauzeit 2512): Let the party in out of the rain.

## Players know
A big man with a towel over his shoulder.
"""

LOG = """# Malus campaign log

## Current situation
On the road.

## Rulings and improvised facts
- Old ruling.

## Stars and wishes
- More fights.
"""

SANDBOX_LOG = """# Sandbox log

## Now
Testing.

## Tests tried
- one

## Notes
- an old note
"""


class Base(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.cards = os.path.join(self.dir, "npcs")
        self.hand = os.path.join(self.dir, "handouts")
        os.makedirs(self.cards)
        os.makedirs(self.hand)
        with open(os.path.join(self.cards, "otto.md"), "w", encoding="utf-8") as f:
            f.write(CARD)
        self.log = os.path.join(self.dir, "campaign-log.md")
        with open(self.log, "w", encoding="utf-8") as f:
            f.write(LOG)
        self.paths = NT.Paths(self.cards, self.log, self.hand)

    def tearDown(self):
        shutil.rmtree(self.dir)

    def read(self, *p):
        with open(os.path.join(self.dir, *p), encoding="utf-8") as f:
            return f.read()

    def file(self, text, **kw):
        rest, blocks = NT.take(text)
        return rest, [NT.file_block(b, self.paths, game_date="13 Brauzeit 2512 IC", now=0, **kw) for b in blocks]


class Take(unittest.TestCase):
    def test_blocks_cut_in_order(self):
        text = ("Otto wipes the bar.\n\n[note otto]\nPromised beds for two nights.\nWhy: Miri paid.\n[/note]\n\n"
                "What do you do?\n[note log]\nThe bridge is out.\n[/note]\n[handout letter]\n{\"title\": \"x\", \"for\": [\"all\"]}\n[/handout]")
        rest, found = NT.take(text)
        self.assertEqual(rest, "Otto wipes the bar.\n\nWhat do you do?")
        self.assertEqual([(b["kind"], b["target"]) for b in found], [("note", "otto"), ("note", "log"), ("handout", "letter")])
        self.assertEqual(found[0]["body"], "Promised beds for two nights.\nWhy: Miri paid.")
        self.assertEqual(found[0]["text"], "[note otto]")

    def test_tolerates_case_spacing_and_bold(self):
        rest, found = NT.take("Hi.\n  **[Note  Otto Brenner ]**\nA thing.\n  [/NOTE]  \nBye.")
        self.assertEqual(rest, "Hi.\nBye.")
        self.assertEqual(found[0]["target"], "Otto Brenner")

    def test_inside_a_whisper_block(self):
        rest, found = NT.take("[whisper Miri]\nYou see it.\n[note ruling]\nX\n[/note]\n[/whisper]")
        self.assertEqual(rest, "[whisper Miri]\nYou see it.\n[/whisper]")
        self.assertEqual(len(found), 1)

    def test_open_block_cut_to_the_end_and_seen_as_open(self):
        text = "Story.\n[card hooded-man]\n---\nname: Rolf"
        self.assertTrue(NT.open_block(text))
        rest, found = NT.take(text)
        self.assertEqual(rest, "Story.")
        self.assertEqual(found[0]["kind"], "card")
        self.assertFalse(NT.open_block(text + "\n[/card]"))

    def test_blocks_inside_lines_of_prose(self):
        rest, found = NT.take("[note otto]\nPromised beds. [/note]\nThe innkeeper nods. What do you do?")
        self.assertEqual(rest, "The innkeeper nods. What do you do?")
        self.assertEqual(found[0]["body"], "Promised beds.")
        rest, found = NT.take("The innkeeper nods. [note log] Ford flooded. [/note] What do you do?")
        self.assertEqual(rest, "The innkeeper nods. What do you do?")
        self.assertEqual((found[0]["target"], found[0]["body"], found[0]["open"]), ("log", "Ford flooded.", False))
        rest, found = NT.take('[handout letter-in-coat] {"title": "x", "for": ["all"]} [/handout]')
        self.assertEqual((rest, found[0]["body"]), ("", '{"title": "x", "for": ["all"]}'))

    def test_an_unclosed_block_is_cut_and_not_filed(self):
        rest, found = NT.take("Story.\n[note otto]\nPromised beds.\nWhat do you do?")
        self.assertEqual(rest, "Story.")
        self.assertTrue(found[0]["open"])
        r = NT.file_block(found[0], NT.Paths("/nonexistent", "/nonexistent", "/nonexistent"))
        self.assertTrue(r.startswith("failed: no [/note] closed it"), r)

    def test_a_forgotten_close_does_not_swallow_the_next_block(self):
        # bug hunt 12-28: the first note forgot its [/note]; the log note was filed on Otto's card, "[note log]" and all
        text = ("Otto wipes the bar.\n\n[note otto]\nPromised beds for two nights. Why: Miri paid.\n\n"
                "[note log]\nThe bridge at Grünburg is out.\n[/note]\n\nWhat do you do?")
        rest, found = NT.take(text)
        self.assertEqual(rest, "Otto wipes the bar.\n\nWhat do you do?")
        self.assertEqual([(b["target"], b["body"], b["open"]) for b in found],
                         [("otto", "Promised beds for two nights. Why: Miri paid.", True),
                          ("log", "The bridge at Grünburg is out.", False)])
        self.assertTrue(NT.file_block(found[0], NT.Paths("/nonexistent", "/nonexistent", "/nonexistent"))
                        .startswith("failed: no [/note] closed it"))

    def test_a_forgotten_close_before_a_block_of_another_kind(self):
        text = "[note otto]\nPromised beds.\n[card rolf]\n---\nname: Rolf\n---\n[/card]\nStory."
        rest, found = NT.take(text)
        self.assertEqual(rest, "Story.")
        self.assertEqual([(b["kind"], b["target"], b["open"]) for b in found],
                         [("note", "otto", True), ("card", "rolf", False)])
        self.assertEqual(found[1]["body"], "---\nname: Rolf\n---")
        # the close further down is another note's: the card between them is its own block still
        text = "[note otto]\nA.\n[card rolf]\n---\nname: Rolf\n---\n[/card]\n[note log]\nB.\n[/note]"
        self.assertEqual([(b["kind"], b["target"], b["body"], b["open"]) for b in NT.take(text)[1]],
                         [("note", "otto", "A.", True), ("card", "rolf", "---\nname: Rolf\n---", False),
                          ("note", "log", "B.", False)])

    def test_two_cards_and_one_close(self):
        text = "[card rolf]\n---\nname: Rolf\n---\n[card anna]\n---\nname: Anna\n---\n[/card]"
        self.assertEqual([(b["target"], b["body"], b["open"]) for b in NT.take(text)[1]],
                         [("rolf", "---\nname: Rolf\n---", True), ("anna", "---\nname: Anna\n---", False)])
        self.assertTrue(NT.open_block(text))

    def test_no_block_leaves_text_alone(self):
        t = "A [note] in brackets mid line [card x] stays.\n\n\n"
        self.assertEqual(NT.take(t), (t, []))

    def test_whisper_and_other_brackets_untouched(self):
        t = "[whisper Miri]\nhi\n[/whisper]\n[fight brief]\nx\n[/fight brief]"
        self.assertEqual(NT.take(t)[1], [])


class Notes(Base):
    def test_note_on_a_card(self):
        rest, res = self.file("Ok.\n[note otto]\nPromised the party beds for two nights.\nWhy: Miri paid in advance.\n[/note]")
        self.assertEqual(res, ["ok"])
        card = self.read("npcs", "otto.md")
        self.assertTrue(card.startswith(CARD.rstrip("\n")))          # nothing the DM wrote changed
        self.assertTrue(card.endswith(f"## Notes from play (to file)\n- {T0}, 13 Brauzeit 2512 IC: Promised the "
                                      "party beds for two nights.\n  Why: Miri paid in advance.\n")
                        or "13 Brauzeit 2512 IC: Promised the party beds" in card)
        self.assertEqual(card.count("## Notes from play (to file)"), 1)
        self.file("[note otto]\nA second note.\n[/note]")
        card = self.read("npcs", "otto.md")
        self.assertEqual(card.count("## Notes from play (to file)"), 1)
        self.assertLess(card.index("Promised"), card.index("A second note"))

    def test_note_by_name_or_alias(self):
        self.assertEqual(self.file("[note Otto Brenner]\nx\n[/note]")[1], ["ok"])
        self.assertEqual(self.file("[note otto]\ny\n[/note]")[1], ["ok"])
        self.assertEqual(self.file("[note npcs\\otto.md]\nz\n[/note]")[1], ["ok"])
        self.assertEqual(self.read("npcs", "otto.md").count("\n- "), 5)   # wants, happened, three notes

    def test_note_on_no_card_fails(self):
        r = self.file("[note greta]\nx\n[/note]")[1][0]
        self.assertTrue(r.startswith("failed: no card \"greta\""), r)

    def test_two_cards_by_one_alias_fail(self):
        for slug in ("otto-one", "otto-two"):
            with open(os.path.join(self.cards, slug + ".md"), "w", encoding="utf-8") as f:
                f.write(CARD.replace("Otto Brenner", slug).replace("[Otto]", "[Grim]"))
        r = self.file("[note Grim]\nx\n[/note]")[1][0]
        self.assertIn("on 2 cards", r)

    def test_empty_note_fails(self):
        self.assertTrue(self.file("[note otto]\n\n[/note]")[1][0].startswith("failed"))

    def test_note_on_an_existing_section_inserted_at_its_end(self):
        with open(os.path.join(self.cards, "otto.md"), "a", encoding="utf-8") as f:
            f.write("\n## Notes from play (to file)\n- old\n\n## Afterword\nkeep\n")
        self.file("[note otto]\nnew\n[/note]")
        card = self.read("npcs", "otto.md")
        self.assertIn(f"- old\n- {T0[:4]}", card.replace("\r", ""))
        self.assertTrue(card.rstrip().endswith("## Afterword\nkeep"))

    def test_log_and_ruling(self):
        self.assertEqual(self.file("[note log]\nThe bridge is out.\n[/note]\n[note ruling]\nWet wall: Hard.\n[/note]")[1], ["ok", "ok"])
        log = self.read("campaign-log.md")
        self.assertIn(f"- Old ruling.\n- {T0}, 13 Brauzeit 2512 IC: Wet wall: Hard.\n\n## Stars", log)
        self.assertTrue(log.endswith(f"## To file (notes from play)\n- {T0}, 13 Brauzeit 2512 IC: The bridge is out.\n"))

    def test_sandbox_log(self):
        sl = os.path.join(self.dir, "sandbox-log.md")
        with open(sl, "w", encoding="utf-8") as f:
            f.write(SANDBOX_LOG)
        self.paths = NT.Paths(self.cards, sl, self.hand, sandbox=True)
        self.assertEqual(self.file("[note log]\nA\n[/note]\n[note ruling]\nB\n[/note]")[1], ["ok", "ok"])
        log = self.read("sandbox-log.md")
        self.assertTrue(log.endswith(f"- an old note\n- {T0}, 13 Brauzeit 2512 IC: A\n"
                                     f"- {T0}, 13 Brauzeit 2512 IC: Ruling: B\n"), log)
        self.assertIn("## Tests tried\n- one\n", log)

    def test_no_game_date(self):
        _, blocks = NT.take("[note log]\nx\n[/note]")
        NT.file_block(blocks[0], self.paths, game_date=None, now=0)
        self.assertIn(f"- {T0}: x", self.read("campaign-log.md"))

    def test_switched_off(self):
        r = self.file("[note log]\nx\n[/note]", on=False)[1][0]
        self.assertTrue(r.startswith("failed: Notes are switched off"))
        self.assertEqual(self.read("campaign-log.md"), LOG)

    def test_switch_in_config(self):
        p = os.path.join(self.dir, "do-config.json")
        self.assertTrue(NT.switched_on(p))
        for v, on in (("off", False), (False, False), ("on", True), (True, True)):
            with open(p, "w") as f:
                json.dump({"lines": "on", "notes": v}, f)
            self.assertEqual(NT.switched_on(p), on, v)


class Cards(Base):
    NEW = "---\nname: Rolf Brandt\nmet: false\nseen_as: Hooded man\n---\n## Wants\n- Out of town.\n"

    def test_new_card(self):
        self.assertEqual(self.file(f"[card rolf-brandt]\n{self.NEW}[/card]")[1], ["ok"])
        self.assertEqual(self.read("npcs", "rolf-brandt.md"), self.NEW)
        self.assertEqual(N.load(self.cards)["rolf-brandt"]["name"], "Rolf Brandt")

    def test_existing_card_refused(self):
        r = self.file(f"[card otto]\n{self.NEW}[/card]")[1][0]
        self.assertEqual(r, "failed: npcs\\otto.md exists already: use a [note otto] block")
        self.assertEqual(self.read("npcs", "otto.md"), CARD)

    def test_bad_slug_and_bad_card(self):
        self.assertIn("no card slug", self.file(f"[card Rolf Brandt]\n{self.NEW}[/card]")[1][0])
        self.assertIn("has no sections", self.file("[card rolf]\njust words\n[/card]")[1][0])
        self.assertIn("has no sections", self.file("[card rolf]\n---\nname: Rolf\n---\n[/card]")[1][0])
        self.assertIn("does not read as a card", self.file("[card rolf]\n## Wants\n- x\n[/card]")[1][0])
        self.assertFalse(os.path.exists(os.path.join(self.cards, "rolf.md")))

    def test_sandbox_path_in_the_refusal(self):
        self.paths = NT.Paths(self.cards, self.log, self.hand, sandbox=True)
        self.assertIn("sandbox\\npcs\\otto.md", self.file(f"[card otto]\n{self.NEW}[/card]")[1][0])


class Handouts(Base):
    def test_handout_that_parses(self):
        r = self.file('[handout letter-in-coat]\n```json\n{"title": "Letter", "for": ["Miri"], "text": "Ünd so"}\n```\n[/handout]')[1]
        self.assertEqual(r, ["ok"])
        with open(os.path.join(self.hand, "letter-in-coat.json"), encoding="utf-8") as f:
            self.assertEqual(json.load(f), {"title": "Letter", "for": ["Miri"], "text": "Ünd so"})

    def test_handout_that_does_not(self):
        r = self.file('[handout letter]\n{"title": "Letter", "for": ["Miri"],}\n[/handout]')[1][0]
        self.assertTrue(r.startswith("failed: the handout's JSON does not parse"), r)
        self.assertIn("has no title", self.file('[handout l2]\n{"text": "x"}\n[/handout]')[1][0])
        self.assertEqual(self.file('[handout l3]\n{"title": "Prepared, no for"}\n[/handout]')[1], ["ok"])
        self.assertIn("no handout id", self.file('[handout ../x]\n{"title": "x", "for": ["all"]}\n[/handout]')[1][0])
        self.assertEqual(os.listdir(self.hand), ["l3.json"])

    def test_rewrites_an_existing_one(self):
        self.file('[handout l]\n{"title": "a", "for": ["Miri"]}\n[/handout]')
        self.file('[handout l]\n{"title": "a", "for": ["Miri", "Gundrik"]}\n[/handout]')
        with open(os.path.join(self.hand, "l.json"), encoding="utf-8") as f:
            self.assertEqual(json.load(f)["for"], ["Miri", "Gundrik"])


class Meet(Base):
    ANS = ('Known now on "Hub": "Innkeeper" -> "Otto Brenner" (picture innkeeper).\n'
           'Card npcs\\otto.md must say: met: true, token: innkeeper, seen_as: Innkeeper (not yet: met, token).')

    def test_card_lines(self):
        self.assertEqual(NT.card_lines(self.ANS), ("otto", {"met": "true", "token": "innkeeper"}, False))
        self.assertIsNone(NT.card_lines(self.ANS.replace("(not yet: met, token)", "(it does)")))
        self.assertIsNone(NT.card_lines("No card yet: make npcs\\x.md with name: X, met: true"))
        own = "Card sandbox\\npcs\\otto.md must say: met: true, token: (leave it blank: their own art), seen_as: Innkeeper (not yet: met, token)."
        self.assertEqual(NT.card_lines(own), ("otto", {"met": "true", "token": ""}, True))

    def test_set_card_lines(self):
        said = NT.set_card_lines(self.ANS, self.paths)
        self.assertIn("code set npcs\\otto.md: met: true, token: innkeeper", said)
        card = self.read("npcs", "otto.md")
        self.assertIn("met: true               # true once the party has met them in play", card)
        self.assertIn("token: innkeeper                   # the known picture", card)
        self.assertEqual(card.replace("met: true", "met: false").replace("token: innkeeper", "token:"), CARD)
        c = N.load(self.cards)["otto"]
        self.assertTrue(c["met"])
        self.assertEqual(c["token"], "innkeeper")

    def test_missing_line_added_and_no_card(self):
        with open(os.path.join(self.cards, "bare.md"), "w", encoding="utf-8") as f:
            f.write("---\nname: Bare\n---\n## Wants\n- x\n")
        NT.set_card_lines("Card npcs\\bare.md must say: met: true, seen_as: Pedlar (not yet: met, seen_as).", self.paths)
        c = N.load(self.cards)["bare"]
        self.assertTrue(c["met"])
        self.assertEqual(c["seen_as"], "Pedlar")
        self.assertIsNone(NT.set_card_lines("Card npcs\\nobody.md must say: met: true (not yet: met).", self.paths))
        sand = NT.Paths(self.cards, self.log, self.hand, sandbox=True)
        self.assertIsNone(NT.set_card_lines(self.ANS, sand))      # the campaign's answer never sets the sandbox's card


class Summary(Base):
    def test_summary_carries_the_newest_notes(self):
        self.file("[note otto]\nFirst.\n[/note]\n[note otto]\nSecond.\nWhy: paid.\n[/note]\n[note otto]\nThird.\n[/note]")
        s = N.summary(N.load(self.cards)["otto"])
        self.assertIn(f"Noted in play, to file: {T0}, 13 Brauzeit 2512 IC: Third.; {T0}, 13 Brauzeit "
                      "2512 IC: Second. Why: paid.", s)
        self.assertNotIn("First.", s)
        self.assertTrue(s.endswith("Card: npcs\\otto.md"))
        self.assertLessEqual(len(s), N.SUMMARY_CHARS)

    def test_no_notes_no_line(self):
        self.assertNotIn("Noted", N.summary(N.load(self.cards)["otto"]))


class Waiting(Base):
    def test_cards_and_log_with_notes_to_fold(self):
        self.assertEqual(NT.waiting(self.paths), [])
        self.file("[note otto]\nFirst.\n[/note]\n[note otto]\nSecond.\n[/note]\n[note log]\nBridge out.\n[/note]")
        self.assertEqual(NT.waiting(self.paths), ["npcs\\otto.md (2)", "campaign-log.md \"To file (notes from play)\" (1)"])

    def test_sandbox_names_cards_only(self):
        sand = NT.Paths(self.cards, self.log, self.hand, sandbox=True)
        self.file("[note otto]\nFirst.\n[/note]")
        self.assertEqual(NT.waiting(sand), ["sandbox\\npcs\\otto.md (1)"])


MILL = """---
name: The Crooked Mill
kind: place
aliases: [Old Mill]
words: []
scene: [Mill Yard]
status: ruined
known: false
source: improvised 2026-12-19
about: A burned watermill south of the village
---
## What it is
- A gutted mill with a broken wheel

## Players know
"""


class WorldAndScenes(Base):
    """World cards and scene summaries (#114 Build 1): [world <slug>], [note <world card>], [note scene]."""

    def setUp(self):
        super().setUp()
        self.world = os.path.join(self.dir, "world")
        self.scenes = os.path.join(self.dir, "scenes")
        os.makedirs(self.world)
        self.paths = NT.Paths(self.cards, self.log, self.hand, world=self.world, scenes=self.scenes)

    def file(self, text, **kw):
        _, found = NT.take(text)
        return [NT.file_block(b, self.paths, **kw) for b in found]

    def test_a_new_world_card(self):
        self.assertEqual(self.file(f"The mill looms.\n[world the-crooked-mill]\n{MILL}[/world]\nWhat do you do?"), ["ok"])
        self.assertIn("kind: place", self.read("world", "the-crooked-mill.md"))
        rest, _ = NT.take(f"The mill looms.\n[world the-crooked-mill]\n{MILL}[/world]\nWhat do you do?")
        self.assertEqual(rest, "The mill looms.\nWhat do you do?")

    def test_only_when_new_across_both_folders(self):
        self.file(f"[world the-crooked-mill]\n{MILL}[/world]")
        r = self.file(f"[world the-crooked-mill]\n{MILL}[/world]")[0]
        self.assertTrue(r.startswith("failed: world\\the-crooked-mill.md exists already"), r)
        r = self.file(f"[world otto]\n{MILL}[/world]")[0]
        self.assertTrue(r.startswith("failed: npcs\\otto.md exists already"), r)
        r = self.file(f"[card the-crooked-mill]\n{CARD}[/card]")[0]
        self.assertTrue(r.startswith("failed: world\\the-crooked-mill.md exists already"), r)

    def test_a_world_card_with_no_kind_is_refused(self):
        r = self.file("[world x]\n---\nname: X\n---\n## What it is\n- a thing\n[/world]")[0]
        self.assertTrue(r.startswith("failed: the card does not read as a world card"), r)
        self.assertFalse(os.path.exists(os.path.join(self.world, "x.md")))

    def test_a_note_on_a_world_card_by_slug_or_name(self):
        self.file(f"[world the-crooked-mill]\n{MILL}[/world]")
        self.assertEqual(self.file("[note Old Mill]\nThe wheel turned by itself tonight.\n[/note]", now=0), ["ok"])
        self.assertEqual(self.file("[note the-crooked-mill]\nSmugglers moved out.\n[/note]", now=0), ["ok"])
        text = self.read("world", "the-crooked-mill.md")
        self.assertIn(f"## Notes from play (to file)\n- {T0}: The wheel turned by itself tonight.\n- {T0}: Smugglers moved out.", text)
        self.assertEqual(NT.waiting(self.paths), ["world\\the-crooked-mill.md (2)"])

    def test_a_name_on_both_folders_asks_for_the_slug(self):
        self.file(f"[world otto-inn]\n{MILL.replace('Old Mill', 'Otto Brenner')}[/world]")
        r = self.file("[note Otto Brenner]\nx\n[/note]")[0]
        self.assertIn("is on 2 cards", r)

    def test_a_scene_summary_goes_in_tonights_file(self):
        t = time.mktime((2026, 12, 19, 21, 40, 0, 0, 0, -1))
        r = self.file("[note scene]\n- At the mill: the party searched the cellar.\n- Hans watched. (GM)\n[/note]",
                      now=t, game_date="13 Brauzeit 2512 IC", night="2026-12-19")
        self.assertEqual(r, ["ok"])
        self.assertIn("## 1. 21:40 \u00b7 13 Brauzeit 2512 IC\nAt the mill: the party searched the cellar.\nHans watched. (GM)",
                      self.read("scenes", "2026-12-19.md"))
        self.file("[note scene]\nBack at the inn.\n[/note]", now=t + 600, night="2026-12-19")
        self.assertIn("## 2. 21:50\nBack at the inn.", self.read("scenes", "2026-12-19.md"))

    def test_the_sandbox_paths(self):
        p = NT.Paths(self.cards, self.log, self.hand, sandbox=True, world=self.world, scenes=self.scenes)
        self.assertEqual(p.world_rel("x"), "sandbox\\world\\x.md")
        self.assertEqual(p.scene_rel("2026-12-19"), "sandbox\\scenes\\2026-12-19.md")

    def test_no_world_folder_fails_plainly(self):
        p = NT.Paths(self.cards, self.log, self.hand)
        _, found = NT.take(f"[world the-crooked-mill]\n{MILL}[/world]")
        self.assertIn("no folder", NT.file_block(found[0], p))


if __name__ == "__main__":
    unittest.main()
