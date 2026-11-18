# Issue tracker: markdown files in the repo

Issues and specs for this repo live as markdown files under `project-files/briefs/`, next to the
build briefs. GitHub Issues are not used. Work is talked through in Dustin's Claude project
threads; this folder is where it gets written down, so the briefs, specs and tickets sit in one place.

## Conventions

- One feature per slug. The spec is the build brief at `project-files/briefs/<feature-slug>.md`.
  The briefs already there are specs too.
- A spec is also a build brief (workflow rule 2 in `project-files/workflow-rules/project-instructions.md`),
  so besides the skill's own template it must say: the goal, the decisions made, what is out of
  scope, what it touches (name the parts: DM kit, rules clerk, narrator module, world macros,
  the Foundry world), and how to check it worked.
- Implementation issues are one file per ticket at
  `project-files/briefs/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`, never a single
  combined tickets file.
- Triage state is recorded as a `Status:` line near the top of each issue file (see
  `triage-labels.md` for the role strings).
- Comments and conversation history append to the bottom of the file under a `## Comments` heading.
- These are documents, so cloud threads may write them. Commit straight to `main` after
  `git pull --rebase`, with a message that names the feature (see `CLAUDE.md`).

## When a skill says "publish to the issue tracker"

Create a new file under `project-files/briefs/` (the spec) or `project-files/briefs/<feature-slug>/issues/`
(a ticket), creating the directory if needed, then commit and push it.

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. Dustin will normally give the path, the brief's name or the
ticket number directly.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket.

- **Map**: `project-files/briefs/<effort>/map.md` (the Notes / Decisions-so-far / Fog body).
- **Child ticket**: `project-files/briefs/<effort>/issues/NN-<slug>.md`, numbered from `01`, with
  the question in the body. A `Type:` line records the ticket type
  (`research`/`prototype`/`grilling`/`task`); a `Status:` line records `claimed`/`resolved`.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when every file it
  lists is `resolved`.
- **Frontier**: scan `project-files/briefs/<effort>/issues/` for files that are open, unblocked and
  unclaimed; first by number wins.
- **Claim**: set `Status: claimed`, save, commit and push before any other work.
- **Resolve**: append the answer under an `## Answer` heading, set `Status: resolved`, then append
  a context pointer (gist + link) to the map's Decisions-so-far in `map.md`.
