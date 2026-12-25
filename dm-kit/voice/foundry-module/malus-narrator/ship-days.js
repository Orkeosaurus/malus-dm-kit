// Malus Narrator: big ships with a crew (ship.js), a part: days under way, stores, Shipboard Events, Manann's Mood, Morale, a
// week's Endeavour, a voyage in one roll, a port (sailing #132, Build 2; Sea of Claws, "Extended Voyages", "Morale", "Provisions").
// ship.js holds the map of the parts. A run of days is one Crew Test for progress and one for the bearings; it stops at the
// first thing the table must meet: an event, a gale to batten down for, landfall, the week's reckoning, stores running out.
// Only the DM hears of the Mood, of the count to the next event and of what an event's row says.
import * as E from "./sail-engine.js";
import * as L from "./sail-lines.js";
import * as S from "./ship-engine.js";
import * as W from "./ship-lines.js";
import { isPC } from "./party.js";
import { CREW, G, actorOf, ask, away, first, handSpec, hullOf, keep, lc, list, noWay, numberIn, owes, person, post, recordFor, refuse, roll, rolls, skillOf, spaceOf, goesBy, took, trained, voyageOf, who, whyNot } from "./sail-table.js";
import { SHIP_ASK, bandOf, copy, crewOf, handsOf, keepShip, lesson, moodOf, officersOf, pcsOf, shipOf } from "./ship-table.js";
import { catchUp, dusk, passArgs, sailsDown, tired } from "./sail.js";
import { comeAboard, crewHeads, crewTest, isHot, loseHands, needOf, shipFor, shipText } from "./ship.js";

const secretly = (text, dice) => post(text, dice, { secret: true, title: "Yours alone" });
const days = (n) => { const x = Math.round(n * 10) / 10; return `${x} day${x === 1 ? "" : "s"}`; };
// "2d10", "-1d10", "+5", -3 -> what it comes to, with its dice
async function amount(x) {
  const m = /^\s*([+-])?\s*(\d*)\s*d\s*(\d+)\s*$/i.exec(String(x)), n = Number(x);
  if (!m) { if (!Number.isFinite(n)) throw refuse(`"${x}" is no number: 5, -3 or "2d10".`); return { n, dice: [] }; }
  const dice = await rolls(Number(m[3]), Math.min(20, Number(m[2]) || 1));
  return { n: (m[1] === "-" ? -1 : 1) * dice.reduce((s, d) => s + d.total, 0), dice };
}

// ---------------------------------------------------------------- the tables' rows, read and never rolled on by the system
const plain = (html) => String(html ?? "").replace(/@\w+\[[^\]]*\]\{([^}]*)\}/g, "$1").replace(/\[\[\/?r?\s*([^\]]*)\]\](?:\{([^}]*)\})?/g, (_, d, t) => t ?? d.trim()).replace(/@\w+\[([^\]]*)\]/g, "$1").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
function rowAt(key, n) {
  const t = G().wfrp4e?.tables?.findTable?.(key), all = [...(t?.results?.contents ?? t?.results ?? [])].filter((r) => Array.isArray(r.range));
  if (!all.length) return null;
  const at = Math.min(Math.max(...all.map((r) => r.range[1])), Math.max(Math.min(...all.map((r) => r.range[0])), n)), r = all.find((x) => at >= x.range[0] && at <= x.range[1]);
  if (!r) return null;
  const name = plain(r.name), text = plain(r.description ?? r.text);
  return { at, text: [text.startsWith(name) ? "" : name, text].filter(Boolean).join(": ") };
}
const stop = (t) => (/[.!?]$/.test(t) ? t : `${t}.`);
async function shipEvent(s) {
  const [d] = await rolls(100, 1), mood = moodOf(s), row = rowAt("shipboard-events", d.total + mood);
  await secretly(`Shipboard Events, ${d.total} and Manann's Mood ${L.signed(mood)}`, [d]);
  return `A SHIPBOARD EVENT, yours alone (${d.total}${mood ? ` ${L.signed(mood)} for Manann's Mood` : ""}): ${row ? stop(row.text) : `the table could not be read: \`table {name: "Shipboard Events", roll: ${d.total}, mod: ${mood}}\`.`} Play it as a scene, never read it out; its Morale and Mood go in by sail {op: "morale" | "mood", change: "2d10"}.`;
}
const nextEvent = async () => { const [d] = await rolls(10, 1); await secretly("days at sea to the next Shipboard Event", [d]); return { next: d.total, gone: 0 }; };

