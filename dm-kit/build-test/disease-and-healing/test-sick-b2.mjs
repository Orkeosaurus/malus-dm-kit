// Disease and healing (issue #94 Build 2, brief project-files/briefs/disease-and-healing.md, "Build 2, PC step", checks 2
// to 11): the real test in Foundry, for the PC step. The probe (check 1) is ./probe-b2.mjs, run first: it reads only.
// Run from the clone's top folder with no player in the game, after the push is in and deployed (tools\deploy.ps1:
// dm-helper.js, healers.json and injuries.json), every GM window reloaded (reload-gm.mjs) and the bridge restarted
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/disease-and-healing/test-sick-b2.mjs           all checks, then the sandbox reset
//   node dm-kit/build-test/disease-and-healing/test-sick-b2.mjs --keep    the same, without the reset at the end
// Needs what ./test-sick.mjs needs (Foundry on Malus with the sandbox, the hidden Claude login, the DM bridge, the
// sandbox copy's player login without a password), and works the same way: the sandbox only, after a world backup, no
// DM turn (MalusTests and MalusSick keep their lines), forced dice. Its fights are two tokens on the hub's tracker
// (the copy "C" and the Test Bandit), flagged world.fightTest and taken off by the test itself. Injuries, Critical
// Wounds and traits come from the owned compendia, picked by name (a Critical Wound with no script that runs as it
// lands: Minor Arm Cut; most of the others ask or roll at once); a kind the compendia do not
// hold is an INFO line and its check is skipped. Not driven here: a poisoned blade on an NPC (check 6: tests by code
// #90 Build 2's rule windows and its own PC step), and a Critical Wound's penalty put in a roll by code (check 7's
// second half: not built until the probe has filled injuries.json). Check 12 (--only 12) is the last piece: a PC's
// poison resist asked in a GM's window is closed unrolled there and owed in their player's window (a stand-in effect
// on the copy, taken off again). The sandbox clock moves about forty days.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart, reloadClaude, campaign, install } from "../fight-engine/fight-lib.mjs";
import { binSick } from "./bin-sick.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator", "sick.js"), "utf8"))?.[1] ?? null;
const KEEP = process.argv.includes("--keep");
// --only 7 (or --only 7,10): just those checks, after the same set-up and with the same clean-up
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
    const src = await fromPacks(o.type ?? "disease", o.from ?? (o.type === "injury" ? null : "Minor Infection"));
    if (!src) return { error: `no ${o.type ?? "disease"} in the compendia` };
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
    return { id: it.id, from: src.name };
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
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-sick-b2-test-"));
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
  MalusTests.forced.splice(0, MalusTests.forced.length, { roll });   // this die and no other: one left over would be thrown first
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
  const h = MalusSick.healOffer(test, extra.reroll ? null : { heal: { on, mode, used: extra.used ?? [], ...(extra.what ? { what: extra.what } : {}) } }, { reroll: !!extra.reroll });
  if (!h) return { error: "no Heal offer" };
  const took = await MalusSick.healRolled(test, h.offer, { text: `${a.name} rolled Heal: ${r.result.roll} against ${r.result.target}`, fields: { skill: "Heal" }, reroll: h.reroll });
  return { took, ...r.result };
}, { id: C.id, on, mode, roll, extra });
const tableLine = async () => (await ev("MalusSick.log.rolls.at(-1)?.text ?? null")) ?? "(the table's window is not this login: its line is not read here)";

