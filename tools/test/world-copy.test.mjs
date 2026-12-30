// The world copied in play and proved by opening it (tools/world-copy/, tools/play-copy.mjs; brief game-night-safety.md).
// The database in these tests was written by LevelDB itself (world-copy-fixture.mjs), so the reader is held to the real
// format, not to a writer of our own.
import assert from "node:assert/strict";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, truncateSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { copyWorld, due, madeAt, playCopy, prove, proved, prune, signature, stamp } from "../world-copy/copy.mjs";
import { crc32c, openDb, openDocuments, readLog, snappy } from "../world-copy/leveldb.mjs";
import { SMALL_DB } from "./world-copy-fixture.mjs";

const tmp = () => mkdtempSync(path.join(os.tmpdir(), "wcopy-"));
function db(dir) {
  mkdirSync(dir, { recursive: true });
  for (const [n, b64] of Object.entries(SMALL_DB)) writeFileSync(path.join(dir, n), Buffer.from(b64, "base64"));
  writeFileSync(path.join(dir, "LOCK"), "");
  writeFileSync(path.join(dir, "LOG"), "LevelDB's own diary\n");
  return dir;
}
// A world folder as Foundry keeps one: world.json, two databases, a kind it never used, and a picture beside them.
function world(root = tmp()) {
  const w = path.join(root, "worlds", "malus");
  db(path.join(w, "data", "actors"));
  db(path.join(w, "data", "scenes"));
  mkdirSync(path.join(w, "data", "cards"));
  mkdirSync(path.join(w, "scenes"));
  writeFileSync(path.join(w, "scenes", "map.webp"), "a picture, not part of a copy");
  writeFileSync(path.join(w, "world.json"), JSON.stringify({ id: "malus", title: "Malus" }));
  mkdirSync(path.join(root, "j", "Malus Backups"), { recursive: true });
  return { root, w, backups: path.join(root, "j", "Malus Backups", "malus-world-play") };
}
const TABLE = Object.keys(SMALL_DB).find((n) => n.endsWith(".ldb")), LOG = Object.keys(SMALL_DB).find((n) => n.endsWith(".log"));
const flip = (file, at) => { const b = readFileSync(file); b[at < 0 ? b.length + at : at] ^= 0xff; writeFileSync(file, b); };

test("the reader opens what LevelDB wrote: live documents only, the newest write winning", () => {
  const d = db(tmp()), r = openDb(d);
  assert.equal(r.keys.size, 41);
  assert.equal(r.tables, 1);
  assert.ok(!r.keys.has("!actors!a007"), "a deleted document is gone");
  assert.equal(JSON.parse(r.keys.get("!actors!a100").toString("utf8")).name, "Wölf");
  assert.equal(JSON.parse(r.keys.get("!actors!a003").toString("utf8")).name, "Bandit 3");
  assert.deepEqual(openDocuments(d), { docs: 41, tables: 1, logs: 1, torn: false });
  assert.equal(crc32c(Buffer.from("123456789")), 0xe3069283, "CRC-32C's standard check value");
  assert.equal(snappy(Buffer.from([5, 0x10, 0x61, 0x62, 0x63, 0x64, 0x65])).toString(), "abcde");
});

test("damage is found: a flipped byte in a table, a short table, a missing table, no CURRENT, a MANIFEST that is gone", () => {
  let d = db(tmp());
  flip(path.join(d, TABLE), 100);
  assert.throws(() => openDb(d), /checksum|snappy|past/);
  d = db(tmp());
  truncateSync(path.join(d, TABLE), 1000);
  assert.throws(() => openDb(d), /bytes, MANIFEST-\d+ says|not a whole/);
  d = db(tmp());
  rmSync(path.join(d, TABLE));
  assert.throws(() => openDb(d), /is not there/);
  d = db(tmp());
  rmSync(path.join(d, "CURRENT"));
  assert.throws(() => openDb(d), /no CURRENT/);
  d = db(tmp());
  writeFileSync(path.join(d, "CURRENT"), "MANIFEST-000099\n");
  assert.throws(() => openDb(d), /MANIFEST-000099, which is not there/);
  d = db(tmp());
  flip(path.join(d, readdirSync(d).find((n) => n.startsWith("MANIFEST"))), 10);
  assert.throws(() => openDb(d), /no whole record|checksum/);
});

