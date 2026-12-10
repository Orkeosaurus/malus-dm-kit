// The frame rate of the hidden Claude login's map, for the local AI DM trial's speed check (#104 Build 1):
// how smooth Foundry stays while the big model writes. Run from the clone's top folder:
//   node dm-kit/build-test/local-ai-dm/fps.mjs [seconds]      prints "FPS <n>" or "FAIL <why>"
// It only counts frames (requestAnimationFrame) for the given seconds; it changes nothing in the world.
import path from "node:path";
import { pathToFileURL } from "node:url";

const secs = Math.max(2, Math.min(60, Number(process.argv[2] ?? 10)));
const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });
const { page, why } = await findGamePage();
if (!page) { console.log(`FAIL ${why}`); process.exit(1); }
const n = await evaluate(page, `new Promise((done) => {
  let frames = 0; const end = performance.now() + ${secs * 1000};
  const tick = (t) => { frames++; if (t < end) requestAnimationFrame(tick); else done(frames); };
  requestAnimationFrame(tick);
})`, (secs + 30) * 1000).catch((e) => { console.log(`FAIL ${e.message}`); process.exit(1); });
console.log(`FPS ${(n / secs).toFixed(1)}`);
