---
name: branch-tidy
description: GitHub branches sorted 1-2 (282): the list, what may be deleted, his card; read before deleting
metadata:
  type: project
---

Review 1-2 finding 10, thread "Review the whole project". **Nothing deleted; a delete needs Dustin's own yes** (coordinator 1-2; a bulk delete). His card asked 1-2 about 4:25 AM ET (`cmsg_01KARzM13gEMfH6PzGapfBBVW3qk8e4gnXgKA2Lni73egY`): delete the 197 old merged ones (recommended) / those and the 14 that add nothing / keep every branch.

The list, with every branch's name and head commit: repo `project-files/research/branches-2027-01-02.md` (main c8cfad3; counted against main 4fd4644, 1-2 4:15 AM ET). 282 branches besides main:
- 197 fully on main and untouched for over a week: proposed. Put one back with `git push origin <commit>:refs/heads/<branch>`.
- 55 fully on main but left alone: 54 touched in the last week (open threads among them) and claude/project-thread-vzx3zx, which the queue still names for the parked rewrite #117.
- 14 with own commits that add nothing (a trial merge, `git merge-tree --write-tree origin/main origin/<branch>`, gives main's own tree). Deleting drops their old commits.
- 16 with work of their own: six live builds (i2x918, q93jv5, r6xktb, rre9uh, j1kgwt, 51n3cs), bqdsiq (local AI trial kit, on hold), fzvyur (the trailer's PC filming tools, only there), 8pw9fk and 9ad250 (old memory copies), six cloud/dungeon-maker* drafts of 11-18.

How to delete, after his yes: sort again first (main moves; a branch may have new commits), skip any branch whose head is no longer the listed commit or no longer an ancestor of main, then one `gh api -X DELETE repos/Orkeosaurus/malus-dm-kit/git/refs/heads/<branch>` per branch. Never a branch of a thread that is still open, never one named in build-queue.md.

The sort: `git fetch --prune origin '+refs/heads/*:refs/remotes/origin/*'` on a full clone (`git fetch --unshallow` first), then per branch `git rev-list --left-right --count origin/main...origin/<branch>` (no commit ahead = fully on main). A trial merge's verdict moves with main: 9ad250 added nothing at 3:38 AM ET and clashed at 4:15 AM ET.
