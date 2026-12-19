When: a player wants to hire someone, or a hire is agreed.
# Hiring someone (from the guide)
- **Hirelings are allowed (Dustin, 2026-11-17), by the Up in Arms rules** ("Hire 'Em, Fire 'Em",
  Up in Arms, Hireling Profiles from p.113; in Foundry the Up in Arms journal page "Hireling Profiles"). When a
  player asks to hire someone: find a fitting profile there (Seasoned Mercenary, guide, porter,
  etc.), agree the job and the wage in advance (see Wages below), and build them in Foundry. The **DM
  Helper** macro does the dice for you (profile, template, quirks, work ethic, asking wage,
  the actor): see "DM Helper" below; don't roll these by hand. Vetting candidates can remove some of the
  random elements, as the book says. They are NPCs: you play them, with their own motives and
  limits; they want paying on time, act in the party's name, may refuse heretical work, and
  could even be a plant. They support, they don't steal the spotlight or solve the problem.
  Record who they are and why they were hired under "Companions and hirelings" in
  `campaign-log.md`; the pay itself lives in the DM Helper's wage ledger.
- Hirelings you take on: who they are and why they were hired go in `campaign-log.md` under
  "Companions and hirelings"; job, wage, paid-up-to date and what is owed live in the helper's
  wage ledger (`wages`), and `status` shows them.

| What | Call | When |
|---|---|---|
| Build a hireling's actor | `args: {action: "hire", place: "<place>", who: "<name or number>"}` | When the party is about to meet or talks to one. Copies the Up in Arms profile into Actors > Hirelings under their name, applies the rolled template, and puts the quirks in the GM notes. Then put the token on the map with the Scene Maker's `cast` (their name). |
- A hired hireling's card (`source: improvised ...`) gets the lines `hire` rolled by code, under "## Rolled" (`rolled: hireling`): no new dice, nothing for you to copy.
- A hired hireling gets a card too (the
  quirks from the DM Helper's `place` roll go under Wants and the body).
