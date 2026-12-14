---
name: psychology-build
description: Psychology #91 (Fear and Terror by code) as built and PASSED 2026-12-14; what was checked, what is owed, seams for later builds
metadata:
  type: project
---

Thread "Build psychology rules" (Fable medium). Dustin tapped "Yes, go on main and test now" 12-14. LIVE on main
309a0dd to 7c935c2; PC step PASSED on run 6 (60 checks, `node dm-kit/build-test/psychology/test-psychology.mjs`,
flags `--keep`, `--sound`). Design: [[psychology-design]]; brief `project-files/briefs/psychology.md`.

**What it does:** at a fight's start, a joiner or a hidden token shown, code finds who causes Fear or Terror
(traits; Size between unlike sides), drops the system's own whisper, posts a warning line to the table, plays a
Terror's effect and sting once, and starts each test through the test engine (#90): a PC's is owed with a gold
button, an NPC's rolled in the open. DM lines: `> Do: fear N, <source>[, on A and B]`, `terror ...`,
`fear hold|free, <token>`. Files: `psych-engine.js` (pure), `psych.js`, guide part `dm-kit/guide/rules/fear.md`.
DM guide 148,982 of 149,000 bytes.

**Found on the PC (WFRP4e 10.1.2, Foundry v14):**
- The system's Fear item takes its -1 SL by itself even with no dialog, when the target's name matches; ours adds
  it only for another token of the same kind.
- In the table's covered Gamemaster window a walking token's `td.x` stays one move behind: read a move's place from
  the hook's `changes` and `td._source` (fixed in psych.js; any build that reads token places there should too).
- A player's own move is cut short by walls (v14); a test that drags a PC must pick a square with no wall between.
- tests.js (#90) fix: a test window closed with X left its "open" mark, so the gold button reopened nothing.
- The sandbox reset does not put a copy's token back where it stood; a test that moves one puts it back itself.
- World CLI read failed 12-14 ("hidden Claude login did not connect"): looks unpaired again; re-pair needs his yes.

**Readings told to him, not asked:** the Fear item is made directly (not the system's own window); an afraid NPC's
`> Move:` is tested first only when aimed at the feared token, else after with a "move it back" line; the sting is
`sounds/combat/epic-start-3hit.ogg`; Size facts also show for neutral Large tokens such as horses.

**Owed (his eyes and ears):** the sting's sound and loudness (muted in the test, record only), the Terror
animation's look (sent to 8 users, not seen on a screen), a real player's window, a sandbox night. Not exercised:
a Fear's retest at the round's end, a sheet with a Psychology trait in the helper's status line.

**Seam for spend reminders #99 B2:** Resolve's immunity mark goes in `psych-engine.js` `immuneNow` (`immuneUntil`).
