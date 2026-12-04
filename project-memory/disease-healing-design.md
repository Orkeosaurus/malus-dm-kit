---
name: disease-healing-design
description: Dustin's seven healing answers (2026-12-04, "Send healing only") and how they changed the disease and healing brief (#94): recurring NPCs heal, Critical Wound penalties, healers at book prices; readings told, not asked
metadata:
  type: project
  modified: 2026-12-04T11:18:09.710Z
---

Thread "Add healing answers to the disease plan" (design, Fable, 2026-12-04). Brief
`project-files/briefs/disease-and-healing.md` (main b7f12f4), spec #94 (body and a comment updated). NOT built.
Queue place unchanged: Build 1 fifth and Build 2 sixth of the eight automation builds ([[build-queue]]).

**Dustin's answers (2026-12-04 4:45 AM ET, from another chat, "Send healing only"; don't re-ask):**
1. Sheets: the DM updates Wounds on the sheets itself as game days pass.
2. Rate: healing follows the book, so rest against travelling rough matters.
3. Heal tests: the player whose character does the healing rolls them.
4. Infection: untreated wounds can fester and turn into disease, by the book.
5. Critical Wounds: the DM reminds players of the penalty and applies it to their rolls while healing; permanent
   ones (lost eye, severed hand) recorded on the sheet for good.
6. NPCs: hirelings and recurring NPCs heal on the same clock.
7. Paid healing: physicians, barber-surgeons and temples at book prices, the DM rolling for the NPC healer.

**What changed in the brief.** 1 to 4 matched. 6 reversed "only hirelings": a recurring NPC = an NPC card
(`dm-kit/npcs/`, alive) with a sheet of their own; rolls for them go to the DM alone. 5 is new in Build 2
("Critical Wounds while they heal": `injuries.json`, a private morning line, a "Carrying" line for the DM, the
penalty put in the roll once, permanent losses kept for good, Heal endings `injury` and `surgery`). 7 is new in
Build 2 ("A healer for hire": `healers.json`, DM Helper `healer`, the pay card, then code rolls the healer).
Build 1 gained: rest word of three kinds (`easy`, `sleep`, `rough`), a `pass` over a dawn with someone wounded is
refused without it, an unrolled rest offer is rolled by code at the next sleep, Wounds the book holds back
(Wounded symptom, untreated amputation), the `tend` Heal ending.

**My readings, told to Dustin in the thread, not asked (he may overrule):** a doktor's visit 5 shillings (Core
p. 309 says 4 to 6); the book prints no barber-surgeon fee, so 3 shillings by the hireling rule (Physician rank,
Silver 3; Core pp. 57, 309); no temple fee in the books, so Shallya's infirmary is free with a donation expected
(pp. 189, 204, 210) and no other temple sells healing; a recurring NPC away from the party heals as one who
sleeps each night.

**Book facts found (don't look up twice):** healing p. 181; Heal p. 123; Surgery Talent p. 146 (infection test
after); broken bone and torn muscle pp. 179-180; amputated parts p. 180; Wounded symptom pp. 189-190; Sample
Hirelings (Doktor visit) p. 309; draught 10/-, poultice 12/-, bandage 4d pp. 307-308; Middenheim clinic 2/-.

Related: [[automation-items-design]], [[food-water-design]], [[blood-rot-instant-diseases]], [[npc-quirks-design]]
