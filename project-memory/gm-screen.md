---
name: gm-screen
description: The official WFRP4e GM screen in Malus: what it is, Dustin's 2026-11-19 answers on how the DM uses it, the panels text file and its five misprints
metadata:
  type: project
  modified: 2026-11-20T02:29:21.863Z
---

Thread "Have the DM use the GM screen" (2026-11-19, 9:15 PM ET). Dustin: "dm should use the gm screen".

**What "the GM screen" is.** The official WFRP4e GM screen, already in Malus through the Core module
(wfrp4e-core 8.0.1): scene "GM Screen" shows the rules side, one picture
`modules/wfrp4e-core/art/gm/gm-screen.webp` (10205 x 3319). The players' side (a city street painting)
is `modules/wfrp4e-core/art/other/gm-screen.webp` (4560 x 1607); Dustin asked "does the screen have a
reverse image". The 32-page booklet is `books/wfrp_gmscreen.txt`.
No "GM Screen" add-on module is installed; none wanted.

**Dustin's answers (don't re-ask):**
1. It is that screen: "yes".
2. The panels are "just a quick reference" for the DM. Not a rule that the screen comes first.
3. Made-up NPCs from the screen's tables: "no not always". Already so: DM Helper `spark` (kind npc,
   tavern, job) draws the booklet's tables from the Core roll tables only when the DM wants one.
4. Players getting the screen: not answered, so nothing changed for players. Dice stay open.

**Hirelings (he asked the same evening, "personality quirks for instance"):** yes, already rolled.
DM Helper `place` rolls each hireling on the Up in Arms roll tables Hireling Templates, Physical
Quirks, Work Ethic, Personality Quirks (`rollHireling` in dm-helper.js); a world copy of a table wins.

**Quick reference built (main 9997fbc), PC step PASSED 2026-11-19:** `books/wfrp_gmscreen_panels.txt` (32 sections headed `## <panel> (Core p. N)`,
25 KB). Book text, so NOT in the repo: it is in the DM's books folder on the PC and in
`/mnt/project-files/wfrp-library/text/`. The DM's guide ("Rules sources") tells the DM to Grep a
panel heading for a quick number and never to read the file whole. Brief:
project-files/briefs/gm-screen-quick-reference.md. Test: `node dm-kit/build-test/gm-screen/test-screen.mjs`
(file checks plus one real read-only DM turn; `--no-turn` skips it).

**The screen has five misprints** (the file gives the book's values): Awarding XP swaps Session-Great
and Campaign-Poor (book: 125 and 150); Great Axe "Impale" for Impact; Longbow gains "Precise"; Bracers
"Arms, Body" for Arms; three prices became dates (18-Feb, 02-Jun, 10-Jun = 18/2, 2/6, 10/6).

**Player side (Dustin, 2026-11-19 10:18 PM ET):** "put the dm player side screen in to mimic a real dm
behind it". Built as a scene (main 2591c76; made in the world and PC step PASSED 2026-11-19 10:30 PM ET; not yet seen from a player login), "GM Screen (player side)" (scene bar name "The table"): the
painting as background, gridless, nothing on it, no sound of its own. World change file
`world-changes/2026-11-20-gm-screen-player-side.json`; test `dm-kit/build-test/gm-screen/test-player-side.mjs`.
The DM's guide ("Using Foundry"): put it up with `switch-scene` when the session opens before the first map,
when a place is played in words and the old map no longer fits, and for breaks; then `soundscape op: "play"`
the place's mood (a scene switch resets the sound); never in a fight, never a token on it, never in the
sandbox (the active scene decides campaign or sandbox). Players are never switched to the rules-side scene
"GM Screen". A decision card offered him an always-on strip of the painting in every player's window
instead or as well (recommended: the scene); his answer: PENDING when this was written.
Foundry v14 for a scene made by a change file: background and colour go in `levels: [{name, background: {src, color}}]`
(on the scene they are refused); `fog.exploration` is gone (`fog.mode`), and fog does nothing with token vision off.

Reading a big module picture from a cloud thread: stage it, crop to tiles of about 1500 px, read each.

Related: [[foundry-setup]], [[wfrp-book-library]], [[dm-helper-clocks-and-wages]], [[gm-craft-research]]

**Updated (fan-made) GM screen (2026-11-21, thread "Use the updated GM screen as quick reference"):** Dustin
took "recc" on the timeline thread's question 10: make the fan "updated GM screen" (Drive
updated-WFRP4-GM-screen-v1.pdf, id 1KOclFJGlA52_4SQPxWl_xGIURy_B9OQd, Feb 2024, 6 pages) the DM's quick
reference after a check against his optional rules and owned books. Read as: MERGE its panels into
books/wfrp_gmscreen_panels.txt (the fan screen lacks prices, XP, weapons, armour), keep the file name. Its Group
Advantage panel and Advantage spends are left out (OFF); entries from unowned books (Lustria, Archives of the
Empire III, Night Parade, Spirit of Mondstille, Starter Set, Patrons II, Temple of Spite, Emperor's Wrath...) are
left out. Misprints found: arms swapped in Hit Locations; Resolve crit-ignore "end of next round"; UiA Bleeding
death chance without "if unconscious"; Unconscious pre-errata; Blackpowder "Willpower"; Dangerous "9 or 0"; Breath
"T Bonus yards"; Weapon trait "BS"; Breath (Warpfire) cited to DotR Companion (it is EiR Companion p. 21); Total
Power in Core form. The official screen's own panels file also had Fear "-10" (book -1 SL) and Frenzy "+1 SL"
(book +1 SB). Premium texts (WoM, EiS, SoC, Zoo, Dwarfs) are only on the PC (books/foundry_wfrp4e-*.txt).
