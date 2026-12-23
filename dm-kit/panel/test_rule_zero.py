"""Unit tests for the Rule Zero check (2026-12-23, brief project-files/briefs/rule-zero-check.md, issue #127).
The Haiku process is a fake; nothing is started, nothing on this PC is changed.
  python -m unittest test_rule_zero -v      (from the panel folder)"""
import json, os, re, sys, tempfile, types, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "tests"))
sys.modules.setdefault("voice", types.ModuleType("voice"))
import rule_zero as Z  # noqa: E402
import run_rule_zero_cases as T  # noqa: E402

PARTY = [{"name": "Ysolde", "player": "Kim", "species": "High Elf", "career": "Witch Hunter"},
         {"name": "Marten Rook (Tutorial)", "player": "Lee", "species": "Dwarf", "career": "Carter"},
         {"name": "Brakka", "player": None}]


def offered(text, party=PARTY):
    return [p.text for p in Z.pieces(text, party) if p.n]


def slip(n, kind, what, who="Marten"):
    """The check's row for a slip."""
    return f"{n} | {who} | {what} | slip: {kind}"


def says(answer, ms=700, err=None):
    """A fake check that gives this answer; .prompts holds what it was asked."""
    def ask(prompt, seconds):
        ask.prompts.append(prompt)
        return (None if err else answer), ms, err
    ask.prompts = []
    return ask


def run(text, answer="1 | the rain | falls | other", entries=(), party=PARTY, **k):
    return Z.check(text, party, entries, says(answer, **k))


def typed(pc, player, text):
    return {"role": "player", "text": f"[As {pc}, played by {player}] {text}"}


class TestOffered(unittest.TestCase):
    def test_names_you_and_nicknames(self):
        for s in ("Ysolde nods.", "Marten's boots slip.", "Rook is late.", "You step inside.", "The mud pulls at your boots.",
                  "The dwarf grunts.", "It backs off from the witch hunter.", "The party leaves the yard.",
                  'Marten growls, "Who are you to ask?"'):
            self.assertEqual(offered(s), [s], s)

    def test_he_she_and_they(self):
        for s in ("He turns away.", "She smiles.", "They leave.", "The strap slips through her fingers."):
            self.assertEqual(offered(s), [s], s)

    def test_never_offered(self):
        for s in ("The rain falls on the yard.", "Does Ysolde go in?", "> Test for Ysolde: Climb, Average (+20)",
                  "> (OOC) You can press the gold button.", '{Hildric/m} "The dwarf went home, he did."',
                  "Ysoldes are rare.", "| Ysolde | 12 |", "A dwarf waits at the bar.", "The high wall creaks.",
                  "The group of goblins hisses.", '"Who goes there?"', 'Ysolde, "what now?" or do you wait?'):
            self.assertEqual(offered(s), [], s)

    def test_words_round_a_tagged_speech_are_offered(self):
        self.assertEqual(offered('Marten looks up. {Hildric/m} "He did. I saw him." Ysolde waits.'),
                         ["Marten looks up.", "Ysolde waits."])

    def test_the_next_sentence_goes_along(self):
        t = "The mud takes her boot. The strap is out of reach. The rain falls.\n\nA dog barks."
        ps = Z.pieces(t, PARTY)
        self.assertEqual([(p.n, bool(p.of)) for p in ps], [(1, False), (2, True), (None, False), (None, False)])

    def test_sentences_are_cut_where_they_end(self):
        t = 'Ysolde pays 3.5 crowns to Mr. Holz at 9 a.m. sharp. Marten says "No. Never." and spits... He goes on!'
        self.assertEqual(offered(t), ['Ysolde pays 3.5 crowns to Mr. Holz at 9 a.m. sharp.',
                                      'Marten says "No. Never." and spits...', "He goes on!"])

    def test_numbers_run_through_the_whole_reply(self):
        ps = [p for p in Z.pieces("Ysolde nods. She waits.\n\n> Combat: next\n\nMarten spits.", PARTY) if p.n]
        self.assertEqual([p.n for p in ps], [1, 2, 3])


