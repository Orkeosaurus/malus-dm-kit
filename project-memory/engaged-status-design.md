---
name: engaged-status-design
description: Design "Automate the Engaged status in melee" (2026-11-27/28): Dustin's five "recc" answers, round 2 asked, draft brief briefs/engaged-status.md, not queued, no spec issue yet
metadata:
  type: project
  modified: 2026-11-28T07:14:58.675Z
---

Thread "Automate the Engaged status in melee" (design, Fable; nothing built). Dustin 2026-11-27: "can melee combat
engaged automation work". Brief `project-files/briefs/engaged-status.md` (DRAFT until round 2 is answered): it holds
the book pages, what WFRP4e 10.1.2 does with its `engaged` status, the code seams and the PC step. Two builds:
1 the status, 2 outnumbering plus Swarm/Unstable.

**Already live, not redesigned:** the Engaged record of NPC movement Build 1 ([[npc-state-movement-design]]):
`MalusNPC.engagedWith`, a melee attack this Round or last and still in reach (Core p. 159). Standing beside a foe is
NOT Engaged; the coordinator's first summary ("in melee reach") was corrected in the thread.

**Round 1, "recc" to all five (2026-11-28 2:10 AM ET). Don't re-ask:**
1. The system's Engaged icon shows on tokens for everyone; code puts it on and off from the record.
2. The system refuses an Engaged character's bow or crossbow shot (Pistols fire), Core p. 161.
3. Code owns the icon; the DM changes it only by a ruling in words; a hand's click is put back.
4. Outnumbering (+20, +40, Round-end Advantage loss; pp. 162, 164) is worked out by code, as Build 2.
5. Broken (p. 168): no rally test offered to someone Engaged.

**Round 2, asked 2026-11-28 2:20 AM ET, NOT answered yet (my reccs):** 6 the count: foes Engaged with the target
against the target plus its friends fighting any of those same foes (2x = +20, 3x = +40; a joining attacker counts
itself; the down do not count; the DM's word wins). 7 Swarm (p. 342) and Unstable (p. 343) at Round end by code in
Build 2 unless the system's trait already does it. 8 queue both builds at the end, after #82.

**Told, not asked:** the +20 for sides or rear (p. 161) stays the DM's (no facing); on a square grid "in reach" is a
neighbouring square, corners included ([[square-grid-design]]: the 2 yd edge rule alone would reach across one empty
square).

**When he answers:** put the answers in the brief, drop DRAFT, file the spec issue, add to [[build-queue]], add an
"Engaged" group to #79 ([[future-fight-rules-test]]), then ask him whether to resolve the thread.

Related: [[fight-desk-build]], [[fights-by-code-build]], [[round-end-design]], [[foundry-automation-map]]
