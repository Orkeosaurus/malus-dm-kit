// Token art for known characters, Build 1 (2026-11-20): the real test in Foundry, for the PC step.
// Brief: project-files/briefs/token-art-known.md ("How to check it worked", "In the PC step").
// No question marks (2026-11-21, issue #42; Dustin: "dont do question marks. just use token images"): the checks marked
// "(no ?)" below: a lone stranger, a crowd, a hidden face, a hireling's own actor and a DM Helper hire wear real token
// pictures, and at the end no person on any map wears a silhouette. Its note: project-files/briefs/no-question-marks.md.
//
//   node dm-kit/build-test/token-looks/test-looks.mjs               every check on two throwaway scenes "zz Looks test"
//   node dm-kit/build-test/token-looks/test-looks.mjs --sandbox     also read the sandbox hub: Marta, Udo and Wilma
//   node dm-kit/build-test/token-looks/test-looks.mjs --reset       the sandbox reset first, then --sandbox (it puts the
//                                                                   whole sandbox back to its stocked start)
//   node dm-kit/build-test/token-looks/test-looks.mjs --sweep dry   the sweep of the campaign and the sandbox, a dry run
//   node dm-kit/build-test/token-looks/test-looks.mjs --sweep run   the sweep for real (after a world backup): the list for Dustin
//   node dm-kit/build-test/token-looks/test-looks.mjs --cleanup     bin what THIS test made: its scenes and actor go to the
//                                                                   Build bin (flag world.looksTest), its cards to out/
//   node dm-kit/build-test/token-looks/test-looks.mjs --backup      only the world backup (no Foundry needed): the PC step
//                                                                   runs it before reload-gm.mjs, as the new sync dresses maps
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), nobody but GMs logged in,
// the push deployed (tools/deploy.ps1: scene-maker.js, sandbox.js, token-pictures.json) and the DM bridge restarted
// (dm-kit/build-test/resume-rule/restart-bridge.mjs: GET /looks). The sync runs on the table GM's window: if
// Dustin's Gamemaster window is open it needs F5 first, else the Claude login is the table GM.
// It makes throwaway scenes "zz Looks test" and "zz Looks test 2" (campaign space), the actors "zz Looks Test Rolf" and
// "zz Looks Test Hireling" (from the Core "Human", unchanged stat block), one sandbox hireling built by the DM Helper
// (its test place "zz Looks test town" is forgotten again) and test cards npcs/zz-looks-test*.md (git ignores them).
// It changes no other scene, actor or card itself, and puts the active scene back. The sync it loads gives every person
// on every map who wears a silhouette a plain picture (the old one kept in flags.world.malusPlain): back up the world first.
// Every mode first backs the world up with tools/world-cli/pc.mjs backupWorld (World CLI's own copy), so run it from
// the clone's top folder. Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed.
// dm-kit is a link to the DM's folder, so the only thing it takes from tools/ is that backup, found from the folder it runs in.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const CDP_PORT = 9333, FOUNDRY = "http://localhost:30000", BRIDGE = "http://127.0.0.1:30777";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
const NPCS = path.join(KIT, "npcs");
const OUT = path.join(HERE, "out");
const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const SWEEP = has("--sweep") ? (argv[argv.indexOf("--sweep") + 1] ?? "dry") : null;
const T1 = "zz Looks test", T2 = "zz Looks test 2";
const CARD_SMITH = "zz-looks-test-smith", CARD_ROLF = "zz-looks-test-rolf";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function findGamePage() {
  let pages;
  try { pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return null; }
  return pages.find((p) => p.type === "page" && p.url.startsWith(`${FOUNDRY}/game`)) ?? null;
}
function cdp(page, method, params, timeoutMs = 120000) {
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
const check = (name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
const info = (name, detail) => console.log(`INFO  ${name}: ${String(detail).replace(/\n/g, "\n      ")}`);

const LIST = JSON.parse(fs.readFileSync(path.join(KIT, "foundry", "token-pictures.json"), "utf8"));
const entryOf = (img) => LIST.pictures.find((p) => p.token === img || p.portrait === img) ?? null;
const BLANK = (LIST.blank ?? []).map((g) => new RegExp(g, "i"));
const isBlank = (img) => !img || BLANK.some((r) => r.test(String(img)));
const idsIn = (said) => [...String(said).matchAll(/\[([A-Za-z0-9]{16})\]/g)].map((m) => m[1]);
function writeCard(slug, lines) {
  fs.writeFileSync(path.join(NPCS, `${slug}.md`), `---\n${Object.entries(lines).map(([k, v]) => `${k}: ${v}`).join("\n")}\n---\n## Players know\nA test card of the token looks build test. Binned by its --cleanup.\n`, "utf8");
}
// a card written, then the table GM's sync woken (MalusLooks.nudge): a minimized, silent Gamemaster window runs its
// 3-second timer up to a minute apart (PC step 2026-11-24), a socket message wakes it at once
async function cardNow(slug, lines) {
  writeCard(slug, lines);
  try { await inPage(() => globalThis.MalusLooks?.nudge?.() ?? false); } catch (e) { /* the wait below still counts */ }
}

// ---------- in-page helpers (the Claude login's page) ----------
function setup() {
  const SM = async (a) => {
    const m = game.macros.getName("Scene Maker");
    if (!m) throw new Error("no Scene Maker macro");
    return String(await m.execute({ args: { space: "campaign", ...a } }));
  };
  const byName = (n) => game.scenes.find((s) => s.name === n && !s.getFlag("world", "buildBin")) ?? null;
  const tok = (scene, id) => { const t = byName(scene)?.tokens.get(id); return t ? { id: t.id, name: t.name, img: t.texture.src, displayName: t.displayName, flag: t.getFlag("world", "malusLook") ?? null } : null; };
  window.__looksTest = { SM, byName, tok };
  const LK = globalThis.MalusLooks;
  return { ready: game.ready, gm: game.user.isGM, user: game.user.name, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    tableGM: (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.name ?? null,
    looks: !!LK, nudge: !!LK?.nudge, live: { campaign: !!LK?.isLive?.("campaign"), sandbox: !!LK?.isLive?.("sandbox") },
    active: game.scenes.active?.id ?? null, hasMacro: !!game.macros.getName("Scene Maker") };
}
async function deployed() {
  const sm = await (await fetch(`worlds/${game.world.id}/dm-helper/scene-maker.js?t=${Date.now()}`, { cache: "no-store" })).text();
  const r = await fetch(`worlds/${game.world.id}/dm-helper/token-pictures.json?t=${Date.now()}`, { cache: "no-store" });
  const list = r.ok ? await r.json() : null;
  let looks = null;
  try { looks = await (await fetch("http://127.0.0.1:30777/looks?mode=campaign", { cache: "no-store" })).json(); } catch (e) { looks = { error: String(e) }; }
  return { sm: sm.includes('case "meet":'), pictures: list?.pictures?.length ?? 0, bridge: Array.isArray(looks?.cards), bridgeErr: looks?.error ?? null };
}
async function makeScenes({ names }) {
  const out = {};
  for (const name of names) {
    let s = window.__looksTest.byName(name);
    if (s) { out[name] = { id: s.id, again: true }; continue; }
    s = await Scene.create({ name, width: 2400, height: 1600, padding: 0, navigation: false, tokenVision: false,
      grid: { type: CONST.GRID_TYPES.GRIDLESS, size: 100, distance: 2, units: "yd" }, flags: { world: { looksTest: true } } });
    out[name] = { id: s.id };
  }
  // a PC token (a "(Tutorial)" copy if there is one) on the first, to see it is left exactly as it was
  const s1 = window.__looksTest.byName(names[0]);
  const pc = game.actors.find((x) => x.type === "character" && x.getFlag?.("world", "tutorialCopy")) ?? game.actors.find((x) => x.type === "character");
  if (pc && !s1.tokens.find((t) => t.actorId === pc.id)) {
    const td = await pc.getTokenDocument({ x: 200, y: 200, hidden: false }, { parent: s1 });
    await s1.createEmbeddedDocuments("Token", [td.toObject()]);
  }
  const pt = pc ? s1.tokens.find((t) => t.actorId === pc.id) : null;
  out.pc = pt ? { id: pt.id, name: pt.name, img: pt.texture.src, displayName: pt.displayName, flags: JSON.stringify(pt.flags ?? {}) } : null;
  return out;
}
async function rolfActor() {
  // its own art: a named Core person's token (Stellemar), a picture the list never gives anyone (notGeneric), as a
  // book NPC's own art. Not the Core Human's sheet picture: that one is the WFRP4e silhouette, which counts as generic.
  const OWN = "modules/wfrp4e-core/tokens/stellemar.webp";
  let x = game.actors.find((a) => a.getFlag("world", "looksTest") && a.name === "zz Looks Test Rolf");
  if (x && x.prototypeToken.texture.src !== OWN) await x.update({ "prototypeToken.texture.src": OWN });
  if (!x) {
    const pack = game.packs.get("wfrp4e-core.actors");
    const e = (await pack.getIndex()).find((i) => i.name === "Human");
    const src = (await pack.getDocument(e._id)).toObject();
    delete src._id;
    src.name = "zz Looks Test Rolf";
    src.prototypeToken = { ...(src.prototypeToken ?? {}), name: "zz Looks Test Rolf", actorLink: false, texture: { ...(src.prototypeToken?.texture ?? {}), src: OWN } };
    src.flags = { ...(src.flags ?? {}), world: { ...(src.flags?.world ?? {}), looksTest: true } };
    x = await Actor.create(src);
  }
  return { id: x.id, img: x.img, proto: x.prototypeToken.texture.src };
}
// token art Build 2: a named person of a book, the Core rulebook's own Kastor Erichson (his pack actor, flagged as the
// test's so --cleanup bins it), and his tokens: a second one is put straight on the map, as a book map has them
async function namedActor() {
  let x = game.actors.find((a) => a.getFlag("world", "looksTest") && a.name === "Kastor Erichson");
  if (!x) {
    const pack = game.packs.get("wfrp4e-core.actors");
    const e = (await pack.getIndex()).find((i) => i.name === "Kastor Erichson");
    if (!e) return { error: "no Kastor Erichson in wfrp4e-core.actors" };
    const data = game.actors.fromCompendium(await pack.getDocument(e._id));
    data.flags = { ...(data.flags ?? {}), world: { ...(data.flags?.world ?? {}), looksTest: true } };
    x = await Actor.create(data, { skipSpecialisationChoice: true });
  }
  const other = game.actors.filter((a) => a.name === "Kastor Erichson" && a.id !== x.id).map((a) => a.id);
  return { id: x.id, name: x.name, proto: x.prototypeToken.texture.src, others: other };
}
async function placeActor({ scene, actorId, x = 1400, y = 300 }) {
  const a = game.actors.get(actorId), s = window.__looksTest.byName(scene);
  const td = await a.getTokenDocument({ x, y, hidden: false }, { parent: s });
  const [t] = await s.createEmbeddedDocuments("Token", [td.toObject()]);
  return { id: t.id, name: t.name, img: t.texture.src };
}
// the named book people every map of both spaces shows as strangers now (the list for Dustin)
function namedOnMaps() {
  const out = [];
  for (const s of game.scenes) for (const t of s.tokens) {
    const p = t.getFlag("world", "malusPlain");
    if (p?.named) out.push(`"${t.name}" on "${s.name}" is ${p.named}`);
  }
  return out;
}
// a hireling-like person: its own linked actor wearing the WFRP4e silhouette, placed the way manage-actors places it
async function hirelingToken({ scene }) {
  const SIL = "systems/wfrp4e/tokens/unknown.png";
  let x = game.actors.find((a) => a.getFlag("world", "looksTest") && a.name === "zz Looks Test Hireling");
  if (!x) {
    const pack = game.packs.get("wfrp4e-core.actors");
    const e = (await pack.getIndex()).find((i) => i.name === "Human");
    const src = (await pack.getDocument(e._id)).toObject();
    delete src._id;
    src.name = "zz Looks Test Hireling";
    src.img = SIL;
    src.prototypeToken = { ...(src.prototypeToken ?? {}), name: "zz Looks Test Hireling", actorLink: true, texture: { ...(src.prototypeToken?.texture ?? {}), src: SIL } };
    if (src.system?.details?.gender) src.system.details.gender.value = "Male";
    src.flags = { ...(src.flags ?? {}), world: { ...(src.flags?.world ?? {}), looksTest: true } };
    x = await Actor.create(src);
  } else await x.update({ img: SIL, "prototypeToken.texture.src": SIL });
  const s = window.__looksTest.byName(scene);
  const td = await x.getTokenDocument({ x: 1800, y: 1200, hidden: false }, { parent: s });
  const [t] = await s.createEmbeddedDocuments("Token", [td.toObject()]);
  return { id: t.id, actorId: x.id, img: t.texture.src };
}
function actorPic({ id }) { const x = game.actors.get(id); return x ? { name: x.name, img: x.img, proto: x.prototypeToken?.texture?.src ?? null } : null; }
// the DM Helper builds a sandbox hireling from an Up in Arms profile: its actor is made with a real picture
async function hireOne() {
  const H = async (a) => String(await game.macros.getName("DM Helper").execute({ args: { space: "sandbox", ...a } }));
  const placed = await H({ action: "place", name: "zz Looks test town", size: "village", extra: 2, reroll: true });
  const built = await H({ action: "hire", place: "zz Looks test town", who: "1" });
  const id = /Actor\.([A-Za-z0-9]{16})/.exec(built)?.[1] ?? null;
  const x = id ? game.actors.get(id) : null;
  if (x) await x.setFlag("world", "looksTest", true);     // binned by --cleanup like the test's own actors
  const forgot = await H({ action: "forget", name: "zz Looks test town" });
  return { placed: placed.split("\n")[0], built, forgot, actor: x ? { name: x.name, img: x.img, proto: x.prototypeToken?.texture?.src ?? null } : null };
}
// every person on every map (not a PC, not binned) who still wears a silhouette, and what the sync dressed
function silhouettes() {
  const LK = globalThis.MalusLooks, E = LK.engine, L = E.index(LK.list() ?? { pictures: [] });
  const left = [], dressed = {};
  for (const s of game.scenes) {
    if (s.getFlag("world", "buildBin")) continue;
    for (const t of s.tokens) {
      if (LK.isPlayerToken(t)) continue;
      if (t.getFlag("world", "malusPlain")) dressed[s.name] = (dressed[s.name] ?? 0) + 1;
      if (!E.isBlank(L, t.texture?.src)) continue;
      const i = LK.info(t);
      left.push({ scene: s.name, name: t.name, person: !!E.personSpecies(i), species: i.species, type: i.actorType });
    }
  }
  return { left, dressed };
}
async function cast(a) { return await window.__looksTest.SM({ action: "cast", ...a }); }
async function sm(a) { return await window.__looksTest.SM(a); }
function find({ scene, name }) { const s = window.__looksTest.byName(scene); const t = s?.tokens.find((x) => x.name === name); return t ? window.__looksTest.tok(scene, t.id) : null; }
function get({ scene, id }) { return window.__looksTest.tok(scene, id); }
async function rollFrom({ scene, id }) {
  const s = window.__looksTest.byName(scene), t = s.tokens.get(id);
  const before = game.messages.size;
  const test = await t.actor.setupCharacteristic("int", { skipDialog: true });
  await test?.roll();
  await new Promise((r) => setTimeout(r, 800));
  const m = game.messages.contents.slice(before).pop() ?? game.messages.contents.at(-1);
  return { alias: m?.speaker?.alias ?? null, html: `${m?.flavor ?? ""} ${m?.content ?? ""}`, speakerToken: m?.speaker?.token ?? null, id: m?.id };
}
async function peoplePage({ name }) {
  const j = game.journal.find((e) => e.getFlag("world", "malusPeople"));
  const p = j?.pages.find((x) => x.name === name);
  return p ? { html: p.text?.content ?? "" } : null;
}
async function fight({ scene, id }) {
  const s = window.__looksTest.byName(scene);
  const c = await Combat.create({ scene: s.id, active: false });
  await c.createEmbeddedDocuments("Combatant", [{ tokenId: id, sceneId: s.id, actorId: s.tokens.get(id).actorId }]);
  const name = c.combatants.contents[0]?.name ?? null;
  await c.delete();          // the test's own fight, never one of the table's
  return { name };
}
async function sandboxHub() {
  const hub = game.scenes.find((s) => s.getFlag("world", "sandboxFixed") === "hub");
  if (!hub) return null;
  const people = ["marta-holz", "udo-brenner", "wilma-rook"];
  return { name: hub.name, tokens: hub.tokens.filter((t) => people.includes(t.getFlag("world", "malusLook")?.card) || /Marta|Udo|Wilma/.test(t.name))
    .map((t) => ({ name: t.name, img: t.texture.src, card: t.getFlag("world", "malusLook")?.card ?? null })) };
}
async function binAll() {
  const BIN = "Build bin";
  const folder = async (type) => game.folders.find((f) => f.type === type && f.name === BIN) ?? await Folder.create({ name: BIN, type });
  const at = new Date().toISOString().slice(0, 10), done = [];
  for (const s of game.scenes.filter((x) => x.getFlag("world", "looksTest") && !x.getFlag("world", "buildBin"))) {
    if (s.active) continue;
    await s.update({ name: `(bin) ${s.name}`, folder: (await folder("Scene")).id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by: "token-looks test", at } });
    done.push(s.name);
  }
  for (const x of game.actors.filter((a) => a.getFlag("world", "looksTest") && !a.getFlag("world", "buildBin"))) {
    await x.update({ name: `(bin) ${x.name}`, folder: (await folder("Actor")).id, "flags.world.buildBin": { name: x.name, folder: x.folder?.id ?? null, by: "token-looks test", at } });
    done.push(x.name);
  }
  return done;
}

async function waitFor(what, fn, arg, test, ms = 8000) {
  const t0 = Date.now();
  let v;
  while (Date.now() - t0 < ms) { v = await inPage(fn, arg); if (test(v)) return { ok: true, v, s: ((Date.now() - t0) / 1000).toFixed(1) }; await sleep(500); }
  return { ok: false, v, s: (ms / 1000).toFixed(0) };
}

// ---------- the run ----------
// the world backup first, before this page reloads: the new looks.js gives every silhouette on every map a picture on load
try {
  const pcm = path.join(process.cwd(), "tools", "world-cli", "pc.mjs");
  if (!fs.existsSync(pcm)) throw new Error("run this from the clone's top folder (tools/world-cli/pc.mjs not found)");
  const bk = (await import(pathToFileURL(pcm).href)).backupWorld();
  check("world backed up before the test changes anything", !!bk?.path, `${bk?.path} (${bk?.files} files${bk?.skipped?.length ? `, ${bk.skipped.length} skipped` : ""})`);
} catch (e) { console.log(`FAIL  world backup: ${e.message}`); process.exit(1); }
if (has("--backup")) process.exit(failed ? 1 : 0);

page = await findGamePage();
if (!page) { console.log("FAIL  the hidden Claude login is not in the world (Edge on port 9333)"); process.exit(1); }
let env = await inPage(setup);
{                                                     // the module's new files arrive with a reload of this page: always
  await cdp(page, "Page.reload", { ignoreCache: true });  // (a page that had the module already ran the old looks.js)
  env = { ready: false, looks: false };
  for (let i = 0; i < 40; i++) { await sleep(1000); page = await findGamePage(); if (!page) continue; try { env = await inPage(setup); if (env.ready && env.looks) break; } catch (e) { /* loading */ } }
}
check("the Claude login is a GM in the world with the Malus Narrator looks (and its nudge)", env.ready && env.gm && env.looks && env.nudge, JSON.stringify(env));
if (env.players?.length) { console.log(`FAIL  players are logged in (${env.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
info("table GM (the sync runs in its window)", env.tableGM === "Claude" ? "the Claude login" : `${env.tableGM} (reload-gm.mjs --if-stale keeps it on the new looks.js; the test wakes its sync after each card it writes)`);
info("spaces whose sync ties a card's people by itself (the sweep's switch)", JSON.stringify(env.live));
const dep = await inPage(deployed);
check("deployed: scene-maker.js has meet, token-pictures.json is there, the bridge answers /looks", dep.sm && dep.pictures > 0 && dep.bridge, JSON.stringify(dep));

if (has("--cleanup")) {
  const done = await inPage(binAll);
  fs.mkdirSync(OUT, { recursive: true });
  const moved = [];
  for (const f of fs.readdirSync(NPCS).filter((f) => /^zz-looks-test.*\.md$/.test(f))) { fs.renameSync(path.join(NPCS, f), path.join(OUT, `${Date.now()}-${f}`)); moved.push(f); }
  info("binned", `${done.join(", ") || "nothing in the world"}; cards moved to build-test/token-looks/out: ${moved.join(", ") || "none"}`);
  process.exit(0);
}

if (SWEEP) {
  for (const space of ["campaign", "sandbox"]) {
    const r = await inPage(async ({ space, dry }) => {
      const m = game.macros.getName("Scene Maker");
      return String(await m.execute({ args: { action: "meet", op: "sweep", space, dry } }));
    }, { space, dry: SWEEP !== "run" });
    info(`sweep ${space} (${SWEEP})`, r);
  }
  process.exit(0);
}

if (has("--reset")) {
  const r = await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })));
  info("sandbox reset", r.split("\n").filter((l) => /looks|Files|WARNING/i.test(l)).join("\n"));
}

const made = await inPage(makeScenes, { names: [T1, T2] });
info("test scenes", `${T1} ${made[T1].id}${made[T1].again ? " (from an earlier run)" : ""}; ${T2} ${made[T2].id}; PC token: ${made.pc ? made.pc.name : "none (no character actor)"}`);

// 1. a stranger cast as "Hooded man", then met with a name and the pedlar picture
let said = await inPage(cast, { place: T1, who: [{ name: "Human", as: "Hooded man", at: "centre", hidden: false, side: "neutral" }] });
const hoodId = /\[([A-Za-z0-9]{16})\]/.exec(said)?.[1];
let h = hoodId ? await inPage(get, { scene: T1, id: hoodId }) : null;
check("cast as \"Hooded man\": the token reads \"Hooded man\"", h?.name === "Hooded man", said);
check("every player sees the name on pointing at it (displayName hover)", h?.displayName === 30, `displayName ${h?.displayName}`);
const humanImg = h?.img;
info("the plain picture it wears", humanImg);
check("(no ?) a lone stranger cast with as wears a token picture from the list, not a question mark", !isBlank(humanImg) && !!entryOf(humanImg), humanImg);
said = await inPage(sm, { action: "meet", place: T1, who: "Hooded man", name: "Looks Test Pedlar", picture: "pedlar" });
h = await inPage(get, { scene: T1, id: hoodId });
check("meet with a name and \"pedlar\": name and picture changed when meet answered", h?.name === "Looks Test Pedlar" && /pedlar/i.test(h?.img ?? ""), `${said} | now ${h?.name} ${h?.img}`);
check("meet says which card to make (no card yet)", /No card yet: make npcs\\looks-test-pedlar\.md/.test(said), said);

// 2. a test card met: false; the token is a stranger; flipping the card makes it known within 5 seconds, a new name follows
writeCard(CARD_SMITH, { name: "Looks Test Smith", met: "false", seen_as: "Smith" });
await sleep(1200);
said = await inPage(cast, { place: T1, who: [{ name: "Human", card: CARD_SMITH, at: "east edge", hidden: false, side: "neutral" }] });
const smithId = /\[([A-Za-z0-9]{16})\]/.exec(said)?.[1];
let sm1 = await inPage(get, { scene: T1, id: smithId });
check("a carded person cast before they are met arrives as a stranger", sm1?.name === "Smith" && sm1?.flag?.card === CARD_SMITH, `${said} | ${sm1?.name}`);
const smithStrangerImg = sm1?.img;
check("the stranger wears a plain picture from the list, not a silhouette", !!entryOf(smithStrangerImg)?.plain, smithStrangerImg);
said = await inPage(cast, { place: T2, who: [{ name: "Human", card: CARD_SMITH, at: "centre", hidden: false, side: "neutral" }] });
const smith2Id = /\[([A-Za-z0-9]{16})\]/.exec(said)?.[1];
const kept = await inPage(sm, { action: "rebuild", scene: T1, keep: true, why: "token looks test" });
info("start kept for the rebuild check", kept.split("\n")[0]);
await cardNow(CARD_SMITH, { name: "Looks Test Smith", met: "true", seen_as: "Smith" });
let w = await waitFor("met", get, { scene: T1, id: smithId }, (v) => v?.name === "Looks Test Smith", 8000);
check("the card flipped to met: true with no meet: the token changes within 5 seconds", w.ok && Number(w.s) <= 5.5, `${w.s} s, now "${w.v?.name}" ${w.v?.img}`);
const smithEntry = entryOf(w.v?.img);
check("the known pick is a smith's picture (or a plain one when that was the stranger's) and not the stranger's",
  !!w.v && w.v.img !== smithStrangerImg && !!smithEntry && ((smithEntry.trades ?? []).includes("smith") || !!smithEntry.plain), `${smithEntry?.key} ${w.v?.img}`);
await cardNow(CARD_SMITH, { name: "Looks Test Smith Renamed", met: "true", seen_as: "Smith" });
w = await waitFor("rename", get, { scene: T1, id: smithId }, (v) => v?.name === "Looks Test Smith Renamed", 8000);
check("the card's name changes: the token follows", w.ok, `${w.s} s, "${w.v?.name}"`);
const w2 = (await waitFor("rename 2", get, { scene: T2, id: smith2Id }, (v) => v?.name === "Looks Test Smith Renamed", 3000)).v;   // same run of the sync
check("a second map with the same person changes too", w2?.name === "Looks Test Smith Renamed", `"${w2?.name}"`);

// 3. disguise, then meet: stranger, then known again
said = await inPage(sm, { action: "disguise", place: T1, who: "Looks Test Smith Renamed", as: "Pilgrim", face: "hidden" });
sm1 = await inPage(get, { scene: T1, id: smithId });
check("(no ?) disguise: the known person shows as \"Pilgrim\" with a masked picture, not a question mark", sm1?.name === "Pilgrim" && !!entryOf(sm1?.img)?.masked, `${said} | ${sm1?.name} ${sm1?.img}`);
said = await inPage(sm, { action: "meet", place: T1, who: "Pilgrim" });
sm1 = await inPage(get, { scene: T1, id: smithId });
check("meet again: known again", sm1?.name === "Looks Test Smith Renamed", `${said} | ${sm1?.name}`);
const smithImg = sm1?.img;

// 4. a book person (own actor with its own art): a stranger never shows the real name or the real art, a roll neither
const rolf = await inPage(rolfActor);
writeCard(CARD_ROLF, { name: "zz Looks Test Rolf", met: "false", seen_as: "Hooded man", actor: "zz Looks Test Rolf" });
await sleep(1200);
said = await inPage(cast, { place: T1, who: [{ name: "zz Looks Test Rolf", at: "west edge", hidden: false, side: "neutral" }] });
const rolfId = /\[([A-Za-z0-9]{16})\]/.exec(said)?.[1];
let r1 = await inPage(get, { scene: T1, id: rolfId });
check("a book person cast by their own name arrives as a stranger, not by name or own art", r1 && r1.name !== "zz Looks Test Rolf" && r1.img !== rolf.proto, `${said} | "${r1?.name}" ${r1?.img}`);
const roll = await inPage(rollFrom, { scene: T1, id: rolfId });
const leak = [/zz Looks Test Rolf/i.test(roll.alias ?? "") && "the speaker's name", /zz Looks Test Rolf/i.test(roll.html) && "the card's text", roll.html.includes(rolf.img) && "the real portrait"].filter(Boolean);
check("a test rolled from a stranger's token: the chat card shows no real name or real portrait", !leak.length,
  leak.length ? `it shows ${leak.join(", ")}: stop and bring it back to the design thread` : `speaker "${roll.alias}"`);
await cardNow(CARD_ROLF, { name: "zz Looks Test Rolf", met: "true", seen_as: "Hooded man", actor: "zz Looks Test Rolf" });
w = await waitFor("rolf met", get, { scene: T1, id: rolfId }, (v) => v?.name === "zz Looks Test Rolf", 8000);
check("met: their own art and name come back", w.ok && w.v?.img === rolf.proto, `"${w.v?.name}" ${w.v?.img}`);

// 4b. token art Build 2: a named person of a book with no card shows as a stranger, cast or found on a map; the DM is told
const kas = await inPage(namedActor);
if (kas.error) check("(named) the Core rulebook's Kastor Erichson to test with", false, kas.error);
else {
  if (kas.others.length) info("(named) other world actors called Kastor Erichson (cast may take one of those; it is the same book person)", kas.others.join(", "));
  said = await inPage(cast, { place: T1, who: [{ name: "Kastor Erichson", at: "north edge", hidden: false, side: "neutral" }] });
  const kId = /\[([A-Za-z0-9]{16})\]/.exec(said)?.[1];
  let k1 = await inPage(get, { scene: T1, id: kId });
  check("(named) a book's named person cast with no card arrives as \"Stranger\" in a picture from the list, not his own art",
    k1?.name === "Stranger" && !!entryOf(k1?.img) && k1?.img !== kas.proto, `${said} | "${k1?.name}" ${k1?.img}`);
  check("(named) cast tells the DM who it is", /Kastor Erichson is a named person of a book with no NPC card/.test(said), said);
  const placed = await inPage(placeActor, { scene: T1, actorId: kas.id });
  w = await waitFor("named found", get, { scene: T1, id: placed.id }, (v) => v?.name === "Stranger", 8000);
  check("(named) one put straight on the map (as a book map has them) shows as a stranger within 5 seconds", w.ok && Number(w.s) <= 5.5 && w.v?.img !== kas.proto,
    `${w.s} s, "${w.v?.name}" ${w.v?.img}`);
  said = await inPage(sm, { action: "meet", who: kId, known: true });
  k1 = await inPage(get, { scene: T1, id: kId });
  check("(named) meet {known: true}: his own name and art", k1?.name === "Kastor Erichson" && k1?.img === kas.proto, `${said} | "${k1?.name}" ${k1?.img}`);
  const r = await inPage(rollFrom, { scene: T1, id: placed.id });
  check("(named) a test rolled from the stranger's token shows no real name", !/Kastor|Erichson/i.test(`${r.alias ?? ""} ${r.html}`), `speaker "${r.alias}"`);
}

// 5. rebuild the test scene: the looks are back within 5 seconds
said = await inPage(sm, { action: "rebuild", scene: T1 });
w = await waitFor("rebuilt", find, { scene: T1, name: "Looks Test Smith Renamed" }, (v) => !!v, 8000);
check("rebuild: the carded person is back in their known look", w.ok, `${said.split("\n")[0]} | ${w.s} s`);

// 6. the page in "People you've met" shows the picture the token wears (after the rebuild)
const nowImg = w.v?.img ?? smithImg;
const big = nowImg ? nowImg.replace("/tokens/", "/tokens/popout/") : "";
w = await waitFor("page", peoplePage, { name: "Looks Test Smith Renamed" }, (v) => !!v && !!nowImg && (v.html.includes(`"${nowImg}"`) || v.html.includes(`"${big}"`)), 25000);
check("\"People you've met\": the test card's page shows the picture the token wears", w.ok, `token ${nowImg} | ${w.v ? w.v.html.slice(0, 300) : "no page"}`);

// 7. the PC token is exactly as it was; a fight starts and the tracker shows the stranger's description
if (made.pc) {
  const pc = await inPage(get, { scene: T1, id: made.pc.id });
  check("the PC's token is exactly as it was", pc && pc.name === made.pc.name && pc.img === made.pc.img && pc.displayName === made.pc.displayName && !pc.flag,
    JSON.stringify(pc));
}
said = await inPage(cast, { place: T1, who: [{ name: "Human", card: CARD_ROLF.replace("rolf", "nobody"), as: "Masked bandit", face: "hidden", at: "south edge", hidden: false }] });
const banditId = /\[([A-Za-z0-9]{16})\]/.exec(said)?.[1];
const bandit = banditId ? await inPage(get, { scene: T1, id: banditId }) : null;
check("(no ?) a hidden face (face: hidden) wears a masked picture, not a question mark", !!entryOf(bandit?.img)?.masked, bandit?.img);
const f = banditId ? await inPage(fight, { scene: T1, id: banditId }) : null;
check("a fight still starts and the tracker shows the stranger's description", f?.name === "Masked bandit", JSON.stringify(f));

// 7b. no question marks (2026-11-21): a crowd, a hireling's own actor, a DM Helper hire
said = await inPage(cast, { place: T2, who: [{ name: "Human", label: "zz Looks crowd", count: 4, at: "north edge", hidden: false, side: "neutral" }] });
const crowd = [];
for (const id of idsIn(said)) crowd.push(await inPage(get, { scene: T2, id }));
const crowdImgs = crowd.map((c) => c?.img);
check("(no ?) a crowd of four cast from the Core Human: every one wears a token picture from the list", crowd.length === 4 && crowdImgs.every((x) => !isBlank(x) && !!entryOf(x)), `${said} | ${crowdImgs.join(", ")}`);
check("(no ?) the crowd wears at least three different pictures", new Set(crowdImgs).size >= 3, crowdImgs.join(", "));
const crowdNames = crowd.map((c) => c?.name).sort();                 // cast lists them in any order (1, 3, 2, 4)
check("(no ?) the crowd keeps its names and is tied to no card", crowdNames.join("|") === [1, 2, 3, 4].map((i) => `zz Looks crowd ${i}`).join("|") && crowd.every((c) => !c?.flag),
  JSON.stringify(crowd.map((c) => [c?.name, !!c?.flag])));
const hire = await inPage(hirelingToken, { scene: T2 });
w = await waitFor("hireling", get, { scene: T2, id: hire.id }, (v) => !!v && !isBlank(v.img), 8000);
check("(no ?) a hireling's own token placed in a silhouette gets a picture within 5 seconds", w.ok && Number(w.s) <= 5.5 && !!entryOf(w.v?.img), `${w.s} s, ${w.v?.img}`);
const hireActor = await inPage(actorPic, { id: hire.actorId });
check("(no ?) the hireling's own actor wears the same picture on its prototype token and no silhouette as its portrait",
  hireActor?.proto === w.v?.img && !isBlank(hireActor?.img), JSON.stringify(hireActor));
const hired = await inPage(hireOne);
info("DM Helper hire in the sandbox", `${hired.placed} | ${hired.built} | ${hired.forgot}`);
check("(no ?) a hireling built by the DM Helper's hire has a real token picture and portrait", !!hired.actor && !isBlank(hired.actor.proto) && !isBlank(hired.actor.img), JSON.stringify(hired.actor));

// 8. the sandbox hub
if (has("--sandbox") || has("--reset")) {
  // Marta, Udo and Wilma tie to their cards by own actor even before a sweep when they wear a silhouette or a plain
  // picture (no question marks, PC step 2026-11-24): the sync, woken, gives them their cards' pictures
  const want = { "Marta Holz": "townsman", "Udo Brenner": "stevedore", "Wilma Rook": "pedlar" };
  const right = (h) => !!h && Object.keys(want).every((n) => h.tokens.some((t) => t.name === n && entryOf(t.img)?.key === want[n]));
  await inPage(() => globalThis.MalusLooks?.nudge?.() ?? false);
  const hw = await waitFor("hub", sandboxHub, null, right, 10000);
  const hub = hw.v;
  if (!hub) check("the sandbox hub is there", false, "no hub (Sandbox setup build)");
  else {
    info("sandbox hub scene", hub.name);
    const names = hub.tokens.map((t) => t.name), imgs = new Set(hub.tokens.map((t) => t.img));
    check("sandbox hub: Marta, Udo and Wilma wear their names", ["Marta Holz", "Udo Brenner", "Wilma Rook"].every((n) => names.includes(n)), JSON.stringify(hub.tokens));
    check("sandbox hub: three different pictures", hub.tokens.length >= 3 && imgs.size >= 3, JSON.stringify(hub.tokens));
    const wrong = hub.tokens.filter((t) => want[t.name] && entryOf(t.img)?.key !== want[t.name]);
    check("sandbox hub: each wears the picture on their card (townsman, stevedore, pedlar)", !wrong.length, `${hw.s} s ${JSON.stringify(hub.tokens)}`);
    check("sandbox hub: each is tied to their own card", ["marta-holz", "udo-brenner", "wilma-rook"].every((c) => hub.tokens.some((t) => t.card === c)), JSON.stringify(hub.tokens));
  }
}

// 9. no question marks anywhere (the sync dresses every map of both spaces within seconds of loading)
await sleep(6000);
const sil = await inPage(silhouettes);
const people = sil.left.filter((x) => x.person);
check("(no ?) no person on any map wears a question mark", !people.length, JSON.stringify(people.slice(0, 20)));
info("beasts or monsters still in a silhouette (never given a person's picture)", JSON.stringify(sil.left.filter((x) => !x.person).slice(0, 20)) || "none");
info("tokens given a plain picture by the sync, by map (the list for Dustin)", JSON.stringify(sil.dressed));
info("(named) book people shown as strangers on the maps (the list for Dustin)", JSON.stringify(await inPage(namedOnMaps)) || "none");

info("pictures to look at", `node tools/world-change.mjs picture "${T1}"   and   "${T2}"   and   node tools/world-change.mjs picture "<the sandbox hub>"`);
console.log(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
