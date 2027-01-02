---
name: fights-without-players-build
description: Build for #226 (a fight with no PC stands still) and #227 (raw @UUID on screen): LIVE, PASSED 1-2; traps
metadata:
  type: project
---

Thread "Keep fights without players going" `cmsg_01KARzM13gEMfH6PzGapfBBV6R99U86geDy9zfwEQ5xrGB`, out of Dustin's own sandbox fight 1-2 12:27 AM ET ("im trying to have
it act out a fight but the characters are just moving"; "WHATS WITH THIS GARBAGE"). Ran on Opus 5.6, not Fable.
Brief: `project-files/briefs/fights-without-players.md` (readings, PC step, what the PC showed).

**State: LIVE, PASSED on the PC 1-2, 2:46 to 3:31 AM ET, second run** (on main since a5ae8ec9, no game file mended after it; test scripts 4264e232, 229dadfb; his card
1-2 1:05 AM ET "Yes, right after the modules"). #226 and #227 closed. The sandbox DM played soldiers against greenskins from 50 yards apart to its end with nobody typing:
6 Rounds, 7 blows, 2 minutes. **OWED:** his own look, `project-files/playtest/sandbox-night.md`, end of stop 2.

**What it does:** with no standing player character on the tracker and two sides there, the DM gets its next turn after a turn with no blow too; a turn sheet for
every fighter of both sides with the nearest three of the other; one line on the table and no more DM turns after a Round in which nobody moved, struck or
cast (`alone.js`). `theatre-bar.js`: Theatre Inserts' bar shows only what a person typed to the table, links by their names.

**Left out on purpose:** #226's third point (a charge at a place is refused and drops the Round's lines); the tracker still stops at an Unconscious character's
own turn. Two sides 50 yards apart still run for some Rounds before the first blow: that is the book's Run.

**Traps:**
- Theatre writes the alias "Narrator" on EVERY message of whoever is in Narrator Mode, so `machinePost` takes a typed line for a machine's: ask `byOf` first.
- Two `isDown`: fight-table.js counts 0 Wounds as down, npc.js does not (a character awake at 0 Wounds still has their turn). `alone.js` uses npc.js's.
- A swarm's turn is played by summon-fight.js, past `wake()`: anything that stops the DM's turns in a fight goes there too (`stoodStill`).
- Meets flying mounts (#214) in npc.js `sheetFacts` and both BUILD lines, the fourth night's fixes in fight.js BUILD only; how to merge is in the brief.

**A PC test over Dustin's own sandbox evening:** the sandbox reset clears his maps' figures, copies, the DM's notes and conversation. `as-it-was.mjs` (in
`dm-kit/build-test/fights-without-players/`): `--save` first, tests with `--keep`, `--aside` before a test that puts its fight on the hub (his stopped fight there is
unlinked, not ended), `--back` last. Between two shared fight tests run `--back`, `--save`, `--aside` again: a Gundrik still hurt from the last one failed blows part 6 and
summoning part 10. An order to the sandbox DM waits for 25 quiet seconds (`settle()` in test-alone.mjs), else it tells the news that came with it and starts nothing.

Related: [[second-night-fixes-build]], [[die-another-day-build]], [[build-queue]]
