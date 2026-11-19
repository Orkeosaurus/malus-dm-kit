# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues on `Orkeosaurus/malus-dm-kit` (Dustin,
2026-11-19: "i want tickets to live on the repo"). Work is still talked through in Dustin's Claude
project threads; the issues are where it gets written down.

## Two ways in

- **On the PC**: the `gh` CLI, run inside the clone (it infers the repo from `git remote -v`).
  Not yet checked that `gh` is installed and signed in there; if it isn't, say so and use the
  GitHub page or a cloud thread.
- **In a cloud thread**: `gh` only does search there, so use the GitHub MCP tools: `issue_write`
  (create, update, close, labels, `parent_issue_number` for a child), `issue_read` (get,
  get_comments, get_sub_issues, get_labels), `list_issues`, `add_issue_comment`, `sub_issue_write`.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."` (heredoc for multi-line bodies),
  or `issue_write` with `method: create`.
- **Read an issue**: `gh issue view <number> --comments`, also fetching labels; or `issue_read`
  `get` and `get_comments`.
- **List issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'`
  with `--label` and `--state` filters; or `list_issues` with `labels` and `state`.
- **Comment on an issue**: `gh issue comment <number> --body "..."`, or `add_issue_comment`.
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`,
  or `issue_write` `update` with the full new `labels` list.
- **Labels are made on first use.** With `gh`, run `gh label create "<name>" --force` before the
  first `--add-label` of a new label, because `gh` refuses a label the repo doesn't have yet.
- **Close**: `gh issue close <number> --comment "..."`, or `issue_write` with `state: closed` and a
  `state_reason`.
- **Assignee**: `Orkeosaurus` is the only account; `@me` means the same with `gh`.

## Specs and build briefs

Workflow rule 2 still holds: a design's build brief is a file in `project-files/briefs/<slug>.md`.
When a skill publishes a spec, write that file (it must carry the brief's five parts: the goal,
the decisions made, what is out of scope, what it touches, how to check it worked), commit and push
it, then open the spec issue with a link to the file. Tickets for that spec are sub-issues of it.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

When set to `yes`, PRs run through the same labels and states as issues, using the `gh pr` equivalents:

- **Read a PR**: `gh pr view <number> --comments` and `gh pr diff <number>` for the diff.
- **List external PRs for triage**: `gh pr list --state open --json number,title,body,labels,author,authorAssociation,comments` then keep only `authorAssociation` of `CONTRIBUTOR`, `FIRST_TIME_CONTRIBUTOR`, or `NONE` (drop `OWNER`/`MEMBER`/`COLLABORATOR`).
- **Comment / label / close**: `gh pr comment`, `gh pr edit --add-label`/`--remove-label`, `gh pr close`.

GitHub shares one number space across issues and PRs, so a bare `#42` may be either: resolve with `gh pr view 42` and fall back to `gh issue view 42`.

## When a skill says "publish to the issue tracker"

Create a GitHub issue (for a spec, write the brief file first; see above).

## When a skill says "fetch the relevant ticket"

Run `gh issue view <number> --comments`, or `issue_read` `get` and `get_comments`.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body.
- **Child ticket**: a sub-issue of the map (`issue_write` `create` with `parent_issue_number`, or
  `gh api` on the sub-issues endpoint). Labels: `wayfinder:<type>`
  (`research`/`prototype`/`grilling`/`task`). Once claimed, the ticket is assigned to `Orkeosaurus`.
- **Blocking**: always put a `Blocked by: #<n>, #<n>` line at the top of the child body, so it
  works from a cloud thread too. On the PC, also add GitHub's native dependency:
  `gh api --method POST repos/Orkeosaurus/malus-dm-kit/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`,
  where `<blocker-db-id>` is the blocker's numeric database id
  (`gh api repos/Orkeosaurus/malus-dm-kit/issues/<n> --jq .id`, not the `#number`). A ticket is
  unblocked when every blocker is closed.
- **Frontier query**: list the map's open sub-issues, drop any with an open blocker or an
  assignee; first in map order wins.
- **Claim**: assign the ticket to `Orkeosaurus` (`gh issue edit <n> --add-assignee @me`, or
  `issue_write` `update` with `assignees`), the session's first write.
- **Resolve**: comment the answer, close the issue, then append a context pointer (gist + link) to
  the map's Decisions-so-far.
