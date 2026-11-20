---
name: tube-window
description: The Foundry Tube player window comes back after a reload the way that browser left it (tube-window.js, PASSED on the PC 2026-11-20)
metadata:
  type: project
  modified: 2026-11-20T02:05:34.689Z
---

Dustin said "yes" (2026-11-20, thread "Bring back the YouTube music button") to the YouTube player coming back
open by itself after a reload, the way he left it. Nothing had been deleted: Foundry Tube 1.5.0's client setting
"Hide on Startup" (default on) hides the player after every load.

BUILT in the cloud 2026-11-20 (thread "Keep the YouTube player open after reloads", brief
`project-files/briefs/tube-window.md`), 5dbadfd. PC step PASSED 2026-11-20 (all 9 checks, exit 0; sync green,
deploy clean), run by the PC session of "Bring back the YouTube music button". Dustin's own F5 is the last check.

- `malus-narrator/tube-window.js`, loaded from narrator.js's ready hook, runs on every client. It saves
  shown / minimized / top / left in that browser's localStorage `malus.tubeWindow` (on each change, debounced,
  and on pagehide) and puts it back after a load. A browser that never touched the player keeps Foundry Tube's
  default (hidden), so players see no change. Foundry Tube's files and settings are left alone.
- Width and height are NOT kept (not asked); a small follow-up if Dustin wants it.
- Op `tube` in soundscape.js (runs in the Gamemaster window through the relay): DM Helper
  `{action: "soundscape", op: "tube"}` reads it (JSON: shown, minimized, top, left, saved, watching, user,
  loaded); `show`, `minimized`, `top`, `left` change it and save at once.
- Foundry Tube facts that matter: `minimize()` measures `offsetWidth`, so it must never run while the element is
  `display: none` (tube-window.js uses `visibility: hidden` for that); the startup hide lands right after its first
  render (1 s after ready), so the restore waits for it.
- Tests: cloud `node --test tools/test/tube-window.test.mjs`; PC `node dm-kit/build-test/tube-window/test-tube-window.mjs`
  (reloads the Gamemaster window 4 times, refuses with a player on; one click there afterwards for sound).

Related: [[youtube-music]], [[pc-step]], [[foundry-claude-gm-login]]
