// Malus Narrator: a rolled character for recurring NPCs (issue #96, 2026-12-16).
// Brief: project-files/briefs/npc-quirks.md in the repo. The DM Helper's `quirks` action lives here (dm-helper.js loads
// this file and hands it its own table finder), so the shared macro grows by a loader line and one case.
//
// An improvised NPC who gets an NPC card is rolled a small character once, from the books' own tables: one silent
// draw a table (table.roll(): no chat card, no popup, no sound, nothing marked drawn). The lines go on the card under
// "## Rolled" by the bridge alone (POST /rolled, panel/rolled.py), hidden from every player, and never touch a stat
// block. The bridge marks a card `rolled: owed` and calls this before the DM's next prompt (panel/quirks.py); the DM
// may call it too:
//   quirks {card}                 roll now for a card with no roll (a prep card, a book NPC the book only names)
//   quirks {card, again: "looks"} draw that one line again; the old result is in the answer, not on the card
//   quirks {card, drop: "hair"}   take one line off the card
//   quirks {card, species: "Dwarf"}  add the species lines for someone whose species code could not read (a card with
//                                 no roll yet: the full roll as that species, whatever the card's words say)
//   quirks {card, none: true}     write `rolled: none`: no roll for this one
// One roll set per NPC: a hireling keeps what `hire` rolled (copied, no new dice); greenskins (the nemesis traits,
// #98), beasts, monsters, daemons and the undead are never rolled here. Generic: the set is one list by table name,
// book and who it fits, so a module bought later joins by a line here.
export const BUILD = "quirks 2026-12-16";

const lc = (s) => String(s ?? "").trim().toLowerCase();
const norm = (s) => lc(s).replace(/\s+/g, " ");
const FIVE = ["Human", "Dwarf", "Halfling", "High Elf", "Wood Elf"];

// The lines, in the order they stand on the card. who: the species a line is for (none: everyone). unique: no doubles
// across the living cards of a space, unless the result matches free. first: a long entry is its first sentence and
// its roll, so the rest is one `table {name, roll: N}` away and no card carries a paragraph of book text.
export const LINES = [
  { key: "trait", label: "Trait", table: "Character Trait", book: "GM Screen booklet", unique: true },
  { key: "motivation", label: "Motivation", table: "Character Motivation", book: "GM Screen booklet", unique: true },
  { key: "ambition", label: "Ambition", table: "Character Ambition", book: "GM Screen booklet", unique: true },
  { key: "quirk", label: "Quirk", table: "Character Quirk", book: "GM Screen booklet", unique: true },
  { key: "looks", label: "Looks", table: "Physical Quirks", book: "Up in Arms p. 116", unique: true, first: true, free: /unremarkable/i },
  { key: "manner", label: "Manner", table: "Personality Quirks", book: "Up in Arms p. 117", unique: true, first: true, free: /balanced personality/i },
  { key: "status", label: "Status", table: "Beyond the Social Norm", book: "Core p. 50", cite: true },
  { key: "eyes", label: "Eyes", table: (sp) => `Eye Colour - ${sp}`, book: "Core character creation", who: FIVE, species: true },
  { key: "hair", label: "Hair", table: (sp) => `Hair Colour - ${sp}`, book: "Core character creation", who: FIVE, species: true },
  { key: "dooming", label: "Dooming", table: "Dooming", book: "GM Screen booklet p. 28", who: ["Human"], species: true, roll: true },
  { key: "feature", label: "Feature", table: "Distinguishing Features - Dwarf", book: "Dwarf book", who: ["Dwarf"], species: true },
  { key: "from", label: "From", table: "Place of Origin", book: "Dwarf book", who: ["Dwarf"], species: true },
];
const HIRELING = [["Template", "template", "templateRoll"], ["Looks", "physical", null], ["Work ethic", "work", "workRoll"], ["Manner", "personality", "personalityRoll"]];

