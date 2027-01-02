// Bring newly bought premium WFRP4e modules into the Malus world the way the earlier ones went in
// (2026-11-15 and 2026-11-17): enabled, their content imported, everything imported made
// player-viewable (ownership default Observer, Dustin 2026-11-17: all premium module content is
// player-viewable), and their journal text written out for the DM's digest.
//
// Dustin installs a bought module himself (Setup > Add-on Modules > Install Module: his admin
// password). Then, on the PC, with no player in the game and the world backed up:
//   node tools/premium-module.mjs wfrp4e-soc wfrp4e-zoo --dry-run     (report only)
//   node tools/premium-module.mjs wfrp4e-soc wfrp4e-zoo --text dm-kit/books
// Steps, each skipped when already done:
//   1. enable   adds the modules to core.moduleConfiguration and reloads the hidden Claude login.
//               Dustin's Gamemaster window then needs F5 (his window, his reload).
//   2. import   runs warhammer-lib's own initializer (the module's flags.initializationPacks:
//               journals, scenes, tables) and sets the module's "initialized" setting, so the
//               "Initialize" pop-up stops. --reimport runs it again (it updates in place). A document with the id of
//               one already in the world keeps the world's copy; the report names it (result.sameId).
//   3. share    sets ownership default Observer on every world document the import made
//               (flagged by the module, or under the module's own top-level folder).
//   4. text     with --text <dir>: <dir>/foundry_<module>.txt, every journal page and table in the
//               module's packs, "######## JOURNAL" / "==== PAGE" headers like the earlier ones.
//               That folder must be outside git (dm-kit/books is ignored: book text stays off GitHub).
//   5. handouts refreshes dm-kit/handouts/book-handouts.json (tools/book-handouts.mjs; issue #28).
//   6. looks    (token art Build 2) for a module not yet in dm-kit/foundry/token-pictures.json's tagged list: its pack
//               actors (name, type, species, gender, the token picture each wears), so a cloud thread can add its
//               named people (named) and its generic pictures (pictures, looked at on contact sheets staged with the
//               folder tools) and the module to tagged. Runs on --dry-run too (it only reads the packs).
// The report's "next" says to refresh the adventure loader's compendium index (adventure loader Build 1) and, for a
// module listed by step 6, to tag its token pictures.
// Drives the hidden "Claude" Foundry login (tools/claude-login.mjs). Prints a JSON report.
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { findGamePage, evaluate } from "./claude-login.mjs";
import { refresh as bookHandouts } from "./book-handouts.mjs";

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const textDir = args.includes("--text") ? args[args.indexOf("--text") + 1] : null;
const ids = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--text");
const dryRun = flag("--dry-run");
const reimport = flag("--reimport");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (!ids.length) {
  console.log("usage: node tools/premium-module.mjs <module-id> [...] [--dry-run] [--reimport] [--text <dir>]");
  process.exit(2);
}

async function page() {
  const { page, why } = await findGamePage();
  if (!page) throw new Error(why);
  return page;
}
const run = async (expr, ms) => evaluate(await page(), expr, ms);

// In-page test: did the import make this document? Newer modules flag what they import
// (flags.<module>.initialization-folder); older ones (Sea of Claws) only put it under a top-level
// folder named after the module (module.flags.folder.name).
const MADE_BY = (id) => `((d) => {
  if (d.flags?.[${JSON.stringify(id)}]?.["initialization-folder"] !== undefined) return true;
  const root = game.modules.get(${JSON.stringify(id)})?.flags?.folder?.name;
  let f = d.folder;
  while (f?.folder) f = f.folder;
  return !!root && f?.name === root;
})`;

// What the world knows about each module now.
const STATE = (list) => `(() => {
  if (!game.ready || game.world.id !== "malus") return { error: "Claude login not in the Malus world" };
  const players = game.users.filter((u) => u.active && !u.isGM).map((u) => u.name);
  const madeBy = { ${list.map((id) => `${JSON.stringify(id)}: ${MADE_BY(id)}`).join(", ")} };
  const mods = ${JSON.stringify(list)}.map((id) => {
    const m = game.modules.get(id);
    if (!m) return { id, installed: false };
    const made = madeBy[id];
    const imported = ["journal", "scenes", "tables", "actors"].reduce((n, c) => n + game[c].filter(made).length, 0);
    const hidden = ["journal", "scenes", "tables", "actors"].reduce((n, c) =>
      n + game[c].filter((d) => made(d) && (d.ownership.default ?? 0) < 2).length, 0);
    let initialized = null;
    try { initialized = m.active ? game.settings.get(id, "initialized") : null; } catch {}
    return { id, installed: true, title: m.title, version: m.version, active: m.active,
      compatibility: m.compatibility, initializationPacks: m.flags?.initializationPacks ?? [],
      initialized, imported, hidden };
  });
  return { players, mods };
})()`;

