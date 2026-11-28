# WFRP 4e — DM Rules Digest (from the Core Rulebook)

Read from Dustin's own copy of the WFRP 4e Core Rulebook (J:\warhammer fantasy roleplay\1 - Already in my Foundry\Core Rulebook\Warhammer_Fantasy_Roleplay_PDF_version4.pdf, the same file as the old wfrp_4theditionrulebook.pdf, 352 pp, already includes the Feb errata) on 2026-11-10. Page numbers are book pages (PDF page = book page). Full searchable text: `wfrp-library/text/wfrp_4theditionrulebook.txt`. This replaces the "from memory" section of `wfrp4e-rules-digest.md`.

The Golden Rule (p149): if a rule hurts the fun, change or ignore it. But failure and risk are part of the fun.

---

## 1. Tests (p149–155)

- **Simple Test:** d100, roll ≤ skill/characteristic = success. Use when only yes/no matters.
- **Automatic:** 01–05 always succeeds (at least +1 SL); 96–00 always fails (at most −1 SL).
- **Dramatic Test / Success Levels (SL):** SL = tens digit of target − tens digit of roll. Optional "Fast SL": on a success SL = the tens die.
- **Outcomes:** +6 Astounding ("yes, perfectly"), +4/5 Impressive ("yes, and"), +2/3 Success, +0/1 Marginal ("yes, but"), −0/−1 Marginal Fail ("no, but"), −2/−3 Fail, −4/−5 Impressive Fail ("no, and"), −6 Astounding Fail.
- **Difficulty:** Very Easy +60, Easy +40, Average +20, Challenging +0 (default in combat), Difficult −10, Hard −20, Very Hard −30. Stack penalties to max −30 and bonuses to max +60, and net bonus against penalty.
- **Opposed:** higher SL wins. On a tie the higher skill wins, then stalemate or reroll. Margin = SL difference. With no difficulty stated it's Challenging.
- **Extended:** add up SL over several rolls until you hit a target. If the running total drops below 0, start over.
- **Assistance (p. 155):** with the GM's leave; the one with the best chance rolls, +10 per helper. A helper needs at least 1 Advance in the skill and is normally adjacent. You can have at most (relevant characteristic Bonus) helpers. No help on resisting disease, poison, fear or hazards, or anything else the GM deems inappropriate.
- **Doubles:** reroll = roll once more only; reverse = swap the digits (used for hit location).
- **Optional:** tests above 100% get +1 SL per full 10 over (OFF). Doubles count as crit/fumble on every test (p152: a passed double is an Astounding Success, a failed one an Astounding Failure; ON at this table, Dustin 2026-11-28).

## 2. Character creation essentials (p24–44)

- **Species d100:** 01–90 Human, 91–94 Halfling, 95–98 Dwarf, 99 High Elf, 00 Wood Elf. Accepting the roll gives +20 XP.
- **Career:** accept 1st random roll +50 XP; pick from 3 rolls +25 XP.
- **Characteristics:** 2d10 + species base. Keep them as rolled +50 XP, rearrange +25 XP, or point-buy 100 points (4–18 each).

| | Human | Dwarf | Halfling | Elf |
|---|---|---|---|---|
| WS | +20 | +30 | +10 | +30 |
| BS | +20 | +20 | +30 | +30 |
| S | +20 | +20 | +10 | +20 |
| T | +20 | +30 | +20 | +20 |
| I | +20 | +20 | +20 | +40 |
| Ag | +20 | +10 | +20 | +30 |
| Dex | +20 | +30 | +30 | +30 |
| Int | +20 | +20 | +20 | +30 |
| WP | +20 | +40 | +30 | +30 |
| Fel | +20 | +10 | +30 | +20 |
| Wounds | SB+2TB+WPB | same | 2TB+WPB | same as Human |
| Fate / Resilience / Extra | 2/1/3 | 0/2/2 | 0/2/3 | 0/0/2 |
| Move | 4 | 3 | 3 | 5 |

- **Skills:** 40 Advances across the 8 first-level career skills (max 10 in any one), plus 1 career talent. Species also gives skill and talent picks.
- **Characteristic Bonus** = the tens digit.
- **XP costs** are in the old digest (25/30/40… per characteristic advance, 10/15/20… per skill advance).
- **Motivation** drives Resolve recovery.
- **Careers (64):** Academics (Apothecary, Engineer, Lawyer, Nun, Physician, Priest, Scholar, Wizard); Burghers (Agitator, Artisan, Beggar, Investigator, Merchant, Rat Catcher, Townsman, Watchman); Courtiers (Advisor, Artist, Duellist, Envoy, Noble, Servant, Spy, Warden); Peasants (Bailiff, Hedge Witch, Herbalist, Hunter, Miner, Mystic, Scout, Villager); Rangers (Bounty Hunter, Coachman, Entertainer, Flagellant, Messenger, Pedlar, Road Warden, Witch Hunter); Riverfolk (Boatman, Huffer, Riverwarden, Riverwoman, Seaman, Smuggler, Stevedore, Wrecker); Rogues (Bawd, Charlatan, Fence, Grave Robber, Outlaw, Racketeer, Thief, Witch); Warriors (Cavalryman, Guard, Knight, Pit Fighter, Protagonist, Slayer, Soldier, Warrior Priest). Career pages are p53–116.

