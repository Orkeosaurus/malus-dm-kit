// Malus Narrator: big ships with a crew (ship.js), a part: what the parts share: the ship's own record, her crew's numbers,
// the people aboard and what each can do, the crew as one hand at the tiller (sailing #132, Build 2).
// ship.js holds the map of the parts. Top level here uses no other part.
import * as S from "./ship-engine.js";
import { G, actorOf, lc, numberIn, refuse, skillOf, spaceOf, total, trained } from "./sail-table.js";
import { isPC } from "./party.js";

export const SHIP = "malusShip";          // on the ship's sheet: her crew, their jobs, Morale, Mood, stores; it outlasts a voyage
export const CREWTEST = "malusCrewTest";  // on the ship's sheet: the Crew Test some still owe their part of
export const SHIP_ASK = "ship";           // the test engine's name for these files' tests
// what each nameless kind of hand is called on by the DM's words "20 Sailor, 2 Officer, Cook"
const OFFICER = /officer|captain|mate\b|bosun|boatswain|master/i;

// ---------------------------------------------------------------- the record
// {kinds: [{name, n, officer, jobs: {role: {skill, n}}, tb, w: a hand's own Wounds, status: for their pay}], trained: {skill: advances}, need, people: [{id, name, skill, roles, hand, worthy}],
//  morale, zealous, week: {days, was: [words]}, mood, event: {next, gone}, stores, port: days since one, fresh: days without
//  fresh food, broth, guns: [{...}], ballast, sealed: the DM's word on it, or nothing}
export const shipOf = (boat) => boat?.flags?.world?.[SHIP] ?? null;
export const copy = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
export const keepShip = (boat, s) => boat.update({ [`flags.world.${SHIP}`]: copy(s) });
export const handsOf = (s) => (s?.kinds ?? []).reduce((n, k) => n + (Number(k.n) || 0), 0);
// everyone who works her: the hands and the people with names
export const crewOf = (s) => handsOf(s) + (s?.people ?? []).filter((p) => p.roles.length || p.hand).length;
export const officersOf = (s) => (s?.kinds ?? []).filter((k) => k.officer).reduce((n, k) => n + (Number(k.n) || 0), 0);
// Dwarfs, "Watercraft": their seagoing ships are metal, under steam and sealed from keel to crow's nest, the guns in turrets
export const sealedOf = (boat) => shipOf(boat)?.sealed ?? (/wfrp4e-dwarfs/.test(boat?._stats?.compendiumSource ?? "") && /monitor|ironclad|dreadnought|submersible|nautilus/i.test(boat.name));
export const steamOf = (boat) => sealedOf(boat) || [...(boat?.items ?? [])].some((i) => /steam engine/i.test(i.name ?? ""));
export const pcsOf = (s) => (s?.people ?? []).filter((p) => isPC(actorOf(p)));
// Morale's own row, or null where the crew has none ("mostly Player Characters", or zealots)
export const bandOf = (s) => (s && S.hasMorale({ crew: handsOf(s), pcs: pcsOf(s).length, zealous: s.zealous }) ? S.moraleBand(s.morale) : null);
// the crew as one hand: at the tiller, at the charts, on watch (sail.js)
export const crewHand = (boat) => ({ id: null, name: "the crew", crew: boat.id, people: shipOf(boat).people.map((p) => p.id).filter(Boolean) });

// ---------------------------------------------------------------- who can do what
// The lookout's and the deckhand's work anyone may try (a Basic Skill, on its Characteristic); the rest is for whoever has learned it
const ANYONE = { Perception: "i", Row: "s", Leadership: "fel", Navigation: "i", "Entertain (Singing)": "fel" };
// what this sheet brings to a job -> {skill: its name on the sheet, n, trained} | null when it cannot do it
export function jobSkill(a, role) {
  const can = S.ROLES[role].skills.map((skill) => {
    const i = skillOf(a, skill), t = trained(a, skill);
    if (i && t) return { skill: i.name, n: total(i), trained: true };
    if (!ANYONE[skill]) return null;
    return { skill: i?.name ?? skill, n: i ? total(i) : numberIn(a?.system?.characteristics?.[ANYONE[skill]]) ?? 0, trained: false };
  }).filter(Boolean);
  return can.sort((x, y) => y.trained - x.trained || y.n - x.n)[0] ?? null;
}
// a nameless hand of a kind works at what its profile has learned, and any of them can haul or keep a lookout
const COMMON = ["lookout", "deckhand"];
function jobsOf(a) {
  const jobs = {};
  for (const role of Object.keys(S.ROLES)) { const x = jobSkill(a, role); if (x && (x.trained || COMMON.includes(role))) jobs[role] = { skill: x.skill, n: x.n }; }
  return jobs;
}
// the hand of the crew best at a job, with what they were taught ("Train Crew") -> {skill, n} | null
export function crewSkill(s, role) {
  const can = (s?.kinds ?? []).filter((k) => k.n > 0 && k.jobs[role]).map((k) => ({ ...k.jobs[role], n: k.jobs[role].n + (Number(s.trained?.[k.jobs[role].skill]) || 0) }));
  return can.sort((x, y) => y.n - x.n)[0] ?? null;
}
export const crewJobs = (s) => Object.keys(S.ROLES).filter((r) => crewSkill(s, r));

