// The video of every spell's look (Dustin, 2026-12-30, issue #180), first step: what the game would play, as plain numbers.
//   node project-files/spell-looks/plan.mjs <pack folder> <names.json> <out.json> [--areas]
// --areas: the areas at their true size instead (#178 Build 3), on a wider map: half as many pixels a square (ground.py draws it).
// Every shot is planned by the game's own code from its own table (shots.mjs, effects.js planMagic and build), on a mock of
// Sequencer's Sequence that only writes down what it is told. render.py then draws it over the real map. Nothing here
// decides how a spell looks. pack folder: the free JB2A pack's files (Library/...); names.json: database name -> file.
import fs from "node:fs";
import path from "node:path";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/effects.js";
import * as D from "../../dm-kit/voice/foundry-module/malus-narrator/effects-data.js";
import * as L from "../../dm-kit/voice/foundry-module/malus-narrator/spell-looks.js";
import * as K from "../../dm-kit/voice/foundry-module/malus-narrator/area-looks.js";
import * as A from "../../dm-kit/voice/foundry-module/malus-narrator/area-engine.js";
import * as R from "../../dm-kit/voice/foundry-module/malus-narrator/area-lasting.js";
import { shots, areaShots, placed, CASTS } from "../../dm-kit/build-test/effects-video/shots.mjs";

const [pack, namesFile, out] = process.argv.slice(2).filter((a) => !a.startsWith("--")), wide = process.argv.includes("--areas");
if (!out) { console.log("usage: node plan.mjs <pack folder> <names.json> <out.json> [--areas]"); process.exit(2); }
const names = JSON.parse(fs.readFileSync(namesFile, "utf8"));
const NEAR = 209.3;                    // one square of the map, in the picture's pixels (the clips' own backgrounds)
const at = (w, S) => ({ center: { x: 960 + w.x * S, y: 540 + w.y * S }, w: S * (w.size ?? 1), h: S * (w.size ?? 1) });
const FEET = [[15, "90ft"], [9, "60ft"], [5, "30ft"], [2, "15ft"], [0, "05ft"]];   // Sequencer's choice of a shot's length, by squares
function fileOf(name, squares) {
  const ft = FEET.find(([n]) => squares >= n)[1];
  for (const k of [name, `${name}.0`, `${name}.${ft}`, `${name}.${ft}.0`]) if (names[k]) {
    const f = path.join(pack, names[k].replace(/^modules\/[^/]+\//, ""));
    if (fs.existsSync(f)) return { file: f, flies: k !== name && /ft(\.0)?$/.test(k) };
  }
  throw new Error(`no file here for ${name}`);
}
class Sequence {
  constructor() { this.all = []; }
  effect() { const e = {}; this.all.push(e); const px = new Proxy({}, { get: (_, n) => (...a) => { e[n] = a.length > 1 ? a : a[0] ?? true; return px; } }); return px; }
}
const pt = (o) => (o?.center ? { x: o.center.x, y: o.center.y } : o);
const list = (wide ? areaShots(E, D, L, K, A, R) : shots(E, D, L)).filter((s) => s.look).map((s) => {
  const S = wide ? (NEAR / 2) * (CASTS[s.cast].scale / 1.05) : NEAR, k = S / 100, mid = { x: 960, y: 540 };
  const tokens = Object.fromEntries(CASTS[s.cast].who.map((w) => [w.role, at(w, S)]));
  const pieces = E.build(placed(s.plan.filter((p) => p.part !== "shake"), mid, k), { Sequence, tokens, users: ["x"], grid: S }).all.map((e) => {
    const from = pt(e.atLocation), to = e.stretchTo ? pt(e.stretchTo) : null;
    const way = to && Math.hypot(to.x - from.x, to.y - from.y), src = fileOf(e.file, way ? way / S : 0);
    const size = e.scaleToObject ? [S * e.scaleToObject, S * e.scaleToObject] : typeof e.size === "object" ? [e.size.width, e.size.height === "auto" ? null : e.size.height] : e.size ? [e.size, e.size] : null;
    const rate = e.playbackRate ?? 1, skip = e.startTime ?? 0;   // Sequencer's duration is in the clip's own time (effects.js build)
    return { ...src, from, to, size, below: !!e.belowTokens, delay: e.delay ?? 0, ms: e.duration ? (e.duration - skip) / rate : null, fade: e.fadeOut ?? 0, rate, tint: e.tint ?? null,
      skip, turn: e.rotate ? -e.rotate : e.rotateTowards ? (Math.atan2(pt(e.rotateTowards).y - from.y, pt(e.rotateTowards).x - from.x) * 180) / Math.PI : 0, opacity: e.opacity ?? 1, rise: e.fadeIn ?? 0,
      colour: e.filter?.[1] ?? null, fall: e.scaleIn ? { from: e.scaleIn[0], ms: e.scaleIn[1] } : null };
  });
  const { plan, seed, ring, ...rest } = s;
  if (!wide) return { ...rest, tokens: Object.values(tokens).map((t) => [t.center.x, t.center.y]), pieces };
  const on = (p) => [mid.x + p.x * k, mid.y + p.y * k];
  return { ...rest, square: S, field: CASTS[s.cast].who.map((w) => ({ look: w.look, at: on({ x: w.x * 100, y: w.y * 100 }), size: S * (w.size ?? 1) })), pieces,
    ring: ring ? { colour: ring.colour, ...(ring.shape.kind === "circle" ? { at: on(ring.shape.at), r: ring.shape.r * 50 * k } : { from: on(ring.shape.from), to: on(ring.shape.to), half: ring.shape.half * 50 * k }) } : null };
});
fs.writeFileSync(out, JSON.stringify(list, null, 1));
console.log(`${list.length} looks, ${list.reduce((n, s) => n + s.pieces.length, 0)} pieces`);
