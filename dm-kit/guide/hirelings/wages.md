When: a wage is agreed, or a job turns unexpectedly dangerous.
# Wages (from the guide)
- **Wages (Core p. 309; Dustin's choices, 2026-11-17).** The asking wage is the book's: the
  Sample Hirelings table for its six profiles, otherwise Status coin for a quick job and triple
  for a day (a week is 8 days); one whose work ethic "demands 10% more" asks 10% more. The
  helper's `place` shows it. What the player agrees after haggling is the wage. The moment a deal
  is struck: `wages {op: "employ", who, employer: "<the PC who struck the deal>", job, wage, per}`.
  - Danger pay is a book rule (Core p. 309): if the job turns unexpectedly dangerous, hirelings
    expect double pay unless a Leadership Test is passed. `wages {op: "danger", id}` tells you
    the test; the employer's player rolls it; a failed test: `{op: "danger", id, passed: false,
    days: N}`. A Seasoned Mercenary wants a share of loot instead (Core p. 309 table).

| What | Call | When |
|---|---|---|
| Wage ledger | `args: {action: "wages", op: "employ", who: "<hireling or NPC>", employer: "<PC>", job: "...", wage: "9 SS", per: "day" \| "week", advance?: "1 GC"}` (`place` too, to pick by number); then `op: "list"`, `"request" {id, payer?, amount?}`, `"paid" {id, amount?, by?}`, `"danger" {id \| all: true}` / `{id, passed: false, days}`, `"late" {id, sl}`, `"raise" {id, wage, per?}`, `"dismiss" {id}` (shows final pay), `"left" {id, note?}`, `"clear"` | When a hire is agreed, on payday, when a job turns dangerous, when pay is late (see "Party size and hirelings"). Money is shown as GC / SS / BP. |
