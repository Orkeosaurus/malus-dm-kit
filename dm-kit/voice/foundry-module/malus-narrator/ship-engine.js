// Malus Narrator: big ships with a crew, the pure half (sailing #132, Build 2; brief project-files/briefs/sailing.md).
// No Foundry: ship.js passes everything in. Campaign-neutral: no scene, actor or place name here.
// Test: tools/test/ship-engine.test.mjs. The rules are Sea of Claws', its page named at each part:
//   - a Crew Test: who rolls what, whose roll counts double, short hands, the sum (Sailing Larger Vessels, "Crew Tests")
//   - Morale: a week's reckoning and what it does (same, "Morale")
//   - Manann's Mood, the days to the next Shipboard Event, a port's (Extended Voyages, "Events at Sea")
//   - days under way, stores, a voyage in one roll (same; Sailing Larger Vessels, "Provisions")
//   - the guns: which bear, a short gun crew, guns badly placed (Boats and Boatbuilding, "Artillery Pieces")
//   - what a week's Endeavour comes to where it is a sum (Extended Voyages, "Endeavours at Sea")
// Wind, weather, bearings, chases and collisions are sail-engine.js's: a big ship meets the same sea.

const lc = (s) => String(s ?? "").trim().toLowerCase();
const num = (n, d = 0) => (Number.isFinite(Number(n)) ? Number(n) : d);
const half = (n) => Math.round(n * 2) / 2;

// ---------------------------------------------------------------- jobs aboard and Crew Tests
// skills: any of these stands for the job
export const ROLES = {
  captain: { name: "Captain", skills: ["Leadership"], does: "takes stock and gives the orders" },
  helm: { name: "Helm", skills: ["Sail"], does: "steers" },
  lookout: { name: "Lookout", skills: ["Perception"], does: "watches the sea" },
  deckhand: { name: "Deckhand", skills: ["Sail", "Row"], does: "works the ropes or the oars" },
  navigator: { name: "Navigator", skills: ["Navigation"], does: "finds the way" },
  gunner: { name: "Gunner", skills: ["Ranged (Blackpowder)"], does: "has charge of the guns" },
  cook: { name: "Cook", skills: ["Trade (Cook)"], does: "keeps the crew fed" },
  surgeon: { name: "Surgeon", skills: ["Heal"], does: "looks after the sick and the hurt" },
  chantyman: { name: "Chantyman", skills: ["Entertain (Singing)"], does: "sings the work along" },
};
export const roleOf = (word) => Object.keys(ROLES).find((k) => k === lc(word) || lc(ROLES[k].name) === lc(word)) ?? null;
// The kinds of Crew Test, by the names of the module's own test items. vital: the job whose SL count double, where the book's
// words say it (progress: the whirlpool's example); it marks the others by print alone, so theirs is read off the module's
// item (ship-table.js vitalOf)
export const TESTS = {
  progress: { name: "Boat Handling for Progress", re: /progress|headway/, roles: ["captain", "chantyman", "deckhand", "helm", "navigator"], vital: "captain" },
  chase: { name: "Boat Handling for Progress in Pursuits", re: /pursuit|chase|race|racing/, roles: ["captain", "chantyman", "deckhand", "helm", "navigator"], vital: "deckhand" },
  manoeuvre: { name: "Boat Handling for Manoeuvres", re: /manoeuv|maneuv/, roles: ["captain", "navigator", "deckhand", "helm", "chantyman"], vital: "helm" },
  perception: { name: "Perception", re: /percept|lookout|watch/, roles: ["lookout", "navigator", "deckhand", "helm", "chantyman"], vital: "lookout" },
  navigation: { name: "Navigation", re: /navigat|bearing/, roles: ["captain", "deckhand", "helm", "lookout", "navigator"], vital: "navigator" },
  batten: { name: "Batten Down the Hatches", re: /batten|hatches/, roles: ["captain", "lookout", "deckhand", "helm", "chantyman"], vital: null },
  pests: { name: "Pest Control", re: /pest|rats|vermin/, roles: ["captain", "lookout", "deckhand", "helm", "chantyman"], vital: null },
  hard: { name: "Hard Going", re: /hard going/, roles: ["chantyman", "cook", "navigator", "deckhand", "surgeon"], vital: null },
  maintenance: { name: "Maintenance", re: /mainten|repair/, roles: ["captain", "chantyman", "deckhand", "helm", "navigator"], vital: null },
  fire: { name: "Fire Battery", re: /fire|battery|broadside|guns/, roles: ["captain", "chantyman", "deckhand", "gunner", "helm"], vital: null },
};
// the DM's words -> a kind's key; "chase" is looked for before "progress", which the book's own name for it holds too
const ORDER = ["chase", "hard", "progress", "manoeuvre", "perception", "navigation", "batten", "pests", "maintenance", "fire"];
export const testOf = (word) => ORDER.find((k) => k === lc(word) || TESTS[k].re.test(lc(word))) ?? null;