// ---------- Build 2's own hands ----------
async function post(p, body) {
  const r = await fetch(BRIDGE + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
  return r.json();
}
const doLine = async (line) => { try { const r = await post("/do", { mode: "tutorial", lines: [line] }); return r?.results?.[0]?.result ?? `no result: ${j(r).slice(0, 200)}`; } catch (e) { return `error: ${e.message}`; } };
await inPage(() => {
  const S = window.__sk, act = (id) => game.actors.get(id);
  const KINDS = ["injury", "critical", "disease"];
  // one item of the owned compendia by type and a name pattern, put on a sheet (or on a token's own actor)
  S.find = async (type, re) => {
    const rx = new RegExp(re, "i");
    for (const p of game.packs.filter((p) => p.documentName === "Item")) {
      let idx; try { idx = await p.getIndex({ fields: ["type"] }); } catch { continue; }
      const hit = [...idx].find((e) => e.type === type && rx.test(e.name));
      if (hit) return (await p.getDocument(hit._id)).toObject();
    }
    return null;
  };
  S.give = async (target, type, re, up = {}) => {
    const a = target.tokenId ? window.__ft.hub().tokens.get(target.tokenId)?.actor : act(target.id);
    const src = await S.find(type, re);
    if (!a || !src) return { error: `no ${type} named like /${re}/ in the compendia` };
    delete src._id;
    // An injury or a Critical Wound with no location key asks "Left or Right?" when it lands on a sheet (the system's
    // LocationalItemModel._preCreate, read by the probe 2026-12-16): the key and its words are given here, as its own
    // dialog would write them, so nothing is asked.
    if ((type === "injury" || type === "critical") && !src.system?.location?.key) {
      const v = String(src.system?.location?.value ?? "");
      const sided = /^(arm|leg|hand|foot|eye|ear)$/i.test(v);
      src.system.location = { ...(src.system.location ?? {}), key: sided ? `l${v}` : v.toLowerCase() || "body", value: sided ? `Left ${v}` : v || "Body" };
    }
    // a question left open on the hidden login (an injury or a Critical Wound with no location asks where) ends the
    // step, not the run; how each is to be made without one is the probe's finding
    const made = await Promise.race([a.createEmbeddedDocuments("Item", [src], { skipLocationValue: true }), new Promise((r) => setTimeout(() => r(null), 20000))]);
    if (!made?.[0]) return { error: `putting ${src.name} on the sheet did not come back in 20 s (it asks a question on this login)` };
    const [it] = made;
    await new Promise((r) => setTimeout(r, 1200));
    if (Object.keys(up).length) await a.items.get(it.id)?.update(up);
    return { id: it.id, name: src.name };
  };
  S.take = async (target, id) => { const a = target.tokenId ? window.__ft.hub().tokens.get(target.tokenId)?.actor : act(target.id); try { await a.items.get(id)?.delete(); } catch {} return true; };
  S.wipe = async (id) => {
    const a = act(id);
    const ids = a.items.filter((i) => KINDS.includes(i.type)).map((i) => i.id);
    if (ids.length) await a.deleteEmbeddedDocuments("Item", ids);
    const fx = a.effects.filter((e) => e.statuses?.size).map((e) => e.id);
    if (fx.length) { try { await a.deleteEmbeddedDocuments("ActiveEffect", fx); } catch {} }
    await a.unsetFlag("world", "malusSick");
    await a.update({ "system.status.wounds.value": Number(a.system.status.wounds.max) });
    return ids.length;
  };
  S.things = (id) => act(id).items.filter((i) => KINDS.includes(i.type)).map((i) => ({ id: i.id, type: i.type, name: i.name, dur: i.system?.duration?.value ?? null, inc: i.system?.incubation?.value ?? null, flag: i.getFlag("world", "malusInjury") ?? null }));
  S.bp = (id) => act(id).items.filter((i) => i.type === "money").reduce((s, i) => s + Number(i.system?.coinValue?.value ?? 0) * Number(i.system?.quantity?.value ?? 0), 0);
  S.broke = async (id) => { const a = act(id); const ups = a.items.filter((i) => i.type === "money").map((i) => ({ _id: i.id, "system.quantity.value": 0 })); if (ups.length) await a.updateEmbeddedDocuments("Item", ups); return S.bp(id); };
  // a fight on the hub's tracker: the copy and the Test Bandit
  S.fight = async (cid, foe) => {
    const hub = window.__ft.hub(), ct = hub.tokens.find((t) => t.actorId === cid);
    for (const c of game.combats.filter((c) => c.getFlag("world", "fightTest"))) await c.delete();
    const combat = await Combat.create({ scene: hub.id, active: true, flags: { world: { fightTest: true } } });
    await combat.createEmbeddedDocuments("Combatant", [{ tokenId: ct.id, sceneId: hub.id, actorId: cid }, { tokenId: foe, sceneId: hub.id, actorId: hub.tokens.get(foe).actorId }]);
    await combat.rollAll();
    await combat.startCombat();
    return { id: combat.id, ct: ct.id, scene: hub.id };
  };
  S.rec = (id) => MalusSick.fightRecord(game.combats.get(id));
  S.end = async (id) => { const t0 = Date.now(); await game.combats.get(id)?.delete(); await new Promise((r) => setTimeout(r, 4000));
    return game.messages.filter((m) => Number(m.timestamp) >= t0 - 500 && /^End Combat/i.test(String(m.speaker?.alias ?? ""))).map((m) => m.speaker.alias); };
  return true;
});
const give = (target, type, re, up = {}) => inPage(({ target, type, re, up }) => window.__sk.give(target, type, re, up), { target, type, re, up });
const take = (target, id) => inPage(({ target, id }) => window.__sk.take(target, id), { target, id });
const wipe = (id) => inPage((id) => window.__sk.wipe(id), id);
const things = (id) => inPage((id) => window.__sk.things(id), id);
const bp = (id) => inPage((id) => window.__sk.bp(id), id);
const startFight = () => inPage(({ cid, foe }) => window.__sk.fight(cid, foe), { cid: C.id, foe: setup.foe.token });
const recOf = (id) => inPage((id) => window.__sk.rec(id), id);
const endFight = (id) => inPage((id) => window.__sk.end(id), id, 60000);
// (by their time: the log keeps its last 40 lines, so a count stands still once it is full, PC run of 2027-01-01)
const lastLines = (since) => ev(`MalusSick.log.lines.filter((x) => x.at >= ${since}).map((x) => x.text)`);
const lineMark = () => ev("Date.now()");
const sickItem = async (id, re) => (await things(id)).find((i) => new RegExp(re, "i").test(i.name)) ?? null;
const FIRST = first(C.name), FIRST2 = first(C2.name);
for (const x of [C, C2, C3, HI].filter(Boolean)) await wipe(x.id);

try {
  await openPlayer(C.player);
  await pv("(MalusTests.quiet = true, true)").catch(() => {});
  const dep2 = await inPage(async () => {
    const get = async (f) => { try { const r = await fetch(`worlds/${game.world.id}/dm-helper/${f}?t=${Date.now()}`, { cache: "no-store" }); return r.ok ? await r.json() : null; } catch { return null; } };
    const [h, i] = await Promise.all([get("healers.json"), get("injuries.json")]);
    return { healers: h?.healers?.length ?? 0, injuries: i?.injuries?.length ?? 0, healer: typeof MalusSick.healer, shop: typeof globalThis.MalusShop?.act };
  });
  check(dep2.healers >= 5 && dep2.injuries >= 1 && dep2.healer === "function" && dep2.shop === "function", "0. Build 2's deploy is in: healers.json and injuries.json in the world folder, the healer hand, shopping loaded", dep2);

  // ---------- 2. a Critical Wound in a fight ----------
  if (want(2)) {
    const f = await startFight();
    const crit2 = await give(C, "critical", "^Minor Arm Cut$");
    if (crit2.error) fail("2. a Critical Wound from the compendia", crit2);
    const rec = await waitFor(async () => { const r = await recOf(f.id); return r.crits.includes(f.ct) ? r : null; }, 10000);
    check(!!rec, `2. the fight's record has the copy's Critical Wound (${crit2.name})`, await recOf(f.id));
    const n0 = await lineMark();
    const aliases = await endFight(f.id);
    check(!aliases.length, "2. the fight's end left no End Combat whisper of the system's", aliases);
    info(`2. End Combat whispers dropped by this login so far: ${await ev("MalusSick.log.dropped ?? 0")} (0 when the system posts none here, or posts them in the table's own window)`);
    const owed = await waitFor(async () => { const o = await owedOf(C.id, "sick-infection"); return o.length ? o : null; }, 15000) ?? [];
    check(owed.length === 1 && owed[0].test?.difficulty === "veasy", "2. the copy owes one Very Easy Endurance Test", owed);
    const ls = await waitFor(async () => { const l = await lastLines(n0); return l.length ? l : null; }, 10000) ?? [];
    check(ls.some((x) => /^\[Fight's end, from the DM Helper: /.test(x) && x.includes(FIRST)), "2. the DM's line names the copy", ls);
    info(`2. the roll: ${await rollOwed("sick-infection", 96)}`);
    const got = await waitFor(() => sickItem(C.id, "^Minor Infection$"), 15000);
    check(!!got && got.inc !== null && got.inc !== "", "2. a forced fail adds Minor Infection with its incubation running", got ?? await things(C.id));
    await closeDialogs();
    await wipe(C.id);
  }

  // ---------- 3. clean dressings before the roll ----------
  if (want(3)) {
    const f = await startFight();
    await give(C, "critical", "^Minor Arm Cut$");
    await waitFor(async () => (await recOf(f.id)).crits.includes(f.ct), 10000);
    await endFight(f.id);
    const owed = await waitFor(async () => { const o = await owedOf(C.id, "sick-infection"); return o.length ? o : null; }, 15000) ?? [];
    await setWounds(C.id, -3);
    await force(5);
    const said = await DH({ action: "roll", who: "a passing barber", target: 60, ib: 3, on: C.name, ending: "dressed" });
    const left = await waitFor(async () => ((await owedOf(C.id, "sick-infection")).length ? null : true), 10000);
    check(owed.length === 1 && !!left, "3. a Heal with clean dressings passed before the roll: the owed test is gone", { owed: owed.length, said });
    await closeDialogs();
    await wipe(C.id);
  }

  // ---------- 4. a creature with Infected ----------
  if (want(4)) {
    const tr = await give({ tokenId: setup.foe.token }, "trait", "^Infected$");
    if (tr.error) info(`4. skipped: ${tr.error}`);
    else {
      const f = await startFight();
      await ev(`(Hooks.callAll("malusFightSettled", ${JSON.stringify({ wounds: 3, sceneId: f.scene, attacker: { tokenId: setup.foe.token }, defender: { tokenId: f.ct } })}), true)`);
      let rec = await waitFor(async () => { const r = await recOf(f.id); return r.infected.length ? r : null; }, 6000);
      if (!rec) {
        info("4. the hit was settled in this login, which is not the table's window: the record is written by hand for the rest of the check");
        await ev(`game.combats.get(${JSON.stringify(f.id)}).setFlag("world", "malusSickFight", { crits: [], infected: [{ d: ${JSON.stringify(f.ct)}, by: ${JSON.stringify(setup.foe.name)} }], diseased: [] }).then(() => true)`);
      } else check(rec.infected[0].d === f.ct, "4. a wounding hit by a creature with Infected is in the fight's record", rec);
      await endFight(f.id);
      const owed = await waitFor(async () => { const o = await owedOf(C.id, "sick-infection"); return o.length ? o : null; }, 15000) ?? [];
      check(owed.length === 1 && owed[0].test?.difficulty === "easy", "4. the copy owes an Easy Endurance Test", owed);
      info(`4. the roll: ${await rollOwed("sick-infection", 96)}`);
      const got = await waitFor(() => sickItem(C.id, "^(a |the )?Festering Wound$"), 15000);
      check(!!got, "4. a forced fail adds Festering Wound", got ?? await things(C.id));
      await take({ tokenId: setup.foe.token }, tr.id);
      await closeDialogs();
      await wipe(C.id);
    }
  }

  // ---------- 5. the disease line ----------
  if (want(5)) {
    const names = await inPage(async () => { const out = []; for (const p of game.packs.filter((p) => p.documentName === "Item")) { try { for (const e of await p.getIndex({ fields: ["type"] })) if (e.type === "disease") out.push(e.name); } catch {} } return out; });
    const D = names.find((n) => /ratte fever/i.test(n)) ?? names.find((n) => /flux|pox/i.test(n)) ?? names[0];
    const r5 = await doLine(`> Do: disease ${FIRST}, ${D}, test endurance, challenging`);
    const owed = await waitFor(async () => { const o = await owedOf(C.id, "sick-catch"); return o.length ? o : null; }, 15000) ?? [];
    check(/^ok.*owed/.test(r5) && owed.length === 1, `5. > Do: disease ${FIRST}, ${D}, test endurance, challenging: owed in the player's window`, { r5, owed });
    info(`5. the roll: ${await rollOwed("sick-catch", 96)}`);
    const esc = D.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const got = await waitFor(() => sickItem(C.id, `^${esc}$`), 15000);
    check(!!got, `5. a forced fail adds ${D}`, got ?? await things(C.id));
    await closeDialogs();
    if (got) {
      await inPage(({ id, it }) => game.actors.get(id).items.get(it).update({ "system.incubation.value": "6", "system.incubation.unit": "days", "system.duration.active": false }).then(() => true), { id: C.id, it: got.id });
      const rd = await doLine(`> Do: disease ${FIRST}, ${D}, days -2`);
      check(/^ok/.test(rd) && String((await sickItem(C.id, `^${esc}$`))?.inc) === "4", "5. days -2 takes two days off what is left (6 to 4)", { rd, item: await sickItem(C.id, `^${esc}$`) });
      const rc = await doLine(`> Do: disease ${FIRST}, ${D}, cured`);
      check(/^ok/.test(rc) && !(await sickItem(C.id, `^${esc}$`)), "5. cured takes it off the sheet", rc);
    }
    const wrong = D.length > 5 ? D.slice(0, -2) + "xo" : D + "xo";
    const rw = await doLine(`> Do: disease ${FIRST}, ${wrong}`);
    check(/^refused/.test(rw) && /near names/.test(rw) && !(await things(C.id)).some((i) => i.type === "disease"), "5. a wrong name is refused with near names, and nothing is added", rw);
    await wipe(C.id);
  }

  // ---------- 6. poison ----------
  info("6. a poisoned blade on a sandbox NPC is not driven here: an NPC's resist window is rolled by tests by code #90 Build 2 (its own PC step passed 12-15)");

  // ---------- 12. a PC's poison resist is owed, never rolled in a GM's window ----------
  if (want(12)) {
    const FX = "zz Test Venom";
    // an earlier run's owed resist would stand in for this one (the same test for the same reason is owed once)
    const stale = await inPage(async ({ id }) => (await MalusTests.dropOwed({ actor: game.actors.get(id) })).length, C).catch(() => "?");
    if (stale) info(`12. dropped ${stale} owed test(s) an earlier run left on the copy`);
    await closeDialogs();
    const tb = await ask("state");
    check(Number(/b2r(\d+)/.exec(tb.build ?? "")?.[1]) >= 5, "12. the table's window runs the test engine with the PC rule window (b2r5 or later)", tb.build);
    // the poison stands in as an effect on the copy (a drunk poison's own way); its test is asked as a module's script asks it
    const once = async (sep, difficulty, roll) => {
      const got = await inPage(async ({ id, FX, sep, difficulty }) => {
        const a = game.actors.get(id);
        if (!a.effects.find((e) => e.name === FX)) await a.createEmbeddedDocuments("ActiveEffect", [{ name: FX, img: "icons/svg/poison.svg" }]);
        const t = await Promise.race([a.setupSkill(game.i18n.localize("NAME.Endurance"), { skipTargets: true, appendTitle: `${sep}${FX}`, fields: { difficulty } }),
          new Promise((r) => setTimeout(() => r("hung"), 15000))]);
        await new Promise((r) => setTimeout(r, 2500));   // a closing window is still listed while it fades
        const wins = [...(foundry.applications.instances?.values?.() ?? [])].filter((x) => typeof x?.bypass === "function" && x.actor?.id === id)
          .map((x) => `${String(x.title ?? "")} [rendered ${!!x.rendered}, state ${x.state ?? "?"}, in the page ${!!x.element?.isConnected}]`);
        const open = wins.length;
        return { back: t === "hung" ? "hung" : t?.notRolled ? "not rolled" : t ? "a test" : "nothing", open, wins, poisoned: Number(a.hasCondition?.("poisoned")?.conditionValue ?? 0) };
      }, { id: C.id, FX, sep, difficulty }, 40000);
      check(got.back === "not rolled" && got.open === 0, `12. asked in the Claude login for ${first(C.name)} ("${sep.trim()}" title, ${difficulty}): its window closed unrolled there, the script got an empty test`, got);
      const o = await waitFor(async () => (await owedOf(C.id, "rule"))[0], 8000);
      check(o?.test?.name === "Endurance" && o?.test?.difficulty === difficulty && o?.data?.effect === FX, "12. the resist is owed on the copy: Endurance at the window's own difficulty, for the poison", o ?? null);
      const dl = await waitFor(async () => { const d = await dialogs(); return d.length ? d : null; }, 8000);
      check(!!dl?.[0] && /Endurance/.test(dl[0].title) && dl[0].difficulty === difficulty, "12. it is open in the copy's player's window", dl ?? null);
      const how = await rollOwed("rule", roll);
      const line = await waitFor(async () => (await ask("state")).lines.map((l) => l.text).reverse().find((t) => t.includes(`resisting ${FX}`) && t.includes(`: ${roll} against`)), 12000);
      const left = await owedOf(C.id, "rule");
      await sleep(800); await closeDialogs();    // a window submitted by code may stay up: the next ask starts with none
      return { how, line, left: left.length };
    };
    const a1 = await once(" - ", "difficult", 99);
    check(/failed\. Not resisted, and this roll put nothing on by code/.test(a1.line ?? "") && a1.left === 0, "12. rolled 99 by the player: the DM's line says not resisted and that code put nothing on; no longer owed", a1);
    const a2 = await once(" \u2014 ", "challenging", 1);
    check(/passed\. Resisted: zz Test Venom gives them nothing/.test(a2.line ?? "") && a2.left === 0, "12. a long-dash title, rolled 01: the DM's line says resisted", a2);
    const gone = await inPage(async ({ id, FX }) => { const a = game.actors.get(id); const ids = a.effects.filter((e) => e.name === FX).map((e) => e.id); if (ids.length) await a.deleteEmbeddedDocuments("ActiveEffect", ids);
      return { off: ids.length, poisoned: Number(a.hasCondition?.("poisoned")?.conditionValue ?? 0) }; }, { id: C.id, FX });
    check(gone.poisoned === 0, "12. no Poisoned went on the copy by code; the stand-in effect is off again", gone);
    await closeDialogs();
    await inPage(async ({ id }) => (await MalusTests.dropOwed({ actor: game.actors.get(id) })).length, C).catch(() => {});
  }

  await evening();

  // ---------- 7. a torn muscle carried ----------
  if (want(7)) {
    const tm = await give(C, "injury", "^Torn Arm Muscle \\(Minor\\)$", { "system.duration.value": "12" });
    if (tm.error) info(`7. skipped: ${tm.error}`);
    else {
      const t0 = Date.now();
      const said = await night({ rest: "rough" });
      const morning = await waitFor(() => inPlayer((t0) => game.messages.filter((m) => Number(m.timestamp) >= t0).map((m) => String(m.content ?? "").replace(/<[^>]+>/g, " ")).find((t) => /this morning:/.test(t)) ?? null, t0), 15000);
      check(!!morning && morning.includes(tm.name), `7. the copy's player has the morning line for ${tm.name}`, morning ?? said);
      const st = await DH({ action: "status" });
      const carry = st.split("\n").find((x) => /^Carrying /.test(x)) ?? "";
      check(carry.includes(FIRST) && carry.includes(tm.name), "7. the table state has the Carrying line", carry || st.slice(0, 400));
      info(`7. the Carrying line: ${carry}`);
      // the probe the "counted" step waits on: the same Melee roll by code with the torn arm on the sheet, and what
      // the system's roll says it counted (the item's effect is a script in the roll's window)
      const rp = await inPage(async ({ id }) => {
        const a = game.actors.get(id), out = {};
        try {
          MalusTests.forced.push({ roll: 50 });
          const r = await MalusTests.rollNPC(a, { skill: "Melee (Basic)", difficulty: "challenging", why: "the torn arm probe", hidden: true });
          out.state = r.state; out.result = r.result ?? r.why;
          const m = [...game.messages.contents].reverse().find((x) => x.speaker?.actor === id && x.system?.test);
          const t = m?.system?.test;
          out.keys = t ? { data: Object.keys(t.data ?? {}), pre: Object.keys(t.data?.preData ?? t.preData ?? {}), ctx: Object.keys(t.data?.context ?? t.context ?? {}) } : null;
          out.breakdown = t?.data?.result?.breakdown ?? t?.result?.breakdown ?? null;
          out.modifiers = t?.data?.preData?.dialogModifiers ?? t?.preData?.dialogModifiers ?? t?.data?.context?.breakdown ?? null;
          out.target = t?.data?.result?.target ?? t?.result?.target ?? null;
        } catch (e) { out.error = String(e?.message ?? e); }
        return out;
      }, { id: C.id }).catch((e) => ({ error: e.message }));
      info(`7. probe: a Melee roll by code with ${tm.name} on the sheet: ${j(rp).slice(0, 1500)}`);
      // the same roll in the player's own window, with the injury's line ticked: the roll's turn says what was counted
      const wr = await inPlayer(async ({ id }) => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const a = game.actors.get(id), out = {};
        try {
          const find = () => [...(foundry.applications.instances?.values?.() ?? [])].find((x) => typeof x?.bypass === "function" && x.actor?.id === id);
          const skill = a.itemTypes.skill.find((x) => /^Melee \(Basic\)$/i.test(x.name)) ?? "Melee (Basic)";
          const p = a.setupSkill(skill, {});
          let app = null;
          for (let i = 0; i < 40 && !(app = find()); i++) await sleep(250);
          if (!app) return { error: "no roll window opened" };
          await sleep(800);
          const els = [...app.element.querySelectorAll("*")].filter((el) => /torn/i.test(el.textContent ?? "") && ![...el.children].some((c) => /torn/i.test(c.textContent ?? "")));
          out.offered = els.map((el) => el.outerHTML.replace(/\s+/g, " ").slice(0, 300));
          out.scripts = { selected: app.selectedScripts ?? null, unselected: app.unselectedScripts ?? null, n: app.data?.scripts?.length ?? null };
          const el = els[0];
          if (el) { (el.closest("[data-index], li, .dialog-modifier, label") ?? el).click(); await sleep(600); }
          out.after = { selected: app.selectedScripts ?? null, modifier: app.fields?.modifier ?? null };
          // (no set die: a roll from the sheet is the player's own, tests.js sets none there, and the target is what counts)
          try { await app.constructor.submit.call(app, null); } catch (e) { out.submit = String(e?.message ?? e).slice(0, 100); }
          let t = await Promise.race([p, sleep(8000).then(() => null)]);
          if (t && t.result?.roll === undefined && typeof t.roll === "function") await t.roll();
          out.target = t?.result?.target ?? null;
          out.breakdown = t?.context?.breakdown?.modifiersBreakdown ?? null;
          out.counted = t ? MalusSick.counted(t) : null;
        } catch (e) { out.error = String(e?.message ?? e).slice(0, 200); }
        return out;
      }, { id: C.id }).catch((e) => ({ error: e.message }));
      info(`7. the same roll in the player's own window, the injury's line ticked: ${j(wr).slice(0, 1800)}`);
      check(/^counted: .*-10/.test(wr.counted ?? "") && Number(wr.target) === Number(rp.result?.target) - 10, "7. ticked in the player's own roll window the torn arm's -10 is in the roll once, and the roll's turn says what was counted", { counted: wr.counted, target: wr.target, bare: rp.result?.target, breakdown: wr.breakdown });
      await closeDialogs();
      await evening();
    }
    await wipe(C.id);
  }

  // ---------- 8. a broken bone's end ----------
  if (want(8)) {
    const br = await give(C, "injury", "^Broken Arm \\(Minor\\)$", { "system.duration.value": "1" });
    if (br.error) info(`8. skipped: ${br.error}`);
    else {
      const said = await night({ rest: "rough" });
      const owed = await waitFor(async () => { const o = await owedOf(C.id, "sick"); return o.length ? o : null; }, 15000) ?? [];
      check(owed.length === 1 && owed[0].test?.skill === "Endurance", `8. on ${br.name}'s last day the copy owes its Endurance Test`, { owed, said: said.split("\n").slice(0, 6) });
      info(`8. the roll: ${await rollOwed("sick", 96)}`);
      const bad = await waitFor(() => sickItem(C.id, "badly healed"), 15000);
      check(!!bad && bad.flag?.permanent === true, "8. a forced fail leaves the permanent loss on the sheet", bad ?? await things(C.id));
      await closeDialogs();
      await evening();
      const long = await pass({ days: 30, rest: "rough" });
      check(!!(await sickItem(C.id, "badly healed")), "8. thirty days on it is still there", { things: await things(C.id), said: long.split("\n")[0] });
      await wipe(C.id);
      // set inside the week
      await evening();
      const b2 = await give(C2, "injury", "^Broken Arm \\(Minor\\)$", { "system.duration.value": "2" });
      const h = await playerHeal(C2.name, "injury", 5, { what: b2.name });
      const set = (await sickItem(C2.id, "broken"))?.flag?.set === true;
      check(set, "8. an injury Heal passed inside the week sets the bone", { h, line: await tableLine(), things: await things(C2.id) });
      await night({ rest: "rough" }); await evening();
      const s2 = await night({ rest: "rough" });
      check(!(await sickItem(C2.id, "broken")) && !(await owedOf(C2.id, "sick")).length, "8. set, it heals well at its end: off the sheet, no test owed", { things: await things(C2.id), said: s2.split("\n").filter((x) => /broken|set/i.test(x)) });
      await wipe(C2.id);
      if (HI) {
        await evening();
        await give(HI, "injury", "^Broken Arm \\(Minor\\)$", { "system.duration.value": "1" });
        await force(96);
        const sh = await night({ rest: "rough" });
        check(!!(await sickItem(HI.id, "badly healed")), "8. the hireling's end test is rolled by code (a forced fail: healed badly)", { things: await things(HI.id), said: sh.split("\n").filter((x) => /broken|badly/i.test(x)) });
        await wipe(HI.id);
      } else info("8. no sandbox hireling on wages: the rolled end test is not checked");
    }
  }

  // ---------- 9. a severed hand ----------
  if (want(9)) {
    await evening();
    const am = await give(C, "injury", "^Amputated Hand$");
    if (am.error) info(`9. skipped: ${am.error}`);
    else {
      const m = (await look(C.id)).max;
      await setWounds(C.id, m - 4);
      await ev("MalusSick.test.d10([5, 5, 5])");
      await force(20, 20, 20);
      const said = await pass({ days: 3, rest: "easy" });
      const w = (await look(C.id)).wounds;
      check(w === m - 1, `9. with ${am.name} the copy heals to one short of full (${w} of ${m})`, said.split("\n").slice(0, 8));
      await closeDialogs();
      for (const e of await owedOf(C.id)) await ev(`MalusTests.dropOwed({ id: ${JSON.stringify(e.id)} }).then(() => true)`).catch(() => {});
      const no = await DH({ action: "roll", who: "a village healer", target: 50, ib: 3, on: C.name, ending: `surgery ${am.name}` });
      check(/^refused.*Surgery Talent/.test(no), "9. surgery by a healer without the Talent is refused, nothing rolled", no);
      await force(5);
      const yes = await DH({ action: "roll", who: "a barber-surgeon", target: 50, ib: 4, on: C.name, ending: `surgery ${am.name}`, surgeon: true });
      const treated = (await sickItem(C.id, am.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))?.flag?.treated === true;
      const owed = await waitFor(async () => { const o = await owedOf(C.id, "sick-infection"); return o.length ? o : null; }, 15000) ?? [];
      check(treated && owed.length === 1, "9. by one with it, a pass treats the stump and the copy owes the Endurance Test after surgery", { yes, owed });
      info(`9. the roll: ${await rollOwed("sick-infection", 5)}`);
      await closeDialogs();
      await evening();
      await ev("MalusSick.test.d10([5, 5])");
      await force(20, 20);
      await pass({ days: 2, rest: "easy" });
      const w2 = (await look(C.id)).wounds;
      check(w2 === m, `9. treated, the last Wound heals (${w2} of ${m})`, await things(C.id));
      await closeDialogs();
    }
    await wipe(C.id);
  }

  // ---------- 10. a healer for hire ----------
  if (want(10)) {
    const m = (await look(C.id)).max;
    await setWounds(C.id, 1);
    const coin = await doLine(`> Do: coin ${C.name}, +1gc, the disease and healing PC step`);
    const b0 = await waitFor(async () => { const v = await bp(C.id); return v >= 60 ? v : null; }, 15000) ?? await bp(C.id);
    info(`10. the copy's purse: ${b0} brass pennies (${coin.split("\n")[0]})`);
    const payCard = (seen) => waitFor(() => inPlayer((seen) => { const x = [...game.messages.contents].reverse().find((x) => (x.type === "pay" || x.flags?.world?.malusBill) && !seen.includes(x.id)); return x ? { id: x.id } : null; }, seen), 15000);
    const press = (id) => inPlayer((id) => { const el = document.querySelector(`[data-message-id="${id}"]`); const b = el && [...el.querySelectorAll("button, a[data-action], [data-action]")].find((x) => /pay/i.test(`${x.dataset?.action ?? ""} ${x.textContent}`)); if (!b) return "no Pay button on the card"; b.click(); return "clicked"; }, id);
    const seen = await inPlayer(() => game.messages.filter((x) => x.type === "pay" || x.flags?.world?.malusBill).map((x) => x.id));
    const a1 = await DH({ action: "healer", kind: "doktor", patient: C.name, for: "heal" });
    check(/5\/-/.test(a1) && /Core p\. 309/.test(a1) && /Nothing is rolled until it is paid/.test(a1), "10. a doktor's visit: 5 shillings and the page in the answer", a1);
    const k1 = await payCard(seen);
    check(!!k1 && (await look(C.id)).wounds === 1, "10. the copy's player has the pay card, and nothing is rolled", { k1, wounds: (await look(C.id)).wounds });
    if (k1) {
      seen.push(k1.id);
      const n0 = await lineMark();
      await ask("force", [10]);                        // the visit is rolled in the table's window, where the Paid card is read
      info(`10. Pay: ${await press(k1.id)}`);
      const w = await waitFor(async () => { const l = await look(C.id); return l.wounds > 1 ? l.wounds : null; }, 25000);
      const paid = b0 - (await bp(C.id));
      check(paid === 60 && w > 1, `10. paid (60 brass pennies left the purse): the healer's Heal is rolled and the copy heals (1 to ${w})`, { paid, w });
      const ls = await waitFor(async () => { const l = await lastLines(n0); return l.some((x) => /^\[Healer, from the DM Helper: /.test(x)) ? l : null; }, 10000) ?? await lastLines(n0);
      const hl = ls.find((x) => /^\[Healer, from the DM Helper: /.test(x));
      check(!!hl, "10. the DM is told, with the roll", ls);
      const sl = /\+(\d+) SL/.exec(hl ?? "");
      if (sl && w) check(w === Math.min(m, 1 + 4 + Number(sl[1])), `10. the copy healed the healer's Intelligence Bonus 4 plus ${sl[1]} SL`, { w, hl });
    }
    // too poor
    await setWounds(C.id, 1);
    await inPage((id) => game.actors.get(id).unsetFlag("world", "malusSick").then(() => true), C.id);
    const zero = await inPage((id) => window.__sk.broke(id), C.id);
    const a2 = await DH({ action: "healer", kind: "barber", patient: C.name, for: "heal" });
    check(/3\/-/.test(a2), "10. a barber-surgeon asks 3 shillings", a2);
    const k2 = await payCard(seen);
    if (k2) { seen.push(k2.id); info(`10. Pay with an empty purse: ${await press(k2.id)}`); await sleep(6000); }
    check(zero === 0 && (await bp(C.id)) === 0 && (await look(C.id)).wounds === 1, "10. a copy too poor to pay keeps its coin and is not healed", { card: k2, bp: await bp(C.id), wounds: (await look(C.id)).wounds });
    // the temple
    await force(10);
    const a3 = await DH({ action: "healer", kind: "temple", patient: C.name, for: "heal" });
    const k3 = await waitFor(() => inPlayer((seen) => { const x = [...game.messages.contents].reverse().find((x) => (x.type === "pay" || x.flags?.world?.malusBill) && !seen.includes(x.id)); return x ? { id: x.id } : null; }, seen), 5000);
    check(/^No fee/.test(a3) && !k3 && (await look(C.id)).wounds > 1, "10. a temple posts no card and heals", { a3, k3, wounds: (await look(C.id)).wounds });
    const a4 = await DH({ action: "healer", kind: "temple", patient: C.name, for: "heal", donation: "2ss" });
    const k4 = await payCard(seen);
    check(/2\/-/.test(a4) && !!k4, "10. with a donation the card is for that sum", { a4, k4 });
  }
} catch (e) {
  fail("the run threw", String(e?.stack ?? e).slice(0, 600));
} finally {
  // ---------- 11. the clean-up, and the campaign untouched ----------
  await closePlayer().catch(() => {});
  await inPage(async ({ ids, foe }) => {
    for (const c of game.combats.filter((c) => c.getFlag("world", "fightTest"))) { try { await c.unsetFlag("world", "malusSickFight"); await c.delete(); } catch {} }
    for (const id of ids) { try { await window.__sk.wipe(id); } catch {} }
    try { const fa = window.__ft.hub().tokens.get(foe)?.actor; const ids2 = fa?.items.filter((i) => i.type === "trait" && /^Infected$/i.test(i.name)).map((i) => i.id) ?? []; if (ids2.length) await fa.deleteEmbeddedDocuments("Item", ids2); } catch {}
    await MalusSick.test.here([]);
    MalusSick.test.recurring(undefined); MalusSick.test.d10([]); MalusSick.test.quiet(false);
    MalusTests.forced = []; MalusTests.quiet = false;
    for (const e of MalusTests.owed({}).filter((e) => /^sick/.test(e.asker ?? ""))) { try { await MalusTests.dropOwed({ id: e.id }); } catch {} }
    return true;
  }, { ids: [C.id, C2.id, C3?.id, HI?.id].filter(Boolean), foe: setup.foe.token }).catch((e) => info(`clean-up: ${e.message}`));
  await inPage(binSick, { by: "disease and healing Build 2 PC step" }).then((said) => info(`clean-up: ${said.join("; ")}`)).catch((e) => info(`clean-up: ${e.message}`));
  await ask("force", []).catch(() => {});
  await ask("quiet", false).catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
  const after = await campaign();
  check(j(after) === j(before), "11. the campaign's PCs are as they were (Wounds, items)", { before, after });
  check((await campFlags()) === flags0, "11. nothing reached the campaign's sheets, illnesses or its DM Helper journal");
  info("11. the Sandbox check macro: run node dm-kit/build-test/sandbox/test-check.mjs beside this");
  info("11. the pay cards of check 10 stay in the world chat (a build never deletes): they are the sandbox's, whispered to the copy's player");
}
finish();
