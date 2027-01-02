// Malus Narrator: skycraft and flying, in Foundry (mounts and skycraft #111, Build 3; brief
// project-files/briefs/mounts.md, "Skycraft"). The rules are sky-engine.js (pure, tools/test/sky-engine.test.mjs); this
// file is their hands, and works through mount.js's own (the kit K it is handed: the digest, the whispers, the carry's
// marked moves, who plays a PC).
//   - aboard: who is on a craft, who has its controls and the carry are aboard.js's; this file tells it what a skycraft is
//     (the kind at the end). The craft's token keeps world.malusSky {pilot (a token id), coal, lent}. In the air nobody
//     aboard moves by hand; on the ground a person moved off the craft has got off.
//   - the panel (each player's window, for the PC it plays): Board and Get off beside a landed craft; Take off, Land,
//     Height and Burst for its pilot, who must have advances in Sail (Skycraft); Fly, Land and Height on a ridden mount
//     with the Flight trait, and for a PC whose own sheet has it (#214). The player's own click; the table GM's window does it.
//   - the tests by the book: take-off and landing Average (+20) Sail (Skycraft), a gyrocopter's burst Challenging (+0).
//     A PC's is owed in their player's window, an NPC pilot's is rolled. A failure moves nothing and the DM rules it.
//   - in the air (an elevation above 0): a flier is shot at one range band further and shoots at -20 (Core, Flight;
//     fight.js afterSetup asks shotMods); stacking and Engaged count the air apart from the ground (placement.js,
//     npc.js inReach).
//   - coal on the world clock (a gyrocopter's 8 hours, 4 after the steam gun's repeated use; a War Balloon's week), a
//     Critical on a craft in the air (the DM rules the drop), a craft bought by a Dwarf (shop.js), a crew cast aboard
//     (Scene Maker), the DM's "> Move:" with height or land (npc.js) and "> Do: mount|dismount" on a craft (mount.js).
//   - #118: a bought or cast Gyrocopter gets its Steam Gun (a Gyrobomber its Clattergun) from the Dwarfs items pack; the
//     names a vehicle goes by, for the size fight.js gives a shot at it.
// Campaign-neutral: no scene, actor or player name here. Proved in the PC step (dm-kit/build-test/mounts/test-skycraft.mjs).
import { press as toTable, onPress } from "./table.js";   // a shot reaches the table's window (#135)
import * as E from "./sky-engine.js";
import { answersTo } from "./npc-rules.js";
import * as ME from "./mount-engine.js";
import * as Aboard from "./aboard.js";
import { overlap } from "./aboard-engine.js";
import { traitsOf } from "./mount-fight.js";
import * as Air from "./air.js";              // journeys by air (#148)
import * as Fall from "./flight-fall.js";      // who can still fly, what a fall does (#214)

export const OPS = new Set(["board", "alight", "takeoff", "land", "height", "burst", "flyup", "flyheight", "flydown"]);
const ALIAS = "Your skycraft";
const OWNER = () => globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3;
const G = () => globalThis.game;
const tests = () => globalThis.MalusTests;
const first = E.first;
let K = null;
const { aboardOf, elev, put, board, alight, nameOf, driver: pilotOf, on: craftOf, people: peopleOn } = Aboard;

// ---------------------------------------------------------------- reading the world
export const up = (td) => E.upOf(elev(td));
const baseOf = (td) => G()?.actors?.get?.(td?.actorId) ?? null;
// what kind of craft a token is, by every name it has (its bought sheet, its actor, its own label)
function kindOf(td) {
  const a = td?.actor, b = baseOf(td);
  return [a?.flags?.world?.[E.FLAG]?.sheet ?? b?.flags?.world?.[E.FLAG]?.sheet, b?.name, a?.name, td?.name].filter(Boolean).join(" / ");
}
// the names a vehicle's sheet goes by, its own first, for the size the books give it when it is shot at and the gun it
// carries (#118): the token's name (the DM's cast "as") only when the sheet has none, so a cart the DM calls "the Monitor"
// is no Dwarfs ironclad
export function vehicleNames(td) {
  const a = td?.actor, b = baseOf(td);
  const own = [a?.flags?.world?.[E.FLAG]?.sheet ?? b?.flags?.world?.[E.FLAG]?.sheet, b?.name, a?.name].filter(Boolean);
  return (own.length ? own : [td?.name].filter(Boolean)).join(" / ");
}
export function isCraft(td) {
  const a = td?.actor ?? baseOf(td);
  return !!a && E.isSkycraft({ type: a.type, vehicleType: a.system?.vehicleType, name: kindOf(td) });
}
const skyOf = (td) => td?.flags?.world?.[E.FLAG] ?? {};
// the skill someone flies it by
const sailItem = (a) => [...(a?.itemTypes?.skill ?? [])].find((s) => E.sailAdvances([{ name: s.name, adv: 1 }]) > 0) ?? null;
const skillsOf = (a) => [...(a?.itemTypes?.skill ?? [...(a?.items ?? [])].filter((i) => i.type === "skill"))]
  .map((s) => ({ name: s.name, adv: Number(s.system?.advances?.value ?? 0) || 0 }));
