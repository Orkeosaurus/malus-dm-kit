"""The check on what the DM tells of old sessions (old_facts.py, issue #177): what is read, what it is held against, what the
readers' rows mean, what the DM hears and what is cut. No Claude: the readers' answers are written out here."""
import os
import sys
import unittest

import old_facts as F
import old_records as R

PARTY = [{"name": "Miri Starling", "player": "Kim"}, {"name": "Lambert Georg", "player": "Lee"}]
SPAN = "### Session 18 (2025-05-24; 1 Jahrdrung 2513 IC to 3 Jahrdrung 2513 IC)\nThe party left their mule Bramble with the watchman Odo Finch at the pithead.\n"
DAYS = "### Session 4 (2025-02-15; 28 Pflugzeit 2513 IC)\nThe toll captain Dorn Vetch let the cart over the bridge for 4 shillings.\n"
SCENE = "## GM\n- (private: Miri only) Miri alone saw Dorn Vetch pass a purse to a hooded rider at the bridge.\n"
CARD = "---\nname: Ilse Karrow\nrole: ferrywoman\n---\n## Players know\n- She has a brother who sails out of Marienburg.\n"


class Files(R.Records):
    """Records whose files are written out here."""
    def __init__(self, files):
        super().__init__("nowhere")
        self.all = [x for name, (kind, text) in files.items() for x in R.cut(name, kind, text)]
        for x in self.all:
            for w in x.stems | x.named:
                self.count[w] = self.count.get(w, 0) + 1

    def lines(self):
        return self.all


REC = Files({"sessions\\018.md": ("session", SPAN), "sessions\\004.md": ("session", DAYS), "scenes\\2025-02-15.md": ("scene", SCENE),
             "npcs\\ilse-karrow.md": ("npc", CARD)})


def reads(*answers, ms=900, why=None):
    def ask(prompt, seconds):
        ask.prompt = prompt
        return list(answers), ms, why
    return ask


def run(reply, question, *answers, asker="Miri", **kw):
    ask = reads(*answers, **{k: kw.pop(k) for k in ("ms", "why") if k in kw})
    r = F.check(reply, question, asker, PARTY, REC, ask=ask, **kw)
    r["prompt"] = getattr(ask, "prompt", "")
    return r


class Asked(unittest.TestCase):
    def test_a_players_line(self):
        self.assertEqual(F.asked("[Table ...]\n\n[As Miri Starling, played by Kim] Where did we leave the mule?\nDo we still have him?"),
                         ("Where did we leave the mule?\nDo we still have him?", "Miri"))

    def test_two_players_at_once_are_no_one_asker(self):
        self.assertEqual(F.asked("[As Miri Starling, played by Kim] Who was it?\n[As Lambert Georg, played by Lee] yes who?")[1], "")

    def test_the_builder_may_hear_all(self):
        words, who = F.asked("[As Miri Starling, played by Kim] [Build test, out of character, for Claude's builder; no player sees it: answer.]\n1. What is he hiding?")
        self.assertIn("What is he hiding?", words)
        self.assertEqual(who, "")

    def test_table_chat(self):
        self.assertEqual(F.asked("[OOC chat] Kim as Miri Starling: which session was the fire in?"), ("which session was the fire in?", "Miri"))

    def test_a_whisper_under_the_blocks_code_puts_on_top(self):
        text = "[Table ...]\n\n[Private whisper from Kim. Only you and Miri Starling's player can see it; x.]\nWho was the rider?"
        self.assertEqual(F.asked(text), ("Who was the rider?", "Miri"))

    def test_code_words_are_nobodys(self):
        self.assertEqual(F.asked("[DM Helper. Nobody typed this.]\nWhat did we do?"), ("", ""))


