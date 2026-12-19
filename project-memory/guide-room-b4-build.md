---
name: guide-room-b4-build
description: Guide room #108 Build 4 (second move list, 12-19): what moved, what stayed, size, branch, PC owed
---

Thread "Free up room in the DM guide again", 2026-12-19, Opus 5.5. Dustin's card 19:44Z "Move more to look-ups"
(in place of the tightened-English rewrite #117, which saved only 2%; rewrite reverted on the branch, patch at
project-files guide-tightening/first-pass-6b2c385a.patch; #117 open, parked). No design round (Build 1's rules).

**CODED, NOT on main:** branch claude/project-thread-vzx3zx at 9d649e43 (on main 227043a7). Guide 125,634 ->
119,004 bytes (-6,630, 5.3%; the card had said "likely 6-10%"); cap 134,000 -> 128,000 (test_pages GUIDE_CAP, repo
CLAUDE.md line). Brief: guide-room.md "Build 4 as built".

**Moved word for word, stubs left** (reworded-b4.json; nothing_lost.py --b4: 0 lost, desks byte-identical):
new adventures/running.md (event adventure_list: `[Started adventures` block, "now at part", WAITING; tool
`adventure`), adventures/scenes.md (event adventure_scene: scene notes block), tools/doors-lights.md (event
door_failed: a failed door/light/hide/show line), tools/dm-tools.md, music/themes.md, sources/books.md (DM opens
those three: their macros have no look-ups); extended records/time.md (cost of living), sources/where-to-look.md
(novel grep), session/prep.md (secrets and clues, set pieces, book NPC cards), hirelings/hiring.md. bridge.py now
makes the adventure block BEFORE the look-ups so its parts ride the same prompt.

**Stayed:** Narrator voice (roll desk cuts it whole), handouts, NPC card mechanics, GM screen paragraph (start.md near
part cap), DM Helper table (everyday actions).

**Checks in the cloud:** panel 1597 OK, node 1955 pass, lint clean, second-list.mjs --no-turn all pass (`pass`
also brings helper/healing.md, expected).

**At merge:** rebase on main after world cards B1 (it adds guide lines), set the cap from the merged size + 8 KB,
move BEFORE_B4 (nothing_lost.py) and OLD (second-list.mjs) to the main it lands on, rerun the tests. PC step:
deploy, panel tests, `node dm-kit/build-test/guide-room/second-list.mjs` (DM turns a-f + start A/B). His yes needed.
