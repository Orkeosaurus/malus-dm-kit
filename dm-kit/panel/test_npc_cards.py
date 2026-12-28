"""Unit tests for npc_cards.py (NPC cards: recall and "People you've met").
Run in the panel folder:  python -m unittest test_npc_cards -v
"""
import os
import tempfile
import time
import unittest

import npc_cards as N
from beats import split_beats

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
        self.assertNotIn("portrait", c)          # retired 2026-11-20: an old line is ignored
        self.assertEqual(c["status"], "alive")
        self.assertIn("SECRETSECRET", c["sections"]["secrets"])
        self.assertIn("ink-stained", c["sections"]["players know"])

    def test_comment_after_value_is_dropped(self):
        c = N.parse("---\nname: Otto\nstatus: dead      # alive | dead | gone\n---\n", "otto.md")
        self.assertEqual(c["status"], "dead")

    def test_the_adventure_line_of_a_loads_card(self):
        c = N.parse(card("Otto Kessler").replace("\nmet:", "\nadventure: the-long-road\nmet:", 1), "npcs/otto.md")
        self.assertEqual(c["adventure"], "the-long-road")
        self.assertEqual(N.parse(card("Greta Holm"), "npcs/greta.md")["adventure"], "")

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

    def test_possessives_match(self):
        for text in ("we read Greta's letter", "we read Greta\u2019s letter", "the Gretas' cart",
                     "Greta Holm's cart", "OTTO'S inn", "the innkeeper's dog"):
            with self.subTest(text=text):
                self.assertTrue(N.match(text, self.cards), text)

    def test_name_in_single_quotes_matches(self):
        names = [c["name"] for c in N.match("we ask after 'Greta' and \u2018Otto\u2019 too", self.cards)]
        self.assertEqual(names, ["Greta Holm", "Otto Kessler"])

    def test_apostrophe_inside_a_longer_word_does_not_match(self):
        f = Folder({"brien.md": card("Brien Ward", ["Brien"])})
        cards = N.load(f.dir)
        for text in ("O'Brien waves", "O\u2019Brien waves", "Brien'd go", "Briens", "Brien'sx"):
            with self.subTest(text=text):
                self.assertEqual(N.match(text, cards), [], text)
        self.assertTrue(N.match("Brien's coat", cards))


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


TALK = """## How they talk
- Speech: slow, a Wissenland burr; repeats the last word you said
- Words: "by the Shallyan", "mind"
- Lines: "Mind the step, it bites." / "Coin first, talk after, mind." / "Said that before, didn't you?"
"""


