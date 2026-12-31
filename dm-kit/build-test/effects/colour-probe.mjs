// Does a colour that a look takes out really go? (#180: Banishment's white rings came out light blue in Foundry, though the
// ColorMatrix filter was on them: PIXI 7.4.3 gets the second of two settings wrong unless brightness comes first, effects.js
// filterFor.) The hidden Claude login plays a few JB2A pieces on its own screen alone, in the middle of
// what it looks at, each with the filter written several ways, and reads the pixels: how far apart red, green and blue are
// where the piece is drawn (0: no colour at all). Nothing is rolled, written or sent; no sound; no player may be in.
//   node dm-kit/build-test/effects/colour-probe.mjs            (from the clone's top folder)
// "as the game plays it" goes through effects.js's own build(): PASS when the filter's sum on the sprite gives red, green and
// blue the same, and for the rings, whose lines are thick, when the pixels say so too (12 apart at most: the map shows
// through a little). The other ways are INFO.
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { check, fail, finish, info, inPage, ev, reloadClaude, STATE } from "../fight-engine/fight-lib.mjs";
import { cdp } from "./fx-lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), MOD_DIR = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const E = await import(pathToFileURL(path.join(MOD_DIR, "effects.js")).href);
const { FILTERS } = await import(pathToFileURL(path.join(MOD_DIR, "effects-data.js")).href);
const { findGamePage } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);

const st = await ev(STATE);
if (st.players?.length) { fail("no player is in the game", st.players); finish(); }
if ((await ev("globalThis.MalusEffects?.build ?? null")) !== E.BUILD) {
  info("this login runs another effects build: reloading it");
  if (!(await reloadClaude())) { fail("the Claude login came back after its reload"); finish(); }
}
await cdp((await findGamePage()).page, "Page.bringToFront").catch((e) => info(`could not bring this login to the front (${e.message})`));

async function measure({ file, how, white, at }) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), R = canvas.app.renderer, view = canvas.app.view ?? canvas.app.canvas;
  const c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true }), N = 360;
  c.width = c.height = N;
  const grab = () => { R.render(canvas.app.stage); x.drawImage(view, view.width / 2 - N / 2, view.height / 2 - N / 2, N, N, 0, 0, N, N); return x.getImageData(0, 0, N, N).data; };
  const spot = { x: canvas.stage.pivot.x, y: canvas.stage.pivot.y }, before = grab().slice();
  let made = null;
  const hook = Hooks.on("createSequencerEffect", (e) => { made = e; });
  const M = await import("/modules/malus-narrator/effects.js"), me = [game.user.id];
  let seq;
  if (how === "game") seq = M.build([{ part: "area", file, at: "spot", scale: 4, ms: 2600, filter: white }], { Sequence, tokens: { spot }, users: me });
  else {
    seq = new Sequence({ moduleName: "malus-narrator", softFail: true });
    const e = seq.effect().file(file).atLocation(spot).size(4 * canvas.grid.size).duration(2600).forUsers(me);
    if (how === "colour out alone") e.filter("ColorMatrix", { saturate: -1 });
    if (how === "both in one") e.filter("ColorMatrix", { saturate: -1, brightness: 1.6 });
    if (how === "brightness first") e.filter("ColorMatrix", { brightness: 1.6, saturate: -1 });
    if (how === "a turn alone") e.filter("ColorMatrix", { hue: 120 });
  }
  seq.play();
  await wait(at);
  const now = grab(), sum = [0, 0, 0];
  let n = 0, apart = 0;
  for (let i = 0; i < now.length; i += 4) {
    if (Math.abs(now[i] - before[i]) + Math.abs(now[i + 1] - before[i + 1]) + Math.abs(now[i + 2] - before[i + 2]) < 200) continue;
    n++; for (let k = 0; k < 3; k++) sum[k] += now[i + k];
    apart += Math.max(now[i], now[i + 1], now[i + 2]) - Math.min(now[i], now[i + 1], now[i + 2]);
  }
  // every filter on the effect and what is in it, wherever Sequencer hangs it
  const filters = [], walk = (o, d) => {
    for (const f of [...(o?.filters ?? []), o?.colorMatrixFilter].filter(Boolean)) filters.push({ on: `${d} ${o.constructor?.name}`, is: f.constructor?.name, enabled: f.enabled, alpha: f.alpha, m: [...(f.matrix ?? f.uniforms?.m ?? [])].map((v) => Math.round(v * 1000) / 1000) });
    if (d < 7) for (const k of o?.children ?? []) walk(k, d + 1);
  };
  if (made) walk(made, 0);
  Hooks.off("createSequencerEffect", hook);
  try { await Sequencer.EffectManager.endEffects({ effects: made }); } catch { /* it ends by itself */ }
  await wait(2800 - Math.min(at, 1500));
  return { px: n, rgb: n ? sum.map((s) => Math.round(s / n)) : null, apart: n ? Math.round(apart / n) : null, filters };
}

const FILES = [["jb2a.detect_magic.circle.blue", 900], ["jb2a.divine_smite.caster.standard.blueyellow", 1100], ["jb2a.magic_signs.circle.02.abjuration.complete.blue", 1500]];
const WAYS = ["none", "colour out alone", "both in one", "brightness first", "a turn alone", "game"];
info(`the scene in view: ${JSON.stringify(await inPage(() => ({ name: canvas.scene?.name, dark: canvas.environment?.darknessLevel ?? null, scale: canvas.stage.scale.x })))}`);
for (const [file, at] of FILES) for (const how of WAYS) {
  const r = await inPage(measure, { file, how, white: FILTERS.white, at }, 30000).catch((e) => ({ error: e.message }));
  const m = r.filters?.find((f) => f.m.length === 20)?.m, even = !!m && [0, 1, 2].every((i) => m[i] === m[5 + i] && m[i] === m[10 + i]);
  const line = `${file}, ${how === "game" ? "white, as the game plays it" : how}: ${JSON.stringify(r)}`;
  if (how === "game") check(r.px > 300 && even && (r.apart <= 12 || file !== FILES[0][0]), `${file}: white, as the game plays it, has no colour left (${r.apart} apart)`, r);
  info(line);
}
finish();
