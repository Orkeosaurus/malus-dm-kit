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
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
export const ev = (expr, ms = 60000) => evaluate(found.page, expr, ms);
// run fn(arg) in the hidden login's page; fn must be self-contained (it is sent as source text)
export const inPage = (fn, arg = null, ms = 120000) => ev(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);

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

// reload the hidden login's page and wait for the world in it (and its canvas on `sceneId`, when given)
export async function reloadClaude(sceneId = null) {
  let was = null;
  try { was = await ev("performance.timeOrigin", 5000); } catch {}
  try { await ev("setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch {}
  const end = Date.now() + 120000;
  while (Date.now() < end) {
    await sleep(1500);
    const p = await findGamePage();
    if (!p.page) continue;
    try {
      const r = await evaluate(p.page, `(() => ({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready,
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
