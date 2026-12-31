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
const list = V.shots(E, D, L);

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
