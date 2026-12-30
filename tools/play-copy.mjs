// The world copied while Foundry runs, every 30 minutes when it has changed, each copy opened before it counts (Dustin,
// 2026-12-28; brief project-files/briefs/game-night-safety.md). Copies go to `play_backups` in
// dm-kit/panel/check-config.json (J:\Malus Backups\malus-world-play: another disk than the world, never C:); the newest 8
// and the last of each of the last 5 days are kept. The scheduled task "Malus repo sync" starts this every 15 minutes
// (tools\sync-hidden.vbs); a run with nothing due ends at once. Check Malus's World backup row reads its state.
//   node tools/play-copy.mjs                    a copy, when one is due
//   node tools/play-copy.mjs --now              a copy now
//   node tools/play-copy.mjs --list             the copies there are, each with what it holds
//   node tools/play-copy.mjs --prove <folder>   open any copy of the world (Start Malus's too) and say what it holds
// Putting a copy back: tools/world-copy/put-back.mjs, docs/agents/world-put-back.md.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { madeAt, playCopy, prove, proved } from "./world-copy/copy.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const c = JSON.parse(readFileSync(path.join(REPO, "dm-kit", "panel", "check-config.json"), "utf8"));
const world = path.join(c.foundry_data, "worlds", c.world), backups = c.play_backups, args = process.argv.slice(2);
const holds = (r) => `${r.docs} documents (${Object.entries(r.collections).filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(", ")})`;

if (args[0] === "--prove") {
  if (!args[1]) { console.log("usage: node tools/play-copy.mjs --prove <folder>"); process.exit(2); }
  const r = prove(path.resolve(args[1]));
  console.log(r.ok ? `opens: ${holds(r)}${r.torn.length ? `; a half-written last line dropped in ${r.torn.join(", ")}` : ""}` : `DOES NOT OPEN: ${r.problems.join("; ")}`);
  process.exitCode = r.ok ? 0 : 1;
} else if (args[0] === "--list") {
  const names = proved(backups);
  for (const n of names) {
    const j = JSON.parse(readFileSync(path.join(backups, n, "copy.json"), "utf8"));
    console.log(`${n}  ${Math.round((Date.now() - madeAt(n)) / 60000)} min ago  ${j.docs} documents${j.tries > 1 ? `  (try ${j.tries})` : ""}`);
  }
  console.log(`${names.length} cop${names.length === 1 ? "y" : "ies"} in ${backups}`);
} else {
  let r;
  try { r = playCopy({ world, backups, force: args.includes("--now") }); }
  catch (e) { r = { state: "fail", why: e.message, words: `fail: ${e.message}` }; }
  console.log(r.words);
  // `ran` on every run, so Check Malus can tell a job that has stopped from a world that has not changed
  const at = Math.floor(Date.now() / 1000);
  try {
    mkdirSync(path.dirname(c.play_status), { recursive: true });
    let was = {};
    try { was = JSON.parse(readFileSync(c.play_status, "utf8")); } catch { /* the first run */ }
    writeFileSync(c.play_status, JSON.stringify(r.state === "idle" ? { ...was, ran: at }
      : { state: r.state, at, ran: at, name: r.name ?? null, docs: r.docs ?? null, why: r.why ?? null }));
    if (r.state !== "idle") appendFileSync(path.join(path.dirname(c.play_status), "play-copy.log"), `${new Date().toISOString()} ${r.words}\n`);
  } catch (e) { console.log(`the state could not be written: ${e.message}`); }
  process.exitCode = r.state === "fail" ? 1 : 0;
}
