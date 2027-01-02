// The counts Dustin is told about a load, and the pack's seal (adventure loader Build 1; brief
// project-files/briefs/adventure-loader.md, section 2 step 9 and section 5).
//
//   node tools/adventure/report.mjs <pack folder or slug>                 print the reply (counts and gaps by kind only)
//   node tools/adventure/report.mjs <pack> --write [--numbers matched]    write report.json and seal pack.json's "files"
//
// report.json holds the counts and nothing else; lint.mjs checks it equals a fresh count. The seal is each file's
// SHA-256 as loaded, so a reload can tell a file nobody has touched from one the DM changed in play (section 4,
// "A reload never overwrites play"), and lint skips its content rules for a file changed in play.
// --numbers records the PC step's result for the sheets ("matched": every number on every sheet equals the book's;
// "mismatch"; "not run"). A long book (Build 3) also counts each loaded part (counts.byPart), and a later part's reply
// says what that part added before the pack's totals. The seal keeps the hash of every file pack.json "play" lists, and
// of any card that shows play, so the DM's work is never taken as a load's (next-part.mjs --begin records "play").
// GENERIC: it never names a person, place or event of the adventure.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { runAsMain } from "../run-as-main.mjs";
import { cardShowsPlay, cardSlug, cli, fileHash, isMarkdown, packDir, parseHead, partOf, readPack, sceneParts, sealList, sheetNameOf, writePack } from "./pack.mjs";

export const GAP_KINDS = {
  item: ["stat block item not in your modules", "stat block items not in your modules"],
  hand: ["sheet item that needs a hand in Foundry", "sheet items that need a hand in Foundry"],
  book: ["creature or rule from a book you don't own", "creatures or rules from books you don't own"],
  map: ["scene with no map that fits and none could be built", "scenes with no map that fits and none could be built"],
  handout: ["handout that could not be made", "handouts that could not be made"],
  adventure: ["part that leans on an adventure you don't own", "parts that lean on adventures you don't own"],
};

const mapKind = (m) => {
  const s = String(m ?? "").trim();
  if (/^ready\b/.test(s)) return "ready";
  if (/^made\b/.test(s)) return "made";
  if (/^built\b/.test(s)) return "built";
  if (/^book scene\b/.test(s)) return "book";
  return "words";
};

// A fresh count of the pack's files: what report.json must equal.
export function countPack(p) {
  const parts = p.pack?.parts ?? [];
  const cast = Array.isArray(p.cast) ? p.cast : [];
  const maps = { ready: 0, made: 0, built: 0, book: 0, words: 0 };
  for (const s of p.scenes) maps[mapKind(parseHead(s.text).head?.map)]++;
  const conclusions = p.clues?.conclusions ?? [];
  const routes = conclusions.flatMap((c) => (c.clues ?? []).flatMap((x) => x.routes ?? []));
  const gaps = Array.isArray(p.gaps) ? p.gaps : [];
  const byKind = {};
  for (const g of gaps) byKind[g.kind] = (byKind[g.kind] ?? 0) + 1;
  const marks = p.quiz?.marks ?? [];
  return {
    title: p.pack?.title ?? null,
    parts: { loaded: parts.filter((x) => x.loaded).length, of: parts.length },
    scenes: p.scenes.length,
    cards: cast.filter((r) => r.card).length,
    statBlocks: new Set(cast.filter((r) => r.block).map((r) => r.block.lines.join("-"))).size,
    sheets: sheetsOf(cast, p.pack),
    creatures: cast.filter((r) => r.actor).reduce((s, r) => s + Number(r.count ?? 1), 0),
    maps,
    handouts: Array.isArray(p.handouts) ? p.handouts.length : 0,
    clocks: Array.isArray(p.clocks) ? p.clocks.length : 0,
    conclusions: conclusions.length,
    routes: routes.length,
    routesOurs: routes.filter((r) => r.ours).length,
    gaps: byKind,
    needsDustin: gaps.filter((g) => g.kind === "book" && !g.settled).length,
    quiz: p.quiz ? { right: marks.filter((m) => m.mark === "right").length, of: (p.quiz.questions ?? []).length,
      invented: marks.filter((m) => m.mark === "invented").length } : null,
    // a long book (Build 3): what each loaded part holds, so a later part's reply says what it added
    ...(parts.length > 1 ? { byPart: partCounts(p) } : {}),
    // a module adventure (Build 2): its sheets are the module's own, in the world already, used as they are
    ...(p.pack?.kind === "module" ? { module: true, moduleSheets: cast.filter((r) => r.actor?.how === "module").length } : {}),
  };
}

