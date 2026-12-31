// Malus Narrator: areas, the one table of exceptions (issue #178 Build 1, brief project-files/briefs/area-of-effect.md).
// What a spell or prayer with an area does comes from its own item: the yards, the area an overcast bought, the damage,
// the scripted effects. A row stands here only where the item is not enough: who counts, when the harm falls, who does it
// (land() in magic.js or the ops below, NEVER both), the Test its own script would ask for in a dialog, the shape.
// Keyed by the spell's name (keyOf). Own words: no text of a book, and no script of the premium modules, is in here.
// tools/test/area-rules.test.mjs reads the list of area spells (tools/test/area-spells.json) and fails when one that
// needs a row has none.
//
// A row: {
//   who:       "allies" | "enemies" | "others" (not the caster) | "living" | "undead" | "unholy" (Undead, Daemonic) |
//              "profane" | "sided" (not a neutral) | "sees" (no Night Vision) | "not:<Lore>" (no Arcane Magic of it), or a list: all must hold
//   species:   only these (lower case)
//              or (c) => a list, where it goes by the caster's own
//   shape:     "circle" (none written) | "line" | "wall" | "vortex" | "chain";  half: a line's half width, yards;
//              length: a wall's, yards
//   radius:    yards, or (c) => yards, where the item's own number is not the area's
//   self:      only the caster: no area at all;  none: no area code can measure (left to the text)
//   on:        "target": centred on somebody, never on a bare spot
//   land:      false: magic.js land() does not do the item's damage;  effect: false: its scripts are not put on
//   strip:     triggers taken out of its scripts (what an op here does instead)
//   lasts:     true | false, where the item's area is not marked right
//   cast:      ops on each one inside as it is cast;  first: ops on the one it was cast at, in place of cast
//   enter:     ops on each one inside at the cast and on whoever comes in;  gate: on whoever comes in only
//   later:     round starts with the Round after the one it is cast in
//   round:     ops at the end of each Round on whoever stands in it;  move: ops on whoever moves in it or through it
//   end:       ops when it ends;  dispelled: when a dispel ended it, on those in it and those it still holds;  marked: end is only for those an op marked
//   hold:      conditions given while they stand in it;  holds: "spell": kept until the spell ends
//   follows:   round is for those it caught at the cast alone, wherever they are;  linger: an effect put on whoever leaves
//   shift:     {skill, difficulty} the caster's Test to move it, {} for none
//   crossed:   a walk through it counts as coming in
//   less:      a line that does this much less damage to each one after the first, and stops at one it does not wound
//   past:      kinds of armour its damage goes past ("leather")
//   delay:     {skill, difficulty, yards}: it lands at the end of the next Round, off by the caster's Test, yards an SL
//   answer:    "dome" | "arrows": code answers its box
//   choices:   [{key, label, effects: [index], who, cast}] one of its two effects, the caster's pick
//   note:      (c) => what is left to the DM
// }
// An op: {hit: n | (c, t) => n, ignore: "armour" | "toughness" | "all", loc: "cast" (none written) | "roll" | "headbody"}
//     skip: the item's own scripts left out of this hit (they are the first target's, or open a dialog)
//   {die: "1d10", add: n | fn, ...as hit}   {cond, n}   {off: cond}   {heal: n | fn}   {corruption: n}   {sys: key}
//   {test: {skill | characteristic, difficulty}, fail: [ops], pass: [ops]}   {push: yards | fn, way: "random",
//     into: n} (thrown: the hit at a wall or at somebody in the way; none written: a wall hurts by the yards travelled)
//   {sick: "Blood Rot"} (a disease of his books, sick.js)   {mark: true}   {say: text | fn}   {zero: {on, say}} a 1d10 at 0 Wounds
//   each may carry if: a "who" word, wounded: true (only when the hit before it took a Wound).
// c, the cast: {damage, dice, sl, wp, wpb, sb, ib, fb, other, bought, r, spell, caster}; t, the one hit: {sb, tb, undead,
// daemonic, greenskin, ...}.

const T = (what, difficulty, fail = [], pass = []) => ({ test: { ...what, difficulty }, fail, pass });
const skill = (s) => ({ skill: s }), char = (c) => ({ characteristic: c });
const cond = (c, n = 1, o = {}) => ({ cond: c, n, ...o });
const hit = (n, o = {}) => ({ hit: n, ...o });
const ownDamage = (c) => c.damage;
const horrors = (what) => ({ zero: { on: 9, say: `two ${what} of Tzeentch claw their way out of the body, which is dead` } });
const mist = { who: "not:shadow", effect: false, hold: ["blinded", "deafened", "fatigued"], holds: "spell",
  move: [T(skill("Perception"), "challenging", [cond("prone")])], dispelled: [T(char("i"), "easy", [cond("stunned")])] };
