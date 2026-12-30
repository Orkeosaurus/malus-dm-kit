// Malus Narrator: disease, injuries and healing, the rules (issue #94 Build 1, 2026-12-16).
// Brief: project-files/briefs/disease-and-healing.md in the repo. Pure: no Foundry here, so tools/test/sick-engine.test.mjs
// runs it anywhere. Its hands in Foundry are sick.js.
// What the book says (Core Rulebook, our own words):
//   - Natural healing (p. 181): after a good sleep, once a day, an Average (+20) Endurance Test heals SL plus Toughness
//     Bonus; each day spent taking it easy heals Toughness Bonus more. Nobody going without food or water heals.
//   - The Heal skill (p. 123): a pass heals Intelligence Bonus plus SL, one Heal roll for a patient after each
//     encounter; it staunches one Bleeding plus one for each SL; a failed test can cost Wounds and an Astounding Failure
//     gives a Minor Infection (the brief's reading); a day's care of a sick patient takes a day off the illness, never
//     below one (p. 123), and saves a Wounded sore's daily test (p. 190).
//   - Wounds the book holds back: one for each Wounded symptom (p. 189); one for each amputated part no surgeon has
//     treated (pp. 180-181; counted from Build 2).
//   - Lingering (p. 189): at a disease's end an Endurance Test at the Difficulty the symptom names. Passed, it is over;
//     0 to -1 SL, 1d10 more days; -2 to -5 SL, a Festering Wound; -6 SL or worse, Blood Rot.
//   - A symptom with a step each day (pp. 188-190): dm-kit/foundry/symptoms.json names them; the consequence is the DM's.
// Campaign-neutral: no scene, actor or plot name.

export const FLAG = "malusSick";          // on each counted sheet: {day, offer, heal, tend, clock}
export const SPACE_FLAG = "dmHelperSick"; // on the space's DM Helper journal: {last}
export const REST_WORDS = ["easy", "sleep", "rough"];
export const REST_DIFFICULTY = "average"; // Core p. 181
const lc = (s) => String(s ?? "").trim().toLowerCase();
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
export const first = (name) => String(name ?? "").replace(/\s*\(Tutorial\)\s*$/i, "").trim().split(/\s+/)[0] || "Someone";

// ---------- the state on a sheet ----------
// day: the last dawn (game seconds) this sheet was counted at; offer: {k, easy} a rest roll offered and not yet rolled;
// heal: the Wounds the patient had after their one Heal roll (null: may have one); tend: the game time a "tend" Heal was
// passed at; clock: {item id: game seconds} for spans counted in hours, minutes or weeks.
export function norm(st) {
  const s = st && typeof st === "object" ? st : {};
  const o = s.offer && Number.isFinite(Number(s.offer.k)) ? { k: Number(s.offer.k), easy: !!s.offer.easy } : null;
  const clock = {};
  for (const [k, v] of Object.entries(s.clock ?? {})) if (Number.isFinite(Number(v))) clock[k] = Number(v);
  return { day: Number.isFinite(Number(s.day)) && s.day !== null ? Number(s.day) : null, offer: o,
    heal: Number.isFinite(Number(s.heal)) && s.heal !== null ? Number(s.heal) : null,
    tend: Number.isFinite(Number(s.tend)) && s.tend !== null ? Number(s.tend) : null, clock };
}

// ---------- the rest word on pass ----------
// {word: "easy" | "sleep" | "rough" | null, easy: [lower-case names], error?}
export function restOf(a = {}) {
  const raw = a.rest;
  const names = (Array.isArray(a.easy) ? a.easy : String(a.easy ?? "").split(/\s*,\s*|\s+and\s+/)).map(lc).filter(Boolean);
  if (raw === undefined || raw === null || raw === "") return { word: null, easy: names };
  const w = lc(raw);
  const word = /^(easy|taking it easy|rest|resting|bed ?rest)$/.test(w) ? "easy" : /^(sleep|a good sleep|slept|night)$/.test(w) ? "sleep"
    : /^(rough|none|no sleep|no rest)$/.test(w) ? "rough" : null;
  if (!word) return { word: null, easy: names, error: `rest: "${raw}" is not a kind of night. Say rest: "easy" (a day taking it easy), "sleep" (a good sleep after a day on the road or at work) or "rough" (no good sleep).` };
  return { word, easy: names };
}
export const namedIn = (names, actorName) => {
  const n = lc(String(actorName ?? "").replace(/\s*\(Tutorial\)\s*$/i, ""));
  return (names ?? []).some((w) => w === n || n.startsWith(w + " ") || first(n).toLowerCase() === first(w).toLowerCase());
};
// A pass that crosses a dawn while someone of the party (a PC in the game, a hireling) is short of Wounds needs the word.
export function refusal({ dawns = 0, word = null, wounded = [] } = {}) {
  if (!dawns || word || !wounded.length) return null;
  const who = wounded.length === 1 ? `${wounded[0]} is` : `${wounded.slice(0, -1).join(", ")} and ${wounded.at(-1)} are`;
  return `Refused: this crosses a dawn and ${who} wounded. Say rest: easy, sleep or rough: "easy" a day taking it easy (the night's roll and Toughness Bonus more), ` +
    `"sleep" a good sleep after a day on the road or at work (the roll alone), "rough" no good sleep (nobody heals). easy: "<names>" beside another word gives the easy day to those alone. Time has not moved.`;
}

