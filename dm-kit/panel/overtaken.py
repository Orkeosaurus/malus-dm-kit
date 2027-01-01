"""The DM's reply that the news overtook (2026-12-31, issue #201; brief project-files/briefs/second-night-slips.md).

A turn takes the DM 5 to 10 seconds, and what comes in meanwhile waits for the next one. So it told a player that his roll was
still open six seconds after he had rolled it, put Surprised on somebody whose Fortune had just won the contest, and
started a fight again that was running. bridge_overtaken.py does three things about it, and this module says when:

- a result of a test that names several players waits a few seconds for the others, so one reply answers them all
  (gather-config.json roll_wait_seconds; where the roll desk has the test, its own longer wait stands);
- a reply is not shown when such a result, a reroll, or the word that a fight has begun came in while it was written, and
  the reply could be wrong for it. That news has the DM's next turn anyway: the DM is told that nothing of this one was
  read, and answers from what is so now. The table waits a few seconds more and reads no wrong word;
- after its own "> Combat: start" the rest of that reply waits a moment for the fight to be there.

Pure: test_overtaken.py. Generic: no campaign, PC or player is named here.
"""
import re

START_WAIT = 10          # seconds after a shown "> Combat: start" that the rest of the reply waits for the fight
KEEP = 40                # results of asked tests remembered, to know one in the inbox
RUNNING = re.compile(r"^\s*Combat (?:started|was already running)\b")      # combat.js's word for a "> Combat: start"

_ROLL = r"(?:rolls?|rerolls?|tests?|results?|dice)"
_OPEN = (r"(?:still|yet to|waits?|waiting|owed|owes?|open|outstanding|missing|once|until|has ?n[o'’]t|have ?n[o'’]t|has not|have not"
         r"|did ?n[o'’]t|did not|never|no)")
WAITS = re.compile(rf"\b{_OPEN}\b[^.!?\n]{{0,60}}\b{_ROLL}\b|\b{_ROLL}\b[^.!?\n]{{0,60}}\b{_OPEN}\b"
                   rf"|\broll (?:it|that|this|them|again|your|for)\b", re.I)


def speaks_of_rolls(text):
    """The reply says that a roll is owed, open or not there, or asks for one."""
    return bool(WAITS.search(str(text or "")))


def wrong_now(text, start=False, results=(), about=False):
    """Why a reply is overtaken, or None. start: a fight has begun since its turn began; results: the asked tests' results that
    came in meanwhile; about: the turn itself answers a result of those tests (another player's, or the roll before a reroll)."""
    if start:
        return "the fight has begun"
    if results and (about or speaks_of_rolls(text)):
        return "a roll it asked for came in"
    return None


def note(why, shown=False):
    """The line on top of the DM's next prompt."""
    what = "What you wrote after your first words, which the table has read," if shown else "Your last reply"
    return (f"[{what} was NOT shown: while you wrote it, {why}, and that is below. Nobody has read it, and none of its \"> \" "
            "lines ran; what you did with your tools stands. Answer now from what is so now, and say again only what is still "
            "true. Do not tell the table about this.]")
