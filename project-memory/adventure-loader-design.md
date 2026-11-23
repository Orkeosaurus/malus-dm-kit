---
name: adventure-loader-design
description: Adventure loader design (thread "Design the adventure loader", started 2026-11-23): Dustin's ask, round 1 asked and NOT yet answered, where the draft brief is, facts found
metadata:
  type: project
  modified: 2026-11-23T06:04:22.289Z
---

Thread "Design the adventure loader" (Fable, 2026-11-23). Dustin: "start adventure loader" (idea 12 of the
2026-11-21 ideas list: point it at any owned adventure; it prepares the GM-only plan, NPC cards from stat
blocks, ready maps, handouts, clocks and a clue list, then reports what is missing).

**State (2026-11-23, about 1:15 AM ET): round 1 (eight questions, each with a recommended answer) ASKED,
NOT answered.** Draft brief written on the recommended answers: `project-files/briefs/adventure-loader.md`,
on branch `claude/project-thread-1uhi3o` only (9e6db29), status DRAFT; it lists the eight questions, the
five round-2 questions and the whole design. Not on main, no spec issue yet. When Dustin answers, record
his words here, fix the brief, ask round 2, then push to main and open the spec issue.

**Round 1 as recommended (NOT his decisions until he answers):** 1 a load is a cloud thread on his word
"load <adventure>", never the DM at the table; 2 4e text books first, Foundry module adventures second, 2e
later; 3 first load is Night of Blood, into the campaign, as the build's proof; 4 long books: outline of
the whole, full prep a part or two ahead, Check Malus yellow when the next part is not loaded; 5 a ready
map only when it has every feature the events need, else built to the book's layout, all maps made ahead
in the adventure's own folder; 6 loaded maps stay empty, one `cast` call on arrival; 7 a load adds only
extra routes to a book clue, campaign ties live in a file a load never touches; 8 he sees counts and gaps
by kind (book titles, never story names), checks are by machine (numbers compared with the book, a
20-question quiz for the DM with only the pack).

**Treated as settled from standing rules (told to him, not asked):** he never reviews a load's output
(spoilers, counts only); actors only from a stat block; nothing GM-only in a Foundry journal; book text
stays out of the repo; the loader picks no campaign.

**Facts found (so nobody re-reads):**
- Night of Blood was deleted from the world on Dustin's word 2026-11-19 (scenes 1 to 4, its NPCs and maps);
  no reason is on file. The roadmap, `campaign-arc.md` and the campaign log still have it as the first
  adventure. Leftovers naming its scenes: `dm-kit/foundry/build-ambience.js`, `set-note-icons.js`.
- The DM guide's Scene Maker section already allows "a book scene's own people" on a map; question 6 asks
  him to pick empty maps over that.
- The PC allow-list already covers `node dm-kit/build-test/*`, so a load's PC scripts go there and need no
  new allow-list line.
- Scene Maker places are scenes in the folder "Places", found by name; `cast` takes a whole list in one call;
  `open ... go: false` prepares a place quietly.
- The cloud book copy (`/mnt/project-files/wfrp-library/text/`) holds the PDF books only; module journal
  text (`foundry_<module>.txt`) is on the PC in `dm-kit/books/`.
- Overlaps campaign-memory ticket #12 (how the plan stays small): the draft keeps outline plus current part
  under 12 KB to fit issue #8's 14 KB plan share.

Related: [[night-of-blood]], [[world-cli-design]], [[map-maker-design]], [[handouts-design]],
[[campaign-memory-reading]], [[world-timeline-design]], [[token-placement-design]], [[build-queue]]
