// Fights by code (fight.js), a part: A blow at a vehicle in melee (#129): what it counts, who opposes it, how its damage lands, a Critical and 0 Wounds on any vehicle.
// fight.js holds the map of the parts and passes on what other files import.
// WFRP4e 10.1.2 has no such blow (read on the PC, 2026-12-23): the card offers a vehicle Dodge, and the roll throws, since a
// vehicle has no Characteristic but Toughness; applyDamage lets a melee hit through by the Sea of Claws' Size table for
// boats whatever the vehicle, so most hits on a wagon or a craft would do nothing; and a pilot who rolls the defence is taken
// for the one who was hit. The books' ways: vehicle-engine.js.
import { SIZES, vehicleSize } from "./sky-engine.js";
import { blowAt, bookOf, sizeDamage, standSL, vehicleCrit, vehicleDown } from "./vehicle-engine.js";
import { rollDefence } from "./fight-attack.js";
import { resize, sayModifier, vehicleNames } from "./fight-odds.js";
import { G, combatantOf, config, ensureOppose, isDown, isPCActor, isRanged, isVehicle, sizeNum, tokenDoc, tokenOf, until } from "./fight-table.js";

const sky = () => globalThis.MalusSky ?? null;
const onBoard = () => globalThis.MalusAboard ?? null;
// did this token move since its own last Turn in the fight began? (Foundry keeps a fighter's path, move-limit.js keeps it a
// Round; a path left from a fight that is over says nothing)
function moved(td) {
  if (!combatantOf(td)) return false;
  const h = [...(td?.movementHistory ?? td?._source?._movementHistory ?? [])];
  return h.some((w) => w.x !== h[0].x || w.y !== h[0].y || (Number(w.elevation) || 0) !== (Number(h[0].elevation) || 0));
}
// who steers it: {token, item: their skill | null} | null (aboard.js: the vehicles whose controls it knows)
export const driverOf = (td) => { try { return onBoard()?.driverOf?.(td) ?? null; } catch { return null; } };
// is the vehicle moving, as the map has it? Its own path, or its pilot's, who is carried with it: the craft may be on no
// tracker, or have had its own Turn since. The steps a pilot took to get on are not the craft's (aboard.js keeps where it stood)
function onTheMove(td, d = driverOf(td)) {
  if (!td) return false;
  if (moved(td)) return true;
  // its stored place, not td.x: in the table's window, covered, td.x stays one move behind (#131, PC run 1)
  const at = d ? onBoard()?.aboardOf?.(d.token)?.at : null, now = td._source ?? td;
  return moved(d?.token) && !(at && at.x === now.x && at.y === now.y && at.e === (Number(now.elevation) || 0));
}
// a PC at 0 Wounds is Prone, not out (Core p. 172), and defends as in any attack; an NPC there is down on the tracker
const canOppose = (d) => {
  const a = d?.token?.actor;
  return !!a && !!d.item && !["unconscious", "surprised", "dead"].some((c) => a.hasCondition?.(c)) && (isPCActor(a) || !isDown(d.token));
};
const bookOn = (td, actor) => bookOf(vehicleNames(td ?? { actor }), actor?._stats?.compendiumSource ?? actor?._source?._stats?.compendiumSource);

// a blow at this vehicle as the books have it: vehicle-engine.js blowAt, and {moving, driver: the driver's token id | null}.
// moving, called: the DM's words on the line (vehicle-engine.js vehicleWord); without one of moving, what the map shows
export function blowFacts(td, attacker = null, { moving: said = null, called = null } = {}) {
  const d = driverOf(td), driver = canOppose(d) ? d.token : null;
  const moving = said ?? onTheMove(td, d);
  const aboard = !!attacker && onBoard()?.aboardOf?.(attacker)?.craft === td.id;
  const b = blowAt({ book: bookOn(td, td.actor), moving, called, aboard, driver: driver?.name ?? null });
  return { ...b, moving, driver: b.kind === "driver" ? driver.id : null };
}
// a Size the books give (sky-engine.js vehicleSize) as the system counts them, 0 Tiny to 6 Monstrous
const sizeOf = (s) => SIZES.findIndex((x) => x.key === s.key);
// The blow's odds, once the system set the roll up (afterSetup, every window): the facts kept on the test (malusVehicle: the
// engine and the driver's player read them there), a moving vehicle's or a called shot's -20, and Size: +10 for the smaller of the two in
// melee (Core p. 341), +20 from a mount bigger than it (Core p. 163), by the Size the books give the vehicle; the system's is
// by the Sea of Claws' Lengths, right for a boat.
export function blowOdds(test, said = {}) {
  try {
    const o = test?.preData?.options;
    if (!o || o.malusVehicle || isRanged(test.item) || test.context?.defending || test.actor?.isOpposing) return null;
    const td = tokenDoc(test.context?.targets?.[0]);
    if (!isVehicle(td?.actor)) return null;
    const b = blowFacts(td, tokenDoc(test.context?.speaker), said);
    o.malusVehicle = b;
    if (b.book !== "boat") {
      const s = vehicleSize(vehicleNames(td)), n = sizeOf(s), mount = test.actor?.isMounted ? test.actor.mount : null;
      resize(test, td.actor, (sizeNum(test.actor) < n ? 10 : 0) + (sizeNum(mount) > n ? 20 : 0), `Attacking a target of ${s.name} Size: ${s.why}`);
    }
    if (b.mod) {
      test.preData.testModifier = (Number(test.preData.testModifier) || 0) + b.mod;
      sayModifier(test, b.mod, b.book === "land" && b.moving ? "A moving vehicle (Enemy in Shadows Companion)" : "A called shot at a part of it");
    }
    return b;
  } catch (e) { console.warn("Malus fight | a blow at a vehicle", e); return null; }
}

