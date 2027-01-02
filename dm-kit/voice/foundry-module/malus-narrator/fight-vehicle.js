// Fights by code (fight.js), a part: A blow at a vehicle in melee (#129): what it counts, who opposes it, how its damage lands, a Critical and 0 Wounds on any vehicle.
// fight.js holds the map of the parts and passes on what other files import.
// WFRP4e 10.1.2 has no such blow (read on the PC, 2026-12-23): the card offers a vehicle Dodge, and the roll throws, since a
// vehicle has no Characteristic but Toughness; applyDamage lets a melee hit through by the Sea of Claws' Size table for
// boats whatever the vehicle, so most hits on a wagon or a craft would do nothing; and a pilot who rolls the defence is taken
// for the one who was hit. The books' ways: vehicle-engine.js.
// A cart, wagon, coach, handcart, chair or litter that code drives (vehicle.js) has more to it (#131 Build 2): its parts, what a
// Critical or 0 Wounds does as it moves, bows that leave the wood as it was, cover for those aboard, its driver's Drive as a
// defence, running someone down. The rules and the hands are vehicle-wreck.js's; this file asks it.
import { blastRating } from "./blast-engine.js";
import { fromWord } from "./air-fight-engine.js";
import { SIZES, vehicleSize } from "./sky-engine.js";
import { L, coverCatches, harmless } from "./vehicle-wreck-engine.js";
import { CALLED_MOD, blowAt, bookOf, sizeDamage, standSL, vehicleCrit, vehicleDown } from "./vehicle-engine.js";
import { rollDefence } from "./fight-attack.js";
import { hurt } from "./fight-harm.js";
import { waitSay } from "./fight-luck.js";
import { resize, sayModifier, vehicleNames } from "./fight-odds.js";
import { G, combatantOf, config, ensureOppose, isDown, isPCActor, isRanged, isVehicle, nameOf, sizeNum, tokenDoc, tokenOf, until, wounds } from "./fight-table.js";

const sky = () => globalThis.MalusSky ?? null;
const onBoard = () => globalThis.MalusAboard ?? null;
const wreck = () => globalThis.MalusVehicle?.wreck ?? null;
// an airship or a War Balloon: her own ways in a fight (air-fight.js, #148 Build 2) | null
const airOf = (actor) => { try { const f = sky()?.journey?.fight; return f && isVehicle(actor) && f.takes(actor) ? f : null; } catch { return null; } };
// the wreck engine, for a land vehicle that code drives; null for any other token
const landOf = (td) => { try { return td && globalThis.MalusVehicle.isLand(td) ? wreck() : null; } catch { return null; } };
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
  const land = landOf(td);
  if (land) return !!land.gaitOf(td);   // what its driver has driven this Turn, or a runaway (#131)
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

