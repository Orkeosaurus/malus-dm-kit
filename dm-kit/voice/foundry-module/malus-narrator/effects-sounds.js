// Malus: the sounds of a fight, a spell and a prayer (spec #174, Build 2; brief project-files/briefs/background-sounds.md,
// "Build 2 as built"). What effects.js plays beside its pictures, as data: a sound for every swing, shot, hit, parry,
// dodge, misfire, spell, prayer and miscast. A change is a line here, not code.
//
// The files are the WFRP4e - Sounds pack's (Data/modules/wfrp4e-sounds, played straight from its folder, the module never
// switched on) and four CC0 ones the pack has nothing for (FETCH: a gun, a cannon; tools/fetch-sounds.mjs puts them in
// Data/assets/malus-ambient). Every one was judged by the listening model (Dustin's rule, 2026-12-30: "have it judge every
// sound"; project-files/research/wfrp-sounds-judged.md): a file it hears as something else is not here, and one it does
// hear so stands in its place (the notes at the tables). A few it cannot put a name to are, and the brief lists them for
// Dustin's ears. None from the pack's "funny" folders.
//
// addFightSounds and addMagicSounds put sound pieces into an effect's plan, so a sound comes with its picture, at the same
// moment, for the same people. The table's window picks the file (by the plan's seed) and sends it with the plan: every
// screen plays the same one. A hidden attacker, defender or caster has none at all.
//   { part: "sound", kind (a key of WANT), sound: a key of FILES, at: a role as the pictures have it, delay?: ms }
// A sound that is not on the PC is silence, never an error. Pure but for the last part. Campaign-neutral.
import { plain } from "./spell-looks.js";

