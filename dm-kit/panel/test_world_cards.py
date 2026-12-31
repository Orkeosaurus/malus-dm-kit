"""Unit tests for world_cards.py (world cards and scene summaries #114 Build 1; brief
project-files/briefs/world-cards.md, "How to check it worked", Build 1 in the cloud). Run in the panel folder:
python -m unittest test_world_cards -v
"""
import os
import shutil
import tempfile
import time
import unittest

import world_cards as WC

HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.dirname(HERE)


def card(name, kind, **kw):
    meta = {"name": name, "kind": kind}
    meta.update({k: v for k, v in kw.items() if not k.startswith("s_")})
    lines = ["---"]
    for k, v in meta.items():
        if isinstance(v, list):
            v = "[" + ", ".join(v) + "]"
        elif v is True:
            v = "true"
        lines.append(f"{k}: {v}")
    lines.append("---")
    for k, v in kw.items():
        if k.startswith("s_"):
            lines += [f"## {k[2:].replace('_', ' ').title()}", v, ""]
    return "\n".join(lines) + "\n"


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.world = os.path.join(self.tmp, "world")
        os.makedirs(self.world)

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def put(self, slug, text, mtime=None):
        p = os.path.join(self.world, slug + ".md")
        with open(p, "w", encoding="utf-8") as f:
            f.write(text)
        if mtime:
            os.utime(p, (mtime, mtime))
        return p

    def seed(self):
        self.put("the-crooked-mill", card("The Crooked Mill", "place", aliases=["Old Mill"], words=["the wheel"],
                                          scene=["Mill Yard"], tied=["millers-curse", "hans-muller"], status="ruined",
                                          about="A burned watermill south of the village", known=True,
                                          s_what_it_is="- A gutted mill with a broken wheel\n- Smugglers use its cellar"))
        self.put("millers-curse", card("The Miller's Curse", "lore", place="The Crooked Mill", words=["haunted"],
                                       about="Why folk keep away from the mill",
                                       s_said="- The drowned miller walks the race at night",
                                       s_truth="- Smugglers spread the tale to keep folk off"))
        self.put("wet-walls", card("Wet walls", "ruling", words=["climb"], about="Climbing a wet wall",
                                   s_ruling="- Hard (-20), Core p. 165 checked 2026-12-18"))
        self.put("grey-hands", card("The Grey Hands", "group", aliases=["Grey Hands"], about="A gang of fences",
                                    tied=["the-crooked-mill"], status="active"))
        self.put("brass-key", card("The brass key", "thing", status="Miri has it", about="Opens the mill cellar",
                                   place="The Crooked Mill", words=["key"]))

    def npcs(self):
        return {"hans-muller": {"slug": "hans-muller", "name": "Hans Muller", "place": "The Crooked Mill"},
                "otto": {"slug": "otto", "name": "Otto", "place": "The Hooded Man"},
                "greta": {"slug": "greta", "name": "Greta", "place": "old mill"}}


class Parse(Base):
    def test_a_card_reads(self):
        self.seed()
        cards = WC.load(self.world)
        c = cards["the-crooked-mill"]
        self.assertEqual((c["name"], c["kind"], c["aliases"], c["scene"], c["tied"], c["status"], c["known"]),
                         ("The Crooked Mill", "place", ["Old Mill"], ["Mill Yard"], ["millers-curse", "hans-muller"],
                          "ruined", True))
        self.assertFalse(cards["millers-curse"]["known"])

    def test_readme_template_and_broken_are_skipped(self):
        self.seed()
        self.put("_template", card("<name>", "place"))
        self.put("README", "# World cards\n")
        self.put("broken", "---\nname: No kind\n---\n")
        self.put("odd", card("Odd", "person"))
        said = []
        cards = WC.load(self.world, log=said.append)
        self.assertNotIn("broken", cards)
        self.assertNotIn("odd", cards)
        self.assertNotIn("_template", cards)
        self.assertEqual(len(said), 2)
        self.assertIn("kind", said[0] + said[1])

    def test_the_kit_template_and_readme_follow_the_brief(self):
        for d in ("world", os.path.join("sandbox", "world"), os.path.join("sandbox", "start", "world")):
            path = os.path.join(KIT, d)
            self.assertTrue(os.path.isdir(path), d)
        with open(os.path.join(KIT, "world", "_template.md"), encoding="utf-8") as f:
            t = f.read()
        for key in ("name:", "kind:", "aliases:", "words:", "place:", "scene:", "tied:", "status:", "known:", "source:",
                    "about:", "## What it is", "## Said", "## Truth", "## Ruling", "## Secrets", "## What happened",
                    "## Notes from play (to file)", "## Players know"):
            self.assertIn(key, t)

    def test_the_sandbox_start_cards_are_clean(self):
        for d in (os.path.join("sandbox", "start", "world"), os.path.join("sandbox", "world"), "world"):
            folder = os.path.join(KIT, d)
            npcs = WC.slugs(os.path.join(os.path.dirname(folder), "npcs"))
            said = []
            cards = WC.load(folder, log=said.append)
            self.assertEqual(said, [], d)
            self.assertEqual(WC.lint(cards, npcs), [], d)


