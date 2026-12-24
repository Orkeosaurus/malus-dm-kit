// Malus Narrator: driven vehicles in a fight, in Foundry (#131, Build 2; brief project-files/briefs/driven-vehicles.md, "A
// driver's fight"). The rules are vehicle-wreck-engine.js (pure, tools/test/vehicle-wreck-engine.test.mjs); this file is
// their hands, through mount.js's own (the kit K it is handed), aboard.js and vehicle.js.
//   - Out of Control (runaway): kept on the vehicle's token, world.malusVehicle.loose. On its old driver's turn code carries
//     it straight on with everyone aboard: Dustin's exception to "code never moves a PC", as on a bolting mount. A player
//     has Jump off and Get it in hand; the DM "> Do: in hand <vehicle>" (do.js).
//   - Damaged, Broken, Crash: on its sheet; the dice rolled in the open, each person's harm by the fight engine (hurt).
//   - what a Critical at a part does (critAt), the driver's -20 Drive after one or at 0 Wounds (steady), a failed Run
//     (runFailed), the Vehicle Mishap table on a map (mishap): asked by fight-vehicle.js and vehicle.js.
//   - running someone down (ram): the driver's player by their button, an NPC driver by "> Attack: Coach on Goblin, ram".
//   - the tracker: no line for a vehicle or an animal in harness; one cut loose that will fight gets one.
//   - a frightened animal in harness bolts with the vehicle; an Ablaze vehicle burns at each Round's end.
// All of it runs in the table GM's window, but the player's own click (press) and the refusal of a hand's add to the tracker.
// What it does comes back as the DM's lines; whoever asked tells them. Campaign-neutral: no scene, actor or player name here.
// Proved in the PC step (dm-kit/build-test/vehicles/test-wrecks.mjs).
import * as W from "./vehicle-wreck-engine.js";
import * as V from "./vehicle-drive.js";
import * as ME from "./mount-engine.js";
import * as Aboard from "./aboard.js";
import * as Land from "./vehicle.js";
import * as Road from "./vehicle-road.js";
import { traitsOf } from "./mount-fight.js";
import { isFight } from "./rounds-engine.js";
import { drove, droveOf, fightOf, historyLegs, legsOf, yards as giveYards } from "./move-limit.js";
import { opposedOutcome } from "./tests-engine.js";

export const OPS = new Set(["vjump", "vhand", "vram", "vaim"]);
const L = W.L;
const ALIAS = "Your vehicle";
const G = () => globalThis.game;
const tests = () => globalThis.MalusTests;
const fights = () => globalThis.MalusFight;
const first = ME.first;
const T = { dice: [], log: [] };       // the PC step's: dice to come, and what this window did
let K = null;

const say = (...lines) => lines.flat().filter(Boolean).join(" ");
const tell = (line, v) => { if (line) { note("told", { line: line.slice(0, 400) }); Aboard.tell(line, v?.actor); } };
const note = (what, more = {}) => { T.log.push({ at: Date.now(), what, ...more }); if (T.log.length > 60) T.log.shift(); };
const flagOf = (v) => v?.flags?.world?.[V.FLAG] ?? {};
export const looseOf = (v) => flagOf(v).loose ?? null;
const live = (td) => td?.parent?.tokens?.get?.(td.id) ?? td;
const has = (a, id) => { try { return !!(a?.statuses?.has?.(id) || a?.hasCondition?.(id)); } catch { return false; } };
const level = (a, id) => { try { return has(a, id) ? Number(a.hasCondition?.(id)?.conditionValue ?? 1) || 1 : 0; } catch { return 0; } };
const named = (td) => Aboard.nameOf(td);
const num = (x) => Number(x?.value ?? x) || 0;
const tbOf = (a) => Number(a?.system?.characteristics?.t?.bonus) || 0;
const woundsOf = (a) => num(a?.system?.status?.wounds);
const sceneOf = (c) => c?.scene ?? G()?.scenes?.get?.(c?.sceneId) ?? null;
const fightOn = (scene) => [...(G()?.combats ?? [])].find((c) => c.started && isFight(c) && sceneOf(c)?.id === scene?.id) ?? null;
const lineOf = (c, id) => [...(c?.turns ?? c?.combatants ?? [])].findIndex((x) => (x.tokenId ?? x.token?.id) === id);
const combatantOf = (c, id) => [...(c?.turns ?? c?.combatants ?? [])][lineOf(c, id)] ?? null;
const turnToken = (c) => { const cb = c?.combatant ?? [...(c?.turns ?? c?.combatants ?? [])][c?.turn] ?? null; return cb?.tokenId ?? cb?.token?.id ?? null; };
const turnKey = (c) => `${c.id}:${c.round}:${c.turn}`;
const isLoose = (v) => !!looseOf(v);
// who can still hold the reins: a PC at 0 Wounds is Prone, not out (Core p. 172); an NPC there is down
const isDown = (td) => has(td?.actor, "dead") || has(td?.actor, "unconscious") || (!K.playsPC(td?.actor) && !(woundsOf(td?.actor) > 0));
const able = (td) => !!td?.actor && !K.gone(td) && !isDown(td) && !has(td.actor, "surprised");
const isBig = (td) => noLine(td) || ME.sizeStep(K.sizeOf(td.actor)) >= ME.sizeStep("lrg");

