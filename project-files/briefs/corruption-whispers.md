# Brief: Corruption whispers (something starts to talk to one player)

Status: **LIVE, PASSED on the PC 2027-01-01 about 6:36 AM ET**, second run (28 checks, 0 failed; "As built" below). Dustin took every recommended answer of round 1 on 2027-01-01 3:35 AM ET ("recc"): don't re-ask.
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

## As built (2027-01-01, thread "Build Corruption whispers", on Opus 5.6, not Fable)

What the brief left open, settled in the build:

- **The times** (`dark_voice.py`): the first one 20 minutes into the session at the earliest, 40 minutes between two to the same character, and 15 minutes before code asks again
  when the DM wrote none. One character at a time: the one with the fewest so far, then the one worse off. "A whisper open with that player" is one either way in the last 5 minutes, or
  a bargain not answered yet.
- **Only when asked, and only if it is still quiet**: the DM's answer stands for 30 minutes after code's line, and code looks at the moment again when it comes: a fight, a test waiting
  (any player's, or one the same reply calls), a private talk or an open bargain stop it. A voice that is not sent is told to the DM with the reason.
- **"Voice:"**: the DM starts the whisper's words with `Voice:`, so code can tell it from an ordinary private note. A `Bargain:` line alone marks it too. An answer
  without the mark goes out as an ordinary note, and the DM is told how to write it.
- **Once a session** is counted for each character, not for the table.
- **The cut words**: `rule_zero.outside()` cuts by pattern first (it costs nothing and always runs), then the Rule Zero check reads the rest as it does any whisper. What is
  truly asked ("do you want it?") or an "if" stays; "you want it, don't you?" goes. The bargain's act gets the patterns alone: an act is what the character would do, which is what
  that check cuts, and here it is the player's to take or refuse.
- **What the DM hears** of a bargain's answer waits for the DM's own prompt (`POST /dark-voice`, not `/round-end`): the fight desk would use the line up in a fight.
- **No sound at all**: the DM's voice never reads it ("a voice in sound" is out of scope).
- **An offer nobody answers** is gone after 6 hours. The bargain's state is the character's flag `world.darkBargain`; the player's own window writes the point and the answer in one update.
- **The last cause** is the source of the last failed Corruption test; after a Dark Deal or the DM's own sheet line it is unknown, and the line leaves it out.
- **The off switch**: a link under each whisper, and "No whispers for my character" in the game settings. `"dark_voice": false` in `watch-config.json` switches the whole thing off.
- **PC test**: `node dm-kit/build-test/dark-voice/test-dark-voice.mjs` (sandbox, two or three DM turns, about 6 minutes; a guess).

**What the first PC run found (2027-01-01, f708cd5)**, every check passed but one: asked twice, the DM wrote no whisper.
- The line ended "Or leave it: nothing comes", and the DM left it. It now says to write the whisper with that answer, and to leave it out only when the answer starts a fight or calls a test.
- The first of the two prompts also asked for a private catch-up for the player who had just joined. Such a prompt leaves the whisper to the next one now (before, the catch-up was
  also taken for a whisper without its mark).
- `test-corruption.mjs` check 7 knows the Cool test for a hit while fleeing (#153).

**The second PC run (9edf66d) passed**: 28 of 28, and `test-corruption.mjs` 63 of 63. Asked once, the sandbox DM wrote "The dark listens back, dwarf, and it is patient." It offered
no bargain of its own: taking and refusing one are proven with planted whispers only.
