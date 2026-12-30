"""Unit tests for the gatekeeper (2026-11-21, brief project-files/briefs/haiku-gatekeeper.md, issue #35).
The Haiku process is a fake; nothing is started, nothing on this PC is changed.
  python -m unittest test_gate -v      (from the panel folder)"""
import json, os, queue, re, sys, tempfile, threading, time, types, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.modules.setdefault("voice", types.ModuleType("voice"))
import gate as G  # noqa: E402
import table_hand as TH  # noqa: E402
import rules_clerk as R  # noqa: E402
import watch as W  # noqa: E402
import bridge  # noqa: E402

REQS = G.load_requests(os.path.join(os.path.dirname(HERE), "hand", "requests.json"))
OWNER = {"id": "u1", "name": "Dana", "pc": "Brakka", "owner": True}
PLAYER = {"id": "u2", "name": "Kim", "pc": "Ysolde", "owner": False}
NOBODY = {"id": "u3", "name": "Lee", "pc": None, "owner": False}


class FakeProc:
    """A stream-json Claude Code: each user message gets an assistant event and a result event from answer(text)."""

    def __init__(self, answer, delay=0.0, die_after=None):
        self.answer, self.delay, self.die_after = answer, delay, die_after
        self.base = 1000          # the conversation's size before this line
        self.out = queue.Queue()
        self.asked = []
        self.dead = False
        self.api = 0
        self.stdin = self
        self.stdout = self._lines()

    def _lines(self):
        while True:
            line = self.out.get()
            if line is None:
                return
            yield line

    def write(self, s):
        msg = json.loads(s)
        text = msg["message"]["content"]
        self.asked.append(text)
        if self.die_after is not None and len(self.asked) > self.die_after:
            self.kill()
            return

        def go():
            time.sleep(self.delay)
            if self.dead:
                return
            a = self.answer(text)
            n = self.base + 400 * len(self.asked)
            u = {"input_tokens": 3, "cache_read_input_tokens": n, "cache_creation_input_tokens": 100, "output_tokens": 4}
            self.out.put(json.dumps({"type": "assistant", "message": {"id": f"m{len(self.asked)}", "model": G.MODEL, "usage": u,
                                                                      "content": [{"type": "text", "text": a}]}}) + "\n")
            self.api += 700                   # Claude Code's duration_api_ms is the whole conversation's so far
            self.out.put(json.dumps({"type": "result", "result": a, "usage": u, "is_error": False,
                                     "duration_ms": 900, "duration_api_ms": self.api}) + "\n")
        threading.Thread(target=go, daemon=True).start()

    def flush(self):
        pass

    def poll(self):
        return 1 if self.dead else None

    def kill(self):
        self.dead = True
        self.out.put(None)


def now_start(fn):
    fn()


class TestSettings(unittest.TestCase):
    def test_defaults_sandbox_on_campaign_watch(self):
        self.assertEqual(G.mode_of({}, "tutorial"), "on")
        self.assertEqual(G.mode_of({}, "campaign"), "watch")

    def test_values_and_bad_values(self):
        c = {"on": True, "gate": {"tutorial": "WATCH", "campaign": "maybe", "owners": ["abc", ""]}}
        self.assertEqual(G.mode_of(c, "tutorial"), "watch")
        self.assertEqual(G.mode_of(c, "campaign"), "watch")      # a bad value keeps the default
        self.assertEqual(G.config(c)["owners"], ["abc"])

    def test_table_hand_off_means_gate_off(self):
        self.assertEqual(G.mode_of({"on": False, "gate": {"tutorial": "on"}}, "tutorial"), "off")

    def test_hand_config_has_the_gate(self):
        import table_hand as TH
        self.assertEqual(TH.DEFAULTS["gate"], {"tutorial": "on", "campaign": "watch", "owners": []})
        with open(os.path.join(HERE, "hand-config.json"), encoding="utf-8") as f:
            # the campaign's switch went on on Dustin's word (2026-11-23, "On now", after the ten-line sitting)
            self.assertEqual(json.load(f)["gate"], {"tutorial": "on", "campaign": "on", "owners": []})


class TestLine(unittest.TestCase):
    def test_bare_takes_the_panel_prefix_off(self):
        self.assertEqual(G.bare("[As Brakka, played by Dana] how do i attack him"), ("how do i attack him", "Brakka", "Dana"))
        self.assertEqual(G.bare("[As Brakka] next song"), ("next song", "Brakka", None))
        self.assertEqual(G.bare("plain"), ("plain", None, None))

    def test_door(self):
        self.assertEqual(G.door_of("player", "how do i target"), "ic")
        self.assertEqual(G.door_of("chat", "how do i target"), "ooc")
        self.assertEqual(G.door_of("player", "(Damn..)"), "ooc")        # wholly in brackets: never story
        self.assertEqual(G.door_of("player", "(oops) I swing"), "ic")


