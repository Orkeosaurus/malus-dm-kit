# Brief: code does the sums in a fight

Status: READY TO BUILD, after build 1. Build 2 of 3. Dustin answered "recc" to all twelve questions on 2026-11-20, 4:45 AM ET, so every recommended answer below is his decision: do not re-ask.
Spec issue: #32 (opened 2026-11-21).
Thread: "Cut the DM's usage with fresh conversations" (design, Fable, 2026-11-20).
Asked by Dustin 2026-11-20: "could haiku have more responsibilities", "maybe haiku could manage
damage", "i mean combat". Build: an Opus cloud thread, then the PC step.
Comes after `dm-fresh-conversations.md` (build 1, which adds the token counts this build is measured
with) and before `haiku-fights-and-help.md` (build 3, which needs it).

## Goal

In a fight the DM tells the story and chooses what the NPCs do. It never works out or applies a
number. Every attack is resolved by the WFRP4e system's own rules in Foundry and applied once, by
code, and the DM gets one line that says what happened. This holds whichever model tells the fight.

## Why

- The fight on 2026-11-20 was 61 of the hour's 106 turns and about 70% of its cost. A fight turn
  today is several requests: the DM reads the roll, makes the NPC's roll, works out damage, calls
  `wfrp4e-update-actor`, sets a Condition, sometimes checks `status`, then tells it. Each request
  sends the whole conversation again.
- Damage was applied twice that night, at 02:39: once by the DM (the guide tells it to set
  Wounds itself) and once by a player pressing Apply Damage on Foundry's opposed card (found in
  the sandbox transcript `panel\logs\tutorial-2026-11-20_025458.json` by the thread "Make the DM
  narrate clearly in normal chat"; the action log `Data\malus-log\2026-11-20_0148.md` has the
  lines). So the second hand is a button any player can press: the engine must be the only route,
  and the card's own Apply Damage must do nothing once the engine has applied that result (hide
  it, or make it refuse a result already applied).
- The DM lost count of the rounds in its own words ("Round 3" at 02:33 and again at 02:40,
  "Round 7" at 02:45). The result line therefore carries the tracker's round.
- Arithmetic by a language model is the wrong tool, and a smaller model (build 3) is worse at it.

## Decisions

7. **Code does the sums, no model** (Dustin, 2026-11-20: "recc"). Attack against defence, damage,
   armour, Wounds, Advantage and the Conditions the rules give are worked out by the WFRP4e system
   and applied once. This replaces Dustin's rule of 2026-11-15 ("You apply all damage yourself"):
   in a fight the DM never sets Wounds or a Condition the engine gave.

Decided earlier, kept: dice are open; Rule Zero (the player chooses how their PC defends and
rolls it); PC against PC by the normal rules; no Prone or other Condition without a rule; Up in
Arms critical hits, Bleeding and Shields on; Group Advantage off; stat blocks never changed; book
fights at the book's numbers; fight music and the turn banner as they are.

## Facts to confirm on the PC before any code (a read-only probe, first step of the build)

The module already calls `actor.setupWeapon`, `actor.setupSkill`, `test.roll()` and listens to
`wfrp4e:rollTest` (`panel.js`). Not yet known for WFRP4e 10.1.2, and the design depends on them:

- How an opposed test is started and finished from code: targets on the attacker's roll, the
  defender's roll, and where the result object lives (hook `wfrp4e:opposedTestResult` or the
  opposed handler on the chat message).
- How damage is applied from an opposed result (`actor.applyDamage` or the chat card's own
  action), what it returns (Wounds lost, location, armour used, a Critical), and whether any
  system setting applies it automatically. That setting is the likely second hand in the double
  damage: the build decides which single route applies damage and switches the other off.
- What the system does by itself on a hit: Advantage, Critical Wounds on doubles and at 0 Wounds,
  the Up in Arms tables, Conditions, Bleeding, a shield's or armour's damage.
- Unopposed attacks (ranged at a target who cannot defend, a Surprised target) and how the system
  wants them rolled.
- What a player who rolled their own defence from the sheet looks like to the hooks, so a manual
  roll and the engine never both resolve one attack.

Write what the probe finds into this brief under "Choices made in the build".

## Design

### 1. The fight engine (new: `dm-kit/voice/foundry-module/malus-narrator/fight.js`, run on the table GM's client like `combat.js`)

Pure parts (who defends with what, what to report, the result line) are exported and tested on
mocks in `tools/test/fight.test.mjs`. It works in the campaign and the sandbox; it knows no
campaign, PC or player name.

