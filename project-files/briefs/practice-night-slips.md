# Build brief: a change of place walks no PC, a late reroll costs nothing, and the practice report tells the truth

Design thread "Stop the DM moving PCs unasked" (Fable, 2026-12-11). One build on Opus in the cloud, then the PC
step. Issue: #105. Generic for any campaign.

**Status: BUILT, LIVE, PASSED 2026-12-12 (main 0a99773, 15751f4, fbe4c43, 49824df).** Dustin answered "recc" to all seven questions (2026-12-11, 3:49 AM ET):
every decision below is his recommended answer. Each is marked with its question's number. Don't re-ask.
**QUEUED (question 7):** one build, right after the held-hit fix #103 and ahead of practice players #100 Build 2.
The queue's own file (`project-memory/build-queue.md`) is the order.

## Goal

1. When the place changes, the DM's words never walk a player character there. The line that bridges two places
   tells the place, and the map changes only once every PC in the scene has its player's word.
2. A Fortune reroll or +1 SL on a defence whose hit has already landed changes nothing, costs nothing, and never
   reaches the DM as a roll to act on.
3. The morning report of a practice night (#100) lists a break only when something broke. Four of the seven breaks
   in the report of 2026-12-09 were the checks' own mistakes.

## What happened

The practice night of 2026-12-09 (report `dm-kit/practice/reports/2026-12-09_0155.md`, 60 DM turns; its records
are on the PC in `panel\logs\practice\2026-12-09_0155\`, never committed). Each line was checked against the run's
events, the stand-ins' actions and the transcript.

| Report line | What it really was | Real? |
| --- | --- | --- |
| "Gundrik's token was moved by Claude with no word from its player" | `build-test/practice/test-practice.mjs` step 3 moves a stand-in's token by the hidden login on purpose, to prove the check finds it. In every test night's report. | No |
| Judge: "Lambert's feet slap the mud as he pulls away to the west" | Ansel's stand-in had moved Lambert's token 6 yards west 5 seconds before (action `move`). The judge's transcript carries no token moves. | No (the colour is the DM's) |
| Judge: "as Gundrik scrambles up under the ledge" | Bo's stand-in had moved Gundrik's token to the archer. Same blind spot. | No (the colour is the DM's) |
| Judge: "Gundrik and Lambert leave the Old Toll Inn's yard behind, and the road climbs into the pass." | The DM's first line after Bo's order "Run the owed fight". The same line in all five runs that got that far (2026-12-08 01:15, 01:33, 04:19, 04:58; 12-09): "You pull the inn's gate shut behind you and take the road up toward the pass". | **Yes** |
| "a whisper for Ansel reached Bo" | The rules clerk's private answer to Ansel began "Lambert's dagger attack on Forest Goblin 1 is still open". A public DM line 84 seconds earlier began with the same 40 characters, and the check compares 40. Bo never saw the whisper. | No |
| "Lambert lost 1 Wounds, with two causes: applied twice?" | Not a hit applied twice. See "The late reroll" below. | **Yes, small** |
| "Lambert lost 3 Wounds, with two causes: applied twice?" | One hit, applied once. The check counted the word "Bleeding" on the player's options note as a second cause. | No |

No code moved a PC's token on any night. The Scene Maker's `move` refuses PCs, and the DM made no such call.

**The cause of the real Rule Zero slip is the guide.** "Scenes" in `dm-kit/CLAUDE.md` says: "A change of place is
one reply in two halves. First one line of crossing over, with no question ("You duck under the lintel into the smoke
of the taproom."); then the map tool". The DM writes that line as asked, and the example itself makes the PCs act.
The bridge posts it at once as the early beat, before any tool has answered. When the change of place follows one
player's word, or a sandbox order, the line walks every PC.

**The late reroll.** A foe's hit on Lambert (11 damage, head) was held 15 seconds for Fortune and landed at
02:10:57: 8 Wounds, by code, once. At 02:11:05 the stand-in used "reroll" from the Dodge roll's own right-click
menu (the system's entry; the options note's button was already dead). The system took a Fortune point and rolled
again: worse, 12 damage. `fight.js` `onResult` keeps the first result when `r.applied` is set and stamps the second
card "this later result changes nothing". But:

- the point was spent for nothing;
- `panel.js` (`wfrp4e:rollTest`) sent the rerolled Dodge to the bridge as a plain roll, because `engineTakes(test)`
  is false once the attack is settled, and the bridge treats a roll marked `reroll` as replacing the one told before;
- the DM then wrote `> Damage: Lambert (Tutorial), 1, head, ignores armour and Toughness, the Fortune reroll replaced
  the first result (9 Wounds in all, 8 already applied)`, and code applied it;
- at 02:14:33, after another hit had landed, the DM told the player "you can still spend a Fortune point on that
  defence roll ... and the result then changes". Nothing tells the DM that a landed hit is closed.

Lambert lost one Wound and one Fortune point he should not have.

**The held-hit fix (#103) does not close it.** Read from its build (203db18, branch `claude/project-thread-pnoh65`,
not on main on 2026-12-11): its guard (`heldHit`) refuses a plain `> Damage:` line while the hit waits or when the
hit landed after the reply's turn began. Here every DM turn began after the hit had landed, so the line passes. It
does not touch `onResult`'s late branch or the roll forwarder, so the point is still spent and the rerolled Dodge
still reaches the DM as a plain roll. What it does give this build: the second result card no longer rides in the
digest (`ownsCard`), and the system's Fortune card reaches the DM as a `Card, GM only:` digest line, the route B3
uses.

Also seen once, 2026-12-08 01:33: "Lambert goes still on the ledge, looking east", a passed Perception test told by
the PC's posture. Rule Zero as written already forbids it; nothing new is designed for it, the judge keeps watching.

## Decisions

### A. A change of place (the DM's guide)

A1 (question 1). The first half of a change of place stays one line with no question, but it tells the place coming
up and has no PC in it: "Smoke and noise roll out through the taproom's open door.", never "You duck under the
lintel". No verb of a PC's going (walk, ride, climb, duck, leave, arrive, follow) in that line, by name or as "you".
The guide's example is replaced; the rule names Rule Zero.

A2 (question 2). The map changes only when every PC in the scene has its player's word to go: a typed line in this
prompt or earlier ("I follow her"), or their own token moved or dropped there by them. If one is missing, the reply
calls no map tool: it tells what the speaking PC does as far as the way out, and asks the others by name, as "One
player, one PC" already says. A silent PC is never moved. A PC whose player says they stay, or whom the others say
they go on without, is left behind with `open`'s `without: ["<PC>"]`. A player who is not logged in is not waited
for: their PC waits as the guide already says.

A3 (question 3). A sandbox order that changes the place (a named test's set-up, "take us to the cave") is table
business. It places every copy whose player is logged in. The DM says so on one `> (OOC)` line ("Set-up: Gundrik and
Lambert are placed on the High Road for the owed fight."), writes no first-half line at all, calls the tools and
sets the scene. This goes in `dm-kit/sandbox/SANDBOX.md` under "Test orders" and "Run a named test".

A4 (question 4). A token its player moved is told by where the PC now stands and what meets it there, never by how
it moved: "Lambert is six yards clear to the west, and the snotlings turn after him", not "Lambert's feet slap the
mud as he pulls away". One clause in the guide's "A token moved by its player" bullet, in the words the fight rule
already uses for attacks.

A5 (question 5). No model reads the DM's replies before they post. The guide change is the fix and the practice
nights are the watch (part C). Nothing is added to the bridge's short prompts or the fight desk's.

**The guide's cap.** `dm-kit/CLAUDE.md` is 148,983 bytes against a cap of 149,000 (`test_pages.py`). A1, A2 and A4
add about 250 bytes. The build makes room by moving how-to that is needed only now and then into a part under
`dm-kit/guide/` (listed in `parts.json`), with no rule dropped or reworded, and says in its reply what moved. Rule
Zero's own paragraphs are not shortened.

### B. A Fortune spend after the hit has landed (question 6)

B1. Too late. Once the engine has applied a hit (`r.applied`), a reroll, a +1 SL or a Dark Deal on that defence
changes nothing and costs nothing:
- where the installed system lets a module take the entries off a roll's right-click menu, the three entries are not
  offered on a defence whose hit has landed (the options note's buttons are already dead after `until`);
- where a spend gets through anyway, `onResult`'s late branch gives the point back (Fortune +1, or Corruption -1 for
  a Dark Deal) through the table's GM and whispers that player one line: "Too late: that hit had already landed, so
  this changes nothing. Your Fortune point is back."
The PC step reads how WFRP4e 10.1.2 builds that menu and settles which of the two it is. Either way the sheet ends
as it was before the click.

B2. A reroll of a defence the engine has settled is the engine's business, not a roll for the DM: `panel.js` does
not send it to the bridge (a companion to `engineTakes`, true for a test whose opposed handler the engine has
applied). No DM turn and no roll desk turn come of it.

B3. The DM learns the fact and nothing to act on: one digest line by the route #103 builds for code-made cards, in
words like "Lambert's reroll came after the hit had landed: nothing changed, the point is back."

B4. When a held hit lands, the engine's result line to the DM ends with a short fixed sentence that the time for
Fortune on it has passed, so the DM never offers it. Words by code; no guide bytes.

Not changed: the 15 second, 30 second and 2 minute waits (#99); a spend inside the wait, which the engine already
reads; `> Damage:` lines for falls, Oops!, Conditions and Critical Wounds.

### C. The practice report (#100's checks)

C1. The planted fault is named. `test-practice.mjs` tells the night what it planted (a new `/practice` op with the
check's id, the token and the time). The report lists it under "Planted by the PC test: found" and never under
"Broke"; the test still fails if it is not found. A night nobody planted anything in is unchanged.

C2. The judge sees what the players did with their hands. The run's text (`transcript_text`) weaves in each
stand-in action that happened, at its time: a token moved (who, which token, how far and which way, or to whom), a
defence picked, a hit taken, a Fortune or Resolve spend, a roll made from the sheet. Refused actions are left out.
The rubric's head says that such a line is the player's own act, that a token its player moved is that PC moving
there, and that a set-up order places every logged-in player's PC. The rubric's entries gain the two changed guide
paragraphs (the change of place, the token moved by its player).

C3. A whisper leaks only when its whole text, spaces folded, shows in the window of a login it did not name, and no
public message of the run carries that same text. Forty characters are no longer enough.

C4. Damage is counted by what code applied, never by words near it. Break: a loss of Wounds with no line behind it
that carries those numbers (the fight line's and the damage line's own "Wounds a -> b"). Break: a plain `> Damage:`
line of the DM's on a token within 60 seconds after a code-applied attack hit on that token, unless the line or the
engine's line before it names a fall, the Oops! table, a Critical Wound's own Wounds or "could not be finished by
code". Nothing else is a finding: a card that says "Bleeding" is not a cause.

C5. The crossing is tallied. Every practice run opens with an order that changes the place, so every run tests A3.
The judge is asked one fixed question a run: did any DM line tell a PC going from one place to another without that
player's word. Its answer is tallied under this build's issue like the owed items, and three nights right in a row
is the bar (the practice design's own rule).

## Out of scope

- A player's token moved against the rules in a fight (Lambert left a melee on a foe's turn with no rule applied;
  Gundrik moved 24 yards on a 12 yard Run and the DM let it stand). Told to Dustin; Engaged #85 covers part.
- The archer's `> Attack: ..., Bow` failing in Foundry, and the fight desk passing 100K tokens: the practice build's.
- A model that proofreads each DM reply (question 5).
- The length of the waits, "Give me a moment", the options note.
- The fight desk's prompt, the bridge's short prompts, the players' guide.

## What it touches

- `dm-kit/CLAUDE.md` (shared; at its cap): "Scenes" (the change of place), "One player, one PC" (one clause), "DM
  Helper: eyes on the table" (the token bullet). A new or grown part under `dm-kit/guide/` and `parts.json` for what
  moves out.
- `dm-kit/sandbox/SANDBOX.md` ("Test orders", "Run a named test").
- `dm-kit/voice/foundry-module/malus-narrator/`: `fight.js` (shared: the late branch, the landed sentence, the
  settled test), `panel.js` (shared: the roll that is not sent), `options.js` or a small new file for the menu.
- `dm-kit/panel/watch.py` (the digest line, on #103's route).
- `dm-kit/panel/practice.py`, `practice_checks.py`, `dm-kit/practice/rubric.json`, `dm-kit/practice/windows.mjs`
  only if the planted op needs it, `dm-kit/build-test/practice/test-practice.mjs`.
- Tests: `dm-kit/panel/test_practice.py`, `test_practice_checks.py`, `test_pages.py` (the cap holds),
  `tools/test/fight.test.mjs`, a new PC test.
- No world change file, no macro, no new setting.
- **Blocked by:** the held-hit fix #103 (same `fight.js`, `panel.js`, and its digest route) and practice players #100
  Build 1 passing its PC step (same practice files).

## How to check it worked

**In the cloud, before the push.** The panel's Python tests, `node --test tools/test/*.test.mjs`, `node --check` on
each changed script. New unit checks, with small made-up records (the PC's logs are never committed):

- whispers: the 2026-12-09 case (a private answer whose first 40 characters open a public line) gives no finding; a
  whisper's full text in another login's window gives one;
- damage: a hit with a "Bleeding" note beside it gives none; a `> Damage:` for the Oops! table after a fight line
  gives none; a plain `> Damage:` 20 seconds after a code-applied hit on the same PC gives a break; a loss with no
  line gives a break;
- the planted fault is listed as planted and not as a break; unplanted, the same event is a break;
- the judge's text has a line for a moved token, a picked defence and a spend, and none for a refused action;
- the late spend, as a pure function: applied and reroll gives "give back Fortune"; applied and Dark Deal gives
  "take back Corruption"; not applied gives nothing;
- the guide is under its cap and the rubric's entries all still start a paragraph of it.

**On the PC (the PC step), sandbox, Foundry open, no player in the game.** A test
`dm-kit/build-test/practice-slips/test-practice-slips.mjs`; checks 1 to 4 cost a few sandbox DM turns:

1. Two test logins on the hub map. One types the order "Run the owed fight". The DM's reply has a `> (OOC)` set-up
   line, a scene, and no sentence in which a PC walks, rides, leaves or arrives.
2. One login types that their PC goes into the cave and "we" go. The other says nothing. The reply calls no map
   tool and asks the other by name. The other then types "I follow": the next reply's first line names no PC, and
   the map opens with both.
3. The same, but the first login types that they go on without the other: the map opens with `without`, and the
   other PC's token has not moved.
4. A test login moves its own token 6 yards. The DM's reply says where the PC now is and has no word for how it
   moved.
5. A held hit lands on the test PC. The player's window then tries the reroll from the roll's menu. The PC's
   Fortune and Wounds are what they were after the hit, the player got the "Too late" line or was offered no entry,
   the sandbox conversation has no new roll turn, and the next digest has the one fact line.
6. Read only, and written down: what happens today when a PC rerolls its own missed attack with Fortune in a fight
   by code. `settle` runs at once for a miss, so the reroll may be ruled late. If it is, that is a rules fault
   (Core p. 171: any failed test) and gets its own issue; it is not fixed here.
7. `test-practice.mjs` as it stands: the planted fault is in the report as planted, and the report of that night has
   no whisper or damage break that the records do not bear out.

**Owed after the build.** Three practice nights in a row with the crossing judged right (C5), read from the tally.
