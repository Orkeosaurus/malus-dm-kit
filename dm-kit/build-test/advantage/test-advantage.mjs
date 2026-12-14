// Advantage tokens on the map (issue #86): the real test in Foundry, for the PC step.
// Brief: project-files/briefs/advantage-tokens.md ("How to check it worked", "The PC step": the probe's six points, then
// the checks). Code: malus-narrator/advantage.js and advantage-engine.js, combat.js (the banner), do.js (the line).
//
//   node dm-kit/build-test/advantage/test-advantage.mjs             the probe and the checks, then the clean-up
//   node dm-kit/build-test/advantage/test-advantage.mjs --keep      the same, leaving the test scene and actors for a look
//   node dm-kit/build-test/advantage/test-advantage.mjs --cleanup   only the clean-up: bins what a run left
//   ... --no-scripts                                                skips probe 4 (reading every owned module's item scripts)
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), NO player logged in (it
// logs "Dustin (Player)" in from a brand-new headless Edge profile and makes the test scene the active one for a
// while), the push taken in (the narrator module is a link). Run it from the clone's top folder: it backs the world up
// first (tools/world-cli/pc.mjs backupWorld).
// What it makes, all flagged world.advantageTest and binned by the clean-up (moved to "Build bin", never deleted): the
// sandbox scene "zz Advantage test" (square grid, 2 yd a square) and three actors copied from the Core bestiary:
// "zz Adv Player" (linked, owned by "Dustin (Player)"), "zz Adv Foe" (unlinked: tokens "zz Adv Foe 1" and the hidden
// "zz Adv Foe 2") and "zz Adv Big" (a 2 by 2 token). The clean-up puts the scene that was active back and the chips'
// setting on. The fight is quiet: nothing goes to the DM (MalusRoundEnd.quiet, MalusFight quiet, the counter held).
// Advantage is moved the way the rules' code moves it (the system's modifyAdvantage and setAdvantage, which fight.js,
// npc.js and panel.js call); one real attack by the fight engine is tried too, and reported.
// A picture of the test scene from the player's window goes to the temp folder malus-advantage-test; it shows a test
// scene only, so it may go to Dustin.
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
const PLAYER_PORT = 9339;
const BRIDGE = "http://127.0.0.1:30777";
const TMP = path.join(os.tmpdir(), "malus-advantage-test"), BEFORE = path.join(TMP, "before.json");
const ARGS = process.argv.slice(2);
const CLEANUP_ONLY = ARGS.includes("--cleanup"), KEEP = ARGS.includes("--keep"), NO_SCRIPTS = ARGS.includes("--no-scripts");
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
  // for its effect only: a document handed back cannot cross the wire ("Object reference chain is too long")
  act(expression, ms) { return this.eval(`Promise.resolve(${expression}).then(() => null)`, ms); }
  run(fn, arg = null, ms) { return this.eval(`(${fn.toString()})(${JSON.stringify(arg)})`, ms); }
  errors(from = 0) {
    return this.events.slice(from).flatMap((e) => {
      if (e.method === "Runtime.exceptionThrown") return [e.params.exceptionDetails?.exception?.description ?? e.params.exceptionDetails?.text ?? "exception"];
      if (e.method === "Runtime.consoleAPICalled" && e.params.type === "error") return [(e.params.args ?? []).map((a) => a.value ?? a.description ?? "").join(" ")];
      return [];
    }).map((s) => String(s).split("\n")[0].slice(0, 300));
  }
  close() { try { this.ws.close(); } catch {} }
}
const ready = (c) => c.eval("!!globalThis.game?.ready && !!globalThis.MalusAdvantage && !!globalThis.canvas?.ready", 5000).catch(() => false);
async function reloadPage(c, ms = 120000) {
  const from = c.events.length;
  await c.send("Runtime.enable"); await c.send("Page.enable").catch(() => null);
  await c.send("Page.reload", { ignoreCache: true }).catch(() => null);
  await sleep(4000);
  for (const end = Date.now() + ms; Date.now() < end; await sleep(1500)) if (await ready(c)) { await sleep(4000); return from; }
  throw new Error("the page did not come back ready after a reload (is advantage.js loaded?)");
}

