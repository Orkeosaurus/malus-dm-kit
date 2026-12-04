// Food and water (issue #80, 2026-12-04): the real test in Foundry, for the PC step (the brief's checks 1 to 18).
// Brief: project-files/briefs/food-and-water.md ("How to check it worked", "The PC step").
//
//   node dm-kit/build-test/food/test-food.mjs             every check, then the clean-up (check 18)
//   node dm-kit/build-test/food/test-food.mjs --cleanup   only the clean-up: after a run that stopped part-way
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), nobody but GMs logged in,
// the push deployed (tools/deploy.ps1: dm-helper.js, sandbox.js, food-items.json; the module's food.js and
// food-engine.js are live through its link), the DM bridge running (Start Malus), the sandbox built. Run it from the
// clone's top folder: before it changes anything it backs the world up (tools/world-cli/pc.mjs backupWorld).
// A PC's test is applied on the table GM's window (its updateActor hook): if Dustin's Gamemaster window is open it must
// run the new food.js (the PC step's reload-gm.mjs --if-stale sees to it); else the Claude login is the table GM.
// Everything happens in the sandbox, on the "(Tutorial)" copies: it resets the sandbox first (fresh copies from the real
// sheets), counts the copies "at the table" with nobody playing (MalusFood.test.here: the PC step's own switch, the
// sandbox only), writes a copy's rolled test on the actor as the player's window would, and forces the dice of a
// hireling's test (MalusFood.test.force). It makes one throwaway actor, "zz Food Test Horse" (the Core "Horse" when the
// bestiary has one, flagged world.foodTest), dismisses the stocked hireling for most of the run and employs it again
// for check 12. The clean-up bins the horse, clears the switches, resets the sandbox again and puts the active scene
// back; the real PCs, their flags and the campaign's food switches are compared with the start.
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const CDP_PORT = 9333, FOUNDRY = "http://localhost:30000", BRIDGE = "http://127.0.0.1:30777";
const TMP = path.join(os.tmpdir(), "malus-food-test"), BEFORE = path.join(TMP, "before.json");
const CLEANUP_ONLY = process.argv.includes("--cleanup");
const HORSE = "zz Food Test Horse";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function findGamePage() {
  let pages;
  try { pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return null; }
  return pages.find((p) => p.type === "page" && p.url.startsWith(`${FOUNDRY}/game`)) ?? null;
}
function cdp(page, method, params, timeoutMs = 300000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("CDP timeout")); }, timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id !== 1) return;
      clearTimeout(t); ws.close();
      if (m.result?.exceptionDetails) reject(new Error(m.result.exceptionDetails.exception?.description ?? "page error"));
      else resolve(m.result);
    };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}
