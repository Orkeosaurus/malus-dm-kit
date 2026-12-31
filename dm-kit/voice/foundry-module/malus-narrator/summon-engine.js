// Malus Narrator: summoned creatures, the pure parts (issue #176, brief project-files/briefs/summoning.md).
// The table of every spell, prayer and ritual that calls a creature up (a new one is a new row, not new code), how many come,
// which kinds the book allows, when it ends, who has won a control test, what a group's turn is on the tracker, and the words.
// No Foundry in here: tools/test/summon-engine.test.mjs. The hands are summon.js (they come, they go) and summon-fight.js
// (their turns). Campaign-neutral: no scene, actor or player name.
import { endsFor, endsNow, leftWords, listNames, SLACK } from "./area-engine.js";

export { listNames, SLACK };
export const MOD = "malus-narrator";
export const FLAG = "summon";          // on a creature's token: {id (its record), key, hold, caster}: "summoned, not a PC"
export const ASKER = "summon";         // the test engine's word for whose test it is
export const TAG = "[Summoning, from the DM Helper. Counted, placed, rolled and ended by code: do not place, roll or end any of it again.]";
export const DAWN_HOUR = 6;            // sunrise is the 06:00 the food count uses (food-engine.js)
const DAY = 86400, HOUR = 3600;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const cap = (s) => String(s ?? "").charAt(0).toUpperCase() + String(s ?? "").slice(1);

// ---------------------------------------------------------------- the table
// from     the owned sheets it may be, the first the usual one; one name: nobody picks. "any": any owned sheet (an animal: the
//          DM's judgement of what is wild and native here), from then being the ones the answer offers
// picks    who chooses: "caster" (a player's button, the NPC line's ", bring"), "dm" (the cast waits for the DM's line)
// n, more  how many, and how many more for the one extra batch an overcast buys; c: {sl, wpb, ib (Intelligence), fb}
// batch    that extra batch can be bought (the system's "other" column)
// at       "area" (they rise where the caster points), "bodies" (each where its body lies), "target" (beside each target),
//          "caster" (the nearest free squares to them)
// when     "roundEnd" (at the end of the Round; at once outside a fight), else at once. joins: "next" acts from the next Round
// hold     "full" (wholly the caster's: a player moves and rolls them), "order" (one command, the DM plays it), "swarm" (code
//          attacks its one target), "mount" (the caster's own steed), "still" (stands where it is and owes nobody anything)
// control  the Opposed Test that decides hold: {skill | characteristic (the caster's), vs (the creature's), needs: "won" is "hold"}
//          lost: "feral": hostile to everyone; first: "caster" (its summoner first, then the nearest), "nearest", or "gm" (as the
//          Gamemaster sees fit)
// ends     {kind: "sunrise"} | {kind: "rounds" | "hours" | "days", by: "wpb" | "ib" | "fb"} | null (until it is destroyed)
// falls    ends at once when the caster is killed or Unconscious
// leaves   "remains" (they fall and stay), else they are gone with a look. undead: what Vanhel's Call reaches
// sheet    what the sheet gains: traits [[name, bracket]], lacks [names], suffused (the Talent of the caster's Wind). dark:
//          traits only out of sunlight
// limits   which of the sheets a caster of that one Lore can make. note: what the answer adds of the book's, for the DM's hand
// longer   where its days count double ("> Do: summon longer"). dismiss: its caster can let it go. stays: with its maker for good
// ride     what the caster's Ride is on it: {talent, with, without} (a modifier) or {skill} (another skill in Ride's place)
const WINDS = ["Aqshy", "Azyr", "Chamon", "Ghur", "Ghyran", "Hysh", "Shyish", "Ulgu"];
const LESSER = ["Bloodletter of Khorne", "Daemonette of Slaanesh", "Pink Horror of Tzeentch", "Blue Horror of Tzeentch", "Chaos Fury"];
const WILD = ["Wolf", "Bear", "Boar", "Snake", "Giant Rat", "Giant Spider", "Dog"];
const MOUNTS = ["Boar", "Bear", "Riding Horse"];
const INCARNATE = { at: "caster", n: () => 1, hold: "full", control: { characteristic: "wp", vs: "s", lost: "feral", first: "nearest" }, ends: { kind: "days", by: "wpb" }, longer: "Extreme Saturation",
  ritual: true, dismiss: true };
