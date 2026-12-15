When: a PC might notice something hidden that they are not looking for (with `notice`).

**The unseen roll (tests by code #90; Core pp. 140, 145).** A PC's own Perception or Intuition, rolled
by Foundry's dice with their real numbers and whispered to the hidden login alone: no player sees a die.

    execute-macro {macroId: "DM Helper", args: {action: "notice", who: "everyone", test: "Perception", difficulty: "hard", why: "the tripwire", cost: false}}

- `who`: one PC, several (`"Miri and Lambert"`), or `everyone` (each PC in the game with a token on the
  players' map). One call, one answer with each result.
- `test`: Perception or Intuition, or a talent whose text says the GM rolls (Sixth Sense, Nose for
  Trouble: Intuition, only for a PC who has it). Anything else is refused: ask for it in the open.
- `cost: false` is yours to state, and honest only when failing costs nothing but not noticing: no
  damage, no Condition, no Corruption, nothing lost. A trap that springs on a failure is an open test.
- Use it when a player asking to roll would itself give the secret away: the ambush in the trees, the
  lie in a calm voice, the tripwire. When the PC is already searching, it is their open test.
- Tell each only what their PC notices, whispered if the others would not. A failure notices nothing
  and is never said to be a roll. No Fortune and no reroll: the player does not know it happened.
- A PC whose player is away is not rolled. The action log keeps every unseen roll.
