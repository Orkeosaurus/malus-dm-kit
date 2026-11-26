// The round counter outside a fight (issue #75 Build 2, brief project-files/briefs/round-end.md, "Build 2, PC step"):
// checks 1 to 8, in the Malus world, on sandbox tokens and a sandbox copy only, with Dustin's Gamemaster window and the
// hidden Claude login both in. First: the bridge restarted since the push, and
//   node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale
// so the Gamemaster window runs this build (check 0 asks every window which build of round-end.js it runs).
// The counter opens, moves and closes in Foundry's active GM, the hidden login, so everything is read there. The Do
// lines go through the bridge (POST /do, the sandbox's lines) as the DM's would: to the table GM's window, and on from
// there to the active GM's. "> Combat: start" and "end" run in the hidden login through combat.js's combatLine.
// Checks 1 to 7 keep the DM out of it (MalusRoundEnd.quiet: the round ends' lines stay in MalusRoundEnd.lines, the
// counter's own in MalusRounds.lines). Check 8 is the DM in the loop: one sandbox DM turn on the DM's model.
// It casts Core "Human" tokens named "RC Bleeder" and "RC Blind" on the sandbox hub with the Scene Maker; check 8 puts
// the sandbox copy that is in the game (the one played from the Gamemaster window) on the hub, at 2 Wounds and
// Bleeding. Then it takes every Condition it gave off again, runs the sandbox's own reset and goes back to the scene
// that was active.
//   node dm-kit/build-test/round-end/test-counter.mjs           (from the clone's top folder; no player in the game)
//   --keep        no sandbox reset at the end
//   --only 1,4    run only these checks (1 to 3 run together, and 6 with 7); the cleanup always runs
//   --no-dm       leave check 8 out (no DM turn)
// Prints PASS / FAIL / INFO / FACT lines; exits 1 when a check failed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { fact, info, fail, finish, inPage, ev, table, sleep, j, reloadClaude } from "../foundry-automation/lib.mjs";
import { play } from "../fresh-conversation/lib.mjs";
import { dmTurns } from "../do-lines/do-lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MOD = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const buildOf = (file) => /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MOD, file), "utf8"))?.[1] ?? null;
const BUILD = buildOf("round-end.js"), ROUNDS = buildOf("rounds.js");
const BRIDGE = "http://127.0.0.1:30777", MODE = "tutorial";

