// A practice night followed, and what its own records hold beside the transcript (brief
// project-files/briefs/practice-fight-night.md, part 2). Run from the clone's top folder on the PC; it only reads:
//
//   node dm-kit/build-test/practice/night-records.mjs --wait          one line a minute while the night is on, for up to 9 minutes;
//                                                                     the last line says "still on" (run it again) or "over"
//   node dm-kit/build-test/practice/night-records.mjs <night> [--log 09:33-09:35,09:39-10:00]
//
// The transcript shows a stand-in's hands only where they did something: a refused act, a wait and a button that did nothing are
// in the run's "actions" alone, and those say why a fight stood still (night 2026-12-30_0928). The second form writes
// dm-kit/build-test/practice/report-records.md: every action of each run with its result, the turns of the tracker, the whispers a
// stand-in got, each pause of two minutes or more, and the action log's lines between the times named. The sync brings it to git.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// from the clone's top folder: this folder is a link on the PC, so no path climbs out of it
const { runAsMain } = await import(pathToFileURL(path.resolve("tools/run-as-main.mjs")).href);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const NIGHTS = path.resolve(HERE, "../../panel/logs/practice"), ACTION_LOG = "B:\\Malus\\FoundryVTT\\Data\\malus-log";
const PAUSE_S = 120;
const two = (n) => String(n).padStart(2, "0");
const clock = (t) => { const d = new Date(t * 1000); return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`; };
const short = (s, n) => { const x = String(s ?? "").replace(/\s+/g, " ").trim(); return x.length > n ? `${x.slice(0, n)}...` : x; };

// one saved run (run-*.json) -> its lines in time order: what each stand-in did and what came of it, turns, whispers, pauses
export function runLines({ records: r }) {
  const rows = [];
  for (const a of r.actions ?? []) rows.push([a.t, `${a.login}: ${short(JSON.stringify(a.action), 300)} -> ${short(a.result, 200)}`]);
  for (const e of r.events ?? []) {
    if (e.kind === "turn") rows.push([e.t, `TURN round ${e.round}: ${e.combatant} (after ${e.passed ?? "nobody"})`]);
    else if (e.kind === "combat") rows.push([e.t, `TRACKER ${e.on ? "on" : "off"}`]);
    else if (e.kind === "move") rows.push([e.t, `MOVED ${e.token}${e.aside ? " (stepped aside)" : ""}`]);
    else if (e.kind === "chat" && e.whisper?.length) rows.push([e.t, `WHISPER to ${e.whisper.join(", ")}: ${short(e.text, 400)}`]);
  }
  for (const e of r.transcript ?? []) if (e.role === "dm") rows.push([e.t, `DM: ${short(e.text, 160)}`]);
  rows.sort((x, y) => x[0] - y[0]);
  const out = [];
  rows.forEach(([t, line], i) => {
    const gap = i ? t - rows[i - 1][0] : 0;
    if (gap >= PAUSE_S) out.push(`          ... ${Math.round(gap)} seconds with nothing ...`);
    out.push(`[${clock(t)}] ${line}`);
  });
  return out;
}

// the action log's lines between two times of the day ("09:33-09:35", ends included)
export function logLines(text, span) {
  const [a, b] = span.split("-").map((x) => x.trim());
  return String(text).split(/\r?\n/).filter((l) => { const m = l.match(/^- (\d\d:\d\d)/); return m && m[1] >= a && m[1] <= b; });
}

async function wait() {
  const ask = () => fetch("http://127.0.0.1:30777/practice", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op: "status" }), signal: AbortSignal.timeout(20000) }).then((r) => r.json()).catch((e) => ({ why: e.message }));
  for (let i = 0; i < 9; i++) {
    const s = await ask();
    console.log(`${clock(Date.now() / 1000)} ${s.state ?? `no answer (${s.why})`}, ${s.dm_turns ?? 0} DM turns, run ${s.run ?? "-"}`);
    if (s.state === "idle" && !s.windows) { console.log(`over${s.last?.report ? `: dm-kit/practice/reports/${s.last.report}` : ""}`); return; }
    await new Promise((ok) => setTimeout(ok, 58000));
  }
  console.log("still on: run this again");
}

function write(night, spans) {
  const dir = path.join(NIGHTS, night), out = [`# Night ${night}: what its own records hold`, ""];
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^run-.*\.json$/.test(f)).sort() : [];
  if (!files.length) { console.log(`FAIL no runs in ${dir}`); process.exit(1); }
  for (const f of files) {
    const d = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")), lines = runLines(d);
    out.push(`## ${d.run.label} (${d.run.why})`, "", "```", ...lines, "```", "");
    console.log(`${f}: ${lines.length} lines, ${lines.filter((l) => / -> refused/.test(l)).length} refused, ${lines.filter((l) => /seconds with nothing/.test(l)).length} pause(s)`);
  }
  const day = night.slice(0, 10), logs = spans.length && fs.existsSync(ACTION_LOG) ? fs.readdirSync(ACTION_LOG).filter((f) => f.startsWith(day)).sort() : [];
  for (const span of spans) {
    out.push(`## The action log, ${span}`, "", "```");
    for (const f of logs) { const l = logLines(fs.readFileSync(path.join(ACTION_LOG, f), "utf8"), span); if (l.length) out.push(`${f}:`, ...l.map((x) => short(x, 500))); }
    out.push("```", "");
  }
  const to = path.join(HERE, "report-records.md");
  fs.writeFileSync(to, out.join("\n"));
  console.log(`PASS written: ${path.relative(process.cwd(), to)} (${out.length} lines)`);
}

if (runAsMain(import.meta.url)) {
  const args = process.argv.slice(2), at = args.indexOf("--log");
  if (args[0] === "--wait") await wait();
  else if (/^\d{4}-\d\d-\d\d_\d{4}$/.test(args[0] ?? "")) write(args[0], at > 0 ? String(args[at + 1] ?? "").split(",").filter((x) => /^\d\d:\d\d-\d\d:\d\d$/.test(x)) : []);
  else { console.log("FAIL say --wait, or a night (2026-12-30_0928)"); process.exit(1); }
}