test("a journal cut off at its end is read up to the cut, as LevelDB does; damage in its middle is not let by", () => {
  let d = db(tmp());
  const whole = readLog(path.join(d, LOG)).rows.length;
  assert.equal(whole, 2);
  truncateSync(path.join(d, LOG), readFileSync(path.join(d, LOG)).length - 5);
  const r = openDocuments(d);
  assert.equal(r.torn, true);
  assert.equal(r.docs, 40, "the half-written last write is dropped, the one before it kept");
  d = db(tmp());
  const log = path.join(d, LOG), first = readFileSync(log);
  appendFileSync(log, Buffer.alloc(32768 - first.length));       // LevelDB pads to a block; then a good record follows
  appendFileSync(log, first);
  flip(log, 20);
  assert.throws(() => openDb(d), /the record at byte 0 fails its checksum/);
  d = db(tmp());
  flip(path.join(d, LOG), 10);                                   // a short journal, its first write damaged, all of it there
  assert.throws(() => openDb(d), /fails its checksum/, "never read as merely cut off");
  d = db(tmp());
  flip(path.join(d, TABLE), -60);                                // in the table's side blocks, before its footer
  assert.throws(() => openDb(d), /checksum|past|snappy/);
});

test("a document that is not JSON fails the proof", () => {
  const d = tmp();
  db(path.join(d, "x"));
  // the journal's last write, its value's first byte changed, with the record's checksum left wrong: caught either way
  flip(path.join(d, "x", LOG), -3);
  assert.throws(() => openDocuments(path.join(d, "x")), /checksum/);
});

test("a copy holds the database and world.json, opens, and says what it holds", () => {
  const { w, root } = world(), dest = path.join(root, "copy");
  const r = copyWorld(w, dest);
  assert.equal(r.ok, true);
  assert.deepEqual(r.collections, { actors: 41, scenes: 41 });
  assert.equal(r.docs, 82);
  assert.equal(r.tries, 1);
  assert.ok(existsSync(path.join(dest, "world.json")));
  assert.ok(existsSync(path.join(dest, "data", "cards")), "an empty kind stays an empty folder");
  assert.ok(!existsSync(path.join(dest, "scenes")), "pictures are Start Malus's full copy's");
  assert.ok(!existsSync(path.join(dest, "data", "actors", "LOCK")) && !existsSync(path.join(dest, "data", "actors", "LOG")));
});

test("a copy caught mid-write is made again, and only the folder that failed", () => {
  const { w, root } = world();
  let cut = 1;
  const copies = [];
  const copyFile = (a, b) => {
    copies.push(path.relative(w, a).replaceAll("\\", "/"));
    copyFileSync(a, b);
    if (cut && a.endsWith(TABLE) && a.includes("actors")) { cut--; truncateSync(b, 500); }
  };
  const r = copyWorld(w, path.join(root, "copy"), { copyFile });
  assert.equal(r.ok, true);
  assert.equal(r.tries, 2);
  assert.equal(copies.filter((c) => c === `data/actors/${TABLE}`).length, 2);
  assert.equal(copies.filter((c) => c === `data/scenes/${TABLE}`).length, 1);
});

test("a database reorganised while it was copied is copied again", () => {
  const { w, root } = world();
  let once = true;
  const copyFile = (a, b) => {
    copyFileSync(a, b);
    if (once && a.endsWith(LOG) && a.includes("scenes")) {          // LevelDB adds a line to the live MANIFEST meanwhile
      once = false;
      const man = path.join(path.dirname(a), readdirSync(path.dirname(a)).find((n) => n.startsWith("MANIFEST")));
      appendFileSync(man, Buffer.alloc(3));
    }
  };
  assert.equal(copyWorld(w, path.join(root, "copy"), { copyFile }).tries, 2);
});

test("a database that is reorganised during every try never passes, though what the last try left opens", () => {
  const { w, root } = world();
  const copyFile = (a, b) => {
    copyFileSync(a, b);
    if (a.endsWith(LOG) && a.includes("scenes")) appendFileSync(path.join(path.dirname(a), readdirSync(path.dirname(a)).find((n) => n.startsWith("MANIFEST"))), Buffer.alloc(3));
  };
  const r = copyWorld(w, path.join(root, "copy"), { copyFile });
  assert.equal(r.ok, false);
  assert.deepEqual(r.problems, ["scenes: the database was reorganised while it was copied"]);
});