// How many sheets these records stand on: several people may share one.
const sheetsOf = (cast, pack) => new Set(cast.filter((r) => r.actor).map((r) => sheetNameOf(r, pack?.title))).size;

// Per loaded part: its scenes, its cast with a card or a sheet, and its clocks (a record's part, else the first part).
function partCounts(p) {
  const out = {};
  const sp = sceneParts(p);
  for (const x of (p.pack?.parts ?? []).filter((y) => y.loaded).sort((a, b) => a.n - b.n)) {
    const mine = (p.cast ?? []).filter((r) => partOf(r, p.pack) === x.n);
    out[x.n] = { scenes: [...sp.values()].filter((n) => n === x.n).length, cards: mine.filter((r) => r.card).length,
      sheets: sheetsOf(mine, p.pack), clocks: (Array.isArray(p.clocks) ? p.clocks : []).filter((c) => partOf(c, p.pack) === x.n).length };
  }
  return out;
}

const plural = (n, [one, many]) => `${n} ${n === 1 ? one : many}`;

// The one reply per load (section 5): counts and gaps by kind, a missing book's title, never a story name.
export function replyText(counts, { numbers = "not run", titles = [] } = {}) {
  const c = counts;
  const m = c.maps;
  const mapBits = [m.ready && `${m.ready} ready`, m.made && `${m.made} made`, m.built && `${m.built} built`, m.book && `${m.book} the module's own`,
    m.words && `${m.words} played in words`].filter(Boolean).join(", ") || "none";
  const last = c.byPart ? Math.max(...Object.keys(c.byPart).map(Number)) : null;
  const added = last && last > 1 && c.byPart[last];
  const lines = [
    added ? `Loaded: ${c.title}, part ${last} of ${c.parts.of} (${c.parts.loaded} of ${c.parts.of} now loaded). ` +
      `This part: scenes ${added.scenes}, people with a card ${added.cards}, sheets ${added.sheets}, clocks ${added.clocks}.`
      : `Loaded: ${c.title}, part ${c.parts.loaded} of ${c.parts.of}.`,
    `${added ? "In all: s" : "S"}cenes ${c.scenes}. People with a card ${c.cards}. ` +
      (c.module ? `Sheets ${c.sheets} for ${c.creatures} creatures, ${c.moduleSheets} of them the module's own, used as they are${c.sheets > c.moduleSheets ? ` and ${c.sheets - c.moduleSheets} made from stat blocks` : ""}. `
        : `Stat blocks ${c.statBlocks}, on ${c.sheets} sheets for ${c.creatures} creatures. `) +
      `Maps: ${mapBits}. Handouts ${c.handouts}. Clocks ${c.clocks}. Conclusions ${c.conclusions}, with ${c.routes} routes (${c.routesOurs} ours).`,
    `Checks: ${c.module
      ? (numbers === "matched" ? "every module sheet and scene the pack uses is in the world under its own name, and nothing of the module was changed" : numbers === "mismatch" ? "some module sheets or scenes are not in the world as the pack names them yet" : "the module's sheets and scenes are not checked in Foundry yet")
      : (numbers === "matched" ? "every number on every sheet matches the book" : numbers === "mismatch" ? "some sheet numbers do not match the book yet" : "the sheets are not in Foundry yet")}. ` +
      (c.quiz ? `Quiz ${c.quiz.right} of ${c.quiz.of}, ${c.quiz.invented ? `${c.quiz.invented} invented` : "nothing invented"}.` : "Quiz not taken yet."),
  ];
  const kinds = Object.entries(c.gaps);
  const gapText = kinds.length ? kinds.map(([k, n]) => plural(n, GAP_KINDS[k] ?? [`gap (${k})`, `gaps (${k})`])).join(", ") : "none";
  lines.push(`Gaps: ${gapText}${titles.length ? ` (${titles.join(", ")})` : ""}. ${c.needsDustin ? `${c.needsDustin} ${c.needsDustin === 1 ? "needs" : "need"} your answer.` : "Nothing needs you."}`);
  return lines.join("\n");
}

