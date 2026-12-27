// Malus Narrator: the Book of Grudges, the pure part (brief project-files/briefs/book-of-grudges.md; the rules: Dwarf
// Player's Guide, "Grudges"; Animosity and Hatred, Core p. 190). No Foundry here: grudges.js is the Foundry half,
// grudges-view.js draws the pages. Tests: tools/test/grudges-engine.test.mjs.
//
// A BOOK as this file takes it is { grudges, extra }:
//   grudges: the Dwarf module's own list at the actor flag wfrp4e-dwarfs.grudges, so its Dwarf Character Sheet and this
//     book are one. Each entry {offence, perpetrator, restitution, date, blood, resolved, ...}: we write only these, keep
//     every other field as found, and never reorder, shorten or reword the list by code;
//   extra: our own flag world.malusGrudges, for what the module has no field for: {notes, more, owed, session}.
//     notes: the pencil notes {id, offence, culprit, payment, blood, date}; more: per entry {i, key, payment, date, settled,
//     paid, xp, from}; owed: Fortune to take at the next session's start; session: {id, at, n}, new Grudges this session.
// Every function gives a new book back and leaves the one it was given alone; {error} is a sentence for the player.
import { SESSION_HOURS } from "./tests-engine.js";   // with no ready check in between, an evening is another session after this

export const MODULE = "wfrp4e-dwarfs", LIST = "grudges", EXTRA = "malusGrudges";
export const OWED = `flags.world.${EXTRA}.owed`;   // set to 0 by the session's start that took it (ready.js)
export const START = 3;              // Grudges a dwarf may start with, one of them a Blood Grudge at most
export const XP = 25, BLOOD_XP = 50; // a satisfied Grudge, a satisfied Blood Grudge
const ROW_MAX = 1000;                // the XP card's most in one row (panel/awards.py XP_MAX)

