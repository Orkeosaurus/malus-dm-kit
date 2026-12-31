# Brief: one more strike by code (Rune of Fury, Furious Assault)

Status: **LIVE, PASSED on the PC 2026-12-31 about 3:30 AM ET** (main 9d193c5d; "As built" and what the PC showed at the end).
One small build, two parts that do not depend on each other. Coded in the cloud on its own branch, then its
PC step (workflow rules 1, 5, 8 and 9).
Spec issue: #179.
Asked for by Dustin, 2026-12-30, after the search "what about like a greatsword sweep?" (4:26 to 4:27 AM ET). Thread: "Find
a sweep rule for big weapons" (on Opus 5.6, not Fable).
Place in the queue: the END (he named no place). It changes the same fight files as area of effect #178 Build 2, so it starts
once that build is on main.

## Goal

Two rules that give a fighter one more strike work by code, for a player's character and for an NPC. The one who strikes
picks who is struck. Generic: any weapon, any fighter, any fight.

## What the books say (own words; the page is the source)

| Thing | Rule | Where |
| --- | --- | --- |
| Rune of Fury | A weapon rune. While wielding the weapon: 1 level of Dual Wielder for each rune, past the talent's maximum too. For Dual Wielder the one weapon counts as two, one in each hand, so it can attack two targets with no second weapon | Dwarf Player's Guide (the module has no page numbers) |
| Dual Wielder | The first strike hits: a second at an available foe of the wielder's choice, the roll reversed (or the Critical table's), the off-hand penalty, a new defence. -10 to defences until the next Turn. No Advantage unless both hit | Core p. 136 |
| Off hand | -20; -10 with Ambidextrous, none with it twice | Core pp. 162, 132 |
| Furious Assault | Once a Round, on a hit in close combat, at once: 1 Advantage, or the Move if it is still there, for one extra attack. Its levels count on Melee Tests for extra attacks | Core p. 138 |

## What is there now (read at main f507657, not played in Foundry)

- **Dual Wielder is live** (`fight-chain.js`, `two-weapon-engine.js`, `fight-odds.js`): an NPC's hit tells the DM of the second
  strike, `> Attack: <NPC> on <token>, second strike` takes it; a player has the system card's own Dual Wield button.
- **Rune of Fury is missed.** `offhandOf()` looks for a weapon marked as in the off hand. With one runed weapon there is
  none: an NPC is never offered the strike and its line is refused, and for a player `dualStrike()` stops before it notes the
  first strike's Advantage, which counts only if both hit. The rune has three scripts of its own in the Dwarf module (the
  talent when the weapon is equipped, an option on the weapon's roll, a line in the roll's dialog).
- **Furious Assault is by hand.** Nothing in our code names it. The system adds only its line in the roll's dialog. The DM can
  write an NPC's extra attack with the line's `extra`, which charges nothing. A player's second attack is not refused.

## Decisions

**1. They get their own build (Dustin, 4:27 AM ET): "i'd do those as seperate builds."** Out of area of effect #178. Read as
these two together in one small build, apart from the areas. If he wants two, the parts split as they stand.

**2. Rune of Fury is two targets, not an area (4:26 AM ET): "its not really an aoe attack though", "it just means you get to
select 2 targets."** Nobody is hit whom the wielder did not pick.

**Taken from the book, told to him, not asked:** the rune's second strike comes only when the first one hits, as Dual Wielder
says. Furious Assault's text does not say who the extra attack is at, so it may be the same foe or another in reach. The
player always chooses whether, how it is paid and at whom (Rule Zero); for an NPC the DM does.

## The design

### Part 1: Rune of Fury

- `offhandOf()` gives the runed weapon itself when no weapon is in the off hand. With one there too, that one strikes, as now,
  unless the line names the runed one.
- The rune is the talent: an NPC whose weapon came already equipped may lack the Dual Wielder the module adds, and is not
  refused for it.
- The off-hand penalty counts on the second strike, once. `offhandBook()` gives none to a two-handed weapon or to one that is
  not marked as in the off hand, and the module's script may give its own: code adds only what is missing.
- All else is the live second strike: the words to the DM, the reversed roll, the new defence, -10 to defences, the held
  Advantage. A player strikes from their card's button. If the button does not show for one runed weapon, the note below
  carries it.

