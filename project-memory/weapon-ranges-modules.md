---
name: weapon-ranges-modules
description: Verdicts on Foundry modules that show ranges or distances on the map (2026-11-27), so they aren't vetted twice; Range Finder is the best candidate
metadata:
  type: project
  modified: 2026-11-27T13:11:41.502Z
---

Read 2026-11-27 on foundryvtt.com through the PC's built-in browser, for [[weapon-ranges-design]]. Nothing installed.

- **Range Finder 1.0.3** (roi007leaf, GPLv3, free; Foundry 14 only, verified 14; first release Oct 2026, updated
  Nov 2026; the author says some adapters are AI-written): rings with labels around your token for a picked item, a tag
  over every visible token with its distance and penalty, pin by click, Alt to preview, Shift+click to show everyone,
  Esc clears, the sheet fades while a range shows. Built in for PF2e, SF2e, D&D 5e, Daggerheart, Draw Steel, Crucible.
  **No WFRP4e support built in**: its fallback reads `system.range.value` as one plain ring (no bands, wrong for thrown
  weapons, whose range is a formula). It has a public hook for another module to add a system
  (`Hooks.once('rangeFinder.registerAdapters', api => api.registerAdapter('wfrp4e', adapter))`, adapter =
  `{id, specFor, cellMeasure, distance, rows, listItems}`; bands are `{min, max, penalty, tone, label, mark}`), so the
  narrator module could teach it WFRP4e's five bands. Verdict: BEST CANDIDATE, only with our own WFRP4e piece.
  Manifest: github.com/roi007leaf/range-finder/releases/latest/download/module.json.
- Instant Range (Henry Malinowski, 13+, verified 14): only the distance to a hovered or targeted token, any system.
  Verdict: not needed if Range Finder goes in (its tags do this).
- Hover Distance (TheRipper93, verified 14, sold through his Patreon): distance on hover only. Skip.
- Combat Distances (Foundry 13 only), Combat Range Overlay (verified 12, 2 years old, lists wfrp4e), Token Aura Ring
  (11-13), Grid-Aware Auras (11-13), Token Auras (11), Lyinggod's Token Range Bands (11-12): no v14. Skip.
- No WFRP4e-specific range module exists (searched "range", "weapon range", "range bands", "aura", "distance", "wfrp4e").

Related: [[module-vetting]], [[module-search-v14]]