const sailOf = (a) => E.sailAdvances(skillsOf(a));
export const flightOf = (a) => { try { return E.hasFlight(traitsOf(a)); } catch { return false; } };
const moveOf = (a) => Number(a?.system?.details?.move?.value ?? 0) || 0;
const fightOn = (scene) => [...(G()?.combats ?? [])].some((c) => c.started && (c.scene?.id ?? c.sceneId) === scene?.id);
const worldNow = () => Number(G()?.time?.worldTime) || 0;
const lc = (s) => String(s ?? "").trim().toLowerCase().replace(/^the\s+/, "");
// flying, for the Flight trait's numbers: in the air and a craft, a creature with Flight, or someone carried by one
export function flying(td) {
  if (!td) return false;
  return E.flyingOf({ elevation: elev(td), craft: isCraft(td), flight: flightOf(td.actor), carried: !!aboardOf(td) || !!K?.ridesOn?.(td) });
}
// Is this token off the ground outdoors, so that no wall stands in its way (Core p. 339, #214)? A craft, a flier, the rider
// of one. Indoors and underground walls stop them as they stop anybody. fly: it takes off for this Move ("> Move: ..., fly")
export function over(td, { fly = false } = {}) {
  const scene = td?.parent;
  if (!scene || !K || ME.mapKind(scene.flags?.world ?? {}, scene.name) !== "outdoor") return false;
  const craft = isCraft(td);
  return (up(td) || (fly && !craft)) && (craft || flightOf(wingsOf(td)?.actor));
}
// whose wings carry this token: its mount's, when it rides, else its own
const wingsOf = (td) => (K.ridesOn(td) ? td.parent?.tokens?.get?.(K.ridesOn(td)) ?? td : td);
// A player's own drag, or their arrow keys, of whoever is up there: Foundry asks the token on the canvas where walls stop it
// (Token's drag options, the route a drag finds, the path every move is cut to), and a flier outdoors is told of none. Seen on
// the PC (2027-01-01): a player's window may ask to go past walls, and Foundry lets it. Nothing else of a move is loosened.
export function noWallsUp(cls = globalThis.CONFIG?.Token?.objectClass) {
  const p = cls?.prototype;
  if (!p || p.malusNoWalls) return false;
  const free = (o) => { try { return over(o?.document); } catch { return false; } };
  const wrap = (name, how) => { const was = p[name]; if (typeof was === "function") p[name] = function (...a) { return how.call(this, was, a); }; };
  wrap("_getDragConstrainOptions", function (was, a) { const o = was.apply(this, a); return free(this) ? { ...o, ignoreWalls: true } : o; });
  for (const name of ["constrainMovementPath", "findMovementPath"])
    wrap(name, function (was, [path, o, ...more]) { return was.call(this, path, free(this) ? { ...(o ?? {}), ignoreWalls: true } : o, ...more); });
  p.malusNoWalls = true;
  return true;
}
// the DM's digest, in the space of whoever the line is about
// what this window told and did, for the PC step: mount.js's log and the test engine's (read in the table window through
// MalusTests.ask("state"), since a fight turn can take the digest before the test reads it; nothing written to the world)
function dbg(what, more = {}) {
  try { K.note(`sky ${what}`, more); const t = tests(); if (t && Array.isArray(t.log)) t.log = [...t.log, { at: Date.now(), what: `sky ${what} ${JSON.stringify(more).slice(0, 300)}` }].slice(-60); } catch {}
}
const tell = (line, actor) => { if (!line) return; K.say(line, K.spaceOf(actor)); if (K.tableGM()) dbg("told", { text: String(line).slice(0, 240) }); };
const whisperPC = async (td, line) => { if (td?.actor && K.playsPC(td.actor)) await K.whisper(td.actor, line, ALIAS); };

// what a craft's token keeps, besides its pilot (aboard.js): the coal
const setSky = Aboard.keep;

// who stands on the ground under a craft (so it cannot come down there): a token that takes its square, not aboard it
export const under = (c) => [...c.parent.tokens].filter((t) => t.id !== c.id && !K.gone(t) && !t.hidden && !up(t) && aboardOf(t)?.craft !== c.id && overlap(K.boxOf(t), K.boxOf(c)))
  .filter((t) => isCraft(t) || !(t.actor?.hasCondition?.("dead")));
const noRoom = (c, list) => `${c.name} cannot come down there: ${list.map((t) => t.name).join(", ")} ${list.length === 1 ? "stands" : "stand"} on that ground.`;