// ---------------------------------------------------------------- the files
// loud: its loudest 200 ms, dB; at: its loudest moment, ms after skip; skip: the near silence before it, jumped over.
// Measured by tools/wfrp-sounds/measure.py.
export const FILES = {
  "weapon/melee_swing_1.ogg": { loud: -17.6, at: 37, skip: 125 },
  "weapon/melee_swing_2.ogg": { loud: -9.8, at: 35, skip: 43 },
  "weapon/melee_swing_3.ogg": { loud: -9.8, at: 65, skip: 55 },
  "weapon/melee_swing_4.ogg": { loud: -18.7, at: 52 },
  "weapon/melee_swing_6.ogg": { loud: -13.5, at: 53, skip: 236 },
  "weapon/melee_swing_10.ogg": { loud: -9.9, at: 71, skip: 160 },
  "weapon/sword_swing_5.ogg": { loud: -17.5, at: 39 },
  "weapon/hammer_swing_1.ogg": { loud: -17.2, at: 168, skip: 60 },
  "weapon/polearm_swing_2.ogg": { loud: -16.3, at: 83, skip: 61 },
  "weapon/whip_swing_1.ogg": { loud: -18.7, at: 53, skip: 57 },
  "weapon/bow_fire_2.ogg": { loud: -19.8, at: 27, skip: 39 },
  "weapon/bow_fire_4.ogg": { loud: -25.2, at: 38 },
  "weapon/crossbow_fire_2.ogg": { loud: -20.8, at: 57, skip: 40 },
  "weapon/gun_misfire_1.ogg": { loud: -22.2, at: 29, skip: 101 },
  "weapon/weapon_misfire_2.ogg": { loud: -22.4, at: 51, skip: 353 },
  "weapon/ranged_miss_2.ogg": { loud: -21.1, at: 274, skip: 46 },
  "weapon/ranged_miss_3.ogg": { loud: -15.2, at: 78, skip: 150 },
  "weapon/trait_bite_1.ogg": { loud: -19.7, at: 247, skip: 404 },
  "weapon/trait_claw_1.ogg": { loud: -20.1, at: 144, skip: 54 },
  "hit/hit_plate_3.ogg": { loud: -10.4, at: 153, skip: 59 },
  "hit/hit_plate_4.ogg": { loud: -20.8, at: 27, skip: 104 },
  "hit/hit_mail_1.ogg": { loud: -12.3, at: 213, skip: 44 },
  "hit/hit_leather_1.ogg": { loud: -15.6, at: 26, skip: 242 },
  "hit/hit_slash_1.ogg": { loud: -18.1, at: 83 },
  "hit/hit_flesh_2.ogg": { loud: -22.3, at: 101, skip: 77 },
  "hit/hit_blunt_1.ogg": { loud: -25.4, at: 58, skip: 76 },
  "hit/hit_pierce_1.ogg": { loud: -25.5, at: 29, skip: 311 },
  "hit/hit_bullet_1.ogg": { loud: -13.0, at: 38, skip: 57 },
  "hit/damage_soaked_1.ogg": { loud: -13.7, at: 28, skip: 86 },
  "hit/damage_soaked_armour_1.ogg": { loud: -18.9, at: 27, skip: 123 },
  "hit/damage_soaked_armour_2.ogg": { loud: -10.4, at: 58, skip: 36 },
  "hit/crit_normal_1.ogg": { loud: -14.6, at: 56, skip: 109 },
  "hit/crit_normal_2.ogg": { loud: -21.3, at: 203, skip: 140 },
  "hit/crit_normal_3.ogg": { loud: -11.4, at: 304 },
  "hit/crit_normal_4.ogg": { loud: -19.0, at: 101, skip: 84 },
  "opposed/block_shield_2.ogg": { loud: -10.7, at: 34, skip: 30 },
  "opposed/block_shield_3.ogg": { loud: -10.7, at: 89 },
  "opposed/block_shield_4.ogg": { loud: -11.1, at: 63 },
  "opposed/dodge_1.ogg": { loud: -9.9, at: 304, skip: 94 },
  "opposed/dodge_2.ogg": { loud: -16.9, at: 190, skip: 179 },
  "opposed/dodge_3.ogg": { loud: -12.6, at: 271, skip: 307 },
  "opposed/dodge_4.ogg": { loud: -8.6, at: 183, skip: 147 },
  "opposed/parry_2.ogg": { loud: -23.8, at: 48 },
  "opposed/parry_3.ogg": { loud: -16.0, at: 25, skip: 91 },
  "opposed/parry_metal_1.ogg": { loud: -13.2, at: 28, skip: 48 },
  "opposed/parry_metal_4.ogg": { loud: -11.8, at: 154, skip: 80 },
  "opposed/parry_unarmed_2.ogg": { loud: -17.9, at: 99 },
  "opposed/parry_wood_1.ogg": { loud: -18.9, at: 99 },
  "magic/cast_arcane_1.ogg": { loud: -8.8, at: 306, skip: 48 },
  "magic/cast_beasts_1.ogg": { loud: -32.3, at: 1427 },
  "magic/cast_big_waaagh_1.ogg": { loud: -18.6, at: 132, skip: 471 },
  "magic/cast_damage_2.ogg": { loud: -4.9, at: 121 },
  "magic/cast_damage_4.ogg": { loud: -16.3, at: 412 },
  "magic/cast_fire_1.ogg": { loud: -8.6, at: 52 },
  "magic/cast_generic_2.ogg": { loud: -8.7, at: 243, skip: 97 },
  "magic/cast_greatMaw_2.ogg": { loud: -15.0, at: 1988 },
  "magic/cast_heavens_1.ogg": { loud: -23.1, at: 216 },
  "magic/cast_little_waaagh_1.ogg": { loud: -21.7, at: 54, skip: 400 },
  "magic/cast_necromancy_1.ogg": { loud: -31.3, at: 568 },
  "magic/cast_shadow_1.ogg": { loud: -16.7, at: 654 },
  "magic/cast_slaanesh_1.ogg": { loud: -5.8, at: 694, skip: 65 },
  "magic/cast_tzeentch_1.ogg": { loud: -18.3, at: 1014 },
  "magic/cast_witchcraft_1.ogg": { loud: -20.7, at: 188, skip: 31 },
  "magic/miscast_catastrophic_1.ogg": { loud: -10.2, at: 1973 },
  "prayer/pray_blessing_1.ogg": { loud: -17.0, at: 910, skip: 48 },
  "prayer/pray_miracle_1.ogg": { loud: -18.6, at: 1664, skip: 52 },
  "prayer/pray_wrath_1.ogg": { loud: -18.8, at: 151, skip: 183 },
  "fights/gun-1.ogg": { loud: -10.7, at: 36 },
  "fights/gun-2.ogg": { loud: -12.3, at: 66 },
  "fights/gun-3.ogg": { loud: -12.8, at: 34 },
  "fights/cannon.ogg": { loud: -7.8, at: 33 },
};
const PACK = "modules/wfrp4e-sounds/sounds/", OURS = "assets/malus-ambient/";
// The CC0 files, as sound-beds.json lists the beds' (page, author, sha256 of the sound file itself, what the model heard)
const BANGS = { url: "https://opengameart.org/sites/default/files/25-CC0-bang-sfx.zip", page: "https://opengameart.org/content/25-cc0-bang-firework-sfx", author: "rubberduck", licence: "CC0" };
export const FETCH = {
  "fights/gun-1.ogg": { ...BANGS, member: "bang_06.ogg", sha256: "1209d7d44cd333abe089bb0ed8ac684381abfde8e4baad20bd5a0005168fd9ea", heard: "Gunshot, gunfire 0.8, Explosion 0.8, Machine gun 0.33" },
  "fights/gun-2.ogg": { ...BANGS, member: "bang_01.ogg", sha256: "5f4c32527a74b73c1ba9f5914bb7881f96068f29435be241c4de7c9020e3e638", heard: "Explosion 0.85, Gunshot, gunfire 0.74, Machine gun 0.59" },
  "fights/gun-3.ogg": { ...BANGS, member: "fw_06.ogg", sha256: "3957eaa6bb83b63ee73de9a5d3a17df201dfddedf705eb29cd25a9548a8f02c2", heard: "Explosion 0.8, Gunshot, gunfire 0.67, Machine gun 0.5" },
  "fights/cannon.ogg": { url: "https://opengameart.org/sites/default/files/cannon_fire_0.ogg", page: "https://opengameart.org/content/cannon-fire", author: "Thimras", licence: "CC0",
    sha256: "2b21ffa41e5c3be4eecdfbd3490544f5aa8b6d1581787265863e13de1a8e599d", heard: "Explosion 0.62, Gunshot, gunfire 0.56, Artillery fire 0.23" },
};
export const srcOf = (sound) => (Object.hasOwn(FILES, sound) ? `${FETCH[sound] ? OURS : PACK}${sound}` : null);

