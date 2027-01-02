"""Tests for a Death that waits for its player's word on Fate (dying.py, bridge_dying.py, issue #230).
Run in the panel folder:  python -m unittest test_dying -v
The lines are those of the practice fight night of 2027-01-02. Imports bridge.py but starts no Claude, no voice, no model."""
import tempfile
import time
import unittest

import dying as DY
import test_overtaken as TO
from test_overtaken import STRUCK, Table



def setUpModule():
    TO.setUpModule()


def tearDownModule():
    TO.tearDownModule()
    TO._TMP = tempfile.TemporaryDirectory()          # (its own tests may come after these)


# fight-words.js deathLine and blowLands: tools/test/fate-fight.test.mjs holds them to this same beginning and DM's line
CHOICE = ("is Death, and nobody has chosen yet: whether Fate saves them, and how, is their player's word alone. Until it comes nobody is dead. "
          "Once they named a way: \"> Do: fate Lambert (Tutorial), another day\" (Die Another Day: out of this encounter) or "
          "\"> Do: fate Lambert (Tutorial), missed\" (How Did That Miss?: they fight on).")
DEATH = f"[Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.] Lambert (Tutorial) Wounds 0 -> 0. Lambert (Tutorial)'s Critical Wound {CHOICE} Round 1."
FINISHED = f"[Fight, from the DM Helper.] Orc 1's blow kills Lambert (Tutorial) where they lie Unconscious, with no roll (Core p. 169). It {CHOICE} Round 3."
NO_FATE = "[Fight, from the DM Helper.] Lambert (Tutorial)'s Critical Wound is Death, and they have no Fate left: it stands. Round 1."
NIGHT = ("Gundrik's throwing axe tumbles through the air and clatters down on the flagstones.\n\n"
         "Lambert is dead. No Fate was spent, so the Shattered Pelvis stands. He lies still in the yard among the smoking scorch marks.\n\n"
         "Ansel, this is Lambert's last moment. What does it look like? \"Pass\" is always fine.\n\nBo, Gundrik's throw is done.")
ASKED = ("> Ansel, Lambert has Fate (Core p. 170). \"Die Another Day\" takes him out of this encounter alive, and \"How Did That Miss?\" keeps him in the "
         "fight. Which do you choose, or do you let him die? Nothing changes until you say.")


