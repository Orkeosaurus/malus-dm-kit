"""A rolled character for recurring NPCs, the bridge's side (issue #96): who is owed, the marker on a filed card and a
first meet, the summary piece, what never reaches a player, the owed pass.  python -m unittest test_quirks -v"""
import os
import shutil
import tempfile
import unittest

import notes as NT
import npc_cards as N
import pages as P
import quirks as Q
import rolled as RL


def card(name="Rolf Brandt", source="improvised 2026-12-16", status="alive", met="false", role="pedlar", seen_as="Pedlar",
         rolled=None, actor="", extra=""):
    rl = "" if rolled is None else f"rolled: {rolled}\n"
    return (f"---\nname: {name}\naliases: []\nrole: {role}\nplace: The Red Moon\nstatus: {status}            # alive | dead | gone\n"
            f"met: {met}\nsource: {source}\nactor: {actor}\nseen_as: {seen_as}\ntoken:                   # the known picture\n{rl}---\n"
            f"## Wants\n- To sell his pots.\n\n{extra}## Players know\nA thin man with a pack of pots.\n")


ROLLED = [("Trait", "Gloomy"), ("Motivation", "Revenge"), ("Ambition", "To restore the family name"),
          ("Quirk", "Deeply in debt to the wrong people"),
          ("Looks", "Missing more than half of their teeth (Up in Arms p. 116, roll 68)"),
          ("Manner", "No respect for personal space (Up in Arms p. 117, roll 31)"), ("Status", "Standard Reactions (Core p. 50)"),
          ("Eyes", "Pale Blue"), ("Hair", "Dark Brown"), ("Dooming", "Beware the man in red (roll 41)")]


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.cards = os.path.join(self.tmp, "npcs")
        os.makedirs(self.cards)
        self.paths = NT.Paths(self.cards, os.path.join(self.tmp, "log.md"), os.path.join(self.tmp, "handouts"), sandbox=True)

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def put(self, slug, text):
        with open(os.path.join(self.cards, slug + ".md"), "w", encoding="utf-8", newline="\n") as f:
            f.write(text)

    def get(self, slug):
        with open(os.path.join(self.cards, slug + ".md"), encoding="utf-8") as f:
            return f.read()

    def roll(self, slug, lines=ROLLED, value="character"):
        return RL.apply(RL.line(slug, value, lines, sandbox=True), self.paths)


class WhoIsOwed(unittest.TestCase):
    def owed(self, **kw):
        return N.owed(N.parse(card(**kw), "x.md"))

    def test_an_improvised_living_person_is(self):
        self.assertTrue(self.owed())
        self.assertTrue(self.owed(source="Improvised 12-16, the road"))

    def test_a_book_source_is_not(self):
        self.assertFalse(self.owed(source="Night of Blood p. 4"))
        self.assertFalse(self.owed(source=""))

    def test_any_rolled_value_is_not(self):
        for v in ("owed", "character", "hireling", "nemesis", "none"):
            self.assertFalse(self.owed(rolled=v), v)
        self.assertTrue(self.owed(rolled="                  # code's: leave blank"))

    def test_the_dead_and_gone_are_not(self):
        self.assertFalse(self.owed(status="dead"))
        self.assertFalse(self.owed(status="gone"))

    def test_greenskins_and_creatures_are_not(self):
        self.assertFalse(self.owed(role="Orc boss of the Broken Tusk"))
        self.assertFalse(self.owed(seen_as="A big goblin"))
        self.assertFalse(self.owed(role="a ghoul in the crypt"))
        self.assertFalse(self.owed(name="Old Grey", role="the miller's dog"))
        self.assertTrue(self.owed(role="rat catcher"), "a rat catcher is a person")
        self.assertTrue(self.owed(role="Ogre mercenary"), "an Ogre is one of the Empire's peoples")


