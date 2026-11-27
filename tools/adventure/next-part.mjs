// The next part of a long book (adventure loader Build 3; brief project-files/briefs/adventure-loader.md, section 8;
// the steps for a load thread: docs/agents/load-adventure.md, "Loading the next part").
//
//   node tools/adventure/next-part.mjs <pack folder or slug>        what the next part's load reads, must keep and must
//                                                                     mark (changes nothing)
//   node tools/adventure/next-part.mjs <pack> --begin [--thread "<thread title>"] [--date yyyy-mm-dd]
//                                                                     record what play has changed, then mark the next part
//                                                                     loaded: the first thing a next-part load does
//   node tools/adventure/next-part.mjs <pack> --play                 record what play has changed only (before any other
//                                                                     edit to a pack the party has played in)
//   --json                                                            the same as JSON
//
// "Play" is what the DM has changed since the last load sealed the pack: a card met or filled in, scene notes added
// to. --begin and --play write those files into pack.json "play" before the thread edits anything, so the seal
// (report.mjs --write) keeps them as the DM's and no load rewrites them (brief section 4, "A reload never overwrites
// play"). The printout also lists what the campaign log and the cards say about the adventure's people and places,
// which the new part's notes mark with "Play:" lines (section 8: the load changes nothing the book says).
// The printout is for the load thread alone: it may hold names from the story and the campaign log, so it is never
// sent to Dustin, put in project memory or in a commit message. GENERIC: it knows no adventure.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { NPCS, ROOT, cli, fold, loadedParts, nextPart, packDir, parseCard, parseHead, PLAY_SECTIONS, playFiles, readPack } from "./pack.mjs";

export const LOG_FILE = path.join(ROOT, "dm-kit", "campaign-log.md");
const MAX_LOG_LINES = 80;
const ticks = (text) => [...String(text ?? "").matchAll(/`([^`]+)`/g)].map((m) => m[1]);
const words = (s) => fold(s).replace(/[^a-z0-9]+/g, " ").trim();
const listOf = (v) => String(v ?? "").replace(/^\[|\]$/g, "").split(",").map((x) => x.trim().replace(/^["']|["']$/g, "")).filter(Boolean);

// The names play may use for the adventure's people and places: cast names, the cards' names and aliases, the places
// its scenes are prepared under. Two letters or fewer never count.
function namesOf(p) {
  const out = new Map();                        // folded name -> what it is
  const add = (n, what) => { const k = words(n); if (k.length > 2 && !out.has(k)) out.set(k, what); };
  for (const r of p.cast ?? []) add(r?.name, `cast "${r?.name}"`);
  for (const [s, text] of Object.entries(p.cards)) {
    if (!text) continue;
    const { head } = parseCard(text);
    add(head.name, `card ${s}`);
    for (const a of listOf(head.aliases)) add(a, `card ${s}`);
  }
  for (const sc of p.scenes) {
    const pl = parseHead(sc.text).head?.place;
    if (pl && words(pl) !== "none") add(pl, `place "${pl}"`);
  }
  return out;
}

// Lines of the campaign log that name one of them, as the DM wrote them (the log holds no book text).
export function logMentions(logText, names) {
  const out = [];
  const keys = [...names.keys()].sort((a, b) => b.length - a.length);
  String(logText ?? "").split("\n").forEach((line, i) => {
    const t = ` ${words(line)} `;
    const hit = keys.find((k) => t.includes(` ${k} `));
    if (hit) out.push({ line: i + 1, names: names.get(hit), text: line.trim().slice(0, 200) });
  });
  return out;
}

// What one of the pack's cards shows of play: met, its status, and which play sections hold something.
function cardPlay(text) {
  const { head, sections: sec } = parseCard(text);
  const filled = [...PLAY_SECTIONS, "notes from play (to file)"].filter((k) => (sec[k] ?? "").replace(/^[-\s]*<[^>]*>\s*$/gm, "").trim() !== "");
  return { met: String(head.met ?? "false").toLowerCase() !== "false", status: head.status ?? "", filled };
}

// Cards in npcs/ that are not this pack's but carry one of its cast members' names: the DM made them in play.
function dmCards(p, npcs) {
  if (!existsSync(npcs)) return [];
  const castNames = new Set((p.cast ?? []).map((r) => words(r?.name)).filter(Boolean));
  const mine = new Set(Object.keys(p.cards));
  const out = [];
  for (const f of readdirSync(npcs).filter((x) => x.endsWith(".md") && !x.startsWith("_") && x !== "README.md").sort()) {
    const s = f.slice(0, -3);
    if (mine.has(s)) continue;
    const { head } = parseCard(readFileSync(path.join(npcs, f), "utf8"));
    if (head.adventure && head.adventure !== p.pack?.slug) continue;
    const ns = [head.name, ...listOf(head.aliases)].map(words);
    const hit = (p.cast ?? []).find((r) => ns.includes(words(r?.name)));
    if (hit && castNames.has(words(hit.name))) out.push({ slug: s, path: `npcs/${f}`, name: head.name ?? s, cast: hit.name });
  }
  return out;
}

export function nextPartBrief(p, { npcs = NPCS, logText = existsSync(LOG_FILE) ? readFileSync(LOG_FILE, "utf8") : "" } = {}) {
  const pk = p.pack;
  const nx = nextPart(pk);
  const scenes = p.scenes.map((s) => parseHead(s.text).head?.scene).filter(Boolean);
  const conclusions = (p.clues?.conclusions ?? []);
  const cards = Object.entries(p.cards).filter(([, t]) => t).map(([s, t]) => ({ slug: s, path: `npcs/${s}.md`, ...cardPlay(t) }))
    .filter((c) => c.met || c.filled.length || (c.status && c.status !== "alive"));
  return {
    title: pk.title, slug: pk.slug, source: pk.source?.file ?? null, parts: (pk.parts ?? []).length, loaded: loadedParts(pk),
    next: nx ? { n: nx.n, title: nx.title, file: nx.file, lines: nx.lines ?? null, pages: nx.pages ?? null } : null,
    play: playFiles(p, { npcs }),
    used: {
      scenes, conclusions: conclusions.map((k) => k.id), clues: conclusions.flatMap((k) => (k.clues ?? []).map((x) => x.id)),
      gaps: (p.gaps ?? []).map((g) => g.id), handouts: (p.handouts ?? []).map((h) => h.id), clocks: (p.clocks ?? []).map((c) => c.name),
      cast: (p.cast ?? []).map((r) => r.name), cards: Object.keys(p.cards), ties: [...new Set(ticks(p.ties))],
    },
    cards, dmCards: dmCards(p, npcs), log: logMentions(logText, namesOf(p)).slice(0, MAX_LOG_LINES), ties: p.ties !== null,
  };
}

export function briefText(b) {
  const L = [];
  if (!b.next) L.push(`Every part of ${b.title} is loaded (${b.loaded.length} of ${b.parts}): there is no next part.`);
  else {
    const nn = String(b.next.n).padStart(2, "0");
    L.push(`Next part of ${b.title}: part ${b.next.n} of ${b.parts}, "${b.next.title}" (loaded so far: ${b.loaded.join(", ") || "none"}).`);
    L.push(b.next.lines ? `Read: ${b.source}, lines ${b.next.lines.join("-")}${b.next.pages ? `, pages ${b.next.pages.join("-")}` : ""}; ` +
      `python3 tools/adventure/find.py <book> --lines ${b.next.lines.join("-")} --out <scratch>/find-part-${nn}.json`
      : "Read: pack.json gives this part no book lines: the outline pass sets each part's lines and pages first.");
    L.push(`Write: ${b.next.file} (with "## What play has changed"), its scenes in scenes/, and "part": ${b.next.n} on every record it adds ` +
      "(cast, conclusions, clocks, handouts, gaps).");
  }
  const u = b.used;
  L.push("Ids already used (a new one is new; ties.md's too):");
  for (const [k, v] of Object.entries(u)) if (v.length) L.push(`  ${k}: ${v.join(", ")}`);
  L.push(b.play.length ? `Leave as they are (changed in play; the seal keeps them the DM's): ${b.play.join(", ")}` : "Changed in play: nothing.");
  L.push("What play has changed (read each; mark it in the new part's notes with a \"Play:\" line, the book's words unchanged):");
  if (!b.cards.length && !b.log.length) L.push("  nothing in the cards or the campaign log names this adventure's people or places.");
  for (const c of b.cards) L.push(`  ${c.path}: ${[c.met && "met", c.status && c.status !== "alive" && `status ${c.status}`, c.filled.length && `filled: ${c.filled.join(", ")}`].filter(Boolean).join("; ")}`);
  for (const m of b.log) L.push(`  campaign-log.md line ${m.line} (${m.names}): ${m.text}`);
  if (b.dmCards.length) {
    L.push("Cards the DM made in play for this adventure's people (link them, never write them: \"card\": \"<slug>\", \"cardInPlay\": true):");
    for (const c of b.dmCards) L.push(`  ${c.path} "${c.name}" for cast "${c.cast}"`);
  }
  L.push(b.ties ? "ties.md: read it (the campaign's own links); a load never writes it." : "ties.md: none.");
  return L.join("\n");
}

