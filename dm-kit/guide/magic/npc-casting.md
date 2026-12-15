When: an NPC is about to cast a spell, channel or pray, or a `[Magic, from the DM Helper.` line comes in (code brings this).

# An NPC casts, channels or prays: one line, code does the rest

The NPC must be a token on the players' map with the spell or prayer on its sheet. One line each, in the reply that
tells it (in a fight, in its turn, among its other lines):
```
> Cast: <caster>, <spell>[ on <target>[ and <target>]][, +/-N <why>][, +/-N SL <why>][, overcast <columns>][, boon <name>][, willing | unwilling]
> Channel: <caster>, <spell>[, +/-N <why>]
> Pray: <caster>, <prayer>[ on <target>][, +/-N <why>]
```
`> Cast: Cult Magus, Blast on <PC> and <PC>, -10 the smoke, overcast damage, targets`.

- **Code rolls it**, with the system's own test, in the open, no dialog: your modifier, the armour penalty (-1 SL for
  each Armour Point on the most armoured location; a Metal wizard ignores metal, a Beasts one leather) and Malignant
  Influence where it stands. Never roll a spell, its miscast or its Wrath yourself, and never DM Helper `roll` one.
- **Overcast** (Winds of Magic, on): an NPC spends spare SL only on the columns the line names (range, targets, area,
  duration, damage, other), one step each, in the order written. No `overcast` word: nothing is spent and the answer
  says how much was spare. Power channelled first never overcasts.
- **A Critical Casting**: an NPC takes the extra Critical Wound when the spell does damage, else Unstoppable Force;
  `, boon total power` (or `critical wound`, `unstoppable force`) picks another.
- **What lands**: the damage on each target (location from the reversed roll, its Critical Wounds and 0 Wounds as any
  hit), the spell's scripted effect, and the target's own test against it: a PC's opens for their player and is
  owed until they roll it (never narrate its result before it comes); an NPC's is rolled in the open. A touch spell
  on an unwilling target in a fight needs the Opposed Melee (Brawling) Test first: code runs it as an attack, the
  PC's player defends. `willing` or `unwilling` overrules who counts as unwilling.
- **The answer** is one `[Magic, from the DM Helper. ...]` line: tell what it gave, apply nothing it applied. A
  miscast or Wrath it rolled is yours to apply, by its text, with `> Damage:`, `> Do: condition` and `> Do: sheet`.
  "No scripted effect: apply it by the spell's text" means the same for the spell itself. An area effect is
  placed from the system's magic card.
- **Malignant Influence** (a warpstone shard, a daemon's lair, a cursed place): `> Do: influence on, <what makes it>`
  on that map, `> Do: influence off` when it is gone. While it stands every cast and channel there ticks the system's
  box (a failed one is a Minor Miscast); a Dark Lore caster's own never does.
- **A PC casts or prays from their sheet**, never by this line (Rule Zero): the line refuses a PC.
- A spell not on the sheet is refused with the list it has: pick one from it, never give the NPC a new one.
