// Match an adventure pack's cast against the owned compendia (adventure loader Build 1; brief
// project-files/briefs/adventure-loader.md, section 2 "Making a pack", step 3).
//
//   node tools/adventure/match.mjs <pack folder or slug> --find <find.py output> [--index <file>] [--part n] [--write]
//
// --part n (a long book's next part, Build 3): only the records of that part ("part": n, or none for the first part);
// the others pass through untouched, since the find.py output read only that part's lines.
// For each cast record with a stat block, it fills `actor` from the block find.py read: the base entry's pack, the
// twelve numbers, and each printed trait, skill, talent, spell and trapping looked up by exact name in
// tools/adventure/compendium-index.json (names, types and pack ids; a PC step writes it) with the bestiaries' own
// numbers from compendium-details.json (staged from the PC, never committed). A record the load
// thread marked `"how": "unchanged"` (the book takes the block whole from a bestiary) is checked against that entry's
// own numbers; if they differ it becomes a book block on that entry. An item not found has `"from": null` and is a
// gap (a trapping not found is made as a plain trapping instead, as World CLI's trial showed is safe).
// Without --write it only prints what it would do (counts and names of game items, never book text).
// GENERIC: it knows no adventure, book or creature.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { runAsMain } from "../run-as-main.mjs";
import { ALIASES_FILE, DETAILS_FILE, INDEX_FILE, KEYS, KIND_OF_LIST, LIST_TYPES, baseName, chosenPart, cli, finalName, fold, isBlankGroup, loadIndex, lookup, packDir, partOf, pick, readJson, tryJson } from "./pack.mjs";

// coin alone: "20 shillings", "1d10 Silver Shillings", "2 GC 17 shillings and 45d"
const COIN = "(?:\\d+(?:d\\d+)?\\s*)?(?:gold crowns?|silver shillings?|shillings?|brass pennies|pennies|gc|ss|bp|(?<=\\d)d)";
const SKIP_TRAPPING = new RegExp(`^${COIN}(?:(?:\\s*,\\s*|\\s+and\\s+|\\s+)${COIN})*$`, "i");

function singular(s) {
  if (/ies$/i.test(s)) return s.replace(/ies$/i, "y");
  if (/(?:ss|us)$/i.test(s)) return s;
  return s.replace(/s$/i, "");
}

// The names to try for one printed item, best first. A specialisation the Core has no entry of its own for is made
// from its blank grouped entry ("Lore (Reikland)" from "Lore ()", as the Core writes it, sometimes "( )").
function candidates(kind, it, aliases) {
  const out = [];
  const add = (n) => { if (n && !out.includes(n)) out.push(n); };
  if (kind === "skill" || kind === "talent") {
    if (it.spec) { add(`${it.name} (${it.spec})`); add(`${it.name} ()`); add(`${it.name} ( )`); }
    add(it.name);
    if (!it.spec && kind === "skill") { add(`${it.name} ()`); add(`${it.name} ( )`); }   // a grouped skill printed bare ("Sail 51")
  } else if (kind === "trait") {
    add(it.name);
    if (it.spec) add(`${it.name} (${it.spec})`);
  } else if (kind === "trapping") {
    add(it.name);
    if (it.spec) { add(`${it.name} (${it.spec})`); add(`${it.name}, ${it.spec}`); }     // the Core's "Rope, 10 yards"
    add(singular(it.name));
    const head = it.name.split(/\s+(?:with|and|of)\s+/i)[0];
    add(head); add(singular(head));
  } else add(it.name);
  for (const n of [...out]) if (aliases[n]) add(aliases[n]);
  return out;
}

// A trait the compendia keep under one placeholder name ("Ranged (Range)", "Horns (Feature)"): the only trait entry
// named "<name> (...)", or null when there are none or several.
function placeholderOf(index, name, types) {
  const names = new Set();
  for (const p of Object.values(index.packs ?? {})) {
    if (p.type !== "Item") continue;
    for (const e of p.entries ?? []) if ((!types || types.includes(e.t)) && e.n !== name && baseName(e.n) === name) names.add(e.n);
  }
  return names.size === 1 ? [...names][0] : null;
}

