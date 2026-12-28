// Malus Narrator: an airship or a War Balloon in a fight, in Foundry (airship journeys #148, Build 2; brief
// project-files/briefs/airship-journeys.md, "Air fights"). The rules are air-fight-engine.js (pure,
// tools/test/air-fight-engine.test.mjs); this file is their hands. air.js starts it (initAir) with its own hands for a
// craft (her rig, her flag, her coal, a test given) and hands it on as MalusSky.journey.fight:
//   - hitPart, critical, hit, atZero   the fight engine asks (fight-vehicle.js): the part an attack finds by where it came
//                                      from, a Critical there and what it does, a flaming hit that sets her coal alight
//   - deckDodge                        a Blast on her deck: each one aboard may dodge before it harms them (fight-blast.js)
//   - a Round's end, by code           her fires take their Ablaze off her Wounds and her coal, then the Fire Intensity d10
//                                      in the open; a holed hull spills
//   - work                             a test line's reason: "the canister", "the cloth", "climbing the rigging",
//                                      "evasive" (vehicle-own.js mend asks)
//   - crash                            "> Do: crash <craft>" for one in the air (do.js): everyone aboard, Dexterity or overboard
//   - says                             the DM's own words in a travel call: fire, crit, rounds (air.js stage)
// Her state is the journey's own (flags.world.malusAir on her ACTOR): fires {hull, deck, balloon}, crits, kit.
// Rule Zero: code moves nobody. A PC who goes overboard is their player's to choose for (the fall, or a Fate point), and a
// PC's Tests are owed in their own window. Dice are thrown in the open (vehicle-wreck.js throwOpen: the PC step's forced
// dice too). Campaign-neutral: no scene, actor or player name. Proved in the PC step (dm-kit/build-test/mounts/test-air-fight.mjs).
import * as E from "./air-engine.js";
import * as F from "./air-fight-engine.js";
import * as Aboard from "./aboard.js";
import { throwOpen, hurt, inTurn } from "./vehicle-wreck.js";
import { isFight } from "./rounds-engine.js";

const S = F.S;
const G = () => globalThis.game;
const num = (x) => Number(x?.value ?? x) || 0;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const has = (x) => x !== undefined && x !== null && x !== "";
const joined = (...lines) => lines.flat().filter(Boolean).join(" ");
export const KEYS = new Set(["crash", "dodge"]);   // the owed tests whose results air.js hands here
let I = null;                        // air.js's hands

// ---------------------------------------------------------------- the craft meant
function tokenFor(actor) {
  if (actor?.token?.parent) return actor.token;
  return [...(G().scenes.active?.tokens ?? [])].find((t) => !I.K.gone(t) && (t.actor === actor || (t.actorLink && t.actorId === actor?.id))) ?? null;
}
// an airship or a War Balloon by her sheet -> {a, v, name} | null
function craftOf(actor) {
  if (actor?.type !== "vehicle") return null;
  const v = tokenFor(actor), x = { a: actor, v, name: v?.name ?? actor.name };
  return F.fightsBy(I.rulesOf(x)) ? x : null;
}
export const takes = (actor) => { try { return !!craftOf(actor); } catch { return false; } };
// her rig as the journeys have it; on a map her token's height is the truth
function rigOf(x) {
  const r = I.rigFor(x, {});
  if (r.error) return null;
  r.kept = true;   // a fight's save leaves her pilot and her crew as the journeys set them (whoever stands on her token now)
  if (r.v && I.Sky.up(r.v)) Object.assign(r.st, { up: true, down: null, feet: Math.max(1, Math.round(Aboard.elev(r.v) * 3)) });
  return r;
}
const sceneOf = (c) => c?.scene ?? G().scenes.get(c?.sceneId) ?? null;
const fightOn = (scene) => (scene ? [...(G().combats ?? [])].find((c) => isFight(c) && sceneOf(c)?.id === scene.id) ?? null : null);
const tell = (line, a) => { if (line) Aboard.tell(line, a); };
const woundsOf = (a) => ({ now: num(a?.system?.status?.wounds), max: num(a?.system?.status?.wounds?.max) });
const coalNow = (r) => (I.weighs(r) ? I.coalLeft(r) : null);

