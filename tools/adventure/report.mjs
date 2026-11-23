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
// "mismatch"; "not run"). GENERIC: it never names a person, place or event of the adventure.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { cli, fileHash, packDir, parseHead, readPack, sealList } from "./pack.mjs";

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
    sheets: cast.filter((r) => r.actor).length,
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
  };
}

const plural = (n, [one, many]) => `${n} ${n === 1 ? one : many}`;

// The one reply per load (section 5): counts and gaps by kind, a missing book's title, never a story name.
export function replyText(counts, { numbers = "not run", titles = [] } = {}) {
  const c = counts;
  const m = c.maps;
  const mapBits = [m.ready && `${m.ready} ready`, m.made && `${m.made} made`, m.built && `${m.built} built`, m.book && `${m.book} the module's own`,
    m.words && `${m.words} played in words`].filter(Boolean).join(", ") || "none";
  const lines = [
    `Loaded: ${c.title}, part ${c.parts.loaded} of ${c.parts.of}.`,
    `Scenes ${c.scenes}. People with a card ${c.cards}. Stat blocks ${c.statBlocks}, on ${c.sheets} sheets for ${c.creatures} creatures. ` +
      `Maps: ${mapBits}. Handouts ${c.handouts}. Clocks ${c.clocks}. Conclusions ${c.conclusions}, with ${c.routes} routes (${c.routesOurs} ours).`,
    `Checks: ${numbers === "matched" ? "every number on every sheet matches the book" : numbers === "mismatch" ? "some sheet numbers do not match the book yet" : "the sheets are not in Foundry yet"}. ` +
      (c.quiz ? `Quiz ${c.quiz.right} of ${c.quiz.of}, ${c.quiz.invented ? `${c.quiz.invented} invented` : "nothing invented"}.` : "Quiz not taken yet."),
  ];
  const kinds = Object.entries(c.gaps);
  const gapText = kinds.length ? kinds.map(([k, n]) => plural(n, GAP_KINDS[k] ?? [`gap (${k})`, `gaps (${k})`])).join(", ") : "none";
  lines.push(`Gaps: ${gapText}${titles.length ? ` (${titles.join(", ")})` : ""}. ${c.needsDustin ? `${c.needsDustin} ${c.needsDustin === 1 ? "needs" : "need"} your answer.` : "Nothing needs you."}`);
  return lines.join("\n");
}

export function seal(p, { npcs } = {}) {
  const { own, cards } = sealList(p);
  const files = {};
  for (const rel of [...own, ...cards]) files[rel] = fileHash(p, rel, { npcs });
  return files;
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
  const pack = { ...fresh.pack, files: seal(fresh, { npcs }) };
  writeFileSync(path.join(dir, "pack.json"), JSON.stringify(pack, null, 1) + "\n");
  return { report, pack };
}

async function main(argv) {
  const { pos, opt } = cli(argv.slice(2), ["numbers"]);
  const dir = packDir(pos[0]);
  if (opt.write) {
    const { report, pack } = writeReport(dir, { numbers: opt.numbers });
    console.log(`wrote report.json and sealed ${Object.keys(pack.files).length} files in pack.json`);
    console.log(replyText(report.counts, { numbers: report.checks.numbers, titles: report.gapTitles }));
    return 0;
  }
  const p = readPack(dir);
  const numbers = opt.numbers ?? p.report?.checks?.numbers ?? "not run";
  if (!NUMBERS.includes(numbers)) throw new Error('--numbers is "matched", "mismatch" or "not run"');
  console.log(replyText(countPack(p), { numbers, titles: gapTitles(p) }));
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv).then((c) => process.exit(c), (e) => { console.error(e.message); process.exit(2); });
}
