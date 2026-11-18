---
name: dm-helper-clocks-and-wages
description: DM Helper offstage clocks and hireling wage ledger (designed and BUILT 2026-11-17): Dustin's seven decisions, the book pay rules, how it works and was tested
metadata:
  type: project
  modified: 2026-11-17T15:55:00.000Z
---

Design thread "Add offstage clocks and wage ledger" (2026-11-17, Fable). Build brief, READY TO
BUILD (for an Opus build thread): **/mnt/project-files/briefs/dm-helper-clocks-and-wages.md**.

**Book facts found (so nobody re-reads the books):**
- Up in Arms has NO loyalty or grumbling roll for late pay. p. 111 only says an unpaid hireling
  may leave, and a slighted one may abscond with valuables.
- The pay rule is Core Rulebook p. 309: Status coin for a quick job, triple for a day; Sample
  Hirelings table (quick / day / week): Local Scout 5d / 15d / 10 SS; Seasoned Mercenary and
  Lawyer 3 SS / 9 SS / 3 GC 12 SS; Porter 1 SS / 3 SS / 1 GC 4 SS; Scribe 2 SS / 6 SS / 2 GC 8 SS;
  Doktor 5 SS / 15 SS / 5 GC. A week is 8 days. The DM Helper's current `wage()` rolls a week's
  Earning (Core p. 51) instead, which is far cheaper than the book.
- Core p. 309 also: unexpectedly dangerous job = double pay unless the employer passes a
  Leadership Test. Henchmen (same page) earn half their player's XP.
- Imperial week in Calendaria: Wellentag, Aubentag, Marktag, Backertag, Bezahltag (payday),
  Konistag, Angestag, Festag (rest day).

**Dustin's decisions (2026-11-17, he answered "all recommended"; don't re-ask):**
- Q1 asking wages switch to Core p. 309 (hirelings get pricier; agreed wage is recorded).
- Q2 payday every Bezahltag, pay counted per day worked.
- Q3 late pay = a TABLE RULE (not a book rule, label it so): at each missed payday the employer's
  player rolls Leadership, one step harder each further missed payday; pass: stays and grumbles;
  fail: leaves; fail by -4 SL or worse, or a thieving / con-artist quirk: leaves with valuables.
- Q4 one employer PC per hireling (who struck the deal); others may chip in.
- Q5 pay goes through the WFRP4e system's own pay request card to the player; the DM and the
  helper never take coin off a PC's sheet.
- Q6 a clock = a faction or NPC with a goal and ordered steps, each with a trace; steps only
  from owned books or Dustin's campaign plan.
- Q7 pace = book dates where given, else a hidden 1d10 per game day with a step on 8+ (table
  rule, about one step every three days), speed adjustable; DM may set back, pause or stop.
- Settled from earlier rules, not asked: hidden from all players including Dustin; the DM
  learns quietly through the digest and `status`, no alert turns; campaign-neutral.
Build status: BUILT and tested in Foundry 2026-11-17 (thread "Build clocks, wages and fight sizing"):
offstage/wages/pass/tick in dm-helper.js; malus-narrator upkeep.js (runs the day engine on the table
GM's window after a hand move of the calendar, records wage pay cards when a player clicks Pay);
watch.js say(); bridge POST /digest {mode, clear} (peek or drop held events, for tests).
Tested for real: dice/dated/every/manual clocks, all wage ops, pass across midnight (no repeat in
digest), a hand move reaching the digest, a player's real Pay click settling the ledger (coin came
off the tutorial copy, not the real PC). All test data removed; calendar back to the second.
Data: flags on the "DM Helper" journal: dmHelperClocks, dmHelperLedger, dmHelperTime {lastDay,S,off}.
Backups: *.pre-clocks.bak beside each changed file; world copy Backups\malus-world-builds\malus-2026-11-17_pre-clocks.

**Tech facts:** WFRP4e pay card: `CONFIG.ChatMessage.dataModels.pay.createPayMessage(payString,
{product, player})`; a player's Pay click pays from their CONTROLLED token's actor, else their
assigned character; the system then posts a "Payment Response" (MARKET.PayCommand) card. Avoid
`handlePayCommand` with a target. Visible countdowns stay DM Tools `clock`; hidden ones are `offstage`.

Related: [[dm-alerts-design]], [[dm-gm-craft-design]], [[workflow-rules-and-skills]]
