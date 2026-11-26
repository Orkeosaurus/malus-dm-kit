"""Unit tests for looks.py (the token-looks safety net) and the card lines it reads (npc_cards.py).
Brief: project-files/briefs/token-art-known.md. Run in the panel folder:  python -m unittest test_looks -v
"""
import os
import tempfile
import time
import unittest

import looks as LK
import npc_cards as N


def card(slug, name, met=False, **lines):
    extra = "".join(f"{k}: {v}\n" for k, v in lines.items())
    return slug, N.parse(f"---\nname: {name}\nmet: {'true' if met else 'false'}\n{extra}---\n## Players know\nseen\n", f"{slug}.md")


def cards(*cs):
    return {slug: c for slug, c in cs}


def tok(slug, name, known, tid="t1", scene="Inn"):
    return {"scene": scene, "token": name, "id": tid, "slug": slug, "known": known, "meet": known}


class CardLines(unittest.TestCase):
    def test_new_lines_parse(self):
        _, c = card("rolf-brandt", "Rolf Brandt", seen_as="Hooded man", seen_token="unknown", token="pedlar")
        self.assertEqual((c["seen_as"], c["seen_token"], c["token"]), ("Hooded man", "unknown", "pedlar"))

    def test_placeholders_and_blanks_are_empty(self):
        _, c = card("x", "X Y", seen_as="<how the party would describe them>", token="")
        self.assertEqual((c["seen_as"], c["token"]), ("", ""))

    def test_old_portrait_line_is_ignored(self):
        _, c = card("x", "X Y", portrait="true")
        self.assertNotIn("portrait", c)
        self.assertNotIn("portrait", N.looks({"x": c})["cards"][0])

    def test_looks_has_every_card_and_only_the_look_fields(self):
        cs = cards(card("a", "Anna A", met=True, token="pedlar"), card("b", "Bert B", seen_as="Smith"))
        cs["b"]["role"] = "cult agent SECRET"
        d = N.looks(cs)
        self.assertEqual([c["slug"] for c in d["cards"]], ["a", "b"])
        self.assertEqual(set(d["cards"][0]), set(N.LOOK_FIELDS))
        self.assertNotIn("SECRET", repr(d))
        self.assertTrue(d["rev"])
        cs["b"]["token"] = "smith"
        self.assertNotEqual(N.looks(cs)["rev"], d["rev"])

    def test_people_carries_no_look_secret(self):
        cs = cards(card("a", "Anna A", met=True, seen_as="Innkeeper", token="innkeeper"),
                   card("b", "Real Name", met=False, seen_as="SEENAS_UNMET"))
        cs["a"]["role"] = "ROLE_SECRET"
        blob = repr(N.people(cs))
        for secret in ("ROLE_SECRET", "SEENAS_UNMET", "Real Name", "seen_as", "token"):
            self.assertNotIn(secret, blob)

    def test_load_cached_reads_again_when_a_card_changes(self):
        d = tempfile.mkdtemp()
        p = os.path.join(d, "anna.md")
        with open(p, "w", encoding="utf-8") as f:
            f.write("---\nname: Anna\nmet: false\n---\n")
        self.assertFalse(N.load_cached(d)["anna"]["met"])
        self.assertIs(N.load_cached(d), N.load_cached(d))
        time.sleep(0.01)
        with open(p, "w", encoding="utf-8") as f:
            f.write("---\nname: Anna\nmet: true\ntoken: pedlar\n---\n")
        os.utime(p, ns=(time.time_ns() + 10**9, time.time_ns() + 10**9))
        c = N.load_cached(d)["anna"]
        self.assertTrue(c["met"])
        self.assertEqual(c["token"], "pedlar")


