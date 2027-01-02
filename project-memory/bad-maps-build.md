---
name: bad-maps-build
description: Bad maps (#188): state, branch, how it works, its PC test, limits, what nobody has seen yet
metadata:
  type: project
---

Thread "Build maps that can be wrong", branch `claude/project-thread-p6pdt2`. Brief `project-files/briefs/bad-maps.md`,
"As built" (the full account).

**State 1-1 about 10 AM ET: CLOUD-DONE, pushed to its branch (32509df and the mend 7cca39c), NOT on main. PC test owed: his
yes asked on a card, then its turn in the PC line (after battlefields #189).** Cloud tests pass (13 of its own; a second
reader's review found ten faults, mended). Nothing has run in Foundry.

**What it is:** the travel maps show the party's own map. Grades `none`, `scratch`, `common`, `good`, `fine`; small places
only are wrong (missing, or drawn miles off; some start a false road). Covers are Foundry drawings over the same scene
(flag `world.travel.cover`), hidden when not wanted, never deleted. The DM's word: `journey {op: "map", region?, grade?,
replace?}` and `{op: "correct", place}`; guide part `dm-kit/guide/maps/party-map.md`. Looks and the city list:
`dm-kit/foundry/party-map.json`.

**Non-obvious:**
- The world switch "The party's map can be wrong" (`partyMapWrong`) is OFF and STAYS OFF until Dustin has looked at one in
  the sandbox and says yes (his answer). The PC test turns it on for its own run and puts it back.
- A Gamemaster window never draws a cover, so the scenes look untouched in his Gamemaster window: only a player login or
  the test's pictures show them (`MalusPartyMap.asPlayers(true)` on the hidden login).
- One set of hidden dice for a space: a better map is wrong in fewer of the same places. The best map held counts.
- Nobody has seen the covers. Expect a picture round: sizes and offsets are numbers in `party-map.json`.
- Limits told to Dustin: maps whose printed names code cannot read show as printed; real roads are unknown to code; on a
  picture without printed names nothing is moved.
- Before the PC test: merge main in; `scene-maker.js` meets the battlefields build there.

**PC step:** deploy, `node dm-kit/panel/claude-login.mjs`, `node dm-kit/build-test/bad-maps/test-bad-maps.mjs --trial`
(LOOK at `shots/`), then without `--trial`, then `--cleanup` on his OK. About 25 minutes, a guess.
Owed after it: his look at a sandbox night (on the page `project-files/playtest/sandbox-night.md`).

Related: [[battlefields-build]], [[build-queue]], [[ideas-design]]