// How loud each kind is played: its loudest 200 ms, dB, before the player's own Environment slider. Meant to lie under the
// voice and over the beds (about -30); a shot, a blast and a Critical Wound are the loudest, and over in a second. A quiet file stops at level 1.
export const WANT = { swing: -28, shot: -24, gun: -15, misfire: -18, hit: -20, soaked: -22, crit: -16, parry: -20, block: -20, dodge: -26, miss: -26,
  blast: -14, cast: -22, mishap: -22, miscast: -16, prayer: -22, wrath: -16 };
export function levelOf(sound, kind) {
  const f = Object.hasOwn(FILES, sound) ? FILES[sound] : null;
  return f && kind in WANT ? Math.min(1, Math.round(10 ** ((WANT[kind] - f.loud) / 20) * 100) / 100) : 0;
}

// ---------------------------------------------------------------- the swing or the shot, by the picture's animation
// (effects-data.js ANIMS). The pack's own sword, axe, dagger, fencing and heavy swings are not used: the model hears
// steel on steel, a grunt, a plop or a boom in them, not a swing. Its plain whooshes stand in, light to heavy.
const w = (...names) => names.map((n) => `weapon/${n}.ogg`);
const LIGHT = w("melee_swing_2", "melee_swing_3"), BLADE = w("sword_swing_5", "melee_swing_1", "melee_swing_3"), HEAD = w("melee_swing_10", "melee_swing_1", "melee_swing_6"),
  HEAVY = w("hammer_swing_1", "melee_swing_6"), POLE = w("polearm_swing_2", "melee_swing_10"), THROWN = w("ranged_miss_3", "melee_swing_3");
