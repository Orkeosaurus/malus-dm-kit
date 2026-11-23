// Lights that burn down (issue #51, 2026-11-23): the real test in Foundry, for the PC step (the brief's checks 2 to 11).
// Brief: project-files/briefs/lights-burn.md ("How to check it worked", "In the PC step"). Check 1 is search-books.mjs.
//
//   node dm-kit/build-test/lights/test-lights.mjs             every check, then the clean-up (check 11)
//   node dm-kit/build-test/lights/test-lights.mjs --cleanup   only the clean-up: after a run that stopped part-way
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), nobody but GMs logged in,
// the push deployed (tools/deploy.ps1: scene-maker.js, dm-helper.js, sandbox.js; the module's lights.js is live through
// its link), the DM bridge running (Start Malus: POST /digest), the sandbox built. Run it from the clone's top folder:
// before it changes anything it backs the world up with tools/world-cli/pc.mjs backupWorld (World CLI's own copy).
// The burning runs on the table GM's window (its updateWorldTime and createToken hooks): if Dustin's Gamemaster window
// is open it must run the new lights.js (the PC step's reload-gm.mjs --if-stale sees to it); else the Claude login
// is the table GM.
// A dark throwaway scene stands in for the brief's "dark made place": a token's light is the same on any map.
// It makes three throwaway scenes, "zz Lights test" and "zz Lights test 2" (sandbox) and "zz Lights test camp"
// (campaign), and one actor "zz Lights Test Watchman" (the Core "Human", unchanged stat block), all flagged
// world.lightsTest. It gives the first two "(Tutorial)" copies the lights and oil the checks need (a made "Torch"
// trapping when no pack has one); the sandbox reset at the end remakes the copies from the real sheets. It moves the
// active scene for a while and puts it back. The clean-up takes the test's own tokens off its own scenes, then bins the
// scenes and the actor (Build bin); the real PCs, their tokens and the campaign date are compared with the start.
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed. dm-kit is a link to the DM's
// folder, so the one thing it takes from tools/ (the backup) is found from the folder it runs in, not from this file.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const CDP_PORT = 9333, FOUNDRY = "http://localhost:30000", BRIDGE = "http://127.0.0.1:30777";
const TMP = path.join(os.tmpdir(), "malus-lights-test"), BEFORE = path.join(TMP, "before.json");
const CLEANUP_ONLY = process.argv.includes("--cleanup");
const T1 = "zz Lights test", T2 = "zz Lights test 2", TC = "zz Lights test camp", NPC = "zz Lights Test Watchman";
const H = 3600, M = 60;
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
const check = (name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${String(detail).replace(/\n/g, " | ")})` : ""}`); };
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
  const byName = (n) => game.scenes.find((s) => s.name === n && !s.getFlag("world", "buildBin")) ?? null;
  const copies = () => game.actors.filter((x) => x.getFlag("world", "tutorialCopy") && x.getFlag("world", "tutorialOf")
    && x.getFlag("world", "tutorialOf") !== x.id).sort((a, b) => a.name.localeCompare(b.name));
  window.__lt = {
    run, byName, copies, sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    noCopy: (s) => String(s ?? "").replace(/\s*\(Tutorial\)\s*$/i, "").trim(),
    SM: (a) => run("Scene Maker", { space: "sandbox", action: "light", ...a }),
    SMc: (a) => run("Scene Maker", { space: "campaign", action: "light", ...a }),
    DH: (a) => run("DM Helper", { space: "sandbox", ...a }),
    SS: (a) => run("Sandbox setup", a),
  };
  const tg = game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM;
  return { ready: game.ready, gm: game.user.isGM, user: game.user.name,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name), tableGM: tg?.name ?? null,
    lights: globalThis.MalusLights?.build ?? null, space: !!globalThis.MalusSpace, view: !!globalThis.MalusView?.tableViews,
    watch: !!globalThis.DMHelperWatch?.say, jumping: !!globalThis.MalusSpace?.jumping,
    active: game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name, space: globalThis.MalusSpace?.activeSpace?.() ?? null } : null,
    copies: copies().map((x) => x.name), sandbox: !!game.journal.getName("DM Helper (Sandbox)") };
}
async function deployed() {
  const get = async (u) => { try { const r = await fetch(`${u}?t=${Date.now()}`, { cache: "no-store" }); return r.ok ? await r.text() : ""; } catch { return ""; } };
  const w = `worlds/${game.world.id}/dm-helper`;
  const [sm, dh, sb, lt] = await Promise.all([get(`${w}/scene-maker.js`), get(`${w}/dm-helper.js`), get(`${w}/sandbox.js`), get("modules/malus-narrator/lights.js")]);
  return { sceneMaker: sm.includes("MalusLights"), dmHelper: dh.includes("litThrough"), sandbox: sb.includes("malusLight"), module: lt.includes("lights 2026-11-23") };
}

