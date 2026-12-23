// Malus Narrator: small boats at sea, in Foundry (sailing #132, Build 1; brief project-files/briefs/sailing.md). The rules
// are sail-engine.js's and the words sail-lines.js's (both pure, tested); this file is their hands:
//   - the DM Helper's "sail" action (act): out, shift, day, sight, round, ram, chase, hull, in. Each answers one short text
//     for the DM: what happened, whose tests are owed, how long to pass.
//   - the voyage's record on the boat's sheet (flags.world.malusVoyage). It goes by the game clock: the wind's checks at
//     dawn, midday, dusk and midnight and each dawn's weather are drawn when the next stretch starts (catchUp).
//   - every test goes through the test engine (tests.js, asker "sail"): a PC's is owed in their player's window, anyone
//     else's is rolled in the open, the boat's own too. What only the DM may know (what Course Change did) is rolled to
//     the hidden Claude login alone. A stretch waits where a test is owed and goes on when it is rolled (onRolled, the
//     table GM's window).
//   - the players' "At sea" card on the panel, with "Push it" for whoever has the tiller or the oars, and the weather on
//     any test made on deck (onDeck, asked by panel.js's set-up of every test).
// Rule Zero: who steers, rows, navigates and pushes is the players' word; code never rolls or picks for a PC.
// On a map: a boat's token, its people and its damage are aboard.js's and boat.js's (driven vehicles #131); where boat.js is
// not there yet, a collision's Wounds are taken off the boat's sheet here.
// Campaign-neutral: no scene, actor or place name here. Tests: tools/test/sail-foundry.test.mjs; PC step: dm-kit/build-test/sailing/.
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import * as E from "./sail-engine.js";
import * as L from "./sail-lines.js";
import { helperJournalName, isSandboxActor, modeOfSpace } from "./space.js";
import { isPC, playersOf, gmPC } from "./party.js";
import { currentPC } from "./panel.js";

const FLAG = "malusVoyage";      // on the boat: the voyage under way
const FOUL = "malusFoul";        // on the boat: its level of Fouling, which outlasts a voyage
const SEA = "malusSea";          // on a person: {used: been to sea, sick: "first" | "rough" | null, bare: {kind, fails} | null}
const JOBS = "malusSeaJobs";     // on the space's DM Helper journal: {chase, ram}
const ASK = "sail", SOCKET = "module.malus-narrator";
const DUSK = 18, DAWN = 6;
const G = () => globalThis.game;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const esc = (s) => String(s ?? "").replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]);
const first = (s) => String(s ?? "").replace(/\s*\(tutorial\)\s*$/i, "").trim().split(/\s+/)[0] || "Someone";
const list = (x) => (x == null || x === "" ? [] : Array.isArray(x) ? x : typeof x === "object" ? [x] : String(x).split(/\s*,\s*|\s+and\s+/)).filter(Boolean);
const tableGM = () => (G().users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? G().users.activeGM)?.isSelf;
const TS = () => globalThis.MalusTests;
const spaceOf = (a) => (isSandboxActor(a) ? "sandbox" : "campaign");
const say = (line, space) => { try { globalThis.DMHelperWatch?.say?.(line, modeOfSpace(space)); } catch (e) { console.warn("Malus sail | digest", e); } };
// the PC step and the node tests set these. dice: the next dice of this file's own rolls, in order; force(dice, true) sets
// them in the table's window, where a player's test lands. wait: how long a rolled test looks for its record (recordFor)
const TEST = { dice: [], wait: 4000, force: (dice, atTable = false) => {
  if (atTable && !tableGM()) G().socket?.emit?.(SOCKET, { sailDice: { dice, from: G().user.id } }); else TEST.dice = [...(dice ?? [])];
} };
const refuse = (why) => Object.assign(new Error(why), { refused: true });

// ---------------------------------------------------------------- one change at a time
let chain = Promise.resolve();
const inTurn = (fn) => { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; };

// ---------------------------------------------------------------- the boat's sheet
const numberIn = (v) => { const n = parseFloat(String(v && typeof v === "object" ? v.value : v ?? "")); return Number.isFinite(n) ? n : null; };
const isBoat = (a) => a?.type === "vehicle";
const voyageOf = (boat) => boat?.flags?.world?.[FLAG] ?? null;
// what she can do as she lies in the water. base: the sheet's Move for the way she goes; m: with her load, her fouling and
// what is snagged on her taken off; man: SL on a Manoeuvre Test; handling: SL on every Boat Handling Test
export function hullOf(boat, how, v = voyageOf(boat)) {
  const sys = boat?.system ?? {}, d = sys.details ?? {}, st = sys.status ?? {}, mv = d.move ?? {};
  const base = how === "sail" ? numberIn(mv.sail) : how === "oars" ? numberIn(mv.oars) : numberIn(mv.engine) ?? numberIn(mv) ?? numberIn(mv.sail);
  const load = E.overload(numberIn(st.encumbrance?.current), numberIn(st.carries?.max) ?? numberIn(st.encumbrance?.max));
  const foul = E.fouling(boat?.flags?.world?.[FOUL]), snag = v?.snagged ? E.snagged(d.size?.value ?? "sml") : { man: 0, m: 0 };
  return { base, m: Math.max(0, (base ?? 0) + load.m + foul.m + snag.m), man: (numberIn(d.man) ?? 0) + load.man + foul.man + snag.man, handling: foul.handling, unfit: load.unfit,
    t: numberIn(sys.characteristics?.t) ?? 0, tb: numberIn(sys.characteristics?.t?.bonus) ?? Math.floor((numberIn(sys.characteristics?.t) ?? 0) / 10),
    w: numberIn(st.wounds) ?? 0, max: numberIn(st.wounds?.max) ?? 0, enc: numberIn(st.encumbrance?.current) ?? 0,
    crew: how === "oars" ? numberIn(mv.oars?.minCrew) : numberIn(mv.sail?.minCrew), dwarf: /wfrp4e-dwarfs/.test(boat?._stats?.compendiumSource ?? "") };
}
// Damage to the hull: boat.js's way when it is there (its Criticals, holes and sinking), else the Wounds alone
async function hurt(boat, damage, { ap = 0, why = "" } = {}) {
  if (globalThis.MalusBoat?.hit) return String(await globalThis.MalusBoat.hit(boat, { damage, ap, loc: "hull", why }));
  const h = hullOf(boat, "sail"), lost = Math.max(0, damage - h.tb - ap), after = Math.max(0, h.w - lost);
  if (lost) await boat.update({ "system.status.wounds.value": after });
  return `${boat.name} takes ${damage} Damage in the Hull, ${lost} Wound${lost === 1 ? "" : "s"} after her Toughness${ap ? ` and ${ap} Armour Points` : ""}: ${after} of ${h.max} left.` +
    (lost && lost > h.w ? ` More than she had: draw \`table {name: "Critical Hits - Hull"}\`.` : after === 0 && lost ? " She is at 0: every hit from now on is a Critical (`table {name: \"Critical Hits - Hull\"}`)." : "");
}

// ---------------------------------------------------------------- people: {id, name, target}; target: a skill's number for someone with no sheet
const actorOf = (p) => (p?.id ? G().actors.get(p.id) ?? null : null);
const skillsOf = (a) => [...(a?.itemTypes?.skill ?? [...(a?.items ?? [])].filter((i) => i.type === "skill"))];
const adv = (i) => Number(i?.system?.advances?.value) || 0;
const total = (i) => Number(i?.system?.total?.value ?? i?.total?.value) || 0;
// The skill's item on a sheet: that name or one of its group, trained before untrained, the best total first. Any Sail makes
// the others Basic (Core), but not Sail (Skycraft) (Dwarfs), so the best trained one stands for all boats.
export function skillOf(a, skill) {
  const all = skillsOf(a).filter((i) => (lc(i.name) === lc(skill) || lc(i.name).startsWith(`${lc(skill)} (`)) && !/skycraft/i.test(i.name));
  return all.sort((x, y) => (adv(y) > 0) - (adv(x) > 0) || total(y) - total(x))[0] ?? null;
}
const trained = (a, skill) => adv(skillOf(a, skill)) > 0;
const loreOf = (a) => total(skillsOf(a).find((i) => lc(i.name) === "lore (oceans)" && adv(i) > 0));
const best = (people, skill) => [...people].map((a) => ({ a, n: total(skillOf(a, skill)), t: trained(a, skill) })).sort((x, y) => y.t - x.t || y.n - x.n)[0]?.a ?? null;
const who = (a) => ({ id: a.id, name: isPC(a) ? first(a.name) : a.name, target: null });
function findOne(name, space, ctx) {
  const n = lc(name);
  if (!n) return null;
  const mine = (a) => !isBoat(a) && spaceOf(a) === space;
  const by = (all) => all.find((a) => lc(a.name) === n) ?? all.find((a) => lc(first(a.name)) === n) ?? all.find((a) => lc(a.name).startsWith(n)) ?? null;
  return by([...(ctx.pcs ?? [])]) ?? by([...G().actors].filter(mine)) ?? null;
}
// a name, or {name, skill: 45} for someone without a sheet -> a person; throws the line why not
function person(x, space, ctx) {
  const name = typeof x === "object" ? x?.name : x, target = Number(typeof x === "object" ? x?.skill : NaN);
  const a = findOne(name, space, ctx);
  if (a) return who(a);
  if (Number.isFinite(target) && target > 0) return { id: null, name: String(name), target };
  throw refuse(`nobody of this table answers to "${name}". Someone with no sheet: {name: "Old Hans", skill: 45}.`);
}
const seaOf = (a) => ({ used: false, sick: null, bare: null, ...(a?.flags?.world?.[SEA] ?? {}) });
const keepSea = (a, patch) => a.update({ [`flags.world.${SEA}`]: { ...seaOf(a), ...patch } });

