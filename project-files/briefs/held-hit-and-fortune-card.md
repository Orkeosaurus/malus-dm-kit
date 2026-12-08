# Build brief: a held hit lands once, and a code-made card is never a player's whisper

Design thread "Design the held-hit and Fortune whisper fix" (Fable, 2026-12-08). One build on Opus in the cloud, then
the PC step. Issue: #103. Generic for any campaign.

**Status: READY TO BUILD. Not built.** A fix for two faults found in the PC step of spend reminders #99 Build 1
(23cae12, 2026-12-06). No rule of Dustin's changes and nothing new appears at the table, so nothing was asked of him
but where it goes in the queue. The decisions below are the design thread's readings of the code.
**QUEUED: next build (Dustin, 2026-12-08, 4:26 AM ET, on the decision card):** it builds as soon as practice players
(#100) Build 1 passes, ahead of their Build 2. The queue's own file (`project-memory/build-queue.md`) is the order.

## Goal

1. A hit that waits on a player (the 15 seconds, 30 seconds or 2 minutes of fights by code) is applied once, by code,
   whatever the DM is asked in the meantime. The DM knows the hit is waiting, applies nothing and says nothing of what
   a spend would change.
2. A card that code made in a player's window (the system's "used a Fortune point" card first of all) never reaches
   the DM as that player's private whisper, never gets a DM turn and never gets an answer. Its fact still reaches the
   DM, in the digest.

## What happened (issue #103)

In the sandbox test of #99, a foe's hit on the test PC was held and the player pressed "+1 SL" on their options note.

- The system's Fortune card, made in the player's window, went to the bridge as "Private whisper from Dustin (Player)
  (Gundrik)". The DM got a turn for it and answered it in a whisper.
- That turn's digest carried the system's Opposed Result card: "Damage 15 ... Apply Damage". Nothing told the DM the
  hit was waiting. It wrote `> Damage: Gundrik (Tutorial), 15, body`, so the hit landed twice: 14 by code from the
  result after the spend, 15 by the DM's line.
- It told the player that +1 SL "changes nothing". The engine had read the new result (won by 7 SL, 14 damage).
- Also seen: with the attacker deleted before the wait ran out (the test's clean-up), the engine said "An attack
  could not be finished by code (skill is not defined)" and the DM applied the damage by hand.

The test had the engine's own result line switched off (`MalusFight.ask("quiet", true)`), so the DM never got the line
that says "applied by code". In a real fight that line comes, but only when the hit lands. The double needs a DM turn
that starts inside the wait: any player's line or whisper in those 15 seconds to 2 minutes, most likely a question
typed after "Give me a moment". Not seen in play.

## Facts (read from the code at main a74a605)

**The wait.** `fight.js` `onResult`: a hit on a PC waits 15 s when the PC holds Fortune, 30 s when it brings a
Critical or would take the PC to 0 Wounds, and 2 minutes once after "Give me a moment" (`holdFor`, `longerWait`).
During the wait the engine sends the player's window the offer and tells the DM nothing. `settle` applies the hit and
sends the DM one line (`tellDM`, a "roll" turn).

**The card in the digest.** `panel.js` `initChatBridge` forwards the system's Opposed Result card as a post no person
typed (`chat-kind.js`: a system card), and `watch.py` prints it in the next digest as `Table: <speaker>: <text>`, the
words "Apply Damage" included. It does so for every attack, held or not. A reroll makes a second result card, so the
digest can hold two that disagree.

**The DM's line.** `pollDM` runs every `> Damage:` line of a DM reply through `namedDamage`, whatever the engine holds.
The card's own Apply Damage button is refused (`guard`); the DM's line is not. The fight desk's lines (#33, sandbox
only) take the same road, and the desk gets the same digest.

**The whisper door.** `whispers.js` `forward`: a whisper from a player's login to GM logins only goes to the bridge as
kind "whisper" (a DM turn, answered in a whisper block) unless it has rolls or its HTML matches
`chat-card|dice-roll|wfrp4e`. The Fortune card is plain HTML with none of those, so it passed.

**The Fortune card.** Made by the system's `test.useFortune("reroll" | "addSL")` in the player's window, from the
right-click on a roll and from the options note's buttons alike. In the PC step it was a whisper to the GM. **Not
known:** whether the system always whispers it or follows that window's roll mode. If it can be public, `panel.js`
would forward it as typed table talk (it has no made-up speaker, so `machinePost` says "typed") and the gatekeeper
would screen it: read from the code, not seen.