class TestStraightThrough(unittest.TestCase):
    def test_names_the_dm(self):
        self.assertEqual(G.straight("DM, how do I target"), "names the DM")
        self.assertEqual(G.straight("hey gm whats up"), "names the DM")

    def test_speech_and_actions_on_their_face(self):
        for line in ['"Who goes there?"', "“Stand aside.”", "*draws her sword*", "/me looks around",
                     "I look at the notice board", "i punch the guard", "I draw my axe and charge",
                     "I try to climb the wall", "I get my bow out", "I see if anyone is watching",
                     "I want to search the cart", 'I ask him, "what is your price?"']:
            self.assertEqual(G.straight(line), "speech or an action", line)

    def test_questions_and_doubts_are_asked(self):
        for line in ["how do i attack him", "next music", "I can't see my wounds", "i tried to target him",
                     "I don't know how to roll", "I attack him?", "is that the only action im allowed?",
                     "i'm going to wait", "Are the guards in sight of us?", "why am i prone"]:
            self.assertIsNone(G.straight(line), line)

    def test_answer_to_the_dms_question_by_name(self):
        self.assertEqual(G.straight("the left one", asked_first=True), "answers the DM's question")
        self.assertIsNone(G.straight("how do i attack him", asked_first=True))     # a question back is asked
        self.assertIsNone(G.straight("left, is that safe?", asked_first=True))
        reply = "The gate creaks open.\n\nBrakka, which way do you go?"
        self.assertTrue(G.asked_by_name(reply, ["Brakka", "Dana"]))
        self.assertFalse(G.asked_by_name(reply, ["Ysolde", "Kim"]))
        self.assertFalse(G.asked_by_name("Brakka nods. The gate opens.", ["Brakka"]))     # no question
        self.assertTrue(G.asked_by_name('{Otto/m} "Well, Brakka, what will it be?"', ["Brakka"]))

    def test_a_request_to_stop_never_waits(self):
        """The campaign rehearsal of 2026-12-26: a player's wish to stop was held as table talk."""
        for line in ["pause", "Pause please", "stop.", "can we stop here for tonight?", "lets take a break", "i need five minutes",
                     "I have to go", "gotta run guys", "that's it for me tonight", "let's call it a night", "lets end the session here",
                     "can we wrap up soon", "time to stop for the night", "need a quick break",
                     "im done for tonight", "im calling it a night", "lets call it", "break time", "quick break guys", "let's take 5",
                     "time to stop", "I'd like to stop now", "lets stop here for tonight, great music"]:
            self.assertEqual(G.straight(line), "asks to stop", line)
        for line in ["stop the music please", "pause the song", "brb, getting a drink", "lol", "that broke my heart",
                     "how do i stop bleeding", "next", "how do i log off", "how do i take a break in the panel", "stop the music for tonight",
                     "I want to break the door", "that took 5 minutes", "i call it the Beast"]:
            self.assertNotEqual(G.straight(line), "asks to stop", line)

    def test_the_table_stops_and_a_character_does_not(self):
        for line, door in (
                ("can we stop here for tonight?", "ooc"), ("Can we stop here for tonight?", "ic"), ("let's call it a night", "ic"),
                ("that is a good place to stop. Let us end the session here for tonight.", "ooc"), ("I need to stop for tonight", "ooc"),
                ("I want to stop here for tonight", "ooc"), ("I need a break", "ooc"), ("I need a break, DM", "ic"), ("can we pause", "ooc"),
                ("pause please", "ooc"), ("DM, can we take a short break?", "ic"), ("good place to stop, guys", "ooc"),
                ("sorry, gotta go", "ooc"), ("not feeling great, can we stop for tonight?", "ooc"), ("break?", "ooc"),
                ("let's stop here", "ooc"), ("I'm done for tonight", "ooc")):
            self.assertTrue(G.stops_play(line, door), line)
        for line, door in (
                ("Stop!", "ic"), ("Stop!", "ooc"), ('"Stop right there!"', "ooc"), ("I stop the cart here", "ooc"),
                ("stop the music please", "ooc"), ("stop the music for tonight", "ooc"), ("how do i log off", "ooc"), ("lol", "ooc"),
                ("DM, can I finish the troll here?", "ic"), ("DM, can I stop him here?", "ic"), ("can I finish him here?", "ooc"),
                ("DM, do I need a second to draw my sword?", "ic"), ("DM, can we finish this fight tonight?", "ic"),
                ("DM, can I stop the troll there with my spear?", "ic"), ("DM, let's not stop here", "ic"),
                ("don't stop here, one more round!", "ooc"), ("Can I stop him there before he hits Kim?", "ooc"),
                ('"We stop here for tonight," says Brakka.', "ic"), ("we stop here", "ic"), ("I need to break the door", "ooc")):
            self.assertFalse(G.stops_play(line, door), line)

    def test_what_a_character_does_for_a_while_stops_nobody(self):
        """#145 asks for a stop typed out of character. Typed as the character these are the story: a pause in a fight, a camp
        for the night, a game of dice. (Each one dropped the foes' lines still to play and told the DM the table asked to stop.)"""
        for line in ("I pause for a second to catch my breath", "I stop for a moment and listen at the door",
                     "We make camp and stop for the night", "we break for the night in the clearing", "I stop here for now and wait for the others",
                     "I'll leave it for now and end my turn", "I stop for a bit to look at the tracks", "I stop playing for a moment and look up",
                     "I hold my attack and pause for a moment", "I'm done for the night, I go up to my room", "I finish the game of dice",
                     "we stop the game and leave the tavern", "I end the game and take my winnings"):
            self.assertFalse(G.stops_play(line, "ic"), line)
        for line, door in (("can we pause for a moment?", "ooc"), ("let's stop for the night", "ooc"), ("stop here for now?", "ooc"),
                           ("DM, can we stop for a bit?", "ic"), ("DM, let's end the game here", "ic"), ("let's end the game here", "ooc"),
                           ("we stop here for tonight", "ic"), ("let's end the session here", "ic"), ("I'm done for tonight", "ic"),
                           ("that's it for today", "ic"), ("can we finish tonight's game here", "ic")):
            self.assertTrue(G.stops_play(line, door), line)

    def test_whose_turn_is_never_asked(self):
        for line in ["whose turn is it", "who's turn is it now", "wait is it my turn?", "am i up?", "who goes next", "who's up",
                     "ok whos next", "my turn?", "is it still Ysolde's turn?"]:
            self.assertEqual(G.straight(line), "asks whose turn it is", line)
        for line in ["what can i do on my turn", "how do i end my turn", "how many attacks do i get in a turn?", "nice turn"]:
            self.assertIsNone(G.straight(line), line)

    def test_a_fate_point_is_never_asked(self):
        for line in ("die another day", "ok Die Another Day for me", "how did that miss!", "how did that miss? that one please",
                     "i'll spend a fate point", "burn my fate", "can i use a fate point here", "what do i press for die another day",
                     "do i have any fate left?", "fate to live", "another day please", "fate point!", "which button is fate?",
                     "what do you mean i'm dead? i spend a fate point", "what do you mean dead, die another day!"):
            self.assertEqual(G.straight(line), "a Fate point", line)
        for line in ("what does die another day do", "how does fate work?", "what's fate for", "what does a fate point do", "that was fate lol", "fate is cruel",
                     "how did it miss me", "he got a cruel fate", "i don't want to tempt fate", "we can do that another day, no?"):
            self.assertIsNone(G.straight(line), line)

    def test_the_dm_asked_the_table(self):
        two = "The lamp gutters.\n\nBrakka, what do you pay with?\n\nYsolde, do you go in too?"
        self.assertTrue(G.asked_table(two, ["Ysolde", "Kim"], ["Brakka", "Dana"]))
        self.assertTrue(G.asked_table(two, ["Brakka", "Dana"], ["Ysolde", "Kim"]))          # not only the last one
        self.assertFalse(G.asked_table(two, ["Osric", "Lee"], ["Brakka", "Dana", "Ysolde", "Kim"]))
        self.assertTrue(G.asked_table("What did you like best tonight?", ["Kim"], ["Dana"]))  # everyone
        self.assertTrue(G.asked_table("> (OOC) What tone do you want?", ["Kim"], ["Dana"]))   # a line of table business too
        self.assertFalse(G.asked_table("The lamp gutters.", ["Kim"], ["Dana"]))
        for text in ("Brakka stands at the door, listening. What do you all do?", "Brakka is through the gap. What do you do?"):
            self.assertTrue(G.asked_table(text, ["Kim"], ["Dana", "Brakka"]), text)         # told of, not asked
        for text in ("Brakka, the door is open. What do you do?", "The door is open. What does Brakka do?",
                     "> (OOC) Dana: the door is open. Do you go in?"):
            self.assertFalse(G.asked_table(text, ["Kim"], ["Dana", "Brakka"]), text)

    def test_the_dm_asks_without_a_question_mark(self):
        # the second campaign rehearsal: three closing answers held, for the DM had asked them with no question mark
        for text in ("That is a good place to stop. Before you go, everyone: name the moment you liked best, and tell me one thing you want next time.",
                     "1. Name the best moment of the night.\n2. Tell me what Ysolde wants next.", "Let me know what you would like more of."):
            self.assertTrue(G.asked_table(text, ["Kim"], ["Dana", "Brakka"]), text)
        for text in ("Dana, tell me one thing Brakka fears.", "The guards choose a table by the fire.", "He goes by the name of Otto.",
                     "They let the boat drift.", "Marta tells them the way."):
            self.assertFalse(G.asked_table(text, ["Kim"], ["Dana", "Brakka"]), text)
        self.assertTrue(G.asked_by_name("The rain stops.\n\nKim, tell me one thing Ysolde fears.", ["Kim", "Ysolde"]))
        self.assertFalse(G.asked_by_name("The rain stops.\n\nKim, tell me one thing Ysolde fears.", ["Dana", "Brakka"]))

    def test_a_question_without_its_mark(self):
        for line in ("anyone know what we roll here", "so what do we roll", "is it raining still"):
            self.assertTrue(G.asks(line), line)
        for line in ("anyone but the miller", "what a night", "somebody stole my dice lol"):
            self.assertFalse(G.asks(line), line)

    def test_one_players_word_to_another(self):
        for line in ("Dana, you want a coffee?", "Dana you want a coffee?", "hey Dana did you see that?", "did you see that, Dana?", "Dana?"):
            self.assertTrue(G.spoken_to(line, ["Dana", "Brakka"]), line)
        for line in ("Brakka is bleeding out, can we help him?", "Brakka's down, what do we do now?", "Brakka and I go through the door together",
                     "what does Brakka see?", "can we help Brakka"):
            self.assertFalse(G.spoken_to(line, ["Dana", "Brakka"]), line)
        self.assertFalse(G.asked_table("", ["Kim"], []))


