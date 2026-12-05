---
name: psychology-design
description: Psychology brief #91, round 3 (2026-12-04): Dustin's five Fear and Terror answers ("Send it") and his "recc" to three follow-up questions; what they changed in the brief; nothing open
metadata:
  type: project
  modified: 2026-12-04T11:15:30.287Z
---

Brief `project-files/briefs/psychology.md`, spec #91, queued second of the automation builds
([[build-queue]], [[automation-items-design]] for rounds 1 and 2). NOT built.

**Round 3, Dustin 2026-12-04 4:47 AM ET ("Send it" in another chat to a five-line plan; don't re-ask):**
1. Fear and Terror tests are called by the book, from the rulebook's wording (check the book, not memory).
2. Who tests: the party, plus hirelings and friendly NPCs.
3. Players are told a creature causes Fear or Terror before they meet it.
4. Broken: the DM says what Broken stops them doing; the player chooses how they flee or cower.
5. Drama: a visual effect on the creature and a music sting when Terror hits.

**Folded in (b644927, thread "Add Fear and Terror answers to Psychology plan"):** the party's side = PCs,
hirelings, friendly-disposition tokens on the players' scene; the warning in three parts (the helper tells
the DM what a creature causes, the DM tells players ahead in a `> ` line, code opens every start with a table
line before any test window); Broken's limit line in the book's terms (Core p. 168), code never moves a PC's
token; a Terror's start plays one JB2A animation on the creature (`effects.js`, a `TERROR` entry) and one
sting on top of the music, once. The book was read again: the Psychology Test is "at the beginning of the
Round" (p. 190), Broken's full wording and rally rules (p. 168), Fleeing (p. 165), Resolve's immunity (p. 171),
Up in Arms' mount rule.

**Follow-up, Dustin "recc" to all three (2026-12-04 9:12 PM ET; don't re-ask):**
1. At a fight's start code still starts Fear and Terror by itself (round 1 answer 1 stands); the DM calls them
   outside a fight.
2. A hidden, ambushing or disguised creature: no warning and no test until it shows itself, the warning first;
   the DM holds a disguised one with `> Do: fear hold, <token>`.
3. Foes still test when the party's side causes Fear or Terror (by the book, #68).

**My readings (told to him, in the brief):** the effect and the sting are a Terror's only, not a Fear's; the
sting plays once when the Terror starts; "cower" is not a book word, read as hiding or having nowhere to run;
effects answer 6 ("no sounds") still stands for blows and spells ([[effects-design]]); the sting's file is one
already on the PC, Suno only if nothing fits.

**Keep consistent with** [[spend-reminders-design]] (#99): Resolve's Psychology immunity makes a character
skipped; the mark for it is made by spend reminders Build 2, which builds after Psychology.