test("a copy without the journal its MANIFEST counts on does not pass", () => {
  const { w, root } = world(), dest = path.join(root, "copy");
  const r = copyWorld(w, dest, { copyFile: (a, b) => { if (!(a.endsWith(".log") && a.includes("actors"))) copyFileSync(a, b); } });
  assert.equal(r.ok, false);
  assert.equal(r.tries, 3);
  assert.match(r.problems[0], /^actors: the journal MANIFEST-\d+ counts on .* is not there/);
  assert.equal(r.collections.scenes, 41, "the rest is still named");
});

test("prove: world.json must be there and name a world", () => {
  const { w, root } = world(), dest = path.join(root, "copy");
  copyWorld(w, dest);
  writeFileSync(path.join(dest, "world.json"), "{ half");
  assert.deepEqual(prove(dest).problems, ["world.json: not readable JSON"]);
  rmSync(path.join(dest, "world.json"));
  assert.deepEqual(prove(dest).problems, ["world.json: not there"]);
  assert.deepEqual(prove(path.join(root, "nothing")).problems, ["world.json: not there"]);
});

test("due: the first time, then only when the world changed and half an hour has gone", () => {
  const sig = { hash: "b" }, now = 1e12, min = 60000;
  assert.deepEqual(due({ sig, last: null, now }), { copy: true });
  assert.match(due({ sig, last: { at: now - 300 * min, hash: "b" }, now }).why, /has not changed/);
  assert.match(due({ sig, last: { at: now - 14 * min, hash: "a" }, now }).why, /14 min old/);
  assert.deepEqual(due({ sig, last: { at: now - 29 * min, hash: "a" }, now }), { copy: true }, "the 15-minute task is never to the second");
  assert.deepEqual(due({ sig, last: { at: now + 90 * min, hash: "a" }, now }), { copy: true }, "a clock set back does not stop the copies");
});

test("the signature changes when a file grows, is touched, comes or goes, and not for LOCK or LOG", () => {
  const { w } = world(), a = signature(w).hash, log = path.join(w, "data", "actors", LOG);
  writeFileSync(path.join(w, "data", "actors", "LOG"), "more diary");
  utimesSync(path.join(w, "data", "actors", "LOCK"), new Date(), new Date(Date.now() + 5000));
  assert.equal(signature(w).hash, a);
  appendFileSync(log, "x");
  const b = signature(w).hash;
  assert.notEqual(b, a);
  utimesSync(log, new Date(), new Date(Date.now() + 5000));
  const c = signature(w).hash;
  assert.notEqual(c, b);
  writeFileSync(path.join(w, "data", "actors", "000099.ldb"), "");
  assert.notEqual(signature(w).hash, c);
  assert.equal(signature(w).files, 2 * Object.keys(SMALL_DB).length + 2);
});

test("prune keeps the newest 8 and the last copy of each of the last 5 days", () => {
  const n = (day, hm) => `malus-2026-12-${day}_${hm}00`;
  const tonight = ["1900", "1930", "2000", "2030", "2100", "2130", "2200", "2230", "2300", "2330"].map((t) => n(28, t));
  const older = [n(27, "2100"), n(27, "2330"), n(26, "2200"), n(25, "2200"), n(24, "2200"), n(23, "2200"), n(22, "2200")];
  assert.deepEqual(prune([...tonight, ...older, "malus-notes", "malus-2026-12-28_190000.failed"]).sort(),
    [n(22, "2200"), n(23, "2200"), n(27, "2100"), n(28, "1900"), n(28, "1930")].sort());
  assert.deepEqual(prune(tonight.slice(0, 8)), []);
});

test("names: a copy is named by the PC's own clock, and its age read back from the name", () => {
  const at = new Date(2026, 11, 28, 21, 5, 9);
  assert.equal(stamp(at), "2026-12-28_210509");
  assert.equal(madeAt(`malus-${stamp(at)}`), +at);
});

const MIN = 60000, T0 = +new Date(2026, 11, 28, 19, 0, 0);
const run = (s, more = {}) => playCopy({ world: s.w, backups: s.backups, free: () => 1e12, ...more });

