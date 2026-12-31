---
name: area-creatures-guns-build
description: Areas #178 Build 2 (Breath, Vomit, Howl, guns): state, branch, PC test, traps
metadata:
  type: project
---

Spec #178, brief `project-files/briefs/area-of-effect.md` ("Built differently" under Build 2 says where the code parts from it).
Build 1 is [[area-of-effect-build]], the pictures [[area-pictures-build]], Dustin's answers [[area-of-effect-survey]].

**STATE: CLOUD-DONE 12-31, NOT on main.** Branch `claude/project-thread-blioii`, main merged in 12-31 (a934b66f: with #168, Build 3 the pictures, the
fight sounds, one more strike #179 and the spot sounds). Coded and reviewed on Opus 5.6 at medium, not Fable. Cloud checks all green
(3,487 script tests, 2,590 Python, the code checker).
Thread `cmsg_01KARzM13gEMfH6PzGapfBBVQHLSriWHakgQ3JgMc3vjoe`. PC test: HIS YES ASKED on a card 12-31 (this line says so once he
answers).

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

**Merging:** still to meet it: cfm96h and r6xktb (fight-*.js, panel.js; cfm96h magic*.js too), hogntf. Whoever is second settles it.

Related: [[build-queue]], [[one-more-strike-build]], [[pc-step]]
