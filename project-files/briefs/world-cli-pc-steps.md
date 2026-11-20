# World CLI: the two PC steps

Build thread "Build World CLI world changes" (Opus, 2026-11-20). Brief: `world-cli.md` in this
folder. Read `docs/agents/pc-step.md` first: these are its steps 1 to 4 for this build. Run every
command from `C:\Users\daldr\repos\malus-dm-kit`, spelled exactly as here, one per call. Nobody
plays while either step runs (step 1 of the PC step checks it; every command here checks again).

What is allow-listed and what asks Dustin:

- `node tools/world-change.mjs ...` and `node dm-kit/build-test/world-cli/trial.mjs ...`: on the
  list, no prompt (the second through `node dm-kit/build-test/*`). A prompt for either is a
  finding for check 13: write it down.
- `node tools/world-cli/install.mjs files` (step A) and `... enable` (step B): **not** on the list,
  on purpose. Each asks Dustin once. `... check` asks too; use it only when something is unclear.

The cloud rehearsed both steps on 2026-11-20 against a fake hidden login and the real World CLI
1.4.0 helper (real pairing, real policy check). What it cannot show is Foundry and WFRP4e
themselves: that is what step B is for.

## PC step A: install

1. PC step 1 to 3 (game check, sync, deploy check). The push brings the Malus Narrator guard
   (`worldcli-quiet.js`): it is live in a window after that window's next F5.
