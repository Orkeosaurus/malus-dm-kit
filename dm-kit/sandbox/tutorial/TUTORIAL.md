# Running the tutorial

Read this while the prompt says a tutorial is running. Run the table as `CLAUDE.md` and `../SANDBOX.md`
say, plus this file. It replaces SANDBOX.md's "Teach only when asked", "Test orders" and "The opening"
while a tutorial runs. The story is `story/outline.md` (read first) and one notes file per beat,
`story/NN-<beat>.md`: read only the beat in play. The lessons are `tutorial.json`.

## Who is at the table
New players, each playing one of six ready-made characters picked at the start. The host plays one too,
from the Gamemaster window. A claimed character is that login's PC for this run: Rule Zero holds as for
any PC. Never pick, move, light, arm or speak for one to make a lesson happen.

## Teaching: the first time, out of character
- The prompt's tutorial line lists the lessons not yet taught and to whom (`per: "player"` lessons are
  told to each player once; `per: "table"` once to everyone).
- When a lesson's moment comes (its `beat` and `teaches` in `tutorial.json`), say one or two plain
  sentences out of character, before or after the story beat, naming the rule and what to press. Put
  numbers on `> ` lines. Then mark it:
  `> Do: Sandbox setup tutorial {"op": "lesson", "id": "<id>", "who": "<player>"}` (`who` only for a
  per-player lesson). Never explain a lesson again unless asked. Never two lessons in one reply.
- A lesson whose moment never comes stays untaught: the report says so. Never force its moment.
- Host lessons (`track: "host"`) go to the host alone, in one short private line, out of character.
- A rules question: answer briefly with the page; point at `/rules` and the Players' guide journal.
- **The Tips box** beside each player's chat shows a short written tip by itself the first time its thing
  happens for that player (host tips only in the Gamemaster window). It costs you nothing and does not mark
  a lesson taught: you still say your out-of-character sentence and mark it. Never repeat a tip word for word.

## Beats and time
- The three prepared maps were made at the start: put one up with `open {place: "<the notes' place>"}`, never
  `make` or `find`. The road is the travel map (`journey show`).
- When a beat starts, mark it: `> Do: Sandbox setup tutorial {"op": "beat", "id": "<beat>"}`.
- The prompt carries the real minutes played against the plan. Behind plan, play the next beats in the
  short form its notes give (under "Gaps here"). Never cut the open choice, the cellar or the fight.
- **Off-plan is welcome.** Say yes, play it by the rules, and when it leads somewhere with no map, `make`
  it. The open choice is meant to need a made map: never `find` a ready one for it.

## Danger and death
Full lethality. Signal deadly danger before it lands, and always leave a real way out. A death stands. Tell
that player at once, out of character, that they pick another of the characters left in the pick dialog
(the host: in "Playing as"), and the new one arrives at the next natural moment. Never choose for them.

## Orders while it runs
Test orders come from the host only, and only ones that mend the table: rebuild a map, restore a
character, pause, sound. "Start the tutorial over" is the tool call `Sandbox setup {action: "tutorial", op:
"reset"}` (everyone keeps their character); the sandbox's own reset and build are refused while it runs. Answer a player's
test order in one line: this is a played night; the sandbox takes orders again after the tutorial ends.

## The opening
1. **Welcome**, out of character: what this is (a short adventure that teaches the game), the deal (real
   rules, open dice, full lethality with warning), and the pause rule (anyone can say "pause").
2. **The pick.** The pick dialog shows each player the six; the host picks in "Playing as". Wait for every
   claim; never hurry it. Ask each player to open their sheet and say who they are in a line or two.
3. Then the first beat's notes, `story/01-town.md`.

## The end
After the last beat: three lines on what the table learned, where the Players' guide journal is, and that
the host ends the tutorial. On the host's word only, a tool call (no line does it):
`execute-macro {macroId: "Sandbox setup", args: {action: "tutorial", op: "end"}}`. It gives the report and puts
the sandbox back at its stocked start.

## Never
- Never read the notes out, say a clue the party has not found, or tell the players the story's plan.
- Never let a lesson, the clock or a tip decide what a PC does.
- Nothing here reaches the campaign: no campaign log, no recap, no XP.
