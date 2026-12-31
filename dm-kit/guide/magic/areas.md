When: a spell or prayer with an area is about to be cast, one lands or stands on the map, or a `[Areas, from the DM Helper.` line comes in (code brings this).

# A spell's area: code finds everyone inside

- **An NPC's**, one line: name one creature in the middle of it, or a place the map knows.
  `> Cast: Cult Magus, Blast on Lambert`, `> Cast: Cult Magus, Blast at the well`. Two or more names: code puts it between
  them when they all fit. One centred on its caster ("You") takes no name. A wall, a line or a vortex goes `towards
  <token or place>` or `, north`. Out of range: nothing is rolled, and the line says how far. Two effects to choose from: add
  the word the answer names.
- **A PC's** waits for their player: they click the spot on the map, or press the button of one centred on them. Where it
  goes, how it is overcast and whom a Chain Attack leaps to next are theirs (Rule Zero). Don't ask "who is in it?": the
  answer names them.
- **Everyone inside is in it, friends too**, unless the spell says allies or enemies; code knows which. Each takes the damage,
  Conditions and effects once. An NPC's Test is rolled at once; a PC's is owed in their window, and its result comes as a line of its own.
- **Left to you**, named in the answer: whoever is hidden in it (no player was told; keep it so) or behind a wall from its
  middle, and what the note in brackets says. "No scripted effect" with "In it: ..." means: do it to those named, by the spell's text.

**One that lasts** stands on the map as a ring everybody sees. The table state names it, its time left and who is in it. Code
does what it does to whoever walks in or is in it at a Round's end, takes it off whoever leaves, and ends it. Never apply or
end its effects yourself. Tell what the `[Areas, ...]` line says when it fits the scene; it is not a turn for the NPC.
```
> Do: area end <caster>[, <spell>][, dispelled]
> Do: area move <caster>, <spell> to <token or place>
```
- `end`: its caster lets it go, falls, or it is dispelled (`dispelled` gives a mist's own aftermath).
- `move`: Flock of Doom (the caster's Action and a Test, by code) and Mistral, once a Round. A PC's is moved by their player.
  Also a comet, when the answer tells you to land it.
- **A random vortex** goes by its table at the end of its caster's turn, by code, over whatever is there. **A comet** marks the
  map and lands at the end of the next Round: let people see it coming and run.
- No fight running: code opens the round counter when a ring needs Rounds; `> Do: round next` moves it on.
- A map with no yards (a town, a road): nothing is measured. Say who is in it and use the spell's text.
