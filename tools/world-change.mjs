// The one way a build makes a one-off change to the Malus world: a world change file in
// world-changes/, run through World CLI (fvtt-world-cli 1.4.0, pinned) on the hidden Claude login.
// Brief: project-files/briefs/world-cli.md. How to write a change file: docs/agents/world-change.md.
// Allow-listed on the PC (Dustin, 2026-11-19, decision 5), so spell it exactly like this:
//
//   node tools/world-change.mjs lint <file> [...]        checks a file; needs no Foundry (the cloud runs it)
//   node tools/world-change.mjs read <command> [key=value ...]   one read-only command, printed (or one JSON argument)
//   node tools/world-change.mjs look <file>              finds every name, runs the reads, writes nothing
//   node tools/world-change.mjs rehearse <file>          look, then every step as a World CLI dry run
//   node tools/world-change.mjs run <file>               game check, helper, connection and policy check,
//                                                        rehearse, world backup, the steps, the checks
//   node tools/world-change.mjs picture <scene name>     a picture of a scene into the run folder
//   node tools/world-change.mjs bin-list                 what is in the Build bin
//   node tools/world-change.mjs restore <run folder> [<step id>]   undo a run (or one step) from its records
//
// Every mode but lint refuses while a player is in the game, starts World CLI's helper and stops it
// at the end (decision 10). Run folders: C:\Users\daldr\FoundryMCP\world-change-runs\<file>\<time>\.
// Exit code 0 when everything passed, 1 when something stopped (the report says what), 2 for usage.
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { loadRegistry, makeRules, PINNED } from "./world-cli/rules.mjs";
import { lint, runFile, restoreRun, binList, createEngine, lookup, checkConnection, parseReadArgs } from "./world-cli/runner.mjs";
import * as pc from "./world-cli/pc.mjs";

const [mode, ...rest] = process.argv.slice(2);
const registry = loadRegistry();
const rules = makeRules(registry);
const policyJson = JSON.parse(readFileSync(path.join(pc.REPO, "tools", "world-cli", "policy.json"), "utf8"));
const say = (s = "") => console.log(s);

let helper = null;
const deps = {
  send: (c, p) => (helper ? helper.send(c, p) : Promise.resolve({ ok: false, error: { code: "NO_HELPER", message: "World CLI's helper is not running" } })),
  gameState: async () => pc.gameState(),
  startHelper: async () => {
    helper = await pc.startHelper({ log: (m) => say(`  (${m})`) });
    return { reloaded: helper.reloaded, stop: async () => { await helper.stop(); helper = null; } };
  },
  cliVersion: async () => pc.cliVersion(),
  backupWorld: async () => pc.backupWorld(),
  searchKit: async (ids) => pc.searchKit(ids),
  writeJson: async (f, v) => pc.writeJson(f, v),
  readJson: async (f) => pc.readJson(f),
  join: (...p) => path.join(...p),
  runsDir: pc.RUNS,
  now: () => new Date(),
};

function readChange(file) {
  const text = readFileSync(file, "utf8");
  try { return JSON.parse(text); } catch (e) { throw new Error(`${file} is not valid JSON: ${e.message}`); }
}

function printReport(r) {
  for (const s of r.steps ?? []) {
    const what = s.command ?? s.ops?.map((o) => o.command).join(" + ") ?? "";
    const t = (s.targets ?? []).filter((x) => x.role !== "parent" || !s.targets.some((y) => y.parent)).map((x) => `${x.family} "${x.name ?? "?"}" ${x.id ?? ""}`.trim()).join("; ");
    say(`${String(s.status ?? "-").padEnd(10)} ${s.id}  ${what}${t ? `  [${t}]` : ""}${s.summary ? `  ${s.summary}` : ""}`);
    for (const n of s.notes ?? []) say(`           ${n}`);
    if (s.actors?.some((a) => a.pc)) say(`           player character touched by Dustin's word: ${s.actors.filter((a) => a.pc).map((a) => a.name).join(", ")}`);
    if (s.made?.id) say(`           made ${s.made.family} ${s.made.id}`);
    if (s.error) say(`           ERROR ${s.error.code ?? ""} ${s.error.message}${s.error.details ? `\n           details ${JSON.stringify(s.error.details).slice(0, 1500)}` : ""}`);
  }
  for (const c of r.checks ?? []) say(`${c.ok ? "PASS" : "FAIL"}       check ${c.n} ${c.read}${c.why ? `  (${c.why})` : ""}`);
  for (const w of r.warnings ?? []) say(`WARNING    ${w}`);
  for (const e of r.errors ?? []) say(`STOPPED    ${e}`);
  if (r.backup?.path) say(`backup     ${r.backup.path} (${r.backup.files} files, live copy)`);
  else if (r.backup?.skipped) say(`backup     none: ${r.backup.skipped}`);
  if (r.connection) say(`connected  world ${r.connection.world}, ${r.connection.user}, Foundry ${r.connection.foundry}, ${r.connection.system}, World CLI ${r.connection.module}${r.helper?.reloaded ? " (the hidden login was reloaded first)" : " (no reload)"}`);
  say(`${r.ok ? "OK" : "NOT OK"}${r.stoppedAt ? ` (stopped at ${r.stoppedAt})` : ""}  report ${r.runDir ? path.join(r.runDir, "report.json") : "-"}`);
}