// --begin and --play: write the files play has changed into pack.json "play"; --begin also marks the next part loaded.
export function begin(dir, { npcs = NPCS, date = new Date().toISOString().slice(0, 10), thread = null, part = true } = {}) {
  const p = readPack(dir, { npcs });
  const pk = { ...p.pack };
  const nx = nextPart(pk);
  if (part && !nx) throw new Error(`every part of ${pk.title} is loaded: there is no next part to begin`);
  if (part && !nx.lines && (pk.parts ?? []).length > 1) throw new Error(`part ${nx.n} has no book lines in pack.json: the outline pass gives every part its lines and pages first`);
  const play = playFiles(p, { npcs });
  if (play.length) pk.play = play;
  if (part) pk.parts = pk.parts.map((x) => (x.n === nx.n ? { ...x, loaded: true, loadedAt: date, ...(thread ? { thread } : {}) } : x));
  // "files" stays last, as report.mjs writes it
  const { files, ...rest } = pk;
  writeFileSync(path.join(dir, "pack.json"), JSON.stringify({ ...rest, ...(files ? { files } : {}) }, null, 1) + "\n");
  return { part: part ? nx.n : null, play };
}

async function main(argv) {
  const { pos, opt } = cli(argv.slice(2), ["thread", "date"]);
  const dir = packDir(pos[0]);
  const b = nextPartBrief(readPack(dir));
  if (opt.begin || opt.play) {
    const r = begin(dir, { date: opt.date, thread: opt.thread, part: !!opt.begin });
    if (opt.json) { console.log(JSON.stringify({ ...b, begun: r }, null, 1)); return 0; }
    console.log(briefText(b));
    console.log(r.part ? `\nBegun: part ${r.part} is marked loaded in pack.json` : "\nRecorded:", r.play.length ? `${r.play.length} file(s) changed in play are in pack.json "play".` : "nothing has changed in play.");
    return 0;
  }
  console.log(opt.json ? JSON.stringify(b, null, 1) : briefText(b));
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv).then((c) => process.exit(c), (e) => { console.error(e.message); process.exit(2); });
}
