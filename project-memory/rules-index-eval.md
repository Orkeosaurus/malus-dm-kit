---
name: rules-index-eval
description: Dustin's "build a rules index" idea (12-14 ET), evaluated: barely shrinks the DM guide; his pick
---

Thread "Evaluate a rules index", 2026-12-14 9:44 PM ET. Dustin: "maybe you should build a rules index",
"evaluate the idea first", "would it lessen the burden on the dm guide".

**Measured (main 4380bd3):** guide 135,272 of 144,000 bytes; guide room B2 (running 12-14) moves ~10 KB of
fight how-to. "Rules: how we resolve things" is 13.1 KB but mostly table procedure (machine lines, what code
does, his rulings). Book rules restated in the guide: MY ESTIMATE 3-5 KB (outcomes, opposed, difficulty table,
Advantage, Prone list, Fortune/Resolve), used in nearly every conversation or there after a DM slip (Prone), so
moving them behind an index costs a look-up request each time (the guide-room "cap raise in disguise" rule).
The guide's "Look-ups" table (5.4 KB) is already an index of moved parts; 12 lines point to guide/rules or
corruption parts. Best case an index saves ~1-2 KB (stubs + Rules sources book list).

**Lookups today:** the DM greps whole book texts (Core 1.76 MB, two-column pages); the clerk has one file per
page and the Core's own index (pp. 346-350). Nov 16-23 the DM made 24 Grep calls in ~800 tool calls. Slips seen
were rules the DM thought it knew (Prone on a failed test, a day's walk, Fortune after a hit), not failed searches.

**DROPPED: Dustin picked "Drop it" on the card, 2026-12-14 9:49 PM ET. Don't re-propose.** No build; guide room
comes from guide room B2 and its "Next to move" list. Not picked: a code-built index for look-ups (accuracy,
not room), or one guide line pointing the DM at the Core's own index.
