// The adventure loader's shared pieces (adventure loader Build 1; brief project-files/briefs/adventure-loader.md):
// reading a pack, the compendium name index, names and slugs. Used by match.mjs, build-change.mjs, lint.mjs and
// report.mjs; tested by tools/test/adventure-*.test.mjs. Pure code, no Foundry. GENERIC: it knows no adventure.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const HERE = path.join(ROOT, "tools", "adventure");
export const ADVENTURES = path.join(ROOT, "dm-kit", "adventures");
export const NPCS = path.join(ROOT, "dm-kit", "npcs");
export const INDEX_FILE = path.join(HERE, "compendium-index.json");
export const DETAILS_FILE = path.join(HERE, "compendium-details.json");      // PC-made, staged for a load, never committed
export const METHODS_FILE = path.join(HERE, "methods.json");
export const ALIASES_FILE = path.join(HERE, "aliases.json");
export const LOADER_VERSION = "1";

// The twelve numbers of a 4e stat block, in the book's order, and the ten characteristics among them.
// A cast record's sheet name in Foundry: its own actorName, else "<name> (<the pack's title>)".
export const sheetNameOf = (r, title) => r.actorName ?? `${r.name} (${title})`;
export const KEYS = ["m", "ws", "bs", "s", "t", "i", "ag", "dex", "int", "wp", "fel", "w"];
export const CHARS = ["ws", "bs", "s", "t", "i", "ag", "dex", "int", "wp", "fel"];
// What each printed list holds, as WFRP4e item types (the order an index lookup tries them in).
export const LIST_TYPES = {
  skills: ["skill"], traits: ["trait"], talents: ["talent"], spells: ["spell", "prayer"], mutations: ["mutation"],
  trappings: ["weapon", "armour", "trapping", "money", "ammunition", "container"], optional: ["trait"],
};
export const KIND_OF_LIST = { skills: "skill", traits: "trait", talents: "talent", spells: "spell", mutations: "mutation", trappings: "trapping", optional: "trait" };

// "Ranged (50)" -> "Ranged": a name less its last bracket (a name with none is its own base).
export const baseName = (n) => String(n ?? "").replace(/\s*\([^()]*\)\s*$/, "");
// The name a printed item ends up with on the sheet, as the owned bestiaries name theirs: a skill's or a talent's
// specialisation in brackets ("Lore (Reikland)"), and a trait's label ("Weapon (Claws) +8" -> "Weapon (Claws)",
// "Ranged +8 (50)" -> "Ranged (50)", "Ranged (Whip) +6 (6)" -> "Ranged (Whip) (6)"), unless the entry's own name
// already has one.
export function finalName(rec) {
  if ((rec.kind === "skill" || rec.kind === "talent") && rec.spec) return `${rec.name} (${rec.spec})`;
  if (rec.kind === "trait" && rec.label && rec.name === baseName(rec.name)) return `${rec.name} (${rec.label})${rec.range ? ` (${rec.range})` : ""}`;
  return rec.name;
}

// What WFRP4e 10.1.2 asks about when a skill is made (src/model/item/skill.js, _handleSpecialisationChoice), and nobody
// can answer on the hidden login: "(Any)", and a grouped skill whose name has no specialisation. The second is how a book
// prints a bare "Sail 51": made from the Core's blank "Sail ()", it goes on the sheet as an ungrouped skill of that name.
export const isBlankGroup = (name) => /^.+? \(\s*\)$/.test(name ?? "");
export const asksAny = (rec) => (rec.kind === "skill" || rec.kind === "talent") && /\(\s*any\s*\)$/i.test(finalName(rec));
export const isBareGroup = (rec) => rec.kind === "skill" && isBlankGroup(rec.from?.name) && !/\(.*[^\s)].*\)$/.test(finalName(rec));