async function waitReady() {
  for (let i = 0; i < 90; i++) {
    await sleep(2000);
    try { if (await run("game?.ready === true && game.world?.id === 'malus'", 5000)) return; } catch {}
  }
  throw new Error("Claude login did not come back after the reload");
}

// warhammer-lib asks in a "Resolve Duplicates" window when a module's document has the id of one already in the
// world (Archives II shares two scroll tables with Winds of Magic, 2027-01-02). Nobody sits at the hidden login, so
// the window is answered here: the world's copy is kept, unless this is a --reimport and the copy is this module's own.
const IMPORT = (id, takeOwn = false) => `(async () => {
  const m = game.modules.get(${JSON.stringify(id)});
  const Init = warhammer?.apps?.WarhammerModuleInitializer;
  if (!Init) return "warhammer-lib initializer not found";
  const made = ${MADE_BY(id)};
  const kept = [], taken = [];
  const answer = () => {
    for (const app of foundry.applications.instances.values()) {
      if (!app.options?.classes?.includes("document-resolver") || !app.options.resolve || app._malusAnswered) continue;
      app._malusAnswered = true;
      const take = (app.pairs ?? []).filter((p) => ${takeOwn ? "made(p.current)" : "false"});
      for (const p of app.pairs ?? []) (take.includes(p) ? taken : kept).push(p.incoming.name);
      app.options.resolve(take.map((p) => p.incoming));
      app.close();
    }
  };
  const watch = setInterval(answer, 500);
  try {
    const init = new Init(m.id, m.title, "");
    await game.settings.set(m.id, "initialized", true);
    await init.initialize();
  } finally { clearInterval(watch); }
  return kept.length || taken.length ? { imported: true, sameId: { worldCopyKept: kept, moduleCopyTaken: taken } } : "imported";
})()`;

const SHARE = (id) => `(async () => {
  const made = ${MADE_BY(id)};
  const counts = {};
  for (const c of ["journal", "scenes", "tables", "actors"]) {
    const docs = game[c].filter((d) => made(d) && (d.ownership.default ?? 0) < 2);
    if (!docs.length) continue;
    await game[c].documentClass.updateDocuments(docs.map((d) => ({ _id: d.id, "ownership.default": 2 })));
    counts[c] = docs.length;
  }
  return counts;
})()`;

const TEXT = (id) => `(async () => {
  const out = [];
  for (const p of game.packs.filter((p) => p.metadata.packageName === ${JSON.stringify(id)})) {
    if (p.documentName === "JournalEntry") {
      for (const j of (await p.getDocuments()).sort((a, b) => (a.folder?.name ?? "").localeCompare(b.folder?.name ?? "") || a.sort - b.sort)) {
        out.push({ k: "journal", name: j.name, folder: j.folder?.name ?? "" });
        for (const pg of j.pages.contents.sort((a, b) => a.sort - b.sort))
          out.push({ k: "page", name: pg.name, type: pg.type, html: pg.type === "text" ? pg.text.content : (pg.src ?? "") });
      }
    } else if (p.documentName === "RollTable") {
      for (const t of await p.getDocuments()) {
        out.push({ k: "table", name: t.name, formula: t.formula, key: t.flags?.wfrp4e?.key ?? "" });
        for (const r of t.results.contents.sort((a, b) => a.range[0] - b.range[0]))
          out.push({ k: "result", range: r.range, html: r.description || r.name || r.text || "" });
      }
    }
  }
  return out;
})()`;

// The actors of a module's Actor packs, for the token picture list (token art Build 2): read only.
const ACTORS = (id) => `(async () => {
  const out = [];
  for (const p of game.packs.filter((p) => p.metadata.packageName === ${JSON.stringify(id)} && p.documentName === "Actor")) {
    const idx = await p.getIndex({ fields: ["img", "type", "prototypeToken.texture.src", "system.details.species.value", "system.details.gender.value"] });
    for (const a of idx) out.push({ pack: p.collection, name: a.name, type: a.type, token: a.prototypeToken?.texture?.src ?? null,
      species: a.system?.details?.species?.value ?? null, gender: a.system?.details?.gender?.value ?? null });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
})()`;

// the modules whose pictures and named people token-pictures.json already has
function tagged() {
  try {
    const file = join(dirname(fileURLToPath(import.meta.url)), "..", "dm-kit", "foundry", "token-pictures.json");
    return new Set(JSON.parse(readFileSync(file, "utf8")).tagged ?? []);
  } catch { return new Set(); }
}

