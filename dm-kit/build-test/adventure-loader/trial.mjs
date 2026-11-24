// Adventure loader Build 1 (thread "Build the adventure loader"): the compendium name index and the stat block trial,
// for the PC step. Brief: project-files/briefs/adventure-loader.md, section 3 ("First thing the build proves") and
// "How to check it worked", PC check 1. The order, PC and cloud: docs/agents/load-adventure.md, "The stat block trial".
//
//   node dm-kit/build-test/adventure-loader/trial.mjs index   every owned pack read: the name index, its details,
//                                                            and how World CLI answers (the paths the change files use)
//   node dm-kit/build-test/adventure-loader/trial.mjs check   after the trial's change files have run: reads the
//                                                            trial sheets back; writes the trial report and methods-suggested.json
//
// Between the two, a cloud thread writes the trial's change files into world-changes/ from what "index" wrote
// (node tools/adventure/trial.mjs files), and the PC step runs them with node tools/world-change.mjs run, then
// "check", then the trial's tidy file. What the trial makes and how its read-back is judged is pure code in
// tools/adventure/trial.mjs (tested in the cloud); "check" makes that plan again from this PC's index and stops if the
// committed files differ from it.
// Why the index reads the packs in the hidden login's page and not through World CLI: compendium.index gives an
// entry's name and id only, and compendium.get one entry a call, while the index needs every entry of every owned pack
// with its items, effects and creation scripts (thousands of documents, read in one pass). The probe then asks World
// CLI once each (actor.get, compendium.get), so the change files use the paths World CLI's own answers have.
// Run from the clone's top folder (C:\Users\daldr\repos\malus-dm-kit): dm-kit is a link, so this file finds tools/
// through the current folder. Its own files go outside the repo: the index to C:\Users\daldr\FoundryMCP\adventure-loader\,
// the rest to C:\Users\daldr\FoundryMCP\world-change-runs\adventure-loader-trial\. It writes nothing in the world:
// every change is a change file run through tools/world-change.mjs. GENERIC: it knows no adventure.
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
if (!existsSync(path.join(ROOT, "tools", "world-change.mjs"))) {
  console.log("STOPPED    run this from the clone's top folder (C:\\Users\\daldr\\repos\\malus-dm-kit)");
  process.exit(2);
}
const imp = (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);
const pc = await imp("tools/world-cli/pc.mjs");
const { getPath, findList } = await imp("tools/world-cli/runner.mjs");
const { findGamePage, evaluate } = await imp("tools/claude-login.mjs");
const P = await imp("tools/adventure/pack.mjs");
const T = await imp("tools/adventure/trial.mjs");

const STEP = process.argv[2];
const OUT = path.join(pc.MCP, "adventure-loader");
const INDEX = path.join(OUT, "compendium-index.json"), DETAILS = path.join(OUT, "compendium-details.json");
const TRIAL = path.join(pc.RUNS, "adventure-loader-trial");
const PROBE = path.join(OUT, "probe.json");
const CHANGES = path.join(ROOT, "world-changes");
const say = (s) => console.log(s);
class Stop extends Error {}
const stop = (m) => { throw new Stop(m); };

async function inPage(expr, ms = 600000) {
  const { page, why } = await findGamePage();
  if (!page) stop(`the hidden Claude login is not up (${why})`);
  return evaluate(page, expr, ms);
}
function nobodyPlays() {
  const g = pc.gameState();
  if (g !== "off") stop(`game check says "${g}": the trial waits until nobody plays`);
}

// every path in a value whose value passes test (arrays by index), shortest first
function pathsTo(obj, test, at = "", out = []) {
  if (obj && typeof obj === "object" && out.length < 200) {
    for (const [k, v] of Object.entries(obj)) {
      const p = at ? `${at}.${k}` : k;
      if (test(p, v)) out.push(p);
      pathsTo(v, test, p, out);
    }
  }
  return out.sort((a, b) => a.split(".").length - b.split(".").length);
}
const parentOf = (p) => p.split(".").slice(0, -1).join(".");
const at = (obj, p) => (p ? getPath(obj, p) : obj);

// ---------- index: every owned pack, read in the hidden login's page (reads only)

