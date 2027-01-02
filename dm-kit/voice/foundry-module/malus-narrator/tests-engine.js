// Malus Narrator: the test engine, the pure part (2026-12-13, issue #90 Build 1, brief project-files/briefs/tests-by-code.md).
// The one place in our code that gives a test to a character because a rule demands it (CONTEXT.md, "Test engine"). No
// Foundry here: from plain data it answers who rolls a test, what the owed list holds, what the player's button and the
// DM's lines say, how a plain d100 against a number comes out, and what a PC's Fortune goes back to at a session's start.
// Build 2 (2026-12-15): the test line's new endings (against, for them, hidden, extended N), the Opposed Test's outcome
// (Core p. 153, Size p. 341), the Extended Test's running total (p. 154) and the unseen roll's allow-list and answer.
// tests.js does the Foundry calls. Tests: tools/test/tests-engine.test.mjs.
// Rule Zero: nothing here rolls or fails a PC's test. Campaign-neutral: no scene, actor or plot name in this file.

const lc = (s) => String(s ?? "").trim().toLowerCase();
const one = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const cap = (s) => String(s ?? "").replace(/^./, (c) => c.toUpperCase());
const signed = (n) => `${Number(n) >= 0 ? "+" : ""}${Number(n) || 0}`;
const join = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0] ?? "");

// ---------------------------------------------------------------- how badly a test failed
// Criticals & Fumbles on every Test (Core p. 153; a table rule since 2026-11-28): a test that fails on a double, or rolls 99
// or 100, is an Astounding Failure whatever its SL; so is -6 SL or worse (p. 152). The system says so only in the words on
// its card: its own outcome is "success" or "failure". So a rule whose book names an Astounding Failure asks here.
// result: {ok, sl, roll?}, a test's as tests.js hands it on
export function fumbled(result) {
  const n = Number(result?.roll) || 0;
  return !!result && !result.ok && (n >= 99 || (n > 0 && n % 11 === 0));
}
export const astounding = (result) => !!result && !result.ok && (Number(result.sl) <= -6 || fumbled(result));
// "-2 SL"; "-1 SL, a Fumble on 55: an Astounding Failure" where the SL alone does not show it
export const failWords = (r) => `${Number(r?.sl) || 0} SL${fumbled(r) && !(Number(r.sl) <= -6) ? `, a Fumble on ${r.roll}: an Astounding Failure` : ""}`;

// The system's difficulty keys (WFRP4e config.difficultyModifiers) and the words the DM may write for them.
export const DIFFICULTY = { veasy: 60, easy: 40, average: 20, challenging: 0, difficult: -10, hard: -20, vhard: -30 };
const DIFF_WORDS = { "very easy": "veasy", veasy: "veasy", easy: "easy", average: "average", challenging: "challenging",
  difficult: "difficult", hard: "hard", "very hard": "vhard", vhard: "vhard" };
const DIFF_LABEL = { veasy: "Very Easy", easy: "Easy", average: "Average", challenging: "Challenging", difficult: "Difficult",
  hard: "Hard", vhard: "Very Hard" };
// "Very Hard", "very hard (-30)", "vhard" -> "vhard"; nothing -> "challenging"; a word that is none -> null
export function difficultyKey(word) {
  const w = lc(word).replace(/\s*\([^)]*\)\s*$/, "").replace(/\s+/g, " ");
  if (!w) return "challenging";
  return DIFF_WORDS[w] ?? null;
}