## 3. Combat (p156–166)

**Round:** check Surprise, then each combatant takes a Turn (one Move and one Action) in Initiative order. Ties go to higher Agility, then an opposed Agility test. Optional random initiative: Initiative test, or d10+I, or d10+AgB+IB.

**Surprise:** an Opposed Stealth vs Perception (worst sneaker against each spotter). A Surprised character gets no Action or Move, can't oppose attacks, and attackers get +20. It ends at the end of the Round or after the first attack. It can be removed with a Resolve point.

**Attack sequence:**
1. **Melee:** Opposed Melee test (the defender may use Dodge or other skills if the GM allows). The winner gets +1 Advantage. **Ranged:** a plain Ranged test (no opposition and no Advantage for the target). You can't shoot while Engaged unless you have a Pistol.
2. **Hit location:** reverse the attack roll. 01–09 Head, 10–24 Left (secondary) Arm, 25–44 Right (primary) Arm, 45–79 Body, 80–89 Left Leg, 90–00 Right Leg.
3. **Damage** = Weapon Damage (melee is usually SB+X) + SL of the attack.
4. **Wounds lost** = Damage − (TB + AP at that location), minimum 1. If this takes the target below 0, they suffer a Critical Wound and fall Prone.

**Criticals and fumbles:**
- Any *successful* combat roll that is a double is a **Critical**, even for the defender. The target takes a Critical Wound: roll a new hit location, then d100 on that location's table.
- Any *failed* double is a **Fumble**: roll on the Oops! table.
- Blackpowder, Engineering or Explosive weapons that fumble on an even double **misfire**. The weapon explodes for full damage to the shooter's primary arm and is destroyed.

**Oops! (d100):**
- 01–20: lose 1 Wound (ignore TB and AP).
- 21–40: weapon takes 1 damage and you act last next round.
- 41–60: −10 on next Action.
- 61–70: lose next Move.
- 71–80: lose next Action.
- 81–90: Torn Muscle (Minor), which counts as a Crit.
- 91–00: hit a random ally (units die = SL), or gain Stunned.

**Combat modifiers (Combat Difficulty, p161; checked against the book 2026-11-28):**
- +60 Very Easy: shooting a Monstrous target, shooting into a crowd of 13 or more.
- +40 Easy: Point Blank range, an Enormous target, outnumbering 3:1, shooting into a group of 7–12.
- +20 Average: a Large target, Short range, aimed last turn, a group of 3–6, flank or rear of an Engaged foe, outnumbering 2:1, target Prone.
- +0 Challenging: a standard attack; shooting an Average target. Every combat test is Challenging unless the rules say otherwise (p158).
- −10 Difficult: you are Prone or beneath your target, mud/heavy rain/difficult terrain, Long range, shot after using your Move, a Small target, target in soft cover (a hedge).
- −20 Hard: called shot, a weapon longer than Average in an enclosed space, shooting into fog, mist or shadow, extreme weather, dodging while Prone or mounted, close combat in darkness, a Little target, off hand, target in medium cover (a wooden fence).
- −30 Very Hard: attacking or dodging in deep snow, water or other arduous terrain, a Tiny target, Extreme range, shooting in darkness, target in hard cover (a stone wall).
- Combining (p162): penalties add to at most −30 and bonuses to at most +60; a bonus and a penalty net out (deep snow −30 and a Prone target +20 make −10).

**Size to-hit modifiers, shooting (p162):** Tiny −30, Little −20, Small −10, Average 0, Large +20, Enormous +40, Monstrous +60. A hit only this modifier made (the test would otherwise have failed) succeeds with +0 SL (errata); the same for the Shooting into a Group bonus. In melee a smaller attacker gets +10 to hit a larger one (p341).

**Other combat rules:**
- **Helpless** targets are hit automatically in melee.
- **Outnumbering:** +20 at 2:1, +40 at 3:1. Outnumbered combatants lose 1 Advantage each round.
- **Two weapons:** off hand −20. The Dual Wielder talent lets you attack with both.
- **Unarmed/Grapple:** declare it before rolling. A win gives the target Entangled. On later turns, use an Opposed S test to deal SB+SL damage ignoring AP, or to add or remove Entangled. Others attacking grapplers get +20 against the lower-Advantage grappler and +10 against the higher.
- **Mounted (p163):** use the mount's Move. A rider's melee attack on a target smaller than the mount +20; in close combat, attacking a rider whose mount is larger than you −10. −20 Dodge without Trick Riding. A mount without Skittish attacks with its own Action.
- **Optional rules:** On the Defensive (spend your Action for +20 to one defensive skill), Deathblow (each kill lets you move and attack again, up to WSB times), Shooting into Melee (−20, and a miss caused by that penalty hits another combatant). Deathblow and Shooting into Melee are ON at this table (Dustin, 2026-11-27): `table-rules.md`.
- **Pulling blows:** declare it before rolling to ignore crits.
- **Sudden Death option for mooks:** they die or drop when Wounds run out.