// ---------------------------------------------------------------- dice and harm
// dice in the open -> their sum. forced: the PC step's own numbers, one a throw, which roll and post nothing
async function throwOpen(formula, flavor, alias) {
  if (T.dice.length) return T.dice.shift();
  const r = await new globalThis.Roll(formula).evaluate();
  try { await r.toMessage({ flavor, speaker: { alias }, flags: { "malus-narrator": { machine: true } } }); } catch { /* the number stands */ }
  return Number(r.total) || 1;
}
// dice only the DM hears of: a runaway's Rounds, whom half a blow's Damage finds
async function throwHidden(sides) { return T.dice.length ? T.dice.shift() : Number((await new globalThis.Roll(`1d${sides}`).evaluate()).total) || 1; }
// harm by the ordinary damage path (fight-harm.js hurt): armour, Fortune's window, Critical Wounds, 0 Wounds -> its line
async function hurt(who, words) {
  const r = await fights()?.hurt?.(who, words);
  return r?.text ?? `${who.name}: put it on with "> Damage: ${who.name}, ${words}".`;
}
// what stays on its sheet until it is mended: the worse of the two
export async function setHarm(a, harm) {
  if (!a || V.HARMS.indexOf(harm) <= V.HARMS.indexOf(V.stateOf(Land.flagOf(a)).harm)) return;
  await a.update({ [`flags.world.${V.FLAG}`]: { ...Land.flagOf(a), harm } });
}
// a person off it, on the nearest free ground (where they are when there is none). -> their token
async function setDown(td, v) {
  const scene = v.parent, me = K.boxOf(live(td)), off = new Set([v.id, td.id]);
  const taken = [...scene.tokens].filter((t) => !off.has(t.id) && !K.gone(t) && !(Aboard.elev(t) > 0) && Aboard.aboardOf(t)?.craft !== v.id).map(K.boxOf);
  const spot = ME.freeBeside({ box: K.boxOf(v), size: { w: me.w, h: me.h }, S: K.S_OF(scene), bounds: K.boundsOf(scene), taken, walls: K.wallsOf(scene), rings: 6 });
  await Aboard.leave(td, v);
  if (spot) await Aboard.put(live(td), { x: spot.x, y: spot.y, elevation: 0 });
  return live(td);
}
const over = (v) => Aboard.keep(live(v), { loose: undefined }).then(() => { pending.delete(v.id); });   // no longer a runaway

// ---------------------------------------------------------------- the mishaps (EiS, "Out of Control!" to "Crash!")
// r: what is hurt: {a: its sheet, name, v: its token | null (a journey), people: [tokens, or {actor, name}], driver}
export const rigOn = (v) => ({ a: v.actor, name: v.name, v, people: Aboard.people(v), driver: Aboard.driver(v) });
const nameOf = (p) => (K.playsPC(p.actor) ? first(p.name) : p.name);
export async function crash(r) {
  if (r.v && isLoose(r.v)) await over(r.v);
  await setHarm(r.a, "crashed");
  const lines = [], own = await throwOpen("2d10", "Crash! 2d10 less its Toughness Bonus", r.name);
  lines.push(await hurt({ ...tokenLike(r), actor: r.a }, `${own}, the crash`));
  const down = [];
  for (const p of r.people) down.push(r.v ? await setDown(p, live(r.v)) : p);
  if (r.v) lines.push(L.thrownOut(down.map(nameOf)));
  for (const p of down) lines.push(await hurt(p, `${await throwOpen("2d10", "Crash! 2d10 less Toughness Bonus and Armour", p.name)}, roll, the crash`));
  return L.crash(r.name, say(lines));
}
// the vehicle's own token for the fight engine, or its sheet's name on a journey
const tokenLike = (r) => (r.v ? { id: r.v.id, name: r.name, parent: r.v.parent } : { name: r.name });
export async function broken(r) {
  if (r.v && isLoose(r.v)) await over(r.v);
  await setHarm(r.a, "broken");
  const lines = [await hurt({ ...tokenLike(r), actor: r.a }, `${await throwOpen("1d10", "Broken: 1d10 less its Toughness Bonus", r.name)}, what broke`)];
  for (const p of r.people) lines.push(await hurt(live(p), "1, ignores armour and toughness, shaken"));
  if (r.driver && !V.byPeople(Land.specOf(r.a))) lines.push(await holdOn(r));
  return L.broken(r.name, say(lines));
}
// Broken: the driver lets go of the reins in time, or is pulled off and dragged
async function holdOn(r) {
  const who = nameOf(r.driver), a = r.driver.actor;
  const got = await give(a, W.HOLD_ON, { why: `letting go of the reins of ${r.name} in time`, asker: "vehicle_hold", data: { scene: r.v?.parent?.id ?? null, vehicle: r.v?.id ?? null, who: r.driver.id ?? null, actor: a.uuid, name: r.name, move: moveOf(r.v) } });
  if (got.state === "rolled") return got.result.ok ? L.held(who) : pulledOff({ td: r.driver, v: r.v, move: moveOf(r.v) });
  return got.state === "owed" ? L.holdOwed(who, r.name) : notGiven(who, "Athletics", got);
}
async function pulledOff({ td, v, move }) {
  const p = v && Aboard.on(live(td))?.id === v.id ? await setDown(td, live(v)) : td;
  const fell = await hurt(p, "fall of 1 yard");
  for (const c of ["prone", "entangled"]) if (!has(p.actor, c)) { try { await p.actor.addCondition?.(c); } catch (e) { console.warn("Malus vehicle | dragged", e); } }
  return L.dragged(nameOf(p), move || "its Movement", fell);
}
// the Vehicle Mishap table, rolled in the open and done. fast: it was going faster than a walk
export async function mishap(r, fast) {
  const got = await Road.drawMishap(fast);
  if (!got?.m) return L.mishapUnread(got);
  const head = L.mishap(got.roll, got.m.name);
  if (got.m.key === "crash") return say(head, await crash(r));
  if (got.m.key === "broken") return say(head, await broken(r));
  if (got.m.key === "damaged") { await setHarm(r.a, "damaged"); return say(head, L.damaged(r.name)); }
  return say(head, r.v ? await runaway(r.v, { why: "a mishap" }) : V.CONTROL_SAYS);
}
const notGiven = (who, skill, got) => `${who}'s ${skill} Test could not be given (${got.state === "away" ? "their player is not in the game" : got.why ?? "no reason given"}).`;
// a test: a PC's owed in their player's window, anyone else's rolled now
async function give(actor, spec, more) {
  const t = tests();
  if (!t?.giveTest) return { state: "failed", why: "the test engine is not loaded in the table's window" };
  return (await (K.playsPC(actor) ? t.giveTest(actor, { ...spec, ...more }) : t.rollNPC(actor, { ...spec, why: more.why }))) ?? { state: "failed", why: "no answer" };
}
const drive = (d, v, spec, o) => Land.giveDrive(d.actor, v.name, { difficulty: spec.difficulty, penalty: Land.loadOf(v).penalty, ...o, data: { scene: v.parent.id, vehicle: v.id, who: d.id, ...(o.data ?? {}) } });

