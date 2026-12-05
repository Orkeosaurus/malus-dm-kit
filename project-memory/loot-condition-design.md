---
name: loot-condition-design
description: Looted-gear condition #102 (design thread "Design loot and monetary rewards", 2026-12-04): brief READY, Dustin's "recc" to five points, queued at the END; the money rewards half is not designed and waits on a Reddit thread
metadata:
  type: project
---

Thread "Design loot and monetary rewards" (Fable design, 2026-12-04). Brief `project-files/briefs/loot-condition.md`
READY, spec issue #102 (`ready-for-agent`), one build, QUEUED at the END after #98 ([[build-queue]]). Not built.
Book facts already read: [[loot-book-facts]]. His words on rows, rust and cursed gear, and the tables:
[[loot-owner-rows]]. Module verdict (skip wfrp4e-looting): [[module-vetting]].

**Dustin's words (2026-12-04, about 4:56 AM ET):** "as far as loot goes i imagine code could handle percentage
chances. like maybe a weapon is useless because it broke in the fight or its rusty. etc. i dont know if the book
handles that already."

**His "recc" to five points (asked 9:30 PM ET, answered 11:07 PM ET; don't re-ask):** 1. the odds and rows stay as
drafted; 2. never rolled: book adventure loot and a named book NPC's gear; 3. rolled once by code when the body is
searched, the Flaw goes on the item; 4. light rust is Unreliable, bad rust is Shoddy; 5. queue: at the end.

**Told to him, not asked again:** damage done in the fight stays on the piece with no roll (the book); the
condition roll itself is a table rule not in his books (told 9:26 PM; he then approved its odds). A bear or other
gearless creature: nothing rolled; no owned book prices a pelt, so that is the DM's ruling.

**Design in short:** DM Helper `loot {from, owner?, god?, carried?, damage?, tainted?, check?, asis?, pile?}` on a
fallen token; rolls weapons and armour only; a sheet with only a Weapon trait rolls nothing until the DM names
what it carried; result flagged on the item (once only); one hidden line to the DM; the body becomes an Item
Piles pile. Shopping #95 prices the Flaws.

**MONEY REWARDS: NOT DESIGNED.** He asked to read a Reddit thread on money rewards for a long 4e campaign
(r/warhammerfantasyrpg, comments/gkhoqk). reddit.com is blocked from the cloud (don't go round it); asked him
twice to paste it. Not yet asked: coin on foes with no purse listed, and reward sizes over a long campaign.

Related: [[automation-items-design]], [[world-roll-tables]]
