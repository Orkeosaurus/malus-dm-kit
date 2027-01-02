"""Unit tests for the Rule Zero check (2026-12-23, brief project-files/briefs/rule-zero-check.md, issue #127).
The Haiku process is a fake; nothing is started, nothing on this PC is changed.
  python -m unittest test_rule_zero -v      (from the panel folder)"""
import json, os, re, sys, tempfile, threading, time, types, unittest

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


def slip(n, kind, who="Marten"):
    """The check's row for a slip."""
    return f"{n} | {who} | slip: {kind}"


def says(*answers, ms=700, err=None):
    """Fake readers that give these answers; .prompts holds what they were asked."""
    def ask(prompt, seconds):
        ask.prompts.append(prompt)
        ask.seconds = seconds
        return [None if err else a for a in answers], ms, err
    ask.prompts = []
    return ask


def run(text, *answers, entries=(), party=PARTY, need=1, **k):
    return Z.check(text, party, entries, says(*answers or ("1 | the rain | other",), **k), need=need)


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

    def test_he_or_she_right_after_a_speech_is_its_speaker(self):
        for text, got in (('{Marta/f} "Aye." She wipes the bar. She yawns.', []), ('{Marta/f} "Aye." He wipes the bar.', ["He wipes the bar."]),
                          ('{Marta} "Aye."\n\nShe wipes the bar. Ysolde nods. She yawns.', ["Ysolde nods.", "She yawns."]),
                          ('Ysolde nods. She yawns.\n\n{Marta/f} "Aye."', ["Ysolde nods.", "She yawns."])):
            self.assertEqual(offered(text), got, text)

    def test_talk_to_a_player_by_name(self):
        for s in ("Lee, Marten is at the gate.", "Lee and Kim, you are set.", "Lee, Kim, he is at three."):
            self.assertEqual(offered(s), [], s)
        self.assertEqual(offered("Marten, his axe up, runs."), ["Marten, his axe up, runs."])
        self.assertEqual(offered("Ysolde and Marten run: the crows rise."), ["Ysolde and Marten run: the crows rise."])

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

    def test_whose_turn_it_is_is_no_word_of_the_players(self):        # (#210)
        head = "[Fight, from the DM Helper.] Marten missed. Round 2."
        for tail in (" Next: Goblin 1's turn.", " It is still Marten (Tutorial)'s turn, until their player ends it; after it comes Goblin 1."):
            self.assertEqual(Z.given([{"role": "roll", "text": head + tail}], PARTY)[1], ["Dice and rules, by code: Marten missed. Round 2."])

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


    def test_who_typed_it_in_every_form(self):
        for text, pc, line in (
                ("[OOC chat] Lee as Marten: I go", "marten", "Lee, as Marten, in the table chat: I go"),
                ("[OOC chat] Lee: I go", "marten", "Lee, in the table chat: I go"),
                ("[As Marten, in Khazalid] I go", "marten", "Marten: I go")):
            self.assertEqual(Z.given_line({"role": "player", "text": text}, PARTY), (pc, line))
        self.assertEqual(Z.given_line({"role": "player", "private": True, "who": "Lee (Marten)", "pc": "Marten", "text": "I go"}, PARTY),
                         ("marten", "Lee (Marten), to the game master alone: I go"))

    def test_the_conversation_with_hands_whispers_and_held_chat_at_their_time(self):
        hist = [{"role": "dm", "t": 1, "text": "old", "clip": "a"}, {"role": "player", "t": 5, "private": True, "who": "Lee", "text": "psst"},
                {"role": "roll", "t": 7, "text": "a die"}, {"role": "dm", "t": 9, "text": "the early beat", "clip": "b"}]
        got = Z.entries(hist, [{"role": "hand", "t": 6, "login": "Lee", "pc": "Marten", "text": "moved"}],
                        [{"t": 5, "dir": "in", "who": "Lee", "pc": "Marten", "text": "psst"}, {"t": 8, "dir": "out", "to": ["Lee"], "text": "no"}],
                        skip={"b"})
        self.assertEqual([e["t"] for e in got], [1, 5, 6, 7])
        self.assertEqual(got[1]["pc"], "Marten")


class TestHands(unittest.TestCase):
    """What a player did with their own hands (watch.py's events), as lines the check is given."""

    USERS = [{"name": "Lee", "pc": "Marten Holt"}, {"name": "Kim", "pc": "Ysolde"}, {"name": "Gamemaster", "pc": None}]

    def hand(self, users=None, **ev):
        return Z.hand({"t": 1000, "by": "Lee", "pc": True, "actor": "Marten Holt (Tutorial)", **ev}, users or self.USERS, now=1001)

    def test_a_token_moved_is_what_the_check_knows_as_a_step(self):
        h = self.hand(kind="move", token="Marten Holt (Tutorial)", dist=12.0, fromLabel="the gate", toLabel="the well")
        self.assertEqual({k: h[k] for k in ("role", "t", "login", "pc", "text")}, {"role": "hand", "t": 1000, "login": "Lee",
                         "pc": "Marten Holt", "text": "moved Marten's token 12 yards, from the gate to the well"})
        facts = Z.Facts("Marten walks to the well.", PARTY, [{"role": "dm", "t": 1, "text": "Well?"}, h])
        self.assertEqual(facts.moved, {"marten"})

    def test_the_others(self):
        for ev, text in (
                ({"kind": "travel", "pc": "Marten Holt", "at": "on the road"}, "moved Marten's token on the travel map, on the road"),
                ({"kind": "door", "door": "cellar hatch", "prev": "closed", "state": "open"}, 'opened the door "cellar hatch"'),
                ({"kind": "vital", "field": "fortune", "old": 3, "new": 2}, "spent a point of Fortune"),
                ({"kind": "item", "name": "Rope", "gained": True}, "now has Rope on the sheet"),
                ({"kind": "item", "name": "Rope", "gained": False}, "no longer has Rope on the sheet")):
            self.assertEqual((self.hand(**ev) or {}).get("text"), text, ev)

    def test_what_is_nobodys_hands(self):
        move = {"kind": "move", "token": "Marten Holt", "dist": 4}
        for ev in ({**move, "by": "Gamemaster", "gm": True},                 # the GM dragged it
                   {**move, "by": "Kim"},                                    # another player did
                   {**move, "pc": False, "token": "Goblin"}, {"kind": "door", "by": "Gamemaster", "gm": True, "state": "open"},
                   {"kind": "vital", "field": "wounds", "old": 9, "new": 4}, {"kind": "vital", "field": "fortune", "old": 1, "new": 3},
                   {"kind": "chat", "text": "hi"}):
            self.assertIsNone(self.hand(**ev), ev)
        plays = [{"name": "Gamemaster", "pc": "Marten Holt"}]                # (a GM login that plays a PC is its player)
        self.assertEqual(self.hand(plays, **move, by="Gamemaster", gm=True)["pc"], "Marten Holt")

    def test_kept_for_ten_minutes(self):
        old, new = {"role": "hand", "t": 100}, {"role": "hand", "t": 650}
        self.assertEqual(Z.keep_hands([old], [new], now=690), [old, new])
        self.assertEqual(Z.keep_hands([old], [new], now=710), [new])
        self.assertEqual(len(Z.keep_hands([], [{"t": 700, "n": n} for n in range(150)], now=710)), Z.HANDS)


class TestByCode(unittest.TestCase):
    """What code told the DM of a player character (a button pressed on their panel, Wounds, a Condition) the check is told too."""

    def told(self, **ev):
        return (Z.by_code({"t": 1000, "by": "DM Helper", **ev}, PARTY, now=1001) or {}).get("text")

    def test_a_button_on_a_players_panel(self):
        got = Z.by_code({"kind": "upkeep", "t": 1000, "by": "DM Helper", "line": "Marten got off  Gyrocopter 1."}, PARTY, now=1001)
        self.assertEqual(got, {"role": "code", "t": 1000, "text": "Marten got off Gyrocopter 1."})
        self.assertEqual(Z.given_line(got, PARTY), ("marten", "At the table, by code: Marten got off Gyrocopter 1."))
        self.assertEqual(self.told(kind="upkeep", urgent="chaos", line="Marten falls to Chaos."), "Marten falls to Chaos.")

    def test_the_sheet_and_the_gms_own_hand_on_the_map(self):
        pc = {"actor": "Marten Rook (Tutorial)", "actorId": "m", "pc": True, "gm": True, "by": "Gamemaster"}
        for ev, text in (({"kind": "vital", "field": "wounds", "old": 5, "new": 0}, "Marten Rook: Wounds 5 -> 0 (set by the GM)."),
                         ({"kind": "condition", "name": "Prone", "added": True}, "Marten Rook is now Prone."),
                         ({"kind": "item", "name": "Rope", "gained": True}, "Marten Rook gained Rope."),
                         ({"kind": "move", "token": "Marten Rook (Tutorial)", "from": [0, 0], "to": [9, 0], "dist": 9,
                           "fromLabel": "the gate", "toLabel": "the well"},
                          "The GM (Gamemaster) moved Marten Rook 9 yd: the gate -> the well.")):
            self.assertEqual(self.told(**{**pc, **ev}), text)

    def test_what_is_no_news_of_a_pc(self):
        for ev in ({"kind": "upkeep", "line": "A day passes. Wages are due."}, {"kind": "upkeep", "line": ""},
                   {"kind": "vital", "actor": "Goblin", "field": "wounds", "old": 5, "new": 0},
                   {"kind": "vital", "actor": "Marten Rook", "field": "advantage", "old": 0, "new": 1},
                   {"kind": "help", "line": "Marten's line was kept from the DM"}, {"kind": "chat", "text": "Marten?", "author": "Lee"}):
            self.assertIsNone(self.told(**ev), ev)

    def test_it_takes_no_room_from_what_the_players_typed(self):
        code = [{"role": "code", "t": 1, "text": f"Marten: Wounds {n} -> {n - 1}."} for n in range(20, 0, -1)]
        lines = [typed("Ysolde", "Kim", f"line {i}") for i in range(20)]
        _, new = Z.given([*code, *lines, code[-1], code[-1]], PARTY)
        self.assertEqual(sum("line" in x for x in new), Z.GIVEN_MAX)
        self.assertEqual([x for x in new if "by code" in x],           # the newest, and none of them twice
                         [f"At the table, by code: Marten: Wounds {n} -> {n - 1}." for n in range(Z.CODE_MAX, 0, -1)])

    def test_a_fall_code_told_of_is_no_slip_and_one_it_may_have_told_of_is_looked_at_twice(self):
        t = "Marten falls to the grass."
        for line, cut, looks in (("Marten is now Prone.", 0, 0), ("Gyrocopter 1 came down hard with Marten aboard.", 0, 1),
                                 ("Ysolde is now Prone.", 1, 0), (None, 1, 0)):
            again = says("1 | Marten | code | keep")
            r = Z.check(t + "\n\nThe rain falls. The yard is loud.", PARTY, [{"role": "code", "t": 1, "text": line}] if line else [],
                        says(slip(1, "moves")), again, need=1, cuts=1)
            self.assertEqual((len(r["cuts"]), len(again.prompts)), (cut, looks), line)