// the campaign as it stands: what nothing in this test may change
function snapCampaign() {
  const h = (s) => { let x = 0; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return x; };
  const sb = (x) => ["sandbox", "tutorialNPC", "tutorialCopy"].some((k) => x.getFlag?.("world", k));
  const parked = game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked") ?? null;
  const campScenes = game.scenes.filter((s) => !s.getFlag("world", "tutorial") && !s.getFlag("world", "lightsTest"));
  const pcs = game.actors.filter((x) => x.type === "character" && !sb(x)).map((x) => ({
    name: x.name, items: h(JSON.stringify(x.items.map((i) => i.toObject()))), light: JSON.stringify(x.getFlag("world", "malusLight") ?? null),
    tokens: h(JSON.stringify(campScenes.flatMap((s) => s.tokens.filter((t) => t.actorId === x.id).map((t) => [s.id, t.id, t.light?.toObject?.() ?? t.light])))) }));
  const space = globalThis.MalusSpace?.activeSpace?.() ?? "campaign";
  return { campaignTime: parked ? Number(parked.t) : space === "campaign" ? game.time.worldTime : null, pcs };
}

async function prepare(a) {
  const L = window.__lt, E = globalThis.MalusLights.engine, notes = [];
  const scene = async (name, sandbox) => L.byName(name) ?? Scene.create({ name, width: 3000, height: 2000, padding: 0, navigation: false,
    tokenVision: true, grid: { type: CONST.GRID_TYPES.GRIDLESS, size: 100, distance: 2, units: "yd" },
    environment: { darknessLevel: 1, globalLight: { enabled: false } },
    flags: { world: sandbox ? { lightsTest: true, tutorial: true } : { lightsTest: true } } });
  const s1 = await scene(a.T1, true), s2 = await scene(a.T2, true), sc = await scene(a.TC, false);
  const [A, B] = L.copies();
  if (!A) return { error: "no (Tutorial) copy: build the sandbox first (Sandbox setup, build)" };

  // the sheets the checks need: A a lantern, two Lamp Oil and a torch; B a lantern and no oil; neither a candle
  const core = game.packs.get("wfrp4e-core.items"), idx = core ? await core.getIndex() : [];
  const fromPack = async (name) => {
    const e = idx.find((i) => i.name.toLowerCase() === name.toLowerCase());
    if (e) { const d = (await core.getDocument(e._id)).toObject(); delete d._id; return d; }
    for (const p of game.packs.filter((p) => p.documentName === "Item" && /^wfrp4e/.test(p.metadata.packageName ?? ""))) {
      const f = (await p.getIndex()).find((i) => i.name.toLowerCase() === name.toLowerCase() && i.type === "trapping");
      if (f) { const d = (await p.getDocument(f._id)).toObject(); delete d._id; notes.push(`${name} from ${p.collection}`); return d; }
    }
    notes.push(`${name}: no pack item, a made trapping`);
    return { name, type: "trapping", system: { quantity: { value: 1 } } };
  };
  const NAMES = { lantern: "Lantern", "lamp oil": "Lamp Oil", torch: "Torch", candle: "Candle" };
  const stock = async (x, want) => {
    for (const [k, n] of Object.entries(want)) {
      const have = x.items.filter((i) => E.itemKind(i.name) === k);
      if (have.length) { await x.updateEmbeddedDocuments("Item", have.map((i, j) => ({ _id: i.id, "system.quantity.value": j === 0 ? n : 0 }))); continue; }
      if (n <= 0) continue;
      const d = await fromPack(NAMES[k]);
      d.system = { ...(d.system ?? {}), quantity: { ...(d.system?.quantity ?? {}), value: n } };
      await x.createEmbeddedDocuments("Item", [d]);
    }
    if (x.getFlag("world", "malusLight")) await x.unsetFlag("world", "malusLight");
  };
  await stock(A, { lantern: 1, "lamp oil": 2, torch: 1, candle: 0 });
  if (B) await stock(B, { lantern: 1, "lamp oil": 0, candle: 0 });

  const place = async (s, x, px, py) => {
    const t = s.tokens.find((k) => k.actorId === x.id);
    if (t) { await t.update({ x: px, y: py, light: E.DARK }); return t.id; }
    const td = await x.getTokenDocument({ x: px, y: py, hidden: false, light: E.DARK }, { parent: s });
    return (await s.createEmbeddedDocuments("Token", [td.toObject()]))[0].id;
  };
  const tA1 = await place(s1, A, 1000, 900), tB1 = B ? await place(s1, B, 1400, 900) : null;
  const gone = s2.tokens.filter((t) => t.actorId === A.id).map((t) => t.id);       // check 7 puts A on map 2 itself
  if (gone.length) await s2.deleteEmbeddedDocuments("Token", gone);

  // the campaign-side NPC (check 9): the Core "Human", unchanged, an unlinked token
  let npc = game.actors.find((x) => x.getFlag("world", "lightsTest") && x.name === a.NPC && !x.getFlag("world", "buildBin"));
  if (!npc) {
    const pack = game.packs.get("wfrp4e-core.actors");
    const e = (await pack.getIndex()).find((i) => i.name === "Human");
    const src = (await pack.getDocument(e._id)).toObject();
    delete src._id;
    src.name = a.NPC;
    src.prototypeToken = { ...(src.prototypeToken ?? {}), name: a.NPC, actorLink: false };
    src.flags = { ...(src.flags ?? {}), world: { ...(src.flags?.world ?? {}), lightsTest: true } };
    npc = await Actor.create(src);
  }
  let nt = sc.tokens.find((t) => t.actorId === npc.id);
  if (!nt) {
    const td = await npc.getTokenDocument({ x: 1000, y: 900, hidden: false }, { parent: sc });
    nt = (await sc.createEmbeddedDocuments("Token", [td.toObject()]))[0];
  }
  if (nt.getFlag("world", "malusLight")) await nt.unsetFlag("world", "malusLight");
  await nt.update({ light: E.DARK });

  const kept = await L.run("Scene Maker", { space: "sandbox", action: "rebuild", scene: a.T2, keep: true, why: "lights test: check 10" });
  const read = (x) => Object.fromEntries(["lantern", "lamp oil", "torch", "candle"].map((k) => [k, x.items.filter((i) => E.itemKind(i.name) === k)
    .reduce((n, i) => n + Number(i.system?.quantity?.value ?? 0), 0)]));
  return { s1: s1.id, s2: s2.id, sc: sc.id, A: { id: A.id, name: L.noCopy(A.name), token: tA1, items: read(A) },
    B: B ? { id: B.id, name: L.noCopy(B.name), token: tB1, items: read(B) } : null, npc: { id: npc.id, token: nt.id }, kept: kept.split("\n")[0], notes };
}

