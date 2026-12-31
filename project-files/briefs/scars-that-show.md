# Brief: scars that show (a lost eye, a hand, a mutation on the portrait and token)

Status: **DRAFT, DO NOT BUILD.** Written on the recommended answers of round 1 (asked 2026-12-30 11:50 PM ET), which Dustin has not
answered yet. Thread: "File new Foundry ideas" (on Opus 5.6, not Fable).
Spec issue: #181.

## Goal

When a Critical Wound takes a part that can be seen, or a mutation shows, the character's portrait and token change to match.

## Decisions (round 1, questions 1 and 2; recommended, open)

1. Dustin makes the new picture in ChatGPT, from a prompt written off the sheet. Code swaps it in and keeps the old one.
2. An eye, ear, nose, arm, hand or leg shows. A mutation shows only once its player says it is out in the open.
3. Player characters first. A recurring NPC can use the same swap by hand; hirelings are left out.

## The design

- **It is noticed by code**: `sick.js` (the amputation stays on the sheet) and `fallen.js` (a mutation taken). A scar is **owed** and stands on the actor with its
  part, side and cause.
- **The prompt**: a tool in the repo reads the sheet's words (species, career, gear, the picture's own description) and writes the whole prompt in the woodcut
  style, one for the portrait and one for the token, with "change only this". It goes to Dustin as text to copy, in the thread that asks for it.
- **The swap**: the new files go to the PC (never the repo) and `scar {who, portrait, token}` puts them on: the sheet, the prototype token, every token of theirs on
  every map, in one go, keeping the old paths on the actor.
- **Until the picture is there** nothing changes on the token, and the player sees one line on their own Conditions strip ("lost: left eye").
- **Taking it off**: when the wound is undone, on a sandbox reset, or by `scar {op: "undo"}`, the kept picture goes back.
- **A mutation**: the player's card gets "it shows" / "I hide it", which they can change later. Hidden: no scar owed, and nobody is told but the DM.
- **An aid** (eye patch, false eye, hook, Core p. 308) is a further picture, asked for the same way, never needed.
- The fallen (#82) hand on the picture they wear. Inhuman Beauty (Core p. 184) does not scar.

## Out of scope

Pieces laid over the token by code. Fingers, toes, teeth and the tongue (they stay on the sheet). Art made by Claude.

## What it touches

New `scars.js`; `sick.js`, `fallen.js`, `looks.js` (it must keep leaving PC tokens alone), `set-token-art.js`, `sandbox.js` (the reset), a tool `tools/scar-prompt.mjs`.

## How to check it worked

- Cloud: which injuries owe a scar, the swap and its undo over several scenes, a hidden mutation told to no one.
- PC, sandbox: a sandbox copy loses an eye; a stand-in picture goes on everywhere and comes off with the reset; the real characters' pictures are the same before and after.
