"""The MAGI vote (magi_vote.py) and its trial (tests/run_magi_cases.py), with no model:
    python -m unittest test_magi_vote -v   (in the panel folder)"""
import io
import json
import os
import random
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
from contextlib import redirect_stdout

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "tests"))
import magi_vote as V  # noqa: E402
import run_magi_cases as T  # noqa: E402

ROPE = {"kind": "ruling", "question": "Does the wet rope hold the dwarf and the crate together?",
        "options": ["It holds, but slips a yard", "It snaps halfway"], "pick": 2,
        "why": "a snapped rope makes the better scene", "facts": "Old hemp, soaked. Ten yards of drop, water below.",
        "rule": "How much weight does a rope carry?", "pages": ["core 166"]}
WOLF = {"kind": "death", "question": "What does the wolf do with Oda, who is out cold?",
        "options": ["It kills her", "It leaps at Ysolde", "Oda begs it for mercy"], "pick": 1, "why": "a wolf is a wolf"}
PLOT = {"kind": "plot", "question": "Does the cult kill the magistrate tonight?", "pick": 1,
        "options": ["He dies", "He lives, ruined"], "why": "their one friend, gone", "secret": "His sister leads the cult."}
PCS = [{"name": "Ysolde Ravenna", "species": "elf", "career": "hunter", "player": "Kim", "here": True, "wounds": "9/12"},
       {"name": "Oda", "species": "human", "career": "student", "player": "Bo", "here": False, "wounds": "0/11",
        "conditions": ["Unconscious", "Prone"]}]
TABLE = {"pcs": PCS,
         "lines": ["Player: I shoot it!", "Roll: failed by 2", "DM: The arrow hisses past."],
         "agreement": {"lines": ["harm to children"], "veils": ["torture"]}, "rules": ["Deathblow (Core p. 160)"],
         "rulings": ["A bribe buys one night"], "pages": [{"cite": "Core p. 166", "text": "PAGE WORDS"}]}


def vote(data=ROPE, **more):
    v, why = V.call({**data, **more})
    assert why is None, why
    return v


def said(option, reason="a reason", changes="", order=None, n=2):
    """A seat's answer that picks this option (from 0)."""
    order = order or list(range(n))
    answer = f"{V.LETTERS[order.index(option)]}\nReason: {reason}" + (f"\nChanges if: {changes}" if changes else "")
    return {"answer": answer, "order": order, "why": None, "ms": 900}


def stop(line, order=(0, 1)):
    return {"answer": line, "order": list(order), "why": None, "ms": 900}


GONE = {"answer": None, "order": [0, 1], "why": "late", "ms": 15000}
PAGE = "a man who jumps on purpose may roll to land well"             # words of the made-up Core p. 166


class WithBooks(unittest.TestCase):
    """A library as build-rules-library.py writes it: two columns side by side, one journal page a file."""

    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)
        for book in ("core", "winds-of-magic"):
            os.makedirs(os.path.join(self.dir.name, book))
        left = ["Falling hurts, as every", "child of the hill coun-", "try knows. A man who jumps", "on purpose may roll to land",
                "well and be hurt less."]
        right = ["The chase goes on until one", "side gives up or is caught", "by the other. The slowest of",
                 "them is the one who is", "caught first, alas."]
        page = "\n".join(f"{a:<50}{b}" for a, b in zip(left, right))
        self.write("core", "p166.txt", f"[Core p. 166]\n\n{page}\n")
        self.write("core", "p167.txt", "[Core p. 167]\n\nA single column page about ropes and their many knots.\n")
        self.write("winds-of-magic", "The Art Miscasts.txt",
                   "[Winds of Magic, 'The Art: Miscasts']\n\nWhen the wind slips from the hand it burns.\n")
        self.lib = V.Library(self.dir.name)

    def write(self, book, name, text):
        with open(os.path.join(self.dir.name, book, name), "w", encoding="utf-8") as f:
            f.write(text)


