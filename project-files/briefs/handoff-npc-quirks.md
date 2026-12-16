> BUILT in the cloud 2026-12-16; this pause note is history. The state of the build is in `npc-quirks.md`, "Build notes".

# Handoff: rolled character for recurring NPCs (#96)

Paused 2026-12-13 03:05Z on the coordinator's word (three builds at a time). Branch `claude/project-thread-fqixtu`.
Brief: `project-files/briefs/npc-quirks.md`. Nothing of the build itself is written yet; the reading is done.

## On the branch

- `b64991b` cherry-picked from the nemesis traits #98 thread (branch `claude/project-thread-27ndmg`): the shared card
  route, `dm-kit/panel/rolled.py` (`line`, `parse`, `write`, `read`, `apply`), its tests, and the bridge's
  `GET /rolled?mode=&card=` and `POST /rolled {mode, answer}`. Agreed between the two threads: #98 owns that file;
  this build only calls it. The helper posts its own answer to `/rolled`, so the card is written however the helper
  was called. `apply` writes a card whose `rolled:` is blank, `owed` or the same value, and refuses any other.
- This file.

## The plan (decided while reading, not yet coded)

- **`dm-kit/panel/npc_cards.py`**: parse `rolled`; `owed(card)` pure (source starts "improvised", status alive, no
  `rolled` value, no greenskin or creature word in `role`, `seen_as` or `name`); the summary's "Rolled:" piece
  (Trait, Motivation, Ambition, Quirk, Looks, Manner; summary limit 600 to 800 when it has one).
- **`dm-kit/panel/notes.py`**: `_card` sets `rolled: owed` on an owed card before it writes it; `set_card_lines`
  adds `rolled: owed` when a meet answer names `met` as not yet and the card is owed.
- **`dm-kit/panel/bridge.py`**: an owed pass at the top of `_compose` (not for the fight desk): list `owed` cards in
  `_note_paths()`; when `_do_blocked()` is None, run one "do" chore of `> Do: DM Helper quirks {"card": "<slug>",
  "owed": true}` lines (as `_do_job` does), wait about 10 s, back off 5 minutes after no answer; then read the cards
  again and put one line a rolled card in `do_facts` ("Rolled for <name> ...; what the table has already seen of
  them stands"). Keep the slugs seen owed, so a roll that lands after the wait is still told. A helper answer that
  says the person is a creature: the pass blanks `rolled:` itself with `notes.set_meta` (never `none`, which would
  block #98's `nemesis`). Also `GET /quirks?mode=&card=`: the card's name, role, seen_as, actor, source, status,
  met, rolled value and lines, and `taken` (the Trait, Motivation, Ambition, Quirk, Looks and Manner texts on the
  other living cards of that space).
- **`dm-kit/hand/do.json`**: `"quirks": {}` under DM Helper (#98 adds `nemesis` on its own line; settle at merge).
- **New `dm-kit/voice/foundry-module/malus-narrator/quirks.js`** (keeps the shared `dm-helper.js` diff to a loader
  line and one `case "quirks"`): the table list (label, table name, book, who it fits), the species reading
  (`actor.system.details.species.value`; the card's `actor:`, else a token whose `flags.world.malusLook.card` is the
  slug), the redraws (no doubles, up to three; "mistaken for a Dwarf" on a Dwarf, "... an Elf" on an Elf), dice
  inside a result rolled, short text (Looks and Manner: first sentence and the roll), pipes turned to slashes, the
  hireling copy from the hire record (`findRolled`, the ledger), an own actor's GM notes, and `again`, `drop`,
  `species`, `none`. Draws are silent (`table.roll()`, never `draw`). The Dwarf's eyes and hair: of two tables with
  one name, the one whose folder or flags say dwarf, else the 1d100 one. The Dwarf book's homeland +/-5 is left out
  unless the PC shows it is cheap to read (say so in the build notes).
- **Guide**: new `dm-kit/guide/people/rolled.md` (3 KB at most) in `parts.json` with event `rolled` (a trigger in
  `panel/pages.py` on the bridge's "Rolled for" line) and tool `DM Helper/quirks`; "Every NPC has a reason" in
  `dm-kit/CLAUDE.md` reworded at the same length; one line in `guide/hirelings/hiring.md`,
  `digests/tables-index.md`, `npcs/README.md`, `npcs/_template.md` and the sandbox's copies.
- **Tests**: `test_notes.py`, `test_npc_cards.py`, `test_pages.py`, new `tools/test/dm-helper-quirks.test.mjs`
  (mock as `dm-helper-table.test.mjs`; set `globalThis.MalusQuirks` from the module file first), and the PC test
  `dm-kit/build-test/npc-quirks/`.

## PC queue

PC tests run one at a time in this order: #106 (passed 12-13), practice players B2, #82 B1, #85 B1, #86, #88 B1,
#90 B1, #91, #93 B1, #94 B1, #96, #98 B1. Before this build's PC step: every earlier one merged, rebase on main.