// Never rolled here (panel/npc_cards.py keeps the same words for a card's role and seen_as).
export const NOT_PEOPLE = new RegExp("\\b(?:orcs?|orruks?|goblins?|hobgoblins?|snotlings?|gnoblars?|greenskins?|trolls?|giants?|beastm[ae]n|gors?|ungors?|bray-?shaman|" +
  "minotaurs?|skaven|ratm[ae]n|rat ogres?|daemons?|demons?|daemonettes?|bloodletters?|plaguebearers?|horrors?|" +
  "zombies?|skeletons?|ghouls?|ghosts?|wraiths?|wights?|vampires?|mumm(?:y|ies)|spectres?|banshees?|undead|spirits?|" +
  "wol(?:f|ves)|bears?|boars?|dogs?|hounds?|horses?|pon(?:y|ies)|mules?|rats?|bats?|spiders?|snakes?|squigs?|" +
  "dragons?|wyverns?|griffons?|hydras?|harp(?:y|ies)|fimirs?|basilisks?|manticores?|chimeras?|cockatrices?|" +
  "chaos spawn|spawn|beasts?|monsters?|creatures?|swarms?|familiars?)\\b" +
  "(?!['\u2019]?s?[ -]?(?:catcher|handler|trader|coper|tamer|hunter|breeder|keeper|master|dealer|slayer|killer|" +
  "herd|herder|man|boy|girl|wife|doctor|leech|groom|trainer|seller|thief|rustler)s?\\b)", "i");
const PEOPLE = [[/\bhigh elf\b/i, "High Elf"], [/\bwood elf\b/i, "Wood Elf"], [/\bhalfling\b/i, "Halfling"], [/\bdwar(?:f|ves)\b/i, "Dwarf"],
  [/\bhumans?\b/i, "Human"], [/\bel(?:f|ves)\b/i, "Elf"], [/\bogres?\b/i, "Ogre"], [/\bgnomes?\b/i, "Gnome"]];

// What a species text says: {creature: true}, {species: "Dwarf"} or {species: null} (not known).
export function speciesOf(text) {
  const t = String(text ?? "");
  if (NOT_PEOPLE.test(t)) return { creature: true, species: null };
  return { creature: false, species: PEOPLE.find(([re]) => re.test(t))?.[1] ?? null };
}
// The lines someone of this species gets (null, an Ogre, an elf of no named kind: the lines everyone gets).
export const linesFor = (species) => LINES.filter((d) => !d.who || d.who.includes(species));
export const lineByKey = (k) => LINES.find((d) => d.key === lc(k) || lc(d.label) === lc(k)) ?? null;

const strip = (s) => String(s ?? "").replace(/@\w+\[[^\]]*\]\{([^}]*)\}/g, "$1").replace(/@\w+\[([^\]]*)\]/g, "$1")
  .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
// Fit for the card's line form (panel/rolled.py refuses " | ", "; lines: " and "; drop: " in a text).
const safe = (s) => String(s ?? "").replace(/\s*\|\s*/g, " / ").replace(/;\s*(lines|drop):/gi, ", $1:").replace(/\s+/g, " ").trim();
const firstSentence = (s) => { const m = /^(.*?[.!?])(?:\s|$)/.exec(s); return (m ? m[1] : s).replace(/[.]$/, ""); };

// A table result as a card line's text. short: the result's name alone when it has both a name and a long description.
export function entryText(r, def) {
  const name = strip(r?.name), desc = strip(r?.description || r?.text || "");
  let t = desc || name;
  if (name && desc && !norm(desc).startsWith(norm(name))) t = desc.length > 120 || def.cite ? name : `${name}: ${desc}`;
  if (def.first || t.length > 160) t = firstSentence(t);
  return safe(t.replace(/[.]$/, ""));
}
// The same text without its book and roll, for comparing ("no doubles").
export const plain = (t) => norm(String(t ?? "").replace(/\s*\([^()]*\broll \d+[^()]*\)\s*$|\s*\((?:Up in Arms|Core|GM Screen)[^()]*\)\s*$/i, ""));

// A result that cannot be true of this person is drawn again.
export function unfit(text, species) {
  if (species === "Dwarf" && /mistaken for an? dwarf/i.test(text)) return true;
  if (/\bElf\b/.test(species ?? "") && /mistaken for an? elf/i.test(text)) return true;
  return false;
}

