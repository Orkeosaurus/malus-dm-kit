// NPC cards going missing (2026-11-20, thread "Fix NPC cards going missing for the DM"): the PC step's live part.
// Runs the kit's own panel\npc_cards.py on the DM's real cards (npcs\*.md) and checks the three fixes:
//   1. a possessive ("Marthe's", "Marthe’s", "Marthes'") hands the card over;
//   2. when more than 3 carded NPCs are named in one prompt, the others come as one line with their card paths;
//   3. the first prompt's name list puts the most recently changed card first, capped, with a pointer to Grep.
// It only reads the cards (nothing is written, the DM's conversation is not touched), then says whether the
// running bridge already has this npc_cards.py. A running bridge keeps the code it started with; the restart is
// `node dm-kit/build-test/resume-rule/restart-bridge.mjs` (refuses during a DM turn), or the next Start Malus after
// the bridge has stopped.
//
//   node dm-kit/build-test/npc-cards/test-cards.mjs
//
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed. Windows for the bridge
// check (netstat, PowerShell); the card checks run anywhere with `python` on PATH. Imports nothing from tools/.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const PORT = 30777;
const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
const PANEL = path.join(KIT, "panel");
const NPCS = path.join(KIT, "npcs");
const MODULE = path.join(PANEL, "npc_cards.py");
let failed = 0;
const pass = (what, info = "") => console.log(`PASS ${what}${info ? `: ${info}` : ""}`);
const fail = (what, info = "") => { failed++; console.log(`FAIL ${what}${info ? `: ${info}` : ""}`); };
const note = (what) => console.log(`INFO ${what}`);

// Python side: load the real cards with the kit's module and answer in ASCII JSON (Windows consoles are not UTF-8).
const PY = String.raw`
import json, sys
sys.path.insert(0, sys.argv[1])
import npc_cards as N
folder = sys.argv[2]
cards = N.load(folder, log=lambda m: None)
out = {"count": len(cards), "names": sorted(c["name"] for c in cards.values()), "possessive": {}, "all": "", "first": ""}
pick = next((c for c in cards.values() if c["slug"] == "marthe-kolb"), None) or (sorted(cards.values(), key=lambda c: c["slug"]) or [None])[0]
if pick:
    out["pick"] = {"name": pick["name"], "slug": pick["slug"]}
    stem = pick["aliases"][0] if pick["aliases"] else pick["name"]
    for form in (stem + "'s", stem + "’s", stem + "s'"):
        b = N.Recall(folder).block(["we read " + form + " letter"])
        out["possessive"][form] = ("Card: npcs\\" + pick["slug"] + ".md") in b
everyone = " and ".join(c["name"] + "'s" for c in cards.values())
out["all"] = N.Recall(folder).block([everyone])
out["first"] = N.Recall(folder).block(["hello"], first=True)
newest = sorted(cards.values(), key=lambda c: (-c["mtime"], c["name"].lower()))
out["newest"] = newest[0]["name"] if newest else ""
out["max_names"], out["max_cards"], out["max_also"] = N.MAX_NAMES, N.MAX_CARDS, N.MAX_ALSO
out["names_header"], out["also_lead"] = N.NAMES_HEADER, N.ALSO_LEAD
out["slugs"] = {c["name"]: c["slug"] for c in cards.values()}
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

function main() {
  // 1. the build is on disk
  const src = fs.readFileSync(MODULE, "utf8");
  if (src.includes("def names_line") && src.includes("MAX_ALSO")) pass("npc_cards.py on disk has the fix");
  else { fail("npc_cards.py on disk has the fix", "not found: has the push been taken in?"); return; }

  // 2. the real cards, through the real module
  let r;
  try {
    r = JSON.parse(execFileSync("python", ["-c", PY, PANEL, NPCS], { encoding: "utf8" }).trim());
  } catch (e) {
    fail("npc_cards.py runs on the DM's cards", String(e.stderr || e.message).trim());
    return;
  }
  note(`${r.count} card(s) in npcs\\: ${r.names.join(", ") || "none"}`);
  if (!r.count) { fail("the DM's cards load", "no card in npcs\\ (a broken card is skipped: see the bridge log)"); return; }
  pass("the DM's cards load", `${r.count}`);

  // fix 1: possessives
  for (const [form, ok] of Object.entries(r.possessive)) {
    if (ok) pass(`"${form}" hands over ${r.pick.name}'s card`);
    else fail(`"${form}" hands over ${r.pick.name}'s card`, "no summary in the block");
  }

  // fix 2: every carded NPC named in one prompt reaches the DM, by summary or by path
  const missing = r.names.filter((n) => !r.all.includes(`Card: npcs\\${r.slugs[n]}.md`) && !r.all.includes(`${n} (npcs\\${r.slugs[n]}.md)`));
  const summaries = r.all.split("\n").filter((l) => l.includes("| Card: npcs\\")).length;
  const also = r.all.split("\n").find((l) => l.startsWith(r.also_lead));
  const reachable = Math.min(r.count, r.max_cards + r.max_also);
  if (summaries === Math.min(r.count, r.max_cards)) pass("summaries in one prompt", `${summaries} (cap ${r.max_cards})`);
  else fail("summaries in one prompt", `${summaries}, expected ${Math.min(r.count, r.max_cards)}`);
  if (r.count > r.max_cards) {
    if (also) pass("the others come as one line with their card paths", also);
    else fail("the others come as one line with their card paths", "no such line");
  } else note(`only ${r.count} card(s), so no "Also named" line is due; the unit tests cover it`);
  if (missing.length <= r.count - reachable) pass("every carded NPC named reaches the DM", missing.length ? `${missing.length} past the line's cap of ${r.max_also}` : "all of them");
  else fail("every carded NPC named reaches the DM", `missing: ${missing.join(", ")}`);

  // fix 3: the first prompt's names, newest changed first
  const list = (r.first.split(r.names_header + "\n")[1] || "").trim();
  if (list.startsWith(r.newest)) pass("the name list starts with the most recently changed card", r.newest);
  else fail("the name list starts with the most recently changed card", `expected ${r.newest}, got: ${list.slice(0, 120)}`);
  if (r.count > r.max_names) {
    if (/older cards? not listed: Grep npcs\\ by name or place/.test(list)) pass("past the cap the list points to Grep");
    else fail("past the cap the list points to Grep", list.slice(-160));
  } else note(`${r.count} card(s), under the cap of ${r.max_names}, so no pointer is due; the unit tests cover it`);
  if (/\(\+\d+ more\)/.test(list)) fail("no old \"(+N more)\" in the name list", list.slice(-160));

  // 3. does the running bridge have this file?
  try {
    const b = bridgeStarted();
    const fileTime = fs.statSync(MODULE).mtimeMs;
    if (!b) note("no bridge running on port 30777: the next Start Malus loads this npc_cards.py");
    else if (b.started > fileTime) pass("the running bridge has this npc_cards.py", `pid ${b.pid}, started ${new Date(b.started).toLocaleString()}`);
    else note(`the running bridge (pid ${b.pid}, started ${new Date(b.started).toLocaleString()}) is older than npc_cards.py: it runs the old code until restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs)`);
  } catch (e) {
    note(`bridge check skipped: ${String(e.message).split("\n")[0]}`);
  }
}

try { main(); } catch (e) { fail("test-cards", e.stack || String(e)); }
console.log(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exitCode = failed ? 1 : 0;