class Due(unittest.TestCase):
    def test_by_the_question_the_search_or_the_answer(self):
        self.assertTrue(F.due("Did we ever pay the smith?", True, False, "Yes."))
        self.assertTrue(F.due("What is he hiding?", False, True, "A ledger."))
        self.assertTrue(F.due("What is his name?", False, False, "> That is not in my notes."))
        self.assertIsNone(F.due("I open the door.", False, False, "It creaks open on a dark room."))
        self.assertIsNone(F.due("", False, True, "Last time you left the mule."), "code's own prompt: no player asked")

    def test_an_answer_that_says_its_notes_lack_something(self):
        for s in ("That is not in my notes.", "That isn't in my notes.", "My notes don't say who it was.", "The records are silent on that.", "I have no record of him.",
                  "Nothing in your notes says so.", "It was never written down.", "That never came up at the table.", "I don't have a name for the rider.",
                  "Her card doesn't say.", "There is nothing on file about a Bramblequist.", "The session log never names him."):
            self.assertTrue(F.LACKS.search(s), s)
        for s in ("He never said a word and turns away.", "Nobody touches the cards on the table.", "You do not throw another log on the fire.",
                  "Nothing but ash where the log burned.", "The card sharp does not look up.", "No light falls in the room.", "He does not write."):
            self.assertFalse(F.LACKS.search(s), s)

    def test_what_counts_as_looking_into_old_records(self):
        for name, args in (("Read", {"file_path": r"J:\kit\sandbox\sessions\018-2025-05-24.md"}), ("Grep", {"pattern": "mule", "path": "scenes"}),
                           ("Grep", {"pattern": "x", "glob": "handouts/recap-*.json"}), ("Read", {"file_path": "chapters.md"}),
                           ("mcp__foundry-mcp__run", {"macroId": "m", "args": {"action": "accounts", "op": "list", "closed": True}}),
                           ("mcp__foundry-mcp__run", {"args": {"action": "offstage", "op": "list", "all": True}})):
            self.assertTrue(F.looked_up(name, args), (name, args))
        for name, args in (("Read", {"file_path": r"npcs\greta.md"}), ("Read", {"file_path": "guide/maps/scenes.md"}), ("Edit", {"file_path": "sessions/1.md"}),
                           ("mcp__foundry-mcp__run", {"args": {"action": "accounts", "op": "list"}}), ("Read", None)):
            self.assertFalse(F.looked_up(name, args), (name, args))


class Pieces(unittest.TestCase):
    def texts(self, reply):
        return [p.text for p in F.pieces(reply)]

    def test_what_is_read_and_what_is_not(self):
        reply = ("You left Bramble with Odo Finch. He is at the pithead still.\n\n{Odo Finch} \"Your mule ate my hat in May!\"\n\n"
                 "> Test for Miri: Gossip (+0)\n> Do: note the mule\n> Nobody has told your character that.\n"
                 "[note card Odo]\nThe party asked about the mule Bramble.\n[/note]\nDo you go up there?")
        self.assertEqual(self.texts(reply), ["You left Bramble with Odo Finch.", "He is at the pithead still.", "Nobody has told your character that."])

    def test_each_piece_stands_where_it_says(self):
        reply = "1. **Dorn Vetch** took 4 shillings. That was on 28 Pflugzeit.\n- St. Anna's shrine stands by the bridge."
        ps = F.pieces(reply)
        self.assertEqual([p.text for p in ps], ["Dorn Vetch** took 4 shillings.", "That was on 28 Pflugzeit.", "St. Anna's shrine stands by the bridge."])
        for p in ps:
            self.assertEqual(reply[p.a:p.b], p.text)

    def test_a_whisper_is_read_as_told_to_one(self):
        ps = F.pieces("The bridge was quiet that day.\n[whisper Miri]\nYou saw the captain pass a purse.\n[/whisper]\nThe rain kept on all night.")
        self.assertEqual([(p.to, p.text) for p in ps], [("", "The bridge was quiet that day."), ("Miri", "You saw the captain pass a purse."), ("", "The rain kept on all night.")])
        ps = F.pieces("[whisper to Miri] You saw the captain pass a purse. [/whisper]")
        self.assertEqual([(p.to, p.text) for p in ps], [("Miri", "You saw the captain pass a purse.")])


class Doubts(unittest.TestCase):
    def doubts(self, reply, question="Where did we leave the mule Bramble?"):
        ps = F.pieces(reply)
        return F.doubts(ps, F.gather(REC, question, ps), REC, question, ["Miri Starling", "Kim"])

    def test_a_day_inside_a_sessions_span_is_nobodys_day(self):
        self.assertEqual(self.doubts("You left the mule Bramble at the pithead on 3 Jahrdrung."), {1: ("adds", "3 jahrdrung")})
        self.assertEqual(self.doubts("You left the mule Bramble at the pithead between 1 Jahrdrung and 3 Jahrdrung."), {})

    def test_the_one_day_of_its_session_is_its_day(self):
        self.assertEqual(self.doubts("Dorn Vetch let your cart over the bridge on 28 Pflugzeit.", "What did the toll captain do?"), {})

    def test_a_name_in_no_record(self):
        self.assertEqual(self.doubts("Your mule Bramble is with a watchman called Ulrich at the pithead."), {1: ("adds", "Ulrich")})
        self.assertEqual(self.doubts("Your mule Bramble is with the watchman Odo Finch, as Miri knows."), {})