const STEPS = ["veasy", "easy", "average", "challenging", "difficult", "hard", "vhard"];
export const harder = (difficulty, steps = 1) => STEPS[Math.min(STEPS.length - 1, Math.max(0, STEPS.indexOf(difficulty) + steps))] ?? difficulty;
// Who rolls for a kind of test. people: those with a name and a job, [{id, name, roles: [key], pc, worthy, hand}]; crew: the
// jobs the hands without a name can do, or true for every one. A player's character stands for everyone at that job, and more than one there all roll;
// an NPC rolls for a job no PC has, or beside one when worthy (a patron, a nemesis). hand: a PC whose job is not needed here
// and who chose to lend one: a deckhand. Two jobs in one test: both rolls two steps harder.
// -> [{role, id, name, pc, harder, crew?}]; crew: the hands without a name, one roll a job at their own skill
export function whoRolls(kind, { people = [], crew = false } = {}) {
  const t = TESTS[kind], out = [];
  if (!t) return out;
  const jobs = people.map((p) => {
    const mine = t.roles.filter((r) => (p.roles ?? []).includes(r));
    return { p, mine: !mine.length && p.pc && p.hand ? ["deckhand"] : mine };
  });
  for (const role of t.roles) {
    const at = jobs.filter((j) => j.mine.includes(role)), pcs = at.filter((j) => j.p.pc);
    const npcs = at.filter((j) => !j.p.pc).filter((j, i) => j.p.worthy || (!pcs.length && i === 0));
    for (const { p, mine } of [...pcs, ...npcs]) out.push({ role, id: p.id ?? null, name: p.name, pc: !!p.pc, harder: mine.length > 1 ? 2 : 0 });
    if (!pcs.length && !npcs.length && (crew === true || (crew || []).includes(role))) out.push({ role, id: null, name: "the crew", crew: true, pc: false, harder: 0 });
  }
  return out;
}
// "Short Handed": have, need: heads. A small crew misses every hand: -2 SL and no more than a bare success; a crew of ten or
// more, -2 for each whole tenth missing
export function shortHanded({ have, need } = {}) {
  const n = num(need), missing = n - num(have);
  if (!(n > 0) || missing <= 0) return { sl: 0, bare: false };
  const times = n < 10 ? 1 : Math.floor((missing * 10) / n);
  return { sl: times ? -2 * times : 0, bare: times > 0 };
}
export const BARE = 1;   // the most SL a bare ("marginal") success has
// The sum. rolls: [{role, name, sl}]; vital: the job that counts double; adds: [{why, sl}] (short hands, Morale, someone at
// work against her: 1 to 5 off, no craftsman for a repair: 2 off) -> {total, ok, even, parts, adds}. even: a total of 0,
// which the DM may count as a success
export function crewSum(rolls = [], { vital = null, adds = [], bare = false } = {}) {
  const parts = rolls.map((r) => ({ ...r, double: r.role === vital, counts: num(r.sl) * (r.role === vital ? 2 : 1) }));
  const on = adds.filter((a) => num(a.sl));
  const raw = parts.reduce((n, p) => n + p.counts, 0) + on.reduce((n, a) => n + num(a.sl), 0), total = bare ? Math.min(BARE, raw) : raw;
  return { total, ok: total >= 1, even: total === 0, parts, adds: on, held: raw > total };
}
export const NO_CRAFTSMAN = -2;   // a Maintenance test in place of a craftsman's own