// ---------------------------------------------------------------- in the GM (hidden Claude login) page
async function build({ player }) {
  const F = { advantageTest: true, tutorial: true };
  const byName = (c, n) => c.find((d) => d.name === n && d.getFlag("world", "advantageTest") && !d.getFlag("world", "buildBin")) ?? null;
  const out = { made: [] };
  const P = game.users.getName(player);
  if (!P) return { error: `no user "${player}"` };
  const pack = game.packs.get("wfrp4e-core.actors");
  if (!pack) return { error: "no wfrp4e-core.actors pack" };
  const idx = await pack.getIndex();
  const core = async (names) => { for (const n of names) { const e = idx.find((i) => i.name === n); if (e) { const o = (await pack.getDocument(e._id)).toObject(); delete o._id; return o; } } return null; };
  const make = async (name, from, more = {}) => {
    let a = byName(game.actors, name);
    if (a) return a;
    const base = await core(from);
    if (!base) return null;
    a = await Actor.create({ ...base, name, folder: null, ownership: { default: 0, ...(more.owner ? { [more.owner]: 3 } : {}) }, flags: { ...(base.flags ?? {}), world: F },
      prototypeToken: { ...(base.prototypeToken ?? {}), name, actorLink: !!more.link, displayName: 30, sight: { enabled: true }, ...(more.token ?? {}) } }, { skipSpecialisationChoice: true });
    out.made.push(`actor ${name}`);
    return a;
  };
  const pc = await make("zz Adv Player", ["Goblin", "Human"], { owner: P.id, link: true });
  const foe = await make("zz Adv Foe", ["Goblin", "Human"]);
  const big = await make("zz Adv Big", ["Troll", "Ogre", "Goblin"], { token: { width: 2, height: 2 } });
  if (!pc || !foe || !big) return { error: "the Core bestiary gave no Goblin, Human or Troll to copy", ...out };
  let s = byName(game.scenes, "zz Advantage test");
  if (!s) {
    s = await Scene.create({ name: "zz Advantage test", width: 2400, height: 1600, padding: 0, navigation: false, tokenVision: true,
      grid: { size: 100, type: 1, distance: 2, units: "yd" }, environment: { globalLight: { enabled: true } }, flags: { world: F } });
    out.made.push("scene zz Advantage test");
  }
  const place = async (actor, name, x, y, more = {}) => {
    const have = s.tokens.find((t) => t.name === name);
    if (have) { await have.update({ x, y, ...more }); return have; }
    const td = await actor.getTokenDocument({ name, x, y, ...more });
    const [t] = await s.createEmbeddedDocuments("Token", [td.toObject()]);
    return t;
  };
  const tPc = await place(pc, "zz Adv Player", 800, 700, { hidden: false });
  const tFoe = await place(foe, "zz Adv Foe 1", 1100, 700, { hidden: false });
  const tHid = await place(foe, "zz Adv Foe 2", 1100, 1000, { hidden: true });
  const tBig = await place(big, "zz Adv Big", 1400, 600, { hidden: false, width: 2, height: 2 });
  for (const t of [tPc, tFoe, tHid, tBig]) { try { await t.actor.setAdvantage(0); } catch {} }
  out.scene = s.id; out.playerId = P.id;
  out.tok = { pc: tPc.id, foe: tFoe.id, hid: tHid.id, big: tBig.id };
  out.uuid = { pc: tPc.actor.uuid, foe: tFoe.actor.uuid, hid: tHid.actor.uuid, big: tBig.actor.uuid };
  out.links = { pc: tPc.actorLink, foe: tFoe.actorLink };
  out.max = game.settings.get("wfrp4e", "advantagemax");
  return out;
}
async function activate({ id }) {
  const s = game.scenes.get(id); await s.activate();
  for (let i = 0; i < 60 && !(canvas.ready && canvas.scene?.id === id); i++) await new Promise((r) => setTimeout(r, 250));
  return canvas.scene?.id === id;
}
async function cleanup({ by, before }) {
  const out = [], BIN = "Build bin", at = new Date().toISOString().slice(0, 10);
  const folder = async (type) => game.folders.find((f) => f.type === type && f.name === BIN) ?? await Folder.create({ name: BIN, type });
  for (const c of game.combats.filter((c) => c.getFlag("world", "advantageTest"))) { try { await c.delete(); out.push("ended the test fight"); } catch {} }
  try { if (game.settings.get("malus-narrator", "advantageChips") === false) { await game.settings.set("malus-narrator", "advantageChips", true); out.push("the chips' setting is on again"); } } catch {}
  try { if (globalThis.MalusRoundEnd) MalusRoundEnd.quiet = false; if (globalThis.MalusRounds) MalusRounds.hold = false; await MalusFight?.ask?.("quiet", false); } catch {}
  if (before && game.scenes.get(before) && !game.scenes.get(before).active) { await game.scenes.get(before).activate(); out.push(`the active scene is "${game.scenes.get(before).name}" again`); }
  for (const s of game.scenes.filter((x) => x.getFlag("world", "advantageTest") && !x.getFlag("world", "buildBin"))) {
    if (s.active) { out.push(`"${s.name}" is the active scene: activate another and run --cleanup again`); continue; }
    const own = s.tokens.map((t) => t.id);
    if (own.length) await s.deleteEmbeddedDocuments("Token", own);
    await s.update({ name: `(bin) ${s.name}`, folder: (await folder("Scene")).id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by, at } });
    out.push(`binned scene "${s.name}" (its ${own.length} test token(s) taken off first)`);
  }
  for (const a of game.actors.filter((x) => x.getFlag("world", "advantageTest") && !x.getFlag("world", "buildBin"))) {
    await a.update({ name: `(bin) ${a.name}`, folder: (await folder("Actor")).id, ownership: { default: 0 }, "flags.world.buildBin": { name: a.name, folder: a.folder?.id ?? null, by, at } });
    out.push(`binned actor "${a.name}"`);
  }
  return out.length ? out : ["nothing of this test left"];
}
async function startFight({ scene, toks }) {
  const s = game.scenes.get(scene);
  for (const c of game.combats.filter((c) => c.getFlag("world", "advantageTest"))) await c.delete();
  const others = game.combats.filter((c) => c.scene?.id === scene && (c.started || c.combatants.size));
  if (others.length) return { error: "an encounter is already on the tracker on the test scene" };
  try { if (globalThis.MalusRoundEnd) { MalusRoundEnd.quiet = true; MalusRoundEnd.lines = []; } if (globalThis.MalusRounds) MalusRounds.hold = true; } catch {}
  try { await MalusFight.ask("quiet", true); } catch {}
  const c = await Combat.create({ scene, active: true, flags: { world: { advantageTest: true } } });
  const made = await c.createEmbeddedDocuments("Combatant", toks.map((id) => { const t = s.tokens.get(id); return { tokenId: t.id, sceneId: scene, actorId: t.actorId, hidden: t.hidden }; }));
  for (const [i, cb] of made.entries()) await c.setInitiative(cb.id, 40 - i * 5);
  try { await globalThis.MalusRoundEnd?.view?.(c); } catch {}
  await c.startCombat();
  await new Promise((r) => setTimeout(r, 2500));
  return { id: c.id, round: c.round, tableGM: !!globalThis.MalusFight?.tableGM?.(), gms: game.users.filter((u) => u.active && u.isGM).map((u) => u.name) };
}
// a number on an actor, the way the named route writes it
async function adv({ uuid, op, n }) {
  const a = fromUuidSync(uuid);
  const t0 = Date.now();
  if (op === "modify") await a.modifyAdvantage(n);
  else if (op === "set") await a.setAdvantage(n);
  else if (op === "bare") await a.update({ "system.status.advantage.value": n });
  return { value: Number(a.system.status.advantage.value), ms: Date.now() - t0 };
}
const valueOf = ({ uuid }) => Number(fromUuidSync(uuid)?.system?.status?.advantage?.value ?? -1);

