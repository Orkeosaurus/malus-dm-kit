// Corruption (issue #92, brief project-files/briefs/corruption.md, "How to check it worked", checks 1 to 9): the real
// test in Foundry, for the PC step. Check 9's macro is ../sandbox/test-check.mjs, run beside it.
// Run from the clone's top folder with no player in the game, after the push is in, every GM window reloaded
// (reload-gm.mjs) and the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/corruption/test-corruption.mjs          all checks, then the clean-up and the sandbox reset
//   node dm-kit/build-test/corruption/test-corruption.mjs --keep   the same, without the reset at the end
// Needs: Foundry up with the Malus world and the test sandbox, the hidden Claude login (Edge, CDP 9333), the DM bridge,
// and the sandbox copy's player login without a password (that player is logged in from a brand-new headless Edge, as
// ../tests-by-code/ does: the "player's window").
// What it does, in the sandbox only, with no DM turn (the table's window keeps its lines: MalusCorruption.ask "quiet",
// and the test engine's, the fight engine's and the round end's): the set-up of ../fight-engine without a fight (the
// hub, one player's sandbox copy, a "Test Bandit" beside it, the other copies hidden), the copy's Corruption set to 0
// for the test and put back at the end. Check 7 casts one more Core "Human" as "zz Corruption Mutant" and gives its
// token (not the world's actor) a Corruption (Minor) trait: a test fixture, never a book's stat block; its token is
// taken off the hub at the end.
// Dice: the player's window rolls its own test, its d100 set by the test engine's forced die in that window
// (MalusTests.forced, used only by a PC step); the system writes the points itself, and the checks read what it wrote.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart, reloadClaude, campaign, install } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODDIR = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const E = await import(pathToFileURL(path.join(MODDIR, "corruption-engine.js")).href);
const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MODDIR, "corruption.js"), "utf8"))?.[1] ?? null;
const KEEP = process.argv.includes("--keep");
const BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9343;
const SOURCE = "the PC step";
const MUTANT = "zz Corruption Mutant";
const rx = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const j = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };

async function bridge(p, body) {
  const r = await fetch(BRIDGE + p, body === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
  return r.json();
}
async function waitFor(fn, ms = 15000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); }
  return v;
}
const dmState = async () => { const s = await bridge("/state?mode=tutorial&since=999999"); return { busy: !!s.busy, count: s.count }; };
const doLine = async (line) => String((await bridge("/do", { mode: "tutorial", lines: [line] }))?.results?.[0]?.result);

// ---------- 0. the table and the build ----------
const { prevScene } = await ready();
let here = await ev("globalThis.MalusCorruption?.build ?? null");
if (here !== BUILD) {
  info(`this login runs corruption build ${here ?? "none"}: reloading it`);
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  here = await ev("globalThis.MalusCorruption?.build ?? null");
}
await inPage(install);
check(here === BUILD, `0. this login runs ${BUILD}`, here);
if (here !== BUILD) finish();
const ask = (run, args = null) => ev(`MalusCorruption.ask(${JSON.stringify(run)}, ${JSON.stringify(args)})`, 60000);
const askT = (run, args = null) => ev(`MalusTests.ask(${JSON.stringify(run)}, ${JSON.stringify(args)})`, 30000);
const askF = (run, args = null) => ev(`MalusFight.ask(${JSON.stringify(run)}, ${JSON.stringify(args)})`, 30000);
let tw;
try { tw = await ask("state"); } catch (e) { tw = { error: e.message }; }
check(tw?.build === BUILD && tw.table === true, `0. the table's window (${tw?.user ?? "?"}) runs ${BUILD} (a Gamemaster window open since before the push needs reload-gm.mjs)`, tw);
if (tw?.build !== BUILD) finish();
const before = await campaign();
const corrOf = () => inPage(() => game.actors.filter((a) => a.type === "character" && !a.getFlag("world", "tutorialCopy"))
  .map((a) => [a.name, a.system?.status?.corruption?.value ?? null, a.getFlag("world", "corruptionTested") ?? null, a.getFlag("world", "mutationCard")?.stage ?? null]));
const corrBefore = await corrOf();
const owedBefore = (await askT("state")).owed;
const dm0 = await dmState();

const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc, FO = setup.foe, PCNAME = E.first(C.name);
info(`the copy: ${C.name} (token ${C.token}), played by ${C.player ?? "nobody"}; the NPC: ${FO.name} on ${setup.hub}`);
const quietAll = (on) => ev(`(async () => { MalusCorruption.quiet = ${on}; MalusTests.quiet = ${on}; if (globalThis.MalusRoundEnd) MalusRoundEnd.quiet = ${on};
  await MalusCorruption.ask("quiet", ${on}); await MalusTests.ask("quiet", ${on}); await MalusFight.ask("quiet", ${on}); return true; })()`, 30000);