// make a scene the active one and wait out the date switch between the spaces (space.js marks it for 30 s)
async function activate({ id }) {
  const s = game.scenes.get(id), L = window.__lt;
  if (!s) return { error: `no scene ${id}` };
  const was = globalThis.MalusSpace.activeSpace();
  if (!s.active) await s.activate();
  await L.sleep(1500);
  for (let i = 0; i < 150 && (globalThis.MalusSpace.jumping || game.scenes.active?.id !== s.id); i++) await L.sleep(500);
  const parked = !!game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked");
  return { name: s.name, active: game.scenes.active?.id === s.id, was, now: globalThis.MalusSpace.activeSpace(), jumping: globalThis.MalusSpace.jumping, parked, t: game.time.worldTime };
}

// a carrier as it stands: its state, time left, the light on each of its tokens, its sheet, the map's "Lights:" line
function read({ actor, token, scene }) {
  const L = window.__lt, E = globalThis.MalusLights.engine, now = game.time.worldTime;
  const x = actor ? game.actors.get(actor) : null;
  let st = null, toks = [];
  if (x) {
    st = x.getFlag("world", "malusLight") ?? null;
    for (const s of game.scenes) for (const t of s.tokens) if (t.actorLink && t.actorId === x.id) toks.push({ scene: s.name, id: t.id, t });
  } else {
    const s = game.scenes.get(scene), t = s?.tokens.get(token);
    st = t?.getFlag("world", "malusLight") ?? null;
    if (t) toks.push({ scene: s.name, id: t.id, t });
  }
  const lit = st?.lit ? E.norm(st).lit : null;
  const items = x ? Object.fromEntries(["lantern", "lamp oil", "torch", "candle"].map((k) => [k, x.items.filter((i) => E.itemKind(i.name) === k)
    .reduce((n, i) => n + Number(i.system?.quantity?.value ?? 0), 0)])) : null;
  const light = (t) => ({ dim: Number(t.light?.dim ?? 0), bright: Number(t.light?.bright ?? 0), angle: Number(t.light?.angle ?? 360), anim: t.light?.animation?.type ?? null });
  const sc = scene ? game.scenes.get(scene) : null;
  return { st, left: lit ? E.timeLeft(lit, now) : null, end: lit ? E.endOf(lit) : null, source: lit?.source ?? null, now, items,
    tokens: toks.map(({ scene, id, t }) => ({ scene, id, ...light(t) })), line: sc ? E.lightsLine(globalThis.MalusLights.onScene(sc)) : null };
}
function views() { try { return globalThis.MalusView.tableViews(); } catch (e) { return { error: String(e) }; } }
function chatSince({ since }) {
  return game.messages.contents.filter((m) => (m.timestamp ?? 0) > since && m.speaker?.alias === "Lights")
    .map((m) => ({ text: String(m.content ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), machine: !!m.flags?.["malus-narrator"]?.machine }));
}
function downs({ scene }) {
  const s = game.scenes.get(scene), E = globalThis.MalusLights.engine, now = game.time.worldTime;
  return (s?.lights ?? []).filter((l) => l.getFlag("world", "malusLight")?.down).map((l) => {
    const st = l.getFlag("world", "malusLight"), lit = st.lit ? E.norm(st).lit : null;
    return { id: l.id, x: l.x, y: l.y, gone: !!st.gone, hidden: !!l.hidden, dim: Number(l.config?.dim ?? 0), left: lit ? E.timeLeft(lit, now) : null, by: st.down?.by ?? null };
  });
}
async function moveToken({ scene, id, x, y }) { const t = game.scenes.get(scene)?.tokens.get(id); if (!t) return false; await t.update({ x, y }); return true; }
async function newToken({ scene, actor, x, y }) {
  const s = game.scenes.get(scene), a = game.actors.get(actor);
  const td = await a.getTokenDocument({ x, y, hidden: false }, { parent: s });
  return (await s.createEmbeddedDocuments("Token", [td.toObject()]))[0].id;
}

