---
name: practice-fight-night-build
description: Practice fight nights on current code (review item 14): results, issues filed, how to run one, check traps
metadata:
  type: project
---

Thread "Play a practice fight on current code" (Opus 5.6, 12-26), on Dustin's "sawrm it" (12-26 02:50Z). Brief
`project-files/briefs/practice-fight-night.md` (both PC steps are in it). No game rule changed. BOTH NIGHTS PLAYED, READ AND FILED.

**FIRST NIGHT 12-29 (`2026-12-29_2257`), on his card 12-26 "Yes, several fights":** 151 DM turns, 67 minutes, $4.83 at list price. Filed,
fixed, LIVE and PASSED 12-30 ([[fight-slips-build]]): #169 to #173.

**SECOND NIGHT 12-30 (his card 2:00 AM ET "Yes, at the end of the PC line"):** misfires, scatter, Blasts, two weapons and Surprise, each came
up. Code sets the sheets and a few dice (`dm-kit/practice/kit.mjs`). Morning `2026-12-30_0928` (29 DM turns, $2.18; the second fight stood
still), evening `2026-12-30_2128` (60 DM turns, 19 minutes, $3.41). **Filed 12-30; Dustin placed them all at the
END of the queue (his card 12-30 10:01 PM ET, "All of it, at the end of the queue"; one or two builds, his yes before each PC test):**
- #194 after a pistol blows up, a foe's attack or `> Combat: next` on that player's turn fails (`hands.js` actsSince reads a card with no `try`)
- #195 Dual Wielder: code passes the turn after a plain first hit, before the second strike; the DM is not told of it
- #196 a Blast on a foe that falls catches nobody else (guess: the fallen token's elevation); shares files with #178
- #197 a foe's melee attack is rolled from any distance
- #198 Foundry's Oops! table: 1 to 60 do not match Core p. 160 (read the world's table on the PC first)
- #199 an Oops! that reaches into the next round is never kept; #200 a PC's second attack in one turn is fought
- #201 the DM answers before a roll or the fight's start has reached it; #202 its notes to itself still told (after #172)
- #203 nine small fight slips; #204 the practice night's own slips (fights cut at 12 to 14 turns, a run's open blow lands in the next run,
  Advantage carried over, stand-ins too slow for the 15 seconds of Fortune, two checks that fail for nothing)

What worked: misfire damage and the pistol gone, scatter, a scattered Blast on friend and foe, off-hand die reversed, +20 and +1 Advantage on
the Surprised, Surprise ending at the first attack, Fortune on Opposed Tests.
With #168 live a night may need no Gamemaster window; both touch practice.js, practice-engine.js, windows.mjs (one BUILD name).

**The one command:** `node dm-kit/build-test/guide-room/fight-night.mjs --scenario <list> --cap <turns> --seed <n>` (the Sonnet DM;
`--desk` for the fight desk), followed with `node dm-kit/build-test/practice/night-records.mjs --wait` (allow-listed, no prompt). Before it: sync,
`reload-gm.mjs --check` (never a reload: it can log him out), `restart-bridge.mjs`, `try-kit.mjs`.

**After a night that was cut off** the next one refuses ("a practice login owns something before the night"):
`node dm-kit/practice/windows.mjs --cleanup` first; it touches only the sandbox, the practice seats and throwaway profiles.

**Traps:** every night writes `build-test/guide-room/report-night.md` again: a test that needs one night keeps its own copy
(`report-night-2026-12-29.md`). Code's lines to the DM carry the turn sheets, which name every Condition with its page: cut at
"[Turn sheets" before reading a cause from them. The transcript leaves out `> Do:` and `> Move:` lines and refused acts. "skill is not
defined" from an attack means that its attacker was deleted while the hit waited. A fired pistol is empty: the system rolls no attack with it. Until #204 is
mended, check 4 "a second ... effect" on two foes with one name ("Road thief 1" and "2") is the check's own mistake.

Related: [[practice-player-build]], [[project-review-dec22]], [[magi-vote-build]]
