---
name: scars-build
description: "Scars that show #181: cloud-done, how it works, what its PC test still has to prove"
metadata:
  type: project
---

Thread "Build scars that show" `cmsg_01KARzM13gEMfH6PzGapfBBVGBvERRALtn2sXYkzLVXupv`, on Opus 5.6 (not Fable). Brief
briefs/scars-that-show.md (his "recc" 1-1, don't re-ask; "As built" in it has every reading). Design: [[ideas-design]].

**State: CLOUD-DONE 1-1 on branch claude/project-thread-7xz1yz (66425ac), NOT on main.** Main was merged in as of 7dab1d9; line 12 (rules
slips) changes sick.js, so merge main again before the PC test. PC test on HIS YES only (a card in the thread 1-1), at its place in the PC line.

**PC test:** `node dm-kit/build-test/scars/test-scars.mjs` (`--cleanup` after a stop). Sandbox only, no player in; it resets the sandbox three
times and backs the world up itself. Foundry icons stand in for the pictures.
Only the PC can prove: a real Critical Wound's own script puts the lost eye on and its name is kept as the cause; Foundry's own update of
sheet, prototype and tokens; the reset. NOT covered by it: the player's line and the two buttons in a real player's window.

**How it works:** new scars.js + scars-engine.js read the sheet's items (sick.js is untouched), flag `world.malusScars` on the character.
The tool is `scar-pictures.mjs` beside the test: `--list`, `--prompt`, `--wear`, `--undo`; how-to for a thread: docs/agents/scar-pictures.md.
The mutation card has "It shows" / "I hide it" (flag `world.mutationShows` on the item). Also changed: fallen.js, sandbox.js matchReal,
guide/rules/injuries.md (2,992 of 3,000 bytes: the next line there must move something out).

**Readings he was told or can change with a word:** a lost foot changes nothing (not on his list); Inhuman Beauty = the part is gone, no scar;
only mutations of the body have the buttons; the mutation card itself stays open chat (#82), so "hidden" is hidden in the story.
**A picture reaches the PC only by his own download there** (as [[ship-pictures]]).

Related: [[build-queue]], [[fallen-chaos-build]]