// The difficulty in the parts of a "> Test" line after the test's name (#162). A part that is one by itself, with or without its
// number ("Hard", "Hard (-20)", "Average (+20) in this light"), is the DM's; the last one written stands. A part that only opens
// with such a word ("hard to see through the fog", "difficult ground") is a reason: it sets the difficulty only on a line that
// names none by itself. -> {difficulty: the system's key ("challenging" when none), at: that part's index or -1}
const DIFF_OPENS = new RegExp(`^(${Object.keys(DIFF_WORDS).sort((a, b) => b.length - a.length).join("|")})\\b`, "i");
const DIFF_ALONE = /^\s*(?:\(|[+-]\s*\d|[.!]*$)/;
const diffOpens = (part) => { const p = one(String(part ?? "").replace(/[−–]/g, "-")), m = DIFF_OPENS.exec(p); return m ? { key: DIFF_WORDS[lc(m[1])], alone: DIFF_ALONE.test(p.slice(m[0].length)) } : null; };
export const isDifficulty = (part) => !!diffOpens(part)?.alone;
export function lineDifficulty(parts) {
  const read = [...(parts ?? [])].map((p, at) => ({ at, d: diffOpens(p) })).filter((x) => x.d);
  const pick = read.filter((x) => x.d.alone).at(-1) ?? read.at(-1);
  return pick ? { difficulty: pick.d.key, at: pick.at } : { difficulty: "challenging", at: -1 };
}

// The characteristics by the names the DM may write: the system's keys.
export const CHARS = { "weapon skill": "ws", ws: "ws", "ballistic skill": "bs", bs: "bs", strength: "s", s: "s", toughness: "t",
  t: "t", initiative: "i", i: "i", agility: "ag", ag: "ag", dexterity: "dex", dex: "dex", intelligence: "int", int: "int",
  willpower: "wp", wp: "wp", fellowship: "fel", fel: "fel" };
export const CHAR_LABEL = { ws: "Weapon Skill", bs: "Ballistic Skill", s: "Strength", t: "Toughness", i: "Initiative", ag: "Agility",
  dex: "Dexterity", int: "Intelligence", wp: "Willpower", fel: "Fellowship" };
export const charKey = (name) => CHARS[lc(name).replace(/\s+test$/, "")] ?? null;

// A roll the DM asks for by name that is an attack: those are "> Attack:" lines (the fight engine), never the test engine.
export function isAttack(name) {
  return /^(?:an?\s+)?(?:attack|melee|ranged|shoot|shot|strike)\b/.test(lc(name).replace(/\s+test$/, ""));
}

// A skill on a sheet by the name asked for. skills: [{name, advances}]. {name}: that very name, else the one kind of it
// that is there ("Melee" -> "Melee (Basic)"), of several the one with advances. {many}: two kinds or more have advances, the
// best first, and the name does not say which (#220). {}: not on the sheet, or no kind has advances: its characteristic.
export function pickSkill(skills, want) {
  const w = lc(want).replace(/\s+test$/, ""), all = [...(skills ?? [])];
  if (!w) return {};
  const adv = (s) => (s.advances == null ? 1 : Number(s.advances) || 0);      // (not known: as if it had some)
  const plain = all.find((s) => lc(s.name) === w), kinds = all.filter((s) => lc(s.name).startsWith(w + " ("));
  const able = kinds.filter((s) => adv(s) > 0).sort((x, y) => adv(y) - adv(x));
  if (plain && (!able.length || Number(plain.advances) > 0)) return { name: plain.name };
  if (able.length > 1) return { many: able.map((s) => s.name) };
  const one = able[0] ?? (kinds.length === 1 ? kinds[0] : null);
  return one ? { name: one.name } : {};
}
const orList = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : l.join(""));
// who: [{name, many}]: whose sheet has several kinds of the Skill a line names
export const kindsText = (who) => who.map((p) => `${first(p.name) || "Someone"} has ${orList(p.many)}`).join("; ");
export const whichLine = ({ line, who }) => `[Test, from the DM Helper.] "${one(line)}" does not say which: ${kindsText(who)}. Nobody has rolled it. ` +
  "Write the line again with the one that fits what they do and where. Nobody typed this.";

// ---------------------------------------------------------------- a test's spec
// A rule's own options for the system's test, the ones the system reads from a test's context (Corruption #92):
// corruption: the exposure's strength, so the system works out and writes the points (test-wfrp4e.js
// handleCorruptionResult); mutate: the test for mutation over the limit (handleMutationResult). Nothing else rides.
const STRENGTHS = ["minor", "moderate", "major"];
export function cleanOptions(o) {
  const out = {};
  if (STRENGTHS.includes(lc(o?.corruption))) out.corruption = lc(o.corruption);
  if (o?.mutate === true) out.mutate = true;
  return Object.keys(out).length ? out : undefined;
}
// What a caller hands giveTest, made plain: {skill | characteristic | extended | target, difficulty, modifier, slBonus,
// why, title, asker, data, scope, hidden, turn, options}, or {error}. Exactly one of the four says what is rolled. title:
// what the test's card says in the why's place, when the why is for its player and the DM alone (the Book of Grudges).
export function cleanSpec(spec) {
  const s = spec ?? {};
  const what = ["skill", "characteristic", "extended", "target"].filter((k) => s[k] !== undefined && s[k] !== null && s[k] !== "");
  if (what.length !== 1) return { error: "a test names one of skill, characteristic, extended or target" };
  const out = { why: one(s.why).slice(0, 120), asker: one(s.asker).slice(0, 40) || null, data: s.data ?? null,
    scope: one(s.scope) || null, hidden: !!s.hidden, turn: s.turn !== false };
  const difficulty = difficultyKey(s.difficulty);
  if (!difficulty) return { error: `"${s.difficulty}" is not a difficulty (${Object.values(DIFF_LABEL).join(", ")})` };
  out.difficulty = difficulty;
  out.modifier = Math.trunc(Number(s.modifier ?? s.mod) || 0);
  out.slBonus = Math.trunc(Number(s.slBonus) || 0);
  const options = cleanOptions(s.options);
  if (options) out.options = options;
  if (one(s.title)) out.title = one(s.title).slice(0, 80);
  if (what[0] === "skill") {
    const key = charKey(s.skill);
    if (key) out.characteristic = key; else out.skill = one(s.skill).replace(/\s+test$/i, "");
  } else if (what[0] === "characteristic") {
    const key = charKey(s.characteristic);
    if (!key) return { error: `"${s.characteristic}" is not a characteristic` };
    out.characteristic = key;
  } else if (what[0] === "extended") out.extended = String(s.extended);
  else {
    const t = Number(s.target);
    if (!Number.isFinite(t) || t < 1 || t > 200) return { error: "target is a number from 1 to 200" };
    out.target = Math.trunc(t);
  }
  return out;
}