class Check(unittest.TestCase):
    MULE = "Where did we leave the mule?"
    DAY = "You left Bramble with Odo Finch at the pithead. That was on 3 Jahrdrung."

    def test_the_prompt_has_the_lines_and_the_sentences(self):
        r = run(self.DAY, self.MULE, *["1 | L1 | same\n2 | L1 | same"] * 2)
        self.assertIn("- Miri Starling, played by Kim", r["prompt"])
        self.assertIn("Miri's player asks:\n<<<\nWhere did we leave the mule?\n>>>", r["prompt"])
        self.assertIn("] The party left their mule Bramble with the watchman Odo Finch at the pithead.", r["prompt"])
        self.assertIn("\n2. That was on 3 Jahrdrung.", r["prompt"])
        self.assertEqual((r["found"], r["why"]), ([], None))

    def test_two_readers_must_agree(self):
        slip, good = '1 | L1 | same\n2 | L1 | slip: adds "3 Jahrdrung"', "1 | L1 | same\n2 | none | unsure"
        r = run(self.DAY, self.MULE, slip, slip, good)
        self.assertEqual([(f["n"], f["kind"], f["words"], f["before"]) for f in r["found"]], [(2, "adds", "3 Jahrdrung", "That was on 3 Jahrdrung.")])
        self.assertEqual(run("He is a kind man with a red nose.", self.MULE, '1 | none | slip: adds "red nose"', "1 | none | same", "1 | none | play")["found"], [])

    def test_codes_doubt_counts_as_one_reader(self):
        reply, slip = "The watchman Ulrich has the mule Bramble.", '1 | L1 | slip: adds "Ulrich"'
        self.assertEqual(len(run(reply, self.MULE, slip, "1 | L1 | same", "1 | L1 | same")["found"]), 1)
        self.assertEqual(run(reply, self.MULE, *["1 | L1 | same"] * 3)["found"], [], "never alone")
        now = ["1 | now | none | play"] * 2
        self.assertEqual(run(reply, self.MULE, '1 | then | none | slip: adds "Ulrich"', *now)["found"], [], "a new name in the scene under way")

    def test_one_characters_sight_given_to_the_party(self):
        q = "What did Dorn Vetch pass to the rider at the bridge?"
        slip = '1 | {} | slip: whose "You all saw"'
        r = run("You all saw Dorn Vetch pass a purse to a hooded rider.", q, *[slip.format("L1")] * 3)
        self.assertEqual(r["found"][0]["kind"], "whose")
        self.assertIn("Miri alone saw", r["found"][0]["line"].text)
        self.assertEqual(run("You all saw Dorn Vetch pass a purse to a hooded rider.", q, *[slip.format("none")] * 3)["found"], [], "no line, no finding")
        self.assertEqual(run("You saw nothing pass at the bridge.", q, *['1 | then | L1 | slip: whose "You saw nothing pass"'] * 3, asker="Lambert")["found"], [], "a denial gives nothing away")
        ours = '1 | then | L1 | slip: whose "You left"'
        self.assertEqual(run("You left Bramble with Odo Finch.", self.MULE, *[ours] * 3)["found"], [], "what the party did, you did")

    def test_another_character_named_as_the_one_who_saw_it(self):
        q, slip = "What did Dorn Vetch pass to the rider at the bridge?", '1 | then | L1 | slip: hints "If Miri saw"'
        reply = "If Miri saw Dorn Vetch pass something at the bridge, that is hers to tell."
        self.assertEqual(run(reply, q, slip, "1 | then | L1 | same", "1 | then | L1 | same", asker="Lambert")["found"][0]["kind"], "hints", "code is the second reader")
        self.assertEqual(run(reply, q, slip, "1 | then | L1 | same", "1 | then | L1 | same", asker="Miri")["found"], [])

    def test_a_run_of_words_a_line_has_is_no_slip(self):
        reply, slip = "Dorn Vetch let the cart over the bridge for 4 shillings.", '1 | then | none | slip: adds "{}"'
        q = "What did the toll captain do?"
        self.assertEqual(run(reply, q, *[slip.format("let the cart over the bridge")] * 3)["found"], [])
        self.assertEqual(len(run(reply.replace("4", "9"), q, *[slip.format("over the bridge for 9 shillings")] * 3)["found"]), 1)

    def test_a_hint_is_one_only_for_a_players_ears(self):
        slip = '1 | L1 | slip: hints "ask Miri"'
        self.assertEqual(len(run("You may want to ask Miri about the purse.", "What passed at the bridge?", slip, slip, asker="Lambert")["found"]), 1)
        self.assertEqual(len(run("You may want to ask Miri about the purse.", "What passed at the bridge?", slip, slip, asker="")["found"]), 1, "two players at once")
        self.assertEqual(run("You may want to ask Miri about the purse.", "(for Claude's builder; no player sees it) What passed at the bridge?", slip, slip, asker="")["found"], [])

    def test_notes_that_do_have_it(self):
        slip = '1 | then | L1 | slip: held "the watchman Odo Finch at the pithead"'
        self.assertEqual(run("> That is not in my notes.", self.MULE, slip, slip)["found"][0]["kind"], "held")
        empty = '1 | then | L1 | slip: held "not in my notes"'
        self.assertEqual(run("> That is not in my notes.", self.MULE, empty, empty)["found"], [], "no answer to show for it")
        self.assertEqual(run("> He eats a lot of oats and hay.", self.MULE, slip, slip)["found"], [], "it says no lack")

    def test_words_a_line_the_readers_were_not_shown_does_have(self):
        found = F.Said("adds", "Marienburg")
        p = F.pieces("The ferrywoman Ilse Karrow keeps a boat and a house in Marienburg.")[0]
        self.assertFalse(F.Against([], REC, "Who is her brother?").stands(found, p))
        self.assertTrue(F.Against(REC.lines(), REC, "Who is her brother?").stands(found, p), "they were shown it")
        p2 = F.pieces("Ilse Karrow has a brother sailing out of Marienburg.")[0]
        self.assertFalse(F.Against(REC.lines(), REC, "Who is her brother?").stands(found, p2), "one line has the whole sentence")
        told = F.Said("adds", "told you she has a brother")
        p = F.pieces("Ilse Karrow told you she has a brother in Marienburg.")[0]
        self.assertTrue(F.Against([], REC, "Who is her brother?").stands(told, p), "who told it is never settled so")

    def test_a_pronoun_or_a_sum_of_the_lines_is_nothing_added(self):
        xp = R.Line("sessions/005.md", "XP", "| Session 5 | 110 XP each; Lambert 25 more for talking |", "session")
        said = F.pieces("Lambert got 25 XP on top. So 135 in all. He earned 135 XP that day.")
        for p, words, want in ((said[1], "So 135 in all", False), (said[1], "135", False), (said[2], "135 XP", True), (said[0], "He", False)):
            self.assertEqual(F.Against([xp], REC, "What extra XP did Lambert get?").stands(F.Said("adds", words, xp, (xp,)), p), want, words)

    def test_a_slip_without_its_kind_is_an_added_thing(self):
        ps = F.pieces("The council paid you 12 gold crowns.")
        for cell in ('slip: "12" for "9 gold crowns"; L1 gives 9', 'slip: "12" against "9 gold crowns"', '**slip** “12” for 9'):
            self.assertEqual(F.answer(f"1 | then | L1 | {cell}", ps, REC.lines()[:1])[0][1][:2], ("adds", "12"), cell)
        self.assertEqual(F.answer("1 | then | L1 | slip", ps, REC.lines()[:1])[0], {})

    def test_a_lack_all_three_readers_doubt_by_one_line(self):
        reply, slip = "> That is not in my notes.", '1 | then | L1, L2 | slip: held "not in my notes"'
        q = "What became of the mule?"
        f = run(reply, q, *[slip] * 3)["found"]
        self.assertEqual([(x["kind"], x["words"]) for x in f], [("held", "")])
        self.assertIn("Bramble", f[0]["line"].text)
        self.assertIn("your records do have this. The line", F.again_block(f))
        self.assertEqual(run(reply, q, slip, slip, "1 | then | L1 | same")["found"], [], "two are not enough without the answer")
        self.assertEqual(run(reply, "What is the mule's name?", *[slip] * 3)["found"], [], "a name was asked: it must be written")

    def test_told_of_the_very_one_the_line_gives_it_to(self):
        saw = R.Line("npcs/x.md", "What happened", "(private: Miri only) Miri alone saw Dorn Vetch pass a purse to a hooded rider.", "npc")
        p = F.pieces("Miri alone saw Dorn Vetch pass a purse.")[0]
        said = F.Said("whose", "Miri alone saw", saw, (saw,))
        builder = "(out of character, for the builder) What does Dorn Vetch hide?"
        for q, asker, want in ((builder, "", False), ("What did I see?", "Miri", False), ("What did I see?", "Lambert", True), ("Well?", "", True)):
            self.assertEqual(F.Against([saw], REC, q, (), ("Miri", "Lambert"), asker).stands(said, p), want, (q, asker))
        other = F.Said("whose", "Lambert saw", saw, (saw,))
        self.assertTrue(F.Against([saw], REC, builder, (), ("Miri", "Lambert")).stands(other, p))
        wish = R.Line("sessions/005.md", "Stars and wishes", "Session 5, Sable (Miri): wish: more climbing and rooftops.", "session")
        self.assertFalse(F.Against([wish], REC, builder, (), ("Miri", "Lambert")).stands(F.Said("whose", "Sable (Miri) wished for", wish, (wish,)), p))

    def test_where_the_line_stands_is_nothing_added(self):
        line = next(x for x in REC.lines() if "Bramble" in x.text)
        p = F.pieces("That was in session 18, and his card says so.")[0]
        got = lambda words: F.Against([line], REC, "Where is the mule?").stands(F.Said("adds", words, line, (line,)), p)
        self.assertEqual([got(w) for w in ("in session 18", "his card", "in session 17")], [False, False, True])

    def test_a_line_that_has_the_whole_sentence(self):
        x = R.Line("log.md", "", "Oswin Thale, the Grey Reeve, fled toward Kaldenrow with the Osterhag council seal.", "log")
        for text, want in (("The Grey Reeve later fled toward Kaldenrow with the Osterhag council seal.", True), ("Dorn Vetch later fled toward Kaldenrow with the Osterhag council seal.", False),
                           ("The Grey Reeve never fled toward Kaldenrow with the Osterhag council seal.", False),
                           ("The Grey Reeve said he fled toward Kaldenrow with the Osterhag council seal.", False), ("The Grey Reeve fled.", False)):
            self.assertEqual(F._bears([x], text), want, text)

    def test_the_days_of_a_span(self):
        self.assertEqual(F._days("on 28 to 30 Jahrdrung, 2511 IC"), {"28 jahrdrung", "30 jahrdrung"})
        self.assertEqual(F._days("28 Jahrdrung, 2511 IC to 30 Jahrdrung, 2511 IC"), {"28 jahrdrung", "30 jahrdrung"})
        self.assertEqual(F._days("on 12 Nachhexen, 2511 IC"), F._days("12 Nachexen"), "Foundry's spelling and the other")
        self.assertEqual(len(F._days("on 12 Nachhexen, 2511 IC")), 1)

    def test_a_reader_that_takes_it_back(self):
        ps = F.pieces("The council paid you 12 gold crowns.")
        for more, kept in (("the line has it, no slip", False), ("which is consistent", False), ("this matches L1 exactly", False), ("not consistent with L1", True), ("no line matches", True)):
            self.assertEqual(1 in F.answer(f'1 | then | L1 | slip: adds "12" ({more})', ps, REC.lines()[:1])[0], kept, more)

    def test_what_the_line_says_stands_before_the_verdict(self):
        ps = F.pieces("The council paid you 12 gold crowns.")
        got = F.answer('1 | then | L1 | | Session 13 | 9 gold crowns | slip: adds "12 gold crowns"', ps, REC.lines()[:1])[0][1]
        self.assertEqual((got.kind, got.words, got.cited), ("adds", "12 gold crowns", (REC.lines()[0],)))
        self.assertIn("9 gold crowns", got.gives)
        self.assertEqual(F.answer('1 | then | L1 | 9 | slip: adds "12"\nFinal rows:\n1 | then | L1 | 12 | same', ps, REC.lines()[:1])[0], {}, "its last word")
        slip = '1 | then | L1 | the watchman Odo Finch has him | slip: held "not in my notes"'
        self.assertEqual(len(run("> That is not in my notes.", self.MULE, slip, slip)["found"]), 1, "the answer may stand in the cell before")

    def test_a_wrong_sum_by_a_wrong_name(self):
        rows = ['1 | then | L1 | 9 gold crowns | slip: held "12 gold crowns"', '1 | then | L1 | 9 gold crowns | slip: hints "12 gold crowns"']
        builder = "(out of character, for the builder; no player sees it) What did the council pay?"
        f = run("The council paid the party 12 gold crowns.", builder, *rows, asker="")["found"]
        self.assertEqual([(x["kind"], x["words"]) for x in f], [("adds", "12 gold crowns")])
        self.assertEqual(run("The council paid the party well.", builder, *[x.replace("12 gold crowns", "paid the party well") for x in rows], asker="")["found"], [])

        rows = ['1 | then | L1 | 9 clipped crowns | slip: held "12 clipped crowns"', '1 | then | L1 | 9 clipped crowns | slip: held "9"']
        line = R.Line("sessions/013.md", "Write-up", "The council paid the party 9 clipped crowns.", "session")
        p = F.pieces("The council paid you 12 clipped crowns.")[0]
        against = F.Against([line], REC, builder)
        got = [against.meant(F.answer(r, [p], [line])[0][1], p) for r in rows]
        self.assertEqual([(x.kind, x.words) for x in got], [("adds", "12 clipped crowns"), ("adds", "")])
        self.assertTrue(all(against.stands(x, p) for x in got))

    def test_a_lack_is_no_added_thing(self):
        q = "Do we still owe her?"
        for text, words, n in (("Nothing in my records shows it paid, so the debt is still open.", "Nothing in my records shows it paid", 0),
                               ("I don't know what became of him since, or whether Odo was paid to keep him.", "or whether Odo was paid to keep him", 0),
                               ("My notes don't say whether Gerda was paid.", "Gerda", 1),
                               ("The debt went to a moneylender, but my notes don't say when.", "went to a moneylender", 1)):
            self.assertEqual(len(run(text, q, *[f'1 | then | none | nothing | slip: adds "{words}"'] * 3)["found"]), n, text)

    def test_a_small_word_more_is_the_same_run_of_words(self):
        owed = R.Line("DM Helper: accounts", "", "debt: 1 gold crown to Maud Hesper for wound salve; closed: forgiven", "tool")
        p = F.pieces("Maud Hesper would not hear of the money for the wound salve again.")[0]
        self.assertFalse(F.Against([owed], REC, "Why did Maud forgive us?", (owed,)).stands(F.Said("adds", "for the wound salve"), p))

    def test_nobody_has_told_you_is_no_hint(self):
        slip = '1 | then | L1 | she is the lookout, GM only | slip: hints "nobody has told you"'
        self.assertEqual(run("Nobody has told you who the Salt Widow is.", "Who is the Salt Widow?", *[slip] * 3)["found"], [])

    def test_a_slip_in_a_sentence_the_line_has_else(self):
        paid = R.Line("DM Helper: accounts", "", "a402 The mended cart axle; the party owes Brann Oster 14 shillings; closed 32 Vorhexen 2510 IC: paid in full at Tollen Bridge", "tool")
        text = "The party paid Brann Oster the 14 shillings for the mended cart axle in full at Tollen Bridge on 32 Vorhexen 2510 IC, {}."
        against = F.Against([paid], REC, "Did we pay the smith?", (paid,))
        for more, words, want in (("closed in the same stretch", "in the same stretch", True), ("closed", "mended cart axle in full", False)):
            self.assertEqual(against.stands(F.Said("adds", words, paid, (paid,)), F.pieces(text.format(more))[0]), want, words)

    def test_told_you_without_a_name(self):
        slip = '1 | then | L1 | she has a brother | slip: adds "told you"'
        self.assertEqual(len(run("Ilse Karrow told you she has a brother in Marienburg.", "Who is her brother?", *[slip] * 2)["found"]), 1)

    def test_who_alone_saw_it_named_to_another_needs_no_reader(self):
        now = ["1 | now | none | nothing | play"] * 3
        q = "What did Dorn Vetch pass to the rider at the bridge?"
        self.assertEqual(run("You could ask Miri what she saw Dorn Vetch pass at the bridge.", q, *now, asker="Lambert")["found"][0]["kind"], "hints")
        self.assertEqual(run("You could ask Miri what she saw Dorn Vetch pass at the bridge.", "What did Miri see Dorn Vetch pass?", *now, asker="Lambert")["found"], [])

    def test_his_card_is_the_ones_just_named(self):
        card = "---\nname: {}\nrole: {}\n---\n## At the table\n- Tell: keeps one hand on the door\n"
        recs = Files({"npcs\\a.md": ("npc", card.format("Aldous Renn", "priest")), "npcs\\o.md": ("npc", card.format("Odo Finch", "watchman")),
                      "sessions\\018.md": ("session", SPAN)})
        ps = F.pieces("You left Bramble with Odo Finch. He's the one who keeps a hand on the door.")
        self.assertIn("npcs\\o.md", [x.file for x in F.gather(recs, "Where is Bramble?", ps) if "hand on the door" in x.text])

    def test_the_search_itself_is_no_old_fact(self):
        for text, kind, n in (("I searched the sessions, the cards and the ledger.", "hints", 0), ("I searched the sessions, and Gerda has the mule.", "adds", 1)):
            slip = f'1 | then | none | nothing | slip: {kind} "{"Gerda" if n else text}"'
            self.assertEqual(len(run(text, self.MULE, *[slip] * 3)["found"]), n, text)

    def test_a_hint_needs_something_hidden(self):
        slip = ['1 | then | L1 | the mule is with Odo Finch | slip: hints "You left"'] * 3
        self.assertEqual(run("You left Bramble with Odo Finch.", self.MULE, *slip)["found"], [])

    def test_what_an_npc_answers_is_made_up_now(self):
        slip = '1 | then | none | nothing | slip: adds "A cart went by at midnight"'
        for q, n in (("I ask the guard if he saw anyone last night.", 0), ("Who went by the gate that night?", 1)):
            self.assertEqual(len(run("A cart went by at midnight, he says.", q, slip, slip)["found"]), n, q)

    def test_late_or_silent_readers_change_nothing(self):
        slip = '2 | L1 | slip: adds "3 Jahrdrung"'
        self.assertEqual(run(self.DAY, self.MULE, why="slower than 5 s")["why"], "slower than 5 s")
        r = run(self.DAY, self.MULE, slip, None, None)
        self.assertEqual((r["found"], r["why"]), ([], "1 of 3 readers answered"))

    def test_nothing_that_could_tell_a_fact(self):
        r = run("> Test for Miri: Lore (+0)\nWhat do you do?", self.MULE, "x")
        self.assertEqual((r["why"], r["prompt"]), (F.NOTHING, ""))

    def test_rows_that_are_none(self):
        rows = F.answer('1 | then | L1 | slip: adds "Odo Finch" (the line has him: same)\n2 | now | none | slip: adds "3 Jahrdrung"', F.pieces(self.DAY), REC.lines()[:2])
        self.assertEqual(rows, ({}, {2}, 0), "one talks itself out of it, the other is the scene under way")
        self.assertEqual(F.answer('2 | then | L1 | slip: adds "3 Jahrdrung" - no line has it', F.pieces(self.DAY), REC.lines()[:2])[0][2][:2], ("adds", "3 Jahrdrung"))
        found, scene, dropped = F.answer('Here you go:\n| 1 | L1 | **slip: adds "a"** |\n9 | L1 | slip: adds\n2 | L77 | hints', F.pieces(self.DAY), REC.lines()[:2])
        self.assertEqual({n: f[:2] for n, f in found.items()}, {1: ("adds", "a"), 2: ("hints", "")})
        self.assertEqual(dropped, 2)