// token art Build 2: the actors of each listed module the picture list has not tagged yet
async function looksStep(mods) {
  const done = tagged(), out = {};
  for (const m of mods) {
    if (done.has(m.id) || !m.active) continue;
    const actors = await run(ACTORS(m.id), 300000);
    if (actors.length) out[m.id] = actors.filter((a) => a.type !== "vehicle");
  }
  return out;
}
const LOOKS_NEXT = "Tag the token pictures of the modules under looks (token art Build 2): a cloud thread adds their named people to " +
  "dm-kit/foundry/token-pictures.json named (actor, module, token; seen_as/like for a creature), their generic pictures to pictures " +
  "(looked at on contact sheets staged with the folder tools, never committed) and the module to tagged; brief project-files/briefs/token-art-known.md";

function strip(html) {
  return String(html ?? "")
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|tr|blockquote|section|table)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<\/t[dh]>/gi, " | ")
    .replace(/<h([1-6])[^>]*>/gi, (_, n) => "\n" + "#".repeat(Number(n)) + " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;|&lsquo;/g, "'").replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&mdash;/g, "—").replace(/&ndash;/g, "–").replace(/&hellip;/g, "…").replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function render(rows) {
  let s = "";
  for (const r of rows) {
    if (r.k === "journal") s += `######## JOURNAL: ${r.name}${r.folder ? `  [folder: ${r.folder}]` : ""}\n\n`;
    else if (r.k === "page") s += `==== PAGE: ${r.name}\n${r.type === "text" ? strip(r.html) : `(${r.type} page${r.html ? ": " + r.html : ""})`}\n\n`;
    else if (r.k === "table") s += `######## TABLE: ${r.name} (${r.formula}${r.key ? ", key " + r.key : ""})\n`;
    else if (r.k === "result") s += `${r.range[0]}-${r.range[1]}: ${strip(r.html)}\n`;
  }
  return s;
}

async function main() {
  const report = { steps: [] };
  let state = await run(STATE(ids));
  if (state.error) throw new Error(state.error);
  if (state.players.length) throw new Error(`a game is on (${state.players.join(", ")}): wait until the players leave`);
  const missing = state.mods.filter((m) => !m.installed).map((m) => m.id);
  if (missing.length) throw new Error(`not installed: ${missing.join(", ")} (Dustin installs bought modules from Setup)`);
  report.before = state.mods;
  if (dryRun) {
    report.dryRun = true;
    const looks = await looksStep(state.mods);
    if (Object.keys(looks).length) { report.looks = looks; report.next = LOOKS_NEXT; }
    return report;
  }

  const off = state.mods.filter((m) => !m.active).map((m) => m.id);
  if (off.length) {
    await run(`(async () => { const c = foundry.utils.deepClone(game.settings.get("core", "moduleConfiguration"));
      for (const id of ${JSON.stringify(off)}) c[id] = true;
      await game.settings.set("core", "moduleConfiguration", c); return true; })()`);
    await run("setTimeout(() => location.reload(), 200); true");
    await waitReady();
    report.steps.push({ enable: off, note: "Dustin's Gamemaster window needs F5 to load them" });
    state = await run(STATE(ids));
  }

  for (const m of state.mods) {
    if (m.initializationPacks.length && (!m.initialized || reimport || !m.imported)) {
      report.steps.push({ import: m.id, result: await run(IMPORT(m.id, reimport), 600000) });
    }
    const shared = await run(SHARE(m.id), 300000);
    if (Object.keys(shared).length) report.steps.push({ share: m.id, observer: shared });
    if (textDir) {
      const text = render(await run(TEXT(m.id), 300000));
      mkdirSync(textDir, { recursive: true });
      const file = join(textDir, `foundry_${m.id}.txt`);
      writeFileSync(file, text);
      report.steps.push({ text: file, chars: text.length });
    }
  }
  report.after = (await run(STATE(ids))).mods;
  // the books' own handouts (issue #28): a new module's pictures join dm-kit/handouts/book-handouts.json, their
  // kind, written and language still to be filled by a look at each (the report's toLookAt)
  try { report.steps.push({ bookHandouts: await bookHandouts() }); } catch (e) { report.steps.push({ bookHandouts: { error: e.message } }); }
  // the adventure loader matches stat blocks against the owned packs by name: a new module makes its index old
  report.next = "Refresh the adventure loader's compendium index: node dm-kit/build-test/adventure-loader/trial.mjs index, " +
    "then a cloud thread commits the new compendium-index.json (docs/agents/load-adventure.md, \"The compendium index\")";
  const looks = await looksStep(report.after);
  if (Object.keys(looks).length) { report.looks = looks; report.next += `. ${LOOKS_NEXT}`; }
  return report;
}

main().then((r) => console.log(JSON.stringify(r, null, 1)))
  .catch((e) => { console.log(JSON.stringify({ error: e.message })); process.exit(1); });
