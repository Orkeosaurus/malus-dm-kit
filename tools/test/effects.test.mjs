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
const { MISCASTS, SETS } = await import(MOD("spell-looks.js"));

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
const pictures = (plan) => plan.filter((p) => p.part !== "sound");   // the sounds among them: effects-sounds.test.mjs
const parts = (plan) => pictures(plan).map((p) => p.part);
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

test("planFor: a missed throw that scattered (#120) comes down where code landed it, a bomb goes off there", () => {
  const at = { point: { x: 650, y: 450 } };
  const bomb = E.planFor(info({ item: weapon("Bomb", "explosives", true), winner: "defender", defence: "", landed: { x: 650, y: 450 } }));
  assert.deepEqual(parts(bomb), ["shot", "explosion"]);
  assert.deepEqual([bomb[0].to, bomb[0].missed], [at, false], "it lands on that spot on purpose");
  assert.deepEqual(one(bomb, "explosion")[0].at, at, "and its Blast goes off there, not beside the target");
  const axe = E.planFor(info({ item: weapon("Throwing Axe", "throwing", true), winner: "defender", defence: "", landed: { x: 650, y: 450 } }));
  assert.deepEqual([parts(axe), axe[0].to, axe[0].missed], [["shot"], at, false], "a thrown axe too");
  const hiddenAtk = E.planFor(info({ attacker: { tokenId: "A", hidden: true }, item: weapon("Bomb", "explosives", true), winner: "defender", defence: "", landed: { x: 650, y: 450 } }));
  assert.deepEqual(parts(hiddenAtk), ["explosion"], "a hidden thrower's throw is not drawn; where it went off is a spot, not a token");
  const struck = E.planFor(info({ item: weapon("Bomb", "explosives", true), defence: "", wounds: 5, landed: { x: 650, y: 450 } }));
  assert.equal(one(struck, "explosion")[0].at, "defender", "a hit goes off at the one struck, whatever the hook says");
  assert.deepEqual(E.planFor(info({ item: weapon("Bomb", "explosives", true), winner: "defender", defence: "", landed: { x: "?", y: 1 } }))[0].to, { near: "defender" }, "no real spot: beside the target, as before");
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
  assert.deepEqual(E.audience(users), { effects: ["gm", "p1", "p3"], shake: ["gm", "p3"], sounds: ["gm", "p1", "p3"] }, "no flag yet: all on");
  assert.deepEqual(E.audience(new Map(users.map((x) => [x.id, x])).values()), { effects: ["gm", "p1", "p3"], shake: ["gm", "p3"], sounds: ["gm", "p1", "p3"] }, "a collection's values");
  assert.deepEqual(E.audience([]), { effects: [], shake: [], sounds: [] });
  assert.deepEqual(E.audience([{ id: "a", flags: { "malus-narrator": { effects: { noSound: true } } } }, { id: "b", flags: { "malus-narrator": { effects: { off: true, noSound: false } } } }]),
    { effects: ["a"], shake: ["a"], sounds: [] }, "sounds off on their own screen; no effects, so no sounds either (#174)");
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
  thenDo(run) { this.sections.push({ kind: "thenDo", calls: [], run }); return this; }
  play() { this.played++; for (const s of this.sections) s.run?.(); return Promise.resolve(); }
}
const tok = (id, x, y, w = 100) => ({ id, center: { x, y }, w, h: w });
const TOKENS = { attacker: tok("A", 100, 100), defender: tok("B", 200, 100) };
const shownFirst = (seq) => seq.sections.find((s) => s.kind === "effect");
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

test("build: a spot on the map ({point}) is where a scattered bomb lands and goes off, sized by the grid", () => {
  const plan = E.planFor(info({ item: weapon("Bomb", "explosives", true), winner: "defender", defence: "", landed: { x: 650, y: 450 } }));
  const [shot, boom] = made(plan, { grid: 140 }).seq.sections;
  assert.deepEqual(calls(shot, "stretchTo")[0][0], { x: 650, y: 450 });
  assert.equal(calls(shot, "missed").length, 0);
  assert.deepEqual(calls(boom, "atLocation"), [[{ x: 650, y: 450 }]]);
  assert.deepEqual(calls(boom, "size"), [[Math.round(140 * D.PIECES.explosion.scale)]], "no token there: the grid's square");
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
  const hooks = {}, sent = [], heard = {};
  const settings = { fightEffects: on, effectsMine: true, effectsShake: true };
  const me = { id: "gm", name: "Dustin", isGM: true, active: true, isSelf: true, flags: {}, async setFlag(m, k, v) { (this.flags[m] ??= {})[k] = v; this.sets = (this.sets ?? 0) + 1; } };
  const all = users ?? [me, { id: "p1", name: "Player", isGM: false, active: true, flags: { "malus-narrator": { effects: { off: false, noShake: true } } } }];
  const userList = Object.assign([...all], { get: (id) => all.find((u) => u.id === id), activeGM: me });
  const docs = new Map(Object.entries(tokens));
  globalThis.game = { user: me, users: userList, modules: new Map([["sequencer", { active: true }]]),
    settings: { get: (m, k) => settings[k], register: () => {} }, socket: { on: (ch, f) => (heard[ch] ??= []).push(f), emit: (ch, m) => sent.push(m) } };
  globalThis.canvas = { scene: { id: sceneId, tokens: { get: (id) => docs.get(id) } } };
  globalThis.Sequence = MockSequence;
  globalThis.Hooks = { on: (n, f) => ((hooks[n] ??= []).push(f)), callAll: (n, ...a) => (hooks[n] ?? []).forEach((f) => f(...a)) };
  return { settings, me, hooks, sent, heard };
}
const docOf = (t, hidden = false) => ({ id: t.id, hidden, object: t });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("play: sent to every screen for the users who show effects, the shake for those who allow it; this screen plays its own copy", () => {
  const f = fakeFoundry({ tokens: { A: docOf(TOKENS.attacker), B: docOf(TOKENS.defender) } });
  MockSequence.made = [];
  const r = E.play({ ...info({ wounds: 3, crits: [{ on: "defender" }] }) }, { t0: 0 });
  assert.equal(f.sent.length, 1, "one message to the other screens");
  const msg = f.sent[0].effectsShow;
  assert.deepEqual([msg.users, msg.shake, msg.sceneId, msg.key], [["gm", "p1"], ["gm"], "s1", "h1"], "p1 switched the shake off");
  assert.deepEqual(msg.refs, { attacker: { token: "A" }, defender: { token: "B" } }, "tokens by id: each screen finds its own");
  assert.deepEqual(msg.plan, r.plan);
  assert.ok(Number.isInteger(msg.seed));
  assert.equal(MockSequence.made.length, 1, "and this screen's own copy");
  const seq = MockSequence.made[0], first = shownFirst(seq);
  assert.equal(seq.played, 1);
  assert.deepEqual(calls(first, "forUsers"), [[["gm"]]], "for this screen's user alone: Sequencer sends nothing on");
  assert.deepEqual(calls(first, "atLocation"), [[TOKENS.attacker]]);
  assert.deepEqual(calls(seq.sections.find((s) => s.kind === "canvasPan"), "forUsers"), [[["gm"]]]);
  assert.equal(r.here, "played");
});

test("showHere: a screen plays an effect sent to it for its own user, on its own map, in its own time", () => {
  const f = fakeFoundry({ tokens: { A: docOf(TOKENS.attacker), B: docOf(TOKENS.defender) } });
  const plan = E.planFor(info({ wounds: 3, crits: [{ on: "defender" }] }));
  const msg = { key: "k1", sceneId: "s1", plan, refs: { attacker: { token: "A" }, defender: { token: "B" } }, users: ["p1", "gm"], shake: ["p1"], seed: 7 };
  MockSequence.made = [];
  assert.ok(E.showHere(msg).going, "played");
  const seq = MockSequence.made[0];
  assert.deepEqual(calls(seq.sections[0], "stretchTo"), [[TOKENS.defender]], "the tokens on this screen's canvas");
  assert.equal(seq.sections.filter((s) => s.kind === "canvasPan").length, 0, "this user does not have the shake");
  assert.match(E.showHere({ ...msg, users: ["p1"] }).skipped, /not for this user/);
  assert.match(E.showHere({ ...msg, sceneId: "s2" }).skipped, /another scene/);
  f.settings.effectsMine = false;
  assert.match(E.showHere(msg).skipped, /own switch/, "this screen's switch, before its flag has gone round");
  f.settings.effectsMine = true;
  globalThis.document = { visibilityState: "hidden" };
  try { assert.match(E.showHere(msg).skipped, /not seen/, "a covered window would show the pieces late, all at once"); }
  finally { delete globalThis.document; }
  MockSequence.made = [];
  E.showHere({ ...msg, shake: ["gm"] });
  assert.equal(MockSequence.made[0].sections.filter((s) => s.kind === "canvasPan").length, 1, "the shake when this user allows it");
  f.settings.effectsShake = false;
  MockSequence.made = [];
  E.showHere({ ...msg, shake: ["gm"] });
  assert.equal(MockSequence.made[0].sections.filter((s) => s.kind === "canvasPan").length, 0, "and not once this screen's shake is off");
  MockSequence.made = [];
  assert.match(E.showHere({ ...msg, refs: { attacker: { token: "A" }, defender: { token: "gone" } } }).skipped, /none of its tokens/,
    "a token not on this screen's canvas: nothing drawn at it, and nothing played");
  assert.equal(MockSequence.made[0].played, 0);
});

test("play: a player Sequencer does not let play an effect gets it from the table's window, the old way", () => {
  const f = fakeFoundry({ tokens: { A: docOf(TOKENS.attacker), B: docOf(TOKENS.defender) } });
  f.me.role = 4;
  globalThis.game.users[1].role = 1;
  f.settings["permissions-effect-create"] = 1;   // Sequencer: only roles above Player may
  assert.equal(E.canPlay({ role: 1 }, 1), false);
  assert.equal(E.canPlay({ role: 2 }, 1), true);
  assert.equal(E.canPlay({ role: 1 }, 0), true, "Sequencer's default: every player");
  MockSequence.made = [];
  const r = E.play(info({ wounds: 3 }), { t0: 0 });
  assert.equal(r.pushed, 1);
  assert.equal(MockSequence.made.length, 2, "this screen's own copy, and one sent by Sequencer for the player");
  assert.deepEqual(calls(MockSequence.made[1].sections[0], "forUsers"), [[["p1"]]]);
  assert.deepEqual(calls(MockSequence.made[1].sections[0], "atLocation"), [[TOKENS.attacker]], "at this window's tokens");
  globalThis.game.user = globalThis.game.users[1];   // on the player's own screen
  assert.match(E.showHere(f.sent.at(-1).effectsShow).skipped, /does not let this user/, "and the player's screen does not try");
});

test("showHere: a missed bomb lands on the same spot on every screen (one seed), and a spot is a spot", () => {
  fakeFoundry({ tokens: { A: docOf(TOKENS.attacker), B: docOf(TOKENS.defender) } });
  const plan = E.planFor(info({ item: weapon("Bomb", "explosives", true), winner: "defender", defence: "" }));
  const spotFor = (seed) => { MockSequence.made = []; E.showHere({ sceneId: "s1", plan, refs: { attacker: { token: "A" }, defender: { token: "B" } }, users: ["gm"], seed }); return calls(MockSequence.made[0].sections[0], "stretchTo")[0][0]; };
  assert.deepEqual(spotFor(42), spotFor(42));
  assert.notDeepEqual(spotFor(42), spotFor(43));
  const a = E.seeded(5), b = E.seeded(5);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  MockSequence.made = [];
  E.showHere({ sceneId: "s1", plan: E.planNamed({ name: "explosion", at: "x" }).plan, refs: { at: { x: 450, y: 320 } }, users: ["gm"], grid: 50, seed: 1 });
  assert.deepEqual(calls(MockSequence.made[0].sections[0], "atLocation"), [[{ x: 450, y: 320 }]]);
  assert.deepEqual(calls(MockSequence.made[0].sections[0], "size"), [[Math.round(50 * D.NAMED.explosion.scale)]], "sized by the grid it was sent with");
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
  assert.deepEqual(f.me.flags["malus-narrator"].effects, { off: false, noShake: false, noSound: false }, "written at ready");
  assert.equal(await E.writeSwitches(), false, "and not again while unchanged");
  MockSequence.made = [];
  globalThis.Hooks.callAll("malusFightSettled", info({ wounds: 2 }));
  assert.equal(MockSequence.made.length, 0, "not inside the engine's own call");
  await sleep(5);
  assert.equal(MockSequence.made.length, 1, "one sequence, just after");
  assert.equal(f.sent.filter((m) => m.effectsShow).length, 1, "and one message to the other screens");
  MockSequence.made = [];
  const msg = { ...f.sent.at(-1).effectsShow, users: ["gm"] };
  for (const h of f.heard["module.malus-narrator"] ?? []) h({ effectsShow: msg });
  assert.equal(MockSequence.made.length, 1, "an effect sent from another window plays here");
  for (const h of f.heard["module.malus-narrator"] ?? []) h({ effectsShow: { ...msg, users: ["p1"] } });
  assert.equal(MockSequence.made.length, 1, "one for another user does not");
  assert.equal(msg.from, "gm", "a message says who sent it");
  for (const h of f.heard["module.malus-narrator"] ?? []) h({ effectsShow: { ...msg, from: "p1" } });
  assert.equal(MockSequence.made.length, 1, "and one a player sent is not played");
  const shown = globalThis.MalusEffects.shown.filter((x) => x.played).at(-1);
  assert.deepEqual(shown, { at: shown.at, key: "h1", played: true, pieces: 3, sounds: shown.sounds }, "what this screen played, for the PC test");
  const M = globalThis.MalusEffects;
  assert.equal(M.last.key, "h1");
  assert.deepEqual(parts(M.last.plan), ["swing", "impact", "blood"]);
  assert.ok(M.last.startMs >= 0);
  assert.deepEqual((await M.ask("state")).plays.map((p) => p.key), ["h1"]);
  f.settings.effectsShake = false;
  assert.equal(await E.writeSwitches(), true);
  assert.deepEqual(f.me.flags["malus-narrator"].effects, { off: false, noShake: true, noSound: false });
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

// ====================================================================== Build 2: magic, Ablaze, the DM's named effects
// (2026-11-27, brief "Build 2"). The colours are the books': Core pp. 230-232 and Winds of Magic's pages on each Wind.

// ---------- a cast or prayer card, as WFRP4e 10.1.2 posts it (type "test", system.testData) ----------
const card = ({ id = "m1", cls = "CastTest", result = {}, lore = "fire", speaker = { scene: "s1", token: "C", actor: "a1" },
  targets = [], item, whisper = [], blind = false } = {}) => ({
  id, type: "test", whisper, blind, rolls: [],
  system: { testData: {
    preData: { rollClass: cls, item: "i1", ...(cls === "PrayerTest" ? {} : { itemData: item ?? { _id: "i1", type: "spell", system: { lore: { value: lore } } } }) },
    result, context: { speaker, targets: [], _targets: targets } } },
});

test("magicFacts: a cast, a channelling, a prayer, read from the card's own data; anything else is not magic", () => {
  const f = E.magicFacts(card({ result: { castOutcome: "success" }, targets: [{ scene: "s1", token: "T1" }, { scene: "s1", token: "T2" }] }));
  assert.deepEqual([f.kind, f.cast, f.miscast, f.lore, f.sceneId, f.caster.tokenId, f.actorId], ["cast", true, "", "fire", "s1", "C", "a1"]);
  assert.deepEqual(f.targets.map((t) => t.tokenId), ["T1", "T2"], "the cast's targets (the system keeps them aside, in _targets)");
  assert.equal(E.magicFacts(card({ cls: "WomCastTest", result: { castOutcome: "success" } })).kind, "cast", "Winds of Magic's casting rules");
  assert.equal(E.magicFacts(card({ result: { castOutcome: "failure" } })).cast, false);
  assert.equal(E.magicFacts(card({ result: { castOutcome: "failure", minormis: "Minor Miscast" } })).miscast, "minor");
  assert.equal(E.magicFacts(card({ result: { castOutcome: "failure", majormis: "Major Miscast" } })).miscast, "major");
  assert.equal(E.magicFacts(card({ result: { castOutcome: "failure", catastrophicmis: "Catastrophic Miscast" } })).miscast, "catastrophic");
  assert.equal(E.magicFacts(card({ result: { castOutcome: "success", nullminormis: "Minor Miscast" } })).miscast, "", "an ingredient took the miscast: none");
  assert.equal(E.magicFacts(card({ result: { castOutcome: "success", nullmajormis: "Major Miscast", minormis: "Minor Miscast" } })).miscast, "minor",
    "an ingredient takes one step off a major");
  const ch = E.magicFacts(card({ cls: "ChannelTest", result: { minormis: "Minor Miscast" } }));
  assert.deepEqual([ch.kind, ch.cast, ch.miscast], ["channel", false, "minor"]);
  const p = E.magicFacts(card({ cls: "PrayerTest", result: { outcome: "success", wrath: "Wrath of the Gods" } }));
  assert.deepEqual([p.kind, p.prayed, p.wrath, p.miscast, p.lore], ["prayer", true, true, "", null]);
  assert.equal(E.magicFacts(card({ cls: "PrayerTest", result: { outcome: "failure" } })).prayed, false);
  for (const cls of ["WeaponTest", "SkillTest", "CharacteristicTest", "TraitTest", ""]) assert.equal(E.magicFacts(card({ cls })), null, cls || "no class");
  assert.equal(E.magicFacts({ id: "x", type: "base", system: {} }), null, "a plain chat line");
  assert.equal(E.magicFacts(null), null);
  const noTok = E.magicFacts(card({ speaker: { actor: "a1" }, result: { castOutcome: "success" } }));
  assert.deepEqual([noTok.caster.tokenId, noTok.sceneId, noTok.actorId], [null, null, "a1"], "rolled from the sheet with no token: the actor");
  const bare = card({ result: { castOutcome: "success" } });
  delete bare.system.testData.preData.itemData;
  assert.deepEqual([E.magicFacts(bare).lore, E.magicFacts(bare).itemId], [null, "i1"], "no spell data on the card: the lore is not known there");
});

test("loreKey and arcaneLore: the system's lore keys; any lore not in the table is Dhar; an Arcane spell takes its caster's lore", () => {
  for (const k of ["fire", "heavens", "metal", "beasts", "life", "light", "death", "shadow", "petty", "hedgecraft"]) assert.equal(E.loreKey(k), k);
  for (const k of ["witchcraft", "daemonology", "necromancy", "undivided", "nurgle", "slaanesh", "tzeentch"]) assert.equal(E.loreKey(k), k, "a colour of its own since #180");
  for (const [k, key] of [["big-waaagh", "big waaagh"], ["little-waaagh", "little waaagh"], ["greatMaw", "great maw"], ["Mòna's Marsh Magic", "marsh"], ["some new lore", "dark"]]) assert.equal(E.loreKey(k), key, k);
  assert.equal(E.loreKey("Shadows"), "shadow", "a plural, any case");
  assert.equal(E.loreKey(""), D.ARCANE_DEFAULT, "no lore known at all: the plain cast, never Dhar");
  // WFRP4e keeps a talent's specification in its name; its talents have no field for it (PC step, 2026-11-27: a
  // specification field set on the talent was dropped, and the Fire caster's Arcane spell showed the plain cast)
  const talent = (name) => ({ name, type: "talent", system: {} });
  assert.equal(E.arcaneLore([talent("Arcane Magic (Fire)")]), "fire");
  assert.equal(E.arcaneLore([talent("Petty Magic"), talent("Arcane Magic (Shadows)")]), "shadow", "a plural");
  assert.equal(E.arcaneLore([talent("Arcane Magic (Lore of the Heavens)")]), "heavens", "\"Lore of\" the lore");
  for (const [wind, lore] of [["Aqshy", "fire"], ["Azyr", "heavens"], ["Chamon", "metal"], ["Ghur", "beasts"], ["Ghyran", "life"], ["Hysh", "light"], ["Shyish", "death"], ["Ulgu", "shadow"]])
    assert.equal(E.arcaneLore([talent(`Arcane Magic (${wind})`)]), lore, `the Wind's own name: ${wind}`);
  assert.equal(E.arcaneLore([talent("Arcane Magic (Witchcraft)")]), "witchcraft");
  assert.equal(E.arcaneLore([talent("Arcane Magic (Ice)")]), "ice", "a lore the table has not: its words (Dhar later)");
  assert.equal(E.arcaneLore([talent("Chaos Magic (Tzeentch)")]), "tzeentch", "a Chaos sorcerer's talent (Core p. 134)");
  assert.equal(E.loreKey(E.arcaneLore([talent("Arcane Magic (Ice)")])), "dark");
  assert.equal(E.arcaneLore([talent("Arcane Magic (Any)")]), "", "the talent's placeholder: no lore");
  assert.equal(E.arcaneLore([talent("Arcane Magic (Any Arcane Lore)")]), "", "a career's placeholder, in other words");
  assert.equal(E.arcaneLore([talent("Arcane Magic (Arcane Lore)")]), "", "the Core pack's own placeholder");
  assert.equal(E.arcaneLore([talent("Arcane Magic")]), "", "no brackets");
  assert.equal(E.arcaneLore([{ name: "Arcane Magic", system: { specification: { value: "Fire" } } }]), "", "a field the talent does not have is not read");
  assert.equal(E.arcaneLore([talent("Petty Magic")]), "", "no Arcane Magic talent");
  assert.equal(E.arcaneLore(null), "");
});

test("the Winds' colours are the books' (Core pp. 230-232, Winds of Magic): every lore in the system has a look", () => {
  const circleOf = (k) => D.LORES[k].circle ?? "";
  assert.match(circleOf("fire"), /\.red$/, "Aqshy, the red wind");
  assert.match(circleOf("heavens"), /\.blue$/, "Azyr, the blue wind");
  assert.match(circleOf("metal"), /\.yellow$/, "Chamon, the gold wind");
  assert.match(circleOf("beasts"), /\.dark_yellow$/, "Ghur, the amber wind (WoM: yellow where it blows harshly, deep brown where entrenched)");
  assert.match(circleOf("life"), /\.green$/, "Ghyran, the jade wind");
  assert.match(circleOf("death"), /\.purple$/, "Shyish, the purple wind");
  assert.equal(D.LORES.light.filter, "white", "Hysh, the white wind: the pack has no white circle, so a colourless, brighter one");
  assert.equal(D.LORES.shadow.filter, "grey", "Ulgu, the grey wind: the pack has no grey circle, so a colourless one");
  assert.match(circleOf("dark"), /\.dark_green$/, "Dhar: a stagnant mire, warpstone's queasy green glow (Core p. 232)");
  assert.ok(D.LORES.petty.cast && !D.LORES.petty.circle, "petty magic: the small plain cast, no circle");
  assert.ok(D.LORES.hedgecraft.cast && !D.LORES.hedgecraft.circle, "hedgecraft: the small plain cast");
  for (const [k, L] of Object.entries(D.LORES)) assert.ok(L.circle || L.cast, `${k} shows at its caster`);
  for (const f of Object.values(D.FILTERS)) assert.equal(f.saturate, -1, "the filters take the colour out");
});

test("every database name Build 2 uses is in the free JB2A pack's list", () => {
  const keys = new Set(fs.readFileSync(path.join(ROOT, "project-files/briefs/effects-jb2a-free-keys.txt"), "utf8").split(/\r?\n/).filter(Boolean));
  const files = [...Object.values(D.LORES).flatMap((L) => [L.circle, L.cast]), ...Object.values(D.PRAYER),
    D.ABLAZE.file, ...Object.values(D.NAMED).flatMap((n) => [n.file, n.line])].filter(Boolean);
  for (const f of files) assert.ok(keys.has(f), f);
  const names = D.databaseNames();
  for (const f of files) assert.ok(names.includes(f), `the probe asks Sequencer about ${f}`);
});

// ---------- what a spell or prayer plays ----------
const facts = (o = {}) => ({ key: "m1", kind: "cast", sceneId: "s1", caster: { tokenId: "C", hidden: false }, actorId: "a1", lore: "fire",
  cast: true, miscast: "", prayed: false, wrath: false, targets: [], ...o });

test("planMagic: a cast spell is a circle under the caster in its Wind's colour, and a mark at each target it was cast on", () => {
  const p = E.planMagic(facts({ targets: [{ tokenId: "T1" }, { tokenId: "T2" }] }));
  assert.deepEqual(parts(p), ["circle", "hit", "hit"]);
  const [c, h1, h2] = p;
  assert.deepEqual([c.file, c.at, c.below, c.ms], [D.LORES.fire.circle, "caster", true, D.TIMING.circleMs], "below the tokens, about three seconds");
  assert.ok(h1.delay > 0 && h1.delay < c.ms, "the marks land a little after the circle is drawn");
  assert.deepEqual([h1.at, h2.at, h1.file], ["target:0", "target:1", SETS.fire.touch[0].file], "a card that does not say which spell: its Wind's touch");
  assert.deepEqual(E.planMagic(facts({ lore: "shadow" }))[0].filter, D.FILTERS.grey, "Ulgu's circle loses its colour");
  assert.deepEqual(E.planMagic(facts({ lore: "light" }))[0].filter, D.FILTERS.white);
  assert.equal(E.planMagic(facts({ lore: "fire" }))[0].filter, undefined, "a colour of the pack's own needs no filter");
  assert.equal(E.planMagic(facts({ lore: "some new lore" }))[0].file, D.LORES.dark.circle);
  const petty = E.planMagic(facts({ lore: "petty", targets: [{ tokenId: "T1" }] }));
  assert.deepEqual(parts(petty), ["cast", "hit"], "a cantrip: the small plain cast");
  assert.equal(petty[0].file, D.LORES.petty.cast);
});

test("planMagic: a failed cast shows nothing; a miscast crackles at the caster, a major one blows up too; never a shake", () => {
  assert.deepEqual(E.planMagic(facts({ cast: false })), []);
  assert.deepEqual(parts(E.planMagic(facts({ cast: false, miscast: "minor" }))), ["crackle"]);
  assert.deepEqual(parts(E.planMagic(facts({ cast: false, miscast: "major" }))), ["crackle", "blast"]);
  assert.deepEqual(parts(E.planMagic(facts({ cast: false, miscast: "catastrophic" }))), ["crackle", "blast"]);
  assert.deepEqual(parts(E.planMagic(facts({ cast: true, miscast: "minor", targets: [{ tokenId: "T1" }] }))), ["circle", "hit", "crackle"],
    "a Critical Cast or Total Power: cast, and a miscast with it");
  assert.deepEqual(parts(E.planMagic(facts({ kind: "channel", cast: false, miscast: "minor" }))), ["crackle"], "a channelling miscast");
  assert.deepEqual(E.planMagic(facts({ kind: "channel", cast: false })), [], "channelling that goes well shows nothing");
  for (const m of ["minor", "major"]) assert.equal(E.planMagic(facts({ cast: false, miscast: m })).filter((x) => x.part === "shake").length, 0);
  const crackle = E.planMagic(facts({ cast: false, miscast: "major" }));
  assert.deepEqual([crackle[0].file, crackle[1].file, crackle[1].at], [MISCASTS.crackle.file, MISCASTS.blast.file, "caster"]);
});

test("planMagic: a prayer heard is a soft light at the one praying and a mark at each target; the Wrath of the Gods a lightning strike", () => {
  const p = E.planMagic(facts({ kind: "prayer", lore: null, cast: false, prayed: true, targets: [{ tokenId: "T1" }] }));
  assert.deepEqual(parts(p), ["light", "hit"]);
  assert.deepEqual([p[0].file, p[0].at, p[1].file, p[1].at], [D.PRAYER.light, "caster", D.PRAYER.hit, "target:0"]);
  assert.deepEqual(parts(E.planMagic(facts({ kind: "prayer", lore: null, cast: false, prayed: true, wrath: true }))), ["light", "wrath"]);
  assert.deepEqual(parts(E.planMagic(facts({ kind: "prayer", lore: null, cast: false, prayed: false, wrath: true }))), ["wrath"]);
  assert.deepEqual(E.planMagic(facts({ kind: "prayer", lore: null, cast: false, prayed: false })), [], "a prayer unheard: nothing");
  assert.equal(E.planMagic(facts({ kind: "prayer", lore: null, cast: false, prayed: true, wrath: true })).at(-1).file, D.PRAYER.wrath);
});

test("planMagic: a hidden caster shows nothing at all; a hidden target loses only its own mark", () => {
  assert.deepEqual(E.planMagic(facts({ caster: { tokenId: "C", hidden: true }, targets: [{ tokenId: "T1" }] })), []);
  assert.deepEqual(E.planMagic(facts({ caster: { tokenId: null }, targets: [{ tokenId: "T1" }] })), [], "no caster's token: nothing");
  assert.deepEqual(E.planMagic(facts({ kind: "prayer", cast: false, prayed: true, wrath: true, caster: { tokenId: "C", hidden: true } })), []);
  const p = E.planMagic(facts({ targets: [{ tokenId: "T1", hidden: true }, { tokenId: "T2" }] }));
  assert.deepEqual(p.map((x) => x.at), ["caster", "target:1"]);
  assert.deepEqual(E.planMagic(null), []);
});

test("viewers: a whispered or blind card's effect goes only to those who may read it", () => {
  const users = [{ id: "gm", isGM: true }, { id: "claude", isGM: true }, { id: "p1", isGM: false }, { id: "p2", isGM: false }];
  assert.equal(E.viewers({ whisper: [] }, users), null, "a public card: everyone");
  assert.deepEqual(E.viewers({ blind: true, whisper: ["gm"] }, users).sort(), ["claude", "gm"], "a blind roll: the GMs only");
  assert.deepEqual(E.viewers({ whisper: ["p1"] }, users).sort(), ["claude", "gm", "p1"], "a self or private roll: who it is whispered to, and the GMs");
  assert.deepEqual(E.viewers({ whisper: [{ id: "p2" }] }, users).sort(), ["claude", "gm", "p2"], "users given as documents");
});

// ---------- Ablaze ----------
test("ablazeChanges: a flame on every visible token that is Ablaze, none on a hidden one, none left on one no longer burning", () => {
  const n = (id) => E.flameName(id);
  assert.equal(n("abc"), `${D.ABLAZE.prefix}abc`);
  const toks = [{ id: "a", burning: true, hidden: false }, { id: "b", burning: true, hidden: true }, { id: "c", burning: false, hidden: false },
    { id: "d", burning: true, hidden: false }];
  assert.deepEqual(E.ablazeChanges(toks, [n("d"), n("c"), n("b"), n("gone"), "somebody else's effect"]),
    { start: ["a"], end: [n("c"), n("b"), n("gone")] }, "start a; end the hidden, the put out and the deleted; leave others' effects alone");
  assert.deepEqual(E.ablazeChanges(toks, [n("a"), n("d")]), { start: [], end: [] }, "nothing to do");
  assert.deepEqual(E.ablazeChanges(toks, [n("a")], { on: false }), { start: [], end: [n("a")] }, "effects switched off: every flame ends");
  assert.deepEqual(E.ablazeChanges([], []), { start: [], end: [] });
});

// ---------- the DM's named effects ----------
test("the named effects: about ten, the brief's list, each one ready-made animation", () => {
  assert.deepEqual(Object.keys(D.NAMED).sort(), ["blood", "explosion", "fire", "flash", "glow", "lightning", "rockfall", "smoke", "sparks", "splash"]);
  for (const [k, v] of Object.entries(D.NAMED)) assert.ok(v.file && v.scale > 0, k);
});

test("planNamed: a name and a token or spot; an unknown name answers with the list; lightning from one to another", () => {
  const p = E.planNamed({ name: "Smoke", at: "Test Bandit" });
  assert.equal(p.name, "smoke");
  assert.deepEqual(p.plan, [{ part: "named", file: D.NAMED.smoke.file, at: "at", scale: D.NAMED.smoke.scale }]);
  const u = E.planNamed({ name: "fireworks", at: "x" });
  assert.equal(u.error, "unknown");
  assert.deepEqual(u.list, Object.keys(D.NAMED));
  assert.equal(E.planNamed({ name: "fire" }).error, "where", "no at: where is it");
  const bolt = E.planNamed({ name: "lightning", at: "A", to: "B" });
  assert.deepEqual(bolt.plan, [{ part: "named", file: D.NAMED.lightning.line, from: "at", to: "to" }], "a bolt from at to to");
  assert.deepEqual(E.planNamed({ name: "lightning", at: "A" }).plan[0].file, D.NAMED.lightning.file, "no to: the strike from above");
  const turned = E.planNamed({ name: "splash", at: "A", to: "B" }).plan[0];
  assert.deepEqual([turned.at, turned.towards], ["at", "to"], "no line of its own: turned towards to");
});

test("spotOf: a spot given in yards from the map's top-left, as the DM Helper's cast takes it; a name is not a spot", () => {
  assert.deepEqual(E.spotOf("12, 7.5"), { x: 12, y: 7.5 });
  assert.deepEqual(E.spotOf([3, 4]), { x: 3, y: 4 });
  assert.deepEqual(E.spotOf({ x: 1, y: 2 }), { x: 1, y: 2 });
  for (const s of ["Test Bandit", "", null, undefined, "1,", [1], "1,2,3"]) assert.equal(E.spotOf(s), null, JSON.stringify(s));
  assert.deepEqual(E.yardsToCanvas({ x: 3, y: 4 }, { sceneX: 200, sceneY: 100, size: 100, distance: 2 }), { x: 350, y: 300 }, "2 yards per 100 px");
});

// ---------- the sequence for magic, a flame, a named effect ----------
test("build: a circle under the tokens for its time, with its filter; a persistent flame on the token by name; a spot sized by the grid", () => {
  const T2 = { caster: TOKENS.attacker, "target:0": TOKENS.defender };
  const { seq } = made(E.planMagic(facts({ lore: "shadow", targets: [{ tokenId: "T1" }] })), { tokens: T2 });
  const [circle, hit] = seq.sections;
  assert.equal(calls(circle, "belowTokens").length, 1, "under the tokens");
  assert.deepEqual(calls(circle, "duration"), [[D.TIMING.circleMs * D.TIMING.circleRate]], "seen for circleMs: Sequencer counts in the clip's own time");
  assert.deepEqual(calls(circle, "fadeOut"), [[D.TIMING.circleFade]]);
  assert.deepEqual(calls(circle, "filter"), [["ColorMatrix", D.FILTERS.grey]]);
  assert.deepEqual(calls(circle, "scaleToObject"), [[D.PIECES.circle.scale]]);
  assert.deepEqual(calls(hit, "atLocation"), [[TOKENS.defender]]);
  assert.equal(calls(hit, "belowTokens").length, 0, "the mark is over them");
  for (const s of seq.sections) for (const bad of ["xray", "screenSpace", "aboveLighting", "aboveInterface"]) assert.equal(calls(s, bad).length, 0, bad);
  const flame = made([{ part: "flame", file: D.ABLAZE.file, at: "token", persist: true, name: E.flameName("B") }], { tokens: { token: TOKENS.defender } }).seq.sections[0];
  assert.deepEqual(calls(flame, "attachTo"), [[TOKENS.defender]], "it follows the token");
  assert.equal(calls(flame, "atLocation").length, 0);
  assert.equal(calls(flame, "persist").length, 1);
  assert.deepEqual(calls(flame, "name"), [[E.flameName("B")]]);
  assert.deepEqual(calls(flame, "forUsers"), [[["gm", "p1"]]]);
  const spot = { x: 450, y: 320 };
  const n = made(E.planNamed({ name: "explosion", at: "x" }).plan, { tokens: { at: spot } }).seq.sections[0];
  assert.deepEqual(calls(n, "atLocation"), [[spot]]);
  assert.deepEqual(calls(n, "size"), [[Math.round(100 * D.NAMED.explosion.scale)]], "a spot has no token to scale to: the grid's size");
  assert.equal(calls(n, "scaleToObject").length, 0);
  const bolt = made(E.planNamed({ name: "lightning", at: "A", to: "B" }).plan, { tokens: { at: TOKENS.attacker, to: spot } }).seq.sections[0];
  assert.deepEqual([calls(bolt, "atLocation"), calls(bolt, "stretchTo")], [[[TOKENS.attacker]], [[spot]]]);
});

// ---------- the running parts ----------
function fakeMagic({ tokens = {}, users, active = "s1", on = true } = {}) {
  const f = fakeFoundry({ on, tokens, users });
  const docs = Object.entries(tokens).map(([id, d]) => ({ name: d.name ?? id, actorId: d.actorId ?? null, ...d, id }));   // keyed as given
  Object.assign(globalThis.canvas.scene, { name: "Hub", tokens: Object.assign(new Map(docs.map((d) => [d.id, d])), { contents: docs, get: (id) => docs.find((d) => d.id === id) }),
    dimensions: { sceneX: 0, sceneY: 0, size: 100, distance: 2 }, grid: { size: 100, distance: 2 } });
  globalThis.game.scenes = { active: active ? { id: active, name: "Hub" } : null };
  const ended = [];
  globalThis.Sequencer = { EffectManager: { running: [], getEffects() { return this.running.map((name) => ({ data: { name } })); },
    async endEffects({ name }) { ended.push(name); this.running = this.running.filter((n) => n !== name); } } };
  return { ...f, ended };
}
const tokDoc = (t, o = {}) => ({ id: t.id, name: o.name ?? t.id, hidden: !!o.hidden, actorId: o.actorId ?? null, actor: o.actor ?? null, object: t });

test("targetsBefore: a reroll's card or a +1 SL has lost its targets: the player's card flag, else the card it rerolls", () => {
  const first = card({ id: "m1", targets: [{ scene: "s1", token: "T1" }] });
  const again = card({ id: "m2" }), third = card({ id: "m3" });
  again.system.testData.context.previousMessage = "m1"; third.system.testData.context.previousMessage = "m2";
  const get = (id) => ({ m1: first, m2: again })[id] ?? null;
  assert.deepEqual(E.magicFacts(third).targets, []);
  assert.deepEqual(E.targetsBefore(third, get), [{ tokenId: "T1", sceneId: "s1" }]);
  const flagged = { ...card({ id: "m4" }), flags: { "malus-narrator": { pcMagic: { sceneId: "s1", targets: [{ id: "T2", name: "Goblin" }] } } } };
  assert.deepEqual(E.targetsBefore(flagged, get), [{ tokenId: "T2", sceneId: "s1" }], "a +1 SL rolls the same card again");
  assert.deepEqual(E.targetsBefore(card({ id: "m5" }), get), [], "cast at nobody");
});

test("playMagic: one sequence for a card, at the caster's token now; on another scene or with effects off nothing", () => {
  fakeMagic({ tokens: { C: tokDoc(TOKENS.attacker), T1: tokDoc(TOKENS.defender) } });
  MockSequence.made = [];
  const m = card({ result: { castOutcome: "success" }, targets: [{ scene: "s1", token: "T1" }] });
  const r = E.playMagic(m, E.magicFacts(m), { t0: 0 });
  assert.deepEqual(parts(r.plan), ["circle", "hit"]);
  assert.equal(MockSequence.made.length, 1);
  assert.deepEqual(calls(shownFirst(MockSequence.made[0]), "atLocation"), [[TOKENS.attacker]]);
  const other = card({ speaker: { scene: "elsewhere", token: "C" }, result: { castOutcome: "success" } });
  assert.match(E.playMagic(other, E.magicFacts(other)).skipped, /another scene/);
  fakeMagic({ on: false, tokens: { C: tokDoc(TOKENS.attacker) } });
  assert.match(E.playMagic(m, E.magicFacts(m)).skipped, /off/);
});

test("playMagic: a sheet roll with no token finds the caster's token on the map; an Arcane spell takes the caster's lore", () => {
  const talents = [{ name: "Arcane Magic (Heavens)", type: "talent", system: {} }];
  fakeMagic({ tokens: { C: tokDoc(TOKENS.attacker, { actorId: "a1", actor: { itemTypes: { talent: talents } } }) } });
  const m = card({ speaker: { actor: "a1" }, lore: "", result: { castOutcome: "success" } });
  const r = E.playMagic(m, E.magicFacts(m));
  assert.deepEqual(parts(r.plan), ["circle"]);
  assert.equal(pictures(r.plan)[0].file, D.LORES.heavens.circle);
});

test("playMagic: a card with no spell data on it reads the caster's own spell; a card changed to a success plays then, once", async () => {
  const actor = { items: { get: (id) => (id === "i1" ? { system: { lore: { value: "metal" } } } : null) }, itemTypes: { talent: [] } };
  const f = fakeMagic({ tokens: { C: tokDoc(TOKENS.attacker, { actorId: "a1", actor }) } });
  const m = card({ result: { castOutcome: "success" } });
  delete m.system.testData.preData.itemData;
  assert.equal(pictures(E.playMagic(m, E.magicFacts(m)).plan)[0].file, D.LORES.metal.circle);
  E.initEffects();
  MockSequence.made = [];
  const c = card({ id: "m-fortune", result: { castOutcome: "failure" } });
  globalThis.Hooks.callAll("createChatMessage", c);
  await sleep(5);
  assert.equal(MockSequence.made.length, 0, "a failed cast: nothing");
  c.system.testData.result = { castOutcome: "success" };   // a Fortune point's +1 SL, on the same card
  globalThis.Hooks.callAll("updateChatMessage", c, {});
  await sleep(5);
  assert.equal(MockSequence.made.length, 1, "the success plays when the card changes");
  globalThis.Hooks.callAll("updateChatMessage", c, {});
  await sleep(5);
  assert.equal(MockSequence.made.length, 1, "and only once");
  assert.ok(f.hooks.updateUser?.length, "a player's switch reaches the flames");
});

test("playMagic: a caster hidden now shows nothing; a blind card plays for the GMs only", () => {
  fakeMagic({ tokens: { C: tokDoc(TOKENS.attacker, { hidden: true }) } });
  const m = card({ result: { castOutcome: "success" } });
  assert.match(E.playMagic(m, E.magicFacts(m)).skipped, /nothing to show/);
  const users = [{ id: "gm", name: "Dustin", isGM: true, active: true, isSelf: true, flags: {} }, { id: "p1", isGM: false, active: true, flags: {} }];
  fakeMagic({ users, tokens: { C: tokDoc(TOKENS.attacker) } });
  MockSequence.made = [];
  const b = card({ blind: true, whisper: ["gm"], result: { castOutcome: "failure", minormis: "Minor Miscast" } });
  const f = { sent: [] };
  globalThis.game.socket.emit = (ch, m) => f.sent.push(m);
  E.playMagic(b, E.magicFacts(b));
  assert.deepEqual(f.sent[0].effectsShow.users, ["gm"], "sent for the GMs alone");
  assert.deepEqual(f.sent[0].effectsShow.sounds, ["gm"], "and its sound (#174): a player must not hear a roll they cannot see");
  assert.deepEqual(calls(shownFirst(MockSequence.made[0]), "forUsers"), [[["gm"]]]);
});

test("named: plays at a token or a spot and answers in one line; refuses a hidden token, an unknown name, a token not there", async () => {
  fakeMagic({ tokens: { B: tokDoc(TOKENS.defender, { name: "Test Bandit" }), H: tokDoc(TOKENS.attacker, { name: "Lurker", hidden: true }) } });
  MockSequence.made = [];
  assert.match(await E.namedHere({ name: "smoke", at: "Test Bandit" }), /^smoke at Test Bandit/);
  assert.equal(MockSequence.made.length, 1);
  assert.deepEqual(calls(MockSequence.made[0].sections[0], "atLocation"), [[TOKENS.defender]]);
  assert.match(await E.namedHere({ name: "explosion", at: "4,6" }), /^explosion at 4, 6 yards/);
  assert.deepEqual(calls(MockSequence.made[1].sections[0], "atLocation"), [[{ x: 200, y: 300 }]]);
  assert.match(await E.namedHere({ name: "fire", at: "Lurker" }), /^Refused: "Lurker" is hidden: reveal it first, or give a spot/);
  assert.match(await E.namedHere({ name: "lightning", at: "Test Bandit", to: "Lurker" }), /^Refused: "Lurker" is hidden/);
  assert.match(await E.namedHere({ name: "fireworks", at: "Test Bandit" }), /^no effect called "fireworks"\. Effects: fire, smoke/);
  assert.match(await E.namedHere({ name: "fire", at: "Nobody" }), /^no token "Nobody" on Hub/);
  assert.match(await E.namedHere({ name: "fire" }), /needs at/);
  assert.equal(MockSequence.made.length, 2, "nothing played for a refusal");
  globalThis.game.scenes.active = { id: "s2", name: "The players' scene" };
  assert.match(await E.namedHere({ name: "smoke", at: "Test Bandit" }), /^Refused: this window shows Hub, the players are on The players' scene/);
});

test("named: two tokens of one name are not one token: the answer says so, and nothing plays", async () => {
  fakeMagic({ tokens: { A: tokDoc(TOKENS.attacker, { name: "Bandit" }), B: tokDoc(TOKENS.defender, { name: "Bandit" }) } });
  MockSequence.made = [];
  assert.match(await E.namedHere({ name: "smoke", at: "Bandit" }), /^no single token "Bandit" on Hub: 2 have that name/);
  assert.equal(MockSequence.made.length, 0);
});

// Sequencer shows a kept flame a moment after its play() starts, by the name it was given; "never" plays that never
// settle (a kept effect's play may settle only when it ends). Each Ablaze test has tokens of its own: the effects
// remember what they started for a while, as on the PC.
const BURNING = { hasCondition: (c) => (c === "ablaze" ? { id: "e" } : null) };
async function withSequencer(fn, { never = false } = {}) {
  const EM = Sequencer.EffectManager, old = MockSequence.prototype.play;
  MockSequence.prototype.play = function () {
    this.played++;
    const names = this.sections.flatMap((x) => calls(x, "name").map(([n]) => n));
    setTimeout(() => { EM.running = [...EM.running, ...names]; }, 5);
    return never ? new Promise(() => {}) : sleep(5);
  };
  try { return await fn(EM); } finally { MockSequence.prototype.play = old; }
}

test("syncAblaze: starts a named, persistent flame on a burning visible token and ends what should not burn", async () => {
  const f = fakeMagic({ tokens: { S1: tokDoc(TOKENS.attacker, { actor: BURNING }), S2: tokDoc(TOKENS.defender) } });
  Sequencer.EffectManager.running = [E.flameName("S2"), "malus-other"];
  MockSequence.made = [];
  const r = await withSequencer(() => E.syncAblaze());
  assert.deepEqual(r, { start: ["S1"], end: [E.flameName("S2")] });
  assert.deepEqual(f.ended, [E.flameName("S2")]);
  assert.equal(MockSequence.made.length, 1);
  assert.deepEqual(calls(MockSequence.made[0].sections[0], "name"), [[E.flameName("S1")]]);
  assert.equal(calls(MockSequence.made[0].sections[0], "persist").length, 1);
});

test("syncAblaze: a change while a sync waits on Sequencer runs it once more after; two never start the same flame", async () => {
  fakeMagic({ tokens: { S3: tokDoc(TOKENS.attacker, { actor: BURNING }) } });
  MockSequence.made = [];
  await withSequencer(async () => {
    const [a, b, c] = [E.syncAblaze(), E.syncAblaze(), E.syncAblaze()];
    assert.equal(a, b, "a sync asked for while one runs waits for that one");
    await Promise.all([a, b, c]);
    assert.equal(MockSequence.made.length, 1, "one flame, not three");
    assert.deepEqual(await E.syncAblaze(), { start: [], end: [] }, "and the sync after it finds nothing to do");
  });
});

test("syncAblaze: a flame's play() that never settles holds nothing up; the next change still ends it", async () => {
  fakeMagic({ tokens: { S4: tokDoc(TOKENS.attacker, { actor: BURNING }) } });
  await withSequencer(async () => {
    assert.deepEqual(await E.syncAblaze(), { start: ["S4"], end: [] });
    globalThis.canvas.scene.tokens.get("S4").hidden = true;
    const f2 = await Promise.race([E.syncAblaze(), sleep(1000).then(() => "stuck")]);
    assert.deepEqual(f2, { start: [], end: [E.flameName("S4")] }, "hidden: the flame ends");
  }, { never: true });
});

test("keptFlames and syncAblaze: a flame Sequencer keeps but has not put back yet (a load) is not lit twice", async () => {
  const kept = { sequencer: { effects: [["id1", { name: E.flameName("S5") }], ["id2", { name: "someone else's" }]] } };
  assert.deepEqual(E.keptFlames([{ flags: kept }, { flags: {} }, null]), [E.flameName("S5")]);
  assert.deepEqual(E.keptFlames([{ flags: { sequencer: { effects: { id1: { name: E.flameName("S5") } } } } }]), [E.flameName("S5")], "kept as an object too");
  // Sequencer's own database (a journal entry): keyed by the token's uuid with "-" for ".", every scene's in one place
  const db = { "Scene-s1-Token-S7": [["id3", { name: E.flameName("S7") }]], "Scene-s9-Token-S8": [["id4", { name: E.flameName("S8") }]] };
  assert.deepEqual(E.keptFlames([{ uuid: "Scene.s1.Token.S7", flags: {} }], { db }), [E.flameName("S7")], "this scene's tokens only");
  assert.deepEqual(E.keptFlames([{ uuid: "Scene.s1.Token.S7", flags: kept }], { db }).sort(), [E.flameName("S5"), E.flameName("S7")].sort());
  fakeMagic({ tokens: { S5: { ...tokDoc(TOKENS.attacker, { actor: BURNING }), flags: kept } } });
  E.initEffects();   // a load, on this table: the kept flames count until Sequencer says it has put them back
  MockSequence.made = [];
  assert.deepEqual(await withSequencer(() => E.syncAblaze()), { start: [], end: [] });
  assert.equal(MockSequence.made.length, 0);
  globalThis.Hooks.callAll("sequencerEffectManagerReady");
  assert.deepEqual(await withSequencer(() => E.syncAblaze()), { start: ["S5"], end: [] },
    "once Sequencer says it has put back what it kept, the canvas is the truth: a flame kept but not back is lit");
});

test("a load: a flame a crash left ends once this window is the table, which it is only when all its parts are in (#135)", async () => {
  await sleep(700); await E.syncAblaze();   // what the test before this one set going
  const f = fakeMagic({ tokens: { S9: tokDoc(TOKENS.defender) } });   // not Ablaze
  Sequencer.EffectManager.running = [E.flameName("S9")];
  const table = globalThis.MalusTable;
  table.loading();   // Foundry's init: the page has only begun
  E.initEffects();
  globalThis.Hooks.callAll("canvasReady");
  globalThis.Hooks.callAll("sequencerEffectManagerReady");
  await sleep(700);
  assert.deepEqual(f.ended, [], "still loading: the window that was the table keeps the flames");
  await table.scriptsIn();
  await sleep(700);
  assert.deepEqual(f.ended, [E.flameName("S9")], "in: it is the table, and cleans up");
});

test("syncAblaze: when a user's own switch changes, every flame starts again for those who show effects now", async () => {
  const f = fakeMagic({ tokens: { S6: tokDoc(TOKENS.attacker, { actor: BURNING }) } });
  await withSequencer(async () => {
    await E.syncAblaze();   // the flames as they are for these users
    MockSequence.made = [];
    assert.deepEqual(await E.syncAblaze(), { start: [], end: [] }, "nothing changed: nothing to do");
    globalThis.game.users[1].flags["malus-narrator"].effects.off = true;   // the player switches effects off
    const r = await E.syncAblaze();
    assert.deepEqual(r, { start: ["S6"], end: [E.flameName("S6")] });
    assert.deepEqual(f.ended.at(-1), E.flameName("S6"));
    assert.deepEqual(calls(MockSequence.made.at(-1).sections[0], "forUsers"), [[["gm"]]], "the new flame is for the GM alone");
  });
});

test("hideNotMine: a GM's screen hides Sequencer's faded copy of a flame played for others (that GM's own switch is off)", () => {
  const gm = { id: "gm", isGM: true }, player = { id: "p1", isGM: false };
  const fx = (users, moduleName = "malus-narrator") => ({ visible: true, data: { moduleName, users } });
  const e1 = fx(["p1"]);
  assert.equal(E.hideNotMine(e1, gm), true);
  assert.equal(e1.visible, false);
  for (const [e, me, why] of [[fx(["gm", "p1"]), gm, "the GM is one of its users"], [fx([]), gm, "for everyone"], [fx(false), gm, "for everyone (Sequencer's false)"],
    [fx(["p1"], "someone-else"), gm, "another module's"], [fx(["gm"]), player, "a player's screen: Sequencer never shows it there"]]) {
    assert.equal(E.hideNotMine(e, me), false, why);
    assert.equal(e.visible, true, why);
  }
});

test("the DM Tools macro's effect action asks the effects and gives their line back", async () => {
  const SRC = fs.readFileSync(path.join(ROOT, "foundry-macros/dm-tools.js"), "utf8");
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
  const run = (args) => new AsyncFunction("args", "scope", SRC)(args, {});
  globalThis.game = { user: { isGM: true } };
  const asked = [];
  globalThis.MalusEffects = { named: async (a) => { asked.push(a); return `${a.name} at ${a.at}`; } };
  assert.equal(await run({ action: "effect", name: "smoke", at: "Test Bandit" }), "smoke at Test Bandit");
  assert.deepEqual(asked, [{ name: "smoke", at: "Test Bandit", to: undefined }]);
  assert.match(await run({ action: "nothing" }), /\beffect\b/, "the list of actions names it");
  delete globalThis.MalusEffects;
  assert.match(await run({ action: "effect", name: "smoke", at: "x" }), /^FAILED: the Malus Narrator effects are not loaded/);
  for (const k of ["game", "canvas", "Sequence", "Sequencer", "Hooks"]) delete globalThis[k];
});
