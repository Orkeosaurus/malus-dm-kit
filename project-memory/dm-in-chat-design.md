---
name: dm-in-chat-design
description: Design "the DM tells the story in Foundry's normal chat and says what players see" (Dustin's 2026-11-20 playtest notes) - BOTH rounds DECIDED, brief READY TO BUILD, spec issue #25, build order 3 then 1 then 2, NOT built
metadata:
  type: project
  modified: 2026-11-20T10:05:12.390Z
---

Thread "Make the DM narrate clearly in normal chat" (design, 2026-11-20). Brief: `project-files/briefs/dm-in-chat.md`, **READY TO BUILD, NOT built** (spec issue #25). Findings: [[dm-panel-and-voice-findings]], [[dm-playtest-2026-11-20-transcript]].

**Round 1: DECIDED (Dustin, 2026-11-20 09:43 UTC, "recc" to all six; don't re-ask).** Q1 the story goes in normal chat (narration from "The DM", an NPC's line under that NPC's name with a speech bubble). Q2 players type in normal chat: a plain line is their character, /me an action, /ooc table talk, /w gm private. Q3 the panel shrinks to a strip (busy line, Begin, New session, Hush, GM switches); the Roll button moves onto the DM's chat message. Q4 the dialogue box goes, the private one too. Q5 each player's own computer plays the voice; Hush, skip and replay touch only that player; "Hush for everyone" on the GM login only. Q6 each build tested in Foundry, the old panel one switch away until a real session has run on chat.

**Round 2: DECIDED (Dustin, 2026-11-20 09:58 UTC, "recc" to all seven; don't re-ask).** (1) The DM sets the scene at a session's start, on arrival and when a fight starts: where, what is around, who is in sight, ways out, what the PCs already know; the bridge marks when one is due; about 200 words; a late player gets a private catch-up. (2) An "In view" block from Foundry with every player line (who that PC can see, distance, direction, who is behind a wall); "the man in front of me" is the nearest in view; `/look` shows a player the same with no DM turn. (3) Strangers are called by the description on their token until the party learns a name; never their name or trade. (4) New arrivals get a token at a real way in first, words after. (5) The voice reads every reply in order to the end; own Skip; jumps ahead by itself when over 30 s behind. (6) A line wholly in (brackets) is /ooc. (7) Build order: Build 3 (what players see; small, works in today's panel) FIRST, then Build 1 (story in chat, voice per listener), then Build 2 (typing in chat, strip).

**Other designs it meets (all change `bridge.py` and `panel.js`: one build at a time):** "Add ready checks and emotes, fix roll claiming" (`offers.js`, `bubbles.js`, `ready.js` needs the `malusState` hook kept); "Cut the DM's usage with fresh conversations" (three READY briefs; its clerk-first step sits on the /ooc screen; merging queued lines is in THIS brief); "Give Haiku the DM's small jobs and gatekeeping" (`haiku-small-jobs.md` READY, `haiku-gatekeeper.md` draft: sorts typed lines, takes these doors as decided); `token-art-known.md` (#22) supplies the stranger descriptions.

Related: [[dm-voice]], [[private-whispers]], [[dm-usage]], [[token-art-known-design]]