export const readJson = (f) => JSON.parse(readFileSync(f, "utf8"));
export const tryJson = (f) => { try { return readJson(f); } catch { return null; } };
export const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
export const fold = (s) => String(s ?? "").normalize("NFD").replace(/\p{Mn}/gu, "").replace(/[’‘`]/g, "'").trim().toLowerCase();

export function slug(s, words = 6) {
  const parts = fold(s).replace(/^(the|a|an)\s+/, "").split(/[^a-z0-9]+/).filter(Boolean);
  return parts.slice(0, words).join("-") || "x";
}

// ---------- the compendium name index (written on the PC by dm-kit/build-test/adventure-loader/trial.mjs index)
//
// Two files. compendium-index.json is committed: each owned pack's entries by name and type, with yes/no flags for
// how an item behaves when made (e: carries effects, ask: may open a question, g: a grouped skill) and a skill's
// characteristic (c). compendium-details.json stays off GitHub (it holds the bestiaries' own numbers): each actor's
// twelve numbers (m, ch, w) and items, and what a talent's effect adds (mods). A load stages it from the PC.

// Each entry of the details file onto the index entry of the same pack, name and type.
export function mergeDetails(index, details) {
  for (const [pack, rows] of Object.entries(details?.packs ?? {})) {
    const entries = index.packs?.[pack]?.entries;
    if (!entries) continue;
    for (const d of rows) {
      const e = entries.find((x) => x.n === d.n && x.t === d.t);
      if (e) Object.assign(e, d);
    }
  }
  return index;
}

export function loadIndex(file = INDEX_FILE, { details = DETAILS_FILE, needDetails = false } = {}) {
  const idx = tryJson(file);
  if (!idx || typeof idx.packs !== "object") throw new Error(`no compendium name index at ${file}: a PC step writes it (docs/agents/load-adventure.md)`);
  const det = details ? tryJson(details) : null;
  if (!det && needDetails) throw new Error(`no compendium details at ${details}: stage compendium-details.json from the PC first (docs/agents/load-adventure.md)`);
  if (det && det.made !== idx.made) throw new Error(`${details} (made ${det.made}) is not from the same run as ${file} (made ${idx.made}): stage both again`);
  return det ? mergeDetails(idx, det) : idx;
}

// Every entry of that exact name (case and accents as printed) in packs of that document type and item types.
export function lookup(index, name, { doc = "Item", types = null } = {}) {
  const hits = [];
  for (const [pack, p] of Object.entries(index.packs ?? {})) {
    if (p.type !== doc) continue;
    for (const e of p.entries ?? []) {
      if (e.n !== name) continue;
      if (types && !types.includes(e.t)) continue;
      hits.push({ pack, module: p.module, name: e.n, entry: e });
    }
  }
  return hits;
}

// One hit from several: the Core module first, then the system's own packs, then the adventure's module, else the
// first by pack id (and say so). A change file always names the pack, so the runner's "two hits stop" never bites.
export function pick(hits, { prefer = [] } = {}) {
  if (!hits.length) return null;
  if (hits.length === 1) return { ...hits[0], note: null };
  const order = ["wfrp4e-core", "wfrp4e", ...prefer];
  for (const m of order) {
    const h = hits.filter((x) => x.module === m);
    if (h.length) return { ...h.sort((a, b) => a.pack.localeCompare(b.pack))[0], note: `${hits.length} entries named "${hits[0].name}"; took ${m}'s` };
  }
  const h = [...hits].sort((a, b) => a.pack.localeCompare(b.pack))[0];
  return { ...h, note: `${hits.length} entries named "${hits[0].name}"; took the first pack (${h.pack})` };
}

export const entryOf = (index, pack, name) => (index.packs?.[pack]?.entries ?? []).find((e) => e.n === name) ?? null;

// ---------- a pack on disk

// A pack's JSON files by the key readPack gives each (pack.json is read on its own).
export const PACK_JSON = { cast: "cast.json", clues: "clues.json", clocks: "clocks.json", maps: "maps.json", prepare: "prepare-maps.json",
  handouts: "handouts.json", gaps: "gaps.json", quiz: "quiz.json", report: "report.json" };

export function packDir(arg) {
  if (!arg) throw new Error("name a pack: its folder or its slug");
  const d = existsSync(arg) && statSync(arg).isDirectory() ? arg : path.join(ADVENTURES, arg);
  if (!existsSync(path.join(d, "pack.json"))) throw new Error(`no pack.json in ${d}`);
  return path.resolve(d);
}

export function listFiles(dir, sub) {
  const d = path.join(dir, sub);
  if (!existsSync(d)) return [];
  return readdirSync(d).filter((f) => f.endsWith(".md")).sort().map((f) => `${sub}/${f}`);
}

// Everything a pack is made of, by its path inside the pack (cards by "npcs/<slug>.md", relative to dm-kit).
export function readPack(dir, { npcs = NPCS } = {}) {
  const j = (f) => (existsSync(path.join(dir, f)) ? readJson(path.join(dir, f)) : null);
  const t = (f) => (existsSync(path.join(dir, f)) ? readFileSync(path.join(dir, f), "utf8") : null);
  const pack = j("pack.json");
  const scenes = listFiles(dir, "scenes").map((f) => ({ path: f, text: t(f) }));
  const parts = listFiles(dir, "parts").map((f) => ({ path: f, text: t(f) }));
  const json = Object.fromEntries(Object.entries(PACK_JSON).map(([k, f]) => [k, j(f)]));
  const cast = json.cast ?? [];
  const cards = {};
  for (const c of cast) {
    if (!c?.card) continue;
    const f = path.join(npcs, `${c.card}.md`);
    cards[c.card] = existsSync(f) ? readFileSync(f, "utf8") : null;
  }
  return {
    dir, pack, outline: t("outline.md"), parts, scenes, ...json, cast, cards, ties: t("ties.md"),
  };
}