const evaluate = async (page, expression) => (await cdp(page, "Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
let page;
const inPage = (fn, arg = null) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`);

let failed = 0;
const check = (name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${String(detail).replace(/\n/g, " | ").slice(0, 900)})` : ""}`); };
const info = (name, detail) => console.log(`INFO  ${name}: ${String(detail).replace(/\n/g, "\n      ")}`);
const post = async (route, body) => (await fetch(`${BRIDGE}${route}`, { method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body), signal: AbortSignal.timeout(8000) })).json();
const digest = async (mode) => { try { return await post("/digest", { mode, clear: false }); } catch (e) { return { error: String(e) }; } };

// ---------- in the Claude login's page ----------
function setup() {
  const run = async (name, a) => {
    const m = game.macros.getName(name);
    if (!m) return `(no macro "${name}")`;
    try { return String(await m.execute({ args: a }) ?? ""); } catch (e) { return `(${name} threw: ${e.message})`; }
  };
  const copies = () => game.actors.filter((x) => x.getFlag("world", "tutorialCopy") && x.getFlag("world", "tutorialOf")
    && x.getFlag("world", "tutorialOf") !== x.id && x.type === "character" && !x.getFlag("world", "buildBin")).sort((a, b) => a.name.localeCompare(b.name));
  const KEYS = ["starvation1", "starvation2", "thirst1", "thirst2"];
  window.__ft = {
    run, copies, KEYS, sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    noCopy: (s) => String(s ?? "").replace(/\s*\(Tutorial\)\s*$/i, "").trim(),
    DH: (a) => run("DM Helper", { space: "sandbox", ...a }),
    F: (a) => run("DM Helper", { space: "sandbox", action: "food", ...a }),
    SS: (a) => run("Sandbox setup", a),
    journal: () => game.journal.getName("DM Helper (Sandbox)"),
    // a copy as the checks read it
    look: (id) => {
      const x = game.actors.get(id);
      if (!x) return null;
      const M = globalThis.MalusFood, sh = M.sheetOf(x), st = M.engine.norm(x.getFlag("world", "malusFood"));
      const c = x.system?.characteristics ?? {};
      return { id, name: x.name, food: sh.food, water: sh.water, st, rolled: x.getFlag("world", "malusFoodRolled") ?? null,
        effects: KEYS.filter((k) => x.effects.some((e) => e.statuses?.has?.(k))),
        s: Number(c.s?.value ?? 0), t: Number(c.t?.value ?? 0), int: Number(c.int?.value ?? 0), tb: Number(c.t?.bonus ?? 0),
        wounds: Number(x.system?.status?.wounds?.value ?? 0), strip: M.strip(x)?.text ?? null };
    },
  };
  const tg = game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM;
  return { ready: game.ready, gm: game.user.isGM, user: game.user.name,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name), tableGM: tg?.name ?? null,
    food: globalThis.MalusFood?.build ?? null, test: !!globalThis.MalusFood?.test, space: !!globalThis.MalusSpace,
    watch: !!globalThis.DMHelperWatch?.say,
    active: game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name, space: globalThis.MalusSpace?.activeSpace?.() ?? null } : null,
    copies: copies().map((x) => x.name), sandbox: !!game.journal.getName("DM Helper (Sandbox)") };
}
async function deployed() {
  const get = async (u) => { try { const r = await fetch(`${u}?t=${Date.now()}`, { cache: "no-store" }); return r.ok ? await r.text() : ""; } catch { return ""; } };
  const w = `worlds/${game.world.id}/dm-helper`;
  const [dh, sb, fi, fm, fe] = await Promise.all([get(`${w}/dm-helper.js`), get(`${w}/sandbox.js`), get(`${w}/food-items.json`),
    get("modules/malus-narrator/food.js"), get("modules/malus-narrator/food-engine.js")]);
  let items = 0; try { items = JSON.parse(fi).items.length; } catch { /* missing */ }
  return { dmHelper: dh.includes("MalusFood"), sandbox: sb.includes("malusFoodRolled"), items, module: fm.includes("food 2026-12-04"), engine: fe.includes("export function dawn") };
}

// the campaign as it stands: what nothing in this test may change
function snapCampaign() {
  const h = (s) => { let x = 0; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return x; };
  const sb = (x) => ["sandbox", "tutorialNPC", "tutorialCopy"].some((k) => x.getFlag?.("world", k));
  const pcs = game.actors.filter((x) => x.type === "character" && !sb(x) && !x.getFlag("world", "buildBin") && !/^\(bin\)/.test(x.name)).map((x) => ({
    name: x.name, items: h(JSON.stringify(x.items.map((i) => [i.name, i.system?.quantity?.value ?? null]))),
    food: JSON.stringify(x.getFlag("world", "malusFood") ?? null), rolled: JSON.stringify(x.getFlag("world", "malusFoodRolled") ?? null),
    effects: x.effects.filter((e) => ["starvation1", "starvation2", "thirst1", "thirst2"].some((k) => e.statuses?.has?.(k))).length,
    wounds: Number(x.system?.status?.wounds?.value ?? 0) }));
  const camp = game.journal.getName("DM Helper")?.getFlag("world", "dmHelperFood") ?? null;
  const parked = game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked") ?? null;
  const space = globalThis.MalusSpace?.activeSpace?.() ?? "campaign";
  return { campaignTime: parked ? Number(parked.t) : space === "campaign" ? game.time.worldTime : null, camp: JSON.stringify(camp), pcs };
}

// check 1: the real names in the compendia and on the sheets, the system's four effects on and off by code
async function probe() {
  const want = /ration|food|grocer|hard ?tack|preserve|waterskin|water ?skin|barrel|canteen|flask|provision|small beer/i;
  const packs = {};
  for (const p of game.packs.filter((p) => p.documentName === "Item" && /^wfrp4e/.test(p.metadata.packageName ?? ""))) {
    const hits = (await p.getIndex()).filter((i) => want.test(i.name) && i.type !== "talent" && i.type !== "spell").map((i) => i.name);
    if (hits.length) packs[p.collection] = [...new Set(hits)].sort();
  }
  const sb = (x) => ["sandbox", "tutorialNPC", "tutorialCopy"].some((k) => x.getFlag?.("world", k));
  const sheets = {};
  for (const x of game.actors.filter((x) => x.type === "character" && !sb(x) && !/^\(bin\)/.test(x.name))) sheets[x.name] = x.items.filter((i) => want.test(i.name)).map((i) => `${i.name} x${i.system?.quantity?.value ?? 1}`);
  const E = globalThis.MalusFood.engine;
  const items = await (async () => { try { return (await (await fetch(`worlds/${game.world.id}/dm-helper/food-items.json?t=${Date.now()}`)).json()).items; } catch { return []; } })();
  const all = Object.values(packs).flat();
  const named = items.map((it) => ({ name: it.name, inPack: all.some((n) => n.toLowerCase() === it.name.toLowerCase()) }));
  const unmatched = [...new Set([...all, ...Object.values(sheets).flat().map((s) => s.replace(/ x\d+$/, ""))])]
    .filter((n) => /\brations?\b|grocer|hard ?tack|waterskin/i.test(n) && !E.itemKind(n, items));
  const sys = game.wfrp4e?.config?.systemEffects ?? {};
  const keys = Object.fromEntries(window.__ft.KEYS.map((k) => [k, !!sys[k]]));
  // on and off by code, on the first copy
  const x = window.__ft.copies()[0], onoff = {};
  if (x) {
    for (const k of window.__ft.KEYS) {
      try {
        await x.addSystemEffect(k);
        const on = x.effects.some((e) => e.statuses?.has?.(k));
        await x.removeSystemEffect(k);
        const left = x.effects.filter((e) => e.statuses?.has?.(k)).map((e) => e.id);
        if (left.length) await x.deleteEmbeddedDocuments("ActiveEffect", left);
        onoff[k] = on && !x.effects.some((e) => e.statuses?.has?.(k));
      } catch (e) { onoff[k] = `threw: ${e.message}`; }
    }
  }
  return { packs, sheets, named, unmatched, keys, onoff, copy: x?.name ?? null };
}

// the run's setup: the hub active, the stocked hireling off wages, the horse, the items the checks give
async function prepare(a) {
  const L = window.__ft, notes = [];
  const hub = game.scenes.find((s) => s.getFlag("world", "sandboxFixed") === "hub");
  if (!hub) return { error: "no sandbox hub (the Sandbox setup build makes it)" };
  if (game.scenes.active?.id !== hub.id) { await hub.activate(); await L.sleep(1500); }
  for (let i = 0; i < 150 && (globalThis.MalusSpace.jumping || game.scenes.active?.id !== hub.id); i++) await L.sleep(500);
  if (globalThis.MalusSpace.activeSpace() !== "sandbox") return { error: `the hub is active but the clock is ${globalThis.MalusSpace.activeSpace()}'s` };
  const cs = L.copies();
  if (cs.length < 2) return { error: `two (Tutorial) copies needed, found ${cs.length}` };
  // the stocked hireling: off wages for most of the run (check 12 employs it again)
  const j = L.journal();
  const led = (j.getFlag("world", "dmHelperLedger") ?? []).filter((h) => h.status === "employed");
  const hire = led[0] ? { id: led[0].id, name: led[0].name, actorId: led[0].actorId ?? null } : null;
  for (const h of led) notes.push(`hireling ${h.name}: ${(await L.DH({ action: "wages", op: "dismiss", id: h.id, note: "food test" })).split("\n")[0]}`);
  // items from the packs (a made one when no pack has it)
  const find = async (name, type) => {
    for (const p of game.packs.filter((p) => p.documentName === "Item" && /^wfrp4e/.test(p.metadata.packageName ?? ""))) {
      const f = (await p.getIndex()).find((i) => i.name.toLowerCase() === name.toLowerCase() && (!type || i.type === type));
      if (f) { const d = (await p.getDocument(f._id)).toObject(); delete d._id; return d; }
    }
    notes.push(`${name}: no pack item, a made ${type ?? "trapping"}`);
    return { name, type: type ?? "trapping", system: { quantity: { value: 1 } } };
  };
  const ration = await find("Rations, 1 day", "trapping"), skin = await find("Waterskin"), soup = await find("Stone Soup", "talent");
  // the horse (check 12)
  let horse = game.actors.find((x) => x.getFlag("world", "foodTest") && !x.getFlag("world", "buildBin"));
  if (!horse) {
    const pack = game.packs.get("wfrp4e-core.actors");
    const e = pack ? (await pack.getIndex()).find((i) => /^(riding )?horse$/i.test(i.name)) : null;
    const src = e ? (await pack.getDocument(e._id)).toObject() : { name: a.HORSE, type: "creature", system: {} };
    if (!e) notes.push("no Core Horse: a blank creature");
    delete src._id;
    src.name = a.HORSE;
    src.flags = { ...(src.flags ?? {}), world: { ...(src.flags?.world ?? {}), foodTest: true, sandbox: true } };
    horse = await Actor.create(src);
  }
  return { hub: { id: hub.id, name: hub.name }, copies: cs.map((x) => ({ id: x.id, name: x.name })), hire, horse: { id: horse.id, name: horse.name },
    ration, skin, soup, notes };
}

