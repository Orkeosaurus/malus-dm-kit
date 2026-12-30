// Step 0 of the DM's clerk (#58, brief project-files/briefs/dm-clerk.md): what share of the DM's usage its book and
// novel look-ups cost. Reads Claude Code's transcripts of the DM's folder, panel\logs\usage.jsonl (which night was
// which) and the practice nights' run files; how it counts is in count-lib.mjs. It starts no model, needs no Foundry
// and changes nothing in the game. Run on the PC, from the clone's top folder:
//   node dm-kit/build-test/dm-clerk/count-lookups.mjs                    since 2026-11-16
//   node dm-kit/build-test/dm-clerk/count-lookups.mjs --since 2026-12-10
// Prints the report (Markdown, for the brief's "As counted"): numbers and book names, never a page's text. The words the
// DM searched for go to panel\logs\lookup-words.json (never committed) and are not printed: one can name a person or
// place of a story kept from Dustin.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { KIT, PANEL, isDMProject, usageLines } from "../fresh-conversation/lib.mjs";
import { WIDE, charsPerToken, count, opened, pricesFrom, reader, report } from "./count-lib.mjs";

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
const log = usageLines(SINCE, path.join(LOGS, "usage.jsonl"));
const TURNS = new Set(["player", "roll", "raw", "alert", "quiet", "handover", "startup", "fix"]);   // usage_report.py TURN_KINDS
const modeOf = new Map(), dmLines = log.filter((l) => Array.isArray(l.ids) && TURNS.has(l.kind));
for (const l of dmLines) for (const id of [l.session, ...l.ids]) modeOf.set(id, l.mode);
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
const prices = pricesFrom(fs.readFileSync(path.join(PANEL, "usage_report.py"), "utf8"));
const ratio = charsPerToken(convs);
const main = count(convs, { prices, nightOf, ratio });
const wide = count(convs, { prices, nightOf, ratio, kinds: WIDE });
const found = opened(convs);
const have = new Set(convs.flat().map((r) => r.id));
const gone = dmLines.filter((l) => l.ids.length && !l.ids.some((id) => have.has(id)));
const calls = (name) => gone.reduce((a, l) => a + (l.tools?.[name] ?? 0), 0);
const looked = Object.values(found.table).reduce((a, r) => a + r.Read + r.Grep + r.Glob, 0);
const lost = gone.length ? { turns: gone.length, from: day(Math.min(...gone.map((l) => l.t))), to: day(Math.max(...gone.map((l) => l.t))),
  Read: calls("Read"), Grep: calls("Grep"), Glob: calls("Glob"), rate: looked / main.all.turns } : null;
console.log(report({ main, wide, found, lost, files: convs.length, from: day(convs[0][0].t), to: day(Math.max(...convs.map((c) => c.at(-1).t))) }));

const out = path.join(LOGS, "lookup-words.json");
fs.mkdirSync(LOGS, { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(found.words, null, 1)}\n`);
const many = Object.values(found.words).reduce((a, w) => a + w.length, 0);
console.log(`\n${many} different searches written to ${path.relative(KIT, out)}, not shown here.`);
