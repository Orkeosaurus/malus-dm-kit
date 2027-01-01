---
name: area-creatures-guns-build
description: Areas #178 Build 2 (Breath, Vomit, Howl, guns): state, branch, PC test, traps
metadata:
  type: project
---

Spec #178, brief `project-files/briefs/area-of-effect.md` ("Built differently" under Build 2 says where the code parts from it).
Build 1 is [[area-of-effect-build]], the pictures [[area-pictures-build]], Dustin's answers [[area-of-effect-survey]].

**STATE: LIVE, PASSED on the PC 1-1 about 3:40 AM ET** (main 1b94d3bc; on Dustin's "unpause and swarm it", 1-1 2:52 AM ET). #178 closed.
Coded on Opus 5.6 at medium, not Fable. Thread `cmsg_01KARzM13gEMfH6PzGapfBBVQHLSriWHakgQ3JgMc3vjoe`. Every part of its test passed over
four runs, and ten tests beside it (497 checks) on 47a56a7b. The PC found one fault in the game: a player's Breath spell was told by its
target's name (fixed, 1b94d3bc); the other failures were the test's own. His own look is owed (sandbox-night.md).

**What it does:** `> Attack: <creature>, Breath on <target>` (Vomit the same, Ghostly Howl with no target) finds everyone in it,
charges the Advantage, one roll against each one's own Dodge, one line when the last has rolled. Spread, Whirlwind of Death (the
DM picks who opposes: `> Do: whirlwind <foe>`), Corrosive Blood, the 1 Advantage for a Bite, Tail or Tongue beside the Action,
smoke as a ring nobody sees through, a Grudgebuster's second blast, a carcass, Bone Smasher, a loud shot; the spells Breath and
Stream of Corruption end as such an attack (`> Do: breath <PC>, fire` says which sort).

**Its files** (narrator module): `fight-area-engine.js` (pure), `fight-area.js`, `fight-whirl.js`, `fight-after.js`,
`fight-smoke.js`; the DM's page `dm-kit/guide/fights/areas.md` (event `area_attack`).

**PC test:** `node dm-kit/build-test/fight-rules/test-area-attacks.mjs` (parts b v h s w c t m; about 15 minutes, a guess), then the
list in its header. Silent, no player in, bridge restarted first (do_lines.py has new lines). His own look: sandbox-night.md.

**Traps found:**
- The system adds up what lies on EVERY target of a melee roll (Prone +20, Blinded +10 each): a roll at several is set up at one
  target, and the others join `test.context.targets` before it is rolled (`aimAtAll`).
- Every sheet stores Breath and Vomit as melee: `setupSpew` empties `attackType` while the roll is set up.
- Items carry scripts that post their own cards or open boxes for what code does (a type's effects, Corrosive Blood, the
  Grudgebuster's scatter): held back or kept out in a fight.
- With #179: a Bite, Tail or Tongue that hits opens a Furious Assault; the extra attack is never a Breath, Howl or Whirlwind. A Whirlwind
  opens no second strike (its rule). A Spread gun's shot and a Whirlwind sound once, with their picture (`addBlowSound`).
- Spread's Damage by range never comes in 10.1.2 (it compares the band's key with its name); code puts the name in. When the
  system does it itself, take ours out or it counts twice.
- An untrained user's weapon has no Qualities (Core p. 294), so no Spread: a PC without Ranged (Blackpowder) hits one.
- In a PC test: a PC's hands are full by the system's rule (put its weapons away before equipping one); `MalusFight` state's
  `acted` keeps an older fight's Actions until the next one (read it by the running combat's id).

**Merging:** cfm96h and r6xktb have it merged in already (8de6f97, before the PC's fix of magic-pc.js, 1b94d3bc).

Related: [[build-queue]], [[one-more-strike-build]], [[pc-step]]