// ---------- Wounds ----------
// the Wounds the book holds back: one for each Wounded symptom, one for each untreated amputation
export const heldBack = ({ wounded = 0, amputations = 0 } = {}) => Math.max(0, num(wounded)) + Math.max(0, num(amputations));
// Give back up to `amount` Wounds, never past max less what is held back: {after, healed, short}
export function giveWounds({ value, max, held = 0, amount }) {
  const cap = Math.max(0, num(max) - Math.max(0, num(held)));
  const v = num(value);
  const after = Math.max(v, Math.min(cap, v + Math.max(0, Math.trunc(num(amount)))));
  return { after, healed: after - v, short: after >= cap && cap < num(max) ? num(max) - cap : 0 };
}
export const isWounded = ({ value, max, held = 0 }) => num(value) < Math.max(0, num(max) - Math.max(0, num(held)));
// a night's rest roll (p. 181): SL plus Toughness Bonus, never less than 0 (a failed roll can still heal, never harms)
export const restHeal = ({ sl, tb }) => Math.max(0, Math.trunc(num(sl)) + Math.max(0, num(tb)));

// ---------- one night for one person ----------
// p: {kind: "pc" | "hireling" | "npc", here (a PC's player is in), value, max, tb, held, fasting, offer (norm().offer),
//     easyNamed}; o: {word, dawns (how many this pass crosses), hand (the calendar moved by hand: no rest word)}
// -> {why: "away" | "hand" | "fasting" | "full" | "rough" | "no word" | null, first (an unrolled offer is rolled by code
//     before this night's own), roll: null | "offer" | "open" | "hidden", easy: Wounds for an easy day}
export function night(p, o = {}) {
  const none = (why, more = {}) => ({ why, first: false, roll: null, easy: 0, ...more });
  if (p.kind === "pc" && !p.here) return none("away");
  if (o.hand) return none("hand");
  // a recurring NPC sleeps each night whatever the party's night was; easy only when the DM names them
  const word = p.kind === "npc" ? (p.easyNamed ? "easy" : "sleep") : p.easyNamed && o.word && o.word !== "rough" ? "easy" : o.word ?? null;
  if (!word) return none("no word");
  if (word === "rough") return none("rough");
  if (p.fasting) return none("fasting");
  if (!isWounded(p)) return none("full");
  const first = p.kind === "pc" && !!p.offer;
  const roll = p.kind === "npc" ? "hidden" : p.kind === "hireling" ? "open" : (o.dawns ?? 1) > 1 ? "open" : "offer";
  return { why: null, first, roll, easy: word === "easy" ? Math.max(0, num(p.tb)) : 0 };
}

// ---------- the days of an illness or an injury ----------
// What a span's unit counts in: "dawn" (days), a number of seconds (hours, minutes, weeks), or null (rounds, or a word
// the calendar cannot count: left alone).
export function unitOf(unit, { S = 86400, sph = 3600, spm = 60 } = {}) {
  const u = lc(unit);
  if (!u || /^days?$/.test(u)) return "dawn";
  if (/^hours?$/.test(u)) return sph;
  if (/^min(ute)?s?$/.test(u)) return spm;
  if (/^weeks?$/.test(u)) return 7 * S;
  if (/^months?$/.test(u)) return 30 * S;
  return null;
}
const whole = (v) => (/^\s*\d+\s*$/.test(String(v ?? "")) ? Number(v) : null);
// One item as the sheet has it: {type: "disease" | "injury", incubation: {value, unit}, duration: {value, unit, active},
// symptoms (a disease's text), permanent}. What the next count does to it:
//   {do: "skip", why}      nothing to count (permanent, run out, a span that is no number and is not dice)
//   {do: "click", phase}   the system's own decrement(), once; phase "incubation" | "duration" | "start" (a span still
//                          written as dice: the click rolls it)
//   {do: "last", lingering: difficulty | null}   a disease on its last day: the click ends it (Lingering: a test first)
export function itemStep(it) {
  const d = it?.duration ?? {}, inc = it?.incubation ?? {};
  if (it?.permanent) return { do: "skip", why: "permanent" };
  if (it?.type === "disease" && !d.active) {
    const n = whole(inc.value);
    if (n === null) return /\d/.test(String(inc.value ?? "")) ? { do: "click", phase: "start", unit: inc.unit } : { do: "skip", why: "no incubation to count" };
    return { do: "click", phase: "incubation", unit: inc.unit, left: Math.max(0, n - 1) };
  }
  const n = whole(d.value);
  if (n === null) return /\d/.test(String(d.value ?? "")) ? { do: "click", phase: "start", unit: d.unit } : { do: "skip", why: "no days to count" };
  if (it?.type === "disease") {
    if (n <= 1) return { do: "last", unit: d.unit, lingering: lingeringOf(it.symptoms) };
    return { do: "click", phase: "duration", unit: d.unit, left: n - 1 };
  }
  if (n <= 0) return { do: "skip", why: "run out" };
  if (n <= 1 && it?.bone) return { do: "last", unit: d.unit, lingering: null, bone: it.bone };   // {grade, set}: its end test (Build 2)
  return { do: "click", phase: "duration", unit: d.unit, left: n - 1 };
}
// How many counts a span in hours, minutes or weeks gets for the time that passed: {clicks, at}
export function clockClicks(at, now, secs) {
  if (!Number.isFinite(at) || !(secs > 0) || !(now > at)) return { clicks: 0, at: Number.isFinite(at) ? at : now };
  const clicks = Math.floor((now - at) / secs);
  return { clicks, at: at + clicks * secs };
}

// ---------- symptoms ----------
// "Fever, Lingering (Challenging), Malaise, Wounded" -> [{name: "lingering", grade: "challenging"}, ...]
export function symptomsOf(text) {
  return String(text ?? "").replace(/<[^>]*>/g, " ").split(/\s*[,;]\s*(?![^()]*\))/).map((s) => s.trim()).filter(Boolean).map((s) => {
    const m = s.match(/^(.+?)\s*\(([^)]*)\)\s*$/);
    return { name: lc(m ? m[1] : s), grade: m ? lc(m[2]) : "" };
  });
}
const DIFF_WORDS = { "very easy": "veasy", easy: "easy", average: "average", challenging: "challenging", difficult: "difficult", hard: "hard", "very hard": "vhard" };
export const DIFF_TEXT = { veasy: "Very Easy (+60)", easy: "Easy (+40)", average: "Average (+20)", challenging: "Challenging (+0)", difficult: "Difficult (-10)",
  hard: "Hard (-20)", vhard: "Very Hard (-30)" };
