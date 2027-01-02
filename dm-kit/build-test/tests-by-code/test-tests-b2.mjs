// Tests by code Build 2 (issue #90, brief project-files/briefs/tests-by-code.md, "Build 2, PC step", checks 1 to 8):
// Opposed Tests outside a fight, Extended Tests, the unseen roll and NPC rule windows, for real in Foundry. Check 8's
// macro is ../sandbox/test-check.mjs, run beside it.
// Run from the clone's top folder with no player in the game, after the push is in, every GM window reloaded
// (reload-gm.mjs) and the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/tests-by-code/test-tests-b2.mjs           all checks, then the sandbox reset
//   node dm-kit/build-test/tests-by-code/test-tests-b2.mjs --keep    the same, without the reset at the end
// Needs what ./test-tests.mjs needs: Foundry up with the Malus world and the test sandbox, the hidden Claude login (Edge,
// CDP 9333), the DM bridge, and the sandbox copy's player login without a password (logged in from a brand-new headless
// Edge: the "player's window").
// What it does, in the sandbox only, with no DM turn: the table's window keeps its lines (MalusTests.ask "quiet") and
// the player's window keeps its rolls (globalThis.MalusRollsDry, panel.js send). The DM's lines are fed to the player's
// panel as made-up replies (MalusOffers.feed), as ../roll-offers does; the player's side is rolled from the sheet with
// the line's settings and a forced die where the check needs one. Two sandbox NPCs are used: the "Test Bandit" of
// ../fight-engine beside the copy, and an effect put on it for the rule window (taken off again).
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart, reloadClaude, campaign, install } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MODULE, "tests.js"), "utf8"))?.[1] ?? null;
const E = await import(pathToFileURL(path.join(MODULE, "tests-engine.js")).href);
const KEEP = process.argv.includes("--keep");
const BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9340;
const POISON = "PC step venom";
const XNAME = "the PC step lock";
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
// a d100 that gives `sl` SL against `target` (no double, so no Critical or Fumble to muddle the check); null: none can
function dieFor(target, sl) {
  const k = Math.floor(target / 10) - sl;
  if (k < 0 || k > 9) return null;
  for (const d of [5, 4, 6, 3, 7, 2, 8, 1, 9, 0]) {
    const r = k * 10 + d;
    if (r < 1 || r > 100 || d === k) continue;
    if ((sl >= 0) !== (r <= target)) continue;
    return r;
  }
  return null;
}

// ---------- 0. the table and the build ----------
const { prevScene } = await ready();
let here = await ev("globalThis.MalusTests?.build ?? null");
if (here !== BUILD) {
  info(`this login runs tests build ${here ?? "none"}: reloading it`);
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  here = await ev("globalThis.MalusTests?.build ?? null");
}
await inPage(install);
check(here === BUILD, `0. this login runs the test engine ${BUILD}`, here);
if (here !== BUILD) finish();
const ask = (run, args = null) => ev(`MalusTests.ask(${JSON.stringify(run)}, ${JSON.stringify(args)})`, 30000);
let tw;
try { tw = await ask("state"); } catch (e) { tw = { error: e.message }; }
check(tw?.build === BUILD, `0. the table's window (${tw?.user ?? "?"}) runs ${BUILD} (a Gamemaster window open since before the push needs reload-gm.mjs)`, tw);
if (tw?.build !== BUILD) finish();
const before = await campaign();
const owedBefore = (await ask("state")).owed;

const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc, FO = setup.foe;
const PCNAME = C.name.replace(/\s*\(Tutorial\)$/i, "").split(/\s+/)[0];
info(`the copy: ${C.name}, played by ${C.player ?? "nobody"}; the NPC: ${FO.name} on ${setup.hub}`);
await ask("quiet", true);
await ask("forget");
await ev("(MalusTests.quiet = true, MalusTests.forced = [], true)");
const fortuneWas = await inPage(({ id }) => game.actors.get(id).system.status.fortune.value, C);
const helper = (args) => inPage(async (args) => String(await game.macros.getName("DM Helper").execute({ args })), { ...args, space: "sandbox" }, 60000);
const cardsSince = (t0) => inPage(({ t0 }) => game.messages.filter((m) => Number(m.timestamp) >= t0).map((m) => ({ id: m.id, whisper: m.whisper, blind: !!m.blind,
  token: m.speaker?.token ?? null, actor: m.speaker?.actor ?? null, alias: m.speaker?.alias ?? null, rolls: m.rolls?.length ?? 0, test: !!m.system?.test, t: Number(m.timestamp),
  hidden: !!m.flags?.["malus-narrator"]?.hiddenRoll, options: !!m.flags?.["malus-narrator"]?.optionsNote, text: String(m.flavor || m.content || "").replace(/<[^>]+>/g, " ").slice(0, 160) })), { t0 });