// ---------------------------------------------------------------- setting out, and a port
// the ship as she puts out: the count to the next event, what the date and those aboard say to Manann (sail.js out)
export async function putOut(boat, ctx) {
  const s = copy(shipOf(boat)), lines = [];
  for (const id of voyageOf(boat).aboard) if (!s.people.some((p) => p.id === id)) { const x = who(G().actors.get(id)); comeAboard(s, x); }   // named for this voyage
  s.event ??= await nextEvent();
  await moodBy(s, S.moodSetOut({ ...dateFacts(ctx), sins: priestSins(s), bananas: [...(boat.items ?? [])].some((i) => /banana/i.test(i.name)) }));
  await keepShip(boat, s);
  const idle = s.people.filter((p) => isPC(actorOf(p)) && !p.roles.length && !p.hand).map((p) => p.name);
  if (idle.length) lines.push(`${L.and(idle)} ${idle.length === 1 ? "has" : "have"} no job aboard: ask, or let them pick on their panel ("My job aboard").`);
  if (!s.stores) lines.push('Nothing is said of her stores: sail {op: "stores", water: <gallons>, tack, preserves} if they matter.');
  lines.push(shipText(boat), 'Her days go by sail {op: "day", days: N}; {op: "shift"} is for hours that matter. While the ship feeds the party, food {op: "off", why: "the ship\'s stores"}.');
  return lines;
}
// the day she puts out, as the calendar has it (the DM Helper's ctx: weekday, monthDay, moon)
const dateFacts = ({ weekday, monthDay, moon }) => ({ festag: /festag/i.test(String(weekday)), day: Number(monthDay) || null, moon: /waning/i.test(String(moon)) ? "waning" : /^full/i.test(String(moon)) ? "full" : null });
// the Sin points of a priest of Manann among those aboard with a name; null: there is none
function priestSins(s) {
  const all = s.people.map(actorOf).filter((a) => a && [...(a.items ?? [])].some((i) => i.type === "talent" && /^(?:bless|invoke) \(manann\)/i.test(i.name)));
  return all.length ? Math.min(...all.map((a) => numberIn(a.system?.status?.sin) ?? 0)) : null;
}
// what is true of itself goes in without the DM -> the keys that were new
async function moodBy(s, keys) {
  const got = [];
  for (const key of keys) {
    const dice = await rolls(10, S.moodDice(key)), m = S.moodAdd(s.mood, key, dice.map((d) => d.total));
    if (m.again) continue;
    s.mood = m.mood;
    got.push(`${key} ${L.signed(m.n)}`);
    await secretly(`Manann's Mood: ${key}, ${L.signed(m.n)}`, dice);
  }
  return got;
}
// she is in: the port's own event, and what the days at sea did no longer counts (sail.js in)
export async function landfall(boat) {
  const s = copy(shipOf(boat)), [h1, h2, a, b] = await rolls(10, 4), n = a.total + b.total + S.portShift(moodOf(s)), row = rowAt("port-stay-events", n);
  Object.assign(s, { port: 0, fresh: 0, broth: true, warned: false });
  await keepShip(boat, s);
  await secretly(`Port Stay Events, ${n}, ${h1.total + h2.total} hours after she docks`, [h1, h2, a, b]);
  return [`Within ${h1.total + h2.total} hours of docking, yours alone (${n} on Port Stay Events): ${row ? stop(row.text) : 'draw `table {name: "Port Stay Events"}`.'}`,
    'Does the captain grant the crew shore leave? sail {op: "leave", given: true | false}.'];
}
// shore leave: who does not come back, by Morale's row; either answer counts in the week's reckoning
async function leaveOp(space, a) {
  const boat = shipFor(a, space), s = copy(shipOf(boat)), band = bandOf(s);
  if (typeof a.given !== "boolean") throw refuse("given: true or false, the captain's own word.");
  if (!band) return `${boat.name}'s crew keeps no Morale: they go ashore or not as they please.`;
  s.week.was = [...new Set([...s.week.was, a.given ? "shore leave" : "leave refused"])];
  let line = a.given ? "They all come back." : "Refused: it counts against the captain at the week's reckoning.";
  if (a.given && band.leave && handsOf(s)) {
    const dice = await rolls(100, handsOf(s)), gone = dice.filter((d) => d.total <= band.leave).length;
    await post(`Shore leave: ${dice.length} hands, each a d100, ${band.leave} or less stays ashore: ${gone}`, [], { title: boat.name });
    if (gone) line = loseHands(s, gone);
  }
  await keepShip(boat, s);
  return `${boat.name}, shore leave ${a.given ? "granted" : "refused"}. ${line}`;
}

