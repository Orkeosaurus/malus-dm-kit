// Tests for effects you can see, Build 1 (2026-11-23, issue #50, brief project-files/briefs/effects-you-can-see.md):
// malus-narrator/effects.js and effects-data.js, the pure parts: which animation an attack gets (pickAttack), the pieces
// an attack's result plays (planFor), who sees them (audience) and the one Sequencer sequence they become (build, on a
// mock Sequence). Run anywhere with Node 18+:  node --test tools/test/
// The real check is dm-kit/build-test/effects/ in the PC step (Sequencer and JB2A in Foundry).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const E = await import(MOD("effects.js"));
const D = await import(MOD("effects-data.js"));

const weapon = (name, group, ranged = false) => ({ name, type: "weapon", group, ranged });
const trait = (name, ranged = false) => ({ name, type: "trait", group: "", ranged });
const anim = (item) => E.pickAttack(item).anim;

// ---------- which animation ----------
test("pickAttack: every weapon group the system has gets an animation or a stated none", () => {
  // game.wfrp4e.config.weaponGroups in WFRP4e 10.1.2 with the premium modules on (the probe read the live list on
  // 2026-11-23: "catapult" too)
  const melee = ["basic", "cavalry", "fencing", "brawling", "flail", "parry", "polearm", "twohanded"];
  const ranged = ["blackpowder", "bow", "catapult", "crossbow", "entangling", "engineering", "explosives", "sling", "throwing", "vehicle"];
  assert.deepEqual(Object.keys(D.GROUPS).sort(), [...melee, ...ranged].sort());
  const want = { basic: "sword", cavalry: "spear", fencing: "rapier", brawling: "fist", flail: "flail", parry: "dagger",
    polearm: "halberd", twohanded: "greatsword", blackpowder: "bullet", engineering: "bullet", bow: "arrow", crossbow: "bolt",
    explosives: "bomb", sling: "stone", throwing: "thrown", catapult: "stone", entangling: null, vehicle: null };
  for (const g of melee) assert.equal(anim(weapon("Odd Thing", g)), want[g], g);
  for (const g of ranged) assert.equal(anim(weapon("Odd Thing", g, true)), want[g], g);
  assert.equal(E.pickAttack(weapon("Odd Thing", "entangling", true)).none, true, "entangling: a stated none");
  assert.equal(E.pickAttack(weapon("Odd Thing", "vehicle", true)).none, true, "vehicle: a stated none");
});

test("pickAttack: words in the name win over the group, whole words only, the first rule that fits the use", () => {
  assert.equal(anim(weapon("Notched Hand Axe", "basic")), "axe");
  assert.equal(anim(weapon("Elf Bow", "bow", true)), "arrow");
  assert.equal(anim(weapon("Dagger", "basic")), "dagger");
  assert.equal(anim(weapon("Hand Weapon", "basic")), "sword", "no word: the group");
  assert.equal(anim(weapon("Swordbreaker", "parry")), "dagger", "a word inside a word is no match");
  assert.equal(anim(weapon("Zweihänder", "twohanded")), "greatsword", "letters with marks match");
  assert.equal(anim(weapon("Throwing Axe", "throwing", true)), "thrown", "the axe rule, at range: a thrown blade");
  assert.equal(anim(weapon("Throwing Knife", "throwing", true)), "thrown");
  assert.equal(anim(weapon("Crossbow Pistol", "crossbow", true)), "bolt", "crossbow before pistol");
  assert.equal(anim(weapon("Staff Sling", "sling", true)), "stone", "staff has no shot: passed over");
  assert.equal(anim(weapon("Javelins", "throwing", true)), "thrown", "a plural");
  assert.equal(anim(weapon("Whip", "entangling", true)), "slash", "a whip as the plain slash");
  assert.equal(E.pickAttack(weapon("Net", "entangling", true)).none, true);
  assert.equal(anim(weapon("Great Axe", "twohanded")), "greataxe");
  assert.equal(anim(weapon("Cavalry Hammer", "cavalry")), "hammer");
  assert.equal(anim(weapon("Incendiary", "explosives", true)), "flask");
});

