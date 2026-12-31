// A press while a Gamemaster window loads (issue #135, brief project-files/briefs/table-while-loading.md): the real test
// in Foundry, for the PC step.
//
//   node dm-kit/build-test/table-window/test-table-window.mjs            parts 1 and 2, with no Gamemaster window open (~5 min)
//   node dm-kit/build-test/table-window/test-table-window.mjs --his      part 3, only if Dustin is at the PC with his window open: it asks
//                                                                        him for one F5 there, and waits 3 minutes for it
//
// Needs: Foundry up with the Malus world and the test sandbox, the hidden "Claude" login, no player in the game, the push
// deployed. Run it from the clone's top folder. It backs the world up first, plays no music, and touches only: a test owed
// by a sandbox copy (rolled or dropped again), and a flag on the Claude login's own user (taken off again).
//   1  the only Gamemaster window (the hidden login) reloads. A player rolls an owed test by its gold button meanwhile: the
//      player is told it waits, then that it went through, and it lands once
//   2  a second Gamemaster window comes in beside the hidden login. No login's rights are changed for it: another sandbox
//      player's login is TAKEN for a Gamemaster by the test's three windows alone (its page, the hidden login's, the
//      presser's), and Foundry itself goes on refusing what it may not write. So it is a real page with its real load time.
//      A player presses every 2 seconds all through it, and rolls an owed test in the first 20 seconds
//   3  the same with Dustin's own window, pressed in the first 20 seconds after his F5
// It also counts (INFO, not a check) the changes to the world that a window misses while it loads.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, reloadClaude, STATE } from "../fight-engine/fight-lib.mjs";
import { playerWindow } from "../player-window.mjs";

const MODULE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "voice", "foundry-module", "malus-narrator");
const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MODULE, "table.js"), "utf8"))[1];
const HIS = process.argv.includes("--his"), WHY = "table window test", KEY = "tableWindowTest", BRIDGE = "http://127.0.0.1:30777";
const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const secs = (ms) => `${Math.round(ms / 100) / 10} s`;
async function until(fn, ms, step = 250) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(step)) { try { const v = await fn(); if (v) return v; } catch { /* asked again */ } }
  return null;
}
// the hidden login's page while it reloads (ev's own page may be between two)
const hidden = async (expr) => { const { page } = await findGamePage(); return page ? evaluate(page, expr, 4000) : null; };

// ---------- in a page ----------
// Kept in window.__tw: when this window became or stopped being the table (every 50 ms), the test's presses it took, the
// notices its player saw. Run in a page that is up, or ahead of Foundry in one that is only opening (gm: that page's own login).
function watch({ KEY, gm }) {
  const w = (window.__tw = { began: Date.now(), turns: [], took: [], told: [], sent: [], inAt: null, missed: null });
  let was = null, hooked = false;
  // that login counts as a Gamemaster in this page, from Foundry's ready on: the narrator's own start sees it so
  const treat = () => {
    const P = CONFIG.User.documentClass.prototype;
    if (w.treated) return;
    w.treated = true;
    let from = P;                                                // Foundry keeps isGM two steps up (User, ClientDocumentMixin, BaseUser)
    while (!Object.hasOwn(from, "isGM")) from = Object.getPrototypeOf(from);
    const real = Object.getOwnPropertyDescriptor(from, "isGM");
    const own = Object.hasOwn(P, "isGM");
    Object.defineProperty(P, "isGM", { configurable: true, get() { return this.name === gm || real.get.call(this); } });
    w.untreat = () => { if (own) Object.defineProperty(P, "isGM", real); else delete P.isGM; w.treated = false; };
  };
  const step = () => {
    if (gm && !hooked && globalThis.Hooks?.once) { hooked = true; if (globalThis.game?.ready) treat(); else Hooks.once("ready", treat); }
    const T = globalThis.MalusTable;
    if (!T) return;
    if (!w.taking) { w.taking = true; T.onPress(KEY, (m) => w.took.push({ n: m.n, at: Date.now() })); }
    if (!w.telling && globalThis.ui?.notifications?.info) {
      w.telling = true;
      for (const how of ["info", "warn"]) { const say = ui.notifications[how]; ui.notifications[how] = function (text, ...x) { w.told.push({ how, text: String(text), at: Date.now() }); return say.call(this, text, ...x); }; }
    }
    if (!globalThis.game?.user) return;
    const s = T.state();
    if (s.in && !w.inAt) w.inAt = Date.now();
    if (s.me !== was) { was = s.me; w.turns.push({ at: Date.now(), me: s.me }); }
  };
  clearInterval(window.__twTimer);
  window.__twTimer = setInterval(step, 50);
  step();
  return true;
}
const source = (arg) => `(${watch.toString()})(${JSON.stringify(arg)})`;
const report = `(() => { const { began, turns, took, told, sent, inAt } = window.__tw; return { began, turns, took, told, sent, inAt, state: MalusTable.state() }; })()`;
const tableFrom = (r, me = true) => r.turns.filter((t) => t.me === me).at(-1)?.at ?? null;

