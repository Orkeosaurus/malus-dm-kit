// Routine blows told by code (#88 Build 1, brief project-files/briefs/blows-by-code.md), step 0 of its PC step: count
// the attack results the fight engine sent since 2026-11-23, from the bridge's own saved conversations
// (panel\logs\session-*.json and tutorial-*.json, panel\state*.json), sorted as the brief's "Why" has them: special
// (the holder still tells it), routine with a PC to act next (the turn goes away), routine with an NPC to act next
// (told at once; the holder still plays that NPC). It reads files only: no Foundry, no bridge, nothing changed.
//   node dm-kit/build-test/blows/count-blows.mjs [--since 2026-11-23]
// A PC at a third of their Wounds or less cannot be told from a saved line (it has no full Wounds), so those few
// count as routine here: the real share is a little lower than the figure printed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PANEL = path.resolve(HERE, "..", "..", "panel");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const SINCE = Date.parse(arg("--since", "2026-11-23") + "T00:00:00") / 1000;

const files = [];
for (const f of ["state.json", "state-tutorial.json"]) files.push([path.join(PANEL, f), f === "state.json" ? "campaign" : "sandbox"]);
try {
  for (const f of fs.readdirSync(path.join(PANEL, "logs"))) {
    if (/^session-.*\.json$/.test(f)) files.push([path.join(PANEL, "logs", f), "campaign"]);
    else if (/^tutorial-.*\.json$/.test(f)) files.push([path.join(PANEL, "logs", f), "sandbox"]);
  }
} catch {}

const SPECIAL = [
  [/Critical/i, "a Critical"], [/fumbled|Fumble|Oops!/i, "a Fumble"], [/Wounds \d+ -> 0\b/, "0 Wounds"],
  [/Deathblow/i, "a Deathblow"], [/Ward saved/i, "a Ward"], [/no damage number/i, "no damage number"],
  [/instead|Shooting into|into the group/i, "a stray or group shot"], [/reload/i, "a reload"],
  [/\bdead\b|\bdied\b|Unconscious/i, "a death or a fall"], [/did nothing|could not/i, "a refusal or a failure"],
];
const tally = () => ({ results: 0, special: 0, pcNext: 0, npcNext: 0, noNext: 0, why: {} });
const sums = { campaign: tally(), sandbox: tally() };
const seen = new Set();
let read = 0;
for (const [file, mode] of files) {
  let st;
  try { st = JSON.parse(fs.readFileSync(file, "utf8")); } catch { continue; }
  const hist = Array.isArray(st?.history) ? st.history : [];
  if (!hist.length) continue;
  read++;
  // the PCs of this conversation: who its players' lines speak as
  const pcs = new Set();
  for (const e of hist) { const m = /^\[As ([^,\]]+)/.exec(String(e.text ?? "")); if (m) pcs.add(m[1].trim().split(/\s+/)[0].toLowerCase()); }
  for (const e of hist) {
    const text = String(e.text ?? "");
    if (e.role !== "roll" || !text.startsWith("[Fight, from the DM Helper.") || !/ (?:attacked|shot at) /.test(text)) continue;
    if (Number(e.t ?? 0) < SINCE) continue;
    const key = `${mode}|${e.t}|${text.slice(0, 80)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const s = sums[mode];
    s.results++;
    const line = text.split("\n[Turn sheets")[0];
    const why = SPECIAL.find(([re]) => re.test(line));
    if (why) { s.special++; s.why[why[1]] = (s.why[why[1]] ?? 0) + 1; continue; }
    const next = /Next: (.+?)'s turn\./.exec(line)?.[1];
    if (!next) s.noNext++;
    else if (pcs.has(next.replace(/\s*\(Tutorial\)$/i, "").split(/\s+/)[0].toLowerCase())) s.pcNext++;
    else s.npcNext++;
  }
}

const pct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : "-");
console.log(`Attack results since ${arg("--since", "2026-11-23")}, from ${read} saved conversation(s):\n`);
console.log("| Table | Attack results | Special (the holder tells it) | Routine, a PC next (the turn goes away) | Routine, an NPC next (told at once) | Routine, no fight on the tracker | Routine share |");
console.log("|---|---|---|---|---|---|---|");
const all = tally();
for (const [name, s] of Object.entries(sums)) {
  console.log(`| ${name} | ${s.results} | ${s.special} | ${s.pcNext} | ${s.npcNext} | ${s.noNext} | ${pct(s.pcNext + s.npcNext + s.noNext, s.results)} |`);
  for (const k of ["results", "special", "pcNext", "npcNext", "noNext"]) all[k] += s[k];
  for (const [k, v] of Object.entries(s.why)) all.why[k] = (all.why[k] ?? 0) + v;
}
console.log(`| both | ${all.results} | ${all.special} | ${all.pcNext} | ${all.npcNext} | ${all.noNext} | ${pct(all.pcNext + all.npcNext + all.noNext, all.results)} |`);
console.log(`\nSpecial, by what made it so: ${Object.entries(all.why).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ") || "none"}.`);
console.log(`Turns that go away outright (routine, a PC next): ${all.pcNext} of ${all.results} (${pct(all.pcNext, all.results)}).`);
if (!all.results) console.log("No attack result found: the saved conversations hold none since that day.");
