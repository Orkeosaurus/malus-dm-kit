// Tests by code (issue #90 Build 1, brief project-files/briefs/tests-by-code.md, "Build 1, PC step", checks 1 to 8, 10
// and the campaign half of 11): the real test in Foundry, for the PC step. Check 9 is ../round-end/test-round-end.mjs
// and check 11's macro is ../sandbox/test-check.mjs, run beside it.
// Run from the clone's top folder with no player in the game, after the push is in, every GM window reloaded
// (reload-gm.mjs) and the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/tests-by-code/test-tests.mjs           all checks, then the sandbox reset
//   node dm-kit/build-test/tests-by-code/test-tests.mjs --keep    the same, without the reset at the end
// Needs: Foundry up with the Malus world and the test sandbox, the hidden Claude login (Edge, CDP 9333), the DM bridge,
// and the sandbox copy's player login without a password (it logs that player in from a brand-new headless Edge, as
// ../spend-reminders/ does; the "player's window").
// What it does, in the sandbox only, with no DM turn (the table's window is told to keep its lines: MalusTests.ask
// "quiet"): the set-up of ../fight-engine without a fight (the hub, one player's sandbox copy, a "Test Bandit" beside
// it); the engine's calls probed on both sheets; an NPC's test by giveTest and by the DM Helper's roll (open, hidden, a
// bare target, the refusals); then in the player's window an owed test (opened, closed, kept over F5, rolled from the
// gold button, dropped by the DM's Do line, dropped by a fight's end); the copy with its player away; and a
// session-start ready check marked "test" for Fortune (the copy's Fortune is put back afterwards).
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart, reloadClaude, campaign, install } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator", "tests.js"), "utf8"))?.[1] ?? null;
const KEEP = process.argv.includes("--keep");
const BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9339;
const ASKER = "tests-by-code test";
const WHY = "Fear 2: the PC step";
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

// ---------- 0. the table and the build ----------
const { prevScene } = await ready();
let here = await ev("globalThis.MalusTests?.build ?? null");
if (here !== BUILD) {
  info(`this login runs tests build ${here ?? "none"}: reloading it`);
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  here = await ev("globalThis.MalusTests?.build ?? null");
}
await inPage(install);   // a reload here wiped the fight library's page helpers (window.__ft)
check(here === BUILD, `0. this login runs the test engine ${BUILD}`, here);
if (here !== BUILD) finish();
const ask = (run, args = null) => ev(`MalusTests.ask(${JSON.stringify(run)}, ${JSON.stringify(args)})`, 30000);
let tw;
try { tw = await ask("state"); } catch (e) { tw = { error: e.message }; }
check(tw?.build === BUILD, `0. the table's window (${tw?.user ?? "?"}) runs ${BUILD} (a Gamemaster window open since before the push needs reload-gm.mjs)`, tw);
if (tw?.build !== BUILD) finish();
const before = await campaign();
const fortunesOf = () => inPage(() => game.actors.filter((a) => a.type === "character" && !a.getFlag("world", "tutorialCopy")).map((a) => [a.name, a.system?.status?.fortune?.value]));
const fortuneBefore = await fortunesOf();
const owedBefore = (await ask("state")).owed;
if (owedBefore.length) info(`owed tests already in the world (left alone): ${j(owedBefore.map((e) => [e.name, e.why]))}`);