class TestPrompt(unittest.TestCase):
    H = [{"role": "player", "text": "[As Brakka] I knock", "t": 1},
         {"role": "player", "text": "secret plan to rob the bank", "t": 2, "private": True, "who": "Kim"},
         {"role": "roll", "text": "[Fight, from the DM Helper. GM only] numbers", "t": 3},
         {"role": "note", "text": "a note", "t": 4},
         {"role": "dm", "text": "A voice answers. {Otto/m} \"Who's there?\"", "t": 5},
         {"role": "dm", "text": "hidden plot", "t": 6, "secret": True},
         {"role": "roll", "text": "Brakka rolled Perception 34 vs 41: success", "t": 7}]

    def test_public_only(self):
        lines = G.table_lines(self.H)
        last = G.last_public_reply(self.H)
        p = G.prompt("Dana", "Brakka", "ic", "how do i attack", last, lines, G.state_line(True, "Brakka", True))
        for secret in ("rob the bank", "hidden plot", "numbers", "a note"):
            self.assertNotIn(secret, p)
        self.assertIn("Otto: \"Who's there?\"", p)
        self.assertIn("Roll: Brakka rolled Perception", p)
        self.assertIn("Dana, who plays Brakka", p)
        self.assertIn("in character", p)
        self.assertIn("A fight is on; it is Brakka's turn", p)
        self.assertIn("<<<\nhow do i attack\n>>>", p)

    def test_whose_roll_is_awaited(self):
        reply = ("The lock is stiff.\n\n> Test for Brakka and Ysolde: Perception, Hard (-20)\n"
                 "> Roll for Brakka: 1d10, the road's luck\nWhat do you do?")
        self.assertEqual(G.roll_names(reply), ["Brakka", "Ysolde"])
        self.assertEqual(G.roll_names("> Test for everyone: Cool, Challenging"), ["everyone"])
        self.assertEqual(G.roll_names("> Test: Perception, Hard"), [])
        self.assertEqual(G.roll_names("> Test for Gundrik: Charm, against Miri's Cool\n> Test for Miri: Pick Lock, extended 5, the lock"),
                         ["Gundrik", "Miri"], "Build 2's endings (#90): only the line's own roller is asked")
        self.assertEqual(G.state_line(roll_pending=True, roll_for=["Brakka", "Ysolde"]),
                         "The game master asked for a roll from Brakka and Ysolde that hasn't come back yet.")
        self.assertEqual(G.state_line(roll_pending=True), "The game master asked for a roll that hasn't come back yet.")
        self.assertEqual(G.state_line(), "")

    def test_three_lines_and_a_short_reply(self):
        h = [{"role": "player", "text": f"line {i}", "t": i} for i in range(6)] + [{"role": "dm", "text": "x" * 900, "t": 9}]
        p = G.prompt("Kim", None, "ooc", "hi", G.last_public_reply(h), G.table_lines(h))
        self.assertIn("line 3", p)
        self.assertNotIn("line 2", p)
        self.assertNotIn("x" * 301, p)
        self.assertIn("plays no character", p)
        self.assertIn("out of character", p)

    def test_system_text_has_sheet_and_list(self):
        s = G.system_text(gate_text="RULES", howto="HOWTO SHEET", requests=REQS, cues=["dread", "tavern"])
        self.assertIn("RULES", s)
        self.assertIn("HOWTO SHEET", s)
        self.assertIn("- DO: music next", s)
        self.assertIn("- DO: music want <kind>", s)
        self.assertIn("dread, tavern", s)

    def test_real_files_load(self):
        self.assertTrue(G.read_howto([os.path.join(os.path.dirname(os.path.dirname(HERE)), "rules-clerk", "how-to.md")]))
        with open(G.GATE_TEXT, encoding="utf-8") as f:
            text = f.read()
        for word in ("DM", "HELP:", "CLERK", "DO:", "TALK"):
            self.assertIn(word, text)
        self.assertGreaterEqual(len(REQS["requests"]), 9)
        self.assertTrue(REQS["not_yours"])


class TestVerdict(unittest.TestCase):
    def test_menu(self):
        self.assertEqual(G.parse_verdict("DM"), ("DM", ""))
        self.assertEqual(G.parse_verdict("**HELP: Click the token, press T.**"), ("HELP", "Click the token, press T."))
        self.assertEqual(G.parse_verdict("CLERK"), ("CLERK", ""))
        self.assertEqual(G.parse_verdict("DO: music next"), ("DO", "music next"))
        self.assertEqual(G.parse_verdict("TALK."), ("TALK", ""))
        self.assertEqual(G.parse_verdict("\n`DM`\nbecause"), ("DM", ""))

    def test_off_menu(self):
        for a in (None, "", "Sure! The answer is DM", "HELP:", "DO", "I think TALK"):
            self.assertIsNone(G.parse_verdict(a), a)

    def test_talk_refused_in_character(self):
        self.assertEqual(G.settle(("TALK", ""), "ic", OWNER, REQS)["verdict"], "DM")
        self.assertEqual(G.settle(("TALK", ""), "ooc", OWNER, REQS)["verdict"], "TALK")

    def test_talk_refused_for_a_question(self):
        """The campaign rehearsal of 2026-12-26: five questions about what to do were held as table talk."""
        def got(line, others=("Dana", "Brakka"), **k):
            return G.settle(("TALK", ""), "ooc", PLAYER, REQS, line=line, others=others, **k)["verdict"]
        for line in ["what are we supposed to do now?", "so which of those did my roll get me", "wait, am I in this one or not?",
                     "not sure what I should do here", "do I need to roll something", "any idea what happens now"]:
            self.assertEqual(got(line), "DM", line)
        for line in ["Dana, you want a coffee?", "hey Dana are you still there?", "did you get my message, Dana?",
                     "lol", "haha what a roll", "good game everyone", "that is how you do it"]:
            self.assertEqual(got(line), "TALK", line)
        self.assertEqual(got("is Dana still in the fight?"), "DM")         # about them, not to them

    def test_talk_refused_for_an_answer(self):
        def got(line, asked=True):
            return G.settle(("TALK", ""), "ooc", PLAYER, REQS, line=line, asked=asked, others=("Dana", "Brakka"))["verdict"]
        self.assertEqual(got("the part with the ferry was great"), "DM")
        self.assertEqual(got("the part with the ferry was great", asked=False), "TALK")
        for line in ["lol", "haha nice one", "Dana, that was a great line"]:
            self.assertEqual(got(line), "TALK", line)
        d = G.settle(("TALK", ""), "ooc", PLAYER, REQS, line="the part with the ferry was great", asked=True)
        self.assertEqual(d["why"], "TALK on an answer to the DM")

    def test_help_too_long_goes_to_the_clerk(self):
        self.assertEqual(G.settle(("HELP", "word " * 61), "ic", OWNER, REQS)["verdict"], "CLERK")
        d = G.settle(("HELP", "Click the token and press T."), "ic", OWNER, REQS)
        self.assertEqual((d["verdict"], d["answer"]), ("HELP", "Click the token and press T."))

    def test_do_on_and_off_the_list(self):
        d = G.settle(("DO", "music next"), "ic", OWNER, REQS)
        self.assertEqual((d["verdict"], d["request"], d["arg"]), ("DO", "music next", ""))
        d = G.settle(("DO", "music want tavern songs"), "ooc", OWNER, REQS)
        self.assertEqual((d["verdict"], d["request"], d["arg"]), ("DO", "music want", "tavern songs"))
        self.assertEqual(G.settle(("DO", "give me 10 gold"), "ic", OWNER, REQS)["verdict"], "DM")
        self.assertEqual(G.settle(("DO", "music want"), "ic", OWNER, REQS)["verdict"], "DM")     # no kind given
        self.assertEqual(G.settle(("DO", "music next please now"), "ic", OWNER, REQS)["verdict"], "DM")

    def test_do_from_the_wrong_player(self):
        d = G.settle(("DO", "music next"), "ic", PLAYER, REQS)
        self.assertEqual(d["verdict"], "HELP")                  # says why, and where their own slider is
        self.assertEqual(d["answer"], REQS["not_yours"])
        self.assertEqual(G.settle(("DO", "sheet purse"), "ic", NOBODY, REQS)["verdict"], "DM")
        self.assertEqual(G.settle(("DO", "sheet wounds"), "ic", PLAYER, REQS)["verdict"], "DO")

    def test_nobody_to_post_it(self):
        for v in (("HELP", "press T"), ("DO", "music next"), ("CLERK", "")):
            self.assertEqual(G.settle(v, "ooc", OWNER, REQS, can_post=False)["verdict"], "DM")
        self.assertEqual(G.settle(("TALK", ""), "ooc", OWNER, REQS, can_post=False)["verdict"], "TALK")

    def test_digest_lines(self):
        self.assertEqual(G.digest_line({"verdict": "HELP"}, "Dana", "how do i target"),
                         'Table help answered Dana ("how do i target").')
        self.assertEqual(G.digest_line({"verdict": "DO", "request": "music next", "arg": ""}, "Dana", "next"),
                         'Table help did "music next" for Dana.')
        self.assertIn("rules clerk answered Kim", G.digest_line({"verdict": "CLERK"}, "Kim", "is dodge an action"))
        self.assertEqual(G.digest_line({"verdict": "TALK"}, "Kim", "lol"), "")


