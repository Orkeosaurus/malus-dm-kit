// Malus Narrator: boats at sea (sail.js), a part: what the parts share: the game, a boat's sheet, the people aboard, dice,
// a test asked for, the voyage's record, the countdown everyone sees.
// sail.js holds the map of the parts and what other files import. Top level here uses no other part.
import { setTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)
import { tableGM, busy } from "./table.js";   // which window acts as the table (#135)
import * as E from "./sail-engine.js";
import * as L from "./sail-lines.js";
import { DIFFICULTY } from "./tests-engine.js";
import { isSandboxActor, modeOfSpace } from "./space.js";
import { gmPC, isPC, playersOf } from "./party.js";
import { isSkycraft } from "./sky-engine.js";
import { FLAG as LAND, craftNamed, craftOf, vehicleOf } from "./vehicle-drive.js";
import { FLAG as STATE, STEERLESS, halfFull, stateOf } from "./boat-engine.js";

export const FLAG = "malusVoyage";      // on the boat: the voyage under way
export const FOUL = "malusFoul";        // on the boat: its level of Fouling, which outlasts a voyage
const SEA = "malusSea";          // on a person: {used: been to sea, sick: "first" | "rough" | null, bare: {kind, fails} | null}
export const ASK = "sail", SOCKET = "module.malus-narrator";
export const DUSK = 18, DAWN = 6;
export const G = () => globalThis.game;
export const lc = (s) => String(s ?? "").trim().toLowerCase();
export const esc = (s) => String(s ?? "").replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]);
export const first = (s) => String(s ?? "").replace(/\s*\(tutorial\)\s*$/i, "").trim().split(/\s+/)[0] || "Someone";
export const list = (x) => (x == null || x === "" ? [] : Array.isArray(x) ? x : typeof x === "object" ? [x] : String(x).split(/\s*,\s*|\s+and\s+/)).filter(Boolean);
export { tableGM };
export const TS = () => globalThis.MalusTests;
export const spaceOf = (a) => (isSandboxActor(a) ? "sandbox" : "campaign");
// is this character that user's own to press a button for
export const plays = (u, pc) => !!u && !!pc && (u.isGM ? gmPC()?.id === pc.id || isSandboxActor(pc) : !!pc.testUserPermission?.(u, "OWNER") || playersOf(pc).some((x) => x.id === u.id));
export const say = (line, space) => { try { globalThis.DMHelperWatch?.say?.(line, modeOfSpace(space)); } catch (e) { console.warn("Malus sail | digest", e); } };
// the PC step and the node tests set these. dice: the next dice of these files' own rolls, in order; force(dice, true) sets
// them in the table's window, where a player's test lands. wait: how long a rolled test looks for its record (recordFor); hold: the time
// for Fortune before a Crew Test's sum stands (ship.js)
export const TEST = { dice: [], wait: 4000, hold: 20000, force: (dice, atTable = false) => {
  if (atTable && !tableGM()) G().socket?.emit?.(SOCKET, { sailDice: { dice, from: G().user.id } }); else TEST.dice = [...(dice ?? [])];
} };
// one change at a time in this window, whichever of the files makes it
let chain = Promise.resolve(), turns = 0;
export const inTurn = (fn) => { turns++; const p = chain.then(fn, fn).finally(() => { turns--; }); chain = p.catch(() => {}); return p; };
busy("a boat", () => turns > 0);
// A big ship's crew in a hand's place (ship.js puts its own calls in here, sail.js its rolled): ask(p, spec, data, v) gives a
// Crew Test, hand(boat) is the crew as one hand, count(boat) how many hands she has ({n, words}), waits(id) names whose parts of one are to come, giveUp(id, step) drops the one
// a step of the voyage waits for; day, days, out, in, shed, line, trim and captainSL are what a crewed ship does beside or
// instead of a small boat's own
export const CREW = {};
export const refuse = (why) => Object.assign(new Error(why), { refused: true });