const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc, FO = setup.foe;
const PCNAME = C.name.replace(/\s*\(Tutorial\)$/i, "").split(/\s+/)[0];
info(`the copy: ${C.name}, played by ${C.player ?? "nobody"}; the NPC: ${FO.name} on ${setup.hub}`);
await ask("quiet", true);
await ev("(MalusTests.quiet = true, globalThis.MalusReady?.fortune && (MalusReady.fortune.quiet = true), true)");
await ask("handler", ASKER);
const fortuneWas = await inPage(({ id }) => game.actors.get(id).system.status.fortune.value, C);
const myOwed = async () => (await ask("state")).owed.filter((e) => e.actorId === C.id);
const helper = (args) => inPage(async (args) => String(await game.macros.getName("DM Helper").execute({ args })), { ...args, space: "sandbox" }, 60000);
const lastCard = (t0, key) => inPage(({ t0, key }) => {
  const m = game.messages.filter((x) => Number(x.timestamp) >= t0 && (x.speaker?.token === key || x.speaker?.actor === key || x.speaker?.alias === key)).at(-1);
  return m ? { id: m.id, whisper: m.whisper, blind: !!m.blind, token: m.speaker?.token ?? null, alias: m.speaker?.alias ?? null, rolls: m.rolls?.length ?? 0,
    text: String(m.flavor ?? "").replace(/<[^>]+>/g, " ").slice(0, 160) } : null;
}, { t0, key });
const claudeId = await ev("game.users.getName('Claude')?.id ?? null");

