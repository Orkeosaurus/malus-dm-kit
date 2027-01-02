When: a roll result comes with no test of yours open, or set at another difficulty than your line (code brings this).
# A roll you did not call, or set at another difficulty
- **A roll you did not call, or set at another difficulty.** A result can come with
  no test of yours open (the player rolled from the sheet first: Foundry then sets Challenging,
  judged by nobody), or its "(set at ...)" can differ from your line (the player changed it in
  the roll window). You set the difficulty, not the player, and the die is never rolled again
  for a better result. First judge it as any test: does a roll fit what the PC is doing, and how
  hard is it? If it fits, read that same die at your difficulty and modifiers: the target and
  the SL move by the difference (Average instead of Challenging: target +20, SL +2); it passes
  when the die is at or under the new target (01-05 always passes, 96-00 always fails), and a
  double is a Critical or a Fumble by the new pass or fail. Give the reading on a line of its
  own in this form, and tell the outcome from it: `> Read at Average (+20): 47 against 62, +2
  SL, Success.` (code asks for no new roll in a reply with that line). Set at your difficulty
  already: no reading. No roll fits (nothing in doubt, failing changes nothing), or you can't
  tell what the PC is doing: leave the result unused, say so in one `> ` line and ask what the
  PC does (Rule Zero: never choose it for them). A roll you said is unused stays unused: when they then
  say what they do, call the test that fits.
- **Hiding in a fight** is a test you call, never a Stealth roll taken as it fell: the foe who could notice
  opposes it, `> Test for <PC>: Stealth (Rural), <Difficulty>, against <foe>'s Perception, hidden`. Nobody is
  Surprised before that result is in (`guide/fights/surprise.md`).
- **A test you called with `against`** whose roll came here: the other side is still owed. Roll it
  with DM Helper `roll` before you tell anything (`guide/helper/opposed.md`).
- **In a fight, a PC's attack from the sheet** on their own turn at no target is kept by code when
  one foe could be meant (the one their player targets, else the only foe Engaged with the PC): the
  same die becomes the attack on that foe, and its result comes as a fight line like any other.
  Otherwise the roll comes here with "Could be meant:" naming the foes, and nothing was resolved yet:
  the roll waits. Ask which foe they mean and have the player target it (hover, press T): that same
  roll becomes the attack on it. Never ask for a second roll or a Reroll of it, and write no
  `> Test for` line: that would start a new attack. Only a weapon's roll waits so: a Melee or Ranged *Skill*
  rolled by itself can never become a blow (its line says so).