const INDEX_PAGE = `(async () => {
  const TRIG = ["immediate", "onCreate", "addItems"];
  const CH = ["ws", "bs", "s", "t", "i", "ag", "dex", "int", "wp", "fel"];
  const owned = (p) => p.metadata.packageName === "wfrp4e" || /^wfrp4e-/.test(p.metadata.packageName);
  const packs = game.packs.filter((p) => owned(p) && ["Actor", "Item"].includes(p.documentName));
  const scripted = (d) => Array.from(d.effects ?? []).some((x) => (x?.system?.scriptData ?? []).some((s) => TRIG.includes(s.trigger)));
  const index = {}, details = {};
  let docs = 0;
  for (const p of packs) {
    const rows = [], det = [];
    for (const d of await p.getDocuments()) {
      docs++;
      if (p.documentName === "Item") {
        const e = { n: d.name, t: d.type };
        const eff = Array.from(d.effects ?? []);
        if (d.type === "skill") { e.c = d.system?.characteristic?.value ?? null; if (d.system?.grouped?.value) e.g = d.system.grouped.value; }
        if (eff.length) e.e = eff.length;
        const spec = d.type === "skill" && (/\\(any/i.test(d.name) || (d.system?.grouped?.value === "isSpec" && !/\\(/.test(d.name)));
        if (scripted(d) || spec || ["career", "critical", "injury"].includes(d.type)) e.ask = 1;
        rows.push(e);
        const mods = {};
        for (const x of eff) for (const c of x.changes ?? []) {
          const m = /^system\\.characteristics\\.(\\w+)\\.(?:modifier|initial|value)$/.exec(c.key ?? "");
          if (m && CH.includes(m[1]) && Number(c.mode) === 2 && !Number.isNaN(Number(c.value))) mods[m[1]] = (mods[m[1]] ?? 0) + Number(c.value);
        }
        if (Object.keys(mods).length) det.push({ n: d.name, t: d.type, mods });
      } else {
        rows.push({ n: d.name, t: d.type });
        const s = d.system ?? {};
        det.push({ n: d.name, t: d.type, m: s.details?.move?.value ?? null, w: s.status?.wounds?.max ?? null,
          ch: Object.fromEntries(CH.map((k) => [k, s.characteristics?.[k]?.value ?? null])),
          items: d.items.map((i) => [i.name, i.type, String(i.system?.specification?.value ?? ""), Number(i.system?.advances?.value ?? 0)]) });
      }
    }
    rows.sort((a, b) => a.n.localeCompare(b.n) || a.t.localeCompare(b.t));
    index[p.collection] = { label: p.metadata.label, module: p.metadata.packageName, type: p.documentName, entries: rows };
    if (det.length) details[p.collection] = det;
  }
  return { index, details, docs, packs: packs.length, foundry: game.version, system: game.system.id + " " + game.system.version, world: game.world.id, user: game.user.name };
})()`;

// What the page knows that World CLI's answers are compared with: an NPC already in the world (its numbers, for
// finding them in actor.get's answer), the Core Human's own keys for automatic sums, and the windows open now.
const PROBE_PAGE = `(async () => {
  const keys = (o, at = "", out = [], under = false) => { if (o && typeof o === "object" && !Array.isArray(o)) for (const [k, v] of Object.entries(o)) { const p = at ? at + "." + k : k; const hit = under || /autocalc/i.test(k); if (hit && (v === null || typeof v !== "object")) out.push({ path: p, value: v }); keys(v, p, out, hit); } return out; };
  const npc = game.actors.find((a) => a.type === "npc" && !a.hasPlayerOwner && !a.folder?.getFlag?.("world", "buildBin") && a.items.size);
  let human = null, humanPack = null;
  for (const p of game.packs.filter((x) => x.metadata.packageName === "wfrp4e-core" && x.documentName === "Actor")) {
    const hit = (await p.getIndex()).find((e) => e.name === "Human");
    if (hit) { human = await p.getDocument(hit._id); humanPack = p.collection; break; }
  }
  const win = [...Object.values(ui.windows ?? {}), ...Array.from(foundry.applications?.instances?.values?.() ?? [])]
    .map((w) => ({ title: String(w.title ?? ""), kind: w.constructor?.name ?? "" }));
  return {
    npc: npc ? { id: npc.id, name: npc.name, ws: npc.system.characteristics.ws.value, m: npc.system.details.move.value, w: npc.system.status.wounds.max } : null,
    human: human ? { pack: humanPack, autoCalc: keys(human.toObject()) } : null, windows: win,
  };
})()`;

