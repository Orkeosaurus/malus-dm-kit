---
name: guide-room-b4-build
description: Guide room #108 Build 4 (second move list, 12-19): what moved, what stayed, size, PASSED, findings
---

Thread "Free up room in the DM guide again", 2026-12-19, Opus 5.5. Dustin's card 19:44Z "Move more to look-ups"
(in place of the tightened-English rewrite #117, which saved only 2%; rewrite reverted on the branch, patch at
project-files guide-tightening/first-pass-6b2c385a.patch; #117 open, parked). No design round (Build 1's rules).

**LIVE, PASSED 12-19** (Dustin's card 20:22Z "Right after world cards", ahead of #25). Main 6c7eb1bf (build commits
9d649e43, merges 3e7623d5, b5529dc8), brief decf6fb6. Guide 126,140 (with world cards B1) -> 119,510 bytes; cap
134,000 -> 128,000 (test_pages GUIDE_CAP, repo CLAUDE.md line). Conversation start A/B 80,342 -> 77,839 tokens
(-2,503). The card had said "likely 6-10%": it was 5.3%. Brief: guide-room.md "Build 4 as built".

**Moved word for word, stubs left** (reworded-b4.json; nothing_lost.py --b4 against 12907bed: 0 lost, desks
byte-identical): new adventures/running.md (event adventure_list: `[Started adventures` block, "now at part",
WAITING; tool `adventure`), adventures/scenes.md (event adventure_scene: scene notes block), tools/doors-lights.md
(event door_failed: a failed door/light/hide/show line), tools/dm-tools.md, music/themes.md, sources/books.md (the
DM opens those three: their macros have no look-ups); extended records/time.md (cost of living),
sources/where-to-look.md (novel grep), session/prep.md (secrets and clues, set pieces, book NPC cards),
hirelings/hiring.md. bridge.py makes the adventure block BEFORE the look-ups so its parts ride the same prompt.
After a conversation refresh the start-up prompt brings no look-up (as for every part).

**Stayed:** Narrator voice (roll desk cuts it whole), handouts, NPC card mechanics, GM screen paragraph (start.md near
part cap), DM Helper table (everyday actions).

**PC step** (allow-listed commands only, RC from the clone): game off, sync green, deploy clean, bridge restarted
(pid 35752 -> 31672), panel 1,697 OK, `second-list.mjs` all pass (6 sandbox DM turns, 3 Haiku judgements); the DM
opened dm-tools.md and themes.md itself; Rule Zero clean. Seen, not this build's: the DM's `DM Tools effect` used
`at: "brazier"` (a Scene Maker prop, not a token or "x,y"), which would likely come back as a failed line.