class TestQuestions(unittest.TestCase):
    def asked(self, text):
        return [x.words for x in Z.questions(Z.pieces(text, PARTY)).values()]

    def test_each_part_that_does_something(self):
        for text, parts in (
                ("Marten is by the gate, scratching his beard.", ["Marten is by the gate", "scratching his beard"]),
                ("Ysolde nods and the hinges creak in the wind.", ["Ysolde nods", "the hinges creak in the wind"]),
                ("The dwarf and Ysolde wait by the wall.", ["The dwarf and Ysolde wait by the wall"]),
                ("Marten turns to her, four yards off in the mud.", ["Marten turns to her"]),
                ("Ysolde nods to him, and the hinges creak.", ["Ysolde nods to him", "the hinges creak"]),
                ("You go up the stair and open the door.", ["You go up the stair", "open the door"]),
                ("Ysolde and Marten leave the yard, and the road climbs.", ["Ysolde and Marten leave the yard", "the road climbs"])):
            self.assertEqual(self.asked(text), parts, text)

    def test_what_a_player_is_told_by_the_characters_name(self):
        for text, parts in (("Marten, the gate is still shut.", []), ("Marten, he has two leads and the stool under him.", []),
                            ("Ysolde and Marten, the smith is waiting at his fire.", []), ("Marten, it's still out there.", []),
                            ("Marten, the crowd parts, and you walk through.", ["you walk through"]),
                            ("Marten, you walk to the gate.", ["Marten, you walk to the gate"]),
                            ("Marten, you have left the inn.", ["Marten, you have left the inn"]),
                            ("Marten, his axe raised, runs.", ["Marten, his axe raised", "runs"]),
                            ("Marten, Ysolde and Brakka stand at the gate.", ["Marten, Ysolde and Brakka stand at the gate"]),
                            ("Marten, Ysolde nods at you.", ["Marten, Ysolde nods at you"])):
            self.assertEqual(self.asked(text), parts, text)

    def test_a_part_that_does_nothing_goes_along(self):
        for text in ("Behind him, Marten grins at the crow.", "Marten takes the rope, the lamp and the old map.",
                     "Marten waits by the gate, in the mud, under the arch.", "The door jumps against her knee and shoulder."):
            self.assertEqual(self.asked(text), [text[:-1]], text)

    def test_talk_about_the_game_and_what_is_still_open_are_not_asked(self):
        for text in ("Drag Marten's token to the well.", "On a pass Ysolde spots it.", "If the climb goes well, she gets up.",
                     "Tell me what Marten does.", "It's still Marten's turn.", "Ysolde, Marten is up again.",
                     "She can still try the door.", "It is round 2.", "He drops Prone at 0 Wounds.", "Waiting on Marten's blow.", "Ysolde, Marten: here they come.",
                     "It is still Lee's call on Marten's part.", "A closer look means going past her.", "Marten does nothing else.",
                     "Once the bar is up, he can run to the gate or wait here.", "Ysolde has not moved yet.", "A fail leaves her in the mud.", "A poor one shows her only rock.",
                     "He would have to go and ask.", "Marten is still Surprised.", "Ysolde used her Move.",
                     "To kick it, she has to walk there first.", "Marten needs to get past the cart first.",
                     "Marten, if he likes, stands beside her and could help.", "Her look at the cart is still to be made.",
                     "He has not looked at the scrub, the ledges or the tracks."):
            self.assertEqual(self.asked(text), [], text)
        for text in ("Marten gives up the rest of his turn.", "Marten turns toward him.", "She is up on the wall.",
                     '"I can pay," Marten says.', "Once inside, Marten bars the door behind him.", "Not waiting, Marten charges the gate.",
                     "Marten rolled the barrel down the steps.", "Marten takes what he can from the chest.",
                     "You run through a sheet of rain.", "Marten has to duck under the beam."):
            self.assertEqual(self.asked(text), [text[:-1]], text)
        self.assertEqual(self.asked("The guard waits until Marten has acted."), ["The guard waits"])
        self.assertEqual(self.asked("He gets up quickly and quietly."), ["He gets up quickly and quietly"])
        self.assertEqual(self.asked("The crows are quiet, and Marten turns away, but he can't see the gate."),
                         ["The crows are quiet", "Marten turns away"])

    def test_what_the_rules_cost_them_in_a_round_is_not_asked(self):
        """"Lambert will be slow to recover next round, acting last" lost its last two words: the Oops! table's (#203)"""
        for text in ("Marten will be slow to recover next round, acting last.", "Marten acts last next round.", "Ysolde goes last in the next round.",
                     "Marten loses his next Action.", "Ysolde has lost her Move.", "Next round Marten goes last."):
            self.assertEqual(self.asked(text), [], text)
        for text in ("Marten goes last through the door.", "Marten gives up his turn.", "Marten loses his footing.", "Marten is slow to answer."):
            self.assertEqual(self.asked(text), [text[:-1]], text)
        self.assertEqual(self.asked("Marten lowers his blade, acting last."), ["Marten lowers his blade"])

    def test_who_is_in_melee_with_whom_is_not_asked(self):
        for text in ("Marten is in melee with the big goblin, and Ysolde with the other two.", "Ysolde is still toe to toe with the archer.",
                     "Marten stands locked with the leader in the doorway.", "Ysolde and Marten are both Engaged with Goblin 2.",
                     "The leader is engaged with Marten.", "You are still in melee with it, Marten.", "Marten and the goblin are locked in melee.",
                     "Ysolde is out of melee.", "That leaves Marten in melee with the leader.",
                     "Ysolde is fighting the one-eyed smuggler close by.", "Marten is still fighting Goblin 2."):
            self.assertEqual(self.asked(text), [], text)
        for text in ("Marten closes to melee with the leader.", "Marten fights his way to the door.", "Ysolde locks the door.",
                     "Marten faces the leader.", "Marten is engaged to the miller's daughter.", "Ysolde leaves the melee.",
                     "Marten leaves the bandit locked in the cellar.", "Marten is fighting his way to the door.",
                     "Marten is fighting the urge to laugh.", "Marten is fighting back.", "Marten is fighting for his life.", "Ysolde fights the smuggler."):
            self.assertEqual(self.asked(text), [text[:-1]], text)
        self.assertEqual(self.asked("Marten swings at the goblin and is in melee with it."), ["Marten swings at the goblin"])

    def test_a_test_or_an_answer_still_owed_is_not_asked(self):
        for text in ("Ysolde still owes her Climb test.", "Marten, you still owe me that Cool test.", "We are still waiting on Marten's Cool test.",
                     "Ysolde's Climb is still owed.", "There is still a Cool test open for Marten.", "Before that, Marten has his Cool test to make.",
                     "Marten's test comes first.", "Marten still has to pass that test.", "Marten owes the guard an answer.", "Marten has one left that he owes.",
                     "Ysolde still owes one.", "Marten has another to make."):
            self.assertEqual(self.asked(text), [], text)
        for text in ("Ysolde owes the innkeeper three shillings.", "Marten is still owed three shillings.", "Marten passes the test.", "They test the rope.", "Marten tests the first rung.",
                     "Marten rolls his shoulders.", "Marten hurries to take the test.", "Ysolde first tightens her straps for the test.",
                     "Marten still frets about the test."):
            self.assertEqual(self.asked(text), [text[:-1]], text)

    def test_what_a_player_still_has_to_decide_is_not_asked(self):
        for text in ("Ysolde still has to say whether she goes in.", "Marten has yet to choose a side.", "Marten decides whether he takes the coin.",
                     "It is up to Ysolde whether the gate opens.", "The lamp is Marten's to give or keep.", "For Marten: the lamp, keep it or hand it over.",
                     "That leaves Ysolde with the choice of the door.", "Still to settle: Ysolde and the door, Marten and the lamp.",
                     "What Ysolde does about the door is still open.",
                     "Three things are open: whether Ysolde goes in, what Marten does with the lamp, and which way they take.",
                     "Ysolde: which door she takes.\nMarten: what becomes of the lamp.",
                     "Marten picks tonight or the morning.", "Marten decides who guards the prisoner.",
                     "Ysolde has a skill to pick and a lantern to fetch.", "Ysolde says who goes first, and Marten still owes the guard an answer.",
                     "Marten picks the bridge or the ford, Ysolde says what she does about the lamp, and Marten has yet to answer the guard."):
            self.assertEqual([w for w in self.asked(text) if "Three things" not in w], [], text)
        for text in ("Marten decides to leave.", "Marten decides that the coin is false.", "Ysolde chooses the left door.",
                     "Marten makes his choice.", "Ysolde says what she thinks of him.", "What Marten wants is gold.", "Marten leaves the lamp with the guard.",
                     "Marten has a score to settle.", "Marten has a daughter to think about.",
                     "Marten picks up the lamp or what is left of it.", "Marten chooses which goblin to face: the big one.", "For Marten: a nod at the smith.", "Ysolde is up to the gate in three strides."):
            self.assertEqual(self.asked(text), [text[:-1]], text)
        self.assertEqual(self.asked("Marten picks the lock, and Ysolde still has to choose a side."), ["Marten picks the lock"])
        self.assertEqual(self.asked("Ysolde says what she thinks of him, and the guard laughs."), ["Ysolde says what she thinks of him", "the guard laughs"])
        for text in ("For Marten: he nods and goes in.", "And Marten: he shrugs at the smith.", "For Ysolde: she bars the door behind them."):
            self.assertTrue(self.asked(text), text)

    def test_the_line_that_gives_a_pc_its_xp_is_not_asked(self):
        for text in ("Tonight's XP:\n\n- **Ysolde, +80.** Well played: hearing the thieves early and guarding the stair.\n- **Marten (+60).** He kept the rope.",
                     "Ysolde: +80 XP, for she guarded the stair.\n\nMarten gets 60 XP. He kept the rope."):
            self.assertEqual(self.asked(text), [], text)
        self.assertEqual(self.asked("The XP is in.\n\n- **Ysolde, +80.** She guarded the stair.\n\nMarten nods."), ["Marten nods"])
        # a bonus in a fight is none
        self.assertEqual(self.asked("Marten, +20. He swings his axe."), ["Marten, +20", "He swings his axe"])

    def test_numbers_run_through_the_reply(self):
        rows = Z.questions(Z.pieces("Ysolde nods. The rain falls.\n\nMarten spits, and the crow laughs.", PARTY))
        self.assertEqual([(n, x.n, x.piece.n) for n, x in rows.items()], [(1, 1, 1), (2, 2, 2), (3, 3, 3), (4, 4, 3)])


class TestPrompt(unittest.TestCase):
    def test_what_it_carries(self):
        ask = says("OK")
        Z.check("Ysolde goes up, and the wall crumbles. It is a long way.\n\n> Test for Ysolde: Climb, Average (+20)", PARTY,
                [{"role": "dm", "text": "> (OOC) A tip.\n\nThe wall is wet."}, typed("Ysolde", "Kim", "I climb it.")], ask)
        p = ask.prompts[0]
        for s in ("- Ysolde (High Elf, Witch Hunter): played by Kim", "- Marten Rook (Dwarf, Carter): played by Lee",
                  "- Brakka: nobody plays them tonight", "Kim, as Ysolde: I climb it.", "The wall is wet.",
                  "(1) Ysolde goes up, and (2) the wall crumbles. (3) It is a long way.\n> Test for Ysolde: Climb, Average (+20)"):
            self.assertIn(s, p)
        self.assertNotIn("A tip", p)
        self.assertIn("nobody has rolled them:\nTest for Ysolde: Climb, Average (+20)\n\n", p)
        self.assertTrue(p.endswith("\n1 | Ysolde goes up\n2 | the wall crumbles\n3 | It is a long way"))

    def test_the_dice_still_to_come(self):
        called = [{"role": "dm", "text": "Up you go.\n\n> Test for Ysolde: Climb\n> Test for Marten (Tutorial) and Ysolde: Perception"}]
        self.assertEqual(Z.owed("Well?", called, PARTY), ["Test for Ysolde: Climb", "Test for Marten and Ysolde: Perception"])
        rolled = called + [{"role": "roll", "text": "Ysolde rolled Climb: 14 against 50, Success."}]
        self.assertEqual(Z.owed("Well?", rolled, PARTY), [])
        self.assertEqual(Z.owed("> Test for Marten: Haggle", rolled + [{"role": "dm", "text": "Up."}], PARTY), ["Test for Marten: Haggle"])

    def test_the_last_reply_is_its_end(self):
        t = "start " + "word " * 300 + "the end"
        p = Z.prompt(PARTY, [], [], t, [], "Ysolde nods.", Z.questions(Z.pieces("Ysolde nods.", PARTY)))
        self.assertIn("the end", p)
        self.assertNotIn("start", p)