// What a test is called: the skill, the characteristic's name, the Extended Test's own name, or "d100 against 35".
export function testName(test, extendedName) {
  const t = test ?? {};
  if (t.skill) return t.skill;
  if (t.characteristic) return CHAR_LABEL[t.characteristic] ?? cap(t.characteristic);
  if (t.extended) return one(extendedName ?? t.name) || "Extended Test";
  if (t.target != null) return `d100 against ${t.target}`;
  return "a test";
}
// "Hard (-20)", "Challenging (+0), -10 more": said only where it is not plain Challenging
export function difficultyText(test) {
  const t = test ?? {};
  const d = t.difficulty && t.difficulty !== "challenging" ? `${DIFF_LABEL[t.difficulty]} (${signed(DIFFICULTY[t.difficulty])})` : "";
  const m = Number(t.modifier) ? `${signed(t.modifier)}` : "";
  return [d, m].filter(Boolean).join(", ");
}

// ---------------------------------------------------------------- who rolls
// "npc": rolled by code at once, in the open (no player owns it, a hireling, a creature). "player": it opens in the
// window that plays the PC and is owed until rolled. "away": the PC's player is not in the game: nothing opens, nothing
// is rolled, the caller says so.
export function whoRolls({ pc, window: w }) {
  if (!pc) return "npc";
  return w ? "player" : "away";
}

// ---------------------------------------------------------------- the owed list
// An entry: {id, actorId, actorUuid, name, space, test: {skill | characteristic | extended, name, difficulty, modifier,
// slBonus, options?}, why, asker, data, scope, turn, at}. The list is a world setting (tests.js), so it survives a reload.
export function entryOf({ id, actor, spec, space = "campaign", at = 0, extendedName = null }) {
  const test = { difficulty: spec.difficulty, modifier: spec.modifier, slBonus: spec.slBonus };
  for (const k of ["skill", "characteristic", "extended"]) if (spec[k] != null) test[k] = spec[k];
  if (spec.options) test.options = { ...spec.options };
  if (spec.title) test.title = spec.title;
  test.name = testName(test, extendedName);
  return { id: String(id), actorId: actor.id, actorUuid: actor.uuid ?? null, name: one(actor.name), space, test, why: spec.why ?? "",
    asker: spec.asker ?? null, data: spec.data ?? null, scope: spec.scope ?? null, turn: spec.turn !== false, at: Number(at) || 0 };
}
const same = (a, b) => a.actorId === b.actorId && lc(a.test?.name) === lc(b.test?.name) && lc(a.why) === lc(b.why)
  && (a.asker ?? null) === (b.asker ?? null);
// Add an entry. The same test for the same reason from the same rule is owed once: the standing entry is kept.
// {list, entry: the one that stands, added}
export function addOwed(list, entry) {
  const all = [...(list ?? [])];
  const old = all.find((e) => same(e, entry));
  if (old) return { list: all, entry: old, added: false };
  return { list: [...all, entry], entry, added: true };
}
// The entries a question means: {id?, actorId?, asker?, scope?, space?, test?: a test's name or its start}.
export function findOwed(list, q = {}) {
  const t = lc(q.test).replace(/\s+test$/, "");
  return [...(list ?? [])].filter((e) => (q.id == null || e.id === String(q.id))
    && (q.actorId == null || e.actorId === q.actorId)
    && (q.asker == null || e.asker === q.asker)
    && (q.scope == null || e.scope === q.scope)
    && (q.space == null || e.space === q.space)
    && (!t || lc(e.test?.name) === t || lc(e.test?.name).startsWith(t + " (") || lc(e.why).includes(t)));
}
// Drop what a question means. A question that names nothing drops nothing. {list, dropped}
export function dropOwed(list, q = {}) {
  const named = ["id", "actorId", "asker", "scope", "test"].some((k) => q[k] != null && q[k] !== "");
  if (!named) return { list: [...(list ?? [])], dropped: [] };
  const dropped = findOwed(list, q);
  return { list: [...(list ?? [])].filter((e) => !dropped.includes(e)), dropped };
}