class HowTheyTalk(unittest.TestCase):
    """World cards #114 Build 2 (decision 13): a "How they talk" part on NPC cards; the summary carries one sample line."""

    def test_the_first_sample_line(self):
        c = N.parse(card("Greta Holm", extra=TALK), "greta-holm.md")
        self.assertEqual(N.says(c), "Mind the step, it bites.")

    def test_curly_quotes_sub_bullets_and_unquoted_lines(self):
        for body, want in (
            ("- Lines: \u201cWe close at dark.\u201d \u201cNo credit.\u201d\n", "We close at dark."),
            ("- Lines:\n  - \"Out of my yard.\"\n  - \"And take the dog.\"\n", "Out of my yard."),
            ("- Lines: Out of my yard / And take the dog\n", "Out of my yard"),
            ("- Speech: quick\n- lines: 'Eh? Louder.'\n", "Eh? Louder."),
        ):
            with self.subTest(body=body):
                c = N.parse(card("Greta Holm", extra="## How they talk\n" + body), "g.md")
                self.assertEqual(N.says(c), want)

    def test_none_or_the_template_placeholder_is_no_line(self):
        self.assertEqual(N.says(N.parse(card("Greta Holm"), "g.md")), "")
        tpl = "## How they talk\n- Speech: <habits>\n- Words: <words>\n- Lines: <two or three sample lines, in the DM's own words>\n"
        self.assertEqual(N.says(N.parse(card("Greta Holm", extra=tpl), "g.md")), "")
        self.assertEqual(N.says(N.parse(card("Greta Holm", extra="## How they talk\n- Speech: slow\n"), "g.md")), "")

    def test_the_summary_carries_it_and_its_room_grows(self):
        c = N.parse(card("Greta Holm", extra=TALK), "greta-holm.md")
        s = N.summary(c)
        self.assertIn('Says: "Mind the step, it bites."', s)
        self.assertNotIn("Coin first", s)                  # one sample line, never the rest
        self.assertNotIn("Wissenland", s)
        self.assertTrue(s.endswith("Card: npcs\\greta-holm.md"))
        long = "x" * 900
        c = N.parse(card("Greta Holm", extra=f"## Knows\n- {long}\n## Feels about each PC\n- A: warm (+1). Why: {long}\n"
                                              + TALK.replace("Mind the step, it bites.", "Mind " + "y" * 300)), "g.md")
        s = N.summary(c)
        self.assertLessEqual(len(s), N.SUMMARY_CHARS + N.SAYS_CHARS)
        self.assertGreater(len(s), N.SUMMARY_CHARS)
        piece = next(p for p in s.split(" | ") if p.startswith("Says: "))
        self.assertLessEqual(len(piece), N.SAYS_CHARS)
        self.assertTrue(piece.endswith('..."'), piece)                 # cut inside the quote, which still closes
        self.assertTrue(s.endswith("Card: npcs\\g.md"))

    def test_a_card_with_no_lines_keeps_the_old_room(self):
        long = card("Greta Holm", extra="## Knows\n- " + "x" * 900 + "\n")
        self.assertLessEqual(len(N.summary(N.parse(long, "g.md"))), N.SUMMARY_CHARS)

    def test_never_on_the_players_side(self):
        c = N.parse(card("Greta Holm", met=True, know="A broad woman.", extra=TALK), "greta-holm.md")
        blob = repr(N.public(c)) + repr(N.people({"g": c})) + repr(N.looks({"g": c}))
        self.assertNotIn("Mind the step", blob)
        self.assertNotIn("Wissenland", blob)

    def test_the_template_has_the_part_after_at_the_table(self):
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "npcs", "_template.md"), encoding="utf-8") as f:
            text = f.read()
        self.assertIn("## How they talk\n- Speech: ", text)
        self.assertLess(text.index("## At the table"), text.index("## How they talk"))
        self.assertLess(text.index("## How they talk"), text.index("## Wants"))
        self.assertEqual(N.says(N.parse(text.replace("<the name the party knows them by>", "X Y"), "_t.md")), "")


class Public(unittest.TestCase):
    def test_secrets_never_leak(self):
        c = N.parse(SECRET_CARD, "brother-anselm.md")
        p = N.public(c)
        blob = repr(p)
        for secret in ("SECRETWANT", "SECRETKNOW", "SECRETSECRET", "SECRETFEEL", "SECRETDEBT", "SECRETNEWS",
                       "cultist", "sigil", "grey book"):
            self.assertNotIn(secret, blob)
        self.assertEqual(set(p), {"name", "text", "actor", "group"})   # group: as the party knows it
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


class Recurring(unittest.TestCase):
    """GET /recurring (disease and healing, #94): the living cards that name an actor, and nothing else of them."""

    @staticmethod
    def one(name, status="alive", actor="", met=False):
        return (f"---\nname: {name}\nstatus: {status}   # alive | dead | gone\nmet: {'true' if met else 'false'}\n"
                f"actor: {actor}\n---\n## Secrets\n- SECRETSECRET\n## Players know\nseen\n")

    def test_alive_with_an_actor_met_or_not(self):
        f = Folder({"b-two.md": self.one("B Two", actor="B Two", met=True), "a-one.md": self.one("A One", actor="Captain A"),
                    "dead.md": self.one("Dead D", status="dead", actor="Dead D"), "gone.md": self.one("Gone G", status="gone", actor="Gone G"),
                    "nosheet.md": self.one("No Sheet"), "tpl.md": self.one("Tem Plate", actor="<Foundry actor name, if one exists>")})
        r = N.recurring(N.load(f.dir))
        self.assertEqual(r["cards"], [{"slug": "a-one", "name": "A One", "actor": "Captain A"},
                                      {"slug": "b-two", "name": "B Two", "actor": "B Two"}])
        self.assertNotIn("SECRET", repr(r))

    def test_no_cards(self):
        self.assertEqual(N.recurring({}), {"cards": []})


def age(folder, slug, days_ago):
    """Set a card's file time, so "most recently changed" is not left to the clock's resolution."""
    t = time.time() - days_ago * 86400
    os.utime(os.path.join(folder.dir, slug + ".md"), (t, t))


