// Malus Narrator: an area as it looks on the map (issue #178 Build 3, brief project-files/briefs/area-of-effect.md). Data and
// pure functions only; effects.js plays what they give, and area.js, area-lasting.js and the creatures' areas say where.
//
// - A cast lands: its Wind's or its own look (spell-looks.js, the ONE table of what a spell looks like) at the area's true
//   width: planLanding(). The clip that shows widest is as wide as the area, the others keep their share of it.
// - An area that lasts: one faint loop inside its ring, under the tokens, for as long as it stands: loopFor().
// - A creature's or a gun's: Breath and Vomit from its mouth to the far side of the spot, Howl a ring, Spread a spray,
//   Whirlwind a sweep, Corrosive Blood a splash: planBlow().
// Every clip is the free JB2A pack's (project-files/briefs/effects-jb2a-free-keys.txt), tinted where it has no such colour;
// nothing is drawn. No sound, and no shake but the gunshot's own.
import { AFTER, FADE, GODS, SETS, dressed, kindOf, plain, spellLook } from "./spell-looks.js";

const p = (file, o = {}) => ({ file: `jb2a.${file}`, ...o });
const rad = Math.PI / 180, round = Math.round;

// ---------------------------------------------------------------- how much of its frame each clip fills
// A clip's picture ends short of its frame. How far out it still shows, as a share of half the frame (1: to the edge), read
// from the files by project-files/spell-looks/measure.py on 2026-12-31. A name stands for all that begin with it, the longest
// one wins; the test holds every clip an area plays to a line here (but a wall of fire's: wallAt has its own measures).
export const FILL = {
  "ambient_fog.001": 0.78, "antilife_shell": 1, "arcane_hand": 0.98, "arms_of_hadar": 0.9, "aura_themed.01.orbit": 0.66, "bats": 0.88, "bite.200px": 0.46,
  "black_tentacles": 0.94, "call_lightning": 0.98, "celestial_bodies.asteroid": 0.92, "celestial_bodies.planet": 0.96, "cloud_of_daggers": 0.94, "darkness": 0.98,
  "detect_magic.circle": 0.96, "divine_smite.caster": 0.94, "energy_field.01": 0.92, "energy_wall.01.circle": 0.94, "entangle.02": 0.92, "eruption": 0.8, "eyes.01": 0.8,
  "falling_rocks.top": 1, "fire_ring.900px": 1, "fireball.explosion": 0.88, "fireflies.many": 0.8, "flames.04": 0.8, "flaming_sphere": 0.94, "fog_cloud.01": 0.98,
  "ground_cracks": 0.94, "impact.frost": 0.88, "impact.ground_crack": 0.86, "lava_spout.001.001.complete": 0.72, "lava_spout.001.001.loop": 0.64, "liquid.splash.blue": 0.88,
  "markers.chain": 0.85, "markers.circle_of_stars": 0.88, "markers.skull.purple.01": 0.9, "markers.smoke.ring": 0.8, "melee_generic.whirlwind.01.orange.0": 0.65,
  "moonbeam.01": 0.96, "particles.inward": 0.8, "particles.swirl": 0.84, "plant_growth.03.round.4x4.complete": 0.88, "plant_growth.03.round.4x4.loop": 0.76,
  "portals.horizontal.ring": 0.8, "sacred_flame.target": 0.76, "shield.01": 0.92, "sleep.cloud": 0.76, "soundwave.01": 0.88, "soundwave.02": 0.95, "sphere_of_annihilation": 0.88,
  "spirit_guardians": 0.98, "static_electricity.03": 0.82, "swirling_feathers.outburst": 0.76, "swirling_leaves.loop.02": 0.8, "swirling_leaves.outburst": 0.82, "template_circle.aura.01": 0.74,
  "template_circle.out_pulse": 0.96, "template_circle.smoke.001": 0.88, "template_circle.vortex": 0.82, "template_circle.whirl": 0.94, "thunderwave.center": 1, "toll_the_dead": 0.7,
  "vine.complete": 0.7, "wall_of_fire.Ring": 0.98, "ward.rune": 0.82, "water_splash.circle": 0.88, "web.complete": 0.78, "whirlwind.bluegrey": 0.88, "wind_stream": 0.9,
};
const FILLS = Object.entries(FILL).sort((a, b) => b[0].length - a[0].length);
export const fillOf = (file) => FILLS.find(([k]) => file.startsWith(`jb2a.${k}`))?.[1] ?? null;

