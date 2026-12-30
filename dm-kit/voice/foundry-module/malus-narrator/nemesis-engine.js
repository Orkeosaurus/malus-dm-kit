// Malus Narrator: nemesis traits for Orc and Goblin leaders, the rules (issue #98 Build 1, 2026-12-13).
// Brief: project-files/briefs/nemesis-traits.md. Tribes and Tribulations, "Orc and Goblin Nemeses": a chieftain has a
// Cunning, a Brutality and an Ambition trait, each rolled on a d10 column; a Cunning trait gives him an asset, each
// important step towards his Ambition one level of Luck (Core p. 140: at most his Fellowship Bonus), and a satisfying
// use of his Brutality a week in which his forces are free of Animosity.
// Pure: no Foundry, no dice of its own (the caller hands in a die), no book text (a trait's entry stays in the
// world's roll table; only its name is kept). Campaign-neutral: it knows no tribe, place or person.
// nemesis.js is its hands in Foundry; the DM Helper's `nemesis` action, its clocks, `pass`, `status` and `table` call it.

import { fireWords } from "./blast-engine.js";              // an Incendiary's hit in the held hit's line (#121)
import { plusOneOnDefence } from "./options-engine.js";

export const COLUMNS = ["cunning", "brutality", "ambition"];
export const TITLE = { cunning: "Cunning", brutality: "Brutality", ambition: "Ambition" };
export const TABLE_KEY = "orc-goblin-nemesis-traits";
export const ANIMOSITY_KEY = "orc-goblin-animosity";
export const NO_ASSET = "unimaginative";      // the plain Cunning result: his only plan is a frontal charge
export const LUCK_NO_SHEET = 2;               // no sheet tied yet: the Core Orc and Goblin both have Fellowship 20
export const STEPS = [3, 4];                  // an Ambition's clock has three or four steps (decision 5)
export const LABEL = "Nemesis traits (Tribes)";

