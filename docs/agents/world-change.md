# World change files

A build's one-off change to the Malus world's data (make an NPC, give a scene two walls, move a
journal, set an ownership) is a **world change file** in `world-changes/`, run in the PC step by
`node tools/world-change.mjs run <file>`. The runner sends it through World CLI (`fvtt-world-cli`
1.4.0, pinned) to the hidden Claude login. Brief: `project-files/briefs/world-cli.md` (Dustin's
eleven decisions, 2026-11-19 and 2026-11-20).

Not for: the DM at the table (Ninjo's MCP and the world macros), loading macros (`tools/deploy.ps1`),
testing our own tools (`dm-kit/build-test/<build>/`), and anything that needs code: a setting, a
macro run, a module switch. Those stay scripts on the hidden login, with a header line saying why
World CLI could not do it.

## The rules

- **A build never deletes from the world. It bins.** `bin` moves a whole document into a
  "Build bin" folder, renamed `(bin) <name>`; `remove` takes a thing off a scene, actor, journal,
  table or playlist after saving the whole parent. Dustin empties the bin himself.
- **No macros, no settings, no users, no files, no chat, no combat.** The runner refuses them in
  `lint`; the browser's own policy refuses them again (`tools/world-cli/policy.json`).
- **Player characters are guarded.** A step that touches a player character (a sheet a player
  login owns, the PC played from the GM login, or a sheet a sandbox copy was made from) stops the
  run before the backup unless the file names it in `pcs` with Dustin's words in `pcsWord`. The
  sandbox's "(Tutorial)" copies are not player characters.
- **Ids are never typed from memory.** Name things and let the runner look them up; a lookup must
  hit exactly one, or the run stops before any write.
- **Nothing is made twice.** A step that makes a document names it; if that name is already in
  that folder, the step counts as done.
- Never when players are in: every mode but `lint` stops unless `tools/game-on.mjs` says `off`.

## The file

`world-changes/<yyyy-mm-dd>-<build>-<what>.json`, one change per file, in git for good.

    {
      "build": "token-placement",
      "thread": "Fix where tokens land",
      "why": "Give the Seven Rays Inn its two missing door walls",
      "worldCli": "1.4.0",
      "pcs": [],
      "steps": [
        { "id": "inn", "read": "scene.get", "params": { "sceneId": { "$id": { "scene": "The Seven Rays Inn", "in": "Places" } } } },
        { "id": "door-a", "command": "scene.wall.create",
          "params": { "sceneId": { "$from": "inn.scene.id" }, "data": { "c": [1200, 800, 1300, 800], "door": 1 } } }
      ],
      "check": [
        { "read": "scene.wall.list", "params": { "sceneId": { "$from": "inn.scene.id" } }, "expect": { "count": 14 } }
      ],
      "notes": "free text, optional"
    }

Top-level fields: `build`, `thread`, `why` (all required), `worldCli` (`"1.4.0"`), `pcs` (`[]`
unless Dustin said so), `pcsWord` (`{ "words": "...", "date": "yyyy-mm-dd" }`, required when `pcs`
names anyone), `steps`, `check`, `notes`. Unknown fields fail `lint`.

### Steps

Each step has an `id` (letters, digits, `-`, `_`), one of the five kinds below, and an optional
`note`.

| Kind | Shape | Does |
| --- | --- | --- |
| `read` | `{ "id", "read": "<command>", "params" }` | A read-only World CLI command; its result is there for later `$from`. |
| `command` | `{ "id", "command": "<command>", "params" }` | One write: create, update, clone, import-from-compendium or ownership.set. |
| `bin` | `{ "id", "bin": { "<family>": <name or ref>, "in": "<folder>" }, "tokens": "leave" \| "remove" }` | Whole document to the Build bin. `tokens` is for an actor whose tokens stand on scenes. |
| `unbin` | `{ "id", "unbin": { "<family>": <ref> } }` | Back to its old name and folder (read from the bin flag). |
| `remove` | `{ "id", "remove": { "<family.thing>": <id or ref>, "of": <parent> } }` | One embedded thing, after the whole parent is saved. |

`command` and `params` are a World CLI request exactly as its schema gives it:
`tools/world-cli/commands-1.4.0.json` holds every command's params (for example
`actor.update` takes `actorId` and `patch`; `scene.token.create` takes `sceneId` and `data`).
`dryRun` and `idempotencyKey` are the runner's, never the file's. A change file never activates a
scene.