export const MOST_YARDS = 100;    // no picture reaches further from its middle than this (Beacon of Righteous Virtue: 1000 yards)
const MOST_MARKS = 24;            // pieces on the ones it struck, at the most: a spell on fifty rats must not stop the map
const MOST_LOOP = 60;             // yards from its middle: a ring that reaches further has no loop, its edge is off the screen

// ---------------------------------------------------------------- what a landing shows
// The areas of the spells and prayers whose look has none, by name: `after` counts as in spell-looks.js. Such a spell shows
// nothing of its own at its caster (Push: the wave IS the spell).
const ring = (o = {}) => p("template_circle.out_pulse.02.burst.bluewhite", { below: true, ...o });
const GOLD = { hue: 180 };
const fallen = [p("celestial_bodies.asteroid.single.iron.red.01", { scale: 1, ms: 1100, fall: 1100 }), p("fireball.explosion.orange", { after: 1850, scale: 4, rate: 1.8 }), p("impact.ground_crack.orange.01", { after: 1900, scale: 4, ms: 2300, below: true })];
export const AREAS = {
  // two whose own look does not hold at an area's width: the comet's fire stopped short of the ring, the shield was a flat disc
  "Comet of Casandora": fallen,
  "Arrow Shield": [ring({ filter: { saturate: -1, brightness: 1.1 } }), p("aura_themed.01.orbit.loop.metal.01.grey", { scale: 1.4, ms: 3000 })],
  "Push": [p("thunderwave.center.blue", { wind: 200, scale: 1 }), p("soundwave.01.blue", { wind: 220, after: 1000, scale: 1, rate: 1.6 })],
  "Mistral From the Stratosphere": [p("impact.frost.white.01", { after: 1700, scale: 1, ms: 2600 }), ring({ after: 1700, scale: 1 })],
  // prayers
  "Twin-tailed Comet": [...fallen, p("celestial_bodies.asteroid.single.iron.red.01", { scale: 0.8, after: 1000, ms: 1000, fall: 1000 })],
  "Soulfire": [p("wall_of_fire.Ring.yellow", { filter: { brightness: 1.3 }, scale: 1, ms: 2400, below: true }), p("sacred_flame.target.yellow", { after: 1000, scale: 1, rate: 1.7 })],
  "Blazing Sun": [p("divine_smite.caster.standard.blueyellow", { hue: 12, scale: 1 }), ring({ ...GOLD, after: 1000 })],
  "Destroy Undead": [p("markers.smoke.ring.loop.bluepurple", { filter: { saturate: -0.6, brightness: 0.9 }, scale: 1, ms: 2700, below: true })],
};
const HELP_RING = [ring({ wind: 210 }), p("template_circle.out_pulse.02.burst.bluewhite", { wind: 210, after: 1500, below: true })];
const PRAYER_RING = [ring(GOLD), ring({ ...GOLD, after: 1500 })];
const key = (s) => plain(s).replace(/^the /, "");
const byName = (table) => new Map(Object.entries(table).map(([k, v]) => [key(k), v]));
const nameOf = (table, name) => table.get(key(name)) ?? table.get(key(String(name ?? "").replace(/\s*\([^)]*\)\s*$/, "")));
const OWN = byName(AREAS);
export const hasOwnArea = (name) => !!nameOf(OWN, name);

// The pieces of a cast that lands: { shots, areas, marks }, each with `after` counted from when the first of them starts.
// spell: effects.js spellFacts (its name for a prayer); god: a key of GODS; hit: the clip for a god with no look of its own
export function landingLook(lore, spell, { prayer = false, god = "", hit = null } = {}) {
  const own = nameOf(OWN, spell?.name), pick = (list, ...on) => list.filter((x) => on.includes(x.on ?? "target"));
  let shots = [], areas, marks;
  if (prayer) {
    areas = own ?? PRAYER_RING;
    const late = own ? Math.max(...own.map((x) => x.after ?? AFTER)) - AFTER : 0;   // a look of its own strikes last
    marks = (GODS[god]?.hit ?? (hit ? [{ file: hit, scale: 0.8 }] : [])).map((x) => ({ ...x, after: (x.after ?? 1500) - 700 + late }));
  } else {
    const look = spellLook(lore, spell), all = look.pieces;
    shots = pick(all, "shot").filter((x) => !x.back); marks = pick(all, "target", "own"); areas = own ?? pick(all, "area");
    if (!areas.length) {   // a missile that takes in an area (Blast): its Wind's own burst where it comes down
      const hits = marks[0]?.after ?? (shots.length ? 1300 : AFTER);
      areas = kindOf(spell) === "bless" ? HELP_RING : (SETS[lore]?.area ?? SETS.petty.area).filter((x) => x.on === "area").map((x) => ({ ...x, after: (x.after ?? AFTER) + hits - AFTER }));
    }
  }
  const t0 = Math.min(...[...shots, ...areas, ...marks].map((x) => x.after ?? AFTER)), from0 = (x) => ({ ...x, after: (x.after ?? AFTER) - t0 });
  return { shots: shots.map(from0), areas: areas.map(from0), marks: marks.map(from0) };
}