// ---------------------------------------------------------------- op day: days under way
// v.days: {want, done, start, miles, sl: the progress test's, night, seas, season, ask: the test it waits for | null}
export async function dayOf(a, ctx, boat, v, at) {
  const s = shipOf(boat), full = crewOf(s) >= needOf(boat, s, v.how);
  if (hullOf(boat, v.how, v).unfit) throw refuse(`${boat.name} carries more than half again what she can: she is not seaworthy. Something must go over the side.`);
  if (noWay(boat, v.how)) throw refuse(noWay(boat, v.how));
  if (a.seas !== undefined) { const h = E.handling({ seas: a.seas }); if (h.error) throw refuse(`${h.error}.`); }
  v.days = { want: Math.min(S.MONTH, Math.max(1, Math.trunc(Number(a.days ?? 1)) || 1)), done: 0, start: at, miles: 0, sl: null, night: a.night === undefined ? full : !!a.night, seas: a.seas ?? null, season: ctx.season ?? null,
    lighthouse: !!a.lighthouse, bell: !!a.bell, ask: null };
  return runDays(boat, v);
}
// The days that went by at the tiller, shift by shift: each whole one since her last count is a day of stores, of the count to the
// next event and of the week (a run of days counts its own, oneDay). The moon and the priest are looked at again: "Each day at
// sea, review" -> what the table must hear of
export async function daysGone(boat, v, now, ctx = {}) {
  const s = copy(shipOf(boat)), out = [], since = v.fed ?? v.began, n = Math.floor((now - since) / v.clk.S);
  const got = await moodBy(s, S.moodSetOut({ moon: dateFacts(ctx).moon, sins: priestSins(s) }));
  for (let k = 0; k < Math.min(10, n); k++) out.push(...await shipsDay(boat, v, s));
  if (n > 0) v.fed = since + n * v.clk.S;
  if (n > 0 || got.length) await keepShip(boat, s);
  return out;
}
async function runDays(boat, v) {
  const lines = [], log = [];
  while (v.days && !v.days.ask) {
    const d = v.days;
    lines.push(...await catchUp(boat, v, d.start + d.done * v.clk.S, d.season, log));
    const on = E.windOn(v.heading, v.wind), eff = E.windEffect(v.weather.wind, on.rel, v.how);
    if (!eff.batten) v.battened = false;
    if (eff.batten && !v.battened) lines.push(...await askDays(boat, v, "batten", "challenging", "battening down the hatches"));
    else if (!eff.batten && !eff.becalmed && d.sl == null) lines.push(...await askDays(boat, v, "progress", E.handling({ wind: v.weather.wind, sight: v.weather.sight, seas: d.seas }).difficulty, `making way for ${v.to}`));
    else lines.push(...await oneDay(boat, v, eff, on));
  }
  if (log.length) {   // every die of the weather lies on the table, on one card
    await post(log.map((x) => x.text.replace(" (code counts it)", "")).join(" "), log.flatMap((x) => x.dice), { title: "The weather at sea" });
    lines.push(`As it stands: ${L.weatherLine(v)}`);
  }
  return lines;
}
async function askDays(boat, v, step, difficulty, why) {
  const g = await crewTest(boat, { kind: step, difficulty, why, v, then: { after: "days", step }, adds: [{ why: "the ship and the sea", sl: handSpec(boat, v).slBonus }] });
  if (g.state === "owed") { v.days.ask = step; return [`${owes(null, g, why)}. The days go on when it is in.`]; }
  return [g.result.text, ...await daysTest(boat, v, step, g.result)];
}
async function daysTest(boat, v, step, r) {
  v.days.ask = null;
  if (step === "progress") { v.days.sl = r.sl; return []; }
  v.battened = true;
  return sailsDown(boat, r.ok);
}
async function oneDay(boat, v, eff, on) {
  const d = v.days, s = copy(shipOf(boat)), m = hullOf(boat, v.how, v).m, was = v.think.left, stops = [];
  const drift = on.rel === "tail" ? "on" : on.rel === "head" ? "back" : on.side === "port" ? "starboard" : "port";
  const leg = eff.becalmed ? { miles: 0, way: "on" } : eff.batten ? { miles: S.dayMiles({ m: m / 4 }), way: drift }
    : { miles: S.dayMiles({ m, sl: d.sl, night: d.night, pct: eff.tack && d.sl < 1 ? 0 : eff.pct }), way: "on" };
  const r = E.sailOn(v, leg), share = r.arrived && leg.miles ? r.sailed / leg.miles : 1;
  Object.assign(v, r.v);
  d.done = Math.round((d.done + share) * 100) / 100;
  d.miles += r.sailed;
  Object.assign(v, { m, until: d.start + Math.round(d.done * v.clk.S) });
  if (r.arrived || r.abreast) stops.push(L.whereLine(v, r));
  else if (was > 0 && v.think.left <= 0) stops.push(L.whereLine(v));
  if (share === 1) { stops.push(...await shipsDay(boat, v, s)); v.fed = (v.fed ?? d.start) + v.clk.S; }
  await keepShip(boat, s);
  const over = stops.length > 0 || d.done >= d.want;
  const said = [eff.becalmed ? `Day ${v.day}: becalmed, she does not move.` : eff.batten ? `Day ${v.day}: battened down, driven ${L.miles(r.sailed)}.` : ""].filter(Boolean);
  if (!over) return said;
  v.days = null;
  return [...said, `${v.boat} is ${days(d.done)} on: ${L.miles(Math.round(d.miles))} made${d.done < d.want && !r.arrived ? ` (${days(d.want)} asked for: something comes first)` : ""}.`, ...stops, ...await tired(boat, v, false),
    ...(r.arrived ? [] : await dusk(boat, v, d)), `Now pass ${passArgs((v.until - d.start) / v.clk.sph)}: the clock and the light go with it.`];
}
// what a whole day at sea does to the ship herself -> what the table must hear of
async function shipsDay(boat, v, s) {
  const out = [], heads = crewHeads(s);
  s.port += 1; s.fresh += 1; s.week.days += 1;
  if (s.stores) {
    const e = S.eat(s.stores, { heads, heat: isHot(boat) }), left = S.lasts(e.stores, { heads, heat: isHot(boat) }), food = e.hungry ? "short" : e.food;
    s.stores = e.stores;
    s.broth = s.broth && e.broth;
    s.week.food = [s.week.food, food].includes("short") ? "short" : [s.week.food ?? "tack", food].every((x) => x === "tack") ? "tack" : "basic";
    if (e.dry || e.hungry) out.push(`There is not ${e.dry && e.hungry ? "food or water" : e.dry ? "water" : "food"} for everyone aboard any more: put the party back on the food count (food {op: "on"}), and it counts against Morale.`);
    else if (left.days <= 3 && !s.warned) { s.warned = true; out.push(`Stores are running low: ${left.what} for ${days(left.days)} more.`); }
  }
  if (S.scurvyDue(s.fresh) && s.fresh % S.MONTH === 0) out.push(...await scurvy(s));
  const e = S.toEvent(s.event ?? await nextEvent(), 1);
  s.event = e.count;
  if (e.count.gone >= e.count.next) { out.push(await shipEvent(s)); s.event = await nextEvent(); }
  if (s.week.days >= S.WEEK) {
    Object.assign(s, { endeavour: pcsOf(s).map((p) => p.id), crewMends: true });
    const morale = !!bandOf(s), sick = morale ? s.people.filter((p) => [...(actorOf(p)?.items ?? [])].some((i) => i.type === "disease")).map((p) => p.name) : [];
    s.week = morale ? { ...s.week, days: 0, due: true } : { days: 0, was: [], food: null, due: false };
    out.push(`A week at sea. ${morale ? `Morale: sail {op: "morale", was: ["regular pay", ...]} with what was true of it${sick.length ? ` ("disease" if what ${L.and(sick)} ${sick.length === 1 ? "has" : "have"} is all over the ship)` : ""}. ` : ""}${s.endeavour.length ? 'Each player may take one Endeavour: sail {op: "week", who, do: "train" | "repair" | "map" | "trade"}, or one of the books\' others by hand.' : ""}`.trim());
  }
  return out;
}
async function scurvy(s) {
  const out = [];
  for (const p of s.people) {
    if (!actorOf(p)) continue;
    try { const line = await globalThis.MalusSick?.diseaseLine?.({ actor: actorOf(p).name, disease: "Scurvy", op: "test", difficulty: S.scurvyTest(s.broth) }, { space: spaceOf(actorOf(p)) }); if (line) out.push(line); } catch (e) { console.warn("Malus ship | scurvy", e); }
  }
  return [`A month without fresh food: scurvy. ${out.join(". ") || "Everyone aboard makes an Endurance test for it."}. The crew has it too, as you judge.`];
}

