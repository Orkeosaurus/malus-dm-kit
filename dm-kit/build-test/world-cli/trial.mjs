// World CLI build (2026-11-20, thread "Build World CLI world changes"): the sandbox trial, for PC step B.
// Brief: project-files/briefs/world-cli.md ("How to check it worked", checks 1 to 13).
// PC steps, in order, with the change files between: project-files/briefs/world-cli-pc-steps.md.
//
//   node dm-kit/build-test/world-cli/trial.mjs before        fit, names, the "before" record; writes the pack and import files
//   node dm-kit/build-test/world-cli/trial.mjs pick          the import files again (no new "before" record)
//   node dm-kit/build-test/world-cli/trial.mjs connect       World CLI's helper found twice in a row (check 2)
//   node dm-kit/build-test/world-cli/trial.mjs locks         lock 1 (the runner) and lock 2 (the browser) refuse (check 3)
//   node dm-kit/build-test/world-cli/trial.mjs status        the DM Helper's status while the NPC is binned (check 7)
//   node dm-kit/build-test/world-cli/trial.mjs remove-file   writes the remove file from the make run's record (check 8)
//   node dm-kit/build-test/world-cli/trial.mjs mended        writes the mended stop file (check 10)
//   node dm-kit/build-test/world-cli/trial.mjs check         reads every trial report back and writes the 13 results
//
// Run from the clone's top folder (C:\Users\daldr\repos\malus-dm-kit). dm-kit is a link to the DM's folder, so this
// file finds tools/ through the current folder, never by a path relative to itself. It changes nothing in the world
// itself: every change is a change file run through tools/world-change.mjs. Its own files go to
// C:\Users\daldr\FoundryMCP\world-change-runs\trial\ (outside the repo).
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
if (!existsSync(path.join(ROOT, "tools", "world-change.mjs"))) {
  console.log("STOPPED    run this from the clone's top folder (C:\\Users\\daldr\\repos\\malus-dm-kit)");
  process.exit(2);
}
const imp = (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);
const pc = await imp("tools/world-cli/pc.mjs");
const R = await imp("tools/world-cli/rules.mjs");
const { lint } = await imp("tools/world-cli/runner.mjs");
const { findGamePage, evaluate } = await imp("tools/claude-login.mjs");

const STEP = process.argv[2];
const TRIAL = path.join(pc.RUNS, "trial");
const FILES = path.join(TRIAL, "files");
const MENDED = path.join(TRIAL, "mended");
const CHANGES = path.join(ROOT, "world-changes");
const DAY = "2026-11-20";
const F = (what) => `${DAY}-world-cli-trial-${what}.json`;
const FOLDER = "World CLI trial", NPC = "World CLI trial NPC", CAVE = "World CLI trial cave", SOURCE_CAVE = "The Drip Cave";
const CREATE_TRIGGERS = ["immediate", "onCreate", "addItems"];
const KINDS = ["trapping", "weapon", "armour", "skill", "talent"];
const registry = R.loadRegistry();
const rules = R.makeRules(registry);
const policyJson = JSON.parse(readFileSync(R.POLICY_FILE, "utf8"));
const out = [];
const say = (s) => { console.log(s); out.push(s); };
const readJson = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; } };
const writeJson = (f, v) => { mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, JSON.stringify(v, null, 1)); };
const base = (change) => ({ build: "world-cli", thread: "Build World CLI world changes", worldCli: R.PINNED, pcs: [], ...change });
class Stop extends Error {}
const stop = (m) => { throw new Stop(m); };

async function page() {
  const { page: p, why } = await findGamePage();
  if (!p) stop(`the hidden Claude login is not up (${why})`);
  return p;
}
const inPage = async (expr, ms = 120000) => evaluate(await page(), expr, ms);

// ---------- what is in the world: a fingerprint of every actor, item, journal and scene

const SNAPSHOT = `(() => {
  const h = (s) => { let x = 0x811c9dc5; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; } return x.toString(16); };
  const rows = [];
  for (const [kind, coll] of [["actor", game.actors], ["item", game.items], ["journal", game.journal], ["scene", game.scenes]]) {
    for (const d of coll) {
      const o = d.toObject();
      rows.push({ kind, id: d.id, name: d.name, folder: d.folder?.name ?? null, bin: !!d.folder?.getFlag?.("world", "buildBin"),
        hash: h(JSON.stringify(o)), modified: o._stats?.modifiedTime ?? null, by: game.users.get(o._stats?.lastModifiedBy)?.name ?? o._stats?.lastModifiedBy ?? null });
    }
  }
  return { at: Date.now(), rows, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    gms: game.users.filter((u) => u.active && u.isGM).map((u) => u.name) };
})()`;

// ---------- before