class TestWarm(unittest.TestCase):
    def test_cmd(self):
        cmd = G.warm_cmd("claude", "SYS", {"--restricted", "--effort"})
        self.assertEqual(cmd[cmd.index("--input-format") + 1], "stream-json")
        self.assertEqual(cmd[cmd.index("--output-format") + 1], "stream-json")
        self.assertIn("--verbose", cmd)
        self.assertEqual(cmd[cmd.index("--tools") + 1], "")
        self.assertIn("--strict-mcp-config", cmd)
        self.assertEqual(cmd[cmd.index("--model") + 1], G.MODEL)
        self.assertEqual(cmd[cmd.index("--system-prompt") + 1], "SYS")
        cmd = G.warm_cmd("claude", "SYS", {"--system-prompt-file"}, system_file="f.md")
        self.assertNotIn("--system-prompt", cmd)
        self.assertEqual(cmd[cmd.index("--system-prompt-file") + 1], "f.md")

    def gate(self, answer, tmp, **kw):
        procs = []

        def spawn(system):
            p = FakeProc(answer, **kw)
            procs.append(p)
            return p
        g = G.Gate(system=lambda: "SYS", spawn=spawn, usage_log=os.path.join(tmp, "usage.jsonl"), start=now_start)
        return g, procs

    def test_not_ready_then_ready(self):
        with tempfile.TemporaryDirectory() as tmp:
            g, procs = self.gate(lambda t: "DM" if "start-up" in t else "HELP: press T", tmp)
            g.start = lambda fn: None          # nothing starts: not ready
            self.assertEqual(g.ask("x")[0], None)
            self.assertEqual(g.ask("x")[2], "not ready")
            g.start = now_start
            g.starting = False
            g.wake()
            self.assertTrue(g.ready())
            ans, ms, err = g.ask("how do i target", "tutorial")
            self.assertEqual((ans, err), ("HELP: press T", None))
            with open(os.path.join(tmp, "usage.jsonl"), encoding="utf-8") as f:
                rec = json.loads(f.readlines()[-1])
            self.assertEqual((rec["kind"], rec["mode"], rec["model"]), ("gate", "tutorial", G.MODEL))
            self.assertEqual(rec["answer"], "HELP: press T")
            # where a verdict's time went: the API's part, the rest Claude Code's (#35 PC step, 2026-11-22)
            self.assertEqual(rec["api_ms"], 700, "this verdict's part, not the conversation's total (warm-up 700 + 700)")
            g.ask("how do i roll", "tutorial")
            with open(os.path.join(tmp, "usage.jsonl"), encoding="utf-8") as f:
                self.assertEqual(json.loads(f.readlines()[-1])["api_ms"], 700)

    def test_another_job_with_its_own_settings(self):
        """The Rule Zero check (rule_zero.py) has a warm Haiku of its own: kind, system file and warm-up."""
        with tempfile.TemporaryDirectory() as tmp:
            said, proc = [], FakeProc(lambda t: "OK")
            g = G.Gate(system=lambda: "rules", spawn=lambda s: proc, log=said.append, start=now_start,
                       usage_log=os.path.join(tmp, "usage.jsonl"), job=G.Job("rulezero", "x.md", "Say OK", "none", False, 40))
            g.wake()
            self.assertEqual(g.ask("a reply", "tutorial")[0], "OK")
            g.close()
            self.assertEqual(proc.asked, ["Say OK", "a reply"])
            self.assertTrue(said[0].startswith("rulezero: a warm process is ready"), said)
            with open(os.path.join(tmp, "usage.jsonl"), encoding="utf-8") as f:
                rec = json.loads(f.readlines()[-1])
            self.assertEqual((rec["kind"], "answer" in rec), ("rulezero", False), "its answers can hold story")

    def test_a_conversation_for_each_question(self):
        """swap_after 1: the next question goes to a fresh process, and one still answering is not ended by the swap."""
        procs, said, held = [], [], []
        def spawn(system):
            procs.append(FakeProc(lambda t: "OK"))
            return procs[-1]
        g = G.Gate(system=lambda: "x", spawn=spawn, log=said.append, start=held.append,
                   job=G.Job("rulezero", "x.md", "Say OK", "none", False, 1))
        g.wake()
        held.pop()()
        g.ask("one", timeout=5)
        g.ask("two", timeout=5)                   # the fresh one is not warm yet: the old one answers
        self.assertEqual(([p.asked for p in procs], len(held)), ([["Say OK", "one", "two"]], 1))
        with g.turn:                              # a question is with the old one while the fresh one takes over
            t = threading.Thread(target=held.pop())
            t.start()
            t.join(0.3)
            self.assertIsNone(procs[0].poll())
        t.join(5)
        self.assertIsNotNone(procs[0].poll())
        g.ask("three", timeout=5)
        self.assertEqual(procs[1].asked, ["Say OK", "three"])
        self.assertEqual(len(said), 1, "a swap after every answer is not told each time")

    def test_each_job_writes_its_own_system_file(self):
        class Done:
            returncode, stdout, stderr = 0, "--system-prompt-file", ""
        cmds = []
        keep = G.subprocess.Popen
        G.subprocess.Popen = lambda cmd, **k: cmds.append(cmd)
        try:
            with tempfile.TemporaryDirectory() as tmp:
                exe = os.path.join(tmp, "claude-test.exe")
                G.spawn_claude("the gate's", tmp, exe, lambda *a, **k: Done())
                G.spawn_claude("the check's", tmp, exe, lambda *a, **k: Done(), system_file="rule-zero-system.md")
                for name, text in (("gate-system.md", "the gate's"), ("rule-zero-system.md", "the check's")):
                    with open(os.path.join(tmp, name), encoding="utf-8") as f:
                        self.assertEqual(f.read(), text)
                self.assertIn(os.path.join(tmp, "rule-zero-system.md"), cmds[1])
        finally:
            G.subprocess.Popen = keep

    def test_swap_after_forty_verdicts(self):
        with tempfile.TemporaryDirectory() as tmp:
            g, procs = self.gate(lambda t: "DM", tmp)
            g.wake()
            first = g.cur
            for i in range(G.SWAP_VERDICTS):
                self.assertEqual(g.ask(f"line {i}")[0], "DM")
            self.assertIsNot(g.cur, first)            # a fresh one took over
            self.assertTrue(procs[0].dead)            # and the old one was ended
            self.assertEqual(len(procs), 2)
            self.assertEqual(g.cur.verdicts, 0)

    def test_swap_on_tokens(self):
        with tempfile.TemporaryDirectory() as tmp:
            g, procs = self.gate(lambda t: "DM", tmp)
            g.wake()
            first = g.cur
            g.ask("line")
            self.assertIs(g.cur, first)
            procs[0].base = G.SWAP_TOKENS              # the conversation grew past the limit
            g.ask("line")
            self.assertIsNot(g.cur, first)

    def test_timeout_goes_to_the_dm_and_a_fresh_one_starts(self):
        with tempfile.TemporaryDirectory() as tmp:
            g, procs = self.gate(lambda t: "DM" if "start-up" in t else "HELP: late", tmp)
            g.wake()
            procs[0].delay = 0.5
            ans, ms, err = g.ask("slow line", timeout=0.1)
            self.assertIsNone(ans)
            self.assertIn("slower than", err)
            self.assertTrue(procs[0].dead)
            self.assertEqual(len(procs), 2)
            self.assertTrue(g.ready())
            with open(os.path.join(tmp, "usage.jsonl"), encoding="utf-8") as f:
                self.assertIn("failed", json.loads(f.readlines()[0]))

    def test_a_killed_process_is_replaced(self):
        with tempfile.TemporaryDirectory() as tmp:
            g, procs = self.gate(lambda t: "DM", tmp)
            g.wake()
            procs[0].kill()
            g.start = lambda fn: None
            self.assertEqual(g.ask("a")[2], "not ready")
            self.assertEqual(g.ask("b")[2], "not ready")
            g.start, g.starting = now_start, False
            g.wake()
            self.assertEqual(g.ask("c")[0], "DM")

    def test_its_own_hourly_cap(self):
        clock = [1000.0]
        g = G.Gate(system=lambda: "SYS", spawn=lambda s: FakeProc(lambda t: "DM"), start=now_start,
                   per_hour=lambda: 2, now=lambda: clock[0])
        self.assertTrue(g.slot())
        self.assertTrue(g.slot())
        self.assertFalse(g.slot())
        self.assertTrue(g.capped)
        clock[0] += 3601                                   # an hour on, the count has fallen
        self.assertTrue(g.slot())
        self.assertEqual(G.config({"gate": {"per_hour": "40"}})["per_hour"], 40)
        self.assertEqual(G.config({})["per_hour"], G.CAP_PER_HOUR)

    def test_the_wait_for_another_line_counts_against_the_limit(self):
        with tempfile.TemporaryDirectory() as tmp:
            g, procs = self.gate(lambda t: "DM", tmp)
            g.wake()
            g.turn.acquire()                               # another line is being sorted
            try:
                t0 = time.time()
                ans, ms, err = g.ask("x", timeout=0.1)
            finally:
                g.turn.release()
            self.assertIsNone(ans)
            self.assertIn("another line", err)
            self.assertLess(time.time() - t0, 0.5)
            self.assertTrue(g.ready())                     # the warm process is fine: nothing restarts
            self.assertEqual(len(procs), 1)
            with g.lock:                                   # the state lock is free while a verdict is asked
                pass

    def test_error_answer(self):
        with tempfile.TemporaryDirectory() as tmp:
            g, procs = self.gate(lambda t: "DM", tmp, die_after=1)
            g.wake()
            g.start = lambda fn: None
            ans, ms, err = g.ask("x", timeout=1)
            self.assertIsNone(ans)
            self.assertTrue(err)