class Words(unittest.TestCase):
    def test_which_line_opens_a_choice(self):
        self.assertEqual(DY.opened(DEATH), ["Lambert (Tutorial)"])
        self.assertEqual(DY.opened(FINISHED), ["Lambert (Tutorial)"])
        for s in (NO_FATE, STRUCK, 'in a fight a Fate point goes by the option its player chose: "> Do: fate Lambert, another day" (Die Another Day)', "", None):
            self.assertEqual(DY.opened(s), [])

    def test_the_sentences_that_take_it_as_done(self):
        for s in ("Lambert is dead.", "Lambert is dead on the yard's mud, and the blood has showered those beside him.", "By the rules it is a killing wound, and Lambert is dead.",
                  "No Fate was spent, so the Shattered Pelvis stands.", "What did Lambert's last moment look like to you, Ansel?", "The blow kills Lambert.",
                  "Lambert dies in the mud.", "Lambert sinks into the straw and dies.", "With that Lambert is dead.", "The blow lands, for Lambert is dead.", "The orcs leave Lambert's corpse where it fell."):
            self.assertTrue(DY.told_dead(s, "Lambert (Tutorial)"), s)
        self.assertTrue(DY.told_dead("By the rules he is dead, struck down with no roll.", "Lambert", last=True))

    def test_the_sentences_that_stay(self):
        for s in ("Lambert is dead in the mud unless Fate intervenes.", "The orcs turn from Lambert, lying broken in the mud and left for dead.", "Is Lambert dead?",
                  "Goblin 2's blade comes down on Lambert's chest, and the blow is a terrible one.", "Lambert could be dead by nightfall.", "The goblin is dead.",
                  "Lambert kills the goblin.", "The orc standing over Lambert falls dead.", "The goblin beside Lambert is dead.", "Lambert watches as the wolf dies.",
                  "Lambert hits the goblin that staggers and dies.", "The thief killed Lambert's horse.", "Lambert swings and the wolf dies.", "Lambert's blade goes through the goblin, and the thing is dead before it lands.", "He is dead."):
            self.assertFalse(DY.told_dead(s, "Lambert"), s)

    def test_he_is_the_one_named_last(self):
        said = "The cleaver comes down on Lambert where he lies. By the rules he is dead, struck down with no roll."
        self.assertEqual(DY.cut(said, ["Lambert"]), ("The cleaver comes down on Lambert where he lies.", ["By the rules he is dead, struck down with no roll."]))
        other = "Lambert sags against Gundrik. He is dead."
        self.assertEqual(DY.cut(other, ["Lambert"], ["Gundrik Gimlisnev", "Lambert Georgroch"])[1], [])

    def test_the_night_s_reply(self):
        left, gone = DY.cut(NIGHT, ["Lambert (Tutorial)"])
        self.assertEqual(len(gone), 5)
        self.assertEqual(left, "Gundrik's throwing axe tumbles through the air and clatters down on the flagstones.\n\n"
                               "He lies still in the yard among the smoking scorch marks.\n\nBo, Gundrik's throw is done.")
        self.assertFalse(DY.asks(NIGHT))

    def test_what_asks(self):
        self.assertTrue(DY.asks(ASKED))
        self.assertTrue(DY.asks(DY.question("Lambert (Tutorial)", "Ansel")))
        self.assertFalse(DY.asks("> Do: fate Lambert, another day"))
        self.assertFalse(DY.asks("Lambert is dead unless Fate intervenes."))
        self.assertTrue(DY.asks("> Lambert has Fate points (4). Ansel, you may spend one to live through this, and the choice is yours."))    # 08:17:15
        self.assertTrue(DY.asks(ASKED, ("Lambert", "Ansel")))
        self.assertFalse(DY.asks(ASKED, ("Gundrik", "Bo")))

    def test_what_answers(self):
        for s in ("So be it.", "The second one.", "Let him die.", "I spend Fate on Die Another Day. Do I press anything?", "How did that miss, please!"):
            self.assertTrue(DY.answers(s, True), s)
        for s in ("Where is the button?", "Can I use Die Another Day?", "I have Fate. Where is the button?", "(Is the goblin dead?)", ""):
            self.assertFalse(DY.answers(s, True), s)
        for s in ("Is the goblin dead?", "Gundrik runs over, the goblin is dead!", "So be it."):
            self.assertFalse(DY.answers(s), s)


