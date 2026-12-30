// Step 0 of the DM's clerk (#58, brief project-files/briefs/dm-clerk.md): what share of the DM's usage its book and
// novel look-ups cost. Reads Claude Code's transcripts of the DM's folder, panel\logs\usage.jsonl (which night was
// which) and the practice nights' run files; how it counts is in count-lib.mjs. It starts no model, needs no Foundry
// and changes nothing in the game. Run on the PC, from the clone's top folder:
//   node dm-kit/build-test/dm-clerk/count-lookups.mjs                    since 2026-11-16
//   node dm-kit/build-test/dm-clerk/count-lookups.mjs --since 2026-12-10
// or from a copy of this branch outside the clone, writing nothing in the kit (while a test holds the PC):
//   --logs "<Malus DM>\panel\logs" --words <a file outside the kit>
// Prints the report (Markdown, for the brief's "As counted"): numbers and book names, never a page's text. The words the
// DM searched for go to panel\logs\lookup-words.json (never committed) and are not printed: one can name a person or
// place of a story kept from Dustin.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { PANEL, isDMProject, usageLines } from "../fresh-conversation/lib.mjs";
import { WIDE, charsPerToken, count, opened, reader, report, reportsOwn, trueOutput } from "./count-lib.mjs";

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const SINCE = Date.parse(`${arg("--since", "2026-11-16")}T00:00:00`) / 1000;
const PROJECTS = arg("--projects", path.join(os.homedir(), ".claude", "projects"));     // (another folder: the tests)
const LOGS = arg("--logs", path.join(PANEL, "logs"));
const day = (t) => { const d = new Date(t * 1000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

// ---------- the DM's transcripts ----------
const list = (dir) => { try { return fs.readdirSync(dir); } catch { return []; } };
const files = list(PROJECTS).filter(isDMProject)
  .flatMap((d) => list(path.join(PROJECTS, d)).filter((f) => f.endsWith(".jsonl")).map((f) => path.join(PROJECTS, d, f)))
  .filter((p) => fs.statSync(p).mtimeMs / 1000 >= SINCE);
const convs = [];
for (const p of files) {
  const r = reader(path.basename(p, ".jsonl"));
  for await (const line of readline.createInterface({ input: fs.createReadStream(p, "utf8"), crlfDelay: Infinity })) r.feed(line);
  const reqs = r.end().filter((x) => x.t >= SINCE);
  if (reqs.length) convs.push(reqs);
}
convs.sort((a, b) => a[0].t - b[0].t);
if (!convs.length) {
  console.log(`FAIL no DM transcript since ${day(SINCE)} under ${PROJECTS}`);
  process.exit(1);
}

// ---------- which kind of night a request was ----------
const { prices, turnKinds } = reportsOwn(fs.readFileSync(path.join(PANEL, "usage_report.py"), "utf8"));
const dmLines = usageLines(SINCE, path.join(LOGS, "usage.jsonl")).filter((l) => Array.isArray(l.ids) && turnKinds.includes(l.kind));
const logFrom = dmLines.reduce((t, l) => Math.min(t, l.t), Infinity), modeOf = new Map();
for (const l of dmLines) for (const id of [l.session, ...l.ids]) modeOf.set(id, l.mode);
trueOutput(convs, dmLines);
const runs = [];                                       // practice runs: from their first to their last note
for (const night of list(path.join(LOGS, "practice"))) {
  for (const f of list(path.join(LOGS, "practice", night)).filter((x) => /^run-.*\.json$/.test(x))) {
    try {
      const { run, records } = JSON.parse(fs.readFileSync(path.join(LOGS, "practice", night, f), "utf8"));
      const ts = [...(records.usage ?? []), ...(records.actions ?? [])].map((x) => x.t).filter((t) => t > 1.7e9);
      if (ts.length) runs.push({ from: Math.min(...ts) - 120, to: Math.max(...ts) + 60, night: run.kind === "tutorial" ? "the tutorial, by stand-ins" : "practice night" });
    } catch { /* a run file cut short tells nothing */ }
  }
}
const nightOf = (r) => {
  const mode = modeOf.get(r.id) ?? modeOf.get(r.session);
  const run = mode === "campaign" ? null : runs.find((x) => r.t >= x.from && r.t <= x.to);
  return run?.night ?? { campaign: "campaign", tutorial: "sandbox and PC tests" }[mode] ?? "before the usage log";
};

// ---------- the count ----------
// A conversation since the log began that the log has no line of never ran on the bridge: a build test's own DM
// (gm-screen/dm-turn.mjs and its kin, asked rules questions on purpose). It is counted apart.
const isTest = (c) => c[0].t >= logFrom && !c.some((r) => modeOf.has(r.id) || modeOf.has(r.session));
const play = convs.filter((c) => !isTest(c));
if (!play.length) {
  console.log("FAIL every DM transcript found is a build test's own: nothing to count");
  process.exit(1);
}
const ratio = charsPerToken(play);
const main = count(play, { prices, nightOf, ratio });
const wide = count(play, { prices, nightOf, ratio, kinds: WIDE });
const tests = count(convs.filter(isTest), { prices, ratio });
const found = opened(play);
const have = new Set(convs.flat().map((r) => r.id));
const gone = dmLines.filter((l) => l.ids.length && !l.ids.some((id) => have.has(id)));
const calls = (name) => gone.reduce((a, l) => a + (l.tools?.[name] ?? 0), 0);
const looked = Object.values(found.table).reduce((a, r) => a + r.Read + r.Grep + r.Glob, 0);
const lost = gone.length ? { turns: gone.length, from: day(Math.min(...gone.map((l) => l.t))), to: day(Math.max(...gone.map((l) => l.t))),
  Read: calls("Read"), Grep: calls("Grep"), Glob: calls("Glob"), rate: looked / main.all.turns } : null;
console.log(report({ main, wide, tests, found, lost, files: play.length, from: day(play[0][0].t), to: day(Math.max(...play.map((c) => c.at(-1).t))) }));

const out = arg("--words", path.join(LOGS, "lookup-words.json"));
fs.writeFileSync(out, `${JSON.stringify(found.words, null, 1)}\n`);
const many = Object.values(found.words).reduce((a, w) => a + w.length, 0);
console.log(`\n${many} different searches written to ${path.resolve(out)}, not shown here.`);