**A PC attacks.** As today the DM asks for the roll with a `> Test for <PC>: Attack, ...` line, now
with the target: `> Test for <PC>: Attack on <token name>, Challenging`. The player's gold button
(or a roll from the sheet with the token targeted) makes the attack. The engine then makes the
defender's roll for an NPC (the better of Dodge and the Melee skill of the weapon in hand, as the
rules let a defender choose; a `defend: "<skill>"` in the line overrides it), lets the system
resolve it, applies the result once and reports.

**An NPC attacks.** The DM writes one line: `> Attack: <NPC token> on <target token>[, <weapon>]
[, +/-N reason]`. The engine rolls the NPC's attack in the open. If the target is a PC, that PC's
player gets a gold "Defend" button offering each defence their sheet allows (Dodge, each Melee
skill in hand); the choice and the roll are the player's (Rule Zero), and a roll from the sheet
counts the same. No answer inside a set time changes nothing: the engine keeps waiting and the DM
may prompt. If the target is an NPC, the engine rolls its defence.

**After either.** The system's opposed result is applied once through the system's own route:
Wounds, the hit location, armour and Toughness, Advantage, a Critical with its table, the
Conditions that result gives. Then one message goes to the DM through the bridge (`kind: "roll"`):

    [Fight, from the DM Helper. Worked out and applied by code: do not apply anything yourself.]
    Bandit 2 attacked Gundrik with a Sword: 34 against 45 (+1 SL). Gundrik defended with Dodge:
    61 against 38 (-3 SL). Hit, right arm: 9 damage, 4 after armour and Toughness. Gundrik
    Wounds 12 -> 8. Advantage: Bandit 2 has 1, Gundrik 0. Round 2. Next: Gundrik's turn.

A miss, a fumble (with the Oops! roll when the rules call for one), a Critical (its table result
in full), a foe at 0 Wounds or dead (the engine marks it defeated on the tracker and sets the
bloodsplat as the guide has it) each have their line. The table sees the dice in Foundry's chat as
now; the engine's line is for the DM only.

**What stays the DM's.** Which NPC does what and to whom; everything that is not an attack
(a spell, a shove, a stunt, a Fear test, talk): those still use `> Test:` lines and the DM's own
judgement, and if one of them costs Wounds the DM names it with `> Damage: <token>, N[, location]
[, ignores armour]` and the engine applies it, so there is still one hand on the numbers.
`> Combat:` lines stay as they are. Fortune, Dark Deals, Fate and Resilience stay as the guide has
them: the engine waits the short time the guide gives a player to reroll before it reports a
result that would cost a PC dearly, and reports the rerolled result.

### 2. The bridge

- `fight.js` posts results to `/say` with `kind: "roll"` like `combat.js`. No new endpoint needed
  unless the probe shows one is.
- The state post from `watch.js` (build 1) already says whether a fight is on.

### 3. What the DM is told (`dm-kit/CLAUDE.md`)

"Rules: how we resolve things" and "Combat" change: the rule "You apply all damage yourself"
becomes "In a fight code applies it; you never set Wounds or a Condition the result line gave.
Outside a fight, and for harm that is not an attack, name it with a `> Damage:` line." The
"NPC rolls: roll them yourself" rule becomes the `> Attack:` line for attacks and stays for
everything else. Add the two new lines to the machine-read lines, with one example each. Take out
what the engine now does (the Advantage bookkeeping list stays as rules knowledge, shortened).
The guide should come out no longer than it went in.

## Meets other designs

- **"Give NPCs a state and real movement"** (its Round 1 asked, not answered) takes NPC movement:
  a machine line `> Move: <NPC token> to <token or spot>[, run | charge | flee]` in its own file,
  a turn sheet for each NPC as a pure function, and "doing" / "next" in a GM-only token flag. This
  build joins it in three places and builds none of them: `> Attack:` asks that module whether the
  attacker charged this turn (+1 Advantage, Core); a free attack on someone who leaves reach goes
  through `> Attack:`; the "Next: ..." end of the result line and the initiative message call the
  turn sheet on NPC turns (about 300 characters, numbers read live from the system). Until that
  build exists, "Next:" names whose turn it is and nothing more. Its build comes after this one.
  Its brief is `npc-state-movement.md`. Two things it asks of `fight.js`, both cheap to leave room
  for: **every resolved melee attack, from an NPC line or a player's own roll, passes through one
  exported function** (that build adds a call there to note who is Engaged, Core p. 159); and the
  word `free` on an attack line (`> Attack: <NPC> on <token>, free`, `> Test for <PC>: Attack on
  <token>, free`: +1 Advantage to the attacker, then an unopposed Melee Test at +20, Core p. 165).
  Take `free` in this build if the probe shows an unopposed melee attack is simple; otherwise
  parse and ignore the word with a note in the result line, and that build adds it.