// ---------------------------------------------------------------- in either page
// what this window draws on these tokens, once it matches `want` ({id: n}) or after `ms`
async function chips({ ids, want = null, ms = 4000 }) {
  const read = () => Object.fromEntries(ids.map((id) => {
    const t = canvas.tokens?.get(id);
    if (!t) return [id, { missing: true }];
    const s = MalusAdvantage.stateOf(t);
    return [id, { ...s, sheet: Number(t.actor?.system?.status?.advantage?.value ?? 0), tokenVisible: !!t.visible }];
  }));
  const shown = (s) => (s.label ? Number(s.label) : s.chips);
  const t0 = Date.now();
  let now = read();
  while (want && Date.now() - t0 < ms && !Object.entries(want).every(([id, n]) => now[id] && !now[id].missing && shown(now[id]) === n)) {
    await new Promise((r) => setTimeout(r, 50)); now = read();
  }
  return { state: now, ms: Date.now() - t0 };
}
function banner() {
  const el = document.getElementById("malus-combat");
  if (!el || el.hidden) return null;
  return [...el.querySelectorAll(".mc-order li")].map((li) => ({ who: li.title, name: li.querySelector("span")?.textContent ?? "", adv: li.querySelector(".mc-adv")?.textContent ?? null }));
}
// the three hand routes in a player's window, each tried through its own box; then a bare update, as all three send
async function handRoutes({ uuid, tokenId }) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const a = fromUuidSync(uuid), out = { notices: [], routes: {} };
  const orig = ui.notifications.info;
  ui.notifications.info = function (m, ...rest) { out.notices.push(String(m)); return orig.call(this, m, ...rest); };
  const stopped = () => MalusAdvantage.seen().stopped;
  const before = Number(a.system.status.advantage.value);
  const route = async (name, fn) => {
    const s0 = stopped();
    let drove = "not found";
    try { drove = await fn(); } catch (e) { drove = `error: ${e.message}`; }
    await sleep(1500);
    out.routes[name] = { drove, stopped: stopped() - s0, value: Number(a.system.status.advantage.value) };
  };
  try {
    await route("sheet", async () => {
      await a.sheet.render(true);
      let box = null;
      for (let i = 0; i < 20 && !box; i++) { await sleep(300); box = a.sheet.element?.querySelector?.('input[name="system.status.advantage.value"]'); }
      if (!box) { try { await a.sheet.close(); } catch {} return "no Advantage box on the sheet (the combat tab was not drawn)"; }
      box.value = String(before + 3); box.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(1200);
      try { await a.sheet.close(); } catch {}
      return "typed";
    });
    await route("token HUD", async () => {
      const t = canvas.tokens.get(tokenId);
      canvas.hud.token.bind(t);
      let box = null;
      for (let i = 0; i < 15 && !box; i++) { await sleep(200); box = canvas.hud.token.element?.querySelector?.('.attribute.bar2 input, input[name="bar2.value"]'); }
      if (!box) { try { canvas.hud.token.close(); } catch {} return "no bar 2 box on the token HUD"; }
      box.value = String(before + 4);
      box.dispatchEvent(new Event("change", { bubbles: true })); box.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      await sleep(1200);
      try { canvas.hud.token.close(); } catch {}
      return "typed";
    });
    await route("roll dialog", async () => {
      const had = new Set(foundry.applications.instances.keys());
      const p = Promise.resolve(a.setupCharacteristic("ws", {})).catch(() => null);
      let app = null, box = null;
      for (let i = 0; i < 30 && !box; i++) {
        await sleep(250);
        app = [...foundry.applications.instances.values()].find((x) => !had.has(x.id) && x.element?.querySelector?.("[name='advantage']")) ?? null;
        box = app?.element?.querySelector?.("[name='advantage']") ?? null;
      }
      if (!box) return "no roll dialog with an Advantage box opened";
      box.value = String(before + 5); box.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(1500);
      const shows = app.element?.querySelector?.("[name='advantage']")?.value ?? null;
      try { await app.close(); } catch {}
      await Promise.race([p, sleep(2000)]);
      return `typed (the dialog's box then read ${shows})`;
    });
    await route("a bare update (what all three send)", async () => { await a.update({ "system.status.advantage.value": before + 2 }); return "sent"; });
    // a bare update that carries another key too: the other key is written, Advantage is not
    const name0 = a.prototypeToken?.flags?.world?.advTestMark ?? null;
    const s0 = stopped();
    await a.update({ "system.status.advantage.value": before + 2, "flags.world.advTestMark": Date.now() });
    await sleep(1200);
    out.mixed = { stopped: stopped() - s0, value: Number(a.system.status.advantage.value), otherKeyWritten: !!a.getFlag("world", "advTestMark"), name0 };
    // code's own change from this window: a charge's +1 (panel.js calls modifyAdvantage), then taken back as a cancelled roll does
    const m0 = MalusAdvantage.seen().marked;
    await a.modifyAdvantage(1); await sleep(800);
    const up = Number(a.system.status.advantage.value);
    await a.modifyAdvantage(-1); await sleep(800);
    out.code = { up, back: Number(a.system.status.advantage.value), marked: MalusAdvantage.seen().marked - m0 };
  } finally { ui.notifications.info = orig; }
  out.before = before; out.after = Number(a.system.status.advantage.value); out.wrapped = MalusAdvantage.wrapped();
  return out;
}
// probe 2: does an update option set here reach updateActor there? Arms a listener; read() gives what it saw.
function armOptions() {
  window.__advSeen = [];
  if (!window.__advHook) window.__advHook = Hooks.on("updateActor", (a, ch, o) => {
    if (foundry.utils.hasProperty(ch, "system.status.advantage.value")) window.__advSeen.push({ name: a.name, mark: o?.malusAdvantage === true, deltaAdv: o?.deltaAdv ?? null });
  });
  return true;
}
// probe 4: scripts in the owned modules that write Advantage, read from built documents
async function scripts() {
  const out = { packs: 0, docs: 0, viaCall: 0, bare: [], errors: [] };
  const scan = (owner, where) => {
    for (const e of owner.effects ?? []) {
      for (const sc of e.system?.scriptData ?? []) {
        const src = String(sc.script ?? "");
        if (/(set|modify)Advantage\s*\(/.test(src)) out.viaCall++;
        if (/status\.advantage/.test(src) && /\.update\s*\(/.test(src)) out.bare.push(`${where} / ${e.name} / ${sc.label ?? sc.trigger ?? "script"}`);
      }
    }
  };
  for (const p of game.packs) {
    if (!["Item", "Actor"].includes(p.documentName) || !/^wfrp4e/.test(p.metadata.packageName ?? "")) continue;
    out.packs++;
    try {
      for (const d of await p.getDocuments()) {
        out.docs++;
        scan(d, `${p.collection} ${d.name}`);
        for (const it of d.items ?? []) scan(it, `${p.collection} ${d.name} > ${it.name}`);
      }
    } catch (e) { out.errors.push(`${p.collection}: ${e.message}`); }
  }
  out.bare = [...new Set(out.bare)];
  return out;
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
  for (const l of await gm.run(cleanup, { by: "advantage tokens test", before })) info(l);
  process.exit(fails ? 1 : 0);
}
if (!fs.existsSync(BEFORE)) fs.writeFileSync(BEFORE, JSON.stringify({ active: env.active, at: new Date().toISOString() }));

// ---------- the hidden login: reloaded with the pushed module ----------
{
  const from = await reloadPage(gm);
  const h = await gm.eval(`({ wrapped: MalusAdvantage.wrapped(), chips: MalusAdvantage.chipsOn(), setting: game.settings.settings.has("malus-narrator.advantageChips"),
    wfrp: game.system.version, core: game.version, group: game.settings.get("wfrp4e", "useGroupAdvantage"), max: game.settings.get("wfrp4e", "advantagemax"),
    capIB: game.settings.get("wfrp4e", "capAdvantageIB"), autoFill: game.settings.get("wfrp4e", "autoFillAdvantage") })`);
  info(`the hidden login: ${JSON.stringify(h)}`);
  check(h.wrapped === true, "the system's setAdvantage is wrapped on the GM login (probe 3: modifyAdvantage goes through it)", h);
  check(h.setting && h.chips, 'the world setting "Advantage chips on the map" is there and on', h);
  info(`probe 6. advantagemax is ${h.max}${h.capIB ? " (but the cap follows the Initiative Bonus: capAdvantageIB is on)" : ""}; Group Advantage ${h.group ? "ON" : "off"}`);
  const errs = gm.errors(from).filter((e) => /advantage/i.test(e));
  check(!errs.length, "no error from the Advantage piece while the GM login loads", errs);
  const bars = await gm.eval(`game.users.filter((u) => !u.isGM && u.character).map((u) => { const t = u.character.prototypeToken; return u.character.name + ": bar2 " + (t.bar2?.attribute ?? "none") + ", bars shown " + t.displayBars; })`);
  info(`probe 6. the PCs' token bars (read only): ${bars.join("; ") || "no player has a character"}`);
  const car = await gm.eval(`[...game.modules].filter((m) => m.active && /carousel|combat.?dock|combat.?tracker/i.test(m.id + " " + m.title)).map((m) => m.id + " " + m.version + ": " +
    [...game.settings.settings.values()].filter((s) => s.namespace === m.id && /attribute|visib|advantage/i.test(s.key)).map((s) => { let v; try { v = JSON.stringify(game.settings.get(s.namespace, s.key)); } catch { v = "?"; } return s.key + "=" + String(v).slice(0, 160); }).join(", "))`);
  info(`probe 5. turn-order modules on and their attribute settings: ${car.join(" | ") || "none found"}`);
}

if (!NO_SCRIPTS) {
  try {
    const sc = await gm.run(scripts, null, 600000);
    info(`probe 4. owned modules' item and actor scripts: ${sc.packs} packs, ${sc.docs} documents; ${sc.viaCall} scripts call setAdvantage or modifyAdvantage; ${sc.bare.length} write Advantage by a bare update${sc.errors.length ? `; could not read: ${sc.errors.join("; ")}` : ""}`);
    for (const b of sc.bare.slice(0, 40)) info(`   bare: ${b}`);
    check(sc.bare.length === 0, "probe 4. no owned module's script writes Advantage by a bare update (one that does must be named in the brief and let through)", sc.bare.slice(0, 10));
  } catch (e) { info(`probe 4 did not finish (${e.message}): run again, or with --no-scripts`); }
}

const B = await gm.run(build, { player: PLAYER });
if (B.error) { console.log(`FAIL setting up: ${B.error}`); process.exit(1); }
info(`made: ${B.made.join(", ") || "nothing new (an earlier run's)"}; linked: player ${B.links.pc}, foe ${B.links.foe}`);
check(await gm.run(activate, { id: B.scene }), "the test scene is the active one and the GM login is on it");
const IDS = Object.values(B.tok), T = B.tok, U = B.uuid;

// ---------- the player's brand-new browser ----------
if (!fs.existsSync(EDGE)) { console.log(`FAIL no Edge at ${EDGE}`); process.exit(1); }
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "malus-advantage-player-"));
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
const both = async (want, ms = 4000) => ({ gm: await gm.run(chips, { ids: IDS, want, ms }), pl: await pl.run(chips, { ids: IDS, want, ms }) });
const shownN = (s) => (s?.label ? Number(s.label) : s?.chips ?? -1);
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
  await pl.send("Runtime.enable");
  for (let i = 0; i < 90 && !(await ready(pl)); i++) await sleep(1000);
  await sleep(4000);
  await pl.eval(`(async () => { for (let i = 0; i < 40 && canvas.scene?.id !== ${JSON.stringify(B.scene)}; i++) await new Promise((r) => setTimeout(r, 500)); return canvas.scene?.id; })()`);
  const ph = await pl.eval(`({ scene: canvas.scene?.name, wrapped: MalusAdvantage.wrapped(), gm: game.user.isGM, user: game.user.name })`);
  check(ph.scene === "zz Advantage test" && ph.wrapped && !ph.gm, "the player's window is on the test scene, a player, with setAdvantage wrapped", ph);
  const perr = pl.errors(0).filter((e) => /advantage/i.test(e));
  check(!perr.length, "no error from the Advantage piece while the player's window loads", perr);
  await pl.eval(`canvas.animatePan({ x: 1200, y: 800, scale: 1, duration: 0 })`);
  await gm.run(armOptions); await pl.run(armOptions);

  // ---------- 1. nothing outside a fight; the line is refused there ----------
  let s = await both({ [T.pc]: 0, [T.foe]: 0, [T.big]: 0 });
  check(IDS.every((id) => shownN(s.gm.state[id]) <= 0 && shownN(s.pl.state[id]) <= 0), "1. with no Advantage held, no token wears a chip in either window", s);
  const line = async (text) => {
    try {
      const r = await fetch(`${BRIDGE}/do`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "tutorial", lines: [text] }), signal: AbortSignal.timeout(90000) });
      const d = await r.json();
      const res = d?.results?.[0]?.result ?? d?.error ?? JSON.stringify(d).slice(0, 300);
      return { by: "the bridge", result: String(res), why: d?.why ?? null };
    } catch (e) { return { by: "the bridge", result: `unreachable: ${e.message}` }; }
  };
  // the same line run in the GM login by do.js itself, when the bridge cannot be reached (its Python half is unit-tested)
  const lineHere = (args) => gm.eval(`(async () => { const D = await import("/modules/malus-narrator/do.js");
    return D.runLine({ form: "advantage", args: ${JSON.stringify(args)} }, { scene: game.scenes.get(${JSON.stringify(B.scene)}), mode: "tutorial", actors: game.actors, scenes: game.scenes,
      isPlayerToken: (t) => !!globalThis.MalusLooks?.isPlayerToken?.(t), effects: () => game.wfrp4e.config.statusEffects }); })()`);
  let viaBridge = true;
  let r = await line("> Do: advantage zz Adv Player, +1");
  if (/unreachable|no window|nobody|elsewhere/i.test(r.result)) { viaBridge = false; info(`the DM bridge did not run the line (${r.result}${r.why ? `; ${r.why}` : ""}): the line is run by do.js in the GM login instead`); r = { by: "do.js", result: await lineHere({ token: "zz Adv Player", by: 1 }) }; }
  const doLine = async (text, args) => (viaBridge ? line(text) : { by: "do.js", result: await lineHere(args) });
  check(/^refused: Advantage is only held in a fight/.test(r.result), `2. "> Do: advantage ..., +1" is refused while no fight runs (${r.by})`, r);
  check(await gm.run(valueOf, { uuid: U.pc }) === 0, "2. and nothing was written", await gm.run(valueOf, { uuid: U.pc }));

  // ---------- the fight ----------
  const F = await gm.run(startFight, { scene: B.scene, toks: [T.pc, T.foe, T.hid] });
  if (F.error) throw new Error(F.error);
  info(`the test fight: round ${F.round}; GMs in: ${F.gms.join(", ")}; the fight engine's table window is ${F.tableGM ? "this login" : "another Gamemaster window"}`);
  await sleep(1500);

  // ---------- 3. a point won shows as a chip in both windows within a second ----------
  await gm.run(adv, { uuid: U.pc, op: "modify", n: 1 });
  s = await both({ [T.pc]: 1 });
  check(shownN(s.gm.state[T.pc]) === 1 && shownN(s.pl.state[T.pc]) === 1, `3. a point gained (modifyAdvantage, as the fight engine gives it) puts one chip on the token in both windows (player's window: ${s.pl.ms} ms)`, s);
  check(s.pl.ms <= 1500, "3. the player's window drew it within about a second", s.pl.ms);
  await gm.run(adv, { uuid: U.pc, op: "modify", n: 1 }); await gm.run(adv, { uuid: U.pc, op: "modify", n: 1 });
  s = await both({ [T.pc]: 3 });
  check(shownN(s.gm.state[T.pc]) === 3 && s.pl.state[T.pc].chips === 3 && !s.pl.state[T.pc].label, "3. three points show three chips", s);
  await gm.run(adv, { uuid: U.pc, op: "set", n: 0 });
  s = await both({ [T.pc]: 0 });
  check(shownN(s.gm.state[T.pc]) === 0 && shownN(s.pl.state[T.pc]) === 0, "3. all lost (setAdvantage 0, as losing an Opposed Test does): the chips go", s);
  await gm.run(adv, { uuid: U.foe, op: "set", n: 6 });
  s = await both({ [T.foe]: 6 });
  check(s.pl.state[T.foe].chips === 1 && s.pl.state[T.foe].label === "6" && s.gm.state[T.foe].label === "6", "3. a sixth point shows one chip with \"6\" (an unlinked token, a foe, seen by the player)", s);
  const fired = { gm: await gm.eval("MalusAdvantage.fired()"), pl: await pl.eval("MalusAdvantage.fired()") };
  info(`probe 1. hooks that fired for Advantage changes (linked player actor, unlinked foe token): GM ${JSON.stringify(fired.gm)}, player ${JSON.stringify(fired.pl)}`);
  const seenOpt = { gm: await gm.eval("window.__advSeen"), pl: await pl.eval("window.__advSeen") };
  info(`probe 2. the mark on updateActor for changes made in the GM login: there ${JSON.stringify(seenOpt.gm.slice(0, 4))}, in the player's window ${JSON.stringify(seenOpt.pl.slice(0, 4))}`);
  check(seenOpt.gm.some((x) => x.mark) && seenOpt.pl.some((x) => x.mark), "probe 2. the option a rule's change carries reaches updateActor in the window that made it and in the other window", seenOpt);

  // ---------- 4. a hidden foe ----------
  await gm.run(adv, { uuid: U.hid, op: "set", n: 2 });
  s = await both({ [T.hid]: 2 }, 3000);
  const hidPl = s.pl.state[T.hid];
  check(shownN(s.gm.state[T.hid]) === 2, "4. the GM sees a hidden foe's two chips", s.gm.state[T.hid]);
  check(hidPl.missing || !hidPl.tokenVisible || !hidPl.visible, "4. the player's window shows no chips for a hidden foe (its token is not shown there)", hidPl);
  let bn = await pl.run(banner);
  info(`the player's banner: ${JSON.stringify(bn)}`);
  check(Array.isArray(bn) && !bn.some((x) => /zz Adv Foe 2/.test(x.who)) && bn.filter((x) => x.adv).length === 1 && bn.find((x) => /zz Adv Foe 1/.test(x.who))?.adv === "6",
    "9. the player's banner shows 6 beside the foe they can see, and no count for anyone else or for the hidden foe", bn);
  await gm.act(`game.scenes.get(${JSON.stringify(B.scene)}).tokens.get(${JSON.stringify(T.hid)}).update({ hidden: false })`);
  await gm.eval(`(async () => { const c = game.combats.find((c) => c.getFlag("world", "advantageTest")); const cb = c.combatants.find((x) => x.tokenId === ${JSON.stringify(T.hid)}); if (cb) await cb.update({ hidden: false }); })()`);
  s = await both({ [T.hid]: 2 });
  check(shownN(s.pl.state[T.hid]) === 2 && s.pl.state[T.hid].visible, "4. once the foe is revealed, the player's window shows its two chips", s.pl.state[T.hid]);
  const gb = await gm.run(banner);
  bn = await pl.run(banner);
  const counts = (b) => (b ?? []).filter((x) => x.adv).map((x) => `${x.name}:${x.adv}`).sort().join(",");
  check(counts(bn) === counts(gb) && bn.filter((x) => x.adv).length === 2, "9. the banner shows the same counts in both windows, the same as the chips (6 and 2)", { gm: gb, player: bn });

  // ---------- 5. a large creature, a move, a reload ----------
  await gm.run(adv, { uuid: U.big, op: "set", n: 2 }); await gm.run(adv, { uuid: U.pc, op: "set", n: 2 });
  s = await both({ [T.big]: 2, [T.pc]: 2 });
  check(s.pl.state[T.big].chips === 2 && s.pl.state[T.big].size === s.pl.state[T.pc].size && s.pl.state[T.pc].size > 0,
    `5. a 2 by 2 creature's chips are the same size as a man's (${s.pl.state[T.pc].size} px on a 100 px square)`, { big: s.pl.state[T.big], pc: s.pl.state[T.pc] });
  await gm.act(`game.scenes.get(${JSON.stringify(B.scene)}).tokens.get(${JSON.stringify(T.pc)}).update({ x: 700, y: 900 }, { animate: false })`);
  await sleep(2500);
  s = await both({ [T.pc]: 2 });
  check(shownN(s.pl.state[T.pc]) === 2 && shownN(s.gm.state[T.pc]) === 2, "5. a token that moved still wears its chips", s);
  await reloadPage(pl); await reloadPage(gm);
  await gm.run(armOptions); await pl.run(armOptions);
  await pl.eval(`canvas.animatePan({ x: 1200, y: 800, scale: 1, duration: 0 })`);
  s = await both({ [T.pc]: 2, [T.foe]: 6, [T.hid]: 2, [T.big]: 2 }, 8000);
  check([[T.pc, 2], [T.foe, 6], [T.hid, 2], [T.big, 2]].every(([id, n]) => shownN(s.pl.state[id]) === n && shownN(s.gm.state[id]) === n),
    "5. after both windows reload, every token shows the right chips (a container on a token survives the redraw)", s);
  try { await gm.eval(`(globalThis.MalusRoundEnd && (MalusRoundEnd.quiet = true), globalThis.MalusRounds && (MalusRounds.hold = true), true)`); await gm.eval(`MalusFight.ask("quiet", true)`, 20000); } catch {}

  // ---------- a picture for Dustin ----------
  await gm.run(adv, { uuid: U.pc, op: "set", n: 3 });
  await pl.run(chips, { ids: IDS, want: { [T.pc]: 3 }, ms: 4000 });
  await sleep(800);
  await pl.eval(`canvas.animatePan({ x: 1150, y: 800, scale: 1.4, duration: 0 })`);
  await sleep(1500);
  const shot = path.join(TMP, "advantage-chips.png");
  { const p = await pl.send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(shot, Buffer.from(p.data, "base64")); }
  info(`picture (the player's window, the test scene: 3 chips, a "6", 2 and 2): ${shot}`);
  await pl.eval(`canvas.animatePan({ x: 1200, y: 800, scale: 1, duration: 0 })`);

  // ---------- 6. the DM's line ----------
  await gm.run(adv, { uuid: U.pc, op: "set", n: 0 });
  r = await doLine("> Do: advantage zz Adv Player, +1", { token: "zz Adv Player", by: 1 });
  check(r.result === "ok: zz Adv Player has 1", `6. "> Do: advantage zz Adv Player, +1" answers the fact (${r.by})`, r);
  r = await doLine("> Do: advantage zz Adv Player, +1", { token: "zz Adv Player", by: 1 });
  r = await doLine("> Do: advantage zz Adv Player, -1", { token: "zz Adv Player", by: -1 });
  check(r.result === "ok: zz Adv Player has 1", '6. "+1" then "-1" leaves 1', r);
  r = await doLine("> Do: advantage zz Adv Foe 2, 4", { token: "zz Adv Foe 2", value: 4 });
  check(r.result === "ok: zz Adv Foe 2 has 4", "6. a bare number sets it (an unlinked NPC token)", r);
  r = await doLine("> Do: advantage zz Adv Big, +1", { token: "zz Adv Big", by: 1 });
  check(/^refused: zz Adv Big is not in the fight/.test(r.result), "6. a token that is not in the fight is refused", r);
  r = await doLine(`> Do: advantage zz Adv Foe 1, +9`, { token: "zz Adv Foe 1", by: 9 });
  check(new RegExp(`^ok: zz Adv Foe 1 has ${B.max}$`).test(r.result), `6. the cap stays the system's ${B.max}`, r);
  if (viaBridge) {
    const c = await fetch(`${BRIDGE}/do`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "campaign", lines: ["> Do: advantage zz Adv Player, +1"] }), signal: AbortSignal.timeout(90000) }).then((x) => x.json()).catch((e) => ({ error: e.message }));
    const res = String(c?.results?.[0]?.result ?? c?.why ?? c?.error ?? JSON.stringify(c).slice(0, 300));
    check(!/^ok/.test(res) && await gm.run(valueOf, { uuid: U.pc }) === 1, "6. the other space: a campaign line does not touch the sandbox scene's fighter", res);
  } else {
    const res = await gm.eval(`(async () => { const D = await import("/modules/malus-narrator/do.js");
      return D.runLine({ form: "advantage", args: { token: "zz Adv Player", by: 1 } }, { scene: game.scenes.get(${JSON.stringify(B.scene)}), mode: "campaign", actors: game.actors, scenes: game.scenes, isPlayerToken: () => false }); })()`);
    check(/^failed: the players are on/.test(res) && await gm.run(valueOf, { uuid: U.pc }) === 1, "6. the other space: a campaign line does not touch the sandbox scene's fighter (do.js)", res);
  }

  // ---------- 7. a Round's end, a Condition, lost Wounds, the fight's end ----------
  // round 1 so far: the player's fighter got its point from the DM's line, foe 1 was raised too. Next round: foe 1
  // gains nothing, the player's fighter gets another point by the line.
  await gm.act(`game.combats.find((c) => c.getFlag("world", "advantageTest")).nextRound()`);
  await sleep(9000);
  const afterR1 = { pc: await gm.run(valueOf, { uuid: U.pc }), foe: await gm.run(valueOf, { uuid: U.foe }), hid: await gm.run(valueOf, { uuid: U.hid }) };
  check(afterR1.pc === 1, "7. the point the DM's line gave is still there after that Round's end (it counted as gained this Round)", afterR1);
  r = await doLine("> Do: advantage zz Adv Player, +1", { token: "zz Adv Player", by: 1 });
  await gm.act(`game.combats.find((c) => c.getFlag("world", "advantageTest")).nextRound()`);
  await sleep(9000);
  const afterR2 = { pc: await gm.run(valueOf, { uuid: U.pc }), foe: await gm.run(valueOf, { uuid: U.foe }), hid: await gm.run(valueOf, { uuid: U.hid }) };
  check(afterR2.foe === afterR1.foe - 1 && afterR2.hid === afterR1.hid - 1, "7. a Round's end takes one point from a fighter who gained none", { afterR1, afterR2 });
  check(afterR2.pc === 2, "7. and none from the fighter the DM's line raised that Round", afterR2);
  s = await both({ [T.pc]: afterR2.pc, [T.foe]: afterR2.foe, [T.hid]: afterR2.hid });
  check([[T.pc, afterR2.pc], [T.foe, afterR2.foe], [T.hid, afterR2.hid]].every(([id, n]) => shownN(s.pl.state[id]) === n), "7. the chips in the player's window follow the Round's end", s.pl.state);
  await gm.act(`fromUuidSync(${JSON.stringify(U.foe)}).addCondition("prone")`);
  await sleep(4000);
  s = await both({ [T.foe]: 0 });
  check(await gm.run(valueOf, { uuid: U.foe }) === 0 && shownN(s.pl.state[T.foe]) === 0, "7. a Condition takes all: the foe's chips are gone in the player's window", s.pl.state[T.foe]);
  await gm.act(`fromUuidSync(${JSON.stringify(U.foe)}).removeCondition("prone")`);
  await gm.eval(`(async () => { const a = fromUuidSync(${JSON.stringify(U.hid)}); await a.update({ "system.status.wounds.value": Math.max(1, a.system.status.wounds.value - 1) }); })()`);
  await sleep(4000);
  s = await both({ [T.hid]: 0 });
  check(await gm.run(valueOf, { uuid: U.hid }) === 0 && shownN(s.pl.state[T.hid]) === 0, "7. lost Wounds take all", s.pl.state[T.hid]);

  // ---------- 8. a player's window cannot type it in; a Gamemaster's hand stands ----------
  const before8 = await gm.run(valueOf, { uuid: U.pc });
  const H = await pl.run(handRoutes, { uuid: U.pc, tokenId: T.pc }, 180000);
  info(`8. the player's window: ${JSON.stringify(H)}`);
  for (const [name, x] of Object.entries(H.routes)) {
    if (x.value !== before8) fail(`8. ${name}: a number typed in a player's window was written`, x);
    else if (x.stopped >= 1) pass(`8. ${name}: the change was taken out before it was sent, and nothing was written (probe 3: it is a bare update)`);
    else if (/a bare update/.test(name)) fail(`8. ${name}: was not stopped`, x);
    else info(`8. ${name}: nothing was written, but the script could not drive this box (${x.drove}); the bare update below stands for it`);
  }
  check(H.mixed.stopped === 1 && H.mixed.value === before8 && H.mixed.otherKeyWritten, "8. a player's update that also changes something else: the other key is written, Advantage is not", H.mixed);
  check(H.notices.filter((n) => /handed out by the rules and the DM/.test(n)).length >= 1, "8. the player sees the notice", H.notices);
  const perRoute = Object.values(H.routes).reduce((n, x) => n + x.stopped, 0) + H.mixed.stopped;
  check(H.notices.filter((n) => /handed out by the rules and the DM/.test(n)).length <= perRoute, "8. never more than one notice an edit", { notices: H.notices.length, edits: perRoute });
  check(H.code.up === before8 + 1 && H.code.back === before8 && H.code.marked >= 2, "8. code's own change from a player's window (a charge's +1, and a cancelled roll taking it back) is not stopped", H.code);
  check(await gm.run(valueOf, { uuid: U.pc }) === before8, "8. the sheet holds what it held before the player's edits", await gm.run(valueOf, { uuid: U.pc }));
  const g = await gm.run(adv, { uuid: U.pc, op: "bare", n: before8 + 1 });
  s = await both({ [T.pc]: before8 + 1 });
  check(g.value === before8 + 1 && shownN(s.pl.state[T.pc]) === before8 + 1, "8. a Gamemaster's own hand edit (a bare update in a GM window) stands, and shows", { g, pl: s.pl.state[T.pc] });

  // ---------- 10. the setting off ----------
  await gm.act(`game.settings.set("malus-narrator", "advantageChips", false)`);
  await sleep(2500);
  s = await both(Object.fromEntries(IDS.map((id) => [id, 0])), 5000);
  check(IDS.every((id) => shownN(s.pl.state[id]) <= 0 && shownN(s.gm.state[id]) <= 0), "10. with the setting off no token wears a chip, in either window", s);
  bn = await pl.run(banner);
  check(Array.isArray(bn) && !bn.some((x) => x.adv), "10. and the banner shows no counts", bn);
  r = await doLine("> Do: advantage zz Adv Player, +1", { token: "zz Adv Player", by: 1 });
  check(/^ok: zz Adv Player has \d+$/.test(r.result), "10. the DM's line still works with the setting off", r);
  const off = await pl.eval(`(async () => { const a = fromUuidSync(${JSON.stringify(U.pc)}), v = a.system.status.advantage.value, s0 = MalusAdvantage.seen().stopped;
    await a.update({ "system.status.advantage.value": v + 3 }); await new Promise((r) => setTimeout(r, 1200)); return { v, now: a.system.status.advantage.value, stopped: MalusAdvantage.seen().stopped - s0 }; })()`);
  check(off.now === off.v && off.stopped === 1, "10. and a player's hand edit is still stopped", off);
  await gm.act(`game.settings.set("malus-narrator", "advantageChips", true)`);
  const back = await gm.run(valueOf, { uuid: U.pc });
  s = await both({ [T.pc]: back }, 5000);
  check(shownN(s.pl.state[T.pc]) === back, "10. on again: the chips are back", s.pl.state[T.pc]);

  // ---------- 11. one real attack by the fight engine (reported; the engine's own tests prove its rules) ----------
  try {
    await gm.run(adv, { uuid: U.foe, op: "set", n: 0 }); await gm.run(adv, { uuid: U.hid, op: "set", n: 0 });
    await gm.eval(`(async () => { const s = game.scenes.get(${JSON.stringify(B.scene)}); await s.tokens.get(${JSON.stringify(T.hid)}).update({ x: 1200, y: 700 }, { animate: false }); })()`);
    await sleep(2500);
    const res = await gm.eval(`Promise.race([MalusFight.attack("> Attack: zz Adv Foe 1 on zz Adv Foe 2", "tutorial"), new Promise((r) => setTimeout(() => r("no answer in 90 s"), 90000))])`, 120000);
    await sleep(5000);
    const sheet = { foe: await gm.run(valueOf, { uuid: U.foe }), hid: await gm.run(valueOf, { uuid: U.hid }) };
    s = await both({ [T.foe]: sheet.foe, [T.hid]: sheet.hid }, 5000);
    info(`11. a real "> Attack:" between the two foes: ${String(typeof res === "string" ? res : JSON.stringify(res)).replace(/\s+/g, " ").slice(0, 300)}; Advantage after it: attacker ${sheet.foe}, defender ${sheet.hid}`);
    check(shownN(s.pl.state[T.foe]) === sheet.foe && shownN(s.pl.state[T.hid]) === sheet.hid, "11. after a real attack by the fight engine the chips in the player's window match both sheets", s.pl.state);
    if (sheet.foe + sheet.hid === 0) info("11. neither side held Advantage after it (the attack did not resolve to a winner here): the chips for a won attack are proved by check 3's modifyAdvantage");
  } catch (e) { info(`11. the real attack could not be run here (${e.message}); check 3 stands for it`); }

  // ---------- 12. the fight's end ----------
  await gm.run(adv, { uuid: U.foe, op: "set", n: 2 });
  await gm.act(`game.combats.find((c) => c.getFlag("world", "advantageTest")).delete()`);
  await sleep(4000);
  s = await both(Object.fromEntries([T.pc, T.foe, T.hid].map((id) => [id, 0])), 5000);
  check([T.pc, T.foe, T.hid].every((id) => shownN(s.pl.state[id]) === 0 && shownN(s.gm.state[id]) === 0 && s.gm.state[id].sheet === 0), "12. the fight's end leaves no chip on any fighter's token", s);
  check((await pl.run(banner)) === null, "12. and the banner is gone", await pl.run(banner));
  const errs = [...gm.errors(0), ...pl.errors(0)].filter((e) => /malus advantage|advantage\.js|advantage-engine/i.test(e));
  check(!errs.length, "no error from the Advantage piece in either window during the run", errs.slice(0, 5));
} catch (e) {
  fail(`the run stopped: ${e.message}`);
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
  let before = null; try { before = JSON.parse(fs.readFileSync(BEFORE, "utf8")).active; } catch {}
  try {
    if (KEEP) {
      await gm.eval(`(async () => { for (const c of game.combats.filter((c) => c.getFlag("world", "advantageTest"))) await c.delete(); try { MalusRoundEnd.quiet = false; MalusRounds.hold = false; await MalusFight.ask("quiet", false); } catch {} await game.settings.set("malus-narrator", "advantageChips", true); })()`);
      if (before) await gm.run(async ({ id }) => { if (game.scenes.get(id)) await game.scenes.get(id).activate(); }, { id: before });
      info("--keep: the test scene and actors stay; run with --cleanup to bin them");
    } else {
      for (const l of await gm.run(cleanup, { by: "advantage tokens test", before })) info(l);
      try { fs.rmSync(BEFORE); } catch {}
    }
  } catch (e) { fail(`the clean-up stopped: ${e.message} (run with --cleanup)`); }
  gm.close();
}
console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
process.exit(fails ? 1 : 0);