// swing: its sounds; when: ms after the picture starts that the blade is seen to cut the air, or the shot leaves the hand
// (measured on the film of every effect, /mnt/project-files/effects-video); how: what it does to what it hits.
export const ANIM_SOUNDS = {
  sword: { swing: BLADE, when: 1000, how: "slash" },
  greatsword: { swing: HEAVY, when: 1550, how: "slash" },
  scimitar: { swing: BLADE, when: 1200, how: "slash" },
  falchion: { swing: BLADE, when: 950, how: "slash" },
  rapier: { swing: LIGHT, when: 950, how: "pierce" },
  dagger: { swing: LIGHT, when: 850, how: "pierce" },
  axe: { swing: HEAD, when: 1100, how: "slash" },
  battleaxe: { swing: HEAVY, when: 550, how: "slash" },
  greataxe: { swing: HEAVY, when: 1450, how: "slash" },
  mace: { swing: HEAD, when: 1000, how: "blunt" },
  club: { swing: HEAD, when: 1000, how: "blunt" },
  greatclub: { swing: HEAVY, when: 950, how: "blunt" },
  hammer: { swing: HEAD, when: 1000, how: "blunt" },
  warhammer: { swing: HEAVY, when: 1000, how: "blunt" },
  maul: { swing: HEAVY, when: 1700, how: "blunt" },
  flail: { swing: HEAD, when: 550, how: "blunt" },
  sickle: { swing: LIGHT, when: 400, how: "slash" },
  scythe: { swing: POLE, when: 520, how: "slash" },
  spear: { swing: POLE, when: 800, how: "pierce" },
  halberd: { swing: POLE, when: 1000, how: "slash" },
  glaive: { swing: POLE, when: 1300, how: "slash" },
  staff: { swing: POLE, when: 1000, how: "blunt" },
  shield: { swing: w("melee_swing_10"), when: 300, how: "blunt" },
  fist: { swing: LIGHT, when: 250, how: "blunt" },
  slash: { swing: w("melee_swing_1", "melee_swing_10"), when: 180, how: "slash" },
  bite: { swing: w("melee_swing_3"), when: 100, how: "bite" },
  claws: { swing: w("melee_swing_1"), when: 100, how: "claw" },
  creatureFist: { swing: HEAVY, when: 180, how: "blunt" },
  pincer: { swing: w("melee_swing_10"), when: 180, how: "pierce" },
  arrow: { shot: w("bow_fire_2", "bow_fire_4"), when: 420, how: "pierce", miss: true },
  bolt: { shot: w("crossbow_fire_2"), when: 760, how: "pierce", miss: true },
  bullet: { gun: ["fights/gun-1.ogg", "fights/gun-2.ogg", "fights/gun-3.ogg"], when: 0, how: "bullet" },
  cannonball: { gun: ["fights/cannon.ogg"], when: 0, how: "bullet" },
  stone: { shot: w("polearm_swing_2"), when: 770, how: "blunt", miss: true },      // a sling: its whirl (the pack has none)
  thrown: { shot: THROWN, when: 620, how: "pierce", miss: true },
  bomb: { shot: w("ranged_miss_3"), when: 1250 },
  flask: { shot: w("ranged_miss_3"), when: 1250 },
};
// a whip has the plain slash for its picture, and its own crack
const WHIP = /\b(whip|lash)\b/, WHIP_SOUNDS = w("whip_swing_1", "melee_swing_4");
const MISFIRE = w("weapon_misfire_2", "gun_misfire_1");      // a cap's snap and a clang
const MISS = w("ranged_miss_2");                             // an arrow, bolt, stone or knife that goes by: a thump behind

