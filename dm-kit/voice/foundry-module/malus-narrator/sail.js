// Malus Narrator: small boats at sea, in Foundry (sailing #132, Build 1; brief project-files/briefs/sailing.md). The rules
// are sail-engine.js's and the words sail-lines.js's (both pure, tested); these files are their hands. The map of the parts:
//   sail.js        the voyage: setting out, a stretch of sailing, a day, the hands and the sea, bearings, what lies ahead, a
//                  whirlpool, coming in; the DM Helper's command, the rolled tests, the players' panel
//   sail-boats.js  two boats: a chase, a ramming, a boarding, and what a sea fight's Rounds do to them
//   boat-sea.js    a small boat of this sea on a battle map (boat.js asks it): her yards by the wind, what lies in her way
//   sail-table.js  what the parts share: a boat's sheet, the people, dice, a test asked for, the record, the countdown
//   ship.js        big ships with a crew, and their own parts (Build 2): a crew stands where the hand, the lookout and the
//                  navigator stand here (CREW in sail-table.js)
// How it runs:
//   - the DM Helper's "sail" action (act): out, shift, day, sight, round, ram, chase, board, hull, in. Each answers one short text
//     for the DM: what happened, whose tests are owed, how long to pass.
//   - the voyage's record on the boat's sheet (flags.world.malusVoyage). It goes by the game clock: the wind's checks at
//     dawn, midday, dusk and midnight and each dawn's weather are drawn when the next stretch starts (catchUp).
//   - every test goes through the test engine (tests.js, asker "sail"): a PC's is owed in their player's window, anyone
//     else's is rolled in the open, the boat's own too. What only the DM may know (an NPC navigator's roll, what Course
//     Change did) is rolled to the hidden Claude login alone. A stretch waits where a test is owed and goes on when it is
//     rolled (rolled, the table GM's window).
//   - the players' "At sea" card on the panel, with "Push it" for whoever has the tiller or the oars, and the weather on
//     any test made on deck (onDeck, asked by panel.js's set-up of every test).
// Rule Zero: who steers, rows, navigates, keeps watch and pushes is the players' word; code never rolls or picks for a PC.
// On a map: a boat's token, its people and its damage are aboard.js's and boat.js's (driven vehicles #131); where boat.js is
// not there yet, a collision's Wounds are taken off the boat's sheet here.
// Campaign-neutral: no scene, actor or place name here. Tests: tools/test/sail-foundry.test.mjs; PC step: dm-kit/build-test/sailing/.
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { press as toTable, onPress } from "./table.js";   // a press reaches the table's window (#135)
import * as E from "./sail-engine.js";
import * as L from "./sail-lines.js";
import { isPC } from "./party.js";
import { currentPC } from "./panel.js";
import { ASK, CREW, DAWN, DUSK, FLAG, FOUL, G, SOCKET, TEST, TS, actorOf, ask, away, best, boatTest, boatsAtSea, countdown, esc, findBoat, first, handSpec, hullOf, hurt, inTurn, keep, keepSea, lc, list,
  goesBy, hullState, loreOf, noSail, noWay, numberIn, owedHere, owes, person, plays, post, recordFor, refuse, resultText, roll, rolls, say, seaOf, skillOf, spaceOf, tableGM, took, total, trained, voyage, voyageOf, who, whyNot } from "./sail-table.js";
import { alongside, board, chase, chaseLine, chaseRolled, fightRounds, partFrom, passRounds, ram, ramRolled } from "./sail-boats.js";
import { initShip, shipOps } from "./ship.js";

// ---------------------------------------------------------------- the clock
const hourOf = (t, k) => ((((t - k.off) % k.S) + k.S) % k.S) / k.sph;
const dayNumber = (t, k) => Math.floor((t - k.off) / k.S);
const clockText = (t, k) => { const h = hourOf(t, k); return `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`; };
const nowOf = (ctx) => Number(ctx?.now ?? G().time?.worldTime) || 0;

