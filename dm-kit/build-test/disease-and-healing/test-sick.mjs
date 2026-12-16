// Disease and healing (issue #94 Build 1, brief project-files/briefs/disease-and-healing.md, "Build 1, PC step", checks 1
// to 13 and the campaign half of 14): the real test in Foundry, for the PC step. Check 14's macro is
// ../sandbox/test-check.mjs, run beside it.
// Run from the clone's top folder with no player in the game, after the push is in and deployed (tools\deploy.ps1:
// dm-helper.js and symptoms.json), every GM window reloaded (reload-gm.mjs) and the bridge restarted
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/disease-and-healing/test-sick.mjs           all checks, then the sandbox reset
//   node dm-kit/build-test/disease-and-healing/test-sick.mjs --keep    the same, without the reset at the end
//   node dm-kit/build-test/disease-and-healing/test-sick.mjs --only 13  one check alone (set-up and clean-up as ever)
// Needs: Foundry up with the Malus world and the test sandbox, the hidden Claude login (Edge, CDP 9333), the DM bridge,
// and the sandbox copy's player login without a password (it logs that player in from a brand-new headless Edge, as
// ../tests-by-code/ does: the "player's window").
// What it does, in the sandbox only, after a world backup, with no DM turn (MalusTests and MalusSick are told to keep
// their lines): the set-up of ../fight-engine without a fight (the hub, one player's sandbox copy "C" with its player
// in); a second copy "C2" counted as at the table with nobody playing (MalusSick.test.here: code rolls for it where
// the book lets code roll, a test of its own is "away"); the sandbox's hireling on wages if there is one; and one
// throwaway NPC, "zz Sick Test NPC" (the Core "Human", flagged world.sickTest, a linked token), binned at the end. The
// bridge's list of recurring NPCs is read for real once and then stood in for (MalusSick.test.recurring), so no card
// file is written on the PC. Dice are forced (MalusTests.forced, MalusSick.test.d10). The sandbox clock moves about
// twenty days. Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart, reloadClaude, campaign, install } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator", "sick.js"), "utf8"))?.[1] ?? null;
const KEEP = process.argv.includes("--keep");
// --only 13 (or --only 3,13): just those checks, after the same set-up and with the same clean-up; for a second look
// at one red line. A check is named by the first number in its heading.
const ONLY = (() => { const i = process.argv.indexOf("--only"); return i < 0 ? null : String(process.argv[i + 1] ?? "").split(",").map(Number).filter(Boolean); })();
const want = (n) => !ONLY || ONLY.includes(n);
const BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9339;
const NPC = "zz Sick Test NPC";
const j = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };
async function waitFor(fn, ms = 15000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); }
  return v;
}

// ---------- 0. the table and the build ----------
const { prevScene } = await ready();
let here = await ev("globalThis.MalusSick?.build ?? null");
if (here !== BUILD) {
  info(`this login runs disease and healing build ${here ?? "none"}: reloading it`);
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  here = await ev("globalThis.MalusSick?.build ?? null");
}
await inPage(install);
check(here === BUILD, `0. this login runs disease and healing ${BUILD}`, here);
if (here !== BUILD) finish();
const dep = await inPage(async () => {
  const get = async (u) => { try { const r = await fetch(`${u}?t=${Date.now()}`, { cache: "no-store" }); return r.ok ? await r.text() : ""; } catch { return ""; } };
  const w = `worlds/${game.world.id}/dm-helper`;
  const [dh, sy] = await Promise.all([get(`${w}/dm-helper.js`), get(`${w}/symptoms.json`)]);
  let rows = 0; try { rows = JSON.parse(sy).symptoms.length; } catch {}
  const tg = game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM;
  return { dmHelper: dh.includes("MalusSick"), rows, tableGM: tg?.name ?? null, tests: !!globalThis.MalusTests?.giveTest };
});
check(dep.dmHelper && dep.rows >= 3 && dep.tests, "0. the deploy is in: the DM Helper calls MalusSick, symptoms.json is in the world folder, the test engine is loaded", dep);
if (!dep.dmHelper || !dep.tests) finish();
info(`the table's window: ${dep.tableGM} (a Gamemaster window open since before the push needs reload-gm.mjs: a PC's owed test lands there)`);
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, `0. world backed up before anything changes: ${bk?.path}`);
} catch (e) { fail("0. world backup", e.message); finish(); }
const before = await campaign();
function j0() {   // (runs in the page) the campaign's own state this test may never touch
  return JSON.stringify({ space: game.journal.getName("DM Helper")?.getFlag("world", "dmHelperSick") ?? null,
    pcs: game.actors.filter((a) => a.type === "character" && !a.getFlag("world", "tutorialCopy")).map((a) => [a.name, a.getFlag("world", "malusSick") ?? null, a.items.filter((i) => i.type === "disease" || i.type === "injury").length]) });
}
await ev(`(window.j0 = ${j0.toString()}, true)`);
const campFlags = () => ev("window.j0()");
const flags0 = await campFlags();

const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc;
info(`the copy with its player in: ${C.name}, played by ${C.player ?? "nobody"}`);
const ask = (run, args = null) => ev(`MalusTests.ask(${JSON.stringify(run)}, ${JSON.stringify(args)})`, 30000);
await ask("quiet", true);
await ev("(MalusTests.quiet = true, MalusSick.test.quiet(true), true)");
const claudeId = await ev("game.users.getName('Claude')?.id ?? null");