// ---------------------------------------------------------------- up and down
async function rise(c, yards, { pilot, fight = false } = {}) {
  const was = up(c);
  await put(c, { elevation: yards });
  await Aboard.carry(c);
  if (was) return E.S.height(c.name, yards);
  const kind = kindOf(c);
  let hours = null;
  if (E.burnsCoal(kind)) { const coal = E.coalPrime(worldNow(), kind); await setSky(c, { coal }); hours = E.coalHours(coal); }
  const coal = Air.coalLine(c);   // an airship's coal is by weight (#148)
  return `${E.S.takeoff({ pilot, craft: c.name, yards, coal: hours, fight })}${coal ? ` ${coal}` : ""}`;
}
async function fall(c, { pilot, fight = false } = {}) {
  await put(c, { elevation: 0 });
  await Aboard.carry(c);
  if (skyOf(c).coal) await setSky(c, { coal: undefined });
  await Air.landed(c);   // a journey's own state (#148)
  return E.S.landed({ pilot, craft: c.name, fight });
}
const testFor = (op, c) => ({ ...E.TESTS[op], why: `${E.TESTS[op].why} in ${c.name}` });
// a pilot's test: a PC's owed in their player's window (the answer comes by onResult), an NPC's rolled now.
// -> {owed} | {result} | {error}
async function pilotTest(op, pilot, c, data) {
  const t = tests();
  if (!t?.giveTest) return { error: "the test engine is not loaded in the table's window (press F5 there)" };
  const r = K.playsPC(pilot.actor)
    ? await t.giveTest(pilot.actor, { ...testFor(op, c), asker: `sky_${op}`, data: { ...data, scene: c.parent.id, craft: c.id, pilot: pilot.id } })
    : await t.rollNPC(pilot.actor, testFor(op, c));
  if (r?.state === "owed") return { owed: true };
  if (r?.state === "rolled") return { result: r.result };
  return { error: r?.state === "away" ? `${first(pilot.name)}'s player is not in the game` : r?.why ?? "the test could not be given" };
}
async function afterTest(op, c, pilot, result, { yards = 0, fight = false } = {}) {
  const who = nameOf(pilot);
  if (op === "takeoff") {
    if (!result.ok) return E.S.takeoffFail(who, c.name);
    if (up(c)) return E.S.height(c.name, elev(c));
    return rise(c, yards, { pilot: who, fight });
  }
  if (op === "land") {
    if (!result.ok) return E.S.landFail(who, c.name);
    const list = under(c);
    if (list.length) return noRoom(c, list);
    return fall(c, { pilot: who, fight });
  }
  if (op === "burst") return result.ok ? E.S.burst(who, c.name, moveOf(c.actor)) : E.S.burstFail(who, c.name);
  return null;
}
// an owed test came back (the table GM's window): its line rides on the DM's result line
function resultHandler(op) {
  return async ({ entry, result }) => {
    const d = entry?.data ?? {}, scene = G().scenes.get(d.scene), c = scene?.tokens?.get(d.craft), p = scene?.tokens?.get(d.pilot);
    if (!c || !p) return "That craft or its pilot is gone from the map: nothing more.";
    if (pilotOf(c)?.id !== p.id) return `${first(p.name)} no longer has ${c.name}'s controls: nothing more.`;
    return afterTest(op, c, p, result, { yards: Number(d.yards) || E.DEFAULT_UP, fight: !!d.fight });
  };
}

// ---------------------------------------------------------------- a flying mount climbs (the table GM's window)
// the craft's own moves and climbs carry its people by aboard.js; a flying mount's climb takes its rider along here
async function onUpdateToken(td, ch) {
  if (!K?.tableGM() || !td?.parent || !("elevation" in (ch ?? {})) || isCraft(td)) return;
  try { const r = K.riderOf(td); if (r && Math.abs(elev(r) - elev(td)) > 0.01) await put(r, { elevation: elev(td) }); }
  catch (e) { K.note("sky carry failed", { token: td.name, error: String(e?.message ?? e) }); console.warn("Malus sky | carry", e); }
}

