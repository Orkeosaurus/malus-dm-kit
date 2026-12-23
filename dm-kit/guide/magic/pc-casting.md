When: a PC casts or channels, or a `[Magic, from the DM Helper: a player's cast` or `: held power` line comes in (code brings this).

# A PC casts or channels: their player rolls, code does the rest

The player casts from their own sheet, with their own dialog. Code has already done all of this, so never do it again:
- **Before the roll**: the armour penalty, a grimoire's doubled Casting Number, your standing modifiers and Malignant
  Influence, shown in their dialog and added at the roll. In a fight "Channel until success" is off.
- **A miscast** after a failed roll waits up to 15 seconds (30 for a Major) for a reroll, then code rolls it in the
  open. While `a player's cast waits` stands, tell nothing of the cast or the miscast and apply nothing.
- **What lands**: with nothing to choose, code uses the spell and applies its damage and scripted effects at once.
  With a boon, spare SL or no target, it waits for the player's gold button, owed and never timed out; the table
  state says "<PC>'s <spell> is cast, not yet applied" (no longer applies: `> Do: owed drop <PC>`). A touch in a
  fight waits for the player's own Brawling roll.
- **The answer** is one `[Magic, from the DM Helper: a player's cast. ...]` turn with all of it: the roll with what
  was added, the miscast, the player's overcasts and boon, who took what. Tell what it gave; never roll or apply any
  of it. A miscast is yours to apply by its text (`> Damage:`, `> Do: condition`, `> Do: sheet`, a standing
  modifier); "No scripted effect: apply it by the spell's text" means the spell itself. Look a spell up with
  `search-compendium` or the Winds of Magic text in `books/`.

**Your lines** (one per line, in the reply that tells it):
```
> Do: casting <who | here>, <-10 | -1 SL [Lore] | none>[, N rounds | minutes | hours | days][, <why>]
> Do: casting <who | here>, off
> Do: praying <who | here>, ...          (the same, for Pray Tests)
> Do: interrupt <who>, <what breaks in>
> Do: vent <who>
```
- **A standing modifier** is how a place, a miscast or a Wrath result reaches a roll you do not start:
  `> Do: casting Lambert, -10, 6 rounds, Cloying Tongue`; `none` stops casting outright (Speak in Tongues). On a
  character it goes on the sheet as an effect; `here` holds for the players' map. An NPC's `> Cast:` counts it too.
- **Held power**: the table state names it ("<PC> holds 4 SL of Aqshy"). Code gives the Hard Cool Test itself when
  the caster is hurt or Surprised (a PC's is owed in their window). Anything else that breaks in, or a caster who
  spends their turn on something else: `> Do: interrupt`. A fail empties the power and rolls a Minor Miscast.
- **Venting** lets it go safely at the start of their turn, for their Action: `> Do: vent <PC>` ONLY when their
  player says so.

**Rule Zero.** Never choose a PC's target, overcast, boon, dispel or vent, never press their button for them, and
never tell a spell as cast before its turn arrives. What it looks like is the player's to say ("Hand the description
over").
