---
name: book-of-grudges-build
description: Book of Grudges #144, LIVE, PASSED 12-27: how it works, its PC test, traps, what is owed
metadata:
  type: project
---

Thread "Build the Book of Grudges" (Opus 5.6). Spec #144 (CLOSED), brief `project-files/briefs/book-of-grudges.md`, decisions in
[[book-of-grudges-design]].

**LIVE, PASSED 12-27 ET** (main 7a3f8c4 to 716e140; his card "Yes, in its turn"; fifth full run 56/56, three real sandbox DM
turns in it; PC free from 6:50 PM ET, memory test thread told).

**What it is:** `grudges-engine.js` (rules), `grudges-view.js` (pages), `grudges.js` (window, sheet, DM lines, Do line).
`/grudges`, an Open button on the "Book of Grudges" trapping, `> Do: grudge <PC>, <culprit>`, `> Do: grudge tonight`, `> Do: grudge
legacy <dead>, for <new>`. Entries at `wfrp4e-dwarfs.grudges` (offence, perpetrator, restitution, date, blood, resolved: read in
the module's code, 7.2.0), extras at `world.malusGrudges`. Extra Fortune is taken by ready.js. A private DM line posts
`private: true` to /round-end (its words stay out of the bridge log).

**PC test:** `node dm-kit/build-test/grudges/test-grudges.mjs` (`--look` reads only; `--dm` adds three DM turns; about 4 min).

**Learned on the PC:**
- The Dwarf sheet's own Restitution button gives the XP at once and posts the Grudge in the public chat: in the player's window
  it now opens Settled in the book instead. A Gamemaster window keeps the module's own.
- WFRP4e does not log character creation's XP (every sheet: total 25 to 100, log empty): the legacy counts the log alone.
- Foundry's style shows through a page of our own: a dark bar on `thead`, buttons as full-width blocks, its own tick boxes. Set
  `thead/tr` backgrounds, `button{display:inline-flex}` and the ticks yourself; look.mjs now imitates it.
- `MalusTests.ask("quiet", true)` keeps the owed test's result from the DM too: switch it off before a DM turn.
- A test's player line must fit where the token stands, or the DM rightly holds the test back.
- The DM names private things in its reply unless the line it has BEFORE that reply says not to (HUSH in the status line).

**My calls, told to him:** legacy XP rounded down to 5; creation XP left out; the roll's card does not say whose name it is.

**Owed:** his look at the book on his own dwarf at a sandbox night. Found on the way, not this build's: Encumbrance reads NaN on
the real sheets of Gundrik, Lambert, Miri and Otto (trappings with no Encumbrance number); offered to him, not started.

Related: [[book-of-grudges-design]], [[pc-step]], [[build-queue]]