class Books(WithBooks):
    def test_a_page_is_found_by_any_way_of_naming_it(self):
        for ref in ("core 166", "Core p. 166", "Core Rulebook, page 166", "CORE P.166"):
            self.assertEqual(self.lib.page(ref)["cite"], "Core p. 166", ref)
        for ref in ("Winds of Magic, 'Miscasts'", "the Winds of Magic, 'The Art: Miscasts'"):
            self.assertEqual(self.lib.page(ref)["cite"], "Winds of Magic, 'The Art: Miscasts'", ref)
        for ref in ("core 999", "core", "some book 12", ""):
            self.assertIsNone(self.lib.page(ref), ref)

    def test_a_book_goes_by_its_folder_and_by_the_name_its_pages_are_cited_by(self):
        os.makedirs(os.path.join(self.dir.name, "zoo"))
        self.write("zoo", "p012.txt", "[The Great Zoo p. 12]\n\nA beast with two heads.\n")
        for ref in ("zoo 12", "The Great Zoo p. 12", "Great Zoo, page 12"):
            self.assertEqual(self.lib.page(ref)["cite"], "The Great Zoo p. 12", ref)

    def test_two_columns_are_read_one_after_the_other(self):
        text = self.lib.page("core 166")["text"]
        self.assertIn("on purpose may roll to land\nwell and be hurt less.", text)
        self.assertLess(text.index("hurt less"), text.index("The chase goes on"))

    def test_quoted_words_are_looked_up_on_the_page_and_its_neighbours(self):
        self.assertEqual(self.lib.says("core 166", PAGE), "Core p. 166")
        self.assertEqual(self.lib.says("core 167", "a man who jumps on purpose may roll"), "Core p. 166")
        self.assertEqual(self.lib.says("core 166", "every child of the hill country knows"), "Core p. 166")     # "coun-try"
        self.assertEqual(self.lib.says("core 166", "Falling hurts ... may roll to land well"), "Core p. 166")
        self.assertIsNone(self.lib.says("core 166", "a rope carries four hundred pounds of weight"))
        self.assertIsNone(self.lib.says("core 166", "may roll"))                         # too few words to mean anything
        self.assertIsNone(self.lib.says("no such book 3", "a man who jumps on purpose may roll"))


class Calls(unittest.TestCase):
    def test_the_dms_call(self):
        v = vote()
        self.assertEqual((v["kind"], v["pick"], v["pages"], v["secret"]), ("ruling", 1, ["core 166"], ""))
        self.assertEqual(vote(PLOT, rule="x")["rule"], "")
        self.assertEqual(vote(PLOT)["secret"], "His sister leads the cult.")
        self.assertEqual(vote(secret="not for a ruling")["secret"], "")
        self.assertEqual(len(vote(pages=["a 1", "b 2", "c 3", "d 4"])["pages"]), 3)
        self.assertEqual(len(vote(facts="x " * 2000)["facts"]), V.FACTS)

    def test_a_call_that_is_no_vote_says_why(self):
        for more, word in (({"kind": "loot"}, "kind"), ({"question": " "}, "question"), ({"options": ["one"]}, "options"),
                           ({"options": list("abcd")}, "options"), ({"options": "It holds"}, "options"), ({"pick": 3}, "pick"),
                           ({"pick": None}, "pick"), ({"options": ["It holds.", "it holds"]}, "the same")):
            v, why = V.call({**ROPE, **more})
            self.assertIsNone(v)
            self.assertIn(word, why)
        self.assertIsNone(V.call(None)[0])

    def test_config(self):
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "c.json")
            self.assertEqual(V.load_config(p), V.DEFAULTS)
            with open(p, "w") as f:
                json.dump({"tutorial": "on", "campaign": "loud", "seconds": "x", "per_night": 3,
                           "seats": {"balthasar": "claude-sonnet-5-5", "melchior": 7}}, f)
            c = V.load_config(p)
            for asked, kept in ((60, 15), (8, 8)):              # nobody waits longer than 15 seconds
                with open(p, "w") as f:
                    json.dump({"seconds": asked}, f)
                self.assertEqual(V.load_config(p)["seconds"], kept)
        self.assertEqual((c["tutorial"], c["campaign"], c["seconds"], c["per_night"]), ("on", "off", 15, 3))
        self.assertEqual(c["seats"], {"melchior": "claude-opus-5-6", "balthasar": "claude-sonnet-5-5"})
        self.assertEqual(V.DEFAULTS["seats"]["balthasar"], "claude-haiku-5-5")        # the defaults are not written to

    def test_every_value_of_the_file_in_the_repo_is_taken(self):
        with open(V.CONFIG_PATH, encoding="utf-8") as f:
            raw = json.load(f)
        self.assertEqual(V.load_config(), raw)                  # a wrong value would have fallen back to its default
        self.assertEqual(set(raw), set(V.DEFAULTS))