class Lint(Base):
    def test_words_with_no_place_never_count(self):
        self.put("x", card("Black Banner", "group", words=["banner"]))
        self.assertIn("its words never count", "\n".join(WC.lint(WC.load(self.world))))

    def test_a_slug_on_both_folders(self):
        self.seed()
        self.put("otto", card("Otto's Inn", "place"))
        self.assertIn("unique across", "\n".join(WC.lint(WC.load(self.world), {"otto", "hans-muller"})))

    def test_a_tie_or_place_to_nothing(self):
        self.put("x", card("X", "thing", tied=["nobody"], place="Nowhere"))
        out = "\n".join(WC.lint(WC.load(self.world)))
        self.assertIn("tied: nobody", out)
        self.assertIn("no place card", out)

    def test_a_clean_seed(self):
        self.seed()
        self.assertEqual(WC.lint(WC.load(self.world), {"hans-muller"}), [])


class Bringing(Base):
    def setUp(self):
        super().setUp()
        self.seed()
        self.rec = WC.Recall(self.world)

    def go(self, texts=(), said=(), scene=None, first=False, extra=(), peek=False):
        return self.rec.block(texts=texts, said=said, scene=scene, first=first, extra=extra, npcs=self.npcs(), peek=peek)

    def test_by_name_and_alias(self):
        r = self.go(["[As Miri] We ask about the Grey Hands."])
        self.assertTrue(r["block"].startswith(WC.HEADER))
        self.assertIn("The Grey Hands (group; active)", r["block"])
        self.assertIn("Card: world\\grey-hands.md", r["block"])
        r = self.go(["Is the old mill far?"])
        self.assertIn("The Crooked Mill", r["block"])

    def test_a_card_the_dms_reply_named_comes_next(self):
        self.rec.heard("The smugglers at the Crooked Mill want you gone.")
        r = self.go(["[As Miri] I leave."])
        self.assertIn("The Crooked Mill", r["block"])
        self.assertEqual(self.go(["nothing"])["block"], "")

    def test_words_only_at_their_place(self):
        said = [("Miri", "Is this place haunted?")]
        self.assertNotIn("Miller's Curse", self.go(["Is this place haunted?"], said)["block"])
        r = self.go(["Is this place haunted?"], said, scene="Mill Yard")
        self.assertIn("The Miller's Curse", r["block"])

    def test_words_are_a_players_own(self):
        r = self.go(["- Table: something climbs the wall"], said=[], scene=None)
        self.assertEqual(r["block"], "")

    def test_a_rulings_words_anywhere(self):
        r = self.go(["[As Miri] I climb the wall."], [("Miri", "I climb the wall.")])
        self.assertIn("Wet walls (ruling)", r["block"])
        self.assertIn("Ruling: Hard (-20)", r["block"])
        self.assertIn(WC.NOT_KNOWN, r["block"])

    def test_arrival_by_scene_list_and_by_name(self):
        r = self.go(scene="Mill Yard")
        self.assertIn("The Crooked Mill (place; ruined)", r["block"])
        self.assertEqual(r["place"], "the-crooked-mill")
        rec = WC.Recall(self.world)
        r = rec.block(scene="the crooked mill!", npcs=self.npcs())
        self.assertEqual(r["place"], "the-crooked-mill")

    def test_arrival_brings_tied_and_its_people(self):
        r = self.go(scene="Mill Yard")
        self.assertIn("The Miller's Curse", r["block"])
        self.assertEqual(r["npcs"], ["greta", "hans-muller"])     # their place, then the tie (already in)

    def test_a_place_named_brings_its_people_too(self):
        r = self.go(["They talk of the Crooked Mill."])
        self.assertEqual(r["place"], None)
        self.assertEqual(r["npcs"], ["greta", "hans-muller"])

    def test_one_step_of_ties_and_no_loop(self):
        r = self.go(["The Grey Hands"])
        self.assertIn("The Crooked Mill", r["block"])               # the gang's tie
        self.assertNotIn("Miller's Curse", r["block"])              # the mill's tie: two steps away
        self.assertEqual(r["npcs"], [])

    def test_the_limit_and_the_also_line(self):
        r = self.go(["Grey Hands, the brass key, the Crooked Mill, Wet walls"])
        lines = r["block"].splitlines()
        self.assertEqual(len([l for l in lines if "| Card: " in l]), 3)
        also = [l for l in lines if l.startswith(WC.ALSO_LEAD)]
        self.assertEqual(len(also), 1)
        self.assertIn("world\\", also[0])
        r = self.go(["nothing new"])                                # the ones left out come next time they are named
        self.assertEqual(r["block"], "")

    def test_once_a_conversation_and_again_when_changed(self):
        self.assertIn("Grey Hands", self.go(["Grey Hands"])["block"])
        self.assertEqual(self.go(["Grey Hands"])["block"], "")
        self.put("grey-hands", card("The Grey Hands", "group", aliases=["Grey Hands"], status="broken"))
        self.assertIn("(group; broken)", self.go(["Grey Hands"])["block"])

    def test_sticky_at_the_place_after_20_prompts(self):
        self.assertIn("The Crooked Mill", self.go(scene="Mill Yard")["block"])
        for _ in range(WC.REHAND_TURNS - 1):
            self.assertEqual(self.go(scene="Mill Yard")["block"], "")
        again = self.go(scene="Mill Yard")
        self.assertIn("The Crooked Mill", again["block"])
        self.assertIn("The Miller's Curse", again["block"])

    def test_a_travel_drop_says_where_the_party_is(self):
        line = ('- Miri (Sable) dropped their token on "Reikland" at the Crooked Mill, 3 miles north of where it stood '
                '(Grey Hands camp).')
        r = self.go([line])
        self.assertEqual(r["place"], "the-crooked-mill")
        r = self.go(["- nothing"], said=[("Miri", "Where is that key?")], scene="Reikland")
        self.assertIn("The brass key", r["block"])                  # the words count: the party is there
        r = self.go(["x"], scene="Mill Yard")
        self.assertEqual(r["place"], "the-crooked-mill")

    def test_the_travel_place_holds_only_on_the_travel_map(self):
        line = '- Miri (Sable) dropped their token on "Reikland" at the Crooked Mill, 3 miles north of where it stood.'
        self.assertEqual(self.go([line], scene="Reikland")["place"], "the-crooked-mill")
        self.assertIsNone(self.go(["x"], scene="Cellar Dungeon")["place"])       # a map with no place card: none
        self.assertEqual(self.go(["x"], scene="Reikland")["place"], "the-crooked-mill")
        self.assertEqual(self.go(["x"])["place"], "the-crooked-mill")           # the table elsewhere

    def test_where_it_stood_is_not_where_it_is(self):
        line = '- Miri (Sable) dropped their token on "Reikland" at the ford, 2 miles east of where it stood (The Crooked Mill).'
        self.assertIsNone(WC.travel_place([line], WC.load(self.world)))

    def test_the_first_prompt_lists_names_and_kept_exchanges_bring_cards(self):
        r = self.go(["[As Miri] Hello"], first=True, extra=["DM (21:40): The Grey Hands wait at the bridge."])
        self.assertIn("The Grey Hands", r["block"].split(WC.NAMES_HEADER.format(rel="world\\"))[0])
        self.assertIn("[World cards on file (world\\)", r["block"])
        self.assertIn("Wet walls (ruling)", r["block"].splitlines()[-1])

    def test_names_list_newest_first_and_the_rest_counted(self):
        now = time.time()
        rec = WC.Recall(self.world)
        for i in range(45):
            self.put(f"p{i:02d}", card(f"Place {i:02d}", "place"), mtime=now + 100 + i)
        line = WC.names_line(WC.load(self.world), "world\\")
        self.assertTrue(line.startswith("Place 44 (place)"))
        self.assertIn("older cards not listed: Grep world\\", line)
        self.assertIsNotNone(rec)

    def test_a_first_prompt_starts_over(self):
        self.go(["Grey Hands"])
        self.assertIn("Grey Hands", self.go(["Grey Hands"], first=True)["block"])

    def test_peek_uses_nothing_up(self):
        self.assertIn("Grey Hands", self.go(["Grey Hands"], peek=True)["block"])
        self.assertIn("Grey Hands", self.go(["Grey Hands"])["block"])

    def test_no_cards_no_block(self):
        rec = WC.Recall(os.path.join(self.tmp, "none"))
        self.assertEqual(rec.block(["Grey Hands"], first=True)["block"], "")