### Part 2: Furious Assault

- **When:** a melee hit by one who has the talent, in a fight, on their own Turn, not used yet this Round, with 1 Advantage or
  the Move to pay. The Advantage the hit itself gave counts. Otherwise nothing is said.
- **A player** gets the private note that spends already use (`options.js`): "Furious Assault: 1 Advantage", "Furious Assault:
  your Move", only those they can pay. The click opens the attack; they target whom they like and roll as always. It is paid
  when the roll is made. Facts, never advice, and their own "My reminders" level holds.
- **An NPC:** the hit's line tells the DM, as Dual Wielder's does. `> Attack: <NPC> on <token>, furious assault` takes it, with
  `by move` to pay with the Move; without the word the Advantage goes first, then the Move. Refused, with the reason: no
  talent, no melee hit this Turn, used this Round, nothing to pay.
- **The Move** is still there when the fighter has gone no yards this Round (the Round's path, `move-limit.js`; a charge is a
  move). Getting on or off a mount leaves no mark today: the build looks at whether it can. Paid with it, the yards left are 0
  until their next Turn, a mark kept beside `drove` in the `malusMove` flag, and "> Do: yards" can still give some back.
- The extra attack is a full attack of its own: a new roll, a new defence, no off-hand penalty, its own Advantage. It is not a
  second Action (`secondAction()` lets it through). With Dual Wielder or a Deathblow open as well, each stays open: the book
  forbids none of it.

## Out of scope