class TestCases(unittest.TestCase):
    """tests/gate-cases.json: the lines of the kinds seen on 2026-11-20, with their right verdict (names changed)."""

    def test_case_file(self):
        with open(os.path.join(HERE, "tests", "gate-cases.json"), encoding="utf-8") as f:
            d = json.load(f)
        cases = d["cases"]
        self.assertGreaterEqual(len(cases), 55)
        for c in cases:
            self.assertIn(c["verdict"], ("DM", "HELP", "CLERK", "DO", "TALK"), c)
            self.assertIn(c["door"], ("ic", "ooc"), c)
            if c["verdict"] == "TALK":
                self.assertEqual(c["door"], "ooc", c)
            # a line code sends straight through must be a DM line
            if G.straight(c["line"]):
                self.assertEqual(c["verdict"], "DM", c)
            # and a table-chat line meant for the DM reaches it even when the gate calls it TALK (the rehearsal of 2026-12-26)
            elif c["door"] == "ooc" and c["verdict"] in ("DM", "TALK"):
                others = [n for n in ("Dana", "Brakka", "Kim", "Ysolde") if n not in (c["who"], c["pc"])]
                asked = G.asked_table(c.get("last_dm"), [c["pc"], c["who"]], others)
                self.assertEqual(G.settle(("TALK", ""), "ooc", PLAYER, REQS, line=c["line"], asked=asked, others=others)["verdict"],
                                 c["verdict"], c)
        kinds = {c["verdict"] for c in cases}
        self.assertEqual(kinds, {"DM", "HELP", "CLERK", "DO", "TALK"})
        # never a real player's or PC's name: whoever the DM's guide names under "The party"
        with open(os.path.join(os.path.dirname(HERE), "CLAUDE.md"), encoding="utf-8") as f:
            guide = f.read()
        party = guide[guide.index("**The party"):][:400]
        names = {n for pair in re.findall(r"\b([A-Z][a-z]+) plays ([A-Z][a-z]+)", party) for n in pair}
        self.assertTrue(names, "the guide names the party")
        for name in names:
            self.assertNotIn(name, json.dumps(d))


# ---------- the bridge: where each line goes ----------
VERDICTS = {"how do i target": "HELP: Hover over the token and press T.", "how do i target?": "HELP: Press T.", "lol": "TALK", "next music": "DO: music next",
            "is dodge an action?": "CLERK", "where is my sheet": "TALK", "skip it": "DO: music next",
            "how much money do i have": "DO: sheet purse", "give me gold": "DO: give gold", "slow one": "SLOW",
            "the part with the ferry": "TALK"}


def verdict_for(prompt):
    if "start-up" in prompt:
        return "DM"
    line = prompt.split("<<<\n", 1)[1].split("\n>>>", 1)[0] if "<<<" in prompt else prompt
    return VERDICTS.get(line.strip().lower(), "DM")


