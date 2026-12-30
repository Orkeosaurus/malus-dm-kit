// Malus effects you can see: the table (2026-11-23, issue #50, brief project-files/briefs/effects-you-can-see.md; Build 2,
// magic, Ablaze and the DM's named effects, 2026-11-27).
// What effects.js plays for an attack, a spell, a prayer, a miscast, a token on fire and the DM's named effects, as data: a new weapon, trait or effect is a line here, not code. Every effect is
// a ready-made animation of the free JB2A pack (JB2A_DnD5e), named by its Sequencer database name, never by a file
// path, so a JB2A update that moves its files breaks nothing. The names are checked against the pack's list
// (project-files/briefs/effects-jb2a-free-keys.txt) by tools/test/effects.test.mjs, and against Sequencer's database
// by the PC step's probe. A name used for a shot is the pack's entry above its lengths (".05ft" to ".90ft"):
// Sequencer picks the length by the distance. Generic: nothing here knows a campaign, a place or a person.
import { MORE_LORES, lookFiles } from "./spell-looks.js";

// ---------------------------------------------------------------- the attacks
// onTarget: played on the one struck (a bite, claws), not swung from the attacker. gun: muzzle flash, smoke and a
// shake at the shooter. explode: an explosion where it lands.
export const ANIMS = {
  sword: { file: "jb2a.sword.melee.01.white" },
  greatsword: { file: "jb2a.greatsword.melee.standard.white" },
  scimitar: { file: "jb2a.scimitar.melee.01.white" },
  falchion: { file: "jb2a.falchion.melee.01.white" },
  rapier: { file: "jb2a.rapier.melee.01.white" },
  dagger: { file: "jb2a.dagger.melee.02.white" },
  axe: { file: "jb2a.handaxe.melee.standard.white" },
  battleaxe: { file: "jb2a.melee_attack.02.battleaxe.01" },
  greataxe: { file: "jb2a.greataxe.melee.standard.white" },
  mace: { file: "jb2a.mace.melee.01.white" },
  club: { file: "jb2a.club.melee.01.white" },
  greatclub: { file: "jb2a.greatclub.standard.white" },
  hammer: { file: "jb2a.hammer.melee.01.white" },
  warhammer: { file: "jb2a.warhammer.melee.01.white" },
  maul: { file: "jb2a.maul.melee.standard.white" },
  flail: { file: "jb2a.melee_attack.01.flail.01" },
  sickle: { file: "jb2a.melee_attack.01.sickle.01" },
  scythe: { file: "jb2a.melee_attack.05.scythe.01" },
  spear: { file: "jb2a.spear.melee.01.white" },
  halberd: { file: "jb2a.halberd.melee.01.white" },
  glaive: { file: "jb2a.glaive.melee.01.white" },
  staff: { file: "jb2a.quarterstaff.melee.01.white" },
  shield: { file: "jb2a.melee_attack.06.shield.01" },
  fist: { file: "jb2a.unarmed_strike.physical.01.blue" },
  slash: { file: "jb2a.melee_generic.slash.01.orange" },
  // natural attacks (traits)
  bite: { file: "jb2a.bite.200px.red", onTarget: true },
  claws: { file: "jb2a.claws.200px.red", onTarget: true },
  creatureFist: { file: "jb2a.melee_generic.creature_attack.fist.001.red" },
  pincer: { file: "jb2a.melee_generic.creature_attack.pincer.001.red" },
  // shots: the entry above the lengths
  arrow: { file: "jb2a.arrow.physical.white.01", shot: true },
  bolt: { file: "jb2a.bolt.physical.orange", shot: true },
  bullet: { file: "jb2a.bullet.01.orange", shot: true, gun: true },
  cannonball: { file: "jb2a.throwable.launch.cannon_ball.01.black", shot: true, gun: true },
  stone: { file: "jb2a.boulder.toss.02.01.stone.brown", shot: true },      // a sling stone flies as the small boulder
  thrown: { file: "jb2a.dagger.throw.01.white", shot: true },              // a thrown knife, axe, javelin or dart
  bomb: { file: "jb2a.throwable.throw.bomb.01.black", shot: true, explode: true },
  flask: { file: "jb2a.throwable.throw.flask.01.orange", shot: true, explode: true },
};