test("pickAttack: a gun shoots with flash, smoke and shake; a bomb explodes; a bite lands on the one bitten", () => {
  const gun = E.pickAttack(weapon("Hochland Long Rifle", "blackpowder", true));
  assert.equal(gun.anim, "bullet");
  assert.equal(gun.gun, true);
  assert.equal(gun.shot, true);
  const bomb = E.pickAttack(weapon("Bomb", "explosives", true));
  assert.equal(bomb.explode, true);
  const bite = E.pickAttack(trait("Bite"));
  assert.equal(bite.anim, "bite");
  assert.equal(bite.onTarget, true);
});

test("pickAttack: a trait goes by its own name first, else the plain slash, or the arrow at range", () => {
  assert.equal(anim(trait("Bite")), "bite");
  assert.equal(anim(trait("Claws")), "claws");
  assert.equal(anim(trait("Talons")), "claws");
  assert.equal(anim(trait("Weapon")), "slash");
  assert.equal(anim(trait("Horns")), "slash");
  assert.equal(anim(trait("Ranged", true)), "arrow");
  assert.equal(anim(trait("Ranged (Bow)", true)), "arrow");
  assert.equal(E.pickAttack(trait("Breath", true)).none, true, "a breath: only the impact");
});

test("every database name in effects-data.js is in the free JB2A pack's list", () => {
  const keys = new Set(fs.readFileSync(path.join(ROOT, "project-files/briefs/effects-jb2a-free-keys.txt"), "utf8").split(/\r?\n/).filter(Boolean));
  const lengths = (n) => [...keys].filter((k) => k.startsWith(n + ".") && /^\d+ft$/.test(k.slice(n.length + 1)));
  for (const [k, a] of Object.entries(D.ANIMS)) {
    if (a.shot) assert.ok(lengths(a.file).length >= 3, `${k}: ${a.file} has lengths (.05ft ... .90ft) for Sequencer to pick from`);
    else assert.ok(keys.has(a.file), `${k}: ${a.file}`);
  }
  for (const [k, p] of Object.entries(D.PIECES)) if (p.file) assert.ok(keys.has(p.file), `${k}: ${p.file}`);
  // and every rule names an animation the table has
  for (const r of [...D.NAME_WORDS, ...D.TRAIT_WORDS, ...Object.values(D.GROUPS), D.TRAIT_DEFAULT, D.WEAPON_DEFAULT])
    for (const use of ["melee", "ranged"]) if (r[use]) assert.ok(D.ANIMS[r[use]], `${JSON.stringify(r)} ${use}`);
  assert.ok(D.databaseNames().length >= 40);
});

// ---------- what an attack's result plays ----------
// the hook's info (fight.js settledInfo), a melee sword hit on a visible pair by default
const info = (o = {}) => ({ handlerId: "h1", sceneId: "s1", attacker: { tokenId: "A", hidden: false }, defender: { tokenId: "B", hidden: false },
  item: weapon("Hand Weapon", "basic"), winner: "attacker", defence: "dodge", wounds: 0, crits: [], fumble: false, down: false, ...o });
const parts = (plan) => plan.map((p) => p.part);
const one = (plan, part) => plan.filter((p) => p.part === part);

test("planFor: a melee hit is a swing and an impact; with Wounds lost a splash turned away from the attacker", () => {
  const p = E.planFor(info());
  assert.deepEqual(parts(p), ["swing", "impact"], "no Wounds: no blood");
  assert.equal(p[0].file, D.ANIMS.sword.file);
  assert.deepEqual([p[0].from, p[0].to, p[0].missed], ["attacker", "defender", false]);
  assert.equal(p[0].wait, D.TIMING.swing, "the impact starts as the swing lands");
  assert.equal(p[1].at, "defender");
  const w = E.planFor(info({ wounds: 4 }));
  assert.deepEqual(parts(w), ["swing", "impact", "blood"]);
  assert.equal(one(w, "blood")[0].file, D.PIECES.blood.file);
  assert.equal(one(w, "blood")[0].away, "attacker");
});