class FakeDM(bridge.DM):
    """A DM with no Claude process, worker thread or saved state; the gate's lines are done at once."""

    def __init__(self, mode="tutorial"):
        self.mode = mode
        self.state = {"session_id": "s1", "history": [], "last_used": time.time()}
        self.lock, self.ev_lock = threading.RLock(), threading.Lock()
        self.events, self.spans, self.turn_alerts, self.recent_chat = [], [], [], []
        self.sched = W.AlertScheduler()
        self.inbox = queue.Queue()
        self.busy = False
        self.turn_kind = self.turn_whisper = None
        self.ready = types.SimpleNamespace(tick=lambda now: [], cur=None, player_note=lambda: "")
        self.sorter = types.SimpleNamespace(busy=lambda: False, put=self._gate_line, pending=0)

    def add(self, role, text, **extra):
        e = {"role": role, "text": text, "t": time.time(), **extra}
        self.state["history"].append(e)
        return e

    def _save(self):
        pass


class Routing(unittest.TestCase):
    KEYS = ("HAND", "GATE", "GATE_LOG", "LOG", "SCREEN_LOG", "HAND_STATE", "CHORES", "CLERK", "WATCH_CONFIG", "TABLE",
            "ENGINE", "SCRIBE", "DMS")

    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.saved = {k: getattr(bridge, k) for k in self.KEYS}
        self.saved_seen = dict(bridge.HAND_SEEN)
        bridge.LOG = os.path.join(self.tmp, "bridge.log")
        bridge.SCREEN_LOG = os.path.join(self.tmp, "screen.log")
        bridge.GATE_LOG = os.path.join(self.tmp, "gate.log")
        bridge.WATCH_CONFIG = os.path.join(self.tmp, "watch-config.json")
        bridge.ENGINE = bridge.SCRIBE = None
        bridge.CHORES = TH.Chores()
        bridge.TABLE = {"seen": time.time(), "paused": False, "scene": "Inn", "mode": None, "combat": False}
        cfg = os.path.join(self.tmp, "hand-config.json")
        with open(cfg, "w", encoding="utf-8") as f:
            json.dump({"gate": {"tutorial": "on", "campaign": "watch", "owners": []}}, f)
        bridge.HAND = TH.Hand(config_path=cfg, run=lambda *a: ("x", {}))
        self.procs = []

        def spawn(system):
            p = FakeProc(verdict_for)
            self.procs.append(p)
            return p
        bridge.GATE = G.Gate(system=lambda: "SYS", spawn=spawn, start=now_start)
        bridge.GATE.wake()
        bridge.HAND_SEEN["t"] = time.time()
        users = [{"id": "uD", "name": "Dana", "pc": "Brakka", "owner": True},
                 {"id": "uK", "name": "Kim", "pc": "Ysolde", "owner": False}]
        bridge.HAND_STATE = {"tutorial": {"t": time.time(), "users": users, "tokens": [], "score": {}}}
        bridge.CLERK = R.Clerk(os.path.join(self.tmp, "rules.json"), run=lambda p: "Yes. Source: Core p. 1",
                               start=False, folder=self.tmp)
        self.dm = FakeDM()
        bridge.DMS = {"tutorial": self.dm, "campaign": self.dm}

    def tearDown(self):
        for k, v in self.saved.items():
            setattr(bridge, k, v)
        bridge.HAND_SEEN.update(self.saved_seen)
        import shutil
        shutil.rmtree(self.tmp, ignore_errors=True)

    def say_as(self, line, who="Dana", pc="Brakka", uid="uD", kind="player"):
        if kind == "player":
            self.dm.say(f"[As {pc}, played by {who}] {line}", "player", user_id=uid)
        else:
            self.dm.say(f"[OOC chat] {who}: {line}", "chat", chat=line, author=who, user_id=uid)
        time.sleep(0.005)               # the DM's next words come later than this line, on a PC whose clock steps in ms too

    def queued(self):
        out = []
        while not self.dm.inbox.empty():
            out.append(self.dm.inbox.get_nowait())
        return out

    def gate_log(self):
        try:
            with open(bridge.GATE_LOG, encoding="utf-8") as f:
                return [json.loads(l) for l in f if l.strip()]
        except FileNotFoundError:
            return []

    def asked(self):
        return [p for p in self.procs[0].asked if "start-up" not in p]

    def digest(self):
        return W.render_digest(self.dm.events)

    def done(self, ch, answer):
        for chore, a in bridge.CHORES.done([{"id": ch["id"], "answer": answer}]):
            self.dm.gate_done(chore, a)

    def test_help_is_answered_and_the_dm_gets_a_digest_line(self):
        self.say_as("how do i target")
        self.assertEqual(self.queued(), [])                                  # no DM turn
        self.assertEqual(self.dm.state["history"][-1]["text"], "[As Brakka, played by Dana] how do i target")
        ch = bridge.CHORES.take()
        self.assertEqual((ch[0]["kind"], ch[0]["args"]["text"]), ("post", "Hover over the token and press T."))
        rec = self.gate_log()[-1]
        self.assertEqual((rec["verdict"], rec["door"], rec["who"]), ("HELP", "ic", "Dana"))
        self.assertNotIn("Table help answered", self.digest())             # not before it is posted
        self.done(ch[0], "posted")
        self.assertIn('Table help answered Dana ("how do i target").', self.digest())
        self.done(ch[0], "posted")                                          # a second done changes nothing
        self.assertEqual(self.digest().count("Table help answered"), 1)

    def test_a_post_that_fails_goes_to_the_dm(self):
        self.say_as("how do i target")
        ch = bridge.CHORES.take()[0]
        self.done(ch, "error: no chat")
        self.assertEqual(len(self.queued()), 1)
        self.assertNotIn("Table help answered", self.digest())
        self.assertIn("the post failed", self.gate_log()[-1]["did"])

    def test_nobody_takes_the_chore_in_time(self):
        self.say_as("how do i target")
        self.dm._gate_overdue(time.time() + 1)
        self.assertEqual(self.queued(), [])                                 # still in time
        self.dm._gate_overdue(time.time() + bridge.GATE_TAKE_SECONDS + 1)
        self.assertEqual(len(self.queued()), 1)                             # taken back: the DM answers
        self.assertEqual(bridge.CHORES.take(), [])                          # and hand.js never posts it late
        self.assertIn("did not answer in time", self.gate_log()[-1]["did"])

    def test_a_chore_taken_and_never_done(self):
        self.say_as("next music", kind="chat")
        ch = bridge.CHORES.take()[0]
        self.dm._gate_overdue(time.time() + bridge.GATE_TAKE_SECONDS + 1)
        self.assertEqual(self.queued(), [])                                 # taken: hand.js is running it
        self.dm._gate_overdue(time.time() + bridge.GATE_DONE_SECONDS + 1)
        self.assertEqual(len(self.queued()), 1)
        self.done(ch, "Skipped. Now playing Song 2.")                       # done after all: nothing more
        self.assertNotIn("Table help did", self.digest())

    def test_a_line_whose_sorting_raised_goes_to_the_dm(self):
        s = G.Sorter(lambda it: 1 / 0, on_error=self.dm._gate_lost)       # its own thread, as in the bridge
        s.put(self.dm._gate_item("player", "[As Brakka, played by Dana] how do i target", None, None, "uD", None, "on"))
        for _ in range(100):
            if not s.busy():
                break
            time.sleep(0.01)
        self.assertEqual(len(self.queued()), 1)
        self.assertIn("the gate's error", self.gate_log()[-1]["did"])

    def test_story_never_waits_behind_a_question(self):
        held = []
        self.dm.sorter = types.SimpleNamespace(put=held.append, pending=1, busy=lambda: True)
        self.say_as("how do i target")                                      # waits for its verdict
        self.say_as("I draw my sword")                                      # goes now
        self.assertEqual(len(held), 1)
        self.assertEqual(len(self.queued()), 1)

    def test_story_lines_skip_the_gate(self):
        self.say_as("I look at the notice board")
        self.say_as('"Who goes there?"')
        self.say_as("DM, how do i target")
        self.assertEqual(len(self.queued()), 3)
        self.assertEqual(self.asked(), [])
        self.assertEqual([r["why"] for r in self.gate_log()], ["speech or an action", "speech or an action", "names the DM"])

    def test_the_dms_question_by_name_is_answered_straight(self):
        self.dm.add("dm", "The road forks.\n\nBrakka, left or right?")
        self.say_as("the left one")
        self.assertEqual(self.asked(), [])
        self.say_as("hm, wait")                                             # her second line since: asked
        self.assertEqual(len(self.asked()), 1)
        self.say_as("dunno", who="Kim", pc="Ysolde", uid="uK")             # not the one asked: asked
        self.assertEqual(len(self.asked()), 2)

    def test_a_question_stays_open_while_the_dm_talks_to_others(self):
        # the second campaign rehearsal: "I'll pass on that one", half a minute after the DM had turned to the next player
        self.dm.add("dm", "What do you want most tonight, Dana?")
        self.dm.add("dm", "Good.\n\nKim, and you?")
        self.say_as("lol, a pass from me", kind="chat")
        self.assertEqual((len(self.queued()), self.asked()), (1, []))
        self.dm.add("dm", "What does each of you like best?")
        self.dm.add("dm", "Kim, go on: what did she say?")
        self.say_as("the part with the ferry", kind="chat")                # TALK by the gate, but the first question is open
        self.assertEqual(len(self.queued()), 1)
        self.say_as("lol", kind="chat")                                     # answered: this is chatter
        self.assertEqual(self.queued(), [])
        self.dm.add("dm", "What does each of you like best?")
        for _ in range(G.STILL_OPEN):
            self.dm.add("dm", "Kim, what does Ysolde do?")
        self.say_as("lol", kind="chat")                                     # too long ago
        self.assertEqual(self.queued(), [])

    def test_a_word_to_the_dm_leaves_its_question_open(self):
        # the third campaign rehearsal: "DM, we're short of time", then the answer itself, held as table talk
        self.dm.add("dm", "Dana, anything to add to the list, or does that cover it?")
        self.say_as("DM, we have little time tonight", kind="chat")
        self.say_as("(Dana here: that suits me fine, and Brakka would bring rope)", kind="chat")
        self.assertEqual((len(self.queued()), self.asked()), (2, []))
        self.say_as("lol", kind="chat")
        self.assertEqual(self.queued(), [])

    def test_a_player_who_asks_to_stop_stops_the_fight_lines(self):
        self.assertEqual(self.dm.stop_at, 0)
        self.say_as("Stop!")                                                # the character's word
        self.assertEqual(self.dm.stop_at, 0)
        self.say_as("I pause for a moment to catch my breath")              # what the character does
        self.assertEqual(self.dm.stop_at, 0)
        t = time.time()
        self.say_as("guys, can we stop here for tonight?", kind="chat")
        self.assertGreaterEqual(self.dm.stop_at, t)

    def test_talk_in_character_goes_to_the_dm(self):
        self.say_as("lol")
        self.assertEqual(len(self.queued()), 1)
        self.assertEqual(self.gate_log()[-1]["why"], "TALK on an in-character line")

    def test_a_bracketed_panel_line_reaches_the_dm_marked_out_of_character(self):
        self.say_as("(where is my sheet, DM?)")
        q = self.queued()
        self.assertEqual(len(q), 1)
        self.assertTrue(q[0][1].startswith("[OOC chat] Dana as Brakka: (where is my sheet, DM?)"), q[0][1])

    def test_talk_in_chat_is_held_for_the_digest(self):
        self.say_as("lol", kind="chat")
        self.assertEqual(self.queued(), [])
        self.assertEqual(self.dm.state["history"], [])
        self.assertIn("Table chat: Dana: lol", self.digest())

    def test_a_question_called_talk_goes_to_the_dm(self):
        self.say_as("where is my sheet", kind="chat")                      # the gate says TALK
        self.assertEqual(len(self.queued()), 1)
        self.assertEqual(self.gate_log()[-1]["why"], "TALK on a question")

    def test_the_first_answer_after_the_dm_asked_the_table(self):
        self.dm.add("dm", "The night ends there.\n\nWhat did you each like best?")
        self.say_as("the part with the ferry", kind="chat")                # TALK by the gate, but an answer
        self.assertEqual(len(self.queued()), 1)
        self.assertEqual(self.gate_log()[-1]["why"], "TALK on an answer to the DM")
        self.say_as("the part with the ferry", kind="chat")                # said once: the second is chatter
        self.assertEqual(self.queued(), [])

    def test_a_request_runs_and_the_dm_is_told(self):
        self.say_as("next music", kind="chat")
        ch = bridge.CHORES.take()
        self.assertEqual((ch[0]["kind"], ch[0]["args"]["request"], ch[0]["args"]["user_id"], ch[0]["args"]["owner"],
                          ch[0]["args"]["may"]), ("request", "music next", "uD", "login", "owners"))
        self.assertEqual(self.queued(), [])
        for chore, answer in bridge.CHORES.done([{"id": ch[0]["id"], "answer": "Skipped. Now playing Song 2."}]):
            self.dm.gate_done(chore, answer)
        self.assertIn('Table help did "music next" for Dana: Skipped. Now playing Song 2.', self.digest())

    def test_a_request_that_fails_goes_to_the_dm(self):
        self.say_as("next music", kind="chat")
        ch = bridge.CHORES.take()
        for chore, answer in bridge.CHORES.done([{"id": ch[0]["id"], "answer": "failed: no music player"}]):
            self.dm.gate_done(chore, answer)
        self.assertEqual(len(self.queued()), 1)
        self.assertIn("the request failed", self.gate_log()[-1]["did"])

    def test_music_from_another_player_says_why(self):
        self.say_as("skip it", who="Kim", pc="Ysolde", uid="uK")
        ch = bridge.CHORES.take()
        self.assertEqual(ch[0]["kind"], "post")
        self.assertIn("volume slider", ch[0]["args"]["text"])
        self.assertEqual(self.queued(), [])

    def test_off_the_list_goes_to_the_dm(self):
        self.say_as("give me gold")
        self.assertEqual(len(self.queued()), 1)
        self.assertEqual(bridge.CHORES.take(), [])

    def test_owners_by_id_in_the_config(self):
        bridge.HAND_STATE["tutorial"]["users"][1]["owner"] = False
        with open(bridge.HAND.config_path, "w", encoding="utf-8") as f:
            json.dump({"gate": {"tutorial": "on", "owners": ["uK"]}}, f)
        self.say_as("skip it", who="Kim", pc="Ysolde", uid="uK")
        ch = bridge.CHORES.take()[0]
        self.assertEqual((ch["kind"], ch["args"]["owner"]), ("request", "config"))

    def test_rules_go_to_the_clerk_in_public(self):
        self.say_as("is dodge an action?")
        self.assertEqual(self.queued(), [])
        item = bridge.CLERK.q.get_nowait()
        bridge.CLERK.answer_one(item)
        p = bridge.CLERK.pending()
        self.assertTrue(p[0]["public"])
        self.assertIn("rules clerk answered Dana", self.digest())

    def test_the_clerk_passes_it_on(self):
        bridge.CLERK.run = lambda p: "FOR THE DM"
        self.say_as("is dodge an action?")
        bridge.CLERK.answer_one(bridge.CLERK.q.get_nowait())
        self.assertEqual(len(self.queued()), 1)
        self.assertEqual(bridge.CLERK.pending(), [])

    def test_whispers_and_rolls_never_reach_the_gate(self):
        self.dm.say("how do i target", "whisper", who="Dana (Brakka)", pc="Brakka", in_log=True, user_id="uD")
        self.dm.say("Brakka rolled Dodge 12 vs 40: success", "roll")
        self.assertEqual(self.asked(), [])
        self.assertEqual(self.gate_log(), [])
        self.assertEqual(len(self.queued()), 2)

    def test_a_prompt_never_holds_a_private_entry(self):
        self.dm.add("player", "the secret password is swordfish", private=True, who="Kim")
        self.dm.add("dm", "hidden plan", secret=True)
        self.dm.add("dm", "The inn is warm.")
        self.say_as("where is my sheet")
        p = self.asked()[0]
        self.assertNotIn("swordfish", p)
        self.assertNotIn("hidden plan", p)
        self.assertIn("The inn is warm.", p)

    def test_slow_error_and_killed_go_to_the_dm(self):
        self.procs[0].delay = 0.3
        G.VERDICT_SECONDS, old = 0.05, G.VERDICT_SECONDS
        try:
            self.say_as("how do i target")
        finally:
            G.VERDICT_SECONDS = old
        self.assertEqual(len(self.queued()), 1)
        self.assertIn("slower than", self.gate_log()[-1]["why"])
        # killed: the next three lines all reach the DM while a fresh one starts
        bridge.GATE.start = lambda fn: None
        bridge.GATE.cur.close()
        for line in ("how do i target", "lol", "next music"):
            self.say_as(line)
        self.assertEqual(len(self.queued()), 3)
        self.assertTrue(all("not ready" in r["why"] for r in self.gate_log()[-3:]))
        # table chat the gate cannot sort goes by today's question-mark rule: chatter held, a question sent
        self.say_as("lol", kind="chat")
        self.say_as("how do i target?", kind="chat")
        self.assertEqual(len(self.queued()), 1)
        self.assertIn("Table chat: Dana: lol", self.digest())
        self.assertEqual(self.gate_log()[-2]["did"], "held for the digest (the question-mark rule)")

    def test_the_gate_has_its_own_hourly_cap(self):
        bridge.GATE.per_hour = lambda: 2
        for line in ("how do i target", "is dodge an action?", "how do i target"):
            self.say_as(line)
        self.assertEqual(len(self.asked()), 2)
        self.assertEqual(self.gate_log()[-1]["why"], "the gate's hourly cap")
        self.assertEqual(len(self.queued()), 1)
        self.assertEqual(bridge.HAND.calls, 0)                              # the table hand's own cap is untouched

    def test_nobody_to_post_it(self):
        bridge.HAND_SEEN["t"] = 0
        self.say_as("how do i target")
        self.assertEqual(len(self.queued()), 1)
        self.assertEqual(bridge.CHORES.take(), [])

    def test_huddle_is_left_as_it_is(self):
        self.dm.state["table_state"] = "huddle"
        self.say_as("how do i target", kind="chat")
        self.assertEqual(self.asked(), [])
        self.assertEqual(self.gate_log(), [])

    def test_watch_labels_and_changes_nothing(self):
        self.dm.mode = "campaign"
        bridge.HAND_STATE["campaign"] = dict(bridge.HAND_STATE["tutorial"])
        with open(bridge.WATCH_CONFIG, "w", encoding="utf-8") as f:
            json.dump({"hold_table_chat": True}, f)
        self.say_as("how do i target")                                   # in character: reaches the DM as today
        self.say_as("lol", kind="chat")                                  # chat: today's screen holds it
        self.say_as("how do i target?", kind="chat")                     # a question: today's rule sends it
        q = self.queued()
        self.assertEqual(len(q), 2)
        self.assertEqual(bridge.CHORES.take(), [])
        labels = [r for r in self.gate_log() if "verdict" in r]
        self.assertEqual([r["verdict"] for r in labels], ["HELP", "TALK", "HELP"])
        self.assertTrue(all(r["did"] == "watch: nothing changed" for r in labels))
        self.assertTrue(any(r.get("dm_did", "").startswith("held") for r in self.gate_log()))
        # what the DM then did: logged after its reply
        self.dm.turn_began, self.dm.turn_public = time.time(), [("c1", "Press T, friend.")]
        self.dm._gate_watched()
        dids = [r["dm_did"] for r in self.gate_log() if r.get("dm_did", "").startswith("answered")]
        self.assertEqual(dids, ["answered: Press T, friend."] * 2)

    def test_the_test_switch_holds_for_a_while(self):
        self.assertTrue(bridge.gate_hold("tutorial", "off", 60)["ok"])
        try:
            self.say_as("how do i target")
            self.assertEqual(len(self.queued()), 1)
            self.assertEqual(self.gate_log(), [])
            self.assertFalse(bridge.gate_hold("tutorial", "maybe", 60)["ok"])
        finally:
            bridge.gate_hold("tutorial", "off", 0)
        self.assertEqual(bridge.GATE_HOLD, {})
        self.say_as("how do i target")
        self.assertEqual(self.queued(), [])

    def test_off_is_today(self):
        with open(bridge.HAND.config_path, "w", encoding="utf-8") as f:
            json.dump({"gate": {"tutorial": "off"}}, f)
        self.say_as("how do i target")
        self.assertEqual(len(self.queued()), 1)
        self.assertEqual(self.gate_log(), [])


