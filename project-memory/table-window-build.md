---
name: table-window-build
description: "#135, a press lost while a Gamemaster window loads: LIVE, PASSED 12-26; the rule for new narrator code"
metadata:
  type: project
---

Thread "Fix lost player presses while GM window loads", started 12-26 on Dustin's "swarm". Built on Opus (not Fable; told to him).
**LIVE, PASSED 12-26** (main 1e947a5c, test fix c11f885f; his card "Yes, in its turn"). Brief `project-files/briefs/table-while-loading.md`.
PC free from ~05:40Z 12-26, #137's thread told.

**What it is:** one module file, `malus-narrator/table.js`, decides which window acts as the table; about 50 files used to decide it each for
themselves. A Gamemaster window counts once its scripts are in; the old table passes it over only when it holds nothing (a hit held for
Fortune, a cast, a Crew Test's sum); a player's press is sent again until answered, or refused in words after 60 s.

**For any later build of the narrator module:** import `tableGM` / `tableUser` from table.js, never write the "first active Gamemaster not
Claude" check again (a node test fails on it). A button that must reach the table uses `press` / `onPress`. What must run once at the
start goes in `onStart`. Something only this window can finish is named with `busy`. A PC test that reloads a login waits for
`MalusTable?.state().in`, not only `game.ready`.

**PC results at c11f885f, his window closed:** test-table-window all passed (the hidden login's reload: the press waited 14.5 s and went
through; a second Gamemaster window: 15 presses, each done once, no gap; it missed 0 of 57 world changes while it loaded), vehicles 95/0,
fight 58/0, sandbox check 215 of 216 (the red one is the old do-options line, which needs his window: review item 28). NOT run: `--his`,
the same with his own window and one F5 from him; optional.

**The test's own slip:** Foundry's `isGM` getter lies on BaseUser, two steps above `CONFIG.User.documentClass`: walk the prototype chain.

**Rehearsal in the cloud:** `/mnt/project-files/table-window-rehearsal/` (server.mjs, run.sh; copy to `/tmp/rehearse/`, `bash run.sh`),
a stand-in Foundry in Chromium. It proves the script, never Foundry.

Related: [[pc-step]], [[reload-gm-window]], [[foundry-claude-gm-login]], [[sailing-build]], [[build-queue]]
