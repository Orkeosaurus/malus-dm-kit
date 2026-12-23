// Tests for malus-narrator/ranged-skill.js (issue #118): which skill shoots a ranged weapon, by the Ranged Weapon Groups
// of Core p. 297, and the system's getSkillToUse wrapped so Ranged (Engineering) shoots Blackpowder and Explosives.
// Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const hooks = {};
globalThis.Hooks = { once: (n, f) => { hooks[n] = f; } };
const R = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/ranged-skill.js")).href);

test("rangedSkill: the weapon's own Specialisation; Engineering for Blackpowder and Explosives; Crossbow and Throwing on BS", () => {
  const sk = (name, total) => ({ name, total });
  assert.deepEqual(R.rangedSkill("bow", [sk("Ranged (Bow)", 45)]), { ok: true, skill: sk("Ranged (Bow)", 45), by: "own" });
  assert.deepEqual(R.rangedSkill("bow", [sk("Melee (Basic)", 40)]), { ok: false, need: "Ranged (Bow)" });
  assert.deepEqual(R.rangedSkill("bow", [sk("Ranged (Blackpowder)", 50)]), { ok: false, need: "Ranged (Bow)" }, "another Specialisation is no help");
  assert.equal(R.rangedSkill("blackpowder", [sk("Ranged (Engineering)", 50)]).by, "engineering");
  assert.equal(R.rangedSkill("explosives", [sk("Ranged (Engineering)", 50)]).skill.total, 50);
  assert.equal(R.rangedSkill("blackpowder", [sk("Ranged (Engineering)", 50), sk("Ranged (Blackpowder)", 40)]).by, "own", "its own first");
  assert.deepEqual(R.rangedSkill("crossbow", []), { ok: true, skill: null, by: "bs" });
  assert.deepEqual(R.rangedSkill("crossbow", [sk("Ranged (Engineering)", 50)]).by, "bs", "Engineering covers no Crossbow");
  assert.deepEqual(R.rangedSkill("throwing", undefined), { ok: true, skill: null, by: "bs" });
  assert.deepEqual(R.rangedSkill("engineering", []), { ok: false, need: "Ranged (Engineering)" }, "a Steam Gun needs Ranged (Engineering)");
  assert.deepEqual(R.rangedSkill("sling", [sk("ranged (sling)", 30)]).by, "own", "by name, any case");
  assert.deepEqual(R.rangedSkill("vehicle", []), { ok: true, skill: null, by: "system" }, "a group the book does not list");
});

test("untrainedRefusal: why the line did nothing, the book's page, and what the NPC can attack with", () => {
  assert.match(R.untrainedRefusal("Goblin", "Bow", "Ranged (Bow)", ["Hand Weapon", "Weapon"]),
    /^Goblin has no Ranged \(Bow\): .*own Specialisation \(Core p\. 297; .*\), so Goblin cannot shoot the Bow\. Goblin can attack with: Hand Weapon, Weapon\.$/);
  assert.match(R.untrainedRefusal("Goblin", "Bow", "Ranged (Bow)", []), /cannot shoot the Bow\.$/);
});

// WFRP4e 10.1.2's WeaponModel and WeaponTest, the parts that pick the skill (wfrp4e.js 37331, 37088, 18609, read on the PC
// 2026-12-23)
function makeModel() {
  return class WeaponModel {
    constructor(name, group, label, actor, qualities) {
      Object.assign(this, { weaponGroup: { value: group }, WeaponGroup: label, skill: { value: `Ranged (${label})` }, own: qualities, parent: { name, actor } });
    }
    getSkillToUse(actor) {
      actor = actor || this.parent.actor;
      const skills = actor?.itemTags.skill || [];
      return skills.find((x) => x.name.toLowerCase() == this.skill.value.toLowerCase())
        ?? skills.find((x) => x.name.toLowerCase().includes(`(${this.WeaponGroup.toLowerCase()})`));
    }
    get skillToUse() { return this.getSkillToUse(this.parent.actor); }
    get qualities() { return !this.skillToUse && this.parent.actor.type != "vehicle" ? [] : this.own; }
  };
}
const target = (w, actor) => w.getSkillToUse(actor)?.total.value ?? actor.bs;
const who = (skills, bs = 45) => ({ type: "npc", bs, itemTags: { skill: skills.map(([name, value]) => ({ name, total: { value } })) } });