// ---------------------------------------------------------------- dice of this file's own
async function roll(faces) {
  const f = TEST.dice.length ? TEST.dice.shift() : null;
  return new globalThis.Roll(f != null ? String(Number(f)) : `1d${faces}`).evaluate();
}
async function rolls(faces, n) { const out = []; for (let i = 0; i < n; i++) out.push(await roll(faces)); return out; }
// secret: to the hidden Claude login alone (tests.js takes such a card out of every other window)
async function post(text, dice = [], { secret = false, title = "At sea" } = {}) {
  const claude = secret ? G().users.find((u) => u.name === "Claude") : null;
  if (secret && !claude) return;
  try {
    await globalThis.ChatMessage.create({ content: `<p>${esc(text)}</p>`, speaker: { alias: title }, rolls: dice,
      ...(secret ? { whisper: [claude.id], flags: { "malus-narrator": { hiddenRoll: true, machine: true } } } : { flags: { "malus-narrator": { machine: true } } }) });
  } catch (e) { console.warn("Malus sail | card", e); }
}

// ---------------------------------------------------------------- the record
const keep = (boat, v) => boat.update({ [`flags.world.${FLAG}`]: JSON.parse(JSON.stringify(v)) });
const boatsAtSea = (space) => [...(G().actors ?? [])].filter((a) => isBoat(a) && voyageOf(a) && spaceOf(a) === space);
function findBoat(name, space) {
  const n = lc(name), all = [...G().actors].filter((a) => isBoat(a) && spaceOf(a) === space);
  return all.find((a) => lc(a.name) === n) ?? all.find((a) => lc(a.name).includes(n)) ?? null;
}
function voyage(a, space) {
  const all = boatsAtSea(space), boat = a.boat ? findBoat(a.boat, space) : all[0];
  if (!boat || !voyageOf(boat)) throw refuse(`no boat of this table is at sea${a.boat ? ` by the name "${a.boat}"` : ""}. Set out first: sail {op: "out", boat, to, miles, heading, tiller, navigator}.`);
  if (!a.boat && all.length > 1) throw refuse(`${all.length} boats are at sea: name one, boat: ${L.and(all.map((b) => `"${b.name}"`))}.`);
  return { boat, v: JSON.parse(JSON.stringify(voyageOf(boat))) };
}
const hourOf = (t, k) => ((((t - k.off) % k.S) + k.S) % k.S) / k.sph;
const dayNumber = (t, k) => Math.floor((t - k.off) / k.S);
const clockText = (t, k) => { const h = hourOf(t, k); return `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`; };
const nowOf = (ctx) => Number(ctx?.now ?? G().time?.worldTime) || 0;

// ---------------------------------------------------------------- the weather and the wind, as they fall due
async function newWeather(v, season, { start = false } = {}) {
  const [rain, heat, sight, wind, from] = (await rolls(10, 5));
  const w = E.weatherOf({ rain: rain.total, heat: heat.total, sight: sight.total, wind: wind.total }, { season, warm: v.warm });
  v.weather = start || !v.weather ? w : { ...w, wind: v.weather.wind };   // the wind's strength then changes by its own four checks a day
  v.wind = E.windFrom(from.total, v.prevailing);
  const line = L.weatherLine(v, { first: start });
  await post(line.replace(" (code counts it)", ""), start ? [rain, heat, sight, wind, from] : [rain, heat, sight, from], { title: "The weather at sea" });
  return line;
}
// everything the clock has passed since the last look -> the lines for the DM
const WATCH = { 0: "midnight", [DAWN]: "dawn", 12: "midday", [DUSK]: "dusk" };
async function catchUp(boat, v, now, season) {
  const k = v.clk, out = [], from = Math.max(v.at, now - 10 * k.S);   // a leap of the calendar: only the last ten days are drawn
  let dawned = false;
  for (let n = Math.floor((from - k.off) / (6 * k.sph)) + 1; n * 6 * k.sph + k.off <= now; n++) {
    const at = n * 6 * k.sph + k.off, h = Math.round(hourOf(at, k)), was = v.weather.wind;
    const d = await roll(10), up = d.total === 1 ? await roll(10) : null;   // stronger on 1 to 5, else weaker
    v.weather.wind = E.windChange(was, d.total, (up?.total ?? 0) <= 5);
    if (h === DAWN) {
      Object.assign(v, { day: v.day + 1, worked: 0, out: 0, pushed: false });
      dawned = true;
      await newWeather(v, season);
      out.push(...await week(boat, v, at));
    }
    if (was !== v.weather.wind) {
      const said = `The wind at ${WATCH[h]}: ${E.WIND_NAME[was]} becomes ${E.WIND_NAME[v.weather.wind]}.`;
      await post(said, up ? [d, up] : [d], { title: "The wind" });
      out.push(said);
    }
  }
  v.at = now;
  if (!E.isRough(v.weather.wind)) v.rough = [];
  return dawned ? [L.weatherLine(v), ...out] : out;
}
// "Fouling": each week at sea without care her own Toughness Test, or a level of it
async function week(boat, v, at) {
  const weeks = Math.floor((at - v.began) / (7 * v.clk.S));
  if (weeks <= v.weeks) return [];
  v.weeks = weeks;
  const r = await boatTest(boat, "challenging", "a week at sea uncared for");
  if (!r) return [`${v.boat} has been a week at sea uncared for: her Toughness Test, or a level of Fouling (sail {op: "hull", foul}).`];
  if (r.ok) return [];
  const n = E.fouling((Number(boat.flags?.world?.[FOUL]) || 0) + 1);
  await boat.update({ [`flags.world.${FOUL}`]: n.level });
  return [`Weed and worm: ${v.boat} is Fouled, level ${n.level} (code counts it; scraped off in a dock for ${n.price}% of her price).`];
}
// the boat's own Toughness Test, in the open -> {roll, target, sl, ok} | null
async function boatTest(boat, difficulty, why) {
  const h = hullOf(boat, "sail"), mod = { veasy: 60, easy: 40, average: 20, challenging: 0, difficult: -10, hard: -20, vhard: -30 }[difficulty];
  const g = await TS()?.rollNPC?.(null, { target: Math.max(1, h.t + mod), who: boat.name, why });
  return g?.state === "rolled" ? g.result : null;
}

// ---------------------------------------------------------------- tests
const DECK_MODS = { veasy: 60, easy: 40, average: 20, challenging: 0, difficult: -10, hard: -20, vhard: -30 };
// a person's test -> tests.js's answer. Someone with only a number has the weather counted here (onDeck does everyone else's)
async function ask(p, spec, data, v = null) {
  const T = TS(), a = actorOf(p);
  if (!T?.giveTest) throw refuse("the test engine is not loaded in this window: press F5 there");
  if (a) return T.giveTest(a, { ...spec, asker: ASK, data });
  const rain = v ? E.rainOn(spec.skill, v.weather.rain) : 0, fog = v ? E.fogOn(spec.skill, v.weather.sight, { yards: data.yards ?? Infinity }) : 0;
  const g = await T.rollNPC(null, { target: Math.max(1, (p.target ?? 30) + DECK_MODS[spec.difficulty] + (spec.modifier ?? 0) + rain), who: p.name, why: spec.why });
  return g.state === "rolled" ? { ...g, result: { ...g.result, sl: g.result.sl + (spec.slBonus ?? 0) + fog } } : g;
}
const SKILL_CHAR = { oars: "s" };
// a Boat Handling Test's skill and what counts on it. push: only the skill (not a Boat Handling Test, so no Lore (Oceans))
function handSpec(boat, v, { manoeuvre = false, push = false, strait = null } = {}) {
  const a = actorOf(v.hand), h = hullOf(boat, v.how, v), skill = E.handlingSkill(v.how, { dwarf: h.dwarf });
  const helpers = v.hands.filter((p) => p.id !== v.hand.id && trained(actorOf(p), skill)).length;
  const cap = a ? Number(a.system?.characteristics?.[SKILL_CHAR[v.how] ?? "ag"]?.bonus) || 0 : 1;
  const modifier = (push ? 0 : E.oceanBonus(a ? loreOf(a) : 0)) + 10 * Math.min(helpers, cap) + (manoeuvre && E.isRough(v.weather.wind) ? -10 : 0);
  const slBonus = (push ? 0 : h.handling + (strait ? E.strait(strait)?.sl ?? 0 : 0)) + (manoeuvre ? h.man : 0);
  return { skill: a ? skillOf(a, skill)?.name ?? skill : skill, modifier, slBonus };
}
const away = (p) => { const a = actorOf(p); return !!a && !!TS()?.playerAway?.(a); };
const owedHere = (boat) => (TS()?.owed?.({ asker: ASK }) ?? []).filter((e) => e.data?.boat === boat.id);
const resultText = (r) => `${r.roll} against ${r.target}, ${L.signed(r.sl)} SL`;