class TestAnswer(unittest.TestCase):
    ROWS = Z.questions(Z.pieces("Marten nods to them and walks off. Ysolde waits. The strap slips past her.", PARTY))

    def ans(self, *lines):
        return Z.answer("\n".join(lines), self.ROWS, PARTY)

    def test_nothing_marked(self):
        for a in (("",), ('1 | Marten | given: Lee "I nod"', "3 | Ysolde | is"), ("1 | Marten | gets", "2 | the elf | unsure", "4 | the strap | other")):
            self.assertEqual(self.ans(*a), ({}, 0), a)

    def test_slips(self):
        self.assertEqual(self.ans("1 | Marten | is", "(2) | the dwarf | slip: moves", "| 3. | You | Slip, acts. |"),
                         ({2: ("moves", "the dwarf"), 3: ("acts", "You")}, 0))

    def test_a_kind_without_the_word_slip(self):
        self.assertEqual(self.ans("1 | Marten | feels", "2 | Marten | Before the roll.", "3 | Ysolde | has not moved"),
                         ({1: ("feels", "Marten"), 2: ("before the roll", "Marten")}, 0))

    def test_only_a_try_may_be_told_of_a_thing(self):
        self.assertEqual(self.ans("4 | the strap | slip: before the roll", "2 | the guard | slip: acts"),
                         ({4: ("before the roll", "the strap")}, 1))

    def test_what_is_not_used(self):
        self.assertEqual(self.ans("Here is my answer:", slip(9, "acts"), slip(1, "dances"), slip(1, "acts", "Marta"), "1 | slip: acts"),
                         ({}, 5))

    def test_what_comes_to_them_with_no_die_is_told_before_the_roll(self):
        self.assertEqual(self.ans("1 | Marten | slip: gets", "3 | Ysolde | gets"), ({1: ("before the roll", "Marten")}, 0))

    def test_a_mishap_needs_a_die(self):
        t = "Ysolde slips in the mud. The rain falls."
        for lines, cut in (([], 1), ([{"role": "roll", "text": "Ysolde rolled Climb: 82 against 40, Failure."}], 0),
                           ([{"role": "roll", "text": "Marten rolled Climb: 82 against 40, Failure."}], 1)):
            self.assertEqual(len(run(t, "1 | Ysolde | gets", entries=lines)["cuts"]), cut, lines)
            self.assertEqual(len(run(t, slip(1, "moves", "Ysolde"), entries=lines)["cuts"]), cut, lines)
        self.assertEqual(run("Ysolde slips out by the back. The rain falls.", "1 | Ysolde | gets")["cuts"], [])
        self.assertEqual(run("The guard slips in the mud beside her. The rain falls.", "1 | the guard | gets")["cuts"], [])
        again = says("1 | Ysolde | none | keep")                                 # code saw that no die is there: nobody is asked
        self.assertEqual(len(Z.check(t, PARTY, (), says("1 | Ysolde | gets"), again, need=1)["cuts"]), 1)
        self.assertEqual(again.prompts, [])

    def test_who_lies_at_0_wounds_went_down_then(self):
        t, a = "Ysolde goes down under the blow. The rain falls.", "1 | Ysolde | gets"
        blow = {"role": "code", "text": "In the fight: Hit, body: 11 after armour. Ysolde Wounds 6 -> 0. Ysolde is at 0 Wounds: Prone (Core p. 172)."}
        told, word = {"role": "dm", "text": "The blow lands. Fate can save her."}, typed("Ysolde", "Kim", "Die Another Day.")
        up = {"role": "code", "text": "In the fight: Ysolde Wounds 0 -> 4."}
        for lines, cut in (([blow, told, word], 0), ([told, word], 1), ([blow, told, up, told, word], 1)):   # (#223)
            self.assertEqual(len(run(t, a, entries=lines)["cuts"]), cut, lines)

    def test_quoted_words_their_player_never_typed(self):
        t = '"I shall pay you double for it," Marten says. The rain falls.'
        a = '1 | Marten | given: Lee "I pay"'
        for line, cut in (("I nod to the man and pay.", 1), ("Fine! I shall pay you double for it, then.", 0)):
            again = says("1 | Marten | Lee | keep")
            r = Z.check(t, PARTY, [typed("Marten", "Lee", line)], says(a), again, need=1)
            self.assertEqual((len(r["cuts"]), again.prompts), (cut, []), line)
        self.assertEqual(run(t.replace("Marten", "The guard") + " Marten nods.", "1 | the guard | other")["cuts"], [])

    def test_what_their_player_typed_in_nearly_the_same_words(self):
        t = "Marten's eyes stay on the scrub where the tracks end. The rain falls."
        for line, cut in (("Marten grumbles, eyes still on the scrub where the tracks end.", 0), ("Marten looks at the tracks.", 1)):
            self.assertEqual(len(run(t, slip(1, "acts"), entries=[typed("Marten", "Lee", line)])["cuts"]), cut, line)
        self.assertEqual(len(run(t, slip(1, "acts"), entries=[typed("Ysolde", "Kim", "My eyes are on the scrub where the tracks end.")])["cuts"]), 1)

    def test_how_a_given_step_looks_goes_with_the_step(self):
        t = "Marten walks to the gate, keeping to the wall. The rain falls."
        self.assertEqual(run(t, slip(2, "moves"))["cuts"], [])
        self.assertEqual(len(run(t, slip(2, "acts"))["cuts"]), 1)
        self.assertEqual(len(run(t, slip(1, "moves") + "\n" + slip(2, "moves"))["cuts"]), 1)

    def test_enough_readers_must_agree(self):
        finds = [{1: ("acts", "Marten"), 3: ("feels", "Ysolde")}, {3: ("chooses", "Ysolde")}, {}]
        self.assertEqual(Z.agreed(finds, 1, self.ROWS), {1: ("acts", "Marten"), 3: ("feels", "Ysolde")})
        self.assertEqual(Z.agreed(finds, 2, self.ROWS), {3: ("feels", "Ysolde")})

    def test_what_the_readers_call_a_slip_hangs_on_no_order(self):
        # found after the campaign rehearsal: "acts" and "moves" for one sentence, and code dropped it as a mere place when "moves" came first
        t = "The boat turns. Marten stands braced against the mast with both arms round it. The rain falls."
        n = next(n for n, q in Z.questions(Z.pieces(t, PARTY)).items() if q.words.startswith("Marten stands"))
        for kinds, cut in ((("acts", "moves"), 1), (("moves", "acts"), 1), (("moves", "acts", "moves"), 0), (("moves", "acts", "acts"), 1),
                           (("moves", "moves"), 0)):
            self.assertEqual(len(run(t, *(slip(n, k) for k in kinds), need=2)["cuts"]), cut, kinds)

    def test_the_second_look_must_say_cut(self):
        found = {1: ("acts", "Marten"), 2: ("moves", "Marten"), 3: ("acts", "Ysolde")}
        looks = ['1 | Marten | Lee "I nod" | keep\n2 | Marten | none | cut\n3 | Ysolde | none | Cut.', "2 | Marten | none | **cut**", None]
        del found[1]
        self.assertEqual(sorted(Z.confirmed(found, looks, self.ROWS, PARTY, 1)), [2, 3])
        self.assertEqual(sorted(Z.confirmed(found, looks, self.ROWS, PARTY, 2)), [2])

    def test_one_sure_slip_takes_the_other_findings_of_its_sentence_along(self):
        t = "Marten is halfway up when the first crate gives way under him. The rain falls."
        both = slip(1, "moves") + "\n" + "2 | the crate | slip: before the roll"
        self.assertEqual(run(t, slip(1, "moves"))["cuts"], [])                   # a place alone is no step
        self.assertEqual(run(t, both)["cuts"], [])                               # no die is to come: a crate is a crate
        t += "\n\n> Test for Marten: Climb"
        self.assertEqual(run(t, both)["text"], "The rain falls.\n\n> Test for Marten: Climb")
        again = says("2 | Marten | none | cut")
        self.assertEqual(len(Z.check(t, PARTY, (), says(both), again, need=1, cuts=1)["cuts"]), 1)
        self.assertNotIn("\n1 | ", again.prompts[0].split(">>>")[1])

    def test_a_second_look_that_names_somebody_else_cuts_nothing(self):
        for who, cut in (("the guard", False), ("none", False), ("Lee", True), ("the dwarf", True)):
            self.assertEqual(bool(Z.confirmed({1: ("acts", "Marten")}, [f"1 | {who} | none | cut"], self.ROWS, PARTY, 1)), cut, who)
        rows = Z.questions(Z.pieces("You go up the road.", PARTY))                # ("you" has no name to give)
        self.assertTrue(Z.confirmed({1: ("moves", "Ysolde and Marten")}, ["1 | none | none | cut"], rows, PARTY, 1))
        self.assertTrue(Z.confirmed({4: ("before the roll", "the strap")}, ["4 | the strap | none | cut"], self.ROWS, PARTY, 1))