// ---------------------------------------------------------------- the boat's sheet
export const numberIn = (v) => { const n = parseFloat(String(v && typeof v === "object" ? v.value : v ?? "")); return Number.isFinite(n) ? n : null; };
const isVehicle = (a) => a?.type === "vehicle";
// the river's own boat a sheet was made as (vehicle.js: bought in a shop, or cast on a map) | null: any other sheet
const madeAs = (a) => { const c = craftOf(a?.flags?.world?.[LAND]?.sheet ?? ""); return c?.water ? c : null; };
// a boat: no skycraft, and no cart, wagon or coach (vehicle.js, #131), which have no Move of their own by sail or oars
export const isBoat = (a) => isVehicle(a) && !isSkycraft({ type: a.type, vehicleType: a.system?.vehicleType, name: a.name }) && (!a.flags?.world?.[LAND]?.sheet || !!madeAs(a)) &&
  !(vehicleOf(a.name) && !numberIn(a.system?.details?.move?.sail) && !numberIn(a.system?.details?.move?.oars));
export const voyageOf = (boat) => boat?.flags?.world?.[FLAG] ?? null;
// the water in her, by boat-wreck.js's count: half her Toughness of it costs a Move and an SL ("Holed")
export const hullState = (boat) => stateOf(boat?.flags?.world?.[STATE]);
// a Critical that took her sail and rigging, or her oars (boat-engine.js breaks): that way she only drifts -> the words | ""
const lostWay = (boat, how) => { const st = hullState(boat); return how === "sail" && st.torn ? "her sail and rigging are gone" : how === "oars" && st.oarless ? "her oars are gone" : ""; };
const heavy = (boat) => halfFull(hullState(boat), numberIn(boat?.system?.characteristics?.t) ?? 0);
// Her sheet's Move for a way of going. A boat made with the Death on the Reik Companion's numbers has the river's there, on a
// quicker scale: at sea she makes the Sea of Claws' own (a Critical that took it leaves her what the sheet says)
function sheetMove(boat, how, atSea) {
  const mv = boat?.system?.details?.move ?? {}, base = how === "sail" ? numberIn(mv.sail) : how === "oars" ? numberIn(mv.oars) : numberIn(mv.custom) ?? numberIn(mv) ?? numberIn(mv.sail);
  const made = atSea ? madeAs(boat) : null;
  return made?.[how] && base === made[how].move ? made.sea[how] : base;
}
// The Dwarfs book's ships under steam ("Watercraft"), by the sheet each was made from: the crew its table gives (their sheets
// carry none), a sealed hull on those that go to sea, and the steel ram of "all Dwarf ships other than the gunboat"
const DWARF_STEAM = [["gKX4ACCnmuuNdA4y", /steam barge/i, { crew: 4, ram: true }], ["YBap2SdTac1i6dpX", /gunboat/i, { crew: 8 }],
  ["cv3J5LOjkhxKYJLA", /monitor/i, { crew: 20, ram: true, sealed: true }], ["NoEyipqMm7I9rezt", /ironclad/i, { crew: 75, ram: true, sealed: true }],
  ["876p1V4YrvyTDSdf", /dreadnought/i, { crew: 120, ram: true, sealed: true }], ["r3yPPM2qiJtZMI2o", /submersible|nautilus/i, { crew: 20, ram: true, sealed: true }]];
