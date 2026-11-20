# Malus

Dustin's Warhammer Fantasy Roleplay 4e game in Foundry VTT, run by Claude as the Game Master (the DM).
This glossary fixes the words the repo's briefs, tickets and code use for its domain.

## Campaign memory

**Campaign memory**:
Everything the DM keeps so a campaign stays consistent: what happened, people, places, promises and
debts, rulings and made-up facts, the GM-only plan, what the players can look up, and what happened
earlier on the same night.
_Avoid_: DM memory, notes

**Project memory**:
The record of Dustin's decisions about how Malus is built, kept for Claude's own project threads
(`project-memory/`). It is never part of the game and the DM never reads it.
_Avoid_: memory (on its own)

**Start-of-session reading**:
The records the DM reads in full before every session, before anything is played.
_Avoid_: context, hot memory

**Card**:
A record about one thing in the campaign, kept the same from session to session and handed to the DM
when its name comes up. Today only NPCs have cards.
_Avoid_: profile, sheet (a sheet is a Foundry character sheet)

**Compaction**:
Claude Code shortening the DM's conversation on its own when it grows too long, which can drop
detail from earlier in the night ("the squeeze" in plain talk).
_Avoid_: summarising, context reset

**Scribe notes**:
The running notes the local model writes during play. A memory aid only; the DM's own records win
where they disagree.
_Avoid_: session log, transcript

**Action log**:
The timestamped line-per-action record Foundry writes of everything done in the world. Searched,
never read whole.
_Avoid_: chat log, history

## Changing the world

**World change file**:
One JSON file in `world-changes/` holding a build's one-off change to the Malus world's data, as a
list of named steps, run in the PC step through World CLI. The folder is the record of every such
change.
_Avoid_: migration, patch script

**The runner**:
`tools/world-change.mjs`, the only thing that sends commands to World CLI: it checks, rehearses,
backs up, runs a change file step by step and can undo it.
_Avoid_: the CLI (that is World CLI itself)

**Build bin**:
The flagged "Build bin" folder (one per document type) a build moves a whole document into instead
of deleting it, renamed "(bin) <name>". Only Dustin empties it.
_Avoid_: trash, recycle bin
