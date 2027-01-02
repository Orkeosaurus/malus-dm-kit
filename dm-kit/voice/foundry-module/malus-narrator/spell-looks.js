// What each spell and prayer looks like on the map (Dustin, 2026-12-30: "the different spell effects are a bit samey";
// issue #180, brief project-files/briefs/spell-looks.md). Data and pure functions only; effects.js plays them.
//
// A spell is looked up in this order: by its own name (SPELLS), else by its Wind and its kind (SETS), and a card that does
// not say which spell it was has its Wind's touch. Every animation is from the free JB2A pack, recoloured where the pack has no such
// colour. The colours are the books' (see effects-data.js). No shake, no sound, nothing longer than about four seconds.
//
// A piece: { file, on, scale, after, ms, rate, below, back, fall, wide, hue, wind, filter, tint }
//   on      "target" (each target, the default), "caster", "shot" (flies from the caster to each target), "area" (once: round the
//           caster when the spell's range is "You", else in the middle of the targets), "own" (the targets; the caster when nobody
//           is named or the spell is one on oneself)
//   scale   times the token's size (an area: times a square); a bigger Casting Number makes it bigger (SIZES), a shot not
//   after   ms after the cast begins (the circle is first; AFTER is when the rest starts)
//   ms      cut to this long, with a short fade (without it: the clip's own length); rate: played this many times faster
//   below   under the tokens; back: the shot flies from the target to the caster; fall: it comes down
//           from above in this many ms; wide: a picture that is not square keeps its shape
//   hue     turn the clip's colours this many degrees round the wheel
//   wind    the clip's own hue: turned to the hue of the spell's Wind (white and grey Winds: the colour taken out)
//   filter  "white" or "grey" (effects-data.js FILTERS), or a ColorMatrix of its own
//   tint    a colour laid on a white or grey clip
const p = (file, o = {}) => ({ file: `jb2a.${file}`, ...o });
const caster = (file, o) => p(file, { on: "caster", ...o });
const shot = (file, o) => p(file, { on: "shot", ...o });
const area = (file, o) => p(file, { on: "area", ...o });
const own = (file, o) => p(file, { on: "own", ...o });

export const AFTER = 800;       // the pieces start this long after the circle does
export const FADE = 350;        // the fade at the end of a piece that is cut short
export const LONGEST = 4300;    // no spell shows for longer (the test holds every look to it)

// Bigger spells look bigger: by the Casting Number, the first row it does not pass
export const SIZES = [[0, 0.8], [4, 1], [8, 1.2], [12, 1.45], [Infinity, 1.7]];
export const areaSize = (size) => 1 + (size - 1) / 2;   // an area is wide already: half as much

// ---------------------------------------------------------------- the hue of each Wind, for the pieces that take it
// Degrees round the colour wheel (0 red, 30 orange, 50 gold, 120 green, 210 blue, 280 purple, 320 pink), or a filter
export const HUES = { fire: 15, heavens: 210, metal: 48, beasts: 32, life: 110, light: "white", death: 280, shadow: "grey", petty: 48,
  hedgecraft: 70, witchcraft: 345, necromancy: 85, daemonology: 0, tzeentch: 300, nurgle: 65, slaanesh: 320, undivided: 260,
  "big waaagh": 105, "little waaagh": 135, "great maw": 5, marsh: 160, dark: 85 };

// ---------------------------------------------------------------- the lores the first table had no colour for
// Added to effects-data.js LORES. also: other words the system or a talent may use. filter/hue: on the circle; a cast's below: under the tokens, long: cut to a circle's time.
const circle = (school, colour) => `jb2a.magic_signs.circle.02.${school}.complete.${colour}`;
export const MORE_LORES = {
  necromancy: { wind: "Dhar, to raise the dead", circle: circle("necromancy", "dark_green"), hue: 25 },
  witchcraft: { wind: "Dhar, a witch's hexes", circle: circle("enchantment", "pink"), hue: 40 },
  daemonology: { wind: "Dhar, to call daemons", circle: circle("evocation", "dark_red") },
  tzeentch: { wind: "the Changer of Ways", circle: circle("divination", "blue"), hue: 90 },
  nurgle: { wind: "the Lord of Decay", circle: circle("necromancy", "dark_green"), hue: -25 },
  slaanesh: { wind: "the Prince of Pleasure", circle: circle("enchantment", "pink") },
  undivided: { wind: "Chaos Undivided", circle: circle("illusion", "dark_purple"), hue: 40 },
  "big waaagh": { wind: "the Big Waaagh!", also: ["da big waaagh", "waaagh", "gork"], cast: "jb2a.ground_cracks.orange.01", below: true, hue: 90 },
  "little waaagh": { wind: "the Little Waaagh!", also: ["da little waaagh", "da lil waaagh", "lil waaagh", "mork"], cast: "jb2a.energy_strands.complete.blue.01", hue: -75 },
  "great maw": { wind: "the Great Maw", also: ["greatmaw", "gut magic"], cast: "jb2a.impact.ground_crack.orange.01", below: true, long: true, hue: -20 },
  marsh: { wind: "the marsh's own magic", also: ["mona s marsh magic", "marsh magic"], cast: "jb2a.cast_generic.water.02.blue", long: true, hue: -50 },
};

