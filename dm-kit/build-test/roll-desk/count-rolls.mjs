// The roll desk (2026-11-25, brief project-files/briefs/haiku-rolls-nudges-alerts.md "PC step, Build 1" 0, issue #54):
// the count. Reads the saved conversations (panel\state.json, state-tutorial.json, panel\logs\tutorial-*.json and
// session-*.json: role, text, t), panel\logs\usage.jsonl and the DM's own Claude Code transcripts since 2026-11-16, and
// sorts every roll turn: a test the DM asked for, an unasked test, a world roll, a combat tracker message, a fight
// line, a reroll; how many tests came in bursts (several PCs rolling one test line); and the tokens of the DM's roll
// turns by kind. Reads only; changes nothing. Run from the clone's top folder:
//   node dm-kit/build-test/roll-desk/count-rolls.mjs           the table, for "What the count found" in the brief
//   node dm-kit/build-test/roll-desk/count-rolls.mjs --json    the same as JSON
// A roll answers a test when the DM entry before it has a "> Test" line of that skill for that PC (named, everyone or
// unnamed). The same PC rolling the same test again before the DM's next entry is a reroll. The tokens are the usage
// line of the DM's turn that answered each roll (kind "roll", the first one after it within 15 minutes). The dollars are
// API-equivalent, priced as usage_report.py's cost() does (its PRICES), a yardstick only: the DM's whole usage since
// then (every line not on Haiku), each kind's share of it, and what the desk could save (the asked tests and rerolls,
// each at the median dollars of their own matched turns, else of every matched roll turn).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PANEL = path.resolve(HERE, "..", "..", "panel");
const SINCE = Date.parse("2026-11-16T00:00:00") / 1000;
const KINDS = ["asked", "unasked", "reroll", "world", "combat", "fight", "other"];

const first = (s) => String(s ?? "").replace(/\(Tutorial\)/i, "").trim().split(/\s+/)[0].toLowerCase();
const norm = (s) => String(s ?? "").toLowerCase().replace(/[−–]/g, "-").replace(/\s+test$/, "").trim();
export const sameSkill = (a, b) => {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [s, l] = x.length <= y.length ? [x, y] : [y, x];
  return [" (", " -", ":"].some((sep) => l.startsWith(s + sep));
};

// The "> Test" lines of a DM entry: [{skill, names, everyone}] (attacks left out: fights by code)
export function testsOf(text) {
  const out = [];
  for (const line of String(text ?? "").split("\n")) {
    const m = line.trim().replace(/\*+/g, "").match(/^>\s*Test(?:\s+for\s+([^:]+?))?\s*:\s*(.+)$/i);
    if (!m) continue;
    const skill = m[2].split(/\s*[,;]\s*(?![^()]*\))/)[0].trim();
    if (/\battack\b|\s+on\s+\S/i.test(skill)) continue;
    const who = (m[1] ?? "").trim();
    const parts = who.split(/\s*(?:,|&|\/|\band\b|\bor\b|\+)\s*/i).filter(Boolean);
    const everyone = !who || parts.some((p) => /^(every(one|body)|all|each|both|the party|the group|you all)/i.test(p));
    out.push({ skill, names: everyone ? [] : parts.map(first), everyone });
  }
  return out;
}

// What one roll entry is: {kind, pc, skill}
export function kindOf(text) {
  const t = String(text ?? "");
  if (/^\s*Combat started\b/.test(t) || /^\s*\[?Combat\b/.test(t)) return { kind: "combat" };
  if (/^\s*\[Fight, from the DM Helper\./.test(t)) return { kind: "fight" };
  let m = /^(\S+(?: \S+)?) rolled \d{0,2}d\d+(?:[+-]\d+)? for /.exec(t);
  if (m) return { kind: "world", pc: first(m[1]) };
  m = /^(\S+) rolled (.+?): \d+ against \d+/.exec(t);
  if (m) return { kind: "test", pc: first(m[1]), skill: m[2] };
  return { kind: "other" };
}

// One conversation's roll entries, sorted: [{t, kind, pc, skill, burst}] and the bursts (tests 2+ PCs rolled)
export function sortRolls(history) {
  const rolls = [];
  let tests = [], rolled = new Map();       // the DM's last open tests; per test: the PCs who rolled it since
  const bursts = [];
  for (const e of Array.isArray(history) ? history : []) {
    if (!e || typeof e.t !== "number") continue;
    if (e.role === "dm" && e.desk !== "roll") {
      const now = testsOf(e.text);
      if (now.length || !/^\s*>/.test(String(e.text ?? "").trim())) {   // an out-of-character answer keeps the tests
        for (const [, pcs] of rolled) if (pcs.size > 1) bursts.push(pcs.size);
        tests = now;
        rolled = new Map();
      }
      continue;
    }
    if (e.role !== "roll") continue;
    const k = kindOf(e.text);
    if (k.kind !== "test") { rolls.push({ t: e.t, kind: k.kind }); continue; }
    const i = tests.findIndex((x) => sameSkill(x.skill, k.skill) && (x.everyone || x.names.includes(k.pc)));
    if (i < 0) { rolls.push({ t: e.t, kind: "unasked", pc: k.pc, skill: k.skill }); continue; }
    const pcs = rolled.get(i) ?? new Set();
    const again = pcs.has(k.pc);
    pcs.add(k.pc);
    rolled.set(i, pcs);
    rolls.push({ t: e.t, kind: again ? "reroll" : "asked", pc: k.pc, skill: k.skill });
  }
  for (const [, pcs] of rolled) if (pcs.size > 1) bursts.push(pcs.size);
  return { rolls, bursts };
}

function files() {
  const out = [];
  for (const f of ["state.json", "state-tutorial.json"]) out.push(path.join(PANEL, f));
  let logs = [];
  try { logs = fs.readdirSync(path.join(PANEL, "logs")); } catch { /* no logs yet */ }
  for (const f of logs.sort()) if (/^(tutorial|session)-.+\.json$/.test(f)) out.push(path.join(PANEL, "logs", f));
  return out.filter((p) => fs.existsSync(p));
}

function usage() {
  let text = "";
  try { text = fs.readFileSync(path.join(PANEL, "logs", "usage.jsonl"), "utf8"); } catch { return []; }
  return text.split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } })
    .filter((l) => l && typeof l.t === "number" && l.t >= SINCE);
}

