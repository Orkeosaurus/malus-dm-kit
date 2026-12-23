// The world backups' new home on J: (project review item 1): the mover, and the one rule its three users share.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { compare, moveFolder, plan, survey } from "../../dm-kit/build-test/world-backups/mover.mjs";
import { BACKUP_ROOT, BACKUPS } from "../world-cli/pc.mjs";

const here = path.resolve(import.meta.dirname, "..", "..");
function backup() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "bk-")), from = path.join(dir, "c", "malus-1"), to = path.join(dir, "j", "malus-1");
  mkdirSync(path.join(from, "data", "actors"), { recursive: true });
  mkdirSync(path.join(from, "data", "empty"));
  writeFileSync(path.join(from, "world.json"), "{}");
  writeFileSync(path.join(from, "data", "actors", "000001.ldb"), "a".repeat(5000));
  return { from, to };
}

test("a backup moves whole: every file the same, empty folders too, the original gone", () => {
  const { from, to } = backup();
  assert.deepEqual(moveFolder(from, to), { state: "moved", files: 2, bytes: 5002 });
  assert.ok(!existsSync(from));
  assert.ok(existsSync(path.join(to, "data", "empty")));
  assert.equal(readFileSync(path.join(to, "data", "actors", "000001.ldb"), "utf8").length, 5000);
});

test("a copy cut short is finished: the half-written file is copied again", () => {
  const { from, to } = backup();
  mkdirSync(path.join(to, "data", "actors"), { recursive: true });
  writeFileSync(path.join(to, "data", "actors", "000001.ldb"), "b".repeat(5000));   // the right size, the wrong words
  assert.equal(moveFolder(from, to).state, "moved");
  assert.match(readFileSync(path.join(to, "data", "actors", "000001.ldb"), "utf8"), /^a+$/);
});

test("a folder that holds a link stays, and nothing is removed", () => {
  const { from, to } = backup();
  symlinkSync(os.tmpdir(), path.join(from, "data", "link"));
  let removed = 0;
  const r = moveFolder(from, to, { remove: () => removed++ });
  assert.equal(r.state, "kept");
  assert.equal(removed, 0);
  assert.ok(existsSync(path.join(from, "world.json")));
});

test("compare names a missing file and a changed one", () => {
  const { from, to } = backup();
  mkdirSync(to, { recursive: true });
  writeFileSync(path.join(to, "world.json"), "[]");
  assert.deepEqual(compare(from, to, survey(from).files).sort(), [path.join("data", "actors", "000001.ldb"), "world.json"]);
});

test("an original that cannot be taken away is said so, not called kept", () => {
  const { from, to } = backup();
  const r = moveFolder(from, to, { remove: () => { throw new Error("EPERM"); } });
  assert.equal(r.state, "copied");
  assert.match(r.why, /EPERM/);
});

test("only copies of the world move: Foundry's own backups and a module's old copy stay", () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "backups-"));
  for (const d of ["malus-world/malus-2026-12-22_222000", "malus-world-builds/malus-2026-12-16_133440-before-loot102", "malus-world-change/malus-20261223-044108",
    "pre-v14-2026-11-08", "malus-pre-item-piles-2026-11-15", "malus-before-premium-modules-2026-11-15",
    "malus-narrator-installed-2026-11-18", "malus-narrator-pre-player-login-2026-11-17", "worlds/malus", "snapshots"]) mkdirSync(path.join(root, d), { recursive: true });
  writeFileSync(path.join(root, "handler.mjs.orig"), "x");
  const { jobs, left } = plan(root, "TO");
  assert.deepEqual(jobs.map(([, to]) => to).sort(), [
    path.join("TO", "malus-world", "malus-2026-12-22_222000"), path.join("TO", "malus-world-builds", "malus-2026-12-16_133440-before-loot102"),
    path.join("TO", "malus-world-change", "malus-20261223-044108"), path.join("TO", "older", "malus-before-premium-modules-2026-11-15"),
    path.join("TO", "older", "malus-pre-item-piles-2026-11-15"), path.join("TO", "older", "pre-v14-2026-11-08")].sort());
  assert.deepEqual(left.sort(), ["handler.mjs.orig", "malus-narrator-installed-2026-11-18", "malus-narrator-pre-player-login-2026-11-17", "snapshots", "worlds"]);
});

test("Start Malus, Check Malus and World CLI back up under the same folder on J:", () => {
  const c = JSON.parse(readFileSync(path.join(here, "dm-kit", "panel", "check-config.json"), "utf8"));
  const ps = readFileSync(path.join(here, "dm-kit", "panel", "start-malus.ps1"), "utf8");
  assert.equal(c.backups, `${BACKUP_ROOT}\\malus-world`);
  assert.ok(ps.includes(`$backups = "${c.backups}"`));
  assert.equal(BACKUPS, `${BACKUP_ROOT}\\malus-world-change`);
});

test("the mover runs on the PC, where dm-kit is a link to another drive", () => {
  const clone = mkdtempSync(path.join(os.tmpdir(), "clone-")), kit = mkdtempSync(path.join(os.tmpdir(), "kit-"));
  cpSync(path.join(here, "dm-kit", "build-test", "world-backups"), path.join(kit, "build-test", "world-backups"), { recursive: true });
  symlinkSync(kit, path.join(clone, "dm-kit"));
  symlinkSync(path.join(here, "tools"), path.join(clone, "tools"));
  const r = spawnSync(process.execPath, ["dm-kit/build-test/world-backups/move-backups.mjs"], { cwd: clone, encoding: "utf8" });
  assert.match(r.stdout, /^FAIL .* is (not there|missing or is a link)/, r.stderr);   // it started; there is no J: here
});