// Words in an item's name, matched whole and lower case (a plural "s" counts), first match in this order. melee and
// ranged name the animation for each use; a rule with nothing for the item's use is passed over. none: nothing is
// swung or shot (a net, a lasso): only the impact on a hit.
export const NAME_WORDS = [
  { words: ["dagger", "knife", "dirk", "stiletto"], melee: "dagger", ranged: "thrown" },
  { words: ["rapier", "foil", "epee", "smallsword"], melee: "rapier" },
  { words: ["great axe", "greataxe", "two handed axe"], melee: "greataxe" },
  { words: ["battleaxe", "battle axe"], melee: "battleaxe" },
  { words: ["halberd", "bill", "poleaxe", "pole axe"], melee: "halberd" },
  { words: ["glaive"], melee: "glaive" },
  { words: ["spear", "pike", "lance", "demilance", "trident", "partisan"], melee: "spear", ranged: "thrown" },
  { words: ["staff", "quarterstaff"], melee: "staff" },
  { words: ["flail"], melee: "flail" },
  { words: ["scythe"], melee: "scythe" },
  { words: ["sickle"], melee: "sickle" },
  { words: ["warhammer", "war hammer"], melee: "warhammer" },
  { words: ["maul"], melee: "maul" },
  { words: ["hammer", "pick", "mattock"], melee: "hammer", ranged: "thrown" },
  { words: ["great club", "greatclub"], melee: "greatclub" },
  { words: ["mace", "morning star", "morningstar"], melee: "mace" },
  { words: ["club", "cudgel", "cosh", "bludgeon"], melee: "club" },
  { words: ["axe", "hatchet", "cleaver"], melee: "axe", ranged: "thrown" },
  { words: ["great sword", "greatsword", "zweihander", "bastard sword", "two handed sword", "claymore"], melee: "greatsword" },
  { words: ["scimitar", "sabre", "saber", "cutlass"], melee: "scimitar" },
  { words: ["falchion"], melee: "falchion" },
  { words: ["sword", "blade", "longsword", "shortsword"], melee: "sword" },
  { words: ["shield", "buckler"], melee: "shield" },
  { words: ["longbow", "shortbow", "bow", "warbow"], ranged: "arrow" },
  { words: ["crossbow", "arbalest"], ranged: "bolt" },
  { words: ["pistol", "handgun", "blunderbuss", "rifle", "musket", "arquebus", "gun"], ranged: "bullet" },
  { words: ["cannon", "mortar", "bombard"], ranged: "cannonball" },
  { words: ["sling"], ranged: "stone" },
  { words: ["javelin", "dart", "throwing"], ranged: "thrown" },
  { words: ["incendiary", "fire bomb", "firebomb"], ranged: "flask" },
  { words: ["bomb", "grenade"], ranged: "bomb" },
  { words: ["whip", "lash"], melee: "slash", ranged: "slash" },
  { words: ["net", "lasso", "bolas"], none: true },
  { words: ["knuckleduster", "fist", "unarmed", "gauntlet", "cestus"], melee: "fist" },
];

// A trait's own name first (a creature's natural attacks), before the words above. Anything else: the plain slash in
// melee, the arrow at range.
export const TRAIT_WORDS = [
  { words: ["bite", "jaws", "fangs"], melee: "bite" },
  { words: ["claw", "talon"], melee: "claws" },
  { words: ["fist", "punch", "slam"], melee: "creatureFist" },
  { words: ["pincer", "nipper"], melee: "pincer" },
  { words: ["breath", "spit", "spittle", "web"], none: true },
];
export const TRAIT_DEFAULT = { melee: "slash", ranged: "arrow" };

// The weapon groups of WFRP4e 10.1.2 with the premium modules on (game.wfrp4e.config.weaponGroups; the probe checks they
// are still these), for a name with no word above. Entangling and vehicle weapons show only the impact; a catapult's
// stone flies as the boulder.
export const GROUPS = {
  basic: { melee: "sword" },
  cavalry: { melee: "spear" },
  fencing: { melee: "rapier" },
  brawling: { melee: "fist" },
  flail: { melee: "flail" },
  parry: { melee: "dagger" },
  polearm: { melee: "halberd" },
  twohanded: { melee: "greatsword" },
  blackpowder: { ranged: "bullet" },
  engineering: { ranged: "bullet" },
  bow: { ranged: "arrow" },
  crossbow: { ranged: "bolt" },
  explosives: { ranged: "bomb" },
  sling: { ranged: "stone" },
  throwing: { ranged: "thrown" },
  catapult: { ranged: "stone" },
  entangling: { none: true },
  vehicle: { none: true },
};
export const WEAPON_DEFAULT = { melee: "sword", ranged: "arrow" };   // a group the table does not know yet

