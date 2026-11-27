---
name: blood-rot-instant-diseases
description: Issue #49 Blood Rot roll error (CLOSED): cause (incubation "Instant" rolled as dice), fix disease-start.js PASSED and LIVE 6ae1608 2026-11-27
metadata:
  type: project
  modified: 2026-11-27T05:47:47.120Z
---

Thread "Fix the Blood Rot roll error" (2026-11-27, Opus build, coordinator relayed Dustin's "work on the open ones").

**Cause (read from WFRP4e 10.1.2 source, disease.js):** a disease item landing on an actor runs
start("incubation"), which rolls the incubation text as dice. Blood Rot and Scurvy say "Instant", Pneumonia
"Instantaneous", Sea Sickness "Instant" with an empty duration: the Roll throws, the system posts its PUBLIC
"Error ocurred when rolling for disease incubation or duration." and the disease never starts (each counter
click repeats it). Up in Arms' Internal Bleeding crit (111-115) gives Blood Rot this way. The Lingering route is
NOT hit (system makes it incubation 0, already active): the #61/#64 research note said otherwise, corrected.

**Fix:** new `malus-narrator/disease-start.js` (imported by narrator.js, every login) wraps
`CONFIG.Item.dataModels.disease.prototype.start` at "setup": Instant incubation -> the system's own
start("duration") (rolled, active, gmroll); a duration that is no dice is never rolled (marked active, one GM
whisper). Core p. 186: Blood Rot Incubation Instant, Duration 1d10 days. Node tests tools/test/disease-start.test.mjs;
PC test `node dm-kit/build-test/disease-start/test-disease-start.mjs` (real Internal Bleeding by putCrit on a
sandbox copy, then Pneumonia, Scurvy, Sea Sickness, Minor Infection control, Sandbox setup reset after).

**State 2026-11-27: PASSED and LIVE at 6ae1608** (module 6c21db7; test fix 6ae1608: Collection has no
flatMap, use game.actors.contents; tests back the world up with tools/world-cli/pc.mjs backupWorld). All checks
pass: Internal Bleeding (wfrp4e-core.items) gives active Blood Rot, 1d10 rolled to GMs, 3 symptom effects apply;
Pneumonia 3d10, Scurvy 1d10 rolled; Sea Sickness held + GM note; Minor Infection unchanged; no error. #49 CLOSED.
No world disease was stuck. Thread not resolved: ask Dustin ([[thread-resolve-rule]]).
#72 (disease grilling ticket) still owns counting days, healing, poisons; this fix answers only its "four
diseases that never start" part, by the book.

Related: [[foundry-automation-map]], [[fights-by-code-build]], [[build-queue]]