// ---------- the owed test ----------
const give = (id) => inPage(async ({ id, WHY }) => MalusTests.giveTest(game.actors.get(id), { skill: "Cool", why: WHY, turn: false }), { id, WHY });
const owed = (id) => inPage(({ id, WHY }) => MalusTests.owedFor(game.actors.get(id)).filter((e) => e.why === WHY).length, { id, WHY });
const lines = async (of = () => ev("MalusTests.lines")) => ((await of()) ?? []).map((x) => String(x.text)).filter((x) => x.includes(WHY));
const dropAll = () => inPage(async ({ id, WHY }) => { for (const e of MalusTests.owedFor(game.actors.get(id)).filter((e) => e.why === WHY)) await MalusTests.dropOwed({ id: e.id }); return true; }, { id: cast.id, WHY });

// ---------- 0. the start ----------
const s0 = await ev(STATE);
if (s0.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (s0.players.length) { console.log(`FAIL players are in the game (${s0.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
const his = s0.gms.find((n) => n !== "Claude") ?? null;
if (HIS && !his) { console.log("FAIL --his needs Dustin's Gamemaster window open"); process.exit(1); }
if (!HIS && his) { console.log(`FAIL parts 1 and 2 need no Gamemaster window open (${his} is in); part 3 is this script with --his`); process.exit(1); }
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before anything changes", bk);
} catch (e) { console.log(`FAIL world backup: ${e.message}`); process.exit(1); }
const buildHere = () => ev("globalThis.MalusTable?.state().build ?? null");
if ((await buildHere()) !== BUILD) { info("this login runs older files: reloading it"); if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); } }
check((await buildHere()) === BUILD, `0. this login runs ${BUILD}`, await buildHere());
const cast = await inPage(() => {
  const playerOf = (a) => game.users.find((u) => !u.isGM && a.testUserPermission(u, "OWNER"))?.name ?? null;
  const copies = game.actors.filter((a) => a.type === "character" && a.getFlag("world", "tutorialCopy") && !a.getFlag("world", "buildBin") && playerOf(a));
  const A = copies[0], B = copies.find((a) => playerOf(a) !== playerOf(A ?? a));
  return A && B ? { id: A.id, name: A.name, player: playerOf(A), other: playerOf(B) } : { error: `need two sandbox copies of two players (there are ${copies.length})` };
});
if (cast.error) { fail("0. set-up", cast.error); finish(); }
info(`the player's window: ${cast.player}, who plays ${cast.name}`);
const quiet = () => ev("(MalusTests.quiet = true, MalusTests.lines = [], true)");
const P = playerWindow({ port: 9351, ready: "!!globalThis.MalusTable?.state().in" });
let X = null;

try {
  await P.open(cast.player);
  await P.pv(source({ KEY, gm: null }));
  await ev(source({ KEY, gm: null }));
  await quiet();
  if (HIS) await part3(); else { await part1(); await part2(); }
} catch (e) { fail("the run stopped", String(e?.stack ?? e)); }
// ---------- the end, whatever happened ----------
for (const f of [dropAll, () => ev("(async () => { clearInterval(window.__twTimer); window.__tw?.untreat?.(); await game.user.unsetFlag('world', 'tableWindowTest'); MalusTests.quiet = false; MalusTests.lines = []; return true; })()"),
  () => P.close(), () => X?.close(),
  () => fetch(`${BRIDGE}/digest`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "tutorial", clear: true }), signal: AbortSignal.timeout(20000) })])
  await Promise.resolve().then(f).catch((e) => info(`tidying up: ${e.message}`));
