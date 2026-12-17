// Weapon ranges on the map (issue #81, 2026-12-05): the real test in Foundry, for the PC step.
// Brief: project-files/briefs/weapon-ranges.md ("How to check it worked", "On the PC", checks 5 to 16; check 17 is the
// fight-engine tests, run on their own). Code: malus-narrator/ranges.js and ranges-engine.js; Range Finder 1.0.3
// (tools/range-finder/install.mjs).
//
//   node dm-kit/build-test/ranges/test-ranges.mjs             checks 5 to 16, then the clean-up
//   node dm-kit/build-test/ranges/test-ranges.mjs --keep      the same, leaving the test scenes and actors for a look
//   node dm-kit/build-test/ranges/test-ranges.mjs --cleanup   only the clean-up: bins what a run left
//
// Needs: Foundry up with the Malus world, Range Finder 1.0.3 on (install.mjs files, a restart, install.mjs enable), the
// hidden "Claude" login (Edge, debug port 9333), NO player logged in (it logs "Dustin (Player)" in from a brand-new
// headless Edge profile and makes the test scene the active one for a while), the push taken in (the narrator module is
// a link). Run it from the clone's top folder: it backs the world up first (tools/world-cli/pc.mjs backupWorld).
// What it makes, all flagged world.rangesTest and binned by the clean-up (moved to "Build bin", never deleted):
//   scenes "zz Ranges test" (square grid, 2 yd a square), "zz Ranges test (gridless)" (2 yd per 100 px) and
//   "zz Ranges test (miles)", all sandbox scenes (world.tutorial); actors "zz Ranges Shooter" (an NPC owned by
//   "Dustin (Player)", holding the Core Bow, a Core thrown weapon and the Core Pistol, an Arrow and a test arrow
//   "zz Ranges Far Arrow" whose range is +24) and "zz Ranges Target" (a bare NPC) with tokens round it.
// The clean-up puts the scene that was active back. Pictures of the pinned bow (check 16) go to the temp folder
// malus-ranges-test; they show a test scene only, so they may go to Dustin.
// The targets sit in the bow's own bands, read from the system (run 2 assumed a 24 yd bow; the Core Bow is Range 50).
// Prints PASS / FAIL / INFO and exits 1 on a FAIL.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const { findGamePage, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const PLAYER = "Dustin (Player)";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PLAYER_PORT = 9338;
const TMP = path.join(os.tmpdir(), "malus-ranges-test"), BEFORE = path.join(TMP, "before.json");
const ARGS = process.argv.slice(2);
const CLEANUP_ONLY = ARGS.includes("--cleanup"), KEEP = ARGS.includes("--keep");
const PIN = "1.0.3";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (w) => console.log(`PASS ${w}`);
const fail = (w, got) => { fails++; console.log(`FAIL ${w}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (w) => console.log(`INFO ${w}`);
const check = (ok, w, got) => (ok ? pass(w) : fail(w, got));

// ---------------------------------------------------------------- a small CDP session (events too)
class Cdp {
  static async open(wsUrl) {
    const c = new Cdp(); c.ws = new WebSocket(wsUrl); c.n = 0; c.wait = new Map(); c.events = [];
    await new Promise((res, rej) => { c.ws.onopen = res; c.ws.onerror = () => rej(new Error("CDP connection failed")); });
    c.ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && c.wait.has(m.id)) { const w = c.wait.get(m.id); c.wait.delete(m.id); m.error ? w.rej(new Error(m.error.message)) : w.res(m.result); }
      else if (m.method) c.events.push(m);
    };
    return c;
  }
  send(method, params = {}, ms = 120000) {
    const id = ++this.n;
    return new Promise((res, rej) => {
      const t = setTimeout(() => { this.wait.delete(id); rej(new Error(`CDP ${method} timed out`)); }, ms);
      this.wait.set(id, { res: (v) => { clearTimeout(t); res(v); }, rej: (e) => { clearTimeout(t); rej(e); } });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression, ms = 120000) {
    const r = await this.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, ms);
    if (r?.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text ?? "page error");
    return r?.result?.value;
  }
  run(fn, arg = null, ms) { return this.eval(`(${fn.toString()})(${JSON.stringify(arg)})`, ms); }
  // errors since `from` (an index into events): exceptions and console errors
  errors(from = 0) {
    return this.events.slice(from).flatMap((e) => {
      if (e.method === "Runtime.exceptionThrown") return [e.params.exceptionDetails?.exception?.description ?? e.params.exceptionDetails?.text ?? "exception"];
      if (e.method === "Runtime.consoleAPICalled" && e.params.type === "error") return [(e.params.args ?? []).map((a) => a.value ?? a.description ?? "").join(" ")];
      return [];
    }).map((s) => String(s).split("\n")[0].slice(0, 300));
  }
  close() { try { this.ws.close(); } catch {} }
}
const ready = (c) => c.eval("!!globalThis.game?.ready && !!globalThis.MalusRanges", 5000).catch(() => false);
async function reloadPage(c, ms = 120000) {
  const from = c.events.length;
  await c.send("Runtime.enable"); await c.send("Page.enable").catch(() => null);
  await c.send("Page.reload", { ignoreCache: true }).catch(() => null);
  await sleep(4000);
  for (const end = Date.now() + ms; Date.now() < end; await sleep(1500)) if (await ready(c)) { await sleep(5000); return from; }
  throw new Error("the page did not come back ready after a reload");
}

// ---------------------------------------------------------------- in the GM (hidden Claude login) page
// Makes the scenes, actors and tokens (or finds them from an earlier run) and makes the square scene the active one.
async function build({ player }) {
  const F = { rangesTest: true, tutorial: true };
  const byName = (c, n) => c.find((d) => d.name === n && d.getFlag("world", "rangesTest") && !d.getFlag("world", "buildBin")) ?? null;
  const out = { made: [] };
  const P = game.users.getName(player);
  if (!P) return { error: `no user "${player}"` };
  const pack = game.packs.get("wfrp4e-core.items");
  if (!pack) return { error: "no wfrp4e-core.items pack" };
  const idx = await pack.getIndex({ fields: ["type", "system.weaponGroup.value", "system.ammunitionType.value"] });
  const core = async (pred) => { const e = idx.find(pred); if (!e) return null; const o = (await pack.getDocument(e._id)).toObject(); delete o._id; return o; };

  // WFRP4e asks "Add Basic Skills?" for an NPC made with no items, and nobody answers on the hidden login (run 1 of
  // this test hung on it, 2026-12-05). A guard answers it "No" while each actor is made, as test-routines.mjs does.
  const noSkills = async (make) => {
    const guard = setInterval(() => {
      for (const el of document.querySelectorAll(".application.dialog, .dialog, dialog")) {
        if (/basic skills/i.test(el.textContent ?? "")) el.querySelector('button[data-action="no"], button[data-button="no"]')?.click();
      }
    }, 250);
    try { return await make(); } finally { clearInterval(guard); }
  };
  let shooter = byName(game.actors, "zz Ranges Shooter");
  if (!shooter) {
    shooter = await noSkills(() => Actor.create({ name: "zz Ranges Shooter", type: "npc", ownership: { default: 0, [P.id]: 3 }, flags: { world: F },
      prototypeToken: { actorLink: true, sight: { enabled: true }, displayName: 30 } }, { skipSpecialisationChoice: true }));
    const bow = await core((i) => i.type === "weapon" && i.name === "Bow") ?? await core((i) => i.type === "weapon" && i.system?.weaponGroup?.value === "bow");
    const thrown = await core((i) => i.type === "weapon" && ["Javelin", "Throwing Axe", "Throwing Knife"].includes(i.name)) ?? await core((i) => i.type === "weapon" && i.system?.weaponGroup?.value === "throwing");
    const pistol = await core((i) => i.type === "weapon" && i.name === "Pistol") ?? await core((i) => i.type === "weapon" && i.system?.weaponGroup?.value === "blackpowder");
    const sword = await core((i) => i.type === "weapon" && i.name === "Hand Weapon");
    const arrow = await core((i) => i.type === "ammunition" && i.name === "Arrow") ?? await core((i) => i.type === "ammunition" && i.system?.ammunitionType?.value === "bow");
    const items = [bow, thrown, pistol, sword].filter(Boolean).map((w) => ({ ...w, system: { ...w.system, equipped: { value: true } } }));
    if (arrow) items.push({ ...arrow, system: { ...arrow.system, quantity: { value: 20 } } });
    items.push({ name: "zz Ranges Far Arrow", type: "ammunition", system: { ammunitionType: { value: "bow" }, range: { value: "+24" }, quantity: { value: 20 } } });
    await shooter.createEmbeddedDocuments("Item", items);
    const b = shooter.items.find((i) => i.type === "weapon" && i.system?.weaponGroup?.value === "bow");
    const a = shooter.items.find((i) => i.type === "ammunition" && i.name !== "zz Ranges Far Arrow");
    if (b && a) await b.update({ "system.currentAmmo.value": a.id });
    out.made.push("actor zz Ranges Shooter");
  }
  let target = byName(game.actors, "zz Ranges Target");
  if (!target) {
    target = await noSkills(() => Actor.create({ name: "zz Ranges Target", type: "npc", flags: { world: F }, prototypeToken: { actorLink: false, displayName: 30 } },
      { skipSpecialisationChoice: true }));
    out.made.push("actor zz Ranges Target");
  }
  const weapons = shooter.items.filter((i) => i.type === "weapon").map((i) => ({ id: i.id, uuid: i.uuid, name: i.name, group: i.system?.weaponGroup?.value,
    ranged: !!i.system?.isRanged, equipped: !!i.system?.isEquipped, bands: i.system?.range?.bands ?? null }));
  const bow = weapons.find((w) => w.group === "bow"), thrown = weapons.find((w) => w.group === "throwing");

  // the targets are placed from the bow's own bands (the Core Bow is Range 50: Extreme ends at 150 yd), so the
  // scenes are made wide enough for a target past Extreme: 100 px a square on the square scene, 50 px a yard gridless
  if (!bow?.bands?.extreme) return { error: "the shooter has no bow with range bands", ...out };
  const BB = bow.bands, even = (y) => Math.max(2, 2 * Math.round(y / 2));
  const pastYd = even(BB.extreme.range[1] + 10);
  const width = Math.max(6000, 550 + (pastYd / 2) * 100 + 500);
  // scenes: square at 2 yd, gridless at 2 yd per 100 px, miles
  const scene = async (name, grid, extra = {}) => {
    let s = byName(game.scenes, name);
    if (!s) {
      s = await Scene.create({ name, width, height: 2400, padding: 0, navigation: false, tokenVision: true,
        grid: { size: 100, ...grid }, environment: { globalLight: { enabled: true } }, flags: { world: F }, ...extra });
      out.made.push(`scene ${name}`);
    }
    return s;
  };
  const sq = await scene("zz Ranges test", { type: 1, distance: 2, units: "yd", diagonals: 4 });
  const gl = await scene("zz Ranges test (gridless)", { type: 0, distance: 2, units: "yd" });
  const mi = await scene("zz Ranges test (miles)", { type: 0, distance: 1, units: "mi" });

  // tokens: the shooter at square (row 10, column 5); targets along row 10 (square) at yards in each band of the bow
  const place = async (s, actor, name, cx, cy, more = {}) => {
    const have = s.tokens.find((t) => t.name === name);
    if (have) return have;
    const td = await actor.getTokenDocument({ name, x: cx - 50, y: cy - 50, ...more });
    const [t] = await s.createEmbeddedDocuments("Token", [td.toObject()]);
    return t;
  };
  const SX = 550, SY = 1050;   // the centre of square (row 10, column 5)
  const lay = async (s, targets) => {
    const shooterTok = await place(s, shooter, "zz Ranges Shooter", SX, SY);
    const tok = {};
    for (const t of targets) tok[t.name] = (await place(s, target, t.name, t.x, t.y, t.more ?? {})).id;
    return { shooter: shooterTok.id, tok };
  };
  // square: whole squares, 2 yd each, straight along the row (no diagonals)
  // each target at the middle of its band, on a whole square; "Past" 10 yd beyond Extreme
  const mid = (b) => even((b.range[0] + b.range[1]) / 2);
  const sqT = [["Point Blank", Math.min(2, BB.pb.range[1])], ["Short", mid(BB.short)], ["Normal", mid(BB.normal)], ["Long", mid(BB.long)],
    ["Extreme", mid(BB.extreme)], ["Past", pastYd]]
    .map(([n, yd]) => ({ name: `zz Target ${n}`, x: SX + (yd / 2) * 100, y: SY, yards: yd }));
  sqT.push({ name: "zz Target Hidden", x: SX + 800, y: SY + 400, more: { hidden: true } });
  sqT.push({ name: "zz Target Walled", x: SX + 800, y: SY - 600 });
  out.square = { id: sq.id, ...(await lay(sq, sqT)), targets: sqT, span: width };
  if (!sq.walls.size) {   // a closed box of sight-blocking walls round the walled target's square
    const x0 = SX + 800 - 100, y0 = SY - 600 - 100, x1 = x0 + 200, y1 = y0 + 200;
    await sq.createEmbeddedDocuments("Wall", [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]].map((c) => ({ c })));
  }
  // gridless: half a yard past each of the bow's edges (in the system's one-yard gap), on rows of their own; 50 px a
  // yard, fanned 0.03 rad apart so every one stays inside the scene (run 3 put one below the edge, and the canvas
  // moved it in). want = the next band's modifier once the gap is closed; gap = the shot at Range + 0.5 yd
  const glT = [["pb", "short"], ["short", "normal"], ["normal", "long"], ["long", "extreme"]].map(([a, b], k) => {
    const yd = BB[a].range[1] + 0.5;
    return { name: `zz Target ${yd} yd`, x: SX + Math.round(yd * 50 * Math.cos(k * 0.03)), y: SY + Math.round(yd * 50 * Math.sin(k * 0.03)), yards: yd,
      want: BB[b].modifier, gap: a === "normal" };
  });
  out.gridless = { id: gl.id, ...(await lay(gl, glT)), targets: glT };
  out.miles = { id: mi.id, ...(await lay(mi, [])) };
  out.actor = { shooter: shooter.id, uuid: shooter.uuid, target: target.id };
  out.weapons = weapons; out.bow = bow ?? null; out.thrown = thrown ?? null;
  out.farArrow = shooter.items.find((i) => i.name === "zz Ranges Far Arrow")?.id ?? null;
  out.arrow = shooter.items.find((i) => i.type === "ammunition" && i.name !== "zz Ranges Far Arrow")?.id ?? null;
  out.playerId = P.id;
  return out;
}

async function activate({ id }) { const s = game.scenes.get(id); await s.activate(); return s.active; }

async function cleanup({ by, before }) {
  const out = [], BIN = "Build bin", at = new Date().toISOString().slice(0, 10);
  const folder = async (type) => game.folders.find((f) => f.type === type && f.name === BIN) ?? await Folder.create({ name: BIN, type });
  if (before && game.scenes.get(before) && !game.scenes.get(before).active) { await game.scenes.get(before).activate(); out.push(`the active scene is "${game.scenes.get(before).name}" again`); }
  for (const s of game.scenes.filter((x) => x.getFlag("world", "rangesTest") && !x.getFlag("world", "buildBin"))) {
    if (s.active) { out.push(`"${s.name}" is the active scene: activate another and run --cleanup again`); continue; }
    const own = s.tokens.map((t) => t.id);
    if (own.length) await s.deleteEmbeddedDocuments("Token", own);
    await s.update({ name: `(bin) ${s.name}`, folder: (await folder("Scene")).id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by, at } });
    out.push(`binned scene "${s.name}" (its ${own.length} test token(s) taken off first)`);
  }
  for (const a of game.actors.filter((x) => x.getFlag("world", "rangesTest") && !x.getFlag("world", "buildBin"))) {
    await a.update({ name: `(bin) ${a.name}`, folder: (await folder("Actor")).id, ownership: { default: 0 }, "flags.world.buildBin": { name: a.name, folder: a.folder?.id ?? null, by, at } });
    out.push(`binned actor "${a.name}"`);
  }
  return out.length ? out : ["nothing of this test left"];
}

// ---------------------------------------------------------------- in the player's page
// Every text Range Finder drew: band labels and target tags, with where each sits on the canvas.
function drawn() {
  const out = { labels: [], tags: [], circles: [] };
  const walk = (o, f) => { f(o); for (const c of o.children ?? []) walk(c, f); };
  const inv = (p) => canvas.stage.worldTransform.applyInverse(p);
  walk(canvas.interface, (o) => {
    if (typeof o.text === "string" && o.worldVisible && / yd/.test(o.text)) {
      const g = inv(o.getGlobalPosition());
      const b = o.parent?.getBounds?.();
      const mid = b ? inv({ x: b.x + b.width / 2, y: b.y + b.height }) : g;
      (/ yd · (✓|✗|[+–-]\d+)/.test(o.text) && !/Point Blank|Short|Long|Extreme/.test(o.text) ? out.tags : out.labels).push({ text: o.text, x: Math.round(mid.x), y: Math.round(mid.y) });
    }
    if (o.geometry?.graphicsData) for (const d of o.geometry.graphicsData) if (d.shape?.radius) out.circles.push(Math.round(d.shape.radius));
  });
  out.circles = [...new Set(out.circles)].sort((a, b) => a - b);
  return out;
}
// The tag that sits over each token (the plate's bottom centre is just above the token's top).
function tagsByToken(names) {
  /* global drawnFn */   // put on the page beside this function (PAGE_HELPERS below)
  const d = (window.__rdrawn = drawnFn());
  const out = {};
  for (const n of names) {
    const t = canvas.tokens.placeables.find((p) => p.document.name === n);
    if (!t) { out[n] = "(no token)"; continue; }
    const near = d.tags.filter((g) => Math.abs(g.x - t.center.x) < 60 && g.y <= t.center.y && g.y > t.center.y - t.h);
    out[n] = near.map((g) => g.text).join(" / ") || null;
  }
  return out;
}

const PAGE_HELPERS = `window.drawnFn = ${drawn.toString()}; window.tagsByToken = ${tagsByToken.toString()};`;

async function pinFromSheet({ uuid, itemUuid, shift }) {
  const actor = fromUuidSync(uuid);
  await actor.sheet.render(true);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let btn = null;
  for (let i = 0; i < 20 && !btn; i++) { await sleep(300); btn = actor.sheet.element?.querySelector?.(`.weapon-list .list-row[data-uuid="${itemUuid}"] .range-finder-btn`); }
  if (!btn) return { error: "no ruler button on that weapon's row" };
  btn.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, shiftKey: !!shift, detail: 1 }));
  await sleep(800);
  return { active: btn.classList.contains("is-active"), shared: btn.classList.contains("is-shared") };
}

// The weapon dialog for one target: what it adds, the band, and the warning line. Closed without rolling.
async function dialogFor({ uuid, itemId, targetName, skipDialog }) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const actor = fromUuidSync(uuid), item = actor.items.get(itemId);
  const t = canvas.tokens.placeables.find((p) => p.document.name === targetName);
  if (!t) return { error: `no token ${targetName}` };
  const warned = [];
  const orig = ui.notifications.warn;
  ui.notifications.warn = function (m, ...rest) { warned.push(String(m)); return orig.call(this, m, ...rest); };
  try {
    if (skipDialog) {
      const test = await actor.setupWeapon(item, { targets: [t], skipDialog: true });
      return { warned, test: !!test, rolled: !!test?.result?.roll };
    }
    const before = new Set(foundry.applications.instances.keys());
    const p = Promise.resolve(actor.setupWeapon(item, { targets: [t] })).catch(() => null);
    let app = null;
    for (let i = 0; i < 30 && !app; i++) {
      await sleep(250);
      app = [...foundry.applications.instances.values()].find((a) => !before.has(a.id) && a.constructor?.name === "WeaponDialog") ?? null;
    }
    if (!app) return { error: "no weapon dialog opened", warned };
    await sleep(600);
    const r = { modifier: Number(app.fields?.modifier) || 0, band: app.context?.rangeBand ?? null, line: app.element?.querySelector?.(".malus-range-warn")?.textContent ?? null, warned };
    await app.close();
    await Promise.race([Promise.resolve(p).catch(() => null), sleep(2000)]);
    return r;
  } finally { ui.notifications.warn = orig; }
}

// ---------------------------------------------------------------- the run
fs.mkdirSync(TMP, { recursive: true });
const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const gm = await Cdp.open(found.page.webSocketDebuggerUrl);
await gm.send("Runtime.enable");
const env = await gm.eval(`({ ready: !!game?.ready, world: game.world?.id, gm: game.user?.isGM, user: game.user?.name,
  players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name), active: game.scenes.active?.id ?? null })`);
if (!env.ready || env.world !== "malus" || !env.gm) { console.log(`FAIL the hidden Claude login is not a GM in Malus: ${JSON.stringify(env)}`); process.exit(1); }
if (env.players.length) { console.log(`FAIL players are logged in (${env.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }

try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "the world is backed up before anything changes", bk);
  info(`backup ${bk.path} (${bk.files} files)`);
} catch (e) { console.log(`FAIL world backup: ${e.message}`); process.exit(1); }