async function withWorld(fn) {
  const game = pc.gameState();
  if (game !== "off") throw new Error(`game check says "${game}": nothing runs while a player is in (or when it cannot tell)`);
  const h = await deps.startHelper();
  try {
    const eng = createEngine({ change: { pcs: [], steps: [], build: "read" }, registry, rules, deps });
    eng.mode = "look";
    const c = await checkConnection(eng, policyJson);
    console.error(`connected  world ${c.world}, ${c.user}, Foundry ${c.foundry}, ${c.system}, World CLI ${c.module}${h.reloaded ? " (the hidden login was reloaded first)" : " (no reload)"}`);
    return await fn(eng);
  } finally { await h.stop(); }
}

async function main() {
  if (mode === "lint") {
    if (!rest.length) return usage();
    let bad = 0;
    for (const f of rest) {
      let r;
      try { r = lint(readChange(f), { registry, rules, fileName: path.basename(f) }); }
      catch (e) { r = { errors: [e.message], warnings: [] }; }
      say(`${r.errors.length ? "FAIL" : "PASS"}  ${f}`);
      for (const e of r.errors) say(`      ${e}`);
      for (const w of r.warnings) say(`      warning: ${w}`);
      if (r.errors.length) bad++;
    }
    return bad ? 1 : 0;
  }
  if (["look", "rehearse", "run"].includes(mode)) {
    if (rest.length !== 1) return usage();
    const file = rest[0];
    const r = await runFile({ change: readChange(file), fileName: path.basename(file), registry, rules, policyJson, deps, mode });
    printReport(r);
    return r.ok ? 0 : 1;
  }
  if (mode === "read") {
    const [command, ...args] = rest;
    if (!command) return usage();
    if (!rules.reads.has(command)) { say(`STOPPED    "${command}" is not a read the runner allows${rules.whyRefused(command) ? `: ${rules.whyRefused(command)}` : ""}`); return 1; }
    let params;
    try { params = parseReadArgs(registry, command, args); } catch (e) { say(`STOPPED    ${e.message}`); return 2; }
    const res = await withWorld((eng) => eng.call(command, params));
    say(JSON.stringify(res, null, 1));
    return 0;
  }
  if (mode === "picture") {
    const name = rest.join(" ");
    if (!name) return usage();
    const out = await withWorld(async (eng) => {
      const id = await lookup(eng, { scene: name });
      const scene = await eng.get("scene", id);
      const file = path.join(pc.RUNS, "pictures", `${pc.stamp()}-${id}.png`);
      mkdirSync(path.dirname(file), { recursive: true });   // World CLI writes the file but makes no folder
      const r = pc.cli(["scene", "snapshot", "--scene-id", id, "--out", file, "--format", "png", "--json"]);
      let res = null; try { res = JSON.parse(r.stdout); } catch {}
      if (!res?.ok) throw new Error(`scene snapshot failed: ${res?.error?.message ?? r.stderr.trim()}`);
      return { file: res.result?.image?.path ?? file, scene: scene?.name, id, sandbox: !!(scene?.flags?.world?.tutorial), size: `${res.result?.image?.width}x${res.result?.image?.height}` };
    });
    say(`picture    ${out.file}  (${out.size}, scene "${out.scene}" ${out.id})`);
    say(out.sandbox
      ? "           a sandbox scene: the picture may be shown to Dustin"
      : "           NOT a sandbox scene: it shows hidden tokens and secret doors; describe it in words, never send it to Dustin (decision 9)");
    return 0;
  }
  if (mode === "bin-list") {
    const rows = await withWorld((eng) => binList(eng));
    if (!rows.length) say("The Build bin is empty.");
    for (const r of rows) say(`${r.family.padEnd(8)} ${r.id}  "${r.was ?? r.name}"  binned by ${r.by ?? "?"} on ${r.at ?? "?"}`);
    return 0;
  }
  if (mode === "restore") {
    const [runDir, stepId] = rest;
    if (!runDir) return usage();
    const r = await restoreRun({ runDir: path.resolve(runDir), stepId, registry, rules, policyJson, deps });
    for (const s of r.steps) {
      say(`${s.status.padEnd(10)} ${s.id}  ${s.ops.map((o) => o.command).join(" + ")}`);
      for (const n of s.notes) say(`           ${n}`);
      if (s.error) say(`           ERROR ${s.error}`);
    }
    for (const e of r.errors ?? []) say(`STOPPED    ${e}`);
    if (r.backup) say(`backup     ${r.backup.path}`);
    say(r.ok ? "OK" : "NOT OK");
    return r.ok ? 0 : 1;
  }
  return usage();
}

function usage() {
  say(`World CLI ${PINNED} runner. Usage:
  node tools/world-change.mjs lint <file> [...]
  node tools/world-change.mjs read <command> [key=value ...]   (e.g. read actor.list name="Marta Holz")
  node tools/world-change.mjs look|rehearse|run <file>
  node tools/world-change.mjs picture <scene name>
  node tools/world-change.mjs bin-list
  node tools/world-change.mjs restore <run folder> [<step id>]`);
  return 2;
}

main().then((code) => { process.exitCode = code; }, (e) => { say(`STOPPED    ${e.message}`); process.exitCode = 1; });
