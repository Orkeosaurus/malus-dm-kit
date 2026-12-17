// A player's character cannot be moved past its combat move (issue #115, brief
// project-files/briefs/combat-move-limit.md, "How to check it worked"): the real test, for the PC step. Run from the
// clone's top folder with no player in the game, after the push is in, the bridge restarted
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and every GM window reloaded (reload-gm.mjs --if-stale):
//   node dm-kit/build-test/move-limit/test-move-limit.mjs            all checks, then the sandbox reset
//   node dm-kit/build-test/move-limit/test-move-limit.mjs --keep     the same, without the reset at the end
//   node dm-kit/build-test/move-limit/test-move-limit.mjs --only 1,4 only those checks
// In Foundry, in the sandbox only, on the fight set-up of ../fight-engine (the hub, a sandbox copy, a "Test Bandit", both
// on the tracker), the copy stood at the west end of a strip of free squares, and the copy's player window opened
// headless as ../rule-zero-slips/ does. The copy walks up and down that strip: yards count whichever way they go.
// The table's Gamemaster window has no debug port, so it is asked over the socket (move-limit.js ask), from this
// hidden Claude login only.
//   1. The count is the Round's: a PC's recorded path is still there after the tracker steps to the foe, and is cleared
//      when the PC's own Turn starts.
//   2. The wall: inside its Run the copy moves; a move that would pass it is refused whole with the yards left; a move
//      of exactly what is left goes through; one more square is refused with "can move no farther".
//   3. Off its Turn it is held to what is left; when its own Turn comes round the allowance is whole again.
//   4. An undo (Foundry's own) takes the path back and gives the yards back, until the tracker steps on.
//   5. "> Do: yards <copy>, sprint -2", ", +4" and ", again"; refused for the Bandit, and with no fight.
//   6. Stunned halves it; Entangled refuses any move and names the Condition; Prone holds it to the crawl.
//   7. With no fight the same player moves as far as they like.
//   8. A Gamemaster's window: the hidden login is never held; the table's window holds only the PC played from it.
// Not here: a mounted PC (with mounts #111's own PC test), the ruler's colours and a real mouse drag (Dustin's look).
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, reloadClaude, install, setupFight, freeBlock, backToStart } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const argv = process.argv.slice(2);
const KEEP = argv.includes("--keep");
const ONLY = argv.includes("--only") ? new Set(String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number)) : null;
const want = (n) => !ONLY || ONLY.has(n);
const BRIDGE = "http://127.0.0.1:30777";
const MODE = "tutorial";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9344;
const { BUILD } = await import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator/move-limit-engine.js")).href);
const J = (x) => JSON.stringify(x);
const STRIP = 7;                      // squares of free ground the copy walks up and down

const post = async (p, body, ms = 60000) => (await fetch(BRIDGE + p, { method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body), signal: AbortSignal.timeout(ms) })).json();
const doLine = async (line) => String((await post("/do", { mode: MODE, lines: [line] }))?.results?.[0]?.result);
const quiet = (on) => ev(`MalusFight.ask("quiet", ${on ? "true" : "false"})`, 15000);

// ---------- this login, the table's window ----------
const { prevScene } = await ready();
if ((await ev("globalThis.MalusMoveLimit?.build ?? null")) !== BUILD) {
  info("this login's move-limit.js is not the pushed one: reloading it");
  if (!(await reloadClaude())) { fail("the Claude login came back after a reload"); finish(); }
  await inPage(install);
}
// the login answers "ready" a few seconds before the narrator module's late imports are in (seen in #82 B2's PC step)
for (let i = 0; i < 30 && (await ev("globalThis.MalusMoveLimit?.build ?? null").catch(() => null)) !== BUILD; i++) await sleep(1000);
check((await ev("globalThis.MalusMoveLimit?.build ?? null")) === BUILD, `0. this login runs move-limit.js (${BUILD})`);
check((await ev("globalThis.MalusMoveLimit?.patched ?? null")) === true, "0. this login keeps a fighter's path for the Round (Foundry's turn-start clearing found and narrowed)");
const gmIn = await inPage(() => game.users.filter((u) => u.active && u.isGM && u.name !== "Claude").map((u) => u.name));
const TABLE_HERE = !gmIn.length;
info(TABLE_HERE ? "the table is this hidden login: no other Gamemaster window is in" : `the table's window: ${gmIn[0]}`);
const askTable = (q) => TABLE_HERE ? inPage((q) => MalusMoveLimit.ask(q), q, 30000) : inPage(async (q) => {
  const SOCKET = "module.malus-narrator", id = Math.random().toString(36).slice(2);
  let got = null;
  const on = (m) => { if (m?.moveLimitState?.id === id) got = m.moveLimitState; };
  game.socket.on(SOCKET, on);
  game.socket.emit(SOCKET, { moveLimitAsk: { ...q, id, from: game.user.id } });
  for (let i = 0; i < 40 && !got; i++) await new Promise((r) => setTimeout(r, 250));
  game.socket.off?.(SOCKET, on);
  return got ?? { error: "the table's window did not answer (is it open, and reloaded since the push?)" };
}, q, 30000);

