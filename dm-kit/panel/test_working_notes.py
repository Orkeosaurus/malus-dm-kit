"""Tests for the DM's working notes, kept off the table (issue #172): working_notes.py, and the bridge that uses it.
Run in the panel folder:  python -m unittest test_working_notes -v
The lines are those of the practice fight night of 2026-12-29. Imports bridge.py but starts no Claude, no voice, no model."""
import os
import re
import tempfile
import unittest

import bridge as B
import working_notes as WN
from test_table_manner import RESULT, TOOL, TXT, FakeProc, assistant

# that night's own copy: every practice night writes report-night.md again
NIGHT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "build-test", "guide-room", "report-night-2026-12-29.md")
NIGHT2 = NIGHT.replace("2026-12-29", "2026-12-30")      # both halves of the second one (#202)
NOTES = ("Reveal them, then start the fight.",
         "Nothing was added. Retrying once.",
         "Setting up the ambush as an order. First the map.",
         'Per the guide, a generic foe is the Core "Human" with a label.')
GLITCH = ("A glitch had put two of them on top of the party for a moment, but I moved all three back before anyone "
          "could see it.")
WALKERS = ("The three road walkers now stand on the map about thirty-two yards east of the boulders, spread across the "
           "road, just as I told it. ")
NOTES2 = ("Placing the goblins went wrong on the first try, so I'm checking where they landed this time.",
          "Still placing the goblins. The coordinates aren't taking, so I'm moving them to the named spots instead.",
          "Checking where the goblins actually stand, since the helper still shows them about 12 yards off behind a wall.")
SAID2 = ("Combat didn't start last time, so I'm starting it again.", "Nothing has changed: it's still round 1 and Lambert's turn.")
WORKINGS = ('> Fight check: the combat tracker never started (`status` shows "Combat: none"), and both goblin attacks failed. One did '
            "nothing and the other could not be finished. No Wounds were lost: Lambert is still 12/12. I'm treating those attacks as "
            "not made and starting the fight again from the top.",
            "> Failure found: Goblin 2's attack on Lambert did nothing, because Foundry errored with \"Cannot read properties of "
            "undefined (reading 'system')\". Earlier goblin attacks also failed (\"skill is not defined\"). The goblin tokens are "
            "probably missing a weapon or skill item. `/bug` it so it gets saved. No Wounds changed.")
# the fourth night (2027-01-01, `2027-01-01_2145`): what code had told the DM to keep to itself, as it said it
NIGHT4 = NIGHT.replace("2026-12-29", "2027-01-01")
TOLD4 = (("Until it lands, nothing more is told of it.", ""),
         ("> Goblin 1's blow on Gundrik is waiting on Bo's defence. Tell nothing else until it comes.",
          "> Goblin 1's blow on Gundrik is waiting on Bo's defence."),
         ("> Goblin 1's blow on Gundrik is waiting on Bo's word. Nothing is told until it comes.", "> Goblin 1's blow on Gundrik is waiting on Bo's word."),
         ("> Gundrik's Fate choice is still open, and nothing more is told until Bo says which.", "> Gundrik's Fate choice is still open."),
         ("> Lambert has spent a Fortune point on a reroll, and that result is still to come. The ambush springs once it lands.",
          "> Lambert has spent a Fortune point on a reroll."),
         ("Lambert's bomb flies wide. Code will tell where it lands, so I'm saying nothing about it yet.", "Lambert's bomb flies wide."))
WORK4 = ("Setting up the fight now: the two Goblins are placed in the yard, and I'm starting combat.",
         "Setting out the road and the thieves now: a one-line note first, then the tools.",
         "Placing the goblins: the first cast put them inside the pen, behind a fence. I'm checking where the tokens stand so I can move them into the open yard.",
         "Both goblins are at 1 Wound and break, as the brief has it.",
         "Both goblins landed inside the pen instead of the open yard, so I'm moving them to the spots four yards east of Gundrik.")
CUT4 = ["Until it lands, nothing more is told of it.", WORK4[0], "Tell nothing else until it comes.", "Nothing is told until it comes.",
        "and nothing more is told until Bo says which.", WORK4[1], "and that result is still to come.", "The ambush springs once it lands.",
        WORK4[2], "Code will tell where it lands, so I'm saying nothing about it yet.", WORK4[3], WORK4[4]]
