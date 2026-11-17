// Copies the Malus world's script macros into foundry-macros\, one .js file each.
// Read-only: it asks the hidden "Claude" Foundry login (Edge, debug port 9333, started by
// dm-kit\panel\claude-login.mjs) for the macros and changes nothing in the world.
// If Foundry or that login isn't running it skips quietly and leaves the files as they are.
// Usage: node tools\export-macros.mjs
import { mkdirSync, readdirSync, readFileSync, writeFileSync, unlinkSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "foundry-macros");
const PORT = 9333;
const FOUNDRY = "http://localhost:30000/game";
// Macros whose Foundry name says nothing get a clearer file name here.
const NAMES = { xRv4qeicXmwQUYvg: "macro-set-gundrik-art" };

const READ = `JSON.stringify(game.ready && game.world.id === "malus"
  ? game.macros.filter((m) => m.type === "script").map((m) => ({
      id: m.id, name: m.name, author: m.author?.name ?? "", folder: m.folder?.name ?? "", command: m.command ?? "" }))
  : null)`;

function evaluate(wsUrl, expression) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("CDP timeout")); }, 20000);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate",
      params: { expression, returnByValue: true } }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id === 1) { clearTimeout(t); ws.close(); resolve(m.result?.result?.value); }
    };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}

const slug = (s) => s.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "macro";

async function main() {
  let pages;
  try { pages = await (await fetch(`http://127.0.0.1:${PORT}/json`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return console.log("macros: skipped (Claude login not running)"); }
  const page = pages.find((p) => p.type === "page" && p.url.startsWith(FOUNDRY));
  if (!page) return console.log("macros: skipped (Claude login not in the world)");
  const raw = await evaluate(page.webSocketDebuggerUrl, READ);
  const macros = raw ? JSON.parse(raw) : null;
  if (!macros) return console.log("macros: skipped (Malus world not ready)");

  mkdirSync(OUT, { recursive: true });
  const written = new Set();
  let changed = 0;
  for (const m of macros) {
    let file = (NAMES[m.id] ?? slug(m.name)) + ".js";
    if (written.has(file)) file = `${slug(m.name)}-${m.id}.js`;
    written.add(file);
    const where = m.folder ? `, folder ${m.folder}` : "";
    const body = `// Foundry world macro: ${m.name} [${m.id}], script, by ${m.author}${where}\n`
      + `// Copied from the Malus world by tools/export-macros.mjs. Edit it in Foundry; this file is a copy.\n`
      + m.command.replace(/\r\n/g, "\n").replace(/\n*$/, "\n");
    const path = join(OUT, file);
    if (!existsSync(path) || readFileSync(path, "utf8") !== body) { writeFileSync(path, body, "utf8"); changed++; }
  }
  // A macro deleted in Foundry is removed here too (only after a successful read).
  let removed = 0;
  for (const f of readdirSync(OUT)) if (f.endsWith(".js") && !written.has(f)) { unlinkSync(join(OUT, f)); removed++; }
  console.log(`macros: ${macros.length} in world, ${changed} updated, ${removed} removed`);
}

main().catch((e) => console.log("macros: skipped (" + (e?.message ?? e) + ")"));