- **"Make the DM narrate clearly in normal chat"** (`dm-in-chat.md`) reworks `_deliver`, `say()`
  and the chat forward in `panel.js`. The Defend button and the result line must work wherever
  that design puts the players' buttons. The builds touch the same files and run one at a time.

## Out of scope

- Which model tells the fight (build 3). Spells and prayers by code. NPC tactics by code. Moving
  NPC tokens (the NPC movement design, above). Changing any rule, stat block or optional-rule setting.
- Damage outside fights beyond the `> Damage:` line.

## Touches

`fight.js` (new), `narrator.js` (one import), `panel.js` (the Defend button, the target in the
`> Test:` line), `combat.js` (defeated on 0 Wounds if the probe says the engine should),
`tools/test/fight.test.mjs` (new), `dm-kit/CLAUDE.md`, `dm-kit/sandbox/SANDBOX.md` if it repeats
the damage rule, `dm-kit/digests/foundry-auto-modifiers.md` (what Foundry now does by itself),
`dm-kit/build-test/fight-engine/` (the PC test). A world setting changes only if the probe finds
the automatic-damage setting: then it is set by a script on the hidden login, with its header
saying why (CLAUDE.md, "Changing the world"), after a world backup.

## How to check it worked

Cloud: `node --test tools/test/*.test.mjs`, `node --check` on each changed script.

PC step (no player in the game; sandbox scene, sandbox actors only, through the hidden login):

1. The probe's answers are written into this brief.
2. A scripted sandbox fight between a copied PC and a Core "Human": a PC hit, a PC miss, an NPC hit
   on the PC defended by Dodge, one defended by a Melee skill, a Critical, a foe to 0 Wounds.
   After each: Wounds in Foundry changed exactly once and by the amount the system's opposed card
   shows; Advantage is right; the result line the bridge received matches the sheet.
3. The double-damage case from 2026-11-20, replayed: the engine applies the result, then a player
   login presses Apply Damage on the same opposed card: Wounds change once.
4. A defence rolled from the sheet instead of the button resolves once.
5. With the DM in the loop (sandbox conversation): six turns of a fight. The DM made no
   `wfrp4e-update-actor` call for Wounds and no arithmetic of its own; requests per fight turn in
   `usage.jsonl` (build 1) are lower than a fight turn's on 2026-11-20 (the transcript has them).
6. Sandbox reset afterwards; the campaign's actors untouched (compare Wounds before and after).

## Choices made in the build (2026-11-21)

Read from the WFRP4e 10.1.2 code (its tag), built and tested in the cloud. The probe
(`dm-kit/build-test/fight-engine/probe.mjs`) confirms each fact in the PC step; its answers go
under "What the probe found" below.

- **How an opposed test runs.** An attack rolled with targets makes one "handler" chat message per
  target and flags the target actor (`flags.oppose`). That actor's next roll is its defence
  (`actor.isOpposing`), and the system then posts an "opposed" result message (`system.opposedTest`,
  `system.handlerId`). The engine watches `createChatMessage` for those two kinds; it needs no
  other hook. A failed shot makes no result at all: the system posts `OPPOSED.FailedRanged` and
  leaves the target flagged, so the engine clears the flag and reports a miss.
- **The second hand on damage.** No system setting applies damage by itself. Nothing is applied
  until something calls `actor.applyDamage(damage, {opposedTest})`, and the only callers are the
  card's Apply Damage button and its right-click entries. So the one route is the engine's own
  `applyDamage` call, and a guard on `wfrp4e:applyDamage` (on every client) aborts any other
  application of a result the engine owns: once it is applied, and while it is under 60 seconds
  old and the engine is still working on it. The abort keeps the applied card's text and adds
  "Applied once, by the DM Helper (fights by code): nothing more to apply." No world setting
  changes.