// ---------------------------------------------------------------- a set of looks for each Wind
// kind: missile (it flies), ward (armour, a shield, a cloak), self (any other spell on oneself), touch, curse, bless (on
// another), area. A kind a small lore has not got falls to its neighbour (NEXT).
export const NEXT = { ward: "self", self: "bless", touch: "bless", bless: "curse", curse: "bless", area: "curse", missile: "curse" };
export const SETS = {
  fire: {
    missile: [shot("fire_bolt.orange"), p("impact.fire.01.orange", { after: 1200, scale: 1.2 })],
    ward: [caster("shield_themed.above.fire.01.orange", { scale: 1.5, ms: 2700 })],
    self: [caster("cast_generic.fire.01.orange", { scale: 2.2 })],
    touch: [p("impact.fire.01.orange", { scale: 1.3 })],
    curse: [p("wall_of_fire.Ring.yellow", { scale: 1.6, ms: 2600, below: true }), p("impact.fire.01.orange", { after: 1100, scale: 0.8 })],
    bless: [own("on_token_buff.001.001.orangeyellow", { scale: 1.7 })],
    area: [area("fireball.explosion.orange", { scale: 3.4, rate: 1.3 })],
  },
  heavens: {
    missile: [shot("chain_lightning.primary.blue"), p("static_electricity.03.blue", { after: 1300, scale: 1.3, rate: 1.4 })],
    ward: [caster("shield.01.complete.01.blue", { scale: 1.7, ms: 2800, rate: 1.3 }), caster("static_electricity.03.blue", { after: 1000, scale: 1.4 })],
    self: [caster("detect_magic.circle.blue", { scale: 2.6, rate: 1.4 })],
    touch: [p("swirling_sparkles.01.blue", { scale: 1.9, rate: 1.3 }), p("impact.004.blue", { after: 1400, scale: 1.2 })],
    curse: [p("markers.circle_of_stars.blue", { scale: 1.8, ms: 2700 }), p("impact.004.blue", { after: 1500, scale: 1 })],
    bless: [own("on_token_buff.001.001.blue", { scale: 1.7 })],
    area: [area("call_lightning.low_res.blue", { scale: 4.5, ms: 2900, below: true }), p("lightning_strike.blue", { after: 1500, scale: 2 })],
  },
  metal: {
    missile: [shot("ranged.02.projectile.01.yellow"), p("impact.007.yellow", { after: 1200, scale: 1.4 })],
    ward: [caster("markers.shield_rampart.complete.01.orange", { scale: 1.8, ms: 2800, rate: 1.4 })],
    self: [caster("ward.rune.yellow.01", { scale: 2.1, ms: 2700, rate: 1.4 })],
    touch: [p("glint.yellow.many", { scale: 2, ms: 2200, rate: 1.5 }), p("impact.007.yellow", { scale: 1.7 })],
    curse: [p("markers.chain.standard.complete.02.red", { hue: 45, scale: 1.7, ms: 2700, rate: 1.6 })],
    bless: [own("aura_themed.01.orbit.complete.metal.01.grey", { tint: "#ffd257", scale: 1.9, ms: 2800, rate: 1.8 }), own("glint.yellow.many", { after: 1100, scale: 1.2, ms: 1800 })],
    area: [area("cloud_of_daggers.daggers.yellow", { scale: 4, ms: 2800 })],
  },
  beasts: {
    missile: [shot("ranged.01.projectile.01.dark_orange"), p("claws.200px.red", { hue: 30, after: 1150, scale: 1.4 })],
    ward: [caster("aura_themed.01.orbit.complete.wood.01.green", { hue: -40, scale: 2, ms: 2800, rate: 1.6 })],
    self: [caster("hunters_mark.pulse.01.green", { hue: -48, scale: 1.7, ms: 2600 })],
    touch: [p("swirling_feathers.outburst.01.textured", { scale: 2 })],
    curse: [p("eyes.01.dark_green.many", { hue: -130, scale: 2.2, ms: 2800 })],
    bless: [own("on_token_buff.001.001.greenyellow", { hue: -45, scale: 1.7 }), own("swirling_feathers.outburst.01.textured", { after: 1000, scale: 1.4 })],
    area: [area("bats.complete.01.red", { filter: { saturate: -1, brightness: 0.35 }, scale: 4.5, ms: 3000 }), area("swirling_feathers.outburst.01.textured", { filter: { brightness: 0.3 }, after: 1300, scale: 4 })],
  },
  life: {
    missile: [shot("ranged.04.projectile.01.green"), p("swirling_leaves.outburst.01.pink", { hue: 150, after: 1250, scale: 1.8 })],
    ward: [caster("aura_themed.01.orbit.complete.nature.01.green", { scale: 2, ms: 2800, rate: 1.6 })],
    self: [caster("particles.swirl.greenyellow.01.01", { scale: 2, ms: 2800 }), caster("swirling_leaves.outburst.01.pink", { hue: 150, after: 1200, scale: 1.8 })],
    touch: [p("healing_generic.burst.greenorange", { scale: 1.7 })],
    curse: [p("entangle.02.complete.02.green", { filter: { brightness: 1.6 }, scale: 2.3, ms: 3000, rate: 1.5 })],
    bless: [own("on_token_buff.001.001.greenyellow", { scale: 1.7 }), own("butterflies.many.orange", { hue: 60, after: 900, scale: 2, ms: 2400 })],
    area: [area("plant_growth.03.round.4x4.complete.greenyellow", { scale: 4.5, ms: 3200, rate: 1.7, below: true })],
  },
  light: {
    missile: [shot("scorching_ray.01.orange", { filter: "white" }), p("divine_smite.target.blueyellow", { filter: "white", after: 1150, scale: 1.7 })],
    ward: [caster("ward.star.yellow.01", { filter: "white", scale: 2, ms: 2800, rate: 1.3 })],
    self: [caster("divine_smite.caster.standard.blueyellow", { filter: "white", scale: 2.4 })],
    touch: [p("sacred_flame.source.yellow", { filter: "white", scale: 2, rate: 1.6 })],
    curse: [p("markers.chain.spectral_standard.complete.02.blue", { filter: "white", scale: 1.7, ms: 2800, rate: 1.6 })],
    bless: [own("on_token_buff.001.001.white", { scale: 1.7 }), own("twinkling_stars.points07.white", { after: 1000, scale: 0.9, ms: 1600 })],
    area: [area("sacred_flame.target.yellow", { filter: "white", scale: 5, rate: 1.7 })],
  },
  death: {
    missile: [shot("eldritch_blast.purple", { rate: 1.5 }), p("icon.skull.purple", { after: 1700, scale: 0.9, ms: 1700 })],
    ward: [caster("shield_themed.above.eldritch_web.01.dark_purple", { scale: 1.6, ms: 2800 })],
    self: [caster("markers.smoke.ring.loop.bluepurple", { hue: 15, scale: 2.1, ms: 2800, rate: 1.4 })],
    touch: [p("energy_strands.in.green.01", { hue: 180, scale: 1.8 }), p("healing_generic.200px.purple", { hue: 35, after: 1300, scale: 1.3 })],
    curse: [p("icon.skull.purple", { scale: 1.7, ms: 2500 }), p("markers.skull.purple.03", { after: 1500, scale: 1.8, ms: 2300, rate: 1.6 })],
    bless: [own("on_token_buff.001.001.purplered", { scale: 1.7 })],
    area: [area("arms_of_hadar.dark_purple", { scale: 4.5, ms: 2900, below: true })],
  },
  shadow: {
    missile: [shot("pack_hound_missile.blue.01", { rate: 1.6 }), p("smoke.puff.centered.grey", { after: 1400, scale: 1.6 })],
    ward: [caster("wall_of_force.sphere.grey", { filter: "grey", scale: 1.6, ms: 2700 })],
    self: [caster("misty_step.01.blue", { filter: "grey", scale: 2.2, rate: 1.1 })],
    touch: [p("smoke.puff.ring.01.white", { filter: { saturate: -1, brightness: 0.6 }, scale: 2 })],
    curse: [p("template_circle.smoke.001.complete.400px.001.greenpurple", { filter: { saturate: -1, brightness: 0.45 }, scale: 2.2, ms: 2800, rate: 1.6, below: true }), p("smoke.puff.centered.grey", { filter: { brightness: 0.6 }, after: 1000, scale: 1.8 })],
    bless: [own("energy_field.01.blue", { filter: "grey", scale: 1.7, ms: 2600 })],
    area: [area("fog_cloud.01.white", { filter: { saturate: -1, brightness: 0.55 }, scale: 5, ms: 3000, below: true })],
  },
  petty: {
    missile: [shot("magic_missile.purple", { hue: 140 }), p("impact.005.orange", { after: 900, scale: 1 })],
    ward: [caster("shimmer.01.blue", { hue: -160, scale: 1.6, rate: 0.6 })],
    self: [caster("glint.yellow.many", { scale: 2.2, ms: 2000, rate: 1.4 })],
    touch: [p("impact.005.orange", { scale: 1.8 })],
    curse: [p("dizzy_stars.200px.blueorange", { scale: 1.4 })],
    bless: [own("particle_burst.01.star.bluepurple", { hue: 160, scale: 1.8 })],
    area: [area("soundwave.01.blue", { hue: -160, scale: 3 })],
  },
  hedgecraft: {
    missile: [shot("swirling_leaves.ranged.greenorange", { rate: 1.6 }), p("impact.005.orange", { after: 1400, scale: 1.1 })],
    ward: [caster("aura_themed.01.orbit.complete.wood.01.green", { scale: 2, ms: 2800, rate: 1.6 })],
    self: [caster("fireflies.many.01.green", { hue: -30, scale: 2.4, ms: 2800 }), caster("swirling_leaves.outburst.01.pink", { hue: 110, scale: 1.8 })],
    touch: [p("healing_generic.burst.greenorange", { scale: 1.6 })],
    curse: [p("vine.complete.nature.group.01.green", { scale: 1.8, ms: 2800, rate: 1.6 })],
    bless: [own("butterflies.many.orange", { scale: 2.4, ms: 2800 }), own("swirling_leaves.outburst.01.pink", { hue: 110, after: 1000, scale: 1.8 }), own("fireflies.many.01.green", { hue: -30, scale: 2, ms: 2600 })],
    area: [area("fireflies.many.01.green", { hue: -30, scale: 4, ms: 3000 }), area("swirling_leaves.outburst.01.pink", { hue: 110, scale: 4 })],
  },
  witchcraft: {
    missile: [shot("energy_strands.range.multiple.purple.01", { hue: 70 }), p("liquid.splash02.red", { after: 1300, scale: 1.4 })],
    ward: [caster("shield_themed.above.eldritch_web.01.dark_purple", { hue: 75, scale: 1.6, ms: 2800 })],
    self: [caster("bats.complete.01.red", { scale: 2.4, ms: 2900 })],
    touch: [p("energy_strands.in.green.01", { hue: -100, scale: 1.8 }), p("condition.curse.01.001.red", { after: 1300, scale: 1, ms: 2300 })],
    curse: [p("condition.curse.01.001.red", { scale: 1.5, ms: 2900 })],
    bless: [own("on_token_buff.001.001.purplered", { hue: 50, scale: 1.7 })],
    area: [area("bats.complete.01.red", { scale: 4.5, ms: 3000 }), area("black_tentacles.dark_purple", { hue: 75, scale: 3.5, ms: 2800, below: true })],
  },
  necromancy: {
    missile: [shot("disintegrate.green"), p("icon.skull.purple", { hue: 175, after: 1500, scale: 0.9, ms: 1700 })],
    ward: [caster("markers.skull.purple.01", { hue: 175, scale: 1.8, ms: 2800 })],
    self: [caster("toll_the_dead.green.complete", { scale: 1.7, rate: 1.1 })],
    touch: [p("energy_strands.in.green.01", { scale: 1.8 }), p("toll_the_dead.green.skull_smoke", { after: 1200, scale: 2.3 })],
    curse: [p("toll_the_dead.green.skull_smoke", { scale: 2.8 }), p("markers.skull.purple.03", { hue: 175, after: 1500, scale: 1.8, ms: 2300, rate: 1.6 })],
    bless: [own("energy_strands.in.green.01", { scale: 1.8 }), own("markers.skull.purple.01", { hue: 175, after: 1300, scale: 1.5, ms: 2300 })],
    area: [area("ground_cracks.orange.01", { hue: 65, scale: 4, below: true }), area("template_circle.smoke.001.complete.400px.001.greenpurple", { hue: -20, filter: { brightness: 0.7 }, scale: 4, ms: 2900, rate: 1.6, below: true })],
  },
  daemonology: {
    missile: [shot("scorching_ray.01.orange", { hue: -25 }), p("liquid.splash02.red", { after: 1300, scale: 1.4 })],
    ward: [caster("markers.chain.standard.complete.02.red", { scale: 1.9, ms: 2800, rate: 1.6 })],
    self: [caster("portals.horizontal.ring.bright_yellow", { hue: -45, scale: 2.4, ms: 2900, rate: 1.6, below: true })],
    touch: [p("claws.200px.red", { scale: 1.5 })],
    curse: [p("black_tentacles.dark_purple", { hue: 85, scale: 2.2, ms: 2900, below: true }), p("claws.200px.red", { after: 1300, scale: 1.4 })],
    bless: [own("condition.boon.01.001.green", { hue: -120, scale: 1.4, ms: 2800 })],
    area: [area("portals.horizontal.ring.bright_yellow", { hue: -45, scale: 4, ms: 3000, rate: 1.6, below: true }), area("ground_cracks.orange.01", { hue: -25, scale: 4.5, below: true })],
  },
  tzeentch: {
    missile: [shot("energy_beam.normal.bluepink.02", { ms: 1500 }), p("flaming_sphere.pink", { after: 1300, scale: 1.4, ms: 1500 })],
    ward: [caster("wall_of_fire.Ring.blue", { scale: 1.9, ms: 2800, below: true }), caster("flaming_sphere.blue", { after: 1000, scale: 0.6, ms: 2200 })],
    self: [caster("fairies.complete.01.bluepurple", { scale: 2.4, ms: 2900 }), caster("particle_burst.01.rune.bluepurple", { hue: 45, after: 1000, scale: 2 })],
    touch: [p("butterflies.complete.01.bluepurple", { scale: 2.6, ms: 2800 }), p("impact.004.blue", { hue: 90, after: 1000, scale: 1.4 })],
    curse: [p("flaming_sphere.pink", { scale: 1.6, ms: 2500 }), p("flaming_sphere.blue", { after: 1500, scale: 1, ms: 1800 })],
    bless: [own("on_token_buff.001.001.purplered", { hue: -30, scale: 1.7 }), own("fairies.complete.01.bluepurple", { scale: 2.4, ms: 2800 })],
    area: [area("flaming_sphere.blue", { scale: 4, ms: 2600, below: true }), area("flaming_sphere.pink", { after: 1500, scale: 2.8, ms: 2000, below: true })],
  },
  nurgle: {
    missile: [shot("breath_weapons.poison.cone.green", { ms: 3000, rate: 2 }), p("markers.poison.dark_green.03", { after: 1700, scale: 1.6, ms: 2000 })],
    ward: [caster("template_circle.smoke.001.complete.400px.001.greenpurple", { hue: -45, filter: { brightness: 0.6 }, scale: 1.8, ms: 2900, rate: 1.6, below: true })],
    bless: [own("bats.complete.01.red", { hue: 75, scale: 2, ms: 2800 }), own("template_circle.smoke.001.complete.400px.001.greenpurple", { hue: -45, filter: { brightness: 0.8 }, scale: 1.9, ms: 2900, rate: 1.6, below: true })],
    curse: [p("icon.skull.purple", { hue: 145, scale: 1.5, ms: 2500 }), p("markers.poison.dark_green.03", { scale: 1.6, ms: 2700 })],
    area: [area("fog_cloud.01.white", { tint: "#9aa83a", scale: 4.5, ms: 3000, below: true }), p("markers.poison.dark_green.03", { after: 1200, scale: 1.6, ms: 2500 })],
  },
  slaanesh: {
    missile: [shot("energy_strands.range.multiple.purple.01", { hue: 45 }), p("icon.heart.pink", { after: 1400, scale: 1, ms: 1900 })],
    ward: [caster("sleep.cloud.01.pink", { scale: 1.8, ms: 2700, below: true })],
    bless: [own("markers.heart.pink.01", { scale: 1.8, ms: 2800 })],
    curse: [p("markers.heart.pink.01", { scale: 1.8, ms: 2800 }), p("icon.heart.pink", { after: 1200, scale: 1, ms: 2200 })],
    area: [area("sleep.cloud.01.pink", { scale: 4.5, ms: 2900, below: true }), p("icon.heart.pink", { after: 1300, scale: 0.8, ms: 2000 })],
  },
  undivided: {
    missile: [shot("eldritch_blast.purple", { hue: 25, rate: 1.5 }), p("template_circle.aura.01.complete.small.bluepurple", { after: 1500, scale: 1.8, ms: 1900, rate: 1.6 })],
    ward: [caster("template_circle.aura.01.complete.small.bluepurple", { scale: 2.4, ms: 2900, rate: 1.4 })],
    bless: [own("energy_strands.02.marker.bluepurple", { scale: 1.9, ms: 2800, rate: 1.4 }), own("template_circle.aura.01.complete.small.bluepurple", { scale: 2.2, ms: 2900, rate: 1.4, below: true })],
    curse: [p("black_tentacles.dark_purple", { scale: 2.2, ms: 2900, below: true })],
    area: [area("template_circle.aura.01.complete.small.bluepurple", { scale: 5, ms: 3000, rate: 1.4 }), area("bats.complete.01.red", { hue: -80, scale: 4, ms: 2900 })],
  },
  "big waaagh": {
    missile: [shot("scorching_ray.01.orange", { hue: 85 }), p("impact.fire.01.orange", { hue: 95, after: 1200, scale: 1.3 })],
    ward: [caster("energy_strands.complete.blue.01", { hue: -100, scale: 2 }), caster("impact.ground_crack.orange.01", { hue: 85, scale: 2.4, ms: 2600, below: true })],
    bless: [own("on_token_buff.001.001.greenyellow", { hue: 20, scale: 1.8 }), own("arcane_hand.green", { after: 1100, scale: 1.4, ms: 2000 })],
    curse: [p("arcane_hand.green", { scale: 1.7, ms: 2700 }), p("impact.ground_crack.orange.01", { hue: 85, after: 1200, scale: 2, ms: 2500, below: true })],
    area: [area("soundwave.01.blue", { hue: -100, scale: 5 }), area("ground_cracks.orange.01", { hue: 85, scale: 4.5, below: true })],
  },
  "little waaagh": {
    missile: [shot("ranged_missile.001.blue", { hue: -75 }), p("eyes.01.dark_green.single", { after: 1500, scale: 1.4, ms: 1800 })],
    ward: [caster("darkness.green", { scale: 2.2, ms: 2700, below: true }), caster("eyes.01.dark_green.single", { scale: 1.5, ms: 2700 })],
    bless: [own("on_token_buff.001.001.greenyellow", { hue: 35, scale: 1.7 }), own("eyes.01.dark_green.single", { after: 1200, scale: 1.4, ms: 2200 })],
    curse: [p("eyes.01.dark_green.many", { scale: 2.2, ms: 2800 }), p("dizzy_stars.200px.blueorange", { hue: -75, scale: 1.1 })],
    area: [area("darkness.green", { scale: 5, ms: 2900, below: true }), area("eyes.01.dark_green.many", { scale: 4, ms: 2800 })],
  },
  "great maw": {
    missile: [shot("energy_strands.range.multiple.purple.01", { hue: 95 }), p("bite.200px.red", { after: 1300, scale: 1.8 })],
    ward: [caster("shield_themed.above.molten_earth.01.orange", { scale: 1.6, ms: 2800 })],
    bless: [own("on_token_buff.001.001.orangeyellow", { hue: -25, scale: 1.8 }), own("bite.200px.red", { after: 1100, scale: 2 })],
    curse: [p("bite.200px.red", { scale: 2.2 }), p("liquid.splash02.red", { after: 1500, scale: 1.8 })],
    area: [area("portals.horizontal.ring.bright_yellow", { hue: -40, scale: 4, ms: 2900, rate: 1.6, below: true }), area("bite.200px.red", { after: 1500, scale: 5, rate: 0.6 })],
  },
  marsh: {
    missile: [shot("ranged.03.projectile.01.bluegreen"), p("impact.water.02.blue", { hue: -50, after: 1200, scale: 1.4, rate: 1.3 })],
    ward: [caster("bubble.001.001.complete.blue", { hue: -50, scale: 2.2, ms: 2800, rate: 1.6 })],
    bless: [own("fireflies.many.01.green", { hue: 30, scale: 2.2, ms: 2800 }), own("bubble.001.001.complete.blue", { hue: -50, scale: 2, ms: 2700, rate: 1.6 })],
    curse: [p("fog_cloud.01.white", { tint: "#8fc7ac", scale: 2, ms: 2800, below: true }), p("bubble.001.001.complete.blue", { hue: -50, scale: 2, ms: 2700, rate: 1.6 })],
    area: [area("fog_cloud.01.white", { tint: "#8fc7ac", scale: 5, ms: 3000, below: true }), area("fireflies.many.01.green", { hue: 30, scale: 4.5, ms: 2900 })],
  },
  dark: {
    missile: [shot("disintegrate.green")],
    ward: [caster("darkness.green", { scale: 2, ms: 2700, below: true })],
    bless: [own("energy_strands.in.green.01", { scale: 1.8 }), own("markers.smoke.ring.loop.bluepurple", { hue: 180, scale: 2, ms: 2900, rate: 1.4 })],
    curse: [p("energy_strands.in.green.01", { scale: 1.8 }), p("toll_the_dead.green.skull_smoke", { after: 1300, scale: 2.4 })],
    area: [area("darkness.green", { scale: 5, ms: 2900, below: true }), area("ground_cracks.orange.01", { hue: 65, scale: 4, below: true })],
  },
};