class TheMarker(Base):
    def test_a_filed_card_for_an_improvised_person_says_owed(self):
        body = card()
        r = NT.file_block({"kind": "card", "target": "rolf-brandt", "body": body, "text": "[card rolf-brandt]", "open": False}, self.paths)
        self.assertEqual(r, "ok")
        got = self.get("rolf-brandt")
        self.assertEqual(RL.read(got)[0], "owed")
        self.assertEqual(got.replace("rolled: owed\n", ""), body, "every other line byte for byte")

    def test_a_filed_card_from_a_book_does_not(self):
        NT.file_block({"kind": "card", "target": "otto", "body": card(name="Otto", source="Enemy in Shadows p. 30"), "text": "[card otto]",
                       "open": False}, self.paths)
        self.assertEqual(RL.read(self.get("otto"))[0], "")

    def test_the_template_line_with_its_comment_is_set(self):
        body = card(rolled="                 # code's: leave blank")
        NT.file_block({"kind": "card", "target": "rolf", "body": body, "text": "[card rolf]", "open": False}, self.paths)
        self.assertIn("rolled: owed", self.get("rolf"))
        self.assertEqual(self.get("rolf").count("rolled:"), 1)

    def test_a_first_meet_marks_it(self):
        self.put("rolf-brandt", card())
        said = NT.set_card_lines("Card sandbox\\npcs\\rolf-brandt.md must say: met: true, token: pedlar, seen_as: Pedlar (not yet: met, token).",
                                 self.paths)
        self.assertIn("rolled: owed", said)
        c = N.parse(self.get("rolf-brandt"), "rolf-brandt.md")
        self.assertTrue(c["met"])
        self.assertEqual(c["rolled"], "owed")

    def test_a_meet_on_someone_already_met_does_not(self):
        self.put("rolf-brandt", card(met="true"))
        NT.set_card_lines("Card sandbox\\npcs\\rolf-brandt.md must say: met: true, token: pedlar, seen_as: Pedlar (not yet: token).", self.paths)
        self.assertEqual(N.parse(self.get("rolf-brandt"), "x.md")["rolled"], "")

    def test_a_meet_on_a_book_person_or_a_rolled_one_does_not(self):
        self.put("otto", card(name="Otto", source="Night of Blood p. 4"))
        self.put("grukk", card(name="Grukk", role="Orc boss"))
        self.put("ada", card(name="Ada", rolled="none"))
        for slug in ("otto", "grukk", "ada"):
            NT.set_card_lines(f"Card sandbox\\npcs\\{slug}.md must say: met: true (not yet: met).", self.paths)
        self.assertEqual(N.parse(self.get("otto"), "x.md")["rolled"], "")
        self.assertEqual(N.parse(self.get("grukk"), "x.md")["rolled"], "")
        self.assertEqual(N.parse(self.get("ada"), "x.md")["rolled"], "none")


