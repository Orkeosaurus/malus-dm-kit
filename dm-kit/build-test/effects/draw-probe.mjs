// Effects you can see, Build 1 (issue #50): why a swing is "shown and playing" by Sequencer's own account but puts
// nothing on the screen (PC step 3, 2026-11-23: the pictures had the blood splash but never the dagger swing, the
// generic slash or the impact). For the PC step, run from the clone's top folder, the hidden Claude login up:
//   node dm-kit/build-test/effects/draw-probe.mjs
// Read only for the world: the hidden login looks at the test sandbox's hub (on its own screen; the table's scene does
// not change) and plays each effect for itself alone (forUsers: this login), between two tokens already there. For each
// try it counts the pixels the effect puts on the map (fx-lib.mjs: the map drawn with and without it, in the same
// instant), the same with every token hidden and with the vision mask off, and reads the effect's video and its place
// among the tokens. The tries: the swing as the build plays it; on open ground; at the one hit with no stretch; with
// Sequencer's elevation, sortLayer and (for this probe only, never in the build) xray; the generic slash; the impact on
// the token and on open ground; the blood. Then the hidden login looks where it looked before.
// Prints INFO lines, a verdict per question and the facts as JSON at the end; exits 1 only if it could not count.
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { cdp, installMeasure } from "./fx-lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const D = await import(pathToFileURL(path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator", "effects-data.js")).href);
const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const ev = (expr, ms = 60000) => evaluate(found.page, expr, ms);
const inPage = (fn, arg = null, ms = 90000) => ev(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
const info = (s) => console.log(`INFO ${s}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SWING = "jb2a.dagger.melee.02.white", SLASH = "jb2a.melee_generic.slash.01.orange.2";
const IMPACT = D.PIECES.impact, BLOOD = D.PIECES.blood;

const where = await inPage(() => ({ scene: canvas.scene?.id ?? null, name: canvas.scene?.name ?? null, x: canvas.stage.pivot.x, y: canvas.stage.pivot.y, scale: canvas.stage.scale.x,
  sequencer: game.modules.get("sequencer")?.version ?? null, jb2a: game.modules.get("JB2A_DnD5e")?.version ?? null, foundry: game.version, pixi: globalThis.PIXI?.VERSION ?? null,
  gm: game.user.isGM, controlled: canvas.tokens?.controlled?.map((t) => t.name) ?? [] }));
info(`the hidden login: Foundry ${where.foundry}, PIXI ${where.pixi}, Sequencer ${where.sequencer}, JB2A ${where.jb2a}; on ${where.name}; controls ${where.controlled.join(", ") || "no token"}`);

// the hub, on this screen only
const hub = await inPage(async () => {
  const hub = game.scenes.find((s) => s.getFlag("world", "sandboxFixed") === "hub");
  if (!hub) return { error: "no sandbox hub scene" };
  if (canvas.scene?.id !== hub.id) { await hub.view(); for (let i = 0; i < 80 && (canvas.scene?.id !== hub.id || !canvas.ready); i++) await new Promise((r) => setTimeout(r, 250)); }
  await new Promise((r) => setTimeout(r, 1500));
  return { id: hub.id, name: hub.name, on: canvas.scene?.id === hub.id };
});
if (hub.error || !hub.on) { console.log(`FAIL the hidden login could not look at the sandbox hub: ${hub.error ?? "it did not open"}`); process.exit(1); }
await inPage(installMeasure);

// two tokens near each other that can be seen, and open ground the same distance apart
const pair = await inPage(() => {
  const g = canvas.grid.size, ts = canvas.tokens.placeables.filter((t) => !t.document.hidden && t.mesh && t.visible);
  const c = (t) => t.center;
  let best = null;
  for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) {
    const d = Math.hypot(c(ts[i]).x - c(ts[j]).x, c(ts[i]).y - c(ts[j]).y);
    if (d >= 0.9 * g && (!best || d < best.d)) best = { a: ts[i], b: ts[j], d };
  }
  if (!best) return { error: `no two tokens that can be seen on ${canvas.scene.name}` };
  const mid = { x: (c(best.a).x + c(best.b).x) / 2, y: (c(best.a).y + c(best.b).y) / 2 };
  const all = canvas.tokens.placeables.map(c), d = best.d;
  const clear = (p) => all.every((q) => Math.hypot(p.x - q.x, p.y - q.y) > 1.6 * g);
  let open = null;
  for (const r of [2.5, 3, 3.5, 4]) for (let k = 0; k < 16 && !open; k++) {
    const a = (k / 16) * 2 * Math.PI, p = { x: mid.x + Math.cos(a) * r * g - d / 2, y: mid.y + Math.sin(a) * r * g * 0.6 }, q = { x: p.x + d, y: p.y };
    if (clear(p) && clear(q)) open = { p: { x: Math.round(p.x), y: Math.round(p.y) }, q: { x: Math.round(q.x), y: Math.round(q.y) } };
  }
  return { a: best.a.id, b: best.b.id, names: [best.a.name, best.b.name], sizes: [best.a.document.width, best.b.document.width], d: Math.round(d), mid, open, grid: g };
});
if (pair.error) { console.log(`FAIL ${pair.error}`); process.exit(1); }
await inPage(async (mid) => { await canvas.animatePan({ x: mid.x, y: mid.y, scale: 1.5, duration: 0 }); await new Promise((r) => setTimeout(r, 600)); return true; }, pair.mid);
try { await cdp(found.page, "Page.bringToFront"); } catch (e) { info(`could not bring the hidden login to the front (${e.message})`); }
await sleep(800);
const look = await inPage((ids) => ({ screen: window.__fxm.screen(), visibility: document.visibilityState, focus: document.hasFocus(), tokens: ids.map((id) => window.__fxm.tokenBox(id)) }), [pair.a, pair.b]);
info(`the pair: ${pair.names[0]} and ${pair.names[1]} (${pair.sizes.join(" and ")} squares), ${pair.d} px apart on the map; open ground ${pair.open ? JSON.stringify(pair.open) : "none found"}`);
info(`the screen: ${JSON.stringify(look)}`);

// one try: play it for this login alone, then count what it put on the map
const play = (spec) => inPage(async (spec) => {
  const m = window.__fxm, A = canvas.tokens.get(spec.a), B = canvas.tokens.get(spec.b);
  if (!A || !B) return { error: "the pair is not on this screen" };
  if (!Sequencer.Database.entryExists(spec.file)) return { error: `no ${spec.file} in Sequencer's database` };
  m.watch();
  const s = new Sequence({ moduleName: "malus-narrator", softFail: true });
  const e = s.effect().file(spec.file).forUsers([game.user.id]);
  if (spec.kind === "stretch") e.atLocation(A).stretchTo(B);
  else if (spec.kind === "stretchOpen") e.atLocation(spec.open.p).stretchTo(spec.open.q);
  else if (spec.kind === "at") e.atLocation(B).scaleToObject(spec.scale);
  else if (spec.kind === "atOpen") e.atLocation(spec.open.q).size(Math.round(B.w * spec.scale));
  else if (spec.kind === "blood") e.atLocation(B).scaleToObject(spec.scale).rotateTowards({ x: 2 * B.center.x - A.center.x, y: 2 * B.center.y - A.center.y });
  for (const [k, ...args] of spec.extra ?? []) { if (typeof e[k] !== "function") return { skipped: `this Sequencer has no .${k}()` }; e[k](...args); }
  s.play();   // not awaited: the count starts when Sequencer makes the effect on this screen
  return await m.sample({ ms: spec.ms ?? 2000, every: 110, deep: true, ids: [spec.a, spec.b], wait: 3000 });
}, spec, 60000);

