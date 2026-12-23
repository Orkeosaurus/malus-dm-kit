// A waiting adventure's cards stay out of the DM's prompts (2026-12-03, thread "Stop the DM reading irrelevant
// adventures"): the PC step's live part. Runs the kit's own panel\npc_cards.py and panel\adventures.py on the DM's
// real cards (npcs\*.md), the real packs (adventures\) and the bridge's real copy of the adventure state
// (panel\state-adventures.json), and checks:
//   1. a card a load wrote for an adventure still waiting to be started is not in the first prompt's list of names
//      and is not handed over when a prompt names its NPC, unless the card says met: true;
//   2. every other card is handed over when named, as before;
//   3. once that adventure is started (tried in memory only), its cards come back, by name and in the list;
//   4. with the table on a map the waiting pack prepared (in memory only), its cards come too.
// It only reads: nothing is written, the adventure state is not changed, the DM's conversation is not touched. Then
// it says whether the running bridge already has these files (the restart is
// `node dm-kit/build-test/resume-rule/restart-bridge.mjs`).
//
//   node dm-kit/build-test/npc-cards/in-play.mjs
//
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed. It prints counts and pack
// slugs, never an NPC's name: Dustin plays in this game. Windows for the bridge check (netstat, PowerShell); the card
// checks run anywhere with `python` on PATH. GENERIC: it knows no adventure. Imports nothing from tools/.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const PORT = 30777;
const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
const PANEL = path.join(KIT, "panel");
const FILES = ["npc_cards.py", "adventures.py", "bridge.py", "bridge_prompt.py", "bridge_records.py"].map((f) => path.join(PANEL, f));
let failed = 0;
const pass = (what, info = "") => console.log(`PASS ${what}${info ? `: ${info}` : ""}`);
const fail = (what, info = "") => { failed++; console.log(`FAIL ${what}${info ? `: ${info}` : ""}`); };
const note = (what) => console.log(`INFO ${what}`);

// Python side: the real files through the kit's modules; the answer is ASCII JSON of counts and slugs only.
const PY = String.raw`
import json, re, sys
panel, npcs, advdir, statefile = sys.argv[1:5]
sys.path.insert(0, panel)
import npc_cards as N
import adventures as A

cards = N.load(npcs, log=lambda m: None)
try:
    with open(statefile, encoding="utf-8") as f:
        raw = json.load(f)
except (OSError, ValueError):
    raw = {}
state = A.clean_state(raw.get("campaign") if isinstance(raw, dict) else None)
packs = A.load(advdir)

def listed(play):
    b = N.Recall(npcs).block(["hello"], first=True, in_play=play)
    line = b.split(N.NAMES_HEADER + "\n")[1] if N.NAMES_HEADER in b else ""
    line = re.sub(r"\. \d+ older cards? not listed:.*$", "", line, flags=re.S)
    return set(x for x in line.split(", ") if x)

def handed(c, play):
    return ("npcs\\" + c["slug"] + ".md") in N.Recall(npcs).block(["we ask about " + c["name"]], in_play=play)

def check(play, want_in, want_out):
    """Slugs that came when they should not, and that did not come when they should (by name; in the list too
    while the list is under its cap)."""
    names = listed(play)
    under_cap = sum(1 for c in cards.values() if not N.out_of_play(c, play)) <= N.MAX_NAMES
    leaked = [c["slug"] for c in want_out if handed(c, play) or c["name"] in names]
    lost = [c["slug"] for c in want_in if not handed(c, play) or (under_cap and c["name"] not in names)]
    return {"leaked": len(leaked), "lost": len(lost)}

play = A.in_play(packs, state)
by_pack = {}
for c in cards.values():
    if c["adventure"]:
        by_pack.setdefault(c["adventure"], []).append(c)
held = [c for c in cards.values() if N.out_of_play(c, play)]
rest = [c for c in cards.values() if not N.out_of_play(c, play)]
out = {"cards": len(cards), "own": sum(1 for c in cards.values() if not c["adventure"]),
       "packs": {s: {"state": (state.get(s) or {}).get("state", "waiting"), "cards": len(by_pack.get(s, [])),
                     "met": sum(1 for c in by_pack.get(s, []) if c["met"])} for s in sorted(set(packs) | set(by_pack))},
       "held": len(held), "now": check(play, rest, held), "started": {}, "on_map": {}}
for s in sorted(packs):
    if s in play or not by_pack.get(s):
        continue
    mine = by_pack[s]
    others = [c for c in held if c["adventure"] != s]
    out["started"][s] = check(play | {s}, mine, others)
    place = next((x["place"] for x in packs[s]["scenes"] if x["place"]), None)
    if place:
        out["on_map"][s] = check(A.in_play(packs, state, place), mine, others)
print(json.dumps(out))
`;