// ---------------------------------------------------------------- the player's buttons (every window that plays a PC)
// -> the panel's buttons for this PC on this map: a craft it stands beside or is on, a flying mount it rides, its own wings
export function buttonsFor(pc, scene) {
  try {
    if (!pc || !scene || !K) return [];
    const td = K.tokenOn(scene, pc, { live: true });
    if (!td) return [];
    const me = aboardOf(td), sail = sailOf(pc), riding = !!K.ridesOn(td), S = K.S_OF(scene), mb = K.boxOf(td);
    const crafts = [];
    for (const c of scene.tokens) {
      if (c.id === td.id || K.gone(c) || c.hidden || !isCraft(c)) continue;
      const on = me?.craft === c.id, beside = !on && ME.touching(mb, K.boxOf(c), S);
      if (!on && !beside) continue;
      crafts.push({ id: c.id, name: c.name, up: elev(c), aboard: on, pilot: on && skyOf(c).pilot === td.id, sail, beside, riding,
        places: E.placesLeft(kindOf(c), peopleOn(c).length), burst: E.mayBurst(kindOf(c)) });
    }
    const mid = K.ridesOn(td), m = mid ? scene.tokens.get(mid) : null;
    const mount = m && flightOf(m.actor) ? { id: m.id, name: m.name, up: elev(m) } : null;
    const self = !mid && !me && flightOf(pc) ? { id: td.id, name: td.name, up: elev(td) } : null;
    return E.skyButtons({ crafts, mount, self });
  } catch (e) { console.warn("Malus sky | buttons", e); return []; }
}
// is t what this PC flies by these buttons: the mount under it, or itself (its own Flight, riding and aboard nothing)
const flownBy = (td, t) => (K.ridesOn(td) ? K.ridesOn(td) === t.id : t.id === td.id && !aboardOf(td));
// the player's own click, in their window: what can be told at once; the table's window does the rest (onAsk).
// args: {animal: the craft's or the mount's token id, value: what the box beside the button holds}
export async function press(pc, op, args, { scene, ask }) {
  const td = scene ? K.tokenOn(scene, pc, { live: true }) : null;
  const t = scene?.tokens?.get?.(args?.animal);
  if (!td || !t) return `${first(pc.name)} and that are not both on this map.`;
  const h = ["takeoff", "height", "flyup", "flyheight"].includes(op) ? E.heightOf(args?.value) : null;
  if (h?.error) return h.error;
  if (op.startsWith("fly")) {
    if (!flownBy(td, t)) return `${first(pc.name)} is not riding ${t.name}.`;
    if (!flightOf(t.actor)) return `${t.name} has no Flight trait: it does not fly.`;
    const no = Fall.unable(t, td);      // one that cannot fly has no Land to press either: it falls, as far as the DM says
    if (no) return up(t) ? E.S.fallsNow(t.name, no) : E.S.cannotFlyNow(t.name, no);
  } else {
    if (!isCraft(t)) return `${t.name} is no skycraft.`;
    const on = aboardOf(td)?.craft === t.id;
    if (op === "board") {
      if (on) return `${first(pc.name)} is aboard ${t.name} already.`;
      if (up(t)) return E.S.inAir(t.name);
      if (up(td)) return `${first(pc.name)} is in the air: Land first.`;
      if (E.placesLeft(kindOf(t), peopleOn(t).length) === 0) return E.S.full(t.name);
    } else if (!on) return `${first(pc.name)} is not aboard ${t.name}.`;
    if (["takeoff", "land", "height", "burst"].includes(op)) {
      if (skyOf(t).pilot !== td.id) return `${first(pc.name)} does not have ${t.name}'s controls.`;
      if (sailOf(pc) <= 0) return E.S.noSail(pc.name, t.name);
    }
  }
  ask({ op, pc: pc.id, animal: t.id, craft: t.id, scene: scene.id, yards: h?.yards ?? null });
  return {
    board: `${first(pc.name)} climbs aboard ${t.name}.`, alight: `${first(pc.name)} gets off ${t.name}.`,
    takeoff: `Roll the Sail (Skycraft) Test that opens (or its gold button): a pass lifts ${t.name} ${h?.yards} yards.`,
    land: `Roll the Sail (Skycraft) Test that opens (or its gold button): a pass brings ${t.name} down.`,
    height: `${t.name} to ${h?.yards} yards up.`, burst: `Roll the Sail (Skycraft) Test that opens (or its gold button) for the burst.`,
    flyup: `${t.name} takes to the air. ${E.fallWarning(h?.yards)}`, flyheight: `${t.name} to ${h?.yards} yards up. ${E.fallWarning(h?.yards)}`, flydown: `${t.name} comes down.`,
  }[op] ?? "Done.";
}
// the table's window: mount.js has checked that this user plays the PC
export async function onAsk(m, { pc }) {
  if (!K.tableGM()) return;
  const scene = G().scenes.get(m.scene), td = scene ? K.tokenOn(scene, pc, { live: true }) : null, t = scene?.tokens?.get(m.craft);
  if (!td || !t) return;
  const fight = fightOn(scene), yards = Number(m.yards) || E.DEFAULT_UP, say = (line) => tell(line, pc);
  if (m.op.startsWith("fly")) {
    if (!flownBy(td, t) || !flightOf(t.actor) || Fall.unable(t, td)) return;
    const alone = t.id === td.id;
    if (m.op === "flydown") {
      const list = under(t).filter((x) => x.id !== td.id);
      if (list.length) { say(noRoom(t, list)); return; }
      await put(t, { elevation: 0 }); await put(td, { elevation: 0 });
      say(E.S.flewDown(t.name, alone)); return;
    }
    await put(t, { elevation: yards }); await put(td, { elevation: yards });
    say(E.S.flew(t.name, yards, alone));
    await Fall.ending(t, td);              // a spell's Flight in its last Round: told now, its Turn has started already
    return;
  }
  if (!isCraft(t)) return;
  const on = aboardOf(td)?.craft === t.id;
  if (m.op === "board") {
    if (on || up(t) || K.ridesOn(td) || aboardOf(td) || !ME.touching(K.boxOf(td), K.boxOf(t), K.S_OF(scene))) return;
    if (E.placesLeft(kindOf(t), peopleOn(t).length) === 0) { say(E.S.full(t.name)); return; }
    const pilot = await board(td, t);
    say(E.S.boarded(first(pc.name), t.name, pilot) + (fight ? " (in a fight: that was their Move)" : ""));
    return;
  }
  if (!on) return;
  if (m.op === "alight") {
    if (up(t)) { say(E.S.inAir(t.name)); return; }
    if (!(await alight(td, t))) { say(`No free square beside ${t.name} for ${first(pc.name)} to step down to: make room first.`); return; }
    say(E.S.alighted(first(pc.name), t.name) + (fight ? " (in a fight: that was their Move)" : ""));
    return;
  }
  if (skyOf(t).pilot !== td.id || sailOf(pc) <= 0) return;
  if (m.op === "height") { if (up(t)) say(await rise(t, yards, { pilot: first(pc.name) })); return; }
  if (m.op === "takeoff" && up(t)) return;
  if ((m.op === "land" || m.op === "burst") && !up(t)) return;
  if (m.op === "burst" && !E.mayBurst(kindOf(t))) return;
  if (m.op === "land") { const list = under(t); if (list.length) { say(noRoom(t, list)); return; } }
  const r = await pilotTest(m.op, td, t, { yards, fight });
  if (r.error) { say(`${first(pc.name)}'s Sail (Skycraft) Test could not be given (${r.error}).`); return; }
  if (r.owed) { say({ takeoff: E.S.takeoffOwed, land: E.S.landOwed, burst: E.S.burstOwed }[m.op](pc.name, t.name)); return; }
  say(await afterTest(m.op, t, td, r.result, { yards, fight }));
}