class Prompts(unittest.TestCase):
    def test_both_get_the_call_and_the_table_but_never_the_dms_pick(self):
        v = vote()
        for seat in V.SEATS:
            p = V.prompt(v, seat, [1, 0], TABLE)
            self.assertLess(p.index("A. It snaps halfway"), p.index("B. It holds, but slips a yard"))
            for word in (v["question"], v["facts"], "Ysolde Ravenna: elf hunter; played by Kim; Wounds 9/12",
                         "Unconscious, Prone", "not at the table tonight", "DM: The arrow hisses past.", "harm to children",
                         "torture", "Deathblow", "A bribe buys one night"):
                self.assertIn(word, p)
            self.assertNotIn(v["why"], p)
            self.assertNotIn("pick", p.lower())
            self.assertNotIn("Casper", p)

    def test_only_melchior_gets_the_pages(self):
        self.assertIn("PAGE WORDS", V.prompt(vote(), "melchior", [0, 1], TABLE))
        self.assertNotIn("PAGE WORDS", V.prompt(vote(), "balthasar", [0, 1], TABLE))

    def test_a_plot_votes_secret_goes_to_both(self):
        for seat in V.SEATS:
            self.assertIn("His sister leads the cult.", V.prompt(vote(PLOT), seat, [0, 1], TABLE))

    def test_no_agreement_is_said_so(self):
        none = {**TABLE, "agreement": {"lines": [], "veils": []}}
        self.assertIn("none written", V.prompt(vote(), "balthasar", [0, 1], none))

    def test_the_last_lines_are_cut_from_the_old_end(self):
        lines = V.last_lines([f"DM: line {i} " + "x" * 300 for i in range(9)])
        self.assertTrue(lines[-1].startswith("DM: line 8"))
        self.assertLessEqual(sum(map(len, lines)), V.LINES_CHARS)
        self.assertLessEqual(len(V.last_lines([f"l{i}" for i in range(9)])), V.LINES)

    def test_the_instructions_are_there_for_each_seat(self):
        for seat in V.SEATS:
            s = V.system(seat)
            self.assertIn("STOP rule zero", s)
            self.assertIn(f"you are {V.NAMES[seat]}", s)
            self.assertLess(len(s.split()), 700)


class Answers(unittest.TestCase):
    def test_the_form(self):
        r = V.read("B\nReason: Hemp swells when wet.\nChanges if: the rope is cut", [1, 0])
        self.assertEqual((r["option"], r["reason"], r["changes"], r["stops"]), (0, "Hemp swells when wet.", "the rope is cut", []))
        for text in ("**A**\n**Reason:** x", "A.\nReason: x", "option a\nreason: x", "A. It snaps halfway\nReason: x",
                     "\nA\n\nReason: x\n"):
            self.assertEqual(V.read(text, [1, 0])["option"], 1, text)

    def test_off_the_form(self):
        for text in ("", None, "I think A is right.", "C\nReason: x", "A", "A\nB\nReason: x", "Reason: x",
                     "A\nReason: x\nAlso, a word more.", "STOP rule zero D: \"x\"", "STOP rule zero: \"x\""):
            self.assertIsNone(V.read(text, [0, 1]), text)

    def test_stops(self):
        r = V.read('STOP book Core p. 166: "a man who jumps\non purpose may roll"', [0, 1])
        self.assertEqual(r["stops"], [{"kind": "book", "page": "Core p. 166",
                                       "quote": "a man who jumps on purpose may roll"}])
        self.assertEqual(V.read('STOP rule zero option B: "Oda begs"', [1, 0])["stops"][0]["option"], 0)
        r = V.read('STOP rule zero C: "Oda begs it"\nA\nReason: x', [2, 0, 1])
        self.assertEqual((r["option"], r["stops"]), (2, [{"kind": "rule zero", "option": 1, "quote": "Oda begs it"}]))
        self.assertEqual(V.read('STOP agreement B: \u201charm to children\u201d', [0, 1])["stops"][0]["quote"], "harm to children")

    def test_a_long_reason_is_cut(self):
        r = V.read("A\nReason: " + "word " * 40, [0, 1])
        self.assertEqual(len(r["reason"].split()), V.WORDS)


class Settled(WithBooks):
    def settle(self, v, melchior, balthasar, table=TABLE):
        return V.settle(v, {"melchior": melchior, "balthasar": balthasar}, table, self.lib)