// ---------------------------------------------------------------- op stores, op mood, op morale
const STORES = ["water", "tack", "preserves", "broth"];
async function storesOp(space, a) {
  const boat = shipFor(a, space), s = copy(shipOf(boat)), said = [];
  const put = (k, n) => { s.stores = { water: 0, tack: 0, preserves: 0, broth: 0, ...(s.stores ?? {}) }; s.stores[k] = Math.max(0, (a.set ? 0 : s.stores[k]) + n); said.push(k); };
  if (a.barrels !== undefined) put("water", (Number(a.barrels) || 0) * S.BARREL);
  for (const k of STORES) if (a[k] !== undefined) put(k, Number(a[k]) || 0);
  if (a.spoiled !== undefined && s.stores) { for (const k of STORES) s.stores[k] = Math.floor(s.stores[k] * (1 - Math.min(100, Math.max(0, Number(a.spoiled) || 0)) / 100)); said.push("spoiled"); }
  if (a.fresh) { s.fresh = 0; s.broth = true; }
  if (a.pests !== undefined) s.pests = Math.max(0, Number(a.pests) || 0);
  if (said.length) s.warned = false;
  await keepShip(boat, s);
  const x = s.stores, heads = crewHeads(s);
  if (!x) return `${boat.name} has no stores counted: water in gallons (or barrels: ${S.BARREL} each), tack, preserves and broth in rations. ${heads} aboard drink a gallon and eat a ration each a day.`;
  const last = S.lasts(x, { heads, heat: isHot(boat) });
  return `${boat.name}'s stores: ${x.water} gallons of water, ${x.tack} rations of hard tack, ${x.preserves} of preserves, ${x.broth} of cabbage broth: ${days(last.days)} for ${heads} aboard, ${last.what} first. Days since fresh food: ${s.fresh}.`;
}
async function moodOp(space, a) {
  const boat = shipFor(a, space), s = copy(shipOf(boat)), got = [], again = [];
  for (const w of list(a.did)) {
    const key = S.moodKey(w);
    if (!key) throw refuse(`"${w}" is not on the book's list: ${S.MOOD_WORDS.join(", ")}. For anything else: change: 5 or "-2d10".`);
    const [line] = await moodBy(s, [key]);
    (line ? got : again).push(line ?? key);
  }
  if (a.change !== undefined) { const x = await amount(a.change); s.mood = S.moodShift(s.mood, x.n); got.push(`${a.why ?? "your ruling"} ${L.signed(x.n)}`); if (x.dice.length) await secretly("Manann's Mood", x.dice); }
  await keepShip(boat, s);
  return `Manann's Mood towards ${boat.name}, yours alone: ${L.signed(S.moodTotal(s.mood))}${s.dwarfs ? ", which neither helps nor hurts a Dwarf's ship" : ""}.${got.length ? ` Now: ${got.join(", ")}.` : ""}${again.length ? ` Counted already, or bettered: ${again.join(", ")}.` : ""} All of it: ${[...s.mood.did.map((d) => `${d.key} ${L.signed(d.n)}`), ...(s.mood.other ? [`other ${L.signed(s.mood.other)}`] : [])].join(", ") || "nothing yet"}. Tell it by omens, never as a number.`;
}
// of these only one can be true of a week, and the DM's word goes before what code sees
const ONE_OF = [/\bpay\b/, /food|tack|rations|starving/, /officer/];
async function moraleOp(space, a) {
  const boat = shipFor(a, space), s = copy(shipOf(boat));
  if (!bandOf(s)) return `${boat.name}'s crew keeps no Morale: ${s.zealous ? "they are zealots" : "it is mostly the party"} (Sea of Claws).`;
  if (a.set !== undefined || a.change !== undefined) {
    const x = a.set !== undefined ? { n: Number(a.set) - s.morale, dice: [] } : await amount(a.change);
    if (!Number.isFinite(x.n)) throw refuse("set is a number.");
    s.morale += x.n;
    if (x.dice.length) await post(`Morale: ${a.why ?? "what happened"}, ${L.signed(x.n)}`, x.dice, { secret: !!a.secret, title: boat.name });
    await keepShip(boat, s);
    return `${boat.name}: ${W.moraleLine(s.morale, bandOf(s))}.`;
  }
  const said = list(a.was).map((w) => { const k = S.moraleKey(w); if (!k) throw refuse(`"${w}" is not on the book's list: ${Object.keys(S.MORALE).join(", ")}. For anything else: change: "-1d10", why.`); return k; });
  if (a.was === undefined && !a.now) throw refuse(`what was true of the crew's week? was: any of ${Object.keys(S.MORALE).join(", ")}. Code adds officers, food, short hands, days from port and shore leave by itself.`);
  const seen = S.weekFacts({ officers: a.officers ?? officersOf(s), crew: handsOf(s), need: needOf(boat, s) - (crewOf(s) - handsOf(s)), food: s.week.food ?? "basic", sinceport: s.port });
  const keys = [...new Set([...said, ...[...s.week.was, ...seen].filter((k) => !ONE_OF.some((re) => re.test(k) && said.some((w) => re.test(w))))])];
  const dice = await rolls(10, S.moraleDice(keys)), r = S.reckon(s.morale, keys, dice.map((d) => d.total)), was = s.morale;
  s.morale = r.morale;
  s.week = { days: s.week.due ? s.week.days : 0, was: [], food: null, due: false };   // the days after a week's end are the next one's
  await keepShip(boat, s);
  await post(`The week's Morale: ${W.moraleParts(r.parts, !a.secret)}: ${was} to ${r.morale}`, dice, { secret: !!a.secret, title: boat.name });
  return `The week's Morale: ${W.moraleParts(r.parts)}. ${W.moraleLine(r.morale, bandOf(s))}.`;
}