class Turns(Table):
    def death(self, line=DEATH):
        self.dm.add("roll", line)
        return f"[Roll made in Foundry] {line}"

    def prefix(self):
        return self.dm._take_prefix()

    def turn(self, *texts, **more):
        out = super().turn(*texts, **more)
        self.dm._dying_end(more.get("kind", "player"))
        return out

    def begin(self, prompt):
        """The seam of bridge_turns._turn: the prompt is read before the reply comes."""
        over, self.dm._over_turn = self.dm._over_turn, lambda p: (over(p), self.dm._dying_turn(p))
        self.addCleanup(lambda: setattr(self.dm, "_over_turn", over))
        return prompt

    def setUp(self):
        super().setUp()
        self.begin("")

    def test_nobody_is_told_dead_and_code_asks(self):                   # 07:59:28
        self.assertEqual(self.turn(NIGHT, kind="roll", prompt=self.death()), "spoke")
        said = self.told()[-1]
        self.assertNotIn("dead", said)
        self.assertNotIn("last moment", said)
        self.assertIn("Ansel, the choice is yours alone: Die Another Day", said)
        self.assertTrue(said.startswith("Gundrik's throwing axe"))
        top = self.prefix()
        self.assertIn("were NOT shown", top)
        self.assertNotIn("has NOT been asked", top)

    def test_the_dm_asks_and_the_wrong_words_go(self):                  # 08:05:49
        self.turn("Lambert is dead on the mud.\n\n" + ASKED + "\n\nWhat did Lambert's last moment look like to you, Ansel?", kind="roll", prompt=self.death())
        self.assertEqual(self.told()[-1], ASKED)

    def test_a_reply_held_back_has_asked_nobody(self):                  # 07:59:23
        out = self.turn("Gundrik, it is your turn. " + ASKED, kind="roll", prompt=self.death(),
                        meanwhile={0: [lambda: self.dm.say(STRUCK.replace("Lambert", "Gundrik"), "roll", blow=None)]})
        self.assertEqual(out, "overtaken")
        top = self.prefix()
        self.assertIn("Lambert's wound is Death, and Ansel has NOT been asked yet about Fate", top)
        self.turn(ASKED, kind="roll", prompt=top + "[Roll made in Foundry] Gundrik shot.")
        self.assertNotIn("has NOT been asked", self.prefix())

    def test_the_player_s_word_ends_it(self):
        self.turn(ASKED, kind="roll", prompt=self.death())
        self.dm.add("player", "[As Lambert] So be it.")
        self.turn("Lambert is dead. What did Lambert's last moment look like, Ansel?", prompt="[As Lambert] So be it.")
        self.assertIn("Lambert is dead.", self.told()[-1])
        self.assertEqual(self.dm.dying, {})

    def test_a_question_ends_nothing(self):                             # 08:26:05: "where is the button?"
        self.turn(ASKED, kind="roll", prompt=self.death())
        self.dm.add("player", "[As Lambert] Where is the button?")
        self.turn("There is none: say it in the chat. Lambert is dead.", prompt="[As Lambert] Where is the button?")
        self.assertEqual(self.told()[-1], "There is none: say it in the chat.")

    def test_two_deaths_in_one_turn_are_two_questions(self):
        two = DEATH + "\n" + DEATH.replace("Lambert", "Gundrik")
        self.turn(ASKED, kind="roll", prompt=self.death(two))
        self.assertEqual({k: d["asked"] for k, d in self.dm.dying.items()}, {"lambert": True, "gundrik": False})
        self.assertIn("Gundrik's wound is Death, and Bo has NOT been asked yet", self.prefix())

    def test_a_whisper_s_own_words_end_it_and_not_its_prompt(self):
        self.dm._dying_turn(self.death())
        self.dm.turn_whisper, self.dm.turn_private = "Lambert", "Where are my pistols?"
        self.dm._dying_turn(DEATH + "\nWhere are my pistols?")
        self.assertIn("lambert", self.dm.dying)
        self.dm.turn_private = "Die Another Day."
        self.dm._dying_turn("Die Another Day.")
        self.assertEqual(self.dm.dying, {})

    def test_another_player_s_word_does_not(self):
        self.turn(ASKED, kind="roll", prompt=self.death())
        self.dm.add("player", "[As Gundrik] I run to him!")
        self.turn("You run. Lambert is dead.", prompt="[As Gundrik] I run to him!")
        self.assertEqual(self.told()[-1], "You run.")

    def test_unasked_only_a_word_about_fate_ends_it(self):
        prompt = self.death()
        self.dm.add("player", "[As Lambert] Is that my horse?")
        self.dm._dying_turn(prompt)
        self.assertIn("lambert", self.dm.dying)
        self.dm.add("player", "[OOC chat] Ansel as Lambert: How did that miss, please!")
        self.dm._dying_turn("")
        self.assertEqual(self.dm.dying, {})

    def test_the_dm_s_own_line_carries_it_out(self):
        self.turn(ASKED, kind="roll", prompt=self.death())
        self.turn("> Do: fate Lambert (Tutorial), another day\n\nThe thieves leave him, sure that Lambert is dead.", kind="roll", prompt="x")
        self.assertIn("sure that Lambert is dead", self.told()[-1])

    def test_a_whisper_and_no_fate_left_are_left_alone(self):
        self.turn("Lambert is dead.", kind="roll", prompt=self.death(NO_FATE))
        self.assertEqual(self.told()[-1], "Lambert is dead.")

    def test_a_new_session_and_half_an_hour_forget_it(self):
        self.dm._dying_turn(self.death())
        self.dm._roll_forget()
        self.assertEqual(self.dm.dying, {})
        self.dm.dying = {"lambert": {"pc": "Lambert", "t": time.time() - DY.KEEP_S - 1, "asked": False}}
        self.dm._dying_turn("")
        self.assertEqual(self.dm.dying, {})


if __name__ == "__main__":
    unittest.main()