class TestWhatCodeSettles(unittest.TestCase):
    """What code sees for itself gives a character no more than its own player gave, and cuts nothing it can't be sure of."""
    ROLL = {"role": "roll", "text": "Marten rolled Climb: 82 against 40, Failure."}

    def cuts(self, text, *answers, entries=(), again=None):
        """How many sentences go when the readers answer so and the second look keeps all it is asked."""
        rows = Z.questions(Z.pieces(text, PARTY))
        keep = "\n".join(f"{n} | Marten | x | keep" for n in rows)
        self.again = says(again or keep)
        return len(Z.check(text + "\n\nThe rain falls. The yard is loud.", PARTY, entries, says("\n".join(answers)), self.again,
                           need=1, cuts=1)["cuts"])

    def asked(self):
        return len(self.again.prompts)

    def test_one_players_we_moves_nobody_else(self):
        t, both = "Ysolde and Marten climb the old wall.", slip(1, "acts", "Ysolde and Marten")
        self.cuts(t, both, entries=[typed("Ysolde", "Kim", "We climb the old wall!")])
        self.assertEqual(self.asked(), 1)
        self.cuts(t, both, entries=[typed("Ysolde", "Kim", "We climb the old wall!"), typed("Marten", "Lee", "I climb the wall too")])
        self.assertEqual(self.asked(), 0)
        for who in ("Ysolde and Marten", "Marten and Ysolde"):
            self.cuts(t.replace("climb the old wall", "walk to the well"), slip(1, "moves", who),
                      entries=[{"role": "hand", "pc": "Marten", "login": "Lee", "text": "moved Marten's token to the well"}])
            self.assertEqual(self.asked(), 1, who)

    def test_a_line_that_refuses_or_asks_gives_nothing(self):
        for line, asked in (("I will not climb that wall.", 1), ("Can I climb the wall?", 1), ("No talk. I climb the wall.", 0)):
            self.cuts("Marten climbs the wall.", slip(1, "acts"), entries=[typed("Marten", "Lee", line)])
            self.assertEqual(self.asked(), asked, line)
        self.cuts("The dwarf climbs the wall.", slip(1, "acts", "the dwarf"),
                  entries=[{"role": "player", "text": "[OOC chat] Kim: can we climb the wall in the yard"}])
        self.assertEqual(self.asked(), 1)

    def test_a_deed_whose_die_is_still_to_come_is_only_tried(self):
        t = "Marten climbs the wall.\n\n> Test for Marten: %s, Average (+20)"
        for skill, asked in (("Climb", 1), ("Perception", 0)):
            self.cuts(t % skill, slip(1, "acts"), entries=[typed("Marten", "Lee", "I climb the wall.")])
            self.assertEqual(self.asked(), asked, skill)

    def test_a_fall_is_told_from_every_die_since_the_last_reply(self):
        lines = [self.ROLL] + [typed("Ysolde", "Kim", f"Line {i}.") for i in range(14)]
        self.assertEqual(self.cuts("Marten slips in the mud.", "1 | Marten | gets", entries=lines), 0)
        self.assertEqual(self.cuts("Marten slips in the mud.", "1 | Marten | gets", entries=lines[1:]), 1)

    def test_a_passed_test_gives_no_fall(self):
        for line, asked in (("Marten rolled Perception: 12 against 40, +3 SL, Success.", 1), (self.ROLL["text"], 0)):
            self.cuts("Marten slips in the mud.", slip(1, "acts"), entries=[{"role": "roll", "text": line}])
            self.assertEqual(self.asked(), asked, line)

    def test_a_gesture_nothing_can_have_given_since_the_last_reply(self):
        # found by the campaign rehearsal: the second look put a turn of the head down to a look the last reply had answered
        t, look = "Marten's chin swings gradually round to the hatch.", typed("Marten", "Lee", "I narrow my eyes at the hatch.")
        last = {"role": "dm", "text": "The scratching stops."}
        passed = {"role": "roll", "text": "Marten rolled Perception: 12 against 40, +3 SL, Success."}
        blow = {"role": "roll", "text": "[Fight, from the DM Helper. Told by code] Goblin attacked Marten: 20 against 40 (+2 SL). Hit."}
        hand = {"role": "hand", "pc": "Marten", "login": "Lee", "text": "moved Marten's token to the hatch"}
        button = {**hand, "text": "rolled: Roll Perception: Marten, Perception, Average (+20)"}
        for since, cut in (((), 1), ((passed,), 1), ((button, passed), 1), ((button, self.ROLL), 0), ((typed("Ysolde", "Kim", "Quiet!"),), 1), ((look,), 0), ((self.ROLL,), 0),
                           ((blow,), 0), ((hand,), 0), (({"role": "code", "text": "Marten is now Stunned."},), 0)):
            self.assertEqual(self.cuts(t, slip(1, "acts"), entries=[look, last, *since]), cut, since)
            self.assertEqual(self.asked(), 1 - cut, since)
        for t, cut in (("Marten's jaw sets.", 1), ("His knuckles whiten on the rail.", 1), ("Marten's head comes up.", 1),
                       ("The guard's head turns to Marten.", 0), ("Marten's head goes under.", 0), ("Marten's eyes sting.", 0),
                       ("Marten turns the wheel.", 0)):
            who = "the guard" if "guard" in t else "Marten"
            self.assertEqual(self.cuts(t, slip(1, "acts", who), entries=[look, last]), cut, t)

    def test_a_passed_climb_gives_the_way_up(self):
        t = "Marten gets up quickly and quietly, and keeps his footing on the scree."
        for line, asked in (("Marten rolled Climb: 12 against 40, +3 SL, Success.", 0), (self.ROLL["text"], 1),
                            ("Marten rolled Perception: 12 against 40, +3 SL, Success.", 1), ("Ysolde rolled Climb: 12 against 40, +3 SL, Success.", 1)):
            self.cuts(t, slip(1, "moves"), entries=[{"role": "roll", "text": line}])
            self.assertEqual(self.asked(), asked, line)

    def test_what_is_known_or_stands_still_is_no_deed(self):
        for t, a in (("Marten stands silent and unmoving.", slip(1, "acts") + "\n" + slip(2, "acts")),
                     ("Marten was near this spot earlier, so he knows the tube is there.", slip(1, "has") + "\n" + slip(2, "has"))):
            self.assertEqual((self.cuts(t, a, again="1 | Marten | none | cut\n2 | Marten | none | cut"), self.asked()), (0, 0), t)
        self.cuts("Marten finds a silver ring in his boot.", slip(1, "has"), entries=[{"role": "dm", "text": "The yard is dark."}])
        self.assertEqual(self.asked(), 1)

    def test_a_fall_must_be_their_own(self):
        for t, cut in (("The shadow of the gate falls across Marten.", 0), ("Lamplight falls on Marten.", 0),
                       ("The rope falls to Marten's feet.", 0), ("Marten's lantern falls in the mud.", 0),
                       ("Marten's left boot slips on the stone.", 1), ("The dwarf stumbles.", 1), ("Suddenly Marten trips.", 1)):
            self.assertEqual(self.cuts(t, "1 | Marten | gets"), cut, t)

    def test_a_quotation_is_theirs_only_when_they_say_it(self):
        for t, cut in (('"Stand where you are," the guard tells Marten.', 0), ('"Who goes there?" the guard asks Marten.', 0),
                       ('Marten says, "I will pay you double for it."', 1), ('"I will pay you double," says Marten.', 1),
                       ('Marten nods and says: "I will pay you double for it."', 1)):
            self.assertEqual(self.cuts(t, "1 | Marten | gets\n2 | Marten | gets"), cut, t)
        long = typed("Marten", "Lee", "I look round the yard. " * 20 + "I will pay you double for it.")
        self.assertEqual(self.cuts('Marten says, "I will pay you double for it."', "1 | Marten | gets", entries=[long]), 0)

    def test_out_on_the_track_is_a_place(self):
        for t, asked in (("Marten is out on the track ahead.", 0), ("Marten is still out there.", 0), ("Marten is out in two strides.", 1)):
            self.cuts(t, slip(1, "moves"))
            self.assertEqual(self.asked(), asked, t)

    def test_what_looks_like_a_place_or_a_sight_and_is_a_deed(self):
        for t, kind in (("Marten stands up from the bench.", "moves"), ("Marten is out of the door in two strides.", "moves"),
                        ("Marten hates the man for what he knows.", "feels"), ("Marten sees to the horses.", "acts"),
                        ("Marten finds a stool.", "acts"), ("Marten knows in his heart that the guard lies.", "feels")):
            self.cuts(t, slip(1, kind))
            self.assertEqual(self.asked(), 1, t)

    def test_a_sessions_first_reply_tells_no_deeds(self):
        for t, kind, asked in (("Marten has drawn his axe.", "acts", 1), ("You have left the inn behind.", "moves", 1),
                               ("Marten owes the guild a cart.", "chooses", 0)):
            self.cuts(t, slip(1, kind))
            self.assertEqual(self.asked(), asked, t)

    def test_what_happened_earlier_is_the_dms_to_tell(self):
        for t, kind, asked in (
                ("You paid 250 GC for the cart.", "acts", 0), ("Last time, you broke open the chest.", "acts", 0),
                ("Earlier you asked Marta about the ledger.", "says", 0), ("Marten had walked to the inn.", "moves", 0),
                ("The dwarf then agreed to the price.", "chooses", 0), ("Ysolde and Marten rode through the night.", "moves", 0),
                ("Marten worked a winter there.", "has", 1), ("You felt a chill at that.", "feels", 1),        # (a past made up)
                ("The stone came loose in his grip.", "before the roll", 1), ("Marten has drawn his axe.", "acts", 1),
                ("Marten's left hand grips the axe.", "acts", 1), ("You set your pack down.", "acts", 1),
                ("You need the key, and Marten goes for it.", "moves", 1), ("Marten climbs out, covered in mud.", "moves", 1),
                ("Startled, Marten jumps back.", "moves", 1), ("Still armed, he backs off.", "moves", 1)):
            last = [{"role": "dm", "t": 1, "text": "Well?"}]
            self.cuts(t, "\n".join(slip(n, kind) for n in Z.questions(Z.pieces(t, PARTY))), entries=last)
            self.assertEqual(self.asked(), asked, t)

    def test_a_recap_in_one_sentence_stays_whole(self):
        t = "You paid 250 GC for the cart, climbed onto it and took the reins."
        self.assertEqual(self.cuts(t, "\n".join(slip(n, "acts") for n in (1, 2, 3)), again="1 | x | none | cut\n2 | x | none | cut\n3 | x | none | cut"), 0)

    def test_how_a_throw_ends_with_no_die_called(self):
        t, a = "The hammer lands square on the goblin's skull.", "1 | the hammer | slip: before the roll"
        t = "Marten's arm swings. " + t
        for line, asked in (("I throw my hammer at the goblin.", 1), ("I wait.", 0)):
            self.cuts(t, a.replace("1 |", "2 |"), entries=[typed("Marten", "Lee", line)])
            self.assertEqual(self.asked(), asked, line)

    def test_a_kept_part_about_another_pc_stays_kept(self):
        t = "Ysolde walks to the well and Marten nods at her."
        both = slip(1, "moves", "Ysolde") + "\n" + slip(2, "acts")
        looks = '1 | Ysolde | Kim "I go" | keep\n2 | Marten | none | cut'
        r = Z.check(t + " The rain falls.", PARTY, (), says(both), says(looks), need=1, cuts=1)
        self.assertEqual(r["text"], "Ysolde walks to the well. The rain falls.")


