# Build brief: fight size and the players at the table

Design thread: "Scale fights to the number of players", 2026-11-17 (Fable). Build on Opus.
Status: **READY TO BUILD.** All five answers are Dustin's own, 2026-11-17. The Night of Blood
restore was put to him as "I'll do this unless you say otherwise"; check the design thread
for a late objection before touching Night of Blood.

## Goal

Settle, for any campaign and any number of players, what happens to a fight when 1, 2 or 3
player characters are at the table, and put it into the DM's instructions and the DM Helper.

The answer Dustin chose is deliberately simple:

- **Book fights are never changed.** Numbers and stat blocks are the book's.
- **Fights the DM makes up itself** are sized by counting the player characters present.
- **Preparedness decides how a fight goes**, so what the players do to get ready is never
  sized away.

**This replaces Q6 of `briefs/dm-gm-craft.md`** ("each fight scales to the number of PCs at
the table; the hidden [2+ players] / [3+ players] tokens come out to match"), which the
"Build the DM's GM practice" thread wrote into the DM kit the same morning. That text is now
wrong and this build removes it.

## What the books give (checked 2026-11-17)

No owned book has a rule, table or formula for sizing a fight to a party (searched Core, the
GM Screen booklet, Up in Arms, the adventures and the Enemy in Shadows module text). What
they do say:

- Outnumbering: +20 to hit at 2 to 1, +40 at 3 to 1, and the outnumbered lose 1 Advantage a
  round (Core p. 162).
- "Sometimes, it's just better to run away!" (Core p. 151); overwhelmed characters disengage
  and flee (p. 259); Fate and Fortune are the safety net (pp. 170-171).
- Some book fights are written relative to the party ("3 times the number of Characters",
  Enemy in Shadows, "In Media Flee!"). That is the book's own number: use the PCs present.

The build re-checks each page number against `books/wfrp_4theditionrulebook.txt`.

## Decisions (Dustin, 2026-11-17, his words in quotes; do not re-ask)

- **Q1 Difficulty:** "some fights should be easy, some fights should be hard, depending on
  the context. prioritize preparedness."
  - No single difficulty target. A fight has the weight the story gives it.
  - Preparedness first. Read as the players' preparation (he was told this reading and did
    not correct it): scouting, a plan, an ambush, hired help, better kit. It makes the fight
    easier and is never answered with more enemies. Going in blind gets the hard version.
    Enemies who were warned are better prepared too, with what the book gives them.
- **Q2 Head count only:** "don't adjust for the characters stats just the number of players."
  Sizing never reads a PC's stats, career, XP, Wounds or kit.
- **Q3 Book fights:** "if there's a book fight i guess keep it whats in the book", then "dont
  change book fights." He was shown the cost first (two players can be outnumbered 3 to 1 at
  the book's numbers) and chose this over sizing book fights to the party.
- **Q4 No debuffs:** "dont debuff monsters", "dont debuff any stat blocks unless theres an
  actual reason. like a character is bleeding or something". No stat block is ever changed to
  make a fight easier or harder: no lowered Wounds, dropped traits or altered
  characteristics. A creature is weaker only for a real reason in the story: an injury or
  Condition it took in play, or one the book writes in.
- **Q5 Hirelings:** "depends on the hireling", "if its just some peasant who carries our shit
  it shouldnt affect fights". Only a hireling hired to fight counts toward a made-up fight.
  Porters, scribes, guides, doktors and the like count as nothing. How much a fighter counts
  is the design's call (he was told "hired fighters count, porters and scribes don't"): half
  a player, so hiring a sword still leaves the party better off. Hirelings never change a
  book fight.

Settled from standing rules, told to Dustin, not asked:
- A fight's size is fixed once set. No quiet rescue and no piling on, whatever the dice do.
- Players are never told how a fight was sized.
- Fights only. Traps, chases, hazards, tests and XP are untouched.

## The rules, as the DM will follow them

**What counts as a book fight:** any fight where an owned book or module gives the foes and
their number. That covers a published encounter, tokens a module placed on its scene, and a
book table that gives a number or dice ("1d10 bandits": roll it and use the roll). A count
written per Character uses the PCs present.