# the fifth night (2027-01-02, `2027-01-02_0757`): said before a tool call, and its books on a blow
NIGHT5 = NIGHT.replace("2026-12-29", "2027-01-02")
WORK5 = ("I'm straightening Goblin 3 into line with the others and then starting the fight.",
         "Goblins are cast hidden; reveal them, then start combat.")
BOOKS5 = ("Lambert's blow has been told already.",
          "The extra Wound from the misfire never landed, because Gundrik's fate is held for Bo.",
          "It changes nothing while he is at 0 Wounds, so I'm leaving it.")
COUNTER5 = "The round counter is open only because Gundrik is Stunned, and it does nothing until I move it."
CUT5 = [*WORK5, *BOOKS5, COUNTER5, "The map is up and two road thieves are cast hidden, and I'm calling the Stealth test now."]
HAZE = ("Midday haze lies over the pass. The road runs east between walls of rock and ledges, and scree and boulders "
        "crowd the edges of the muddy ruts.")

_TMP = tempfile.TemporaryDirectory()
_SAVED = {}


def setUpModule():
    for name in ("LOG", "RULES_LOG", "ALERT_LOG", "PROMPT_LOG", "SCREEN_LOG", "WHISPER_FILE"):   # never the panel's own
        if hasattr(B, name):
            _SAVED[name] = getattr(B, name)
            setattr(B, name, os.path.join(_TMP.name, os.path.basename(getattr(B, name))))
    _SAVED["STATE_FILES"] = B.STATE_FILES
    B.STATE_FILES = {m: os.path.join(_TMP.name, f"state-{m}.json") for m in ("campaign", "tutorial")}


def tearDownModule():
    for name, value in _SAVED.items():
        setattr(B, name, value)
    _TMP.cleanup()


