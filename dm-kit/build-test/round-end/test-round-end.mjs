// The round end in fights (issue #75 Build 1, brief project-files/briefs/round-end.md, "Build 1, PC step"): checks 0
// to 9a, in the Malus world, on sandbox tokens and a sandbox copy only, with Dustin's Gamemaster window and the hidden
// Claude login both in (it says so when only one GM is in). Run world-setup.mjs and probe.mjs first; checks 10 and 11
// are fight-engine/play-fight.mjs --bleeding and fight-engine/test-fight.mjs.
// Everything runs in the hidden login, which is Foundry's active GM, so the pass runs here too: its lines stay in
// MalusRoundEnd.lines (quiet: nothing goes to the DM) and the engine's lines in the engine's window are quiet too.
// It casts Core "Human" tokens named "RE ..." on the sandbox hub with the Scene Maker, makes its own encounters
// (flag world.roundEndTest) and ends them, then runs the sandbox's own reset and goes back to the scene that was active.
//   E1 (checks 1 to 5): RE Stunned (Stunned 2), RE Fear (a real Fear), RE Cards (Bleeding 1, Poisoned 2, Ablaze 1, its
//      Poisoned test's dice set to 05), RE Down (0 Wounds, Bleeding 1): two rounds
//   E2 (check 6): RE Attacker on RE Defender through the engine, Prone given, two rounds for the round-end loss, a Wound
//   E3 (checks 7, 8): RE Deafened (Deafened given while no encounter is viewed), RE Bleeder (Bleeding 1), RE Reminder
//      (a bare "fear" status): two rounds
//   E4 (checks 9, 9a): a sandbox copy nobody plays from a window that is in, with Bleeding 1, Stunned 1, Poisoned 1
//   node dm-kit/build-test/round-end/test-round-end.mjs           (from the clone's top folder; no player in the game)
//   --keep        no sandbox reset at the end
//   --only 1,6    run only these encounters' checks (E1 = 1, E2 = 6, E3 = 7, E4 = 9); the cleanup always runs
// Prints PASS / FAIL / INFO / FACT lines; exits 1 when a check failed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { fact, info, fail, finish, inPage, ev, table, sleep, j, reloadClaude } from "../foundry-automation/lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator", "round-end.js"), "utf8"))?.[1] ?? null;