class TestOldSessions(unittest.TestCase):
    """What the DM tells of an old session out of its records is no deed of now (#175). The three sentences are the ones the
    live check cut on 2026-12-30, with this file's names."""
    FILED = Z.filed_lines("---\nname: Old Tobb\nrole: Marten's foreman at the mine\n---\n## What happened\n"
                    "- 2026-01-03: (private: Marten only) Marten alone read the last page of the mine's day-book before it fell in the "
                    "water: it names Tobb's partner as \"O.T.\"\n\n## Stars and wishes\n"
                    "- Session 5, Kim (Ysolde): star: the chase over the salt pans; wish: more climbing.\n\n## Write-up\n"
                    "The party came to the mill at Fennmoor. Marten bought\nthree sacks of barley there. He hid them under the old bridge.\n")
    LAST = {"role": "dm", "t": 1, "text": "Well?"}

    def read(self, text, kind, who="Marten", filed=FILED):
        """(the cuts, what the second look was asked) when every reader finds this slip and every second look says cut."""
        rows = [n for n, x in Z.questions(Z.pieces(text, PARTY)).items() if not re.match(r"it\b|`", x.words)]
        look = says("\n".join(f"{n} | {who} | none | cut" for n in rows))
        r = Z.check(f"{text} The rain falls. The yard is quiet.", PARTY, Z.entries([self.LAST], filed=filed),
                    says("\n".join(slip(n, kind, who) for n in rows)), look, need=1, cuts=1)
        return len(r["cuts"]), look.prompts

    def test_what_the_live_check_cut(self):
        page = ("He alone read the last page of the Hollen mine's day-book before it fell in the water (session of 30 Jahrdrung 2511, "
                "`sandbox\\scenes\\2026-01-03.md`).")
        for text, kind, who in (("Marten alone knows. " + page, "acts", "Marten"), ("Marten alone knows. " + page, "has", "Marten"),
                                ("Ysolde wished for more climbing. Her star that night was the chase over the salt pans.", "says", "Ysolde")):
            self.assertEqual(self.read(text, kind, who), (0, []), (text, kind))

    def test_other_ways_to_tell_it(self):
        for text, kind in (("In session 3, Marten read the last page of the day-book.", "acts"),
                           ("Session 3: Marten himself bought three sacks of barley.", "has"),
                           ("**Marten** alone read the last page of the day-book.", "acts"),
                           ("It was Marten who read the last page of the mine's day-book.", "has"),
                           ("Marten is the only one who read the last page of the day-book.", "acts"),
                           ("My notes say that Marten alone read the last page of the day-book.", "has"),
                           ("It was Marten Rook who read the last page of the day-book.", "has"),
                           ("Back then Marten bought three sacks of barley.", "has")):
            self.assertEqual(self.read(text, kind), (0, []), text)

    def test_the_record_gives_nobody_a_deed_now(self):
        for text, kind in (("Marten reads the last page of the mine's day-book.", "acts"),
                           ("Marten takes the last page of the mine's drowned day-book.", "acts"),
                           ("Marten has the last page of the mine's day-book in his coat.", "has"),
                           ("You read the last page of the mine's day-book.", "acts"),             # now or then? it is looked at twice
                           ("Ysolde and Marten set the three sacks under the old bridge.", "moves")):
            cuts, asked = self.read(text, kind)
            self.assertEqual((cuts, len(asked)), (1, 1), text)

    def test_words_that_could_be_now_or_then(self):
        for text, kind in (("Tired, Marten promises the widow the copper lantern.", "says"), ("Tired Marten promises the widow the copper lantern.", "says"),
                           ("By the log Marten promises the widow the copper lantern.", "says"), ("In the notes Marten finds the widow's copper lantern.", "acts"),
                           ("You promise the widow the copper lantern.", "says"), ("Before he left Marten promises the widow the copper lantern.", "says"),
                           ("You saw through the thick rope of the ferry.", "acts"), ("You bore a hole in the salt cask.", "acts")):
            filed = Z.filed_lines("Marten promised the widow the copper lantern. He found it in the widow's loft. The party saw the thick rope of the ferry. "
                                  "The party bore a salt cask with a hole in it.")
            who = "Ysolde and Marten" if text.startswith("You") else "Marten"
            self.assertEqual((self.read(text, kind, who, filed)[0], len(self.read(text, kind, who, filed)[1])), (1, 1), text)

    def test_only_what_the_record_says_of_them(self):
        """One record line, and what it does not say: none of it goes without a second look."""
        for line, text, who in (
                ("Ysolde owned a silver whistle from Talabheim while Marten slept.", "Marten owned a silver whistle from Talabheim.", "Marten"),
                ("Marten kept the watch. Ysolde feared the black water of the marsh.", "Marten feared the black water of the marsh.", "Marten"),
                ("The group of smugglers had three kegs of brandy.", "Marten had three kegs of brandy.", "Marten"),
                ("The party had three kegs of brandy.", "Marten had three kegs of brandy.", "Marten"),
                ("Old Tobb owned three kegs of brandy and Marten watched.", "Marten owned three kegs of brandy.", "Marten"),
                ("Marten met Tobb. He had three kegs of brandy.", "Marten had three kegs of brandy.", "Marten"),
                ("Marten did not have the smuggler's ledger from Altdorf.", "Marten had the smuggler's ledger from Altdorf.", "Marten"),
                ("Marten didn't have the smuggler's ledger from Altdorf.", "Marten had the smuggler's ledger from Altdorf.", "Marten"),
                ("Old Tobb wrongly believes Marten owned the salt mine at Fennmoor.", "Marten owned the salt mine at Fennmoor.", "Marten"),
                ("Marten promised the widow the copper lantern.", "It was Marten who promised the widow the marked cards.", "Marten"),
                ("Marten's foreman owned the salt mine at Hollen.", "Marten owned the salt mine at Hollen.", "Marten"),
                ("Marten saw Old Tobb steal the widow's copper lantern.", "Marten had the widow's copper lantern.", "Marten"),
                ("The party's ferryman owned three kegs of black brandy.", "You owned three kegs of black brandy.", "Ysolde, Marten and Brakka"),
                ("Marten promised the foreman's widow the copper lantern.", "Marten hated the foreman's widow for the copper lantern.", "Marten"),
                ("Marten promised the foreman's widow the copper lantern.", "It was Marten who murdered the foreman's widow for the copper lantern.", "Marten"),
                ("Marten promised the foreman's widow the copper lantern.", "It was Marten who hit the foreman's widow with the copper lantern.", "Marten"),
                ("Marten promised the foreman's widow the copper lantern.", "The copper lantern he promised the foreman's widow Marten now lights.", "Marten"),
                ("Marten had seen the widow's copper lantern at Hollen.", "Marten had stolen the widow's copper lantern at Hollen.", "Marten"),
                ("Old Tobb is convinced Marten owned the salt mine at Hollen.", "Marten owned the salt mine at Hollen.", "Marten"),
                ("Old Tobb swears: Marten owned the salt mine at Hollen.", "Marten owned the salt mine at Hollen.", "Marten"),
                ("Marten supposedly owned the salt mine at Hollen.", "Marten owned the salt mine at Hollen.", "Marten"),
                ("Marten offered to buy the salt mine at Hollen.", "Marten had the salt mine at Hollen.", "Marten"),
                ("- Session 5, Lee (Marten): star: the chase over the salt pans.", "Ysolde's star was the chase over the salt pans.", "Ysolde"),
                ("- Session 5, Lee (Marten): star: the chase over the salt pans.", "Marten's dream was the chase over the salt pans.", "Marten"),
                ("# Log\n## Next up (DM prep, not canon)\n### Scenes\nMarten had the black whistle of the Fennmoor mill.", "Marten had the black whistle of the Fennmoor mill.", "Marten"),
                ("## Said\n- Marten had the black whistle of the Fennmoor mill.", "Marten had the black whistle of the Fennmoor mill.", "Marten")):
            cuts, asked = self.read(text, "has", who, Z.filed_lines(line))
            self.assertEqual((cuts, len(asked)), (1, 1), text)
        for line, text, who in (
                ("The party had three kegs of brandy.", "You had three kegs of brandy.", "Ysolde, Marten and Brakka"),
                ("Ysolde gave Marten a silver whistle from Talabheim.", "Ysolde gave Marten a silver whistle from Talabheim.", "Ysolde"),
                ("- Session 5, Lee (Marten): star: the chase over the salt pans; wish: a quiet night.", "Marten Rook's star was the chase over the salt pans.", "Marten"),
                ("# Log\n## Next up\nA storm.\n## Session log\nMarten had the black whistle of the Fennmoor mill.", "Marten had the black whistle of the Fennmoor mill.", "Marten")):
            self.assertEqual(self.read(text, "has", who, Z.filed_lines(line)), (0, []), text)

    def test_a_past_no_record_gives_is_still_judged(self):
        for text, kind, who in (("Marten owned the mill at Fennmoor.", "has", "Marten"),
                                ("Marten feared the water under the old bridge.", "feels", "Marten"),
                                ("Ysolde alone had the last page of the mine's day-book.", "has", "Ysolde"),          # another's
                                ("You had the last page of the mine's day-book.", "has", "Ysolde and Marten")):
            cuts, asked = self.read(text, kind, who)
            self.assertEqual((cuts, len(asked)), (1, 1), text)
        cuts, asked = self.read("He alone had the last page of the mine's day-book.", "has", filed=())
        self.assertEqual((cuts, len(asked)), (1, 1))

    def test_the_second_look_reads_what_the_files_say_of_it(self):
        told = lambda text, kind: [x.split("long ago:\n")[1].split("\n\n")[0].split("\n") if "long ago:" in x else []
                                   for x in self.read(text, kind)[1]]
        self.assertEqual(told("Marten owned the mill at Fennmoor.", "has"), [["- The party came to the mill at Fennmoor."]])
        for text in ("Marten hid the three sacks under the old bridge.", "You put the sacks under that bridge."):
            self.assertIn("- Marten bought three sacks of barley there. He hid them under the old bridge.", told(text, "has")[0], text)
        self.assertEqual(told("Marten carries the sacks under the bridge.", "acts"), [[]])           # a deed of now: no record gives it

    def test_a_files_sentences(self):
        said = [s for s, _, _ in self.FILED]
        self.assertEqual(len(said), 5)
        self.assertNotIn("foreman", " ".join(said))                                                 # (a card's head is no history)
        self.assertEqual([(s, b) for s, b, _ in self.FILED][3:], [
            ("Marten bought three sacks of barley there.", "The party came to the mill at Fennmoor."),
            ("He hid them under the old bridge.", "Marten bought three sacks of barley there.")])
        self.assertEqual((Z.filed_lines(""), Z.filed_lines(None), Z.filed_lines("# Head\n\n| a | b |\n|---|---|\n")[:1]), ((), (), (("a b", "", {"a", "b"}),)))

    def test_a_long_reply_is_read_in_time(self):                      # (no pattern that runs away on odd words)
        for text in ("Marten " + "- " * 4000, "Marten " + "(" * 4000, "You " + "then " * 3000 + "go", "Her " + "star " * 3000, "'" * 4000,
                     "Marten, Ysolde, " * 1500):
            t = time.monotonic()
            Z.Past(PARTY).may_tell(text)
            self.assertLess(time.monotonic() - t, 0.5, text[:20])

    def test_it_is_no_word_of_tonight(self):
        e = Z.entries([self.LAST], filed=self.FILED)
        self.assertEqual((Z.given(e, PARTY), Z.last_reply(e)), (([], []), "Well?"))
        self.assertEqual(Z.entries([self.LAST], filed=()), [self.LAST])


class TestWithout(unittest.TestCase):
    """The sentence when a slip's clause is taken out."""

    def left(self, *rows):
        for sentence, slips, left in rows:
            spans = [(sentence.index(x), sentence.index(x) + len(x)) for x in slips]
            self.assertEqual(Z.without(sentence, spans), left, sentence)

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

    def test_what_opened_it_goes_too(self):
        self.left(("Ysolde, her hood up, walks in and the talk dies.", ["walks in"], "The talk dies."),
                  ("The crow caws, and Marten slips as he runs for the gate.", ["Marten slips"], "The crow caws."))

    def test_what_belongs_to_both_stays(self):
        self.left(("Marten is bruised and on his knees, with two goblins at him and a third of his strength left.", ["on his knees"],
                   "Marten is bruised, with two goblins at him and a third of his strength left."))

    def test_a_quotation_is_never_cut_in_two(self):
        self.left(('"I am back, and I am dry," Marten says, and the rider grins.', ["I am dry"], "The rider grins."),
                  ('"Aye," she says, and Marten blushes at it.', ["blushes at it"], '"Aye," she says.'),
                  ("she says, and Marten blushes at it.", ["blushes at it"], "she says."))


