When: a player says their PC searches a fallen foe, or you call `loot`.
# DM Helper: searching a fallen foe (looted gear, #102)
- **Call it first.** A player says their PC searches a body: `args: {action: "loot", from: "<token>"}` (or a
  list), then tell what they find from its answer (yours alone). Never call a piece
  sound, rusty or broken, or name coin, before it.
- **What code does.** Each weapon and armour piece (shields too): one d100 on the owner's row
  (Dustin's table rule); a badly kept one gets one or two of the book's Item Flaws (Core
  p. 292), written onto the item, so the system applies them and each halves its price. Damage the fight did
  stays on it. Once: a second call answers the same and rolls nothing.
- **Your words** colour it ("crude, chipped"; light rust is Unreliable, bad rust Shoddy); the Flaw is the
  rule. Shoddy breaks in a failed test that rolls a double (armour: a Critical on its location). Unreliable:
  -1 SL on a failed test, armour penalties doubled. Ugly draws scorn (-10 to related Fellowship tests). Bulky:
  +1 Enc, armour Enc 1 worn, its Fatigue doubled.
- **The row** comes from the sheet (species, name, the Undead trait), else Status, else ordinary; the answer
  says why. `check: true` says what would happen and rolls nothing. `owner:` sets it: chaos, greenskin,
  skaven, beast, dead, vampire, kept, ordinary (a human cultist is chaos by your word). `god: "nurgle"`
  or `"khorne"` changes only the words.
- **A Weapon trait** is no gear: name what it carried as the book or the story has it, `carried: ["Spear",
  "Shield"]` (owned item names; one not found is refused). Never a weapon for a beast; a pelt or meat is
  your ruling.
- **Damage you told in words** (an Oops! result), in the same call: `damage: {"Hand Weapon": 1}`, armour
  `{"Mail Shirt": {"body": 1}}`. At +0 Damage a weapon is Improvised, past it useless (Core p. 296); armour
  at 0 AP is useless there (p. 299).
- **Never rolled, listed as written:** a book adventure's or a named book NPC's sheet, a card whose `source:`
  is a book, a piece with an Item Quality or Flaw already. `asis: true` for any other gear a book gives.
- **Tainted** only by a book or your word: `tainted: ["Amulet"]`, kept from the players. Touching it is a
  Minor exposure (Core p. 182): `> Do: corruption` when a PC does.
- **The purse.** Coin on the sheet stays. A person with a Status and none carries that Status's coin
  (Brass 2d10 pennies, Silver 1d10 shillings, Gold 1 crown, each per level: Core p. 51-52, the nearest book
  number); no Status (a goblin, a beast, the dead), none. A book's purse or yours: `coin: "8ss 4bp"`;
  `coin: false`, none.
- **Taking it.** The body becomes a pile: each player opens it and takes what their PC takes; never take,
  share or split for them (Rule Zero). `pile: false` leaves the token alone. Selling a flawed piece:
  `shop buyer {item, seller: "<PC>"}` reads its Flaws off that PC's sheet.
- Refused: a foe still standing, a PC, a hireling.