// Dice inside a result are rolled and written: "in 1d10 months" -> "in 4 months, from <game date>".
export async function rollInside(text, ctx) {
  let timed = false, out = "", last = 0;
  const src = String(text).replace(/\[\[(?:\/r(?:oll)?\s+)?([^\]]+)\]\](?:\{[^}]*\})?/g, "$1");
  const re = /\b(\d*)d(\d+)(\s*[+-]\s*\d+)?\b(\s+(?:days?|weeks?|months?|years?|hours?))?/gi;
  for (let m; (m = re.exec(src));) {
    const formula = `${m[1] || 1}d${m[2]}${(m[3] ?? "").replace(/\s+/g, "")}`;
    const total = await ctx.roll(formula);
    out += src.slice(last, m.index) + total + (m[4] ?? "");
    last = m.index + m[0].length;
    if (m[4]) timed = true;
  }
  out += src.slice(last);
  return timed && ctx.now ? `${out}, from ${ctx.now()}` : out;
}

async function findTable(ctx, name, prefer) {
  ctx.cat ??= await ctx.tableCatalog();
  let hits = ctx.tableTiers(ctx.cat, name);
  if (!hits.length) return null;
  if (hits.length > 1 && prefer) {
    const own = hits.filter((e) => prefer.test(e.hay ?? "") || prefer.test(e.src ?? ""));
    const d100 = hits.filter((e) => /d100/i.test(String(e.formula ?? "")));
    hits = own.length ? own : d100.length ? d100 : hits;
  }
  return await hits[0].get();
}

// One line drawn: {label, text} or {missing: "<table name>"}. taken: plain texts this line may not repeat.
export async function drawLine(def, species, taken, ctx) {
  const name = typeof def.table === "function" ? def.table(species) : def.table;
  const t = await findTable(ctx, name, species === "Dwarf" && def.species ? /dwarf/i : null);
  if (!t) return { missing: name };
  const no = new Set((taken ?? []).map(plain));
  let got = null;
  for (let i = 0, doubles = 0; i < 12; i++) {
    const d = await t.roll();
    const r = d?.results?.[0];
    if (!r) break;
    const text = entryText(r, def), roll = d.roll?.total ?? null;
    got = { text, roll };
    if (unfit(text, species)) continue;
    if (def.unique && no.has(plain(text)) && !(def.free && def.free.test(text)) && doubles++ < 3) continue;
    break;
  }
  if (!got) return { missing: name };
  let text = await rollInside(got.text, ctx);
  if (def.first) text += ` (${def.book}${got.roll != null ? `, roll ${got.roll}` : ""})`;
  else if (def.cite) text += ` (${def.book})`;
  else if (def.roll && got.roll != null) text += ` (roll ${got.roll})`;
  return { label: def.label, text: safe(text) };
}

function hirelingLines(h) {
  return HIRELING.filter(([, f]) => h?.[f]).map(([label, f, rf]) =>
    [label, safe(firstSentence(strip(h[f]))) + (rf && h[rf] != null ? ` (roll ${h[rf]})` : "")]);
}

const cardLine = (info, value, lines = [], drops = []) => `Card ${info.rel} rolled: ${value}` +
  (lines.length ? "; lines: " + lines.map(([k, v]) => `${k}: ${v}`).join(" | ") : "") + (drops.length ? "; drop: " + drops.join(", ") : "");
const shown = (lines) => lines.map(([k, v]) => `${k}: ${v}`).join("; ");
const NOTES_HEAD = "Rolled (DM Helper, the GM's alone)";

// The lines in an own actor's GM notes, as hire does. A shared stat-block actor is never written.
async function writeNotes(actor, lines) {
  if (!actor?.update) return false;
  const old = String(actor.system?.details?.gmnotes?.value ?? "");
  const block = lines.length ? `<p><strong>${NOTES_HEAD}</strong>: ${lines.map(([k, v]) => `${k}: ${v}`).join("; ")}</p>` : "";
  const re = new RegExp(`<p><strong>${NOTES_HEAD.replace(/[()]/g, "\\$&")}</strong>[\\s\\S]*?</p>`);
  const next = re.test(old) ? old.replace(re, block) : old + block;
  if (next === old) return false;
  await actor.update({ "system.details.gmnotes.value": next });
  return true;
}

const USAGE = 'quirks {card: "<slug>"} rolls a character for a card with none; {card, again: "<line>"} draws one line again; ' +
  '{card, drop: "<line>"} takes one off; {card, species: "<species>"} adds the species lines; {card, none: true} marks it as not rolled. ' +
  `Lines: ${LINES.map((d) => d.key).join(", ")}.`;