export const ROWS = {
  "raise dead": { one: "Skeleton", many: "Skeletons", from: ["Skeleton"], at: "area", n: (c) => c.sl + 1, more: (c) => c.sl, batch: true, when: "roundEnd", joins: "next", prone: true, hold: "full",
    ends: { kind: "sunrise" }, falls: true, leaves: "remains", undead: true },
  "reanimate": { one: "body", many: "bodies", from: ["Zombie", "Skeleton"], at: "bodies", n: (c) => c.wpb + c.sl, more: (c) => c.wpb + c.sl, batch: true, joins: "next", prone: true, hold: "full",
    ends: { kind: "sunrise" }, falls: true, leaves: "remains", undead: true },
  "manifest lesser daemon": { one: "Lesser Daemon", from: LESSER, picks: "caster", at: "caster", n: () => 1, hold: "order", control: { skill: "Channelling (Dhar)", vs: "wp", lost: "feral", first: "caster" },
    ends: { kind: "rounds", by: "wpb" } },
  "creeping menace": { one: "swarm", many: "swarms", from: ["Giant Rat", "Giant Spider", "Snake"], picks: "caster", at: "target", n: (c) => Math.max(1, num(c.targets, 1)), hold: "swarm",
    sheet: { traits: [["Swarm", ""]] }, ends: { kind: "rounds", by: "wpb" }, retarget: { skill: "Charm Animal", difficulty: "challenging" } },
  "shadowsteed": { one: "Shadowsteed", from: ["Riding Horse"], names: "Shadowsteed", at: "caster", n: () => 1, hold: "mount", ends: { kind: "sunrise" },
    sheet: { lacks: ["Skittish"] }, dark: [["Dark Vision", ""], ["Ethereal", ""], ["Magical", ""], ["Painless", ""], ["Stealthy", ""], ["Stride", ""], ["Fear", "1"], ["Ward", "9"]],
    ride: { talent: "Arcane Magic (Shadow)", with: 20, without: -20 } },
  "summon mount": { one: "animal", from: MOUNTS, any: true, picks: "dm", at: "caster", n: () => 1, hold: "mount", ends: { kind: "hours", by: "wpb" }, ride: { skill: "Language (Magick)" } },
  "king of the wild": { one: "wild animal", from: WILD, any: true, picks: "dm", at: "caster", n: () => 1, hold: "full", ends: { kind: "rounds", by: "fb" } },
  "howl of the wolf": { one: "White Wolf", from: ["White Wolf", "Wolf"], names: "White Wolf", at: "caster", n: () => 1, hold: "full", ends: { kind: "rounds", by: "fb" },
    sheet: { traits: [["Frenzy", ""], ["Magical", ""], ["Size", "Large"]] } },
  // Vanhel's Call brings nobody: it stirs the Undead that stand there already (summon-fight.js)
  "vanhel's call": { stirs: true, n: (c) => c.ib, more: (c) => c.ib, batch: true, choices: [{ key: "move", label: "a free Move" }, { key: "action", label: "a free Action" }] },
  // the rituals of Winds of Magic (Build 2): their time, ingredients and sacrifice stay as they are; code starts once one is cast
  "conjuration of the bloody hidesman": { ...INCARNATE, one: "Incarnate Elemental of Beasts", from: ["Incarnate Elemental of Beasts", "The Bloody Hidesman"] },
  "conjuration of the jack o' cinders": { ...INCARNATE, one: "Incarnate Elemental of Fire", from: ["Incarnate Elemental of Fire"] },
  "conjuration of the incarnate elemental of death": { ...INCARNATE, one: "Incarnate Elemental of Death", from: ["Incarnate Elemental of Death"] },
  "materialize the living swamp": { one: "Fenbeast", from: ["Fenbeast"], at: "caster", n: () => 1, hold: "full", ends: { kind: "days", by: "wpb" }, longer: "Extreme Saturation", leaves: "remains", ritual: true, dismiss: true },
  "create construct": { one: "Construct", from: ["Construct"], at: "caster", n: () => 1, hold: "full", ends: null, leaves: "remains", ritual: true, stays: true,
    note: "It has the book's plain profile: the Creature Traits its maker paid for in the Casting Number are yours to put on its sheet. It has no wits: it does what it is told and only that.",
    // Minor Elementals are made by the same ritual at twice the Casting Number: Small, Magical, and here for days
    kinds: { "minor elemental": { one: "Minor Elemental", names: "Minor Elemental", sheet: { traits: [["Magical", ""], ["Size", "Small"]], suffused: true }, ends: { kind: "days", by: "wpb" }, stays: false, leaves: null,
      note: "A Minor Elemental takes twice the Casting Number its Traits come to: if the ritual did not reach that, end it.",
      longer: "Heavy or Extreme Saturation", control: { characteristic: "wp", vs: "s", lost: "feral", first: "gm" } } } },
  "invocate daemon": { one: "daemon", from: LESSER, any: true, picks: "dm", at: "caster", n: () => 1, hold: "still", ends: { kind: "days", by: "ib" }, ritual: true, inside: "the Octagram" },
  "create familiar": { one: "familiar", from: ["Power Familiar", "Spell Familiar", "Combat Familiar"], picks: "caster", at: "caster", n: () => 1, hold: "full", ends: null, ritual: true, stays: true,
    limits: { witchcraft: ["Power Familiar"], hedgecraft: ["Power Familiar"], necromancy: ["Combat Familiar", "Power Familiar"] },
    note: "Its form, its temper and what more its maker paid for are yours and theirs to say. It speaks its maker's own tongue, thinks for itself, and obeys." },
};
const ALIAS = { "materialise the living swamp": "materialize the living swamp", "vanhels call": "vanhel's call", "conjuration of the jack o cinders": "conjuration of the jack o' cinders" };
export const keyOf = (name) => { const k = lc(name).replace(/[’`]/g, "'").replace(/\s*\([^)]*\)\s*$/, "").replace(/\s+/g, " "); return ALIAS[k] ?? k; };
// the row of a spell, with the kind of thing it makes when it has several ("minor elemental") | null
export function rowOf(name, kind = null) {
  const row = Object.hasOwn(ROWS, keyOf(name)) ? ROWS[keyOf(name)] : null;
  const k = kind && row?.kinds ? row.kinds[lc(kind)] : null;
  return k ? { ...row, ...k } : row;
}
export const isSummon = (name) => !!rowOf(name);
// does a player's cast of it wait for somebody targeted? null: it is not in the table, magic-engine.js judges by the item
export const wantsTarget = (name) => { const r = rowOf(name); return r ? r.at === "target" : null; };

// ---------------------------------------------------------------- how many
// c: {sl (what a dispel left of it), wpb, ib, fb, targets}; bought: how often the extra column was bought. One extra batch at
// most: each overcast column is bought once a cast (decision 4).
export function countOf(row, c, bought = 0) {
  const x = { sl: Math.max(0, num(c?.sl)), wpb: num(c?.wpb), ib: num(c?.ib), fb: num(c?.fb), targets: num(c?.targets) };
  const first = Math.max(row.stirs || row.at === "bodies" ? 0 : 1, Math.trunc(row.n?.(x) ?? 1));
  const extra = row.batch && bought > 0 ? Math.max(0, Math.trunc(row.more?.(x) ?? 0)) : 0;
  return { first, extra, all: first + extra, capped: !!row.batch && bought > 1 };
}

// ---------------------------------------------------------------- which creature
// the sheets a caster of these Lores may make: one Lore without a limit frees them all (a witch's familiar is a Power Familiar)
export function allowedOf(row, names, lores = []) {
  const known = lores.map(lc).filter(Boolean);
  if (!row.limits || !known.length || known.some((l) => !row.limits[l])) return [...names];
  return names.filter((n) => known.some((l) => row.limits[l].includes(n)));
}
// named: what the line or the button said; owned: the sheets of the row that this table has, by their own names.
// -> {name} | {pick: [names]} (somebody must say which) | {error, names}
export function creatureOf(row, { named = null, owned = [] } = {}) {
  const have = [...owned], said = lc(named).replace(/^(?:an?|the)\s+/, "");
  if (said) {
    const hit = have.find((n) => lc(n) === said) ?? have.find((n) => lc(n).startsWith(`${said} `) || lc(n).startsWith(said)) ?? have.find((n) => lc(n).includes(said) || said.includes(lc(n)));
    if (hit) return { name: hit };
    return row.any ? { name: String(named).trim().replace(/^(?:an?|the)\s+/i, ""), unknown: true } : { error: `no owned sheet "${named}" for it`, names: have };
  }
  if (!have.length) return { error: `no owned sheet for it (${listNames(row.from)})`, names: [] };
  if (row.picks && have.length > 1) return { pick: have };
  return row.picks === "dm" ? { pick: have } : { name: have[0] };
}

// the sheet a spell makes of an owned one (its Swarm Trait, a White Wolf's Frenzy): what the Scene Maker's summon takes | null
// wind: the caster's, for what is made of it
export function sheetFor(row, creature, { wind = null } = {}) {
  if (!row.sheet && !row.dark && !row.names) return null;
  const traits = row.sheet?.traits ?? [];
  return { name: row.names ?? (traits.some(([n]) => n === "Swarm") ? `${creature} Swarm` : creature), traits, lacks: row.sheet?.lacks ?? [], dark: row.dark ?? [],
    ...(row.sheet?.suffused ? { talents: [`Suffuse with ${WINDS.includes(wind) ? wind : "(Wind)"}`] } : {}) };
}
// what a player's button lets them pick: [{key, label}] (a daemon, a kind of swarm, a Move or an Action, what a ritual makes)
export function optionsFor(row, owned = []) {
  if (row.choices) return row.choices;
  if (row.kinds) return [{ key: null, label: row.one }, ...Object.entries(row.kinds).map(([key, k]) => ({ key, label: k.one }))];
  return row.picks === "caster" ? owned.map((n) => ({ key: n, label: n })) : [];
}

// ---------------------------------------------------------------- when it ends
// the next 06:00 after now. now: game seconds, into: seconds into the day, day: a day's seconds (npc.js clockNow)
export function nextSunrise({ now = 0, into = null, day = DAY } = {}) {
  const at = into === null ? ((now % day) + day) % day : into, dawn = DAWN_HOUR * (day / 24);
  return now - at + dawn + (at >= dawn ? day : 0);
}
// clock: {now, into, day}; combat: the fight on its map ({id, round}) or null; time: what the cast itself says or bought ({n, unit})
// -> {time, words} | {combat, last, words} | null (until it is destroyed)
export function endsOf(row, c, { clock = { now: 0 }, combat = null, bought = null } = {}) {
  const e = row.ends;
  if (!e) return null;
  if (e.kind === "sunrise") return { time: nextSunrise(clock), sunrise: true };
  const n = Math.max(1, num(bought) || num(c?.[e.by]));
  if (e.kind === "rounds") return endsFor({ n, unit: "round" }, { combat, worldTime: num(clock.now) });
  return { time: num(clock.now) + n * (e.kind === "days" ? num(clock.day, DAY) : HOUR), [e.kind]: n };
}
// looked at again as a fight starts or stops and the clock moves -> {ends, over}. done: the Round just settled
export const endsLook = (ends, now) => endsNow(ends, now);
export function endWords(ends, now = {}) {
  if (!ends) return "until destroyed";
  if (ends.sunrise) return "until sunrise";
  return leftWords(ends, now);
}
export const forWords = (row, c, bought = null) => (!row.ends ? "until it is destroyed" : row.ends.kind === "sunrise" ? "until sunrise"
  : `for ${plural(Math.max(1, num(bought) || num(c?.[row.ends.by])), { rounds: "Round", hours: "hour", days: "day" }[row.ends.kind])}`);
// a saturated place lengthens it (Winds of Magic): twice what is left
export const doubled = (ends, now) => (ends?.time ? { ...ends, time: num(now) + Math.max(0, ends.time - num(now)) * 2, doubled: true } : ends);

// ---------------------------------------------------------------- the control test
// an Opposed Test (Core p. 153): the higher SL, then the higher Skill or Characteristic; still even, nobody won it, and a
// thing nobody controls is loose. a, b: {roll, target, sl}: the caster's and the creature's
export function controlWon(a, b) {
  const x = num(a?.sl), y = num(b?.sl);
  return x !== y ? x > y : num(a?.target) > num(b?.target);
}
export const rolledWords = (r) => `${r?.roll ?? "?"} against ${r?.target ?? "?"}, ${num(r?.sl) >= 0 ? "+" : ""}${num(r?.sl)} SL`;

// ---------------------------------------------------------------- the bodies (Reanimate)
// bodies: [{id, name, yards, dead, pc, rites, kind: "flesh" | "bones" | null (nothing of either), raised (a fallen one of ours), standing}]
// -> {take: [...], pcs: [names left for the DM's word], left}: the nearest first, up to n, within range
export function bodiesFor(bodies, n, range = null) {
  const can = (bodies ?? []).filter((b) => b.dead && b.kind && !b.rites && (range === null || num(b.yards) <= range + SLACK)).sort((a, b) => num(a.yards) - num(b.yards));
  const pcs = can.filter((b) => b.pc && !b.allowed), rest = can.filter((b) => !b.pc || b.allowed);
  return { take: rest.slice(0, Math.max(0, n)), pcs: pcs.map((b) => b.name), left: Math.max(0, n - rest.length), more: Math.max(0, rest.length - n) };
}
// what a body still has, by its sheet: flesh rises as a Zombie, bones as a Skeleton; a daemon, a swarm, a spirit or a thing never was one
export function bodyKind({ name = "", species = "", traits = [] } = {}) {
  const t = traits.map((x) => lc(x).replace(/\s*\(.*$/, "")), who = `${lc(name)} ${lc(species)}`;
  if (["daemonic", "swarm", "ethereal", "construct"].some((k) => t.includes(k))) return null;
  if (/\b(?:ghost|spirit|wraith|banshee|spectre|elemental|construct|daemon|golem|treeman|dryad|swarm)\b/.test(who)) return null;
  return /\bskeletons?\b/.test(who) ? "bones" : "flesh";
}

// ---------------------------------------------------------------- the words
const SMALL = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
export const numWord = (n) => SMALL[n] ?? String(n);
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const manyOf = (one, many = null) => many ?? (/wolf$/i.test(one) ? one.replace(/f$/i, "ves") : /(?:s|sh|ch|x|z)$/i.test(one) ? `${one}es` : /[^aeiou]y$/i.test(one) ? one.replace(/y$/i, "ies") : `${one}s`);
export const groupWord = (n, one, many = null) => `${numWord(n)} ${n === 1 ? one : manyOf(one, many)}`;
// what a record's creatures are called: {one, many} (Zombies and Skeletons of one cast are its Undead)
export function nounOf(rec) {
  const names = [...new Set((rec.creatures ?? []).map(String))];
  return names.length === 1 ? { one: names[0], many: manyOf(names[0]) } : { one: rec.undead ? "Undead" : "creature", many: rec.undead ? "Undead" : "creatures" };
}
export const whoseWords = (rec, n = (rec.tokens ?? []).length) => { const w = nounOf(rec); return `${cap(groupWord(n, w.one, w.many))} of ${rec.caster}`; };
// the table state's and the roster's line
export function statusLine(rec, n, now = {}) {
  if (rec.state === "rising") return `${cap(groupWord(rec.n, rec.one, rec.many))} of ${rec.caster} rise at the end of the Round`;
  if (rec.state === "animal") return `${rec.caster}'s ${rec.spell} waits for you: "> Do: summon animal ${rec.caster}, <creature>"`;
  const w = [whoseWords(rec, n), endWords(rec.ends, now)];
  if (rec.state === "control") w.push("nobody controls it yet: the caster's Test is owed");
  else if (rec.hold === "feral") w.push(`out of control: ${{ caster: "at its summoner first, then the nearest", gm: "as you see fit" }[rec.first] ?? "at the nearest creature"}`);
  else if (rec.hold === "still") w.push("it obeys nobody");
  else if (rec.hold === "order") w.push(rec.order ? `its one command: "${rec.order}"` : "obeys one command to the letter, then vanishes");
  else if (rec.players?.length) w.push("moved and rolled by their player");
  return w.join(", ");
}
// the cast's own answer: what came. f: {n, one, many, capped, creature, where, side, until, prone, rising, overflow, short, ...}
export function cameText(f) {
  const out = [];
  if (f.rising) out.push(`${cap(groupWord(f.n, f.one, f.many))} rise at the end of this Round ${f.where}, Prone, ${f.until}.`);
  else if (f.n > 0) out.push(`${cap(groupWord(f.n, f.one, f.many))} ${f.n === 1 ? "is" : "are"} here now${f.where ? `, ${f.where}` : ""}${f.prone ? `, Prone` : ""}, ${f.until}.`);
  if (f.short > 0) out.push(`${cap(numWord(f.short))} more found no free square on this map and did not come.`);
  if (f.capped) out.push("One extra batch at most: each step of the overcast table is bought once a cast.");
  if (f.who) out.push(f.who);
  return out.join(" ");
}
// what one that nobody controls does: the book's words for each
export const looseText = (first, caster) => (first === "gm" ? "What it does is yours to say: back to the Aethyr (\"> Do: summon end\"), at whoever comes too close, or at the word of the first with the wit to tell it."
  : `It attacks ${first === "caster" ? `${caster} first, then whoever is nearest` : "the nearest creature, whoever that is"}, until the spell ends${first === "caster" ? "" : " or it is destroyed"}: you play it.`);
export const whoText = ({ hold, pc = false, players = false, caster = "the caster", n = 1 }) => {
  const it = n === 1 ? "it" : "them", they = n === 1 ? "It is" : "They are";
  if (hold === "full") return pc ? `${they} ${caster}'s player's to move and roll${players ? "" : " (nobody plays them now: they hold their place and defend themselves)"}: never write "> Move:" or "> Attack:" for ${it}.`
    : `${they} yours to play, on ${caster}'s side.`;
  if (hold === "swarm") return `Code attacks with ${it} on ${n === 1 ? "its" : "their"} own turn; ${caster}'s Action and a Charm Animal Test send ${it} at someone else.`;
  if (hold === "mount") return `${they} ${caster}'s to ride.`;
  if (hold === "still") return `It obeys nobody: it may answer or not, as you play it.`;
  return "";
};
export const endedText = (rec, n, why) => { const w = nounOf(rec), g = n > 0 ? groupWord(n, w.one, w.many) : ""; return `${rec.spell} (${rec.caster}) is over: ${why}.${g ? ` ${cap(g)} ${rec.leaves === "remains" ? (n === 1 ? "falls and stays as remains" : "fall and stay as remains") : n === 1 ? "is gone" : "are gone"}.` : ""}`; };

// ---------------------------------------------------------------- the gold button of a player's cast
export function buttonLabel({ spell, row, kind = null, count = null, targets = [] }) {
  const n = count ? ` (${count})` : "";
  if (row.at === "area") return `${spell}: click where they rise${n}`;
  if (row.stirs) return `${spell}: ${kind === "move" ? "a free Move" : "a free Action"} for ${count ?? "them"}`;
  if (row.at === "target") return targets.length ? `${spell}: ${manyOf(kind)} on ${listNames(targets)}` : `${spell}: target someone (T), then pick the swarm`;
  return kind ? `${spell}: ${kind}` : `${spell}: call ${row.at === "bodies" ? "them up" : "it"}`;
}

// ---------------------------------------------------------------- a group's one turn (decision 3)
// Every creature keeps its own line on the tracker (its Conditions, its Round-end losses), and the first of a group's
// lines that still stands is the turn of them all. lines: [{id, group (its record) | null, from (the first Round it acts)
// | null, out (defeated)}] in tracker order; turned: has that group had its turn this Round? -> the ids passed over
export function passedOver(lines, { round = 1, turned = () => false } = {}) {
  const past = new Set(), led = new Set();
  for (const l of lines ?? []) {
    if (num(l.from) > round) { past.add(l.id); continue; }
    if (!l.group || l.out) continue;
    if (led.has(l.group) || turned(l.group)) past.add(l.id); else led.add(l.group);
  }
  return past;
}
// "the Skeletons of Cult Magus", "Cult Magus's Skeletons": whose group a line of the DM's names -> {what, caster} | null
export function groupNamed(text) {
  const t = String(text ?? "").replace(/[*_`’]/g, (c) => (c === "’" ? "'" : "")).trim().replace(/^(?:all\s+(?:of\s+)?)?(?:the\s+)?/i, "");
  const of = t.match(/^(?:\w+\s+)?([A-Za-z][\w' -]*?)\s+of\s+(.+)$/i), s = t.match(/^(.+?)'s?\s+([A-Za-z][\w -]*)$/);
  if (of) return { what: of[1].trim(), caster: of[2].trim() };
  return s ? { what: s[2].trim(), caster: s[1].trim() } : null;
}
// does a record answer to that name? The creature's name, its plural, "undead", "creatures"
export function answersTo(rec, what) {
  const w = lc(what), names = [...(rec.creatures ?? []), rec.one, rec.many].filter(Boolean).map(lc);
  return names.some((n) => w === n || w === lc(manyOf(n)) || n.startsWith(`${w} `) || w === lc(manyOf(n.split(" ")[0]))) || (rec.undead && /^(?:undead|dead)$/.test(w)) || /^(?:creatures?|summons?|group)$/.test(w) || w === lc(rec.spell);
}

// one digest line for a group's blows. blows: [{name, hit, part, lost, before, after, text (its own line, tag and sheets off), why
// (why it is not routine) | null}], tail: Round and next
export function blowsText({ whose, one = false, target, blows = [], notes = [], tail = "" }) {
  const hits = blows.filter((b) => b.hit), lost = hits.reduce((n, b) => n + num(b.lost), 0), odd = blows.filter((b) => b.why);
  const w = hits.filter((b) => b.before != null && b.after != null), first = w[0], last = w.at(-1);
  const parts = [`${whose} ${one ? "strikes" : "strike"} at ${target}: ${plural(blows.length, "blow")}, ${hits.length ? `${plural(hits.length, "hit")} (${hits.map((b) => `${b.name}: ${b.part || "body"}, ${plural(num(b.lost), "Wound")}`).join("; ")})` : "no hit"}.`];
  if (hits.length) parts.push(`${cap(plural(lost, "Wound"))} lost in all${first && last ? `, ${target}'s Wounds ${first.before} -> ${last.after}` : ""}.`);
  for (const b of odd) if (b.text) parts.push(b.text);
  return [...parts, ...notes, tail].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}

// ---------------------------------------------------------------- the DM's lines
// "> Do: summon ...", read by do_lines.py into {op, who, spell, creature, n, bones, at, order}
export const OPS = ["done", "bodies", "rites", "raise", "end", "animal", "order", "longer", "send"];
export const FORMS = ['"summon end <caster>[, <spell>]"', '"summon animal <caster>, <creature>"', '"summon done <token>"', '"summon order <token>, <the command>"', '"summon bodies <N> [skeletons] at <place>"',
  '"summon rites <name>"', '"summon raise <name>"', '"summon longer <caster>[, <spell>]"', '"summon send <caster> at <target>"'];

// ---------------------------------------------------------------- a caster's sheet on demand (the Scene Maker)
// "Necromancer", "Daemonologist": the short forms; "Witch", "Chaos Sorcerer" and "Spellcaster (<Lore>)" go the same way
export const CASTERS = { necromancer: "necromancy", daemonologist: "daemonology", witch: "witchcraft", "chaos sorcerer": "tzeentch", "hedge witch": "hedgecraft" };
export function casterLore(name) {
  const n = lc(name), m = n.match(/^spellcaster\s*\(([^)]+)\)$/);
  return CASTERS[n] ?? (m ? m[1].trim() : null);
}
