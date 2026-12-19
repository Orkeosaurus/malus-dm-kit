# Stop the hidden login losing its storage

**Status: PASSED its PC step 2026-12-19 at 57d6369 (4754b02 + memory mirrors), 18:08-18:11Z.** From a Remote
Control session (inside the Claude app): three restarts, each "earlier Edge closed itself" and "Edge started outside
the Claude app"; a value survived two restarts, the second 2 s after it was saved; the Claude app's private copy of
the store was not touched (its LOG still 06:46:31Z). World CLI: the first read put the saved pairing back once
(decision 5); after one more `claude-login.mjs` restart the next read connected with no put-back.

Thread "Stop the hidden login losing its storage", 2026-12-19. Dustin picked it from the coordinator's list ("1 2":
item 1, "Edge storage loss ... Fixing the cause would protect its other saved state too"). Follows
`world-cli-keep-pairing.md`, which worked around the loss for World CLI's pairing only.

## Goal

The hidden Claude login's Edge (profile `%LOCALAPPDATA%\MalusClaudeLogin`, debug port 9333) keeps everything its
page saved (World CLI's pairing, Foundry client settings, any module's local storage) across every restart, whoever
restarts it: Start Malus, `tools\start-foundry.mjs`, a PC step's `node dm-kit/panel/claude-login.mjs`, a practice night.

## Why it lost its storage (two causes, both proved 2026-12-19)

1. **Two stores, one each side of the Claude app.** The Claude desktop app is a packaged Windows app. Whatever it
   starts (a Remote Control session, and everything that session runs) sees `%LOCALAPPDATA%` through Windows' package
   virtualization: a new file lands in the app's private copy, `AppData\Local\Packages\Claude_pzs8sxrjxfjjc\LocalCache\Local\...`,
   and a file there is opened before the real one (Microsoft, "Understanding how packaged desktop apps run on Windows",
   AppData on 1903 and later). That private copy holds a whole `MalusClaudeLogin` profile, Local Storage included,
   begun 2026-11-15. So an Edge started by a PC step's `node dm-kit/panel/claude-login.mjs` used one Local Storage
   database, and an Edge started outside the app (`start-foundry.mjs` starts it through Windows; the bridge's
   practice night) used another, in the same folder by name. Each start on one side deleted the other side's newest
   log as obsolete. The private copy's own LOG shows it: at 06:45:16Z a PC step's restart opened the private store
   (`Reusing MANIFEST ... Recovering log #12`) and deleted log #3 (`Delete type=0 #3`), the fresh store an outside
   start had begun at 02:36Z and the World CLI pairing made at 06:35Z had gone into. What came back was the private
   store, last fed on 11-20 and 12-14: the revoked 11-20 pairing. That is the "throwaway store" of the keep-pairing
   brief. The same copy holds `MalusPlayerChrome`, `MalusPractice` and `FoundryMCPServer` folders (out of scope).
2. **The forced close drops the last minute.** `claude-login.mjs` closed the old Edge with `Stop-Process -Force`.
   Chromium keeps a page's storage writes in memory and writes them out at most about once a minute: in a real
   Chromium a write was lost to a kill 2, 6, 20 and 40 s after it, and kept 70 s after
   (`tools/test/login-edge.browser.mjs`). A restart soon after a pairing or a setting lost it even with one store.

## Decisions (technical readings; nothing here needed Dustin)

1. `claude-login.mjs` starts Edge **through Windows** (`Win32_Process.Create`, the way `start-foundry.mjs` starts
   Foundry), so it runs outside the Claude app, with the real store, whoever runs the script. Only if Windows
   refuses does it start Edge itself, and its log says so.
2. The earlier Edge is **asked to close** over its debug port (`Browser.close`; it writes its storage out), given
   15 s, and only what is still running is killed; the new one starts once every process on the profile is gone.
3. The command, its allow-list line, the port and the profile stay the same. `login-edge.mjs` (beside it) holds the
   working parts; `tools/test/login-edge.test.mjs` tests them.
4. The private copy in the Claude app's folder is **left alone**: an Edge outside the app never sees it. Processes
   inside the app (a Remote Control session, the device folder tools) still see it in front of the real files, so
   never judge the hidden login's store by reading its folder from there.
5. The World CLI pairing keeper stays as the guard for a lost or revoked pairing. The first outside start after
   this build finds the outside store emptied by the old split, so the first World CLI run may put the pairing
   back once; after that it should never need to.

## Out of scope

- The other folders in the Claude app's private copy (`MalusPlayerChrome`: the "Play Malus (Player)" Chrome
  profile; `MalusPractice`; `FoundryMCPServer`). Same trap if they are used from both sides; not looked at.
- Dustin's Gamemaster window (the Foundry app) and Foundry's data: never started from inside the Claude app
  (`start-foundry.mjs` goes through Windows); the private copy has no `FoundryVTT` folder.
- Moving the private copy aside: harmless but not needed.

## Rule for later builds

Anything a PC step starts that keeps state under `%LOCALAPPDATA%` and is also used outside the Claude app (a
browser profile, Foundry, the bridge) starts through Windows (`Win32_Process.Create`), never as a child of the
Remote Control session (`docs/agents/pc-step.md`).

## Touches

`dm-kit/panel/claude-login.mjs`, `dm-kit/panel/login-edge.mjs` (new), `tools/test/login-edge.test.mjs` (new),
`tools/test/login-edge.browser.mjs` (new), `dm-kit/build-test/hidden-login-storage/test-storage.mjs` (new),
`docs/agents/pc-step.md`, `tools/world-cli/keep-pairing.mjs` (comment), `world-cli-keep-pairing.md` (pointer).

## How to check it worked

1. Cloud: `node --test tools/test/login-edge.test.mjs` all pass; `node tools/test/login-edge.browser.mjs` PASS
   (a real Chromium keeps a value saved 2 s before `closeEdge`).
2. PC, no player in, from the Remote Control session (inside the Claude app, the case that split the store):
   `node dm-kit/build-test/hidden-login-storage/test-storage.mjs` (about 4 minutes). Every line PASS: each restart
   "Edge started outside the Claude app"; a value survives two restarts, the second 2 s after it was saved; each
   earlier Edge "closed itself"; the Claude app's private copy of the store untouched (its LOG time unchanged).
3. PC: `node tools/world-change.mjs read actor.list name=Claude` (may put the pairing back once, decision 5), then
   `node dm-kit/panel/claude-login.mjs`, then the same read again: World CLI connects and says nothing about
   putting a pairing back.