const pass = (what) => console.log(`PASS ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
const N = { stun: "RE Stunned", fear: "RE Fear", cards: "RE Cards", down: "RE Down", atk: "RE Attacker", def: "RE Defender",
  deaf: "RE Deafened", bleed: "RE Bleeder", remind: "RE Reminder" };
const argv = process.argv.slice(2);
const KEEP = argv.includes("--keep");
const onlyArg = argv.find((a) => a.startsWith("--only="))?.slice(7) ?? (argv.includes("--only") ? argv[argv.indexOf("--only") + 1] : null);
const ONLY = onlyArg ? new Set(String(onlyArg).split(",").map((x) => x.trim())) : null;
const want = (n) => !ONLY || ONLY.has(String(n));
const rx = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");   // a name as plain text in a RegExp

// ---------------------------------------------------------------- in the page
function install() {
  const rt = (window.__re = window.__re ?? { msgs: [], errors: [] });
  rt.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  rt.hub = () => game.scenes.find((s) => s.getFlag("world", "sandboxFixed") === "hub");
  rt.tok = (name) => rt.hub()?.tokens.find((t) => t.name === name) ?? null;
  // a token put on a spot, walls or not: Foundry 14 runs a plain change of x and y as a move that walls stop (fight-lib.mjs place)
  rt.place = async (t, x, y) => {
    const now = () => rt.hub().tokens.get(t.id), there = () => { const n = now(); return !!n && Math.hypot(n.x - x, n.y - y) <= 2; };
    try { await now().move([{ x, y }], { method: "api", autoRotate: false, showRuler: false, constrainOptions: { ignoreWalls: true, ignoreCost: true }, animate: false }); } catch {}
    if (!there()) { try { await now().update({ x, y }, { animate: false, teleport: true }); } catch {} }
    await rt.sleep(300);
    return there();
  };
  rt.strip = (h) => String(h ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  rt.since = (t) => rt.msgs.filter((m) => m.at >= t);
  rt.errSince = (t) => rt.errors.filter((e) => e.at >= t).map((e) => e.text);
  rt.apps = () => [...(foundry.applications.instances?.values?.() ?? []), ...Object.values(ui.windows ?? {})];
  rt.dialogs = () => rt.apps().filter((a) => typeof a?.bypass === "function")
    .map((a) => ({ title: String(a.title ?? a.options?.window?.title ?? "").slice(0, 80), who: a.actor?.token?.name ?? a.actor?.name ?? null }));
  rt.momentum = () => rt.apps().filter((a) => /momentum/i.test(String(a.title ?? a.options?.window?.title ?? a.data?.title ?? ""))).length;
  rt.snap = (name) => {
    const t = rt.tok(name), a = t?.actor;
    if (!a) return null;
    const conds = {};
    for (const e of a.effects) if (e.isCondition && e.conditionId) conds[e.conditionId] = Number.isFinite(e.conditionValue) ? e.conditionValue : true;
    return { name, uuid: a.uuid, wounds: Number(a.system?.status?.wounds?.value ?? 0), adv: Number(a.system?.status?.advantage?.value ?? 0), conds,
      fear: a.items.filter((i) => i.type === "extendedTest").map((i) => ({ name: i.name, sl: Number(i.system?.SL?.current ?? 0), target: Number(i.system?.SL?.target ?? 0) })) };
  };
  rt.ownerOf = (doc) => {
    const lib = globalThis.warhammer?.utility?.getActiveDocumentOwner;
    if (typeof lib === "function") { try { return lib(doc)?.name ?? null; } catch {} }
    return null;
  };
  if (!window.__reHooked) {
    window.__reHooked = true;
    Hooks.on("createChatMessage", (m) => {
      try {
        rt.msgs.push({ id: m.id, at: Date.now(), author: m.author?.name ?? null, alias: m.speaker?.alias ?? null, token: m.speaker?.token ?? null,
          type: m.type, whisper: (m.whisper ?? []).length, blind: !!m.blind, card: /data-action="conditionScript"/.test(m.content ?? ""),
          cond: /data-cond-id="([^"]+)"/.exec(m.content ?? "")?.[1] ?? null, cb: /data-combatant-id="([^"]+)"/.exec(m.content ?? "")?.[1] ?? null,
          text: rt.strip(m.content).slice(0, 140) });
      } catch {}
    });
    const push = (text) => { try { rt.errors.push({ at: Date.now(), text: String(text).slice(0, 300) }); } catch {} };
    window.addEventListener("error", (e) => push(e?.error?.stack ?? e?.message ?? e));
    window.addEventListener("unhandledrejection", (e) => push(`unhandled: ${e?.reason?.stack ?? e?.reason}`));
    const ce = console.error.bind(console);
    console.error = (...a) => { push(a.map((x) => x?.stack ?? (typeof x === "string" ? x : (() => { try { return JSON.stringify(x); } catch { return String(x); } })())).join(" ")); ce(...a); };
  }
  return true;
}

function who() {
  const R = globalThis.MalusRoundEnd;
  return { self: game.user.name, activeGM: game.users.activeGM?.name ?? null, gmsIn: game.users.contents.filter((u) => u.active && u.isGM).map((u) => u.name),
    firstGM: game.users.contents.find((u) => u.active && u.isGM)?.name ?? null, build: R?.build ?? null, fear: game.i18n.localize("CHAT.Fear") };
}

async function leftovers() {
  const hub = window.__re.hub();
  return { tokens: hub?.tokens.filter((t) => /^RE /.test(t.name)).map((t) => t.name) ?? [], combats: game.combats.filter((c) => c.getFlag("world", "roundEndTest")).length };
}

async function setup(names) {
  const rt = window.__re, hub = rt.hub();
  if (!hub) return { error: "no sandbox hub (the Sandbox setup build makes it)" };
  const prev = game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null;
  if (game.scenes.active?.id !== hub.id) {
    await hub.activate();
    for (let i = 0; i < 60 && !game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await rt.sleep(250);
    await rt.sleep(1500);
  }
  for (let i = 0; i < 80 && !(canvas.ready && canvas.scene?.id === hub.id); i++) await rt.sleep(250);
  const others = game.combats.filter((c) => c.scene?.id === hub.id && !c.getFlag("world", "roundEndTest") && (c.started || c.combatants.size));
  if (others.length) return { error: `an encounter is already on the tracker on ${hub.name}: end it there first, then run this again`, prev };
  for (const c of game.combats.filter((c) => c.getFlag("world", "roundEndTest"))) await c.delete();
  const cx = Math.round(hub.width / 2), y = Math.min(hub.height - 200, Math.round(hub.height / 2) + 300);
  for (const [i, n] of names.entries()) {
    let t = rt.tok(n);
    if (!t) {
      const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Human", as: n, at: "centre", hidden: false, side: "hostile" }] } }));
      for (let k = 0; k < 20 && !(t = rt.tok(n)); k++) await rt.sleep(250);
      if (!t) return { error: `the Scene Maker put no "${n}" on ${hub.name}: ${said.slice(0, 200)}`, prev };
    }
    await rt.place(t, cx - 600 + (i % 6) * 200, y - Math.floor(i / 6) * 200);
    await t.update({ hidden: false });
  }
  return { prev, hub: { id: hub.id, name: hub.name }, owners: names.map((n) => `${n}: ${rt.ownerOf(rt.tok(n).actor) ?? "?"}`) };
}

// an encounter of these tokens, in this order, started, viewed here
async function fight({ flag, names, extra = [] }) {
  const rt = window.__re, hub = rt.hub();
  const c = await Combat.create({ scene: hub.id, active: true, flags: { world: { roundEndTest: flag } } });
  const toks = [...names.map((n) => rt.tok(n)), ...extra.map((id) => hub.tokens.get(id))];
  const made = await c.createEmbeddedDocuments("Combatant", toks.map((t) => ({ tokenId: t.id, sceneId: hub.id, actorId: t.actorId })));
  for (const [i, cb] of made.entries()) await c.setInitiative(cb.id, 40 - i * 5);
  await MalusRoundEnd.view(c);
  await c.startCombat();
  await rt.sleep(2500);
  return { id: c.id, round: c.round, turns: c.turns.map((t) => t.name) };
}

// one round forward; then what followed: the losses by 10 s, the pass done, the round's line
async function round({ combatId, names, uuids = [] }) {
  const rt = window.__re, c = game.combats.get(combatId), R = MalusRoundEnd;
  const ended = c.round, m0 = Date.now(), lines0 = R.lines.length;
  await c.nextRound();
  await rt.sleep(10000);
  const at10 = names.map(rt.snap);
  let done = false;
  for (let i = 0; i < 160 && !done; i++) { done = R.passes().some((p) => p.combatId === combatId && p.round === ended && p.done); if (!done) await rt.sleep(500); }
  await rt.sleep(1500);
  const msgs = rt.since(m0).map((m) => ({ ...m, now: rt.strip(game.messages.get(m.id)?.content).slice(0, 160),
    button: /data-action="conditionScript"/.test(game.messages.get(m.id)?.content ?? "") }));
  const failed = (R.failed ?? []).filter((f) => f.at >= m0).map((f) => f.what);
  return { ended, done, seconds: Math.round((Date.now() - m0) / 1000), at10, after: names.map(rt.snap), msgs, errors: rt.errSince(m0), failed,
    dialogs: rt.dialogs(), momentum: rt.momentum(), lines: R.lines.slice(lines0).filter((l) => l.combatId === combatId).map((l) => ({ text: l.text, now: l.now })) };
}

async function endFight({ combatId }) {
  const c = game.combats.get(combatId);
  if (c) await c.delete();
  await window.__re.sleep(1500);
  return !game.combats.get(combatId);
}

// E1's set-up: Stunned 2, a real Fear (as the system's applyFear makes it, without its first dialog), the three cards,
// and a Bleeding token at 0 Wounds
async function setE1(N) {
  const rt = window.__re;
  const S = rt.tok(N.stun).actor, Fr = rt.tok(N.fear).actor, C = rt.tok(N.cards).actor, D = rt.tok(N.down).actor;
  await S.addCondition("stunned", 2);
  const fear = foundry.utils.duplicate(game.wfrp4e.config.systemItems.fear);
  fear.system.SL.target = 3;
  foundry.utils.setProperty(fear, "flags.wfrp4e.fearName", "Round-end test");
  await Fr.createEmbeddedDocuments("Item", [fear], { condition: true });
  await C.addCondition("bleeding", 1);
  await C.addCondition("poisoned", 2);
  await C.addCondition("ablaze", 1);
  await D.update({ "system.status.wounds.value": 0 });
  await D.addCondition("bleeding", 1);
  MalusRoundEnd.forced = [{ roll: 5 }];   // RE Cards' Poisoned test passes
  return [N.stun, N.fear, N.cards, N.down].map(rt.snap);
}

// check 6: the engine's attack, its Advantage; then Prone; then a fresh 2 for the round-end loss
async function attack(N) {
  const rt = window.__re, by = rt.tok(N.atk), at = rt.tok(N.def), t0 = Date.now();
  // side by side: a foe's melee attack from further off is refused (#197)
  const beside = await rt.place(at, by.x + rt.hub().grid.size, by.y);
  await MalusFight.ask("force", [{ roll: 5 }, { roll: 94 }]);   // the attacker hits, the defender fails
  const r = await MalusFight.attack(`> Attack: ${N.atk} on ${N.def}`, "tutorial");
  await rt.sleep(8000);
  const said = ((await MalusFight.ask("state"))?.lines ?? []).filter((l) => l.at >= t0).map((l) => String(l.text).slice(0, 200));
  return { r, beside, said, atk: rt.snap(N.atk), def: rt.snap(N.def) };
}
async function prone(N) {
  const rt = window.__re, a = rt.tok(N.atk).actor;
  const before = rt.snap(N.atk);
  await a.addCondition("prone");
  await rt.sleep(4000);
  return { before, after: rt.snap(N.atk) };
}
async function hurt(name) {
  const rt = window.__re, a = rt.tok(name).actor;
  const before = rt.snap(name);
  await a.update({ "system.status.wounds.value": Math.max(0, before.wounds - 1) });
  await rt.sleep(4000);
  return { before, after: rt.snap(name) };
}
async function setAdv({ name, n }) { const a = window.__re.tok(name).actor; await a.setAdvantage(n); await window.__re.sleep(1500); return window.__re.snap(name); }

// E3: Deafened given while this login views no encounter (bug 8), as the trial did
async function setE3(N) {
  const rt = window.__re;
  const T = rt.tok(N.deaf), own = Object.getOwnPropertyDescriptor(game, "combat");
  let hidden = false;
  try { Object.defineProperty(game, "combat", { value: null, configurable: true }); hidden = game.combat === null; } catch {}
  try { await T.actor.addCondition("deafened"); }
  finally { try { if (own) Object.defineProperty(game, "combat", own); else delete game.combat; } catch {} }
  await rt.tok(N.bleed).actor.addCondition("bleeding", 1);
  await rt.tok(N.remind).actor.createEmbeddedDocuments("ActiveEffect", [{ name: "Fear (bare status, round-end test)", img: "systems/wfrp4e/icons/conditions/fear.png",
    statuses: ["fear"], flags: { wfrp4e: { fearName: "Round-end test" } } }]);
  return { hidden, mark: T.actor.hasCondition("deafened")?.flags?.wfrp4e?.roundReceived ?? null };
}
const markOf = (name) => window.__re.tok(name)?.actor?.hasCondition("deafened")?.flags?.wfrp4e?.roundReceived ?? null;

// E4: a sandbox copy that nobody plays from a window that is in (MalusRoundEnd.windowOf answers null)
async function setE4() {
  const rt = window.__re, hub = rt.hub();
  const copies = game.actors.filter((a) => a.type === "character" && a.getFlag("world", "tutorialCopy"));
  const C = copies.find((a) => MalusRoundEnd.windowOf(a) === null);
  if (!C) return { error: `every sandbox copy is played from a window that is in (${copies.map((a) => `${a.name}: ${MalusRoundEnd.windowOf(a)}`).join(", ")})` };
  let ct = hub.tokens.find((t) => t.actorId === C.id);
  if (!ct) {
    const td = await C.getTokenDocument({ x: Math.round(hub.width / 2) - 300, y: Math.round(hub.height / 2), hidden: false }, { parent: hub });
    [ct] = await hub.createEmbeddedDocuments("Token", [td.toObject()]);
    await rt.sleep(1500);
  }
  const a = ct.actor;
  for (const [c, n] of [["bleeding", 1], ["stunned", 1], ["poisoned", 1]]) await a.addCondition(c, n);
  return { copy: C.name, token: ct.id, name: ct.name, uuid: a.uuid, before: { wounds: Number(a.system.status.wounds.value) } };
}
async function copySnap({ token }) {
  const t = window.__re.hub().tokens.get(token), a = t?.actor;
  const conds = {};
  for (const e of a?.effects ?? []) if (e.isCondition && e.conditionId) conds[e.conditionId] = Number.isFinite(e.conditionValue) ? e.conditionValue : true;
  return { wounds: Number(a?.system?.status?.wounds?.value ?? 0), conds };
}

async function closeHere() {
  let n = 0;
  for (const app of window.__re.apps()) {
    if (typeof app?.bypass === "function" && /^RE /.test(app.actor?.token?.name ?? app.actor?.name ?? "")) { try { app.options.resolveClose = true; await app.close(); app.resolve?.(); n++; } catch {} }
  }
  return n;
}
async function sweep() {
  for (const c of game.combats.filter((c) => c.getFlag("world", "roundEndTest"))) { try { await c.delete(); } catch {} }
  MalusRoundEnd.quiet = false;
  MalusRoundEnd.forced = [];
  if (globalThis.MalusRounds) MalusRounds.hold = false;
  try { await MalusFight.ask("quiet", false); } catch {}
  return { combats: game.combats.filter((c) => c.getFlag("world", "roundEndTest")).length };
}
async function resetSandbox() { return String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })); }
async function backTo({ id }) {
  const s = game.scenes.get(id);
  if (!s || game.scenes.active?.id === id) return game.scenes.active?.name ?? null;
  await s.activate();
  for (let i = 0; i < 60 && game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await new Promise((r) => setTimeout(r, 250));
  return game.scenes.active?.name ?? null;
}

// ---------------------------------------------------------------- reading a round
const cardsOf = (R, fearAlias) => ({ cards: R.msgs.filter((m) => m.card || /conditionScript/.test(m.text) || m.cond), reminders: R.msgs.filter((m) => m.alias === fearAlias) });
const lineOf = (R) => R.lines.map((l) => l.text).join(" ");
// "<name> rolled <title> (<roll> against <target>, <+N> SL, passed|failed)" in the round's line
function rolled(text, name) {
  const re = new RegExp(`${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^.]*?rolled ([^(;]+?) \\((\\d+) against (\\d+), ([+-]?\\d+) SL, (passed|failed)\\)`);
  const m = re.exec(text);
  return m ? { title: m[1].trim(), roll: Number(m[2]), target: Number(m[3]), sl: Number(m[4]), ok: m[5] === "passed" } : null;
}
// what one person lost to one Condition, from their sentence in the line ("RE Cards lost 1 Wound to Bleeding, 3 to Ablaze")
function lossOf(text, name, cond) {
  const i = text.indexOf(`${name} `);
  if (i < 0) return null;
  const said = text.slice(i).split(/\.\s/)[0];
  const m = new RegExp(`(\\d+) (?:Wounds? )?to ${cond}`, "i").exec(said);
  return m ? Number(m[1]) : null;
}
const sayRound = (id, R) => {
  fact(id, `round ${R.ended} ended; the pass done: ${R.done} (${R.seconds} s); dialogs here: ${R.dialogs.length}; Lose Momentum windows: ${R.momentum}`);
  fact(id, `chat: ${R.msgs.map((m) => `${m.author}${m.whisper ? " (whisper)" : ""}${m.card || m.cond ? ` [card ${m.cond}${m.button ? ", button" : ""}]` : ""}: ${m.now}`).slice(0, 12).join(" | ")}`);
  for (const l of R.lines) fact(id, `line${l.now ? " (at once)" : ""}: ${l.text}`);
  if (R.errors.length) fact(id, `errors here: ${R.errors.slice(0, 4).join(" || ")}`);
  if (R.failed?.length) fact(id, `round-end scripts that failed, caught so the round end went on: ${R.failed.slice(0, 4).join(" || ")}`);
};
const closeThere = async (uuid) => { try { return await ev(`MalusFight.ask("closeTests", ${JSON.stringify({ actorUuid: uuid })})`, 30000); } catch (e) { return `(${e.message})`; } };

// ---------------------------------------------------------------- the run
const s = await table();
info(`world ${s.world}; this login ${s.self}; GMs in: ${s.gms.join(", ")}; players in: none; active scene: ${s.active?.name ?? "none"}`);
try {
  const { backupWorld } = await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href);
  const b = backupWorld();
  info(`world backup ${b.path} (${b.files} files, a live copy)`);
} catch (e) { console.log(`FAIL no world backup, so the test does not start (${e.message})`); process.exit(1); }
await inPage(install);
let W = await inPage(who);
if (W.build !== BUILD) {   // the push came after this login's page loaded: it still runs the old module
  info(`this login runs round end ${W.build ?? "none"}: reloading it`);
  if (!(await reloadClaude())) { console.log("FAIL the hidden login did not come back after a reload"); process.exit(1); }
  await inPage(install);
  W = await inPage(who);
}
if (W.build !== BUILD) { console.log(`FAIL this login runs round end ${W.build ?? "none"}, not ${BUILD}`); process.exit(1); }
info(`round end ${W.build} here; game.users.activeGM = ${W.activeGM}; first GM in = ${W.firstGM}; GMs in: ${W.gmsIn.join(", ")}`);
if (W.activeGM !== W.self) { console.log(`FAIL Foundry's active GM is ${W.activeGM}, not this login: the pass runs there, so this script cannot read it`); process.exit(1); }
if (W.gmsIn.length < 2) info("only the hidden login is in: checks 2 and 8 speak for this window alone");
// the round counter (#75 Build 2) opens nothing by itself here while this runs: setUp hangs Conditions before it makes
// its encounters, and a counter it opened on the hub would stop the set-up. sweep() lets it go.
await ev("(MalusRoundEnd.quiet = true, MalusRoundEnd.lines = [], globalThis.MalusRounds && (MalusRounds.hold = true), true)");
try { await ev(`MalusFight.ask("quiet", true)`, 20000); } catch (e) { info(`the engine's window did not answer (${e.message}): check 6 will fail`); }

let S = null, copy = null;
try {
  const lo = await inPage(leftovers);
  if (lo.tokens.length || lo.combats) {
    info(`an earlier run left ${lo.tokens.join(", ") || "no tokens"} and ${lo.combats} encounter(s): the sandbox reset runs first`);
    info(`sandbox reset: ${(await inPage(resetSandbox, null, 240000)).split("\n").slice(0, 4).join(" | ")}`);
  }
  S = await inPage(setup, Object.values(N), 180000);
  if (S.error) { fail("setup", S.error); throw new Error("setup"); }
  info(`on ${S.hub.name}; owner-only scripts run in: ${S.owners.join("; ")}`);

  // ---------------- E1: checks 1 to 5
  if (want(1)) {
    const before = await inPage(setE1, N, 60000);
    fact("E1", `before: ${before.map((x) => `${x.name} W${x.wounds} ${j(x.conds)}${x.fear.length ? ` fear ${j(x.fear)}` : ""}`).join("; ")}`);
    const E1 = await inPage(fight, { flag: "E1", names: [N.stun, N.fear, N.cards, N.down] }, 60000);
    info(`E1: order ${E1.turns.join(", ")}`);
    const r1 = await inPage(round, { combatId: E1.id, names: [N.stun, N.fear, N.cards, N.down] }, 120000);
    sayRound("E1.r1", r1);
    const line = lineOf(r1), b = Object.fromEntries(before.map((x) => [x.name, x])), a10 = Object.fromEntries(r1.at10.map((x) => [x.name, x]));
    const a = Object.fromEntries(r1.after.map((x) => [x.name, x]));
    const k = cardsOf(r1, W.fear);
    // 1
    const cardsC = k.cards.filter((m) => ["bleeding", "poisoned", "ablaze"].includes(m.cond));
    const ablaze = lossOf(line, N.cards, "Ablaze"), bled = lossOf(line, N.cards, "Bleeding"), pois = lossOf(line, N.cards, "Poisoned");
    const lostC = b[N.cards].wounds - a10[N.cards].wounds;
    // a Condition's loss stacks with its level (Core p167, "Multiple Conditions": three Bleeding is 3 Wounds a round; the
    // system's Bleeding and Poisoned scripts take effect.conditionValue): RE Cards has Bleeding 1 and Poisoned 2
    const wb = Number(b[N.cards].conds.bleeding ?? 0), wp = Number(b[N.cards].conds.poisoned ?? 0);
    check(bled === wb && pois === wp && ablaze >= 1,
      `1. RE Cards lost ${wb} to Bleeding ${wb}, ${wp} to Poisoned ${wp} and Ablaze's own roll, nobody pressing anything`, { bled, pois, ablaze, line });
    check(lostC === wb + wp + ablaze, `1. those losses were on the sheet within 10 seconds (${b[N.cards].wounds} -> ${a10[N.cards].wounds})`, { lostC, ablaze });
    check(cardsC.length >= 3 && cardsC.every((m) => !m.button), `1. RE Cards' cards show the loss and have no button (${cardsC.length})`, cardsC.map((m) => m.now));
    // 2
    const st = rolled(line, N.stun);
    const sv0 = Number(b[N.stun].conds.stunned ?? 0), sv1 = Number(a[N.stun].conds.stunned ?? 0);
    const gmThere = await closeThere(b[N.stun].uuid);
    check(!r1.dialogs.length && Number(gmThere) === 0, "2. no test window is open in either GM window", { here: r1.dialogs, gm: gmThere });
    const stCard = r1.msgs.find((m) => m.alias === N.stun && /endurance/i.test(m.now));
    check(!!st && !!stCard && !stCard.whisper && !stCard.blind, "2. a public Endurance card for RE Stunned is in chat", { st, card: stCard });
    if (st) check(sv1 === (st.ok ? Math.max(0, sv0 - (1 + Math.max(0, st.sl))) : sv0), `2. Stunned ${sv0} -> ${sv1}, by the test (${st.ok ? `passed, ${st.sl} SL` : "failed"})`, { sv0, sv1, st });
    check(cardsC.length >= 3, "2. check 1's cards still came that round, after the Stunned token's test");
    // 3
    const ft = rolled(line, N.fear);
    const f0 = b[N.fear].fear[0], f1 = a[N.fear].fear[0];
    check(!!ft, "3. RE Fear's Cool Test was rolled at the round's end", line);
    // the system's Extended Test rule (test-wfrp4e.js handleExtendedTest): a pass adds its SL; a fail adds none, unless the
    // test's "failing decreases" is set (then it takes SL off, not below 0); a 0 SL may count as +1 or -1 by a setting
    if (ft && f0) {
      const gain = f1 ? f1.sl - f0.sl : null, add = Math.max(0, ft.sl);
      const ok = f1 ? (gain === add || gain === Math.max(ft.sl, -f0.sl) || (Math.abs(ft.sl) <= 1 && Math.abs(gain) <= 1)) : f0.sl + add >= f0.target;
      check(ok, `3. its SL went onto the Fear by the system's rule (${f0.sl} -> ${f1?.sl ?? "done"}, the test ${ft.sl} SL: a pass adds its SL, a fail none)`, { f0, f1, ft });
    }
    // 4
    const pt = rolled(line, N.cards);
    const pv0 = Number(b[N.cards].conds.poisoned ?? 0), pv1 = Number(a[N.cards].conds.poisoned ?? 0);
    check(!!pt && pt.roll === 5 && pt.ok, "4. RE Cards' Poisoned Endurance Test was rolled in the open at the dice set (05)", { pt, line });
    if (pt) check(pv1 === Math.max(0, pv0 - (1 + Math.max(0, pt.sl))), `4. Poisoned ${pv0} -> ${pv1}, 1 + SL (${pt.sl}) off`, { pv0, pv1 });
    if (pv1 === 0) check(a[N.cards].conds.fatigued === 1 && !b[N.cards].conds.fatigued, "4. Fatigued came by itself when the last Poisoned went, once", a[N.cards].conds);
    // 5
    const dt = rolled(line, N.down);
    const down = a[N.down].conds;
    check(!!dt, "5. RE Down's Up in Arms Endurance Test was answered by code (rolled as it stood)", line);
    if (dt) check(dt.ok ? !down.unconscious : !!down.unconscious, `5. RE Down is ${down.unconscious ? "" : "not "}Unconscious, as its test (${dt.ok ? "passed" : "failed"}) has it`, down);
    // round 2: the Fear again, and RE Down's death roll on its card if it is Unconscious
    const r2 = await inPage(round, { combatId: E1.id, names: [N.stun, N.fear, N.cards, N.down] }, 120000);
    sayRound("E1.r2", r2);
    const line2 = lineOf(r2), ft2 = rolled(line2, N.fear);
    check(!!ft2 || !a[N.fear].fear.length, "3. the Fear's test came again in round 2 (or the Fear was over)", line2);
    check(!r2.dialogs.length && Number(await closeThere(b[N.fear].uuid)) === 0, "3. no Fear window left in either GM window");
    // a death roll that clots its only Bleeding in round 1 leaves nothing to bleed in round 2 (the Build 2 PC step's
    // rerun, 2026-11-26: "blood clots a little and loses 1 Bleeding Condition (Rolled99)" on the round 1 card)
    const clot1 = (r1.msgs ?? []).find((m) => m.cond === "bleeding" && m.alias === N.down && /clots/i.test(m.now ?? ""));
    if (down.unconscious && !(Number(down.bleeding) > 0) && clot1) {
      check(!clot1.button, "5. RE Down's round 1 card was pressed, its death roll on it (a double: the blood clotted and its only Bleeding went, so no card in round 2)", clot1);
      fact("5", `RE Down's round 1 card: ${clot1.now}`);
    } else if (down.unconscious) {
      // the card speaks as the token (its speaker alias), and Up in Arms writes the death roll on it as "Bleeding Roll: N";
      // a double clots instead ("blood clots a little and loses 1 Bleeding Condition (Rolled66)", the Build 2 PC step)
      const dc = r2.msgs.find((m) => m.cond === "bleeding" && m.alias === N.down);
      check(!!dc && !dc.button && /Bleeding Roll|Rolled\s*\d+|clots|dies|dead/i.test(dc.now), "5. RE Down's next card was pressed, its death roll on it", dc ?? r2.msgs.map((m) => `${m.alias}: ${m.now}`));
      if (dc) fact("5", `RE Down's round 2 card: ${dc.now}`);
    }
    check(!r1.errors.length && !r2.errors.length, "1-5. no error in this login at either round end", [...r1.errors, ...r2.errors]);
    check(!r1.momentum && !r2.momentum, "0. no Lose Momentum window at a new round");
    await inPage(endFight, { combatId: E1.id });
  }

  // ---------------- E2: check 6
  if (want(6)) {
    const E2 = await inPage(fight, { flag: "E2", names: [N.atk, N.def] }, 60000);
    const at = await inPage(attack, N, 60000);
    fact("6", `the engine's attack: ${j(at.r)} ${j(at.said)}, side by side ${at.beside}; RE Attacker Advantage ${at.atk.adv}, RE Defender ${at.def.adv}, Wounds ${at.def.wounds}`);
    check(at.atk.adv === 1 && at.def.adv === 0, "6. one won Opposed Test gives the winner +1, not +2, and the loser 0", { atk: at.atk.adv, def: at.def.adv });
    const pr = await inPage(prone, N, 30000);
    check(pr.before.adv > 0 && pr.after.adv === 0 && !!pr.after.conds.prone, `6. Prone given in the fight: Advantage ${pr.before.adv} -> ${pr.after.adv}`, pr);
    // the round-end loss on RE Attacker: RE Defender is down after the hit (0 Wounds, Bleeding), so its round ends bring
    // Conditions and lost Wounds, which take all Advantage by themselves (the first PC step, 2026-11-26)
    const d0 = await inPage(setAdv, { name: N.atk, n: 2 });
    const q1 = await inPage(round, { combatId: E2.id, names: [N.atk, N.def] }, 120000);
    sayRound("E2.r1", q1);
    const d1 = q1.after.find((x) => x.name === N.atk);
    const q2 = await inPage(round, { combatId: E2.id, names: [N.atk, N.def] }, 120000);
    sayRound("E2.r2", q2);
    const d2 = q2.after.find((x) => x.name === N.atk);
    fact("6", `RE Attacker's Advantage: set ${d0.adv}; after the round it was gained in ${d1.adv}; after one more round ${d2.adv}; its Wounds ${d0.wounds} -> ${d1.wounds} -> ${d2.wounds}, Conditions ${j(d2.conds)}`);
    check(d1.adv === 2 && d2.adv === 1, "6. the round-end loss comes once (2, then 1 a round later)", { d1: d1.adv, d2: d2.adv });
    check(!q1.momentum && !q2.momentum, "0. no Lose Momentum window at a new round", { q1: q1.momentum, q2: q2.momentum });
    const hu = await inPage(hurt, N.atk, 30000);
    check(hu.before.adv > 0 && hu.after.adv === 0 && hu.after.wounds < hu.before.wounds,
      `6. a Wound lost in the fight: Advantage ${hu.before.adv} -> ${hu.after.adv} (Wounds ${hu.before.wounds} -> ${hu.after.wounds})`, hu);
    await inPage(endFight, { combatId: E2.id });
  }

  // ---------------- E3: checks 7, 8
  if (want(7)) {
    const e3 = await inPage(setE3, N, 60000);
    fact("7", `Deafened given while this login viewed no encounter: ${e3.hidden}; its round mark then: ${e3.mark}`);
    const E3 = await inPage(fight, { flag: "E3", names: [N.deaf, N.bleed, N.remind] }, 60000);
    const mark = await inPage(markOf, N.deaf);
    fact("7", `the round mark once the encounter started: ${mark}`);
    const r1 = await inPage(round, { combatId: E3.id, names: [N.deaf, N.bleed, N.remind] }, 120000);
    sayRound("E3.r1", r1);
    const r2 = await inPage(round, { combatId: E3.id, names: [N.deaf, N.bleed, N.remind] }, 120000);
    sayRound("E3.r2", r2);
    const dz1 = !!r1.after.find((x) => x.name === N.deaf).conds.deafened, dz2 = !!r2.after.find((x) => x.name === N.deaf).conds.deafened;
    check(!r1.errors.length && !r2.errors.length, "7. no error at either round end", [...r1.errors, ...r2.errors]);
    check(dz1 && !dz2, `7. Deafened comes off at the end of the fight's second round (after round 1: ${dz1 ? "on" : "off"}; after round 2: ${dz2 ? "on" : "off"})`);
    const bc = [r1, r2].map((r) => cardsOf(r, W.fear).cards.filter((m) => m.cond === "bleeding" && !m.button).length);
    check(bc.every((n) => n >= 1), `7. the token after it still got its Bleeding card each round (${bc.join(", ")})`);
    const rem = [r1, r2].map((r) => cardsOf(r, W.fear).reminders.length);
    check(rem.every((n) => n === 0), `8. no Fear reminder at either round end, with ${W.gmsIn.length} GM login(s) in (${rem.join(", ")})`);
    await inPage(endFight, { combatId: E3.id });
  }

  // ---------------- E4: checks 9, 9a
  if (want(9)) {
    copy = await inPage(setE4, null, 60000);
    if (copy.error) fail("9. a sandbox copy nobody plays", copy.error);
    else {
      fact("9", `${copy.copy} (token ${copy.name}): Wounds ${copy.before.wounds}, Bleeding 1, Stunned 1, Poisoned 1; nobody in plays it`);
      const E4 = await inPage(fight, { flag: "E4", names: [], extra: [copy.token] }, 60000);
      const r = await inPage(round, { combatId: E4.id, names: [] }, 120000);
      sayRound("E4.r1", r);
      const after = await inPage(copySnap, { token: copy.token });
      const line = lineOf(r);
      const card = r.msgs.find((m) => m.cond === "bleeding");
      check(after.wounds === copy.before.wounds - 1 - (r.msgs.some((m) => m.cond === "poisoned") ? 1 : 0) && !!card && !card.button,
        `9. its Bleeding card was pressed (Wounds ${copy.before.wounds} -> ${after.wounds})`, { after, card });
      const gm = await closeThere(copy.uuid);
      check(!r.dialogs.length && Number(gm) === 0, "9. its Stunned window was closed unrolled: none open in either GM window", { here: r.dialogs, gm });
      const nm = rx(copy.name);
      check(new RegExp(`Not rolled: .*${nm}'s [^(]*Stunned \\(no player of theirs is in the game\\)`).test(line), "9. the line says its Stunned test was not rolled, and why", line);
      check(new RegExp(`${nm}'s [^(]*Poisoned \\(no player of theirs is in the game\\)`).test(line), "9a. the line says no Poisoned test was rolled, and why", line);
      check(!r.msgs.some((m) => m.alias === copy.name && /endurance/i.test(m.now)), "9a. no Endurance test was rolled for it anywhere", r.msgs.filter((m) => m.alias === copy.name).map((m) => m.now));
      check(!new RegExp(`${nm} [^.]*rolled`).test(line), "9. code rolled none of its tests (Rule Zero)", line);
      await inPage(endFight, { combatId: E4.id });
    }
  }
} catch (e) {
  if (e.message !== "setup") fail("the test stopped", e.stack ?? e.message);
} finally {
  try {
    const left = await inPage(closeHere);
    if (left) info(`closed ${left} RE test window(s) left in this login`);
    for (const n of Object.values(N)) {
      const u = await inPage((n) => window.__re.tok(n)?.actor?.uuid ?? null, n);
      if (u) { const x = await closeThere(u); if (Number(x) > 0) info(`closed ${x} window(s) for ${n} in the engine's window`); }
    }
    if (copy?.uuid) await closeThere(copy.uuid);
    info(`swept: ${j(await inPage(sweep, null, 60000))}`);
    if (!KEEP) info(`sandbox reset: ${(await inPage(resetSandbox, null, 240000)).split("\n").slice(0, 4).join(" | ")}`);
    else info("--keep: the sandbox is left as the test left it");
    const lo = await inPage(leftovers);
    if (!KEEP) check(!lo.tokens.length && !lo.combats, "the reset took the RE tokens and encounters away", lo);
    if (S?.prev?.id) info(`the table is back on ${await inPage(backTo, { id: S.prev.id }, 60000)}`);
  } catch (e) { fail("the cleanup", e.message); }
}
await sleep(10);
finish("round-end test");