// ---------------------------------------------------------------- how it goes just now
// the pace its driver has driven since their Turn began, or the runaway's own -> {pace, yards: a Round of it} | null: standing
export function gaitOf(v) {
  const l = looseOf(v);
  if (l) return { pace: l.pace, yards: l.yards };
  const d = Aboard.driver(v), c = d ? fightOf(d) : null, y = c ? droveOf(d, c).yards : 0, paces = Land.pacesOf(v);
  if (!(y > 0)) return null;
  const pace = flagOf(v).walks === `${c.id}:${c.round}` ? "walk" : V.paceFor(y, paces) ?? "run";
  return { pace, yards: paces[pace] ?? y };
}
export const fastNow = (v) => { const g = gaitOf(v); return !!g && g.pace !== "walk"; };
// the Move that counts in a collision: its slowest animal's, or what a runaway without a team still has
export function moveOf(v) {
  const l = looseOf(v), own = v ? Land.runOf(v) / 4 : 0;
  return Math.round(own || (l ? l.yards / { walk: 2, trot: 3, run: 4 }[l.pace] : 0));
}

// ---------------------------------------------------------------- Out of Control
// bolt: a frightened animal drags it off, from standing too, as fast as it goes; gait: how it went, when its team is already off
// -> the DM's line ("" when it stands, or is a runaway already)
export async function runaway(v0, { why, bolt = false, gait = null } = {}) {
  const v = live(v0), harm = Land.harmOf(v);
  if (isLoose(v) || harm === "broken" || harm === "crashed" || V.byPeople(Land.specOn(v))) return "";
  const paces = Land.pacesOf(v), most = ["run", "trot", "walk"].find((p) => paces[p] > 0), g = bolt && most ? { pace: most, yards: paces[most] } : gait ?? gaitOf(v);
  if (!g) return "";
  const n = await throwHidden(10), d = Aboard.driver(v), c = fightOn(v.parent), at = d ? lineOf(c, d.id) : -1;
  await Aboard.keep(v, { loose: W.looseNow({ n, ...g, combat: c?.id ?? null, round: c?.round ?? 0, driver: d?.id ?? null, why, began: at < 0 || at <= (Number(c?.turn) || 0) }) });
  if (d && isDown(d)) await Aboard.letGo(live(v));
  note("runaway", { vehicle: v.name, why, n, ...g });
  for (const p of Aboard.people(live(v))) if (K.playsPC(p.actor)) await K.whisper(p.actor, L.loosePlayer(v.name), ALIAS);
  K.drawSoon();
  return c ? L.loose({ v: v.name, why, ...g, n, driver: at >= 0 && !combatantOf(c, d.id)?.defeated ? named(d) : null }) : L.looseNoFight({ v: v.name, why, ...g, n });
}
const pending = new Map();   // vehicle token id -> {combat, key}: a PC with its reins, waited for until their turn ends
async function inHand(v, td) {
  const team = Land.teamOf(v), calmed = [];
  await over(v);
  for (const t of team) {   // a frightened animal is calm again: the same as a bolting mount's
    const n = level(t.actor, "broken");
    if (n) { try { await t.actor.removeCondition?.("broken", n); calmed.push(t.name); } catch (e) { console.warn("Malus vehicle | Broken", e); } }
  }
  K.drawSoon();
  note("in hand", { vehicle: v.name, who: td?.name ?? null });
  return L.inHand(td ? named(td) : null, v.name, team.length > 0, calmed);
}
// a Round of it: straight on, over whoever is small, up to what is solid. -> the DM's lines
async function goOn(v0, c) {
  const v = live(v0), l = looseOf(v);
  if (!l) return "";
  pending.delete(v.id);
  const face = Land.faceOf(v), move = moveOf(v);
  const r = W.straightOn({ box: K.boxOf(v), spec: Land.specOn(v), face, yards: l.yards, team: Land.teamOf(v).length, perSquare: Number(v.parent?.grid?.distance) || 2, ...Land.around(v) });
  const struck = !!r.hit && r.hit.kind !== "edge", after = W.looseAfter(l, { round: c?.round ?? l.last, struck });
  await Aboard.keep(v, { loose: after.loose });
  if (r.yards) { await Aboard.put(live(v), { x: r.box.x, y: r.box.y, elevation: Aboard.elev(v) }); await Aboard.carry(live(v)); }
  note("ran on", { vehicle: v.name, yards: r.yards, hit: r.hit, over: r.over.map((t) => t.name), left: after.loose.n });
  const lines = [L.goesOn({ v: v.name, yards: r.yards, face, over: r.over.map((t) => t.name), hit: r.hit || after.strikes ? L.strikesWhat(r.hit) : "", left: after.strikes ? 0 : after.loose.n })];
  for (const t of r.over) lines.push(await inItsWay(live(v), v.parent.tokens.get(t.id), move));
  if (!after.strikes) return say(lines, r.hit ? L.atEdge(v.name) : "");
  const into = r.hit?.id ? v.parent.tokens.get(r.hit.id) : null;
  if (into?.actor) lines.push(await hurt(into, `${W.ramDamage({ rating: ratingOf(v), move })}, roll, struck by ${v.name}`));
  await over(v);
  if (W.strikes(l.pace) === "crash") lines.push(await crash(rigOn(live(v))));
  else { await setHarm(v.actor, "damaged"); lines.push(L.damaged(v.name)); }
  return say(lines);
}
const ratingOf = (v) => W.ratingOf({ tb: tbOf(v.actor), wounds: woundsOf(v.actor) });