class Summary(Base):
    def test_lore_carries_said_and_truth_and_the_path(self):
        self.seed()
        s = WC.summary(WC.load(self.world)["millers-curse"], "sandbox\\world\\")
        self.assertIn("Said: The drowned miller walks the race at night", s)
        self.assertIn("Truth: Smugglers spread the tale", s)
        self.assertTrue(s.endswith("Card: sandbox\\world\\millers-curse.md"))
        self.assertIn("(lore; The Crooked Mill)", s)

    def test_a_long_one_is_cut_and_keeps_its_path(self):
        self.put("long", card("Long", "place", about="x " * 400, s_what_it_is="- " + "y " * 300))
        s = WC.summary(WC.load(self.world)["long"])
        self.assertLessEqual(len(s), WC.SUMMARY_CHARS)
        self.assertTrue(s.endswith("Card: world\\long.md"))

    def test_it_names_the_sections_it_leaves_out(self):
        # PC run 2 (12-19): asked what a place hides, the DM answered from the summary alone, which showed no Secrets
        self.put("yard", card("The Broken Wheel", "place", s_what_it_is="- A wheelwright's yard",
                              s_secrets="- A cellar under the cart shed", s_players_know="A yard on the street.",
                              s_what_happened=""))
        s = WC.summary(WC.load(self.world)["yard"])
        self.assertNotIn("cellar", s)                  # the summary still carries no secret's text
        self.assertTrue(s.endswith("More on the card: Secrets, Players know | Card: world\\yard.md"), s)

    def test_nothing_more_when_it_shows_everything(self):
        self.seed()
        s = WC.summary(WC.load(self.world)["millers-curse"])
        self.assertNotIn("More on the card", s)

    def test_a_long_one_keeps_what_it_leaves_out_beside_its_path(self):
        self.put("long", card("Long", "place", about="x " * 400, s_what_it_is="- " + "y " * 300, s_secrets="- z"))
        s = WC.summary(WC.load(self.world)["long"])
        self.assertLessEqual(len(s), WC.SUMMARY_CHARS)
        self.assertTrue(s.endswith("More on the card: Secrets | Card: world\\long.md"), s)

    def test_notes_from_play_newest_two(self):
        self.put("n", card("N", "thing") + "## Notes from play (to file)\n- 1: first\n- 2: second\n- 3: third\n")
        s = WC.summary(WC.load(self.world)["n"])
        self.assertIn("Noted in play, to file: 3: third; 2: second", s)


