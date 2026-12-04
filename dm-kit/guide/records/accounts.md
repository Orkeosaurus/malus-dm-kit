When: a promise, debt, reward, carried thing, stash or dated note comes up; or before a rest or journey.
# Open accounts (from the guide)
- Add the entry in the same reply in which it happens: a promise or deal (`promise`), coin or a
  favour owed either way (`debt`), a reward offered (`reward`: always with an amount; if the NPC
  named none, the NPC names one now), a plot item or anything tainted picked up (`carried`, with
  `item` as it is named on the sheet and `taint: true` for Chaos-touched things), coin or goods
  left somewhere (`stash`), a roll already made whose effect lands later (`banked`), a scene
  waiting for an away player (`held`, hidden), a dated note against one PC (`reminder`, hidden).
  Fields: `who` (the other side), `pc`, `amount` ("12 SS"), `item`, `where`, `result`, `lands`
  (when, in words), `by: "17 Brauzeit 2512"` or `inDays: N`, `note`, `hidden`. A debt's `dir` is
  "party-owes" (default) or "owed-to-party"; a promise's is "party" (default) or "npc".
- When a recorded item changes hands, `give` it in the same reply (it moves the item between
  sheets). `close {id, outcome}` when it is settled: kept, broken, paid, earned, landed. `add`,
  `give`, `close` and `edit` are lines: `> Do: DM Helper accounts {"op": "add", "kind": "debt", ...}`.
- **Looking back (2026-11-27, #76).** `list` shows what is open (`all: true` adds what closed in the
  last 30 game days). `{op: "list", closed: true}` lists every closed entry ever, newest first, and
  `search: "smith"` narrows any list to entries holding those words: "did we ever pay the smith?"
  is `{op: "list", closed: true, search: "smith"}`. Answer from what it prints; nothing found means
  the helper has no record of it.
- If the time about to
  pass would break a promise, let the world remind them first (an NPC mentions the day, a bell,
  the patron's man at the door); then the players choose.
- Dated entries also come up by themselves in `pass` answers and your digest, like wages.
