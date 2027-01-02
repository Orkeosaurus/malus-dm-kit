# What the fifth practice night broke (#202, #230 to #235)

Coded in the cloud 2027-01-02 on the coordinator's go (Dustin away; he can still move it): one build for all seven. His own yes before its PC test and before a sixth
practice night. Played 2027-01-02 (`2027-01-02_0757`; the transcript as the next nights' check text: `dm-kit/build-test/guide-room/report-night-2027-01-02.md`).
The builds before it: `second-night-slips.md`, `fourth-night-slips.md`. Thread "Fix what the second practice night broke".

**Goal:** the seven issues closed, or what is left of them only a practice night's to prove. **Out of scope:** new rules; a button for Fate (see "Dustin's question").

| Issue | What went wrong | As built |
| --- | --- | --- |
| #230 | A character at 0 Wounds was told dead before their player had chosen about Fate; once the reply that asked had been held back, and nobody asked | `dying.py`, `bridge_dying.py`: a Death in a DM turn's prompt opens the choice. Until the player has chosen (a question of theirs, or a line about something else, is no choice), a sentence that calls that character dead does not reach the table; where that leaves nothing that asks the player, code asks, each of them where two lie dying. A turn that ends with nobody asked says so word for word on the next prompt. Code's own line: "nobody has chosen yet" |
| #231 | The DM's words about a test that already waits made a second button; the loose roll was told and the real one stayed open | `offers.js` waitsFor, `tests.js` waitingTests, `panel.js`: a test on the owed list, or a rule's own open window ("Endurance Test - Clean Break"), is the one the words mean: one button, and it leads there; once that test is rolled the DM's words about it leave no button behind. A player's name stands for their character, so the button is in nobody else's window. Code's line says that the button is there |
| #232 | A sandbox reset left owed tests, open windows and live buttons of the old characters; they hit the next fight | `tests.js` onActorGone, dropSpace, voidCard; `sandbox.js`: a character deleted or made new shuts its windows with no answer and loses what it owed, the reset drops the rest, and a sandbox card from before it has dead buttons (a copy goes by its own mark). A Critical Wound taken off shuts the window of its own test. The reset ends the fights before it makes the copies new. `round-end.js`: a round end's test whose Condition is gone is shut. `mount.js`: a fall needs the mount under them |
| #233 | A foe hidden at the start was "???" on the tracker to the fight's end | New `masked.js`: the WFRP4e system's renaming is refused and the combatant is hidden instead, Foundry's own way, until its token is shown. Code's lines to the DM use its name; the players' tracker passes over it |
| #234 | Two pieces of news in one second: the same turn played twice | `bridge_turns.py` _next: in a fight, a roll or table event waits one second (`breath_seconds`) and goes with what came meanwhile. `bridge_overtaken.py` _still_playing: a turn that begins while the last reply's fight lines still play is told which (the table's window says on `/hand-state` up to which reply it has played them) |
| #235, 1 | A Fumble that Fortune took back still cost the next Round | `fight-oops.js`: one Oops! for one Fumble, known by its card; a reroll in its place takes back what code kept, and the DM and the table hear it |
| #235, 2 | "hitting 1 random ally in range" was lost | Code's line gives the die line, the damage line and what holds with nobody in range (`fight-words.js` allyText); the button for the die stands until it is rolled (`offers.js` keepRolls) |
| #235, 3 | A Stunned character attacked | Any attack of a Stunned player's character is stopped before its dice, as a second one is (`fight-chain.js` ownSecond) |
| #235, 4 | A dead button for "Stealth" of two kinds | It is not drawn; the DM's new line brings the right one |
| #235, 5 | "At 0 Wounds he can't act" | Code's line for a character at 0 Wounds says what they still can, unless they are Stunned, Unconscious or dead |
| #235, 6 | "Next: Lambert's turn" while he lay Unconscious | The line says that nobody waits for that turn, one turn ahead too, and a turn code ends goes on past one who can do nothing with theirs (`rounds-engine.js` IDLE, `fight-table.js` afterBlow, `hands.js` laidOut); a player who is only away keeps the turn, since a window loaded again is away for a moment |
| #235, 7 | The night's own checks | A binned map's tokens are nobody's; the five fight parts count over a conversation; a fight that a round counter turns into is seen; "taken as it fell" quotes the words that used the roll; the window's errors keep their time and eight lines of their trace |
| #202 | The DM's notes to itself, five in new words | `working_notes.py`: a start announced before a tool call, the DM's books on a blow ("... has been told already", "..., so I'm leaving it"), the open round counter. Run over all five nights' text: three more sentences go, all of the same kind |

**Readings taken.**
- #234: one second, only in a fight and only for rolls and table events; a typed line, a whisper and the fight desk wait for nothing new. It is a setting Dustin can change.
- #235, 5: "one step easier" on the next test is the guide's own line for a critical success, and the first of the night's two was one. The second was an Impressive Success,
  where the book leaves the extra to the GM. Nothing built.
- #235, 2: the book's last Oops! row (Core p. 160, 91-00) ends "If that's not possible, you somehow hit yourself in the face and gain a Stunned Condition". "Hit yourself" is read as the same
  hit, at the same SL, on the one who rolled it: code's line gives the DM that damage line with the Stunned Condition.
- #232: a test for Infection or Festering that stands open when the wound is treated in the same fight still stands: the exposure was in the fight.
- #235, 7: "reading 'system'" in `WeaponTest.computeTargetNumber` is the system's own: it reads a card's weapon again each time it draws the card, and the pistol had burst and was off
  the sheet. Our code guards every such reading (`card-test.js`, #194). Nothing built; the next night's longer trace will say if it is anything else.

**Dustin's question (card of 2027-01-02, open):** two buttons on the death note, "Die Another Day" and "How Did That Miss?", that only tell the DM the choice. He ruled Fate buttons out on
2026-12-04, so they wait for his word. Yes: the two go on the note (`options.js`, `options-engine.js` FATE) and say the choice for the player. No: the note shows the words to type.

**Touches:** bridge.py, bridge_dying.py (new), bridge_overtaken.py, bridge_prompt.py, bridge_reader.py, bridge_rolls.py, bridge_routes.py, bridge_say.py, bridge_turns.py, dying.py (new),
gather.py, gather-config.json, overtaken.py, practice_checks.py, working_notes.py; sandbox.js, practice/windows.mjs; combat.js, fight.js, fight-blast.js, fight-chain.js, fight-finish.js, fight-harm.js,
fight-oops.js, fight-run.js, fight-settle.js, fight-table.js, fight-test.js, fight-words.js, hand.js, hands.js, hands-engine.js, masked.js (new), mount.js, narrator.js, offers.js,
oops-engine.js, panel.js, practice.js, practice-engine.js, round-end.js, rounds-engine.js, tests.js, tests-engine.js; no guide line.
The sign-in warning's branch (claude/project-thread-q93jv5) changes bridge_turns.py, bridge_reader.py `_deliver`, fight.js BUILD, fight-words.js and fight-run.js too: whoever comes second settles it.

**The PC step** (on Dustin's own yes, at its turn in the PC line; about 35 minutes, a guess; Foundry open at the login page, nobody in the game):

1. Take the push in, deploy, `reload-gm.mjs --if-stale` (docs/agents/pc-step.md); both sound switches off if they are on; restart the bridge
   (`node dm-kit/build-test/resume-rule/restart-bridge.mjs`), since its Python changed.
2. Look at the owed list before the first test, and that no fight of Dustin's own stands in the sandbox (then `--keep` on every test, and his word before the part "reset").
3. `node dm-kit/build-test/fifth-night/test-fifth-night.mjs`: all of it passes. One part again: `--only <part> --keep`.
4. What is shared still holds: `node dm-kit/build-test/fourth-night/test-fourth-night.mjs`, `node dm-kit/build-test/third-night/test-third-night.mjs`,
   `node dm-kit/build-test/second-night/test-second-night.mjs`, `node dm-kit/build-test/tests-by-code/test-tests-b2.mjs`, `node dm-kit/build-test/blows/test-blows.mjs`,
   `node dm-kit/build-test/open-tests/test-open-tests.mjs`.
5. `python -m unittest discover -s dm-kit/panel -p "test_*.py"`, as one suite; the sound switches on again when it is the line's last test.

**Owed to a sixth practice night** (his own yes): #230, #202, #231 and #234 with the DM in the loop, and the night's own checks (#235, 7).