class Known(Base):
    """World cards #114 Build 2 (decision 6): the players' "What we know" journal, from "Players know" only."""

    def secret_cards(self):
        self.put("the-red-door", card("The Red Door", "place", known=True, about="ABOUTWORD inn by the bridge",
                                      s_what_it_is="- WHATWORD an inn", s_secrets="- SECRETWORD a tunnel",
                                      s_what_happened="- NEWSWORD", s_notes_from_play_to_file="- NOTEWORD",
                                      s_players_know="An inn with a red door by the bridge."))
        self.put("the-drowned-bell", card("The Drowned Bell", "lore", known=True, place="The Red Door",
                                          s_said="- SAIDWORD a bell", s_truth="- TRUTHWORD smugglers",
                                          s_players_know="Folk say a bell tolls under the river."))
        self.put("the-iron-seal", card("The Iron Seal", "thing", s_what_it_is="- An iron seal",
                                       s_players_know="An old seal."))                      # not known yet
        self.put("the-red-caps", card("The Red Caps", "group", known=True, s_what_it_is="- A gang"))   # nothing written
        self.put("wading", card("Wading the ford", "ruling", known=True, s_ruling="- RULINGWORD Athletics",
                                s_players_know="Wading a ford in flood: an Athletics test."))
        self.put("a-camp", card("A camp", "place", known=True, s_players_know="A camp in the woods."))

    def test_only_known_cards_with_players_know_and_only_that_text(self):
        self.secret_cards()
        got = WC.known(WC.load(self.world))
        blob = repr(got)
        for word in ("ABOUTWORD", "WHATWORD", "SECRETWORD", "NEWSWORD", "NOTEWORD", "SAIDWORD", "TRUTHWORD",
                     "RULINGWORD", "Iron Seal", "Red Caps", "the-red-door", "world\\"):
            self.assertNotIn(word, blob)
        self.assertEqual([g["name"] for g in got["groups"]], ["Places", "Lore", "Table rulings"])
        self.assertEqual([e["name"] for e in got["groups"][0]["entries"]], ["A camp", "The Red Door"])   # by name
        self.assertEqual(got["groups"][0]["entries"][1], {"name": "The Red Door", "text": "An inn with a red door by the bridge."})
        self.assertEqual(got["groups"][0]["key"], "places")
        self.assertEqual(set(got["groups"][0]), {"key", "name", "entries"})

    def test_public_is_none_unless_known_and_written(self):
        self.secret_cards()
        cards = WC.load(self.world)
        self.assertIsNone(WC.public(cards["the-iron-seal"]))
        self.assertIsNone(WC.public(cards["the-red-caps"]))
        self.assertEqual(set(WC.public(cards["the-drowned-bell"])), {"name", "kind", "text"})

    def test_a_template_placeholder_is_never_shown(self):
        self.put("x", card("X", "place", known=True, s_players_know="<what the party has learned>"))
        self.assertEqual(WC.known(WC.load(self.world))["groups"], [])

    def test_the_rev_changes_only_with_what_players_see(self):
        self.secret_cards()
        rev = WC.known(WC.load(self.world))["rev"]
        self.put("the-iron-seal", card("The Iron Seal", "thing", s_what_it_is="- Changed", s_players_know="An old seal."))
        self.assertEqual(WC.known(WC.load(self.world))["rev"], rev)
        self.put("the-iron-seal", card("The Iron Seal", "thing", known=True, s_players_know="An old seal."))
        got = WC.known(WC.load(self.world))
        self.assertNotEqual(got["rev"], rev)
        self.assertEqual([g["name"] for g in got["groups"]], ["Places", "Things", "Lore", "Table rulings"])

    def test_no_cards_no_groups(self):
        self.assertEqual(WC.known({})["groups"], [])