const roots = { lasts: false, effect: false, cast: [cond("entangled", (c) => c.other || 1)] };

export const ROWS = {
  // ---- over at once
  "assault of stone": { radius: 10, effect: false, cast: [T(skill("Dodge"), "challenging", [hit(20, { loc: "roll" })], [hit(10, { loc: "roll" })])],
    note: () => "A hill about 20 yards across and 5 yards high stands there from now on." },
  "awakening of the wood": { effect: false, cast: [T(skill("Dodge"), "average", [cond("bleeding"), cond("entangled")])] },
  "banishment": { who: "unholy" },
  "blast of corruption": { effect: false, cast: [T(skill("Endurance"), "challenging", [{ corruption: 1 }])] },
  "blazing sun": { who: "others", effect: false, cast: [cond("blinded", (c) => 1 + c.bought)],
    note: () => "Those who worship Myrmidia, or were looking away, are not Blinded: take it off them." },
  "blue fire of tzeentch": { effect: false, cast: [cond("ablaze"), horrors("Blue Horrors")] },
  "burning head": { shape: "line", land: false, effect: false, cast: [T(skill("Dodge"), "challenging", [hit((c) => c.wpb + 4)], [hit((c) => c.wpb)]), cond("ablaze")],
    note: () => "Whoever lost a Wound to it finds the caster frightening: Fear (1)." },
  "dazzling brightness": { effect: false, cast: [cond("blinded", 1, { if: "not:light" }), cond("stunned", 1, { if: "daemonic" })] },
  "destroy undead": { who: "undead", effect: false, cast: [{ die: "1d10", ignore: "all" }] },
  "dwellers below": { effect: false, cast: [T(char("s"), "challenging", [{ say: "pulled underground for 1d10 hours (roll it), and a Test against Moderate Exposure to Corruption when they crawl out" }])],
    note: () => "Somebody mounted may use the mount's Strength." },
  "fate of bjuna": { effect: false, lasts: true, follows: true, round: [T(skill("Cool"), "challenging", [cond("stunned"), hit((c, t) => t.sb + 6, { ignore: "armour", loc: "headbody" })])],
    note: () => "For every +2 SL its caster may have one of them suffocate too, unless they pass a Challenging (+0) Willpower Test: who is the caster's pick, and yours to run." },
  "flaming hearts": { who: "allies" },
  "flamestorm": { radius: (c) => (2 + c.bought) / 2, note: () => "It throws them out of its fire: move them to its edge. The pillar burns on until dispelled or the next sunrise." },
  "foot of gork": { effect: false, cast: [cond("prone"), T(skill("Dodge"), "difficult", [hit(8, { ignore: "armour", loc: "roll" })], [hit(4, { ignore: "armour", loc: "roll" })])] },
  "gardener's warcry": { effect: false, cast: [cond("bleeding"), hit(10, { loc: "roll" })],
    note: () => "The Blood Forest stands there until it is cut down or burned: whoever goes through it at more than half their Movement takes a Challenging (+0) Agility Test or is Bleeding." },
  "gaze of mork": { shape: "line", who: "living" },
  "geyser": { effect: false, cast: [cond("prone")],
    note: (c) => `It knocks each one ${c.wpb} yards the way the caster picks: move them.${c.other ? ` The caster also has ${c.other} Stunned to give to one of them.` : ""}` },
  "hands of karkora": { lasts: false, effect: false, cast: [T(skill("Dodge"), "challenging", [cond("grappling"), { say: (c) => `held with Strength ${c.wp}` }])] },
  "horn of andar": { who: "sided", note: () => "Each enemy in it also takes a Fear (1) Test now." },
  "hunter's moons": { who: "allies" },
  "curse of da bad moon": { who: "enemies" },
  "on deadly ground": { who: "allies" },
  "gift of the spider-god": { who: "allies", species: ["goblin"] },
  "sneaky stabbin'": { who: "allies", species: ["goblin", "orc"] },
  "'ere we go!": { who: "allies", species: (c) => (/\bhobgoblin/.test(c.species ?? "") ? ["hobgoblin"] : ["orc"]) },
  "bilebrew": { who: "allies", species: ["ogre"], effect: false, cast: [{ say: "gains Hatred of the one the caster picks, while the spell lasts: put it on their sheet" }] },
  "invigorating chant": { effect: false, note: (c) => `Only plant creatures and nature spirits are woken by it: each heals ${c.sl} Wounds and has +${c.sl} SL on every Test while it lasts. Which ones they are is yours to say.` },
  "kiss of da black pit": { effect: false, cast: [{ die: "1d10", add: (c) => c.sl, ignore: "armour" }, cond("poisoned")] },
  "push": { who: ["living", "others"], radius: (c) => c.wpb, effect: false, cast: [{ push: (c) => c.other || c.wpb }, cond("prone")] },
  "snare 'em good": roots,
  "tanglefoot": roots,
  "soul vortex": { land: false, effect: false, cast: [cond("broken"), hit(ownDamage, { ignore: "all", if: "undead" })] },
  "soulfire": { who: "others", effect: false, cast: [{ die: "1d10", add: (c, t) => (t.greenskin || t.undead || t.daemonic ? c.other : 0), ignore: "all" }, cond("ablaze", 1, { if: "unholy" })] },
  "twin-tailed comet": { land: false, effect: false, cast: [hit((c) => c.damage + c.dice, { ignore: "all" }), cond("ablaze")] },
  "tzeentch's firestorm": { land: false, effect: false, cast: [hit(ownDamage), cond("ablaze"), horrors("Pink Horrors")] },
  "vindictive glare": { land: false, cast: [hit(ownDamage, { skip: ["applyDamage"] }), { ...T(skill("Cool"), "challenging", [cond("stunned")]), wounded: true }] },
  "transmutation of chamon": { note: () => "Each one it wounded has +1 Armour Point from the gold on them and suffers Suffocation while the spell lasts; their Blinded, Deafened and Stunned last as long." },
  "acceptance of fate": { choices: [{ key: "allies", label: "embolden allies", effects: [0], who: "allies" },
    { key: "enemies", label: "hold enemies", effects: [], who: "enemies", cast: [T(skill("Cool"), "challenging", [{ say: "may not flee the fight while the spell lasts" }])] }] },
  "feather of lead": { choices: [{ key: "heavy", label: "weigh them down", effects: [0], who: "all" }, { key: "light", label: "lighten them", effects: [1], who: "all" }] },
  "beacon of righteous virtue": { who: "allies", radius: 1000, note: () => "Any Greenskin who sees the one praying is subject to Fear (1)." },

  // ---- it lasts
  "a bite of midges": { who: "living", lasts: true, land: false, effect: false, enter: [T(skill("Endurance"), "average", [cond("blinded"), cond("fatigued")])], round: [hit(ownDamage)] },
  "arrow shield": { answer: "arrows" },
  "dome": { answer: "dome" },
  "black horrors": { effect: false, lasts: true, enter: [{ say: (c) => `faces Fear (${Math.min(4, c.other || 1)}): their Fear Test is yours to call` }] },
  "curse of anraheir": { who: "enemies", strip: ["deleteEffect"], linger: 1 },
  "earthblood": { who: "living", effect: false, round: [{ heal: (c) => c.wpb }], note: () => "Only those who touch the earth heal." },
  "flock of doom": { who: "not:beasts", land: false, effect: false, hold: ["blinded"], round: [hit(ownDamage)], shift: { skill: "Charm Animal", difficulty: "average" } },
  "forest of thorns": { who: "not:life", effect: false, move: [T(char("ag"), "hard", [cond("bleeding"), cond("entangled")])] },
  "great fires of u'zhul": { on: "target", land: false, effect: false, first: [hit(ownDamage)],
    cast: [hit((c) => c.damage - 5, { ignore: "armour", skip: ["preApplyDamage"] }), T(skill("Dodge"), "challenging", [cond("ablaze")])],
    round: [{ die: "1d10", add: 6, ignore: "armour", skip: ["preApplyDamage"] }, cond("ablaze")] },
  "light of purity": { radius: 10 },
  "merciw's monstrous regiment": { who: ["allies", "others"] },
  "mistral from the stratosphere": { effect: false, lasts: true, cast: [hit(12, { ignore: "armour" }), T(skill("Endurance"), "hard", [{ sys: "cold1" }])], later: true, round: [T(skill("Endurance"), "hard", [{ sys: "cold1" }])], shift: {} },
  "mystic mist": mist,
  "mystifying miasma": mist,
  "night shroud": { who: "sees", effect: false, hold: ["blinded"], move: [T(skill("Perception"), "challenging", [cond("prone")])] },
  "phâ's protection": { who: "profane", effect: false, hold: ["broken"], gate: [{ say: "cannot enter it: put them back outside" }], note: () => "Nobody in it can gain Corruption." },
  "pit of tarnus": { effect: false, lasts: true, cast: [T(skill("Dodge"), "challenging", [{ mark: true }, { say: (c) => `falls into the pit, ${Math.round(c.r * 2)} yards deep` }])],
    marked: true, end: [hit(20, { loc: "roll" }), { say: "is buried alive and suffers Suffocation" }] },
  "power of chaos": { strip: ["endRound"], round: [T(skill("Endurance"), "average", [{ corruption: 1 }])] },
  "purge": { effect: false, lasts: true, enter: [cond("ablaze", (c) => Math.max(1, c.sl))], note: () => "It is kept up by a Challenging (+0) Channelling Test each Round." },
  "sanctify": { who: "undead", effect: false, gate: [{ say: "cannot cross the circle: put them back outside" }], note: () => "No Undead can enter or leave it." },
  "spiral stair": { self: true },
  "the evil sun": { effect: false, round: [hit((c) => 8 + c.sl, { loc: "roll" }), T(skill("Endurance"), "challenging", [cond("ablaze")])] },
  "ygethmor's flaming blizzard": { effect: false, lasts: true, round: [hit((c) => 8 + c.sl), T(skill("Athletics"), "challenging", [cond("prone")])] },
  "firewall": { shape: "wall", length: (c) => c.other || c.wpb, lasts: true, land: false, effect: false, enter: [hit(ownDamage), cond("ablaze")], crossed: true },
  "comet of casandora": { delay: { skill: "Perception", difficulty: "average", yards: (c) => c.ib } },

  // ---- random vortices: cast is what a pass of it does
  "ashes and dust": { shape: "vortex", effect: false, cast: [hit(8, { ignore: "armour" })], note: () => "Whoever is in the cloud suffocates until they are out of it." },
  "gehenna's golden globe": { shape: "vortex" },
  "magma storm": { shape: "vortex", land: false, effect: false, cast: [cond("ablaze", 2), hit(ownDamage)],
    note: () => "After a Round in which it went 8 yards or less it throws off one smaller vortex for each +2 SL (three at most): theirs are by the spell's text." },
  "thorsen's thunderstorm": { shape: "vortex", land: false, effect: false, cast: [hit(ownDamage), { push: (c) => c.wpb, way: "random", into: 7 }, cond("prone")] },

  // ---- one after another, no area
  "chain attack": { shape: "chain" },
  "the amber spear": { shape: "line", less: 1, past: ["leather"] },

  // ---- not for a circle on the map
  "haunting horror": { none: true }, "inculcate mizzle": { none: true }, "goldsteel shielding": { none: true }, "o mere be more": { none: true },
  "meissner's instantaneous librarian": { none: true }, "portal's threshold": { none: true }, "let the four winds blow!": { none: true },
  "raise dead": { none: true }, "reanimate": { none: true }, "breath": { none: true }, "stream of corruption": { none: true },
};