const claudeId = await ev("game.users.getName('Claude')?.id ?? null");
const tableRolls = async (src) => (await ask("state")).rolls.filter((r) => !src || r.src === src);
const lastTableRoll = async (src, after) => (await tableRolls(src)).filter((r) => r.at >= after).at(-1) ?? null;

// ---------- the player's window (as ./test-tests.mjs) ----------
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
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv("!!globalThis.game?.ready && !!globalThis.MalusTests && !!globalThis.MalusOffers && !!globalThis.canvas?.ready", 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error("the player did not reach the game (with the test engine and the panel loaded) within 90 s");
  await sleep(5000);
}
async function openPlayer(name) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-tests-b2-"));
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
// a DM reply as the player's panel would read it (no DM turn): its test lines become the player's gold buttons, in the
// panel's box or, when the window plays through chat, on the DM's story message (panel.js drawPending): both are read
const feed = async (text, want = null) => {
  const at = await inPlayer(({ text }) => { const at = Date.now(); globalThis.MalusOffers.feed({ role: "dm", text, t: at }); return at; }, { text });
  const buttons = (want && await waitFor(async () => { const b = await goldButtons(); return b.some((x) => want.test(x)) ? b : null; }, 5000)) || await goldButtons();
  return { at, buttons };
};
// the player's own roll of a skill from the sheet (the line's settings come with it, panel.js patchSetup), a forced die
const rollSkill = (skill, die = null) => inPlayer(async ({ id, skill, die }) => {
  const a = game.actors.get(id), ctx = { skipDialog: true, ...(die != null ? { malusForce: die } : {}) };
  const t = await a.setupSkill(skill, ctx);
  if (!t) return { error: "no test" };
  await t.roll();
  return { roll: t.result?.roll, target: t.result?.target, sl: Number(t.result?.SL), ok: !!t.succeeded, message: t.message?.id ?? t.context?.messageId ?? null };
}, { id: C.id, skill, die });
const drySent = () => inPlayer(() => globalThis.MalusRollsDry?.sent ?? []);
const dryClear = () => inPlayer(() => { globalThis.MalusRollsDry = { on: true, sent: [] }; return true; });
const goldButtons = () => inPlayer(() => [...document.querySelectorAll(".mdm-preset button, .mdm-chat-preset button")]
  .filter((b) => !b.closest("[hidden]")).map((b) => b.textContent.trim()));
const dialogsOf = (id) => inPlayer(({ id }) => [...(foundry.applications.instances?.values?.() ?? [])]
  .filter((a) => typeof a?.bypass === "function" && a.actor?.id === id).map((a) => ({ title: String(a.title ?? "").slice(0, 100), difficulty: a.fields?.difficulty ?? null })), { id });
const rollDialogOf = (id, die = null) => inPlayer(async ({ id, die }) => {
  const app = [...(foundry.applications.instances?.values?.() ?? [])].find((a) => typeof a?.bypass === "function" && a.actor?.id === id);
  if (!app) return "no window";
  try { await app.constructor.submit.call(app, null); return "submit"; }
  catch (e) { try { app.element?.querySelector?.("button[type=submit], button[data-action=submit]")?.click(); } catch {} return `button (submit threw: ${String(e?.message ?? e).slice(0, 80)})`; }
}, { id, die });
const look = ({ id }) => { const m = game.messages.get(id); return m ? { content: !!m.isContentVisible,
  drawn: [...document.querySelectorAll(`[data-message-id="${id}"]`)].some((e) => getComputedStyle(e).display !== "none"), whisper: m.whisper } : null; };

