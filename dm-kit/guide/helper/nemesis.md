When: you name an Orc, Goblin or Hobgoblin leader you mean to keep as a foe, his line comes with a card, or you call `nemesis`.
# DM Helper: nemesis traits (from the guide; Tribes and Tribulations, "Orc and Goblin Nemeses")
- **Who.** Every named Orc, Goblin or Hobgoblin leader you mean to keep (a tribe's chief, warlord, head shaman).
  Not the nameless boss of one fight, never an Ogre or a Troll. Always, as he is made, before the party meets him.
- **The GM's secret.** Code rolls and keeps the traits where no player can look, Dustin included. Never read out,
  quote or show them, or the dice; the party learns them in play. `known` notes what they have learned.
- **Make.** `args: {action: "nemesis", op: "make", name, aliases?: ["<his tribe or forces>"], card?: "<card file,
  no .md>", actor?: "<his sheet>", rolls?: 2, source?}`. One roll a column; `rolls: 2` for a Warlord. A leader the
  book lists (Skarsnik, Gorfang; journal `Orc and Goblin Nemeses`): give the book's whole list as `traits:
  {cunning: ["<name>", ...], brutality: [...], ambition: [...]}` and `source`. Another book leader: `traits` for
  the columns the book's words support, the rest rolled. The answer says what is
  still to do. `card` writes `rolled: nemesis` and the Rolled line; write the card first, or tie it later with
  `{op: "card", name, card}`.
- **Read.** `{op: "get", name}`: each trait in the book's words, assets, Luck, the clock, the week. `{op: "list"}`:
  all of them. When a prompt names him or an alias, his line comes after the cards.
- **Cunning: one asset.** Choose it from a book Dustin owns, then `{op: "asset", name, trait, asset: "<what>",
  source: "<book, page>"}`. Bring it in with the tools you have. A book fight is never changed by it. A trait the
  book gives no asset has none.
- **Ambition: a hidden clock.** `args: {action: "offstage", op: "add", nemesis: "<name>", name, steps: [...]}`
  with 3 or 4 steps (`guide/helper/offstage.md`). Each step reached gives +1 Luck by code, up to his Fellowship
  Bonus. A Luck is one Fortune point a session, spent in the open; you keep that count for now. `{op: "luck",
  name, set}` only to put a wrong number right.
- **Brutality: a week of calm.** When he has satisfied it in play: `{op: "brutal", name, what: "<the act>"}`, or
  `> Do: DM Helper nemesis {"op": "brutal", "name": "<name>", "what": "<the act>"}`. His forces roll no Animosity until the date given; a new act starts
  the week again. A draw on the Animosity table reminds you while it runs.
- **He has no Fate.** Killed or gone: `{op: "end", name, status: "dead" | "gone", why}`. He stays dead; the next
  boss is a new `make`.
- **Do lines:** `brutal`, `known`, `asset`. Everything else is a call. `forget` and `clear` are for mistakes and a
  new campaign.