// One printed item -> its record in the cast (`from` null when no owned entry has that name).
export function matchItem(index, list, it, { aliases = {}, prefer = [] } = {}) {
  const kind = KIND_OF_LIST[list] ?? list;
  const rec = { kind, printed: it.printed ?? it.name };
  let name = it.name, qty = null;
  if (kind === "trapping") {
    const q = /^(\d+)\s+(.+)$/.exec(it.printed ?? it.name);
    if (q) { qty = Number(q[1]); name = it.name && it.name !== it.printed ? it.name : q[2]; }      // a name given apart stays
  }
  const item = { ...it, name };
  const types = LIST_TYPES[list] ?? null;
  const names = candidates(kind, item, aliases);
  if (kind === "trait") { const ph = placeholderOf(index, item.name, types); if (ph) names.push(ph); }
  for (const n of names) {
    const hit = pick(lookup(index, n, { types }), { prefer });
    if (hit) {
      // a blank grouped entry or a trait's placeholder: the item keeps its printed name, the entry is only its source
      rec.name = isBlankGroup(hit.name) || (kind === "trait" && baseName(hit.name) === item.name && hit.name !== item.name) ? item.name : hit.name;
      // a thing of its own kind keeps its printed name too ("Amulet of the Toll" from the Core's Amulet)
      if (kind === "trapping" && fold(item.name).startsWith(`${fold(hit.name)} of `)) rec.name = item.name;
      rec.from = { pack: hit.pack, name: hit.name };
      rec.type = hit.entry.t;
      if (n !== item.name && aliases[item.name] === n) rec.alias = `${item.name} is a ${n} (tools/adventure/aliases.json)`;
      if (hit.note) rec.note = hit.note;
      if (hit.entry.ask) rec.asks = true;
      if (hit.entry.e) rec.effects = hit.entry.e;
      if (hit.entry.mods) rec.mods = hit.entry.mods;
      if (hit.entry.c) rec.characteristic = hit.entry.c;
      break;
    }
  }
  // A trait a creature has a number of, which the Core keeps under "# <name>" ("# Tentacles"): on the sheet it is
  // named with the printed count in front, as the bestiaries name theirs ("2 Tentacles").
  let count = null;
  if (!rec.from && kind === "trait") {
    const hit = pick(lookup(index, `# ${item.name}`, { types }), { prefer });
    if (hit) {
      count = /^(\d+)\s*[x×]?\s+/i.exec(it.printed ?? "")?.[1] ?? null;
      rec.name = count ? `${count} ${item.name}` : item.name;
      rec.from = { pack: hit.pack, name: hit.name };
      rec.type = hit.entry.t;
      if (count) rec.count = Number(count);
      if (hit.note) rec.note = hit.note;
      if (hit.entry.ask) rec.asks = true;
      if (hit.entry.e) rec.effects = hit.entry.e;
    }
  }
  if (!rec.from) { rec.name = item.name; rec.from = null; }
  // what goes on the sheet with it
  if (kind === "skill") {
    if (it.value !== undefined) rec.total = Number(it.value);
    if (rec.from && rec.from.name !== `${it.name}${it.spec ? ` (${it.spec})` : ""}` && it.spec) rec.spec = it.spec;
  } else if (kind === "talent") {
    if (it.value !== undefined) rec.times = Number(it.value);
    if (it.spec && rec.from && rec.from.name !== `${it.name} (${it.spec})`) rec.spec = it.spec;
  } else if (kind === "trait") {
    const v = it.value ?? it.spec;
    if (v !== undefined) rec.spec = String(v);
    if (it.value !== undefined && it.spec && String(it.spec) !== count) rec.label = it.spec;   // "Weapon (Claws) +8": what it is
    if (rec.label && it.range) rec.range = it.range;
  } else if (kind === "trapping") {
    if (qty) rec.qty = qty;
    if (!rec.from) { rec.make = "trapping"; rec.why = "no owned entry by that name: a plain trapping of that name, as printed"; }
  }
  return rec;
}

// The block's lists with a record's extra items after them (each marked, so the sheet's record says where it came from).
export function mergeLists(block = {}, extra = {}) {
  const out = Object.fromEntries(Object.entries(block ?? {}).map(([k, v]) => [k, [...v]]));
  for (const [k, v] of Object.entries(extra ?? {})) out[k] = [...(out[k] ?? []), ...v.map((it) => ({ ...it, outside: true }))];
  return out;
}