// ---------------------------------------------------------------- Morale
export const MORALE_START = 75;
export const WEEK = 8;   // days, the Empire's week (the book says it of a voyage's weeks)
// A band: captain: SL on the captain's Leadership; crew: SL on every Crew Test; leave: who in a hundred stays ashore. The
// book has no row for 10 or less: there the last row's numbers stand and the DM says what a crew that far gone does (silent)
export function moraleBand(n) {
  const m = Math.trunc(num(n));
  if (m > 100) return { key: "master", captain: 2, crew: 1, leave: 0, silent: false };
  if (m > 75) return { key: "fine", captain: 1, crew: 0, leave: 0, silent: false };
  if (m > 50) return { key: "contented", captain: 0, crew: 0, leave: 4, silent: false };
  return { key: m > 10 ? "knaves" : "lost", captain: -1, crew: -1, leave: 16, silent: m <= 10 };
}
// A crew that is mostly the players' own, or zealots, has none
export const hasMorale = ({ crew = 0, pcs = 0, zealous = false } = {}) => !zealous && num(crew) > num(pcs);
// The week's reckoning: d10s, plus or minus, for each thing that was so
export const MORALE = {
  "generous pay": 2, "regular pay": 1, "irregular pay": -1, "miserly pay": -2, "no pay": -3,
  "good food": 1, "hard tack only": -1, "short rations": -2, starving: -4,
  "officer to every ten": 1, "under an officer to thirty": -2, "under an officer to fifty": -3, "short hands": -1,
  "able captain": 2, "poor captain": -2, "brave captain": 1, "cowardly captain": -2, "captain scorns the crew": -2,
  "shore leave": 1, "leave refused": -2, "a week from port": -1,
  "good omen": 1, "bad omen": -1, "Manann pleased": 1, "Manann displeased": -2,
  "uncharted waters": -1, "hostile waters": -2, "sea monster": -1, disease: -2,
};
export const moraleKey = (word) => Object.keys(MORALE).find((k) => lc(k) === lc(word)) ?? null;
// officers to crew: only the worst that is true counts
export function officersKey({ officers = 0, crew = 0 } = {}) {
  const o = num(officers), c = num(crew);
  if (!(c > 0)) return null;
  if (o * 10 >= c) return "officer to every ten";
  if (o * 50 < c) return "under an officer to fifty";
  return o * 30 < c ? "under an officer to thirty" : null;
}
// what code knows of a week by itself -> keys of MORALE. food: "good" | "basic" | "tack" | "short" | "starving"
export function weekFacts({ officers, crew, need, food = "basic", sinceport = 0 } = {}) {
  const fed = { good: "good food", tack: "hard tack only", short: "short rations", starving: "starving" }[food];
  return [officersKey({ officers, crew }), fed, num(need) > num(crew) ? "short hands" : null, num(sinceport) >= WEEK ? "a week from port" : null].filter(Boolean);
}
export const moraleDice = (keys) => keys.reduce((n, k) => n + Math.abs(MORALE[k] ?? 0), 0);
// dice: the d10s in the keys' order -> {morale, parts: [{key, n}]}
export function reckon(morale, keys, dice) {
  let i = 0, now = num(morale, MORALE_START);
  const parts = keys.filter((k) => MORALE[k]).map((key) => {
    let sum = 0;
    for (let d = 0; d < Math.abs(MORALE[key]); d++) sum += num(dice[i++]);
    const n = Math.sign(MORALE[key]) * sum;
    now += n;
    return { key, n };
  });
  return { morale: now, parts };
}