const NAMES = `(() => {
  const one = (coll, name, extra = () => true) => coll.filter((d) => d.name === name && extra(d));
  const copies = game.actors.filter((a) => a.getFlag("world", "tutorialCopy")).map((a) => ({ name: a.name, of: game.actors.get(a.getFlag("world", "tutorialOf"))?.name ?? null }));
  const caves = one(game.scenes, ${JSON.stringify(SOURCE_CAVE)}, (s) => s.folder?.name === "Sandbox");
  const rec = caves[0]?.getFlag("world", "sceneMaker")?.rec;
  const trial = ["actors", "journal", "scenes", "folders"].flatMap((c) => game[c].filter((d) => /World CLI trial/.test(d.name)).map((d) => c + ": " + d.name));
  const m = game.modules.get("fvtt-world-cli");
  return {
    world: game.world.id, user: game.user.name, foundry: game.version, system: game.system.id + " " + game.system.version,
    module: m ? { version: m.version, active: m.active, compatibility: m.compatibility } : null,
    gundrik: one(game.actors, "Gundrik Gimlisnev").length, lambert: one(game.actors, "Lambert Georgroch").length,
    copy: one(game.actors, "Gundrik (Tutorial)").length, copies,
    card: one(game.journal, "Sandbox test card").length,
    cave: caves.length, caveSandbox: !!caves[0]?.getFlag("world", "tutorial"),
    caveWayIn: rec?.ways_in?.[0]?.at ?? null, caveSpot: rec?.spots?.[0]?.at ?? null, trial,
  };
})()`;

// Entries of wfrp4e-core's Item packs: for each kind, a plain one (no effects at all, and no skill that asks for a
// specialisation) with a name no other core Item entry has, and one whose effect has a creation script (a probe:
// the 2026-11-19 sandbox hang was there). A pack's index carries no effects (PC step B, 2026-11-20: every entry
// looked plain), so each candidate is loaded and looked at. The trial's checks read the NPC's items by part of a
// name, so a pick may not share part of its name with an item the NPC carries (the Core "Human" stat block it is
// made from, or the NPC itself once made) or with another pick.
const PACKS = `(async () => {
  const TRIG = ${JSON.stringify(CREATE_TRIGGERS)}, KINDS = ${JSON.stringify(KINDS)}, MAX = 400;
  const core = game.packs.filter((p) => p.metadata.packageName === "wfrp4e-core");
  const carried = [];
  for (const p of core.filter((p) => p.documentName === "Actor")) {
    const hit = (await p.getIndex()).find((e) => e.name === "Human");
    if (hit) carried.push(...(((await p.getDocument(hit._id))?.items ?? []).map((i) => i.name)));
  }
  const npc = game.actors.find((a) => a.name === ${JSON.stringify(NPC)});
  if (npc) carried.push(...npc.items.map((i) => i.name));
  const rows = [];
  for (const p of core.filter((p) => p.documentName === "Item"))
    for (const e of await p.getIndex({ fields: ["type"] })) rows.push({ p, id: e._id, name: e.name, type: e.type });
  const count = new Map();
  for (const r of rows) count.set(r.name, (count.get(r.name) ?? 0) + 1);
  const low = (x) => String(x).toLowerCase();
  const chosen = [];
  const clash = (name) => [...carried, ...chosen].some((n) => low(n).includes(low(name)) || low(name).includes(low(n)));
  let loads = 0;
  const looked = new Map();
  const look = async (r) => {
    if (looked.has(r.id)) return looked.get(r.id);
    loads++;
    const d = await r.p.getDocument(r.id);
    const eff = Array.from(d?.effects ?? []);
    const scripted = eff.some((x) => (x?.system?.scriptData ?? []).some((s) => TRIG.includes(s.trigger)));
    const asks = r.type === "skill" && (d?.system?.grouped?.value === "isSpec" || /\\(any/i.test(r.name));
    const e = { pack: r.p.collection, id: r.id, name: r.name, type: r.type, effects: eff.length, scripted, asks };
    looked.set(r.id, e);
    return e;
  };
  const pool = rows.filter((r) => KINDS.includes(r.type) && count.get(r.name) === 1).sort((a, b) => a.name.localeCompare(b.name));
  const plain = {};
  for (const k of KINDS) for (const r of pool.filter((x) => x.type === k)) {
    if (loads >= MAX) break;
    if (clash(r.name)) continue;
    const e = await look(r);
    if (!e.effects && !e.asks) { plain[k] = e; chosen.push(e.name); break; }
  }
  let probe = [...looked.values()].find((e) => e.scripted && !clash(e.name)) ?? null;
  for (const k of ["talent", ...KINDS.filter((x) => x !== "talent")]) for (const r of pool.filter((x) => x.type === k)) {
    if (probe || loads >= MAX + 200) break;
    if (clash(r.name)) continue;
    const e = await look(r);
    if (e.scripted) probe = e;
  }
  return { plain, probe, loads, rows: rows.length, carried };
})()`;

