---
name: trailer
description: The Malus video trailer: FINISHED 2026-12-30 at cut 2a, Dustin's rules for its words and look, where it lives, how to recut it
metadata:
  type: project
---

**FINISHED (Dustin, 12-30 2:41 AM ET, project chat): "i did i like it", "you can end that thread".** The trailer is
`/mnt/project-files/trailer/malus-trailer-cut2a.mp4` (74.4 s, 1080p, cut to the Horned Rat theme). The narrator's
voice and the real Foundry footage were NEVER made: he ended it before the PC step, so nothing is owed. Don't offer
them again unless he asks for a new cut. Asked 12-27 ("generate a video trailer of the project so far and ask me
questions"); an earlier plan was dropped 11-23.

**His rules for it (don't re-ask if a new cut is ever wanted):**
- For Sable and Riki, an mp4 he sends himself; never on a public site (the music is a published game's score).
- Grim and straight-faced like an old Warhammer intro, one joke at the very end. 60 to 75 s.
- The pitch is the Dungeon Master that runs real WFRP by the book, not a tour of features.
- NO player characters: no portrait, name, player, wanted poster or map view with their tokens.
- NO blackletter and no old-print type ("it looks like it will fill you"): Cinzel capitals, EB Garamond sentences.
- No count of seats ("theres like no limit on the number of players").
- NEVER "open dice" or a line about rolling openly ("wtf does open dice mean", "thats obvious"); "the dice do not
  care is stupid". He dislikes obvious or cute taglines: few words, and expect a veto. "Every death is earned." stood.
- It describes the MAGI (the three names MAY be shown here) and the world timeline, but shows no event and nothing
  of the End. Nothing from the tutorial's or the rehearsal's story; no official book or module art.
- Music: "Shadow of the Horned Rat: Intro Theme" (https://youtu.be/KT-GKRxNRk0), his pick; fetched on the PC on his
  "fetch it", kept at `/mnt/project-files/trailer/music/horned-rat-intro.webm` and on the PC in
  `J:\warhammer fantasy roleplay\Malus trailer\music\`, never in the repo.

**The cut:** the song plays from 10.5 s in; its theme lands on "The Dungeon Master is a machine."; cuts sit on its
beats; title and last lines on the slow drums of the end. The "Seven weeks in the making" numbers shot was cut for
room (my call, he was told and liked the result).

**Where it lives:** `/mnt/project-files/trailer/` holds every cut (1, 1b to 1e, 2a) and `source/` (page, fonts,
pictures). Repo main: brief `project-files/briefs/trailer.md` and `project-files/trailer/` (`trailer.html`,
`film.mjs`, `score.py`). The PC filming tools (`dm-kit/build-test/trailer/`: record.mjs, tour.mjs, voice.mjs;
`tools/test/trailer-record.test.mjs`) are ONLY on branch `claude/project-thread-fzvyur`, green in the cloud, never
run on the PC.

**How to recut:** `trailer.html` is the whole picture, every shot a CSS animation with an absolute start;
`window.setTime(t)` steps it. `node film.mjs trailer.html frames <dir> <from> <to>` films it at 30 fps (four runs
side by side, one minute); ffmpeg lays the song under it from `SONG_FROM` (`-crf 23`, about 35 MB). An animated
`#world` needs `position:absolute;inset:0`. Claude cannot hear: sync is checked by measuring the song's accents in
the finished file.

**Facts worth keeping:** the cloud cannot reach YouTube or make edge-tts clips (the proxy refuses both). A file from
the PC reaches a cloud thread fastest when Dustin drags it into the thread; this thread's folder grant was refused.
`J:\warhammer fantasy roleplay\Malus trailer\voice\` (eleven old clips from November) may still be on the PC.

Related: [[dm-voice]], [[sandbox-design]], [[pc-session-approval]]