// check 11: every test light out, the test's own tokens off its own scenes, the scenes and the actor binned,
// the sandbox reset (the copies remade from the real sheets), the active scene back
async function cleanup({ active, by }) {
  const L = window.__lt, E = globalThis.MalusLights?.engine, out = [];
  const test = game.scenes.filter((s) => s.getFlag("world", "lightsTest") && !s.getFlag("world", "buildBin"));
  const want = active ? game.scenes.get(active) : null;
  if (want && !want.getFlag("world", "lightsTest") && game.scenes.active?.id !== want.id) {
    await want.activate(); await L.sleep(1500);
    for (let i = 0; i < 150 && globalThis.MalusSpace?.jumping; i++) await L.sleep(500);
    out.push(`active scene back to "${want.name}"`);
  } else if (test.some((s) => s.active)) out.push("the active scene is a test scene and the start's is gone: activate one by hand");
  const dark = E ? E.DARK : { dim: 0, bright: 0 };
  for (const x of L.copies()) {
    if (!x.getFlag("world", "malusLight")) continue;
    await x.unsetFlag("world", "malusLight");
    for (const s of game.scenes) {
      const ups = s.tokens.filter((t) => t.actorLink && t.actorId === x.id && Number(t.light?.dim) > 0).map((t) => ({ _id: t.id, light: dark }));
      if (ups.length) await s.updateEmbeddedDocuments("Token", ups);
    }
    out.push(`${L.noCopy(x.name)}'s light state cleared`);
  }
  const BIN = "Build bin", at = new Date().toISOString().slice(0, 10);
  const folder = async (type) => game.folders.find((f) => f.type === type && f.name === BIN) ?? await Folder.create({ name: BIN, type });
  for (const s of test) {
    if (s.active) continue;
    const own = s.tokens.map((t) => t.id);           // the test's own tokens on its own scene: no copy token stays in the bin
    if (own.length) await s.deleteEmbeddedDocuments("Token", own);
    await s.update({ name: `(bin) ${s.name}`, folder: (await folder("Scene")).id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by, at } });
    out.push(`binned scene "${s.name}"${own.length ? ` (its ${own.length} test token(s) taken off first)` : ""}`);
  }
  for (const x of game.actors.filter((x) => x.getFlag("world", "lightsTest") && !x.getFlag("world", "buildBin"))) {
    await x.update({ name: `(bin) ${x.name}`, folder: (await folder("Actor")).id, "flags.world.buildBin": { name: x.name, folder: x.folder?.id ?? null, by, at } });
    out.push(`binned actor "${x.name}"`);
  }
  const reset = await L.SS({ action: "reset" });
  out.push(`sandbox reset: ${reset.split("\n")[0]}`);
  return { lines: out, reset, ok: /Sandbox reset to the stocked start/.test(reset) };
}

// ---------- the run ----------
page = await findGamePage();
if (!page) { console.log("FAIL  the hidden Claude login is not in the world (Edge on port 9333)"); process.exit(1); }
let env0;
{                                                     // the module's new lights.js arrives with a reload of this page
  await cdp(page, "Page.reload", { ignoreCache: true });
  let env = { ready: false };
  for (let i = 0; i < 90; i++) {
    await sleep(1000);
    page = await findGamePage();
    if (!page) continue;
    try { env = await inPage(setup); if (env.ready && env.lights && env.space) break; } catch (e) { /* loading */ }
  }
  await sleep(6000);                                  // space.js's load check runs 4 s after it starts
  env0 = await inPage(setup);
}
check("the Claude login is a GM in the world with the Malus Narrator's lights", env0.ready && env0.gm && !!env0.lights && env0.space && env0.view && env0.watch,
  JSON.stringify(env0));
