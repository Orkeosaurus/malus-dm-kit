---
name: roll-desk-build
description: Haiku roll desk #54 Build 1 PASSED on the PC 2026-11-25 at bdf7602; Dustin 2026-11-26 "Finish it, sandbox only": on in the sandbox, campaign on sonnet; saves ~1.2-1.7%
metadata:
  type: project
  modified: 2026-11-25T10:20:30.707Z
---

Thread "work on something" (Opus build, Dustin 2026-11-25 09:13 UTC; queue [[build-queue]]: #54 after #56). Design and
Dustin's eight "recc" answers: [[rolls-nudges-alerts-haiku-design]]; brief `project-files/briefs/haiku-rolls-nudges-alerts.md`
("Readings Build 1 chose", "What the count found").

**State 2026-11-25: PASSED at bdf7602** after four PC steps (checks 0,1,4,7,8,9,11 at f599a4a; 2,3,5,10 at 434c5c0;
6 at bdf7602). What the PC steps found and fixed: a private telling's bare line (now whisper blocks only); a two-PC test
told in whispers (non-private: no whisper); a hand-back without "> " told to the table (read either way; "Desk:"/"the
DM" refused); two-PC tests handed back as "her line is missing" (prompt names who did not roll); a lone roller's pass
told unnamed and "Gundrik:" labels (roller named in a story sentence; label refused). Remote Control stopped.
**Count (in the brief):** sandbox 182 rolls since 11-16, asked 26 + reroll 1; DM sandbox usage $24.96; desk could save
~$0.30 = 1.2% (all rolls ~9%, mostly fight/combat lines). Told Dustin; decision card "keep the roll desk?": **Dustin chose
"Finish it, sandbox only" (2026-11-26), don't re-ask**; campaign stays on sonnet until he plays it (decision 7). Switch off = rolls.tutorial sonnet in roll-config.json. Fight desk's HANDBACK also needs "> " (same
latent fault, fight_desk.py, not this build's). Build 2 not started.

**How it works:** the DM writes a hidden `[roll brief]` block after each `> Test` line (guide section "## The roll brief",
its own heading before "## Combat" so the fight desk's cut skips it). Code picks the lines the result reached
(`roll_desk.picks`), a warm Haiku process with no tools (`roll_desk.Desk`, instructions `dm-kit/roll/HEAD.md` + 8 guide
sections) words them; the DM's next prompt gets a "[Told to the table by the roll desk ...]" block. No brief, `mine`,
an uncovered result, a hand-back, a refusal, a timeout (12 s), the hourly cap (120): the DM answers with
"[The roll desk told nothing ...]". A test for several PCs: one telling after the last roll or 90 s. Unasked roll: no
DM turn, a Table help whisper to that player (once per 10 min), a digest fact.

**Switches:** `dm-kit/panel/roll-config.json` rolls.tutorial haiku, rolls.campaign sonnet (campaign unchanged until
Dustin plays it in the sandbox and says yes, decision 7). PC test switches: `POST /rolldesk {mode, set:"sonnet", wait,
timeout, seconds}` / `{kill:true}`, never the file. `GET /rolldesk`. Logs: `panel\logs\roll-desk.log`, usage.jsonl
`roll:tell` / `roll:back`; usage_report "roll desk" line; Check Malus "Roll desk" line.

**12-23, found in the MAGI feed's PC test (once in two runs, sandbox):** the desk told the table its working-out ("The
pass line applies at +3 SL ..."), then the real telling. Fix LIVE, PASSED 12-24 02:50Z (main dd1d439b; his card "Yes, in
its turn"): code refuses such a telling (`BRIEF_LINE`, `SL_TOLD`), the DM tells the roll; the prompt says so too. The
refusal has only fired in unit tests; live it shows in roll-desk.log as "the desk's working-out". Quick rerun:
`test-rolls.mjs --only 2,5` (2 min). Seen there, not fixed: "when you look beneath them" in a telling, passed by the
judge and by the Rule Zero check ([[rule-zero-check-build]]).

**Kept clear of:** combat.js and fight.js (round-end / NPC card design #68 in another thread); their rolls send no
`src`, so they go to the DM as today.

**PC step scripts:** `dm-kit/build-test/roll-desk/count-rolls.mjs` (step 0: sorts roll turns since 11-16; its table
goes in the brief and the real percentage to Dustin, who was told 8 to 12% for the whole #54), `test-rolls.mjs`
(checks 1-11, ~14 sandbox DM turns, one Sonnet judge).
