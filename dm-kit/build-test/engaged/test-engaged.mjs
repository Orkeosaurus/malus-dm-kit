// Engaged status (issue #85 Build 1, brief project-files/briefs/engaged-status.md, "The PC step"): the real test in
// Foundry, for the PC step. Run from the clone's top folder with Foundry up, the DM bridge running, no player in the
// game and no music, after the push is in and every GM window reloaded (reload-gm.mjs --if-stale):
//   node dm-kit/build-test/engaged/test-engaged.mjs              the probe, then every check, then the sandbox reset
//   node dm-kit/build-test/engaged/test-engaged.mjs --probe      the probe only (P1 to P4), then the reset
//   node dm-kit/build-test/engaged/test-engaged.mjs --keep       no sandbox reset at the end
//   node dm-kit/build-test/engaged/test-engaged.mjs --no-player  without the player's window (checks 12 and 13 left out)
//   node dm-kit/build-test/engaged/test-engaged.mjs --b2         Build 2 only: the probe, then checks 19 to 25, then the reset
// It backs the world up first (tools/world-cli/pc.mjs backupWorld). In the sandbox only: fight-lib's fight on the hub
// (a sandbox copy a player owns against "Test Bandit") and Core "Human"s cast there by the Scene Maker as "Test Eng ..."
// (the reset takes every one of them away), a Core Bow and a Core Pistol put in their hands. The engine is quiet (its
// lines stay in Foundry, no DM turn), the round end too (this login must be Foundry's active GM, as test-round-end.mjs
// needs), and the dice of the engine's rolls are set. The two ruling lines go through the bridge (POST /do), as the
// DM's own lines do. Checks 12 and 13 open a headless Edge window logged in as the sandbox copy's player.
//   P  the probe: the status is a Condition to the system, not numbered, no chat card; a hand's status on someone in no
//      melee is taken off again; (P4, in check 9) a bow rolled from an Engaged fighter's sheet makes no attack card
//   1  standing beside a foe is not Engaged          2  a melee attack puts the status on both
//   3  the two rulings, and Advantage untouched      4  a hand's click is put back
//   5  moving out of reach and back                  6  the refusals (not in reach, the condition line)
//   7  a full Round with no attack takes it off      8  a fighter who is down (Unconscious, defeated, felled)
//   9  an Engaged fighter's bow is refused           10 its Pistol at its own opponent: opposed, no -20
//   11 a third fighter's shot: -20 once, the stray   12 a player's window sees the icon
//   13 a player's Defend offer for a close Pistol    14 Broken: no rally for the Engaged
//   15 a reload in the middle of the fight           16 the setting off, and on again
//   17 the fight ends                                18 back to the start
// Build 2 (2026-12-17, brief parts 7 and 8), run between 16 and 17:
//   19 two on one: +20 on the card with its reason; the joining attacker counts itself; one of two gets none
//   20 three on one: +40                              21 the DM's word on the line replaces the count
//   22 a PC's own blow from the sheet gets it too     23 the outnumbered lose 1 Advantage at the Round's end, once
//   24 the turn sheet says who outnumbers whom        25 Swarm and Unstable at the Round's end (the probe first:
//      does the Core trait act at a Round's end by itself? then code stands back)
// Not checked here: the ruler's "Restricted" label on a drag (a look in the PC step), and the DM's digest (watch.js
// leaves the status out by one line; its queue cannot be read from another window).
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { F, sleep, fail, info, check, finish, ev, inPage, install, ready, campaign, setupFight, backToStart, reloadClaude, freeBlock, giveRangedSkill } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const EN = await import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator/engaged.js")).href).catch(() => null);
const ENGAGED_BUILD = EN?.BUILD ?? /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.resolve("dm-kit/voice/foundry-module/malus-narrator/engaged.js"), "utf8"))?.[1];
const argv = process.argv.slice(2);
const KEEP = argv.includes("--keep"), PROBE = argv.includes("--probe"), B2 = argv.includes("--b2"), NO_PLAYER = argv.includes("--no-player") || B2;
const BRIDGE = "http://127.0.0.1:30777", MODE = "tutorial";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const J = (x) => JSON.stringify(x);

// ---------- 0. the table ----------
const { prevScene, st: engine } = await ready();
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before the test changes anything", bk);
  info(`backup: ${bk?.path} (${bk?.files} files)`);
} catch (e) { console.log(`FAIL world backup: ${e.message}`); process.exit(1); }
const here = await inPage(() => ({ build: globalThis.MalusEngaged?.BUILD ?? null, on: globalThis.MalusNPC?.engagedStatusOn?.() ?? null,
  self: game.user.name, activeGM: game.users.activeGM?.name ?? null, roundEnd: !!globalThis.MalusRoundEnd }));
