// Tests for the PC tool of scars that show (issue #181): dm-kit/build-test/scars/scar-pictures.mjs: its words, what it
// takes for a picture, and the copy into the world's folder under names of its own. What it then asks of Foundry is
// scars.test.mjs; on the PC it is proved by dm-kit/build-test/scars/test-scars.mjs.
// Run: node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
process.chdir(ROOT);
const T = await import(pathToFileURL(path.join(ROOT, "dm-kit/build-test/scars/scar-pictures.mjs")).href);

test("the words: one thing at a time, and everything it needs", () => {
  assert.deepEqual(T.parse(["--list"]), { op: "list" });
  assert.deepEqual(T.parse(["--prompt", "Ada", "--side", "left", "--aid", "an eye patch"]), { op: "prompt", who: "Ada", side: "left", aid: "an eye patch" });
  assert.deepEqual(T.parse(["--prompt", "Ada", "--side", "left", "--part", "ear"]), { op: "prompt", who: "Ada", side: "left", part: "ear" });
  assert.deepEqual(T.parse(["--wear", "Ada", "--portrait", "a.png", "--token", "b.png"]), { op: "wear", who: "Ada", portrait: "a.png", token: "b.png" });
  for (const bad of [[], ["--wear", "Ada"], ["--wear", "Ada", "--portrait", "a.png"], ["--prompt"], ["--prompt", "--side"], ["--list", "--undo", "Ada"], ["--prompt", "Ada", "--side", "up"], ["list"], ["--delete", "Ada"]])
    assert.ok(T.parse(bad).error, bad.join(" "));
});

test("the pictures are copied under new names beside what is there, and a file that is no picture is refused", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "scars-")), to = path.join(dir, "world");
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), Buffer.alloc(20)]);
  const a = path.join(dir, "ChatGPT Image (1).PNG"), b = path.join(dir, "b.png"), c = path.join(dir, "c.png"), d = path.join(dir, "d.txt");
  try {
    fs.writeFileSync(a, png); fs.writeFileSync(b, png); fs.writeFileSync(c, "a page that says: sign in first"); fs.writeFileSync(d, "x");
    assert.equal(T.fault(a), null);
    assert.match(T.fault(c), /does not open as a picture/);
    assert.match(T.fault(d), /is not a picture/);
    assert.match(T.fault(path.join(dir, "none.png")), /there is no file/);
    const o = { who: "Ada Quick (Tutorial)", portrait: a, token: b }, at = new Date("2026-05-04T03:02:01Z");
    assert.deepEqual(T.bring(o, to, at), { portrait: "ada-quick-20260504-030201-portrait.png", token: "ada-quick-20260504-030201-token.png" });
    assert.throws(() => T.bring(o, to, at), /EEXIST/, "never over another file");
    assert.deepEqual(fs.readdirSync(to).length, 2);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