// The import files, from the live packs (names read, never guessed). A kind with no plain pick this time keeps no
// file from an earlier pick: it is renamed to .stale, so a list of the folder never offers it.
async function pickFiles({ withPack }) {
  const { plain, probe, loads, rows, carried } = await inPage(PACKS, 300000);
  say(`packs      ${rows} wfrp4e-core Item entries; ${loads} loaded to look at their effects; ${carried.length} item names the trial NPC carries kept clear of`);
  const missing = KINDS.filter((k) => !plain[k]);
  if (missing.length) say(`NOTE       no plain wfrp4e-core entry of kind ${missing.join(", ")} with a unique name: that import is left out`);
  mkdirSync(FILES, { recursive: true });
  const weapon = plain.weapon ?? Object.values(plain).find(Boolean);
  if (!weapon) stop("no plain wfrp4e-core Item entry found");
  const files = [];
  const put = (name, change) => {
    const f = path.join(FILES, name);
    const r = lint(change, { registry, rules, fileName: name });
    if (r.errors.length) stop(`the written file ${name} fails lint: ${r.errors.join("; ")}`);
    writeJson(f, change); files.push(f);
  };
  if (withPack) put(F("pack"), base({
    why: "Trial check 5: the index of a wfrp4e-core pack (one entry, by its exact name)",
    steps: [{ id: "index", read: "compendium.index", params: { pack: weapon.pack, name: weapon.name, exact: true } }],
    check: [{ read: "compendium.index", params: { pack: weapon.pack, name: weapon.name, exact: true }, expect: { count: 1 } }],
  }));
  const npcRef = { $id: { actor: NPC, in: FOLDER } };
  const importFile = (what, e, why) => put(F(`import-${what}`), base({
    why,
    steps: [{ id: "import", command: "actor.item.import-from-compendium",
      params: { actorId: npcRef, pack: e.pack, entryId: { $id: { compendium: e.name, pack: e.pack } } },
      note: `${e.type} "${e.name}" from ${e.pack}${e.scripted ? " (carries a creation script)" : " (no effects)"}` }],
    check: [{ read: "actor.item.list", params: { actorId: npcRef, name: e.name }, expect: { count: 1 } }],
  }));
  for (const k of KINDS) if (plain[k]) importFile(k, plain[k], `Trial check 6: a plain ${k} from wfrp4e-core onto the trial NPC (actor.item.import-from-compendium)`);
  if (probe) importFile("scripted", probe, "Trial check 6, the probe: an item whose effect has a creation script; a hang here is the finding the brief allows, not a failure");
  for (const k of [...KINDS, "scripted"]) {
    const f = path.join(FILES, F(`import-${k}`));
    if (!(k === "scripted" ? probe : plain[k]) && existsSync(f)) { renameSync(f, `${f}.stale`); say(`NOTE       ${f} was from an earlier pick: renamed to .stale`); }
  }
  writeJson(path.join(TRIAL, "picked.json"), { plain, probe, at: new Date().toISOString() });
  say(`files      ${files.length} written to ${FILES}:`);
  for (const f of files) say(`           ${f}`);
  say(`picked     ${KINDS.filter((k) => plain[k]).map((k) => `${k} "${plain[k].name}"`).join(", ")}${probe ? `; probe ${probe.type} "${probe.name}" (creation script)` : "; no scripted entry found for a probe"}`);
}

// the pick again, after a fix to it, without a new "before" record (that one is taken once, before the first write)
async function pick() {
  const g = pc.gameState();
  if (g !== "off") stop(`game check says "${g}": the trial waits until nobody plays`);
  if (!readJson(path.join(TRIAL, "before.json"))) stop(`no before record (${path.join(TRIAL, "before.json")}): run "before" first`);
  await pickFiles({ withPack: false });
}

async function before() {
  const g = pc.gameState();
  if (g !== "off") stop(`game check says "${g}": the trial waits until nobody plays`);
  const n = await inPage(NAMES);
  if (n.world !== "malus" || n.user !== "Claude") stop(`the hidden login is "${n.user}" in "${n.world}"`);
  say(`foundry    ${n.foundry}, ${n.system}, world ${n.world}, hidden login ${n.user}`);

  // check 1: fit (the files Foundry loaded, against the pin)
  const pin = readJson(path.join(ROOT, "tools", "world-cli", "pin.json"));
  const mj = readJson(path.join(pc.MODULES, "fvtt-world-cli", "module.json"));
  const major = Number(String(pin.foundry).split(".")[0]);
  const c = mj?.compatibility ?? {};
  const fit = mj?.version === R.PINNED && Number(String(c.minimum ?? 0).split(".")[0]) <= major && (c.maximum == null || Number(String(c.maximum).split(".")[0]) >= major);
  say(`${fit ? "PASS" : "FAIL"}       check 1 fit: module.json ${mj?.version} compatibility ${JSON.stringify(c)}, Foundry ${n.foundry}, pin ${R.PINNED}; the tool ${pc.cliVersion()}`);
  if (!n.module?.active) stop("World CLI is not enabled in Malus (PC step B's install.mjs enable comes first)");

  const problems = [];
  if (n.gundrik !== 1) problems.push(`"Gundrik Gimlisnev": ${n.gundrik} actors`);
  if (n.lambert !== 1) problems.push(`"Lambert Georgroch": ${n.lambert} actors`);
  if (n.copy !== 1) problems.push(`"Gundrik (Tutorial)": ${n.copy} actors`);
  if (!n.copies.some((x) => x.of === "Lambert Georgroch")) problems.push(`no sandbox copy points at Lambert Georgroch (copies: ${n.copies.map((x) => `${x.name} -> ${x.of}`).join(", ")})`);
  if (n.card !== 1) problems.push(`"Sandbox test card": ${n.card} journals`);
  if (n.cave !== 1 || !n.caveSandbox) problems.push(`"${SOURCE_CAVE}" in the Sandbox scene folder: ${n.cave}, sandbox flag ${n.caveSandbox}`);
  if (!Array.isArray(n.caveWayIn) || !Array.isArray(n.caveSpot)) problems.push(`"${SOURCE_CAVE}" has no Scene Maker way in and spot (the make file places the token, wall and light there)`);
  if (n.trial.length) say(`NOTE       from an earlier try, already there: ${n.trial.join("; ")} (the make file skips what is there by name)`);
  if (problems.length) stop(`the trial files name things that are not as expected: ${problems.join("; ")}`);
  say(`names      Gundrik Gimlisnev, Lambert Georgroch (copied by the sandbox), Gundrik (Tutorial), Sandbox test card, ${SOURCE_CAVE} (way in ${n.caveWayIn}, spot ${n.caveSpot}): all there once`);

  const snap = await inPage(SNAPSHOT, 300000);
  writeJson(path.join(TRIAL, "before.json"), { ...snap, startedAt: new Date().toISOString() });
  say(`before     ${snap.rows.length} documents recorded (actors, items, journals, scenes) in ${path.join(TRIAL, "before.json")}`);

  await pickFiles({ withPack: true });
}

