// The adventure pack's lint (adventure loader Build 1; brief project-files/briefs/adventure-loader.md, section 2
// step 6). Needs no Foundry. Exit 1 on any fault.
//
//   node tools/adventure/lint.mjs <pack folder or slug> [--book <book text>] [--find <find.py output>]
//   node tools/adventure/lint.mjs --all          every pack in dm-kit/adventures/ (node --test runs this too)
//
// It checks the pack's shape and size limits; every scene has its book lines; every cast member has a card or a
// sheet; every clue belongs to a conclusion and every must-reach conclusion has three routes or says why not; a route
// marked ours reaches a book clue; every gap says what the DM does instead; cards made by a load are not met and say
// nothing of the players yet; report.json equals a fresh count; nothing in a pack names a player character.
// --book: the copy check, where the book text is (no five words in a row with three content words, and no eight in a
// row, shared with the book). --find: every stat block, named test and handout find.py found is in the pack or in
// pack.json's "notUsed" with why. A file the DM has changed in play since the seal keeps only the shape rules.
// A long book (Build 3): every part has its book lines and pages, the loaded parts are the first ones in order, a scene
// sits in a loaded part's lines, a record's "part" is a loaded part, the outline names every part, a later part says
// what play has changed; "play" files and a card the DM made in play ("cardInPlay") keep only the shape rules.
// GENERIC: it knows no adventure. The words in its messages are the pack's own ids and file names.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { runAsMain } from "../run-as-main.mjs";
import { ADVENTURES, KEYS, LIST_TYPES, NPCS, ROOT, SCENE_HEADINGS, SCENE_KEYS, cli, fileHash, firstPartNo, isMarkdown, PLAY_SECTIONS, packDir, parseBookRef, parseCard,
  parseHead, PACK_JSON, pcNames, readPack, sections, sheetNameOf, tryJson } from "./pack.mjs";
import { GAP_KINDS as GAP_WORDS, countPack } from "./report.mjs";