async function probeCli(page, details) {
  const out = { errors: [] };
  const h = await pc.startHelper({ log: (m) => say(`  (${m})`) });
  try {
    // actor.get with prepared data: where the twelve numbers are
    if (page.npc) {
      const env = await h.send("actor.get", { actorId: page.npc.id, include: ["prepared"] });
      if (!env.ok) out.errors.push(`actor.get: ${env.error?.code} ${env.error?.message}`);
      else {
        const r = env.result;
        out.actorKeys = Object.keys(r ?? {});
        const ws = pathsTo(r, (p, v) => /(^|\.)characteristics\.ws\.value$/.test(p) && v === page.npc.ws);
        const best = ws.find((p) => /prepared/i.test(p)) ?? ws[0];
        if (!best) out.errors.push(`actor.get: no characteristics.ws.value equal to ${page.npc.ws} in the answer (keys ${out.actorKeys.join(", ")})`);
        else {
          const prefix = best.replace(/characteristics\.ws\.value$/, "");
          const near = (tail, want) => (getPath(r, prefix + tail) === want ? prefix + tail
            : pathsTo(r, (p, v) => p.endsWith(tail) && v === want).find((p) => /prepared/i.test(p)) ?? pathsTo(r, (p, v) => p.endsWith(tail) && v === want)[0] ?? null);
          out.check = { include: ["prepared"], char: `${prefix}characteristics.{k}.value`, m: near("details.move.value", page.npc.m), w: near("status.wounds.max", page.npc.w) };
          if (!out.check.m || !out.check.w) out.errors.push(`actor.get: Movement or Wounds not found beside ${best}`);
        }
      }
    } else out.errors.push("no NPC with items in the world to read back with actor.get");
    // compendium.get with effects: where an entry's system data and its effects are
    const talent = pickTalentForShape(details);
    if (talent) {
      const idx = await h.send("compendium.index", { pack: talent.pack, name: talent.name, exact: true });
      const row = findList(idx.result ?? {})?.[0];
      const entryId = row?.id ?? row?._id;
      if (!entryId) out.errors.push(`compendium.index found no "${talent.name}" in ${talent.pack}`);
      else {
        const env = await h.send("compendium.get", { pack: talent.pack, entryId, include: ["effects"] });
        if (!env.ok) out.errors.push(`compendium.get: ${env.error?.code} ${env.error?.message}`);
        else {
          const r = env.result;
          out.compendiumKeys = Object.keys(r ?? {});
          const sys = pathsTo(r, (p, v) => /(^|\.)system$/.test(p) && v && typeof v === "object" && !Array.isArray(v) && at(r, parentOf(p))?.name === talent.name)[0];
          const eff = pathsTo(r, (p, v) => /(^|\.)effects$/.test(p) && Array.isArray(v) && v.length > 0)[0];
          if (!sys || !eff) out.errors.push(`compendium.get: no system data or no effects for "${talent.name}" (keys ${out.compendiumKeys.join(", ")})`);
          else out.data = { system: sys, effects: eff, readOn: talent };
        }
      }
    } else out.errors.push("no Core talent with an effect and no creation script in the index");
  } finally { await h.stop(); }
  return out;
}

// a Core talent with an effect that asks nothing, for reading compendium.get's shape
function pickTalentForShape(index) {
  for (const [pack, p] of Object.entries(index.packs)) {
    if (p.module !== "wfrp4e-core" || p.type !== "Item") continue;
    const e = p.entries.find((x) => x.t === "talent" && x.e && !x.ask);
    if (e) return { pack, name: e.n };
  }
  return null;
}

