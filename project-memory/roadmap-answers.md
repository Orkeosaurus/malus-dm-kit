---
name: roadmap-answers
description: Roadmap page artifact (2026-11-26, URL inside), the out-of-date roadmap.md, and Dustin's four roadmap answers of 2026-11-19 (no freeze, two small fixes, no guide slimming, Miri's bow at session zero)
metadata:
  type: project
---

ROADMAP (2026-11-19, thread "Make a full project roadmap"): project-files/roadmap.md in the repo (done / in progress / next / later, dependencies, what needs Dustin). Read it before proposing new work. Order: map rebuild fix, sandbox Build 1, one sandbox night, fixes, Build 2, session zero, Night of Blood.

DUSTIN'S ANSWERS 2026-11-19 ("1. No. 3. No 2. Yes. 4. Yes"; don't re-ask):
1. NO feature freeze before the first real session; new features go ahead when he asks.
2. YES do the two small video-findings fixes (--disallowedTools Bash in bridge.py; guide note on the Condition bug) in the first fix thread that touches those files.
3. NO to slimming the DM guide (102 KB). CHANGED by him 2026-12-03 (guide 204 KB): rarely needed sections move to look-up files, see [[dm-start-reading]].
4. YES Miri's bow is settled in session zero with Sable.

ROADMAP PAGE (2026-11-26, thread "Build a roadmap page", Dustin: "build a roadmap artifact"): a private, read-only
artifact "Malus Roadmap" at https://claude.ai/artifact/4qhPiVsCQJWavpKLnzYmbB (live today, PC bench in order, build
queue, designed not placed, waiting on Dustin, open design questions, ideas filed, known faults, already live, parked).
Source file /mnt/project-files/roadmap/malus-roadmap.html. It does not update itself: to refresh it, edit that file
and publish with the Artifact tool passing this URL as `url` (never make a second one). No timeline event data or
adventure plot on it. project-files/roadmap.md is OUT OF DATE (written 2026-11-19); Dustin was told, it was left as
is, not rewritten: ask him before rewriting it.
Last refreshed 2026-12-28 04:34 UTC (state at 11:50 PM ET 12-27; before that 12-03). Since 12-28 the source file is a whole HTML page (doctype, title, claude:search tag): publish it with the artifacts tool `publish_files`, slug 1f180259-6179-45ac-85cd-d9f180fc0b36, base_version from `get_artifact`, file served as index.html (copy it into the working folder first). The page no longer says "The Runner's Warrant" (no campaign name). Nothing wakes this
thread when a build lands, so the page goes stale: refresh it the same way whenever Dustin asks about the roadmap
and the date on the page is old. Sources that worked: MEMORY.md, build-queue.md, each build note's description
line, `gh api repos/Orkeosaurus/malus-dm-kit/issues`.

Related: [[sandbox-design]], [[video-findings-design]], [[party-characters-and-art]].