- **What the system leaves undone, and the engine does.** The system moves no Advantage after an
  opposed test, rolls no Critical Wound (it only shows a link, with the Up in Arms modifier) and
  sets no Prone at 0 Wounds. The engine:
  - rolls the Critical Wound table for a hit on a critical, and for the system's link at 0 Wounds
    (with its modifier);
  - gives a defender's successful double with a weapon to the attacker as a Critical (Core p. 160);
  - rolls Oops! for every fumble, and does not apply it: the line gives its text and says so, and a
    Wound it costs is the DM's `> Damage:` line;
  - moves Advantage by Core pp. 164-165. The winner of an opposed test gains 1 and the loser loses
    all of it; an unopposed hit that wounds gains 1, and the wounded loses all of it. At a round's
    end, anyone who gained none loses 1. Outnumbering and Assess stay the DM's. What an attack adds
    before its roll is one function for both kinds of attacker (`attackBonus`).
  - sets Prone at 0 Wounds (Core p. 172) and marks an NPC defeated on the tracker, so the
    bloodsplat follows. A Death Critical marks an NPC dead, and for a PC it says Fate can save
    them (the player's choice). `combat.js` is unchanged.
- **Unopposed attacks.** These are rolled through the system's own `resolveUnopposed`: a free
  attack, an Unconscious or Surprised target, and a shot at a target with no shield of 2 or more.
  An unopposed roll that failed is a miss, even at 0 SL (Core p. 159; the system lets that through).
  Surprise ends after the first attack. `free` and `charge` are taken in this build: `free` is +1
  Advantage and +20 (Core p. 165), `charge` is +1 Advantage, a Surprised target gives +1 Advantage
  and +20, and a Stunned one gives +1 Advantage in melee. The NPC movement build may take over
  `charge` when it knows who charged. A PC's attack from the sheet gets that Advantage when its
  dialog opens, and gives it back if the dialog is cancelled. The DM's `free` and `defend:` words
  are kept under the target token's own name, so "Attack on Bandit" finds the token "Bandit 2".
- **Defences.** For an NPC the engine picks the better of Dodge and the Melee skill of each weapon
  in hand or its first melee trait; against a shot, only a shield of 2 or more. `defend: <skill>` in
  the DM's line overrides that. For a PC the player gets gold Defend buttons on their panel, one
  for each defence the sheet allows, and a roll from the sheet counts the same (Rule Zero). The
  engine never rolls a PC's defence. A PC here is any `character` actor, one whose player has no
  login yet included (NPCs and hirelings are `npc` or `creature`): code never rolls its defence,
  never attacks with it from a `> Attack:` line and never marks it dead. Such a PC's buttons show in
  the GM window, to be rolled on that player's word.
- **Fortune before a hit lands.** A hit on a PC whose player holds Fortune waits 15 seconds for a
  reroll. If the hit would bring a Critical Wound or 0 Wounds it waits 30 seconds, Fortune or not.
  The player's panel shows "Take it", plus "Deflect it" when the hit is a critical on armour
  (Critical Deflection, Core p. 299). A reroll inside the wait is the result that counts.
- **If the engine fails.** An error in an attack tells the DM that code could not finish it, and
  whether its damage was already applied. The DM then works it out by the book and names the harm
  with a `> Damage:` line. The guard keeps blocking the card, so it is still one hand.
- **The switch.** The world setting "Code resolves attacks in a fight" (`malus-narrator.fightEngine`,
  on by default). Off: the chat cards work as before, and a `> Attack:` or `> Damage:` line gets the
  DM one line back saying it did nothing and to work it out by the book.
- **Who sees the line.** It goes to the bridge as kind `roll`, so it sits in the panel's history,
  but `private.js` shows it to GM logins only (it holds an NPC's Wounds); players get the empty
  placeholder. The table hand never puts it in a prompt. The engine's own posts (Oops!, a
  `> Damage:` card) carry the module's `machine` flag, so the chat forward never sends them to the
  DM as table chat.
- **A fight started in the same reply.** When `> Combat: start` comes before an `> Attack:` in one
  reply, the engine waits up to 15 seconds for the tracker to start, so the line has its round.
- **Where it runs.** On the table GM, the active GM that isn't "Claude", as in `combat.js`. When
  the Claude login is the only GM, it runs there (`game.users.activeGM`), so the PC step works
  without Dustin's window.
- **The test channel.** `MalusFight.ask(run, args)` reaches the engine wherever it runs, over the
  module socket, and only answers a GM. `quiet` keeps the result lines from the DM (no DM turn) and
  `force` sets the dice of the engine's next rolls (`preData.roll`, `preData.hitloc`). Set dice
  lapse after two minutes, and the test clears both at its end, so nothing is left in play. Check
  2's "the result line the bridge received" is read from the engine's own copy (quiet, no DM
  turn); `play-fight.mjs` checks the bridge's copy (5c).
- **The PC step.** Run in this order:
  - `probe.mjs` (read only);
  - `test-fight.mjs` (checks 2, 3, 4 and 6, quiet and with set dice);
  - `play-fight.mjs` (check 5, the DM in the loop, then 6).
  All three are in `dm-kit/build-test/fight-engine/`. Deathblow and Shooting into Melee (ON 2026-11-27) add
  `test-table-rules.mjs` beside them: brief `deathblow-shooting-into-melee.md`.

### What the probe found

PC step, 2026-11-23 (`probe.mjs` on the hidden login, world malus, WFRP4e 10.1.2, Foundry 14.370, no players in):

- Every actor call the engine makes is there (`applyDamage`, `setupWeapon`, `setupSkill`, `setupTrait`,
  `modifyAdvantage`, `setAdvantage`, `clearOpposed`, `physicalNonDamagedArmourAtLocation`, `convertHitLoc`, the
  three Condition calls), and `actor.isOpposing` tells a defence roll from any other.
- The opposed flow's message models are `handler` and `opposed`. `resolveUnopposed` is not on the `handler` model:
  it is on the handler message's `system.opposedHandler`, an `OpposedHandler` (`game.wfrp4e.opposedHandler`),
  which is where the engine calls it. The first probe looked on the model and failed; it now looks there.
  `updateResultMessage` and `onApplyDamage` are on the `opposed` model.
- No setting applies damage or Advantage by itself. The ones that touch a test: `automaticSuccess` 5,
  `automaticFailure` 96, `autoFillAdvantage` on, `rangeAutoCalculation` on, Group Advantage off. No other module
  hooks the system's events.
- A failed shot posts "Test Failed: Automatically lose opposed tests" (`OPPOSED.FailedRanged`).
- The Critical Wound tables by location are the Up in Arms ones (head, arm, body, leg; 20 results each), found the
  way the system finds them; Oops! and Hit Location are there too.
- The Core "Human" (W 12, TB 3, Dodge 30) defends with Dodge or its Weapon trait; the sandbox copies' defences are
  Dodge and their weapons in hand.

What the first scripted fight found (`test-fight.mjs`), fixed in the cloud the same day:
- A Critical Wound's own Wounds land a moment after its item does (the system's `_onCreate` does not wait for its
  update), so the line gave the Wounds before them ("12 -> 9" with a 4-Wound Critical on top). The engine now waits
  for them (`afterCrits`, up to 2 s), the line's Wounds sentence comes after the Critical, and 0 Wounds (Prone,
  defeated) is judged on the sheet as it ends up. The same goes for a `> Damage:` line and an attacker's Critical.