// ---------------------------------------------------------------- how it lands
// on: what is worn where the blow struck (landsOn), "wood" for a vehicle, "flesh" for nothing
const h = (...names) => names.map((n) => `hit/${n}.ogg`);
const FLESH = { slash: h("hit_slash_1", "hit_flesh_2"), pierce: h("hit_pierce_1", "hit_flesh_2"), blunt: h("hit_blunt_1", "hit_flesh_2"), bullet: h("hit_bullet_1"),
  bite: w("trait_bite_1"), claw: w("trait_claw_1") };
const ARMOUR = { plate: h("hit_plate_3", "hit_plate_4"), mail: h("hit_mail_1"), leather: h("hit_leather_1"), wood: h("damage_soaked_armour_2") };
const SOAKED = { plate: h("damage_soaked_armour_1"), mail: h("damage_soaked_armour_1"), leather: h("damage_soaked_1"), flesh: h("damage_soaked_1"), wood: h("damage_soaked_armour_2") };
const CRIT = h("crit_normal_1", "crit_normal_2", "crit_normal_3", "crit_normal_4"), CRIT_AFTER = 80;   // the crack, just after the blow lands
const BLAST = ["magic/cast_damage_2.ogg", "magic/cast_damage_4.ogg"];   // heard as explosions; a bomb has no sound of its own in the pack
// The armour a blow meets, from the system's layers at the location struck (actor.system.status.armour[loc].layers): the
// hardest worn there, as the system's own sounds rank them. A layer with no type (a creature's hide) counts as leather, a
// vehicle is wood. Asked before the blow is applied, which may damage the armour.
const RANK = { plate: 3, gromril: 3, othermetal: 3, mail: 2 };
export function landsOn(actor, loc = "body") {
  if (actor?.type === "vehicle") return "wood";
  const layers = (actor?.status?.armour ?? actor?.system?.status?.armour)?.[loc]?.layers;
  let best = 0;
  for (const l of Array.isArray(layers) ? layers : []) if (Number(l?.value) > 0) best = Math.max(best, RANK[String(l.armourType ?? "").toLowerCase()] ?? 1);
  return ["flesh", "leather", "mail", "plate"][best];
}

// ---------------------------------------------------------------- a defence, by what the defender holds
const o = (...names) => names.map((n) => `opposed/${n}.ogg`);
const GUARD = { shield: ["block", o("block_shield_2", "block_shield_3", "block_shield_4")], wood: ["parry", o("parry_wood_1", "parry_3")], unarmed: ["parry", o("parry_unarmed_2")],
  metal: ["parry", o("parry_metal_1", "parry_metal_4", "parry_2")] };
const DODGE = o("dodge_1", "dodge_2", "dodge_3", "dodge_4");
const WOODEN = new Set(["staff", "club", "greatclub", "spear", "halberd", "glaive"]), BARE = new Set(["fist", "bite", "claws", "creatureFist", "pincer"]);
// guard: { name, anim } of what they defended with (a weapon, a trait, or a Melee skill by its name)
export function guardOf(guard) {
  const name = plain(guard?.name ?? "");
  if (/\b(brawling|unarmed)\b/.test(name) || WHIP.test(name)) return "unarmed";
  if (/\bpolearm\b/.test(name)) return "wood";
  return guard?.anim === "shield" ? "shield" : WOODEN.has(guard?.anim) ? "wood" : BARE.has(guard?.anim) ? "unarmed" : "metal";
}

