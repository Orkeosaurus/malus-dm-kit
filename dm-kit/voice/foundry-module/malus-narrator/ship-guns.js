// Malus Narrator: big ships with a crew (ship.js), a part: the guns: where they stand, a broadside, loading, and what a hit does
// (sailing #132, Build 2; Sea of Claws, "Artillery Pieces", "Crewed", "Damaging Boats"; Core p. 160, "Misfires").
// ship.js holds the map of the parts. A broadside is one Fire Battery Crew Test; its total SL goes to every gun that bears.
// The hull's own hurts (Criticals, Splinters, holes, fire, sinking) are boat.js's (MalusBoat) when it is there.
import * as L from "./sail-lines.js";
import * as S from "./ship-engine.js";
import { SIZES, sizeByLength } from "./sky-engine.js";
import { difficultyKey } from "./tests-engine.js";
import { G, actorOf, ask, away, findBoat, first, hullOf, hurt, lc, numberIn, owes, person, post, refuse, resultText, roll } from "./sail-table.js";
import { SHIP_ASK, copy, crewSkill, handsOf, jobSkill, keepShip, sealedOf, shipOf, steamOf } from "./ship-table.js";
import { chaseFacts } from "./sail-boats.js";
import { crewTest, shipFor } from "./ship.js";

const cap = (t) => t[0].toUpperCase() + t.slice(1);
const LUCK = { bow: "at the bow", stern: "at the stern", port: "to port", starboard: "to starboard", any: "that bear any way" };
// ["Cannon", "Cannon", "Mortar"] -> "2 Cannon and 1 Mortar"
const counted = (names) => L.and([...new Set(names)].map((n) => `${names.filter((x) => x === n).length} ${n}`));

