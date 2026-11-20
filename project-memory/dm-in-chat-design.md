---
name: dm-in-chat-design
description: Design "the DM tells the story in Foundry's normal chat" (Dustin's 2026-11-20 playtest notes) - round 1 asked and NOT answered, the recommended answers, brief path, what was agreed with the other threads
metadata:
  type: project
  modified: 2026-11-20T09:33:19.947Z
---

Thread "Make the DM narrate clearly in normal chat" (design, Fable xhigh, 2026-11-20). Brief: `project-files/briefs/dm-in-chat.md`, **DRAFT, do not build**. What was found in the code and the record: [[dm-panel-and-voice-findings]].

**Dustin's notes after the three-player sandbox playtest (2026-11-20), the four this thread owns:** (1) "The AI DM should arguably interact primarily through the normal chat, instead of with its own proprietary chat box. Ask Fable for their reasoning"; (2) "The AI DM is losing track of things. It isn't telling the players what is going on ... presuming we know what's being seen"; (3) "Not really a fan of the dialogue box, but it's not a game killer"; (4) "The audio is very inconsistent ... if one person skips it, it skips it for everyone?".

**Round 1 (six questions, asked 2026-11-20, NOT answered; these are my recommended answers, not decisions):** Q1 the story goes in normal chat (narration from "The DM", an NPC's line under that NPC's name with a speech bubble). Q2 players type in normal chat: a plain line is their character, /me an action, /ooc table talk, /w gm private. Q3 the panel shrinks to a strip (busy line, Begin, New session, Hush, GM switches); the Roll button moves onto the DM's chat message. Q4 the dialogue box goes, the private one too. Q5 each player's own computer plays the voice; Hush, skip and replay touch only that player; "Hush for everyone" on the GM login only. Q6 two builds, each tested, the old panel one switch away until a real session has run on chat.

**Round 2 (not asked):** how the DM describes what players see. Waits on reading that night's DM words in `panel\state-tutorial.json`; Dustin was asked to link the PC (read only).

**Agreed with other threads (2026-11-20):** "Add ready checks and emotes, fix roll claiming" owns `offers.js` (9c6265a, no DOM: the chat card calls `claim`, `offerFor`, `markRolled` unchanged) and the ready check (its own dialog); its speech bubbles wait for Q2 and then hang off the chat message. "Cut the DM's usage with fresh conversations" owns the conversation (resume, refresh, model, Haiku fight desk); its "table help goes to the clerk first" follows this brief (out-of-character question to the clerk, in-character line to the DM); merging lines queued while the DM is busy into one turn stays in THIS brief (rolls and fight results merge, a whisper stays its own turn). Nobody builds chat routing until Dustin has answered both threads.

Related: [[dm-voice]], [[dm-play-setup]], [[private-whispers]], [[dm-usage]]
