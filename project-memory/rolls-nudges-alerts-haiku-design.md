---
name: rolls-nudges-alerts-haiku-design
description: Design thread (2026-11-23) for moving roll results, quiet nudges and alerts from the Sonnet DM to Haiku; round 1 of eight questions ASKED, not answered; code facts found
metadata:
  type: project
  modified: 2026-11-23T09:07:09.787Z
---

Thread "Design moving rolls, nudges and alerts to Haiku" (Fable design, started 2026-11-23 09:03 UTC).
Dustin, 2026-11-23 09:02 UTC: "roll results quiet nud[g]es and alerts on haiku sound good" (idea 3 of
[[dm-usage-next-cuts]]). Ideas 1 (trim the DM's 147-tool list) and 2 (status in the prompt) are OUT of
scope here unless he says otherwise.

**State:** round 1 (eight questions, each with a recommended answer) ASKED 2026-11-23, NOT answered yet.
No brief, no issue yet. Nothing below is his decision until he answers.

**What I recommended in round 1 (mine, not his, until answered):**
1. Rolls: when the DM asks for a test it leaves a short hidden "roll brief" (what success gives, what
   failure costs, what SL adds, what stays secret), cut by the bridge like the fight brief; Haiku tells
   the result from it in 1-3 beats; the DM reads what was told on its next prompt. Alternative offered:
   the DM pre-writes every outcome and code shows it (no Haiku prose).
2. Stays with Sonnet: no brief, result the brief does not cover, a failure that costs a PC dearly, a
   Corruption test, anything needing a Foundry change, world dice (`> Roll for`), PC against PC; unsure
   = hand back.
3. A test for several PCs: wait for all named (or 90 s), tell once.
4. An unasked roll: no DM turn; one Table help line to the player; the DM sees it as a digest fact.
5. Quiet nudge: Haiku writes too (changes his 2026-11-20 "Haiku decides, the DM writes"), inventing
   nothing: a question to the PC with least spotlight, else a push from an "if it goes quiet" list the
   DM leaves when it sets a scene, else the DM as today.
6. A watch tripping: Haiku tells from the watch's own note; hands back for a fight, a Foundry change or
   a thin note; a PC at 0 Wounds always the DM.
7. Sandbox first, campaign unchanged until he has played it and said yes; one switch per job.
8. Two builds: rolls first (PC step starts by counting what the roll turns were), then nudges + alerts.

**Code facts (read 2026-11-23, main at 014f45c):**
- Every `POST /say kind: "roll"` is one Sonnet turn, no batching: `bridge.py say()` -> `_queue` ->
  `_worker` -> `_compose` (`[Roll made in Foundry] <text>`). Senders: `panel.js` wfrp4e:rollTest hook
  (ANY test a PC rolls on a player's client, asked or not; `describe(test)`), `panel.js` world rolls
  (`> Roll for`), `combat.js tellDM` (Combat started, tracker notes), `fight.js` (engine lines).
- The gate never sees rolls. `roll_pending` (refresh.py `asks_for_roll`) is the bridge's only note that
  the DM asked for one; who an offer is for lives in the panel (`offers.js`, `pending`), not the bridge.
- Quiet: `DM.tick` -> table hand `quiet_check` (QUIET = no turn; NUDGE = the DM gets `W.QUIET_NUDGE`).
- Alerts: `watch.py alert_lines` (watch name, what, "Your note: ..."; PC at 0 Wounds), `AlertScheduler`
  (bundle 3 s, one per 30 s, stale after 10 min), `_compose` kind "alert"; held while the fight desk
  has a fight.
- Patterns to reuse: fight desk (`fight_desk.py`: `take_brief`, hand-back line, report into Sonnet's
  next prompt, guide cut by `fight-config.json`, only the tools its guide names), gate (warm
  stream-json Haiku, 4 s or error = DM), table hand (one-shot, menu answers, public text only).
- The 14% (52 roll turns, ~166K each) is from a week that was mostly sandbox test runs; no breakdown
  by kind of roll exists yet (usage.jsonl is on the PC; the PC was busy with #33's step 2).

Related: [[dm-usage]], [[dm-usage-cut-design]], [[haiku-small-jobs-design]], [[fight-desk-build]],
[[gatekeeper-build]], [[dm-alerts-design]], [[roll-offers-ready-bubbles]]