// "Fear 2: the troll" -> {head: "Fear 2", tail: "the troll"}
const whyParts = (why) => { const m = /^(.*?):\s+(.*)$/.exec(one(why)); return m ? { head: m[1], tail: m[2] } : { head: one(why), tail: "" }; };
// The player's gold button: "Cool, Fear 2: the troll" (Hard and the like said where it is not plain Challenging)
export function label(entry) {
  const d = difficultyText(entry.test);
  return [entry.test?.name, d, entry.why].filter(Boolean).join(", ");
}
// As the DM reads it: "Cool for Fear 2 (the troll)"
export function owedText(entry) {
  const w = whyParts(entry.why);
  return `${entry.test?.name}${w.head ? ` for ${w.head}` : ""}${w.tail ? ` (${w.tail})` : ""}`;
}
const first = (name) => one(name).replace(/\s*\(Tutorial\)$/i, "").split(/\s+/)[0] ?? "";
// The line in the DM's table state: "Owed: Miri, Cool for Fear 2 (the troll); Gundrik, Endurance for ...", or null.
export function owedLine(list) {
  const all = [...(list ?? [])];
  if (!all.length) return null;
  return `Owed: ${all.map((e) => `${first(e.name)}, ${owedText(e)}`).join("; ")} ` +
    "(not rolled yet: never narrate a result, never roll it for them).";
}

// ---------------------------------------------------------------- what the dice gave
// A result as callers get it: {roll, target, sl, ok, outcome, title}.
export function resultOf({ roll, target, SL, sl, succeeded, outcome, title }) {
  const n = Number(String(SL ?? sl ?? 0).replace(/^\+/, ""));
  return { roll: Number(roll), target: Number(target), sl: Number.isFinite(n) ? n : 0, ok: !!succeeded,
    outcome: one(outcome) || (succeeded ? "Success" : "Failure"), title: one(title) };
}
// A plain d100 against a number, by Core p. 150: 01-05 always passes, 96-00 always fails, SL is the target's tens less
// the roll's tens (a pass by 01-05 is at least +1, a fail by 96-00 at most -1). For an NPC with no sheet.
export function d100Result(roll, target) {
  const r = Math.trunc(Number(roll)), t = Math.trunc(Number(target));
  const ok = r <= 5 || (r <= t && r < 96);
  let sl = Math.floor(t / 10) - Math.floor(r / 10);
  if (ok && r <= 5 && sl < 1) sl = 1;
  if (!ok && r >= 96 && sl > -1) sl = -1;
  if (ok && sl < 0) sl = 0;
  if (!ok && sl > 0) sl = 0;
  return { roll: r, target: t, sl, ok, outcome: ok ? "Success" : "Failure", title: "" };
}
const slText = (r) => `${r.sl === 0 ? (r.ok ? "+0" : "-0") : signed(r.sl)} SL`;
// A bare d100's card: "against 35, -4 SL, Failure"
export const d100Text = (r) => `against ${r.target}, ${slText(r)}, ${r.outcome}`;
// What the DM Helper's roll answers: "Orc Boss Cool 41: rolled 27, +1 SL, Success"
export function npcAnswer({ name, test, result, hidden = false }) {
  return `${name} ${test} ${result.target}: rolled ${result.roll}, ${slText(result)}, ${result.outcome}` +
    (hidden ? " (hidden: nobody at the table saw it)" : " (rolled in the open)");
}
// The DM's line when an owed test is rolled. extra: what the rule's own code did with it (a handler's answer);
// handled: a rule's code took the result.
// left: the rule's code did its part and left the rest to the DM, as its words say (a miscast's text, magic #93)
export function resultLine({ entry, result, extra = "", handled = false, left = false }) {
  const tail = one(extra) ? ` ${one(extra)}` : handled ? "" : " No rule's code took the result: it is yours to apply.";
  return `[Owed test rolled, from the DM Helper: ${first(entry.name)}'s ${owedText(entry)}: ${result.roll} against ${result.target}, ` +
    `${slText(result)}, ${result.ok ? "passed" : "failed"}.${tail}${handled && !left ? " Already done by code: don't apply it again." : ""} Nobody typed this.]`;
}
// ---------------------------------------------------------------- a rule's test window for a PC (#94: a poison's resist)
// A script's test window is titled "<what> Test - <effect>" (some modules write a long dash). {head, tail} or null.
export function ruleTitle(title) {
  const t = one(title);
  const i = Math.max(t.lastIndexOf(" - "), t.lastIndexOf(" \u2014 "));
  if (i < 0) return null;
  const head = t.slice(0, i).trim(), tail = t.slice(i + 3).trim();
  return head && tail ? { head, tail } : null;
}
// Does the window's title name one of these effects (the target's own, or one on anyone on the map: a poisoned blade's
// effect is on the attacker's weapon)? The effect's name as written there, or null.
export function ruleEffect(title, names) {
  const t = ruleTitle(title);
  if (!t) return null;
  return (names ?? []).map(one).find((n) => n && lc(n) === lc(t.tail)) ?? null;
}
// The test such a window asks for, as giveTest takes it: what the window itself holds, else its title's first words.
// null when neither says (the window is then left alone).
export function ruleSpec(title, { skill = null, characteristic = null, difficulty = null } = {}, effect = "") {
  const t = ruleTitle(title);
  const named = one(skill) || one(characteristic) || one(t?.head).replace(/\s+test$/i, "");
  if (!named) return null;
  return { skill: named, difficulty: difficultyKey(difficulty) ?? "challenging", why: `resisting ${one(effect) || t?.tail || "it"}`,
    asker: "rule", data: { effect: one(effect) || t?.tail || "" }, turn: true };
}
// The DM's line when the PC's player is not in: nothing was rolled, nothing is owed.
export function ruleAwayLine(name, spec) {
  return `[A rule's test, from the DM Helper: ${first(name)}'s ${spec.skill} for ${spec.why} was not rolled: their player is not in the game, ` +
    `and nobody rolls it for them. Its window was closed unrolled; it is theirs to roll when they are back (a > Test line). Nobody typed this.]`;
}
// The DM's line when the owed resist is rolled. Code cannot run the rule's own script again, and never guesses what it gives.
export function ruleResultLine({ entry, result }) {
  const fx = one(entry.data?.effect) || "the rule";
  const head = `[Owed test rolled, from the DM Helper: ${first(entry.name)}'s ${owedText(entry)}: ${result.roll} against ${result.target}, ` +
    `${slText(result)}, ${result.ok ? "passed" : "failed"}.`;
  return result.ok ? `${head} Resisted: ${fx} gives them nothing. Nobody typed this.]`
    : `${head} Not resisted, and this roll put nothing on by code: unless their sheet already shows it, put on what ${fx}'s own entry gives (a Condition by \`> Do:\`), by the book and nothing more. Nobody typed this.]`;
}

