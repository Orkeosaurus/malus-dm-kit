// Tests for the code checker (tools/lint/lint.mjs: ESLint with only the rules that mean a real slip), thread
// "Find modding tools worth installing", 2026-12-17 (Dustin's card: "Add the code checker").
// The checker is a cloud check: `npm ci --prefix tools/lint` once per clone, then these tests read every script
// in the repo. It is never installed on the PC, so on Windows the tests skip when it is missing; anywhere else
// a missing checker is a failure that says how to install it.
//   node --test tools/test/lint.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { installed, ignored, tracked, lintText, lintFiles, format, INSTALL } from "../lint/lint.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CLI = path.join(ROOT, "tools/lint/lint.mjs");
const MODULE = "dm-kit/voice/foundry-module/malus-narrator";
// Not installed on the PC, by design: every test that needs the checker skips there. In a cloud clone nothing
// skips, so a clone that never ran the install fails the first test with the command to run.
const skip = !installed() && process.platform === "win32" ? "the code checker is not installed on the PC (it is a cloud check)" : false;
const rules = (problems) => problems.map((p) => p.rule);

test("the code checker is installed in a cloud clone", { skip }, () => {
  assert.ok(installed(), `the code checker is not installed in this clone. Run: ${INSTALL}`);
});

test("a name nothing defines is reported with its file and line", { skip }, async () => {
  const p = await lintText("const a = 1;\nconsole.log(gmae.actors, a);\n", `${MODULE}/x.js`);
  assert.equal(p.length, 1);
  assert.deepEqual([p[0].file, p[0].line, p[0].rule], [`${MODULE}/x.js`, 2, "no-undef"]);
  assert.match(p[0].message, /gmae/);
});

test("Foundry's names, the narrator module's own and the browser's pass", { skip }, async () => {
  const text = `Hooks.on("ready", async () => {
    ui.notifications.info(game.world.id + canvas.scene?.id + CONFIG.debug + CONST.USER_ROLES.GAMEMASTER);
    const a = await fromUuid("Actor.x"), b = fromUuidSync("Actor.y"), c = foundry.utils.deepClone({});
    globalThis.MalusFight?.state(); MalusFight.state(); MalusTests.owed();
    document.title = String(a ?? b ?? c); await fetch("x"); setTimeout(() => {}, 1);
  });\n`;
  assert.deepEqual(await lintText(text, `${MODULE}/x.js`), []);
});

test("a key written twice in one object is reported", { skip }, async () => {
  const p = await lintText("export const r = {\n  world: 1,\n  other: 2,\n  world: 3,\n};\n", `${MODULE}/x.js`);
  assert.deepEqual(p.map((x) => [x.line, x.rule]), [[4, "no-dupe-keys"]]);
});

test("a macro body is read as the function Foundry makes of it: return, await, and the names it is handed", { skip }, async () => {
  const body = "const a = await fromUuid(scope.uuid) ?? actor ?? token?.actor ?? character;\nif (!a) return;\nreturn a.name + args[0] + speaker.alias;\n";
  assert.deepEqual(await lintText(body, "foundry-macros/x.js"), []);
  assert.deepEqual(await lintText(body, "dm-kit/foundry/x.js"), [], "a body kept elsewhere is known by its top-level return");
});

test("a slip in a macro body keeps its true line and column", { skip }, async () => {
  const p = await lintText("oops1();\nif (!scope.x) return;\nreturn oops3;\n", "foundry-macros/x.js");
  assert.deepEqual(p.map((x) => [x.line, x.column, x.rule]), [[1, 1, "no-undef"], [3, 8, "no-undef"]]);
});

test("scope and args mean nothing outside a macro body", { skip }, async () => {
  assert.deepEqual(rules(await lintText("export const x = scope.y + args[0];\n", `${MODULE}/x.js`)), ["no-undef", "no-undef"]);
});

test("a stray top-level return in a Node script is a slip, not a macro body", { skip }, async () => {
  assert.deepEqual(rules(await lintText("const a = 1;\nif (a) return;\nconsole.log(a);\n", "tools/x.mjs")), ["syntax"]);
});

test("code for Foundry's page may not use Node's names; a tool may", { skip }, async () => {
  const text = "export const a = process.argv.length + Buffer.from('x').length;\n";
  assert.deepEqual(rules(await lintText(text, `${MODULE}/x.js`)), ["no-undef", "no-undef"]);
  assert.deepEqual(await lintText(text, "tools/x.mjs"), []);
  assert.deepEqual(await lintText("if (typeof module !== 'undefined' && module.exports) module.exports = {};\n", "dm-kit/foundry/x.js"), [],
    "the guard that lets a Node test load a page script");
});

test("the browser's everyday-named globals do not hide a forgotten declaration", { skip }, async () => {
  const p = await lintText("export const label = name + ': ' + status;\nexport const w = window.name;\n", `${MODULE}/x.js`);
  assert.deepEqual(p.map((x) => [x.line, x.rule]), [[1, "no-restricted-globals"], [1, "no-restricted-globals"]]);
});

