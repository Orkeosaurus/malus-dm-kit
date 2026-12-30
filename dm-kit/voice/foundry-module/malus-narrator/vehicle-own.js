// Malus Narrator: a player's own cart, wagon or coach, in Foundry (driven vehicles #131, Build 1; brief
// project-files/briefs/driven-vehicles.md, "Owning one, and its load"). The rules are vehicle-drive.js (pure); how a
// vehicle stands and moves on a map is vehicle.js, who sits on it aboard.js. Here:
//   - the panel's buttons for a vehicle (each player's window, for the PC it plays): Board, Get off, Take the reins, Let go,
//     the handles, Hitch, Unhitch, Cut loose, Load, Take, Leave, Bring. The player's own click; the table GM's window does it.
//   - its goods: an item moved between a PC's sheet and the vehicle's, one line at the table for each; the team's share of the
//     load kept as one flagged item on each animal's sheet, so the system counts it against their own limit.
//   - bought (shop.js offer, Pay), sold (its goods back to its owner, its sheet to the Build bin), mended.
//   - new maps: it comes with its owner's token, its team in harness, those who sat on it back on it; a map indoors or
//     underground leaves it outside.
// A river boat (Build 3) is owned, loaded, bought and left the same way: her oars and tiller, and the water she needs, are boat.js's.
// An owned vehicle's sheet keeps world.malusVehicle (vehicle-drive.js stateOf). Campaign-neutral: no scene, actor or player
// name here. Proved in the PC step (dm-kit/build-test/vehicles/).
import * as V from "./vehicle-drive.js";
import * as ME from "./mount-engine.js";
import * as Aboard from "./aboard.js";
import * as Land from "./vehicle.js";
import * as Wreck from "./vehicle-wreck.js";
import * as Boat from "./boat.js";
import * as Hull from "./boat-wreck.js";
import { dryWord } from "./boat-engine.js";
import { traitsOf } from "./mount-fight.js";
import { setTimeout, clearTimeout } from "./clock.js";   // timers that keep time in a covered window (#52)