// ---------------------------------------------------------------- the blow itself
// How this attack on td is resolved when it is a blow at a vehicle, the same in every window: what blowOdds kept on the
// test, else (a roll made before it had a target: the sheet-rolled attack kept, a touch) worked out here. null: it is none
export function blowOf(A, td) {
  if (!isVehicle(td?.actor) || isRanged(A?.item)) return null;
  const kept = A?.preData?.options?.malusVehicle;
  if (kept) return kept;
  const b = blowFacts(td, tokenDoc(A?.context?.speaker));
  return b.mod ? { ...b, why: `${b.why} (its ${b.mod} was not in this roll, made before it had a target)` } : b;
}
// the driver who opposes it -> {token, opt: the defence as rollDefence takes it} | null: nobody does
export function driverDefence(A, td) {
  try {
    const b = blowOf(A, td), d = b?.kind === "driver" ? driverOf(td) : null;
    if (!canOppose(d) || d.token.id !== b.driver) return null;
    return { token: d.token, opt: { id: d.item.id, kind: "drive", name: d.item.name, skill: d.item.name, target: Number(d.item.system?.total?.value) || 0, item: d.item } };
  } catch (e) { console.warn("Malus fight | a vehicle's driver", e); return null; }
}
// the system's own stand-in for a defender who does not roll, with the SL the book gives it. (Its target counts only on a
// tie, which the attacker then wins: 1, since the system reads 0 as none and takes the vehicle's Toughness)
function standIn(actor, sl, target = 1) {
  const t = new (G().wfrp4e.rolls.CharacteristicTest)({ item: "ws", SL: sl, target: target || 1, roll: 0, unopposed: true }, actor);
  t.initializeResult?.();
  return t;
}
// onHandler's part for a blow at a vehicle: its driver rolls (a PC's by their own player: Rule Zero), or the system resolves it
// with nobody rolling. r: the engine's record; its blow says how settle() reads the result
export async function meetBlow(id, r, A, td) {
  const b = r.blow = blowOf(A, td), d = r.free ? null : driverDefence(A, td);
  await until(() => td.actor.flags?.oppose, 3000);
  if (d) {
    const who = d.token.actor;
    await ensureOppose(who, id);   // so their roll from the sheet is the defence too
    if (isPCActor(who)) r.waitingFor = who.uuid;
    else await rollDefence(who, d.opt, id, { open: true });
    return;
  }
  r.unopposed = b.kind !== "driver" ? b.why : r.free ? "a free attack" : "it is moving, and its driver cannot oppose the blow now";
  await ensureOppose(td.actor, id);
  const h = G().messages.get(id).system.opposedHandler;
  const sl = standSL(b.kind, { sl: A.result?.SL, success: A.result?.outcome === "success" });
  if (sl !== null) {   // the handler makes its stand-in anew at each read, at +0 SL: this one, kept, for this one sum
    const D = standIn(td.actor, sl);
    Object.defineProperty(h, "defenderTest", { configurable: true, get: () => D });
  }
  await h.resolveUnopposed();
}
// A blow the driver opposed and lost: the system worked its damage out on the driver (their Size, their hit table, what works
// on a vehicle left out). The same sum once more on the vehicle, at the driver's SL; and a larger attacker's Size, which the
// system leaves out against any vehicle. -> the opposed test whose result counts, or one like it: {attackerTest, result}
export async function onTheVehicle(ot, td) {
  const D = ot.defenderTest;
  if (ot.result?.winner !== "attacker" || !D) return ot;
  let sum = ot;
  if (!D.context?.unopposed) {
    const t = new ot.constructor(ot.attackerTest, standIn(td.actor, Number(D.result?.SL) || 0, Number(D.result?.target)));
    await t.evaluate();
    if (t.result?.winner === "attacker") sum = t;
  }
  return sized(sum, td);
}
function sized(ot, td) {
  const A = ot.attackerTest, r = ot.result, was = r.damage?.value, steps = stepsLarger(A, td);
  if (steps < 1 || was === null || was === undefined || blowOf(A, td)?.book === "boat") return ot;
  const s = sizeDamage({ damage: was, steps, sl: Number(r.breakdown?.opposedSL ?? r.differenceSL) || 0, roll: A.result?.roll, had: r.breakdown });
  const sizeNote = s.damage === was ? "" : `${A.context?.speaker?.alias ?? A.actor?.name} is ${steps} step${steps === 1 ? "" : "s"} larger than ${td.name}: ${s.how} (Core p. 341).`;
  return { attackerTest: A, defenderTest: ot.defenderTest, result: { ...r, damaging: true, damage: { ...r.damage, value: s.damage }, sizeNote } };
}
// how many Sizes larger the attacker is (A.size: a charging rider's is the mount's), none for a Swarm, as the system has it
function stepsLarger(A, td) {
  try {
    if (A.actor?.has?.(G().i18n.localize("NAME.Swarm"))) return 0;
    return (config().actorSizeNums?.[A.size] ?? sizeNum(A.actor)) - sizeOf(vehicleSize(vehicleNames(td)));
  } catch (e) { console.warn("Malus fight | a vehicle attacked, the two Sizes", e); return 0; }
}
// Its harm. A boat's by the system's own way, the Size table and all; on any other vehicle without the opposed test, since
// that is what brings the table in: its Toughness Bonus alone, the weapon's Qualities handed over
export async function harmVehicle(actor, dmg, { ot, book }) {
  if (book === "boat") return actor.applyDamage(dmg, { opposedTest: ot });
  const A = ot.attackerTest, weaponProperties = globalThis.foundry.utils.deepClone(A.item?.properties ?? {});
  if (ot.result?.damaging && weaponProperties.flaws) delete weaponProperties.flaws.undamaging;
  return actor.applyDamage(Math.max(1, dmg), { sourceTest: A, loc: "body", weaponProperties });
}
export const tooSmall = (attacker, boat) => `${attacker} is too small to harm a boat of ${boat}'s Size (Sea of Claws, Size Comparison Table).`;