export function lingeringOf(text) {
  const s = symptomsOf(text).find((x) => x.name === "lingering");
  return s ? DIFF_WORDS[s.grade] ?? "challenging" : null;
}
// The Wounded sores a list of active diseases gives (Gangrene carries one too, p. 189): [{disease, symptom}]
export function woundedSores(diseases, table = DEFAULT_SYMPTOMS) {
  const out = [];
  for (const d of diseases ?? []) {
    if (!d.active) continue;
    for (const s of symptomsOf(d.symptoms)) {
      const row = table.find((r) => lc(r.name) === s.name);
      if (s.name === "wounded" || (row?.also ?? []).map(lc).includes("wounded")) out.push({ disease: d.name, symptom: s.name });
    }
  }
  return out;
}
// The tests a dawn asks of someone for their active diseases' daily symptoms: [{disease, symptom, test, difficulty,
// fail, page}]. tended: a "tend" Heal was passed for them this day: a Wounded sore asks none. hasFestering: they
// already carry a Festering Wound, so a Wounded sore has nothing worse to give (p. 189).
export function dailyTests(diseases, { tended = false, hasFestering = false, table = DEFAULT_SYMPTOMS } = {}) {
  const out = [];
  for (const d of diseases ?? []) {
    if (!d.active) continue;
    for (const s of symptomsOf(d.symptoms)) {
      const row = table.find((r) => lc(r.name) === s.name);
      if (!row?.daily) continue;
      if (row.saved_by === "tend" && tended) continue;
      if (row.unless === "festering" && hasFestering) continue;
      const diff = row.daily.difficulty?.[s.grade] ?? row.daily.difficulty?.[""] ?? "challenging";
      out.push({ disease: d.name, symptom: row.name, test: row.daily.test ?? "Endurance", difficulty: diff, fail: row.daily.fail ?? "", page: row.page ?? null });
    }
  }
  return out;
}
// The table when symptoms.json cannot be read: the same rows (kept in step by the test).
export const DEFAULT_SYMPTOMS = [
  { name: "Blight", page: 188, daily: { test: "Endurance", difficulty: { "": "veasy", moderate: "easy", severe: "average" },
    fail: "by the book they die (Core p. 188). It is yours to tell and to apply; a PC's last moment is the player's" } },
  { name: "Gangrene", page: 189, also: ["Wounded"], daily: { test: "Endurance", difficulty: { "": "average" },
    fail: "the gangrene grows worse: count this failure on their card or in a note. More failures than their Toughness Bonus and the part is lost for good, as an amputation (Core pp. 189, 180)" } },
  { name: "Wounded", page: 189, held: 1, saved_by: "tend", unless: "festering", daily: { test: "Endurance", difficulty: { "": "average" },
    fail: "the sore festers: they gain a Festering Wound (Core pp. 189, 187). Add it to the sheet" } },
];

// ---------- the Lingering test's result (p. 189) ----------
// {end: true} | {extend: true} (1d10 more days) | {add: "Festering Wound" | "Blood Rot"} (the disease itself ends)
export function lingering({ ok, sl }) {
  const n = Math.trunc(num(sl));
  if (ok) return { end: true };
  if (n >= -1) return { extend: true };
  if (n >= -5) return { end: true, add: "Festering Wound" };
  return { end: true, add: "Blood Rot" };
}

// ---------- the Heal skill ----------
export const HEAL_MODES = ["heal", "staunch", "dressed", "tend", "injury", "surgery"];
// The parts of a "> Test for <healer>: Heal, ..." line that are not the test's own: "on <patient>", an ending, what was
// used. -> {on, mode, used: [names], rest: [the other parts]} or null when the line names no patient.
export function healEnds(parts) {
  const out = { on: null, mode: "heal", used: [], rest: [] };
  for (const raw of parts ?? []) {
    const p = String(raw ?? "").trim();
    let m;
    if ((m = p.match(/^on\s+(.+)$/i))) { out.on = m[1].trim(); continue; }
    if (/^staunch(?:es|ing)?(?:\s+the\s+bleeding)?$/i.test(p)) { out.mode = "staunch"; continue; }
    if ((m = p.match(/^(?:dressed|clean dressings?|dressings?)(?:\s+(?:with|using)\s+(.+))?$/i))) { out.mode = "dressed"; if (m[1]) out.used.push(m[1].trim()); continue; }
    if (/^tend(?:s|ed|ing)?$/i.test(p)) { out.mode = "tend"; continue; }
    if ((m = p.match(/^(injury|surgery)\s+(?:on\s+)?(?:the\s+|their\s+|a\s+)?(.+)$/i))) { out.mode = m[1].toLowerCase(); out.what = m[2].trim(); continue; }
    if ((m = p.match(/^(?:with|using)\s+(?:a\s+|an\s+|the\s+)?(bandages?|(?:healing\s+)?poultices?)$/i))) { out.used.push(m[1].trim()); continue; }
    out.rest.push(p);
  }
  return out.on ? out : null;
}
// What a Heal roll does. t: {ok, sl, fumble (a failed double, read as an Astounding Failure)}; p: {ib (the healer's
// Intelligence Bonus), mode, bleeding (the patient's Bleeding), had (the patient has had their one Heal roll since
// they last lost Wounds)}
// -> {refused: text} | {heal, cost, infection, bleedOff, tend, dressed}
export function healOutcome(t, p = {}) {
  const sl = Math.trunc(num(t.sl)), ok = !!t.ok, mode = HEAL_MODES.includes(p.mode) ? p.mode : "heal";
  const astounding = !ok && (sl <= -6 || !!t.fumble);
  const out = { mode, heal: 0, cost: 0, infection: false, bleedOff: 0, tend: false, dressed: false };
  if (mode === "staunch") { if (ok) out.bleedOff = Math.min(Math.max(0, num(p.bleeding)), 1 + Math.max(0, sl)); return out; }
  if (mode === "tend") { out.tend = ok; return out; }
  if (mode === "injury" || mode === "surgery") return { ...out, ok, sl };   // what it does hangs on the injury: injuryHelp, surgeryHelp
  if (p.had) return { refused: "they have had their one Heal roll since they last lost Wounds (Core p. 123): nothing was healed" };
  const total = Math.max(0, num(p.ib)) + sl;
  if (ok) { out.heal = Math.max(0, total); out.dressed = mode === "dressed"; }
  else if (total < 0) out.cost = -total;
  out.infection = astounding;
  return out;
}

