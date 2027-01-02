// Mounts and skycraft #111, Build 3 (brief project-files/briefs/mounts.md, "Build 3's PC step"): skycraft, the real test
// in Foundry, for the PC step. Run from the clone's top folder with Foundry up, no player in the game and no music,
// after the push is deployed (tools/deploy.ps1: scene-maker.js), every GM window reloaded (reload-gm.mjs --if-stale) and
// the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs: pages.py learned the skycraft event):
//   node dm-kit/build-test/mounts/test-skycraft.mjs            every check, then the sandbox reset and the bin
//   node dm-kit/build-test/mounts/test-skycraft.mjs --keep     the same, leaving the scene and the copies as they end
//   node dm-kit/build-test/mounts/test-skycraft.mjs --cleanup  bins the test's scene and the craft it bought (nothing deleted)
// It backs the world up first and works in the sandbox only: one scene of its own (flag world.skycraftTest), "zz Skycraft
// test" (outdoors, squares of 2 yd, no walls); two sandbox copies, each played from its own headless Edge window logged
// in as its player: a Dwarf (given advances in Sail (Skycraft) for the test, in its player's window) and one who is no
// Dwarf. The Dwarf buys a Gyrocopter through the market card and its own Pay, boards, takes off, flies over a Goblin,
// bursts, lands; the other is refused the offer and rides a War Balloon without the controls; the DM's own Gyrocopter
// is cast with an NPC crew and flown by Move lines. Dice are forced where a roll decides a check (MalusTests.ask("force")
// in the table's window, MalusTests.forced in a player's, MalusFight's for an attack). The campaign's PCs are compared
// before and after. Prints PASS / FAIL / INFO lines; exits 1 on a FAIL.
// Blows at vehicles (#129): a goblin's at the DM's Gyrocopter standing, moving (its NPC pilot opposes; by the DM's word, and
// by the path of a fight's own Turn), at 0 Wounds; at a wagon and a boat from the packs (step 10); at the War Balloon a
// player steers (step 11). The fight engine keeps its lines to itself for the whole run (quiet), so no DM turn is spent on them.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { F, sleep, fail, info, check, finish, ev, inPage, reloadClaude, giveRangedSkill, hushFights } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const SE = await import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator/sky-engine.js")).href);
await hushFights();   // a PC test is silent (#174)
const BUILD = SE.BUILD;
const FIGHTS = F.BUILD;   // the blows at vehicles (#129)
const argv = process.argv.slice(2);
const KEEP = argv.includes("--keep");
const CLEANUP = argv.includes("--cleanup");
const FIELD = "zz Skycraft test";
const GOB = "zz Sky Goblin", NPCGYRO = "zz NPC Gyrocopter", BALLOON = "zz War Balloon", WAGON = "zz Test Wagon", BOAT = "zz Test Boat";
const BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const SAIL_UUID = "Compendium.wfrp4e-dwarfs.items.Item.RjeALCrsOHPkwf09";   // the Dwarfs pack's Sail (Skycraft) skill
const MODE = "tutorial";
const J = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };

async function post(p, body) {
  const r = await fetch(BRIDGE + p, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
  return r.json();
}
async function waitFor(fn, ms = 20000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); }
  return v;
}
const helper = (args, ms = 120000) => inPage(async (args) => String(await game.macros.getName("DM Helper").execute({ args })), { ...args, space: "sandbox" }, ms);
const SM = (args) => inPage(async (args) => String(await game.macros.getName("Scene Maker").execute({ args })), { space: "sandbox", ...args });
const doLine = async (line) => { const r = await post("/do", { mode: MODE, lines: [line] }); return r?.results?.[0]?.result ?? `no result: ${J(r).slice(0, 200)}`; };
const digest = async () => { try { return (await post("/digest", { mode: MODE, clear: false })).digest ?? ""; } catch (e) { return `error: ${e}`; } };
const digestNow = async () => Object.assign(new Set((await digest()).split("\n")), { at: Date.now() - 500 });
// a line that came into the DM's digest since `before`; else, when a reply of the DM's took the digest first or the table's
// covered window sent it late, the same line in that window's own log of what it told the DM
const newDigest = async (before, re, ms = 60000) => {
  const t0 = Date.now();
  const l = await waitFor(async () => (await digest()).split("\n").find((x) => re.test(x) && !before.has(x)) ?? null, ms, 1000);
  if (l) { info(`   the digest line came after ${Math.round((Date.now() - t0) / 1000)} s`); return l; }
  const log = (await ev(`MalusTests.ask("state")`, 20000).catch(() => null))?.log ?? [];
  const told = log.filter((x) => x.at >= before.at).map((x) => String(x.what)).find((x) => /^(?:sky|aboard) told /.test(x) && re.test(x)) ?? null;
  info(`   the digest line did not come in ${ms / 1000} s; the table's log of what it told the DM: ${told ?? "not there either"}`);
  return told;
};
const forceTable = (rolls) => ev(`MalusTests.ask("force", ${J(rolls)})`, 15000);
const forceFight = (rolls) => ev(`MalusFight.ask("force", ${J(rolls)})`, 15000);
// an attack's card as the system made it (#118): its list of modifiers whole, the characteristic it was rolled on, its text
const cardOf = (id) => inPage((id) => {
  const m = game.messages.get(id), t = m?.system?.test, b = t?.result?.breakdown ?? t?.context?.breakdown ?? {};
  let char = null;
  try { char = t?.characteristicKey ?? null; } catch {}
  return { mods: String(b.modifiersBreakdown ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(), char, target: Number(t?.result?.target ?? NaN),
    size: t?.preData?.options?.sizeModifier ?? null, content: String(m?.content ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 600) };
}, id);
// a line the table's window sent the DM with a rolled owed test (the take-off's words ride on that turn, not the digest)
const tableLine = (t0, re, ms = 45000) => waitFor(async () => ((await ev(`MalusTests.ask("state")`, 20000)).lines ?? []).filter((x) => x.at >= t0).map((x) => String(x.text)).find((x) => re.test(x)) ?? null, ms, 1500);

// a blow at a vehicle (#129): the attack line played in the table's window with its dice set -> {told: the engine's line for
// it, hit: {damage, lost}, before, after (the vehicle's sheet), dmg, sl (the attack's own)}. player: what a player's window does meanwhile
// how the table's window sees two tokens before a shot: the yards between them as it draws them, and which tokens it draws
// elsewhere than they stand (a covered window; #131's PC run 1)
const lookAt = async (by, at) => { const l = await ev(`MalusFight.ask("look", ${J({ shooter: by, target: at })})`, 15000).catch((e) => ({ error: e.message })); info(`   the table's window: ${J({ yards: l.shooter?.yards, statuses: l.shooter?.statuses, late: l.late, unseen: l.unseen, error: l.error })}`); };
const quietFight = (on) => ev(`MalusFight.ask("quiet", ${!!on})`, 15000);
// a melee attack of a token's own, by name (step 6 gives the goblin a bow, and a line that names nothing takes that)
const meleeOf = (name) => inPage((n) => { const a = window.__sk.tok(n)?.actor; return a?.itemTypes.weapon.find((w) => w.system.isMelee)?.name ?? a?.itemTypes.trait.find((t) => t.system.rollable?.damage && t.system.isMelee)?.name ?? null; }, name);
const whole = (w) => !!w && w.max > 0 && w.w === w.max;   // a vehicle at its full Wounds (sheetOf)
const sheetOf = (name) => inPage((n) => { const a = window.__sk.tok(n)?.actor; return a ? { w: Number(a.system.status.wounds.value), max: Number(a.system.status.wounds.max), tb: Number(a.system.characteristics.t?.bonus ?? 0),
  crits: (a.itemTypes.critical ?? []).length, prone: !!a.hasCondition?.("prone"), oppose: !!a.flags?.oppose, length: a.system.details?.length?.value ?? null } : null; }, name);
const engineLines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000).catch(() => null))?.lines ?? []).filter((l) => l.at >= t0).map((l) => String(l.text));
// every blow starts the same: the goblin with no Advantage (a hit gives it one, and its next target number moves), the
// vehicle at full Wounds, or at `wounds`. It stands at the vehicle's left side first: a melee attack needs its foe in reach (#197)
const startOver = (at, wounds = null) => inPage(async ({ by, at, wounds }) => {
  const a = window.__sk.tok(by)?.actor, v = window.__sk.tok(at)?.actor;
  if (a) await a.update({ "system.status.advantage.value": 0 });
  const g = window.__sk.tok(by), t = window.__sk.tok(at);
  if (g && t) await g.update({ x: t.x - g.width * g.parent.grid.size, y: t.y }, { animate: false });
  if (v) await v.update({ "system.status.wounds.value": wounds ?? Number(v.system.status.wounds.max) });
  await window.__sk.sleep(500);
  return true;
}, { by: GOB, at, wounds });
async function blow(line, at, dice, { player = null, wounds = null } = {}) {
  await startOver(at, wounds);
  const before = await sheetOf(at), t0 = Date.now();
  await sleep(50);
  await forceFight(dice);
  const r = await ev(`MalusFight.ask("attack", ${J({ line, mode: MODE })})`, 60000).catch((e) => ({ error: e.message }));
  const did = player ? await player() : null;
  const told = await waitFor(async () => (await engineLines(t0)).find((x) => / attacked |could not be finished|did nothing/.test(x)) ?? null, 45000, 1000) ?? "";
  await sleep(1000);
  await forceFight([]);
  const a = r?.messageId ? await inPage((id) => { const t = game.messages.get(id)?.system?.test; return { dmg: Number(t?.item?.Damage), sl: Number(t?.result?.SL), target: Number(t?.result?.target), blow: t?.preData?.options?.malusVehicle ?? null }; }, r.messageId) : {};
  const m = told.match(/Hit, vehicle: (-?\d+) damage, (\d+) after/);
  const out = { line, told, hit: m ? { damage: Number(m[1]), lost: Number(m[2]) } : null, before, after: await sheetOf(at), ...a, ...(r?.error ? { error: r.error } : {}), ...(did ? { did } : {}) };
  info(`   ${line} -> ${told.replace(/^\[Fight[^\]]*\]\s*/, "") || J(r)}`);
  return out;
}
// the harm is the vehicle's: what the line says it lost is gone from its sheet, by its Toughness Bonus alone (at least 1),
// no Critical Wound, no Prone, no flag left
const harmed = (b, slOver) => !!b.hit && b.hit.damage === b.dmg + slOver && b.hit.lost === Math.max(1, b.hit.damage - b.before.tb)
  && b.before.w - b.after.w === Math.min(b.before.w, b.hit.lost) && !b.after.prone && !b.after.oppose && b.after.crits === b.before.crits;