function ps(script) {
  const enc = Buffer.from(script, "utf16le").toString("base64");
  return execFileSync("powershell", ["-NoProfile", "-NonInteractive", "-EncodedCommand", enc], { encoding: "utf8" }).trim();
}

function bridgeStarted() {
  // start time (ms) of the program listening on 127.0.0.1:30777, or null
  const out = execFileSync("netstat", ["-ano", "-p", "TCP"], { encoding: "utf8" });
  const line = out.split(/\r?\n/).find((l) => /LISTENING/i.test(l) && new RegExp(`[:.]${PORT}\\s`).test(l));
  if (!line) return null;
  const pid = Number(line.trim().split(/\s+/).pop());
  const t = ps(`$p = Get-CimInstance Win32_Process -Filter "ProcessId=${pid}"
if ($p) { $p.CreationDate.ToUniversalTime().ToString('o') }`);
  return t ? { pid, started: Date.parse(t) } : null;
}

const clean = (r) => r.leaked === 0 && r.lost === 0;
const told = (r) => `${r.leaked} came that should not, ${r.lost} did not come that should`;

function main() {
  // 1. the build is on disk
  const has = (f, s) => fs.readFileSync(path.join(PANEL, f), "utf8").includes(s);
  if (has("npc_cards.py", "def out_of_play") && has("adventures.py", "def in_play") && has("bridge_records.py", "def adventures_in_play")) {
    pass("the panel files on disk have the change");
  } else { fail("the panel files on disk have the change", "not found: has the push been taken in?"); return; }

  // 2. the real cards, packs and state, through the real modules
  let r;
  try {
    r = JSON.parse(execFileSync("python", ["-c", PY, PANEL, path.join(KIT, "npcs"), path.join(KIT, "adventures"),
      path.join(PANEL, "state-adventures.json")], { encoding: "utf8" }).trim());
  } catch (e) {
    fail("the modules run on the DM's cards and packs", String(e.stderr || e.message).trim());
    return;
  }
  note(`${r.cards} card(s) in npcs\\: ${r.own} of the DM's own, ${r.cards - r.own} written by loads`);
  for (const [slug, p] of Object.entries(r.packs)) note(`pack ${slug}: ${p.state}, ${p.cards} card(s), ${p.met} met`);
  note(`${r.held} card(s) are out of play now`);
  if (!r.cards) { fail("the DM's cards load", "no card in npcs\\"); return; }

  if (r.now.leaked === 0) pass("no waiting adventure's unmet card reaches the DM", `${r.held} kept out of the list and not handed over when named`);
  else fail("no waiting adventure's unmet card reaches the DM", told(r.now));
  if (r.now.lost === 0) pass("every other card is handed over when named and is in the list", `${r.cards - r.held}`);
  else fail("every other card is handed over when named and is in the list", told(r.now));

  const waiting = Object.keys(r.started);
  if (!waiting.length) note("no waiting pack has cards, so the started and on-its-map checks have nothing to try; the unit tests cover them");
  for (const slug of waiting) {
    if (clean(r.started[slug])) pass(`once ${slug} is started its cards come, and no other waiting pack's`);
    else fail(`once ${slug} is started its cards come, and no other waiting pack's`, told(r.started[slug]));
    if (!r.on_map[slug]) note(`${slug} has no place with a map, so the on-its-map check has nothing to try`);
    else if (clean(r.on_map[slug])) pass(`with the table on a map ${slug} prepared, its cards come`);
    else fail(`with the table on a map ${slug} prepared, its cards come`, told(r.on_map[slug]));
  }

  // 3. does the running bridge have these files?
  try {
    const b = bridgeStarted();
    const fileTime = Math.max(...FILES.map((f) => fs.statSync(f).mtimeMs));
    if (!b) note("no bridge running on port 30777: the next Start Malus loads these files");
    else if (b.started > fileTime) pass("the running bridge has these files", `pid ${b.pid}, started ${new Date(b.started).toLocaleString()}`);
    else fail("the running bridge has these files", `it (pid ${b.pid}, started ${new Date(b.started).toLocaleString()}) is older: restart it with node dm-kit/build-test/resume-rule/restart-bridge.mjs, then run this again`);
  } catch (e) {
    note(`bridge check skipped: ${String(e.message).split("\n")[0]}`);
  }
}

try { main(); } catch (e) { fail("in-play", e.stack || String(e)); }
console.log(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exitCode = failed ? 1 : 0;