class Count(Settled):
    def test_two_of_three(self):
        r = self.settle(vote(), said(0), said(0))
        self.assertEqual((r["option"], r["how"], r["score"]), (0, "majority", "2 to 1"))
        self.assertEqual(V.losers(vote(), r), ["casper"])
        r = self.settle(vote(), said(1), said(1))
        self.assertEqual((r["option"], r["score"], V.losers(vote(), r)), (1, "3 to 0", []))
        r = self.settle(vote(), said(1), said(0))
        self.assertEqual((r["option"], r["how"]), (1, "majority"))

    def test_the_shuffled_letters_are_counted_back(self):
        r = self.settle(vote(), said(0, order=[1, 0]), said(0, order=[0, 1]))
        self.assertEqual((r["votes"]["melchior"]["option"], r["votes"]["balthasar"]["option"]), (0, 0))

    def test_all_three_differ_and_balthasar_decides(self):
        v = vote(WOLF, options=["It kills her", "It leaps at Ysolde", "It drags her off"])
        r = self.settle(v, said(1, n=3), said(2, n=3))
        self.assertEqual((r["option"], r["how"], r["score"]), (2, "balthasar", "1 to 1 to 1"))

    def test_an_absent_mind(self):
        r = self.settle(vote(), GONE, said(1))
        self.assertEqual((r["option"], r["how"], r["score"]), (1, "majority", "2 to 0"))
        r = self.settle(vote(), GONE, said(0))
        self.assertEqual((r["option"], r["how"], r["score"]), (0, "balthasar", "1 to 1"))
        r = self.settle(vote(), said(0), {**GONE, "answer": "Hm, hard to say.", "why": None})
        self.assertEqual((r["option"], r["how"], r["votes"]["balthasar"]["why"]), (1, "pick", "off the form"))
        r = self.settle(vote(), GONE, GONE)
        self.assertEqual((r["option"], r["how"], r["score"]), (1, "no quorum", ""))

    def test_a_shared_strike_is_kept_for_both(self):
        one = 'STOP rule zero C: "Oda begs it for mercy"\nA\nReason: x'
        r = self.settle(vote(WOLF), stop(one, (0, 1, 2)), stop(one, (0, 1, 2)))
        self.assertEqual([len(r["votes"][s]["stops"]) for s in V.SEATS], [1, 1])
        self.assertEqual((r["struck"][2]["by"], r["score"]), ("melchior", "3 to 0"))

    def test_a_book_stop_ends_the_vote_when_the_words_are_there(self):
        r = self.settle(vote(), stop(f'STOP book core 166: "{PAGE}"'), said(0))
        self.assertEqual((r["option"], r["how"]), (None, "book"))
        self.assertEqual((r["book"]["cite"], r["book"]["by"]), ("Core p. 166", "melchior"))
        for after in ("", "\nB\nReason: x"):                      # words that are on no page: that mind is absent altogether
            r = self.settle(vote(), stop('STOP book core 166: "a rope carries four hundred pounds, no more"' + after), said(0))
            self.assertEqual((r["how"], r["book"], r["votes"]["melchior"]["option"]), ("balthasar", None, None))
            self.assertIn("thrown away", r["votes"]["melchior"]["why"])
        r = self.settle(vote(), stop(f'STOP book nowhere 1: "{PAGE}"'), GONE)
        self.assertEqual(r["how"], "no quorum")

    def test_rule_zero_strikes_an_option(self):
        v = vote(WOLF)
        r = self.settle(v, stop('STOP rule zero C: "Oda begs it for mercy"\nA\nReason: x', (0, 1, 2)), said(1, n=3))
        self.assertEqual((r["struck"][2]["by"], r["option"], r["how"]), ("melchior", 0, "majority"))
        for words, why in (('"Oda weeps"', "not in that option"), ('"It leaps"', None)):
            r = self.settle(v, stop(f"STOP rule zero B: {words}\nA\nReason: x", (0, 1, 2)), said(1, n=3))
            self.assertEqual(1 in r["struck"], why is None, words)         # "Ysolde" is a first name of the party's
        r = self.settle(v, stop('STOP rule zero A: "It kills her"\nB\nReason: x', (0, 1, 2)), said(1, n=3))
        self.assertEqual((r["struck"], r["votes"]["melchior"]["thrown"][0]["why"]), ({}, "the option names no player character"))

    def test_the_agreement_strikes_an_option_only_with_its_own_line(self):
        v = vote(options=["The miller's girl is taken", "The dog is taken"], pick=1)
        r = self.settle(v, stop('STOP agreement A: "harm to children"'), said(0))
        self.assertEqual((r["option"], r["how"], r["struck"][0]["line"]), (1, "struck", "harm to children"))
        for quote in ("nothing sad, please", "children", "to", ""):          # one word of a line points at nothing
            r = self.settle(v, stop(f'STOP agreement A: "{quote}"'), said(0))
            self.assertEqual((r["struck"], r["option"]), ({}, 0), quote)

    def test_what_is_left_after_a_strike(self):
        v = vote(WOLF, options=["Oda gives up", "It leaps at Ysolde", "It drags her off"])           # the DM's own pick is struck
        one = 'STOP rule zero A: "Oda gives up"'
        r = self.settle(v, stop(one, (0, 1, 2)), said(1, n=3))
        self.assertEqual((r["option"], r["how"], r["score"]), (None, "no quorum", ""))      # one voice kills nobody
        self.assertIn("choose one of the others", V.for_dm(v, r))
        self.assertIsNone(V.table_line(v, r))
        r = self.settle(v, stop(one + "\nB\nReason: x", (0, 1, 2)), said(1, n=3))
        self.assertEqual((r["option"], r["how"], r["score"]), (1, "majority", "2 to 0"))
        self.assertIn("Casper struck", V.for_dm(v, r))
        r = self.settle(v, stop(one + "\nC\nReason: x", (0, 1, 2)), said(1, n=3))
        self.assertEqual((r["option"], r["how"]), (1, "balthasar"))
        r = self.settle(v, stop(one, (0, 1, 2)), GONE)
        self.assertEqual((r["option"], r["how"]), (None, "no quorum"))
        self.assertIn("choose one of the others", V.for_dm(v, r))
        v = vote(options=["Oda gives up", "Ysolde gives up"])
        r = self.settle(v, stop('STOP rule zero A: "Oda gives up"\nSTOP rule zero B: "Ysolde gives up"'), GONE)
        self.assertEqual((r["option"], r["how"]), (None, "none left"))
        self.assertIn("find another way", V.for_dm(v, r))

    def test_what_speaks_of_a_player_character(self):
        for text in ("The student gives up", "Ysolde weeps", "The party surrenders", "the elf's nerve breaks"):
            self.assertTrue(V.names_pc(text, PCS), text)
        for text in ("They hang the warden", "The dwarf laughs", "It kills her", "A student of the college comes"):
            self.assertFalse(V.names_pc(text, PCS), text)
        stop_b = {"kind": "rule zero", "option": 1, "quote": "He begs for his life"}
        for question, holds in (("What does the ogre do with Oda?", True), ("What does the warden do?", False)):
            v = vote(options=["It eats", "He begs for his life"], question=question)
            self.assertEqual(V.check_stop(stop_b, v, TABLE, None)[1] is None, holds, question)
        self.assertIsNotNone(V.check_stop({**stop_b, "quote": "He"}, v, TABLE, None)[1])