// A clip that is all but black: at an area's width it would be a hole in the map, so the ground shows through it
const THROUGH = [["jb2a.call_lightning", 0.6], ["jb2a.darkness", 0.8]];
// The pieces of an area at its true size: the one that shows widest is as wide as the area. r: px
export function sized(areas, r) {
  const wide = Math.max(...areas.map((x) => (x.scale ?? 1) * (fillOf(x.file) ?? 1)));
  return areas.map((x) => { const w = round((2 * r * (x.scale ?? 1)) / wide); const see = THROUGH.find(([f]) => x.file.startsWith(f)); return { x, px: [w, w], ...(see ? { opacity: see[1] } : {}) }; });
}
const radius = (shape, per) => Math.min(shape.r, MOST_YARDS) * per;
const turnOf = (a, b) => round((Math.atan2(b.y - a.y, b.x - a.x) / rad) * 10) / 10;
const middle = (a, b) => ({ x: round((a.x + b.x) / 2), y: round((a.y + b.y) / 2) });
const far = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

// A wall of fire on its line: the clip nearest its length, turned; the flames show about a third of the clip's height
const WALLS = [[1.5, "100x100"], [2.5, "200x100"], [Infinity, "300x100"]];
export function wallAt(shape, per) {
  const len = far(shape.from, shape.to), high = 2.8 * per, clip = WALLS.find(([n]) => len / high <= n)[1];
  return { file: `jb2a.wall_of_fire.${clip}.yellow`, at: { point: middle(shape.from, shape.to) }, px: [round(len / 0.95), round(high)], turn: turnOf(shape.from, shape.to) };
}