// a copy's food and water items set: {food: n Rations, water: n Waterskins}, everything else of the kind to 0
async function stock({ id, food, water, ration, skin }) {
  const x = game.actors.get(id), M = globalThis.MalusFood;
  const set = async (kind, n, src) => {
    if (n === undefined || n === null) return;
    const its = M.sheetOf(x).items.filter((i) => (kind === "food" ? i.food : i.water));
    const keep = its.find((i) => i.name.toLowerCase() === src.name.toLowerCase());
    const ups = its.filter((i) => i !== keep).map((i) => ({ _id: i.id, "system.quantity.value": 0 }));
    if (keep) ups.push({ _id: keep.id, "system.quantity.value": n });
    if (ups.length) await x.updateEmbeddedDocuments("Item", ups);
    if (!keep && n > 0) {
      const d = structuredClone(src);
      d.system = { ...(d.system ?? {}), quantity: { ...(d.system?.quantity ?? {}), value: n } };
      await x.createEmbeddedDocuments("Item", [d]);
    }
  };
  await set("food", food, ration);
  await set("water", water, skin);
  const sh = M.sheetOf(x);
  return { food: sh.food, water: sh.water };
}
async function giveTalent({ id, soup, on }) {
  const x = game.actors.get(id);
  const have = x.items.filter((i) => i.type === "talent" && i.name.toLowerCase().startsWith("stone soup"));
  if (on && !have.length) await x.createEmbeddedDocuments("Item", [structuredClone(soup)]);
  if (!on && have.length) await x.deleteEmbeddedDocuments("Item", have.map((i) => i.id));
  return x.items.some((i) => i.type === "talent" && i.name.toLowerCase().startsWith("stone soup"));
}
// as the player's window would: the rolled test on the actor; then wait for the table GM's window to apply it
async function roll({ id, need, ok, sl }) {
  const x = game.actors.get(id), L = window.__ft;
  const since = Date.now() - 500;
  await x.setFlag("world", "malusFoodRolled", { need, ok, sl: sl ?? (ok ? 1 : -2), at: Date.now(), by: "food test" });
  let st = null;
  for (let i = 0; i < 40; i++) {
    await L.sleep(500);
    st = globalThis.MalusFood.engine.norm(x.getFlag("world", "malusFood"));
    if (!x.getFlag("world", "malusFoodRolled") && !st.wait.some((w) => w.need === need)) break;
  }
  await L.sleep(800);
  const chat = game.messages.contents.filter((m) => (m.timestamp ?? 0) > since).map((m) => ({ alias: m.speaker?.alias ?? "",
    text: String(m.content ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), roll: !!m.rolls?.length, total: m.rolls?.[0]?.total ?? null }));
  return { look: L.look(id), chat };
}
function chatSince({ since, alias }) {
  return game.messages.contents.filter((m) => (m.timestamp ?? 0) > since && (!alias || m.speaker?.alias === alias))
    .map((m) => ({ alias: m.speaker?.alias ?? "", text: String(m.content ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), whisper: m.whisper?.length ?? 0 }));
}
async function sinceHack({ hours }) {
  const j = window.__ft.journal(), sp = foundry.utils.deepClone(j.getFlag("world", "dmHelperFood"));
  sp.since = game.time.worldTime - hours * 3600;
  await j.setFlag("world", "dmHelperFood", sp);
  return sp.since;
}