export const LIMITS = { outline: 4096, part: 8192, scene: 4096 };
const GAP_KINDS = Object.keys(GAP_WORDS);                 // the kinds Dustin is told of, one list
const MAP_CHOICES = ["ready", "make", "build", "book scene", "words"];
const HANDOUT_HOW = ["text", "image", "poster", "module", "none"];
const ACTOR_HOWS = ["unchanged", "book block", "stand-in", "module"];
const WORLD_ID = /^[A-Za-z0-9]{16}$/;                    // a Foundry document id, as a module's own links give it
const ID = /^[a-z0-9][a-z0-9-]*$/;
const isStr = (s) => typeof s === "string" && s.trim() !== "";
const isInt = (n, lo = 0) => Number.isInteger(n) && n >= lo;
const ticks = (text) => [...String(text ?? "").matchAll(/`([^`]+)`/g)].map((m) => m[1]);
const bytes = (s) => Buffer.byteLength(String(s ?? ""), "utf8");

function moodsKnown() {
  const m = tryJson(path.join(ROOT, "dm-kit", "foundry", "soundscape-moods.json"));
  return new Set(Object.keys(m?.moods ?? {}));
}
// The modules Dustin owns, from the compendium name index (each pack's module), and the books' own handout pictures.
export function ownedModules(file = path.join(ROOT, "tools", "adventure", "compendium-index.json")) {
  return new Set(Object.values(tryJson(file)?.packs ?? {}).map((p) => p.module).filter(Boolean));
}
export function bookHandouts(file = path.join(ROOT, "dm-kit", "handouts", "book-handouts.json")) {
  return new Map((tryJson(file)?.handouts ?? []).map((h) => [h.id, h]));
}
function catalogueIds() {
  const c = tryJson(path.join(ROOT, "dm-kit", "foundry", "map-catalogue.json"));
  return new Set((c?.maps ?? []).map((x) => x.id));
}

// ---------- the copy check (the world timeline's rule, tools/timeline/build-timeline.py shared_runs)

const STOP = new Set(("the a an of and to in on at by for with from as is was were be been his her their its that this " +
  "he she they it who which into but or not are has had have").split(" "));
// The twelve numbers' short names ("WS BS S T I Ag Dex Int WP Fel W"): a stat block's header is the game's, not the
// book's words, so a run made only of them (a note listing which numbers differ) is no copy.
const STAT_KEYS = new Set("m ws bs s t i ag dex int wp fel w".split(" "));
const toks = (s) => String(s ?? "").match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)?/gu) ?? [];

export function bookGrams(bookText, n = 5) {
  const st = toks(bookText).map((w) => w.toLowerCase());
  const grams = new Set();
  for (let i = 0; i + n <= st.length; i++) grams.add(st.slice(i, i + n).join(" "));
  return grams;
}

// The pack's own slug is its name, not a passage: every card carries it ("adventure: <slug>"), and where the book's
// title has five words the slug reads as a copied run of them. It is swapped for a word no book holds, so the words
// either side of it are not joined into a run of their own.
export const lessSlug = (s, slug) => (typeof slug === "string" && slug.trim() ? String(s ?? "").split(slug).join(" xqzpackslug ") : String(s ?? ""));

export function sharedRuns(field, grams, n = 5, need = 3) {
  const w = toks(field), wl = w.map((x) => x.toLowerCase()), out = [];
  let i = 0;
  while (i <= wl.length - n) {
    if (grams.has(wl.slice(i, i + n).join(" "))) {
      let j = i + n;
      while (j < wl.length && grams.has(wl.slice(j - n + 1, j + 1).join(" "))) j++;
      const run = w.slice(i, j);
      if (run.every((x) => STAT_KEYS.has(x.toLowerCase()))) { i = j; continue; }
      const content = run.filter((x) => x[0] === x[0].toLowerCase() && x[0] !== x[0].toUpperCase() && !STOP.has(x.toLowerCase()));
      if (content.length >= need || run.length >= 8) out.push(run.join(" "));
      i = j;
    } else i++;
  }
  return out;
}

// every string in a JSON value, with where it sits
function strings(v, at, out = []) {
  if (typeof v === "string") out.push([at, v]);
  else if (Array.isArray(v)) v.forEach((x, i) => strings(x, `${at}[${i}]`, out));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) strings(x, `${at}.${k}`, out);
  return out;
}

// ---------- the lint

export function lintPack(p, { pcs = [], book = null, find = null, catalogue = catalogueIds(), moods = moodsKnown(), npcs = NPCS,
  owned = ownedModules(), handoutsBook = bookHandouts(), papers = path.join(ROOT, "dm-kit", "handouts") } = {}) {
  const errors = [], warnings = [];
  const err = (where) => (m) => errors.push(`${where}: ${m}`);
  const pk = p.pack;
  if (!pk) return { errors: ["pack.json: missing or not JSON"], warnings };
  const e = err("pack.json");
  if (pk.version !== 1) e("version is not 1");
  if (!isStr(pk.slug) || !ID.test(pk.slug)) e("slug is not lower-case words with hyphens");
  else if (path.basename(p.dir) !== pk.slug) e(`slug "${pk.slug}" is not the folder's name "${path.basename(p.dir)}"`);
  if (!isStr(pk.title)) e("no title");
  if (pk.edition !== "4e") e('edition is not "4e" (the 2e books wait: decision 2)');
  if (!["book", "module"].includes(pk.kind)) e('kind is "book" or "module"');
  if (!isStr(pk.loader)) e("no loader version");
  const isModule = pk.kind === "module";                     // a Foundry module adventure (Build 2)
  if (isModule) {
    if (!isStr(pk.module)) e("a module pack names its module's id (module)");
    else if (pk.source?.file !== `foundry_${pk.module}.txt`) e(`a module pack reads its module's journal text, foundry_${pk.module}.txt`);
    else if (!owned.has(pk.module)) e(`module ${pk.module} is not one Dustin owns (it is in no pack of the compendium index)`);
  }
  const src = pk.source ?? {};
  if (!isStr(src.file)) e("source.file is missing");
  if (!/^[0-9a-f]{64}$/.test(src.sha256 ?? "")) e("source.sha256 is not a SHA-256");
  if (!isInt(src.lines, 1) || !isInt(src.pages, 1)) e("source.lines and source.pages are whole numbers");
  const parts = Array.isArray(pk.parts) ? pk.parts : (e("parts is not a list"), []);
  const partNos = new Set();
  const inBook = (lines) => Array.isArray(lines) && lines.length === 2 && lines.every((n) => isInt(n, 1) && n <= (src.lines ?? Infinity)) && lines[0] <= lines[1];
  const long = parts.length > 1;                    // a long book, loaded by part (Build 3)
  parts.forEach((x, i) => {
    if (!isInt(x?.n, 1) || partNos.has(x.n)) e(`parts[${i}]: n is a new whole number`);
    partNos.add(x?.n);
    if (!isStr(x?.title)) e(`parts[${i}]: no title`);
    if (typeof x?.loaded !== "boolean") e(`parts[${i}]: loaded is true or false`);
    if (!isStr(x?.file) || !/^parts\/\d{2}-[^/]+\.md$/.test(x.file)) e(`parts[${i}]: file is where its plan goes, parts/NN-<slug>.md`);
    if (x?.loaded && !p.parts.some((f) => f.path === x.file)) e(`parts[${i}]: its file ${x.file} is not in parts/`);
    if (x?.loaded === false && p.parts.some((f) => f.path === x.file)) e(`parts[${i}]: part ${x.n} is not loaded, but its file ${x.file} is there (next-part.mjs --begin marks it loaded)`);
    if (long) {
      if (!inBook(x?.lines) || !Array.isArray(x?.pages) || x.pages.length !== 2 || !x.pages.every((n) => isInt(n, 1) && n <= (src.pages ?? Infinity)) || x.pages[0] > x.pages[1])
        e(`parts[${i}]: a long book's part has its own book lines and pages ({ lines: [a, b], pages: [p, q] }, from the outline pass)`);
    }
  });
  const ordered = [...parts].filter((x) => isInt(x?.n, 1)).sort((a, b) => a.n - b.n);
  const loadedNos = ordered.filter((x) => x.loaded).map((x) => x.n);
  if (loadedNos.some((n, i) => n !== ordered[i]?.n)) e(`the loaded parts are the first ones in order (${loadedNos.join(", ")} of ${ordered.map((x) => x.n).join(", ")}): the next part loaded is the first not loaded`);
  // a book's parts run in its own order; a module's journals sit in the text in any order, so only no overlap
  const inLineOrder = isModule ? [...ordered].filter((x) => Array.isArray(x.lines)).sort((a, b) => a.lines[0] - b.lines[0]) : ordered;
  if (long) for (let i = 1; i < inLineOrder.length; i++) {
    const a = inLineOrder[i - 1].lines, b = inLineOrder[i].lines;
    if (Array.isArray(a) && Array.isArray(b) && b[0] <= a[1]) e(`parts ${inLineOrder[i - 1].n} and ${inLineOrder[i].n}: their book lines overlap${isModule ? "" : " or run out of order"}`);
  }
  const loadedSet = new Set(loadedNos);
  const partOk = (rec, c) => { if (rec?.part !== undefined && !loadedSet.has(rec.part)) c(`part ${rec.part} is not a loaded part`); };
  if (pk.play !== undefined && (!Array.isArray(pk.play) || pk.play.some((rel) => !isMarkdown(rel) || !(rel in (pk.files ?? {})))))
    e("play lists the sealed scene notes and cards the DM has changed in play (next-part.mjs --begin writes it)");
  if (pk.playSeen !== undefined && (!pk.playSeen || typeof pk.playSeen !== "object" || Array.isArray(pk.playSeen)
    || Object.keys(pk.playSeen).some((rel) => !(pk.play ?? []).includes(rel))))
    e("playSeen is each play file's hash when next-part.mjs --begin or --play ran ({ path: hash }, play files only); the seal drops it");
  for (const [i, n] of (pk.notUsed ?? []).entries()) {
    if (!["block", "test", "handout", "map", "actor", "link"].includes(n?.kind) || !isInt(n?.line, 1) || !isStr(n?.why)) e(`notUsed[${i}]: { kind: block|test|handout|map|actor|link, line, why }`);
  }

  // changed in play since the seal: shape rules only
  const sealed = pk.files ?? null;
  const played = new Set(pk.play ?? []);
  const changed = (rel) => played.has(rel) || (!!sealed && rel in sealed && sealed[rel] !== fileHash(p, rel, { npcs }));
  const pageOk = (n) => isInt(n, 1) && n <= (src.pages ?? Infinity);

  // outline and parts
  if (p.outline === null) err("outline.md")("missing");
  else if (bytes(p.outline) > LIMITS.outline && !changed("outline.md")) err("outline.md")(`${bytes(p.outline)} bytes, over ${LIMITS.outline}`);
  for (const f of p.parts) if (bytes(f.text) > LIMITS.part && !changed(f.path)) err(f.path)(`${bytes(f.text)} bytes, over ${LIMITS.part}`);
  if (long && p.outline !== null && !changed("outline.md")) {
    const o = p.outline.toLowerCase();
    for (const x of ordered) if (isStr(x.title) && !o.includes(x.title.toLowerCase())) err("outline.md")(`does not name part ${x.n}, "${x.title}": a long book's outline covers every part, loaded or not`);
  }
  const first = firstPartNo(pk);
  for (const x of ordered.filter((y) => y.loaded && y.n !== first)) {
    const f = p.parts.find((y) => y.path === x.file);
    if (f && !changed(f.path) && !sections(f.text).some((h) => h.heading === "What play has changed"))
      err(f.path)('a part loaded after the first has a "## What play has changed" section (what the campaign log and the cards say play changed, or "None.")');
  }

  // the cast
  const cast = Array.isArray(p.cast) ? p.cast : (err("cast.json")("not a list"), []);
  const castNames = new Set(), actorNames = new Set(), slugs = new Set();
  cast.forEach((r, i) => {
    const c = err(`cast.json [${i}]${r?.name ? ` "${r.name}"` : ""}`);
    if (!isStr(r?.name)) return c("no name");
    if (castNames.has(r.name)) c("name used twice");
    castNames.add(r.name);
    if (!isInt(r.count, 1)) c("count is a whole number, 1 or more");
    if (r.card !== null && !(isStr(r.card) && ID.test(r.card))) c("card is a card slug or null");
    partOk(r, c);
    if (r.cardInPlay !== undefined && (r.cardInPlay !== true || !r.card)) c("cardInPlay is true, on a record with a card: a card the DM made in play, which the load links and never writes");
    if (r.card) { slugs.add(r.card); if (p.cards[r.card] === null) c(`its card npcs/${r.card}.md is not there`); }
    if (!r.card && !r.actor) c("has neither a card nor a sheet: every cast member has one or the other");
    if (r.block !== null && r.block !== undefined) {
      if (!inBook(r.block.lines) || !pageOk(r.block.page)) c("block: { lines: [a, b], page } inside the book");
    }
    if (r.extra !== undefined && r.extra !== null) {
      const x = r.extra;
      if (!r.block) c("extra is only for a record with a block: that creature's own items or numbers printed outside it");
      if (!inBook(x.lines) || !pageOk(x.page)) c("extra: { lines: [a, b], page } inside the book, where its words are");
      if (!x.lists && !x.numbers && !x.instead) c("extra holds lists, numbers or instead");
      if (x.instead !== undefined && !Array.isArray(x.instead)) c("extra.instead: a list of { list, printed, why, as? }");
      for (const y of Array.isArray(x.instead) ? x.instead : []) {
        if (!LIST_TYPES[y?.list] || !isStr(y.printed) || !isStr(y.why)) { c("extra.instead: { list, printed, why, as? }"); continue; }
        if (y.as !== undefined && (!Array.isArray(y.as) || y.as.some((it) => !isStr(it?.printed) || !isStr(it?.name) || (it.list !== undefined && !LIST_TYPES[it.list])))) c(`extra.instead "${y.printed}": as holds items as find.py writes them, each with its list when it is another`);
      }
      for (const [k, v] of Object.entries(x.numbers ?? {})) if (!KEYS.includes(k) || !isInt(v)) c(`extra.numbers.${k}: one of the twelve, a whole number`);
      for (const [k, v] of Object.entries(x.lists ?? {})) {
        if (!LIST_TYPES[k]) c(`extra.lists.${k} is not one of ${Object.keys(LIST_TYPES).join(", ")}`);
        if (!Array.isArray(v) || v.some((it) => !isStr(it?.printed) || !isStr(it?.name))) c(`extra.lists.${k}: items as find.py writes them ({ printed, name, spec?, value? })`);
      }
    }
    const a = r.actor;
    if (a) {
      actorNames.add(sheetNameOf(r, pk.title));
      if (!ACTOR_HOWS.includes(a.how)) c(`actor.how is one of ${ACTOR_HOWS.join(", ")}`);
      const ref = a.how === "unchanged" || a.how === "stand-in" || a.how === "module" ? a.from : a.base;
      if (!isStr(ref?.pack) || !isStr(ref?.name)) c(`actor.${a.how === "book block" ? "base" : "from"} names a compendium pack and entry (run match.mjs)`);
      if (a.how === "module") {
        // the module's own sheet, already in the world: used as it is, never changed or made again (Build 2)
        if (!isModule) c('actor.how "module" is for a module pack: a book\'s sheets are made from a stat block');
        if (!WORLD_ID.test(a.world?.id ?? "") || !isStr(a.world?.name)) c("actor.world is the module's own sheet in the world: { id (from the module's link), name }");
        if (r.actorName !== a.world?.name) c(`actorName is the module sheet's own name "${a.world?.name}" (the cast call finds it by that name)`);
        if (r.folder !== undefined && r.folder !== null) c("a module sheet stays in the module's own folder: no folder");
        if (a.numbers || a.items) c("a module sheet carries the module's numbers and items: no numbers or items here");
      } else if (r.folder !== `Adventures/${pk.title}`) c(`folder is "Adventures/${pk.title}"`);
      if (a.how === "book block") {
        if (!r.block) c("a book block needs the block's lines");
        if (!a.numbers || KEYS.some((k) => !(k in a.numbers)) || Object.values(a.numbers).some((v) => v !== null && !isInt(v))) c("actor.numbers holds the twelve numbers");
      }
      if (a.how === "stand-in") {
        if (!isStr(a.word?.words) || !/^\d{4}-\d{2}-\d{2}$/.test(a.word?.date ?? "")) c("a stand-in carries Dustin's words and their date (decision 11)");
        if (!isStr(a.for)) c("a stand-in names the one scene it stands in for");
      }
      for (const [j, it] of (a.items ?? []).entries()) {
        if (!isStr(it?.kind) || !isStr(it?.printed)) { c(`items[${j}]: kind and printed`); continue; }
        if (it.from !== null && !(isStr(it.from?.pack) && isStr(it.from?.name))) c(`items[${j}] "${it.printed}": from is { pack, name } or null`);
        if (it.from === null && !it.make && !it.skip) {
          const g = (p.gaps ?? []).find((x) => ["item", "hand", "book"].includes(x.kind) && x.item === it.printed && (x.where ?? []).includes(r.name));
          if (!g) c(`items[${j}] "${it.printed}" is in no owned compendium and gaps.json has no gap for it`);
        }
      }
    } else if (r.actorName) c("actorName with no actor");
  });
  const castOrCard = new Set([...castNames, ...slugs]);

  // cards made by this load
  const dmOwn = new Set(cast.filter((r) => r?.cardInPlay && r.card).map((r) => r.card));
  for (const [s, text] of Object.entries(p.cards)) {
    if (text === null) continue;
    const c = err(`npcs/${s}.md`);
    const { head, sections: sec } = parseCard(text);
    if (dmOwn.has(s)) {                                         // the DM's own card, made in play: linked, never written
      if (head.adventure && head.adventure !== pk.slug) c(`its adventure line is "${head.adventure}", another pack's`);
      continue;
    }
    if (head.adventure !== pk.slug) { c(`its adventure line is not "${pk.slug}"${head.adventure ? "" : ' (a card the DM made in play is linked with "cardInPlay": true)'}`); continue; }
    if (!isStr(head.name)) c("no name");
    if (!isStr(head.source)) c("no source (the book and page)");
    if (changed(`npcs/${s}.md`)) continue;                     // the DM keeps it in play now
    if (String(head.met).toLowerCase() !== "false") c("a loaded card starts met: false (decision 9)");
    if (!isStr(head.seen_as)) c("no seen_as: how the party would describe them before they know them");
    if (/\?/.test(head.seen_token ?? "") || /\?/.test(head.seen_as ?? "")) c("seen_as and seen_token carry no question marks");
    for (const k of PLAY_SECTIONS)
      if (sec[k] && sec[k].replace(/^[-\s]*<[^>]*>\s*$/gm, "").trim()) c(`"${k}" is filled in: a load writes nothing there (decision 9)`);
    const r = cast.find((x) => x.card === s);
    const want = r?.actor ? sheetNameOf(r, pk.title) : "";
    if ((head.actor ?? "") !== want) c(want ? `actor is "${want}" (its sheet)` : "actor is empty: this person has no sheet");
  }

  // clues
  const clueIds = new Set(), conclusionIds = new Set(), clueConclusion = new Map();
  const conclusions = p.clues?.conclusions;
  if (!Array.isArray(conclusions)) err("clues.json")("conclusions is not a list");
  for (const [i, k] of (conclusions ?? []).entries()) {
    const c = err(`clues.json conclusion ${k?.id ?? i}`);
    partOk(k, c);
    if (!isStr(k?.id) || !ID.test(k.id) || conclusionIds.has(k.id) || clueIds.has(k.id)) c("id is new, lower-case words with hyphens");
    conclusionIds.add(k?.id);
    if (!isStr(k?.what)) c("no what");
    if (typeof k?.must !== "boolean") c("must is true or false");
    const clues = Array.isArray(k?.clues) ? k.clues : (c("clues is not a list"), []);
    let routes = 0;
    for (const x of clues) {
      const cc = err(`clues.json clue ${x?.id}`);
      if (!isStr(x?.id) || !ID.test(x.id) || clueIds.has(x.id) || conclusionIds.has(x.id)) cc("id is new, lower-case words with hyphens");
      clueIds.add(x?.id); clueConclusion.set(x?.id, k?.id);
      if (!isStr(x?.where) || !isStr(x?.shows)) cc("where and shows");
      if (!pageOk(x?.page) || !inBook(x?.lines)) cc("a clue is the book's: its page and lines in the book (a load adds no new facts: decision 7)");
      for (const [j, rt] of (x?.routes ?? []).entries()) {
        routes++;
        if (!isStr(rt?.by)) cc(`route ${j + 1}: no by (a skill or an action)`);
        if (rt?.ours) {
          const target = clues.find((y) => y.id === rt.reaches);
          if (!target) cc(`route ${j + 1} is ours, so it names the book clue it reaches ("reaches"), in this conclusion`);
        }
      }
      if (!(x?.routes ?? []).length) cc("no route to it");
    }
    if (k?.must && routes < 3 && !isStr(k.why)) c(`must be reached and has ${routes} route(s): three, or say why not ("why")`);
  }

  // clocks
  const clockNames = new Set();
  if (!Array.isArray(p.clocks)) err("clocks.json")("not a list");
  for (const [i, k] of (p.clocks ?? []).entries()) {
    const c = err(`clocks.json [${i}]${k?.name ? ` "${k.name}"` : ""}`);
    partOk(k, c);
    if (!isStr(k?.name) || clockNames.has(k.name)) c("name is new");
    clockNames.add(k?.name);
    if (!isStr(k?.goal) || !isStr(k?.source)) c("goal and source (book and page)");
    if (!Array.isArray(k?.steps) || !k.steps.length) c("no steps");
    for (const [j, s] of (k?.steps ?? []).entries()) {
      if (!isStr(s?.text) || !isStr(s?.trace)) c(`step ${j + 1}: text and trace`);
      if (s?.inDays !== undefined && !isInt(s.inDays)) c(`step ${j + 1}: inDays is a whole number of days from the adventure's start`);
      if (s?.inDays !== undefined && s?.on !== undefined) c(`step ${j + 1}: inDays or on, not both`);
    }
  }

  // gaps and handouts
  const gapIds = new Set();
  if (!Array.isArray(p.gaps)) err("gaps.json")("not a list");
  for (const [i, g] of (p.gaps ?? []).entries()) {
    const c = err(`gaps.json ${g?.id ?? i}`);
    partOk(g, c);
    if (!isStr(g?.id) || !ID.test(g.id) || gapIds.has(g.id)) c("id is new, lower-case words with hyphens");
    gapIds.add(g?.id);
    if (!GAP_KINDS.includes(g?.kind)) c(`kind is one of ${GAP_KINDS.join(", ")}`);
    if (!isStr(g?.instead)) c("says what the DM does instead (instead)");
    if (!Array.isArray(g?.where) || !g.where.length) c("where: the scenes and cast it bites on");
    if ((g?.kind === "book" || g?.kind === "adventure") && !isStr(g?.fills)) c("a missing book or adventure is named by its title (fills)");
    if (g?.kind === "book" && !g.settled && g.status !== "can't be run as written") c('until Dustin answers, the scene is "can\'t be run as written" (status; decision 11)');
    if (g?.links !== undefined && (!Array.isArray(g.links) || g.links.some((n) => !isInt(n, 1)))) c("links: the lines of the module text whose links this gap answers");
    if (g?.settled && (!isStr(g.settled.words) || !/^\d{4}-\d{2}-\d{2}$/.test(g.settled.date ?? ""))) c("settled carries Dustin's words and their date");
  }
  const handoutIds = new Set();
  if (!Array.isArray(p.handouts)) err("handouts.json")("not a list");
  for (const [i, h] of (p.handouts ?? []).entries()) {
    const c = err(`handouts.json ${h?.id ?? i}`);
    partOk(h, c);
    if (!isStr(h?.id) || !ID.test(h.id) || handoutIds.has(h.id)) c("id is new, lower-case words with hyphens");
    handoutIds.add(h?.id);
    if (!inBook(h?.lines) || !pageOk(h?.page)) c("lines and page in the book");
    if (!HANDOUT_HOW.includes(h?.how)) c(`how is one of ${HANDOUT_HOW.join(", ")}`);
    if (h?.how === "none" && !(p.gaps ?? []).some((g) => g.kind === "handout" && (g.where ?? []).includes(h.id))) c("not made: gaps.json needs a handout gap for it");
    if (h?.how === "module") {
      // the module's own picture, as a prepared paper the DM hands over (handouts README, "The books' own handouts")
      const b = handoutsBook.get(h.book);
      if (!b) c(`book: "${h.book}" is no handout in handouts/book-handouts.json`);
      else if (isModule && b.module !== pk.module) c(`book: "${h.book}" is another module's handout (${b.module})`);
      if (!isStr(h.paper) || !ID.test(h.paper)) c("paper: the prepared paper's id, handouts/<paper>.json");
      else {
        const pf = tryJson(path.join(papers, `${h.paper}.json`));
        if (!pf) c(`paper handouts/${h.paper}.json is not there`);
        else {
          if (pf.book !== h.book) c(`paper handouts/${h.paper}.json does not give "${h.book}" ("book")`);
          if (pf.for !== undefined || pf.holder !== undefined) c(`paper handouts/${h.paper}.json is prepared: no "for" or "holder" (the DM hands it over in play)`);
        }
      }
    }
  }

  // scenes
  const sceneIds = new Map();
  const sceneRanges = [];
  for (const s of p.scenes) {
    const c = err(s.path);
    const { head, body } = parseHead(s.text);
    if (!head) { c("no head (--- scene, part, place, book, map, mood ---)"); continue; }
    for (const k of SCENE_KEYS) if (!isStr(head[k])) c(`head has no ${k}`);
    if (isModule && !/^.+ > .+$/.test(head.journal ?? "")) c('a module\'s scene notes name its journal and page: journal: <Journal> > <Page>');
    if (isModule && /^.+ > .+$/.test(head.journal ?? "") && find?.pageNames) {
      if (!find.pageNames.some((x) => `${x.journal} > ${x.name}` === head.journal.trim())) c(`journal "${head.journal}" is no journal page of the text find.py read`);
    }
    if (head.scene) {
      if (!ID.test(head.scene)) c("scene id is lower-case words with hyphens");
      if (sceneIds.has(head.scene)) c(`scene id "${head.scene}" is also ${sceneIds.get(head.scene)}`);
      sceneIds.set(head.scene, s.path);
    }
    const n = Number(head.part);
    const pf = parts.find((x) => x.n === n);
    if (!partNos.has(n)) c(`part ${head.part} is not one of pack.json's parts`);
    else if (!pf?.loaded) c(`part ${n} is not loaded: a scene comes with its part's load`);
    else {
      const ptxt = p.parts.find((f) => f.path === pf?.file)?.text ?? "";
      if (!ptxt.includes(s.path)) c(`its part's file ${pf.file} does not name it (${s.path})`);
    }
    const ref = parseBookRef(head.book);
    if (!ref) c('book is "<text file>, lines a-b, pages p-q"');
    else {
      if (ref.file !== src.file) c(`book file ${ref.file} is not the pack's source ${src.file}`);
      if (!inBook(ref.lines)) c(`book lines ${ref.lines.join("-")} are not inside the book (1-${src.lines})`);
      if (!pageOk(ref.pages[0]) || !pageOk(ref.pages[1]) || ref.pages[0] > ref.pages[1]) c(`book pages ${ref.pages.join("-")} are not inside the book (1-${src.pages})`);
      if (long && Array.isArray(pf?.lines) && (ref.lines[0] < pf.lines[0] || ref.lines[1] > pf.lines[1])) c(`book lines ${ref.lines.join("-")} are not inside part ${n}'s (${pf.lines.join("-")})`);
      sceneRanges.push(ref.lines);
    }
    const map = String(head.map ?? "");
    if (!/^(ready \S+|made|built|book scene ".+"|words only)$/.test(map)) c('map is ready <catalogue id> | made | built | book scene "<name>" | words only');
    const rid = /^ready (\S+)$/.exec(map)?.[1];
    if (rid && !catalogue.has(rid)) c(`map ${rid} is not in map-catalogue.json`);
    if (!/^words only$/.test(map) && (head.place ?? "none") === "none") c("a scene with a map is prepared under a place name");
    if (/^(ready|made|built)/.test(map) && !(p.maps ?? []).some((m) => m.scene === head.scene && m.place === head.place)) c(`maps.json has no entry for this scene under "${head.place}"`);
    if (head.mood && !moods.has(head.mood)) c(`mood "${head.mood}" is not in soundscape-moods.json`);
    if (changed(s.path)) continue;
    if (bytes(s.text) > LIMITS.scene) c(`${bytes(s.text)} bytes, over ${LIMITS.scene}`);
    const secs = sections(body);
    const heads = secs.map((x) => x.heading);
    if (heads.join("|") !== SCENE_HEADINGS.join("|")) c(`headings are, in order: ${SCENE_HEADINGS.join("; ")}`);
    const sec = Object.fromEntries(secs.map((x) => [x.heading, x.text]));
    for (const line of (sec["Who is here at the start"] ?? "").split("\n").filter((l) => /^\s*-/.test(l))) {
      const first = /^\s*-\s*`([^`]+)`/.exec(line)?.[1];
      if (!first || !castOrCard.has(first)) c(`"Who is here" line does not start with a cast name or card slug in backticks: ${line.trim().slice(0, 60)}`);
    }
    const put = /```json\s*\n([\s\S]*?)\n```/.exec(sec["Put them in"] ?? "")?.[1];
    if (!put) { if (!/^none\.?$/i.test((sec["Put them in"] ?? "").trim())) c('"Put them in" holds one ```json cast call, or "None."'); }
    else {
      let call = null;
      try { call = JSON.parse(put); } catch (x) { c(`"Put them in" is not JSON: ${x.message}`); }
      if (call) {
        if (call.action !== "cast" || !Array.isArray(call.who)) c('"Put them in" is { "action": "cast", "who": [...] }');
        for (const w of call.who ?? []) {
          if (!actorNames.has(w?.name)) c(`"Put them in" names "${w?.name}", which is no sheet in cast.json (actorName)`);
          if (w?.card && !slugs.has(w.card)) c(`"Put them in" ties card "${w.card}", which is no card in cast.json`);
          if (w?.hidden === false && !w?.as && !w?.label && !w?.known) c(`"Put them in": "${w?.name}" shows in view under its sheet name: give it as or label (a stranger by looks)`);
        }
      }
    }
    for (const id of ticks(sec["What can be found"])) if (!clueIds.has(id)) c(`"What can be found" names clue \`${id}\`, which clues.json does not have`);
    for (const id of ticks(sec["Gaps here"])) if (!gapIds.has(id)) c(`"Gaps here" names gap \`${id}\`, which gaps.json does not have`);
    for (const id of ticks(sec["Handouts"])) if (!handoutIds.has(id)) c(`"Handouts" names \`${id}\`, which handouts.json does not have`);
  }
  // every clue is somewhere the party can find it
  const found = new Set(p.scenes.flatMap((s) => ticks(sections(parseHead(s.text).body).find((x) => x.heading === "What can be found")?.text)));
  for (const id of clueIds) if (!found.has(id)) err("clues.json")(`clue ${id} is in no scene's "What can be found"`);
  for (const [i, h] of (p.handouts ?? []).entries()) if (h?.scene && !sceneIds.has(h.scene)) err(`handouts.json ${h.id ?? i}`)(`scene ${h.scene} is not a scene`);
  for (const [i, g] of (p.gaps ?? []).entries()) for (const w of g?.where ?? []) {
    if (!sceneIds.has(w) && !castNames.has(w) && !handoutIds.has(w)) err(`gaps.json ${g.id ?? i}`)(`where "${w}" is no scene, cast name or handout`);
  }

  // maps
  for (const [i, m] of (p.maps ?? []).entries()) {
    const c = err(`maps.json [${i}]${m?.scene ? ` ${m.scene}` : ""}`);
    if (!sceneIds.has(m?.scene)) c("scene is not a scene");
    if (!MAP_CHOICES.includes(m?.choice)) c(`choice is one of ${MAP_CHOICES.join(", ")}`);
    if (!Array.isArray(m?.needs)) c("needs: the features the scene's events use");
    if (!isStr(m?.why)) c("why: the reason for the choice");
    if (m?.choice === "ready" && !catalogue.has(m.catalogue)) c(`catalogue ${m.catalogue} is not in map-catalogue.json`);
    if (m?.choice === "book scene") {
      // the module's own scene, used as it is, where it is: no call prepares it and no change file moves it (Build 2)
      if (!isModule) c('"book scene" is a module\'s own scene: a module pack only');
      if (!WORLD_ID.test(m.book?.id ?? "") || !isStr(m.book?.name)) c("book: the module's scene in the world, { id (from the module's link), name }");
      if (m.place !== m.book?.name) c(`place is the module scene's own name "${m.book?.name}"`);
      if ((p.prepare ?? []).some((x) => x.place === m.place || x.call?.place === m.place)) c(`prepare-maps.json has a call for "${m.place}": a module's own scene is never prepared, moved or changed`);
      const sc = p.scenes.find((s) => parseHead(s.text).head?.scene === m.scene);
      const hm = /^book scene "(.+)"$/.exec(parseHead(sc?.text).head?.map ?? "")?.[1];
      if (sc && hm !== m.book?.name) c(`its scene's map line is book scene "${m.book?.name}"`);
    }
    if (["ready", "make", "build"].includes(m?.choice)) {
      if (!isStr(m.place)) c("a prepared map has a place name");
      const call = (p.prepare ?? []).find((x) => x.place === m.place)?.call;
      if (!call) c(`prepare-maps.json has no call for "${m.place}"`);
      else {
        if (call.go !== false) c(`prepare-maps.json "${m.place}": go is false (prepared quietly)`);
        if (call.place !== m.place) c(`prepare-maps.json "${m.place}": the call's place is "${call.place}"`);
        if (m.choice === "ready" && (call.action !== "open" || call.map !== m.catalogue)) c(`prepare-maps.json "${m.place}": a ready map is opened from ${m.catalogue}`);
        if (m.choice !== "ready" && call.action !== m.choice) c(`prepare-maps.json "${m.place}": the call is "${m.choice}"`);
      }
    }
  }

  // the quiz and the report
  if (p.quiz) {
    const q = p.quiz.questions ?? [];
    if (q.length !== 20) err("quiz.json")(`${q.length} questions, not 20`);
    for (const m of p.quiz.marks ?? []) if (!["right", "wrong", "missing", "invented"].includes(m.mark)) err("quiz.json")(`mark "${m.mark}" is right, wrong, missing or invented`);
  }
  if (p.report) {
    const fresh = countPack(p);
    const played = Object.keys(sealed ?? {}).filter((rel) => rel !== "report.json" && changed(rel));
    if (JSON.stringify(p.report.counts) === JSON.stringify(fresh)) { /* as loaded */ }
    else if (played.length) warnings.push(`report.json: its counts are the load's; ${played.length} file(s) changed in play since`);
    else err("report.json")("its counts are not a fresh count of the pack: run node tools/adventure/report.mjs <pack> --write");
  } else warnings.push("report.json: not written yet (report.mjs --write)");

  // nothing names a player character
  if (pcs.length) {
    const rx = new RegExp(`\\b(${pcs.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "i");
    const texts = [["outline.md", p.outline], ...p.parts.map((f) => [f.path, f.text]), ...p.scenes.map((f) => [f.path, f.text]),
      ...Object.entries(p.cards).map(([s, t]) => [`npcs/${s}.md`, t]),
      ...Object.entries(PACK_JSON).filter(([k]) => k !== "report").map(([k, f]) => [f, JSON.stringify(p[k] ?? null)])];
    for (const [where, t] of texts) {
      if (!t || changed(where)) continue;
      const m = rx.exec(t);
      if (m) err(where)(`names a player character ("${m[1]}"): a pack is about the adventure, never the party`);
    }
  }

  // the copy check, where the book text is
  if (book !== null) {
    const grams = bookGrams(book);
    const texts = [["outline.md", p.outline], ...p.parts.map((f) => [f.path, f.text]), ...p.scenes.map((f) => [f.path, parseHead(f.text).body]),
      ...Object.entries(p.cards).map(([s, t]) => [`npcs/${s}.md`, t])];
    for (const [where, t] of texts) for (const run of sharedRuns(lessSlug(t, pk.slug), grams)) err(where)(`shares a run of words with the book: "${run.slice(0, 70)}"`);
    for (const k of ["cast", "clues", "clocks", "maps", "handouts", "gaps", "quiz"]) {
      for (const [at, s] of strings(p[k], k)) {
        if (/\.(printed|name|n|id)$/.test(at) || /\.(from|world|book)\./.test(at)) continue;      // names of game items and people are data
        for (const run of sharedRuns(lessSlug(s, pk.slug), grams)) err(`${k}.json`)(`${at} shares a run of words with the book: "${run.slice(0, 70)}"`);
      }
    }
  }

  // the checklist: what find.py found is in the pack or set aside with why
  if (find) {
    if (find.sha256 !== src.sha256) err("pack.json")("source.sha256 is not the hash of the text find.py read");
    const notUsed = (kind, line) => (pk.notUsed ?? []).some((n) => n.kind === kind && n.line === line);
    const inScenes = (line) => sceneRanges.some(([a, b]) => a <= line && line <= b);
    for (const b of find.blocks ?? []) {
      if (!cast.some((r) => r.block && r.block.lines[0] <= b.line && b.line <= r.block.lines[1]) && !notUsed("block", b.line))
        err("checklist")(`the stat block at line ${b.line} is in no cast record and not in notUsed`);
    }
    for (const t of find.tests ?? []) if (!inScenes(t.line) && !notUsed("test", t.line)) err("checklist")(`the test at line ${t.line} is in no scene's book lines and not in notUsed`);
    // a module's text (Build 2): every actor it links is in the cast or set aside, every scene it links is a map
    // choice or set aside, and every link to a module Dustin does not own is a gap or set aside
    const castIds = new Set(cast.map((r) => r.actor?.world?.id).filter(Boolean));
    const sceneIdsUsed = new Set((p.maps ?? []).map((m) => m.book?.id).filter(Boolean));
    for (const l of find.links ?? []) {
      if (l.kind === "actor" && !castIds.has(l.id) && !notUsed("actor", l.line))
        err("checklist")(`the module actor linked at line ${l.line} (${l.id}) is in no cast record (actor.world.id) and not in notUsed`);
      // the module's own compendium entry of an actor (Compendium.<module>.actors.<id>): a cast record that names it
      if (l.kind === "compendium" && l.own && /\.actors$/.test(l.pack ?? "") && !notUsed("actor", l.line)
        && !cast.some((r) => r.actor?.from?.pack === l.pack && [r.name, r.actor?.from?.name, r.actor?.world?.name].includes(l.label)))
        err("checklist")(`the module's compendium actor linked at line ${l.line} ("${l.label}") is in no cast record (actor.from) and not in notUsed`);
      if (l.kind === "scene" && !sceneIdsUsed.has(l.id) && !notUsed("map", l.line))
        err("checklist")(`the module scene linked at line ${l.line} (${l.id}) is no map choice (maps.json book.id) and not in notUsed`);
      if (l.kind === "compendium" && !l.own && !owned.has(l.module) && !notUsed("link", l.line)
        && !(p.gaps ?? []).some((g) => (g.kind === "book" || g.kind === "adventure") && (g.links ?? []).includes(l.line)))
        err("checklist")(`the link at line ${l.line} to ${l.module}, a module Dustin does not own, is in no book or adventure gap ("links") and not in notUsed`);
    }
    for (const m of (find.mentions ?? []).filter((x) => x.kind === "handout")) {
      const inH = (p.handouts ?? []).some((h) => Array.isArray(h.lines) && h.lines[0] - 3 <= m.line && m.line <= h.lines[1] + 3);
      if (!inH && !notUsed("handout", m.line)) err("checklist")(`the handout at line ${m.line} is in no handouts.json entry and not in notUsed`);
    }
  }
  return { errors, warnings };
}

