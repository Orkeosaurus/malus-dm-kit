"""Unit tests for pages.py and the guide's look-ups (guide look-ups #89, Build 1; brief
project-files/briefs/guide-lookups.md, checks 2, 3 and 5). Run in the panel folder:
python -m unittest test_pages -v

- the cap: the guide (dm-kit/CLAUDE.md) at or under GUIDE_CAP (guide room #108), every part at or under 3 KB;
- the list: parts.json, the part files and the guide's "Look-ups" table in step;
- the triggers: each event's line as the code that writes it writes it, and nothing else;
- the bringer: once a conversation, again on a changed file, each event its own part and no other.
"""
import json
import os
import re
import tempfile
import unittest

import pages as P
import watch as W

HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.dirname(HERE)
# guide room #108 (Dustin 2026-12-14, decision 7): the guide's size plus 8 KB, rounded up to the next 1,000. Build 1 set
# 144,000 (was 149,000); Build 2 lowered it to its own size (127,622 bytes) plus 8 KB; Build 3, the "Next to move" list
# (2026-12-19), to its own (125,329) plus 8 KB; Build 4, the second list (2026-12-19), to its own (119,510 with world cards B1) plus 8 KB.
# A build adds one line to the guide and puts its how-to in a part; it
# never trims other text.
GUIDE_CAP = 128_000
PART_CAP = 3_000             # the brief: a part is 3 KB at most
HOW = ("The guide is full: add one line here and put the how-to in a part (dm-kit/guide/); if one line will not fit, "
       "move the next section on 'Next to move' in project-files/briefs/guide-room.md.")


def read(*p):
    with open(os.path.join(KIT, *p), encoding="utf-8") as f:
        return f.read()


def source(*p):
    with open(os.path.join(KIT, *p), encoding="utf-8") as f:
        return f.read()


class TheCap(unittest.TestCase):
    def test_guide_at_or_under_the_cap(self):
        n = len(read("CLAUDE.md").encode("utf-8"))
        self.assertLessEqual(n, GUIDE_CAP, f"dm-kit/CLAUDE.md is {n} bytes, over the {GUIDE_CAP} cap. " + HOW)

    def test_every_part_at_or_under_3_kb(self):
        for p in P.load(KIT):
            if p["file"].startswith("guide/"):
                n = len(read(*p["file"].split("/")).encode("utf-8"))
                self.assertLessEqual(n, PART_CAP, f"{p['file']} is {n} bytes, over {PART_CAP}: cut it in two parts.")


class TheList(unittest.TestCase):
    def setUp(self):
        self.parts = P.load(KIT)
        self.guide = read("CLAUDE.md")
        m = re.search(r"^## Look-ups: read the part first.*?(?=^## )", self.guide, re.S | re.M)
        self.assertIsNotNone(m, "the guide has no \"Look-ups: read the part first\" section")
        self.table = m.group(0)

    def test_parts_json_lists_files_that_exist(self):
        self.assertGreater(len(self.parts), 40)
        for p in self.parts:
            self.assertTrue(os.path.isfile(os.path.join(KIT, *p["file"].split("/"))), p["file"])
            self.assertTrue(p.get("when"), p["file"])
            for e in p.get("event") or []:
                self.assertIn(e, P.EVENTS, p["file"])

    def test_every_part_file_is_in_parts_json(self):
        listed = {p["file"] for p in self.parts}
        for root, _, files in os.walk(os.path.join(KIT, "guide")):
            for f in files:
                if f.endswith(".md"):
                    rel = os.path.relpath(os.path.join(root, f), KIT).replace("\\", "/")
                    self.assertIn(rel, listed, f"{rel} is not in guide/parts.json")
        for f in os.listdir(os.path.join(KIT, "procedures")):
            if f.endswith(".md"):
                self.assertIn("procedures/" + f, listed)

    def test_a_part_starts_with_when(self):
        for p in self.parts:
            if p["file"].startswith("guide/"):
                first = read(*p["file"].split("/")).split("\n", 1)[0]
                self.assertTrue(first.startswith("When: "), p["file"])
                self.assertEqual(first[6:], p["when"], f"{p['file']}: its When line and parts.json differ")

    def test_every_part_is_named_in_the_guide_table(self):
        rows = [l for l in self.table.splitlines() if l.startswith("|")]
        for p in self.parts:
            f = p["file"]
            if f.startswith("procedures/"):
                self.assertTrue(any(f"`{f}`" in r for r in rows), f"{f} is not in the guide's Look-ups table")
                continue
            folder, name = f.rsplit("/", 1)
            self.assertTrue(any(f"`{folder}/`" in r and f"`{name}`" in r for r in rows),
                            f"{f} is not in the guide's Look-ups table (its subject's row names `{folder}/` and `{name}`)")

    def test_every_guide_path_the_guide_names_exists(self):
        for m in re.finditer(r"`(guide/[\w/.-]+)`", self.guide):
            self.assertTrue(os.path.exists(os.path.join(KIT, *m.group(1).rstrip("/").split("/"))), m.group(1))

    def test_each_event_has_a_part_and_brings_at_most_4_kb(self):
        # guide room #108 Build 2 (the brief, "How they arrive"): a fight's start, or a fight handed back still on,
        # brings the fight's running lines together, about 7 KB once a conversation
        big = {"fight_start": 8192, "fight_back": 8192}
        for e in P.EVENTS:
            n = [p["file"] for p in self.parts if e in (p.get("event") or [])]
            self.assertTrue(n, f"{e}: no part")
            size = sum(len(read(*f.split("/")).encode("utf-8")) for f in n)
            self.assertLessEqual(size, big.get(e, 4096), f"{e} brings {n}, {size} bytes")

    def test_a_fights_start_brings_its_running_lines(self):
        """Build 2: what moved out of the guide for a running fight comes with "Combat started" and with a fight
        handed back still on; the round's end with the round counter too."""
        fight = ["guide/fights/tracker.md", "guide/fights/attacks.md", "guide/fights/engaged-advantage.md",
                 "guide/fights/npc-turns.md", "guide/fights/round-end.md"]
        for e in ("fight_start", "fight_back"):
            self.assertEqual(sorted(p["file"] for p in self.parts if e in (p.get("event") or [])), sorted(fight), e)
        self.assertEqual(sorted(p["file"] for p in self.parts if "round_counter" in (p.get("event") or [])),
                         ["guide/fights/round-counter.md", "guide/fights/round-end.md"])
        self.assertEqual([p["file"] for p in self.parts if "round_end" in (p.get("event") or [])], ["guide/fights/round-end.md"])
        self.assertEqual([p["file"] for p in self.parts if "desk_report" in (p.get("event") or [])], ["guide/fights/desk.md"])

    def test_the_guide_points_at_the_fight_parts(self):
        """Build 2: the stubs stay where the moved text was; the start of a fight stays whole."""
        for want in ("`> Combat: start Bandit, Mutant` when the fight breaks out", "your reply there** (the moment steel",
                     "come with that message: `guide/fights/tracker.md`", "`guide/fights/npc-turns.md`",
                     "`guide/fights/round-end.md`, `guide/fights/round-counter.md`", "`guide/fights/desk.md` comes with its report",
                     "- `> Attack: <NPC token> on <target token>", "**Helpless:**", "**The fight brief.**",
                     "Never post the system's XP card"):
            self.assertIn(want, self.guide, want)
        for gone in ("## The round's end", "## Rounds outside a fight", "**Turn sheets.**", "**A foe who flees",
                     "**In a fight code does the sums", "**Engaged is code's", "**The map shows each blow by itself"):
            self.assertNotIn(gone, self.guide, gone)

    def test_next_to_move_parts_come_at_their_moments(self):
        """Guide room's Next to move (Build 3, brief project-files/briefs/guide-room.md): each moved part is tied to the
        call or line that announces its moment, and the guide keeps a stub where the text was."""
        by = {p["file"]: p for p in self.parts}
        ties = {"guide/maps/words-and-map.md": ["Scene Maker/open", "Scene Maker/make", "Scene Maker/cast", "Scene Maker/where"],
                "guide/helper/watches.md": ["DM Helper/watch", "DM Helper/name-door"],
                "guide/tools/token-looks.md": ["Scene Maker/meet", "Scene Maker/disguise", "Scene Maker/faces"]}
        for f, tools in ties.items():
            self.assertEqual(by[f]["tool"], tools, f)
        self.assertIn("Scene Maker/journey", by["guide/maps/travel-maps.md"]["tool"])
        events = {"guide/helper/watches.md": ["watch_set"], "guide/tools/token-looks.md": ["token_looks"],
                  "guide/session/table-care.md": ["ready_check", "huddle_back"]}
        for f, ev in events.items():
            self.assertEqual(by[f]["event"], ev, f)
        self.assertIn("token_looks", by["guide/maps/meet.md"]["event"])
        for want in ("**Words and map agree** (Dustin): people your words put where", "**Watches: your own tripwires.** Set them",
                     "When one trips you get a turn by yourself.", "read `guide/helper/watches.md` before your first `watch`",
                     "  - **The moment:** the party gets a name to call them by", "`guide/tools/token-looks.md`",
                     "for the actions below", "Macro actions a line runs (`hand/do.json`)",
                     "when and how often: `guide/maps/words-and-map.md`",
                     # the world waits while a huddle or check is open: watches still fire then (watch.py), so it stays
                     "While it is open the world waits, the quiet nudge is off", "While it is open the world waits, as in",
                     "- **Huddle.** Before a big talk", "- **Ready check.** Before the session starts",
                     "Never during a\n  fight; the bridge ignores a second one", "`guide/session/table-care.md`",
                     "`guide/maps/travel-maps.md` (with `town` and `journey`)"):
            self.assertIn(want, self.guide, want)
        for gone in ("a crowd is three to six Core \"Human\" tokens", "**Pointing at the map (Dustin).**",
                     "| `area` | `region:", "Common fields: `scene`", "guide/tools/do-lines.md",
                     "**Pictures:** a book person's own art", "**Named book people with no card**",
                     "The world map under the travel maps is a fan map", "Every\n  player gets a popup",
                     "play on from the NPC's last line"):
            self.assertNotIn(gone, self.guide, gone)

    def test_build_4_parts_come_at_their_moments(self):
        """Guide room Build 4 (the second "Next to move" list, brief project-files/briefs/guide-room.md): a loaded
        adventure's course and scene notes, the tools behind door and light lines, the DM Tools table, character themes,
        which books to run from; each tied where code can tell, and the guide keeps a stub where the text was."""
        by = {p["file"]: p for p in self.parts}
        self.assertEqual(by["guide/adventures/running.md"]["event"], ["adventure_list"])
        self.assertEqual(by["guide/adventures/running.md"]["tool"], ["DM Helper/adventure"])
        self.assertEqual(by["guide/adventures/scenes.md"]["event"], ["adventure_scene"])
        self.assertEqual(by["guide/tools/doors-lights.md"]["event"], ["door_failed"])
        for f in ("guide/tools/dm-tools.md", "guide/music/themes.md", "guide/sources/books.md"):
            self.assertIn(f, by)
        self.assertIn("DM Helper/pass", by["guide/records/time.md"]["tool"])
        g = " ".join(self.guide.split())
        for want in ("**Start it** when the party takes its hook", "`guide/adventures/running.md`",
                     "`guide/adventures/scenes.md`", "**Never read boxed text out**", "**Book fights as written**",
                     "**The pack is never shown, quoted or put in a journal.**", "`guide/tools/doors-lights.md`",
                     "Players can't open a locked door", "it is the Scene Maker's `light`",
                     "A PC stopped on a hidden NPC's square is yours to rule", "`guide/tools/dm-tools.md`",
                     "`> Do: DM Tools card {\"title\": \"The Hooded Man\"", "`guide/music/themes.md`",
                     "`guide/sources/books.md`", "Power Behind the Throne is NOT installed", "`guide/records/time.md`",
                     "`guide/session/prep.md`", "Give honest negatives", "**Every NPC has a reason:**"):
            self.assertIn(" ".join(want.split()), g, want)
        for gone in ("**What a pack holds**", "**Scene notes come to you.**", "`create-canvas-elements` with a light",
                     "| Effect on the map (Sequencer, JB2A)", "A PC with two themes answers `pc`",
                     "Edition matters: Ashes of Middenheim", "**Cost of living:**", "For each likely NPC: what they know",
                     "**Set pieces.**", "`grep -n -i \"bogenhafen\"`"):
            self.assertNotIn(" ".join(gone.split()), g, gone)

    def test_words_lists_are_short_and_plain(self):
        for p in self.parts:
            words = p.get("words")
            if words is None:
                continue
            self.assertTrue(p["file"].startswith("guide/"), p["file"])
            self.assertTrue(0 < len(words) <= P.MAX_WORDS, f"{p['file']}: {len(words)} words")
            for w in words:
                self.assertTrue(isinstance(w, str) and w.strip() and w.count("{pc}") <= 1, (p["file"], w))
                self.assertNotRegex(w, r"[^\w '{}]", (p["file"], w))