// check 18: the switches cleared, the horse binned, the sandbox reset, the active scene back
async function cleanup({ active, by }) {
  const L = window.__ft, out = [];
  try { globalThis.MalusFood?.test?.force([]); } catch { /* not loaded */ }
  const j = L.journal();
  if (j?.getFlag("world", "dmHelperFood")) { await j.unsetFlag("world", "dmHelperFood"); out.push("the sandbox's food switches cleared"); }
  for (const x of game.actors.filter((x) => x.getFlag("world", "malusFood") || x.getFlag("world", "malusFoodRolled"))) {
    if (!["sandbox", "tutorialNPC", "tutorialCopy", "foodTest"].some((k) => x.getFlag("world", k))) continue;
    await x.unsetFlag("world", "malusFood"); await x.unsetFlag("world", "malusFoodRolled");
    out.push(`${x.name}: food state cleared`);
  }
  const BIN = "Build bin", at = new Date().toISOString().slice(0, 10);
  const folder = async (type) => game.folders.find((f) => f.type === type && f.name === BIN) ?? await Folder.create({ name: BIN, type });
  for (const x of game.actors.filter((x) => x.getFlag("world", "foodTest") && !x.getFlag("world", "buildBin"))) {
    for (const s of game.scenes) { const own = s.tokens.filter((t) => t.actorId === x.id).map((t) => t.id); if (own.length) await s.deleteEmbeddedDocuments("Token", own); }
    await x.update({ name: `(bin) ${x.name}`, folder: (await folder("Actor")).id, "flags.world.buildBin": { name: x.name, folder: x.folder?.id ?? null, by, at } });
    out.push(`binned actor "${x.name}"`);
  }
  const reset = await L.SS({ action: "reset" });
  out.push(`sandbox reset: ${reset.split("\n")[0]}`);
  const want = active ? game.scenes.get(active) : null;
  if (want && game.scenes.active?.id !== want.id) {
    await want.activate(); await L.sleep(1500);
    for (let i = 0; i < 150 && globalThis.MalusSpace?.jumping; i++) await L.sleep(500);
    out.push(`active scene back to "${want.name}"`);
  }
  const left = game.actors.filter((x) => x.getFlag("world", "tutorialCopy") && (x.getFlag("world", "malusFood") || x.getFlag("world", "malusFoodRolled"))).map((x) => x.name);
  return { lines: out, reset, ok: /Sandbox reset to the stocked start/.test(reset), left, sw: !!L.journal()?.getFlag("world", "dmHelperFood") };
}