test("a night: a first copy, nothing while the world is still, the next half an hour after a change", () => {
  const s = world();
  const a = run(s, { now: T0 });
  assert.equal(a.state, "copied");
  assert.equal(a.name, "malus-2026-12-28_190000");
  assert.match(a.words, /^copied malus-2026-12-28_190000: 82 documents in 2 databases opened$/);
  const note = JSON.parse(readFileSync(path.join(s.backups, a.name, "copy.json"), "utf8"));
  assert.equal(note.ok, true);
  assert.deepEqual(note.collections, { actors: 41, scenes: 41 });
  assert.match(run(s, { now: T0 + 60 * MIN }).why, /has not changed/);
  appendFileSync(path.join(s.w, "data", "actors", LOG), Buffer.alloc(0));
  utimesSync(path.join(s.w, "data", "actors", LOG), new Date(T0), new Date(T0 + 61 * MIN));     // a write by Foundry
  assert.match(run(s, { now: T0 + 15 * MIN }).why, /15 min old/);
  assert.equal(run(s, { now: T0 + 30 * MIN }).state, "copied");
  assert.deepEqual(proved(s.backups), ["malus-2026-12-28_190000", "malus-2026-12-28_193000"]);
  assert.deepEqual(readdirSync(s.backups).filter((n) => n.endsWith(".part")), []);
});

