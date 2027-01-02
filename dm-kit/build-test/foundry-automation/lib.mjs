// Shared by read-world.mjs (#64) and round-end-trial.mjs (#67), map #60 "let the system do every rule it can": the
// hidden Claude login (tools/claude-login.mjs), a page call that runs a function in it, a reload of that login, and
// the output lines. Run the scripts from the clone's top folder (tools/claude-login.mjs is found from there).
// Output: FACT lines (what was seen), INFO lines (context), FAIL lines (the run could not do what it set out to).
import path from "node:path";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
export const fact = (id, what) => console.log(`FACT ${id} ${what}`);
export const info = (what) => console.log(`INFO ${what}`);
export const fail = (what, got) => {
  fails++;
  console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`);
};
export const failures = () => fails;
export const finish = (label = "run") => {
  console.log(fails ? `${fails} step(s) FAILED in this ${label}` : `the ${label} ran to the end`);
  process.exit(fails ? 1 : 0);
};
export const j = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };

let found = await findGamePage();
export const ev = (expr, ms = 60000) => evaluate(found.page, expr, ms);
// run fn(arg) in the hidden login's page; fn must be self-contained (it is sent as source text)
export const inPage = (fn, arg = null, ms = 120000) => ev(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);

// the core pack's Critical Wound to the head whose own script puts this injury on ("Amputated Eye"): its uuid, or null. Read
// from the head's table in the hidden login, so no wound's name is written in a test
export const headWoundThatBrings = (injury) => inPage(async (injury) => {
  const row = game.packs.get("wfrp4e-core.items")?.index.find((i) => i.type === "injury" && i.name === injury); if (!row) return null;
  const scripts = game.wfrp4e.config.effectScripts ?? {}, of = (s) => { const k = /^\[Script\.(\w+)\]$/.exec(String(s ?? "").trim())?.[1]; return String(k ? scripts[k] ?? "" : s ?? ""); };
  for (const r of game.wfrp4e.tables.findTable("crithead")?.results ?? []) {
    let it = null;
    try { it = r.documentUuid ? await fromUuid(r.documentUuid) : null; } catch { it = null; }
    if (it?.effects?.some((e) => (e.system?.scriptData ?? []).some((s) => of(s.script).includes(row._id)))) return it.uuid;
  }
  return null;
}, injury);

export const STATE = `(() => ({ world: game.world?.id ?? null, ready: !!game.ready, self: game.user?.name, gm: !!game.user?.isGM,
  players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
  gms: game.users.filter((u) => u.active && u.isGM).map((u) => u.name),
  active: game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null }))()`;

// the table must be the Malus world with no player in (the PC step's rule; workflow rule 4)
export async function table() {
  const s = await ev(STATE);
  if (s.world !== "malus" || !s.ready) { console.log(`FAIL the Malus world is not running in the hidden login (${j(s)})`); process.exit(1); }
  if (!s.gm) { console.log(`FAIL the hidden login (${s.self}) is not a GM`); process.exit(1); }
  if (s.players.length) { console.log(`FAIL players are in the game (${s.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
  return s;
}

// The hidden login's page when it is out of the world (on /join): PC step 2 (2026-11-25) left it there after a reload,
// with game-on answering "unknown" until it was started again. This joins as Claude the way dm-kit/panel/claude-login.mjs
// does (the passwordless Claude user only, picked from the join form).
const FOUNDRY = "http://localhost:30000", CDP = "http://127.0.0.1:9333";
const JOIN = `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
  const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
  if (!s) return "no join form at " + location.pathname;
  const o = [...s.options].find((o) => o.textContent.trim() === "Claude");
  if (!o) return "no Claude user";
  if (o.disabled) return "Claude already logged in";
  s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
  await sleep(300);
  document.querySelector("button[name=join]").click();
  return "joining";
})()`;
export async function joinIfOut() {
  let pages;
  try { pages = await (await fetch(`${CDP}/json`, { signal: AbortSignal.timeout(4000) })).json(); } catch { return "the hidden login's browser does not answer"; }
  const p = pages.find((x) => x.type === "page" && x.url.startsWith(FOUNDRY) && !x.url.startsWith(`${FOUNDRY}/game`));
  if (!p) return null;
  try { return `${new URL(p.url).pathname}: ${await evaluate(p, JOIN, 30000)}`; } catch (e) { return `${p.url}: ${e.message}`; }
}

// reload the hidden login's page and wait for the world in it (and its canvas on `sceneId`, when given); a page left
// on the join page is joined again
export async function reloadClaude(sceneId = null) {
  let was = null;
  try { was = await ev("performance.timeOrigin", 5000); } catch {}
  try { await ev("setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch {}
  const end = Date.now() + 150000;
  let lastJoin = 0;
  while (Date.now() < end) {
    await sleep(1500);
    if (Date.now() - lastJoin > 15000) {
      const jn = await joinIfOut();
      if (jn) { lastJoin = Date.now(); info(`the hidden login was out of the world: ${jn}`); }
    }
    const p = await findGamePage();
    if (!p.page) continue;
    try {
      const r = await evaluate(p.page, `(() => ({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in,
        scene: globalThis.canvas?.ready ? canvas.scene?.id ?? null : null }))()`, 5000);
      if (!r || r.origin === was || !r.ready) continue;
      if (sceneId && r.scene !== sceneId) continue;
      found = p;
      await sleep(4000);
      return true;
    } catch {}
  }
  return false;
}

// at the start: a hidden login left on the join page is joined again (up to a minute), else the run stops
if (!found.page) {
  const jn = await joinIfOut();
  if (jn) {
    info(`the hidden login was out of the world: ${jn}`);
    for (let i = 0; i < 40 && !found.page; i++) { await sleep(1500); const p = await findGamePage(); if (p.page) found = p; }
    for (let i = 0; i < 40; i++) { try { if (await ev("!!globalThis.game?.ready", 5000)) break; } catch {} await sleep(1500); }
  }
  if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
}
