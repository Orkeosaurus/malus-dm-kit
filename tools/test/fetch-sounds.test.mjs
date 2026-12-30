// Tests for tools/fetch-sounds.mjs (background sounds #174, Build 1): what is to do for each file, and the level that
// puts a file in the loudness band. The download itself is the PC step's.   node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const F = await import(pathToFileURL(path.join(ROOT, "tools/fetch-sounds.mjs")).href);
const DATA = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/sound-beds.json"), "utf8"));

test("each file's state: there by hand, to fetch, right, another file, not picked", () => {
  const data = { files: { "a/have.ogg": { have: "2026-11-14" }, "a/gone.ogg": { have: "2026-11-14" }, "b/new.ogg": { url: "https://x/y.ogg", sha256: "aa" },
    "b/right.ogg": { url: "https://x/z.ogg", sha256: "bb" }, "b/other.ogg": { url: "https://x/w.ogg", sha256: "cc" }, "c/later.ogg": { wanted: "a bell" } } };
  const on = { "a/have.ogg": "11", "b/right.ogg": "bb", "b/other.ogg": "dd" };
  const r = Object.fromEntries(F.rows(data, (f) => on[f] ?? null).map((x) => [x.file, x]));
  assert.deepEqual([r["a/have.ogg"].ok, r["a/gone.ogg"].ok, r["b/new.ogg"].fetch, r["b/right.ogg"].ok, r["b/other.ogg"].ok, r["c/later.ogg"].ok], [true, false, true, true, false, false]);
  assert.match(r["b/other.ogg"].state, /another file/);
  assert.equal(r["c/later.ogg"].state, "not picked yet");
  const p = F.rows({ files: { "pack/in.ogg": { pack: "skill/a.ogg" }, "pack/out.ogg": { pack: "skill/b.ogg" } } }, (f) => (f === "pack/in.ogg" ? "11" : null));
  assert.deepEqual(p.map((x) => [x.ok, x.fetch ?? false]), [[true, false], [false, false]]);     // a pack file is never fetched here
  assert.match(p[1].state, /wfrp-sounds\/install\.mjs/);
});

test("the level that puts a file in the band, and what a level makes of a file", () => {
  assert.equal(F.levelFor(-20), 0.32);                      // -30 wanted: 10 dB down
  assert.equal(F.levelFor(-30), 1);
  assert.equal(F.levelFor(-40), 1);                         // too quiet a file: full level, never louder than it is
  assert.equal(F.playedDb(-20, 0.5), -26);
  const p = F.playedDb(-18, F.levelFor(-18));
  assert.ok(p >= F.BAND[0] && p <= F.BAND[1]);
});

test("every file a layer, a small sound or a named sound uses has a level to measure it by", () => {
  const levels = F.levelsOf(DATA);
  for (const f of Object.keys(DATA.files)) assert.ok(levels[f] > 0, f);
});

test("one file out of a pack's zip: stored and deflated members, a name that is not there", async () => {
  const { deflateRawSync } = await import("node:zlib");
  const entry = (name, data, deflate) => {
    const body = deflate ? deflateRawSync(data) : data, n = Buffer.from(name);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(deflate ? 8 : 0, 8); local.writeUInt32LE(body.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(n.length, 26);
    return { name: n, body, local: Buffer.concat([local, n, body]), method: deflate ? 8 : 0, size: data.length };
  };
  const a = entry("pack/a.ogg", Buffer.from("OggS stored bytes"), false), b = entry("pack/b b.ogg", Buffer.from("OggS deflated bytes ".repeat(50)), true);
  const dir = [];
  let off = 0;
  for (const e of [a, b]) {
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(e.method, 10); c.writeUInt32LE(e.body.length, 20); c.writeUInt32LE(e.size, 24); c.writeUInt16LE(e.name.length, 28); c.writeUInt32LE(off, 42);
    dir.push(Buffer.concat([c, e.name])); off += e.local.length;
  }
  const cd = Buffer.concat(dir), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(2, 8); end.writeUInt16LE(2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  const zip = Buffer.concat([a.local, b.local, cd, end]);
  assert.equal(F.unzipOne(zip, "pack/a.ogg").toString(), "OggS stored bytes");
  assert.equal(F.unzipOne(zip, "pack/b b.ogg").toString(), "OggS deflated bytes ".repeat(50));
  assert.equal(F.unzipOne(zip, "pack/c.ogg"), null);
  assert.throws(() => F.unzipOne(Buffer.from("not a zip at all, just words"), "x"), /not a zip/);
});
