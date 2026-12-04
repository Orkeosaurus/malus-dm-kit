---
name: automation-items-design
description: Design of the automation map's open items #69 to #73 (thread "Design the open Foundry automation items", 2026-12-03): six DRAFT briefs, round 1 asked and NOT yet answered, where the drafts are, what is planned
metadata:
  type: project
  modified: 2026-12-04T04:48:30.805Z
---

Thread "Design the open Foundry automation items" (design, Fable). Dustin 2026-12-03: "build something" while
adventure loader Build 2 ran, then "ok" to a design of the open items on map #60 ([[foundry-automation-map]]).

**State 2026-12-04, about 12:30 AM ET: DRAFT, nothing decided.** Round 1 (8 questions, each with a recommended
answer) was asked 2026-12-03 11:27 PM ET; Dustin had not answered. Do not treat the drafts as his decisions and do
not re-ask round 1: read the thread first.

**Round 1's recommended answers (his to confirm):** 1. Fear and Terror start by code at a fight's start (traits and
Size), by a `> Do:` line outside one. 2. A forced test left unrolled stays owed (reopens, gold button, the DM is
told), code never rolls or fails a PC's. 3. Corruption from fighting tainted creatures: code names who had real
contact, the DM starts the test. 4. Miscast and Wrath rolls by code at once in the open, the DM applies the result.
5. Natural healing: one night is the player's own roll, several days at once are rolled by code. 6. A PC's roll made
unseen: only noticing something hidden, real numbers, to the DM alone, never where failing costs the PC. 7. Real
dice in Foundry for an NPC's roll that is not an attack. 8. Shopping by the item's card and its Pay button,
availability rolled by the system, haggling as an Opposed Test.

**Six draft briefs** (branch `claude/project-thread-lntldx`, head 87486e2, NOT on main until he answers), in
`project-files/briefs/`: `tests-by-code.md` (#73's test rows and Fortune at session start; two builds; Build 1 is
the foundation of the rest: a test engine, owed tests, the DM Helper `roll` action, Fortune reset at the ready
check's close; Build 2: `against` and `extended N` on test lines, the `notice` unseen roll), `psychology.md` (#69),
`corruption.md` (#70 less the mutation card, which is Fallen to Chaos's, [[fallen-pc-design]]),
`magic-and-prayers.md` (#71; Build 1 `> Cast:` / `> Channel:` / `> Pray:` for NPCs, Build 2 a player's caster),
`disease-and-healing.md` (#72; Build 1 days and healing with a rest word on `pass`, Build 2 infection, poison,
`> Do: disease`), `shopping.md` (#73's money rows; DM Helper `shop`, `> Do: coin`).

**Still to do:** when he has answered round 1, ask a short round 2: (a) when a frightened PC's token moves closer
to what it fears, code opens the Cool Test and tells the DM, and never blocks or moves the token (recc); (b) magic
Build 2 (a player's caster) stays written but NOT queued until a PC can cast or pray, since none does today (recc);
(c) the other eight builds go at the END of the queue after #88, in the order tests by code B1, Psychology, magic
B1, Corruption, disease B1, disease B2, tests by code B2, shopping (his #60 answer 5: magic and Psychology first,
money last). Then final briefs on main, a spec issue per brief, close #69 to #73, [[build-queue]], CONTEXT.md terms
(Owed test, Unseen roll, Test engine). Never resolve the thread without asking him.

Related: [[round-end-design]], [[food-water-design]], [[rolls-nudges-alerts-haiku-design]], [[guide-lookups-design]]