// ---------------------------------------------------------------- the DM's lines (the table GM's window)
// a token by the line's name on this map (exact first, then the start of a name)
function findToken(scene, name) {
  const n = lc(name), all = [...(scene?.tokens ?? [])].filter((t) => !K.gone(t));
  const exact = all.filter((t) => lc(t.name) === n);
  const hits = exact.length ? exact : all.filter((t) => answersTo(t.name, n));
  return hits.length === 1 ? hits[0] : null;
}
const HERE = /^(?:here|where\s+(?:it|they|he|she)\s+(?:is|are|stands?))$/i;
// "> Move: <craft or flier> to <place | here>[, N yards up | land][, no test]" (npc.js, the table GM's window): a
// craft's take-off before the walk and its landing after it, each by its NPC pilot's test (no test: the DM's ruling);
// a flier rises or comes down, its rider with it, by either's name. walk(more): the Scene Maker's own walk. -> null (not the sky's: npc.js walks it) | an answer
export async function moveLine(scene, p, walk) {
  const named = findToken(scene, p?.who), how = p?.how ?? {};
  if (!named) return null;
  if (derailed(named)) return `refused: [Move] ${E.RAIL_WORDS.refused(named.name)}`;   // a mine train off its rails (#214 Build 2)
  const c0 = craftOf(named);
  if (c0) return `failed: [Move] ${named.name} is aboard ${c0.name}: the craft moves, not its people ("> Move: ${c0.name} to ...")`;
  const craft = isCraft(named), td = craft ? named : wingsOf(named), rider = craft ? null : K.riderOf(td), pilot = craft ? pilotOf(td) : null;
  if (pilot && K.playsPC(pilot.actor)) return `refused: [Move] ${E.S.ruleZero(pilot.name, td.name)}`;
  // a Charge by air ends landed beside the foe (Core p. 339), so it comes down by itself (#214)
  const foe = how.charge && !craft ? findToken(scene, p.to) : null, down = !!foe && !up(foe);
  if (down && how.up != null) return `refused: [Move] a Charge by air ends landed beside the foe (Core p. 339): leave the height out of the line, or the charge`;
  const rise_ = how.up != null, land = !!how.land || (down && up(td) && flightOf(td.actor)), here = HERE.test(String(p.to ?? "").trim());
  if (!rise_ && !land) return here ? "ok" : null;
  const pc = [td, rider].find((t) => t && !craft && K.playsPC(t.actor));
  if (pc) return `refused: [Move] ${E.S.ruleZeroFly(pc.name)}`;
  if (!craft && !flightOf(td.actor)) return `refused: [Move] ${td.name} has no Flight trait and is no skycraft`;
  const no = !craft && (rise_ || up(td)) ? Fall.unable(td, rider ?? td) : null, alone = !craft && !rider;
  if (no) return `refused: [Move] ${up(td) ? E.S.mustFall(td.name, no) : E.S.cannotFlyNow(td.name, no)}`;
  const lift = async (e) => { for (const t of [td, rider]) if (t) await put(scene.tokens.get(t.id) ?? t, { elevation: e }); };
  const words = [];
  const go = async () => {
    if (here) return true;
    const said = String((await walk(land && !rise_ ? { lands: true } : {})) ?? "");   // to come down it needs ground nobody stands on
    if (/^ok\b/i.test(said)) { const w = said.replace(/^ok\b[:\s]*/i, "").trim(); if (w) words.push(w); return true; }
    words.push(said.replace(/^failed:\s*/i, "")); return false;
  };
  const done = (ok = true) => `${ok ? "ok" : "failed"}: ${words.filter(Boolean).join(" ")}`.replace(/:\s*$/, "");
  const ruling = !!how.noTest || !craft;
  const npcTest = async (op) => {
    if (!pilot) return { error: `nobody aboard ${td.name} to fly it (cast it with crew, or "> Do: mount <NPC> on ${td.name}")` };
    if (sailOf(pilot.actor) <= 0) return { error: E.S.noSail(pilot.name, td.name) };
    return pilotTest(op, pilot, td, {});
  };
  const fight = fightOn(scene), who = pilot ? pilot.name : td.name;
  if (rise_) {
    const yards = Math.max(1, Math.round(Number(how.up) || E.DEFAULT_UP));
    if (!up(td) && !ruling) {
      const r = await npcTest("takeoff");
      if (r.error) return `failed: [Move] ${r.error}`;
      if (!r.result.ok) return `ok: ${E.S.takeoffFail(who, td.name)}`;
    }
    words.push(craft ? await rise(td, yards, { pilot: who, fight }) : (await lift(yards), E.S.flew(td.name, yards, alone)));
    return done(await go());
  }
  if (!(await go())) return done(false);
  if (!up(td)) return done();
  const list = under(scene.tokens.get(td.id) ?? td);
  if (list.length) { words.push(noRoom(td, list)); return done(); }
  if (!ruling) {
    const r = await npcTest("land");
    if (r.error) { words.push(r.error); return done(false); }
    if (!r.result.ok) { words.push(E.S.landFail(who, td.name)); return done(); }
  }
  words.push(craft ? await fall(scene.tokens.get(td.id) ?? td, { pilot: who, fight }) : (await lift(0), E.S.flewDown(td.name, alone)));
  return done();
}

// ---------------------------------------------------------------- a shot (Core, Flight): fight.js afterSetup asks
// the yards between two tokens' middles as the system measures a shot (the canvas grid when that scene is drawn)
function yardsBetween(a, b) {
  const scene = a.parent, S = K.S_OF(scene);
  const mid = (t) => { const b = K.boxOf(t); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; };
  const pa = mid(a), pb = mid(b);
  const grid = globalThis.canvas?.scene?.id === scene?.id ? globalThis.canvas.grid : scene?.grid;
  try { const d = grid?.measurePath?.([pa, pb])?.distance; if (Number.isFinite(d)) return d; } catch {}
  return (Math.hypot(pa.x - pb.x, pa.y - pb.y) / S) * (Number(scene?.grid?.distance) || 2);
}
// a ranged test just set up -> {mods: [{n, label}], past} | null (nobody in it flies)
export function shotMods(test) {
  if (!K) return null;
  const sp = test?.context?.speaker ?? {}, tg = test?.context?.targets?.[0] ?? null;
  const tScene = G().scenes.get(tg?.scene ?? sp.scene);
  const target = tg?.token ? tScene?.tokens?.get(tg.token) ?? null : null;
  let shooter = sp.token ? G().scenes.get(sp.scene)?.tokens?.get(sp.token) ?? null : null;
  if (!shooter) shooter = (test?.actor?.getActiveTokens?.() ?? [])[0]?.document ?? null;
  const tf = flying(target), sf = flying(shooter);
  if (!tf && !sf) return null;
  let auto = true;
  try { auto = G().settings.get("wfrp4e", "rangeAutoCalculation") !== false; } catch {}
  const bands = test?.item?.system?.range?.bands ?? test?.item?.range?.bands ?? null;
  const d = tf && auto && shooter && target && shooter.parent?.id === target.parent?.id ? yardsBetween(shooter, target) : NaN;
  return E.flightShot({ bands, distance: d, engaged: !!test?.actor?.statuses?.has?.("engaged"), target: tf && auto, shooter: sf });
}