class Handing(unittest.TestCase):
    def setUp(self):
        self.f = Folder({"otto.md": card("Otto Kessler", ["Otto"]), "greta.md": card("Greta Holm", ["Greta"])})
        age(self.f, "otto", 2)
        age(self.f, "greta", 1)
        self.r = N.Recall(self.f.dir)

    def test_first_prompt_lists_names(self):
        b = self.r.block(["hello"], first=True)
        self.assertIn(N.NAMES_HEADER, b)
        self.assertIn("Greta Holm, Otto Kessler", b)
        self.assertNotIn(N.HEADER, b)

    def test_names_newest_changed_first(self):
        age(self.f, "otto", 0)
        b = self.r.block(["hello"], first=True)
        self.assertIn("Otto Kessler, Greta Holm", b)

    def test_names_past_the_cap_point_to_grep(self):
        f = Folder({f"n{i:02d}.md": card(f"Name{i:02d} X") for i in range(N.MAX_NAMES + 2)})
        for i in range(N.MAX_NAMES + 2):
            age(f, f"n{i:02d}", i)                      # n00 newest, n41 oldest
        line = N.Recall(f.dir).block(["hello"], first=True).split(N.NAMES_HEADER + "\n")[1]
        self.assertTrue(line.startswith("Name00 X, Name01 X"))
        self.assertIn(f"Name{N.MAX_NAMES - 1:02d} X", line)
        self.assertNotIn(f"Name{N.MAX_NAMES:02d} X", line)
        self.assertNotIn(f"Name{N.MAX_NAMES + 1:02d} X", line)
        self.assertIn("2 older cards not listed: Grep npcs\\ by name or place", line)
        self.assertNotIn("more)", line)

    def test_possessive_hands_the_card(self):
        self.assertIn("Otto Kessler", self.r.block(["we read Otto's letter"]))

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

    def test_past_three_the_rest_are_named_with_paths(self):
        f = Folder({f"n{i}.md": card(f"Name{i} X", [f"Name{i}"]) for i in range(5)})
        r = N.Recall(f.dir)
        b = r.block(["Name0 Name1 Name2 Name3 Name4"])
        also = [l for l in b.splitlines() if l.startswith(N.ALSO_LEAD)]
        self.assertEqual(also, [N.ALSO_LEAD + "Name3 X (npcs\\n3.md), Name4 X (npcs\\n4.md)"])
        self.assertNotIn("| Card: ", also[0])           # the bridge counts handed cards by this
        # named but not handed: the next prompt that names them hands them over
        b2 = r.block(["Name3 again"])
        self.assertIn("Card: npcs\\n3.md", b2)
        self.assertNotIn(N.ALSO_LEAD, b2)

    def test_the_sandbox_recall_names_the_sandbox_folder(self):
        # bug hunt 12-28: the sandbox DM was pointed at npcs\ (the campaign's cards, which it must never touch)
        f = Folder({f"n{i:02d}.md": card(f"Name{i:02d} X", [f"Name{i:02d}"]) for i in range(N.MAX_NAMES + 2)})
        for i in range(N.MAX_NAMES + 2):
            age(f, f"n{i:02d}", i)
        b = N.Recall(f.dir, rel="sandbox\\npcs\\").block(["Name00 Name01 Name02 Name03"], first=True)
        self.assertIn("| Card: sandbox\\npcs\\n00.md", b)
        self.assertIn(N.ALSO_LEAD + "Name03 X (sandbox\\npcs\\n03.md)", b)
        self.assertIn("[NPC cards on file (sandbox\\npcs\\). ", b)
        self.assertIn("Grep sandbox\\npcs\\ by name or place", b)
        self.assertEqual(b.replace("sandbox\\npcs\\", "npcs\\"),          # and nothing else differs from the campaign's
                         N.Recall(f.dir).block(["Name00 Name01 Name02 Name03"], first=True))
        many = Folder({f"m{i:02d}.md": card(f"Many{i:02d} X", [f"Many{i:02d}"]) for i in range(N.MAX_CARDS + N.MAX_ALSO + 2)})
        b = N.Recall(many.dir, rel="sandbox\\npcs\\").block([" ".join(f"Many{i:02d}" for i in range(N.MAX_CARDS + N.MAX_ALSO + 2))])
        self.assertIn("more: Grep sandbox\\npcs\\ by name", b)
        self.assertNotIn(" npcs\\", b.replace("sandbox\\npcs\\", ""))

    def test_the_bridge_gives_the_sandbox_its_own_folder_name(self):
        import inspect
        import bridge
        self.assertEqual(bridge.NPC_REL["tutorial"], "sandbox\\npcs\\")
        self.assertIn('NPCS_SANDBOX = N.Recall(SANDBOX_NPC_DIR, log=log, rel=NPC_REL["tutorial"])', inspect.getsource(bridge.main))
        with open(os.path.join(os.path.dirname(os.path.abspath(bridge.__file__)), "bridge_fight.py"), encoding="utf-8") as f:
            self.assertIn("N.Recall(base.folder, B.log, rel=B.NPC_REL[self.mode])", f.read())      # the fight desk's own recall

    def test_three_or_fewer_have_no_also_line(self):
        f = Folder({f"n{i}.md": card(f"Name{i} X", [f"Name{i}"]) for i in range(3)})
        self.assertNotIn(N.ALSO_LEAD, N.Recall(f.dir).block(["Name0 Name1 Name2"]))

    def test_also_line_has_a_cap(self):
        n = N.MAX_CARDS + N.MAX_ALSO + 2
        f = Folder({f"n{i:02d}.md": card(f"Name{i:02d} X", [f"Name{i:02d}"]) for i in range(n)})
        b = N.Recall(f.dir).block([" ".join(f"Name{i:02d}" for i in range(n))])
        also = [l for l in b.splitlines() if l.startswith(N.ALSO_LEAD)][0]
        self.assertEqual(also.count("(npcs\\"), N.MAX_ALSO)
        self.assertTrue(also.endswith(", and 2 more: Grep npcs\\ by name"))

    def test_empty_folder(self):
        self.assertEqual(N.Recall(tempfile.mkdtemp()).block(["x"], first=True), "")

    def test_brought_cards_come_without_their_name(self):
        """World cards (#114) bring a place's people: the slugs come in `brought`."""
        b = self.r.block(["hello"], brought=["greta"])
        self.assertIn("Greta Holm", b)
        self.assertNotIn("Otto Kessler", b)

    def test_brought_cards_share_the_limit_and_come_after_named(self):
        f = Folder({f"n{i}.md": card(f"Name{i} X", [f"Name{i}"]) for i in range(5)})
        b = N.Recall(f.dir).block(["Name0 Name1"], brought=["n3", "n4", "nobody"])
        handed = [l for l in b.splitlines() if l.startswith("Name")]
        self.assertEqual([l.split(" ")[0] for l in handed], ["Name0", "Name1", "Name3"])
        self.assertIn(N.ALSO_LEAD + "Name4 X (npcs\\n4.md)", b)

    def test_brought_card_handed_once(self):
        self.assertIn("Greta Holm", self.r.block(["hello"], brought=["greta"]))
        self.assertEqual(self.r.block(["hello"], brought=["greta"]), "")


