// A tool still runs when node is given its path through a link (tools/run-as-main.mjs, issue #149: both Windows tasks
// name the clone by its link on C:, and the sign-in start ended at once without a line).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { runAsMain } from "../run-as-main.mjs";

const TOOLS = path.resolve(import.meta.dirname, "..");
const helper = pathToFileURL(path.join(TOOLS, "run-as-main.mjs")).href;

// A folder with a script in it, and a link to that folder beside it (a junction on Windows, which needs no rights).
function linked() {
  const dir = realpathSync(mkdtempSync(path.join(os.tmpdir(), "main-")));
  const home = path.join(dir, "real"), link = path.join(dir, "link");
  mkdirSync(home);
  writeFileSync(path.join(home, "tool.mjs"),
    `import { runAsMain } from ${JSON.stringify(helper)};\nexport const x = 1;\nif (runAsMain(import.meta.url)) console.log("ran");\n`);
  writeFileSync(path.join(home, "other.mjs"), `import "./tool.mjs";\nconsole.log("other");\n`);
  symlinkSync(home, link, "junction");
  return { home, link };
}
const run = (file, cwd) => spawnSync(process.execPath, [file], { encoding: "utf8", cwd }).stdout.trim();

test("a script runs by its real path, through a link, and by a relative path", () => {
  const { home, link } = linked();
  assert.equal(run(path.join(home, "tool.mjs")), "ran");
  assert.equal(run(path.join(link, "tool.mjs")), "ran");
  assert.equal(run("tool.mjs", link), "ran");
});

test("a script that is only imported does not run, through a link either", () => {
  const { home, link } = linked();
  assert.equal(run(path.join(home, "other.mjs")), "other");
  assert.equal(run(path.join(link, "other.mjs")), "other");
});

test("an empty start, or a file that is not there, is not a run", () => {
  assert.equal(runAsMain(import.meta.url, ""), false);
  assert.equal(runAsMain(import.meta.url, path.join(os.tmpdir(), "not-there.mjs")), false);
});

test("no tool compares import.meta.url with the command line by itself", () => {
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.name === "node_modules" || e.name === "test" ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".mjs") ? [path.join(d, e.name)] : []);
  const bad = walk(TOOLS).filter((f) => /import\.meta\.url\s*===|===\s*import\.meta\.url/.test(readFileSync(f, "utf8")));
  assert.deepEqual(bad.map((f) => path.relative(TOOLS, f)), []);
});
