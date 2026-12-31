# The second practice night's slips (#194 to #204)

Written 2026-12-31 in the cloud on Dustin's "start the things that havent been started" (thread "Fix what the second practice
night broke"), on branch `claude/project-thread-r6xktb`. The issues are the spec: each holds what was seen, the code's reason and
what is wanted. This page holds the causes found since, the readings the issues left open, what is touched, and the PC step.
Dustin placed the build at the END of the queue (12-30 10:01 PM ET); its PC test waits for his yes and its turn.

**Goal.** Nothing the second practice night showed goes wrong again: no turn fails or is passed over, a Blast and an Oops! do what
the book says, a fighter gets one Action a Round, the DM never tells what is no longer so, and the next practice night's
fights run to their end.

## What it does

| Issue | Now |
| --- | --- |
| #194 a card that cannot be read | Every card is read through one guarded reader. A card the system can no longer build again (its weapon is gone) counts as a roll of that turn and stops nothing |
| #195 Dual Wielder | A PC's first strike that opened a second one keeps the turn: code does not move the tracker on, the DM's line says the second strike is still to come, and a foe's attack does not step past it. It ends when the strike is made or the player ends the turn |
| #196 Blast on a foe that falls | Who a Blast, a scatter and an area reach is measured from where the tokens stand (the saved place), never from where this window has them drawn |
| #197 melee from any distance | A foe's melee attack at a target out of reach is refused: how far off, and how far the foe can still move this Turn |
| #198 the Oops! table | The Core module's own table has its first three rows in the wrong order (read in the world 2026-12-31). Code goes by the number rolled and Core p. 160. The world's table is put right by a world change file |
| #199 what an Oops! costs later | Code keeps it on the fighter and applies it when due: acts last next Round, -10 to the next Action, no Move, no Action. The DM and the player are told when it falls due |
| #200 a second attack in one Turn | Stopped before the dice; the player reads why, the DM is told. (Dustin's call, asked on a card 12-31; built as the recommended answer until he says otherwise) |
| #201 the DM speaks before the news | A roll the DM asked several players for waits a few seconds for the others. A reply that was overtaken (an asked roll, a reroll or "Combat started" came in while it was written) is not shown: the news has the DM's next turn, with a line that says so. After its own `> Combat: start` the rest of the reply waits a moment for the fight to be there |
| #202 working notes | `working_notes.py` knows the sentences of that night |
| #203 nine small slips | See below |
| #204 the practice night | See below |

### #203
1. **Placed somewhere else.** Looked into; what code can mend is in the build notes below.
2. `> Combat: start Goblin` takes "Goblin" and "Goblin 2" (and `add`). A name with a number still means that one alone.
3. A shot at nobody whose turn ends is told to its player and the DM: it came to nothing (and that it was a misfire or a Fumble).
4. A failed double on any defence in a fight is a Fumble with its Oops! (Core p. 160), Dodge included.
5. A foe's attack out of its turn: when the one whose turn it is has made their Action (or can do nothing) the tracker moves on to the
   attacker; otherwise it is refused, naming whose turn it is.
6. "Bleeding" in the DM's prose with no such Condition: the attacks look-up already says a Condition is named only when it is
   there. Code cannot tell a colourful word from a Condition, so nothing is built (known limit).
7. The Rule Zero check leaves a rule's words alone: "acting last", "goes last", "loses the next Action" are what a table gave.
8. One Blast told twice: the second telling came with the wake for the next foe's turn. The line of a turn now says that what came before it
   is told already.
9. A PC whose player is not in the game takes no Blast, as they take no part in the fight. The DM is told who was spared.

### #204
1. A night's cap is shared out: a fight of the night begins only with turns enough left to end it, and a fight scenario runs to its end.
2. What is open when a run ends (a held blow, an owed defence, a second strike, a roll at nobody) is let go before the next run begins.
3. A run's reset sets every PC's Advantage to 0.
4. A stand-in who may spend Fortune is asked at once, ahead of any other wait.
5. A stand-in is offered only the buttons of its own character's cards.
6. `key()` keeps a number at a name's end; `own-roll` takes a roll the DM asked for in the reply that ran beside it as asked.

## Readings taken

- **#198.** The roll is right and the table's rows are not, so the number decides. The world's table is corrected too, since the
  DM or a player can roll on it by hand; a new import of the Core module would bring the fault back, and code would still be right.
- **#199.** "Your next Action" and "your next Move" are the next ones the fighter would have: this Round's if it is still to come,
  else the next Round's. "Next Round" is the next Round. Acting last changes the order for that one Round only. Losing a Wound,
  the weapon's Damage, the Torn Muscle and hitting an ally stay as they are: told at once, played by the DM.
- **#200.** What gives a second attack: a Deathblow, Dual Wielder's second strike, Frenzy, a free attack, Furious Assault, a reroll
  of the same attack. Outside a fight nothing is stopped.
- **#201.** Only what the reply could be wrong about counts: a roll one of its open tests asked for, a reroll of one, its own fight's start.
  A fight's ordinary blows never hold a reply back. A reply is held back once; the next one is shown whatever comes.
- **#203.9.** "An away player's character takes no part" is Dustin's rule for fights since the pre-flight; this puts Blasts under it.
  A PC played from the Gamemaster window, or one the DM added to the fight, is hit as ever.

## Out of scope

Area spells, Breath and Howl (#178), Furious Assault and Rune of Fury by code (#179), the rules audit's slips (branch `cfm96h`), how
long a held hit waits, who tells what in a fight.

## How to check it worked

The cloud checks of the repo's CLAUDE.md. The night's own cards and lines are the tests' cases.
