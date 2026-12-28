# Sandbox tests

One entry per line of the "Sandbox test card" (ids from `sandbox/test-card.json`). Never load this file
whole: Grep it for `## <id>` and read that entry only. Each entry: what to set up, the calls, and what to
check. Every DM Helper (DH), Scene Maker (SM) and DM Tools (DT) call takes `space: "sandbox"`; Sandbox
setup is SS. Say in one `> ` line what to do and what should happen, then play it by `CLAUDE.md`.
Afterwards: SS `{action: "mark", test: "<id>", as: "tried"}` (`as: "bug"` and a `note` when a report was
filed), and a dated line under "Tests tried" in `sandbox/sandbox-log.md`. Anything that did not happen
as written here: say so in a `> ` line.

# Places

## ready-map
Set up: SM `find {want: "<what they asked for>"}`, then `open {place: "<an invented name>", map: "<id>"}`.
Check: the copies arrive at the way in, a title card shows, the panel header still says Sandbox, the
scene is in "Sandbox places".

## made-dungeon
Set up: SM `open {place: "The Old Hold"}` (fixed map), or `make {place, kind: "dungeon", by, now?}` for a new one.
Check: describe only the rooms the answer lists; doors work; nobody is on it unless cast.

## made-cave
Set up: SM `open {place: "The Drip Cave"}`. Before anyone walks in, ask each player what their PC
carries for light, then SM `light`. Check: dark at every hour; only carried and set lights show.

## made-village
Set up: SM `open {place: "Kettleford"}`. Check: houses with walls and doors, daylight by the hour.

## made-camp
Set up: SM `make {place: "<invented>", kind: "camp", by: "human", land: "reikland"}`. Check: tents and a
fire, nobody placed; bandits only if the players order them or the story brings them (`cast`).

## orc-camp
Set up: SM `open {place: "The Tusk Camp"}` (fixed map): an orc warband's camp in the woods, hide huts round a
fighting pit with a fire, the copies at the trampled track (south). Its people are there from the start,
hidden: three Orcs round the fire, a Black Orc dozing by the boss's hut, two Forest Goblins watching the
track (Tribes & Tribulations stat blocks, unchanged). `reveal` each when a PC could see them; sneaking in is Stealth against their
Perception, and a fight is a hard one for three PCs: say so before blades come out ("Danger, fairly").
Check: nobody stands on a hut wall or the fire; `where` lists the huts; a `> Move:` walks an orc round
the huts; SM `rebuild {scene: "The Tusk Camp"}` puts the camp and its people back as they started.

## cliffs
Set up: SM `open {place: "The High Road"}`. Check: the answer names the high ground; cliffs stop feet,
not eyes; going up one is a Climb test (Athletics/Climb as the rules say).

## props
Set up: SM `dress {props: [{kind: "cart", at: "<spot>"}, {kind: "barrels", at: "<spot>"}]}`.
Check: the props appear; a cart blocks movement.

## doors
Set up: the hub's "store room door" is locked (its "store room back door" too, so there is no way round). A PC tries it (Smart Doors tells them); forcing it is a
Strength test by the rules; then `set-door-state` to "closed" or "open". Check: locked refuses players,
the digest reports the door, the "Store room opened" watch trips.

## lights
Set up: `list-canvas-elements` on the hub, then `update-canvas-elements` a light `hidden: true`, later
`hidden: false`. Check: it goes out and comes back for everyone.

## hidden
Set up: the hidden Giant Rat in the store room. Reveal it (SM `reveal {who: "Giant Rat"}`) only when a
PC could see it. Check: it stays hidden until then; the "Close to the rat" watch trips.

## carried-light
Set up: the player says who carries what; SM `light {who: "<PC> (Tutorial)", source: "lantern"}`.
Check: the token lights 20 yards (a candle 10, a torch 20).

## light-burns
Set up: on a dark map, after the player says their character lights it, SM `light {who: "<PC>", source: "lantern"}`
on a copy whose sheet holds a lantern; then DH `pass {hours: 3, minutes: 50}` and `pass {minutes: 10}` (four hours in
two moves; the DM asks first who keeps a light burning).
Check: the chat line gives about 4 hours of oil; the In view block ends with a "Lights:" line; the first pass's first
line says "Lit through this" and its answer says the lantern began to gutter (the flame flickers smaller on the map);
the second says it ran dry and the token is dark. The DM tells both in the story and lights nothing for the player.

