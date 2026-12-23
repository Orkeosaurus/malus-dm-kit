// The branching timeline's pair lister (#45; brief project-files/briefs/branching-timeline.md, "Design" section 5,
// step 1): the pairs of records worth reading for a lean, by what they share. It judges nothing: a lean is written
// only from the source lines.
//   node tools/timeline/list-pairs.mjs --from <year> [--count] [file]
// One line a pair: event | what it might lean on | what they share | the event's sources | the other's sources. Ids and
// sources only, never an event's words (Dustin does not read the data: spoilers). --count prints the numbers alone.
// Looked at: every event from the year --from on (the year the campaign starts), and every event on the chain (it needs
// or ends something). Paired with: each earlier event within five years that shares a name, a pillar, a place or a
// region, and each pillar it names. Left out: what it strictly needs, at any distance, what it ends or leans on already, and
// the events of an adventure, which wait for the party. GENERIC: it knows no place, person or book.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { calendarOf } from "./lint.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const { fold, miles, placeIndex, windowOf } = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/world-engine.js")).href);

const sources = (e) => (e?.src ?? []).map((s) => `${s.book} ${s.ref}`);
const YEARS = 5;                                   // how far back a tie is looked for (brief, decision 7)
const links = (e) => [...(e.needs ?? []), ...(e.any ?? [])];

export function pairs(data, { from }) {
  const cal = calendarOf(data), places = placeIndex(data);
  // in the order they come by the books: by the window of their dates, then the books' own order
  const events = data.events.filter((e) => !e.adventure).map((e) => ({ e, win: windowOf(e.when, cal) }))
    .sort((a, b) => a.win[0] - b.win[0] || a.win[1] - b.win[1] || (a.e.order ?? 0) - (b.e.order ?? 0) || a.e.id.localeCompare(b.e.id)).map((x) => x.e);
  const byId = new Map(events.map((e) => [e.id, e]));
  const names = (e) => (e.names ?? []).map(fold);
  const pillarsOf = (e) => {
    const said = names(e);
    return data.pillars.filter((p) => [...links(e), ...(e.ends ?? [])].includes(p.id) || [p.name, ...(p.aliases ?? [])].some((n) => said.includes(fold(n)))).map((p) => p.id);
  };
  const placeOf = (e) => (e.where?.name && places.has(fold(e.where.name)) ? places.get(fold(e.where.name)).name : null);
  const regionsOf = (e) => {
    const at = placeOf(e) && places.get(fold(e.where.name)).at;
    return Object.entries(data.regions).filter(([name, r]) => e.where?.region === name || (at && miles(data, at, r.at) <= r.miles)).map(([name]) => name);
  };
  // everything an event strictly needs, through others too
  const needed = (id, got = new Set()) => {
    for (const n of links(byId.get(id) ?? {})) if (!got.has(n)) { got.add(n); needed(n, got); }
    return got;
  };
  const facts = new Map(events.map((e) => [e.id, { names: names(e), pillars: pillarsOf(e), place: placeOf(e), regions: regionsOf(e) }]));
  const meet = (a, b) => a.some((x) => b.includes(x));
  const out = [];
  for (const [i, e] of events.entries()) {
    if (!(e.when.y >= from || links(e).length || e.ends?.length || e.end)) continue;
    const mine = facts.get(e.id), skip = new Set([...needed(e.id), ...(e.ends ?? []), ...(e.leans ?? []).map((l) => l.on)]);
    for (const x of events.slice(0, i)) {
      if (skip.has(x.id) || (x.when.y2 ?? x.when.y) < e.when.y - YEARS) continue;
      const other = facts.get(x.id);
      const shares = [meet(mine.names, other.names) && "name", meet(mine.pillars, other.pillars) && "pillar",
        mine.place && mine.place === other.place ? "place" : meet(mine.regions, other.regions) && "region"].filter(Boolean);
      if (shares.length) out.push({ id: e.id, on: x.id, shares, src: sources(e), onSrc: sources(x) });
    }
    for (const p of mine.pillars) if (!skip.has(p)) out.push({ id: e.id, on: p, shares: ["pillar"], src: sources(e), onSrc: [] });
  }
  return out;
}
export const pairLine = (p) => [p.id, p.on, p.shares.join(", "), p.src.join("; "), p.onSrc.join("; ")].join(" | ");

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), at = args.indexOf("--from"), from = at < 0 ? NaN : Number(args.splice(at, 2)[1]);
  const count = args.includes("--count");
  if (!Number.isInteger(from)) {
    console.error("list-pairs needs --from <year>: the year the campaign starts.");
    process.exit(2);
  }
  const file = args.find((a) => !a.startsWith("--")) ?? path.join(ROOT, "dm-kit/foundry/timeline.json");
  const list = pairs(JSON.parse(readFileSync(file, "utf8")), { from });
  if (!count) for (const p of list) console.log(pairLine(p));
  const by = (k) => list.filter((p) => p.shares.includes(k)).length;
  console.log(`${list.length} pairs, ${new Set(list.map((p) => p.id)).size} events: ${["name", "pillar", "place", "region"].map((k) => `${k} ${by(k)}`).join(", ")}`);
}
