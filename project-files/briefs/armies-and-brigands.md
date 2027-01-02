# Brief: armies, deserters and brigands that are really out there

Status: **READY.** Dustin took every recommended answer: round 1 on 2027-01-01 10:33 PM ET ("recc. but also hundreds of tokens could be something that happens"), round 2 on 2027-01-02 3:47 AM ET ("recc"). Don't re-ask.
Five builds, each with its own PC test and his yes before it, in this order; each starts when the one before is on main. Place in the queue: the END, unless he says otherwise.
Design thread: "Design persistent armies and brigands" (on Opus 5.6, not Fable). Checked against main on 2027-01-02 (961ce70). Spec issue: #218.

His words: "persistent faction armies, deserters, brigands, etc etc."; "take mount and blade as inspiration"; "their movements could line up with the world events too"; "they could also be involved in sieges, biouac,
recruiting etc".

**The book for battles:** Archives of the Empire II (Foundry module `wfrp4e-archives2`, owned since 2027-01-02), journal "The Theatre of War". In the cloud: `/mnt/project-files/wfrp-library/text/foundry_wfrp4e-archives2.txt`,
lines 1330-1570, its events table at 1687. Read it before Builds 3, 4 and 5; this brief does not repeat it. The module text has no page numbers, so the DM cites the page's name.

## Goal

Bands and armies that move every game day, grow, starve, fight, break and scatter, whether or not the party looks. What the party kills stays dead; what it spares may come back. A battle the party joins is fought by the
book, on a map that can hold hundreds of tokens. Generic: any campaign, any region.

## Decisions

Round 1:

1. **Code moves them** each game day with hidden dice and no AI. The DM gets a line only when something reaches the party.
2. **Where bands come from.** Code starts a nameless band only from a real cause (a lost battle, an unpaid winter, war, famine, a bigger band breaking up). The DM names it and its leader, and may add its own.
3. **First kinds:** brigands, deserters, mercenaries, road wardens and provincial soldiers, Greenskins, Beastmen. Skaven, cults and the undead stay out because they hide. Caravans later.
4. **How many:** about a dozen within a few days' travel, plus the big armies. Far bands are remembered and stand still.
5. **World events:** armies march to the timeline's battles in the open and arrive on time; nobody says why. The book's result stands unless the party changed it. The losers scatter.
6. **Players see** only bands their characters saw or heard of: last known spot, fading, rough size in words.
7. **On the road** the book's daily d10 still decides (Core p. 262). An attack, a pursuit or thieves is then a real near band. A band hunting the party may come without the roll, always after signs.
8. **Size:** the party meets part of a band, sized by feel; the rest are really elsewhere; the dead stay dead. The whole camp is the whole camp.
9. **Battles without the party** run by hidden dice.
10. **Battles the party joins** turn on key moments played as normal fights, and maps with hundreds of tokens can happen.
11. **The players' own warband:** yes, the last build.
12. **No free respawns.** An escaped leader remembers and may rebuild, ambush or offer a truce. A killed one stays dead.

A band is always doing one thing: marching, camped, foraging, raiding, patrolling, recruiting, besieging, in winter quarters. That is what the party finds.

Round 2:

13. **The battle rules** are Archives II's: a Power for each side, one to five Battle Rounds, scenes for the characters, Endeavours before.
14. **Hundreds of tokens:** the book's Power does their fighting. Code moves the armies in blocks and takes tokens down as Power falls; the bodies stay. Only the foes near the characters are fought one by one, by the normal rules.
15. **How many:** 50, 100, 200 and 400 tokens are measured on his PC and on Sable's first; the cap is where it stays smooth. Above it one token stands for several men.
16. **Mood:** the book's rule for pay (half pay, no pay, gone after 2 days unless the leader holds them), plus Sea of Claws' weekly Morale number for the rest. Under 40% of its strength a band breaks up.
17. **Lairs and camps:** brigands keep one lair, drawn when first reached and remembered; armies camp somewhere new each night. A night raid can burn stores, free prisoners or kill the leader.
18. **Sieges:** food is counted on both sides. A siege ends by hunger, a breach, relief, lost heart or winter. One from the world events ends as its book says, unless the party changed it.
19. **Recruiting:** recruiters work the towns near an army. Joining is the player's choice, and so is deserting, with consequences. A press gang is a scene with a way out.
20. **Prisoners and ransom,** both ways. The DM sets ransom prices and logs them: no owned book was found to give any.
21. **What bands do:** roads get more dangerous, raided villages stay damaged for weeks, prices rise (#215's `dear` mark) until the band is driven off. Each side remembers the party on the NPC cards' hostile-to-devoted scale.
23. **The warband:** up to about twenty at first, hired and paid like hirelings, one player character as captain, chosen by the players. In a battle they count towards their side's Power.
24. **Three table rules of ours, where the book is silent:**
    - **Numbers:** +10 Power for each time a side is twice as many as the other (twice 10, four times 20).
    - **The dead:** the share of its Power a side lost is the share of its men out of the fight. Loser: half of those dead, the other half scattered, some as deserters. Winner: a quarter dead, the rest back within two weeks.
    - **Luck:** the book's Environmental Factors table once a battle, and each leader's own Plan Test.

(Question 22 was folded into 21.)

**Settled by this brief, small enough not to ask; he was told:** far from any cause there is no band, except road wardens, whom the law always keeps (Enemy in Shadows, "Road Wardens"). One area spell or Blast thrown into a crowd takes
at most 10 Power, the book's own price for a devastating blow. A Battle Round is a quarter of an hour. The last two are table rules and go in `table-rules.md`.

## What every build keeps

- **Nothing hidden is ever drawn.** Dustin plays too, and has a Gamemaster window. A band's true place, number, plan or cause is only in the DM's answers and on the GM-only helper journal: never a token, a Note, a hidden Drawing, a
  toast or a console line. A mark on the travel map shows what the characters know, in every window alike.
- **No spoilers.** The timeline's battles to come are never named in a commit message, an issue, a reply or a test's report to him. Say "an event", "a made-up war in the sandbox".
- **Code never invents** a name, a reason or a speech. It gives kind, number, mood, place, cause and deed; the DM makes the story of it and logs it on a card.
- **His fight rules:** fights a book gives keep the book's numbers; a stat block is never weakened; good preparation is never answered with more enemies.
- **Rule Zero:** no character joins, surrenders, deserts, gives an order or feels anything unless its player says so.
- **Campaign and sandbox** each have their own bands; the sandbox's reset puts its own back.
- Every number of ours that is not a book's is marked as a table rule where the DM reads it.

## Build 1: bands that live

**The record.** Flag `world.dmHelperBands` on the space's DM Helper journal: `{v, seed, bands, pool, signs, log}`. A band: `id, kind, name?, leader?` (its NPC card), `side`, `men, most` (its strongest ever), `gear, skill`
(the book's Power marks), `mood` (starts at 75), `food` (days), `pay` (full, half, none, loot), `doing, until, at, home, to` (world points, as in `travel.js`), `cause` (words and, where there is one, the timeline id or the parent
band), `feels` (-3 to +3), `signs, state` (live, still, gone) and `dead` (leaders). One write a day for all of them.

**The data.** `dm-kit/foundry/bands.json`, one entry a kind: how many men by cause, the ground it likes, miles a day (ours: 20 for a small band, 12 for over 200, half that foraging or raiding), what it lives on, what it does by season and
need, whom it fights, its Power marks, and the actors it is made of (compendium ids: Core, Up in Arms, Tribes and Tribulations, the Zoo, Archives II for Ogres). Numbers and ids only, no book text.

**The engine.** `bands-engine.js`, pure, dice handed in; `bands.js` its Foundry half (`globalThis.MalusBands.days(space, from, to)`). `runDays` calls it after `worldDays`, so `pass`, `tick` and a hand on the calendar all move them. In a day:

1. **Who moves:** bands within 100 miles of any player character, and any band bound to a world event. The rest stand still. When the party comes near a still one, the days it slept are settled by one roll for food, mood and men.
2. **Eat and decide.** Food falls by a day. What it does next comes from the kind's list, weighed by food, mood, season and what is near. From Mondstille to Mitterfruhl an army is in winter quarters (Middenheim, "Middenheim's Military Might").
3. **Move** in a straight line on the world points, with `travel-geo`'s own miles.
4. **Meet.** Two bands that are foes within 5 miles: the stronger may offer battle, the weaker may slip away (an opposed roll by kind and ground). A battle follows decision 24, with one Battle Round under 50 men a side and three above.
   Power starts from the book's marks, the book's Power Tests are rolled, hidden.
5. **The week** (every eighth day): mood, as Sea of Claws' "Morale" with the keys that make sense on land (pay, food, officers, captain, omens, disease); `ship-engine.js` `reckon` and its table are imported, not copied. Ours on top:
   a battle won +1d10, lost -2d10, the leader dead -3d10. At 50 or less, 16 in 100 slip away that week; at 51 to 75, 4 in 100, and only in a week spent within a day of a town. Outlaws have no pay: loot is their pay, and a week with none is "no pay".
6. **Break up** under 40% of `most`: half go home and are gone, the rest become one to three new bands with the old one as their cause.

**Causes** (decision 2). Men who slip away or scatter go into the region's `pool`. At ten or more, a new band may start there (each week, 8 or more on a d10): deserters first, brigands once they have lived on loot for a month. The pool is filled by:
bands that lose men; the timeline's battles and wars as they happen, and those of the last year when a campaign first switches bands on; the first week of spring (many regiments go unpaid over the winter, Up in Arms p. 7); a region under war, occupation or famine.
Greenskins and Beastmen start only from an event or region state that has them, a beaten warband that sheds its own, or the DM's `add`. Wardens: patrols of four to six on the roads, more in bad country. Never more than about twelve live near the party:
at twelve, a cause waits in the pool.

**A new DM Helper action, `band`** (also a Do line for the ops that change something):

    band {op: "list", near?}     band {op: "show", id}          band {op: "add", kind, men, at, why, name?, leader?}
    band {op: "name", id, name, leader?}                        band {op: "edit", id, ...}
    band {op: "met", id, men}    band {op: "after", id, dead?, fled?, taken?, leader?}
    band {op: "hunt", id, why}   band {op: "feels", id | side, by, why}     band {op: "gone", id, why}

`list` and `show` are for the DM alone. `add` needs a reason. Nothing is deleted: a band that ends is `gone`, with its story.

**The DM's lines,** in the day's answer, only when something reaches the party: smoke, tracks or outriders within 5 miles; a fight or a raid within 20; news of a band farther off, at the timeline's own 48 miles a day; a sign that one is hunting
them. Example: `Bands (you alone): about 30 deserters (b7, no name yet) camp 4 miles north of the road, hungry, out of a beaten regiment. Nobody has seen them; smoke shows at dusk.`

**On the road.** `travel`'s event roll keeps the drawn row's number. On 10 (Attacked), 5 (Pursued) or 6 (Thieves) the answer adds the nearest band within 10 miles that would do it, how many it could send, and where the rest are. None near: the book's row
stands as it is, and the DM makes the foe up as today. A hunting band comes by itself, but never before two signs on two earlier days.
Wardens and soldiers near the road are offered for the friendlier rows (2, 3, 7).

**A meeting.** `band met` gives the `cast` line with that many of the kind's actors, each token flagged with the band's id. How many is the DM's choice by feel, as now. When the fight ends (`deleteCombat`, the same moment `marks.js` notes the dead), code
takes the dead off the band, counts those who got away back in, and moves its feelings and mood; `band after` corrects it. A named leader is an NPC card; a Greenskin leader may have nemesis traits (#98).

**The DM's guide:** `dm-kit/guide/records/bands.md` (3 KB at most), listed in `parts.json` and brought by `band`'s answers; one row in the guide itself names `band`.

**Switch:** world setting "Bands on the map", on in the sandbox, off in the campaign until Dustin has looked.

## Build 2: seen and felt

- **Marks on the travel map** (`bands-map.js`). `band {op: "heard", id, from?}` or a sighting puts one mark at the last known spot: the kind's installed icon and a few words ("about thirty brigands, nine days ago"). Words for size: a handful, about a dozen, a few
  dozen, a hundred or more, several hundred, thousands. It fades over thirty days and is then put away; fresh news moves it. Made and kept the way `travel.js` keeps its pins; with the party's wrong map (#188) the mark lies where they believe it is.
- **Scouting** (the book's Scout: Challenging, Ride and Perception together; on foot Outdoor Survival in place of Ride, ours) gives the true number, where it is, what troops, its Power and its mood. Failure by 6 or more: wrong news, or the scouts are seen.
- **Lairs.** A brigand, Greenskin or Beastman band has one `home`. The first time the party gets there the DM has the Scene Maker open or make it (`camp`, `cave`, a ruin of #190), and its scene is kept on the band. Who is in it is who the band is that day.
- **Camps.** An army's camp is made by theme when the party goes there, with a handful of tents and fires for what one map can show, and is not kept.
- **A night raid** is played as a normal scene. What it did goes in by `band after`: `stores` burned (its food falls, by the DM's word), prisoners freed, the leader dead. Each such success also takes the book's Sabotage price off its Power for the next battle.
- **The land** (decision 21). Each hostile band within a day adds 1 to the travel check's `pressure`, 2 at most. A raid on a village: a world card for the village (damaged, by whom, for how many weeks) is asked of the DM, and `market mark dear` is offered with
  its reason; both end when the band is gone or has moved on for a month.
- **Feelings.** `feels` starts at the kind's own number. Code proposes, the DM settles: its men killed down, spared or freed up, a bargain kept up, broken down. At -2 or less it attacks or hunts; at -1 to 0 it robs or asks a toll; at +1 it trades news; at +2 it may help.
- **Prisoners.** `taken` in `band after` keeps them on the party's record by kind and number, fed by #80's food. They can be handed to the law, ransomed, hired or let go. Foes that want coin (brigands, mercenaries, soldiers) may take a fallen character alive instead of
  killing: the DM's call, and never a promise, since death stays possible. Ransom is an open account (`accounts`) with the DM's price, logged as a ruling.

## Build 3: armies

- **Marching to the world's battles.** `dm-kit/foundry/armies.json`, one entry for each timeline event from 2512 on that has a war, battle or siege tag and a named place on the map (35 when counted on 2027-01-02; some 20 more have only a region, and get an army only where a book tells one marched): which sides, about how many men and what troops where an owned
  book says so, where each comes from, and how many days ahead it sets out. A side a book gives no number for has none: it is then "an army", and the DM picks. Each army is a band with the event's id. It leaves in time to arrive on the day.
- **The result** is the event's own. Whatever the party did is already the timeline's: when an army bound to an event is broken, or has lost half its men, code asks the DM to use `world weaken` or `world avert`, which carry it on (#45). Code does not decide that by itself.
  Afterwards the losers' scattered men fill the pools.
- **What an army is near a town:** the DM's line says so; a market mark for food is offered; camp followers and sutlers are there to be played (Up in Arms, "Camp Follower").
- **Recruiting** (decision 19). An army or a mercenary band in `recruiting` within a day of a town: its recruiters are in it. Levies only between sowing and harvest. The band grows by a hidden roll. What they offer a character (a coin, an oath, the wage of the
  career's Status) is the DM's scene; the player answers. A character who signs on is on the band's record (`sworn`), paid by it; leaving without leave drops its feelings by 2 and makes them a wanted deserter, an NPC card's or the law's business.
- **Pay** (the book's "The Cost of War"): full, half (-10 to its Power Tests) or none (-20, gone after 2 days unless its leader's Leadership Test holds it that many days more). Armies are paid while nothing says otherwise. Winter, a lost paymaster or the DM's word changes it.
- **Sieges.** A besieging army and its town each have food in days: the town's by size and season (ours: a village 10, a town 60, a city 120, half as much again after harvest, half before), the army's own stores filled by foraging, less each week it stays. Each week:
  both eat, mood is reckoned on both sides, the besiegers may try an assault (five Battle Rounds, with the walls' marks in Power). It ends by hunger, breach, relief, lost heart or winter. The town is shut: nobody walks in or out but by a scene. A siege of the
  timeline holds until its book's end.
- **Battles without the party,** the large ones: as Build 1's, with the leaders' Plan Tests and the events table.

## Build 4: the big battle

**First, before any other code, two looks on the PC** (read only, or in a sandbox scene made for it):

1. **The count** (decision 15). A sandbox map with 50, 100, 200 and 400 plain tokens, moved in blocks: frames a second, seconds to open the map, seconds for a move, in Dustin's window and, on an evening Sable is online, in Sable's (the client measures itself and
   sends the numbers). Smooth is 20 frames or more and a move under 2 seconds. The cap goes in the data. If it comes out under 100, tell Dustin and show him. Prime Performance (`fvtt-perf-optim`) is vetted only then.
2. **The module's own tool.** Archives II adds a Mass Combat switch to a scene, an army window to tokens, tiles and drawings, and a Power Test button. Read its code. If a call can set and read an army's Power and roll its Test, code uses it, so what the
   table sees is the system's own. If it only works by hand, our record holds the Power and the module's tool stays off.

**The battle's record,** on the scene: `malus-narrator.battle {sides: [{band?, name, start, now, men, tokens}], round, of, plan, marks, scenes, log}`.

    battle {op: "start", sides, rounds: 1 to 5, scene?}     battle {op: "prepare", pc, what, sl}     battle {op: "scene", kind, pcs, side}
    battle {op: "result", ...}     battle {op: "power"}     battle {op: "end"}     battle {op: "status"}

- **Before it.** Up to three Endeavours a character (Scout, Muster, Infiltrate, Sabotage, Inspiring Speech, Plan, or one the DM makes by the book's advice), played as scenes or rolled, by the time there is. `prepare` books what each is worth.
- **Power** for bands comes from their records, the book's marks and decision 24's numbers; for a book's battle, from the book. Brought down together to 100, as the book does. More than two sides: each picks one foe a Battle Round.
- **A Battle Round:** the DM's guide line shows the field and offers two or three scenes, one of them not a fight; every character gets one. Then `battle power` rolls both Power Tests at once, in the open or hidden as the DM's other rolls are, and takes the Power off.
  Then the regroup: the book's Endurance and Heal Tests, a quarter of an hour on the clock, the next Round.
- **Scenes.** The book's seven and its examples are data (`battle-scenes.json`: kind, Rounds, what it is worth). A scene that is a fight is a normal fight of ours, with foes sized by feel out of the crowd in front of them; it ends when its Rounds are up.
  Code counts hits and kills off the fight's own records for a Charge or a Let it Rain. A Test scene is a test ask. Nothing lifts a side above its starting Power.
- **The crowd.** Tokens flagged `malus-narrator.extra`: one shared actor a kind, no sight, no light, no bars, no tracker, never a target the fight code counts as Engaged or outnumbering. Code places them in blocks of ten to twenty, moves the blocks between
  Battle Rounds, and lays down as many as the Power lost is of the start. Foes near the characters are changed into real ones when a scene begins, and back when it ends, with their Wounds kept.
- **A spell or a Blast into the crowd:** each extra it covers counts as a hit, and as a kill when its Damage beats that actor's Wounds, 10 Power at the most.
- **The fallen stay** (#189). On a battle map the cap of thirty marks rises to what the count allows; the rest are heaps, told in words.
- **Walls and war machines:** the book's table for doors, gates and walls goes on the wall's own flag; the ten machines are items in the module, fired with Ranged (War Machine) and the Blast code there is.
- **The end.** Highest Power wins. Decision 24's losses go to the bands, the losers march, scatter or are taken. `world weaken` or `avert` is asked about when it was an event. Losing may leave a character an Animosity, by the book only if the player wants it.
- **What it looks like for the party's side:** by our own trial of the Power Tests (20,000 battles of three Battle Rounds), a side 20 Power behind never wins by itself, and it is an even fight when the characters take off about 8 a Battle Round, some three kills. The DM
  says the odds in words before they commit (full lethality with warning).
- **The DM's guide:** `dm-kit/guide/fights/battles.md`. The Archives II digest's "optional, OFF" becomes ON, and `table-rules.md` gets the table rules above.

## Build 5: the players' own warband

- **A band like the others,** with `own: true`: it marches, camps, eats, has a mood, and appears on the travel map as the party's own mark, with them or apart.
- **Raising it.** Hired where hirelings are (`place`, `hire`), by the same wages. The rank and file are one ledger line a kind ("12 mercenaries"), not twelve; up to three who matter get names, quirks and cards. A licence to recruit comes from the local ruler (Up in Arms
  p. 43): its price is the DM's, logged. Without one, armed men in number draw the law: the wardens' feelings fall. Prisoners and deserters may be hired.
- **The captain** is one player character, chosen by the players (`band {op: "captain", pc}`), and can be changed by them. The captain's player says the orders; the DM plays the men by the hirelings' rules (Leadership where the book asks for it).
- **Pay** is one pay card a payday, pressed by whoever pays. Half and none work as in Build 3. They grumble, slip away and desert by the same mood as everyone else. The players see its mood in words, and its numbers, food and pay, on one page they can open.
- **Up to about twenty** at first. Above that the answer says why not yet.
- **In a fight** the DM brings as many as fit, in the group turn there is (`group-turn.js`). **In a battle** they are on their side's Power by decision 24 and may be the men around the characters in a scene.
- **A home for it** is not here: a Criminal Gang's lair or a Knightly Order's chapterhouse is a business (#228).

## Out of scope

Skaven, cults and the undead as bands; caravans; ships and fleets; taxes and ruling land; a strategy game where a player moves armies on the map; more than one warband; loot tables for battlefields; diplomacy between sides by code; an AI that plans for bands; the
book's psychological disorders; a mass battle with every soldier's own dice.

## What it touches

- **Shared, one build at a time:** `dm-helper.js` (the `band` and `battle` actions, one call in `runDays`, the travel check), `do.js`, `do.json`, `do_lines.py`, `pages.py`, a row of `dm-kit/CLAUDE.md`, `guide/parts.json`, both `table-rules.md` files (`dm-kit/`, `rules-clerk/`), `sandbox.js` and
  `sandbox/check.json`, `narrator.js`, `tools/deploy-map.json`.
- Build 1: new `bands-engine.js`, `bands.js`, `bands.json`; `ship-engine.js` is read, not changed; `guide/records/bands.md`, `procedures/travel.md`.
- Build 2: new `bands-map.js`; `travel.js` (one call in `sync`), `party-map.js` read only, `shop.js`'s mark (#215 Build 1 must be on main), `guide/records/bands.md`.
- Build 3: new `armies.json`; `bands*.js`, `world.js` (a read of an event's day and place); `guide/records/armies.md`.
- Build 4: new `battle.js`, `battle-engine.js`, `battle-crowd.js`, `battle-scenes.json`; `scene-maker.js` (blocks of tokens), `npc.js`, `engaged.js`, `area.js`, `fight-blast.js`, `marks.js`, `panel.js` (one line each, to know an extra); `guide/fights/battles.md`.
- Build 5: `bands*.js`, the `wages` and `hire` actions, a page for the players, `guide/hirelings/warband.md`.
- World data: bands live on the helper journals and scenes only. A build that must change the world uses a world change file.

## How to check it worked

Cloud, every build: node tests on the pure engine with dice handed in; a year of days for twelve bands in under a second; the same seed gives the same year.

- Build 1: no band without a cause; never more than twelve near; a far band stands still and is settled once; none marches in winter; a hungry one forages; 40% and one man less; the pool at nine and at ten; the week's mood against `ship-days`' own numbers; Power 50
  against 50, 60 against 40 and the book's own worked example; twice, four times and not quite twice as many; the dead after a win and after a loss; rows 10, 5, 6 with a band near, 11 miles off and with none; no hunter before two signs; a raid's line to the DM and no other reader.
- Build 2: a mark's words at each size and age, gone after thirty days; moved by news; nothing drawn for a band nobody has heard of; pressure never over 2; feelings at each step.
- Build 3: every entry of `armies.json` has an event that exists, a source, and time enough to walk there; an army arrives on the day; an averted event's army turns home; no pay on day 2 and day 3; a siege by each of its five ends.
- Build 4: each Endeavour's worth; each scene's; nothing above the start; three sides; a tie; tokens laid down for 10, 50 and 100% of Power; an extra is never Engaged, targeted or counted; a Fireball into twenty takes 10.
- Build 5: wages for a mixed troop; twenty and twenty-one; half pay, none; a captain changed.

PC, sandbox, silent, world backed up first:

1. Build 1: thirty days by `pass`: bands moved, the DM's lines are few and no player's window holds any of it. A set 10 on the travel check brings a real band; five of them are cast, three die, the band is three smaller and the next day it still is. One real DM turn: the
   DM names the band and keeps it. The reset puts the sandbox's bands back.
2. Build 2: a traveller's tale puts a mark on the map in a player's window, and the Gamemaster window shows the same and no more. The lair is made once and is the same the second time. One real DM turn for a prisoner and a ransom.
3. Build 3: a made-up war in the sandbox's own timeline: the army is seen on the road, arrives, loses, and deserters turn up within the month. One real DM turn with a recruiter: the player is asked, not told.
4. Build 4: the two looks first. Then a battle of three Battle Rounds with the stand-in players, 100 a side or the cap: every character has a scene each Round, the crowd thins by the right number, the bodies stay, the Power adds up. Time it: a battle should take an evening's
   hour, not the evening.
5. Build 5: twelve men hired with one card, a week's pay, a week without, two gone; the DM gives no order of its own.

**Owed by Dustin after each:** his own look, in `project-files/playtest/sandbox-night.md`. Sable's few minutes online for Build 4's count.

**Watch list** (a real table): are there too many bands for a quiet road; does the DM bring one up when it does not matter; does the land feel punished rather than alive; is a battle too long for the characters who do not fight; does a warband take the light off the characters;
does twenty at once slow a fight down.