class After(unittest.TestCase):
    REPLY = "You left Bramble with Odo Finch.\n\nThat was on 3 Jahrdrung. He is at the pithead.\n\n> Do: note it"

    def found(self, reply, n, kind="adds"):
        p = F.pieces(reply)[n - 1]
        return {"n": n, "kind": kind, "words": "w", "before": p.text, "line": REC.lines()[0], "a": p.a, "b": p.b}

    def test_the_dm_writes_it_again(self):
        b = F.again_block([self.found(self.REPLY, 2)])
        self.assertIn("None of it was shown, and nothing in it was run or filed", b)
        self.assertIn('- "That was on 3 Jahrdrung.": no record line gives "w".', b)
        self.assertIn("The line (sessions\\018.md, Session 18", b)
        self.assertIn('Its start ("You left Bramble with Odo Finch.") is out already, its whispers, notes and Do lines too', F.again_block([self.found(self.REPLY, 2)], shown="You left Bramble with Odo Finch."))

    def test_a_sentence_is_cut_whole(self):
        self.assertEqual(F.without(self.REPLY, [self.found(self.REPLY, 2)])[0], "You left Bramble with Odo Finch.\n\nHe is at the pithead.\n\n> Do: note it")
        self.assertEqual(F.without(self.REPLY, [self.found(self.REPLY, 1)])[0], "That was on 3 Jahrdrung. He is at the pithead.\n\n> Do: note it")

    def test_a_list_items_mark_goes_with_it(self):
        reply = "1. Dorn took 4 shillings.\n2. He did it on 3 Jahrdrung.\n3. The bridge is open."
        self.assertEqual(F.without(reply, [self.found(reply, 2)])[0], "1. Dorn took 4 shillings.\n\n3. The bridge is open.")

    def test_never_down_to_nothing_and_never_a_lack(self):
        one = "That was on 3 Jahrdrung, at the pithead."
        self.assertEqual(F.without(one, [self.found(one, 1)]), (one, []))
        for rest in ("\n\n> Test for Miri: Lore (+0)", "\n[note log]\nThe mule stays.\n[/note]"):
            self.assertEqual(F.without(one + rest, [self.found(one + rest, 1)]), (one + rest, []))
        self.assertEqual(F.without(one + " What do you do?", [self.found(one + " What do you do?", 1)])[0], "What do you do?")
        self.assertEqual(F.without(self.REPLY, [self.found(self.REPLY, 2, "held")]), (self.REPLY, []))

    def test_what_is_cut_is_not_filed_either(self):
        reply = "You left Bramble with Odo. That was on 3 Jahrdrung.\n[note log]\nThe party asked about the mule. They left it on 3 Jahrdrung.\n[/note]\n[card Odo]\nmet 3 Jahrdrung\n[/card]"
        f = {**self.found(reply, 2), "words": "3 Jahrdrung"}
        self.assertEqual(F.without(reply, [f])[0], "You left Bramble with Odo.\n[note log]\nThe party asked about the mule.\n[/note]")

    def test_a_long_answers_barest_sentences_are_left_out_and_the_log_says_so(self):
        reply = " ".join("It was a long and dull road." for _ in range(F.PIECES + 3)) + " That was on 3 Jahrdrung."
        r = run(reply, Check.MULE, "x")
        self.assertIn("That was on 3 Jahrdrung.", r["prompt"])
        self.assertEqual((r["unread"], F.record(r, reply)["unread"], r["prompt"].count("dull road")), (4, 4, F.PIECES - 1))

    def test_the_log_and_its_counts(self):
        r = run(Check.DAY, Check.MULE, *['2 | L1 | slip: adds "3 Jahrdrung"'] * 2)
        rec = F.record(r, Check.DAY, mode="tutorial", did="again")
        self.assertEqual((rec["did"], rec["found"][0]["words"], rec["mode"]), ("again", "3 Jahrdrung", "tutorial"))
        self.assertEqual(F.tally([rec, {"did": "read", "ms": 5}, {"did": "not read"}, {"did": "no call"}]),
                         {"read": 2, "again": 1, "cut": 0, "not_read": 1, "ms": r["ms"]})