check(here.build === ENGAGED_BUILD, `0. this login runs ${ENGAGED_BUILD}`, here);
const pass0 = await ev(`MalusFight.ask("engaged")`, 15000).catch((e) => ({ error: e.message }));
check(pass0?.build === ENGAGED_BUILD, `0. the engine's window (${engine.user}) runs the Engaged pass of this build`, pass0);
check(here.on === true, "0. the setting malus-narrator.engagedStatus is on", here.on);
if (here.activeGM !== here.self) { console.log(`FAIL Foundry's active GM is ${here.activeGM}, not this login: the round end runs there and would tell the DM; run this with the hidden login as the active GM (as test-round-end.mjs needs)`); process.exit(1); }
if (here.build !== ENGAGED_BUILD || pass0?.build !== ENGAGED_BUILD) finish();
const before = await campaign();
const setup = await setupFight();
if (setup.error) { fail("0. set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
info(`the fight: ${setup.pc.token} (${setup.pc.weaponName}, played by ${setup.pc.player}) against ${setup.foe.name}, on ${setup.hub}`);
const quietAll = () => ev(`(async () => { if (globalThis.MalusRoundEnd) { MalusRoundEnd.quiet = true; } if (globalThis.MalusRounds) MalusRounds.hold = true; return MalusFight.ask("quiet", true); })()`, 20000);
await quietAll();

// ---------- page helpers (as fight-engine/test-table-rules.mjs has them) ----------
const combatId = await inPage(() => game.combats.find((c) => c.getFlag("world", "fightTest"))?.id ?? null);
// one Core "Human" on the hub as `as`, its centre at cx, cy, cast hidden and put straight down, then shown; on the tracker
const cast = (as, cx, cy, maxW = null) => inPage(async ({ as, cx, cy, maxW, combatId }) => {
  const ft = window.__ft, hub = ft.hub();
  let t = hub.tokens.find((x) => x.name === as);
  if (!t) {
    const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Human", as, at: "centre", hidden: true, side: "hostile" }] } }));
    for (let i = 0; i < 20 && !(t = hub.tokens.find((x) => x.name === as)); i++) await ft.sleep(250);
    if (!t) return { error: `the Scene Maker put no "${as}" on ${hub.name}: ${said}` };
  }
  const s = hub.grid?.size ?? 100, x = Math.round(cx - (t.width * s) / 2), y = Math.round(cy - (t.height * s) / 2);
  await ft.place(t, x, y);
  await (hub.tokens.get(t.id) ?? t).update({ hidden: false });
  const a = t.actor;
  if (maxW) await a.update({ "system.settings.autoCalc.wounds": false, "system.status.wounds.max": maxW, "system.status.wounds.value": maxW });
  const c = game.combats.get(combatId);
  if (c && !c.combatants.find((k) => k.tokenId === t.id)) {
    const [cb] = await c.createEmbeddedDocuments("Combatant", [{ tokenId: t.id, sceneId: hub.id, actorId: t.actorId }]);
    await c.setInitiative(cb.id, 5);
  }
  return { id: t.id, uuid: a.uuid, name: t.name, x, y };
}, { as, cx, cy, maxW, combatId });
// a token put on a square (its centre at cx, cy), and where it then stands: the stacking watcher may step an NPC aside
const put = async (X, cx, cy) => {
  const r = await inPage(async ({ X, cx, cy }) => {
    const hub = window.__ft.hub(), s = hub.grid?.size ?? 100, t = () => hub.tokens.get(X.id);
    const x = Math.round(cx - (t().width * s) / 2), y = Math.round(cy - (t().height * s) / 2);
    for (let i = 0; i < 2; i++) {
      await window.__ft.place(t(), x, y);
      await window.__ft.sleep(1200);
      if (Math.hypot(t().x - x, t().y - y) <= 2) break;
    }
    return { want: [x, y], at: [t().x, t().y], ok: Math.hypot(t().x - x, t().y - y) <= 2 };
  }, { X, cx, cy });
  if (!r.ok) info(`WARNING ${X.name} was put at ${r.want} and stands at ${r.at}`);
  return r.ok;
};
// what the table's rule says of two tokens, read in this window
const reach = (X, Y) => inPage(({ X, Y }) => { const hub = window.__ft.hub(), a = hub.tokens.get(X.id), b = hub.tokens.get(Y.id);
  return { reach: MalusNPC.inReach(a, b), gap: Math.round(MalusNPC.gap(a, b) * 100) / 100, a: [a.x, a.y], b: [b.x, b.y] }; }, { X, Y });
// an actor back on its feet: no Conditions but Engaged (that one is code's), no Critical Wounds, full Wounds, no Advantage
const revive = (uuid, w = null) => inPage(async ({ uuid, w, combatId }) => {
  const a = fromUuidSync(uuid);
  const fx = a.effects.filter((e) => e.statuses?.size && !e.statuses.has("engaged")).map((e) => e.id);
  if (fx.length) await a.deleteEmbeddedDocuments("ActiveEffect", fx);
  const cr = (a.itemTypes?.critical ?? []).map((i) => i.id);
  if (cr.length) await a.deleteEmbeddedDocuments("Item", cr);
  await a.update({ "system.status.wounds.value": w ?? a.system.status.wounds.max });
  await a.setAdvantage?.(0);
  const cb = game.combats.get(combatId)?.combatants.find((c) => c.actor?.uuid === uuid);
  if (cb?.isDefeated) await cb.update({ defeated: false });
  await window.__ft.sleep(300);
  return true;
}, { uuid, w, combatId });
const lines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0).map((l) => l.text);
const force = (list) => ev(`MalusFight.ask("force", ${J(list)})`, 15000);
async function told(aid, t0, { want = null, ms = 90000 } = {}) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    await sleep(1000);
    const h = aid ? await inPage((aid) => window.__ft.handlerFor(aid), aid) : null;
    if (h?.state === "pending" && h.results) await ev(`MalusFight.choose(${J(h.id)}, "take")`).catch(() => {});
    const ls = await lines(t0);
    const hit = want ? ls.find((l) => want.test(l)) : (h && ["applied", "miss"].includes(h.state) ? ls.at(-1) : ls[0]);
    if (hit) { await sleep(1200); return { line: hit, lines: await lines(t0), h }; }
  }
  return { line: null, lines: await lines(t0), h: null };
}
const say = (label, r) => info(`${label}: ${String(r?.line ?? "(no line)").replace(F.TAG, "").trim()}`);
async function npcLine(line, dice) {
  await force(dice);
  const t0 = Date.now() - 500;
  const at = await ev(`MalusFight.ask("attack", ${J({ line, mode: MODE })})`, 30000).catch((e) => ({ error: e.message }));
  return { at, t0 };
}
const card = (aid) => inPage((aid) => {
  const t = game.messages.get(aid)?.system?.test;
  if (!t) return null;
  return { roll: t.result?.roll, target: Number(t.result?.target), outcome: t.result?.outcome, sl: Number(t.result?.SL ?? 0),
    engaged: t.preData?.options?.engagedModifier ?? null, band: t.preData?.options?.rangeBand ?? null, mod: Number(t.preData?.testModifier ?? 0),
    mods: String(t.result?.breakdown?.modifiersBreakdown ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 300) };
}, aid);
// a Core weapon (and its ammunition) in a fighter's hands, loaded; a ranged one with its Ranged skill (#118, Core p. 297)
const arm = async (X, weapon) => {
  const r = await armIn(X, weapon);
  if (!r?.error && r.ranged) r.skill = await giveRangedSkill(X.uuid, r.group);
  return r;
};
const armIn = (X, weapon) => inPage(async ({ X, weapon }) => {
  const a = fromUuidSync(X.uuid), pack = game.packs.get("wfrp4e-core.items");
  if (!pack) return { error: "no wfrp4e-core.items pack" };
  const idx = await pack.getIndex({ fields: ["type", "system.weaponGroup.value", "system.ammunitionType.value"] });
  let w = (a.itemTypes?.weapon ?? []).find((x) => x.name === weapon);
  if (!w) {
    const e = idx.find((i) => i.type === "weapon" && i.name === weapon);
    if (!e) return { error: `no ${weapon} in the Core items` };
    const d = (await pack.getDocument(e._id)).toObject(); delete d._id;
    [w] = await a.createEmbeddedDocuments("Item", [d]);
  }
  const ag = w.system?.ammunitionGroup?.value;
  let ammo = (a.itemTypes?.ammunition ?? []).find((x) => x.system?.ammunitionType?.value === ag) ?? null;
  if (!ammo && ag && ag !== "none") {
    const ae = idx.find((i) => i.type === "ammunition" && i.system?.ammunitionType?.value === ag);
    if (!ae) return { error: `no ${ag} ammunition in the Core items` };
    const d = (await pack.getDocument(ae._id)).toObject(); delete d._id; d.system.quantity = { value: 20 };
    [ammo] = await a.createEmbeddedDocuments("Item", [d]);
  }
  await w.update({ "system.equipped.value": true, ...(ammo ? { "system.currentAmmo.value": ammo.id } : {}),
    ...(w.system?.loading ? { "system.loaded.value": true, "system.loaded.amt": Math.max(1, Number(w.system?.loaded?.amt ?? 0)) } : {}) });
  return { weapon: w.name, id: w.id, ranged: !!w.system?.isRanged, group: w.system?.weaponGroup?.value ?? null, pistol: !!(w.system?.properties?.qualities?.pistol ?? /pistol/i.test(String(w.system?.qualities?.value ?? "") + JSON.stringify(w.system?.qualities ?? ""))) };
}, { X, weapon });
const load = (X, wid) => inPage(async ({ X, wid }) => { const w = fromUuidSync(X.uuid).items.get(wid); if (w?.system?.loading) await w.update({ "system.loaded.value": true, "system.loaded.amt": 1 }); return true; }, { X, wid });
const fresh = (X) => inPage(async (u) => { const a = fromUuidSync(u); if (Number(a?.system?.status?.advantage?.value ?? 0)) { await a.setAdvantage(0); await window.__ft.sleep(800); } return true; }, X.uuid);
const adv = (xs) => inPage((us) => us.map((u) => Number(fromUuidSync(u)?.system?.status?.advantage?.value ?? 0)), xs.map((x) => x.uuid));
// who carries the status, and waiting for it to be as wanted
const has = (xs) => inPage((us) => us.map((u) => { const a = fromUuidSync(u); return !!(a?.statuses?.has?.("engaged") || a?.hasCondition?.("engaged")); }), xs.map((x) => x.uuid));
async function until(xs, want, ms = 5000) {
  const t = Date.now();
  let got = [];
  while (Date.now() - t < ms) {
    got = await has(xs);
    if (got.every((g, i) => g === want[i])) return { ok: true, ms: Date.now() - t, got };
    await sleep(200);
  }
  return { ok: false, ms, got };
}
const names = (xs) => xs.map((x) => x.name).join(", ");
async function expect(xs, want, what, ms = 5000) {
  const r = await until(xs, want, ms);
  check(r.ok, `${what} (${r.ok ? `${r.ms} ms` : `not within ${ms} ms`})`, { who: names(xs), want, got: r.got, pass: await ev(`MalusFight.ask("engaged")`, 15000).catch(() => null) });
  return r.ok;
}
// the record written as a melee attack between the two writes it (npc.js noteMelee), without a roll
const melee = (X, Y) => inPage(async ({ X, Y, combatId }) => {
  const hub = window.__ft.hub();
  await MalusNPC.noteMelee(hub.tokens.get(X.id), hub.tokens.get(Y.id), null, game.combats.get(combatId));
  return true;
}, { X, Y, combatId });
// the DM's lines, through the bridge and the table's hand, as a reply's "> Do:" lines go
async function doLines(list) {
  try {
    const r = await fetch(`${BRIDGE}/do`, { method: "POST", headers: { "Content-Type": "application/json" }, body: J({ mode: MODE, lines: list }), signal: AbortSignal.timeout(90000) });
    if (!r.ok) return list.map((text) => ({ text, result: `failed: POST /do answered HTTP ${r.status}` }));
    return (await r.json())?.results ?? [];
  } catch (e) { return list.map((text) => ({ text, result: `failed: the bridge did not answer (${e.message})` })); }
}
const doLine = async (line) => { const [r] = await doLines([line]); info(`${line} -> ${r?.result}`); return String(r?.result ?? ""); };
// one Round forward on the test's fight; the round end's pass waited for, its lines returned
const nextRound = () => inPage(async (combatId) => {
  const c = game.combats.get(combatId), R = globalThis.MalusRoundEnd, ended = c.round, n0 = R?.lines?.length ?? 0;
  await c.nextRound();
  await window.__ft.sleep(3000);
  let done = !R;
  for (let i = 0; i < 160 && !done; i++) { done = R.passes().some((p) => p.combatId === combatId && p.round === ended && p.done); if (!done) await window.__ft.sleep(500); }
  await window.__ft.sleep(1000);
  return { ended, round: c.round, done, lines: (R?.lines ?? []).slice(n0).filter((l) => l.combatId === combatId).map((l) => l.text) };
}, combatId, 150000);