const one = (s) => String(s ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const cut = (s, n) => { const t = one(s); return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t; };
export const first = (name) => one(name).split(" ")[0] || "The dwarf";
// (an apostrophe inside a word stays: "Otto's brother" is not Otto)
const norm = (s) => one(s).toLowerCase().replace(/’/g, "'").replace(/[^\p{L}\p{N}' ]/gu, " ").replace(/(^| )'+|'+(?= |$)/g, "$1").replace(/\s+/g, " ").trim().replace(/^(?:the|an?) /, "");
const keyOf = (g) => `${norm(g?.offence)}|${norm(g?.perpetrator)}`;
const copy = (b) => ({ grudges: Array.isArray(b?.grudges) ? structuredClone(b.grudges) : [], extra: structuredClone(b?.extra ?? {}) });
const written = (g) => !!g && !!(one(g.offence) || one(g.perpetrator));

// ---------------------------------------------------------------- reading
// Our notes on entry i: by its words, else the ones kept for that place whose words are no longer in the list (the
// player reworded it on the Dwarf sheet).
function moreOf(b) {
  const more = Array.isArray(b?.extra?.more) ? b.extra.more : [], list = Array.isArray(b?.grudges) ? b.grudges : [];
  const keys = list.map(keyOf), used = new Set(), out = [];
  const take = (i, m) => { if (m) { used.add(m); out[i] = m; } };
  keys.forEach((k, i) => take(i, more.find((m) => m.key === k && m.i === i) ?? more.find((m) => m.key === k && !used.has(m))));
  keys.forEach((k, i) => { if (!out[i]) take(i, more.find((m) => m.i === i && !used.has(m) && !keys.includes(m.key))); });
  return out;
}

export function readBook(b) {
  const list = Array.isArray(b?.grudges) ? b.grudges : [], more = moreOf(b), extra = b?.extra ?? {};
  const entries = list.flatMap((g, i) => {
    if (!written(g)) return [];
    const m = more[i] ?? {}, settled = !!g.resolved, blood = !!g.blood;
    return [{ i, offence: one(g.offence), culprit: one(g.perpetrator), payment: one(g.restitution) || one(m.payment), blood, settled,
      date: one(g.date) || one(m.date), settledDate: settled ? one(m.settled) : "", paid: settled ? one(m.paid) : "", from: one(m.from),
      xpDue: settled && m.xp === false ? (blood ? BLOOD_XP : XP) : 0 }];
  });
  return { entries, open: entries.filter((e) => !e.settled), notes: [...(extra.notes ?? [])], owed: Number(extra.owed) || 0 };
}

// ---------------------------------------------------------------- pencil
// id: a note to write over (its day stays); none: a new one, dated date.
export function jot(b, { offence, culprit, payment, blood } = {}, { date = "", id = null } = {}) {
  if (!one(offence)) return { error: "Write what was done first." };
  const out = copy(b), notes = out.extra.notes ?? [], at = notes.findIndex((n) => n.id === id);
  const note = { offence: one(offence), culprit: one(culprit), payment: one(payment), blood: !!blood };
  if (at >= 0) notes[at] = { ...notes[at], ...note };
  else notes.push({ id: `n${1 + Math.max(0, ...notes.map((n) => Number(String(n.id).slice(1)) || 0))}`, ...note, date: one(date) });
  out.extra.notes = notes;
  return out;
}
export function rubOut(b, id) {
  const out = copy(b);
  out.extra.notes = (out.extra.notes ?? []).filter((n) => n.id !== id);
  return out;
}

// What a note still needs before it can go in ink (the book's entry holds all of it).
export const missing = (n) => [one(n?.culprit) ? "" : "who did it", one(n?.payment) || n?.blood ? "" : "what would settle it"].filter(Boolean);

// ---------------------------------------------------------------- ink
// How many went in ink this session: the same ready check (or none at all) and the same evening.
function inkedNow(extra, { session = null, now }) {
  const s = extra?.session;
  return s && (s.id ?? null) === session && now - Number(s.at) < SESSION_HOURS * 3600000 ? Number(s.n) || 0 : 0;
}
// What the picked notes would cost, in their order. ctx: {session: the ready check's id or null, now, fortune: the most
// Fortune the character starts a session with}. plan: [{id, how: "starting" | "free" | "fortune"}].
export function quote(b, ids, ctx) {
  const { entries, notes, owed } = readBook(b);
  const plan = [];                                       // each one fills the book: up to three there is a starting place
  let n = inkedNow(b?.extra, ctx), blood = entries.some((e) => e.blood);
  for (const note of notes.filter((x) => ids.includes(x.id))) {
    let how;
    if (entries.length + plan.length < START && !(note.blood && blood)) how = "starting";
    else { how = n === 0 ? "free" : "fortune"; n += 1; }
    blood ||= note.blood;
    plan.push({ id: note.id, how });
  }
  const cost = plan.filter((p) => p.how === "fortune").length;
  const short = notes.find((x) => ids.includes(x.id) && missing(x).length);
  const out = { plan, cost, left: Math.max(0, (Number(ctx.fortune) || 0) - owed) };
  if (short) out.error = `"${cut(short.offence, 60)}" still needs ${missing(short).join(" and ")}.`;
  else if (cost > out.left) {
    out.error = `Each extra Grudge costs 1 Fortune at the next session's start, and ${owed ? `${owed} is already owed out of` : "there is only"} ` +
      `${Number(ctx.fortune) || 0} Fortune. Pick fewer, or fold several into one Grudge.`;
  }
  return out;
}
export function ink(b, ids, ctx) {
  const q = quote(b, ids, ctx);
  if (!q.plan.length) return { error: "Pick at least one." };
  if (q.error) return { error: q.error };
  let out = copy(b);
  for (const { id } of q.plan) {
    const n = out.extra.notes.find((x) => x.id === id);
    out = add(out, { offence: n.offence, perpetrator: n.culprit, restitution: n.payment, date: n.date || one(ctx.date), blood: !!n.blood, resolved: false });
    out = rubOut(out, id);
  }
  const fresh = q.plan.filter((p) => p.how !== "starting").length;
  if (fresh) out.extra.session = { id: ctx.session ?? null, at: ctx.now, n: inkedNow(b.extra, ctx) + fresh };
  out.extra.owed = (Number(out.extra.owed) || 0) + q.cost;
  return { raw: out, cost: q.cost, plan: q.plan };
}
function add(b, g) {
  const out = copy(b);
  out.grudges.push(g);
  return remember(out, out.grudges.length - 1, { payment: g.restitution, date: g.date });
}
// Our notes on entry i written down, and every other entry's kept with the words and place it has now.
function remember(b, i, notes) {
  const more = moreOf(b);
  more[i] = { ...(more[i] ?? {}), ...notes };
  b.extra.more = b.grudges.flatMap((g, k) => (more[k] ? [{ ...more[k], i: k, key: keyOf(g) }] : []));
  return b;
}

// ---------------------------------------------------------------- settled, passed on, the XP
export function settle(b, i, { paid } = {}, { date = "" } = {}) {
  const e = readBook(b).entries.find((x) => x.i === i);
  if (!e) return { error: "That Grudge is not in the book." };
  if (e.settled) return { error: "It is already settled." };
  if (!one(paid)) return { error: e.blood ? "Write who slew them: you, or an ally or kin for you." : "Write what was paid." };
  const out = copy(b);
  out.grudges[i] = { ...out.grudges[i], resolved: true };
  return { raw: remember(out, i, { settled: one(date), paid: one(paid), xp: false }) };
}
export function passOn(b, i, heir) {
  const e = readBook(b).open.find((x) => x.i === i);
  if (!e) return { error: "That Grudge is not open." };
  if (!one(heir)) return { error: "Write who it passes to." };
  const out = copy(b), mine = moreOf(out)[i] ?? {};
  out.extra.more = (out.extra.more ?? []).filter((m) => m.key !== keyOf(out.grudges[i]) || m.i !== i);
  out.grudges[i] = { ...out.grudges[i], perpetrator: one(heir) };
  return { raw: remember(out, i, { ...mine, from: e.culprit }) };
}
// An XP award went on the sheet: the settled Grudge its reason names is paid, as short as the DM's own line names it
// ("a Grudge settled: Otto"). null: it was about no Grudge in this book, or it does not say which of several.
export function markXp(b, reason) {
  const r = one(reason);
  if (!/\bgrudge/i.test(r) || /\bparty grudge/i.test(r)) return null;
  const due = readBook(b).entries.filter((e) => e.xpDue), blood = /\bblood grudge/i.test(r), kind = due.filter((e) => e.blood === blood);
  const words = ` ${norm(r)} `, whole = (e) => !!e.culprit && words.includes(` ${norm(e.culprit)} `);
  const name = one(/(?::|\bagainst\b)\s*(?:against\s+)?([^,;(]+)/i.exec(r)?.[1]);
  const hit = kind.find(whole) ?? due.find(whole) ?? (name ? culprit(kind, name).hit ?? culprit(due, name).hit : due.length === 1 ? due[0] : null);
  return hit ? remember(copy(b), hit.i, { xp: true }) : null;
}

// ---------------------------------------------------------------- whose name is it
const names = (xs) => [...new Set(xs.map((e) => e.culprit).filter(Boolean))].join(", ") || "none";
const against = (e) => cut(e.culprit, 60) || "nobody named";
// two open against one and the same: the Blood Grudge, since its Hatred goes before Animosity
const gravest = (hits) => hits.find((e) => e.blood) ?? hits[0] ?? null;
// The open Grudge a name on the DM's line means: exactly, else at the start, else whole words inside it.
export function culprit(open, name) {
  const n = norm(name), of = (f) => open.filter((e) => n && f(` ${norm(e.culprit)} `));
  const hits = [of((c) => c.trim() === n), of((c) => c.startsWith(` ${n} `)), of((c) => c.includes(` ${n} `))].find((h) => h.length) ?? [];
  if (new Set(hits.map((h) => norm(h.culprit))).size > 1) return { error: `${hits.length} open Grudges that answer to "${one(name)}": ${names(hits)}; name one in full` };
  return hits.length ? { hit: gravest(hits) } : { error: `no open Grudge against "${one(name)}" (open: ${names(open)})` };
}
// The open Grudge a figure on the map answers to, by its name without its number, or null. A name of one word must open
// or close the culprit's own ("Goblin" in "a goblin from the Red Eye tribe"), never stand in the middle of it.
export function known(open, tokenName) {
  const t = norm(tokenName).replace(/ \d+$/, "");
  if (t.length < 3) return null;
  const same = (a, b) => a === b || `${a}s` === b || a === `${b}s`;
  return gravest(open.filter((e) => {
    const c = norm(e.culprit), head = norm(one(e.culprit).split(/[,;(]| (?:from|of|who|with|in) /i)[0]).split(" ");
    if (!c) return false;
    if (same(c, t) || ` ${t} `.startsWith(` ${c} `)) return true;
    return t.includes(" ") ? ` ${c} `.includes(` ${t} `) : same(head[0], t) || same(head.at(-1), t);
  }));
}

// ---------------------------------------------------------------- meeting a culprit (Core p. 190)
export const traitOf = (blood) => (blood ? "Hatred" : "Animosity");
export const whyText = ({ culprit: c, blood }) => `${blood ? "a Blood Grudge" : "a Grudge"} against ${cut(c, 60) || "them"} (${traitOf(blood)})`;
export const HUSH = "In the story never quote or name the book: the others at the table do not read it.";
export function outcome({ name, culprit: c, blood, ok }) {
  const who = first(name), them = cut(c, 60) || "the culprit";
  if (ok) {
    return (blood ? `${who} holds the Hatred down for this encounter, though they never deal with ${them} by choice. If things change, call the Test again.`
      : `${who} holds it down for this encounter: grumbling and spitting at most, and -20 to their Fellowship Tests toward ${them}. If things change, call the Test again.`) + ` ${HUSH}`;
  }
  return (blood ? `${who} is subject to Hatred: the rule has them set about destroying ${them} at once, by the quickest and deadliest way there is; +1 SL on combat Tests against ${them}, ` +
      `and Fear and Intimidate from ${them} do nothing (not Terror). It ends when ${them} is dead or out of sight, or ${who} is Unconscious; `
    : `${who} is subject to Animosity: the rule has them go for ${them} at once, with insults or fists as fits; +1 SL on Tests to attack ${them} socially or mentally. ` +
      `It ends when ${them} is pacified or gone, ${who} is Stunned or Unconscious, or Fear, Terror or another Psychology takes over; `) +
    "the player may Test again at each Round's end. Say what the rule asks, then stop: their player says what they do. " + HUSH;
}

// ---------------------------------------------------------------- a dead dwarf's legacy
// log: the sheet's experience log ({amount, reason, type}). Character creation's XP is on the sheet but not in the log
// (read on the PC 2026-12-27), so an empty log means none was earned in play (unlogged: what the sheet has all the same);
// nor was what an earlier dwarf left. Rounded down to 5, the least the XP card gives (panel/awards.py): the book says nothing of it.
export function legacy({ log, total, book: b }) {
  const rows = (Array.isArray(log) ? log : []).filter((r) => r?.type === "total" && Number.isFinite(Number(r.amount)));
  const earned = Math.max(0, rows.filter((r) => !/\b(?:character|char)[ -]?(?:creation|gen)|\blegacy \(Dwarf book/i.test(String(r.reason ?? "")))
    .reduce((s, r) => s + Number(r.amount), 0));
  const bad = readBook(b).open, blood = bad.filter((e) => e.blood).length, open = bad.length - blood;
  const less = open * XP + blood * BLOOD_XP;
  return { earned, unlogged: rows.length ? 0 : Number(total) || 0, open, blood, less, xp: Math.max(0, Math.floor((Math.floor(earned / 2) - less) / 5) * 5) };
}
export function legacyRows(heir, dead, xp) {
  const parts = [];
  for (let left = xp; left > 0; left -= ROW_MAX) parts.push(Math.min(left, ROW_MAX));
  return parts.map((n, i) => `> Do: xp ${heir}, +${n}, ${dead}'s legacy (Dwarf book, Unresolved Grudges)${parts.length > 1 ? `, part ${i + 1}` : ""}`);
}
// The dead dwarf's open Grudges in their kin's book, whole. One already there (the same words) is not written twice.
export function inherit(b, dead) {
  let out = copy(b);
  const have = new Set(out.grudges.map(keyOf)), from = copy(dead), more = moreOf(from);
  for (const e of readBook(from).open) {
    const g = from.grudges[e.i];
    if (have.has(keyOf(g))) continue;
    out.grudges.push(g);
    out = remember(out, out.grudges.length - 1, { ...(more[e.i] ?? {}) });
  }
  return out;
}

// ---------------------------------------------------------------- the DM's lines
const grudgeWords = (e) => `against ${against(e)}, "${cut(e.offence, 90)}"${e.blood ? " (Blood Grudge)" : ""}` +
  (e.payment && !e.settled ? ` (settled by: ${cut(e.payment, 60)})` : "");
export function unpaidLine(b) {
  const due = readBook(b).entries.filter((e) => e.xpDue);
  return due.length ? `Settled, XP not given yet: ${due.map((e) => `against ${against(e)} (${e.xpDue})`).join("; ")}.` : null;
}
// books: [{name, book}] of the dwarfs in the game. One line for the DM Helper's status, or null.
export function statusLine(books) {
  const parts = books.flatMap(({ name, book: b }) => {
    const { open } = readBook(b), due = unpaidLine(b);
    return open.length || due ? [`${first(name)} bears ${open.length || "none open"}${open.length ? `: ${open.map(grudgeWords).join("; ")}` : ""}.${due ? ` ${due}` : ""}`] : [];
  });
  return parts.length ? `Book of Grudges (yours alone): ${parts.join(" ")} ${HUSH} Say "a Cool Test is open", not why.` : null;
}
// What a change of the book means for the DM: [] or one sentence for each new, settled, passed on or renamed Grudge.
export function changes(name, before, after) {
  const was = new Map(readBook(before).entries.map((e) => [e.i, e])), who = `${first(name)}'s player`, out = [];
  for (const e of readBook(after).entries) {
    const w = was.get(e.i), what = `"${cut(e.offence, 90)}"`;
    if (!w?.offence) {
      if (e.offence && !e.settled) out.push(`${who} wrote a new Grudge: ${grudgeWords(e)}.`);
    } else if (!w.settled && e.settled) {
      out.push(`${who} settled the ${e.blood ? "Blood Grudge" : "Grudge"} against ${against(e)}, ${what}${e.paid ? `: ${cut(e.paid, 120)}` : ""}.` +
        (e.xpDue ? ` Propose its ${e.xpDue} XP at the night's end.` : ""));
    } else if (!e.settled && norm(w.culprit) !== norm(e.culprit)) {
      out.push(e.from && norm(e.from) === norm(w.culprit) ? `${first(name)}'s Grudge for ${what} passed on from ${against(w)} to ${against(e)}.`
        : `${first(name)}'s Grudge for ${what} is now against ${against(e)} (it said ${against(w)}).`);
    }
  }
  return out;
}

// ---------------------------------------------------------------- the actor's two flags
// Read straight off the document: the Dwarf module's scope throws through getFlag where that module is off.
export const bookOf = (actor) => ({ grudges: actor?.flags?.[MODULE]?.[LIST], extra: actor?.flags?.world?.[EXTRA] });
export const keepsBook = (actor) => { const b = bookOf(actor); return !!b.extra || readBook(b).entries.length > 0; };
export const isDwarf = (actor) => /dwarf/i.test(String(actor?.system?.details?.species?.value ?? "")) || /Dwarf/.test(String(actor?.flags?.core?.sheetClass ?? ""));
export const writeOf = (b) => ({ [`flags.${MODULE}.${LIST}`]: b.grudges, [`flags.world.${EXTRA}`]: b.extra });