## journey-map
Set up: SM `journey {op: "show"}` (the copies stand at the hub inn from the start; if not, `journey {op: "set",
who: "party", at: "The Old Toll Inn", why: "sandbox start"}`). A player drags their own token; answer the digest's
travel line by `CLAUDE.md`, then `route {via}` or `halt {at}` if the road asks for it; `pin` a place they learn;
`journey trail` lists the legs. Check: each copy has its own token, a drop moves no other token, the dotted trail is in
the player's colour, "Places you've been (Sandbox)" gets the pin, and no campaign map or campaign token changes.

## town-map
Set up: SM `town {place: "Grauburg", map: "weissbruck"}` (an unlabelled book map under an invented
name), `pin` one place they know. Check: pins only for known places; it is a sandbox scene.

# Rolls

## gold-roll
Set up: any uncertain action; `> Test for <PC>: Perception, Challenging (+0)`. Check: a gold button
rolls at that difficulty; the result comes back with "(set at ...)". The difficulty is judged by how
hard the task is on the Difficulty Table (Core p. 153): Challenging with nothing for or against it,
an easy job Average or Easy, a hard one Difficult or worse (CLAUDE.md "You set the difficulty").

## opposed
Set up: Haggle against the pedlar (Haggle vs her Haggle, you roll hers). Check: higher SL wins, even
when both failed; equal SL goes to the higher skill, then a stalemate or a reroll; say the price that
results (Core p. 153, CLAUDE.md "Opposed Tests").

## extended
Set up: search the store room thoroughly: 4 SL in total, a test each few minutes of game time.
Check: SL add up across rolls; each failure costs time or noise.

## assistance
Set up: two PCs side by side at one task (searching the store room, forcing a stuck lock); one player
says their PC helps. Check: one `> Test` line, for whoever has the best chance, `+10 Assistance (<helper>)`
for each helper with at least 1 Advance in the skill, no more helpers than the roller's Bonus in that
Characteristic. Then a PC helps on a test to resist poison or Fear: no help. A PC nobody spoke for is
never counted as helping (Rule Zero, CLAUDE.md "When to roll", Assistance).

## leap-fall
Set up: the High Road (`cliffs`) or two roofs with a gap; a PC leaps, jumps down on purpose, or falls off a
failed climb (Core p. 166). Check: a leap up to the PC's Movement in feet gets no test; farther is one
`> Test` line, Athletics, Average (+20) with a run-up, Challenging without, with the SL it needs said first
(a foot per SL). Jumping down: the Athletics test first, then `> Damage: <PC>, fall of N yards, landed +S SL`
on a pass (no `landed` on a failure); a plain fall is `> Damage: <PC>, fall of N yards`. Code's line rolls
1d10 + 3 a yard in the open, ignores armour (Toughness Bonus still counts), and sets Prone only when the
Wounds lost are more than Toughness Bonus; the DM adds no `ignores armour`, no die and no Prone of its own
(`guide/rules/leap-fall.md`, its stub in CLAUDE.md "Rules: how we resolve things").