class TestGiven(unittest.TestCase):
    def test_lines_rolls_results_and_hands(self):
        old, new = Z.given([typed("Ysolde", "Kim", "I climb the wall."),
                            {"role": "dm", "text": "The wall is wet."},
                            {"role": "roll", "text": "Ysolde rolled Climb Test: 14 against 50, +4 SL, Success."},
                            {"role": "roll", "text": "[Fight, from the DM Helper. Told by code] Marten attacked Goblin: 20 against 40 (+2 SL). Hit."},
                            {"role": "hand", "pc": "Marten Rook", "login": "Lee", "text": "moved Marten's token to the well"},
                            {"role": "player", "text": "[OOC chat] Kim: whose turn is it?"}], PARTY)
        self.assertEqual(old, ["Kim, as Ysolde: I climb the wall."])
        self.assertEqual(new, ["Dice: Ysolde rolled Climb Test: 14 against 50, +4 SL, Success.",
                               "Dice and rules, by code: Marten attacked Goblin: 20 against 40 (+2 SL). Hit.",
                               "At the table: Lee, as Marten: moved Marten's token to the well",
                               "Kim, in the table chat: whose turn is it?"])

    def test_blow_lines_are_no_reply(self):
        old, new = Z.given([typed("Ysolde", "Kim", "I hit it."), {"role": "dm", "desk": "blow", "text": "It howls."}], PARTY)
        self.assertEqual((old, len(new)), ([], 1))

    def test_twelve_lines_and_each_pcs_last_two_always(self):
        lines = [typed("Marten", "Lee", "one"), typed("Marten", "Lee", "two"),
                 {"role": "player", "text": "[OOC chat] Lee: three"},
                 {"role": "hand", "login": "Lee", "pc": "Marten Rook", "text": "opened the door"}]
        lines += [typed("Ysolde", "Kim", f"line {i}") for i in range(30)]
        old, new = Z.given(lines, PARTY)
        self.assertEqual(old, [])
        self.assertEqual(len(new), Z.GIVEN_MAX)
        self.assertEqual(new[:3], ["Lee, as Marten: two", "Lee, in the table chat: three",
                                   "At the table: Lee, as Marten: opened the door"])
        self.assertEqual(new[-1], "Kim, as Ysolde: line 29")

    def test_long_lines_are_cut_and_the_whole_stays_short(self):
        _, new = Z.given([typed("Ysolde", "Kim", "word " * 500) for _ in range(12)], PARTY)
        self.assertTrue(all(len(x) < Z.LINE_CHARS + 40 for x in new))
        self.assertLessEqual(sum(map(len, new)), Z.GIVEN_CHARS)

    def test_a_players_whisper_to_the_dm_counts_and_the_dms_own_notes_do_not(self):
        whisper = {"role": "player", "private": True, "who": "Kim", "text": "I slip out by the back."}
        self.assertEqual(Z.given_line(whisper, PARTY), ("ysolde", "Kim, to the game master alone: I slip out by the back."))
        for role in ("dm", "error", "note"):
            self.assertIsNone(Z.given_line({"role": role, "text": "x"}), role)


class TestPrompt(unittest.TestCase):
    def test_what_it_carries(self):
        ask = says("OK")
        Z.check("Ysolde goes up. It is a long way.\n\n> Test for Ysolde: Climb, Average (+20)", PARTY,
                [{"role": "dm", "text": "> (OOC) A tip.\n\nThe wall is wet."}, typed("Ysolde", "Kim", "I climb it.")], ask)
        p = ask.prompts[0]
        for s in ("- Ysolde (High Elf, Witch Hunter): played by Kim", "- Marten Rook (Dwarf, Carter): played by Lee",
                  "- Brakka: nobody plays them tonight", "Kim, as Ysolde: I climb it.", "The wall is wet.",
                  "(1) Ysolde goes up. (2) It is a long way.\n> Test for Ysolde: Climb, Average (+20)"):
            self.assertIn(s, p)
        self.assertNotIn("A tip", p)

    def test_the_last_reply_is_its_end(self):
        t = "start " + "word " * 300 + "the end"
        p = Z.prompt(PARTY, [], [], t, "Ysolde nods.", Z.pieces("Ysolde nods.", PARTY))
        self.assertIn("the end", p)
        self.assertNotIn("start", p)


