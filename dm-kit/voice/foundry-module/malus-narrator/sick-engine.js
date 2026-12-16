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
export const HEAL_MODES = ["heal", "staunch", "dressed", "tend"];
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
  if (o.dressed) bits.push(`clean dressings: no Infection comes of these wounds${w.used?.length ? `; used: ${w.used.join(", ")}` : ""}`);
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