- Areas, Whirlwind of Death, Bite and Tail (#178 Build 2). Reaction Strike (Core p. 142) and the Skaven's Tail Fighting.
- Runes other than Fury. New art: the blow's own swing plays as for any attack.

## What it touches

- `fight-chain.js`, `two-weapon-engine.js`, `fight-odds.js`, `fight-attack.js`, `fight-lines.js`, `fight-words.js`,
  `fight-settle.js`; Part 2 also `options.js`, `options-engine.js`, `move-limit.js`, `move-limit-engine.js`.
- `guide/fights/attacks.md` for the words of the line. The guide itself: one line at most.
- Tests: `tools/test/two-weapon.test.mjs`, `options.test.mjs`, `move-limit.test.mjs`, `fight.test.mjs`, and
  `dm-kit/build-test/fight-rules/test-fight-rules.mjs`.
- Shares the fight files with #178 Build 2 and the branches waiting for the PC (`claude/project-thread-cfm96h`, `tvjfct`).

### To read in Foundry before coding (the PC step's probe)

1. How a weapon carries its runes, and what the rune's three scripts do.
2. With one runed weapon, one-handed and two-handed: whether the card's Dual Wield button shows, which weapon it rolls and
   what penalty that roll gets.
3. That the token's Round path is empty for one who has not moved, a player's and an NPC's.

## How to check it worked

**In the cloud:** the rows of the tests above, the code checker, a mock of each line and each refusal.

**On the PC, on sandbox copies, no player in, music silent:**

1. A great axe with a Rune of Fury, an NPC's and a player's: a hit opens a second strike at another foe they pick, the roll
   reversed, the off-hand penalty once, -10 to defences after. A third foe beside them is untouched.
2. The same with a first strike that misses, and with the axe without its rune: no second strike.
3. Furious Assault by a player: the note after a hit, 1 Advantage gone, a second foe struck. Again in the same Round: no note.
4. Paid with the Move: the token cannot walk until its next Turn. After walking first, only the Advantage is offered.
5. An NPC's: by the line, with and without `by move`, and each refusal.
6. The two-weapon, Deathblow, spend and move-limit tests and the Sandbox check still pass.

**His own look** goes on `project-files/playtest/sandbox-night.md`: a fighter with Furious Assault in one fight, and whether the
note comes at the right moment.

## As built (2026-12-31, on Opus 5.6, not Fable)

**Where it is.** `furious-engine.js` (the rules and words, pure) and `fight-furious.js` (its Foundry side) are new. The rune
is in `two-weapon-engine.js` and `fight-chain.js`. The player's note is `options.js` and `options-engine.js`, the spent Move
`move-limit*.js` and `npc.js`. It was started before #178 Build 2 was on main (Dustin, 2026-12-31: "start the things that
havent been started") and went to main first, so that build settles `fight-*.js`.

**Read from the system's and the module's code, then seen in Foundry:**

- The rune's script puts the Dual Wield mark on every roll with the weapon, the second strike's too, and gives no penalty. The
  card's button then looks for a weapon in the other hand, finds none and would roll nothing. So code takes the mark off a
  second strike, hands the button the runed weapon (`panel.js`) and puts the -20 on.
- An NPC whose runed weapon came already in its hand has no Dual Wielder on its sheet: the rune is enough.

**Readings Claude took, each easy to change:**

- A Furious Assault opens no second strike of its own (Dual Wielder is "for your Action"). A second strike or a Deathblow that
  was open stays open, and the line says so.
- It is an attack in close combat: with a ranged weapon it is refused.
- A Broken or held-fast fighter has no Move to give; a Prone one has.
- "Once a Round" is kept by the fighter's own Turn, which comes once a Round. A hit off their Turn opens nothing.
- The Advantage is paid before the roll is set up, so it does not count in it, and comes back if the player closes the dialog.
- A hit that Fortune makes of a miss after the tracker moved on still opens the extra attack, and a runed weapon's second
  strike: the DM is told to hold the next fighter for it. It is open while the tracker stands where it does then.
- A player who says it in words instead of pressing the button: `> Test for <PC>: Attack on <token>, furious assault[, by
  move]` pays and marks it the same way. The hit's line gives the DM that line.
- One who is dead, Unconscious or (an NPC) down by the defender's Critical is offered nothing.
- A runed weapon in the off hand with a plain one in the other: the plain one's hit opens its strike, talent on the sheet or not.
- The talent's levels are its line in the system's roll dialog, which a player ticks. Code's own rolls skip that dialog, so an
  NPC's extra attack goes without the +1 SL a level, as with every other talent's line there today.
- Getting on or off a mount needs no mark: the rider's token is moved, and those yards are on its path.

**Also here:** a player's hit that opens a second strike now tells the DM that the Turn is not over and holds the tracker there.
That is issue #195; close it with this build if the PC step shows it.

**Mended on the way:** the system's roll dialog tells nobody that it was closed, unless it is asked to. So the Advantage a charge
or a free attack gives a player was never taken back when they closed the dialog. `panel.js` now asks, for those rolls and for
the extra attack.

**Not done as designed:** `guide/fights/attacks.md` is unchanged. What code brings at a fight's start is at its 8 KB limit, and
the hit's own line gives the DM every word it needs. The guide's `> Attack:` line names `furious assault`.

**The PC step:** `node dm-kit/build-test/fight-rules/test-one-more-strike.mjs` (checks 1 to 5 and the probe, about 15 minutes, it
opens the sandbox copy's player in a headless window), then for check 6 `test-fight-rules.mjs --only od`,
`../fight-engine/test-table-rules.mjs`, `../spend-reminders/test-spend.mjs`, `../move-limit/test-move-limit.mjs` and the
Sandbox check. No bridge restart is needed for the fights; `tracker.py`'s changed words go live with the next one.

**What the PC showed (2026-12-31, all in the sandbox).** `test-one-more-strike.mjs`: 53 checks passed in the first run; three of a
hit made by Fortune failed on the test's own dice (99 against a foe's 94 was a hit), mended in the script, and `--only player` then
passed whole (30 lines, no fail). `test-fight-rules.mjs --only od`, `test-table-rules.mjs`, `test-spend.mjs`, `test-move-limit.mjs` and the
Sandbox check passed.

- The card's Dual Wield button shows for a player with one runed weapon (one-handed) and rolls that weapon. An NPC's two-handed one
  gets the same mark on its card.
- The off-hand penalty is on the second strike once (42 becomes 22). The rune's three scripts give the talent while the weapon is in
  hand, the mark on the roll, and +1 SL; none gives a penalty.
- The path of one who has not moved is empty, a player's and an NPC's.
- #195: the hit is no routine blow and the line says the Turn is not over. The engine was quiet in the test, so the tracker standing
  still at a real table is for the sandbox night.

Not seen: a mounted fighter's Furious Assault.
