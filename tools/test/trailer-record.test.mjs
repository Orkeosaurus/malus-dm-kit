// The trailer's recorder (dm-kit/build-test/trailer/rec-lib.mjs): its command line, the pace it keeps frames at and
// the part files it writes. Brief project-files/briefs/trailer.md. The recording itself is proved in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const R = await import(pathToFileURL(path.join(ROOT, "dm-kit/build-test/trailer/rec-lib.mjs")).href);

test("the command line: defaults, and the command after --", () => {
  const o = R.parseArgs(["--name", "fight", "--", "node", "dm-kit/build-test/effects/test-effects.mjs", "--keep"]);
  assert.equal(o.name, "fight");
  assert.equal(o.mode, "canvas");
  assert.equal(o.port, 9333);
  assert.equal(o.size, null);
  assert.deepEqual(o.cmd, ["node", "dm-kit/build-test/effects/test-effects.mjs", "--keep"]);
  assert.equal(o.out, R.OUT);
});

test("the command line: every option", () => {
  const o = R.parseArgs(["--mode", "screen", "--size", "1920x1080", "--fps", "20", "--quality", "70", "--seconds", "45",
    "--port", "9347", "--out", "X:\\t", "--name", "ui", "--tail", "0"]);
  assert.deepEqual(o.size, { w: 1920, h: 1080 });
  assert.equal(o.mode, "screen");
  assert.equal(o.fps, 20);
  assert.equal(o.quality, 70);
  assert.equal(o.seconds, 45);
  assert.equal(o.port, 9347);
  assert.equal(o.out, "X:\\t");
  assert.equal(o.tail, 0);
  assert.deepEqual(o.cmd, []);
});

test("the command line: what it refuses", () => {
  assert.throws(() => R.parseArgs([]), /--seconds or a command/);
  assert.throws(() => R.parseArgs(["--mode", "film", "--seconds", "5"]), /--mode/);
  assert.throws(() => R.parseArgs(["--size", "big", "--seconds", "5"]), /--size/);
  assert.throws(() => R.parseArgs(["--name", "../x", "--seconds", "5"]), /--name/);
  assert.throws(() => R.parseArgs(["--fps", "0", "--seconds", "5"]), /--fps/);
  assert.throws(() => R.parseArgs(["--what", "1", "--seconds", "5"]), /--what/);
  assert.throws(() => R.parseArgs(["--seconds"]), /--seconds/);
});

test("the pace: no more frames than asked, none lost at an even pace", () => {
  const keep = R.pacer(10);
  const got = [];
  for (let i = 0; i < 60; i++) { const t = 100 + i / 60; if (keep(t)) got.push(t); }   // a second at 60 a second
  assert.ok(got.length >= 9 && got.length <= 11, String(got.length));
  const even = R.pacer(30);
  let n = 0;
  for (let i = 0; i < 30; i++) if (even(5 + i / 30)) n++;                                // already at the pace
  assert.equal(n, 30);
});

test("the pace: a gap does not let a burst through after it", () => {
  const keep = R.pacer(10);
  assert.equal(keep(1.0), true);
  assert.equal(keep(9.0), true);
  assert.equal(keep(9.01), false);
  assert.equal(keep(9.1), true);
});

test("part files: named in order, a new one once the last is full, never an empty one", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "trailer-rec-"));
  try {
    const P = R.parts(dir, "fight", "mjpeg", 10);
    P.write(Buffer.alloc(6, 1));
    P.write(Buffer.alloc(6, 2));     // 12 bytes: full, the next write starts part 2
    P.write(Buffer.alloc(3, 3));
    P.next();                        // asked for a new part
    P.next();                        // twice: still only one new part
    P.write(Buffer.alloc(4, 4));
    const files = P.close();
    assert.deepEqual(files.map((f) => [path.basename(f.file), f.bytes]), [["fight-01.mjpeg", 12], ["fight-02.mjpeg", 3], ["fight-03.mjpeg", 4]]);
    assert.deepEqual([...fs.readFileSync(files[1].file)], [3, 3, 3]);
    assert.equal(P.full(), false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("part files: full() says when the open part has passed its size", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "trailer-rec-"));
  try {
    const P = R.parts(dir, "tour", "webm", 5, { roll: false });   // a webm part cannot be cut anywhere: the recorder cuts it
    P.write(Buffer.alloc(4));
    assert.equal(P.full(), false);
    P.write(Buffer.alloc(4));
    assert.equal(P.full(), true);
    P.write(Buffer.alloc(4));        // still the same part
    assert.deepEqual(P.close().map((f) => f.bytes), [12]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("an earlier take under the same name is not written over", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "trailer-rec-"));
  try {
    fs.writeFileSync(path.join(dir, "tour-01.webm"), "old");
    fs.writeFileSync(path.join(dir, "tour-02.webm"), "old");
    const P = R.parts(dir, "tour", "webm", 100);
    P.write(Buffer.from("new"));
    assert.deepEqual(P.close().map((f) => path.basename(f.file)), ["tour-03.webm"]);
    assert.equal(fs.readFileSync(path.join(dir, "tour-01.webm"), "utf8"), "old");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