// ---------------------------------------------------------------- Manann's Mood
// what pleases or angers him: [sign, d10s, a flat number]; of: only one of a kind counts (the best sacrifice; how the
// priest or the moon stands now)
const MOOD = {
  "Stromfels' folk thwarted": [1, 3, 0], "birth caul aboard": [1, 2, 0], "born at sea": [1, 0, 5], "prayers each watch": [1, 0, 5, "prayer"], "prayers spoken at the table": [1, 1, 0, "prayer"],
  "large sacrifice": [1, 2, 5, "sacrifice"], "medium sacrifice": [1, 1, 5, "sacrifice"], "small sacrifice": [1, 0, 5, "sacrifice"],
  "sinless priest aboard": [1, 1, 5, "priest"], "priest with few sins aboard": [1, 0, 5, "priest"], "sinful priest aboard": [-1, 0, 10, "priest"],
  "full moon": [1, 1, 0, "moon"], "waning moon": [-1, 0, 5, "moon"], "happy ship's cat": [1, 1, 0], "ship's cat ill or hurt": [-1, 1, 0],
  "sailed into a red sky": [-1, 0, 5], "hat overboard": [-1, 0, 5], "unlucky word": [-1, 0, 5], "sailed on a Festag": [-1, 1, 0], "sailed on the 13th": [-1, 2, 0],
  "ship renamed": [-1, 1, 0], "bananas aboard": [-1, 1, 0], "another god invoked": [-1, 1, 5], "the sea sworn at": [-1, 2, 0], "albatross killed": [-1, 2, 5], "dark powers invoked": [-1, 5, 0],
};
export const MOOD_WORDS = Object.keys(MOOD);
export const moodKey = (word) => MOOD_WORDS.find((k) => lc(k) === lc(word)) ?? null;
export const moodDice = (key) => MOOD[key]?.[1] ?? 0;
// A thing done, dice its d10s. mood: {did: [{key, n}], other: n} -> {mood, n, again}: each counts once, a sacrifice or a
// prayer only when it is worth more than the last, a priest's sins and the moon as they now stand
export function moodAdd(mood, key, dice = []) {
  const did = [...(mood?.did ?? [])], same = { mood: { did, other: num(mood?.other) }, n: 0, again: true }, x = MOOD[key];
  if (!x || did.some((d) => d.key === key)) return same;
  const n = x[0] * (x[2] + dice.slice(0, x[1]).reduce((s, d) => s + num(d), 0)), kind = did.find((d) => x[3] && MOOD[d.key]?.[3] === x[3]);
  if (kind && (x[3] === "sacrifice" || x[3] === "prayer") && kind.n >= n) return same;
  return { mood: { did: [...did.filter((d) => d !== kind), { key, n }], other: num(mood?.other) }, n, again: false };
}
// something the table's events or the DM put on it beside the list
export const moodShift = (mood, n) => ({ did: [...(mood?.did ?? [])], other: num(mood?.other) + num(n) });
export const moodTotal = (mood) => (mood?.did ?? []).reduce((s, d) => s + num(d.n), 0) + num(mood?.other);
// what the date and the hold say by themselves as she puts out. sins: the priest of Manann's Sin points, null with none aboard
export function moodSetOut({ festag = false, day = null, moon = null, sins = null, bananas = false } = {}) {
  const priest = sins == null ? null : num(sins) === 0 ? "sinless priest aboard" : num(sins) <= 3 ? "priest with few sins aboard" : num(sins) >= 6 ? "sinful priest aboard" : null;
  return [festag ? "sailed on a Festag" : null, num(day) === 13 ? "sailed on the 13th" : null, { full: "full moon", waning: "waning moon" }[lc(moon)] ?? null, priest, bananas ? "bananas aboard" : null].filter(Boolean);
}
// the roll on Shipboard Events is moved by the whole number, a port's by one either way
export const portShift = (total) => Math.sign(num(total));
// "Every 1d10 days at sea", days ashore not counted. count: {next, gone} -> how many of the days asked for are sailed before
// something happens, and the count after them
export function toEvent(count, days) {
  const left = Math.max(0, num(count?.next) - num(count?.gone)), sailed = Math.min(num(days), left);
  return { sailed, due: sailed >= left, count: { next: num(count?.next), gone: num(count?.gone) + sailed } };
}

// ---------------------------------------------------------------- days under way
// 18 miles a point of Move when she sails day and night, half when she lies to in the dark; each SL of the day's Crew Test
// is about a tenth; pct: the day's wind on her Move (sail-engine.js windEffect)
export const dayMiles = ({ m, sl = 0, night = true, pct = 0 } = {}) => half(Math.max(0, 18 * num(m) * (1 + num(pct) / 100) * (night ? 1 : 0.5) * (1 + num(sl) / 10)));

