---
name: workflow-rules-and-skills
description: Dustin's "design with Fable, build with Opus" rule, the standing workflow rules he approved 2026-11-17, and where Matt Pocock's skills are installed
metadata:
  type: project
  modified: 2026-11-18T06:41:58.292Z
---

**Dustin's rule (his words, 2026-11-17):** "try to always design using Fable, and try to build with Opus." He asked for the design thread on Fable at "high or extra" effort. He is open to other workflow suggestions and to new skills.

**Rule set APPROVED by Dustin 2026-11-17** (thread "Set standing workflow rules and skills"; he chose "Yes, all 13 as written" on the decision card) and applied to the project instructions verbatim, so new threads carry it. Current text: /mnt/project-files/workflow-rules/current-project-instructions.md (art rule, workflow rules 1-8, five Foundry build rules, two DM rules). Rules 2 to 5 and the v14 check began as Claude's suggestions; he approved them, so treat them as his. Rules 2, 4, 5 and 8 were reworded for the repo as source of truth and applied 2026-11-18 06:46 UTC (see [[github-repo]]); the versioned copy is project-files/workflow-rules/project-instructions.md in the repo. Rule 8 CHANGED by Dustin 2026-11-19: all work happens in the GitHub repo and the PC only pulls, deploys and tests ("build with Opus" now means an Opus cloud thread writing in the repo, then the PC step); the versioned copy was brought up to date the same day.

Report artifact "Malus Workflow Rules": https://claude.ai/artifact/TZPMAfH12CURP1h3MPE7Uu (republish with that URL as `url`; stray duplicate https://claude.ai/artifact/PWDVCvpzksT8TGqCbh4bh1, delete only on Dustin's word). Still open: which of the suggested extra skills he wants (build brief, Foundry change routine, module vetting, book digest, character art; offer as propose_skills cards).

**Matt Pocock's skills (github.com/mattpocock/skills, MIT):**
- On the PC at user level since 2026-10-09: `mattpocock-skills@mattpocock` v1.3.1 (Pocock's own marketplace). Dustin's own user skills `workflow` and `workflow-lite` route to them. Do NOT also install `mattpocock-skills@claude-plugins-official` (same repo, every skill twice). Vetted 2026-11-17: plain markdown plus 2 bash templates, no hooks, no MCP.
- Dustin ADDED the plugin to his claude.ai account 2026-11-17, so cloud threads have the skills (account copy v1.2.3). On the PC nothing loads twice: Claude Code refuses the synced copy where the local one is enabled. Do NOT uninstall the PC-local copy; it is the newer one.
- **Repo set up for them** (thread "Set up Matt Pocock skills for the repo"; do not re-ask): repo `CLAUDE.md` `## Agent skills` points at `docs/agents/`. **Tickets = GitHub Issues on Orkeosaurus/malus-dm-kit** (Dustin 2026-11-19: "i want tickets to live on the repo"; replaces the 2026-11-18 markdown-files pick). `gh` on the PC (installed/signed in NOT yet checked), GitHub MCP tools in cloud threads (no `gh` there but search). Build briefs stay files in `project-files/briefs/` (rule 2); the spec issue links the brief. Labels: the five triage defaults, made on first use (`gh label create --force` first). Blocking always as a `Blocked by: #n` line. Domain docs single-context: root `CONTEXT.md` + `docs/adr/`, made lazily; project memory counts as the decision record.
- Switched off in the DM's folder, along with other plugins and the claude.ai connectors: see [[dm-folder-plugins]].

Claude Code on the PC: v2.1.325, no model pinned in user settings (default Opus), git 2.55 and Git Bash, no WSL distro.

Related: [[dm-play-setup]], [[dm-folder-plugins]]
- **STANDING RULE (Dustin, 2026-11-21): "use /mattpocock-skills:implement when building things".** In cloud threads the skill
  is synced (plugin v1.2.3) but user-invoke only (disable-model-invocation), so a build follows its steps by hand: /tdd at
  agreed seams, single test files often, the full suite once at the end, then /code-review, then commit.