// ---------------------------------------------------------------- spells, prayers, miscasts
// By the table's key for a lore (effects.js loreKey). The pack has a sound for ten of them. Not used: Nurgle's (the model hears
// a boat's engine) and daemonology's (a voice speaking); a gurgling belly and a groan stand in. The rest take the plain cast.
const m = (n) => [`magic/${n}.ogg`];
export const LORE_SOUNDS = {
  fire: m("cast_fire_1"), heavens: m("cast_heavens_1"), beasts: m("cast_beasts_1"), shadow: m("cast_shadow_1"), witchcraft: m("cast_witchcraft_1"), necromancy: m("cast_necromancy_1"),
  tzeentch: m("cast_tzeentch_1"), slaanesh: m("cast_slaanesh_1"), nurgle: m("cast_greatMaw_2"), "great maw": m("cast_greatMaw_2"), "big waaagh": m("cast_big_waaagh_1"),
  "little waaagh": m("cast_little_waaagh_1"), death: m("cast_shadow_1"), daemonology: m("cast_shadow_1"), undivided: m("cast_shadow_1"), dark: m("cast_shadow_1"),
};
const CAST = ["magic/cast_generic_2.ogg", "magic/cast_arcane_1.ogg"];
// a minor one's own files are a whisper and near silence, a major one's is speech: an explosion's two sizes stand in
const MISCAST = { minor: m("cast_damage_4"), major: m("cast_damage_2"), catastrophic: m("miscast_catastrophic_1") };
const PRAYED = { blessing: ["prayer/pray_blessing_1.ogg"], miracle: ["prayer/pray_miracle_1.ogg"] }, WRATH = ["prayer/pray_wrath_1.ogg"];

// ---------------------------------------------------------------- into the plan
const pickBy = (random) => (list) => list[Math.min(list.length - 1, Math.floor(random() * list.length))];
const piece = (kind, sound, at, ms = 0) => ({ part: "sound", kind, sound, at, ...(ms > 0 ? { delay: Math.round(ms) } : {}) });

// An attack's plan (effects.js planFor) with its sounds. info: the settled facts (fight-settle.js settledInfo: also landed on
// what (struckOn), the defender's item (guard), misfire); hand: pickAttack of the attack's item; guard: pickAttack of the defender's.
// Nothing for a net, a lasso or a breath, which have no picture of their own either: silence, as the brief has it.
// The swing's sound stands first, timed to the picture; how it ends stands after the picture that carries a wait, so it
// comes as the impact does, whatever the length of the swing.
// One of an attack at several (info.area, #178) gets how it ended alone: the shot or the swing sounds once (addBlowSound).
export function addFightSounds(plan, info, { hand = null, guard = null, random = Math.random } = {}) {
  const seen = (r) => !!info?.[r]?.tokenId && !info[r].hidden;
  if ((!plan?.length && !info?.area) || !info?.item || hand?.none || !seen("attacker") || !seen("defender")) return plan ?? [];
  const pick = pickBy(random), a = ANIM_SOUNDS[hand?.anim] ?? {}, hit = info.winner === "attacker", first = [], after = [];
  const crit = (on) => (info.crits ?? []).some((c) => c?.on === on);
  const { kind, list } = leaves(info.item, a);
  if (info.misfire) first.push(hand?.explode ? piece("blast", pick(BLAST), "attacker") : piece("misfire", pick(MISFIRE), "attacker"));
  else if (list) { const s = pick(list); first.push(piece(kind, s, "attacker", a.when - FILES[s].at)); }
  if (hand?.explode && !info.misfire) after.push(piece("blast", pick(BLAST), plan.find((p) => p.part === "explosion")?.at ?? "defender"));
  else if (hit) {
    const on = info.struckOn || "flesh", took = Number(info.wounds) > 0 || crit("defender") || on === "wood";
    after.push(piece(took ? "hit" : "soaked", pick(took ? ARMOUR[on] ?? FLESH[a.how] ?? FLESH.blunt : SOAKED[on] ?? SOAKED.flesh), "defender"));
  } else if (info.defence === "melee") { const [k, sounds] = GUARD[guardOf({ name: info.guard?.name, anim: guard?.anim })]; after.push(piece(k, pick(sounds), "defender")); }
  else if (info.defence === "dodge") after.push(piece("dodge", pick(DODGE), "defender"));
  else if (a.miss && !info.misfire) after.push(piece("miss", pick(MISS), "defender"));
  for (const r of ["defender", "attacker"]) if (crit(r) && (r === "attacker" || hit)) after.push(piece("crit", pick(CRIT), r, CRIT_AFTER));
  const i = plan.findIndex((p) => p.wait);
  return i < 0 ? [...(info.area && info.misfire ? first : []), ...after, ...plan] : [...first, ...plan.slice(0, i + 1), ...after, ...plan.slice(i + 1)];
}

