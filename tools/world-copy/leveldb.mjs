// Reads a LevelDB folder the way LevelDB itself opens it, with nothing but Node: CURRENT names the MANIFEST, the MANIFEST
// names the live tables and the journal, every block and journal record carries a checksum, and each is checked. Foundry
// keeps a world as one such folder per kind of document (worlds\<world>\data\actors, ...\scenes, ...), each value a
// document's JSON. Used to prove that a copy of the world opens (tools/play-copy.mjs; brief game-night-safety.md).
// Read a COPY: Foundry holds the live folder. Generic: it knows LevelDB, nothing of one world.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const CRC = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0x82f63b78 : c >>> 1;      // CRC-32C (Castagnoli)
  CRC[n] = c;
}
export function crc32c(...bufs) {
  let c = -1;
  for (const b of bufs) for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
// LevelDB stores a checksum "masked", so a checksum of data that itself holds checksums stays a fair one.
const masked = (crc) => ((((crc >>> 15) | (crc << 17)) >>> 0) + 0xa282ead8) >>> 0;

function varint(b, i) {
  let r = 0, m = 1;
  for (;;) {
    if (i >= b.length) throw new Error("a number runs past the end");
    const c = b[i++];
    r += (c & 0x7f) * m;
    if (c < 0x80) return [r, i];
    m *= 128;
  }
}

// Snappy's raw format, LevelDB's block compression.
export function snappy(b) {
  let [n, i] = varint(b, 0);
  const out = Buffer.alloc(n);
  let o = 0;
  while (i < b.length) {
    const t = b[i++], kind = t & 3;
    let len, off;
    if (kind === 0) {
      len = t >> 2;
      if (len >= 60) { const nb = len - 59; len = b.readUIntLE(i, nb); i += nb; }
      len += 1;
      if (i + len > b.length || o + len > n) throw new Error("snappy: a run past the end");
      b.copy(out, o, i, i + len);
      i += len; o += len;
      continue;
    }
    if (kind === 1) { len = 4 + ((t >> 2) & 7); off = ((t >> 5) << 8) | b[i]; i += 1; }
    else if (kind === 2) { len = (t >> 2) + 1; off = b.readUInt16LE(i); i += 2; }
    else { len = (t >> 2) + 1; off = b.readUInt32LE(i); i += 4; }
    if (off === 0 || off > o || o + len > n) throw new Error("snappy: a copy from nowhere");
    for (let j = 0; j < len; j++, o++) out[o] = out[o - off];              // a copy may overlap itself
  }
  if (o !== n) throw new Error(`snappy: ${o} bytes, expected ${n}`);
  return out;
}

// One block of a table: its bytes checked against its checksum, unpacked, and split into (key, value) pairs.
function block(data, off, size, name) {
  if (off + size + 5 > data.length) throw new Error(`${name}: a block runs past the end of the file`);
  const raw = data.subarray(off, off + size), kind = data[off + size];
  if (masked(crc32c(raw, data.subarray(off + size, off + size + 1))) !== data.readUInt32LE(off + size + 1)) {
    throw new Error(`${name}: a block at byte ${off} fails its checksum`);
  }
  let body;
  if (kind === 0) body = raw;
  else if (kind === 1) body = snappy(raw);
  else throw new Error(`${name}: block compression ${kind} is not known`);
  const restarts = body.readUInt32LE(body.length - 4), end = body.length - 4 - 4 * restarts;
  if (end < 0) throw new Error(`${name}: a block's index is longer than the block`);
  const out = [];
  let i = 0, key = Buffer.alloc(0);
  while (i < end) {
    let shared, fresh, vlen;
    [shared, i] = varint(body, i); [fresh, i] = varint(body, i); [vlen, i] = varint(body, i);
    if (shared > key.length || i + fresh + vlen > end) throw new Error(`${name}: an entry runs past its block`);
    key = Buffer.concat([key.subarray(0, shared), body.subarray(i, i + fresh)]);
    i += fresh;
    out.push([key, body.subarray(i, i + vlen)]);
    i += vlen;
  }
  return out;
}

const MAGIC = Buffer.from("57fb808b247547db", "hex");
// An internal key ends in 8 bytes: the write's number (56 bits) and its kind (1 a value, 0 a deletion).
function split(ikey, value) {
  const n = ikey.length - 8;
  return { key: ikey.subarray(0, n).toString("latin1"), seq: ikey.readUInt32LE(n + 4) * 0x1000000 + ikey.readUIntLE(n + 1, 3), kind: ikey[n], value };
}

// Every entry of one table file (.ldb, .sst), each block checked.
export function readTable(file) {
  const data = readFileSync(file), name = path.basename(file);
  if (data.length < 48 || !data.subarray(data.length - 8).equals(MAGIC)) throw new Error(`${name}: not a whole LevelDB table`);
  const foot = data.subarray(data.length - 48);
  let j = 0, moff, msize, ioff, isize;
  [moff, j] = varint(foot, j); [msize, j] = varint(foot, j); [ioff, j] = varint(foot, j); [isize, j] = varint(foot, j);
  // the table's side blocks (its list of them, and the key filter it names), by their checksums
  for (const [, handle] of block(data, moff, msize, name)) {
    const [foff, k] = varint(handle, 0), [fsize] = varint(handle, k);
    if (foff + fsize + 5 > data.length || masked(crc32c(data.subarray(foff, foff + fsize + 1))) !== data.readUInt32LE(foff + fsize + 1)) {
      throw new Error(`${name}: a side block at byte ${foff} fails its checksum`);
    }
  }
  const rows = [];
  for (const [, handle] of block(data, ioff, isize, name)) {
    const [boff, k] = varint(handle, 0), [bsize] = varint(handle, k);
    for (const [ikey, value] of block(data, boff, bsize, name)) {
      if (ikey.length < 8) throw new Error(`${name}: a key is too short`);
      rows.push(split(ikey, value));
    }
  }
  return rows;
}

// The records of a journal-format file (a .log, a MANIFEST), each checked. A last record that runs past the end of the
// file is what a copy of a file still being written looks like, and what LevelDB itself drops when it opens: `torn`
// says so. A record that is all there and fails its checksum is damage, wherever it stands: that throws.
export function readRecords(file) {
  const data = readFileSync(file), name = path.basename(file), BLOCK = 32768, recs = [];
  let i = 0, part = null, torn = false;
  while (i < data.length) {
    const left = BLOCK - (i % BLOCK);
    if (left < 7) { i += left; continue; }
    if (i + 7 > data.length) { torn = true; break; }
    const len = data.readUInt16LE(i + 4), kind = data[i + 6];
    if (kind === 0 && len === 0) { i += left; continue; }                       // padding to the block's end
    if (i + 7 + len > data.length) { torn = true; break; }
    if (kind > 4 || len > left - 7 || masked(crc32c(data.subarray(i + 6, i + 7 + len))) !== data.readUInt32LE(i)) {
      throw new Error(`${name}: the record at byte ${i} fails its checksum`);
    }
    const chunk = data.subarray(i + 7, i + 7 + len);
    i += 7 + len;
    if (kind === 1) { recs.push(chunk); part = null; }
    else if (kind === 2) part = [chunk];
    else if (part) {
      part.push(chunk);
      if (kind === 4) { recs.push(Buffer.concat(part)); part = null; }
    }
  }
  return { recs, torn: torn || part !== null };
}

// Every write in one journal (.log): a record is a batch, its first write's number, a count, then the writes.
export function readLog(file) {
  const { recs, torn } = readRecords(file), rows = [], name = path.basename(file);
  for (const r of recs) {
    if (r.length < 12) throw new Error(`${name}: a batch is too short`);
    const seq = r.readUInt32LE(4) * 0x100000000 + r.readUInt32LE(0), count = r.readUInt32LE(8);
    let j = 12;
    for (let n = 0; n < count; n++) {
      const kind = r[j++];
      let kl, vl = 0;
      [kl, j] = varint(r, j);
      const key = r.subarray(j, j + kl);
      j += kl;
      if (kind === 1) { [vl, j] = varint(r, j); }
      else if (kind !== 0) throw new Error(`${name}: a write of kind ${kind} is not known`);
      if (j + vl > r.length) throw new Error(`${name}: a write runs past its batch`);
      rows.push({ key: key.toString("latin1"), seq: seq + n, kind, value: r.subarray(j, j + vl) });
      j += vl;
    }
  }
  return { rows, torn };
}

// What the MANIFEST says the database is made of: its live tables (number -> size) and the journals still to replay.
export function readManifest(dir) {
  const cur = path.join(dir, "CURRENT");
  if (!existsSync(cur)) throw new Error("no CURRENT file");
  const name = readFileSync(cur, "utf8").trim();
  if (!/^MANIFEST-\d+$/.test(name)) throw new Error(`CURRENT names ${JSON.stringify(name.slice(0, 40))}, not a MANIFEST`);
  if (!existsSync(path.join(dir, name))) throw new Error(`CURRENT names ${name}, which is not there`);
  const { recs, torn } = readRecords(path.join(dir, name)), tables = new Map();
  let log = 0, prevLog = 0, comparator = null;
  for (const r of recs) {
    let i = 0, tag, n, level, num, size;
    const bytes = () => { [n, i] = varint(r, i); i += n; if (i > r.length) throw new Error(`${name}: an edit runs past its record`); return r.subarray(i - n, i); };
    while (i < r.length) {
      [tag, i] = varint(r, i);
      if (tag === 1) comparator = bytes().toString("latin1");
      else if (tag === 2) [log, i] = varint(r, i);
      else if (tag === 9) [prevLog, i] = varint(r, i);
      else if (tag === 3 || tag === 4) [, i] = varint(r, i);
      else if (tag === 5) { [, i] = varint(r, i); bytes(); }
      else if (tag === 6) { [level, i] = varint(r, i); [num, i] = varint(r, i); tables.delete(num); }
      else if (tag === 7) { [level, i] = varint(r, i); [num, i] = varint(r, i); [size, i] = varint(r, i); bytes(); bytes(); tables.set(num, size); }
      else throw new Error(`${name}: an edit of kind ${tag} is not known`);
    }
  }
  if (!recs.length) throw new Error(`${name} holds no whole record`);
  if (comparator && comparator !== "leveldb.BytewiseComparator") throw new Error(`${name}: key order ${comparator} is not known`);
  return { manifest: name, tables, log, prevLog, torn };
}

// Opens the folder as LevelDB would and reads all of it. Returns { keys: Map(key -> value Buffer), tables, logs, torn }
// (torn: a journal ended in a half-written record, dropped as LevelDB drops it). Throws on anything LevelDB could not
// open or read back: a missing or short table, a failed checksum, a MANIFEST that is not there.
export function openDb(dir) {
  const m = readManifest(dir), names = readdirSync(dir), best = new Map();
  const take = (rows) => { for (const r of rows) { const b = best.get(r.key); if (!b || r.seq > b.seq) best.set(r.key, r); } };
  for (const [num, size] of m.tables) {
    const base = String(num).padStart(6, "0"), file = [".ldb", ".sst"].map((e) => base + e).find((n) => names.includes(n));
    if (!file) throw new Error(`table ${base}.ldb is named by ${m.manifest} and is not there`);
    const got = statSync(path.join(dir, file)).size;
    if (got !== size) throw new Error(`${file} is ${got} bytes, ${m.manifest} says ${size}`);
    take(readTable(path.join(dir, file)));
  }
  const logs = names.filter((n) => /^\d+\.log$/.test(n) && (parseInt(n, 10) >= m.log || parseInt(n, 10) === m.prevLog)).sort();
  let torn = m.torn;
  for (const n of logs) { const l = readLog(path.join(dir, n)); take(l.rows); torn = torn || l.torn; }
  const keys = new Map();
  for (const [k, r] of best) if (r.kind === 1) keys.set(k, r.value);
  return { keys, tables: m.tables.size, logs: logs.length, torn };
}

// Opens it and reads every document as JSON, the way Foundry does when it loads a world. { docs, tables, logs, torn }.
export function openDocuments(dir) {
  const db = openDb(dir);
  for (const [k, v] of db.keys) {
    try { JSON.parse(v.toString("utf8")); }
    catch { throw new Error(`the document at ${JSON.stringify(Buffer.from(k, "latin1").toString("utf8").slice(0, 60))} is not readable JSON`); }
  }
  return { docs: db.keys.size, tables: db.tables, logs: db.logs, torn: db.torn };
}