class Report(unittest.TestCase):
    def test_report_counts_and_joins_what_the_dm_did(self):
        import gate_report as GR
        import usage_report as UR
        t = time.time()
        recs = [{"t": t, "gid": "a", "mode": "campaign", "gate": "watch", "who": "Dana", "door": "ic", "line": "how do i target",
                 "verdict": "HELP", "why": "the gate's verdict", "ms": 1200},
                {"t": t, "gid": "a", "mode": "campaign", "dm_did": "answered: Press T."},
                {"t": t, "gid": "b", "mode": "campaign", "gate": "watch", "who": "Kim", "door": "ic", "line": "I run",
                 "verdict": "DM", "why": "speech or an action", "ms": 0},
                {"t": t, "gid": "c", "mode": "campaign", "gate": "watch", "who": "Kim", "door": "ooc", "line": "x",
                 "verdict": "DM", "why": "the gate failed: slower than 4 s", "ms": 4000}]
        s = GR.summarize(recs)[("campaign", "watch")]
        self.assertEqual((s["lines"], s["straight"], len(s["kept"]), s["failures"]), (3, 1, 1, {"the gate failed": 1}))
        out = GR.render(GR.summarize(recs), "T")
        self.assertIn("would have kept from the DM: 1 of 3", out)
        self.assertIn("the DM: answered: Press T.", out)
        self.assertIn("median 2.6 s, worst 4.0 s", out)
        u = UR.summarize([{"t": t, "mode": "campaign", "kind": "gate", "model": G.MODEL, "input": 3, "answer": "DM"}])
        self.assertEqual(u["campaign"]["hand"]["jobs"], {"gate": 1})
        self.assertEqual(u["campaign"]["turns"], 0)


if __name__ == "__main__":
    unittest.main()
