---
name: world-cli-build
description: World CLI build (thread "Build World CLI world changes", 2026-11-20) PASSED its PC steps: trial 0 fail at main 452fa2a; trial things in the Build bin; findings in docs/agents/world-change.md
metadata:
  type: project
  modified: 2026-11-20T03:35:26.044Z
---

Build thread "Build World CLI world changes" (Opus, 2026-11-20). Decisions: [[world-cli-design]].

**What it is:** runner `tools/world-change.mjs` + `tools/world-cli/` (pin, policy, commands-1.4.0.json, install.mjs, runner.mjs, pc.mjs), trial files in `world-changes/`, trial script `dm-kit/build-test/world-cli/trial.mjs`, narrator guard `worldcli-quiet.js` (decision 11), two allow-list lines. How-to: `docs/agents/world-change.md` (its "What the sandbox trial found" holds every finding). PC step commands: `project-files/briefs/world-cli-pc-steps.md`.

**LIVE and PASSED 2026-11-20.** Step A (install.mjs files) ~02:00 UTC. Step B: first try hung on the NPC file (WFRP4e asks "Add Basic Skills?" for an npc/creature made with no items; World CLI times out at 90 s, nothing made). Dustin chose "Fix it and rerun the trial" (card, 02:09 UTC). Fix 80f037a: lint refuses actor.create of npc/creature (import a stat block, Core "Human", or clone); trial picks import items by loading them (a pack index carries no effects); a done step reruns when its $from names a document made anew. Rerun and `trial.mjs check` ~03:20 UTC: NO FAIL, 0 fail; only the scripted probe (talent "Acute Sense") hung, as allowed; Dustin restarted and reported nothing wrong (check 4). Tidy binned the trial NPC, two journals and the cave; empty "World CLI trial" folders stay. One pairing. World CLI stays installed and on.

**Later fixes (8cfa3b1, from the GM screen file's PC step):** lint refuses a scene's background/foreground/fog.overlay on the scene (Foundry v14 keeps them on levels), warns on fog.exploration (v14 drops it; it is fog.mode); `read` takes key=value params (PowerShell 5.1 strips JSON quotes).

**On the PC:** the PC session runs in AUTO MODE: a command off the allow-list is blocked outright, no prompt, until Dustin's own words are in the thread. install.mjs (files, enable, remove, check) is deliberately NOT allow-listed. On a WFRP4e/World CLI failure: `install.mjs remove` (moves, never deletes) only on his word.

**World CLI 1.4.0 facts:** a hang shows as `DAEMON_UNAVAILABLE` "Timed out ... after 90000ms"; bridge messages are handled concurrently; config dir XDG_CONFIG_HOME first, else %APPDATA%\fvtt-world-cli; `scene snapshot --out` makes no folder. Policy = client setting `fvtt-world-cli.commandPolicy` `{version:1, overrides}`; pairing = the page's `requestPairing(label)`, then `auth approve <code> --yes`. Pinned zip and npm integrity in pin.json.

**PAIRING LOST, recurring:** the hidden login's Edge storage lost or reverted its credential on 12-03 and 12-05
("did not connect to World CLI after a reload"; bridge UNAUTHORIZED). Fix: `install.mjs enable` (new pairing,
revokes the old), which the PC runs only on Dustin's TYPED yes in the thread (a card tap is not enough). Re-paired
2026-12-06 05:56Z, pairing 8e176ee0 (only one); read actor.list connected. Cause in Edge storage not fixed.
Lost again 2026-12-13; re-paired 01:25Z on Dustin's decision-card tap passed to the PC with its wording (this time
the tap was enough), pairing 34c8a4a1 (only one, 8e176ee0 revoked).

Related: [[pc-step]]
