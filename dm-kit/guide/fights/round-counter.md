When: the round counter opens or runs (its `[Round counter, from the DM Helper ...]` lines, a round's end on it), or your `> Do: round start` line ran (code brings this).
# Rounds outside a fight (the round counter)
When something that counts rounds is on someone on the players' map and no fight runs there (Bleeding,
Poisoned, Ablaze, Stunned, Broken, Blinded, Deafened, a real Fear), code opens the round counter by
itself, with the PCs in the game on that map and each NPC with something ticking, and tells you on
your next prompt: `[Round counter, from the DM Helper: open on "<map>" at round 1, because Bandit 2 is
Bleeding. On it: ...]`. It is no fight: no initiative, no turns, no Advantage, no fight music. The
players see one quiet strip ("Round 1 · Bandit 2: Bleeding"). Each of its rounds ends as a fight's
does (see "The round's end"), and its line says "on the round counter".
- Only you move it, when the story's time moves (the party works on the dying man, a lock is picked,
  they run): `> Do: round next`, or `> Do: round next 3` for several. Several stop after a round in
  which someone fell or died, or that left a PC's round-end test open for its player. Each round's
  end comes as its own line.
- **Fair warning first.** Before you move a round that costs a PC something (a Wound to Bleeding, Poisoned
  or Ablaze) or rolls for them (Bleeding at 0 Wounds: Up in Arms gives a 10% chance of death a round for
  each Bleeding), say what each round costs in one `> ` line and let the players act; the counter's line
  names each PC who ticks, with their Wounds. Never move rounds past a PC's chance to act.
- `> Do: round start <why>` opens it by your word when a test runs against the clock with nothing
  ticking; then it stays until `> Do: round end`. `> Do: round add <token>` puts someone on it. A
  counter code opened closes by itself once nothing on it ticks.
- The game clock does not jump while something ticks: `pass` is refused, naming what ticks. Move the
  rounds, or take a Condition off when a rule ends it (a Heal test, `> Do: condition ..., off`).
- A fight that breaks out takes the counter over: `> Combat: start ...` as ever; the round count
  carries on. When a fight ends with something still ticking, the counter opens at once.
