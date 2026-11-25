// The count (Do lines, issue #56, brief project-files/briefs/do-lines.md "PC step, Build 1", check 0): the DM's tool
// calls since 2026-11-16, by name and macro action, read from Claude Code's own transcripts of the DM's folder (they
// hold each call's arguments, so a call is judged as do-lib.mjs classify judges it: a Condition, a door, a hidden
// token, a light, a sheet value, XP, or a macro action dm-kit\hand\do.json allows). Then: how many calls a line
// covers, how many turns had only covered calls (those become one request) and the tokens of their extra requests.
// Read only: it changes nothing and starts no model. Run from the clone's top folder:
//   node dm-kit/build-test/do-lines/count-calls.mjs                   since 2026-11-16
//   node dm-kit/build-test/do-lines/count-calls.mjs --since 2026-11-20 --to 2026-11-25
// Prints the tables in Markdown, for the brief's "What the count found".
import { classify, dmTurns, registry, tokensOf } from "./do-lib.mjs";

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const since = Date.parse(arg("--since", "2026-11-16") + (/T/.test(arg("--since", "")) ? "" : "T00:00:00"));
const to = process.argv.includes("--to") ? Date.parse(arg("--to") + "T23:59:59") : Infinity;
const reg = registry();
const turns = dmTurns(since, to).filter((t) => t.requests.length);
if (!turns.length) { console.log("No DM turns found under ~/.claude/projects for that window."); process.exit(1); }

const byName = new Map();                 // label -> {n, covered}
let calls = 0, covered = 0;
let withCalls = 0, onlyCovered = 0, onlyReq = 0, someCovered = 0;
const extra = { input_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, output_tokens: 0 };
let allReq = 0;
for (const t of turns) {
  allReq += t.requests.length;
  const cs = t.requests.flatMap((r) => r.calls);
  if (!cs.length) continue;
  withCalls++;
  const judged = cs.map((c) => ({ ...classify(c, reg), tool: String(c.name ?? "").replace(/^mcp__foundry-mcp__/, "") }));
  for (const j of judged) {
    const label = j.form.startsWith("macro ") ? j.form : j.covered ? `${j.tool} (as > Do: ${j.form})` : j.form.replace(/^mcp__/, "");
    const e = byName.get(label) ?? { n: 0, covered: j.covered };
    e.n++;
    byName.set(label, e);
    calls++;
    if (j.covered) covered++;
  }
  if (judged.every((j) => j.covered)) {
    onlyCovered++;
    onlyReq += t.requests.length;
    for (const r of t.requests.slice(1)) for (const k of Object.keys(extra)) extra[k] += r.usage[k] ?? 0;
  } else if (judged.some((j) => j.covered)) someCovered++;
}
const k = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n));
const day = (ms) => new Date(ms).toISOString().slice(0, 10);
const saved = onlyReq - onlyCovered;
console.log(`## The count (${day(turns[0].t)} to ${day(turns.at(-1).t)}, the DM's transcripts)\n`);
console.log(`- DM turns: ${turns.length}, requests: ${allReq} (${(allReq / turns.length).toFixed(2)} a turn)`);
console.log(`- tool calls: ${calls}; a Do line covers ${covered} (${calls ? Math.round((100 * covered) / calls) : 0}%)`);
console.log(`- turns with tool calls: ${withCalls}; with only covered calls: ${onlyCovered} (${onlyReq} requests, so ${saved} ` +
  `extra request(s) a line saves); with some covered: ${someCovered} more`);
console.log(`- the extra requests' tokens: ${k(tokensOf(extra))} (input ${k(extra.input_tokens)}, cache read ` +
  `${k(extra.cache_read_input_tokens)}, cache write ${k(extra.cache_creation_input_tokens)}, output ${k(extra.output_tokens)})` +
  (saved ? `, about ${k(Math.round(tokensOf(extra) / saved))} each` : ""));
console.log(`- requests a turn with lines: at most ${((allReq - saved) / turns.length).toFixed(2)} (from ${(allReq / turns.length).toFixed(2)}); ` +
  `covered calls in turns with other calls save the call, and sometimes a request too\n`);
console.log("| Call | Count | A line covers it |\n|---|---|---|");
for (const [label, e] of [...byName.entries()].sort((a, b) => b[1].n - a[1].n)) {
  console.log(`| ${label} | ${e.n} | ${e.covered ? "yes" : ""} |`);
}
