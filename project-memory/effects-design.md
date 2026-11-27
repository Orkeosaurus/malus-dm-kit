---
name: effects-design
description: Effects you can see (hits, misses, blood, spells): Dustin's six "recommended" answers of 2026-11-23, spec #50; Build 1 PASSED its PC step at b04882e (2026-11-23); what is installed on the PC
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

**Build 1 PASSED (2026-11-23, PC step 5 at b04882e: test-effects 115 PASS, test-fight 58 PASS).** Built 6f0ed0f/3e212d4; steps 1-4 fixed test faults, then draw-probe.mjs found **the tokens drawn over the effects: every token's art (mesh) was at elevation 1 while its document said 0, and Sequencer takes the document's height** (after a Foundry restart the art was at 0 again; cause unknown). Fix: every piece gets `.elevation(<the two tokens' mesh height>, {absolute:true})`; any Sequencer effect over a token needs the same. Check 7 counts each effect's own pixels (`dm-kit/build-test/effects/fx-lib.mjs`: map drawn with and without it); reuse it for Build 2 and lights. Automated Animations stays OFF (`switch-off-aa.mjs --undo` turns it on). Open after Build 1: Dustin's own look at a sandbox fight, issue #59 (ready-for-human; changes after it go to a new thread, the build thread was closed on his word 11-23); Build 2 (magic, DM-called effects, Ablaze) PUSHED 2026-11-27 at b305267; first PC run mostly passed; fixes at 812e90f (each screen plays its own copy of an effect: Sequencer times a sequence in the window that plays it, and the covered Gamemaster window held it back); second PC run owed: see [[effects-build-2]].
A rerolled result (Fortune) plays a second sequence (a miss, then the hit): recorded in the brief, to tell Dustin.

Related: [[fights-by-code-build]], [[build-queue]], [[module-search-v14]], [[foundry-setup]]