Families: `actor`, `item`, `journal`, `scene`, `table`, `playlist`, `cards`, `folder`. What `remove`
may take (decision 7): `scene.token`, `scene.wall`, `scene.light`, `scene.sound`, `scene.note`,
`scene.drawing`, `scene.tile`, `scene.region`, `actor.item`, `actor.effect`, `journal.page`,
`table.result`, `playlist.sound`.

### Lookups and values from earlier steps

- `{ "$id": { "actor": "Marta Holz", "in": "Sandbox" } }`: the id of the one actor of that exact
  name (in that folder; `"in": null` means outside any folder). Any family above works.
- `{ "$id": { "folder": "World CLI trial", "type": "Actor" } }`: a folder needs its document type
  (Actor, Item, JournalEntry, Scene, RollTable, Playlist, Cards).
- `{ "$id": { "scene.token": "Marta Holz", "of": "The Old Toll Inn" } }`: a named thing on a
  document (`scene.token`, `scene.level`, `scene.region`, `actor.item`, `actor.effect`,
  `journal.page`, `playlist.sound`, `cards.card`). `of` is a name or another `$id`/`$from`.
  When a document holds several of one name (a bestiary sheet's two Armour traits), `"nth": 0`
  takes the first in the order the document keeps them, `1` the second, and so on.
  Walls and lights have no names: take their ids from a `read` with `$from`.
- `{ "$id": { "compendium": "Rope (10 yards)", "pack": "wfrp4e-core.items" } }`: a compendium
  entry by exact name, in one pack, or `"from": "wfrp4e-core"` (with `"type": "Item"`) across a
  module's packs. Two hits stop: name the pack. One pack can hold several entries of one name,
  each its own type (Frenzy the trait, the talent and the psychology): `"entryType": "trait"` takes
  the one of that type. `{ "$pack": { ...the same } }` gives the id of the
  pack that entry is in, for an import's `pack`.
- `{ "$from": "clone.scene.id" }`: a value from an earlier step's result, by path (`.0.` for a
  list's first element). A make step's result holds the new document under its family's name
  (`scene`, `actor`, `journal`, `wall`, `token`...).

### Checks

`check` is a list of reads run after the steps: `{ "read", "params", "expect", "note" }`, where
`expect` holds one or more of `"count": N` (rows in a list), `"exists": "<path>"` and
`"equals": { "<path>": <value> }`. A file with no check passes `lint` with a warning: give it one.
A list's `name` filter matches part of a name, so a `count` on it also counts "The Old Mill,
cellar" when it asks for "The Old Mill": check one named document with a `get` and an `$id`
lookup instead (the lookup must hit exactly one). A step whose own write moves its document out
of the folder its lookup names (`"in"`) cannot be found again on a rerun: look it up by name alone.

## Reading the world from a cloud thread

A cloud thread cannot see the world. Ask the PC step to run a read, spelled like this (on the
allow-list, prints JSON):

    node tools/world-change.mjs read actor.list name=Marta
    node tools/world-change.mjs read scene.wall.list sceneId=<id from the line above>
    node tools/world-change.mjs read compendium.index pack=wfrp4e-core.items name="Rope (10 yards)" exact=true

Params are `key=value`, each value read by the command's schema (a list is split at commas), so no
JSON quotes are needed: PowerShell 5.1 strips the inner quotes of a JSON argument and the read
fails with "Expected property name". One JSON argument still works from Git Bash. `read` takes
plain params (no `$id`) and refuses every command that changes things or acts on a screen. List
name filters are case-insensitive and match part of a name (`compendium.index` also takes
`exact=true`).

## Modes

| Mode | Use |
| --- | --- |
| `lint <file> [...]` | Needs no Foundry. Run it in the cloud on every file before the push (`node --test tools/test/*.test.mjs` lints all of `world-changes/` too). |
| `look <file>` | Finds every name, runs the reads, says what would be touched. Writes nothing. |
| `rehearse <file>` | `look`, then each write as a World CLI dry run. A step on a thing an earlier step will make "waits". |
| `run <file>` | Game check, helper, connection and policy check, rehearse, world backup, the steps one by one, the checks. Stops at the first thing that is not right. |
| `picture <scene name>` | A drawing of the scene from its documents (hidden tokens and secret doors too) into `world-change-runs\pictures\`. |
| `bin-list` | What is in the Build bin, with the build and date that put it there. |
| `restore <run folder> [<step id>]` | Undo a run (or one step) from its records: fields patched back, made things binned, removed things made again (with new ids). |

The run folder is `C:\Users\daldr\FoundryMCP\world-change-runs\<file name>\<time>-<mode>\`:
`report.json`, `before\` (each touched document as it was) and the file's record
(`..\ledger.json`, what each step made). A file's backup of `Data\worlds\malus` goes to
`J:\Malus Backups\malus-world-change\` (the newest five kept); a file of reads only takes none.

## When a run stops

The report names each step done, skipped or failed, with World CLI's exact error. Fix the file in
the cloud and push; the rerun skips the steps that were done (the record knows them by name and
content). A write that failed after its dry run passed may be half made: the record marks it, and
a rerun stops there until the step is mended (read what is there first) or dropped. A step whose
file text changed counts as new.

World CLI reads every write back. An `INTERNAL_ERROR` with `details.paths` means Foundry stored
something other than what was sent: often a false alarm (a bare `&` stored as `&amp;`). Read the
document before deciding.

**The pairing.** The hidden login's browser loses World CLI's pairing at some restarts (2026-12-19
finding, brief `project-files/briefs/world-cli-keep-pairing.md`). Every run puts the saved copy
(`FoundryMCP\world-cli\malus-pairing.json`, a secret, never in the repo) back by itself and says
so. Only "World CLI is not paired: ... re-pair" needs `node tools/world-cli/install.mjs enable`,
on Dustin's word; `install.mjs check` shows the pairing and the saved copy.

## What the sandbox trial found

PC step B (`project-files/briefs/world-cli-pc-steps.md`), 2026-11-20. A WFRP4e question that
opens on the hidden login waits for an answer nobody gives: World CLI stops after 90 seconds with
`DAEMON_UNAVAILABLE` "Timed out waiting for daemon response", and nothing is made.

- **An NPC or creature is never made from nothing.** `actor.create` of an `npc` or `creature`
  asks "Add Basic Skills?" (WFRP4e does that for any such actor made with no items), so `lint`
  refuses it. Make it with `actor.import-from-compendium` from a book stat block (a nameless
  person is the Core "Human", as the Scene Maker does) with `patch` for its name, folder and
  numbers, or `actor.clone` of an NPC that has items, then update it. A `vehicle` gets no
  starting items and may be made from `data`.
- **Items that may ask** (from the WFRP4e 10.1.2 source, the trial tries the plain ones): a skill
  with `(Any)` in its name or a grouped skill with no specialisation (it asks which; `lint` refuses both, and a
  skill printed bare takes `system.grouped.value` `"noSpec"` in its patch), an item
  whose effect has a script that runs on creation (often a choice), a critical wound or injury
  with no location (it asks where), and career items (advancement). Prefer making items from
  `data` over `actor.item.import-from-compendium` for anything that carries an effect.

- **An item whose effect runs a script on creation hangs** when imported onto an actor: the trial's
  probe, the Core talent "Acute Sense", timed out after 90 seconds (the record marks the step as
  maybe half made, so a rerun stops there until it is mended). Plain entries with no effects (a
  trapping, a weapon, an armour piece, a skill with no specialisation, a talent) went through clean.
  The question it leaves open on the hidden login does no harm and goes at its next reload.
- **A bare `&` in a journal page** was stored and read back right in 1.4.0 (no `INTERNAL_ERROR`).
- **A binned actor's tokens stay on their scenes** under the old name; the DM Helper's `status` no
  longer lists the actor. Use `"tokens": "remove"` on the bin step when a token should go too.
- **A scene's background, background colour, foreground, foreground elevation and fog overlay**
  live on each of its levels in Foundry v14, and World CLI refuses them on the scene itself (the
  first real change file met this, 2026-11-20). `lint` refuses them too: for a new scene give them
  in `data.levels` (`[{ "name": "Ground", "background": { "src": "...", "color": "#000000" } }]`);
  for an existing one use `scene.level.update` (`scene.level.list` gives the level ids).
- **Foundry v14 has no `fog.exploration`** on a scene: it is dropped without a word, and World
  CLI's read-back does not see it (the GM screen change file, 2026-11-20). Fog exploration is
  `fog.mode`; read a scene set as wanted with `scene.get` and copy it. `lint` warns.
- **Restore** brings a removed token or wall back with a new id: anything that names the old id
  (a DM kit note, a watch) needs the new one.

The trial passed on 2026-11-20 (`trial.mjs check`: 0 fail; the report is
`C:\Users\daldr\FoundryMCP\world-change-runs\trial\trial-report.json` on the PC). Its NPC,
journals and cave are in the Build bin; the empty "World CLI trial" folders stay.