const tries = [
  { label: "the swing as the build plays it (dagger, stretched from one token to the other)", kind: "stretch", file: SWING },
  { label: "the swing on open ground (the same stretch, no token near)", kind: "stretchOpen", file: SWING, needs: "open" },
  { label: "the swing at the one hit, not stretched (twice the token)", kind: "at", file: SWING, scale: 2 },
  { label: "the swing with .elevation(1) (above the tokens' height)", kind: "stretch", file: SWING, extra: [["elevation", 1]] },
  { label: "the swing with .sortLayer(900) (above the tokens' layer)", kind: "stretch", file: SWING, extra: [["sortLayer", 900]] },
  { label: "the swing with .xray() (no vision mask; this probe only)", kind: "stretch", file: SWING, extra: [["xray", true]] },
  { label: "the generic slash as the build plays it (stretched)", kind: "stretch", file: SLASH },
  { label: "the impact on the one hit", kind: "at", file: IMPACT.file, scale: IMPACT.scale ?? 1, ms: 1000 },
  { label: "the impact on open ground", kind: "atOpen", file: IMPACT.file, scale: IMPACT.scale ?? 1, ms: 1000, needs: "open" },
  { label: "the blood on the one hit (thrown away from the other)", kind: "blood", file: BLOOD.file, scale: BLOOD.scale ?? 1, ms: 1400 },
];
const facts = { where, hub: hub.name, pair, look, tries: [] };
for (const t of tries) {
  if (t.needs === "open" && !pair.open) { info(`${t.label}: skipped (no open ground near the pair)`); continue; }
  let r;
  try { r = await play({ ...t, a: pair.a, b: pair.b, open: pair.open }); } catch (e) { r = { error: e.message }; }
  const f = r?.files?.find((x) => x.file === t.file) ?? r?.files?.[0] ?? null;
  facts.tries.push({ label: t.label, file: t.file, result: r });
  if (r?.error || r?.skipped) info(`${t.label}: ${r.error ?? r.skipped}`);
  else if (!f) info(`${t.label}: Sequencer made no effect on this screen (seen: ${(r.seen ?? []).join(", ") || "none"})`);
  else info(`${t.label}: ${f.best} px drawn on the map${f.best ? ` (most at ${f.at} ms, in ${JSON.stringify(f.box)})` : ""}; with every token hidden ${f.tokensOff} px; with the vision mask off ${f.visionOff} px; ${f.samples} counts; effect ${JSON.stringify(f.bounds ?? null)}; video ${JSON.stringify(f.media?.video ?? null)}, ${f.media?.mesh ?? "?"} ${JSON.stringify(f.media?.texture ?? null)} valid ${f.media?.valid}; order ${JSON.stringify(f.order ?? null)}`);
  await sleep(500);
}