test("wrapSkillToUse: Ranged (Engineering) shoots Blackpowder and Explosives with their Qualities; the rest is the system's", () => {
  const Model = makeModel();
  const engineer = who([["Lore (Engineering)", 70], ["Ranged (Engineering)", 50]]), plain = who([["Lore (Engineering)", 70]]);
  const pistol = (a) => new Model("Pistol", "blackpowder", "Blackpowder", a, ["pistol"]), bomb = (a) => new Model("Bomb", "explosives", "Explosives", a, ["blast"]);
  assert.equal(target(pistol(engineer), engineer), 45, "the system alone: Ballistic Skill");
  assert.deepEqual(pistol(engineer).qualities, [], "the system alone: an untrained user's, no Qualities");
  assert.equal(R.wrapSkillToUse(Model), true);
  assert.equal(R.wrapSkillToUse(Model), false, "once");
  assert.equal(target(pistol(engineer), engineer), 50);
  assert.deepEqual(pistol(engineer).qualities, ["pistol"], "without penalty (Core p. 297)");
  assert.equal(target(bomb(engineer), engineer), 50);
  assert.deepEqual(bomb(engineer).qualities, ["blast"]);
  assert.equal(target(pistol(plain), plain), 45, "a Lore is no Ranged skill");
  const tradesman = who([["Trade (Explosives)", 35], ["Ranged (Engineering)", 50]]);
  assert.equal(target(bomb(tradesman), tradesman), 50, "the system's own second look takes a Trade (Explosives): Engineering comes first");
  const trade = who([["Trade (Explosives)", 35]]);
  assert.equal(target(bomb(trade), trade), 35, "with no Ranged skill at all, the system's answer stands");
  const both = who([["Ranged (Engineering)", 50], ["Ranged (Blackpowder)", 40]]);
  assert.equal(target(pistol(both), both), 40, "its own skill first");
  const xbow = new Model("Crossbow", "crossbow", "Crossbow", engineer, ["impale"]);
  assert.equal(target(xbow, engineer), 45, "a Crossbow with no skill: Ballistic Skill, the system's");
  assert.deepEqual(xbow.qualities, [], "and it loses its Qualities (Core p. 297)");
  const craft = { type: "vehicle", itemTags: { skill: [] } }, gun = new Model("Steam Gun", "blackpowder", "Blackpowder", craft, ["blast"]);
  assert.equal(target(gun, engineer), 50, "a craft's gun fired by someone aboard: their own Ranged (Engineering)");
  assert.equal(new Model("Pistol", "blackpowder", "Blackpowder", null, []).getSkillToUse(), undefined, "an item no one owns");
});

test("the i18nInit hook (before any actor is prepared) wraps the system's weapon model, and says so when there is nothing to wrap", () => {
  const Model = makeModel(), warned = [], warn = console.warn;
  globalThis.CONFIG = { Item: { dataModels: { weapon: Model } } };
  assert.equal(globalThis.MalusRangedSkill.wrapped(), false);
  assert.deepEqual(Object.keys(hooks), ["i18nInit"], "not setup: every actor is prepared by then");
  hooks.i18nInit();
  assert.equal(globalThis.MalusRangedSkill.wrapped(), true);
  globalThis.CONFIG = { Item: { dataModels: { weapon: class {} } } };
  console.warn = (...a) => warned.push(a.join(" "));
  try { hooks.i18nInit(); } finally { console.warn = warn; }
  assert.match(warned.join(), /no getSkillToUse/);
  delete globalThis.CONFIG;
});
