// The video of every map effect: its shot list leaves nothing out and shows only what the game plays (2026-12-30).
// The film itself is made on the PC: dm-kit/build-test/effects-video/film.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const at = (f) => pathToFileURL(path.join(ROOT, f)).href;
const E = await import(at("dm-kit/voice/foundry-module/malus-narrator/effects.js"));
const D = await import(at("dm-kit/voice/foundry-module/malus-narrator/effects-data.js"));
const V = await import(at("dm-kit/build-test/effects-video/shots.mjs"));
const L = await import(at("dm-kit/voice/foundry-module/malus-narrator/spell-looks.js"));
const K = await import(at("dm-kit/voice/foundry-module/malus-narrator/area-looks.js"));
const areas = V.areaShots(E, D, L, K, await import(at("dm-kit/voice/foundry-module/malus-narrator/area-engine.js")), await import(at("dm-kit/voice/foundry-module/malus-narrator/area-lasting.js")));
const list = [...V.shots(E, D, L), ...areas];

test("every animation in the game's table is in the video", () => {
  const shown = new Set(V.filesOf(list));
  assert.deepEqual(D.databaseNames().filter((f) => !shown.has(f)), []);
});
test("every weapon and trait shot plays the animation it is named for, and both shakes are there", () => {
  for (const s of list.filter((x) => x.anim)) assert.ok(s.plan.some((p) => p.file === D.ANIMS[s.anim].file), `${s.id} plays ${s.plan.map((p) => p.file)}`);
  assert.deepEqual(Object.keys(D.ANIMS).filter((a) => !list.some((s) => s.anim === a)), []);
  assert.deepEqual(Object.keys(D.LORES).filter((l) => !list.some((s) => s.lore === l)), []);
  assert.deepEqual(Object.keys(L.SPELLS).filter((n) => !list.some((s) => s.spell === n)), [], "every hand-picked spell");
  for (const [l, set] of Object.entries(L.SETS)) assert.deepEqual(Object.keys(set).filter((k) => !list.some((s) => s.lore === l && s.kind === k)), [], l);
  assert.deepEqual(Object.keys(L.GODS).filter((g) => !list.some((s) => s.god === g)), []);
  assert.deepEqual(Object.keys(D.NAMED).filter((n) => !list.some((s) => s.id === `named-${n}`)), []);
  const shakes = new Set(list.flatMap((s) => s.plan.filter((p) => p.part === "shake").map((p) => p.kind)));
  assert.deepEqual([...shakes].sort(), Object.keys(D.SHAKE).sort());
});
test("the areas: every Wind lands and stands, every spell with a loop of its own, every kind of a creature's area", () => {
  for (const l of Object.keys(D.LORES)) assert.ok(areas.some((s) => s.id === `area-ring-${L.plain(l).replaceAll(" ", "-")}`), l);
  assert.deepEqual(Object.keys(K.SPELL_LOOPS).filter((n) => !areas.some((s) => s.title === n)), []);
  assert.deepEqual(Object.keys(K.AREAS).filter((n) => !areas.some((s) => s.title === n || n.startsWith("Mistral"))), []);
  for (const s of areas) for (const p of V.placed(s.plan, { x: 5000, y: 5000 }, 2)) if (p.at?.point) assert.ok(p.at.point.x > 0 && p.at.point.y > 0 && (!p.px || p.px[0] > 100), s.id);
});
test("the crowd, for the frame rate, is the look with the most pieces at six people, and not in the video", () => {
  const c = V.crowd(E, D);
  assert.equal(c.plan.length, 19);
  assert.ok(!list.some((s) => s.id === "crowd"));
  assert.deepEqual(V.CASTS.crowd.who.map((w) => w.role), ["caster", ...Array.from({ length: 6 }, (_, i) => `target:${i}`)]);
});
test("each shot has its own id, a cast whose roles its pieces use, and pictures to wear", () => {
  assert.equal(new Set(list.map((s) => s.id)).size, list.length);
  for (const s of list) {
    const roles = V.CASTS[s.cast].who.map((w) => w.role);
    for (const p of s.plan) for (const k of ["at", "from", "to", "towards", "away"]) {
      for (const r of typeof p[k] === "string" ? [p[k]] : p[k]?.mid ?? [p[k]?.near]) if (r) assert.ok(roles.includes(r), `${s.id}: ${r} is not in ${s.cast}`);
    }
    for (const f of V.lookFiles(s.cast)) assert.ok(f?.length >= 2, s.cast);
  }
});

// PIXI 7.4.3 (Foundry 14.370) multiplies a second colour setting into the first with the result written over what it still
// reads, so "saturate, then brightness" left blue in a white look (Banishment, seen in Foundry 2026-12-30). Sequencer applies
// the settings in the order they are written. Its sums as they run there, beside the true ones, for every look there is.
test("every recoloured piece comes out of PIXI's own sums in the colour it is written for", () => {
  const cos = (d) => Math.cos((d * Math.PI) / 180), sin = (d) => Math.sin((d * Math.PI) / 180), w = 1 / 3, q = Math.sqrt(w);
  const rows = (a, b, c) => [a, b, c, c, a, b, b, c, a];
  const MATRIX = { brightness: (v) => [v, 0, 0, 0, v, 0, 0, 0, v],
    saturate: (v) => { const x = (v * 2) / 3 + 1, y = (x - 1) * -0.5; return [x, y, y, y, x, y, y, y, x]; },
    hue: (v) => rows(cos(v) + (1 - cos(v)) * w, w * (1 - cos(v)) - q * sin(v), w * (1 - cos(v)) + q * sin(v)) };
  const times = (out, a, b) => { for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out[3 * r + c] = a[3 * r] * b[c] + a[3 * r + 1] * b[3 + c] + a[3 * r + 2] * b[6 + c]; return out; };
  const one = () => [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const inPixi = (f) => Object.entries(f).reduce((m, [k, v]) => { const t = MATRIX[k](v); return times(t, m, t); }, one());
  const meant = (f) => Object.entries(f).reduce((m, [k, v]) => times([], m, MATRIX[k](v)), one());
  const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
  assert.ok(!near(inPixi({ saturate: -1, brightness: 1.6 }), meant({ saturate: -1, brightness: 1.6 })), "the fault itself is played here");
  let seen = 0;
  for (const s of list) for (const p of s.plan.filter((x) => x.filter)) {
    seen++;
    const sent = E.filterFor(p.filter);
    assert.deepEqual(sent, p.filter, "the same settings");
    assert.ok(near(inPixi(sent), meant(p.filter)), `${s.id}, ${p.file}: ${JSON.stringify(sent)}`);
  }
  assert.ok(seen > 100);
});