// ---------------------------------------------------------------- the well-known spells, each with a look of its own
// Keyed by the spell's name as the books print it (plain() makes the names alike: no accents, no apostrophes, no "The").
// An Arcane spell takes the hue of the caster's Wind (wind: the clip's own hue).
export const SPELLS = {
  // the Lore of Fire
  "Flaming Sword of Rhuin": [own("spiritual_weapon.longsword.01.spectral.02.green", { hue: -140, scale: 2.4, ms: 2800 }), own("flames.04.complete.orange", { after: 1200, scale: 1.3, ms: 2300 })],
  "Crown of Flame": [caster("fire_ring.500px.red", { scale: 1.5, ms: 3000 }), caster("shield_themed.above.fire.01.orange", { after: 1100, scale: 1.2, ms: 2500 })],
  "Firewall": [area("wall_of_fire.300x100.yellow", { scale: 5, ms: 3000, wide: true, below: true })],
  "Great Fires of U'Zhul": [shot("fireball.beam.orange", { rate: 2 }), area("fireball.explosion.orange", { after: 1800, scale: 4.2, rate: 1.7 })],
  "Flamestorm": [area("eruption.orange.01", { scale: 3.5, ms: 3000, rate: 2, below: true }), area("flames.04.complete.orange", { scale: 3, ms: 3000, below: true })],
  "Magma Storm": [area("lava_spout.001.001.complete.orangeyellow", { scale: 3.6, ms: 3200, rate: 1.6, below: true }), area("impact.ground_crack.orange.01", { scale: 6, ms: 3200, below: true })],
  "Burning Head": [shot("fire_bolt.orange"), p("icon.skull.purple", { hue: 95, after: 1200, scale: 1.6, ms: 2300 }), p("flames.04.complete.orange", { after: 1200, scale: 1.6, ms: 2400 })],
  "Body of Fire": [caster("flaming_sphere.orange.02", { scale: 1.7, ms: 2800, below: true }), caster("flames.04.complete.orange", { scale: 1.4, ms: 2900 })],
  "Purge": [area("wall_of_fire.Ring.yellow", { scale: 4.5, ms: 3000, below: true }), area("fireball.explosion.orange", { after: 1200, scale: 3, rate: 1.7 })],
  // the Lore of the Heavens
  "Comet of Casandora": [area("celestial_bodies.asteroid.single.iron.red.01", { scale: 1.2, ms: 1200, fall: 1200 }), area("fireball.explosion.orange", { after: 1900, scale: 3.8, rate: 1.8 }), area("impact.ground_crack.orange.01", { after: 1950, scale: 5.5, ms: 2300, below: true })],
  "T'Essla's Arc": [shot("chain_lightning.primary.blue"), shot("witch_bolt.blue", { hue: -30, after: 1100, ms: 1500 }), p("static_electricity.01.blue", { after: 1400, scale: 1.8 })],
  "Thorsen's Thunderstorm": [area("whirlwind.bluegrey", { scale: 5, ms: 3200, below: true }), area("call_lightning.low_res.blue", { after: 1000, scale: 4.5, ms: 3000, below: true }), p("lightning_strike.blue", { after: 1700, scale: 2.2 })],
  "Starshine": [area("markers.circle_of_stars.blue", { scale: 5, ms: 3200, below: true }), caster("twinkling_stars.points07.white", { after: 1000, scale: 1.2, ms: 2200 })],
  "Mistral From the Stratosphere": [shot("cone_of_cold.blue", { rate: 1.4 }), p("impact.frost.white.01", { after: 1700, scale: 1.4, ms: 2200 })],
  "Cerulean Shield": [caster("shield.01.complete.01.blue", { scale: 1.7, ms: 3000, rate: 1.2 }), caster("static_electricity.01.blue", { after: 1000, scale: 1.8 })],
  "Azure Blades": [caster("cloud_of_daggers.daggers.yellow", { hue: 165, scale: 2.6, ms: 3000 })],
  "Let the Four Winds Blow!": [area("whirlwind.bluegrey", { scale: 5, ms: 3200, rate: 1.5, below: true }), area("wind_stream.white", { scale: 6, ms: 3000 })],
  "Storm of Shemtek": [shot("chain_lightning.primary.blue"), p("lightning_ball.blue", { after: 1300, scale: 1.8 }), p("static_electricity.03.blue", { after: 1700, scale: 1.6, rate: 1.3 })],
  // the Lore of Metal
  "Crucible of Chamon": [p("lava_spout.001.001.complete.orangeyellow", { scale: 1.6, ms: 3000, rate: 1.6 }), p("glint.yellow.many", { after: 1700, scale: 1.4, ms: 1700 })],
  "Gilded Cage": [area("markers.chain.standard.complete.02.red", { hue: 45, scale: 4.5, ms: 3100, rate: 1.5 }), area("energy_wall.01.circle.500x500.01.complete.orange", { hue: 20, after: 1100, scale: 4.2, ms: 2700 })],
  "Golden Touch": [p("shimmer.01.blue", { hue: -160, scale: 1.8, rate: 0.5 }), p("flaming_sphere.orange.02", { hue: 18, after: 1100, scale: 1.3, ms: 1800 }), p("glint.yellow.many", { after: 1500, scale: 1.6, ms: 2200 })],
  "Transmutation of Chamon": [area("portals.horizontal.ring.bright_yellow", { scale: 4.5, ms: 3000, rate: 1.6, below: true }), area("cloud_of_daggers.daggers.yellow", { after: 1200, scale: 3.6, ms: 2500 }), p("impact.007.yellow", { after: 1700, scale: 1.6 })],
  "Feather of Lead": [area("swirling_feathers.outburst.01.textured", { filter: { saturate: -1, brightness: 0.55 }, scale: 3.6 }), area("ward.rune.yellow.01", { after: 1000, scale: 3, ms: 2600, below: true })],
  "Curse of Rust": [p("impact.013.001.orangeyellow", { scale: 1.8 }), p("smoke.puff.ring.01.white", { tint: "#a5542a", after: 1100, scale: 1.6 })],
  // the Lore of Beasts
  "Flock of Doom": [area("bats.complete.01.red", { filter: { saturate: -1, brightness: 0.25 }, scale: 5, ms: 3200 }), area("bats.complete.01.red", { filter: { saturate: -1, brightness: 0.35 }, after: 1200, scale: 3.4, ms: 2900 }), area("swirling_feathers.outburst.01.textured", { filter: { brightness: 0.3 }, after: 1500, scale: 4 })],
  "The Amber Spear": [shot("ranged.01.projectile.01.dark_orange"), p("spiritual_weapon.spear.01.spectral.02.green", { hue: -130, after: 1100, scale: 2.4, ms: 2000 }), p("impact.013.001.orangeyellow", { after: 1200, scale: 1.8 })],
  "Amber Talons": [caster("claws.200px.red", { hue: 32, scale: 2.2 }), caster("on_token_buff.001.001.orangeyellow", { after: 1500, scale: 1.6 })],
  "Beast Form": [caster("hunters_mark.pulse.01.green", { hue: -48, scale: 1.8, ms: 2400 }), caster("claws.200px.red", { hue: 30, after: 1500, scale: 2.2 })],
  // the Lore of Life
  "Forest of Thorns": [area("entangle.02.complete.02.green", { scale: 4.5, ms: 3300, rate: 1.5 }), area("vine.complete.nature.group.01.green", { after: 1100, scale: 2.4, ms: 2800, rate: 1.6 })],
  "Geyser": [area("water_splash.circle.01.blue", { scale: 4.5, ms: 3200, rate: 1.4 }), area("liquid.splash.blue", { after: 1100, scale: 3, rate: 1.4 })],
  "Whirlpool": [area("template_circle.vortex.loop.blue", { hue: -20, scale: 5, ms: 3200, below: true })],
  "Earthblood": [area("ground_cracks.orange.01", { hue: 80, scale: 4, below: true }), caster("particles.swirl.greenyellow.01.01", { after: 1100, scale: 2.4, ms: 2700 })],
  "Flesh of Stone": [p("falling_rocks.top.1x1.grey", { scale: 1.6, ms: 2900, rate: 1.2 }), p("impact.ground_crack.orange.01", { filter: "grey", after: 1100, scale: 2.2, ms: 2500, below: true })],
  "Dwellers Below": [area("impact.ground_crack.orange.01", { hue: 70, scale: 5.5, ms: 3200, below: true }), area("arms_of_hadar.dark_purple", { hue: 190, after: 1200, scale: 4.5, ms: 2700, below: true })],
  // the Lore of Light
  "Banishment": [area("detect_magic.circle.blue", { filter: "white", scale: 5, rate: 1.4 }), area("divine_smite.caster.standard.blueyellow", { filter: "white", scale: 3, after: 900 })],
  "Net of Amyntok": [p("web.complete.002.white", { filter: { saturate: -1, brightness: 1.8 }, scale: 2, ms: 3100, rate: 1.6 }), p("ward.star.yellow.01", { filter: "white", after: 1200, scale: 1.5, ms: 2300 })],
  "Blinding Light": [caster("shatter.blue", { filter: "white", scale: 5, ms: 1300 }), caster("twinkling_stars.points07.white", { after: 1000, scale: 2.4, ms: 1900 })],
  "Pha's Protection": [area("moonbeam.01.complete.blue", { filter: "white", scale: 4.5, ms: 3200, below: true }), caster("ward.star.yellow.01", { filter: "white", after: 1100, scale: 2, ms: 2700 })],
  "Healing Light": [own("markers.light_orb.complete.blue", { filter: "white", scale: 1.8, ms: 3000 }), own("on_token_buff.001.001.white", { after: 1500, scale: 1.7 })],
  // the Lore of Death
  "Scythe of Shyish": [caster("spiritual_weapon.scythe.01.spectral.02.green", { hue: 115, scale: 2.6, ms: 3200 }), caster("markers.smoke.ring.loop.bluepurple", { hue: 15, scale: 1.8, ms: 3000 })],
  "Soul Vortex": [shot("magic_missile.purple", { rate: 1.3 }), area("sphere_of_annihilation.200px.purple", { after: 1500, scale: 4, ms: 2700, below: true }), area("markers.skull.purple.01", { after: 1500, scale: 4.4, ms: 2700 })],
  "Purple Pall of Shyish": [caster("flaming_sphere.purple", { scale: 1.9, ms: 2900, below: true }), caster("shield_themed.above.eldritch_web.01.dark_purple", { after: 1000, scale: 1.6, ms: 2800 })],
  "Steal Life": [shot("energy_strands.range.multiple.purple.01", { back: true }), shot("energy_strands.range.multiple.purple.01", { back: true, after: 1700 }), p("energy_strands.in.green.01", { hue: 180, scale: 1.8 }), caster("on_token_buff.001.001.purplered", { after: 2100, scale: 1.7 })],
  "Caress of Laniph": [p("arcane_hand.purple", { scale: 1.6, ms: 1500 }), p("icon.skull.purple", { after: 1900, scale: 1.4, ms: 2000 })],
  // the Lore of Shadows
  "Choking Shadows": [p("arms_of_hadar.dark_purple", { filter: { saturate: -1, brightness: 0.35 }, scale: 2.2, ms: 3000 }), p("smoke.puff.centered.grey", { after: 1300, scale: 1.8 })],
  "Pit of Tarnus": [area("darkness.black", { scale: 4.5, ms: 3200, below: true }), area("impact.ground_crack.orange.01", { filter: "grey", scale: 6, ms: 3200, below: true })],
  "Shadowstep": [caster("misty_step.01.blue", { filter: { saturate: -1, brightness: 0.4 }, scale: 2.4, rate: 1.1 }), caster("darkness.black", { after: 1200, scale: 1.9, ms: 2000 })],
  // the jumps (hop.js, #214): this is where they leave; where they appear is ARRIVALS below
  "Grey Wings": [own("swirling_feathers.outburst.01.textured", { filter: "grey", scale: 2.8 }), own("misty_step.02.blue", { filter: "grey", after: 900, scale: 2.4, rate: 1.6 })],
  "Bridge of Shadows": [area("darkness.black", { scale: 4, ms: 3200, below: true }), own("misty_step.02.blue", { filter: { saturate: -1, brightness: 0.4 }, after: 1000, scale: 2.4, rate: 1.6 })],
  "Shroud of Invisibility": [p("smoke.puff.ring.01.white", { filter: "grey", scale: 2.2, rate: 0.8 }), p("misty_step.02.blue", { filter: "grey", after: 1000, scale: 2.4, rate: 1.6 })],
  "Mystifying Miasma": [area("fog_cloud.01.white", { filter: { saturate: -1, brightness: 0.5 }, scale: 5, ms: 3200, below: true }), area("eyes.01.dark_green.many", { filter: { saturate: -1, brightness: 1.5 }, after: 1300, scale: 4, ms: 2500 })],
  // the Arcane spells any wizard knows, in the caster's own Wind
  "Breath": [shot("breath_weapons.fire.cone.orange.01", { wind: 20, ms: 3000, rate: 1.9 })],
  "Chain Attack": [shot("chain_lightning.primary.blue", { wind: 205 }), p("static_electricity.01.blue", { wind: 205, after: 1300, scale: 1.7 })],
  "Dome": [area("energy_field.01.blue", { wind: 185, scale: 4, ms: 3100, below: true }), area("shield.01.complete.01.blue", { wind: 200, after: 1000, scale: 3.6, ms: 2600 })],
  "Arrow Shield": [area("antilife_shell.blue_no_circle", { wind: 215, scale: 4, ms: 3000 })],
  "Aethyric Arms": [caster("spiritual_weapon.greatsword.01.spectral.02.green", { wind: 165, scale: 2.4, ms: 3000 })],
  "Push": [caster("thunderwave.center.blue", { wind: 200, scale: 6 }), caster("soundwave.01.blue", { wind: 220, after: 1000, scale: 6 })],
  "Earthpool": [caster("impact.ground_crack.orange.01", { hue: 85, scale: 2.6, ms: 3000, below: true }), caster("liquid.splash.blue", { hue: -100, after: 900, scale: 2, ms: 2400 })],
  "Teleport": [caster("misty_step.01.blue", { wind: 215, scale: 2.4, rate: 1.1 }), caster("particle_burst.01.star.bluepurple", { wind: 245, after: 1700, scale: 2.2 })],
  "Flight": [caster("swirling_feathers.outburst.01.textured", { scale: 2.6 }), caster("whirlwind.bluegrey", { wind: 195, scale: 2, ms: 2900, below: true })],
  "Terrifying": [caster("icon.horror.purple", { wind: 275, scale: 1.4, ms: 3000 }), caster("template_circle.aura.01.complete.small.bluepurple", { wind: 250, scale: 3, ms: 3000, rate: 1.4, below: true })],
  "Fearsome": [caster("icon.fear.dark_purple", { wind: 275, scale: 1.2, ms: 2800 })],
  // cantrips
  "Shock": [p("impact.004.blue", { scale: 1 }), p("static_electricity.01.blue", { scale: 1.8 }), p("static_electricity.03.blue", { after: 1000, scale: 1.4 })],
  "Sleep": [p("sleep.target.pink", { scale: 1.6, ms: 2900 })],
  "Light": [caster("dancing_light.yellow", { scale: 1.6, ms: 3000 })],
  "Marsh Lights": [own("dancing_light.green", { scale: 1.1, ms: 2900 }), own("fireflies.many.01.green", { scale: 2.6, ms: 3000 })],
  "Gust": [caster("wind_stream.white", { scale: 3.2, ms: 3000 }), caster("smoke.puff.ring.01.white", { scale: 2 })],
  "Sounds": [own("template_circle.out_pulse.01.burst.bluewhite", { scale: 3.2, rate: 1.2 })],
  "Magic Flame": [caster("flames.04.complete.orange", { scale: 1.2, ms: 3000 })],
  "Drain": [shot("energy_strands.range.standard.purple.01", { hue: 80, back: true }), p("liquid.splash02.red", { scale: 1.3 })],
  "Dazzle": [p("shatter.blue", { filter: "white", scale: 1.8, ms: 1200 }), p("dizzy_stars.200px.blueorange", { after: 1500, scale: 1.1 })],
  "Spring": [own("water_splash.circle.01.blue", { scale: 1.8, ms: 2700, rate: 1.6 })],
  // necromancy, witchcraft, daemonology
  "Raise Dead": [area("ground_cracks.orange.01", { hue: 65, scale: 4.5, below: true }), area("arms_of_hadar.dark_purple", { hue: 175, after: 1000, scale: 4, ms: 3000, below: true }), area("toll_the_dead.green.skull_smoke", { after: 1900, scale: 3 })],
  "Screaming Skull": [shot("spell_projectile.ice_shard.blue", { hue: -110 }), p("toll_the_dead.green.skull_smoke", { after: 1700, scale: 2.4 })],
  "The Evil Eye": [caster("eyes.01.dark_green.single", { hue: -150, scale: 2, ms: 2900 }), p("eyes.01.dark_green.single", { hue: -150, after: 1200, scale: 2, ms: 2700 }), p("condition.curse.01.001.red", { after: 1500, scale: 1, ms: 2500 })],
  "Creeping Menace": [p("web.complete.002.white", { scale: 2.2, ms: 3000, rate: 1.6, below: true }), p("eyes.01.dark_green.many", { hue: -150, after: 1000, scale: 2.2, ms: 2800 })],
  "Octagram": [caster("ward.star.yellow.01", { hue: -45, scale: 4, ms: 3200, below: true }), caster("markers.chain.standard.complete.02.red", { after: 1100, scale: 3.6, ms: 2800, rate: 1.6 })],
  "Manifest Lesser Daemon": [own("portals.horizontal.ring.bright_yellow", { hue: -45, scale: 3, ms: 3200, rate: 1.5, below: true }), own("eyes.01.dark_green.single", { hue: -170, after: 1600, scale: 2, ms: 2300 })],
  // the Chaos gods' own
  "Pink Fire of Tzeentch": [shot("scorching_ray.01.orange", { hue: -70 }), p("flaming_sphere.pink", { after: 1200, scale: 1.6, ms: 2200 })],
  "Blue Fire of Tzeentch": [shot("scorching_ray.01.orange", { hue: 190 }), area("flaming_sphere.blue", { after: 1300, scale: 3.6, ms: 2600, below: true })],
  "Tzeentch's Firestorm": [area("wall_of_fire.Ring.blue", { hue: 50, scale: 5, ms: 3200, below: true }), area("flaming_sphere.purple", { after: 1000, scale: 3.6, ms: 2900, below: true }), p("flaming_sphere.pink", { after: 1600, scale: 1.8, ms: 2200, below: true })],
  // the greenskins' Waaagh! and the Great Maw
  "The Hand of Gork": [p("arcane_hand.green", { scale: 2.4, ms: 2700 }), p("smoke.puff.centered.grey", { after: 1800, scale: 2.2 })],
  "Foot of Gork": [area("arcane_hand.green", { scale: 2.6, ms: 2700, fall: 900 }), area("impact.ground_crack.orange.01", { hue: 85, after: 1650, scale: 5.5, ms: 2600, below: true })],
  "Fists of Gork": [caster("arcane_hand.green", { scale: 1.8, ms: 2800 }), caster("soundwave.01.blue", { hue: -100, after: 1200, scale: 3 })],
  "Gaze of Mork": [caster("eyes.01.dark_green.single", { hue: -40, scale: 1.8, ms: 2300 }), shot("disintegrate.green", { hue: 30, after: 1100 })],
  "Curse of Da Bad Moon": [area("celestial_bodies.planet.no_atmo.03.grey", { tint: "#b6d84a", scale: 2.8, ms: 2700 }), area("eyes.01.dark_green.single", { hue: -80, after: 1200, scale: 2.5, ms: 2200 })],
  "Night Shroud": [area("darkness.black", { scale: 5, ms: 3200, below: true }), area("eyes.01.dark_green.many", { after: 1200, scale: 4, ms: 2700 })],
  "Gift of the Spider-God": [area("web.complete.002.white", { scale: 4.5, ms: 3200, rate: 1.5, below: true }), own("markers.poison.dark_green.03", { after: 1100, scale: 1.6, ms: 2600 })],
  "Toothcracker": [area("falling_rocks.top.1x1.grey", { scale: 3.2, ms: 3000, rate: 1.2 }), area("bite.200px.red", { after: 1500, scale: 3.6 })],
  "A Bite of Midges": [p("bats.complete.01.red", { filter: { saturate: -1, brightness: 0.2 }, scale: 1.6, ms: 3100 }), area("particles.swirl.greenyellow.01.01", { filter: { saturate: -1, brightness: 0.2 }, scale: 4, ms: 3000, rate: 1.3 }), area("particles.inward.greenyellow.01.03", { filter: { saturate: -1, brightness: 0.2 }, scale: 4, ms: 3000, rate: 1.3 })],
};