await quietAll(true);
await ask("reset");

// ---------- the copy's sheet ----------
const sheet = () => inPage(({ id }) => { const a = game.actors.get(id); return { value: a.system.status.corruption.value, max: a.system.status.corruption.max,
  wpb: a.system.characteristics.wp.bonus, tb: a.system.characteristics.t.bonus, mark: a.getFlag("world", "corruptionTested") ?? null,
  due: a.getFlag("world", "corruptionDue") ?? null, card: a.getFlag("world", "mutationCard") ?? null }; }, C);
const was = await sheet();
const keepC = await inPage(({ id }) => { const a = game.actors.get(id); return { wounds: a.system.status.wounds.value, adv: a.system.status.advantage?.value ?? 0,
  items: a.items.map((i) => i.id), effects: a.effects.map((e) => e.id) }; }, C);
// the count set for a check, as the DM's own sheet edit would be: the system's limit check and our lines skip it
const setCorr = async (v) => { await inPage(async ({ id, v }) => { await game.actors.get(id).update({ "system.status.corruption.value": v }, { skipCorruption: true }); return true; }, { id: C.id, v }); await sleep(800); };
await setCorr(0);

// ---------- the DM's lines and the player's ----------
const cLines = async (t0) => (await ask("state")).lines.filter((l) => l.at >= t0).map((l) => l.text);
const tLines = async (t0) => (await askT("state")).lines.filter((l) => l.at >= t0).map((l) => l.text);
const groupsSince = async (t0) => (await ask("state")).groups.filter((g) => g.at >= t0);
const whisps = (t0) => inPage(({ t0 }) => game.messages.filter((m) => Number(m.timestamp) >= t0 && m.speaker?.alias === "Corruption")
  .map((m) => ({ text: String(m.content).replace(/<[^>]+>/g, "").trim(), to: m.whisper.map((u) => game.users.get(u)?.name ?? u) })), { t0 });
const myOwed = async (asker = null) => (await askT("state")).owed.filter((e) => e.actorId === C.id && (!asker || e.asker === asker));
// the complete line of the group given after t0 (the "so far" one starts "[Corruption so far")
const done = (t0, ms = 30000) => waitFor(async () => (await cLines(t0)).find((l) => l.startsWith("[Corruption, from the DM Helper: ")) ?? null, ms);
// a d100 for the copy's test that gives this SL against the target (no doubles, 6 to 95), or null when none can
function rollFor(sl, T) {
  const tens = Math.floor(T / 10) - sl;
  if (tens < 0 || tens > 9) return null;
  for (const u of [7, 3, 8, 2, 9, 1, 6, 4, 5, 0]) {
    const r = tens * 10 + u;
    if (u === tens || r < 6 || r > 95) continue;
    if (sl >= 0 ? r <= T : r > T) return r;
  }
  return null;
}