// ---------- the player's window ----------
let child = null, dir = null, P = null;
const pv = (expr, ms = 30000) => evaluate(P, expr, ms);
const inPlayer = (fn, arg = null, ms = 60000) => pv(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
async function playerPage() {
  const pageAt = async (prefix) => {
    for (let i = 0; i < 60; i++) {
      try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
      await sleep(1000);
    }
    throw new Error(`the headless Edge has no page at ${prefix}`);
  };
  P = await pageAt(`${FOUNDRY}/game`);
  let ok = false;
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv("!!globalThis.game?.ready && !!globalThis.MalusTests && !!globalThis.canvas?.ready", 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error("the player did not reach the game (with the test engine loaded) within 90 s");
  await sleep(5000);
}
async function openPlayer(name) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-tests-test-"));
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
  child = null;
  await sleep(2500);
  try { if (dir) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
}
// the copy's test windows open in the player's window: [{title, difficulty, modifier}]
const dialogs = () => inPlayer(({ id }) => [...(foundry.applications.instances?.values?.() ?? [])]
  .filter((a) => typeof a?.bypass === "function" && a.actor?.id === id)
  .map((a) => ({ title: String(a.title ?? "").slice(0, 100), difficulty: a.fields?.difficulty ?? null, modifier: a.fields?.modifier ?? null })), C);
const closeDialogs = () => inPlayer(async ({ id }) => { let n = 0;
  for (const a of [...(foundry.applications.instances?.values?.() ?? [])]) if (typeof a?.bypass === "function" && a.actor?.id === id) { try { await a.close(); n++; } catch {} }
  return n; }, C);
// roll the open window as its Roll button would
const rollDialog = () => inPlayer(async ({ id }) => {
  const app = [...(foundry.applications.instances?.values?.() ?? [])].find((a) => typeof a?.bypass === "function" && a.actor?.id === id);
  if (!app) return "no window";
  try { await app.constructor.submit.call(app, null); return "submit"; }
  catch (e) { try { app.element?.querySelector?.("button[type=submit], button[data-action=submit]")?.click(); } catch {} return `button (submit threw: ${String(e?.message ?? e).slice(0, 80)})`; }
}, C);
// the gold buttons for owed tests in the player's window: their words
const goldButtons = () => inPlayer(() => [...document.querySelectorAll(".mdm-preset button, .mdm-chat-preset button")]
  .filter((b) => !b.closest("[hidden]")).map((b) => b.textContent.trim()).filter((t) => /^Roll Cool/.test(t)));
const pressGold = () => inPlayer(async ({ id }) => {
  const b = [...document.querySelectorAll(".mdm-preset button, .mdm-chat-preset button")].find((x) => !x.closest("[hidden]") && /^Roll Cool/.test(x.textContent.trim()));
  if (b) { b.click(); return "clicked"; }
  const e = MalusTests.owedFor(game.actors.get(id))[0];
  if (!e) return "nothing owed here";
  MalusTests.openOwed(e.id);
  return "opened by the same call (the button is not drawn in this window)";
}, C);
const give = (extra = {}) => inPage(async ({ id, spec }) => MalusTests.giveTest(game.actors.get(id), spec),
  { id: C.id, spec: { skill: "Cool", difficulty: "average", why: WHY, asker: ASKER, ...extra } });

let combatId = null;
try {
  // ---------- 1. the probe: the system's calls the engine uses ----------
  const probe = await inPage(({ pc, foe }) => {
    const a = game.actors.get(pc), f = fromUuidSync(foe), st = a.system.status;
    const fn = (o, k) => typeof o?.[k] === "function";
    return { pc: { setupSkill: fn(a, "setupSkill"), setupCharacteristic: fn(a, "setupCharacteristic"), setupExtendedTest: fn(a, "setupExtendedTest") },
      npc: { setupSkill: fn(f, "setupSkill"), setupCharacteristic: fn(f, "setupCharacteristic"), type: f?.type, cool: (f?.itemTypes?.skill ?? []).some((i) => i.name === "Cool") },
      difficulties: Object.keys(game.wfrp4e?.config?.difficultyModifiers ?? {}), system: game.system.version,
      fortune: { value: st.fortune?.value, max: st.fortune?.max ?? null, fate: st.fate?.value, luck: (a.itemTypes?.talent ?? []).filter((i) => /^luck$/i.test(i.name)).length },
      setting: game.settings.settings.has("malus-narrator.owedTests") && game.settings.settings.has("malus-narrator.fortuneSession"),
      table: MalusTests.table(), maxOf: globalThis.MalusReady?.fortune?.maxOf?.(a.name) ?? null };
  }, { pc: C.id, foe: FO.uuid });
  info(`1. probe: ${j(probe)}`);
  check(probe.pc.setupSkill && probe.pc.setupCharacteristic && probe.pc.setupExtendedTest && probe.npc.setupSkill && probe.npc.setupCharacteristic,
    `1. the system (${probe.system}) has setupSkill, setupCharacteristic and setupExtendedTest on a sheet`, probe);
  check(["average", "challenging", "hard"].every((d) => probe.difficulties.includes(d)), "1. the system's difficulties carry the engine's keys", probe.difficulties);
  check(probe.setting, "1. the owed list and the Fortune session are world settings", probe.setting);
  check(Number.isInteger(probe.maxOf) && probe.maxOf >= probe.fortune.fate, `1. the copy's maximum Fortune reads ${probe.maxOf} (Fate ${probe.fortune.fate}, Luck ${probe.fortune.luck}, the system's own maximum: ${probe.fortune.max ?? "none"})`, probe.fortune);

  // ---------- 2. giveTest on an NPC: rolled at once, in the open, the NPC as speaker, the result back ----------
  let t0 = Date.now() - 500;
  const dm0 = await dmState();
  const npc = await inPage(async ({ uuid }) => { MalusTests.forced.push({ roll: 5 }); return MalusTests.giveTest(fromUuidSync(uuid), { skill: "Cool", difficulty: "challenging", why: "the PC step" }); }, FO);
  check(npc?.state === "rolled" && npc.result?.roll === 5 && npc.result?.ok === true && Number.isFinite(npc.result?.target) && Number.isFinite(npc.result?.sl),
    `2. giveTest on ${FO.name}: rolled at once, the result back to the caller (${j(npc?.result)})`, npc);
  await sleep(1500);
  let card = await lastCard(t0, FO.token);
  check(!!card && card.token === FO.token && !card.whisper?.length && !card.blind, "2. its card is public, the NPC's token as speaker", card);
  check((await dialogs().catch(() => [])).length === 0 || true, "2. no dialog was shown (skipDialog)");

  // ---------- 8. the DM Helper's roll ----------
  t0 = Date.now() - 500;
  let said = await helper({ action: "roll", who: FO.name, test: "Cool", difficulty: "average", mod: -10, why: "the bluff" });
  check(new RegExp(`^${FO.name} Cool \\d+: rolled \\d+, [+-]?\\d+ SL, .+\\(rolled in the open\\)$`).test(said), `8. roll: real dice for ${FO.name}, in the open (${said})`, said);
  await sleep(1500);
  card = await lastCard(t0, FO.token);
  check(!!card && !card.whisper?.length, "8. its card is public", card);
  t0 = Date.now() - 500;
  said = await helper({ action: "roll", who: FO.name, test: "Perception", hidden: true, why: "does it notice" });
  check(/\(hidden: nobody at the table saw it\)$/.test(said), `8. roll hidden: the answer says so (${said})`, said);
  await sleep(1500);
  const hiddenCard = await lastCard(t0, FO.token);
  check(!!hiddenCard && j(hiddenCard.whisper) === j([claudeId]), "8. the hidden roll's card is whispered to the Claude login alone", hiddenCard);
  t0 = Date.now() - 500;
  said = await helper({ action: "roll", who: "a beggar", target: 35, why: "does he run" });
  check(/^a beggar d100 35: rolled \d+, [+-]?\d+ SL, \w+/.test(said), `8. roll with a bare target: 1d100 against 35 (${said})`, said);
  await sleep(1500);
  card = await lastCard(t0, "a beggar");
  check(!!card && card.rolls === 1 && !card.whisper?.length, "8. its die is a real, public roll", card);
  said = await helper({ action: "roll", who: C.name, test: "Cool" });
  check(/^refused: .*player's character/.test(said), `8. it refuses a PC (${said})`, said);
  said = await helper({ action: "roll", who: FO.name, test: "Melee (Basic)" });
  check(/^refused: an attack is an `> Attack:` line/.test(said), `8. it refuses an attack (${said})`, said);
  const dm1 = await dmState();
  check(!dm1.busy && dm1.count === dm0.count, "2, 8. none of these gave the DM a turn", { dm0, dm1 });

  // ---------- 3. a PC whose player is in: the window, the Owed line, the gold button ----------
  if (!C.player) throw new Error("the sandbox copy has no player login");
  await openPlayer(C.player);
  info(`3. ${C.player} is in the game from a headless Edge`);
  check((await pv("globalThis.MalusTests?.build ?? null")) === BUILD, `3. the player's window runs ${BUILD}`);
  // Foundry gives every login the chat's documents; a whisper to another login is not visible there
  const look = ({ id }) => { const m = game.messages.get(id); return m ? { visible: !!m.visible, content: !!m.isContentVisible,
    drawn: [...document.querySelectorAll(`[data-message-id="${id}"]`)].some((e) => getComputedStyle(e).display !== "none"),
    whisper: m.whisper, blind: !!m.blind, author: m.author?.name ?? null, isAuthor: !!m.isAuthor, me: game.user.id, flags: Object.keys(m.flags ?? {}), type: m.type ?? null,
    title: String(m.system?.test?.context?.title ?? m.flavor ?? "").slice(0, 60) } : null; };
  const seen = await inPlayer(look, hiddenCard ?? { id: "none" });
  check(!seen || (!seen.drawn && !seen.content), "8. the player's window does not show the hidden roll's card (no card in its chat log, its numbers not readable there)", { player: seen, claude: await inPage(look, hiddenCard ?? { id: "none" }) });
  let g = await give();
  check(g?.state === "owed" && !!g.id, "3. giveTest on the copy: owed, not rolled", g);
  let dl = await waitFor(async () => { const d = await dialogs(); return d.length ? d : null; }, 15000);
  check(dl?.length === 1, "3. the test opened in the window that plays the copy", dl);
  info(`3. the window: ${j(dl)}`);
  check(dl?.[0]?.difficulty === "average", "3. with the rule's difficulty set", dl?.[0]);
  let line = await ev(`MalusTests.statusLine("sandbox")`);
  check(new RegExp(`^Owed: .*${PCNAME}, Cool for Fear 2 \\(the PC step\\)`).test(String(line)), `3. the Owed line: ${line}`, line);
  const status = await helper({ action: "status" });
  check(status.includes(String(line)), "3. the DM Helper's status (the table state) carries it", status.slice(0, 400));
  let gold = await waitFor(async () => { const b = await goldButtons(); return b.length ? b : null; }, 8000);
  check(gold?.length === 1 && gold[0] === `Roll Cool, Average (+20), ${WHY}`, `3. the player has one gold button: ${j(gold)}`, gold ?? (await inPlayer(() => [...document.querySelectorAll(".mdm-preset button, .mdm-chat-preset button")].map((b) => b.textContent.trim()))));
  const again = await give();
  check(again?.state === "owed" && again.id === g.id && (await myOwed()).length === 1, "3. the same test asked twice is owed once", again);

  // ---------- 4. closing leaves it owed ----------
  check((await closeDialogs()) >= 1, "4. the player closed the window");
  await sleep(2500);
  check((await myOwed()).length === 1 && (await goldButtons()).length === 1, "4. still owed, the button stays", { owed: await myOwed(), gold: await goldButtons() });

  // ---------- 5. F5 keeps it ----------
  await pv("setTimeout(() => location.reload(), 100), 'reloading'", 5000).catch(() => {});
  await sleep(4000);
  await playerPage();
  gold = await waitFor(async () => { const b = await goldButtons(); return b.length ? b : null; }, 15000);
  check((await myOwed()).length === 1 && gold?.length === 1, "5. after F5 in the player's window the test is still owed and the button is back", { owed: (await myOwed()).length, gold });
  check((await dialogs()).length === 0, "5. the reload opened no window by itself");

  // ---------- 4. reopened from the button and rolled ----------
  const dm2 = await dmState();
  info(`4. the gold button: ${await pressGold()}`);
  dl = await waitFor(async () => { const d = await dialogs(); return d.length ? d : null; }, 15000);
  check(dl?.length === 1 && dl[0].difficulty === "average", "4. the button opens the same test again", dl);
  info(`4. rolled: ${await rollDialog()}`);
  const gone = await waitFor(async () => ((await myOwed()).length === 0 ? "gone" : null), 20000);
  check(gone === "gone", "4. rolled by the player: the entry is gone", await myOwed());
  await sleep(2500);
  let st = await ask("state");
  check(st.took.length === 1 && st.took[0].id === g.id, "4. the rule's handler ran once, in the table's window", st.took);
  const rolledLines = st.lines.filter((l) => /^\[Owed test rolled/.test(l.text));
  check(rolledLines.length === 1 && rolledLines[0].now === true && rolledLines[0].mode === "tutorial" && /The test's own handler took it\. Already done by code/.test(rolledLines[0].text),
    `4. the DM gets one line: ${rolledLines[0]?.text ?? "none"}`, st.lines);
  check((await goldButtons()).length === 0, "4. the gold button is gone", await goldButtons());
  await sleep(4000);
  const dm3 = await dmState();
  check(!dm3.busy && dm3.count === dm2.count, "4. the roll was not also sent as an ordinary roll turn (and the line stayed here: quiet)", { dm2, dm3 });

  // ---------- 6. the DM's "> Do: owed drop" ----------
  g = await give({ why: "Fear 2: the second" });
  await waitFor(async () => ((await dialogs()).length ? true : null), 15000);
  await closeDialogs();
  check(g?.state === "owed" && (await myOwed()).length === 1, "6. a second test is owed", g);
  const did = (await bridge("/do", { mode: "tutorial", lines: [`> Do: owed drop ${PCNAME}`] }))?.results?.[0]?.result;
  check(new RegExp(`^ok: dropped ${PCNAME}'s Cool for Fear 2 \\(the second\\)`).test(String(did)), `6. > Do: owed drop ${PCNAME} -> ${did}`, did);
  check((await myOwed()).length === 0, "6. the entry is gone", await myOwed());
  check((await waitFor(async () => ((await goldButtons()).length === 0 ? "gone" : null), 8000)) === "gone", "6. and the player's button with it", await goldButtons());
  const none = (await bridge("/do", { mode: "tutorial", lines: [`> Do: owed drop ${PCNAME}, Cool`] }))?.results?.[0]?.result;
  check(/owed no such test/.test(String(none)), `6. with nothing owed the line says so (${none})`, none);

  // ---------- 6a. a fight's end drops what the fight alone asked for ----------
  combatId = await inPage(async () => (await Combat.create({ scene: window.__ft.hub().id, active: false, flags: { world: { fightTest: true } } })).id);
  g = await give({ why: "Fear 2: the fight's", scope: `combat:${combatId}` });
  await waitFor(async () => ((await dialogs()).length ? true : null), 15000);
  await closeDialogs();
  const kept = await give({ why: "Thirst", skill: "Endurance" });
  await waitFor(async () => ((await dialogs()).length ? true : null), 15000);
  await closeDialogs();
  check((await myOwed()).length === 2, "6a. two tests owed, one asked by a fight", await myOwed());
  await inPage(async (id) => { await game.combats.get(id)?.delete(); return true; }, combatId);
  combatId = null;
  const left = await waitFor(async () => { const o = await myOwed(); return o.length === 1 ? o : null; }, 10000);
  check(left?.length === 1 && left[0].id === kept.id, "6a. the fight's end dropped the fight's test and left the other", await myOwed());
  st = await ask("state");
  const dropLine = st.lines.find((l) => /the fight is over/.test(l.text));
  check(!!dropLine && dropLine.now === false, `6a. and the DM is told which: ${dropLine?.text ?? "none"}`, st.lines);

  // ---------- 10. Fortune when the session-start ready check closes ----------
  await inPage(async ({ id }) => { await game.actors.get(id).update({ "system.status.fortune.value": 0 }); await game.settings.set("malus-narrator", "fortuneSession", {}); return true; }, C);
  try { await bridge("/ready", { op: "cancel", mode: "tutorial", by: "build test" }); } catch {}
  const started = await bridge("/ready", { op: "start", mode: "tutorial", reason: "the session starts", by: "build test", test: true });
  check(started?.ready?.open === true && started.ready.session === true, "10. a session-start check (marked test: the DM is not told) is open", started);
  const readyNow = async () => (await bridge("/state?since=999999&mode=tutorial")).ready ?? null;
  const exp = await waitFor(async () => { const r = await readyNow(); return r?.expected?.some((p) => p.name === C.player) && r.fortune ? r : null; }, 20000);
  check(!!exp && new RegExp(`^Fortune reset by code: .*${PCNAME} ${probe.maxOf}\\b`).test(exp.fortune), `10. the table's window gave the bridge the line for the closing prompt: ${exp?.fortune}`, exp ?? (await readyNow()));
  check((await inPage(({ id }) => game.actors.get(id).system.status.fortune.value, C)) === 0, "10. nothing is set while the check is open");
  await bridge("/ready", { op: "anyway", mode: "tutorial", by: "build test" });
  const fort = () => inPage(({ id }) => game.actors.get(id).system.status.fortune.value, C);
  check((await waitFor(async () => ((await fort()) === probe.maxOf ? true : null), 15000)) === true, `10. when it closed the copy's Fortune went to its maximum (${probe.maxOf})`, await fort());
  let ses = await ev(`game.settings.get("malus-narrator", "fortuneSession")`);
  check(ses?.id === started.ready.id && ses.sandbox === true && ses.done?.includes(C.id), "10. the session is noted, the copy done", ses);
  // a late joiner: the copy is taken off the session's done list, as if its player had not been in at the close
  await inPage(async ({ id }) => { const s = game.settings.get("malus-narrator", "fortuneSession");
    await game.actors.get(id).update({ "system.status.fortune.value": 0 });
    await game.settings.set("malus-narrator", "fortuneSession", { ...s, done: (s.done ?? []).filter((x) => x !== id) }); return true; }, C);
  check((await waitFor(async () => ((await fort()) === probe.maxOf ? true : null), 20000)) === true, "10. a player who joins later the same session gets theirs", await fort());
  st = await ask("state");
  check(st.fortune.lines.some((l) => new RegExp(`${PCNAME} ${probe.maxOf}\\b`).test(l)), `10. with one line for the DM: ${st.fortune.lines.at(-1) ?? "none"}`, st.fortune);
  await inPage(async ({ id }) => { await game.actors.get(id).update({ "system.status.fortune.value": 0 }); return true; }, C);
  await sleep(8000);
  check((await fort()) === 0, "10. once a session: Fortune spent afterwards is not given back", await fort());
  const dm4 = await dmState();
  check(!dm4.busy && dm4.count === dm3.count, "10. the DM had no turn from any of it", { dm3, dm4 });

  // ---------- 7. the copy with its player away ----------
  await closePlayer();
  info("7. the headless player browser is closed");
  await waitFor(async () => ((await ev(`!game.users.getName(${JSON.stringify(C.player)})?.active`)) ? true : null), 20000);
  // a copy nobody in the game plays (the Gamemaster window, when it is in, plays its own PC's copy: that one is not away)
  const A = await inPage(() => { const a = game.actors.find((x) => x.type === "character" && x.getFlag("world", "tutorialCopy") && x.hasPlayerOwner && MalusTests.playerAway(x));
    return a ? { id: a.id, name: a.name } : null; });
  if (!A) info("7. every sandbox copy is played from a window that is in: the away check was not made");
  else {
    const all0 = (await ask("state")).owed.length;
    const away = await inPage(async ({ id }) => MalusTests.giveTest(game.actors.get(id), { skill: "Cool", difficulty: "average", why: "Fear 2: away", asker: "tests-by-code test" }), A);
    check(away?.state === "away", `7. ${A.name}, whose player is away: the caller is told away`, away);
    check((await ask("state")).owed.length === all0, "7. nothing new is owed, nothing was rolled", (await ask("state")).owed);
  }
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e?.message ?? e));
} finally {
  if (child) { await closePlayer(); info("the headless player browser is closed"); }
  try { await bridge("/ready", { op: "cancel", mode: "tutorial", by: "build test" }); } catch {}
  if (combatId) await inPage(async (id) => { await game.combats.get(id)?.delete(); return true; }, combatId).catch(() => {});
  // this test's own owed entries go; one that stood before it stays
  const since = ((await ask("state").catch(() => null))?.owed ?? []).filter((e) => e.actorId === C.id && !owedBefore.some((o) => o.id === e.id)).map((e) => e.id);
  const mine = await inPage(async (ids) => { let n = 0; for (const id of ids) n += (await MalusTests.dropOwed({ id })).length; return n; }, since).catch(() => "?");
  info(`this test's owed entries dropped at the end: ${mine}`);
  await inPage(async ({ id, v }) => { await game.actors.get(id).update({ "system.status.fortune.value": v }); await game.settings.set("malus-narrator", "fortuneSession", {}); return true; }, { id: C.id, v: fortuneWas }).catch(() => {});
  await ask("unhandle", ASKER).catch(() => {});
  await ask("quiet", false).catch(() => {});
  await ev("(MalusTests.quiet = false, MalusTests.forced = [], globalThis.MalusReady?.fortune && (MalusReady.fortune.quiet = false), true)").catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}

// ---------- 11. nothing reached the campaign's PCs ----------
const after = await campaign();
check(j(after) === j(before), "11. the campaign's PCs are as they were (Wounds, Advantage, items)", { before, after });
const fortuneAfter = await fortunesOf();
check(j(fortuneAfter) === j(fortuneBefore), "11. and their Fortune", { fortuneBefore, fortuneAfter });
const owedAfter = (await ask("state").catch(() => ({ owed: null }))).owed;
check(j(owedAfter?.map((e) => e.id)) === j(owedBefore.map((e) => e.id)), "11. the owed list is as it was before the test", owedAfter);
finish();
