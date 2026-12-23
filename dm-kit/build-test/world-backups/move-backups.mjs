// Moves the world backups from C: to J: (Dustin, 2026-12-22, project review item 1). Run from the clone's top folder:
//   node dm-kit/build-test/world-backups/move-backups.mjs            what is there and what would move; changes nothing
//   node dm-kit/build-test/world-backups/move-backups.mjs --move     copy, compare every file, then take the original away
// It touches only copies of the world in Foundry's Backups folder (mover.mjs `plan`), never the live world. A folder
// that does not compare the same, holds a link or was made in the last 10 minutes stays. Safe to run again.
// dm-kit is a link on the PC, so tools/ is found from the folder it is run in, never by a path relative to itself.
import { existsSync, lstatSync, statSync, statfsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { moveFolder, plan, survey } from "./mover.mjs";

const { DATA, BACKUP_ROOT } = await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href);
const FROM = path.join(DATA, "Backups"), J = path.parse(BACKUP_ROOT).root;
const go = process.argv.includes("--move");
const gb = (n) => `${(n / 1e9).toFixed(2)} GB`;
const free = (p) => { const s = statfsSync(p); return s.bavail * s.bsize; };

if (!existsSync(J)) { console.log(`FAIL ${J} is not there`); process.exit(1); }
if (!existsSync(FROM) || lstatSync(FROM).isSymbolicLink()) { console.log(`FAIL ${FROM} is missing or is a link`); process.exit(1); }
const { jobs, left } = plan(FROM, BACKUP_ROOT);
let total = 0;
const list = jobs.map(([from, to]) => { const s = survey(from); total += s.bytes; return { from, to, ...s }; });
console.log(`C: ${gb(free("C:\\"))} free, ${J} ${gb(free(J))} free; ${list.length} world backup(s) in ${FROM}, ${gb(total)}`);
if (left.length) console.log(`staying, not a copy of the world: ${left.join(", ")}`);
if (free(J) < total * 1.1 + 10e9) { console.log(`FAIL ${J} has too little room`); process.exit(1); }
const count = { moved: 0, copied: 0, kept: 0 };
for (const j of list) {
  const line = `${path.relative(FROM, j.from)}  ${j.files.length} files  ${gb(j.bytes)}`;
  if (!go) { console.log(`would move  ${line}${j.links.length ? `  LINK ${j.links[0]}` : ""}`); continue; }
  let r;
  if (Date.now() - statSync(j.from).birthtimeMs < 600000) r = { state: "kept", why: "made in the last 10 minutes" };
  else try { r = moveFolder(j.from, j.to); } catch (e) { r = { state: "kept", why: e.message }; }
  count[r.state]++;
  console.log(`${r.state.padEnd(6)}  ${line}${r.why ? `: ${r.why}` : ""}`);
}
if (go) console.log(`${count.kept + count.copied ? "CHECK" : "PASS"} ${count.moved} moved, ${count.copied} copied only, ${count.kept} kept; `
  + `C: ${gb(free("C:\\"))} free, ${J} ${gb(free(J))} free; now in ${BACKUP_ROOT}`);