let effectId = null, combatId = null;
try {
  // ---------- 1. the probe ----------
  const probe = await inPage(() => {
    const W = game.wfrp4e ?? {}, schema = CONFIG.Item?.dataModels?.extendedTest?.schema?.fields ?? null;
    const keys = (o) => (o ? Object.keys(o) : null);
    return { system: game.system.version,
      opposed: { handler: typeof W.opposedHandler, OpposedHandler: typeof W.OpposedHandler, keys: Object.keys(W).filter((k) => /oppos/i.test(k)),
        rolls: Object.keys(W.rolls ?? {}).filter((k) => /oppos/i.test(k)) },
      extended: schema ? { top: keys(schema), SL: keys(schema.SL?.fields), test: keys(schema.test?.fields), difficulty: keys(schema.difficulty?.fields),
        completion: keys(schema.completion?.fields), failingDecreases: keys(schema.failingDecreases?.fields), negativePossible: keys(schema.negativePossible?.fields) } : null };
  });
  info(`1. probe: ${j(probe)}`);
  info(`1. the system's own Opposed Test outside a fight: ${probe.opposed.keys.length || probe.opposed.rolls.length ? `names ${j(probe.opposed)}; it needs a target or a message to start, so our comparison is used (the numbers are the same)` : "nothing to start by code: our comparison is used"}`);
  const want = { SL: ["current", "target"], test: ["value"], difficulty: ["value"], completion: ["value"], failingDecreases: ["value"], negativePossible: ["value"] };
  const miss = probe.extended ? Object.entries(want).flatMap(([k, v]) => v.filter((f) => !(probe.extended[k] ?? []).includes(f)).map((f) => `${k}.${f}`)) : ["the extendedTest item type"];
  check(!miss.length, "1. the Extended Test item has the fields the engine writes (SL.current, SL.target, test, difficulty, completion, failingDecreases, negativePossible)", miss);

  if (!C.player) throw new Error("the sandbox copy has no player login");
  await openPlayer(C.player);
  info(`${C.player} is in the game from a headless Edge`);
  check((await pv("globalThis.MalusTests?.build ?? null")) === BUILD, `the player's window runs ${BUILD}`);
  await dryClear();
  const targets = await inPlayer(({ id }) => { const a = game.actors.get(id); return { cool: MalusTests.testedValue(a, "Cool"), perception: MalusTests.testedValue(a, "Perception") }; }, C);
  const foeCool = await inPage(({ uuid }) => MalusTests.testedValue(fromUuidSync(uuid), "Cool") ?? MalusTests.testedValue(fromUuidSync(uuid), "Willpower"), FO);
  info(`targets: ${PCNAME}'s Cool ${targets.cool}, ${FO.name}'s Cool ${foeCool}`);
  const dm0 = await dmState();

  // ---------- 2. against an NPC's skill: the player's roll, the NPC's in the open, one turn with both and the outcome ----------
  let t0 = Date.now() - 500;
  let fed = await feed(`> Test for ${PCNAME}: Cool, Challenging, against ${FO.name}'s Cool`, new RegExp(`against ${FO.name}'s Cool`));
  check(fed.buttons.some((b) => new RegExp(`Cool.*against ${FO.name}'s Cool`).test(b)), `2. the player's gold button names what opposes it: ${j(fed.buttons)}`, fed.buttons);
  const dieA = dieFor(targets.cool, 0), dieB = dieFor(foeCool ?? 0, 0);
  if (dieB != null) await ask("force", [dieB]);
  const mine = await rollSkill("Cool", dieA);
  info(`2. ${PCNAME} rolled ${j(mine)} (forced ${dieA}); the other side forced ${dieB}`);
  let opp = await waitFor(() => lastTableRoll("opposed", t0), 15000);
  check(!!opp && new RegExp(`^${C.name.split(/\s+/)[0]}.* rolled .*\\n\\[Opposed Test, Core p\\. 153: code rolled ${FO.name}'s Cool`).test(opp.text),
    `2. the table's window sent one roll with both sides: ${opp?.text?.replace(/\n/g, " / ")}`, opp ?? (await tableRolls()));
  check(!!opp && /\(in the open\)/.test(opp.text) && /Tell the outcome; nobody rolls this again/.test(opp.text), "2. the other side was rolled in the open, and the line says who won", opp?.text);
  let cards = await cardsSince(t0);
  const foeCard = cards.find((m) => m.token === FO.token && m.test);
  check(!!foeCard && !foeCard.whisper?.length, `2. ${FO.name}'s card is public`, cards);
  const tie = /Equal SL/.test(opp?.text ?? "");
  if (mine?.sl === 0 && tie) check(/wins on the higher Cool|a stalemate/.test(opp.text), "2. a forced tie (0 SL each) goes to the higher Cool, or a stalemate when equal", opp.text);
  else info(`2. the forced dice gave no tie (the player's ${mine?.sl} SL; the line: ${opp?.text?.split("\n")[1]?.slice(0, 160)}): the tie-break is checked by the engine's unit tests only`);
  let sent = await drySent();
  check(!sent.some((s) => /rolled Cool/.test(s.text)), "2. the player's window sent no roll of its own (the table sent both)", sent);
  // a Fortune reroll: the other side's roll stands
  const msgId = mine?.message;
  if (msgId && (await inPlayer(({ id }) => game.actors.get(id).system.status.fortune.value, C)) > 0) {
    const t1 = Date.now() - 200;
    const had = new Set((await cardsSince(t0)).map((m) => m.id));   // the cards of the first roll, made a moment ago
    const rr = await inPlayer(async ({ id }) => { const m = game.messages.get(id); const t = m?.system?.test; if (!t) return "no test on the card"; await t.useFortune("reroll"); return "rerolled"; }, { id: msgId });
    const again = await waitFor(async () => { const r = await lastTableRoll("opposed", t1); return r && r.at > (opp?.at ?? 0) ? r : null; }, 15000);
    check(rr === "rerolled" && !!again && /A Fortune reroll of .*the other side's roll stands/.test(again.text), `2. a Fortune reroll meets the same roll of ${FO.name}'s: ${again?.text?.split("\n").slice(1).join(" ").slice(0, 200)}`, { rr, again });
    await sleep(1500);
    const newCards = (await cardsSince(t0)).filter((m) => !had.has(m.id));
    check(!newCards.some((m) => m.token === FO.token && m.test), `2. ${FO.name} was not rolled again`, newCards);
  } else info("2. no Fortune on the copy or no card id: the reroll was not checked");

  // hidden: the NPC's card is the Claude login's alone; the player's panel never shows its numbers
  t0 = Date.now() - 500;
  await feed(`> Test for ${PCNAME}: Cool, Challenging, against ${FO.name}'s Cool, hidden`);
  await rollSkill("Cool");
  opp = await waitFor(() => lastTableRoll("opposed", t0), 15000);
  check(!!opp && /\(hidden: the Claude login's alone/.test(opp.text), "2. hidden: the DM's line says the other side is hidden", opp?.text);
  cards = await cardsSince(t0);
  const hiddenCard = cards.find((m) => m.token === FO.token && m.test);
  check(!!hiddenCard && j(hiddenCard.whisper) === j([claudeId]) && hiddenCard.hidden, "2. hidden: the NPC's card is whispered to the Claude login alone", cards);
  const seen = hiddenCard ? await inPlayer(look, { id: hiddenCard.id }) : null;
  check(!seen || (!seen.drawn && !seen.content), "2. hidden: the player's window shows no card and no numbers", seen);
  const cut = await inPlayer(async ({ text }) => (await import("/modules/malus-narrator/private.js")).forViewer([{ role: "roll", text, t: 1 }], game.user)[0].text, { text: opp?.text ?? "" });
  check(!/Opposed Test|code rolled/.test(cut), `2. hidden: the panel's history shows the player only their own roll: "${cut}"`, cut);

  // ---------- 3. against a bare number ----------
  t0 = Date.now() - 500;
  await feed(`> Test for ${PCNAME}: Cool, against 45`);
  await ask("force", [50]);
  await rollSkill("Cool");
  opp = await waitFor(() => lastTableRoll("opposed", t0), 15000);
  check(!!opp && /code rolled a d100 against 45 for the other side: rolled 50, -1 SL, Failure/.test(opp.text), `3. against 45: a plain d100, SL right: ${opp?.text?.split("\n")[1]?.slice(0, 160)}`, opp?.text);
  cards = await cardsSince(t0);
  check(cards.some((m) => m.rolls === 1 && !m.test && !m.whisper?.length), "3. its die is a real, public roll", cards);

  // ---------- 4. PC against PC: the second side is owed to its player, the outcome when both rolled ----------
  // The line's first side is rolled in the Claude login for another copy (the panel's hook is the player's; the GM rolls
  // it the way a Gamemaster window would) and handed to the engine as the panel hands it; the copy whose player is in
  // gets the second side.
  const A = await inPage(({ id }) => { const a = game.actors.find((x) => x.type === "character" && x.getFlag("world", "tutorialCopy") && x.id !== id && x.hasPlayerOwner);
    return a ? { id: a.id, name: a.name } : null; }, C);
  if (!A) info("4. no second sandbox copy: PC against PC was not checked");
  else {
    t0 = Date.now() - 500;
    // the cards there before this step, by id: a card's own time is its window's clock, which this script's need not match (12-30:
    // the cards of steps 2 and 3 came back as "since" this step's start, and the check below read them as the player's side rolled)
    const had4 = new Set(await inPage(() => game.messages.map((m) => m.id)));
    const AN = A.name.split(/\s+/)[0];
    const first = await inPage(async ({ a, c, at }) => {
      const actor = game.actors.get(a.id);
      const t = await actor.setupSkill("Charm", { skipDialog: true });
      await t.roll();
      const text = `${actor.name.split(/\s+/)[0]} rolled Charm: ${t.result.roll} against ${t.result.target}, ${t.result.SL} SL`;
      const offer = { line: `> Test for ${actor.name.split(/\s+/)[0]}: Charm, against ${c}'s Cool`, at, against: { who: c, test: "Cool" }, difficulty: "challenging" };
      return { sl: Number(t.result.SL), state: await MalusTests.opposed(t, offer, { text, fields: { skill: "Charm" } }) };
    }, { a: A, c: PCNAME, at: Date.now() });
    opp = await waitFor(() => lastTableRoll("opposed", t0), 15000);
    check(first.state === "taken" && !!opp && new RegExp(`the other side is ${PCNAME}'s Cool, a player's to roll: it is owed in their window`).test(opp.text),
      `4. ${AN}'s side is in; ${PCNAME}'s is a player's to roll: ${opp?.text?.split("\n")[1]?.slice(0, 160)}`, { first, opp });
    const dl = await waitFor(async () => { const d = await dialogsOf(C.id); return d.length ? d : null; }, 15000);
    check(dl?.length === 1, `4. ${PCNAME}'s Cool opened in the player's window`, dl);
    const owedC = (await ask("state")).owed.filter((e) => e.actorId === C.id && e.asker === "opposed");
    check(owedC.length === 1 && /Opposed Test: against .*Charm/.test(owedC[0].why ?? ""), "4. it is an owed test (a gold button until rolled)", owedC);
    const since4 = await cardsSince(t0), new4 = since4.filter((m) => !had4.has(m.id));
    if (new4.length !== since4.length) info(`4. ${since4.length - new4.length} older card(s) carry a time after this step's start (the script's clock ${t0 + 500}, the table window's now ${await ev("Date.now()")}, this script's now ${Date.now()}; their times: ${since4.filter((m) => had4.has(m.id)).map((m) => m.t).join(", ")}): left out by id`);
    check(!new4.some((m) => m.actor === C.id && m.test), `4. code did not roll ${PCNAME}'s side`, new4);
    const t1 = Date.now();
    info(`4. the player rolls it: ${await rollDialogOf(C.id)}`);
    const out = await waitFor(async () => (await ask("state")).lines.find((l) => l.at >= t1 - 1000 && /Owed test rolled/.test(l.text) && /Opposed Test, Core p\. 153/.test(l.text)) ?? null, 20000);
    check(!!out && new RegExp(`${AN}'s Charm [+-]?\\d+ SL against ${PCNAME}'s Cool [+-]?\\d+ SL`).test(out.text), `4. the outcome came when both had rolled: ${out?.text?.slice(0, 240)}`, (await ask("state")).lines.slice(-3));
  }

  // ---------- 5. an Extended Test ----------
  await dryClear();
  t0 = Date.now() - 500;
  const xline = `> Test for ${PCNAME}: Cool, Challenging, extended 5, ${XNAME}`;
  fed = await feed(xline, /extended 5 SL/);
  check(fed.buttons.some((b) => /extended 5 SL/.test(b) && b.includes(XNAME)), `5. the line's button: ${j(fed.buttons)}`, fed.buttons);
  // the table's window puts it on the sheet as the reply comes in (panel.js putExtended): fed to this login's panel too
  await ev(`(globalThis.MalusOffers.feed({ role: "dm", text: ${JSON.stringify(xline)}, t: ${Date.now() / 1000} }), true)`);
  const onSheet = await waitFor(() => inPage(({ id, n }) => !!MalusTests.extendedFind(game.actors.get(id), n), { id: C.id, n: XNAME }), 8000);
  if (tw.user === "Claude") check(!!onSheet, "5. the table's window put the line's Extended Test on the sheet as the reply came in", onSheet);
  else info(`5. the table's window is ${tw.user}'s, not this login's: the line was not fed there, so the player's first roll makes the item (${onSheet ? "it is there" : "not there yet"})`);
  const T = targets.cool;
  const maxSL = Math.min(Math.floor(T / 10), 5);
  const plan = [];
  if (maxSL >= 2 && dieFor(T, -1) != null && dieFor(T, -3) != null) plan.push(2, -1, -3);
  for (let left = 5, guard = 0; guard < 8; guard++) {
    const cur = plan.reduce((n, sl) => Math.max(0, n + sl), 0);
    left = 5 - cur;
    if (left <= 0) break;
    plan.push(Math.min(left, Math.max(1, maxSL)));
  }
  info(`5. the plan (SL each roll, Cool ${T}): ${plan.join(", ")}`);
  let total = 0, rolled = 0, done = false;
  // roll 1 comes a moment after check 4's owed roll, as a player's next roll can: it must still reach the DM (run 1 lost it)
  for (const sl of plan) {
    const die = dieFor(T, sl);
    const sentBefore = (await drySent()).length;
    const r = await inPlayer(async ({ id, x, die }) => MalusTests.extendedRoll(game.actors.get(id), x, { roll: die }),
      { id: C.id, x: { name: XNAME, test: "Cool", target: 5, difficulty: "challenging" }, die });
    rolled++;
    const msg = await waitFor(async () => (await drySent()).slice(sentBefore).find((x) => x.src === "extended") ?? null, 15000);
    if (!msg) info(`5. roll ${rolled}: what the player's window sent instead: ${j((await drySent()).slice(sentBefore))}`);
    const got = /: ([+-]?\d+) SL, (?:(\d+) of 5\.|5 of 5: done)/.exec(msg?.text ?? "");
    const sl2 = got ? Number(got[1]) : null;
    if (sl2 != null && sl2 !== sl) info(`5. the forced die gave ${sl2} SL, not ${sl} (the system's own modifiers): the totals follow what was rolled`);
    const after = E.extendedAfter({ current: total, target: 5, sl: sl2 ?? sl, ok: (sl2 ?? sl) >= 0 && !/Failure/.test(msg?.text ?? "") });
    total = after.total; done = after.done;
    check(r === "rolled" && !!msg && (done ? /5 of 5: done, it is off the sheet\./.test(msg.text) : new RegExp(`Extended Test, Cool, ${XNAME}: [+-]?\\d+ SL, ${total} of 5\\.`).test(msg.text)),
      `5. roll ${rolled} (${sl2 ?? "?"} SL): ${msg?.text?.split("\n").at(-1)}`, { r, msg });
    if (rolled === 3 && plan[2] === -3) check(total === 0 && /, 0 of 5\./.test(msg?.text ?? ""), "5. a total below 0 reads 0", msg?.text);
    if (rolled === 1) {
      const item = await inPlayer(({ id, n }) => { const i = MalusTests.extendedFind(game.actors.get(id), n); return i ? { name: i.name, current: i.system.SL.current, target: i.system.SL.target, failingDecreases: i.system.failingDecreases.value } : null; }, { id: C.id, n: XNAME });
      check(!!item && item.target === 5 && item.failingDecreases === true, `5. the item is on the sheet: ${j(item)}`, item);
      const gold = await waitFor(async () => (await goldButtons()).find((b) => b.includes(XNAME) && / of 5$/.test(b)) ?? null, 8000);
      check(!!gold && new RegExp(`${total} of 5$`).test(gold), `5. the sheet's Extended Test is a gold button: "${gold}"`, await goldButtons());
    }
    if (done) break;
  }
  const gone = await inPlayer(({ id, n }) => !MalusTests.extendedFind(game.actors.get(id), n), { id: C.id, n: XNAME });
  check(done && gone, "5. at 5 of 5 the item is off the sheet", { done, gone });
  // a new one, then "> Do: extended drop"
  await inPlayer(async ({ id, x }) => MalusTests.extendedRoll(game.actors.get(id), x, {}), { id: C.id, x: { name: XNAME, test: "Cool", target: 5, difficulty: "challenging" } });
  await sleep(2000);
  const did = (await bridge("/do", { mode: "tutorial", lines: [`> Do: extended drop ${PCNAME}, ${XNAME}`] }))?.results?.[0]?.result;
  check(new RegExp(`^ok: dropped ${PCNAME}'s ${XNAME} \\(\\d+ of 5\\)`).test(String(did)), `5. > Do: extended drop -> ${did}`, did);
  check(await waitFor(() => inPlayer(({ id, n }) => !MalusTests.extendedFind(game.actors.get(id), n), { id: C.id, n: XNAME }), 8000), "5. and it is off the sheet");
  // the line's modifier reaches the roll: the system's setupExtendedTest sets its fields anew, panel.js puts it back (run 1)
  const XMOD = "the PC step bar";
  const modTarget = await inPlayer(async ({ id, n }) => {
    const a = game.actors.get(id), since = Date.now();
    await MalusTests.extendedRoll(a, { name: n, test: "Cool", target: 30, difficulty: "average", modifier: 20 }, { roll: 1 });
    await new Promise((r) => setTimeout(r, 2000));
    // speaker and time first: reading system.test rebuilds a test, and an old card whose actor is gone throws (run 2)
    const m = game.messages.contents.filter((x) => x.speaker?.actor === id && Number(x.timestamp) >= since).at(-1);
    try { return m?.system?.test?.result?.target ?? null; } catch (e) { return `error: ${e?.message ?? e}`; }
  }, { id: C.id, n: XMOD });
  check(Number(modTarget) === T + 40, `5. an Extended line's +20 counts on the roll (Average +20 and +20: ${T + 40}): ${modTarget}`, modTarget);
  await bridge("/do", { mode: "tutorial", lines: [`> Do: extended drop ${PCNAME}, ${XMOD}`] });

  // ---------- 6. the unseen roll ----------
  await sleep(4000);   // the spend note of check 5's last (unforced) roll lands first (options.js waits ~2.5 s)
  t0 = Date.now() - 500;
  const sent6 = (await drySent()).length;
  await ev("(MalusTests.forced = [{ roll: 97 }], true)");
  let said = await helper({ action: "notice", who: C.name, test: "Perception", difficulty: "hard", why: "the PC step", cost: false });
  check(new RegExp(`^Unseen Perception, the PC step \\(the Claude login's alone: no player saw a die\\): ${PCNAME} 97 against \\d+, [+-]?\\d+ SL, failed`).test(said), `6. notice: ${said.slice(0, 200)}`, said);
  await sleep(2500);
  cards = await cardsSince(t0);
  const unseen = cards.find((m) => m.actor === C.id && m.test);
  check(!!unseen && j(unseen.whisper) === j([claudeId]), "6. the card is whispered to the Claude login alone", cards);
  const seenU = unseen ? await inPlayer(look, { id: unseen.id }) : null;
  check(!seenU || (!seenU.drawn && !seenU.content), "6. the player's window shows nothing of it", seenU);
  check(!cards.some((m) => m.options && /Perception|97 against/.test(m.text)), "6. no spend reminder anywhere for the failed unseen roll", cards.filter((m) => m.options));
  sent = await drySent();
  check(!sent.slice(sent6).some((s) => /Perception/.test(s.text)), "6. no roll turn for the DM from any window", sent.slice(sent6));
  said = await helper({ action: "notice", who: C.name, test: "Endurance", cost: false });
  check(/^refused: "Endurance" is never rolled unseen/.test(said), `6. Endurance is refused: ${said}`, said);
  said = await helper({ action: "notice", who: C.name, test: "Perception", cost: true });
  check(/^refused: never for a test whose failing costs/.test(said), `6. cost: true is refused: ${said}`, said);
  said = await helper({ action: "notice", who: "everyone", test: "Perception", cost: false, why: "the PC step, everyone" });
  check(new RegExp(`^Unseen Perception, the PC step, everyone .*${PCNAME} \\d+ against`).test(said), `6. everyone on the players' map: ${said.slice(0, 200)}`, said);
  // the action log (log.js, the table GM's window) keeps it
  await sleep(8000);
  const logDir = path.join(process.env.LOCALAPPDATA ?? "", "FoundryVTT", "Data", "malus-log");
  let logged = null;
  try {
    const newest = fs.readdirSync(logDir).filter((f) => f.endsWith(".md")).map((f) => ({ f, t: fs.statSync(path.join(logDir, f)).mtimeMs })).sort((a, b) => b.t - a.t)[0];
    logged = newest ? fs.readFileSync(path.join(logDir, newest.f), "utf8").split("\n").filter((l) => /whisper to Claude/.test(l) && l.includes(PCNAME)).at(-1) ?? "" : null;
  } catch {}
  if (logged === null) info("6. no action log folder to read here");
  else check(!!logged, `6. the action log has it: ${logged?.slice(0, 160)}`, logged);

  // ---------- 7. NPC rule windows ----------
  effectId = await inPage(async ({ uuid, name }) => { const a = fromUuidSync(uuid); const [e] = await a.createEmbeddedDocuments("ActiveEffect", [{ name, img: "icons/svg/poison.svg" }]); return e?.id ?? null; }, { uuid: FO.uuid, name: POISON });
  check(!!effectId, `7. ${FO.name} has "${POISON}"`, effectId);
  t0 = Date.now() - 500;
  await inPage(({ uuid, name }) => { fromUuidSync(uuid).setupCharacteristic("t", { appendTitle: ` - ${name}` }).then((t) => t?.roll?.()).catch(() => {}); return true; }, { uuid: FO.uuid, name: POISON });
  const ruled = await waitFor(async () => (await cardsSince(t0)).find((m) => m.token === FO.token && m.test) ?? null, 15000);
  check(!!ruled && !ruled.whisper?.length, `7. a window a rule opened (its title names "${POISON}") was rolled as it stands, in the open`, await cardsSince(t0));
  const openNow = () => inPage(({ uuid }) => [...(foundry.applications.instances?.values?.() ?? [])].filter((a) => typeof a?.bypass === "function" && a.actor?.uuid === uuid).map((a) => a.title), FO);
  // a closing window stays on Foundry's list for its closing animation, about a second (magic #93 2a's PC step, 12-23)
  const shut = await waitFor(async () => (await openNow()).length === 0, 4000);
  check(!!shut, "7. no window is left open", await openNow());
  // the rule window's own card may fall in t0's margin (run 3): only a card that is new since then counts
  const hadCards = new Set((await cardsSince(t0)).map((m) => m.id));
  t0 = Date.now() - 500;
  await inPage(({ uuid }) => { fromUuidSync(uuid).setupCharacteristic("t", {}).catch(() => {}); return true; }, FO);
  await sleep(3000);
  const left = await openNow();
  const sheetCards = (await cardsSince(t0)).filter((m) => !hadCards.has(m.id) && m.token === FO.token && m.test);
  check(left.length === 1 && !sheetCards.length, "7. a window opened from the sheet (no effect in its title) is left alone", { left, cards: sheetCards });
  await inPage(async ({ uuid }) => { for (const a of [...(foundry.applications.instances?.values?.() ?? [])]) if (typeof a?.bypass === "function" && a.actor?.uuid === uuid) await a.close(); return true; }, FO);

  const dm1 = await dmState();
  check(!dm1.busy && dm1.count === dm0.count, "none of it gave the DM a turn", { dm0, dm1 });
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e?.message ?? e));
} finally {
  if (child) {
    try { await inPlayer(async ({ id, n }) => { const a = game.actors.get(id); const i = MalusTests.extendedFind(a, n); if (i) await a.deleteEmbeddedDocuments("Item", [i.id]); return true; }, { id: C.id, n: XNAME }); } catch {}
    await closePlayer();
    info("the headless player browser is closed");
  }
  if (effectId) await inPage(async ({ uuid, id }) => { await fromUuidSync(uuid)?.deleteEmbeddedDocuments("ActiveEffect", [id]); return true; }, { uuid: FO.uuid, id: effectId }).catch(() => {});
  if (combatId) await inPage(async (id) => { await game.combats.get(id)?.delete(); return true; }, combatId).catch(() => {});
  const since = ((await ask("state").catch(() => null))?.owed ?? []).filter((e) => e.actorId === C.id && !owedBefore.some((o) => o.id === e.id)).map((e) => e.id);
  const mine = await inPage(async (ids) => { let n = 0; for (const id of ids) n += (await MalusTests.dropOwed({ id })).length; return n; }, since).catch(() => "?");
  info(`this test's owed entries dropped at the end: ${mine}`);
  await inPage(async ({ id, v }) => { await game.actors.get(id).update({ "system.status.fortune.value": v }); return true; }, { id: C.id, v: fortuneWas }).catch(() => {});
  await ask("forget").catch(() => {});
  await ask("force", []).catch(() => {});
  await ask("quiet", false).catch(() => {});
  await ev("(MalusTests.quiet = false, MalusTests.forced = [], true)").catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}

// ---------- 8. nothing reached the campaign's PCs ----------
const after = await campaign();
check(j(after) === j(before), "8. the campaign's PCs are as they were (Wounds, Advantage, items)", { before, after });
const owedAfter = (await ask("state").catch(() => ({ owed: null }))).owed;
check(j(owedAfter?.map((e) => e.id)) === j(owedBefore.map((e) => e.id)), "8. the owed list is as it was before the test", owedAfter);
finish();
