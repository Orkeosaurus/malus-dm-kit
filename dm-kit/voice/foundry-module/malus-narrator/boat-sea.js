// Malus Narrator: a small boat at sea on a battle map (sailing #132, Build 3; brief project-files/briefs/sailing.md, "the map
// half"). boat.js moves a boat on a map by the river; while a boat of this table is on a voyage (sail.js), every small boat on a
// map with water goes by this file instead: Sea of Claws' Move and wind, a Manoeuvre Test where something was in the way, and the
// sea's own sum when two boats meet.
//   - whose wind: the voyage's under way in this space. Her own last Boat Handling Test and push count for the voyage's boat alone,
//     whose token is linked to her sheet; any other makes her usual speed.
//   - speed: 2 yards a point of Move a Round, and the wind's per cent by the way she is dragged (north is up). A side wind that
//     asks for tacking gives nothing here: a voyage's stretch is where they tack.
//   - code never puts her elsewhere: she stands where she was steered, and a failed Test says what she struck on the way.
// The rules are sail-engine.js's, the words sail-lines.js's (MAP), both pure. It runs in every window that judges a move, and in the
// table GM's for the Test. Campaign-neutral. Tests: tools/test/boat-sea.test.mjs; PC step: dm-kit/build-test/sailing/test-sea-map.mjs.
import * as S from "./sail-engine.js";
import { STEERLESS } from "./boat-engine.js";
import { MAP } from "./sail-lines.js";
import * as Aboard from "./aboard.js";
import * as Land from "./vehicle.js";
import * as Boat from "./boat.js";
import * as Hull from "./boat-wreck.js";
import { gaitOf, hurt, inTurn, moveOf, ratingOf, throwOpen } from "./vehicle-wreck.js";
import { hullOf, handSpec, seaHere, spaceOf, voyageOf, weatherOn } from "./sail-table.js";

const joined = (...lines) => lines.flat().filter(Boolean).join(" ");
const r1 = (n) => Math.round(n * 10) / 10;
let K = null;

// ---------------------------------------------------------------- whose sea, and how she makes her way in it
// -> {v: the voyage whose wind and weather it is, own: her own voyage | null} | null: a river
export function seaOn(v) {
  if (!v?.actor || !v.parent) return null;
  const own = v.actorLink === false ? null : voyageOf(v.actor), sea = own ?? seaHere(spaceOf(v.actor));
  return sea?.weather ? { v: sea, own } : null;
}
// her Move for a way of going, with this much of the wind in it
const moveBy = (v, how, at, pct = 0) => S.speedFor({ m: hullOf(v.actor, how, at.own ?? {}).m, sl: at.own?.last?.sl, push: at.own?.last?.push, pct });
// what the wind makes of her on that way: the per cent it gives with no tacking, or that she cannot go so
const windTo = (at, how, way) => { const e = S.windEffect(at.v.weather.wind, S.windOn(way, at.v.wind).rel, how); return { pct: e.tack ? 0 : e.pct, no: e.batten || e.becalmed }; };
// what she makes in a Round in slack wind, in yards, as boat-engine.js paceOf gives it
export const pace = (v, how, at) => ({ walk: r1(S.yardsFor(moveBy(v, how, at))) });
// (a way on which it leaves her nothing is refused before this counts, notThatWay; the yards of a move are divided by it)
const LEAST = 0.1;
// the wind's share in a move from one point to another, as the river's current has it
export function flow(v, how, from, to, at) {
  const way = S.wayTo(from, to), still = moveBy(v, how, at), w = way ? windTo(at, how, way) : null;
  return w && !w.no && still > 0 ? Math.max(LEAST, moveBy(v, how, at, w.pct) / still) : 1;
}
export function paceWords(v, how, at, name) {
  const by = (way) => { const w = windTo(at, how, way); return w.no ? null : r1(S.yardsFor(moveBy(v, how, at, w.pct))); }, from = at.v.wind;
  return MAP.pace(name, { yards: pace(v, how, at).walk, before: by(S.opposite(from)), against: by(from) });
}
// what the DM hears as she is cast: the better of her ways, before anyone has her in hand
export function placed(v, ways) {
  const at = seaOn(v), how = [...ways].sort((x, y) => moveBy(v, y, at) - moveBy(v, x, at))[0];
  return paceWords(v, how, at, v.name);
}
// "" when she can go somewhere, else why not
export function stuck(v, how, at) {
  const d = Aboard.driver(v);
  if (how === "sail" && d && !Boat.trainedIn(d.actor, "Sail")) return MAP.noSail(Boat.nameOf(d), v.name);
  if (!S.WAYS.every((way) => windTo(at, how, way).no)) return "";
  return at.v.weather.wind === "doldrums" ? MAP.becalmed(v.name) : MAP.storm(v.name);
}
// a way she is steered under sail that the wind forbids -> the line | ""
export function notThatWay(v, how, points, at) {
  const legs = points.slice(1).map((p, i) => S.wayTo(points[i], p)).filter(Boolean).map((way) => windTo(at, how, way)), wind = S.WIND_NAME[at.v.weather.wind];
  if (legs.some((w) => w.no)) return MAP.notThatWay(v.name, wind, at.v.wind);
  return legs.some((w) => !(moveBy(v, how, at, w.pct) > 0)) ? MAP.noWayOn(v.name, wind, at.v.wind) : "";
}