const isDwarf = (boat) => /wfrp4e-dwarfs/.test(boat?._stats?.compendiumSource ?? "");
// -> {crew, ram, sealed} | null for any other boat
export function dwarfSteam(boat) {
  const id = String(boat?._stats?.compendiumSource ?? "").split(".").at(-1);
  return isDwarf(boat) ? (DWARF_STEAM.find(([sheet]) => sheet === id) ?? DWARF_STEAM.find(([, name]) => name.test(boat.name)))?.[2] ?? null : null;
}
// The sheet's Move (WFRP4e 10.1.2): {value, sail, oars, custom: each {value, crew: the hands it takes}, primary}.
// what she can do as she lies in the water. base: the sheet's Move for the way she goes; m: with her load, her fouling and
// what is snagged on her taken off; man: SL on a Manoeuvre Test; handling: SL on every Boat Handling Test. At sea: she is on a
// voyage, or another boat of this table is
export function hullOf(boat, how, v = voyageOf(boat)) {
  const sys = boat?.system ?? {}, d = sys.details ?? {}, st = sys.status ?? {}, mv = d.move ?? {};
  const base = lostWay(boat, how) ? 0 : sheetMove(boat, how, !!v || !!seaHere(spaceOf(boat))), wet = heavy(boat) ? 1 : 0;
  const steam = dwarfSteam(boat), trim = CREW.trim?.(boat) ?? { m: 0, man: 0, handling: 0 };   // a big ship's guns all on one side
  const load = E.overload(numberIn(st.encumbrance?.current), numberIn(st.carries?.max) ?? numberIn(st.encumbrance?.max));
  const foul = E.fouling(boat?.flags?.world?.[FOUL]), snag = v?.snagged ? E.snagged(d.size?.value ?? "sml") : { man: 0, m: 0 };
  return { base, m: !base ? 0 : Math.max(0, base + load.m + foul.m + snag.m + trim.m - wet), man: (numberIn(d.man) ?? 0) + load.man + foul.man + snag.man + trim.man, handling: foul.handling + trim.handling - wet, unfit: load.unfit,
    t: numberIn(sys.characteristics?.t) ?? 0, tb: numberIn(sys.characteristics?.t?.bonus) ?? Math.floor((numberIn(sys.characteristics?.t) ?? 0) / 10),
    w: numberIn(st.wounds) ?? 0, max: numberIn(st.wounds?.max) ?? 0, enc: numberIn(st.encumbrance?.current) ?? 0,
    crew: numberIn((how === "oars" ? mv.oars : how === "engine" && numberIn(mv.custom) ? mv.custom : mv.sail)?.crew) ?? steam?.crew ?? null, dwarf: isDwarf(boat),
    ram: !!steam?.ram || [...(boat?.items ?? [])].some((i) => /^ram\b/i.test(i.name ?? "")) };
}
// why she makes no way that way of going, for the DM: what lies broken on her sheet (a Critical's own effect can take her Move), and
// the way she still has -> the words | "" when her sheet gives her a Move for it
export function noWay(boat, how) {
  if (hullOf(boat, how).base) return "";
  const by = (x) => (x === "oars" ? "at the oars" : x === "sail" ? "under sail" : "for that"), hurts = [...(boat?.items ?? [])].filter((i) => i.type === "critical").map((i) => i.name);
  const other = ["sail", "oars"].find((x) => x !== how && hullOf(boat, x).base);
  const lost = lostWay(boat, how);
  return `${lost ? `${boat.name} makes no way ${by(how)}: ${lost}` : `${boat.name}'s sheet gives no Move ${by(how)}`}${hurts.length ? ` (on it: ${hurts.join(", ")})` : ""}${other ? `. ${by(other)[0].toUpperCase()}${by(other).slice(1)} she has ${hullOf(boat, other).base}: how: "${other}"` : ""}.`;
}
// how she goes when nobody says: "all Dwarf ships are steam powered" and "not dependent on the wind" (their Longship is the one of old)
export const goesBy = (boat) => (dwarfSteam(boat) ? "engine" : hullOf(boat, "sail").base || !hullOf(boat, "oars").base ? "sail" : "oars");
// Damage to the hull: boat.js's way when it is there (its Criticals, holes and sinking), else the Wounds alone
export async function hurt(boat, damage, { ap = 0, loc = "hull", why = "", crit = false } = {}) {
  if (globalThis.MalusBoat?.hit) return String(await globalThis.MalusBoat.hit(boat, { damage, ap, loc, why, crit }));
  const h = hullOf(boat, "sail"), lost = Math.max(0, damage - h.tb - ap), after = Math.max(0, h.w - lost);
  if (lost) await boat.update({ "system.status.wounds.value": after });
  return `${boat.name} takes ${damage} Damage in the ${loc[0].toUpperCase()}${loc.slice(1)}, ${lost} Wound${lost === 1 ? "" : "s"} after her Toughness${ap ? ` and ${ap} Armour Points` : ""}: ${after} of ${h.max} left.` +
    (lost && lost > h.w ? ` More than she had: draw \`table {name: "Critical Hits - Hull"}\`.` : after === 0 && lost ? " She is at 0: every hit from now on is a Critical (`table {name: \"Critical Hits - Hull\"}`)." : "");
}