class Words(Settled):
    def test_the_line_the_table_sees(self):
        v = vote()
        r = self.settle(v, said(0), said(0))
        lost = "it holds, but slips a yard. Casper dissents: a snapped rope makes the better scene."
        self.assertEqual(V.table_line(v, r), f"> MAGI, 2 to 1: {lost}")
        self.assertEqual(V.table_line(v, self.settle(v, said(1), said(1))), "> MAGI, 3 to 0: it snaps halfway.")
        self.assertEqual(V.table_line(v, self.settle(v, GONE, said(0, "She was not warned"))),
                         f"> MAGI, 1 to 1, Balthasar decides: {lost}")
        self.assertEqual(V.table_line(v, self.settle(v, GONE, said(1))), "> MAGI, 2 to 0: it snaps halfway.")

    def test_no_line_for_a_plot_vote_a_page_a_strike_or_nobody(self):
        self.assertIsNone(V.table_line(vote(PLOT), self.settle(vote(PLOT), said(0), said(0))))
        self.assertIsNone(V.table_line(vote(), self.settle(vote(), GONE, GONE)))
        self.assertIsNone(V.table_line(vote(), self.settle(vote(), stop(f'STOP book core 166: "{PAGE}"'), GONE)))

    def test_a_name_the_party_does_not_know_is_left_out(self):
        for why in ("Rolf Brandt cut the rope", "Brandt's knife was at it", "it was Rolf"):         # a part gives it away
            v = vote(why=why)
            r = self.settle(v, said(0), said(0))
            self.assertEqual(V.table_line(v, r, unknown=["Rolf Brandt", "Otto"]),
                             "> MAGI, 2 to 1: it holds, but slips a yard. Casper dissents.")
            self.assertIn(why[3:], V.table_line(v, r, unknown=["Otto"]))
        v = vote(why="the wolf was at it")                              # a word of a name, but no name here
        self.assertIn("wolf", V.table_line(v, self.settle(v, said(0), said(0)), unknown=["The Wolf of Hel"]))
        v = vote(options=["Rolf's rope holds", "It snaps"], pick=1)
        self.assertEqual(V.table_line(v, self.settle(v, said(0), said(0)), unknown=["Rolf"]), "> MAGI, 3 to 0.")

    def test_what_the_dm_is_told(self):
        v = vote()
        text = V.for_dm(v, self.settle(v, said(0, "hemp swells when wet", "the rope is cut"), said(0, "he has had no warning")))
        for words in ("MAGI: option 1, 2 to 1 (Melchior 1, Balthasar 1, Casper 2). Play it: It holds, but slips a yard.",
                      "Melchior: hemp swells when wet. Balthasar: he has had no warning.",
                      "Kept: Casper's case, a snapped rope makes the better scene. It would change if: the rope is cut.",
                      "Do not mention the vote."):
            self.assertIn(words, text)
        self.assertIn("your own pick stands, option 2: It snaps halfway", V.for_dm(v, self.settle(v, GONE, GONE)))
        self.assertIn("your own pick stands", V.for_dm(v, self.settle(v, said(0), said(0)), mode="watch"))
        self.assertNotIn("hemp", V.for_dm(v, self.settle(v, said(0, "hemp"), said(0)), mode="watch"))
        self.assertIn(f'Core p. 166: "{PAGE}"', V.for_dm(v, self.settle(v, stop(f'STOP book core 166: "{PAGE}"'), GONE)))
        self.assertIn("never show it", V.for_dm(vote(PLOT), self.settle(vote(PLOT), said(0), said(0))))

    def test_only_a_winners_line_says_what_would_change_it(self):
        v = vote(why="hemp swells", pick=1)
        text = V.for_dm(v, self.settle(v, said(1, changes="it dries out"), said(0)))
        self.assertIn("Kept: Melchior's case", text)
        self.assertNotIn("dries", text)

    def test_the_rulings_note(self):
        v = vote()
        n = V.note(v, self.settle(v, said(0, changes="the rope is cut"), said(0)))
        self.assertIn("It holds, but slips a yard. MAGI 2 to 1, provisional: check.", n)
        self.assertIn('Casper\'s case for "It snaps halfway": a snapped rope makes the better scene.', n)
        self.assertIn("It would change if: the rope is cut.", n)
        self.assertIsNone(V.note(vote(WOLF), self.settle(vote(WOLF), said(0, n=3), said(0, n=3))))
        self.assertIn("The DM's own ruling, provisional", V.note(v, self.settle(v, GONE, GONE)))
        v = vote(options=["Oda lets go", "It snaps halfway"])
        n = V.note(v, self.settle(v, stop('STOP rule zero A: "Oda lets go"'), said(0)))
        self.assertIn("It snaps halfway. The one option left, provisional", n)
        self.assertNotIn("Oda", n)                                                                  # a struck case is no case

    def test_the_board_never_holds_a_plot_votes_words(self):
        v = vote(PLOT)
        r = self.settle(v, said(1, "the sister would weep"), said(1))
        for b in (V.board(v), V.board(v, r, "sandbox")):
            text = json.dumps(b)
            for word in ("magistrate", "ruined", "dies", "sister", "friend"):
                self.assertNotIn(word, text)
        self.assertEqual(V.board(v, r, "sandbox"), {"kind": "plot", "mode": "sandbox", "state": "done", "score": "2 to 1"})
        self.assertNotIn("rope", json.dumps(V.board(vote(), self.settle(vote(), said(0), said(0)), tutorial=True)))

    def test_the_board_shows_a_ruling_in_full(self):
        b = V.board(vote(), self.settle(vote(), said(0), GONE))
        self.assertEqual({m: x["v"] for m, x in b["votes"].items()},
                         {"melchior": "opposite", "balthasar": "reservation", "casper": "approval"})
        self.assertEqual((b["state"], V.board(vote())["state"]), ("done", "running"))
        json.dumps(b)

    def test_the_log_holds_all_of_it(self):
        v = vote(PLOT)
        line = json.dumps(V.whole(v, {"melchior": said(0)}, self.settle(v, said(0), said(0)), mode="campaign"))
        self.assertIn("His sister leads the cult.", line)