**Advantage (p164):**
- Each point gives +10 to combat and Psychology tests.
- **Gain +1 for:** charging (from at least Move yards away, within Run), winning an opposed test, attacking Surprised foes, Assess (using a skill tactically), defeating an important NPC (+2 for a nemesis), or wounding without an opposed test.
- **Lose ALL** on losing an opposed test, taking any Condition, or losing any Wounds.
- **Lose 1** at round end if you gained none or are outnumbered. All Advantage resets after combat.
- Optional caps: max = Initiative Bonus, or a fixed 2, 4 or 10.

**Moving (p164–166):**
- Grid is 1 inch = 2 yards, so Move 4 is 4 squares. Walk = 2×M yards, Run = 4×M yards.
- **Charge:** Move into melee, and your Action must be a melee attack.
- **Disengage:** with more Advantage than your foes, drop to 0 Advantage and leave freely. Otherwise use your Action for an Opposed Dodge/Melee test.
- **Flee:** the foe gets +1 Advantage and a free unopposed +20 attack. If you're hit, make a Cool test or gain Broken (+1 per −SL).
- **Sprint:** Action, Average Athletics, Run + SL extra yards.
- **Climb:** half rate on easy surfaces, or Average Climb for M+SL extra yards.
- **Leap:** M feet with no test. Farther: Average Athletics with a run-up of at least M yards (Challenging without); a pass adds +1 foot per SL, 6 inches at +0 SL. Strong Legs (p. 146) adds its level to the SL.
- **Falling:** 1d10 + 3 per yard, minus TB (not AP). If Wounds lost exceed TB, you're Prone. A deliberate jump allows Average Athletics: −1 yard, −1 more per SL; at 0 yards or less, no Damage. Catfall (p. 134) gives the same test on any fall. In play: `> Damage: <token>, fall of N yards[, landed +S SL]` (code rolls it).
- **Pursuit:** the GM sets a Distance of 1–8. Each round both sides test (Athletics/Ride/Drive). Compare the lowest pursued SL with the highest pursuer SL and adjust Distance by the difference. At 0 they're caught (the pursued may sacrifice their slowest). At 10+ they escape. A higher Move gives +1 SL per point of difference.

## 4. Conditions (p167–169)

Conditions stack with themselves. Different penalty sources don't stack: take the worst. Gaining any Condition loses all Advantage. A Resolve point removes one Condition.

- **Ablaze:** at round end take 1d10 +1 per extra Ablaze, minus TB and the lowest AP (min 1). An Athletics test removes 1, plus 1 per SL.
- **Bleeding:** lose 1 Wound per round. −10 to resist infections. At 0 Wounds you fall Unconscious, and each round there's a 10% death chance per Bleeding (a double means lose 1 Bleeding). A Heal test removes 1 + SL, and healing magic removes 1 per Wound healed. Clearing all gives Fatigued.
- **Blinded:** −10 to sight tests, and attackers get +10. Remove 1 every other round.
- **Broken:** must flee and hide, and −10 to anything else. You can't rally while Engaged. Unengaged, a Cool test at round end removes 1 + SL. A full round hidden removes 1. Clearing all gives Fatigued.
- **Deafened:** −10 to hearing tests. Flank and rear attackers get +10. Remove 1 every other round.
- **Entangled:** no Move, and −10 to anything involving movement. An Opposed S test against the source removes 1 + SL.
- **Fatigued:** −10 to all tests. Removed by rest (GM sets how much).
- **Poisoned:** lose 1 Wound per round and −10 to all tests. At 0 Wounds you can't heal. If Unconscious, make an Endurance test after TB rounds or die. An Endurance or Heal test at round end removes 1 + SL. Clearing all gives Fatigued.
- **Prone:** doesn't stack. Your Move only lets you stand or crawl at half speed. −20 to movement tests, and melee attackers get +20.
- **Stunned:** no Action, half Move. You can defend, but not with Magick. −10 to all tests. Attackers gain +1 Advantage before rolling. A Challenging Endurance test at round end removes 1 + SL. Clearing all gives Fatigued.
- **Surprised:** see Combat.
- **Unconscious:** doesn't stack. Attackers get "I Will Not Fail" for free (or the GM may rule a hit simply kills). Waking up gives Prone and Fatigued.

## 5. Fate, Fortune, Resilience, Resolve (p170–172)

- **Fortune** (pool = Fate, refills each session or roughly every 4 hours): reroll a failed test, +1 SL after a roll, or choose when you act this round.
- **Spend permanent Fate:** *Die Another Day* (you survive but are out of the scene) or *How Did That Miss?* (the damage is avoided entirely). The GM may award Fate for extreme heroism, usually at the end of an adventure.
- **Resolve** (pool = Resilience, regained by acting on your Motivation): immune to Psychology until the end of next round, ignore crit modifiers for a round, or remove 1 Condition (removing Prone also regains 1 Wound).
- **Spend permanent Resilience:** *I Deny You!* (refuse a mutation) or *I Will Not Fail!* (choose the dice result; you win opposed tests by at least 1 SL and may choose the crit location).