// A printed item the block itself has wrong or that is no item ("extra.instead": each with why): what it is read as,
// or nothing (then it stays in the record as skipped, with the reason). "printed" may be cut short with "..." (a
// sentence of the book's is never copied into a pack), or "*" for a whole list the book writes as sentences.
// -> the lists, and what was not there to read. What an item is read as goes to its own list; with no "as" one
// skipped record keeps the reason.
export function readInstead(lists, extra) {
  const out = Object.fromEntries(Object.entries(lists).map(([k, v]) => [k, [...v]])), missing = [];
  for (const x of extra?.instead ?? []) {
    const whole = x.printed === "*";                                                                 // the whole list
    const is = (s) => whole || (x.printed.endsWith("...") ? s.startsWith(x.printed.slice(0, -3)) : s === x.printed);
    const at = (out[x.list] ?? []).findIndex((it) => is(it.printed ?? it.name) && !it.skip);
    if (at < 0) { missing.push(`${x.list} ${x.printed}`); continue; }
    const here = [];
    for (const { list = x.list, ...it } of x.as ?? []) (list === x.list ? here : (out[list] ??= [])).push({ ...it, outside: true });
    out[x.list].splice(whole ? 0 : at, whole ? out[x.list].length : 1, ...(x.as?.length ? here : [{ printed: x.printed, name: x.printed, skip: x.why }]));
  }
  return { lists: out, missing };
}

const blockAt = (find, lines) => (find?.blocks ?? []).find((b) => lines && b.line >= lines[0] && b.line <= lines[1]) ?? null;

// The whole cast: returns { cast, report } and never touches a record that has no block or a stand-in, or (with
// only: { part, pack }) a record of another part.
export function matchCast(cast, find, index, { title, aliases = {}, prefer = [], only = null } = {}) {
  const report = { matched: 0, unchanged: 0, toBook: 0, items: 0, found: 0, plain: 0, gaps: [], after: [], problems: [] };
  const out = cast.map((r0) => {
    const r = JSON.parse(JSON.stringify(r0));
    if (!r.block || !r.actor || r.actor.how === "stand-in") return r;
    if (only && partOf(r, only.pack) !== only.part) return r;
    const blk = blockAt(find, r.block.lines);
    if (!blk) { report.problems.push(`${r.name}: no stat block found at lines ${r.block.lines.join("-")}`); return r; }
    if (!blk.numbers) { report.problems.push(`${r.name}: the block at line ${blk.line} has no row of twelve numbers`); return r; }
    // the book's own words for this one creature outside its block: a list line the finder could not read (the other
    // column ran into it), or the prose that sets one of several creatures sharing a block apart ("this one has
    // Movement 6 and a Bite +6"). Its items join the block's lists and its numbers stand over the block's.
    const extra = r.extra ?? null;
    if (blk.after) report.after.push({ cast: r.name, line: blk.line, words: blk.after });
    const { lists, missing } = readInstead(mergeLists(blk.lists, extra?.lists), extra);
    for (const m of missing) report.problems.push(`${r.name}: extra.instead names "${m}", which the block at line ${blk.line} does not have`);
    if (!Object.keys(lists).length) report.problems.push(`${r.name}: find.py read no lists under the block at line ${blk.line} (they may run on in the other column): add its skills, traits, talents and trappings to the record's "extra" with the lines they are on`);
    report.matched++;
    r.actorName ??= title ? `${r.name} (${title})` : r.name;
    const numbers = { ...(r.actor.numbers ?? blk.numbers), ...(extra?.numbers ?? {}) };
    const baseRef = r.actor.how === "unchanged" ? r.actor.from : r.actor.base;
    const baseHit = baseRef ? pick(lookup(index, baseRef.name, { doc: "Actor" }).filter((h) => !baseRef.pack || h.pack === baseRef.pack), { prefer }) : null;
    if (!baseHit) {
      report.problems.push(`${r.name}: no owned actor named "${baseRef?.name}" to build on`);
      return r;
    }
    const base = { pack: baseHit.pack, name: baseHit.name };
    if (r.actor.how === "unchanged") {
      const e = baseHit.entry;
      const theirs = e.ch ? { m: e.m, ...e.ch, w: e.w } : null;
      const same = theirs && KEYS.every((k) => numbers[k] === null || theirs[k] === numbers[k]);
      if (same) { r.actor = { how: "unchanged", from: base, numbers: Object.fromEntries(KEYS.map((k) => [k, numbers[k] ?? null])) }; report.unchanged++; return r; }
      report.toBook++;
      r.actor = { how: "book block", base, note: theirs ? `the book's numbers differ from ${base.name}'s (${KEYS.filter((k) => theirs[k] !== numbers[k]).join(", ")})` : `${base.name} has no numbers in the index` };
    } else r.actor = { how: "book block", base };
    r.actor.numbers = Object.fromEntries(KEYS.map((k) => [k, numbers[k] ?? null]));
    const use = new Set((r.useOptional ?? []).map(fold));
    const items = [];
    const baseItems = baseHit.entry.items ?? [], claimed = new Set();
    // the base's own item a printed one is: the same name, or for a trait the one of its kind ("Weapon" for
    // "Weapon (Claws) +8", "Ranged (50)" for "Ranged +8 (50)"), each base item claimed once
    const onBaseOf = (rec) => {
      const fin = finalName(rec);
      const same = baseItems.find(([n, t]) => n === fin && (!rec.type || t === rec.type) && !claimed.has(n));
      if (same) return same[0];
      if (rec.kind !== "trait") return null;
      const kin = baseItems.filter(([n, t]) => t === "trait" && baseName(n) === baseName(rec.name) && !claimed.has(n));
      return kin.length === 1 ? kin[0][0] : null;
    };
    for (const [list, its] of Object.entries(lists)) {
      for (const it of its) {
        if (list === "optional" && !use.has(fold(it.name))) continue;
        if (it.skip) { items.push({ kind: KIND_OF_LIST[list] ?? list, printed: it.printed, from: null, skip: it.skip }); continue; }
        if (list === "trappings" && SKIP_TRAPPING.test(it.printed ?? it.name)) {
          items.push({ kind: "money", printed: it.printed, from: null, skip: "coin is no item on a sheet: it goes on the person's card" });
          continue;
        }
        const rec = matchItem(index, list === "optional" ? "traits" : list, it, { aliases, prefer });
        if (list === "optional") rec.optional = true;
        if (it.outside) rec.outside = extra.lines;
        const own = onBaseOf(rec);
        if (own) { rec.onBase = true; claimed.add(own); if (own !== finalName(rec)) rec.baseItem = own; }
        report.items++;
        if (rec.from) report.found++;
        else if (rec.make) report.plain++;
        else report.gaps.push({ cast: r.name, kind: rec.kind, item: rec.printed });
        items.push(rec);
      }
    }
    r.actor.items = items;
    return r;
  });
  return { cast: out, report };
}