class SafetyNet(unittest.TestCase):
    def test_named_book_people_are_said_once_a_map(self):
        chk = LK.Checker("campaign")
        rows = [{"scene": "Dock", "token": "Stranger", "id": "b2", "slug": None, "known": False, "meet": False, "how": "named", "named": "Josef Quartjin"},
                {"scene": "Dock", "token": "Guard", "id": "a1", "slug": None, "known": False, "meet": False, "how": "named", "named": "Arwin (Guard)"}]
        chk.report(rows)
        first = chk.lines({})
        self.assertEqual(len(first), 1)
        self.assertIn('"Guard" [a1] is Arwin (Guard); "Stranger" [b2] is Josef Quartjin', first[0])
        self.assertIn("known: true", first[0])
        chk.report(rows)
        self.assertEqual(chk.lines({}), [])          # said once
        chk.report(rows[:1])                          # one of them met or carded: the line changes, said again
        self.assertEqual(len(chk.lines({})), 1)

    def test_known_token_with_unmet_card_is_said_once(self):
        chk = LK.Checker("campaign")
        cs = cards(card("rolf", "Rolf", met=False))
        chk.report([tok("rolf", "Rolf", True)])
        first = chk.lines(cs)
        self.assertEqual(len(first), 1)
        self.assertIn("npcs\\rolf.md says met: false", first[0])
        for _ in range(5):
            self.assertEqual(chk.lines(cs), [])

    def test_it_is_said_again_after_twenty_prompts_if_it_still_stands(self):
        chk = LK.Checker("campaign", repeat_turns=20)
        cs = cards(card("rolf", "Rolf", met=False))
        chk.report([tok("rolf", "Rolf", True)])
        said = [bool(chk.lines(cs)) for _ in range(25)]
        self.assertEqual([i for i, x in enumerate(said) if x], [0, 20])

    def test_fixed_card_says_nothing(self):
        chk = LK.Checker("campaign")
        chk.report([tok("rolf", "Rolf", True)])
        self.assertEqual(chk.lines(cards(card("rolf", "Rolf", met=True))), [])

    def test_known_token_with_no_card(self):
        chk = LK.Checker("tutorial")
        chk.report([tok(None, "Klaus", True), tok("gone", "Greta", True, tid="t2")])
        ls = chk.lines({})
        self.assertEqual(len(ls), 2)
        self.assertTrue(all("no NPC card" in l for l in ls))
        self.assertIn("sandbox\\npcs\\gone.md is not on file", ls[1])

    def test_stranger_tokens_say_nothing(self):
        chk = LK.Checker("campaign")
        chk.report([tok("rolf", "Hooded man", False)])
        self.assertEqual(chk.lines(cards(card("rolf", "Rolf", met=False))), [])

    def test_a_card_newly_met_with_no_token(self):
        chk = LK.Checker("campaign")
        chk.report([])
        self.assertEqual(chk.lines(cards(card("udo", "Udo", met=False))), [])
        ls = chk.lines(cards(card("udo", "Udo", met=True)))
        self.assertEqual(len(ls), 1)
        self.assertIn('card: "udo"', ls[0])
        self.assertEqual(chk.lines(cards(card("udo", "Udo", met=True))), [])

    def test_a_card_newly_met_whose_token_is_tied_says_nothing(self):
        chk = LK.Checker("campaign")
        chk.report([tok("udo", "Smith", False)])
        chk.lines(cards(card("udo", "Udo", met=False)))
        chk.report([tok("udo", "Udo", True)])
        self.assertEqual(chk.lines(cards(card("udo", "Udo", met=True))), [])

    def test_cards_already_met_at_the_start_are_not_news(self):
        chk = LK.Checker("campaign")
        chk.report([])
        self.assertEqual(chk.lines(cards(card("marta", "Marta", met=True))), [])

    def test_no_report_says_nothing(self):
        chk = LK.Checker("campaign")
        self.assertEqual(chk.lines(cards(card("rolf", "Rolf", met=False))), [])

    def test_a_stale_report_says_nothing(self):
        chk = LK.Checker("campaign")
        chk.report([tok("rolf", "Rolf", True)], now=0)
        self.assertEqual(chk.lines(cards(card("rolf", "Rolf", met=False)), now=LK.REPORT_STALE + 1), [])


if __name__ == "__main__":
    unittest.main()
