// fight.js and its parts (fight-*.js) fit together (2026-12, brief project-files/briefs/split-bridge-and-fight.md).
// The parts import each other in rings, so a part whose top level uses another part's name loads or fails by who asks
// first: each is loaded first here, in a process of its own. Everybody else goes through fight.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIR = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const parts = fs.readdirSync(DIR).filter((f) => /^fight-\w+\.js$/.test(f));
const under = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.name === "node_modules" ? []
  : e.isDirectory() ? under(path.join(dir, e.name)) : /\.m?js$/.test(e.name) ? [path.join(dir, e.name)] : []);

test("every part loads whichever is asked first", async () => {
  assert.ok(parts.length > 10, "the parts are there");
  const url = (f) => pathToFileURL(path.join(DIR, f)).href;
  await Promise.all(["fight.js", ...parts].map((f) => promisify(execFile)(process.execPath, ["--input-type=module", "-e", `await import(${JSON.stringify(url(f))})`])
    .catch((e) => assert.fail(`${f} loaded first: ${e.stderr}`))));
});

test("nobody outside the parts imports one: they import fight.js", () => {
  for (const f of [DIR, ...["tools/test", "dm-kit/build-test", "dm-kit/foundry", "foundry-macros"].map((d) => path.join(ROOT, d))].flatMap(under)) {
    if (path.dirname(f) === DIR && /^fight(-\w+)?\.js$/.test(path.basename(f))) continue;
    for (const p of parts) assert.ok(!new RegExp(`(from|import\\()\\s*["'][^"']*${p.replace(".", "\\.")}["']`).test(fs.readFileSync(f, "utf8")), `${path.relative(ROOT, f)} imports ${p}`);
  }
});