if (CLEANUP_ONLY) {
  let before = null; try { before = JSON.parse(fs.readFileSync(BEFORE, "utf8")).active; } catch {}
  for (const l of await gm.run(cleanup, { by: "weapon ranges test", before })) info(l);
  process.exit(fails ? 1 : 0);
}
if (!fs.existsSync(BEFORE)) fs.writeFileSync(BEFORE, JSON.stringify({ active: env.active, at: new Date().toISOString() }));

// ---------- 6. the GM window: reloaded with the pushed module, no new error ----------
{
  const from = await reloadPage(gm);
  const h = await gm.eval("MalusRanges.health()");
  info(`6. the hidden login: ${JSON.stringify(h)}`);
  check(h.rangeFinder?.active && h.rangeFinder?.version === PIN, `6. Range Finder is on at ${PIN}`, h.rangeFinder);
  check(h.adapter === true, "6. Range Finder uses our WFRP4e piece (the adapter registered at setup)", h);
  check(h.gapFix === true, "6. the band gap fix is on", h);
  const errs = gm.errors(from).filter((e) => /range|malus ranges/i.test(e));
  check(!errs.length, "6. no error from Range Finder or the ranges piece while the GM login loads", errs);
}

const B = await gm.run(build, { player: PLAYER });
if (B.error) { console.log(`FAIL setting up: ${B.error}`); process.exit(1); }
info(`made: ${B.made.join(", ") || "nothing new (an earlier run's)"}; weapons: ${B.weapons.map((w) => `${w.name} (${w.group}${w.bands ? `, extreme to ${w.bands.extreme.range[1]} yd` : ""})`).join(", ")}`);
if (!B.bow?.bands) { console.log("FAIL the test shooter has no Core bow with range bands"); process.exit(1); }
check(B.bow.bands.short.range[0] === B.bow.bands.pb.range[1], "5. on the GM login the bow's bands meet (Short starts where Point Blank ends)", B.bow.bands);
await gm.run(activate, { id: B.square.id });

