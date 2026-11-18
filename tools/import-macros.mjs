// Loads the world macros listed in foundry-macros\macros.json into the Malus world.
// For each "managed" macro: updates it when its command, name or folder differs from the repo,
// creates it with its listed id when it is missing. Deletes nothing. Names any world script macro
// the manifest does not list. Runs through the hidden "Claude" login (tools\claude-login.mjs).
// tools\deploy.ps1 runs this; tools\export-macros.mjs --check is the matching read-only check.
// Usage: node tools\import-macros.mjs
// Exit: 0 done, 1 error, 3 skipped (Foundry or the Claude login not running; nothing changed).
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { findGamePage, evaluate, normalize } from "./claude-login.mjs";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(REPO, "foundry-macros", "macros.json"), "utf8"));
const managed = manifest.managed.map((m) => ({ ...m, command: normalize(readFileSync(join(REPO, m.file), "utf8")) }));
const payload = { managed, known: [...manifest.managed, ...(manifest.unmanaged ?? [])].map((m) => m.id) };

const PAGE_CODE = `(async (P) => {
  if (!(game.ready && game.world.id === "malus" && game.user.isGM)) return JSON.stringify({ skip: "Malus world not ready" });
  const norm = (s) => String(s ?? "").replace(/\\r\\n?/g, "\\n").replace(/\\n+$/, "");
  const folderId = async (name) => {
    if (!name) return null;
    const f = game.folders.find((x) => x.type === "Macro" && x.name === name) ?? await Folder.create({ name, type: "Macro" });
    return f.id;
  };
  const out = [];
  for (const m of P.managed) {
    const fid = await folderId(m.folder);
    const w = game.macros.get(m.id);
    if (!w) {
      await Macro.create({ _id: m.id, name: m.name, type: "script", command: m.command, img: m.img || undefined, folder: fid }, { keepId: true });
      out.push("created " + m.name + " [" + m.id + "]");
      continue;
    }
    const ch = {};
    if (w.type !== "script") ch.type = "script";
    if (norm(w.command) !== m.command) ch.command = m.command;
    if (w.name !== m.name) ch.name = m.name;
    if ((w.folder?.id ?? null) !== fid) ch.folder = fid;
    const keys = Object.keys(ch);
    if (keys.length) { await w.update(ch); out.push("updated " + m.name + " [" + m.id + "]: " + keys.join(", ")); }
  }
  const known = new Set(P.known);
  for (const w of game.macros) if (w.type === "script" && !known.has(w.id))
    out.push("unlisted: " + w.name + " [" + w.id + "] is not in foundry-macros/macros.json (left alone)");
  return JSON.stringify({ out });
})(${JSON.stringify(payload)})`;

async function main() {
  const { page, why } = await findGamePage();
  if (!page) { console.log(`macros: not loaded (${why})`); return 3; }
  const res = JSON.parse(await evaluate(page, PAGE_CODE, 60000));
  if (res.skip) { console.log(`macros: not loaded (${res.skip})`); return 3; }
  for (const line of res.out) console.log(line);
  const n = res.out.filter((l) => /^(updated|created) /.test(l)).length;
  console.log(`macros: ${managed.length} managed, ${n} loaded`);
  return 0;
}

main().then((code) => process.exit(code), (e) => { console.log(`macros: error (${e?.message ?? e})`); process.exit(1); });
