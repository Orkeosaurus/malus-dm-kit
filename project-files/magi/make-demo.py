#!/usr/bin/env python3
"""Makes magi-demo.html, the sample MAGI board Dustin can send to others, from the real board magi-system.html.

The sample reads nothing and sends nothing: no desktop permissions, no connection to any PC, no shared status. Made-up
jobs play on a loop, and an "Emergency drill" button shows the red screen and the alarm on demand.
Run it again after a change to the real board:  python3 project-files/magi/make-demo.py
Each swap must match exactly as often as it says (once unless marked), so a change to the real board that breaks one stops the script instead of
writing a half-made sample.
"""
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
src = (HERE / "magi-system.html").read_text(encoding="utf-8")


def cut(text, start, end):
    """The text from start up to (not including) end; both markers must appear once."""
    a = text.index(start)
    b = text.index(end, a)
    assert text.count(start) == 1, start
    return text[a:b]


LOOP_JS = r'''// The sample: made-up jobs on a loop. This page reads nothing and sends nothing.
const LOOP = [
  [2, { casper: ["ready", "Waiting for the table"], balthasar: ["ready", "Gatekeeper warm"], melchior: ["ready", "Running on the graphics card"] }],
  [1.5, { balthasar: ["working", "sorting a typed line"] }],
  [2, { balthasar: ["discussion", "passed a line to Casper"], casper: ["discussion", "taking it from Balthasar"] }, ["balthasar", "sorted a typed line", "discussion", "casper"]],
  [3, { balthasar: ["ready", "Gatekeeper warm"], casper: ["working", "thinking \u00b7 campaign"] }],
  [2.5, { casper: ["approval", "answered the table"] }, ["casper", "answered the table", "approval"]],
  [1.5, { casper: ["ready", "Waiting for the table"], balthasar: ["working", "reading a roll"] }],
  [2, { balthasar: ["approval", "told a roll"] }, ["balthasar", "told a roll", "approval"]],
  [2, { balthasar: ["ready", "Gatekeeper warm"], melchior: ["working", "looking up a rule"] }],
  [2, { melchior: ["approval", "found the rule"] }, ["melchior", "looked up a rule", "approval"]],
  [1.5, { melchior: ["ready", "Running on the graphics card"], balthasar: ["working", "sorting table talk"] }],
  [2.5, { balthasar: ["reservation", "held table talk for later"] }, ["balthasar", "held table talk", "reservation"]],
  [3, { balthasar: ["working", "running a fight turn"], casper: ["working", "thinking \u00b7 campaign"] }],
  [2, { balthasar: ["discussion", "handed the fight back"], casper: ["discussion", "taking the fight back"] }, ["balthasar", "handed a fight back", "discussion", "casper"]],
  [2.5, { balthasar: ["ready", "Gatekeeper warm"], casper: ["approval", "told how the fight ended"] }, ["casper", "told how the fight ended", "approval"]],
  [2.5, { casper: ["ready", "Waiting for the table"], melchior: ["working", "writing the night's notes"] }],
  [2, { melchior: ["approval", "wrote the night's notes"] }, ["melchior", "wrote the night's notes", "approval"]],
  [1.5, { melchior: ["ready", "Running on the graphics card"], balthasar: ["working", "telling a roll"] }],
  [2.5, { balthasar: ["opposite", "a roll it could not tell"] }, ["balthasar", "failed to tell a roll", "opposite"]],
  [2, { balthasar: ["ready", "Gatekeeper warm"], melchior: ["off", "Resting"] }],
  [1.5, { balthasar: ["working", "picking the music"] }],
  [2.5, { balthasar: ["approval", "picked the music"] }, ["balthasar", "picked the music", "approval"]],
  [4, { balthasar: ["discussion", "weighing a big call"], casper: ["discussion", "thinking \u00b7 campaign"], melchior: ["discussion", "holding a vote"] }, null, "running"],
  [8, { balthasar: ["approval", "B: It drags the fallen man off"], casper: ["opposite", "A: It finishes him where he lies"], melchior: ["approval", "B: It drags the fallen man off"] }, null, "done"]
];
@@VOTE@@
// A few earlier jobs, so the log isn't empty when the page opens.
const EARLIER = [[240, "melchior", "looked up a rule", "approval"], [185, "balthasar", "sorted a typed line", "discussion", "casper"],
  [150, "casper", "answered the table", "approval"], [95, "balthasar", "told a roll", "approval"], [40, "casper", "answered the table", "approval"]];
function seed() {
  const now = Date.now() / 1000;
  for (const [ago, mind, job, v, w] of EARLIER) {
    const r = { t: now - ago, mind, job, mode: "campaign", v, w: w || "" };
    S.recent.unshift(r); S.minds[mind] = { ...(S.minds[mind] || {}), last: r };
  }
}
let li = 0, drillOn = false, drillN = 0;
function stepLoop() {
  const [wait, set, job, vote] = LOOP[li];
  li = (li + 1) % LOOP.length;
  if (!drillOn) {
    for (const [k, [s, doing]] of Object.entries(set)) S.minds[k] = { ...(S.minds[k] || {}), s, doing };
    const mOff = S.minds.melchior?.s === "off";
    for (const k of KEYS) S.minds[k] = { ...(S.minds[k] || {}), chip: k === "melchior" && mOff ? "Balthasar standing in" : k === "balthasar" && mOff ? "Standing in for Melchior" : "" };
    if (vote) S.vote = sampleVote(vote);
    if (job) {
      const r = { t: Date.now() / 1000, mind: job[0], job: job[1], mode: "campaign", v: job[2] || "", w: job[3] || "" };
      S.recent.unshift(r); S.recent.length = Math.min(S.recent.length, 14);
      S.minds[job[0]] = { ...S.minds[job[0]], last: r };
      const ext = S.codes.ext + (job[0] === "casper" ? 4 : 0);
      S.codes = { ...S.codes, code: S.codes.code + 1, ext: ext > 160 ? 42 : ext };
    }
    render();
  }
  setTimeout(stepLoop, wait * 1000);
}
function runSample() {
  if (drillOn) return;
  drillOn = true; drillN++;
  ctx();
  const keep = JSON.parse(JSON.stringify(S.minds));
  S.emerg = [{ id: "drill" + drillN, text: "Drill: Foundry is running but the DM's bridge isn't answering: the table has no DM." }];
  for (const k of KEYS) S.minds[k] = { ...(S.minds[k] || {}), s: "off", doing: "The bridge isn't answering", chip: "" };
  alarm(); render();
  setTimeout(() => { S.emerg = []; S.minds = keep; drillOn = false; render(); }, 8000);
}
'''