// ---------------------------------------------------------------- op guns: where they stand
const flaw = (i, key) => numberIn(i?.system?.properties?.flaws?.[key]) ?? numberIn(i?.system?.properties?.qualities?.[key]) ?? numberIn([...(i?.system?.flaws?.value ?? []), ...(i?.system?.qualities?.value ?? [])].find((x) => x.name === key));
const has = (i, key) => i?.system?.properties?.flaws?.[key] != null || [...(i?.system?.flaws?.value ?? [])].some((x) => x.name === key);
async function gunItem(boat, name) {
  const own = [...(boat.items ?? [])].find((i) => i.type === "weapon" && lc(i.name) === lc(name));
  if (own) return own;
  for (const book of ["wfrp4e-soc", "wfrp4e-up-in-arms", "wfrp4e-dwarfs"]) for (const pack of G().packs ?? []) {
    if (pack?.metadata?.type !== "Item" || pack.metadata.packageName !== book) continue;
    const row = [...(pack.index ?? [])].find((r) => r.type === "weapon" && lc(r.name) === lc(name));
    if (row) return pack.getDocument(row._id ?? row.id);
  }
  return null;
}
async function gunsOp(space, a) {
  const boat = shipFor(a, space), s = copy(shipOf(boat));
  if (a.ballast !== undefined) s.ballast = !!a.ballast;
  if (a.set !== undefined || a.add !== undefined) {
    const guns = a.add !== undefined ? s.guns : [];
    for (const w of [].concat(a.set ?? a.add).flatMap((x) => (typeof x === "string" ? x.split(/\s*[,;]\s*/) : [x])).filter(Boolean)) {
      const m = typeof w === "string" ? /^(\d+)?\s*(?:x\s+)?(.+?)\s+(?:on\s+|to\s+|at\s+)?(?:the\s+)?([a-z]+)$/i.exec(w.trim()) : null;
      const aimed = m && S.facingOf(m[3]) ? m : /^(\d+)?\s*(?:x\s+)?(.+)$/i.exec(typeof w === "string" ? w.trim() : ""), o = aimed ? { n: aimed[1], name: aimed[2], facing: aimed[3] } : w, facing = S.facingOf(o.facing) ?? (sealedOf(boat) && !o.facing ? "any" : null);
      if (!facing) throw refuse(`"${typeof w === "string" ? w : o.name}": which way does it point? "4 Cannon (medium) port": bow, stern, port, starboard, or any for a turret or a swivel.`);
      const i = await gunItem(boat, o.name), n = Math.max(1, Math.trunc(Number(o.n)) || 1), of = (key, v) => numberIn(o[key]) ?? v ?? 0;
      if (!i && !(Number(o.range) > 0)) throw refuse(`no book of ours has a gun called "${o.name}": Ballista, Cannon (small), Cannon (medium), Cannon (large), Mortar, Swivel Gun, or {name, range, damage, crew, reload, facing}.`);
      const gun = { name: i?.name ?? o.name, facing, range: of("range", numberIn(i?.system?.range)), damage: of("damage", numberIn(i?.system?.damage)), enc: of("enc", numberIn(i?.system?.encumbrance)), need: of("crew", flaw(i, "crewed")) || 1,
        reload: of("reload", flaw(i, "reload")), spread: of("spread", flaw(i, "spread")), blast: of("blast", flaw(i, "blast")), dangerous: !!o.dangerous || has(i, "dangerous"), powder: o.powder ?? !/crossbow|bow|sling|catapult/i.test(i?.system?.weaponGroup?.value ?? ""), load: 0 };
      for (let k = 0; k < n; k++) guns.push({ ...gun });
      if (i) await aboard(boat, i, guns.filter((g) => g.name === gun.name).length);
    }
    s.guns = guns;
  }
  await keepShip(boat, s);
  const trim = trimOf(boat);
  return s.guns.length ? `${boat.name}.${gunsLine(boat, s)}${trim.m ? ` Too much of it on one side: ${trim.m} Move and Man, ${trim.handling} SL on Boat Handling (by code); ballast: true when sandbags answer it.` : ""}`
    : `${boat.name} mounts no guns: set: ["4 Cannon (medium) port", "4 Cannon (medium) starboard", "Swivel Gun any"].`;
}
// a gun is on her sheet too, so its weight is counted; none is ever taken off
async function aboard(boat, i, n) {
  const own = [...(boat.items ?? [])].find((x) => x.type === "weapon" && lc(x.name) === lc(i.name));
  if (!own) await boat.createEmbeddedDocuments("Item", [{ ...(i.toObject?.() ?? { name: i.name, type: "weapon", system: copy(i.system) }), system: { ...(i.toObject?.() ?? i).system, quantity: { value: n } } }]);
  else if ((numberIn(own.system?.quantity) ?? 1) < n) await own.update({ "system.quantity.value": n });
}
export const trimOf = (boat) => { const s = shipOf(boat); return s?.guns?.length ? S.gunTrim(s.guns, numberIn(boat.system?.status?.carries?.max), { ballast: s.ballast }) : { m: 0, man: 0, handling: 0 }; };
export function gunsLine(boat, s) {
  if (!s.guns?.length) return "";
  const loading = s.guns.filter((g) => g.load > 0).length;
  return ` Guns: ${["bow", "port", "starboard", "stern", "any"].map((f) => [f, s.guns.filter((g) => g.facing === f)]).filter(([, g]) => g.length).map(([f, g]) => `${counted(g.map((x) => x.name))} ${LUCK[f]}`).join(", ")}${loading ? ` (${loading} not loaded)` : ""}.`;
}
// powder guns and ballistas are served by different Skills: "powder" | "bow"
const served = (g) => (g.powder ? "powder" : "bow");
// who lays them: a Gunner with a name who is in, or the best of the crew -> {plain: a ballista without the Skill} | null
function layer(s, guns) {
  for (const p of s.people.filter((x) => x.roles.includes("gunner") && !away(x))) { const a = actorOf(p), j = a ? jobSkill(a, "gunner", guns) : { trained: true }; if (j) return { plain: !j.trained }; }
  const c = crewSkill(s, "gunner", guns);
  return c && { plain: !!c.plain };
}
// hands at the guns of a side, shared out; null: every gun has all it needs
const share = (gunners, n) => (gunners === undefined ? null : Math.floor((Number(gunners) || 0) / Math.max(1, n)));

