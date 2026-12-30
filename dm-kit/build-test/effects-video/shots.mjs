// The video of every map effect (Dustin, 2026-12-30: "create a video showing all of the effects"; effects are #50,
// brief project-files/briefs/effects-you-can-see.md): its shot list, with no Foundry in it. Every shot is planned by the
// game's own code (effects.js planFor, planMagic, planNamed, planTerror) from the game's own table (effects-data.js), so
// the film shows what the table plays and nothing made for the film. tools/test/effects-video.test.mjs checks that every
// animation in the table is in some shot. film.mjs plays and records them; the cutting is done in the cloud.
//   shots(E, D) -> [{ id, section, title, line, cast, plan, seed, ms? }]
//   cast: who stands where, a key of CASTS; plan: the pieces for effects.js showHere, their roles the cast's own
const T = (f) => `modules/wfrp4e-core/tokens/${f}.webp`;

// Pictures: the first one the PC has is worn (film.mjs asks for each); the last is one every install has.
const LOOKS = {
  soldier: [T("soldier"), T("guard")], brigand: [T("brigand"), T("outlaw")], orc: [T("orc"), T("brigand")],
  hunter: [T("hunter"), T("scout")], engineer: [T("engineer"), T("soldier")], slayer: [T("slayer"), T("pit-fighter")],
  wolf: ["modules/wfrp4e-zoo/assets/tokens/popout/great-wolf.webp", T("goblin")],
  troll: ["modules/wfrp4e-tribes/assets/tokens/common-troll.webp", T("ogre")],
  daemon: ["modules/wfrp4e-eis/assets/tokens/guardian-daemon.webp", T("mutant")],
  bright: [T("bright-wizard"), T("wizard")], celestial: [T("celestial-wizard"), T("wizard")], gold: [T("gold-wizard"), T("wizard")],
  amber: [T("amber-wizard"), T("wizard")], jade: [T("jade-wizard"), T("wizard")], hierophant: [T("light-wizard"), T("wizard")],
  amethyst: [T("amethyst-wizard"), T("wizard")], grey: [T("shadow-wizard"), T("wizard")], wizard: [T("wizard"), T("scholar")],
  hedge: [T("hedge-witch"), T("witch")], witch: [T("witch"), T("cultist")], cultist: [T("cultist"), T("witch")],
  priest: [T("warrior-priest"), T("priest")],
};

// Who stands where, in squares from the middle of the picture (their centres), and how near the view is. role: the name
// the plan's pieces use. Whole squares apart, as tokens stand on the map.
const pair = (a, b, apart, scale) => ({ scale, who: [{ role: "attacker", look: a, x: -apart / 2, y: 0 }, { role: "defender", look: b, x: apart / 2, y: 0 }] });
const magic = (a, b = "orc") => ({ scale: 2.2, who: [{ role: "caster", look: a, x: -1.5, y: 0 }, { role: "target:0", look: b, x: 1.5, y: 0 }] });
const alone = (a, scale = 2.4) => ({ scale, who: [{ role: "at", look: a, x: 0, y: 0 }] });
export const CASTS = {
  melee: pair("soldier", "orc", 1, 2.8), wolf: pair("wolf", "soldier", 1, 2.8), troll: pair("troll", "soldier", 1, 2.8),
  bow: pair("hunter", "orc", 5, 1.8), gun: pair("engineer", "orc", 5, 1.8),
  fire: magic("bright"), heavens: magic("celestial"), metal: magic("gold"), beasts: magic("amber"), life: magic("jade", "soldier"),
  light: magic("hierophant"), death: magic("amethyst"), shadow: magic("grey"), petty: magic("wizard"), hedgecraft: magic("hedge"),
  dark: magic("cultist", "soldier"), faith: magic("priest", "soldier"),
  burning: alone("brigand"), terror: alone("daemon", 2), named: alone("brigand", 2),
  bolt: { scale: 1.8, who: [{ role: "at", look: "celestial", x: -2.5, y: 0 }, { role: "to", look: "orc", x: 2.5, y: 0 }] },
};
export const lookFiles = (cast) => CASTS[cast].who.map((w) => LOOKS[w.look]);

