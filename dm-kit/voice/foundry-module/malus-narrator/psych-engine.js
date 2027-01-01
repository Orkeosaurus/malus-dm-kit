// Malus Narrator: Psychology, the pure half (issue #91, brief project-files/briefs/psychology.md). How a Fear or a
// Terror starts: who causes what in whom (the creatures' own traits, and Size, Core p. 341), who is skipped, the one
// Fear a kind of creature gives, Broken from a failed Terror (Core p. 191), nearer or not (Fear's side rules, p. 190),
// and every word code says about it: the warning to the table, Broken's limit (p. 168), the fight-start part, the fact
// the DM's helper answers carry. No Foundry here: psych.js reads the world into the plain facts below and does what
// this file decides. Tests: tools/test/psych-engine.test.mjs. Generic: nothing here knows a campaign, a creature or a PC.
//
// A token, as this file reads one:
//   { id, name, kind (its actor: six goblins of one actor are one kind), side: 1 (the party's: a PC, a hireling, a
//     friendly token) | -1 (hostile) | 0 (neutral), size (1 Tiny .. 7 Monstrous, 3 Average), fear, terror (the traits'
//     ratings, 0 for none), hidden, held (the DM's "fear hold"), down (dead or out of it), pc, player (the PC's
//     player's name), away (a PC nobody in the game plays), immune (null, or why: "Immunity to Psychology"),
//     immuneUntil (a round number: spend reminders' Resolve mark, #99 Build 2), fearless: ["Fearless (Greenskins)"], swarm,
//     afraid: [kinds it has a Fear of now], overcame: [kinds whose Fear it beat this encounter], inTracker,
//     x, y, w, h (its box on the map, for nearer or not) }

export const FRIENDLY = 1, HOSTILE = -1, NEUTRAL = 0;
// the system's size keys (game.wfrp4e.config.actorSizeNums), for a sheet read without the system's own number
export const SIZE_NUMS = { tiny: 0, ltl: 1, sml: 2, avg: 3, lrg: 4, enor: 5, mnst: 6 };
const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const lc = (s) => String(s ?? "").trim().toLowerCase();
export const cap = (s) => { const t = String(s ?? "").trim(); return t ? t[0].toUpperCase() + t.slice(1) : t; };
export const listWords = (names) => {
  const all = [...new Set((names ?? []).filter(Boolean))];
  if (all.length <= 1) return all[0] ?? "";
  return `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`;
};
const KIND_WORD = { fear: "Fear", terror: "Terror" };
export const kindWord = (k) => KIND_WORD[k] ?? "Fear";

// ---------------------------------------------------------------- who causes what
// Size (Core p. 341): one step smaller, Fear; two or more, Terror; the rating is the number of steps.
export function sizeCause(steps) {
  const n = Math.floor(num(steps));
  if (n < 1) return null;
  return { kind: n >= 2 ? "terror" : "fear", rating: n, why: "size" };
}
// how many steps src is larger; none to or from a Swarm, which the Size trait's rules pass by (Core p. 342 and its errata)
const stepsOver = (src, victim) => (src?.swarm || victim?.swarm ? 0 : num(src?.size, 3) - num(victim?.size, 3));
// The creature's own trait: Terror over Fear from the same creature.
export function traitCause(src) {
  if (num(src?.terror) > 0) return { kind: "terror", rating: num(src.terror), why: "trait" };
  if (num(src?.fear) > 0) return { kind: "fear", rating: num(src.fear), why: "trait" };
  return null;
}
// A trait wins over Size where both apply and the trait's rating is not lower; else the higher rating wins; Terror
// wins over Fear from the same creature.
export function best(a, b) {
  if (!a || !b) return a ?? b ?? null;
  if (a.kind !== b.kind) return a.kind === "terror" ? a : b;
  if (a.rating !== b.rating) return a.rating > b.rating ? a : b;
  return a.why === "trait" ? a : b.why === "trait" ? b : a;
}
export const unlike = (a, b) => (a?.side === HOSTILE && b?.side === FRIENDLY) || (a?.side === FRIENDLY && b?.side === HOSTILE);
// What src causes in victim, sides and Size counted; null for nothing. A neutral token causes nothing by itself (the
// book's Size rule says aggressive; the DM starts it by a line if it turns on someone), and nobody tests for a friend.
export function causeIn(src, victim) {
  if (!src || !victim || src.id === victim.id || !unlike(src, victim)) return null;
  return best(traitCause(src), sizeCause(stepsOver(src, victim)));
}

