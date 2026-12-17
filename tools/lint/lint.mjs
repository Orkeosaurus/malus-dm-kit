// The code checker: reads the repo's scripts for slips before a build pushes (ESLint, rules in eslint.config.mjs).
// Thread "Find modding tools worth installing", 2026-12-17 (Dustin's card: "Add the code checker").
// A cloud check only: it is never installed or run on the PC, and it changes no file.
//
//   npm ci --prefix tools/lint            once per clone
//   node tools/lint/lint.mjs              every .js and .mjs git tracks or would add
//   node tools/lint/lint.mjs <file> ...   only these (a scratch file outside the repo works too)
// Prints `file:line:column rule message` for each slip. Exit 0 clean, 1 slips, 2 it could not run.
// It reads .js and .mjs; any other file it is handed is a slip ("not-read"), never a silent pass.
// The node tests run it over every script too (tools/test/lint.test.mjs).
//
// A macro body (foundry-macros/*.js, or any .js with a top-level `return`) is not a whole script: Foundry 14 makes
// an async function of it and hands it `speaker`, `actor`, `token`, `character`, `scope` and each key of the scope
// (client/documents/macro.mjs; ours pass `args`). It is read that way, and its lines keep their numbers.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
export const INSTALL = "npm ci --prefix tools/lint";

export const installed = () => existsSync(path.join(HERE, "node_modules/eslint/package.json"));

// Left out: old build archives, saved results of past tests, and installed packages.
export const ignored = (rel) => /(^|\/)node_modules\//.test(rel) || rel.startsWith("project-files/builds/") || /^dm-kit\/build-test\/[^/]+\/results\//.test(rel);

// Every .js and .mjs git tracks or would add (a build's new, not yet staged scripts too; nothing .gitignore keeps
// out), minus what is left out. Repo-relative with forward slashes.
export function tracked() {
  const out = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "*.js", "*.mjs"],
    { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return [...new Set(out.split("\0").filter(Boolean))].filter((f) => !ignored(f) && existsSync(path.join(ROOT, f))).sort();
}

let eslint = null;
async function engine() {
  if (eslint) return eslint;
  if (!installed()) throw new Error(`the code checker is not installed in this clone. Run: ${INSTALL}`);
  const { ESLint } = await import("eslint");
  eslint = new ESLint({ cwd: ROOT, overrideConfigFile: path.join(HERE, "eslint.config.mjs") });
  return eslint;
}

const MACRO_HEAD = "/* global speaker, actor, token, character, scope, args */(async function(){";
const MACRO_TAIL = "\n})();\n";
const isMacroPath = (rel) => rel.startsWith("foundry-macros/");

// The path the rules see for a script: its own place in the repo, or a made-up one for a file outside it.
function repoPath(file) {
  const rel = path.relative(ROOT, path.resolve(ROOT, file)).split(path.sep).join("/");
  return rel.startsWith("..") ? `outside/${path.basename(file)}` : rel;
}

async function check(text, rel, asMacro) {
  // the rules cover .js and .mjs only: a file that was not read must not count as clean
  const notRead = [{ line: 1, column: 1, rule: "not-read", message: "the checker reads only .js and .mjs files" }];
  if (!/\.m?js$/.test(rel)) return notRead;
  const [r] = await (await engine()).lintText(asMacro ? MACRO_HEAD + text + MACRO_TAIL : text, { filePath: path.join(ROOT, rel) });
  if (!r || r.messages.some((m) => !m.ruleId && !m.fatal)) return notRead;   // ESLint's own "file ignored" notice
  return r.messages.filter((m) => m.fatal || m.severity === 2).map((m) => ({
    line: m.line ?? 1,
    column: asMacro && m.line === 1 ? Math.max(1, (m.column ?? 1) - MACRO_HEAD.length) : (m.column ?? 1),
    rule: m.fatal ? "syntax" : m.ruleId,
    message: String(m.message).replace(/^Parsing error: /, ""),
  }));
}

// The slips in one script's text. `file` (repo-relative, or anywhere) names it in the result and picks how it is read.
export async function lintText(text, file) {
  const rel = repoPath(file);
  let found = await check(text, rel, isMacroPath(rel));
  // a .js kept elsewhere (dm-kit/foundry/) is a macro body when it returns at its top level; a .mjs never is
  if (!isMacroPath(rel) && rel.endsWith(".js") && found.some((p) => p.rule === "syntax" && /'return' outside of function/.test(p.message)))
    found = await check(text, rel, true);
  return found.map((p) => ({ file, ...p }));
}

export async function lintFiles(files) {
  const all = [];
  for (const f of files) all.push(...await lintText(readFileSync(path.resolve(ROOT, f), "utf8"), f));
  return all;
}

export const format = (p) => `${p.file}:${p.line}:${p.column} ${p.rule} ${p.message}`;

// A file named on the command line, from where the command was typed: repo-relative when inside the repo.
function fromHere(arg) {
  const abs = path.resolve(process.cwd(), arg), rel = path.relative(ROOT, abs);
  return rel.startsWith("..") || path.isAbsolute(rel) ? abs : rel.split(path.sep).join("/");
}

async function main(args) {
  let problems, files;
  try {
    files = args.length ? args.map(fromHere) : tracked();
    const missing = files.filter((f) => !existsSync(path.resolve(ROOT, f)));
    if (missing.length) { console.error(`not found: ${missing.join(", ")}`); return 2; }
    problems = await lintFiles(files);
  } catch (e) { console.error(e.message); return 2; }
  for (const p of problems) console.log(format(p));
  const n = files.length, s = n === 1 ? "script" : "scripts";
  console.log(problems.length ? `${problems.length} ${problems.length === 1 ? "slip" : "slips"} in ${n} ${s}` : `${n} ${s} clean`);
  return problems.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) process.exitCode = await main(process.argv.slice(2));