// ---------------------------------------------------------------- op battery: a broadside
async function batteryOp(space, a) {
  const boat = shipFor(a, space), s = shipOf(boat), at = a.at ? findBoat(a.at, space) : null;
  if (!s.guns?.length) throw refuse(`${boat.name} has no guns written down: sail {op: "guns", set: ["4 Cannon (medium) port", ...]}.`);
  if (!a.at) throw refuse('at whom? at: "<ship>", yards: N, side: the side of her the enemy lies on.');
  const c = chaseFacts(space, boat, a.at), side = a.side ? S.facingOf(a.side) : c?.side, yards = Number(a.yards) > 0 ? Number(a.yards) : c?.yards;
  if (!side || side === "any") throw refuse(`on which side of ${boat.name} does ${a.at} lie? side: "bow", "stern", "port" or "starboard".`);
  if (!(yards > 0)) throw refuse(`how far off is ${a.at}? yards: N.`);
  const difficulty = difficultyKey(a.difficulty);
  if (!difficulty) throw refuse(`"${a.difficulty}" is no difficulty.`);
  const bear = S.bears(s.guns.map((g, i) => ({ ...g, at: i })), side).filter((g) => !a.with || lc(g.name).includes(lc(a.with))), full = bear.filter((g) => !g.load);
  if (!full.length) throw refuse(bear.length ? `the guns ${LUCK[side]} are not loaded yet: sail {op: "load"}.` : `${boat.name} has no ${a.with ?? "gun"} that bears ${LUCK[side]}.`);
  const kind = full.filter((g) => g.powder).length * 2 >= full.length ? "powder" : "bow", ready = full.filter((g) => served(g) === kind), others = full.filter((g) => served(g) !== kind);
  if (a.shot && !ready.some((g) => S.firesShot(g.name, a.shot))) throw refuse(`none of these guns fires "${a.shot}": each takes its own (Ballista: bolt; Cannon: ball, grapeshot; Mortar: bomb, incendiary; Swivel Gun: bullets, small shot).`);
  const who = layer(s, kind);
  if (!who) throw refuse(`nobody aboard ${boat.name} can serve a gun: it takes ${S.GUN_SKILLS[kind].join(" or ")}, and a Gunner.`);
  const laid = S.layGuns(ready, { yards, shot: a.shot, hands: share(a.gunners, ready.length), plain: who.plain });
  if (!laid.shots.length) throw refuse(`${a.at}, ${yards} yards off, is out of reach of every gun ${LUCK[side]}.`);
  const size = sizeByLength(numberIn(at?.system?.details?.length) || a.length) ?? SIZES.find((x) => x.key === "lrg"), aim = Math.min(60, Math.max(-30, laid.best + size.mod));
  const then = { after: "fire", at: at?.id ?? null, name: at?.name ?? String(a.at), shots: laid.shots };
  const g = await crewTest(boat, { kind: "fire", difficulty, modifier: Number(a.modifier) || 0, only: { gunner: aim }, yards, guns: kind, why: `firing on ${then.name}`, then });
  const said = `${counted(laid.shots.map((x) => x.name))} bear on ${then.name}, ${yards} yards off (the Gunner's roll at ${L.signed(aim)} for the range and her size)${laid.far ? `; ${laid.far} cannot reach` : ""}.${others.length ? ` Her ${counted(others.map((x) => x.name))}: another Skill's work, a battery of its own (with: "${others[0].name}").` : ""}`;
  if (g.state === "owed") return `${said} ${owes(null, g, "Fire Battery")}.`;
  return `${said} ${g.result.text} ${await fired(boat, then, g.result)}`;
}
// the test is in: every gun that fired is empty, and each hit lands on a part of its own
async function fired(boat, d, r) {
  const s = copy(shipOf(boat)), lines = [], at = d.at ? G().actors.get(d.at) : null;
  if (!s?.guns) return "Her guns are gone: it changes nothing.";
  for (const x of d.shots) { const g = s.guns[x.gun]; if (g) g.load = g.reload * (x.crew.slow ? 2 : 1); }
  await keepShip(boat, s);
  const g = r.rolls.find((x) => x.role === "gunner"), burst = g ? d.shots.find((x) => S.bursts({ roll: g.roll, ok: g.ok, powder: x.powder, dangerous: x.dangerous })) : null;
  const hits = r.ok ? d.shots.map((x) => ({ ...x, sl: r.sl + x.adj })).filter((x) => x.sl > 0) : [];
  lines.push(hits.length ? `${hits.length === d.shots.length ? "Every gun" : `${hits.length} of ${d.shots.length} guns`} hit${hits.length === 1 || hits.length === d.shots.length ? "s" : ""} ${d.name}.` : `Not a shot of it touches ${d.name}.`);
  if (hits.length) lines.push(...await land(d, at, hits, S.units(g?.roll)));
  if (burst) lines.push(await burstGun(boat, burst, g));
  lines.push(await globalThis.MalusBoat?.ports?.(boat) ?? "");   // opened to fire while she lies half full
  return lines.filter(Boolean).join(" ");
}
// each hit: a d100 for the part it strikes, its own Damage and the test's SL, with Impact the units die of the Gunner's roll; a
// double is a Critical. A swivel gun is artillery ("Small arms fire, from ranged weapons other than artillery"): its bullets
// hurt a ship like any gun's; only grapeshot and small shot are aimed at those on deck
async function land(d, at, hits, units) {
  const h = at ? hullOf(at, "sail") : null, sealed = !!at && sealedOf(at), form = { rigged: !h || (h.base != null && !sealed), oared: !!at && !sealed && hullOf(at, "oars").base != null, sealed }, lines = [], dice = [], crew = [], crits = [], near = [], struck = new Set();
  let w = h?.w ?? 0, burning = 0;
  for (const x of hits) {
    const kind = S.SHOTS[x.shot], damage = Math.max(0, x.damage + x.sl + (x.impact ? units : 0));
    if (kind.crew && sealed) continue;
    if (kind.crew) { crew.push({ n: x.hits, damage }); continue; }
    const die = await roll(100), part = S.partOf(die.total, form);
    dice.push({ die, part, damage });
    if (x.blast && !sealed && (part === "crew" || x.blast > 2)) near.push({ yards: x.blast, damage, fire: kind.fire ? 1 + x.sl : 0 });   // a ball's two yards reach only those beside who it struck
    if (part === "crew" && !kind.fire) { crew.push({ n: x.hits, damage }); continue; }
    if (kind.fire) { burning += 1 + x.sl; lines.push(`${1 + x.sl} Ablaze in the ${cap(part)}.`); await globalThis.MalusBoat?.ablaze?.(at, 1 + x.sl, part); continue; }
    if (at) {
      const said = await hurt(at, damage, { loc: part, why: `${x.name}`, crit: S.isCrit(die.total, x.impale) });
      if (globalThis.MalusBoat?.hit) { lines.push(said); if (S.isCrit(die.total, x.impale)) struck.add(part); continue; }   // her Criticals are in it
    }
    if (S.isCrit(die.total, x.impale) || (at && (w === 0 || damage - h.tb > w))) crits.push(part);
    w = Math.max(0, w - Math.max(0, damage - (h?.tb ?? 0)));
  }
  if (dice.length) await post(`Where they strike: ${dice.map((x) => `${x.die.total} ${cap(x.part)}, ${x.damage} Damage`).join("; ")}`, dice.map((x) => x.die), { title: d.name });
  const hull = dice.filter((x) => x.part !== "crew");
  if (!at && hull.length) lines.push(`She has no sheet here: ${hull.map((x) => `${x.damage} Damage in the ${cap(x.part)}`).join(", ")}, less her Toughness Bonus each.`);
  else if (hull.length && !globalThis.MalusBoat?.hit) lines.push(`${d.name} takes ${hull.map((x) => `${x.damage} in the ${cap(x.part)}`).join(", ")}: ${w} of ${h.max} Wounds left (on her sheet).`);
  if (crits.length) lines.push(`Critical Hits to draw, one each: ${crits.map((p) => `\`table {name: "Critical Hits - ${cap(p)}"}\``).join(", ")}; Splinters by sail {op: "struck", boat: "${d.name}", n: <the Rating>, damage: 9}.`);
  if (sealed && hits.some((x) => S.SHOTS[x.shot].crew)) lines.push("She is sealed: shot that sweeps a deck finds nobody.");
  if (at && steamOf(at) && (crits.includes("fixtures") || struck.has("fixtures"))) lines.push('Her engine is among her Fixtures: where it is what was struck, `table {name: "Steam Malfunction"}` too.');
  if (burning && !globalThis.MalusBoat?.ablaze) lines.push('She takes 1 Wound a Round for each Ablaze, and at each Round\'s end `table {name: "Fire Intensity"}`.');
  for (const damage of new Set(crew.map((c) => c.damage))) {   // the same Damage on several hands is one line
    const n = crew.filter((c) => c.damage === damage).reduce((k, c) => k + c.n, 0);
    lines.push(at && shipOf(at) ? await strike(at, n, damage) : `${n === 1 ? "One" : n} of her crew ${n === 1 ? "is" : "are"} struck for ${damage} Damage.`);
  }
  for (const x of near.filter((y, i) => near.findIndex((z) => z.yards === y.yards && z.damage === y.damage) === i)) {
    lines.push(`Everyone else within ${x.yards} yards of it on deck ${x.fire ? `catches fire (${x.fire} Ablaze)` : "is struck as well"}, yours to say how many${x.fire ? "" : at && shipOf(at) ? `: sail {op: "struck", boat: "${d.name}", n, damage: ${x.damage}}` : `, ${x.damage} Damage each`}.`);
  }
  return lines;
}
// the Gunner's roll was a Fumble the powder answers: that gun is gone, and everyone at it takes its full Damage
async function burstGun(boat, x, g) {
  const s = copy(shipOf(boat)), damage = x.damage + S.units(g.roll), who = g.id ? s.people.find((p) => p.id === g.id) : null;
  const gun = s.guns[x.gun];
  s.guns.splice(x.gun, 1);
  await keepShip(boat, s);
  const lines = [`A misfire (the Gunner's ${g.roll}): ${gun?.name ?? x.name} bursts and is gone from her guns.`];
  if (who) lines.push(await harmed(who, damage, "arm"));
  return [...lines, await strike(boat, Math.max(0, (gun?.need ?? 1) - (who ? 1 : 0)), damage, { hands: true })].filter(Boolean).join(" ");
}

