# Malus roadmap

Written 19 November 2026 (just after midnight Eastern) in the thread "Make a full project roadmap".
Built from project memory, the repo, the briefs in `project-files/briefs/` and the thread list.
The order under "Next" is Claude's recommendation. Dustin has not confirmed it yet; his answers to
the questions at the bottom will fix it.

## The short version

The goal has not changed since 10 November: Claude runs Warhammer Fantasy Roleplay 4e as the DM,
inside Foundry, for Dustin (Gundrik), Sable (Miri) and Riki (Lambert), from the books Dustin owns.

Nearly every system planned so far is built and tested on the PC. What has not happened yet is a
full real session. The campaign log still stands at the opening of session 1 on the Reikwald road,
the table agreement says "Not set yet", and nothing in Night of Blood has been resolved in play.
The tutorial has been played, most recently on the night of 18 November.

So the road ahead is short and in one direction:

1. Prove it all works together (the test sandbox, in progress).
2. Fix what the sandbox finds.
3. Make the DM's guide lighter, now that it has grown to 102 KB.
4. Run session zero and play Night of Blood with all three players.

Everything else is small, waiting on something outside the project, or parked on purpose.

## Done

| Area | What exists | When |
| --- | --- | --- |
| Foundry base | Foundry v14 with the WFRP4e system, the Core module, five premium modules (Winds of Magic, Up in Arms, Dwarf Bundle, Tribes and Tribulations, Middenheim), Enemy in Shadows with its fan maps, and the helper modules, each checked for v14 | 8 to 17 Nov |
| Books | All 19 books turned into searchable text on the PC, a rules digest, a digest per premium module, a greenskin lore digest and a novel lore index | 9 to 17 Nov |
| Bridge | Ninjo's Foundry MCP lets the DM read and change the world and run any macro | 15 to 16 Nov |
| Characters | Gundrik, Miri and Lambert have finished sheets, woodcut portraits and tokens | 10 to 13 Nov |
| Campaign setup | "The Runner's Warrant" hook (Dustin's words), Night of Blood with 14 actor sheets and four scenes with line of sight, restored to the book on 17 Nov | 10 to 17 Nov |
| Playing at the table | "Talk to the DM" panel, "Start Malus" (backs up the world, keeps 10), the player login and "Play Malus (Player)" shortcut, gold Roll buttons with the DM's difficulty, combat banner and turn card, private whispers, handouts | 12 to 17 Nov |
| Voice and sound | Narrator voice (free edge-tts, per-character voices), built-in ambience, YouTube music, a YouTube soundscape per scene | 11 to 18 Nov |
| DM's hands | Doors, lights, hidden tokens, weather, clocks, title cards, calendar and time (DM Tools macro) | 16 Nov |
| Action log | Every action in the game written to a timestamped log the DM can search | 16 Nov |
| DM Helper | Table awareness (quiet digest, watches, alerts), offstage clocks, hireling wage ledger, open accounts and the Party ledger, who-has, due list, sheet check | 17 to 18 Nov |
| Local model | Gemma 4 E4B on the PC screens table chat and keeps GM-only "story so far" notes | 17 Nov |
| GM craft | Good-DM research, then the guide's "Running the table" section, session zero, fewer rolls, Fortune reminders, full Corruption, end-of-session routine; rehearsed with 41 messages | 17 Nov |
| Fight rule | Book fights never change; made-up fights are improvised by feel; no weakened stat blocks | 17 Nov |
| Video findings | 31 findings from the "Salt, Silver, and Sin" series, built as three sets: records, table manner, procedures (travel, pursuit, between adventures, absent players, pub games) | 18 Nov |
| Table extras | Session recaps, NPC cards, the players' "People you've met" journal, "Check Malus", the rules clerk | 18 Nov |
| Maps | Scene Maker: 61 ready maps, journeys, towns, props; dungeons, caves, crypts, sewers, mines; villages, farms, camps, roads, ruins; plains, hills, passes, mountainsides and wastes with cliffs; looks by land and by maker; pre-made art first | 18 Nov |
| Tutorial | Two tutorial scenes with tutorial copies of Gundrik and Miri; first two-player playtest on 14 Nov (13 findings, 8 fixed that night) | 14 to 16 Nov |
| Project plumbing | The 13 workflow rules, the private repo as source of truth, the 15-minute sync job, deploy and drift check, commit guard, memory mirror, Matt Pocock's skills set up for the repo, the DM's turns kept lean (no extra plugins or connectors) | 17 to 18 Nov |
| DM model | Campaign DM and tutorial DM both on Sonnet 5.5; the rules clerk stays on Haiku 5.5 | 18 to 19 Nov |
| Sandbox design | All 13 answers in; brief ready at `project-files/briefs/test-sandbox.md` | 19 Nov |

## In progress

| Work | Thread | State | Blocks |
| --- | --- | --- | --- |
| Let the DM rebuild any map, open the tutorial by describing the scene and what players will learn, and keep improvised tokens in step with the story | "Fix DM rebuilding the tutorial map" (on the PC) | Cause found. Asked to push its edits to the DM guide, `scene-maker.js`, `dm-helper.js` and `TUTORIAL.md`, then leave those files to the sandbox build. The thread shows as waiting on Dustin. | Sandbox Build 1, which edits the same files |
| Test sandbox, Build 1 (the playable sandbox that takes over the tutorial) | "Build the test sandbox" (on the PC, Opus) | Started 18 Nov, 11:57 PM Eastern. Working first on the parts the map fix does not touch. | Build 2, and every "next" item below |
| Voice heard twice when Dustin plays from the player login | "Build the DM Helper's table awareness" | Fix is in. Waiting for Dustin to say whether he heard the replayed line once or twice. | Nothing |
| Sable joining from her own computer | "Get Sable into the Malus game" | Address sent and tested from outside. Waiting to hear that Sable got in. | Nothing |

## Next, in the recommended order

Each item names who does it under the workflow rules: design on Fable, build on Opus on the PC,
or Dustin.

### 1. Finish the map rebuild fix, then sandbox Build 1 (in progress)

The two builds share four files, so the fix goes first and the sandbox build takes over from there.
Build 1 is done when its brief's checks pass on the PC with no game running: nothing leaks into the
campaign, test orders work, the Bug button saves findings, and reset puts everything back.

### 2. One sandbox night (Dustin, with whoever is around)

Build 2 waits until Build 1 has been played once. This night is also the place to cover what has
been built but never tried at a real table:

- the combat banner and turn card through a whole fight
- a break offered at a lull, Dark Whispers, Psychology
- a spoken campaign turn after the repo move (the last open test from that build)
- `cast` into a named room of a made place
- anything from the test card that looks wrong goes in with the Bug button

### 3. Fix what the sandbox finds (build, one thread per finding or small batch)

The sandbox brief keeps fixes out of its own build on purpose. Two small fixes already on the
shelf from the video findings build fit in the first of these threads that touches the same files,
if Dustin says yes (question 2):

- stop the DM running read-only shell commands (one switch in `panel\bridge.py`)
- a guide note for the bridge's Condition bug (turning a Condition off can add a level instead)

### 4. Sandbox Build 2: the automatic run-through (build)

A "Sandbox check" that fires every tool once and checks the result. Done when it is green on a
fresh sandbox, goes red on one line when one thing is broken on purpose, and the campaign compares
equal before and after. From then on every later build has a safety net.

### 5. Put the DM's guide on a diet (design on Fable, then build)

This is the one new piece of work this roadmap proposes.

- The guide the DM reads was 62 KB on 17 November, 94 KB on 18 November and is 102 KB now. Each
  build added to it. The video findings brief already flagged that moving the tool
  reference tables out "is worth its own design".
- Why it matters now: the DM moved to Sonnet 5.5 to protect Dustin's usage limit, and a long guide
  costs usage in every conversation and makes any one rule easier to miss.
- Shape to design: a short core that is always read (Rule Zero, voice, running the table, the
  session routine), tool reference files read when needed (the six procedure files already work
  this way), and everything about this one campaign in its own file.
- The third part is also what makes a different campaign later a matter of swapping files, which
  fits the standing rule that tools stay generic.
- Rule Zero and the DM rules stay word for word.
- Depends on: both threads in progress being finished with the guide, and Build 2, so the change
  can be proven with the run-through and the rehearsal harness.

### 6. Ready for session one (Dustin, with small help)

- Riki connects once from Riki's own account. There is no record yet of Riki joining a session.
- Session zero with all three players. The DM runs it by itself when the table agreement says
  "Not set yet", which it does.
- Miri's bow (question 4).
- "Check Malus" is green, and Dustin presses New in the panel so the DM starts a fresh conversation.
- Group Advantage is off; Dustin said to look at it again once all three play.

### 7. Play Night of Blood

After each session, what went wrong becomes a finding and a fix thread, the same loop as the
14 November playtest. What comes after Night of Blood is tabled by Dustin, so nothing is planned
past it here.

## Later

Nothing in this section is asked for. It is here so ideas are not lost and not proposed twice.

**On request only (Dustin said to leave them unless he asks)**

- Scene Maker leftovers: a small strip in one Frost Pass corner needs a climb; small tents show a
  thin ring of bare ground inside their walls; orc and goblin tents stay hide domes (he never
  chose on leather tents).

**Housekeeping, each needs Dustin's word because it deletes something**

- the unused Qwen model file (3 GB) in `Malus DM\local-model`
- the macro "Rehearsal leftover (safe to delete)" and the Core "Goblin" actor in the folder
  "Places: cast"
- a stray duplicate of the "Malus Workflow Rules" artifact
- about 120 old `.bak` files in the kit, and sorting the `build-test\` and `gmcraft-test\` folders

**Ideas the briefs left out on purpose**

- walls for ready maps that have none (favourites only)
- soundscapes that change as tokens cross regions inside one scene
- "People you've met" per player; it is party-wide today
- henchmen and their XP (Core p. 309)
- stocking for made dungeons (traps, treasure); several levels in one scene
- shops and merchants (Monk's Enhanced Journal's WFRP shop prices do not work)
- a Check button inside the Foundry panel
- the extra skills offered on 17 November (build brief, Foundry change routine, module vetting,
  book digest, character art); he has not picked any

**A different campaign later**

Dustin will probably run a different campaign after this one. The tools are already generic. What
is tied to this campaign is the guide's "campaign spine" section, `campaign-arc.md`,
`campaign-log.md`, the NPC cards, the handouts and the Night of Blood scenes. Item 5 above is what
turns a change of campaign into a change of files.

## Waiting on something outside the project

| Thing | Waiting on | Until then |
| --- | --- | --- |
| ElevenLabs voices (Dustin's own "Gundrik" voice is already set in the cast list) | Dustin's API key, entered with the "Set ElevenLabs Key" shortcut | The free voice carries on |
| Suno music made on the fly | Suno's early-access approval, asked for on 14 November | YouTube music and the built-in ambience |
| Enemy Within after volume 1 | Dustin owns Enemy in Shadows in full and the Companions for volumes 2 to 5, plus Empire in Ruins. The main books for Death on the Reik, Power Behind the Throne and The Horned Rat are not owned. | The DM says plainly that it does not have them and never fills the gap |

## Parked and decided (do not reopen)

- What comes after Night of Blood: tabled by Dustin.
- No fight scaling tools, formulas, reserve tokens or weakened monsters.
- Map tools never place NPCs; the DM may add tokens as it roleplays, and story and map must agree.
- No AI-painted maps; pre-made art before drawn art.
- The "Claude" Foundry login keeps a blank password; Dustin's own Gamemaster password is never
  touched or raised again.
- No screen control on the PC. No Brian Blessed voice clone.
- All premium content is player-viewable.
- Group Advantage stays off until all three play.
- Skipped modules: Health Estimate, Actor Sheet Print, Monk's TokenBar.
- Threads are resolved only on Dustin's word.

## Risks worth watching

- **The guide's size** (item 5).
- **Dustin's usage limit.** It drove the move to Sonnet. A real three-player session is the first
  true measure of what a night costs.
- **Foundry stopped mid-session on 14 November** and there is no record that the cause was found.
  If it happens again, that night's Foundry log is the first thing to read.
- **One PC does everything.** Builds, the DM and the game all need it on, and builds wait whenever
  a player is in the game.
- **Many pieces built in four days.** Each was tested on its own. The sandbox is the first test of
  all of them together, which is why it comes first.

## Needs Dustin

| What | Where | Size |
| --- | --- | --- |
| Whatever the map fix thread is waiting on | thread "Fix DM rebuilding the tutorial map" | a click or a line |
| "Did you hear it once or twice?" | thread "Build the DM Helper's table awareness" | one word |
| Did Sable get in? | thread "Get Sable into the Malus game" | one word |
| Play one sandbox night once Build 1 is in | at the table | an evening |
| The four questions below | this thread | four short answers |
| ElevenLabs key | "Set ElevenLabs Key" shortcut on the desktop | two minutes, whenever |
| Riki's first connection, then session zero | at the table | before session one |
| Yes or no to each housekeeping delete | any thread | whenever |

## What depends on what

```
map rebuild fix pushed ──> sandbox Build 1 ──> one sandbox night ──> sandbox Build 2
                                                      │                     │
                                                      └──> fixes for        └──> guide diet (design can
                                                           what it finds         start earlier, build after)
                                                                │
Riki connects ──> session zero ──┐                              │
Miri's bow decided ──────────────┼──> session one: Night of Blood
Check Malus green ───────────────┘

ElevenLabs key ──> ElevenLabs voices          (any time, blocks nothing)
Suno approval ──> Suno music                  (any time, blocks nothing)
```

The guide diet is recommended before session one but does not block it. Every build on the PC
also needs the PC on and no player in the game.

## Questions for Dustin

1. **Hold new features until the first real session?** Recommended: yes. Sandbox, fixes, the
   guide diet, then play. New tool ideas wait in "Later" unless a session shows a need.
2. **Do the two small video-findings fixes** (no shell commands for the DM, the Condition bug
   note) in the first fix thread that touches those files? Recommended: yes.
3. **Design the guide diet** (item 5) once the sandbox build is in? Recommended: yes, design on
   Fable while Build 2 is being made, build after Build 2 is green.
4. **Miri's bow.** She has Ranged (Bow) and no bow; the question has been open since 12 November
   and is Dustin's and Sable's call. Recommended: settle it in session zero, either as starting
   kit on Dustin's say-so or bought in play at Core prices.
