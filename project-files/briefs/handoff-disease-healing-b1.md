# Handoff: disease and healing (#94) Build 1

Paused 2026-12-13 on the coordinator's word (the swarm runs three builds at a time; this one waits its turn).
Branch `claude/project-thread-c4nsmu`, started from main fd55e86. Brief: `disease-and-healing.md`.
PC test order: after magic #93 Build 1. Nothing is on `main` and nothing reached the PC.

## Done on the branch

- `dm-kit/panel/npc_cards.py` `recurring(cards)` and the bridge's `GET /recurring[?mode=tutorial]`:
  the living NPC cards that name an actor, `{cards: [{slug, name, actor}]}`. Tests in
  `test_npc_cards.py` (class `Recurring`), passing.

## Not started (everything else in the brief's Build 1)

## The plan the reading settled on

- **Shape, as food and water (#80):** a pure `malus-narrator/sick-engine.js` with
  `tools/test/sick-engine.test.mjs`, and its hands `sick.js` as `globalThis.MalusSick`
  (`plan`, `days`, `dueText`, `healLine`, the Heal outcome, the rest offer). The DM Helper's `pass`
  and `tick` call it beside `MalusFood` (dm-helper.js about lines 1658-1736); dawns come from
  `food-engine.js` `dawnsIn`. A state flag on each sheet keeps the last dawn counted, so a recurring
  NPC missed while the bridge was down catches up once.
- **Tests by code (#90 Build 1) is the foundation.** Its seam, as its thread gave it (branch
  `claude/project-thread-o7r2rp`, `malus-narrator/tests.js`, `globalThis.MalusTests`):
  `giveTest(actor, {skill, difficulty, why, asker, data, hidden})` gives `{state: "rolled", result}`
  for an NPC or hireling and `{state: "owed", id}` for a PC; `onResult(asker, handler)` runs once in
  the table GM's window and its string joins the DM's result line; `owed({actor, asker})`,
  `owedLine()`, `dropOwed()`; `rollNPC(actor, {..., hidden})`. The DM Helper action is
  `roll {who, test|target, difficulty, mod, why, hidden}`: add `on: "<patient>"` there after
  rebasing on it. Its Build 1 does not change the `> Test for` grammar, so the Heal endings
  (`on <patient>`, `staunch`, `dressed`, `tend`) go in `panel.js` `parseTests`.
- **The Lingering test** is given with `giveTest` (owed by a PC, rolled for anyone else) and code
  applies the book's result (Core p. 189: pass ends it, 0 to -1 SL 1d10 more days, -2 to -5 a
  Festering Wound, -6 or worse Blood Rot), not the system's `finishDuration` window, which would open
  where nobody answers. Every other day is the system's own `decrement()`.
- **The rest offer** is our own button (an Average Endurance Test titled Rest, no system rest flag,
  so the card has no "Apply Healing" to press a second time); the roller's window writes the result
  on its own actor and the table GM's window applies it, as food's test does.
- **`> Heal: <token>, N[, reason]`** is read where `> Damage:` is (`fight.js` `pollDM`), and added
  to the machine-line lists in `story.js`, `roll_desk.py` and `practice_checks.py`.
- **Daily symptoms for `symptoms.json`** (Core pp. 188-190): Blight (Very Easy +60, Moderate Easy
  +40, Severe Average +20, or death: the DM's), Gangrene (Average +20; fails past Toughness Bonus
  lose the part: the DM's), Wounded (the book prints "Easy (+20)"; the plan uses the number, +20;
  a fail is a Festering Wound unless one is there; a passed `tend` Heal saves the test). To tell
  Dustin as a reading.
- **The guide** has 390 bytes to spare under its 149,000 cap: the how-to goes in
  `guide/rules/sickness.md` and the rule lines must be paid for by cutting by-hand steps.
