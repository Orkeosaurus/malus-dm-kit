# Brief: the YouTube player stays the way it was left after a reload

Status: PASSED on the PC 2026-11-20 (5dbadfd, clone at 4c98b5d; all 9 checks, exit 0). Dustin's own F5 is the last check.
Thread: "Keep the YouTube player open after reloads" (cloud build); PC step run from "Bring back the YouTube music button".
Asked in thread "Bring back the YouTube music button" (PC session, 2026-11-20): the Foundry Tube player
was gone after every reload. Nothing was deleted: Foundry Tube's "Hide on Startup" setting hides it after
every load. Asked whether it should come back by itself the way he left it, Dustin said "yes".

## Goal

After any load of a Foundry client (F5, a test's socket reload, a restart), the Foundry Tube player comes
back the way that client left it: shown or hidden, minimized or not, at the same top and left. A client that
never touched it keeps Foundry Tube's default (hidden), so players see no change.

## Facts (foundry-tube 1.5.0, scripts/main.js)

- `window.tubeApp` is an ApplicationV2 (id `foundry-tube-app`). `Hooks.once('ready')` creates it. After
  1000 ms it runs `await tubeApp.render({force: true})` and sets `element.style.display = 'none'` when
  `hideOnStartup` is on (a client setting, default on).
- The TV tool "tube-toggle" flips `display` between `"none"` and `""` (and calls `bringToFront()` on show).
- `close()` without `force` does nothing.
- `minimize()` toggles `isCustomMinimized` and the class `custom-minimized` (height 58). It measures
  `element.offsetWidth` / `offsetHeight` first, so it must not run while the element is `display: none`.
  The constructor resets `isCustomMinimized = false` on each load.
- Default position: top 100, left 115 (580 x 360).
- `soundscape.js` `ready()` and `foundry-macros/youtube-music.js` line 21 also hide the player after a first
  render, but only when `!app.rendered`.

## Decisions

1. New file `dm-kit/voice/foundry-module/malus-narrator/tube-window.js`, loaded from `narrator.js`'s ready
   hook like the others (try/catch dynamic import). It runs on every client; localStorage is per browser.
2. Saved to localStorage `"malus.tubeWindow"` as `{shown, minimized, top, left}`, every read and write in
   try/catch.
3. Restore: poll until `tubeApp.rendered` and `tubeApp.element` exist (up to ~20 s), then wait ~600 ms more.
   Then apply: if shown, set display `""` and call `bringToFront()`; call `setPosition` clamped inside the
   window; call `minimize()` if it was saved minimized. Only start watching after that.
4. Watch with a MutationObserver on the element's `style` and `class`, debounced ~500 ms, and save each
   snapshot.
5. Leave Foundry Tube's files and its `hideOnStartup` setting untouched.
6. Op `"tube"` in `soundscape.js`. With no args it returns `{shown, minimized, top, left, saved}` and is on
   the READ list. With `show: true/false` it shows or hides the player. It is in the ops help string.
7. Pure helpers `snapshot(app)` and `restore(app, saved)` are exported, so they can be tested on mocks.

## Choices made in the build (within the decisions)

- When `hideOnStartup` is on, the restore also waits (up to 5 s) for Foundry Tube's own startup hide before
  the ~600 ms, so that hide can't land after the restore. One second and a half after applying, it checks
  once more and applies again if something hid or showed the player meanwhile (a late first render by
  `soundscape.js` or the macro). Watching starts after that.
- Order of applying: minimize first (made visible to measure with `visibility: hidden` when the player is
  hidden, so nothing flashes and its width is right), then the position, then shown or hidden. A minimized
  window is 58 high, so its position is clamped with that height.
- Saving only when the snapshot differs from what is saved. A pending save is written on `pagehide`, so a
  change made just before F5 is kept. A new element (after a forced close and render) is watched too.
- Op `"tube"` also takes `minimized: true/false` and `top`, `left` (pixels), so the PC test can prove all
  four parts. Every change through the op is saved at once. Its answer adds `watching` (the restore is
  done and changes are being saved). The answer is JSON text, like op `levels`.
- Not kept: the player's width and height (not in the brief). A small follow-up if Dustin wants it.

## Out of scope

Foundry Tube's settings, Monk's Common Display, hotbar slot 1, the YouTube Music macro's own `show` action.

## Touches

`tube-window.js` (new), `narrator.js` (one import line), `soundscape.js` (op `tube`),
`tools/test/tube-window.test.mjs` (new), `dm-kit/build-test/tube-window/test-tube-window.mjs` and its
`page.mjs` (new PC test), one line in the DM kit `CLAUDE.md` "YouTube music" section, memory
`youtube-music.md`.

## How to check it worked

- Cloud: `node --test tools/test/*.test.mjs`, `node --check` on each changed file.
- PC step: `node dm-kit/build-test/tube-window/test-tube-window.mjs`. It drives the hidden Claude login
  (`tools/claude-login.mjs`) and refuses to run if a player is logged in. It reloads the Gamemaster window
  first (so it runs the pushed module), reads op `tube`, then: shows the player and moves it to top 160,
  left 240, reloads, checks it is shown there; minimizes it, reloads, checks it is minimized; un-minimizes
  and hides it, reloads, checks it is hidden; then puts the player back shown, at the place and minimized
  state it was found in. Each reload is `game.socket.emit("reload")` with a wait of up to 60 s. PASS/FAIL per
  check, exit 1 on any FAIL. It reloads Dustin's Gamemaster window four times, so his sound there waits for
  one click afterwards. It writes nothing in the world.
- Dustin's own check: one F5 in the Gamemaster window; the player comes back open where he left it.
