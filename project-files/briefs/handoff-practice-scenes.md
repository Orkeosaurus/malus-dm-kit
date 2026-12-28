# Handoff: the missing practice scenes

Thread "Write the missing practice scenes", 2026-12-28 (power outage plan, item 3). Branch
`claude/project-thread-51n3cs`, **not on main**: it touches game files (`dm-kit/`), so it waits for its PC step.
It follows `project-files/briefs/practice-players.md` (sections 3 to 5); nothing in that brief changed.

## What is on the branch

- **Fifty scenarios** in `dm-kit/practice/scenarios/`, one for each test card line a practice login can play
  (84 files now, 34 before). Places 13, Rolls 5, the Fights page's lines that are no fight of their own 7,
  Magic and the dark 2, People 6, Time and travel 9, Records 4, Table 4.
- **`dm-kit/practice/not-practiced.json`** is down from 76 lines to 26, each with the real reason a practice login
  cannot play it: sound (the PC is muted on a night), a player's own panel or sheet presses (mounts, vehicles,
  boats, spells, prayers, the Book of Grudges, the mutation card), days of healing, what only the Gamemaster sees,
  and the two lines not set up (ElevenLabs, Suno).
- **Code, with tests first** (`dm-kit/panel/practice.py`, `practice_checks.py`, their tests):
  - a scenario's own `say` opens the run in place of the card's; lint refuses a scenario whose opening would be a
    stage direction of the card ("(happens by itself)");
  - `MUST_SEE_DM` and `dm:<words>`: must-sees looked for in the DM's own replies only, so a stand-in who says the
    words does not reach them; `alert`, `spend-note`, `npc-roll` and `clerk` read what code itself puts in the chat.
- **A PC test**, `dm-kit/build-test/practice/test-more-scenes.mjs`.
- No line added to the DM's guide. No world change. Nothing in the campaign.

## Readings I chose (not Dustin's decisions)

- Which lines can be played. `spell`, `channelling`, `miscast` and `miracle` stay out: a player casts from the
  spell on their own sheet and a stand-in's `roll` reaches skills and weapons only. `mounted` stays out for the
  same kind of reason (the panel's Mount). `nudge` stays out: a run is paced to keep talking.
- `loot` and `infection` are scenes that hold a fight, because a fight scenario ends the moment its fight does
  and both need what comes after.
- A must-see in plain words ("door", "time", "weather") is a weak signal on purpose: it is a "not reached" note
  in the report, never a break. The first PC run will show which of them need tightening.
- A night plays the scenarios run least first, so the next nights are the new scenes until each has run once
  (about 600 DM turns, four nights at the cap of 150). The fights come round again after that.

## The PC step (when the PC has power; nobody in the game, the Gamemaster window in)

1. Merge the branch to main in the cloud (`git pull --rebase origin main`, the cloud checks, push), then the PC
   step of `docs/agents/pc-step.md` takes it in and restarts the bridge.
2. `node dm-kit/build-test/practice/test-more-scenes.mjs`: six scenes, one of each sort (doors, gold-roll,
   npc-walk, pass-time, world-dice, ooc), about 70 DM turns, roughly 30 to 40 minutes and $2 to $3 by Build 3's
   measure (an estimate). `--only a,b,c` names others.
3. Passed when every check passes. Its INFO lines say which must-sees were not reached: fix those keys or goals
   in the cloud before calling it done, then leave the other 44 to the ordinary practice nights.

## Cloud checks run (2026-12-28)

Panel 2,392 tests, timeline and adventure suites, node 2,913 tests, lint and `node --check` on the new script,
every changed JSON parsed: all green.
