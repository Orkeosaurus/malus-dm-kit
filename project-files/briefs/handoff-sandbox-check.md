# The Sandbox check (test sandbox Build 2, #36): PC step

Thread "Build the sandbox check" (2026-11-27). Dustin: "work on the open ones". Brief: `test-sandbox.md`, "What to
build (build 2)".

## What it is
A managed GM macro "Sandbox check" (Macros > Sandbox) that, with nobody playing, resets the sandbox, fires every
tool once on it with `space: "sandbox"`, checks what each answer says (not only that no error came), proves the date
switch both ways, resets again, proves the campaign untouched, and leaves a green and red page at
`http://127.0.0.1:30777/sandbox-check-page` and `panel\logs\sandbox-check-last.json`. Each red line is a finding in
`sandbox\findings` (kind "sandbox check"). Check Malus gets a "Sandbox check" line from the last run (red only when the
campaign changed, yellow for red tool lines).

- Run: `{action: "run"}`; `dm: true` adds the one DM line (spends a turn); `force: true` runs while the campaign was
  played from the Gamemaster window in the last half hour (never with a player logged in); `only: ["<id or group>"]`
  fires just those. `{action: "list"}` names its lines.
- What it fires is data: `dm-kit/sandbox/check.json` (115 tool lines, 17 bridge endpoints). A later build that adds a
  DM Helper or Scene Maker action must add a line there or name it in `notFired`: the node test fails otherwise.
- What it makes and takes out again in the same run: scenes named "zz Sandbox check: ..." (flag `sandboxCheck`,
  sandbox scenes only), the hireling it hires, the card "Sandbox Tester", a pinned paper and a recap (the reset), a
  whisper that is only a rules line (cleared, its chat lines deleted), its own bug report, a world test event, the
  chat lines this login posted during the run.

## What changed
- `dm-kit/foundry/sandbox-check.js` (the macro's code), `foundry-macros/sandbox-check.js` (its loader),
  `foundry-macros/macros.json` (id jYXwF2hwGZ46Fvc3), `tools/deploy-map.json` (sandbox-check.js, check.json).
- `dm-kit/sandbox/check.json` (what it fires).
- `dm-kit/panel/sandbox_check.py`; `bridge.py`: GET `/sandbox-check`, GET `/sandbox-check-page`, POST `/sandbox-check`
  {op: files, files-clear, whisper, whisper-state, whisper-clear, finding-clear, report}.
- `dm-kit/panel/check_malus.py`: the "Sandbox check" line after "Campaign date"; `render` takes a page title.
- `dm-kit/sandbox/SANDBOX.md` is unchanged: it is at its size limit (8 KB), and the check's one DM line says what it is.
- Tests: `dm-kit/panel/test_sandbox_check.py`, `tools/test/sandbox-check.test.mjs`;
  the PC test `dm-kit/build-test/sandbox/test-check.mjs`.

## Status
PASSED on the PC 2026-11-27 (main ce5278e, which holds 82481d3): every check in test-check.mjs passed. The run took about 25 s: all 143 lines green; with "YouTube Music" renamed only yt-status went red; the campaign the same before and after, from inside and outside. The first PC step (5264684) had one red line, dh-adventure-list, whose expectation was wrong (finding #66, fixed in 82481d3).

## PC step (docs/agents/pc-step.md steps 1-3, then)
The bridge must run the new `bridge.py` to serve the new endpoints: `node dm-kit/build-test/resume-rule/restart-bridge.mjs`
(refuses mid-turn). Dustin's Gamemaster window must be open (it does the date switch, the Do lines, the papers, the people journal and the
whispers). Back up the world first (Start Malus makes a dated backup).
1. `node dm-kit/build-test/sandbox/test-check.mjs` (takes 10 to 30 minutes): the macro lists its lines; a run that is
   all green and its record says so; "YouTube Music" renamed for one run goes red on `yt-status` only, the campaign
   comparison still passes, the macro is named back and the run's finding taken out again; the campaign seen from
   outside (real PCs, its date, its helper journal, its scenes, the active scene) is the same before and after.
2. Report every line, and the green run's text in full when a line is red (each red line names what it got).
