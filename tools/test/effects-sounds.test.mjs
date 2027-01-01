// The sounds of a fight, a spell and a prayer (spec #174, Build 2; brief project-files/briefs/background-sounds.md):
// effects-sounds.js's tables and what effects.js does with them. That Foundry finds and decodes each file is the PC step's.
//   node --test tools/test/effects-sounds.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as F from "../../dm-kit/voice/foundry-module/malus-narrator/effects-sounds.js";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/effects.js";
import * as D from "../../dm-kit/voice/foundry-module/malus-narrator/effects-data.js";

const weapon = (name, group = "", ranged = false) => ({ name, type: "weapon", group, ranged });
const trait = (name) => ({ name, type: "trait", group: "", ranged: false });
const SWORD = weapon("Hand Weapon", "basic");
const info = (o = {}) => ({ handlerId: "h1", sceneId: "s1", attacker: { tokenId: "A", hidden: false }, defender: { tokenId: "B", hidden: false },
  item: SWORD, winner: "attacker", defence: "melee", wounds: 3, crits: [], fumble: false, down: false, landed: null, struckOn: "", guard: SWORD, misfire: false, ...o });
// as effects.js play() makes it
const planOf = (i, random = () => 0) => F.addFightSounds(E.planFor(i), i, { hand: i.item ? E.pickAttack(i.item) : null, guard: i.guard ? E.pickAttack({ ...i.guard, ranged: false }) : null, random });
const heard = (plan) => plan.filter((p) => p.part === "sound");
const kinds = (plan) => heard(plan).map((p) => p.kind);
const miss = (o = {}) => info({ winner: "defender", wounds: 0, ...o });