def pack_card(name, aliases=(), met=False, adventure="the-long-road"):
    """A card a load wrote: as card(), with the `adventure:` line."""
    return card(name, aliases, met).replace("\nmet:", f"\nadventure: {adventure}\nmet:", 1)


class AdventuresNotInPlay(unittest.TestCase):
    """A card a load wrote stays out of the DM's prompts until its adventure is in play or the party has met them
    (thread "Stop the DM reading irrelevant adventures", 2026-12-03)."""

    def setUp(self):
        self.f = Folder({"greta.md": card("Greta Holm", ["Greta"], met=True),
                         "otto.md": pack_card("Otto Kessler", ["Otto"]),
                         "ilse.md": pack_card("Ilse Brandt", ["Ilse"], met=True),
                         "karl.md": pack_card("Karl Voss", ["Karl"], adventure="the-short-road")})
        for i, slug in enumerate(("greta", "ilse", "karl", "otto")):
            age(self.f, slug, 4 - i)                    # the loads' cards are the newest
        self.r = N.Recall(self.f.dir)

    def test_names_out_of_play_are_not_listed(self):
        line = self.r.block(["hello"], first=True, in_play=set()).split(N.NAMES_HEADER + "\n")[1]
        self.assertEqual(line, "Ilse Brandt, Greta Holm")     # met in play: listed whatever the adventure's state

    def test_a_card_out_of_play_is_not_handed(self):
        self.assertEqual(self.r.block(["Otto pours a beer"], in_play=set()), "")
        self.assertIn("Ilse Brandt", self.r.block(["Ilse pours a beer"], in_play=set()))

    def test_an_adventure_in_play_brings_its_own_cards_only(self):
        b = self.r.block(["Otto and Karl come in"], first=True, in_play={"the-long-road"})
        self.assertIn("Card: npcs\\otto.md", b)
        self.assertNotIn("Karl", b)
        self.assertIn("Otto Kessler", b.split(N.NAMES_HEADER + "\n")[1])

    def test_a_card_is_handed_once_its_adventure_comes_into_play(self):
        self.assertEqual(self.r.block(["Otto?"], in_play=set()), "")
        self.assertIn("Otto Kessler", self.r.block(["Otto?"], in_play={"the-long-road"}))

    def test_adventures_not_known_leaves_every_card_in_play(self):
        line = self.r.block(["hello"], first=True).split(N.NAMES_HEADER + "\n")[1]
        for name in ("Otto Kessler", "Karl Voss", "Ilse Brandt", "Greta Holm"):
            self.assertIn(name, line)

    def test_the_cap_counts_only_what_is_listed(self):
        files = {f"n{i:02d}.md": card(f"Name{i:02d} X") for i in range(N.MAX_NAMES)}
        files.update({f"w{i:02d}.md": pack_card(f"Waiting{i:02d} Y") for i in range(5)})
        f = Folder(files)
        line = N.Recall(f.dir).block(["hello"], first=True, in_play=set()).split(N.NAMES_HEADER + "\n")[1]
        self.assertNotIn("Waiting", line)
        self.assertNotIn("not listed", line)
        self.assertIn(f"Name{N.MAX_NAMES - 1:02d} X", line)

    def test_token_looks_still_see_every_card(self):
        self.assertEqual(len(N.looks(N.load(self.f.dir))["cards"]), 4)