// ---------------------------------------------------------------- where a hit lands
const centre = (t) => { const g = Number(t?.parent?.grid?.size) || 100, p = t?._source ?? t; return { x: Number(p.x) + ((Number(p.width ?? t.width) || 1) * g) / 2, y: Number(p.y) + ((Number(p.height ?? t.height) || 1) * g) / 2 }; };
// roll: the attack's own; from: the DM's word ("front" | "side" | "rear" | null); attacker: its token -> {part, from, d100}
export function hitPart(actor, { roll, from = null, attacker = null } = {}) {
  const v = craftOf(actor)?.v ?? null;
  const seen = v && attacker?.parent && Aboard.aboardOf(attacker)?.craft !== v.id
    ? F.cameFrom({ path: [...(v.movementHistory ?? v._source?._movementHistory ?? [])], craft: centre(v), attacker: centre(attacker) }) : null;
  return F.hitAt({ roll, said: from, seen });
}

// where a hit landed, for the DM's line. at: hitPart's
export const told = (actor, at) => (at?.part ? S.at(craftOf(actor)?.name ?? actor?.name ?? "her", at) : "");

// ---------------------------------------------------------------- a Critical, by part
// Her fires are counted on her flag alone. The system's Ablaze Condition never stays on her: on the tracker it would burn
// her a second time each Round by a person's rule (round-end.js presses its card)
async function flames(r) {
  const a = r.a, got = a.hasCondition?.("ablaze");
  if (!got || !(F.ablazeIn(r.st.fires) > 0)) return;
  try { await a.removeCondition?.("ablaze", Number(got.conditionValue) || 1); } catch (e) { console.warn("Malus air | Ablaze", e); }
}
async function deckTest(r, td) {
  const p = td.actor, who = I.nameOf(p), got = await I.give(r, p, "deck", { stay: true });
  if (got.state === "owed") return E.S.deckOwed(who);
  if (got.state !== "rolled") return E.S.notGiven(who, I.whyNot(got));
  return got.result.ok ? E.S.deckRolled(who, true) : I.splinters(p);
}
// one more Critical on that part of her, and what it does at once -> the DM's lines (r is saved by the caller)
async function critOn(r, part) {
  const st = r.st, was = st.feet, C = E.critOn(st, part), n = C.crits[part], lines = [];
  Object.assign(st, { crits: C.crits, feet: C.feet });
  if (part === "deck") {
    const on = r.v ? Aboard.people(r.v).filter((t) => t.actor) : [];
    lines.push(S.crit.deck(r.name, on));
    for (const td of on) lines.push(await deckTest(r, td));
  } else if (part === "balloon") {
    lines.push(S.crit.balloon(r.name, n, C.feet < was));
    if (C.sunk) await I.goDown({ r }, "sunk");
    else if (C.feet < was && r.v && I.Sky.up(r.v)) { try { await I.Sky.rise(r.v, Math.max(1, Math.round(C.feet / 3)), null); } catch (e) { console.warn("Malus air | her token's height", e); } }
  } else lines.push(S.crit[part](r.name, n, !!(r.v && fightOn(r.v.parent))));
  lines.push(S.mend(r.name, part));
  return joined(lines);
}
// the fight engine's Critical on her (fight-vehicle.js vehicleCritical). part: where the hit landed; none (a "> Damage:"
// line, a spell): a d100 on the column it came from, the side when nobody said -> the DM's lines
export async function critical(actor, { part = null, from = null } = {}) {
  const x = craftOf(actor), r = x && rigOf(x);
  if (!r) return "";
  const lines = [];
  let at = F.partOf(part);
  if (!at) {
    const col = from ?? "side", d100 = await throwOpen("1d100", "The location chart", r.name);
    at = F.partAt(d100, col);
    lines.push(S.at(r.name, { part: at, from: col, d100 }, true));
  }
  try { lines.push(await critOn(r, at)); } finally { await I.save(r); }
  return joined(lines);
}
// every hit once her Wounds are 0 is a Critical
export const atZero = (actor, before) => num(before) <= 0 && takes(actor);

