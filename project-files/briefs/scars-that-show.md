# Brief: scars that show (a lost eye, a hand, a mutation on the portrait and token)

Status: **LIVE, PASSED on the PC 2027-01-01 about 6:11 AM ET** (19 checks, 0 failed; "As built" below). Dustin took every recommended answer of round 1 on 2027-01-01 3:35 AM ET ("recc"): don't re-ask.
One build, the sixth of the eight; the order is in `holy-days.md`.
Design thread: "File new Foundry ideas" (on Opus 5.6, not Fable). Checked against main on 2027-01-01.
Spec issue: #181.

## Goal

When a Critical Wound takes a part that can be seen, or a mutation shows, the character's portrait and token change to match.

## Decisions (round 1, questions 1 and 2)

1. Dustin makes the new picture in ChatGPT, from a prompt written off the sheet. Code swaps it in and keeps the old one.
2. An eye, ear, nose, arm, hand or leg shows. A mutation shows only once its player says it is out in the open.
3. Player characters first. A recurring NPC can use the same swap by hand; hirelings are left out.

## The design

- **It is noticed by code**: `sick.js` (the amputation stays on the sheet) and `fallen.js` (a mutation taken). A scar is **owed** and stands on the actor with its
  part, side and cause.
- **The tool** is `MalusScars` in the table's window (`prompt`, `wear`, `undo`, `list`), run from a PC step. It is not the DM's.
- **The prompt**: `prompt(who)` reads the sheet (species, career, gear, the scar) and writes the whole prompt in the woodcut style, one for the
  portrait and one for the token, with "change only this". Dustin gets it as text to copy, and gives ChatGPT the old picture with it.
- **The swap**: he sends the new pictures in a thread; its PC step copies them to Foundry's `Data` (never the repo, as with the ship pictures) and
  `wear(who, portrait, token)` puts them on: the sheet, the prototype token, every token of theirs on
  every map, in one go, keeping the old paths on the actor.
- **Until the picture is there** nothing changes on the token, and the player sees one line on their own Conditions strip ("lost: left eye").
- **Taking it off**: when the wound is undone, on a sandbox reset, or by `undo(who)`, the kept picture goes back.
- **A mutation**: the player's card gets "it shows" / "I hide it", which they can change later. Hidden: no scar owed, and nobody is told but the DM.
- **An aid** (eye patch, false eye, hook, Core p. 308) is a further picture, asked for the same way, never needed.
- The fallen (#82) hand on the picture they wear. Inhuman Beauty (Core p. 184) does not scar.

## Out of scope

Pieces laid over the token by code. Fingers, toes, teeth and the tongue (they stay on the sheet). Art made by Claude.

## What it touches

New `scars.js` and `scars-engine.js` (which injury shows, the prompt); `sick.js`, `fallen.js` (the card's two buttons), `looks.js` (read only: it must keep leaving
PC tokens alone), `sandbox.js` (the reset), `guide/rules/injuries.md` (one line: the DM never describes a picture that is not there yet). The guide itself: nothing. Line 12
of the PC line changes `sick.js`: merge main before the PC test.

## How to check it worked

- Cloud: which injuries owe a scar, the swap and its undo over several scenes, a hidden mutation told to no one.
- PC, sandbox: a sandbox copy loses an eye; a stand-in picture goes on everywhere and comes off with the reset; the real characters' pictures are the same before and after.

## As built (2027-01-01, thread "Build scars that show", on Opus 5.6)

How a later thread uses it: `docs/agents/scar-pictures.md`. The PC tool is `dm-kit/build-test/scars/scar-pictures.mjs`, the PC test
`test-scars.mjs` beside it. What the brief left open, and how it was read:

- **`sick.js` is not changed.** `scars.js` reads the items on the sheet when one comes, goes or changes, so the system's own Critical, the DM
  and an undo are all seen the same way.
- **A foot is not in the list** (an eye, ear, nose, arm, hand or leg), so a lost foot owes nothing.
- **The side** comes off the sheet: as the injury lands, the system asks "Left Eye or Right Eye?" in the window that puts the wound on, the
  player's own when they are in (read off WFRP4e 10.1.2 on the PC, 2027-01-01). Closed unanswered it says no side, and the prompt then says to
  ask the player.
- **Inhuman Beauty**: the lost part is still gone in the picture, and the prompt asks for smooth skin with no scar.
- **The two buttons** are for a mutation of the body. One of the mind has nothing to show. Only the character's own player sees them, and
  until they press, no scar is owed. A mutation that came without the card has them under its player's private warning.
- **"Nobody is told but the DM"** holds in the story. The card and its roll are open chat since #82, so the other players have read what was
  rolled; the DM is told that their characters have not.
- **There was no Conditions strip**, so the line is a small one of its own under the food line, on that player's screen only, and goes once
  the picture is there.
- **A wound undone** puts on the kept picture that fits the scars still there: the one before it, or the first. A picture taken off with
  `undo` is never put back by itself.
- **A player character with nothing to show** is refused by `wear`: nothing would ever take that picture off again, and a mutation just
  hidden would be shown.
- **The pictures reach the PC by his own download there**, as the ship pictures did: a thread has no way to carry them over.
- **The sandbox's reset** also gives a copy's tokens the real character's new pictures, and a map the Scene Maker makes again has no old face.

## The PC test (2027-01-01, on Dustin's card "Yes, at its turn in the line")

On main as 5af043d; no game file was mended after it. The first run stopped at check 2: the system's "Left Eye or Right Eye?" window had
nobody to answer it on the hidden login. The test answers it now (7d70ba0), and the second run passed all 19 checks: a real Critical Wound
(Devastated Eye) put the lost eye on a sandbox copy with its side and its cause, the stand-in went on the sheet, the prototype token and 38
tokens, came off again by hand and by the reset, and no other actor's picture changed. The mutation it hid and showed was the first in the
list, not one that is plain to see on a body; code treats every mutation of the body the same.

**Not seen in Foundry:** the player's own line and the two buttons, which need a player's window (`project-files/playtest/sandbox-night.md`, stop 5
beside Corruption), and a real picture from ChatGPT.
**Found on the way, not this build's:** the same window opens on the hidden login when code puts such a wound on an NPC, or on a character whose
player is not in, and waits there unanswered. Filed as #207.