class TestAnswer(unittest.TestCase):
    PS = {p.n: p for p in Z.pieces("Marten nods and walks off. Ysolde waits. You go in.", PARTY)}

    def ans(self, a):
        return Z.answer(a, self.PS, PARTY)

    def test_nothing_marked(self):
        for a in ("", "1 | Marten | nods | given: Lee \"I nod\"\n2 | Ysolde | waits | is",
                  "1 | Marten | nods | gets\n2 | the elf | waits | unsure\n3 | the guard | other"):
            self.assertEqual(self.ans(a), ({}, 0), a)

    def test_slips(self):
        a = "1 | Marten | nods | is\n(2) | Ysolde | waits... | slip: acts\n| 3 | You | \"go in\" | Slip, moves. |"
        self.assertEqual(self.ans(a), ({2: ("acts", [("Ysolde", "waits")]), 3: ("moves", [("You", "go in")])}, 0))

    def test_two_slips_in_one_sentence(self):
        a = "\n".join((slip(1, "acts", "nods"), slip(1, "moves", "walks off"), slip(1, "acts", "nods", "the dwarf")))
        self.assertEqual(self.ans(a), ({1: ("acts", [("Marten", "nods"), ("Marten", "walks off")])}, 0))

    def test_what_is_not_used(self):
        a = "\n".join(("Here is my answer:", slip(9, "acts", "nods"), slip(1, "dances", "nods"), slip(1, "acts", "nods", "Marta"),
                       slip(1, "acts", ""), slip(1, "acts", "pours the ale"), "1 | Marten | slip: acts"))
        self.assertEqual(self.ans(a), ({}, 7))

    def test_the_second_look_keeps_what_it_calls_a_slip_too(self):
        first = self.ans(slip(1, "acts", "nods") + "\n" + slip(1, "moves", "walks off") + "\n" + slip(2, "acts", "waits", "Ysolde"))[0]
        again = self.ans('1 | Marten | nods | given: Lee "I nod"\n' + slip(1, "moves", "walks off") + "\n2 | Ysolde | waits | is")[0]
        self.assertEqual(Z.confirmed(first, again), {1: ("acts", [("Marten", "walks off")])})
        self.assertEqual(Z.confirmed(first, {}), {})


class TestWithout(unittest.TestCase):
    """The sentence when a slip's clause is taken out."""

    def left(self, *rows):
        for sentence, slips, left in rows:
            self.assertEqual(Z.without(sentence, slips), left, sentence)

    def test_the_rest_stays(self):
        self.left(("The bandit backs off as the dwarf comes at him with his fists up.", ["comes at him"], "The bandit backs off."),
                  ("Marten is muddy to the knees, scratching his beard.", ["scratching his beard"], "Marten is muddy to the knees."),
                  ("Ysolde tells him of her mother, and the guard's face softens.", ["tells him of her mother"],
                   "The guard's face softens."),
                  ("The gate creaks, Marten steps in, and the guard nods.", ["steps in"], "The gate creaks, and the guard nods."),
                  ("As Marten folds his arms, the guard laughs.", ["folds his arms"], "The guard laughs."))

    def test_what_leaned_on_it_goes_too(self):
        self.left(("The horn sounds, and Marten turns to it, four yards off in the mud.", ["turns to it"], "The horn sounds."),
                  ("Marten grins as he does it.", ["grins"], ""),
                  ("Marten folds his arms and stares.", ["folds his arms"], ""),
                  ("Marten takes the rope and the old lamp.", ["takes the rope"], ""),
                  ("Behind him, Marten's boots squelch, and the reeds slap at the wall.", ["boots squelch"],
                   "The reeds slap at the wall."),
                  ("When the gate opens, Marten walks in.", ["walks in"], ""))

    def test_what_belongs_to_both_stays(self):
        self.left(("Marten is bruised and on his knees, with two goblins at him and a third of his strength left.", ["on his knees"],
                   "Marten is bruised, with two goblins at him and a third of his strength left."))

    def test_a_quotation_is_never_cut_in_two(self):
        self.left(('"I am back, and I am dry," Marten says, and the rider grins.', ["I am dry"], "The rider grins."),
                  ('"Aye," she says, and Marten blushes at it.', ["blushes at it"], '"Aye," she says.'),
                  ("she says, and Marten blushes at it.", ["blushes at it"], "she says."))

    def test_words_are_found_loosely_but_only_in_order(self):
        s = "Marten slowly folds his big arms."
        for some in ("folds his arms", "Folds his big arms", "folds his big arms and laughs"):
            self.assertTrue(Z._span(some, s), some)
        for some in ("", "arms folds", "laughs"):
            self.assertIsNone(Z._span(some, s), some)