// What one landing plays. e: { what, lore (a key of the table), spell, prayer, god, shape (area-engine.js: spots in px, r in yards),
// wall (its line is a wall), per (px a yard), caster, from, targets: [...], pairs: [[from, to]] }, each of them {tokenId, hidden}
// (and x, y: the caster's middle). what:
//   "area"  it lands: what flies goes once to its middle (a line: to its end), the burst, a mark on each one it struck
//   "leap"  a chain's next: from the one before (from; none: the caster) to targets[0], with its mark
//   "arcs"  the lightning of the Heavens from one to the next, pairs of indexes into targets
//   "pass"  a vortex goes over them, or they walk into it: the marks alone
// Roles in the plan: "caster", "from", "target:<n>". A hidden caster shows nothing (open: a comet or a vortex, whose ring everyone
// sees, does; so does one whose caster has left the map); a hidden target only loses its mark.
export function planLanding(e, data) {
  const seen = (w) => !!w?.tokenId && !w.hidden, targets = e?.targets ?? [], out = [];
  if (!e || (e.caster?.hidden && !e.open)) return out;
  const say = (x, late = 0) => dressed(x, e.lore, data.FILTERS, { late });
  if (e.what === "arcs") {
    (e.pairs ?? []).slice(0, MOST_MARKS / 2).forEach(([a, b], i) => {
      if (!seen(targets[a]) || !seen(targets[b])) return;
      out.push({ part: "shot", file: ARC.file, from: `target:${a}`, to: `target:${b}`, delay: i * 90 }, { part: "hit", ...say(ARC.mark, i * 90), at: `target:${b}`, scale: ARC.mark.scale });
    });
    return out;
  }
  const look = landingLook(e.lore, e.spell, { prayer: e.prayer, god: e.god, hit: data.PRAYER?.hit }), { shape, per = 50 } = e;
  const mark = (list) => {
    const on = targets.map((t, i) => [t, i]).filter(([t]) => seen(t));
    for (const [, i] of on.slice(0, Math.floor(MOST_MARKS / Math.max(1, list.length)))) for (const x of list) out.push({ part: "hit", at: `target:${i}`, ...say(x), scale: x.scale ?? 1 });
  };
  if (e.what === "pass") {
    const touch = look.marks.length ? look.marks : (SETS[e.lore]?.touch ?? SETS[e.lore]?.curse ?? []).slice(0, 1), t0 = Math.min(...touch.map((x) => x.after ?? AFTER));
    mark(touch.map((x) => ({ ...x, after: (x.after ?? AFTER) - t0 })));
    return out;
  }
  if (e.what === "leap") {
    if (!seen(targets[0])) return out;
    if (seen(e.from ?? e.caster)) for (const x of look.shots) out.push({ part: "shot", from: e.from ? "from" : "caster", to: "target:0", ...say(x) });
    mark(look.marks);
    return out;
  }
  if (!shape) return out;
  const end = shape.kind === "circle" ? { x: round(shape.at.x), y: round(shape.at.y) } : { x: round(shape.to.x), y: round(shape.to.y) };
  const z = Math.min(...[shape.z, shape.z2].map(Number).filter(Number.isFinite), Infinity), ground = Number.isFinite(z) ? { z } : {};   // for what lies under the tokens (build)
  if (e.wall) {   // the fire stands up at once, on whoever is in it
    out.push({ part: "area", ...wallAt(shape, per), ...ground, ms: 2600, fadeOut: 900, below: true, delay: 0 });
    mark(look.marks);
    return out;
  }
  if (seen(e.caster) && !(Number.isFinite(e.caster.x) && far(e.caster, end) <= per)) for (const x of look.shots) out.push({ part: "shot", from: "caster", to: { point: end }, ...say(x) });
  if (shape.kind === "circle") for (const { x, ...size } of sized(look.areas, radius(shape, per))) out.push({ part: "area", at: { point: end }, ...say(x), ...size, ...(x.below ? ground : {}) });
  mark(look.marks);
  return out;
}
// The Lore of Heavens arcs to the next one: a thin bolt, a crackle where it goes in
export const ARC = { file: "jb2a.chain_lightning.secondary.blue", mark: p("static_electricity.03.blue", { after: 450, scale: 1.1, rate: 1.6 }) };

