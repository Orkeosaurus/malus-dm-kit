// The video of every spell's look (Dustin, 2026-12-30, issue #180), first step: what the game would play, as plain numbers.
//   node project-files/spell-looks/plan.mjs <pack folder> <names.json> <out.json>
// Every shot is planned by the game's own code from its own table (shots.mjs, effects.js planMagic and build), on a mock of
// Sequencer's Sequence that only writes down what it is told. render.py then draws it over the real map. Nothing here
// decides how a spell looks. pack folder: the free JB2A pack's files (Library/...); names.json: database name -> file.
import fs from "node:fs";
import path from "node:path";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/effects.js";
import * as D from "../../dm-kit/voice/foundry-module/malus-narrator/effects-data.js";
import * as L from "../../dm-kit/voice/foundry-module/malus-narrator/spell-looks.js";
import { shots, CASTS } from "../../dm-kit/build-test/effects-video/shots.mjs";

const [pack, namesFile, out] = process.argv.slice(2);
if (!out) { console.log("usage: node plan.mjs <pack folder> <names.json> <out.json>"); process.exit(2); }
const names = JSON.parse(fs.readFileSync(namesFile, "utf8"));
const S = 209.3;                       // one square of the map, in the picture's pixels (the clips' own backgrounds)
const at = (w) => ({ center: { x: 960 + w.x * S, y: 540 + w.y * S }, w: S, h: S });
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
const list = shots(E, D, L).filter((s) => s.look).map((s) => {
  const tokens = Object.fromEntries(CASTS[s.cast].who.map((w) => [w.role, at(w)]));
  const pieces = E.build(s.plan, { Sequence, tokens, users: ["x"], grid: S }).all.map((e) => {
    const from = pt(e.atLocation), to = e.stretchTo ? pt(e.stretchTo) : null;
    const way = to && Math.hypot(to.x - from.x, to.y - from.y), src = fileOf(e.file, way ? way / S : 0);
    const size = e.scaleToObject ? [S * e.scaleToObject, S * e.scaleToObject] : typeof e.size === "object" ? [e.size.width, null] : e.size ? [e.size, e.size] : null;
    return { ...src, from, to, size, below: !!e.belowTokens, delay: e.delay ?? 0, ms: e.duration ?? null, fade: e.fadeOut ?? 0, rate: e.playbackRate ?? 1, tint: e.tint ?? null,
      colour: e.filter?.[1] ?? null, fall: e.scaleIn ? { from: e.scaleIn[0], ms: e.scaleIn[1] } : null };
  });
  const { plan, seed, ...rest } = s;
  return { ...rest, tokens: Object.values(tokens).map((t) => [t.center.x, t.center.y]), pieces };
});
fs.writeFileSync(out, JSON.stringify(list, null, 1));
console.log(`${list.length} looks, ${list.reduce((n, s) => n + s.pieces.length, 0)} pieces`);