// "> Heal: <token>, N[, reason]"
export function parseHealLine(line) {
  const m = String(line ?? "").trim().replace(/\*+/g, "").match(/^>\s*Heal\s*:\s*(.+)$/i);
  if (!m) return null;
  const parts = m[1].split(/\s*[,;]\s*/).map((s) => s.trim()).filter(Boolean);
  const who = parts.shift();
  const n = String(parts.shift() ?? "").match(/^\+?(\d{1,3})\b/);
  if (!who || !n || Number(n[1]) < 1) return null;
  return { who, amount: Number(n[1]), reason: parts.join(", ") };
}

// ---------- words ----------
export const heldText = (sores, amputations = 0) => {
  const bits = [...(sores ?? []).map((s) => `Wounded (${s.disease})`), ...(amputations ? [`${plural(amputations, "untreated amputation")}`] : [])];
  const n = (sores?.length ?? 0) + num(amputations);
  return n ? `${plural(n, "Wound")} ${n === 1 ? "stays" : "stay"} open: ${bits.join(", ")}` : "";
};
export const woundsText = (after, max) => `now ${after} of ${max}`;
// one person's healing through a stretch: "Miri: three nights, healed 9, now 12 of 12."
export function restLine(name, { nights, healed, after, max, held = "", rolls = [], easy = 0, hidden = false }) {
  const bits = [`${plural(nights, "night")}`, `healed ${healed}`, woundsText(after, max)];
  const dice = rolls.length ? ` (${rolls.map((r) => `${r.roll} against ${r.target}, ${r.sl >= 0 ? "+" : ""}${r.sl} SL`).join("; ")}${easy ? `; ${easy} for the easy day${nights === 1 ? "" : "s"}` : ""})` : easy ? ` (${easy} for the easy day${nights === 1 ? "" : "s"})` : "";
  return `${name}: ${bits.join(", ")}${dice}.${held ? ` ${held}.` : ""}${hidden ? " (to you alone)" : ""}`;
}
export function healLine(healer, patient, t, o, w = {}) {
  const head = `Heal by ${healer} on ${patient}`;
  if (o.refused) return `${head}: ${o.refused}.`;
  if (o.mode === "staunch") return `${head}, staunch: ${t.ok ? `${plural(o.bleedOff, "Bleeding")} taken off${w.bleeding != null ? ` (${w.bleeding} left)` : ""}` : "failed, the bleeding goes on"}. No Wounds healed.`;
  if (o.mode === "tend") return `${head}, tend: ${o.tend ? `passed. ${patient}'s Wounded sore asks no Endurance Test at the next dawn; name them in easy on the next pass and each full day of rest takes one more day off the illness, never below one (Core p. 123)` : "failed: no help today"}. No Wounds healed.`;
  const bits = [];
  if (o.heal) bits.push(`healed ${w.healed ?? o.heal} (Intelligence Bonus ${w.ib} + ${t.sl} SL)`);
  else if (t.ok) bits.push("passed, but nothing to heal");
  if (o.cost) bits.push(`failed badly: ${patient} loses ${plural(o.cost, "Wound")} (Intelligence Bonus ${w.ib} ${t.sl} SL is below 0)`);
  if (!t.ok && !o.cost) bits.push("failed: nothing healed");
  if (w.after != null) bits.push(`${patient} ${woundsText(w.after, w.max)}`);
  if (w.held) bits.push(w.held);
  if (o.infection) bits.push(w.infected ? `an Astounding Failure: ${patient} gains a Minor Infection (added)` : `an Astounding Failure: ${patient} gains a Minor Infection (code could not add it: add it to the sheet)`);
  if (o.dressed) bits.push(`clean dressings: no Infection comes of these wounds${w.dropped ? ` (the owed Endurance Test against infection is dropped)` : ""}${w.used?.length ? `; used: ${w.used.join(", ")}` : ""}`);
  return `${head}: ${bits.join(". ")}. This was ${patient}'s one Heal roll until they lose Wounds again (Core p. 123).`;
}
export const itemLine = (name, s, unit = "day") => (s.do === "skip" ? "" : s.phase === "start" ? `${name}: its days are now counted`
  : s.do === "last" ? `${name} has run its days` : s.left === 0 ? (s.phase === "incubation" ? `${name} takes hold: its symptoms are on` : `${name} has run its days`)
  : `${name}, ${s.phase === "incubation" ? "incubation " : ""}${plural(s.left, unit)} left`);
// the DM Helper's due line for one sheet: what our own state adds
export function dueText(st0, { now = null, S = 86400 } = {}) {
  const st = norm(st0), out = [];
  if (st.offer) out.push("a rest roll offered, not yet rolled (code rolls it at the next sleep)");
  if (st.tend !== null && (now === null || now - st.tend < S)) out.push("tended today (no Endurance Test for a Wounded sore at the next dawn)");
  return out.join("; ");
}