// ---------- the player's brand-new browser ----------
if (!fs.existsSync(EDGE)) { console.log(`FAIL no Edge at ${EDGE}`); process.exit(1); }
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "malus-ranges-player-"));
const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PLAYER_PORT}`, `--user-data-dir=${profile}`, "--mute-audio",
  "--window-size=1600,1000", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore", detached: false });
let pl = null;
const pageAt = async (prefix) => {
  for (let i = 0; i < 60; i++) {
    try { const ps = await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
    await sleep(1000);
  }
  throw new Error(`the headless Edge has no page at ${prefix}`);
};
try {
  const join = await Cdp.open((await pageAt(`${FOUNDRY}/join`)).webSocketDebuggerUrl);
  await sleep(2000);
  const joined = await join.eval(`(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
    const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
    if (!s) return "no join form";
    const o = [...s.options].find((o) => o.value === ${JSON.stringify(B.playerId)});
    if (!o || o.disabled) return "${PLAYER} cannot be picked on the join form";
    s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(300);
    (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
    return "joining"; })()`);
  join.close();
  if (joined !== "joining") throw new Error(joined);
  pl = await Cdp.open((await pageAt(`${FOUNDRY}/game`)).webSocketDebuggerUrl);
  for (let i = 0; i < 90 && !(await ready(pl)); i++) await sleep(1000);
  await sleep(4000);

  // ---------- 15. the first load sets outline only ----------
  const look1 = await pl.eval(`({ style: game.settings.get("range-finder", "bandStyle"), set: game.settings.get("malus-narrator", "rangesLookSet"), look: MalusRanges.state.look })`);
  check(look1.style === "outline" && look1.set === true, "15. the first load in a brand-new browser sets the band style to outline only", look1);

  // ---------- 6. the player's window: a reload with errors watched ----------
  await pl.eval(`game.settings.set("range-finder", "bandStyle", "fill")`);
  const from = await reloadPage(pl);
  const errs = pl.errors(from).filter((e) => /range|malus ranges/i.test(e));
  check(!errs.length, "6. no error from Range Finder or the ranges piece while the player's window loads", errs);
  const look2 = await pl.eval(`game.settings.get("range-finder", "bandStyle")`);
  check(look2 === "fill", "15. a player's own pick (filled bands) stays after a reload", look2);
  await pl.eval(`game.settings.set("range-finder", "bandStyle", "outline")`);
  const ph = await pl.eval("MalusRanges.health()");
  check(ph.adapter && ph.gapFix, "6. the player's window has the adapter and the band fix", ph);
  await pl.eval(PAGE_HELPERS);
  await pl.eval(`(async () => { for (let i = 0; i < 40 && canvas.scene?.id !== ${JSON.stringify(B.square.id)}; i++) await new Promise((r) => setTimeout(r, 500)); return canvas.scene?.id; })()`);
  const onScene = await pl.eval("canvas.ready && canvas.scene?.name");
  check(onScene === "zz Ranges test", "the player's window shows the square test scene", onScene);
  // the whole row of targets in view (the scene's width follows the bow's reach)
  await pl.eval(`canvas.animatePan({ x: ${Math.round(B.square.span / 2)}, y: 1050, scale: Math.min(0.28, window.innerWidth / (${B.square.span} + 300)), duration: 0 })`);

  // ---------- 7. the sheet's ruler buttons and the token's list ----------
  const sheet = await pl.run(async ({ uuid }) => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const a = fromUuidSync(uuid);
    await a.sheet.render(true); await sleep(1500);
    const rows = [...a.sheet.element.querySelectorAll(".weapon-list .list-row[data-uuid]")].map((r) => {
      const i = a.items.find((x) => x.uuid === r.dataset.uuid);
      return { name: i?.name, ranged: !!i?.system?.isRanged, button: !!r.querySelector(".range-finder-btn") };
    });
    await a.sheet.close();
    return rows;
  }, { uuid: B.actor.uuid });
  info(`7. sheet rows: ${JSON.stringify(sheet)}`);
  const rangedRows = sheet.filter((r) => r.ranged), meleeRows = sheet.filter((r) => !r.ranged);
  check(rangedRows.length >= 2 && rangedRows.every((r) => r.button), "7. every equipped ranged or thrown weapon on the Combat tab has the ruler button", rangedRows);
  check(meleeRows.every((r) => !r.button), "7. no melee weapon has a ruler button", meleeRows);
  const hud = await pl.run(async ({ id }) => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const t = canvas.tokens.get(id);
    t.control({ releaseOthers: true });
    await canvas.hud.token.bind(t); await sleep(800);
    const b = document.querySelector("#token-hud .range-finder-hud-btn");
    if (!b) return { error: "no ruler in the token HUD" };
    b.click(); await sleep(600);
    const rows = [...document.querySelectorAll("#range-finder-hud-list .range-finder-hud-row")].map((r) => `${r.querySelector(".name")?.textContent} | ${r.querySelector(".range")?.textContent}`);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await canvas.hud.token.close(); t.release();
    return { rows };
  }, { id: B.square.shooter });
  info(`7. token list: ${JSON.stringify(hud)}`);
  check(!!hud.rows?.some((r) => B.thrown && r.startsWith(B.thrown.name)), `7. the token's right-click list holds the thrown weapon (${B.thrown?.name ?? "none found"})`, hud);

  // ---------- 8 and 9. pin the bow: five labelled outlines, a tag on each target equal to the dialog ----------
  const pin = await pl.run(pinFromSheet, { uuid: B.actor.uuid, itemUuid: B.bow.uuid });
  check(pin.active && !pin.shared, "8. a click on the bow's ruler pins its range, for this player only", pin);
  await sleep(1000);
  const want = (() => { const b = B.bow.bands, f = (n) => (!n ? "" : `${n < 0 ? "–" : "+"}${Math.abs(n)}`);
    return [["Point Blank", b.pb], ["Short", b.short], ["", b.normal], ["Long", b.long], ["Extreme", b.extreme]].map(([n, x]) => [n, `${x.range[1]} yd`, f(x.modifier)].filter(Boolean).join(" · ")); })();
  let d = await pl.eval("drawnFn()");
  info(`8. labels drawn: ${d.labels.map((l) => l.text).join(" | ")}`);
  check(want.every((w) => d.labels.some((l) => l.text === w)), `8. the five bands are drawn on the squares, labelled ${want.join(" | ")}`, d.labels.map((l) => l.text));
  const names = B.square.targets.map((t) => t.name);
  const tags = await pl.eval(`tagsByToken(${JSON.stringify(names)})`);
  info(`9. tags: ${JSON.stringify(tags)}`);
  for (const t of B.square.targets.filter((x) => x.yards !== undefined)) {
    const dl = await pl.run(dialogFor, { uuid: B.actor.uuid, itemId: B.bow.id, targetName: t.name });
    const tag = tags[t.name] ?? "";
    const m = /· (✓|✗|[+–]\d+)/.exec(tag)?.[1];
    const tagMod = m === "✓" ? 0 : m === "✗" ? "out" : Number(String(m).replace("–", "-"));
    if (t.name.endsWith("Past")) {
      check(m === "✗", `9. ${t.name} (${t.yards} yd, past Extreme) has the ✗ tag`, tag);
      check(!!dl.line && /cannot reach/.test(dl.line), "13. the weapon dialog on the target past Extreme carries the warning line", dl);
      check(dl.warned?.some((w) => /cannot reach/.test(w)), "13. the shooter's own screen got the plain warning (from the sheet's roll)", dl.warned);
    } else check(tagMod === dl.modifier && tag.startsWith(`${t.yards} yd`), `9. ${t.name} (${t.yards} yd): tag "${tag}" = the dialog's ${dl.modifier} (band ${dl.band})`, dl);
  }
  // ---------- 10. no tag on a hidden token or one behind walls ----------
  const vis = await pl.eval(`({ hidden: canvas.tokens.placeables.find((p) => p.document.name === "zz Target Hidden")?.visible ?? null,
    walled: canvas.tokens.placeables.find((p) => p.document.name === "zz Target Walled")?.visible ?? null })`);
  check(!tags["zz Target Hidden"] && vis.hidden !== true, "10. a hidden token gets no tag in the player's window", { tag: tags["zz Target Hidden"], visible: vis.hidden });
  check(!tags["zz Target Walled"] && vis.walled === false, "10. a token behind walls the player cannot see gets no tag", { tag: tags["zz Target Walled"], visible: vis.walled });

  // ---------- 13. the gold button's way (setupWeapon with skipDialog): warned, the test still made ----------
  const gold = await pl.run(dialogFor, { uuid: B.actor.uuid, itemId: B.bow.id, targetName: "zz Target Past", skipDialog: true });
  check(gold.test && gold.warned?.some((w) => /cannot reach/.test(w)), "13. a roll with no dialog (the gold button's way) warns too, and its test is still made (nothing blocked)", gold);

  // ---------- 9. an Engaged shooter: no bonus on the tags ----------
  await gm.run(async ({ uuid }) => { const a = fromUuidSync(uuid); try { await a.toggleStatusEffect("engaged", { active: true }); } catch { await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Engaged", statuses: ["engaged"], flags: { world: { rangesTest: true } } }]); } return a.statuses.has("engaged"); }, { uuid: B.actor.uuid });
  await sleep(1500);
  const etags = await pl.eval(`tagsByToken(["zz Target Point Blank", "zz Target Short", "zz Target Long"])`);
  check(/· ✓/.test(etags["zz Target Point Blank"] ?? "") && /· ✓/.test(etags["zz Target Short"] ?? "") && /· –10/.test(etags["zz Target Long"] ?? ""),
    "9. an Engaged shooter's tags show no bonus (Point Blank and Short ✓), the penalties stay", etags);
  const edl = await pl.run(dialogFor, { uuid: B.actor.uuid, itemId: B.bow.id, targetName: "zz Target Point Blank" });
  check(edl.modifier === 0, "9. and the dialog adds nothing for the Engaged shooter at Point Blank", edl);
  await gm.run(async ({ uuid }) => { const a = fromUuidSync(uuid); try { await a.toggleStatusEffect("engaged", { active: false }); } catch {}
    // read afresh: the toggle may already have deleted it; a second delete of the same effect throws
    for (const e of a.effects.filter((x) => x.statuses?.has?.("engaged")).map((x) => x.id)) { try { await a.effects.get(e)?.delete(); } catch {} }
    return a.statuses.has("engaged"); }, { uuid: B.actor.uuid });
  await sleep(1000);

  // ---------- 16. a picture of the square test scene with the bow pinned ----------
  const shot = async (file) => { const r = await pl.send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(file, Buffer.from(r.data, "base64")); return file; };
  info(`16. picture (square grid, bow pinned): ${await shot(path.join(TMP, "ranges-square.png"))}`);

  // ---------- 11. new ammunition moves the bands ----------
  if (B.farArrow) {
    await gm.run(async ({ uuid, bow, ammo }) => { await fromUuidSync(uuid).items.get(bow).update({ "system.currentAmmo.value": ammo }); }, { uuid: B.actor.uuid, bow: B.bow.id, ammo: B.farArrow });
    await sleep(2000);
    d = await pl.eval("drawnFn()");
    const far = await pl.eval(`fromUuidSync(${JSON.stringify(B.actor.uuid)}).items.get(${JSON.stringify(B.bow.id)}).system.range.bands.extreme.range[1]`);
    check(far > B.bow.bands.extreme.range[1] && d.labels.some((l) => l.text === `Extreme · ${far} yd · –30`), `11. an arrow with a longer range moves the rings (Extreme now ${far} yd)`, d.labels.map((l) => l.text));
    await gm.run(async ({ uuid, bow, ammo }) => { await fromUuidSync(uuid).items.get(bow).update({ "system.currentAmmo.value": ammo ?? "" }); }, { uuid: B.actor.uuid, bow: B.bow.id, ammo: B.arrow });
    await sleep(1500);
  } else info("11. no test arrow on the shooter: skipped");

  // ---------- 12. the GM draws nothing until Shift+click; Esc clears both ----------
  const gmCanvas = await gm.eval(`(async () => { await game.scenes.get(${JSON.stringify(B.square.id)}).view(); await new Promise((r) => setTimeout(r, 3000)); return !!canvas?.ready; })()`).catch(() => false);
  if (!gmCanvas) info("12. the hidden Claude login draws no canvas, so the GM side of check 12 is left for Dustin's Gamemaster window at the next sandbox night");
  else {
    await gm.eval(PAGE_HELPERS);
    const g1 = await gm.eval("drawnFn().labels.length");
    check(g1 === 0, "12. while the player's pin is theirs alone the GM window draws nothing", g1);
    const sh = await pl.run(pinFromSheet, { uuid: B.actor.uuid, itemUuid: B.bow.uuid, shift: true });
    await sleep(1500);
    const g2 = await gm.eval("drawnFn().labels.length");
    check(sh.shared && g2 >= 5, "12. after Shift+click the GM window draws the shared range", { sh, labels: g2 });
  }
  for (const type of ["keyDown", "keyUp"]) await pl.send("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await sleep(1500);
  const p0 = await pl.eval("drawnFn().labels.length"), g0 = gmCanvas ? await gm.eval("drawnFn().labels.length") : 0;
  check(p0 === 0 && g0 === 0, "12. Esc clears the range in the player's window" + (gmCanvas ? " and the GM's" : ""), { player: p0, gm: g0 });

  // ---------- 5 and 8. the gridless scene: the gap, then the fix; the rings ----------
  await gm.run(activate, { id: B.gridless.id });
  await pl.eval(`(async () => { for (let i = 0; i < 40 && canvas.scene?.id !== ${JSON.stringify(B.gridless.id)}; i++) await new Promise((r) => setTimeout(r, 500)); await new Promise((r) => setTimeout(r, 2000)); return canvas.scene?.name; })()`);
  await pl.eval("canvas.animatePan({ x: 1500, y: 1100, scale: 0.4, duration: 0 })");
  const gapNames = B.gridless.targets.map((t) => t.name);
  await pl.eval(`(MalusRanges.test.gapFix(false), fromUuidSync(${JSON.stringify(B.actor.uuid)}).reset(), true)`);
  for (const t of B.gridless.targets) {
    const dl = await pl.run(dialogFor, { uuid: B.actor.uuid, itemId: B.bow.id, targetName: t.name });
    info(`5. without the fix, ${t.name}: the dialog adds ${dl.modifier} (band ${dl.band})`);
    if (t.gap) check(dl.modifier === 0 && !dl.band, `5. without the fix a shot at Range + 0.5 yd (${t.yards}) gets no range modifier: the gap is real`, dl);
  }
  await pl.eval(`(MalusRanges.test.gapFix(true), fromUuidSync(${JSON.stringify(B.actor.uuid)}).reset(), true)`);
  for (const t of B.gridless.targets) {
    const dl = await pl.run(dialogFor, { uuid: B.actor.uuid, itemId: B.bow.id, targetName: t.name });
    check(dl.modifier === t.want, `5. with the fix a shot at ${t.yards} yd gets ${t.want}`, dl);
  }
  const gpin = await pl.run(pinFromSheet, { uuid: B.actor.uuid, itemUuid: B.bow.uuid });
  await sleep(1200);
  d = await pl.eval("drawnFn()");
  const gtags = await pl.eval(`tagsByToken(${JSON.stringify(gapNames)})`);
  info(`8. gridless: circles ${d.circles.join(", ")} px; tags ${JSON.stringify(gtags)}`);
  const radii = [B.bow.bands.pb, B.bow.bands.short, B.bow.bands.normal, B.bow.bands.long, B.bow.bands.extreme].map((x) => 50 + x.range[1] * 50);
  check(gpin.active && radii.every((r) => d.circles.includes(r)), `8. on a gridless map five rings at the token's edge plus yards x 50 px (${radii.join(", ")})`, d.circles);
  check(gapNames.every((n) => { const t = B.gridless.targets.find((x) => x.name === n); const m = /· (✓|[+–]\d+)/.exec(gtags[n] ?? "")?.[1]; return (m === "✓" ? 0 : Number(String(m).replace("–", "-"))) === t.want; }),
    "9. the gridless tags give the fixed modifiers too", gtags);
  info(`16. picture (gridless, bow pinned): ${await shot(path.join(TMP, "ranges-gridless.png"))}`);
  for (const type of ["keyDown", "keyUp"]) await pl.send("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });

  // ---------- 14. a map in miles: the list offers no ring ----------
  await gm.run(activate, { id: B.miles.id });
  await pl.eval(`(async () => { for (let i = 0; i < 40 && canvas.scene?.id !== ${JSON.stringify(B.miles.id)}; i++) await new Promise((r) => setTimeout(r, 500)); await new Promise((r) => setTimeout(r, 2000)); return canvas.scene?.name; })()`);
  const mhud = await pl.run(async ({ id }) => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const t = canvas.tokens.get(id);
    if (!t) return { error: "no shooter token on the miles scene" };
    t.control({ releaseOthers: true }); await canvas.hud.token.bind(t); await sleep(800);
    document.querySelector("#token-hud .range-finder-hud-btn")?.click(); await sleep(600);
    const rows = [...document.querySelectorAll("#range-finder-hud-list .range-finder-hud-row")].map((r) => ({ text: r.textContent, off: r.classList.contains("is-disabled") }));
    if (rows[0]) document.querySelector("#range-finder-hud-list .range-finder-hud-row")?.click();
    await sleep(800);
    const labels = window.drawnFn().labels.length;
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await canvas.hud.token.close(); t.release();
    return { rows, labels };
  }, { id: B.miles.shooter });
  check(!mhud.error && mhud.labels === 0 && mhud.rows.every((r) => r.off), "14. on a map in miles the token's list offers no ring (each weapon greyed, with the note)", mhud);
} catch (e) {
  fail("the player-browser checks ran to the end", String(e?.message ?? e));
} finally {
  try { pl?.close(); } catch {}
  try {
    const v = await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json/version`)).json();
    const ws = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
  } catch {}
  try { child.kill(); } catch {}
  await sleep(2000);
  try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch { info(`the player profile stays in ${profile}`); }
  const before = JSON.parse(fs.readFileSync(BEFORE, "utf8")).active;
  if (KEEP) {
    if (before) await gm.run(async ({ id }) => { if (game.scenes.get(id)) await game.scenes.get(id).activate(); }, { id: before });
    info("--keep: the test scenes and actors stay; run with --cleanup to bin them");
  } else {
    for (const l of await gm.run(cleanup, { by: "weapon ranges test", before })) info(l);
    try { fs.rmSync(BEFORE); } catch {}
  }
  gm.close();
}
console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
process.exit(fails ? 1 : 0);
