# The system's round-end rules and four suspected bugs, tried in the sandbox

Research for ticket #67, part of map #60 ("let the system do every rule it can"). 2026-11-25.
Run on the PC with `dm-kit/build-test/foundry-automation/round-end-trial.mjs` (PC steps at commits
5395869 and a4befa3; the second redid parts A and D), in the Malus world: Foundry 14.370, WFRP4e 10.1.2, warhammer-lib 3.5.1.
Both GM logins were in (the hidden Claude login and Dustin's Gamemaster window), no players. Only
sandbox things were used: four Core "Human" tokens cast by the Scene Maker on the sandbox hub (The
Old Toll Inn), one sandbox copy (Gundrik (Tutorial)) for the XP card, and test encounters the trial
made and ended itself. A world backup came before each run, and the sandbox's own reset after.
Background: `system-outside-attacks.md` (#61). **(mine)** marks this researcher's reading of a fact.

## Answer

1. **Everything the system does at a round's end happens in the hidden Claude login**, which nobody
   watches. It is Foundry's active GM and the first GM in the user list
   (`world-settings-and-scripts.md`, section 5), so it posts the Bleeding, Poisoned and Ablaze cards
   and gets every NPC's Stunned and Fear dialog. Dustin's window got no card and no dialog.
2. **The cards do nothing by themselves, and a macro can press them.** Left unpressed, nobody lost
   a Wound. Pressed by code through the card's own handler, Bleeding, Poisoned and Ablaze cost 1, 1
   and 4 Wounds and the card showed the result, as a click does. It works only while the encounter
   is the one that window is viewing.
3. **Unanswered dialogs pile up and block the round.** One more Stunned dialog each round. While one
   is open, the rest of that window's round end waits: no Condition cards at all, and the next NPC's
   Fear dialog only after the Stunned one was answered. Ending the encounter closed nothing.
4. **Bug 7 is real:** two Fear reminders a round, one from each GM window.
5. **Bug 10 is real:** a `createToken` script ran twice for one token.
6. **Bug 1 is real:** the card never saves who took it, so with the card read fresh (as after a
   reload) the same character took the same 5 XP again: 100, 105, then 110.
7. **Bug 8 is real:** Deafened given while no encounter existed made every round end throw in the
   hidden login. Deafened never came off, and the countdown of the token after it in the order
   never ran (its Blinded stayed past its round).
8. **A duration in rounds does expire outside a fight.** With no encounter running, a 1-round and a
   6-second effect were both gone after one minute of game time. #61 read the opposite.
9. **Three findings #61 did not list.** The world holds an empty, active encounter with no scene,
   which every scene shows, and the hidden login views it unless told otherwise; the card's Apply and
   the Blinded and Deafened stamp both read the *viewed* encounter, so with that one viewed Apply
   throws and both Conditions come off a round early. And a real Fear (the extended test `/fear`
   gives) gets **no** Fear reminder: the reminder looks for a bare "fear" Condition on the actor, and
   a real Fear's effect sits on its item.

## The tokens and the windows

| Token | Linked | Owner-only scripts ran in | Used for |
| --- | --- | --- | --- |
| Trial Deafened | no | Claude | Deafened before any encounter (bug 8), the duration test |
| Trial Conditions | no | Claude | Bleeding, Poisoned and Ablaze (cards), then Stunned |
| Trial Reminder | no | Claude | a bare "fear" status (bug 7), Blinded, a 1-round effect |
| Trial Fear | no | Claude | a real Fear, as `/fear` makes it |
| Trial createToken | no | | bug 10 |

`game.users.activeGM` was Claude in every run, and the fight engine's own test call (which closes
dialogs in the table GM's window) answered from Dustin's Gamemaster window: our code and the system
pick different windows.

## 1. Round-end cards, and a macro in place of Apply (#67 question 1)

Encounter A: Trial Deafened, Trial Conditions, Trial Reminder, started, then moved a round at a time.
Run twice; the second time encounter A was made the viewed one first.

| Round end | Cards | Posted by | Wounds of Trial Conditions (second run) |
| --- | --- | --- | --- |
| 1 to 2 | Bleeding, Poisoned, Ablaze | Claude | 12, then pressed by code: 11, 10, 6 |
| 2 to 3 | the same three again | Claude | 6, left unpressed: 6 five seconds later |

- **Nothing happens until someone presses Apply.** Bleeding, Poisoned and Ablaze cost no Wound by
  themselves, round after round.
- **A macro can do what Apply does:** the message's own handler, called with the card's
  `conditionScript` action and its combatant and Condition ids (`message.onChatAction`). Bleeding:
  Wounds 12 to 11, the card now "Damage Applied : 1". Poisoned: 11 to 10, "Damage Applied : 1".
  Ablaze: 10 to 6, "Formula : 1d10 (7) + 1 - 1 Damage Applied : 4". Each card lost its button, no
  dialog opened, nothing threw.
- **Only while the encounter is the viewed one.** The handler finds the combatant in `game.combat`,
  the encounter that window is viewing (`documents/message.js:94`). In the first run the hidden login
  was viewing another encounter (next point), the handler threw (`Cannot read properties of
  undefined (reading 'actor')`), nobody lost a Wound and the card kept its button. A real click in a
  window viewing another encounter fails the same way.
- **An empty encounter with no scene is active in the world** (id `CQNrPg92hiP4t6fl`: no scene, not
  started, no combatants, no sandbox flag). With no scene it shows on every scene, and the hidden
  login kept viewing it: making a new encounter active (`activate()`) did not move the view, setting
  the tracker's viewed encounter did. Where it came from is not known. **(mine)** It is what
  `game.combat` answers there between fights, so it is also what stamped Blinded and Deafened in the
  first run (section 4). It is a world document outside the sandbox, so this trial left it alone.

## 2. Stunned and Fear dialogs (#67 question 1)

Encounter B: Trial Conditions (Bleeding, Poisoned, Ablaze, then Stunned) and Trial Fear (a real Fear,
made as `/fear` makes it: an extended test item, "Fear Extended Test (Trial source)").

| Moment | Dialogs open in the hidden login | Cards that round | Fear reminders |
| --- | --- | --- | --- |
| Round 1 to 2 | 1: Endurance Test - Stunned (Trial Conditions) | **0** | 0 |
| Round 2 to 3 | 2: the same, twice | **0** | 0 |
| The oldest answered by code | 2: the second Stunned, and now Cool Test - Fear (Trial Fear) | 0 | 0 |
| Encounter ended (deleted) | still 2 | | |
| Dustin's Gamemaster window, through the fight engine | 0 for every trial token | | |

- **They pile up:** one more Stunned dialog per round per Stunned NPC, all in the hidden login.
- **They block:** with a dialog open, that round's Bleeding, Poisoned and Ablaze cards never came
  (encounter A posted them every round), and Trial Fear's own round-end Fear test waited behind
  Trial Conditions' Stunned test until that was answered. That is the library awaiting each
  combatant's owner-only `endRound` scripts before the system's round-end pass
  (`lib:util/combat-helpers.js:91-112`).
- **Nothing closes them.** Ending the encounter left both open. The trial closed them by code; the
  scripts that opened them then wait for good, so the page wants a reload after.
- **Answering by code works:** the dialog's own submit rolled the test (Endurance 67 against 10, -5
  SL, an Impressive Failure, so Stunned stayed: "Failed to remove" the Condition).
- **A real Fear gets no reminder.** Neither window posted one in encounter B: the reminder looks for
  a "fear" Condition on the actor (`system/combat.js:313-327`), and a real Fear has its effect on the
  item. **(mine)** So the reminder only ever lists a bare "fear" status set by hand.

## 3. Bug 7: Fear reminders with two users (#67 question 3)

The bare "fear" status on Trial Reminder, encounter A: **2 reminders each round**, one posted by
Claude and one by Gamemaster, at rounds 2 and 3. **Confirmed**: every client posts it. With players
in, it would be one per logged-in user.

## 4. Bug 8: Deafened given before a combat (#67 question 2)

Deafened was given to Trial Deafened while `game.combat` answered null, as on a scene with no
encounter (the empty encounter above was hidden from that one call and put back after). The system
then wrote no round stamp: the effect had no `wfrp4e` flags at all. Encounter A's order came out
Trial Conditions, Trial Deafened, Trial Reminder. Trial Reminder's Blinded, given in round 1 with the
right encounter viewed, was stamped 1.

| Round end | In the hidden login | Deafened | Trial Reminder's Blinded (stamp 1) |
| --- | --- | --- | --- |
| 1 to 2 | `TypeError: Cannot read properties of undefined (reading 'roundReceived')` in `checkEndRoundConditions` | stays | stays (due at round 3) |
| 2 to 3 | the same error | stays | **stays: its countdown never ran** |

**Confirmed.** Every round end throws at the Deafened token, Deafened never comes off, and the
combatants after it in the order get no round-end pass: no countdown, and, by the code, no Bleeding,
Poisoned or Ablaze card either (here the card token came before it, so its cards still came). The
Fear reminder is a separate step and still came, twice a round.

**A countdown a round early (a finding of its own).** The stamp is `game.combat.round`
(`documents/actor.js:1140-1143`): the viewed encounter's round, not that of the encounter the token
is in. In the first run the empty encounter was viewed: Blinded given in round 1 of encounter A was
stamped 0, and both Blinded and Deafened came off at the first round end ("Removed a Deafened
Condition", "Removed a Blinded Condition"), after one round instead of two.

## 5. Bug 10: `createToken` twice (#67 question 4)

An unlinked token placed once, its actor carrying one effect with one `createToken` script (a page
counter): **the script ran 2 times.** Confirmed. No world actor has such a script today
(`world-settings-and-scripts.md`, section 8).

## 6. Bug 1: an XP card taken twice (#67 question 5)

A 5 XP card (`/exp` posts the same card), received for Gundrik (Tutorial) by the card's own Receive
action in the hidden login, the copy targeted on the canvas:

| Receive | XP | Saved on the card as received by | Error in the GM window |
| --- | --- | --- | --- |
| First | 100 to 105 | nobody (the page's own memory: 1) | `game.messages.get(...)?.updateReceived is not a function` |
| Second, same page | 105, unchanged | nobody | none |
| Third, the card read fresh from its saved data | **105 to 110** | nobody | the same error |

**Confirmed.** The error is #61's bug 1 as read: the update is called on the message, where it does
not exist. The card's saved list stays empty, so only the page's memory stops a second award, and a
page that loads the card again (a reload, another GM's window, tomorrow) awards it again. The fresh
read is the message's own reset to its saved data. A real reload of the hidden login was tried in the
first run and left that login out of the world (on Foundry's join page) until it was started again;
the trial's shared code now joins again by itself.

## 7. Durations outside an encounter (#67 question 6)

With no encounter running (the sandbox's idle encounter was viewed but not started), two effects on
Trial Deafened, then one minute of game time:

| Effect | Before | After 60 s of game time |
| --- | --- | --- |
| 1 round | shown as 6 seconds, 6 left | **gone** |
| 6 seconds | 6 seconds, 6 left | **gone** |

Foundry counts a rounds duration as 6 seconds a round on the game clock when no fight is running,
and the library then deletes the expired effect. In a fight, a 1-round effect given in round 1 was
gone at round 2. **So timed effects from spells and prayers do run out on the game clock between
fights** (our `pass` moves it), against #61's reading that they count only in a tracker.

## Noise in the hidden login

At round changes the hidden login logged "[World CLI for Foundry VTT] Bridge socket reported an
error". It changed nothing in the trial.

## What this means for #65 and #68 (mine)

- The round end needs a window someone answers, or our code doing it. Today the system's round end
  runs where nobody looks: NPC Bleeding, Poisoned and Ablaze only bite if pressed, and one Stunned or
  Fear NPC stalls the rest of the round's cards for good.
- Either the round end moves to Dustin's window (the active GM question in
  `world-settings-and-scripts.md`, section 5), or our code does it: press each card, or apply the
  Condition's rule itself, and answer or skip the NPC dialogs (the fight engine already rolls NPC
  tests by code).
- Pressing the cards by code works (section 1), so "who presses NPC cards" has a code answer, as
  long as the code views the fight's encounter first.
- Bugs 1, 7, 8 and 10 are confirmed. New: the empty, scene-less active encounter; the stamp and the
  Apply button reading the viewed encounter; no reminder for a real Fear.
