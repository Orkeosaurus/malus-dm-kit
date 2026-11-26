---
name: round-counter-build
description: Round counter outside a fight, #75 Build 2 (thread "Build the fight round end", 2026-11-26): PASSED d01da33, what it is, how it was proved
metadata:
  type: project
  modified: 2026-11-26T23:30:00.000Z
---

Spec #75, brief `project-files/briefs/round-end.md` ("Build 2"), decided in #66. **PASSED and LIVE 2026-11-26 at
d01da33** (game code 1be2d06; five PC steps). Steps found: Foundry's Combat._onCreate throws for an encounter made
started; warhammer-lib 3.5.1's own updateCombat hook treats {round: 1, turn: 0} with no direction as a fight starting
(throws on an empty encounter); a DM moved rounds on a PC at 2 Wounds with no warning (now the counter's opened line
names each ticking PC with Wounds and asks for the fair warning; dm-kit/CLAUDE.md rule broadened); the rest the
test's own. Watch list (#40): a PC's 0-Wounds Bleeding card on the counter waits for its player. Thread told Do-lines
B2, NPC movement #24 and DM in chat B2 the PC was free (23:20 UTC). Thread closed on Dustin's "ok" (2026-11-26, 6:28 PM his time).

**What it is:** `rounds-engine.js` (pure) + `rounds.js` (Foundry), loaded by round-end.js's init. A counter is an
encounter flagged `flags["malus-narrator"].counter = {by: "code"|"dm", why, at}`, created unstarted with turn 0, then moved by its round alone with
turnEvents off (no combatStart lists, no _onCreate throw). It runs in Foundry's active GM window (the hidden login). It opens when something ticks (Bleeding,
Poisoned, Ablaze, Stunned, Broken, Blinded, Deafened, a real Fear) on a token of the players' scene that goes on it (an
NPC, or a PC in the game) and no fight runs there; it opens at the fight's round when a fight ends with something
ticking (Blinded/Deafened keep their parity count). A code counter closes once nothing on it ticks; the DM's stays.
Rounds move only by `> Do: round next [N]` (max 10): every turn stepped, then waits for Build 1's pass (Hook
"malusRoundEnd"); stops at a fall or a PC test left open. The Do answer comes at once; facts ride /round-end.
`> Do: round start <why> | add <token> | end`. `> Combat: start` takes the counter's encounter (flag off, round kept).
`isFight(c)` (started and not the counter) is now every "is a fight on?" check in the module. DM Helper `pass` is
refused while anything ticks on the players' map, fights too; with nothing ticking it closes an idle counter.

**PC step hooks:** `MalusRounds.hold` (opens nothing by itself; the fight harnesses' setupFight and
test-round-end.mjs set it and let it go), `.lines`, `.log`, `.moving`, `.strip()`; `combat.js` exports `combatLine`.
PC step script: `dm-kit/build-test/round-end/test-counter.mjs` (checks 1-8, `--no-dm` skips the DM turn); run
reload-gm.mjs --if-stale and restart the bridge first. Check 2 records how far a round moves Foundry's clock.

Related: [[round-end-build]], [[round-end-design]], [[build-queue]]