// ---------------------------------------------------------------- whose turn it is (the table GM's window)
let busy = Promise.resolve();
// one thing after another: a hook's work and a click's never cross
const inTurn = (fn) => { const done = busy.then(fn); busy = done.catch((e) => { note("failed", { error: String(e?.message ?? e) }); console.warn("Malus vehicle | a wreck", e); }); return done; };
const burned = new Map();    // a fight -> the Round its fires last burned for
function onUpdateCombat(c, changed) {
  if (!K.tableGM() || !isFight(c) || !c.started || !("turn" in (changed ?? {}) || "round" in (changed ?? {}))) return;
  inTurn(() => turnChanged(c, "round" in changed)).catch(() => {});
}
export async function turnChanged(c, round = false) {
  const scene = sceneOf(c);
  if (!scene) return;
  const lands = () => [...scene.tokens].filter((t) => !K.gone(t) && Land.isLand(t));
  for (const t of lands().flatMap(Land.teamOf)) seen.set(t.id, woundsOf(t.actor));
  for (const [id, w] of [...pending]) if (w.combat === c.id && w.key !== turnKey(c)) { const v = scene.tokens.get(id); pending.delete(id); if (v && isLoose(v)) tell(await goOn(v, c), v); }
  if (round && c.round > (burned.get(c.id) ?? 1)) { burned.set(c.id, c.round); for (const v of lands()) if (level(v.actor, "ablaze")) tell(await burn(v), v); }
  for (const v of lands().filter(isLoose)) {
    let l = looseOf(v);
    if (l.combat !== c.id) { l = { ...l, combat: c.id, last: c.round }; await Aboard.keep(v, { loose: l }); }   // it broke away before this fight began
    const d = l.driver ? combatantOf(c, l.driver) : null, turn = turnToken(c);
    if (!W.looseDue(l, { combat: c.id, round: c.round, turn, driverIn: !!d && !d.defeated })) continue;
    const held = Aboard.driver(v);
    if (!held || held.id !== turn || !able(held)) { tell(await goOn(v, c), v); continue; }
    if (K.playsPC(held.actor)) {
      pending.set(v.id, { combat: c.id, key: turnKey(c) });
      await K.whisper(held.actor, L.hisTurnPlayer(v.name), ALIAS);
      K.drawSoon();
      tell(L.hisTurn(named(held), v.name), v);
      continue;
    }
    const got = await drive(held, v, W.HAND, { why: "getting it in hand" });
    tell(got.state === "rolled" && got.result.ok ? await inHand(v, held) : say(L.handFailed(named(held), v.name, got.result?.sl ?? "?"), await goOn(v, c)), v);
  }
}
async function burn(v) {
  const n = W.burnOf({ die: await throwOpen("1d10", "Ablaze: 1d10, and nothing taken off", v.name), level: level(v.actor, "ablaze") });
  return L.burns(v.name, n, await hurt(v, `${n}, ignores armour and toughness`));
}

// ---------------------------------------------------------------- a Critical, 0 Wounds, a failed Run (fight-vehicle.js, vehicle.js)
// how it goes, by the DM's word on moving first (true, false; null: none): a walk, where the map shows no move of it
const goes = (v, moving) => (moving === false ? null : gaitOf(v) ?? (moving ? { pace: "walk", yards: Land.pacesOf(v).walk ?? 0 } : null));
// what a Critical at a part does; damage: the blow's, for the half that goes on. -> the DM's line ("" for no part)
export async function critAt(v, { part = null, damage = 0, moving = null } = {}) {
  const spec = Land.specOn(v), g = goes(v, moving), e = W.critEffect(spec, part, { moving: !!g });
  if (!e) return "";
  note("a Critical at a part", { vehicle: v.name, part, key: e.key });
  const lines = [];
  if (e.team === "off") {
    const team = Land.teamOf(v);
    lines.push(L.teamOff(v.name, team.map((t) => t.name)));
    for (const t of team) {
      await Land.release(t);
      if (K.owned(t.actor)) await K.setState(t.actor, { state: "led", hitchedTo: null });
    }
    for (const t of team) { await clearOf(live(v), t); lines.push(await joinFight(live(t))); }   // out of the way of what they pulled
    lines.push(e.key === "loose" ? await runaway(live(v), { why: "its harness is cut", gait: g }) : L.standsLoose(v.name));
  }
  if (e.key === "half") lines.push(await half(live(v), damage));
  if (e.harm) {
    if (isLoose(live(v))) await over(v);
    await setHarm(v.actor, e.harm);
    lines.push(e.key !== "wheels" ? L.pole(v.name) : e.tips ? await tip(live(v)) : L.wheel(v.name));
  }
  return say(lines);
}
// a two-wheeler goes over: everyone aboard falls a yard
async function tip(v) {
  const down = [], lines = [];
  for (const p of Aboard.people(v)) down.push(await setDown(p, live(v)));
  for (const p of down) lines.push(await hurt(p, "fall of 1 yard"));
  return say(L.tips(v.name, down.map(nameOf)), lines);
}
// half a blow's Damage on someone or something aboard, picked by a die
async function half(v, damage) {
  const n = W.halfOf(damage), folk = Aboard.people(v), goods = [...(v.actor?.items ?? [])].filter((i) => ["trapping", "weapon", "armour", "ammunition", "container", "cargo"].includes(i.type)), all = [...folk, ...goods];
  if (!all.length) return L.halfNobody(v.name);
  const hit = all[((await throwHidden(all.length)) - 1) % all.length];
  return folk.includes(hit) ? L.halfWho(named(hit), n, await hurt(hit, `${n}, roll, through ${v.name}`)) : L.halfItem(v.name, hit.name, n);
}
// hurt by a Critical, or at 0 Wounds, as it moved: the driver's Hard (-20) Drive Test, or the table
export async function steady(v0, { moving = null } = {}) {
  const v = live(v0), g = goes(v, moving), harm = Land.harmOf(v);
  if (!g || isLoose(v) || harm === "broken" || harm === "crashed" || V.byPeople(Land.specOn(v))) return "";
  const d = Aboard.driver(v), fast = g.pace !== "walk";
  if (!able(d)) return say(L.nobodySteers(v.name), await mishap(rigOn(v), fast));
  const got = await drive(d, v, W.STEADY, { why: "hurt as it moved", asker: "vehicle_steady", data: { fast } });
  if (got.state === "owed") return L.steadyOwed(named(d), v.name);
  if (got.state !== "rolled") return Land.notGiven(d.actor, v.name, got);
  return steadySays(v, d, got.result, fast);
}
const steadySays = async (v, d, result, fast) => (result?.ok ? L.steadied(named(d), v.name) : say(L.notSteadied(named(d), result?.sl), await mishap(rigOn(live(v)), fast)));
// a Run's Drive Test failed: the team drops to a Walk, each animal tests its Endurance; at -6 SL the table too
export async function runFailed(v, d, sl) {
  const c = fightOf(d), most = Land.runOf(v), lines = [L.runLost(named(d), v.name, sl)];
  if (c) { await drove(d, c, { yards: Math.max(most, droveOf(d, c).yards), share: 1, test: V.OWES.run }); }
  for (const t of Land.teamOf(v)) lines.push(await Road.winded(t.actor));
  if (Number(sl) <= -6) return say(lines, await mishap(rigOn(live(v)), true));
  if (c) await Aboard.keep(live(v), { walks: `${c.id}:${c.round}` });
  return say(lines);
}