**Typed lines.** Every line a person types passes Foundry's `chatMessage` hook in their own window
(`ui.chat.processMessage`): plain lines, `/me`, `/ooc`, `/w gm`. The practice players (#100) and the build tests type
through the same call. The panel's Private button is `whisperToDM`, this module's own code.

**The guide** (`dm-kit/CLAUDE.md`) is 148,983 bytes of its 149,000 cap.

## Decisions

### A. A held hit

**A1. The engine's attack cards stay out of the digest.** While fights by code is running, the table GM's chat
forwarder skips the Opposed Result card of an attack (`fight.js` exports a small `ownsCard(msg)`; the read of
`msg.system` is guarded, as a card whose actor is gone throws). The engine's line carries every fact of the attack, and
the card is where "Apply Damage" came from. With the engine switched off, and for an Opposed Test that is no attack,
the card rides as it does today. If the build finds the attack's start card is forwarded too, the same rule covers it.

**A2. The DM is told a hit is waiting, in the digest, never by a turn.** When a wait starts, the engine queues one
fact for the next prompt, through the DM Helper's watch (a new event kind `hold`, keyed by the attack's handler id,
beside `DMHelperWatch.say`). When the hit lands or the player takes it, a second event with the same id and
`done: true` follows. `watch.py` prints the line only if the newest event of that id is not `done` and its time is
not up, as it already folds a pause and an unpause into nothing. So a prompt built after the hit landed never says a
hit is waiting. The line, in the conversation of the hit's space (campaign or sandbox):

    [Fight, from the DM Helper.] A hit on <PC> waits on <player> (they may spend Fortune; up to <N> seconds). Code
    lands it and tells you what it did. Until that line comes: apply nothing (no "> Damage:"), do not tell the hit,
    and do not say what a spend would change (their private note says it).

After "Give me a moment" a new event of the same id says "(they asked for a moment; up to 2 minutes)". The line is
said once per wait and once more if the wait is stretched. `<player>` is the PC's player by name (`party.js`).

**A3. Code refuses a `> Damage:` that doubles a held hit.** The bridge stamps each DM reply's history entry with
`began`, the time its turn started (`turn_began`, one field). The engine keeps on each attack's record whether it was
held and when it landed. A plain `> Damage: <token>, N` line (never a fall line) is refused when a hit on that token
is waiting now, or was held and landed after that reply's turn began: the DM wrote it without the result. Nothing is
applied, and the DM is told the way every refused line is told today:

    [Fight, from the DM Helper.] "> Damage: <token>, 15, body" did nothing: the hit on <token> was held for its
    player and code applies it once (its own line says what it did). For other harm, write the line again.

A line written in a later turn passes. A record the engine could not finish (A4) never refuses: there the DM's line
is the one that applies the hit.

**A4. A hit code cannot finish says what the card said.** "An attack could not be finished by code" gains the card's
facts when the card can still be read (who hit whom, won by how many SL, the damage, the location), because A1 takes
the card out of the digest and the DM needs them to name the harm. Its instruction stays: nothing was applied, work
it out by the book, name it with a `> Damage:` line.

**A5. A held hit with nobody left to take it is dropped.** If the defender is gone when the wait runs out (a test's
clean-up, a sandbox reset), the hit is dropped with no line. If only the attacker is gone, the hit was rolled and
won, so it is still owed: A4's line, as today. The build tests end their held hits before they delete tokens
(`test-spend.mjs`, and `test-fight.mjs` if it does the same), so a clean-up never gives the sandbox DM a turn.

**A6. No guide text.** The guide has 17 bytes left under its cap. Each line above carries its own instruction, as the
fight line's tag does. The guide's "never set or apply what it gave" stays as it is.

### B. A code-made card