// ---------- the tables ----------
test("tables: every file named is measured, nothing measured is left over, and none comes from the funny folders", () => {
  assert.deepEqual(F.named().sort(), Object.keys(F.FILES).sort());
  for (const [f, x] of Object.entries(F.FILES)) {
    assert.ok(Number.isFinite(x.loud) && x.loud < 0 && x.at >= 0, f);
    assert.match(f, /^(weapon|hit|opposed|magic|prayer|fights)\/[\w-]+\.ogg$/, "never funny, skill, item or combat");
  }
});
test("tables: every picture that is swung or shot has its sound, and every lore of the table is one of its keys", () => {
  assert.deepEqual(Object.keys(F.ANIM_SOUNDS).sort(), Object.keys(D.ANIMS).sort());
  for (const k of Object.keys(F.LORE_SOUNDS)) assert.ok(D.LORES[k], k);
});
test("tables: every file was judged by the listening model, and none is one it heard as speech (Dustin's rule)", () => {
  const judged = new Map(readFileSync(new URL("../../project-files/research/wfrp-sounds-judged.md", import.meta.url), "utf8").split("\n")
    .map((l) => l.split("|").map((x) => x.trim())).filter((c) => /\.ogg$/.test(c[1] ?? "")).map((c) => [c[1], `${c[2]} ${c[3]}`]));
  for (const f of Object.keys(F.FILES)) {
    const says = F.FETCH[f]?.heard ?? judged.get(f);
    assert.ok(says, `${f} was judged`);
    assert.ok(!/Speech (0\.[2-9]|1)/.test(says), `${f}: ${says}`);
  }
});
test("levels: each kind lands at its own loudness, a file too quiet for it stops at 1, and what is not in the table is silent", () => {
  for (const [f, x] of Object.entries(F.FILES)) for (const k of Object.keys(F.WANT)) {
    const l = F.levelOf(f, k);
    assert.ok(l > 0 && l <= 1, `${f} as ${k}`);
    if (l < 1 && l > 0.05) assert.ok(Math.abs(x.loud + 20 * Math.log10(l) - F.WANT[k]) < 1, `${f} as ${k}`);
  }
  assert.equal(F.levelOf("magic/cast_beasts_1.ogg", "cast"), 1);
  assert.equal(F.levelOf("toString", "hit"), 0);
  assert.equal(F.srcOf("../../evil.ogg"), null, "a screen plays only the table's files");
  assert.equal(F.srcOf("hit/hit_mail_1.ogg"), "modules/wfrp4e-sounds/sounds/hit/hit_mail_1.ogg");
  assert.equal(F.srcOf("fights/gun-1.ogg"), "assets/malus-ambient/fights/gun-1.ogg");
});
test("the free files are fetched with the beds' (tools/fetch-sounds.mjs), each with its link, sha256, page, author and licence, and are credited", () => {
  const credits = readFileSync(new URL("../../foundry-assets/malus-ambient/CREDITS.md", import.meta.url), "utf8");
  for (const [f, x] of Object.entries(F.FETCH)) {
    assert.ok(F.FILES[f] && /^https:\/\/opengameart\.org\//.test(x.url) && /^[0-9a-f]{64}$/.test(x.sha256) && x.page && x.author && x.licence === "CC0", f);
    assert.ok(credits.includes(f) && credits.includes(x.page), `${f} is credited`);
  }
});

// ---------- a blow ----------
test("a hit: the swing first, timed to its picture, then what it landed on as the impact comes", () => {
  const p = planOf(info());
  assert.deepEqual(p.map((x) => x.kind ?? x.part), ["swing", "swing", "hit", "impact", "blood"], "the sound stands right after the swing that is waited for");
  const [swing, hit] = heard(p);
  assert.deepEqual([swing.at, hit.at], ["attacker", "defender"]);
  assert.equal(swing.delay + F.FILES[swing.sound].at, F.ANIM_SOUNDS.sword.when, "its loudest moment is when the blade cuts the air");
  assert.equal(hit.delay, undefined);
  assert.match(hit.sound, /^hit\/hit_slash/);
  assert.match(heard(planOf(info({ item: weapon("Mace") })))[1].sound, /^hit\/hit_blunt/);
  assert.match(heard(planOf(info({ item: weapon("Rapier", "fencing") })))[1].sound, /^hit\/hit_pierce/);
  assert.match(heard(planOf(info({ item: trait("Bite") })))[1].sound, /trait_bite/);
  for (const on of ["plate", "mail", "leather"]) assert.match(heard(planOf(info({ struckOn: on })))[1].sound, new RegExp(`^hit/hit_${on}`));
});
test("a hit that takes no Wounds is soaked, by the armour; a vehicle is wood", () => {
  assert.deepEqual(kinds(planOf(info({ wounds: 0 }))), ["swing", "soaked"]);
  assert.match(heard(planOf(info({ wounds: 0, struckOn: "mail" })))[1].sound, /damage_soaked_armour_1/);
  assert.match(heard(planOf(info({ wounds: 0, struckOn: "leather" })))[1].sound, /damage_soaked_1/);
  const wood = heard(planOf(info({ wounds: 0, struckOn: "wood", guard: null, defence: "" })))[1];
  assert.deepEqual([wood.kind, wood.sound], ["hit", "hit/damage_soaked_armour_2.ogg"]);
});
test("a Critical Wound cracks just after the blow, on whoever took it", () => {
  const p = heard(planOf(info({ crits: [{ on: "defender" }], struckOn: "plate" })));
  assert.deepEqual(p.map((x) => [x.kind, x.at]), [["swing", "attacker"], ["hit", "defender"], ["crit", "defender"]]);
  assert.ok(p[2].delay > 0 && p[2].delay < 200);
  assert.deepEqual(heard(planOf(miss({ crits: [{ on: "attacker" }] }))).map((x) => [x.kind, x.at]), [["swing", "attacker"], ["parry", "defender"], ["crit", "attacker"]]);
});
test("a parry sounds by what the defender holds, a shield blocks, a dodge whooshes, and a plain miss is the swing alone", () => {
  const by = (guard) => heard(planOf(miss({ guard })))[1];
  assert.match(by(SWORD).sound, /parry_metal/);
  assert.equal(by(weapon("Shield (Medium)", "parry")).kind, "block");
  assert.match(by(weapon("Quarterstaff", "polearm")).sound, /parry_wood/);
  assert.match(by(weapon("Melee (Polearm)")).sound, /parry_wood/, "a Melee skill by its name");
  assert.match(by(weapon("Melee (Brawling)")).sound, /parry_unarmed/);
  assert.match(by(trait("Claws")).sound, /parry_unarmed/);
  assert.match(by(trait("Weapon")).sound, /parry_metal/, "a creature's Weapon trait is a weapon");
  assert.match(by(null).sound, /parry_metal/);
  assert.deepEqual(kinds(planOf(miss({ defence: "dodge" }))), ["swing", "dodge"]);
  assert.deepEqual(kinds(planOf(miss({ defence: "" }))), ["swing"]);
});
test("shots: a bow, a crossbow, a sling, a gun and a cannon each their own; a miss thumps behind; a misfire is no shot", () => {
  const bow = weapon("Longbow", "bow", true), gun = weapon("Pistol", "blackpowder", true);
  assert.deepEqual(kinds(planOf(miss({ item: bow, defence: "" }))), ["shot", "miss"]);
  assert.match(heard(planOf(info({ item: bow })))[0].sound, /bow_fire/);
  assert.match(heard(planOf(info({ item: weapon("Crossbow", "crossbow", true) })))[0].sound, /crossbow_fire/);
  const g = heard(planOf(info({ item: gun })));
  assert.deepEqual([g[0].kind, g[0].delay, g[1].sound], ["gun", undefined, "hit/hit_bullet_1.ogg"], "with the flash, at once");
  assert.match(g[0].sound, /^fights\/gun-/);
  assert.equal(heard(planOf(info({ item: weapon("Cannon", "engineering", true) })))[0].sound, "fights/cannon.ogg");
  assert.deepEqual(kinds(planOf(miss({ item: gun, defence: "" }))), ["gun"], "a ball that misses: the shot alone");
  assert.deepEqual(kinds(planOf(miss({ item: gun, defence: "", misfire: true, crits: [{ on: "attacker" }] }))), ["misfire", "crit"]);
  assert.match(heard(planOf(info({ item: weapon("Sling", "sling", true) })))[0].sound, /polearm_swing_2/);
});
test("a bomb goes off where it lands, hit or miss; one that misfires, in the hand", () => {
  const bomb = weapon("Bomb", "explosives", true);
  assert.deepEqual(heard(planOf(info({ item: bomb }))).map((x) => [x.kind, x.at]), [["shot", "attacker"], ["blast", "defender"]]);
  const wide = planOf(miss({ item: bomb, defence: "", landed: { x: 5, y: 6 } }));
  assert.deepEqual(heard(wide)[1].at, { point: { x: 5, y: 6 } });
  assert.deepEqual(heard(planOf(miss({ item: bomb, defence: "" })))[1].at, { near: "defender" });
  assert.deepEqual(heard(planOf(miss({ item: bomb, defence: "", misfire: true }))).map((x) => [x.kind, x.at]), [["blast", "attacker"]]);
});
test("a whip cracks; a net, a breath and harm that is no attack are silent", () => {
  assert.match(heard(planOf(info({ item: weapon("Whip", "entangling") })))[0].sound, /whip_swing/);
  assert.deepEqual(heard(planOf(info({ item: weapon("Net", "entangling", true) }))), []);
  assert.deepEqual(heard(planOf(info({ item: trait("Breath") }))), []);
  assert.deepEqual(heard(planOf(info({ item: null, guard: null }))), []);
});
test("nothing sounds for a hidden token: a hidden attacker's blow has none, though the impact still shows", () => {
  const p = planOf(info({ attacker: { tokenId: "A", hidden: true } }));
  assert.ok(p.length && !heard(p).length);
  assert.deepEqual(planOf(info({ defender: { tokenId: "B", hidden: true } })), []);
  assert.deepEqual(heard(planOf(info({ attacker: { tokenId: null } }))), []);
});
test("variants: the seed picks one, and every number a seed can give picks a file of the table", () => {
  const all = new Set();
  for (let i = 0; i < 40; i++) all.add(heard(planOf(info(), E.seeded(i + 1)))[0].sound);
  assert.deepEqual([...all].sort(), [...F.ANIM_SOUNDS.sword.swing].sort());
  assert.deepEqual(planOf(info(), E.seeded(7)), planOf(info(), E.seeded(7)));
  assert.ok(F.FILES[heard(planOf(info(), () => 0.9999999))[0].sound]);
});
test("landsOn: the hardest armour worn at the spot; a hide with no type counts as leather, a broken piece as nothing", () => {
  const on = (layers, loc = "head") => F.landsOn({ type: "npc", status: { armour: { [loc]: { layers } } } }, loc);
  assert.equal(F.landsOn(undefined), "flesh");
  assert.equal(on([]), "flesh");
  assert.equal(on([{ value: 1, armourType: "softLeather" }, { value: 2, armourType: "mail" }]), "mail");
  assert.equal(on([{ value: 2, armourType: "plate" }, { value: 2, armourType: "mail" }]), "plate");
  assert.equal(on([{ value: 0, armourType: "plate" }, { value: 1 }]), "leather");
  assert.equal(F.landsOn({ type: "npc", system: { status: { armour: { body: { layers: [{ value: 1, armourType: "mail" }] } } } } }), "mail", "a blow with no location: the body");
  assert.equal(F.landsOn({ type: "vehicle" }, "body"), "wood");
});

// ---------- spells and prayers ----------
const spell = (o = {}) => ({ kind: "cast", cast: true, miscast: "", prayed: false, wrath: false, lore: "fire", caster: { tokenId: "A", hidden: false }, targets: [{ tokenId: "B", hidden: false }], ...o });
const magic = (f) => heard(F.addMagicSounds(E.planMagic(f), f, D.TIMING, () => 0));
test("a spell has its lore's sound, a lore the pack has none for the plain one, a miscast its own by size", () => {
  assert.deepEqual(magic(spell()), [{ part: "sound", kind: "cast", sound: "magic/cast_fire_1.ogg", at: "caster" }]);
  assert.equal(magic(spell({ lore: "metal" }))[0].sound, "magic/cast_generic_2.ogg");
  assert.deepEqual(magic(spell({ miscast: "minor" })).map((p) => [p.kind, p.delay]), [["cast", undefined], ["mishap", D.TIMING.miscast]]);
  assert.deepEqual(magic(spell({ cast: false, miscast: "major" })).map((p) => [p.sound, p.delay]), [["magic/cast_damage_2.ogg", undefined]]);
  assert.deepEqual(magic(spell({ kind: "channel", cast: false, miscast: "catastrophic" })).map((p) => p.sound), ["magic/miscast_catastrophic_1.ogg"]);
  assert.deepEqual(magic(spell({ cast: false })), [], "a cast that fails is silent");
  assert.deepEqual(magic(spell({ caster: { tokenId: "A", hidden: true } })), []);
});
test("a blessing and a miracle have their choirs, the Wrath of the Gods its thunder, after the light when there is one", () => {
  const pray = (o) => spell({ kind: "prayer", cast: false, lore: null, god: "sigmar", prayed: true, ...o });
  assert.equal(magic(pray())[0].sound, "prayer/pray_blessing_1.ogg");
  assert.equal(magic(pray({ miracle: true }))[0].sound, "prayer/pray_miracle_1.ogg");
  assert.deepEqual(magic(pray({ wrath: true })).map((p) => [p.kind, p.delay]), [["prayer", undefined], ["wrath", D.TIMING.wrath]]);
  assert.deepEqual(magic(pray({ prayed: false, wrath: true })).map((p) => [p.kind, p.delay]), [["wrath", undefined]]);
  assert.deepEqual(magic(pray({ prayed: false })), []);
});

// ---------- in the windows ----------
class Seq {
  static last = null;
  constructor() { this.sections = []; Seq.last = this; }
  #fx(kind) { const s = { kind }; this.sections.push(s); const p = new Proxy({}, { get: () => () => p }); return p; }
  effect() { return this.#fx("effect"); }
  canvasPan() { return this.#fx("canvasPan"); }
  thenDo(run) { this.sections.push({ kind: "thenDo", run }); return this; }
  play() { for (const s of this.sections) s.run?.(); return Promise.resolve(); }
}
const tok = (id, x, more = {}) => ({ id, center: { x, y: 100 }, w: 100, h: 100, ...more });
function foundry({ settings = {}, locked = false, seesAttacker = true, flags = {}, gone = [], name = "Gamemaster" } = {}) {
  const S = { fightEffects: true, effectsMine: true, effectsShake: true, fightSounds: true, fightSoundsMine: true, ...settings }, sent = [], started = [];
  const me = { id: "gm", name, isGM: true, active: true, flags: {}, async setFlag(m, k, v) { (this.flags[m] ??= {})[k] = v; } };
  const all = [me, { id: "p1", name: "Player", isGM: false, active: true, flags: { "malus-narrator": { effects: flags } } }];
  const docs = new Map([["A", { id: "A", object: tok("A", 100, { isVisible: seesAttacker }) }], ["B", { id: "B", object: tok("B", 200, { isVisible: true }) }]]);
  const environment = { name: "environment" };
  globalThis.game = { user: me, users: Object.assign([...all], { get: (id) => all.find((u) => u.id === id), activeGM: me }), modules: new Map([["sequencer", { active: true }]]),
    settings: { get: (m, k) => S[k] }, socket: { on() {}, emit: (c, m) => sent.push(m) }, audio: { locked, environment } };
  globalThis.canvas = { scene: { id: "s1", tokens: { get: (id) => docs.get(id) } } };
  globalThis.Sequence = Seq;
  globalThis.foundry = { audio: { Sound: class {
    constructor(src, { context }) { this.src = src; this.context = context; }
    async load() { this.failed = gone.some((g) => this.src.endsWith(g)); this.loaded = !this.failed; return this; }
    async play(o) { started.push({ src: this.src, channel: this.context.name, ...o }); return this; }
  } } };
  return { sent, started, me, S };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const gunshot = info({ item: weapon("Pistol", "blackpowder", true), defence: "", guard: null });

test("play: the sounds go to every screen with the pictures, and this one plays them on the Environment channel", async () => {
  const f = foundry();
  const r = E.play(gunshot, { t0: 0 });
  const msg = f.sent[0].effectsShow;
  assert.deepEqual(msg.sounds, ["gm", "p1"]);
  assert.deepEqual(heard(msg.plan).map((p) => p.kind), ["gun", "hit"]);
  assert.deepEqual(r.plan, msg.plan, "kept for the PC test");
  await wait(20);
  assert.deepEqual(f.started.map((s) => s.channel), ["environment", "environment"]);
  assert.match(f.started[0].src, /^assets\/malus-ambient\/fights\/gun-/);
  const hit = heard(msg.plan)[1];
  assert.deepEqual([f.started[1].volume, f.started[1].offset], [F.levelOf(hit.sound, "hit"), F.FILES[hit.sound].skip / 1000]);
  assert.deepEqual(globalThis.MalusEffects?.shown ?? [], []);
});
test("play: a player with the switch off is not among those who hear; the world's switch off silences all, and the plan still names the files", async () => {
  const f = foundry({ flags: { off: false, noShake: false, noSound: true } });
  E.play(gunshot, { t0: 0 });
  assert.deepEqual([f.sent[0].effectsShow.users, f.sent[0].effectsShow.sounds], [["gm", "p1"], ["gm"]]);
  const off = foundry({ settings: { fightSounds: false } });
  const r = E.play(gunshot, { t0: 0 });
  assert.deepEqual(off.sent[0].effectsShow.sounds, []);
  assert.equal(heard(r.plan).length, 2);
  await wait(20);
  assert.equal(off.started.length, 0);
  assert.ok(Seq.last.sections.length, "the pictures still play");
});
test("this window is silent when its own switch is off, while the browser holds sound back, and in the hidden login; the pictures play", async () => {
  for (const o of [{ settings: { fightSoundsMine: false } }, { locked: true }, { name: "Claude" }]) {
    const f = foundry(o);
    assert.equal(E.play(gunshot, { t0: 0 }).here, "played", JSON.stringify(o));
    await wait(10);
    assert.equal(f.started.length, 0, JSON.stringify(o));
    assert.ok(Seq.last.sections.some((s) => s.kind === "effect") && !Seq.last.sections.some((s) => s.kind === "thenDo"));
  }
});
test("a Gamemaster window whose player's window is in leaves the sounds to that one, but plays what only the GMs hear", async () => {
  const f = foundry();
  f.me.character = { name: "Somebody", getFlag: () => null, testUserPermission: (u) => u.id === "p1" };
  E.play(gunshot, { t0: 0 });
  await wait(20);
  assert.equal(f.started.length, 0);
  E.showHere({ ...f.sent[0].effectsShow, users: ["gm"], sounds: ["gm"] });
  await wait(20);
  assert.equal(f.started.length, 2);
});
test("a token this screen cannot see makes no sound here; the one it sees does", async () => {
  const f = foundry({ seesAttacker: false });
  E.play(gunshot, { t0: 0 });
  await wait(20);
  assert.equal(f.started.length, 1);
  assert.match(f.started[0].src, /hit_bullet/);
});
test("a file that is not on the PC is silence, never an error, and the rest still plays", async () => {
  const f = foundry({ gone: ["gun-1.ogg", "gun-2.ogg", "gun-3.ogg"] });
  assert.equal(E.play(gunshot, { t0: 0 }).error, undefined);
  await wait(20);
  assert.equal(f.started.length, 1);
  const all = await E.decodeSounds();
  assert.equal(all.length, Object.keys(F.FILES).length);
  assert.deepEqual(all.filter((x) => !x.ok).map((x) => x.sound), ["fights/gun-1.ogg", "fights/gun-2.ogg", "fights/gun-3.ogg"]);
});
test("writeSwitches: this login's sound switch goes on its user's flag", async () => {
  const f = foundry({ settings: { fightSoundsMine: false } });
  assert.equal(await E.writeSwitches(), true);
  assert.deepEqual(f.me.flags["malus-narrator"].effects, { off: false, noShake: false, noSound: true });
  assert.equal(await E.writeSwitches(), false, "written once");
});

// ---------- a weapon's blow at several (#178 Build 2) ----------
const GUN = weapon("Blunderbuss", "blackpowder", true);
test("an attack at several: the shot is heard once, as it goes out, and each one it takes in has its own hit", () => {
  const out = F.addBlowSound([{ part: "flash", at: "from" }], GUN, { hand: E.pickAttack(GUN), random: () => 0 });
  assert.deepEqual(out.map((p) => [p.part, p.kind, p.at]), [["sound", "gun", "from"], ["flash", undefined, "from"]]);
  assert.deepEqual(kinds(F.addBlowSound([{ part: "sweep" }], SWORD, { hand: E.pickAttack(SWORD) })), ["swing"]);
  assert.deepEqual(kinds(F.addBlowSound([{ part: "breath" }], undefined)), [], "a breath has none yet");
  assert.deepEqual(F.addBlowSound([], GUN, { hand: E.pickAttack(GUN) }), [], "nobody to see it, nothing to hear");
  const shot = { item: GUN, defence: "", guard: null, area: true };
  assert.deepEqual(kinds(planOf(info(shot))), ["hit"]);
  assert.deepEqual(kinds(planOf(miss({ ...shot, defence: "dodge" }))), ["dodge"]);
  assert.deepEqual(kinds(planOf(miss({ ...shot, misfire: true }))), ["misfire"]);
});
test("a Spread gun's area goes to every screen with its shot, by this world's sound switch", async () => {
  const f = foundry({});
  const r = E.onBlow({ kind: "spread", sceneId: "s1", from: "A", targets: ["B"], item: "Blunderbuss", weapon: GUN });
  assert.equal(r.here, "played");
  assert.deepEqual(f.sent[0].effectsShow.sounds, f.sent[0].effectsShow.users);
  await wait(20);
  assert.equal(f.started.length, 1);
  assert.match(f.started[0].src, /gun-/);
});
