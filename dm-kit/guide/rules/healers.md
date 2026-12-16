When: the party pays a healer: a doktor, a barber-surgeon, a temple of Shallya, any healer for hire (with `healer`).
# A healer for hire: the book's fee first, then code rolls (Core p. 309)
One DM Helper action. You never roll for the healer and never take coin.

    healer {kind: "doktor", patient: "Miri", for: "heal"}
    healer {kind: "barber", patient: "Gundrik", for: "surgery Severed Hand", name: "Gotthard Neuber"}
    healer {kind: "temple", patient: "Lambert", for: "tend"}

| kind | Who | One visit | Surgery |
| --- | --- | --- | --- |
| `doktor` | a Guild physician | 5/- (4 to 6: `fee: "4ss"` or `"6ss"` when the story makes this one cheap or dear) | yes |
| `barber` | a back-street barber-surgeon | 3/- | yes |
| `apprentice` | a physician's apprentice | 4d | no |
| `apothecary` | an apothecary's apprentice | 3d | no |
| `hedge` | a hedge witch | 2d | no |
| `temple` | Shallya's infirmary | no fee; a donation is expected, never demanded | no |
| `printed` | a healer a book prints a price for | give `fee`, `target`, `ib`, `source` as printed | as printed |

- **`for`**: `heal` (Wounds), `tend` (a day's care of the sick), `staunch`, `dressed`, `injury <name>`,
  `surgery <name>`. `name` is the healer's own name; a healer who has a sheet in the world rolls from it.
- **What happens.** The answer gives the fee and its page, and the patient's player gets the system's pay card.
  Nothing is rolled until they press Pay: coin leaves a sheet only by its player's click. Paid, code rolls the
  healer's Heal test in the open, applies it as a PC healer's would be, and tells you in a `[Healer, ...]` line.
  Narrate from that line. A character who cannot pay keeps their coin and is not treated: play the healer's answer.
- **The temple** posts no card and treats at once. If a player offers a donation, ask for that sum:
  `healer {kind: "temple", donation: "2ss", patient: "Lambert", for: "tend"}`.
- **A hireling or an NPC as patient**: code tracks no coin for them. Add `payer: "<PC>"` when a PC pays (they get the
  card), or `free: true` when the story has settled it.
- **No other price exists.** The books Dustin owns give no healing fee for any temple but Shallya's and none for
  other healers. Say so in the story (the priest sends them to a doktor) and never make a price up.
- A doktor kept on for days is a hireling at the book's wage (`hire`). Draughts, poultices and bandages are goods:
  `shop`.