// Every melee, thrown and shot animation: the name and group of an item that gets it, and its words on the screen
const WEAPONS = [
  ["sword", "Sword", "sword", "basic"], ["greatsword", "Greatsword", "zweihander, bastard sword", "twohanded"],
  ["scimitar", "Scimitar", "sabre, cutlass", "basic"], ["falchion", "Falchion", "", "basic"], ["rapier", "Rapier", "foil, smallsword", "fencing"],
  ["dagger", "Dagger", "knife, dirk, stiletto", "basic"], ["axe", "Axe", "hatchet, cleaver", "basic"], ["battleaxe", "Battleaxe", "", "twohanded"],
  ["greataxe", "Great Axe", "", "twohanded"], ["mace", "Mace", "morning star", "basic"], ["club", "Club", "cudgel, cosh", "basic"],
  ["greatclub", "Greatclub", "", "twohanded"], ["hammer", "Hammer", "pick, mattock", "basic"], ["warhammer", "Warhammer", "", "twohanded"],
  ["maul", "Maul", "", "twohanded"], ["flail", "Flail", "", "flail"], ["sickle", "Sickle", "", "basic"], ["scythe", "Scythe", "", "polearm"],
  ["spear", "Spear", "pike, lance, trident", "polearm"], ["halberd", "Halberd", "bill, poleaxe", "polearm"], ["glaive", "Glaive", "", "polearm"],
  ["staff", "Quarterstaff", "", "polearm"], ["shield", "Shield", "buckler", "basic"], ["fist", "Fist", "knuckledusters, gauntlet", "brawling"],
  ["slash", "Whip", "and any natural attack with no picture of its own", "entangling"],
];
const TRAITS = [["bite", "Bite", "wolf"], ["claws", "Claws", "wolf"], ["creatureFist", "Fist", "troll", "a creature's fist or slam"], ["pincer", "Pincer", "troll"]];
const SHOTS = [
  ["arrow", "Bow", "", "bow", "bow"], ["bolt", "Crossbow", "", "crossbow", "gun"], ["bullet", "Pistol", "muzzle flash, smoke, and the screen shakes", "blackpowder", "gun"],
  ["cannonball", "Cannon", "", "engineering", "gun"], ["stone", "Sling", "", "sling", "bow"], ["thrown", "Throwing Knife", "and thrown axes, javelins, darts", "throwing", "bow"],
  ["bomb", "Bomb", "", "explosives", "gun"], ["flask", "Incendiary", "", "explosives", "gun"],
];
const WINDS = [["fire", "Lore of Fire"], ["heavens", "Lore of the Heavens"], ["metal", "Lore of Metal"], ["beasts", "Lore of Beasts"], ["life", "Lore of Life"],
  ["light", "Lore of Light"], ["death", "Lore of Death"], ["shadow", "Lore of Shadows"], ["petty", "Petty magic"], ["hedgecraft", "Hedgecraft"], ["dark", "Dark magic"]];