- The card's "Applied once, by the DM Helper" note was there; the test cut the card's text at 300 characters and
  the call's answer at 160, before it. It now reads the whole text.
- Second run (2026-11-23 02:28 UTC): the probe and check 3 passed, but both attacks that rolled a Critical Wound hung
  for good on the Critical table's roll. The system's `rollTable(..., {showRoll: true})` waits for Dice So Nice to land
  in the engine's window, and a window that is minimized or behind another never draws them. The engine now posts the
  roll itself and reads the table at that number with no dice of its own to wait for (`openTable`, for the Critical
  Wound tables and Oops!); the 3D dice still show wherever a window draws them.
- Third run: the probe and the scripted fight passed every check; the fight with the DM passed its checks too, but the
  Bandit's second hit on the PC stalled the engine for good. Its Critical Wound (Broken Nose) carries an "immediate"
  script that rolls an Endurance test (`setupSkill` with no skipDialog): the system opens its dialog in the window
  that puts the item on and waits there, and the crit's Wounds and Conditions land only after it. So the DM never got
  that attack's line and gave the Bandit a second turn. Many Critical Wounds in the Up in Arms tables have such a test.
  The engine now puts a Critical Wound on through `putCrit`: a PC's goes to the window of a player of theirs who is in
  (their dialog, their roll: Rule Zero), else the window that plays them; an NPC's test is rolled by code as its
  dialog stands; the engine waits 4 s at most, and the line says where a test still waits ("not yours to roll") or
  that code rolled it. New PC-step checks 2g (an NPC's, rolled by code) and 2h (a PC's, never rolled by code).
- Everything else passed: each hit applied once and by the card's amount, Advantage, the line against the sheet,
  0 Wounds, the 2026-11-20 double damage (Apply Damage pressed three ways changed nothing), a sheet-rolled Dodge
  resolved once, and the fight with the DM (`play-fight.mjs`: six turns, no Wounds set by the DM, 1.29 requests a
  fight turn against 1.32 on 2026-11-20).