class Scenes(Base):
    def test_night_date_runs_past_midnight(self):
        t0 = time.mktime((2026, 12, 19, 22, 0, 0, 0, 0, -1))
        self.assertEqual(WC.night_date([t0, t0 + 3600 * 3], now=t0 + 3600 * 3), "2026-12-19")
        self.assertEqual(WC.night_date([t0 - 86400, t0], now=t0 + 60), "2026-12-19")
        self.assertEqual(WC.night_date([], now=t0), "2026-12-19")

    def test_filed_in_order_with_the_clock_and_game_date(self):
        folder = os.path.join(self.tmp, "scenes")
        t = time.mktime((2026, 12, 19, 21, 40, 0, 0, 0, -1))
        self.assertEqual(WC.file_scene(folder, "2026-12-19", "- At the mill.\n- Hans lied about the cellar.", now=t,
                                       game_date="13 Brauzeit 2512 IC"), "ok")
        self.assertEqual(WC.file_scene(folder, "2026-12-19", "Back at the inn.\nMarta wants her debt paid.", now=t + 9000), "ok")
        with open(os.path.join(folder, "2026-12-19.md"), encoding="utf-8") as f:
            text = f.read()
        self.assertIn("## 1. 21:40 \u00b7 13 Brauzeit 2512 IC\nAt the mill.\nHans lied about the cellar.\n", text)
        self.assertIn("## 2. 00:10 +1d\nBack at the inn.", text)      # past midnight: the heading says so (#167)
        es = WC.read_scenes(os.path.join(folder, "2026-12-19.md"))
        self.assertEqual([e["n"] for e in es], [1, 2])
        self.assertAlmostEqual(es[1]["t"], t + 9000, delta=61)          # past midnight, a day on

    def test_a_night_whose_first_summary_comes_after_midnight(self):
        # #167: the night began at 22:00 on the 27th, its first scene ended at 00:20: read back a day early before
        folder = os.path.join(self.tmp, "scenes")
        t = time.mktime((2026, 12, 28, 0, 20, 0, 0, 0, -1))
        self.assertEqual(WC.file_scene(folder, "2026-12-27", "The party crossed the ford.", now=t,
                                       game_date="13 Brauzeit 2512 IC"), "ok")
        self.assertEqual(WC.file_scene(folder, "2026-12-27", "They slept.", now=t + 3600), "ok")
        path = os.path.join(folder, "2026-12-27.md")
        with open(path, encoding="utf-8") as f:
            text = f.read()
        self.assertIn("## 1. 00:20 +1d \u00b7 13 Brauzeit 2512 IC\nThe party crossed the ford.\n", text)
        self.assertIn("## 2. 01:20 +1d\nThey slept.\n", text)
        es = WC.read_scenes(path)
        self.assertEqual([(e["n"], e["hm"], e["game"]) for e in es], [(1, "00:20", "13 Brauzeit 2512 IC"), (2, "01:20", "")])
        self.assertEqual([round(e["t"]) for e in es], [round(t), round(t + 3600)])
        block = WC.tonight_block(folder, "scenes\\", "2026-12-27")        # the DM reads the headings as they are filed
        self.assertIn("## 1. 00:20 +1d \u00b7 13 Brauzeit 2512 IC\nThe party crossed the ford.", block)
        self.assertIn("## 2. 01:20 +1d\nThey slept.", block)

    def test_a_file_from_before_the_dated_headings_reads_as_it_did(self):
        folder = os.path.join(self.tmp, "scenes")
        os.makedirs(folder)
        path = os.path.join(folder, "2026-12-19.md")
        with open(path, "w", encoding="utf-8") as f:
            f.write("# Scene summaries, 2026-12-19\n\n## 1. 21:40\nAt the mill.\n\n## 2. 00:10\nBack at the inn.\n")
        base = time.mktime((2026, 12, 19, 0, 0, 0, 0, 0, -1))
        es = WC.read_scenes(path)
        self.assertEqual([round(e["t"] - base) for e in es], [21 * 3600 + 40 * 60, 86400 + 10 * 60])
        self.assertIn("## 2. 00:10\nBack at the inn.", WC.tonight_block(folder, "scenes\\", "2026-12-19"))
        # the next one filed carries its day, and is read by it
        self.assertEqual(WC.file_scene(folder, "2026-12-19", "To bed.", now=base + 86400 + 3600), "ok")
        es = WC.read_scenes(path)
        self.assertEqual((es[2]["n"], round(es[2]["t"] - base)), (3, 86400 + 3600))
        with open(path, encoding="utf-8") as f:
            self.assertIn("## 3. 01:00 +1d\nTo bed.", f.read())

    def test_too_long_or_empty_is_refused(self):
        folder = os.path.join(self.tmp, "scenes")
        self.assertTrue(WC.file_scene(folder, "2026-12-19", "").startswith("failed: "))
        self.assertIn("two to four", WC.file_scene(folder, "2026-12-19", "\n".join(f"line {i}" for i in range(12))))

    def test_tonight_within_6_kb_oldest_go(self):
        folder = os.path.join(self.tmp, "scenes")
        t = time.mktime((2026, 12, 19, 19, 0, 0, 0, 0, -1))
        for i in range(30):
            WC.file_scene(folder, "2026-12-19", f"Scene {i}: " + "words " * 60, now=t + i * 300)
        b = WC.tonight_block(folder, "scenes\\", "2026-12-19")
        self.assertLessEqual(len(b.encode("utf-8")), WC.TONIGHT_BYTES + 400)
        self.assertIn("older summaries of tonight not shown", b)
        self.assertIn("scenes\\2026-12-19.md", b)
        self.assertIn("Scene 29:", b)
        self.assertNotIn("Scene 0:", b)
        self.assertLess(b.index("Scene 28:"), b.index("Scene 29:"))
        self.assertEqual(WC.tonight_block(folder, "scenes\\", "2026-12-20"), "")

    def test_last_night_pointer(self):
        folder = os.path.join(self.tmp, "scenes")
        WC.file_scene(folder, "2026-12-12", "At the mill.")
        WC.file_scene(folder, "2026-12-15", "At the inn.")
        self.assertIn("scenes\\2026-12-15.md", WC.last_night(folder, "scenes\\", "2026-12-19"))
        self.assertEqual(WC.last_night(folder, "scenes\\", "2026-12-12"), "")

    def test_scribe_head_within_4000_newest_kept(self):
        es = [{"hm": f"{20 + i // 60:02d}:{i % 60:02d}", "text": f"Scene {i} " + "x" * 200} for i in range(40)]
        h = WC.scribe_head(es)
        self.assertLessEqual(len(h), WC.SCRIBE_HEAD_CHARS)
        self.assertIn("Scene 39", h)
        self.assertNotIn("Scene 0 ", h)


