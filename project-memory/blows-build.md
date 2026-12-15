---
name: blows-build
description: Routine blows #88 Build 1 as built and PC-tested (PASSED 12-13 ET): what is live, test hooks, owed
metadata:
  type: project
---

**Routine blows #88 Build 1: LIVE, PC step PASSED 2026-12-13 ~9:35 PM ET** (main ba3b2d5 to 5ed24f7; thread "Build routine blows Build 1"). Brief: project-files/briefs/blows-by-code.md (its end has "Build 1 as built", the count table and the PC findings). Dustin tapped "Put it on main and run the PC test" 12-13 9:25 PM ET.

**What is live:** a plain hit or miss in a fight is told by code in about 0.01 s with no model turn, from a hidden `[blow lines]` block the DM (or fight desk) writes, or by its facts alone when no line fits. A reply's `> Move:`/`> Attack:`/`> Damage:`/`> Combat:` lines play in the order written; anything not routine (Critical, Fumble, Critical Wound, PC at a third of Wounds or less, 0 Wounds, a Condition, PC vs PC) stops the run and goes to the holder with the lines not played. Both switches in `dm-kit/panel/blows-config.json` are `code` since the pass (read live, no restart; set `dm` to turn it off). `GET /blows`, Check Malus "Blows" line, `panel\logs\blows.log`, usage kind `blow`.

**Measured:** count over old sandbox logs: 129 attack results, 86% routine, 52 (40%) turns go away outright; campaign has no fights yet. Played fight: 0.63 model requests a fight turn against 1.32 on 11-20.

**PC test scripts** (`dm-kit/build-test/blows/`): `count-blows.mjs`, `test-blows.mjs [--only hit,miss,told,special,button,run,stop,short,dm]`, `switch.mjs [--hold code | --lift]` (holds the sandbox switch 30 min in the running bridge; shows the set's lines). `play-fight.mjs` (fight-engine) starts its fight by code, so the DM is asked for lines only after the first blow (fix 911edaa: a blow told from an empty set asks once a foe).

**Readings the build chose (told to Dustin in the brief, his to overrule):** `{pc}` = PC's first name; NPC-on-NPC blows by facts alone; a PC's defence in a run is waited for 5 min; a foe's Wounds left are never told; a `> Damage:` result inside a run stops the run.

**Owed:** Dustin's own sandbox fight (his look at how it reads); watch for a DM "is missed" line that reads like a hit (one of 12 did: "The blade slides past the bandit's guard."); the brief's Sonnet judge call was done by the build thread's own read instead; the fight-desk path was covered by unit tests and the sandbox holder, not by a separate desk run. **Build 2 (sheet-rolled attack) LIVE, PC step PASSED 12-15 ~20:05Z** (main ec5fd8e, brief marked 46ae81b; thread
"Keep sheet-rolled attacks in fights"; run on Dustin's "Yes, run them now"): `test-blows.mjs --only sheet` checks
12-16 and the B1 regression `--only hit,miss,run` all passed on the first run. Spec #88 CLOSED (both builds done). Route: the system's own "Start Opposed"
(test.context.targets + createOpposedMessage, read from wfrp4e.js on the PC), same card and die; runs in the roller's
window (panel.js hook), so the Claude login's own rolls are never kept (the test calls MalusFight.sheetRoll).

**Gotcha:** the DM's uncut replies (with `[blow lines]`) are only in the DM's Claude Code transcript on the PC (`C:\Users\daldr\.claude\projects\J--warhammer-fantasy-roleplay-Malus-DM\*.jsonl`); the panel keeps the cut text.