// what an attack sounds like as it leaves the hand
const leaves = (item, a) => { const kind = a.gun ? "gun" : a.shot ? "shot" : "swing"; return { kind, list: WHIP.test(plain(item.name)) ? WHIP_SOUNDS : a[kind] }; };
// A weapon's blow at several (effects.js onBlow: a Spread gun's shot, a Whirlwind of Death), its shot or swing once, as it goes out
export function addBlowSound(plan, weapon, { hand = null, random = Math.random } = {}) {
  const { kind, list } = weapon && !hand?.none ? leaves(weapon, ANIM_SOUNDS[hand?.anim] ?? {}) : {};
  return plan?.length && list ? [piece(kind, pickBy(random)(list), "from"), ...plan] : plan ?? [];
}

// A spell's or prayer's plan (effects.js planMagic) with its sounds. f: magicFacts as the table has it now, with lore the
// table's key and miracle; T: effects-data.js TIMING, for a miscast and a Wrath that come after the cast or the light.
export function addMagicSounds(plan, f, T = {}, random = Math.random) {
  if (!plan?.length || !f?.caster?.tokenId || f.caster.hidden) return plan ?? [];
  const pick = pickBy(random), out = [];
  if (f.kind === "cast" && f.cast) out.push(piece("cast", pick(LORE_SOUNDS[f.lore] ?? CAST), "caster"));
  if (f.kind !== "prayer" && MISCAST[f.miscast]) out.push(piece(f.miscast === "minor" ? "mishap" : "miscast", pick(MISCAST[f.miscast]), "caster", f.cast ? T.miscast : 0));
  if (f.kind === "prayer" && f.prayed) out.push(piece("prayer", pick(PRAYED[f.miracle ? "miracle" : "blessing"]), "caster"));
  if (f.kind === "prayer" && f.wrath) out.push(piece("wrath", pick(WRATH), "caster", f.prayed ? T.wrath : 0));
  return [...out, ...plan];
}
// every file the tables name (the node test: each is in FILES, and nothing in FILES is left over)
export const named = () => [...new Set([ANIM_SOUNDS, WHIP_SOUNDS, MISFIRE, MISS, FLESH, ARMOUR, SOAKED, CRIT, BLAST, GUARD, DODGE, LORE_SOUNDS, CAST, MISCAST, PRAYED, WRATH]
  .flatMap((t) => JSON.stringify(t).match(/[\w-]+\/[\w-]+\.ogg/g)))];

// ---------------------------------------------------------------- playing one (Foundry)
// A Sound of its own on the Environment channel, so each player's Environment slider rules it. Not Sequencer's own .sound():
// with no place on the map that one always plays on the Interface slider, whatever channel it is given (Sequencer 4.3.0
// makes its Sound with game.audio.interface).
export async function loadSound(sound) {
  const src = srcOf(sound), Sound = globalThis.foundry?.audio?.Sound, context = globalThis.game?.audio?.environment;
  if (!src) throw new Error(`no sound "${sound}"`);
  if (!Sound || !context) throw new Error("no sound in this window");
  const s = new Sound(src, { context });
  await s.load();
  if (!s.loaded || s.failed) throw new Error("not on this PC");
  return s;
}
export const startSound = (s, p) => s.play({ volume: levelOf(p.sound, p.kind), offset: (FILES[p.sound].skip ?? 0) / 1000 });
