---
name: dm-clerk-build
description: DM's clerk #58: counted 12-30 at 0.2%, SET ASIDE on Dustin's card; a recount is owed in the campaign
metadata:
  type: project
---

Thread "Build the DM's rules and lore clerk" (Opus 5.6 session, 2026-12-29/30 ET, Dustin's "swarm it"). Design and his
eight answers: [[dm-clerk-design]]. The count script, its test and the result are on main (12-30); there is no clerk code.

**COUNTED 12-30 (read-only, beside the practice fights): 0.2% of the DM's tokens and of list-price dollars, UNDER the 2%
line.** 4 book look-ups in 1,783 DM turns (11-16 to 12-29); at most 0.7% with adventures, GM screen and digests in. A clerk
would have saved about nothing. 789 more turns could not be counted (transcripts gone); they opened files about as often.
What the DM does open is its own records (270 of 334 calls). No campaign night exists yet, so a campaign may differ.
Full tables: brief dm-clerk.md, "As counted".

**DECIDED 12-30 (Dustin's card): "Set aside, count again in the campaign". Don't re-ask.** OWED: after his first few
campaign nights, and within 30 days of them, whoever handles those nights runs the count again with `--since` the first
night and tells him if it has passed 2%.

**The count again:** `node dm-kit/build-test/dm-clerk/count-lookups.mjs --since <date>`, on the PC from the clone's top
folder (2 seconds, no Foundry). To write nothing in the kit: `--logs` and `--words`, as run 12-30 from a copy in
`J:\Malus\Temp\clerk-count-20261230`. Within 30 days of the nights: Claude Code deletes transcripts 30 days after last use
(default `cleanupPeriodDays`, its docs). The searched words go to a file, never the screen (stories kept from Dustin); vet
them before any goes in the brief.

**Found:** build tests that ran a DM without the bridge (gm-screen/dm-turn.mjs and its kin) left transcripts in the DM's
folder too; anything that counts DM usage from transcripts must leave them out (no line in usage.jsonl).

Related: [[build-queue]], [[dm-usage-next-cuts]], [[pc-step]]
