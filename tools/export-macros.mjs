// Compares the Malus world's script macros with foundry-macros\macros.json. Writes no files and
// changes nothing in the world: the repo is the master, tools\import-macros.mjs loads it.
// Reports as DRIFT: a managed macro missing in the world, or whose command, name or folder differs
// from the repo (an edit made inside Foundry); a world script macro the manifest does not list.
// Runs through the hidden "Claude" login (tools\claude-login.mjs). tools\deploy.ps1 -Check runs this.
// Usage: node tools\export-macros.mjs --check
// Exit: 0 clean (or not checked because Foundry or the Claude login is down), 1 error, 2 drift.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { findGamePage, evaluate, normalize } from "./claude-login.mjs";

if (!process.argv.includes("--check")) {
  console.log("export-macros.mjs only checks now: node tools\\export-macros.mjs --check. Macros are mastered in the repo; edit foundry-macros\\ and run tools\\deploy.ps1.");
  process.exit(1);
}

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(REPO, "foundry-macros", "macros.json"), "utf8"));

const READ = `JSON.stringify(game.ready && game.world.id === "malus"
  ? game.macros.filter((m) => m.type === "script").map((m) => ({
      id: m.id, name: m.name, folder: m.folder?.name ?? "", command: m.command ?? "" }))
  : null)`;

async function main() {
  const { page, why } = await findGamePage();
  if (!page) { console.log(`macros: not checked (${why})`); return 0; }
  const world = JSON.parse(await evaluate(page, READ));
  if (!world) { console.log("macros: not checked (Malus world not ready)"); return 0; }
  const byId = new Map(world.map((m) => [m.id, m]));
  const drift = [];
  for (const m of manifest.managed) {
    const w = byId.get(m.id);
    if (!w) { drift.push(`macro "${m.name}" [${m.id}] is missing in the world`); continue; }
    const what = [];
    if (normalize(w.command) !== normalize(readFileSync(join(REPO, m.file), "utf8"))) what.push(`command differs from ${m.file}`);
    if (w.name !== m.name) what.push(`named "${w.name}" in Foundry`);
    if (w.folder !== (m.folder ?? "")) what.push(`in folder "${w.folder}" in Foundry`);
    if (what.length) drift.push(`macro "${m.name}" [${m.id}]: ${what.join("; ")}`);
  }
  const known = new Set([...manifest.managed, ...(manifest.unmanaged ?? [])].map((m) => m.id));
  for (const w of world) if (!known.has(w.id)) drift.push(`world macro "${w.name}" [${w.id}] is not in foundry-macros/macros.json`);
  for (const d of drift) console.log(`DRIFT: ${d}`);
  console.log(`macros: ${world.length} script macros in the world, ${manifest.managed.length} managed, ${drift.length} drift`);
  return drift.length ? 2 : 0;
}

main().then((code) => process.exit(code), (e) => { console.log(`macros: error (${e?.message ?? e})`); process.exit(1); });
