---
name: small-roadmap-fixes
description: The four small roadmap fixes built together 2026-11-27 (#53 crit wording, #37 sandbox gaps, #38 music Build 2, #76 record gaps): commits, choices, what the PC step owes
metadata:
  type: project
  modified: 2026-11-27T00:33:14.534Z
---

Dustin 2026-11-27 "yes" to the four smallest roadmap items, one thread ("Finish the four small roadmap fixes"), one combined PC step, queued after the map ping thread ([[dm-ping]]).

**Built in the cloud 2026-11-27 (local commits, rebased on main 11-27 03:20 on claude/project-thread-wiytc3, pushed to main only at the PC turn):**
- #53: a PC's held Critical Wound test line now reads "waits for <player> in <window>: theirs to roll, never yours" (fight.js `rolls`); guide line added.
- #37 gap 1: new malus-narrator/copy-owners.js: a sandbox copy follows its real PC's owners (hook on ownership change + sweep at load, table GM window). Owners only the copy has are left (a reset matches fully).
- #37 gap 2: DROPPED in favour of the "Fix Lambert going blind again" thread's daylit() (a88e69e: every map but an underground one, darkness max 0.9); this thread's PC test only re-checks the hub.
- #37 gap 3 (hireling trappings): built and PASSED (see below).
- #38: score `untagged`, `tag`, `wrong`, `kept` (spec said `export`: a reserved word as a macro args key, so `kept`); tags kept in DM Helper config `score.tags`, laid over the file; status line counts untagged; Check Malus row "Music tags", yellow at most; `wrong` also a Do line key.
- #76 (filed this thread): recap numbering was already fixed by #27; `accounts list {closed: true, search}`; `offstage list` collapses finished clocks (settled = count, unfound traces = one line), `all: true` full.

**PC step PASSED 2026-11-27** (d1e3e9f all parts, f3a40f8 rerun of daylight+trappings after two test-script faults): crit, owners, daylight (hub The Old Toll Inn now max 0.9), music, records. Music `wrong` SKIPPED (sound locked after GM reload; needs one click, then `... test-small-fixes.mjs music`). Trappings probe: adding a Up in Arms template (e.g. Veteran of Adventures) to a hireling gives ONLY the template item; its trappings are an and/or tree (system.trappings.structure) and an "Item Dialog" opens for the "or" choice, so code-made hirelings get no trappings. FIX BUILT on Dustin's word (11-27 "Build it now in this thread") and PASSED at 35f98f7: malus-narrator/template-auto.js holds warhammer.apps.ItemDialog.create and warhammer.apps.ChoiceDecision.awaitSubmit while a template applies, picking choices by dice (table rule); DM Helper hire uses it. Gotcha: warhammer-lib is a plain script, so its classes are NOT on globalThis; reach them as warhammer.apps.<name>.

PC test: `node dm-kit/build-test/small-fixes/test-small-fixes.mjs` (parts crit owners daylight trappings music records; music's wrong check needs one click in the GM window).
