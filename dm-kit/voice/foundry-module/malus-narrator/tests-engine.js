// Malus Narrator: the test engine, the pure part (2026-12-13, issue #90 Build 1, brief project-files/briefs/tests-by-code.md).
// The one place in our code that gives a test to a character because a rule demands it (CONTEXT.md, "Test engine"). No
// Foundry here: from plain data it answers who rolls a test, what the owed list holds, what the player's button and the
// DM's lines say, how a plain d100 against a number comes out, and what a PC's Fortune goes back to at a session's start.
// tests.js does the Foundry calls. Tests: tools/test/tests-engine.test.mjs.
// Rule Zero: nothing here rolls or fails a PC's test. Campaign-neutral: no scene, actor or plot name in this file.

const lc = (s) => String(s ?? "").trim().toLowerCase();
const one = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const cap = (s) => String(s ?? "").replace(/^./, (c) => c.toUpperCase());
const signed = (n) => `${Number(n) >= 0 ? "+" : ""}${Number(n) || 0}`;
const join = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}` : xs[0] ?? "");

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

// The characteristics by the names the DM may write: the system's keys.
export const CHARS = { "weapon skill": "ws", ws: "ws", "ballistic skill": "bs", bs: "bs", strength: "s", s: "s", toughness: "t",
  t: "t", initiative: "i", i: "i", agility: "ag", ag: "ag", dexterity: "dex", dex: "dex", intelligence: "int", int: "int",
  willpower: "wp", wp: "wp", fellowship: "fel", fel: "fel" };
const CHAR_LABEL = { ws: "Weapon Skill", bs: "Ballistic Skill", s: "Strength", t: "Toughness", i: "Initiative", ag: "Agility",
  dex: "Dexterity", int: "Intelligence", wp: "Willpower", fel: "Fellowship" };
export const charKey = (name) => CHARS[lc(name).replace(/\s+test$/, "")] ?? null;

// A roll the DM asks for by name that is an attack: those are "> Attack:" lines (the fight engine), never the test engine.
export function isAttack(name) {
  return /^(?:an?\s+)?(?:attack|melee|ranged|shoot|shot|strike)\b/.test(lc(name).replace(/\s+test$/, ""));
}

// A skill on a sheet by the name asked for: the same name, else the one specialisation it starts ("Melee" -> "Melee
// (Basic)" when that is the only one). null: not on the sheet (the system rolls its characteristic).
export function skillOn(names, want) {
  const w = lc(want).replace(/\s+test$/, "");
  if (!w) return null;
  const all = [...(names ?? [])];
  const exact = all.find((n) => lc(n) === w);
  if (exact) return exact;
  const spec = all.filter((n) => lc(n).startsWith(w + " ("));
  return spec.length === 1 ? spec[0] : null;
}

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
// why, asker, data, scope, hidden, turn, options}, or {error}. Exactly one of the four says what is rolled.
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
export function resultLine({ entry, result, extra = "", handled = false }) {
  const tail = one(extra) ? ` ${one(extra)}` : handled ? "" : " No rule's code took the result: it is yours to apply.";
  return `[Owed test rolled, from the DM Helper: ${first(entry.name)}'s ${owedText(entry)}: ${result.roll} against ${result.target}, ` +
    `${slText(result)}, ${result.ok ? "passed" : "failed"}.${tail}${handled ? " Already done by code: don't apply it again." : ""} Nobody typed this.]`;
}
// The DM's line when owed tests are dropped by code (a fight's end).
export function dropLine(dropped, why) {
  if (!dropped?.length) return null;
  return `[Owed tests dropped, from the DM Helper: ${one(why)}: ${join(dropped.map((e) => `${first(e.name)}'s ${owedText(e)}`))}. ` +
    "They are no longer owed. Nobody typed this.]";
}
// What "> Do: owed drop" answers.
export function dropAnswer(name, dropped) {
  if (!dropped?.length) return `ok: ${first(name)} owed no such test`;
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
  return `Fortune reset by code${late ? " (joined after the session's start)" : ""}: ${all.map((p) => `${first(p.name)} ${Number(p.max) || 0}`).join(", ")}.`;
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