// ====================================================================================================================
// Build 2 (2026-12-16): infection at a fight's end, catching a disease by the DM's line.
//   - Core p. 187 (our words): after a fight, anyone who took a Critical Wound takes a Very Easy (+60) Endurance Test or
//     gains a Minor Infection; anyone who lost Wounds to a creature with the Infected trait (pp. 187, 340) takes an Easy
//     (+40) Endurance Test or gains a Festering Wound. A creature with the Disease trait may pass its illness on: how is
//     that disease's own text (pp. 186-189), so code only names it.
// ====================================================================================================================
export const INFECTIONS = {
  crit: { difficulty: "veasy", adds: "Minor Infection", page: 187 },
  infected: { difficulty: "easy", adds: "Festering Wound", page: 340 },
};
// What a fight's end asks. people: [{id (token id), name, kind: "pc" | "hireling" | "npc"}] (only those who are counted);
// crits: [token id] who took a Critical Wound; infected: [{d, by}] Wounds lost to an Infected creature; diseased:
// [{d, by, what}] Wounds lost to a creature with the Disease trait (what: the illness its trait names, "" when none).
// -> {tests: [{id, name, kind, cause: "crit" | "infected", by: [names], difficulty, adds}], diseases: [{by, what, names}]}
export function fightEnd({ people = [], crits = [], infected = [], diseased = [] } = {}) {
  const tests = [], diseases = [];
  for (const p of people) {
    if (crits.includes(p.id)) tests.push({ id: p.id, name: p.name, kind: p.kind, cause: "crit", by: [], ...INFECTIONS.crit });
    const by = [...new Set(infected.filter((x) => x.d === p.id).map((x) => x.by))];
    if (by.length) tests.push({ id: p.id, name: p.name, kind: p.kind, cause: "infected", by, ...INFECTIONS.infected });
  }
  for (const x of diseased) {
    const p = people.find((q) => q.id === x.d);
    if (!p) continue;
    let row = diseases.find((r) => r.by === x.by && r.what === (x.what ?? ""));
    if (!row) diseases.push((row = { by: x.by, what: x.what ?? "", names: [] }));
    if (!row.names.includes(p.name)) row.names.push(p.name);
  }
  return { tests, diseases };
}
// The fight's record, {crits, infected, diseased} above, with its log: one entry a Critical Wound, {d, item}, and one a
// blow of a creature with either trait, {d, by, inf, what}. last: is it of the last blow at d (a Critical Wound is on the
// sheet before its blow is told, so it has none until hitOn gives it one)? The log says which blow each mark came from, so
// a blow that never landed (How Did That Miss?, Core p. 170, #171) takes off its own marks and leaves the others'.
// Each changes the record in place; hitOn and blowBack -> false when there was nothing to write.
const isCrit = (x) => "item" in x;
export function critOn(r, d, item = null) {
  r.log.push({ d, item });
  if (!r.crits.includes(d)) r.crits.push(d);
}
const marks = (r, d, x) => {
  if (x.inf && !r.infected.some((y) => y.d === d && y.by === x.by)) r.infected.push({ d, by: x.by });
  if (x.what != null && !r.diseased.some((y) => y.d === d && y.by === x.by)) r.diseased.push({ d, by: x.by, what: x.what });
};
// by: the creature's name; inf: it has the Infected trait; what: the illness its Disease trait names, null when it has none;
// crits: how many Critical Wounds the blow brought. A blow with none of these is noted only where it follows one that had:
// that one is no longer the last
export function hitOn(r, { d, by = "", inf = false, what = null, crits = 0 } = {}) {
  const mine = r.log.filter((x) => x.d === d), were = mine.filter((x) => x.last), trait = inf || what != null;
  const fresh = mine.filter((x) => isCrit(x) && x.last === undefined), brought = crits > 0 ? fresh.slice(-crits) : [];
  if (!trait && !were.length && !brought.length) return false;
  for (const x of [...were, ...fresh]) x.last = false;
  for (const x of brought) x.last = true;
  if (trait) { r.log.push({ d, by, inf, what, last: true }); marks(r, d, { by, inf, what }); }
}
// the last blow at d never landed; items: the Critical Wounds that went off the sheet with it. -> the log entries taken off
export function blowOff(r, d, items = []) {
  const off = r.log.filter((x) => x.d === d && (x.last || (isCrit(x) && !!x.item && items.includes(x.item))));
  if (!off.length) return [];
  r.log = r.log.filter((x) => !off.includes(x));
  const left = r.log.filter((x) => x.d === d);
  if (!left.some(isCrit)) r.crits = r.crits.filter((x) => x !== d);
  r.infected = r.infected.filter((x) => x.d !== d || left.some((y) => y.inf && y.by === x.by));
  r.diseased = r.diseased.filter((x) => x.d !== d || left.some((y) => y.what != null && y.by === x.by));
  return off;
}
export function blowBack(r, off = []) {
  if (!off.length) return false;
  for (const x of off) {
    r.log.push({ ...x });
    if (!isCrit(x)) marks(r, x.d, x);
    else if (!r.crits.includes(x.d)) r.crits.push(x.d);
  }
}
const list = (names) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
export const infectionWhy = (t) => (t.cause === "crit" ? "a Critical Wound" : t.cause === "surgery" ? "after surgery" : `wounded by ${list(t.by)}, Infected`);
export const infectionTest = (t) => `${DIFF_TEXT[t.difficulty]} Endurance Test`;
// One test's words for the DM. state: "owed" | "away" | "rolled" | "refused"; result: {roll, target, sl, ok}; added:
// the illness was put on the sheet (a fail), false when code could not find it
export function infectionLine(t, { state, result = null, added = null, why = "", hidden = false } = {}) {
  const head = `${t.name}, ${infectionWhy(t)}`;
  const test = infectionTest(t);
  if (state === "owed") return `${head}: owes ${/^[AEIOU]/.test(test) ? "an" : "a"} ${test}, open in their player's window; a fail adds ${t.adds}${t.cause === "crit" ? ". A Heal test with clean dressings before it is rolled drops it" : ""}`;
  if (state === "away") return `${head}: their player is away, so the ${test} is not asked; ask it when they are back`;
  if (state === "rolled" && result) {
    const dice = `${result.roll} against ${result.target}, ${result.sl >= 0 ? "+" : ""}${result.sl} SL`;
    const end = result.ok ? "passed, no infection" : added === false ? `failed: ${t.adds} (code could not find that illness: add it to the sheet)` : `failed: ${t.adds} added, its incubation running`;
    return `${head}: ${test} (${dice}), ${end}${hidden ? " (to you alone)" : ""}`;
  }
  return `${head}: the ${test} was not asked (${why || "the test engine did not answer"}); ask it yourself`;
}
export function diseaseTraitLine(d) {
  return `${d.by} has the Disease trait${d.what ? ` (${d.what})` : ""} and wounded ${list(d.names)}. Whether and how it is caught is that illness's own text: your call. To give the test: \`> Do: disease <name>, ${d.what || "<the disease>"}, test endurance, <difficulty>\``;
}
export const FIGHT_TAG = "[Fight's end, from the DM Helper: ";
export function fightEndText(lines, diseases = []) {
  const out = [...lines.map((l) => `Infection: ${l}.`), ...diseases.map((d) => `Disease: ${diseaseTraitLine(d)}.`)];
  return out.length ? `${FIGHT_TAG}${out.join(" ")}${lines.length ? " The tests are given by code (Core p. 187): don't ask them again." : ""}]` : "";
}
// The illness a Disease trait names: "Disease (Ratte Fever)" or its specification
export function diseaseOfTrait(name, spec = "") {
  const s = String(spec ?? "").trim();
  if (s) return s;
  const m = String(name ?? "").match(/\(([^)]+)\)/);
  return m ? m[1].trim() : "";
}
export const isTraitNamed = (item, word) => item?.type === "trait" && new RegExp(`^${word}\\b`, "i").test(String(item?.name ?? "").trim());

