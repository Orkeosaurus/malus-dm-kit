When: a `Wages:` line says payday is tomorrow or today, or that a hireling was not paid (code brings this).
# Payday and late pay (from the guide)
  - Payday is every Bezahltag, pay counted per day worked. The helper tells you the day before and
    on the day (in `pass` answers and your digest); the hireling then asks for their pay in
    character. `wages {op: "request", id}` posts the WFRP4e pay card to the employer's player
    (`payer` for another PC who pays instead), who clicks Pay; the ledger records it and your
    digest says so. Never take coin off a PC's sheet yourself, and never pay for a PC. Coin
    handed over some other way: `wages {op: "paid", id, amount, by}`. If the employer would
    have paid during a long `pass`, record that with `paid` instead of testing for late pay.
  - Late pay is Dustin's table rule, not a book rule: Up in Arms p. 111 only says unpaid
    hirelings may leave, and slighted ones may take valuables. At each missed payday the
    employer's player makes a Leadership Test: Challenging (+0) the first time, one step harder
    each time after (Difficult, Hard, Very Hard), one step easier if at least half was paid or
    the hireling is Miserly. Pass: they stay and grumble, played from their personality. Fail:
    they leave at the next safe moment. Fail by -4 SL or worse, or any fail by a thief or con
    artist: they leave with valuables of about the value owed (your call what; taking from a PC's
    person or pack still needs the usual opposed test). The helper tells you when and how hard;
    the player rolls in Foundry; record it with `wages {op: "late", id, sl}`. Paying in full
    clears the count. When they go: `wages {op: "left", id}`.