// ---------------------------------------------------------------- jumping off and on
async function jump(td, v) {
  const got = await give(td.actor, W.jumpTest(), { why: `jumping off ${v.name} while it runs`, asker: "vehicle_jump", data: { scene: v.parent.id, vehicle: v.id, who: td.id } });
  if (got.state === "owed") return L.jumpOwed(named(td), v.name);
  if (got.state !== "rolled") return notGiven(named(td), "Athletics", got);
  return landed(td, v, got.result);
}
const landing = (r) => (r?.ok ? `landed +${Math.max(0, Number(r.sl) || 0)} SL` : "landed badly");
async function landed(td, v, result) {
  if (Aboard.on(live(td))?.id !== v.id) return L.gone(named(td), v.name);
  const had = Aboard.driver(v)?.id === td.id, p = await setDown(td, live(v)), line = L.jumped(named(p), v.name, await hurt(p, `fall of ${W.JUMP_YARDS} yards, ${landing(result)}`));
  const c = fightOn(v.parent);
  return had && pending.has(v.id) ? say(line, await goOn(v, c)) : line;   // nobody left at the reins to wait for
}
// Board beside a vehicle on the move (vehicle-own.js, aboard.js npcBoard). -> the DM's line | null: it stands, board as ever
export async function leap(td, v) {
  if (!isLoose(v) && !gaitOf(v)) return null;
  const c = fightOf(td), matched = !!c && historyLegs(td).reduce((n, l) => n + l.yards, 0) > 0;   // running alongside this Turn
  const got = await give(td.actor, W.leapTest({ matched }), { why: `leaping onto ${v.name} as it moves`, asker: "vehicle_leap", data: { scene: v.parent.id, vehicle: v.id, who: td.id } });
  if (got.state === "owed") return L.leapOwed(named(td), v.name, matched);
  return got.state === "rolled" ? leapSays(td, v, got.result) : notGiven(named(td), "Athletics", got);
}
async function leapSays(td, v, result) {
  if (!result?.ok) return L.leapMissed(named(td), v.name, await hurt(live(td), "fall of 2 yards"));
  if (!Aboard.on(live(td))) await Aboard.board(live(td), live(v));
  return L.leapt(named(td), v.name);
}

// ---------------------------------------------------------------- the team, frightened or loose
// an animal out of harness that will fight on its own gets a line, as a riderless mount does -> the DM's line | ""
export async function joinFight(t) {
  const c = fightOn(t?.parent), traits = traitsOf(t?.actor);
  if (!c || lineOf(c, t.id) >= 0 || (ME.skittish(traits) && !ME.warTrained(traits)) || typeof c.createEmbeddedDocuments !== "function") return "";
  try {
    const made = await c.createEmbeddedDocuments("Combatant", [{ tokenId: t.id, sceneId: t.parent.id, actorId: t.actorId, hidden: !!t.hidden }]);
    await c.rollInitiative?.(made.map((x) => x.id), { updateTurn: false });
    return L.joins(t.name);
  } catch (e) { console.warn("Malus vehicle | a line for a loose animal", e); return ""; }
}
const seen = new Map();      // an animal in harness (its token id) -> its Wounds as last read
const harnessed = (a) => (a ? [...(a.token?.parent ?? G().scenes.active)?.tokens ?? []].filter((t) => (a.token ? t.id === a.token.id : t.actorId === a.id) && Land.pulling(t) && !Land.harnessOf(t).hand) : []);
const drives = (a) => (a ? [...(a.token?.parent ?? G().scenes.active)?.tokens ?? []].filter((t) => (a.token ? t.id === a.token.id : t.actorId === a.id) && Land.isLand(Aboard.on(t)) && Aboard.driver(Aboard.on(t))?.id === t.id) : []);
async function onEffect(e) {
  const a = e?.parent;
  if (!K?.tableGM() || a?.documentName !== "Actor") return;
  const is = (id) => !!e.statuses?.has?.(id);
  if (is("ablaze")) for (const t of harnessed(a)) if (W.frightOf({ traits: traitsOf(a), fire: true })) {
    const line = L.frightFire(t.name);
    await a.addCondition?.("broken");
    tell(say(line, await runaway(Land.pulling(t), { why: L.bolts(t.name), bolt: true })), Land.pulling(t));
  }
  if (is("broken")) for (const t of harnessed(a)) { const v = Land.pulling(t); tell(await runaway(v, { why: L.bolts(t.name), bolt: true }), v); }
  if (is("dead") || is("unconscious")) for (const t of drives(a)) await driverDown(t);
}
async function driverDown(t) {
  const v = Aboard.on(t);
  if (!Land.isLand(v) || Aboard.driver(v)?.id !== t.id || !isDown(t)) return;
  const line = await runaway(v, { why: `${named(t)} is down` });
  if (line) tell(line, v); else await Aboard.letGo(live(v));
}
async function onWounds(a) {
  if (!K?.tableGM() || !a) return;
  for (const t of harnessed(a)) {
    const before = seen.get(t.id) ?? num(a.system?.status?.wounds?.max), after = woundsOf(a);
    seen.set(t.id, after);
    if (after >= before || !W.frightOf({ traits: traitsOf(a), before, after, max: num(a.system?.status?.wounds?.max) })) continue;
    const v = Land.pulling(t), line = await runaway(v, { why: L.boltsHurt(t.name), bolt: true });
    tell(say(L.frightHalf(t.name), line), v);
  }
  for (const t of drives(a)) await driverDown(t);
}
// no line on the tracker for a vehicle, nor for an animal in harness (the window that adds runs this hook)
function onPreCreateCombatant(cb, data) {
  try {
    const td = cb?.token ?? sceneOf(cb?.parent)?.tokens?.get?.(data?.tokenId ?? cb?.tokenId), h = td ? Land.harnessOf(td) : null;
    if (!td || !(Land.isLand(td) || (h && !h.hand)) || !isFight(cb?.parent ?? { started: true })) return undefined;
    K.sayHere(L.noLine(td.name), K.spaceOf(td.actor));
    return false;
  } catch (e) { console.warn("Malus vehicle | the tracker", e); return undefined; }
}
export const noLine = (td) => { const h = td ? Land.harnessOf(td) : null; return !!td && (Land.isLand(td) || (!!h && !h.hand)); };