// ---------- the run ----------
page = await findGamePage();
if (!page) { console.log("FAIL  the hidden Claude login is not in the world (Edge on port 9333)"); process.exit(1); }
let env0;
{                                                     // the module's new food.js arrives with a reload of this page
  await cdp(page, "Page.reload", { ignoreCache: true });
  let env = { ready: false };
  for (let i = 0; i < 90; i++) {
    await sleep(1000);
    page = await findGamePage();
    if (!page) continue;
    try { env = await inPage(setup); if (env.ready && env.food && env.space) break; } catch (e) { /* loading */ }
  }
  await sleep(6000);
  env0 = await inPage(setup);
}
check("the Claude login is a GM in the world with the Malus Narrator's food and water", env0.ready && env0.gm && !!env0.food && env0.test && env0.space && env0.watch, JSON.stringify(env0));
if (!env0.food) process.exit(1);
if (env0.players?.length) { console.log(`FAIL  players are logged in (${env0.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
info("table GM (a PC's rolled test is applied in its window)", env0.tableGM === "Claude" ? "the Claude login" : `${env0.tableGM}'s window (it must run the new food.js: reload-gm.mjs --if-stale)`);
const dep = await inPage(deployed);
check("deployed: dm-helper.js calls MalusFood, sandbox.js drops a copy's food flags, food-items.json, the module's food.js and food-engine.js",
  dep.dmHelper && dep.sandbox && dep.items >= 5 && dep.module && dep.engine, JSON.stringify(dep));

try {
  const pcm = path.join(process.cwd(), "tools", "world-cli", "pc.mjs");
  if (!fs.existsSync(pcm)) throw new Error("run this from the clone's top folder (tools/world-cli/pc.mjs not found)");
  const bk = (await import(pathToFileURL(pcm).href)).backupWorld();
  check("world backed up before the test changes anything", !!bk?.path, `${bk?.path} (${bk?.files} files${bk?.skipped?.length ? `, ${bk.skipped.length} skipped` : ""})`);
} catch (e) { console.log(`FAIL  world backup: ${e.message}`); process.exit(1); }

if (CLEANUP_ONLY) {
  const b = fs.existsSync(BEFORE) ? JSON.parse(fs.readFileSync(BEFORE, "utf8")) : null;
  const r = await inPage(cleanup, { active: b?.active ?? null, by: "food test" });
  info("clean-up", r.lines.join("\n"));
  check("the sandbox reset ran", r.ok, r.reset.split("\n").slice(0, 3).join(" | "));
  process.exit(failed ? 1 : 0);
}
if (!env0.sandbox || env0.copies.length < 2) { console.log("FAIL  no sandbox or under two (Tutorial) copies: build the sandbox first (Sandbox setup, build)"); process.exit(1); }

const held = {}, heldText = {};
for (const m of ["campaign", "tutorial"]) { const d = await digest(m); held[m] = d.events ?? null; heldText[m] = d.digest ?? ""; }
const snap0 = await inPage(snapCampaign);
fs.mkdirSync(TMP, { recursive: true });
fs.writeFileSync(BEFORE, JSON.stringify({ at: new Date().toISOString(), active: env0.active?.id ?? null, snap: snap0, held }, null, 1));
info("start", `active scene "${env0.active?.name}" (${env0.active?.space}); campaign time ${snap0.campaignTime}; digests hold ${held.campaign} (campaign), ${held.tutorial} (sandbox) events`);

// 1. the probe
const pr = await inPage(probe);
info("1. food and water items in the compendia", Object.entries(pr.packs).map(([k, v]) => `${k}: ${v.join(", ")}`).join("\n") || "none");
info("1. on the PCs' sheets", Object.entries(pr.sheets).map(([k, v]) => `${k}: ${v.join(", ") || "none"}`).join("\n") || "no PCs");
check("1. food-items.json: the Core ration and Waterskin are real compendium names", ["Rations, 1 day", "Waterskin"].every((n) => pr.named.find((x) => x.name === n)?.inPack),
  pr.named.map((x) => `${x.name}${x.inPack ? "" : " (not in a pack)"}`).join(", "));
check("1. no ration or waterskin in the packs or on the sheets that the list misses", !pr.unmatched.length, pr.unmatched.join(", "));
check("1. the system has the four effects", Object.values(pr.keys).every(Boolean), JSON.stringify(pr.keys));
check("1. each goes on and off by code", Object.values(pr.onoff).every((v) => v === true), `${pr.copy}: ${JSON.stringify(pr.onoff)}`);
info("1. the damage", "applied by food.js itself (1d10 rolled in the open, less Toughness Bonus, at least 1; Prone at 0): neither the system's script nor the > Damage: engine");

// a fresh sandbox: the copies remade from the real sheets
let said = await inPage(async () => window.__ft.SS({ action: "reset" }));
check("the sandbox reset to its stocked start before the checks", /Sandbox reset to the stocked start/.test(said), said.split("\n").slice(0, 2).join(" | "));
await inPage(setup);
const P = await inPage(prepare, { HORSE });
if (P.error) { console.log(`FAIL  ${P.error}`); process.exit(1); }
const [A, B, C] = P.copies, nm = (x) => x.name.replace(/\s*\(Tutorial\)\s*$/i, "");
info("prepared", `on ${P.hub.name}; copies ${P.copies.map((x) => x.name).join(", ")}; the stocked hireling ${P.hire?.name ?? "none"} off wages; ${P.horse.name}${P.notes.length ? `; ${P.notes.join("; ")}` : ""}`);
const look = (x) => inPage((id) => window.__ft.look(id), x.id);
const F = (a) => inPage(async (a) => window.__ft.F(a), a);
const DH = (a) => inPage(async (a) => window.__ft.DH(a), a);
const here = (xs) => inPage(async (ids) => globalThis.MalusFood.test.here(ids), xs.map((x) => x.id));
const stockOf = (x, food, water) => inPage(stock, { id: x.id, food, water, ration: P.ration, skin: P.skin });
const rollFor = (x, need, ok, sl) => inPage(roll, { id: x.id, need, ok, sl });
const all3 = [A, B, C].filter(Boolean);
let r, l, l2, since;

// 2. counting off: three days pass, nothing eaten
await here(all3);
for (const x of all3) await stockOf(x, 10, 1);
said = await F({ op: "status" });
check("2. status: not counted", /not counted/.test(said), said.split("\n")[0]);
said = await DH({ action: "pass", days: 3 });
l = await look(A);
check("2. counting off: pass 3 days eats nothing and says nothing of food", l.food === 10 && !/Food and water at dawn/.test(said) && l.strip === null, `food ${l.food}; strip ${l.strip}; ${said.split("\n")[0]}`);

// 3. counting on: one day's food off each sheet, each player's private line, the pass answer names it
await stockOf(B, 0, 1);
said = await F({ op: "on", why: "food test: left town" });
check("3. on: counted from now, every copy listed", /counted from now/.test(said) && all3.every((x) => said.includes(nm(x))), said.split("\n")[0]);
await inPage(sinceHack, { hours: 13 });
since = await inPage(() => Date.now() - 500);
said = await DH({ action: "pass", days: 1 });
l = await look(A); l2 = await look(B);
check("3. pass a day: one day's food off a copy's sheet (10 to 9)", l.food === 9, `food ${l.food}`);
check("3. the pass answer names it", /Food and water at dawn/.test(said) && new RegExp(`${nm(A)}: ate a day's food`).test(said), said.split("\n").find((x) => /Food and water/.test(x)) ?? said.split("\n")[0]);
check("3. no food on a sheet: a day without, no test yet", l2.st.noFood === 1 && !l2.st.wait.length, JSON.stringify(l2.st));
let ch = await inPage(chatSince, { since, alias: "Food and water" });
check("3. each player's private line was made (whispered)", ch.filter((c) => c.whisper > 0 && /^Dawn:/.test(c.text)).length >= 1, JSON.stringify(ch.slice(0, 3)));
check("3. the strip reads the days left", /^Food 9 days/.test(l.strip ?? ""), l.strip);

// 4. skip: the copy keeps its food and has a day without; 5. the second dawn without food opens a Challenging test
said = await F({ op: "skip", who: nm(A) });
check("4. skip: answered on the player's word", /goes without food today/.test(said), said);
said = await DH({ action: "pass", days: 1 });
l = await look(A); l2 = await look(B);
check("4. the skipped copy kept its food and has a day without", l.food === 9 && l.st.noFood === 1, `food ${l.food}, ${JSON.stringify(l.st)}`);
check("5. the second dawn without food opens an Endurance test at Challenging", l2.st.wait.some((w) => w.need === "food" && w.diff === "challenging"), JSON.stringify(l2.st.wait));
check("9. the pass answer says the test waits for the player", new RegExp(`${nm(B)}'s Endurance test is waiting`).test(said), said.split("\n").find((x) => /waiting/.test(x)) ?? said.slice(0, 300));
said = await DH({ action: "pass", days: 1 });
check("9. a second pass across a dawn is refused while it waits", /^Refused: .*still waits for its player/.test(said), said.slice(0, 300));
said = await DH({ action: "pass", hours: 2 });
check("9. a pass that stays before dawn is fine", !/^Refused/.test(said), said.split("\n")[0]);
r = await rollFor(B, "food", false, -2);
check("5. a failed test (as the player's window writes it): Starvation 1 on, S and T down 10", r.look.effects.includes("starvation1") && r.look.s === l2.s - 10 && r.look.t === l2.t - 10 && !r.look.st.wait.length,
  `${r.look.effects}; S ${l2.s}->${r.look.s}, T ${l2.t}->${r.look.t}`);
check("5. the public chat line says so", r.chat.some((c) => /weakens from hunger: Starvation 1/.test(c.text)), JSON.stringify(r.chat.slice(0, 3)));

// 9 and 5 again: only B counted; a pass of three days stops at the fourth dawn; Difficult; Starvation 2 and Wounds
await here([B]);
l = await look(A);
said = await DH({ action: "pass", days: 3 });
l2 = await look(B);
check("9. a pass of 3 days stops at the dawn the next test falls due, and says how much is left", /Stopped at dawn/.test(said) && /Still to pass: /.test(said), said.split("\n").filter((x) => /Stopped|Still/.test(x)).join(" | ") || said.slice(0, 300));
check("5. the fourth dawn's test is Difficult (-10)", l2.st.noFood === 4 && l2.st.wait.some((w) => w.need === "food" && w.diff === "difficult"), JSON.stringify(l2.st));
const l15 = await look(A);
check("15. an away player's copy is not counted (its food and state unchanged)", l15.food === l.food && JSON.stringify(l15.st) === JSON.stringify(l.st), `food ${l.food}->${l15.food}`);
said = await DH({ action: "due" });
check("16. the due lines name the no-healing rule for someone going without", new RegExp(`${nm(B)}.*without food \\(day 4\\): no natural healing`).test(said), said.split("\n").find((x) => x.includes(nm(B))) ?? said.slice(0, 300));
r = await rollFor(B, "food", false, -1);
const lost = l2.wounds - r.look.wounds, dmgLine = r.chat.find((c) => /weakens from hunger/.test(c.text))?.text ?? "";
const dmgN = Number(/(\d+) Wounds? lost/.exec(dmgLine)?.[1] ?? NaN), die = r.chat.find((c) => c.roll)?.total;
check("5. a second fail: Starvation 2+ in place of 1", r.look.effects.includes("starvation2") && !r.look.effects.includes("starvation1"), String(r.look.effects));
check("5. and 1d10 less Toughness Bonus Wounds, at least 1, rolled in the open", dmgN >= 1 && (lost === dmgN || r.look.wounds === 0) && (die == null || dmgN === Math.max(1, die - l2.tb)),
  `${dmgLine} | die ${die}, TB ${l2.tb}, wounds ${l2.wounds}->${r.look.wounds}`);
// 10. one day fed: the effects off, the counts back to nothing, the line says so
said = await F({ op: "fed", who: [nm(B)], why: "food test: a farmer's table" });
check("10. fed: answered", /Fed today/.test(said) && said.includes(nm(B)), said);
said = await DH({ action: "pass", days: 1 });
l2 = await look(B);
check("10. one day fed: every effect off, the counts back to nothing", !l2.effects.length && l2.st.noFood === 0 && l2.st.fails.food === 0 && l2.st.tests.food === 0, `${l2.effects}; ${JSON.stringify(l2.st)}`);
check("10. the line says so", /a full day of food and water: every penalty lifts/.test(said), said.split("\n").find((x) => x.includes(nm(B))) ?? said.slice(0, 300));

// 6. Stone Soup: one ration lasts two days; the test falls on the third day without
const S = C ?? B;
await here([S]);
await inPage(giveTalent, { id: S.id, soup: P.soup, on: true });
await stockOf(S, 1, 1);
const s6 = [];
for (let d = 1; d <= 5; d++) { await DH({ action: "pass", days: 1 }); s6.push(await look(S)); }
check("6. Stone Soup: one ration feeds two days", s6[0].food === 0 && s6[0].st.noFood === 0 && s6[1].st.noFood === 0, s6.slice(0, 2).map((x) => `food ${x.food}, half ${x.st.half}, no food ${x.st.noFood}`).join(" | "));
check("6. the test falls on the third day without food, not the second", !s6[3].st.wait.length && s6[3].st.noFood === 2 && s6[4].st.wait.some((w) => w.need === "food"),
  s6.map((x) => `${x.st.noFood}${x.st.wait.length ? "T" : ""}`).join(","));
await rollFor(S, "food", true, 1);
await F({ op: "fed", who: [nm(S)], why: "food test" });
await DH({ action: "pass", days: 1 });
await inPage(giveTalent, { id: S.id, soup: P.soup, on: false });

// 7. water: free is nothing; scarce, a waterskin lasts two days, then a test each day; 8. Very Hard from the fourth
await here([A]);
await stockOf(A, 20, 1);
said = await F({ op: "water", scarce: true, why: "food test: underground" });
check("7. water scarce: half a gallon a day each (a table rule)", /water scarce.*half a gallon a day each/.test(said), said);
said = await F({ op: "water", heat: true });
check("7. heat doubles it", /a gallon a day each.*doubled in the heat/.test(said), said);
said = await F({ op: "water", crew: true });
check("7. crew is the ship's gallon (doubled: 2)", /2 gallons a day each \(a crew's gallon\)/.test(said), said);
await F({ op: "water", heat: false, crew: false });
await F({ op: "fill" });
const w7 = [];
const wAt = async (ok) => { await DH({ action: "pass", days: 1 }); const x = await look(A); w7.push(x); const w = x.st.wait.find((y) => y.need === "water"); if (w && ok !== undefined) await rollFor(A, "water", ok, ok ? 1 : -2); return { x, w }; };
let d1 = await wAt(), d2 = await wAt();
check("7. a waterskin lasts two days (half a gallon each)", !d1.w && !d2.w && d1.x.st.noWater === 0 && d2.x.st.noWater === 0 && d2.x.st.skins === 0, w7.map((x) => `skins ${x.st.skins}`).join(", "));
let wl0 = await look(A);
const t1 = await wAt(false);
r = { look: await look(A) };
check("7. then a test each day: the first Challenging; a fail is Thirst 1 (-10 Int, WP, Fel)", t1.w?.diff === "challenging" && r.look.effects.includes("thirst1") && r.look.int === wl0.int - 10, `${JSON.stringify(t1.w)}; ${r.look.effects}; Int ${wl0.int}->${r.look.int}`);
wl0 = r.look;
const t2 = await wAt(false);
r = { look: await look(A) };
check("7. the second: Difficult; a fail is Thirst 2+ in place of 1, and Wounds", t2.w?.diff === "difficult" && r.look.effects.includes("thirst2") && !r.look.effects.includes("thirst1") && r.look.wounds < wl0.wounds,
  `${JSON.stringify(t2.w)}; ${r.look.effects}; wounds ${wl0.wounds}->${r.look.wounds}`);
const t3 = await wAt(true), t4 = await wAt(true), t5 = await wAt(true), t6 = await wAt(true);
check("8. the third Hard, then the fourth, fifth and sixth Very Hard (-30, the cap)", t3.w?.diff === "hard" && [t4, t5, t6].every((t) => t.w?.diff === "vhard"), [t3, t4, t5, t6].map((t) => t.w?.diff).join(", "));
await F({ op: "fill" });
said = await DH({ action: "pass", days: 1 });
l = await look(A);
check("10. water again with food: Thirst off, the counts back to nothing", !l.effects.length && l.st.noWater === 0 && l.st.fails.water === 0, `${l.effects}; ${JSON.stringify(l.st)}`);
await F({ op: "water", scarce: false, why: "food test: a stream" });

// 11. forage with +1 SL feeds two; fed for two copies: nothing comes off their sheets
said = await F({ op: "forage", kind: "forage", sl: 1 });
check("11. forage at +1 SL: feeds two", /feeds 2 people/.test(said), said);
const two = [A, B];
await here(two);
await stockOf(A, 5, 1); await stockOf(B, 5, 1);
said = await F({ op: "fed", who: two.map(nm), why: "food test: foraged" });
await DH({ action: "pass", days: 1 });
l = await look(A); l2 = await look(B);
check("11. fed: nothing came off their sheets at the next dawn", l.food === 5 && l2.food === 5, `${l.food}, ${l2.food}`);

// 12. a horse eats from its feeder's sheet with grazing off, and not with it on
await here([A]);
await stockOf(A, 6, 1);
said = await F({ op: "animal", who: P.horse.name, fed_by: nm(A) });
check("12. animal: counted, fed from the PC's sheet", /is counted, fed from/.test(said), said);
await F({ op: "grazing", on: false });
said = await DH({ action: "pass", days: 1 });
l = await look(A);
check("12. grazing off: the horse eats from its feeder's sheet (6 to 4)", l.food === 4 && /\(animal\): ate a day's food/.test(said), `food ${l.food}; ${said.split("\n").find((x) => /animal/.test(x)) ?? ""}`);
await F({ op: "grazing", on: true });
said = await DH({ action: "pass", days: 1 });
l = await look(A);
check("12. grazing on: it does not (4 to 3)", l.food === 3 && /\(animal\): grazed/.test(said), `food ${l.food}`);
await F({ op: "animal", who: P.horse.name, stop: true });

// 13. travel names who is short and by how much
await here(two);
await stockOf(A, 1, 1); await stockOf(B, 10, 1);
said = await DH({ action: "travel", stages: 2, days: 5 });
check("13. travel {stages: 2, days: 5} names who is short and by how much", new RegExp(`${nm(A)}[^\\n]* is short of food[^\\n]*has 1 day, needs 5 days`).test(said) && !new RegExp(`${nm(B)}[^\\n]* is short`).test(said),
  said.split("\n").filter((x) => /short|Food and water/.test(x)).join(" | ") || said.slice(0, 400));

// 14. a hand on the calendar: one day gives the lines in the digest; a jump of four days opens one folded test
await here([A]);
await stockOf(A, 10, 1);
const old14 = new Set(((await digest("tutorial")).digest ?? "").split("\n"));
const before14 = await look(A);
await inPage(async () => { await game.time.advance(86400); });
let line14 = null, d14 = null;
for (let i = 0; i < 40 && !line14; i++) { await sleep(1000); d14 = await digest("tutorial"); line14 = (d14?.digest ?? "").split("\n").find((x) => /Food and water at dawn/.test(x) && !old14.has(x)) ?? null; }
l = await look(A);
check("14. a hand moves the calendar a day: the food comes off and the line is in the sandbox digest", l.food === before14.food - 1 && !!line14, `food ${before14.food}->${l.food}; ${line14 ?? JSON.stringify(d14).slice(0, 300)}`);
await stockOf(A, 0, 1);
await inPage(async () => { await game.time.advance(4 * 86400); });
for (let i = 0; i < 40; i++) { await sleep(1000); l = await look(A); if (l.st.noFood >= 4) break; }
const fw = l.st.wait.find((w) => w.need === "food");
check("14. a jump of four days without food: one folded test (Difficult)", l.st.noFood === 4 && l.st.wait.length === 1 && fw?.folded === 1 && fw?.diff === "difficult", JSON.stringify(l.st));
if (fw) await rollFor(A, "food", true, 0);

// 12. a hireling eats from the employer's sheet; 9. its test is rolled by code in the open
if (P.hire) {
  await stockOf(A, 4, 1);
  said = await DH({ action: "wages", op: "employ", who: P.hire.name, employer: A.name, job: "porter", wage: "1 SS" });
  check("12. the stocked hireling employed again by a copy", !/^no |needs|must be/.test(said), said.split("\n")[0]);
  await F({ op: "fed", who: [nm(A)], why: "food test: the employer fed" });
  said = await DH({ action: "pass", days: 1 });
  l = await look(A);
  check("12. a hireling eats from the employer's sheet (4 to 3: the employer was fed)", l.food === 3 && /\(hireling\): ate a day's food from/.test(said), `food ${l.food}; ${said.split("\n").find((x) => /hireling/.test(x)) ?? ""}`);
  await stockOf(A, 0, 1);
  await F({ op: "fed", who: [nm(A)], why: "food test" });
  await DH({ action: "pass", days: 1 });
  await F({ op: "fed", who: [nm(A)], why: "food test" });
  await inPage((n) => globalThis.MalusFood.test.force([{ roll: 100 }]), null);
  since = await inPage(() => Date.now() - 500);
  said = await DH({ action: "pass", days: 1 });
  const hl = await inPage((id) => { const x = game.actors.get(id); return { st: globalThis.MalusFood.engine.norm(x?.getFlag("world", "malusFood")), eff: window.__ft.KEYS.filter((k) => x?.effects.some((e) => e.statuses?.has?.(k))) }; }, P.hire.actorId);
  ch = await inPage(chatSince, { since });
  check("9. a hireling's test is rolled by code in the open (forced 100: a fail, Starvation 1)", hl.eff.includes("starvation1") && !hl.st.wait.length && ch.some((c) => /weakens from hunger/.test(c.text)),
    `${JSON.stringify(hl)}; ${ch.map((c) => `${c.alias}: ${c.text}`).slice(0, 4).join(" | ")}`);
} else info("12, 9. a hireling", "skipped: the sandbox has no hireling on wages");

// 17. the strip and /food from a player's own login
l = await look(A);
info("17. the strip and /food", `the strip ${A.name} would show: "${l.strip}". The strip and /food on a player's own screen need a player login: try them at the table (the "Go hungry" line on the Sandbox test card)`);

// 18. clean up, then the campaign compared with the start
said = await F({ op: "off", why: "food test: done" });
check("off: no longer counted", /no longer counted/.test(said), said.split("\n")[0]);
const cl = await inPage(cleanup, { active: env0.active?.id ?? null, by: "food test" });
info("18. clean-up", cl.lines.join("\n"));
check("18. the sandbox reset ran and no copy keeps a food flag, the switches gone", cl.ok && !cl.left.length && !cl.sw, `${cl.reset.split("\n")[0]} | left: ${cl.left.join(", ")}`);
const snap1 = await inPage(snapCampaign);
check("18. the campaign date is as it was", snap1.campaignTime === snap0.campaignTime, `${snap0.campaignTime} -> ${snap1.campaignTime}`);
check("18. the campaign's food switches are as they were", snap1.camp === snap0.camp, `${snap0.camp} -> ${snap1.camp}`);
const changed = snap0.pcs.filter((p) => JSON.stringify(p) !== JSON.stringify(snap1.pcs.find((q) => q.name === p.name)));
check("18. the real PCs' sheets, food flags, effects and Wounds are as they were", !changed.length && snap1.pcs.length === snap0.pcs.length, changed.map((p) => p.name).join(", "));
const env1 = await inPage(setup);
check("18. the active scene is back", env1.active?.id === env0.active?.id, `${env0.active?.name} -> ${env1.active?.name}`);
await sleep(3000);
for (const mode of ["campaign", "tutorial"]) {
  const d = await digest(mode), before = new Set((heldText[mode] ?? "").split("\n"));
  const added = (d.digest ?? "").split("\n").filter((x) => x.trim() && !before.has(x));
  if (mode === "campaign") { check("18. the test added nothing to the campaign digest", !added.some((x) => /Food and water/.test(x)), added.join(" | ")); continue; }
  try { await post("/digest", { mode, clear: true }); info("18. the sandbox digest", `cleared after the reset; it held ${added.length} new line(s)`); } catch (e) { info("18. digest", String(e)); }
}
info("18. the Sandbox check macro", "run node dm-kit/build-test/sandbox/test-check.mjs next: its new food lines must be green");
console.log(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
