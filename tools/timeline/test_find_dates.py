"""Tests for find-dates.py on made-up text (world timeline Build 1).
Run: python3 -m unittest discover -s tools/timeline -p "test_*.py"
"""
import importlib.util
import json
import os
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("find_dates", os.path.join(HERE, "find-dates.py"))
fd = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fd)

LEFT = ["2301 IC", "The made-up town of Aldorf is", "founded by a made-up duke on", "the bank of a made-up river.",
        "", "2302-2304 IC", "A long made-up war with the", "goblins of the made-up hills.", "", "c. 150 IC",
        "A comet is seen over the hills."]
RIGHT = ["2405 IC", "A made-up plague kills half", "the made-up town of Bergen and", "many in the country round it.",
         "", "Late in 2410 IC", "The duke's heir is born in the", "spring and named for his", "grandfather.", "", ""]


def two_columns():
    rows = [f"{l:<40}{r}" for l, r in zip(LEFT, RIGHT)]
    page1 = "\n".join(["Front matter with no dates at all."] * 3)
    page2 = "                 A Made-up Timeline\n" + "\n".join(rows)
    return page1 + "\n\f" + page2 + "\n"


class FindDates(unittest.TestCase):
    def run_on(self, name, text, *extra):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, name)
            with open(p, "w", encoding="utf-8") as f:
                f.write(text)
            out = os.path.join(d, "c.jsonl")
            fd.main(["--out", out, p, *extra])
            with open(out, encoding="utf-8") as f:
                return [json.loads(x) for x in f]

    def test_columns_read_in_order_with_pages(self):
        got = self.run_on("madeup_book.txt", two_columns())
        dates = [c["date"] for c in got]
        self.assertEqual(dates, ["2301 IC", "2302-2304 IC", "c. 150 IC", "2405 IC", "Late in 2410 IC"])
        self.assertTrue(all(c["ref"] == "p. 2" for c in got))
        first = got[0]
        self.assertEqual(first["reading"], {"y": 2301})
        # the left column reads on unbroken: no right-hand text inside the founding entry
        entry = first["text"].split("[[2301 IC]]")[1].split("2302")[0]
        self.assertIn("founded by a made-up duke on the bank", " ".join(entry.split()))
        self.assertNotIn("plague", entry)
        self.assertEqual(got[1]["reading"], {"y": 2302, "y2": 2304})
        self.assertEqual(got[2]["reading"], {"y": 150, "approx": True})
        self.assertEqual(got[4]["reading"], {"y": 2410, "part": "late"})
        self.assertEqual(first["line"], 5)                 # line numbers of the file, form feed included

    def test_seasons_months_festivals_and_ranges(self):
        text = ("PROLOGUE\nAutumn 2523 – Summer 2524 [p48]\nThe made-up war goes on.\n"
                "On the 12th of Brauzeit, 2512 the made-up fair opens.\n"
                "By Mondstille 2513 the river froze.\nIn the year 2460 a made-up bridge fell.\n"
                "He bought 1500 crowns of grain. In 2499, men marched with 2400 soldiers.\n"
                "Sigmarzeit 12 is a day, not a year.\n")
        got = self.run_on("madeup_The_End_Times_Short_Story.txt", text)
        r = {c["date"]: c["reading"] for c in got}
        self.assertEqual(r["Autumn 2523 – Summer 2524"], {"y": 2523, "season": "autumn", "y2": 2524, "season2": "summer"})
        self.assertEqual(r["12th of Brauzeit, 2512"], {"y": 2512, "m": 9, "d": 12})
        self.assertEqual(r["Mondstille 2513"], {"y": 2513, "fest": "mondstille"})
        self.assertEqual(r["In the year 2460"], {"y": 2460})
        self.assertEqual(r["In 2499"], {"y": 2499})
        self.assertEqual(len(got), 5)                     # no crowns, no soldiers, no "Sigmarzeit 12"
        self.assertTrue(all(c["tier"] == 2 for c in got))
        self.assertEqual(got[0]["ref"], "p. 48, line 2")

    def test_journal_text_and_markup(self):
        text = ("######## JOURNAL: Made-up Lands\n==== PAGE: History\n"
                "In 2490 IC the @UUID[Compendium.x.y]{Made-up Keep} was taken by orcs.\n")
        got = self.run_on("foundry_wfrp4e-madeup.txt", text)
        self.assertEqual(len(got), 1)
        self.assertEqual(got[0]["ref"], 'journal "Made-up Lands", page "History"')
        self.assertIn("Made-up Keep was taken", got[0]["text"])
        self.assertNotIn("@UUID", got[0]["text"])

    def test_publication_years_and_2e_and_duplicates(self):
        text = "This book was first published in 1987 by a made-up press.\nIn 2490 IC a made-up thing happened.\n"
        got = self.run_on("madeup_novel.txt", text)
        self.assertEqual([c["date"] for c in got], ["2490 IC"])
        self.assertEqual(self.run_on("wfrp_2ndeditioncorerulebook.txt", "In 2522 IC the made-up storm.\n"), [])
        with tempfile.TemporaryDirectory() as d:
            a, b = os.path.join(d, "a_book.txt"), os.path.join(d, "foundry_copy.txt")
            for p in (a, b):
                with open(p, "w", encoding="utf-8") as f:
                    f.write("2490 IC The made-up keep was taken by orcs after a long siege.\n")
            out = os.path.join(d, "c.jsonl")
            fd.main(["--out", out, a, b])
            with open(out, encoding="utf-8") as f:
                rows = [json.loads(x) for x in f]
            self.assertEqual([r["file"] for r in rows], ["a_book.txt"])


if __name__ == "__main__":
    unittest.main()