// ---------------------------------------------------------------- people: {id, name, target}; target: a skill's number for someone with no sheet
export const actorOf = (p) => (p?.id ? G().actors.get(p.id) ?? null : null);
const skillsOf = (a) => [...(a?.itemTypes?.skill ?? [...(a?.items ?? [])].filter((i) => i.type === "skill"))];
const adv = (i) => Number(i?.system?.advances?.value) || 0;
export const total = (i) => Number(i?.system?.total?.value ?? i?.total?.value) || 0;
// The skill's item on a sheet: that name or one of its group, trained before untrained, the best total first. Any Sail makes
// the others Basic (Core), but not Sail (Skycraft) (Dwarfs), so the best trained one stands for all boats.
export function skillOf(a, skill) {
  const all = skillsOf(a).filter((i) => (lc(i.name) === lc(skill) || lc(i.name).startsWith(`${lc(skill)} (`)) && !/skycraft/i.test(i.name));
  return all.sort((x, y) => (adv(y) > 0) - (adv(x) > 0) || total(y) - total(x))[0] ?? null;
}
export const trained = (a, skill) => adv(skillOf(a, skill)) > 0;
export const loreOf = (a) => total(skillsOf(a).find((i) => lc(i.name) === "lore (oceans)" && adv(i) > 0));
export const best = (people, skill) => [...people].map((a) => ({ a, n: total(skillOf(a, skill)), t: trained(a, skill) })).sort((x, y) => y.t - x.t || y.n - x.n)[0]?.a ?? null;
export const who = (a) => ({ id: a.id, name: isPC(a) ? first(a.name) : a.name, target: null });
function findOne(name, space, ctx) {
  const n = lc(name);
  if (!n) return null;
  const mine = (a) => !isVehicle(a) && spaceOf(a) === space;
  const by = (all) => all.find((a) => lc(a.name) === n) ?? all.find((a) => lc(first(a.name)) === n) ?? all.find((a) => lc(a.name).startsWith(n)) ?? null;
  return by([...(ctx.pcs ?? [])]) ?? by([...G().actors].filter(mine)) ?? null;
}
// a name, or {name, skill: 45} for someone without a sheet -> a person; throws the line why not
export function person(x, space, ctx) {
  const name = typeof x === "object" ? x?.name : x, target = Number(typeof x === "object" ? x?.skill : NaN);
  const a = findOne(name, space, ctx);
  if (a) return who(a);
  if (Number.isFinite(target) && target > 0) return { id: null, name: String(name), target };
  throw refuse(`nobody of this table answers to "${name}". Someone with no sheet: {name: "Old Hans", skill: 45}.`);
}
export const seaOf = (a) => ({ used: false, sick: null, bare: null, ...(a?.flags?.world?.[SEA] ?? {}) });
export const keepSea = (a, patch) => a.update({ [`flags.world.${SEA}`]: { ...seaOf(a), ...patch } });

// ---------------------------------------------------------------- dice rolled here, no test of anyone's
export async function roll(faces) {
  const f = TEST.dice.length ? TEST.dice.shift() : null;
  return new globalThis.Roll(f != null ? String(Number(f)) : `1d${faces}`).evaluate();
}
export async function rolls(faces, n) { const out = []; for (let i = 0; i < n; i++) out.push(await roll(faces)); return out; }
// secret: to the hidden Claude login alone (tests.js takes such a card out of every other window). The card gets a list of its
// own: Foundry writes the dice in it down as text, and the callers still count theirs
export async function post(text, dice = [], { secret = false, title = "At sea" } = {}) {
  const claude = secret ? G().users.find((u) => u.name === "Claude") : null;
  if (secret && !claude) return;
  try {
    await globalThis.ChatMessage.create({ content: `<p>${esc(text)}</p>`, speaker: { alias: title }, rolls: [...dice],
      ...(secret ? { whisper: [claude.id], flags: { "malus-narrator": { hiddenRoll: true, machine: true } } } : { flags: { "malus-narrator": { machine: true } } }) });
  } catch (e) { console.warn("Malus sail | card", e); }
}