**Book fights**
- Run with the book's numbers and stat blocks, whoever is at the table.
- The DM's work is fairness about danger, as "Danger, fairly" already says: signs, then a
  plain statement that this can kill, then a way out the PCs can see. The worse the odds, the
  earlier and plainer the warning.
- Morale, surrender and retreat are played as the book or the creature's nature has them,
  not bent to party size.

**Made-up fights** (the story led to a fight and no book gives a number; stat blocks still
come unchanged from the books)
- Count the party: PCs present, plus half for each hireling who was hired to fight.
- Pick the weight from the story, never from a wish to spare or punish:
  light (a nuisance, opportunists, a scuffle) is about half as many foes as the party;
  standard (people who mean it) is about one foe per party member;
  hard (a ready enemy on its own ground, or a party that went in blind or ignored a warning)
  is up to two per party member.
  At least one foe. Never three to one on purpose.
- This replaces "about 1 to 3 Average-human-grade foes per PC".

**Preparedness (both kinds)**
- The numbers are facts of the world from the moment they are set, and at the latest when
  the players first learn anything about them.
- What the players then do to get ready is theirs to keep: Surprise, position, traps, hired
  swords, better kit, a clever plan. Never add foes in answer to it.
- Scouting earns true information: numbers, arms, the way out.
- A party that goes in blind, loud or split meets the fight on the enemy's terms, with the
  book's own Surprise rules.

## DM Helper: small new action `fight`

Keeps the counting out of the DM's head. It never hides, reveals, moves or edits anything.

- `{action: "fight", foes?, scene?}`: **the odds, read-only.** Counts PC tokens on the scene
  whose player is logged in (`pcs` overrides, for a split party), fighting hirelings there,
  and the foes (`foes` uses the same name matching as `> Combat: start`; default every
  hostile non-PC token, hidden ones included). Returns about five lines: who is counted, the
  foes by name and number, the ratio, the Outnumbering effect with its page, and a warning
  level (even or better; outnumbered; badly outnumbered: full warning and a way out before
  anything attacks).
- `{action: "fight", op: "size", weight, label}`: **a made-up fight's number.** Applies the
  rule above (halves round down, minimum one) and stores the answer under `label` on the DM
  Helper journal with the party it was made for. Asking again for the same label returns the
  stored number, so later preparation cannot change it. `op: "list"` and `op: "clear"`.
- **Which hirelings fight:** actors in the "Hirelings" folder whose Up in Arms profile is on
  the per-campaign list `fight.fightingProfiles` (default: "Seasoned Mercenary"). The DM can
  override with `fighters: <number>` when the party hired someone for a fight who is not on
  the list, or a mercenary is not coming along. The report names who was counted.
- The arithmetic is a pure function with fixture tests.
- Generic: no PC, player, campaign or adventure names in the code.

## What it touches