// ---------- a player's window (headless Edge), as token-stacking/test-stacking.mjs opens one ----------
const windows = [];
async function openPlayer(name, port) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-engaged-test-"));
  const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1400,900", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore" });
  const w = { name, port, dir, child, page: null };
  windows.push(w);
  const pageAt = async (prefix) => {
    for (let i = 0; i < 60; i++) {
      try { const ps = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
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
    const o = [...s.options].find((o) => o.textContent.trim() === ${J(name)});
    if (!o) return "no " + ${J(name)} + " on the join form";
    if (o.disabled) return ${J(name)} + " is already logged in";
    s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(300);
    (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
    return "joining";
  })()`, 30000).catch(() => "");
  if (joined && joined !== "joining") throw new Error(joined);
  w.page = await pageAt(`${FOUNDRY}/game`);
  w.ev = (expr, ms = 30000) => evaluate(w.page, expr, ms);
  w.run = (fn, arg = null, ms = 60000) => w.ev(`(${fn.toString()})(${J(arg)})`, ms);
  let ok = false;
  for (let i = 0; i < 90 && !ok; i++) { ok = await w.ev("!!globalThis.game?.ready && !!globalThis.canvas?.ready && !!globalThis.MalusFight", 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error(`${name} did not reach the game (with the fight engine loaded) within 90 s`);
  await sleep(4000);
  return w;
}
async function closePlayers() {
  for (const w of windows.splice(0)) {
    try {
      const v = await (await fetch(`http://127.0.0.1:${w.port}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((r) => { ws.onopen = () => { ws.send(J({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
    } catch {}
    try { w.child.kill(); } catch {}
    await sleep(1500);
    try { fs.rmSync(w.dir, { recursive: true, force: true }); } catch {}
  }
}

// ---------- the cast: a melee pair, a loner and an archer, on squares of the hub clear of the fight-lib pair ----------
const blk = await freeBlock(8, 6);
if (blk.error) { fail("0. set-up: the hub has room for the test's fighters", blk.error); await backToStart(prevScene, { keep: KEEP }); finish(); }
const gs = blk.gs, sq = (c, r) => [blk.x + c * gs + gs / 2, blk.y + r * gs + gs / 2];
info(`the test's fighters stand on a free 8 by 6 block of squares (${gs} px a square) at column ${blk.c}, row ${blk.r} of the hub`);
const A = await cast("Test Eng A", ...sq(5, 0), 20);            // the melee pair: A and B side by side, 10 yd from the archer
const B = await cast("Test Eng B", ...sq(6, 0), 20);
const L = await cast("Test Eng Loner", ...sq(0, 5), 20);        // alone, 10 yd from the archer
const S = await cast("Test Eng Archer", ...sq(5, 5), 20);
for (const x of [A, B, L, S]) if (x.error) { fail("0. set-up: the test's fighters are cast", x.error); await backToStart(prevScene, { keep: KEEP }); finish(); }
const PC = { uuid: setup.pc.uuid, name: setup.pc.token }, FOE = { uuid: setup.foe.uuid, name: setup.foe.name, id: setup.foe.token };
const ALL = [A, B, L, S, PC, FOE];
const round = () => inPage((id) => game.combats.get(id)?.round ?? null, combatId);
// where everyone stands, checked before anything is tested: the pair side by side, the bandit beside the PC
await sleep(2000);
const pcTok = await inPage(async ({ pc, foe }) => {
  const hub = window.__ft.hub(), s = hub.grid?.size ?? 100, t = hub.tokens.find((x) => x.actorId === pc.id && !x.hidden) ?? hub.tokens.find((x) => x.actorId === pc.id);
  const f = hub.tokens.get(foe.token);
  if (!t || !f) return { error: "the PC's or the bandit's token is not on the hub" };
  if (!MalusNPC.inReach(t, f)) {   // the bandit onto a free neighbouring square of the PC with no wall between
    const taken = (x, y) => hub.tokens.some((o) => o.id !== f.id && o.x < x + s && o.x + (o.width ?? 1) * s > x && o.y < y + s && o.y + (o.height ?? 1) * s > y);
    const px = Math.round(t.x / s) * s, py = Math.round(t.y / s) * s;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const x = px + dx * s, y = py + dy * s;
      if (taken(x, y)) continue;
      await window.__ft.place(f, x, y);
      await window.__ft.sleep(1200);
      if (MalusNPC.inReach(hub.tokens.get(t.id), hub.tokens.get(f.id))) break;
    }
  }
  const t2 = hub.tokens.get(t.id), f2 = hub.tokens.get(f.id);
  return { id: t.id, name: t.name, reach: MalusNPC.inReach(t2, f2), gap: Math.round(MalusNPC.gap(t2, f2) * 100) / 100, pc: [t2.x, t2.y], foe: [f2.x, f2.y] };
}, { pc: setup.pc, foe: setup.foe });
const g0 = { ab: await reach(A, B), al: await reach(A, L), as: await reach(A, S) };
info(`where they stand: ${A.name} and ${B.name} ${J(g0.ab)}; ${PC.name} and ${FOE.name} ${J(pcTok)}`);
check(g0.ab.reach && !g0.al.reach && !g0.as.reach, `0. set-up: ${A.name} and ${B.name} are in reach of each other, the loner and the archer of nobody`, g0);
check(pcTok.reach === true, `0. set-up: ${FOE.name} stands beside ${PC.name}`, pcTok);
if (!g0.ab.reach) { await backToStart(prevScene, { keep: KEEP }); finish(); }

let settingWas = true;
async function probe() {
  // P1. the status as the system has it, on a fighter in no melee: a hand's (this login's) own add
  const p = await inPage(async (L) => {
    const a = fromUuidSync(L.uuid), n0 = game.messages.size;
    let threw = null;
    try { await a.addCondition("engaged"); } catch (e) { threw = String(e?.message ?? e); }
    const e = a.effects.find((x) => x.statuses?.has("engaged"));
    const out = { threw, there: !!e, isCondition: !!e?.isCondition, numbered: !!e?.isNumberedCondition, value: e?.conditionValue ?? null, img: e?.img ?? e?.icon ?? null,
      listed: !!(game.wfrp4e?.config?.statusEffects ?? CONFIG.statusEffects ?? []).find((s) => s.id === "engaged") };
    await window.__ft.sleep(400);
    out.cards = game.messages.size - n0;
    return out;
  }, L);
  info(`P1. the status on ${L.name}: ${J(p)}`);
  check(p.there && !p.threw, "P1. actor.addCondition(\"engaged\") puts the system's status on", p);
  info(`P1. the system ${p.isCondition ? "counts it as a Condition (isCondition): our own Condition lists leave it out" : "does not count it as a Condition"}`);
  check(!p.numbered, "P1. it is not numbered", p);
  check(p.cards === 0, "P1. adding it posts no chat card", p.cards);
  // P2. nobody is in a melee with the loner: the pass that the add itself starts takes it off again
  const t2 = Date.now();
  if (!(await expect([L], [false], `P2. a hand's status on ${L.name}, who is in no melee, is taken off again by the pass`))) {
    // #125: which way it failed. The pass's sched (above, in the FAIL line) says whether one was armed and overdue (its
    // timer held back), running, or never asked for; its clock whether this window's timers run on the worker. Then
    // up to a minute more: a pass that comes late is a held-back timer, none at all a lost pass.
    const late = await until([L], [false], 55000);
    info(`P2. ${late.ok ? `the pass came late: the status went ${Math.round((Date.now() - t2) / 1000)} s after the add` : "no pass came: the status was still on a minute after the add"}; the pass now: ${J(await ev(`MalusFight.ask("engaged")`, 15000).catch((e) => ({ error: e.message })))}`);
  }
}