// ---------- in the Claude login's page ----------
await inPage(({ NPC }) => {
  const S = (window.__sk = {});
  const act = (id) => game.actors.get(id);
  S.look = (id) => {
    const a = act(id), w = a.system.status.wounds, c = a.system.characteristics;
    return { name: a.name, wounds: Number(w.value), max: Number(w.max), tb: Number(c.t.bonus), ib: Number(c.int.bonus), st: MalusSick.test.state(a),
      bleeding: Number(a.hasCondition?.("bleeding")?.conditionValue ?? 0),
      items: a.items.filter((i) => i.type === "disease" || i.type === "injury").map((i) => ({ id: i.id, name: i.name, type: i.type, inc: i.system?.incubation?.value ?? null, incUnit: i.system?.incubation?.unit ?? null,
        dur: i.system?.duration?.value ?? null, unit: i.system?.duration?.unit ?? null, active: i.system?.duration?.active ?? null, symptoms: i.system?.symptoms?.value ?? null })) };
  };
  S.wounds = async (id, v) => { const a = act(id); await a.update({ "system.status.wounds.value": v < 0 ? Number(a.system.status.wounds.max) + v : v }); return Number(a.system.status.wounds.value); };
  const fromPacks = async (type, name) => {
    for (const p of game.packs.filter((p) => p.documentName === "Item")) {
      const idx = await p.getIndex({ fields: ["type"] });
      const hit = [...idx].find((e) => e.type === type && (!name || e.name.toLowerCase() === name.toLowerCase()));
      if (hit) return (await p.getDocument(hit._id)).toObject();
    }
    return null;
  };
  // an illness or an injury put on a sheet as the check needs it (from the owned compendia, so the system's own model)
  S.put = async (id, o) => {
    // An injury is made from data with its location given: a compendium injury with no location asks "where" when it
    // lands on a sheet, and nobody answers on the hidden login (docs/agents/world-change.md; the first PC step hung
    // here, 2026-12-16). Whatever is made, a question left open ends the step, not the run.
    const src = o.type === "injury" ? { name: o.name ?? "Test Injury", type: "injury", system: { location: { value: "Left Arm" }, duration: { value: String(o.dur ?? "") } } }
      : await fromPacks(o.type ?? "disease", o.from ?? "Minor Infection");
    if (!src) return { error: `no ${o.type ?? "disease"} in the compendia` };
    const from = o.type === "injury" ? "data (Left Arm)" : src.name;
    delete src._id;
    const made = await Promise.race([act(id).createEmbeddedDocuments("Item", [src]), new Promise((r) => setTimeout(() => r(null), 20000))]);
    if (!made?.[0]) return { error: `putting ${src.name} on the sheet did not come back in 20 s (it asks a question on this login)` };
    const [it] = made;
    await new Promise((r) => setTimeout(r, 800));       // the system rolls its incubation at once
    const up = { name: o.name ?? it.name };
    if (o.inc !== undefined) up["system.incubation.value"] = String(o.inc);
    if (o.dur !== undefined) up["system.duration.value"] = String(o.dur);
    if (o.active !== undefined) up["system.duration.active"] = !!o.active;
    if (o.symptoms !== undefined) up["system.symptoms.value"] = o.symptoms;
    if (o.type !== "injury") { up["system.incubation.unit"] = o.unit ?? "days"; up["system.duration.unit"] = o.unit ?? "days"; }
    await act(id).items.get(it.id).update(up);
    return { id: it.id, from };
  };
  S.clear = async (id) => { const a = act(id); const ids = a.items.filter((i) => i.type === "disease" || i.type === "injury").map((i) => i.id); if (ids.length) await a.deleteEmbeddedDocuments("Item", ids); await a.unsetFlag("world", "malusSick"); return ids.length; };
  S.DH = async (args) => String(await game.macros.getName("DM Helper").execute({ args: { space: "sandbox", ...args } }));
  S.cards = (t0, id) => game.messages.filter((m) => Number(m.timestamp) >= t0 && (m.speaker?.actor === id)).map((m) => ({ whisper: m.whisper, text: String(m.flavor ?? m.system?.test?.context?.title ?? "").replace(/<[^>]+>/g, " ").slice(0, 120) }));
  S.NPC = NPC;
  return true;
}, { NPC });
const look = (id) => inPage((id) => window.__sk.look(id), id);
const setWounds = (id, v) => inPage(({ id, v }) => window.__sk.wounds(id, v), { id, v });
const put = (id, o) => inPage(({ id, o }) => window.__sk.put(id, o), { id, o });
const clear = (id) => inPage((id) => window.__sk.clear(id), id);
const DH = (args) => inPage((args) => window.__sk.DH(args), args, 120000);
const force = (...list) => ev(`(MalusTests.forced.push(...${JSON.stringify(list.map((r) => ({ roll: r })))}), true)`);
const owedOf = async (id, asker) => (await ask("state")).owed.filter((e) => e.actorId === id && (!asker || e.asker === asker));
// the sandbox clock: "Now <date> HH:MM (moved ...)" in a pass answer
const hourOf = (said) => { const m = /^Now .*?(\d{1,2}):(\d{2})\b/m.exec(said); return m ? Number(m[1]) + Number(m[2]) / 60 : null; };
let clock = null;
async function pass(args) { const said = await DH({ action: "pass", ...args }); const h = hourOf(said); if (h !== null) clock = h; return said; }
// to 20:00 the same day or the next, never healing anybody on the way
async function evening() {
  if (clock === null) await pass({ minutes: 1 });
  const h = ((20 - clock) % 24 + 24) % 24;
  if (h > 0.01) { const said = await pass({ hours: Math.floor(h), minutes: Math.round((h % 1) * 60), rest: "rough" }); if (!/^Now /.test(said)) info(`evening: ${said.split("\n")[0]}`); }
}
const night = (args = {}) => pass({ hours: 11, ...args });   // 20:00 to 07:00: one dawn