async function index() {
  nobodyPlays();
  const r = await inPage(INDEX_PAGE);
  if (r.world !== "malus" || r.user !== "Claude") stop(`the hidden login is "${r.user}" in "${r.world}"`);
  const made = new Date().toISOString();
  const idx = { version: 1, made, foundry: r.foundry, system: r.system,
    note: "The owned compendia by name and type (tools/adventure/pack.mjs explains the fields). Written by dm-kit/build-test/adventure-loader/trial.mjs index; commit it as tools/adventure/compendium-index.json.",
    packs: r.index };
  const det = { version: 1, made, note: "The bestiaries' own numbers and what talents add. Never commit this file: a load stages it (docs/agents/load-adventure.md).", packs: r.details };
  pc.writeJson(INDEX, idx);
  pc.writeJson(DETAILS, det);
  const all = Object.values(r.index);
  const n = (type) => all.filter((p) => p.type === type).reduce((s, p) => s + p.entries.length, 0);
  const asks = all.flatMap((p) => p.entries).filter((e) => e.ask).length;
  say(`index      ${r.packs} packs (${all.filter((p) => p.type === "Item").length} of items, ${all.filter((p) => p.type === "Actor").length} of actors) from ${new Set(all.map((p) => p.module)).size} modules; ${r.docs} documents read`);
  say(`           ${n("Item")} items (${asks} may ask a question when made), ${n("Actor")} actors; ${r.foundry}, ${r.system}`);
  say(`wrote      ${INDEX}`);
  say(`wrote      ${DETAILS}`);

  const page = await inPage(PROBE_PAGE, 120000);
  const cli = await probeCli(page, P.mergeDetails(JSON.parse(JSON.stringify(idx)), det));
  const autoCalc = page.human?.autoCalc ?? [];
  // the switch is a yes/no the Human holds (system.settings.autoCalc.wounds in WFRP4e 10); a leftover flag at null is not it
  const wounds = autoCalc.find((x) => /wound/i.test(x.path) && typeof x.value === "boolean")?.path ?? null;
  const probe = { made, npc: page.npc, humanPack: page.human?.pack ?? null, autoCalc, woundsSwitch: wounds, windowsBefore: page.windows, ...cli };
  pc.writeJson(PROBE, probe);
  say(`probe      actor.get: ${cli.check ? `numbers at ${cli.check.char}, Movement ${cli.check.m}, Wounds ${cli.check.w}` : "NOT FOUND"}`);
  say(`           compendium.get: ${cli.data ? `system data at ${cli.data.system}, effects at ${cli.data.effects}` : "NOT FOUND"}`);
  say(`           the sheet's own Wounds sum: ${wounds ?? `NOT FOUND (keys with autoCalc: ${autoCalc.map((x) => `${x.path}=${JSON.stringify(x.value)}`).join(", ") || "none"})`}`);
  for (const e of cli.errors) say(`NOTE       ${e}`);
  say(`wrote      ${PROBE}`);
  say(`${cli.check && cli.data && wounds ? "PASS" : "FAIL"}       index and probe${cli.check && cli.data && wounds ? "" : ": the files step uses the guesses in tools/adventure/methods.json where the probe found nothing"}`);
  say(`next       the cloud thread stages these three and writes the trial's change files: ${INDEX}, ${DETAILS}, ${PROBE}`);
}

function loadIndexHere() {
  if (!existsSync(INDEX) || !existsSync(DETAILS)) stop(`no index at ${INDEX} (run "index" first)`);
  return P.loadIndex(INDEX, { details: DETAILS, needDetails: true });
}
const methodsHere = (probe) => T.withProbe(P.readJson(path.join(ROOT, "tools", "adventure", "methods.json")), probe);

// The plan again, from this PC's index and probe and the day of the committed files; it must be what the cloud wrote.
function planHere() {
  const index = loadIndexHere();
  const probe = P.tryJson(PROBE);
  if (!probe) stop(`no probe at ${PROBE} (run "index" first)`);
  if (probe.made !== index.made) stop(`${PROBE} is not from the same index run as ${INDEX}: run "index" again, and the cloud files step`);
  // the newest round: "2026-11-24", then "2026-11-24-r2" and so on (a round's files are new names, so no step is skipped)
  const day = readdirSync(CHANGES).map((n) => /^(\d{4}-\d{2}-\d{2}(?:-r\d+)?)-adventure-loader-trial-a-import\.json$/.exec(n)?.[1]).filter(Boolean)
    .sort((a, b) => a.slice(0, 10).localeCompare(b.slice(0, 10)) || Number(a.slice(12) || 1) - Number(b.slice(12) || 1)).pop();
  if (!day) stop("no trial change files in world-changes/: the cloud thread writes them (node tools/adventure/trial.mjs files) and pushes");
  let plan;
  try { plan = T.trialChanges({ index, methods: methodsHere(probe), day, aliases: P.tryJson(P.ALIASES_FILE)?.items ?? {} }); }
  catch (e) { stop(e.message); }
  const off = T.differs(plan, (n) => P.tryJson(path.join(CHANGES, n)));
  if (off.length) stop(`these files in world-changes/ are not the plan made from this PC's index: ${off.join(", ")} (run "index" again and the cloud files step)`);
  return { plan, probe, day };
}