// ---------------------------------------------------------------- the Boat Handling Test at sea
// boat-engine.js handling's shape, for whoever makes it (boat.js helmOf): Lore (Oceans), Man on a Manoeuvre Test, the trained rowers,
// the weather where onDeck does not count it, the strait, what is broken
export function helm(r, who, at, { manoeuvre = true } = {}) {
  const as = { hand: { id: who.actor.id }, hands: r.rowers.map((t) => ({ id: t.actor.id })), how: r.how, weather: at.v.weather, strait: at.v.strait, snagged: !!at.own?.snagged };
  const h = handSpec(r.a, as, { manoeuvre }), wet = weatherOn(who.actor, h.skill, at.v);
  return { skill: h.skill, modifier: h.modifier + wet.modifier, slBonus: h.slBonus + wet.slBonus, why: MAP.whyTest(manoeuvre, r.state.rudderless ? STEERLESS : 0) };
}

// ---------------------------------------------------------------- something in the way
// What lies on the straight line of a move that went round it -> {id, kind, name, yards: how far off it was as she began} | null
function inTheWay(v, from, to, lay) {
  const by = Land.roomFor(v, [from, to], lay).by;
  if (!by || by.kind === "edge") return null;
  const size = K.S_OF(v.parent), per = Number(v.parent.grid?.distance) || 2, n = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / (size / 2));
  let free = 0;
  for (let i = 1; i <= n; i++) {
    const b = Land.roomFor(v, [from, { x: from.x + ((to.x - from.x) * i) / n, y: from.y + ((to.y - from.y) * i) / n }], lay).by;
    if (b && b.kind === by.kind && b.id === by.id) break;
    free = i;
  }
  return { id: by.id ?? null, kind: by.kind, name: by.kind === "token" ? by.name : by.kind === "land" ? MAP.shore : MAP.wall, yards: Math.round((free * per) / 2) };
}
// after a boat was steered along these points (the table GM's window), lay: how she lay as she began: the Manoeuvre Test it asks for
export async function steered(v, path, lay, at) {
  const d = Aboard.driver(v), by = d && path.length > 1 ? inTheWay(v, path[0], path.at(-1), lay) : null;
  if (!by) return;
  const got = await Boat.handle(Boat.rigOn(v), { why: MAP.round(by.name), difficulty: S.avoidAt(by.yards), manoeuvre: true, asker: "boat_avoid", data: { by, move: moveOf(v), sea: at.v.boat } });
  const who = Boat.nameOf(got.who ?? d);
  Aboard.tell(got.state === "owed" ? MAP.avoidOwed(who, v.name, by.name, by.yards) : got.state === "rolled" ? await avoided(v, got.who ?? d, by, got.result, moveOf(v)) : Boat.notGiven(got.who ?? d, "Boat Handling", got), d.actor);
}
async function avoided(v, p, by, result, move) {
  const who = Boat.nameOf(p);
  if (result?.ok) return MAP.clear(who, v.name, by.name);
  return joined(MAP.strikes(who, v.name, by.name, result?.sl ?? 0), await strikes(v, by, move));
}
// the shore and whatever a wall stands for go as the book's shallows; a boat, a cart on a jetty or a great beast as itself
async function strikes(v, by, move) {
  const t = by.id ? v.parent.tokens.get(by.id) : null;
  if (t) return meet(v, t, { move, glancing: true });
  const h = S.hazard("shallows"), lines = [await Hull.hit(v.actor, { damage: S.collide({ from: { m: move }, into: { rating: h.rating } }).from.damage, loc: "hull", why: MAP.striking(by.name) })];
  const n = await throwOpen("1d100", "Aground?", v.name), yes = n <= h.ground;
  lines.push(Boat.B.groundRoll(n, h.ground, yes));
  if (yes) lines.push(await Hull.ground(v.actor, { damage: 0 }));
  return joined(lines);
}