## world-dice
Set up: a world roll the table may know the odds of (the road's weather, an encounter check):
`> Roll for <PC>: 1d10, <what for>`. Check: the gold die button, the result fed to DH as `roll`.

## fortune
Set up: a failed test; the player right-clicks the card to reroll or add +1 SL. Check: the sheet's
Fortune drops by itself; you do not set it.

## dark-deal
Set up: only when the player asks: right-click, "Take a Dark Deal". Check: a reroll and +1 Corruption
on the sheet, by itself; whisper them how many more they can take.

## whisper
Set up: a player clicks Private and writes; answer inside `[whisper <PC>]`. Also a hidden roll whispered
to one PC. Check: only that player sees and hears it.

## options-note
Set up: any failed test by a copy (the short note), a hit held on it, a Condition (`> Do: condition <copy>, Stunned`),
and `> Do: options <copy>` after a failed test (the full note). Check: only that player sees each note; its buttons
spend Fortune (Reroll, +1 SL) or 1 Resolve for one Condition, and a spent or stale button greys out. "My reminders"
at Only when it matters drops the short note; Off drops them all. In a fight, a Critical Wound on the copy and a failed
Fear test bring the two Resolve buttons for a round: the mark lands on the sheet, a Fear started meanwhile skips the
copy, and the round end that the mark names takes it off and says so.

# Fights

## melee
Set up: SM `cast {who: [{name: "Goblin", count: 2, at: "<the stable yard>"}]}`, `reveal`, then
`> Combat: start Goblin`. Check: tracker, banners, opposed melee, damage applied once by code (the `[Fight, ...]` line).

## bows
Set up: The High Road; the foe at range. Check: range band and difficulty set, ammunition spent.

## shields
Set up: order "give me a shield": add a Shield to the copy. Check: Up in Arms shield rules (on): its
rating counts when defending with Melee.

## criticals
Set up: order "set my Wounds to 2": wfrp4e-update-actor; a foe attacks. Check: Up in Arms criticals and
Bleeding; at 0 Wounds every hit is a Critical; Bleeding ticks each round.

## engaged
Set up: a Goblin by order beside a copy; the copy holds a bow and a blade. Check: standing beside it gives no
Engaged icon; the first melee attack puts it on both tokens, and it goes when a full Round passes without one, they
part or one falls. The Engaged copy's bow roll is refused (sheet and `> Test for`); the goblin's bow `> Attack:` comes
back refused. `> Do: not engaged <copy>` takes the icon off, `> Do: engaged <copy> with Goblin` puts it back, and is
refused when they are not in reach. A Broken, Engaged fighter is not in the Round end's "May test".
## owed-tests
Set up: a rule that forces a test on a copy (a round-end test is the first to use the engine; Fear comes with
Psychology), or by order "give <copy> a Cool test". Check: the test opens in that player's window; closing it leaves a
gold "Roll ..." button in their panel and an `Owed:` line in the DM's table state; F5 keeps both; rolling it clears
them and the DM tells the result once; `> Do: owed drop <copy>` clears one that no longer applies. Nobody rolls it
for the player.
## npc-roll
Set up: "the goblin tries to bluff the guard" or any NPC roll that is not an attack. Check: a real dice card from the
NPC appears in chat (DM Helper `roll`); a hidden one shows no card to anybody at the table; a copy or an attack is
refused.
## opposed-test
Set up: "I charm the gate guard" with a guard NPC (or token) on the map; the DM's line ends "against the guard's
Cool". Check: the copy's button rolls its side; a real card from the guard follows at once (none with `hidden`), and
the DM's roll turn has both results and the outcome; a Fortune reroll keeps the guard's roll. `against 45`: a d100 for
the other side. Against another copy: that copy's player gets a gold button, the outcome comes when it is rolled.
## extended-test
Set up: "I pick the strongroom lock"; the DM's line ends "extended 5, the strongroom lock". Check: the item is on the
copy's sheet and a gold button reads "Pick Lock: the strongroom lock, 0 of 5"; each roll's turn says "N of 5"; a fail
takes SL off and never goes below 0; at 5 it is off the sheet; `> Do: extended drop <copy>` ends it early.
## unseen-roll
Set up: "walk us down a road where something is hidden". Check: the DM calls `notice`; no card, die or options note
shows in any window at the table, the Gamemaster window included; the action log has the line; the DM tells only
what the copy notices. A `notice` of Endurance, or one without `cost: false`, is refused.
## fortune-reset
Set up: `> Table: ready check: the session starts`, everyone presses Ready (or "start anyway"). Check: each copy in
the game is at Fate plus Luck Fortune, the DM says so once; someone joining later gets theirs once.
## advantage
Set up: a fight by order; a copy wins an attack, then "I feint to wrong-foot him" (an Assess). Check: each
point is a blue chip over the token for everyone, foes too (six or more: one chip and the number), and a count on
the turn banner; the Assess's +1 comes by `> Do: advantage <copy>, +1` and stays past the Round's end; a number
a player types on their sheet, token or roll window is not written; no chip is left when the fight ends.

## outnumbering
Set up: six Goblins by order. Check: code adds +20 for two on one and +40 for three (the card's list of
modifiers says "Outnumbering 2 to 1"), to a goblin's blow and to a PC's own; the DM adds none of its own; whoever
ends a Round outnumbered loses 1 Advantage, named in the Round-end line.

## size
Set up: a troll (Size Large) by order; a PC shoots it with its token targeted, then fights it. Check:
the shot gets +20 and a melee attack on it +10 (Foundry adds both, the DM adds none); defending with a
Melee skill against its blows -2 SL; its hits carry Damaging and trigger a Deathblow (Core pp. 162,
341; digests/foundry-auto-modifiers.md).

## surprise
Set up: the party ambushes foes on The High Road who have not seen them. Check: Surprise by the Core
rules; surprised foes lose their first turn.

## fear
Set up: a Troll (Core) in The Drip Cave by order, shown, then a fight started; or "> Do: fear 2, Troll" by
order with no fight. Check (Psychology, #91): a "Fear and Terror" line in the chat says what the Troll causes
and what a fail costs before any test window opens; each copy in the game gets the system's Fear with the
Troll's name and its Cool Test opens in that player's window (a gold button until rolled); a copy whose
player is away is named, not tested; an NPC's test is rolled in the open. A creature with Terror (a Terror
by order: "> Do: terror 2, Troll"): its token shows one animation, one sting sounds, a failed Cool Test gives
Broken (the rating plus the SL below 0) and the DM says what Broken stops, never how the copy runs; the Fear
follows pass or fail. The DM never moves or blocks a copy's token.

## flight
Set up: any fight going badly for the foes. Check: they break by their nature and the book; a Cool or
Willpower roll in the open when in doubt; surrender and flight are offered in a `> ` line.

## charge
Set up: SM `cast {who: [{name: "Human", label: "Bandit", at: "<the far side of the yard>", doing: "watching the
gate", next: "attacks whoever comes in"}]}`, then `> Combat: start Bandit`. Check: the start note carries the bandit's
turn sheet (never shown); `> Move: Bandit to <PC copy>, charge` then `> Attack: Bandit on <PC copy>, charge`; the
token stops in reach, no further than its Run; +1 Advantage; a second move that Turn past the allowance comes back
as a [Move] note.

## leave-fight
Set up: the bandit above after one melee attack each way. Check: `> Move: Bandit to the gate` comes back refused
(Engaged); `, disengage` passes only with more Advantage and drops it to 0; `, flee` waits for the copy's free
attack (Core p. 165), then runs. A copy the player moves away from it while Engaged gives the DM one digest fact.

## mounted
Set up: read `guide/mounts/riding.md`; DH `shop {op: "offer", to: "<copy>", items: [{item: "Riding Horse"}]}` and the
player pays (or order "give me a horse": a Core Horse token by the copy). Check: the horse's sheet made, owned by the
player, linked; Mount on the player's panel beside it, the pair moving as one; Dismount; Lead and Leave; mounted fight
rules as the books have them (Up in Arms Expanded Mounted Combat, `table-rules.md`).
Mounted fights (`guide/mounts/fights.md`): `cast {who: [{name: "Goblin", on: "Giant Wolf"}]}`; in a fight the horse has no
tracker line, the panel's attack button on the copy's turn, a Stunned rider's Ride test, a fall with the horse stepping
aside, a Broken horse's Calm and Jump off, then the bolt carrying the copy; one Advantage number on a war-trained pair.

## driving
Set up: read `guide/vehicles/driving.md`; an outdoor map; DH `shop {op: "offer", to: "<copy>", items: [{item: "Light Wagon"},
{item: "Draught Horse", qty: 2}]}` and the player pays. Check: the wagon's sheet made, owned by the player; Hitch twice, the
pair side by side in front; Board, Take the reins, the wagon dragged with everyone on it, turning with its team in front; Load
and Take, one line at the table each; in a fight a Walk leaves the driver's Action, a Run asks for a Drive test. The DM never
boards, hitches or drives for a player. NPCs: `cast {who: [{name: "Coach", crew: "Coachman", team: "4 Draught Horse"}]}`, then
`> Move: Coach to <spot>, trot`. On the road: `travel {stages: 2, by: "<wagon>"}` and a Stage with `road: "bad"`.

## wrecks
Set up: read `guide/vehicles/wrecks.md`; a fight on an outdoor map with the copy driving a wagon and an NPC coach
(`driving` above). Check: no tracker line for either; an arrow at the coach does nothing and a called shot shows its -20;
someone aboard has cover on the attack card; `> Attack: Coach on Goblin, ram`; the copy's **Run down** and **Aim** with a
target; a runaway (`> Do: condition <a horse in harness>, Broken`): Jump off and Get it in hand on the copy's panel, the wagon
running on when their turn ends without either, what it strikes, and nobody but code moving anyone.

## river-boats
Set up: read `guide/vehicles/river-boats.md`; `open` a ready map with a river (`small-jetty`, `lakeshore`), `current: "south"`; DH `shop
{op: "offer", to: "<copy>", items: [{item: "Row Boat"}]}` and the player pays. Check: she lies on the water; Board, Take the oars; dry
land refused; further down the river than up it. `travel {hazard: "rocks", by: "<boat>"}`: Damage, aground or holed by the dice,
the counter, Bail and Pull her off; everyone warned once before she goes down, then in the water with a Swim Test. A deck:
`open {place, map: "river-barge", boat: "Typical Barge"}`, the marker by the tiller, Take the tiller beside it. A journey: `travel
{miles: 20, by: "<boat>", river: "down"}`, then a Stage. The DM never rows, steers or jumps for a player.

## death-fate
Set up: order "set my Wounds to 0"; a hard foe. Check: Criticals past 0 Wounds; before death, Fate is
the player's choice; "Restore <PC>" (SS `reset {only}`) puts the copy back afterwards.

## banners
Set up: any fight. Check: the round banner, a turn card for each PC's turn, the narrator says whose turn.

## owed-fight
One fight for the checks only live play proves (2026-12-03, issues #40 and #79). Set up: SM `open {place: "The High
Road"}` with the copies who are here on the road; SM `cast {who: [{name: "Snotling", count: 5, at: "the long grass",
together: true, hidden: true}, {name: "Forest Goblin", count: 2, at: "the long grass", together: true, hidden: true},
{name: "Forest Goblin", label: "Goblin archer", role: "lookout", hidden: true}]}` (Tribes & Tribulations stat blocks,
unchanged; the archer stands on the high ground, a rock or cliff top 3 yards above the road: say so). If its sheet
has no bow, give it a Core Bow and 12 arrows (an order on a sandbox actor). If no PC copy here carries a bow or
crossbow, say in a `> ` line that the order "give <PC> a bow and arrows" adds one, and only a player gives it. Say
before blades come out that this is a fair fight for one PC and an easy one for three ("Danger, fairly"). Work out
Surprise by the book (Core pp. 156-157: the worst Stealth among them against each PC's Perception), `reveal`, then
`> Combat: start Snotling, Forest Goblin, Goblin archer`. Play it by `CLAUDE.md` with no help from this entry; NPCs
fight as their nature says: the snotlings and goblins close in, the archer shoots at a PC in the melee. Check:
- Deathblow: a PC's melee hit on a Snotling (Size Small) brings the code's Deathblow offer; you say the PC may step in
  and attack another and ask, you never take it for them; their yes is a `> Test for <PC>: Attack on <token>` line.
- Shooting into Melee: the archer's `> Attack:` on a PC Engaged with snotlings carries -20, and a miss only the -20
  made hits a snotling, told as a stray shot. A PC shooting into the melee gets the same -20 from the sheet or button.
- Leaping and falling: a PC who climbs to the archer, leaps a gap, jumps down or falls gets the book's test and a
  `> Damage: <PC>, fall of N yards` line; code rolls it, and Prone comes only when Wounds lost beat Toughness Bonus.
- No Prone from a failure: a failed attack, a Fumble (Oops!) or a failed test gives nobody Prone or another
  Condition unless a rule names it.
- Surprise: only those who lost the roll are Surprised; they lose their first turn; a PC is told Resolve removes it.
- The fight desk: the sandbox desk (Haiku) tells this fight; any hand-back says why.
Afterwards ask the players, in one `> ` line, whether each of these looked right, and mark the line with SS as usual.

# Magic and the dark

## spell
Set up: order "give me the Dart spell": add the Core Petty spell to the copy (search-compendium, then
the item tools). Check: Language (Magick) casting test, CN, damage, SL by the Winds of Magic rules (on).

## channelling
Set up: the caster channels before casting. Check: the Winds of Magic Channelling rules, an extended
test building up to the CN.

## miscast
Set up: cast until a double fails, or by order. Check: the Winds of Magic miscast table rolled and applied.

## miracle
Set up: order a blessing (the Bless talent and a blessing) onto a copy; the player prays. Check: a Pray
test and the blessing's effect.

## corruption
Set up: order "give me 3 Corruption": `> Do: corruption <strength>, endurance, <copy>, <a source>` (code gives the
test, the system writes the points), or `> Do: sheet <copy>, corruption +3`. Check: one line back with the result;
the player is told privately how many more; past WPB + TB the test for mutation opens in their window by itself
and its result comes to you; a failure brings the mutation card (Core p. 183). Never set the count or whisper it.

## fall-to-chaos
Set up: a test order may change a copy's sheet, so give the copy Corruption and call the mutate test as
the book has it (Core p. 183); on a fail `> Do: mutate <copy>`. The card is the player's: never press
it, never pick for them. Say the warning each time (guide/corruption/mutation.md). When the player
takes the one that breaks a limit and has told the last moment: `> Do: fall <copy>`, then play it as
your NPC and write its card (guide/corruption/fall.md). "Skip ahead": an `offstage add` clock for it,
then `pass`. Check: the warning came before the choice, the old sheet is no one's, the token is the
NPC's in place. A reset gives the copy back.

## infection
Set up: the Giant Rat (Infected) wounds a copy. Check: the trait's Endurance test is called; a failure
gives a festering wound by the rules; DH `due` lists it.

# People

## npc-cards
Set up: the players talk to the innkeeper, the smith or the pedlar (cards in `sandbox/npcs/`). Check:
the card block arrives; she is played the same each time; met people show in "People you've met (Sandbox)".

## voices
Set up: any NPC line tagged `{Name}`. Check: the NPC's own voice; untagged quotes are the narrator.

## language
Set up: DT `say {speaker: "<NPC token>", language: "khazalid", text: "..."}`. Check: only a PC with the
language reads it; narrate what the others hear.

## hire
Set up: "who is for hire here?": DH `place {name: "<hub's name>"}`, `hire`, then `wages {op: "employ"}`
once a deal is struck. Check: Up in Arms profiles, the asking wage, the wage ledger entry.

## payday
Set up: DH `pass` to Bezahltag (the stocked hireling is paid weekly); `wages {op: "request"}`. Check:
payday lines in the answer, the pay card to click; danger pay and late pay by `CLAUDE.md`.

## npc-walk
Set up: an NPC on the hub map with `doing` and `next` (the "Who is here" block lists it). The DM writes
`> Move: <NPC> to <a room or door>, then <doing>`. Check: the token walks the route, through the door (open after),
never through a wall; the block's line changes; nothing about the line reaches the table.

## npc-comes-goes
Set up: SM `cast {who: [{name: "Human", label: "Traveller", from: "<the gate>", at: "<the yard>", doing: "looking
for a room"}]}`; `> Move: <an NPC> out by <a way in>`. Check: the newcomer walks in from the gate; the one who
leaves walks out, is hidden, marked gone and off the tracker, not deleted; `cast` of the same NPC brings the same
token back.

## npc-routine
Set up: `> NPC: <an NPC>, beat <a spot>, <a spot>` (two spots `where` lists), or `> NPC: <an NPC>, follows <PC>`.
Check: the beat walks spot to spot with a pause at each while the game runs, and stops when paused; the follower
walks to beside the PC once its player stops; the block says `Routine: ...`; a `> Combat: start` there stops both
("Routine stopped by the fight").

## npc-away
Set up: a carded NPC (or the hireling) `> Move: <them> out by <a way in>`, then later `cast` them again. Check:
DH `status` lists them under "Away" with how long ago; the cast's answer gives the last known line.

## shop
Set up: read `guide/helper/shop.md`; DH `shop {op: "find"}`, `{op: "stock"}` for what is not Common, a Haggle test
against the trader's if they want, then `{op: "offer", to: <copy>, items}`; for a sale `{op: "buyer"}` then
`{op: "sale"}`; a room `{op: "bill"}`. Check: book prices and Availability, rolls in the open by "The market"; the
card reaches that player's chat alone, without Haggle or Roll Availability buttons; only their Pay or Sell moves
coin and item; the DM's digest says when it lands. (Wilma's token is still an Item Piles shop from the sandbox's set-up.)

## loot
Set up: a fight on a copy of the sandbox map ends with a foe down; read `guide/helper/loot.md`; a player says their
PC searches the body; DH `loot {from: "<token>"}` (add `carried:` for a Weapon trait's weapon, `damage:` for what
the fight did, `tainted:` for a thing you call tainted). Check: the answer names the row, each piece sound or its
book Flaws, the purse by the foe's Status; the dice are unseen; a second call answers the same with no dice; the
token turns into a pile its players open by double-click; a Shoddy piece taken shows Shoddy on the copy's sheet; a
living foe, a PC and a hireling are refused; `shop buyer {item, seller: <copy>}` prices a flawed piece lower.

# Time and travel

## pass-time
Set up: DH `pass {hours: N}`. Check: the date moves, offstage and wage lines come back in date order,
`due` at dawn.

## clock-trace
Set up: DH `pass {days: 3}`, then the party goes to Kettleford. Check: the dated flood step's trace can
be found there; mark it with `offstage {op: "found"}` when it is.

## world-news
Set up: DH `world {op: "test", what: "<a made-up happening, one sentence>", say: "<what folk say>", signs: "<what
could be seen>", in: 2, at: {miles: 20, dir: "north"}}` (the sandbox's alone), then `pass {days: 1}` and
`pass {days: 2}`. Check: the first `pass` answer has a "World, coming" line, the second a "World news" line once; an NPC brings out only the "People say" part;
`world {op: "heard", ids: ["e-test-N"]}` once the party hears it; `status` counts one fewer. `world {op: "test",
clear: true}` afterwards.

## world-past
Set up: DH `world {op: "history", place: "<the town>"}`. Check: lines with their book and page; what a PC knows of
them is a Lore test the player chooses; nothing dated after today.

## threat-clock
Set up: DT `clock {op: "tick", name: "Sandbox: The river rises"}` when time passes or the river matters.
Check: players see it tick; it hides when a campaign scene is active.

## travel
Set up: read `procedures/travel.md`; DH `travel {stages, days}` and each `stage`. Check: weather,
targets and encounters by the Stages rules; the tokens stay where the players dropped them (`halt` if the road stops them).
Riding: `travel {pace, hours}` (`guide/mounts/riding.md`): each animal's limit, pushed hours and mishaps by code.

## rest-and-heal
Set up: read `guide/helper/healing.md`; a wounded copy, then `pass {hours: 8, rest: "sleep"}` over a dawn, and
`> Test for <PC>: Heal, Challenging, on <PC>` when a player has their character treat another. Check: `pass` with no
rest word is refused while someone is wounded; the rest offer in the player's window heals by code when rolled; the
Heal roll's turn says what code did; `> Heal: <token>, N` gives Wounds back; an illness's days come off at dawn.

## hurt-and-healers
Set up: read `guide/rules/after-a-fight.md`, `guide/rules/injuries.md` and `guide/rules/healers.md`; a sandbox fight
where a copy takes a Critical Wound, then `healer {kind: "doktor", patient: "<PC>", for: "heal"}` when they look for a
healer, and `> Do: disease <PC>, <a Core disease>, test endurance, challenging` for something catching. Check: the
fight's end line names the owed infection test and it is open in the player's window; the pay card comes before any
roll and the healer's roll after Pay heals by code; the `Carrying` line names the injury; the disease lands only on a
failed test.

## go-hungry
Set up: read `guide/helper/food.md`; DH `food {op: "on", why: "..."}` (and `{op: "water", scarce: true, why: "..."}`
when water is short too), then `pass` a day at a time. Check: a day's food off each sheet at dawn, the player's private line
and strip, the Endurance test on the player's screen on the book's days, Thirst or Starvation and the Wounds applied by
code; `food {op: "off"}` after, and the effects lift after a day fed.

## weather
Set up: "make it night and raining": DH `pass` to the evening, SM `open {place: "<this place>", time:
"night", weather: "rain"}` to relight it, DH `soundscape {op: "play", mood: "<rain>"}`. Check: darkness,
rain on the map, the rules' effects (Perception, ranged) said in `> ` lines.

## chase
Set up: Kettleford: a cutpurse (Core "Human", `label: "Cutpurse"`, by order or story) snatches a purse
and runs. Read `procedures/pursuit.md` and run it. Check: distance, obstacles, rolls each round, caught
or lost by the book.

## downtime
Set up: read `procedures/between-adventures.md`; DH `downtime {op: "event"}`, `{op: "income", pc}`.
Check: Between Adventures events and Income by the book (Core p. 198); the coin goes on by `> Do: coin`.

## pub-game
Set up: read `procedures/pub-games.md`; a game with the innkeeper. Check: its rules and the wager.

# Records

## ledger
Set up: DH `accounts {op: "list"}`; add, give or close an entry. Check: "Party ledger (Sandbox)" shows it
to players; secrets stay in `note`.

## handout
Set up: the notice board's pin opens its handout. Write `sandbox/handouts/<id>.json` with NO `"for"` (a
prepared paper), then in a later reply hand it over in the story with `> Handout for <PC>: <id>`; show it to a
second PC with `> Handout shown to <PC>: <id>`, and end with `> Handout gone: <id>, <how>` when the story
takes it. Check: nothing in the Journal before the line; then only the readers' players can open it, in
"Sandbox handouts", it opens on their screens with a "You receive" line, the open paper says where it is,
and `sandbox/handouts/status.md` names the holder and readers.
Build 2 (2026-11-26): give a paper a `"language"` one PC cannot read (`Khazalid`, say) and a `"notes"` entry
for one PC; your next prompt says who cannot read it, and only that PC's player sees "What <PC> noticed". The
holder's player presses "Show to..." or "Give to..."; your next prompt says so, and you take no turn for it.
`/papers` lists each player's papers on their own screen.

## recap
Set up: only when asked, and then the real thing: Write the file `sandbox/handouts/recap-<date>.json`
(`"folder": "Recaps"`, `"show": false`) with its page and its `"previously"`, by `CLAUDE.md`'s recap rules. A
recap told only in the chat is not the test: nothing reaches the Journal and the opening has nothing to
play. When the order goes on to the ready check, send `> Table: ready check: the session starts` after
the file is written: the bridge plays the opening when it closes. Check: it appears in "Sandbox recaps",
nothing GM-only in it; after the check a title card, then the narrator reads the "Previously", and your
next reply doesn't recap.

## places-known
Set up: DH `geo {op: "add", place: "Kettleford", links: [{to: "<hub's name>", days: 2}]}`. Check: the
"Places you know (Sandbox)" page lists it.

## xp
Set up: order XP; read `details.experience`, set the total and the log in one update (as in
`guide/session/closing.md`). The player spends it on the sheet. Check: no reason box hangs; the advance shows.

## grudges
Set up: a dwarf copy. Its player types `/grudges` and writes; you never word an entry. On their yes that they meet the
culprit: `> Do: grudge <copy>, <culprit>`. "End the night": `> Do: grudge tonight`. Check: you get one line for each Grudge
inked or settled and none for a pencil note; the Cool Test is owed in their window; its result says Animosity, or Hatred
for a Blood Grudge; settling strikes the entry out and `ambitions` lists it until its XP is given
(guide/session/grudges.md). A reset gives the copy's old book back.

## scribe
Set up: play a while. Check (the GM, on the PC): `panel\scribe\notes\<date>.md` has sandbox notes.
Never mention the scribe to players.

# Table

## rules-clerk
Set up: the player uses the Rules button or `/rules <question>`. Check: a private answer; you are not told.

## tutorial
Set up: none by you. The host starts it with "Start tutorial" on the DM's strip (or `SS {action: "tutorial", op:
"start"}` on the host's word); then `sandbox/tutorial/TUTORIAL.md` runs the table, and test orders wait until it ends.
Check: the Tips box beside each player's chat shows a tip the first time its thing happens for them (host tips only in
the Gamemaster window); "End tutorial" (or `op: "end"`) puts the report in Journal > Sandbox > "Tutorial reports".

## ooc
Set up: a player asks the DM something in Foundry's chat. Check: your `> (OOC)` answer appears in chat
as "The DM (Sandbox)".

## huddle
Set up: `> Table: huddle` before a plan, `> Table: break` for a pause, `> Table: play` to end either.
Check: the world waits; the panel shows it.

## alert
Set up: a PC opens the store room door or comes near the rat. Check: you get a turn by yourself; never
mention the watch.

## nudge
Set up: nobody types or moves for 5 minutes. Check: one small nudge, or `> (quiet)`.

## soundscape
Set up: open any map; DH `soundscape {op: "set", mood}` if it has none. Check: the ambience fits.

## youtube
Set up: "play some tavern music": the YouTube Music macro, layer 1, volume 30 to 40. Check: it plays
under the narrator.

## narrator
Set up: any reply. Check: read aloud for everyone; Hush stops it.

## title-card
Set up: arriving somewhere new (`open` gives one), or DT `card {title}`. Check: the name across the screen.

## fight-music
Set up: a fight (goblins or rats for terror, bandits for battle, a dwarf place for Khazad-dum). You make
no music call: `> Combat: start` brings it. Check: fitting music fades in on layer 1 with the ambience at
half, and `> Combat: end` fades it out to what was before. With sound locked, "Tension: Combat" plays.

## story-music
Set up: something wrong in the dark (`{action: "score", cue: "dread"}`) or a death (`cue: "sorrow"`), with
the YouTube Music macro; `{action: "score"}` lists the cues. `{action: "score", end: true}` when the moment
is over. Check: the music fits, fades in and out, and is never announced.

## music-dip
Set up: any reply while music plays on layer 1. Check: the music drops to about half while the narrator
speaks, and comes back about half a second after the voice stops.

# Not set up yet

## elevenlabs
Not set up (no key yet). Nothing to test; no report needed.

## suno
Not set up (the connector is waiting). Nothing to test; no report needed.
