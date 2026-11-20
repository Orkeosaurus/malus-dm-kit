---
name: handouts-facts
description: Facts read off the PC and the code on 2026-11-20 for the handouts design - where the modules' own handout pictures are, how Polyglot scrambles journal text by Read/Write, which fonts exist, how today's handouts behave
metadata:
  type: reference
  modified: 2026-11-20T10:36:48.167Z
---

Read on 2026-11-20 through folder access to `C:\Users\daldr\AppData\Local\FoundryVTT` (read only) and from the repo at main 9ea6e79. For the design in [[handouts-design]].

- **Book handout pictures:** `Data\modules\wfrp4e-eis\assets\handouts\handout-1.webp` to `handout-11.webp` plus `purple-hand.webp`; `Data\modules\wfrp4e-middenheim\assets\handouts\` has `gotthards-note`, `guild-license`, `nikse-letter`, `rudolf-wanted` (all .webp). The Core and Sea of Claws modules have no `handouts` folder. Winds of Magic, Up in Arms, Dwarfs, Tribes and the Imperial Zoo were not looked at.
- **Polyglot 2.10.4** (module.json: minimum and verified 14). Its WFRP4e provider: a character is literate when it has a talent with the name in Polyglot's setting "Read/Write Talent" (default "Read/Write"), and then reads every language it has a `Language (X)` skill for. Journal text inside `<span class="polyglot-journal" data-language="x">` is shown as script in that language's font to a viewer who is not a GM, not the entry's owner and not literate in x (`scrambleSpansV2`; it replaces the span's text, so a span must not hold paragraphs). `malus-narrator/common-tongue.js` already adds the common tongue and the species' native tongue for every PC, to the written set too when the PC is literate.
- **Fonts on the PC:** `Data\systems\wfrp4e\fonts` has Caslon Antique, Adobe Caslon Pro, Adobe Jenson, Century Schoolbook, Lusitana, Nodesto Caps; Polyglot's `fonts` has Olde English and the script fonts. No handwriting font anywhere.
- **Who can read:** Gundrik has Read/Write ([[player-character-gundrik]]). Miri's and Lambert's sheets were not read.
- **How handouts behave today:** the table GM window polls the bridge every 4 s (`handouts.js`), so a handout pops up within seconds of the DM writing the file, mid-turn, before the reply is delivered; a file needs `for`, and `"show": false` still shares the journal; the Gamemaster login can open every handout; the sandbox notice board is a map note made by `sandbox.js` `noticePin`.
- **Core p. 142, Read/Write:** "You are one of the rare literate individuals in the Old World. You are assumed to be able to read and write (if appropriate) all of the Languages you can speak."

Related: [[foundry-setup]], [[module-vetting]]
