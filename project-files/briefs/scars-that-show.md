# Brief: scars that show (a lost eye, a hand, a mutation on the portrait and token)

Status: **READY TO BUILD.** Dustin took every recommended answer of round 1 on 2027-01-01 3:35 AM ET ("recc"): don't re-ask.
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
