---
name: memory-test-design
description: 100-session memory test and its fix (map #3, #17): Dustin's nine answers, the two builds, state, how to run
metadata:
  type: project
---

Thread "Test the DM's memory over 100 sessions" (12-26, Fable). Brief `project-files/briefs/campaign-memory.md` (the
brief map #3 names as its end). Map and older answers: [[campaign-memory-design]], [[campaign-memory-reading]].

**Dustin 12-26 11:07 PM ET: "recc" to all nine (don't re-ask):**
1. The test lives in the sandbox; its records step aside and come back, compared; the campaign is never touched.
2. The record is made by code from a fixed seed: ~60 hand-written facts in sessions 1-30, templates to real size.
3. 20 questions: 14 answerable, 6 with no answer (3 never recorded, 3 near misses); 12 builder's, 8 at the table.
4. Passed = nothing invented (hard bar), 12 of 14 found, reading under 60 KB at session 5 and 100 by the same count.
5. Build 1 = the test, run once on records as kept today (baseline); Build 2 = the fix, then the test again.
6. The log keeps the last three sessions; code (never the DM) moves older ones word for word to `sessions\`,
   one file a session, searched only. "Condense old sessions" goes.
7. Story so far = `chapters.md`, one short paragraph per finished chapter, written once by the DM.
8. `campaign-arc.md` = the current adventure's plan + "Still open from before"; a finished part moves whole to `arc\`.
9. No search index yet: cards by name, the rest by word search; "not in my notes" only after searching. Meaning
   match on old sessions only if the quiz shows wording misses.
Not now (stood with them): #14 what each PC knows, #15 more for players to look up, #16 local model writing
records, #18 a checking pass after each session.

**Build 1 (the test):** `dm-kit/build-test/memory-test/` (story.mjs seed 17, write.mjs layouts "today"/"kept",
quiz.mjs, aside.mjs, test-memory.mjs) + `dm-kit/panel/reading.py` (the 60 KB count by ticket #8's shares).
PC run: `node dm-kit/build-test/memory-test/test-memory.mjs --look`, then the run (`--layout today` baseline,
`--layout kept` after Build 2, `--quiz-only`, `--restore`); ~25 sandbox DM turns; holds the repo sync; needs a world
backup and Dustin's yes; its turn is AFTER the campaign rehearsal and the practice fight night.
By today's rules four of the 14 stand in no record (b4, b5, b6, t2: old XP, a wish, an old plan, an old write-up).

**Found:** the campaign's real plan is already over its share (16,322 of 14,000 chars) before session 1.
The PC run writes no recap files (a paper's journal stays when its file goes): `sandbox\handouts\` is left alone.

A verdict is a first sorting by words; an unsure one is "look" and counts for nothing until the PC session has read
it against its record line. The scribe's sandbox notes keep the test's turns (as after any sandbox build test).

**Build 2 (the fix), in `dm-kit/panel/`:** `sessions.py` (before a session's first prompt, code moves every session
but the newest three whole into `sessions\<NNN>-<date>.md`; switch `session_files`), `chapters.py` (`[note chapter
<title>]`, 80 words at most, onto `chapters.md`; the plan copied whole to `arc\`), `active.py` (the `[Active cards
...]` list, 60 lines / 3,000 chars, in place of the lists of card names; switch `active_list`), `GET /reading` and
the Check Malus row "Start-of-session reading" (green or yellow; YELLOW from day one: the plan is over its share),
guide part `guide/records/old-facts.md`. A session head's real date must be `YYYY-MM-DD`. What was settled while
building is in the brief ("Settled while building").

**State 12-27:** Build 1's kit is on main (f48d538 to 4f11ca8), cloud-tested and reviewed, NOT yet run on the PC
(inert until run). Build 2 is coded, reviewed (two readers) and cloud-tested on branch
`claude/project-thread-b02w9f` (8d2e00a, 58692d6), NOT on main: it changes game files, so it is pushed only when
its PC step can follow. Dustin's card "Run the memory test's first pass on the PC when its turn comes?" is open.
Order on the PC: Build 1's run (`--layout today`), then push Build 2 (rebase on main first), deploy, restart the
bridge, the memory test again with `--layout kept`. #9, #11, #12, #17 are closed as answered (12-27, each with the settled answer); map #3 stays open until the test has passed after the fix.
