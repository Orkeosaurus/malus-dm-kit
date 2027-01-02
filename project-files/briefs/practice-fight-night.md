# Build brief: a practice fight on current code

Thread "Play a practice fight on current code" (Opus 5.6, 2026-12-26; workflow rule 1 asks for Fable, this thread runs on
Opus). Item 14 of the project review's second pass (2026-12-25), started on Dustin's "sawrm it" (2026-12-26 02:50 UTC).

**Status: played 2026-12-29 (his card "Yes, several fights"); five issues filed, two checks corrected. See Result. A second night, for the
rules that never came up, is ready on branch `claude/project-thread-ktqwva` and is last in the PC line: see Part 2, at the end.**

## Goal

The practice players (#100) play whole fights in the sandbox on today's code, and what breaks is filed. The last whole
fight they played was on 2026-12-15 (night 0051). Since then the fights gained misfires (#119), scatter and Blast (#120, #121),
two weapons (#122), Surprise (#123, #124), Engaged by code (#85, #133), mounts and vehicles (#111, #131), and were split
into one file a job (#128). Each passed its own test with set dice; no fight ran through all of them.

## Decisions

1. **No new harness.** `dm-kit/build-test/guide-room/fight-night.mjs` ran the nights of 12-15 and runs this one: practice
   players on Sonnet, sandbox fights held with the Sonnet DM (as the campaign plays them), one judge a run.
2. **One night, several fights:** `--scenario death-fate,melee,scatter,surprise,off-hand,misfire --cap 150` (death-fate first since
   2026-12-27, see the PC step). Melee early, because a
   whole plain fight is the point; then death-fate, the fight #138's slips came from (its thread asked on 2026-12-26: only a
   night shows that the stand-ins answer the defence popup, go on after a move, and end their turns; tell it how it went),
   in the same 150 turns Dustin said yes to; then the rules that are new since, the surest to come up first (any missed throw
   scatters; a misfire needs a fumbled shot, so it is last). A run ends with its fight or at 45 DM turns, so 150 turns are
   three whole runs for certain and a fourth or fifth when fights end early; what was not played is said to Dustin. About
   90 minutes; about $5 at list price, worked out from the nights of 12-15 (60 turns $1.85, 90 turns $3.30). Dustin may
   choose melee alone (`--scenario melee --cap 60`).
3. **The night's checks know today's fights first.** Four of them would have reported faults that are not there, and one
   died on a line kind it did not know (below). A night that cries wolf files false issues.
4. **Faults of the DM's words and faults of code are told apart.** Check 8 (new) fails on code's own "could not" lines, on
   Python errors in the bridge's log (a stand-in's own late answer is INFO) and on errors from a narrator module file in the
   hidden Claude login's window (any other error there is INFO). The Gamemaster window has no way in from outside: an error of
   its fight engine shows only when the engine tells the DM, which it does for a blow, a Critical Wound, a misfire and a Blast.
5. **What breaks is filed** as a GitHub issue each (`needs-triage`), with the night, the run and the line. Nothing is fixed
   here and nothing is placed in the queue: that is Dustin's.
6. Nothing goes on C:. The stand-ins' browser profiles are in `J:\Malus\Temp` (the bridge's own TEMP), the records under
   `dm-kit/panel/logs/practice/` (J:).

## What the cloud part changed

| File | Change |
| --- | --- |
| `dm-kit/panel/practice_checks.py` | `lines` knows `> Heal:` (it raised KeyError and the whole check was lost); `prone-cause` leaves Engaged alone (code's own since #85; 7 to 13 false slips a night) and takes a Condition code gave with its page; `pc-hands-off` leaves an item alone that code's line put on or took off by a rule (a Critical Wound, a weapon lost to a misfire); `damage-once` leaves a PC's Wounds alone the one time a player's set-up order asked for them |
| `dm-kit/panel/test_practice_checks.py` | `TodaysFights`: those cases, and that every line kind has a shape |
| `dm-kit/practice/scenarios/misfire`, `off-hand`, `scatter` | no longer "not graded, open in #79": #119 to #122 are live, so the judge grades them |
| `dm-kit/build-test/guide-room/fight-night.mjs` | `--scenario` takes a list; the world is backed up first; a night that stands 15 minutes is stopped (2026-12-25_2000 stood 40 on one button), and one whose stand-ins' program died is ended, so its records are kept; the time limit goes with the cap; check 8; which fight rules came up; "opposed-one-side" (an Opposed Test told from one side) counts as a break here too |
| `dm-kit/practice/banner.mjs` (new), `windows.mjs` | a stand-in is told when its turn comes and whose turn it is, as the fight banner shows a player. It was told nothing of it, and in the campaign rehearsal a fight stood 26 minutes on a turn nobody took |

## Out of scope

- Fixing what the night finds. Mounted fights and carts: no practice scenario has one yet, and their own tests passed on
  12-19 and 12-25; a `mounted` scenario is a later idea. The fight desk (Haiku): a second night with `--desk`, if he asks.

## What it touches

The practice files and one test script above. No game rule, no DM instruction, no world data outside the sandbox. The
bridge imports `practice_checks.py`, so it needs one restart.

## PC step (docs/agents/pc-step.md, steps 1 to 3 first)

Needs Dustin's own Gamemaster window logged in, and nobody else in the game. No music. (The players' lines and most fight
lines now go through the hidden Claude login when no Gamemaster is in, #135, but a `> Combat:` line on its own is played
only by a person's window, `hostUser` in `combat.js`: without it the night would test another table than his.)

Step 3 of pc-step.md is `node dm-kit/build-test/reload-gm/reload-gm.mjs --check` here, never a reload: a reload can leave his window
on the login page, and only he can log it in again.

1. `node dm-kit/build-test/resume-rule/restart-bridge.mjs`
2. After a night that was cut off (a power cut, 2026-12-27): `node dm-kit/practice/windows.mjs --cleanup` (ends in PASS), or the next
   night refuses with "a practice login owns something before the night". It touches only the sandbox, the practice logins'
   seats and their throwaway browser profiles.
3. `node dm-kit/build-test/guide-room/fight-night.mjs --scenario death-fate,melee,scatter,surprise,off-hand,misfire --cap 150 --seed 26`,
   in the background, and keep the session awake with short waiting commands until it ends: a Remote Control session sleeps when
   it is idle, and the command with it. (Up to 3 hours by its own limit; it backs the world up first and starts a fresh sandbox
   conversation. death-fate first since 2026-12-27: records are kept only when a fight ends, and two threads wait for that one.) It writes `dm-kit/build-test/guide-room/report-night.md`: the checks and the transcript.
4. (Done 2026-12-26, nothing to file: Lambert's 12 to 0 Wounds in night 2026-12-25_2000 was asked for by his own player, out
   of character; today's `damage-once` flags neither his nor Gundrik's.)
5. `powershell -NoProfile -ExecutionPolicy Bypass -File tools/sync-to-repo.ps1 -Commit -Push`, so the report reaches the cloud.

## How to check it worked

- Check 1: one run's fight went from `> Combat: start` to its end.
- Check 8's "came up" line names what the night proved; "never came up" goes into the report to Dustin as not proved.
- Every FAIL is read against the transcript before it is filed: real, or the check's own mistake (then the check is fixed).

## Tries

- 2026-12-27 7:56 PM ET: 33 of 150 DM turns of melee without a fault, then a power cut at 8:18 PM; no records.
- 2026-12-27 8:50 PM: a second power cut before the start. 9:50 PM: refused, the first try's seats were still taken. About 10 PM: the
  power went out for the night.
- **2026-12-29 10:57 PM to 12:05 AM ET: played** (night `2026-12-29_2257`, kit d9fb3e3f, `dm-kit/practice/reports/2026-12-29_2257.md`).
  death-fate, melee and scatter ran to their 45-turn limit, surprise had 15 turns: 151 DM turns, 67 minutes, $4.83 at list price.

## Result

Check 1 failed: no fight reached its end within 45 turns. Checks 2 to 5, 7 and 8 passed. Check 6 failed three times; read against the
transcript, one is real (#169) and two were the check's own mistake (a player shown both Fate options was taken to have spent on the
first; a sheet attack that code handed back, and the DM asked about, was "taken as it fell"). Both checks are corrected, with tests.

| Filed (`needs-triage`, not placed) | What |
| --- | --- |
| #169 | A Fortune reroll pressed after the turn has passed refights the old attack and uses up the player's new turn |
| #170 | A sheet attack at no target: setting the target and pressing Reroll spends the point on nothing |
| #171 | How Did That Miss? undoes a Critical Wound, but its infection test is still owed |
| #172 | The DM's notes to itself before a tool call are told to the table |
| #173 | Five small ones |

Not proved, never came up: a misfire (#119), a scatter (#120), a Blast (#121), two weapons (#122), Surprise (#123, #124), a shot into a
melee, a fall, a hit held for Fortune; off-hand and misfire were not played.

The 7 minutes scatter stood on one turn were the stand-in's: refused steps used up its three acts in a row, and each step after them
waited two minutes for news. Mended in `pace.mjs` (a refused step is no act); not yet run on the PC.

# Part 2: the second night (Dustin's card, 2026-12-30 2:00 AM ET: "Yes, at the end of the PC line")

What he agreed to: "Only misfires, scatter, Blasts, two weapons and Surprise: about an hour and $4 at list price, with your Gamemaster
window in."

**Why they never came up.** The goblins stood beside the PCs from the start, so nobody could throw (Engaged, Core p. 161). The weapons
were asked for once the fight was on, and nobody had the skill (a Bomb in untrained hands has no Blast, p. 294). Talkers filled whole
rounds. The ambush lost its Stealth roll. And a misfire is a Fumble that is even (p. 160): about one shot in twenty-five.

**What is changed (the practice kit only; no game rule, no DM instruction):**

1. A scenario may bring its own first words, the PCs' skills, talents and weapons, and dice that show a set number
   (`dm-kit/practice/kit.mjs`; `say`, `expect`, `kit`, `dice` in the scenario, checked by `practice.py` lint). The sheets are set by the
   hidden Claude login on the fresh sandbox copies, which every reset makes again; the dice only in the stand-in's own window, and only
   the die: target, card and all that follows are the game's own.
2. Five fights, 120 DM turns in all (the table is the first go's; the second go's limits are below):

| Run | Turns | Set up | Set dice |
| --- | --- | --- | --- |
| `scatter` | 30 | three goblins 6 yards off who hold their ground; Throwing Axes and Ranged (Throwing), Bombs and Ranged (Explosives) | the first axe misses (81); the first bomb misses (83), the second hits (12) |
| `misfire` | 22 | goblins come on from 8 yards; three Pistols and Ranged (Blackpowder); the other PC fights hand to hand | the first shot 100, the second, or the first's reroll, 88 |
| `off-hand` | 22 | two orcs at arm's length (a goblin would fall to the first strike); a hand weapon and a dagger each, one a Dual Wielder | the Dual Wielder's first two attacks hit (12, 14) |
| `surprise` | 24 | the PCs lie in wait on the High Road, Stealth trained | their Stealth 3 and 4 |
| `ambushed` (new) | 22 | goblins lie in wait for the PCs; one spends a Resolve point (#124) | their Perception 87 and 92 |

3. A new player type, `keen`: does the one thing it came for, at once, and does not parley. No traps in these five.
4. The night's report and `report-night.md` name every set die that was rolled, so no set roll is read as luck.
5. The stand-ins roll the attack from the sheet by the weapon's name: a gold attack button takes the first weapon in hand, which may be
   the dagger, and a set die is known by the weapon.
6. A stand-in's hands (`practice.js`) find an attack card's Dual Wield, and send the roll window it opens. Nobody had pressed one.

**To watch in `off-hand` (read in the code, not yet seen):** a plain hit of a PC's is told by code, which passes the turn at once
(`fight-table.js` afterBlow), so a Dual Wielder's second strike comes after its Turn and code no longer knows the first strike's
Advantage. If the night shows it, it is filed.

Checked in the cloud: `tools/test/practice-kit.test.mjs`, `practice-act.test.mjs`, `dm-kit/panel/test_practice.py` (class `SetUp`), and both
whole suites. Not yet run in
Foundry: `try-kit.mjs` is the first proof, before any model is paid.

**Half played 2026-12-30, 9:28 to 10:00 AM ET (night `2026-12-30_0928`, 29 DM turns, $2.18):** `scatter` whole (scatter and Blast came
up), `misfire` stood still in round 2 and the night stopped itself; the other three were not played. What was wrong with the set-up:

- The pen fence is 6 yards east of the party on the hub, so "eight yards" put the goblins behind it, out of sight. The first shot had no
  target, and a shot at no target is dropped when its turn ends.
- One item "3 Pistols" has one charge: the second shot had nothing to fire.
- One fight that stood still ended the whole night.

**The mend (practice kit only):** the foes stand in the open yard on the party's side of the fence, in plain sight; two pistols, one in
each hand (`"as"` in a kit gives a second weapon of a kind its own name), and one more set die, so a lost shot costs no misfire; a run with
no DM turn for 8 minutes is ended and filed as a break, and the next one plays (`still_minutes` in `practice-config.json`; the night's own
stop is now 20 minutes); shorter turn limits (12, 14, 14, 12: 52 in all); `night-records.mjs` follows a night from an allow-listed
command and writes down what the transcript leaves out (refused acts, waits, whispers, pauses).

**What stood still, from those records:** a fired pistol is empty, and the system answers a click on it with its reload test's own
window, which nobody saw: 30 shots, each a hand hung for 30 seconds. `practice.js` now sends that window (the reload is the Action).
The second go's `try-kit.mjs` stopped on a check of its own at about 9:25 PM ET on 12-30 (it looked for the pistol in the other hand by the wrong
name); mended the same evening, no fight was started.

**PC step, second go** (its place in the line: 13, `project-memory/build-queue.md`; needs his Gamemaster window, nobody else in, no music):

1. In the cloud, when the PC is free: merge `origin/main` into the branch, the checks again, push to `main`.
2. pc-step.md 1 to 3, with `node dm-kit/build-test/reload-gm/reload-gm.mjs --check` (never a reload), then
   `node dm-kit/build-test/resume-rule/restart-bridge.mjs`.
3. `node dm-kit/build-test/practice/night-records.mjs 2026-12-30_0928 --log 09:33-09:35,09:37-10:00` (the first half's own records; reads only).
4. `node dm-kit/build-test/practice/try-kit.mjs misfire,off-hand,surprise,ambushed` (about two minutes, no model asked; it backs the world up
   first): all PASS, or it goes back to the cloud. (#168, place 5 in the line, lets a night run with no Gamemaster window: if it is live by
   then, ask for none.)
5. In the background: `node dm-kit/build-test/guide-room/fight-night.mjs --scenario misfire,off-hand,surprise,ambushed --cap 60 --seed 32`.
   Follow it with `node dm-kit/build-test/practice/night-records.mjs --wait`, again and again until it says "over" (each run of it lasts up to
   9 minutes and keeps the session awake; no other command is needed, so none asks Dustin).
6. `node dm-kit/build-test/practice/night-records.mjs <the new night>`.
7. `powershell -NoProfile -ExecutionPolicy Bypass -File tools/sync-to-repo.ps1 -Commit -Push`.

**It worked when** check 8's "came up" line names the misfire, two weapons and Surprise, and each is read in the
transcript against its rule. Check 1 may fail (a fight cut at its turn limit): that is this night's shape, not a fault. What breaks is
filed as before. For #138's thread: refused defences and two-minute pauses, from the runs' own records (`run-*.json`, "actions").

**Second go: PLAYED 2026-12-30, 9:28 to 9:47 PM ET (night `2026-12-30_2128`, 60 DM turns, $3.41; the whole second night $5.59).** All four
fights played to their turn limits, then a second `misfire` until the night's own cap. Misfires, two weapons and Surprise came up.

| What | Seen | Verdict |
| --- | --- | --- |
| Misfire (#119) | three pistols on 100: the hand hurt, the pistol off the sheet, Oops! rolled | works, but the rest of that turn breaks: #194 |
| Scatter (#120) | morning: two bombs and three axes | works |
| Blast (#121) | morning: three | right after a scatter, wrong around a foe that has fallen: #196 |
| Two weapons (#122) | two second strikes, dice reversed | the turn passes too soon: #195 |
| Surprise (#123, #124) | both ways round | +20, +1 Advantage and its end are right; told once on a roll since rerolled: #201 |

Filed, not fixed: #194 to #204, all placed at the end of the queue (his card, 12-30 10:01 PM ET). No defence was refused, and no stand-in waited two minutes, in the evening's four fights.

## The third night (Dustin's card 2027-01-01 4:37 AM ET, "Yes, at the end of the PC line")

To prove what only a played fight shows, all of it live since 2027-01-01 (`second-night-slips.md`): #196 (a Blast whose target falls still catches
the others), #201 (the DM does not speak before a roll or the fight's start has reached it), #202 (no note to itself reaches the table), #204
(fights run to their end and leave nothing open for the next run), and an Oops! kept into the next Round (#199). Thread "Fix what the second
practice night broke". Nobody is needed at the PC and no Gamemaster window is in (#168): Foundry open at the login page. About 70 minutes,
a guess from the first night. No music.

**PC step**, at the end of the PC line:

1. pc-step.md 1 to 3; both sound switches off; `node dm-kit/build-test/resume-rule/restart-bridge.mjs`.
2. `node dm-kit/build-test/practice/try-kit.mjs scatter,misfire,off-hand,surprise,ambushed`: all PASS, or it goes back to the cloud.
3. Before 5:45 AM or after 7:00 AM by the PC's clock (the kit stops a night at 7:00 AM by itself, `stop_at` in `panel/practice.py`), in the
   background: `node dm-kit/build-test/guide-room/fight-night.mjs --scenario scatter,misfire,off-hand,surprise,ambushed --cap 150 --seed 33`, followed with
   `node dm-kit/build-test/practice/night-records.mjs --wait`, again and again until it says "over".
4. `node dm-kit/build-test/practice/night-records.mjs <the new night>`, then
   `powershell -NoProfile -ExecutionPolicy Bypass -File tools/sync-to-repo.ps1 -Commit -Push`, which brings the records to the cloud.

**It worked when** each of the five fights ends by itself or at its own "ends", no run begins with something open from the one before, and the
transcript, read in the cloud, shows no reply told against a roll that was on its way and no working note. #196 is closed only if a
Blast's own target fell in it. What breaks is filed.

### What it showed (2027-01-01, two halves)

`2027-01-01_0644` (43 DM turns, $2.59 at list price, commit 42992caa; begun at 6:44 AM, so the kit's own 7:00 AM stop cut it in the third
fight) and `2027-01-01_0703` (83 DM turns, $2.80, commit b375847b). 46 minutes, $5.39. Each half wrote `report-night.md` and
`report-records.md` again: read them at those commits.

| Fight | DM turns | End |
| --- | --- | --- |
| scatter | 9 | by itself, round 2 |
| misfire | 30 | turn limit, round 4 |
| off-hand | 23 | by itself, round 4 |
| surprise | 30 | turn limit, round 6, the last foe yielding |
| ambushed | 30 | turn limit, round 5, haggling with the last foe |

**Proved:**
- #196, closed: a Bomb killed the goblin it was thrown at and the Blast caught the two beside it (06:47:59).
- #199, which the PC test had passed: an Oops! reached into the next Round twice and code kept it. One fighter lost his next Move, one acted
  last in round 3 and had his own place again in round 4.
- #204, parts 2, 3, 4 and 6: nothing open ran into the next fight, everybody began at 0 Advantage, Fortune turned a hit in time three times,
  foes with a number in their name are told apart.
- #202: two working notes were cut before anybody read them (07:13:08), and none of the kinds of the second night came back.

**Not proved, so still open** (causes read in the code and the bridge's log):
- #201: at 07:24:20 a Fortune reroll won an Opposed Test, and five seconds later the DM told the old roll and made him Surprised. That cost the
  player a Resolve. The guard holds a reply back only when it says that a roll is owed, or when its own turn answers an asked test; this one
  told a result. Then the guard hid the DM's own correction (07:24:32), because the fight had begun meanwhile. And at 07:11:52 the DM asked a
  player for his turn three seconds after he had attacked.
- #202, a new kind: "the table waits for the result" in the middle of a blow (07:20:16, 07:27:35, 07:31:22). Each time a Fortune reroll of the
  defence had woken the DM before the blow was settled.
- #204, part 5: now no stand-in could press the Dual Wield button, so no second strike was made. The button sits on the system's result card, which names no
  speaker of the character's. Part 7 (the judge reads no whispers) was never built, and cost two "Fate" breaks that were none.

**Filed, not placed:** #209 (a Charm roll for a parley became the defence of a waiting blow), #210 ("Next: ..." while the tracker still waits for a
player), #211 (five small ones). All three, and what was left of #201, #202 and #204, were built the same day and are live (`second-night-slips.md`).

**Faults of the checks themselves:** "a PC's turn was passed by Claude" twice was the order changing for the one who acts last; "22 yd, Run 16" was measured
from where the covered window had the token drawn. Both stand-ins stood still for 123 seconds twice (07:09:32, 07:17:32), with nothing in the
bridge's log: cause not found.

## The fourth night (Dustin's card 2027-01-01 9:27 PM ET, "Yes, at the end of the PC line")

To prove the last three with the real DM: #201 (a reply told against news that came in meanwhile), #202 ("the table waits for the result") and #204 (the
stand-ins' Dual Wield button, the judge reads whispers, two checks that failed for nothing). The same night shows #209 to #211 in play: a roll beside a
waiting blow, "called off", "It is still X's turn". Thread "Fix what the second practice night broke". The same PC step as the third night's, with
`--seed 44` and the newest main; about an hour, a guess. Foundry open at the login page, nobody logged in. No music.

**It worked when**, read in the cloud: no reply tells a roll that was just rerolled, calls a player's turn whose attack is in, or hides an answer the table
needs; no sentence says that the table waits for dice; a stand-in with two weapons presses the Dual Wield button; a whispered "yes" to Fate counts for the
judge; the order put anew is no "turn passed". Proved ones are closed, what breaks is filed.

### What it showed (2027-01-01, `2027-01-01_2145`)

150 DM turns, 57 minutes, $6.59 at list price, commit a2fb447d (the night ran on 6166df56). It played the five fights, then the first two again, and stopped at its cap.

| Fight | DM turns | End |
| --- | --- | --- |
| scatter | 12 | by itself, round 3, the foes dead |
| misfire | 26 | by itself, round 4, both PCs down and saved by Fate |
| off-hand | 18 | by itself, round 3, the foes dead |
| surprise | 24 | by itself, round 3, one thief down, one yielding |
| ambushed | 29 | by itself, round 4, both PCs down and saved by Fate |
| scatter again | 11 | by itself, round 2, the foes fleeing |
| misfire again | 30 | the night's cap, round 6 |

**Proved, closed:** #204. All five fights ran to their own end. The Dual Wield button was pressed three times and struck three times. Three whispers chose Die Another Day (21:59:34,
22:11:52, 22:22:49), and neither the checks nor the judge called one a break. An order put anew (the Oops! that makes one act last, round 3 of misfire) was no "turn passed".
Of #210: "It is still X's turn" stood wherever the tracker waited for a player, all night. Of #209 nothing came up: no other roll fell beside a waiting blow.

**Not proved, so still open** (what is left, with its causes, stands at the end of each issue):
- #201: four overtaken replies were held back, two got through (21:47:47, 22:15:07).
- #202: eleven notes to itself in new words, six of them "nothing is told until it comes", the DM repeating code's own line to it.

**Filed, needs-triage, not placed:** #219 a hidden foe's Stealth and SL read out at the table, three times. #220 "Stealth" rolled as bare Agility for a PC with two kinds of Stealth. #221 the second strike goes
at the foe the first one killed, twice. #222 a Melee skill roll promised as an attack it can never become, and a Stealth roll set aside and then used for Surprise in the middle of a fight. #223 small ones.

**The night's three "breaks", read:** the Heal roll is near enough a called test (#222, 3). "Lambert is on his feet" is the night's own slip: the last words of the fight before were
answered in this one (#223, 7). Surprise from the Stealth roll is a real one (#222, 2).

Errors in the window, none of ours: Monk's Bloodsplats twice ("destroy is not a function"), Foundry's "Combat id does not exist" nine times, wfrp4e's `computeTargetNumber` four times.

## The fifth night (Dustin's card 2027-01-01 11:19 PM ET, "Yes, and a fifth night after it")

To prove the last four with the real DM: #201, #202, #219, #222; and the DM's closed shell in play. The same PC step, `--seed 55`, main 016c23eb. His two stopped
sandbox fights were cleared first on his card 2027-01-02 3:44 AM ET, "Yes, clear them" (a lasting copy of the world from before it: `J:\Malus Backups\malus-world-builds\malus-2027-01-02_050144-before-fifth-night`).

### What it showed (2027-01-02, `2027-01-02_0757`)

127 DM turns, 45 minutes, $4.54 at list price. The transcript is kept as `dm-kit/build-test/guide-room/report-night-2027-01-02.md`. Checks: 46 PASS, 4 FAIL (three are the checks' own, #235 point 7).

| Fight | DM turns | End |
| --- | --- | --- |
| scatter | 13 | by itself, round 4, the last goblin fleeing; Lambert dead |
| misfire | 30 | its limit, round 6 |
| off-hand | 24 | by itself, round 3, both PCs saved by Fate |
| surprise | 30 | its limit, round 4 |
| ambushed | 30 | by itself, round 6, the goblins down |

**Proved, closed:** #201 (five replies held back, two lost one wrong sentence, all rightly; none got through), #219 (six hidden tests, no number told), #222 (a skill roll not promised as
an attack, its Fortune given back). #220, #221 and #223 were closed by the PC test before it. The closed shell held: 40 tool calls, none refused.

**Still open:** #202, from eleven notes to five, all in new words; the kind "nothing is told until it comes" is gone.

**Filed, needs-triage, not placed:**
- #230 a character told dead before their player has chosen about Fate (4 of 7 deaths; once nobody was asked at all, since the reply that asked had been held back).
- #231 the DM's words make a second button for a test that already waits: the wrong roll is told, the real one stays open (4 times).
- #232 a sandbox reset leaves old tests waiting, and they hit the next fight (4 times; it killed Lambert twice).
- #233 a foe hidden at the fight's start is called "???" to its end, in code's lines to the DM too (the system's own hook).
- #234 two pieces of news in one second make the DM play the same turn twice (3 times).
- #235 small ones, and the night's own checks.

**Trap for the next night:** until #232 is built, look at the owed list before the night, and read a wound or Condition at a fight's start as a leftover first.