## 6. Injury, Criticals, Death, Healing (p172–181)

- **0 Wounds:** you're Prone and can't stand until healed. After TB rounds without healing you fall Unconscious.
- **Damage beyond 0 Wounds** causes a Critical Wound. If the excess is less than TB, subtract 20 from the crit roll (min 01).
- **Death:** if Unconscious at 0 Wounds with more Critical Wounds than TB, you die at the end of the round unless a crit is healed. Some "00" results kill outright, so it's time to spend Fate.
- **Critical Hit procedure:** roll a new hit location, then d100 on that table. Crit Wounds ignore TB and AP. Unconscious from a crit lasts until the end of the encounter or Medical Attention.

**Critical tables (Wounds lost in brackets).** Rows are roll ranges. Effects are condensed; check the book p174–178 for the full wording.

- **Head:**
  - 01–10 Dramatic Injury (1): Bleeding; the scar gives +1 SL socially.
  - 11–20 Minor Cut (1): Bleeding.
  - 21–25 Poked Eye (1): Blinded.
  - 26–30 Ear Bash (1): Deafened.
  - 31–35 Rattling Blow (2): Stunned.
  - 36–40 Black Eye (2): 2 Blinded.
  - 41–45 Sliced Ear (2): 2 Deafened, 1 Bleeding.
  - 46–50 Struck Forehead (2): 2 Bleeding, plus a Blinded that lasts until the bleeding stops.
  - 51–55 Fractured Jaw (3): 2 Stunned, Broken Bone (Minor).
  - 56–60 Major Eye Wound (3): Bleeding, plus Blinded until Medical Attention.
  - 61–65 Major Ear Wound (3): permanent −20 to hearing.
  - 66–70 Broken Nose (3): 2 Bleeding; Endurance test or Stunned.
  - 71–75 Broken Jaw (4): 3 Stunned; Endurance test or Unconscious; Broken Bone (Major).
  - 76–80 Concussive Blow (4): Deafened, 2 Bleeding, 1d10 Stunned, and Fatigued for 1d10 days.
  - 81–85 Smashed Mouth (4): 2 Bleeding; lose 1d10 teeth.
  - 86–90 Mangled Ear (4): 3 Deafened, 2 Bleeding; lose the ear.
  - 91–93 Devastated Eye (5): lose the eye.
  - 94–96 Disfiguring Blow (5): lose eye and nose.
  - 97–99 Mangled Jaw (5): lose tongue and teeth; Broken Bone (Major).
  - 00 Decapitated: dead.
- **Arm:**
  - 01–10 Jarred Arm: drop the held item.
  - 11–20 Minor Cut: Bleeding.
  - 21–25 Sprain: Torn Muscle (Minor).
  - 26–30 Badly Jarred: hand useless for 1d10−TB rounds.
  - 31–35 Torn Muscles: Bleeding and Torn Muscle (Minor).
  - 36–40 Bleeding Hand: Dex test or drop items.
  - 41–45 Wrenched Arm: useless for 1d10 rounds.
  - 46–50 Gaping Wound: 2 Bleeding; reopens until Surgery.
  - 51–55 Clean Break: Broken Bone (Minor); Difficult Endurance test or Stunned.
  - 56–60 Ruptured Ligament: Torn Muscle (Major).
  - 61–65 Deep Cut: 2 Bleeding, Stunned, Torn Muscle (Minor); Hard Endurance test or Unconscious.
  - 66–70 Damaged Artery: 4 Bleeding, plus 2 more per hit there until Surgery.
  - 71–75 Crushed Elbow: Broken Bone (Major).
  - 76–80 Dislocated Shoulder: arm lost until reset (Extended Heal, 6 SL).
  - 81–85 Severed Finger.
  - 86–90 Cleft Hand: lose fingers each round without aid.
  - 91–93 Mauled Bicep: Torn Muscle (Major).
  - 94–96 Mangled Hand: lose the hand.
  - 97–99 Sliced Tendons: arm useless forever.
  - 00 Brutal Dismemberment: dead.
- **Body:**
  - 01–10 'Tis But a Scratch: Bleeding.
  - 11–20 Gut Blow: Easy Endurance test or vomit and fall Prone.
  - 21–25 Low Blow: Hard Endurance test or 3 Stunned.
  - 26–30 Twisted Back: Torn Muscle (Minor).
  - 31–35 Winded: Stunned; Prone chance; half Move for 1d10 rounds.
  - 36–40 Bruised Ribs: −10 Ag tests for 1d10 days.
  - 41–45 Wrenched Collar Bone: arm useless 1d10 rounds.
  - 46–50 Ragged Wound: 2 Bleeding.
  - 51–55 Cracked Ribs: Stunned, Broken Bone (Minor).
  - 56–60 Gaping Wound: 3 Bleeding; reopens until Surgery.
  - 61–65 Painful Cut: 2 Bleeding, Stunned; Hard Endurance test or Unconscious.
  - 66–70 Arterial Damage: 4 Bleeding; reopens until Surgery.
  - 71–75 Pulled Back: Torn Muscle (Major).
  - 76–80 Fractured Hip: Stunned, Broken Bone (Minor).
  - 81–85 Major Chest Wound: 4 Bleeding; reopens until Surgery.
  - 86–90 Gut Wound: Festering Wound and 2 Bleeding.
  - 91–93 Smashed Rib Cage: Stunned until Medical Attention; Broken Bone (Major).
  - 94–96 Broken Collar Bone: Unconscious until Medical Attention; Broken Bone (Major).
  - 97–99 Internal Bleeding: a Bleeding only Surgery removes, plus Blood Rot.
  - 00 Torn Apart: dead.
