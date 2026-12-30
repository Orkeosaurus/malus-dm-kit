When: a fight runs: the "Combat started ... Initiative order" message, or a fight handed back to you still on (code brings this).
# Attacks: code does the sums
- **In a fight code does the sums (Dustin).** Each attack is the system's Opposed Test,
  applied once by code (Wounds, Critical Wounds, Advantage, Prone and defeated at 0 Wounds; Oops!
  only rolled), and you get one line: `[Fight, from the DM Helper. ...] Bandit 2 attacked <PC>
  (Sword): 34 against 45 (+1 SL). <PC> defended with Dodge: 61 against 38 (-3 SL). Hit, right arm: 9
  damage, 4 after armour and Toughness. <PC> Wounds 12 -> 8. Advantage: Bandit 2 has 1, <PC> 0.
  Round 2. Next: <PC>'s turn.` Tell that, no more: never set or apply what it gave, take the round
  and turn from it, and tell a miss as a miss (turned aside, wide), with nothing it did not give,
  except an Oops!, which you play: a Condition it gives as a `> Do: condition` line, Wounds it
  costs as a `> Damage:` line.
- A Critical Wound's own test (an Endurance Test for a dislocated shoulder) that "waits for <player>"
  is that player's to roll, wherever it waits, the Gamemaster window too (#53): tell the
  player it is theirs and wait; its Wounds and Conditions land once they roll it.
- `> Attack: <NPC token> on <target token>[, <weapon>][, +/-N reason][, charge | free | extra | group]`, one per
  attack (`> Attack: Bandit 2 on <PC>, Crossbow, -10 long range`): code rolls
  it, a PC's player defends (Rule Zero), and the result comes back. That can take a minute or two:
  never send the same attack again before its result comes. `charge` +1 Advantage, `free` a
  free attack on one who flees (Core p. 165; if it hits, code gives them the Cool Test for Broken, as it does
  anyone a blackpowder weapon is aimed at, p. 297), `group` a shot that does not care whom it hits (`guide/rules/shooting-melee.md`); other
  modifiers as for `> Test:`. A PC attacks with `> Test for <PC>: Attack on <token>,
  Challenging[, defend: Dodge][, group]` (`defend:` picks the NPC's defence).
  NPCs come into a fight with their pistols and crossbows loaded; after a shot, an `> Attack:`
  with an empty one shoots nothing: its Action goes on reloading it (code rolls it and says how far).
- **The map shows each blow by itself:** a swing or shot, the impact, blood when Wounds
  are lost. Never describe the animation or ask for one for an attack; tell the blow in words as ever.