// ---------------------------------------------------------------- prayers: one small look a god
// light: at the one praying; hit: on each target. A god not here has effects-data.js PRAYER's gold light.
export const GODS = {
  sigmar: { light: [caster("divine_smite.caster.standard.blueyellow", { after: 0, scale: 2 }), caster("spiritual_weapon.warhammer.01.spectral.02.green", { hue: -115, after: 500, scale: 2, ms: 2400 })], hit: [p("divine_smite.target.blueyellow", { after: 1700, scale: 1.4 })] },
  ulric: { light: [caster("shield_themed.above.ice.01.blue", { after: 0, scale: 1.6, ms: 2600 }), caster("icon.snowflake.blue", { after: 500, scale: 0.9, ms: 2200 })], hit: [p("impact.frost.white.01", { after: 1500, scale: 1.4, ms: 2300 })] },
  morr: { light: [caster("markers.smoke.ring.loop.bluepurple", { filter: { saturate: -0.6, brightness: 0.9 }, after: 0, scale: 2, ms: 2900 }), caster("swirling_feathers.outburst.01.textured", { filter: { brightness: 0.25 }, after: 700, scale: 1.8 })], hit: [p("markers.smoke.ring.loop.bluepurple", { filter: { saturate: -0.6, brightness: 0.9 }, after: 1500, scale: 1.7, ms: 2300 })] },
  shallya: { light: [caster("swirling_feathers.outburst.01.textured", { filter: { saturate: -1, brightness: 1.8 }, after: 0, scale: 1.8 }), caster("on_token_buff.001.001.white", { after: 500, scale: 1.7 })], hit: [p("icon.heart.pink", { filter: "white", after: 1500, scale: 0.8, ms: 2000 }), p("healing_generic.03.burst.bluegreen", { after: 1500, scale: 1.4 })] },
  verena: { light: [caster("spiritual_weapon.longsword.01.spectral.02.green", { filter: "white", after: 0, scale: 2, ms: 2800 }), caster("ward.rune.yellow.01", { after: 400, scale: 1.8, ms: 2500 })], hit: [p("ward.star.yellow.01", { after: 1500, scale: 1.5, ms: 2200 })] },
  myrmidia: { light: [caster("markers.shield_rampart.complete.01.orange", { after: 0, scale: 1.8, ms: 2900, rate: 1.4 }), caster("spiritual_weapon.spear.01.spectral.02.green", { hue: -125, after: 500, scale: 2, ms: 2400 })], hit: [p("icon.shield.green", { hue: -80, after: 1500, scale: 0.8, ms: 2200 })] },
  manann: { light: [caster("water_splash.circle.01.blue", { after: 0, scale: 2.2, ms: 2900, rate: 1.4, below: true }), caster("bubble.001.001.complete.blue", { after: 500, scale: 2, ms: 2500, rate: 1.6 })], hit: [p("impact.water.02.blue", { after: 1500, scale: 1.6, rate: 1.3 })] },
  taal: { light: [caster("wind_lines.01.leaves.01.green", { after: 0, scale: 3, ms: 2900 }), caster("swirling_leaves.outburst.01.pink", { hue: 130, after: 300, scale: 2 })], hit: [p("swirling_leaves.outburst.01.pink", { hue: 130, after: 1500, scale: 1.8 })] },
  rhya: { light: [caster("plant_growth.03.round.4x4.complete.greenyellow", { after: 0, scale: 2.4, ms: 2900, rate: 1.8, below: true }), caster("butterflies.many.orange", { after: 400, scale: 2, ms: 2500 })], hit: [p("healing_generic.burst.greenorange", { after: 1500, scale: 1.5 })] },
  ranald: { light: [caster("glint.yellow.many", { after: 0, scale: 2.4, ms: 2600 }), caster("dizzy_stars.200px.blueorange", { after: 400, scale: 1.4 })], hit: [p("glint.yellow.many", { after: 1500, scale: 2.2, ms: 2200 })] },
  "spider god": { light: [caster("web.complete.002.white", { after: 0, scale: 2.2, ms: 2900, rate: 1.6, below: true }), caster("eyes.01.dark_green.many", { after: 500, scale: 1.8, ms: 2400 })], hit: [p("markers.poison.dark_green.03", { after: 1500, scale: 1.5, ms: 2400 })] },
};

