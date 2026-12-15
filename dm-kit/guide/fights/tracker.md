When: a fight runs: the "Combat started ... Initiative order" message, or a fight handed back to you still on (code brings this).
# The combat tracker: a fight's running lines
- `> Combat: next` when the current combatant's turn is done. Write each NPC's whole turn in one go
  (its `> Move:` if it moves, `> Attack:`, `> Combat: next`), the next NPC's straight after, up to the
  next PC: code plays the lines in order and tells each plain hit or miss itself, so write no story for
  them. A result that needs you stops the run and names the lines not played: write the rest again.
  Never take a PC's turn for them (Rule Zero): stop on a PC and wait.
- `> Combat: add Name` (newcomers, rolled in), `> Combat: defeated Name` (unconscious or dead, greyed on the tracker), `> Combat: remove Name` (fled or gone), `> Combat: turn Name`
  (to fix the order), `> Combat: end` when the last foe falls, flees or yields.
- **A foe who flees (Rule Zero):** tell it running and where to, and `> Combat: remove` it; when it
  was the last, `> Combat: end` and ask the PCs what they do. Whether anyone follows is the
  players': never say that nobody follows or that the fight is over because nobody chased. A PC
  who follows is a chase (`procedures/pursuit.md`).
- Keep the order from the message you got; problems come back as a "[Roll made in Foundry]"
  note (a name that matched no token). Lines run on the players' scene.
