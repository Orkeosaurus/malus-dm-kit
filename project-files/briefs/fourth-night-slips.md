# What the fourth practice night broke (#201, #202, #219 to #223)

Placed by Dustin 2027-01-01 10:53 PM ET, card "Build them now": one build for all seven, coded in the cloud; his own yes before its PC test.
Played 2027-01-01 (`2027-01-01_2145`; the transcript as the next nights' check text: `dm-kit/build-test/guide-room/report-night-2027-01-01.md`).
The builds before it: `second-night-slips.md`. Thread "Fix what the second practice night broke".

**Goal:** the seven issues closed, or what is left of them only a practice night's to prove. **Out of scope:** new rules, new buttons, the wrong goblin's
name (#223, 2: the line named the right one; nothing in code led to it).

| Issue | What went wrong | As built |
| --- | --- | --- |
| #201 | A reply after one held back was never looked at; a shot that waits on Fortune and a turn just ended were not seen as "in" | `overtaken.py`, `bridge_overtaken.py`, `bridge_reader.py`: "ended X's turn", a misfire and a scatter that wait count. Where only a sentence or two was overtaken (a turn asked for that is over), those are cut and the DM hears it; so is the reply right after one held back (held back again only when nothing is left of it) |
| #201 | A +1 SL and a reroll by Fortune never reached the DM (22:14:42, 22:15:04) | The fight engine read an old blow whose foe had left the map, the system's own reading fails there, and the roll was lost with it. It reads the record's numbers only (`fight-attack.js` sideOf), and no check of the panel's can cost a roll any more (`panel.js` sure). Reasoned from the code and the night's order of events; the PC test checks it |
| #202 | The DM told code's own waiting line to the table | Every such line ends "This line is yours alone: write none of it for the table." (`rounds-engine.js` ALONE), and `working_notes.py` cuts the sentences that were told. Run over all four nights' text: nothing else is cut |
| #219 | A hidden side's roll and Skill were read out | The DM's line no longer carries them: who won, and how clearly in words ("clearly", "by far"); a tie "on the higher skill" |
| #220 | "Stealth" was rolled as bare Agility by one with Stealth (Rural) and Stealth (Urban) | `tests-engine.js` pickSkill. One kind with advances: that one. Two or more: nobody rolls; the DM is asked once which, its own rolls and the other side of an Opposed Test are refused with the names |
| #221 | The second strike went at the foe the first had just killed | The Dual Wield button at one who is down rolls nothing, leaves no -10, and the strike stays. With no foe left in reach none is offered and nobody waits; who steps up to another that Turn has it again |
| #222 1 | The DM promised a player that a Melee *Skill* would become the attack | Code says on the roll's line that it cannot, and tells the player what to click |
| #222 2 | A Stealth roll set aside was used 15 seconds later | `guide/rules/unasked-roll.md`: a roll you said is unused stays unused; hiding in a fight is a test you call, opposed by the foe's Perception |
| #223 1 | "Bleeding" told of five who had no such Condition | The guide's one line of this build, by "A failure hands out no Condition" |
| #223 3 | The Rule Zero check cut "Lambert goes down under the blow" | The last fight line that left someone at 0 Wounds gives the fall, a reply later too (`rule_zero.py` lies) |
| #223 4 | The DM called the missing Die Another Day button a bug | Code's line says there is none: the player types it |
| #223 5 to 8 | The practice night's own | `late-lines` leaves out what a stand-in answered to; "attack with Melee (Basic)" bare-handed is Unarmed, and a weapon not in hand is refused with what is; a run's last words are let go with it; a shot with no pistol left is no shot code forgot |

**Readings taken.** #222 gave two ways: take the Skill as the attack, or say that it cannot be one. The second is built: the Skill's roll has no weapon, and a
weapon's own modifiers would be missing from it. The die of the Skill is not carried over, since no attack was made with it. "In reach" for #221 is where the
fighter stands now.

**Touches:** overtaken.py, bridge_overtaken.py, bridge_reader.py, working_notes.py, rule_zero.py, gather.py, bridge_practice.py, practice_checks.py; fight-attack.js,
fight-chain.js, fight-settle.js, fight-words.js, fight.js, two-weapon-engine.js, blows-engine.js, rounds-engine.js, magic-engine.js, tests.js, tests-engine.js, panel.js,
practice.js, practice-engine.js; guide/helper/opposed.md, guide/rules/unasked-roll.md, one line of the guide.

**The PC step** (on Dustin's own yes, at its turn in the PC line; about 30 minutes, a guess; Foundry open at the login page, nobody in the game):

1. Take the push in, deploy, `reload-gm.mjs --if-stale` (docs/agents/pc-step.md); both sound switches off if they are on; restart the bridge
   (`node dm-kit/build-test/resume-rule/restart-bridge.mjs`), since its Python changed.
2. Dustin's own sandbox fights of 2027-01-02 stand there: `node dm-kit/build-test/fights-without-players/as-it-was.mjs --save`, then `--aside`. No sandbox reset
   until he says so, so `--keep` on every test here. After a FAIL that a hurt copy may explain: `--back`, `--save`, `--aside`, and the part again.
3. `node dm-kit/build-test/fourth-night/test-fourth-night.mjs --keep`: all of it passes. One part again: `--only <part> --keep`.
4. What is shared still holds: `node dm-kit/build-test/third-night/test-third-night.mjs --keep`, `node dm-kit/build-test/second-night/test-second-night.mjs --keep`,
   `node dm-kit/build-test/tests-by-code/test-tests-b2.mjs --keep`, `node dm-kit/build-test/blows/test-blows.mjs --keep`.
5. `node dm-kit/build-test/fights-without-players/as-it-was.mjs --back`.
6. `python -m unittest discover -s dm-kit/panel -p "test_*.py"`; the sound switches on again when it is the line's last test.

**Then the fifth practice night** (his card 2027-01-01 11:19 PM ET; `practice-fight-night.md` has the steps). It clears the sandbox, his two stopped fights too: his
card 2027-01-02 3:44 AM ET, "Yes, clear them", the world copied first. Not before the night: the PC test leaves them be.

**Owed to that practice night**: #201, #202, #219 and #222 with the DM in the loop.
It is also the proof in play of "Close the DM's shell access" (the coordinator, 2027-01-02, if that build has passed by then): do the DM's look-ups of books and
old records still work, and was it refused anything? Tell that thread (`cmsg_01KARzM13gEMfH6PzGapfBBV98fDo4n1Yo1i1uCo2QARL7`).

### What the PC showed (2027-01-02, 7:33 to 7:53 AM ET, commit 2d76a5b2)

**PASSED.** The fourth night's test 19 of 19; the third night's 26 of 26; the blows 31 of 31 on clean ground; 2,807 unit tests OK; no error line in bridge.log since the restart;
his sandbox put back with both stopped fights (20 of 20). No game file mended after it. An old result whose message is gone throws "Cannot read properties of undefined (reading
'actor')" when it is read: the cause #201 reasoned for the lost roll.

Three FAILs came from older test scripts, mended in the cloud the same morning:
- second night, `dual` (2): its set dice kill the only foe in reach with the first strike, and since #221 no second strike is offered then. The part now has the Thug beside it, and
  runs after `before`, since `reach` wants the Bandit's turn to come next.
- tests by code 2, "the owed list" (1): its clean-up dropped every roll its copy owed, one of Gundrik's from the flying test too. Both tests-by-code scripts now drop only what came since.

The blows test's 13 FAILs of the first run all passed after a put-back: the Bandit it took over stood marked defeated from the test before.

**Traps:** the unit tests are run as one suite, never in groups at once: a test cut off that way wrote its made-up ruling (the wet rope) into the live `sandbox/sandbox-log.md`.
The scribe takes a PC test's fights down in the sandbox's notes of the day, and `as-it-was.mjs` does not put that file back. The sandbox reset before the fifth night clears both.

**The fifth practice night** was played right after it (2027-01-02, 7:57 to 8:42 AM ET): #201, #219 and #222 proved and closed, #202 down to five notes in new words, #230 to #235 filed.
What it showed is in `practice-fight-night.md`, "The fifth night".
