# Brief: Psychology (Fear and Terror started by code)

Status: READY TO BUILD. Not built. Dustin answered "recc" to all eight round 1 questions
(2026-12-03, 11:57 PM ET) and "recc" to all three round 2 questions (11:58 PM ET), so every answer
under "Decisions" is his decision: do not re-ask. Spec issue: #91. Decides ticket #69 (the automation map
#60: ranks 6, 7, 13 and 19 in `research/foundry-automation/takeover-list.md`).
QUEUED (his round 2 answer 3): at the end of the build queue, after routine blows (#88): the second of the
eight automation builds, after tests by code Build 1.
Thread: "Design the open Foundry automation items" (design, Fable, 2026-12-03).
ROUND 3 (2026-12-04, 4:47 AM ET): Dustin sent five answers on Fear and Terror by the book ("Send it", from
another chat; thread "Add Fear and Terror answers to Psychology plan"). They are folded in below and are his
decisions. Three questions on where they differ from round 1 were asked the same morning and are NOT answered
yet: the brief is written on their recommended answers, each marked "(asked)". The builder checks the "Asked,
not answered" part first; a question still open then goes back to Dustin (workflow rule 2). Queue place unchanged.
Build: one build, an Opus cloud thread, then the PC step (workflow rules 1, 5, 8 and 9).
**Needs `tests-by-code.md` Build 1** (the test engine and owed tests). The round-end pass (#75,
live) already carries a Fear on from round to round; this brief is how a Fear or Terror *starts*.

## Goal

When a creature that causes Fear or Terror faces the party, the rule runs without the DM doing
anything by hand and without anyone forgetting it: the players are told what it causes before they
roll, the right characters test Cool at once, a failed Terror gives the right number of Broken, the Fear that follows is the system's own (so the round end
carries it on), the feared creature's name is kept, and Fear's side rules are applied when a token
moves. A Terror shows on the creature and sounds a sting. The DM starts one outside a fight with one line. Generic: nothing in the code knows a
campaign, a creature or a PC.

## What the books say

Core Rulebook. Own words; the page is the source. Read again from the book's text on 2026-12-04 (his round 3
answer 1: the book's wording, not memory); the rows marked * were corrected or added then.

| Fact | Where |
| --- | --- |
| * Psychology Test: a Cool Test at the beginning of the Round, the difficulty set by the GM; a pass lasts to the end of the encounter, and more tests may be asked if things change | p. 190 |
| Fear (Rating): to overcome it, an Extended Cool Test to the rating, tested again at the end of each round. Until then: -1 SL on every test to affect the source; no moving closer to it without a Challenging (+0) Cool Test; if it comes closer, a Challenging (+0) Cool Test or gain a Broken | p. 190 |
| Terror (Rating): on first meeting it, a Cool Test; a fail gives Broken equal to the rating plus the SL below 0. After the test, pass or fail, the creature causes Fear at the same rating | p. 191 |
| Size: a creature seen to be aggressive causes Fear in any creature smaller than it, and Terror in one two or more steps smaller; the rating is the number of steps | p. 341 |
| Fear and Terror as Creature Traits, Immunity to Psychology | pp. 338-342 |
| Animosity, Hatred, Prejudice (a Psychology Test or be subject to it), Frenzy (a Willpower Test the character chooses to make) | pp. 190-191 |
| * Broken: on their turn the character's Move and Action must go to running away as fast as they can, until they are in a good hiding place out of every enemy's sight; then the Action may go to a Skill that hides them better. -10 to every test that is not running or hiding | p. 168 |
| * Getting rid of Broken: no test while Engaged. Not Engaged, at the end of each round, a Cool Test takes one off and one more for each SL, its difficulty set by where they are (Average +20 behind a barrel far from danger, Very Hard -30 three steps from a Daemon). A full round hidden out of every enemy's line of sight takes one off with no test | p. 168 |
| * Fleeing while Engaged: the foe gains 1 Advantage and one free attack at +20; if it hits, 1 more Advantage and a Challenging (+0) Cool Test or 1 Broken, plus 1 for each SL below 0; then the one fleeing moves up to their Run away from the foe | p. 165 |
| * Resolve: one point makes a character immune to Psychology until the end of the next round, or takes one Condition off (Broken is one) | p. 171 |
| * Mounts: a mount is as open to Fear and Terror as anyone; a Broken mount flees; its rider may make a Challenging (+0) Ride Test on their own turn to take one Broken off it, one more for each SL | Up in Arms, mounted combat, "Fear and Terror" |

