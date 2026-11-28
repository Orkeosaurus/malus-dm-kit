# Deathblow and Shooting into Melee ON (build brief, 2026-11-27)

Dustin, 2026-11-27: "yes." to turning on the optional rule Deathblow (Core p. 160), with his reading "if a character
kills a creature in one hit it counts as a deathblow", and "yes" to Shooting into Melee (Core p. 162). Build: an Opus
cloud thread ("Turn on Deathblow and Shooting into Melee"), then the PC step. It changes fights by code
(`fights-by-code.md`), so that brief's decisions hold: Rule Zero, open dice, code applies each attack once.

## The rules as the table plays them

Written for the DM and the rules clerk in `dm-kit/table-rules.md` (Optional rules) and for the DM and the fight desk in
`dm-kit/CLAUDE.md` ("Rules: how we resolve things", a section the fight desk's guide is cut from).

- **Deathblow.** One melee hit takes a foe who had all its Wounds to 0 Wounds or dead (the table's reading of "a single
  blow"; asked of Dustin on a card 2026-11-27, built on the recommended answer). The attacker may step into the fallen
  one's place and attack another foe in reach, up to its Weapon Skill Bonus times in one Turn, never the same character
  twice; a Deathblow attack that does not kill ends them for the Turn. A Swarm's strike (p. 342) and a strike by a larger
  creature (Size, p. 341) activate it without a kill. A PC's Deathblow is the player's choice (Rule Zero); an NPC's is
  the DM's.
- **Shooting into Melee.** A shot at a target Engaged with someone else (npc.js `MalusNPC.engagedWith`, the shooter left
  out) gets -20. A miss the -20 alone made hits one of the others, picked at random in the open. A shooter who does not
  care whom it hits shoots into the group (`group` on the line): no -20, +20 for 3-6, +40 for 7-12, +60 for 13 or more,
  whom it is at rolled first, and a hit only that bonus made succeeds with +0 SL.

## How code does it (`malus-narrator/fight.js`, `panel.js`)

- Deathblow: `settle` reads each melee attack's result (`deathblowWhy`) and steps a record kept per attacker for the
  Turn of the combatant whose Turn it is (`deathblowStep`); the line gets its words (`deathblowNote`). Code offers;
  it never makes the extra attack.
- The -20 goes in the test's `preData.options.engagedModifier`, the field WFRP4e 10.1.2 uses for its own "engaged"
  -20 and reads for its "hit another engaged target" note, so the two are never counted twice (`afterSetup`, run on
  every weapon roll at a target: an NPC's `> Attack:` line, a PC's gold button and a roll from the sheet).
- The stray hit (`strayHit`, from the system's "failed ranged" card) is the system's own attack again on the one the
  1d picked: the same roll and hit location against the target without the -20, unopposed, marked edited so no second
  arrow or reload is spent; the shooter gains no Advantage by it. A stray shot skips anyone already down.
- `group` (`groupShot`) rolls whom the shot is at among the target and those Engaged with it, before the roll; a hit
  only the bonus made loses its SL from the damage, and against a shield's defence is won or lost again at +0 SL.

## The PC step

No player in the game, sandbox only, after the push is in and the GM windows reloaded (`docs/agents/pc-step.md`):
- `node dm-kit/build-test/fight-engine/test-table-rules.mjs` (checks 1a-1f Deathblow, 2a-2f Shooting into Melee and
  into a Group, 3 the sandbox reset and the campaign's PCs untouched);
- `node dm-kit/build-test/fight-engine/test-fight.mjs` again, since fight.js changed (the scripted fight's checks).

The real-fight checks of both rules, with the DM and the fight desk in the loop, are groups in the future fight test,
issue #79.

## Result (2026-11-28)

PASSED and LIVE. `test-fight.mjs` 58 of 58 at d723487 (fight.js has not changed since), `test-table-rules.mjs` 37 of 37
at 7fc7557. On the way: the Scene Maker walks a token cast in sight in from a way in, and that walk went on playing in
the Gamemaster's window after the test had moved the token, so the engine saw the shooting range elsewhere. The test
now casts hidden, puts each token down with no animation and checks the engine's own view (`MalusFight.ask("look")`).