// ---------------------------------------------------------------- running someone down (table rule, answer 8)
// may this driver run at the target, and by what way? -> {error} | {path, yards, d}
export function ramPlan(v, target) {
  const d = Aboard.driver(v), no = L.ramNo;
  if (!d) return { error: `${no.driver(v.name)}.` };
  if (isLoose(v)) return { error: no.loose(v.name) };
  const stuck = Land.stuck(v);
  if (stuck) return { error: stuck };
  if (!target?.actor || target.id === v.id || Aboard.aboardOf(target)?.craft === v.id || Land.pulling(target)?.id === v.id) return { error: no.aboard(target?.name ?? "that", v.name) };
  const c = fightOf(d), near = Land.around(v), team = Land.teamOf(v).length, hands = Land.handsOf(v).length;
  if (c && turnToken(c) !== d.id) return { error: no.turn(named(d)) };
  if (c && flagOf(v).rammed === turnKey(c)) return { error: no.twice(v.name) };
  const way = W.ramWay({ box: K.boxOf(v), spec: Land.specOn(v), face: Land.faceOf(v), target: K.boxOf(target), team, hands, S: near.S, snap: near.snap });
  if (!way) return { error: no.ahead(target.name, v.name) };
  const yards = way.path.length ? Math.round(legsOf(v, [K.posOf(v), ...way.path]).reduce((n, l) => n + l.yards, 0) * 10) / 10 : 0;
  const left = c ? Math.round((V.fastest(Land.pacesOf(v)) - droveOf(d, c).yards) * 10) / 10 : Infinity;
  if (yards > left + 0.05) return { error: no.far(target.name, yards, Math.max(0, left)) };
  const room = way.path.length ? Land.roomFor(v, [K.posOf(v), ...way.path]) : { ok: true };
  return room.ok ? { path: way.path, yards, d } : { error: V.wayLine(v.name, room.by) };
}
// the vehicle stands with its front against the target: the driver's Drive -> the DM's lines
async function ram(v, target, yards) {
  const d = Aboard.driver(v), c = fightOf(d);
  if (c) await Aboard.keep(v, { rammed: turnKey(c) });
  const head = L.ram(named(d), v.name, target.name, yards), got = await drive(d, v, { difficulty: "challenging" }, { why: `running down ${target.name}`, asker: "vehicle_ram", data: { target: target.id } });
  if (got.state === "owed") return say(head, L.ramOwed(named(d)));
  return got.state === "rolled" ? say(head, await meet(v, target, got.result)) : say(head, Land.notGiven(d.actor, v.name, got));
}
const roll = (r) => ({ ok: !!r?.ok, sl: Number(r?.sl) || 0, target: Number(r?.target) || 0 });
// Drive is rolled: the other's Dodge, or for another vehicle its driver's Drive
async function meet(v, target, drove1) {
  const it = Land.isLand(target) ? Aboard.driver(target) : target, by = roll(drove1), steer = Land.isLand(target);
  if (!able(it) || (steer && !gaitOf(target))) return settle(v, target, by, null);
  const why = steer ? `${v.name} drives at them` : `out of the way of ${v.name}`, data = { scene: v.parent.id, vehicle: v.id, target: target.id, by };
  const got = steer ? await drive(it, target, { difficulty: "challenging" }, { why, asker: "vehicle_dodge", data: { ...data, vehicle: v.id } }) : await give(it.actor, { skill: "Dodge", difficulty: "challenging" }, { why, asker: "vehicle_dodge", data });
  if (got.state === "owed") { return steer ? `${named(it)}'s Drive Test is in their player's window.` : L.dodgeOwed(named(it)); }
  return got.state === "rolled" ? settle(v, target, by, roll(got.result)) : L.dodgeAway(named(it), got.state === "away" ? "their player is not in the game" : got.why ?? "no reason given");
}
// by: the driver's roll (null: a runaway, which nobody drives); against: the other's, null when they could not
async function settle(v, target, by, against) {
  const steer = Land.isLand(target), won = !by ? !against?.ok : against ? opposedOutcome(by, against).winner === "a" : by.ok, n = W.ramDamage({ rating: ratingOf(v), move: moveOf(v) });
  if (steer || (isBig(target) && won)) {
    const net = by && against ? by.sl - against.sl : 0, both = W.bothTake({ hitter: ratingOf(v), struck: ratingOf(target), move: moveOf(v), net });
    if (steer && !by?.ok && !against) return L.ramMissed(v.name, target.name);
    const tText = both.struck ? await hurt(target, `${both.struck}, roll, the collision`) : "", vText = both.hitter ? await hurt(live(v), `${both.hitter}, the collision`) : "";
    return say(L.ramBoth({ v: v.name, t: target.name, vText, tText }), L.ramNet(net));
  }
  if (won) return L.ramHit(v.name, target.name, n, await hurt(live(target), `${n}, roll, run down by ${v.name}`));
  if (!against) return L.ramMissed(v.name, target.name);
  return stepAside(v, target);
}
// whoever dodged gets out of its way: an NPC to the nearest free square off its path, a PC where their player says
async function stepAside(v, target) {
  if (K.playsPC(target.actor)) {
    if (fightOf(target)) { try { await giveYards(target, { by: 4 }); } catch (e) { console.warn("Malus vehicle | yards to step aside", e); } }
    await K.whisper(target.actor, L.dodgedPlayer(v.name), ALIAS);
    return L.dodgedPC(named(target), v.name);
  }
  await clearOf(live(v), target);
  return L.dodged(target.name, v.name);
}
// a token to the nearest free square that is not on the vehicle, its team or the way straight ahead of it
async function clearOf(v, t) {
  const scene = v.parent, S = K.S_OF(scene), whole = Land.wholeBoxes(v), f = Land.faceOf(v), b = whole[0], far = 40 * S;
  const lane = { n: { ...b, y: b.y - far, h: b.h + far }, s: { ...b, h: b.h + far }, e: { ...b, w: b.w + far }, w: { ...b, x: b.x - far, w: b.w + far } }[f];
  const taken = [...[...scene.tokens].filter((x) => x.id !== t.id && !K.gone(x)).map(K.boxOf), ...whole, lane], me = K.boxOf(live(t));
  const spot = ME.freeBeside({ box: me, size: { w: me.w, h: me.h }, S, bounds: K.boundsOf(scene), taken, walls: K.wallsOf(scene), rings: 6 });
  if (spot) await K.moveTo(live(t), spot.x, spot.y);
}
// someone a runaway goes over: their Dodge, against nobody's hand
async function inItsWay(v, t, move) {
  if (!t?.actor) return "";
  if (!able(t)) return settle(v, t, null, null);
  const got = await give(t.actor, { skill: "Dodge", difficulty: "challenging" }, { why: `out of the way of ${v.name}`, asker: "vehicle_dodge", data: { scene: v.parent.id, vehicle: v.id, target: t.id, by: null, move } });
  if (got.state === "owed") return L.dodgeOwed(named(t));
  return got.state === "rolled" ? settle(v, t, null, roll(got.result)) : L.dodgeAway(named(t), got.state === "away" ? "their player is not in the game" : got.why ?? "no reason given");
}
// "> Attack: Coach on Goblin, ram" (fight-attack.js npcAttack, the table's window). a: the token the line named: the vehicle,
// or whoever drives it. -> {text: the DM's lines} | {error}
export async function ramLine(attacker, target) {
  const v = Land.isLand(attacker) ? attacker : Aboard.on(attacker), no = L.ramNo;
  if (!v || !Land.isLand(v)) return { error: `${attacker?.name ?? "that"} drives no cart, wagon or coach.` };
  const d = Aboard.driver(v);
  if (d && K.playsPC(d.actor)) return { error: no.pc(named(d), v.name) };
  if (attacker.id !== v.id && d?.id !== attacker.id) return { error: no.reins(v.name) };
  return inTurn(async () => {
    const plan = ramPlan(v, target);
    if (plan.error) return plan;
    if (plan.path.length && (await v.move(plan.path, { method: "api", autoRotate: false, showRuler: false })) === false) return { error: `${v.name} could not be driven there.` };
    await Aboard.carry(live(v));
    return { text: await ram(live(v), live(target), plan.yards) };
  });
}

