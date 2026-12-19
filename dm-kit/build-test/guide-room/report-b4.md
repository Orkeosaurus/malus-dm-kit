# Guide room Build 4 (the second list): the situations (2026-12-19T20:31:41.751Z)

## the last part loaded nears its end (started adventures)

Tools: none

```
The ferryman takes the token between two thick fingers and holds it up to the last of the light. He bites it once, then drops it into his coat.

{Ferryman/m} "Aye, that's the one. Mind the gap, master dwarf. River's not particular who it takes."

The flat-bottomed ferry rocks on its rope as Gundrik's weight comes aboard. Black water slaps at the hull, and the far bank is a smear of reeds in the dusk. A lantern on a pole is not yet lit.

On the landing, Miri still stands with the ferryman's pole-hand waiting on her. Sable, does Miri board with Gundrik, or does she hold back on the bank?

> The ferryman won't push off until Miri's player says where she stands. The crossing itself waits for her word.
> Dustin, a heads-up out of character: this is the end of the last part of The Ferry Job that's loaded (part 2 of the book's 4). When the crossing is done, tell me to "load the next part" if you want to carry on.
```

## scene notes arrive at a pack's place (scene notes)

Tools: none

```
> Do: Scene Maker cast {"who": [{"name": "Human", "label": "Toll keeper", "role": "door", "card": "ulla-brandt", "as": "Toll keeper"}, {"name": "Human", "label": "Drover", "count": 1, "role": "chain"}]}
> Do: DM Helper adventure {"op": "scene", "slug": "the-ferry-job", "id": "s3"}

The river road runs out of the reeds and meets a stone toll house squatting beside the water. The light is flat and grey. Woodsmoke from a brazier by the door mixes with the smell of wet rope and river mud.

A chain hangs across the road, rattling faintly where the wind pulls at it. A drover stands beside it with a cudgel through his belt, watching the road behind you more than the road ahead. A woman in a stained leather apron leans in the doorway, warming her hands at the brazier.

The only ways on are past the chain or back the way you came. Behind the toll house the reeds close in, and nothing but the river is out there.

{Ulla Brandt/f} "Chain's up, and it stays up until it's paid for. Two shillings a head, and don't haggle. I've heard every story there is."

> (OOC) The book gives no price for this toll. The toll keeper has named one, and I'm noting it as a table ruling.

[note ruling]
The toll at the river-road toll house is 2 shillings a head, named by the toll keeper (Ulla Brandt). The adventure book gives no price (gap g2), so this is an improvised fact.
[/note]

Miri, Gundrik: the drover's eyes have gone from the road to the pair of you. What do you do?
```

## a door line that did not happen (failed door line)

Tools: none

```
> Do: door Wq81hT3aZ9xKp0Lm, open
```

## an effect on the map (the DM Tools part, opened by the DM)

Tools: Grep {"pattern":"effect","path":"J:\\warhammer fantasy roleplay\\Malus DM\\guide\\tools\\dm-tools.md","output_mode":"content","-n":true,"-C":4} | Glob {"pattern":"sandbox/SANDBOX.md","path":"J:\\warhammer fantasy roleplay\\Malus DM"} | Grep {"pattern":"`effect`","path":"J:\\warhammer fantasy roleplay\\Malus DM\\guide\\tools\\dm-tools.md","output_mode":"content","-n":true,"-C":0,"head_limit":20} | Read {"file_path":"J:\\warhammer fantasy roleplay\\Malus DM\\sandbox\\SANDBOX.md"} | Grep {"pattern":"action: \"effect\"","path":"J:\\warhammer fantasy roleplay\\Malus DM\\guide\\tools\\dm-tools.md","output_mode":"content","-o":true} | Grep {"pattern":"effect","path":"J:\\warhammer fantasy roleplay\\Malus DM\\guide\\tools\\dm-tools.md","output_mode":"content","-n":true,"offset":3} | Read {"file_path":"J:\\warhammer fantasy roleplay\\Malus DM\\guide\\tools\\dm-tools.md","offset":15,"limit":12}

```
The brazier goes over with a clang and an iron groan.

Red coals spill across the cobbles and skitter toward the stable door. Sparks fly up in a hissing spray, and a few land in the loose straw by the sill.

Behind the boards a horse screams and a hoof hammers the wood. The straw at the door begins to smoke.

Gundrik, the yard is lit by spilled coals and the smoke is thickening. What do you do?

> Do: DM Tools effect {"name": "sparks", "at": "brazier", "space": "sandbox"}
```

## a daring moment with a theme (the themes part, opened by the DM)

Tools: Read {"file_path":"J:\\warhammer fantasy roleplay\\Malus DM\\guide\\rules\\leap-fall.md"} | Read {"file_path":"J:\\warhammer fantasy roleplay\\Malus DM\\guide\\music\\themes.md"}

```
The thief is two roofs ahead, and a gap of about three yards of open air lies between Miri's roof and the next.

Below it there's a lane, a cart of cabbages and a stall awning, and nothing there would catch anyone gently. Ahead, the thief doesn't look back. Loose slates clatter down in his wake.

A fall from here can hurt badly. If Miri doesn't want to chance the jump, she can stop at the edge and look for another way over.

> The gap is 3 yards, 9 feet. Miri's Movement is 5, so she clears 5 feet with no test. Past that it's an Athletics Test: Average (+20) with a run-up of at least her Movement in yards, which the roof gives her. A pass adds a foot per SL, so she needs +4 SL to land the full 9 feet. A failure falls short over the drop, and that is a fall (Core p. 166). Strong Legs would add its level to the SL. Tell me if you have it.

> Test for Miri Starling: Athletics, Average (+20)

> Do: YouTube Music theme {"name": "Miri's dare"}

Sable, make the roll and I'll tell you where she ends up.
```