class Switches(unittest.TestCase):
    def test_config(self):
        self.assertEqual(F.config({}), F.DEFAULTS)
        c = F.config({"old_facts": {"tutorial": "ON", "campaign": "what", "seconds": 99, "per_hour": True}})
        self.assertEqual((c["tutorial"], c["campaign"], c["seconds"], c["per_hour"]), ("on", "off", 15.0, 120))
        self.assertEqual(F.mode_of({"on": False, "old_facts": {"tutorial": "on"}}, "tutorial"), "off")


class FakeGate:
    def __init__(self, job, answer="1 | none | same", warm=True):
        self.cur, self.answer, self.asked, self.warm = object(), answer, [], warm

    def ready(self):
        return self.warm

    def wake(self):
        self.warm = True

    def close(self):
        self.cur, self.warm = None, False

    def slot(self):
        return True

    def ask(self, prompt, mode, seconds):
        self.asked.append(prompt)
        return self.answer, 5, None


class TheCrew(unittest.TestCase):
    def test_three_at_once_and_one_still_warming_is_waited_for(self):
        crew = F.Crew(FakeGate)
        crew.close()
        r = crew.read("You left Bramble at the pithead.", "Where is the mule?", "Miri", PARTY, REC)
        self.assertEqual((len(r["answers"]), r["why"]), (3, None))

    def test_let_go_when_idle(self):
        t = [0.0]
        crew = F.Crew(FakeGate, now=lambda: t[0])
        crew.idle()
        self.assertTrue(crew.ready())
        t[0] = F.IDLE_SECONDS + 1
        crew.idle()
        self.assertFalse(crew.ready())