// ---------------------------------------------------------------- op quick: a voyage nobody wants to play
async function quickOp(space, a) {
  const boat = shipFor(a, space), s = shipOf(boat), miles = Number(a.miles) || (a.from ? E.voyageMiles(a.from, a.to) : 0), how = a.how ? E.howOf(a.how) : goesBy(boat);
  if (voyageOf(boat)) throw refuse(`${boat.name} is at sea already: sail {op: "in"} first.`);
  if (!a.to || !(miles > 0)) throw refuse('quick needs to: "<place>" and miles: N (or from: "<port>" between two great ports).');
  const day = S.dayMiles({ m: hullOf(boat, how).m, night: a.night !== false && crewOf(s) >= needOf(boat, s, how) });
  if (!day) throw refuse(`${boat.name} has no Move ${how === "sail" ? "under sail" : "that way"}.`);
  const n = Math.ceil(miles / day), then = { after: "quick", to: String(a.to), miles, days: n, weeks: Math.floor(n / S.WEEK) };
  const g = await crewTest(boat, { kind: "hard", difficulty: "challenging", why: `${days(n)} at sea to ${a.to}`, then });
  if (g.state === "owed") return `${owes(null, g, `Hard Going, the ${days(n)} to ${a.to}`)}. The voyage is told when it is in.`;
  return `${g.result.text} ${await quickDone(boat, then, g.result)}`;
}
async function quickDone(boat, d, r) {
  const s = copy(shipOf(boat)), die = await roll(10), n = S.quickRoll(die.total, { weeks: d.weeks, mood: moodOf(s), sl: r.sl }), cost = S.quickCost(n), row = rowAt("quick-voyage", Math.max(0, n));
  await secretly(`Quick Voyage, ${die.total}: ${n} with the weeks, Manann's Mood and the crew's ${L.signed(r.sl)} SL`, [die]);
  if (r.sl < 0 && bandOf(s)) s.morale += r.sl;
  const lines = [`${boat.name} is ${days(d.days)} to ${d.to}. Yours alone, ${n} on Quick Voyage: ${stop(row?.text ?? "")}`];
  if (cost.crew) lines.push(loseHands(s, Math.round(handsOf(s) * cost.crew / 100)));
  if (cost.wounds) {
    const h = hullOf(boat, "sail"), lost = Math.round(h.max * cost.wounds / 100);
    await boat.update({ "system.status.wounds.value": Math.max(0, h.w - lost) });
    lines.push(`She has lost ${lost} Wounds (on her sheet). Her ${cost.crits} Critical Hit${cost.crits === 1 ? "" : "s"}: \`table {name: "Critical Hits - Hull"}\` or Rigging, no Splinters on the crew.`);
  }
  if (cost.cargo) lines.push(`Cargo spoiled or stolen: ${cost.cargo} parts in a hundred.`);
  Object.assign(s, { port: 0, fresh: 0, warned: false });
  await keepShip(boat, s);
  return [...lines, `Now pass {days: ${d.days}}, then the landfall.`].filter(Boolean).join(" ");
}