// ---------------------------------------------------------------- the weather and the wind, as they fall due
// log: a run of days (ship-days.js) puts what is drawn on one card of its own
async function newWeather(v, season, { start = false, log = null } = {}) {
  const [rain, heat, sight, wind, from] = (await rolls(10, 5));
  const w = E.weatherOf({ rain: rain.total, heat: heat.total, sight: sight.total, wind: wind.total }, { season, warm: v.warm });
  v.weather = start || !v.weather ? w : { ...w, wind: v.weather.wind };   // the wind's strength then changes by its own four checks a day
  v.wind = E.windFrom(from.total, v.prevailing);
  const line = L.weatherLine(v, { first: start });
  await drawn(line.replace(" (code counts it)", ""), start ? [rain, heat, sight, wind, from] : [rain, heat, sight, from], "The weather at sea", log);
  return line;
}
const drawn = (text, dice, title, log) => (log ? log.push({ text, dice }) : post(text, dice, { title }));
// everything the clock has passed since the last look -> the lines for the DM (with a log: only what is no weather)
const WATCH = { 0: "midnight", [DAWN]: "dawn", 12: "midday", [DUSK]: "dusk" };
export async function catchUp(boat, v, now, season, log = null) {
  const k = v.clk, out = [], from = Math.max(v.at, now - 10 * k.S);   // a leap of the calendar: only the last ten days are drawn
  let dawned = false;
  for (let n = Math.floor((from - k.off) / (6 * k.sph)) + 1; n * 6 * k.sph + k.off <= now; n++) {
    const at = n * 6 * k.sph + k.off, h = Math.round(hourOf(at, k)), was = v.weather.wind;
    const d = await roll(10), up = d.total === 1 ? await roll(10) : null;   // stronger on 1 to 5, else weaker
    v.weather.wind = E.windChange(was, d.total, (up?.total ?? 0) <= 5);
    if (h === DAWN) {
      Object.assign(v, { day: v.day + 1, worked: 0, out: 0, pushed: false });
      dawned = true;
      await newWeather(v, season, { log });
      out.push(...await week(boat, v, at));
    }
    if (was !== v.weather.wind) {
      const said = `The wind at ${WATCH[h]}: ${E.WIND_NAME[was]} becomes ${E.WIND_NAME[v.weather.wind]}.`;
      await drawn(said, up ? [d, up] : [d], "The wind", log);
      if (!log) out.push(said);
    }
  }
  v.at = now;
  if (!E.isRough(v.weather.wind)) v.rough = [];
  return dawned && !log ? [L.weatherLine(v), ...out] : out;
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
  const how = a.how ? E.howOf(a.how) : goesBy(boat);
  if (!how) throw refuse(`how is one of ${L.and(E.HOW)}, not "${a.how}".`);
  if (!hullOf(boat, how).base) throw refuse(noWay(boat, how));
  if (hullOf(boat, how).unfit) throw refuse(`${boat.name} carries more than half again what she can: she is not seaworthy (Sea of Claws). Something must come off.`);
  const aboard = a.aboard ? list(a.aboard).map((n) => person(n, space, ctx)) : (ctx.pcs ?? []).map(who);
  const v = E.setOut({ boat: boat.name, to: a.to, miles, heading: a.heading, how, prevailing: a.prevailing, warm: a.warm });
  Object.assign(v, { clk: { S: ctx.S, sph: ctx.sph, off: ctx.off }, began: nowOf(ctx), at: nowOf(ctx), until: nowOf(ctx), fed: nowOf(ctx), charts: a.charts !== false, coast: !!a.coast,
    hand: null, hands: [], nav: null, look: null, aboard: [], push: 0, worked: 0, out: 0, pushed: false, battened: false, anchored: false, aground: false, snagged: false,
    weeks: 0, navDay: null, first: [], rough: [], st: null, run: null, after: [], sight: null, whirl: null, strait: null, m: null, last: null, weather: null });
  crew(boat, v, a, space, ctx, a.aboard || !CREW.hand?.(boat) ? aboard : null);   // of a big ship: those signed on, and whoever is named
  const w = await newWeather(v, ctx.season, { start: true });
  await keep(boat, v);
  const need = hullOf(boat, how).crew, have = 1 + v.hands.length;
  drawSoon();
  if (v.hand.crew) return [`${boat.name} puts out for ${v.to}, ${L.miles(v.miles)} to the ${v.heading}, sailed by her crew${v.coast ? ", the coast in sight" : ""}.`, w, ...await CREW.out(boat, ctx)].join("\n");
  return [`${boat.name} puts out for ${v.to}, ${L.miles(v.miles)} to the ${v.heading}, ${v.how === "oars" ? "rowed" : "sailed"} by ${L.and([v.hand, ...v.hands].map((p) => p.name))}${v.nav ? `, ${v.nav.name} navigating` : v.coast ? ", the coast in sight" : ""}.`,
    w, ...(need && have < need ? [`Her book Move needs ${need} hands and she has ${have}: what that costs her is your ruling.`] : []),
    `Next: sail {op: "shift"} for ${v.how === "oars" ? "two hours at the oars" : "up to eight hours under sail"}, or {op: "day"} for the rest of the daylight in one. Ask the players if they push it, never decide it.`].join("\n");
}
// who works the boat: the DM's words on out or on any later stretch
function crew(boat, v, a, space, ctx, aboard = null) {
  const hands = CREW.hand?.(boat);
  if (hands) return crewed(boat, v, a, hands, aboard);
  if (v.hand?.crew) Object.assign(v, { hand: null, nav: null, look: null });   // her crew was paid off
  smallCrew(boat, v, a, space, ctx, aboard);
}
// a big ship: her crew has the tiller, the charts and the watch, by the jobs of ship.js
function crewed(boat, v, a, hands, aboard) {
  if (a.how !== undefined) setHow(boat, v, a.how);
  if (a.coast !== undefined) v.coast = !!a.coast;
  Object.assign(v, { hand: hands, look: hands, nav: v.coast ? null : hands, hands: [], aboard: [...new Set([...(aboard ?? []).map((p) => p.id), ...hands.people])].filter(Boolean) });
}
// another way of going (sails, oars) -> was it another
function setHow(boat, v, word) {
  const how = E.howOf(word);
  if (!how) throw refuse(`how is one of ${L.and(E.HOW)}, not "${word}".`);
  if (how === v.how) return false;
  if (!hullOf(boat, how).base) throw refuse(noWay(boat, how));
  Object.assign(v, { how, worked: 0, pushed: false, push: 0 });
  return true;
}
function smallCrew(boat, v, a, space, ctx, aboard) {
  const before = v.hand?.id ?? v.hand?.name ?? null;
  if (a.how !== undefined && setHow(boat, v, a.how) && a.tiller === undefined && a.rowers === undefined) throw refuse(`who ${v.how === "oars" ? 'rows? rowers: ["<name>", ...]' : 'takes the tiller? tiller: "<name>"'}.`);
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
  if (noSail(v.hand, v.how)) {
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
// ---------------------------------------------------------------- op shift: a stretch of sailing; op day: one after another to dusk
// The DM's words for a stretch stand for the whole of a day sailed in one (v.run: those words, when it began, its season).
async function shift(space, a, ctx, { toDusk = false } = {}) {
  const { boat, v } = voyage(a, space), now = nowOf(ctx);
  await ready(boat, v, now);
  const lines = await catchUp(boat, v, now, ctx.season);
  if (CREW.hand?.(boat)) lines.push(...await CREW.days(boat, v, now, ctx));
  await keep(boat, v);   // the weather that was drawn stands, whatever is refused below
  crew(boat, v, a, space, ctx);
  steer(v, a);
  if (a.push !== undefined) v.push = Number(a.push === true ? 1 : a.push) || 0;
  if (v.push && !E.pushTest(v.how, v.push)) throw refuse(`${v.boat} cannot be pushed ${v.push} ${v.how === "sail" ? "under sail: 1 is all the wind gives" : "that way"}.`);
  if (a.strait && !E.strait(a.strait)) throw refuse("strait is weak, average or dire.");
  const words = { seas: a.seas ?? null, strait: a.strait ? lc(a.strait) : null, current: a.current ? E.wayOf(a.current) : null, anchor: !!a.anchor, night: !!a.night, hours: Number(a.hours) > 0 ? Number(a.hours) : null };
  // a push the DM names with the day is for each of its stretches; one from the hand's own button is for the next alone
  if (toDusk) v.run = { ...words, push: a.push === undefined ? 0 : v.push, lighthouse: !!a.lighthouse, bell: !!a.bell, start: now, season: ctx.season ?? null };
  lines.push(...newStretch(boat, v, now, words));
  lines.push(...await sailStretch(boat, v), ...await sailDay(boat, v));
  await keep(boat, v);
  drawSoon();
  return lines.join("\n");
}
function steer(v, a) {
  if (a.heading !== undefined && !E.wayOf(a.heading)) throw refuse("heading is north, east, south or west.");
  if (a.heading !== undefined || a.to !== undefined || a.miles !== undefined) Object.assign(v, E.newCourse(v, a));
}
// nobody owes a test of what came before; anything still waiting behind a test the DM dropped goes with it
async function nothingOwed(boat, v) {
  const names = [...new Set(owedHere(boat).map((e) => first(e.name)))];
  if (names.length) throw refuse(`${L.and(names)} still owe${names.length === 1 ? "s" : ""} a test of the last stretch (the gold button): it comes first.`);
  await CREW.shed?.(boat);
  Object.assign(v, { st: null, run: null, days: null, bearing: false, after: [], sight: null });
}
async function ready(boat, v, now) {
  if (hullState(boat).sunk) throw refuse(`${v.boat} has gone down: sail {op: "in", boat: "${boat.name}"} ends her voyage.`);
  if (v.aground || hullState(boat).aground) throw refuse(`${v.boat} is aground: pull her free first (Strength, ${-Math.round(hullOf(boat, v.how).enc)} for the weight of her and her cargo, anyone may pull), then sail {op: "hull", aground: false}.`);
  if (v.whirl) throw refuse(`${v.boat} is in ${E.whirlpool(v.whirl.key).name}: sail {op: "round"} until she is out.`);
  await nothingOwed(boat, v);
  if (now < v.until - 60) throw refuse(`The last stretch's hours have not passed: pass ${passArgs((v.until - now) / v.clk.sph)} first, then sail on.`);
}
export const passArgs = (h) => { const m = Math.round(h * 60); return `{${[Math.floor(m / 60) ? `hours: ${Math.floor(m / 60)}` : "", m % 60 ? `minutes: ${m % 60}` : ""].filter(Boolean).join(", ")}}`; };
const passLine = (v, from) => `Now pass ${passArgs((v.until - from) / v.clk.sph)}: the clock, the light, food and water go with it.`;
const lightLeft = (t, k) => { const h = hourOf(t, k); return h >= DAWN && DUSK - h > 0.01 ? DUSK - h : 0; };
// One stretch from the time given, by the wind as it stands then: a shift at the tiller or the oars, or an hour where the
// seas ask for a test every hour -> lines; throws why she cannot sail it
function newStretch(boat, v, start, o) {
  const on = E.windOn(v.heading, v.wind), eff = E.windEffect(v.weather.wind, on.rel, v.how), hd = E.handling({ wind: v.weather.wind, sight: v.weather.sight, seas: o.seas });
  if (hd.error) throw refuse(`${hd.error}.`);
  const light = lightLeft(start, v.clk), adrift = eff.becalmed || eff.batten;
  if (!o.night && !light) throw refuse(`It is ${clockText(start, v.clk)}: a small boat lies to until dawn. sail {op: "day"} takes the bearings, pass to dawn, or say night: true when they sail on through the dark.`);
  let hours = o.hours ?? (hd.every === "shift" || adrift ? E.shiftHours(v.how) : 1);
  if (!o.night) hours = Math.min(hours, light);
  hours = Math.max(0.5, Math.round(hours * 2) / 2);
  const h = hullOf(boat, v.how, v);
  if (h.unfit) throw refuse(`${v.boat} carries more than half again what she can: she is not seaworthy. Something must go over the side.`);
  if (!h.base && !adrift && !o.strait) throw refuse(noWay(boat, v.how));   // her mast went by the board: wind and current still take her
  const todo = eff.becalmed ? [] : eff.batten ? (v.battened ? [] : ["batten"]) : [...(eff.tack ? ["tack"] : []), ...(v.push ? ["push"] : []), "handle"];
  if (todo.length && away(v.hand)) throw refuse(`${v.hand.name}'s player is not in the game, and the test is theirs: ask who else takes ${v.how === "oars" ? "the oars" : "the tiller"}.`);
  if (!eff.batten) v.battened = false;
  Object.assign(v, { anchored: o.anchor && eff.batten, strait: o.strait });
  v.st = { start, hours, m: h.m, base: h.base, rel: on.rel, side: on.side, difficulty: hd.difficulty, current: o.current, todo, tack: null, push: null, sl: 0 };
  if (adrift || hd.every === "shift" || (v.run && v.run.start !== start)) return [];
  return [`${hd.seas === "gale" ? "A gale calls" : "These waters call"} for a test every ${hd.every === "round" ? "Round" : "hour"}: each one here stands for ${L.hoursText(hours)}${o.hours ? "" : " (hours: N lets it stand for longer, your ruling)"}.`];
}
const WHY = { batten: "getting the sails down in time", tack: "tacking across the wind", push: "pushing for speed", handle: "handling the boat" };
// asks for what the stretch still needs, in order; waits where a player rolls -> lines
async function sailStretch(boat, v) {
  const lines = [];
  while (v.st?.todo.length) {
    const step = v.st.todo[0], push = step === "push";
    const spec = { ...handSpec(boat, v, { push }), difficulty: push ? E.pushTest(v.how, v.push) : step === "handle" ? v.st.difficulty : "challenging", why: WHY[step], turn: true };
    const g = await ask(v.hand, spec, { boat: boat.id, step }, v);
    if (g.state === "owed") { lines.push(`${owes(v.hand, g, WHY[step])}. The stretch goes on when it is rolled.`); return lines; }
    if (g.state !== "rolled") {
      v.st = null;
      lines.push(`${v.hand.name}'s test could not be given (${whyNot(g)}): the stretch is not sailed.`, ...stopDay(v));
      return lines;
    }
    lines.push(took(v.hand, WHY[step], g.result), ...await stretchTestDone(boat, v, step, g.result));
  }
  if (v.st) lines.push(...await stretchDone(boat, v));
  return lines;
}
async function stretchTestDone(boat, v, step, r) {
  v.st.todo = v.st.todo.slice(1);
  if (step === "handle") v.st.sl = r.sl;
  if (step === "tack") v.st.tack = r.ok;
  if (step === "push") { v.st.push = r.ok ? v.push : 0; v.pushed = true; }
  if (step !== "batten") return [];
  v.battened = true;
  return sailsDown(boat, r.ok);
}
export async function sailsDown(boat, ok) {
  if (ok) return ["The sails are down in time."];
  if (globalThis.MalusBoat?.critical) return [String(await globalThis.MalusBoat.critical(boat, { loc: "rigging", why: "the sails were not down in time" }))];
  return ['The sails are caught by the wind: a Critical Hit to them now, `table {name: "Critical Hits - Rigging"}`, and apply it.'];
}
// every test is in: how far, where she is now, what it cost her and her hands
async function stretchDone(boat, v) {
  const st = v.st, cur = E.strait(v.strait), believed = v.think.left, lines = [];
  const leg = E.leg({ m: st.m, how: v.how, wind: v.weather.wind, rel: st.rel, side: st.side, sl: st.sl, push: st.push ?? 0, hours: st.hours, tack: st.tack, anchor: v.anchored });
  let r = null, share = 1, passed = false;   // share: of the stretch's hours, when she is there sooner
  if (cur) {   // the current takes her before she makes any way of her own ("Straits")
    const to = st.current ?? v.heading, pull = E.milesFor(cur.m, st.hours);
    r = E.carried(v, E.wayFrom(v.heading, to), pull);
    if (r.arrived) share = r.sailed / pull;
    passed = r.abreast;
    lines.push(`The current (${cur.key}, Move ${cur.m}) carries her ${L.miles(r.sailed)} to the ${to}.`);
    Object.assign(v, r.v);
  }
  if (!r?.arrived) {
    r = E.sailOn(v, leg);
    if (r.arrived) share = r.sailed / leg.miles;
    r.abreast = !r.arrived && (r.abreast || passed);
    Object.assign(v, r.v);
    lines.push(L.stretchLine(v, { leg, sailed: r.sailed, hours: Math.max(0.5, Math.round(st.hours * share * 2) / 2), tack: st.tack, push: st.push, sl: st.sl }));
  }
  const hours = Math.max(0.5, Math.round(st.hours * share * 2) / 2), moving = leg.mode === "under way", from = v.run?.start ?? st.start;
  const due = !r.arrived && believed > 0 && v.think.left <= 0;   // by their reckoning they are there, and see no land
  Object.assign(v, { st: null, until: st.start + hours * v.clk.sph, last: { sl: st.sl, push: st.push ?? 0 }, push: 0, m: leg.m, out: v.out + hours, worked: v.worked + (moving ? hours : 0) });
  if (r.arrived || due) v.run = null;
  if (!v.run || r.abreast) lines.push(L.whereLine(v, r));
  if (moving) lines.push(...await strained(boat, v, st.base, leg.m, hours));
  lines.push(...await tired(boat, v, moving));
  if (!v.run) lines.push(passLine(v, from));
  return lines;
}
// The rest of a day sailed in one: the next stretch once nobody owes a test of the last, by the wind as it has changed; at
// dusk the bearings -> lines
async function sailDay(boat, v) {
  const lines = [];
  while (v.run && !v.st && !v.after.length) {
    const run = v.run;
    if (!lightLeft(v.until, v.clk)) {
      v.run = null;
      lines.push(`The daylight is gone. ${L.whereLine(v)}`, ...await dusk(boat, v, run), `${passLine(v, run.start)} Then the night: pass ${passArgs(toDawn(v.until, v.clk))} with its rest word to dawn.`);
      return lines;
    }
    lines.push(...await catchUp(boat, v, v.until, run.season));
    v.push = run.push || v.push;
    try { lines.push(...newStretch(boat, v, v.until, run)); } catch (e) {
      if (!e?.refused) throw e;
      lines.push(`The day's sailing stops there: ${e.message}`, ...stopDay(v));
      return lines;
    }
    lines.push(...await sailStretch(boat, v));
  }
  return lines;
}
// a day broken off: what was sailed of it is still to be passed
function stopDay(v) {
  const run = v.run;
  v.run = null;
  return run && v.until > run.start ? [passLine(v, run.start)] : [];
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
export async function tired(boat, v, moving) {
  const due = [];
  if (moving && v.worked >= E.shiftHours(v.how)) {
    for (const p of [v.hand, ...v.hands]) if (p.id) due.push({ who: p.id, step: "tired", difficulty: E.enduranceFor(v.pushed), why: v.how === "oars" ? "two hours at the oars" : "a shift at the sails" });
    Object.assign(v, { worked: 0, pushed: false });
  }
  const heat = E.heatTest(v.weather.heat), aboard = v.aboard.map((id) => G().actors.get(id)).filter(Boolean);
  if (heat && !v.hand.crew && v.out >= heat.every) {   // a big ship's people have her cabins and her watches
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
    const g = await ask({ id, name }, { skill, difficulty: x.difficulty, modifier: x.modifier ?? 0, slBonus: x.slBonus ?? 0, why: x.why, hidden: !!x.hidden }, { boat: boat.id, step: x.step, who: id });
    if (g.state === "owed") { x.asked = true; lines.push(`${name} owes ${/^[AEIOU]/.test(skill) ? "an" : "a"} ${skill} test: ${x.why}.${x.step === "nav" ? " Say nothing of how it went but what they believe." : ""}`); return lines; }
    v.after = v.after.filter((y) => y !== x);
    if (g.state === "rolled") lines.push(await ownTestDone(v, a, x, g.result));
    else lines.push(`${g.state === "away" ? `${name}'s player is not in the game` : `${name}'s test could not be given (${g.why})`}: no ${skill} test for ${x.why}.${x.step === "nav" ? " Another may try it: navigator." : ""}`);
  }
  return lines;
}
// one person's own test is in: what it does to them, or what the navigator made of the day
async function ownTestDone(v, a, x, r) {
  const name = who(a).name, head = `${name}, ${x.why}: ${resultText(r)}`;
  if (x.step === "nav") return `${head}. ${await bearingsDone(v, r)}`;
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
  if (CREW.hand?.(boat)) {
    await ready(boat, v, now);
    const gone = await CREW.days(boat, v, now, ctx);
    if (gone.length) { await keep(boat, v); return [...gone, 'That comes first: then sail {op: "day"} again.'].join("\n"); }
    crew(boat, v, a, space, ctx);
    steer(v, a);
    const lines = await CREW.day(a, ctx, boat, v, now);
    await keep(boat, v);
    drawSoon();
    return lines.join("\n");
  }
  if (light && !a.close && v.how !== "oars") return shift(space, a, ctx, { toDusk: true });
  await ready(boat, v, now);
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
// The navigator's test. lighthouse: one in sight (Lore (Oceans)'s first digit); bell: a bell tower heard (+2 SL). An NPC's
// is rolled unseen: a failure on the table would tell the players what their navigator does not know.
async function bearings(boat, v, { lighthouse = false, bell = false } = {}, why = "finding the course again") {
  if (!v.nav) return ["In sight of the coast nobody has to navigate."];
  if (v.nav.crew) {
    const g = await ask(v.nav, { difficulty: "challenging", slBonus: bell ? 2 : 0, modifier: lighthouse ? 20 : 0, why, hidden: true }, { boat: boat.id, step: "bearings" }, v);
    if (g.state === "owed") { v.bearing = true; return [`${owes(v.nav, g, why)}. Say nothing of how it went but what they believe.`]; }
    return [g.state === "rolled" ? `${g.result.text} ${await bearingsDone(v, g.result)}` : `The Navigation test could not be given (${whyNot(g)}): no bearings.`];
  }
  const a = actorOf(v.nav);
  const spec = { skill: "Navigation", difficulty: "challenging", modifier: lighthouse && a ? E.oceanBonus(loreOf(a)) : 0, slBonus: bell ? 2 : 0, why, hidden: !(a && isPC(a)) };
  if (a) return queue(boat, v, [{ who: a.id, step: "nav", ...spec }]);
  const g = await ask(v.nav, spec, {}, v);
  return [g.state === "rolled" ? `${v.nav.name}, ${why}: ${resultText(g.result)}. ${await bearingsDone(v, g.result)}` : `The Navigation test could not be given (${whyNot(g)}): no bearings.`];
}
async function bearingsDone(v, r) {
  const dice = E.bearings(r.sl, v.slight).change ? await rolls(10, 2) : [];
  const n = E.navigate(v, { sl: r.sl, change: dice[0]?.total, side: dice[1]?.total, charts: v.charts });
  Object.assign(v, n.v);
  const said = L.navLine(n.key, n.change);
  if (dice.length) await post(`Course Change: ${said}`, dice, { secret: true, title: "The navigator" });
  return `Yours alone: ${said}. ${L.whereLine(v)}`;
}
// the day's end: getting used to the sea (a first voyage: a Challenging Test after each day), then the day's bearings
export async function dusk(boat, v, a = {}) {
  v.navDay = navDay(v);
  const sick = v.aboard.map((id) => G().actors.get(id)).filter((x) => x && seaOf(x).sick === "first" && !v.after.some((y) => y.who === x.id && y.step === "cure"));
  return [...await queue(boat, v, sick.map((x) => ({ who: x.id, step: "cure", difficulty: "challenging", kind: "first", why: "a day at sea, getting used to it" }))),
    ...await bearings(boat, v, a, "the day's bearings")];
}

// ---------------------------------------------------------------- op sight: something lies ahead
async function sight(space, a, ctx) {
  const { boat, v } = voyage(a, space);
  await nothingOwed(boat, v);
  crew(boat, v, a, space, ctx);
  const w = E.whirlpool(a.hazard);
  if (w) {
    v.whirl = E.whirlIn(a.hazard);
    await keep(boat, v);
    await countdown(whirlName(v), w.path, w.path, space);
    return `${v.boat} is caught by ${w.name}: it pulls her ${w.m} a Round along a path of ${w.path}, and holds her within ${w.yards} yards. sail {op: "round"} is each Round: the tiller's Manoeuvre test, and she makes way only when it is passed. Tell them before the first.`;
  }
  const h = E.hazard(a.hazard);
  if (!h) throw refuse(`what lies ahead is ${E.HAZARD_WORDS}, or a whirlpool ("gentle rotation", "whirlpool", "powerful vortex", "maelstrom", "the Maelstrom"), not "${a.hazard ?? ""}". Another boat: op "ram" or "chase".`);
  v.look ??= watchOf(v);
  const at = E.nextLook(null, Number(a.at) > 0 ? Number(a.at) : Infinity);
  v.sight = { key: h.key, yards: at?.yards ?? 0, lighthouse: !!a.lighthouse, bell: !!a.bell, step: at ? "look" : "strike" };
  const lines = await lookOut(boat, v);
  await keep(boat, v);
  return lines.join("\n");
}
// who keeps watch: the players' word, which then stands for the voyage; alone aboard, the hand at the tiller
function watchOf(v) {
  const others = v.aboard.filter((id) => id !== v.hand.id).map((id) => G().actors.get(id)).filter(Boolean);
  if (!others.length) return v.hand;
  const b = best(others, "Perception");
  throw refuse(`who keeps watch? lookout: "<name>", by the players' own word (the best Perception aboard: ${first(b.name)}, ${total(skillOf(b, "Perception"))}).`);
}
// a test that cannot be given fails nobody: the DM asks who else, and gives the sight again from where they are
function sightAgain(v, p, g, part) {
  const { key, yards } = v.sight;
  v.sight = null;
  return `${p.name}'s test could not be given (${whyNot(g)}). Ask the players who else ${part.does}, then sail {op: "sight", hazard: "${key}", at: ${yards}, ${part.key}: "<name>"}: nothing has happened yet.`;
}
async function lookOut(boat, v) {
  const lines = [], h = E.hazard(v.sight.key);
  while (v.sight?.step === "look") {
    const x = E.LOOKOUT.find((y) => y.yards === v.sight.yards), p = v.look;
    // the why is on the player's own window: it never says what is there
    const g = await ask(p, { skill: "Perception", difficulty: x.spot, modifier: v.sight.lighthouse ? 20 : 0, why: "keeping watch ahead" }, { boat: boat.id, step: "look", yards: x.yards }, v);
    if (g.state === "owed") return [...lines, `${owes(p, g, "Perception, keeping watch ahead")} (${x.yards} yards off ${h.name}). Say nothing of what is there until it is rolled.`];
    if (g.state !== "rolled") return [...lines, sightAgain(v, p, g, { does: "keeps watch", key: "lookout" })];
    lines.push(...lookDone(v, g.result, took(p, "keeping watch", g.result)));
  }
  if (v.sight?.step === "avoid") lines.push(...await steerClear(boat, v));
  else if (v.sight?.step === "strike") lines.push(...await strike(boat, v));
  return lines;
}
function lookDone(v, r, head) {
  const h = E.hazard(v.sight.key);
  if (r.ok) { v.sight.step = "avoid"; return [`${head} ${h.name[0].toUpperCase()}${h.name.slice(1)}, seen at ${v.sight.yards} yards.`]; }
  const next = E.nextLook(v.sight.yards);
  v.sight = next ? { ...v.sight, yards: next.yards } : { ...v.sight, step: "strike" };
  return [`${head} Nothing seen at that distance.`];
}
async function steerClear(boat, v) {
  const x = E.LOOKOUT.find((y) => y.yards === v.sight.yards);
  const g = await ask(v.hand, { ...handSpec(boat, v, { manoeuvre: true }), difficulty: x.avoid, why: "steering clear" }, { boat: boat.id, step: "avoid" }, v);
  if (g.state === "owed") return [`${owes(v.hand, g, "Manoeuvre, to steer clear")}.`];
  if (g.state !== "rolled") return [sightAgain(v, v.hand, g, { does: v.how === "oars" ? "takes the oars" : "takes the tiller", key: "tiller" })];
  return clearDone(boat, v, g.result, took(v.hand, "steering clear", g.result));
}
async function clearDone(boat, v, r, head = "") {
  if (!r.ok) return [head, ...await strike(boat, v)].filter(Boolean);
  const seen = v.sight;
  v.sight = null;
  return [`${head} She is past it.`.trim(), ...await bearings(boat, v, seen)];
}
async function strike(boat, v) {
  const seen = v.sight, h = E.hazard(seen.key), hl = hullOf(boat, v.how, v);
  v.sight = null;
  const hit = E.collide({ from: { m: v.m ?? hl.m }, into: { rating: h.rating, m: h.m } }), lines = [`${v.boat} runs onto ${h.name}. ${await hurt(boat, hit.from.damage, { why: `ran onto ${h.name}` })}`];
  if (h.ground || h.snag) {
    const d = await roll(100), n = h.ground || h.snag, yes = d.total <= n;
    await post(`${v.boat}, ${h.ground ? "aground" : "snagged"} on ${n} or less`, [d]);
    if (yes && h.ground) { v.aground = true; lines.push(`She is hard aground (${d.total} on ${n}): to pull her free, a Strength test at ${-Math.round(hl.enc)} for her weight and her cargo's, everyone who can pulling; then sail {op: "hull", aground: false}.`); return lines; }
    if (yes) { v.snagged = true; lines.push(`It hangs on her (${d.total} on ${n}): an extended Average (+20) Strength test to ${E.FREE_SNAG.sl} SL gets it off, then sail {op: "hull", snagged: false}.`); }
    else lines.push(`${h.ground ? "She comes off it" : "It does not hold"} (${d.total} on ${n}).`);
  }
  return [...lines, ...await bearings(boat, v, seen)];
}

// ---------------------------------------------------------------- op round: a Round in a whirlpool, or of a sea fight (sail-boats.js)
async function round(space, a, ctx) {
  const caught = boatsAtSea(space).filter((b) => voyageOf(b).whirl && (!a.boat || findBoat(String(a.boat), space) === b));
  if (!caught.length) return fightRounds(space, a);
  const { boat, v } = voyage({ ...a, boat: a.boat ?? (caught.length === 1 ? caught[0].name : undefined) }, space);
  if (owedHere(boat).length) throw refuse(`${v.hand.name} still owes this Round's Manoeuvre test.`);
  crew(boat, v, a, space, ctx);
  const w = E.whirlpool(v.whirl.key), centre = v.whirl.at <= 0, spec = handSpec(boat, v, { manoeuvre: true });
  const g = await ask(v.hand, { ...spec, slBonus: spec.slBonus + w.man, difficulty: centre ? w.escape.difficulty : "challenging", why: centre ? "breaking free of the centre" : "holding her out of it" }, { boat: boat.id, step: "whirl" }, v);
  if (g.state === "owed") return `${owes(v.hand, g, "this Round's Manoeuvre")}${centre ? ` (at the centre: ${v.whirl.total} of ${w.escape.sl} SL so far)` : ""}.`;
  if (g.state !== "rolled") throw refuse(`${v.hand.name}'s Manoeuvre test could not be given (${whyNot(g)}): sail {op: "round", tiller: "<who else>"}.`);
  const line = await whirlDone(boat, v, g.result, space);
  await keep(boat, v);
  return `${took(v.hand, "at the tiller", g.result)} ${line}`;
}
const whirlName = (v) => `${v.boat} from the centre`;
async function whirlDone(boat, v, r, space) {
  const w = E.whirlpool(v.whirl.key), n = E.whirlRound(v.whirl, { ok: r.ok, sl: r.sl, m: hullOf(boat, v.how, v).m });
  const lines = [];
  if (n.end === "out") { v.whirl = null; await countdown(whirlName(v), null, 0, space); lines.push(`Round ${n.s.round}: she breaks out of ${w.name}.`); }
  else {
    v.whirl = n.s;
    await countdown(whirlName(v), n.s.at, w.path, space);
    lines.push(n.freed ? `Round ${n.s.round}: she tears loose from the centre, ${n.s.at} out along the path of ${w.path}.`
      : n.s.at > 0 ? `Round ${n.s.round}: she is ${n.s.at} from the centre.` : `Round ${n.s.round}: she is at the centre${n.s.total ? `, ${n.s.total} of ${w.escape.sl} SL towards breaking free` : ""}.`);
  }
  if (n.damage) lines.push(await hurt(boat, n.damage, { why: `the centre of ${w.name}` }));
  lines.push(...await passRounds([boat], 1));
  if (n.end === "out") lines.push(...await bearings(boat, v));
  return lines.join(" ");
}

// ---------------------------------------------------------------- op hull: what the DM sets by hand; op in: the voyage's end
async function hullOp(space, a) {
  const hurts = a.fire === undefined && a.hole === undefined ? null : await hurtByHand(space, a);
  if (hurts && ["aground", "snagged", "foul"].every((k) => a[k] === undefined)) return hurts;
  const { boat, v } = voyage(a, space), did = [], fast = hullState(boat).aground, freed = (v.aground || fast) && a.aground !== undefined && !a.aground;
  for (const k of ["aground", "snagged"]) if (a[k] !== undefined) { v[k] = !!a[k]; did.push(`${v[k] ? "" : "no longer "}${k}`); }
  if (a.foul !== undefined) { const f = E.fouling(a.foul); await boat.update({ [`flags.world.${FOUL}`]: f.level }); did.push(f.level ? `Fouled, level ${f.level}` : "scraped clean"); }
  if (!did.length) throw refuse("sail hull sets aground: false, snagged: false, foul: 0 to 5, fire: 0 (out), N more Ablaze or -N fewer, or hole: its Rating.");
  if (freed && fast) await globalThis.MalusBoat.pulled(boat, { who: v.boat, ok: true });   // on a map's word too
  const lines = [...(hurts ? [hurts] : []), `${v.boat} is ${L.and(did)}.`, ...(freed ? await bearings(boat, v) : [])];   // the rocks are behind her now
  await keep(boat, v);
  return lines.join("\n");
}
// a fire or a hole the DM sets by hand, on any boat's sheet of this table, an enemy's too -> the line
async function hurtByHand(space, a) {
  const B = globalThis.MalusBoat, boat = a.boat ? findBoat(a.boat, space) : voyage(a, space).boat, fire = a.fire === undefined ? null : Math.trunc(Number(a.fire)), hole = a.hole === undefined ? null : Math.trunc(Number(a.hole));
  if (!boat) throw refuse(`no boat's sheet of this table is called "${a.boat}".`);
  if (!B?.fire) throw refuse("the Malus Narrator module is not loaded in this window: press F5 there.");
  if (Number.isNaN(fire) || (hole !== null && !(hole > 0))) throw refuse("fire is 0 (out), N more Ablaze or -N fewer; hole is its Rating, 1 or more.");
  return [fire === null ? "" : await B.fire(boat, fire), hole === null ? "" : await B.hole(boat, hole)].filter(Boolean).join(" ");
}
async function comeIn(space, a, ctx) {
  const { boat, v } = voyage(a, space), lost = hullState(boat).sunk;
  if (v.left > 0 && !a.at && !lost) throw refuse(`${v.to} is still ${L.miles(v.left)} off, by the truth of it. If they put in somewhere else: sail {op: "in", at: "<where>"}.`);
  for (const e of owedHere(boat)) await TS().dropOwed({ id: e.id });
  const landed = v.hand.crew && !lost ? [...await CREW.days(boat, v, nowOf(ctx), ctx), ...await CREW.in(boat)] : [];
  if (v.whirl) await countdown(whirlName(v), null, 0, space);
  for (const id of v.aboard) { const x = G().actors.get(id); if (x) { await warmed(x); if (seaOf(x).sick) { await sickness(x, false); await keepSea(x, { sick: null }); } } }   // ashore it passes
  await boat.update({ [`flags.world.-=${FLAG}`]: null });
  await partFrom(boat, space);
  if (lost) { drawSoon(); return `${v.boat}'s voyage is over: she went down after ${v.day} day${v.day === 1 ? "" : "s"} and ${L.miles(v.made)}${v.left > 0 ? `, ${L.miles(v.left)} short of ${v.to}` : ""}. Who swam, and to what, is yours to say.${landed.map((x) => `\n${x}`).join("")}`; }
  const where = a.at ?? v.to;
  let left = "";
  try { left = (await globalThis.MalusBoat?.leave?.(boat, where)) ?? ""; } catch (e) { console.warn("Malus sail | the boat left", e); }
  drawSoon();
  return `${v.boat} is in at ${where} after ${v.day} day${v.day === 1 ? "" : "s"} and ${L.miles(v.made)}. ${left || `She waits at the quay: put it on ${where}'s card.`} The next voyage starts with sail {op: "out"}.${landed.map((x) => `\n${x}`).join("")}`;
}

// ---------------------------------------------------------------- the DM Helper's "sail"
const OPS = { out, shift, day, sight, round, ram, chase, board, hull: hullOp, in: comeIn };
// ctx, from the DM Helper: {now, S, sph, off, season, pcs, weekday, monthDay, moon}
export function act(space, a = {}, ctx = {}) {
  const op = lc(a.op) || "status";
  return inTurn(async () => {
    try {
      if (op === "status") return line(space) || "Nobody of this table is at sea.";
      const ops = { ...OPS, ...shipOps() };
      if (!Object.hasOwn(ops, op)) return `Refused: sail has no op "${a.op}". It has ${Object.keys(ops).join(", ")} and status.`;
      return await ops[op](space, a, ctx);
    } catch (e) {
      if (e?.refused) return `Refused: ${e.message}`;
      console.error("Malus sail |", op, e);
      return `sail ${op} failed (${String(e?.message ?? e).slice(0, 160)}): go on by hand (procedures/sea-voyage.md).`;
    }
  });
}
// What a rolled test belongs to in the voyage's record (pending), and what its result brings (done)
const ofStretch = { pending: (v, d) => v.st?.todo[0] === d.step, done: async (boat, v, d, r) => [...await stretchTestDone(boat, v, d.step, r), ...await sailStretch(boat, v)] };
const ownOf = (v, d) => v.after.find((x) => x.who === d.who && x.step === d.step);
const ofPerson = { pending: ownOf, done: async (boat, v, d, r, { actor }) => {
  const x = ownOf(v, d);
  v.after = v.after.filter((y) => y !== x);
  return [await ownTestDone(v, actor, x, r), ...await nextFor(boat, v, d.who)];
} };
const STEPS = { batten: ofStretch, tack: ofStretch, push: ofStretch, handle: ofStretch, tired: ofPerson, bare: ofPerson, sick: ofPerson, cure: ofPerson, nav: ofPerson,
  look: { pending: (v) => v.sight?.step === "look", done: async (boat, v, d, r) => [...lookDone(v, r, ""), ...await lookOut(boat, v)] },
  avoid: { pending: (v) => v.sight?.step === "avoid", done: (boat, v, d, r) => clearDone(boat, v, r) },
  bearings: { pending: (v) => v.bearing, done: async (boat, v, d, r) => { v.bearing = false; return [await bearingsDone(v, r)]; } },
  whirl: { pending: (v) => v.whirl, done: async (boat, v, d, r, { space }) => [await whirlDone(boat, v, r, space)] } };
// a test of ours was rolled in a player's window (this is the table GM's window; what comes back rides on the DM's line)
async function rolled({ entry, actor, result }) {
  const d = entry.data ?? {}, space = d.space ?? entry.space;
  if (d.step === "chase") return chaseRolled(space, d.side, result);
  if (d.step === "ram") return ramRolled(space, d.side, result);
  const boat = G().actors.get(d.boat), step = STEPS[d.step], v = await recordFor(() => voyageOf(boat), (x) => !!step?.pending(x, d));
  if (!v) return "That voyage is over: it changes nothing.";
  if (!step?.pending(v, d)) return "That was given up: it changes nothing.";
  const lines = [...await step.done(boat, v, d, result, { actor, space }), ...await sailDay(boat, v)];
  await keep(boat, v);
  drawSoon();
  return lines.map((x) => x.trim()).filter(Boolean).join(" ");
}

// ---------------------------------------------------------------- what others read
// the voyage in one line for the DM (her prompt, watch.js; the DM Helper's status); "" with nobody at sea
export function line(space) {
  const now = nowOf(), out = boatsAtSea(space).map((b) => { const v = voyageOf(b); return [L.statusLine(v, { hand: v.hand?.name, clock: clockText(now, v.clk) }), CREW.line?.(b)].filter(Boolean).join("\n"); });
  return [...out, chaseLine(space)].filter(Boolean).join("\n");
}
const under = (a) => { for (const b of a ? boatsAtSea(spaceOf(a)) : []) { const v = voyageOf(b); if (v.aboard.includes(a.id)) return { boat: b, v }; } return null; };
// panel.js, setting up any test: rain, fog and the sea's own lore on one made on deck -> the test's context
const yardsTo = (a) => {
  try {
    const t = [...(G().user?.targets ?? [])][0], me = a.getActiveTokens?.()[0], c = globalThis.canvas;
    if (!t || !me) return Infinity;
    // where the tokens are set down: a covered window draws them a move behind (#131)
    const mid = ({ document: { _source: d } }) => ({ x: d.x + d.width * c.grid.size / 2, y: d.y + d.height * c.grid.size / 2 }), p = mid(t), q = mid(me);
    return Math.hypot(p.x - q.x, p.y - q.y) / c.grid.size * c.grid.distance;
  } catch { return Infinity; }
};
export function onDeck(actor, kind, name, context = {}, { item = null, owed = false, notes = "" } = {}) {
  const s = under(actor), lead = !owed && kind === "skill" ? CREW.captainSL?.(actor, name) ?? 0 : 0;   // a captain's Leadership, by the crew's Morale
  if (lead) context = { ...context, fields: { ...context.fields, slBonus: (Number(context.fields?.slBonus) || 0) + lead } };
  if (!s) return context;
  const { v } = s, gun = kind === "weapon", shot = gun && (item?.system?.attackType === "ranged" || item?.isRanged === true);
  const skill = gun ? (shot ? `Ranged (${item?.system?.weaponGroup?.value ?? "any"})` : "Melee") : String(name ?? "");
  const yards = gun ? yardsTo(actor) : owed && v.sight?.step === "look" ? v.sight.yards : Infinity;
  const work = !owed && kind === "skill" && /^(?:sail|row)\b/i.test(skill) && !/skycraft/i.test(skill) ? E.oceanBonus(loreOf(actor)) : 0;   // our own tests carry it already
  const rain = E.rainOn(skill, v.weather.rain), modifier = rain + work, sl = E.fogOn(skill, v.weather.sight, { yards, sight: !/\b(?:hear|listen|by ear)/i.test(notes) });
  if (!modifier && !sl) return context;
  const f = context.fields ?? {};
  return { ...context, ...(rain < 0 ? { malusMinus: (Number(context.malusMinus) || 0) + rain } : {}),   // its penalties, for the book's limit (limits.js)
    fields: { ...f, modifier: (Number(f.modifier) || 0) + modifier, ...(sl ? { slBonus: (Number(f.slBonus) || 0) + sl } : {}) } };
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
  toTable("sailAsk", m, { once: true });
  saidHere = n ? `You push her for the next stretch.` : "You let her run as she will.";
  drawSoon();
  return saidHere;
}
async function onAsk(m) {
  if (!tableGM() || m?.op !== "push") return;
  const u = G().users.get(m.user), pc = G().actors.get(m.pc), boat = G().actors.get(m.boat), v = voyageOf(boat), n = Number(m.n) || 0;
  if (!u || !pc || !v || v.hand?.id !== pc.id || (n && !E.pushTest(v.how, n))) return;
  if (!plays(u, pc)) return;
  await inTurn(() => boat.update({ [`flags.world.${FLAG}.push`]: n }));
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
  onPress("sailAsk", onAsk);
  G().socket?.on?.(SOCKET, (m) => {
    if (m?.sailDice && tableGM() && G().users.get(m.sailDice.from)?.isGM) TEST.dice = [...(m.sailDice.dice ?? [])].map(Number);
  });
  try { TS()?.onResult?.(ASK, (x) => inTurn(() => rolled(x))); } catch (e) { console.warn("Malus sail | test handler", e); }
  CREW.rolled = rolled;
  initShip();
  globalThis.MalusSail = { build: E.BUILD, act, line, onDeck, cardFor, press, hullOf, alongside, boat: findBoat, test: TEST };
  setTimeout(drawSoon, 3000);
  console.log(`Malus DM | sailing ready (${E.BUILD})`);
  return globalThis.MalusSail;
}