class VoiceTags(unittest.TestCase):
    """The speaker's name the table reads in the story box and the log (issue #25, the 2026-11-21 PC step:
    the DM tagged a stranger {Jost/m} before he was met, and the box showed "Jost")."""
    CARDS = {
        "jost": {"slug": "jost", "name": "Jost Faber", "aliases": ["the carter's boy"], "met": False,
                 "seen_as": "Hooded man"},
        "pedlar": {"slug": "pedlar", "name": "Marta Holz", "aliases": [], "met": False, "seen_as": ""},
        "otto": {"slug": "otto", "name": "Otto Brandt", "aliases": [], "met": True, "seen_as": "Innkeeper"},
    }

    def shown(self, text):
        return N.shown(text, split_beats(text), self.CARDS)

    def test_a_stranger_speaks_under_his_looks_in_his_own_voice(self):
        text, beats = self.shown('The hood turns.\n\n{Jost/m} "Evening. Aye, waiting."')
        self.assertEqual(text, 'The hood turns.\n\n{Hooded man/m} "Evening. Aye, waiting."')
        said = [b for b in beats if b["speaker"]]
        self.assertEqual([b["speaker"] for b in said], ["Hooded man"])
        self.assertEqual(said[0]["say"], '{Jost/m} "Evening. Aye, waiting."')   # the voice he keeps once met

    def test_his_whole_name_or_an_alias_is_his_too(self):
        text, _ = self.shown('{Jost Faber} "One."\n{the carter\'s boy/m} "Two."')
        self.assertEqual(text, '{Hooded man} "One."\n{Hooded man/m} "Two."')

    def test_a_stranger_with_no_looks_on_his_card_is_a_stranger(self):
        text, beats = self.shown('{Marta/f} "Ribbons!"')
        self.assertEqual(text, '{Stranger/f} "Ribbons!"')
        self.assertEqual(beats[0]["speaker"], "Stranger")

    def test_someone_met_or_on_no_card_keeps_the_name(self):
        text = '{Otto} "Full, I said."\n\n{Ulla/f} "More ale?"'
        shown, beats = self.shown(text)
        self.assertEqual(shown, text)
        self.assertEqual([b["speaker"] for b in beats], ["Otto", "Ulla"])


if __name__ == "__main__":
    unittest.main()
