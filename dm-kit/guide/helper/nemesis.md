When: you name an Orc, Goblin or Hobgoblin leader you mean to keep as a foe, his line comes with a card, or you call `nemesis`.
# DM Helper: nemesis traits (from the guide; Tribes and Tribulations, "Orc and Goblin Nemeses")
- **Who.** Every named Orc, Goblin or Hobgoblin leader you mean to keep (chief, warlord, head shaman), as he is
  made. Not the nameless boss of one fight, never an Ogre or a Troll.
- **The GM's secret.** Code rolls and keeps the traits where no player can look, Dustin included. Never read out,
  quote or show them; the party learns them in play (`known` notes what they learned).
- **Make.** `args: {action: "nemesis", op: "make", name, aliases?: ["<his forces>"], card?: "<card file, no .md>",
  actor?: "<his sheet>", rolls?: 2, source?}`. One roll a column; `rolls: 2` for a Warlord. A leader the book lists
  (Skarsnik, Gorfang; journal `Orc and Goblin Nemeses`): the book's whole list as `traits: {cunning: [...],
  brutality: [...], ambition: [...]}` with `source`. Another book leader: `traits` for the columns the book's
  words support, the rest rolled. Write the card first, or tie it later: `{op: "card", name, card}`.
- **Read.** `{op: "get", name}`: each trait in the book's words, and all he has. `{op: "list"}`: everyone. His
  line comes after the cards when a prompt names him or an alias, and on his turn sheet.
- **Cunning: one asset** from a book Dustin owns: `{op: "asset", name, trait, asset, source: "<book, page>"}`.
  A book fight is never changed by it. Unimaginative brings none.
- **Ambition: a hidden clock.** `args: {action: "offstage", op: "add", nemesis: "<name>", name, goal, source,
  steps: [...]}`, 3 or 4 steps (`guide/helper/offstage.md`). Each step reached gives +1 Luck by code, up to his
  Fellowship Bonus.
- **Luck is Fortune.** He has as many Fortune points a session as his Luck; code counts them and his turn sheet
  says what is left. Only you spend one, after the roll is seen, in the open:
  `> Do: luck <name>, reroll` (his latest failed Test again), `> Do: luck <name>, sl` (+1 SL on his latest Test),
  `> Do: luck <name>, act` at a Round's start (then `> Combat: turn` when he takes it).
  A hit he failed to defend is held when he has Fortune left, and your prompt says so: write the luck line FIRST in
  that reply, or the hit lands as rolled. **When:** as he himself would, by his traits. Never to save him or the
  fight: dice and deaths stand.
- **Brutality: a week of calm.** When he has satisfied it in play: `{op: "brutal", name, what: "<the act>"}`. His
  forces roll no Animosity until the date given; an Animosity draw reminds you.
- **No Fate.** Killed or gone: `{op: "end", name, status: "dead" | "gone", why}`. The next boss is a new `make`.
- **As Do lines:** `luck`, and `> Do: DM Helper nemesis {"op": "brutal" | "known" | "asset", ...}`. `forget` and
  `clear` are for mistakes and a new campaign.