// ---- what is no spell's (issue #178 Build 2: fight-area.js, fight-after.js): the same ops, looked up the same way
export const OTHERS = {
  "ghostly howl": { cast: [{ die: "1d10", ignore: "all" }, cond("deafened", 3), T(skill("Endurance"), "average", [cond("broken")])] },
  "breath of smoke": { effect: false },
  "blood rot": { cast: [T(skill("Endurance"), "challenging", [{ sick: "Blood Rot" }])] },
  "bone smasher": { cast: [T(skill("Endurance"), "challenging", [cond("deafened"), { die: "1d10", ignore: "armour" }])] },
  "animal carcass": { cast: [T(skill("Endurance"), "very easy", [{ sick: "Festering Wound" }])] },
  "large bullet and powder": { cast: [T(skill("Endurance"), "challenging", [cond("deafened")])] },
};
export const rowAt = (key) => OTHERS[key] ?? ROWS[key] ?? {};

// a spell's key: lower case, plain apostrophes, no "(Lore)" after it
export const keyOf = (name) => String(name ?? "").toLowerCase().replace(/[‘’`´]/g, "'").replace(/\s*\([^)]*\)\s*$/, "").replace(/\s+/g, " ").trim();
export const rowOf = (name) => ROWS[keyOf(name)] ?? ROWS[keyOf(name).replace(/^the /, "")] ?? null;

// an op by its path in a row ("cast.0", "end.1.fail"): what a player's owed Test goes on with when it is rolled
export function opsAt(row, path) {
  let at = row;
  for (const k of String(path).split(".")) at = at?.[k];
  return Array.isArray(at) ? at : [];
}
export const speciesFor = (row, c = {}) => (typeof row?.species === "function" ? row.species(c) : row?.species ?? null);
export const amountOf = (v, c, t = {}) => { const n = typeof v === "function" ? v(c, t) : v; return Number.isFinite(Number(n)) ? Number(n) : 0; };

// Does a spell need a row? facts from the list of area spells: {kind: "area" | "aura" | "target" | "damage" | "none" | null,
// ownDamage (its script does the damage), itemDamage (its item has a damage number, so land() does it too), asksTest
// (its script opens a Test's dialog), asksBox (its script opens another box)}
export const needsRow = (x) => ["area", "target", "damage"].includes(x.kind) && !!((x.ownDamage && x.itemDamage) || x.asksTest || x.asksBox);