test("planFor: a miss is a missed swing and nothing lands; a parry adds a spark at the defender", () => {
  const m = E.planFor(info({ winner: "defender", defence: "dodge" }));
  assert.deepEqual(parts(m), ["swing"]);
  assert.equal(m[0].missed, true);
  const unopposed = E.planFor(info({ winner: "defender", defence: "" }));
  assert.deepEqual(parts(unopposed), ["swing"]);
  const parry = E.planFor(info({ winner: "defender", defence: "melee" }));
  assert.deepEqual(parts(parry), ["swing", "spark"]);
  assert.equal(parry[1].at, "defender");
  assert.equal(parry[1].file, D.PIECES.spark.file);
});

test("planFor: a Critical Wound is the large splash and a shake; one on the attacker (the defender's double) at the attacker", () => {
  const c = E.planFor(info({ wounds: 6, crits: [{ on: "defender", death: false }] }));
  assert.deepEqual(parts(c), ["swing", "impact", "crit", "shake"]);
  assert.equal(one(c, "crit")[0].file, D.PIECES.crit.file);
  assert.equal(one(c, "crit")[0].at, "defender");
  assert.deepEqual([one(c, "shake")[0].kind, one(c, "shake")[0].at], ["crit", "defender"]);
  const twice = E.planFor(info({ wounds: 6, crits: [{ on: "defender" }, { on: "defender" }] }));
  assert.equal(one(twice, "crit").length, 1, "two Critical Wounds in one blow: one splash, one shake");
  assert.equal(one(twice, "shake").length, 1);
  const riposte = E.planFor(info({ winner: "defender", defence: "melee", crits: [{ on: "attacker", death: false }] }));
  assert.deepEqual(parts(riposte), ["swing", "spark", "crit", "shake"]);
  assert.equal(one(riposte, "crit")[0].at, "attacker");
  assert.equal(one(riposte, "shake")[0].at, "attacker");
});

test("planFor: shots, blackpowder's flash, smoke and shake, and a bomb's explosion where it lands", () => {
  const bow = E.planFor(info({ item: weapon("Bow", "bow", true), defence: "", wounds: 3 }));
  assert.deepEqual(parts(bow), ["shot", "impact", "blood"]);
  assert.equal(bow[0].file, D.ANIMS.arrow.file);
  assert.equal(bow[0].wait, D.TIMING.shot);
  const wide = E.planFor(info({ item: weapon("Bow", "bow", true), winner: "defender", defence: "" }));
  assert.deepEqual(parts(wide), ["shot"]);
  assert.equal(wide[0].missed, true);
  const gun = E.planFor(info({ item: weapon("Pistol", "blackpowder", true), defence: "", wounds: 2 }));
  assert.deepEqual(parts(gun), ["flash", "smoke", "shake", "shot", "impact", "blood"]);
  assert.deepEqual([one(gun, "flash")[0].at, one(gun, "flash")[0].towards], ["attacker", "defender"]);
  assert.deepEqual([one(gun, "shake")[0].kind, one(gun, "shake")[0].at], ["gun", "attacker"]);
  const gunMiss = E.planFor(info({ item: weapon("Pistol", "blackpowder", true), winner: "defender", defence: "" }));
  assert.deepEqual(parts(gunMiss), ["flash", "smoke", "shake", "shot"], "a missed gunshot still bangs");
  const bomb = E.planFor(info({ item: weapon("Bomb", "explosives", true), defence: "", wounds: 5 }));
  assert.deepEqual(parts(bomb), ["shot", "explosion", "blood"], "the explosion is the impact");
  assert.equal(one(bomb, "explosion")[0].at, "defender");
  const bombMiss = E.planFor(info({ item: weapon("Bomb", "explosives", true), winner: "defender", defence: "" }));
  assert.deepEqual(parts(bombMiss), ["shot", "explosion"]);
  assert.deepEqual(bombMiss[0].to, { near: "defender" }, "a missed bomb lands beside the target ...");
  assert.deepEqual(one(bombMiss, "explosion")[0].at, { near: "defender" }, "... and goes off there");
  const shield = E.planFor(info({ item: weapon("Crossbow", "crossbow", true), winner: "defender", defence: "melee" }));
  assert.deepEqual(parts(shield), ["shot", "spark"], "a shot stopped by a shield sparks on it");
  const net = E.planFor(info({ item: weapon("Net", "entangling", true), defence: "" }));
  assert.deepEqual(parts(net), ["impact"], "entangling: only the impact");
  assert.deepEqual(E.planFor(info({ item: weapon("Net", "entangling", true), winner: "defender", defence: "" })), []);
});

