---
name: night-one-design
description: Review 1-2 findings 4, 7, 9: night one's switches, rehearsal, usage reserve; asked, facts sorted
metadata:
  type: project
---

Thread "Review the whole project" (Fable 5.2, high). Findings 4 and 7 of [[project-review-jan02]] need Dustin's answers before a brief (rule 3). **Round 1 asked 1-2 about 4:25 AM ET, five questions, no answers yet.** A "recc" takes each one's recommended answer:

1. Write ONE list of switches for the first campaign night, for him to tick. Recc: yes.
2. A rehearsal setting: a practice night in the sandbox with night one's switches. Recc: yes. The fight desk stays sandbox only until he has played a fight (his decision).
3. Builds he has not looked at: off on night one? Recc: off for what players see and hear, on for quiet book rules.
4. New builds arrive switched OFF in the campaign until he ticks them. Recc: yes.
5. Usage: once he names a date, builds stop 5 hours before the game and pause that week while the plan is over 80%. Recc: yes to both; until a date is named nothing changes, "no usage left unused" stands.

**Facts gathered while waiting** (repo `project-files/research/switches-2027-01-02.md`, main 6b73d55; nothing decided):
- Sandbox and campaign differ in four switches: fight desk (`fight-config.json`), roll desk (`roll-config.json`: rolls, nudges, watches), MAGI vote (`magi-config.json`), awards (`do-config.json`: sandbox now, campaign ask). Campaign only: session zero #140, a loaded adventure's notes #55.
- Each has a temporary override that PC tests use (`POST /fight`, `/rolldesk`, `/magi`, `/do`, `/gate`, `/rule-zero`, `/old-facts`, `/blows`; not written, gone at a bridge restart). A rehearsal setting = set them together for a night. It does not replace the campaign rehearsal, which exists ([[campaign-rehearsal-build]]: four evenings, on a copy of the world, alone plays session zero and a loaded adventure).
- The looks page (`project-files/playtest/sandbox-night.md`) holds 71 looks, not 49 (45 for one evening, 26 later; the review's 49 was the evening's tick boxes; my message to him is corrected). My sort: 22 a first night is certain to show (10 all night, 12 in any fight), 38 only at their moment, 10 not part of a first night, 1 preparation.
- Of the 22, 8 sit behind 7 switches that exist: world switches "Background sounds" (spot sounds too), "Fight sounds", "Effects on the map", "Advantage chips on the map", "Show who is Engaged on the tokens" (carries a rule), "Options note under failed rolls", and `blows-config.json`. The other 14 are core workings, rules and fixes with no switch. The 38 have almost no switches: one each would be a build each.
- Stops 1 and 2 of the page, with the sounds on, hold 19 of the 22; the rest are the music tracks #43, the XP card #97 and the tastes quiz #77.
- World switches have ONE value for sandbox and campaign. The module knows its space (`space.js`, `activeSpace()`); no shared "am I on here?" helper yet.
- The plan's use is known only on the PC (bridge `/claude-plan`, Check Malus row); cloud threads cannot read it.

**Round 2, after his first answers** (my proposal, not his): the seven switches for night one: sounds OFF until he has heard them, the other five ON (they carry game information and the practice nights played them), or strictly all off until ticked; the 38 stay on; a new build's switch lives in one helper per space. Attach the research page (copy at `/mnt/project-files/project-review-2027-01-02/switches-2027-01-02.md`).

Not asked, on purpose: retiring the Haiku desks (after night one, with real numbers), a feature freeze, the DM's model.

Next: on his answers write `project-files/briefs/night-one.md`, then ask him where it goes in the queue. Finding 8's non-fight practice night can ride on the 50 extra practice scenes ([[practice-more-scenes-build]]).
