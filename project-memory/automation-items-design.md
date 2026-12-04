---
name: automation-items-design
description: Design of the automation map's items #69 to #73 (2026-12-03): Dustin's "recc" to 8 + 3 questions, six READY briefs (specs #90 to #95), nine builds queued at the END after #88 (magic Build 2, a player's caster, queued 12-04)
metadata:
  type: project
  modified: 2026-12-04T11:21:29.383Z
---

Thread "Design the open Foundry automation items" (design, Fable). Dustin 2026-12-03: "build something", then
"ok" to a design of the open items on map #60 ([[foundry-automation-map]]). #69 to #73 CLOSED with a decision
comment each; briefs on main (67cb7ce); CONTEXT.md gained Test engine, Owed test, Unseen roll.

**Round 1, Dustin "recc" to all eight (2026-12-03 11:57 PM ET; don't re-ask):** 1. Fear and Terror start by code
at a fight's start (traits and Size), by a `> Do:` line outside one. 2. A forced test left unrolled stays OWED
(reopens, gold button, the DM is told, never times out); code never rolls or fails a PC's. 3. Corruption from
fighting tainted creatures: code names who had real contact, the DM starts the test. 4. Miscast and Wrath rolls
by code at once in the open; the DM applies the result. 5. Natural healing: one night is the player's own roll,
several days at once are rolled by code. 6. A PC's roll made unseen: only noticing something hidden, real numbers,
to the DM alone, never where failing costs the PC. 7. Real dice in Foundry for an NPC's roll that is not an
attack. 8. Shopping by the item's card and its Pay button, availability rolled by the system, haggling as an
Opposed Test; coin leaves a sheet only by its player's click.

**Round 2, "recc" to all three (11:58 PM ET):** 1. A frightened PC's token moving closer to what it fears: code
opens the Cool Test and tells the DM; it never blocks or moves the token. 2. Magic Build 2 (a player's caster) was
held until a PC could cast or pray: REPLACED 12-04 4:48 AM ET ("player spellcasting needs to be added 100% as well
as npc spells"): QUEUED right after magic B1, proved on sandbox copies. Its brief was filled in by the books that
day (2a spells, 2b prayers/Sin/dispelling) and asks him 3 small questions (Sin warning, Petty Concerns,
unscripted spells; none changes code). 3. The builds go at the END after #88, in this order: tests by code B1,
Psychology, magic B1, magic B2, Corruption, disease B1, disease B2, tests by code B2, shopping ([[build-queue]]).

**Briefs (`project-files/briefs/`) and specs:** `tests-by-code.md` #90 (B1 is the foundation of the other five: the
test engine, owed tests, DM Helper `roll`, Fortune reset when the ready check closes; B2: `against` and
`extended N` on test lines, the `notice` unseen roll), `psychology.md` #91, `corruption.md` #92 (needs #82 B1 for
the mutation card, [[fallen-pc-design]]), `magic-and-prayers.md` #93 (`> Cast:` / `> Channel:` / `> Pray:` for
NPCs, armour penalty, `> Do: influence`; B2: a player's dialog filled in, the Fortune hold before a miscast,
`> Do: casting|praying|interrupt|vent|dispel`, `sin`, dispel offers), `disease-and-healing.md` #94 (rest word on `pass`, Heal endings,
`> Heal:`, `> Do: disease`), `shopping.md` #95 (DM Helper `shop`, `> Do: coin`).

**For the builders:** the guide is at its 150 KB cap ([[guide-lookups-design]]): each build adds no net bytes to
dm-kit/CLAUDE.md and puts how-to in a guide part. Each PC step starts with a probe: the system calls were read
from the 10.1.2 source, not run. GM Toolkit's Reset Fortune and silent group test are NOT used (its party misses
the GM-login PC; its blind roll shows in every GM window).

**#94 changed 2026-12-04** by Dustin's seven healing answers: [[disease-healing-design]].

Related: [[round-end-design]], [[food-water-design]], [[rolls-nudges-alerts-haiku-design]]