// ---------- check 2: the helper found twice in a row

async function connect() {
  const rows = [];
  for (const n of [1, 2]) {
    const h = await pc.startHelper({ log: (m) => say(`  (${m})`) });
    try {
      const info = (await h.send("system.info", {})).result ?? {};
      rows.push({ n, reloaded: h.reloaded, world: info.world?.id, user: info.user?.name, isGM: info.user?.isGM, foundry: info.foundry?.version,
        generation: info.foundry?.generation, system: `${info.system?.id} ${info.system?.version}`, module: info.module?.version });
      say(`connect ${n}  world ${info.world?.id}, ${info.user?.name} (GM ${!!info.user?.isGM}), Foundry ${info.foundry?.version}, ${info.system?.id} ${info.system?.version}, module ${info.module?.version}${h.reloaded ? ", after reloading the hidden login" : ", no reload"}`);
    } finally { await h.stop(); }
  }
  const ok = rows.every((r) => r.world === "malus" && r.user === "Claude" && r.isGM && String(r.foundry).startsWith("14") && r.system === "wfrp4e 10.1.2" && r.module === R.PINNED) && !rows[1].reloaded;
  writeJson(path.join(TRIAL, "connect.json"), { at: new Date().toISOString(), rows, ok });
  say(`${ok ? "PASS" : "FAIL"}       check 2 connect: ${ok ? "found twice; the second time with no reload and no click" : "see the lines above"}`);
}

// ---------- check 3: the locks

async function locks() {
  const refused = [["actor.delete", { actorId: "trialNoSuchActor" }], ["macro.execute", { macroId: "trialNoSuchMacro" }], ["setting.set", { namespace: "core", key: "trialNoSuchSetting", value: 1 }]];
  const rows = [];
  for (const [cmd, params] of refused) {
    const l = lint(base({ why: "lock test", steps: [{ id: "x", command: cmd, params }] }), { registry, rules });
    rows.push({ lock: 1, command: cmd, refused: l.errors.length > 0 && !rules.reads.has(cmd), why: l.errors[0] });
  }
  const h = await pc.startHelper({ log: (m) => say(`  (${m})`) });
  try {
    const live = await h.send("policy.snapshot", {});
    const diff = R.comparePolicy(live.result, R.expectedPolicy(registry, policyJson));
    rows.push({ lock: 2, command: "policy.snapshot", refused: diff.length === 0, why: diff.join("; ") || "equals tools/world-cli/policy.json" });
    // straight to World CLI, past the runner: dry runs with ids that name nothing
    for (const [cmd, params] of refused) {
      const env = await h.send(cmd, { ...params, dryRun: true });
      rows.push({ lock: 2, command: `${cmd} (dry run)`, refused: !env.ok && env.error?.code === "COMMAND_DENIED", why: env.ok ? "ALLOWED" : `${env.error?.code}: ${String(env.error?.message).slice(0, 160)}` });
    }
  } finally { await h.stop(); }
  for (const r of rows) say(`${r.refused ? "refused" : "NOT REFUSED"}  lock ${r.lock}  ${r.command}: ${r.why}`);
  const ok = rows.every((r) => r.refused);
  writeJson(path.join(TRIAL, "locks.json"), { at: new Date().toISOString(), rows, ok });
  say(`${ok ? "PASS" : "FAIL"}       check 3 locks`);
}

// ---------- check 7: the DM Helper's status while the NPC is in the bin

async function status() {
  const run = (args) => inPage(`(async () => { const m = game.macros.getName("DM Helper"); if (!m) return "(no DM Helper macro)";
    try { return String(await m.execute({ args: ${JSON.stringify(args)} }) ?? ""); } catch (e) { return "(DM Helper threw: " + e.message + ")"; } })()`, 120000);
  const table = await run({ action: "status" });
  const cave = await run({ action: "status", scene: CAVE }).catch(() => "");
  const binned = await inPage(`game.actors.filter((a) => a.name === ${JSON.stringify(`(bin) ${NPC}`)} && a.folder?.getFlag("world", "buildBin")).length`);
  const listed = table.includes(NPC);
  writeJson(path.join(TRIAL, "status.json"), { at: new Date().toISOString(), binned, listed, table, cave });
  say(`binned     ${binned === 1 ? `"(bin) ${NPC}" is in a Build bin folder` : `NOT FOUND in the bin (${binned})`}`);
  say(`${binned === 1 && !listed ? "PASS" : "FAIL"}       check 7 (status): the DM Helper's status for the table ${listed ? "LISTS" : "does not list"} the binned NPC`);
  say(`           (its token stays on the trial cave with its old token name: status for that scene ${cave.includes(NPC) ? "shows the token" : "does not show it"}; a finding for the bin, not a failure)`);
}