// the people
const P = await inPage(async ({ cid, NPC }) => {
  const copies = game.actors.filter((x) => x.type === "character" && x.getFlag("world", "tutorialCopy") && !x.getFlag("world", "buildBin") && x.id !== cid).sort((a, b) => a.name.localeCompare(b.name));
  const jn = game.journal.getName("DM Helper (Sandbox)");
  const led = (jn?.getFlag("world", "dmHelperLedger") ?? []).filter((h) => h.status === "employed");
  const hire = led.map((h) => (h.actorId && game.actors.get(h.actorId)) || game.actors.getName(h.name)).find(Boolean) ?? null;
  let npc = game.actors.find((x) => x.getFlag("world", "sickTest") && !x.getFlag("world", "buildBin"));
  if (!npc) {
    let src = null;
    for (const p of game.packs.filter((p) => p.documentName === "Actor")) { const e = (await p.getIndex()).find((i) => i.name === "Human"); if (e) { src = (await p.getDocument(e._id)).toObject(); break; } }
    src = src ?? { name: NPC, type: "npc", system: {} };
    delete src._id; src.name = NPC; src.folder = null;
    src.prototypeToken = { ...(src.prototypeToken ?? {}), actorLink: true, name: NPC };
    src.flags = { ...(src.flags ?? {}), world: { ...(src.flags?.world ?? {}), sickTest: true, sandbox: true } };
    npc = await Actor.create(src);
  }
  const food = await window.__sk.DH({ action: "food", op: "off", why: "the disease and healing PC step" });
  return { c2: copies[0] ? { id: copies[0].id, name: copies[0].name } : null, c3: copies[1] ? { id: copies[1].id, name: copies[1].name } : null,
    hire: hire ? { id: hire.id, name: hire.name } : null, npc: { id: npc.id, name: npc.name, linked: npc.prototypeToken?.actorLink }, food: food.split("\n")[0] };
}, { cid: C.id, NPC });
if (!P.c2) { fail("set-up: a second sandbox copy", P); await backToStart(prevScene, { keep: true }); finish(); }
const C2 = P.c2, C3 = P.c3, HI = P.hire, NP = P.npc;
const first = (n) => n.replace(/\s*\(Tutorial\)$/i, "").split(/\s+/)[0];
info(`C2 ${C2.name}; C3 ${C3?.name ?? "none"}; hireling ${HI?.name ?? "none"}; ${NP.name}; food: ${P.food}`);
await ev(`MalusSick.test.here(${JSON.stringify([C.id, C2.id, ...(C3 ? [C3.id] : [])])})`);
await ev("MalusSick.test.recurring([])");
for (const x of [C, C2, C3, HI, NP].filter(Boolean)) { await clear(x.id); await setWounds(x.id, 999); }
for (const x of [C, C2, C3, HI, NP].filter(Boolean)) await setWounds(x.id, (await look(x.id)).max);

// ---------- the player's window ----------
let child = null, dir = null, PG = null;
const pv = (expr, ms = 30000) => evaluate(PG, expr, ms);
const inPlayer = (fn, arg = null, ms = 60000) => pv(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
async function openPlayer(name) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-sick-test-"));
  child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1400,900", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore" });
  const pageAt = async (prefix, tries = 60) => {
    for (let i = 0; i < tries; i++) {
      try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
      await sleep(1000);
    }
    throw new Error(`the headless Edge has no page at ${prefix}`);
  };
  const join = await pageAt(`${FOUNDRY}/join`);
  await sleep(2000);
  const joined = await evaluate(join, `(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
    const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
    if (!s) return "no join form at " + location.pathname;
    const o = [...s.options].find((o) => o.textContent.trim() === ${JSON.stringify(name)});
    if (!o) return "no ${name} on the join form";
    if (o.disabled) return "${name} is already logged in";
    s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(300);
    (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
    return "joining";
  })()`, 30000).catch(() => "");
  if (joined && joined !== "joining") throw new Error(joined);
  PG = await pageAt(`${FOUNDRY}/game`);
  let ok = false;
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv("!!globalThis.game?.ready && !!globalThis.MalusTests && !!globalThis.MalusSick && !!globalThis.canvas?.ready", 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error("the player did not reach the game (with disease and healing loaded) within 90 s");
  await sleep(5000);
}
async function closePlayer() {
  try {
    const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const ws = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
  } catch {}
  try { child?.kill(); } catch {}
  child = null;
  await sleep(2500);
  try { if (dir) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
}
const dialogs = () => inPlayer(({ id }) => [...(foundry.applications.instances?.values?.() ?? [])].filter((a) => typeof a?.bypass === "function" && a.actor?.id === id)
  .map((a) => ({ title: String(a.title ?? "").slice(0, 100), difficulty: a.fields?.difficulty ?? null })), C);
const closeDialogs = () => inPlayer(async ({ id }) => { let n = 0;
  for (const a of [...(foundry.applications.instances?.values?.() ?? [])]) if (typeof a?.bypass === "function" && a.actor?.id === id) { try { await a.close(); n++; } catch {} }
  return n; }, C);
// roll the copy's owed test in the player's window with a forced die: its open window, else the gold button's own call
const rollOwed = (asker, roll) => inPlayer(async ({ id, asker, roll }) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  MalusTests.forced.push({ roll });
  const find = () => [...(foundry.applications.instances?.values?.() ?? [])].find((a) => typeof a?.bypass === "function" && a.actor?.id === id);
  let app = find();
  if (!app) { const e = MalusTests.owedFor(game.actors.get(id)).find((x) => x.asker === asker); if (!e) return "nothing owed here"; MalusTests.openOwed(e.id); for (let i = 0; i < 20 && !(app = find()); i++) await sleep(250); }
  if (!app) return "no window opened";
  try { await app.constructor.submit.call(app, null); return "rolled"; }
  catch (e) { try { app.element?.querySelector?.("button[type=submit], button[data-action=submit]")?.click(); } catch {} return `button (submit threw: ${String(e?.message ?? e).slice(0, 80)})`; }
}, { id: C.id, asker, roll });
// a Heal roll by the copy in the player's window, as the panel's roll hook hands it on (the roll itself through the
// test engine, so the panel sends the DM no roll turn of its own)
const playerHeal = (on, mode, roll, extra = {}) => inPlayer(async ({ id, on, mode, roll, extra }) => {
  const a = game.actors.get(id);
  const r = await MalusTests.rollNPC(a, { skill: "Heal", difficulty: "challenging", why: `Heal on ${on}` }, { roll });
  if (r.state !== "rolled") return { error: r.why };
  const test = { actor: a, succeeded: r.result.ok, context: { title: "Heal" }, result: { SL: r.result.sl, roll: r.result.roll, target: r.result.target } };
  const h = MalusSick.healOffer(test, extra.reroll ? null : { heal: { on, mode, used: extra.used ?? [] } }, { reroll: !!extra.reroll });
  if (!h) return { error: "no Heal offer" };
  const took = await MalusSick.healRolled(test, h.offer, { text: `${a.name} rolled Heal: ${r.result.roll} against ${r.result.target}`, fields: { skill: "Heal" }, reroll: h.reroll });
  return { took, ...r.result };
}, { id: C.id, on, mode, roll, extra });
const tableLine = async () => (await ev("MalusSick.log.rolls.at(-1)?.text ?? null")) ?? "(the table's window is not this login: its line is not read here)";