// ---------------------------------------------------------------- who on deck is struck
// n of those aboard, drawn by dice from everyone on deck, each for that Damage; whoever's player is away is never struck. A hand with no name is out of it when it
// takes more than a profile like theirs has; someone with a sheet goes the way of any hit. hands: only those with no name
export async function strike(boat, n, damage, { hands = false } = {}) {
  const s = copy(shipOf(boat)), pool = [...s.kinds.flatMap((k, i) => Array.from({ length: k.n }, () => ({ kind: i }))), ...(hands ? [] : s.people.filter((p) => !away(p)).map((p) => ({ p })))];
  const down = [], hurtHands = [], lines = [];
  for (let k = 0; k < n && pool.length; k++) {
    const [x] = pool.splice((await roll(pool.length)).total - 1, 1);
    if (x.p) { lines.push(await harmed(x.p, damage)); continue; }
    const kind = s.kinds[x.kind], lost = Math.max(0, damage - (kind.tb ?? 3));
    if (lost >= (kind.w ?? 12)) { kind.n -= 1; down.push(kind.name); } else if (lost) hurtHands.push(kind.name);
  }
  if (down.length) await keepShip(boat, s);
  return [...(down.length ? [`${counted(down)} of ${boat.name}'s crew ${down.length === 1 ? "is" : "are"} down and out of it (${handsOf(s)} hands left).`] : []), ...(hurtHands.length ? [`${counted(hurtHands)} ${hurtHands.length === 1 ? "is" : "are"} hurt but on their feet.`] : []), ...lines].join(" ");
}
async function harmed(p, damage, where = "") {
  const a = actorOf(p), F = globalThis.MalusFight;
  if (!a || !F?.harm) return `${p.name} is struck for ${damage} Damage${where ? `, in the ${where}` : ""}.`;
  const h = await F.harm({ actor: a, name: p.name }, damage, { loc: where ? a.mainArmLoc ?? "rArm" : "body" });
  if (h.error) return `${p.name} is struck for ${damage} Damage (not put on the sheet: ${h.error}).`;
  return `${p.name} is struck for ${damage} Damage, ${h.lost} Wound${h.lost === 1 ? "" : "s"} (${h.after} left, on the sheet)${h.crits?.length ? ", with a Critical Wound" : ""}.${h.notes?.length ? ` ${h.notes.join(" ")}` : ""}`;
}
async function struckOp(space, a) {
  const boat = shipFor(a, space), n = Math.trunc(Number(a.n)) || 0, damage = Number(a.damage) || 9;
  if (n < 1) throw refuse("n: how many are struck (Splinters: its Rating), damage: 9.");
  return `${await strike(boat, n, damage) || "Nobody is left on deck to strike."}`;
}

