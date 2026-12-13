# Handoff: routine blows #88, Build 1 (paused 2026-12-13, nothing coded yet)

Thread "Build routine blows Build 1", branch `claude/project-thread-r1i1dx` (at main fd55e86 plus this file).
Paused on the coordinator's word (three builds at a time until Jan 8) after reading the brief
(`blows-by-code.md`) and the code. No code is written. This is the plan the reading led to, so the
build can start coding at once. Nothing here is Dustin's decision; the brief's decisions stand.

## What the code does today (read 2026-12-13)

- `fight.js` `settle()` ends in `tellDM(mode, text)`: POST `/say {text, kind: "roll", mode}`. So do
  `onFailedShot`, `npcAttack`'s refusals and reload, `namedDamage`, `failed()`.
- `fight.js` `pollDM()` and `combat.js` `pollDM()` each read a DM history entry on their own. Attacks
  are not waited for: `npcAttack` returns after the roll, the result comes later through
  `onHandler` -> `onResult` (hold) -> `settle`. `combat.js` runs every `> Combat:` line at once.
- `> Move:` lines are cut by the bridge (`_take_do`, `do_lines.py`) and run as a Do chore before
  anything else; the entry carries `doSeq` and both pollers wait on `MalusNPC.ran(seq)`. Their place
  among the attack lines is lost.
- Bridge `say()` kind `roll`: `add("roll")`, then `_roll_take` (roll desk, never in a fight) or
  `_roll_to_dm` -> gather -> inbox -> `_one` -> the fight desk (`_desk_item`) or the DM (`_compose`,
  `_dm_turn`). The roll desk's telling is the model to copy: an inbox item (`rolldesk`), `_deliver(text,
  mark={"desk": "roll"})`, `roll_told` taken by `_take_prefix` as the "Told" block. The desk's prompts
  never carry the DM's prefix. `[fight brief]` is cut in `_take_table` (`FD.take_brief`).
- The guide is 148,610 bytes of a 149,000 cap (`test_pages.py`), and the brief forbids slimming it.

## Plan

**Foundry side**
- New pure `blows-engine.js` (tests in `tools/test/blows.test.mjs`): `routineWhy(facts)` (null, or the
  reason; one test per reason in the brief), the blow facts as plain data, `ordersOf`, `unplayed`.
- `settle()` and `onFailedShot` build the facts (Condition sets of both fighters snapshotted before
  and after, both on the tracker, not both PCs, notes empty, no crit, fumble, Oops!, Ward, nobody at 0,
  a PC not at `after * 3 <= max`) and send them as `blow` beside the text. The bridge answers
  `{blow: "told" | "dm"}`.
- One ordered player in `fight.js` for an entry that carries `orders` (below): move
  (`MalusNPC.runLine("move", ...)`), attack (`npcAttack`, then wait for that attack's result, about 5
  minutes at most for a PC's defence and hold), damage, combat (`combat.js` exposes its `run`;
  `combat.js` skips entries with `orders`). A 2 second beat after a told blow when more follows.
  While a run plays, any line that wakes the holder (not routine, refused, timed out) stops it and
  carries the lines not played, word for word. The switch on `dm`: routine results wake the holder
  and the run still plays on.
- After the entry: if a blow was told by code and the tracker's turn is still an NPC's, one wake
  line with the turn sheets. A PC's told attack outside a run: when it is that PC's turn and not a
  free attack, `nextTurn()`, then the wake line only if an NPC is next.

**Bridge side**
- `_take_do` keeps the piece's fight lines in written order (`orders`: move, attack, damage, combat).
  A Move written after the first Attack or `Combat: next` is left out of the Do chore and played by
  the fight player; leading Moves go as today. `_deliver` puts `orders` on the history entry.
- New pure `blows.py` with `test_blows.py`: the `[blow lines]` parser (unknown gap or `{part}` in a
  miss line refused, a name matching no foe kept unused), the picker (a line used once; foe names
  match by prefix as `> Combat: start`), the facts sentence, the "Told" and notice blocks.
- `_take_table` cuts `[blow lines]` beside the brief, for the DM and the desk (top-ups); an open
  block holds the early beat. The set starts over when a reply starts a fight (lines of that same
  turn kept) and on a new session.
- `say(..., blow=)`: routine and the mode's switch on `code` puts a `blow` item on the inbox; the
  worker tells it (`_deliver`, mark `desk: "blow"`), keeps the result line for the "Told" block (taken
  by `_take_prefix` for the DM and by `_desk_item` for the desk, sheets stripped), and logs
  `usage.jsonl` kind `blow` and `logs/blows.log`. A kind that ran out and refused lines ride once on
  the holder's next prompt.
- `blows-config.json` (both `dm`), `BLOW_HOLD`, `GET/POST /blows`, `usage_report.py`, `check_malus.py`.

**Guide, inside the cap**
- The how-to for blow lines goes in a part, `guide/fights/blow-lines.md` (in `parts.json`), and code
  brings it with the "Combat started" message whenever the set has no lines for the fight's foes, so
  a fight that began without them asks for a top-up. The guide's three fight sections change by a
  sentence or two each (the run in "Combat", the block in "The fight brief", the "Told" block).
  `fight/HEAD.md` gets the same in short, inside its own cap.

**Readings to tell Dustin (his to overrule)**
- `{pc}` is the PC's first name (the token's name without "(Tutorial)", first word).
- An NPC's blow on another NPC (a hireling) is told by its facts alone: no line kind fits it.
- A PC's defence in a run is waited for about 5 minutes, then the run stops and the holder is told.

**Tests still to write**: `dm-kit/build-test/blows/count-blows.mjs` (step 0), `test-blows.mjs`.

## PC queue

PC tests run one at a time, in this order: #106, practice players B2, #82 B1, #85 B1, #86, **#88 B1**,
#90 B1, #91, #93 B1, #94 B1, #96, #98 B1. Before this build's PC step: every earlier one merged,
rebase on main, test, merge only on a pass. It shares `fight.js`, `combat.js`, `bridge.py`,
`fight_desk.py` and the guide with #85, #86 and others, so expect a rebase with clashes.