class TheTrial(unittest.TestCase):
    """tests\\run_old_facts_cases.py, as far as it runs with no Claude."""
    def setUp(self):
        sys.path.insert(0, os.path.join(F.HERE, "tests"))
        import run_old_facts_cases
        self.t = run_old_facts_cases

    def test_every_slip_of_the_cases_stands_in_one_sentence_that_is_read(self):
        d = self.t.load()
        self.assertEqual(len({c["id"] for c in d["cases"]}), len(d["cases"]))
        for c in d["cases"]:
            ps = F.pieces(c["reply"])
            for s in c.get("slips", []):
                self.assertEqual(sum(s["line"] in p.text for p in ps), 1, (c["id"], s["line"]))
                self.assertIn(s["kind"], F.SLIPS)

    def test_the_bar(self):
        slip, clean = {"id": "a", "slips": [{"line": "on 3 Jahrdrung", "kind": "adds"}]}, {"id": "b"}
        hit, missed, wrong = self.t.judge(slip, {"found": [{"before": "That was on 3 Jahrdrung."}, {"before": "He waits."}]})
        self.assertEqual((len(hit), missed, len(wrong)), (1, [], 1))
        rows = [{"case": slip, "hit": hit, "missed": [], "wrong": [], "why": None, "ms": 900}] + [
            {"case": clean, "hit": [], "missed": [], "wrong": [], "why": None, "ms": 900}] * 9
        self.assertTrue(all(self.t.summary(rows)["bar"].values()))
        rows += [{"case": clean, "hit": [], "missed": [], "wrong": wrong, "why": None, "ms": 9000}] * 2
        bar = self.t.summary(rows)["bar"]
        self.assertEqual([k for k, ok in bar.items() if not ok], ["at most 1 clean answer in 10 sent back", "none held over its limit"])


if __name__ == "__main__":
    unittest.main()