export function lintDir(dir, opts = {}) {
  return lintPack(readPack(dir, { npcs: opts.npcs ?? NPCS }), opts);
}

export function allPacks(root = ADVENTURES) {
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(path.join(root, d.name, "pack.json")))
    .map((d) => path.join(root, d.name));
}

async function main(argv) {
  const { pos, opt } = cli(argv.slice(2), ["book", "find"]);
  const dirs = opt.all ? allPacks() : [packDir(pos[0])];
  const pcs = pcNames();
  let bad = 0;
  for (const dir of dirs) {
    const book = opt.book ? readFileSync(opt.book, "utf8") : null;
    const find = opt.find ? JSON.parse(readFileSync(opt.find, "utf8")) : null;
    const { errors, warnings } = lintDir(dir, { pcs, book, find });
    for (const w of warnings) console.log(`warning  ${path.basename(dir)}: ${w}`);
    for (const x of errors) console.log(`FAULT    ${path.basename(dir)}: ${x}`);
    console.log(`${errors.length ? "FAIL" : "ok  "}     ${path.basename(dir)}: ${errors.length} faults${book ? ", copy check run" : ""}${find ? ", checklist run" : ""}`);
    if (errors.length) bad++;
  }
  if (!dirs.length) console.log("no packs in dm-kit/adventures/");
  return bad ? 1 : 0;
}

if (runAsMain(import.meta.url)) {
  main(process.argv).then((c) => process.exit(c), (e) => { console.error(e.message); process.exit(2); });
}