// ---------- Build 2: what the count feeds (brief parts 7 and 8) ----------
// a fighter's melee weapon or attack trait by name, so a line never picks a bow put in its hands by an earlier check
const meleeOf = (X) => inPage((u) => { const a = fromUuidSync(u);
  return ((a.itemTypes?.weapon ?? []).find((w) => w.system?.isMelee) ?? (a.itemTypes?.trait ?? []).find((t) => t.system?.rollable?.damage))?.name ?? null; }, X.uuid);
// X's token onto a free square beside the token `id`, no wall between
const beside = (X, id) => inPage(async ({ X, id }) => {
  const hub = window.__ft.hub(), s = hub.grid?.size ?? 100, f = hub.tokens.get(X.id), t = hub.tokens.get(id);
  if (!f || !t) return { error: "no such token on the hub" };
  if (MalusNPC.inReach(f, t)) return { ok: true, at: [f.x, f.y] };
  const taken = (x, y) => hub.tokens.some((o) => o.id !== f.id && o.x < x + s && o.x + (o.width ?? 1) * s > x && o.y < y + s && o.y + (o.height ?? 1) * s > y);
  const px = Math.round(t.x / s) * s, py = Math.round(t.y / s) * s;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = px + dx * s, y = py + dy * s;
    if (taken(x, y)) continue;
    await window.__ft.place(f, x, y);
    await window.__ft.sleep(1200);
    if (MalusNPC.inReach(hub.tokens.get(f.id), hub.tokens.get(t.id))) return { ok: true, at: [x, y] };
  }
  return { error: `no free square beside ${t.name} that ${f.name} could be put on` };
}, { X, id });
const cardOdds = (aid) => inPage((aid) => game.messages.get(aid)?.system?.test?.preData?.options?.malusOutnumber ?? null, aid);
const setAdv = (list) => inPage(async (list) => { for (const [u, n] of list) await fromUuidSync(u).setAdvantage(n); await window.__ft.sleep(1000); return true; }, list.map(([X, n]) => [X.uuid, n]));
const woundsOf = (xs) => inPage((us) => us.map((u) => Number(fromUuidSync(u)?.system?.status?.wounds?.value ?? 0)), xs.map((x) => x.uuid));
async function checks2() {
  // set-up: everyone on their feet, nobody Engaged, the loner beside the pair (a corner of B), the archer at B's far side
  for (const x of [A, B, L, S]) { await revive(x.uuid, 20); await doLine(`> Do: not engaged ${x.name}`); }
  await put(A, ...sq(5, 0)); await put(B, ...sq(6, 0)); await put(L, ...sq(5, 1)); await put(S, ...sq(7, 1));
  const wA = await meleeOf(A), wL = await meleeOf(L), wS = await meleeOf(S), wB = await meleeOf(B);
  info(`19. the blows: ${A.name} ${wA}, ${B.name} ${wB}, ${L.name} ${wL}, ${S.name} ${wS}`);
  const with_ = (w) => (w ? `, ${w}` : "");
  const here2 = await inPage(() => ({ fight: globalThis.MalusFight?.build ?? null, has: typeof globalThis.MalusNPC?.outnumberFor === "function" && typeof globalThis.MalusNPC?.roundEndMelee === "function" }));
  check(here2.has && /Build 2: outnumbering/.test(String(here2.fight ?? "")), "19. this window runs Build 2 (the count's readers and the fight engine's part)", here2);

  // 19. two on one (Core p. 162): A and B are in a melee; the loner's first blow at B counts itself
  await melee(A, B);
  await expect([A, B, L], [true, true, false], "19. set-up: the pair is Engaged, the loner not yet");
  let { at, t0 } = await npcLine(`> Attack: ${L.name} on ${B.name}${with_(wL)}`, [{ roll: 94, hitloc: 50 }, { roll: 20 }]);
  if (!at?.messageId) { fail("19. the loner's blow was rolled from its line", at); return; }
  let r = await told(at.messageId, t0);
  say("19", r);
  let c1 = await card(at.messageId), o1 = await cardOdds(at.messageId);
  info(`19. the card: ${J(c1)}; the mark: ${J(o1)}`);
  check(c1?.mod === 20 && o1?.bonus === 20 && o1?.ratio === 2, `19. ${L.name} joining ${A.name} against ${B.name} is 2 to 1: +20 on the roll, once`, { c1, o1 });
  check(/Outnumbering 2 to 1/.test(c1?.mods ?? ""), "19. the card's list of modifiers names it (\"Outnumbering 2 to 1\")", c1?.mods);
  await revive(B.uuid, 20); await revive(L.uuid, 20);
  ({ at, t0 } = await npcLine(`> Attack: ${B.name} on ${A.name}${with_(wB)}`, [{ roll: 94, hitloc: 50 }, { roll: 20 }]));
  r = await told(at?.messageId, t0);
  let c2 = at?.messageId ? await card(at.messageId) : null;
  check(c2?.mod === 0 && !/Outnumbering/.test(c2?.mods ?? ""), `19. ${B.name}'s own blow at one of the two gets nothing`, c2);
  check(Number.isFinite(c1?.target) && Number.isFinite(c2?.target), "19. both cards carry a target number", { c1: c1?.target, c2: c2?.target });

  // 20. three on one: +40
  for (const x of [A, B, L, S]) await revive(x.uuid, 20);
  ({ at, t0 } = await npcLine(`> Attack: ${S.name} on ${B.name}${with_(wS)}`, [{ roll: 94, hitloc: 50 }, { roll: 20 }]));
  r = await told(at?.messageId, t0);
  say("20", r);
  const c3 = at?.messageId ? await card(at.messageId) : null;
  check(c3?.mod === 40 && /Outnumbering 3 to 1/.test(c3?.mods ?? ""), `20. ${S.name} joining makes it 3 to 1: +40, named on the card`, c3);
  await expect([A, B, L, S], [true, true, true, true], "20. all four are Engaged now");

  // 21. the DM's word on the line replaces the count
  for (const x of [A, B, L, S]) await revive(x.uuid, 20);
  ({ at, t0 } = await npcLine(`> Attack: ${L.name} on ${B.name}${with_(wL)}, not outnumbered`, [{ roll: 94, hitloc: 50 }, { roll: 20 }]));
  r = await told(at?.messageId, t0);
  const c4 = at?.messageId ? await card(at.messageId) : null;
  check(c4?.mod === 0 && !/Outnumbering/.test(c4?.mods ?? ""), "21. \"not outnumbered\" on the line: no bonus where code counts 3 to 1", c4);
  check(c1 && c4 && c4.target === c1.target - 20, "21. and the target number is 20 under the 2 to 1 blow's", { two: c1?.target, none: c4?.target });
  await revive(B.uuid, 20); await revive(L.uuid, 20);
  ({ at, t0 } = await npcLine(`> Attack: ${L.name} on ${B.name}${with_(wL)}, +20 outnumbering 2 to 1`, [{ roll: 94, hitloc: 50 }, { roll: 20 }]));
  r = await told(at?.messageId, t0);
  const c5 = at?.messageId ? await card(at.messageId) : null;
  check(c5?.mod === 20, "21. the old way of writing it (\"+20 outnumbering 2 to 1\") is the ruling: +20 once, never added to code's +40", c5);
  await revive(A.uuid, 20); await revive(B.uuid, 20);
  ({ at, t0 } = await npcLine(`> Attack: ${B.name} on ${A.name}${with_(wB)}, outnumbering 3 to 1`, [{ roll: 94, hitloc: 50 }, { roll: 20 }]));
  r = await told(at?.messageId, t0);
  const c6 = at?.messageId ? await card(at.messageId) : null;
  check(c6?.mod === 40 && /Outnumbering 3 to 1/.test(c6?.mods ?? ""), "21. \"outnumbering 3 to 1\" on the line gives +40 where code counts none", c6);

  // 22. a PC's own blow, set up from the sheet's own call (the wrapper every window has), not rolled
  const nb = await beside(A, FOE.id);
  if (nb.error) info(`22. NOT CHECKED: ${nb.error}`);
  else {
    await doLine(`> Do: not engaged ${A.name}`);
    await doLine(`> Do: engaged ${PC.name} with ${FOE.name}`);
    await doLine(`> Do: engaged ${A.name} with ${FOE.name}`);
    const pcs = await inPage(async ({ pc, foe }) => {
      const a = game.actors.get(pc.id), w = a.items.get(pc.weapon), hub = window.__ft.hub(), td = hub.tokens.get(foe);
      if (!w?.system?.isMelee) return { skip: `${a.name}'s ${w?.name} is no melee weapon` };
      const tg = td.object ?? { actor: td.actor, document: td, id: td.id, name: td.name };
      const t = await a.setupWeapon(w, { skipDialog: true, targets: [tg], fields: { rollMode: "gmroll" } });
      await a.clearOpposed?.();
      return t ? { mod: Number(t.preData?.testModifier ?? 0), odds: t.preData?.options?.malusOutnumber ?? null, targets: t.context?.targets?.length ?? 0,
        mods: String(t.context?.breakdown?.modifiersBreakdown ?? "").replace(/<[^>]*>/g, " ").trim() } : { error: "the system made no test" };
    }, { pc: setup.pc, foe: FOE.id }).catch((e) => ({ error: e.message }));
    info(`22. ${PC.name}'s blow at ${FOE.name} with ${A.name} beside it: ${J(pcs)}`);
    if (pcs.skip) info(`22. NOT CHECKED: ${pcs.skip}`);
    else check(pcs.odds?.bonus === 20 && pcs.mod >= 20 && /Outnumbering 2 to 1/.test(pcs.mods ?? ""), `22. a PC's own blow at a foe someone else is fighting too gets the +20 (set up, not rolled)`, pcs);
    await doLine(`> Do: not engaged ${FOE.name}`);
    await put(A, ...sq(5, 0));
  }

  // 23. the Round's end (Core p. 164): the outnumbered lose 1 Advantage, once, whatever they gained
  for (const x of [A, B, L, S]) await revive(x.uuid, 20);
  await melee(A, B); await melee(L, B); await melee(S, B);
  await expect([A, B, L, S], [true, true, true, true], "23. set-up: three on one again");
  await setAdv([[B, 3], [A, 2], [L, 0], [S, 0]]);
  let nr = await nextRound();
  info(`23. Round ${nr.ended} ended: ${nr.lines.join(" | ") || "(no line)"}`);
  let ad = await adv([B, A]);
  check(ad[0] === 2, `23. ${B.name}, outnumbered 3 to 1, gained Advantage this Round and still loses 1 (3 to 2)`, ad);
  check(ad[1] === 2, `23. ${A.name}, not outnumbered, keeps what it gained this Round (2)`, ad);
  check(nr.lines.join(" ").includes(`${B.name} ended the Round outnumbered 3 to 1: -1 Advantage`), "23. the Round-end line names it", nr.lines);
  nr = await nextRound();
  info(`23. Round ${nr.ended} ended: ${nr.lines.join(" | ") || "(no line)"}`);
  ad = await adv([B, A]);
  check(ad[0] === 1, `23. the next Round, with none gained and still outnumbered: 1 point, not 2 (2 to 1)`, ad);
  check(ad[1] === 1, `23. ${A.name}, with none gained, loses the usual 1 (2 to 1)`, ad);

  // 24. the turn sheet (B stands on the party's side for this one: a sheet names foes)
  await melee(A, B); await melee(L, B); await melee(S, B);
  const sheets = await inPage(async ({ A, B }) => {
    const hub = window.__ft.hub();
    await hub.tokens.get(B.id).update({ disposition: 1 });
    await window.__ft.sleep(500);
    const out = { a: MalusNPC.turnSheet(hub.tokens.get(A.id)), b: MalusNPC.turnSheet(hub.tokens.get(B.id)) };
    await hub.tokens.get(B.id).update({ disposition: -1 });
    return out;
  }, { A, B });
  info(`24. ${sheets.a}`);
  info(`24. ${sheets.b}`);
  check(sheets.a.includes(`Outnumbers ${B.name} 3 to 1: code adds +40 to its attacks on them.`), `24. ${A.name}'s turn sheet says it outnumbers ${B.name} 3 to 1`, sheets.a);
  check(/Outnumbered 3 to 1 by /.test(sheets.b) && sheets.b.includes("loses 1 Advantage at the Round's end"), `24. ${B.name}'s says it is outnumbered 3 to 1`, sheets.b);

  // 25. Swarm (Core p. 342) and Unstable (p. 343) at the Round's end. The probe first (decision 7): does the Core
  // trait act at a Round's end by itself? Read from the built documents.
  const traits = await inPage(async ({ L, S }) => {
    const out = { added: [] };
    for (const [u, name] of [[L.uuid, "Swarm"], [S.uuid, "Unstable"]]) {
      const a = fromUuidSync(u);
      let it = (a.itemTypes?.trait ?? []).find((t) => t.name === name) ?? null;
      for (const pack of game.packs) {
        if (it || pack.documentName !== "Item") continue;
        const e = (await pack.getIndex({ fields: ["type"] })).find((i) => i.type === "trait" && i.name === name);
        if (!e) continue;
        const d = (await pack.getDocument(e._id)).toObject(); delete d._id;
        [it] = await a.createEmbeddedDocuments("Item", [d]);
        out.added.push({ u, id: it.id });
        out[name] = { pack: pack.collection };
      }
      if (!it) { out[name] = { error: `no ${name} trait in any pack` }; continue; }
      const scripts = [...(it.effects ?? [])].flatMap((e) => [...(e.system?.scriptData ?? e.flags?.wfrp4e?.scriptData ?? [])].map((sc) => ({ effect: e.name, label: sc.label, trigger: sc.trigger })));
      out[name] = { ...(out[name] ?? {}), scripts, system: scripts.some((sc) => /^end(?:Round|Combat)$/i.test(String(sc.trigger ?? ""))) };
    }
    await window.__ft.sleep(1500);
    return out;
  }, { L, S });
  info(`25. P6, the probe: Swarm ${J(traits.Swarm)}; Unstable ${J(traits.Unstable)}`);
  if (traits.Swarm?.error || traits.Unstable?.error) fail("25. the Core Swarm and Unstable traits were found", traits);
  else {
    for (const x of [A, B, L, S]) await revive(x.uuid);
    await doLine(`> Do: not engaged ${A.name}`);
    await melee(L, B); await melee(S, B);
    await setAdv([[B, 3], [S, 0], [L, 0]]);
    const w0 = await woundsOf([B, S, L]);
    const facts = await inPage((id) => MalusNPC.roundEndMelee(game.combats.get(id)), combatId);
    info(`25. what code reads before the Round ends: ${J(facts)}`);
    nr = await nextRound();
    const w1 = await woundsOf([B, S, L]), text = nr.lines.join(" ");
    info(`25. Round ${nr.ended} ended: ${text || "(no line)"}; Wounds ${names([B, S, L])}: ${w0} -> ${w1}`);
    if (traits.Swarm.system) info(`25. the Core Swarm trait acts at a Round's end by itself: code stood back (${B.name} ${w0[0]} -> ${w1[0]})`);
    else {
      check(w0[0] - w1[0] === 1, `25. ${B.name}, Engaged with the Swarm ${L.name}, lost 1 Wound at the Round's end, once`, { w0, w1 });
      check(text.includes(`${B.name} lost 1 Wound to the Swarm on them (Core p. 342)`), "25. the Round-end line names the Swarm's Wound", text);
    }
    if (traits.Unstable.system) info(`25. the Core Unstable trait acts at a Round's end by itself: code stood back (${S.name} ${w0[1]} -> ${w1[1]})`);
    else {
      check(w0[1] - w1[1] === 3, `25. the Unstable ${S.name} (Advantage 0) Engaged with ${B.name} (Advantage 3) lost 3 Wounds`, { w0, w1 });
      check(text.includes(`${S.name} lost 3 Wounds to Unstable (Core p. 343)`), "25. the Round-end line names Unstable's Wounds", text);
    }
    check(w0[2] === w1[2], `25. the Swarm itself lost nothing`, { w0, w1 });
  }
  // the traits off again, everyone on their feet
  await inPage(async (added) => { for (const { u, id } of added) { try { await fromUuidSync(u).deleteEmbeddedDocuments("Item", [id]); } catch {} } return true; }, traits.added ?? []);
  for (const x of [A, B, L, S]) { await revive(x.uuid); await doLine(`> Do: not engaged ${x.name}`); }
  await put(L, ...sq(0, 5)); await put(S, ...sq(5, 5));
  await melee(A, B);
  await expect([A, B, L, S], [true, true, false, false], "25. back as check 17 expects: the pair Engaged, the others not");
}