class Reminder(unittest.TestCase):
    def test_a_seam_with_no_summary_reminds_once(self):
        w = WC.SceneWatch()
        w.reply()
        w.seam("scene change", 1000)
        line = w.due()
        self.assertIn("the table's map changed", line)
        self.assertIn("[note scene]", line)
        self.assertEqual(w.due(), "")

    def test_never_after_a_summary(self):
        w = WC.SceneWatch()
        w.reply()
        w.summary()
        w.seam("fight end", 1000)
        self.assertEqual(w.due(), "")

    def test_never_while_a_roll_waits(self):
        w = WC.SceneWatch()
        w.reply()
        w.seam("time passed", 1000)
        self.assertEqual(w.due(roll_pending=True), "")
        self.assertIn("game time moved", w.due())

    def test_seams_close_together_are_one(self):
        w = WC.SceneWatch()
        w.reply()
        w.summary()
        w.seam("scene change", 1000)
        w.seam("time passed", 1010)                   # the same reply's hour
        self.assertEqual(w.due(), "")

    def test_a_seam_with_no_scene_since_is_nothing(self):
        w = WC.SceneWatch()
        w.seam("scene change", 1000)
        self.assertEqual(w.due(), "")

    def test_the_summary_after_a_reminder_pays_the_scene_before(self):
        w = WC.SceneWatch()
        w.reply()
        w.seam("scene change", 1000)
        self.assertTrue(w.due())
        w.reply()
        w.summary()                                  # for the scene that ended
        w.reply()
        w.seam("fight end", 2000)                    # this scene has none of its own
        self.assertIn("a fight ended", w.due())

    def test_a_reminder_ignored_then_this_scenes_summary_counts_for_this_scene(self):
        w = WC.SceneWatch()
        w.reply()
        w.seam("scene change", 1000)
        self.assertTrue(w.due())
        w.reply()                                    # the reply to the reminder has no summary
        self.assertEqual(w.due(), "")                # the next prompt
        w.reply()
        w.summary()                                  # this scene's, later
        w.reply()
        w.seam("scene change", 2000)
        self.assertEqual(w.due(), "")                # never after a summary

    def test_a_summary_filed_after_its_seam_counts_for_the_scene_before(self):
        w = WC.SceneWatch()
        w.reply()
        w.seam("scene change", 1000)                 # the map switched before the block was cut
        w.summary()
        self.assertEqual(w.due(), "")
        w.reply()
        w.seam("scene change", 3000)
        self.assertTrue(w.due())

    def test_twenty_replies_in_one_scene(self):
        w = WC.SceneWatch()
        for _ in range(WC.REMIND_REPLIES):
            w.reply()
        self.assertIn("20 replies in this scene", w.due())
        self.assertEqual(w.due(), "")
        w.reply()
        self.assertEqual(w.due(), "")


if __name__ == "__main__":
    unittest.main()
