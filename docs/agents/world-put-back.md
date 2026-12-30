# Putting a copy of the world back

Read this before you put any copy of the Malus world in place of the live one. Brief:
`project-files/briefs/game-night-safety.md` (Dustin, 2026-12-28).

**Only on Dustin's typed word, in the thread that does it** ("put back the 9:30 copy"). A card tap does not reach a PC
session, and no build, test or clean-up ever does this by itself. Nothing is deleted at any step.

## What copies there are

| Set, in `J:\Malus Backups\` | Made | Holds | Proved to open |
| --- | --- | --- | --- |
| `malus-world-play` | every 30 minutes while the world changes (`tools/play-copy.mjs`), newest 8 and the last of each of 5 days | the database (`data\`) and `world.json` | every one, before it gets its name (`copy.json` inside says what it holds) |
| `malus-world` | each Start Malus, before Foundry opens, newest 10 | the whole world folder | on demand: `node tools/play-copy.mjs --prove <folder>` |
| `malus-world-change`, `malus-world-builds` | before a World CLI run, by hand in a PC step | the database or the whole folder | on demand, the same way |

`node tools/world-copy/put-back.mjs` lists the first two sets, newest first. A folder ending `.failed` is a copy that did
not open: it is kept for a look and is never put back (the script refuses it).

## Which copy

The newest one from before the damage. A copy made in play is at most 30 minutes behind the table; say to Dustin how
much play is lost before he says yes. If the damage is to pictures or other files outside `data\`, the play copies do not
hold them: take the files from the newest `malus-world` copy by hand (copy, never move).

## Steps (a PC session, in the clone)

1. **No player in the game** (`node tools/game-on.mjs` prints `off`), and tell Dustin the table closes for a few minutes.
2. **Close Foundry.** Dustin closes its window (the server ends with it). The hidden Claude login and the bridge may
   stay: with the server gone they hold nothing of the world. `node tools/start-foundry.mjs` brings all back at the end.
3. **Look first.** `node tools/world-copy/put-back.mjs <copy name>` changes nothing: it opens the copy, checks it is of
   this world and that Foundry is closed, and prints where the live database would go. It must end `READY`.
4. **Do it.** `node tools/world-copy/put-back.mjs <copy name> --go`. It
   - moves the live `data\` whole to `B:\Malus\FoundryVTT\set-aside\malus-<date>\` (the same disk, so the move is one
     step) with a copy of `world.json`;
   - copies the chosen copy's `data\` and `world.json` into the world;
   - opens the world in place and counts its documents against the copy. If they differ, what arrived is set beside the
     set-aside database and the old one is moved back: the world is as it was, and it ends `FAILED`.
   It ends `PASS` and prints the one command that undoes it (the set-aside folder is itself a copy it can put back).
5. **Start Malus** (`node tools/start-foundry.mjs`), then check with Dustin in the game that the world is the one he
   expects: the scene, the party's Wounds, the last chat lines.
6. **Records.** The DM's own files (campaign log, NPC cards, notes) are not part of the world and were not turned back:
   tell the DM, in one prompt from Dustin's window, the hour the world went back to, so it reads the table's state again.

The set-aside folder stays until Dustin says it can go.

## If the script refuses

- `Foundry is running`: step 2 was not done, or something else answers on port 30000.
- `the live database could not be moved`: a program still has it open (Foundry's process, a World CLI run). Nothing was
  changed. Close it and run again.
- `this copy does not open`: pick the one before it.
