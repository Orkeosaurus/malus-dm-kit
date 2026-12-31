// The video of every map effect (Dustin, 2026-12-30: "create a video showing all of the effects"; effects are #50,
// brief project-files/briefs/effects-you-can-see.md): its shot list, with no Foundry in it. Every shot is planned by the
// game's own code (effects.js planFor, planMagic, planNamed, planTerror) from the game's own table (effects-data.js), so
// the film shows what the table plays and nothing made for the film. tools/test/effects-video.test.mjs checks that every
// animation in the table is in some shot. film.mjs plays and records them; the cutting is done in the cloud.
//   shots(E, D, L) -> [{ id, section, title, line, cast, plan, seed, ms? }]
//   cast: who stands where, a key of CASTS; plan: the pieces for effects.js showHere, their roles the cast's own
// L is spell-looks.js: each Wind's set by kind, each well-known spell, each god's prayer, a miscast in each Wind (#180). A
// spell's shot carries look ("kind", "name", "god" or "miscast") and lore as well, and a kind's the spells it stands for.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
// the clone's top folder: the PC step runs from there. Not from this file: dm-kit is a link on the PC (region-travel/look.mjs)
const REPO = fs.existsSync(path.join(process.cwd(), "tools", "claude-login.mjs")) ? process.cwd() : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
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
// an area takes in three of them
const wide = (a, b = "orc") => ({ scale: 2.2, who: [...magic(a, b).who, { role: "target:1", look: b, x: 2.5, y: -1 }, { role: "target:2", look: b, x: 2.5, y: 1 }] });
const alone = (a, scale = 2.4) => ({ scale, who: [{ role: "at", look: a, x: 0, y: 0 }] });
export const CASTS = {
  melee: pair("soldier", "orc", 1, 2.8), wolf: pair("wolf", "soldier", 1, 2.8), troll: pair("troll", "soldier", 1, 2.8),
  bow: pair("hunter", "orc", 5, 1.8), gun: pair("engineer", "orc", 5, 1.8),
  fire: magic("bright"), heavens: magic("celestial"), metal: magic("gold"), beasts: magic("amber"), life: magic("jade", "soldier"),
  light: magic("hierophant"), death: magic("amethyst"), shadow: magic("grey"), petty: magic("wizard"), hedgecraft: magic("hedge"),
  dark: magic("cultist", "soldier"), faith: magic("priest", "soldier"),
  ...Object.fromEntries([["fire", "bright"], ["heavens", "celestial"], ["metal", "gold"], ["beasts", "amber"], ["life", "jade"], ["light", "hierophant"], ["death", "amethyst"],
    ["shadow", "grey"], ["petty", "wizard"], ["hedgecraft", "hedge"], ["dark", "cultist"]].map(([k, look]) => [`${k}-area`, wide(look, k === "dark" ? "soldier" : "orc")])),
  burning: alone("brigand"), terror: alone("daemon", 2), named: alone("brigand", 2),
  crowd: { scale: 1.8, who: [{ role: "caster", look: "celestial", x: -2.5, y: 0 }, ...[-1, 0, 1].flatMap((y, i) => [1.5, 3].map((x, k) => ({ role: `target:${2 * i + k}`, look: "orc", x, y })))] },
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
// Every lore: its key, its title, and who casts it in the picture
const LORES = [["fire", "Lore of Fire"], ["heavens", "Lore of the Heavens"], ["metal", "Lore of Metal"], ["beasts", "Lore of Beasts"], ["life", "Lore of Life"],
  ["light", "Lore of Light"], ["death", "Lore of Death"], ["shadow", "Lore of Shadows"], ["petty", "Petty magic"], ["hedgecraft", "Hedgecraft"], ["witchcraft", "Witchcraft", "hedgecraft"],
  ["necromancy", "Necromancy", "dark"], ["daemonology", "Daemonology", "dark"], ["tzeentch", "Tzeentch", "dark"], ["nurgle", "Nurgle", "dark"], ["slaanesh", "Slaanesh", "dark"],
  ["undivided", "Chaos Undivided", "dark"], ["big waaagh", "Big Waaagh!", "hedgecraft"], ["little waaagh", "Little Waaagh!", "hedgecraft"], ["great maw", "The Great Maw", "hedgecraft"],
  ["marsh", "Marsh magic", "hedgecraft"], ["dark", "Dark magic"]];
const KINDS = { missile: "A missile", ward: "A ward", self: "On oneself", touch: "By touch", curse: "A curse", bless: "A blessing", area: "An area" };
// The facts of a spell of each kind, for the kinds' own shots (Casting Number 4: the size as the table has it)
const OF_KIND = { missile: { missile: true }, ward: { name: "Ward", target: "You" }, self: { target: "You" }, touch: { range: "Touch" }, curse: { resisted: true }, bless: {}, area: { area: true } };
const GODS = { sigmar: "Sigmar", ulric: "Ulric", morr: "Morr", shallya: "Shallya", verena: "Verena", myrmidia: "Myrmidia", manann: "Manann", taal: "Taal", rhya: "Rhya", ranald: "Ranald", "spider god": "the Spider-God" };
const BOOKS = JSON.parse(fs.readFileSync(path.join(REPO, "tools", "test", "spell-list.json"), "utf8"));
const NAMED = { fire: "Fire", smoke: "Smoke", explosion: "Explosion", flash: "Flash", lightning: "Lightning", sparks: "Sparks", rockfall: "Rockfall", splash: "Splash", blood: "Blood", glow: "Glow" };
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Not in the video: the hand-picked look with the most pieces, at six people, to read the frame rate by (film.mjs --only crowd)
export function crowd(E, D) {
  const targets = Array.from({ length: 6 }, (_, i) => ({ tokenId: `t${i}`, hidden: false }));
  const plan = E.planMagic({ kind: "cast", cast: true, miscast: "", caster: { tokenId: "caster", hidden: false }, targets, lore: "heavens", spell: BOOKS.spells.find((x) => x.name === "Storm of Shemtek") }, D.DATA);
  return { n: 0, id: "crowd", section: "Frame rate", title: "Storm of Shemtek at six", line: "", cast: "crowd", plan, seed: 7 };
}

export function shots(E, D, L) {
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
  // 5. spells: each lore's kinds, then its well-known spells (an Arcane one, which has no lore, under the Arcane magic)
  const cast = (o) => E.planMagic({ kind: "cast", cast: true, miscast: "", caster: { tokenId: "caster", hidden: false }, targets: [T], ...o }, D.DATA);
  const slug = (t) => L.plain(t).replaceAll(" ", "-");
  const named = new Map(Object.keys(L.SPELLS).map((n) => [L.plain(n), n]));
  const books = BOOKS.spells.map((x) => ({ ...x, key: E.loreKey(x.lore), shown: named.get(L.plain(x.name)) }))
    .filter((x, i, all) => all.findIndex((y) => y.key === x.key && y.lore === x.lore && L.plain(y.name) === L.plain(x.name)) === i);   // one book's T'Essla is another's T’Essla
  const spellShot = (section, lore, who, x, title, line, more) => {
    const area = L.kindOf(x) === "area" || (L.SPELLS[more.spell] ?? []).some((p) => p.on === "area");
    const self = L.plain(x.target) === "you";
    add(section, `spell-${slug(lore)}-${more.spell ? slug(more.spell) : more.kind}`, title, line, area ? `${who}-area` : who,
      cast({ lore, spell: x, targets: area ? [T, T, T] : self ? [] : [T] }), { lore, ...more });
  };
  const arcane = new Set(books.filter((x) => x.lore === "").map((x) => x.shown).filter(Boolean));
  for (const [lore, title, who = lore] of LORES) {
    const section = title, wind = D.DATA.LORES[lore].wind, mine = books.filter((x) => x.key === lore && x.lore && !arcane.has(x.shown));
    for (const kind of Object.keys(KINDS)) {
      if (!L.SETS[lore][kind]) continue;
      const like = mine.filter((x) => !x.shown && L.kindOf(x) === kind).map((x) => x.name);
      spellShot(section, lore, who, { name: "Any other", cn: lore === "petty" ? 0 : 4, range: "20 yards", target: "1", ...OF_KIND[kind] }, KINDS[kind], capital(wind), { look: "kind", kind, like });
    }
    for (const x of mine.filter((y) => y.shown)) spellShot(section, lore, who, x, x.shown, title, { look: "name", spell: x.shown });
  }
  // the hand-picked Arcane spells, each in another Wind
  const winds = LORES.slice(0, 8);
  [...arcane].forEach((n, i) => {
    const [lore, title] = winds[i % 8];
    spellShot("Arcane spells", lore, lore, books.find((x) => x.shown === n && x.lore === ""), n, `in the ${title}: each Wind has it in its own colour`, { look: "name", spell: n });
  });
  // a miscast in each Wind: small ones, and one large
  for (const [lore, title] of winds) add("Miscasts", `miscast-${lore}`, lore === "fire" ? "A major miscast" : "A miscast", title, lore,
    cast({ lore, cast: false, miscast: lore === "fire" ? "major" : "minor", targets: [] }), { look: "miscast", lore });
  // 6. prayers
  for (const g of Object.keys(L.GODS)) add("Prayers", `prayer-${slug(g)}`, `A prayer to ${GODS[g] ?? capital(g)}`, "", "faith", cast({ kind: "prayer", cast: false, prayed: true, god: g }), { look: "god", god: g });
  add("Prayers", "prayer", "Any other god", "", "faith", cast({ kind: "prayer", cast: false, prayed: true }), { look: "god" });
  add("Prayers", "wrath", "The Wrath of the Gods", "a prayer gone wrong", "faith", cast({ kind: "prayer", cast: false, wrath: true, targets: [] }), { look: "god" });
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