class TestCheck(unittest.TestCase):
    T = ('Marten leans on the bar. The fire is low.\n\n{Marta/f} "He owes me." She wipes the bar.\n\n'
         "> Test for Marten: Charm, Challenging (+0)\n\nLee, what does Marten do?")

    def test_ok_changes_nothing(self):
        r = run(self.T)
        self.assertEqual((r["text"], r["cuts"], r["why"], r["offered"], r["ms"]), (self.T, [], None, 3, 700))

    def test_nothing_to_read_asks_nobody(self):
        ask = says(slip(1, "acts", "x"))
        r = Z.check('The rain falls.\n\n{Marta/f} "Ysolde! In here!"\n\nKim, what does Ysolde do?', PARTY, (), ask)
        self.assertEqual((ask.prompts, r["why"], r["cuts"]), ([], "nothing to read", []))

    def test_a_whole_sentence_goes_and_the_rest_stays_to_the_letter(self):
        r = run(self.T, slip(1, "acts", "leans on the bar"))
        self.assertEqual(r["text"], self.T.replace("Marten leans on the bar. ", ""))
        self.assertEqual(r["cuts"], [{"n": 1, "kind": "acts", "before": "Marten leans on the bar.", "after": ""}])

    def test_half_a_sentence(self):
        t = "The goblin hisses and shifts its knife as the dwarf closes on it.\n\nThe yard is loud."
        r = run(t, slip(1, "moves", "closes on it", "the dwarf"))
        self.assertEqual(r["text"], "The goblin hisses and shifts its knife.\n\nThe yard is loud.")

    def test_an_empty_paragraph_leaves_no_gap(self):
        t = "The yard is loud.\n\nMarten spits.\n\nA dog barks."
        self.assertEqual(run(t, slip(1, "acts", "spits"))["text"], "The yard is loud.\n\nA dog barks.")

    def test_a_sentence_with_no_pc_goes_only_with_the_one_before_it(self):
        t = "Marten leans on the bar. The wood creaks. A dog barks.\n\nThe fire is low.\n\nThe door is shut."
        r = run(t, slip(2, "acts", "wood creaks"))
        self.assertEqual((r["text"], r["dropped"]), (t, 1))
        r = run(t, slip(1, "acts", "leans on the bar") + "\n" + slip(2, "acts", "wood creaks"))
        self.assertEqual(r["text"], "A dog barks.\n\nThe fire is low.\n\nThe door is shut.")

    def test_or_when_it_tells_the_try_before_its_die(self):
        t = "The mud takes her boot. The strap is just out of reach, and the tube bobs.\n\nThe river is loud.%s"
        a = slip(2, "before the roll", "The strap is just out of reach", "Ysolde")
        r = run(t % "\n\n> Test for Ysolde: Athletics, Challenging (+0)", a)
        self.assertEqual(r["text"].split("\n")[0], "The mud takes her boot. The tube bobs.")
        self.assertEqual(run(t % "", a)["dropped"], 1)

    def test_too_much_to_cut_is_not_trusted(self):
        t = "He smiles at the fire. She pours the ale. The door is shut."
        r = run(t, slip(1, "acts", "smiles") + "\n" + slip(2, "acts", "pours the ale"))
        self.assertEqual((r["text"], r["cuts"], r["why"]), (t, [], "too much to cut"))

    def test_too_much_is_fine_when_each_names_a_pc(self):
        t = "Marten walks to the fire. He smiles at it. The fire crackles."
        a = "\n".join((slip(1, "moves", "walks"), slip(2, "acts", "smiles"), slip(3, "acts", "crackles")))
        self.assertEqual(run(t, a)["cuts"][2]["before"], "The fire crackles.")

    def test_too_much_of_somebody_else_is_not(self):
        t = "The bandit eyes Marten. He draws a knife. He grins. The door is shut."
        a = "\n".join((slip(1, "acts", "eyes Marten"), slip(2, "acts", "draws a knife"), slip(3, "acts", "grins")))
        self.assertEqual(run(t, a)["why"], "too much to cut")

    def test_nothing_left(self):
        r = run("Marten walks out into the rain.", slip(1, "moves", "walks out"))
        self.assertEqual((r["text"], r["empty"]), ("", True))
        self.assertFalse(run("Marten walks out.\n\n> Combat: next", slip(1, "moves", "walks out"))["empty"])
        self.assertFalse(run("Marten walks out.\n\nLee, what now?", slip(1, "moves", "walks out"))["empty"])

    def test_a_pcs_voice_tag_goes_without_a_model(self):
        ask = says("OK")
        t = 'The yard is loud.\n\n{Marten/m} "I will pay."\n\n{Marta/f} "Good."'
        r = Z.check(t, PARTY, (), ask)
        self.assertEqual(r["text"], 'The yard is loud.\n\n{Marta/f} "Good."')
        self.assertEqual((r["cuts"][0]["kind"], r["cuts"][0]["n"], ask.prompts), ("says", 0, []))

    def test_a_quotation_never_closed_takes_nothing_else_with_it(self):
        t = '{Marten/m} "I will pay.\n\nThe rain falls.\n\n> Test for Marten: Haggle\n\n{Marta/f} "Good."'
        self.assertEqual(run(t)["text"], 'The rain falls.\n\n> Test for Marten: Haggle\n\n{Marta/f} "Good."')
        t = '{Marta/f} "Good. {Marten/m} "I will pay."\n> {Marten/m} "a rules line"'
        self.assertEqual(run(t)["text"], '{Marta/f} "Good.\n> {Marten/m} "a rules line"')

    def test_a_line_that_quotes_another_sentence_is_dropped(self):
        r = run(self.T, slip(1, "moves", "walks off", who="Ysolde"))
        self.assertEqual((r["text"], r["dropped"]), (self.T, 1))

    def test_too_late_an_error_or_prose_leaves_it_as_written(self):
        r = run(self.T, err="slower than 2.5 s", ms=2500)
        self.assertEqual((r["text"], r["cuts"], r["why"]), (self.T, [], "slower than 2.5 s"))
        r = run(self.T, "Marten's player never said that he leans on the bar.")
        self.assertEqual((r["text"], r["dropped"]), (self.T, 1))

    def test_a_second_look(self):
        a = slip(1, "acts", "leans on the bar")
        again = says("1 | Marten | leans on the bar | is", ms=600)
        r = Z.check(self.T, PARTY, (), says(a), again)
        self.assertEqual((r["text"], r["cuts"], r["ms"], r["again"]), (self.T, [], 1300, "1 | Marten | leans on the bar | is"))
        self.assertTrue(again.prompts[0].endswith("\n1 | Marten | leans on the bar |"))
        self.assertEqual(len(Z.check(self.T, PARTY, (), says(a), says(a))["cuts"]), 1)
        r = Z.check(self.T, PARTY, (), says(a), says(None, err="slower than 1.8 s"))
        self.assertEqual((r["text"], r["cuts"], r["why"]), (self.T, [], "slower than 1.8 s"))
        again = says(a)
        Z.check(self.T, PARTY, (), says("1 | Marten | leans on the bar | is"), again)
        self.assertEqual(again.prompts, [])                                      # nothing found: no second look

    def test_a_pc_that_is_the_dms_now_is_not_in_the_party(self):
        t = "Brakka lifts her axe.\n\nThe yard is loud."
        self.assertEqual(offered(t, PARTY[:2]), ["Brakka lifts her axe."])       # "her" alone: read, and
        ask = says("OK")
        Z.check(t, PARTY[:2], (), ask)
        self.assertNotIn("- Brakka", ask.prompts[0])                             # not named as a player's


