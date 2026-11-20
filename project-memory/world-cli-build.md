---
name: world-cli-build
description: World CLI build (thread "Build World CLI world changes", 2026-11-20) PASSED its PC steps: trial 0 fail at main 452fa2a; trial things in the Build bin; findings in docs/agents/world-change.md
metadata:
  type: project
---

Build thread "Build World CLI world changes" (Opus, 2026-11-20). Decisions: [[world-cli-design]].

**Pushed to main 9a47a1f (2026-11-20 01:50 UTC), untested on the PC but inert** until PC step A installs World CLI: runner `tools/world-change.mjs` + `tools/world-cli/` (pin, policy, commands-1.4.0.json, install.mjs, runner.mjs, pc.mjs), 15 trial files in `world-changes/`, trial script `dm-kit/build-test/world-cli/trial.mjs`, narrator guard `worldcli-quiet.js` (decision 11), the two allow-list lines, docs (`docs/agents/world-change.md` is the how-to; PC step commands in `project-files/briefs/world-cli-pc-steps.md`).

**PC step A PASSED 2026-11-20 ~02:00 UTC** (tool in FoundryMCP\world-cli, module in Data\modules, both match the pin; nothing enabled). The PC session runs in AUTO MODE: a command off the allow-list is blocked outright, no prompt; it ran only once Dustin's own words were in the thread, so ask him in the thread before install.mjs enable/remove.

**PC step B, first try 2026-11-20 ~02:00 UTC:** enable, checks 1, 2, 5 and the folders PASSED; the npc file HUNG: WFRP4e asks "Add Basic Skills?" for an npc/creature made with no items (actor.create), nobody answers on the hidden login, World CLI timed out at 90 s, nothing made. Also the pick of import items saw no effects (a pack index carries none). Dustin chose "Fix it and rerun the trial" (02:09 UTC, card). Fix at main 80f037a: lint refuses actor.create of npc/creature (import a stat block, Core "Human", or clone); the trial NPC is the Core "Human" renamed; a done step reruns when its $from names a document made anew; trial.mjs loads each candidate and has a `pick` mode. **Rerun 2026-11-20 ~02:28-02:35 UTC: B.2 to B.12 all as expected** (NPC from "Human" made, no hang; every make, import and check clean; only import-scripted, talent "Acute Sense" with a creation script, hung 90 s, as allowed; locks, bin, remove/restore with new ids, picture shows token, wall and light, stop/mend, PC guard stopped Gundrik and Lambert before any backup; no allow-listed command asked). Finding: a binned actor's token stays on its scene under its old name. **PASSED 2026-11-20 ~03:20 UTC**: Dustin restarted and reported nothing wrong (check 4); `trial.mjs check` NO FAIL (0 fail; check 12 LOOK only for three scenes changed from his own Gamemaster window); tidy binned the trial NPC, two journals and the cave (empty "World CLI trial" folders stay); one pairing; no allow-listed command asked. Findings written to docs/agents/world-change.md (452fa2a). World CLI stays installed and on.

**PC steps:** A = `node tools/world-cli/install.mjs files` (asks Dustin; then he closes Foundry and presses Start Malus). B = `install.mjs enable` (asks), then the trial in the order of world-cli-pc-steps.md, `trial.mjs check` writes the 13 results. On a WFRP4e/World CLI failure: `install.mjs remove` (moves, never deletes), revert allow-list lines and docs, write the finding here. install.mjs is deliberately NOT allow-listed.

**Rehearsed in the cloud 2026-11-20** against a fake hidden login (scratch fakebrowser) and the REAL World CLI 1.4.0 helper: install, real pairing, policy check, every trial file, remove. Found and fixed: the runner took an import's entryId for an item on the actor; `picture` needs its folder made first (World CLI does not mkdir). A hang shows as `DAEMON_UNAVAILABLE` "Timed out ... after 90000ms". Bridge messages are handled concurrently, so one hung command does not block the next. World CLI's config dir: XDG_CONFIG_HOME first, else %APPDATA%\fvtt-world-cli.

**Read from the 1.4.0 release:** manifest compatibility min 13, verified 14; tag `1.4.0`; zip and npm integrity pinned in pin.json. Policy = client setting `fvtt-world-cli.commandPolicy` `{version:1, overrides}` written through the page. Pairing = the page's `requestPairing(label)` from `/modules/fvtt-world-cli/scripts/authorization.js`, then `auth approve <code> --yes`.

Related: [[pc-step]]
