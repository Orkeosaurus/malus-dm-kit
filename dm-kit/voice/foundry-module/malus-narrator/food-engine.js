// Malus Narrator: food and water, the engine (issue #80, 2026-12-04).
// Brief: project-files/briefs/food-and-water.md in the repo. Dustin, 2026-11-27: "test thirst and starvation. maybe add
// a tracker to help players know when they need to eat and drink"; his thirteen answers are the brief's "Decisions".
//
// Away from anywhere that sells food the game counts what each character eats and drinks, dawn to dawn. Food is what
// the sheet holds; water is free unless the DM marks it scarce. Each day without food or water is counted; the book's
// Endurance test falls due (water each day, food every second day, every third with Stone Soup, Core pp. 145, 181) at
// Challenging, then 10 harder each test, never past Very Hard. A first fail puts the system's small penalty on
// (thirst1, starvation1), every later fail the big one (thirst2, starvation2) and 1d10 Wounds less Toughness Bonus.
// A full day of food and water ends it all.
//
// Pure: no Foundry call in this file. food.js is its hands in Foundry (the sheets, the flags, the tests, the system's
// effects, the strip, the chat lines). Tested with node: tools/test/food.test.mjs.
//
// One state per person on the actor (flags.world.malusFood), so a player's own window can read it:
//   noFood, noWater   days in a row without food, without water
//   tests {food, water}   tests made in this spell of that need (they set the next test's difficulty)
//   fails {food, water}   failed tests since the last full day fed (they set the effect: 1 the small one, 2+ the big one)
//   skins   gallons left in their own containers (null: full)
//   half    true: Stone Soup's second half day of a ration is left over
//   fed     null | {at, water, why}: a day covered some other way (foraged, a farmer's table), the day that holds `at`
//   skip    null | {at}: the player said their character goes without food that day
//   waterFor null | {at, until}: water found that covers the dawns up to `until` (the Dwarf Bundle's Find Water)
//   wait    [{need, diff, n, at, folded}]: a test that waits for its roll (a PC's player rolls it)
// One state per space on its DM Helper journal (flags.world.dmHelperFood): see normSpace.
//
// Numbers no 4e book gives are labelled where they are said (the brief's "Decisions" and "Readings"): half a gallon a
// day (a table rule, decision 8), the first test's Challenging and the -30 cap (a reading, decision 9), how it ends (a
// table rule, decision 11), the 12 hours before the first dawn counts, separate counts for thirst and hunger.
// Campaign-neutral: no person, place or plot is named in this file.
export const FLAG = "malusFood";
export const SPACE_FLAG = "dmHelperFood";
export const WATER_DAY = 0.5;          // gallons a day when water is scarce: a table rule (decision 8)
export const CREW_DAY = 1;             // a ship's crew keeps the book's gallon (Sea of Claws)
export const FIRST_AFTER = 12 * 3600;  // the first dawn after switching on counts only after 12 hours (a reading)
export const DAWN_HOUR = 6;
export const DIFFS = [
  { key: "challenging", name: "Challenging", mod: 0 },
  { key: "difficult", name: "Difficult", mod: -10 },
  { key: "hard", name: "Hard", mod: -20 },
  { key: "vhard", name: "Very Hard", mod: -30 },
];
export const EFFECTS = { food: ["starvation1", "starvation2"], water: ["thirst1", "thirst2"] };
export const EFFECT_NAMES = { starvation1: "Starvation 1", starvation2: "Starvation 2+", thirst1: "Thirst 1", thirst2: "Thirst 2+" };
export const NEEDS = ["food", "water"];
const NEED_WORD = { food: "food", water: "water" };
const RULE = {
  food: "Core p. 181: every 2 days without food, an Endurance Test",
  water: "Core p. 181: every day without water, an Endurance Test",
};

