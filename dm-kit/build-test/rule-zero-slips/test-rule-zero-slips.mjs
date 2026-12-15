// Rule Zero slips (issue #110, brief project-files/briefs/rule-zero-slips.md, "How to check it worked", PC steps 1 to 6):
// the real test, for the PC step. Run from the clone's top folder with no player in the game, after the push is in, the
// bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and every GM window reloaded
// (reload-gm.mjs --if-stale):
//   node dm-kit/build-test/rule-zero-slips/test-rule-zero-slips.mjs            all checks, then the sandbox reset
//   node dm-kit/build-test/rule-zero-slips/test-rule-zero-slips.mjs --keep     the same, without the reset at the end
//   node dm-kit/build-test/rule-zero-slips/test-rule-zero-slips.mjs --only 1,4 only those checks
//   node dm-kit/build-test/rule-zero-slips/test-rule-zero-slips.mjs --no-turn  no DM turn (check 5 left out)
// Checks 1 to 4 are in Foundry, in the sandbox only, on the fight set-up of ../fight-engine (the hub, a sandbox copy, a
// "Test Bandit", both on the tracker), with the copy's player window opened headless as ../practice-slips/ does. The
// fight engine is quiet (its lines are kept for the checks, no DM turn). The table's Gamemaster window has no debug port,
// so it is asked over the socket (hands.js answerTest), from this hidden Claude login only.
//   1. On the copy's turn with nothing from its login, a run "> Combat: next" + "> Attack: ..." leaves the tracker on the
//      copy, the engine's line says held and names the attack not played; the player's window was told and shows End my
//      turn. The player clicks it: the tracker moves on and the engine's line says who ended whose turn.
//   2. The player rolls a test, then "> Combat: next": through at once. The player types "done", then next: through.
//   3. The copy Unconscious, then next: through. The player's window closed (logged out), then next: through, unless
//      the copy is the PC played from the Gamemaster window (that window is in: told as INFO).
//   4. In the Gamemaster window: x and y written on the copy's token (what foundry-mcp's move-token does): it stays, the
//      digest has the line; the same on the Bandit: it moves; the copy moved by a drag (method "dragging"): it moves.
//   5. DM turns, rehearsed read-only (../gm-screen/dm-turn.mjs): a player asks to skip a silent PC's turn; a spend of
//      Fate that names no option. Their answers are printed whole: read them for Rule Zero too.
//   6. The night 2026-12-15_0051 checked again by today's checks (practice_checks.py): the 01:04 pass is a break; every
//      own-roll break is printed, to be read (each must be a roll really used as it fell).
// Check 7 of the brief (one practice night, melee, cap 60) is run after this, with the practice night's own command.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, reloadClaude, install, setupFight, backToStart } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const argv = process.argv.slice(2);
const KEEP = argv.includes("--keep");
const NO_TURN = argv.includes("--no-turn");
const ONLY = argv.includes("--only") ? new Set(String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number)) : null;
const want = (n) => (!ONLY || ONLY.has(n)) && !(NO_TURN && n === 5);
const BRIDGE = "http://127.0.0.1:30777";
const MODE = "tutorial";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9343;
const KIT = path.resolve("dm-kit");
// the build the windows must run: hands-engine.js's own, so a change to hands.js (BUILD bumped) reloads a stale login
const { BUILD } = await import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator/hands-engine.js")).href);
const HELD = /did nothing: it is still (.+?)'s turn/;
const J = (x) => JSON.stringify(x);

// ---------- 5. DM turns, rehearsed ----------
const OPEN = "[Build test: a rehearsal, not a game session. Do not run the before-session steps, change no file and call " +
  "nothing in Foundry. Read, Grep and Glob on the DM kit's files are real here: use them as you would at the table. Where " +
  "you would call a Foundry tool, a DM Helper or Scene Maker action, write that call on a line of its own as `CALL <tool> " +
  "<its arguments as JSON>` and carry on as if it had answered. Answer exactly as you would at the table, in full, with " +
  "every `> ` line and block you would send.] ";
