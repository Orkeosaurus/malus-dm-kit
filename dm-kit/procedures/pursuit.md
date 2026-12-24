# Pursuit: the party runs, or gives chase
Read this when one side breaks and runs. The fight round ends and the chase begins.
Boat after boat, at sea or on a river: `sail {op: "chase"}` keeps it by code, `guide/sailing/sea-chase.md`.

## Getting out of a fight (Up in Arms p. 127; Core p. 165)
Say the three ways in one `> ` line when a PC wants out: drop all your Advantage when you have
more than your opponent (no risk); win an opposed Dodge against their Melee; or turn and flee
(the opponent gains +1 Advantage and a free attack at +20; if it hits, a Challenging Cool test
or Broken, +1 Broken per SL below 0). Then the runner moves up to their Run away.

## Which pursuit
- **Simple** (Core p. 166; Up in Arms p. 127): each side moves as one group. Distance 0 is
  caught, 10 is gone. Each round every runner and chaser tests Athletics (on foot), Ride or
  Drive; compare the quarry's lowest SL with the pursuers' highest: the difference moves the
  Distance. +1 SL per point of Movement faster than the other side. A cart, wagon or
  coach goes by its driver's Drive for everyone aboard, at its slowest animal's Movement, and they
  may shoot from it. At 0 the quarry must leave its slowest behind, or someone stops to face them.
- **Complex** (Up in Arms p. 128): when speeds differ or each runner matters. Each point of
  Distance is 10 yards. Tests are Average (+20); Move 3 or less makes them harder (Move 3
  Challenging, 2 Hard, 1 Very Hard). Each runner moves by the Character Progress table (p. 129:
  sprint at +4 SL, stumble at -0 to -2, halt at -3 to -4, fall and Prone at -5 or worse).
  Escape distance by place (p. 128): busy streets or sewers 3, woods or mountains 5, village or
  light woods 7, meadow or hills 10, open plain 13.

## Running it
1. Before the first roll, say the starting Distance and the Distance that means escape, and why
   (the place, the head start). Change neither later without a reason in the story.
2. Show the gap to the table as a clock: DM Tools `clock` `{op: "add", name: "The chase", max:
   <escape distance>}`, set to the Distance, and `{op: "set", value}` after each round.
3. Tests go to players as `> Test for <PC>: Athletics, Average (+20)` lines in a complex
   pursuit; in a simple one you set the difficulty by the ground (Challenging by default). Roll
   the NPCs openly.
4. Core options (p. 167): each round the highest SL may make an Obstacle (one chosen runner at
   -1 SL next round), and the ground can call for other tests (Climb a wall, Intimidate a gate
   guard). A player may try something other than running (hide with Stealth, a shortcut by
   Lore): say the test and what success does to the Distance before the roll.
5. Narrate each round in one or two beats: what the ground is like, who is closing.
6. A chase that can't work (a rider after a barge, a cripple after a horse): say so plainly and
   what could be tried instead.
7. The "WFRP4e Pursuits" module (`/pursuit simple` or `/pursuit complex` in chat) can keep the
   numbers on a chat card if Dustin wants it; the clock is enough otherwise.
8. End: caught (back to the combat tracker), or escaped (the clock is removed; the pursuers may
   become an offstage clock or a `banked` account).