// ---------------------------------------------------------------- signing on
const BOOKS = ["wfrp4e-soc", "wfrp4e-up-in-arms", "wfrp4e-core"];   // whose profiles a name is looked for in, in this order
async function profile(name, space) {
  const names = [lc(name), lc(name).replace(/s$/, ""), lc(name).replace(/men$/, "man")];
  const here = [...G().actors].find((a) => a.type !== "vehicle" && !isPC(a) && spaceOf(a) === space && names.includes(lc(a.name)));
  if (here) return here;
  for (const book of BOOKS) for (const pack of G().packs ?? []) {
    if (pack?.metadata?.type !== "Actor" || pack.metadata.packageName !== book) continue;
    const row = [...(pack.index ?? [])].find((r) => names.includes(lc(r.name)));
    if (row) return pack.getDocument(row._id ?? row.id);
  }
  return null;
}
// "20 Sailor, 2 Officer, Cook" or [{name, n, skill, jobs: [role]}] -> kinds; throws the line why not
export async function signOn(words, space) {
  const rows = (Array.isArray(words) ? words : String(words).split(/\s*[,;]\s*|\s+and\s+/)).filter(Boolean).map((w) => {
    if (typeof w === "object") return w;
    const m = /^(\d+)?\s*(?:x\s+)?(.+)$/.exec(String(w).trim());
    return { n: m?.[1] ? Number(m[1]) : 1, name: m?.[2] ?? String(w) };
  });
  const kinds = [];
  for (const r of rows) {
    const n = Math.max(0, Math.trunc(Number(r.n ?? 1)) || 0), name = String(r.name ?? "hand");
    if (Number(r.skill) > 0) {
      const roles = (Array.isArray(r.jobs) ? r.jobs : r.jobs ? String(r.jobs).split(/\s*,\s*/) : ["helm", "lookout", "deckhand"]).map((j) => S.roleOf(j) ?? wrongJob(j));
      kinds.push({ name, n, officer: !!r.officer || OFFICER.test(name), jobs: Object.fromEntries(roles.map((k) => [k, { skill: S.ROLES[k].skills[0], n: Number(r.skill) }])) });
      continue;
    }
    const a = await profile(name, space);
    if (!a) throw refuse(`no sheet and no book's profile is called "${name}". The Sea of Claws has Sailor, Officer, Landsman, Huffer, Doktor and Seasoned Mercenary; for others say {name: "${name}", n: ${n}, skill: 45, jobs: ["cook"]}.`);
    kinds.push({ name: a.name, n, officer: OFFICER.test(a.name), jobs: jobsOf(a), tb: numberIn(a.system?.characteristics?.t?.bonus) ?? 3, w: numberIn(a.system?.status?.wounds?.max) ?? 12, status: a.system?.details?.status?.value ?? null });
  }
  return kinds;
}
export const JOB_WORDS = Object.values(S.ROLES).map((r) => r.name).join(", ");
export function wrongJob(word) { throw refuse(`"${word}" is no job aboard: ${JOB_WORDS}.`); }

// ---------------------------------------------------------------- the ship's own sheet
// Which job counts double in a kind of test: the book's words, else the mark on the module's own test item on her sheet
// (its roles listed with one marked vital, by name or by the id of a role item beside it)
export function vitalOf(boat, kind) {
  const told = S.TESTS[kind]?.vital;
  if (told) return told;
  const items = [...(boat?.items ?? [])], t = items.find((i) => i.type === "vehicleTest" && S.testOf(i.name) === kind);
  const seen = new Set();
  const find = (x) => {
    if (!x || typeof x !== "object" || seen.has(x)) return null;
    seen.add(x);
    if (x.vital === true || x.vital?.value === true) {
      const by = [x.name, x.role, items.find((i) => i.type === "vehicleRole" && [x.id, x._id, x.uuid].includes(i.id))?.name].map((w) => S.roleOf(w)).find(Boolean);
      if (by) return by;
    }
    for (const y of Object.values(x)) { const r = find(y); if (r) return r; }
    return null;
  };
  try { return find(copy(t?.system)); } catch { return null; }
}