- **Leg:**
  - 01–10 Stubbed Toe.
  - 11–20 Twisted Ankle: −10 Ag for 1d10 rounds.
  - 21–25 Minor Cut: Bleeding.
  - 26–30 Lost Footing: Prone check.
  - 31–35 Thigh Strike: Bleeding and Prone check.
  - 36–40 Sprained Ankle: Torn Muscle (Minor).
  - 41–45 Twisted Knee: −20 Ag for 1d10 rounds.
  - 46–50 Badly Cut Toe: may lose the toe.
  - 51–55 Bad Cut: 2 Bleeding.
  - 56–60 Badly Twisted Knee: Torn Muscle (Major).
  - 61–65 Hacked Leg: Prone, 2 Bleeding, Broken Bone (Minor).
  - 66–70 Torn Thigh: 3 Bleeding; reopens until Surgery.
  - 71–75 Ruptured Tendon: leg useless; Torn Muscle (Major).
  - 76–80 Carved Shin: Torn Muscle (Major) and Broken Bone (Minor).
  - 81–85 Broken Knee: Broken Bone (Major).
  - 86–90 Dislocated Knee: needs a reset.
  - 91–93 Crushed Foot: lose toes; Surgery within 1d10 days or lose the foot.
  - 94–96 Severed Foot.
  - 97–99 Cut Tendon: leg never works again.
  - 00 Shattered Pelvis: dead.

**Injuries:**
- **Broken Bone (Minor):** the location is unusable. Heals in 30+1d10 days, then an Average Endurance test (fail = permanent −5). A Heal test within a week skips that Endurance test.
- **Broken Bone (Major):** +10 days to heal, the tests are Challenging, and the penalty on failure is −10.
- **Torn Muscle (Minor):** −10 with that location (a leg also halves Move). Heals in 30−TB days.
- **Torn Muscle (Major):** −20, drops to −10 after 30−TB days, fully heals after another 30−TB days.
- **Amputations:** make an Endurance test at the listed difficulty or fall Prone (−2 SL also Stunned, −4 also Unconscious). All need Surgery, and 1 Wound can't heal until then.
  - Fingers: fumble on a units die of 1 (per finger lost) and −5 per finger.
  - Hand: −20 to two-handed tasks.
  - Foot: half Move and −20 mobility.
  - Leg: no Dodge.
  - Eye: −5 Fel per visible socket; −30 to sight if both are lost.
  - Ear: −5 Fel each.
  - Nose: −20 Fel.
  - Teeth: −1 Fel per 2 lost.
  - Toes: −1 Ag and WS each.
  - Tongue: no speech.

**Healing:**
- Once a day after a good sleep: Average Endurance test, heal SL + TB Wounds. A rest day heals another TB.
- More than that needs the Heal skill, bandages, poultices, spells or prayers.
- Medical Attention means a Heal test, a bandage or poultice, or healing magic.

**Other damage:**
- **Drowning and suffocation:** hold your breath for TB×10 seconds. After that lose 1 Wound per round. At 0 Wounds fall Unconscious, then die after TB rounds.
- **Exposure:** an Endurance test every 4 hours (every 2 in extreme conditions). Cold: 1st fail −10 BS/Ag/Dex, 2nd fail −10 to everything else, 3rd+ fail 1d10 damage. Heat: the same, but the first fail hits Int/WP and adds Fatigued.
- **Thirst:** a test every day. **Hunger:** a test every 2 days. Each test is cumulatively −10.

## 7. Corruption and Mutation (p182–185)

**Gaining Corruption:**
- **Dark deal:** voluntarily take 1 Corruption point to reroll any test, even one already rerolled.
- **Exposure:** resist with Challenging Endurance (physical) or Cool (spiritual).
  - *Minor* (seeing a lesser daemon, touching a mutant or Chaos artefact, being near warpstone, giving in to despair or rage, prolonged time around cultists or skaven): fail = 1.
  - *Moderate* (several daemons, touching a daemon or warpstone, brief exposure to Dhar): fail = 2, SL 0–1 = 1, SL 2+ = 0.
  - *Major* (a greater daemon, a daemon pact, eating warpstone): fail = 3, 0–1 = 2, 2–3 = 1, 4+ = 0.