const setup = await setupFight();
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc;
info(`the copy: ${C.name} (${C.token}), played by ${C.player ?? "nobody"}; the foe: ${setup.foe.name} on ${setup.hub}`);
const hubId = await inPage((name) => game.scenes.getName(name)?.id ?? null, setup.hub);
const tok = () => inPage(({ hubId, name }) => { const t = game.scenes.get(hubId)?.tokens.find((x) => x.name === name);
  return t ? { id: t.id, x: t._source.x, y: t._source.y } : null; }, { hubId, name: C.token });
const state = () => inPage(({ hubId, id }) => MalusMoveLimit.state(game.scenes.get(hubId).tokens.get(id)), { hubId, id: T.id });
const fight = () => inPage(() => { const c = game.combats.find((x) => x.getFlag("world", "fightTest"));
  return c ? { id: c.id, round: c.round, turn: c.turn, who: c.combatant?.name ?? null } : null; });
// The tracker stepped FORWARD to that fighter's turn, as "> Combat: next" steps it: Foundry starts a Turn (and clears
// a path) only on a step forward, never when a turn is set back (combat.mjs #triggerTurnEvents).
const setTurn = (name) => inPage(async (name) => { const c = game.combats.find((x) => x.getFlag("world", "fightTest"));
  if (!c.turns.some((t) => t.name === name)) return false;
  for (let i = 0; i <= c.turns.length && c.combatant?.name !== name; i++) { await c.nextTurn(); await window.__ft.sleep(700); }
  return c.combatant?.name === name; }, name, 60000);
// the copy at the strip's west end, its path and extra yards cleared: a fresh Round's count without a tracker step
const fresh = () => inPage(async ({ hubId, id, x, y }) => {
  const t = () => game.scenes.get(hubId).tokens.get(id);
  await window.__ft.place(t(), x, y);
  await t().clearMovementHistory();
  if (t().getFlag("world", "malusMove")) await t().unsetFlag("world", "malusMove");
  await window.__ft.sleep(500);
  return { x: t()._source.x, y: t()._source.y, history: t()._source._movementHistory.length };
}, { hubId, id: T.id, x: B.x, y: B.y });
const conditions = (set) => inPage(async ({ id, set }) => { const a = game.actors.get(id);
  for (const c of ["stunned", "entangled", "prone"]) { while (a.hasCondition(c)) await a.removeCondition(c, 99); }
  for (const c of set) await a.addCondition(c);
  await window.__ft.sleep(800); return true; }, { id: C.id, set });