// ---------------------------------------------------------------- who is skipped (the one place "immune now" is asked)
// null, or why this character takes no Fear or Terror now. round: the encounter's round, for Resolve's immunity
// (Core p. 171: until the end of the next round). Spend reminders Build 2 (#99) adds its mark as `immuneUntil`.
export function immuneNow(t, round = null) {
  if (t?.immune) return String(t.immune);
  if (t?.immuneUntil != null && (round == null || num(round) <= num(t.immuneUntil))) {
    return `immune until the end of round ${num(t.immuneUntil)} (Resolve)`;
  }
  return null;
}
// One victim against one cause from a kind: "test", or why not. {act: "test" | "skip" | "away" | "immune", why?}
export function victimAct(v, kind, round = null) {
  if (!v || v.down) return { act: "skip", why: "down" };
  if (v.hidden) return { act: "skip", why: "hidden" };
  const im = immuneNow(v, round);
  if (im) return { act: "immune", why: im };
  if ((v.afraid ?? []).includes(kind)) return { act: "skip", why: "afraid of it now" };
  if ((v.overcame ?? []).includes(kind)) return { act: "skip", why: "overcame it this encounter" };
  if (v.pc && v.away) return { act: "away" };
  return { act: "test" };
}

// ---------------------------------------------------------------- the list (a fight's start, a joiner, a token shown)
// tokens: every token on the scene. opts: {fight (a fight runs: a party-side source is tested by the hostile tokens in
// the tracker; else by none), sources (ids: only these start, a joiner or a token shown; null: all), victims (ids:
// only these test, a token that joined; null: all), round}.
// -> [{kind, rating, why, sourceId, sourceName, sourceKind, victims: [ids], away: [ids], immune: [{id, why}],
//      fearless: [{id, words}]}], one start for a kind of creature and what it causes at one rating, Terror first.
export function listStarts(tokens, opts = {}) {
  const all = [...(tokens ?? [])].filter((t) => t?.id);
  const only = (ids, id) => !ids || ids.includes(id);
  // each victim's one cause from each kind of source: the highest (Terror over Fear, then the rating)
  const picks = new Map();                          // `${victim.id}|${source kind}` -> {cause, src}
  for (const src of all) {
    if (src.hidden || src.held || src.down || src.side === NEUTRAL || !only(opts.sources, src.id)) continue;
    for (const v of all) {
      if (!only(opts.victims, v.id)) continue;
      if (src.side === FRIENDLY && !(opts.fight && v.inTracker)) continue;   // foes test in a fight, those in the tracker
      const c = causeIn(src, v);
      if (!c) continue;
      const key = `${v.id}|${src.kind}`, had = picks.get(key);
      const win = had ? best(had.cause, c) : c;
      if (!had || (win === c && (c.kind !== had.cause.kind || c.rating !== had.cause.rating))) picks.set(key, { cause: c, src, v });
    }
  }
  const starts = new Map();                         // `${source kind}|${kind}|${rating}` -> a start
  for (const { cause, src, v } of picks.values()) {
    const key = `${src.kind}|${cause.kind}|${cause.rating}`;
    let s = starts.get(key);
    if (!s) {
      s = { kind: cause.kind, rating: cause.rating, why: cause.why, sourceId: src.id, sourceName: src.name, sourceKind: src.kind,
        victims: [], away: [], immune: [], fearless: [] };
      starts.set(key, s);
    }
    place(s, v, src.kind, opts.round);
  }
  return [...starts.values()].filter((s) => s.victims.length || s.away.length || s.immune.length)
    .sort((a, b) => (a.kind === b.kind ? b.rating - a.rating : a.kind === "terror" ? -1 : 1));
}
function place(s, v, kind, round) {
  const a = victimAct(v, kind, round);
  if (a.act === "test") { s.victims.push(v.id); if (v.fearless?.length) s.fearless.push({ id: v.id, words: v.fearless.join(", ") }); }
  else if (a.act === "away") s.away.push(v.id);
  else if (a.act === "immune") s.immune.push({ id: v.id, why: a.why });
}