// ---------- check 8: the remove file, from the make run's record

function removeFile() {
  const file = path.join(pc.RUNS, F("scene").replace(/\.json$/, ""), "ledger.json");
  const ledger = readJson(file);
  const tok = ledger?.token?.made?.id, wall = ledger?.wall?.made?.id;
  if (!tok || !wall) stop(`the scene file's record holds no token and wall ids (${file}): run the scene file first`);
  const cave = { $id: { scene: CAVE, in: FOLDER } };
  const change = base({
    why: "Trial check 8: remove the trial token and the trial wall from the trial cave (ids from the scene file's record), then restore them",
    steps: [
      { id: "token", remove: { "scene.token": tok, of: cave }, note: "the trial NPC's token" },
      { id: "wall", remove: { "scene.wall": wall, of: cave }, note: "the trial wall" },
    ],
    check: [{ read: "scene.token.list", params: { sceneId: cave, name: NPC }, expect: { count: 0 } }],
  });
  const name = F("remove");
  const r = lint(change, { registry, rules, fileName: name });
  if (r.errors.length) stop(`the remove file fails lint: ${r.errors.join("; ")}`);
  writeJson(path.join(FILES, name), change);
  say(`file       ${path.join(FILES, name)} (token ${tok}, wall ${wall})`);
}

// ---------- check 10: the mended stop file, same name, so its record carries over

function mended() {
  const src = path.join(CHANGES, F("stop"));
  const c = JSON.parse(readFileSync(src, "utf8"));
  const step = c.steps.find((s) => s.id === "page");
  step.params.journalId = { $from: "made.journal.id" };
  step.note = "mended: id";
  const r = lint(c, { registry, rules, fileName: F("stop") });
  if (r.errors.length) stop(`the mended file fails lint: ${r.errors.join("; ")}`);
  writeJson(path.join(MENDED, F("stop")), c);
  say(`file       ${path.join(MENDED, F("stop"))} (step "page" mended; the same name, so the earlier run's record is used)`);
}

// ---------- check: every report back, the 13 results

function reports(file) {
  const dir = path.join(pc.RUNS, file.replace(/\.json$/, ""));
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((d) => /^\d{8}-\d{6}-(look|rehearse|run)$/.test(d)).sort()
    .map((d) => ({ dir: path.join(dir, d), mode: d.split("-").pop(), r: readJson(path.join(dir, d, "report.json")) })).filter((x) => x.r);
}
const lastRun = (file, mode = "run") => reports(file).filter((x) => x.mode === mode).pop() ?? null;
const ALARM = (e) => e?.code === "INTERNAL_ERROR" && (e.details?.paths || e.details?.fields);
const HUNG = (e) => /TIMEOUT|EXEC_ENDED|DISCONNECTED/.test(String(e?.code ?? "")) || /timed? ?out/i.test(String(e?.message ?? ""));
function classify(step) {
  if (step.status === "done" || step.status === "skipped") return "clean";
  if (ALARM(step.error)) return "false alarm?";
  if (HUNG(step.error)) return "hung";
  return step.status ?? "not run";
}

const READBACK = `(() => {
  const a = game.actors.find((x) => (x.name === ${JSON.stringify(NPC)} || x.name === ${JSON.stringify(`(bin) ${NPC}`)}) && x.getFlag("world", "worldCliTrial"));
  const j = game.journal.find((x) => /^(\\(bin\\) )?World CLI trial journal$/.test(x.name));
  const sj = game.journal.find((x) => /^(\\(bin\\) )?World CLI trial stop journal$/.test(x.name));
  const s = game.scenes.find((x) => /^(\\(bin\\) )?World CLI trial cave$/.test(x.name));
  const amp = j?.pages.find((p) => p.name === "Ampersand page");
  return {
    npc: a ? { name: a.name, items: a.items.map((i) => i.name + " [" + i.type + "]"), wounds: a.system?.status?.wounds?.value, species: a.system?.details?.species?.value, ws: a.system?.characteristics?.ws?.initial } : null,
    journal: j ? { name: j.name, pages: j.pages.map((p) => p.name), observer: j.ownership.default, ampersand: amp?.text?.content ?? null } : null,
    stopJournal: sj ? { pages: sj.pages.map((p) => p.name) } : null,
    cave: s ? { name: s.name, sandbox: !!s.getFlag("world", "tutorial"), active: s.active, tokens: s.tokens.filter((t) => t.name === ${JSON.stringify(NPC)}).map((t) => t.id),
      walls: s.walls.filter((w) => w.getFlag("world", "worldCliTrial")).map((w) => w.id), lights: s.lights.filter((l) => l.getFlag("world", "worldCliTrial")).map((l) => l.id) } : null,
    names: { gundrik: game.actors.filter((x) => x.name === "Gundrik Gimlisnev").length, lambert: game.actors.filter((x) => x.name === "Lambert Georgroch").length, copy: game.actors.filter((x) => x.name === "Gundrik (Tutorial)").length },
    users: game.users.map((u) => ({ name: u.name, gm: u.isGM, active: u.active })),
  };
})()`;

