"""Unit tests for pages.py and the guide's look-ups (guide look-ups #89, Build 1; brief
project-files/briefs/guide-lookups.md, checks 2, 3 and 5). Run in the panel folder:
python -m unittest test_pages -v

- the cap: the guide (dm-kit/CLAUDE.md) at or under 150 KB, every part at or under 3 KB;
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
GUIDE_CAP = 150_000          # Dustin, 2026-12-03 (decision 5): "a cloud test fails when the guide passes 150 KB"
PART_CAP = 3_000             # the brief: a part is 3 KB at most
HOW = ("How-to the DM needs only now and then goes in a part, dm-kit/guide/<subject>/<part>.md (3 KB at most, first "
       "line 'When: ...'), listed in dm-kit/guide/parts.json and the guide's \"Look-ups\" table, with one line in the "
       "guide (brief project-files/briefs/guide-lookups.md).")


def read(*p):
    with open(os.path.join(KIT, *p), encoding="utf-8") as f:
        return f.read()


def source(*p):
    with open(os.path.join(KIT, *p), encoding="utf-8") as f:
        return f.read()


class TheCap(unittest.TestCase):
    def test_guide_at_or_under_150_kb(self):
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

    def test_each_event_has_exactly_one_part(self):
        for e in P.EVENTS:
            n = [p["file"] for p in self.parts if e in (p.get("event") or [])]
            self.assertEqual(len(n), 1, f"{e}: {n}")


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
                     "`On this day in ${e.when.y}: `"):
            self.assertIn(frag, js, "world-engine.js changed: update pages.TRIGGERS")
        for line in ('- World news (e-12, 9 days old, from 140 miles north): People say: "..."',
                     "- World, coming in 2 days, 12 miles north-east at Ubersreik (e-3): ...",
                     "- World, today, here (e-4): ...", "- On this day in 2502: ..."):
            self.assertEqual(P.events_in([line]), ["world_news"], line)

    def test_a_player_saying_the_words_is_not_read_here(self):
        """The bridge hands events_in only code-made text; a sentence inside an alert body is still matched only by
        its exact code form."""
        self.assertEqual(P.events_in(["I think my torch began to gutter"]), [])
        self.assertEqual(P.events_in(["when is payday tomorrow?"]), [])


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


class PartsRead(unittest.TestCase):
    def test_read_paths_name_parts(self):
        parts = [{"file": "guide/lights/low.md"}, {"file": "procedures/travel.md"}]
        paths = ["J:\\warhammer fantasy roleplay\\Malus DM\\guide\\lights\\low.md", "procedures/travel.md",
                 "campaign-log.md", "guide/lights/low.md"]
        self.assertEqual(P.parts_read(paths, parts), ["guide/lights/low.md", "procedures/travel.md"])
        self.assertEqual(P.parts_read([], parts), [])


if __name__ == "__main__":
    unittest.main()