// A start the DM's line asks for ("> Do: fear 2, Troll[, on Miri and Lambert]"). source: a token or null (free
// words: sourceName). victims: the tokens named, or null for the party's side (every token on the scene whose side is
// the party's: each PC, the hirelings and the friendly NPCs with them; a neutral one is left out).
export function lineStart({ kind, rating, source = null, sourceName = null, tokens = [], victims = null, round = null } = {}) {
  const k = kind === "terror" ? "terror" : "fear";
  const src = source ?? null;
  const skind = src?.kind ?? `words:${lc(sourceName)}`;
  const s = { kind: k, rating: Math.max(1, Math.floor(num(rating, 1))), why: "line", sourceId: src?.id ?? null,
    sourceName: src?.name ?? String(sourceName ?? "").trim(), sourceKind: skind, victims: [], away: [], immune: [], fearless: [] };
  const who = victims ?? [...tokens].filter((t) => t.side === FRIENDLY && t.id !== src?.id);
  for (const v of who) place(s, v, skind, round);
  return s;
}
export const partySide = (tokens) => [...(tokens ?? [])].filter((t) => t.side === FRIENDLY);

// ---------------------------------------------------------------- the numbers
// A failed Terror test: Broken equal to the rating plus the SL below 0 (Core p. 191). A pass: none.
export function brokenFromTerror(rating, { ok, sl } = {}) {
  if (ok) return 0;
  return Math.max(1, Math.floor(num(rating, 1))) + Math.max(0, -Math.trunc(num(sl)));
}
// A nerve tested by a blow or a shot, no Psychology of the book's but the same Cool and the same Broken (#153, #154):
//   fled    one who flees and is hit by the free attack: 1 Broken, and 1 more for each SL below 0 (Core p. 165)
//   powder  one a Blackpowder weapon is aimed at, hit or miss: 1 Broken (Core p. 297)
export const NERVES = {
  fled: { difficulty: "challenging", a: "a", test: "Challenging (+0) Cool Test", page: 165, why: (by) => `hit by ${by} while fleeing` },
  powder: { difficulty: "average", a: "an", test: "Average (+20) Cool Test", page: 297, why: (by) => `shot at by ${by} with blackpowder` },
};
export const brokenFromNerve = (kind, result) => (kind === "fled" ? brokenFromTerror(1, result) : result?.ok ? 0 : 1);
// Fear's side rules ask "did it end nearer?": the gap between two boxes' centres before and after a move.
const centre = (b) => ({ x: num(b?.x) + num(b?.w) / 2, y: num(b?.y) + num(b?.h) / 2 });
export const dist = (a, b) => { const p = centre(a), q = centre(b); return Math.hypot(p.x - q.x, p.y - q.y); };
export function nearer(before, after, other, slack = 1) {
  return dist(after, other) < dist(before, other) - slack;
}
// The -1 SL against what one fears (Core p. 190). The system takes it off by itself only when the roll's first target
// has the very name its Fear keeps; code takes it off for another creature of the same kind (six goblins, one Fear).
// fears: [{kind, name}] the attacker's Fears now. systemTakes: whether the system counts its own with no dialog (the
// PC step's probe). -> -1 | 0. Never twice.
export function slAgainst(fears, target, { systemTakes = true } = {}) {
  const hit = (fears ?? []).find((f) => f?.kind && f.kind === target?.kind);
  if (!hit) return 0;
  if (systemTakes && (fears ?? []).some((f) => f?.name && f.name === target?.name)) return 0;
  return -1;
}

