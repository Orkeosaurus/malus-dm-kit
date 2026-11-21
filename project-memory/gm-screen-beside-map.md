---
name: gm-screen-beside-map
description: Issue #41 answered (Dustin, 2026-11-21: "gm screen should be off to the side of the map"): the GM screen shown beside the sidebar in every window; readings taken, where the code is, PC step state
metadata:
  type: project
  modified: 2026-11-21T20:27:31.079Z
---

Thread "Show the GM screen beside the map" (2026-11-21). Dustin's answer to #41 (always-on strip, scene only, or
strip instead): "gm screen should be off to the side of the map". Read as: shown all the time beside the map,
AND the scene "GM Screen (player side)" stays (the DM still puts it up with no map on the table). Don't re-ask.

**Readings taken (stated, not asked):** at the top of Foundry v14's own right-hand column (`#ui-right-column-1`,
where chat notifications live), beside the sidebar, at the sidebar's width (300 x ~107 px); every window but the
hidden Claude login; players see the painted side, a Gamemaster window the rules side (like a real table);
click = Foundry's ImagePopout with the "show to players" control removed; a fold button per browser
(localStorage `malus.gmScreen`); hidden while the map is the screen itself; world setting "GM screen beside the
map" (Malus Narrator, on). No drag or resize. The DM's guide needs no change.

**Code:** `dm-kit/voice/foundry-module/malus-narrator/gm-screen.js` (loaded from narrator.js's ready hook), mock
tests `tools/test/gm-screen.test.mjs`, PC test `dm-kit/build-test/gm-screen/test-beside-map.mjs` (reloads the hidden
Claude login, then a throwaway headless Edge as "Dustin (Player)" at 1920 x 1080; screenshot in the PC's temp
folder). Brief `project-files/briefs/gm-screen-beside-map.md`.

**Foundry v14 facts learned:** ApplicationV2 CONCATENATES option arrays (so `window.controls: []` removes nothing:
filter `app.options.window.controls` after construction); the game page is `#interface` > `#ui-left`, `#ui-middle`
(`#ui-top`, `#ui-bottom`), `#ui-right` (`#ui-right-column-1`, `#sidebar`); UI z-index 30 (app), 60 (ui), 100
(windows); notifications fixed at 10vh. Foundry's client source is readable on the PC under
`G:\foundry\Foundry Virtual Tabletop\resources\app\client\` (stage it).

**State: PASSED and LIVE at 3049375 (2026-11-21 ~21:00 UTC), #41 CLOSED.** First PC step 23/23 at 75affc8, but its
screenshot showed Calendaria's HUD (date bar + sky dome; position is a USER-scope setting `calendaria.calendarHUDPosition`,
default centred at top 75; in Dustin (Player)'s login it sits top right) drawn over the screen. Fix df8ab23 (brief decision
6): the screen steps down below any frameless panel over it (`#calendaria-hud, body > .application`, children and
grandchildren counted since the dome sits outside the bar's box; windows with a .window-header, overlays over half the
window height and no-room cases left alone), checked every 1 s. Second PC step 27/27: the screen at y 117-224, just under
the bar, nothing over it. Still true and not ours: Calendaria's 800 px bar crosses the sidebar's top tab icons in that login
(the user can drag it). Dustin's own GM window shows the rules side after his next F5 (not yet seen).

Related: [[gm-screen]], [[build-queue]], [[pc-step]]