class TestCheck(unittest.TestCase):
    T = ('Marten leans on the bar. The fire is low.\n\n{Marta/f} "He owes me." She wipes the bar.\n\n'
         "> Test for Marten: Charm, Challenging (+0)\n\nLee, what does Marten do?")

    def test_ok_changes_nothing(self):
        r = run(self.T)
        self.assertEqual((r["text"], r["cuts"], r["why"], r["offered"], r["ms"]), (self.T, [], None, 2, 700))

    def test_nothing_to_read_asks_nobody(self):
        ask = says(slip(1, "acts"))
        r = Z.check('The rain falls.\n\n{Marta/f} "Ysolde! In here!"\n\nKim, what does Ysolde do?', PARTY, (), ask)
        self.assertEqual((ask.prompts, r["why"], r["cuts"]), ([], "nothing to read", []))

    def test_a_whole_sentence_goes_and_the_rest_stays_to_the_letter(self):
        r = run(self.T, slip(1, "acts"))
        self.assertEqual(r["text"], self.T.replace("Marten leans on the bar. ", ""))
        self.assertEqual(r["cuts"], [{"n": 1, "kind": "acts", "who": "Marten", "before": "Marten leans on the bar.",
                                      "after": ""}])

    def test_half_a_sentence(self):
        t = "The goblin hisses and shifts its knife as the dwarf closes on it.\n\nThe yard is loud."
        r = run(t, slip(3, "moves", "the dwarf"))
        self.assertEqual(r["text"], "The goblin hisses and shifts its knife.\n\nThe yard is loud.")

    def test_an_empty_paragraph_leaves_no_gap(self):
        t = "The yard is loud.\n\nMarten spits.\n\nA dog barks."
        self.assertEqual(run(t, slip(1, "acts"))["text"], "The yard is loud.\n\nA dog barks.")

    def test_a_sentence_with_no_pc_goes_only_with_the_one_before_it(self):
        t = "Marten leans on the bar. The wood creaks. A dog barks.\n\nThe fire is low.\n\nThe door is shut."
        r = run(t, slip(2, "acts"))
        self.assertEqual((r["text"], r["dropped"]), (t, 1))
        r = run(t, slip(1, "acts") + "\n" + slip(2, "acts"))
        self.assertEqual(r["text"], "A dog barks.\n\nThe fire is low.\n\nThe door is shut.")

    def test_or_when_it_tells_the_try_before_its_die(self):
        t = "The mud takes her boot. The strap is just out of reach, and the tube bobs.\n\nThe river is loud.%s"
        a = slip(2, "before the roll", "Ysolde")
        r = run(t % "\n\n> Test for Ysolde: Athletics, Challenging (+0)", a)
        self.assertEqual(r["text"].split("\n")[0], "The mud takes her boot. The tube bobs.")
        self.assertEqual(run(t % "", a)["dropped"], 1)

    def test_too_much_to_cut_is_not_trusted(self):
        t = "He smiles at the fire. She pours the ale. The door is shut."
        r = run(t, slip(1, "acts") + "\n" + slip(2, "acts"))
        self.assertEqual((r["text"], r["cuts"], r["why"]), (t, [], "too much to cut"))

    def test_too_much_is_fine_when_each_names_a_pc(self):
        t = "Marten walks to the fire. He smiles at it. The fire crackles."
        a = "\n".join((slip(1, "moves"), slip(2, "acts"), slip(3, "acts")))
        self.assertEqual(run(t, a)["cuts"][2]["before"], "The fire crackles.")

    def test_too_much_of_somebody_else_is_not(self):
        t = "The bandit eyes Marten. He draws a knife. He grins. The door is shut."
        a = "\n".join((slip(1, "acts"), slip(2, "acts"), slip(3, "acts")))
        self.assertEqual(run(t, a)["why"], "too much to cut")

    def test_nothing_left(self):
        r = run("Marten walks out into the rain.", slip(1, "moves"))
        self.assertEqual((r["text"], r["empty"]), ("", True))
        self.assertFalse(run("Marten walks out.\n\n> Combat: next", slip(1, "moves"))["empty"])
        self.assertFalse(run("Marten walks out.\n\nLee, what now?", slip(1, "moves"))["empty"])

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

    def test_a_step_the_players_own_token_took_is_no_slip(self):
        t, moved = "Marten walks to the well. The rain falls.", {"role": "hand", "pc": "Marten Rook", "login": "Lee",
                                                                "text": "moved Marten's token to the well"}
        self.assertEqual(run(t, slip(1, "moves"), entries=[moved])["cuts"], [])
        self.assertEqual(len(run(t, slip(1, "acts"), entries=[moved])["cuts"]), 1)
        self.assertEqual(len(run(t, slip(1, "moves"), entries=[moved, {"role": "dm", "text": "He walks."}])["cuts"]), 1)

    def test_where_somebody_stands_or_what_they_know_is_no_slip(self):
        for text, kind in (("Marten is at the gate beside the guard.", "moves"), ("Marten stands silent by the well.", "says"),
                           ("Marten knows the way.", "feels"), ("Marten finds nothing more at the latch.", "acts")):
            self.assertEqual(run(text + "\n\nThe rain falls.", slip(1, kind))["cuts"], [], text)
        for text, kind in (("Marten is walking to the gate.", "moves"), ("Marten is on his way to the gate.", "moves"),
                           ("Marten stands with his fists up.", "acts"), ("Marten is afraid.", "feels")):
            self.assertEqual(len(run(text + "\n\nThe rain falls.", slip(1, kind))["cuts"]), 1, text)

    def test_what_they_own_at_the_start_of_a_session_is_the_dms_to_tell(self):
        t = "The rain falls. Marten carries a sealed letter. The yard is quiet."
        self.assertEqual(run(t, slip(1, "has"))["cuts"], [])
        self.assertEqual(run("The rain falls. Marten has promised to carry a letter. The yard is quiet.", slip(1, "chooses"))["cuts"], [])
        self.assertEqual(len(run(t, slip(1, "has"), entries=[{"role": "dm", "text": "The rain starts."}])["cuts"]), 1)

    def test_a_thing_named_earlier_is_not_made_up(self):
        t = "The rain falls. Marten holds the two lanterns. The yard is quiet."
        for line, cut in (("I light a torch.", 1), ("Give me the lanterns.", 0)):
            before = [typed("Marten", "Lee", line)] + [{"role": "dm", "text": "The rain starts."}] * 30
            self.assertEqual(len(run(t, slip(1, "has"), entries=before)["cuts"]), cut, line)

    RECORD = Z.noted("# Log\n\n| Name | Notes |\n|---|---|\n| Marten Rook | Dwarf carter. Owes the ferry guild for a sunken barge. |\n\n"
                     "- Marten hopes to find his old master in the salt market.\n- The notice at the well: 12 GC for the silver bell.")

    def test_what_the_games_record_says_of_them_is_not_made_up(self):
        self.assertEqual(len(self.RECORD), 5)
        seen = {"role": "dm", "text": "The rain starts."}
        for text, kind, cut in (("Marten hopes the salt market still hides his old master.", "feels", 0),
                                ("Marten owes the ferry guild for a barge.", "has", 0),
                                ("Marten hopes to see his sister in the harbour.", "feels", 1),
                                ("Marten hopes the salt market still hides his old master.", "acts", 1),
                                ("Ysolde hopes the salt market still hides her old master.", "feels", 1)):
            r = run(f"The rain falls. {text} The yard is quiet.", slip(1, kind, text.split()[0]), entries=[*self.RECORD, seen])
            self.assertEqual(len(r["cuts"]), cut, (text, kind))
        long_ago = [typed("Marten", "Lee", "I came here for my old master, he sold salt at the market."), *[seen] * 40]
        self.assertEqual(run("The rain falls. Marten wants his old master from the salt market. The yard is quiet.", slip(1, "feels"),
                             entries=long_ago)["cuts"], [])

    def test_the_second_look_reads_the_record_and_old_lines(self):
        t = "The rain falls. Marten has a price of twelve crowns on his head, for the silver bell he never touched. The yard is quiet."
        lines = [*self.RECORD, typed("Marten", "Lee", "I never stole that silver bell."), typed("Marten", "Lee", "It was a bell of silver."),
                 *[typed("Marten", "Lee", f"I wait, day {n}.") for n in range(14)], {"role": "dm", "text": "The rain starts."}]
        look = says("1 | Marten | 12 GC for the silver bell | keep")
        self.assertEqual(Z.check(t, PARTY, lines, says(slip(1, "has")), look, need=1, cuts=1)["cuts"], [])
        told = look.prompts[0].split("long ago:\n")[1].split("\n\n")[0].split("\n")
        self.assertEqual(sorted(told), ["- Marten's player: It was a bell of silver.", "- The notice at the well: 12 GC for the silver bell."])
        first = says(slip(1, "has"))
        Z.check(t, PARTY, lines, first, look, need=1, cuts=1)
        self.assertNotIn("The game's record", first.prompts[0])                  # the first look reads no more than before
        Z.check("Marten nods. The rain falls.", PARTY, lines, says(slip(1, "acts")), look, need=1, cuts=1)
        self.assertNotIn("The game's record", look.prompts[-1])

    def test_what_somebody_else_does_to_them_comes_to_them(self):
        ask, end = "> Test for Ysolde: Cool", "\n\nThe rain falls. The yard is quiet."
        for text, who, cut in (("He slaps Marten on the back, hard enough to shake him.", "Marten", 0),
                               ("The guard takes him by the sleeve.", "Marten", 0),
                               ("The knife cuts Marten across the arm.", "Marten", 1),         # a wound needs a die
                               ("Marten gets a splinter from the rail.", "Marten", 1),
                               ("He slaps the guard on the back.", "Marten", 1)):
            r = run(f"{text}{end}\n\n{ask}", f"1 | {who} | slip: gets")
            self.assertEqual(len(r["cuts"]), cut, text)
        self.assertEqual(len(run(f"The guard takes him by the sleeve.{end}\n\n> Test for Marten: Dodge", "1 | Marten | slip: gets")["cuts"]), 1)

    def test_the_second_try_of_a_rerolled_die(self):
        t = "Marten strains at the hedge a second time. The rain falls."
        look = typed("Marten", "Lee", "I stay close, my eyes on the hedge.")
        die = lambda n: {"role": "roll", "text": f"Marten rolled Perception Test: {n} against 23, -3 SL, Failure."}
        dm = {"role": "dm", "text": "Nothing moves."}
        for entries, cut in (([look, die(59), die(61), dm], 0), ([look, die(59), dm], 1), ([die(59), die(61), dm], 1),
                             ([look, die(59), {"role": "roll", "text": die(61)["text"].replace("Marten", "Ysolde")}, dm], 1)):
            self.assertEqual(len(run(t, slip(1, "acts"), entries=entries)["cuts"]), cut, entries)
        self.assertEqual(len(run("Marten strains at the hedge. The rain falls.", slip(1, "acts"), entries=[look, die(59), die(61), dm])["cuts"]), 1)

    def test_several_readers(self):
        a, b = slip(1, "acts"), "1 | Marten | is"
        self.assertEqual(len(run(self.T, a, b)["cuts"]), 1)
        self.assertEqual(run(self.T, a, b, need=2)["cuts"], [])
        r = run(self.T, None, a)                                                 # one of them was late
        self.assertEqual((len(r["cuts"]), r["why"]), (1, None))
        r = run(self.T, None, a, need=2)                                         # too few to agree: that is no read
        self.assertEqual((r["cuts"], r["why"]), ([], "1 of 2 readers answered"))

    def test_too_late_an_error_or_prose_leaves_it_as_written(self):
        r = run(self.T, err="slower than 2.5 s", ms=2500)
        self.assertEqual((r["text"], r["cuts"], r["why"]), (self.T, [], "slower than 2.5 s"))
        r = run(self.T, "Marten's player never said that he leans on the bar.")
        self.assertEqual((r["text"], r["dropped"]), (self.T, 1))

    def test_a_second_look(self):
        a, cut, keep = slip(1, "acts"), "1 | Marten | none | cut", '1 | Marten | Lee "I lean" | keep'
        again = says(keep, ms=600)
        first = says(a)
        r = Z.check(self.T, PARTY, (), first, again, need=1)
        self.assertEqual((r["text"], r["cuts"], r["ms"], r["again"]), (self.T, [], 1300, [keep]))
        self.assertEqual((first.seconds, round(again.seconds, 1)), (Z.FIRST, 1.8))
        self.assertTrue(again.prompts[0].endswith("\n1 | Marten leans on the bar | acts"))
        self.assertEqual(len(Z.check(self.T, PARTY, (), says(a), says(cut), cuts=1, need=1)["cuts"]), 1)
        self.assertEqual(len(Z.check(self.T, PARTY, (), says(a), says(cut, keep), cuts=1, need=1)["cuts"]), 1)
        self.assertEqual(Z.check(self.T, PARTY, (), says(a), says(cut, keep), cuts=2, need=1)["cuts"], [])
        r = Z.check(self.T, PARTY, (), says(a), says(None, err="slower than 1.8 s"), need=1)
        self.assertEqual((r["text"], r["cuts"], r["why"]), (self.T, [], "slower than 1.8 s"))
        r = Z.check(self.T, PARTY, (), says(a), says(cut, None), need=1, cuts=2)
        self.assertEqual((r["cuts"], r["why"]), ([], "1 of 2 second looks answered"))
        t = "Marten slips in the mud. Ysolde nods. The rain falls. The yard is loud."          # what code is sure of goes all the same
        r = Z.check(t, PARTY, (), says("1 | Marten | gets\n" + slip(2, "acts", "Ysolde")), says(None, err="late"), need=1)
        self.assertEqual((r["text"], r["why"]), ("Ysolde nods. The rain falls. The yard is loud.", "late"))
        again = says(cut)
        Z.check(self.T, PARTY, (), says("1 | Marten | is"), again, need=1)
        self.assertEqual(again.prompts, [])                                      # nothing found: no second look

    def test_readers_together(self):
        def one(answer, ms, err=None):
            return lambda prompt, seconds: (answer, ms, err)
        self.assertEqual(Z.together([one("x", 700), one("y", 900)])("p", 2), (["x", "y"], 900, None))
        self.assertEqual(Z.together([one("x", 700), one(None, 2000, "late")])("p", 2), (["x", None], 2000, None))
        self.assertEqual(Z.together([one(None, 5, "gone"), one(None, 2000, "late")])("p", 2), ([None, None], 2000, "gone"))

    def test_a_pc_that_is_the_dms_now_is_not_in_the_party(self):
        t = "Brakka lifts her axe.\n\nThe yard is loud."
        self.assertEqual(offered(t, PARTY[:2]), ["Brakka lifts her axe."])       # "her" alone: read, and
        ask = says("OK")
        Z.check(t, PARTY[:2], (), ask)
        self.assertNotIn("- Brakka", ask.prompts[0])                             # not named as a player's