test("planFor: a bite lands on the one bitten; a fumble and a defender put down add nothing", () => {
  const b = E.planFor(info({ item: trait("Bite"), wounds: 2 }));
  assert.deepEqual(parts(b), ["onTarget", "impact", "blood"]);
  assert.equal(b[0].at, "defender");
  assert.equal(b[0].file, D.ANIMS.bite.file);
  const missed = E.planFor(info({ item: trait("Bite"), winner: "defender" }));
  assert.equal(missed[0].missed, true);
  assert.deepEqual(E.planFor(info({ fumble: true, winner: "defender" })), E.planFor(info({ winner: "defender" })));
  assert.deepEqual(E.planFor(info({ wounds: 3, down: true })), E.planFor(info({ wounds: 3 })));
});

test("planFor: harm that is not an attack (a \"> Damage:\" line) is blood when Wounds are lost, nothing else", () => {
  const dmg = (o) => info({ handlerId: null, attacker: null, item: null, defence: "", ...o });
  assert.deepEqual(parts(E.planFor(dmg({ wounds: 3 }))), ["blood"]);
  assert.equal(E.planFor(dmg({ wounds: 3 }))[0].away, undefined, "no attacker to turn it from");
  assert.deepEqual(E.planFor(dmg({ wounds: 0 })), []);
  assert.deepEqual(parts(E.planFor(dmg({ wounds: 9, crits: [{ on: "defender" }] }))), ["crit", "shake"]);
});

test("planFor: nothing is drawn at a hidden token; a hidden defender shows nothing at all", () => {
  const hiddenAtk = { attacker: { tokenId: "A", hidden: true } };
  const melee = E.planFor(info({ ...hiddenAtk, wounds: 4 }));
  assert.deepEqual(parts(melee), ["impact", "blood"], "no swing from the hidden attacker; the visible defender's impact and blood stay");
  assert.equal(one(melee, "blood")[0].away, undefined, "and the blood does not point back at them");
  const arrow = E.planFor(info({ ...hiddenAtk, item: weapon("Longbow", "bow", true), defence: "", wounds: 4 }));
  assert.deepEqual(parts(arrow), ["impact", "blood"], "a hidden archer's arrow is not drawn");
  const gun = E.planFor(info({ ...hiddenAtk, item: weapon("Handgun", "blackpowder", true), defence: "", wounds: 2, crits: [{ on: "defender" }] }));
  assert.deepEqual(parts(gun), ["impact", "crit", "shake"], "no flash, smoke or gun shake at a hidden shooter; the Critical's shake stays");
  assert.equal(one(gun, "shake")[0].kind, "crit");
  const riposte = E.planFor(info({ ...hiddenAtk, winner: "defender", defence: "melee", crits: [{ on: "attacker" }] }));
  assert.deepEqual(parts(riposte), ["spark"], "a hidden attacker's own Critical Wound is not shown");
  const hiddenDef = { defender: { tokenId: "B", hidden: true } };
  assert.deepEqual(E.planFor(info({ ...hiddenDef, wounds: 4, crits: [{ on: "defender" }] })), []);
  assert.deepEqual(E.planFor(info({ ...hiddenDef, item: weapon("Pistol", "blackpowder", true), defence: "" })), []);
  assert.deepEqual(E.planFor(info({ ...hiddenDef, winner: "defender", defence: "melee", crits: [{ on: "attacker" }] })), []);
  assert.deepEqual(E.planFor(info({ defender: null, wounds: 3 })), [], "no token to draw at");
  assert.deepEqual(parts(E.planFor(info({ attacker: null, wounds: 3 }))), ["impact", "blood"], "no attacker's token: only what is at the defender");
});