export const OPS = new Set(["getin", "getoff", "reins", "letgo", "hands", "handsoff", "hitch", "unhitch", "cutloose", "load", "takeout", "vleave", "vbring"]);
const MOD = "malus-narrator";
const SOCKET = `module.${MOD}`;
const MARK = { malusMount: true, malusAboard: true };
const ALIAS = "Your vehicle";
const HARNESS = "malusHarness";      // on the item that is an animal's share of the load
const ARRIVE_MS = 2200;              // after a PC's token is put on a map: once its led animals have come (mount.js, 1200)
const OWNER = () => globalThis.CONST?.DOCUMENT_OWNERSHIP_LEVELS?.OWNER ?? 3;
const G = () => globalThis.game;
const S = V.S, B = V.B;
const first = ME.first;
const lc = (s) => String(s ?? "").trim().toLowerCase();
const esc = (s) => String(s ?? "").replace(/[<>&"]/g, (ch) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[ch]);
const num = (x) => Number(x?.value ?? x) || 0;
const T = { dice: [] };
let K = null;

const stateOf = (a) => V.stateOf(Land.flagOf(a));
const owned = (a) => !!Land.flagOf(a).owner;
const binned = (a) => !!a?.getFlag?.("world", "buildBin");
const keep = (a, patch) => a.update({ [`flags.world.${V.FLAG}`]: { ...Land.flagOf(a), ...patch } });
export const vehiclesOf = (pc) => (pc ? G().actors.filter((a) => a.type === "vehicle" && Land.flagOf(a).owner === pc.id && !binned(a)) : []);
const inFight = (scene, a) => [...(G().combats ?? [])].some((c) => c.started && (c.scene?.id ?? c.sceneId) === scene?.id && [...(c.combatants ?? [])].some((cb) => cb.actorId === a?.id));
const outdoors = (scene) => !!scene && ME.mapKind(scene.flags?.world ?? {}, scene.name) === "outdoor";
const water = (a) => !!Land.specOf(a)?.water;
const isHull = (a) => water(a) || !!a?.flags?.world?.malusBoat;      // a ship of the sea with a hole in her is patched the same way
// may this one be on this map? A boat where there is water, a cart outdoors
const fitsMap = (a, scene) => (water(a) ? Boat.hasWater(scene) : outdoors(scene));
const sceneToken = (scene, id) => scene?.tokens?.get?.(id) ?? null;

// ---------------------------------------------------------------- goods
const GOODS = new Set(["trapping", "weapon", "armour", "ammunition", "container", "cargo"]);   // coin leaves a sheet only by its player's Pay
const countOf = (i) => (i.system?.quantity === undefined ? 1 : Math.max(0, num(i.system.quantity)));
const inUse = (i) => [i.system?.equipped, i.system?.worn].some((x) => x === true || x?.value === true);
// what of a sheet's may go from one to the other: nothing worn or in hand, no container with something in it, no animal's
// packs, no share of a load
function movable(a) {
  const items = [...(a?.items ?? [])], holds = new Set(items.map((i) => i.system?.location?.value).filter(Boolean));
  return items.filter((i) => GOODS.has(i.type) && countOf(i) > 0 && !inUse(i) && !(i.type === "container" && holds.has(i.id)) && !i.flags?.world?.malusMountOf && !i.flags?.world?.[HARNESS])
    .map((i) => ({ id: i.id, name: i.name, n: countOf(i) })).sort((x, y) => x.name.localeCompare(y.name));
}
// n of an item from one sheet to the other: made there (or added to a stack like it) before it leaves here
async function shift(from, to, item, n) {
  const have = countOf(item), take = Math.max(1, Math.min(have, Math.floor(Number(n) || have)));
  const data = item.toObject();
  delete data._id;
  if (data.system?.quantity !== undefined) data.system.quantity = typeof data.system.quantity === "object" ? { ...data.system.quantity, value: take } : take;
  if (data.system?.location?.value !== undefined) data.system.location = { ...data.system.location, value: "" };
  const facts = (i) => JSON.stringify([i.name, i.type, num(i.system?.encumbrance), i.system?.qualities?.value ?? [], i.system?.flaws?.value ?? []]);
  const stack = data.system?.quantity !== undefined && item.type !== "container" ? [...(to.items ?? [])].find((i) => i.id !== item.id && !inUse(i) && facts(i) === facts(item)) : null;
  if (stack) await stack.update({ "system.quantity.value": countOf(stack) + take });
  else await to.createEmbeddedDocuments("Item", [data]);
  if (take < have) await item.update({ "system.quantity.value": have - take });
  else await item.delete();
  return `${take > 1 ? `${take} ` : ""}${item.name}`;
}
// one line everyone sees, so nobody's goods move unseen
async function post(text) {
  try { await globalThis.ChatMessage.create({ content: `<p>${esc(text)}</p>`, speaker: { alias: "Goods" }, flags: { [MOD]: { machine: true } } }); }
  catch (e) { console.warn("Malus vehicle | a line at the table", e); }
}
const shareItem = (a) => [...(a?.items ?? [])].find((i) => i.flags?.world?.[HARNESS]) ?? null;
// a token of its own still in harness on another map: an old one's end is not the end of its work
const pullsElsewhere = (t) => !!t.actorLink && G().scenes.some((s) => [...s.tokens].some((x) => x.actorId === t.actorId && x.id !== t.id && Land.harnessOf(x) && !K.gone(x)));
// What each animal pulls, as one item on its sheet: the vehicle and all on it, a tenth of it, shared evenly (EiS).
// off: the token just let out of harness, whose share goes
async function burden(v, off = null) {
  if (off?.actor && !Land.harnessOf(off) && !pullsElsewhere(off)) await shareItem(off.actor)?.delete();
  if (!v) return;
  const beasts = Land.teamOf(v), share = V.shareOf({ own: Land.specOn(v)?.enc, load: Land.loadOf(v).load, count: beasts.length });
  for (const t of beasts) {
    const i = shareItem(t.actor);
    if (i) { if (Math.abs(num(i.system?.encumbrance) - share) >= 0.05) await i.update({ "system.encumbrance.value": share }); }
    else await t.actor?.createEmbeddedDocuments?.("Item", [{ name: "In harness: its share of the load", type: "trapping", img: "icons/svg/anchor.svg",
      system: { encumbrance: { value: share }, quantity: { value: 1 } }, flags: { world: { [HARNESS]: true } } }]);
  }
}

// ---------------------------------------------------------------- what an owned one remembers
// who is on it, who drives and what pulls it, kept on its sheet for the next map; those aboard whose token is not on this
// map yet, or has only just been put on it (arriving), stay on the list
const arriving = new Set();   // actor ids: a token of theirs was made a moment ago, and arrive() has not run for it
async function remember(v, off = null) {
  if (!K.tableGM()) return;
  await burden(v, off);
  const a = v ? G().actors.get(v.actorId) : null;
  if (!a || !owned(a)) return;
  const st = stateOf(a), here = new Set([...v.parent.tokens].filter((t) => !K.gone(t)).map((t) => t.actorId)), waits = (id) => !!id && (!here.has(id) || arriving.has(id));
  const d = Aboard.driver(v)?.actorId ?? (waits(st.driver) ? st.driver : null);
  const team = new Set([...Land.teamOf(v).map((t) => t.actorId), ...beasts(a).map((b) => b.id).filter(waits)]);
  const next = { aboard: [...new Set([...Aboard.people(v).map((t) => t.actorId), ...st.aboard.filter(waits)])], driver: d, team: [...team] };
  if (JSON.stringify(next) !== JSON.stringify({ aboard: st.aboard, driver: st.driver, team: st.team })) await keep(a, next);
}

// ---------------------------------------------------------------- the player's buttons (every window that plays a PC)
function viewOf(pc, td, v, scene) {
  const spec = Land.specOn(v), d = Aboard.driver(v), size = K.S_OF(scene), me = K.boxOf(td), it = K.boxOf(v), h = Land.harnessOf(td), team = Land.teamOf(v);
  const aboard = Aboard.aboardOf(td)?.craft === v.id, hands = h?.vehicle === v.id, beside = !aboard && !hands && !K.ridesOn(td) && !Aboard.aboardOf(td) && !h && ME.touching(me, it, size);
  const near = (t) => ME.touching(it, K.boxOf(t), size) || ME.touching(me, K.boxOf(t), size), folk = V.byPeople(spec);
  const led = !folk && team.length < spec.max ? K.animalsOf(pc).filter((a) => K.owned(a) && K.stateOf(a).state === "led" && !K.stateOf(a).dead).map((a) => K.tokenOn(scene, a, { live: true })).filter((t) => t && near(t)) : [];
  const row = { id: v.id, name: v.name, people: folk, beside, aboard, hands, handsLeft: folk ? spec.max - Land.handsOf(v).length : 0, reins: d ? (d.id === td.id ? "me" : "other") : null, loose: !!Wreck.looseOf(v), moving: !!Wreck.gaitOf(v),
    mine: Land.flagOf(v.actor).owner === pc.id, state: "with", here: true, fight: inFight(scene, pc),
    hitch: led.map((t) => ({ id: t.id, name: t.name })), team: team.map((t) => ({ id: t.id, name: t.name, mine: K.stateOf(t.actor).owner === pc.id })),
    own: movable(pc), goods: movable(v.actor) };
  return spec.water ? { ...row, ...Boat.viewOf(v, td, row) } : row;
}
const nobody = { beside: false, aboard: false, hands: false, reins: null, team: [], hitch: [] };
// -> {buttons, notes}: its load and its pace in words for anyone aboard it, at its handles or beside it
export function viewFor(pc, scene) {
  try {
    if (!pc || !K) return { buttons: [], notes: [] };
    const td = scene ? K.tokenOn(scene, pc, { live: true }) : null, list = [], notes = [];
    for (const v of td ? scene.tokens : []) {
      if (K.gone(v) || v.hidden || !Land.specOn(v)) continue;
      const x = viewOf(pc, td, v, scene), near = x.aboard || x.beside || x.hands || x.deckhand;
      if (!near && !x.mine) continue;
      list.push(x);
      if (!near) continue;
      const paces = Land.pacesOf(v);
      notes.push(`${v.name}: ${V.loadWords(Land.loadOf(v), x.boat ? "Boat Handling" : "Drive")}${Object.keys(paces).length ? `; ${Land.paceWords(v, paces, "").replace(/^: /, "")}` : ""}${x.boat && Boat.noteOf(v) ? `; ${Boat.noteOf(v)}` : ""}`);
    }
    for (const a of vehiclesOf(pc)) if (!list.some((x) => sceneToken(scene, x.id)?.actorId === a.id)) {
      const st = stateOf(a);
      if (Land.specOf(a)?.deck || Boat.stateOf(a).sunk) continue;   // a map of her own: the DM opens it
      if (st.state === "left" && !water(a) || fitsMap(a, scene)) list.push({ ...nobody, id: a.id, name: a.name, mine: true, state: st.state, place: st.place, here: false });
      if (st.state === "left") notes.push(`${a.name} waits ${st.place}`);
    }
    return { buttons: V.buttons({ vehicles: list }), notes };
  } catch (e) { console.warn("Malus vehicle | buttons", e); return { buttons: [], notes: [] }; }
}
// the player's own click, in their window; the table's window does it all and tells the DM (onAsk).
// args: {animal: the vehicle's token (or, for one not on this map, its sheet), with: an animal's token, item, amount, place}
export async function press(pc, op, args, { scene, ask }) {
  const td = scene ? K.tokenOn(scene, pc, { live: true }) : null, v = sceneToken(scene, args?.animal), a = v?.actor ?? G().actors.get(args?.animal), who = first(pc.name);
  if (!a || (!v && !["vbring", "vleave"].includes(op))) return `${who} and that are not both on this map.`;
  if (v && !td) return `${who} has no token on this map.`;
  if (op === "reins" && Aboard.driver(v)) return S.reinsTaken(Aboard.driver(v).name, v.name);
  const boat = Land.specOf(a)?.water;
  if (op === "vleave" && v && (Aboard.people(v).length || Land.handsOf(v).length)) return `Someone is still on ${v.name}: everyone gets off first.`;
  if (["load", "takeout"].includes(op) && !args.item) return "Pick what to move in the box beside the button.";
  const beast = args.with ? sceneToken(scene, args.with) : null, name = v?.name ?? a.name;
  ask({ op, pc: pc.id, animal: args.animal, scene: scene?.id ?? null, with: args.with ?? null, item: args.item ?? null, amount: Number(args.amount) || null, place: args.place ?? "" });
  return { getin: v && (Wreck.looseOf(v) || Wreck.gaitOf(v)) ? `${who} leaps for ${name}: roll the Athletics Test that opens (or its gold button).` : `${who} climbs onto ${name}.`, getoff: `${who} gets off ${name}.`, reins: `${who} takes the reins of ${name}: drag it, or your own token.`, letgo: boat ? B.letGo(who, name) : `${who} lets go of the reins.`,
    hands: `${who} goes to the handles of ${name}.`, handsoff: `${who} lets go of the handles.`, hitch: `${beast?.name ?? "The animal"} goes into harness.`, unhitch: `${beast?.name ?? "The animal"} comes out of harness.`,
    cutloose: `${who} cuts ${beast?.name ?? "it"} loose.`, load: `Loading ${name}.`, takeout: `Taking it off ${name}.`, vleave: S.left(pc.name, name, ME.leftPlace(args.place, scene ? ME.mapPlace(scene.name, scene.flags?.world) : "")), vbring: S.brought(pc.name, name) }[op] ?? "Done.";
}

// ---------------------------------------------------------------- the click, done (the table GM's window)
// mount.js has checked that this user plays the PC. One click at a time: a second press of the same button finds what the
// first one left, so nothing is moved twice
let queue = Promise.resolve();
export function onAsk(m, o) {
  const done = queue.then(() => doAsk(m, o));
  queue = done.catch(() => {});
  return done;
}
async function doAsk(m, { pc }) {
  if (!K.tableGM()) return;
  const scene = G().scenes.get(m.scene), td = scene ? K.tokenOn(scene, pc, { live: true }) : null, v = sceneToken(scene, m.animal), who = first(pc.name);
  const say = (line) => Aboard.tell(line, pc), no = async (line) => { say(line); await K.whisper(pc, line, ALIAS); };
  if (m.op === "vbring" || m.op === "vleave") {
    const a = v?.actor ?? G().actors.get(m.animal);
    if (Land.flagOf(a).owner !== pc.id) return;
    return m.op === "vleave" ? leave(pc, a, scene, m.place) : bring(pc, a, scene, td);
  }
  if (!td || !v || !Land.specOn(v)) return;
  const x = viewOf(pc, td, v, scene), beast = m.with ? sceneToken(scene, m.with) : null, fight = x.fight;
  if (m.op === "getin") {
    const a = K.boxOf(td), b = K.boxOf(v), mid = (o) => ({ x: o.x + o.w / 2, y: o.y + o.h / 2 });
    if (!x.beside || x.deck || ME.wallBetween(mid(a), mid(b), K.wallsOf(scene))) return;
    const leapt = x.boat ? null : await Wreck.leap(td, v);   // it is moving: an Athletics Test
    if (leapt) return say(leapt);
    await Aboard.board(td, v);
    return say(S.boarded(who, v.name, fight));
  }
  if (m.op === "hands") {
    if (!x.beside || !x.people) return;
    const why = await Land.holdHandles(v, td);
    return why ? no(why) : say(S.hands(who, v.name, Land.handsOf(v).length, Land.specOn(v).min));
  }
  if (m.op === "handsoff") {
    if (!x.hands) return;
    await Land.release(td);
    return say(S.handsOff(who, v.name, Land.handsOf(v).length, Land.specOn(v).min));
  }
  if (m.op === "getoff") {
    if (!x.aboard || x.loose || x.deck) return;
    const moving = Land.onTheMove(v);
    if (!(await Aboard.alight(td, v))) return no(`No free square beside ${v.name} for ${who} to get down to: make room first.`);
    return say(S.alighted(who, v.name, fight, moving));
  }
  if (m.op === "reins") {
    if (!x.aboard || x.people || x.boat || !(await Aboard.take(td, v))) return;
    const raw = Land.teamOf(v).filter((t) => !ME.trainedOf(traitsOf(t.actor)).has("drive")).map((t) => t.name);
    return say(S.reins(who, v.name, Land.drives(pc)) + (raw.length ? S.untrained(raw) : ""));
  }
  if (m.op === "letgo") { if (x.reins !== "me") return; await Aboard.letGo(v); return say((x.boat ? B : S).letGo(who, v.name)); }
  if (m.op === "hitch") {
    if (!x.hitch.some((h) => h.id === m.with) || fight || !(x.beside || x.aboard)) return;
    if (K.riderOf(beast)) return no(S.hitchRidden(beast.name));
    const why = await Land.hitch(v, beast);
    if (why) return no(why);
    await K.setState(beast.actor, { state: "hitched", hitchedTo: v.actorId });
    return say(S.hitched(who, beast.name, v.name, Land.teamOf(v).length, Land.specOn(v).min));
  }
  if (m.op === "unhitch" || m.op === "cutloose") {
    if (!x.team.some((t) => t.id === m.with && t.mine) || !(x.beside || x.aboard)) return;
    await Land.release(beast);
    await K.setState(beast.actor, { state: "led", hitchedTo: null });
    const line = (fight ? S.cutLoose : S.unhitched)(who, beast.name, v.name), joins = await Wreck.joinFight(sceneToken(scene, beast.id));
    return say(joins ? `${line} ${joins}` : line);
  }
  if (m.op === "load" || m.op === "takeout") {
    const [from, to, list, line] = m.op === "load" ? [pc, v.actor, x.own, S.loaded] : [v.actor, pc, x.goods, S.took];
    if (!(x.beside || x.aboard || x.hands || x.deckhand) || !list.some((i) => i.id === m.item)) return;
    const what = await shift(from, to, from.items.get(m.item), m.amount);
    await burden(v);
    const text = line(who, what, v.name, V.loadWords(Land.loadOf(v), x.boat ? "Boat Handling" : "Drive"));
    await post(text);
    return say(text);
  }
}

// ---------------------------------------------------------------- with the party, or left
const beasts = (a) => stateOf(a).team.map((id) => G().actors.get(id)).filter((b) => { const st = b && K.owned(b) ? K.stateOf(b) : null; return st?.state === "hitched" && st.hitchedTo === a.id && !st.dead; });
async function putAway(scene, a) { for (const x of [a, ...beasts(a)]) await K.stow(scene, x); }
async function leave(pc, a, scene, typed) {
  const v = scene ? K.tokenOn(scene, a, { live: true }) : null;
  if (v && (Aboard.people(v).length || Land.handsOf(v).length)) return;
  const place = ME.leftPlace(typed, scene ? ME.mapPlace(scene.name, scene.flags?.world) : "");
  await keep(a, { state: "left", place, auto: false, aboard: [], driver: null });
  for (const b of beasts(a)) await K.setState(b, { place, away: true });
  if (scene) await putAway(scene, a);
  Aboard.tell(S.left(pc.name, a.name, place), pc);
}
async function bring(pc, a, scene, td) {
  if (Boat.stateOf(a).sunk) return K.whisper(pc, B.sunk(a.name), ALIAS);
  await keep(a, { state: "with", place: "", auto: false });
  for (const b of beasts(a)) await K.setState(b, { place: "", away: false });
  if (td && !Land.specOf(a)?.deck && fitsMap(a, scene) && !(await comeAlong(scene, td, a, pc))) return K.whisper(pc, water(a) ? B.noWaterBring(a.name) : `${a.name} finds no room beside ${first(pc.name)} here: make some, and press Bring again.`, ALIAS);
  Aboard.tell(S.brought(pc.name, a.name), pc);
}
// An animal in harness to a vehicle that will not bring it to this map: the DM's own cart on another map, one sold. It is
// led again. -> true when it was one
export async function strayed(scene, animal) {
  const v = G().actors.get(K.stateOf(animal).hitchedTo), t = K.tokenOn(scene, animal, { live: true });
  if ((v && owned(v) && !binned(v)) || (t && Land.pulling(t))) return false;
  for (const s of G().scenes) for (const x of [...s.tokens].filter((y) => y.actorId === animal.id && Land.harnessOf(y))) await Land.release(x);
  await shareItem(animal)?.delete();
  await K.setState(animal, { state: "led", hitchedTo: null });
  return true;
}
// an owned vehicle beside its owner's token, turned the way it finds room, its team in harness -> its token | null
async function comeAlong(scene, td, a, pc) {
  const spec = Land.specOf(a), team = beasts(a), size = K.S_OF(scene), had = K.tokenOn(scene, a);
  const mine = new Set([had?.id, ...team.map((b) => K.tokenOn(scene, b)?.id)]);
  const tokens = [...scene.tokens].filter((t) => !mine.has(t.id) && !K.gone(t)).map((t) => ({ name: t.name, box: K.boxOf(t) }));
  const spot = V.spotFor({ near: K.boxOf(td), spec, team: team.length, S: size, bounds: K.boundsOf(scene), walls: K.wallsOf(scene), tokens, rings: spec.water ? Boat.FAR : 8, afloat: spec.water ? Boat.afloatOn(scene) : null });
  if (!spot) { Aboard.tell(`${a.name} (${first(pc.name)}'s) found no room beside ${first(pc.name)} on "${scene.name}": it waits off the map until there is some (the player's Bring brings it).`, pc); return null; }
  let v = await K.placeAt(scene, a, spot.box.x, spot.box.y);
  if (!v) return null;
  v = await Land.turnTo(v, spot.face);
  await Aboard.put(v, { x: spot.box.x, y: spot.box.y, elevation: 0 });
  for (const b of team) {
    const has = K.tokenOn(scene, b);
    if (has && Land.harnessOf(has)?.vehicle === v.id && !K.gone(has)) continue;
    const t = await K.placeAt(scene, b, spot.box.x, spot.box.y);
    const why = t ? await Land.hitch(sceneToken(scene, v.id) ?? v, t) : "no token could be made";
    if (why) Aboard.tell(`${b.name} could not be put in harness to ${a.name}: ${why}`, pc);
    else await K.setState(b, { state: "hitched", hitchedTo: a.id, place: "", away: false });
  }
  await Aboard.carry(sceneToken(scene, v.id) ?? v);
  await keep(a, { state: "with", place: "", auto: false, lastAt: ME.mapPlace(scene.name, scene.flags?.world) });
  if (spec.water) await Boat.ashore(a);
  return sceneToken(scene, v.id) ?? v;
}
// those who sat on it as the last map ended, back on it, and the reins to whoever had them
async function seatListed(v, st = stateOf(G().actors.get(v.actorId))) {
  const scene = v.parent;
  for (const id of st.aboard) {
    const t = [...scene.tokens].find((x) => x.actorId === id && !K.gone(x) && !x.hidden);
    if (t && !Aboard.aboardOf(t) && !Land.harnessOf(t) && !K.ridesOn(t)) await Aboard.board(t, v);
  }
  const d = st.driver && !Aboard.driver(v) ? Aboard.people(v).find((t) => t.actorId === st.driver) : null;
  if (d) await Aboard.take(d, v);
}
// a boat whose owner has come to a map without water waits where she last lay, until the player's Bring
async function moorOff(pc, a, st, scene) {
  await putAway(scene, a);
  if (st.state === "left") return;
  const place = st.lastAt ? `at ${st.lastAt}` : "at the nearest bank";
  await keep(a, { state: "left", place, auto: false, aboard: [], driver: null });
  await K.whisper(pc, B.mooredPlayer(a.name, place), ALIAS);
  Aboard.tell(B.moored(first(pc.name), a.name, place), pc);
}
// a PC's token put on a map
export async function arrive(tdIn) {
  const scene = tdIn.parent, td = sceneToken(scene, tdIn.id), kind = ME.mapKind(scene?.flags?.world ?? {}, scene?.name);
  if (!td || kind === "none") return;
  const pc = td.actor;
  for (const a of vehiclesOf(pc)) {
    const st = stateOf(a);
    if (Land.specOf(a)?.deck || Boat.stateOf(a).sunk) continue;   // her marker stands where the DM opened her deck; one that went down is gone
    if (water(a) && !fitsMap(a, scene)) { await moorOff(pc, a, st, scene); continue; }
    if (st.state === "left" && !(st.auto && kind === "outdoor")) { await putAway(scene, a); continue; }
    if (kind === "indoor") {
      const place = ME.outsidePlace(st.lastAt);
      await keep(a, { state: "left", place, auto: true, aboard: [], driver: null });
      await putAway(scene, a);
      await K.whisper(pc, S.leftIndoors(a.name, place), ALIAS);
      Aboard.tell(S.digestLeft(pc.name, a.name, place), pc);
      continue;
    }
    const v = await comeAlong(scene, td, a, pc);
    if (v) await seatListed(v, st);   // as it was before it came: each change on the way writes the list anew
  }
  if (kind !== "outdoor") return;
  for (const v of [...scene.tokens].filter((t) => Land.isDriven(t) && !K.gone(t) && !t.hidden && owned(G().actors.get(t.actorId)))) await seatListed(v);
}

// ---------------------------------------------------------------- buying one, and selling it
let INDEX = null;
async function sheets() {
  if (INDEX) return INDEX;
  const all = [];
  for (const pack of V.PACKS) {
    const p = G().packs.get(pack);
    if (!p) continue;
    try { all.push(...[...await p.getIndex({ fields: ["type", "system.details.price"] })].map((e) => ({ pack, id: e._id, name: e.name, type: e.type, gc: num(e.system?.details?.price?.gc) }))); }
    catch (e) { console.warn(`Malus vehicle | the pack ${pack}`, e); return all; }
  }
  if (all.length) INDEX = all;
  return all;
}
// the sheet an offer's item name means -> {pack, id, name, gc: the book's price, enc, rarity, from} | null
export async function sheetFor(name) {
  const e = V.sheetFor(name, await sheets()), v = e ? V.craftNamed(name) : null;
  if (v?.water) return { pack: e.pack, id: e.id, name: v.name, gc: v.gc, enc: v.enc, rarity: v.rarity, from: Boat.PACK_TITLE };   // the Death on the Reik Companion's price
  return e ? { pack: e.pack, id: e.id, name: e.name, gc: e.gc || v.gc, enc: v.enc, rarity: v.rarity, from: V.PACK_TITLE } : null;
}
// Pay landed on a vehicle's bill (upkeep.js after shop.js settle): made from its sheet, its player's, beside the buyer
// when their token stands on a map outdoors. -> its sheet | null
export async function paid(bill) {
  if (!K?.tableGM() || !bill?.vehicle) return null;
  const pc = G().actors.get(bill.actor);
  if (!pc) return null;
  const src = await G().packs.get(bill.vehicle.pack)?.getDocument?.(bill.vehicle.id);
  if (!src) { Aboard.tell(S.noSheet(pc.name, bill.vehicle.name), pc); return null; }
  let data = src.toObject();
  delete data._id;
  const space = K.spaceOf(pc), name = ME.freeName(V.ownName(pc.name, bill.vehicle.name), G().actors.map((x) => x.name));
  data.flags = { ...(data.flags ?? {}), world: { ...(data.flags?.world ?? {}), ...(space === "sandbox" ? { sandbox: true } : {}), [V.FLAG]: { owner: pc.id, space, made: Date.now(), sheet: bill.vehicle.name, state: "with" } } };
  data = Land.dress(data);
  data.name = name;
  data.folder = await K.folderFor(space);
  data.ownership = { default: 0, ...Object.fromEntries(K.readersOf(pc).filter((id) => !G().users.get(id)?.isGM).map((id) => [id, OWNER()])) };
  data.prototypeToken = { ...data.prototypeToken, name, actorLink: true, disposition: 1 };
  const a = await globalThis.Actor.create(data);
  await globalThis.MalusSky?.whole?.(a);
  for (const scene of [...new Set([G().scenes.active, globalThis.canvas?.scene])].filter(Boolean)) {
    const td = K.tokenOn(scene, pc, { live: true });
    if (td && !Land.specOf(a)?.deck && fitsMap(a, scene) && await comeAlong(scene, td, a, pc)) break;
  }
  const boat = water(a) ? Land.specOf(a) : null;
  if (boat) {
    Aboard.tell(B.paid({ pc: pc.name, name, sheet: boat.name, deck: boat.deck }), pc);
    await K.whisper(pc, B.paidPlayer(name, boat.deck), ALIAS);
    return a;
  }
  Aboard.tell(S.paid({ pc: pc.name, name, sheet: bill.vehicle.name }), pc);
  await K.whisper(pc, `${name} is yours. Rename it on its sheet if you like. ${V.byPeople(V.vehicleOf(bill.vehicle.name)) ? "Beside it, your panel shows Take the handles and Board." : `Lead your animals beside it and your panel shows Hitch; then Board and Take the reins.`}`, ALIAS);
  return a;
}
// a player's own vehicle a sale card names (shop.js sale) -> {id, name, gc} | null
export function forSale(pc, name) {
  const n = lc(name).replace(/^(?:the|his|her|their|my)\s+/, ""), all = vehiclesOf(pc), kind = V.craftNamed(n)?.name ?? null, of = all.filter((x) => kind && stateOf(x).sheet === kind);
  const a = all.find((x) => lc(x.name) === n) ?? (of.length === 1 ? of[0] : null) ?? (all.length === 1 && n && ` ${lc(all[0].name)}`.includes(` ${n}`) ? all[0] : null);
  return a ? { id: a.id, name: a.name, gc: Land.specOf(a)?.gc ?? 0 } : null;
}
// Sell landed: its goods back to its owner, its team out of harness, its tokens gone, its sheet to the Build bin
export async function sold(pc, id) {
  const a = G().actors.get(id);
  if (!K.tableGM() || !pc || Land.flagOf(a).owner !== pc.id) return null;
  const goods = [], name = a.name, team = beasts(a);
  for (const i of [...a.items].filter((x) => GOODS.has(x.type) && countOf(x) > 0)) goods.push(await shift(a, pc, i, countOf(i)));
  for (const s of G().scenes) for (const v of [...s.tokens].filter((t) => t.actorId === a.id)) {
    for (const t of Aboard.people(v)) if (!(await Aboard.alight(t, v))) await Aboard.leave(t, v);
    for (const t of [...Land.handsOf(v), ...Land.teamOf(v)]) await Land.release(t);
  }
  for (const b of team) { await shareItem(b)?.delete(); await K.setState(b, { state: "led", hitchedTo: null, place: "", away: false }); }
  for (const s of G().scenes) await K.stow(s, a);
  await K.bin(a, "vehicles: sold");
  Aboard.tell(S.sold(pc.name, name, goods), pc);
  return a;
}

// ---------------------------------------------------------------- mending (EiS, "Repairing Vehicles")
// the vehicle a mender means, on the players' map first, then a player's own; no name: the one there is
const mendable = (space) => [...Land.known(space), ...Hull.hurtShips(space)];
function toMend(name, space) {
  const all = mendable(space), hits = lc(name) ? Land.byName(all, name) : all;
  return hits.length === 1 ? hits[0] : null;
}
const mends = new Map();   // the mender's actor id -> what their last test did, for a Fortune reroll of it
const AIR_OPS = new Set(["canister", "cloth", "rigging", "evasive"]);
// A test's result on a vehicle: a Damaged, Broken or Crashed state is mended by a test of its own (a spare wheel by Drive);
// else 1d10 + SL Wounds back. A river boat's: mendBoat. -> the DM's line, or "": the reason only sounded like it ("mending her
// cloak", "pulling the grate loose", "patching up Miri") where no vehicle, or no boat, is there to be meant
export async function mend({ who, id = who, op = "mend", vehicle, skill = "", ok, sl = 0, space = "campaign", again = false, notes = [] }) {
  const at = dryWord(vehicle), x = toMend(at.what, space) ?? toMend(vehicle, space), hand = G().actors.get(id) ?? G().actors.find((a) => a.name === who), name = hand && !K.playsPC(hand) ? who : first(who);
  if (AIR_OPS.has(op)) {   // aboard an airship in a fight: her fire fought, her rigging climbed, her engine forced (#148 Build 2: air-fight.js)
    const air = globalThis.MalusSky?.journey?.fight;
    return air?.work ? air.work({ who: name, id: hand?.id ?? id, op, vehicle, ok, sl, space, again, notes }) : `Fights in the air are not loaded in the table's window (press F5 there): nothing changed aboard.`;
  }
  if (op !== "mend") {   // a boat patched, bailed, or pulled off the ground
    if (!x || !isHull(x.a)) return mendable(space).some((y) => isHull(y.a)) ? `No river boat called "${vehicle || "that"}" was found: nothing changed on a sheet.` : "";
    if (op === "bail") return Hull.bailedOut(x.a, { who: name, id: hand?.id ?? who, ok, sl, again });
    return op === "patch" ? Hull.patch(x.a, { who: name, ok, again }) : Hull.pulled(x.a, { who: name, ok, sl });
  }
  if (!x) {   // a skycraft's Critical by part, or her Wounds (#148: air.js)
    const sky = await globalThis.MalusSky?.journey?.mend?.({ who: name, id, vehicle, ok, sl, space, again, notes });
    if (sky) return sky;
    return mendable(space).length ? `No vehicle called "${vehicle || "that"}" was found to mend: nothing changed on a sheet.` : "";
  }
  const last = again ? mends.get(id) : null, a = x.a, w = a.system?.status?.wounds ?? {}, max = num({ value: w.max });
  const was = last && last.actor === a.uuid ? last : { actor: a.uuid, wounds: num(w), harm: stateOf(a).harm, die: null };
  const set = async (wounds, harm) => {
    if (num(a.system?.status?.wounds) !== wounds) await a.update({ "system.status.wounds.value": wounds });
    if (stateOf(a).harm !== harm) await keep(a, { harm });
  };
  mends.set(id, was);
  if (water(a)) return mendBoat(x, { who: name, ok, dry: at.dry, was, max, set });
  if (!ok) { await set(was.wounds, was.harm); return S.mendFailed(name, x.name); }
  if (was.harm) { await set(was.wounds, null); return S.mendedWhole(name, x.name, was.harm); }
  if (isHull(a)) was.part ??= was.die === null ? await Hull.mendPart(a) : null;   // what is broken on her comes before her Wounds
  if (was.part) return B.mendedPart(name, x.name, was.part);
  if (/^drive\b/i.test(skill)) return `${name}'s Drive Test only fits a spare wheel, and ${x.name} needs none: nothing mended.`;
  was.die ??= await Land.d10("Mending: 1d10 + SL Wounds back", { forced: T.dice.shift() });
  const r = V.mended({ die: was.die, sl: Number(sl) || 0, wounds: was.wounds, max });
  await set(r.wounds, null);
  return S.mended(name, x.name, r.back, r.wounds, max);
}
// A river boat (DotR p. 30): each Test that succeeds takes 1d10 hours, and mends what is broken on her first, then 1d10 Wounds;
// her hull, so her holes and her Wounds, only out of the water (dry: the line says so). was: what the Test found, for a reroll
async function mendBoat(x, { who, ok, dry, was, max, set }) {
  if (!ok) { await set(was.wounds, was.harm); return B.mendFailed(who, x.name); }
  was.part ??= was.die === null ? await Hull.mendPart(x.a, { dry }) : null;
  if (!was.part && !dry) return B.notDry(who, x.name);
  was.hours ??= await Land.d10("Mending her: 1d10 hours", { forced: T.dice.shift() });
  if (was.part) return B.mendedPart(who, x.name, was.part, was.hours);
  was.die ??= await Land.d10("Mending her: 1d10 Wounds back", { forced: T.dice.shift() });
  const r = V.mended({ die: was.die, wounds: was.wounds, max });
  await set(r.wounds, null);
  return B.mended(who, x.name, r.back, r.wounds, max, was.hours);
}
// a player's own test of a line that says "mending <vehicle>" (panel.js, their window): the table's window does it and its
// line rides on the roll. -> null (no such line) | a promise of the line
const lastOffer = new Map(), waiting = new Map();
export function mendRolled(test, offer, fields = {}) {
  const a = test?.actor, said = (offer?.notes ?? []).map((n) => V.workOn(n)).find((x) => x !== null), had = lastOffer.get(a?.id);
  const what = said ?? (fields.reroll && had && Date.now() - had.at < 1800000 && test?.item?.name === had.skill ? had.what : null);
  if (!a || what === null) return null;
  lastOffer.set(a.id, { what, at: Date.now(), skill: test?.item?.name });
  const m = { id: Math.random().toString(36).slice(2, 10), who: a.name, actor: a.id, ...what, vehicle: what.what, skill: test.item?.name ?? "", ok: !!test.succeeded, sl: Number(String(test.result?.SL ?? 0).replace(/^\+/, "")) || 0, again: !!fields.reroll, space: K.spaceOf(a), notes: [...(offer?.notes ?? [])].map(String) };
  if (K.tableGM()) return mend({ ...m, id: a.id });
  return new Promise((done) => {
    const t = setTimeout(() => { waiting.delete(m.id); done(`(The table's window did not take the work on ${what.what || "it"}: apply it by hand.)`); }, 8000);
    waiting.set(m.id, (line) => { clearTimeout(t); waiting.delete(m.id); done(line); });
    G().socket.emit(SOCKET, { vehicleMend: m });
  });
}
async function onSocket(m) {
  if (m?.vehicleMended) waiting.get(m.vehicleMended.id)?.(m.vehicleMended.line);
  if (m?.vehicleMend && K.tableGM()) {
    const line = await mend({ ...m.vehicleMend, id: m.vehicleMend.actor });
    G().socket.emit(SOCKET, { vehicleMended: { id: m.vehicleMend.id, line } });
  }
}

// ---------------------------------------------------------------- wiring (mount.js initMount, after vehicle.js)
export function initOwn(kit) {
  K = kit;
  const H = globalThis.Hooks;
  if (!H || initOwn.done) return;
  initOwn.done = true;
  Land.onChange(remember);
  H.on("createToken", (td, opts) => {
    if (opts?.malusMount || !K.tableGM() || !K.playsPC(td.actor)) return;
    arriving.add(td.actorId);
    setTimeout(() => arrive(td).catch((e) => { K.note("a vehicle did not come", { error: String(e?.message ?? e) }); console.warn("Malus vehicle | a new map", e); }).finally(() => arriving.delete(td.actorId)), ARRIVE_MS);
  });
  G().socket?.on?.(SOCKET, (m) => { onSocket(m).catch((e) => console.warn("Malus vehicle | mending", e)); });
  Object.assign(globalThis.MalusVehicle, { vehiclesOf, viewFor, sheetFor, paid, forSale, sold, mend, mendRolled, arrive, state: (a) => stateOf(a) });
  Object.assign(globalThis.MalusVehicle.test, { dice: (list) => { T.dice.push(...list); return T.dice.length; } });
}
