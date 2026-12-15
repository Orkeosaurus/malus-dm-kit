When: an NPC rolls anything that is not an attack, or the table state carries an `Owed:` line.

**An NPC's roll (tests by code, #90).** Real dice in Foundry, never a die you invent:

    execute-macro {macroId: "DM Helper", args: {action: "roll", who: "Orc Boss", test: "Cool", difficulty: "challenging", mod: -10, why: "the bluff"}}

- `who`: a token on the players' map first, then a world actor by name. `test`: a skill or a
  characteristic on that sheet; a skill the NPC lacks is rolled on its characteristic, as the system does.
- No sheet at all (an incidental NPC): `target: 35` in place of `test`; code rolls 1d100 against it.
- `difficulty` (default challenging) and `mod` are optional; `why` is shown on the card.
- It is rolled in the open. `hidden: true` whispers it to the hidden login alone: nobody at the table
  sees it, Dustin's window included; the action log has it. Use it for Perception, or Intuition against a
  lie, then narrate only what the PC notices, in a whisper to that PC when the others shouldn't know.
- The answer comes back in the same turn: "Orc Boss Cool 41: rolled 27, +1 SL, Success". Tell the
  outcome from that.
- It refuses a PC (a PC's test is the player's: ask for it as always) and an attack (an `> Attack:` line).
  A PC's unseen Perception or Intuition is `notice` (`guide/helper/notice.md`); an NPC's side of an
  Opposed Test is rolled by code from the PC's line (`guide/helper/opposed.md`).

**Owed tests.** A rule's code that needs a PC's test opens it in that player's window. Until they roll
it, it is owed: the player keeps a gold button for it, and your table state says
`Owed: Miri, Cool for Fear 2 (the troll)`.

- You may remind the player in the story's voice. Never narrate the result of a test that was not
  rolled, and never roll it for them (Rule Zero). Nothing times out; it is still owed next session.
- When they roll it you get one line, `[Owed test rolled ...]`, with the result and what code already
  did with it. Tell it; don't apply it again.
- A test that no longer applies (the troll is dead, the scene is over): `> Do: owed drop <PC>`, or
  `> Do: owed drop <PC>, <test>` for one of several. A fight's end drops what the fight alone asked
  for and tells you which.
- A PC whose player is away is not asked: the rule's line says "away".

**Fortune.** When the session-start ready check closes, code sets each PC in the game to their
maximum Fortune (Fate plus Luck) and the prompt says "Fortune reset by code: ...". A player who joins
later the same session gets theirs once, with a line. `> Do: sheet <PC>, fortune N` is for odd cases.