// the part of a land vehicle an attack goes for -> {part: "harness" | "wheels" | "seats" | "cargo" | null, called: as in blowAt}.
// The line's word first; else, for a player's own attack, what they picked on their panel ("Aim")
function aimOf(td, { called = null, part = null } = {}, pc = false) {
  const W = landOf(td);
  if (!W || called !== null || !pc) return { called, part: part && W ? W.partOn(td, part) : null };
  const aim = W.aimAt(td.id);
  return { called: aim ? 0 : null, part: aim };
}
// a blow at this vehicle as the books have it: vehicle-engine.js blowAt, and {moving, part, driver: the driver's token id | null}.
// moving, called, part: the DM's words on the line (vehicle-engine.js vehicleWord); without one of moving, what the map shows.
// pc: a player's attack, whose pick on the panel counts
export function blowFacts(td, attacker = null, { moving: said = null, called: word = null, part: at = null, pc = false } = {}) {
  const { called, part } = aimOf(td, { called: word, part: at }, pc);
  const d = driverOf(td), driver = canOppose(d) ? d.token : null;
  const moving = said ?? onTheMove(td, d);
  const aboard = !!attacker && onBoard()?.aboardOf?.(attacker)?.craft === td.id;
  const b = blowAt({ book: bookOn(td, td.actor), moving, called, aboard, driver: driver?.name ?? null });
  return { ...b, moving, part, from: fromWord(at), driver: b.kind === "driver" ? driver.id : null };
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
    const pc = isPCActor(test.actor), b = blowFacts(td, tokenDoc(test.context?.speaker), { ...said, pc });
    o.malusVehicle = b;
    if (pc) landOf(td)?.clearAim(td.id);   // the pick is for one attack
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
// A shot's odds, the same way (#131). At a part of a land vehicle: a called shot, -20 once. At someone sitting on one: what
// its sides take off (Up in Arms), but not while they are Surprised, nor from beside them. Kept on the test (malusShot).
export function shotOdds(test, said = {}) {
  try {
    const o = test?.preData?.options;
    if (o && !o.malusShot && fromWord(said?.part) && isRanged(test.item) && airOf(tokenDoc(test.context?.targets?.[0])?.actor)) {
      o.malusShot = { from: fromWord(said.part) };   // an airship shot at: where from, the DM's word (#148 Build 2)
      return o.malusShot;
    }
    if (!o || o.malusShot || !wreck() || !isRanged(test.item) || test.context?.defending || test.actor?.isOpposing) return null;
    const td = tokenDoc(test.context?.targets?.[0]), W = landOf(td), pc = isPCActor(test.actor);
    let mod = 0, label = "";
    if (W) {
      const { called, part } = aimOf(td, said, pc);
      if (called === null) return null;
      if (pc) W.clearAim(td.id);
      o.malusShot = { part };
      mod = CALLED_MOD - called;
      label = "A called shot at a part of it";
    } else {
      const c = td?.actor?.hasCondition?.("surprised") ? null : wreck().coverFor(td, tokenDoc(test.context?.speaker));
      if (!c) return null;
      o.malusShot = { cover: c.mod, vehicle: c.v.id };
      mod = c.mod;
      label = `Cover aboard ${c.v.name} (Up in Arms)`;
    }
    if (mod) {
      test.preData.testModifier = (Number(test.preData.testModifier) || 0) + mod;
      sayModifier(test, mod, label);
    }
    return o.malusShot;
  } catch (e) { console.warn("Malus fight | a shot at a vehicle or someone on it", e); return null; }
}

// ---------------------------------------------------------------- shots at a land vehicle (#131)
// A river boat, a ship: her own ways (boat-wreck.js, #131 Build 3) | null
const hullOf = (td, actor) => (globalThis.MalusBoat?.shot && bookOn(td, actor) === "boat" ? globalThis.MalusBoat : null);
const FLAMING = /\b(?:fire|flaming|burning|incendiary)\b/i;
// Bullets, arrows, bolts and sling stones do it no Damage (table rule); one that burns, a Blast and Engineering pieces do.
// A creature's Ranged trait is a bow's. -> the line that says so | ""
export function noHarm(A, actor) {
  const td = isVehicle(actor) ? tokenOf(actor) : null, i = A?.item;
  return landOf(td) && isRanged(i) && harmless(shotOf(i)) ? L.noHarm(i.name, td.name) : "";
}
const shotOf = (i) => ({ group: i.type === "trait" ? (/^ranged\b/i.test(i.name) ? "bow" : "") : i.system?.weaponGroup?.value, blast: blastRating(i) > 0, fire: FLAMING.test(`${i.name} ${i.ammo?.name ?? ""}`) });
// The same for a hit about to land, once (fight-settle.js). At a boat a d100 finds where it strikes her (Sea of Claws): someone
// exposed on her may take it, small arms do her timbers nothing, and else that part is kept for a Critical (malusShot)
export async function spared(A, actor, damage) {
  const td = isVehicle(actor) ? tokenOf(actor) : null, hull = td ? hullOf(td, actor) : null, i = A?.item;
  const air = A?.preData?.options ? airOf(actor) : null;
  if (air) {   // an airship: the part it finds, the dice reversed on the column for where it came from (#148 Build 2)
    const o = A.preData.options, at = air.hitPart(actor, { roll: A.result?.roll, from: (isRanged(i) ? o.malusShot : o.malusVehicle)?.from ?? null, attacker: tokenDoc(A.context?.speaker) });
    o.malusShot = { ...(o.malusShot ?? {}), ...at, air: true, craft: td?.id ?? null };
    return "";
  }
  if (!hull || !isRanged(i)) return noHarm(A, actor);
  const shot = shotOf(i), r = await hull.shot(actor, { damage: Number(damage) || 0, what: i.name, small: hull.engine.smallArms(shot) });
  if (!r.text && A.preData?.options) A.preData.options.malusShot = { ...(A.preData.options.malusShot ?? {}), part: r.part };
  return r.text ?? "";
}
// A shot at someone aboard that missed by a hair: their cover takes it, at +0 SL (Up in Arms). -> the line | ""
export async function coverCaught(A, td) {
  const s = A?.preData?.options?.malusShot, v = s?.cover ? td?.parent?.tokens?.get?.(s.vehicle) : null, hull = v && !landOf(v) ? hullOf(v, v.actor) : null;
  if (!(landOf(v) || hull) || !coverCatches({ cover: s.cover, sl: A.result?.SL })) return "";
  const head = L.coverCaught(td.name, v.name), dull = hull ? (hull.engine.smallArms(shotOf(A.item)) ? hull.engine.B.smallArms(A.item.name, v.name) : "") : noHarm(A, v.actor), n = Number(A.item?.system?.Damage ?? A.item?.Damage);
  if (dull) return `${head} ${dull}`;
  return n > 0 ? `${head} ${(await hurt(v, `${n}, roll`)).text}` : `${head} Name what it does to ${v.name} with a "> Damage:" line.`;
}
// the Drive with which the driver of a moving land vehicle may meet a blow at themselves (EiS) -> a defence as rollDefence takes it | null
export function driveDefence(actor) {
  try {
    const item = wreck()?.driveOf(tokenOf(actor));
    return item ? { id: item.id, kind: "drive", name: item.name, skill: item.name, target: Number(item.system?.total?.value) || 0, item } : null;
  } catch (e) { console.warn("Malus fight | a driver's Drive", e); return null; }
}
// "> Attack: <vehicle or its driver> on <token>, ram" -> {text} | {error}
export async function runDown(attacker, target) {
  const W = wreck();
  return W ? W.ramLine(attacker, target) : { error: "no vehicle is driven by code in this window." };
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
    if (isPCActor(who)) { r.waitingFor = who.uuid; waitSay(r, A.context?.speaker?.alias ?? nameOf(A.actor), who, td.name); }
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
// A Critical on it: no table is rolled and nothing goes on its sheet -> the engine's record of it (fight-words.js critText) | null.
// On a land vehicle that code drives its effect is done here (#131): what a hit at that part does, with the blow's Damage,
// then the driver's Drive Test if it was moving. A shot that does the wood no Damage (dull) has its effect at the harness or
// the wheels alone. before: its Wounds before the blow; one that took it to 0 leaves the Drive Test to vehicleAtZero, once.
export async function vehicleCritical(actor, { moving = null, part = null, damage = 0, before = null, dull = false } = {}) {
  const air = airOf(actor);
  if (air) {   // her own Criticals, part by part (#148 Build 2); the Dwarfs book's sudden loss of height still comes with each
    const text = await air.critical(actor, { part }), now = harmFacts(actor, moving);
    return { vehicle: true, on: now.td?.name ?? actor.name, text: [text, now.flying].filter(Boolean).join(" ") };
  }
  const { td, ...f } = harmFacts(actor, moving), name = td?.name ?? actor.name, W = landOf(td);
  if (dull && !["harness", "wheels"].includes(part)) return null;
  const hull = f.book === "boat" ? hullOf(td, actor) : null;
  if (hull) return { vehicle: true, on: name, text: String(await hull.critical(actor, { loc: part })) };   // drawn and put on her sheet (#131 Build 3)
  const done = W ? [part ? await W.critAt(td, { part, damage, moving: f.moving }) : ""] : null;
  if (W && !dull && (wounds(actor) > 0 || before === 0)) done.push(await W.steady(td, { moving: f.moving }));
  let rails = "";   // a Mining Carriage leaves its rails (#214 Build 2, sky.js)
  try { rails = td ? (await sky()?.derail?.(td)) ?? "" : ""; } catch (e) { console.warn("Malus fight | a derailing", e); }
  return { vehicle: true, on: name, text: [vehicleCrit({ name, ...f, done: done && done.filter(Boolean).join(" ") }), rails].filter(Boolean).join(" ") };
}
// the Critical the system calls for at 0 Wounds: on a vehicle only a boat's, and only once it was there already (Sea of Claws:
// every hit after 0 Wounds; the hit that takes it there has a line of its own, vehicleAtZero)
export const critAtZero = (actor, before) => !isVehicle(actor) || (before <= 0 && bookOn(tokenOf(actor), actor) === "boat");
// an airship's own: every hit once her Wounds are 0 is a Critical on the part it strikes, whatever the system calls for
export const airAtZero = (actor, before) => !!airOf(actor)?.atZero(actor, before);
// a hit that has landed on her: the part it struck, and a flaming one on the hull sets her coal alight -> the line | ""
export async function airHit(actor, A, lost) {
  const air = airOf(actor), i = A?.item, at = A?.preData?.options?.malusShot;
  if (!air || !i || !at?.air) return "";
  try { return [air.told(actor, at), await air.hit(actor, { part: at.part ?? null, lost, flaming: shotOf(i).fire, what: i.name })].filter(Boolean).join(" "); }
  catch (e) { console.warn("Malus fight | a hit on an airship", e); return ""; }
}
// 0 Wounds: never Prone; down on the tracker where the book has it out of the fight
export async function vehicleAtZero(actor, notes, moving = null) {
  const { td, ...f } = harmFacts(actor, moving), W = landOf(td);
  const end = vehicleDown({ name: td?.name ?? actor.name, ...f, done: W ? await W.steady(td, { moving: f.moving }) : null, air: !!airOf(actor) });
  notes.push(end.text);
  const cb = end.down ? combatantOf(td) : null;
  if (cb && !cb.defeated) { try { await cb.update({ defeated: true }); } catch {} }
}
