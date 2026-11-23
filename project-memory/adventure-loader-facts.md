---
name: adventure-loader-facts
description: Facts found while designing the adventure loader (2026-11-23): Night of Blood's deletion, what the allow-list and Scene Maker already cover, where book text lives
metadata:
  type: project
  modified: 2026-11-23T06:07:14.150Z
---

Found 2026-11-23 for [[adventure-loader-design]], so nobody re-reads:

- Night of Blood was deleted from the world on Dustin's word 2026-11-19 (scenes 1 to 4, its NPCs and maps);
  no reason is on file. The roadmap, `dm-kit/campaign-arc.md` and the campaign log still have it as the
  first adventure. Leftovers naming its scenes: `dm-kit/foundry/build-ambience.js`, `set-note-icons.js`.
- The book text has 7 stat block header rows for Night of Blood (`M WS BS S T I Agi Dex Int WP Fel W`, then
  a row of twelve numbers); pages are two columns, so one line can hold text from both.
- The DM guide's Scene Maker section allows "a book scene's own people" on a map; Dustin chose empty maps
  for loaded adventures all the same (round 1, answer 6).
- The PC allow-list covers `node dm-kit/build-test/*`, so a load's PC scripts go there with no new line.
- Scene Maker places are scenes in the folder "Places", found by name; `cast` takes a whole list in one
  call; `open ... go: false` prepares a place quietly; `rebuild ... keep: true` keeps a start.
- The cloud book copy (`/mnt/project-files/wfrp-library/text/`) holds the PDF books only; module journal
  text (`foundry_<module>.txt`) is on the PC in `dm-kit/books/`.
- Campaign-memory ticket #12 (how the plan stays small) is open; the brief keeps outline plus current part
  under 12 KB to fit issue #8's 14 KB plan share.
- The memory index is written by several threads at once: re-read it just before appending a line.
