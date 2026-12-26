// A test the DM offers belongs to the PC it names (thread "Add ready checks and emotes, fix roll claiming",
// 2026-11-20; brief project-files/briefs/ready-check-bubbles-rolls.md part C; code malus-narrator/offers.js and
// panel.js): the real test in Foundry, for the PC step. Run from the clone's top folder, with no player in the game:
//   node dm-kit/build-test/roll-offers/test-roll-offers.mjs
//   add --reload to let it reload the hidden Claude login while players are in (its Foundry tools drop ~20 s).
// Needs: Foundry up with the Malus world, Malus Narrator active, the hidden Claude login (Edge, CDP 9333), the push
// taken in (the narrator module is a link, so no deploy).
// It logs "Dustin (Player)" in from a brand-new headless Edge profile and, in that real page, feeds made-up DM
// replies and roll entries to the panel's own offer tracking (globalThis.MalusOffers, panel.js), then reads the gold
// Roll buttons in his panel. In the hidden Claude login it checks that a GM may roll a named offer from that PC's
// sheet with the DM's settings. It sends nothing to the bridge or the DM, changes nothing in the world and posts
// nothing in the chat; the buttons it made go when that browser closes. Last, it counts the DM's "> Test" lines
// with and without a name in the newest panel logs (numbers only).
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const PLAYER = "Dustin (Player)";
const BUILD = "roll-offers 2026-11-20";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PLAYER_PORT = 9338;
const SETTLE_MS = 6000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));

const STATE = `(() => {
  const isPC = (a) => a.type === "character" && (a.hasPlayerOwner || a.id === game.users.find((u) => u.isGM && u.name !== "Claude")?.character?.id);
  return {
    ready: !!game?.ready, world: game.world?.id ?? null, self: game.user?.name ?? null, isGM: !!game.user?.isGM,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    playerId: game.users.getName(${JSON.stringify(PLAYER)})?.id ?? null,
    narrator: !!game.modules.get("malus-narrator")?.active,
    build: globalThis.MalusOffers?.build ?? null,
    pcs: game.actors.filter(isPC).filter((a) => !a.getFlag("world", "tutorialCopy")).map((a) => ({ id: a.id, name: a.name })),
    copies: game.actors.filter((a) => a.type === "character" && a.getFlag("world", "tutorialCopy")).map((a) => ({ id: a.id, name: a.name })),
    sandbox: !!canvas?.scene?.getFlag?.("world", "tutorial"), scene: canvas?.scene?.name ?? null,
  };
})()`;
const list = (a) => (a?.length ? a.join(", ") : "none");
const first = (n) => String(n ?? "").split(/[\s(]+/)[0];

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }

async function reloadClaude() {
  let was = null;
  try { was = await evaluate(found.page, "performance.timeOrigin", 5000); } catch {}
  try { await evaluate(found.page, "setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch {}
  const end = Date.now() + 90000;
  while (Date.now() < end) {
    await sleep(1500);
    const p = await findGamePage();
    if (!p.page) continue;
    try {
      const r = await evaluate(p.page, "(() => ({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in }))()", 5000);
      if (!r || r.origin === was || !r.ready) continue;
      found.page = p.page;
      await sleep(SETTLE_MS);
      return await evaluate(found.page, STATE, 15000);
    } catch {}
  }
  return null;
}

// ---------- 1. the table ----------
let s = await evaluate(found.page, STATE, 15000);
console.log(`world ${s.world}, this login ${s.self}, players in the game: ${list(s.players)}, scene ${s.scene}${s.sandbox ? " (sandbox)" : ""}`);
if (s.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (!s.narrator) { console.log("FAIL Malus Narrator is not active in the world"); process.exit(1); }
if (s.build !== BUILD) {
  if (s.players.length && !process.argv.includes("--reload")) {
    console.log(`FAIL the hidden Claude login still runs an older narrator module, and players are in the game (${list(s.players)}).`
      + "\n     Run again with --reload to reload it now, or after the game.");
    process.exit(1);
  }
  info("the hidden Claude login runs an older narrator module: reloading it");
  s = await reloadClaude();
  if (!s) { console.log("FAIL the hidden Claude login did not come back within 90 s of its reload"); process.exit(1); }
}
check(s.build === BUILD, "1. the hidden Claude login runs the pushed panel (offers.js)", s.build);
check(s.pcs.length >= 2, `1. at least two player characters to test with (${list(s.pcs.map((p) => p.name))})`, s.pcs);
if (s.pcs.length < 2) { console.log(`${fails} check(s) FAILED`); process.exit(1); }

// ---------- 2. the GM login may roll a named offer from that PC's own sheet ----------
{
  const pcs = s.sandbox ? s.copies : s.pcs;
  const a = pcs[0], b = pcs[1];
  const r = await evaluate(found.page, `(() => {
    const O = globalThis.MalusOffers; O.clear();
    O.feed({ role: "dm", text: ${JSON.stringify(`> Test for ${first(a?.name)}: Perception, Hard (-20)`)} });
    const out = { named: O.preset(${JSON.stringify(a?.id)}, "skill", "Perception"), other: O.preset(${JSON.stringify(b?.id)}, "skill", "Perception"),
      skill: O.preset(${JSON.stringify(a?.id)}, "skill", "Athletics") };
    O.clear();
    return out;
  })()`, 15000).catch((e) => ({ error: String(e?.message ?? e) }));
  check(r.named === true, `2. on the GM login a roll of ${first(a?.name)}'s Perception from the sheet gets the DM's settings`, r);
  check(r.other === false, `2. on the GM login ${first(b?.name)}'s Perception does not take ${first(a?.name)}'s offer`, r);
  check(r.skill === false, "2. another skill does not take the offer", r);
}

// ---------- 3. a player's own panel, in a brand-new browser ----------
if (s.players.includes(PLAYER)) info(`3. ${PLAYER} is logged in already, so the fresh-browser check was skipped`);
else await freshPlayer().catch((e) => fail("3. the fresh-browser player check ran", String(e?.message ?? e)));

// ---------- 4. last night's DM: named and unnamed test lines ----------
countLines();

console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
process.exit(fails ? 1 : 0);

async function freshPlayer() {
  if (!s.playerId) throw new Error(`no user "${PLAYER}" in the world`);
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-offers-test-"));
  const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PLAYER_PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1280,800", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore", detached: false });
  try {
    const pageAt = async (prefix) => {
      for (let i = 0; i < 60; i++) {
        try { const ps = await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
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
      const o = [...s.options].find((o) => o.value === ${JSON.stringify(s.playerId)} || o.textContent.trim() === ${JSON.stringify(PLAYER)});
      if (!o) return "no ${PLAYER} on the join form";
      if (o.disabled) return "${PLAYER} is already logged in";
      s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(300);
      (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
      return "joining";
    })()`, 30000);
    if (joined !== "joining") throw new Error(joined);
    const page = await pageAt(`${FOUNDRY}/game`);
    let ready = false;
    for (let i = 0; i < 90 && !ready; i++) { ready = await evaluate(page, "!!globalThis.game?.ready && !!globalThis.MalusOffers", 5000).catch(() => false); if (!ready) await sleep(1000); }
    if (!ready) throw new Error(`${PLAYER} did not reach the game with the panel within 90 s`);
    await sleep(SETTLE_MS);
    const me = await evaluate(page, "globalThis.MalusOffers.pc()", 5000);
    if (!me) throw new Error(`${PLAYER} plays no PC in this window`);
    const mine = first(me);
    const other = first((s.pcs.find((p) => first(p.name) !== mine) ?? {}).name);
    info(`3. ${PLAYER} plays ${me}; the other PC used: ${other}`);
    // each step: what goes in, then how many gold buttons his panel shows
    const steps = [
      ["a test named for another PC shows him no button", { role: "dm", text: `> Test for ${other}: Perception, Hard (-20)` }, 0],
      ["a test named for his PC shows him one", { role: "dm", text: `> Test for ${mine}: Perception, Hard (-20)` }, 1],
      ["another PC's roll of the same test leaves his button", { role: "roll", text: `${other} rolled Perception: 12 against 40, +2 SL, Success.` }, 1],
      ["his own roll of it takes it away", { role: "roll", text: `${mine} rolled Perception: 55 against 40, -1 SL, Failure.` }, 0],
      ["an unnamed test whose paragraph names another PC shows him none", { role: "dm", text: `${other}, the floorboard creaks under you.\n> Test: Stealth, Challenging` }, 0],
      ["an unnamed test whose paragraph names his PC shows him one", { role: "dm", text: `${mine}, the floorboard creaks under you.\n> Test: Stealth, Challenging` }, 1],
      ["a test for two PCs, his among them, shows him one", { role: "dm", text: `> Test for ${other} and ${mine}: Cool, Challenging` }, 1],
      ["a test for everyone shows him one", { role: "dm", text: "> Test for everyone: Cool, Challenging" }, 1],
      ["on a test for everyone another PC's roll leaves his", { role: "roll", text: `${other} rolled Cool: 12 against 40, +2 SL, Success.` }, 1],
      ["on a test for everyone his own roll takes his away", { role: "roll", text: `${mine} rolled Cool: 12 against 40, +2 SL, Success.` }, 0],
      ["a world roll for another PC shows him none", { role: "dm", text: `> Roll for ${other}: 1d10, the road's luck` }, 0],
      ["a world roll for his PC shows him one", { role: "dm", text: `> Roll for ${mine}: 1d10, the road's luck` }, 1],
    ];
    await evaluate(page, "globalThis.MalusOffers.clear()", 5000);
    for (const [what, entry, want] of steps) {
      const got = await evaluate(page, `globalThis.MalusOffers.feed(${JSON.stringify(entry)})`, 5000).catch((e) => ({ error: String(e) }));
      check(Array.isArray(got) && got.length === want, `3. ${what}`, got);
    }
    await evaluate(page, "globalThis.MalusOffers.clear()", 5000).catch(() => {});
  } finally {
    try {
      const v = await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
    } catch {}
    try { child.kill(); } catch {}
    await sleep(2000);
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); info("3. the headless player browser is closed and its profile folder deleted"); }
    catch { info(`3. the headless player browser is closed; its profile folder stays in the temp folder: ${dir}`); }
  }
}

function countLines() {
  const files = [];
  for (const d of ["dm-kit/panel", "dm-kit/panel/logs"]) {
    try { for (const f of fs.readdirSync(d)) if (/^(state(-tutorial)?|session-.*|tutorial-.*)\.json$/.test(f)) files.push(path.join(d, f)); } catch {}
  }
  const recent = files.map((f) => ({ f, t: fs.statSync(f).mtimeMs })).filter((x) => Date.now() - x.t < 3 * 86400e3);
  let named = 0, unnamed = 0;
  for (const { f } of recent) {
    let st; try { st = JSON.parse(fs.readFileSync(f, "utf8")); } catch { continue; }
    for (const e of st.history ?? []) {
      if (e.role !== "dm") continue;
      for (const line of String(e.text ?? "").split("\n")) {
        const m = line.trim().match(/^>\s*\**\s*Test(\s+for\s+[^:*]+?)?\s*\**\s*:/i);
        if (m) m[1] ? named++ : unnamed++;
      }
    }
  }
  info(`4. the DM's test lines in the panel logs of the last 3 days (${recent.length} file(s)): ${named} named who rolls, ${unnamed} named nobody`);
}