// The DM's line when owed tests are dropped by code (a fight's end).
export function dropLine(dropped, why) {
  if (!dropped?.length) return null;
  return `[Owed tests dropped, from the DM Helper: ${one(why)}: ${join(dropped.map((e) => `${first(e.name)}'s ${owedText(e)}`))}. ` +
    "They are no longer owed. Nobody typed this.]";
}
// What "> Do: owed drop" answers. OWED_NONE: nothing was dropped (do.js reads it, to look at a caster's owed casts too)
export const OWED_NONE = "owed no such test";
export function dropAnswer(name, dropped) {
  if (!dropped?.length) return `ok: ${first(name)} ${OWED_NONE}`;
  return `ok: dropped ${join(dropped.map((e) => `${first(e.name)}'s ${owedText(e)}`))}`;
}

// ---------------------------------------------------------------- Fortune at a session's start (Core pp. 140, 170)
// Maximum Fortune: the system's own where it keeps one, else Fate plus the times Luck was taken.
export function fortuneMax({ fate, luck = 0, max = null }) {
  const m = Number(max);
  if (max !== null && max !== undefined && max !== "" && Number.isFinite(m) && m > 0) return Math.trunc(m);
  return Math.max(0, Math.trunc(Number(fate) || 0)) + Math.max(0, Math.trunc(Number(luck) || 0));
}
// The line the closing prompt carries: "Fortune reset by code: Miri 3, Gundrik 2, Lambert 3", or null.
export function fortuneLine(people, late = false) {
  const all = [...(people ?? [])].filter((p) => p?.name);
  if (!all.length) return null;
  return `Fortune reset by code${late ? " (joined after the session's start)" : ""}: ${all.map((p) => `${first(p.name)} ${Number(p.max) || 0}${p.owed ? ` (${p.owed} less, for extra Grudges)` : ""}`).join(", ")}.`;
}
export const SESSION_HOURS = 12;   // a session's Fortune reset stands for a late joiner this long
// The PCs a session still owes its reset: in the game now, not yet done, while the session's record stands.
export function lateJoiners(session, inGameIds, now) {
  if (!session?.id || !Number.isFinite(Number(session.at))) return [];
  if (Number(now) - Number(session.at) > SESSION_HOURS * 3600000) return [];
  const done = new Set(session.done ?? []);
  return [...(inGameIds ?? [])].filter((id) => !done.has(id));
}
// A ready check whose reason is the session's start (panel/ready.py is_session_start, the same two words).
export const isSessionStart = (reason) => /\bsession\b/i.test(String(reason ?? "")) && /\bstart/i.test(String(reason ?? ""));