const lc = (s) => String(s ?? "").trim().toLowerCase();
export const norm = (s) => lc(s).normalize("NFKC").replace(/[‘’ʼ`]/g, "'").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();
const plain = (html) => String(html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const clone = (o) => JSON.parse(JSON.stringify(o));

// ---------- the tables ----------
// A result's name is empty in the world: the entry is HTML, the trait's name first in bold ("<p><b>Sly:</b> ...").
export function traitName(html) {
  const s = String(html ?? "");
  const m = /<(b|strong)\b[^>]*>([\s\S]*?)<\/\1>/i.exec(s);
  const got = plain(m ? m[2] : s.split(/[:.]/)[0]).replace(/[:.\s]+$/, "").trim();
  return got && got.length <= 40 ? got : "";
}
// tables: [{id, name, key, column, results: [{id, lo, hi, html}]}] (every world roll table will do).
// -> {cunning, brutality, ambition, animosity, missing: [column names]}. By the wfrp4e key and column flag; a table
// whose name says "Nemesis Traits" and the column's word is the fallback. The three share their result ids, so a
// result is always named by table id plus result id.
export function findTables(tables = []) {
  const out = { missing: [] };
  for (const col of COLUMNS) {
    out[col] = tables.find((t) => lc(t.key) === TABLE_KEY && lc(t.column) === col)
      ?? tables.find((t) => /nemesis traits/i.test(t.name ?? "") && norm(t.name).split(" ").includes(col)) ?? null;
    if (!out[col]) out.missing.push(TITLE[col]);
  }
  out.animosity = tables.find((t) => lc(t.key) === ANIMOSITY_KEY) ?? tables.find((t) => norm(t.name) === "orc and goblin animosity") ?? null;
  return out;
}
export const isAnimosityTable = (t) => !!t && (lc(t.key) === ANIMOSITY_KEY || norm(t.name) === "orc and goblin animosity");
export function traitsOf(table) {
  return (table?.results ?? []).map((r) => ({ name: traitName(r.html), table: table.id, result: r.id, lo: Number(r.lo), hi: Number(r.hi) }));
}
function at(table, n) {
  return traitsOf(table).find((t) => n >= t.lo && n <= t.hi) ?? null;
}
// n different traits of one column, each by the die (1 to 10). A roll that gives a trait he has is rolled again.
export async function rollColumn(table, n, die, have = []) {
  const got = [], taken = new Set(have.map((t) => norm(t.name)));
  const all = traitsOf(table).filter((t) => t.name);
  if (!all.length) return { error: `"${table?.name ?? "the table"}" has no result whose name could be read` };
  const want = Math.min(n, all.filter((t) => !taken.has(norm(t.name))).length);
  for (let tries = 0; got.length < want && tries < 200; tries++) {
    const roll = Number(await die());
    const t = at(table, roll);
    if (!t?.name || taken.has(norm(t.name))) continue;
    taken.add(norm(t.name));
    got.push({ name: t.name, note: "", table: t.table, result: t.result, roll, how: "rolled" });
  }
  if (got.length < want) return { error: `the die never gave a new ${table?.name ?? "trait"} result` };
  return { traits: got };
}
// A column set from a book: ["Preferred Enemy (Dwarfs)", "Fortifier"]. Each name must be one on that column's table.
export function bookColumn(table, names, col) {
  const all = traitsOf(table).filter((t) => t.name), out = [];
  const list = Array.isArray(names) ? names : [names];
  for (const raw of list) {
    const m = /^\s*([^(]+?)\s*(?:\(([^)]*)\))?\s*$/.exec(String(raw ?? ""));
    const t = m && all.find((x) => norm(x.name) === norm(m[1]));
    if (!t) return { error: `"${raw}" is no ${TITLE[col]} trait. The ${TITLE[col]} column has: ${all.map((x) => x.name).join(", ")}.` };
    if (out.some((x) => norm(x.name) === norm(t.name))) continue;
    out.push({ name: t.name, note: (m[2] ?? "").trim(), table: t.table, result: t.result, roll: null, how: "book" });
  }
  if (!out.length) return { error: `traits.${col} is empty: leave the column out to roll it` };
  return { traits: out };
}

// ---------- the record ----------
const namesOf = (r) => [r.name, ...(r.aliases ?? [])].map(norm).filter(Boolean);
export function find(list, who) {
  const n = norm(who);
  if (!n) return null;
  return list.find((r) => lc(r.id) === lc(who)) ?? list.find((r) => norm(r.name) === n) ?? list.find((r) => namesOf(r).includes(n))
    ?? list.find((r) => norm(r.name).split(" ")[0] === n) ?? null;
}
export const alive = (r) => r?.status === "alive";
const traitText = (t) => `${t.name}${t.note ? ` (${t.note})` : ""}`;
export const columnText = (r, col) => (r.traits?.[col] ?? []).map(traitText).join(", ") || "none";
export const traitsText = (r) => COLUMNS.map((c) => `${TITLE[c]} ${columnText(r, c)}`).join("; ");
export const slugOf = (name) => norm(name).replace(/'/g, "").replace(/ /g, "-").slice(0, 80) || "leader";

// make: a (the call), tables (findTables' answer), die (async 1..10), ctx {day, date}. -> {rec} or {error}
export async function make(list, a, tables, die, ctx = {}) {
  const name = String(a.name ?? "").trim();
  if (!name) return { error: 'nemesis make needs name: "<the leader\'s name>"' };
  const aliases = (Array.isArray(a.aliases) ? a.aliases : a.aliases ? [a.aliases] : []).map((s) => String(s).trim()).filter(Boolean);
  for (const n of [name, ...aliases]) {
    const clash = list.find((r) => namesOf(r).includes(norm(n)));
    if (clash) return { error: `"${n}" is already ${clash.name}'s (${clash.id}, ${clash.status}): one set of traits a leader. ` +
      (alive(clash) ? `nemesis {op: "get", name: "${clash.name}"} shows him.` : `A successor needs his own name; a mistake is undone with nemesis {op: "forget", name: "${clash.name}"}.`) };
  }
  if (tables.missing?.length) return { error: `the Nemesis Traits table for ${tables.missing.join(", ")} was not found in the world (Tribes and Tribulations): stop and say so` };
  const rolls = a.rolls === undefined || a.rolls === null ? 1 : Number(a.rolls);
  if (![1, 2].includes(rolls)) return { error: "rolls is 1, or 2 for a Warlord (the book's own lists go in traits: {cunning: [...], ...})" };
  const given = a.traits && typeof a.traits === "object" ? a.traits : {};
  const odd = Object.keys(given).filter((k) => !COLUMNS.includes(lc(k)));
  if (odd.length) return { error: `traits has ${COLUMNS.join(", ")}; "${odd[0]}" is none of them` };
  const traits = {};
  for (const col of COLUMNS) {
    const from = Object.entries(given).find(([k]) => lc(k) === col)?.[1];
    const got = from !== undefined ? bookColumn(tables[col], from, col) : await rollColumn(tables[col], rolls, die);
    if (got.error) return { error: got.error };
    traits[col] = got.traits;
  }
  const n = Math.max(0, ...list.map((r) => Number(String(r.id).replace(/^n/, "")) || 0)) + 1;
  return { rec: { id: `n${n}`, name, aliases, card: a.card ? String(a.card).trim().toLowerCase() : "", actor: a.actor ? String(a.actor).trim() : "",
    source: String(a.source ?? "").trim() || `improvised ${ctx.date ?? ""}`.trim(), made: ctx.day ?? null, madeOn: ctx.date ?? "", status: "alive",
    traits, assets: [], clock: "", luck: 0, luckLog: [], calmUntil: null, calmLog: [], known: [] } };
}