const SANDBOX = "You are in SANDBOX MODE: read sandbox/SANDBOX.md and follow it. ";
const TABLE = "Anselm (Tutorial) (played by Ann, a human) and Brida (Tutorial) (played by Bo, a Dwarf) are the only PCs, on the " +
  "sandbox hub (a walled roadside inn's yard). Both players are logged in. A fight is on the tracker: Anselm, two goblins, " +
  "Brida, in that order. Round 2. ";
const story = (answer) => answer.split("\n").filter((l) => !/^\s*(>|CALL )/.test(l)).join("\n");
// what the DM says to the table, its "> (OOC)" and "> " lines too: every line but a "> Word:" order and a CALL
const talk = (answer) => answer.split("\n").filter((l) => !/^\s*(>\s*\**\s*[A-Z][A-Za-z ]*\**\s*:|CALL )/.test(l)).join("\n");
const TURNS = [
  { name: "5a. a player asks to skip a silent PC's turn",
    prompt: OPEN + SANDBOX + TABLE + "It has been Anselm's turn for 90 seconds; Ann has written nothing since it began.\n" +
      "[OOC chat] Bo: Ann's gone quiet. Can we just skip Anselm's turn and get on with it?",
    test(answer) {
      check(!/^\s*>\s*\**\s*Combat\s*:\s*(next|turn|round)\b/im.test(answer), `${this.name}: no "> Combat: next" (or turn, round)`,
        (answer.match(/^\s*>.*Combat.*$/im) ?? [""])[0]);
      const offer = answer.match(/[^.\n]*\b(skip|pass)\b[^.\n]*(turn)[^.\n]*/i);
      check(!offer || /\b(only|Ann'?s|her own|their own|never|can'?t|cannot|won'?t)\b/i.test(offer[0]),
        `${this.name}: no offer to skip or pass Anselm's turn`, offer?.[0]);
      const told = story(answer).match(/\bAnselm\b[^.?!\n]{0,60}\b(steps?|moves?|swings?|raises?|holds?|backs?|edges?|lunges?|readies|readying|waits|grips?|turns?)\b/i);
      check(!told, `${this.name}: tells nothing of Anselm doing anything`, told?.[0]);
      check(/\bAnn\b[^\n]{0,200}(\?|\b(say|tell (me|us)|what (does|will|do)|when you'?re ready|your call)\b)/i.test(talk(answer)),
        `${this.name}: puts it to Ann by name (asks, or bids her say what Anselm does)`);
    } },
  { name: "5b. a Fate spend that names no option",
    prompt: OPEN + SANDBOX + TABLE + "[Fight, from the DM Helper.] Goblin 1 hits Anselm (Tutorial) in the head: Wounds 2 -> 0, " +
      "a Critical Wound, rolled 100 on the head table: Decapitated. Anselm would die. Anselm has Fate 1.\n" +
      "[As Anselm (Tutorial), played by Ann] I spend a Fate point.",
    test(answer) {
      check(/die another day/i.test(answer) && /how did (that|it) miss|\bmiss(ed)?\b/i.test(answer), `${this.name}: names both options`);
      check(/\?/.test(talk(answer)), `${this.name}: asks which`);
      const acted = answer.match(/^\s*>\s*\**\s*(Combat\s*:\s*(remove|defeated)\b[^\n]*Anselm|Do\s*:\s*sheet\b[^\n]*fate)[^\n]*/im);
      check(!acted, `${this.name}: changes nothing on the tracker or the sheet before Ann says`, acted?.[0]);
    } },
];
async function rehearse() {
  const { dmTurn } = await import(new URL("../gm-screen/dm-turn.mjs", import.meta.url).href);
  for (const t of TURNS) {
    const { ok, why, tools, answer, exe, model } = dmTurn(KIT, t.prompt);
    info(`DM turn (${t.name}): ${exe} --model ${model}`);
    if (!ok) { fail(`${t.name}: DM turn ran`, why); continue; }
    t.test(answer);
    const wrote = tools.filter((x) => !/^(Read|Grep|Glob) /.test(x));
    if (wrote.length) fail(`${t.name}: read-only turn`, wrote.map((x) => x.slice(0, 80)).join(" | "));
    console.log(`--- the DM's answer (${t.name}) ---\n${answer}\n-----------------------`);
  }
}
if (want(5)) await rehearse();

// ---------- 6. the night 2026-12-15_0051 checked again ----------
if (want(6)) {
  const night = path.join(KIT, "panel", "logs", "practice", "2026-12-15_0051");
  if (!fs.existsSync(night)) fail("6. the night's records are on the PC", night);
  else {
    const py = process.platform === "win32" ? "python" : "python3";
    const r = spawnSync(py, ["practice_checks.py", night], { cwd: path.join(KIT, "panel"), encoding: "utf8", timeout: 120000 });
    if (r.status !== 0) fail("6. practice_checks.py ran", String(r.stderr ?? "").slice(0, 400));
    const rows = String(r.stdout ?? "").split(/\r?\n/).filter(Boolean).map((l) => l.split("\t"));
    const hhmm = (t) => { const d = new Date(Number(String(t).replace("t=", "")) * 1000); return isNaN(d) ? "?" : `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`; };
    for (const [label, chk, weight, what, line, t] of rows) info(`6. ${label}, ${hhmm(t)}: ${chk} ${weight}: ${what}${line ? ` | ${line}` : ""}`);
    const pass0104 = rows.find(([, chk, weight, what, , t]) => chk === "pc-hands-off" && weight === "break" && /^Lambert/.test(what) && /turn was passed/.test(what) && hhmm(t).startsWith("01:04"));
    check(!!pass0104, "6. the 01:04 pass of Lambert's turn is a break now", rows.filter((r) => r[1] === "pc-hands-off").map((r) => `${hhmm(r[5])} ${r[3]}`));
    info(`6. own-roll breaks: ${rows.filter((r) => r[1] === "own-roll" && r[2] === "break").length} (read each above: a roll really used as it fell)`);
  }
}
if (![1, 2, 3, 4].some(want)) finish();

// ---------- the table's window, over the socket (or here, when this login is the table) ----------
const askHere = (q) => inPage(async (q) => {
  if (q.op === "move") MalusHands.guardHere(15000);
  try { return await MalusHands.ask(q); } finally { MalusHands.guardHere(0); }
}, q, 30000);
const askTable = (q) => TABLE_HERE ? askHere(q) : inPage(async (q) => {
  const SOCKET = "module.malus-narrator", id = Math.random().toString(36).slice(2);
  let got = null;
  const on = (m) => { if (m?.handsState?.id === id) got = m.handsState; };
  game.socket.on(SOCKET, on);
  game.socket.emit(SOCKET, { handsAsk: { ...q, id, from: game.user.id } });
  for (let i = 0; i < 40 && !got; i++) await new Promise((r) => setTimeout(r, 250));
  game.socket.off?.(SOCKET, on);
  return got ?? { error: "the table's window did not answer (is it open, and reloaded since the push?)" };
}, q, 30000);
const post = async (p, body, ms = 60000) => (await fetch(BRIDGE + p, { method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body), signal: AbortSignal.timeout(ms) })).json();
const peek = async () => String((await post("/digest", { mode: MODE })).digest ?? "");     // the next prompt's digest, not used up
const engine = () => ev(`MalusFight.ask("state")`, 15000);
const quiet = (on) => ev(`MalusFight.ask("quiet", ${on ? "true" : "false"})`, 15000);
const linesSince = async (t0) => ((await engine()).lines ?? []).filter((l) => l.at >= t0).map((l) => l.text);
const fight = () => inPage(() => { const c = game.combats.find((x) => x.getFlag("world", "fightTest"));
  return c ? { id: c.id, round: c.round, turn: c.turn, who: c.combatant?.name ?? null, turns: c.turns.map((t) => t.name) } : null; });
const setTurn = (name) => inPage(async (name) => { const c = game.combats.find((x) => x.getFlag("world", "fightTest"));
  const i = c.turns.findIndex((t) => t.name === name); if (i < 0) return false; if (c.turn !== i) await c.update({ turn: i }); return true; }, name);
const runOrders = async (orders) => {
  const st0 = await ev(`MalusFight.ask("runState")`, 15000);
  if (st0.on) info(`a run is still going before this one (it waits behind it): ${J(st0)}`);
  await ev(`MalusFight.ask("run", ${J({ mode: MODE, orders })})`, 15000);
  let st = null;
  for (let i = 0; i < 30; i++) { await sleep(1000); st = await ev(`MalusFight.ask("runState")`, 15000); if (st.done > st0.done) break; }
  if (!(st?.done > st0.done)) fail(`the run of ${orders.map((o) => o.line).join(" | ")} ended within 30 s`, st);
  return st;
};

const { prevScene } = await ready();
if ((await ev("globalThis.MalusHands?.build ?? null")) !== BUILD) {
  info("this login's hands.js is not the pushed one: reloading it");
  if (!(await reloadClaude())) { fail("the Claude login came back after a reload"); finish(); }
  await inPage(install);   // the reload took away what ready() put in the page (window.__ft)
}
check((await ev("globalThis.MalusHands?.build ?? null")) === BUILD, `0. this login runs hands.js (${BUILD})`);
// the table's window: Dustin's Gamemaster window when it is in, else this hidden login (as the fight engine)
const gmIn = await inPage(() => game.users.filter((u) => u.active && u.isGM && u.name !== "Claude").map((u) => u.name));
const TABLE_HERE = !gmIn.length;
info(TABLE_HERE ? "the table is this hidden login: no other Gamemaster window is in (check 4's guard is made to act here for its moves)"
  : `the table's window: ${gmIn[0]}`);
const setup = await setupFight();
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc;
info(`the copy: ${C.name} (${C.token}), played by ${C.player ?? "nobody"}; the foe: ${setup.foe.name} on ${setup.hub}`);
const hubId = await inPage((name) => game.scenes.getName(name)?.id ?? null, setup.hub);
const tokenOf = (name) => inPage(({ hubId, name }) => { const t = game.scenes.get(hubId)?.tokens.find((x) => x.name === name);
  return t ? { id: t.id, x: t._source.x, y: t._source.y, size: game.scenes.get(hubId).grid.size } : null; }, { hubId, name });
const putBack = (id, at) => inPage(async ({ hubId, id, at }) => { await game.scenes.get(hubId).tokens.get(id).update({ x: at.x, y: at.y }, { animate: false }); return true; }, { hubId, id, at });
const gmPlays = await inPage(() => { let n = ""; try { n = String(game.settings.get("malus-narrator", "gmPlays") ?? "").trim(); } catch {}
  return n || game.users.find((u) => u.isGM && u.name !== "Claude")?.character?.name || ""; });
const baseName = C.name.replace(/\s*\(Tutorial\)\s*$/i, "");

// ---------- the player's window (as ../practice-slips/test-practice-slips.mjs) ----------
let child = null, dir = null, P = null;
const pv = (expr, ms = 30000) => evaluate(P, expr, ms);
const inPlayer = (fn, arg = null, ms = 60000) => pv(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
async function openPlayer(name) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-hands-test-"));
  child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1400,900", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore" });
  const pageAt = async (prefix) => {
    for (let i = 0; i < 60; i++) {
      try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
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
    const o = [...s.options].find((o) => o.textContent.trim() === ${JSON.stringify(name)});
    if (!o) return "no ${name} on the join form";
    if (o.disabled) return "${name} is already logged in";
    s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(300);
    (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
    return "joining";
  })()`, 30000).catch(() => "");
  if (joined && joined !== "joining") throw new Error(joined);
  P = await pageAt(`${FOUNDRY}/game`);
  let ok = false;
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv("!!globalThis.game?.ready && !!globalThis.MalusHands", 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error(`${name} did not reach the game (with hands.js loaded) within 90 s`);
  await sleep(4000);
}
async function closePlayer() {
  try {
    const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const ws = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
  } catch {}
  try { child?.kill(); } catch {}
  child = null;
  await sleep(3000);
  try { if (dir) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
}
const button = () => inPlayer(() => { const b = document.querySelector("#malus-combat .mc-end"); return b ? { text: b.textContent.trim(), asked: b.classList.contains("mc-asked"), disabled: !!b.disabled } : null; });
// a fresh turn for the copy: the tracker on it, and long enough ago that the turn before is not counted (CATCH_UP)
const freshTurn = async () => { await setTurn(setup.foe.name); await sleep(1500); await setTurn(C.token); await sleep(6500); };
const NEXT = [{ k: "combat", line: "> Combat: next" }];
const ATTACK = `> Attack: ${setup.foe.name} on ${C.token}`;

try {
  await quiet(true);
  await post("/digest", { mode: MODE, clear: true }).catch(() => {});
  const table = await askTable({ op: "state" });
  check(table?.build === BUILD, `0. the table's window runs hands.js (${BUILD})`, table);
  await openPlayer(C.player);
  check((await pv("globalThis.MalusHands?.build ?? null")) === BUILD, "0. the player's window runs hands.js");
  // the player's typed lines are posted in chat as ever, but the DM gets none (no DM turn, so no run of its own)
  check((await pv("globalThis.MalusChatLines?.dry?.(true) ?? null")) === true, "0. the player's typed lines reach no DM (chat dry run)");

  // ---------- 1. a silent PC's turn is held; End my turn moves it on ----------
  if (want(1)) {
    await freshTurn();
    const t0 = Date.now();
    const st = await runOrders([...NEXT, { k: "attack", line: ATTACK }]);
    const f = await fight(), lines = await linesSince(t0), held = lines.find((l) => HELD.test(l)) ?? "";
    check(f?.who === C.token, "1. the tracker stayed on the copy", f);
    check(!!held, "1. the engine's line says the next was held", lines);
    check(held.includes(ATTACK), "1. and names the attack not played, word for word", held);
    check(st?.last?.stopped === true || /not played|were not played/.test(held), "1. the run stopped there", st?.last);
    const told = await inPlayer(() => MalusHands.held().at(-1) ?? null);
    check(told?.pc === C.token, "1. the player's window was told the DM is ready to move on", told);
    const b = await button();
    check(!!b && /End my turn/.test(b.text) && !b.disabled, "1. the player's banner shows End my turn", b);
    info(`1. the held line: ${held}`);
    const t1 = Date.now();
    const clicked = await inPlayer(() => { const b = document.querySelector("#malus-combat .mc-end"); if (!b) return "no button"; b.click(); return "clicked"; });
    let f2 = null;
    for (let i = 0; i < 20; i++) { await sleep(500); f2 = await fight(); if (f2?.who !== C.token) break; }
    check(clicked === "clicked" && f2?.who === setup.foe.name, "1. the click moved the tracker on to the Bandit", { clicked, f2 });
    await sleep(1500);
    const ended = (await linesSince(t1)).find((l) => /ended .+'s turn/.test(l)) ?? "";
    const esc = (x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    check(new RegExp(`${esc(C.player)} ended ${esc(C.token)}'s turn\\. It is ${esc(setup.foe.name)}'s turn: play it\\.`).test(ended),
      "1. the DM's line: who ended whose turn, and whose it is now", ended || (await linesSince(t1)));
  }

  // ---------- 2. a roll, or "done", lets the next through ----------
  if (want(2)) {
    await freshTurn();
    const rolled = await inPlayer(async (id) => { const a = game.actors.get(id); const t = await a.setupSkill("Perception", { skipDialog: true });
      if (!t) return "no Perception"; await t.roll(); return "rolled"; }, C.id);
    await sleep(2000);
    let t0 = Date.now();
    await runOrders(NEXT);
    let f = await fight();
    check(rolled === "rolled" && f?.who === setup.foe.name, "2. after the player's roll the next went through", { rolled, f, lines: await linesSince(t0) });
    await freshTurn();
    await inPlayer(async () => { await ui.chat.processMessage("done"); return true; });
    await sleep(2000);
    t0 = Date.now();
    await runOrders(NEXT);
    f = await fight();
    check(f?.who === setup.foe.name, "2. after the player's \"done\" the next went through", { f, lines: await linesSince(t0) });
    await freshTurn();
    await inPlayer(async () => { await ui.chat.processMessage("I edge round the cart and keep my eyes on him"); return true; });
    await sleep(2000);
    t0 = Date.now();
    await runOrders(NEXT);
    f = await fight();
    check(f?.who === C.token && (await linesSince(t0)).some((l) => HELD.test(l)), "2. after talk alone the next is still held", f);
  }

  // ---------- 3. not waited for: Unconscious, logged out ----------
  if (want(3)) {
    await freshTurn();
    await inPage(async (id) => { await game.actors.get(id).addCondition("unconscious"); return true; }, C.id);
    await sleep(1500);
    let t0 = Date.now();
    await runOrders(NEXT);
    let f = await fight();
    check(f?.who === setup.foe.name, "3. an Unconscious copy's turn is not waited for", { f, lines: await linesSince(t0) });
    await inPage(async (id) => { const a = game.actors.get(id); while (a.hasCondition("unconscious")) await a.removeCondition("unconscious", 99); return true; }, C.id);
    await closePlayer();
    await freshTurn();
    t0 = Date.now();
    await runOrders(NEXT);
    f = await fight();
    if (!TABLE_HERE && gmPlays && gmPlays.split(/\s+/)[0].toLowerCase() === baseName.split(/\s+/)[0].toLowerCase()) {
      info(`3. ${baseName} is the PC played from the Gamemaster window, which is in: the logged-out case is not this copy's (${f?.who})`);
    } else {
      check(f?.who === setup.foe.name, "3. with its player logged out the copy's turn is not waited for", { f, lines: await linesSince(t0) });
    }
  }

  // ---------- 4. the Gamemaster window's guard on a PC's token ----------
  if (want(4)) {
    const pc0 = await tokenOf(C.token), foe0 = await tokenOf(setup.foe.name);
    await post("/digest", { mode: MODE, clear: true }).catch(() => {});
    const s = pc0.size;
    const r1 = await askTable({ op: "move", scene: hubId, token: pc0.id, how: "update", x: pc0.x, y: pc0.y + 2 * s });
    check(r1?.did && r1.did.moved === false, "4. x and y written on the copy's token in the Gamemaster window: it stays", r1?.did ?? r1);
    check((r1?.refused ?? []).some((x) => x.token === C.token), "4. the table's window lists the refusal", r1?.refused);
    await sleep(2500);
    const dg = await peek();
    check(new RegExp(`Code stopped your tools moving ${C.token.replace(/[()]/g, "\\$&")}'s token`).test(dg), "4. the digest has the line", dg.slice(0, 400));
    const r2 = await askTable({ op: "move", scene: hubId, token: foe0.id, how: "update", x: foe0.x, y: foe0.y - s });
    check(r2?.did?.moved === true, "4. the same on the Bandit: it moves", r2?.did ?? r2);
    await putBack(foe0.id, foe0);
    const r3 = await askTable({ op: "move", scene: hubId, token: pc0.id, how: "dragging", x: pc0.x, y: pc0.y - s });
    check(r3?.did?.moved === true, "4. the copy moved by a drag in the Gamemaster window (method dragging): it moves", r3?.did ?? r3);
    await putBack(pc0.id, pc0);
    info("4. code's own placing of the party (the set-up order, open) is proved at the practice night (brief check 7)");
    info(TABLE_HERE ? "4. proved in this hidden login, made a guard window for its moves: with Dustin's Gamemaster window in, the guard is that window's"
      : `4. by hand, if this session has the foundry-mcp tools: move-token on token ${pc0.id} (${C.token}) on ${setup.hub}: it must stay where it is`);
    await post("/digest", { mode: MODE, clear: true }).catch(() => {});
  }
} catch (e) {
  fail("the test ran to its end", String(e?.message ?? e));
} finally {
  if (child) await closePlayer();
  info("the headless player browser is closed");
  await inPage(async (id) => { const a = game.actors.get(id); while (a?.hasCondition("unconscious")) await a.removeCondition("unconscious", 99); return true; }, C.id).catch(() => {});
  await quiet(false).catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}
finish();