// ---------- the player's window (as ../tests-by-code) ----------
let child = null, dir = null, P = null;
const pv = (expr, ms = 30000) => evaluate(P, expr, ms);
const inPlayer = (fn, arg = null, ms = 60000) => pv(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
async function playerPage() {
  for (let i = 0; i < 60 && !P; i++) {
    try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); P = ps.find((x) => x.type === "page" && x.url.startsWith(`${FOUNDRY}/game`)) ?? null; } catch {}
    if (!P) await sleep(1000);
  }
  if (!P) throw new Error("the headless Edge has no game page");
  let ok = false;
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv("!!globalThis.game?.ready && !!globalThis.MalusCorruption && !!globalThis.MalusTests && !!globalThis.canvas?.ready", 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error("the player did not reach the game (with Corruption loaded) within 90 s");
  await sleep(5000);
}
async function openPlayer(name) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-corruption-test-"));
  child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1400,900", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore" });
  let join = null;
  for (let i = 0; i < 60 && !join; i++) {
    try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); join = ps.find((x) => x.type === "page" && x.url.startsWith(`${FOUNDRY}/join`)) ?? null; } catch {}
    if (!join) await sleep(1000);
  }
  if (!join) throw new Error("the headless Edge has no join page");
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
  await playerPage();
}
async function closePlayer() {
  try {
    const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const ws = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
  } catch {}
  try { child?.kill(); } catch {}
  child = null; P = null;
  await sleep(2500);
  try { if (dir) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
}
const testWindows = ({ id }) => [...(foundry.applications.instances?.values?.() ?? [])]
  .filter((a) => typeof a?.bypass === "function" && (!id || a.actor?.id === id))
  .map((a) => ({ actor: a.actor?.name ?? null, title: String(a.title ?? "").slice(0, 120), difficulty: a.fields?.difficulty ?? null }));
const dialogs = () => inPlayer(testWindows, C);
const closeDialogs = () => inPlayer(async ({ id }) => { let n = 0;
  for (const a of [...(foundry.applications.instances?.values?.() ?? [])]) if (typeof a?.bypass === "function" && a.actor?.id === id) { try { await a.close(); n++; } catch {} }
  return n; }, C);
// roll the newest test window whose title has these words, as its Roll button would; then close it if it is still
// listed (the first PC run, 2026-12-15: a window rolled this way stayed in the list until the actor next changed, and
// the next run rolled that old one instead of the new test)
const rollDialog = (words = "") => inPlayer(async ({ id, words }) => {
  const mine = [...(foundry.applications.instances?.values?.() ?? [])].filter((a) => typeof a?.bypass === "function" && a.actor?.id === id);
  const app = mine.filter((a) => String(a.title ?? "").includes(words)).at(-1) ?? mine.at(-1);
  if (!app) return "no window";
  let how = "submit";
  try { await app.constructor.submit.call(app, null); }
  catch (e) { try { app.element?.querySelector?.("button[type=submit], button[data-action=submit]")?.click(); } catch {} how = `button (submit threw: ${String(e?.message ?? e).slice(0, 80)})`; }
  await new Promise((r) => setTimeout(r, 1500));
  if (foundry.applications.instances?.get?.(app.id)) { try { await app.close(); how += ", window closed after"; } catch {} }
  return how;
}, { id: C.id, words });
const goldButtons = () => inPlayer(() => [...document.querySelectorAll(".mdm-preset button, .mdm-chat-preset button")]
  .filter((b) => !b.closest("[hidden]")).map((b) => b.textContent.trim()).filter((t) => /^Roll /.test(t)));
const pressGold = (words = "") => inPlayer(async ({ id, words }) => {
  const b = [...document.querySelectorAll(".mdm-preset button, .mdm-chat-preset button")].find((x) => !x.closest("[hidden]") && /^Roll /.test(x.textContent.trim()) && x.textContent.includes(words));
  if (b) { b.click(); return "clicked"; }
  const e = MalusTests.owedFor(game.actors.get(id))[0];
  if (!e) return "nothing owed here";
  MalusTests.openOwed(e.id);
  return "opened by the same call (the button is not drawn in this window)";
}, { id: C.id, words });
// the player's d100 for the next test rolled in their window (the engine's forced die: a PC step's only)
const forceHere = (roll) => inPlayer(({ roll }) => { MalusTests.forced = [{ roll }]; return MalusTests.forced.length; }, { roll });
const openWindow = () => waitFor(async () => { const d = await dialogs(); return d.length ? d : null; }, 20000);
// the copy's test, opened by the DM's line: rolled in the player's window with this d100; the group's line and result
async function rolled(line, roll, { close = false } = {}) {
  const left = await closeDialogs();
  if (left) info(`a test window left from before was closed first (${left})`);
  const t0 = Date.now() - 500;
  const said = await doLine(line);
  const dl = await openWindow();
  if (close) return { t0, said, dl };
  await forceHere(roll);
  const how = await rollDialog(`- Corruption (`);
  const text = await done(t0);
  const g = (await groupsSince(t0)).at(-1);
  const m = g?.members?.find((x) => x.actorId === C.id);
  const owedLeft = (await myOwed("corruption")).length;
  if (owedLeft) fail(`a Corruption test was left owed after the run of "${line}"`, await myOwed("corruption"));
  return { t0, said, dl, how, text, result: m?.result ?? null, gain: m?.gain ?? null };
}

let combatId = null, mutant = null;
try {
  // ---------- 1. the probe ----------
  const probe = await inPage(async ({ id }) => {
    const a = game.actors.get(id), s = a.itemTypes.skill.find((i) => i.name === "Endurance");
    let opts = null;
    try { const t = await a.setupSkill("Endurance", { skipDialog: true, corruption: "minor", fields: { difficulty: "challenging" } });
      opts = { corruption: t?.options?.corruption ?? t?.data?.preData?.options?.corruption ?? null, target: Number(t?.preData?.target ?? t?.data?.preData?.target ?? NaN) }; }
    catch (e) { opts = { error: String(e?.message ?? e).slice(0, 120) }; }
    let trait = null;
    try { const t = await game.wfrp4e.utility.findItem("Corruption", "trait"); trait = t ? { name: t.name, spec: t.system?.specification?.value ?? null, uuid: t.uuid ?? null } : null; } catch {}
    const g = CONFIG.Actor.dataModels?.character?.prototype?.checkCorruption;
    return { system: game.system.version, corruptionDialog: typeof a.corruptionDialog === "function", guarded: !!g?.malusGuard, opts,
      endurance: s ? Number(s.system?.total?.value) : Number(a.system.characteristics.t.value), hasSkill: !!s, trait,
      windowOf: MalusTests.windowOf(a)?.name ?? null };
  }, C, 60000);
  info(`1. probe: ${j(probe)}`);
  check(probe.guarded && tw.guarded, "1. the system's own limit check is guarded in this window and the table's", { here: probe.guarded, table: tw.guarded });
  check(probe.opts?.corruption === "minor", `1. a test set up with {corruption} carries it as the system's option (the system (${probe.system}) writes the points from it)`, probe.opts);
  check(was.max === was.wpb + was.tb, `1. the copy's limit is Willpower Bonus + Toughness Bonus (${was.wpb} + ${was.tb} = ${was.max})`, was);
  check(!!probe.trait, `1. the system has the Corruption creature trait (strength kept in: ${probe.trait?.spec === undefined ? "?" : "its specification"})`, probe.trait);
  const T = Number.isFinite(probe.opts?.target) ? probe.opts.target : probe.endurance;
  info(`1. the copy's Challenging Endurance target: ${T}`);
  if (!C.player) throw new Error("the sandbox copy has no player login");

  await openPlayer(C.player);
  info(`${C.player} is in the game from a headless Edge`);
  check((await pv("globalThis.MalusCorruption?.build ?? null")) === BUILD, `0. the player's window runs ${BUILD}`);
  check((await pv("!!CONFIG.Actor.dataModels?.character?.prototype?.checkCorruption?.malusGuard")) === true, "1. and the guard is on there too");
  const win = await inPage(({ id }) => MalusTests.windowOf(game.actors.get(id))?.name ?? null, C);
  check(win === C.player, `0. the copy's tests open in ${C.player}'s window (got ${win}): no test goes to a Gamemaster window`, win);
  if (win !== C.player) throw new Error("the copy is played from another window: stopped before any test opens there");
  const playerId = await ev(`game.users.getName(${JSON.stringify(C.player)})?.id ?? null`);

  // ---------- 2. everyone: a pass gives none, a fail +1; the grouped line; the private line ----------
  let r = await rolled(`> Do: corruption minor, endurance, everyone, ${SOURCE}`, rollFor(1, T) ?? 5);
  info(`2. the line's answer: ${r.said}`);
  check(new RegExp(`^ok: Corruption tests open for ${rx(PCNAME)} \\(owed until rolled\\); one line comes when the last has rolled$`).test(r.said),
    "2. everyone on the map: the copy alone (the hidden copies are not in the scene)", r.said);
  check(r.dl?.length === 1 && r.dl[0].difficulty === "challenging", "2. the test opened in the copy's player's window, Challenging", r.dl);
  check(r.result?.ok === true && r.gain === 0 && (await sheet()).value === 0, `2. a pass: none (${j(r.result)})`, { r, sheet: await sheet() });
  check(new RegExp(`^\\[Corruption, from the DM Helper: Minor, ${rx(SOURCE)} \\(Endurance\\): ${rx(PCNAME)} passed \\([+-]\\d+ SL\\), none\\. Code wrote the points`).test(r.text ?? ""),
    `2. the DM's one line: ${r.text}`, r.text);
  check(!(await tLines(r.t0)).some((l) => /^\[Owed test rolled/.test(l)), "2. the engine's own line was held back (the rule tells the DM)", await tLines(r.t0));
  check((await whisps(r.t0)).length === 0, "2. no change, no private line", await whisps(r.t0));

  const A = await inPage(({ id }) => { const a = game.actors.find((x) => x.type === "character" && x.getFlag("world", "tutorialCopy") && x.hasPlayerOwner && x.id !== id && MalusTests.playerAway(x));
    return a ? { id: a.id, name: a.name } : null; }, C);
  const named = A && E.first(A.name) !== PCNAME ? `${PCNAME} and ${E.first(A.name)}` : PCNAME;
  r = await rolled(`> Do: corruption minor, endurance, ${named}, ${SOURCE}`, rollFor(-1, T) ?? 96);
  info(`2. the line's answer: ${r.said}`);
  if (named !== PCNAME) check(new RegExp(`; ${rx(E.first(A.name))} is away: not tested;`).test(r.said), `2. ${A.name}, whose player is away, is named, not tested`, r.said);
  else info("2. no copy whose player is away: the away naming was not checked");
  let sh = await sheet();
  check(r.result?.ok === false && r.gain === 1 && sh.value === 1, `2. a fail: +1, written by the system (${j(r.result)}, sheet ${sh.value})`, { r, sh });
  check(new RegExp(`${rx(PCNAME)} failed \\(-\\d+ SL\\), \\+1, now 1 of ${was.max}\\.`).test(r.text ?? "") && (named === PCNAME || r.text.includes(`${E.first(A.name)} is away: not tested.`)),
    `2. the DM's one line: ${r.text}`, r.text);
  let w = await waitFor(async () => { const x = await whisps(r.t0); return x.length ? x : null; }, 10000);
  check(w?.length === 1 && w[0].text === E.privateLine({ value: 1, max: was.max }) && w[0].to.includes(C.player), `2. the player's private line: ${j(w)}`, w);
  const seen = await inPlayer(() => game.messages.filter((m) => m.speaker?.alias === "Corruption").slice(-1).map((m) => m.visible)[0] ?? null);
  check(seen === true, `2. and ${C.player}'s window shows it`, seen);

  // ---------- 3, 4. moderate, a bare pass (closed unrolled first); major, its four bands ----------
  await setCorr(0);
  r = await rolled(`> Do: corruption moderate, cool, ${PCNAME}, ${SOURCE}`, null, { close: true });
  check(r.dl?.length === 1, "4. the test opened", r.dl);
  check((await closeDialogs()) >= 1, "4. the player closed the window unrolled");
  await sleep(2500);
  let gold = await waitFor(async () => { const b = await goldButtons(); return b.length ? b : null; }, 8000);
  check((await myOwed("corruption")).length === 1 && gold?.length === 1 && /^Roll Cool, (Challenging \(\+0\), )?Corruption \(Moderate\): /.test(gold[0]),
    `4. still owed, the gold button: ${j(gold)}`, { owed: await myOwed(), gold });
  const coolT = await inPage(({ id }) => { const a = game.actors.get(id), s = a.itemTypes.skill.find((i) => i.name === "Cool"); return s ? Number(s.system?.total?.value) : Number(a.system.characteristics.wp.value); }, C);
  await forceHere(rollFor(0, coolT) ?? rollFor(1, coolT) ?? 5);
  info(`4. the gold button: ${await pressGold("Corruption (Moderate)")}`);
  check(!!(await openWindow()), "4. the button opens it again");
  info(`4. rolled: ${await rollDialog("Corruption (Moderate)")}`);
  let text = await done(r.t0);
  let g = (await groupsSince(r.t0)).at(-1), m = g?.members?.find((x) => x.actorId === C.id);
  sh = await sheet();
  check(!!m?.result && m.gain === E.pointsFor("moderate", m.result) && sh.value === m.gain, `3. moderate, ${m?.result?.ok ? "passed" : "failed"} ${m?.result?.sl} SL: +${m?.gain} (sheet ${sh.value})`, { m, sh });
  if (m?.result?.ok && m.result.sl < 2) check(m.gain === 1, "3. a bare pass of a Moderate source still gives 1", m);
  else info(`3. the forced die did not give a bare pass against ${coolT} (${j(m?.result)}): the bare-pass point was not checked`);
  check((await myOwed("corruption")).length === 0 && (await goldButtons()).length === 0, "4. rolled: no longer owed, the button gone", await myOwed());
  info(`3. the line: ${text}`);

  const bands = [[-1, 3], [0, 2], [2, 1], [4, 0]];
  const got = new Set();
  for (const [sl, want] of bands) {
    const roll = rollFor(sl, T);
    if (roll == null) { info(`3. major: SL ${sl} cannot be rolled against ${T}: the ${want} was not checked`); continue; }
    await setCorr(0);
    r = await rolled(`> Do: corruption major, endurance, ${PCNAME}, ${SOURCE}`, roll);
    sh = await sheet();
    const exp = r.result ? E.pointsFor("major", r.result) : null;
    check(r.result && r.gain === exp && sh.value === exp, `3. major, rolled ${roll}: ${r.result?.ok ? "passed" : "failed"} ${r.result?.sl} SL, +${r.gain} (sheet ${sh.value})`, { r, sh });
    if (r.result && exp === want) got.add(want);
    else info(`3. major: the die ${roll} gave ${j(r.result)} (a talent or modifier moved the SL): ${want} not seen from it`);
  }
  check(got.size >= 3, `3. major gave ${[...got].join(", ")} of 3, 2, 1 and 0`, [...got]);

  // ---------- 5. over the limit by the copy's own roll: the test for mutation, owed, a fail ----------
  await setCorr(was.max);
  r = await rolled(`> Do: corruption minor, endurance, ${PCNAME}, ${SOURCE}`, rollFor(-1, T) ?? 96);
  sh = await sheet();
  check(r.gain === 1 && sh.value === was.max + 1, `5. a fail at the limit: ${sh.value} of ${was.max}`, { r, sh });
  check(/over the limit, the test for mutation opens for their player\./.test(r.text ?? ""), `5. the DM's line says so: ${r.text}`, r.text);
  w = await waitFor(async () => { const x = await whisps(r.t0); return x.length ? x : null; }, 10000);
  check(w?.[0]?.text === E.privateLine({ value: was.max + 1, max: was.max }), `5. the private line: ${w?.[0]?.text}`, w);
  const mo = await waitFor(async () => { const o = await myOwed("corruption-mutate"); return o.length ? o : null; }, 20000);
  check(mo?.length === 1, "5. the test for mutation is owed", await myOwed());
  let dl = await openWindow();
  await sleep(3000);
  dl = await dialogs();
  check(dl.length === 1, `5. one test window in the player's window (the system's own was held off): ${j(dl)}`, dl);
  check((await ask("dialogs")).length === 0 && (await inPage(testWindows, { id: null })).length === 0, "5. none in the table's window or this one", { table: await ask("dialogs") });
  await closeDialogs(); await sleep(2500);
  gold = await waitFor(async () => { const b = await goldButtons(); return b.length ? b : null; }, 8000);
  check((await myOwed("corruption-mutate")).length === 1 && gold?.length === 1 && /Corruption over the limit/.test(gold[0]), `5. closed: still owed, the gold button: ${j(gold)}`, gold);
  const tm = Date.now() - 500;
  await forceHere(rollFor(-1, T) ?? 96);
  info(`5. the gold button: ${await pressGold("Corruption over the limit")}`);
  await openWindow();
  info(`5. rolled: ${await rollDialog("Corruption over the limit")}`);
  const mutLine = await waitFor(async () => (await tLines(tm)).find((l) => /Willpower Bonus \(\d+\) came off|Held off/.test(l)) ?? null, 30000);
  sh = await sheet();
  info(`5. the DM's line: ${mutLine}`);
  check(/Willpower Bonus \(\d+\) came off: Corruption now \d+ of \d+\. The mutation card went to their player/.test(mutLine ?? ""), "5. a fail: the line says what came off and that the card went up", mutLine);
  check(sh.value === was.max + 1 - was.wpb, `5. the system took the Willpower Bonus off (${sh.value} of ${sh.max})`, sh);
  const card = await waitFor(async () => { const s = await sheet(); return s.card ? s.card : null; }, 15000);
  check(!!card, `5. #82's mutation card went up (stage ${card?.stage})`, card);
  const chat = await inPage(({ t0 }) => game.messages.filter((x) => Number(x.timestamp) >= t0).map((x) => `${x.speaker?.alias ?? "?"}: ${String(x.content).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 100)}`), { t0: tm });
  info(`1. what a failed test for mutation left in chat: ${j(chat)}`);
  check((await myOwed()).length === 0, "5. nothing is owed after it", await myOwed());
  await inPage(async ({ id }) => { const a = game.actors.get(id); for (const k of ["mutationCard", "falling"]) if (a.getFlag("world", k)) await a.unsetFlag("world", k); return true; }, C);

  // ---------- 6. the DM's sheet line over the limit ----------
  await setCorr(was.max);
  let t0 = Date.now() - 500;
  let said = await doLine(`> Do: sheet ${PCNAME}, corruption +3`);
  info(`6. the line's answer: ${said}`);
  check(/^ok: .*Corruption is \d+ of \d+ \(their player was told privately\).*the test for mutation is open in their player's window/.test(said) && !/call a Challenging/.test(said),
    "6. the answer: open in the player's window, the DM not told to call it", said);
  dl = await openWindow();
  check(dl?.length === 1, "6. the test for mutation opened in the player's window", dl);
  check((await ask("dialogs")).length === 0 && (await inPage(testWindows, { id: null })).length === 0, "6. not in the table's (Gamemaster) window, nor this one", await ask("dialogs"));
  w = await waitFor(async () => { const x = await whisps(t0); return x.length ? x : null; }, 10000);
  check(w?.[0]?.text === E.privateLine({ value: was.max + 3, max: was.max }), `6. the private line: ${w?.[0]?.text}`, w);
  await closeDialogs();
  said = await doLine(`> Do: owed drop ${PCNAME}`);
  check(/^ok: dropped /.test(said) && (await myOwed()).length === 0, `6. > Do: owed drop ${PCNAME} -> ${said}`, said);
  await setCorr(0);

  // ---------- 7. a fight with a tainted creature ----------
  mutant = await inPage(async ({ ct, name }) => {
    const ft = window.__ft, hub = ft.hub(), s = hub.grid?.size ?? 100;
    let t = hub.tokens.find((x) => x.name === name);
    if (!t) {
      const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Human", as: name, at: "centre", hidden: true, side: "hostile" }] } }));
      for (let i = 0; i < 20 && !(t = hub.tokens.find((x) => x.name === name)); i++) await ft.sleep(250);
      if (!t) return { error: `the Scene Maker put no "${name}" on ${hub.name}: ${said}` };
    }
    // the trait on this token's own sheet (an unlinked token: the world's Human is not changed)
    if (!t.actor.items.some((i) => i.type === "trait" && /^corruption/i.test(i.name))) {
      let d = null;
      try { const f = await game.wfrp4e.utility.findItem("Corruption", "trait"); if (f) { d = f.toObject(); delete d._id; } } catch {}
      d ??= { name: "Corruption", type: "trait", img: "systems/wfrp4e/icons/blank.png", system: {} };
      d.system = { ...(d.system ?? {}), specification: { ...(d.system?.specification ?? {}), value: "Minor" } };
      await t.actor.createEmbeddedDocuments("Item", [d]);
    }
    const c = hub.tokens.get(ct), px = Math.round(c.x / s) * s, py = Math.round(c.y / s) * s;
    const taken = (x, y) => hub.tokens.some((o) => o.id !== t.id && o.x < x + s && o.x + (o.width ?? 1) * s > x && o.y < y + s && o.y + (o.height ?? 1) * s > y);
    const beside = () => { const a = hub.tokens.get(c.id), b = hub.tokens.get(t.id); return globalThis.MalusNPC?.inReach ? MalusNPC.inReach(a, b) : Math.hypot(a.x - b.x, a.y - b.y) <= s * 1.5; };
    let ok = false;
    for (const [dx, dy] of [[-1, 0], [0, -1], [0, 1], [1, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      const x = px + dx * s, y = py + dy * s;
      if (taken(x, y)) continue;
      await ft.place(t, x, y);
      await ft.sleep(1000);
      if ((ok = beside())) break;
    }
    await hub.tokens.get(t.id).update({ hidden: false });
    await ft.sleep(800);
    t = hub.tokens.get(t.id);
    const trait = t.actor.items.find((i) => i.type === "trait" && /^corruption/i.test(i.name));
    return { id: t.id, name: t.name, beside: ok || beside(), trait: trait ? { name: trait.name, spec: trait.system?.specification?.value ?? null } : null };
  }, { ct: await inPage(({ id }) => window.__ft.hub().tokens.find((t) => t.actorId === id)?.id ?? null, C), name: MUTANT }, 120000);
  info(`7. the tainted creature: ${j(mutant)}`);
  if (mutant?.error || !mutant?.beside) throw new Error(`7. set-up: ${mutant?.error ?? "no free square beside the copy"}`);
  check(/minor/i.test(mutant.trait?.spec ?? mutant.trait?.name ?? ""), `1, 7. the Corruption trait keeps its strength in its specification (${j(mutant.trait)})`, mutant.trait);
  const ctId = await inPage(({ id }) => window.__ft.hub().tokens.find((t) => t.actorId === id)?.id ?? null, C);
  combatId = await inPage(async ({ ids }) => {
    const hub = window.__ft.hub();
    const c = await Combat.create({ scene: hub.id, active: true, flags: { world: { fightTest: true } } });
    await c.createEmbeddedDocuments("Combatant", ids.map((id) => ({ tokenId: id, sceneId: hub.id, actorId: hub.tokens.get(id).actorId })));
    await c.rollAll(); await c.startCombat();
    return c.id;
  }, { ids: [ctId, FO.token, mutant.id] });
  const t7 = Date.now() - 500;
  const owed7 = (await askT("state")).owed.length;
  await askF("force", [{ roll: 4, hitloc: 50 }]);
  const at = await askF("attack", { line: `> Attack: ${MUTANT} on ${C.token}, free`, mode: "tutorial" }).catch((e) => ({ error: e.message }));
  info(`7. the free attack: ${j(at)}`);
  let h = null;
  for (let i = 0; i < 60; i++) {
    await sleep(1000);
    h = at?.messageId ? await inPage((aid) => window.__ft.handlerFor(aid), at.messageId) : null;
    if (h?.state === "pending" && h.results) await ev(`MalusFight.choose(${JSON.stringify(h.id)}, "take")`).catch(() => {});
    if (h && ["applied", "miss"].includes(h.state)) break;
  }
  const contact = await waitFor(async () => { const x = await inPage((id) => game.combats.get(id)?.getFlag("world", "malusContact") ?? null, combatId); return x?.length ? x : null; }, 15000);
  check(contact?.length === 1 && contact[0].a === mutant.id && contact[0].d === ctId, `7. the blow was kept on the fight (${h?.state})`, contact);
  const fightEnd = Date.now() - 500;
  await inPage(async (id) => { await game.combats.get(id)?.delete(); return true; }, combatId);
  combatId = null;
  const tl = await waitFor(async () => (await cLines(fightEnd)).find((l) => l.startsWith("[Fight's end, from the DM Helper: Tainted: ")) ?? null, 15000);
  info(`7. the DM's line: ${tl}`);
  check(new RegExp(`Tainted: ${rx(MUTANT)} \\(Corruption, Minor\\)\\.`).test(tl ?? "") && new RegExp(`${rx(PCNAME)} (was wounded by|traded melee blows with) ${rx(MUTANT)}`).test(tl ?? ""),
    "7. the fight's end names who had real contact", tl);
  check(/`> Do: corruption minor, endurance, /.test(tl ?? "") && /Nothing was started by code\./.test(tl ?? ""), "7. with the line to give, if the DM judges so; nothing started", tl);
  await sleep(3000);
  const sys = await inPage(({ t0 }) => game.messages.filter((x) => Number(x.timestamp) >= t0 && x.speaker?.alias === "End Combat - Corruption").length, { t0: fightEnd });
  check(sys === 0, "7. no \"End Combat - Corruption\" whisper stands", sys);
  const drops = [...(await ev("MalusCorruption.log")), ...(await ask("state")).log].filter((x) => x.at >= fightEnd && /dropped the system's/.test(x.what));
  info(`7. the system's whisper dropped: ${drops.length ? "yes" : "none came (the system posted none)"}`);
  // the blow itself calls one test, Cool for a hit while fleeing (#153): its window may still stand, its line names the mutant
  const ofIt = (x) => /Corruption/.test(String(x).replaceAll(MUTANT, "")), open7 = [...(await ask("dialogs")), ...(await dialogs())].map((d) => d.title);
  check((await askT("state")).owed.length === owed7 && !open7.some(ofIt), "7. no Corruption test started by itself", { owed: (await askT("state")).owed, open: open7 });
  check(!(await tLines(t7)).some(ofIt), "7. and no line of one came", await tLines(t7));
  await closeDialogs();

  // ---------- 8. an NPC named in the line ----------
  said = await doLine(`> Do: corruption minor, endurance, ${FO.name}, ${SOURCE}`);
  check(new RegExp(`^refused: ${rx(FO.name)} is not a player's character: NPC Corruption is not tracked`).test(said), `8. ${FO.name} is refused with the reason: ${said}`, said);

  const dm1 = await dmState();
  check(!dm1.busy && dm1.count === dm0.count, "none of this gave the sandbox DM a turn (its lines stayed in the table's window)", { dm0, dm1 });
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e?.message ?? e));
} finally {
  if (child) { await closePlayer(); info("the headless player browser is closed"); }
  if (combatId) await inPage(async (id) => { await game.combats.get(id)?.delete(); return true; }, combatId).catch(() => {});
  await askF("force", []).catch(() => {});
  const mine = await inPage(async ({ id }) => (await MalusTests.dropOwed({ actor: game.actors.get(id) })).length, C).catch(() => "?");
  info(`this test's owed entries dropped at the end: ${mine}`);
  // the copy as it was: its count (skipping the limit check), no marks, no card, its Wounds; what the blow added goes
  const back = await inPage(async ({ id, was, keep }) => {
    const a = game.actors.get(id);
    await a.update({ "system.status.corruption.value": was.value, "system.status.wounds.value": keep.wounds }, { skipCorruption: true });
    for (const k of ["corruptionTested", "corruptionDue", "mutationCard", "falling"]) if (a.getFlag("world", k) !== undefined) await a.unsetFlag("world", k);
    const items = a.items.filter((i) => !keep.items.includes(i.id)).map((i) => i.id);
    if (items.length) await a.deleteEmbeddedDocuments("Item", items);
    const fx = a.effects.filter((e) => !keep.effects.includes(e.id)).map((e) => e.id);
    if (fx.length) await a.deleteEmbeddedDocuments("ActiveEffect", fx);
    try { await a.setAdvantage?.(keep.adv); } catch {}
    const hub = window.__ft.hub(), gone = hub.tokens.filter((t) => t.name === "zz Corruption Mutant").map((t) => t.id);
    if (gone.length) await hub.deleteEmbeddedDocuments("Token", gone);
    return { value: a.system.status.corruption.value, items: items.length, effects: fx.length, tokens: gone.length };
  }, { id: C.id, was, keep: keepC }).catch((e) => String(e?.message ?? e));
  info(`the copy put back and the mutant's token taken off the hub: ${j(back)}`);
  await quietAll(false).catch(() => {});
  await ev("(MalusTests.forced = [], true)").catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}

// ---------- 9. nothing reached the campaign ----------
const after = await campaign();
check(j(after) === j(before), "9. the campaign's PCs are as they were (Wounds, Advantage, items)", { before, after });
const corrAfter = await corrOf();
check(j(corrAfter) === j(corrBefore), "9. and their Corruption, its marks and cards", { corrBefore, corrAfter });
const owedAfter = (await askT("state").catch(() => ({ owed: null }))).owed;
check(j(owedAfter?.map((e) => e.id)) === j(owedBefore.map((e) => e.id)), "9. the owed list is as it was before the test", owedAfter);
finish();