// ---------------------------------------------------------------- an area that stays: its loop
// One a ring, under the tokens, faint enough to see them by (opacity), picked by eye from the free pack's loops. By Wind;
// SPELL_LOOPS: a spell whose own picture says more.
const loop = (file, opacity, o = {}) => p(file, { opacity, ...o });
const fogGrey = { filter: { saturate: -1, brightness: 0.7 } }, black = { filter: { saturate: -1, brightness: 0.2 } };
export const LOOPS = {
  fire: loop("wall_of_fire.Ring.yellow", 0.75),
  heavens: loop("markers.circle_of_stars.blue", 0.7),
  metal: loop("energy_wall.01.circle.900x900.01.loop.orange", 0.8, { hue: 20 }),
  beasts: loop("swirling_leaves.loop.02.green", 0.8, { hue: -50 }),
  life: loop("plant_growth.03.round.4x4.loop.greenyellow", 0.6),
  light: loop("spirit_guardians.blueyellow.ring", 0.7, { filter: "white" }),
  death: loop("markers.smoke.ring.loop.bluepurple", 0.8, { hue: 15 }),
  shadow: loop("ambient_fog.001.loop.large.white", 0.35, fogGrey),
  petty: loop("particles.swirl.greenyellow.01.01", 0.7, { hue: -60 }),
  hedgecraft: loop("swirling_leaves.loop.02.green", 0.8),
  witchcraft: loop("bats.loop.01.red", 0.5),
  necromancy: loop("template_circle.smoke.001.loop.800px.001.greenpurple", 0.35, { hue: -20, filter: { brightness: 0.7 } }),
  daemonology: loop("fire_ring.900px.red", 0.7),
  tzeentch: loop("wall_of_fire.Ring.blue", 0.7, { hue: 70 }),
  nurgle: loop("template_circle.smoke.001.loop.800px.001.greenpurple", 0.35, { hue: -45, filter: { brightness: 0.7 } }),
  slaanesh: loop("sleep.cloud.01.pink", 0.35),
  undivided: loop("template_circle.aura.01.loop.large.bluepurple", 0.5),
  "big waaagh": loop("energy_wall.01.circle.900x900.01.loop.orange", 0.8, { hue: 85 }),
  "little waaagh": loop("particles.swirl.greenyellow.01.01", 0.8, { hue: 20 }),
  "great maw": loop("energy_wall.01.circle.900x900.01.loop.orange", 0.8, { hue: -25 }),
  marsh: loop("ambient_fog.001.loop.large.white", 0.4, { tint: "#8fc7ac" }),
  dark: loop("darkness.green", 0.55),
  prayer: loop("spirit_guardians.blueyellow.ring", 0.7),
  smoke: loop("fog_cloud.01.white", 0.6, fogGrey),   // no Wind: what a Breath of smoke leaves (#178 Build 2)
};
// The key of LOOPS a ring's record asks for; loreKey: effects.js
export const loopLore = (lore, loreKey) => (["prayer", "smoke"].includes(lore) ? lore : loreKey(lore));
export const SPELL_LOOPS = {
  "Forest of Thorns": loop("entangle.02.loop.02.green", 0.65, { filter: { brightness: 1.6 } }),
  "Flock of Doom": loop("bats.loop.01.red", 0.6, black),
  "A Bite of Midges": loop("particles.swirl.greenyellow.01.01", 0.7, black),
  "Mystic Mist": loop("fog_cloud.01.white", 0.4, fogGrey),
  "Mystifying Miasma": loop("fog_cloud.01.white", 0.4, fogGrey),
  "Night Shroud": loop("darkness.black", 0.6),
  "Pit of Tarnus": loop("darkness.black", 0.75),
  "Mistral From the Stratosphere": loop("aura_themed.01.orbit.loop.cold.01.blue", 0.8),
  "Dome": loop("energy_wall.01.circle.900x900.01.loop.orange", 0.7, { wind: 30 }),
  "Arrow Shield": loop("aura_themed.01.orbit.loop.metal.01.grey", 0.8),
  "Earthblood": loop("particles.swirl.greenyellow.01.01", 0.8),
  "Whirlpool": loop("template_circle.vortex.loop.blue", 0.6, { hue: -20 }),
  "The Evil Sun": loop("fire_ring.900px.red", 0.8),
  "Black Horrors": loop("black_tentacles.dark_purple", 0.5),
  // random vortices: the storm itself
  "Thorsen's Thunderstorm": loop("whirlwind.bluegrey", 0.55),
  "Magma Storm": loop("lava_spout.001.001.loop.orangeyellow", 0.65),
  "Ashes and Dust": loop("whirlwind.bluegrey", 0.5, { filter: "grey" }),
  "Gehenna's Golden Globe": loop("template_circle.whirl.loop.blue", 0.45, { hue: -165 }),
};
const OWN_LOOP = byName(SPELL_LOOPS);
export const LOOP_PRE = "malus-area-";
const INSIDE = 0.97;   // just inside the ring, whose fill lies over it
// The loop of a ring on the map: null for one that waits (the comet) or is too wide; else one piece for build(). rec: the
// ring's record (area-lasting.js); its lore: a key of the table, or "prayer". The name says where it is and how big: a ring that
// moved asks for another.
export function loopFor(id, rec, { per = 50, lore = "dark", filters = {} } = {}) {
  const shape = rec?.shape;
  if (!shape || rec.waits || (shape.kind === "circle" && !(shape.r > 0 && shape.r <= MOST_LOOP))) return null;
  const kept = { part: "loop", below: true, fadeIn: 1200, fadeOut: 600, persist: true, temporary: true };
  if (shape.kind !== "circle") {   // the one line that stands is a wall
    const w = wallAt(shape, per);
    return { ...kept, ...w, opacity: 0.85, name: `${LOOP_PRE}${id}-${w.at.point.x}-${w.at.point.y}-${w.px[0]}-${w.turn}` };
  }
  const x = nameOf(OWN_LOOP, rec.spell) ?? LOOPS[lore] ?? LOOPS.dark, { file, filter, tint } = dressed(x, lore, filters);
  const w = round((2 * shape.r * per * INSIDE) / (fillOf(x.file) ?? 1)), at = { x: round(shape.at.x), y: round(shape.at.y) };
  return { ...kept, file, ...(filter ? { filter } : {}), ...(tint ? { tint } : {}), opacity: x.opacity, at: { point: at }, px: [w, w], name: `${LOOP_PRE}${id}-${at.x}-${at.y}-${w}` };
}