// ---------------------------------------------------------------- coal, the steam gun, a Critical (the table GM's window)
async function coalTick(now = worldNow()) {
  if (!K?.tableGM()) return;
  for (const s of G().scenes) for (const c of s.tokens) {
    const coal = skyOf(c).coal;
    if (!coal || !up(c)) continue;
    const said = E.coalCheck(coal, now);
    if (!said) continue;
    await setSky(c, { coal: { ...coal, said } });
    const line = said === "out" ? E.S.coalOut(c.name) : E.S.coalHour(c.name), p = pilotOf(c);
    tell(line, p?.actor ?? c.actor);
    await whisperPC(p, line);
  }
}
// a steam gun fired from a craft (any window: the test's vehicle, as the vehicle sheet sets it up)
function onRollTest(test) {
  try {
    if (!E.isSteamGun(test?.item?.name)) return;
    const v = test.options?.vehicle ?? test.preData?.options?.vehicle ?? null;
    const m = { scene: v?.scene ?? null, token: v?.token ?? null, actor: v?.actor ?? (test.actor?.type === "vehicle" ? test.actor.id : null) };
    if (!m.token && !m.actor) return;
    toTable("skyShot", m, { what: "your shot" });
  } catch (e) { console.warn("Malus sky | a roll", e); }
}
async function gunShot(m) {
  if (!K.tableGM()) return;
  let c = m.scene && m.token ? G().scenes.get(m.scene)?.tokens?.get(m.token) ?? null : null;
  if (!c && m.actor) for (const s of G().scenes) { c = [...s.tokens].find((t) => t.actorId === m.actor && skyOf(t).coal) ?? null; if (c) break; }
  const coal = skyOf(c).coal;
  if (!c || !coal || !up(c)) return;
  const r = E.coalShot(coal);
  await setSky(c, { coal: r.coal });
  dbg("steam gun", { craft: c.name, shots: r.coal?.shots, heavy: r.heavy });
  if (r.heavy) tell(E.S.coalGun(c.name, E.dur(E.coalLeft(r.coal, worldNow()))), pilotOf(c)?.actor ?? c.actor);
  await coalTick();
}
async function onCritical(item) {
  if (!K?.tableGM() || item?.type !== "critical") return;
  const a = item.parent;
  if (a?.documentName !== "Actor" || a.type !== "vehicle") return;
  const tds = a.isToken && a.token ? [a.token] : [...G().scenes].flatMap((s) => [...s.tokens].filter((t) => t.actorId === a.id && t.actorLink));
  for (const c of tds) { const line = critLine(c); if (line) tell(line, pilotOf(c)?.actor ?? a); }
}
// what a Critical does to a craft in the air (the Dwarfs book), "" for anything else. The fight engine puts no Critical
// item on a vehicle (#129): it asks here for its own line; one the DM puts on the sheet still comes by onCritical
export const critLine = (c) => (c && isCraft(c) && up(c) ? E.S.critical(c.name, elev(c)) : "");

// ---------------------------------------------------------------- a craft's own weapon (#118)
// the book's weapon for a craft (sky-engine.js armsOf) that its sheet lacks, from the Dwarfs items pack -> [item data]
async function armData(name, have = []) {
  const want = E.armsMissing(name, have);
  const p = want.length ? G().packs.get(E.ITEMS_PACK) : null;
  if (!p) return [];
  const out = [];
  try {
    const idx = [...await p.getIndex({ fields: ["type"] })];
    for (const w of want) {
      const e = idx.find((x) => x.type === "weapon" && lc(x.name) === lc(w));
      const d = e ? (await p.getDocument(e._id))?.toObject?.() : null;
      if (!d) continue;
      delete d._id;
      out.push(d);
    }
  } catch (e) { console.warn("Malus sky | the Dwarfs items pack", e); }
  return out;
}
const weaponsOf = (a) => [...(a?.itemTypes?.weapon ?? [...(a?.items ?? [])].filter((i) => i.type === "weapon"))].map((i) => i.name);
// a craft cast on a map (Scene Maker cast) armed as the book has it -> {added: [names], line} | null (no craft)
export async function arm(sceneId, tokenId) {
  const td = G().scenes.get(sceneId)?.tokens?.get(tokenId) ?? null;
  if (!td?.actor || !isCraft(td)) return null;
  const data = await armData(vehicleNames(td), weaponsOf(td.actor));
  if (!data.length) return { added: [], line: "" };
  await td.actor.createEmbeddedDocuments("Item", data);
  const added = data.map((d) => d.name);
  dbg("armed", { craft: td.name, added });
  return { added, line: E.S.armed(td.name, added) };
}

