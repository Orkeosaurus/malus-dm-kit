---
name: gm-screen-updated
description: The fan-made "updated GM screen" merged into the DM's quick reference books/wfrp_gmscreen_panels.txt (2026-11-21): reading taken, what was left out, misprints, test
metadata:
  type: project
---

Thread "Use the updated GM screen as quick reference" (2026-11-21). Dustin took "recc" on the timeline
thread's question 10: make the fan "updated GM screen" (Drive updated-WFRP4-GM-screen-v1.pdf, id
1KOclFJGlA52_4SQPxWl_xGIURy_B9OQd, Feb 2024, 6 pages) the DM's quick reference after a check against his
optional rules and owned books.

**Reading taken (stated to Dustin, not asked):** MERGE into the same file `books/wfrp_gmscreen_panels.txt`
(the fan screen has no prices, XP, weapons or armour), same name. 48 panels, 73.9 KB. Each Condition,
Quality, Flaw, Creature Trait and Psychology trait starts its line with its name and page, so the DM greps
one entry (`grep -n -A6 "^Bleeding" books/wfrp_gmscreen_panels.txt`). Book text: OFF the repo, in the DM's
books folder on the PC and in /mnt/project-files/wfrp-library/text/ (2026-11-19 version in text/old/).
Built from scratch files by a small merge script; the file is the master now, edit it directly.

**Set to the table's rules:** Up in Arms crits/Bleeding/Shields; Winds of Magic casting (WoM forms of Total
Power, Channelling, Malignant Influences; WoM text has no page numbers, so entries name the journal
"New and Revised Spellcasting Rules"); Group Advantage panel and spends left out (OFF).

**Left out:** traits from unowned books (Lustria, Archives of the Empire III, Night Parade, Spirit of
Mondstille, Starter Set, Patrons II, Developer Diaries, Warband of Bayl); Besmirched, Spiderborn, Volley,
Warded (in no owned text); the fan 3 x WP channelling cap (house rule). Enemy in Shadows traits (Absorb,
Amorphous, Blighted, Fleshthief, Mindless, Split, Mark of Tzeentch, Shapeshifter), Zoo Burrow, SoC Mark of
Khorne: owned but the Foundry texts hold only journals, so the file points the DM to `search-compendium`.

**Misprints found** (file gives the book's value, `[updated screen: ...]` lines): arms swapped in Hit
Locations; Resolve crit-ignore "end of next round"; UiA Bleeding death chance without "if unconscious";
Unconscious pre-errata; Blackpowder "Willpower" (Cool); Dangerous "9 or 0"; Breath "T Bonus yards" (20+TB);
Weapon trait "BS" (SB); Breath (Warpfire) cited to DotR Companion (EiR Companion p. 21); Corruption "WP+TB"
(Bonuses); Total Power and Malignant Influences in Core form; Grim in Group Advantage form. The older
official-screen file also had Fear "-10" (book -1 SL) and Frenzy "+1 SL" (book +1 SB).

**Test:** `node dm-kit/build-test/gm-screen/test-screen.mjs` (48 headings, key entries, no Group Advantage
panel, one real DM turn: orc on 0 Wounds hit for 3 = +30 to the crit roll; awake on 0 Wounds with Bleeding
= Challenging (+0) Endurance or Unconscious). Cloud run PASSED 2026-11-21. Commit eb879fd on branch
claude/project-thread-dvxv3m, NOT on main yet: it goes to main right before its PC step (last in the PC
queue). Possible follow-up offered: the Google Doc "WFRP 4e & 5e Additional Rules" index for the rules clerk.

Related: [[gm-screen]], [[foundry-setup]], [[wfrp-book-library]]
