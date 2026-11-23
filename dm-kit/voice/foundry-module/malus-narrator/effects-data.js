// Malus effects you can see: the table (2026-11-23, issue #50, brief project-files/briefs/effects-you-can-see.md).
// What effects.js plays for an attack, as data: a new weapon, trait or effect is a line here, not code. Every effect is
// a ready-made animation of the free JB2A pack (JB2A_DnD5e), named by its Sequencer database name, never by a file
// path, so a JB2A update that moves its files breaks nothing. The names are checked against the pack's list
// (project-files/briefs/effects-jb2a-free-keys.txt) by tools/test/effects.test.mjs, and against Sequencer's database
// by the PC step's probe. A name used for a shot is the pack's entry above its lengths (".05ft" to ".90ft"):
// Sequencer picks the length by the distance. Generic: nothing here knows a campaign, a place or a person.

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
};

// Screen shake (Sequencer's canvasPan().shake()): a Critical Wound and a gunshot only (Dustin, 2026-11-23).
export const SHAKE = {
  gun: { duration: 250, strength: 8, rotation: false },
  crit: { duration: 450, strength: 14, rotation: false },
};

// When the next piece starts: this many ms before the swing or shot ends (Sequencer's waitUntilFinished), so the
// impact lands as the blow does. Nothing in the fight waits for any of it.
export const TIMING = { swing: -700, shot: -150, onTarget: -500 };

export const DATA = { ANIMS, NAME_WORDS, TRAIT_WORDS, TRAIT_DEFAULT, GROUPS, WEAPON_DEFAULT, PIECES, SHAKE, TIMING };

// Every Sequencer database name the table uses (the probe asks Sequencer about each one).
export function databaseNames(data = DATA) {
  const out = new Set();
  for (const a of Object.values(data.ANIMS)) if (a.file) out.add(a.file);
  for (const p of Object.values(data.PIECES)) if (p.file) out.add(p.file);
  return [...out];
}