2. `node tools/world-cli/install.mjs files` (asks Dustin). It checks the manifest against the pin,
   puts the tool in `C:\Users\daldr\FoundryMCP\world-cli\` (local npm install, no install scripts,
   nothing on the PATH) and unpacks the module into Foundry's `Data\modules\fvtt-world-cli\`.
   Done when it ends `OK`. A second run says "already there" and changes nothing.
3. Report, and ask Dustin to **close Foundry and press Start Malus** (Foundry sees a new module
   only at a start). Nothing is enabled yet: the world has not changed.

## PC step B: enable and the sandbox trial

Foundry running after Start Malus, the hidden Claude login up, nobody in.

1. PC step 1 to 3 again (a sync may have come in).
2. `node tools/world-cli/install.mjs enable` (asks Dustin). World backup, the module on in Malus
   (the hidden login reloads), the hidden login's policy and settings written and read back,
   the pairing (asked by the page, checked by origin, world, user, label and client, approved;
   any other request denied), a reload, `system.info`, `policy.snapshot` against
   `tools/world-cli/policy.json`, exactly one pairing left. Done when it ends `OK`.
3. `node dm-kit/build-test/world-cli/trial.mjs before` (check 1, the names, the "before" record of
   every document, and the generated files in
   `C:\Users\daldr\FoundryMCP\world-change-runs\trial\files\`). Stop if it says `STOPPED`.
   (`trial.mjs pick` writes the import files again without a new record: see the rerun below.)
4. `node dm-kit/build-test/world-cli/trial.mjs connect` (check 2).
5. The reads (check 5):
   - `node tools/world-change.mjs run world-changes/2026-11-20-world-cli-trial-reads.json`
   - `node tools/world-change.mjs run C:\Users\daldr\FoundryMCP\world-change-runs\trial\files\2026-11-20-world-cli-trial-pack.json`
6. The makes (check 6), each its own file, in this order; a failure in one does not stop the next:
   - `node tools/world-change.mjs run world-changes/2026-11-20-world-cli-trial-folders.json`
   - `node tools/world-change.mjs run world-changes/2026-11-20-world-cli-trial-npc.json`
   - `node tools/world-change.mjs run world-changes/2026-11-20-world-cli-trial-wounds.json`
   - `node tools/world-change.mjs run world-changes/2026-11-20-world-cli-trial-species.json`
   - `node tools/world-change.mjs run world-changes/2026-11-20-world-cli-trial-journal.json`
   - `node tools/world-change.mjs run world-changes/2026-11-20-world-cli-trial-scene.json`
   - each `...\trial\files\2026-11-20-world-cli-trial-import-<kind>.json` that `before` wrote, the
     plain kinds first (trapping, weapon, armour, skill, talent), **`import-scripted` last**: it
     carries a creation script and may hang for 90 seconds. A hang there is the finding the brief
     allows, not a failure; the dialog it leaves in the hidden login does no harm and goes at the
     next Start Malus.
   - `node tools/world-change.mjs run world-changes/2026-11-20-world-cli-trial-ampersand.json`
     (may stop with `INTERNAL_ERROR` at `text.content`: a false alarm if the page reads back right;
     `check` decides)
   If the npc, journal or scene file stops, the trial has failed: go to "If it fails".
7. `node dm-kit/build-test/world-cli/trial.mjs locks` (check 3).
8. The bin (check 7):
   - `node tools/world-change.mjs run world-changes/2026-11-20-world-cli-trial-bin.json`
   - `node dm-kit/build-test/world-cli/trial.mjs status`
   - `node tools/world-change.mjs run world-changes/2026-11-20-world-cli-trial-unbin.json`
9. Remove and restore (check 8):
   - `node dm-kit/build-test/world-cli/trial.mjs remove-file`
   - `node tools/world-change.mjs run C:\Users\daldr\FoundryMCP\world-change-runs\trial\files\2026-11-20-world-cli-trial-remove.json`
   - `node tools/world-change.mjs restore <the run folder>`: the folder is the one in that run's
     last line (`report ...\2026-11-20-world-cli-trial-remove\<time>-run\report.json`), without
     `\report.json`. Done when every line says "came back as ... (a new id)" and it ends `OK`.
10. `node tools/world-change.mjs picture World CLI trial cave` (check 9). Open the picture it names
    and say whether the trial token, the wall and the light are on it. It is a sandbox scene, so
    the picture may go to Dustin (decision 9).
11. Stopping (check 10):
    - `node tools/world-change.mjs run world-changes/2026-11-20-world-cli-trial-stop.json` must
      stop at step `page` (a deliberate typo), with `made` done.
    - `node dm-kit/build-test/world-cli/trial.mjs mended`
    - `node tools/world-change.mjs run C:\Users\daldr\FoundryMCP\world-change-runs\trial\mended\2026-11-20-world-cli-trial-stop.json`
      must show `made` skipped, `page` and `last` done.
12. The player guard (check 11). **Look first**, and run only after the look has stopped:
    - `node tools/world-change.mjs look world-changes/2026-11-20-world-cli-trial-pc-gundrik.json`:
      must stop at `rename` with "is a player character". **If it does not stop, do not run it**:
      that is a failed check 11; go to "If it fails".
    - `node tools/world-change.mjs run world-changes/2026-11-20-world-cli-trial-pc-gundrik.json`:
      must stop the same way, before the backup.
    - the same two for `...-trial-pc-lambert.json`.
    - `node tools/world-change.mjs run world-changes/2026-11-20-world-cli-trial-pc-copy.json`: goes
      through (renames "Gundrik (Tutorial)" and names it back).
13. Ask Dustin (check 4): press F5 in his Gamemaster window. Does it show any new error or a
    "World CLI" notice, and does it play as before? (Malus Narrator turns World CLI's "Connect
    automatically" off there, decision 11; the console says so once.)
14. `node dm-kit/build-test/world-cli/trial.mjs check`: reads everything back and writes the
    thirteen results to `...\trial\trial-report.json`. Add Dustin's answer (check 4), what the
    picture shows (check 9) and whether any allow-listed command asked (check 13).
15. On a pass: `node tools/world-change.mjs run world-changes/2026-11-20-world-cli-trial-tidy.json`
    (bins the trial's NPC, journals and cave; the empty "World CLI trial" folders stay), then
    `node tools/world-change.mjs bin-list`.
16. Report to the build thread: the commit, each command's last lines, the thirteen results,
    `trial-report.json`, Dustin's answer and the picture's path.

## Rerun of step B after the NPC fix (2026-11-20)

The first try of step B passed `enable`, checks 1, 2 and 5 and the folders file, then the npc file
hung: WFRP4e asks "Add Basic Skills?" when an NPC is made from nothing, and nobody answers on the
hidden login (nothing was made; the question still open there does no harm and goes at the next
reload). Dustin chose the fix (2026-11-20, 9:09 PM New York): the trial NPC is now the Core "Human"
stat block renamed, `lint` refuses an NPC or creature made from nothing, and the trial picks its
import items by their real effects (the index carries none, so the first pick saw every entry as
plain). `before`, `connect`, the reads and the folders are done: do not run them again (the before
record must stay the one taken before the first write).

1. PC step 1 to 3 (game check, sync, deploy check): the sync brings the fix.
2. `node tools/world-change.mjs look world-changes/2026-11-20-world-cli-trial-npc.json`: the
   Core "Human" found once, the folder found, the steps "would run". If "Human" has no match or two,
   stop and report: that is a file fix, not a World CLI failure.
3. `node tools/world-change.mjs run world-changes/2026-11-20-world-cli-trial-npc.json`. A hang here
   again is a World CLI or WFRP4e failure: go to "If it fails".
4. `node dm-kit/build-test/world-cli/trial.mjs pick`: the import files again (the "before" record
   kept). It lists the files it wrote; a kind with no plain entry is left out and its old file
   renamed to `.stale`.
5. Step B.6 from the wounds file on (wounds, species, journal, scene, the import files `pick`
   listed with `import-scripted` last, ampersand), then steps B.7 to B.16 as written.

## If it fails

On World CLI or WFRP4e (the brief's fail rule: a plain actor, journal or scene write that hangs or
errs, a login that cannot pair or reconnect, a world changed by merely enabling the module,
Dustin's window broken, or check 12):

1. `node tools/world-cli/install.mjs remove` (asks Dustin). World backup, every pairing revoked,
   the hidden login's World CLI settings cleared, the module off in Malus, then the module folder,
   the tool and World CLI's own config **moved** (never deleted) to
   `C:\Users\daldr\FoundryMCP\removed\`. If a move fails because Foundry holds a file, close
   Foundry, run it again, then Start Malus.
2. Report. The cloud thread reverts the allow-list lines and the documents and writes the finding
   to project memory. What the trial made stays in the "World CLI trial" folders (sandbox-flagged)
   until a sandbox build clears it or Dustin deletes it.

A failure of the runner's own making (a wrong lookup, a check that reads the wrong path) is not a
World CLI failure: report it, the cloud thread fixes the file or the runner, and the step runs
again from where it stopped.