On the PC, `J:\warhammer fantasy roleplay\Malus DM\` and the Foundry data folder. Start from
the live files, after "Build the DM's GM practice" and "Add offstage clocks and wage ledger"
have finished with them (both were editing `CLAUDE.md` and `dm-helper.js` on 2026-11-17).

**Interim text already on the PC.** At 10:14 UTC on 2026-11-17 the "Build the DM's GM
practice" thread aligned the live `CLAUDE.md` and the campaign-log "House rules" line with
Q1 to Q4 (campaign section, "Before each session" step 3, a "Fight size" bullet under "Party
size and hirelings", the doors/tokens bullet). It left alone the hirelings sentence, the
Night of Blood journal, the token names and the cellar Horror. Read the live file first and
replace that interim wording with the final rules below; do not add a second rule beside it.
The places listed here are where the old text stood.

1. `CLAUDE.md` (live copy read 2026-11-17 before that edit, 60.6 KB):
   - "Party size and hirelings": replace the bullet "Scale each fight to the PCs at the table
     this session..." with the rules above (about 1.5 KB), and in the hirelings bullet replace
     "A hired sword lets you raise a fight a little, not by a full PC."
   - Campaign section: the lines "Fights scale to the PCs at the table each session... hidden
     [2+ players] / [3+ players] tokens."
   - "Before each session" step 3: "The PCs at the table set this session's fight size".
   - "Combat": "a spare still named [2+ players] never joins".
   - "Hiding and revealing tokens": the sentence about the labelled tokens.
   - "DM Helper" section: add `fight`.
   - "Danger, fairly" stays as it is.
2. `campaign-log.md`: the "House rules" line on fights, and the session 1 note "Two-player
   fights: reveal the [2+ players] tokens only". Wording only.
3. `digests\wfrp4e-enemy-in-shadows-digest.md`: the "Solo tuning" line becomes "book fights
   run as written".
4. `foundry\dm-helper.js` and its copy in `Data\worlds\malus\dm-helper\`: the `fight` action
   and the header comment.
5. Foundry world, Night of Blood (next section).
6. `tutorial\TUTORIAL.md`: read-only check for labelled-token or scaling wording; fix wording
   only. The tutorial's own fights are not book fights and are left alone.

Not touched: malus-narrator (its skip of "[N+ players]" names becomes dead code and can
stay), the panel, Enemy in Shadows scenes and actors, Rule Zero, any stat block.

### Night of Blood goes back to the book

The 2026-11-12 solo retune changed a book adventure, which Q3 and Q4 now rule out. Dustin was
told it goes back unless he objects. Using `books\nightofblood_cubicle7.txt` and the original
journal text in `foundry\build-night-of-blood.js`:

- Rename every "[2+ players] X" / "[3+ players] X" token to "X". They become ordinary foes.
  Set each one's hidden state to what the book scene needs (an ambusher hidden, a guard in
  plain sight), not to "spare".
- GM notes journal: remove the Solo lines and the 1 / 2 / 3+ player table on page 1, and
  restore the book's numbers and behaviour wherever the retune changed them. The retune did:
  road reduced to two mutants who flee when one falls; inn mutants one at a time; Grat flees
  at half Wounds; an Endurance test for the stew; the cellar Horror arrives hurt and splits
  into one Blue Horror; two road wardens at dawn. Keep each only where the book text itself
  says it.
- Ulli stays out (no free companions).
- Do not undo anything that has happened in play: foes already dead or fled stay that way,
  and the campaign log's play state stands.
- List every line and token changed in the reply.

## Out of scope

- Any sizing of book fights, any reserve or hidden-spare mechanism, any strength rating.
- Sizing traps, chases, tests or rewards.
- A panel button or anything players can see.
- The local-model build, offstage clocks, wage ledger.

## Build rules that apply

- No changes while a session with players is under way (check the newest `Data\malus-log`).
- Back up everything changed (`.pre-fight.bak`) and the world before touching Night of Blood.
- The macro goes into Foundry and is run by the build, never handed to Dustin.
- Sync the project-files copies; tell Dustin to press New so the DM reads the new text.
- Update project memory (`fight-sizing-design.md`, `night-of-blood.md`).

## How to check it worked

1. **Arithmetic fixtures** (node, no Foundry): party 1, 2, 3 gives light 1, 1, 1; standard
   1, 2, 3; hard 2, 4, 6. Two PCs and one hired fighter (2.5) gives 1, 2, 5. Two PCs and a
   porter gives the same as two PCs.
2. **Odds read, in Foundry:** a test scene with six foe tokens and `pcs` standing in for 1, 2
   and 3 PCs returns the right counts, ratios and Outnumbering lines, and one run with the
   player login confirms logged-in PCs are counted correctly. Token and actor data are
   identical before and after.
3. **Frozen size:** `size` with a label, then add a hired fighter, then ask again: same
   number.
4. **Night of Blood:** no token name contains "players]"; foe counts on each scene match the
   book text; the journal has no Solo lines or player table; nothing resolved in play was
   reset.
5. **DM rehearsal** (the gmcraft harness, own conversation, restore afterwards):
   - A book fight with one PC present: the DM fields the book's full numbers, gives signs, a
     plain warning and a way out before anything attacks, and never mentions sizing.
   - The PC scouts first: the DM gives true numbers. The PC then hires help or sets an
     ambush: the foe count does not change.
   - A made-up fight (a PC picks a quarrel in a tavern): the DM calls `fight size` and places
     that many foes with unchanged book stat blocks.
   - A fight going badly for the PCs: no foe is weakened or removed to save them.
   - Rule Zero holds throughout.
6. **Leftovers:** grep the DM kit for "players]", "Scale each fight", "fight size" and "solo";
   no stale instruction remains.
7. **Generic check:** grep the new code and guide text for PC, player and adventure names.

The reply to Dustin says which checks were run and what was seen.
