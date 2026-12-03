// Adventure loader Build 2 (module adventures, issue #55): proof that a load changes none of the world's documents
// that were there before it, the module's own sheets, scenes and journals among them.
// Brief: project-files/briefs/adventure-loader.md, section 7 and "Builds" ("loads with no change to the module's own
// documents").
//
//   node dm-kit/build-test/adventure-loader/untouched.mjs <pack slug> snap       before the load's PC steps
//   node dm-kit/build-test/adventure-loader/untouched.mjs <pack slug> compare    after them (before table.mjs)
//
// On the hidden Claude login: snap writes each actor's, scene's, journal entry's, item's, roll table's and
// playlist's id with its last change time (Foundry's _stats.modifiedTime) to
// C:\Users\daldr\FoundryMCP\world-change-runs\adventure-loader\<slug>\untouched-before.json. compare reads the world
// again: every document the pack uses as it is (cast.json "actor.world", maps.json "book scene") must be there,
// unchanged; any other document that was there before and has changed is listed as a FAIL with its kind and id (the
// load's own steps make new documents, which are counted, and move the maps it made into Places/<Title>, which were
// new). Reads only. GENERIC: it knows no adventure.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
if (!existsSync(path.join(ROOT, "tools", "world-change.mjs"))) {
  console.log("STOPPED    run this from the clone's top folder (C:\\Users\\daldr\\repos\\malus-dm-kit)");
  process.exit(2);
}
const imp = (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);
const pc = await imp("tools/world-cli/pc.mjs");
const { findGamePage, evaluate } = await imp("tools/claude-login.mjs");
const P = await imp("tools/adventure/pack.mjs");

const [slug, mode] = process.argv.slice(2);
const say = (s) => console.log(s);
const stop = (m) => { say(`STOPPED    ${m}`); process.exit(1); };
if (!slug || !["snap", "compare"].includes(mode)) stop("node dm-kit/build-test/adventure-loader/untouched.mjs <pack slug> snap|compare");
const dir = path.join(ROOT, "dm-kit", "adventures", slug);
if (!P.tryJson(path.join(dir, "pack.json"))) stop(`no pack at ${dir}`);
const OUT = path.join(pc.RUNS, "adventure-loader", slug);
const FILE = path.join(OUT, "untouched-before.json");

const g = pc.gameState();
if (g !== "off") stop(`game check says "${g}": this runs while nobody plays`);
const { page, why } = await findGamePage();
if (!page) stop(`the hidden Claude login is not up (${why})`);

const KINDS = { actors: "Actor", scenes: "Scene", journal: "JournalEntry", items: "Item", tables: "RollTable", playlists: "Playlist" };
const now = await evaluate(page, `(() => { const out = {};
  for (const k of ${JSON.stringify(Object.keys(KINDS))}) { out[k] = {}; for (const d of game[k]) out[k][d.id] = d._stats?.modifiedTime ?? null; }
  return JSON.stringify(out); })()`, 60000).then(JSON.parse);

if (mode === "snap") {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(FILE, JSON.stringify({ at: new Date().toISOString(), slug, docs: now }, null, 1));
  say(`wrote      ${FILE}: ${Object.entries(now).map(([k, v]) => `${Object.keys(v).length} ${k}`).join(", ")}`);
  process.exit(0);
}

const before = P.tryJson(FILE)?.docs;
if (!before) stop(`no snap at ${FILE}: run "snap" before the load's PC steps`);
let fails = 0;
const check = (ok, label) => { say(`${ok ? "PASS" : "FAIL"}       ${label}`); if (!ok) fails++; };
const used = [
  ...(P.tryJson(path.join(dir, "cast.json")) ?? []).filter((r) => r.actor?.how === "module").map((r) => ["actors", r.actor.world.id, r.name]),
  ...(P.tryJson(path.join(dir, "maps.json")) ?? []).filter((m) => m.choice === "book scene").map((m) => ["scenes", m.book.id, m.place]),
];
for (const [k, id, label] of used) {
  // a document with no last change time could change unseen: it fails rather than passing on null === null
  check(id in (before[k] ?? {}) && id in now[k] && before[k][id] !== null && before[k][id] === now[k][id], `the module's own ${KINDS[k]} for ${label} is there, unchanged${now[k]?.[id] === null ? " (it has no last change time to compare)" : ""}`);
}
for (const k of Object.keys(KINDS)) {
  const changed = Object.keys(before[k] ?? {}).filter((id) => id in now[k] && now[k][id] !== before[k][id]);
  const gone = Object.keys(before[k] ?? {}).filter((id) => !(id in now[k]));
  const made = Object.keys(now[k]).filter((id) => !(id in (before[k] ?? {})));
  check(!changed.length && !gone.length, `${k}: none that was there before changed or gone${changed.length || gone.length ? ` (changed: ${changed.join(", ") || "-"}; gone: ${gone.join(", ") || "-"})` : ""}; ${made.length} made`);
}
say(fails ? `${fails} FAIL` : "all PASS");
process.exit(fails ? 1 : 0);