export const BARREL = 32;   // gallons; a hand drinks one a day, twice that in the heat
export const MONTH = 33;    // days, near enough the Empire's
// Stores: {water: gallons, tack, preserves, broth: rations}. Everyone eats a ration a day, half of them preserves while there
// is tack for the rest; broth is beside it, against scurvy. -> {stores, days: how many were fed and watered in full, dry,
// hungry, food: "basic" (preserves among it) | "tack", broth: true when there was some for all every day}
export function eat(stores, { heads = 0, days = 1, heat = false } = {}) {
  const s = { water: num(stores?.water), tack: num(stores?.tack), preserves: num(stores?.preserves), broth: num(stores?.broth) }, n = Math.max(0, num(heads));
  const out = { stores: s, days: 0, dry: false, hungry: false, food: "tack", broth: n > 0 };
  if (!n) return { ...out, days: num(days), food: "basic" };
  const drink = n * (heat ? 2 : 1), take = (what, want) => { const got = Math.min(s[what], want); s[what] -= got; return got; };
  for (let d = 0; d < num(days); d++) {
    if (take("water", drink) < drink) out.dry = true;
    const salt = take("preserves", Math.max(Math.ceil(n / 2), n - s.tack)), rest = take("tack", n - salt);
    if (salt) out.food = "basic";
    if (salt + rest < n) out.hungry = true;
    if (take("broth", n) < n) out.broth = false;
    if (!out.dry && !out.hungry) out.days++;
  }
  return out;
}
// how long what is aboard will last, in whole days: the shorter of the two
export function lasts(stores, { heads = 0, heat = false } = {}) {
  const n = num(heads);
  if (!(n > 0)) return { days: Infinity, what: null };
  const water = Math.floor(num(stores?.water) / (n * (heat ? 2 : 1))), food = Math.floor((num(stores?.tack) + num(stores?.preserves)) / n);
  return water <= food ? { days: water, what: "water" } : { days: food, what: "food" };
}
// scurvy: a month without fresh food; easier for those who get their broth
export const scurvyDue = (daysWithoutFresh) => num(daysWithoutFresh) >= MONTH;
export const scurvyTest = (broth) => (broth ? "easy" : "challenging");

// "Very Quick Long Voyages": d10, one off for each week at sea, the tens of the Mood and the Hard Going test's SL on it.
// -> what the row costs: crew, cargo and wounds in parts of a hundred, crits (the words are the module's own table's)
export const quickRoll = (d10, { weeks = 0, mood = 0, sl = 0 } = {}) => num(d10) - num(weeks) + Math.trunc(num(mood) / 10) + num(sl);
export function quickCost(n) {
  if (n <= 0) return { crew: 50, cargo: 75, wounds: 75, crits: 3 };
  if (n <= 2) return { crew: 20, cargo: 50, wounds: 50, crits: 2 };
  if (n <= 5) return { crew: 10, cargo: 25, wounds: 25, crits: 1 };
  return n <= 9 ? { crew: 0, cargo: 10, wounds: 0, crits: 0 } : { crew: 0, cargo: 0, wounds: 0, crits: 0 };
}

