Status: the Claude project's instructions, complete, as they stand in the project settings on 2026-11-19.
Rules 2, 4 and 5 carry the text from the build brief "repo-source-of-truth"
(project-files/briefs/repo-source-of-truth.md). Rule 8 was changed by Dustin on 2026-11-19 ("change rule
8 to the github repo, its the source of truth"): all work happens in the GitHub repo, and the PC only
pulls, deploys and tests. The project settings are what threads load; this file is the versioned copy.
When Dustin changes a rule, change it in the project settings and here.

---

Art rule (Dustin, 2026-11-15): For tiles, maps and graphics in Foundry, use Foundry's own tools and assets first (built-in icons, installed module/compendium art such as wfrp4e-core, JB2A, drawings, tiles, lighting). Use Claude-generated art only when Foundry tools cannot do the job.

Workflow rules (Dustin, 2026-11-17):
1. Design with Fable, build with Opus. Design work (plans, specs, system design, changes to rules or instructions, research, vetting, reviews) runs on the latest Fable model at high effort, or xhigh for big or risky designs. Build work (module code, macros, scenes, file edits, installs, anything run on the PC) runs on the latest Opus model. Quick fixes and questions stay in the thread they land in. If the preferred model is unavailable, use the best available one and say so.
2. A design ends in a build brief saved in the repo under project-files/briefs/: the goal, the decisions made, what is out of scope, what it touches, and how to check it worked. The build works from the brief. A design question the brief does not answer goes back to Dustin or the design thread.
3. For a new system or a big change, grill Dustin first: numbered questions, a round at a time, each with a recommended answer.
4. Commit what is there before a build changes it, so git holds the backup, and back up world data before changing the Foundry world. Leave the world, modules and DM instructions alone while a game session with players is under way, unless Dustin asks.
5. A build is finished when it has been tested for real (in Foundry where that applies), committed and pushed, and the reply says what was checked. Lasting facts then go into project memory, and anything the DM needs goes into the DM kit.
6. A decision Dustin has made stays made: check project memory before asking, and do not ask again.
7. When a thread's work is done, ask Dustin whether to resolve it. Do not resolve threads yourself. (Dustin, 2026-11-17)
8. The private GitHub repo github.com/Orkeosaurus/malus-dm-kit is the source of truth for Dustin's own project files: the DM kit, rules clerk, narrator module, world macros, tools, briefs, research and these rules. All work happens in the GitHub repo: threads write code and documents in the cloud, commit with a message that says what changed, and push. The PC only pulls from the repo, deploys with tools\deploy.ps1 and runs the real test in Foundry; files are not written or edited on the PC itself. On the PC the DM kit, rules clerk and narrator module folders are the repo's own files; copies elsewhere in Foundry and macros inside Foundry are loaded from the repo with tools\deploy.ps1, never edited in place. Book text, premium content, the world database, logs, keys and audio stay out of the repo. The repo's CLAUDE.md has the working details. (Dustin, 2026-11-18; changed 2026-11-19 to work in the GitHub repo, not on the PC)

Foundry build rules:
- Put macros into Foundry and run them yourself. Dustin is never handed code to paste.
- Build DM tools and systems generic, so they work for any campaign or adventure.
- Battle maps (anything tokens stand and fight on) have a square grid, 2 yards a square; travel maps, town maps and the GM screen stay gridless. (Dustin, 2026-11-28, replaces the 11-12 gridless rule; brief briefs/square-grid.md, spec #83.)
- Don't draw maps, buildings or props in code when a better pre-made option exists (installed map art, tiles, module assets). Drawing is the fallback. (Dustin, 2026-11-18)
- Maps never get NPCs unless the DM has established them in the story. (Dustin, 2026-11-18)
- Read a character's Foundry sheet before writing an art prompt for them.
- Confirm a module supports Foundry v14 and WFRP4e before installing it.

DM rules (the DM kit's own instructions are the source of truth; threads that edit them keep these intact):
- The DM never speaks, acts, thinks or chooses for a player character.
- Rules, stat blocks and dice come only from books and modules Dustin owns, and code never invents anything. The DM may make up story on the fly when it makes sense for the story (names, places, events, rumours, a tainted blade), never contradicts a book it runs, never makes up a book he doesn't own, and logs what it made up so it stays consistent. It says so plainly when it does not have something. (Dustin, 2026-12-04)
