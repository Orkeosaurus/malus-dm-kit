---
name: npc-quirks-build
description: Rolled character for recurring NPCs #96 as built, PC step PASSED 2026-12-16: what it does, PC facts, what is owed
metadata:
  type: project
---

Thread "Build rolled character for recurring NPCs" (Fable medium, 2026-12-16). Design: [[npc-quirks-design]].
**LIVE, PC step PASSED 2026-12-16** (run 3 at b9c62ba; main 0342f40 to b9c62ba). #96 closed. Brief
`project-files/briefs/npc-quirks.md` has "Build notes".

**What it does:** an improvised living person's card is marked `rolled: owed` (a `[card]` block, a meet that turns
it met, or a blank `rolled:` line on a card written by hand: the template has the line, older cards have none and
are left alone). Before the DM's next prompt the bridge (`panel/quirks.py`, 12 s wait at most, 4 cards a prompt) has
the DM Helper's `quirks` action (`malus-narrator/quirks.js`) draw one silent result a table; the helper posts the
card line to `POST /rolled` (`panel/rolled.py`, shared with nemesis #98); the DM gets one hidden line and
`guide/people/rolled.md`. `quirks {card}`, `{card, species}`, `{card, none}` (Do line or tool); `again`, `drop` (tool
only). Hirelings copy their hire record (found by name or alias); creatures and greenskins never rolled.

**PC facts (keep):**
- The sandbox DM made its card with the Write tool and met the person by a direct tool call (no `[card]` block, no Do
  line), so nothing passed the bridge: any card-marking must also work from the file alone.
- The test's reload of the hidden Claude login lost the login once (`node tools/start-foundry.mjs` brought it back):
  reload only when the page runs a stale BUILD.
- A bridge restarted from a Remote Control session may stop when that session ends.
- World CLI was unpaired again on 12-16 (re-pairing needs Dustin's yes).
- Run 1 built a hireling actor "Else Wispoldt (Porter)" (sandbox-flagged, folder Sandbox); not checked whether the
  sandbox reset binned it (World CLI unpaired).

**Left out / owed:** Dwarf homeland +/-5 on hair and eyes; no guard against the pass and the DM's own call rolling one
card in the same seconds; Up in Arms' quirk entries say "The Hireling..." on a non-hireling's card (book wording, kept);
his look at a sandbox night.

Related: [[nemesis-traits-design]], [[build-queue]], [[pc-step]]