// ---------------------------------------------------------------- the guns
export const FACINGS = ["bow", "starboard", "stern", "port"];
const FACING_WORDS = { bow: "bow", prow: "bow", fore: "bow", ahead: "bow", stern: "stern", aft: "stern", astern: "stern", port: "port", left: "port", larboard: "port", starboard: "starboard", right: "starboard", turret: "any", any: "any", swivel: "any" };
export const facingOf = (word) => FACING_WORDS[lc(word)] ?? null;
// Range (Core): how far a gun of this reach shoots, when its item has no bands of the system's own -> the modifier | null: out of reach
export function gunBand(yards, range) {
  const d = num(yards), r = num(range);
  if (!(r > 0) || d > 3 * r) return null;
  return d <= r / 10 ? 40 : d <= r / 2 ? 20 : d <= r ? 0 : d <= 2 * r ? -10 : -30;
}
// guns: [{name, facing}] -> those that bear on that side; a turret or a swivel gun bears anywhere
export const bears = (guns, side) => guns.filter((g) => g.facing === "any" || g.facing === side);
// What each kind of gun fires ("Ammunition for Artillery Pieces"; its Qualities and Flaws are Up in Arms', p. 122 to 124):
// range: of the gun's own reach; damage: on the gun's. crew: it is aimed at those on deck, never at the ship; fire: 1 + SL
// Ablaze where it lands; own: a gun the table does not know, by its own item
export const SHOTS = {
  bolt: { name: "bolt", re: /bolt/, range: 1, damage: 0, impale: true },
  ball: { name: "ball", re: /ball|round/, range: 1, damage: 0, blast: 2, impact: true },
  grape: { name: "grapeshot", re: /grape/, range: 0.25, damage: -5, spread: 5, crew: true },
  bomb: { name: "bomb", re: /bomb/, range: 1, damage: 12, blast: 5, impact: true, dangerous: true },
  incendiary: { name: "incendiary", re: /incend|fire/, range: 0.5, damage: 0, blast: 4, fire: true, dangerous: true },
  bullets: { name: "bullets", re: /bullet/, range: 1, damage: 1, spread: 3, impale: true },
  small: { name: "small shot", re: /small/, range: 1, damage: 0, spread: 6, crew: true },
  own: { name: "its own shot", re: /^own$/, range: 1, damage: 0 },
};
// shots: the first is what it is loaded with when nobody says
const GUNS = [{ re: /ballista/, shots: ["bolt"], accurate: true }, { re: /(?<!flame )cannon/, shots: ["ball", "grape"], dangerous: true }, { re: /mortar/, shots: ["bomb", "incendiary"] }, { re: /swivel/, shots: ["bullets", "small"], dangerous: true }];
const gunKind = (gun) => GUNS.find((k) => k.re.test(lc(gun))) ?? { shots: ["own"] };
// the word the DM gave it: the rarer word first, for "incendiary bomb" is no Bomb and "a round of grapeshot" no ball (#163)
const SHOT_READ = ["incendiary", "grape", "small", "bullets", "bomb", "bolt", "ball", "own"];
export const shotOf = (word) => SHOT_READ.find((k) => SHOTS[k].re.test(lc(word))) ?? null;
export const firesShot = (gun, word) => gunKind(gun).shots.includes(shotOf(word));
export const loadOf = (gun, word = null) => (word && firesShot(gun, word) ? shotOf(word) : gunKind(gun).shots[0]);
// what the Gunner is called on: powder by its own Skill (Engineering serves it as well), a ballista by Crossbow. guns: those
// to be served, none yet: powder
export const GUN_SKILLS = { powder: ["Ranged (Blackpowder)", "Ranged (Engineering)"], bow: ["Ranged (Crossbow)"] };
export const gunSkills = (guns = []) => [...(!guns.length || guns.some((g) => g.powder) ? GUN_SKILLS.powder : []), ...(guns.some((g) => !g.powder) ? GUN_SKILLS.bow : [])];
// "Boat Hit Location": rigged: she has a sail, oared: she has oars -> the part a d100 lands on
export function partOf(roll, { rigged = true, oared = false, sealed = false } = {}) {
  const d = num(roll);
  if (d <= 9) return sealed ? "hull" : "crew";
  if (d <= 20) return rigged ? "rigging" : oared ? "oars" : "hull";
  if (d <= 40 && rigged && oared) return "oars";
  return d <= 65 ? "hull" : d <= 84 ? "fixtures" : "cargo";
}
// a hit is a Critical on a double, an Impale weapon's on any round ten as well
export const isCrit = (roll, impale = false) => isDouble(roll) || (impale && num(roll) % 10 === 0);
export const isDouble = (roll) => num(roll) > 0 && num(roll) % 11 === 0 || num(roll) === 100;
// "Misfires" (Core p. 160): a failed double Fumbles, a Dangerous gun's failed 9 too; an even one bursts a blackpowder gun
export const bursts = ({ roll, ok, powder, dangerous = false }) => !ok && !!powder && num(roll) % 2 === 0 && (isDouble(roll) || (dangerous && /9/.test(String(num(roll)))));
// guns: [{name, facing, range, damage, need, powder, reload, ...}] that bear and are loaded; each aimed at the enemy's distance
// by its own reach, the Gunner by the best. plain: a ballista served without the Skill, on Ballistic Skill alone, loses its
// Qualities -> {best: the modifier on the Gunner's roll, shots: [{gun: its index, adj: the SL it loses for its own reach and
// a short crew, ...}], far: how many cannot reach}
export function layGuns(guns, { yards, shot = null, hands = null, plain = false } = {}) {
  const shots = [];
  for (const g of guns) {
    const key = loadOf(g.name, shot), s = SHOTS[key], kind = gunKind(g.name), band = gunBand(yards, g.range * s.range), c = gunCrew(g.need, hands == null ? g.need : hands);
    if (band == null || c.none) continue;
    const spread = num(s.spread ?? g.spread), wild = !!(kind.dangerous || g.dangerous || s.dangerous);
    shots.push({ gun: g.at, name: g.name, shot: key, mod: band + (kind.accurate && !plain ? 10 : 0), damage: num(g.damage) + s.damage + (band === 40 ? spread : band === -30 ? -spread : 0), crew: c, powder: !!g.powder, dangerous: wild || c.dangerous, twice: wild && c.dangerous,
      hits: band === 40 ? 1 : 1 + spread, blast: num(s.blast ?? g.blast), impact: !!s.impact, impale: !!s.impale && !plain });
  }
  const best = shots.length ? Math.max(...shots.map((x) => x.mod)) : 0;
  return { best, shots: shots.map((x) => ({ ...x, adj: (x.mod - best) / 10 - (x.crew.imprecise ? 1 : 0) - (x.twice ? 1 : 0) })), far: guns.length - shots.length };
}
// Impact and a misfire add the units die of the Gunner's roll; a 0 is a ten
export const units = (roll) => num(roll) % 10 || 10;
// "Crewed": need 2 to 4, have fewer -> what the gun suffers, each step on top of the last (a Flaw it has already: a further
// -10 on the shot, layGuns)
export function gunCrew(need, have) {
  const short = Math.max(0, num(need) - Math.max(0, num(have))), none = num(have) <= 0;
  return { none, slow: !none && short >= 1, imprecise: !none && short >= 2, dangerous: !none && short >= 3 };
}
// "Placing Cannon on Deck": guns: [{facing, enc}]; past a quarter of her Carries on one side, and past half, unless ballast
// makes it good -> {m, man, handling}, each to be taken off
export function gunTrim(guns, carries, { ballast = false } = {}) {
  const c = num(carries), worst = c > 0 && !ballast ? Math.max(0, ...FACINGS.map((f) => guns.filter((g) => g.facing === f).reduce((n, g) => n + num(g.enc), 0))) / c : 0;
  const n = worst > 0.5 ? -2 : worst > 0.25 ? -1 : 0;
  return { m: n, man: n, handling: n };
}

// ---------------------------------------------------------------- Endeavours at sea, one each week of sailing
// Train Crew: Leadership then the skill, both Hard. lead, skill: {ok, sl}; own: the teacher's advances; had: the crew's so
// far -> {advances, pence: the grog, two shillings a head} or null when either failed or there is nothing more to teach
export function trainCrew({ lead, skill, own = 0, had = 0, heads = 0 } = {}) {
  const to = Math.min(num(own), num(had) + Math.max(0, num(lead?.sl)));
  return lead?.ok && skill?.ok && to > num(had) ? { advances: to, pence: 24 * num(heads) } : null;
}
// Opportune Trade: three Difficult Haggle rolls towards 10 SL, on what was put in, at most her free Encumbrance in crowns
export const TRADE = { sl: 10, tries: 3, difficulty: "difficult" };
export function trade(invested, total) {
  const over = num(total) - TRADE.sl, x = num(invested);
  return over >= 6 ? x * 1.2 : over >= 0 ? x * 1.1 : over > -6 ? x / 2 : 0;
}
// Ship Maintenance: Encumbrance of ship parts for the Wounds put back, two for each five
export const partsFor = (wounds) => 2 * Math.ceil(Math.max(0, num(wounds)) / 5);