## What is already there (so nothing is built twice)

- **The system starts nothing by itself.** At a fight's start the first GM gets a whisper, speaker
  "Fear & Terror" (`system/combat.js`, `checkFearTerror`): every combatant with the Fear or Terror
  trait, and every pair of unlike-sided combatants where one is larger. Each is a link the GM must
  click, then choose targets, then press Apply. Nobody at our table clicks it: the active GM is the
  hidden Claude login.
- **`actor.applyFear(rating, name)`** puts the system's Fear on a character (an Extended Test item
  with the rating as its target and the source's name kept) and rolls the first Cool Test in that
  window. **`actor.applyTerror(rating, name)`** runs the Terror effect's script and drops the name
  (bug 5); if its test window is closed unrolled it throws and nothing is applied (bug 6).
- **The round-end pass (#75, live)**: a real Fear is retested each round, a PC's in their own
  window, an NPC's by code in the open; the system's own Fear reminder is dropped. Broken's
  shake-off is the DM's to call, named in the facts line as "may test" (round-end answer 10).
- **The guide** today: "Psychology limits what a PC may do. State the effect in `> ` lines; the
  player says what their PC does within it", never set a bare "fear" status, and after a failed
  Fear or Terror test ask "What do we see of <PC>?" (Rule Zero).
- **Token moves by line**: NPC state and movement (#24) `> Move:` and the fight engine's charge.
- **The "Combat started" message** (`malus-narrator/combat.js`, where the initiative order is
  told) is where the fight-start list goes.

## Decisions

### Dustin's answers, round 1 (asked 2026-12-03 11:27 PM ET; "recc" to all eight, 11:57 PM ET; numbered as asked)

1. **At a fight's start code starts Fear and Terror by itself**, from the creatures' own traits and
   from Size. Outside a fight the DM starts one with a line.
2. **A Fear or Terror test left unrolled stays owed** (see `tests-by-code.md`). Code never rolls or
   fails a player's.

### Dustin's answers, round 2 (2026-12-03, "recc" to all three, 11:58 PM ET)

1. **A frightened character's token moves closer to what it fears:** code opens the Cool Test for the
   player at once and tells the DM the result. Code never blocks the token or puts it back. On a fail the DM
   says the character cannot close this turn and the player picks another move.
3. **The queue.** The eight automation builds go at the end of the build queue, after routine blows (#88), in
   this order: tests by code Build 1, Psychology, magic and prayers Build 1, Corruption, disease and healing
   Build 1, disease and healing Build 2, tests by code Build 2, shopping. This brief is second.

### Dustin's answers, round 3 (2026-12-04, 4:47 AM ET; "Send it" to a five-line plan; his words win where they differ from the rounds above)

1. **Rules: Fear and Terror tests are called by the book, from the rulebook's wording.** The book was read
   again for this (the table above). It MATCHES the flows below, and it corrected three rows. Who starts a test at a
   fight's start, code or the DM, is question 1 below.
2. **Who tests: the party, plus hirelings and friendly NPCs.** MATCHES the party's part of the line (PCs and the
   hirelings with them) and ADDS friendly NPCs to it. Whether foes still test is question 3 below.
3. **Warning: players are told a creature causes Fear or Terror before they meet it.** NEW. See "The warning".
   A creature the party cannot see yet is question 2 below.
4. **Broken: the DM says what Broken stops them doing, and the player chooses how they flee or cower.** MATCHES
   the guide and Rule Zero as they stand; ADDS the limit told the same way every time, from the book's Broken (p. 168).
   See "What Broken stops".
5. **Drama: a visual effect on the creature and a music sting when Terror hits.** NEW. See "Terror's drama". The
   effect is a ready-made JB2A animation played by our own code (effects, #50). The sting is the one sound tied to
   an effect: his effects answer 6 ("no sounds", 2026-11-23) still stands for blows, spells and prayers.

### Asked 2026-12-04, not answered yet (the brief is written on the recommended answers)

1. **At a fight's start, does code still start Fear and Terror by itself (round 1 answer 1), or does the DM call
   each one?** Recommended: code still starts them, by the book's rules, and the DM is told; the DM calls them
   outside a fight. Why: nothing is forgotten, and it costs no DM turn. If he says the DM calls them: the fight-start
   list becomes a prompt to the DM ("Troll: Fear 2 on Miri, Gundrik, Lambert. Start it with `> Do: fear 2, Troll`"),
   and everything after the line is unchanged.
2. **A creature the party cannot see yet (hidden, in ambush, or in disguise): when is the warning?** Recommended:
   no warning and no test while it is hidden; both come the moment it shows itself, the warning first. A creature
   whose nature is hidden behind a disguise is held back by the DM (`hold`, below). Why: a warning would give the
   ambush away, and by the book the test is on meeting it.
3. **Do foes still test when something on the party's side causes Fear or Terror (a Large hireling, a spell)?**
   Recommended: yes, by the book and as settled in #68; his answer 2 is read as naming who tests on the party's
   side. If he says no: only the party's side is ever tested, and the Size list keeps hostile sources only.

### Settled by earlier answers (told, not asked)

- NPCs are tested too, by code, in the open (#68).
- Broken's shake-off stays the DM's to call (round-end answer 10).
- The system's Fear is used as it is; only Terror is our own flow, because the system's loses the
  name and breaks on a closed window (#60 answer 3: our code where the system gets it wrong).
- What a frightened PC does is the player's (Rule Zero). Code applies numbers; the DM states the
  limit; the player plays it.

## How it works

**The line** (new `> Do:` forms in `do.js`):

    > Do: fear 2, Troll
    > Do: terror 3, the thing in the well, on Miri and Lambert
    > Do: fear 1, Ogre Bodyguard, on Goblin 1, Goblin 2, -10 it is chained

- The source is a token on the scene where there is one (then the side rules and the -1 SL work),
  else free words.
- No `on`: the party's side (his round 3 answer 2), meaning each PC in the game on the players' scene, the
  hirelings with them, and the friendly NPCs with them: every token on that scene whose disposition is
  friendly (`npc.js` already reads sides this way). `on <names>` is exactly those tokens, NPCs allowed.
- `> Do: fear hold, <token>` holds a creature back: code starts nothing from it, at a fight's start or after,
  until the DM starts it by a line (which lifts the hold) or `> Do: fear free, <token>`. For a creature in
  disguise (asked, question 2).
- A difficulty word or `+/-N reason` sets the Cool Test (default Challenging).

**At a fight's start, and when a creature joins one.** Code makes the system's own list (the Fear
and Terror traits with their ratings; Size between tokens of unlike disposition where the larger
one is hostile to the smaller), drops the system's "Fear & Terror" whisper before it is made, and
starts each one. The "Combat started" message gains a part: "Fear 2, Troll: Miri, Gundrik, Lambert
test Cool. Terror 2, Giant (Size): Goblin 1 broke (Broken 3), Goblin 2 held."

- The ones tested by a hostile source are the whole of the party's side on the scene, in the tracker or not.
  A source on the party's side is tested by the hostile tokens in the tracker (asked, question 3).
- A neutral token's Size starts nothing (the book says aggressive). The DM starts it by a line if
  it turns on someone.
- A hidden token starts nothing and is named in nothing the players see. Its Fear or Terror starts when it
  is shown (its token unhidden), in a fight or under the round counter, the warning first (asked, question 2).
  A held token starts nothing.
- A trait wins over Size where both apply and the trait's rating is not lower; else the higher
  rating wins. Terror wins over Fear from the same creature.

**The warning** (his round 3 answer 3: players are told before they meet it). Three parts, so that no player
ever rolls a Fear or Terror test without having been told what the creature causes.

- *The DM knows first.* The helper answers that put a creature on a map (`cast`, `open`'s `bring`) and
  `status`, for each creature on the scene, gain one fact: "Causes Terror 3 (trait)", or "Causes Fear 1 in Miri and Lambert if it turns
  on them (Size)". Code works it out the same way the start does, so the two never disagree.
- *The DM tells the players ahead.* A guide rule: when the party has any way to know such a creature is ahead
  (its tracks, its sound, a tale, the sight of it across a field), say so plainly in a `> ` line before they
  face it: its name or what they can tell of it, Fear or Terror, the rating, and what the test will be. It is a
  rule told to the players, never a feeling put in a PC.
- *Code tells them at the meeting, always.* Every start opens with one line to the table before any test
  window opens: "The Troll causes Fear 2: an Extended Cool Test to 2 SL. Until then, -1 SL against it and a
  Cool Test to go closer." For a Terror: "The thing in the well causes Terror 3: one Cool Test. A fail is
  Broken 3, more for each SL below 0. Then Fear 3." At a fight's start it is part of the "Combat started"
  message. This is the floor: where the DM could not warn ahead (a creature that was hidden), it is the warning.

**What Broken stops** (his round 3 answer 4: the DM says what it stops, the player chooses how).

- When code adds Broken from a Terror or from Fear's side rule, the result line states the limit in the
  book's terms, the same every time: "Miri: Broken 5. Her Move and Action go to getting away from the enemy
  and into hiding; -10 to any test that is not running or hiding. How she runs or hides is Sable's to say."
  The player's name is the PC's player, read from the game.
- The DM then asks that player, as the guide says now. The player chooses the way out, where to hide, or
  cowering where there is nowhere to run. If the PC is Engaged, the DM names the book's ways out (Core p. 165)
  with their costs and the player picks. Code never moves, blocks or turns a PC's token.
- A Broken hireling, friendly NPC or foe is the DM's own to move (`> Move:`), by the same rule.
- Getting rid of it stays as decided: the round end names "may test", and the DM calls the Cool Test and sets
  its difficulty by where the character is (p. 168). A full round hidden takes one off with no test: the DM's.

**Terror's drama** (his round 3 answer 5). When a Terror starts, once for a source in an encounter, with the
warning line and before the test windows open:

- *On the creature:* one ready-made JB2A animation on its token, played by `effects.js` through Sequencer, sized
  to the token so a larger creature's is larger. A new `TERROR` entry in `effects-data.js` holds the names. The
  free pack has `jb2a.icon.horror`, `jb2a.icon.fear` and `jb2a.icon.skull` (over the token) and the
  `jb2a.extras.tmfx.outpulse.circle` rings (under it); the build draws them and picks. Every effects rule
  carries over: database names, never paths; the token's drawn height (the Build 1 fix); nothing at a hidden
  token, and none when the source is free words with no token; a player sees it only where their PC could;
  each player's all-effects switch turns it off; no screen shake (shake stays a Critical Wound's and a
  gunshot's); nothing waits for it.
- *The sting:* one short sound, once, to the table, on top of whatever is playing. It changes no playlist, no
  layer and nothing in the score, so the music carries on under it. It plays through Foundry's own sound, so
  each player's volume applies, and a player's all-effects switch silences it. The file is one already on the
  PC (Foundry's own sounds, an installed sound pack): the probe lists what is there and the build picks. Only
  if nothing there fits is one made (Suno), and Dustin is told.
- Two Terrors starting together (a fight's start) sound one sting. A Terror that starts from free words sounds
  the sting and shows no effect.
- A Fear alone has neither (read from his words: "when Terror hits").
- The DM never announces the sting and never describes the animation, as the guide says of all sound and effects.

**Starting a Fear.**

- A PC: the engine gives the system's own Fear (`applyFear` with the source's name) in the window
  that plays them. Its first Cool Test is an owed test; while it is unrolled the Fear already
  stands, as the system has it.
- An NPC: `applyFear` from the table GM's window, the test rolled in the open.
- The result line to the DM: who is afraid of what, and who overcame it at once.

**Starting a Terror** (our flow, around bugs 5 and 6).

1. The engine gives a Cool Test, "Terror 3: the thing in the well". A PC's is owed; an NPC's is
   rolled in the open.
2. A fail: code adds Broken equal to the rating plus the SL below 0.
3. Pass or fail: the Fear starts at the same rating, with the source's name, as above. The Cool
   Test just rolled is not counted toward that Fear; the Fear's own first test follows.
4. One line to the DM with all of it. After a PC's failed test the DM asks that player what we see
   of their character, as the guide says now.

**Who is skipped.**

- A character with Immunity to Psychology, or with a system effect that makes them immune to this
  source (read from the sheet by the probe).
- A character who spent Resolve to be immune to Psychology (Core p. 171: until the end of the next round):
  skipped for a start, for the side rules and for the -1 SL while it lasts, and named to the DM ("Gundrik is
  immune until the end of round 3 (Resolve)"). When it ends, a creature still facing them is the DM's to
  start by a line. The mark that says "immune by Resolve" is the Fortune and Resolve reminders build's (its
  thread: "Remind players to spend Fortune and Resolve"; no brief on main at this writing). Whichever builds
  second reads the other's; if this one is first, the DM drops the owed test with `> Do: owed drop` after a
  Resolve spend. That build's notes on a failed Fear or Terror test and on Broken ride on this build's result line.
- A victim who already overcame this kind of creature in this encounter, or is afraid of it now.
  "Kind" is the source's actor, so six goblins of one actor are one Fear at the highest rating, not
  six. An encounter is the fight, or outside one the round counter's run or the scene.
- A PC whose player is away: not tested, named to the DM.
- Fearless and its like, where the talent's words name what it covers: code cannot read free text,
  so the test is given and the DM's line adds "Gundrik has Fearless (Greenskins)". The DM drops the
  owed test with `> Do: owed drop Gundrik` if it applies.

**The -1 SL.** The probe finds whether the system's Fear already takes 1 SL off when our code rolls
with no dialog against the feared creature (a gold button, the fight engine's attack). Where it
does not, the fight engine and the test button take it off for an attacker afraid of their
target's kind and say so in the line. Never twice.

**Fear's side rules, when a token moves** (in a fight or under the round counter).

- *The source comes closer.* When the source's `> Move:` or charge ends nearer to an afraid
  character than it began, the engine gives that character a Challenging (+0) Cool Test (a PC's is
  owed, an NPC's rolled); a fail adds one Broken by code. Once for each of the source's moves.
- *The afraid character goes closer.* When an afraid PC's token ends a move nearer to the source,
  the engine gives the Challenging (+0) Cool Test at once and tells the DM the result. Code does
  not block the token or put it back: on a fail the DM says the character cannot close this turn
  and the player chooses again (his round 2 answer 1). An afraid NPC moved closer by the DM's
  own `> Move:` is tested by code first, and the move is refused on a fail.

**Psychology the DM still calls.** Animosity, Hatred and Prejudice compel a character, and Frenzy
is a choice: both are the DM's to call with a `> Test for <PC>:` line and the limit stated, as
today. Code helps in two small ways: the DM Helper's `status` names each PC's Psychology traits in
one line, and an NPC's own Psychology Test (an orc with Animosity meeting the elf) is the `roll`
action. The probe reads what the system's scripts on those traits add to a roll, so the guide can
say what is already counted.

**The guide.** "Psychology" stays a few lines of rule in the guide: Fear and Terror start by themselves in
a fight; the two lines outside one; what code applies is never applied again; what stays the DM's (warning the
players ahead, stating the limit, Broken's shake-off, the other four); the Rule Zero question after a failed test.
The part carries Broken's limit and the ways out of a fight in the book's terms (pp. 165, 168), and the mount rule. The how-to is a
part (`guide/rules/fear.md`), carried once a conversation by the prompt that tells the DM a Fear or Terror
has started. The guide (`dm-kit/CLAUDE.md`) is at its cap (`test_pages.py`: 149,000 bytes since guide look-ups #89 Build 2). This build adds
no net bytes to it: the by-hand steps it takes out pay for the few rule lines it adds, and the how-to goes in
a part, `dm-kit/guide/<subject>/<part>.md` (3 KB at most, first line `When: ...`), listed in
`dm-kit/guide/parts.json`. Where code raises the moment the part rides on that prompt (an `event`); where a
helper's answer starts it, on the answer (`tool`, live since #89 Build 2).

## Out of scope (do not build)

- A marker or status for "subject to Hatred" and the like, or any enforcement of them.
- Blocking or moving a player's token, for Fear or for Broken.
- An effect or a sting for a Fear alone. Any sound on a blow, a spell or a prayer (effects answer 6 stands).
- A music change for a Terror (the score and the fight music are left alone; the sting sits on top).
- Fortune's and Resolve's own reminders and the Resolve button (their own build).
- Broken's shake-off by code (decided: the DM's).
- Intimidate, and Fear from spells and prayers beyond what their own scripts do (`magic-and-prayers.md`).
- Mounts and riders as one Size.
- New modules.

## What it touches

- `dm-kit/voice/foundry-module/malus-narrator/`: new `psych-engine.js` (pure: the list, who is
  skipped, the highest rating, nearer or not) and `psych.js`; `combat.js` (the fight-start part,
  a joiner); `do.js` (`fear`, `terror`); `fight.js` and `panel.js` (the -1 SL where the system
  does not); `npc.js` (a source's or an afraid NPC's `> Move:`; a token shown); `tests.js` (called);
  `effects.js` and `effects-data.js` (the Terror piece and the sting).
- `dm-kit/foundry/dm-helper.js`: `status` (the Psychology traits line; the "causes" fact for each creature);
  `dm-kit/foundry/scene-maker.js` (`cast` and `open`'s answers: the same fact).
- `dm-kit/panel/do_lines.py`, `do-config.json` and their tests (the new forms).
- `dm-kit/CLAUDE.md` (the Psychology lines; the Combat section's start; no net bytes), a new guide part and
  `dm-kit/guide/parts.json`, `dm-kit/panel/pages.py` (its event), `dm-kit/table-rules.md`.
- `dm-kit/sandbox/check.json`, `tests.md`; `tools/test/` (new `psych-engine.test.mjs`);
  `dm-kit/build-test/psychology/`.
- It shares `combat.js`, `fight.js`, `do.js` and the guide with other builds: one at a time.

## How to check it worked

In the cloud, before the push: `node --test tools/test/*.test.mjs` with tests for the list (traits,
Size by disposition, a neutral token, trait against Size, Terror over Fear), who is skipped, one
Fear for a kind at the highest rating, Broken from a failed Terror (rating plus SL below 0), the
nearer-or-not test, the line grammar (`hold` and `free` too); the party's side (PCs, hirelings, friendly
tokens; a neutral one left out); a hidden and a held token start nothing; the warning's words for a Fear and for
a Terror; the Broken limit line; one sting for two Terrors; no effect and no sting for a Fear; the panel unit tests; `node --check`; JSON parses.

The PC step, in the sandbox on the PCs' copies and sandbox tokens, after a world backup, with
forced dice:

1. **Probe** (read, then one run on a sandbox NPC): `applyFear` from code with a name; what the
   Fear's scripts add to a roll with no dialog; how Immunity to Psychology and Fearless show on a
   sheet; the trait names and where the rating is.
2. `> Do: fear 2, <sandbox troll>`: each copy has the system's Fear with the troll's name, an owed
   Cool Test and a gold button; the DM's line names them.
3. A forced pass at +2 SL overcomes it at once; a forced fail leaves it, and the round end retests.
4. `> Do: terror 3, ...` with a forced fail at -2 SL: Broken 5 on that copy, then a Fear 3 with the
   name. With a forced pass: no Broken, the Fear 3 still starts.
5. The Terror test's window closed unrolled: no error, still owed, nothing applied yet.
6. An NPC victim: rolled in the open, Broken and Fear applied, no window left.
7. A fight started with a Fear-trait creature and a larger hostile creature: no "Fear & Terror"
   whisper; the "Combat started" message has the part; each victim is started once.
8. A second creature of the same actor joins: no second Fear. A neutral large token: nothing.
9. A copy with Immunity to Psychology is skipped. A copy whose player is away is named, not tested.
10. An afraid copy attacks the feared token: -1 SL once (by the system or by us, never both).
11. The source's `> Move:` nearer: an owed Challenging Cool Test; a forced fail adds one Broken.
12. An afraid copy's token dragged nearer: the Cool Test opens, the DM gets the result, the token
    stays where the player put it.
13. `status` names the copies' Psychology traits.
14. The warning: at each start in 2, 4 and 7 the table line stands in chat before the first test window
    opens, with the creature's name, Fear or Terror, the rating and what a fail costs.
15. `cast` of a sandbox creature with a Terror trait: its answer carries "Causes Terror N (trait)"; a Large one
    carries the Size fact naming the smaller copies.
16. A friendly sandbox NPC beside the copies is tested with them, in the open; a neutral one is not.
17. A hidden Terror token in a fight: no warning, no test, no effect, no sting, not named in "Combat started".
    Shown: the warning, then the effect, the sting and the tests. A held token: nothing until the DM's line.
18. Broken from 4 and 11: the result line states the limit and names the copy's player; the copy's token has
    not moved.
19. The Terror effect: drawn on the creature's token (counted by its own pixels with `build-test/effects/fx-lib.mjs`),
    above the token's art, not drawn in a window whose all-effects switch is off, not drawn at a hidden token.
20. The sting: heard once in the Gamemaster window at a Terror's start (checked the way the music builds check
    sound: the Claude login's own sound is locked); the music under it is the same track before and after; a
    Fear's start is silent.
21. A sandbox foe facing a Large friendly token is tested (question 3 as recommended).
22. The "Sandbox check" macro is green. Nothing reached the campaign.

Watch list (a real table): a player on their own PC gets the Fear window and the button; the
fight-start part reads well aloud; the sting's loudness against the music, and whether it is the right
sound (Dustin's ear).

## Readings told to Dustin, not asked

- A passed Terror test still leaves the Fear to overcome (Core p. 191).
- The Terror test does not count toward the Fear's Extended Test.
- Several creatures of one kind are one Fear at the highest rating; different kinds are separate.
- Having overcome a creature's Fear lasts the encounter (Core p. 190, the Psychology Test).
- Size causes Fear only from a hostile token.
- Fearless is named to the DM, not applied by code.

Round 3 (2026-12-04), told with the three questions:

- The book puts a Psychology Test "at the beginning of the Round" (p. 190). A fight's start is that moment. For
  a creature that joins or is shown mid-round, and outside a fight, the first test is given at once, as the
  system does it, not held to the next round's start: the Fear stands either way, and the round end retests.
- The book has no "cower": Broken is run, then hide (p. 168). "Cower" is read as how a player may play the
  hiding, or having nowhere to run. The -10 holds either way.
- The effect and the sting are a Terror's only; a Fear alone has neither.
- The sting plays when the Terror starts (the creature is met), once, not once for each failed test.
- The warning names the rating and what a fail costs, not only that the creature is frightening.
- The party's side is tested whether or not a token is in the tracker.
- A mount's Fear and Broken (Up in Arms) stay the DM's to call; the guide part carries the rule.