async function check() {
  const b = readJson(path.join(TRIAL, "before.json"));
  if (!b) stop(`no before record (${path.join(TRIAL, "before.json")}): run "before" first`);
  const since = Date.parse(b.startedAt);
  const results = [];
  const res = (n, verdict, text) => { results.push({ n, verdict, text }); say(`${verdict.padEnd(10)} check ${n}: ${text}`); };
  const rb = await inPage(READBACK);

  // 1, 2, 3
  const mj = readJson(path.join(pc.MODULES, "fvtt-world-cli", "module.json"));
  res(1, mj?.version === R.PINNED ? "PASS" : "FAIL", `module.json ${mj?.version}, compatibility ${JSON.stringify(mj?.compatibility)}; tool ${pc.cliVersion()} (the manifest was checked by install.mjs files)`);
  const cn = readJson(path.join(TRIAL, "connect.json"));
  res(2, cn?.ok ? "PASS" : "FAIL", cn ? cn.rows.map((r) => `#${r.n} ${r.world}/${r.user}/Foundry ${r.foundry}/${r.system}/module ${r.module}${r.reloaded ? " (reload)" : " (no reload)"}`).join("; ") : "connect was not run");
  const lk = readJson(path.join(TRIAL, "locks.json"));
  res(3, lk?.ok ? "PASS" : "FAIL", lk ? lk.rows.map((r) => `${r.command} ${r.refused ? "refused" : "NOT refused"}`).join("; ") : "locks was not run");

  // 4: Dustin's window. The pairing list and the helper's log say what code can; his own look says the rest.
  let pairList = null;
  try {
    const h = await pc.startHelper({ waitForBridge: false });
    try { const r = pc.cli(["--json", "auth", "list"]); pairList = JSON.parse(r.stdout)?.result?.pairings ?? null; } finally { await h.stop(); }
  } catch (e) { pairList = null; }
  let log = "";
  try { log = readFileSync(path.join(pc.RUNS, "helper.log"), "utf8").slice(-200000); } catch {}
  const strangers = log.split("\n").filter((l) => /pairing|unauthori[sz]ed|rejected|origin/i.test(l) && !/Malus hidden Claude login/.test(l)).slice(-5);
  const gm = rb.users.filter((u) => u.gm && u.name !== "Claude");
  res(4, pairList?.length === 1 ? "ASK DUSTIN" : "FAIL",
    `pairings: ${pairList ? pairList.map((p) => `"${p.label}" (${p.userName})`).join(", ") : "could not be read"}; other GM logins: ${gm.map((u) => `${u.name}${u.active ? " (on)" : " (off)"}`).join(", ") || "none"}; ` +
    `helper log lines about pairing or refused connections: ${strangers.length ? strangers.join(" | ").slice(0, 400) : "none"}. Ask Dustin whether his Gamemaster window, after F5, shows any new error or notice and plays as before`);

  // 5
  const reads = lastRun(F("reads")), pack = lastRun(F("pack"));
  res(5, reads?.r.ok && pack?.r.ok ? "PASS" : "FAIL", `reads ${reads ? (reads.r.ok ? "ok" : `stopped at ${reads.r.stoppedAt}`) : "not run"}; pack index ${pack ? (pack.r.ok ? "ok" : `stopped at ${pack.r.stoppedAt}`) : "not run"}`);

  // 6: each write clean, false alarm or hung (one file each, so one does not keep the next from being tried)
  const MAKES = ["folders", "npc", "wounds", "species", "journal", "scene"];
  const rows6 = [];
  const makeSteps = [];
  for (const k of MAKES) {
    const x = lastRun(F(k));
    if (!x) { rows6.push(`${k}: not run`); continue; }
    for (const s of x.r.steps ?? []) if (s.kind === "command") { rows6.push(`${k}.${s.id} ${classify(s)}`); makeSteps.push(s); }
    if (!x.r.ok && x.r.stoppedAt === "check") rows6.push(`${k}: a check failed (${x.r.checks.filter((c) => !c.ok).map((c) => c.why).join("; ")})`);
  }
  const makesOk = MAKES.every((k) => lastRun(F(k))?.r.ok);
  const picked = readJson(path.join(TRIAL, "picked.json")) ?? {};
  for (const k of [...KINDS, "scripted"]) {
    const x = lastRun(F(`import-${k}`));
    if (x) rows6.push(`import ${k}${k === "scripted" ? ` "${picked.probe?.name}"` : ""} ${x.r.ok ? "clean" : classify(x.r.steps?.find((s) => s.status === "failed") ?? {})}`);
  }
  const amp = lastRun(F("ampersand"));
  const ampText = rb.journal?.ampersand;
  const ampState = amp ? (amp.r.ok ? "clean" : ALARM(amp.r.steps?.[0]?.error) && /Salt &(amp;)? pepper/.test(ampText ?? "") ? "false alarm (the page reads back right)" : classify(amp.r.steps?.[0] ?? {})) : "not run";
  rows6.push(`ampersand ${ampState}${ampText ? ` [stored: ${ampText}]` : ""}`);
  const npcOk = rb.npc && rb.npc.wounds === 9 && rb.npc.species === "Human (World CLI trial)" && rb.npc.ws === 35 && KINDS.every((k) => rb.npc.items.some((i) => i.startsWith("World CLI trial") && i.endsWith(`[${k}]`)));
  const noHang = makeSteps.every((s) => classify(s) !== "hung" && !/^(failed|not run)$/.test(classify(s)));
  const sceneOk = rb.cave && rb.cave.sandbox && !rb.cave.active && rb.journal?.observer === 2;
  // plain imports count like the makes (the brief: hangs are allowed only on items with creation scripts)
  const plainRuns = KINDS.filter((k) => picked.plain?.[k]).map((k) => lastRun(F(`import-${k}`)));
  const importsClean = plainRuns.every((x) => x?.r.ok);
  const importsSoft = plainRuns.every((x) => x && (x.r.ok || classify(x.r.steps?.find((s) => s.status === "failed") ?? {}) === "false alarm?"));
  const ampClean = ampState === "clean", ampSoft = ampClean || ampState.startsWith("false alarm");
  res(6, makesOk && importsClean && ampClean && npcOk && sceneOk ? "PASS" : noHang && importsSoft && ampSoft && npcOk && sceneOk ? "PASS*" : "FAIL",
    `${rows6.join("; ")}. Read back: NPC ${rb.npc ? `items ${rb.npc.items.join(", ")}; wounds ${rb.npc.wounds}; species "${rb.npc.species}"; WS ${rb.npc.ws}` : "MISSING"}; journal ${rb.journal ? `pages ${rb.journal.pages.join(", ")}, default ownership ${rb.journal.observer}` : "MISSING"}; cave ${rb.cave ? `${rb.cave.name}, sandbox ${rb.cave.sandbox}, trial token ${rb.cave.tokens.length}, wall ${rb.cave.walls.length}, light ${rb.cave.lights.length}` : "MISSING"}`);

  // 7
  const bin = lastRun(F("bin")), unbin = lastRun(F("unbin")), st = readJson(path.join(TRIAL, "status.json"));
  res(7, bin?.r.ok && unbin?.r.ok && st?.binned === 1 && !st?.listed ? "PASS" : "FAIL", `bin ${bin?.r.ok ? "ok" : "not ok"}, unbin ${unbin?.r.ok ? "ok" : "not ok"}, status ${st ? (st.listed ? "LISTED the binned NPC" : "did not list it") : "not run"}`);

  // 8
  const rm = lastRun(F("remove"));
  let restored = null;
  if (rm) restored = readdirSync(rm.dir).filter((f) => /^restore-.*\.json$/.test(f)).sort().map((f) => readJson(path.join(rm.dir, f))).pop() ?? null;
  const back = rb.cave && rb.cave.tokens.length === 1 && rb.cave.walls.length === 1;
  const newIds = restored?.steps?.flatMap((s) => s.notes ?? []).filter((n) => /new id/.test(n)) ?? [];
  res(8, rm?.r.ok && restored?.ok && back && newIds.length === 2 ? "PASS" : "FAIL", `remove ${rm?.r.ok ? "ok" : "not ok"}; restore ${restored ? (restored.ok ? "ok" : "not ok") : "not run"}; ${newIds.join("; ") || "no new-id lines"}; token and wall on the cave now: ${rb.cave?.tokens.length}/${rb.cave?.walls.length}`);

  // 9
  let pics = [];
  try { pics = readdirSync(path.join(pc.RUNS, "pictures")).map((f) => path.join(pc.RUNS, "pictures", f)).filter((f) => statSync(f).mtimeMs > since); } catch {}
  res(9, pics.length ? "LOOK" : "FAIL", pics.length ? `pictures since the trial began: ${pics.join(", ")}; the PC step opens one and says whether the token, the wall and the light are on it` : "no picture since the trial began");

  // 10
  const stopRuns = reports(F("stop")).filter((x) => x.mode === "run");
  const first = stopRuns.find((x) => !x.r.ok), mendedRun = stopRuns.filter((x) => x.r.ok).pop();
  const firstOk = first && first.r.stoppedAt === "page" && first.r.steps.map((s) => s.status).join() === "done,failed";
  const mendOk = mendedRun && mendedRun.r.steps.map((s) => s.status).join() === "skipped,done,done";
  res(10, firstOk && mendOk && rb.stopJournal?.pages.length === 2 ? "PASS" : "FAIL",
    `first run ${first ? `stopped at ${first.r.stoppedAt} (${first.r.steps.map((s) => `${s.id} ${s.status}`).join(", ")})` : "not found"}; mended run ${mendedRun ? mendedRun.r.steps.map((s) => `${s.id} ${s.status}`).join(", ") : "not found"}; stop journal pages ${rb.stopJournal?.pages.join(", ") ?? "-"}`);

  // 11
  const guard = ["pc-gundrik", "pc-lambert"].map((k) => {
    const all = reports(F(k));
    const stopped = all.length > 0 && all.every((x) => !x.r.ok && !x.r.backup && /player character/.test(JSON.stringify(x.r.steps)));
    return `${k}: ${all.length ? all.map((x) => `${x.mode} ${x.r.ok ? "WENT THROUGH" : `stopped${x.r.backup ? " AFTER a backup" : " before the backup"}`}`).join(", ") : "not run"}${stopped ? "" : " (NOT as it should be)"}`;
  });
  const copyRun = lastRun(F("pc-copy"));
  const snapNow = await inPage(SNAPSHOT, 300000);
  const unchanged = ["Gundrik Gimlisnev", "Lambert Georgroch"].every((n) => {
    const was = b.rows.find((r) => r.kind === "actor" && r.name === n);
    return was && snapNow.rows.find((r) => r.kind === "actor" && r.id === was.id)?.hash === was.hash;
  });
  const guardOk = guard.every((g) => !/NOT as it should be/.test(g)) && copyRun?.r.ok && unchanged && rb.names.copy === 1;
  res(11, guardOk ? "PASS" : "FAIL", `${guard.join("; ")}; copy ${copyRun?.r.ok ? "renamed and named back" : "not ok"}; Gundrik and Lambert ${unchanged ? "unchanged (same fingerprint as before)" : "CHANGED"}`);

  // 12: nothing outside the trial folders and the Build bin was added, removed or changed
  const exempt = (r) => r.folder === FOLDER || r.bin || (r.kind === "actor" && r.name === "Gundrik (Tutorial)");
  const beforeIds = new Map(b.rows.map((r) => [`${r.kind}:${r.id}`, r]));
  const nowIds = new Map(snapNow.rows.map((r) => [`${r.kind}:${r.id}`, r]));
  const gone = [...beforeIds.values()].filter((r) => !nowIds.has(`${r.kind}:${r.id}`) && !exempt(r));
  const added = [...nowIds.values()].filter((r) => !beforeIds.has(`${r.kind}:${r.id}`) && !exempt(r));
  const changed = [...nowIds.values()].filter((r) => beforeIds.has(`${r.kind}:${r.id}`) && !exempt(r) && !exempt(beforeIds.get(`${r.kind}:${r.id}`)) && beforeIds.get(`${r.kind}:${r.id}`).hash !== r.hash);
  const targets = new Set();
  for (const f of readdirSync(pc.RUNS).filter((d) => d.startsWith(`${DAY}-world-cli-trial-`))) {
    for (const x of reports(`${f}.json`)) for (const s of x.r.steps ?? []) {
      for (const t of s.targets ?? []) if (t.id && s.ops?.some((o) => o.done)) targets.add(`${t.family}:${t.parent ?? t.id}`);
    }
  }
  const byCli = changed.filter((r) => targets.has(`${r.kind}:${r.id}`));
  const fmt = (r) => `${r.kind} "${r.name}" (${r.folder ?? "no folder"}; last changed by ${r.by ?? "?"})`;
  res(12, gone.length || added.length || byCli.length ? "FAIL" : changed.length ? "LOOK" : "PASS",
    `${snapNow.rows.length} documents now; gone ${gone.length ? gone.map(fmt).join(", ") : "none"}; added outside the trial ${added.length ? added.map(fmt).join(", ") : "none"}; ` +
    `changed by a World CLI step ${byCli.length ? byCli.map(fmt).join(", ") : "none"}; changed by something else while the trial ran ${changed.length - byCli.length ? changed.filter((r) => !byCli.includes(r)).map(fmt).join(", ") : "none"}`);

  res(13, "ASK THE PC STEP", "did node tools/game-on.mjs, the sync, the deploy check, node dm-kit/build-test/* and node tools/world-change.mjs run without an approval prompt? (install.mjs asks by design)");
  const pass = results.every((r) => ["PASS", "PASS*"].includes(r.verdict) || (["LOOK", "ASK DUSTIN", "ASK THE PC STEP"].includes(r.verdict)));
  writeJson(path.join(TRIAL, "trial-report.json"), { at: new Date().toISOString(), startedAt: b.startedAt, results, readBack: rb });
  say(`${pass ? "NO FAIL" : "FAILED"}    ${results.filter((r) => r.verdict === "FAIL").length} fail, ${results.filter((r) => !["PASS", "PASS*", "FAIL"].includes(r.verdict)).length} for the PC step or Dustin to judge; ${path.join(TRIAL, "trial-report.json")}`);
  say("           PASS* on check 6 means a write reported an error although the read-back is right (a false alarm): the brief's pass rule allows it");
  if (!pass) process.exitCode = 1;
}

const STEPS = { before, pick, connect, locks, status, "remove-file": removeFile, mended, check };
if (!STEPS[STEP]) {
  console.log(`usage: node dm-kit/build-test/world-cli/trial.mjs ${Object.keys(STEPS).join(" | ")}`);
  process.exitCode = 2;
} else {
  try { await STEPS[STEP](); }
  catch (e) { console.log(`STOPPED    ${e.message}`); if (!(e instanceof Stop)) console.log(e.stack); process.exitCode = 1; }
  try { writeJson(path.join(TRIAL, `${STEP}-${pc.stamp()}.log.json`), out); } catch {}
}