if (!env0.lights) process.exit(1);
if (env0.players?.length) { console.log(`FAIL  players are logged in (${env0.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
info("table GM (the burning runs in its window)", env0.tableGM === "Claude" ? "the Claude login" : `${env0.tableGM}'s window (it runs the module files it loaded: checks 7 and 8 say if they are old)`);
const dep = await inPage(deployed);
check("deployed: scene-maker.js calls MalusLights, dm-helper.js has litThrough, sandbox.js drops a copy's light, the module's lights.js",
  dep.sceneMaker && dep.dmHelper && dep.sandbox && dep.module, JSON.stringify(dep));

try {
  const pcm = path.join(process.cwd(), "tools", "world-cli", "pc.mjs");
  if (!fs.existsSync(pcm)) throw new Error("run this from the clone's top folder (tools/world-cli/pc.mjs not found)");
  const bk = (await import(pathToFileURL(pcm).href)).backupWorld();
  check("world backed up before the test changes anything", !!bk?.path, `${bk?.path} (${bk?.files} files${bk?.skipped?.length ? `, ${bk.skipped.length} skipped` : ""})`);
} catch (e) { console.log(`FAIL  world backup: ${e.message}`); process.exit(1); }

if (CLEANUP_ONLY) {
  const b = fs.existsSync(BEFORE) ? JSON.parse(fs.readFileSync(BEFORE, "utf8")) : null;
  const r = await inPage(cleanup, { active: b?.active ?? null, by: "lights test" });
  info("clean-up", r.lines.join("\n"));
  check("the sandbox reset ran", r.ok, r.reset.split("\n").slice(0, 3).join(" | "));
  process.exit(failed ? 1 : 0);
}
if (!env0.sandbox || !env0.copies.length) { console.log("FAIL  no sandbox or no (Tutorial) copies: build the sandbox first (Sandbox setup, build)"); process.exit(1); }

const held = {}, heldText = {};
for (const m of ["campaign", "tutorial"]) { const d = await digest(m); held[m] = d.events ?? null; heldText[m] = d.digest ?? ""; }
const snap0 = await inPage(snapCampaign);
fs.mkdirSync(TMP, { recursive: true });
fs.writeFileSync(BEFORE, JSON.stringify({ at: new Date().toISOString(), active: env0.active?.id ?? null, snap: snap0, held }, null, 1));
info("start", `active scene "${env0.active?.name}" (${env0.active?.space}); campaign time ${snap0.campaignTime}; digests hold ${held.campaign} (campaign), ${held.tutorial} (sandbox) events`);

const P = await inPage(prepare, { T1, T2, TC, NPC });
if (P.error) { console.log(`FAIL  ${P.error}`); process.exit(1); }
const A = P.A, B = P.B;
info("prepared", `${A.name}'s copy: ${JSON.stringify(A.items)}; ${B ? `${B.name}'s copy: ${JSON.stringify(B.items)}` : "no second copy (check 6's second half is skipped)"}; ${P.kept}${P.notes.length ? `; ${P.notes.join("; ")}` : ""}`);
const yd = (r, scene) => r.tokens.filter((t) => !scene || t.scene === scene).map((t) => t.dim);
let r, said, since;

// 9, first half: a campaign-side token's lantern, lit on the campaign's clock (the second half comes at the end)
let act = await inPage(activate, { id: P.sc });
check("9. the campaign test map is active and the clock is the campaign's", act.active && act.now === "campaign" && !act.jumping, JSON.stringify(act));
said = await inPage(async (a) => window.__lt.SMc(a), { place: TC, who: NPC, source: "lantern" });
const npc0 = await inPage(read, { token: P.npc.token, scene: P.sc });
check("9. an NPC's lantern is lit without a sheet (given in the story), 20 yards, 4 hours", /given in the story/.test(said) && npc0.left === 4 * H && yd(npc0)[0] === 20, `${said} | ${npc0.left} s, ${yd(npc0)}`);

// into the sandbox
act = await inPage(activate, { id: P.s1 });
check("the sandbox test map is active, the clock is the sandbox's, the campaign date parked", act.active && act.now === "sandbox" && act.parked && !act.jumping, JSON.stringify(act));

// 2. a lantern never lit: its first fill (decision 8), the chat line, 20 yards
since = Date.now() - 1000;
said = await inPage(async (a) => window.__lt.SM(a), { place: T1, who: A.name, source: "lantern" });
r = await inPage(read, { actor: A.id, scene: P.s1 });
let chat = await inPage(chatSince, { since });
check("2. a lantern lit on a copy's sheet: 4 hours of oil, its first fill", /first fill/.test(said) && r.left === 4 * H && r.source === "lantern", said);
check("2. the first fill takes no Lamp Oil (decision 8): two still on the sheet", r.items["lamp oil"] === 2, JSON.stringify(r.items));
check("2. the players' chat line shows, as a machine line", chat.some((c) => c.machine && c.text.includes(A.name) && /lantern/.test(c.text)), JSON.stringify(chat));
check("2. the token lights 20 yards", yd(r, T1)[0] === 20, JSON.stringify(r.tokens));
check("2. the DM's Lights line names it", new RegExp(`${A.name} lantern 4 h`).test(r.line ?? ""), r.line);

// 3. pass 3 h 50 min: low
said = await inPage(async (a) => window.__lt.DH(a), { action: "pass", hours: 3, minutes: 50 });
r = await inPage(read, { actor: A.id, scene: P.s1 });
check("3. pass 3 h 50 min: the answer says the lantern began to gutter", new RegExp(`${A.name}'s lantern began to gutter`).test(said), said);
check("3. the first line names the light lit through it", /Lit through this: .*lantern/.test(said.split("\n")[0]), said.split("\n")[0]);
const tok3 = r.tokens.find((t) => t.scene === T1);
check("3. the token's light is the guttering one (15 yards, Foundry's flame flicker)", tok3?.dim === 15 && tok3?.anim === "flame", JSON.stringify(tok3));
let v = await inPage(views);
check("3. the In view block of that PC ends with its Lights line", /- Lights: .*lantern 10 min, low/.test(v?.[A.name] ?? ""), (v?.[A.name] ?? JSON.stringify(v)).split("\n").slice(-2).join(" | "));

// 4. pass 20 min: out
said = await inPage(async (a) => window.__lt.DH(a), { action: "pass", minutes: 20 });
r = await inPage(read, { actor: A.id, scene: P.s1 });
check("4. pass 20 min: the answer says when it ran dry", new RegExp(`${A.name}'s lantern ran dry at \\d\\d:\\d\\d, 10 min before now`).test(said), said);
check("4. the token is dark", r.tokens.every((t) => t.dim === 0) && r.left === null, JSON.stringify(r.tokens));
v = await inPage(views);
check("4. no Lights line in the In view block now", !!v?.[A.name] && !/Lights:/.test(v[A.name]), (v?.[A.name] ?? JSON.stringify(v)).split("\n").slice(-1)[0]);
info("4. what the player's own screen shows", "the In view block from a player's screen (what fell into the dark) needs a player login: try it at the table, or with Dustin's Player login");

// 5. refill, turn low, pass 7 h: still lit; low after 7 h 45 min; out at 8 hours
since = Date.now() - 1000;
said = await inPage(async (a) => window.__lt.SM(a), { place: T1, who: A.name, refill: true, source: "lantern" });
r = await inPage(read, { actor: A.id, scene: P.s1 });
chat = await inPage(chatSince, { since });
check("5. refill: 4 hours of oil, one Lamp Oil off the sheet, one left", /refilled: 4 h of oil/.test(said) && r.items["lamp oil"] === 1, `${said} | ${JSON.stringify(r.items)}`);
check("5. the refill's chat line shows", chat.some((c) => /refills a lantern/.test(c.text)), JSON.stringify(chat));
said = await inPage(async (a) => window.__lt.SM(a), { place: T1, who: A.name, source: "lantern", low: true });
r = await inPage(read, { actor: A.id, scene: P.s1 });
check("5. lit again, turned low: 8 hours at 10 yards", r.left === 8 * H && yd(r, T1)[0] === 10 && /turned low/.test(said), `${said} | ${r.left} s, ${yd(r, T1)}`);
said = await inPage(async (a) => window.__lt.DH(a), { action: "pass", hours: 7 });
r = await inPage(read, { actor: A.id, scene: P.s1 });
check("5. pass 7 h: still lit, nothing said of it, 1 hour left", !/gutter|ran dry/.test(said) && r.left === 1 * H && yd(r, T1)[0] === 10, `${said.split("\n")[0]} | ${r.left} s`);
said = await inPage(async (a) => window.__lt.DH(a), { action: "pass", minutes: 45 });
r = await inPage(read, { actor: A.id, scene: P.s1 });
check("5. pass 45 min (7 h 45 min in): low", new RegExp(`${A.name}'s lantern began to gutter`).test(said) && r.tokens.find((t) => t.scene === T1)?.anim === "flame", said);
said = await inPage(async (a) => window.__lt.DH(a), { action: "pass", minutes: 15 });
r = await inPage(read, { actor: A.id, scene: P.s1 });
check("5. pass 15 min (8 hours in): out, the token dark", new RegExp(`${A.name}'s lantern ran dry`).test(said) && r.tokens.every((t) => t.dim === 0), said);

// 6. no candle on the sheet: refused; a lantern and no oil: lit once, refused a refill
said = await inPage(async (a) => window.__lt.SM(a), { place: T1, who: A.name, source: "candle" });
r = await inPage(read, { actor: A.id, scene: P.s1 });
check("6. a candle with none on the sheet is refused with a plain line", /^Refused: .*sheet holds no candle/m.test(said) && r.left === null, said);
if (B) {
  said = await inPage(async (a) => window.__lt.SM(a), { place: T1, who: B.name, source: "lantern" });
  check("6. a lantern and no Lamp Oil: lit once, its first fill", /first fill/.test(said), said);
  await inPage(async (a) => window.__lt.DH(a), { action: "pass", hours: 1 });
  said = await inPage(async (a) => window.__lt.SM(a), { place: T1, who: B.name, refill: true, source: "lantern" });
  check("6. its refill is refused: no Lamp Oil", /Refused: .*no Lamp Oil/.test(said), said);
  said = await inPage(async (a) => window.__lt.SM(a), { place: T1, who: B.name, source: "none" });
  r = await inPage(read, { actor: B.id, scene: P.s1 });
  check("6. put out: it keeps its oil (3 hours), the token dark", /is out: 3 h of oil/.test(said) && r.st?.left?.lantern === 3 * H && r.tokens.every((t) => t.dim === 0), said);
} else info("6. second half", "skipped: only one (Tutorial) copy");

// 7. the party moves to another map: the lit lantern is on the new token, its time unchanged
said = await inPage(async (a) => window.__lt.SM(a), { place: T1, who: A.name, source: "lantern" });
const r7 = await inPage(read, { actor: A.id, scene: P.s1 });
check("7. a dry lantern with Lamp Oil on the sheet: filled and lit, the last Lamp Oil gone", /fills and lights a lantern/.test(said) && r7.items["lamp oil"] === 0 && r7.left === 4 * H, `${said} | ${JSON.stringify(r7.items)}`);
const tA2 = await inPage(newToken, { scene: P.s2, actor: A.id, x: 600, y: 900 });
let w7 = null;
for (let i = 0; i < 20; i++) { await sleep(500); w7 = await inPage(read, { actor: A.id, scene: P.s2 }); if (w7.tokens.find((t) => t.id === tA2)?.dim === 20) break; }
const t7 = w7.tokens.find((t) => t.id === tA2);
check("7. the new token on the other map carries the light (the table GM's window lit it)", t7?.dim === 20,
  t7?.dim === 20 ? JSON.stringify(t7) : `${JSON.stringify(w7.tokens)}${env0.tableGM !== "Claude" ? ` | ${env0.tableGM}'s window is the table GM: ` +
    `if it runs old module files, run node dm-kit/build-test/reload-gm/reload-gm.mjs, then this test again` : ""}`);
check("7. its time unchanged", w7.end === r7.end && w7.tokens.find((t) => t.scene === T1)?.dim === 20, `end ${r7.end} -> ${w7.end}`);

// 8. a hand on the calendar past the light's end: the line is in the next digest. Every run resets the sandbox to the
// same date and the digest keeps one of each line, so the hand moves a few minutes more each run ("N min before now"
// is this run's own) and a line held before the test never counts (the PC step, 2026-11-23: an old line matched
// before the table GM's window had settled).
const late8 = 10 + 1 + (Math.floor(Date.now() / 60000) % 40);
await inPage(async (s) => { await game.time.advance(s); }, 4 * H + late8 * M);
const want8 = new RegExp(`${A.name}'s lantern ran dry at \\d\\d:\\d\\d, ${late8} min before now`), old8 = new Set((heldText.tutorial ?? "").split("\n"));
let d8 = null, line8 = null;
for (let i = 0; i < 40 && !line8; i++) { await sleep(1000); d8 = await digest("tutorial"); line8 = (d8?.digest ?? "").split("\n").find((l) => want8.test(l) && !old8.has(l)) ?? null; }
check("8. the hand-moved clock: the lantern's line is in the sandbox digest", !!line8, line8 ?? JSON.stringify(d8).slice(0, 400));
for (let i = 0; i < 20; i++) { r = await inPage(read, { actor: A.id, scene: P.s1 }); if (r.tokens.every((t) => t.dim === 0) && r.left === null) break; await sleep(500); }
check("8. and the token is dark (the table GM's window put it out)", r.tokens.every((t) => t.dim === 0) && r.left === null,
  r.tokens.filter((t) => t.dim > 0).map((t) => `${t.scene} dim ${t.dim}`).join("; ") || `left ${r.left}`);

// 10. set a lit torch down, walk away, pass 30 min, rebuild, pick it up, pass an hour
said = await inPage(async (a) => window.__lt.SM(a), { place: T2, who: A.name, source: "torch" });
r = await inPage(read, { actor: A.id, scene: P.s2 });
check("10. a torch lit: 1 hour (a table rule), 20 yards (the Dwarf Bundle), the Torch off the sheet", /lights a torch: 1 h/.test(said) && /table rule/.test(said) && /Dwarf Bundle/.test(said) && r.items.torch === 0 && yd(r, T2)[0] === 20, `${said} | ${JSON.stringify(r.items)}`);
said = await inPage(async (a) => window.__lt.SM(a), { place: T2, who: A.name, down: true });
const downId = /\[([A-Za-z0-9]{16})\]/.exec(said)?.[1];
let dl = await inPage(downs, { scene: P.s2 });
r = await inPage(read, { actor: A.id, scene: P.s2 });
check("10. set down: a light where it lies (20 yards), the token dark", !!downId && dl.some((l) => l.id === downId && l.dim === 20 && !l.hidden) && r.tokens.every((t) => t.dim === 0), `${said} | ${JSON.stringify(dl)}`);
await inPage(moveToken, { scene: P.s2, id: tA2, x: 1800, y: 900 });
said = await inPage(async (a) => window.__lt.DH(a), { action: "pass", minutes: 30 });
dl = await inPage(downs, { scene: P.s2 });
let one = dl.find((l) => l.id === downId);
check("10. pass 30 min: the torch still lights its spot, 30 min left", one && one.dim === 20 && one.left === 30 * M, JSON.stringify(one));
said = await inPage(async (a) => window.__lt.run("Scene Maker", a), { space: "sandbox", action: "rebuild", scene: T2, why: "lights test: check 10" });
dl = await inPage(downs, { scene: P.s2 });
one = dl.find((l) => !l.gone);
check("10. rebuild the map: the torch is still there", !!one && one.dim === 20 && one.left === 30 * M, `${said.split("\n")[0]} | ${JSON.stringify(dl)}`);
await inPage(moveToken, { scene: P.s2, id: tA2, x: (one?.x ?? 1000) - 50, y: (one?.y ?? 900) - 50 });
said = await inPage(async (a) => window.__lt.SM(a), { place: T2, who: A.name, pick: true });
r = await inPage(read, { actor: A.id, scene: P.s2 });
dl = await inPage(downs, { scene: P.s2 });
check("10. picked up: the token carries it with the time it has left", r.source === "torch" && r.left === 30 * M && yd(r, T2)[0] === 20 && dl.every((l) => l.gone || l.hidden), `${said} | ${r.left} s | ${JSON.stringify(dl)}`);
said = await inPage(async (a) => window.__lt.DH(a), { action: "pass", hours: 1 });
r = await inPage(read, { actor: A.id, scene: P.s2 });
check("10. pass an hour: the first line names the torch lit through it", new RegExp(`Lit through this: ${A.name}'s torch`).test(said.split("\n")[0]), said.split("\n")[0]);
check("10. and the torch burnt out, the token dark", new RegExp(`${A.name}'s torch burnt out`).test(said) && r.tokens.every((t) => t.dim === 0), said);

// 9, second half: the NPC's campaign lantern across the switch, and a sandbox copy's lantern the other way round
let b0 = null;
if (B) {
  said = await inPage(async (a) => window.__lt.SM(a), { place: T1, who: B.name, source: "lantern" });
  b0 = await inPage(read, { actor: B.id, scene: P.s1 });
  check("9. a sandbox copy's lantern lit again before the switch: the 3 hours left in it", /lights the lantern again: 3 h left/.test(said) && b0.left === 3 * H, said);
}
const npcMid = await inPage(read, { token: P.npc.token, scene: P.sc });
check("9. while the sandbox clock ran, the campaign light was left alone", JSON.stringify(npcMid.st) === JSON.stringify(npc0.st) && yd(npcMid)[0] === 20, JSON.stringify(npcMid.st?.lit));
act = await inPage(activate, { id: P.sc });
const npc1 = await inPage(read, { token: P.npc.token, scene: P.sc });
check("9. switched to the sandbox and back: the campaign lantern's time is unchanged", act.now === "campaign" && !act.parked && npc1.left === npc0.left && npc1.now === npc0.now,
  `${npc0.left} s at ${npc0.now} -> ${npc1.left} s at ${npc1.now}`);
said = await inPage(async (a) => window.__lt.SMc(a), { place: TC, who: NPC, source: "none" });
check("9. put out", /is out/.test(said), said);
if (B) {
  const bMid = await inPage(read, { actor: B.id, scene: P.s1 });
  check("9. while the campaign clock runs, the sandbox copy's lantern is left alone", JSON.stringify(bMid.st) === JSON.stringify(b0.st) && yd(bMid, T1)[0] === 20, JSON.stringify(bMid.st?.lit));
  act = await inPage(activate, { id: P.s1 });
  const b1 = await inPage(read, { actor: B.id, scene: P.s1 });
  check("9. back on the sandbox's clock: the copy's lantern has exactly the time it had", act.now === "sandbox" && b1.left === b0.left && b1.now === b0.now,
    `${b0.left} s at ${b0.now} -> ${b1.left} s at ${b1.now}`);
  said = await inPage(async (a) => window.__lt.SM(a), { place: T1, who: B.name, source: "none" });
  check("9. and put out", /is out/.test(said), said);
} else info("9. a linked carrier across the switch", "skipped: only one (Tutorial) copy");

// 11. clean up, then the campaign compared with the start
const cl = await inPage(cleanup, { active: env0.active?.id ?? null, by: "lights test" });
info("11. clean-up", cl.lines.join("\n"));
check("11. the sandbox reset ran (the copies remade from the real sheets, its date back)", cl.ok, cl.reset.split("\n").slice(0, 3).join(" | "));
const snap1 = await inPage(snapCampaign);
check("11. the campaign date is as it was", snap1.campaignTime === snap0.campaignTime, `${snap0.campaignTime} -> ${snap1.campaignTime}`);
const changed = snap0.pcs.filter((p) => JSON.stringify(p) !== JSON.stringify(snap1.pcs.find((q) => q.name === p.name)));
check("11. the real PCs' sheets, light state and campaign tokens are as they were", !changed.length && snap1.pcs.length === snap0.pcs.length, changed.map((p) => p.name).join(", "));
const env1 = await inPage(setup);
check("11. the active scene is back", env1.active?.id === env0.active?.id, `${env0.active?.name} -> ${env1.active?.name}`);
await sleep(5000);
// a digest that held nothing is cleared. The campaign's keeps what it held, and the test must have added nothing to it
// (the Claude login's own doing is never in it, and the campaign clock never moved); the sandbox's is cleared (below).
for (const mode of ["campaign", "tutorial"]) {
  const name = mode === "tutorial" ? "sandbox" : "campaign";
  if (held[mode] === 0) { try { await post("/digest", { mode, clear: true }); info(`11. the ${name} digest`, "cleared of the test's own lines (it held nothing before)"); } catch (e) { info("11. digest", String(e)); } continue; }
  const d = await digest(mode), before = new Set((heldText[mode] ?? "").split("\n"));
  const added = (d.digest ?? "").split("\n").filter((l) => l.trim() && !before.has(l)), n = (d.events ?? 0) - (held[mode] ?? 0);
  if (mode === "campaign") { check(`11. the test added nothing to the campaign digest (its ${held[mode]} earlier event(s) kept)`, n <= 0 && !added.length, `${n} added: ${added.join(" | ")}`); continue; }
  // the sandbox was just reset to its stocked start, so what its digest held describes a sandbox that is gone: cleared,
  // and named here so nothing goes unseen (the PC step, 2026-11-23: the test's own lines would reach the sandbox DM)
  try { await post("/digest", { mode, clear: true }); info("11. the sandbox digest", `cleared after the reset; it held: ${(d.digest ?? "").split("\n").filter((l) => l.trim()).join(" | ")}`); }
  catch (e) { info("11. digest", String(e)); }
}
console.log(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
