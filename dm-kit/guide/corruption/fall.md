When: a `[Mutation ...]` line says a PC is FALLING to Chaos, `due` says FALLING or "Fallen: ... has no card", or a player has no character. With `fallen`.
# A PC falls to Chaos (issue #82, Core p. 183)
The player took the mutation that breaks a limit. It is never cured and never returned to its player. Until the handover it is still the player's; you never touch it.

**The moment, in this order.**
1. Tell the table in one out-of-character `> ` line that the character has fallen to Chaos (Core p. 183) and is the
   player's for one last moment. Characters know only what they see.
2. Ask that player for the last moment and stop. "Pass" is fine: then tell only what the others see.
3. In your reply after it: `> Do: fall <PC>`. That line is the handover. Code refuses it unless the player's own
   press broke the limit. Mid-fight it is the same, at once: the fallen takes its next turn as your NPC.

**What code does.** An NPC sheet with all the character had (no Fate, Fortune, Resilience or Resolve); the old
sheet kept beside it, nobody's; its tokens and its place in a fight now the NPC's. The answer lists what hangs on
it (wages owed, open accounts, handouts, a light, watches): settle those yourself. Its goods go with it.

**From then it is yours, like any NPC.**
- What it does first comes from its mutations and how it got there. It usually tries to get away: a mutant is
  killed on sight (Core p. 184). Move it by the NPC movement rules.
- The party may stop it, talk to it or attack it by the normal rules. Dice stand. Dead: `status: dead` on its card.
- Write its card in the same reply or the next: `met: true`, `actor:` the NPC sheet's name, `source: "fallen PC,
  <date>, Core p. 183"`. Wants: its Motivation and its Ambitions or Grudges, twisted. Knows: what the character
  learned in play, from the campaign log, never what a player only said out of character. "Feels about each PC" is
  yours now, from what happened at the table; it still never says what a PC feels. "Players know": what the
  party saw of the fall. Until a card names it, `due` and `status` say "Fallen: <Name> has no card".
- One that got away: an `offstage add` clock of 3 to 5 steps with traces, from its own story and owned books. It
  gets worse offstage only by a clock step. No meeting before the player's new character is in play.
- Never play it as its old player would want, and never ask the old player what it does.

**The player's new character.** A normal new one, nothing carried over (Character Creation in the Actors tab, on
the player's own login, a Gamemaster window open; code makes it theirs and tells you), or a hireling taken over
(Core p. 309; ask Dustin). Until then `status` shows the login with "(no character)": name them as a player,
whisper them by login name, and call no test for them. Bring the new one in the way the player chooses, as for a death.

**A mistake only, on Dustin's out-of-character word:** `fallen {op: "undo", who}` (DM Helper). Never in the story.
