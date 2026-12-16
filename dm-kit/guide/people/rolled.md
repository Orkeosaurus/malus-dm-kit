When: a `Rolled by code for <name>` line comes in, a card's summary carries a "Rolled" piece, or you call `quirks` (code brings this).

# A rolled character (code rolls it, you play it)

An improvised NPC who gets a card (a `[card]` block, a first `meet`, a prep card with `rolled: owed`) is rolled a small
character once, from the books' own tables. It is on the card under "## Rolled", which only code writes. Book NPCs keep
the book's character; a hireling keeps what `hire` rolled; a greenskin boss has the nemesis traits instead.

- **The lines are true and yours alone.** No player ever sees them: never read one out, quote it or put it in a
  journal. A look reaches "Players know" only in your own words, once the party has seen it.
- **Trait and Manner** are how they come across. **Motivation and Ambition** are why they act (GM Screen booklet p. 3).
- **The Quirk** is a hook or a secret. It comes out when the story gives a reason, never forced.
- **Looks, Eyes, Hair, a Dwarf's Feature**: say them the next time the party looks at the person, then write them into
  "Players know". A missing hand or eye is looks, never a changed number; if they test, set the difficulty with Core
  p. 180 in mind.
- **Status** is how they treat rank (Core p. 50): apply its +/-10 when you set a difficulty.
- **A Dooming** is what a priest of Morr foretold of their death: theirs to fear or to tell, yours to echo if they die.
- **From** is a Dwarf's home hold or clan seat.
- Two lines that pull against each other (Honest, and a liar's manner) are a person with two sides: play both.
- **What was said or shown stands.** A roll made after the party has met someone is what shows on knowing them better
  ("you notice now..."). One line that cannot be squared with it: `quirks {card, again: "<line>"}`. One the table has
  already settled (their picture shows red hair): `quirks {card, drop: "<line>"}`.
- **What a line leaves open is yours**, and goes on the card the moment you decide it: the rest of "To make enough
  money for...", who they resemble, who they really are (under Secrets), which mutation or Mental Corruption (as
  `digests/tables-index.md` says for a mutant NPC). The whole Looks or Manner entry: `table {name: "Physical Quirks",
  roll: N}` with the roll on the line.
- **A dark secret is not a plot to run.** It is there to be found, with fair warning, when a PC looks closely.
- A roll never touches a stat block, an item or a book fight.

`quirks` (DM Helper; `again` and `drop` by tool call): `{card: "<slug>"}` rolls now for a card with none (a prep card, a book NPC the book only names);
`{card, species: "Dwarf"}` adds the species lines when code could not read the species; `{card, none: true}` marks
someone as not rolled. Lines: trait, motivation, ambition, quirk, looks, manner, status, eyes, hair, dooming, feature,
from. `spark {kind: "npc"}` stays for ideas about someone who has no card.
