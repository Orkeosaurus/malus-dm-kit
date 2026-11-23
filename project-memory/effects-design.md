---
name: effects-design
description: Effects you can see (hits, misses, blood, spells): Dustin's six "recommended" answers of 2026-11-23, spec #50; Build 1 on main, PC step 5 running; what is installed on the PC
metadata:
  type: project
---

**EFFECTS YOU CAN SEE: DESIGNED 2026-11-23; Build 1 BUILT and on main at 3e212d4 (2026-11-23 ~09:20 UTC, thread "start 50"), PC step started (Dustin asked: "work on effects after haiku").** Brief `project-files/briefs/effects-you-can-see.md`, spec issue **#50**, JB2A free's 1,710 animation names in `project-files/briefs/effects-jb2a-free-keys.txt`. Thread "Design effects you can see" (Dustin: "start work on effects you can see", idea 7 of [[ideas-offered-2026-11-21]]).

**Dustin's six answers ("okay reccomended to all", 2026-11-23 12:58 AM ET; don't re-ask):**
1. Two builds. Build 1 fights: swing or shot, impact on a hit, small red splash only when Wounds are lost, bigger on a Critical Wound. Build 2 magic: circle under the caster in the Wind's colour, soft light for a prayer, something ugly for a miscast.
2. Our own code plays them (only the fight engine knows hit from miss), picked by WFRP weapon group and name words; **Automated Animations switched off, kept installed**.
3. Screen shake only on a Critical Wound and a blackpowder shot; each player has a switch for shake and for all effects.
4. Nothing drawn at a hidden token; a player sees an effect only where their PC could.
5. About ten effects the DM calls by name outside a fight (Build 2), under "one effect per beat".
6. No sounds.
Also told to him, no objection: effects never slow a fight; dead tokens still become bloodsplats; only Ablaze is a lasting effect. He asked "are these effects made by claude": no, all ready-made JB2A animations; code only picks.

**Mine (in the brief):** one sequence per attack, played when `settle()` is final (never at the roll); new hook `malusFightSettled` in `fight.js`; new `malus-narrator/effects.js` + `effects-data.js`; Sequencer database names, never file paths; engine off means no attack effects.

**Facts from the PC (2026-11-23, files only):** Sequencer 4.3.0, JB2A free 0.9.4, Token Magic FX 0.8.4, Automated Animations 8.0.6 all installed and on; A-A was never set up (no settings of its own), plays at the roll on `wfrp4e:roll*Test` hooks and matches D&D item names. Sequencer hides effects behind walls unless `.xray()`. JB2A free lacks javelin, throwing axe, sling stone, whip, net, and any sound.

**Build 1 state:** built 6f0ed0f/3e212d4; PC steps 1-4 found and fixed test faults, then (step 4, draw-probe.mjs) **Foundry 14 draws token art at mesh elevation 1 while the doc says 0, Sequencer takes the doc's 0, so tokens covered the effects**; fix b04882e gives every piece `.elevation(<tokens' mesh height>, {absolute:true})`. Any Sequencer effect over a token needs this. Check 7 now counts each effect's own pixels (fx-lib.mjs). PC step 5 waiting for Dustin's GM window (it left mid-test). The choices made are in the brief's "Choices made in the build". PC step order: game-on, sync, deploy -Check, `switch-off-aa.mjs` (backs up first; `--undo` turns AA back on), ONE F5 of Dustin's GM window (new module and AA off together), `node dm-kit/build-test/effects/probe.mjs`, `test-effects.mjs` (screenshots in the PC's temp folder, `malus-effects-*.png`: the PC session looks at them), then `fight-engine/test-fight.mjs` and `play-fight.mjs` (requests a fight turn vs its last pass, 1.14). Then: "What the probe found" in the brief, a `ready-for-human` issue for Dustin's look at a sandbox fight. Build 2 (magic, DM-called effects, Ablaze) waits for Build 1's PC step.
A rerolled result (Fortune) plays a second sequence (a miss, then the hit): recorded in the brief, to tell Dustin.

Related: [[fights-by-code-build]], [[build-queue]], [[module-search-v14]], [[foundry-setup]]
