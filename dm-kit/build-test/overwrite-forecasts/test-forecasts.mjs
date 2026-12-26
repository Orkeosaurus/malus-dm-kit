// Simple Weather's "Overwrite existing forecasts?" prompt is answered No at any time (thread "Stop the overwrite
// weather prompt", 2026-11-26; code malus-narrator/space.js, mock tests tools/test/space.test.mjs). The real check, for
// the PC step. Run from the clone's top folder with no player in the game, after the sync, the deploy check and
// node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale:
//   node dm-kit/build-test/overwrite-forecasts/test-forecasts.mjs
// It reloads the hidden Claude login's page (so it runs the files on disk), then in that page:
// 1. no date switch is under way (MalusSpace.jumping false), so the answer cannot come from the old jump-only rule;
// 2. Foundry's own Dialog.confirm with Simple Weather's own title and text (as its generateForecast() asks) resolves
//    No within 5 s, by itself, and the module logs "kept the forecasts" (the new code path; the old one logged
//    "the hidden login");
// 3. no forecast prompt is left open in that page.
// Dustin's Gamemaster window runs the same code with no login check; reload-gm.mjs is what puts the new files there.
// What it changes: nothing in the world (the dialog is answered No and nothing reads the answer).
// Prints PASS / FAIL lines; exit 0 when every check passed, else 1.
import path from "node:path";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (ok, what, got) => { console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok ? "" : `: ${JSON.stringify(got)}`}`); if (!ok) fails++; };

let { page, why } = await findGamePage();
if (!page) { console.log(`FAIL ${why}`); process.exit(1); }

async function reloadClaude() {
  let was = null;
  try { was = await evaluate(page, "performance.timeOrigin", 5000); } catch { /* a new page is waited for below */ }
  try { await evaluate(page, "setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch { /* the page goes away */ }
  const until = Date.now() + 90000;
  while (Date.now() < until) {
    await sleep(1500);
    const f = await findGamePage();
    if (!f.page) continue;
    page = f.page;
    try {
      const r = await evaluate(page, "(() => ({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in, space: !!globalThis.MalusSpace }))()", 5000);
      if (r && r.origin !== was && r.ready && r.space) { await sleep(3000); return true; }
    } catch { /* still loading */ }
  }
  return false;
}

const players = await evaluate(page, "game.users.filter((u) => u.active && !u.isGM).map((u) => u.name)", 5000);
if (players?.length) { console.log(`FAIL a player is logged in (${players.join(", ")}): run it again once they leave`); process.exit(1); }
check(await reloadClaude(), "0. the hidden Claude login's page reloaded and is back in the world");

const r = await evaluate(page, `(async () => {
  const swOn = !!game.modules.get("simple-weather")?.active;
  const jumping = !!globalThis.MalusSpace?.jumping;
  const L = (k) => game.i18n.localize("swr.labels." + k);
  const logs = [];
  const orig = console.log;
  console.log = (...a) => { logs.push(a.map(String).join(" ")); return orig.apply(console, a); };
  let answer;
  try {
    answer = await Promise.race([
      Dialog.confirm({ title: L("overwriteDialogTitle"), content: L("overwriteDialogContent"), rejectClose: false, defaultYes: true }),
      new Promise((res) => setTimeout(() => res("no answer in 5 s"), 5000)),
    ]);
  } finally { console.log = orig; }
  await new Promise((res) => setTimeout(res, 500));
  const open = [...Object.values(ui.windows ?? {}), ...(foundry.applications?.instances?.values?.() ?? [])]
    .filter((a) => /forecast/i.test(String(a?.title ?? a?.options?.window?.title ?? ""))).length;
  return { swOn, jumping, title: L("overwriteDialogTitle"), answer, logs: logs.filter((x) => /forecast prompt/.test(x)), open };
})()`, 20000);

check(r?.swOn, "Simple Weather is active in the world", r);
check(r?.jumping === false, "1. no date switch is under way", r?.jumping);
check(/overwrite existing forecasts/i.test(r?.title ?? ""), "2. the prompt carries Simple Weather's own title", r?.title);
check(r?.answer === false, "2. the prompt was answered No by itself", r?.answer);
check(r?.logs?.some((x) => /kept the forecasts/.test(x)), "2. the module logged the new answer (kept the forecasts)", r?.logs);
check(r?.open === 0, "3. no forecast prompt is left open", r?.open);
console.log(fails ? `${fails} check(s) FAILED` : "all checks passed");
process.exit(fails ? 1 : 0);