// ---------- the disease line ----------
// The names nearest to one the DM wrote, for a refusal: a shared word first, then a shared start
export function nearNames(name, names, max = 4) {
  const n = lc(name).replace(/^the\s+/, ""), words = n.split(/\s+/).filter((w) => w.length > 2);
  const score = (x) => {
    const y = lc(x).replace(/^the\s+/, "");
    if (y.includes(n) || n.includes(y)) return 3;
    const shared = words.filter((w) => y.split(/\s+/).includes(w)).length;
    if (shared) return 1 + shared / 10;
    return y.slice(0, 3) === n.slice(0, 3) && n.length >= 3 ? 1 : 0;
  };
  return [...new Set(names ?? [])].map((x) => ({ x, s: score(x) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s || a.x.localeCompare(b.x)).slice(0, max).map((r) => r.x);
}
// "days +N | -N" on one illness. view: {incubation: {value}, duration: {value, active}} -> {path, value, phase, left} | {refused}
export function daysChange(view, by) {
  const active = !!view?.duration?.active;
  const phase = active ? "duration" : "incubation";
  const cur = Number(active ? view?.duration?.value : view?.incubation?.value);
  if (!Number.isFinite(cur)) return { refused: `its ${phase} is not a number of days on the sheet ("${active ? view?.duration?.value : view?.incubation?.value}"), so code cannot change it: change it on the sheet` };
  const left = Math.max(active ? 1 : 0, cur + num(by));   // a treatment never ends an illness by itself (Core p. 123: never below one; "cured" ends it)
  return { path: `system.${phase}.value`, value: String(left), phase, left, was: cur };
}

// ====================================================================================================================
// Build 2: injuries while they heal (Core pp. 179-181, 146; our words).
//   - Broken bone: 30+1d10 days (a major one 10 more). At the end an Endurance Test, Average (+20) for a minor break,
//     Challenging (+0) for a major one: passed, it set well; failed, a permanent loss (-5, major -10). A Heal test at
//     the same Difficulty within a week of the break saves that test.
//   - Torn muscle: a minor one heals in 30 less Toughness Bonus days and the Heal skill takes off a day plus one for
//     each SL, once. For a major one the Heal skill does nothing; after the first stretch its penalty drops to -10 and
//     it heals fully after as long again.
//   - An amputated part is lost for good, and one Wound cannot heal until a surgeon treats it with a Heal test.
//   - Surgery (a Talent): treats what is marked Surgery; afterwards the patient takes an Average (+20) Endurance Test
//     or gains a Minor Infection.
// ====================================================================================================================
export const ITEM_FLAG = "malusInjury";  // on an injury item: {t (game seconds it came), set, helped, treated, permanent}
export const BONE = { minor: { difficulty: "average", loss: 5 }, major: { difficulty: "challenging", loss: 10 } };
export const SURGERY_AFTER = { difficulty: "average", adds: "Minor Infection", page: 146 };
// What an injury item is, by its name; rows (injuries.json) may say it outright: [{name, kind, grade}]
export function injuryKind(name, rows = []) {
  const n = lc(name);
  const row = (rows ?? []).find((r) => lc(r.name) === n);
  const grade = row?.grade ?? (/\bmajor\b/.test(n) ? "major" : /\bminor\b/.test(n) ? "minor" : null);
  if (row?.kind) return { kind: row.kind, grade };
  if (/\bbroken\b|\bfractur/.test(n)) return { kind: "broken", grade: grade ?? "minor" };
  if (/\btorn\b|\bsprain/.test(n)) return { kind: "torn", grade: grade ?? "minor" };
  if (/\bamputat|\bsevered\b|\blost\b|\bmissing\b/.test(n)) return { kind: "amputation", grade: null };
  return { kind: "other", grade };
}
// An "injury <name>" Heal on one injury. inj: {kind, grade, set, helped}; t: {ok, sl}; age: whole days since it came
// (null: not known) -> {set} | {daysOff} | {told: why nothing was changed}
export function injuryHelp(inj, t, { age = null } = {}) {
  if (inj.kind === "broken") {
    if (inj.set) return { told: "it is already set: keep it bound until it heals" };
    if (age !== null && age > 7) return { told: `the break is ${plural(age, "day")} old: a bone is set within a week or not at all (Core p. 179), so its Endurance Test at the end stands` };
    return t.ok ? { set: true } : { told: "failed: the bone is not set, and its Endurance Test at the end stands; another healer may try within the week" };
  }
  if (inj.kind === "torn" && inj.grade !== "major") {
    if (inj.helped) return { told: "it has had the Heal skill's help once already (Core p. 180)" };
    return t.ok ? { daysOff: 1 + Math.max(0, Math.trunc(num(t.sl))) } : { told: "failed: no days come off" };
  }
  if (inj.kind === "torn") return { told: "the Heal skill does nothing for a major torn muscle but say not to use the limb (Core p. 180)" };
  return { told: `${t.ok ? "passed" : "failed"}: the book gives the Heal skill no set effect on this injury, so what it does is your ruling` };
}
// A "surgery <name>" Heal. target: {kind} (an injury or a Critical Wound on the patient); surgeon: has the Talent
// -> {refused} | {treated: bool, told, after: true (the Endurance Test the patient takes either way)}
export function surgeryHelp(target, t, { surgeon = false } = {}) {
  if (!surgeon) return { refused: "the healer has no Surgery Talent (Core p. 146): find a doktor or a barber-surgeon" };
  if (target.kind === "amputation") {
    if (target.treated) return { refused: "a surgeon has treated it already" };
    return { treated: !!t.ok, told: t.ok ? "the stump is treated: the Wound it held back can heal now" : "failed: it is not treated, and its Wound stays open", after: true };
  }
  return { treated: false, told: `${t.ok ? "passed: take off what the book says this surgery ends (the Critical Wound's own entry)" : "failed: nothing is ended"}; that part is your ruling`, after: true };
}
// the book's loss for a badly set bone, in words (which one applies hangs on where the break is)
export const boneLoss = (grade) => { const n = (BONE[grade] ?? BONE.minor).loss; return `a permanent loss by the book (Core p. 179): -${n} to Agility Tests with a damaged arm, -${n} to the Agility characteristic for a body or leg break, or -${n} to spoken Language Tests for a head break`; };
export const injuryEndNote = (k) => (k.kind === "torn" && k.grade === "major" ? " (a major torn muscle: by the book its penalty now drops to -10 and it heals fully after 30 less Toughness Bonus days more, Core p. 180: yours to set)" : "");
// "Lambert: Torn Muscle (Minor), 19 days left" / "Miri: Severed Hand, for good, 1 Wound stays open until a surgeon treats it"
// what the item's own effect does with its penalty (injuries.json's effect, read by the PC step's probe): so it is
// counted once
// (PC step 2026-12-16: a roll made by code, with no window, does not count a penalty the window offers)
const CARRY_HOW = { applies: " [the sheet applies it by itself: never add it]",
  choice: " [a player's own roll window offers it, ticked by itself or by the player: never put it in a PC's test line too; a roll made by code does not count it: put it in that roll's modifier]" };
// What a roll's own list of modifiers says it counted of what the roller carries. html: the system's
// context.breakdown.modifiersBreakdown ("&#8226; Label (-10 Modifier)<br>..."); names: the roller's injury and Critical
// Wound items, their effects and their scripts' labels -> "counted: Torn Arm Muscle -10" | ""
export function countedText(html, names = []) {
  const want = (names ?? []).map((n) => lc(n).replace(/\s*\((minor|major)\)$/, "")).filter((n) => n.length > 2);
  if (!want.length) return "";
  const out = [];
  for (const raw of String(html ?? "").split(/<br\s*\/?>|\n|<\/(?:p|li|div)>/i)) {
    const line = raw.replace(/<[^>]+>/g, " ").replace(/&#8226;|&bull;|\u2022/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
    if (!line) continue;
    const m = /^(.*?)\s*\(\s*([+-]?\d+)\b[^)]*\)\s*$/.exec(line);
    const label = (m ? m[1] : line).trim();
    // the window's own words differ from the item's ("Using Torn Muscle (Left Arm)" for Torn Arm Muscle, PC step
    // 12-16): a line is theirs when it holds the name, or every word of the name
    const words = new Set(lc(label).split(/[^a-z]+/).filter(Boolean));
    const whole = (n) => { const w = n.split(/[^a-z]+/).filter((x) => x.length > 2); return w.length > 1 && w.every((x) => words.has(x)); };
    if (!want.some((n) => lc(label).includes(n) || (n.includes(lc(label)) && label.length > 4) || whole(n))) continue;
    const text = m ? `${label} ${Number(m[2]) > 0 ? "+" : ""}${Number(m[2])}` : label;
    if (!out.includes(text)) out.push(text);
  }
  return out.length ? `counted: ${out.join(", ")}` : "";
}
export function carryText(i) {
  const bits = [i.name];
  if (i.kind === "amputation") bits.push(i.treated ? "for good" : "for good; 1 Wound stays open until a surgeon treats it");
  else if (i.permanent) bits.push("for good");
  else if (i.left != null) bits.push(`${plural(i.left, "day")} left`);
  if (i.kind === "broken" && !i.permanent) bits.push(i.set ? "set" : "not set");
  if (i.penalty) bits.push(i.penalty + (CARRY_HOW[i.effect] ?? ""));
  return bits.join(", ");
}

// ====================================================================================================================
// Build 2: a healer for hire (the DM Helper's healer action). Fees and numbers: dm-kit/foundry/healers.json, whose
// defaults are below (the same rows; test_... keeps them in step).
// ====================================================================================================================
export const DEFAULT_HEALERS = [{"kind": "doktor", "name": "a Guild doktor", "status": "Silver 5", "fee": 60, "fee_min": 48, "fee_max": 72, "heal": 51, "ib": 4, "surgery": true, "worked": "Up in Arms hireling profile: Intelligence 41, Heal 51, Surgery, Field Dressing", "page": "Core p. 309 (a single visit costs 4 to 6 shillings); Up in Arms p. 113"}, {"kind": "barber", "name": "a barber-surgeon", "status": "Silver 3", "fee": 36, "heal": 50, "ib": 4, "surgery": true, "worked": "Physician, the Career's second level: Intelligence 30 + 10 = 40, Heal 40 + 10 = 50; Talents Field Dressing and Surgery", "page": "Core pp. 57, 309"}, {"kind": "apprentice", "name": "a physician's apprentice", "status": "Brass 4", "fee": 4, "heal": 40, "ib": 3, "surgery": false, "worked": "Physician's Apprentice, the first level: Intelligence 30 + 5 = 35, Heal 35 + 5 = 40; Talent Field Dressing", "page": "Core pp. 57, 309"}, {"kind": "apothecary", "name": "an apothecary's apprentice", "status": "Brass 3", "fee": 3, "heal": 40, "ib": 3, "surgery": false, "worked": "Apothecary's Apprentice, the first level: Intelligence 30 + 5 = 35, Heal 35 + 5 = 40", "page": "Core pp. 53, 309"}, {"kind": "hedge", "name": "a hedge witch", "status": "Brass 2", "fee": 2, "heal": 40, "ib": 3, "surgery": false, "worked": "Hedge Witch, the Career's second level: Intelligence 30 (not one of the Career's Characteristics), Heal 30 + 10 = 40", "page": "Core pp. 78, 309"}, {"kind": "temple", "name": "a priestess of Shallya", "status": "Silver 1", "fee": 0, "heal": 40, "ib": 3, "surgery": false, "donation": true, "worked": "Priest, the Career's second level: Intelligence 30 (not one of the Career's Characteristics), Heal 30 + 10 = 40", "page": "Core pp. 58, 189, 204, 210 (no fee; a donation is expected, never demanded)"}, {"kind": "printed", "name": "a healer with a printed price", "printed": true, "surgery": false, "worked": "a place's own healer in a book Dustin owns: the DM gives fee, target (their Heal) and ib as printed, and source (the book and page)", "page": "that book"}];
const HEALER_FOR = ["heal", "tend", "staunch", "dressed", "injury", "surgery"];
// What the healer action asks. a: {kind, patient, for, name?, fee? (bp, already read), donation? (bp), target?, ib?,
// source?, payer?}; -> {refused} | {row, name, mode, what, bp (0: no card), heal, ib, surgery, page, note}
export function healerPlan(a = {}, table = DEFAULT_HEALERS) {
  const kinds = table.map((r) => r.kind);
  const row = table.find((r) => r.kind === lc(a.kind));
  if (!row) return { refused: `healer needs kind: ${kinds.join(" | ")}` };
  if (!String(a.patient ?? "").trim()) return { refused: "healer needs patient: who is treated" };
  const ends = healEnds([`on ${a.patient}`, ...(a.for && lc(a.for) !== "heal" ? [String(a.for)] : [])]);
  if (!ends || ends.rest.length || !HEALER_FOR.includes(ends.mode)) return { refused: `healer needs for: heal | tend | staunch | dressed | injury <name> | surgery <name> (not "${a.for ?? ""}")` };
  const out = { row, name: String(a.name ?? "").trim() || row.name, mode: ends.mode, what: ends.what ?? null, heal: row.heal, ib: row.ib, surgery: !!row.surgery, page: row.page, note: "" };
  if (row.printed) {
    if (!(num(a.fee) > 0) || !Number.isFinite(Number(a.target)) || !Number.isFinite(Number(a.ib)) || !String(a.source ?? "").trim()) {
      return { refused: 'kind "printed" is a healer a book prints: give fee (the printed price), target (their Heal), ib (their Intelligence Bonus) and source (the book and page). Never make a price up' };
    }
    Object.assign(out, { bp: num(a.fee), heal: Number(a.target), ib: Number(a.ib), surgery: a.surgery === true, page: String(a.source).trim() });
  } else if (row.donation) {
    out.bp = Math.max(0, num(a.donation));
    out.note = out.bp ? "a donation the player offered" : "no fee: a donation is expected, never demanded. If a player offers one, ask for that sum with donation";
  } else if (a.fee != null && a.fee !== "") {
    const lo = row.fee_min ?? row.fee, hi = row.fee_max ?? row.fee;
    if (num(a.fee) < lo || num(a.fee) > hi) return { refused: lo === hi ? `the book's fee for ${row.name} is fixed (${row.page}): leave fee out` : `the book's fee for ${row.name} runs from ${lo / 12} to ${hi / 12} shillings (${row.page}): a fee outside it is not the book's` };
    out.bp = num(a.fee);
  } else out.bp = row.fee;
  if (out.mode === "surgery" && !out.surgery) return { refused: `${row.name} has no Surgery Talent (Core p. 146): a doktor or a barber-surgeon does surgery` };
  return out;
}
// what the visit is called on the pay card and in the job
export const healerJob = (p, patient) => `${p.name}: ${p.mode === "heal" ? "healing" : p.mode === "tend" ? "a day's care" : p.mode === "staunch" ? "staunching" : p.mode === "dressed" ? "healing with clean dressings" : `${p.mode} (${p.what})`} for ${patient}`;