// ---------------------------------------------------------------- a miscast, in the colour of its Wind
export const MISCASTS = { crackle: caster("static_electricity.03.blue", { wind: 210, scale: 2, rate: 1.3 }), blast: caster("explosion.04.blue", { wind: 205, scale: 2, after: 900 }) };

// The spells on another that are curses (none of the system's data says which): every other one is a blessing. Read from
// the spells' own words, 2026-12-30. A spell the list does not know is a curse when its effect gives a Test to resist it.
export const CURSES = ["Drop", "Entangle", "Acquiescence", "Net of Amyntok", "The Evil Eye", "Beast Master", "Screaming Skull", "Blight", "Daemonbane",
  "Destroy Lesser Demon", "Rot", "Starcrossed", "Curse of Crippling Pain", "Creeping Menace", "Mindslip", "Animal Friend", "Choking Shadows",
  "Curse of Ill–Fortune", "Treason of Tzeentch", "Obsession", "The Purple Hand", "Mindfire", "Word of Tzeentch", "The Flickering Flames of Fickle Fate",
  "Curse of Tzeentch", "Transformation of Tzeentch", "Living Mire", "Behave!", "Nikkit!", "The Hand of Gork", "Itchy Nuisance", "Mork Wants Ya!",
  "Gork'll Fix It", "Brainbursta", "Tide of Years", "Death's Release", "Assault of Stone", "Slave to Darkness",
  "Turned Around", "Abulla's Snare", "Bewilder", "Curse of Rust", "Hush", "Musk Spray", "Traitor of Tarn", "Despondent Slough", "Ignite",
  "Writhing Worm", "Disrupt Magic", "Fault of Form", "Curse of Fate", "Collapse Construct", "Captivating Flame", "Choleric",
  "Amber Trance", "Crevasse", "Limbwither", "Taste of Death", "Fly-Infested Rotweed"];