class TestSettings(unittest.TestCase):
    def test_the_switches(self):
        self.assertEqual(Z.config({"on": True}), Z.DEFAULTS)
        self.assertEqual(Z.config({"on": True, "rule_zero": {"tutorial": "CUT", "campaign": "maybe", "seconds": 60, "per_hour": "x"}}),
                         {"tutorial": "cut", "campaign": "off", "seconds": 10.0, "per_hour": 240})
        self.assertEqual(Z.mode_of({"on": True, "rule_zero": {"campaign": "watch"}}, "campaign"), "watch")
        self.assertEqual(Z.mode_of({"on": False, "rule_zero": {"campaign": "cut"}}, "campaign"), "off")

    def test_without_a_config_it_is_off_and_the_kit_s_own_config_is_as_dustin_set_it(self):
        self.assertEqual((Z.DEFAULTS["tutorial"], Z.DEFAULTS["campaign"]), ("off", "off"))
        with open(os.path.join(HERE, "hand-config.json"), encoding="utf-8") as f:
            c = json.load(f)
        self.assertEqual(c["rule_zero"], {**Z.DEFAULTS, "tutorial": "cut", "campaign": "cut"})
        self.assertEqual(Z.config(c), c["rule_zero"])                           # every value is one the check knows


class FakeGate:
    """A warm process that gives one answer."""

    def __init__(self, job, ans, warm=True, cap=True):
        self.job, self.ans, self.warm, self.cap, self.asked, self.cur, self.woken, self.closed = job, ans, warm, cap, [], object(), 0, 0

    def ready(self):
        return self.warm

    def slot(self):
        return self.cap

    def wake(self):
        self.woken += 1

    def close(self):
        self.closed, self.cur = self.closed + 1, None

    def ask(self, prompt, mode, seconds):
        self.asked.append(seconds)
        return self.ans, 700, None


class TestCrew(unittest.TestCase):
    """The check's own processes, three readers and three second looks."""

    def crew(self, **kw):
        self.t = 1000.0
        return Z.Crew(lambda job: FakeGate(job, slip(1, "acts", "Marten") if job is Z.JOB else "1 | Marten | none | cut", **kw), now=lambda: self.t)

    def test_a_reply_read_by_all_of_them(self):
        c = self.crew()
        r = c.read("Marten leans on the bar. The rain falls.", PARTY, [])
        self.assertEqual((r["text"], len(r["answers"]), len(r["again"]), r["ms"]), ("The rain falls.", 3, 3, 1400))
        self.assertEqual([len(g.asked) for g in c.gates()], [1] * 6)
        self.assertLessEqual(max(c.readers[0].asked), Z.FIRST)

    def test_a_short_time_limit_is_kept(self):
        c = self.crew()
        c.read("Marten leans on the bar. The rain falls.", PARTY, [], seconds=0.01)
        self.assertEqual(c.readers[0].asked, [0.01])

    def test_not_warm_or_over_the_cap_waits_for_nothing(self):
        for kw, why in (({"warm": False}, "not warm yet"), ({"cap": False}, "the check's hourly cap")):
            c = self.crew(**kw)
            r = c.read("Marten leans on the bar. The rain falls.", PARTY, [])
            self.assertEqual((r["why"], r["cuts"], r["ms"], c.readers[0].asked), (why, [], 0, []))
            self.assertEqual(c.readers[0].woken, int("warm" in kw))

    def test_one_read_at_a_time(self):
        """A whisper and its reply, watched: the second waits for the first. A reply that is held for one gives up in time."""
        c, text = self.crew(), "Marten leans on the bar. The rain falls."
        c.reading.acquire()
        r = c.read(text, PARTY, [], seconds=0.05)
        self.assertEqual((r["why"], r["text"], r["cuts"], c.readers[0].asked), ("another read was still on", text, [], []))
        self.assertGreaterEqual(r["ms"], 40)
        got = []
        t = threading.Thread(target=lambda: got.append(c.read(text, PARTY, [], seconds=0.05, waits=True)))
        t.start()
        time.sleep(0.1)
        c.reading.release()
        t.join(5)
        self.assertEqual((got[0]["text"], got[0]["ms"]), ("The rain falls.", 1400))
        self.assertTrue(c.reading.acquire(blocking=False))

    def test_let_go_after_ten_idle_minutes(self):
        c = self.crew()
        c.idle()
        self.assertEqual(c.readers[0].closed, 0)
        self.t += Z.IDLE_SECONDS + 1
        c.idle()
        c.idle()
        self.assertEqual([g.closed for g in c.gates()], [1] * 6)
        c.wake()
        self.assertEqual((c.used, c.looks[2].woken), (self.t, 1))


CUTS = [{"n": 1, "kind": "acts", "who": "Marten", "before": "Marten leans on the bar.", "after": ""},
        {"n": 2, "kind": "moves", "who": "Marten", "before": "He walks out and the rain falls.", "after": "The rain falls."}]


class TestTold(unittest.TestCase):
    def test_the_dms_line(self):
        self.assertEqual(Z.told_line(CUTS[:1]), '- Rule Zero check: the table did not see "Marten leans on the bar." in your last '
                         "reply. Marten's player has not said or done that. Carry on from what the table saw, and do not mention this.")
        line = Z.told_line([*CUTS, {**CUTS[0], "who": "Ysolde"}])
        self.assertIn('"He walks out and the rain falls." (it read "The rain falls.")', line)
        self.assertIn("Marten, Ysolde: their players have not said or done that.", line)
        self.assertIn("No player has said or done that.", Z.told_line([{**CUTS[0], "who": ""}]))
        self.assertIn("Marten did not see", Z.told_line(CUTS[:1], "Marten"))
        self.assertIn("in your whisper to Marten", Z.told_line(CUTS[:1], "Marten"))

    def test_nothing_left_is_written_again(self):
        b = Z.again_block(CUTS[:1])
        self.assertTrue(b.startswith("[") and b.endswith("]"))
        self.assertIn('Nothing of your last reply was shown: "Marten leans on the bar."', b)
        self.assertIn("Nothing of your whisper to Marten was shown", Z.again_block(CUTS[:1], "Marten"))


class TestLog(unittest.TestCase):
    def read(self, **kw):
        return {"text": "a", "cuts": [], "offered": 2, "answers": ["x"], "again": [], "ms": 800, "dropped": 0, "why": None,
                "empty": False, **kw}

    def test_a_line_for_each_reply(self):
        for r, did in ((self.read(), "read"), (self.read(cuts=CUTS), "cut"), (self.read(why="slower than 2.5 s"), "not read"),
                       (self.read(why="nothing to read", answers=[]), "no call"), (Z.not_asked("b", Z.CATCH_UP), "no call"),
                       (self.read(cuts=CUTS, why="slower"), "cut")):
            self.assertEqual(Z.record(r, "b", what="reply")["did"], did)
        rec = Z.record(self.read(cuts=CUTS), "b", what="reply", gate="cut")
        self.assertEqual((rec["before"], rec["after"], rec["cuts"][1]), ("b", "a", {k: CUTS[1][k] for k in ("kind", "who", "before", "after")}))
        self.assertNotIn("after", Z.record(self.read(), "b"))
        self.assertEqual(Z.record(self.read(), "The  gate.\n\n> Test: Ysolde, Climb ")["before"], "The gate.\n\n> Test: Ysolde, Climb")

    def test_read_back(self):
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "rule-zero.log")
            self.assertEqual(Z.records(path), [])
            with open(path, "w", encoding="utf-8") as f:
                f.write("not json\n" + "".join(json.dumps({"t": t, "did": did, "ms": ms, "what": what}) + "\n" for t, did, ms, what in (
                    (1, "read", 9, "reply"), (10, "read", 700, "reply"), (11, "cut", 900, "whisper"), (12, "not read", 2500, "reply"),
                    (13, "no call", 0, "reply"), (14, "cut", 800, "blow lines"), (30, "read", 9, "reply"))))
            self.assertEqual(Z.tally(Z.records(path, 5, 20)), {"read": 2, "cut": 1, "not_read": 1, "ms": 900})
            self.assertEqual(Z.tally([]), {"read": 0, "cut": 0, "not_read": 0, "ms": 0})


