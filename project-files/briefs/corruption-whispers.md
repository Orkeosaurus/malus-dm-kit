# Brief: Corruption whispers (something starts to talk to one player)

Status: **DRAFT, DO NOT BUILD.** Written on the recommended answers of round 1 (asked 2026-12-30 11:50 PM ET), which Dustin has not
answered yet. Thread: "File new Foundry ideas" (on Opus 5.6, not Fable).
Spec issue: #187. Needs #164 (live since 2026-12-30).

## Goal

As a character's Corruption climbs, that player alone gets private messages from something that is not the character.

## Decisions (round 1, questions 7 and 8; recommended, open)

1. It starts at half of what the character can bear (Willpower Bonus plus Toughness Bonus), then comes more often. The step is a table rule; the book gives none.
2. A voice from outside, never the character's own thoughts, wants or feelings (Rule Zero).
3. Mostly mood. The book's Dark Whispers bargain (Core p. 183) at most once a session, with its price said plainly.

## The design

- **Code decides when, the DM writes what.** At half: about one a session. At three quarters: two. At the limit or past it: three. Only at a quiet moment: no fight, no test
  waiting, no whisper open with that player.
- **The nudge** is one line in the DM's digest: `Something may whisper to <PC> now (Corruption 4 of 7): one or two sentences, a voice outside them.` The DM answers with
  its private line as it does today, so no extra DM turn is spent; no line, no whisper, and code asks again later.
- **Who speaks** fits how the points came (warpstone, a daemon, dark magic, a rage): code names the last cause; the DM keeps one voice for each character in its notes.
- **The bargain**: `[whisper ... bargain]` carries the act and "you lose 1 Corruption point", with two buttons for the player, take it or refuse. Taken: code takes the point off
  and tells the DM; the player plays the act. Refused: nothing at all happens, and no pressure follows.
- **The look**: its own quiet style in the player's window, no sender's name. A player can turn it off ("no whispers for my character"); the book's own rules lines stay.
- **Secrets**: the Gamemaster window folds it away like any whisper, and the action log a player sees never shows it.
- Rule Zero's checker reads these lines too: "you feel", "you want" and the like are cut.

## Out of scope

A voice in sound. NPCs' Corruption (not tracked). New rules for mutation.

## What it touches

New `dark-voice.js`; `corruption.js`, `private.js`, `whispers.js`, `rule_zero.py`, `guide/corruption/exposure.md`. The guide itself: nothing.

## How to check it worked

- Cloud: when it may come and when never, the once-a-session bargain, the cut words, nothing in another player's feed.
- PC, sandbox: a sandbox copy at half its limit, one real DM turn; the message reads as something outside; the bargain taken and refused, the count right after each.
