# Build brief: the condition of looted gear, a foe's purse and what jobs pay

Status: BUILT in the cloud 2026-12-16 (thread "Build looted gear condition", on Opus 5.5), held on branch
`claude/project-thread-dvyj61` until its PC step; see "As built" at the end. Dustin answered "recc" (2026-12-04, 11:07 PM ET) to the five points on gear
and "recc" (2026-12-06, 1:58 AM ET) to the four on money, so every answer under "Decisions" is his decision: do
not re-ask.
QUEUED (his answer 5): at the END of the build queue, after nemesis traits (#98).
Spec issue: #102.
Design thread "Design loot and monetary rewards" (Fable, 2026-12-04). One build, on Opus in the cloud, then the PC
step (workflow rules 1, 5, 8 and 9). Generic for any campaign.
The money half of that thread (coin on a searched foe, what jobs pay) was folded in on 2026-12-06 by his answer:
it is the same search.

## Where it came from

Dustin, 2026-12-04: "as far as loot goes i imagine code could handle percentage chances. like maybe a weapon is
useless because it broke in the fight or its rusty. etc. i dont know if the book handles that already."

The books handle half of it. They give the states a thing can be in and what causes them in a fight; they give no
roll for the state of a dead foe's gear and no random treasure tables. So the percentage roll is a table rule of
his own, and everything it hands out is the book's.

Money: he asked for a Reddit thread on money rewards in a long 4e campaign to be read. Reddit is blocked from the
cloud (tried 12-04 and 12-06), so only the one comment he showed as a picture was read: be generous or the party
stays too weak and the game stalls; that GM gave 100 gold after one adventure. Set against his books, he chose the
books' range.

## Goal

When the party searches a fallen foe, each weapon and armour piece it carried has a condition, decided once by
code: the damage the fight did to it stays on it, and one percentage roll says how well its owner kept it. A badly
kept piece gets one or two of the book's own Item Flaws, written onto the item, so the system applies them in play
and they halve its price. The DM is told in one hidden line and describes it. No model turn decides anything; no
stat block is changed; nothing is invented.

The same search finds the coin a person carried, where the sheet lists none, by the book's own coin for their
Status. And when the DM has to name a payment or a reward that no adventure gives, it has the amounts his owned
adventures pay in front of it, and stays inside them.

## What the books say

Own words; the page is the source. Read 2026-12-04 from the library text.

| Fact | Where |
| --- | --- |
| Weapon Damage: each point is -1 Damage; at +0 the weapon counts as an Improvised Weapon; a damaged Improvised Weapon is useless | Core p. 296 |
| What damages a weapon: the Oops! table (21-40, 1 Damage), spells | Core p. 160, 296 |
| Armour Damage: each point is -1 AP at that location; at 0 AP it is useless there | Core p. 299 |
| What damages armour: Hack (every hit damages the struck armour or shield by 1), a Critical Wound the wearer chose to deflect, spells, talents | Core p. 297, 299 |
| Trap Blade: an Astounding Success breaks the trapped blade unless it is Unbreakable | Core p. 298 |
| Item Flaws, each halving the price: Shoddy, Unreliable, Bulky, Ugly (effects under "The tables") | Core p. 292 |
| Selling: the base is half the listed price; second-hand makes "a quarter to half" | Core p. 291 |
| Tinker and Trade tests repair broken items | Core, Talents |
| Gear "taken from dead comrades or looted from the enemy" is often poor quality: everyday items likely Shoddy, uniforms Ugly, expensive kit Shoddy, Unreliable or Bulky | Up in Arms, Soldiers of All Stripes, "Uniforms and Equipment" |
| Goblin armour is scavenged scraps and their weapons crude; Orcs cobble mail together and fight with crude "choppas" | Tribes |
| Contact with a "Chaos-tainted artefact" is a Minor Corruption exposure, a "profane artefact" a Moderate one. The book does not say which objects count | Core p. 182-183 |
| The Core bestiary gives a creature a Weapon trait, not a named weapon or a purse | Core ch. 12 |
| Starting Wealth and a week's Earning are one table: Brass 2d10 brass pennies, Silver 1d10 silver shillings, Gold 1 gold crown, each per Status level | Core, character creation; "Earning Money with Status", p. 51-52 |
| Money to Burn: between adventures all coin not banked or stashed is spent | Core p. 195-196 (played already: `dm-kit/procedures/between-adventures.md`) |
| The cost of living: about half your Status a day, or Standing falls | Core p. 289 (in the DM's guide already) |
| What the owned adventures pay and place | "What jobs pay" below |

Not in any owned book: what coin an NPC or a foe carries when its entry lists none; a rule for rust; a rule for cursed weapons of any god; Tomb Kings (stat blocks or gear);
odds for looted gear.

## Decisions

### Dustin's words (2026-12-04, ET). Don't re-ask

1. **Code rolls percentage chances for the condition of looted gear** (4:56 AM, above).
2. **Chaos is one row for quality.** "i'd also say nurgle stuff is more likely to be rusted" (9:18 PM), "khornate
   stuff is probably rusty too considering the blood" (9:20 PM), then "nurgle doesnt need to be its own row" and
   "i mean as far as quality goes" (9:23 PM). So Chaos followers share one row of odds; which god it was only
   changes the DM's words for a flawed piece (Nurgle: rust and rot; Khorne: dried blood and rust).
3. **Skaven:** "skaven stuff is often rusty as well" (9:20 PM).
4. **Greenskins:** "and orcs and goblins dont keep their gear well either" (9:20 PM).
5. **Undead is its own category; vampires keep theirs well.** "undead gear should be its own category as well.
   although a vampire would keep their gear well maintained." (9:21 PM).
6. **No house steps for cursed gear.** "dont do house steps." (9:25 PM, after being told that marking a sound Chaos
   weapon as tainted would be a step the books don't make). Code marks nothing as tainted or cursed by itself.
7. **The DM may say a thing is tainted.** "well also if the dm says it is." (9:26 PM). Tainted is what a book or
   adventure says is tainted, or what the DM names. Then Core p. 182 applies.

### Dustin's answers to the open points (asked 9:30 PM ET; "recc" to all five, 11:07 PM ET; numbered as asked)

1. **The odds and the rows stay as drafted** under "The tables" (shown to him 9:25 PM).
2. **Never rolled:** anything a book adventure places or describes, and a named book NPC's gear.
3. **It rolls once, when the body is searched**, by code; the DM is told and describes it; the Flaw goes on the
   item.
4. **Rust in numbers:** light rust is Unreliable, bad rust is Shoddy (the rusty rows' Flaw table below).
5. **The queue:** at the end.

### Dustin's answers on money (asked 2026-12-06 12:58 AM ET; "recc" to all four, 1:58 AM ET; numbered as asked)

1. **Coin on a searched foe whose sheet lists none.** A person with a Status carries that Status's book roll
   (2d10 pennies, 1d10 shillings or 1 crown, per Status level), rolled by code in the same search. Goblins, beasts
   and undead carry none unless a book or the DM says so. He was told plainly that Core uses that table for
   starting wealth and a week's earnings and never calls it an NPC's purse: the nearest book number, not a book
   rule.
2. **Job pay: no dice.** The DM sets it from a reference table of what his owned adventures pay.
3. **How generous: stay in the books' range.** CORRECTED to him the same night: he was first told 100 gold is
   twice the largest reward in his books, which was wrong. The range is the table under "What jobs pay": paid
   work tops out at 20 GC each, a reward at 60 GC split, and the one great haul is 200 GC in a rich villain's safe
   at the end of Enemy in Shadows. He answered the correction "ok" (12-06, 5:38 AM ET): the corrected range stands.
4. **Where it is built:** folded into this build.

### Readings told to Dustin, not asked again

- **Two sources of condition.** Damage done in the fight stays on the piece, no roll: that is the book, not a
  choice. The percentage roll is the second source (asked in round 1, 12-04 morning; his five answers rest on it).
- **The roll stays although it is a table rule.** He was told plainly (9:26 PM) that the condition roll itself is
  not in his books, and went on to approve its odds. It was his idea.

### Settled from his standing rules (told, not asked)

- Only books he owns: every result is a Core Item Flaw; no new Flaw, no new effect.
- A stat block is never changed while the foe lives. The roll happens after it has fallen.
- Rule Zero: the players take what they want themselves; the DM gives nothing a PC did not take.
- A build never deletes from the world. Generic: the rows are data, not code.
- Tomb Kings get no row: no owned book has them. A later book fills one in.

## The tables (his answer 1)

**1. How well it was kept.** One d100 for each weapon and each armour piece.

| Row | Who | Sound | One Flaw | Two Flaws | Words for a flawed piece |
| --- | --- | --- | --- | --- | --- |
| `kept` | Soldiers, knights, dwarfs, anyone of Silver or Gold Status | 01-90 | 91-00 | none | worn, old-fashioned |
| `vampire` | Vampires | 01-90 | 91-00 | none | antique but cared for |
| `ordinary` | Bandits, thugs, Brass folk; the fallback | 01-70 | 71-95 | 96-00 | nicked, patched |
| `chaos` | Chaos followers | 01-45 | 46-85 | 86-00 | rusted, rotten (Nurgle); blood-crusted, rust-pitted (Khorne); foul, ill-kept (other) |
| `greenskin` | Orcs, goblins, their kin | 01-40 | 41-80 | 81-00 | crude, scavenged, chipped |
| `skaven` | Skaven | 01-40 | 41-80 | 81-00 | rusty, filthy |
| `beast` | Beastmen and mutants | 01-40 | 41-80 | 81-00 | stolen, ill-kept |
| `dead` | The mindless dead: skeletons, zombies and the like | 01-30 | 31-75 | 76-00 | brittle, green with age |

**2. Which Flaw.** One d100; for two Flaws roll twice and roll again on a repeat.

| Flaw | Most rows | Rusty rows (`chaos`, `skaven`, `dead`) |
| --- | --- | --- |
| Unreliable | 01-40 | 01-50 |
| Shoddy | 41-70 | 51-90 |
| Ugly | 71-90 | 91-00 |
| Bulky | 91-00 | never |

A Flaw the piece already has, or one the book says it cannot take (Bulky on a small trinket), is rolled again.

**3. What each Flaw does** (Core p. 292; nothing here is ours; each also halves the price).

| Flaw | Effect |
| --- | --- |
| Unreliable | A failed test using it gets -1 SL. Penalties for wearing Unreliable armour are doubled |
| Shoddy | It breaks when used in a failed test that rolls a double. Shoddy armour breaks if a Critical Hit lands on a location it protects |
| Ugly | Draws negative attention; related Fellowship tests may take -10 |
| Bulky | +1 Encumbrance; Bulky armour is Enc 1 even when worn and its Fatigue penalties are doubled |

## How it works

**A new DM Helper action, `loot`.** Called like the others, answered in the same turn.

    loot {from: "Goblin 2"}
    loot {from: ["Goblin 1", "Goblin 2", "Goblin Boss"]}
    loot {from: "Cultist 3", owner: "chaos", god: "nurgle"}
    loot {from: "Bandit 1", carried: ["Hand Weapon", "Shield"]}
    loot {from: "Mutant 2", damage: {"Hand Weapon": 1}, tainted: ["Amulet"]}
    loot {from: "Goblin 2", check: true}

- **`from`** is a token on the viewed scene that is down (0 Wounds or marked dead). A living one is refused. A
  PC or a hireling is refused: their gear is what their sheet says.
- **What is rolled for condition:** the weapons and armour (shields too) on that actor as items. Not ammunition, not other
  trappings, not coin, not a trait or a natural weapon.
- **A sheet with a Weapon trait and no weapon item** (most bestiary creatures): the answer says so and rolls
  nothing for it. The DM names what it carried with `carried:`; each name is looked up in the owned item
  compendia and added to the body. A name not found is refused. Code never chooses a weapon for a creature.
- **A creature with no gear** (a bear, a wolf; Dustin 9:28 PM: "what about enemies that dont use a weapon ... like
  a bear"): nothing is rolled and the answer is "carried nothing". Claws and teeth are the creature, not gear. No
  owned book has a rule or a price for skinning a kill; meat is food and water's (#80), a pelt is the DM's ruling.
- **The row** comes from, in order: `owner:` on the call; the row the rows file matches on the sheet (species,
  the creature's name, traits such as Undead); for a person, Status (Gold or Silver is `kept`, Brass is
  `ordinary`); else `ordinary`. `god:` picks the Chaos row's words. The answer names the row and why.
  `check: true` says what would happen and rolls nothing, so the DM can set `owner:` first.
- **Fight damage is kept.** Whatever damage is on the item when the foe fell stays. `damage:` adds points the DM
  applied in words (an Oops! result is not written by code today, `fights-by-code.md`). A weapon damaged down to
  +0, or armour at 0 AP somewhere, is named as the book names it: Improvised, useless there.
- **The kept roll.** One d100 a piece on the row, then the Flaw table. Rolled by code, unseen, real dice in the
  table GM's window (the same seam as `quirks` and the unseen roll of `tests-by-code.md`). The Flaws are written
  into the item's own Flaws, where the system reads them.
- **Not rolled, listed as written:** a piece that already has a Quality or a Flaw on the sheet; every piece on an
  actor that came from a book adventure or a book NPC (the builder finds the mark the adventure loader leaves,
  `adventure-loader.md`; an NPC card whose `source:` is a book counts too). `asis: true` on the call skips the
  roll for anyone.
- **Once.** The item carries a flag (`world.malusLoot`: row, rolls, Flaws, when). A second `loot` on the same body
  answers the first result and rolls nothing.
- **Tainted.** `tainted:` is the DM's word (decision 7). The piece is flagged, hidden from players, and the answer
  reminds the DM: "Tainted by your word: touching it is a Minor exposure (Core p. 182)." Code starts no test; when
  Corruption (#92) is live, its `> Do:` line is how the DM starts one.
- **The answer** is one hidden line a body, in the DM's digest:
  "Goblin 2 (greenskins): Spear, Shoddy (crude, chipped). Shield, sound. Leather Jerkin, 1 AP lost at the body in
  the fight. Not rolled: Weapon trait, name what it carried with carried:."
- **The purse** (money answer 1). After the gear, the same call settles the coin:
  - Money already on the sheet stays as written and nothing is rolled. That covers every purse a book gives.
  - An actor from a book adventure or a book NPC with no money on the sheet has none: the book is the answer.
  - Otherwise, an actor with a Status on its sheet gets one roll by tier, times its Status level: Brass 2d10
    brass pennies, Silver 1d10 silver shillings, Gold 1 gold crown. Rolled by code, unseen, real dice, and put on
    the body as the world's own money items so the pile counts it.
  - An actor with no Status (a goblin, a beast, the dead; whatever the probe finds a bestiary creature's sheet
    holds) has no coin.
  - `coin: "8ss 4bp"` is the DM's word for a purse (a book's amount, or its own story): it is put on the body and
    no dice are rolled. `coin: false` rolls none.
  - Once only, flagged with the gear. The answer line ends with it: "Purse: 14 brass pennies (Brass 2)." or
    "No purse: no Status on the sheet."
- **Taking it.** The body's token becomes an Item Piles pile (`turnTokensIntoItemPiles`, already used for the
  sandbox's merchant), so each player opens it and takes what their PC takes. `pile: false` leaves the token
  alone. If Item Piles refuses, the answer says so and `give` is the way, as today.

**Selling it.** A Flaw halves the listed price and second-hand starts at half (Core p. 291-292). Shopping (#95)
works that out with `flaws: N`; when both builds are live, `shop buyer` and `shop sale` read the Flaws off the
item. Whichever of the two builds second adds that line.

**What jobs pay** (money answers 2 and 3). No code and no dice: a new guide part, `dm-kit/guide/records/pay.md`
(first line `When: you name a payment, a fee, a bounty or a reward that no book gives`), listed in `parts.json`
and named in the guide's Records row beside `accounts.md`. It holds this table and three rules.

| Kind of work | What the owned books pay | Source |
| --- | --- | --- |
| An errand, a moment's help | 1 shilling | Enemy in Shadows (catching a thief at the fair) |
| A small job, a day or so | 2 to 5 GC split among the party; or 10 shillings each, up to 1 GC each with haggling | Enemy in Shadows; If Looks Could Kill |
| A risky job with a deadline | 15 GC split | Enemy in Shadows |
| A big, dangerous or dirty job | 15 GC each, 20 GC each with haggling | Enemy in Shadows |
| A grateful person's gift, a guild's reward, a standing bounty | 20 to 60 GC split | Middenheim: City of the White Wolf (20, 50); Enemy in Shadows (25; rubies worth 60) |
| A purse found on the way | 12 shillings; about 10 GC | Night of Blood |
| A hoard at an adventure's end | goods worth 5d10 GC; at the very top, 200 GC in a rich villain's locked safe | One-Shots of the Reikland; Enemy in Shadows |
| A week's honest work | the Earning table by Status | Core p. 51-52 |

  1. A book adventure's own pay and treasure are used as written, never changed to fit this table.
  2. A payment the DM makes up stays inside the table: the kind of work picks the line. Made-up pay for a job does
     not go above 20 GC each, a made-up reward above 60 GC split, and a hoard near the top line belongs only where
     the story has a rich owner and a whole adventure behind it. An employer pays what their own Status could
     plausibly pay.
  3. Promised pay goes in `accounts` when promised, and reaches the sheet when paid (by `> Do: coin` once shopping
     #95 is live, by hand until then). The DM never rolls for a reward.

The builder checks each amount against the book text before writing the part (the library's text files; the
Foundry modules' journals for Enemy in Shadows and Middenheim) and gives the page or journal name.

**The guide.** `dm-kit/CLAUDE.md` is at its cap (148,833 of 149,000 bytes on 12-06; it was 148,615 on 12-04): this build adds no net bytes
to it. One line of rule ("search a fallen foe with `loot`; never describe gear as flawed or sound before it") takes
the place of by-hand words it removes. The how-to is a part, `dm-kit/guide/helper/loot.md` (3 KB at most, first
line `When: ...`), listed in `dm-kit/guide/parts.json`, carried by the `loot` action's first answer of a
conversation (`tool`).

## Out of scope (do not build)

- Random treasure and loot tables. Coin for a creature with no Status. A roll for what a job pays.
- Changing what a book adventure pays or places. The cost of living and Money to Burn (played already).
- Curses and their effects; marking anything tainted without the DM's word.
- Repairs, their cost and removing a Flaw: the DM's ruling with the book's Trade tests.
- The condition of goods in a shop, of things found in rooms and containers, of a PC's or hireling's gear.
- Other trappings than weapons and armour.
- An extra chance that a weapon "broke in the fight" beyond the book's own causes.
- A starting damage point for rust. Tomb Kings. New modules (wfrp4e-looting was vetted: skip).

## What it touches

- `dm-kit/foundry/dm-helper.js`: the `loot` action.
- A new rows file beside the helper's other data (the three tables above as data: rows, matches, odds, words; the
  purse by tier).
- `dm-kit/voice/foundry-module/malus-narrator/`: a small pure `loot-engine.js` (row pick, the two rolls, the skip
  rules, the answer line), and the unseen-roll seam it shares with `quirks`.
- `dm-kit/CLAUDE.md` (no net bytes), `dm-kit/guide/helper/loot.md`, `dm-kit/guide/records/pay.md`,
  `dm-kit/guide/parts.json`,
  `dm-kit/players-guide.md` (a body's pile is yours to open).
- `dm-kit/sandbox/check.json`, `tests.md`; `tools/test/loot-engine.test.mjs`; `dm-kit/build-test/loot/`.
- It shares `dm-helper.js` and the guide with other builds: one at a time.

## How to check it worked

In the cloud, before the push: `node --test tools/test/*.test.mjs` with tests for each row's bands at their edges
(90, 91, 00), the Flaw tables, two Flaws never the same, Bulky never on a rusty row, the row picked from a sheet
and from `owner:`, the skips (a piece with a Quality, a book actor, `asis`), once only, the refusals (living, PC,
hireling, unknown `carried`), the answer line's words; the purse (each tier times the level, money on the sheet
kept, no Status none, a book actor none, `coin:` given and `coin: false`); the panel unit tests; `node --check`; JSON parses.

The PC step, in the sandbox on copies, after a world backup, with forced dice:

1. **Probe**: where 10.1.2 keeps an item's Flaws, a weapon's damage and armour's lost AP; what the system writes
   by itself for Hack and a deflected Critical; what a Core bestiary actor carries as items; the mark on an
   adventure loader actor; `turnTokensIntoItemPiles` on a dead token under the Claude login.
2. `loot` a fallen goblin copy with forced 20, 60 and 95: sound, one Flaw, two Flaws; the Flaws are on the items
   and the sheet shows them; the answer names the row.
3. A second `loot` on it: the same answer, no dice.
4. A body with only a Weapon trait: nothing rolled for it; `carried: ["Spear"]` adds a real Spear and rolls it; a
   made-up name is refused.
5. A weapon given 1 damage before the fall keeps it; `damage:` adds; a weapon at +0 is named Improvised.
6. `owner: "chaos", god: "nurgle"`: the Chaos odds, rust words, no Bulky.
7. A book adventure actor's copy and a piece with a Quality: listed as written, no dice.
8. `tainted:`: the flag, the reminder, nothing a player can see.
9. The pile opens from a player login where there is one (else "try at the table"); taking a Shoddy spear puts a
   Shoddy spear on the copy's sheet.
10. The purse. Probe first: where 10.1.2 keeps Status on an actor, what a Core bestiary creature and a Core
    career NPC hold there, the world's money items. Then: a Brass 2 copy with no money and forced dice gets 2 x
    2d10 pennies as money items; a Silver 3 copy gets 3 x 1d10 shillings; a copy with money on the sheet keeps
    it, no dice; a goblin copy gets none; a book adventure actor's copy gets none; `coin: "8ss 4bp"` puts exactly
    that; `coin: false` none; a second call rolls nothing; the pile shows the coin and a player can take it.
11. `guide/records/pay.md` is in `parts.json`, under 3 KB, its amounts match the books; `test_pages.py` passes.
12. A living token, a PC and a hireling are refused. The "Sandbox check" macro is green. No campaign actor changed.

Watch list (a real table): three players at one pile; a Shoddy weapon breaking on a failed double in a fight.

## As built (2026-12-16, thread "Build looted gear condition", on Opus 5.5, the model the thread started on)

Files: `malus-narrator/loot-engine.js` (pure: rows, rolls, skips, purse, the answer line) and `loot.js` (the Foundry
half, `globalThis.MalusLoot`; `S.forced` sets the next dice for the PC step); `dm-kit/foundry/loot-rows.json`
(deployed beside the helper's other data); `dm-helper.js` `case "loot"`; `guide/helper/loot.md`,
`guide/records/pay.md`; tests `tools/test/loot-engine.test.mjs`, `loot.test.mjs`; PC test
`dm-kit/build-test/loot/test-loot.mjs` (checks 1 to 12; check 12's macro is `../sandbox/test-check.mjs`).

Choices the brief left open, and where it was read one way:
- **The guide** gained one line and two Look-ups row entries (276 bytes): the repo's rule changed after this brief
  (guide room #108: "a build adds at most one line, never trims"), so "no net bytes" no longer applies.
- **`shop buyer {item, seller: "<PC>"}`**, not `from:` (`from` already filters by book in shop.js). It counts the
  piece's Item Qualities too (each doubles the price, Core p. 292). `shop sale` takes the DM's agreed price, so it
  only names a sold piece's Flaws in its answer.
- **"A Quality or Flaw already"** means the Core p. 292 Item Qualities and Flaws only; a weapon's own (Impale,
  Undamaging) are what it is, so a Spear is still rolled.
- **No coin** for the greenskins, beasts and dead rows (`coin: false` in the rows file), Status or not: his money
  answer 1. Money on the sheet and the DM's `coin:` still go on. `asis` is for the gear only; the purse goes as ever.
  The vampire row keeps the Status rule (a vampire is no mindless dead).
- **A beast** (the Bestial trait, a bear, a wolf) "carried nothing: claws and teeth are the creature"; a sheet with a
  Weapon trait and not Bestial gets the "name what it carried with carried:" note. `carried:` is still allowed on
  any body (the DM's word).
- **Match words** kept to the brief's rows: the dead row matches skeleton, zombie and the Undead trait; the vampire
  row also the Vampiric trait (Core), so a vampire with Undead is not the mindless dead.
- **`damage:`** may name a piece `carried:` adds in the same call.
- **The answer** keeps the dice ("rolled 60, 55") beside each rolled piece, for the DM's eyes only.
- **Item Piles** piles are made with `deleteWhenEmpty: false`, so an emptied body stays on the map.
- **A linked token's sheet** is that person's own: loot changes it (its Flaws, coin, pile) as it would a token's.
- **Hirelings** are known by the sheet (an id in the ledger or a place record, or the Hirelings folder), never by a
  name alone.
- `adventures.py` serves an adventure pack's `module`, so a module adventure's own sheets are found by their
  compendium source.
- **Status** is read from the sheet's `system.details.status`: its tier letter or the word in `value`, and its
  `standing` when that is above 0, else the number in `value` (10.1.2 keeps a hand-set "Brass 2" with standing "").
- **A second search** names the row the first one rolled on (kept on the body as `row` and `why`), unless the call
  names `owner:`.
- PC step findings (2026-12-16): run 2 found the helper's hireling check calling `flatMap` on the journal's pages (a
  Foundry Collection, not an Array; now spread first, with `tools/test/dm-helper-loot.test.mjs` on a Collection-shaped
  mock); run 3 found the Status read above, Core Human sheets carrying 1 GC 1/1 of their own (the test's bodies now
  start with none), and Item Piles' `renderItemPileInterface` promise ending only when its window closes (the test
  opens it without waiting).
- Not proved in the cloud, for the PC step's probe: the 10.1.2 paths `system.damageToItem.value`,
  `system.AP` / `system.APdamage`, a Core bestiary creature's items and Status, `turnTokensIntoItemPiles` on the
  Claude login, and a player's take from the pile.
