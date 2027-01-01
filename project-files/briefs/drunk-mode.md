# Brief: drunk mode (the book's drinking by code, and a map that sways)

Status: **LIVE, PASSED on the PC 2027-01-01 about 5:48 AM ET.** Dustin took every recommended answer of round 1 on 2027-01-01 3:35 AM ET ("recc"): don't re-ask.
One build, the second of the eight; the order is in `holy-days.md`.
Design thread: "File new Foundry ideas" (on Opus 5.6, not Fable). Checked against main on 2027-01-01.
Spec issue: #182.
PC test: `dm-kit/build-test/drunk-mode/test-drunk.mjs`, 56 of 56 (his card "Yes, at its turn in the line"). His look at a sandbox night is owed.

## Goal

A character who drinks too much is drunk by the book, and their player sees it: their own map sways and their lines come out slurred.
Dustin, 2026-12-30: "2, with an option to turn it off".

## Decisions (round 1, questions 3 and 4)

1. The off switch is each player's, for their own screen.
2. Code runs the book's rules too: the Tests, the penalties, Stinking Drunk, sobering up, the hangover.
3. Only the map sways. Chat, buttons and sheets stay still.
4. Slurring is only how the line looks in the chat. The DM, the action log and the voice get it as typed.

## The book (Core p. 121)

A Consume Alcohol Test after each drink, by its strength. Each failed Test: -10 to WS, BS, Ag, Dex and Int, -30 at most. Failed Tests equal to the
Toughness Bonus: Stinking Drunk, a 1d10 on its table. After an hour without a drink a Challenging (+0) Test: it wears off in 10 minus SL
hours; then one for the hangover, Fatigued for 5 minus SL hours that nothing takes off sooner.

## The design

- **The start is a line of the DM's**, on the player's word that they drink: `> Do: drink <PC>, ale` (`strong`, `weak` or a difficulty where the
  book gives none for that drink: the DM names it). Never code by itself, never the DM for a PC (Rule Zero).
- **The Test** opens in the player's own window as Corruption's does (`corruption.js`, the owed test); an NPC's is rolled in the open.
- **The state** is on the actor (`flags.world.malusDrunk`: failed Tests, last drink, wears off at, hangover until). The penalties are one effect on the
  sheet that code sets and takes off. First step: read `game.wfrp4e.config.systemEffects` in the sandbox for the system's own drink effects; if they are
  there, use them as `food.js` (`addEffect`) and `sail.js` (`EFFECT_OF`) use theirs, and never beside one of our own.
- **Stinking Drunk**: the player's die on the core table (it is in the world). Its results are told to player and DM; what they do is the player's.
  The result where a Turn has a Move or an Action goes in the turn sheet.
- **The hours** are the DM Helper's `pass` (as `sick.js`): the sobering Test falls due after the hour, the hangover after that.
- **The sway**: a slow, small turn and drift of the canvas stage on that player's screen, by degree (1, 2, 3 failed Tests, Stinking Drunk). It
  never moves tokens, clicks land where they look, and it rests while the player drags, aims or picks a spot. It stops by itself when sober, dead,
  or on another map. In the Gamemaster window: only while its character is the one played there.
- **The slur**: done when the line is drawn (`renderChatMessageHTML`), never stored. Not table talk, whispers, commands, emotes or numbers.
- **The switch**: "Sway and slur when my character is drunk", a client setting beside "Shake my screen ..." (`effects.js`), on by default, and one button on the drunk player's own note.

## Out of scope

Poison, drugs and other things that change the mind. A drink's price and buying it (the shop does it). A sway for anyone else watching.

## What it touches

New `drunk.js`, `drunk-engine.js`; `do.js`, `do_lines.py`, `do.json`, `dm-helper.js` (pass), `effects.js` (the switch's place), `tests.js` (`giveTest`,
`onResult`), the turn sheet's own file, a new guide part `guide/rules/drinking.md`. The guide: one look-up line. Shared, one build at a time: `do.json`,
`dm-helper.js`, `dm-kit/CLAUDE.md`. Line 12 of the PC line changes `tests.js`: merge main before the PC test.

## How to check it worked

- Cloud: the counts, the caps, the hours, the table's trigger, the slur (names and numbers whole), each refusal.
- PC, sandbox: a PC drinks until Stinking Drunk with the dice set; a throwaway player window's stage moves and stops, another's does not; the stored
  chat line and the DM's prompt hold the typed words; the switch off stops it at once; ten hours of `pass` leave a clean sheet.

## What the build settled

- **Weak and strong.** The book gives no number for a drink's strength. This table reads weak as Average (+20) and
  strong as Difficult (-10); the DM can also name a difficulty. Bugman's XXXXXX counts as four mugs (Core p. 302).
- **Nothing stops `pass`.** A Test that falls due in the middle of a long pass is owed with its own hour and worked out
  from that hour however late it is rolled. An NPC's is rolled at once; an away player's waits until they are back.
- **A hand on the calendar** is caught by `drunk.js` itself, so the DM Helper's `tick` needed no change.
- **The hangover's Fatigued** cannot be taken off before its hours are up, by the sheet, the token or a macro; any other
  Fatigued on top of it can.
- **A mistake** is put right with `> Do: drink <PC>, sober`; a potion or spell that takes the system's own effect off
  leaves them sober.
- **The switch** also decides how others' slurred lines look on that screen: off, every line reads as typed.
- **A Fortune reroll** of a drinking Test is put right by code, an earlier drink's too: the failure it gave goes, with the
  Stinking Drunk it brought.
- **The speech bubble** over the token, and the line at the bottom of the screen, read slurred like the chat, by the same switch
  (`drawnText` in `drunk-view.js`, asked by `bubbles.js`). The brief did not name them, and the first build left them plain; Claude's
  choice while Dustin was away, 2027-01-01, his to turn round. Coded on `claude/project-thread-d7bscr`, not on `main` and not tested
  on the PC yet: steps 4 and 5 of `test-drunk.mjs`, then `dm-kit/build-test/bubbles/test-bubbles.mjs`.