// ---------------------------------------------------------------- the words
// The warning, to the table, before any test window opens: what the creature causes and what a fail costs.
export function warning({ kind, rating, name }) {
  const who = cap(name) || "Something";
  const n = Math.max(1, Math.floor(num(rating, 1)));
  if (kind === "terror") return `${who} causes Terror ${n}: one Cool Test. A fail is Broken ${n}, more for each SL below 0. Then Fear ${n}.`;
  return `${who} causes Fear ${n}: an Extended Cool Test to ${n} SL. Until then, -1 SL against it and a Cool Test to go closer.`;
}
// What Broken stops, the same every time, in the book's terms (Core p. 168). A PC's line names their player: how they
// run or hide is that player's to say (Rule Zero). An NPC's is the DM's own to move.
export function brokenLimit({ name, n, pc = false, player = null }) {
  const head = `${name}: Broken ${Math.max(1, Math.floor(num(n, 1)))}. Their Move and Action go to getting away from the enemy and into hiding; -10 to any test that is not running or hiding.`;
  if (pc) return `${head} How they run or hide is ${player ? `${player}'s` : "their player's"} to say.`;
  return `${head} How it flees is yours to move ("> Move: ${name} ..., flee").`;
}
// One start's outcome as the DM reads it. names: id -> name. tested: [{id, state: "owed" | "rolled" | "away" |
// "refused", ok?, sl?, broken?, afraid?, overcame?}] what psych.js did for each victim.
export function startLine(s, tested = [], names = {}) {
  const nm = (id) => names[id] ?? id;
  const head = `${kindWord(s.kind)} ${s.rating}, ${s.sourceName || "something"}${s.why === "size" ? " (Size)" : ""}`;
  const owed = tested.filter((t) => t.state === "owed").map((t) => nm(t.id));
  const parts = [];
  if (owed.length) parts.push(`${listWords(owed)} test${owed.length === 1 ? "s" : ""} Cool`);
  for (const t of tested.filter((x) => x.state === "rolled")) parts.push(rolledWords(s, t, nm(t.id)));
  const away = [...s.away.map(nm), ...tested.filter((t) => t.state === "away").map((t) => nm(t.id))];
  if (away.length) parts.push(`${listWords(away)} not tested (no player of theirs in the game)`);
  for (const i of s.immune) parts.push(`${nm(i.id)} is ${/^immune\b/i.test(i.why) ? i.why : `immune (${i.why})`}`);
  for (const f of s.fearless) parts.push(`${nm(f.id)} has ${f.words} ("> Do: owed drop ${nm(f.id)}" if it covers this)`);
  for (const t of tested.filter((x) => x.state === "refused")) parts.push(`${nm(t.id)} could not be tested (${t.why ?? "no reason given"})`);
  return `${head}: ${parts.length ? parts.join("; ") : "nobody to test"}.`;
}
// An NPC's test, rolled in the open: "Goblin 1 broke (Broken 3)", "Goblin 2 held", "Goblin 3 is afraid", "overcame it".
export function rolledWords(s, t, name) {
  if (s.kind === "terror") {
    if (t.broken) return `${name} broke (Broken ${t.broken})`;
    return `${name} held`;
  }
  return t.overcame ? `${name} overcame it at once` : `${name} is afraid`;
}
// The part the "Combat started" message gains: each start's line, one after the other.
export const combatPart = (lines) => { const l = (lines ?? []).filter(Boolean); return l.length ? ` Fear and Terror, started by code: ${l.join(" ")}` : ""; };

