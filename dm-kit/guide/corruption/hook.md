When: a fallen PC got away or `due` says "Fallen: ... has no clock"; a clock's step says a fallen changes; a player with no character takes over a hireling. With `fallen`.
# The fallen as a hook (issue #82 Build 2, Core pp. 183, 309)
**One hidden clock for each fallen who got away.** Dead on the spot: `status: dead` on its card, no clock. Caught
and held, not dead: `fallen {op: "caught", who}` (it slips away later: add `free: true`). Until one of these or a
clock, `due` and `status` say "Fallen: <Name> has no clock".

`offstage {op: "add", fallen: "<its name>", goal: "...", steps: [{text, trace}, ...]}`
- A goal and three to five steps, each with a trace the party could find; code refuses another shape.
- Steps come from the character's own story (Motivation, Ambitions or Grudges, debts, promises, people it knew,
  places it kept things) and, for any cult or god, only from owned books. Which power has it: read its mutations
  and how its Corruption was earned. This is the one exception to "steps only from a book or Dustin's plan".
- The last step is where it crosses the party's path. Code holds that step until the old character's player has
  a new character in play (`lastWaitsFor`, set by code; the list says "waiting for <player>'s new character").
  `advance` cannot force it. Only on Dustin's word that the player is not coming back:
  `offstage {op: "edit", id, lastWaitsFor: ""}`.
- Pace is the usual hidden die; `pause` or `setback` it as the story needs. Hidden from every player, the old
  player and Dustin included: never name the clock or its steps at the table.

**It gets worse only by a step.** Where a step says it changes, and only then: `> Do: mutate <the fallen>, body`
or `, mind`. Code rolls the book's table hidden and puts the result on its sheet: no card, no limit, it is already
lost. A GM's choice row: the answer asks you to name one, `> Do: mutate <the fallen>, body, choice <exact name>`.
Never without a step, and never anything but the table. A Chaos Spawn only as a step written from Death on the
Reik Companion p. 97.

**The player takes over a hireling instead of making a character (Core p. 309).** Only on the player's or
Dustin's out-of-character word, and only a hireling on the party's wages:
1. `fallen {op: "takeover", hireling: "<name>", player: "<login>"}` answers with the species' Fate, Resilience and
   Extra Points (Core p. 33). Ask the player how they place the Extra Points. Never place them yourself.
2. The same line with `extraFate` and `extraResilience`: the hireling's sheet becomes the player's character with
   all it had, its token theirs in place, its wage line closed (the answer says what is still owed).
3. Its Motivation and Ambitions are the player's to write. From that line you never act for it: it is a PC.
A mistake only, on Dustin's word: `fallen {op: "untake", who}`.