// ---------- a player's window (a headless Edge logged in as a copy's player); two run side by side ----------
function playerWindow(port) {
  const me = { child: null, dir: null, P: null, name: null };
  me.pv = (expr, ms = 30000) => evaluate(me.P, expr, ms);
  me.run = (fn, arg = null, ms = 60000) => me.pv(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
  me.open = async (name) => {
    if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
    me.name = name;
    me.dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-skycraft-test-"));
    me.child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${me.dir}`, "--mute-audio",
      "--window-size=1400,900", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore" });
    const pageAt = async (prefix) => {
      for (let i = 0; i < 60; i++) {
        try { const ps = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
        await sleep(1000);
      }
      throw new Error(`the headless Edge for ${name} has no page at ${prefix}`);
    };
    const join = await pageAt(`${FOUNDRY}/join`);
    await sleep(2000);
    const joined = await evaluate(join, `(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
      const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
      if (!s) return "no join form at " + location.pathname;
      const o = [...s.options].find((o) => o.textContent.trim() === ${J(name)});
      if (!o) return "no " + ${J(name)} + " on the join form";
      if (o.disabled) return ${J(name)} + " is already logged in";
      s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(300);
      (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
      return "joining";
    })()`, 30000).catch(() => "");
    if (joined && joined !== "joining") throw new Error(joined);
    me.P = await pageAt(`${FOUNDRY}/game`);
    let ok = false;
    for (let i = 0; i < 90 && !ok; i++) { ok = await me.pv(`!!globalThis.game?.ready && globalThis.MalusSky?.build === ${J(BUILD)} && !!globalThis.canvas?.ready`, 5000).catch(() => false); if (!ok) await sleep(1000); }
    if (!ok) throw new Error(`${name} did not reach the game with skycraft ${BUILD} loaded within 90 s`);
    await sleep(4000);
  };
  me.close = async () => {
    try {
      const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
    } catch {}
    try { me.child?.kill(); } catch {}
    me.child = null;
    await sleep(2500);
    try { if (me.dir) fs.rmSync(me.dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
  };
  // the panel's button (the player's own click), a typed height in its box first; else the same press by its API there
  me.press = (pcId, op, id, value = "") => me.run(async ({ pcId, op, id, value }) => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    let b = null;
    for (let i = 0; i < 16 && !(b = document.querySelector(`#malus-dm .mdm-mount button[data-mount-op="${op}"][data-mount-id="${id}"]`)); i++) await sleep(250);
    if (b) {
      const box = document.querySelector(`#malus-dm .mdm-mount input[data-mount-for="${op}:${id}"]`);
      if (box) box.value = value;
      b.click(); await sleep(1500);
      return `panel: ${document.querySelector("#malus-dm .mdm-mount .mdm-mount-said")?.textContent ?? "clicked"}`;
    }
    return `api: ${await MalusMount.press(game.actors.get(pcId), op, { animal: id, value })}`;
  }, { pcId, op, id, value });
  me.ops = () => me.run(() => [...document.querySelectorAll("#malus-dm .mdm-mount button[data-mount-op]")].map((b) => `${b.dataset.mountOp}:${b.dataset.mountId}`));
  // an owed test rolled the way its gold button does, with a forced die
  me.rollOwed = (pcId, asker, roll) => me.run(async ({ id, asker, roll }) => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    let e = null;
    for (let i = 0; i < 40 && !(e = MalusTests.owedFor(game.actors.get(id)).find((x) => x.asker === asker)); i++) await sleep(500);
    if (!e) return "nothing owed here";
    const find = () => [...(foundry.applications.instances?.values?.() ?? [])].find((a) => typeof a?.bypass === "function" && a.actor?.id === id);
    for (let a; (a = find());) { try { await a.close(); } catch { break; } await sleep(200); }
    MalusTests.forced.push({ roll });
    let app = null;
    MalusTests.openOwed(e.id); for (let i = 0; i < 20 && !(app = find()); i++) await sleep(250);
    if (!app) return "no window opened";
    try { await app.constructor.submit.call(app, null); return `rolled (${e.test?.skill ?? e.why}, ${e.test?.difficulty ?? "?"})`; }
    catch (x) { try { app.element?.querySelector?.("button[type=submit], button[data-action=submit]")?.click(); } catch {} return `button (submit threw: ${String(x?.message ?? x).slice(0, 80)})`; }
  }, { id: pcId, asker, roll });
  // the player's own move of a token they own (a drag's method), the walls ignored
  me.drag = (tokenId, x, y) => me.run(async ({ tokenId, x, y }) => {
    const s = game.scenes.find((s) => s.getFlag("world", "skycraftTest") && !s.getFlag("world", "buildBin")), t = s?.tokens.get(tokenId);
    if (!t) return "no token";
    try { await t.move([{ x, y }], { method: "dragging", autoRotate: false, constrainOptions: { ignoreWalls: true, ignoreCost: true } }); }
    catch (e) { return `move threw: ${e.message}`; }
    await new Promise((r) => setTimeout(r, 2500));
    return `at ${t.x}, ${t.y}`;
  }, { tokenId, x, y });
  return me;
}

// ---------- in the Claude login's page ----------
function install() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const st = (window.__sk = window.__sk ?? {});
  Object.assign(st, {
    sleep,
    // an actor of the test's put in the Build bin (never deleted)
    async binActor(a, by) {
      const af = game.folders.find((f) => f.type === "Actor" && f.name === "Build bin") ?? (await Folder.create({ name: "Build bin", type: "Actor" }));
      const name = a.name;
      await a.update({ name: `(bin) ${name}`, folder: af.id, "flags.world.buildBin": { name, folder: a.folder?.id ?? null, by, at: new Date().toISOString().slice(0, 10) } });
      return name;
    },
    scene: () => game.scenes.find((s) => s.getFlag("world", "skycraftTest") && !s.getFlag("world", "buildBin")) ?? null,
    px(s, c, r) { const d = s.dimensions; return { x: Math.round(d.sceneX + c * d.size), y: Math.round(d.sceneY + r * d.size) }; },
    tok: (name) => st.scene()?.tokens.find((t) => t.name === name) ?? null,
    of: (actorId) => st.scene()?.tokens.find((t) => t.actorId === actorId) ?? null,
    box: (t) => (t ? { id: t.id, name: t.name, x: t.x, y: t.y, w: t.width, e: Number(t.elevation) || 0, hidden: t.hidden,
      sky: t.flags?.world?.malusSky ?? null, aboard: t.flags?.world?.malusAboard ?? null,
      passengers: (t.actor?.system?.passengers?.list ?? []).map((p) => p.id), hide: !!t.flags?.wfrp4e?.hidePassengers } : null),
  });
  return true;
}
const STATE = `(() => ({ world: game.world?.id ?? null, ready: !!game.ready, gm: !!game.user?.isGM,
  players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
  table: (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.name ?? null,
  build: globalThis.MalusSky?.build ?? null, fights: globalThis.MalusFight?.build ?? null,
  active: game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null }))()`;

// bins the test's scene, and the craft a copy bought during it (never deleted; the cast sheets stay for the next cast)
async function cleanup({ by, since }) {
  const out = [], at = new Date().toISOString().slice(0, 10);
  // no start given (--cleanup): what was bought since the test's scene was made, so a copy's own craft stay; no scene, no craft
  const from = since ?? Math.min(...game.scenes.filter((x) => x.getFlag("world", "skycraftTest") && !x.getFlag("world", "buildBin")).map((s) => s._stats?.createdTime ?? Infinity));
  // a fight the round counter opened on the test's map (an effect with Rounds on a copy there), one an earlier run left too
  for (const c of game.combats.filter((x) => x.scene?.getFlag("world", "skycraftTest"))) { await c.delete(); out.push("took the test's fight off the tracker"); }
  const folder = game.folders.find((f) => f.type === "Scene" && f.name === "Build bin") ?? (await Folder.create({ name: "Build bin", type: "Scene" }));
  for (const s of game.scenes.filter((x) => x.getFlag("world", "skycraftTest") && !x.getFlag("world", "buildBin"))) {
    if (s.active) { out.push(`"${s.name}" is the active scene: activate another and run --cleanup again`); continue; }
    await s.update({ name: `(bin) ${s.name}`, folder: folder.id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by, at } });
    out.push(`binned scene "${s.name}" (with its ${s.tokens.size} token(s))`);
  }
  // run 2: only a craft a copy bought (its flag's "made" time): "?? 0" once binned every sandbox actor on --cleanup
  const boughtSince = (x) => { const m = x.getFlag("world", "malusSky")?.made; return typeof m === "number" && m > 0 && m >= from; };
  for (const a of game.actors.filter((x) => x.getFlag("world", "sandbox") && !x.getFlag("world", "buildBin") && boughtSince(x))) out.push(`binned the test's craft "${await window.__sk.binActor(a, by)}"`);
  return out.length ? out : ["nothing to bin"];
}