test("a file the checker cannot read is a slip, never a silent pass", { skip }, async () => {
  assert.deepEqual(rules(await lintText("const a = gmae;\n", "tools/x.cjs")), ["not-read"]);
  assert.deepEqual(rules(await lintText("const a: number = 1;\n", "tools/x.ts")), ["not-read"]);
});

test("a script that does not parse is reported, not passed over", { skip }, async () => {
  const p = await lintText("const = 3;\n", "tools/x.mjs");
  assert.deepEqual(p.map((x) => [x.line, x.rule]), [[1, "syntax"]]);
});

test("what is not a slip passes: a setter written back to, an unused name, a wait loop, a file's own global line", { skip }, async () => {
  const text = `/* global pageHelper */
const o = { a: 1 }; o.a = o.a;
const unused = 3;
let done = false; setTimeout(() => { done = true; }, 5);
while (!done) await new Promise((r) => setTimeout(r, 1));
export const v = pageHelper();\n`;
  assert.deepEqual(await lintText(text, "dm-kit/build-test/x/test-x.mjs"), []);
});

test("slips that cost a PC round are reported: a constant test, code after a return, a const written twice", { skip }, async () => {
  const text = `export function f(a) {
  const k = 1;
  if (typeof a ?? null) k = 2;
  return k;
  a += 1;
}\n`;
  assert.deepEqual(rules(await lintText(text, "tools/x.mjs")).sort(), ["no-const-assign", "no-constant-binary-expression", "no-unreachable"]);
});

test("old build archives and saved test results are left out; live folders are read", () => {
  assert.equal(ignored("project-files/builds/dungeon-maker/src/outdoor.js"), true);
  assert.equal(ignored("dm-kit/build-test/scene-maker-drop/results/dungeon-survey/scripts/probe-macro.js"), true);
  assert.equal(ignored("tools/lint/node_modules/eslint/lib/api.js"), true);
  for (const f of [`${MODULE}/health.js`, "dm-kit/foundry/dm-helper.js", "foundry-macros/dm-tools.js", "tools/game-on.mjs", "dm-kit/build-test/loot/test-loot.mjs"])
    assert.equal(ignored(f), false, f);
});

test("the list of scripts is git's: every .js and .mjs it tracks or would add, minus what is left out", () => {
  const files = tracked();
  assert.ok(files.includes(`${MODULE}/health.js`) && files.includes("tools/lint/lint.mjs") && files.includes("foundry-macros/dm-tools.js"));
  assert.ok(files.every((f) => /\.m?js$/.test(f) && !ignored(f)));
});

test("every script in the repo passes the code checker", { skip }, async () => {
  const problems = await lintFiles(tracked());
  assert.deepEqual(problems.map(format), []);
});

test("the command names file and line and exits 1 on a slip, 0 on a clean file, 2 on a file that is not there", { skip }, (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "malus-lint-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bad = path.join(dir, "bad.mjs"), good = path.join(dir, "good.mjs");
  writeFileSync(bad, "export const a = 1;\nexport const b = notThere + a;\n");
  writeFileSync(good, "export const a = 1;\n");
  const cli = (...args) => spawnSync(process.execPath, [CLI, ...args], { cwd: ROOT, encoding: "utf8" });
  const r1 = cli(bad, good);
  assert.equal(r1.status, 1, r1.stdout + r1.stderr);
  assert.match(r1.stdout, /bad\.mjs:2:18 no-undef .*notThere/);
  assert.match(r1.stdout, /1 slip in 2 scripts/);
  const r0 = cli(good, "tools/lint/lint.mjs");
  assert.equal(r0.status, 0, r0.stdout + r0.stderr);
  assert.match(r0.stdout, /2 scripts clean/);
  assert.equal(cli(path.join(dir, "none.mjs")).status, 2);
  // a path is taken from where the command is typed, not from the repo's top folder
  const rHere = spawnSync(process.execPath, [CLI, "lint.mjs", "../game-on.mjs"], { cwd: path.join(ROOT, "tools/lint"), encoding: "utf8" });
  assert.equal(rHere.status, 0, rHere.stdout + rHere.stderr);
  assert.match(rHere.stdout, /2 scripts clean/);
});

// On the PC dm-kit/ and rules-clerk/ are links, and Node follows a link to the real folder: a relative import that
// climbs out of one finds the clone here and nothing there (the bag test, 2026-12-30). Such a script loads the file
// from the folder it is run in: import(pathToFileURL(path.resolve("tools/...")).href).
test("no script in a linked folder imports by a path that climbs out of it", () => {
  const out = [];
  for (const file of tracked().map((f) => path.relative(ROOT, path.resolve(ROOT, f)).split(path.sep).join("/"))) {
    const top = ["dm-kit", "rules-clerk"].find((d) => file.startsWith(`${d}/`));
    if (!top) continue;
    for (const [, spec] of readFileSync(path.join(ROOT, file), "utf8").matchAll(/^\s*(?:import|export)\b[^;\n]*?["'](\.\.?\/[^"']+)["']/gm)) {
      const to = path.posix.join(path.posix.dirname(file), spec);
      if (!to.startsWith(`${top}/`)) out.push(`${file}: ${spec}`);
    }
  }
  assert.deepEqual(out, []);
});