// The files a pack's seal hashes (pack.json's "files"): its own files and the cards the load made. A card the DM made
// in play and the load only links (cast "cardInPlay": true) is the DM's, never sealed.
export function sealList(p) {
  const own = ["outline.md", ...p.parts.map((x) => x.path), ...p.scenes.map((x) => x.path),
    ...Object.values(PACK_JSON).filter((f) => existsSync(path.join(p.dir, f)))];
  const dmOwn = new Set((p.cast ?? []).filter((r) => r?.card && r.cardInPlay).map((r) => r.card));
  return { own, cards: Object.keys(p.cards).filter((s) => p.cards[s] !== null && !dmOwn.has(s)).map((s) => `npcs/${s}.md`) };
}

export function fileHash(p, rel, { npcs = NPCS } = {}) {
  const f = rel.startsWith("npcs/") ? path.join(npcs, rel.slice(5)) : path.join(p.dir, rel);
  return existsSync(f) ? sha256(readFileSync(f)) : null;
}

// ---------- parts (adventure loader Build 3: long books by part; brief section 8)
//
// pack.json "parts" lists every part from the outline pass, loaded or not; a long book's parts carry their own book
// lines and pages, so the next part is read from its own pages. A record a later load adds carries "part": n; one
// with none belongs to the pack's first part (all Build 1 wrote).

const byN = (parts) => [...(parts ?? [])].filter((x) => Number.isInteger(x?.n)).sort((a, b) => a.n - b.n);
export const firstPartNo = (pack) => byN(pack?.parts)[0]?.n ?? 1;
export const partOf = (rec, pack) => (Number.isInteger(rec?.part) ? rec.part : firstPartNo(pack));
export const loadedParts = (pack) => byN(pack?.parts).filter((x) => x.loaded).map((x) => x.n);
export const nextPart = (pack) => byN(pack?.parts).find((x) => !x.loaded) ?? null;
// The tag a part's own change files carry ("-part-02"), none for a whole-pack run.
export const partTag = (part) => (part === null || part === undefined ? "" : `-part-${String(part).padStart(2, "0")}`);
// A tool's --part n (match, build-change, prepare-maps): the loaded part it works on alone, or null for the whole pack
// when one part is loaded. More than one loaded and none named is refused: a whole-pack run would make the earlier
// parts' sheets, items or maps again (World CLI finds a folder again, not an actor's items). `what` names what the
// part alone gives.
export function chosenPart(pack, part, what) {
  const loaded = loadedParts(pack);
  if (part === null || part === undefined) {
    if (loaded.length > 1) throw new Error(`${pack.title} has more than one part loaded: name the new one with --part n (${what} alone)`);
    return null;
  }
  const n = Number(part);
  if (!loaded.includes(n)) throw new Error(`--part ${part} is not a loaded part of ${pack.title} (next-part.mjs --begin marks it)`);
  return n;
}
// Each scene's id and part from its notes' head.
export const sceneParts = (p) => new Map(p.scenes.map((s) => { const h = parseHead(s.text).head ?? {}; return [h.scene, Number(h.part)]; }));

// ---------- play: what the DM has changed since a load sealed the pack (brief section 4, "A reload never overwrites play")
//
// The DM writes in play only to cards and, perhaps, scene notes; the pack's machine files are a load's alone. So a
// markdown file whose hash is no longer its seal was changed in play, and so is a card that holds what only play
// writes (met, or anything under "Players know", "Feels about each PC", "Promises", "What happened" or "Notes from
// play"). A later load (next-part.mjs --begin) records them in pack.json "play" before it edits anything, and the seal
// keeps their old hashes, so the lint goes on reading them as the DM's and no load ever rewrites them.

export const PLAY_SECTIONS = ["players know", "feels about each pc", "promises, debts and grudges", "what happened", "notes from play (to file)"];
export const isMarkdown = (rel) => rel === "outline.md" || /^(parts|scenes|npcs)\/.+\.md$/.test(rel);
export const cardSlug = (rel) => rel.slice("npcs/".length, -".md".length);
// What a card shows of play: met, its status, and which play sections hold more than the template's <placeholder>.
export function cardPlay(text) {
  const { head, sections: sec } = parseCard(text);
  const filled = PLAY_SECTIONS.filter((k) => (sec[k] ?? "").replace(/^[-\s]*<[^>]*>\s*$/gm, "").trim() !== "");
  return { met: String(head.met ?? "false").toLowerCase() !== "false", status: head.status ?? "", filled };
}
export function cardShowsPlay(text) {
  if (text === null || text === undefined) return false;
  const { met, filled } = cardPlay(text);
  return met || filled.length > 0;
}