// ---------------------------------------------------------------- fire
// a hit that has landed: a flaming one on her hull sets the coal there alight -> the DM's line | ""
export async function hit(actor, { part = null, lost = 0, flaming = false, what = "" } = {}) {
  if (!flaming || part !== "hull" || !(num(lost) > 0)) return "";
  const x = craftOf(actor), r = x && rigOf(x);
  if (!r) return "";
  const n = F.kindles({ part, flaming, lost, coal: I.weighs(r) ? I.coalLeft(r) : 1 });   // a War Balloon carries a week of it
  if (!n) return S.noCoal(r.name);
  r.st.fires = { ...r.st.fires, hull: r.st.fires.hull + n };
  await I.save(r);
  await flames(r);
  return S.kindled(r.name, r.st.fires.hull, what);
}
// her last coal gone while she flies: fins alone, no higher than she cruises (as air.js has it on a journey)
function coalOut(r) {
  if (r.st.power === "fins" && !(r.st.feet > E.CRUISE)) return "";
  Object.assign(r.st, { power: "fins", feet: Math.min(r.st.feet, E.CRUISE) });
  return E.S.out(r.name, true);
}
// a Round's end aboard her: each fire's Ablaze off her Wounds, the hull fire's off her coal, then each fire's own d10; a
// holed hull spills -> the DM's lines (r is saved by the caller)
async function passRound(r) {
  const st = r.st, lines = [], B = F.burns(st.fires);
  if (B.wounds > 0) {
    const w = woundsOf(r.a), left = Math.max(0, w.now - B.wounds);
    if (left !== w.now) await r.a.update({ "system.status.wounds.value": left });
    const used = B.coal > 0 && I.weighs(r) ? Math.min(B.coal, I.coalLeft(r)) : 0, out = used > 0 ? await I.burnCoal(r, used) : false;
    lines.push(S.burned(r.name, { wounds: B.wounds, coal: used }, left, w.max, coalNow(r)));
    if (B.coal > 0 && !I.weighs(r)) lines.push(S.clockCoal(r.name, B.coal));
    if ((out || (used > 0 && !(I.coalLeft(r) > 0))) && st.up) lines.push(coalOut(r));
    if (w.now > 0 && left === 0) lines.push(S.atZero(r.name));
    for (const part of F.burning(st.fires)) {   // the fires that burned as the Round ended: one that breaks out now rolls next Round
      const d10 = await throwOpen("1d10", `Fire Intensity: ${part}`, r.name), more = F.needsMore(part, d10) ? await throwOpen("1d10", "By how much", r.name) : 0;
      const R = F.intensity(st.fires, part, d10, more);
      st.fires = R.fires;
      lines.push(S.fireRoll(part, d10, R, more));
    }
    if (!st.fires.balloon) st.rigging = [];
  }
  if (st.crits.hull > 0) {
    const coal = I.coalOn(r.a), R = E.spill({ hull: st.crits.hull, rounds: 1, coal, goods: I.goodsOn(r.a) - coal });
    if (R.lost > 0) {
      await I.setCoal(r.a, coal - R.coal);
      if (R.coal >= coal) st.burned = 0;
      lines.push(S.spilt(r.name, R, coalNow(r)));
      if (R.coal > 0 && R.coal >= coal && I.weighs(r) && st.up) lines.push(coalOut(r));
    }
  }
  return joined(lines);
}
const troubled = (st) => F.ablazeIn(st.fires) > 0 || st.crits.hull > 0;
const counted = new Map();           // a fight -> the Round it was last counted for
async function roundPassed(c) {
  const scene = sceneOf(c);
  if (!scene || c.round <= (counted.get(c.id) ?? 1)) return;
  counted.set(c.id, c.round);
  for (const t of [...scene.tokens].filter((x) => !I.K.gone(x) && x.actor?.type === "vehicle")) {
    const x = craftOf(t.actor), r = x && rigOf(x);
    if (!r || !troubled(r.st)) continue;
    let line = "";
    try { line = await passRound(r); } finally { await I.save(r); await flames(r); }
    tell(line, r.a);
  }
}
// an Incendiary, a torch, the DM's own Condition: her fire begins in the hull, where her coal is
async function onEffect(e) {
  const a = e?.parent;
  if (a?.documentName !== "Actor" || a.type !== "vehicle" || !e.statuses?.has?.("ablaze")) return;
  const x = craftOf(a), r = x && rigOf(x);
  if (!r || F.ablazeIn(r.st.fires) > 0) return;
  if (I.weighs(r) && !(I.coalLeft(r) > 0)) { tell(S.noCoal(r.name), a); return; }
  r.st.fires = { ...r.st.fires, hull: Math.max(1, Number(a.hasCondition?.("ablaze")?.conditionValue) || 1) };
  await I.save(r);
  await flames(r);   // the Condition is taken off again: the fire is hers now, counted by code
  tell(S.kindled(r.name, r.st.fires.hull, ""), a);
}
// ---------------------------------------------------------------- the DM's own words in a travel call (air.js stage)
// fire: "<part> N" (0 puts it out); crit: "<part>" | "roll"; rounds: N Round ends with no fight on. t: air.js's trip; its
// rig is saved by stage
export async function says(t) {
  const { r, o } = t;
  if (!F.fightsBy(r.rules)) { t.lines.push(S.noCraft); return; }
  if (has(o.crit)) {
    const part = F.partOf(o.crit);
    if (!part && !/\broll\b/i.test(String(o.crit))) t.lines.push(S.critWhat(r.name));
    else {
      let at = part;
      if (!at) { const d100 = await throwOpen("1d100", "The location chart", r.name); at = F.partAt(d100, "side"); t.lines.push(S.at(r.name, { part: at, from: "side", d100 }, true)); }
      t.lines.push(await critOn(r, at));
    }
  }
  if (has(o.fire)) {
    const m = String(o.fire).toLowerCase().match(/\b(hull|deck|balloon)\b\D*(\d+)/);
    if (!m) t.lines.push(S.fireWhat(r.name));
    else {
      r.st.fires = { ...r.st.fires, [m[1]]: Number(m[2]) };
      if (!r.st.fires.balloon) r.st.rigging = [];
      t.lines.push(S.fireSet(r.name, m[1], Number(m[2])));
    }
  }
  if (has(o.rounds)) {
    const n = Math.max(1, Math.min(30, Math.round(num(o.rounds))));
    for (let i = 0; i < n && troubled(r.st); i++) t.lines.push(await passRound(r));
    t.lines.push(S.roundsDone(r.name, n));
  }
  t.after = () => flames(r);   // once her flag is saved
}