// ---------------------------------------------------------------- the player's buttons (every window that plays a PC)
const aims = new Map();      // a vehicle's token id -> the part this window's next attack on it goes for
export const aimAt = (id) => aims.get(id) ?? null;
const clearAim = (id) => { if (aims.delete(id)) K.drawSoon(); };
// ---------------------------------------------------------------- what the fight engine asks (fight-vehicle.js; in every window)
const partOn = (v, word) => W.partOf(word, Land.specOn(v));
// the land vehicle someone sits on, and what its sides take off a shot at them -> {v, mod} | null
function coverFor(td) {
  const v = td ? Aboard.on(td) : null, mod = v && Land.isLand(v) ? W.coverOf(Land.specOn(v)) : 0;
  return mod ? { v, mod } : null;
}
// the Drive of whoever steers a moving vehicle, to meet a blow at themselves with -> the skill | null
function driveOf(td) {
  const v = td ? Aboard.on(td) : null;
  return v && Land.isLand(v) && !isLoose(v) && Aboard.driver(v)?.id === td.id && gaitOf(v) ? Aboard.driverOf(v).item : null;
}
export function viewFor(pc, scene) {
  try {
    const td = pc && K && scene ? K.tokenOn(scene, pc, { live: true }) : null, c = td ? fightOf(td) : null;
    if (!td) return [];
    const on = Aboard.on(td), mine = [...(G().user?.targets ?? [])].map((t) => t.document ?? t).filter((t) => t?.parent?.id === scene.id && t.id !== td.id), list = [];
    if (on && Land.isLand(on)) {
      const d = Aboard.driver(on), reins = d ? (d.id === td.id ? "me" : "other") : null;
      const at = reins === "me" && !isLoose(on) && (!c || turnToken(c) === td.id) ? mine.find((t) => t.id !== on.id && !ramPlan(on, t).error) : null;
      list.push({ id: on.id, name: on.name, aboard: true, reins, loose: isLoose(on), tried: !!c && flagOf(on).tried === `${turnKey(c)}:${td.id}`, ram: at ? { id: at.id, name: at.name } : null });
    }
    for (const v of mine) if (Land.isLand(v) && v.id !== on?.id) list.push({ id: v.id, name: v.name, parts: W.partsOf(Land.specOn(v)), aim: aimAt(v.id) });
    return W.buttons(list);
  } catch (e) { console.warn("Malus vehicle | fight buttons", e); return []; }
}
export async function press(pc, op, args, { scene, ask }) {
  const td = scene ? K.tokenOn(scene, pc, { live: true }) : null, v = scene?.tokens?.get?.(args?.animal), who = first(pc.name);
  if (!td || !v) return `${who} and that are not both on this map.`;
  if (op === "vaim") {
    const part = W.partsOf(Land.specOn(v)).find((p) => p.id === args.item) ?? null;
    if (part) aims.set(v.id, part.id); else aims.delete(v.id);
    K.drawSoon();
    return L.aimed(v.name, part?.label);
  }
  if (Aboard.on(td)?.id !== v.id) return `${who} is not on ${v.name}.`;
  const c = fightOf(td), send = (more = {}) => ask({ op, pc: pc.id, animal: v.id, scene: scene.id, ...more });
  if (op === "vram") {
    if (Aboard.driver(v)?.id !== td.id) return L.ramNo.reins(v.name);
    const target = scene.tokens.get(args.with), plan = ramPlan(v, target);
    if (plan.error) return plan.error;
    // driven by the player's own window, as their drag would: code never moves a PC, nor what they drive (Rule Zero)
    if (plan.path.length && (await v.move(plan.path, { method: "dragging", autoRotate: false, showRuler: false })) === false) return `${v.name} could not go there.`;
    send({ with: target.id, yards: plan.yards });
    return `${who} drives ${v.name} at ${target.name}: roll the Drive Test that opens (or its gold button).`;
  }
  if (!isLoose(v)) return `${L.notLoose(v.name)}.`;
  if (op === "vhand") {
    const d = Aboard.driver(v);
    if (d && d.id !== td.id) return `${d.name} has the reins.`;
    if (c && turnToken(c) !== td.id) return L.notYourTurn(who);
    if (c && flagOf(v).tried === `${turnKey(c)}:${td.id}`) return L.triedAlready(who, v.name);
    send();
    return `Roll the Drive Test that opens (or its gold button): a pass has ${v.name} in hand.`;
  }
  send();
  return `${who} jumps: roll the Athletics Test that opens (or its gold button).`;
}
// the table's window: mount.js has checked that this user plays the PC
export const onAsk = (m, { pc }) => inTurn(async () => {
  if (!K.tableGM()) return;
  const scene = G().scenes.get(m.scene), td = scene ? K.tokenOn(scene, pc, { live: true }) : null, v = scene?.tokens?.get?.(m.animal);
  if (!td || !v || Aboard.on(td)?.id !== v.id) return;
  if (m.op === "vjump" && isLoose(v)) return tell(await jump(td, v), v);
  if (m.op === "vhand" && isLoose(v)) {
    const c = fightOf(td), key = c ? `${turnKey(c)}:${td.id}` : null;
    if ((key && flagOf(v).tried === key) || !(await Aboard.take(td, v))) return;
    if (key) await Aboard.keep(live(v), { tried: key });
    const got = await drive(td, live(v), W.HAND, { why: "getting it in hand", asker: "vehicle_hand" });
    if (got.state === "owed") return tell(L.handOwed(named(td), v.name), v);
    return tell(got.state === "rolled" ? await handSays(live(v), td, got.result) : Land.notGiven(td.actor, v.name, got), v);
  }
  if (m.op === "vram" && Aboard.driver(v)?.id === td.id) {
    const target = scene.tokens.get(m.with);
    await Aboard.carry(live(v));   // their drag, which this window has seen by now, settled first: turned, the team in front, the yards counted
    if (target?.actor && !(fightOf(td) && flagOf(v).rammed === turnKey(fightOf(td)))) tell(await ram(live(v), live(target), Number(m.yards) || 0), v);
  }
});
async function handSays(v, td, result) {
  if (!isLoose(v)) return "";
  if (result?.ok) return inHand(v, td);
  const line = L.handFailed(named(td), v.name, result?.sl);
  return pending.has(v.id) ? say(line, await goOn(v, fightOn(v.parent))) : line;
}
// "> Do: in hand <vehicle>" (do.js): another way worked, by the DM's test
export async function line(a, { scene, pick } = {}) {
  if (!scene || typeof pick !== "function") return "failed: no map is up for the players";
  const f = pick([...scene.tokens].filter(Land.isLand), a.vehicle, "vehicle", ` on "${scene.name}"`);
  if (f.error) return `failed: ${f.error}`;
  if (!isLoose(f.hit)) return `refused: ${L.notLoose(f.hit.name)}`;
  return `ok: ${await inTurn(() => inHand(f.hit, null))}`;
}