// ---------------------------------------------------------------- op load: a Round's loading, an Extended Test against the gun's Reload
// One roll a Round stands for every gun's crew, one of them helping; who: a player's character or an NPC who leads it instead
async function loadOp(space, a, ctx) {
  const boat = shipFor(a, space), s = copy(shipOf(boat)), rounds = Math.min(20, Math.max(1, Math.trunc(Number(a.rounds)) || 1));
  const empty = (s.guns ?? []).filter((g) => g.load > 0), kinds = [...new Set(empty.map(served))];
  if (!empty.length) throw refuse(`${boat.name} has no gun to load.`);
  if (a.who) {
    const p = person(a.who, space, ctx), of = actorOf(p), kind = kinds.find((k) => !of || jobSkill(of, "gunner", k));
    if (!kind) throw refuse(`${p.name} cannot serve a gun.`);
    const g = await ask(p, { skill: of ? jobSkill(of, "gunner", kind).skill : S.GUN_SKILLS[kind][0], difficulty: "challenging", modifier: 10, why: "loading the guns", asker: SHIP_ASK, scope: "load" }, { boat: boat.id, load: kind });
    if (g.state === "owed") return `${p.name} owes a test: loading the guns.`;
    if (g.state !== "rolled") throw refuse(`${p.name}'s test could not be given (${g.why ?? "their player is not in"}).`);
    return `${p.name}: ${resultText(g.result)}. ${await loaded(boat, [g.result.sl], kind)}`;
  }
  const lines = [], own = s.people.filter((x) => x.roles?.includes("gunner")).map((x) => `"${first(x.name)}"`);   // the party's own, whom only the DM's word sets to it
  for (const kind of kinds) {
    const c = crewSkill(s, "gunner", kind), g = [];
    if (!c) { lines.push(`none of ${boat.name}'s hands can serve a ${kind === "bow" ? "ballista" : "gun"}: who: ${own.join(" or ") || '"<name>"'}.`); continue; }
    for (let k = 0, left = Math.max(...empty.filter((x) => served(x) === kind).map((x) => x.load)); k < rounds && left > 0; k++) {
      const x = await ask({ id: null, name: `${boat.name}'s gun crews`, target: c.n }, { skill: c.skill, difficulty: "challenging", modifier: 10, why: "loading the guns" }, {});
      g.push(x.result.sl);
      left -= Math.max(0, x.result.sl);
    }
    lines.push(`${g.length === 1 ? "A Round" : `${g.length} Rounds`} of loading (${g.map(L.signed).join(", ")} SL). ${await loaded(boat, g, kind)}`);
  }
  if (lines.length === 1 && !/ of loading /.test(lines[0])) throw refuse(lines[0]);
  return lines.map(cap).join(" ");
}
async function loaded(boat, sls, kind) {
  const s = copy(shipOf(boat));
  for (const sl of sls) for (const g of s.guns) if (g.load > 0 && served(g) === kind) g.load = Math.max(0, g.load - Math.max(0, sl));
  await keepShip(boat, s);
  const left = s.guns.filter((g) => g.load > 0);
  return left.length ? `Still to load: ${counted(left.map((g) => g.name))} (${Math.max(...left.map((g) => g.load))} SL more).` : "Every gun is loaded.";
}
export const loadRolled = ({ entry, result }) => { const b = G().actors.get(entry.data.boat); return shipOf(b)?.guns ? loaded(b, [result.sl], entry.data.load) : "Her guns are gone: it changes nothing."; };

// ---------------------------------------------------------------- what ship.js takes from here
export const GUN_OPS = { guns: gunsOp, battery: batteryOp, load: loadOp, struck: struckOp };
export const afterFire = { fire: fired };