check((await owed(cast.id).catch(() => null)) === 0, "nothing of the test is left owed");
finish();

// a roll by the gold button in the player's window, and how it landed. of: the lines the table's window keeps
async function rolls(tag, by, of) {
  const out = await P.rollOwed(cast.id, null, { roll: 42 });
  const at = Date.now();
  check(/^rolled/.test(out.said ?? ""), `${tag} the player rolls the owed test by its button`, out);
  const landed = await until(async () => (await lines(of)).length > 0, by);
  await sleep(6000);                                             // a second landing would show by now
  const got = await lines(of).catch(() => []);
  check(landed && got.length === 1 && (await owed(cast.id)) === 0, `${tag} the roll lands once, and is owed no more`, { got, owed: await owed(cast.id) });
  return at;
}

async function part1() {
  check((await give(cast.id)).state === "owed", "1. the player's character owes a test");
  const t0 = Date.now(), back = reloadClaude();
  const gone = await until(() => P.pv("!MalusTable.tableUser()"), 20000, 100);
  check(gone, "1. the player's window sees that no window is the table while the only Gamemaster window reloads");
  // the new page's lines for the DM stay in it, from the moment it can say any (the test's own is no turn of the DM's)
  const hush = until(() => hidden("globalThis.MalusTests ? (MalusTests.quiet = true) : false"), 90000, 150);
  const rolled = rolls("1.", 90000, () => hidden("globalThis.MalusTests?.lines ?? []")).catch((e) => fail("1. the roll", e.message));
  check(await back, "1. the hidden login is back");
  await hush;
  await rolled;
  const r = await P.pv(report), at = r.told.map((t) => `${secs(t.at - t0)}: ${t.text}`);
  info(`1. what the player read, counted from the reload: ${at.join(" | ") || "nothing"}`);
  check(r.told.some((t) => /(still loading|gone for the moment).*goes through by itself/.test(t.text)), "1. the player was told that the roll waits", at);
  check(r.told.filter((t) => /has gone through/.test(t.text)).length === 1 && !r.told.some((t) => /did not reach/.test(t.text)), "1. and then, once, that it has gone through", at);
}