// "[Roll made in Foundry]" prompts in the DM's own transcripts since SINCE (a cross-check of the histories' count)
function transcriptRolls() {
  const root = path.join(os.homedir(), ".claude", "projects");
  let n = 0, files = 0;
  let dirs = [];
  try { dirs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && /Malus-DM$/i.test(d.name)); } catch { return null; }
  for (const d of dirs) {
    let fl = [];
    try { fl = fs.readdirSync(path.join(root, d.name)).filter((x) => x.endsWith(".jsonl")); } catch { continue; }
    for (const f of fl) {
      const p = path.join(root, d.name, f);
      try { if (fs.statSync(p).mtimeMs < SINCE * 1000) continue; } catch { continue; }
      let text = "";
      try { text = fs.readFileSync(p, "utf8"); } catch { continue; }
      files++;
      for (const line of text.split(/\r?\n/)) {
        if (!line.includes("Roll made in Foundry") || !line.includes('"user"')) continue;
        let ev;
        try { ev = JSON.parse(line); } catch { continue; }
        if (ev?.type !== "user" || !(Date.parse(ev.timestamp ?? "") / 1000 >= SINCE)) continue;
        const c = ev.message?.content;
        const s = typeof c === "string" ? c : Array.isArray(c) ? c.map((b) => (b?.type === "text" ? b.text : "")).join("\n") : "";
        n += (s.match(/\[Roll made in Foundry\]/g) ?? []).length;
      }
    }
  }
  return { rolls: n, files };
}

const tok = (u) => (u.input ?? 0) + (u.cache_read ?? 0) + (u.cache_write ?? 0) + (u.output ?? 0);
// usage_report.py PRICES and cost(), dollars per million tokens
const PRICES = {
  sonnet: { input: 2.0, output: 10.0, cache_read: 0.1, cache_write_1h: 4.0, cache_write_5m: 2.5 },
  haiku: { input: 0.1, output: 0.5, cache_read: 0.01, cache_write_1h: 0.2, cache_write_5m: 0.125 },
};
const haiku = (u) => /haiku/i.test(String(u.model ?? ""));
export function cost(u) {
  const m = String(u.model ?? "sonnet").toLowerCase();
  const p = Object.entries(PRICES).find(([k]) => m.includes(k))?.[1];
  if (!p) return 0;
  let w1 = u.cache_write_1h, w5 = u.cache_write_5m;
  if (typeof w1 !== "number" || typeof w5 !== "number" || w1 + w5 === 0) { w1 = u.cache_write ?? 0; w5 = 0; }
  return ((u.input ?? 0) * p.input + (u.output ?? 0) * p.output + (u.cache_read ?? 0) * p.cache_read
    + w1 * p.cache_write_1h + w5 * p.cache_write_5m) / 1e6;
}
const medianOf = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const usd = (x) => `$${x.toFixed(2)}`;