const hasTrait = (r, col, name) => (r.traits?.[col] ?? []).find((t) => norm(t.name) === norm(String(name ?? "").replace(/\s*\(.*$/, "")));
export const anyTrait = (r, name) => COLUMNS.map((c) => hasTrait(r, c, name)).find(Boolean) ?? null;
export const needsAsset = (r) => (r.traits?.cunning ?? []).filter((t) => norm(t.name) !== NO_ASSET && !(r.assets ?? []).some((x) => norm(x.trait) === norm(t.name)));

// What is still to do for a living leader, each as the call that does it. clocks: the space's offstage clocks.
// folder: the space's NPC card folder as the DM names it (the sandbox's: sandbox\\npcs\\).
export function todo(r, clocks = [], folder = "npcs\\") {
  if (!alive(r)) return [];
  const out = [];
  for (const t of needsAsset(r)) out.push(`an asset for ${t.name}: nemesis {op: "asset", name: "${r.name}", trait: "${t.name}", asset: "<people, a place, a thing or knowledge>", source: "<owned book and page>"}`);
  if (!clockOf(r, clocks)) out.push(`his Ambition's clock (${columnText(r, "ambition")}): offstage {op: "add", nemesis: "${r.name}", name: "${r.name}", goal: "<what he is after>", source: "<book and page | made up>", steps: [<3 or 4 of {text, trace}>]}`);
  if (!r.card) out.push(`his card: write ${folder}${slugOf(r.name)}.md, then nemesis {op: "card", name: "${r.name}", card: "${slugOf(r.name)}"}`);
  return out;
}
export const clockOf = (r, clocks = []) => clocks.find((c) => c.id === r.clock && c.nemesis === r.id) ?? null;

export function asset(r, a) {
  const t = hasTrait(r, "cunning", a.trait);
  if (!t) return { error: `${r.name} has no Cunning trait "${a.trait ?? ""}"; his are: ${columnText(r, "cunning")}` };
  if (norm(t.name) === NO_ASSET) return { error: "Refused: Unimaginative brings no asset (Tribes: his only plan is a frontal charge); nothing was noted" };
  const text = String(a.asset ?? "").trim(), source = String(a.source ?? "").trim();
  if (!text) return { error: 'asset needs asset: "<people, a place, a thing or knowledge>"' };
  if (!source) return { error: 'asset needs source: the owned book and page its people or numbers come from, or "no numbers" (a place, a thing, knowledge). A stat block is never changed, and a book fight stays as written.' };
  r.assets = (r.assets ?? []).filter((x) => norm(x.trait) !== norm(t.name)).concat({ trait: t.name, text, source });
  return { line: `${r.name}'s asset for ${t.name}: ${text} (${source}).` };
}

// A satisfying use of his Brutality: his forces are free of Animosity for a week of the calendar, counted from the
// day of the act (so the last free day is day + week - 1). A new act starts the week again.
export function brutal(r, what, day, week) {
  const text = String(what ?? "").trim();
  if (!text) return { error: 'brutal needs what: "<the act, as his forces saw or heard of it>"' };
  if (!alive(r)) return { error: `${r.name} is ${r.status}` };
  const again = calm(r, day);
  r.calmUntil = day + Math.max(1, Number(week) || 8) - 1;
  r.calmLog = (r.calmLog ?? []).concat({ day, what: text });
  return { again, until: r.calmUntil };
}
export const calm = (r, day) => alive(r) && Number.isFinite(r.calmUntil) && day <= r.calmUntil;
// The lines for the days (from, to]: the first day his forces can squabble again.
export function calmEnds(list, from, to, dateText = (d) => `day ${d}`) {
  const out = [];
  for (const r of list) {
    if (!alive(r) || !Number.isFinite(r.calmUntil)) continue;
    const d = r.calmUntil + 1;
    if (d > from && d <= to) out.push({ d, line: `Nemesis ${r.name}: his week free of Animosity ended ${dateText(r.calmUntil)}. His forces can squabble again (Tribes, "Orc and Goblin Animosity").` });
  }
  return out;
}
export function animosityLines(list, day, dateText = (d) => `day ${d}`) {
  return list.filter((r) => calm(r, day)).map((r) => `${r.name}'s forces${r.aliases?.length ? ` (${r.aliases.join(", ")})` : ""} are free of Animosity until the end of ${dateText(r.calmUntil)} ` +
    "(a satisfying use of his Brutality, Tribes): do not roll it for them. The draw below is for another leader's group.");
}

export function known(r, trait, off = false) {
  const t = anyTrait(r, trait);
  if (!t) return { error: `${r.name} has no trait "${trait ?? ""}"; his are: ${traitsText(r)}` };
  r.known = (r.known ?? []).filter((n) => norm(n) !== norm(t.name));
  if (!off) r.known.push(t.name);
  return { name: t.name };
}

// ---------- Luck ----------
export const luckMax = (felBonus) => (Number.isFinite(Number(felBonus)) && felBonus !== null && felBonus !== "" ? Math.max(0, Number(felBonus)) : LUCK_NO_SHEET);
// A step of his Ambition's clock was reached: +1 Luck up to the maximum. -> the words to add to the step's line.
export function stepReached(r, { clock, step, day, max }) {
  if (!alive(r)) return ` (${r.name} is ${r.status}: no Luck.)`;
  const top = luckMax(max);
  if ((r.luck ?? 0) >= top) return ` ${r.name}'s Luck stays at ${r.luck} of ${top}, its maximum (Core p. 140).`;
  r.luck = (r.luck ?? 0) + 1;
  r.luckLog = (r.luckLog ?? []).concat({ clock, step, day });
  return ` A step towards his Ambition: ${r.name}'s Luck now ${r.luck} of ${top} (one Fortune point a session each, spent in the open).`;
}
export function setLuck(r, n, max) {
  const top = luckMax(max), v = Number(n);
  if (!Number.isInteger(v) || v < 0) return { error: "luck needs set: N (0 or more)" };
  if (v > top) return { error: `Refused: ${r.name}'s Luck stops at ${top} (${max === null || max === undefined ? "no sheet is tied, so the Core Orc and Goblin's Fellowship Bonus" : "his Fellowship Bonus"}, Core p. 140)` };
  r.luck = v;
  r.luckLog = (r.luckLog ?? []).concat({ set: v });
  return { luck: v, top };
}
export function end(r, status, why) {
  if (!["dead", "gone"].includes(lc(status))) return { error: 'end needs status: "dead" or "gone"' };
  r.status = lc(status);
  r.endedWhy = String(why ?? "").trim();
  return {};
}

// ---------- the lines ----------
const luckText = (r, max) => `Luck ${r.luck ?? 0}${max === undefined ? "" : ` of ${luckMax(max)}`}`;
// list: one line a leader
export function listLine(r, { day, dateText = (d) => `day ${d}`, clocks = [], max } = {}) {
  const bits = [`${r.name} (${r.id}${alive(r) ? "" : `, ${r.status}`})`, traitsText(r), luckText(r, max)];
  if (calm(r, day)) bits.push(`no Animosity until the end of ${dateText(r.calmUntil)}`);
  const left = todo(r, clocks);
  return "- " + bits.join("; ") + (left.length ? `. Still to do: ${left.map((l) => l.split(":")[0]).join(", ")}.` : ".");
}
// status: names and numbers only, no traits
export function statusLine(list, day, dateText = (d) => `day ${d}`) {
  const live = list.filter(alive);
  if (!live.length) return "";
  return "Nemeses: " + live.map((r) => `${r.name} (Luck ${r.luck ?? 0}${calm(r, day) ? `; no Animosity until ${dateText(r.calmUntil)}` : ""})`).join(", ");
}
// what the DM is handed when a prompt names him (the bridge keeps it beside his card's summary)
export function shortLine(r, opts = {}) {
  const { day, dateText = (d) => `day ${d}`, max } = opts;
  const parts = [`${r.name}, a nemesis (Tribes; the GM's secret): ${traitsText(r)}`];
  if (r.assets?.length) parts.push(`Assets: ${r.assets.map((x) => `${x.trait}: ${x.text}`).join("; ")}`);
  parts.push(`${luckText(r, max)}${r.luck ? ` (${r.luck} Fortune a session, spent in the open${opts?.session !== undefined ? `; ${fortuneLeft(r, opts.session)} left` : ""})` : ""}`);
  if (calm(r, day)) parts.push(`his forces are free of Animosity until the end of ${dateText(r.calmUntil)}`);
  parts.push(r.known?.length ? `The party knows: ${r.known.join(", ")}` : "The party knows none of his traits");
  if (!alive(r)) parts.push(`He is ${r.status}`);
  return parts.join(". ") + ".";
}
// his turn sheet in a fight; session: the table's session id (Build 2), so the line says what is left
export const turnLine = (r, session) => `Nemesis (Tribes): ${traitsText(r)}. Luck ${r.luck ?? 0}${r.luck
  ? `: Fortune left this session ${fortuneLeft(r, session)} of ${r.luck} ("> Do: luck ${r.name}, reroll | sl | act", as he would, in the open)` : ""}.`;

// ---------- Fortune (Build 2): a living leader has as many Fortune points a session as his Luck (Core p. 140) ----------
// The count spent is kept with the session it was spent in (the id of the session-start ready check, tests by code
// #90), so a new session starts full with nothing to reset.
export const SPENDS = { reroll: "a reroll", sl: "+1 SL", act: "to choose when he acts this Round" };
const spentIn = (r, session) => (r?.spent && r.spent.session === String(session ?? "") ? Number(r.spent.n) || 0 : 0);
export const fortuneLeft = (r, session) => (alive(r) ? Math.max(0, (Number(r.luck) || 0) - spentIn(r, session)) : 0);
export function spendFortune(r, session, how, day = null) {
  if (!alive(r)) return { error: `${r.name} is ${r.status}` };
  if (!SPENDS[how]) return { error: "luck is reroll, sl or act" };
  if (fortuneLeft(r, session) <= 0) return { error: `${r.name} has no Fortune left this session (Luck ${r.luck ?? 0})` };
  r.spent = { session: String(session ?? ""), n: spentIn(r, session) + 1 };
  r.spentLog = (r.spentLog ?? []).concat({ how, day, session: String(session ?? "") }).slice(-20);
  return { left: fortuneLeft(r, session) };
}
// a spend the system could not carry out: the point comes back
export function unspendFortune(r, session) {
  const n = spentIn(r, session);
  if (n > 0) { r.spent = { session: String(session ?? ""), n: n - 1 }; r.spentLog = (r.spentLog ?? []).slice(0, -1); }
}
// May this test take the spend? t: {failed, usedReroll, usedSL, landed} -> "" or why not (Core p. 171: a reroll is for
// a failed Test; one of each a Test; a hit that has landed stands)
export function spendRefusal(how, t) {
  if (how === "act") return "";
  if (!t) return "there is no roll of his in the chat to spend it on (a hidden roll cannot be rerolled in the open)";
  if (t.landed) return "that hit has landed: the dice stand";
  if (how === "reroll" && !t.failed) return "a Fortune reroll is for a failed Test, and his latest succeeded (sl adds +1 SL)";
  if (how === "reroll" && t.usedReroll) return "that Test was rerolled with Fortune already";
  if (how === "sl" && t.usedSL) return "that Test has its +1 SL from Fortune already";
  return "";
}
// the session's first prompt: who has how many ("" when nobody has any)
export function fortuneNames(list, session) {
  const have = list.filter((r) => fortuneLeft(r, session) > 0);
  return have.length ? `Nemeses' Fortune this session: ${have.map((r) => `${r.name} ${fortuneLeft(r, session)}`).join(", ")}.` : "";
}
// a lost defence held for his Fortune: the DM's line. f: {attacker, token, damage, loc, crit, defRoll, defTarget, defSL, atkSL,
// atkTarget, and for an Incendiary's hit ablaze, weapon (blast-engine.js fireFacts)}
export function holdLine(r, session, f) {
  const sl = (n) => `${Number(n) >= 0 ? "+" : ""}${Number(n) || 0} SL`;
  const fire = fireWords(f);   // its Ablaze is not less for +1 SL, so that helps only when it turns the hit aside
  const idle = fire && plusOneOnDefence({ atkSL: f.atkSL, defSL: f.defSL, atkTarget: f.atkTarget, defTarget: f.defTarget }) !== "aside";
  return `Held for a nemesis's Fortune: ${f.attacker}'s hit on ${f.token} (${fire || `${f.damage} damage to the ${f.loc}${f.crit ? ", a Critical" : ""}`}) has NOT landed yet. ` +
    `${r.name} lost his defence (${f.defRoll} against ${f.defTarget}, ${sl(f.defSL)}; the attack ${sl(f.atkSL)}) and has ${fortuneLeft(r, session)} Fortune left this session. ` +
    `As he himself would, never to save him or the fight: "> Do: luck ${r.name}, reroll"${f.defFailed ? "" : " (not open: his defence did not fail)"} or "> Do: luck ${r.name}, sl"${idle ? " (not enough to turn this hit aside)" : ""} ` +
    "spends one in the open and code works the result out again; written FIRST in your reply. Any reply without a luck line lets the hit land as rolled.";
}
// the card: the names only; the changing numbers stay in the record
export const cardText = (r) => traitsText(r);
// which leader a token is: the tied actor's name or his own
// A stat block is shared: an unlinked token of the same sheet is not him. tie: {card: the token's card, actor: the
// actor's name of a LINKED token only}.
export function forToken(list, names = [], tie = {}) {
  const ns = names.map(norm).filter(Boolean), card = lc(tie.card), actor = norm(tie.actor ?? "");
  return list.find((r) => alive(r) && (ns.includes(norm(r.name)) || (card && lc(r.card) === card) || (actor && r.actor && actor === norm(r.actor)))) ?? null;
}
// the bridge's copy: what it needs to hand the line over when a prompt names him or his forces
export function bridgeCopy(list, opts = {}) {
  return list.filter(alive).map((r) => ({ id: r.id, name: r.name, aliases: r.aliases ?? [], card: r.card ?? "", line: shortLine(r, { ...opts, max: opts.maxOf?.(r) }) }));
}
export const _test = { clone, at };