**B1. Every chat message says how it was made.** In the window that creates it, each message gets
`flags["malus-narrator"].by`: `"typed"` when it came from a line a person typed (through the `chatMessage` hook, or
made by this module for such a line: `chat-lines.js` `speak` and `aside`, the Private button's whisper), `"code"` for
everything else that window creates (a system card, a macro's post, another module's). Set in `preCreateChatMessage`
on the creating window, every login. Recommended way: the `chatMessage` hook marks the chat data it is handed, and
`preCreateChatMessage` writes `"code"` on any message without a mark. If Foundry v14 does not carry that chat data
into the message, the hook remembers the typed text for 5 seconds and `preCreateChatMessage` matches it. The PC step
shows which. The rule is a small pure file with its own test (`made-by.js`).

**B2. The whisper door reads the mark.** In `whispers.js` `forward`, a whisper marked `"code"` is never a whisper
turn. It goes to the bridge as a post no person typed, with `private: true`, and rides in the next digest as
`Card, GM only: <speaker>: <text>` (never screened, never a turn, not table activity). A whisper marked `"typed"`, and
one with no mark at all (a window not yet reloaded), goes exactly as today, today's skips for rolls and system cards
included. So a real whisper can never be lost by this build: at worst an unmarked card is treated as it is now.

**B3. The public door reads the mark only if it has to.** The build reads the installed system's `useFortune` in the
PC step. If the card can be posted publicly, `chat-kind.js` `machinePost` gains one rule (`by: "code"` is a post no
person typed; `by: "typed"` is typed; no mark: today's rules), and the build lists every `ChatMessage.create` in the
module and the world macros with the side it falls on before and after. Any post other than the Fortune card that
would change sides keeps today's side by an explicit mark. If the system always whispers the card, B3 is not built.

**B4. Nothing else is told.** The Fortune spend reaches the DM as the system card's own words in the digest (who,
reroll or +1 SL, points left). Code adds no line of its own and the options note is not changed.

## Out of scope

- Who at the table sees the Fortune card, and any login's roll mode.
- Holding a player's typed line back while a hit waits; the lengths of the waits; the options note's words and
  buttons (#99); Resolve's timed uses (#99 Build 2).
- The DM guide, the players' guide, the fight desk's own prompt.
- Old unmarked messages already in the world's chat: nothing reads them again.
- Hits that do not wait, and `> Damage:` lines for falls, Conditions and Oops!: unchanged.
- The owed real-fight checks (#33, #40, #52, #79): not run here.

## What it touches

- `dm-kit/voice/foundry-module/malus-narrator/`: `fight.js` (shared: `ownsCard`, the hold events, the guard, the
  failure line, the drop), `panel.js` (shared: the forwarder skips the engine's cards), `whispers.js` (the door),
  `chat-lines.js` (the mark on its own posts), `watch.js` (the `hold` event), new `made-by.js`; `chat-kind.js` only
  if B3 is built.
- `dm-kit/panel/bridge.py` (shared: `began` on a DM reply's entry; `private` on a machine post), `dm-kit/panel/watch.py`
  (the hold line, the `Card, GM only:` line).
- Tests: `tools/test/fight.test.mjs`, new `tools/test/made-by.test.mjs`, `tools/test/hand.test.mjs` (if B3),
  `dm-kit/panel/test_watch.py`, `dm-kit/panel/test_bridge_extras.py`, and the PC test below.
- No guide change, no world change file, no macro, no new setting. The PC step restarts the bridge and reloads the
  Gamemaster window (`reload-gm.mjs --if-stale`), as every module build does.
- Shares `fight.js`, `panel.js` and `bridge.py` with the queued builds: one build at a time, as the queue says.

## How to check it worked

**In the cloud, before the push.** `node --test tools/test/*.test.mjs`, the panel's Python tests,
`node --check` on each changed script. New unit checks:

- the hold line: a `hold` event prints the line; `hold` then `done` prints nothing; a lone `done` prints nothing; a
  second `hold` of the same id (the moment) prints the 2-minute words; an event past its time prints nothing;
- the guard: refused while a hit waits; refused when the hit landed after the reply's `began`; passes when the reply
  began after it landed; a fall line passes; a record marked failed passes; another token passes;
- `ownsCard`: an attack's result card with the engine running is owned; with the engine off it is not; an Opposed
  Test that is no attack is not; a card whose actor is gone does not throw;
- the mark: a typed line is `"typed"`, the module's own posts for a typed line are `"typed"`, anything else `"code"`;
- the whisper door: `"code"` goes as a private machine post, `"typed"` and no mark go as a whisper.

**On the PC (the PC step), in the sandbox, Foundry open and no player in the game.** A test
`dm-kit/build-test/held-hit/test-held-hit.mjs`, with the engine's line NOT kept quiet for checks 1 to 3 (they need
the real road, so they cost a few sandbox DM turns):

0. Read the installed system's `useFortune` and write down how the card is posted (always a whisper, or by roll
   mode). That settles B3.
1. A foe's hit is held on the test PC, who holds Fortune. The player's window presses "Give me a moment" and then
   types a line to the DM. The DM's prompt for that turn has the hold line and no "Apply Damage". Its reply has no
   `> Damage:` line. When the wait ends, the PC's Wounds have dropped once, by the engine's number, and the engine's
   result line follows.
2. The same, with "+1 SL" pressed inside the wait: Wounds drop once, by the damage after the spend.
3. The guard, by the engine's test route: a `> Damage: <PC>, N, body` line while the hit waits changes no Wounds and
   gives the refusal line; the same line as a reply that began before the hit landed is refused; a
   `fall of 2 yards` line is not; a line in a later turn is applied.
4. The Fortune card: the player's window presses "Reroll" on a failed test's note. After 20 seconds the sandbox
   conversation has no new whisper and no new DM turn, and the next digest holds `Card, GM only:` with the card's
   words. Then `/w gm <words>` typed in that window and the Private button each still give a whisper turn, answered
   in a whisper block.
5. A held hit whose attacker is deleted: the line names the card's damage and location. One whose defender is
   deleted: no line.
6. With "Code resolves attacks in a fight" switched off, an attack's result card rides in the digest as before; the
   switch is put back.

The test cleans up after itself (the sandbox bins, never deletes) and ends its held hits first.

**Owed after the build.** At the first real fight with a held hit, look that the hit lands once: it joins the owed
real-fight checks.