// ---------------------------------------------------------------- op week: one Endeavour each, for a week at sea
const TRADES = ["Trade (Boatbuilder)", "Trade (Boatbuilding)", "Trade (Carpenter)", "Trade (Carpentry)"];
async function weekOp(space, a, ctx) {
  const boat = shipFor(a, space), s = copy(shipOf(boat));
  const what = { train: "train", repair: "repair", map: "map", trade: "trade" }[lc(a.do)];
  if (!what) throw refuse('do is "train", "repair", "map" or "trade"; the books\' other Endeavours go by hand.');
  if (what === "repair" && lc(a.who) === "crew") return repairByCrew(boat, a);
  const p = person(a.who, space, ctx), pc = isPC(actorOf(p));
  if (pc && !(s.endeavour ?? []).includes(p.id)) throw refuse(`${p.name} has no Endeavour open: one comes with each full week (${S.WEEK} days) at sea.`);
  if (away(p)) throw refuse(`${p.name}'s player is not in the game, and the Endeavour is theirs.`);
  const g = await weekAsk(p, { boat: boat.id, week: what, step: 1, name: p.name, ...(await PLAN[what](boat, s, p, a)) });
  if (pc && g.given) { const n = copy(shipOf(boat)); n.endeavour = n.endeavour.filter((id) => id !== p.id); await keepShip(boat, n); }   // spent once the test is theirs
  return g.text;
}
// what each needs before its first test; throws what is missing
const PLAN = {
  train: async (boat, s, p, a) => {
    const i = skillOf(actorOf(p), String(a.skill ?? ""));
    if (!i || !trained(actorOf(p), String(a.skill))) throw refuse(`which of ${p.name}'s own trained Skills do they teach? skill: "Sail".`);
    const used = [...new Set(s.kinds.flatMap((k) => Object.values(k.jobs)).map((x) => lesson(x.skill)))];
    if (!used.includes(lesson(i.name))) throw refuse(`none of her hands works by ${i.name}: a lesson is worth it in ${L.and(used)}.`);
    return { skill: i.name, own: Number(i.system?.advances?.value) || 0 };
  },
  repair: async (boat, s, p, a) => {
    const has = TRADES.find((t) => trained(actorOf(p), t)) ?? (p.target ? TRADES[0] : null);
    if (!has) throw refuse(`${p.name} is no boatbuilder or carpenter. The crew can try: who: "crew".`);
    return { skill: has, ...repairPlan(boat, a) };
  },
  map: async (boat, s, p, a) => {
    if (list(a.ports).length !== 2) throw refuse('a map is between two ports: ports: ["<one>", "<other>"].');
    if (!trained(actorOf(p), "Trade (Cartographer)")) throw refuse(`${p.name} is no cartographer.`);
    return { skill: "Trade (Cartographer)", ports: list(a.ports) };
  },
  trade: async (boat, s, p, a) => {
    const h = hullOf(boat, "sail"), room = Math.max(0, (numberIn(boat.system?.status?.carries?.max) ?? 0) - h.enc), put = Number(a.put) || 0;
    if (!(put > 0) || put > room) throw refuse(`put: how many crowns ${p.name} puts in, at most her free hold (${Math.floor(room)}), paid first by their own Pay.`);
    return { skill: "Haggle", put, total: 0 };
  },
};
const repairPlan = (boat, a) => ({ at: a.port ? (lc(a.port) === "big" ? 20 : 0) : voyageOf(boat) ? -20 : 0, crit: !!a.critical, parts: Math.max(0, Math.trunc(Number(a.parts)) || 0) });
const weekSpec = (d) => ({
  train: { skill: d.step === 1 ? "Leadership" : d.skill, difficulty: "hard", why: d.step === 1 ? "teaching the crew" : `showing them ${d.skill}` },
  repair: { skill: d.skill, difficulty: d.crit ? "hard" : "challenging", modifier: d.at ?? 0, why: "mending the ship" },
  map: { skill: d.skill, difficulty: "difficult", why: "drawing the chart" },
  trade: { skill: d.skill, difficulty: S.TRADE.difficulty, why: `a trade on the way, try ${d.step} of ${S.TRADE.tries}` },
})[d.week];
// -> {given: the test is theirs, or rolled, text}
async function weekAsk(p, d) {
  const spec = weekSpec(d), lead = spec.skill === "Leadership" && actorOf(p) ? CREW.captainSL(actorOf(p), "Leadership") : 0;
  const g = await ask(p, { ...spec, slBonus: lead, asker: SHIP_ASK, scope: `week:${d.step}` }, d);
  if (g.state === "owed") return { given: true, text: `${p.name} owes ${/^[AEIOU]/.test(spec.skill) ? "an" : "a"} ${spec.skill} test: ${spec.why}.` };
  if (g.state !== "rolled") return { given: false, text: `${p.name}'s test could not be given (${whyNot(g)}).` };
  return { given: true, text: `${took(p, spec.why, g.result)} ${await weekDone(p, d, g.result)}` };
}
export const weekRolled = ({ entry, actor, result }) => weekDone({ id: actor.id, name: first(entry.name), target: null }, entry.data, result);
async function weekDone(p, d, r) {
  const boat = G().actors.get(d.boat), s = copy(shipOf(boat));
  if (!s) return "The crew is paid off: it changes nothing.";
  if (d.week === "trade") {
    const total = Math.max(0, d.total + r.sl);
    if (d.step < S.TRADE.tries) return `${total} of ${S.TRADE.sl} SL. Next: ${(await weekAsk(p, { ...d, step: d.step + 1, total })).text}`;
    const back = Math.round(S.trade(d.put, total));
    return `${total} of ${S.TRADE.sl} SL in three tries: of ${d.put} GC put in, ${back} come back (give it with > Do: coin).`;
  }
  if (!r.ok) return d.week === "train" ? "The lesson does not take: the crew learns nothing this week." : "It comes to nothing this week.";
  if (d.week === "map") return `A chart of the way between ${L.and(d.ports)}, worth ${Math.max(0, r.sl)} GC: +2 SL on Navigation tests between them (sl: 2). Put it on ${p.name}'s sheet.`;
  if (d.week === "repair") return mended(boat, d);
  if (d.step === 1) return `Next: ${(await weekAsk(p, { ...d, step: 2, lead: r.sl })).text}`;
  const got = S.trainCrew({ lead: { ok: true, sl: d.lead }, skill: r, own: d.own, had: s.trained[lesson(d.skill)] ?? 0, heads: handsOf(s) });
  if (!got) return `They know as much ${d.skill} as ${p.name} can teach.`;
  s.trained[lesson(d.skill)] = got.advances;
  await keepShip(boat, s);
  return `The crew's ${lesson(d.skill)} is ${got.advances} better from now on (by code). The grog afterwards: ${got.pence / 12} shillings, two a head, by ${p.name}'s Pay.`;
}
async function mended(boat, d) {
  if (d.crit) return "One Critical is mended: take it off her sheet, and her Size in Encumbrance of ship parts and timber with it.";
  const h = hullOf(boat, "sail"), lost = Math.max(0, h.max - h.w), can = Math.min(lost, Math.floor(d.parts / 2) * 5);
  if (!lost) return "She has no Wounds to mend; the wear and tear of an event is made good for her Size in Encumbrance of ship parts.";
  if (!can) return `She lacks ${lost} Wounds: ${S.partsFor(lost)} Encumbrance of ship parts would mend them all, and she needs at least 2 (parts: N).`;
  await boat.update({ "system.status.wounds.value": h.w + can });
  return `${can} Wounds are mended (${h.w + can} of ${h.max}, on her sheet) for ${S.partsFor(can)} Encumbrance of ship parts: take them out of the hold.`;
}
async function repairByCrew(boat, a) {
  if (voyageOf(boat) && !shipOf(boat).crewMends) throw refuse(`the crew has had its try: at sea there is one with each full week (${S.WEEK} days).`);
  const plan = repairPlan(boat, a), then = { after: "repair", ...plan };
  const g = await crewTest(boat, { kind: "maintenance", difficulty: plan.crit ? "hard" : "challenging", modifier: plan.at, why: "mending the ship", then, adds: [{ why: "no craftsman", sl: S.NO_CRAFTSMAN }] });
  await keepShip(boat, { ...shipOf(boat), crewMends: false });
  if (g.state === "owed") return `${owes(null, g, "mending the ship")}.`;
  return `${g.result.text} ${g.result.ok ? await mended(boat, then) : "It comes to nothing."}`;
}

// ---------------------------------------------------------------- what ship.js takes from here
export const DAY_OPS = { stores: storesOp, mood: moodOp, morale: moraleOp, quick: quickOp, week: weekOp, leave: leaveOp };
export const afterDays = {
  days: async (boat, d, r) => {
    const waits = (x) => x.days?.ask === d.step, v = await recordFor(() => voyageOf(boat), waits);
    if (!v || !waits(v)) return "Those days were given up: it changes nothing.";
    const lines = [...await daysTest(boat, v, d.step, r), ...await runDays(boat, v)];
    await keep(boat, v);
    return lines.filter(Boolean).join(" ");
  },
  quick: quickDone,
  repair: (boat, d, r) => (r.ok ? mended(boat, d) : "It comes to nothing."),
};
