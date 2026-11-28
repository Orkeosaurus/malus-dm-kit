---
name: engaged-status-design
description: Engaged status by code (design 2026-11-27/28): Dustin's eight answers, brief READY briefs/engaged-status.md, spec #85, queued at the end after #82, not built
metadata:
  type: project
  modified: 2026-11-28T09:30:26.181Z
---

Thread "Automate the Engaged status in melee" (design, Fable; no build in this thread). Dustin 2026-11-27: "can melee
combat engaged automation work". Brief `project-files/briefs/engaged-status.md`, READY TO BUILD, on main; spec issue
#85; two builds (1 the status, 2 what the count feeds); QUEUED at the end after #82 ([[build-queue]]). The brief
holds the book pages, what WFRP4e 10.1.2 does with its `engaged` status, the code seams and the PC step.

**Already live, not redesigned:** the Engaged record of NPC movement Build 1 ([[npc-state-movement-design]]):
`MalusNPC.engagedWith`, a melee attack this Round or last and still in reach (Core p. 159). Standing beside a foe is
NOT Engaged; the coordinator's first summary ("in melee reach") was corrected in the thread.

**Round 1, "recc" to all five (2026-11-28 2:10 AM ET). Don't re-ask:**
1. The system's Engaged icon shows on tokens for everyone; code puts it on and off from the record.
2. The system refuses an Engaged character's bow or crossbow shot (Pistols fire), Core p. 161.
3. Code owns the icon; the DM changes it only by a ruling in words; a hand's click is put back.
4. Outnumbering (+20, +40, Round-end Advantage loss; pp. 162, 164) is worked out by code, as Build 2.
5. Broken (p. 168): no rally test offered to someone Engaged.

**Round 2, "ok" to all three as recommended (2026-11-28 4:29 AM ET). Don't re-ask:**
6. The count: foes Engaged with the target against the target plus its friends fighting any of those same foes
   (2x = +20, 3x = +40; a joining attacker counts itself; the down do not count; the DM's word on the line wins).
7. Swarm (p. 342) and Unstable (p. 343) at Round end by code in Build 2, unless the system's trait already does it.
8. Both builds at the end of the queue, after Fallen to Chaos #82.

**Told, covered by the same "ok":** a fighter who is down is Engaged with nobody; a Pistol shot at the shooter's own
lone opponent can be parried and takes no -20 (p. 161); the +20 for sides or rear (p. 161) stays the DM's (no
facing). Reach on square maps is the square grid build's (#83 part G: a neighbouring square, corners included;
[[square-grid-design]]).

**Left for the build:** add an "Engaged" group to the future fight test #79 ([[future-fight-rules-test]]).
The thread asked Dustin whether to resolve it (2026-11-28); do not resolve without his word.

Related: [[fight-desk-build]], [[fights-by-code-build]], [[round-end-design]], [[foundry-automation-map]]