// ---------------------------------------------------------------- firefighting, the rigging, a forced engine
// the craft a test's reason means: her name in it; else the one the roller is aboard or crews; else the one burning; else the
// one there is
function meant(space, words, hand, op) {
  const all = I.crafts(space).filter((x) => F.fightsBy(I.rulesOf(x))), w = lc(words);
  const st = (x) => E.stateOf(x.a?.flags?.world?.[E.FLAG]);
  const mine = hand ? all.filter((x) => (x.v && Aboard.people(x.v).some((t) => t.actor === hand || t.actorId === hand.id)) || st(x).pilot === hand.id || st(x).crew.includes(hand.id) || st(x).party.includes(hand.id)) : [];
  const named = all.filter((x) => w && w.includes(lc(x.name)));
  if (OWN.has(op)) return named.find((x) => mine.includes(x)) ?? (mine.length === 1 ? mine[0] : null);   // such words are said of carts and ships too
  if (named.length === 1) return named[0];
  if (mine.length === 1) return mine[0];
  const afire = op === "canister" || op === "cloth" ? all.filter((x) => F.ablazeIn(st(x).fires) > 0) : [];
  if (afire.length === 1) return afire[0];
  return all.length === 1 ? all[0] : null;
}
const OWN = new Set(["evasive", "rigging"]);   // work that is only ever on the craft the roller is aboard, flies or crews
const last = new Map();              // who rolled -> what their last such test did, for a Fortune reroll of it
// a test's result (vehicle-own.js mend, the table GM's window). op: air-fight-engine.js workOn's; vehicle: the words after
// it -> the DM's line
// (a "> Test for" line's reason is cut at its commas: the rest of it comes in notes) -> the DM's line | "" (an evasive Round
// or a climb by someone on no airship: none of this file's business)
export async function work({ who, id = who, op, vehicle = "", ok, space = "campaign", again = false, notes = [] } = {}) {
  const words = [vehicle, ...[].concat(notes ?? [])].filter(Boolean).join(", ");
  const hand = G().actors.get(id) ?? null, x = meant(space, words, hand, op), r = x && rigOf(x);
  if (!r || (op === "evasive" && !r.st.up)) return OWN.has(op) ? "" : S.noCraft;
  const st = r.st, had = again ? last.get(id) : null;
  if (had && had.craft === r.a.uuid && had.op === op && had.ok) return S.stands(who);
  const done = (line, did = ok) => { last.set(id, { craft: r.a.uuid, op, ok: !!did }); return line; };
  if (op === "evasive") {   // the forced engine burns whether the manoeuvre comes off or not
    if (!I.weighs(r)) return done(S.evasiveClock(r.name), true);
    if (!(I.coalLeft(r) > 0)) return done(S.evasiveNone(r.name), true);
    const out = (await I.burnCoal(r, F.EVASIVE_ENC)) || !(I.coalLeft(r) > 0);   // the last of it: she is on her fins
    if (out) Object.assign(st, { power: "fins", feet: st.up ? Math.min(st.feet, E.CRUISE) : st.feet });
    await I.save(r);
    return done(joined(S.evasive(r.name, F.EVASIVE_ENC, I.coalLeft(r)), out ? E.S.out(r.name, true) : ""), true);
  }
  if (op === "rigging") {
    if (ok && !st.rigging.includes(id)) { st.rigging = [...st.rigging, id]; await I.save(r); }
    return done(S.climbed(who, r.name, !!ok));
  }
  if (!F.ablazeIn(st.fires)) return S.noFire(r.name);
  const part = F.fireMeant(st.fires, words);
  if (!part) return S.whichFire(r.name, st.fires);
  if (!(st.fires[part] > 0)) return S.notThere(r.name, part);
  if (part === "balloon" && !st.rigging.includes(id)) return S.needsClimb(who, r.name);
  const can = op === "canister", left = can ? st.kit.canisters : F.clothsLeft(st.kit);
  if (!(left > 0)) return S.noneLeft(r.name, can ? "canister" : "use in her damp cloths");
  if (!ok) return done(S[op]({ who, v: r.name, part, ok: false, left }));
  const dice = await throwOpen(can ? "2d10" : "1d10", can ? "The canister: 2d10 off the blaze" : "The damp cloth: 1d10 off the blaze", r.name);
  st.fires = F.quench(st.fires, part, dice);
  st.kit = can ? { ...st.kit, canisters: st.kit.canisters - 1 } : { ...st.kit, used: num(st.kit.used) + 1 };
  if (!st.fires.balloon) st.rigging = [];
  await I.save(r);
  await flames(r);
  return done(S[op]({ who, v: r.name, part, ok: true, dice, now: st.fires[part], left: left - 1 }));
}

