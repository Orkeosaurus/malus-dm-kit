// The DM's roll tables index (GM guide reread, issue #87): every table name in dm-kit/digests/tables-index.md is a
// table in the Malus world, by the list read from the world's files on 2026-12-03
// (dm-kit/build-test/gm-guide-reread/world-tables.json, 226 tables). A name the world does not have does not go in.
// The PC step checks the same names in the live world: dm-kit/build-test/gm-guide-reread/test-gm-guide-reread.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const INDEX = readFileSync(path.join(ROOT, "dm-kit/digests/tables-index.md"), "utf8");
const WORLD = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/build-test/gm-guide-reread/world-tables.json"), "utf8"));
// the same folding the helper's `table` action does
const tnorm = (s) => String(s ?? "").normalize("NFKC").toLowerCase().replace(/[‐-―−]/g, "-")
  .replace(/[‘’ʼ`]/g, "'").replace(/[“”]/g, '"').replace(/\s*-\s*/g, " - ").replace(/\s+/g, " ").trim();
const NAMES = WORLD.map((t) => tnorm(t.name));
const NOT_TABLES = new Set(["creating mutants", "we don't serve your kind"]);   // a journal page and a book table named in prose

export function indexNames(md) {
  const prose = md.replace(/`[^`]*`/g, " ");                  // helper calls and their args are not names
  return [...prose.matchAll(/"([^"]+)"/g)].map((m) => m[1].replace(/\s+/g, " ")).filter((n) => !n.startsWith("- "));   // "- What": a continuation
}

test("the world list is the full read: 226 tables", () => {
  assert.equal(WORLD.length, 226);
});

test("every table name in the index is a world table, a set's start, or a <placeholder> some world table fits", () => {
  const bad = [];
  for (const raw of indexNames(INDEX)) {
    const n = tnorm(raw);
    if (NOT_TABLES.has(n)) continue;
    if (n.includes("<")) {
      const re = new RegExp("^" + n.split(/<[^>]+>/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".+") + "$");
      if (!NAMES.some((w) => re.test(w))) bad.push(raw);
      continue;
    }
    if (NAMES.includes(n)) continue;
    if (NAMES.filter((w) => w.startsWith(n)).length >= 2) continue;   // a set, drawn with all: true
    bad.push(raw);
  }
  assert.deepEqual(bad, [], `names the world does not have: ${bad.join("; ")}`);
});

test("the index names enough tables to be the index (more than 100 names)", () => {
  assert.ok(indexNames(INDEX).length > 100, `${indexNames(INDEX).length}`);
});