// The areas that help the people in them (the system says only that a spell takes in an area): a blessing on each, not the Wind's blow
export const HELPS = ["Bless With Filth", "Silence", "Hunter's Moons", "Merciw's Monstrous Regiment", "The Ox Stands", "WAAAGH!", "'Ere We Go!", "Acceptance of Fate",
  "Sanctify", "Flaming Hearts", "Bilebrew", "Get Some Guts", "Fantastic Foresight", "Fate's Fickle Fingers", "Goodwill", "Invigorating Chant",
  "Paranoth's Pathway", "Verdant Apotheosis", "Meissner's Instantaneous Librarian", "Time Amok", "Sneaky Stabbin'", "Goldsteel Shielding", "Meteoric Ironclad"];
// Words that make a spell on oneself a ward: armour, a shield, a cloak
const WARD = /\b(armou?r|shield|aegis|ward|skin|hide|robe|cloak|casket|coat|shielding|protective|protection|hood|barkskin|ironclad|mutable|pall|as nails|careful)\b/;

// ---------------------------------------------------------------- the look-ups
// Words as they are compared: no accents, no case, nothing but letters and digits between single spaces
export const plain = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const nameKey = (s) => plain(s).replace(/^the /, "");
const NAMED = new Map(Object.entries(SPELLS).map(([k, v]) => [nameKey(k), v]));
const CURSED = new Set(CURSES.map(nameKey)), HELPING = new Set(HELPS.map(nameKey));
// a spell's own name, or without the brackets a copy for one Lore carries ("Blast (Fire)")
const names = (n) => [nameKey(n), nameKey(String(n ?? "").replace(/\s*\([^)]*\)\s*$/, ""))];