// ctx: {sandbox, bridgeJSON(path, body?), tableCatalog(), tableTiers(cat, name), roll(formula) -> total, now() -> the
// game date, actors: [actor], tokens: [token doc] of this space, hireRecord(name) -> the hire's record or null}
export async function action(a, ctx) {
  const mode = ctx.sandbox ? "tutorial" : "campaign";
  const slug = lc(a.card).replace(/\\/g, "/").split("/").pop().replace(/\.md$/, "");
  if (!slug) return USAGE;
  const info = await ctx.bridgeJSON(`/quirks?mode=${mode}&card=${encodeURIComponent(slug)}`);
  if (!info || info.error) return `Refused: the card could not be read (${info?.error ?? "no answer"}), so nothing was rolled. The DM bridge must be running.`;
  if (info.ok === false) return `Refused: ${info.why}.`;
  if (!info.exists) return `Refused: no card ${info.rel}. Make the card first (a [card ${slug}] block, or the Write tool in prep).`;
  const has = info.value || "", have = (info.lines ?? []).map(([k, v]) => [k, v]);
  const mine = have.filter(([k]) => !/^nemesis/i.test(k));
  const post = async (value, lines, drops) => {
    const r = await ctx.bridgeJSON("/rolled", { mode, answer: cardLine(info, value, lines, drops) });
    if (!r || r.error || !r.ok) return { ok: false, said: `the bridge did not take it (${r?.error ?? "no answer"})` };
    return { ok: !/\bNOT\b/.test(r.said || "") && !!r.said, said: r.said || "nothing was written" };
  };
  // whose sheet: the card's own actor, else the actor of a token tied to the card
  const named = info.actor ? (ctx.actors ?? []).find((x) => lc(x.name) === lc(info.actor)) : null;
  const tied = (ctx.tokens ?? []).find((t) => lc(t.flags?.world?.malusLook?.card ?? t.getFlag?.("world", "malusLook")?.card) === slug)?.actor ?? null;
  const actor = named ?? tied;
  const own = named && lc(named.name) === lc(info.name) ? named : null;
  const read = a.species ? speciesOf(a.species) : actor ? speciesOf(actor.system?.details?.species?.value || actor.name) : { creature: !!info.creature_words, species: null };
  const species = read.species;
  const notes = async (lines) => { try { return own ? await writeNotes(own, lines) : false; } catch (e) { return false; } };
  const merged = (fresh, drops = []) => {
    const gone = new Set(drops.map(lc)), out = mine.filter(([k]) => !gone.has(lc(k))).map(([k, v]) => [k, v]);
    for (const [k, v] of fresh) { const i = out.findIndex(([x]) => lc(x) === lc(k)); if (i >= 0) out[i] = [k, v]; else out.push([k, v]); }
    return out;
  };

  if (a.none) {
    if (has && has !== "owed") return `Refused: ${info.rel} already says rolled: ${has}; nothing changed.`;
    const r = await post("none");
    return r.ok ? `${info.name} gets no rolled character: ${r.said}.` : `Refused: ${r.said}; nothing changed.`;
  }
  if (a.drop !== undefined || a.again !== undefined) {
    const want = a.drop ?? a.again, def = lineByKey(want);
    if (!def) return `Refused: "${want}" is no line. Lines: ${LINES.map((d) => d.key).join(", ")}; nothing changed.`;
    if (has !== "character") return `Refused: ${info.rel} has no rolled character (rolled: ${has || "blank"})${has === "hireling" ? ": a hireling keeps the lines their hire rolled" : ""}; nothing changed.`;
    const old = mine.find(([k]) => lc(k) === lc(def.label));
    if (a.drop !== undefined) {
      if (!old) return `Refused: ${info.rel} has no ${def.label} line; nothing changed.`;
      const r = await post("character", [], [def.label]);
      if (!r.ok) return `Refused: ${r.said}; nothing changed.`;
      await notes(merged([], [def.label]));
      return `Dropped ${info.name}'s ${def.label} line (it was: ${old[1]}): ${r.said}. Every other line stands.`;
    }
    // a species line is drawn on its species' table: the sheet's, else the only one the line is for (a Dooming: Human)
    const sp = !def.who ? species : def.who.includes(species) ? species : old && def.who.length === 1 ? def.who[0] : null;
    if (def.who && !sp) return `Refused: a ${def.label} line is for ${def.who.join(", ")}, and ${info.name}'s species is not known to code: say it with species: "<species>" in the same call; nothing changed.`;
    const got = await drawLine(def, sp, [...(info.taken?.[def.key] ?? []), old?.[1]].filter(Boolean), ctx);
    if (got.missing) return `Refused: the table "${got.missing}" is not in this world; nothing changed.`;
    const r = await post("character", [[got.label, got.text]]);
    if (!r.ok) return `Refused: ${r.said}; nothing changed.`;
    await notes(merged([[got.label, got.text]]));
    return `Drawn again for ${info.name}, yours alone. ${def.label}: ${got.text}${old ? ` (it was: ${old[1]}; that is off the card)` : ""}. ${r.said}. Every other line stands.`;
  }

  if (read.creature) {
    if (a.owed) { await ctx.bridgeJSON("/quirks", { mode, card: slug, clear: true }); return `Not rolled: ${info.name} is no person of the Empire's peoples (a greenskin leader's are the nemesis traits).`; }
    return `Refused: ${info.name} is no person of the Empire's peoples by ${a.species ? "that species" : actor ? "their sheet" : "their card's words"}: greenskin leaders get the nemesis traits, beasts, monsters, daemons and the undead nothing; nothing changed.`;
  }
  if (a.species !== undefined && !FIVE.includes(species)) return `Refused: "${a.species}" is no species with lines of its own (${FIVE.join(", ")}); nothing changed.`;
  const adding = a.species !== undefined && has === "character";      // species lines onto a roll that stands
  if (!adding) {
    if (a.owed && has !== "owed") return `Nothing owed: ${info.rel} says rolled: ${has || "blank"}.`;
    if (!a.owed && has && has !== "owed") return `Refused: ${info.rel} already has a roll (rolled: ${has}): one roll set per NPC. Use again: "<line>" for one line that cannot stand; nothing changed.`;
    let h = null;
    for (const n of ctx.hireRecord ? [info.name, ...(info.aliases ?? [])] : []) if (n && (h = await ctx.hireRecord(n))) break;
    if (h) {
      const lines = hirelingLines(h);
      if (!lines.length) return `Refused: ${info.name} is a hireling, but their hire record holds no rolled lines; nothing changed.`;
      const r = await post("hireling", lines);
      if (!r.ok) return `Refused: ${r.said}; nothing changed.`;
      return `${info.name} is a hireling: their card now carries the lines their hire rolled, no new dice. ${shown(lines)}. ${r.said}.`;
    }
  }
  const defs = linesFor(species).filter((d) => (adding ? d.species && !mine.some(([k]) => lc(k) === lc(d.label)) : true));
  if (!defs.length) return `Nothing to add: ${info.name} already has every line a ${species} gets.`;
  const lines = [], missing = [];
  for (const def of defs) {
    const got = await drawLine(def, species, info.taken?.[def.key] ?? [], ctx);
    if (got.missing) missing.push(got.missing); else lines.push([got.label, got.text]);
  }
  if (!lines.length) return `Refused: none of the tables is in this world (${missing.join(", ")}); nothing changed.`;
  const r = await post("character", lines);
  if (!r.ok) return `Refused: ${r.said}; nothing changed${a.owed ? " (the card stays owed)" : ""}.`;
  const noted = await notes(merged(lines));
  const out = [`Rolled for ${info.name} (${info.rel}), true and yours alone, never read out:`, `${shown(lines)}.`];
  if (!species && a.species === undefined) out.push(`Their species is not known to code, so no Eyes, Hair, Dooming, Feature or From line: quirks {card: "${slug}", species: "<species>"} adds them.`);
  else if (species && !FIVE.includes(species) && a.species === undefined) out.push(`${species === "Elf" ? "An elf of no named kind" : `A ${species}`} has no tables of their own: the lines everyone gets.`);
  if (missing.length) out.push(`Not in this world, so left out: ${missing.join(", ")}.`);
  out.push(`${r.said}${noted ? "; the lines are in their sheet's GM notes too" : ""}.`);
  out.push("What the table has already seen of them stands.");
  return out.join("\n");
}

export function initQuirks() {
  globalThis.MalusQuirks = { BUILD, action, LINES, linesFor, speciesOf };
  return globalThis.MalusQuirks;
}
