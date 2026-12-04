---
name: nemesis-traits-design
description: Nemesis traits for Orc and Goblin leaders (Tribes and Tribulations): Dustin's ask of 2026-12-04, the stopgap that is live, the draft brief, round 1 asked and not yet answered
metadata:
  type: project
  modified: 2026-12-04T09:33:08.355Z
---

Thread "Give greenskin leaders nemesis traits" (design, Fable, 2026-12-04).

**Dustin (2026-12-04, project chat then the thread):** "no i mean theres a nemesis system in tribes and
tribulations", then "make sure the dm uses that for important greenskin leaders". The coordinator's wider idea
(rivals who remember how they were beaten) is NOT asked for: stay on Orc and Goblin leaders.

**The rule** (Tribes journal "Orc and Goblin Nemeses", page "Predictable Foes?"): 1d10 on each of three columns
(Cunning, Brutality, Ambition). Cunning gives an asset; an important step towards the Ambition gives one level
of Luck; a satisfying use of the Brutality trait frees his forces from Animosity for a week. Skarsnik's and
Gorfang's traits are listed in the book.

**The tables, read on the PC 12-04 (game off):** three world tables, wfrp4e key `orc-goblin-nemesis-traits`,
column flags cunning / brutality / ambition (ids sJFVjKvzS2D5yclJ, 12nZfDxGRQrNl1tS, UcuymHRGIe9gvckb), 8
results each (1-3 is the plain one, weight 3). A result's name is empty; the trait name is the bold start of
the HTML description. The three tables SHARE the same 8 result ids (duplicated): key on table id + result id.
The cloud text copy of Tribes has no table entries. Entry text is book text: it stays in the world.

**Live now (stopgap, 586e875, text only):** `dm-kit/digests/tables-index.md` and `wfrp4e-tribes-digest.md` tell
the DM to roll the three for every named Orc or Goblin leader it means to keep, keep them secret on the NPC
card, and keep the three effects by hand. The guide (dm-kit/CLAUDE.md) was not touched (at its cap, and food and
water #80 was building).

**Brief:** `project-files/briefs/nemesis-traits.md`, DRAFT (8cecbd2). No spec issue yet, not in the build queue:
both wait for his answers.

**Round 1, asked 2026-12-04 4:35 AM ET, NOT answered yet (recommended answers):** 1 every named Orc, Goblin or
Hobgoblin leader the DM means to keep; no nameless one-fight boss, no Ogres or Trolls. 2 one roll a column, a
Warlord two. 3 Skarsnik and Gorfang keep the book's; other book leaders get what the book's text supports, the
rest rolled. 4 rolled by code, hidden from every player, Dustin included. 5 the Ambition is a hidden offstage
clock of 3 or 4 steps, each completed step +1 Luck up to Fellowship Bonus; a Luck is one Fortune point a
session, spent in the open. 6 no Fate points for them. 7 two builds at the end of the queue (Build 2, Fortune
spent by code, needs tests by code #90 Build 1; I told him "#90 and #91", but #91 is not needed).

**My design choices (in the brief):** the record is a flag on the DM Helper journal (`dmHelperNemeses`), a new
`nemesis` helper action, the Ambition's clock tied with `offstage add {nemesis}`, "a week" = 8 Imperial days.
Seam agreed with the thread "Roll quirks for recurring NPCs" (12-04): card frontmatter `rolled: nemesis` and one
line under a shared `## Rolled` section; a card with any `rolled:` line is never rolled by the other build; the
quirks build never rolls for a greenskin; whichever builds first makes the bridge's card-write route.

Related: [[npc-state-movement-design]], [[world-roll-tables]], [[build-queue]], [[sandbox-orc-camp]]