class TheTriggers(unittest.TestCase):
    """Each event's line, as the code that writes it writes it."""

    def test_travel_drop_from_watch(self):
        last = {"pc": "Miri", "by": "Sable", "map": "The Reikland", "at": "Weissbruck", "from": "Altdorf",
                "fromW": [0, 0], "toW": [3, 4], "mpp": 5}
        line = "- " + W.travel_line(last, last)
        self.assertEqual(P.events_in([W.HEADER + "\n" + line]), ["travel_drop"])
        gm = "- " + W.travel_line(dict(last, gm=True), dict(last, gm=True))
        self.assertEqual(P.events_in([gm]), ["travel_drop"])

    def test_an_ordinary_move_is_no_travel(self):
        self.assertEqual(P.events_in(["- Miri (Sable) walked 34 yd: in \"Market square\" -> near \"Chandlery door\"."]), [])

    def test_lights_lines_as_lights_engine_writes_them(self):
        js = source("voice", "foundry-module", "malus-narrator", "lights-engine.js")
        for frag in ("began to gutter ${when}: ${dur(ev.left)} left now; the flame flickers low on the map.",
                     '"faded" : S.oil ? "ran dry" : "burnt out"', '"its light is gone" : "the token is dark"'):
            self.assertIn(frag, js, "lights-engine.js eventLine changed: update pages.TRIGGERS")
        low = "- Miri's torch began to gutter at 21:40: 10 min left now; the flame flickers low on the map. Say it in the story."
        out = "- Gundrik's lantern ran dry at 22:05, 15 min before now; the token is dark. Say it in the story."
        down = "- The candle Miri set down burnt out at 21:00; its light is gone. Say it in the story."
        self.assertEqual(P.events_in([low]), ["light_low"])
        self.assertEqual(P.events_in([out]), ["light_out"])
        self.assertEqual(P.events_in([down]), ["light_out"])
        self.assertEqual(P.events_in([low + "\n" + out]), ["light_low", "light_out"])

    def test_wages_lines_as_the_dm_helper_writes_them(self):
        js = source("foundry", "dm-helper.js")
        for frag in ("Wages: payday tomorrow. ", ") is owed ${coin(o)} today, ", " was not paid on "):
            self.assertIn(frag, js, "dm-helper.js wageDay changed: update pages.TRIGGERS")
        for line in ("- Wages: payday tomorrow. Hans (h1) will be owed 1 GC 4 SS.",
                     "- Wages: Hans (h1) is owed 1 GC 4 SS today, 8 Brauzeit 2512 (8 days at 3 SS).",
                     "- Wages: Hans (h1) was not paid on 8 Brauzeit 2512: 1 GC still owed, missed payday 1. Dustin's table rule"):
            self.assertEqual(P.events_in([line]), ["payday"], line)
        self.assertEqual(P.events_in(["- Wages: Hans (h1) paid 3 SS by Miri."]), [])

    def test_world_lines_as_the_world_engine_writes_them(self):
        js = source("voice", "foundry-module", "malus-narrator", "world-engine.js")
        for frag in ("`World news (${e.id}, ", "`World, coming in ${k} day", "`World, today, here (${e.id}): `",
                     "`On this day in ${e.when.y}: `", "`Holy day, ${when}: ",
                     "`Holy days gone by in these ${to - from} days: "):
            self.assertIn(frag, js, "world-engine.js changed: update pages.TRIGGERS")
        for line in ('- World news (e-12, 9 days old, from 140 miles north): People say: "..."',
                     "- World, coming in 2 days, 12 miles north-east at Ubersreik (e-3): ...",
                     "- World, today, here (e-4): ...", "- On this day in 2502: ...",
                     "- Holy day, in 3 days: Pie Week (1 to 8 Erntezeit; Halflings, many humans join in): baking and eating. [2e p. 174]",
                     "Holy day, today: Keg End, Grungni's day (33 Vorhexen; Dwarfs): ...",
                     "Holy days gone by in these 50 days: Pie Week."):
            self.assertEqual(P.events_in([line]), ["world_news"], line)

    def test_fear_lines_as_psych_writes_them(self):
        """psych-engine.js startLine and combatPart, psych.js dmText (tools/test/psych-engine.test.mjs holds the words)."""
        for line in ("[Roll made in Foundry] Combat started, round 1. Initiative order: Troll, Miri. It is Troll's turn. "
                     "Fear and Terror, started by code: Fear 2, Troll: Miri tests Cool.",
                     "[Fear and Terror, from the DM Helper: Miri overcame the Fear of Troll at once. Already done by code: "
                     "don't apply any of it again. Nobody typed this.]",
                     "- Do: fear 2, Troll: Fear 2, Troll: Miri tests Cool; Lambert not tested (no player of theirs in the game).",
                     "- Terror 3, the thing in the well: nobody to test."):
            self.assertIn("fear", P.events_in([line]), line)
            self.assertEqual([e for e in P.events_in([line]) if e != "fight_start"], ["fear"], line)
        self.assertEqual(P.events_in(["Miri has Fear 2, Troll: 1 of 2 SL"]), [])

    def test_tainted_line_as_corruption_writes_it(self):
        """corruption-engine.js taintedLine (#92; tools/test/corruption-engine.test.mjs holds the words)."""
        js = source("voice", "foundry-module", "malus-narrator", "corruption-engine.js")
        self.assertIn("[Fight's end, from the DM Helper: Tainted: ${list}.", js, "corruption-engine.js changed: update pages.TRIGGERS")
        line = ("[Fight's end, from the DM Helper: Tainted: Mutant 1 and Mutant 2 (Corruption, Minor). Gundrik traded melee "
                "blows with Mutant 1. Lambert: no contact. Nothing was started by code. Nobody typed this.]")
        self.assertEqual(P.events_in([line]), ["tainted"])
        self.assertEqual(P.events_in(["[Corruption, from the DM Helper: Minor, the shard (Endurance): Miri passed (+1 SL), none."]), [])

    def test_grudge_lines_as_grudges_writes_them(self):
        """A Dwarf's Book of Grudges: grudges.js's line, and what is open in the DM Helper's status."""
        js = [source("voice", "foundry-module", "malus-narrator", f) for f in ("grudges.js", "grudges-engine.js")]
        self.assertIn("`[Book of Grudges, from the DM Helper: ${text}", js[0], "grudges.js changed: update pages.TRIGGERS")
        self.assertIn("`Book of Grudges (yours alone): ${", js[1], "grudges-engine.js changed: update pages.TRIGGERS")
        self.assertEqual(P.events_in(["[Book of Grudges, from the DM Helper: Gundrik's player wrote a new Grudge: against Otto, \"x\"."]), ["grudge"])
        self.assertEqual(P.events_in(["Combat: none.\nBook of Grudges (yours alone): Gundrik bears 1: against Otto, \"x\"."]), ["grudge"])
        self.assertEqual(P.events_in(["He opens his Book of Grudges (yours alone): and writes."]), [])

    def test_mail_lines_as_code_writes_them(self):
        """Slow mail (#183): mail.js's line when a letter comes, handouts.py's for a player's Send, do_lines' fact."""
        js = source("voice", "foundry-module", "malus-narrator", "mail.js")
        self.assertIn("const head = `Mail (the DM's alone): ${r.id}", js, "mail.js changed: update pages.TRIGGERS")
        import handouts as HO
        state = {"papers": {"letter-miri-1": {"holder": "Miri"}}}
        h = {"title": "Letter to Otto", "letter": {"by": "Miri", "to": "Otto", "at": "Altdorf"}}
        asked = HO.ask_send(state, "letter-miri-1", "Miri", {"letter-miri-1": h}, "Sable")[1][0]
        for line in ('- Mail (the DM\'s alone): m1 "Letter to Otto" from Miri reaches Otto in Altdorf on 3 Nachexen.', asked,
                     '- Your line "> Do: DM Helper mail {"op": "send"}": Sent: m1 "Letter to Otto".'):
            self.assertEqual(P.events_in([line]), ["mail"], line)
        self.assertEqual(P.events_in(["Mail came this morning, says the innkeeper."]), [])

    def test_drinking_lines_as_drunk_writes_them(self):
        """Drunk mode (#182): drunk.js's line to the DM, and do_lines' fact for "> Do: drink"."""
        js = source("voice", "foundry-module", "malus-narrator", "drunk.js")
        self.assertIn("`[Drinking, from the DM Helper: ${text}", js, "drunk.js changed: update pages.TRIGGERS")
        for line in ("[Drinking, from the DM Helper: Gundrik, ale: Consume Alcohol 88 against 40, -4 SL, failed. Nobody typed this.]",
                     '- Your line "> Do: drink Gundrik, ale": Consume Alcohol Test for Gundrik (ale, Challenging (+0)), owed.'):
            self.assertEqual(P.events_in([line]), ["drinking"], line)
        self.assertEqual(P.events_in(["Miri says [Drinking, from the DM Helper: is not hers to write"]), [])

    def test_infection_and_sickness_lines_as_sick_writes_them(self):
        """sick-engine.js fightEndText and sick.js's dawn lines (#94 B2; tools/test/sick-*.test.mjs hold the words)."""
        js = source("voice", "foundry-module", "malus-narrator", "sick-engine.js")
        self.assertIn("""export const FIGHT_TAG = "[Fight's end, from the DM Helper: ";""", js, "sick-engine.js changed: update pages.TRIGGERS")
        self.assertIn("`Infection: ${l}.`", js)
        self.assertIn("`Disease: ${diseaseTraitLine(d)}.`", js)
        hands = source("voice", "foundry-module", "malus-narrator", "sick.js")
        self.assertIn("Sickness and injuries", hands, "sick.js changed: update pages.TRIGGERS")
        self.assertEqual(P.events_in(["[Fight's end, from the DM Helper: Infection: Miri, a Critical Wound: owes a Very Easy (+60) "
                                      "Endurance Test, open in their player's window; a fail adds Minor Infection.]"]), ["infection"])
        self.assertEqual(P.events_in(["[Fight's end, from the DM Helper: Disease: Giant Rat has the Disease trait and wounded Miri.]"]), ["infection"])
        for line in ("Sickness and injuries at dawn (12 Sigmarzeit): Miri: Ratte Fever, 3 days left.",
                     "- Sickness and injuries: Ada: Galloping Trots, 2 hours left.",
                     '- Your line "> Do: disease Gundrik, Ratte Fever, days -2": Gundrik\'s Ratte Fever: 6 to 4 days left.'):
            self.assertEqual(P.events_in([line]), ["sickness"], line)
        self.assertEqual(P.events_in(["Miri says she fears sickness and injuries on the road"]), [])
        self.assertIn('return out.length ? `Carrying (count it in a test it bears on;', hands, "sick.js changed: update pages.TRIGGERS")
        self.assertIn("the Endurance Test, ${E.DIFF_TEXT[b.difficulty]}", hands)
        self.assertEqual(P.events_in(["Carrying (count it in a test it bears on; say \"counted: <injury> <penalty>\" in the roll's turn): "
                                      "Lambert: Torn Muscle (Minor), 19 days left."]), ["carrying"])
        self.assertEqual(P.events_in(["Broken Bone (Minor), Endurance Test at its end (95 against 60, -3 SL, failed): it has healed badly"]), ["carrying"])
        self.assertEqual(P.events_in(["Miri is carrying a torn muscle"]), [])
        self.assertEqual(P.events_in(["[Fight's end, from the DM Helper: Tainted: Mutant 1 (Corruption, Minor)."]), ["tainted"])

    def test_surprise_lines_as_code_writes_them(self):
        """Issue #124: do.js's fact for "> Do: condition <token>, Surprised" (the do lines' fact line), a foe's turn sheet
        (npc-rules.js allowance) and the digest's line for a Condition someone else set (watch.py) bring
        guide/fights/surprise.md; the lines that say it is over bring nothing."""
        self.assertIn("is Surprised (Core p. 169)", source("voice", "foundry-module", "malus-narrator", "do.js"),
                      "do.js changed: update pages.TRIGGERS")
        self.assertIn('"Surprised: no Move and no Action this Turn (p. 169)"',
                      source("voice", "foundry-module", "malus-narrator", "npc-rules.js"), "npc-rules.js changed: update pages.TRIGGERS")
        digest = W.render_digest([{"kind": "condition", "t": 1.0, "actor": "Gundrik Gimlisnev (Tutorial)", "actorId": "g",
                                   "pc": True, "name": "Surprised", "added": True}])
        for line in ('- Your line "> Do: condition Gundrik Gimlisnev (Tutorial), Surprised": Gundrik Gimlisnev (Tutorial) is '
                     'Surprised (Core p. 169).',
                     "Bandit 2: Wounds 10/10, Adv 0. No Move. Surprised: no Move and no Action this Turn (p. 169). Engaged with: nobody.",
                     digest):
            self.assertIn("surprise", P.events_in([line]), line)
            self.assertEqual([e for e in P.events_in([line]) if e != "fight_start"], ["surprise"], line)
        for line in ("[Fight, from the DM Helper.] Bandit 1 attacked Gundrik (Club): 34 against 80. Hit. Gundrik is no longer Surprised.",
                     "[Round end, from the DM Helper: round 1 over. Gundrik Gimlisnev (Tutorial) no longer Surprised. Already done by code.]",
                     "- Gundrik Gimlisnev (Tutorial) no longer Surprised.",
                     '- Your line "> Do: condition Bandit 2, Prone": ok.'):
            self.assertNotIn("surprise", P.events_in([line]), line)
        part = [p for p in P.load(KIT) if p["file"] == "guide/fights/surprise.md"][0]
        self.assertEqual(part["event"], ["surprise"])
        self.assertIn("`> Combat: start Bandit, Mutant` when the fight breaks out (work out Surprise first: "
                      "`guide/fights/surprise.md`)", read("CLAUDE.md"))

    def test_mount_fight_lines_as_mount_engine_writes_them(self):
        """mount-engine.js F: the lines of a mounted pair in a fight and Scene Maker's mounted cast (mounts #111 Build 2)."""
        js = source("voice", "foundry-module", "malus-narrator", "mount-engine.js")
        for bit in ("Ridden mounts take no line of their own: ", "takes no line on the tracker: ", "came off the tracker: ",
                    "is thrown from ${mount} (${why}): ", "is Broken ${n} under ", "${rider} rides ${mount}"):
            self.assertIn(bit, js, "mount-engine.js changed: update pages.TRIGGERS")
        self.assertIn("` Mounted: ${said.join", source("foundry", "scene-maker.js"), "scene-maker.js changed: update pages.TRIGGERS")
        for line in ("Combat started. Ridden mounts take no line of their own: Horse acts on Miri's turn.",
                     "- Horse takes no line on the tracker: Miri rides it, and it acts on Miri's turn",
                     "- Goblin is thrown from Giant Wolf (its mount is dead): a fall of 2 yards, rolled",
                     "- Horse is Broken 2 under Miri: their panel offers Calm",
                     "1x Goblin, hidden: Goblin [abc] 4 yd north Mounted: Goblin rides Giant Wolf (four-legged hit table)"):
            self.assertIn("mount_fight", P.events_in([line]), line)
        self.assertEqual(P.events_in(["- Miri got on Miri's Riding Horse."]), [])
        part = [p for p in P.load(KIT) if p["file"] == "guide/mounts/fights.md"][0]
        self.assertIn("mount_fight", part["event"])

    def test_world_card_and_scene_lines_as_world_cards_writes_them(self):
        """world_cards.HEADER, NAMES_HEADER, REMIND and REMIND_LONG bring their parts (world cards #114)."""
        import world_cards as WC
        self.assertEqual(P.events_in([WC.HEADER + "\nThe Old Toll Inn (place; standing)"]), ["world_card"])
        self.assertEqual(P.events_in([WC.NAMES_HEADER.format(rel="world\\") + "\nThe Old Toll Inn"]), ["world_card"])
        import active as AC
        self.assertEqual(P.events_in([AC.HEADER + "\nWhere the party is (The Old Toll Inn):"]), ["world_card"])
        self.assertEqual(P.events_in([WC.REMIND.format(why="a fight ended")]), ["scene_seam"])
        self.assertEqual(P.events_in([WC.REMIND_LONG.format(n=20)]), ["scene_seam"])
        self.assertEqual(P.events_in(["Miri says the world cards are on the table; a scene summary, please"]), [])
        for e, f in (("world_card", "guide/records/world-cards.md"), ("scene_seam", "guide/records/scenes.md")):
            self.assertEqual([p["file"] for p in P.load(KIT) if e in (p.get("event") or [])], [f])

    def test_mount_lines_as_mount_engine_writes_them(self):
        """mount-engine.js L.paid and L.digestLeft, the digest lines of a mount bought or left outside (mounts #111)."""
        js = source("voice", "foundry-module", "malus-narrator", "mount-engine.js")
        self.assertIn("is theirs: \"${animal}\" was made from the ${from} sheet", js, "mount-engine.js changed: update pages.TRIGGERS")
        self.assertIn("went onto a map indoors or underground, where no mount goes.", js, "mount-engine.js changed: update pages.TRIGGERS")
        self.assertEqual(P.events_in(['- Miri\'s Riding Horse is theirs: "Miri\'s Riding Horse" was made from the Enemy in Shadows Companion sheet, '
                                      'owned by their player, linked to Miri\'s sheet (not mounted).']), ["mount"])
        self.assertEqual(P.events_in(["- Miri's Riding Horse (Miri's) waits outside The Field: Miri went onto a map indoors or underground, "
                                      "where no mount goes."]), ["mount"])
        self.assertEqual(P.events_in(["Miri says the horse is theirs now"]), [])
        riding = [p for p in P.load(KIT) if p["file"] == "guide/mounts/riding.md"][0]
        self.assertIn("mount", riding["event"])

    def test_skycraft_lines_as_sky_engine_writes_them(self):
        """sky-engine.js S: a skycraft bought, flown, hit, out of coal, or a crew cast (mounts #111 Build 3)."""
        js = source("voice", "foundry-module", "malus-narrator", "sky-engine.js")
        for bit in ("was made from the Dwarfs sheet, owned by their player", " took off in ${craft}: ${yd(yards)} up",
                    " failed the take-off Test for ", " failed the landing Test for ", " failed the burst Test for ",
                    "Aboard ${craft}: ${names.join(\", \")}${pilot ? ` (${pilot} its pilot)`",
                    "Nobody aboard has advances in Sail (Skycraft)", "A Critical on ${craft} while it flies ",
                    " has about an hour of coal left", " is out of coal: it must come down"):
            self.assertIn(bit, js, "sky-engine.js changed: update pages.TRIGGERS")
        for line in ("- Gundrik's Gyrocopter is theirs: \"Gundrik's Gyrocopter\" was made from the Dwarfs sheet, owned by their "
                     "player, Gundrik its pilot. It stands beside Gundrik.",
                     "- Gundrik took off in Gyrocopter: 10 yards up, coal for 8 hours from now.",
                     "- Dwarf Engineer failed the landing Test for Gyrocopter: it is still in the air.",
                     "1x Gyrocopter, hidden: Gyrocopter [abc] 4 yd north Crew: Aboard Gyrocopter: Dwarf Engineer (Dwarf Engineer its pilot).",
                     "- A Critical on War Balloon while it flies 30 yards up: the Dwarfs book says it drops suddenly",
                     "- Gyrocopter is out of coal: it must come down now; how it comes down is the DM's to tell."):
            self.assertEqual(P.events_in([line]), ["skycraft"], line)
        self.assertEqual(P.events_in(["[As Gundrik] I take off in the gyrocopter"]), [])
        part = [p for p in P.load(KIT) if p["file"] == "guide/mounts/skycraft.md"][0]
        self.assertIn("skycraft", part["event"])

    def test_flying_lines_as_the_module_writes_them(self):
        """sky-engine.js S, mount-engine.js F and L, npc-rules.js: somebody flies who is no craft (flying mounts #214)."""
        for name, bits in (("sky-engine.js", (' is ${yd(yards)} up${alone ? "" : ", its rider with it"}.', " and cannot fly: ${why}. How far it falls is yours",
                                              " falls from ${mount} (${why}), ${yd(yards)} up.", "'s Flight ends within a Round, and ")),
                           ("mount-engine.js", (" bolted ${yd(yards)}${up > 0 ? ` through the air, ", "`By air, ${miles} miles in a straight line (",
                                                " was made from ${from}, ${trained}, owned")),
                           ("npc-rules.js", ("flies as its Move over obstacles and people",))):
            js = source("voice", "foundry-module", "malus-narrator", name)
            for bit in bits:
                self.assertIn(bit, js, name + " changed: update pages.TRIGGERS")
        for line in ("- Miri's Griffon is 30 yards up, its rider with it.",
                     "- Lambert is 10 yards up.",
                     "- Miri's Griffon is 30 yards up with Miri on its back and cannot fly: it is Unconscious. How far it falls is yours "
                     "(Core p. 339): \"> Do: falls Miri's Griffon, <N> yards\"",
                     "- Miri falls from Miri's Griffon (Stunned in the saddle), 30 yards up. Miri's Griffon is still in the air, riderless.",
                     "- Lambert's Flight ends within a Round, and Lambert is 12 yards up. Land before it does.",
                     "- Old Beak bolted 80 yards through the air, 20 yards up, away from Bandit, carrying Miri.",
                     "- By air, 80 miles in a straight line (the region map's own distance, not the road's). Miri on Snow (Move 8): 8 miles an hour",
                     "Griffon (hidden) Flight 80: flies as its Move over obstacles and people, and may Charge so (p. 339)"):
            self.assertEqual(P.events_in([line]), ["flying"], line)
        for line in ("- Gyrocopter is 30 yards up now.", "[As Miri] the ledge is 10 yards up.  I climb", "- Mina's Destrier bolted 24 yards away from Troll, riderless."):
            self.assertNotIn("flying", P.events_in([line]), line)
        for line in ("- Miri's Griffon is theirs: \"Old Beak\" was made from Old Beak on the map, its Wounds and Conditions kept, Trained (Broken, "
                     "Mount), owned by their player, where it stood. How it came: reared from the egg.",
                     "- Miri's Pegasus is theirs: \"Snow\" was made from the Core Rulebook sheet, Trained (Broken, Mount, War), owned by their player. "
                     "How it came: a gift of the Elves."):
            self.assertEqual(P.events_in([line]), ["mount"], line)
        part = [p for p in P.load(KIT) if p["file"] == "guide/mounts/flying.md"][0]
        self.assertIn("flying", part["event"])

    def test_air_fight_lines_as_air_fight_engine_writes_them(self):
        """air-fight-engine.js S: an airship or a War Balloon in a fight (airship journeys #148 Build 2)."""
        js = source("voice", "foundry-module", "malus-narrator", "air-fight-engine.js")
        for bit in ("It strikes ${v}'s ${part} (${rolled ? `1d100 = ${d100}` : `the dice reversed, ${d100}`}, from ",
                    "A Critical on ${v}'s Hull (", "A Critical on ${v}'s Deck", "A Critical on ${v}'s Engine (",
                    " is at 0 Wounds: every hit on her from now on is a Critical", " the coal in ${v}'s hull alight: ${fire(n)}",
                    "${v}'s ${part} burns: ${fire(n)}", "${v} burns: ${s(wounds, \"Wound\")} off her (", "Fire Intensity, ${part} (",
                    "Dodge Test to get clear of the Blast on the deck",
                    " takes a Challenging (+0) Dexterity Test or goes overboard"):
            self.assertIn(bit, js, "air-fight-engine.js changed: update pages.TRIGGERS")
        for line in ("- It strikes Skyship's balloon (the dice reversed, 50, from the side).",
                     "A Critical on Skyship's Engine (1 now): she is a quarter slower for each",
                     "Skyship is at 0 Wounds: every hit on her from now on is a Critical on the part it strikes.",
                     "Flaming Bolt sets the coal in Skyship's hull alight: 5 Ablaze.",
                     "Skyship's deck burns: 3 Ablaze.",
                     "Skyship burns: 4 Wounds off her (16 of 20), 4 Enc of coal gone (26 left).",
                     "Fire Intensity, hull (6): it burns hotter by 3, 7 Ablaze now.",
                     "Gundrik owes a Challenging (+0) Dodge Test to get clear of the Blast on the deck: failed, its 9 damage lands by code.",
                     "ok: Skyship strikes: everyone aboard takes a Challenging (+0) Dexterity Test or goes overboard, a fall of 20 yards."):
            self.assertIn("air_fight", P.events_in([line]), line)
        self.assertEqual(P.events_in(["[As Gundrik] I shoot at the airship's balloon"]), [])
        part = [p for p in P.load(KIT) if p["file"] == "guide/mounts/air-fights.md"][0]
        self.assertEqual(part["event"], ["air_fight"])

    def test_vehicle_lines_as_vehicle_drive_writes_them(self):
        """vehicle-drive.js S and vehicle-road.js plan: a cart, wagon or coach bought, hitched, driven, left outside, cast
        with its people, or on a journey (driven vehicles #131 Build 1)."""
        js = source("voice", "foundry-module", "malus-narrator", "vehicle-drive.js")
        for bit in ("The player hitches led animals, boards and takes the reins on their panel.", "went onto a map indoors or underground, where no vehicle goes.",
                    "took the reins of ${v}", "hitched ${a} to ${v}", "Aboard ${v}: ${list(names) || \"nobody\"}${driver ? ` (${driver} drives)`",
                    "drove ${v} ${r1(yards)} yards, a ", "failed the Drive Test"):
            self.assertIn(bit, js, "vehicle-drive.js changed: update pages.TRIGGERS")
        self.assertIn("the pace at Move ${j.move}", source("voice", "foundry-module", "malus-narrator", "vehicle-road.js"))
        for line in ("- Gundrik's Light Wagon is theirs: \"Gundrik's Light Wagon\" was made from the Enemy in Shadows Companion sheet, "
                     "owned by their player. The player hitches led animals, boards and takes the reins on their panel.",
                     "- Gundrik's Cart (Gundrik's) waits outside The Field with its team: Gundrik went onto a map indoors or underground, where no vehicle goes.",
                     "- Miri took the reins of Light Wagon.", "- Gundrik hitched Dobbin to Light Wagon (1 of the 2 it needs to move).",
                     "Aboard Coach: Coachman and Guard (Coachman drives).",
                     "- Miri drove Light Wagon 20 yards, a Run: their Move and Action for the Round (table rule).",
                     "- Miri failed the Drive Test (-2 SL), driving Cart with no training: what goes wrong is yours",
                     "By Gundrik's Cart: Dobbin sets the pace at Move 5, 5 miles an hour at a walk; in harness: Dobbin"):
            self.assertEqual(P.events_in([line]), ["vehicle"], line)
        self.assertEqual(P.events_in(["[As Miri] I drive the wagon into the yard and hitch it to the post"]), [])
        self.assertEqual([p["file"] for p in P.load(KIT) if "vehicle" in (p.get("event") or [])], ["guide/vehicles/driving.md"])

    def test_a_wreck_as_vehicle_wreck_engine_writes_it(self):
        """vehicle-wreck-engine.js L and vehicle-engine.js vehicleCrit: a cart, wagon or coach in a fight (#131 Build 2)."""
        js = source("voice", "foundry-module", "malus-narrator", "vehicle-wreck-engine.js")
        for bit in ("${v} is Out of Control (${why})", "Vehicle Mishap (rolled ${roll}): ${name}.", ": ${skill} against ${t}'s Dodge.", 'skill = "Drive"',
                    "is Broken: it goes nowhere until it is mended", "Crashes: it goes nowhere until it is mended", "Drive Test to keep ${v} on the road",
                    "does no appreciable Damage to ${v}", "it strikes ${v}, their cover (Up in Arms)"):
            self.assertIn(bit, js, "vehicle-wreck-engine.js changed: update pages.TRIGGERS")
        self.assertIn("a vehicle takes no Critical Wound.${done", source("voice", "foundry-module", "malus-narrator", "vehicle-engine.js"))
        for line in ("Coach is Out of Control (its harness is cut): nobody steers it, slows it or speeds it up.",
                     "Vehicle Mishap (rolled 63): Damaged. Coach is Damaged: a walk at most until someone mends it (it is on its sheet).",
                     "Otto drives Coach at Goblin, 12 yards: Drive against Goblin's Dodge. Coach runs Goblin down for 13 Damage.",
                     "A Critical on Coach: a vehicle takes no Critical Wound. A wheel of Coach breaks: it goes nowhere until it is mended.",
                     "Hit, vehicle: no Damage. Bow does no appreciable Damage to Coach (table rule: bullets, arrows and bolts leave the wood of a land vehicle as it was).",
                     "Miss: the shot failed. Missed Rider by a hair: it strikes Coach, their cover (Up in Arms)."):
            self.assertEqual(P.events_in([line]), ["wreck"], line)
        for line in ("[As Miri] I try to keep the coach on the road", "A Critical on Coach: a vehicle takes no Critical Wound."):
            self.assertEqual(P.events_in([line]), [], line)
        self.assertEqual([p["file"] for p in P.load(KIT) if "wreck" in (p.get("event") or [])], ["guide/vehicles/wrecks.md"])

    def test_a_river_boat_as_boat_engine_writes_it(self):
        """boat-engine.js B: a river boat bought, taken in hand, cast, on a journey; and what harms her (#131 Build 3)."""
        js = source("voice", "foundry-module", "malus-narrator", "boat-engine.js")
        for bit in ("was made from the ${PACK_TITLE} sheet with the Death on the Reik Companion's numbers", "took the ${WORK[how]} of ${v}", 'WORK = { sail: "tiller", oars: "oars" }', "has her in hand)`",
                    "yards: their Move for the Round (table rule).", '" is the deck of ${v}: the marker at the tiller ', "failed the Boat Handling Test (", '"under sail" : "at the oars"}: Move ${move}',
                    "By a hired barge (Move ", ": the river has something for ", "Damage to her hull, ", "is hard aground: a dead stop.", "is holed and fills: ", "is going down (${fill} of ${t}): ",
                    "goes down.${", " What was in her ", "is in the water and owes a Swim Test.", "is in the water and cannot swim", "heels over and takes on water: ", "Ablaze in the ${part}. Each Round's end she takes ",
                    "It is on her sheet with its own words."):
            self.assertIn(bit, js, "boat-engine.js changed: update pages.TRIGGERS")
        for line in ("- Gundrik's Row Boat is theirs: \"Gundrik's Row Boat\" was made from the Sea of Claws sheet with the Death on the Reik Companion's numbers, owned by their player.",
                     "- Gundrik took the oars of Otter.", "- Miri took the tiller of Berta (no Sail: no Boat Handling Test but by Agility).", "Aboard Ferry: Boatman and Mate (Boatman has her in hand).",
                     "- Gundrik rowed Otter 6 yards: their Move for the Round (table rule).", "\"The deck\" is the deck of Berta: the marker at the tiller is the boat herself.",
                     "Lambert failed the Boat Handling Test (-2 SL) on Pike: what goes wrong is yours", "By Swift, under sail: Move 6, 4.2 miles an hour up the river before the wind.",
                     "By a hired barge (Move 8, Core p. 262), her own crew at the tiller", "Skipper failed the Test (-2 SL): the river has something for Swift. Pick what fits"):
            self.assertEqual(P.events_in([line]), ["boat"], line)
        for line in ("Otter and rocks: Otter takes 15 Damage to her hull, 12 Wounds: 0 of 10 left.", "Otter is hard aground: a dead stop.", "- Otter is holed and fills: each Round adds",
                     "- Otter is going down (34 of 35): at this Round's end.", "- Otter goes down. In the water: Gundrik and Lambert. What was in her sinks or floats as you say.",
                     "- Gundrik jumped off Otter into the water. Gundrik is in the water and owes a Swim Test.", "Swift heels over and takes on water: she is righted by",
                     "Otter burns: 2 Ablaze in the hull. Each Round's end she takes a Wound for each", "A Critical on Berta, hull: Sprung plank. It is on her sheet with its own words."):
            self.assertEqual(P.events_in([line]), ["boat_trouble"], line)
        for line in ("[As Gundrik] I take the oars and we go down the river before the wind", "[As Miri] is the ship going down?", "A Critical on Coach: a vehicle takes no Critical Wound."):
            self.assertEqual(P.events_in([line]), [], line)
        for event, file in (("boat", "river-boats.md"), ("boat_trouble", "on-the-water.md")):
            self.assertEqual([p["file"] for p in P.load(KIT) if event in (p.get("event") or [])], [f"guide/vehicles/{file}"])

    def test_a_blow_at_a_vehicle_as_the_fight_code_writes_it(self):
        """vehicle-engine.js blowAt's reasons in fight-words.js's line, and a pilot's defence (#129)."""
        js = source("voice", "foundry-module", "malus-narrator", "vehicle-engine.js")
        for bit in (": Dwarfs, Vehicle Rules", ": Enemy in Shadows Companion", ": Sea of Claws"):
            self.assertIn(bit, js, "vehicle-engine.js changed: update pages.TRIGGERS")
        self.assertIn("did not defend (${f.unopposed}).", source("voice", "foundry-module", "malus-narrator", "fight-words.js"))
        self.assertIn("`${f.defender}'s ${f.def.how}`", source("voice", "foundry-module", "malus-narrator", "fight-settle.js"))
        for line in ("Goblin attacked Gyrocopter (Sword): 32 against 55 (+2 SL). Gyrocopter did not defend (it stands still, so it "
                     "counts as -10 SL: Dwarfs, Vehicle Rules). Hit, vehicle: 19 damage, 13 after armour and Toughness.",
                     "Gyrocopter defended with Hargin's Sail (Skycraft): 14 against 52 (+4 SL). Miss: Gyrocopter won by 3 SL.",
                     "Wagon did not defend (it is moving, so a called shot at -20, no defence: Enemy in Shadows Companion).",
                     "Rowboat did not defend (a blow at a boat hits automatically: Sea of Claws). Hit, vehicle: 13 damage"):
            self.assertEqual(P.events_in([line]), ["vehicle_blow"], line)
        self.assertEqual(P.events_in(["Bandit did not defend (Surprised). Hit, body: 9 damage, 5 after armour and Toughness."]), [])
        self.assertEqual(P.events_in(["- Hargin rolled Sail (Skycraft): 14 against 52 (+4 SL)"]), [])

    def test_a_blow_held_for_the_vote_as_the_fight_code_writes_it(self):
        """fight-words.js blowHeld and blowDecided (#113)."""
        js = source("voice", "foundry-module", "malus-narrator", "fight-words.js")
        for frag in ('`${TAG} "${f.what}" waits: the MAGI voted on it. ${f.text}', "`the MAGI's answer holds: ${f.foe} takes",
                     "`the MAGI's answer holds: ${f.foe} leaves"):
            self.assertIn(frag, js, "fight-words.js changed: update pages.TRIGGERS")
        tag = "[Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "
        for line in ('"> Attack: Bandit 2 on Anna" waits: the MAGI voted on it. Bandit 2 leaves Anna lying.',
                     '"> Attack: Bandit 2 on Anna" did nothing: the MAGI\'s answer holds: Bandit 2 takes Anna and does not strike.'):
            self.assertEqual(P.events_in([tag + line]), ["magi_vote"], line)
        self.assertEqual([p["file"] for p in P.load(KIT) if "magi_vote" in (p.get("event") or [])], ["guide/rules/magi.md"])

    def test_fight_lines_as_fight_js_writes_them(self):
        """fight-words.js deathblowNote, strayText, groupText and fallText (#108)."""
        js = source("voice", "foundry-module", "malus-narrator", "fight-words.js")
        for frag in ("const head = `Deathblow (Core p. 160, on at this table): ${what(defender)}`;",
                     "`Shooting into Melee (Core p. 162, on at this table): the shot was at ${s.at}",
                     "`Shooting into a Group (Core p. 162): the shooter did not care whom it hit",
                     "const head = `fell ${how} (Core p. 166)${land}`;"):
            self.assertIn(frag, js, "fight-words.js changed: update pages.TRIGGERS")
        tag = "[Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] "
        self.assertEqual(P.events_in([tag + "Miri attacked Bandit 2 (Sword): 23 against 45. Hit, head: Bandit 2 Wounds 0. "
                                      "Deathblow (Core p. 160, on at this table): Bandit 2 fell to a single blow, so Miri may "
                                      "step into Bandit 2's place and attack another foe within reach (1 of 3 left)."]),
                         ["deathblow"])
        self.assertEqual(P.events_in([tag + "Shooting into Melee (Core p. 162, on at this table): the shot was at Bandit 2, "
                                      "61 against 45 with the -20 for a target in a melee, a miss."]), ["shot_melee"])
        self.assertEqual(P.events_in([tag + "Shooting into a Group (Core p. 162): the shooter did not care whom it hit, so "
                                      "no -20; +20 for a group of 4, and the shot was at Bandit 3."]), ["shot_melee"])
        for line in ("Lambert fell 4 yards (Core p. 166), landed +1 SL: counted as 2 yards. Rolled 1d10 + 6: 7 + 6 = 13.",
                     "Miri fell 12 feet (4 yards) (Core p. 166). Rolled 1d10 + 12: 3 + 12 = 15."):
            self.assertEqual(P.events_in([tag + line]), ["fall"], line)
        self.assertEqual(P.events_in([tag + "Bandit 2 attacked Miri (Sword): a miss. Round 2."]), [])

    def test_combat_started_as_combat_js_writes_it(self):
        """combat.js "> Combat: start": a fight's start, the round counter's encounter made a fight, joiners (#108 B2)."""
        js = source("voice", "foundry-module", "malus-narrator", "combat.js")
        for frag in ('const head = fresh ? "Combat started" : counter ? `Combat started on the round counter\'s encounter',
                     ': `Combat was already running; ${made.length} joined`;',
                     'return `${head}, round ${c.round}. Initiative order: ${order(c)}.'):
            self.assertIn(frag, js, "combat.js changed: update pages.TRIGGERS")
        for line in ("Combat started, round 1. Initiative order: 1. Bandit (14), 2. Miri (9). It is Bandit's turn.",
                     "[Roll made in Foundry] Combat started, round 1. Initiative order: Miri, Bandit. It is Miri's turn.",
                     "Combat started on the round counter's encounter (2 joined; its round count carries on), round 3. "
                     "Initiative order: Miri, Bandit 2. It is Miri's turn.",
                     "Combat was already running; 1 joined, round 2. Initiative order: Miri, Bandit. It is Miri's turn."):
            self.assertEqual(P.events_in([line]), ["fight_start"], line)
        for line in ("Combat could not start: no tokens on the scene matched.",
                     "\"> Combat: next\" did nothing: no combat is running on Yard. Use \"> Combat: start ...\" first.",
                     "Added to the combat: Bandit 3. Initiative order now: Miri, Bandit 3."):
            self.assertEqual(P.events_in([line]), [], line)

    def test_the_fight_desk_handing_back(self):
        """fight_desk.back_block and failed_block: a fight still on brings its running lines; any report the desk part."""
        import fight_desk as FD
        back = FD.back_block("handback", "## Who is hurt\nnobody", [], None, "a parley")
        self.assertEqual(P.events_in([back]), ["fight_back", "desk_report"])
        ended = FD.back_block("ended", "## Who is hurt\nnobody", [], None, "its > Combat: end")
        self.assertEqual(P.events_in([ended]), ["desk_report"])
        failed = FD.failed_block("it took longer than 120 s", [], None)
        self.assertEqual(P.events_in([failed]), ["fight_back", "desk_report"])

    def test_round_lines_as_the_engines_write_them(self):
        """rounds-engine.js openedLine (the round counter opens), do_lines.fact_line for "> Do: round start",
        round-end-engine.js (a round's end, in a fight or on the counter)."""
        import do_lines as DL
        js = source("voice", "foundry-module", "malus-narrator", "rounds-engine.js")
        self.assertIn('const HEAD = "[Round counter, from the DM Helper";', js)
        self.assertIn("return `${HEAD}: open on \"${scene}\" at round ${round}", js)
        js = source("voice", "foundry-module", "malus-narrator", "round-end-engine.js")
        self.assertIn("return `[Round end, from the DM Helper: round ${round}", js)
        self.assertIn("return `[Round end, from the DM Helper, after round ${round}: ", js)
        opened = ('[Round counter, from the DM Helper: open on "The Yard" at round 1, because Bandit 2 is Bleeding. On it: '
                  'Miri, Bandit 2. Only your line moves it: "> Do: round next" (or "next 3").]')
        self.assertEqual(P.events_in(["- " + opened]), ["round_counter"])
        self.assertEqual(P.events_in(["- [Round counter, from the DM Helper: closed after round 4: nothing ticks.]"]), [])
        started = DL.fact_line({"text": "> Do: round start picking the lock against the guard's round", "result": "ok: Round 1. On it: Miri."})
        self.assertEqual(P.events_in([started]), ["round_counter"])
        self.assertEqual(P.events_in([DL.fact_line({"text": "> Do: round next", "result": "ok: round 2"})]), [])
        for line in ("[Round end, from the DM Helper: round 2 over. Bandit lost 1 Wound to Bleeding (7 left). Already done by "
                     "code: don't apply any of it again.]",
                     "[Round end, from the DM Helper, after round 2: Miri passed her Stunned test. Already done by code.]"):
            self.assertEqual(P.events_in(["- " + line]), ["round_end"], line)
        # the counter's own lines while it runs bring its part too (a counter that outlived a squeeze)
        on_counter = "[Round end, from the DM Helper: round 3 on the round counter (no fight) over. Miri lost 1 Wound to Bleeding.]"
        self.assertEqual(P.events_in(["- " + on_counter]), ["round_counter", "round_end"])
        self.assertIn("`${HEAD}: moved ${moved} of the ${asked} rounds", source("voice", "foundry-module", "malus-narrator",
                                                                                     "rounds-engine.js"))
        short = "[Round counter, from the DM Helper: moved 2 of the 3 rounds you asked for and stopped at round 4: Miri fell.]"
        self.assertEqual(P.events_in(["- " + short]), ["round_counter"])

    def test_magic_lines_as_magic_engine_writes_them(self):
        """magic-engine.js TAG (#93): a cast's answer and a refusal both bring the part."""
        js = source("voice", "foundry-module", "malus-narrator", "magic-engine.js")
        tag = "[Magic, from the DM Helper. Rolled and applied by code: do not roll or apply any of it again.]"
        self.assertIn(f'export const TAG = "{tag}";', js, "magic-engine.js changed: update pages.TRIGGERS")
        self.assertEqual(P.events_in([tag + " Cult Magus cast Dart: 23 against 55, +3 SL, Casting Number 0. It is cast."]), ["magic_cast"])
        self.assertEqual(P.events_in([tag + ' "> Cast: M, Fireball" did nothing: M has no spell "Fireball" on the sheet.']), ["magic_cast"])
        self.assertEqual(P.events_in(["Lambert studies magic."]), [])

    def test_pc_cast_lines_as_magic_engine_writes_them(self):
        """magic-engine.js PC_TAG, WAIT_TAG, HOLD_TAG (#93 Build 2a): a player's cast, its miscast's wait and held power
        bring pc-casting.md, never the NPC's part."""
        js = source("voice", "foundry-module", "malus-narrator", "magic-engine.js")
        for name in ("PC_TAG", "WAIT_TAG", "HOLD_TAG"):
            tag = re.search(rf'export const {name} = "([^"]+)";', js).group(1)
            self.assertEqual(P.events_in([tag + " Lambert cast Dart: 23 against 55, +3 SL. It is cast."]), ["pc_cast"], name)

    def test_prayer_and_dispel_lines_as_magic_engine_writes_them(self):
        """#93 Build 2b: a player's prayer and its Wrath's wait bring sin.md; a dispel that waits, or one told in a
        cast's answer (an NPC's or a player's), brings dispel.md."""
        js = source("voice", "foundry-module", "malus-narrator", "magic-engine.js")
        tag = {n: re.search(rf'export const {n} = "([^"]+)";', js).group(1) for n in ("TAG", "PC_TAG", "PRAY_TAG", "PRAY_WAIT_TAG", "DISPEL_TAG")}
        for name in ("PRAY_TAG", "PRAY_WAIT_TAG"):
            self.assertEqual(P.events_in([tag[name] + " Sister Anna prayed for Blessing of Battle."]), ["pc_pray"], name)
        self.assertEqual(P.events_in([tag["DISPEL_TAG"] + " Cult Magus's Blast is cast, and Lambert may dispel it"]), ["dispel"])
        self.assertIn("dispelled it ${test}", js, "magic-engine.js changed: update pages.TRIGGERS")
        self.assertIn("tried to dispel it ${test}", js)
        self.assertIn("(Opposed Language (Magick) Test: ", js)
        said = " Lambert dispelled it (Opposed Language (Magick) Test: 22 against 45, +2 SL, against its +1 SL)."
        self.assertEqual(sorted(P.events_in([tag["TAG"] + said])), ["dispel", "magic_cast"])
        self.assertEqual(sorted(P.events_in([tag["PC_TAG"] + said.replace("dispelled", "tried to dispel")])), ["dispel", "pc_cast"])

    def test_hop_lines_as_hop_engine_writes_them(self):
        """#214 Build 2: a spell that moves somebody in one jump: its answer, its refusal that asks for a place, a later line."""
        folder = ("voice", "foundry-module", "malus-narrator")
        js, glue, magic_js = source(*folder, "hop-engine.js"), source(*folder, "hop.js"), source(*folder, "magic-engine.js")
        tag = re.search(r'export const TAG = "([^"]+)";', js).group(1)
        magic = "[Magic, from the DM Helper. Rolled and applied by code: do not roll or apply any of it again.]"
        self.assertEqual(P.events_in([tag + " Lambert's player pressed \"Go along\"."]), ["hop"])
        self.assertIn("The jump: ${f.hop}", magic_js, "magic-engine.js changed: update pages.TRIGGERS")
        self.assertIn("to <a token or a place of the map>", glue, "hop.js changed: update pages.TRIGGERS")
        self.assertEqual(sorted(P.events_in([magic + " Grey Seer cast Teleport. It is cast. The jump: Grey Seer is 4 yards off now."])), ["hop", "magic_cast"])
        self.assertEqual(P.events_in(["The jump: a long one."]), [])

    def test_summoning_lines_as_summon_engine_writes_them(self):
        """#176: what summoned creatures did or their end, a cast that calls some up, and one that must say which."""
        folder = ("voice", "foundry-module", "malus-narrator")
        js, glue, magic_js = source(*folder, "summon-engine.js"), source(*folder, "summon.js"), source(*folder, "magic-engine.js")
        tag = re.search(r'export const TAG = "([^"]+)";', js).group(1)
        magic = "[Magic, from the DM Helper. Rolled and applied by code: do not roll or apply any of it again.]"
        self.assertEqual(P.events_in([tag + " Raise Dead (Cult Magus) is over: the sun is up."]), ["summon"])
        self.assertIn("The summoning: ${f.summon}", magic_js, "magic-engine.js changed: update pages.TRIGGERS")
        self.assertIn("bring <one of them>", glue, "summon.js changed: update pages.TRIGGERS")
        self.assertEqual(sorted(P.events_in([magic + " Cult Magus cast Raise Dead. It is cast. The summoning: Ten Skeletons rise."])), ["magic_cast", "summon"])
        self.assertEqual(sorted(P.events_in(["[Magic, from the DM Helper: a player's cast. x] It is cast. The summoning: One Zombie is here now."])), ["pc_cast", "summon"])
        self.assertEqual(P.events_in(["The summoning: a dark art."]), [])
        self.assertEqual(sorted(P.events_in([magic + " Cult Magus cast Invocate Daemon. It is cast. The summoning: Bring the one."])), ["magic_cast", "ritual", "summon"])
        rituals = re.findall(r'^  "([^"]+)": \{[^\n]*(?:\.\.\.INCARNATE|ritual: true)', js, re.M)
        self.assertEqual(len(rituals), 7, "summon-engine.js's table of rituals changed: update pages.TRIGGERS")
        for r in rituals:
            self.assertIn("ritual", P.events_in([tag + f" {r} (Cult Magus) is over."]), r)

    def test_area_lines_as_area_engine_writes_them(self):
        """#178: what an area on the map did, a cast that lands on one, and a line that says no spot bring areas.md."""
        folder = ("voice", "foundry-module", "malus-narrator")
        js, glue = source(*folder, "area-engine.js"), source(*folder, "area.js")
        tag = re.search(r'export const TAG = "([^"]+)";', js).group(1)
        magic = "[Magic, from the DM Helper. Rolled and applied by code: do not roll or apply any of it again.]"
        self.assertEqual(P.events_in([tag + " Smoke (Cult Magus) is over: it has run its time."]), ["area"])
        self.assertIn("The area: ${f.where}.", js, "area-engine.js changed: update pages.TRIGGERS")
        for words in ("A random vortex, ", "Its mark is on the map, ", "needs a spot: ", "needs a way to go: "):
            self.assertIn(words, glue, "area.js changed: update pages.TRIGGERS")
            self.assertEqual(sorted(P.events_in([magic + " Cult Magus's Blast " + words + "x"])), ["area", "magic_cast"], words)
        self.assertEqual(sorted(P.events_in(["[Magic, from the DM Helper: a player's cast. x] It is cast. The area: 8 yards across."])), ["area", "pc_cast"])
        self.assertEqual(P.events_in(["The area: a wide, open square."]), [])

    def test_attacks_at_several_as_the_fight_engine_writes_them(self):
        """#178 Build 2: a Breath, a Howl, a Whirlwind, Corrosive Blood, one that cannot be paid for: guide/fights/areas.md."""
        folder = ("voice", "foundry-module", "malus-narrator")
        words, engine = source(*folder, "fight-words.js"), source(*folder, "fight-area-engine.js")
        for part in (", one roll against ${", "the one it takes in", "each of the ${g.count} it takes in", "): it reaches everyone living within ${f.r} yards",
                     " spins into a Whirlwind of Death: ", " sprays everyone Engaged with it, 1d10 Damage each."):
            self.assertIn(part, words, "fight-words.js changed: update pages.TRIGGERS")
        self.assertIn("} Advantage and ${what} takes ${kindCost(", engine, "fight-area-engine.js changed: update pages.TRIGGERS")
        self.assertIn("'s Breath has no type on its sheet.", engine)
        for name in ("magic.js", "magic-pc.js"):
            self.assertIn("It is a Breath attack", source(*folder, name))
        for line in ("Dragon breathed fire at Lambert (Breath, for 2 Advantage): 20 against 60 (+4 SL), one roll against each of the 3 it takes in. Miri ...",
                     "Banshee howled (Ghostly Howl, for 4 Advantage): it reaches everyone living within 40 yards. Lambert: ...",
                     "Gundrik spins into a Whirlwind of Death: 21 against 60 (+4 SL).",
                     "Beast was wounded, and its Corrosive Blood sprays everyone Engaged with it, 1d10 Damage each. Lambert: ...",
                     '"> Attack: Bear on Guard" did nothing: Bear has 0 Advantage and its Bite takes 1. It makes ...',
                     '"> Attack: Banshee, Ghostly Howl" did nothing: Banshee has 1 Advantage and its Ghostly Howl takes all it has, 2 at the least.',
                     "Dragon's Breath has no type on its sheet. Write the line again with one"):
            self.assertEqual(P.events_in([line]), ["area_attack"], line)
        self.assertEqual(sorted(P.events_in(["[Magic, from the DM Helper: a player's cast. x] Lambert cast Breath. It is a Breath attack at Orc (Damage 6)"])), ["area_attack", "pc_cast"])
        self.assertEqual(P.events_in(["Bandit attacked Miri (Sword): 34 against 45 (+1 SL). Advantage: Bandit has 1, Miri 0."]), [])

    def test_code_blocks_on_top_raise_their_moments(self):
        import do_lines as DL
        import roll_desk as RD
        import scribe as S
        self.assertEqual(P.events_in([DL.fail_block([DL.fail_line({"text": "> Do: door Cellar, open", "result": "no door"})])]),
                         ["failed_change", "door_failed"])          # a door line brings its tools too (Build 4)
        self.assertEqual(P.events_in([RD.on_line(["rolls"])]), ["roll_desk_on"])
        self.assertEqual(P.events_in([RD.on_line(["rolls", "nudges", "watches"])]), ["roll_desk_on", "roll_desk_nudges"])
        self.assertEqual(P.events_in([RD.on_line(["watches"])]), ["roll_desk_nudges"])
        self.assertIn("guide/rolls/roll-brief.md", RD.on_line(["rolls"]))
        self.assertIn("guide/rolls/nudges.md", RD.on_line(["nudges"]))
        self.assertNotIn("roll-brief.md", RD.on_line(["nudges"]))
        self.assertEqual(P.events_in([S.BLOCK_HEAD + "\nThe story so far: ..."]), ["scribe"])
        self.assertEqual(P.events_in(["- " + RD.fact_line("Miri rolled Perception: 23 against 30, +1 SL, Success.",
                                                          {"actor": "Miri Starling", "skill": "Perception", "roll": 23,
                                                           "target": 30, "sl": 1, "success": True})]), ["unasked_roll"])

    def test_token_looks_lines_as_looks_writes_them(self):
        """looks.py's four lines in the DM Helper's block and do.js's word back for "> Do: Scene Maker meet" bring the
        token looks; another Scene Maker line's word back does not (guide room's Next to move, Build 3)."""
        import do_lines as DL
        import looks as L
        c = L.Checker("campaign")
        c.report([{"scene": "The Yard", "token": "Stranger", "id": "t1", "how": "named", "named": "Gottri Hammerhand"},
                  {"scene": "The Yard", "token": "Rolf", "id": "t2", "slug": "rolf", "known": True},
                  {"scene": "The Yard", "token": "Marthe", "id": "t3", "slug": "marthe", "known": True}], now=100)
        lines = c.lines({"marthe": {"name": "Marthe", "met": False}, "hans": {"name": "Hans", "met": False}}, now=101)
        self.assertEqual(len(lines), 3, lines)
        for line in lines:
            self.assertEqual(P.events_in(["- " + line]), ["token_looks"], line)
        untied = c.lines({"marthe": {"name": "Marthe", "met": False}, "hans": {"name": "Hans", "met": True}}, now=102)
        self.assertTrue(untied and all("no token is tied" in l for l in untied), untied)
        self.assertEqual(P.events_in(["- " + untied[0]]), ["token_looks"])
        meet = DL.fact_line({"text": '> Do: Scene Maker meet {"who": "Hooded man", "name": "Rolf"}',
                             "result": "ok: Card npcs\\rolf.md must say: token: merchant-m (it does not)"})
        self.assertEqual(P.events_in([meet]), ["token_looks"])
        reveal = DL.fact_line({"text": '> Do: Scene Maker reveal {"who": "Bandit"}', "result": "ok: shown"})
        self.assertEqual(P.events_in([reveal]), [])
        js = source("voice", "foundry-module", "malus-narrator", "do.js")
        self.assertIn('if (action === "meet") {', js, "do.js changed: update pages.TRIGGERS token_looks")

    def test_a_watch_lines_word_back_as_do_writes_it(self):
        """do.js macroResult gives the id of an "add" ("watch added as w3"): the watches part comes with it (Build 3)."""
        import do_lines as DL
        js = source("voice", "foundry-module", "malus-narrator", "do.js")
        self.assertIn("if (id) return `ok: ${action} ${op}ed as ${id}`;", js, "do.js changed: update pages.TRIGGERS watch_set")
        added = DL.fact_line({"text": '> Do: DM Helper watch {"op": "add", "kind": "door", "door": "cellar hatch", '
                                      '"note": "The hatch opens on the cult\'s stair."}', "result": "ok: watch added as w3"})
        self.assertEqual(P.events_in([added]), ["watch_set"])
        self.assertEqual(P.events_in([DL.fact_line({"text": '> Do: DM Helper accounts {"op": "add", "text": "x"}',
                                                     "result": "ok: accounts added as a4"})]), [])
        self.assertEqual(P.events_in(["- [DM Helper alert. Nobody typed this.] Watch w3 tripped: the cellar hatch opened."]), [])

    def test_adventure_blocks_as_adventures_writes_them(self):
        """adventures.py's two headers bring the loaded adventure's parts (guide room Build 4); the bridge hands the
        block it is about to put on top to the look-ups."""
        import adventures as A
        self.assertEqual(P.events_in([A.LIST_HEADER + "\n- night-of-blood: part 1"]), ["adventure_list"])
        self.assertEqual(P.events_in([A.HEADER + "\nscene: scenes/the-inn.md"]), ["adventure_scene"])
        self.assertEqual(P.events_in([A.WAITING.format(slug="the-ferry-job")]), ["adventure_list"])
        self.assertEqual(P.events_in(["[Adventure The Ferry Job is now at part 2: read adventures/the-ferry-job/outline.md "
                                      "before you narrate it.]"]), ["adventure_list"])
        src = source("panel", "adventures.py")
        self.assertIn('out.append(f"[Adventure {p[\'title\']} is now at part {s.get(\'part\')}: read "', src,
                      "adventures.py changed: update pages.TRIGGERS adventure_list")
        self.assertEqual(P.events_in(["- Scene notes from a loaded adventure are on the way"]), [])
        bridge = source("panel", "bridge_prompt.py")
        self.assertRegex(bridge, r"\[fail_text, notes, on,[^\n]*\badv\]", "bridge_prompt.py changed: the adventure block no "
                         "longer reaches the look-ups")

    def test_a_failed_door_or_light_line_as_do_lines_writes_it(self):
        """do_lines' fail block for a door, light, hide or show line brings the tools behind them (Build 4); another
        failed line brings only the failed-change part."""
        import do_lines as DL
        for text in ("> Do: door cellar hatch, open", "> Do: light hearth, off", "> Do: hide Bandit 2", "> Do: show Rolf"):
            block = DL.fail_block([DL.fail_line({"text": text, "result": "no such thing on the players' map"})])
            self.assertEqual(P.events_in([block]), ["failed_change", "door_failed"], text)
        for text in ("> Do: sheet Miri, fortune 2", "> Do: condition Bandit, Prone", "> Do: DM Tools card {}"):
            block = DL.fail_block([DL.fail_line({"text": text, "result": "x"})])
            self.assertEqual(P.events_in([block]), ["failed_change"], text)
        fact = DL.fact_line({"text": "> Do: door cellar hatch, open", "result": "ok: opened"})
        self.assertEqual(P.events_in([fact]), [])

    def test_a_player_saying_the_words_is_not_read_here(self):
        """The bridge hands events_in only code-made text; a sentence inside an alert body is still matched only by
        its exact code form."""
        self.assertEqual(P.events_in(["I think my torch began to gutter"]), [])
        self.assertEqual(P.events_in(["when is payday tomorrow?"]), [])