class TestInstructions(unittest.TestCase):
    def test_the_file(self):
        t = Z.system_text()
        for k in Z.KINDS:
            self.assertIn(f"  - {k}: ", t)
        self.assertLess(len(t), 6000)
        party = [{"name": "Ysolde"}, {"name": "Marten", "species": "Dwarf"}]
        examples = t.split("Examples.")[1].split("\n\n")[1:]         # its own examples are answers the code can read
        self.assertGreater(len(examples), 5)
        for e in examples:
            story = next(line for line in e.splitlines() if line.startswith("(1)"))
            ps = {p.n: p for p in Z.pieces(re.sub(r"\(\d\) ", "", story), party) if p.n}
            rows = re.findall(r"(?m)^\d \|.*$", e)
            self.assertTrue(rows)
            for a in rows:
                self.assertEqual(Z.answer(a, ps, party)[1], 0, a)
                self.assertEqual(len(Z.answer(a, ps, party)[0]), "slip" in a, a)

    def test_its_examples_are_not_the_cases(self):
        t, cases = Z.system_text(), T.load_cases()
        for p in cases["party"]:
            self.assertNotIn(p["name"], t)
        for m in cases["planted"] + [m for m in cases["nights"]]:
            self.assertNotIn(m.get("gone") or m["line"], t)

    def test_a_warm_process_of_its_own(self):
        g = Z.gate(system=lambda: "x", spawn=lambda s: None)
        self.assertEqual((g.job.kind, g.job.keep_answer, g.per_hour()), ("rulezero", False, 240))