async function setup({ FIELD }) {
  const st = window.__sk;
  const f = st.scene() ?? await Scene.create({ name: FIELD, width: 4000, height: 2400, padding: 0, backgroundColor: "#6f7a52", tokenVision: false, navigation: false,
    grid: { type: CONST.GRID_TYPES.SQUARE, size: 100, distance: 2, units: "yd" }, flags: { world: { tutorial: true, skycraftTest: true } } });
  if (!f.active) {
    await f.activate();
    for (let i = 0; i < 60 && !game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await st.sleep(250);
    await st.sleep(2000);
  }
  if (game.paused) await game.togglePause(false, { broadcast: true });
  const copies = game.actors.filter((a) => a.type === "character" && a.getFlag("world", "tutorialCopy") && a.hasPlayerOwner && !a.getFlag("world", "buildBin"));
  const playerOf = (a) => game.users.find((u) => !u.isGM && a.testUserPermission(u, "OWNER"))?.name ?? null;
  const owned = copies.filter((a) => playerOf(a));
  const D = owned.find((a) => MalusSky.isDwarf(a)) ?? null, H = owned.find((a) => !MalusSky.isDwarf(a) && playerOf(a) !== playerOf(D ?? a)) ?? null;
  if (!D || !H) return { error: `need a Dwarf copy and one who is no Dwarf, each owned by a player (copies: ${copies.map((a) => `${a.name} (${a.system?.details?.species?.value}, ${playerOf(a) ?? "no player"})`).join(", ") || "none"})` };
  const place = async (a, c, r) => {
    let t = f.tokens.find((x) => x.actorId === a.id);
    if (!t) [t] = await f.createEmbeddedDocuments("Token", [(await a.getTokenDocument({ ...st.px(f, c, r), hidden: false }, { parent: f })).toObject()]);
    else await t.update({ ...st.px(f, c, r), elevation: 0, hidden: false, "flags.world.-=malusAboard": null }, { animate: false, malusSky: true, malusMount: true });
    return t;
  };
  const td = await place(D, 10, 10), th = await place(H, 30, 10);
  const card = (a, t) => ({ id: a.id, name: a.name, player: playerOf(a), token: t.id, species: a.system?.details?.species?.value ?? null,
    sail: a.itemTypes.skill.filter((i) => /^sail\s*\(\s*skycraft/i.test(i.name)).map((i) => i.system?.advances?.value ?? 0)[0] ?? null });
  return { D: card(D, td), H: card(H, th) };
}

// =====================================================================================================================
const s0 = await ev(STATE);
if (s0.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (!s0.gm) { console.log("FAIL the hidden Claude login is not a Gamemaster here"); process.exit(1); }
if (s0.players.length) { console.log(`FAIL players are in the game (${s0.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
await inPage(install);
if (CLEANUP) {
  for (const l of await inPage(cleanup, { by: "skycraft test (#111)" })) info(`clean-up: ${l}`);
  finish();
}
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before the test changes anything", bk);
  info(`backup: ${bk?.path} (${bk?.files} files)`);
} catch (e) { console.log(`FAIL world backup: ${e.message}`); process.exit(1); }
let here = s0;
const current = (s) => s.build === BUILD && s.fights === FIGHTS;
if (!current(here)) {
  info(`this login runs skycraft ${here.build ?? "none"} and ${String(here.fights ?? "no fights by code").slice(0, 60)}: reloading it`);
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  await inPage(install);
  here = await ev(STATE);
}
check(current(here), `0. this login runs ${BUILD}, and ${FIGHTS.slice(0, 60)}`, { build: here.build, fights: here.fights });
if (!current(here)) finish();
const tableFights = (await ev(`MalusFight.ask("state")`, 15000).catch(() => null))?.build ?? null;
check(tableFights === FIGHTS, "0. and so does the table's window, which resolves the blows (F5 it if not)", tableFights);
if (tableFights !== FIGHTS) finish();
const prevScene = s0.active;
info(`the table's window (it runs the sky's code): ${s0.table ?? "none"}`);
const campaign = () => inPage(() => game.actors.filter((a) => a.type === "character" && !a.getFlag("world", "tutorialCopy") && !a.getFlag("world", "buildBin"))
  .map((a) => JSON.stringify({ name: a.name, items: a.items.size, wounds: a.system?.status?.wounds?.value,
    coin: a.items.filter((i) => i.type === "money").map((i) => i.system?.quantity?.value).join(",") })));
const before = await campaign();
const set = await inPage(setup, { FIELD });
if (set.error) { fail("set-up", set.error); finish(); }
const { D, H } = set;
info(`the Dwarf copy: ${D.name} (${D.species}), played by ${D.player}; Sail (Skycraft) ${D.sail ?? "none"}`);
info(`the other copy: ${H.name} (${H.species}), played by ${H.player}`);
const startedAt = Date.now();
const tok = (name) => inPage((name) => window.__sk.box(window.__sk.tok(name)), name);
const tokId = (id) => inPage((id) => window.__sk.box(window.__sk.scene()?.tokens.get(id)), id);
const settled = async (read, ms = 30000) => { let a = await read(); const end = Date.now() + ms; while (Date.now() < end) { await sleep(1500); const b = await read(); if (a && b && a.x === b.x && a.y === b.y && a.e === b.e) return b; a = b; } return a; };
const PD = playerWindow(9345), PH = playerWindow(9346);
let gyro = null, craftActor = null, sailAdded = false;

try {
  await quietFight(true);   // the shots and blows are this test's: no line of theirs wakes the sandbox's DM (run 1 of #129: it started a fight)
  // ---------- 1. the probe ----------
  const probe = await inPage(async () => {
    const out = { gyro: await MalusSky.sheetFor("Gyrocopter"), balloon: await MalusSky.sheetFor("War Balloon"), range: null, crew: null, bow: null, arrow: null };
    try { out.range = game.settings.get("wfrp4e", "rangeAutoCalculation"); } catch {}
    // run 1: no NPC sheet in either pack has "Dwarf" in its name: a Dwarf by species, else any NPC of the Dwarfs pack,
    // else of the Core pack (step 10 gives the crew's token Sail (Skycraft) itself)
    const npcs = [];
    for (const id of ["wfrp4e-dwarfs.actors", "wfrp4e-core.actors"]) {
      const p = game.packs.get(id);
      if (!p) continue;
      const idx = await p.getIndex({ fields: ["type", "system.details.species.value"] });
      for (const e of idx) if (e.type === "npc") npcs.push({ pack: id, name: e.name, dwarf: /\bdwarf/i.test(`${e.name} ${e.system?.details?.species?.value ?? ""}`) });
    }
    const short = (l) => l.map((e) => e.name).sort((a, b) => a.length - b.length)[0] ?? null;
    out.crew = short(npcs.filter((e) => e.dwarf)) ?? short(npcs.filter((e) => e.pack === "wfrp4e-dwarfs.actors")) ?? short(npcs);
    out.crewDwarf = !!npcs.find((e) => e.name === out.crew)?.dwarf;
    const core = game.packs.get("wfrp4e-core.items");
    if (core) {
      const idx = await core.getIndex({ fields: ["type"] });
      out.bow = [...idx].find((e) => e.type === "weapon" && e.name === "Bow")?._id ?? null;
      out.arrow = [...idx].find((e) => e.type === "ammunition" && /^arrows?$/i.test(e.name))?._id ?? null;
    }
    out.sail = !!(await fromUuid("Compendium.wfrp4e-dwarfs.items.Item.RjeALCrsOHPkwf09"));
    // #129: a cart or wagon and a boat, of the vehicle sheets in the packs
    out.vehicles = [];
    for (const p of game.packs.filter((x) => x.documentName === "Actor")) for (const e of p.index) if (e.type === "vehicle") out.vehicles.push(`${p.collection}: ${e.name}`);
    const pick = (re) => out.vehicles.map((x) => x.split(": ").slice(1).join(": ")).filter((n) => re.test(n)).sort((a, b) => a.length - b.length)[0] ?? null;
    out.wagon = pick(/\b(?:wagon|cart|coach|carriage)\b/i);
    // a boat with no deck first: one with a deck has a map of her own since #131 B3 and is not cast as a token
    out.boat = pick(/^(?:rowboat|skiff|coracle)$/i) ?? pick(/\b(?:barge|\w*boat|\w*ship)\b/i);
    return out;
  });
  info(`1. ${J(probe)}`);
  check(!!probe.gyro && !!probe.balloon, "1. the Dwarfs pack's Gyrocopter and War Balloon sheets are found", probe);
  check(probe.sail, "1. the Dwarfs pack's Sail (Skycraft) skill is found", probe.sail);
  if (!probe.gyro || !probe.balloon) throw new Error("no skycraft sheets");

  await PD.open(D.player);
  info(`the Dwarf's window: ${D.player} logged in`);
  await PH.open(H.player);
  info(`the other's window: ${H.player} logged in`);
  // owed tests an earlier run left on the copies are not this run's
  const stale = await inPage(async (ids) => { const out = []; for (const id of ids) for (const e of MalusTests.owedFor(game.actors.get(id)).filter((e) => /^sky_/.test(e.asker ?? ""))) { await MalusTests.dropOwed({ id: e.id }); out.push(e.asker); } return out; }, [D.id, H.id]);
  info(`owed sky tests left by an earlier run: ${stale.join(", ") || "none"}`);

  // ---------- 2. Sail (Skycraft) on the Dwarf copy (its player's own window; the hidden login hung on a copy's skill, 12-19) ----------
  if (!(D.sail > 0)) {
    const r2 = await PD.run(async ({ id, uuid }) => {
      const within = (pr, what) => Promise.race([Promise.resolve(pr).then(() => `${what}: done`, (e) => `${what}: error ${e?.message ?? e}`), new Promise((r) => setTimeout(() => r(`${what}: no answer in 20 s`), 20000))]);
      const a = game.actors.get(id), src = (await fromUuid(uuid))?.toObject();
      if (!src) return { error: "no Sail (Skycraft) in the Dwarfs pack" };
      delete src._id; foundry.utils.setProperty(src, "system.advances.value", 10);
      const said = await within(a.createEmbeddedDocuments("Item", [src], { skipSpecialisationChoice: true }), "Sail (Skycraft) added");
      return { said, sail: a.itemTypes.skill.filter((i) => /^sail\s*\(\s*skycraft/i.test(i.name)).map((i) => i.system?.advances?.value) };
    }, { id: D.id, uuid: SAIL_UUID }, 60000);
    info(`2. ${J(r2)}`);
    sailAdded = /done/.test(r2?.said ?? "");
    check((r2?.sail ?? []).some((n) => n > 0), "2. the Dwarf copy has advances in Sail (Skycraft) for the test", r2);
  } else info(`2. the Dwarf copy already has Sail (Skycraft) ${D.sail}`);

  // ---------- 3. buying: the Dwarf only ----------
  const o3a = await helper({ action: "shop", op: "offer", to: H.name, items: [{ item: "Gyrocopter" }] });
  check(/^Refused: .*Dwarf skycraft.*never willingly given or sold to an outsider/.test(o3a), "3. a copy who is no Dwarf is refused a Gyrocopter by the book", o3a);
  const r3 = await doLine(`> Do: coin ${D.name}, +300gc, the PC step's gyrocopter money`);
  check(/^ok/.test(r3), "3. coin for the gyrocopter", r3);
  await sleep(2000);
  const d3 = await digestNow();
  const o3 = await helper({ action: "shop", op: "offer", to: D.name, items: [{ item: "Gyrocopter" }] });
  info(`3. offer: ${o3}`);
  check(/pay card for a Gyrocopter \(250/.test(o3), "3. the Dwarf copy gets a pay card at the Dwarfs sheet's price", o3);
  const card = await waitFor(() => PD.run(() => { const m = [...game.messages.contents].reverse().find((x) => x.flags?.world?.malusOfferCard || x.flags?.world?.malusBill); return m ? m.id : null; }), 15000);
  const pressed = card ? await PD.run((id) => { const el = document.querySelector(`[data-message-id="${id}"]`); const b = el && [...el.querySelectorAll("button, a[data-action], [data-action]")].find((x) => /pay/i.test(`${x.dataset?.action ?? ""} ${x.textContent}`)); if (!b) return "no Pay button"; b.click(); return "clicked"; }, card) : "no card";
  info(`3. Pay: ${pressed}`);
  craftActor = await waitFor(() => inPage(({ id, t0 }) => { const a = game.actors.find((a) => a.getFlag("world", "malusSky")?.owner === id && (a.getFlag("world", "malusSky")?.made ?? 0) >= t0 && !a.getFlag("world", "buildBin"));
    return a ? { id: a.id, name: a.name, type: a.type, vt: a.system?.vehicleType ?? null, weapons: a.items.filter((i) => i.type === "weapon").map((i) => i.name), owners: game.users.filter((u) => !u.isGM && a.testUserPermission(u, "OWNER")).map((u) => u.name), sandbox: !!a.getFlag("world", "sandbox") } : null; }, { id: D.id, t0: startedAt }), 30000);
  check(!!craftActor && craftActor.type === "vehicle" && craftActor.owners.includes(D.player) && craftActor.sandbox, "3. paid: the craft is made from the Dwarfs sheet, a vehicle, its player's, in the sandbox", craftActor);
  if (!craftActor) throw new Error("no craft was made after the Pay");
  check(craftActor.weapons.includes("Steam Gun"), "3. #118: the bought Gyrocopter carries its Steam Gun from the Dwarfs items pack (the pack's sheet has none)", craftActor.weapons);
  const w3 = await inPage((id) => { const w = game.actors.get(id).system.status.wounds; return { w: Number(w.value), max: Number(w.max) }; }, craftActor.id);
  check(whole(w3), "3. #129: the bought Gyrocopter is handed over at its full Wounds (the pack stores 0)", w3);
  const l3 = await newDigest(d3, /was made from the Dwarfs sheet, owned by their player/, 60000);
  check(!!l3, "3. the DM's digest says so", l3);
  gyro = await waitFor(() => inPage((id) => window.__sk.box(window.__sk.of(id)), craftActor.id), 15000);
  const d0 = await tokId(D.token);
  check(!!gyro && gyro.hide && Math.hypot(gyro.x - d0.x, gyro.y - d0.y) <= 300, "3. its token stands beside the copy, the system's passenger icons hidden", { gyro, copy: d0 });
  if (!gyro) throw new Error("the bought craft has no token on the test's map");

  // ---------- 4. boarding and taking off ----------
  const ops4 = await waitFor(async () => { const o = await PD.ops(); return o.includes(`board:${gyro.id}`) ? o : null; }, 15000) ?? await PD.ops();
  check(ops4.includes(`board:${gyro.id}`), "4. the Dwarf's panel offers Board beside the landed craft", ops4);
  info(`4. Board: ${await PD.press(D.id, "board", gyro.id)}`);
  const g4 = await waitFor(async () => { const g = await tokId(gyro.id); return g?.sky?.pilot === D.token ? g : null; }, 15000) ?? await tokId(gyro.id);
  const d4 = await tokId(D.token);
  check(g4?.sky?.pilot === D.token && d4?.aboard?.craft === gyro.id && g4.passengers.includes(D.id), "4. aboard: the copy took the controls; the vehicle sheet lists it", { g4, d4 });
  const ops4b = await waitFor(async () => { const o = await PD.ops(); return o.includes(`takeoff:${gyro.id}`) ? o : null; }, 10000) ?? await PD.ops();
  check(ops4b.includes(`takeoff:${gyro.id}`) && ops4b.includes(`alight:${gyro.id}`), "4. the pilot's panel offers Take off and Get off", ops4b);
  const t4 = Date.now() - 500;
  info(`4. Take off (12 yards): ${await PD.press(D.id, "takeoff", gyro.id, "12")}`);
  info(`4. the roll: ${await PD.rollOwed(D.id, "sky_takeoff", 5)}`);
  const g4c = await waitFor(async () => { const g = await tokId(gyro.id); return g?.e === 12 ? g : null; }, 30000) ?? await tokId(gyro.id);
  const d4c = await tokId(D.token);
  check(g4c?.e === 12 && d4c?.e === 12, "4. the owed Average Sail (Skycraft) test passed: the craft and its pilot are 12 yards up", { g4c, d4c });
  check(g4c?.sky?.coal?.hours === 8 || SE.coalHours(g4c?.sky?.coal) === 8, "4. coal primed for 8 hours", g4c?.sky?.coal);
  const l4 = await tableLine(t4, /took off in .+: 12 yards up, coal for 8 hours/, 30000);
  check(!!l4, "4. the DM is told the take-off with the test's result", l4);

  // ---------- 5. in the air: over a ground token, not stacked; the copy cannot step off; a GM window's tool cannot fly it ----------
  const c5 = await SM({ action: "cast", who: [{ name: "Goblin", as: GOB, at: [40, 30], hidden: false }] });
  info(`5. cast: ${c5.split("\n")[0]}`);
  const gob = await waitFor(() => tok(GOB), 10000);
  if (!gob) throw new Error("no goblin on the map");
  const tool = await inPage(async ({ id, x }) => { const t = window.__sk.scene().tokens.get(id); try { await t.move([{ x, y: t.y }], { method: "api", autoRotate: false, constrainOptions: { ignoreWalls: true, ignoreCost: true } }); } catch (e) { return `threw: ${e.message}`; } await window.__sk.sleep(2000); return { x: t.x }; }, { id: gyro.id, x: g4c.x + 400 });
  const g5a = await tokId(gyro.id);
  check(g5a.x === g4c.x && g5a.y === g4c.y, "5. Rule Zero: this GM window's tool does not fly a craft a PC pilots", { tool, g5a });
  info(`5. the pilot's own move over the goblin: ${await PD.drag(gyro.id, gob.x, gob.y)}`);
  const g5 = await settled(() => tokId(gyro.id), 20000), d5 = await settled(() => tokId(D.token), 20000);
  await sleep(4000);
  const gob5 = await tok(GOB), g5b = await tokId(gyro.id);
  check(g5b.x === gob.x && g5b.y === gob.y && gob5.x === gob.x && gob5.y === gob.y, "5. the craft in the air stands over the goblin and neither is stepped aside", { g5b, gob5 });
  check(d5.x - g5.x === d4c.x - g4c.x && d5.y - g5.y === d4c.y - g4c.y && d5.e === 12, "5. the copy was carried with it, its spot aboard kept", { d5, g5 });
  info(`5. the copy's own step off in the air: ${await PD.drag(D.token, d5.x + 300, d5.y)}`);
  const d5b = await tokId(D.token);
  check(d5b.x === d5.x && d5b.y === d5.y, "5. nobody aboard steps off a craft in the air", d5b);

  // ---------- 6. Flight odds: a shot at the flier counts one band further; the flier's own shot -20 ----------
  if (probe.bow && probe.arrow) {
    // the goblin is moved 8 squares off first (16 yards) and given a bow and arrows
    const arm = (name) => inPage(async ({ name, bow, arrow }) => {
      const t = window.__sk.tok(name) ?? window.__sk.scene().tokens.find((x) => x.name === name), a = t?.actor;
      if (!a) return { error: `no ${name}` };
      const core = game.packs.get("wfrp4e-core.items");
      if (!a.items.find((i) => i.type === "weapon" && i.name === "Bow")) {
        const w = (await core.getDocument(bow)).toObject(), am = (await core.getDocument(arrow)).toObject();
        delete w._id; delete am._id; foundry.utils.setProperty(am, "system.quantity.value", 20);
        await a.createEmbeddedDocuments("Item", [am, w]);
        const ai = a.items.find((i) => i.type === "ammunition"), wi = a.items.find((i) => i.type === "weapon" && i.name === "Bow");
        if (ai && wi) await wi.update({ "system.currentAmmo.value": ai.id, "system.equipped.value": true });
      }
      return { uuid: a.uuid, weapons: a.items.filter((i) => i.type === "weapon").map((i) => i.name), ammo: a.items.filter((i) => i.type === "ammunition").map((i) => `${i.name} x${i.system?.quantity?.value}`) };
    }, { name, bow: probe.bow, arrow: probe.arrow });
    await inPage(async ({ n, x }) => { const t = window.__sk.tok(n); await t.update({ x }, { animate: false }); await window.__sk.sleep(1200); return true; }, { n: GOB, x: gob.x + 800 });
    const gobArmed = await arm(GOB);
    info(`6. the goblin armed: ${J(gobArmed)}`);
    // #118: a Core Goblin has no Ranged (Bow): no Ranged Test without the weapon's own Specialisation (Core p. 297), the
    // line is refused and names what it can attack with (the system would roll the Bow on Ballistic Skill all the same)
    const t6 = Date.now() - 2000;
    const u6 = await ev(`MalusFight.ask("attack", ${J({ line: `> Attack: ${GOB} on ${gyro.name}, Bow`, mode: MODE })})`, 60000).catch((e) => ({ error: e.message }));
    const told6 = ((await ev(`MalusFight.ask("state")`, 15000).catch(() => null))?.lines ?? []).filter((l) => l.at >= t6).map((l) => l.text).join(" | ");
    check(!u6?.messageId && /has no Ranged \(Bow\).*Core p\. 297.*cannot shoot the Bow/.test(told6), "6. #118: a goblin with no Ranged (Bow) is refused the Bow shot by the book (Core p. 297), told what it can attack with", { u6, told6: told6.slice(0, 600) });
    info(`6. its Ranged (Bow) given: ${J(gobArmed?.uuid ? await giveRangedSkill(gobArmed.uuid, "bow") : { error: "no uuid" })}`);
    await lookAt(GOB, gyro.name);
    await forceFight([{ roll: 97 }, { roll: 3 }]);
    const a6 = await ev(`MalusFight.ask("attack", ${J({ line: `> Attack: ${GOB} on ${gyro.name}, Bow`, mode: MODE })})`, 60000).catch((e) => ({ error: e.message }));
    const m6 = a6?.messageId ? await inPage((id) => { const t = game.messages.get(id)?.system?.test; return JSON.stringify({ mod: t?.preData?.testModifier ?? null, tip: t?.result?.breakdown ?? t?.context?.breakdown ?? null }).slice(0, 1500); }, a6.messageId) : J(a6).slice(0, 400);
    info(`6. the goblin's shot at the flying craft, as the card counted it: ${m6}`);
    check(/Flying target: one range band further/.test(m6 ?? ""), "6. a shot at the flier counts one range band further (by code)", m6);
    const c6 = a6?.messageId ? await cardOf(a6.messageId) : null;
    info(`6. #118: the card: ${J(c6)}`);
    check(/Shooting at an Enormous target: Gyrocopter, 5 yards long \(Dwarfs\), Core p\. 162 \(\+40 Modifier\)/.test(c6?.mods ?? "") && !/Tiny/.test(c6?.mods ?? ""),
      "6. #118: the shot at the gyrocopter counts it Enormous (+40) by the books, the system's Tiny (-30) taken off the card", c6);
    check(c6?.size === 40, "6. #118: the test keeps the book's Size (+40), so a hit only its Size made is at +0 SL (Core p. 162)", c6?.size);
    check(!!c6 && c6.char !== "ws" && !/\(Weapon Skill\)/.test(c6.content), "6. #118: a goblin with Ranged (Bow) shoots on it, not on Weapon Skill", c6);
    // the same shot at a sheet left at the system's default Length (25, an Average target there): the system gives it no
    // Size, so nothing is taken back and the target is the same
    const len = (v) => inPage(async ({ n, v }) => { const a = window.__sk.tok(n).actor, was = a.system.details.length?.value ?? null; await a.update({ "system.details.length.value": v }); return { was, size: a.system.details.size?.value ?? null }; }, { n: gyro.name, v });
    const l6 = await len(25);
    try {
      await lookAt(GOB, gyro.name);
      await forceFight([{ roll: 97 }, { roll: 3 }]);
      const b6 = await ev(`MalusFight.ask("attack", ${J({ line: `> Attack: ${GOB} on ${gyro.name}, Bow`, mode: MODE })})`, 60000).catch((e) => ({ error: e.message }));
      const d6 = b6?.messageId ? await cardOf(b6.messageId) : null;
      check(!!d6 && d6.target === c6?.target && d6.size === 40, `6. #118: at a Length of 25 (the system: ${l6.size}) the shot's target is the same, ${c6?.target}`, { l6, d6, b6: b6?.messageId ? undefined : b6 });
    } finally { await len(l6.was); }
  } else fail("6. no Bow and arrows in the Core items pack to arm the goblin", probe);

  // ---------- 7. coal: the steam gun twice makes it 4 hours; an hour left; out ----------
  const d7 = await digestNow(), t7 = Date.now() - 500;
  const gun = await inPage(async ({ id, pc }) => {
    const t = window.__sk.scene().tokens.get(id), w = t.actor.items.find((i) => /steam\s*(gun|cannon)/i.test(i.name));
    const shot = { item: { name: w?.name ?? "Steam Gun" }, options: { vehicle: { scene: t.parent.id, token: t.id, actor: t.actor.id } }, actor: game.actors.get(pc) };
    Hooks.callAll("wfrp4e:rollTest", shot); await window.__sk.sleep(2500);
    Hooks.callAll("wfrp4e:rollTest", shot); await window.__sk.sleep(3500);
    return { weapon: w?.name ?? null, items: t.actor.items.map((i) => `${i.type}: ${i.name}`).slice(0, 20), coal: t.flags?.world?.malusSky?.coal ?? null };
  }, { id: gyro.id, pc: D.id });
  info(`7. the steam gun fired twice (its roll's hook, as the vehicle sheet sets it): ${J(gun)}`);
  check(gun.coal?.shots === 2 && SE.coalHours(gun.coal) === 4, "7. after the steam gun's second shot the coal lasts 4 hours", gun.coal);
  const l7 = await newDigest(d7, /steam gun has fired more than once this flight/, 30000);
  const g7 = ((await ev(`MalusTests.ask("state")`, 20000)).log ?? []).filter((x) => x.at >= t7 && /^sky steam gun/.test(String(x.what))).map((x) => String(x.what));
  info(`7. the table's log of the shots: ${J(g7)}`);
  check(!!l7, "7. the DM is told", l7);
  const tick = (secs, said) => inPage(async ({ id, secs, said }) => {
    const t = window.__sk.scene().tokens.get(id), c = t.flags.world.malusSky.coal;
    await t.update({ "flags.world.malusSky.coal": { ...c, at: game.time.worldTime - secs, said } }, { malusSky: true, malusMount: true });
    await window.__sk.sleep(800);
    await game.time.advance(1);
    await window.__sk.sleep(3000);
    return t.flags.world.malusSky.coal;
  }, { id: gyro.id, secs, said });
  const d7b = await digestNow();
  info(`7. coal set to 3 h 10 min burnt: ${J(await tick(3 * 3600 + 600, null))}`);
  const l7b = await newDigest(d7b, /has about an hour of coal left/, 60000);
  check(!!l7b, "7. an hour of coal left: the DM is told", l7b);
  const d7c = await digestNow();
  info(`7. coal set to 4 h 1 min burnt: ${J(await tick(4 * 3600 + 60, "hour"))}`);
  const l7c = await newDigest(d7c, /is out of coal: it must come down/, 60000);
  check(!!l7c, "7. out of coal: the DM is told it must come down", l7c);
  const w7 = await PD.run(() => [...game.messages.contents].reverse().slice(0, 10).some((m) => /out of coal/.test(m.content ?? "")));
  check(w7, "7. the pilot's player is told privately", w7);

  // ---------- 8. a Critical on the flying craft ----------
  const d8 = await digestNow();
  await inPage(async (id) => { const a = game.actors.get(id); await a.createEmbeddedDocuments("Item", [{ name: "zz Test critical (skycraft PC step)", type: "critical" }]); await window.__sk.sleep(1500); return true; }, craftActor.id);
  const l8 = await newDigest(d8, /A Critical on .+ while it flies \d+ yards? up/, 60000);
  check(!!l8, "8. a Critical on a craft in the air: the DM is told it drops, how far theirs", l8);

  // ---------- 9. height, a burst, landing and getting off ----------
  info(`9. Height 20: ${await PD.press(D.id, "height", gyro.id, "20")}`);
  const g9 = await waitFor(async () => { const g = await tokId(gyro.id); return g?.e === 20 ? g : null; }, 15000) ?? await tokId(gyro.id);
  check(g9?.e === 20 && (await tokId(D.token)).e === 20, "9. Height: the craft and its pilot at 20 yards, no test", g9);
  const t9 = Date.now() - 500;
  info(`9. Burst: ${await PD.press(D.id, "burst", gyro.id)}`);
  info(`9. the roll: ${await PD.rollOwed(D.id, "sky_burst", 5)}`);
  const l9 = await tableLine(t9, /pushed .+ to a burst of speed: this turn it moves up to 5 times its Move/, 30000);
  check(!!l9, "9. a burst: the Challenging test passed, the DM told 5 times its Move", l9);
  const t9b = Date.now() - 500;
  info(`9. Land: ${await PD.press(D.id, "land", gyro.id)}`);
  info(`9. the roll: ${await PD.rollOwed(D.id, "sky_land", 5)}`);
  const g9b = await waitFor(async () => { const g = await tokId(gyro.id); return g?.e === 0 ? g : null; }, 30000) ?? await tokId(gyro.id);
  check(g9b?.e === 0 && (await tokId(D.token)).e === 0 && !g9b?.sky?.coal, "9. landed: the craft and its pilot on the ground, the coal clock off", g9b);
  check(!!(await tableLine(t9b, /landed /, 20000)), "9. the DM is told the landing");
  info(`9. Get off: ${await PD.press(D.id, "alight", gyro.id)}`);
  const d9 = await waitFor(async () => { const d = await tokId(D.token); return d && !d.aboard ? d : null; }, 15000) ?? await tokId(D.token);
  const g9c = await tokId(gyro.id);
  check(!d9.aboard && !g9c.passengers.includes(D.id) && !g9c.sky?.pilot, "9. off: the copy stands beside it, the sheet's passengers and the controls free", { d9, g9c });

  // ---------- 10. the DM's own Gyrocopter with an NPC crew ----------
  if (probe.crew) {
    // a Gyrocopter sheet an earlier run's cast left goes to the bin first, so that this cast makes a new one; step 11's
    // War Balloon takes the older sheet when there is one (cast makes both whole: #129's PC run 2)
    const old10 = await inPage(async (by) => { const out = []; for (const a of game.actors.filter((x) => x.type === "vehicle" && x.name === "Gyrocopter" && x.getFlag("world", "sandbox") && x.folder?.name === "Sandbox cast" && !x.hasPlayerOwner)) out.push(await window.__sk.binActor(a, by)); return out; }, "skycraft test (#111)");
    info(`10. cast sheets of earlier runs put in the bin: ${old10.join(", ") || "none"}`);
    const c10 = await SM({ action: "cast", who: [{ name: "Gyrocopter", as: NPCGYRO, at: [50, 10], hidden: false, crew: probe.crew }] });
    info(`10. cast: ${c10.split("\n")[0]}`);
    check(/Crew: Aboard /.test(c10), "10. cast with crew: the crew is put aboard and named", c10);
    const ng = await waitFor(() => tok(NPCGYRO), 10000);
    const w10 = await sheetOf(NPCGYRO), made10 = await inPage(({ n, t0 }) => { const a = game.actors.get(window.__sk.tok(n)?.actorId); return a ? { id: a.id, isNew: Number(a._stats?.createdTime ?? 0) >= t0, base: Number(a.system.status.wounds.value) } : null; }, { n: NPCGYRO, t0: startedAt });
    check(whole(w10) && made10?.isNew, "10. #129: a Gyrocopter cast from a new sheet starts at its full Wounds (the pack stores 0)", { w10, made10 });
    const ngArms = ng ? await inPage((id) => window.__sk.scene().tokens.get(id)?.actor?.items.filter((i) => i.type === "weapon").map((i) => i.name) ?? null, ng.id) : null;
    // #118: how the system fires a vehicle sheet's weapon (on whose skill), read from its own code for the guide's line
    const vw = await inPage(async () => {
      const src = [...(game.system.esmodules ?? [])][0] ?? "wfrp4e.js";
      const txt = await (await fetch(`/systems/${game.system.id}/${src}`)).text();
      const out = [];
      for (let i = txt.indexOf("setupWeapon("); i >= 0 && out.length < 6; i = txt.indexOf("setupWeapon(", i + 1)) {
        const w = txt.slice(Math.max(0, i - 300), i + 200);
        if (/vehicle/i.test(w)) out.push(w.replace(/\s+/g, " "));
      }
      return { src, size: txt.length, near: out };
    }).catch((e) => ({ error: e.message }));
    info(`10. #118: the system's own code firing a vehicle's weapon (setupWeapon beside "vehicle"): ${J(vw).slice(0, 3000)}`);
    check(/zz NPC Gyrocopter carries its Steam Gun \(Dwarfs\)/.test(c10) && (ngArms ?? []).filter((n) => n === "Steam Gun").length === 1,
      "10. #118: a cast Gyrocopter carries one Steam Gun from the Dwarfs items pack, and the cast's answer says so", { c10: c10.slice(0, 600), ngArms });
    // (their name once they have it: a cast stranger's token is renamed a moment after it is made)
    const crew = ng ? await inPage(async (id) => { const t = window.__sk.scene().tokens.find((x) => x.flags?.world?.malusAboard?.craft === id);
      for (let i = 0; t && i < 40 && t.name === game.actors.get(t.actorId)?.name; i++) await window.__sk.sleep(500);
      return t ? { id: t.id, name: t.name, sail: t.actor.itemTypes.skill.filter((i) => /^sail\s*\(\s*skycraft/i.test(i.name)).map((i) => i.system?.advances?.value) } : null; }, ng.id) : null;
    info(`10. the crew: ${J(crew)}${probe.crewDwarf ? "" : " (no Dwarf NPC sheet in the packs: another NPC stands in, given Sail below)"}`);
    if (ng && crew) {
      if (!ng.sky?.pilot) {
        // no Dwarf sheet in the packs has Sail (Skycraft): the crew's token is given it, then re-seated by the DM's Do lines
        const r10 = await inPage(async ({ id, uuid }) => { const t = window.__sk.scene().tokens.get(id), src = (await fromUuid(uuid))?.toObject(); if (!src) return "no skill"; delete src._id; foundry.utils.setProperty(src, "system.advances.value", 10);
          await t.actor.createEmbeddedDocuments("Item", [src], { skipSpecialisationChoice: true }); return t.actor.itemTypes.skill.filter((i) => /^sail\s*\(\s*skycraft/i.test(i.name)).map((i) => i.system?.advances?.value); }, { id: crew.id, uuid: SAIL_UUID });
        info(`10. Sail (Skycraft) on the crew's token: ${J(r10)}`);
        info(`10. ${await doLine(`> Do: dismount ${crew.name}`)}`);
        info(`10. ${await doLine(`> Do: mount ${crew.name} on ${NPCGYRO}`)}`);
      }
      const ng2 = await tok(NPCGYRO);
      check(ng2?.sky?.pilot === crew.id, "10. the NPC with Sail (Skycraft) has the controls", ng2?.sky);
      await forceTable([5]);
      const r10b = await doLine(`> Move: ${NPCGYRO} to here, 15 yards up`);
      info(`10. ${r10b}`);
      const ng3 = await waitFor(async () => { const g = await tok(NPCGYRO); return g?.e === 15 ? g : null; }, 20000) ?? await tok(NPCGYRO);
      const cr3 = await tokId(crew.id);
      check(/took off in/.test(r10b) && ng3?.e === 15 && cr3?.e === 15, "10. a Move line with a height: the NPC pilot's take-off test rolled, the craft and crew up", { r10b, ng3, cr3 });
      // a shot from the air: the crew's bow at the goblin is -20
      if (probe.bow && probe.arrow) {
        const armed = await inPage(async ({ id, bow, arrow }) => {
          const a = window.__sk.scene().tokens.get(id).actor, core = game.packs.get("wfrp4e-core.items");
          const w = (await core.getDocument(bow)).toObject(), am = (await core.getDocument(arrow)).toObject();
          delete w._id; delete am._id; foundry.utils.setProperty(am, "system.quantity.value", 20);
          await a.createEmbeddedDocuments("Item", [am, w]);
          const ai = a.items.find((i) => i.type === "ammunition"), wi = a.items.find((i) => i.type === "weapon" && i.name === "Bow");
          if (ai && wi) await wi.update({ "system.currentAmmo.value": ai.id, "system.equipped.value": true });
          return { uuid: a.uuid, weapons: a.items.filter((i) => i.type === "weapon").map((i) => i.name) };
        }, { id: crew.id, bow: probe.bow, arrow: probe.arrow });
        info(`10. the crew armed: ${J(armed)}; its Ranged (Bow) (#118, Core p. 297): ${J(await giveRangedSkill(armed.uuid, "bow"))}`);
        await forceFight([{ roll: 97 }, { roll: 3 }]);
        const a10 = await ev(`MalusFight.ask("attack", ${J({ line: `> Attack: ${crew.name} on ${GOB}, Bow`, mode: MODE })})`, 60000).catch((e) => ({ error: e.message }));
        const m10 = a10?.messageId ? await inPage((id) => { const t = game.messages.get(id)?.system?.test; return JSON.stringify({ mod: t?.preData?.testModifier ?? null, tip: t?.result?.breakdown ?? t?.context?.breakdown ?? null }).slice(0, 1500); }, a10.messageId) : J(a10).slice(0, 400);
        info(`10. the crew's shot from the air, as the card counted it: ${m10}`);
        check(/Shooting while flying \(Flight\)/.test(m10 ?? ""), "10. the flier's own shot is -20 (by code)", m10);
      }
      const r10c = await doLine(`> Move: ${NPCGYRO} to here, land, no test`);
      info(`10. ${r10c}`);
      const ng4 = await waitFor(async () => { const g = await tok(NPCGYRO); return g?.e === 0 ? g : null; }, 20000) ?? await tok(NPCGYRO);
      check(/^ok/.test(r10c) && ng4?.e === 0 && (await tokId(crew.id)).e === 0, "10. the DM's ruling brings it down with no test (\"land, no test\")", { r10c, ng4 });

      // ---- #129: blows at vehicles, the DM's lines (the goblin with a melee attack of its own, by name)
      {
        const mel = await meleeOf(GOB);
        info(`10. #129: the goblin strikes with ${mel}; the vehicles in the packs: ${J(probe.vehicles)}`);
        const hit = `> Attack: ${GOB} on`, with_ = mel ? `, ${mel}` : "";
        const own = async () => (await inPage((id) => { const a = window.__sk.scene().tokens.get(id)?.actor; return a ? Number(a.system.status.wounds.value) : null; }, crew.id));
        const crew0 = await own();
        const b1 = await blow(`${hit} ${NPCGYRO}${with_}, standing still`, NPCGYRO, [{ roll: 12 }]);
        check(/did not defend \(it stands still, so it counts as -10 SL: Dwarfs/.test(b1.told) && harmed(b1, b1.sl + 10), "10. #129: a blow at the gyrocopter standing still: against -10 SL, its Toughness Bonus alone off the damage", b1);
        const b2 = await blow(`${hit} ${NPCGYRO}${with_}, standing still`, NPCGYRO, [{ roll: 95 }]);
        check(b2.sl < 0 && harmed(b2, b2.sl + 10), "10. #129: a failed roll still beats -10 SL", b2);
        const b3 = await blow(`${hit} ${NPCGYRO}${with_}, moving`, NPCGYRO, [{ roll: 12 }, { roll: 95 }]);
        const dsl = Number(b3.told.match(/defended with .*?\(([+-]\d+) SL/)?.[1] ?? NaN);
        check(b3.told.includes(`defended with ${crew.name}'s Sail (Skycraft)`) && harmed(b3, b3.sl - dsl), "10. #129: moving, its pilot opposes with Sail (Skycraft); the lost defence harms the craft", b3);
        check((await own()) === crew0, "10. #129: and never the pilot", { was: crew0, now: await own() });
        const b4 = await blow(`${hit} ${NPCGYRO}${with_}, moving`, NPCGYRO, [{ roll: 95 }, { roll: 3 }]);
        check(/Miss: zz NPC Gyrocopter won by/.test(b4.told) && b4.after.w === b4.before.w && !b4.after.oppose, "10. #129: a won defence: a miss, no Wounds", b4);
        const b5 = await blow(`${hit} ${NPCGYRO}${with_}, moving, free`, NPCGYRO, [{ roll: 95 }]);
        check(/did not defend \(a free attack\)\. Miss/.test(b5.told) && b5.after.w === b5.before.w, "10. #129: a free attack on it moving: nobody opposes, a failed roll misses", b5);
        // no word from the DM: what the map shows. In a fight, the craft flown since its pilot's last Turn began is moving
        const c0 = await blow(`${hit} ${NPCGYRO}${with_}`, NPCGYRO, [{ roll: 12 }]);
        check(/it stands still/.test(c0.told), "10. #129: no word on the line and no fight on: it stands still", c0);
        const fightId = await inPage(async ({ names, id }) => {
          const s = window.__sk.scene();
          if (globalThis.MalusRounds) MalusRounds.hold = true;
          const c = await Combat.create({ scene: s.id, active: true, flags: { world: { fightTest: true } } });
          const ts = [s.tokens.get(id), ...names.map((n) => window.__sk.tok(n))];
          await c.createEmbeddedDocuments("Combatant", ts.map((t, i) => ({ tokenId: t.id, sceneId: s.id, actorId: t.actorId, initiative: 50 - i })));
          await c.startCombat();
          return c.id;
        }, { names: [GOB], id: crew.id });
        try {
          await sleep(1500);
          await inPage(async (id) => { const t = window.__sk.scene().tokens.get(id); await t.move([{ x: t.x + 600, y: t.y }], { method: "api", autoRotate: false, constrainOptions: { ignoreWalls: true, ignoreCost: true } }); await window.__sk.sleep(2500); }, ng.id);
          const hist = await inPage((ids) => ids.map((id) => { const t = window.__sk.scene().tokens.get(id); return { name: t.name, x: t.x, path: (t.movementHistory ?? []).map((w) => [w.x, w.y]) }; }), [ng.id, crew.id]);
          await lookAt(GOB, NPCGYRO);
          const b6 = await blow(`${hit} ${NPCGYRO}${with_}`, NPCGYRO, [{ roll: 95 }, { roll: 3 }]);
          check(b6.told.includes(`defended with ${crew.name}'s Sail (Skycraft)`), "10. #129: flown in its pilot's Turn of a fight: it is moving, by the map, with no word from the DM", { b6, hist });
        } finally { await inPage(async (id) => { await game.combats.get(id)?.delete(); if (globalThis.MalusRounds) MalusRounds.hold = false; return true; }, fightId).catch((e) => fail("10. #129: the test's fight could not be taken off the tracker", String(e))); }
        // a Critical, and 0 Wounds
        const b7 = await blow(`${hit} ${NPCGYRO}${with_}, standing still`, NPCGYRO, [{ roll: 11 }], { wounds: 1 });
        check(/A Critical on zz NPC Gyrocopter: no Critical Wound/.test(b7.told) && /is at 0 Wounds: destroyed/.test(b7.told) && b7.after.w === 0 && !b7.after.prone && b7.after.crits === b7.before.crits,
          "10. #129: a Critical that takes it to 0 Wounds: no Critical Wound on its sheet, no Prone, destroyed by the Dwarfs book", b7);
        // a land vehicle (Enemy in Shadows Companion) and a boat (Sea of Claws)
        // (the sheet's own pack named: the cast's own list has no Sea of Claws)
        const packOf = (name) => probe.vehicles.find((v) => v.endsWith(`: ${name}`))?.split(": ")[0];
        const put = async (name, as, at) => { info(`10. #129: ${(await SM({ action: "cast", who: [{ name, as, at, hidden: false, pack: packOf(name) }] })).split("\n")[0]}`); return waitFor(() => tok(as), 10000); };
        if (probe.wagon && await put(probe.wagon, WAGON, [60, 30])) {
          const w1 = await blow(`${hit} ${WAGON}${with_}`, WAGON, [{ roll: 95 }]);
          check(/stands still hits automatically: Enemy in Shadows Companion/.test(w1.told) && harmed(w1, 0), `10. #129: a failed blow at the ${probe.wagon} standing still hits at +0 SL`, w1);
          const w2 = await blow(`${hit} ${WAGON}${with_}, moving`, WAGON, [{ roll: 95 }]);
          check(/a called shot at -20/.test(w2.told) && /Miss: the attack failed/.test(w2.told) && w2.target === w1.target - 20, "10. #129: moving, a called shot at -20, and a failed one misses", { w1: w1.target, w2 });
          const w3 = await blow(`${hit} ${WAGON}${with_}, called shot at the wheels`, WAGON, [{ roll: 95 }]);
          check(/did not defend \(a called shot at -20/.test(w3.told) && /Miss: the attack failed/.test(w3.told) && w3.target === w1.target - 20, "10. #129: standing still, a called shot at its wheels is no automatic hit", w3);
          // a Monstrous goblin: two Sizes larger than a wagon (Core p. 341), which the system leaves out against a vehicle
          const big = await inPage(async (n) => {
            const a = window.__sk.tok(n).actor, pack = game.packs.get("wfrp4e-core.items"), idx = await pack.getIndex(), e = idx.find((i) => i.type === "trait" && i.name === "Size");
            const had = a.itemTypes.trait.find((i) => i.name === "Size"), was = had?.system.specification.value ?? null;
            if (!had && !e) return { error: "no Size trait in the Core items" };
            if (had) await had.update({ "system.specification.value": "Monstrous" });
            else { const d = (await pack.getDocument(e._id)).toObject(); delete d._id; d.system.specification.value = "Monstrous"; await a.createEmbeddedDocuments("Item", [d]); }
            await window.__sk.sleep(800);
            return { was, size: a.details?.size?.value ?? a.system.details.size.value };
          }, GOB);
          if (big.error || big.size !== "mnst") fail("10. #129: set-up: a Monstrous goblin", big);
          else {
            const w4 = await blow(`${hit} ${WAGON}${with_}`, WAGON, [{ roll: 14 }]);
            const sum = w4.dmg + w4.sl, die = 4, want = ((w4.sl >= die ? sum : w4.dmg + die) + die) * 2;
            check(/2 steps larger than zz Test Wagon: Damaging, Impact, damage x2 \(Core p\. 341\)/.test(w4.told) && w4.hit?.damage === want && w4.before.w - w4.after.w === Math.min(w4.before.w, w4.hit.lost),
              `10. #129: a Monstrous attacker's blow at the wagon: Damaging, Impact and twice the damage (${want})`, w4);
          }
          await inPage(async ({ n, was }) => { const t = window.__sk.tok(n).actor.itemTypes.trait.find((i) => i.name === "Size"); if (t) { if (was) await t.update({ "system.specification.value": was }); else await t.delete(); } await window.__sk.sleep(500); return true; }, { n: GOB, was: big.was ?? null });
          const w5 = await blow(`${hit} ${WAGON}${with_}, moving`, WAGON, [{ roll: 3 }], { wounds: 1 });
          check(/zz Test Wagon is at 0 Wounds\. Nobody able has the reins of zz Test Wagon, hurt as it moved\. Vehicle Mishap \(rolled \d+\): /.test(w5.told) && !/destroyed|defeated/.test(w5.told) && w5.after.w === 0 && !w5.after.prone,
            "10. #129: a moving wagon at 0 Wounds, by the DM's word on the line, with nobody at its reins: the mishap table by code (#131)", w5);
        } else fail("10. #129: no cart or wagon from the packs on the map", probe.vehicles);
        if (probe.boat && await put(probe.boat, BOAT, [70, 10])) {
          const v1 = await blow(`${hit} ${BOAT}${with_}`, BOAT, [{ roll: 12 }]);
          check(/a blow at a boat hits automatically: Sea of Claws/.test(v1.told) && !!v1.hit && v1.before.w - v1.after.w === v1.hit.lost && (v1.hit.lost > 0 || /too small to harm a boat/.test(v1.told)),
            `10. #129: a blow at the ${probe.boat} (Length ${v1.before?.length}) hits, and its Size table says what it does`, v1);
          await startOver(BOAT);   // a boat's token is linked to its sheet: the harm would stay for the next cast
        } else fail("10. #129: no boat from the packs on the map", probe.vehicles);
      }
    } else fail("10. the NPC Gyrocopter or its crew is not on the map", { ng, crew });
  } else fail("10. no NPC sheet in the packs for a crew", probe);

  // ---------- 11. the War Balloon: the copy without Sail rides, no Take off; two copies aboard move with it ----------
  const c11 = await SM({ action: "cast", who: [{ name: "War Balloon", as: BALLOON, at: [20, 20], hidden: false }] });
  info(`11. cast: ${c11.split("\n")[0]}`);
  const bal = await waitFor(() => tok(BALLOON), 10000);
  if (!bal) throw new Error("no War Balloon on the map");
  const w11 = await sheetOf(BALLOON);
  check(whole(w11), "11. #129: a cast War Balloon starts at its full Wounds, from the older sheet too", w11);
  const fear = await inPage(() => { const s = window.__sk.scene(), ids = MalusPsych.sceneFacts(s).map((f) => f.id); return { vehicles: s.tokens.filter((t) => t.actor?.type === "vehicle").map((t) => t.name), counted: s.tokens.filter((t) => t.actor?.type === "vehicle" && ids.includes(t.id)).map((t) => t.name), others: ids.length }; });
  check(fear.vehicles.length >= 3 && !fear.counted.length && fear.others > 0, "11. #129: no vehicle on the map is asked for a Fear or Terror Test, or causes one by its Size", fear);
  // each copy walked by its own player to the balloon's side
  info(`11. ${H.name} to the balloon: ${await PH.drag(H.token, bal.x - 100, bal.y)}`);
  info(`11. ${D.name} to the balloon: ${await PD.drag(D.token, bal.x + bal.w * 100, bal.y)}`);
  await sleep(2000);
  info(`11. ${H.name} boards: ${await PH.press(H.id, "board", bal.id)}`);
  info(`11. ${D.name} boards: ${await PD.press(D.id, "board", bal.id)}`);
  const b11 = await waitFor(async () => { const b = await tokId(bal.id); return b?.passengers?.length >= 2 ? b : null; }, 15000) ?? await tokId(bal.id);
  const h11 = await tokId(H.token), dd11 = await tokId(D.token);
  check(h11?.aboard?.craft === bal.id && dd11?.aboard?.craft === bal.id && b11.passengers.includes(H.id) && b11.passengers.includes(D.id), "11. both copies are aboard the War Balloon", { b11, h11, dd11 });
  check(b11?.sky?.pilot === D.token, "11. the copy with Sail (Skycraft) took the controls, though aboard second", b11?.sky);
  // run 1: the cast balloon is the DM's, so the pilot's player could not drag it: the controls are lent while the copy
  // has them (its player made an Owner of the balloon's token), the passenger's player gets nothing
  const ownsBal = (W) => W.run((id) => { const t = [...game.scenes].flatMap((s) => [...s.tokens]).find((x) => x.id === id); return t ? !!t.isOwner : null; }, bal.id);
  const own11 = { pilot: await waitFor(() => ownsBal(PD), 10000), passenger: await ownsBal(PH) };
  check(own11.pilot === true && own11.passenger === false, "11. the pilot's player may move the DM's balloon (the controls lent); the passenger's may not", own11);
  const ops11 = await PH.ops();
  check(ops11.includes(`alight:${bal.id}`) && !ops11.some((o) => /^(takeoff|land|height|burst):/.test(o)), "11. the copy without Sail (Skycraft) gets no Take off", ops11);
  // the balloon moved by its pilot's player: both carried, each keeping its spot aboard
  info(`11. the pilot's player moves the balloon 6 squares: ${await PD.drag(bal.id, bal.x + 600, bal.y + 200)}`);
  const b11b = await settled(() => tokId(bal.id), 20000), h11b = await settled(() => tokId(H.token), 20000), d11b = await settled(() => tokId(D.token), 20000);
  const dx = b11b.x - b11.x, dy = b11b.y - b11.y;   // (a mouse drag may end a pixel off: 599, 2027-01-02)
  check(Math.abs(dx - 600) <= 3 && Math.abs(dy - 200) <= 3 && h11b.x - h11.x === dx && h11b.y - h11.y === dy && d11b.x - dd11.x === dx && d11b.y - dd11.y === dy,
    "11. the War Balloon moved, both copies carried with it", { balloon: [dx, dy], h: [h11b.x - h11.x, h11b.y - h11.y], d: [d11b.x - dd11.x, d11b.y - dd11.y] });
  // #129: a blow at the moving balloon is its pilot's to oppose, and the pilot is a player's: never rolled by code (Rule Zero)
  {
    const melee = await meleeOf(GOB), line11 = `> Attack: ${GOB} on ${BALLOON}${melee ? `, ${melee}` : ""}, moving`;
    const labels = () => PD.run(() => MalusFight.fightOffers().map((o) => o.label));
    const act = (re, dice = null) => PD.run(async ({ re, dice }) => {
      const r = new RegExp(re), sleep = (ms) => new Promise((x) => setTimeout(x, ms));
      for (let i = 0; i < 40; i++) {
        const o = MalusFight.fightOffers().find((x) => r.test(x.label));
        if (o) { if (dice) MalusFight.forceHere(dice); const said = `${o.label} (${o.title.slice(0, 90)})`; try { await o.run(); } catch (e) { return `${said} threw: ${String(e?.message ?? e).slice(0, 200)}`; } return said; }
        await sleep(500);
      }
      return `no such button: ${MalusFight.fightOffers().map((o) => o.label).join(" | ") || "none"}`;
    }, { re, dice });
    const sheetD = () => inPage((id) => { const a = game.actors.get(id); return { w: Number(a.system.status.wounds.value), fortune: Number(a.system.status.fortune?.value ?? 0), oppose: !!a.flags?.oppose }; }, D.id);
    const dBefore = await sheetD(), dName = (await tokId(D.token)).name;
    const p1 = await blow(line11, BALLOON, [{ roll: 95 }], { player: async () => { await sleep(4000); const l = await labels(); return { labels: l, said: await act("^Defend with", [{ roll: 3 }]) }; } });
    check((p1.did?.labels ?? []).some((l) => /^Defend with Sail \(Skycraft\)/.test(l)) && p1.did.labels.includes("Don't defend"), "11. #129: the pilot's player gets the choice: Defend with Sail (Skycraft), or not", p1.did);
    check(p1.told.includes(`defended with ${dName}'s Sail (Skycraft)`) && /Miss: zz War Balloon won by/.test(p1.told) && p1.after.w === p1.before.w, "11. #129: their own roll is the balloon's defence, and wins", p1);
    const p2 = await blow(line11, BALLOON, [{ roll: 3 }], { player: async () => ({ said: await act("^Defend with", [{ roll: 95 }]), take: (await sheetD()).fortune > 0 ? await act("^Hit on the") : "no Fortune, so no wait" }) });
    check(p2.told.includes(`defended with ${dName}'s Sail (Skycraft)`) && !!p2.hit && p2.before.w - p2.after.w === p2.hit.lost && !p2.after.oppose, "11. #129: a lost one harms the balloon", p2);
    const p3 = await blow(line11, BALLOON, [{ roll: 3 }], { player: async () => ({ said: await act("^Don't defend") }) });
    check(/did not defend \(its driver did not oppose the blow\)/.test(p3.told) && !!p3.hit && p3.before.w - p3.after.w === p3.hit.lost, "11. #129: \"Don't defend\" from the player's own window: an undefended blow", p3);
    const dAfter = await sheetD();
    if (dBefore.oppose) info("11. a defence was open on the pilot's sheet before these blows (from an earlier test or an evening kept): only a new one counts");
    check(dAfter.w === dBefore.w && (!dAfter.oppose || dBefore.oppose), "11. #129: the pilot lost no Wounds, and no defence is left open on them", { dBefore, dAfter });
  }
  info(`11. ${H.name} gets off: ${await PH.press(H.id, "alight", bal.id)}`);
  info(`11. ${D.name} gets off: ${await PD.press(D.id, "alight", bal.id)}`);
  const back11 = await waitFor(async () => ((await ownsBal(PD)) === false ? "taken back" : null), 15000);
  check(back11 === "taken back", "11. off the controls: the lent ownership is taken back", { pilotOwns: await ownsBal(PD) });
} catch (e) {
  fail("the run stopped", String(e?.stack ?? e).slice(0, 600));
} finally {
  await quietFight(false).catch(() => {});
  await forceTable([]).catch(() => {});
  await forceFight([]).catch(() => {});
  if (sailAdded && KEEP) info("the Dwarf copy keeps its Sail (Skycraft) (--keep); a sandbox reset takes it off");
  await PD.close();
  await PH.close();
  if (!KEEP) {
    const rs = await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })), null, 180000).catch((e) => `failed: ${e.message}`);
    info(`sandbox reset: ${rs.split("\n").slice(0, 3).join(" | ")}`);
  }
  if (prevScene && prevScene.id !== (await ev(STATE)).active?.id) {
    await inPage(async (id) => { await game.scenes.get(id)?.activate(); return true; }, prevScene.id).catch(() => null);
    info(`the table is back on ${prevScene.name}`);
  }
  if (!KEEP) for (const l of await inPage(cleanup, { by: "skycraft test (#111)", since: startedAt })) info(`clean-up: ${l}`);
}

// ---------- 12. nothing reached the campaign's PCs ----------
const after = await campaign();
check(J(after) === J(before), "12. the campaign PCs' sheets, purses and Wounds are as they were", { before, after });
info("12. then the Sandbox check macro: node dm-kit/build-test/sandbox/test-check.mjs");
finish();
