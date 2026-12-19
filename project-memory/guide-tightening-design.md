---
name: guide-tightening-design
description: Dustin's "tightened English" DM guide rewrite (12-19): trial numbers, round 1 questions, answers
---

Thread "Free up room in the DM guide again" (the guide cleanup #108 B3 thread), 2026-12-19 1:53-1:54 PM ET. Dustin
asked: "converted the language of the dm guide to something it can understand but uses less tokens", "What about a
computer language", then "Tightened English then". Coordinator note: no code-like notation, same knowledge, check
against a practice night.

**Trial (main 85ae649, guide 125,329 bytes):** four sections rewritten with every fact, number, page and line format
kept: Your voice 1,459 -> 1,110, Sharing the spotlight 1,623 -> 1,333, the difficulty bullet 3,423 -> 2,778, Fights
you make up 951 -> 774; 7,456 -> 5,995 (-20%). MY estimate for the whole guide: 19-23 KB less, ~6,500-7,800 tokens
per DM request (1 KB ~ 340 tokens). Guide makeup: 21,457 words, 92 table rows (18.9 KB, already dense), 25
"(Dustin...)" tags, 29 Core page refs.

**Round 1 asked 12-19 ~19:00Z (7 questions, each with a recc):** 1 whole guide but RULE ZERO word for word and his
quoted words; parts wait. 2 style: cut filler/repeats, merge, digits, no new abbreviations beyond PC, NPC, DM, GM,
SL, SB, TB, Core p., no code notation. 3 keep all "(Dustin)" tags. 4 proof: old-sentence -> new-line map checked by
code + Haiku "same instruction?" per pair (~$1-2) + Claude reads every no; then B1/B2/B3 situation scripts and one
whole practice night. 5 desks' line-start lists updated in the same build. 6 code now on its own branch, merge after
#116, skycraft (mounts B3) and world cards B1, tightening their lines at merge. 7 cap = new size + 8 KB.
**Answers: "Recc" to all seven, 2026-12-19 1:56 PM ET. Don't re-ask.** Brief: project-files/briefs/guide-tightening.md.
Spec issue #117.

**First pass DONE 12-19 (~19:10Z), branch claude/project-thread-vzx3zx at 6b2c385a, NOT on main:** every section but
RULE ZERO, all facts kept: 125,329 -> 122,688 bytes, only 2% (~900 tokens a request). The trial's 20% did not
generalize: the rest is tables, code spans, paths, desk line starts and facts. check_map.py (dm-kit/build-test/
guide-tight/, fenced blocks kept whole): 988 sentences, all pass; panel 1581 + node 1918 pass (test_pages' moved-parts
test now matches by words). Asked Dustin (card) whether to finish it, move more sections to look-ups instead (my
recc, likely 6-10%), both, or stop.
Draft move list (sizes on main 85ae649+, stub lines stay): loaded adventure 3,703; NPC cards 4,972 (partly); Rules
sources 2,971 (partly; PBtT/optional-rules lines stay); DM Helper dice table 2,615; handouts 2,449 (the 3 line
formats stay); doors/lights/hidden 2,186 (tool fallbacks); Foundry tools table 2,117; YouTube 1,276; calendar 1,208;
table with no map 950; campaign themes 879; lore 858. Realistic: ~8-12 KB moved.
**Dustin chose "Move more to look-ups" (card, 19:44Z 12-19).** Rewrite PARKED: reverted on the branch (0620320f),
patch kept in project-files guide-tightening/first-pass-6b2c385a.patch, #117 open. The moves became guide room
Build 4: 6.6 KB, 5.3% ([[guide-room-b4-build]]).
