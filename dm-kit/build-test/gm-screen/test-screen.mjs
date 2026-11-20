// GM screen quick reference (2026-11-19, thread "Have the DM use the GM screen"): the PC step's live part.
// Brief: project-files/briefs/gm-screen-quick-reference.md.
//   1. books\wfrp_gmscreen_panels.txt is in the DM's books folder and has every panel heading.
//   2. The DM's instructions point at it.
//   3. One real DM turn, in a fresh conversation, looks two numbers up in it and gets both right.
// The DM turn runs the way bridge.py runs the DM (same folder, same model, same env), but with read-only
// tools and no --resume: the campaign conversation, the DM's files and Foundry are not touched. It costs one
// short turn on the DM's model.
//
//   node dm-kit/build-test/gm-screen/test-screen.mjs            all three checks
//   node dm-kit/build-test/gm-screen/test-screen.mjs --no-turn  checks 1 and 2 only
//
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
const PANELS = path.join(KIT, "books", "wfrp_gmscreen_panels.txt");
const FILE_NAME = "wfrp_gmscreen_panels";
let failed = 0;
const pass = (what, info = "") => console.log(`PASS ${what}${info ? `: ${info}` : ""}`);
const fail = (what, info = "") => { failed++; console.log(`FAIL ${what}${info ? `: ${info}` : ""}`); };
const note = (what) => console.log(`INFO ${what}`);

// Panel titles only (the panels' text is book text and stays out of the repo).
const HEADINGS = [
  "Common Names of the Old World", "Master Skill List", "Difficulty", "Opposed Tests", "Success Levels",
  "Talents & Tests", "Ranges", "Advantage", "Fate", "Fortune", "Resilience", "Resolve", "Hit Locations",
  "Assistance", "Character Trait, Motivation & Quirk Table", "Psychology", "Coinage", "Income", "Selling",
  "Availability", "Common Items", "Awarding XP by Performance", "Gaining XP from Ambitions",
  "Completing a Career", "Advancement Costs", "Movement", "Travel", "Conditions", "Common Conditions",
  "Creature Size", "Weapons & Shields", "Armour",
];

// ---------- 1. the file ----------
let text = "";
try { text = fs.readFileSync(PANELS, "utf8"); } catch (e) { /* reported below */ }
if (!text) fail("panels file", `not found or empty: ${PANELS}`);
else {
  const have = new Set([...text.matchAll(/^## (.+?)(?: \(Core p\. \d+\))?\s*$/gm)].map((m) => m[1]));
  const missing = HEADINGS.filter((h) => !have.has(h));
  if (missing.length) fail("panel headings", `missing: ${missing.join("; ")}`);
  else pass("panels file", `${HEADINGS.length} panel headings, ${text.length} characters`);
}

// ---------- 2. the DM's instructions ----------
const guide = fs.readFileSync(path.join(KIT, "CLAUDE.md"), "utf8");
if (guide.includes(`books/${FILE_NAME}.txt`)) pass("DM instructions point at the file");
else fail("DM instructions point at the file", "no mention of books/wfrp_gmscreen_panels.txt in CLAUDE.md");

// ---------- 3. one real DM turn ----------
function claudeExe() {
  try {
    const out = execFileSync(process.platform === "win32" ? "where.exe" : "which", ["claude"], { encoding: "utf8" });
    const first = out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    return first.find((p) => /\.exe$/i.test(p)) ?? first[0];
  } catch (e) { /* fall through */ }
  const local = path.join(os.homedir(), ".local", "bin", process.platform === "win32" ? "claude.exe" : "claude");
  return fs.existsSync(local) ? local : "claude";
}
function dmModel() {
  try {
    const m = fs.readFileSync(path.join(KIT, "panel", "bridge.py"), "utf8").match(/^DM_MODEL\s*=\s*"([^"]+)"/m);
    if (m) return m[1];
  } catch (e) { /* fall through */ }
  return "claude-sonnet-5-5";
}

const PROMPT =
  "[Build test of the rules sources, not a game session. Do not run the before-session steps, change no file " +
  "and call nothing in Foundry.] A player asks out of character: what is the fare for a cabin on a barge, " +
  "and what does a Swordbreaker cost and how easy is it to find? Look both up the way your instructions " +
  "say to look up a quick number, then answer in two short lines and name the file you used.";

if (process.argv.includes("--no-turn")) note("DM turn skipped (--no-turn)");
else if (!text) note("DM turn skipped: no panels file");
else {
  const exe = claudeExe();
  const model = dmModel();
  const env = { ...process.env, MALUS_PANEL: "1", ENABLE_CLAUDEAI_MCP_SERVERS: "false" };
  delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;   // this script may itself run inside Claude Code
  note(`DM turn: ${exe} --model ${model}, in ${KIT}`);
  const r = spawnSync(exe, ["-p", "--output-format", "stream-json", "--verbose", "--permission-mode", "acceptEdits",
    "--allowedTools", "Read,Grep,Glob", "--model", model],
  { cwd: KIT, env, input: PROMPT, encoding: "utf8", timeout: 6 * 60 * 1000, maxBuffer: 64 * 1024 * 1024,
    shell: /\.(cmd|bat)$/i.test(exe), windowsHide: true });
  if (r.error || r.status !== 0) {
    fail("DM turn ran", `${r.error?.message ?? `exit ${r.status}`} ${String(r.stderr ?? "").slice(0, 400)}`);
  } else {
    const tools = []; let answer = "";
    for (const line of String(r.stdout).split(/\r?\n/)) {
      if (!line.trim().startsWith("{")) continue;
      let ev; try { ev = JSON.parse(line); } catch (e) { continue; }
      if (ev.type === "assistant") for (const c of ev.message?.content ?? []) {
        if (c.type === "tool_use") tools.push(`${c.name} ${JSON.stringify(c.input)}`);
        if (c.type === "text") answer += c.text + "\n";
      }
      if (ev.type === "result" && typeof ev.result === "string") answer = ev.result;
    }
    const used = tools.filter((t) => t.includes(FILE_NAME));
    const wrote = tools.filter((t) => !/^(Read|Grep|Glob) /.test(t));
    note(`tools used: ${tools.length} (${tools.map((t) => t.split(" ")[0]).join(", ") || "none"})`);
    if (used.length) pass("the DM searched the panels file", used[0].slice(0, 160));
    else fail("the DM searched the panels file", `tool calls: ${tools.map((t) => t.slice(0, 120)).join(" | ") || "none"}`);
    const flat = answer.replace(/\s+/g, " ");
    const fare = /\b5\s?d\b|\b5 (brass )?penn(y|ies)|five (brass )?penn/i.test(flat) && /mile/i.test(flat);
    const sword = /1\s?GC,? (and )?2\/6/i.test(flat) && /scarce/i.test(flat);
    if (fare) pass("barge cabin fare", "5d per mile"); else fail("barge cabin fare", "expected 5d per mile");
    if (sword) pass("Swordbreaker", "1GC 2/6, Scarce"); else fail("Swordbreaker", "expected 1GC 2/6 and Scarce");
    if (wrote.length) fail("read-only turn", `other tools were called: ${wrote.map((t) => t.slice(0, 80)).join(" | ")}`);
    console.log("--- the DM's answer ---\n" + answer.trim() + "\n-----------------------");
  }
}

console.log(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