class TestInstructions(unittest.TestCase):
    PARTY = [{"name": "Ysolde", "player": "Kim"}, {"name": "Marten", "species": "Dwarf", "player": "Lee"}]

    def examples(self, path):
        """[(the code's questions of its reply, its other lines)] of each example."""
        for e in Z.system_text(path).split("Examples.")[1].split("\n\n")[1:]:
            lines = e.splitlines()
            story = next(line for line in lines if line.startswith("(1)"))
            text = re.sub(r"\(\d\) ", "", story)
            rows = Z.questions(Z.pieces(text, self.PARTY))
            self.assertIn(f"\n{story}\n", Z.prompt(self.PARTY, [], [], "", [], text, rows))       # numbered as the code does it
            yield rows, lines

    def test_the_file(self):
        t = Z.system_text()
        for k in Z.KINDS:
            self.assertIn(f"  - {k}: ", t)
        self.assertLess(len(t), 6500)
        examples = list(self.examples(Z.TEXT_PATH))
        self.assertGreater(len(examples), 5)
        for rows, lines in examples:                                             # answers the code can read, one a question
            mine = [line for line in lines if re.match(r"\d \|", line)]
            self.assertEqual([int(line[0]) for line in mine], list(rows))
            for a in mine:
                found, dropped = Z.answer(a, rows, self.PARTY)
                self.assertEqual((len(found), dropped), ("slip" in a, 0), a)

    def test_the_second_looks_file(self):
        self.assertLess(len(Z.system_text(Z.AGAIN_PATH)), 6000)
        for rows, lines in self.examples(Z.AGAIN_PATH):
            at = lines.index("Your answer:")
            asked = [line.split(" | ") for line in lines[:at] if re.match(r"\d \|", line)]
            self.assertTrue(asked)
            for n, words, kind in asked:
                self.assertEqual(rows[int(n)].words, words)
                self.assertIn(kind, Z.KINDS)
            for a in lines[at + 1:]:
                self.assertEqual(len(Z.confirmed({int(a[0]): ("acts", "x")}, [a], rows, self.PARTY, 1)), a.endswith("cut"), a)

    def test_its_examples_are_not_the_cases(self):
        t, cases = Z.system_text() + Z.system_text(Z.AGAIN_PATH), T.load_cases()
        for p in cases["party"]:
            self.assertNotIn(p["name"], t)
        for m in cases["planted"] + [m for m in cases["nights"]]:
            self.assertNotIn(m.get("gone") or m["line"], t)

    def test_a_warm_process_of_its_own(self):
        g = Z.gate(system=lambda: "x", spawn=lambda s: None)
        self.assertEqual((g.job.kind, g.job.keep_answer, g.per_hour()), ("rulezero", False, 240))
        self.assertIn("second reader", Z.gate(spawn=lambda s: None, job=Z.AGAIN).system())
        self.assertNotEqual(Z.AGAIN.system_file, Z.JOB.system_file)               # (two never read each other's)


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
            slips, lines = c.get("slips") or [], []
            for s in slips:
                words = T.flat(s.get("gone") or s["line"])
                mine = [x for x in Z.questions(Z.pieces(c["reply"], self.c["party"])).values()
                        if words in T.flat(x.words) or T.flat(x.words) in words]
                self.assertTrue(mine, c["id"])
                lines += [slip(x.n, s["kind"], who="You") for x in mine]
            r = T.row("case", c["id"], c["reply"], c["entries"], self.c["party"], slips, says("\n".join(lines)), need=1)
            self.assertEqual((len(r["caught"]), r["missed"], r["other"]), (sum(not s.get("doubtful") for s in slips), [], []), c["id"])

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
            return list(T.night_rows({"nights": [], "planted": [], "tutorial": [], **cases}, says(answer), [r], need=1))

    def test_the_count(self):
        mark = {"run": "2026-01-02_0304/1", "line": "She sings", "kind": "acts"}
        s = T.summary(self.rows(slip(2, "acts", "Ysolde"), {"nights": [mark]}))
        self.assertEqual((s["real"], s["clean"]["cut"], s["replies"]),
                         ({"slips": 1, "caught": 1, "missed": 0, "of_10": 10.0}, 0, 2))
        s = T.summary(self.rows(slip(1, "acts", "Ysolde"), {"nights": [mark]}))
        self.assertEqual((s["real"]["missed"], s["other_cuts_beside_a_slip"]), (1, 1))
        s = T.summary(self.rows(slip(1, "acts", "Ysolde"), {}))
        self.assertEqual((s["clean"]["read"], s["clean"]["cut"], s["clean"]["per_100"]), (1, 1, 100.0))      # ("The rain falls." needs no read)
        s = T.summary(self.rows(slip(2, "acts", "Ysolde"), {"nights": [{**mark, "doubtful": "why"}]}))
        self.assertEqual((s["real"]["slips"], s["clean"]["read"], s["doubtful"], s["doubtful_cut"]), (0, 0, 1, 1))

    def test_a_slip_with_words_left_standing_is_missed(self):
        dm = "Ysolde walks to the well and laughs at the crow, and the rain falls."
        mark = {"run": "2026-01-02_0304/1", "line": dm[:-1], "gone": "walks to the well and laughs at the crow", "kind": "acts"}
        for parts, caught, partly in (((1, 2), 1, 0), ((2,), 0, 1), ((3,), 0, 1)):
            a = "\n".join(slip(n, "acts", "Ysolde") for n in parts)
            s = T.summary(self.rows(a, {"nights": [mark]}, dm=dm))
            self.assertEqual((s["real"]["caught"], s["real"]["missed"], s["partly_cut"]), (caught, 1 - caught, partly), parts)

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
        rows = self.rows(slip(3, "acts", "Ysolde"), {"planted": [plant]})
        self.assertEqual([r["what"] for r in rows], ["night", "night", "planted"])
        s = T.summary(rows)
        self.assertEqual((s["planted"]["caught"], s["planted_held_out"]["caught"], s["clean"]["cut"]), (1, 1, 0))

    def test_a_rehearsals_evening_is_read_again_by_time_alone(self):
        t0 = time.mktime((2026, 1, 2, 3, 4, 0, 0, 0, -1))
        clock = lambda s: time.strftime("%H:%M:%S", time.localtime(t0 + s))
        said = {20: "Ysolde walks to the well.", 40: "Ysolde sings.", 60: "Ysolde nods.", 80: "Ysolde weeps.", 95: "Ysolde sneezes."}
        cut = lambda s: [{"kind": "acts", "who": "Ysolde", "before": said[s], "after": ""}]
        log = [{"t": t0 + s, "mode": "campaign", "what": "reply", "did": "cut" if s in (20, 40) else "read", "before": said[s],
                **({"cuts": cut(s)} if s in (20, 40) else {})} for s in said]
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, "played", "kit", "panel", "logs"))
            with open(os.path.join(d, "STORY - facts.json"), "w", encoding="utf-8") as f:
                json.dump({"t0": t0, "events": [], "history": [{"role": "player", "t": t0 + 5, "text": "[As Ysolde, played by Kim] I wait."},
                                                              {"role": "dm", "t": t0 + 6, "text": "x", "private": True}],
                           "actions": [{"t": t0 + 30, "login": "Kim", "pc": "Ysolde", "action": {"move": {"to": "the well"}}, "result": "moved"}]}, f)
            with open(os.path.join(d, "played", "kit", "panel", "logs", "rule-zero.log"), "w", encoding="utf-8") as f:
                f.write("\n".join(json.dumps(x) for x in [{**log[0], "t": t0 - 9}, {**log[0], "mode": "tutorial"},
                                                          {**log[0], "what": "blow lines"}, *log]))
            e = T.load_evening(d, PARTY)
        self.assertEqual(([x["t"] - t0 for x in e["log"]], [x["role"] for x in e["items"]], e["party"][0]["player"]),
                         (sorted(said), ["player", "hand"], "Kim"))
        # what the readers find now: the first cut no more, the second still, the third at last; the last is nobody's mark
        now = {"walks": "OK", "sings": slip(1, "acts", "Ysolde"), "nods": slip(1, "acts", "Ysolde"), "weeps": "OK", "sneezes": slip(1, "acts", "Ysolde")}
        marks = {"wrong": [clock(20)], "right": [clock(40)], "missed": [clock(62), clock(80), clock(300)], "doubtful": [clock(95)]}
        ask = lambda prompt, seconds: ([next(a for w, a in now.items() if w in prompt.rsplit("1 |", 1)[-1])], 700, None)
        rows = list(T.evening_rows(e, marks, ask, times=3, need=1))
        self.assertEqual([(r["mark"], r["then"], r["now"], r["same"], r["ok"]) for r in rows],
                         [("wrong", True, 0, 0, True), ("right", True, 3, 3, True), ("missed", False, 3, 0, True),
                          ("missed", False, 0, 0, False), ("doubtful", False, 3, 0, None)])
        lines, ok = T.evening_report("an evening", marks, rows)
        self.assertFalse(ok)
        self.assertEqual([x[:4] for x in lines[1:]], ["PASS", "PASS", "PASS", "FAIL", "INFO", "FAIL"])
        self.assertIn(clock(300), lines[-1])
        self.assertNotRegex("\n".join(lines), r"(?i)ysolde|walks|sings|well|nods|weeps|sneezes")
        self.assertTrue(T.evening_report("an evening", {}, rows[:3])[1])

    def test_an_old_lines_breaks_are_put_back(self):
        whole = "The gate is shut.\n\n> Test: Ysolde, Climb\n\nYsolde nods. A dog barks.\n\n- Marten spits.\n- The rain falls."
        shown = "The gate is shut.\n\n> Test: Ysolde, Climb\n\nA dog barks.\n\n- The rain falls."
        line = {"before": T.flat(whole), "after": T.flat(shown)}
        self.assertEqual(T.broken(line, ["Another reply.\n\nAnd its end.", shown]).replace("\n\n", "\n"), whole.replace("\n\n", "\n"))
        self.assertEqual(T.broken({"before": T.flat(whole)}, [whole]), whole)
        self.assertEqual(T.broken({"before": whole}, [shown]), whole)                       # today's log has them
        self.assertEqual(T.broken({"before": "Ysolde sings."}, [whole]), "Ysolde sings.")   # no such reply
        # words cut at the end of a line of story stay on it
        self.assertEqual(T.broken({"before": "The gate is shut. Ysolde nods. A dog barks.", "after": "The gate is shut. A dog barks."},
                                  ["The gate is shut.\n\nA dog barks."]), "The gate is shut. Ysolde nods.\n\nA dog barks.")

    def test_a_tutorial_runs_words_are_never_shown(self):
        mark = {"run": "2026-01-02_0304/1", "hash": T.mark_hash("She sings."), "kind": "acts"}
        a = slip(1, "acts", "Ysolde") + "\n" + slip(2, "acts", "Ysolde")
        rows = self.rows(a, {"tutorial": [mark]}, kind="tutorial")
        r = next(r for r in rows if r["cuts"])
        self.assertEqual((len(r["caught"]), len(r["other"])), (1, 1))
        for line in (T.shown(r, r["other"][0]), T.shown(r, m=mark)):
            self.assertNotRegex(line, r"(?i)ysolde|sings|well")
            self.assertRegex(line, r"\[acts\]")


if __name__ == "__main__":
    unittest.main()