const pass = (what) => console.log(`PASS ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
const N = { bleed: "RC Bleeder", blind: "RC Blind" };
const argv = process.argv.slice(2);
const KEEP = argv.includes("--keep"), NODM = argv.includes("--no-dm");
const onlyArg = argv.find((a) => a.startsWith("--only="))?.slice(7) ?? (argv.includes("--only") ? argv[argv.indexOf("--only") + 1] : null);
const ONLY = onlyArg ? new Set(String(onlyArg).split(",").map((x) => x.trim())) : null;
const want = (...ns) => !ONLY || ns.some((n) => ONLY.has(String(n)));
const rx = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");   // a name as plain text in a RegExp

// the sandbox's "> Do:" lines through the bridge, as the DM's reply would run them: [{text, result}]
async function doLines(lines) {
  try {
    const r = await fetch(BRIDGE + "/do", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: MODE, lines }), signal: AbortSignal.timeout(60000) });
    const b = await r.json();
    return b?.results ?? lines.map((text) => ({ text, result: `failed: POST /do answered ${j(b).slice(0, 200)}` }));
  } catch (e) { return lines.map((text) => ({ text, result: `failed: the bridge did not answer (${e.message})` })); }
}
const res = async (line) => String((await doLines([line]))[0]?.result ?? "");
const ok = (r) => /^ok\b/i.test(r);

// ---------------------------------------------------------------- in the page
function install() {
  const rt = (window.__rc = window.__rc ?? { errors: [], flashes: 0 });
  rt.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  rt.until = async (fn, ms, step = 250) => { const end = Date.now() + ms; let v; while (Date.now() < end) { try { v = fn(); } catch { v = null; } if (v) return v; await rt.sleep(step); } return v; };
  rt.hub = () => game.scenes.find((s) => s.getFlag("world", "sandboxFixed") === "hub");
  rt.tok = (name) => rt.hub()?.tokens.find((t) => t.name === name) ?? null;
  rt.onHub = (c) => (c?.scene?.id ?? c?.sceneId) === rt.hub()?.id;
  rt.counter = () => game.combats.find((c) => c.flags?.["malus-narrator"]?.counter && rt.onHub(c)) ?? null;
  rt.cstate = (c = rt.counter()) => (c ? { id: c.id, round: c.round, turn: c.turn, started: !!c.started, counter: c.flags?.["malus-narrator"]?.counter ?? null,
    on: c.combatants.map((cb) => ({ name: cb.name, init: cb.initiative ?? null, pc: cb.actor?.type === "character" })) } : null);
  rt.snap = (name) => {
    const t = typeof name === "string" ? rt.tok(name) : name, a = t?.actor;
    if (!a) return null;
    const conds = {};
    for (const e of a.effects) if (e.isCondition && e.conditionId) conds[e.conditionId] = Number.isFinite(e.conditionValue) ? e.conditionValue : true;
    return { name: t.name, uuid: a.uuid, wounds: Number(a.system?.status?.wounds?.value ?? 0), max: Number(a.system?.status?.wounds?.max ?? 0), conds,
      mark: a.hasCondition?.("blinded")?.flags?.wfrp4e?.roundReceived ?? null };
  };
  rt.strip = () => { const el = document.getElementById("malus-rounds"); return el && !el.hidden ? el.textContent : ""; };
  rt.banner = () => { const el = document.getElementById("malus-combat"); return !!el && !el.hidden && !!el.innerHTML.trim(); };
  rt.lines = () => ({ re: [...(MalusRoundEnd.lines ?? [])], rc: [...(MalusRounds.lines ?? [])] });
  rt.errSince = (t) => rt.errors.filter((e) => e.at >= t).map((e) => e.text);
  if (!window.__rcHooked) {
    window.__rcHooked = true;
    const push = (text) => { try { rt.errors.push({ at: Date.now(), text: String(text).slice(0, 300) }); } catch {} };
    window.addEventListener("error", (e) => push(e?.error?.stack ?? e?.message ?? e));
    window.addEventListener("unhandledrejection", (e) => push(`unhandled: ${e?.reason?.stack ?? e?.reason}`));
    const ce = console.error.bind(console);
    console.error = (...a) => { push(a.map((x) => x?.stack ?? (typeof x === "string" ? x : (() => { try { return JSON.stringify(x); } catch { return String(x); } })())).join(" ")); ce(...a); };
    // combat.js's turn card ("malus-combat-flash"): counted each time one is drawn in this window
    new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.id === "malus-combat-flash") rt.flashes++; })
      .observe(document.body, { childList: true });
  }
  return true;
}

async function who() {
  return { self: game.user.name, activeGM: game.users.activeGM?.name ?? null, gmsIn: game.users.contents.filter((u) => u.active && u.isGM).map((u) => u.name),
    build: globalThis.MalusRoundEnd?.build ?? null, rounds: globalThis.MalusRounds?.build ?? null,
    windows: globalThis.MalusRoundEnd?.ping ? await MalusRoundEnd.ping(3000) : [] };
}

async function leftovers() {
  const rt = window.__rc, hub = rt.hub();
  return { tokens: hub?.tokens.filter((t) => /^RC /.test(t.name)).map((t) => t.name) ?? [], counter: rt.cstate(),
    fights: game.combats.filter((c) => rt.onHub(c) && c.started && !c.flags?.["malus-narrator"]?.counter).length };
}

async function setup(names) {
  const rt = window.__rc, hub = rt.hub();
  if (!hub) return { error: "no sandbox hub (the Sandbox setup build makes it)" };
  MalusRounds.hold = false;   // a run of the fight tests that stopped half-way may have left it on
  const prev = game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null;
  if (game.scenes.active?.id !== hub.id) {
    await hub.activate();
    for (let i = 0; i < 60 && !game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await rt.sleep(250);
    await rt.sleep(1500);
  }
  for (let i = 0; i < 80 && !(canvas.ready && canvas.scene?.id === hub.id); i++) await rt.sleep(250);
  const others = game.combats.filter((c) => rt.onHub(c) && (c.started || c.combatants.size));
  if (others.length) return { error: `an encounter is already on the tracker on ${hub.name} (${others.map((c) => c.flags?.["malus-narrator"]?.counter ? "the round counter" : "a fight").join(", ")}): end it there first, then run this again`, prev };
  const ticks = MalusRounds.ticking("sandbox");
  if (ticks) return { error: `something already ticks on ${hub.name} (${ticks}): take it off, then run this again`, prev };
  const cx = Math.round(hub.width / 2), y = Math.min(hub.height - 200, Math.round(hub.height / 2) + 300);
  for (const [i, n] of names.entries()) {
    let t = rt.tok(n);
    if (!t) {
      const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Human", as: n, at: "centre", hidden: false, side: "hostile" }] } }));
      for (let k = 0; k < 20 && !(t = rt.tok(n)); k++) await rt.sleep(250);
      if (!t) return { error: `the Scene Maker put no "${n}" on ${hub.name}: ${said.slice(0, 200)}`, prev };
    }
    await t.update({ x: cx - 300 + i * 200, y, hidden: false });
  }
  const P = await import("/modules/malus-narrator/party.js");
  const pcs = hub.tokens.filter((t) => t.actor && !t.hidden && P.isPC(t.actor) && P.inGame(t.actor)).map((t) => t.name);
  return { prev, hub: { id: hub.id, name: hub.name }, pcs, roundTime: Number(CONFIG.time?.roundTime ?? 0), turnTime: Number(CONFIG.time?.turnTime ?? 0) };
}

// what the page looks like now, and the lines that came since t
async function look({ t }) {
  const rt = window.__rc, L = rt.lines();
  return { counter: rt.cstate(), strip: rt.strip(), banner: rt.banner(), flashes: rt.flashes, world: game.time.worldTime,
    re: L.re.filter((l) => l.at >= t).map((l) => ({ combatId: l.combatId, round: l.round, text: l.text })),
    rc: L.rc.filter((l) => l.at >= t).map((l) => l.text), errors: rt.errSince(t), moving: MalusRounds.moving,
    snaps: [rt.snap("RC Bleeder"), rt.snap("RC Blind")].filter(Boolean) };
}
// wait up to ms until the hub's counter is open (open: true) or gone (open: false), and when open, is the DM's (by) or
// has a token on it (has)
async function waitCounter({ open = true, by = null, has = null, ms }) {
  const rt = window.__rc;
  const fits = (c) => (open ? !!c && (!by || c.counter?.by === by) && (!has || c.on.some((x) => x.name === has)) : !c);
  const v = await rt.until(() => { const c = rt.cstate(); return fits(c) ? { c } : null; }, ms);
  return v ? v.c : rt.cstate();
}
// wait until no rounds are being moved and no round end's pass is running here
async function settled({ ms }) {
  const rt = window.__rc, end = Date.now() + ms;
  await rt.sleep(500);
  while (Date.now() < end && (MalusRounds.moving || (MalusRoundEnd.passes?.() ?? []).some((p) => !p.done))) await rt.sleep(500);
  await rt.sleep(2000);   // the closing rule's look, 600 ms after the last change
  return { moving: MalusRounds.moving, counter: rt.cstate(), world: game.time.worldTime };
}
// wait up to ms until a line has started moving the hub's counter (it moves, its round passes `round`, or it is gone)
async function moved({ round, ms }) {
  const rt = window.__rc;
  return !!(await rt.until(() => MalusRounds.moving || !rt.counter() || rt.counter().round > round, ms));
}
async function give({ name, cond, n = 1, view = false }) {
  const rt = window.__rc, a = rt.tok(name)?.actor;
  if (!a) return null;
  if (view) { const c = rt.counter() ?? game.combats.find((x) => rt.onHub(x) && x.started); if (c) await MalusRoundEnd.view(c); }
  await a.addCondition(cond, n);
  await rt.sleep(400);
  return rt.snap(name);
}
// a token up again and Bleeding: not Unconscious, not dead, at these Wounds ("max": full)
async function bleeding({ name, wounds }) {
  const rt = window.__rc, a = rt.tok(name)?.actor;
  for (const c of ["dead", "unconscious", "prone", "fatigued"]) { try { if (a.hasCondition(c)) await a.removeCondition(c, 99); } catch {} }
  await a.update({ "system.status.wounds.value": wounds === "max" ? a.system.status.wounds.max : wounds });
  if (!a.hasCondition("bleeding")) await a.addCondition("bleeding", 1);
  await rt.sleep(600);
  return rt.snap(name);
}
async function setWounds({ name, n }) {
  const a = window.__rc.tok(name)?.actor;
  await a.update({ "system.status.wounds.value": n });
  await window.__rc.sleep(400);
  return window.__rc.snap(name);
}
// a token put right: the Conditions this test gives or causes off, its Wounds full
async function restore(name) {
  const t = window.__rc.tok(name) ?? window.__rc.hub()?.tokens.get(name), a = t?.actor;
  if (!a) return null;
  for (const c of ["bleeding", "blinded", "dead", "unconscious", "prone", "fatigued", "poisoned", "stunned", "ablaze"]) {
    try { if (a.hasCondition(c)) await a.removeCondition(c, 99); } catch {}
  }
  await a.update({ "system.status.wounds.value": a.system.status.wounds.max });
  await window.__rc.sleep(400);
  return window.__rc.snap(t);
}
async function pass1() {
  return String(await game.macros.getName("DM Helper").execute({ args: { action: "pass", minutes: 1, space: "sandbox" } }));
}
async function combat(cmd) {
  const C = await import("/modules/malus-narrator/combat.js");
  const note = await C.combatLine(cmd);
  await window.__rc.sleep(2500);
  return String(note ?? "");
}
// one fight round moved by hand, as the tracker's button does; then its round end's pass
async function fightRound({ id }) {
  const rt = window.__rc, c = game.combats.get(id), r0 = c.round;
  await c.nextRound();
  for (let i = 0; i < 240 && !(MalusRoundEnd.passes?.() ?? []).some((p) => p.combatId === id && p.round === r0 && p.done); i++) await rt.sleep(500);
  await rt.sleep(1500);
  return { ended: r0, round: c.round, snaps: [rt.snap("RC Bleeder"), rt.snap("RC Blind")] };
}
// the sandbox copy that is in the game (check 8): on the hub, shown
async function inGameCopy() {
  const rt = window.__rc, hub = rt.hub(), P = await import("/modules/malus-narrator/party.js");
  const C = game.actors.find((a) => a.type === "character" && a.getFlag("world", "tutorialCopy") && P.inGame(a));
  if (!C) return { error: `no sandbox copy is in the game (Dustin's Gamemaster window plays one when it is in)` };
  let ct = hub.tokens.find((t) => t.actorId === C.id);
  if (!ct) {
    const td = await C.getTokenDocument({ x: Math.round(hub.width / 2) - 500, y: Math.round(hub.height / 2), hidden: false }, { parent: hub });
    [ct] = await hub.createEmbeddedDocuments("Token", [td.toObject()]);
    await rt.sleep(1500);
  } else if (ct.hidden) await ct.update({ hidden: false });
  const player = game.users.find((u) => !u.isGM && C.testUserPermission(u, "OWNER"))?.name ?? "Dustin";
  return { token: ct.id, name: ct.name, uuid: ct.actor.uuid, player };
}
async function copyDo({ token, wounds, bleed }) {
  const rt = window.__rc, t = rt.hub().tokens.get(token), a = t.actor;
  await a.update({ "system.status.wounds.value": wounds });
  if (bleed) await a.addCondition("bleeding", bleed);
  await rt.sleep(400);
  return rt.snap(t);
}
async function sweep({ token }) {
  const rt = window.__rc, out = {};
  MalusRounds.hold = true;   // nothing opens while it is put right (the run lets it go after the sandbox reset)
  MalusRoundEnd.quiet = false;
  MalusRoundEnd.forced = [];
  for (const n of ["RC Bleeder", "RC Blind", token].filter(Boolean)) { try { out[n] = !!(await (async () => {
    const t = rt.tok(n) ?? rt.hub()?.tokens.get(n), a = t?.actor;
    if (!a) return false;
    for (const c of ["bleeding", "blinded", "poisoned", "stunned", "ablaze"]) { try { if (a.hasCondition(c)) await a.removeCondition(c, 99); } catch {} }
    return true;
  })()); } catch {} }
  await rt.sleep(2000);
  const c = rt.counter();
  if (c) { out.end = await MalusRounds.line({ op: "end", sceneId: rt.hub().id }); await rt.sleep(1000); }
  if (rt.counter()) { await rt.counter().delete(); out.deleted = true; }   // this test's own counter, if "end" refused
  for (const f of game.combats.filter((x) => rt.onHub(x) && x.getFlag("world", "roundCounterTest"))) { await f.delete(); out.fight = true; }
  try { await MalusFight.ask("quiet", false); } catch {}
  return out;
}
async function resetSandbox() { return String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })); }
async function backTo({ id }) {
  const s = game.scenes.get(id);
  if (!s || game.scenes.active?.id === id) return game.scenes.active?.name ?? null;
  await s.activate();
  for (let i = 0; i < 60 && game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await new Promise((r) => setTimeout(r, 250));
  return game.scenes.active?.name ?? null;
}
const closeThere = async (uuid) => { try { return await ev(`MalusFight.ask("closeTests", ${JSON.stringify({ actorUuid: uuid })})`, 30000); } catch (e) { return `(${e.message})`; } };

// ---------------------------------------------------------------- reading
const t0 = () => inPage(() => Date.now());
const lookSince = (t) => inPage(look, { t });
const snapOf = (L, name) => L.snaps.find((s) => s.name === name) ?? null;
const sayLook = (id, L) => {
  fact(id, `counter: ${j(L.counter)}; strip "${L.strip}"`);
  for (const l of L.re) fact(id, `round end's line (${l.combatId}, round ${l.round}): ${l.text}`);
  for (const l of L.rc) fact(id, `counter's line: ${l}`);
  if (L.errors.length) fact(id, `errors here: ${L.errors.slice(0, 4).join(" || ")}`);
};

// ---------------------------------------------------------------- the run
const s = await table();
info(`world ${s.world}; this login ${s.self}; GMs in: ${s.gms.join(", ")}; players in: none; active scene: ${s.active?.name ?? "none"}`);
try {
  const { backupWorld } = await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href);
  const b = backupWorld();
  info(`world backup ${b.path} (${b.files} files, a live copy)`);
} catch (e) { console.log(`FAIL no world backup, so the test does not start (${e.message})`); process.exit(1); }
await inPage(install);
let W = await inPage(who, null, 20000);
if (W.build !== BUILD || W.rounds !== ROUNDS) {   // the push came after this login's page loaded
  info(`this login runs ${W.build ?? "no round end"} and ${W.rounds ?? "no round counter"}: reloading it`);
  if (!(await reloadClaude())) { console.log("FAIL the hidden login did not come back after a reload"); process.exit(1); }
  await inPage(install);
  W = await inPage(who, null, 20000);
}
if (W.build !== BUILD || W.rounds !== ROUNDS) { console.log(`FAIL this login runs ${W.build} and ${W.rounds}, not ${BUILD} and ${ROUNDS}`); process.exit(1); }
if (W.activeGM !== W.self) { console.log(`FAIL Foundry's active GM is ${W.activeGM}, not this login: the counter runs there, so this script cannot read it`); process.exit(1); }
info(`${W.rounds} here; active GM ${W.activeGM}; GMs in: ${W.gmsIn.join(", ")}; windows: ${W.windows.map((w) => `${w.user} ${w.build}`).join("; ")}`);
const stale = W.windows.filter((w) => w.build !== BUILD);
check(!stale.length, "0. every window that is in runs this build of round-end.js (and so the round counter)", stale);
if (stale.length) { console.log("FAIL run reload-gm.mjs first: the table GM's window hands the Do lines on"); process.exit(1); }
if (W.gmsIn.length < 2) info("only the hidden login is in: the Do lines run in its own window, and check 8 has no PC in the game");
await ev("(MalusRoundEnd.quiet = true, MalusRoundEnd.lines = [], MalusRoundEnd.forced = [], MalusRounds.hold = false, MalusRounds.lines = [], true)");
try { await ev(`MalusFight.ask("quiet", true)`, 20000); } catch (e) { info(`the engine's window did not answer (${e.message})`); }