// ---------------------------------------------------------------- the record
export const keep = (boat, v) => boat.update({ [`flags.world.${FLAG}`]: JSON.parse(JSON.stringify(v)) });
export const boatsAtSea = (space) => [...(G().actors ?? [])].filter((a) => isBoat(a) && voyageOf(a) && spaceOf(a) === space);
// the voyage under way in a space, the first of them: whose wind and weather a map with water there lies in | null, a river
export const seaHere = (space) => voyageOf(boatsAtSea(space)[0]) ?? null;
// by her name, or by the rules' name for the sheet she wears: a "Fishing Skiff" the DM cast is the Sea of Claws' sheet "Skiff"
export function findBoat(name, space) {
  const n = lc(name), sheet = lc(craftNamed(name)?.sheet), all = [...G().actors].filter((a) => isBoat(a) && spaceOf(a) === space).sort((a, b) => !!voyageOf(b) - !!voyageOf(a));   // of two by one name, the one at sea
  return all.find((a) => lc(a.name) === n) ?? all.find((a) => lc(a.name).includes(n)) ?? (sheet ? all.find((a) => lc(a.name) === sheet) : null) ?? null;
}
export function voyage(a, space) {
  const all = boatsAtSea(space), boat = a.boat ? findBoat(a.boat, space) : all[0];
  if (!boat || !voyageOf(boat)) throw refuse(`no boat of this table is at sea${a.boat ? ` by the name "${a.boat}"` : ""}. Set out first: sail {op: "out", boat, to, miles, heading, tiller, navigator}.`);
  if (!a.boat && all.length > 1) throw refuse(`${all.length} boats are at sea: name one, boat: ${L.and(all.map((b) => `"${b.name}"`))}.`);
  return { boat, v: JSON.parse(JSON.stringify(voyageOf(boat))) };
}

// ---------------------------------------------------------------- tests
// the boat's own Toughness Test, in the open -> {roll, target, sl, ok} | null
export async function boatTest(boat, difficulty, why) {
  const g = await TS()?.rollNPC?.(null, { target: Math.max(1, hullOf(boat, "sail").t + DIFFICULTY[difficulty]), who: boat.name, why });
  return g?.state === "rolled" ? g.result : null;
}
// The rain's and the fog's share in a test on deck, for whoever onDeck (sail.js) does not count it for: it does for those aboard
// a boat at sea who have a sheet -> {modifier, slBonus}
export function weatherOn(a, skill, v, yards = Infinity) {
  const counted = !v || (!!a && boatsAtSea(spaceOf(a)).some((b) => voyageOf(b).aboard.includes(a.id)));
  return counted ? { modifier: 0, slBonus: 0 } : { modifier: E.rainOn(skill, v.weather.rain), slBonus: E.fogOn(skill, v.weather.sight, { yards }) };
}
// A person's test -> tests.js's answer
export async function ask(p, spec, data, v = null) {
  if (p?.crew) return CREW.ask(p, spec, data, v);
  const T = TS(), a = actorOf(p);
  if (!T?.giveTest) throw refuse("the test engine is not loaded in this window: press F5 there");
  const wet = weatherOn(a, spec.skill, v, data.yards ?? Infinity), modifier = (spec.modifier ?? 0) + wet.modifier, slBonus = (spec.slBonus ?? 0) + wet.slBonus;
  if (a) return T.giveTest(a, { ...spec, modifier, slBonus, asker: spec.asker ?? ASK, data });
  const g = await T.rollNPC(null, { target: Math.max(1, (p.target ?? 30) + DIFFICULTY[spec.difficulty] + modifier), who: p.name, why: spec.why, hidden: !!spec.hidden });
  return g.state === "rolled" ? { ...g, result: { ...g.result, sl: g.result.sl + slBonus } } : g;
}
export const whyNot = (g) => (g.state === "away" ? "their player is not in the game" : g.why ?? "no reason given");
export const away = (p) => { const a = actorOf(p); return !!a && !!TS()?.playerAway?.(a); };
// (a big ship's Endeavours and the loading of her guns hold up no sailing: only a part of a Crew Test does)
export const owedHere = (boat) => [...(TS()?.owed?.({ asker: ASK }) ?? []), ...(TS()?.owed?.({ asker: "ship" }) ?? []).filter((e) => e.data?.test)].filter((e) => e.data?.boat === boat.id);
export const resultText = (r) => `${r.roll} against ${r.target}, ${L.signed(r.sl)} SL`;
// "Anna, handling the boat: 23 against 45, +2 SL.", or a Crew Test's own words
export const took = (p, why, r) => r.text ?? `${p.name}, ${why}: ${resultText(r)}.`;
// who owes a test that was asked: "Anna owes a test: x", a crew's "Anna and Bert owe their parts of the Crew Test: x"
export const owes = (p, g, what) => (g.names ? `${L.and(g.names)} owe${g.names.length === 1 ? "s a part" : " their parts"} of the Crew Test: ${what}` : `${p.name} owes a test: ${what}`);