// spell: { name, cn, missile, area, range, target, resisted } (effects.js spellFacts) -> its kind
const isCurse = (spell) => !!spell.resisted || names(spell.name).some((n) => CURSED.has(n));
export function kindOf(spell = {}) {
  const range = plain(spell.range), target = plain(spell.target);
  if (spell.missile) return "missile";
  if (spell.area) return names(spell.name).some((n) => HELPING.has(n)) ? "bless" : "area";
  if (/^(you|self)$/.test(target)) return WARD.test(nameKey(spell.name)) ? "ward" : "self";
  if (!range && !target && !isCurse(spell)) return "self";   // a ritual says neither: it shows on the one who works it
  if (/^touch/.test(range)) return "touch";
  return isCurse(spell) ? "curse" : "bless";
}
export const onSelf = (spell) => ["ward", "self"].includes(kindOf(spell ?? {}));
export const sizeOf = (cn) => (SIZES.find(([to]) => Number(cn || 0) <= to) ?? SIZES.at(-1))[1];
// the look of a spell in a Wind (a key of SETS): { by: "name", a kind, or null when nothing says which spell it is; pieces, size }
export function spellLook(lore, spell) {
  if (!spell) return { by: null, pieces: SETS[lore]?.touch ?? SETS[lore]?.curse ?? [], size: 1 };   // a card that does not say which spell
  const size = sizeOf(spell.cn);
  for (const n of names(spell.name)) if (NAMED.has(n)) return { by: "name", pieces: NAMED.get(n), size };
  const set = SETS[lore];
  const by = kindOf(spell);
  let kind = by === "touch" && !set?.touch && isCurse(spell) ? "curse" : by;
  for (let i = 0; set && !set[kind] && i < 4; i++) kind = NEXT[kind];
  return { by, pieces: set?.[kind] ?? [], size };
}
// The god of a prayer: the one it names; a blessing names several, then the caster's own, from the brackets of their
// Bless or Invoke talent ("Bless (Sigmar)"). A key of GODS, or "" for any other
export function godOf(value, talents = []) {
  const find = (s) => Object.keys(GODS).filter((g) => new RegExp(`\\b${g}\\b`).test(plain(s)));
  const own = talents.map((t) => /^\s*(?:bless|invoke)\b[^(]*\(([^)]*)\)/i.exec(String(t?.name ?? ""))?.[1]).filter(Boolean).flatMap(find);
  const listed = find(value);
  if (listed.length === 1) return listed[0];
  if (!listed.length && plain(value)) return "";   // a god with no look of its own
  return own.find((g) => !listed.length || listed.includes(g)) ?? "";
}
// A piece's colour in a Wind, as Sequencer's ColorMatrix values (undefined: as the clip is)
export function colourOf(piece, lore, filters = {}) {
  const f = typeof piece.filter === "string" ? filters[piece.filter] : piece.filter;
  let hue = piece.hue;
  if (piece.wind !== undefined) {
    const to = HUES[lore] ?? HUES.dark;
    if (typeof to === "string") return filters[to];
    hue = to - piece.wind;
  }
  const turn = hue === undefined ? 0 : ((((Math.round(hue) + 180) % 360) + 360) % 360) - 180;
  return turn || f ? { ...(turn ? { hue: turn } : {}), ...f } : undefined;
}
// A piece as a plan carries it (effects.js build() reads it): its colour in the Wind, its times. first: when one that says nothing
// starts; late: all of it this much later. Its size is the plan's own business.
export function dressed(x, lore, filters = {}, { first = AFTER, late = 0 } = {}) {
  const filter = colourOf(x, lore, filters);
  return { file: x.file, delay: Math.max(0, (x.after ?? first) + late), ...(x.ms ? { ms: x.ms, fadeOut: FADE } : {}), ...(x.rate ? { rate: x.rate } : {}), ...(x.below ? { below: true } : {}),
    ...(filter ? { filter } : {}), ...(x.tint ? { tint: x.tint } : {}), ...(x.fall ? { fall: x.fall } : {}), ...(x.wide ? { wide: true } : {}) };
}
// Every animation named here (effects-data.js databaseNames adds them to its own)
// Where a spell that moves somebody sets them down (hop.js, #214): one of effects-data.js NAMED, played on them as they appear
export const ARRIVALS = { teleport: "glow", shadowstep: "smoke", earthpool: "rockfall", "grey wings": "smoke", "bridge of shadows": "smoke", "the hand of gork": "rockfall" };
export const arrivalOf = (name) => ARRIVALS[plain(name).replace(/ (?:fire|heavens|metal|beasts|life|light|death|shadow|hedgecraft|witchcraft|necromancy|daemonology)$/, "")] ?? "smoke";
export function lookFiles() {
  const lists = [...Object.values(SETS).flatMap((s) => Object.values(s)), ...Object.values(SPELLS), ...Object.values(GODS).flatMap((g) => [g.light, g.hit]), Object.values(MISCASTS)];
  return [...new Set(lists.flat().map((x) => x.file))];
}