// ---------- check: what is on the sheets, what each step did, and what methods.json should say

function lastRun(file) {
  const dir = path.join(pc.RUNS, file.replace(/\.json$/, ""));
  if (!existsSync(dir)) return null;
  const d = readdirSync(dir).filter((x) => /^\d{8}-\d{6}-run$/.test(x)).sort().pop();
  const r = d ? P.tryJson(path.join(dir, d, "report.json")) : null;
  const change = P.tryJson(path.join(CHANGES, file));
  // the report names each step by id; the file's own note says which printed item it is
  if (r) r.steps = (r.steps ?? []).map((s) => ({ ...s, note: change?.steps?.find((x) => x.id === s.id)?.note }));
  return r;
}

const READBACK = `(() => {
  const CH = ["ws", "bs", "s", "t", "i", "ag", "dex", "int", "wp", "fel"];
  const keys = (o, at = "", out = {}, under = false) => { if (o && typeof o === "object" && !Array.isArray(o)) for (const [k, v] of Object.entries(o)) { const p = at ? at + "." + k : k; const hit = under || /autocalc/i.test(k); if (hit && typeof v !== "object") out[p] = v; keys(v, p, out, hit); } return out; };
  const sheets = game.actors.filter((a) => a.getFlag("world", "adventureLoaderTrial")).map((a) => ({
    name: a.name, folder: a.folder?.name ?? null, binned: !!a.folder?.getFlag?.("world", "buildBin"),
    numbers: { m: a.system.details.move.value, ...Object.fromEntries(CH.map((k) => [k, a.system.characteristics[k].value])), w: a.system.status.wounds.max },
    items: a.items.map((i) => ({ name: i.name, type: i.type, spec: String(i.system?.specification?.value ?? ""), adv: Number(i.system?.advances?.value ?? 0), qty: Number(i.system?.quantity?.value ?? 0), effects: i.effects.size })),
    autoCalc: keys(a.toObject()), ownership: a.ownership?.default ?? null,
  }));
  const windows = [...Object.values(ui.windows ?? {}), ...Array.from(foundry.applications?.instances?.values?.() ?? [])]
    .map((w) => ({ title: String(w.title ?? ""), kind: w.constructor?.name ?? "" }));
  return { sheets, windows };
})()`;

async function check() {
  nobodyPlays();
  const { plan, probe, day } = planHere();
  const readback = await inPage(READBACK, 120000);
  const runs = Object.fromEntries(Object.values(plan.expected).map((e) => [e.file, lastRun(e.file)]));
  const v = T.judge({ expected: plan.expected, readback, runs, probe, methods: methodsHere(probe), day });
  for (const r of v.results) say(`${r.verdict.padEnd(10)} ${r.what}: ${r.text}`);
  pc.writeJson(path.join(TRIAL, "methods-suggested.json"), v.methods);
  pc.writeJson(path.join(TRIAL, "trial-report.json"), { at: new Date().toISOString(), ...v, readback, probe: { check: probe.check, data: probe.data, woundsSwitch: probe.woundsSwitch, errors: probe.errors } });
  say(`wrote      ${path.join(TRIAL, "methods-suggested.json")}`);
  const out = readback.sheets.filter((s) => !s.binned).map((s) => s.name);
  const missing = Object.values(plan.expected).map((e) => e.sheet).filter((n) => !out.includes(n));
  if (!out.length) say("tidy       no trial sheet is out of the bin");
  else if (missing.length) say(`tidy       not made, so the tidy file would stop on it: ${missing.join(", ")}; the cloud writes a tidy file without it`);
  else say(`next       node tools/world-change.mjs run world-changes\\${T.fileName(day, "tidy")}`);
  say(`${v.passed ? "PASS" : "FAIL"}       the stat block trial${v.passed ? "" : ": see the lines above"}; report ${path.join(TRIAL, "trial-report.json")}`);
}

const STEPS = { index, check };
try {
  if (!STEPS[STEP]) { say(`usage: node dm-kit/build-test/adventure-loader/trial.mjs ${Object.keys(STEPS).join(" | ")}`); process.exit(2); }
  await STEPS[STEP]();
} catch (e) {
  if (e instanceof Stop) { say(`STOPPED    ${e.message}`); process.exit(1); }
  throw e;
}