const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) {
  const per = {};
  const all = [];
  for (const p of files()) {
    let st;
    try { st = JSON.parse(fs.readFileSync(p, "utf8")); } catch { continue; }
    const mode = /tutorial/.test(path.basename(p)) ? "sandbox" : "campaign";
    const h = (st.history ?? []).filter((e) => e && typeof e.t === "number" && e.t >= SINCE);
    const { rolls, bursts } = sortRolls(h);
    const m = per[mode] ??= { counts: Object.fromEntries(KINDS.map((k) => [k, 0])), bursts: [], tokens: {}, turns: {},
      dollars: {}, total: 0, haiku: 0, lines: 0 };
    for (const r of rolls) { m.counts[r.kind]++; all.push({ ...r, mode }); }
    m.bursts.push(...bursts);
  }
  // each roll's DM turn: the first usage line of kind "roll" after it in its mode, within 15 minutes, used once
  const every = usage();
  for (const l of every) {
    const mode = l.mode === "tutorial" ? "sandbox" : l.mode === "campaign" ? "campaign" : null;
    const m = mode && per[mode];
    if (!m || !tok(l)) continue;                    // a refresh's or a fight's close line carries no tokens
    if (haiku(l)) m.haiku += cost(l);
    else { m.total += cost(l); m.lines++; }
  }
  const lines = every.filter((l) => l.kind === "roll").sort((a, b) => a.t - b.t);
  const each = {};          // mode -> {all: [dollars of each matched roll turn], asked: [the asked tests' and rerolls']}
  const used = new Set();
  for (const r of all.sort((a, b) => a.t - b.t)) {
    const want = r.mode === "sandbox" ? "tutorial" : "campaign";
    const i = lines.findIndex((l, j) => !used.has(j) && l.mode === want && l.t >= r.t && l.t - r.t <= 900);
    if (i < 0) continue;
    used.add(i);
    const m = per[r.mode];
    m.tokens[r.kind] = (m.tokens[r.kind] ?? 0) + tok(lines[i]);
    m.turns[r.kind] = (m.turns[r.kind] ?? 0) + 1;
    m.dollars[r.kind] = (m.dollars[r.kind] ?? 0) + cost(lines[i]);
    const e = each[r.mode] ??= { all: [], asked: [] };
    e.all.push(cost(lines[i]));
    if (r.kind === "asked" || r.kind === "reroll") e.asked.push(cost(lines[i]));
  }
  for (const [mode, m] of Object.entries(per)) {
    const e = each[mode] ?? { all: [], asked: [] };
    m.median_roll_turn = medianOf(e.asked.length ? e.asked : e.all);
    m.median_of = e.asked.length ? "asked" : "all";
    const n = m.counts.asked + m.counts.reroll;
    m.desk_could_save = m.median_roll_turn === null ? null : n * m.median_roll_turn;
    m.desk_share = m.total && m.desk_could_save !== null ? m.desk_could_save / m.total : null;
  }
  const tr = transcriptRolls();
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ since: "2026-11-16", per, transcripts: tr }, null, 1));
  } else {
    console.log("Roll turns since 2026-11-16 (panel histories), by kind:");
    console.log("| Conversation | Asked test | Unasked test | Reroll | World roll | Combat tracker | Fight line | Other | All | Asked share |");
    console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
    const sum = Object.fromEntries(KINDS.map((k) => [k, 0]));
    for (const [mode, m] of Object.entries(per)) {
      const n = KINDS.reduce((a, k) => a + m.counts[k], 0);
      for (const k of KINDS) sum[k] += m.counts[k];
      const share = n ? Math.round((100 * (m.counts.asked + m.counts.reroll)) / n) : 0;
      console.log(`| ${mode} | ${KINDS.map((k) => m.counts[k]).join(" | ")} | ${n} | ${share}% |`);
    }
    const n = KINDS.reduce((a, k) => a + sum[k], 0);
    console.log(`| all | ${KINDS.map((k) => sum[k]).join(" | ")} | ${n} | ${n ? Math.round((100 * (sum.asked + sum.reroll)) / n) : 0}% |`);
    for (const [mode, m] of Object.entries(per)) {
      const b = m.bursts;
      console.log(`${mode}: ${b.length} test line(s) rolled by several PCs (${b.reduce((a, x) => a + x, 0)} rolls in them)`);
      const parts = KINDS.filter((k) => m.turns[k]).map((k) => `${k} ${m.turns[k]} of ${m.counts[k]} matched, `
        + `${Math.round(m.tokens[k] / 1000)}K tokens (${Math.round(m.tokens[k] / m.turns[k] / 1000)}K each), ${usd(m.dollars[k])}`
        + (m.total ? ` (${(100 * m.dollars[k] / m.total).toFixed(1)}% of the DM's)` : ""));
      console.log(`${mode}: the DM's roll turns matched in usage.jsonl: ${parts.join("; ") || "none"}`);
      console.log(`${mode}: the DM's whole usage since then: ${usd(m.total)} over ${m.lines} line(s) with tokens (Haiku's own: ${usd(m.haiku)})`);
      if (m.desk_share !== null) {
        console.log(`${mode}: the desk could save ${m.counts.asked + m.counts.reroll} asked test(s) and reroll(s) at the median `
          + `${m.median_of === "asked" ? "asked test's turn" : "roll turn of any kind"}, ${usd(m.median_roll_turn)}: `
          + `${usd(m.desk_could_save)}, ${(100 * m.desk_share).toFixed(1)}% of the DM's usage`);
      }
    }
    console.log(tr ? `The DM's transcripts since then hold ${tr.rolls} "[Roll made in Foundry]" line(s) in ${tr.files} file(s)`
      + " (a cross-check: a merged turn holds several)." : "No DM transcripts found under ~/.claude/projects.");
    console.log("The roll desk could take the asked tests and their rerolls (those with a roll brief); the rest stay the DM's"
      + " (world rolls, fights) or make no turn (unasked). A roll's turn not matched in usage.jsonl rode in a player's turn"
      + " (lines that came in together) or came before the usage log.");
  }
}
