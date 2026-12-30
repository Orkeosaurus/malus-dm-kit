// Tests for the repo's safety check (tools/check-commit.sh) and its pre-commit hook, thread "Stop the
// repo sync's stuck processes", 2026-11-20. The sync job had left 36 Git Bash processes of the check
// running on the PC; the check now reads git's output from files, not pipes, and gives up at a time limit.
// Each test makes a throwaway git repo holding a copy of the check. Run anywhere with Node 20+, git and
// bash:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, readdirSync, chmodSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SCRIPT = path.join(ROOT, "tools/check-commit.sh");
const HOOK = path.join(ROOT, "tools/git-hooks/pre-commit");
const GIT_ENV = { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.com", GIT_COMMITTER_NAME: "t",
                  GIT_COMMITTER_EMAIL: "t@example.com", GIT_CONFIG_NOSYSTEM: "1", HOME: tmpdir() };

function makeRepo(t) {
  const dir = mkdtempSync(path.join(tmpdir(), "check-commit-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const temp = path.join(dir, ".tmp");                       // TMPDIR for the check: must end up empty
  mkdirSync(temp);
  const env = { ...process.env, ...GIT_ENV, TMPDIR: temp };
  const git = (...args) => {
    const r = spawnSync("git", args, { cwd: dir, env, encoding: "utf8" });
    assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  git("init", "-q", "-b", "main");
  writeFileSync(path.join(dir, ".gitignore"), ".tmp/\n");
  mkdirSync(path.join(dir, "tools/git-hooks"), { recursive: true });
  copyFileSync(SCRIPT, path.join(dir, "tools/check-commit.sh"));
  copyFileSync(HOOK, path.join(dir, "tools/git-hooks/pre-commit"));
  chmodSync(path.join(dir, "tools/check-commit.sh"), 0o755);
  chmodSync(path.join(dir, "tools/git-hooks/pre-commit"), 0o755);
  git("add", "-A");
  git("commit", "-q", "-m", "start");
  const put = (rel, body) => {
    mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    writeFileSync(path.join(dir, rel), body);
  };
  // The check as the sync job runs it (bash tools/check-commit.sh ...), from another folder
  const check = (args = [], extra = {}) => {
    const r = spawnSync("bash", [path.join(dir, "tools/check-commit.sh"), ...args],
                        { cwd: tmpdir(), env: { ...env, ...extra }, encoding: "utf8", timeout: 60000 });
    return { code: r.status, err: r.stderr };
  };
  return { dir, temp, env, git, put, check };
}

test("staged files: a clean one passes, and the temp folder is left empty", (t) => {
  const r = makeRepo(t);
  r.put("dm-kit/npcs/someone.md", "# Someone\n");
  r.git("add", "-A");
  const out = r.check();
  assert.equal(out.code, 0, out.err);
  assert.deepEqual(readdirSync(r.temp), []);
});

test("staged files: book text, a big file and a key are each blocked", (t) => {
  const r = makeRepo(t);
  r.put("dm-kit/books/core.txt", "book text\n");
  r.put("notes/scan.pdf", "%PDF\n");
  r.put("notes/big.txt", "x".repeat(5 * 1024 * 1024 + 1));
  r.put("notes/keys.md", "token gh" + "p_" + "a".repeat(36) + "\n");
  r.git("add", "-A");
  const out = r.check();
  assert.equal(out.code, 1);
  for (const f of ["dm-kit/books/core.txt", "notes/scan.pdf", "notes/big.txt", "notes/keys.md"])
    assert.match(out.err, new RegExp(`BLOCKED: ${f.replace(/[.]/g, "\\.")}:`), out.err);
  assert.deepEqual(readdirSync(r.temp), []);
});

// review item 26 (2026-12-25): session zero tells each player their note is kept on the host's PC
test("staged files: a player's taste note and a spotlight sheet are blocked; the folder's README and template pass", (t) => {
  const NOTES = ["dm-kit/players/sable.md", "dm-kit/players/practice/bo.md", "dm-kit/players/spotlight-campaign.json",
    "dm-kit/players/practice/spotlight-tutorial.json", "dm-kit/players/sable.md.tmp"];
  const KEPT = ["dm-kit/players/README.md", "dm-kit/players/_template.md", "dm-kit/players/practice/README.md", "dm-kit/players-guide.md"];
  const r = makeRepo(t);
  for (const f of KEPT) r.put(f, "kept\n");
  r.git("add", "-A");
  assert.equal(r.check().code, 0, "what explains the folder is committed");
  for (const f of NOTES) r.put(f, "a note\n");
  r.git("add", "-A");
  const out = r.check();
  assert.equal(out.code, 1);
  for (const f of NOTES) assert.match(out.err, new RegExp(`BLOCKED: ${f.replace(/[.]/g, "\\.")}:`), out.err);
  for (const f of KEPT) assert.doesNotMatch(out.err, new RegExp(`BLOCKED: ${f.replace(/[.]/g, "\\.")}:`), out.err);
});

test(".gitignore keeps the notes and sheets out and the folder's README and template in", () => {
  const ignored = (f) => spawnSync("git", ["check-ignore", "-q", "--no-index", f], { cwd: ROOT }).status === 0;
  for (const f of ["dm-kit/players/sable.md", "dm-kit/players/practice/bo.md", "dm-kit/players/spotlight-campaign.json",
    "dm-kit/players/practice/spotlight-tutorial.json", "dm-kit/players/sable.md.tmp"]) assert.ok(ignored(f), f);
  for (const f of ["dm-kit/players/README.md", "dm-kit/players/_template.md", "dm-kit/players/practice/README.md"]) assert.ok(!ignored(f), f);
  const tracked = spawnSync("git", ["ls-files", "dm-kit/players"], { cwd: ROOT, encoding: "utf8" }).stdout.trim().split("\n").sort();
  assert.deepEqual(tracked, ["dm-kit/players/README.md", "dm-kit/players/_template.md", "dm-kit/players/practice/README.md"]);
});

test("--range: checks the files changed between two commits, as they are at the second", (t) => {
  const r = makeRepo(t);
  const a = r.git("rev-parse", "HEAD");
  r.put("dm-kit/panel/ok.py", "print('ok')\n");
  r.git("add", "-A");
  r.git("-c", "core.hooksPath=/dev/null", "commit", "-q", "-m", "ok");
  const b = r.git("rev-parse", "HEAD");
  assert.equal(r.check(["--range", `${a}..${b}`]).code, 0);
  r.put("dm-kit/panel/state.json", "{}\n");
  r.git("add", "-A");
  r.git("-c", "core.hooksPath=/dev/null", "commit", "-q", "-m", "state");
  const c = r.git("rev-parse", "HEAD");
  const out = r.check(["--range", `${a}..${c}`]);
  assert.equal(out.code, 1);
  assert.match(out.err, /BLOCKED: dm-kit\/panel\/state\.json:/);
  assert.equal(r.check(["--range", `${b}..${b}`]).code, 0);   // nothing changed
});

test("usage and git errors exit 2", (t) => {
  const r = makeRepo(t);
  assert.equal(r.check(["--range"]).code, 2);
  assert.equal(r.check(["--range", "HEAD"]).code, 2);
  assert.equal(r.check(["--bogus"]).code, 2);
  assert.equal(r.check(["--range", "HEAD..nosuchref"]).code, 2);
  assert.deepEqual(readdirSync(r.temp), []);
});

test("the pre-commit hook runs the check: a blocked file stops the commit, a clean one goes in", (t) => {
  const r = makeRepo(t);
  r.git("config", "core.hooksPath", "tools/git-hooks");
  r.put("dm-kit/panel/logs/bridge.log", "log\n");
  r.git("add", "-A");
  const bad = spawnSync("git", ["commit", "-q", "-m", "log"], { cwd: r.dir, env: r.env, encoding: "utf8" });
  assert.notEqual(bad.status, 0);
  assert.match(bad.stderr, /BLOCKED: dm-kit\/panel\/logs\/bridge\.log:/);
  r.git("reset", "-q");
  r.put("dm-kit/campaign-log.md", "# Log\n");
  r.git("add", "dm-kit/campaign-log.md");
  r.git("commit", "-q", "-m", "log entry");
  assert.deepEqual(readdirSync(r.temp), []);
});

test("a git that never answers: the check gives up at its time limit and lets nothing through", (t) => {
  const r = makeRepo(t);
  r.put("dm-kit/npcs/someone.md", "# Someone\n");
  r.git("add", "-A");
  const fake = path.join(r.dir, ".tmp-bin");
  mkdirSync(fake);
  writeFileSync(path.join(fake, "git"), "#!/bin/sh\nexec sleep 60\n");
  chmodSync(path.join(fake, "git"), 0o755);
  const t0 = Date.now();
  const out = r.check([], { PATH: `${fake}:${process.env.PATH}`, CHECK_COMMIT_SECONDS: "1" });
  const took = Date.now() - t0;
  assert.equal(out.code, 124, out.err);
  assert.match(out.err, /check-commit: gave up after 1 s/);
  assert.ok(took < 15000, `took ${took} ms`);
  // and the sleeping "git" was ended with it: no process of it is left
  const ps = spawnSync("ps", ["-eo", "args"], { encoding: "utf8" });
  if (ps.status === 0) assert.ok(!ps.stdout.split("\n").some((l) => l.trim() === "sleep 60"), "a sleep 60 was left running");
});

test("the check reads git through files: no process substitution, no $(git ...), no pipes", () => {
  const code = readFileSync(SCRIPT, "utf8").split("\n").filter((l) => !/^\s*#/.test(l))
    .map((l) => l.replace(/'[^']*'/g, "''"));                 // the key patterns hold | inside quotes
  for (const [i, l] of code.entries()) {
    assert.ok(!l.includes("<("), `line ${i}: process substitution: ${l}`);
    assert.ok(!/\$\(\s*git\b/.test(l), `line ${i}: $(git ...): ${l}`);
    assert.ok(!/[^|]\|[^|]/.test(l.replace(/\|\|/g, "")), `line ${i}: a pipe: ${l}`);
  }
});