// ---------- who sees it ----------
test("audience: each player's own two switches, read from the flag their window writes", () => {
  const u = (id, effects) => ({ id, flags: effects ? { "malus-narrator": { effects } } : {} });
  const users = [u("gm"), u("p1", { off: false, noShake: true }), u("p2", { off: true }), u("p3", { off: false, noShake: false })];
  assert.deepEqual(E.audience(users), { effects: ["gm", "p1", "p3"], shake: ["gm", "p3"] }, "no flag yet: both on");
  assert.deepEqual(E.audience(new Map(users.map((x) => [x.id, x])).values()), { effects: ["gm", "p1", "p3"], shake: ["gm", "p3"] }, "a collection's values");
  assert.deepEqual(E.audience([]), { effects: [], shake: [] });
});

// ---------- the one sequence ----------
// a mock of Sequencer's Sequence: records every call on every section
class MockSequence {
  static made = [];
  constructor(opts) { this.opts = opts; this.sections = []; this.played = 0; MockSequence.made.push(this); }
  #section(kind) {
    const s = { kind, calls: [] };
    const proxy = new Proxy({}, { get: (_, name) => (...args) => { s.calls.push([name, args]); return proxy; } });
    this.sections.push(s);
    return proxy;
  }
  effect() { return this.#section("effect"); }
  canvasPan() { return this.#section("canvasPan"); }
  play() { this.played++; return Promise.resolve(); }
}
const tok = (id, x, y, w = 100) => ({ id, center: { x, y }, w, h: w });
const TOKENS = { attacker: tok("A", 100, 100), defender: tok("B", 200, 100) };
const calls = (s, name) => s.calls.filter(([n]) => n === name).map(([, a]) => a);
const made = (plan, o = {}) => {
  MockSequence.made = [];
  const seq = E.build(plan, { Sequence: MockSequence, tokens: TOKENS, users: ["gm", "p1"], shakeUsers: ["gm"], random: () => 0, ...o });
  return { seq, all: MockSequence.made };
};

test("build: one sequence per attack; swings and shots stretch from one token to the other, missed on a miss", () => {
  const { seq, all } = made(E.planFor(info({ winner: "defender", defence: "melee" })));
  assert.equal(all.length, 1, "one Sequence");
  assert.equal(seq, all[0]);
  const [swing, spark] = seq.sections;
  assert.deepEqual(calls(swing, "file"), [[D.ANIMS.sword.file]]);
  assert.deepEqual(calls(swing, "atLocation"), [[TOKENS.attacker]]);
  assert.deepEqual(calls(swing, "stretchTo"), [[TOKENS.defender]]);
  assert.equal(calls(swing, "missed").length, 1);
  assert.deepEqual(calls(swing, "waitUntilFinished"), [[D.TIMING.swing]]);
  assert.deepEqual(calls(swing, "forUsers"), [[["gm", "p1"]]], "only the users who show effects");
  assert.deepEqual(calls(spark, "atLocation"), [[TOKENS.defender]]);
  assert.deepEqual(calls(spark, "scaleToObject"), [[D.PIECES.spark.scale]], "sized by the token it is on");
  const hit = made(E.planFor(info({ wounds: 1 }))).seq;
  assert.equal(calls(hit.sections[0], "missed").length, 0, "a hit is not missed");
});

test("build: walls and darkness hide effects as they hide tokens: never xray, screen space or above the lighting", () => {
  const plans = [info({ wounds: 3 }), info({ item: weapon("Pistol", "blackpowder", true), defence: "", wounds: 2, crits: [{ on: "defender" }] }),
    info({ item: weapon("Bomb", "explosives", true), winner: "defender", defence: "" }), info({ item: trait("Bite"), wounds: 1 })];
  for (const p of plans) {
    for (const s of made(E.planFor(p)).seq.sections) for (const bad of ["xray", "screenSpace", "aboveLighting", "aboveInterface", "locally"])
      assert.equal(calls(s, bad).length, 0, `${bad} on ${JSON.stringify(s.calls[0])}`);
  }
});

test("build: the shake is its own section, only for the users who allow it, and never pans the view to a token", () => {
  const plan = E.planFor(info({ item: weapon("Pistol", "blackpowder", true), defence: "", wounds: 2, crits: [{ on: "defender" }] }));
  const { seq } = made(plan);
  const pans = seq.sections.filter((s) => s.kind === "canvasPan");
  assert.equal(pans.length, 2, "the gunshot's and the Critical's");
  for (const s of pans) {
    assert.deepEqual(calls(s, "forUsers"), [[["gm"]]]);
    assert.equal(calls(s, "atLocation").length, 0, "the view is not moved");
  }
  assert.deepEqual(calls(pans[0], "shake"), [[D.SHAKE.gun]]);
  assert.deepEqual(calls(pans[1], "shake"), [[D.SHAKE.crit]]);
  const none = made(plan, { shakeUsers: [] }).seq;
  assert.equal(none.sections.filter((s) => s.kind === "canvasPan").length, 0, "nobody allows a shake: no shake at all");
  assert.equal(none.sections.length, seq.sections.length - 2);
});

test("build: the blood turns away from the attacker, flash and smoke turn to the target, a missed bomb goes off where it lands", () => {
  const { seq } = made(E.planFor(info({ wounds: 3 })));
  const blood = seq.sections.at(-1);
  assert.deepEqual(calls(blood, "file"), [[D.PIECES.blood.file]]);
  assert.deepEqual(calls(blood, "rotateTowards"), [[{ x: 300, y: 100 }]], "towards a spot behind the defender, away from the attacker");
  const lone = made(E.planFor(info({ handlerId: null, attacker: null, item: null, defence: "", wounds: 3 }))).seq.sections[0];
  assert.equal(calls(lone, "rotateTowards").length, 0);
  assert.equal(calls(lone, "randomRotation").length, 1, "no attacker: any way at all");
  const gun = made(E.planFor(info({ item: weapon("Pistol", "blackpowder", true), defence: "" }))).seq;
  assert.deepEqual(calls(gun.sections[0], "rotateTowards"), [[TOKENS.defender]], "the flash points at the target");
  const bomb = made(E.planFor(info({ item: weapon("Bomb", "explosives", true), winner: "defender", defence: "" }))).seq;
  const [shot, boom] = bomb.sections;
  const spot = calls(shot, "stretchTo")[0][0];
  assert.deepEqual(spot, { x: 300, y: 100 }, "a token's width from the target (the random angle is 0 here)");
  assert.equal(calls(shot, "missed").length, 0, "it lands there on purpose");
  assert.deepEqual(calls(boom, "atLocation"), [[spot]], "and goes off at the same spot");
  assert.deepEqual(calls(boom, "size"), [[Math.round(100 * D.PIECES.explosion.scale)]], "sized by the target's token");
});

test("build: every piece is drawn over the tokens, at the height their art is drawn at (not their document's)", () => {
  // PC step 4 (2026-11-23): the tokens' art was drawn at elevation 1 with 0 in their documents, and the tokens hid the
  // swing and the impact (after a Foundry restart the art was at 0 again)
  const up = (t, mesh, doc = 0) => ({ ...t, mesh: mesh === undefined ? undefined : { elevation: mesh }, document: { elevation: doc } });
  assert.equal(E.drawnHeight({ attacker: up(TOKENS.attacker, 1), defender: up(TOKENS.defender, 1) }), 1, "the mesh's height, not the document's 0");
  assert.equal(E.drawnHeight({ attacker: up(TOKENS.attacker, 1), defender: up(TOKENS.defender, 4, 3) }), 4, "the higher of the two");
  assert.equal(E.drawnHeight({ attacker: null, defender: up(TOKENS.defender, undefined, 2) }), 2, "no mesh: the document");
  assert.equal(E.drawnHeight({ attacker: null, defender: null }), null);
  assert.equal(E.drawnHeight({}), null);
  const tokens = { attacker: up(TOKENS.attacker, 1), defender: up(TOKENS.defender, 1) };
  const { seq } = made(E.planFor(info({ winner: "attacker", wounds: 3, crits: [{ on: "defender" }] })), { tokens });
  const fx = seq.sections.filter((s) => s.kind === "effect"), pans = seq.sections.filter((s) => s.kind === "canvasPan");
  assert.ok(fx.length >= 3 && pans.length === 1);
  for (const s of fx) assert.deepEqual(calls(s, "elevation"), [[1, { absolute: true }]], `${calls(s, "file")[0][0]} at the tokens' height`);
  for (const s of pans) assert.equal(calls(s, "elevation").length, 0, "the shake has no height");
  const { seq: bare } = made(E.planFor(info({ wounds: 3 })), { tokens: { attacker: null, defender: null } });
  assert.equal(bare.sections.length, 0, "no token on the canvas: nothing at all");
});

test("build: a piece whose token is missing on the canvas is left out, never drawn at the corner of the map", () => {
  const { seq } = made(E.planFor(info({ wounds: 3 })), { tokens: { attacker: null, defender: TOKENS.defender } });
  assert.deepEqual(seq.sections.map((s) => calls(s, "file")[0][0]), [D.PIECES.impact.file, D.PIECES.blood.file]);
  assert.equal(calls(seq.sections[1], "rotateTowards").length, 0);
});

// ---------- the running part, on a mock of the few Foundry globals it reads ----------
function fakeFoundry({ on = true, sceneId = "s1", tokens = {}, users } = {}) {
  const hooks = {};
  const settings = { fightEffects: on, effectsMine: true, effectsShake: true };
  const me = { id: "gm", name: "Dustin", isGM: true, active: true, isSelf: true, flags: {}, async setFlag(m, k, v) { (this.flags[m] ??= {})[k] = v; this.sets = (this.sets ?? 0) + 1; } };
  const all = users ?? [me, { id: "p1", name: "Player", isGM: false, active: true, flags: { "malus-narrator": { effects: { off: false, noShake: true } } } }];
  const userList = Object.assign([...all], { get: (id) => all.find((u) => u.id === id), activeGM: me });
  const docs = new Map(Object.entries(tokens));
  globalThis.game = { user: me, users: userList, modules: new Map([["sequencer", { active: true }]]),
    settings: { get: (m, k) => settings[k], register: () => {} }, socket: { on: () => {}, emit: () => {} } };
  globalThis.canvas = { scene: { id: sceneId, tokens: { get: (id) => docs.get(id) } } };
  globalThis.Sequence = MockSequence;
  globalThis.Hooks = { on: (n, f) => ((hooks[n] ??= []).push(f)), callAll: (n, ...a) => (hooks[n] ?? []).forEach((f) => f(...a)) };
  return { settings, me, hooks };
}
const docOf = (t, hidden = false) => ({ id: t.id, hidden, object: t });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("play: one sequence to the users who show effects, the shake to those who allow it; what it played is kept", () => {
  fakeFoundry({ tokens: { A: docOf(TOKENS.attacker), B: docOf(TOKENS.defender) } });
  MockSequence.made = [];
  E.play({ ...info({ wounds: 3, crits: [{ on: "defender" }] }) }, { t0: 0 });
  assert.equal(MockSequence.made.length, 1);
  const seq = MockSequence.made[0];
  assert.equal(seq.played, 1);
  assert.deepEqual(calls(seq.sections[0], "forUsers"), [[["gm", "p1"]]]);
  assert.deepEqual(calls(seq.sections.find((s) => s.kind === "canvasPan"), "forUsers"), [[["gm"]]], "p1 switched the shake off");
});

test("play: nothing with Fight effects off, on another scene, or at a token hidden since the hook was called", () => {
  const f = fakeFoundry({ on: false, tokens: { A: docOf(TOKENS.attacker), B: docOf(TOKENS.defender) } });
  MockSequence.made = [];
  assert.match(E.play(info({ wounds: 3 })).skipped, /off/);
  f.settings.fightEffects = true;
  assert.match(E.play(info({ wounds: 3, sceneId: "elsewhere" })).skipped, /another scene/);
  assert.equal(MockSequence.made.length, 0);
  fakeFoundry({ tokens: { A: docOf(TOKENS.attacker), B: docOf(TOKENS.defender, true) } });
  assert.match(E.play(info({ wounds: 3 })).skipped, /nothing to show/, "the defender's token is hidden now");
  fakeFoundry({ tokens: { A: docOf(TOKENS.attacker, true), B: docOf(TOKENS.defender) } });
  const r = E.play(info({ wounds: 3 }));
  assert.deepEqual(r.plan.map((p) => p.part), ["impact", "blood"], "the attacker's token is hidden now");
  fakeFoundry({ tokens: { B: docOf(TOKENS.defender) } });
  assert.deepEqual(E.play(info({ wounds: 3 })).plan.map((p) => p.part), ["impact", "blood"], "the attacker's token is gone");
  fakeFoundry({ users: [{ id: "gm", isGM: true, active: true, isSelf: true, flags: { "malus-narrator": { effects: { off: true } } } }],
    tokens: { A: docOf(TOKENS.attacker), B: docOf(TOKENS.defender) } });
  assert.match(E.play(info({ wounds: 3 })).skipped, /every user/);
});

test("play: an effect that fails to build or play is kept with its error, for the PC test (the fight never sees it)", async () => {
  fakeFoundry({ tokens: { A: docOf(TOKENS.attacker), B: docOf(TOKENS.defender) } });
  const old = MockSequence.prototype.play;
  MockSequence.prototype.play = function () { this.played++; return Promise.reject(new Error("no such file")); };
  try {
    const r = E.play(info({ wounds: 3 }), { t0: 0 });
    await sleep(0);
    assert.equal(r.error, "no such file");
    MockSequence.prototype.play = function () { throw new Error("Sequencer broke"); };
    assert.equal(E.play(info({ wounds: 3 }), { t0: 0 }).error, "Sequencer broke");
  } finally { MockSequence.prototype.play = old; }
});

test("initEffects: the hook plays after the engine moves on (nothing waits), once per attack; the switches reach the user's flag", async () => {
  const f = fakeFoundry({ tokens: { A: docOf(TOKENS.attacker), B: docOf(TOKENS.defender) } });
  E.initEffects();
  await globalThis.MalusEffects.ask("reset");   // the plays of the tests above
  await sleep(0);
  assert.deepEqual(f.me.flags["malus-narrator"].effects, { off: false, noShake: false }, "written at ready");
  assert.equal(await E.writeSwitches(), false, "and not again while unchanged");
  MockSequence.made = [];
  globalThis.Hooks.callAll("malusFightSettled", info({ wounds: 2 }));
  assert.equal(MockSequence.made.length, 0, "not inside the engine's own call");
  await sleep(5);
  assert.equal(MockSequence.made.length, 1, "one sequence, just after");
  const M = globalThis.MalusEffects;
  assert.equal(M.last.key, "h1");
  assert.deepEqual(M.last.plan.map((p) => p.part), ["swing", "impact", "blood"]);
  assert.ok(M.last.startMs >= 0);
  assert.deepEqual((await M.ask("state")).plays.map((p) => p.key), ["h1"]);
  f.settings.effectsShake = false;
  assert.equal(await E.writeSwitches(), true);
  assert.deepEqual(f.me.flags["malus-narrator"].effects, { off: false, noShake: true });
  assert.ok(M.names().includes(D.PIECES.blood.file));
  for (const k of ["game", "canvas", "Sequence", "Hooks", "MalusEffects"]) delete globalThis[k];
});

test("filesFor: the files a fight's weapons in hand and attack traits will play, for the preloader", () => {
  const w = (name, group, ranged, equipped = true) => ({ name, type: "weapon", system: { weaponGroup: { value: group }, isRanged: ranged, isEquipped: equipped } });
  const actor = { itemTypes: { weapon: [w("Pistol", "blackpowder", true), w("Spear", "polearm", false, false)],
    trait: [{ name: "Bite", type: "trait", system: { rollable: { damage: true } } }, { name: "Night Vision", type: "trait", system: {} }] } };
  const files = E.filesFor([actor]);
  for (const f of [D.ANIMS.bullet.file, D.PIECES.flash.file, D.PIECES.smoke.file, D.ANIMS.bite.file, D.PIECES.impact.file, D.PIECES.blood.file])
    assert.ok(files.includes(f), f);
  assert.ok(!files.includes(D.ANIMS.spear.file), "a weapon not in hand");
});