class TheUnaskedRoll(unittest.TestCase):
    """The bridge's own word for an unasked roll (#108): the roll's fields, as panel.js offers.rollFields sends them."""

    def test_no_test_open(self):
        self.assertTrue(P.unasked_event({"src": "test", "offer": {"asked": False}}, "Miri rolled Perception: 23 against 30"))

    def test_asked_at_its_difficulty(self):
        f = {"src": "test", "offer": {"asked": True, "line": "> Test for Miri: Perception, Hard (-20), +10 lantern"}}
        self.assertFalse(P.unasked_event(f, "Miri rolled Perception: 23 against 30, +1 SL, Success. (set at Hard -20, +10)"))
        self.assertFalse(P.unasked_event(f, "Miri rolled Perception: 23 against 30, +1 SL, Success."))

    def test_asked_but_set_at_another_difficulty(self):
        f = {"src": "test", "offer": {"asked": True, "line": "> Test for Miri: Perception, Average (+20)"}}
        self.assertTrue(P.unasked_event(f, "Miri rolled Perception: 23 against 30, +1 SL, Success. (set at Challenging +0)"))
        self.assertTrue(P.unasked_event(f, "Miri rolled Perception: 23 against 30. (set at Very Hard -30)"))

    def test_not_a_test(self):
        self.assertFalse(P.unasked_event({"src": "world"}, "Miri rolled 1d10 for the road's luck: 7"))
        self.assertFalse(P.unasked_event(None, ""))


