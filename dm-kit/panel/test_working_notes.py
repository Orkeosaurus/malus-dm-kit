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
NOTES = ("Reveal them, then start the fight.",
         "Nothing was added. Retrying once.",
         "Setting up the ambush as an order. First the map.",
         'Per the guide, a generic foe is the Core "Human" with a label.')
GLITCH = ("A glitch had put two of them on top of the party for a moment, but I moved all three back before anyone "
          "could see it.")
WALKERS = ("The three road walkers now stand on the map about thirty-two yards east of the boulders, spread across the "
           "road, just as I told it. ")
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

    def test_the_last_text_keeps_what_is_said_to_the_table(self):
        for text in ("I'll set the map up while you talk.", "Your token is in Foundry, at the door.",
                     "There was a glitch with your sheet: roll it again, please.", "Nothing was added."):
            self.assertEqual(WN.take(text, before_tool=False), (text, []))

    def test_every_other_line_of_the_night_stays(self):
        if not os.path.exists(NIGHT):
            self.skipTest("the night's transcript is not here")
        with open(NIGHT, encoding="utf-8") as f:
            replies = re.findall(r"^\[\d\d:\d\d:\d\d\] DM(?: \([^)\n]*\))?:\n(.*?)(?=^\[\d\d:\d\d:\d\d\] |\Z)", f.read(), re.S | re.M)
        self.assertGreater(len(replies), 100)
        cut = [c for r in replies for c in WN.take(r)[1]]
        self.assertEqual(" ".join(cut), " ".join([*NOTES, GLITCH]))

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

    def told(self, *events, end=(RESULT,)):
        self.dm._begin_turn("player", None)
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