async function part2() {
  const gm = cast.other;
  await ev(source({ KEY, gm }));
  await P.pv(source({ KEY, gm }));
  await quiet();
  check((await give(cast.id)).state === "owed", "2. the player's character owes a test");
  X = playerWindow({ port: 9352, ready: "!!globalThis.MalusTable", before: source({ KEY, gm }) });
  const opening = X.open(gm).then(() => null, (e) => e);
  const connected = await until(() => ev(`game.users.getName(${JSON.stringify(gm)}).active ? Date.now() : 0`), 60000, 100);
  if (!connected) { fail("2. the second Gamemaster window connects", String(await opening)); return; }
  await P.pv(`(() => { let n = 0; const go = () => { const m = { n: ++n }; __tw.sent.push({ n, at: Date.now() }); MalusTable.press(${JSON.stringify(KEY)}, m, { what: "your test press" }); }; go(); window.__twPress = setInterval(go, 2000); return true; })()`);
  // the world changes while that page loads, from this login: which of the changes does it know afterwards?
  await ev(`(() => { let n = 0; window.__twFlag = setInterval(() => { n++; game.user.setFlag("world", "tableWindowTest", { ["k" + n]: Date.now() }).catch(() => {}); }, 500); return true; })()`);
  await sleep(4000);
  const rolledAt = await rolls("2.", 5000);
  info(`2. rolled ${secs(rolledAt - connected)} after the second window connected`);
  check(rolledAt - connected < 20000, "2. that was in the first 20 seconds of its load", rolledAt - connected);
  const failed = await opening;
  if (failed) { fail("2. the second Gamemaster window opens", failed.message); return; }
  await until(() => X.pv("!!window.__tw?.inAt"), 90000);
  await sleep(8000);
  await P.pv("clearInterval(window.__twPress)"); await ev("clearInterval(window.__twFlag)");
  await sleep(4000);
  const [h, x, p] = [await ev(report), await X.pv(report), await P.pv(report)];
  info(`2. its scripts were in ${secs(x.inAt - connected)} after it connected`);
  check(h.state.table === gm && x.state.table === gm && p.state.table === gm && x.state.me && !h.state.me, "2. then it is the table, for all three windows", { hidden: h.state, second: x.state, player: p.state });
  const off = tableFrom(h, false), on = tableFrom(x);
  check(off !== null && on !== null && off <= on + 100 && h.turns.filter((t) => !t.me && t.at > connected).length === 1 && x.turns.filter((t) => t.me).length === 1,
    "2. the table changed hands once, and never were two windows the table", { hidden: h.turns, second: x.turns });
  info(`2. no window was the table for ${secs(on - off)}`);
  const all = [...h.took, ...x.took].map((t) => t.n).sort((a, b) => a - b);
  check(JSON.stringify(all) === JSON.stringify(p.sent.map((s) => s.n)), `2. each of the ${p.sent.length} presses was done once, by one window`, { sent: p.sent.length, hidden: h.took.map((t) => t.n), second: x.took.map((t) => t.n) });
  const waits = [...h.took, ...x.took].map((t) => t.at - p.sent.find((s) => s.n === t.n).at);
  info(`2. ${h.took.length} by the hidden login, ${x.took.length} by the second window; the longest wait ${secs(Math.max(0, ...waits))}`);
  info(`2. what the player read: ${p.told.map((t) => t.text).join(" | ") || "nothing"}`);
  const kept = await ev("Object.keys(game.user.getFlag('world', 'tableWindowTest') ?? {})"), knows = await X.pv("Object.keys(game.users.getName('Claude').getFlag('world', 'tableWindowTest') ?? {})");
  const missed = kept.filter((k) => !knows.includes(k));
  info(`2. MEASURED: of ${kept.length} changes to the world made while that window loaded and just after, it does not know ${missed.length}${missed.length ? ` (${missed.join(", ")}; one every half second from its connection)` : ""}`);
  // and it goes: the hidden login is the table again at once
  await X.close();
  const took = await until(() => ev("MalusTable.tableGM() ? 1 : 0"), 15000, 100);
  check(took, "2. it closes: the hidden login is the table again");
  await P.pv(`MalusTable.press(${JSON.stringify(KEY)}, { n: 999 }, { what: "your test press" })`);
  check(await until(() => ev("__tw.took.filter((t) => t.n === 999).length === 1"), 8000), "2. and it takes the next press");
}

async function part3() {
  const him = JSON.stringify(his), active = () => ev(`!!game.users.getName(${him}).active`);
  const state = () => ev("MalusTests.ask('state')", 20000);
  check((await state()).user === his, `3. ${his}'s window is the table`, (await state()).user);
  check((await give(cast.id)).state === "owed", "3. the player's character owes a test");
  await quiet();
  info(`3. NOW: press F5 once in the Gamemaster window (${his}), and log in there again if it asks. The test waits 3 minutes`);
  if (!(await until(async () => !(await active()), 180000, 100))) { fail("3. nobody pressed F5"); return; }
  const back = await until(async () => ((await active()) ? Date.now() : 0), 180000, 100);
  if (!back) { fail("3. the Gamemaster window did not come back"); return; }
  await sleep(3000);
  const at = await rolls("3.", 8000);
  info(`3. rolled ${secs(at - back)} after the Gamemaster window connected`);
  check(at - back < 20000, "3. that was in the first 20 seconds of its load", at - back);
  const over = await until(() => ev(`MalusTable.state().table === ${him} ? Date.now() : 0`), 100000, 100);
  check(over, "3. then his window is the table again");
  if (!over) return;
  info(`3. his window took the table ${secs(over - back)} after it connected`);
  check(over - back < 85000, "3. it said so itself (90 seconds: it runs a module from before this build, reload-gm.mjs --check)", over - back);
  const h = await ev(report);
  check(h.turns.filter((t) => !t.me && t.at > back).length === 1, "3. the table changed hands once", h.turns);
  await sleep(3000);
  await ev("MalusTests.ask('quiet', true)", 20000);
  check((await give(cast.id)).state === "owed", "3. a second test is owed");
  await rolls("3. in his window:", 10000, async () => (await state()).lines);
  await ev("MalusTests.ask('quiet', false)", 20000);
}