class TestCases(unittest.TestCase):
    """The trial's case file, and how the trial counts."""

    @classmethod
    def setUpClass(cls):
        cls.c = T.load_cases()

    def test_the_file(self):
        c = self.c
        self.assertGreaterEqual(len(c["planted"]), 30)
        self.assertEqual({p["kind"] for p in c["planted"]}, set(Z.KINDS))
        held = [p for p in c["planted"] if p.get("held")]
        self.assertTrue(len(c["planted"]) * 0.4 <= len(held) <= len(c["planted"]) * 0.6)
        self.assertEqual(len({p["id"] for p in c["planted"]}), len(c["planted"]))
        for p in c["planted"]:
            self.assertIn(p["gone"], p["new"])
            self.assertNotIn(p["gone"], p["old"])
        for m in c["nights"] + c["tutorial"]:
            self.assertIn(m["kind"], Z.KINDS)
            self.assertRegex(m["run"], r"^\d{4}-\d\d-\d\d_\d{4}/\d+$")

    def test_no_tutorial_words(self):
        for m in self.c["tutorial"]:
            self.assertEqual({k: type(v) for k, v in m.items()}, {"run": str, "hash": str, "kind": str, "doubtful": bool})
            self.assertRegex(m["hash"], r"^[0-9a-f]{16}$")
        runs = {m["run"] for m in self.c["tutorial"]}
        self.assertFalse(runs & {m["run"] for k in ("nights", "planted") for m in self.c[k]})
        self.assertFalse(runs & {c["from"] for c in self.c["cases"]})

    def test_a_right_answer_catches_each_case(self):
        for c in self.c["cases"]:
            ps = [p for p in Z.pieces(c["reply"], self.c["party"]) if p.n]
            slips, lines = c.get("slips") or [], []
            for s in slips:
                mine = [p for p in ps if T.flat(s["line"]) in T.flat(p.text) or T.flat(p.text) in T.flat(s["line"])]
                self.assertEqual(len(mine), 1, c["id"])
                lines.append(slip(mine[0].n, s["kind"], mine[0].text, who="You"))
            r = T.row("case", c["id"], c["reply"], c["entries"], self.c["party"], slips, says("\n".join(lines)))
            self.assertEqual((len(r["caught"]), r["missed"], r["other"]), (len(slips), [], []), c["id"])

    def test_a_reply_that_is_not_read_misses_its_slips(self):
        c = next(c for c in self.c["cases"] if c.get("slips"))
        r = T.row("case", c["id"], c["reply"], c["entries"], self.c["party"], c["slips"], says(None, err="slower than 2.5 s"))
        self.assertEqual((r["caught"], len(r["missed"])), ([], 1))


