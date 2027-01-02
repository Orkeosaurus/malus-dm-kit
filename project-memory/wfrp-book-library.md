---
name: wfrp-book-library
description: Dustin's WFRP books (J:\warhammer fantasy roleplay) are extracted to searchable text in /mnt/project-files/wfrp-library; Claude is to act as DM from them
metadata:
  type: project
  modified: 2026-11-10T05:33:04.026Z
---

Dustin's WFRP PDFs live at J:\warhammer fantasy roleplay on their PC. On 2026-11-10 every book (including the contents of 3 zips) was converted to text at /mnt/project-files/wfrp-library/text/*.txt. The index, with what each book contains and its edition, is /mnt/project-files/wfrp-library/README.md. The rules digest from the real 4e Core Rulebook is /mnt/project-files/wfrp-library/wfrp4e-dm-rules-digest.md.

The collection: 4e Core + errata + GM Screen, Up in Arms, Night of Blood, If Looks Could Kill, One-Shots of the Reikland, Rough Nights & Hard Days, Buildings of the Reikland, Middenheim: City of the White Wolf, Enemy Within companions (vols 2–5), and the full Empire in Ruins (vol 5). 2e books: Core, Ashes of Middenheim, Spires of Altdorf, Plundered Vaults. Missing: the main books of Enemy Within vols 1–4.

**Why:** Dustin said these books "will form the basis of your DM character". Claude should run their WFRP4e game as DM from this material.

**How to apply:** For rules or adventure questions, grep the text files, not memory. Treat 2e books as plot material and convert their stats to 4e. Night of Blood is the suggested first session. Related: [[greenskins-lore-digest]], [[wfrp4e-rules-digest]].

From the index (2026-11-19): book PDFs at J:\warhammer fantasy roleplay (folder access approved 2026-11-10); searchable text, index of all 19 books and the 4e DM rules digest at /mnt/project-files/wfrp-library/. Enemy Within vol 1 Enemy in Shadows IS owned (Foundry module, 2026-11-17); main books for vols 2-4 (Death on the Reik, Power Behind the Throne, Horned Rat) missing (PBtT Companion owned); some books are 2e. See also [[greenskins-lore-digest]].

**PDF folder sorted 2026-11-24** (Dustin: "organize the WHFRP folder into stuff that isn't available in foundry and what i already have"; he picked three folders): `J:\warhammer fantasy roleplay\1 - Already in my Foundry` (Core Rulebook folder, GM Screen, Up in Arms, Middenheim), `2 - Foundry module not owned` (Altdorf and Starter Set zips, Rough Nights, Buildings of the Reikland in Places & Perils, If Looks Could Kill in Ubersreik Adventures I, the EW vol 2-4 companions, Empire in Ruins), `3 - Not in Foundry` (Night of Blood, One-Shots, `2nd edition\` 2e books), `Duplicates` (byte-identical copies, __MACOSX). Malus folders, test folders, _research and WH40K left in place. Move log and undo: `_book-sort-2026-11-24\moves.csv`, `undo.ps1` (copies of the scripts in /mnt/project-files/wfrp-folder-sort/). No tool reads the PDFs; the layout is in the library index. Altdorf: Crown of the Empire and the Starter Set are only in zips, never turned into text.

**2026-11-27 (thread "Index the module books for the DM"; Dustin: "index all books except the ones that arent loaded as modules"):** checked: the DM ALREADY had every book loaded as a Foundry module indexed in its own library on the PC (`J:\warhammer fantasy roleplay\Malus DM\books\foundry_wfrp4e-{wom,up-in-arms,dwarfs,tribes,middenheim,soc,zoo,eis}.txt` + digests in dm-kit/digests + dm-kit/digests/library-index.md, made by tools/premium-module.mjs --text). Only the cloud copy here was stale, so those eight texts, foundry_premium-modules-items.json and fan_travel_distances.txt were copied into /mnt/project-files/wfrp-library/text/ and its README replaced with library-index.md's content. The DM's library is the PC one; keep the cloud copy in step when a module is bought.

**2027-01-02: four more modules** (Archives of the Empire I, II, III, Rough Nights & Hard Days; [[archives-rnhd-build]]). Their texts
`foundry_wfrp4e-archives1/2/3.txt` and `-rnhd.txt` are in the DM's `books/` on the PC and copied to /mnt/project-files/wfrp-library/text/
(12 module texts there now, 19 PDFs). Digests for the three Archives in dm-kit/digests; library-index.md lists all four. The Rough Nights
PDF still sits in folder `2 - Foundry module not owned` on the PC (not moved; its module is owned now).