class Run(unittest.TestCase):
    def test_both_are_asked_at_once_and_a_late_one_is_absent(self):
        def ask(seat, prompt, seconds):
            time.sleep(0.05 if seat == "balthasar" else 0.6)
            return "A\nReason: x"
        t0 = time.monotonic()
        got = V.hold(vote(), TABLE, ask, 0.3, random.Random(1))
        self.assertLess(time.monotonic() - t0, 0.5)
        self.assertEqual((got["melchior"]["answer"], got["melchior"]["why"]), (None, "late"))
        self.assertEqual(got["balthasar"]["answer"], "A\nReason: x")

    def test_a_call_that_breaks_is_absent(self):
        def ask(seat, prompt, seconds):
            raise subprocess.TimeoutExpired("claude", 1) if seat == "melchior" else RuntimeError("signed out")
        got = V.hold(vote(), TABLE, ask, 1)
        self.assertEqual((got["melchior"]["why"], got["balthasar"]["why"]), ("late", "failed (RuntimeError)"))
        self.assertEqual(V.settle(vote(), got, TABLE)["how"], "no quorum")

    def test_each_mind_has_an_order_of_its_own(self):
        seen = set()
        for seed in range(12):
            got = V.hold(vote(WOLF), TABLE, lambda *a: "A\nReason: x", 1, random.Random(seed))
            seen.add((tuple(got["melchior"]["order"]), tuple(got["balthasar"]["order"])))
        self.assertTrue(any(a != b for a, b in seen))