// ---------------------------------------------------------------- what plays around the swing or shot
// scale: times the token's size (Sequencer's scaleToObject), so a large creature's splash is larger. The blood is a
// splash thrown off to one side, turned away from the attacker; a Critical Wound is the larger round splash.
export const PIECES = {
  impact: { file: "jb2a.impact.007.orange", scale: 1 },
  spark: { file: "jb2a.impact.006.yellow", scale: 0.5 },             // a parry: steel on steel
  blood: { file: "jb2a.liquid.splash_side02.red", scale: 1.2 },
  crit: { file: "jb2a.liquid.splash02.red", scale: 2 },
  flash: { file: "jb2a.muzzle_flash.single.01.yellow", scale: 1 },
  smoke: { file: "jb2a.smoke.puff.side.grey", scale: 1.2 },
  explosion: { file: "jb2a.explosion.01.orange", scale: 2.5 },
  onTarget: { scale: 1.2 },                                           // a bite or claws, on the one bitten
  // Build 2 (the files are in the tables below)
  circle: { scale: 2 },      // the spell's circle, under the caster: twice the token
  cast: { scale: 1.5 },      // a cantrip's or a hedge witch's plain cast
  hit: { scale: 0.8 },       // the spell's or prayer's mark on each target
  crackle: { scale: 1.4 },   // a miscast
  blast: { scale: 2 },       // a major miscast
  light: { scale: 1.6 },     // a prayer heard
  wrath: { scale: 1.6 },     // the Wrath of the Gods
  flame: { scale: 0.9 },     // Ablaze, on the token for as long as it burns
};

// Screen shake (Sequencer's canvasPan().shake()): a Critical Wound and a gunshot only (Dustin, 2026-11-23).
export const SHAKE = {
  gun: { duration: 250, strength: 8, rotation: false },
  crit: { duration: 450, strength: 14, rotation: false },
};

// When the next piece starts: this many ms before the swing or shot ends (Sequencer's waitUntilFinished), so the
// impact lands as the blow does. Nothing in the fight waits for any of it.
// circle: how long a spell's circle shows (ms) and its fade at the end. miscast: a spell that is cast and miscast as well
// crackles this many ms after its circle; wrath: the lightning of a prayer both heard and punished.
export const TIMING = { swing: -700, shot: -150, onTarget: -500, circleMs: 3000, circleFade: 600, miscast: 2000, wrath: 1200 };

// ---------------------------------------------------------------- Build 2: spells, prayers, miscasts
// A cast spell: a circle under the caster in the colour of its Wind, and a mark in that colour on each target. The
// colours are the books' (Core pp. 230-232, "The Eight Lores", and the Winds' own pages in Winds of Magic): Aqshy the
// red wind, Azyr the blue, Chamon the gold (WoM: "a yellowish tinge ... motes of gold dust"), Ghur the amber (WoM:
// "approaches yellow ... a deep earthy brown"), Ghyran the jade (WoM: "a bright green"), Hysh the white, Shyish the
// purple, Ulgu the grey (WoM: "a thick, sombre, murky fog ... a wall of impenetrable grey"). Dhar, dark magic, is "a
// stagnant mire" and warpstone's "queasy green glow" (Core p. 232). Witchcraft, necromancy, daemonology, the Chaos gods,
// the Waaagh! and the Great Maw have a colour each since 2026-12-30 (spell-looks.js MORE_LORES, #180), and what a spell
// shows besides its circle is there too; hit here is the mark of a card that does not say which spell it was. The free pack's circles come in blue, yellow, dark yellow, red, purple and green (and pink, and a dark twin of
// each); it has no white and no grey, so Hysh's and Ulgu's circle is one of them with its colour taken out (FILTERS,
// Sequencer's ColorMatrix filter). Petty magic and hedgecraft have no Wind of their own: the small plain cast.
// The keys are the system's lores (game.wfrp4e.config.magicLores, spell.system.lore.value); "dark" is any other.
const circle = (school, colour) => `jb2a.magic_signs.circle.02.${school}.complete.${colour}`;
export const LORES = {
  fire: { wind: "Aqshy, the red wind", circle: circle("evocation", "red"), hit: "jb2a.impact.fire.01.orange" },
  heavens: { wind: "Azyr, the blue wind", circle: circle("divination", "blue"), hit: "jb2a.impact.004.blue" },
  metal: { wind: "Chamon, the gold wind", circle: circle("transmutation", "yellow"), hit: "jb2a.impact.007.yellow" },
  beasts: { wind: "Ghur, the amber wind", circle: circle("conjuration", "dark_yellow"), hit: "jb2a.impact.013.001.orangeyellow" },
  life: { wind: "Ghyran, the jade wind", circle: circle("necromancy", "green"), hit: "jb2a.healing_generic.200px.green" },
  light: { wind: "Hysh, the white wind", circle: circle("abjuration", "blue"), filter: "white", hit: "jb2a.impact.frost.white.01" },
  death: { wind: "Shyish, the purple wind", circle: circle("illusion", "purple"), hit: "jb2a.healing_generic.200px.purple" },
  shadow: { wind: "Ulgu, the grey wind", circle: circle("illusion", "dark_purple"), filter: "grey", hit: "jb2a.smoke.puff.centered.grey" },
  petty: { wind: "none of its own (a cantrip)", cast: "jb2a.cast_generic.01.yellow", hit: "jb2a.impact.005.orange" },
  hedgecraft: { wind: "none of its own (hedge magic)", cast: "jb2a.cast_generic.earth.01.browngreen", hit: "jb2a.impact.005.orange" },
  ...MORE_LORES,
  dark: { wind: "Dhar, dark magic", circle: circle("necromancy", "dark_green"), hit: "jb2a.energy_strands.in.green.01" },
};
export const LORE_DEFAULT = "dark";      // any new lore
export const ARCANE_DEFAULT = "petty";   // a spell with no lore whose caster has no Arcane Magic talent either: the plain cast
// Sequencer's ColorMatrix filter: saturate -1 takes every colour out, brightness lifts it to white or keeps it grey
export const FILTERS = { white: { saturate: -1, brightness: 1.6 }, grey: { saturate: -1, brightness: 0.9 } };
// A prayer heard: a soft light at the one praying, a mark on each target; the Wrath of the Gods: a lightning strike
export const PRAYER = { light: "jb2a.bless.200px.intro.yellow", hit: "jb2a.healing_generic.200px.yellow", wrath: "jb2a.lightning_strike.blue" };
// (each god's own light, and a miscast in its Wind's colour, are in spell-looks.js)
// Ablaze: a small looping flame on the token, for as long as the Condition lasts; prefix names each one by its token
export const ABLAZE = { file: "jb2a.flames.04.loop.orange", prefix: "malus-ablaze-" };