const NAMED = { fire: "Fire", smoke: "Smoke", explosion: "Explosion", flash: "Flash", lightning: "Lightning", sparks: "Sparks", rockfall: "Rockfall", splash: "Splash", blood: "Blood", glow: "Glow" };
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function shots(E, D) {
  const out = [];
  const T = { tokenId: "x", hidden: false };   // planFor and planMagic only ask that somebody is there and can be seen
  const add = (section, id, title, line, cast, plan, more = {}) => {
    if (!plan?.length) throw new Error(`${id}: the game plays nothing for it`);
    out.push({ n: out.length + 1, id, section, title, line, cast, plan, seed: 1000 + 7 * out.length, ...more });
  };
  const blow = (o) => E.planFor({ attacker: T, defender: T, winner: "attacker", defence: "melee", wounds: 5, crits: [], ...o }, D.DATA);
  const item = (name, group, ranged = false, type = "weapon") => ({ name, type, group, ranged });
  const sword = item("Sword", "basic");

  // 1. how a blow ends
  add("How a blow lands", "miss", "A miss", "", "melee", blow({ item: sword, winner: "defender", defence: "dodge", wounds: 0 }));
  add("How a blow lands", "parry", "Parried", "sparks where steel meets steel", "melee", blow({ item: sword, winner: "defender", wounds: 0 }));
  add("How a blow lands", "hit", "A hit", "armour takes it all: no Wounds", "melee", blow({ item: sword, wounds: 0 }));
  add("How a blow lands", "blood", "A hit that takes Wounds", "a little blood", "melee", blow({ item: sword }));
  add("How a blow lands", "critical", "A Critical Wound", "more blood, and the screen shakes", "melee", blow({ item: sword, crits: [{ on: "defender" }] }));
  add("How a blow lands", "harm", "Wounds with no blow", "a fall, poison: blood alone", "melee", blow({ item: null }));
  // 2. every weapon in the hand
  for (const [anim, title, line, group] of WEAPONS) add("Weapons", `weapon-${anim.toLowerCase()}`, title, line, "melee", blow({ item: item(title, group) }), { anim });
  // 3. teeth and claws
  for (const [anim, title, cast, line = ""] of TRAITS) add("Teeth and claws", `trait-${anim.toLowerCase()}`, title, line, cast, blow({ item: item(title, "", false, "trait") }), { anim });
  // 4. shots and throws
  for (const [anim, title, line, group, cast] of SHOTS) add("Shots and throws", `shot-${anim}`, title, line, cast, blow({ item: item(title, group, true) }), { anim });
  add("Shots and throws", "shot-bomb-wide", "A bomb that misses", "it goes off where it comes down", "gun", blow({ item: item("Bomb", "explosives", true), winner: "defender", wounds: 0 }));
  // 5. spells: the circle of each Wind and its mark on the target
  const cast = (o) => E.planMagic({ kind: "cast", cast: true, miscast: "", caster: T, targets: [T], ...o }, D.DATA);
  for (const [lore, title] of WINDS) {
    const wind = D.DATA.LORES[lore].wind;
    add("Magic", `spell-${lore}`, title, wind.startsWith("none") ? "no Wind of its own" : capital(wind), lore, cast({ lore }), { lore });
  }
  add("Magic", "miscast-minor", "A minor miscast", "", "fire", cast({ kind: "channel", cast: false, miscast: "minor", targets: [] }));
  add("Magic", "miscast-major", "A major miscast", "", "fire", cast({ kind: "channel", cast: false, miscast: "major", targets: [] }));
  // 6. prayers
  add("Prayer", "prayer", "A prayer heard", "", "faith", cast({ kind: "prayer", cast: false, prayed: true }));
  add("Prayer", "wrath", "The Wrath of the Gods", "a prayer gone wrong", "faith", cast({ kind: "prayer", cast: false, wrath: true, targets: [] }));
  // 7. what stays or starts on a token. The game keeps the flame for as long as the Condition lasts; here it burns 4 s.
  add("On a token", "ablaze", "Ablaze", "it burns for as long as the Condition lasts", "burning", [{ part: "flame", file: D.DATA.ABLAZE.file, at: "at", ms: 4000, fadeOut: 400 }]);
  add("On a token", "terror", "Terror", "when a creature's Terror strikes", "terror", E.planTerror(D.DATA));
  // 8. what the DM calls by name
  for (const name of Object.keys(D.DATA.NAMED)) add("The DM's own", `named-${name}`, NAMED[name] ?? capital(name), "", "named", E.planNamed({ name, at: "at" }, D.DATA).plan, { max: 7000 });
  add("The DM's own", "named-lightning-bolt", "Lightning, from one to another", "", "bolt", E.planNamed({ name: "lightning", at: "at", to: "to" }, D.DATA).plan);
  return out;
}

// The animations a list of shots plays (their Sequencer database names)
export const filesOf = (list) => [...new Set(list.flatMap((s) => s.plan.map((p) => p.file)).filter(Boolean))];