class Take(unittest.TestCase):
    def test_the_nights_notes_go(self):
        for note in NOTES:
            left, cut = WN.take(note)
            self.assertEqual(left, "", note)
            self.assertEqual(" ".join(cut), note)

    def test_a_note_beside_a_story_goes_alone(self):
        self.assertEqual(WN.take(NOTES[0] + "\n\n" + HAZE)[0], HAZE)
        self.assertEqual(WN.take(HAZE + " Retrying once.")[0], HAZE)

    def test_the_glitch_goes_from_the_last_text_too(self):
        text = WALKERS + GLITCH + " Nothing in the story changes.\n\nBo, what does Gundrik do?"
        left, cut = WN.take(text, before_tool=False)
        self.assertEqual(cut, [GLITCH])
        self.assertEqual(left, WALKERS + "Nothing in the story changes.\n\nBo, what does Gundrik do?")

    def test_the_wait_for_a_blows_dice_is_no_story(self):               # 2027-01-01 06:47:57, 07:20:16, 07:27:35
        story = "The goblin's knife is coming in at Lambert."
        for before in (True, False):
            self.assertEqual(WN.take(story + " The table waits for the result.", before)[0], story)
            for s in ("The knife man's stab is in the air, and the table waits on Gundrik's roll.", "Waiting on the hit to land on Gundrik.",
                      "Still waiting for Lambert's Dodge roll."):
                self.assertEqual(WN.take(s, before)[0], "", s)
        for s in ("The guard is waiting for the cart to pass.", "Waiting for the blow, Gundrik sets his feet.", "I'm waiting on Ansel's word.",
                  "Waiting tables is honest work.", "Bo, the table waits for your roll.", "A table waits by the window."):
            self.assertEqual(WN.take(s, False), (s, []), s)

    def test_the_last_text_keeps_what_is_said_to_the_table(self):
        for text in ("I'll set the map up while you talk.", "Your token is in Foundry, at the door.",
                     "There was a glitch with your sheet: roll it again, please.", "Nothing was added."):
            self.assertEqual(WN.take(text, before_tool=False), (text, []))

    def cut_of(self, night, more_than):
        if not os.path.exists(night):
            self.skipTest("the night's transcript is not here")
        with open(night, encoding="utf-8") as f:
            replies = re.findall(r"^\[\d\d:\d\d:\d\d\] DM(?: \([^)\n]*\))?:\n(.*?)(?=^\[\d\d:\d\d:\d\d\] |\Z)",
                                 f.read().replace("\n[hidden] >", "\n>"), re.S | re.M)
        self.assertGreater(len(replies), more_than)
        return " ".join(c for r in replies for c in WN.take(r)[1])

    def test_every_other_line_of_the_night_stays(self):
        self.assertEqual(self.cut_of(NIGHT, 100), " ".join([*NOTES, GLITCH]))

    def test_every_other_line_of_the_second_night_stays(self):
        self.assertEqual(self.cut_of(NIGHT2, 80), " ".join([*NOTES2, *SAID2, *(w[2:] for w in WORKINGS)]))

    def test_the_second_nights_notes_go(self):                          # #202
        for note in NOTES2:
            self.assertEqual((WN.take(note)[0], " ".join(WN.take(note)[1])), ("", note))
            self.assertEqual(WN.take(note, before_tool=False), (note, []))
        for said in SAID2:                                              # these two are never news to a table
            for before in (True, False):
                self.assertEqual(WN.take(said + " " + HAZE, before), (HAZE, [said]))

    def test_what_code_said_to_the_dm_alone_goes(self):                 # #202, 2027-01-01 21:47:50 to 22:28:17
        ask = "Bo, how does Gundrik meet it?"
        for said, left in TOLD4:
            for before in (True, False):
                self.assertEqual(WN.take(f"{said}\n\n{ask}", before)[0], f"{left}\n\n{ask}".strip(), said)
        for text in ("Nothing is said for a long breath.", "He tells you nothing until you pay.", "> Nothing is told until you choose.", "Until the rain stops, nothing moves on the road.",
                     "The code of the pass is simple: nobody draws first.", "The goblin waits for an opening. When it comes, the blow is low and fast.", "Nothing is told of the old king until the third cup.",
                     "> The boat can be loaded once it lands.",
                     "> Goblin 1's blow on Gundrik is waiting on Bo's defence.", '{Wilma} "Nothing is told until you pay!"',
                     "> Test for Lambert: Cool, Average (+20), once it lands"):
            for before in (True, False):
                self.assertEqual(WN.take(text, before), (text, []), text)

    def test_the_fourth_nights_notes_go(self):                          # #202
        for note in WORK4:
            self.assertEqual((WN.take(note)[0], " ".join(WN.take(note)[1])), ("", note))
            self.assertEqual(WN.take(note, before_tool=False), (note, []))
        for text in ("Setting out on the road now: three days of rain, and the mule goes lame.", "Moving the cart: it takes two men and a good rope.",
                     "I'm checking you heard that right, says his look.", "The goblins stand in the open yard, as the thieves had planned it."):
            self.assertEqual(WN.take(text), (text, []), text)

    def test_every_other_line_of_the_fourth_night_stays(self):
        self.assertEqual(self.cut_of(NIGHT4, 140), " ".join(CUT4))

    def test_the_fifth_nights_notes_go(self):                           # #202
        for note in WORK5:
            self.assertEqual(WN.take(note), ("", [note]))
            self.assertEqual(WN.take(note, before_tool=False), (note, []))
        for before in (True, False):
            for note in BOOKS5:
                self.assertEqual(WN.take(f"{note} {HAZE}", before), (HAZE, [note]))
            self.assertEqual(WN.take(f"> The fight has already ended. {COUNTER5}\n\n{HAZE}", before), (f"> The fight has already ended.\n\n{HAZE}", [COUNTER5]))
        for text in ("The tale of that blow has been told already, in every tavern from here to Nuln.", "The wound never closed, for the blade was cursed.",
                     "The lamp is cast aside. Nothing is hidden here.", "The shot never landed: the ball is in the gatepost.",
                     "Bo, the choice is hard, so I'm leaving it to you.", "> Rules: the damage did not go through his armour.",
                     "> The round counter moves on when the last of you has acted.", "> The round counter is up: Lambert is Ablaze, and each Round counts now.",
                     "> The Stunned round counter is open.", "He is holding the gate, and then starting for the yard."):
            for before in (True, False):
                self.assertEqual(WN.take(text, before), (text, []), text)

    def test_every_other_line_of_the_fifth_night_stays(self):
        self.assertEqual(self.cut_of(NIGHT5, 120), " ".join(CUT5))

    def test_the_workings_go_from_an_aside(self):                       # #202
        for line in WORKINGS:
            for before in (True, False):
                self.assertEqual(WN.take(f"{HAZE}\n\n{line}\n\n> Combat: start Goblin", before),
                                 (f"{HAZE}\n\n> Combat: start Goblin", [line[2:]]))

    def test_an_aside_that_speaks_to_a_player_keeps_the_rest(self):
        self.assertEqual(WN.take('> (OOC) Bo, your shot is not played. Foundry errored with "skill is not defined". Please roll it again.\n'),
                         ("> (OOC) Bo, your shot is not played. Please roll it again.", ['Foundry errored with "skill is not defined".']))

    def test_an_aside_about_the_rules_or_the_table_stays(self):
        for text in ("> Rules: it's round 1 and Lambert's turn.", "> (OOC) If they're not on your screen yet, press F5 or use `/look`.",
                     "> Fight check: both goblins are down, and the tracker is off.", '> Do: note say, "the tracker never started"',
                     "> Set-up note: the pen fence was in the way, so they stand 4 yards off.", "> Lambert's Stealth is undefeated so far."):
            self.assertEqual(WN.take(text), (text, []))

    def test_a_story_near_the_second_nights_words_stays(self):
        for text in ("The fight never started: he only laughs and puts the knife away.", "Nothing has changed in the taproom since last night.",
                     "Still moving, the cart rolls on down the hill.", "Checking whether the door is locked, Otto leans in.",
                     "Checking where the guard stands, he slips past.", "The helper wipes his hands on his apron.",
                     "Placing the lamp on the sill, she waits."):
            self.assertEqual(WN.take(text), (text, []))

    def test_a_story_that_uses_the_same_words_stays(self):
        for text in ("The fight goes out of him, and he sits down in the straw.",
                     "The guide lifts his lamp. The map in his hand is old and torn.",
                     "Setting his jaw, the sergeant steps between you.",
                     "Nothing was stolen, the innkeeper swears.",
                     "Placing one hand on the door, Otto listens.",
                     "He tries the lock again. It holds.",
                     "Nuln is a city of foundries and smoke."):
            self.assertEqual(WN.take(text), (text, []))

    def test_other_notes_of_the_same_kind_go(self):
        for text in ("I'll add three goblins to the map.", "Placing two bandits on the map.", "Creating the actors, then the scene.",
                     "Placing the three road walkers east of the boulders.", "Trying the other tool.",
                     "The add failed, so I do it one at a time.", "Putting the wagon onto the map.", "The lookup returned nothing.",
                     "Let me check the sheet first.", "Now the tokens:"):
            self.assertEqual(WN.take(text), ("", [text]))

    def test_a_story_or_a_word_to_a_player_beside_them_stays(self):     # the review of 2026-12-30
        for text in ("Nothing was saved.", "None of them were saved.", "None of them were loaded.", "The search came back empty.",
                     "The call came back from the far side of the pass.", "The command went through the ranks like a wave.",
                     "Starting a fight in here would be madness.", "Per the rules, the Troll's bite costs Gundrik his Advantage.",
                     "Bo, make a Dodge roll in Foundry.", "Placing the three stones opens the door to the north.",
                     "The call failed to wake anyone.", "Opening the old map takes both hands."):
            self.assertEqual(WN.take(text), (text, []))

    def test_never_read_a_line_of_code_speech_a_block_or_a_question(self):
        for text in ("> Combat: start", "> (OOC) Set-up: the tokens are placed in Foundry.",
                     "{Otto} Start the fight, then! I dare you.", "\"Reveal them, or I burn it down,\" he says.",
                     "[whisper Miri]\nReveal them, then start the fight.\n[/whisper]",
                     "Shall I start the fight?"):
            self.assertEqual(WN.take(text), (text, []))

    def test_open_block(self):
        self.assertTrue(WN.open_block("Rain.\n[whisper Miri]\nYou see"))
        self.assertFalse(WN.open_block("Rain.\n[whisper Miri]\nYou see[/whisper]\nMore"))
        self.assertFalse(WN.open_block("Rain."))