// The fact the helper's answers carry for a creature (status, cast, open's bring), worked out the way a start is, so
// the two never disagree. party: the party's side on the scene. -> "" for a creature that causes nothing.
export function causesFact(src, party = []) {
  const t = traitCause(src);
  const bySize = new Map();                          // "terror|2" -> names
  for (const v of party) {
    const c = sizeCause(stepsOver(src, v));
    if (!c || (t && best(t, c) === t)) continue;
    const key = `${c.kind}|${c.rating}`;
    bySize.set(key, [...(bySize.get(key) ?? []), v.name]);
  }
  const out = [];
  if (t) out.push(`Causes ${kindWord(t.kind)} ${t.rating} (trait)`);
  for (const [key, who] of bySize) {
    const [k, r] = key.split("|");
    out.push(`${out.length ? "causes" : "Causes"} ${kindWord(k)} ${r} in ${listWords(who)} if it turns on them (Size)`);
  }
  return out.join("; ");
}

// ---------------------------------------------------------------- Terror's drama
// Once for a source in an encounter, with the warning and before the test windows: an animation on each Terror's
// creature (none at a hidden token, none for free words with no token) and one sting, however many Terrors start
// together. A Fear alone has neither. met: the source kinds whose Terror already showed this encounter.
export function drama(starts, met = []) {
  const fresh = (starts ?? []).filter((s) => s.kind === "terror" && !met.includes(s.sourceKind));
  const seen = new Set();
  const tokens = [];
  for (const s of fresh) if (s.sourceId && !seen.has(s.sourceId)) { seen.add(s.sourceId); tokens.push(s.sourceId); }
  return { sting: fresh.length > 0, tokens, met: [...new Set(fresh.map((s) => s.sourceKind))] };
}

// ---------------------------------------------------------------- the encounter's memory
// {overcame: {<victim key>: [kinds]}, met: [kinds whose Terror showed], warned: [`${kind}|${fear or terror}|${rating}`]}
// a victim's key: an actor's uuid without its dots, which Foundry takes for a path when it keeps the flag
export const memKey = (who) => String(who ?? "").replace(/\./g, "-");
export const emptyMemory = () => ({ overcame: {}, met: [], warned: [] });
export function remember(mem, { overcame = null, met = null, warned = null } = {}) {
  const m = { overcame: { ...(mem?.overcame ?? {}) }, met: [...(mem?.met ?? [])], warned: [...(mem?.warned ?? [])] };
  if (overcame) { const k = memKey(overcame.who); m.overcame[k] = [...new Set([...(m.overcame[k] ?? []), overcame.kind])]; }
  if (met) m.met = [...new Set([...m.met, ...met])];
  if (warned) m.warned = [...new Set([...m.warned, ...warned])];
  return m;
}

// ---------------------------------------------------------------- the DM's line, read again where it runs
// do_lines.py reads the line's shape; this checks what it sends: {op: "start" | "hold" | "free", kind, rating, source,
// on: [names] | null, difficulty, modifier, reason}. -> the same, cleaned, or {error}.
export const DIFFICULTIES = ["veasy", "easy", "average", "challenging", "difficult", "hard", "vhard"];
export function readLine(a = {}) {
  const op = lc(a.op) || "start";
  const source = String(a.source ?? "").trim();
  if (op === "hold" || op === "free") return source ? { op, source } : { error: `"fear ${op}" names no token` };
  if (op !== "start") return { error: `"${a.op}" is not start, hold or free` };
  const kind = lc(a.kind) === "terror" ? "terror" : lc(a.kind) === "fear" ? "fear" : null;
  if (!kind) return { error: "the line is neither fear nor terror" };
  const rating = Math.floor(num(a.rating, NaN));
  if (!(rating >= 1 && rating <= 10)) return { error: "the rating is a number from 1 to 10" };
  if (!source) return { error: "the line names nothing that causes it" };
  const difficulty = lc(a.difficulty) || "challenging";
  if (!DIFFICULTIES.includes(difficulty)) return { error: `"${a.difficulty}" is not a difficulty of the system` };
  return { op, kind, rating, source, on: Array.isArray(a.on) && a.on.length ? a.on.map((s) => String(s).trim()).filter(Boolean) : null,
    difficulty, modifier: Math.trunc(num(a.modifier)), reason: String(a.reason ?? "").trim() };
}