// Each file's hash as loaded. A file the DM has changed in play (pack.json "play", recorded by next-part.mjs --begin
// before a later load edits anything, and any card that shows play) keeps the hash it was sealed with, so it stays
// the DM's: the lint keeps only its shape rules and no load rewrites it.
export function seal(p, { npcs } = {}) {
  const { own, cards } = sealList(p);
  const old = p.pack?.files ?? {};
  const play = new Set(p.pack?.play ?? []);
  for (const rel of cards) if (rel in old && cardShowsPlay(p.cards[cardSlug(rel)])) play.add(rel);
  const files = {};
  for (const rel of [...own, ...cards]) files[rel] = play.has(rel) && rel in old ? old[rel] : fileHash(p, rel, { npcs });
  return { files, play: [...play].filter((rel) => rel in files).sort() };
}

// Sealed markdown whose hash moved and that "play" does not list: the seal takes it as this load's own edit. Said
// aloud, because a DM's change taken that way would be read as the load's (next-part.mjs --begin or --play first).
export function retaken(p, { npcs } = {}) {
  const play = new Set(p.pack?.play ?? []);
  return Object.entries(p.pack?.files ?? {}).filter(([rel, h]) => isMarkdown(rel) && !play.has(rel) && h !== fileHash(p, rel, { npcs }))
    .map(([rel]) => rel).sort();
}

const NUMBERS = ["matched", "mismatch", "not run"];
const gapTitles = (p) => [...new Set((p.gaps ?? []).filter((g) => g.kind === "book" || g.kind === "adventure").map((g) => g.fills).filter(Boolean))];

// Writes report.json, then seals every file (report.json too) in pack.json's "files". Returns what it wrote.
export function writeReport(dir, { numbers, npcs } = {}) {
  const p = readPack(dir, npcs ? { npcs } : {});
  numbers ??= p.report?.checks?.numbers ?? "not run";
  if (!NUMBERS.includes(numbers)) throw new Error('--numbers is "matched", "mismatch" or "not run"');
  const report = { counts: countPack(p), checks: { numbers }, gapTitles: gapTitles(p) };
  writeFileSync(path.join(dir, "report.json"), JSON.stringify(report, null, 1) + "\n");
  const fresh = readPack(dir, npcs ? { npcs } : {});
  const again = retaken(fresh, { npcs });
  const edited = editedPlay(fresh, { npcs });
  const { files, play } = seal(fresh, { npcs });
  const { play: _old, playSeen: _seen, ...rest } = fresh.pack;
  const pack = { ...rest, ...(play.length ? { play } : {}), files };
  writePack(dir, pack);
  return { report, pack, retaken: again, edited };
}

// Play files whose hash moved since next-part.mjs --begin or --play took it (pack.json "playSeen"): they are the DM's
// and a load leaves them as they are, so one this load edited is said aloud (brief section 4).
export function editedPlay(p, { npcs } = {}) {
  return Object.entries(p.pack?.playSeen ?? {}).filter(([rel, h]) => fileHash(p, rel, { npcs }) !== h).map(([rel]) => rel).sort();
}

async function main(argv) {
  const { pos, opt } = cli(argv.slice(2), ["numbers"]);
  const dir = packDir(pos[0]);
  if (opt.write) {
    const { report, pack, retaken: again, edited } = writeReport(dir, { numbers: opt.numbers });
    console.log(`wrote report.json and sealed ${Object.keys(pack.files).length} files in pack.json` +
      (pack.play?.length ? `; ${pack.play.length} changed in play kept as the DM's` : ""));
    if (edited.length) console.log(`changed since next-part.mjs took them, though a load leaves play files as they are: ${edited.join(", ")} (put each back from git, unless the DM wrote it meanwhile)`);
    if (again.length) console.log(`sealed again as this load's own edits: ${again.join(", ")} (a file the DM changed in play belongs in pack.json "play": next-part.mjs --play records them before an edit)`);
    console.log(replyText(report.counts, { numbers: report.checks.numbers, titles: report.gapTitles }));
    return 0;
  }
  const p = readPack(dir);
  const numbers = opt.numbers ?? p.report?.checks?.numbers ?? "not run";
  if (!NUMBERS.includes(numbers)) throw new Error('--numbers is "matched", "mismatch" or "not run"');
  console.log(replyText(countPack(p), { numbers, titles: gapTitles(p) }));
  return 0;
}

if (runAsMain(import.meta.url)) {
  main(process.argv).then((c) => process.exit(c), (e) => { console.error(e.message); process.exit(2); });
}
