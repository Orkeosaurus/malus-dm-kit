// Every player character speaks Reikspiel and its species' native tongue in Polyglot's chat languages, and the
// language box starts on Reikspiel (thread "Give everyone Reikspiel in chat languages", 2026-11-20; code:
// malus-narrator/common-tongue.js): the real test in Foundry, for the PC step.
// Run from the clone's top folder:
//   node dm-kit/build-test/common-tongue/test-common-tongue.mjs              (with a fresh-browser player check)
//   node dm-kit/build-test/common-tongue/test-common-tongue.mjs --no-player  (the hidden Claude login only)
//   add --reload to let it reload the hidden Claude login while players are in the game (the DM's Foundry tools
//   drop for about 20 seconds); without players it reloads that login by itself when it runs an older module.
// Needs: Foundry up with the Malus world, Polyglot and Malus Narrator active, the hidden Claude login (Edge, CDP
// 9333), the push taken in (the narrator module is a link, so no deploy).
// It reads each player character's languages as Polyglot works them out, checks that every one of them speaks the
// common tongue and its species' native tongue (a Dwarf Khazalid, an Elf Elthárin, a Halfling Mootish, when Polyglot
// lists it) and keeps the Language skills on its sheet, and checks the GM's language box lists every player
// under the common tongue. Then (unless --no-player, or that player is already logged in) it logs "Dustin (Player)"
// in from a brand-new headless Edge profile and checks his own language box: Reikspiel there, chosen at the start,
// next to his PC's own languages. It closes that browser and deletes the profile folder it made in the temp folder.
// It changes nothing in the world and posts nothing in the chat. Every other window (the Gamemaster's, each
// player's) picks the change up on its next load (F5).
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const PLAYER = "Dustin (Player)";
const VERSION = 2;                                       // common-tongue.js VERSION this test is for
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PLAYER_PORT = 9337;
const SETTLE_MS = 6000;                                   // after "ready": Polyglot reads the compendium, then the box
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what} (at ${new Date().toTimeString().slice(0, 8)})${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));

// What a Foundry page says about Polyglot and its languages, read in that page.
const STATE = `(() => {
  const pg = game.polyglot, provider = pg?.provider;
  let regex = "Language"; try { regex = game.settings.get("polyglot", "LanguageRegex") || regex; } catch {}
  const sheetRe = new RegExp(regex + "\\\\s*\\\\((.+)\\\\)", "i");
  const label = (k) => provider?.languages?.[k]?.label ?? k;
  const pcs = game.actors.filter((a) => a.type === "character" && a.hasPlayerOwner).map((a) => {
    let spoken = [], written = [], error = null;
    try { const [s, w] = pg.getUserLanguages([a]); spoken = [...s].sort(); written = [...w].sort(); } catch (e) { error = String(e?.message ?? e); }
    const sheet = a.items.filter((i) => sheetRe.test(i.name)).map((i) => i.name.match(sheetRe)[1].trim().toLowerCase()).sort();
    const owners = game.users.filter((u) => !u.isGM && a.testUserPermission(u, "OWNER")).map((u) => u.name);
    return { name: a.name, owners, sheet, spoken, written, error, species: String(a.system?.details?.species?.value ?? "") };
  });
  let box = null;
  try {
    if (pg?.tomSelect) {
      pg.updateUserLanguages();
      const opts = pg.tomSelect.options ?? {};
      box = { value: pg.tomSelect.getValue?.() ?? null, options: Object.keys(opts).sort(),
        users: Object.fromEntries(Object.entries(opts).map(([k, o]) => [k, (o.users ?? []).map((u) => u.userName)])) };
    }
  } catch (e) { box = { error: String(e?.message ?? e) }; }
  return {
    ready: !!game?.ready, world: game.world?.id ?? null, self: game.user?.name ?? null, isGM: !!game.user?.isGM,
    character: game.user?.character?.name ?? null,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    playerId: game.users.getName(${JSON.stringify(PLAYER)})?.id ?? null,
    narrator: !!game.modules.get("malus-narrator")?.active,
    polyglot: game.modules.get("polyglot")?.active ? (game.modules.get("polyglot").version ?? "?") : null,
    provider: provider?.id ?? provider?.constructor?.name ?? null,
    defaultLanguage: pg?.defaultLanguage ?? null, label: label(globalThis.MalusCommonTongue?.lang ?? ""),
    marker: globalThis.MalusCommonTongue ?? null,
    known: pg?.knownLanguages ? [...pg.knownLanguages].sort() : null,
    understood: (() => { try { return pg?.isLanguageknownOrUnderstood?.(globalThis.MalusCommonTongue?.lang ?? "") ?? null; } catch { return null; } })(),
    langs: Object.keys(provider?.languages ?? {}),
    pcs, box, origin: performance.timeOrigin,
  };
})()`;
const list = (a) => (a?.length ? a.join(", ") : "none");
// Core pp. 35-37 and 124, written out here apart from the module's own table: species word -> native tongue.
const NATIVE = [[/dwarf/i, "khazalid"], [/elf/i, "eltharin"], [/halfling/i, "mootish"], [/gnome/i, "ghassally"], [/ogre/i, "grumbarth"]];
const plain = (x) => String(x ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }

// The hidden Claude login keeps the modules it loaded until it reloads, so it reloads to run the pushed module.
async function reloadClaude() {
  let was = null;
  try { was = await evaluate(found.page, "performance.timeOrigin", 5000); } catch { /* the wait below still needs a new page */ }
  try { await evaluate(found.page, "setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch { /* the page goes away */ }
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
    } catch { /* still loading */ }
  }
  return null;
}

// ---------- 1. the table ----------
let s = await evaluate(found.page, STATE, 15000);
console.log(`world ${s.world}, this login ${s.self}, players in the game: ${list(s.players)}, Polyglot ${s.polyglot ?? "off"} (${s.provider ?? "no provider"})`);
if (s.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (!s.narrator) { console.log("FAIL Malus Narrator is not active in the world"); process.exit(1); }
if (!s.polyglot) { console.log("FAIL Polyglot is not active, so there is no language box to fix"); process.exit(1); }
if ((s.marker?.version ?? 1) < VERSION) {
  if (s.players.length && !process.argv.includes("--reload")) {
    console.log(`FAIL the hidden Claude login still runs the older narrator module, and players are in the game (${list(s.players)}).`
      + "\n     Run again with --reload to reload it now (the DM's Foundry tools drop for about 20 seconds), or after the game.");
    process.exit(1);
  }
  info("the hidden Claude login runs an older narrator module: reloading it");
  s = await reloadClaude();
  if (!s) { console.log("FAIL the hidden Claude login did not come back within 90 s of its reload"); process.exit(1); }
}
check((s.marker?.version ?? 0) >= VERSION, `1. the hidden Claude login runs the pushed narrator module (common-tongue.js version ${VERSION})`, s.marker);
const lang = s.marker?.lang ?? "";
check(lang === "reikspiel", "1. the common tongue is Reikspiel (Polyglot's Default Language, else the WFRP4e default)",
  `${JSON.stringify(lang)}; Polyglot's own default language: ${JSON.stringify(s.defaultLanguage)}`);

// ---------- 2. each player character, as Polyglot works out its languages ----------
check(s.pcs.length > 0, "2. there are player characters to read", s.pcs);
for (const pc of s.pcs) {
  info(`2. ${pc.name} (${list(pc.owners)}, species ${JSON.stringify(pc.species)}): sheet ${list(pc.sheet)}; speaks ${list(pc.spoken)}; reads ${list(pc.written)}${pc.error ? `; error: ${pc.error}` : ""}`);
  check(!pc.error && pc.spoken.includes(lang), `2. ${pc.name} speaks ${s.label || lang}`, pc);
  const native = NATIVE.find(([re]) => re.test(pc.species))?.[1];
  const listed = native && s.langs.find((k) => plain(k) === native);
  if (!native) info(`2. ${pc.name}: no native tongue besides the common one for species ${JSON.stringify(pc.species)}`);
  else if (!listed) info(`2. ${pc.name}: native tongue ${native} is not in Polyglot's language list, so it can't be given`);
  else check(pc.spoken.includes(listed), `2. ${pc.name} speaks the native tongue ${listed} (species ${pc.species})`, pc.spoken);
  const lost = pc.sheet.filter((l) => !pc.spoken.includes(l));
  check(!lost.length, `2. ${pc.name} keeps the Language skills on the sheet (${list(pc.sheet)})`, `lost: ${list(lost)}`);
}

// ---------- 3. the GM's language box: every player under the common tongue ----------
if (!s.box) info("3. this window has no language box (the chat sidebar isn't drawn here): skipped");
else if (s.box.error) fail("3. the GM's language box could be read", s.box.error);
else {
  const owners = [...new Set(s.pcs.flatMap((pc) => pc.owners))];
  const under = s.box.users?.[lang] ?? [];
  info(`3. the GM's box lists under ${s.label || lang}: ${list(under)} (players who own a PC: ${list(owners)})`);
  check(s.box.options.includes(lang), `3. the GM's language box offers ${s.label || lang}`, s.box.options);
  check(owners.every((o) => under.includes(o)), `3. the GM's box shows every player knows ${s.label || lang}`, { under, owners });
}

// ---------- 4. a player's own box, in a brand-new browser ----------
if (process.argv.includes("--no-player")) info("4. the fresh-browser player check was skipped (--no-player)");
else if (s.players.includes(PLAYER)) info(`4. ${PLAYER} is logged in already, so the fresh-browser check was skipped: look at his language box after his F5`);
else await freshPlayer().catch((e) => fail("4. the fresh-browser player check ran", String(e?.message ?? e)));

console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
process.exit(fails ? 1 : 0);

async function freshPlayer() {
  if (!s.playerId) throw new Error(`no user "${PLAYER}" in the world`);
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-tongue-test-"));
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
    // Foundry v14's join form, filled as dm-kit/build-test/welcome-quiet/test-welcome-quiet.mjs does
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
    const game_ = await pageAt(`${FOUNDRY}/game`);
    let ready = false;
    for (let i = 0; i < 90 && !ready; i++) { ready = await evaluate(game_, "!!globalThis.game?.ready", 5000).catch(() => false); if (!ready) await sleep(1000); }
    if (!ready) throw new Error(`${PLAYER} did not reach the game within 90 s`);
    await sleep(SETTLE_MS);
    const p = await evaluate(game_, STATE, 15000);
    const mine = s.pcs.find((pc) => pc.name === p.character);
    info(`4. ${p.self} plays ${p.character ?? "no PC"}: knows ${list(p.known)}; the box offers ${list(p.box?.options)} and starts on ${JSON.stringify(p.box?.value)}`);
    check(p.self === PLAYER && !p.isGM, `4. a brand-new headless Edge is in the game as ${PLAYER}`, p.self);
    check(!!p.known?.includes(lang), `4. ${PLAYER} knows ${s.label || lang} in his own window`, p.known);
    check(!mine || mine.sheet.every((l) => p.known?.includes(l)), `4. ${PLAYER} still knows his PC's own languages (${list(mine?.sheet)})`, p.known);
    check(p.understood === true, `4. ${s.label || lang} messages read as plain text in his window`, p.understood);
    if (!p.box) info("4. his window drew no language box (the chat sidebar was closed): the box checks were skipped");
    else {
      check(p.box.options?.includes(lang), `4. his language box offers ${s.label || lang}`, p.box);
      check(p.box.value === lang, `4. his language box starts on ${s.label || lang}`, p.box.value);
    }
  } finally {
    try {
      const v = await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
    } catch { /* already gone */ }
    try { child.kill(); } catch {}
    await sleep(2000);
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); info("4. the headless player browser is closed and its profile folder deleted"); }
    catch { info(`4. the headless player browser is closed; its profile folder stays in the temp folder: ${dir}`); }
  }
}
