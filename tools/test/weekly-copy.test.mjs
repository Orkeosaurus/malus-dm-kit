// The weekly copy of the world into OneDrive (tools/weekly-copy.mjs), with a stand-in for tar and OneDrive.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { due, goodBackups, weeklyCopy, zipFolder } from "../weekly-copy.mjs";

const DAY = 86400000, NOW = +new Date(2026, 11, 23, 12, 0, 0);
const A = "malus-2026-12-10_120000", B = "malus-2026-12-22_222007";

test("due: the newest backup, once a week, never the same one twice", () => {
  const good = new Set([A, B]);
  assert.deepEqual(due(good, B, [], 0, NOW), { copy: B });
  assert.match(due(good, B, [`${B}.zip`], NOW - 30 * DAY, NOW).why, /already there/);
  assert.match(due(good, B, [`${A}.zip`], NOW - 6 * DAY, NOW).why, /under a week/);
  assert.deepEqual(due(good, B, [`${A}.zip`], NOW - 6 * DAY, NOW, true), { copy: B });
  assert.deepEqual(due(good, B, [`${A}.zip`], NOW - 8 * DAY, NOW), { copy: B });
  assert.match(due(good, undefined, [], 0, NOW).why, /no world backup/);
});

test("only a backup Start Malus called good goes, and no older one in its place", () => {
  const good = goodBackups([
    `2026-12-10 12:00:09 backup ok: C:\\old place\\${A}`,
    `2026-12-22 22:20:15 backup had errors (8): J:\\Malus Backups\\malus-world\\${B}`, ""].join("\r\n"));
  assert.deepEqual([...good], [A]);
  assert.match(due(good, B, [], 0, NOW, true).why, /not called .*good/);
});

// A OneDrive folder with zips copied so many days ago; `up` names the ones that uploaded.
function setup(zips = {}, up = []) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "weekly-")), backups = path.join(dir, "j", "malus-world"), offsite = path.join(dir, "OneDrive", "Malus Backups");
  for (const n of [A, B, "malus-notes"]) mkdirSync(path.join(backups, n), { recursive: true });
  mkdirSync(path.join(dir, "OneDrive"));
  const log = path.join(dir, "start-malus.log");
  writeFileSync(log, [A, B].map((n) => `2026-12-22 22:20:15 backup ok: J:\\Malus Backups\\malus-world\\${n}\r\n`).join(""));
  for (const [n, days] of Object.entries(zips)) {
    mkdirSync(offsite, { recursive: true });
    writeFileSync(path.join(offsite, n), "old");
    utimesSync(path.join(offsite, n), new Date(NOW - days * DAY), new Date(NOW - days * DAY));
  }
  const freed = [], zip = (from, to) => writeFileSync(to, `zip of ${path.basename(from)}`);
  const cloud = { uploaded: (f) => up.includes(path.basename(f)), free: (f) => freed.push(path.basename(f)) };
  return { dir, offsite, freed, opts: { backups, offsite, log, now: NOW, zip, cloud, gameOn: () => "off" } };
}
const OLD = { "malus-2026-12-01_120000.zip": 21, "malus-2026-12-08_120000.zip": 14 };

test("a copy: the newest backup lands whole, two are kept, other files are left alone", () => {
  const s = setup({ ...OLD, "my notes.zip": 90 }, Object.keys(OLD));
  const r = weeklyCopy(s.opts);
  assert.equal(r.state, "copied");
  assert.deepEqual(readdirSync(s.offsite).sort(), ["malus-2026-12-08_120000.zip", `${B}.zip`, "my notes.zip"]);
  assert.deepEqual(r.pruned, ["malus-2026-12-01_120000.zip"]);
  assert.deepEqual(s.freed, [`${B}.zip`]);
  assert.deepEqual(readdirSync(path.join(s.dir, "j")), ["malus-world"], "nothing left beside the backups");
});

test("the newest copy that uploaded is never dropped for ones that did not", () => {
  const s = setup(OLD, ["malus-2026-12-01_120000.zip"]);
  assert.deepEqual(weeklyCopy(s.opts).pruned, []);
  assert.equal(readdirSync(s.offsite).length, 3);
  assert.deepEqual(s.freed, ["malus-2026-12-08_120000.zip", `${B}.zip`], "a copy still on the disk is asked for again");
});

test("a zip that fails puts nothing in OneDrive and takes nothing away", () => {
  const s = setup(OLD);
  assert.throws(() => weeklyCopy({ ...s.opts, zip: () => { throw new Error("disk full"); } }), /disk full/);
  assert.deepEqual(readdirSync(s.offsite).sort(), Object.keys(OLD));
});

test("what a cut-off run left is cleared, one still being written is not", () => {
  const s = setup(OLD), left = path.join(s.offsite, "malus-2026-12-15_120000.zip.77.tmp"), busy = path.join(s.offsite, `${B}.zip.78.tmp`);
  for (const [f, hours] of [[left, 5], [busy, 0]]) { writeFileSync(f, "x"); utimesSync(f, new Date(NOW - hours * 3600000), new Date(NOW - hours * 3600000)); }
  weeklyCopy(s.opts);
  assert.ok(!existsSync(left) && existsSync(busy));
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