// ---------------------------------------------------------------- two boats meet ("Collisions")
// by, against: the two tillers' Tests, {ok, sl} | null: the one that ran in strikes harder by hers, the other softens it. glancing: she
// did not mean to -> the DM's lines
export async function meet(v, target, { move, by = null, against = null, glancing = false }) {
  const boat = Land.isBoat(target), size = K.boxOf(target), mid = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
  const lie = boat && !glancing ? S.lieOf({ face: Land.faceOf(v), struck: Land.faceOf(target), from: mid(K.boxOf(v)), at: mid(size), length: Math.max(size.w, size.h) }) : null;
  const side = (t, m) => { const h = Land.isBoat(t) ? hullOf(t.actor, Boat.howOf(t) ?? "oars") : null; return h ? { m, t: h.t, w: h.w, ram: h.ram } : { m, rating: ratingOf(t) }; };
  const steer = [[by, "worse"], [against, "softer"]].filter(([x]) => x?.ok).map(([x, want]) => ({ sl: x.sl, want })), going = boat && gaitOf(target) ? moveOf(target) : 0;
  const r = S.collide({ from: side(v, move), into: side(target, going), headOn: lie === "head on", struck: lie, away: lie === "stern", steer }), lines = [MAP.lies(lie)];
  for (const [t, hit, why] of [[target, r.into, MAP.ranInto(v.name)], [v, r.from, MAP.runningInto(target.name)]]) {
    const h = Land.isBoat(t) ? hullOf(t.actor, Boat.howOf(t) ?? "oars") : null;
    if (!hit.damage) lines.push(h?.ram ? MAP.spared(t.name) : "");
    else lines.push(h ? await Hull.hit(t.actor, { damage: hit.damage, ap: hit.ap ? hit.ap + (Number(Land.specOn(t).ap) || 0) : null, loc: "hull", why }) : await hurt(t, `${hit.damage}, roll, the collision`));
  }
  return joined(lines);
}

// ---------------------------------------------------------------- wiring (boat.js initBoat)
export function initBoatSea(kit) {
  K = kit;
  try {
    globalThis.MalusTests?.onResult?.("boat_avoid", ({ entry, actor, result }) => inTurn(async () => {
      const d = entry?.data ?? {}, scene = globalThis.game.scenes.get(d.scene), v = scene?.tokens?.get?.(d.vehicle);
      return v ? avoided(v, { actor, name: actor?.name }, d.by, result, d.move) : { quiet: true };
    }));
  } catch (e) { console.warn("Malus boat | test handlers", e); }
}