// ---------------------------------------------------------------- an owed test, rolled (the test engine's handlers)
const from = (entry) => { const d = entry?.data ?? {}, scene = G().scenes.get(d.scene), v = scene?.tokens?.get?.(d.vehicle) ?? null; return { d, scene, v, td: scene?.tokens?.get?.(d.who) ?? null }; };
const ON = {
  vehicle_hand: ({ v, td }, r) => (v && td ? handSays(v, td, r) : ""),
  vehicle_steady: ({ d, v, td }, r) => (v && td ? steadySays(v, td, r, !!d.fast) : ""),
  vehicle_jump: ({ v, td }, r) => (v && td ? landed(td, v, r) : ""),
  vehicle_leap: ({ v, td }, r) => (v && td ? leapSays(td, v, r) : ""),
  vehicle_hold: ({ d, v, td }, r, actor) => { const p = td ?? { actor, name: actor.name }; return r?.ok ? L.held(nameOf(p)) : pulledOff({ td: p, v, move: d.move }); },
  vehicle_ram: ({ d, scene, v }, r) => { const t = scene?.tokens?.get?.(d.target); return v && t ? meet(v, t, r) : ""; },
  vehicle_dodge: ({ d, scene, v }, r) => { const t = scene?.tokens?.get?.(d.target); return v && t ? settle(v, t, d.by ?? null, roll(r)) : ""; },
};

// ---------------------------------------------------------------- wiring (mount.js initMount, after vehicle-road.js)
export function initWreck(kit) {
  K = kit;
  const H = globalThis.Hooks;
  if (!H || initWreck.done || !globalThis.MalusVehicle) return;
  initWreck.done = true;
  const quiet = (what) => (e) => console.warn(`Malus vehicle | ${what}`, e);
  H.on("updateCombat", onUpdateCombat);
  H.on("deleteCombat", (c) => { burned.delete(c?.id); for (const [id, w] of [...pending]) if (w.combat === c?.id) pending.delete(id); });
  H.on("preCreateCombatant", onPreCreateCombatant);
  for (const h of ["createActiveEffect", "updateActiveEffect"]) H.on(h, (e) => { if (K.tableGM()) inTurn(() => onEffect(e)).catch(quiet("a condition")); });
  const hurtNow = (a, ch) => { if (K.tableGM() && a && ch?.system?.status?.wounds) inTurn(() => onWounds(a)).catch(quiet("Wounds")); };
  H.on("updateActor", hurtNow);
  H.on("updateActorDelta", (d, ch) => hurtNow(d?.syntheticActor ?? d?.parent?.actor, ch));
  for (const [asker, fn] of Object.entries(ON)) {
    try { tests()?.onResult?.(asker, ({ entry, actor, result }) => inTurn(async () => (await fn(from(entry), result, actor)) || { quiet: true })); } catch (e) { quiet("test handlers")(e); }
  }
  globalThis.MalusVehicle.wreck = { engine: W, looseOf, gaitOf, fastNow, critAt, steady, runaway, runFailed, joinFight, noLine, leap, ramLine, line, aimAt, clearAim, partOn, coverFor, driveOf, turn: turnChanged };
  // the PC step: dice to come (each throw takes one, a runaway's Rounds too), and what this window did
  Object.assign(globalThis.MalusVehicle.test, { throws: (dice) => { T.dice.push(...dice); return T.dice.length; }, wrecks: () => T.log.slice() });
  console.log(`Malus DM | vehicles in a fight ready (${W.BUILD})`);
}
