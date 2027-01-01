---
name: scars-build
description: "Scars that show #181: LIVE, PASSED 1-1; how it works, how a picture goes on, what is owed"
metadata:
  type: project
---

Thread "Build scars that show" `cmsg_01KARzM13gEMfH6PzGapfBBVGBvERRALtn2sXYkzLVXupv`, on Opus 5.6 (not Fable). Brief
briefs/scars-that-show.md (his "recc" 1-1, don't re-ask; "As built" in it has every reading). Design: [[ideas-design]].

**State: LIVE, PASSED on the PC 1-1 about 6:11 AM ET** (his card "Yes, at its turn in the line"): on main since 5af043d, no game file mended
after it, test fix 7d70ba0; 19 checks, 0 FAIL, second run; #181 closed.
**Owed:** his look at a sandbox night (the player's own line and the two buttons in a real player's window: sandbox-night.md, stop 5), and the
first real picture from ChatGPT.

**PC test:** `node dm-kit/build-test/scars/test-scars.mjs` (`--cleanup` after a stop), about 3 minutes. Sandbox only, no player in; it resets
the sandbox three times and backs the world up itself. Foundry icons stand in for the pictures.

**How it works:** new scars.js + scars-engine.js read the sheet's items (sick.js is untouched), flag `world.malusScars` on the character.
The tool is `scar-pictures.mjs` beside the test: `--list`, `--prompt`, `--wear`, `--undo`; how-to for a thread: docs/agents/scar-pictures.md.
The mutation card has "It shows" / "I hide it" (flag `world.mutationShows` on the item). Also changed: fallen.js, sandbox.js matchReal,
guide/rules/injuries.md (2,992 of 3,000 bytes: the next line there must move something out).

**Readings he was told or can change with a word:** a lost foot changes nothing (not on his list); Inhuman Beauty = the part is gone, no scar;
only mutations of the body have the buttons; the mutation card itself stays open chat (#82), so "hidden" is hidden in the story.
**A picture reaches the PC only by his own download there** (as [[ship-pictures]]).

**Trap (WFRP4e 10.1.2):** an injury of a paired part with no `system.location.key` asks "Left Eye / Right Eye" in a `DialogV2.wait` titled
"Location" (buttons `data-action` left and right) in the window that puts it on, and lands only once answered; no create option skips it. Data
with `location: {key: "lEye", value: "Left Eye"}` needs `{skipLocationValue: true}`, or the words are overwritten. On the hidden login nobody
answers: an NPC, or a PC whose player is out, never gets the injury. Filed as #207, not placed.

Related: [[build-queue]], [[fallen-chaos-build]], [[disease-healing-build]]