// ---------------------------------------------------------------- harm to a vehicle, however it came (fight-harm.js)
// {book, moving, flying} of a vehicle's sheet, by its token on the players' map. moving: what the blow went by, the DM's word
// with it; null (a shot, a spell, "> Damage:"): what the map shows
function harmFacts(actor, moving = null) {
  const td = tokenOf(actor);
  let flying = "";
  try { flying = sky()?.critLine?.(td) ?? ""; } catch {}
  return { td, book: bookOn(td, actor), moving: moving ?? onTheMove(td), flying };
}
// a Critical on it: no table is rolled and nothing goes on its sheet -> the engine's record of it (fight-words.js critText)
export function vehicleCritical(actor, moving = null) {
  const { td, ...f } = harmFacts(actor, moving), name = td?.name ?? actor.name;
  return { vehicle: true, on: name, text: vehicleCrit({ name, ...f }) };
}
// the Critical the system calls for at 0 Wounds: on a vehicle only a boat's, and only once it was there already (Sea of Claws:
// every hit after 0 Wounds; the hit that takes it there has a line of its own, vehicleAtZero)
export const critAtZero = (actor, before) => !isVehicle(actor) || (before <= 0 && bookOn(tokenOf(actor), actor) === "boat");
// 0 Wounds: never Prone; down on the tracker where the book has it out of the fight
export async function vehicleAtZero(actor, notes, moving = null) {
  const { td, ...f } = harmFacts(actor, moving), end = vehicleDown({ name: td?.name ?? actor.name, ...f });
  notes.push(end.text);
  const cb = end.down ? combatantOf(td) : null;
  if (cb && !cb.defeated) { try { await cb.update({ defeated: true }); } catch {} }
}