// ---------------------------------------------------------------- Build 2: the effects the DM calls by name
// DM Tools {action: "effect", name, at, to?}: a picture for one beat outside a fight, nothing more. scale: times the
// token at (or the grid's size at a spot). line: what plays from at to to when to is given (else it is turned to it).
// spin: any way round.
export const NAMED = {
  fire: { file: "jb2a.flames.04.complete.orange", scale: 1.2 },
  smoke: { file: "jb2a.smoke.plumes.01.grey", scale: 2 },
  explosion: { file: "jb2a.explosion.01.orange", scale: 2.5 },
  flash: { file: "jb2a.impact.yellow", scale: 2 },
  lightning: { file: "jb2a.lightning_strike.blue", scale: 1.6, line: "jb2a.lightning_bolt.narrow.blue" },
  sparks: { file: "jb2a.impact.006.yellow", scale: 0.8, spin: true },
  rockfall: { file: "jb2a.falling_rocks.top.1x1.grey", scale: 1.5 },
  splash: { file: "jb2a.liquid.splash.blue", scale: 1.5, spin: true },
  blood: { file: "jb2a.liquid.splash02.red", scale: 1.5, spin: true },
  glow: { file: "jb2a.markers.light.complete.blue", scale: 1.5 },
};

// ---------------------------------------------------------------- Psychology (#91): a Terror's start
// On the creature, once for a source in an encounter: a ring under its token and a mark over it, sized to the token.
// stings: the one sound tied to an effect, the first of these that the PC has (Foundry's own sounds); a Fear has neither.
export const TERROR = { over: "jb2a.icon.horror.purple", under: "jb2a.extras.tmfx.outpulse.circle.02.normal", overScale: 1.1, underScale: 3,
  ms: 2600, fadeOut: 600, stings: ["sounds/combat/epic-start-3hit.ogg", "sounds/drums.wav"], volume: 0.6 };

export const DATA = { ANIMS, NAME_WORDS, TRAIT_WORDS, TRAIT_DEFAULT, GROUPS, WEAPON_DEFAULT, PIECES, SHAKE, TIMING,
  LORES, LORE_DEFAULT, ARCANE_DEFAULT, FILTERS, PRAYER, ABLAZE, NAMED, TERROR };

// Every Sequencer database name the table uses (the probe asks Sequencer about each one).
export function databaseNames(data = DATA) {
  const out = new Set();
  for (const a of Object.values(data.ANIMS)) if (a.file) out.add(a.file);
  for (const p of Object.values(data.PIECES)) if (p.file) out.add(p.file);
  for (const L of Object.values(data.LORES ?? {})) for (const f of [L.circle, L.cast, L.hit]) if (f) out.add(f);
  for (const f of [...Object.values(data.PRAYER ?? {}), ...lookFiles(), data.ABLAZE?.file]) if (f) out.add(f);
  for (const n of Object.values(data.NAMED ?? {})) for (const f of [n.file, n.line]) if (f) out.add(f);
  for (const f of [data.TERROR?.over, data.TERROR?.under]) if (f) out.add(f);
  return [...out];
}