**Mutating:**
- If Corruption > WPB + TB, make a Challenging Endurance test. On a fail, lose WPB Corruption points and mutate.
- Body or mind (d100): Human 01–50 body, Dwarf 01–05 body, Halfling 01–10 body, Elf always mind.
- Physical table p184 (Animalistic Legs … Whiskered Snout) and Mental table p185 (Awful Cravings … Worried Jitters).
- More mutations than TB, or more mental corruptions than WPB, means the character is lost to Chaos and becomes an NPC.

**Losing Corruption:**
- *Dark Whispers*: the GM asks the player to do something treacherous (let a foe escape, "accidentally" shoot an ally, fall asleep on watch) and they lose 1 point if they agree.
- *Absolution*: cleanse a temple, go on a pilgrimage, destroy an artefact, or join a holy order.
- **DM caution:** points pile up fast. Warn new players clearly about warpstone, artefacts and cultists.

## 8. Disease (p186–189)

Each disease lists Contraction, Incubation, Duration and Symptoms.

- **Blood Rot:** from crits; 1d10 days.
- **Bloody Flux:** fail Easy T after an infected source enters the mouth; 2d10 days incubation.
- **Black Plague:** Average Endurance each hour exposed to infected fleas.
- **Festering Wound:** fail Easy Endurance after fighting an *Infected* creature. Greenskins, rats and undead are all Infected.
- **Galloping Trots, Itching Pox, Packer's Pox** and others also appear.

The Wounded symptom stops healing and needs a daily Easy Endurance test.

## 9. Psychology (p190–191)

- Resist with a Cool test at the start of the round, which lasts the encounter. Advantage adds +10 to Psychology tests.
- **Fear (X):** an Extended Cool test until you have X SL. Until then you take −1 SL against the source, need a Challenging Cool test to approach it, and if it approaches you, a Cool test or gain Broken.
- **Terror (X):** a Cool test on first encounter. On a fail, gain X Broken plus 1 per −SL. Afterwards it counts as Fear X.
- **Animosity:** if you pass, you only take −20 Fel toward them. If you fail, you must attack them socially or physically and get +1 SL to do it. Fear and Terror override it.
- **Hatred:** no social contact. You must destroy them, get +1 SL in combat against them, and are immune to their Fear and Intimidate.
- **Prejudice:** if you pass, −10 Fel toward them. If you fail, you must loudly insult them.
- **Frenzy:** WP test to enter. You're immune to other psychology, must charge the nearest foe, get a free extra melee attack each round and +1 SB. It ends when no foes are in sight or you're Stunned or Unconscious, then you gain Fatigued.
- **Custom psychology:** Love, Camaraderie, Phobia (Fear 1), Trauma.

## 10. Magic (p233–257)

