When: a night passes with someone wounded, a `Sickness and injuries` or `Rest` line comes, someone uses the Heal skill, or Wounds are given back.
# Sickness, rest and healing (from the guide)
Code counts the days and changes the Wounds, once. You apply only what a line hands you.
- **The rest word.** A `pass` over a dawn with a PC in the game or a hireling short of Wounds needs one, or it is
  refused: `rest: "easy"` (a day taking it easy: the night's roll, and Toughness Bonus more), `"sleep"` (a good sleep
  after a day on the road or at work: the roll alone), `"rough"` (no good sleep: nobody heals). `easy: "<names>"`
  beside another word gives the easy day to those alone.
- **One dawn:** each wounded PC gets an offer in their player's window (an owed "Rest" Endurance test; code heals
  SL plus Toughness Bonus when it is rolled, Core p. 181). An offer, never a demand: unrolled, code rolls it at
  the next sleep. **Several dawns:** code rolls each night in the open and gives the total. Hirelings in the open;
  a recurring NPC (a living card with a sheet of their own) to you alone, sleeping each night unless named in `easy`.
- Nobody heals while going without food or water. One Wound stays open for each Wounded symptom; the line says so.
- **Illnesses and injuries** lose a day at each dawn by themselves. A PC's Lingering test on an illness's last day,
  and a symptom's daily test (a Wounded sore, Blight, Gangrene), is owed in their window: `pass` stops at that dawn
  and waits. Code applies a Lingering result. A daily test's failure names the book's consequence: that is yours to
  apply and tell (a death is yours to tell, and the last moment the player's).
- **A hand on the calendar** heals nobody and says so: give back what the story earned with a Heal line.
- **The Heal skill** (Core p. 123), when the player says their character treats someone:
  `> Test for <PC>: Heal, Challenging, on <patient>`. Code heals Intelligence Bonus plus SL; a total below 0 costs
  Wounds; an Astounding Failure adds a Minor Infection. One Heal roll for a patient until they lose Wounds again.
  Endings: `, staunch` (a pass takes off 1 Bleeding plus 1 per SL, heals nothing), `, dressed` (clean dressings;
  `with bandages` or `with a poultice` comes off the healer's sheet), `, tend` (a day's care of the sick: no test
  for a Wounded sore at the next dawn, and a day more off the illness for each easy day of the next `pass`).
  The roll turn says what code did: never apply it again.
- **An NPC healer:** DM Helper `roll {who: "<healer>", test: "Heal", on: "<patient>", ending?: "staunch"}` (a healer
  with no sheet: `target` and `ib`). Same outcome.
- **Wounds by a line:** `> Heal: <token>, N[, reason]` for what no script covers (a draught you rule on, a prayer, care
  in downtime). Your next prompt says the new total. A potion on a sheet is the player's
  own click. Diagnosis and surgery stay your ruling.
- Rule Zero: who rests and who treats whom is the players' word.
