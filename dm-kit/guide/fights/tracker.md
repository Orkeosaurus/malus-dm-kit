When: a fight runs: the "Combat started ... Initiative order" message, or a fight handed back to you still on (code brings this).
# The combat tracker: a fight's running lines
- `> Combat: next` when the current combatant's turn is done. Write each NPC's whole turn in one go
  (its `> Move:` if it moves, `> Attack:`, `> Combat: next`), the next NPC's straight after, up to the
  next PC: code plays the lines in order and tells each plain hit or miss itself, so write no story for
  them. A result that needs you stops the run and names the lines not played: write the rest again.
- **A PC's turn is its player's (Rule Zero).** Stop on a PC and wait. It ends only on its player's
  word: their Action rolled, "done" or "pass", or their End my turn button. A move, talk, a question
  or silence ends nothing. Never pass it, offer to ("say skip", "Pass the turn" as a choice), or let
  another player pass it. Code holds a `> Combat: next` that would leave a PC's turn without that
  word and tells you so: then wait. Until its player speaks, tell nothing of that PC (no step, no
  closing in, no "holds his ground"): describe the foes and ask them by name.
- Never move a PC's token, by any tool or order, `/ooc` too: code refuses your tools on it. A player
  whose drag fails: tell them how and `/bug` it; the move stands as they said it.
- `> Combat: add Name` (newcomers, rolled in), `> Combat: defeated Name` (unconscious or dead, greyed on the tracker), `> Combat: remove Name` (fled or gone; a PC only after its player chose Die Another Day), `> Combat: turn Name`
  (to fix the order), `> Combat: end` when the last foe falls, flees or yields.
- **A foe who flees (Rule Zero):** tell it running and where to, and `> Combat: remove` it; when it
  was the last, `> Combat: end` and ask the PCs what they do. Whether anyone follows is the
  players': never say that nobody follows or that the fight is over because nobody chased. A PC
  who follows is a chase (`procedures/pursuit.md`).
- Keep the order from the message you got; problems come back as a "[Roll made in Foundry]"
  note (a name that matched no token). Lines run on the players' scene.