// ---------- the player's window (as ../rule-zero-slips/test-rule-zero-slips.mjs) ----------
let child = null, dir = null, P = null;
const pv = (expr, ms = 30000) => evaluate(P, expr, ms);
const inPlayer = (fn, arg = null, ms = 60000) => pv(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
async function openPlayer(name) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-move-limit-test-"));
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
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv("!!globalThis.game?.ready && !!globalThis.MalusMoveLimit", 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error(`${name} did not reach the game (with move-limit.js loaded) within 90 s`);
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
// The player moves their own token to the square `col` of the strip, as a hand would (how: "dragging" | "keyboard") or
// as code in their window would ("api"). -> {moved, at, refused: the wall's last refusal if it is this move's, error}
const walk = (col, how = "dragging") => inPlayer(async ({ hubId, id, x, y, how }) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const td = game.scenes.get(hubId).tokens.get(id), from = { x: td._source.x, y: td._source.y }, t0 = Date.now();
  let error = null;
  try { await td.move([{ x, y }], { method: how, showRuler: false, animate: false }); } catch (e) { error = String(e?.message ?? e); }
  await sleep(900);
  const at = { x: td._source.x, y: td._source.y }, r = MalusMoveLimit.refused().at(-1);
  return { moved: at.x !== from.x || at.y !== from.y, there: at.x === x && at.y === y, at, refused: r && r.at >= t0 ? r : null, error, last: MalusMoveLimit.hooks().last };
}, { hubId, id: T.id, x: B.x + col * B.gs, y: B.y, how });

let T = null, B = null;
try {
  await quiet(true);
  T = await tok();
  B = await freeBlock(STRIP, 1);
  if (!T || B.error) { fail("set-up: the copy's token and a strip of free squares", B?.error ?? "no token"); throw new Error("no set-up"); }
  await fresh();
  const s0 = await state();
  const RUN = s0?.limit, SQ = await inPage((hubId) => Number(game.scenes.get(hubId).grid.distance) || 2, hubId);
  check(s0?.fight === true && RUN > 0 && RUN % (2 * SQ) === 0, `0. the copy is in the fight with ${RUN} yd for the Round (${SQ} yd a square)`, s0);
  const HALF = RUN / 2 / SQ;          // squares in half its Run
  if (HALF < 2 || HALF > STRIP - 1) { fail(`0. the strip is long enough for half a Run of ${RUN} yd`, { STRIP, HALF }); throw new Error("strip too short"); }
  const table = await askTable({ op: "state" });
  check(table?.build === BUILD && table?.patched === true, `0. the table's window runs move-limit.js (${BUILD}) and keeps the Round's path`, table);
  await openPlayer(C.player);
  check((await pv("globalThis.MalusMoveLimit?.build ?? null")) === BUILD, "0. the player's window runs move-limit.js");
  await pv("globalThis.MalusChatLines?.dry?.(true) ?? null").catch(() => null);
  const drawn = await inPlayer(({ hubId, id }) => ({ map: !!canvas?.ready && canvas.scene?.id === hubId, token: !!game.scenes.get(hubId).tokens.get(id)?.rendered }), { hubId, id: T.id });
  info(`the player's window ${drawn?.token ? "has drawn" : "has NOT drawn"} the copy's token (Foundry prices a move at nothing in a window that has not; the count goes by length either way)`);

  // ---------- 1. the count is the Round's ----------
  if (want(1)) {
    await setTurn(C.token); await sleep(1000);
    await fresh();
    const w = await walk(2);
    check(w.moved && w.there, "1. on its Turn the copy walks 2 squares", w);
    const a = await state();
    check(a.spent === 2 * SQ, `1. Foundry recorded the path: ${2 * SQ} yd moved`, a);
    await setTurn(setup.foe.name); await sleep(1000);
    const b = await state();
    check(b.spent === 2 * SQ, "1. after the tracker stepped to the Bandit the copy's path is still counted", b);
    await setTurn(C.token); await sleep(1000);
    const c = await state();
    check(c.spent === 0, "1. when the copy's own Turn starts its path is cleared", c);
  }

  // ---------- 2. the wall ----------
  if (want(2)) {
    await setTurn(C.token); await sleep(1000);
    await fresh();
    const a = await walk(HALF);
    check(a.moved && a.there, `2. half its Run (${RUN / 2} yd): it moves`, a);
    const b = await walk(0);                                                   // back to the west end: the other half, to the last yard
    check(b.moved && b.there, "2. the other half, to the last yard: it moves", b);
    const c = await walk(1);
    check(!c.moved && /can move no farther this Round/.test(c.refused?.line ?? ""), "2. one more square: refused, the token stays, \"can move no farther\"", c);
    await fresh();
    await walk(HALF);
    await walk(1);                                                             // HALF - 1 squares back: (2 * HALF - 1) squares in all, one left
    const f = await state();
    check(f.spent === RUN - SQ && f.left === SQ, `2. ${RUN - SQ} of ${RUN} yd moved, ${SQ} yd left`, f);
    const g = await walk(3);                                                   // 2 squares: one too many
    check(!g.moved && new RegExp(`has ${SQ} yd of movement left this Round \\(${RUN - SQ} of ${RUN} yd moved\\)`).test(g.refused?.line ?? ""),
      `2. with ${SQ} yd left a move of ${2 * SQ} yd is refused whole, and the line says ${SQ} yd left`, g);
    const h = await walk(2);
    check(h.moved && h.there, "2. the one square that is left: it moves", h);
    const k = await walk(1, "api");
    check(!k.moved && !!k.refused, "2. a move by code in the player's window (a practice stand-in's way) is held too", k);
  }

  // ---------- 3. off its Turn, and a new Turn ----------
  if (want(3)) {
    await setTurn(C.token); await sleep(1000);
    await fresh();
    await walk(HALF); await walk(0);
    await setTurn(setup.foe.name); await sleep(1000);
    const a = await walk(1);
    check(!a.moved && !!a.refused, "3. on the Bandit's turn the copy, its Run used up, is still held", a);
    await setTurn(C.token); await sleep(1000);
    const b = await walk(1);
    check(b.moved, "3. on its own next Turn it moves again", b);
    await setTurn(setup.foe.name); await sleep(1000);
    const c = await walk(2);
    check(c.moved, "3. off its Turn, with yards left, it may still move (a step back, a shove)", c);
    const d = await state();
    check(d.spent === 2 * SQ, "3. and those yards come out of the same Round's count", d);
  }

  // ---------- 4. an undo gives the yards back ----------
  if (want(4)) {
    await setTurn(C.token); await sleep(1000);
    await fresh();
    await walk(3);
    const undone = await inPlayer(async ({ hubId, id }) => { const td = game.scenes.get(hubId).tokens.get(id);
      try { await td.revertRecordedMovement(); } catch (e) { return String(e?.message ?? e); }
      await new Promise((r) => setTimeout(r, 900)); return { x: td._source.x, y: td._source.y }; }, { hubId, id: T.id });
    const a = await state();
    check(undone?.x === B.x && a.spent === 0, "4. the player's undo puts the copy back and the count at 0", { undone, a });
    await walk(3);
    await setTurn(setup.foe.name); await sleep(1000);
    const late = await inPlayer(async ({ hubId, id }) => { const td = game.scenes.get(hubId).tokens.get(id);
      try { await td.revertRecordedMovement(); } catch (e) { return { error: String(e?.message ?? e) }; }
      await new Promise((r) => setTimeout(r, 900)); return { x: td._source.x, line: MalusMoveLimit.refused().at(-1)?.line ?? null }; }, { hubId, id: T.id });
    const b = await state();
    // PC step 1 (2026-12-17): refused in preMoveToken, the undo still took the path away (spent 0, the token left standing)
    check(late?.x === B.x + 3 * B.gs && b.spent === 3 * SQ && /move stands/.test(late?.line ?? ""), "4. once the tracker has stepped on, the player's undo is refused: the move stands", { late, b });
  }

  // ---------- 5. the DM's Do line ----------
  if (want(5)) {
    await setTurn(C.token); await sleep(1000);
    await fresh();
    await walk(HALF); await walk(0);
    let r = await doLine(`> Do: yards ${C.token}, sprint -2`);
    check(r === `ok: ${C.token} may move ${RUN - 2} yd more this Round (a sprint: Run ${RUN} - 2 SL); ${RUN - 2} yd left`, "5. a sprint at -2 SL gives Run - 2 yd more", r);
    const a = await walk(HALF);
    check(a.moved, "5. and the copy walks on past its Run", a);
    await fresh();
    await walk(HALF); await walk(0);
    r = await doLine(`> Do: yards ${C.token}, +4`);
    check(/^ok: .* may move 4 yd more this Round; 4 yd left$/.test(r), "5. \"+4\" gives 4 yd", r);
    const b = await walk(4 / SQ), c = await walk(4 / SQ + 1);
    check(b.moved && !c.moved, "5. it walks those 4 yd and no farther", { b, c });
    r = await doLine(`> Do: yards ${C.token}, again`);
    check(/counted from nothing again/.test(r) && (await state()).spent === 0, "5. \"again\" starts the count again", r);
    const d = await walk(0);
    check(d.moved, "5. and it moves", d);
    r = await doLine(`> Do: yards ${setup.foe.name}, +4`);
    check(/^refused: .* is not a player character's token/.test(r), "5. refused for the Bandit", r);
  }

  // ---------- 6. Conditions ----------
  if (want(6)) {
    await setTurn(C.token); await sleep(1000);
    await fresh();
    await conditions(["stunned"]);
    const a = await state();
    check(a.limit === RUN / 2, `6. Stunned: ${RUN / 2} yd`, a);
    await conditions(["entangled"]);
    const b = await walk(1);
    check(!b.moved && /cannot move this Turn \(Entangled\)/.test(b.refused?.line ?? ""), "6. Entangled: any move is refused, and the line names it", b);
    await conditions(["prone"]);
    const c = await state();
    check(c.limit === Math.floor(RUN / 4 / 2), `6. Prone: the crawl, ${Math.floor(RUN / 4 / 2)} yd`, c);
    await conditions([]);
  }

  // ---------- 8. a Gamemaster's window ----------
  if (want(8)) {
    await setTurn(C.token); await sleep(1000);
    await fresh();
    const here = await inPage(({ hubId, id, x, y }) => MalusMoveLimit.ask({ op: "judge", scene: hubId, token: id, x, y, how: "dragging" }).did, { hubId, id: T.id, x: B.x + 40 * B.gs, y: B.y });
    check(here?.held === null, "8. the hidden Claude login is never held", here);
    if (!TABLE_HERE) {
      const gmPlays = await inPage(() => { let n = ""; try { n = String(game.settings.get("malus-narrator", "gmPlays") ?? "").trim(); } catch {}
        return n || game.users.find((u) => u.isGM && u.name !== "Claude")?.character?.name || ""; });
      const own = !!gmPlays && gmPlays.split(/\s+/)[0].toLowerCase() === C.name.split(/\s+/)[0].toLowerCase();
      const t = (await askTable({ op: "judge", scene: hubId, token: T.id, x: B.x + 40 * B.gs, y: B.y, how: "dragging" }))?.did;
      check(own ? t?.held === "gm-own" && t?.ok === false : t?.held === null,
        own ? `8. the table's window holds ${C.token}, the PC played from it, when it is dragged` : `8. the table's window does not hold ${C.token} (it plays ${gmPlays || "no PC"})`, t);
      const tool = (await askTable({ op: "judge", scene: hubId, token: T.id, x: B.x + 40 * B.gs, y: B.y, how: "api" }))?.did;
      check(tool?.held === null, "8. a tool's or code's move in the table's window is not this rule's (the #110 guard's)", tool);
    } else info("8. no other Gamemaster window is in: the own-PC case is proved by the unit tests, and at Dustin's next sandbox night");
  }

  // ---------- 7. with no fight ----------
  if (want(7)) {
    await fresh();
    await inPage(async () => { for (const c of game.combats.filter((x) => x.getFlag("world", "fightTest"))) await c.delete(); return true; });
    await sleep(2000);
    let moved = 0;
    for (let i = 0; i < Math.ceil(RUN / SQ / (STRIP - 1)) + 2; i++) { const w = await walk(i % 2 ? 0 : STRIP - 1); if (w.moved) moved += STRIP - 1; }
    check(moved * SQ > RUN, `7. with no fight the copy walked ${moved * SQ} yd, past its Run of ${RUN}`, moved);
    const r = await doLine(`> Do: yards ${C.token}, +4`);
    check(/^refused: a PC's movement is only counted in a fight/.test(r), "7. the Do line is refused with no fight", r);
  }
  info("not here: a mounted PC (with mounts #111's PC test), the ruler's colours and a real mouse drag (Dustin's look at a sandbox night)");
} catch (e) {
  fail("the test ran to its end", String(e?.message ?? e));
} finally {
  if (child) await closePlayer();
  info("the headless player browser is closed");
  await conditions([]).catch(() => {});
  await quiet(false).catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}
finish();
