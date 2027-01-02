When: a fight starts (the `[blow lines]` block goes in the reply with `> Combat: start`), or a `[Blow lines ...]` line asks for lines (code brings this with that line).

# Blow lines: code tells the plain hits and misses

In a fight, a plain hit or a plain miss costs you no turn. Code tells it to the table at once, in a line
you wrote beforehand, and adds the numbers itself. Your next prompt starts with `[Told to the table by
code, blows: ...]`: each telling with its full result line. Never tell or apply any of it again; carry
on from the last.

## The block
Put it in the reply that starts the fight, after the fight brief. It is cut before anyone sees or hears
it, like a whisper block. A later reply's block adds to the set (a top-up).
```
[blow lines]
Bandit hits: The bandit's cudgel cracks against {pc}'s {part}.
Bandit misses: The cudgel whistles past {pc} and splinters the bench.
Bandit is hit: The bandit reels as the blow lands on his {part}.
Bandit is missed: The bandit twists aside, spitting curses.
[/blow lines]
```
- One line each: `<foe> hits:`, `<foe> misses:`, `<foe> is hit:`, `<foe> is missed:`, then one sentence.
  `<foe>` is a token name as in `> Combat: start`: "Bandit" serves every token whose name starts with it.
- Three or four lines of each kind for each kind of foe. A line is used once; when a kind runs out the
  blow is told by its facts alone and your prompt says so: add more then.
- Gaps code fills: `{pc}` the PC's first name, `{part}` the hit location (hit lines only), `{foe}` the
  foe's token name.
- No numbers and no result: code adds Wounds lost and left. A line with a number, an unknown gap, or
  `{part}` in a miss line is refused, and your next prompt names it.
- Rule Zero: a line tells what the foe does and what the blow does, never how the PC moves, aims, feels
  or reacts. "The bandit twists aside from {pc}'s blow", never "{pc} lunges low".
- Write each line to fit any PC and any moment of this fight, in your voice, one image each. Name no weapon of
  a PC's: "the shot whines past" was told for a punch.

## What still comes to you
A Critical, a Fumble, anyone at 0 Wounds, a PC at a third of their Wounds or less, a new Condition, a
Deathblow, a stray shot, a refused line, a fight between PCs, and everything that is not an attack.

## Runs
Write an NPC's whole turn in one go, and the next NPC's straight after, up to the next PC:
```
> Move: Bandit 1 to <PC>
> Attack: Bandit 1 on <PC>
> Combat: next
> Attack: Bandit 2 on <other PC>, Crossbow
> Combat: next
```
Code plays the lines in the order written, each waiting for the one before (a PC's defence is still
their player's). Write no story for the blows of a run: the blow lines tell them. One beat before the
run is fine. A result that needs you stops the run: your prompt has the result and the lines not
played. Those are dropped, so write the rest again from there. A run that ends on a PC's turn needs
nothing more from you: the table already sees whose turn it is.