class Shown(unittest.TestCase):
    """What the table reads of a turn (_reader): the early beat and the rest."""

    def setUp(self):
        self._worker, B.DM._worker = B.DM._worker, (lambda dm: None)   # no turn is ever sent to Claude
        self.dm = B.DM("campaign")
        self.dm._render_beats = lambda clip, beats: None
        self.dm.feed = lambda *a, **k: None
        self.dm.state["history"].clear()

    def tearDown(self):
        B.DM._worker = self._worker

    def told(self, *events, end=(RESULT,), kind="player"):
        self.dm._begin_turn(kind, None)
        self.dm._reader(FakeProc([*events, *end]))
        return [e["text"] for e in self.dm.state["history"] if e["role"] == "dm"]

    def test_a_note_before_a_tool_is_not_shown(self):
        for note in NOTES:
            self.dm.state["history"].clear()
            self.assertEqual(self.told(assistant(TXT(note), TOOL()), assistant(TXT(HAZE))), [HAZE])
            self.assertFalse(self.dm.state["history"][-1].get("follows"))     # the first the table reads of this turn

    def test_a_real_beat_still_comes_at_once(self):
        self.assertEqual(self.told(assistant(TXT(HAZE), TOOL()), end=()), [HAZE])      # while the tool still runs
        self.assertTrue(self.dm.early_sent)

    def test_a_beat_after_a_note_is_still_early(self):
        told = self.told(assistant(TXT(NOTES[2]), TOOL()), assistant(TXT(HAZE), TOOL()), assistant(TXT("Bo, what now?")))
        self.assertEqual(told, [HAZE, "Bo, what now?"])

    def test_a_note_after_the_beat_is_cut_from_the_rest(self):
        told = self.told(assistant(TXT(HAZE), TOOL()), assistant(TXT(NOTES[1]), TOOL()), assistant(TXT("Bo, what now?")))
        self.assertEqual(told, [HAZE, "Bo, what now?"])

    def test_the_glitch_of_a_last_text(self):
        self.assertEqual(self.told(assistant(TOOL()), assistant(TXT(WALKERS + GLITCH))), [WALKERS.strip()])

    def test_a_reply_that_is_only_that_is_still_an_answer(self):
        self.assertEqual(self.told(assistant(TOOL()), assistant(TXT(GLITCH))), [GLITCH])
        self.dm.state["history"].clear()
        self.assertEqual(self.told(assistant(TXT(HAZE), TOOL()), assistant(TXT(GLITCH))), [HAZE])

    def test_a_reply_that_only_waits_for_a_blow_says_nothing(self):    # 2027-01-01 07:20:16, woken by a roll of that blow
        waits = "The knife man's stab is in the air, and the table waits on Gundrik's roll."
        self.assertEqual(self.told(assistant(TXT(waits)), kind="roll"), [])
        self.assertEqual(self.dm.turn_outcome, "quiet")
        self.assertEqual(self.told(assistant(TXT(waits))), [waits])     # a player spoke: it is their answer

    def test_the_last_text_is_no_note(self):
        self.assertEqual(self.told(assistant(TXT("Start the fight."))), ["Start the fight."])   # no tool followed it

    def test_a_turn_of_notes_alone_says_nothing(self):
        self.assertEqual(self.told(assistant(TXT(NOTES[0]), TOOL())), [])
        self.assertEqual(self.dm.turn_outcome, "nothing")

    def test_a_block_a_tool_call_interrupts_is_whole(self):
        told = self.told(assistant(TXT("Rain.\n[whisper Miri]\nYou see a pin."), TOOL()),
                         assistant(TXT("A glitch of light, no more.\n[/whisper]\nWhat now?")))
        self.assertEqual(told, ["Rain.\n\nWhat now?"])
        self.assertIn("A glitch of light", str(B._load_whispers()))


if __name__ == "__main__":
    unittest.main()