// A vehicle newly made from its book sheet starts whole: the Dwarfs pack stores its craft at 0 Wounds, which reads as a
// wreck (seen on the PC, #129). Asked when the sheet is made (Scene Maker cast, paid below) and at a later cast of a
// sheet whose tokens are not linked to it, never for a linked one: a craft shot down in play stays down. -> true when set
export async function whole(actor) {
  if (actor?.type !== "vehicle") return false;
  const fixed = await byTheBook(actor), w = actor.system?.status?.wounds;
  if (!w || Number(w.value) > 0 || !(Number(w.max) > 0)) return fixed;
  await actor.update({ "system.status.wounds.value": Number(w.max) });
  return true;
}

// ---------------------------------------------------------------- the mine train (#214 Build 2)
// A Mining Carriage's sheet gets the Dwarfs book's numbers, which the pack's sheet lacks (asked with whole(), so at a cast
// and at a sale) -> true when something was set
async function byTheBook(actor) {
  if (!E.isMineTrain([actor.flags?.world?.[E.FLAG]?.sheet, actor.name].filter(Boolean))) return false;
  const x = E.mineTrainSheet(), sy = actor.system ?? {}, set = {};
  const want = { "system.characteristics.t.initial": [sy.characteristics?.t?.initial, x.t], "system.status.wounds.max": [sy.status?.wounds?.max, x.wounds],
    "system.details.move.value": [sy.details?.move?.value, x.move], "system.status.carries.max": [sy.status?.carries?.max, x.carries], "system.vehicleType": [sy.vehicleType, x.type] };
  for (const [k, [has, book]] of Object.entries(want)) if (typeof book === "string" ? has !== book : Number(has) !== book) set[k] = book;
  if (!Object.keys(set).length) return false;
  await actor.update(set);
  return true;
}
export const isMineTrain = (td) => !!td && E.isMineTrain(vehicleNames(td));
const railsOf = (td) => td?.flags?.world?.[E.RAILS] ?? {};
export const derailed = (td) => !!railsOf(td).derailed;
// the Scene Maker's cast, "carts: 2": each cart hooked on is +100 carried and -1 Move, on this token's own sheet -> the words
export async function carts(sceneId, tokenId, n) {
  const td = G().scenes.get(sceneId)?.tokens?.get?.(tokenId);
  if (!td?.actor) return "";
  if (!isMineTrain(td)) return `${td.name} takes no carts: only a Mining Carriage pulls them.`;
  const x = E.mineTrainSheet({ carts: n });
  await td.actor.update({ "system.details.move.value": x.move, "system.status.carries.max": x.carries });
  await td.update({ [`flags.world.${E.RAILS}.carts`]: x.carts });
  return E.RAIL_WORDS.carts(td.name, x);
}
// a Critical on it (fight-vehicle.js vehicleCritical): off its rails -> the words | ""
export async function derail(td) {
  if (!isMineTrain(td)) return "";
  if (!derailed(td)) await td.update({ [`flags.world.${E.RAILS}.derailed`]: true });
  return E.RAIL_WORDS.derailed(td.name);
}
// "> Do: rails <carriage>": the DM says it was lifted back
export async function rails(td) {
  if (!isMineTrain(td)) return E.RAIL_WORDS.notOne(td.name);
  if (!derailed(td)) return E.RAIL_WORDS.onRails(td.name);
  await td.update({ [`flags.world.${E.RAILS}.-=derailed`]: null });
  return E.RAIL_WORDS.back(td.name);
}
// the table state's words (magic.js statusLine carries them to the DM Helper's status)
export function railsStatus(scene) {
  const off = [...(scene?.tokens ?? [])].filter((t) => derailed(t) && !t.hidden).map((t) => t.name);
  return off.length ? E.RAIL_WORDS.status(off) : "";
}