async function main(argv) {
  const { pos, opt } = cli(argv.slice(2), ["find", "index", "details", "part"]);
  const dir = packDir(pos[0]);
  const findFile = opt.find;
  if (!findFile) throw new Error("--find <find.py output> is needed");
  const index = loadIndex(opt.index ?? INDEX_FILE, { details: opt.details ?? DETAILS_FILE, needDetails: true });
  const pack = readJson(path.join(dir, "pack.json"));
  const castFile = path.join(dir, "cast.json");
  const part = chosenPart(pack, opt.part, "its records");
  const only = part === null ? null : { part, pack };
  const { cast, report } = matchCast(readJson(castFile), readJson(findFile), index,
    { title: pack.title, aliases: tryJson(ALIASES_FILE)?.items ?? {}, prefer: pack.module ? [pack.module] : [], only });
  console.log(`matched ${report.matched} stat blocks (${report.unchanged} unchanged from a bestiary, ${report.toBook} differ from theirs); ` +
    `${report.items} items: ${report.found} found, ${report.plain} plain trappings, ${report.gaps.length} not in the owned compendia`);
  for (const g of report.gaps) console.log(`  gap: ${g.cast}: ${g.kind} "${g.item}"`);
  for (const a of report.after) console.log(`  read: ${a.cast} (block at line ${a.line}): words after its last item, none of them on the sheet: "${a.words}"`);
  for (const p of report.problems) console.log(`  PROBLEM: ${p}`);
  if (opt.write) { writeFileSync(castFile, JSON.stringify(cast, null, 1) + "\n"); console.log(`wrote ${castFile}`); }
  else console.log("(nothing written: --write writes cast.json)");
  return report.problems.length ? 1 : 0;
}

if (runAsMain(import.meta.url)) {
  main(process.argv).then((c) => process.exit(c), (e) => { console.error(e.message); process.exit(2); });
}