// "Nobody without Sail steers a sailing boat at sea": true for a sheet that has none
export const noSail = (p, how) => how === "sail" && !!actorOf(p) && !trained(actorOf(p), "Sail");
// A Boat Handling Test's skill and what counts on it. push: the skill alone (not a Boat Handling Test, so no Lore (Oceans));
// sea: false on a river, where the ocean's lore is no help. Helpers count up to a Bonus: Strength at the oars, else Agility.
export function handSpec(boat, v, { manoeuvre = false, push = false, sea = true } = {}) {
  const a = actorOf(v.hand), h = hullOf(boat, v.how, v), skill = E.handlingSkill(v.how, { dwarf: h.dwarf }), rough = manoeuvre && E.isRough(v.weather.wind) ? -10 : 0;
  const slBonus = (push ? 0 : h.handling + (E.strait(v.strait)?.sl ?? 0)) + (manoeuvre ? h.man : 0);
  if (v.hand.crew) return { skill, modifier: rough, slBonus };   // each hand's own lore is theirs in the Crew Test, a broken tiller the Helm's alone (ship.js)
  const helpers = v.hands.filter((p) => p.id !== v.hand.id && trained(actorOf(p), skill)).length;
  const cap = a ? Number(a.system?.characteristics?.[v.how === "oars" ? "s" : "ag"]?.bonus) || 0 : 1;
  const modifier = (push || !sea ? 0 : E.oceanBonus(a ? loreOf(a) : 0)) + 10 * Math.min(helpers, cap) + rough + (!push && hullState(boat).rudderless ? STEERLESS : 0);
  return { skill: a ? skillOf(a, skill)?.name ?? skill : skill, modifier, slBonus };
}
// What a rolled test belongs to. The DM's macro runs in the hidden Claude login and the test lands in the table GM's
// window, so a quick player can roll before that login has given everyone else theirs and kept its record: read() is asked
// again for a few seconds.
export async function recordFor(read, has) {
  const end = Date.now() + TEST.wait;
  for (;;) {
    const x = read();
    if ((x && has(x)) || Date.now() >= end) return x ? JSON.parse(JSON.stringify(x)) : null;
    await new Promise((r) => setTimeout(r, 250));
  }
}

// the countdown every player sees (Global Progress Clocks): value null takes it away
export async function countdown(name, value, max, space) {
  const db = globalThis.clockDatabase;
  if (!db?.values) return;
  const label = `${space === "sandbox" ? "Sandbox: " : ""}${name}`;
  try {
    const c = [...db.values()].find((x) => lc(x.name) === lc(label));
    if (value == null) { if (c) await db.delete(c.id); return; }
    if (c) await db.update({ id: c.id, value, max }); else await db.addClock({ name: label, value, max });
  } catch (e) { console.warn("Malus sail | clock", e); }
}