// ---------------------------------------------------------------- creatures and guns
// box: where the clip's picture lies in its frame [left, right, top, bottom], as shares; it flies from the left. skip: the
// clip's own empty start, ms of the clip; ms: how long it shows. end: a splash on the spot itself, at its true width.
const splash = (o) => p("liquid.splash.blue", { after: 700, rate: 1.2, ...o });
const poisonCone = (o = {}) => ({ x: p("breath_weapons.poison.cone.green", { skip: 3000, ms: 2300, rate: 2, ...o }), box: [0.05, 0.969, 0.106, 0.887] });
export const BREATHS = {
  fire: { x: p("breath_weapons02.burst.cone.fire.orange.01", { ms: 2900, rate: 2.2 }), box: [0.05, 0.931, 0.1, 0.944] },
  cold: { x: p("cone_of_cold.blue", { ms: 2600, rate: 1.6 }), box: [0.056, 0.956, 0.15, 0.838] },
  poison: poisonCone(),
  smoke: poisonCone({ filter: { saturate: -1, brightness: 0.8 } }),
  corrosion: { x: p("breath_weapons.acid.line.green", { skip: 2200, ms: 2300, rate: 2 }), box: [0.006, 0.981, 0.077, 0.962], line: true, end: splash({ hue: -115 }) },
  electricity: { x: p("breath_weapons.lightning.line.blue", { skip: 2800, ms: 1700, rate: 2 }), box: [0, 0.988, 0.038, 0.962], line: true, end: p("static_electricity.03.blue", { after: 250, rate: 1.3 }) },
  warp: { x: p("breath_weapons02.burst.cone.fire.orange.01", { hue: 85, ms: 2900, rate: 2.2 }), box: [0.05, 0.931, 0.1, 0.944] },   // no free picture: the fire, green
};
const TYPES = [["warp", /\bwarp/], ["fire", /\b(fire|flam|burn|magma|lava)/], ["cold", /\b(cold|ice|icy|frost|snow)/], ["corrosion", /\b(corro|acid)/], ["electricity", /\b(electr|lightning|shock)/],
  ["poison", /\b(poison|venom|gas|toxic|pestilen|plague|rot)/], ["smoke", /\b(smoke|ash|steam|soot|dust)/]];
export const breathOf = (type) => TYPES.find(([, w]) => w.test(plain(type)))?.[0] ?? "smoke";   // a type nobody wrote: a pale breath
export const VOMIT = { x: p("water_splash.cone.01.blue", { hue: -115, ms: 2700, rate: 1.6 }), box: [0.05, 0.969, 0.013, 1], end: splash({ hue: -115 }) };
export const HOWL = [p("soundwave.02.blue", { filter: { saturate: -1, brightness: 1.3 }, after: 0 }), p("soundwave.02.blue", { filter: { saturate: -1, brightness: 1.3 }, after: 450, scale: 0.8 })];
export const BLOOD = [splash({ hue: -115, after: 0 })];
export const SWEEP = { x: p("melee_generic.whirlwind.01.orange.0", { skip: 500, rate: 1.4, filter: { saturate: -1, brightness: 1.4 } }), frame: [800, 600], middle: [290, 300], r: 260 };   // its circle is not in the middle of its frame
const HOWL_MOST = 40;   // yards
const STRAYS = [-14, 9, 17];   // degrees off the middle of a spray: shot that hits nobody