try {
  // ---------- 1. probe ----------
  if (want(1)) {
    const pr = await inPage(async ({ c2 }) => {
      const out = { units: {}, symptoms: [], names: [] };
      for (const p of game.packs.filter((p) => p.documentName === "Item")) {
        let idx; try { idx = await p.getIndex({ fields: ["type", "system.incubation.unit", "system.duration.unit", "system.symptoms.value", "system.duration.value"] }); } catch { continue; }
        for (const e of idx) {
          if (e.type === "disease") { out.names.push(e.name); const k = `${e.system?.incubation?.unit ?? "?"} / ${e.system?.duration?.unit ?? "?"}`; out.units[k] = (out.units[k] ?? 0) + 1; out.symptoms.push(String(e.system?.symptoms?.value ?? "")); }
        }
      }
      const table = MalusSick.test.table().map((r) => r.name);
      const all = out.symptoms.join(", ").toLowerCase();
      out.inTable = table.map((n) => [n, all.includes(n.toLowerCase())]);
      out.config = Object.keys(game.wfrp4e?.config?.symptoms ?? {}).length;
      const a = game.actors.get(c2);
      const d = await window.__sk.put(c2, { name: "Probe Fever", inc: 3, dur: 4, active: false, symptoms: "Malaise" });
      if (d.error) return { ...out, err: d.error, disease: { before: null, after: {} }, injury: { error: "not tried" }, wounded: { symptoms: null, effects: [] } };
      const it = () => a.items.get(d.id);
      out.decrement = typeof it()?.system?.decrement; out.finish = typeof it()?.system?.finishDuration;
      const b = { inc: it().system.incubation.value, dur: it().system.duration.value, active: it().system.duration.active };
      try { await it().system.decrement(); } catch (e) { out.err = String(e?.message ?? e); }
      out.disease = { before: b, after: { inc: it()?.system?.incubation?.value, dur: it()?.system?.duration?.value, active: it()?.system?.duration?.active } };
      const inj = await window.__sk.put(c2, { type: "injury", name: "Probe Injury", dur: 3 });
      if (!inj.error) {
        const i2 = () => a.items.get(inj.id);
        out.injury = { from: inj.from, fields: Object.keys(i2().system?.duration ?? {}), decrement: typeof i2().system?.decrement, before: i2().system.duration.value };
        try { await i2().system.decrement(); } catch (e) { out.injury.err = String(e?.message ?? e); }
        out.injury.after = i2()?.system?.duration?.value;
      } else out.injury = inj;
      const mi = await window.__sk.put(c2, { name: "Probe Sore", inc: 0, dur: 5, active: true });
      out.wounded = mi.error ? { symptoms: mi.error, effects: [] } : { symptoms: a.items.get(mi.id).system.symptoms.value, effects: a.effects.map((e) => e.name).slice(0, 12) };
      await window.__sk.clear(c2);
      return out;
    }, { c2: C2.id }, 150000);
    info(`1. probe: disease units (incubation / duration): ${j(pr.units)}; ${pr.names.length} diseases in the compendia; the system's symptom table has ${pr.config} keys`);
    info(`1. probe: decrement is a ${pr.decrement}, finishDuration a ${pr.finish}; one press on incubation 3: ${j(pr.disease)}${pr.err ? ` (threw: ${pr.err})` : ""}`);
    info(`1. probe: an injury: ${j(pr.injury)}`);
    info(`1. probe: Minor Infection as the compendium has it: symptoms "${pr.wounded.symptoms}"; effects on the sheet: ${j(pr.wounded.effects)}`);
    check(pr.decrement === "function" && String(pr.disease.after.inc) === "2", "1. the system's own decrement() takes a day off a disease's incubation", pr.disease);
    check(pr.inTable.every(([, ok]) => ok), "1. every symptom in symptoms.json is a symptom some disease in the compendia names", pr.inTable);
    check(NP.linked === true, "1. the test NPC's sheet is its own (a linked token)", NP);
  }

  await evening();

  // ---------- 2. incubation ----------
  if (want(2)) {
    await put(C2.id, { name: "Test Fever A", inc: 4, dur: 5, active: false, symptoms: "Malaise" });
    await put(C2.id, { name: "Test Fever B", inc: 1, dur: 5, active: false, symptoms: "Malaise" });
    const said = await night({ rest: "rough" });
    const l = await look(C2.id);
    const A = () => l.items.find((i) => i.name === "Test Fever A"), B = () => l.items.find((i) => i.name === "Test Fever B");
    check(String(A()?.inc) === "3" && /Test Fever A, incubation 3 days left/.test(said), "2. one dawn takes a day off the incubation, and the answer says so", { item: A(), said: said.split("\n").filter((x) => /Sickness/.test(x)) });
    check(B()?.active === true && /Test Fever B takes hold/.test(said), "2. at 0 it is active with its symptoms", B());
    await evening();
    const said2 = await pass({ days: 2, rest: "rough" });
    const l2 = await look(C2.id);
    check(String(l2.items.find((i) => i.name === "Test Fever A")?.inc) === "1", "2. two days at once take two", { items: l2.items, said: said2.split("\n").filter((x) => /Sickness/.test(x)) });
    await clear(C2.id);
  }

  // ---------- 4. an injury's days ----------
  if (want(4)) {
    await evening();
    const inj = await put(C2.id, { type: "injury", name: "Test Injury", dur: 2 });
    if (inj.error) info(`4. skipped: ${inj.error}`);
    else {
      const s1 = await night({ rest: "rough" });
      await evening();
      const s2 = await night({ rest: "rough" });
      check(/Test Injury, 1 day left/.test(s1) && /Test Injury has run its days/.test(s2), "4. an injury's days run down, and at 0 the line says so", [s1, s2].map((s) => s.split("\n").filter((x) => /Sickness/.test(x))));
      info(`4. the injury after its last day: ${j((await look(C2.id)).items)}`);
    }
    await clear(C2.id);
  }

  await openPlayer(C.player);
  check(true, `the player's window: ${C.player} is in`);

  // ---------- 3. the last day: the Lingering test ----------
  if (want(3)) {
    await evening();
    await put(C.id, { name: "Test Infection", inc: 0, dur: 2, active: true, symptoms: "Lingering (Easy), Malaise" });
    if (HI) { await put(HI.id, { name: "Test Infection", inc: 0, dur: 1, active: true, symptoms: "Lingering (Easy), Malaise" }); await force(3); }
    const t0 = Date.now();
    const said = await pass({ days: 3, rest: "rough" });
    check(/Stopped at dawn: an Endurance test from an illness fell due/.test(said) && /Still to pass: /.test(said), "3. a pass of three days stops at the dawn the Lingering test falls due, and says what is left", said.split("\n").filter((x) => /Stopped|Sickness/.test(x)));
    const owed = await waitFor(async () => { const o = await owedOf(C.id, "sick"); return o.length ? o : null; }, 8000);
    check(owed?.length === 1 && /Lingering/.test(owed[0].why), "3. the test is owed", owed);
    const dl = await waitFor(async () => { const d = await dialogs(); return d.length ? d : null; }, 10000);
    check(dl?.length === 1, "3. and open in the player's window", dl);
    if (HI) {
      const hl = await look(HI.id);
      const cards = await inPage(({ t0, id }) => window.__sk.cards(t0, id), { t0, id: HI.id });
      check(!hl.items.some((i) => i.name === "Test Infection") && /Lingering test \(3 against/.test(said), "3. the hireling's is rolled by code (a forced 03: over)", { items: hl.items, said: said.split("\n").filter((x) => /hireling/.test(x)) });
      check(cards.length > 0 && cards.every((c) => !c.whisper?.length), "3. in the open", cards);
    } else info("3. the hireling's half skipped: the sandbox has no hireling on wages");
    const no = await pass({ days: 1, rest: "rough" });
    check(/^Refused: .*is still owed/.test(no), "3. a second pass over a dawn is refused while it is owed", no.split("\n")[0]);
    info(`3. rolled in the player's window: ${await rollOwed("sick", 2)}`);
    const gone = await waitFor(async () => ((await owedOf(C.id, "sick")).length === 0 ? "gone" : null), 15000);
    await sleep(1500);
    const l = await look(C.id);
    check(gone === "gone" && !l.items.some((i) => i.name === "Test Infection"), "3. rolled (a forced 02): no longer owed, and the illness is over", l.items);
    const yes = await pass({ hours: 2, rest: "rough" });
    check(/^Now /.test(yes), "3. and time can pass again", yes.split("\n")[0]);
    await clear(C.id); if (HI) await clear(HI.id);
  }

  // ---------- 5. one dawn: the rest offer ----------
  if (want(5)) {
    await evening();
    const max = (await look(C.id)).max;
    await setWounds(C.id, 1);
    const said = await night({ rest: "sleep" });
    check(/a rest roll is offered/.test(said), "5. one dawn with a wounded copy: a rest roll is offered", said.split("\n").filter((x) => /^Rest/.test(x)));
    const owed = await waitFor(async () => { const o = await owedOf(C.id, "sick-rest"); return o.length ? o : null; }, 8000);
    check(owed?.length === 1 && (await owedOf(C2.id, "sick-rest")).length === 0, "5. the wounded copy has the offer, the full one has none", owed);
    check((await look(C.id)).wounds === 1, "5. nothing heals before the roll");
    info(`5. rolled in the player's window: ${await rollOwed("sick-rest", 1)}`);
    await waitFor(async () => ((await owedOf(C.id, "sick-rest")).length === 0 ? true : null), 15000);
    await sleep(1500);
    const l = await look(C.id);
    check(l.wounds >= Math.min(max, 1 + l.tb + 1) && l.st.offer === null, `5. a forced 01 heals SL plus Toughness Bonus (${l.tb}): 1 to ${l.wounds} of ${max}`, l);
    check((await owedOf(C.id, "sick-rest")).length === 0 && (await dialogs()).length === 0, "5. once a day: nothing left to press");
  }

  // ---------- 11. an offer left unrolled ----------
  if (want(11)) {
    await evening();
    await setWounds(C.id, 1);
    await night({ rest: "sleep" });
    await waitFor(async () => { const d = await dialogs(); return d.length ? d : null; }, 8000);
    await closeDialogs();
    check((await owedOf(C.id, "sick-rest")).length === 1 && (await look(C.id)).wounds === 1, "11. an offer closed unrolled stays an offer");
    await evening();
    const t0 = Date.now();
    await force(1);
    const said = await night({ rest: "sleep" });
    const l = await look(C.id);
    const cards = await inPage(({ t0, id }) => window.__sk.cards(t0, id), { t0, id: C.id });
    check(l.wounds > 1 && new RegExp(`${first(C.name)}: 1 night, healed \\d+`).test(said), "11. at the next sleep code rolls it first, in the open", { wounds: l.wounds, said: said.split("\n").filter((x) => /^Rest/.test(x)), cards });
    check(cards.some((c) => !c.whisper?.length), "11. the roll's card is public", cards);
    await closeDialogs();
    await setWounds(C.id, 999);
    await sleep(2500);
    check((await owedOf(C.id, "sick-rest")).length === 0, "11. an offer goes when Wounds are full", await owedOf(C.id, "sick-rest"));
  }

  // ---------- 6, 7. several dawns, the refusal, rough, easy for one ----------
  if (want(6)) {
    await evening();
    const m2 = (await look(C2.id)).max;
    await setWounds(C2.id, 1);
    const tb = (await look(C2.id)).tb;
    const t0 = Date.now();
    const said = await pass({ days: 3, rest: "easy" });
    const l = await look(C2.id);
    check(new RegExp(`${first(C2.name)}: \\d nights?, healed \\d+, now ${l.wounds} of ${m2}`).test(said) && /for the easy day/.test(said) && l.wounds > 1 + tb && l.wounds <= m2,
      `6. three days taking it easy: rolled by code, Toughness Bonus more a day, the total told, nothing past full (now ${l.wounds} of ${m2})`, said.split("\n").filter((x) => /^Rest/.test(x)));
    const cards = await inPage(({ t0, id }) => window.__sk.cards(t0, id), { t0, id: C2.id });
    check(cards.length >= 1 && cards.every((c) => !c.whisper?.length), "6. its rolls are in the open", cards);
    await evening();
    await setWounds(C2.id, -3);
    const t1 = await ev("game.time.worldTime");
    const no = await night({});
    check(/^Refused: this crosses a dawn and .* wounded\. Say rest: easy, sleep or rough/.test(no) && (await ev("game.time.worldTime")) === t1, "7. a pass over a dawn with a copy wounded and no rest word is refused, and time has not moved", no.split("\n")[0]);
    const rough = await pass({ hours: 11, rest: "rough" });
    check(/^Now /.test(rough) && (await look(C2.id)).wounds === m2 - 3 && /nobody in the party healed/.test(rough), "7. rough: time moves and nobody heals", rough.split("\n").filter((x) => /Rest|Now/.test(x)));
    await setWounds(C2.id, 999);
    for (const x of [C, C3, HI].filter(Boolean)) await setWounds(x.id, 999);
    await evening();
    const fine = await night({});
    check(/^Now /.test(fine), "7. with everyone at full Wounds no word is needed", fine.split("\n")[0]);
    if (C3) {
      await evening();
      await setWounds(C2.id, 1); await setWounds(C3.id, 1);
      const said2 = await pass({ days: 2, rest: "sleep", easy: first(C2.name) });
      const line = (n) => (said2.split("\n").find((x) => /^Rest/.test(x)) ?? "").split(". ").find((s) => s.includes(`${first(n)}: `)) ?? "";
      check(/for the easy day/.test(line(C2.name)) && !/for the easy day/.test(line(C3.name)) && /healed/.test(line(C3.name)), "7. easy for one name: that copy alone gets the Toughness Bonus days", said2.split("\n").filter((x) => /^Rest/.test(x)));
      await setWounds(C3.id, 999);
    } else info("7. easy for one name skipped: the sandbox has only two copies");
    await setWounds(C2.id, 999);
  }

  // ---------- 8. the Heal skill ----------
  if (want(8)) {
    const p0 = await look(C2.id), ib = (await look(C.id)).ib;
    await setWounds(C2.id, 1);
    const r1 = await playerHeal(first(C2.name), "heal", 1);
    await sleep(1500);
    const a1 = await look(C2.id);
    check(r1.took === "taken" && a1.wounds === Math.min(p0.max, 1 + ib + r1.sl), `8. a Heal on ${first(C2.name)} heals Intelligence Bonus (${ib}) plus SL (${r1.sl}): 1 to ${a1.wounds}`, { r1, line: await tableLine() });
    const r2 = await playerHeal(first(C2.name), "heal", 1);
    await sleep(1500);
    check((await look(C2.id)).wounds === a1.wounds, "8. a second Heal on the same patient is refused", { r2, line: await tableLine() });
    await setWounds(C2.id, a1.wounds - 1);            // hurt again: the roll is free again
    await sleep(800);
    check((await look(C2.id)).st.heal === null, "8. losing Wounds frees the one Heal roll", (await look(C2.id)).st);
    await setWounds(C2.id, 8);
    const r3 = await playerHeal(first(C2.name), "heal", 100);
    await sleep(1500);
    const a3 = await look(C2.id);
    const cost = Math.max(0, -(ib + r3.sl));
    check(a3.wounds === 8 - cost, `8. a forced 100 (SL ${r3.sl}): Intelligence Bonus plus SL below 0 costs ${cost} Wounds (8 to ${a3.wounds})`, { r3, line: await tableLine() });
    info(`8. after an Astounding Failure the sheet's illnesses: ${j(a3.items.map((i) => i.name))}`);
    await clear(C2.id);
    await setWounds(C2.id, 6);
    await inPage(async (id) => { await game.actors.get(id).addCondition("bleeding", 3); }, C2.id);
    const b0 = (await look(C2.id)).bleeding;
    const r4 = await playerHeal(first(C2.name), "staunch", 1);
    await sleep(1500);
    const a4 = await look(C2.id);
    check(a4.bleeding === Math.max(0, b0 - 1 - Math.max(0, r4.sl)) && a4.wounds === 6, `8. staunch takes Bleeding off (${b0} to ${a4.bleeding}) and heals nothing`, { r4, line: await tableLine() });
    await inPage(async (id) => { const a = game.actors.get(id); const n = Number(a.hasCondition?.("bleeding")?.conditionValue ?? 0); if (n) await a.removeCondition("bleeding", n); }, C2.id);
    // an NPC healer, by the DM Helper's roll
    await setWounds(C2.id, 1);
    await force(1);
    const ans = await DH({ action: "roll", who: NP.name, test: "Heal", on: first(C2.name) });
    check(/rolled Heal: 1 against/.test(ans) && /healed \d+/.test(ans) && (await look(C2.id)).wounds > 1, "8. an NPC healer by roll {on}: the same outcome, applied", ans);
    await setWounds(C2.id, 999);
  }

  // ---------- 9. the Heal line ----------
  if (want(9)) {
    const m = (await look(C2.id)).max;
    await setWounds(C2.id, m - 6);
    const r = await ev(`MalusSick.healLine(${JSON.stringify(`> Heal: ${first(C2.name)}, 4, the PC step`)}, "tutorial")`);
    check(r?.ok && (await look(C2.id)).wounds === m - 2 && r.text.includes(`now ${m - 2} of ${m}`), "9. > Heal: <copy>, 4 gives four Wounds back and says the total", r);
    const r2 = await ev(`MalusSick.healLine(${JSON.stringify(`> Heal: ${first(C2.name)}, 40`)}, "tutorial")`);
    check(r2?.ok && (await look(C2.id)).wounds === m, "9. capped at the maximum", r2);
    const r3 = await ev(`MalusSick.healLine("> Heal: Nobody At All, 4", "tutorial")`);
    check(r3?.ok === false, "9. a name that is nobody is refused", r3);
  }

  // ---------- 12. a Wounded sore: a Wound held back, the day's care ----------
  if (want(12)) {
    await evening();
    await put(C.id, { name: "Test Sore", inc: 0, dur: 9, active: true, symptoms: "Lingering (Easy), Malaise, Wounded" });
    const m = (await look(C.id)).max;
    await setWounds(C.id, m - 5);
    const r = await ev(`MalusSick.healLine(${JSON.stringify(`> Heal: ${first(C.name)}, 40`)}, "tutorial")`);
    check((await look(C.id)).wounds === m - 1 && /1 Wound stays open: Wounded \(Test Sore\)/.test(r?.text ?? ""), "12. a copy with a Wounded symptom heals to one short of full, and the line says why", r);
    const said = await night({ rest: "sleep" });
    const owed = await waitFor(async () => { const o = await owedOf(C.id, "sick"); return o.length ? o : null; }, 8000);
    check(owed?.length === 1 && /Wounded \(Test Sore\)/.test(owed[0].why), "12. the sore's daily Endurance Test is owed at dawn", { owed, said: said.split("\n").filter((x) => /Sickness/.test(x)) });
    info(`12. rolled in the player's window: ${await rollOwed("sick", 1)}`);
    await waitFor(async () => ((await owedOf(C.id, "sick")).length === 0 ? true : null), 15000);
    const d0 = Number((await look(C.id)).items.find((i) => i.name === "Test Sore")?.dur);
    // the day's care, by the test NPC (a forced 01: passed)
    await force(1);
    const tend = await DH({ action: "roll", who: NP.name, test: "Heal", on: first(C.name), ending: "tend" });
    check(/tend: passed/.test(tend) && (await look(C.id)).st.tend !== null, "12. a tend Heal passed is kept on the patient", tend);
    await evening();
    const said2 = await night({ rest: "sleep", easy: first(C.name) });
    await sleep(2000);
    const l = await look(C.id);
    const d1 = Number(l.items.find((i) => i.name === "Test Sore")?.dur);
    check((await owedOf(C.id, "sick")).length === 0, "12. tended: no Endurance Test for the sore at the next dawn", await owedOf(C.id, "sick"));
    check(d1 === d0 - 2 && /tended: a day more off/.test(said2), `12. named in easy: one more day off the illness (${d0} to ${d1})`, said2.split("\n").filter((x) => /Sickness/.test(x)));
    await closeDialogs();
    await ev(`MalusTests.dropOwed({ actor: game.actors.get(${JSON.stringify(C.id)}) })`).catch(() => {});
    await clear(C.id); await setWounds(C.id, 999);
  }

  // ---------- 13. a recurring NPC ----------
  if (want(13)) {
    let real = null;
    try { real = await (await fetch(`${BRIDGE}/recurring?mode=tutorial`, { cache: "no-store" })).json(); } catch (e) { real = { error: e.message }; }
    check(Array.isArray(real?.cards), `13. the bridge lists the sandbox's living cards with an actor (${real?.cards?.length ?? "?"} now)`, real);
    await evening();
    const card = [{ slug: "zz-sick-test", name: "The Test Patient", actor: NP.name }];
    await ev(`MalusSick.test.recurring(${JSON.stringify(card)})`);
    const m = (await look(NP.id)).max;
    await setWounds(NP.id, 1);
    await put(NP.id, { name: "Test Fever N", inc: 6, dur: 5, active: false, symptoms: "Malaise" });
    const t0 = Date.now();
    const seenBefore = await inPlayer((id) => game.messages.filter((x) => x.speaker?.actor === id && x.visible).length, NP.id);
    const said = await pass({ days: 2, rest: "rough" });
    const l = await look(NP.id);
    const inc = () => String(l.items.find((i) => i.name === "Test Fever N")?.inc);
    check(l.wounds > 1 && inc() === "4" && /recurring NPC, yours alone/.test(said), `13. two days: its Wounds (1 to ${l.wounds} of ${m}) and its illness's days (6 to ${inc()}) move, on a rough night of the party's`, said.split("\n").filter((x) => /recurring/.test(x)));
    const cards = await inPage(({ t0, id }) => window.__sk.cards(t0, id), { t0, id: NP.id });
    check(cards.length >= 1 && cards.every((c) => c.whisper?.length === 1 && c.whisper[0] === claudeId), "13. its rolls reach the Claude login alone", cards);
    await sleep(1500);
    const seen = await inPlayer((id) => game.messages.filter((x) => x.speaker?.actor === id && x.visible).length, NP.id);
    // What the player's window draws, not what its client holds: Foundry hands every client a whispered roll and calls
    // it visible; the test engine's hiddenRoll flag is what keeps its card out of every window but the Claude login's
    // (tests.js; the tests-by-code PC step checks it the same way). The first passes counted held cards (2026-12-16).
    const held = await inPlayer(({ id, t0 }) => game.messages.filter((x) => x.speaker?.actor === id && Number(x.timestamp) >= t0).map((x) => ({ hidden: !!x.flags?.["malus-narrator"]?.hiddenRoll, whisper: x.whisper?.length ?? 0,
      drawn: [...document.querySelectorAll(`[data-message-id="${x.id}"]`)].some((el) => getComputedStyle(el).display !== "none") })), { id: NP.id, t0 });
    info(`13. the player's client holds ${held.length} of its cards since the pass (${seenBefore} to ${seen} by Foundry's own count): ${j(held)}`);
    check(held.every((x) => x.hidden && !x.drawn), "13. and the player's window draws none of them (each is a hidden roll, kept out of its chat log)", held);
    await ev(`MalusSick.test.recurring("down")`);
    await evening();
    const down = await night({ rest: "rough" });
    check(/Recurring NPCs were not counted this time/.test(down) && String((await look(NP.id)).items.find((i) => i.name === "Test Fever N")?.inc) === "4", "13. with the bridge not answering the dawn lines say the NPC was not counted", down.split("\n").filter((x) => /Recurring/.test(x)));
    await ev(`MalusSick.test.recurring(${JSON.stringify(card)})`);
    await evening();
    await night({ rest: "rough" });
    check(String((await look(NP.id)).items.find((i) => i.name === "Test Fever N")?.inc) === "2", "13. answering again, the next pass catches it up, once (4 to 2 over the missed dawn and this one)", (await look(NP.id)).items);
    await clear(NP.id); await setWounds(NP.id, 999);
  }

  // ---------- 10. a hand on the calendar ----------
  if (want(10)) {
    await evening();
    await ev("MalusSick.test.recurring([])");
    await put(C2.id, { name: "Test Fever H", inc: 5, dur: 5, active: false, symptoms: "Malaise" });
    const m = (await look(C2.id)).max;
    await setWounds(C2.id, m - 4);
    const n0 = await ev("MalusSick.log.lines.length");
    await ev("game.time.advance(86400).then(() => true)");
    const lines = await waitFor(async () => { const ls = await ev(`MalusSick.log.lines.slice(${n0}).map((x) => x.text)`); return ls.some((x) => /moved by hand/.test(x)) ? ls : null; }, 25000, 1000);
    const l = await look(C2.id);
    if (lines) check(lines.some((x) => /Test Fever H, incubation 4 days left/.test(x)) && lines.some((x) => /nobody healed/.test(x)), "10. a hand on the calendar gives the same lines, and says nobody healed", lines);
    else info("10. the hand move's lines were made in the table's own window (not this login): read by the sheet alone");
    check(String(l.items.find((i) => i.name === "Test Fever H")?.inc) === "4" && l.wounds === m - 4, "10. the day came off the illness and nobody healed", l);
    await clear(C2.id); await setWounds(C2.id, 999);
  }
} catch (e) {
  fail("the run threw", String(e?.stack ?? e).slice(0, 600));
} finally {
  // ---------- 14. the clean-up, and the campaign untouched ----------
  await closePlayer().catch(() => {});
  await inPage(async ({ ids, by }) => {
    for (const id of ids) { try { await window.__sk.clear(id); } catch {} }
    for (const x of game.actors.filter((x) => x.getFlag("world", "sickTest") && !x.getFlag("world", "buildBin"))) {
      try { await x.update({ name: `(bin) ${x.name}`, "flags.world.buildBin": { name: x.name, folder: x.folder?.id ?? null, by, at: new Date().toISOString() } }); } catch {}
    }
    await MalusSick.test.here([]);
    MalusSick.test.recurring(undefined); MalusSick.test.d10([]); MalusSick.test.quiet(false);
    MalusTests.forced = []; MalusTests.quiet = false;
    for (const e of MalusTests.owed({}).filter((e) => /^sick/.test(e.asker ?? ""))) { try { await MalusTests.dropOwed({ id: e.id }); } catch {} }
    return true;
  }, { ids: [C.id, C2.id, C3?.id, HI?.id].filter(Boolean), by: "disease and healing PC step" }).catch((e) => info(`clean-up: ${e.message}`));
  await ask("quiet", false).catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
  const after = await campaign();
  check(j(after) === j(before), "14. the campaign's PCs are as they were (Wounds, items)", { before, after });
  check((await campFlags()) === flags0, "14. nothing reached the campaign's sheets, illnesses or its DM Helper journal");
  info("14. the Sandbox check macro: run node dm-kit/build-test/sandbox/test-check.mjs beside this");
}
finish();