class TheCard(Base):
    def test_the_lines_go_on_and_nothing_else_changes(self):
        before = card(rolled="owed")
        self.put("rolf-brandt", before)
        self.assertIn("rolled: character", self.roll("rolf-brandt"))
        after = self.get("rolf-brandt")
        section = "## Rolled\n" + "".join(f"- {k}: {v}\n" for k, v in ROLLED) + "\n"
        self.assertEqual(after.replace(section, "").replace("rolled: character", "rolled: owed"), before)
        self.assertEqual(RL.read(after), ("character", ROLLED))

    def test_no_rolled_line_reaches_a_player(self):
        self.put("rolf-brandt", card(met="true", rolled="owed"))
        self.roll("rolf-brandt")
        c = N.load(self.cards)["rolf-brandt"]
        pub = N.public(c)
        self.assertEqual(pub["text"], "A thin man with a pack of pots.")
        blob = repr(N.people({"x": c})) + repr(N.looks({"x": c}))
        for _, text in ROLLED:
            self.assertNotIn(text.split(" (")[0], blob)

    def test_the_summary_carries_the_main_lines(self):
        self.put("rolf-brandt", card(rolled="owed"))
        self.roll("rolf-brandt")
        s = N.summary(N.load(self.cards)["rolf-brandt"])
        self.assertIn("Rolled (true, yours alone): Trait Gloomy; Motivation Revenge; Ambition To restore the family name; "
                      "Quirk Deeply in debt to the wrong people; Looks Missing more than half of their teeth; "
                      "Manner No respect for personal space", s)
        for left_out in ("Pale Blue", "Dark Brown", "man in red", "Standard Reactions", "roll 68"):
            self.assertNotIn(left_out, s)
        self.assertLessEqual(len(s), N.ROLLED_SUMMARY_CHARS)
        self.assertTrue(s.endswith("Card: npcs\\rolf-brandt.md"))

    def test_a_card_with_no_roll_keeps_the_old_summary_room(self):
        long = card(extra="## Knows\n- " + "x" * 900 + "\n\n")
        self.assertLessEqual(len(N.summary(N.parse(long, "rolf.md"))), N.SUMMARY_CHARS)

    def test_again_and_drop_change_one_line_only(self):
        self.put("rolf-brandt", card(rolled="owed"))
        self.roll("rolf-brandt")
        first = self.get("rolf-brandt")
        RL.apply(RL.line("rolf-brandt", "character", [("Looks", "A broken nose (Up in Arms p. 116, roll 12)")], sandbox=True), self.paths)
        second = self.get("rolf-brandt")
        self.assertEqual(second, first.replace("Missing more than half of their teeth (Up in Arms p. 116, roll 68)",
                                               "A broken nose (Up in Arms p. 116, roll 12)"))
        RL.apply(RL.line("rolf-brandt", "character", drops=["Hair"], sandbox=True), self.paths)
        self.assertEqual(self.get("rolf-brandt"), second.replace("- Hair: Dark Brown\n", ""))


class TheBridgeSide(Base):
    def test_card_info_says_what_the_helper_needs(self):
        self.put("rolf-brandt", card(rolled="owed", actor="Rolf Brandt"))
        self.put("ada", card(name="Ada", rolled="owed"))
        self.put("dead-dan", card(name="Dan", status="dead", rolled="owed"))
        self.roll("ada", [("Trait", "Gloomy"), ("Looks", "Looks unremarkable (Up in Arms p. 116, roll 50)"), ("Eyes", "Green")])
        self.roll("dead-dan", [("Trait", "Kind")])
        got = Q.card_info(self.paths, "rolf-brandt")
        self.assertTrue(got["ok"] and got["exists"] and got["improvised"])
        self.assertEqual((got["name"], got["actor"], got["value"], got["rel"]), ("Rolf Brandt", "Rolf Brandt", "owed", "sandbox\\npcs\\rolf-brandt.md"))
        self.assertEqual(got["taken"]["trait"], ["gloomy"], "a dead person's line is free again; eyes repeat freely")
        self.assertEqual(got["taken"]["looks"], ["looks unremarkable"])
        self.assertFalse(got["creature_words"])
        self.assertFalse(Q.card_info(self.paths, "nobody")["exists"])
        self.assertFalse(Q.card_info(self.paths, "../x")["ok"])
        self.put("grukk", card(name="Grukk", role="Orc boss"))
        self.assertTrue(Q.card_info(self.paths, "grukk")["creature_words"])

    def test_the_do_line_is_one_the_do_list_allows(self):
        import do_lines as DL
        p = DL.parse(Q.do_line("rolf-brandt"), DL.load_registry(), mode="tutorial")
        self.assertEqual((p.get("macro"), p.get("action"), p.get("args")), ("DM Helper", "quirks", {"card": "rolf-brandt", "owed": True}))

    def test_clear_owed_takes_only_an_owed_line_off(self):
        self.put("grukk", card(name="Grukk", rolled="owed"))
        self.put("ada", card(name="Ada", rolled="none"))
        self.assertTrue(Q.clear_owed(self.paths, "grukk"))
        self.assertEqual(self.get("grukk"), card(name="Grukk"), "the line goes, every other byte stays")
        self.assertFalse(Q.clear_owed(self.paths, "ada"))
        self.assertFalse(Q.clear_owed(self.paths, "nobody"))

    def test_the_told_line_brings_the_guide_part(self):
        self.put("rolf-brandt", card(rolled="owed"))
        self.roll("rolf-brandt")
        line = Q.told_line(self.paths, "rolf-brandt")
        self.assertTrue(line.startswith("- Rolled by code for Rolf Brandt (sandbox\\npcs\\rolf-brandt.md), true and yours alone, never read out: Trait: Gloomy; "))
        self.assertTrue(line.endswith("What the table has already seen of them stands."))
        self.assertEqual(P.events_in([line]), ["rolled"])
        self.put("hans", card(name="Hans", rolled="owed"))
        self.roll("hans", [("Template", "Veteran (roll 4)"), ("Looks", "Scarred")], value="hireling")
        self.assertEqual(P.events_in([Q.told_line(self.paths, "hans")]), ["rolled"])
        self.assertEqual(P.events_in(["[As Miri] I rolled by code for fun"]), [])