// ---------------------------------------------------------------- buying one (shop.js offer and its bill)
let INDEX = null;
async function craftIndex() {
  if (INDEX) return INDEX;
  const p = G().packs.get(E.PACK);
  if (!p) return [];
  try {
    const idx = await p.getIndex({ fields: ["type", "system.vehicleType", "system.details.price"] });
    INDEX = [...idx].map((e) => ({ pack: E.PACK, id: e._id, name: e.name, type: e.type, vehicleType: e.system?.vehicleType, gc: Number(e.system?.details?.price?.gc) || 0 }));
  } catch (e) { console.warn("Malus sky | the Dwarfs pack", e); return []; }
  return INDEX;
}
// the craft's sheet for an offer's item name -> {pack, id, name, gc (the price, the book's table when the sheet has
// none)} | null
export async function sheetFor(name) {
  const s = E.craftSheet(name, await craftIndex());
  return s ? { ...s, gc: E.priceGC(s) } : null;
}
export const isDwarf = (pc) => E.isDwarf(pc?.system?.details?.species?.value);
// Pay landed on a craft's bill (upkeep.js after shop.js settle): the craft made from the Dwarfs sheet, the player's,
// beside the buyer when their token stands on a map outdoors. -> the craft's actor | null
export async function paid(bill) {
  if (!K?.tableGM() || !bill?.sky) return null;
  const pc = G().actors.get(bill.actor);
  if (!pc) return null;
  const src = await G().packs.get(bill.sky.pack)?.getDocument?.(bill.sky.id);
  if (!src) { tell(`${first(pc.name)} paid for a ${bill.sky.name}, but its sheet could not be loaded from the Dwarfs pack: make it by hand.`, pc); return null; }
  const data = src.toObject();
  delete data._id;
  const space = K.spaceOf(pc), name = E.craftName(pc.name, bill.sky.name), pt = data.prototypeToken ?? {};
  data.name = name;
  data.folder = await K.folderFor(space);
  data.ownership = { default: 0, ...Object.fromEntries(K.readersOf(pc).filter((id) => !G().users.get(id)?.isGM).map((id) => [id, OWNER()])) };
  data.prototypeToken = { ...pt, name, actorLink: true, disposition: 1, flags: { ...(pt.flags ?? {}), wfrp4e: { ...(pt.flags?.wfrp4e ?? {}), hidePassengers: true } } };
  data.flags = { ...(data.flags ?? {}), world: { ...(data.flags?.world ?? {}), ...(space === "sandbox" ? { sandbox: true } : {}),
    [E.FLAG]: { owner: pc.id, space, made: Date.now(), sheet: bill.sky.name } } };
  const arms = await armData(bill.sky.name, (data.items ?? []).filter((i) => i.type === "weapon").map((i) => i.name));   // #118
  if (arms.length) data.items = [...(data.items ?? []), ...arms];
  const craft = await globalThis.Actor.create(data);
  await whole(craft);
  let placed = false;
  for (const scene of [G().scenes.active, globalThis.canvas?.scene].filter(Boolean)) {
    const td = K.tokenOn(scene, pc, { live: true });
    if (!td || ME.mapKind(scene.flags?.world ?? {}, scene.name) !== "outdoor") continue;
    const S = K.S_OF(scene), w = (Number(pt.width) || 1) * S, h = (Number(pt.height) || 1) * S;
    const taken = [...scene.tokens].filter((t) => t.id !== td.id && !K.gone(t)).map(K.boxOf);
    const spot = ME.freeBeside({ box: K.boxOf(td), size: { w, h }, S, bounds: K.boundsOf(scene), taken, walls: K.wallsOf(scene), rings: 4 });
    if (!spot) continue;
    try {
      const t = (await craft.getTokenDocument({ x: spot.x, y: spot.y, hidden: false })).toObject();
      Object.assign(t, { x: Math.round(spot.x), y: Math.round(spot.y), hidden: false, actorLink: true });
      delete t._id;
      await scene.createEmbeddedDocuments("Token", [t], { malusMount: true, malusSky: true });
      placed = true;
      break;
    } catch (e) { console.warn("Malus sky | the craft's token", e); }
  }
  tell(`${E.S.paid({ pc: pc.name, craft: name, sheet: bill.sky.name, placed })}${arms.length ? ` ${E.S.armed(name, arms.map((d) => d.name))}` : ""}`, pc);
  await K.whisper(pc, `${name} is yours. ${sailOf(pc) > 0 ? `When ${first(pc.name)} stands beside it on a map, your panel shows Board; aboard, Take off.` : `Only someone with advances in Sail (Skycraft) flies it.`}`, ALIAS);
  K.note("craft paid", { pc: pc.name, craft: name });
  return craft;
}

// ---------------------------------------------------------------- what a skycraft is to aboard.js
const SKYCRAFT = {
  key: "sky", flag: E.FLAG, seat: "pilot", is: isCraft,
  skill: (a) => sailItem(a),
  takes: (td) => sailOf(td.actor) > 0,          // the first aboard with Sail (Skycraft) takes free controls
  room: (c, aboard) => E.placesLeft(kindOf(c), aboard),
  shut: (c, dm) => (up(c) ? E.S.inAir(c.name) + (dm ? ` ("> Move: ${c.name} to here, land")` : "") : ""),
  still: (c) => (up(c) ? E.S.inAir(c.name) : ""),   // in the air the craft moves, not its people
  lines: E.S,
};

// ---------------------------------------------------------------- wiring (mount.js initMount hands the kit over)
export function initSky(kit) {
  K = kit;
  Aboard.addKind(SKYCRAFT);
  // journeys by air (#148): air.js, with this file's hands for a craft's token
  let journey = null;
  try { journey = Air.initAir(kit, { engine: E, isCraft, up, vehicleNames, rise: (c, yards, pilot) => rise(c, yards, { pilot: pilot ?? pilotOf(c)?.name ?? c.name }), fall: (c, pilot) => fall(c, { pilot: pilot ?? pilotOf(c)?.name ?? c.name }) }); }
  catch (e) { console.error("Malus sky | journeys by air failed to load", e); }
  if (globalThis.MalusSky) globalThis.MalusSky.journey = journey;
  const H = globalThis.Hooks;
  if (!H || initSky.done) return globalThis.MalusSky;
  initSky.done = true;
  noWallsUp();
  H.on("updateToken", (td, ch) => { onUpdateToken(td, ch); });
  H.on("updateWorldTime", (now) => { coalTick(now).catch((e) => console.warn("Malus sky | coal", e)); });
  H.on("createItem", (item) => { onCritical(item).catch((e) => console.warn("Malus sky | a Critical", e)); });
  H.on("wfrp4e:rollTest", onRollTest);
  onPress("skyShot", gunShot);
  try { for (const op of ["takeoff", "land", "burst"]) tests()?.onResult?.(`sky_${op}`, resultHandler(op)); }
  catch (e) { console.warn("Malus sky | test handlers", e); }
  globalThis.MalusSky = {
    build: E.BUILD, engine: E, OPS, isCraft, flying, up, over, noWallsUp, buttonsFor, shotMods, moveLine, sheetFor, isDwarf, paid, falls: Fall.line,
    arm, whole, vehicleNames, critLine, lines: E.S, journey, isMineTrain, derailed, derail, rails, carts, railsStatus,
    // the PC step (dm-kit/build-test/mounts/test-skycraft.mjs): what this window did
    test: { arms: async (name) => (await armData(name)).map((d) => d.name), coalTick: (now) => coalTick(now) },
  };
  console.log(`Malus DM | skycraft ready (${E.BUILD})`);
  return globalThis.MalusSky;
}