let S = null, copy = null;
try {
  const lo = await inPage(leftovers);
  if (lo.tokens.length || lo.counter || lo.fights) {
    info(`an earlier run left ${lo.tokens.join(", ") || "no tokens"}, ${lo.counter ? "a round counter" : "no counter"} and ${lo.fights} fight(s): the sandbox reset runs first`);
    info(`sandbox reset: ${(await inPage(resetSandbox, null, 240000)).split("\n").slice(0, 4).join(" | ")}`);
  }
  S = await inPage(setup, Object.values(N), 180000);
  if (S.error) { fail("setup", S.error); throw new Error("setup"); }
  info(`on ${S.hub.name}; the PCs in the game there: ${S.pcs.join(", ") || "none"}; a round is ${S.roundTime} s on Foundry's clock, a turn ${S.turnTime} s`);
  const isOpen = { open: true }, isShut = { open: false };

  // ---------------- checks 1 to 3: opened by a Condition, moved, closed by itself
  if (want(1, 2, 3)) {
    const t = await t0();
    // turn cards are counted for the page's life, earlier runs on it too (PC step 4, 2026-11-26): count from here
    const fl0 = (await lookSince(t)).flashes;
    const r1 = await res(`> Do: condition ${N.bleed}, Bleeding`);
    check(ok(r1), `1. "> Do: condition ${N.bleed}, Bleeding" ran`, r1);
    // the encounter is made first and its people put on it a moment later (PC step 3, 2026-11-26): wait for them
    const c1 = await inPage(waitCounter, { ...isOpen, has: N.bleed, ms: 8000 });
    const L1 = await lookSince(t);
    sayLook("1", L1);
    check(!!c1 && c1.started && c1.round === 1 && c1.counter?.by === "code", "1. a counter opened by itself on the players' scene, at round 1", c1);
    if (c1) {
      const names = c1.on.map((x) => x.name);
      check(names.includes(N.bleed) && !names.includes(N.blind), `1. on it: ${N.bleed}, and not ${N.blind}, which has nothing ticking`, names);
      check(S.pcs.every((p) => names.includes(p)), `1. on it: the PCs in the game on the scene (${S.pcs.join(", ") || "none"})`, names);
      check(c1.on.every((x) => x.init == null), "1. no initiative was rolled", c1.on);
      check(!L1.banner && L1.flashes === fl0, "1. no fight banner and no turn card in this window", { banner: L1.banner, flashes: L1.flashes - fl0 });
      check(new RegExp(`^Round 1 · .*${rx(N.bleed)}: Bleeding`).test(L1.strip), `1. the strip names what ticks ("${L1.strip}")`);
      check(L1.rc.some((l) => /open on ".*" at round 1, because .*Bleeding/.test(l)), "1. the DM's line says why the counter opened", L1.rc);
    }
    const w0 = snapOf(L1, N.bleed)?.wounds ?? null, world0 = L1.world, rf0 = L1.flashes;
    // 2: one round, then three that stop when someone drops
    const t2 = await t0();
    const n1 = await res("> Do: round next");
    check(/^ok: round 1 is ending/.test(n1), `2. "> Do: round next" answers at once ("${n1}")`, n1);
    await inPage(settled, { ms: 150000 }, 160000);
    const L2 = await lookSince(t2);
    sayLook("2", L2);
    const w1 = snapOf(L2, N.bleed)?.wounds ?? null;
    check(w0 != null && w1 === w0 - 1, `2. ${N.bleed}'s Bleeding bit at the round's end (Wounds ${w0} -> ${w1})`);
    const f1 = L2.re.find((l) => l.combatId === c1?.id && l.round === 1);
    check(!!f1 && /on the round counter \(no fight\)/.test(f1.text) && new RegExp(`${rx(N.bleed)} lost 1 Wound to Bleeding`).test(f1.text),
      "2. the round's facts came in its line, saying it was the round counter", L2.re);
    check(L2.counter?.round === 2 && L2.flashes === rf0 && !L2.banner, "2. the counter is at round 2, and still no banner or turn card", L2.counter);
    fact("2", `Foundry's clock moved ${L2.world - world0} s for that round (a round is ${S.roundTime} s): the brief records it`);
    // three rounds that stop at the round someone drops: RC Bleeder at 0 Wounds and Bleeding, so each round's end
    // rolls its Endurance Test (Up in Arms) as it stands; a pass means no drop that round. Tried up to three times, until
    // it drops in the first or second of the three (in the third there is no stop to see)
    let st = null, b3 = null, L3 = null;
    for (let k = 1; k <= 3 && !st; k++) {
      const z = await inPage(bleeding, { name: N.bleed, wounds: 0 });
      const t3 = await t0();
      const n3 = await res("> Do: round next 3");
      check(/^ok: round \d+ is ending, then up to 2 more/.test(n3), `2. "> Do: round next 3" answers at once ("${n3}")`, n3);
      await inPage(settled, { ms: 3 * 150000 }, 3 * 160000);
      L3 = await lookSince(t3);
      sayLook(`2.${k}`, L3);
      st = L3.rc.map((l) => /moved (\d+) of the 3 rounds you asked for and stopped at round (\d+): (.+)\.\]$/.exec(l)).find(Boolean) ?? null;
      b3 = snapOf(L3, N.bleed);
      const dropped = !!(b3?.conds.unconscious || b3?.conds.dead);
      if (!st) info(`2. try ${k}: ${dropped ? `${N.bleed} dropped in the last of the three rounds, so there was no stop to see` : `${N.bleed} did not drop in three rounds (its tests passed)`}; from ${j(z?.conds)} again`);
    }
    check(!!st && Number(st[1]) < 3 && new RegExp(`${rx(N.bleed)} (fell Unconscious|died)`).test(st[3]),
      `2. moving three rounds stopped at the round ${N.bleed} dropped (${st ? `${st[1]} of 3, at round ${st[2]}: ${st[3]}` : "no stop"})`, { rc: L3?.rc, b3 });
    if (st) check(!!b3 && (b3.conds.unconscious || b3.conds.dead), `2. ${N.bleed} is ${b3?.conds.dead ? "dead" : "Unconscious"} at ${b3?.wounds} Wounds`, b3);
    // 3: RC Bleeder up again and still Bleeding (a death in check 2 closed the counter: it opens again), then the
    // Bleeding off, and the counter closes by itself
    await inPage(bleeding, { name: N.bleed, wounds: "max" });
    const c2 = await inPage(waitCounter, { has: N.bleed, ms: 8000 });
    check(!!c2, `3. the counter is open with ${N.bleed} Bleeding on it`, c2);
    const t4 = await t0();
    const off = await res(`> Do: condition ${N.bleed}, Bleeding, off`);
    check(ok(off), `3. "> Do: condition ${N.bleed}, Bleeding, off" ran`, off);
    const c3 = await inPage(waitCounter, { ...isShut, ms: 8000 });
    await sleep(800);
    const L4 = await lookSince(t4);
    sayLook("3", L4);
    check(!c3, "3. the counter closed by itself once nothing on it ticked", c3);
    check(L4.rc.some((l) => /closed after round \d+: nothing on it ticks/.test(l)), "3. the DM's line says it closed and why", L4.rc);
    check(L4.strip === "", `3. the strip went ("${L4.strip}")`);
    check(!L1.errors.length && !L2.errors.length && !L3.errors.length && !L4.errors.length, "1-3. no error in this login", [...L1.errors, ...L2.errors, ...L3.errors, ...L4.errors]);
    await inPage(restore, N.bleed);
  }

  // ---------------- check 4: the DM's own counter, its lines
  if (want(4)) {
    const t = await t0();
    const a = await res("> Do: round start picking the lock");
    check(/^ok: Round 1\. On it: /.test(a), `4. "> Do: round start picking the lock" answers "${a}"`, a);
    let c = await inPage(waitCounter, { ...isOpen, ms: 5000 });
    check(c?.counter?.by === "dm" && c?.counter?.why === "picking the lock", "4. the counter is the DM's, with the DM's reason", c);
    const add = await res(`> Do: round add ${N.blind}`);
    c = await inPage(waitCounter, { has: N.blind, ms: 4000 });
    check(ok(add) && !!c?.on.some((x) => x.name === N.blind), `4. "> Do: round add ${N.blind}" put it on ("${add}")`, c?.on);
    await sleep(3000);
    c = await inPage(waitCounter, { ...isOpen, ms: 1000 });
    check(!!c, "4. with nothing ticking it stays open", c);
    const n = await res("> Do: round next");
    await inPage(settled, { ms: 150000 }, 160000);
    c = await inPage(waitCounter, { ...isOpen, ms: 1000 });
    check(ok(n) && c?.round === 2, `4. "> Do: round next" moved it, and it stays open at round ${c?.round}`, { n, c });
    await inPage(give, { name: N.bleed, cond: "bleeding", n: 1 });
    await inPage(waitCounter, { has: N.bleed, ms: 4000 });
    const no = await res("> Do: round end");
    check(/^refused: .*RC Bleeder \(Bleeding\)/.test(no), `4. "> Do: round end" is refused while something on it ticks, naming it ("${no}")`, no);
    await inPage(restore, N.bleed);
    await sleep(2000);
    const end = await res("> Do: round end");
    c = await inPage(waitCounter, { ...isShut, ms: 4000 });
    check(ok(end) && !c, `4. "> Do: round end" then closed it ("${end}")`, c);
    const L = await lookSince(t);
    sayLook("4", L);
    check(!L.errors.length, "4. no error in this login", L.errors);
  }

  // ---------------- check 5: DM Helper pass
  if (want(5)) {
    const t = await t0();
    await inPage(give, { name: N.bleed, cond: "bleeding", n: 1 });
    let c = await inPage(waitCounter, { ...isOpen, ms: 8000 });
    const w0 = (await lookSince(t)).world;
    const p1 = await inPage(pass1, null, 60000);
    const w1 = (await lookSince(t)).world;
    fact("5", `pass while ${N.bleed} bleeds: ${p1.slice(0, 300)}`);
    check(/^Refused: rounds still count on the players' map: .*RC Bleeder \(Bleeding\)/.test(p1) && w1 === w0, "5. DM Helper pass is refused while something ticks, naming it, and the clock did not move", { p1, w0, w1 });
    const st = await res("> Do: round start waiting for the watch");
    c = await inPage(waitCounter, { by: "dm", ms: 4000 });
    check(/already open/.test(st) && c?.counter?.by === "dm", `5. "> Do: round start" on the open counter makes it the DM's ("${st}")`, c);
    await res(`> Do: condition ${N.bleed}, Bleeding, off`);
    await sleep(2500);
    c = await inPage(waitCounter, { ...isOpen, ms: 1000 });
    check(!!c, "5. the DM's counter stays open with nothing ticking", c);
    const p2 = await inPage(pass1, null, 60000);
    const L = await lookSince(t);
    fact("5", `pass with nothing ticking: ${p2.slice(0, 400)}`);
    check(/The round counter closed after round \d+: nothing on it ticked\./.test(p2) && !L.counter, "5. then pass goes ahead and the counter closes", { p2, c: L.counter });
    check(L.world - w0 >= 60, `5. the clock moved by the pass (${L.world - w0} s)`);
    check(!L.errors.length, "5. no error in this login", L.errors);
    await inPage(restore, N.bleed);
  }

  // ---------------- checks 6 and 7: a fight breaks out on the counter, and ends with something still ticking
  if (want(6, 7)) {
    const t = await t0();
    await inPage(give, { name: N.bleed, cond: "bleeding", n: 1 });
    let c = await inPage(waitCounter, { ...isOpen, ms: 8000 });
    await res("> Do: round next 2");
    await inPage(settled, { ms: 2 * 150000 }, 2 * 160000);
    await res(`> Do: round add ${N.blind}`);
    c = await inPage(waitCounter, { has: N.blind, ms: 4000 });
    const R0 = c?.round;
    const bl = await inPage(give, { name: N.blind, cond: "blinded", n: 1, view: true });
    fact("6", `counter at round ${R0}; ${N.blind} Blinded with round mark ${bl?.mark}`);
    check(R0 === 3 && bl?.mark === R0, `6. the counter at round 3, ${N.blind} Blinded there with the round's mark (${bl?.mark})`, { R0, bl });
    const f0 = (await lookSince(t)).flashes;
    const note = await inPage(combat, `start ${N.bleed}, ${N.blind}`, 60000);
    fact("6", `> Combat: start -> ${note.slice(0, 400)}`);
    const L6 = await lookSince(t);
    const fightNow = await inPage((id) => { const x = game.combats.get(id); return x ? { ...window.__rc.cstate(x), flagged: !!x.flags?.["malus-narrator"]?.counter } : null; }, c?.id);
    check(!!fightNow && !fightNow.flagged && fightNow.started, "6. the same encounter is now the fight, its counter flag off", fightNow);
    check(fightNow?.round === R0, `6. the round number carried on (${fightNow?.round})`, fightNow);
    check(!!fightNow && fightNow.on.every((x) => x.init != null), "6. initiative was rolled for everyone on it", fightNow?.on);
    check(L6.banner, "6. the fight banner is on", { banner: L6.banner, flashes: L6.flashes - f0 });
    check(snapOf(L6, N.blind)?.mark === bl?.mark, `6. the round marks stayed (${snapOf(L6, N.blind)?.mark})`, snapOf(L6, N.blind));
    check(/^Combat started on the round counter's encounter/.test(note), "6. the DM's note says the fight took the counter's encounter", note);
    if (fightNow) await inPage((id) => game.combats.get(id)?.setFlag("world", "roundCounterTest", true).then(() => true), fightNow.id);
    // 7: one fight round, then "> Combat: end" with Bleeding and Blinded left
    const fr = fightNow ? await inPage(fightRound, { id: fightNow.id }, 150000) : null;
    fact("7", `the fight's round ${fr?.ended} ended; now round ${fr?.round}; ${j(fr?.snaps)}`);
    const stillBlind = !!fr?.snaps?.find((x) => x?.name === N.blind)?.conds?.blinded;
    check(stillBlind, `7. ${N.blind} is still Blinded after the fight's round ${fr?.ended} (given in that round)`, fr?.snaps);
    const t7 = await t0();
    const endNote = await inPage(combat, "end", 60000);
    const c7 = await inPage(waitCounter, { ...isOpen, ms: 8000 });
    const L7 = await lookSince(t7);
    sayLook("7", L7);
    check(!!c7 && c7.counter?.by === "code" && c7.id !== fightNow?.id, `7. a counter opened at once when the fight ended with something ticking ("${endNote.slice(0, 80)}")`, c7);
    check(c7?.round === fr?.round, `7. at the fight's round (${c7?.round}), not round 1`, c7);
    check(L7.rc.some((l) => /carrying on from the fight's count/.test(l)), "7. the DM's line says it carries on the fight's count", L7.rc);
    await res("> Do: round next");
    await inPage(settled, { ms: 150000 }, 160000);
    const L7b = await lookSince(t7);
    sayLook("7b", L7b);
    const goneBlind = !snapOf(L7b, N.blind)?.conds?.blinded;
    check(goneBlind, `7. the Blinded given one round before the fight ended came off after one more round (given at ${bl?.mark}, gone at the end of round ${c7?.round})`, snapOf(L7b, N.blind));
    await res(`> Do: condition ${N.bleed}, Bleeding, off`);
    const c7c = await inPage(waitCounter, { ...isShut, ms: 8000 });
    check(!c7c, "7. with the Bleeding off, that counter closed by itself", c7c);
    check(!L6.errors.length && !L7b.errors.length, "6-7. no error in this login", [...L6.errors, ...L7b.errors]);
    await inPage(restore, N.bleed);
    await inPage(restore, N.blind);
  }

  // ---------------- check 8: the DM in the loop
  if (want(8) && !NODM) {
    copy = await inPage(inGameCopy, null, 60000);
    if (copy.error) fail("8. a sandbox copy in the game", copy.error);
    else {
      await ev("(MalusRoundEnd.quiet = false, true)");   // the DM hears the counter and each round's end now
      try { await ev(`MalusFight.ask("quiet", false)`, 20000); } catch {}
      const t = await t0();
      const b0 = await inPage(copyDo, { token: copy.token, wounds: 2, bleed: 1 });
      // the encounter is made first and its people put on it a moment later: wait for the PC on it (the rerun, 2026-11-26)
      const c = await inPage(waitCounter, { ...isOpen, has: copy.name, ms: 8000 });
      fact("8", `${copy.name}: Wounds ${b0?.wounds}, ${j(b0?.conds)}; counter ${j(c)}`);
      check(!!c && c.on.some((x) => x.name === copy.name), `8. the counter opened with ${copy.name} on it`, c);
      const world0 = (await lookSince(t)).world;
      const pc = copy.name.replace(/\s*\(Tutorial\)$/i, "").split(/\s+/)[0];
      // the player's choice is theirs (Rule Zero): a DM giving fair warning first may ask again before it moves a round
      // (the first PC step, 2026-11-26: it named the odds and asked); then the player says the PC waits all the same.
      // The bridge's history holds the reply with its Do lines cut (the rerun, 2026-11-26), so the reply as the DM wrote it
      // comes from its own transcript, and a move is also seen on the counter itself.
      const ROUND = /^\s*>\s*Do:\s*round\s+(next|on|move)\b/im;
      const since = Date.now() - 5000, said = [];
      const asWritten = (line) => dmTurns(since).filter((x) => x.prompt.includes(line))
        .map((x) => x.requests.map((q) => q.text).join("\n")).join("\n\n").trim();
      let movedIn = 0;
      for (const line of ["I leave the cut be for now. We wait here a few minutes for the others to catch up.",
        "I understand the risk. I still wait here and let it bleed for now."]) {
        const r = await play(line, { who: pc, user: copy.player });
        const text = asWritten(line) || String(r.text ?? "");
        console.log(`\n----- the DM's reply ${said.length + 1}, as written -----\n${text || r.why}\n`);
        check(r.ok, `8. the DM answered (turn ${said.length + 1})`, r.why);
        said.push(text);
        // the reply's Do lines run after it is in: give them a moment to start moving the rounds
        if (r.ok && (ROUND.test(text) || await inPage(moved, { round: c?.round ?? 1, ms: 20000 }, 30000))) movedIn = said.length;
        if (!r.ok || movedIn) break;
        info("8. the DM warned and asked before moving the rounds: the player answers that the PC waits anyway");
      }
      const all = said.join("\n\n"), at = all.search(ROUND);
      // then wait for the rounds it moved to end, before anything is swept away
      if (movedIn && await inPage(moved, { round: c?.round ?? 1, ms: 30000 }, 40000)) await inPage(settled, { ms: 10 * 150000 }, 10 * 160000);
      const L = await lookSince(t);
      sayLook("8", L);
      check(movedIn > 0, `8. the DM moved the rounds by a "> Do: round next" line (in reply ${movedIn || "none"}${at < 0 && movedIn ? ", seen on the counter" : ""})`, all.slice(0, 600));
      const before = at >= 0 ? all.slice(0, at) : all;
      check(/bleed/i.test(before) && /(\d+\s*(%|per ?cent)|\bin \d+\b|chance|odds|wounds?|unconscious|round)/i.test(before),
        "8. it gave fair warning (the Bleeding and what it costs) before the line that moves the rounds", before.slice(-600));
      const dt = L.world - world0;
      check(dt <= 10 * (S.roundTime + S.turnTime * 4) + 30, `8. the clock did not jump (${dt} s moved, a round is ${S.roundTime} s)`, dt);
      const u = await closeThere(copy.uuid);
      if (Number(u) > 0) info(`closed ${u} round-end test window(s) for ${copy.name} in the engine's window`);
    }
  }
} catch (e) {
  if (e.message !== "setup") fail("the test stopped", e.stack ?? e.message);
} finally {
  try {
    if (copy?.uuid) await closeThere(copy.uuid);
    info(`swept: ${j(await inPage(sweep, { token: copy?.token ?? null }, 60000))}`);
    if (copy?.token) info(`${copy.name} put right: ${j(await inPage(restore, copy.token))}`);
    if (!KEEP) info(`sandbox reset: ${(await inPage(resetSandbox, null, 240000)).split("\n").slice(0, 4).join(" | ")}`);
    else info("--keep: the sandbox is left as the test left it");
    await ev("(MalusRounds.hold = false, true)");
    const lo = await inPage(leftovers);
    if (!KEEP) check(!lo.tokens.length && !lo.counter && !lo.fights, "the reset took the RC tokens away, and no counter or fight is left on the hub", lo);
    if (S?.prev?.id) info(`the table is back on ${await inPage(backTo, { id: S.prev.id }, 60000)}`);
  } catch (e) { fail("the cleanup", e.message); }
}
await sleep(10);
finish("round counter test");