class ThePass(Base):
    def helper(self, *slugs, answer=True):
        """A stand-in for the table's window: rolls the cards it is asked for, as the helper's POST /rolled would."""
        self.calls = []

        def run(lines, wait):
            self.calls.append(lines)
            if not answer:
                return None
            for line in lines:
                slug = line.split('"card": "')[1].split('"')[0]
                if slug in slugs:
                    self.roll(slug)
            return ["ok"] * len(lines)
        return run

    def test_an_owed_card_is_rolled_and_told_once(self):
        self.put("rolf-brandt", card(rolled="owed"))
        p = Q.Pass()
        out = p.run(self.paths, None, self.helper("rolf-brandt"), 100)
        self.assertEqual(self.calls, [['> Do: DM Helper quirks {"card": "rolf-brandt", "owed": true}']])
        self.assertEqual(len(out), 1)
        self.assertIn("Rolled by code for Rolf Brandt", out[0])
        self.assertEqual(p.run(self.paths, None, self.helper(), 101), [])
        self.assertEqual(self.calls, [], "nothing owed: no chore")

    def test_a_card_written_by_hand_from_the_template_is_marked_and_rolled(self):
        self.put("hanna-kopp", card(name="Hanna Kopp", rolled="", met="true"))
        self.put("old-otto", card(name="Old Otto").replace("rolled:\n", ""))          # from before #96: no line
        self.put("book-man", card(name="Book Man", rolled="", source="Enemy in Shadows p. 30"))
        self.assertIn("\nrolled:", self.get("hanna-kopp"))
        self.assertNotIn("rolled", self.get("old-otto").split("---")[1])
        out = Q.Pass().run(self.paths, None, self.helper("hanna-kopp"), 100)
        self.assertEqual(self.calls, [['> Do: DM Helper quirks {"card": "hanna-kopp", "owed": true}']])
        self.assertIn("Rolled by code for Hanna Kopp", out[0])
        self.assertNotIn("rolled", self.get("old-otto").split("---")[1])
        self.assertEqual(RL.read(self.get("book-man"))[0], "")

    def test_a_cleared_card_is_not_marked_again(self):
        self.put("rolf-brandt", card(rolled="owed"))
        self.assertTrue(Q.clear_owed(self.paths, "rolf-brandt"))
        self.assertEqual(Q.mark_new(self.paths), [])
        self.assertEqual(Q.owed_slugs(self.paths), [])
        self.assertIn("rolled: nemesis", RL.write(self.get("rolf-brandt"), "nemesis", [("Nemesis traits (Tribes)", "Cunning")]))

    def test_a_card_refused_three_times_is_left_to_the_dm(self):
        self.put("rolf-brandt", card(rolled="owed"))
        self.put("anna-weber", card(name="Anna Weber", rolled="owed"))
        p = Q.Pass()
        asked = []

        def run(lines, wait):
            asked.append(len(lines))
            for line in lines:
                if "anna-weber" in line:
                    self.roll("anna-weber")
            return ["failed: Refused" if "rolf-brandt" in ln else "ok" for ln in lines]
        told = [p.run(self.paths, None, run, 100 + i) for i in range(5)]
        self.assertEqual(asked, [2, 1, 1], "three tries, then no chore for it")
        self.assertEqual(sum(len(t) for t in told), 1, "the other card is rolled and told all the same")
        self.assertEqual(RL.read(self.get("rolf-brandt"))[0], "owed")

    def test_the_line_says_when_no_species_line_was_rolled(self):
        self.put("rolf-brandt", card(rolled="owed"))
        out = Q.Pass().run(self.paths, None, self.helper("rolf-brandt"), 100)
        has = any(w in out[0] for w in ("Eyes:", "Hair:", "Dooming:"))
        self.assertEqual("species: \"<species>\"" in out[0], not has)

    def test_no_window_leaves_it_owed_and_asks_nobody(self):
        self.put("rolf-brandt", card(rolled="owed"))
        p = Q.Pass()
        self.assertEqual(p.run(self.paths, "unreachable", self.helper("rolf-brandt"), 100), [])
        self.assertEqual(self.calls, [])
        self.assertEqual(RL.read(self.get("rolf-brandt"))[0], "owed")
        self.assertEqual(len(p.run(self.paths, None, self.helper("rolf-brandt"), 101)), 1, "tried again at the next prompt")

    def test_no_answer_backs_off_and_a_late_roll_is_still_told(self):
        self.put("rolf-brandt", card(rolled="owed"))
        p = Q.Pass()
        self.assertEqual(p.run(self.paths, None, self.helper(answer=False), 100), [])
        self.assertEqual(p.run(self.paths, None, self.helper("rolf-brandt"), 100 + Q.BACKOFF_SECONDS - 1), [])
        self.assertEqual(self.calls, [], "no second wait inside the back-off")
        self.roll("rolf-brandt")                       # the window answered late: the helper's own post wrote the card
        out = p.run(self.paths, None, self.helper(), 200)
        self.assertEqual(len(out), 1)
        self.assertEqual(p.run(self.paths, None, self.helper(), 201), [])

    def test_only_owed_cards_go_and_at_most_four_a_prompt(self):
        for i in range(6):
            self.put(f"p{i}", card(name=f"Person {i}", rolled="owed"))
        self.put("book", card(name="Otto", source="Night of Blood p. 4"))
        self.put("met", card(name="Ada", met="true"))
        self.put("none", card(name="Bea", rolled="none"))
        p = Q.Pass()
        out = p.run(self.paths, None, self.helper(*[f"p{i}" for i in range(6)]), 100)
        self.assertEqual(len(self.calls[0]), Q.MAX_A_PASS)
        self.assertEqual(len(out), Q.MAX_A_PASS)
        self.assertEqual(len(p.run(self.paths, None, self.helper(*[f"p{i}" for i in range(6)]), 101)), 2)
        for slug in ("book", "met", "none"):
            self.assertNotIn("## Rolled", self.get(slug))

    def test_a_card_the_helper_cleared_is_not_told(self):
        self.put("grukk", card(name="Grukk", rolled="owed", actor="Orc Boss"))

        def run(lines, wait):
            Q.clear_owed(self.paths, "grukk")
            return ["ok"]
        p = Q.Pass()
        self.assertEqual(p.run(self.paths, None, run, 100), [])
        self.assertEqual(p.seen, set())

    def test_a_broken_helper_never_breaks_the_prompt(self):
        self.put("rolf-brandt", card(rolled="owed"))

        def run(lines, wait):
            raise RuntimeError("boom")
        self.assertEqual(Q.Pass().run(self.paths, None, run, 100), [])


if __name__ == "__main__":
    unittest.main()