// What counts as food and water: dm-kit/foundry/food-items.json, read by food.js. The engine keeps the same list as a
// fallback, so a missing file never stops the count. food: days of food in one; water: gallons one holds.
export const DEFAULT_ITEMS = [
  { name: "Rations, 1 day", food: 1 },
  { name: "Rations", food: 1 },
  { name: "Food, groceries/day", food: 1 },
  { name: "Day’s Ration of Hard Tack", food: 1 },
  { name: "Day’s Ration of Preserves", food: 1 },
  { name: "Day’s Ration of Fermented Cabbage Broth", food: 1 },
  { name: "Waterskin", water: 1 },
  { name: "Barrel of Fresh Water", water: 32 },
  { name: "Barrel of Small Beer", water: 32 },
];

const lc = (s) => String(s ?? "").trim().toLowerCase();
const fold = (s) => lc(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’`]/g, "'").replace(/[^a-z0-9/' ]+/g, " ").replace(/\s+/g, " ").trim();
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

// an item's worth by its name: {food: days} | {water: gallons} | null. Exact names first, then a name that starts with
// a listed one ("Rations (7 days)" is not 7: the quantity on the sheet says how many)
export function itemKind(name, items = DEFAULT_ITEMS) {
  const n = fold(name);
  if (!n) return null;
  const list = (items?.length ? items : DEFAULT_ITEMS).map((x) => ({ ...x, k: fold(x.name) }));
  const hit = list.find((x) => x.k === n) ?? list.find((x) => n.startsWith(`${x.k} `) || n.startsWith(`${x.k}(`))
    ?? list.find((x) => x.k.endsWith("s") && (n === x.k.slice(0, -1) || n.startsWith(`${x.k.slice(0, -1)} `)));
  if (!hit) return null;
  return hit.food ? { food: Number(hit.food) } : hit.water ? { water: Number(hit.water) } : null;
}
// a sheet's food and water: {food: days, water: gallons of containers, items: [{id, name, food|water, qty}]}
export function sheetFood(list, items = DEFAULT_ITEMS) {
  const out = { food: 0, water: 0, items: [] };
  for (const it of list ?? []) {
    const k = itemKind(it.name, items);
    if (!k) continue;
    const qty = Math.max(0, num(it.qty, 1));
    out.items.push({ id: it.id, name: it.name, qty, ...k });
    if (k.food) out.food += qty * k.food;
    if (k.water) out.water += qty * k.water;
  }
  return out;
}
// which food item a day's ration comes off: the one with the smallest worth that still covers a day, else any
export function pickRation(sheet) {
  const foods = (sheet?.items ?? []).filter((x) => x.food && x.qty >= 1);
  return foods.sort((a, b) => a.food - b.food)[0] ?? null;
}

// ---------- the states ----------
export function norm(st) {
  const s = st ?? {};
  const pair = (o) => ({ food: Math.max(0, num(o?.food)), water: Math.max(0, num(o?.water)) });
  const at = (o) => (o && Number.isFinite(Number(o.at)) ? o : null);
  return {
    noFood: Math.max(0, num(s.noFood)), noWater: Math.max(0, num(s.noWater)),
    tests: pair(s.tests), fails: pair(s.fails),
    skins: s.skins === null || s.skins === undefined || !Number.isFinite(Number(s.skins)) ? null : Math.max(0, Number(s.skins)),
    half: !!s.half,
    fed: at(s.fed) ? { at: Number(s.fed.at), water: !!s.fed.water, food: s.fed.food !== false, why: String(s.fed.why ?? "") } : null,
    skip: at(s.skip) ? { at: Number(s.skip.at) } : null,
    waterFor: at(s.waterFor) && Number.isFinite(Number(s.waterFor.until)) ? { at: Number(s.waterFor.at), until: Number(s.waterFor.until) } : null,
    wait: (Array.isArray(s.wait) ? s.wait : []).filter((w) => NEEDS.includes(w?.need)).map((w) => ({
      need: w.need, diff: DIFFS.some((d) => d.key === w.diff) ? w.diff : "challenging", n: Math.max(1, num(w.n, 1)),
      at: num(w.at), folded: Math.max(0, num(w.folded)), day: Math.max(1, num(w.day, 1)) })),
  };
}
export const blank = () => norm(null);
// anything in a spell or a penalty to lift
export const inSpell = (st) => st.noFood > 0 || st.noWater > 0 || st.tests.food > 0 || st.tests.water > 0 || st.fails.food > 0 || st.fails.water > 0;

export function normSpace(sp) {
  const s = sp ?? {};
  return {
    on: !!s.on, why: String(s.why ?? ""), since: s.since !== null && Number.isFinite(Number(s.since)) ? Number(s.since) : null,
    last: s.last !== null && s.last !== undefined && Number.isFinite(Number(s.last)) ? Number(s.last) : null,   // game time walked up to
    water: s.water === "scarce" ? "scarce" : "free", waterWhy: String(s.waterWhy ?? ""),
    heat: !!s.heat, crew: !!s.crew, grazing: s.grazing !== false,
    stock: Math.max(0, num(s.stock)),
    testHere: (Array.isArray(s.testHere) ? s.testHere : []).map(String),   // the PC step's copies counted as at the table (sandbox only)
    care: s.care === "average" || s.care === "challenging" ? s.care : null, careWhy: String(s.careWhy ?? ""),   // onerous going for the animals (mounts #111)
    animals: (Array.isArray(s.animals) ? s.animals : []).filter((x) => x?.id).map((x) => ({ id: String(x.id), name: String(x.name ?? ""), fedBy: x.fedBy ? String(x.fedBy) : null })),
  };
}
// gallons a person drinks in a day when water is scarce (decision 8): half a gallon, a crew's gallon, double in heat
export const waterNeed = (sp) => (sp.crew ? CREW_DAY : WATER_DAY) * (sp.heat ? 2 : 1);
export const diffFor = (made) => DIFFS[Math.min(DIFFS.length - 1, Math.max(0, made))];
export const diffText = (key) => { const d = DIFFS.find((x) => x.key === key) ?? DIFFS[0]; return `${d.name} (${d.mod ? d.mod : "+0"})`; };
export const foodEvery = (stoneSoup) => (stoneSoup ? 3 : 2);

// ---------- dawns ----------
// The dawns (06:00) in (from, to]: game seconds. S the seconds of a day, off the calendar's midnight offset.
export function dawnsIn(from, to, S = 86400, off = 0, hour = DAWN_HOUR, sph = 3600) {
  const out = [];
  if (!(to > from)) return out;
  const d6 = hour * sph;
  let k = Math.floor((from - off - d6) / S) + 1;
  for (let t = k * S + off + d6; t <= to; t = (++k) * S + off + d6) if (t > from) out.push(t);
  return out;
}
// the first dawn after a switch-on that counts: 12 hours of counting before it (a reading)
export const counts = (sp, k) => sp.on && (sp.since === null || k - sp.since >= FIRST_AFTER);
// does a time fall in the day a dawn ends (the day before it)
const inDay = (at, k, S) => Number.isFinite(at) && at <= k && at >= k - S;   // said at a dawn (a pass stops there): it covers the next one

// ---------- one dawn for one person ----------
// d: {k, S, town (not counted: somewhere food is sold, so they are fed and watered), stoneSoup, have (days of food on the sheet that feeds them), grazing (an animal on grass), animal,
//     water: "free" | "scarce", need (gallons), cap (gallons their own containers hold), stock (the party's gallons)}
// Returns {st, take: {food, skins, stock}, ate, drank, how: {food, water}, due: [{need, diff, n, day}], ended,
//   startedFood, stoppedFood...}. Nothing is taken that the person did not eat or drink.
export function dawn(st0, d) {
  const st = norm(st0);
  const S = d.S ?? 86400, k = d.k;
  const take = { food: 0, skins: 0, stock: 0 };
  const how = { food: "", water: "" };
  const was = inSpell(st);
  // food (decision 3, 7, 12)
  let ate = false;
  const fedFood = st.fed && st.fed.food && inDay(st.fed.at, k, S);
  if (d.town) { ate = true; how.food = "town"; }
  else if (d.grazing) { ate = true; how.food = "grazing"; }
  else if (fedFood) { ate = true; how.food = "fed"; }
  else if (st.skip && inDay(st.skip.at, k, S)) { ate = false; how.food = "skipped"; }
  else if (st.half) { ate = true; st.half = false; how.food = "half"; }
  else if (num(d.have) >= 1) { ate = true; take.food = 1; how.food = "ration"; if (d.stoneSoup) st.half = true; }
  else { ate = false; how.food = "none"; }
  if (st.skip && st.skip.at <= k) st.skip = null;
  // water (decision 4, 8): free, found, or out of their own containers, then the party's stock
  let drank = false;
  const fedWater = st.fed && st.fed.water && inDay(st.fed.at, k, S);
  const found = st.waterFor && st.waterFor.at <= k && k <= st.waterFor.until;
  if (d.town) { drank = true; st.skins = null; how.water = "town"; }
  else if (d.animal) { drank = true; how.water = "animal"; }
  else if (d.water !== "scarce") { drank = true; st.skins = null; how.water = "free"; }
  else if (fedWater || found) { drank = true; how.water = fedWater ? "fed" : "found"; }
  else {
    const need = num(d.need, WATER_DAY);
    const inSkins = st.skins === null ? Math.max(0, num(d.cap)) : Math.min(st.skins, Math.max(0, num(d.cap, st.skins)));
    const fromSkins = Math.min(inSkins, need);
    const fromStock = Math.min(Math.max(0, num(d.stock)), need - fromSkins);
    take.skins = round2(fromSkins); take.stock = round2(fromStock);
    st.skins = round2(inSkins - fromSkins);
    drank = fromSkins + fromStock >= need - 1e-9;
    how.water = drank ? (fromStock > 0 ? (fromSkins > 0 ? "skins+stock" : "stock") : "skins") : (fromSkins + fromStock > 0 ? "short" : "none");
  }
  if (st.fed && st.fed.at <= k) st.fed = null;
  if (st.waterFor && st.waterFor.until <= k) st.waterFor = null;
  // the counts and the tests (decisions 9, 10, 11)
  const due = [], stopped = [];
  for (const need of NEEDS) {
    const had = need === "food" ? ate : drank;
    const key = need === "food" ? "noFood" : "noWater";
    if (had) {
      if (st[key] > 0 || st.tests[need] > 0) stopped.push(need);
      st[key] = 0; st.tests[need] = 0;
      continue;
    }
    st[key] += 1;
    const every = need === "food" ? foodEvery(d.stoneSoup) : 1;
    if (st[key] % every !== 0) continue;
    const diff = diffFor(st.tests[need]);
    st.tests[need] += 1;
    due.push({ need, diff: diff.key, n: st.tests[need], day: st[key] });
  }
  let ended = false;
  if (ate && drank && was) {            // a full day fed: the penalties lift, every count back to nothing (decision 11)
    ended = st.fails.food > 0 || st.fails.water > 0 || stopped.length > 0;
    st.noFood = 0; st.noWater = 0; st.tests = { food: 0, water: 0 }; st.fails = { food: 0, water: 0 };
  }
  return { st, take, ate, drank, how, due, ended, stopped };
}
const round2 = (x) => Math.round(x * 100) / 100;

// a test that fell due: a PC's waits for its player; one already waiting for that need folds this one in (a hand's
// jump of several days: one test at the difficulty and count the last day reached)
export function addWait(st0, t, at) {
  const st = norm(st0);
  const old = st.wait.find((w) => w.need === t.need);
  if (old) { old.diff = t.diff; old.n = t.n; old.day = t.day; old.at = at; old.folded += 1; }
  else st.wait.push({ need: t.need, diff: t.diff, n: t.n, day: t.day, at, folded: 0 });
  return st;
}
// what a waiting test is (the player's window opens it)
export const waitOf = (st0, need) => norm(st0).wait.find((w) => w.need === need) ?? null;

// ---------- a test's result (decision 10) ----------
// Returns {st, add: effect key | null, remove: [effect keys], damage: bool, fails}
export function result(st0, need, { ok }) {
  const st = norm(st0);
  st.wait = st.wait.filter((w) => w.need !== need);
  if (ok) return { st, add: null, remove: [], damage: false, fails: st.fails[need] };
  st.fails[need] += 1;
  const [small, big] = EFFECTS[need];
  if (st.fails[need] === 1) return { st, add: small, remove: [], damage: false, fails: 1 };
  return { st, add: big, remove: [small], damage: true, fails: st.fails[need] };
}
// the book's damage: 1d10 less Toughness Bonus, armour ignored, at least 1 Wound (Core p. 181)
export const woundsLost = (die, tb) => Math.max(1, num(die) - Math.max(0, num(tb)));

// ---------- foraging (decision 12; Core p. 127) ----------
// how many a passed Outdoor Survival test feeds: forage and camp 1 + SL, hunting or fishing with the gear 2 + 2 per SL
export function forageFeeds(kind, sl) {
  const k = lc(kind || "forage"), s = Math.trunc(num(sl, NaN));
  if (!Number.isFinite(s)) return { ok: false, text: "forage needs sl: the SL of the Outdoor Survival test (Core p. 127)." };
  if (!["forage", "hunt", "fish", "camp"].includes(k)) return { ok: false, text: `forage kinds: forage, hunt (or fish), camp.` };
  if (s < 0) {
    return { ok: true, n: 0, text: k === "camp"
      ? "A failed camp: nobody is fed by it, and each camper makes a Challenging (+0) Endurance Test or gains a Fatigued Condition (Core pp. 126-127)."
      : "A failed test feeds nobody (Core p. 127). Their sheets still feed them at dawn." };
  }
  const n = k === "hunt" || k === "fish" ? 2 + 2 * s : 1 + s;
  const what = k === "hunt" || k === "fish" ? "hunting or fishing with the right gear: 2, plus 2 a SL" : k === "camp" ? "a camp: 1, plus 1 a SL (sustenance and shelter for the night)" : "foraging: 1, plus 1 a SL";
  return { ok: true, n, text: `That feeds ${plural(n, "person", "people")} today (Core p. 127, ${what}). The players say who eats; ` +
    `then food {op: "fed", who: [...], why: "..."}, with water: true if they found water too.` };
}

// ---------- what a person has ----------
// days of food and of water a person has now (info: {food: days on the feeding sheet, stoneSoup, water: "free" |
// "scarce", need, cap})
export function daysLeft(st0, info) {
  const st = norm(st0);
  const food = num(info.food) * (info.stoneSoup ? 2 : 1) + (st.half ? 1 : 0);
  if (info.water !== "scarce") return { food, water: null };
  const gal = st.skins === null ? num(info.cap) : Math.min(st.skins, num(info.cap, st.skins));
  return { food, water: Math.floor(gal / num(info.need, WATER_DAY) + 1e-9) };
}
// a test falls due at the next dawn for that need, if nothing changes
export function testAtDawn(st0, info) {
  const st = norm(st0), left = daysLeft(st, info), out = [];
  if (left.food < 1 && (st.noFood + 1) % foodEvery(info.stoneSoup) === 0) out.push("food");
  if (info.water === "scarce" && left.water < 1 && !st.waterFor) out.push("water");
  return out;
}

// ---------- what the player sees (decision 6) ----------
// The strip: "Food 3 days · Water fine"; amber at one day left, red once they go without. null while it does not count.
export function strip(st0, info) {
  if (!info?.on) return null;
  const st = norm(st0), left = daysLeft(st, info);
  const parts = [];
  parts.push(st.noFood > 0 ? `No food, day ${st.noFood}` : `Food ${plural(left.food, "day")}`);
  parts.push(info.water !== "scarce" ? "Water fine" : st.noWater > 0 ? `No water, day ${st.noWater}` : `Water ${plural(left.water, "day")}`);
  const waiting = st.wait.length > 0;
  const atDawn = testAtDawn(st, info);
  if (waiting) parts.push("Endurance test waiting");
  else if (atDawn.length) parts.push("test at dawn");
  const red = st.noFood > 0 || st.noWater > 0 || waiting;
  const amber = left.food <= 1 || (info.water === "scarce" && left.water <= 1);
  return { text: parts.join(" · "), tone: red ? "red" : amber ? "amber" : "ok" };
}

// ---------- lines ----------
const daysWord = (n) => plural(n, "day");
const ordinal = (n) => ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"][n - 1] ?? `${n}th`;
export const needWord = (need) => NEED_WORD[need] ?? need;
// "Thirst 2+ is on" etc.
export const effectName = (key) => EFFECT_NAMES[key] ?? key;

// the DM's few words for one person at one dawn: "ate (2 days left)", "no food, day 1", "drank half a gallon"
export function dawnBits(r, info = {}) {
  const bits = [];
  const left = info.left ?? null;
  const food = {
    town: "fed (not counted)", grazing: "grazed", fed: "fed (covered)", skipped: "went without food, as the player said", half: "ate the other half of yesterday's ration (Stone Soup)",
    ration: `ate a day's food${info.from ? ` from ${info.from}'s sheet` : ""}${left && Number.isFinite(left.food) ? ` (${daysWord(left.food)} left)` : ""}`,
    none: "had no food",
  }[r.how.food];
  if (food) bits.push(food);
  if (!r.ate) bits.push(`without food, day ${r.st.noFood}`);
  const water = {
    town: "", fed: "had water (covered)", found: "had water (found)",
    skins: `drank ${gal(r.take.skins)} from their own skins${left && Number.isFinite(left.water) ? ` (${daysWord(left.water)} left)` : ""}`,
    stock: `drank ${gal(r.take.stock)} from the party's water`,
    "skins+stock": `drank ${gal(r.take.skins)} from their skins and ${gal(r.take.stock)} from the party's water`,
    short: `had only ${gal(r.take.skins + r.take.stock)} to drink`, none: "had no water",
  }[r.how.water];
  if (water) bits.push(water);
  if (!r.drank) bits.push(`without water, day ${r.st.noWater}`);
  if (r.ended) bits.push("a full day of food and water: every penalty lifts and the counts start again (a table rule)");
  else for (const n of r.stopped ?? []) bits.push(`${needWord(n)} again: no more tests for it`);
  return bits;
}
export const gal = (g) => {
  const x = round2(num(g));
  if (x === 0.5) return "half a gallon";
  if (x === 1) return "a gallon";
  return `${x} gallons`;
};
// the test's few words: "Endurance, Challenging (+0), the second day without water (Core p. 181)"
export function testText(w) {
  const what = w.need === "food" ? `day ${w.day} without food` : `${ordinal(w.day)} day without water`;
  return `Endurance, ${diffText(w.diff)}, ${what}${w.folded ? ` (${plural(w.folded + 1, "test")} folded into one by a jump in time)` : ""}`;
}
// the DM's one line for a test's result
export function resultLine(who, need, t, r, dmg) {
  const head = `${who} ${t.ok ? "passed" : "failed"} Endurance (${t.sl >= 0 ? "+" : ""}${num(t.sl)} SL) against ${need === "water" ? "thirst" : "hunger"}` +
    ` (${t.what ?? "the test"})`;
  if (t.ok) return `[Food and water, from the DM Helper: ${head}: nothing more. Already done by code.]`;
  const bits = [`${effectName(r.add)} is on${r.remove.length ? ` in place of ${r.remove.map(effectName).join(", ")}` : ""}`];
  if (r.add === EFFECTS[need][0]) bits[0] += need === "water" ? " (-10 Int, WP and Fel)" : " (-10 S and T)";
  else bits[0] += " (-10 to every characteristic)";
  if (dmg) bits.push(`${dmg.lost} Wound${dmg.lost === 1 ? "" : "s"} lost (1d10 = ${dmg.die}, less Toughness Bonus ${dmg.tb}, armour ignored, at least 1; ${dmg.after} left)${dmg.after <= 0 ? ": 0 Wounds, Prone (Core p. 172)" : ""}`);
  return `[Food and water, from the DM Helper: ${head}: ${bits.join("; ")}. Core p. 181. Already done by code: don't apply any of it again.]`;
}
// the private line a player gets at dawn
export function playerLine(who, r, left, waits = []) {
  const bits = [];
  if (r.how.food === "ration" || r.how.food === "half") bits.push(`${who} ate${r.how.food === "half" ? " the rest of a ration (Stone Soup)" : " a day's food"}`);
  else if (r.how.food === "fed") bits.push(`${who} was fed`);
  else if (r.how.food === "skipped") bits.push(`${who} went without food, as you said`);
  else bits.push(`${who} had nothing to eat`);
  if (r.how.water === "free") bits.push("drank their fill");
  else if (r.how.water === "fed" || r.how.water === "found") bits.push("had water");
  else if (r.drank) bits.push(`drank ${gal(r.take.skins + r.take.stock)}`);
  else bits.push(r.how.water === "short" ? "had too little to drink" : "had nothing to drink");
  let s = `Dawn: ${bits.join(" and ")}.`;
  const lf = Number.isFinite(left?.food) ? `Food left: ${daysWord(left.food)}` : "";
  const lw = left?.water === null || left?.water === undefined ? "" : `water left: ${daysWord(left.water)}`;
  if (lf || lw) s += ` ${[lf, lw].filter(Boolean).join(", ")}.`;
  if (r.ended) s += " A full day fed: the hunger and thirst penalties are gone.";
  for (const w of waits) s += ` Your Endurance test waits (${testText(w)}): it opens on your screen; /food opens it again.`;
  return s;
}
// the DM's no-healing reminder for the dawn due lines (Core p. 181)
export function dueText(st0) {
  const st = norm(st0), out = [];
  if (st.noFood > 0) out.push(`without food (day ${st.noFood})`);
  if (st.noWater > 0) out.push(`without water (day ${st.noWater})`);
  if (!out.length) return "";
  return `${out.join(", ")}: no natural healing of Wounds, no Fatigue recovery (Core p. 181)`;
}

