// Gather the table (2026-11-25, brief project-files/briefs/gather-table.md "PC step" 0, issue #57): the count. Reads
// the saved conversations (panel\logs\tutorial-*.json, session-*.json, panel\state.json, state-tutorial.json: role,
// text, t) and says how many players' lines came within 5, 10 and 15 seconds of another player's line, and how many
// DM turns gathering would have made of them. Reads only; changes nothing. Run from the clone's top folder:
//   node dm-kit/build-test/gather/count-lines.mjs            the table, for "What the count found" in the brief
//   node dm-kit/build-test/gather/count-lines.mjs --json     the same as JSON
// A line's time is when the bridge took it in. A private whisper and the Begin button's line are left out. The turns
// "with gathering" are an upper bound: the real hold waits only while the other player is really typing.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PANEL = path.resolve(HERE, "..", "..", "panel");
const WINDOWS = [5, 10, 15];

// Who typed a player entry: "[As Miri, played by Sable] ..." -> "miri"; "[OOC chat] Riki as Lambert: ..." -> "lambert"
export function speaker(text) {
  const t = String(text ?? "").replace(/^(\[[^\]\n]*\]\n)+/, "");    // notes on top (back from a break, ...)
  let m = /^\[As ([^,\]]+)/.exec(t);
  if (m) return first(m[1]);
  m = /^\[OOC chat\] ([^:]+?)(?: as ([^:]+))?:/.exec(t);
  if (m) return first(m[2] ?? m[1]);
  return null;
}
const first = (s) => String(s).replace(/\(Tutorial\)/i, "").trim().split(/\s+/)[0].toLowerCase();

// The players' lines of one conversation, oldest first: [{t, who}]
export function linesOf(history) {
  return (Array.isArray(history) ? history : [])
    .filter((e) => e && e.role === "player" && !e.private && typeof e.t === "number" && !/^Let's begin the /.test(e.text ?? ""))
    .map((e) => ({ t: e.t, who: speaker(e.text) ?? "?" }))
    .sort((a, b) => a.t - b.t);
}

// For one window of n seconds: lines within n s of another player's line before it, and the turns gathering makes
// (a run from its first line, n s long, that has a second player in it; a player's own lines join it once it does).
export function count(lines, n) {
  let near = 0, groups = 0, i = 0;
  for (let k = 0; k < lines.length; k++) {
    const prev = lines.slice(0, k).reverse().find((l) => l.who !== lines[k].who);
    if (prev && lines[k].t - prev.t <= n) near++;
  }
  while (i < lines.length) {
    const g = [lines[i]];
    let j = i + 1;
    while (j < lines.length && lines[j].t - lines[i].t <= n) {
      const others = new Set(g.map((l) => l.who));
      if (lines[j].who !== lines[i].who || others.size > 1) g.push(lines[j]);
      else break;
      j++;
    }
    groups++;
    i = j;
  }
  return { lines: lines.length, near, turns: groups, saved: lines.length - groups };
}

function files() {
  const out = [];
  for (const f of ["state.json", "state-tutorial.json"]) out.push(path.join(PANEL, f));
  let logs = [];
  try { logs = fs.readdirSync(path.join(PANEL, "logs")); } catch { /* no logs yet */ }
  for (const f of logs.sort()) if (/^(tutorial|session)-.+\.json$/.test(f)) out.push(path.join(PANEL, "logs", f));
  return out.filter((p) => fs.existsSync(p));
}

// run as a script (not imported): through real paths, because on the PC dm-kit\ is a junction and node loads the
// script from where the junction points (the 2026-11-25 PC step found the plain spelling printed nothing)
const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) {
  const per = { sandbox: { convs: 0, multi: 0, lines: [] }, campaign: { convs: 0, multi: 0, lines: [] } };
  for (const p of files()) {
    let st;
    try { st = JSON.parse(fs.readFileSync(p, "utf8")); } catch { continue; }
    const mode = /tutorial/.test(path.basename(p)) ? "sandbox" : "campaign";
    const ls = linesOf(st.history);
    if (!ls.length) continue;
    per[mode].convs++;
    if (new Set(ls.map((l) => l.who)).size > 1) per[mode].multi++;
    per[mode].lines.push(ls);
  }
  const res = {};
  for (const [mode, v] of Object.entries(per)) {
    res[mode] = { conversations: v.convs, with_two_or_more_players: v.multi, windows: {} };
    for (const n of WINDOWS) {
      const sum = { lines: 0, near: 0, turns: 0, saved: 0 };
      for (const ls of v.lines) { const c = count(ls, n); for (const k in sum) sum[k] += c[k]; }
      res[mode].windows[n] = sum;
    }
  }
  if (process.argv.includes("--json")) { console.log(JSON.stringify(res, null, 1)); process.exit(0); }
  console.log(`Read ${files().length} file(s) in ${PANEL}.`);
  for (const [mode, r] of Object.entries(res)) {
    console.log(`\n${mode}: ${r.conversations} conversation(s) with players' lines, ${r.with_two_or_more_players} with two or more players`);
    console.log("| Within | Players' lines | Within that of another player's line | DM turns now | With gathering (at most) | Turns saved |");
    console.log("| --- | --- | --- | --- | --- | --- |");
    for (const [n, s] of Object.entries(r.windows)) {
      console.log(`| ${n} s | ${s.lines} | ${s.near} | ${s.lines} | ${s.turns} | ${s.saved} |`);
    }
  }
}