// pack.json as the loader writes it: one space of indent, "files" (the seal) last.
export function writePack(dir, pack) {
  const { files, ...rest } = pack;
  writeFileSync(path.join(dir, "pack.json"), JSON.stringify({ ...rest, ...(files ? { files } : {}) }, null, 1) + "\n");
}

// Every file the DM has changed in play: those pack.json already lists, sealed markdown whose hash moved, cards that
// show play. Sorted, so pack.json stays stable.
export function playFiles(p, { npcs = NPCS } = {}) {
  const out = new Set(p.pack?.play ?? []);
  for (const [rel, h] of Object.entries(p.pack?.files ?? {})) if (isMarkdown(rel) && h !== fileHash(p, rel, { npcs })) out.add(rel);
  for (const rel of sealList(p).cards) if (cardShowsPlay(p.cards[cardSlug(rel)])) out.add(rel);
  return [...out].sort();
}

// ---------- a scene note's head and sections

export const SCENE_HEADINGS = ["What is here", "Who is here at the start", "Put them in", "What happens", "Tests the book names",
  "What can be found", "Handouts", "Fights", "Ways on", "Gaps here"];
export const SCENE_KEYS = ["scene", "part", "place", "book", "map", "mood"];

export function parseHead(text) {
  const m = /^﻿?---\s*\n([\s\S]*?)\n---\s*(?:\n|$)/.exec(text ?? "");
  if (!m) return { head: null, body: text ?? "" };
  const head = {};
  for (const line of m[1].split("\n")) {
    const k = /^([A-Za-z_]+)\s*:\s*(.*?)\s*(?:\s#.*)?$/.exec(line);
    if (k) head[k[1].toLowerCase()] = k[2];
  }
  return { head, body: text.slice(m[0].length) };
}

export function sections(body) {
  const out = [];
  let cur = null;
  for (const line of String(body ?? "").split("\n")) {
    const h = /^##\s+(.+?)\s*$/.exec(line);
    if (h) { cur = { heading: h[1], lines: [] }; out.push(cur); }
    else if (cur) cur.lines.push(line);
  }
  return out.map((s) => ({ heading: s.heading, text: s.lines.join("\n").trim() }));
}

// "<book>.txt, lines 60-107, pages 2-3" -> { file, lines: [60, 107], pages: [2, 3] }
export function parseBookRef(s) {
  const m = /^(.+?),\s*lines?\s+(\d+)(?:\s*[-–]\s*(\d+))?,\s*pages?\s+(\d+)(?:\s*[-–]\s*(\d+))?\s*$/.exec(String(s ?? "").trim());
  if (!m) return null;
  return { file: m[1].trim(), lines: [Number(m[2]), Number(m[3] ?? m[2])], pages: [Number(m[4]), Number(m[5] ?? m[4])] };
}

// A card's front matter, as dm-kit/panel/npc_cards.py reads it (one key per line, "# ..." comments cut).
export function parseCard(text) {
  const { head, body } = (() => {
    const m = /^﻿?\s*---\s*\n([\s\S]*?)\n---\s*(?:\n|$)/.exec(text ?? "");
    if (!m) return { head: {}, body: text ?? "" };
    const h = {};
    for (let line of m[1].split("\n")) {
      line = line.replace(/\s+#.*$/, "");
      if (!line.includes(":") || line.trimStart().startsWith("#")) continue;
      const i = line.indexOf(":");
      h[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
    }
    return { head: h, body: text.slice(m[0].length) };
  })();
  const secs = {};
  for (const s of sections(body)) secs[s.heading.toLowerCase()] = s.text;
  return { head, sections: secs };
}

// The player characters' names, from the campaign log's "## Player character(s)" table (first column), with each
// first name too: a pack never names one (brief, section 2 step 6).
export function pcNames(logFile = path.join(ROOT, "dm-kit", "campaign-log.md")) {
  if (!existsSync(logFile)) return [];
  const text = readFileSync(logFile, "utf8");
  const m = /^##\s+Player character\(s\)\s*$([\s\S]*?)(?=^##\s)/m.exec(text);
  if (!m) return [];
  const names = new Set();
  for (const line of m[1].split("\n")) {
    const cells = line.split("|").map((c) => c.trim());
    if (cells.length < 3 || !cells[1] || /^-+$/.test(cells[1]) || /^(name|pc|character)$/i.test(cells[1])) continue;
    names.add(cells[1]);
    names.add(cells[1].split(/\s+/)[0]);
  }
  return [...names].filter((n) => n.length >= 3);
}

// A command line: positional arguments and --flags (the ones named in withValue take the next argument).
export function cli(argv, withValue = []) {
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) { const k = a.slice(2); opt[k] = withValue.includes(k) ? argv[++i] : true; }
    else pos.push(a);
  }
  return { pos, opt };
}