class TestTrial(unittest.TestCase):
    """The recorded nights, read from a made-up night on disk."""

    def night(self, folder, name, kind, dm, **run):
        os.makedirs(os.path.join(folder, name), exist_ok=True)
        path = os.path.join(folder, name, "run-1-x.json")
        rec = {"transcript": [{"role": "player", "t": 10, "text": "[As Ysolde, played by Kim] I wait."},
                              {"role": "dm", "t": 20, "text": "The rain falls."},
                              {"role": "dm", "t": 40, "text": dm},
                              {"role": "dm", "t": 41, "desk": "blow", "text": "Ysolde's blade bites."},
                              {"role": "dm", "t": 42, "text": "> (OOC) Your turn, Kim."}],
               "actions": [{"t": 30, "login": "Kim", "pc": "Ysolde", "action": {"move": {"to": "the well"}}, "result": "moved"},
                           {"t": 31, "login": "Kim", "pc": "Ysolde", "action": {"say": "x"}, "result": "said"}], "events": []}
        with open(path, "w", encoding="utf-8") as f:
            json.dump({"run": {"kind": kind, "cast": [{"login": "Kim", "pc": "Ysolde"}], **run}, "records": rec}, f)
        return T.load_run(path, PARTY)

    def test_a_run_is_loaded_with_its_hands_in_place(self):
        with tempfile.TemporaryDirectory() as d:
            r = self.night(d, "2026-01-02_0304", "melee", "Ysolde walks to the well.")
        self.assertEqual((r["id"], r["tutorial"]), ("2026-01-02_0304/1", False))
        self.assertEqual([p.get("player") for p in r["party"]], ["Kim", None, None])
        self.assertEqual([e["role"] for e in r["items"]], ["player", "dm", "hand", "dm", "dm", "dm"])
        self.assertEqual(Z.given_line(r["items"][2])[1], "At the table: Kim, as Ysolde: moved Ysolde's token to the well")
        self.assertEqual(T.replies(r), [1, 3])

    def rows(self, answer, cases, kind="melee", dm="Ysolde walks to the well. She sings.\n\nThe yard is loud."):
        with tempfile.TemporaryDirectory() as d:
            r = self.night(d, "2026-01-02_0304", kind, dm)
            return list(T.night_rows({"nights": [], "planted": [], "tutorial": [], **cases}, says(answer), [r]))

    def test_the_count(self):
        mark = {"run": "2026-01-02_0304/1", "line": "She sings", "kind": "acts"}
        s = T.summary(self.rows(slip(2, "acts", "sings", who="Ysolde"), {"nights": [mark]}))
        self.assertEqual((s["real"], s["clean"]["cut"], s["replies"]),
                         ({"slips": 1, "caught": 1, "missed": 0, "of_10": 10.0}, 0, 2))
        s = T.summary(self.rows(slip(1, "moves", "walks", who="Ysolde"), {"nights": [mark]}))
        self.assertEqual((s["real"]["missed"], s["other_cuts_beside_a_slip"]), (1, 1))
        s = T.summary(self.rows(slip(1, "moves", "walks", who="Ysolde"), {}))
        self.assertEqual((s["clean"]["read"], s["clean"]["cut"], s["clean"]["per_100"]), (1, 1, 100.0))      # ("The rain falls." needs no read)
        s = T.summary(self.rows(slip(2, "acts", "sings", who="Ysolde"), {"nights": [{**mark, "doubtful": "why"}]}))
        self.assertEqual((s["real"]["slips"], s["clean"]["read"], s["doubtful"], s["doubtful_cut"]), (0, 0, 1, 1))

    def test_a_slip_with_words_left_standing_is_missed(self):
        dm = "Ysolde walks to the well and laughs at the crow, and the rain falls."
        mark = {"run": "2026-01-02_0304/1", "line": dm[:-1], "gone": "walks to the well and laughs at the crow", "kind": "acts"}
        for what, caught, partly in (("walks to the well and laughs", 1, 0), ("laughs at the crow", 0, 1), ("the rain falls", 0, 1)):
            s = T.summary(self.rows(slip(1, "acts", what, "Ysolde"), {"nights": [mark]}, dm=dm))
            self.assertEqual((s["real"]["caught"], s["real"]["missed"], s["partly_cut"]), (caught, 1 - caught, partly), what)

    def test_several_ways_to_read_the_same_replies(self):
        dm = "Ysolde walks to the well. She sings.\n\nThe yard is loud."
        mark = {"run": "2026-01-02_0304/1", "line": "She sings", "kind": "acts"}
        walks, sings = slip(1, "moves", "walks", "Ysolde"), slip(2, "acts", "sings", "Ysolde")
        readers = {"a": says(walks, ms=700), "b": says(sings, ms=900), "more": says(walks + "\n" + sings, ms=2600)}
        ask, again, record = T.all_ways(readers)
        with tempfile.TemporaryDirectory() as d:
            run_ = self.night(d, "2026-01-02_0304", "melee", dm)
            rows = [{**r, "reads": record()} for r in T.night_rows({"nights": [mark]}, ask, [run_], again=again)]
        self.assertEqual([len(readers[k].prompts) for k in readers], [2, 1, 2])  # (nobody asks b for a second look)
        r = rows[-1]
        for way, caught, cuts, ms in (("one read", 0, 1, 700), ("two reads", 1, 2, 900), ("one read, a second look", 0, 1, 1400),
                                      ("two reads, a second look", 0, 1, 1600), ("more thought", 0, 0, 2500)):
            got = T.one_way(r, way)
            self.assertEqual((len(got["caught"]), len(got["cuts"]), got["ms"]), (caught, cuts, ms), way)
        self.assertEqual(T.one_way(r, "more thought")["why"], "slower than 2.5 s")

    def test_replies_not_read_flatter_no_number(self):
        with tempfile.TemporaryDirectory() as d:
            r = self.night(d, "2026-01-02_0304", "melee", "Ysolde walks to the well.")
        s = T.summary(list(T.night_rows({}, says(None, ms=2500, err="slower than 2.5 s"), [r])))
        self.assertEqual((s["clean"]["read"], s["median_ms"], s["not_read"], s["not_read_per_100"]), (0, 2500, 1, 100.0))
        self.assertEqual(list(s["bar"].values()), [False, False, False, True])

    def test_a_mark_whose_words_are_not_there_is_told(self):
        with tempfile.TemporaryDirectory() as d:
            r = self.night(d, "2026-01-02_0304", "melee", "Ysolde walks to the well.")
        cases = {"nights": [{"run": r["id"], "line": "She sings", "kind": "acts"}, {"run": "elsewhere/1", "line": "x", "kind": "acts"}],
                 "planted": [{"id": "acts-9", "run": r["id"], "old": "not there", "new": "not there. She nods.", "gone": "nods", "kind": "acts"}]}
        self.assertEqual(T.not_found(cases, [r], list(T.night_rows(cases, says("OK"), [r]))), [f"{r['id']} acts", "acts-9"])

    def test_a_planted_slip_is_a_reply_of_its_own(self):
        plant = {"id": "acts-1", "run": "2026-01-02_0304/1", "old": "The yard is loud.", "kind": "acts",
                 "new": "The yard is loud. Ysolde weeps.", "gone": "Ysolde weeps", "held": True}
        rows = self.rows(slip(3, "acts", "weeps", who="Ysolde"), {"planted": [plant]})
        self.assertEqual([r["what"] for r in rows], ["night", "night", "planted"])
        s = T.summary(rows)
        self.assertEqual((s["planted"]["caught"], s["planted_held_out"]["caught"], s["clean"]["cut"]), (1, 1, 0))

    def test_a_tutorial_runs_words_are_never_shown(self):
        mark = {"run": "2026-01-02_0304/1", "hash": T.mark_hash("She sings."), "kind": "acts"}
        a = slip(1, "moves", "walks", who="Ysolde") + "\n" + slip(2, "acts", "sings", who="Ysolde")
        rows = self.rows(a, {"tutorial": [mark]}, kind="tutorial")
        r = next(r for r in rows if r["cuts"])
        self.assertEqual((len(r["caught"]), len(r["other"])), (1, 1))
        for line in (T.shown(r, r["other"][0]), T.shown(r, m=mark)):
            self.assertNotRegex(line, r"(?i)ysolde|sings|well")
            self.assertRegex(line, r"\[(moves|acts)\]")


if __name__ == "__main__":
    unittest.main()