async function checks() {
  if (B2) { await checks2(); return; }
  // 1. standing beside a foe is not Engaged (Core p. 159)
  await sleep(1500);
  let got = await has(ALL);
  check(got.every((g) => !g), `1. nobody carries the status before a blow: ${A.name} and ${B.name} side by side, ${PC.name} and ${FOE.name} side by side`, { who: names(ALL), got });

  // 2. a melee attack puts it on both, and on nobody else
  let { at, t0 } = await npcLine(`> Attack: ${A.name} on ${B.name}`, [{ roll: 94, hitloc: 50 }, { roll: 20 }]);
  if (!at?.messageId) { fail("2. the melee attack was rolled from its line", at); return; }
  let r = await told(at.messageId, t0);
  say("2", r);
  await expect([A, B, L, S, PC, FOE], [true, true, false, false, false, false], `2. a melee attack (a miss counts) puts the status on ${A.name} and ${B.name}, and on nobody else`, 4000);

  // 3. the two rulings, and Advantage untouched by the status coming and going
  await inPage(async ({ A, B }) => { await fromUuidSync(A.uuid).setAdvantage(2); await fromUuidSync(B.uuid).setAdvantage(3); await window.__ft.sleep(800); return true; }, { A, B });
  let res = await doLine(`> Do: not engaged ${A.name} with ${B.name}`);
  check(/^ok\b/.test(res) && /not Engaged with each other/.test(res) && /Engaged now: nobody/.test(res), "3. \"> Do: not engaged <A> with <B>\" answers ok and says nobody is Engaged", res);
  await expect([A, B], [false, false], "3. and the status is off both");
  let ad = await adv([A, B]);
  check(ad[0] === 2 && ad[1] === 3, "3. losing the status leaves Advantage alone (2 and 3)", ad);
  res = await doLine(`> Do: engaged ${A.name} with ${B.name}`);
  check(/^ok\b/.test(res) && res.includes(`Engaged now: `) && res.includes(A.name) && res.includes(B.name), "3. \"> Do: engaged <A> with <B>\" answers ok and names the pair", res);
  await expect([A, B], [true, true], "3. and the status is on both");
  ad = await adv([A, B]);
  check(ad[0] === 2 && ad[1] === 3, "3. gaining the status leaves Advantage alone (GM Toolkit and our own \"a Condition takes Advantage\" both skip it)", ad);
  res = await doLine(`> Do: not engaged ${A.name}`);
  check(/^ok\b/.test(res) && /is Engaged with nobody/.test(res), "3. \"> Do: not engaged <A>\" takes all of A's pairs out", res);
  await expect([A, B], [false, false], "3. and the status is off both again");
  await doLine(`> Do: engaged ${A.name} with ${B.name}`);
  await expect([A, B], [true, true], "3. set-up for the next checks: the pair is Engaged again");

  // 4. a hand's click is put back (decision 3)
  await inPage(async (B) => { await fromUuidSync(B.uuid).removeCondition("engaged"); return true; }, B);
  await sleep(300);
  await expect([A, B], [true, true], `4. the status taken off ${B.name} by hand is put back`);
  await inPage(async (L) => { await fromUuidSync(L.uuid).addCondition("engaged"); return true; }, L);
  await sleep(300);
  await expect([L], [false], `4. the status put on ${L.name} by hand is taken off`);

  // 5. out of reach and back inside the same Round
  await put(B, ...sq(7, 2));
  await expect([A, B], [false, false], `5. ${B.name} moved two squares off: the status is off both`);
  await put(B, ...sq(6, 0));
  if (!(await expect([A, B], [true, true], "5. moved back inside the same Round: on both again"))) info(`5. where they stand: ${J(await reach(A, B))}`);

  // 6. the refusals
  res = await doLine(`> Do: engaged ${A.name} with ${L.name}`);
  check(/^refused\b/.test(res) && /not in reach/.test(res) && /\d+(\.\d+)? yd/.test(res), "6. a ruling for two who are not in reach is refused, with the distance", res);
  res = await doLine(`> Do: condition ${A.name}, Engaged`);
  check(/^refused\b/.test(res) && /engaged/i.test(res), "6. \"> Do: condition <token>, Engaged\" is refused and names the ruling lines", res);
  got = await has([A, B, L]);
  check(got[0] && got[1] && !got[2], "6. and nothing changed", got);

  // 7. a full Round with no attack between them (Core p. 159)
  const r0 = await round();
  let nr = await nextRound();
  info(`7. Round ${nr.ended} ended (the pair's last blow was in Round ${r0})${nr.lines.length ? `: ${nr.lines.join(" | ")}` : ""}`);
  got = await has([A, B]);
  check(got[0] && got[1], `7. in Round ${nr.round}, the Round after their last blow, they are still Engaged`, got);
  nr = await nextRound();
  await expect([A, B], [false, false], `7. in Round ${nr.round}, a full Round with no attack later, the status is off both`);

  // 8. a fighter who is down is Engaged with nobody
  await melee(A, B);
  await expect([A, B], [true, true], "8. set-up: a blow between them again");
  await inPage(async (B) => { await fromUuidSync(B.uuid).addCondition("unconscious"); return true; }, B);
  await expect([A, B], [false, false], `8. ${B.name} Unconscious: the status is off both`);
  await revive(B.uuid);
  await expect([A, B], [true, true], "8. awake again in the same Round: on both");
  await inPage(async ({ B, combatId }) => { await game.combats.get(combatId).combatants.find((c) => c.tokenId === B.id).update({ defeated: true }); return true; }, { B, combatId });
  await expect([A, B], [false, false], `8. ${B.name} marked defeated on the tracker: off both`);
  await revive(B.uuid);
  await expect([A, B], [true, true], "8. no longer defeated: on both");
  await inPage(async (B) => { const a = fromUuidSync(B.uuid); await a.update({ "system.settings.autoCalc.wounds": false, "system.status.wounds.max": 3, "system.status.wounds.value": 3 }); return true; }, B);
  await fresh(A);
  ({ at, t0 } = await npcLine(`> Attack: ${A.name} on ${B.name}`, [{ roll: 4, hitloc: 50 }, { roll: 94 }]));
  r = await told(at?.messageId, t0);
  say("8", r);
  const bw = await inPage((u) => window.__ft.snap(u), B.uuid);
  check(bw.wounds === 0 || bw.dead, `8. ${B.name} fell to the blow (0 Wounds)`, bw);
  await expect([A, B], [false, false], "8. the foe dropped: both lose the status");
  await inPage(async (B) => { const a = fromUuidSync(B.uuid); await a.update({ "system.status.wounds.max": 20, "system.status.wounds.value": 20 }); return true; }, B);
  await revive(B.uuid, 20);
  await revive(A.uuid);
  await melee(A, B);
  await expect([A, B], [true, true], "8. set-up for the next checks: on its feet, a blow between them");

  // 9. no bow shot from inside a melee (Core p. 161)
  const bow = await arm(A, "Bow");
  if (bow.error) { fail("9. set-up: a Bow for the Engaged fighter", bow.error); return; }
  const n0 = await ev("game.messages.size");
  ({ at, t0 } = await npcLine(`> Attack: ${A.name} on ${L.name}, ${bow.weapon}`, [{ roll: 7, hitloc: 50 }]));
  r = await told(null, t0, { want: /did nothing/, ms: 20000 });
  say("9", r);
  check(!at?.messageId && r.line?.includes(`${A.name} is Engaged with ${B.name}: no ranged attack without a Pistol (Core p. 161)`), `9. ${A.name}'s bow "> Attack:" is refused, with the reason and whom it is Engaged with`, { at, line: r.line });
  check(/Disengage first, attack in melee/.test(r.line ?? "") && /not engaged/.test(r.line ?? ""), "9. and the line says what would work", r.line);
  check((await ev("game.messages.size")) === n0, "9. no card was made for it", { before: n0 });
  // P4. the same bow rolled from its sheet (the system's own dialog script): no attack card, whatever the system answers
  const sheet = await inPage(async ({ A, L, bow }) => {
    const a = fromUuidSync(A.uuid), td = window.__ft.hub().tokens.get(L.id), n0 = game.messages.size, notes = [];
    const was = ui.notifications.error;
    ui.notifications.error = function (m, ...rest) { notes.push(String(m)); return was.call(this, m, ...rest); };
    let threw = null, test = null;
    try { test = await a.setupWeapon(a.items.get(bow.id), { skipDialog: true, targets: [td.object ?? { actor: td.actor, document: td, id: td.id, name: td.name }], fields: { rollMode: "publicroll" } }); }
    catch (e) { threw = String(e?.message ?? e); }
    finally { ui.notifications.error = was; }
    await window.__ft.sleep(500);
    return { threw, test: !!test, cards: game.messages.size - n0, notes, expected: game.i18n.localize("EFFECT.ShooterEngagedError") };
  }, { A, L, bow });
  info(`P4. a bow rolled from the Engaged fighter's sheet: ${J(sheet)}`);
  // (with the dialog skipped the system still hands back a test, unrolled: our own code never goes there)
  check(sheet.notes.includes(sheet.expected) && sheet.cards === 0 && !sheet.threw, "P4. a bow from the sheet of an Engaged fighter gets the system's own error, no card, and nothing throws", sheet);

  // 10. a Pistol fires, and its target, the shooter's own opponent, opposes it: with a Melee skill, and from so near, at
  // Point Blank, by Dodge as well (Core p. 160, #155); no -20
  const pistol = await arm(A, "Pistol");
  if (pistol.error) { fail("10. set-up: a Pistol for the Engaged fighter", pistol.error); return; }
  await fresh(A);
  ({ at, t0 } = await npcLine(`> Attack: ${A.name} on ${B.name}, ${pistol.weapon}`, [{ roll: 7, hitloc: 50 }, { roll: 94 }]));
  let c = at?.messageId ? await card(at.messageId) : null;
  if (!c) {
    const facts = await inPage(({ A, id }) => { const w = fromUuidSync(A.uuid).items.get(id), keys = (o) => Object.keys(o ?? {});
      return { name: w?.name, ranged: w?.system?.isRanged ?? null, group: w?.system?.weaponGroup?.value ?? null, loading: w?.system?.loading ?? null, loaded: w?.system?.loaded ?? null,
        systemQualities: keys(w?.system?.properties?.qualities), itemQualities: keys(w?.properties?.qualities), raw: w?.system?.qualities?.value ?? null,
        statuses: [...(fromUuidSync(A.uuid).statuses ?? [])] }; }, { A, id: pistol.id }).catch((e) => ({ error: e.message }));
    fail(`10. ${A.name}'s Pistol shot at ${B.name} was rolled`, { at, lines: await lines(t0), pistol: facts });
  }
  else {
    info(`10. the card: target ${c.target}, range band ${c.band ?? "none"}, modifier ${c.mod}, engaged ${c.engaged ?? "none"}; ${c.mods || "(no modifier list)"}`);
    r = await told(at.messageId, t0);
    say("10", r);
    check(!c.engaged && !/engaged/i.test(c.mods), "10. a Pistol at the shooter's own lone opponent carries no -20", c);
    check(new RegExp(`${B.name} defended with `).test(r.line ?? ""), `10. ${B.name} opposed the shot (Core pp. 160, 161)`, r.line);
  }
  await load(A, pistol.id);

  // 11. a third fighter's shot at an Engaged target: -20 once, and a miss the -20 alone made strays
  const sbow = await arm(S, "Bow");
  if (sbow.error) { fail("11. set-up: a Bow for the archer", sbow.error); return; }
  for (const x of [A, B]) await revive(x.uuid);
  await melee(A, B);
  await expect([A, B], [true, true], "11. set-up: the pair is Engaged, the archer and the loner are not");
  const shoot = async (on, roll, label) => {
    await fresh(S);
    const s = await npcLine(`> Attack: ${S.name} on ${on}, ${sbow.weapon}`, [{ roll, hitloc: 50 }]);
    s.c = s.at?.messageId ? await card(s.at.messageId) : null;
    if (s.c) info(`${label}. the card: target ${s.c.target}, range band ${s.c.band ?? "none"}, modifier ${s.c.mod}, engaged ${s.c.engaged ?? "none"}; ${s.c.mods || "(no modifier list)"}`);
    return s;
  };
  let s = await shoot(L.name, 7, "11a");
  if (!s.c) { fail("11a. the shot at the loner was rolled", s.at); return; }
  r = await told(s.at.messageId, s.t0);
  const tL = s.c.target;
  check(!s.c.engaged, `11a. a shot at ${L.name}, in no melee: no -20 (target ${tL})`, s.c);
  s = await shoot(B.name, 7, "11b");
  if (!s.c) { fail("11b. the shot into the melee was rolled", s.at); return; }
  r = await told(s.at.messageId, s.t0);
  say("11b", r);
  const t20 = tL - 20;
  check(Number(s.c.engaged) === -20 && s.c.target === t20, `11b. a shot at ${B.name}, who carries the status: -20 once (${s.c.target} against the loner's ${tL})`, s.c);
  const plain = (n) => { n = Math.max(6, Math.min(95, Math.round(n))); while (n % 11 === 0 || n % 10 === 0) n += n < 95 ? 1 : -1; return n; };
  const stray = plain(t20 + 10);
  if (!(stray > t20 && stray <= t20 + 20 && stray < 96)) info(`11c. no roll misses ${t20} only by the -20: left out`);
  else {
    for (const x of [A, B]) await revive(x.uuid);
    s = await shoot(B.name, stray, "11c");
    r = await told(null, s.t0, { want: /Shooting into Melee \(Core p\. 162/ });
    say("11c", r);
    check(s.c?.outcome === "failure" && r.line?.includes(`so it hit one of those Engaged with ${B.name} instead`) && r.line.includes(`shot at ${A.name} (`),
      `11c. ${stray} against ${t20} missed only by the -20: the shot strays to ${A.name}, as before`, { card: s.c, line: r.line });
  }
  for (const x of [A, B]) await revive(x.uuid);

  // 14. Broken (Core p. 168): no rally test for the Engaged
  await melee(A, B);
  await expect([A, B], [true, true], "14. set-up: the pair is Engaged");
  await inPage(async ({ A, L }) => { for (const x of [A, L]) await fromUuidSync(x.uuid).addCondition("broken"); await window.__ft.sleep(600); return true; }, { A, L });
  const nr2 = await nextRound();
  info(`14. Round ${nr2.ended} ended${nr2.done ? "" : " (the round end's pass did not finish in time)"}: ${nr2.lines.join(" | ") || "(no line)"}`);
  const text = nr2.lines.join(" ");
  check(text.includes(`${A.name} is Broken and Engaged: no rally test (Core p. 168).`), `14. ${A.name}, Broken and Engaged, is told as having no rally test`, text);
  check(new RegExp(`May test: [^.]*${L.name} \\(Broken \\d+, Cool\\)`).test(text) && !new RegExp(`May test: [^.]*${A.name} \\(`).test(text),
    `14. ${L.name}, Broken and not Engaged, is offered the test; ${A.name} is not`, text);
  await inPage(async ({ A, L }) => { for (const x of [A, L]) await fromUuidSync(x.uuid).removeCondition("broken"); return true; }, { A, L });
  for (const x of [A, L]) await revive(x.uuid);

  // 12, 13. a player's window: the icon, and the Defend offer for a close Pistol shot
  if (NO_PLAYER || !setup.pc.player) info(`12, 13. left out (${NO_PLAYER ? "--no-player" : "the sandbox copy has no player login"})`);
  else {
    let W = null;
    try {
      W = await openPlayer(setup.pc.player, 9342);
      res = await doLine(`> Do: engaged ${PC.name} with ${FOE.name}`);
      check(/^ok\b/.test(res), "12. set-up: the ruling makes the player's PC and its foe Engaged", res);
      await melee(A, B);
      await expect([PC, FOE, A, B], [true, true, true, true], "12. the status is on the PC, its foe and the other pair");
      const seen = await W.run(({ ids, pcId }) => {
        const tok = (id) => canvas.scene?.tokens?.get(id);
        const one = (td) => ({ name: td?.name ?? null, status: !!(td?.actor?.statuses?.has?.("engaged") || td?.hasStatusEffect?.("engaged")),
          icons: td?.object?.effects?.children?.length ?? null });
        return { scene: canvas.scene?.name ?? null, npcs: ids.map((id) => one(tok(id))), pc: one(canvas.scene?.tokens?.find((t) => t.actorId === pcId)) };
      }, { ids: [FOE.id, A.id], pcId: setup.pc.id });
      info(`12. in ${setup.pc.player}'s window: ${J(seen)}`);
      check(seen.npcs.every((x) => x.status) && seen.pc.status, `12. ${setup.pc.player}'s window sees the status on an NPC's token and on the PC's own`, seen);
      // 13. the foe's Pistol at the PC it is Engaged with, so at Point Blank: the player is offered a Melee skill and Dodge, not only a shield
      const fp = await arm(FOE, "Pistol");
      if (fp.error) fail("13. set-up: a Pistol for the PC's foe", fp.error);
      else {
        await fresh(FOE);
        ({ at, t0 } = await npcLine(`> Attack: ${FOE.name} on ${PC.name}, ${fp.weapon}`, [{ roll: 7, hitloc: 50 }]));
        let labels = [];
        for (let i = 0; i < 60 && !labels.some((l) => /^Defend with /.test(l)); i++) { await sleep(1000); labels = await W.ev("MalusFight.offers()", 10000).catch(() => []); }
        info(`13. ${setup.pc.player}'s offers: ${labels.join(" | ") || "(none)"}`);
        check(labels.some((l) => /^Defend with (?!Dodge)/.test(l)) && labels.some((l) => /^Defend with Dodge/.test(l)),
          "13. a Pistol shot from beside them offers the player a Melee skill and Dodge to oppose it with (Core pp. 160, 161)", labels);
        const ran = await W.ev(`(async () => { const o = MalusFight.fightOffers().find((o) => /^Defend with (?!Dodge)/.test(o.label)) ?? MalusFight.fightOffers().find((o) => /^Don't defend/.test(o.label)); if (!o) return null; await o.run(); return o.label; })()`, 60000).catch((e) => `error: ${e.message}`);
        info(`13. the player chose: ${ran}`);
        c = at?.messageId ? await card(at.messageId) : null;
        r = await told(at?.messageId, t0, { ms: 120000 });
        say("13", r);
        check(!!c && !c.engaged && !/engaged/i.test(c.mods ?? ""), "13. and the shot at the shooter's own lone opponent carries no -20", c);
        check(/defended with (?!Dodge)/.test(r.line ?? ""), "13. the line tells the PC's Melee defence", r.line);
      }
    } catch (e) { fail("12, 13. the player's window", e?.message ?? String(e)); }
    finally { await closePlayers(); await sleep(3000); }
  }

  // 15. a reload in the middle of the fight leaves it right
  await melee(A, B);
  await expect([A, B], [true, true], "15. set-up: the pair is Engaged");
  const back = await reloadClaude();
  check(back, "15. this login came back after a reload");
  await inPage(install);
  await quietAll();
  await sleep(2500);
  got = await has([A, B, L, S]);
  check(got[0] && got[1] && !got[2] && !got[3], "15. after the reload the status is where it was: on the pair, on nobody else", got);
  info(`15. the pass after the reload: ${J((await ev(`MalusFight.ask("engaged")`, 15000).catch(() => null))?.last ?? null)}`);

  // 16. the setting off: no status anywhere, the bow fires, Shooting into Melee still takes its -20 once
  settingWas = await ev(`game.settings.get("malus-narrator", "engagedStatus")`);
  await ev(`game.settings.set("malus-narrator", "engagedStatus", false).then(() => true)`);
  await expect(ALL, ALL.map(() => false), "16. with the setting off nobody carries the status");
  res = await doLine(`> Do: engaged ${A.name} with ${B.name}`);
  check(/^ok\b/.test(res) && /switched off/.test(res), "16. a ruling is still written to the record, and its answer says the status is switched off", res);
  got = await has([A, B]);
  check(!got[0] && !got[1], "16. and still no status", got);
  s = await shoot(B.name, 7, "16");
  if (!s.c) fail("16. the shot into the melee was rolled", s.at);
  else {
    r = await told(s.at.messageId, s.t0);
    check(Number(s.c.engaged) === -20 && s.c.target === t20, `16. Shooting into Melee still takes -20, once, by code's own record (${s.c.target} against the loner's ${tL})`, s.c);
  }
  await fresh(A);
  ({ at, t0 } = await npcLine(`> Attack: ${A.name} on ${L.name}, ${bow.weapon}`, [{ roll: 94, hitloc: 50 }]));
  check(!!at?.messageId, "16. with the setting off an Engaged fighter's bow shot is rolled as before this build", at);
  if (at?.messageId) await told(null, t0, { ms: 20000 });
  await ev(`game.settings.set("malus-narrator", "engagedStatus", true).then(() => true)`);
  await expect([A, B, L, S], [true, true, false, false], "16. the setting on again: the status is back on the pair");

  await checks2();   // Build 2: checks 19 to 25

  // 17. the fight ends: nobody has it
  await doLine(`> Do: engaged ${PC.name} with ${FOE.name}`);
  await expect([A, B, PC, FOE], [true, true, true, true], "17. set-up: both pairs are Engaged");
  await inPage(async (id) => { await game.combats.get(id)?.delete(); return true; }, combatId);
  await expect(ALL, ALL.map(() => false), "17. the fight ended: nobody carries the status");
  res = await doLine(`> Do: not engaged ${A.name}`);
  check(/^ok\b/.test(res) && /no fight is running/.test(res), "17. \"> Do: not engaged\" with no fight answers ok: nobody is Engaged", res);
  res = await doLine(`> Do: engaged ${A.name} with ${B.name}`);
  check(/^refused\b/.test(res) && /no fight is running/.test(res), "17. \"> Do: engaged\" with no fight is refused", res);
}

try {
  try { await probe(); } catch (e) { fail("P. the probe ran to its end", e?.message ?? String(e)); }
  if (!PROBE) { try { await checks(); } catch (e) { fail("the checks ran to their end", e?.stack ?? e?.message ?? String(e)); } }
} finally {   // the setting as it was, the engine and the round end talking again, no set dice left, no player window
  await closePlayers().catch(() => {});
  await ev(`game.settings.set("malus-narrator", "engagedStatus", ${settingWas !== false}).then(() => true)`).catch(() => info("WARNING: the setting malus-narrator.engagedStatus may be off: switch it on in Configure Settings"));
  await ev(`(async () => { if (globalThis.MalusRoundEnd) MalusRoundEnd.quiet = false; await MalusFight.ask("quiet", false); await MalusFight.ask("force", []); MalusFight.forceHere([]); return true; })()`, 15000)
    .catch(() => info("WARNING: the engine may still be quiet or hold set dice: reload its window (F5)"));
}

// ---------- 18. back to the start ----------
await backToStart(prevScene, { keep: KEEP });
if (!KEEP) {
  const left = await inPage(() => window.__ft.hub()?.tokens.filter((t) => /^Test Eng /.test(t.name)).map((t) => t.name) ?? []);
  check(!left.length, "18. the reset took the cast tokens away", left);
}
const stuck = await inPage(() => [...game.actors].filter((a) => a.statuses?.has?.("engaged")).map((a) => a.name)
  .concat(game.scenes.active?.tokens.filter((t) => !t.actorLink && t.actor?.statuses?.has?.("engaged")).map((t) => t.name) ?? []));
check(!stuck.length, "18. nobody is left with the status", stuck);
check((await ev(`game.settings.get("malus-narrator", "engagedStatus")`)) === true, "18. the setting is on");
const now = await campaign();
const moved = before.filter((b) => { const n = now.find((x) => x.id === b.id); return !n || n.wounds !== b.wounds || n.adv !== b.adv || n.items !== b.items; });
check(!moved.length, "18. the campaign's PCs are untouched (Wounds, Advantage, items as before)", moved.map((b) => b.name));
info("also run in this PC step: node dm-kit/build-test/fight-engine/test-table-rules.mjs (Shooting into Melee and Deathblow with the status on)");
finish();