// ---------------------------------------------------------------- op out
async function out(space, a, ctx) {
  if (!a.boat) throw refuse('sail out needs boat: "<the boat\'s sheet>", to, miles, heading (north, east, south or west), tiller and navigator (or coast: true).');
  const boat = findBoat(a.boat, space);
  if (!boat) throw refuse(`no boat's sheet of this table is called "${a.boat}": cast it, or buy it with shop.`);
  if (voyageOf(boat)) throw refuse(`${boat.name} is at sea already, for ${voyageOf(boat).to}: sail {op: "in"} ends that voyage.`);
  if (!a.to) throw refuse('where to? to: "<place>".');
  const miles = Number(a.miles) > 0 ? Number(a.miles) : a.from ? E.voyageMiles(a.from, a.to) : null;
  if (!miles) throw refuse(`how far is it? miles: N, off the map${a.from ? ` (the book's own distances are between ${E.PORT_WORDS} only)` : `, or from: "<port>" between two of ${E.PORT_WORDS}`}.`);
  if (!E.wayOf(a.heading)) throw refuse("which way does she head? heading: north, east, south or west, the nearest one (the wind tables ask for no finer).");
  const how = a.how ? E.howOf(a.how) : hullOf(boat, "sail").base ? "sail" : "oars";
  if (!how) throw refuse(`how is one of ${L.and(E.HOW)}, not "${a.how}".`);
  if (!hullOf(boat, how).base) throw refuse(`${boat.name}'s sheet gives no Move ${how === "oars" ? "at the oars" : how === "sail" ? "under sail" : "for that"}.`);
  if (hullOf(boat, how).unfit) throw refuse(`${boat.name} carries more than half again what she can: she is not seaworthy (Sea of Claws). Something must come off.`);
  const aboard = a.aboard ? list(a.aboard).map((n) => person(n, space, ctx)) : (ctx.pcs ?? []).map(who);
  const v = E.setOut({ boat: boat.name, to: a.to, miles, heading: a.heading, how, prevailing: a.prevailing, warm: a.warm });
  Object.assign(v, { clk: { S: ctx.S, sph: ctx.sph, off: ctx.off }, began: nowOf(ctx), at: nowOf(ctx), until: nowOf(ctx), charts: a.charts !== false, coast: !!a.coast,
    hand: null, hands: [], nav: null, look: null, aboard: [], push: 0, pushBy: "", worked: 0, out: 0, pushed: false, battened: false, anchored: false, aground: false, snagged: false,
    weeks: 0, navDay: null, first: [], rough: [], st: null, after: [], sight: null, whirl: null, m: 0, weather: null });
  crew(boat, v, a, space, ctx, aboard);
  const w = await newWeather(v, ctx.season, { start: true });
  await keep(boat, v);
  const need = hullOf(boat, how).crew, have = 1 + v.hands.length;
  drawSoon();
  return [`${boat.name} puts out for ${v.to}, ${L.miles(v.miles)} to the ${v.heading}, ${v.how === "oars" ? "rowed" : "sailed"} by ${L.and([v.hand, ...v.hands].map((p) => p.name))}${v.nav ? `, ${v.nav.name} navigating` : v.coast ? ", the coast in sight" : ""}.`,
    w, ...(need && have < need ? [`Her book Move needs ${need} hands and she has ${have}: what that costs her is your ruling.`] : []),
    `Next: sail {op: "shift"} for ${v.how === "oars" ? "two hours at the oars" : "up to eight hours under sail"}, or {op: "day"} for the rest of the daylight in one. Ask the players if they push it, never decide it.`].join("\n");
}
// who works the boat: the DM's words on out or on any later stretch
function crew(boat, v, a, space, ctx, aboard = null) {
  const before = v.hand?.id ?? v.hand?.name ?? null;
  if (a.how !== undefined && E.howOf(a.how) !== v.how) {
    const how = E.howOf(a.how);
    if (!how) throw refuse(`how is one of ${L.and(E.HOW)}, not "${a.how}".`);
    if (!hullOf(boat, how).base) throw refuse(`${boat.name}'s sheet gives no Move for ${how}.`);
    Object.assign(v, { how, worked: 0, pushed: false, push: 0 });
    if (a.tiller === undefined && a.rowers === undefined) throw refuse(`who ${how === "oars" ? 'rows? rowers: ["<name>", ...]' : 'takes the tiller? tiller: "<name>"'}.`);
  }
  const skill = E.handlingSkill(v.how, { dwarf: hullOf(boat, v.how).dwarf });
  const named = a.rowers ?? a.hands, hands = named === undefined ? null : list(named).map((n) => person(n, space, ctx));
  let hand = a.tiller !== undefined ? person(typeof a.tiller === "object" ? a.tiller : { name: a.tiller, skill: a.skill }, space, ctx) : null;
  if (!hand && !v.hand && !hands) { const d = atHelm(boat); if (d) hand = who(d); }
  if (v.how === "oars" && (hands || hand)) {   // the best Row of those rowing makes the tests, the others help
    const all = [hand, ...(hands ?? [])].filter(Boolean).filter((p, i, x) => x.findIndex((y) => (y.id ?? y.name) === (p.id ?? p.name)) === i);
    all.sort((x, y) => (y.target ?? total(skillOf(actorOf(y), skill))) - (x.target ?? total(skillOf(actorOf(x), skill))));
    v.hand = all[0]; v.hands = all.slice(1);
  } else {
    if (hand) v.hand = hand;
    if (hands) v.hands = hands.filter((p) => (p.id ?? p.name) !== (v.hand?.id ?? v.hand?.name));
  }
  const all = aboard ?? v.aboard.map((id) => G().actors.get(id)).filter(Boolean).map(who);
  if (!v.hand) {
    const b = best(all.map(actorOf).filter(Boolean), skill);
    throw refuse(`who ${v.how === "oars" ? 'rows? rowers: ["<name>", ...]' : 'has the tiller? tiller: "<name>"'}, by the players' own word${b ? ` (the best ${skill} aboard: ${first(b.name)}, ${total(skillOf(b, skill))})` : ""}.`);
  }
  const h = actorOf(v.hand);
  if (h && v.how === "sail" && !trained(h, "Sail")) {
    const can = all.filter((p) => trained(actorOf(p), "Sail")).map((p) => p.name);
    throw refuse(`${v.hand.name} has no Sail, and nobody without it steers a sailing boat at sea (Sea of Claws). ${can.length ? `${L.and(can)} can.` : "Nobody aboard can."} ${hullOf(boat, "oars").base ? `${v.hand.name} may row: how: "oars", rowers: ["${v.hand.name}"].` : ""}`.trim());
  }
  if (a.navigator !== undefined) v.nav = lc(a.navigator) === "nobody" ? null : person(a.navigator, space, ctx);
  if (a.lookout !== undefined) v.look = person(a.lookout, space, ctx);
  if (a.coast !== undefined) v.coast = !!a.coast;
  if (!v.nav && !v.coast) {
    const b = best(all.map(actorOf).filter(Boolean), "Navigation");
    throw refuse(`who navigates? navigator: "<name>" (anyone may try it${b ? `; the best aboard: ${first(b.name)}, ${total(skillOf(b, "Navigation"))}` : ""}), or coast: true while land stays in sight.`);
  }
  v.aboard = [...new Set([...all.map((p) => p.id), ...[v.hand, v.nav, v.look, ...v.hands].map((p) => p?.id)].filter(Boolean))];
  if (before && before !== (v.hand.id ?? v.hand.name)) v.push = 0;   // the push was theirs who gave the tiller up
}
// who has the tiller or the oars of her token on a map (aboard.js), when she has one
function atHelm(boat) {
  try { for (const t of boat.getActiveTokens?.(false, true) ?? []) { const d = globalThis.MalusAboard?.driverOf?.(t); if (d?.token?.actor) return d.token.actor; } } catch {}
  return null;
}

// ---------------------------------------------------------------- op shift, op day: a stretch of sailing
async function shift(space, a, ctx, { toDusk = false } = {}) {
  const { boat, v } = voyage(a, space), now = nowOf(ctx), k = v.clk;
  ready(boat, v, now);
  const lines = await catchUp(boat, v, now, ctx.season);
  await keep(boat, v);   // the weather that was drawn stands, whatever is refused below
  crew(boat, v, a, space, ctx);
  if (a.heading !== undefined && !E.wayOf(a.heading)) throw refuse("heading is north, east, south or west.");
  if (a.heading !== undefined || a.to !== undefined || a.miles !== undefined) Object.assign(v, E.newCourse(v, a));
  if (a.push !== undefined) { v.push = Number(a.push === true ? 1 : a.push) || 0; }
  if (v.push && !E.pushTest(v.how, v.push)) throw refuse(`${v.boat} cannot be pushed ${v.push} ${v.how === "sail" ? "under sail: 1 is all the wind gives" : "that way"}.`);
  const on = E.windOn(v.heading, v.wind), eff = E.windEffect(v.weather.wind, on.rel, v.how), hd = E.handling({ wind: v.weather.wind, sight: v.weather.sight, seas: a.seas });
  if (hd.error) throw refuse(`${hd.error}.`);
  if (a.strait && !E.strait(a.strait)) throw refuse("strait is weak, average or dire.");
  const hour = hourOf(now, k), light = hour >= DAWN && hour < DUSK ? DUSK - hour : 0;
  if (!a.night && !light) throw refuse(`It is ${clockText(now, k)}: a small boat lies to until dawn. ${toDusk ? "" : 'sail {op: "day"} takes the bearings, '}pass to dawn, or say night: true when they sail on through the dark.`);
  let hours = Number(a.hours) > 0 ? Number(a.hours) : toDusk ? light || 8 : hd.every === "hour" || hd.every === "round" ? 1 : E.shiftHours(v.how);
  if (!a.night && hours > light) hours = light;
  hours = Math.max(0.5, Math.round(hours * 2) / 2);
  const h = hullOf(boat, v.how, v);
  if (h.unfit) throw refuse(`${v.boat} carries more than half again what she can: she is not seaworthy. Something must go over the side.`);
  const todo = eff.becalmed ? [] : eff.batten ? (v.battened ? [] : ["batten"]) : [...(eff.tack ? ["tack"] : []), ...(v.push ? ["push"] : []), "handle"];
  if (todo.length && away(v.hand)) throw refuse(`${v.hand.name}'s player is not in the game, and the test is theirs: ask who else takes ${v.how === "oars" ? "the oars" : "the tiller"}.`);
  if (!eff.batten) v.battened = false;
  v.anchored = !!a.anchor && eff.batten;
  v.st = { start: now, hours, m: h.m, base: h.base, rel: on.rel, side: on.side, difficulty: hd.difficulty, seas: hd.seas, strait: a.strait ? lc(a.strait) : null, current: a.current ? E.wayOf(a.current) : null,
    todo, tack: null, push: null, sl: 0, dusk: !!toDusk };
  if (hd.every === "hour" && todo.includes("handle")) lines.push(`${hd.seas === "gale" ? "A gale" : "These waters"} call for a test every hour: this one stands for ${L.hoursText(hours)}${a.hours ? "" : " (hours: N lets one stand for longer, your ruling)"}.`);
  lines.push(...await goOn(boat, v));
  await keep(boat, v);
  drawSoon();
  return lines.join("\n");
}
function ready(boat, v, now) {
  if (v.aground) throw refuse(`${v.boat} is aground: pull her free first (Strength, ${-Math.round(hullOf(boat, v.how).enc)} for the weight of her and her cargo, anyone may pull), then sail {op: "hull", aground: false}.`);
  if (v.whirl) throw refuse(`${v.boat} is in ${E.whirlpool(v.whirl.key).name}: sail {op: "round"} until she is out.`);
  const owed = owedHere(boat);
  if (owed.length) throw refuse(`${L.and([...new Set(owed.map((e) => first(e.name)))])} still owe${new Set(owed.map((e) => e.name)).size === 1 ? "s" : ""} a test of the last stretch (the gold button): it comes first.`);
  Object.assign(v, { st: null, after: [], sight: null });   // nothing owed any more: what waited was dropped
  if (now < v.until - 60) throw refuse(`The last stretch's hours have not passed: pass ${passArgs((v.until - now) / v.clk.sph)} first, then sail on.`);
}
const passArgs = (h) => { const m = Math.round(h * 60); return `{${[Math.floor(m / 60) ? `hours: ${Math.floor(m / 60)}` : "", m % 60 ? `minutes: ${m % 60}` : ""].filter(Boolean).join(", ")}}`; };
const WHY = { batten: "getting the sails down in time", tack: "tacking across the wind", push: "pushing for speed", handle: "handling the boat" };
// asks for what the stretch still needs, in order; waits where a player rolls -> lines
async function goOn(boat, v) {
  const lines = [];
  while (v.st?.todo.length) {
    const step = v.st.todo[0], push = step === "push";
    const spec = { ...handSpec(boat, v, { push, strait: v.st.strait }), difficulty: push ? E.pushTest(v.how, v.push) : step === "handle" ? v.st.difficulty : "challenging", why: WHY[step], turn: true };
    const g = await ask(v.hand, spec, { boat: boat.id, step }, v);
    if (g.state === "owed") { lines.push(`${v.hand.name} owes a test: ${WHY[step]}. The stretch goes on when it is rolled.`); return lines; }
    if (g.state !== "rolled") { v.st = null; lines.push(g.state === "away" ? `${v.hand.name}'s player is not in the game: the stretch is not sailed.` : `The test could not be given (${g.why}): the stretch is not sailed.`); return lines; }
    lines.push(`${v.hand.name}, ${WHY[step]}: ${resultText(g.result)}.`, ...await took(boat, v, step, g.result));
  }
  if (v.st) lines.push(...await settle(boat, v));
  return lines;
}
// one of the stretch's tests is in
async function took(boat, v, step, r) {
  v.st.todo = v.st.todo.slice(1);
  if (step === "handle") v.st.sl = r.sl;
  if (step === "tack") v.st.tack = r.ok;
  if (step === "push") { v.st.push = r.ok ? v.push : 0; v.pushed = true; }
  if (step !== "batten") return [];
  v.battened = true;
  if (r.ok) return ["The sails are down in time."];
  if (globalThis.MalusBoat?.critical) return [String(await globalThis.MalusBoat.critical(boat, { loc: "rigging", why: "the sails were not down in time" }))];
  return ['The sails are caught by the wind: a Critical Hit to them now, `table {name: "Critical Hits - Rigging"}`, and apply it.'];
}
// every test is in: how far, where she is now, what it cost her and her hands
async function settle(boat, v) {
  const st = v.st, lines = [];
  v.st = null;
  const leg = E.leg({ m: st.m, how: v.how, wind: v.weather.wind, rel: st.rel, side: st.side, sl: st.sl, push: st.push ?? 0, hours: st.hours, tack: st.tack, anchor: v.anchored });
  let at = v;
  if (st.strait) {   // the current takes her before she makes any way of her own ("Straits")
    const cur = E.strait(st.strait), pull = E.milesFor(cur.m, st.hours), way = E.wayFrom(v.heading, st.current ?? v.heading);
    at = E.carried(v, way, pull);
    lines.push(`The current (${cur.key}, Move ${cur.m}) carries her ${L.miles(pull)} to the ${st.current ?? v.heading}.`);
  }
  const r = E.sailOn(at, leg);
  Object.assign(v, r.v);
  const hours = r.arrived && leg.miles > 0 ? Math.max(0.5, Math.round(st.hours * (r.sailed / leg.miles) * 2) / 2) : st.hours;
  const moving = leg.mode === "under way";
  Object.assign(v, { until: st.start + hours * v.clk.sph, hours: v.hours + hours, shift: v.shift + 1, push: 0, pushBy: "", m: leg.m });
  lines.push(L.stretchLine(v, { leg, sailed: r.sailed, hours, tack: st.tack, push: st.push, sl: st.sl }), L.whereLine(v, r));
  if (moving) lines.push(...await strained(boat, v, st.base, leg.m, hours));
  if (moving) v.worked += hours;
  v.out += hours;
  lines.push(...await tired(boat, v, moving));
  const night = st.dusk && !r.arrived;
  if (night) lines.push(...await dusk(boat, v));
  lines.push(`Now pass ${passArgs(hours)}: the clock, the light, food and water go with it.${night ? ` Then the night: pass ${passArgs(toDawn(v.until, v.clk))} with its rest word to dawn.` : ""}`);
  return lines;
}
// "She Cannot Take it, Skipper!"
async function strained(boat, v, base, m, hours) {
  const x = E.strain({ base, m });
  if (!x) return [];
  const times = x.every === "hour" ? Math.max(1, Math.round(hours)) : 10;
  let damage = 0, failed = 0;
  for (let i = 0; i < times; i++) { const r = await boatTest(boat, x.difficulty, "driven faster than she was built for"); if (r && !r.ok) { failed++; damage += Math.max(0, x.damage(r.sl) - hullOf(boat, v.how).tb); } }
  const head = `${v.boat} is driven ${x.over} past her own Move: ${times} Toughness Test${times === 1 ? "" : "s"} for her hull, ${failed} failed.`;
  if (!damage) return [head];
  return [`${head} ${await hurt(boat, damage + hullOf(boat, v.how).tb, { why: "strained by her speed" })}`];
}

// ---------------------------------------------------------------- the hands and the sea: tiredness, heat and cold, sea sickness
async function tired(boat, v, moving) {
  const due = [];
  if (moving && v.worked >= E.shiftHours(v.how)) {
    for (const p of [v.hand, ...v.hands]) if (p.id) due.push({ who: p.id, step: "tired", difficulty: E.enduranceFor(v.pushed), why: v.how === "oars" ? "two hours at the oars" : "a shift at the sails" });
    Object.assign(v, { worked: 0, pushed: false });
  }
  const heat = E.heatTest(v.weather.heat), aboard = v.aboard.map((id) => G().actors.get(id)).filter(Boolean);
  if (heat && v.out >= heat.every) {
    for (const a of aboard) due.push({ who: a.id, step: "bare", difficulty: heat.difficulty, kind: heat.kind, why: `${heat.kind} on deck` });
    v.out = 0;
  }
  for (const a of aboard) {
    const sea = seaOf(a);
    if (sea.sick === "rough") { due.push({ who: a.id, step: "cure", difficulty: "challenging", kind: "rough", why: "getting over the sea sickness" }); continue; }
    if (sea.sick) continue;
    const used = sea.used || trained(a, "Sail") || [...(a.items ?? [])].some((i) => i.type === "talent" && /^sea legs/i.test(i.name));
    const s = E.seaSick({ species: a.system?.details?.species?.value, used, wind: v.weather.wind }), kind = used ? "rough" : "first";
    if (!s || v[kind].includes(a.id)) continue;
    v[kind].push(a.id);
    due.push({ who: a.id, step: "sick", difficulty: s.difficulty, kind, why: s.why });
  }
  return queue(boat, v, due);
}
// Each person's own tests, one window at a time: v.after holds what is still to come
const waiting = (id) => (TS()?.owed?.({ asker: ASK }) ?? []).some((e) => e.actorId === id);
async function queue(boat, v, due) {
  v.after.push(...due);
  const lines = [];
  for (const id of new Set(due.map((x) => x.who))) if (!waiting(id)) lines.push(...await nextFor(boat, v, id));
  return lines;
}
async function nextFor(boat, v, id) {
  const lines = [], a = G().actors.get(id);
  v.after = v.after.filter((x) => x.who !== id || !x.asked);   // asked once and owed no more: the DM dropped it
  if (!a) { v.after = v.after.filter((x) => x.who !== id); return lines; }
  for (let x = v.after.find((y) => y.who === id); x; x = v.after.find((y) => y.who === id)) {
    const { name } = who(a), skill = x.skill ?? "Endurance";
    const g = await ask({ id, name }, { skill, difficulty: x.difficulty, modifier: x.modifier ?? 0, slBonus: x.slBonus ?? 0, why: x.why }, { boat: boat.id, step: x.step, who: id });
    if (g.state === "owed") { x.asked = true; lines.push(`${name} owes ${/^[AEIOU]/.test(skill) ? "an" : "a"} ${skill} test: ${x.why}.${x.step === "nav" ? " Say nothing of how it went but what they believe." : ""}`); return lines; }
    v.after = v.after.filter((y) => y !== x);
    if (g.state === "rolled") lines.push(await bore(v, a, x, g.result));
    else lines.push(`${g.state === "away" ? `${name}'s player is not in the game` : `${name}'s test could not be given (${g.why})`}: no ${skill} test for ${x.why}.${x.step === "nav" ? " Another may try it: navigator." : ""}`);
  }
  return lines;
}
async function bore(v, a, x, r) {
  const name = who(a).name, head = `${name}, ${x.why}: ${resultText(r)}`;
  if (x.step === "nav") return `${head}. ${await found(v, r)}`;
  if (x.step === "tired") {
    if (r.ok) return `${head}, bears it.`;
    await a.addCondition?.("fatigued");
    return `${head}: Fatigued (on the sheet).`;
  }
  if (x.step === "sick") {
    if (r.ok) { await keepSea(a, { used: true }); return `${head}, keeps it down.`; }
    await keepSea(a, { sick: x.kind });
    return `${head}: sea sick (${await sickness(a, true)}). ${x.kind === "first" ? "An Endurance test at the end of each day at sea gets them used to it for good." : "An Endurance test at each stretch's end gets them over it."}`;
  }
  if (x.step === "cure") {
    if (!r.ok) return `${head}: still sea sick.`;
    await keepSea(a, { used: true, sick: null });
    return `${head}: over it${x.kind === "first" ? ", and used to the sea for good" : ""} (${await sickness(a, false)}).`;
  }
  return r.ok ? `${head}, bears it.` : `${head}: ${await exposed(a, x.kind)}`;
}
async function sickness(a, on) {
  try { const r = await globalThis.MalusSick?.seaSick?.(a, on); if (r) return r; } catch (e) { console.warn("Malus sail | sea sickness", e); }
  return on ? "code could not add it: put Sea Sickness on the sheet" : "take Sea Sickness off the sheet";
}
// Exposure (Core p. 181): the first failure, the second, every later one
const EFFECT_OF = { cold: ["cold1", "cold2"], heat: ["heat1", "heat2"] };
const BARE = { cold: ["-10 to Ballistic Skill, Agility and Dexterity", "-10 to every other Characteristic too"], heat: ["-10 to Intelligence and Willpower, and Fatigued", "-10 to every other Characteristic too, and Fatigued again"] };
async function exposed(a, kind) {
  const had = seaOf(a).bare, fails = (had?.kind === kind ? had.fails : 0) + 1;
  await keepSea(a, { bare: { kind, fails } });
  if (fails > 2) {
    const d = await roll(10), tb = Number(a.system?.characteristics?.t?.bonus) || 0, lost = Math.max(1, d.total - tb), w = numberIn(a.system?.status?.wounds) ?? 0, after = Math.max(0, w - lost);
    await post(`${who(a).name}, ${kind}: 1d10 less Toughness Bonus, armour ignored, at least 1 (Core p. 181)`, [d]);
    await a.update({ "system.status.wounds.value": after });
    if (w > 0 && !after && !a.hasCondition?.("prone")) await a.addCondition?.("prone");
    return `${lost} Wound${lost === 1 ? "" : "s"} from the ${kind}, ${after} left${after ? "" : ": 0 Wounds, Prone (Core p. 172)"}.`;
  }
  if (kind === "heat") await a.addCondition?.("fatigued");
  let on = false;
  try { if (typeof a.addSystemEffect === "function" && G().wfrp4e?.config?.systemEffects?.[EFFECT_OF[kind][fails - 1]]) { await a.addSystemEffect(EFFECT_OF[kind][fails - 1]); on = true; } } catch (e) { console.warn("Malus sail | exposure", e); }
  return `${BARE[kind][fails - 1]} (${on ? "on the sheet" : "count it by hand: the system had no such effect"}).`;
}
async function warmed(a) {
  const b = seaOf(a).bare;
  if (!b) return;
  for (const key of EFFECT_OF[b.kind]) { try { await a.removeSystemEffect?.(key); } catch {} }
  await keepSea(a, { bare: null });
}

// ---------------------------------------------------------------- the navigator's day
async function day(space, a, ctx) {
  const { boat, v } = voyage(a, space), now = nowOf(ctx), h = hourOf(now, v.clk);
  const light = h >= DAWN && h < DUSK;
  if (light && !a.close && v.how !== "oars") return shift(space, a, ctx, { toDusk: true });
  ready(boat, v, now);
  const lines = await catchUp(boat, v, now, ctx.season);
  await keep(boat, v);
  crew(boat, v, a, space, ctx);
  if (light && !a.close) { await keep(boat, v); return [...lines, 'At the oars the day goes by shifts of two hours: sail {op: "shift"}, as many as they row, then sail {op: "day", close: true} takes the bearings.'].join("\n"); }
  if (v.navDay === navDay(v) && !a.again) { throw refuse('today\'s bearings are taken: pass to dawn, then sail {op: "shift"} or {op: "day"}.'); }
  lines.push(...await dusk(boat, v, a));
  await keep(boat, v);
  drawSoon();
  return [...lines, `The night: pass ${passArgs(toDawn(now, v.clk))} with its rest word to dawn; the new day's weather is drawn with the next stretch.`].join("\n");
}
const toDawn = (t, k) => { const h = hourOf(t, k); return h < DAWN ? DAWN - h : 24 - h + DAWN; };
const navDay = (v) => dayNumber(Math.max(v.until, v.at) - DAWN * v.clk.sph, v.clk);   // a day at sea runs from dawn
// lighthouse: one in sight (Lore (Oceans)'s first digit); bell: a bell tower heard (+2 SL)
async function bearings(boat, v, { lighthouse = false, bell = false } = {}, why = "finding the course again") {
  if (!v.nav) return ["In sight of the coast nobody has to navigate."];
  const spec = { skill: "Navigation", difficulty: "challenging", modifier: lighthouse && v.nav.id ? E.oceanBonus(loreOf(actorOf(v.nav))) : 0, slBonus: bell ? 2 : 0, why };
  if (v.nav.id) return queue(boat, v, [{ who: v.nav.id, step: "nav", ...spec }]);
  const g = await ask(v.nav, spec, {}, v);
  return [g.state === "rolled" ? `${v.nav.name}, ${why}: ${resultText(g.result)}. ${await found(v, g.result)}` : `The Navigation test could not be given (${g.why}): no bearings.`];
}
async function found(v, r) {
  const dice = E.bearings(r.sl, v.slight).change ? await rolls(10, 2) : [];
  const n = E.navigate(v, { sl: r.sl, change: dice[0]?.total, side: dice[1]?.total, charts: v.charts });
  Object.assign(v, n.v);
  const said = L.navLine(n.key, n.change);
  if (dice.length) await post(`Course Change: ${said}`, dice, { secret: true, title: "The navigator" });
  return `Yours alone: ${said}. ${L.whereLine(v)}`;
}
// the day's end: getting used to the sea (a first voyage: a Challenging Test after each day), then the day's bearings
async function dusk(boat, v, a = {}) {
  v.navDay = navDay(v);
  const sick = v.aboard.map((id) => G().actors.get(id)).filter((x) => x && seaOf(x).sick === "first" && !v.after.some((y) => y.who === x.id && y.step === "cure"));
  return [...await queue(boat, v, sick.map((x) => ({ who: x.id, step: "cure", difficulty: "challenging", kind: "first", why: "a day at sea, getting used to it" }))),
    ...await bearings(boat, v, a, "the day's bearings")];
}

// ---------------------------------------------------------------- op sight: something lies ahead
async function sight(space, a, ctx) {
  const { boat, v } = voyage(a, space);
  if (v.sight && owedHere(boat).length) throw refuse("they are at one already: its test is owed.");
  const w = E.whirlpool(a.hazard);
  if (w) {
    v.whirl = E.whirlIn(a.hazard);
    await keep(boat, v);
    await clock(`${v.boat} from the centre`, w.path, w.path, space);
    return `${v.boat} is caught by ${w.name}: it pulls her ${w.m} a Round along a path of ${w.path}, and holds her within ${w.yards} yards. sail {op: "round"} is each Round: the tiller's Manoeuvre test, and she makes way only when it is passed. Tell them before the first.`;
  }
  const h = E.hazard(a.hazard);
  if (!h) throw refuse(`what lies ahead is ${E.HAZARD_WORDS}, or a whirlpool ("gentle rotation", "whirlpool", "powerful vortex", "maelstrom", "the Maelstrom"), not "${a.hazard ?? ""}". Another boat: op "ram" or "chase".`);
  if (a.lookout !== undefined) v.look = person(a.lookout, space, ctx);
  const at = E.nextLook(null, Number(a.at) > 0 ? Number(a.at) : Infinity);
  v.sight = { key: h.key, yards: at?.yards ?? 0, light: !!a.lighthouse, step: at ? "look" : "strike" };
  const lines = await lookOut(boat, v);
  await keep(boat, v);
  return lines.join("\n");
}
const lookout = (v) => v.look ?? (() => { const b = best(v.aboard.map((id) => G().actors.get(id)).filter((a) => a && a.id !== v.hand.id), "Perception"); return b ? who(b) : v.hand; })();
async function lookOut(boat, v) {
  const lines = [], h = E.hazard(v.sight.key);
  while (v.sight?.step === "look") {
    const x = E.LOOKOUT.find((y) => y.yards === v.sight.yards), p = lookout(v);
    // the why is on the player's own window: it never says what is there
    const g = await ask(p, { skill: "Perception", difficulty: x.spot, modifier: v.sight.light ? 20 : 0, why: "keeping watch ahead" }, { boat: boat.id, step: "look", yards: x.yards }, v);
    if (g.state === "owed") return [...lines, `${p.name} owes a Perception test, keeping watch ahead (${x.yards} yards off ${h.name}). Say nothing of what is there until it is rolled.`];
    lines.push(...looked(v, g.state === "rolled" ? g.result : { ok: false, sl: 0 }, g.state === "rolled" ? `${p.name}, keeping watch: ${resultText(g.result)}.` : `${p.name} cannot be asked (${g.why ?? "their player is not in the game"}).`));
  }
  if (v.sight?.step === "avoid") lines.push(...await steerClear(boat, v));
  else if (v.sight?.step === "strike") lines.push(...await strike(boat, v));
  return lines;
}
function looked(v, r, head) {
  const h = E.hazard(v.sight.key);
  if (r.ok) { v.sight.step = "avoid"; return [`${head} ${h.name[0].toUpperCase()}${h.name.slice(1)}, seen at ${v.sight.yards} yards.`]; }
  const next = E.nextLook(v.sight.yards);
  v.sight = next ? { ...v.sight, yards: next.yards } : { ...v.sight, step: "strike" };
  return [`${head} Nothing seen at that distance.`];
}
async function steerClear(boat, v) {
  const x = E.LOOKOUT.find((y) => y.yards === v.sight.yards);
  const g = await ask(v.hand, { ...handSpec(boat, v, { manoeuvre: true }), difficulty: x.avoid, why: "steering clear" }, { boat: boat.id, step: "avoid" }, v);
  if (g.state === "owed") return [`${v.hand.name} owes the Manoeuvre test to steer clear.`];
  if (g.state !== "rolled") return [`The Manoeuvre test could not be given (${g.why ?? "their player is not in the game"}).`, ...await strike(boat, v)];
  return steered(boat, v, g.result, `${v.hand.name}, steering clear: ${resultText(g.result)}.`);
}
async function steered(boat, v, r, head = "") {
  if (!r.ok) return [head, ...await strike(boat, v)].filter(Boolean);
  v.sight = null;
  return [`${head} She is past it.`.trim(), ...await bearings(boat, v)];
}
async function strike(boat, v) {
  const h = E.hazard(v.sight.key), hl = hullOf(boat, v.how, v);
  v.sight = null;
  const hit = E.collide({ from: { m: v.m || hl.m }, into: { rating: h.rating, m: h.m } }), lines = [`${v.boat} runs onto ${h.name}. ${await hurt(boat, hit.from.damage, { why: `ran onto ${h.name}` })}`];
  if (h.ground || h.snag) {
    const d = await roll(100), n = h.ground || h.snag, yes = d.total <= n;
    await post(`${v.boat}, ${h.ground ? "aground" : "snagged"} on ${n} or less`, [d]);
    if (yes && h.ground) { v.aground = true; lines.push(`She is hard aground (${d.total} on ${n}): to pull her free, a Strength test at ${-Math.round(hl.enc)} for her weight and her cargo's, everyone who can pulling; then sail {op: "hull", aground: false}.`); return lines; }
    if (yes) { v.snagged = true; lines.push(`It hangs on her (${d.total} on ${n}): an extended Average (+20) Strength test to ${E.FREE_SNAG.sl} SL gets it off, then sail {op: "hull", snagged: false}.`); }
    else lines.push(`${h.ground ? "She comes off it" : "It does not hold"} (${d.total} on ${n}).`);
  }
  return [...lines, ...await bearings(boat, v)];
}

// ---------------------------------------------------------------- op round: a Round in a whirlpool
async function round(space, a) {
  const { boat, v } = voyage(a, space);
  if (!v.whirl) throw refuse('nothing at sea goes by the Round now. A whirlpool starts with sail {op: "sight", hazard: "whirlpool"}; a chase goes on with {op: "chase"}.');
  if (owedHere(boat).length) throw refuse(`${v.hand.name} still owes this Round's Manoeuvre test.`);
  const w = E.whirlpool(v.whirl.key), centre = v.whirl.at <= 0, spec = handSpec(boat, v, { manoeuvre: true });
  const g = await ask(v.hand, { ...spec, slBonus: spec.slBonus + w.man, difficulty: centre ? w.escape.difficulty : "challenging", why: centre ? "breaking free of the centre" : "holding her out of it" }, { boat: boat.id, step: "whirl" }, v);
  if (g.state === "owed") return `${v.hand.name} owes this Round's Manoeuvre test${centre ? ` (at the centre: ${v.whirl.total} of ${w.escape.sl} SL so far)` : ""}.`;
  if (g.state !== "rolled") throw refuse(`the Manoeuvre test could not be given (${g.why ?? "their player is not in the game"}).`);
  const line = await whirled(boat, v, g.result, space);
  await keep(boat, v);
  return `${v.hand.name}: ${resultText(g.result)}. ${line}`;
}
async function whirled(boat, v, r, space) {
  const w = E.whirlpool(v.whirl.key), n = E.whirlRound(v.whirl, { ok: r.ok, sl: r.sl, m: hullOf(boat, v.how, v).m });
  const lines = [];
  if (n.end === "out") { v.whirl = null; await clock(`${v.boat} from the centre`, null, 0, space); lines.push(`Round ${n.s.round}: she breaks out of ${w.name}.`); }
  else {
    v.whirl = n.s;
    await clock(`${v.boat} from the centre`, n.s.at, w.path, space);
    lines.push(n.freed ? `Round ${n.s.round}: she tears loose from the centre, ${n.s.at} out along the path of ${w.path}.`
      : n.s.at > 0 ? `Round ${n.s.round}: she is ${n.s.at} from the centre.` : `Round ${n.s.round}: she is at the centre${n.s.total ? `, ${n.s.total} of ${w.escape.sl} SL towards breaking free` : ""}.`);
  }
  if (n.damage) lines.push(await hurt(boat, n.damage, { why: `the centre of ${w.name}` }));
  if (n.end === "out") lines.push(...await bearings(boat, v));
  return lines.join(" ");
}

// ---------------------------------------------------------------- two boats: a chase, a ramming (the space's DM Helper journal keeps them)
const journalOf = (space) => G().journal.getName(helperJournalName(space));
const jobs = (space) => ({ chase: null, ram: null, ...(journalOf(space)?.getFlag?.("world", JOBS) ?? {}) });
async function keepJob(space, key, job) {
  const j = journalOf(space);
  if (!j) throw refuse(`this table has no "${helperJournalName(space)}" journal.`);
  await j.setFlag("world", JOBS, { ...jobs(space), [key]: job });
}
// A side: a boat's name (at sea its voyage says who steers it and how), or {boat | name, tiller, how, move, skill}
function side(x, space, ctx, label) {
  const o = typeof x === "object" && x ? x : { boat: x }, name = o.boat ?? o.name;
  if (!name) throw refuse(`${label}: "<a boat>", or {name, move, tiller, skill} for one with no sheet.`);
  const boat = findBoat(name, space), v = voyageOf(boat), how = E.howOf(o.how) ?? v?.how ?? (boat && !hullOf(boat, "sail").base ? "oars" : "sail");
  const m = Number(o.move) > 0 ? Number(o.move) : boat ? hullOf(boat, how).m : 0;
  if (!(m > 0)) throw refuse(`${name} has no Move here: ${label}: {name: "${name}", move: 5, tiller, skill: 45}.`);
  const hand = o.tiller !== undefined ? person(typeof o.tiller === "object" ? o.tiller : { name: o.tiller, skill: o.skill }, space, ctx) : v?.hand ?? (Number(o.skill) > 0 ? { id: null, name: `${name}'s crew`, target: Number(o.skill) } : null);
  if (!hand) throw refuse(`who steers ${name}? ${label}: {boat: "${name}", tiller: "<name>"}, or skill: 45 for a crew with no sheet.`);
  if (away(hand)) throw refuse(`${hand.name}'s player is not in the game, and ${name}'s tests are theirs.`);
  return { name: boat?.name ?? String(name), boat: boat?.id ?? null, hand, how, m };
}
// the wind on a side's Move, when its boat is at sea and its heading known
function chaseSpeed(s) {
  const boat = s.boat ? G().actors.get(s.boat) : null, v = voyageOf(boat);
  if (!v) return s.m;
  const e = E.windEffect(v.weather.wind, E.windOn(v.heading, v.wind).rel, s.how);
  return e.becalmed && s.how === "sail" ? 0 : s.m * (1 + (e.tack || e.batten ? 0 : e.pct) / 100);
}
const steer = (s, space, manoeuvre = false) => {
  const boat = s.boat ? G().actors.get(s.boat) : null, v = voyageOf(boat) ?? anyVoyage(space);
  const as = { hand: s.hand, hands: voyageOf(boat)?.hands ?? [], how: s.how, weather: v?.weather ?? { rain: "none", sight: "clear", wind: "light", heat: "mild" }, snagged: false };
  return { v: as, spec: handSpec(boat, as, { manoeuvre }) };
};
const anyVoyage = (space) => { const b = boatsAtSea(space)[0]; return b ? voyageOf(b) : null; };

async function chase(space, a, ctx) {
  const now = jobs(space).chase;
  if (a.end !== undefined) {
    if (!now) throw refuse("no chase is on.");
    await endChase(space, now);
    return `The chase is over${typeof a.end === "string" ? `: ${a.end}` : ""}.`;
  }
  if (a.quarry === undefined && a.pursuer === undefined) {
    if (!now) throw refuse('a chase needs quarry, pursuer, distance (tens of yards) or yards, water: ' + E.WATER_WORDS + ', and reach, the distance at which either can touch the other.');
    return chaseGo(space, now);
  }
  if (now) throw refuse(`${now.p.name} is after ${now.q.name} already: sail {op: "chase"} is the next step, {op: "chase", end: "why"} ends it.`);
  const q = side(a.quarry, space, ctx, "quarry"), p = side(a.pursuer, space, ctx, "pursuer");
  const distance = Number(a.distance) > 0 ? Number(a.distance) : Math.round(Number(a.yards) / 10), water = E.waterOf(a.water ?? "open");
  if (!(distance > 0)) throw refuse("how far apart? distance in tens of yards, or yards.");
  if (!water) throw refuse(`water is ${E.WATER_WORDS}.`);
  const difficulty = a.difficulty ?? E.handling({ wind: anyVoyage(space)?.weather?.wind ?? "light", sight: anyVoyage(space)?.weather?.sight, seas: a.seas }).difficulty;
  const c = { ...E.chaseOn({ quarry: q.name, pursuer: p.name, distance, water, reach: a.reach ?? 10 }), q, p, difficulty, got: { q: null, p: null }, asked: false };
  await keepJob(space, "chase", c);
  await clock(clockOf(c), c.distance, c.water, space);
  return `${p.name} is after ${q.name}, ${c.distance * 10} yards behind. ${c.water * 10} yards and they are away. ${E.chaseTimes(c) > 1 ? `Each step is ten Rounds until they are ${c.reach * 10} yards apart` : "Each step is a Round"}.\n${await chaseGo(space, c)}`;
}
const clockOf = (c) => `${c.pursuer} after ${c.quarry}`;
async function endChase(space, c) { await keepJob(space, "chase", null); await clock(clockOf(c), null, 0, space); await TS()?.dropOwed?.({ asker: ASK, scope: "sea chase" }); }
async function chaseGo(space, c) {
  if (c.asked && TS()?.owed?.({ asker: ASK, scope: "sea chase", space }).length) throw refuse(`${L.and([c.got.q == null && c.q.hand.name, c.got.p == null && c.p.hand.name])} still owe${c.got.q == null && c.got.p == null ? "" : "s"} this step's Boat Handling test.`);
  const lines = [];
  c.got = { q: null, p: null };
  for (const k of ["q", "p"]) {
    const s = c[k], { v, spec } = steer(s, space);
    const g = await ask(s.hand, { ...spec, difficulty: c.difficulty, why: k === "q" ? "getting away" : "closing on them", scope: "sea chase" }, { step: "chase", side: k, space }, v);
    if (g.state === "rolled") { c.got[k] = g.result.sl; lines.push(`${s.hand.name} for ${s.name}: ${resultText(g.result)}.`); }
    else if (g.state === "owed") lines.push(`${s.hand.name} owes ${s.name}'s Boat Handling test.`);
    else throw refuse(`${s.name}'s test could not be given (${g.why ?? "their player is not in the game"}).`);
  }
  c.asked = c.got.q == null || c.got.p == null;
  if (!c.asked) lines.push(await chaseDone(space, c)); else await keepJob(space, "chase", c);
  return lines.join("\n");
}
async function chaseDone(space, c) {
  const r = E.chaseStep(c, { quarry: { m: chaseSpeed(c.q), sl: c.got.q }, pursuer: { m: chaseSpeed(c.p), sl: c.got.p } });
  const n = { ...c, distance: r.c.distance, rounds: r.c.rounds, got: { q: null, p: null }, asked: false };
  if (r.end) {
    await endChase(space, c);
    return r.end === "caught" ? `After ${r.c.rounds} Rounds: boats alongside. ${c.pursuer}'s side says what it does: board, ram (sail {op: "ram"}) or run past.` : `After ${r.c.rounds} Rounds ${c.quarry} is ${r.c.distance * 10} yards off and away.`;
  }
  await keepJob(space, "chase", n);
  await clock(clockOf(n), n.distance, n.water, space);
  return `After ${n.rounds} Rounds they are ${n.distance * 10} yards apart (${n.distance * 10 <= n.reach * 10 ? "each side can touch the other: every Round now has its shots and its tests" : `${n.water * 10} is away`}). sail {op: "chase"} is the next ${E.chaseTimes(n) > 1 ? "ten Rounds" : "Round"}.`;
}
// the countdown every player sees (Global Progress Clocks): value null takes it away
async function clock(name, value, max, space) {
  const db = globalThis.clockDatabase;
  if (!db?.values) return;
  const label = `${space === "sandbox" ? "Sandbox: " : ""}${name}`;
  try {
    const c = [...db.values()].find((x) => lc(x.name) === lc(label));
    if (value == null) { if (c) await db.delete(c.id); return; }
    if (c) await db.update({ id: c.id, value, max }); else await db.addClock({ name: label, value, max });
  } catch (e) { console.warn("Malus sail | clock", e); }
}

// One boat into another. where: the part of the struck boat; steer: what each tiller tries, by the players' own word
const WANT = (w) => ({ worse: "worse", harder: "worse", ram: "worse", softer: "softer", soften: "softer", less: "softer" })[lc(w)] ?? null;
async function ram(space, a, ctx) {
  if (jobs(space).ram && !a.by) throw refuse("the ramming's Manoeuvre tests are owed.");
  if (!a.by || !a.into) throw refuse('sail ram needs by and into (boats), where: "amidships" | "stern" | "bow", headOn or away when so, and steer: {by: "worse" | "softer", into: ...} for a tiller that tries to worsen or soften it.');
  const by = side(a.by, space, ctx, "by"), into = side(a.into, space, ctx, "into"), steers = [];
  for (const [k, s] of [["by", by], ["into", into]]) {
    if (a.steer?.[k] === undefined) continue;
    const want = WANT(a.steer[k]);
    if (!want) throw refuse('steer is "worse" or "softer".');
    steers.push({ k, want, sl: null, name: s.name });
  }
  const job = { by, into, struck: /mid/.test(lc(a.where)) ? "amidships" : /stern|behind/.test(lc(a.where)) ? "stern" : null, headOn: !!a.headOn, away: !!a.away, steers };
  const lines = [];
  for (const x of steers) {
    const s = job[x.k], { v, spec } = steer(s, space, true);
    const g = await ask(s.hand, { ...spec, difficulty: a.difficulty ?? "challenging", why: x.want === "worse" ? "to strike them harder" : "to soften the blow" }, { step: "ram", side: x.k, space }, v);
    if (g.state === "rolled") { x.sl = g.result.ok ? g.result.sl : 0; lines.push(`${s.hand.name} for ${s.name}: ${resultText(g.result)}.`); }
    else if (g.state === "owed") lines.push(`${s.hand.name} owes ${s.name}'s Manoeuvre test ${x.want === "worse" ? "to strike harder" : "to soften it"}.`);
    else throw refuse(`${s.name}'s test could not be given (${g.why ?? "their player is not in the game"}).`);
  }
  if (steers.some((x) => x.sl == null)) await keepJob(space, "ram", job); else lines.push(await crash(space, job));
  return lines.join("\n");
}
async function crash(space, job) {
  await keepJob(space, "ram", null);
  const at = (s) => { const b = s.boat ? G().actors.get(s.boat) : null, h = b ? hullOf(b, s.how) : null; return { m: s.m, t: h?.t ?? 0, w: h?.w ?? 0 }; };
  const r = E.collide({ from: at(job.by), into: at(job.into), headOn: job.headOn, struck: job.struck, away: job.away, steer: job.steers.map((x) => ({ want: x.want, sl: x.sl })) });
  const lines = [`${job.by.name} runs into ${job.into.name}${job.headOn ? ", head on" : job.struck ? `, ${job.struck === "stern" ? "at the stern" : "amidships"}` : ""}.`];
  for (const [s, hit] of [[job.into, r.into], [job.by, r.from]]) {
    const b = s.boat ? G().actors.get(s.boat) : null;
    lines.push(b ? await hurt(b, hit.damage, { ap: hit.ap, why: "a collision" }) : `${s.name}, which has no sheet, takes ${hit.damage} Damage in the Hull${hit.ap ? ` (${hit.ap} Armour Points at the stern)` : ""}.`);
  }
  return lines.join(" ");
}

// ---------------------------------------------------------------- op hull: what the DM sets by hand; op in: the voyage's end
async function hullOp(space, a) {
  const { boat, v } = voyage(a, space), did = [];
  for (const k of ["aground", "snagged"]) if (a[k] !== undefined) { v[k] = !!a[k]; did.push(`${v[k] ? "" : "no longer "}${k}`); }
  if (a.foul !== undefined) { const f = E.fouling(a.foul); await boat.update({ [`flags.world.${FOUL}`]: f.level }); did.push(f.level ? `Fouled, level ${f.level}` : "scraped clean"); }
  if (!did.length) throw refuse("sail hull sets aground: false, snagged: false or foul: 0 to 5.");
  await keep(boat, v);
  return `${v.boat} is ${L.and(did)}.`;
}
async function comeIn(space, a) {
  const { boat, v } = voyage(a, space);
  if (v.left > 0 && !a.at) throw refuse(`${v.to} is still ${L.miles(v.left)} off, by the truth of it. If they put in somewhere else: sail {op: "in", at: "<where>"}.`);
  for (const e of owedHere(boat)) await TS().dropOwed({ id: e.id });
  for (const id of v.aboard) { const x = G().actors.get(id); if (x) { await warmed(x); if (seaOf(x).sick) { await sickness(x, false); await keepSea(x, { sick: null }); } } }   // ashore it passes
  await boat.update({ [`flags.world.-=${FLAG}`]: null });
  const where = a.at ?? v.to;
  let left = "";
  try { left = (await globalThis.MalusBoat?.leave?.(boat, where)) ?? ""; } catch (e) { console.warn("Malus sail | the boat left", e); }
  drawSoon();
  return `${v.boat} is in at ${where} after ${v.day} day${v.day === 1 ? "" : "s"} and ${L.miles(v.made)}. ${left || `She waits at the quay: put it on ${where}'s card.`} The next voyage starts with sail {op: "out"}.`;
}

// ---------------------------------------------------------------- the DM Helper's "sail"
const OPS = { out, shift, day, sight, round, ram, chase, hull: hullOp, in: comeIn };
// ctx, from the DM Helper: {now, S, sph, off, season, pcs}
export function act(space, a = {}, ctx = {}) {
  const op = lc(a.op) || "status";
  return inTurn(async () => {
    try {
      if (op === "status") return line(space) || "Nobody of this table is at sea.";
      if (!Object.hasOwn(OPS, op)) return `Refused: sail has no op "${a.op}". It has out, shift, day, sight, round, ram, chase, hull, in and status.`;
      return await OPS[op](space, a, ctx);
    } catch (e) {
      if (e?.refused) return `Refused: ${e.message}`;
      console.error("Malus sail |", op, e);
      return `sail ${op} failed (${String(e?.message ?? e).slice(0, 160)}): go on by hand (procedures/sea-voyage.md).`;
    }
  });
}
// What a rolled test belongs to. The DM's macro runs in the hidden Claude login and the test lands here, so a quick player
// can roll before that login has given everyone else theirs and kept its record: read() is asked again for a few seconds.
async function recordFor(read, has) {
  const end = Date.now() + TEST.wait;
  for (;;) {
    const x = read();
    if ((x && has(x)) || Date.now() >= end) return x ? JSON.parse(JSON.stringify(x)) : null;
    await new Promise((r) => setTimeout(r, 250));
  }
}
const ASKED_BY = { sight: ["look", "avoid"], whirl: ["whirl"], st: ["batten", "tack", "push", "handle"] };
const asksFor = (v, d) => ASKED_BY.st.includes(d.step) ? v.st?.todo[0] === d.step : ASKED_BY.sight.includes(d.step) ? v.sight?.step === d.step
  : ASKED_BY.whirl.includes(d.step) ? !!v.whirl : v.after.some((y) => y.who === d.who && y.step === d.step);
// a test of this file's was rolled in a player's window (the table GM's window; what comes back rides on the DM's line)
async function rolled({ entry, actor, result }) {
  const d = entry.data ?? {}, sp = d.space ?? entry.space;
  if (d.step === "chase") {
    const c = await recordFor(() => jobs(sp).chase, (x) => x.asked);
    if (!c) return "The chase is over: it changes nothing.";
    c.got[d.side] = result.sl;
    if (c.got.q == null || c.got.p == null) { await keepJob(sp, "chase", c); return `${c[c.got.q == null ? "q" : "p"].hand.name}'s test is still to come.`; }
    return chaseDone(sp, c);
  }
  if (d.step === "ram") {
    const j = await recordFor(() => jobs(sp).ram, (x) => x.steers.some((y) => y.k === d.side));
    if (!j) return "";
    j.steers.find((x) => x.k === d.side).sl = result.ok ? result.sl : 0;
    if (j.steers.some((x) => x.sl == null)) { await keepJob(sp, "ram", j); return "The other tiller's test is still to come."; }
    return crash(sp, j);
  }
  const boat = G().actors.get(d.boat), v = await recordFor(() => voyageOf(boat), (x) => asksFor(x, d));
  if (!v) return "That voyage is over: it changes nothing.";
  let lines = [];
  if (["batten", "tack", "push", "handle"].includes(d.step)) {
    if (v.st?.todo[0] !== d.step) return "That stretch was given up: it changes nothing.";
    lines = [...await took(boat, v, d.step, result), ...await goOn(boat, v)];
  } else if (["tired", "bare", "sick", "cure", "nav"].includes(d.step)) {
    const x = v.after.find((y) => y.who === d.who && y.step === d.step);
    if (!x) return "";
    v.after = v.after.filter((y) => y !== x);
    lines = [await bore(v, actor, x, result), ...await nextFor(boat, v, d.who)];
  } else if (d.step === "look") { if (v.sight) { lines = looked(v, result, ""); lines.push(...await lookOut(boat, v)); } }
  else if (d.step === "avoid") { if (v.sight) lines = await steered(boat, v, result); }
  else if (d.step === "whirl") { if (v.whirl) lines = [await whirled(boat, v, result, sp)]; }
  await keep(boat, v);
  drawSoon();
  return lines.map((x) => x.trim()).filter(Boolean).join(" ");
}

// ---------------------------------------------------------------- what others read
// the voyage in one line for the DM (her prompt, watch.js; the DM Helper's status); "" with nobody at sea
export function line(space) {
  const now = nowOf(), out = boatsAtSea(space).map((b) => { const v = voyageOf(b); return L.statusLine(v, { hand: v.hand?.name, clock: clockText(now, v.clk) }); });
  const c = jobs(space).chase;
  if (c) out.push(`At sea, a chase: ${c.p.name} ${c.distance * 10} yards behind ${c.q.name}, ${c.water * 10} is away; sail {op: "chase"} is the next step.`);
  return out.join("\n");
}
const under = (a) => { for (const b of a ? boatsAtSea(spaceOf(a)) : []) { const v = voyageOf(b); if (v.aboard.includes(a.id)) return { boat: b, v }; } return null; };
// panel.js, setting up any test: rain, fog and the sea's own lore on one made on deck -> the test's context
const yardsTo = (a) => {
  try {
    const t = [...(G().user?.targets ?? [])][0], me = a.getActiveTokens?.()[0], c = globalThis.canvas;
    if (!t || !me) return Infinity;
    return Math.hypot(t.center.x - me.center.x, t.center.y - me.center.y) / c.grid.size * c.grid.distance;
  } catch { return Infinity; }
};
export function onDeck(actor, kind, name, context = {}, { item = null, owed = false, notes = "" } = {}) {
  const s = under(actor);
  if (!s) return context;
  const { v } = s, gun = kind === "weapon", shot = gun && (item?.system?.attackType === "ranged" || item?.isRanged === true);
  const skill = gun ? (shot ? `Ranged (${item?.system?.weaponGroup?.value ?? "any"})` : "Melee") : String(name ?? "");
  const yards = gun ? yardsTo(actor) : owed && v.sight?.step === "look" ? v.sight.yards : Infinity;
  const work = !owed && kind === "skill" && /^(?:sail|row)\b/i.test(skill) && !/skycraft/i.test(skill) ? E.oceanBonus(loreOf(actor)) : 0;   // our own tests carry it already
  const modifier = E.rainOn(skill, v.weather.rain) + work, sl = E.fogOn(skill, v.weather.sight, { yards, sight: !/\b(?:hear|listen|by ear)/i.test(notes) });
  if (!modifier && !sl) return context;
  const f = context.fields ?? {};
  return { ...context, fields: { ...f, modifier: (Number(f.modifier) || 0) + modifier, ...(sl ? { slBonus: (Number(f.slBonus) || 0) + sl } : {}) } };
}

// ---------------------------------------------------------------- the players' panel: "At sea", and Push it
export function cardFor(pc) {
  const s = under(pc);
  return s ? { boat: s.boat.id, ...L.card(s.v, { clock: clockText(nowOf(), s.v.clk), hand: s.v.hand?.name, mine: s.v.hand?.id === pc.id && !s.v.st }) } : null;
}
let drawTimer = null, saidHere = "";
const drawSoon = () => { if (drawTimer) return; drawTimer = setTimeout(() => { drawTimer = null; try { draw(); } catch (e) { console.warn("Malus sail | panel", e); } }, 250); };
function draw() {
  const host = globalThis.document?.getElementById?.("malus-dm");
  if (!host) return;
  let row = host.querySelector(".mdm-sea");
  const pc = currentPC(), c = pc ? cardFor(pc) : null;
  if (!c) { if (row) row.hidden = true; return; }
  if (!row) {
    row = globalThis.document.createElement("div");
    row.className = "mdm-sea";
    const input = host.querySelector(".mdm-input");
    if (input) input.before(row); else host.appendChild(row);
    row.addEventListener("click", (ev) => { const b = ev.target.closest?.("button[data-sea-push]"); if (b) press(currentPC(), Number(b.dataset.seaPush)); });
  }
  const test = (n) => `${E.pushTest(c.push.how, n) === "vhard" ? "Very Hard (-30)" : "Hard (-20)"} ${c.push.how === "oars" ? "Row" : "Sail"}`;
  const push = c.push ? `<div>${c.push.choices.map((n) => `<button data-sea-push="${c.push.on === n ? 0 : n}"${c.push.on === n ? ' class="on"' : ""} title="+${n} Move for the next stretch on a ${test(n)} test; the Endurance test after it is harder">${c.push.on === n ? "Pushing it" : "Push it"} +${n}</button>`).join("")}</div>` : "";
  const html = `<b>At sea: ${esc(c.title)}</b>${c.lines.map((x) => `<div>${esc(x)}</div>`).join("")}${push}${saidHere ? `<i>${esc(saidHere)}</i>` : ""}`;
  if (row.innerHTML !== html) row.innerHTML = html;
  row.hidden = false;
}
// Push it, by the player whose PC has the tiller or the oars; n: 0 takes it back
export function press(pc, n) {
  const c = pc ? cardFor(pc) : null;
  if (!c?.push || (n && !c.push.choices.includes(n))) return "That is not yours to press now.";
  const m = { op: "push", pc: pc.id, boat: c.boat, n, user: G().user.id };
  if (tableGM()) onAsk(m); else G().socket?.emit?.(SOCKET, { sailAsk: m });
  saidHere = n ? `You push her for the next stretch.` : "You let her run as she will.";
  drawSoon();
  return saidHere;
}
async function onAsk(m) {
  if (!tableGM() || m?.op !== "push") return;
  const u = G().users.get(m.user), pc = G().actors.get(m.pc), boat = G().actors.get(m.boat), v = voyageOf(boat), n = Number(m.n) || 0;
  if (!u || !pc || !v || v.hand?.id !== pc.id || (n && !E.pushTest(v.how, n))) return;
  if (!(u.isGM ? gmPC()?.id === pc.id || isSandboxActor(pc) : pc.testUserPermission?.(u, "OWNER") || playersOf(pc).some((x) => x.id === u.id))) return;
  await inTurn(() => boat.update({ [`flags.world.${FLAG}.push`]: n, [`flags.world.${FLAG}.pushBy`]: n ? first(pc.name) : "" }));
  say(n ? `${first(pc.name)} pushes ${v.boat} for speed (+${n} Move if the test is passed): the next sail {op: "shift"} or {op: "day"} asks for it.` : `${first(pc.name)} no longer pushes ${v.boat}.`, spaceOf(boat));
}

const CSS = `
#malus-dm .mdm-sea { padding: 3px 8px; font-size: 12px; line-height: 1.35; border-top: 1px solid rgba(255,255,255,.12); }
#malus-dm .mdm-sea button { width: auto; padding: 1px 8px; margin: 2px 4px 2px 0; font-size: 12px; line-height: 18px; }
#malus-dm .mdm-sea button.on { outline: 1px solid #d8b35a; }`;
export function initSail() {
  if (globalThis.MalusSail) return globalThis.MalusSail;
  const H = globalThis.Hooks, d = globalThis.document;
  if (d) { const st = d.createElement("style"); st.textContent = CSS; d.head.appendChild(st); }
  for (const h of ["updateActor", "updateWorldTime", "canvasReady"]) H?.on?.(h, drawSoon);
  G().socket?.on?.(SOCKET, (m) => {
    if (m?.sailAsk) onAsk(m.sailAsk).catch((e) => console.warn("Malus sail | push", e));
    if (m?.sailDice && tableGM() && G().users.get(m.sailDice.from)?.isGM) TEST.dice = [...(m.sailDice.dice ?? [])].map(Number);
  });
  try { TS()?.onResult?.(ASK, (x) => inTurn(() => rolled(x))); } catch (e) { console.warn("Malus sail | test handler", e); }
  globalThis.MalusSail = { build: E.BUILD, act, line, onDeck, cardFor, press, hullOf, test: TEST };
  setTimeout(drawSoon, 3000);
  console.log(`Malus DM | sailing ready (${E.BUILD})`);
  return globalThis.MalusSail;
}
