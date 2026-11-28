---
name: leaping-falling
description: Leaping and falling (Core p. 166) in the DM's rules and falls rolled by code ("> Damage: <token>, fall of N yards"), built 2026-11-28; the book's numbers and the PC step's state
metadata:
  type: project
  modified: 2026-11-28T10:23:49.746Z
---

Dustin 2026-11-28 (project chat list): "test leaping and falling". Thread "Test leaping and falling".

**The book (so nobody re-reads it):** Core p. 166. Leap your Movement in feet with no test; farther is Athletics,
Average (+20) with a run-up of at least Movement in yards, Challenging (+0) without; a pass adds 1 foot per SL,
6 inches at +0 SL. Strong Legs (p. 146) adds its level to that SL. Fall: 1d10 + 3 per yard, less TB, never AP;
more Wounds lost than TB gives Prone. Jumping down on purpose: Average Athletics first, a pass counts 1 yard less
+1 per SL, 0 or less = no damage. Catfall (p. 134) gives the same test on ANY fall (+1 SL a level on a pass, the
"Tests" rule p. 132). A failed Climb does not make you fall by any Core rule (p. 165): that is the DM's call.
Up in Arms: falling off a mount is a 2-yard fall. Foundry adds the system's minimum 1 Wound (Core p. 159 has it too).

**Gaps found:** the DM's example `> Damage: <PC>, 6, left leg, falling` took armour off; the d10 had no roller;
the Prone and the yard sums were the DM's own; a "fall of 4 yards" line was silently ignored; leaping was only in
the digest.

**Built (pushed to main a87fe79, a4cf556, 57566c1):** fight.js reads `> Damage: <token>, fall of N yards[, landed +S
SL]` (also "fell 1 yard", "a 3-yard fall", feet in whole yards), rolls 1d10 + 3 a yard in the open, ignores armour,
rolls a hit location (only a Critical Wound uses it), sets Prone when lost > TB; a number with the word "falling"
is a fall too (never "falling rocks"). DM guide: "Leaping and falling (Core p. 166)" bullet in "Rules: how we
resolve things" (fight desk gets it); "When to roll" points there; Strong Legs as `+1 SL Strong Legs`, Catfall as
`+N SB Catfall` (gold button never ticks them; the PC test reads the system's scripts to confirm). My reading, told
to Dustin: the one leaping rule covers a jump up to a ledge too. Sandbox test card line "leap-fall".
PC test: `node dm-kit/build-test/leap-fall/test-leap-fall.mjs` (`--no-turn` no DM usage; `--no-foundry --only a-e`).

**State: PASSED and LIVE 2026-11-28** at 57566c1 (PC step: sync green, deploy clean, GM window reloaded, world backup
malus-20261128-102520; `--no-turn` all passed, five DM turns all passed). Read on the PC: Strong Legs' script is a
dialog `slBonus++` ("Athletics Tests involving Leaping"), Catfall's a dialog `successBonus++` plus a rollTest note;
neither ticks itself, so the line must carry them. Not seen: a fall's Critical Wound at 0 Wounds (rolled a 1); that and
a fall/leap in a real fight are in #79 (comment 2026-11-28). Test fix 4e54b1b (turn d's roll matched to +2 SL). No PC has
Catfall or Strong Legs. Thread closed on his word ("yes", 2026-11-28 10:29 UTC).

Related: [[failed-tests-no-prone]], [[fights-by-code-build]], [[future-fight-rules-test]], [[sandbox-design]]