- **Casting:** a Language (Magick) test. SL ≥ the spell's CN means it is cast.
  - **Critical cast** (double): Minor Miscast (unless the caster has Instinctive Diction), and choose one: the spell also crits, *Total Power* (cast regardless of SL), or *Unstoppable* (can't be dispelled).
  - **Fumble:** Minor Miscast.
- **Channelling:** an Extended Channelling test until SL ≥ CN, then cast next round treating CN as 0. If that cast fails, you take a Minor Miscast. A critical channel lets you cast next round anyway (plus a Minor Miscast unless the caster has Aethyric Attunement). For Channelling, any double or any roll ending in 0 that fails counts as a fumble, causing a **Major** Miscast. Being distracted means a Hard Cool test or lose it all plus a Minor Miscast.
- **Malignant influences:** near Corruption, a units die of 8 on casting or channelling causes a Minor Miscast, or escalates a Minor to a Major.
- **Ingredients:** cost CN in shillings, one per spell. Using one turns a Major into a Minor and a Minor into nothing, and it is consumed.
- **Armour:** −1 SL per AP on the most armoured location (Metal-lore casters ignore metal, Beasts-lore ignore leather). Wrong colours give −1 SL.
- **Magic missiles:** reverse the casting roll for location. Damage = spell + SL + WPB, reduced by TB and AP. Touch spells in combat need an Opposed Melee (Brawling) test.
- **Grimoire:** casting from the book doubles the CN.
- **Limits:** each spell can only be active once. Bonuses don't stack (use the best). You need line of sight and must be able to speak.
- **Overcasting:** each +2 SL beyond CN adds the base Range, AoE, Duration or Targets again.
- **Dispel:** an Opposed Language (Magick) test (target yourself or a point within WP yards), once per round. A persistent spell needs an Extended test to CN.
- **Warpstone:** doubles SL, but is a corrupting influence.
- **Swirling Winds option (d10):** 1 = −30, 2–3 = −10, 4–7 = 0, 8–9 = +10, 10 = +30.
- **Advantage** applies to casting (not channelling). +1 Advantage if the target already had a spell of the same Lore this round.
- Elves can learn WPB Lores (need 20 Channelling advances and 8 spells first).
- **Miscast tables** are p234–235: Minor includes Witchsign, Soured Milk, Rupture, Fell Whispers, The Horror!, Double Trouble, Cascading Chaos (roll Major). Major includes Ghostly Voices, Aethyric Shock, Soulfire, Swarmed, Ragdoll, Chaotic Foresight, Traitor's Heart, Power Drain, and Aethyric Feedback (00 can make your head explode).
- **Spell lists:** Petty p240, Arcane p242, Beasts p245, Death p246, Fire p247, Heavens p248, Metal p249, Life p251, Light p252, Shadows p253, Hedgecraft p254, Witchcraft p255, Daemonology and Necromancy p256, Chaos p257.
- **Religion:** Blessings p220, Miracles p222–228, Sin and Wrath of the Gods p217–218.

## 11. Bestiary stat lines (p311–337, errata applied)

M WS BS S T I Ag Dex Int WP Fel W.

| Creature | Profile | Key traits |
|---|---|---|
| Human | 4 30 30 30 30 30 30 30 30 30 30 12 | Prejudice, Weapon+7 (opt. Ranged+8 (50), Spellcaster) |
| Dwarf | 3 40 30 30 40 30 20 40 30 50 20 16 | Hatred (Greenskins), Magic Resist 1, Night Vision, Weapon+7 |
| Halfling | 3 20 40 20 30 30 30 40 30 40 40 10 | Night Vision, Size Small, Weapon+5 |
| Elf | 5 40 40 30 30 50 40 40 40 40 30 13 | Night Vision, Weapon+7 (opt. Ranged+9 (150), Spellcaster) |
| Ogre | 6 30 20 45 45 10 25 20 20 30 20 30 | Armour 1, Hungry, Size Large, Weapon+8 |
| **Orc** | 4 35 30 35 45 20 25 20 25 35 20 14 | Animosity (Greenskins), Armour 3, Belligerent, Die Hard, Infected, Night Vision, Weapon+8 (opt. Painless, Ranged+8 (50), Size Large for big 'uns) |
| **Goblin** | 4 25 35 30 30 20 35 30 30 20 20 11 | Animosity (Greenskins), Armour 1, Afraid (Elves), Night Vision, Infected, Weapon+7 (opt. Arboreal, Dark Vision, Hatred (Dwarfs), Ranged+7 (25), Venom) |
| **Snotling** | 4 25 15 25 20 20 30 – 15 30 – 7 | Bestial, Dark Vision, Infected, Size Small, Weapon+4 (opt. Swarm) |
| Cave Squig | 4 45 – 50 30 10 40 – 5 15 – 12 | Bestial, Bounce, Infected, Night Vision, Weapon+9 |
| Troll | 6 30 15 55 45 10 15 15 10 20 5 30 | Armour 2, Bite+8, Die Hard, Infected, Regenerate, Size Large, Stupid, Tough, Vomit, Weapon+9 |
| Giant | 6 30 30 65 55 30 20 15 25 25 20 72 | Armour 1, Size Enormous, Stride, Tough, Weapon+10 |
| Wolf | 4 35 – 35 30 35 30 – 15 15 – 10 | Armour 1, Bestial, Night Vision, Skittish, Stride, Tracker, Weapon+6 |
| Boar | 7 35 – 33 35 33 35 – 10 10 – 10 | Armour 1, Bestial, Horns (Tusks), Stride, Weapon+6 (opt. Size Large, Mount) |
| Bear | 4 35 – 55 45 20 25 15 10 15 – 28 | Armour 1, Bestial, Bite+9, Size Large, Weapon+8 |
| Giant Spider | 5 35 25 15 25 10 35 30 5 25 – 2 | Size Little, Wallcrawler, Web 40, Weapon+3 (size up as needed) |
| Giant Rat | 4 25 – 30 25 25 35 – 15 15 – 5 | Bestial, Infected, Size Small, Weapon+4 |
| Horse | 7 25 – 45 35 15 30 – 10 10 10 22 | Size Large, Skittish, Stride, Weapon+7 |
| Basilisk | 4 45 35 55 55 25 15 – 15 15 – 64 | Armour 2, Bite+9, Petrifying Gaze |
| Griffon | 6 50 – 50 50 45 60 – 20 40 – 76 | Armour 1, Bite+9, Flight 80, Size Enormous |
| Manticore | 6 55 – 55 55 50 65 – 10 35 – 72 | Armour 2, Bite+9, Flight 80, Enormous, Tail+8, Venom |
| Wyvern | 4 55 – 60 55 15 45 – 10 50 – 84 | Armour 2, Flight 90, Enormous, Venom, Weapon+10 |
| Dragon | 6 65 60 65 65 60 25 15 45 85 25 104 | Armour 5, Bite+10, Breath+15, Flight 80, Enormous, Tail+9 |
| Hydra | 6 45 – 50 55 15 35 – 15 25 – 68 | Armour 3, Breath+10 (Fire), Regenerate, Enormous |
| Fimir | 6 35 20 45 40 30 20 20 30 30 15 30 | Armour 2, Size Large, Swamp-strider, Weapon+8 |
| Skeleton | 4 25 25 30 30 20 20 25 – – – 12 | Armour 2, Construct, Fear 2, Painless, Undead, Unstable, Weapon+7 |
| Zombie | 4 15 – 30 30 5 10 15 – – – 12 | Construct, Fear 2, Painless, Undead, Unstable, Weapon+7 |
| Crypt Ghoul | 4 30 – 35 30 30 35 25 20 20 5 11 | Bite+5, Infected, Night Vision, Weapon+6 |
| Cairn Wraith | 6 35 – 35 30 15 30 25 25 50 15 14 | Chill Grasp, Ethereal, Terror 3, Undead |
| Vampire | 6 60 40 50 40 50 70 40 40 60 40 19 | Bite+8, Undead, Vampiric, Weapon+9 |
| Gor | 4 45 30 35 45 30 35 25 25 30 25 14 | Arboreal, Armour 1, Fury, Horns+6, Weapon+7 |
| Ungor | 4 35 30 30 35 30 35 25 25 35 25 12 | Arboreal, Weapon+6 |
| Minotaur | 6 45 25 44 45 20 35 25 20 30 15 30 | Horns+9, Hungry, Size Large, Weapon+9 |
| Mutant / Cultist | 4, 30 across the board, 12 | Corruption (Minor), Mutation / Weapon+6 |
| Chaos Warrior | 4 55 30 45 45 45 55 30 35 55 25 17 | Armour 5, Champion, Corruption, Weapon+8 |
| Bloodletter | 5 55 35 45 35 60 40 30 25 70 15 17 | Armour 5, Daemonic 8+, Fear 3, Frenzy, Weapon+9 |
| Clanrat | 5 30 30 30 30 40 35 30 30 20 20 11 | Armour 2, Infected, Night Vision, Weapon+7 |
| Stormvermin | 5 45 35 35 35 55 50 30 30 25 20 11 | Armour 4, Infected, Weapon+8 |
| Rat Ogre | 5 35 10 55 45 35 45 25 10 25 15 30 | Armour 1, Size Large, Stupid, Weapon+9 |

Named NPCs p313: Black Bella (brigand) and Pol Dankels (witch).

**Creature Traits that matter most (p338–343):**
- **Weapon X / Bite X / Horns X / Tail X:** damage already includes SB. Bite, Tail and Horns-on-charge are Free Attacks costing 1 Advantage.
- **Armour X:** AP on every location.
- **Belligerent:** immune to Psychology while it has more Advantage than its foe.
- **Die Hard:** crits can be "healed" by stapling parts back on.
- **Infected:** anyone it wounds makes an Easy Endurance test or gets a Festering Wound.
- **Animosity (Greenskins):** greenskins squabble with each other.
- **Night Vision:** see in low light. **Dark Vision:** see in total darkness.
- **Bestial:** no reason; flees fire and flees at half Wounds.
- **Stupid:** Easy Int test each round or lose its turn, unless non-stupid allies are near.
- **Regenerate:** 1d10 Wounds per round, but not from fire.
- **Unstable:** loses Wounds equal to the Advantage gap when out-Advantaged.
- **Daemonic X+:** a d10 ward roll; banished at 0 Wounds.
- **Ethereal:** only magic hurts it.
- **Fear and Terror X:** see Psychology.
- **Swarm:** 5× Wounds, +10 WS, everyone engaged loses 1 Wound per round, shots get +40.
- **Size** (p341):
  - A bigger creature causes Fear, or Terror if 2+ steps bigger, rated at the step difference.
  - Its weapons gain Damaging at 1 step bigger and Impact at 2+.
  - Its damage is multiplied by the step difference, and every hit triggers Deathblow.
  - It ignores Disengage and can Stomp (SB, 1 Advantage).
  - Defenders using Melee against it take −2 SL per step.
  - A smaller creature gets +10 to hit a larger one.
  - Opposed Strength (and similar): 2+ steps larger wins automatically; 1 step larger wins unless the smaller rolls a Critical, then SL compare as normal.
  - Shooting at it uses the size to-hit table (p162, above).
  - A Swarm ignores all the Size rules (errata, p342).
  - Size Wounds: Little = TB, Small = 2TB+WPB, Average = SB+2TB+WPB, Large ×2, Enormous ×4, Monstrous ×8.
  - **To resize a creature:** ±10 S/T and ∓5 Ag per step.
- **Simple templates:** Big (+10 S/T, −5 Ag), Brute, Clever, Cunning, Elite (+20 WS/BS/WP), Fast, Hardy, Leader, Tough.

## 12. DM procedures worth remembering

- Narrate every test result. Use Dramatic Tests whenever failure should push the story along, not stop it.
- **Advantage:** encourage players to describe Assess-type actions (Intimidate, Leadership, using the terrain) to build it.
- **Awarding XP:** the published 4e adventures give about 50–75 XP for good roleplaying plus 25–50 per objective, per session or adventure. Resolve comes back when PCs act on their Motivation.
- **Between Adventures** (p192–201): Events and Endeavours such as Banking, Training, Income, Animal Training and Unusual Learning.
- **Travel** (p261–264): the Foundry `/travel` command has the route table.
- **Money:** 1 GC = 20/- = 240d. Status tiers: Brass, Silver, Gold.
- **Optional rule ideas** (the GM Screen booklet repeats many of these): Group Advantage (from Up in Arms), Sudden Death for minions, capping Advantage.