// ================================================================ Build 2 (2026-12-15, issue #90)
// ---------------------------------------------------------------- the test line's new endings
// What a "> Test for <PC>: <test>, ..." line says after its test (its parts, split at commas outside brackets), read
// for what Build 2 adds. Every part it does not take is left in rest, for the panel's own reading (difficulty, +N,
// +N SL, +N SB, notes):
//   against <someone>'s <test>   an Opposed Test (Core p. 153): code rolls the other side (a PC's is their player's)
//   against <number>             the other side has no sheet: a d100 against that number
//   <Difficulty>[ (N)] for them  the other side's difficulty (else the PC's); "+N for them", "-N for them" a modifier
//   hidden                       the other side's roll is the hidden Claude login's alone
//   extended <N>[ SL]            an Extended Test (Core p. 154) to N SL; the plain part after it names it (else the one
//                                before it, else nothing: the test's own name)
const PLAIN_SKIP = /^(?:[+-]\s*\d|hidden$)/i;
const startsDifficulty = (p) => Object.keys(DIFF_WORDS).some((w) => lc(p) === w || lc(p).startsWith(w + " ") || lc(p).startsWith(w + "("));
const isPlain = (p) => !!one(p) && !PLAIN_SKIP.test(one(p)) && !startsDifficulty(p) && !/^against\b/i.test(one(p));
export const EXTENDED_MAX = 30;
export function lineEnds(parts) {
  const out = { against: null, them: null, hidden: false, extended: null, xname: null, rest: [] };
  const all = [...(parts ?? [])].map((p) => one(String(p ?? "").replace(/[−–]/g, "-")));
  let xAt = -1;
  const kept = [];
  for (const [i, p] of all.entries()) {
    let m;
    if (/^hidden$/i.test(p)) { out.hidden = true; continue; }
    if ((m = /^against\s+(\d{1,3})\s*%?$/i.exec(p)) && Number(m[1]) >= 1 && Number(m[1]) <= 200) { out.against = { target: Number(m[1]) }; continue; }
    if ((m = /^against\s+(.+?)['’]s\s+(.+)$/i.exec(p)) || (m = /^against\s+(.+?s)['’]\s+(.+)$/i.exec(p))) {
      out.against = { who: one(m[1]), test: one(m[2]).replace(/\s+test$/i, "").replace(/[.!]+$/, "") };
      continue;
    }
    if ((m = /^(.+?)\s+for\s+(?:them|him|her|it|the other side)$/i.exec(p))) {
      const inner = one(m[1]);
      const mod = /^([+-]\s*\d+)$/.exec(inner);
      const d = mod ? null : difficultyKey(inner);
      if (mod || d) { out.them = { difficulty: d, modifier: mod ? Number(mod[1].replace(/\s/g, "")) : 0 }; continue; }
    }
    if ((m = /^extended\s+(\d{1,2})(?:\s*SL)?$/i.exec(p)) && Number(m[1]) >= 1 && Number(m[1]) <= EXTENDED_MAX) {
      out.extended = Number(m[1]); xAt = i; continue;
    }
    kept.push({ i, p });
  }
  if (out.extended) {
    const after = kept.find((k) => k.i > xAt && isPlain(k.p)), before = [...kept].reverse().find((k) => k.i < xAt && isPlain(k.p));
    const pick = after ?? before;
    if (pick) { out.xname = pick.p; kept.splice(kept.indexOf(pick), 1); }
  }
  out.rest = kept.map((k) => k.p);
  return out;
}