class TheWords(unittest.TestCase):
    """Word triggers (#108): players' own lines only, {pc} another PC, once a conversation."""
    PCS = ["Miri Starling", "Gundrik Gimlisnev", "Lambert Georgroch"]

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.kit = self.tmp.name
        os.makedirs(os.path.join(self.kit, "guide", "rules"))
        for name in ("pc-vs-pc", "leap-fall"):
            with open(os.path.join(self.kit, "guide", "rules", name + ".md"), "w", encoding="utf-8") as f:
                f.write(f"When: {name}.\n# {name}\n- text of {name}\n")
        parts = [{"file": "guide/rules/pc-vs-pc.md", "when": "pc-vs-pc.", "event": [], "words": ["attack {pc}", "stab {pc}"]},
                 {"file": "guide/rules/leap-fall.md", "when": "leap-fall.", "event": ["fall"], "words": ["jump", "climb down"]}]
        with open(os.path.join(self.kit, "guide", "parts.json"), "w", encoding="utf-8") as f:
            json.dump({"parts": parts}, f)
        self.b = P.Bringer(self.kit)

    def tearDown(self):
        self.tmp.cleanup()

    def bring(self, text):
        return self.b.block([], said=P.said_by(text), pcs=self.PCS)

    def test_a_possessive_matches(self):
        part = {"words": ["mutant", "stab {pc}"]}
        said = [("Gundrik Gimlisnev", "I search the mutant's body.")]
        self.assertTrue(P.words_match(part, said, self.PCS))
        self.assertTrue(P.words_match(part, [("Miri Starling", "I stab Gundrik's arm.")], self.PCS))
        self.assertFalse(P.words_match(part, [("Miri Starling", "the mutantlike thing")], self.PCS))

    def test_said_by_reads_players_lines_only(self):
        text = ("[These came in together, in this order. ...]\n[As Miri Starling, played by Sable] I jump the gap.\n"
                "and land on the roof\n[As Gundrik Gimlisnev] Gundrik waits.")
        self.assertEqual(P.said_by(text), [("Miri Starling", "I jump the gap.\nand land on the roof"),
                                           ("Gundrik Gimlisnev", "Gundrik waits.")])
        self.assertEqual(P.said_by("[XP approved by Dustin ...] jump"), [])
        self.assertEqual(P.said_by("[Roll made in Foundry] Miri rolled Athletics: 23 against 45."), [])

    def test_a_whisper_is_its_speakers(self):
        import bridge
        w = bridge.WHISPER_PROMPT.format(who="Sable", pc="Miri", text="I stab Lambert while he sleeps")
        self.assertEqual(P.said_by(w), [("Miri", "I stab Lambert while he sleeps")])
        self.assertEqual(self.bring(w)[1], [{"file": "guide/rules/pc-vs-pc.md", "by": "words"}])

    def test_a_word_brings_its_part_once(self):
        text, files = self.bring("[As Miri Starling, played by Sable] I jump across to the next roof.")
        self.assertEqual(files, [{"file": "guide/rules/leap-fall.md", "by": "words"}])
        self.assertIn("because a player's words touch on it: guide/rules/leap-fall.md", text)
        self.assertEqual(self.bring("[As Miri Starling, played by Sable] I jump again.")[1], [])

    def test_endings_and_case(self):
        self.assertEqual(self.bring("[As Miri] Miri JUMPS down.")[1], [{"file": "guide/rules/leap-fall.md", "by": "words"}])
        self.b.reset()
        self.assertEqual(self.bring("[As Miri] I'm climbing down the rope.")[1], [{"file": "guide/rules/leap-fall.md", "by": "words"}])
        self.b.reset()
        self.assertEqual(self.bring("[As Miri] a jumpy horse"), ("", []))        # whole words only

    def test_pc_is_another_pc_never_the_speaker(self):
        self.assertEqual(self.bring("[As Miri Starling, played by Sable] I attack Lambert.")[1],
                         [{"file": "guide/rules/pc-vs-pc.md", "by": "words"}])
        self.b.reset()
        self.assertEqual(self.bring("[As Lambert Georgroch, played by Riki] Lambert attacks Lambert's shadow? no: I attack the bandit."), ("", []))
        self.b.reset()
        self.assertEqual(self.bring("[As Gundrik Gimlisnev] Gundrik stabs Miri Starling in the back.")[1],
                         [{"file": "guide/rules/pc-vs-pc.md", "by": "words"}])
        self.b.reset()
        self.assertEqual(self.bring("[As Gundrik] I attack the bandit."), ("", []))

    def test_never_code_made_text_or_the_dm(self):
        self.assertEqual(self.b.block(["- Miri jumped the fence (digest)."], said=P.said_by("[Table state ...] jump")), ("", []))
        self.assertEqual(self.bring("You jump the gap and climb down."), ("", []))   # no speaker line: not a player's

    def test_a_bringer_with_a_short_list_brings_no_other_part(self):
        """The fight desk's (#130): its own parts by word and by event; the rest are the DM's."""
        b = P.Bringer(self.kit, only=["guide/rules/leap-fall.md"])
        self.assertEqual([p["file"] for p in b.parts()], ["guide/rules/leap-fall.md"])
        self.assertEqual(b.block([], events={"fall", "unasked_roll"})[1], ["guide/rules/leap-fall.md"])
        b.reset()
        said = P.said_by("[As Miri Starling, played by Sable] I jump down and attack Gundrik.")
        block, files = b.block([], said=said, pcs=self.PCS)
        self.assertEqual(files, [{"file": "guide/rules/leap-fall.md", "by": "words"}])
        self.assertNotIn("text of pc-vs-pc", block)
        self.assertEqual(len(self.b.block([], said=said, pcs=self.PCS)[1]), 2)

    def test_an_event_and_words_bring_it_once(self):
        tag = "[Fight, from the DM Helper.] Miri fell 4 yards (Core p. 166). Rolled 1d10 + 12: 3 + 12 = 15."
        text, files = self.b.block([tag], said=P.said_by("[As Miri] I jump."), pcs=self.PCS)
        self.assertEqual(files, ["guide/rules/leap-fall.md"])

    def test_the_real_lists(self):
        parts = {p["file"]: p for p in P.load(KIT)}
        pcs = self.PCS
        for file, line in (("guide/rules/leap-fall.md", "[As Miri] I leap for the ledge."),
                           ("guide/rules/pc-vs-pc.md", "[As Lambert Georgroch, played by Riki] I punch Gundrik."),
                           ("guide/rules/assistance.md", "[As Gundrik] I'll give Miri a hand with the lock."),
                           ("guide/rules/shooting-melee.md", "[As Miri] I shoot into the melee at the orc."),
                           ("guide/lights/darkness.md", "[As Miri] It's pitch black down here."),
                           ("guide/rules/magi.md", "[As Gundrik] (DM, let the MAGI vote on that)"),
                           ("guide/fights/surprise.md", "[As Gundrik] We lie in wait by the ford and ambush them.")):
            self.assertTrue(P.words_match(parts[file], P.said_by(line), pcs), (file, line))
        self.assertFalse(P.words_match(parts["guide/rules/pc-vs-pc.md"], P.said_by("[As Gundrik] I attack the orc."), pcs))