// the questions
const got = (i) => facts.tries.find((x) => x.label === tries[i].label)?.result?.files?.find((f) => f.file === tries[i].file) ?? null;
const px = (i) => got(i)?.best ?? null, off = (i, k) => got(i)?.[k] ?? null;
const DRAWN = 300;   // CSS pixels: a swing or impact fills thousands, a stray few are noise
const yes = (n) => (n === null ? "not tried" : n >= DRAWN ? `yes (${n} px)` : `no (${n} px)`);
if (!(px(9) >= DRAWN)) { console.log(`FAIL the blood, which the pictures showed, counts ${px(9)} px: the count does not work on this screen, so the verdicts below mean nothing`); }
console.log(`VERDICT the swing draws between the pair as the build plays it: ${yes(px(0))}`);
console.log(`VERDICT the swing draws on open ground: ${yes(px(1))}`);
console.log(`VERDICT the swing draws at the one hit, not stretched: ${yes(px(2))}`);
console.log(`VERDICT with every token hidden the swing draws: ${yes(off(0, "tokensOff"))} (yes here and no above: the tokens are drawn over it)`);
console.log(`VERDICT with the vision mask off the swing draws: ${yes(off(0, "visionOff"))} (yes here and no above: the vision mask hides it)`);
console.log(`VERDICT .elevation(1) makes it draw: ${yes(px(3))}; .sortLayer(900): ${yes(px(4))}; .xray(): ${yes(px(5))}`);
console.log(`VERDICT the generic slash draws: ${yes(px(6))}; the impact on the token: ${yes(px(7))}, on open ground: ${yes(px(8))}; the blood: ${yes(px(9))}`);

// back where the hidden login looked
await inPage(async (w) => {
  if (w.scene && canvas.scene?.id !== w.scene) { await game.scenes.get(w.scene)?.view(); for (let i = 0; i < 80 && canvas.scene?.id !== w.scene; i++) await new Promise((r) => setTimeout(r, 250)); }
  await canvas.animatePan({ x: w.x, y: w.y, scale: w.scale, duration: 0 });
  return true;
}, where).catch((e) => info(`could not look back at ${where.name}: ${e.message}`));
info(`the hidden login looks at ${where.name} again`);
console.log(`facts ${JSON.stringify(facts)}`);
process.exit(px(9) >= DRAWN ? 0 : 1);
