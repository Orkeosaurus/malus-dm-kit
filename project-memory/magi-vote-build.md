---
name: magi-vote-build
description: The MAGI vote (#113) as built: LIVE in the sandbox, campaign switch owed on his word, trial numbers, traps
---

Thread "Build the MAGI 2-of-3 vote" (Opus 5.6 12-24, Fable 5.2 from 12-25), on Dustin's "Swarm it at 6". Design and his
answers: [[magi-vote-design]]. Brief `project-files/briefs/magi-vote.md`: "As built" and "PC step 1" have every reading.

**BUILT, PASSED 12-25 (his card 10:33 PM ET "Pass it, I'll watch a vote myself"; #113 closed).** On main since 624c097.
`dm-kit/panel/magi-config.json`: sandbox `on`, campaign `off`, Melchior's seat Opus 5.6 (low), Balthasar's seat Sonnet 5.5.

**OWED, only on his word (don't flip it yourself):** campaign `on` after he has seen a vote at his own sandbox night. With
that switch `dm-kit/players-guide.md` changes too (it says the vote is in the test sandbox only).

**DECIDED, his card 12-25 21:34Z (don't re-ask): "Sonnet in the seat, votes only".** Balthasar's other jobs stay on Haiku.
Why: trial 12-25 (24 cases x 3, 7 min, $1.62 list): Melchior's seat met every line (same answer 21 of 24, 7 of 7 stops,
5.1 s median). Balthasar on Haiku gave the same answer in all runs on 10 of 24 (bar 18) and in the live test twice gave a
letter that contradicted its own reason (options are shuffled per mind), once deciding a death vote. Sonnet: 18 of 24
and 95 in 100 keep the form, both exactly the bar. A call: Opus 1.47 cents, Sonnet 0.72, Haiku 0.06.

**Proved on the PC 12-25:** sandbox test all checks (run 1 + rerun `--only 3,6` at 27d15c3): the DM calls a vote, a lost
pick, the killing blow held, warned, landed a Turn later with the Fate note, plot vote secret, no quorum, the clerk's page.
Foundry's MCP did let a macro wait 15 s. The Sandbox check ran 216 of 216 green with the vote on.

**NOT proved: check 7 (a practice night's report with votes).** Two nights, 0 votes: night 1 stuck on #136; night 2
(2026-12-25_2158, 40 DM turns) spent its whole cap in death-fate, whose PC sat at 0 Wounds AWAKE (no vote by design), and
`session` never began. A night that is to show a vote needs a scene with a PC Unconscious beside a foe, or `session`
alone. The test now fails with no vote and stops a night with no DM turn for 15 minutes.

**#136 (a stand-in's owed Fear test button rolled nothing; fixed in this thread, PASSED, closed):** an owed test opens the
system's roll window in the player's window by itself, a stand-in never sees popups, and its click on the gold button
answered "open". `practice.js` clickRoll sends that window and says "rolled" only once its own roll is in the chat.
Night 2's other slips are #138 (needs-triage, NOT placed): Die Another Day not taking the PC out of the fight, the
defence popup, 2-minute pauses after a move, End my turn refused.

**Watch at his night:** in the test the DM asked Difficult (-10) where its own winning option said the Hard test stays.

**Test traps:** the DM's reply to "leave" walks the foe off, so the test puts it back before each blow. A second run in
the same sandbox conversation is not a fresh vote: Melchior cites the earlier ruling. The panel suite in 3 parts beside
the node suite makes old timing tests flake: run one after the other. No `claude` sign-in in the cloud, so no trial there.
Board artifact updated from the repo page 12-26 (version 1798256015-b833); the public sample was NOT ([[magi-board]]).
