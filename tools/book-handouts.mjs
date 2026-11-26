// The books' own handouts (issue #28 Build 1, brief project-files/briefs/handouts.md part D): lists every installed
// module's handout pictures (Data/modules/<id>/assets/handouts/) with the journal page that shows each, and writes
// dm-kit/handouts/book-handouts.json, which the DM looks in before writing a paper for a published adventure and a
// paper file names with "book": "<id>".
// Names and paths only, never book text. Three fields are filled by a person or a cloud thread looking at each
// picture once, and kept on every run: kind (letter, bill, note, sign, map, picture), written (true when it is
// nothing but writing) and language; "about" is a few words of our own. A new module's pictures come in with them empty
// (an empty "written" means "shown as it is").
// On the PC, Foundry open with the hidden Claude login in the Malus world:
//   node tools/book-handouts.mjs            (writes the file; prints a JSON report)
//   node tools/book-handouts.mjs --dry-run  (prints what it would write)
// tools/premium-module.mjs runs it after a new module's import.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const CATALOGUE = join(ROOT, "dm-kit", "handouts", "book-handouts.json");
const KEEP = ["kind", "written", "language", "about"];

// "eis-handout-2" for modules/wfrp4e-eis/assets/handouts/handout-2.webp
export function idOf(module, path) {
  const short = String(module).replace(/^wfrp4e-/, "");
  const file = String(path).split("/").pop().replace(/\.[a-z0-9]+$/i, "");
  return `${short}-${file}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
}

// The new catalogue from what Foundry listed ([{module, title, path, name?, journal?, page?, linkedFrom?}]) and the
// old file's entries: the looked-at fields are kept by id. active: the module ids that were active and looked in; an
// old entry of a module not among them (switched off just now) is kept as it was, and one of an active module that
// no longer has the picture is dropped.
export function merge(found, old, active = null) {
  const before = new Map((old?.handouts ?? []).map((h) => [h.id, h]));
  const looked = new Set(active ?? found.map((f) => f.module));
  const kept = (old?.handouts ?? []).filter((h) => h.module && h.path && !looked.has(h.module) && !found.some((f) => idOf(f.module, f.path) === h.id));
  const handouts = found.map((f) => {
    const id = idOf(f.module, f.path);
    const was = before.get(id) ?? {};
    const out = { id, module: f.module, moduleTitle: f.title ?? was.moduleTitle ?? f.module, path: f.path,
      name: f.name ?? was.name ?? null, where: f.where ?? was.where ?? null };
    for (const k of KEEP) out[k] = was[k] ?? (k === "written" ? null : "");
    return out;
  }).concat(kept).sort((a, b) => a.module.localeCompare(b.module) || a.path.localeCompare(b.path, undefined, { numeric: true }));
  return { note: "Written by tools/book-handouts.mjs: names and paths only, never book text. kind, written, language and about are filled by looking at each picture once, and kept.",
    handouts };
}

// In the page: each active module's handout pictures, and the journal page that shows or links each one.
const LIST = `(async () => {
  if (!game.ready || game.world.id !== "malus") return { error: "Claude login not in the Malus world" };
  const FP = foundry.applications.apps.FilePicker.implementation;
  const out = [];
  for (const m of game.modules.filter((x) => x.active)) {
    let files = [];
    try { files = (await FP.browse("data", "modules/" + m.id + "/assets/handouts")).files ?? []; } catch { continue; }
    for (const path of files.filter((f) => /\\.(webp|png|jpe?g)$/i.test(f))) out.push({ module: m.id, title: m.title, path });
  }
  // the world's journals first (imported adventures), then each module's journal packs
  const journals = [...game.journal];
  for (const p of game.packs.filter((p) => p.documentName === "JournalEntry" && out.some((o) => o.module === p.metadata.packageName)))
    try { journals.push(...await p.getDocuments()); } catch {}
  const file = (s) => decodeURIComponent(String(s ?? "")).split("?")[0];
  for (const o of out) {
    for (const j of journals) {
      for (const pg of j.pages) {
        const shows = file(pg.src) === o.path;
        const links = !shows && String(pg.text?.content ?? "").includes(o.path);
        if (!shows && !links) continue;
        if (shows && !o.name) { o.name = pg.name; o.journal = j.name; o.page = pg.name; }
        if (links && !o.linkedFrom) o.linkedFrom = j.name + " > " + pg.name;
      }
    }
    o.where = [o.journal && ("shown on " + o.journal + " > " + o.page), o.linkedFrom && ("linked from " + o.linkedFrom)].filter(Boolean).join("; ") || null;
  }
  return { found: out, active: game.modules.filter((x) => x.active).map((x) => x.id) };
})()`;

// Lists, merges and (unless dryRun) writes the catalogue; the report says what still wants a look.
export async function refresh({ dryRun = false } = {}) {
  const { findGamePage, evaluate } = await import("./claude-login.mjs");
  const { page, why } = await findGamePage();
  if (!page) throw new Error(why);
  const r = await evaluate(page, LIST, 300000);
  if (r?.error) throw new Error(r.error);
  let old = null;
  try { old = JSON.parse(readFileSync(CATALOGUE, "utf8")); } catch { /* first run */ }
  const cat = merge(r.found, old, r.active);
  if (!dryRun) writeFileSync(CATALOGUE, JSON.stringify(cat, null, 2) + "\n");
  const byModule = {};
  for (const h of cat.handouts) byModule[h.module] = (byModule[h.module] ?? 0) + 1;
  return { ok: true, written: !dryRun, file: CATALOGUE, byModule,
    noPage: cat.handouts.filter((h) => !h.where).map((h) => h.id),
    toLookAt: cat.handouts.filter((h) => h.written === null || !h.kind).map((h) => h.id) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  refresh({ dryRun: process.argv.includes("--dry-run") }).then((r) => console.log(JSON.stringify(r, null, 2))).catch((e) => { console.log(JSON.stringify({ ok: false, error: String(e.message ?? e) })); process.exit(1); });
}