// ---------- fair warning (decision 13) ----------
// people: [{who, food (days on the sheet that feeds them, shared among those it feeds), eaters (how many eat off it),
//   stoneSoup, cap (gallons), skins (st.skins), animal}], days, sp. Returns lines.
export function shortfall(people, days, sp) {
  const D = Math.max(1, Math.round(num(days, 1))), need = waterNeed(sp), out = [];
  for (const p of people) {
    if (p.animal && sp.grazing) continue;
    const per = p.stoneSoup ? 0.5 : 1;
    const wantFood = D * per * Math.max(1, num(p.eaters, 1));
    const short = [];
    if (num(p.food) + 1e-9 < wantFood) short.push(`food for ${p.eaters > 1 ? `${p.eaters} (with those they feed)` : "them"}: has ${daysWord(num(p.food))}, needs ${daysWord(Math.ceil(wantFood))}`);
    if (sp.water === "scarce" && !p.animal) {
      const has = p.skins === null || p.skins === undefined ? num(p.cap) : Math.min(num(p.skins), num(p.cap));
      if (has + 1e-9 < D * need) short.push(`water: carries ${gal(has)}, needs ${gal(D * need)}${sp.stock ? ` (the party's water: ${gal(sp.stock)})` : ""}`);
    }
    if (short.length) out.push(`- ${p.who} is short of ${short.join("; ")}.`);
  }
  return out;
}

// the space's switches, for status and the answers
export function spaceText(sp0) {
  const sp = normSpace(sp0);
  if (!sp.on) return "Food and water: not counted (a place that sells food, or switched off).";
  const w = sp.water === "scarce" ? `water scarce${sp.waterWhy ? ` (${sp.waterWhy})` : ""}: ${gal(waterNeed(sp))} a day each${sp.crew ? " (a crew's gallon)" : " (a table rule)"}${sp.heat ? ", doubled in the heat" : ""}${sp.stock ? `; the party's water ${gal(sp.stock)}` : ""}`
    : "water free from streams and wells";
  return `Food and water: counted${sp.why ? ` (${sp.why})` : ""}; ${w}; ${sp.grazing ? "grazing for the animals" : "no grazing"}.`;
}