// ---------------------------------------------------------------- the Opposed Test (Core p. 153; Size p. 341)
// The system's Size keys, smallest first (WFRP4e config.actorSizes)
export const SIZES = ["tiny", "ltl", "sml", "avg", "lrg", "enor", "mnst"];
const SIZE_LABEL = { tiny: "Tiny", ltl: "Little", sml: "Small", avg: "Average", lrg: "Large", enor: "Enormous", mnst: "Monstrous" };
export const sizeStep = (key) => SIZES.indexOf(lc(key));
// a Critical on a test that is not an attack: a double that succeeds (Core p. 152, on at this table)
const critOf = (s) => !!s?.critical || (!!s?.ok && Number(s?.roll) % 11 === 0 && Number(s?.roll) > 0 && Number(s?.roll) < 100);
// a = the side the DM's line named, b = the other. Each: {name, test, sl, ok, roll, target, value?, critical?}. value:
// the Skill or Characteristic tested (the tie-break), else the target is compared. size: {a, b} Size keys, given only
// when both sides test Strength. -> {winner: "a" | "b" | null, by, why: "sl" | "skill" | "stalemate" | "size", steps?}
export function opposedOutcome(a, b, { size = null } = {}) {
  const sa = Number(a?.sl) || 0, sb = Number(b?.sl) || 0;
  if (size && sizeStep(size.a) >= 0 && sizeStep(size.b) >= 0 && sizeStep(size.a) !== sizeStep(size.b)) {
    const d = sizeStep(size.a) - sizeStep(size.b), big = d > 0 ? "a" : "b", small = d > 0 ? b : a;
    if (Math.abs(d) >= 2 || !critOf(small)) return { winner: big, by: Math.abs(sa - sb), why: "size", steps: Math.abs(d), crit: false };
    const o = opposedOutcome(a, b);
    return { ...o, steps: 1, crit: true };
  }
  if (sa !== sb) return { winner: sa > sb ? "a" : "b", by: Math.abs(sa - sb), why: "sl" };
  const va = Number(a?.value ?? a?.target), vb = Number(b?.value ?? b?.target);
  if (Number.isFinite(va) && Number.isFinite(vb) && va !== vb) return { winner: va > vb ? "a" : "b", by: 0, why: "skill" };
  return { winner: null, by: 0, why: "stalemate" };
}
const slOf = (n) => `${Number(n) === 0 ? "+0" : signed(n)} SL`;
const shortName = (n) => first(n) || "Someone";
// The words private.js looks for: an other side code rolled hidden is the DM's alone, cut from every login's panel.
export const OPPOSED_BY_CODE = "[Opposed Test, Core p. 153: code rolled ";
export const HIDDEN_SIDE = "(hidden: the Claude login's alone";
// how clearly a hidden side won or lost, in words: the margin with the PC's own open SL would give its SL away
const howFar = (by) => (by >= 6 ? "by far" : by >= 4 ? "by a wide margin" : by >= 2 ? "clearly" : "narrowly");
// The DM's line. byCode: code rolled b (an NPC, or a bare number); hidden: b's roll went to the Claude login alone, and the
// DM gets who won and no number of it: it read them out at the table, told not to (practice night, 2027-01-01, #219).
export function opposedText({ a, b, out, byCode = false, hidden = false, size = null }) {
  const A = shortName(a.name), B = byCode ? one(b.name) || "the other side" : shortName(b.name);
  const what = b.bare ? `a d100${hidden ? "" : ` against ${b.target}`} for the other side` : `${B}'s ${b.test}${!hidden && Number.isFinite(Number(b.target)) ? ` ${b.target}` : ""}`;
  const crit = critOf(b) ? " (a Critical)" : "";
  const head = byCode && hidden ? `${OPPOSED_BY_CODE}${what}${crit} ${HIDDEN_SIDE}: you hear who won, never by what numbers).` : byCode
    ? `${OPPOSED_BY_CODE}${what}: rolled ${b.roll}, ${slOf(b.sl)}, ${b.outcome ?? (b.ok ? "Success" : "Failure")}${crit} (in the open).`
    : `[Opposed Test, Core p. 153: ${A}'s ${a.test} ${slOf(a.sl)} against ${B}'s ${b.test} ${slOf(b.sl)}.`;
  const winner = out.winner === "a" ? A : out.winner === "b" ? B : null;
  let tail;
  if (out.why === "size") {
    const big = out.winner === "a" ? A : B, small = out.winner === "a" ? B : A;
    const labels = size ? ` (${SIZE_LABEL[out.winner === "a" ? size.a : size.b] ?? "?"} against ${SIZE_LABEL[out.winner === "a" ? size.b : size.a] ?? "?"})` : "";
    tail = out.steps >= 2
      ? `Size (Core p. 341): ${big} is ${out.steps} Size steps larger${labels}: wins outright, whatever the dice.`
      : `Size (Core p. 341): ${big} is 1 Size step larger${labels} and ${small} rolled no Critical: ${big} wins.`;
  } else if (out.why === "sl") {
    tail = hidden ? `${winner} wins, ${howFar(out.by)}.` : `${winner} wins by ${out.by} SL (${slOf(a.sl).replace(" SL", "")} against ${slOf(b.sl).replace(" SL", "")}).`;
    if (out.steps === 1 && out.crit) tail = `Size (Core p. 341): 1 step apart, but the smaller rolled a Critical, so the SL decide: ${tail}`;
  } else if (out.why === "skill") {
    const wv = out.winner === "a" ? a : b, lv = out.winner === "a" ? b : a;
    tail = hidden ? `A tie, and ${winner} wins it on the higher skill.` : `Equal SL (${slOf(a.sl).replace(" SL", "")}): ${winner} wins on the higher ${wv.bare ? "chance" : wv.test} (${wv.value ?? wv.target} against ${lv.value ?? lv.target}).`;
  } else tail = "Equal SL and equal Skill: a stalemate: rule that nothing happens, or both roll again, and say which.";
  return `${head} ${tail} Tell the outcome; nobody rolls this again. Nobody typed this.]`;
}