// ---------------------------------------------------------------- a Blast on her deck (fight-blast.js blastAt)
// td: one the Blast caught; craft: her token's id; rating: the Blast's; amount: the damage it would do them
// -> null (not on her deck: the Blast as ever) | {dodge: "spared" | "failed" | "owed", how: the Test's difficulty in words}
export async function deckDodge({ td, craft, rating = 0, amount = 0 } = {}) {
  const v = td?.parent?.tokens?.get?.(craft);
  if (!v || !td.actor || !(num(amount) > 0) || Aboard.aboardOf(td)?.craft !== v.id) return null;
  const x = craftOf(v.actor), r = x && rigOf(x);
  if (!r) return null;
  const difficulty = F.dodgeFor(rating), how = F.DIFFICULTY[difficulty];
  const got = await I.give(r, td.actor, "dodge", { stay: true, token: td.id, scene: td.parent.id, amount: num(amount) }, { skill: "Dodge", difficulty, why: `get clear of the Blast on the deck (${num(amount)} damage)` });
  if (got.state === "owed") return { dodge: "owed", how };
  return got.state === "rolled" ? { dodge: got.result.ok ? "spared" : "failed", how } : null;
}

// ---------------------------------------------------------------- a crash ("> Do: crash <craft>", do.js)
const tokenBy = (d) => G().scenes.get(d?.scene)?.tokens?.get?.(d?.token) ?? null;
async function crashSays(actor, ok, td) {
  const who = I.nameOf(actor);
  if (ok) return S.crashHeld(who);
  if (I.K.playsPC(actor)) return S.crashPC(who, td?.name ?? actor.name);   // the fall or a Fate point: their player's choice
  return S.crashNPC(who, await hurt(td ?? { actor, name: actor.name }, `fall of ${F.CRASH.fall} yards`));
}
// -> null: no airship or War Balloon answers to that name (the land vehicles' line) | the line's answer
export async function crash(name, { space = "campaign" } = {}) {
  const hits = I.byName(I.crafts(space).filter((x) => F.fightsBy(I.rulesOf(x))), name);
  if (hits.length !== 1) return null;
  const r = rigOf(hits[0]);
  if (!r) return null;
  if (!r.st.up) return `refused: ${S.notUp(r.name)}`;
  const folk = r.v ? Aboard.people(r.v).filter((t) => t.actor).map((td) => ({ actor: td.actor, td })) : [...new Set([...r.st.party.map((id) => G().actors.get(id)), ...r.folk])].filter(Boolean).map((actor) => ({ actor, td: null }));
  const lines = [S.crashHead(r.name, folk.length)];
  for (const p of folk) {
    const who = I.nameOf(p.actor), got = await I.give(r, p.actor, "crash", { stay: true, token: p.td?.id ?? null, scene: p.td?.parent?.id ?? null }, F.CRASH.test);
    lines.push(got.state === "owed" ? S.crashOwed(who) : got.state === "rolled" ? await crashSays(p.actor, !!got.result.ok, p.td) : E.S.notGiven(who, I.whyNot(got)));
  }
  await I.goDown({ r }, "crashed");   // she is down: her token too, with whoever is still on it
  await I.save(r);
  return `ok: ${joined(lines)}`;
}
// an owed test of this file's came back (air.js onSail) -> what rides on the DM's result line
export async function onTest({ d, actor, ok }) {
  if (d.key === "crash") return crashSays(actor, ok, tokenBy(d));
  const who = I.nameOf(actor);
  if (ok) return S.dodged(who);
  return S.dodgeFailed(who, await hurt(tokenBy(d) ?? I.tokenOf(actor) ?? { actor, name: actor.name }, `${num(d.amount)}, roll, the Blast`));
}

// ---------------------------------------------------------------- wiring (air.js initAir)
export function initAirFight(inner) {
  I = inner;
  const H = globalThis.Hooks, quiet = (what) => (e) => console.warn(`Malus air | ${what}`, e);
  if (H?.on && !initAirFight.done) {
    initAirFight.done = true;
    H.on("updateCombat", (c, ch) => { if (I.K.tableGM() && isFight(c) && "round" in (ch ?? {})) inTurn(() => roundPassed(c)).catch(quiet("a Round")); });
    H.on("deleteCombat", (c) => counted.delete(c?.id));
    H.on("createActiveEffect", (e) => { if (I.K.tableGM()) inTurn(() => onEffect(e)).catch(quiet("a fire")); });
  }
  return { build: F.BUILD, engine: F, KEYS, takes, hitPart, told, critical, hit, atZero, deckDodge, work, crash, says, onTest, round: roundPassed };
}