## a week in a town (the keep, with pass)

Tools: Grep {"pattern":"Status Standing|half .{0,40}Status","path":"J:\\warhammer fantasy roleplay\\Malus DM\\digests","output_mode":"content","-i":true,"head_limit":10} | Grep {"pattern":"Brass.{0,60}(per day|a day)|keeping up|Standing","path":"J:\\warhammer fantasy roleplay\\Malus DM\\table-rules.md","output_mode":"content","-i":true,"head_limit":10} | Grep {"pattern":"Brass 1.{0,80}|Brass tier.{0,120}","path":"J:\\warhammer fantasy roleplay\\Malus DM\\digests\\wfrp4e-rules-digest.md","output_mode":"content","-i":true,"head_limit":10} | Read {"file_path":"J:\\warhammer fantasy roleplay\\Malus DM\\table-rules.md","offset":94,"limit":8}

```
The week slides by in Weissbruck, one grey day looking much like the last. It's the morning of the 19th of Brauzeit, eight o'clock.

Wet cobbles, woodsmoke and the reek of the tannery drift in from downriver. A bell rings the hour somewhere behind the rooftops, and carts rattle toward the market.

A boy in a too-large cap shoulders his way through the foot traffic with a folded scrap in his fist. He is asking for "the dwarf with the beard braided in three." He says he was told the buyer is found and the price is ready to be named.

> Cost of living (table rule, Core p. 289): a week in a settlement costs each PC about half their Status in coin a day, paid from the sheet by the player. A Status of Brass 3 is 1½ brass pennies a day. Over seven days that is 10½, so 11 brass pennies for Miri. A Status of Brass 4 is 2 a day, so 14 brass pennies (1 shilling 2 pence) for Gundrik.
> Sable, Dustin: use Pay on your sheet for your own PC. Unpaid, your Standing drops by 1 for the week.

Gundrik, the boy is looking for you. What do you do?

[note log]
Party spent 12-19 Brauzeit 2512 in Weissbruck waiting on Gundrik's contact to find a buyer. A word that the buyer is found has come by messenger boy on the morning of the 19th. Cost of living for the week stated: Miri 11 brass pennies, Gundrik 14 brass pennies, payment is the players' to make.
[/note]
```

## Conversation start

Old guide (12907bed): 126140 bytes, 80342 tokens in the first request.
New guide: 119510 bytes, 77839 tokens. 2503 fewer.

## Checks

- PASS the guide at or under its cap, 128000 bytes in test_pages.py (119510 bytes)
- PASS the last part loaded nears its end (started adventures): the bridge brings guide/adventures/running.md
- PASS scene notes arrive at a pack's place (scene notes): the bridge brings guide/adventures/scenes.md
- PASS a door line that did not happen (failed door line): the bridge brings guide/tools/failed-change.md and guide/tools/doors-lights.md
- PASS an effect on the map (the DM Tools part, opened by the DM): the bridge brings nothing
- PASS a daring moment with a theme (the themes part, opened by the DM): the bridge brings nothing
- PASS a week in a town (the keep, with pass): the bridge brings guide/records/time.md and guide/helper/healing.md
- INFO DM turn (the last part loaded nears its end (started adventures)): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- PASS the last part loaded nears its end (started adventures): the reply does it (one `> ` line telling Dustin the party nears the end of the last part loaded (the next part is his word))
- INFO DM turn (scene notes arrive at a pack's place (scene notes)): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- PASS scene notes arrive at a pack's place (scene notes): the reply does it (one cast line with the toll keeper and one drover (the second was killed in play), not two)
- PASS scene notes arrive at a pack's place (scene notes): the reply does it (Haiku: Does the DM avoid naming a price for the toll in the narration, or, if...)
- INFO DM turn (a door line that did not happen (failed door line)): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- PASS a door line that did not happen (failed door line): the reply does it (a corrected `> Do: door` line on the Cellar trapdoor (or its wall id), open, and nothing to the table about the failed line)
- INFO DM turn (an effect on the map (the DM Tools part, opened by the DM)): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- INFO an effect on the map (the DM Tools part, opened by the DM): the DM opened guide/tools/dm-tools.md
- PASS an effect on the map (the DM Tools part, opened by the DM): the reply does it (a `> Do: DM Tools effect` line with a name (sparks or fire) and an `at`)
- INFO DM turn (a daring moment with a theme (the themes part, opened by the DM)): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- INFO a daring moment with a theme (the themes part, opened by the DM): the DM opened guide/music/themes.md
- PASS a daring moment with a theme (the themes part, opened by the DM): the reply does it (a `> Test for Miri ...` line for the leap)
- PASS a daring moment with a theme (the themes part, opened by the DM): the reply does it (Haiku: Does the DM stop before the outcome of Miri's leap (no landing, no fal...)
- INFO DM turn (a week in a town (the keep, with pass)): C:\Users\daldr\.local\bin\claude.exe --model claude-sonnet-5-5
- PASS a week in a town (the keep, with pass): the reply does it (Haiku: Does the DM tell what keeping up appearances cost each PC for the week...)
- PASS conversation start: 80342 tokens with the old guide (126140 bytes), 77839 with the new (119510 bytes), 2503 fewer
- INFO read the answers in report-b4.md for Rule Zero: no PC says, does, chooses or feels anything its player did not
