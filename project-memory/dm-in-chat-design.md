---
name: dm-in-chat-design
description: Design "the DM tells the story in Foundry's normal chat" (Dustin's 2026-11-20 playtest notes) - round 1 DECIDED (all six), round 2 (what players see, seven questions) asked and NOT answered, brief path, what was agreed with the other threads
metadata:
  type: project
  modified: 2026-11-20T09:55:21.770Z
---

Thread "Make the DM narrate clearly in normal chat" (design, 2026-11-20). Brief: `project-files/briefs/dm-in-chat.md`, **NOT READY, do not build** until round 2 is answered (it sets the build order). Findings: [[dm-panel-and-voice-findings]], [[dm-playtest-2026-11-20-transcript]].

**Dustin's four notes this thread owns (after the three-player sandbox playtest, 2026-11-20):** the DM should work through normal chat, "Ask Fable for their reasoning"; the DM "isn't telling the players what is going on ... presuming we know what's being seen"; "Not really a fan of the dialogue box"; the audio "if one person skips it, it skips it for everyone?".

**Round 1: DECIDED (Dustin, 2026-11-20 09:43 UTC, "recc" to all six; don't re-ask).** Q1 the story goes in normal chat (narration from "The DM", an NPC's line under that NPC's name with a speech bubble). Q2 players type in normal chat: a plain line is their character, /me an action, /ooc table talk, /w gm private. Q3 the panel shrinks to a strip (busy line, Begin, New session, Hush, GM switches); the Roll button moves onto the DM's chat message. Q4 the dialogue box goes, the private one too. Q5 each player's own computer plays the voice; Hush, skip and replay touch only that player; "Hush for everyone" on the GM login only. Q6 two builds (1: story in chat + voice per listener; 2: typing in chat + strip), each tested, the old panel one switch away until a real session has run on chat.

**Round 2: asked 2026-11-20 about 09:50 UTC, NOT answered (my recommended answers, each "yes", not decisions).** (1) the DM sets the scene at a session's start, on arrival and when a fight starts, with what the PCs already know; the bridge marks when one is due; about 200 words; a late player gets a private catch-up. (2) An "In view" block from Foundry with every player line (who that PC can see, distance, direction, who is behind a wall); `/look` shows a player the same, no DM turn. (3) Strangers are called by the description on their token until the party learns a name. (4) New arrivals get a token at a real way in first, words after. (5) The voice reads every reply in order to the end; own Skip; jumps ahead by itself when over 30 s behind. (6) A line wholly in (brackets) is /ooc. (7) Order: this "what players see" build (Build 3) first, then 1, then 2.

**Agreed with other threads (2026-11-20):** "Add ready checks and emotes, fix roll claiming" owns `offers.js` and the ready check; its bubbles hang off the chat message (told round 1 is decided). "Cut the DM's usage with fresh conversations" owns the conversation and fights by code (its three briefs READY); its clerk-first step sits on the /ooc screen; merging lines queued while the DM is busy stays in THIS brief. All these builds change `bridge.py` and `panel.js`, so they run one after another.

Related: [[dm-voice]], [[private-whispers]], [[dm-usage]], [[token-art-known-design]]