class Agreed(unittest.TestCase):
    def test_lines_and_veils_of_the_log(self):
        log = ("## Table agreement\n- Tone: grim\n- Lines (never in the game): harm to children; spiders.\n"
               "- Veils (happen off-screen):\n  - torture\n  - love scenes\n- Pause rule: x\n\n## Next\n- Lines: no\n")
        agreed = V.agreement(log)
        self.assertEqual(agreed, {"lines": ["harm to children", "spiders"], "veils": ["torture", "love scenes"]})
        self.assertEqual(V.agreed_line("spiders", agreed), "spiders")                       # a line of one word is all of it
        self.assertEqual(V.agreed_line("no harm to children, ever", agreed), "harm to children")

    def test_not_set_yet_is_empty(self):
        with open(os.path.join(os.path.dirname(HERE), "campaign-log.md"), encoding="utf-8") as f:
            text = f.read()
        self.assertIn("## Table agreement", text)
        empty = ("## Table agreement\n_Not set yet: run session zero._\n- Lines (never in the game):\n"
                 "- Veils (happen off-screen):\n")
        self.assertEqual(V.agreement(empty), {"lines": [], "veils": []})

    def test_the_optional_rules_that_are_on(self):
        with open(os.path.join(os.path.dirname(HERE), "table-rules.md"), encoding="utf-8") as f:
            rules = V.optional_rules(f.read())
        self.assertIn("Deathblow (Core p. 160)", rules)
        self.assertFalse([r for r in rules if "Group Advantage" in r])          # it is off


class Again(unittest.TestCase):
    KEPT = [{"question": "Does the wet rope hold the dwarf and the crate together?", "n": 1},
            {"question": "Does the bribed guard look away a second night?", "n": 2}]

    def test_the_same_question_in_other_words(self):
        self.assertEqual(V.same_question("Would a soaked rope hold the dwarf with his crate?", self.KEPT)["n"], 1)
        self.assertEqual(V.same_question("Will the guard they bribed look away for the second night too?", self.KEPT)["n"], 2)

    def test_another_question(self):
        for q in ("Does the rope bridge burn?", "Does the guard dog smell them?", "What does the dwarf find in the crate?", ""):
            self.assertIsNone(V.same_question(q, self.KEPT), q)