class TheBringer(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.kit = self.tmp.name
        os.makedirs(os.path.join(self.kit, "guide", "lights"))
        os.makedirs(os.path.join(self.kit, "guide", "session"))
        self.write("guide/lights/low.md", "When: a light low.\n# Low\n- Say it in the story.\n")
        self.write("guide/lights/out.md", "When: a light out.\n# Out\n- The sheet holds the fuel.\n")
        self.write("guide/session/start.md", "When: a session starts.\n# Before each session\n1. Read the log.\n")
        parts = [{"file": "guide/lights/low.md", "when": "a light low.", "event": ["light_low"]},
                 {"file": "guide/lights/out.md", "when": "a light out.", "event": ["light_out"]},
                 {"file": "guide/session/start.md", "when": "a session starts.", "event": ["session_start"]}]
        self.write("guide/parts.json", json.dumps({"parts": parts}))
        self.b = P.Bringer(self.kit)
        self.low = "- Miri's torch began to gutter at 21:40: 10 min left now; the flame flickers low on the map. Say it."

    def tearDown(self):
        self.tmp.cleanup()

    def write(self, rel, text):
        with open(os.path.join(self.kit, *rel.split("/")), "w", encoding="utf-8") as f:
            f.write(text)

    def test_nothing_without_an_event(self):
        self.assertEqual(self.b.block(["- Miri (Sable) walked 3 yd."]), ("", []))

    def test_an_event_brings_its_own_part_and_no_other(self):
        text, files = self.b.block([self.low])
        self.assertEqual(files, ["guide/lights/low.md"])
        self.assertIn("Look-up, brought by code for this moment: guide/lights/low.md", text)
        self.assertIn("- Say it in the story.", text)
        self.assertNotIn("fuel", text)

    def test_once_a_conversation(self):
        self.assertEqual(self.b.block([self.low])[1], ["guide/lights/low.md"])
        self.assertEqual(self.b.block([self.low]), ("", []))

    def test_again_when_the_file_changed(self):
        self.b.block([self.low])
        self.write("guide/lights/low.md", "When: a light low.\n# Low\n- Say it, and ask who relights it.\n")
        text, files = self.b.block([self.low])
        self.assertEqual(files, ["guide/lights/low.md"])
        self.assertIn("ask who relights it", text)

    def test_a_new_conversation_starts_over(self):
        self.b.block([self.low])
        self.assertEqual(self.b.block([self.low], first=True)[1], ["guide/lights/low.md"])
        self.b.reset()
        self.assertEqual(self.b.block([self.low])[1], ["guide/lights/low.md"])

    def test_session_start_comes_first_and_alone_on_a_quiet_prompt(self):
        text, files = self.b.block([], first=True, session_start=True)
        self.assertEqual(files, ["guide/session/start.md"])
        text, files = self.b.block([self.low], session_start=True)    # brought already this conversation
        self.assertEqual(files, ["guide/lights/low.md"])

    def test_two_events_two_parts(self):
        out = "- Gundrik's lantern ran dry at 22:05; the token is dark. Say it in the story."
        self.assertEqual(self.b.block([self.low, out])[1], ["guide/lights/low.md", "guide/lights/out.md"])

    def test_a_missing_file_is_skipped(self):
        os.remove(os.path.join(self.kit, "guide", "lights", "low.md"))
        logged = []
        b = P.Bringer(self.kit, log=logged.append)
        self.assertEqual(b.block([self.low]), ("", []))
        self.assertTrue(logged)

    def test_no_parts_json_brings_nothing(self):
        os.remove(os.path.join(self.kit, "guide", "parts.json"))
        self.assertEqual(self.b.block([self.low], session_start=True), ("", []))


class TheToolAnswers(unittest.TestCase):
    """Build 2: a part rides on the answer of the DM's own macro call, once a conversation."""
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.kit = self.tmp.name
        os.makedirs(os.path.join(self.kit, "guide", "hirelings"))
        os.makedirs(os.path.join(self.kit, "guide", "records"))
        self.write("guide/hirelings/hiring.md", "When: a hire.\n# Hiring\n- Record them in the log.\n")
        self.write("guide/records/world-past.md", "When: somewhere new.\n# The past\n- Say what is known.\n")
        parts = [{"file": "guide/hirelings/hiring.md", "when": "a hire.", "event": [], "tool": ["DM Helper/hire", "DM Helper/place"]},
                 {"file": "guide/records/world-past.md", "when": "new.", "event": [], "tool": ["DM Helper/world/history"]}]
        self.write("guide/parts.json", json.dumps({"parts": parts}))
        self.b = P.Bringer(self.kit)

    def tearDown(self):
        self.tmp.cleanup()

    def write(self, rel, text):
        with open(os.path.join(self.kit, *rel.split("/")), "w", encoding="utf-8") as f:
            f.write(text)

    def call(self, macro, action, op=None):
        args = {"action": action, **({"op": op} if op else {})}
        self.b.saw("mcp__foundry-mcp__execute-macro", {"macroId": macro, "args": args})

    def test_the_dms_call_brings_its_part(self):
        self.call("DM Helper", "hire")
        text, files = self.b.for_tool("DM Helper", "hire")
        self.assertEqual(files, ["guide/hirelings/hiring.md"])
        self.assertIn("with this answer to your DM Helper/hire call: guide/hirelings/hiring.md", text)
        self.assertIn("Record them in the log", text)

    def test_once_a_conversation_whichever_action_brought_it(self):
        self.call("DM Helper", "place")
        self.assertEqual(self.b.for_tool("DM Helper", "place")[1], ["guide/hirelings/hiring.md"])
        self.call("DM Helper", "hire")
        self.assertEqual(self.b.for_tool("DM Helper", "hire"), ("", []))

    def test_a_call_the_dm_did_not_make_brings_nothing(self):
        self.assertEqual(self.b.for_tool("DM Helper", "hire"), ("", []), "a Do line or a test: nothing, nothing used up")
        self.call("DM Helper", "hire")
        self.assertEqual(self.b.for_tool("DM Helper", "hire")[1], ["guide/hirelings/hiring.md"])

    def test_a_call_is_used_once(self):
        self.call("DM Helper", "status")
        self.b.for_tool("DM Helper", "status")
        self.assertEqual(self.b.calls, [])

    def test_a_turns_end_forgets_its_calls(self):
        self.call("DM Helper", "hire")
        self.b.end_turn()
        self.assertEqual(self.b.for_tool("DM Helper", "hire"), ("", []))

    def test_an_op_tie_takes_only_that_op(self):
        self.call("DM Helper", "world", "news")
        self.assertEqual(self.b.for_tool("DM Helper", "world", "news"), ("", []))
        self.call("DM Helper", "world", "history")
        self.assertEqual(self.b.for_tool("DM Helper", "world", "history")[1], ["guide/records/world-past.md"])

    def test_a_part_the_dm_read_is_not_brought_again(self):
        self.b.saw("Read", {"file_path": "J:\\Malus DM\\guide\\hirelings\\hiring.md"})
        self.call("DM Helper", "hire")
        self.assertEqual(self.b.for_tool("DM Helper", "hire"), ("", []))

    def test_an_event_part_brought_is_not_brought_again_by_a_tool(self):
        self.write("guide/parts.json", json.dumps({"parts": [{"file": "guide/hirelings/hiring.md", "when": "x",
                                                              "event": ["payday"], "tool": ["DM Helper/wages"]}]}))
        self.b.block(["- Wages: payday tomorrow. Hans (h1) will be owed 1 GC."])
        self.call("DM Helper", "wages", "paid")
        self.assertEqual(self.b.for_tool("DM Helper", "wages", "paid"), ("", []))

    def test_reset_forgets_both(self):
        self.call("DM Helper", "hire")
        self.b.reset()
        self.assertEqual(self.b.for_tool("DM Helper", "hire"), ("", []))

    def test_macro_call_reads_execute_macro_only(self):
        self.assertEqual(P.macro_call("mcp__foundry-mcp__execute-macro", {"macroId": "Scene Maker", "args": {"action": "Cast"}}),
                         "Scene Maker/cast")
        self.assertEqual(P.macro_call("Read", {"file_path": "x"}), "")
        self.assertEqual(P.macro_call("mcp__foundry-mcp__execute-macro", {"macroId": "DM Helper", "args": {}}), "")


class TheToolList(unittest.TestCase):
    """The real parts.json's tool ties name actions the macros have."""
    def test_every_tie_names_a_real_action(self):
        helper = source("foundry", "dm-helper.js")
        maker = source("foundry", "scene-maker.js")
        for p in P.load(KIT):
            for t in p.get("tool") or []:
                macro, action = t.split("/")[:2]
                text = {"DM Helper": helper, "Scene Maker": maker}.get(macro)
                self.assertIsNotNone(text, f"{p['file']}: {t}: only the DM Helper and the Scene Maker answer with a part")
                self.assertRegex(text, r"""(case|===|\bact\b.*)\s*["']""" + re.escape(action) + r"""["']""", f"{p['file']}: {t}")

    def test_some_parts_are_tied(self):
        self.assertGreaterEqual(sum(1 for p in P.load(KIT) if p.get("tool")), 15)


class PartsRead(unittest.TestCase):
    def test_read_paths_name_parts(self):
        parts = [{"file": "guide/lights/low.md"}, {"file": "procedures/travel.md"}]
        paths = ["J:\\warhammer fantasy roleplay\\Malus DM\\guide\\lights\\low.md", "procedures/travel.md",
                 "campaign-log.md", "guide/lights/low.md"]
        self.assertEqual(P.parts_read(paths, parts), ["guide/lights/low.md", "procedures/travel.md"])
        self.assertEqual(P.parts_read([], parts), [])


if __name__ == "__main__":
    unittest.main()