// ---------------------------------------------------------------- the Extended Test (Core p. 154)
const MOD_ID = "malus-narrator";
// a name as a sheet and a line compare it: case and a leading "the" ignored
const bare = (s) => lc(s).replace(/^the\s+/, "").replace(/\s+/g, " ");
export const sameExtended = (a, b) => !!bare(a) && bare(a) === bare(b);
// The system's Extended Test item for a DM's line: target N SL, a fail takes SL off, never below 0, off the sheet once
// done. Our flag keeps the line's name, test and modifier (the system keeps the difficulty).
export function extendedItem({ name = null, test, target, difficulty = "challenging", modifier = 0, slBonus = 0 }) {
  const shown = cap(one(name) || one(test));
  return { name: shown, type: "extendedTest",
    system: { SL: { current: 0, target: Math.trunc(Number(target)) || 1 }, test: { value: one(test) }, difficulty: { value: difficultyKey(difficulty) ?? "challenging" },
      completion: { value: "remove" }, failingDecreases: { value: true }, negativePossible: { value: false } },
    flags: { [MOD_ID]: { extended: { name: one(name) || one(test), test: one(test), modifier: Math.trunc(Number(modifier) || 0), slBonus: Math.trunc(Number(slBonus) || 0) } } } };
}
// The running total after one roll, as the system's handleExtendedTest keeps it with "failing decreases" on and no
// negative totals: a pass adds its SL, a fail takes its SL off, the total stops at 0 (Core p. 154).
export function extendedAfter({ current, target, sl, ok, failingDecreases = true, negativePossible = false }) {
  let total = Math.trunc(Number(current) || 0);
  if (failingDecreases || ok) total += Math.trunc(Number(sl) || 0);
  if (!negativePossible && total < 0) total = 0;
  return { total, done: total >= (Math.trunc(Number(target)) || 1) };
}
// "Extended Test, Pick Lock, the strongroom lock: +2 SL, 2 of 5."
export function extendedText({ test, name, sl, total, target, done = false }) {
  const label = sameExtended(name, test) || !one(name) ? one(test) : `${one(test)}, ${one(name)}`;
  return `Extended Test, ${label}: ${slOf(sl)}, ${done ? `${target} of ${target}: done, it is off the sheet.` : `${total} of ${target}.`}`;
}

// ---------------------------------------------------------------- the unseen roll (decision 6)
// allow: dm-kit/foundry/unseen-rolls.json, {tests: [...], talents: [{name, test}]}. -> {test, talent} or {error}
export function unseenTest(want, allow) {
  const w = lc(want).replace(/\s+test$/, "");
  const tests = [...(allow?.tests ?? [])], talents = [...(allow?.talents ?? [])];
  const names = [...tests, ...talents.map((t) => t.name)];
  if (!w) return { error: `notice needs test (${names.join(", ")})` };
  const t = tests.find((x) => lc(x) === w);
  if (t) return { test: t, talent: null };
  const tal = talents.find((x) => lc(x.name) === w);
  if (tal) return { test: tal.test, talent: tal.name };
  return { error: `"${one(want)}" is never rolled unseen: only for noticing something hidden: ${names.join(", ")}` };
}
export function noticeRefusal({ cost } = {}) {
  if (cost === false || lc(cost) === "false" || lc(cost) === "none") return null;
  if (cost === undefined || cost === null || cost === "") return "say cost: false (failing it costs the character nothing but not noticing)";
  return "never for a test whose failing costs the character anything (damage, a Condition, Corruption, a lost thing): call it as a > Test line";
}
// "everyone", "Anna and Bruno", "Anna, Bruno", ["Anna", "Bruno"] -> {everyone, names}
export function whoList(who) {
  const parts = (Array.isArray(who) ? who : String(who ?? "").split(/\s*(?:,|&|\band\b)\s*/i)).map(one).filter(Boolean);
  if (parts.some((p) => /^(?:every(?:one|body)|all|the party|each)$/i.test(p))) return { everyone: true, names: [] };
  return { everyone: false, names: [...new Set(parts)] };
}
// rows: [{name, result} | {name, state: "away"} | {name, why}] -> the DM Helper's answer
export function noticeAnswer({ test, why = "", rows }) {
  const one1 = (r) => {
    if (r.result) return `${first(r.name)} ${r.result.roll} against ${r.result.target}, ${slOf(r.result.sl)}, ${r.result.ok ? "passed" : "failed"}`;
    if (r.state === "away") return `${first(r.name)}: away, not rolled`;
    return `${first(r.name)}: ${one(r.why) || "not rolled"}`;
  };
  return `Unseen ${test}${one(why) ? `, ${one(why)}` : ""} (the Claude login's alone: no player saw a die): ${[...(rows ?? [])].map(one1).join("; ")}. ` +
    "Tell each only what their PC notices, whispered if the others would not; a failure notices nothing, and is never said to be a roll. No Fortune, no reroll.";
}