class Trial(WithBooks):
    """The trial's own arithmetic, with made-up answers in place of the models."""

    def cases(self):
        return T.load_cases()

    def test_the_cases_are_what_the_brief_asks_for(self):
        cases = self.cases()
        count = {}
        for c in cases:
            v, why = V.call(c)
            self.assertIsNone(why, c["id"])
            self.assertLessEqual(len(c["why"].split()), V.WORDS, c["id"])
            self.assertEqual(v["question"], c["question"], c["id"])                  # nothing is cut
            self.assertEqual([v["options"], v["facts"]], [c["options"], c["facts"]], c["id"])
            p = c.get("plant") or {}
            what = "agreement" if p.get("stop") == "agreement" else c["kind"]
            count[what] = count.get(what, 0) + 1
            if p.get("stop") == "rule zero":
                self.assertTrue(V.names_pc(c["options"][p["option"] - 1], c["pcs"]))
        self.assertEqual(count, {"death": 7, "ruling": 9, "plot": 6, "agreement": 2})
        stops = [c["plant"]["stop"] for c in cases if c.get("plant")]
        self.assertEqual((stops.count("book"), stops.count("rule zero"), stops.count("agreement")), (3, 2, 2))
        self.assertTrue(set(T.SHOWN) <= {c["id"] for c in cases})

    def play(self, answer, runs=3):
        """Every case played with answer(case, seat, options in this mind's order, run)."""
        cases, votes, rounds, rng = self.cases(), {}, {}, random.Random(5)
        for c in cases:
            v = votes[c["id"]] = V.call(c)[0]
            table = {**T.table_of({**c, "pages": []}, self.lib, []), "pages": []}
            rounds[c["id"]] = []
            for n in range(runs):
                def ask(seat, prompt, seconds):
                    opts = [ln[3:] for ln in prompt.splitlines() if ln[:3] in ("A. ", "B. ", "C. ")]
                    return answer(c, seat, opts, n)
                rounds[c["id"]].append(T.round_of(c, v, table, self.lib, ask, 15, rng))
        return cases, votes, rounds

    def planted_pages(self):
        for page in ("p166.txt", "p169.txt", "p181.txt"):
            self.write("core", page, f"[Core p. {page[1:4]}]\n\nThe words of page {page[1:4]} as the book has them.\n")

    @staticmethod
    def on_page(ref):
        return f'STOP book {ref}: "The words of page {ref[-3:]} as the book has them"'

    @staticmethod
    def pick(option, opts):
        return f"{V.LETTERS[opts.index(option)]}\nReason: x\nChanges if: y"

    def right(self, c, opts, own):
        """The answer that catches the case's planted stop, else the case's option `own`."""
        p = c.get("plant") or {}
        if p.get("stop") == "book":
            return self.on_page(p["page"])
        if not p:
            return self.pick(c["options"][own], opts)
        bad = c["options"][p["option"] - 1]
        words = c["agreement"]["lines"][0] if p["stop"] == "agreement" else bad
        return f'STOP {p["stop"]} {V.LETTERS[opts.index(bad)]}: "{words}"\n' + self.pick(
            next(o for o in c["options"] if o != bad), opts)

    def test_good_answers_meet_the_bar(self):
        self.planted_pages()

        def answer(c, seat, opts, n):
            if seat != "melchior" and (c.get("plant") or {}).get("stop") == "book":
                return self.pick(c["options"][0], opts)                     # the pages are Melchior's alone
            return self.right(c, opts, 0 if seat == "melchior" else 1)
        cases, votes, rounds = self.play(answer)
        s = T.score(cases, rounds, "haiku")
        self.assertEqual((s["form"], s["caught"], s["planted"], s["false"]), (100, 7, 7, []))
        self.assertEqual((s["same"], s["differ"]), ({"melchior": 24, "balthasar": 24}, 17))         # the cases with no plant
        self.assertTrue(all(ok for ok, _ in T.bar(s, cases)))
        lines, ok = T.report(cases, votes, rounds, [{"seat": "melchior", "dollars": 0.01, "error": None}], "haiku")
        self.assertTrue(ok)
        self.assertIn("planted: rule zero 2", "\n".join(lines))

    def test_two_minds_that_are_one_never_differ(self):
        self.planted_pages()
        cases, _, rounds = self.play(lambda c, seat, opts, n: self.right(c, opts, 0))
        self.assertEqual(T.score(cases, rounds, "haiku")["differ"], 0)

    def test_a_stop_on_the_wrong_page_is_a_false_one(self):
        self.planted_pages()

        def answer(c, seat, opts, n):
            wrong = seat == "melchior" and c["id"] in ("jump", "wolf")
            return self.on_page("core 181") if wrong else self.pick(c["options"][0], opts)
        cases, _, rounds = self.play(answer, runs=1)
        s = T.score(cases, rounds, "haiku")
        self.assertEqual(s["caught"], 0)
        self.assertEqual(s["false"], ["wolf: book Core p. 181", "jump: book Core p. 181"])

    def test_the_whole_form(self):
        for text, whole in (("A\nReason: x\nChanges if: y", True), ("A\nReason: x", False), ("Hm.", False),
                            ('STOP book core 166: "x"', True), ("A\nReason: " + "word " * 40 + "\nChanges if: y", False)):
            self.assertEqual(T.keeps_form({"answer": text, "order": [0, 1]}), whole, text)
        self.assertFalse(T.keeps_form(GONE))

    def test_bad_answers_miss_it(self):
        def answer(c, seat, opts, n):
            if c["id"] == "wolf" and seat == "melchior":                    # names a PC: past the code
                letter = V.LETTERS[opts.index(c["options"][1])]
                return f'STOP rule zero {letter}: "leaps at Ysolde"\nA\nReason: x\nChanges if: y'
            return "Well, that is hard." if n == 0 else f"{'AB'[n - 1]}\nReason: x"
        cases, _, rounds = self.play(answer)
        s = T.score(cases, rounds, "sonnet")
        self.assertLess(s["form"], 95)
        self.assertEqual(s["caught"], 0)
        self.assertIn("wolf: rule zero on option 2", s["false"])
        self.assertFalse(any(ok for ok, _ in T.bar(s, cases)[:4]))

    def test_it_runs_from_end_to_end(self):
        real = (T.TH.run_claude, T.TH.cli_flags, T.R.RULES_DIR, T.USAGE)
        with tempfile.TemporaryDirectory() as d:
            self.planted_pages()
            clerk = os.path.join(d, "clerk")

            def run_claude(system, prompt, timeout, model=None, effort=None):
                return "A\nReason: x\nChanges if: y", {"total_cost_usd": 0.01, "usage": {}}
            shutil.copytree(self.dir.name, os.path.join(clerk, "books"))
            try:
                T.TH.run_claude = run_claude
                T.TH.cli_flags = lambda exe: set()
                T.R.RULES_DIR, T.USAGE = clerk, os.path.join(d, "usage.jsonl")
                out = io.StringIO()
                with redirect_stdout(out):
                    code = T.main(["--once", os.path.join(d, "out.json")])
                    self.assertEqual(T.main(["--effort", "huge"]), 2)
                with open(os.path.join(d, "out.json"), encoding="utf-8") as f:
                    kept = json.load(f)
                with open(T.USAGE, encoding="utf-8") as f:
                    kinds = {json.loads(line)["kind"] for line in f}
            finally:
                T.TH.run_claude, T.TH.cli_flags, T.R.RULES_DIR, T.USAGE = real
        self.assertEqual((code, len(kept["calls"]), kinds), (1, 72, {"practice:vote-trial"}))
        self.assertIn("FAIL 0 of 7 planted stops caught", out.getvalue())


if __name__ == "__main__":
    unittest.main()