// A cone or a line from the edge of a creature to the far side of the spot. from: {x, y, w} px; r: px round the spot
export function breathAt({ box: [x0, x1, y0, y1], line = false }, from, to, r) {
  const d = far(from, to), a = Math.atan2(to.y - from.y, to.x - from.x), u = { x: Math.cos(a), y: Math.sin(a) }, start = Math.min((from.w ?? 100) / 2, d);
  const len = Math.max(d + r - start, 1), wide = line ? Math.max(0.15 * len, Math.min(2 * r, 100)) : Math.max(0.25 * len, d > r * 1.5 ? Math.min((2 * r * d) / (d - r), 3 * r) : 3 * r);
  const w = len / (x1 - x0), h = wide / (y1 - y0), along = start - (x0 - 0.5) * w, off = -((y0 + y1) / 2 - 0.5) * h;
  return { at: { point: { x: round(from.x + u.x * along - u.y * off), y: round(from.y + u.y * along + u.x * off) } }, px: [round(w), round(h)], turn: round((a / rad) * 10) / 10 };
}
// What a creature's area plays. e: { kind, per, from: {tokenId, hidden, x, y, w}, to: {x, y} | null, r (yards) | null, type, targets:
// [{tokenId, hidden, x, y}] }. Roles: "from", "target:<n>". The wounds of each one it hits come with that one's own blow.
export function planBlow(e, data) {
  const f = e?.from, seen = (w) => !!w?.tokenId && !w.hidden, per = e?.per ?? 50;
  if (!seen(f)) return [];
  const out = [], here = { x: round(f.x), y: round(f.y) }, say = (x) => dressed(x, null, data.FILTERS, { first: 0 });
  const circle = (list, at, r) => { for (const { x, ...size } of sized(list, r * per)) out.push({ part: "area", at: { point: at }, ...say(x), ...size }); };
  if ((e.kind === "breath" || e.kind === "vomit") && e.to) {
    const b = e.kind === "vomit" ? VOMIT : BREATHS[breathOf(e.type)], r = Math.max(Number(e.r) || 0, 1), to = { x: round(e.to.x), y: round(e.to.y) };
    if (b.end) circle([{ ...b.end, below: true }], to, r);
    out.push({ part: "breath", ...say(b.x), ...(b.x.skip ? { skip: b.x.skip } : {}), ...breathAt(b, f, to, r * per) });
  } else if (e.kind === "howl") circle(HOWL, here, Math.min(Number(e.r) || 10, HOWL_MOST));
  else if (e.kind === "blood") circle(BLOOD, here, (f.w ?? 100) / 2 / per + (Number(e.r) || 2));   // from its skin, not its middle
  else if (e.kind === "whirlwind") {
    const reach = Math.max((f.w ?? 100) / 2 + 2 * per, ...(e.targets ?? []).filter(seen).map((t) => far(f, t))), k = reach / SWEEP.r;
    const [fw, fh] = SWEEP.frame, [mx, my] = SWEEP.middle;
    // the clip goes three quarters round: a second from the other side closes the circle
    for (const [turn, way, delay] of [[0, 1, 0], [180, -1, 250]])
      out.push({ part: "sweep", ...say(SWEEP.x), skip: SWEEP.x.skip, delay, turn, at: { point: { x: round(f.x + way * (fw / 2 - mx) * k), y: round(f.y + way * (fh / 2 - my) * k) } }, px: [round(fw * k), round(fh * k)] });
  } else if (e.kind === "spread") {
    const hit = (e.targets ?? []).map((t, i) => [t, i]).filter(([t]) => seen(t)), P = data.PIECES;
    if (!hit.length) return [];
    const first = hit[0][0], reach = Math.max(...hit.map(([t]) => far(f, t))), a = Math.atan2(first.y - f.y, first.x - f.x), aim = `target:${hit[0][1]}`;
    out.push({ part: "flash", file: P.flash.file, at: "from", towards: aim }, { part: "smoke", file: P.smoke.file, at: "from", towards: aim }, { part: "shake", kind: "gun", at: "from" });
    for (const [, i] of hit.slice(0, MOST_MARKS)) out.push({ part: "shot", file: data.ANIMS.bullet.file, from: "from", to: `target:${i}` });
    for (const g of STRAYS) out.push({ part: "shot", file: data.ANIMS.bullet.file, from: "from", to: { point: { x: round(f.x + Math.cos(a + g * rad) * reach), y: round(f.y + Math.sin(a + g * rad) * reach) } } });
  }
  return out;
}

// Every clip named here (effects-data.js databaseNames adds them to its own)
export function areaFiles() {
  const lists = [...Object.values(AREAS), HELP_RING, PRAYER_RING, Object.values(LOOPS), Object.values(SPELL_LOOPS), HOWL, BLOOD, [...Object.values(BREATHS), VOMIT].flatMap((b) => [b.x, b.end].filter(Boolean)), [SWEEP.x, ARC, ARC.mark]];
  return [...new Set([...lists.flat().map((x) => x.file), ...WALLS.map(([, n]) => `jb2a.wall_of_fire.${n}.yellow`)])];
}
