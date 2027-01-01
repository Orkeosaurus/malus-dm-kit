# Brief: Corruption whispers (something starts to talk to one player)

Status: **READY TO BUILD.** Dustin took every recommended answer of round 1 on 2027-01-01 3:35 AM ET ("recc"): don't re-ask.
One build, the seventh of the eight; the order is in `holy-days.md`.
Design thread: "File new Foundry ideas" (on Opus 5.6, not Fable). Checked against main on 2027-01-01.
Spec issue: #187. Needs #164 (live since 2026-12-30).

## Goal

As a character's Corruption climbs, that player alone gets private messages from something that is not the character.

## Decisions (round 1, questions 7 and 8)

1. It starts at half of what the character can bear (Willpower Bonus plus Toughness Bonus), then comes more often. The step is a table rule; the book gives none.
2. A voice from outside, never the character's own thoughts, wants or feelings (Rule Zero).
3. Mostly mood. The book's Dark Whispers bargain (Core p. 183) at most once a session, with its price said plainly.

## The design

- **Code decides when, the DM writes what.** At half: about one a session. At three quarters: two. At the limit or past it: three. Only at a quiet moment: no fight, no test
  waiting, no whisper open with that player. A session is counted as the spotlight moments count one (`spotlight.py`).
- **The nudge** is one line on the DM's next prompt, by the route `corruption.js` has (`tell`, which costs no turn): `Something may whisper to <PC> now (Corruption 4 of 7): one or two sentences, a voice outside them.` The DM answers with
  its private line as it does today, so no extra DM turn is spent; no line, no whisper, and code asks again later.
- **Who speaks** fits how the points came (warpstone, a daemon, dark magic, a rage): code names the last cause; the DM keeps one voice for each character in its notes.
- **The bargain**: the whisper's last line is `Bargain: <the act>`. Code takes that line out and shows the act, "you lose 1 Corruption point" and two buttons, take it or
  refuse. The `[whisper <PC>]` head stays as it is: `bridge.py`, `roll_desk.py`, `blows.py` and `opening.py` all read it. A second one in a session is told to the DM as refused by code, and the whisper goes without it. Taken: code takes the point off
  and tells the DM; the player plays the act. Refused: nothing at all happens, and no pressure follows.
- **The look**: its own quiet style in the player's window, no sender's name. A player can turn it off ("no whispers for my character"); the book's own rules lines stay.
- **Secrets**: the Gamemaster window folds it away like any whisper, and the action log a player sees never shows it.
- Rule Zero's checker reads these lines too: "you feel", "you want" and the like are cut.

## Out of scope

A voice in sound. NPCs' Corruption (not tracked). New rules for mutation.

## What it touches

New `dark-voice.js` and `dark_voice.py` (when it may come, the session's count); `corruption.js`, `whispers.js`, `bridge_whispers.py`, `bridge_rule_zero.py`, `rule_zero.py`,
`guide/corruption/exposure.md` (its Dark Whispers line changes to the new form). The guide itself: nothing. Shared, one build at a time: `bridge.py`, if it needs a line there.
Lines 12 and 21 of the PC line change `rule_zero.py`: merge main before the PC test.

## How to check it worked

- Cloud: when it may come and when never, the once-a-session bargain, the cut words, nothing in another player's feed.
- PC, sandbox: a sandbox copy at half its limit, one real DM turn; the message reads as something outside; the bargain taken and refused, the count right after each.
