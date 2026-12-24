When: a big ship with a crew of her own is at sea, hands sign on, or a Crew Test is called.
# A big ship and her crew (Sea of Claws)
A ship most of whose hands are not the party sails by **Crew Tests**: everyone with a job that counts rolls once, the crew
rolls the rest, and the SL are added up. DM Helper `sail` does it; `small-boats.md` stands for all it does not change.
- **Sign on:** `sail {op: "crew", boat: "<her sheet>", crew: "20 Sailor, 2 Officer"}` (the book's profiles, or a sheet of yours,
  or `{name, n, skill: 45, jobs: ["gunner"]}`). An enemy's ship too, with `party: false`. `more`, `lost: N`;
  `ashore: ["<name>"]` until `party: true`; `zealous: true` keeps no Morale; `dwarfs: true` for a Dwarf captain with Dwarfs among
  the crew (no Manann's Mood); `need: N` if her sheet has no crew number; `crew: "none"` pays them off.
- **Pay:** `wages {op: "employ", who: "<the ship>", employer: "<PC>", per: "week"}`: one line for the whole crew at the book's
  rates, or the `wage` agreed; then as any hireling's. Paid on time is "regular pay" in the week's Morale.
- **Jobs are each player's choice**, one or two, on their panel ("My job aboard") or by their word:
  `jobs: {"<PC>": "Helm", "<NPC>": ["Captain", "Navigator"]}`. Captain, Helm, Lookout, Deckhand, Navigator, Gunner, Cook,
  Surgeon, Chantyman. Two jobs in one test make both two steps harder. Whoever has no part in a test may lend a hand.
  An NPC with a name rolls beside a PC in the same job only with `{jobs: "Helm", worthy: true}`.
- **Then set out** with `{op: "out", boat, to, miles, heading}`: no tiller, no navigator. Every test the voyage asks for (the
  way, a tack, rocks, a chase) is a Crew Test by itself.
- **Call one yourself:** `{op: "test", kind: "manoeuvre", difficulty: "hard", why: "..."}`. Kinds: progress, pursuit, manoeuvre,
  perception, navigation, batten, pests, hard going, maintenance. `sl: 1` for what the scene gives, `saboteur: 1` to 5 when someone
  aboard works against it, `craftsman: true` on maintenance led by one, `cat: true` on pests, `secret: true` for a sum the table
  may not see.
- **All parts are owed at once** (gold buttons). The sum comes with your next prompt: wait for it. While someone
  who rolled has Fortune left it is held first: twenty seconds after a failure, ten when all went well. `{op: "test", without: "<PC>"}` lets the crew do a part; an absent player's
  part is the crew's at once.
- **0 SL in all** is no success; the book leaves it to you: rule it one when it should be, and say so.
- The most important job counts double. Too few hands, Morale and the ship's handling are in the sum already: never add them.
- **Pests:** each hunt is 1d10 hours; 10 SL in all ends a nest of rats: then `{op: "stores", pests: 0}`.
- Her line on your prompt says who has which job, who has none, her Morale, stores and guns.