# The sample vote is the real board's own.
LOOP_JS = LOOP_JS.replace("@@VOTE@@\n", cut(src, "const SAMPLE_VOTE = {", "function runSample() {"))

SWAPS = [
    # The page's name and what search says about it.
    ("<title>MAGI system</title>", "<title>MAGI system (sample)</title>"),
    ('content="A live status board for three AI helpers', 'content="A sample of a status board for three AI helpers'),
    # No desktop permissions: this page never asks to read a computer.
    ('<script type="application/json" id="claude-artifacts-manifest">{"permissions":["full-access","overlay","notifications"]}</script>\n', ""),
    # Settings keeps the alarm; the PC addresses stay hidden and blank.
    (' <label for="cfg-bridge">Bridge address on the PC</label>', ' <div hidden>\n <label for="cfg-bridge">Bridge address on the PC</label>'),
    (' <input id="cfg-foundry" autocomplete="off" spellcheck="false">\n', ' <input id="cfg-foundry" autocomplete="off" spellcheck="false">\n </div>\n'),
    ('const DEF = { bridge: "http://127.0.0.1:30777", logs: "J:\\\\warhammer fantasy roleplay\\\\Malus DM\\\\panel\\\\logs", foundry: "http://localhost:30000", alarm: true };',
     'const DEF = { bridge: "", logs: "", foundry: "", alarm: true };'),
    ('<button type="button" id="cfg-reset">Defaults</button>', '<button type="button" id="cfg-reset" hidden>Defaults</button>'),
    # Wording for a sample.
    ("Waiting for the MAGI app on the PC", "Starting the sample", 3),
    ('<p class="note">Live on the PC once installed: what each of the three is doing, as it happens, from the DM\'s bridge. Whispers and secrets never show here.</p>',
     '<p class="note">A sample: the jobs are made up and play on a loop. This page reads nothing from any computer and sends nothing anywhere.</p>'),
    ('<div id="src" data-k="none">No data yet</div>', '<div id="src" data-k="sample">Sample: made-up jobs, not a real table</div>'),
    ('<button id="demo" type="button">Sample run</button>', '<button id="demo" type="button">Emergency drill</button>'),
    # The loop replaces the one-off sample run.
    (cut(src, "// A sample run: made-up jobs to show the look.", "function drawIcon() {"), LOOP_JS + "\n"),
    # The PC-reading code goes: the bridge and log readers, the shared status, the desktop app and its buttons.
    (cut(src, "function compute(", "const okUrl"), ""),
    (cut(src, "// A job's verdict shows on its block", "// A sample run: made-up jobs to show the look."), ""),
    (cut(src, "function drawIcon() {", '$("#demo").addEventListener'), ""),
    (' <button id="inst" type="button" hidden>Install as app</button>\n <button id="conn" type="button" hidden>Connect to the PC</button>\n', ""),
    ('<button id="pin" type="button" hidden>Pin on top</button>', ""),
    # Never connect: no desktop, no shared status; start the loop instead.
    ("bootDesktop().catch(() => {});\nbootDb().catch(() => {});\n",
     'demoOn = true;\nS.src = "sample"; S.srcText = "Sample: made-up jobs, not a real table"; S.codes = { code: 41, file: "MAGI_CMP", ext: 96 };\nseed();\nstepLoop();\n'),
]

out = src
for old, new, *times in SWAPS:
    want = times[0] if times else 1
    n = out.count(old)
    if n != want:
        sys.exit(f"make-demo: expected {want} match(es), found {n}: {old[:80]!r}")
    out = out.replace(old, new)

for gone in ("claude-artifacts-manifest", "J:\\\\", "30777", "bootDesktop", "bootDb", "readFile", "exec(", "MalusRepoSync", "auth status"):
    if gone in out:
        sys.exit(f"make-demo: {gone!r} is still in the sample")

(HERE / "magi-demo.html").write_text(out, encoding="utf-8")
print("wrote", HERE / "magi-demo.html", len(out), "bytes")
