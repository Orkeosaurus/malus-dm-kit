// The weekly copy of the world into OneDrive (tools/weekly-copy.mjs), with a stand-in for tar and OneDrive.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { due, weeklyCopy, zipFolder } from "../weekly-copy.mjs";

const DAY = 86400000, NOW = +new Date(2026, 11, 23, 12, 0, 0);
const A = "malus-2026-12-10_120000", B = "malus-2026-12-22_222007";

test("due: the newest backup, once a week, never the same one twice", () => {
  assert.deepEqual(due([A, B], [], 0, NOW), { copy: B });
  assert.match(due([A, B], [`${B}.zip`], NOW - 30 * DAY, NOW).why, /already there/);
  assert.match(due([A, B], [`${A}.zip`], NOW - 6 * DAY, NOW).why, /under a week/);
  assert.deepEqual(due([A, B], [`${A}.zip`], NOW - 6 * DAY, NOW, true), { copy: B });
  assert.deepEqual(due([A, B], [`${A}.zip`], NOW - 8 * DAY, NOW), { copy: B });
  assert.match(due([], [], 0, NOW).why, /no world backup/);
  assert.deepEqual(due([A, "malus-2026-12-23_115500"], [], 0, NOW, true), { copy: A }, "one made 5 minutes ago may be half done");
});

function setup(zips = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "weekly-")), backups = path.join(dir, "j", "malus-world"), offsite = path.join(dir, "OneDrive", "Malus Backups");
  for (const n of [A, B, "malus-notes"]) mkdirSync(path.join(backups, n), { recursive: true });
  mkdirSync(path.join(dir, "OneDrive"));
  for (const [n, days] of Object.entries(zips)) {
    mkdirSync(offsite, { recursive: true });
    writeFileSync(path.join(offsite, n), "old");
    utimesSync(path.join(offsite, n), new Date(NOW - days * DAY), new Date(NOW - days * DAY));
  }
  const freed = [], zip = (from, to) => writeFileSync(to, `zip of ${path.basename(from)}`);
  return { dir, offsite, freed, opts: { backups, offsite, now: NOW, zip, free: (f) => freed.push(path.basename(f)) } };
}

test("a copy: the newest backup lands whole, two are kept, other files are left alone", () => {
  const s = setup({ "malus-2026-12-01_120000.zip": 21, "malus-2026-12-08_120000.zip": 14, "my notes.zip": 90 });
  const r = weeklyCopy(s.opts);
  assert.equal(r.state, "copied");
  assert.deepEqual(readdirSync(s.offsite).sort(), ["malus-2026-12-08_120000.zip", `${B}.zip`, "my notes.zip"]);
  assert.deepEqual(r.pruned, ["malus-2026-12-01_120000.zip"]);
  assert.deepEqual(s.freed, [`${B}.zip`]);
  assert.ok(!existsSync(path.join(s.dir, "j", "weekly-copy.part.zip")));
});

test("a zip that fails puts nothing in OneDrive and takes nothing away", () => {
  const s = setup({ "malus-2026-12-01_120000.zip": 21, "malus-2026-12-08_120000.zip": 14 });
  assert.throws(() => weeklyCopy({ ...s.opts, zip: () => { throw new Error("disk full"); } }), /disk full/);
  assert.equal(readdirSync(s.offsite).length, 2);
});

test("no copy while a game is on, and none into a OneDrive that is not there", () => {
  const s = setup();
  assert.match(weeklyCopy({ ...s.opts, gameOn: () => "on" }).why, /game check says on/);
  assert.ok(!existsSync(s.offsite));
  assert.equal(weeklyCopy({ ...s.opts, offsite: path.join(s.dir, "Gone", "Malus Backups") }).state, "fail");
});

test("the zip is read back: a file short is a failure", () => {
  const s = setup(), from = path.join(s.opts.backups, B);
  mkdirSync(path.join(from, "data"));
  writeFileSync(path.join(from, "world.json"), "{}");
  writeFileSync(path.join(from, "data", "a.ldb"), "a");
  const tar = (list) => (args) => ({ status: 0, stderr: "", stdout: args[0] === "-t" ? list : "" });
  zipFolder(from, "x.zip", tar(`${B}/\r\n${B}/world.json\r\n${B}/data/\r\n${B}/data/a.ldb\r\n`));
  assert.throws(() => zipFolder(from, "x.zip", tar(`${B}/\n${B}/world.json\n`)), /holds 1 files, the backup 2/);
});