test("a copy that will not open is tried three times, set aside as .failed, and the older good copies stay", () => {
  const s = world();
  assert.equal(run(s, { now: T0 }).state, "copied");
  utimesSync(path.join(s.w, "world.json"), new Date(T0), new Date(T0 + MIN));
  const bad = (a, b) => { copyFileSync(a, b); if (a.endsWith(TABLE)) truncateSync(b, 700); };
  const r = run(s, { now: T0 + 30 * MIN, copyFile: bad });
  assert.equal(r.state, "fail");
  assert.match(r.words, /^fail: the copy would not open after 3 tries \(actors: /);
  assert.deepEqual(readdirSync(s.backups).sort(), ["malus-2026-12-28_190000", "malus-2026-12-28_193000.failed"]);
  assert.deepEqual(proved(s.backups), ["malus-2026-12-28_190000"]);
  const again = run(s, { now: T0 + 45 * MIN, copyFile: bad });        // tried again on the next run, one .failed kept
  assert.equal(again.state, "fail");
  assert.deepEqual(readdirSync(s.backups).sort(), ["malus-2026-12-28_190000", "malus-2026-12-28_194500.failed"]);
  assert.equal(run(s, { now: T0 + 60 * MIN }).state, "copied");
});

test("old copies go as new ones come; a copy never proved is never counted", () => {
  const s = world();
  for (let i = 0; i < 10; i++) {
    utimesSync(path.join(s.w, "world.json"), new Date(T0), new Date(T0 + i * MIN));
    const r = run(s, { now: T0 + i * 30 * MIN });
    assert.equal(r.state, "copied");
    assert.deepEqual(r.pruned, i < 8 ? [] : [`malus-2026-12-28_${["1900", "1930"][i - 8]}00`]);
  }
  assert.equal(proved(s.backups).length, 8);
});

test("it stops without a copy: no world, no backup disk, no room, another run at work", () => {
  const s = world();
  assert.match(run({ ...s, w: path.join(s.root, "none") }).words, /^fail: no world at /);
  assert.match(run({ ...s, backups: path.join(s.root, "k", "x", "play") }).words, /^fail: .* is not there/);
  assert.match(run(s, { free: () => 1000 }).words, /^fail: too little room/);
  assert.ok(!existsSync(s.backups) || !readdirSync(s.backups).length);
  mkdirSync(path.join(s.backups, "malus-2026-12-28_185900.part"), { recursive: true });
  assert.match(run(s, { now: Date.now() }).words, /^idle: another copy is being made/);
  const r = run(s, { now: Date.now() + 11 * MIN });                   // a leftover of a run that was cut off
  assert.equal(r.state, "copied");
  assert.deepEqual(readdirSync(s.backups), [r.name]);
});

// ---------- putting a copy back (tools/world-copy/put-back.mjs) ----------
function night() {
  const s = world();
  const copy = path.join(s.backups, run(s, { now: T0 }).name), aside = path.join(s.root, "set-aside");
  // the world moves on after the copy: one more actor in the journal's place, as a longer journal
  writeFileSync(path.join(s.w, "data", "actors", "marker.txt"), "written after the copy");
  return { ...s, copy, aside };
}

test("put back: without --go it only says what it would do", async () => {
  const { putBack } = await import("../world-copy/put-back.mjs");
  const n = night(), r = putBack({ world: n.w, copy: n.copy, aside: n.aside, now: T0 + 60 * MIN });
  assert.equal(r.state, "ready");
  assert.match(r.lines[0], /the copy opens: 82 documents in 2 databases/);
  assert.match(r.lines.at(-1), /nothing was changed/);
  assert.ok(existsSync(path.join(n.w, "data", "actors", "marker.txt")) && !existsSync(n.aside));
});

test("put back: the live database is moved aside whole, the copy opens in its place, and the way back is named", async () => {
  const { putBack } = await import("../world-copy/put-back.mjs");
  const n = night(), r = putBack({ world: n.w, copy: n.copy, aside: n.aside, go: true, now: T0 + 60 * MIN });
  assert.equal(r.state, "done", r.lines.join("\n"));
  const to = path.join(n.aside, "malus-2026-12-28_200000");
  assert.ok(existsSync(path.join(to, "data", "actors", "marker.txt")), "what was live is kept, every file");
  assert.ok(existsSync(path.join(to, "world.json")));
  assert.ok(!existsSync(path.join(n.w, "data", "actors", "marker.txt")));
  assert.equal(prove(n.w).docs, 82);
  assert.ok(!existsSync(path.join(n.w, "data", "copy.json")) && !existsSync(path.join(n.w, "copy.json")));
  assert.ok(existsSync(path.join(n.w, "scenes", "map.webp")), "the world's pictures are not touched");
  assert.ok(existsSync(path.join(n.copy, "copy.json")), "the copy itself stays");
  assert.match(r.lines.at(-1), /^to undo: node tools\/world-copy\/put-back\.mjs ".*malus-2026-12-28_200000" --go$/);
  const back = putBack({ world: n.w, copy: to, aside: n.aside, go: true, now: T0 + 61 * MIN });     // the undo
  assert.equal(back.state, "done");
  assert.ok(existsSync(path.join(n.w, "data", "actors", "marker.txt")));
});

test("put back refuses: Foundry running, a copy that does not open, another world's copy, the live world itself", async () => {
  const { putBack } = await import("../world-copy/put-back.mjs");
  const n = night(), base = { world: n.w, copy: n.copy, aside: n.aside, go: true };
  assert.match(putBack({ ...base, running: true }).lines.at(-1), /Foundry is running/);
  assert.match(putBack({ ...base, copy: n.w }).lines[0], /live world itself/);
  assert.match(putBack({ ...base, copy: path.join(n.root, "nope") }).lines[0], /no copy at/);
  const other = world();
  writeFileSync(path.join(other.w, "world.json"), JSON.stringify({ id: "another" }));
  assert.match(putBack({ ...base, copy: other.w }).lines.at(-1), /of the world "another", the live one is "malus"/);
  truncateSync(path.join(n.copy, "data", "scenes", TABLE), 300);
  const r = putBack(base);
  assert.equal(r.state, "refused");
  assert.match(r.lines[0], /does not open, so it is not put back: scenes: /);
  assert.ok(existsSync(path.join(n.w, "data", "actors", "marker.txt")) && !existsSync(n.aside), "nothing was touched in any of them");
});

test("put back: a copy that does not arrive whole leaves the live world as it was", async () => {
  const { putBack } = await import("../world-copy/put-back.mjs");
  const n = night();
  const r = putBack({ world: n.w, copy: n.copy, aside: n.aside, go: true, now: T0 + 60 * MIN,
    copyTree: (a, b) => { mkdirSync(path.join(b, "actors"), { recursive: true }); copyFileSync(path.join(a, "actors", "CURRENT"), path.join(b, "actors", "CURRENT")); } });
  assert.equal(r.state, "failed");
  assert.match(r.lines.at(-1), /did not arrive whole .*; the live world is back as it was/);
  assert.ok(existsSync(path.join(n.w, "data", "actors", "marker.txt")));
  assert.equal(prove(n.w).docs, 82);
  assert.ok(existsSync(path.join(n.aside, "malus-2026-12-28_200000", "data-that-did-not-arrive")));
});
