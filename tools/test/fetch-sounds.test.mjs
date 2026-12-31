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

// ---------- files made out of their download (Build 3) ----------
const W = await import(pathToFileURL(path.join(ROOT, "tools/make-wav.mjs")).href);
const { createHash } = await import("node:crypto");
const sha = (b) => createHash("sha256").update(b).digest("hex");
// a small PCM .wav of any depth, its samples given for each channel in turn
function wav(values, { bits = 16, channels = 1, rate = 1000 } = {}) {
  const n = bits / 8, body = Buffer.alloc(values.length * n), full = 2 ** (bits - 1);
  values.forEach((v, i) => (n === 1 ? body.writeUInt8(v * full + 128, i) : body.writeIntLE(Math.round(v * full), i * n, n)));
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + body.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(channels, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * n * channels, 28); h.writeUInt16LE(n * channels, 32); h.writeUInt16LE(bits, 34); h.write("data", 36); h.writeUInt32LE(body.length, 40);
  return Buffer.concat([h, body]);
}
const near = (got, want) => { assert.equal(got.length, want.length); got.forEach((v, i) => assert.ok(Math.abs(v - want[i]) < 0.02, `${i}: ${v}, not ${want[i]}`)); };

test("a .wav of any depth is read as one channel, and what is written reads back the same", () => {
  for (const bits of [8, 16, 24, 32]) near([...W.readWav(wav([0.5, -0.5, 0.25, 0], { bits })).samples], [0.5, -0.5, 0.25, 0]);
  near([...W.readWav(wav([0.5, 0.1, -0.5, -0.1], { channels: 2 })).samples], [0.3, -0.3]);
  const back = W.readWav(W.writeWav({ rate: 1000, samples: [0.5, -0.25, 1.7, -3] }));
  near([...back.samples], [0.5, -0.25, 1, -1]);                     // too loud is cut off at full, never wrapped round
  assert.equal(back.rate, 1000);
  assert.throws(() => W.readWav(Buffer.from("OggS and more of it, long enough")), /not a \.wav/);
});

test("a made file: louder, or several parts at their times; the same parts are the same bytes", () => {
  const one = wav([0.1, 0.2]), drop = wav([0.5]);
  near([...W.readWav(W.makeWav({ parts: [[null, 0, 3]] }, () => one)).samples], [0.3, 0.6]);
  const make = { parts: [["a.wav", 0, 1], ["b.wav", 0.001, 0.5], ["b.wav", 0.004, 1]], seconds: 0.006 }, read = (m) => (m === "a.wav" ? one : drop);
  near([...W.readWav(W.makeWav(make, read)).samples], [0.1, 0.45, 0, 0, 0.5, 0]);
  assert.equal(sha(W.makeWav(make, read)), sha(W.makeWav(make, read)));
  assert.throws(() => W.makeWav({ parts: [[null, 0, 1], ["b", 0, 1]] }, (m) => (m ? wav([0], { rate: 8000 }) : one)), /different sample rates/);
});

test("a file with make is fetched, made only of the download the data names, and its spots count for its level", () => {
  const body = wav([0.1, 0.2]), make = { from: sha(body), parts: [[null, 0, 2]] };
  const [r] = F.rows({ files: { "spots/x.wav": { url: "https://x/y.wav", sha256: "aa", make } } }, () => null);
  assert.deepEqual([r.fetch, r.make], [true, make]);
  near([...W.readWav(F.fileFrom(body, r)).samples], [0.2, 0.4]);
  assert.throws(() => F.fileFrom(wav([0.3]), r), /another file/);
  assert.equal(F.fileFrom(body, { member: null }), body);
  assert.equal(F.levelsOf(DATA)["spots/fire.wav"], 1);
});

test("one build's own files alone can be asked for; a word that fits none is an error, not an empty PASS", () => {
  const files = { "beds/river.mp3": 1, "spots/fire.wav": 2, "fights/gun-1.ogg": 3 };
  assert.deepEqual(F.chosen(files, ["spots/"]), { "spots/fire.wav": 2 });
  assert.deepEqual(F.chosen(files, []), files);
  assert.throws(() => F.chosen(files, ["spot/"]), /no file's name starts with "spot\/"/);
});
