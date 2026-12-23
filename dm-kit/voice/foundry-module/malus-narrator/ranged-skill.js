// Malus Narrator: which skill shoots a ranged weapon (Ranged Weapon Groups, Core p. 297; issue #118, 2026-12-23).
//
// The book: "You cannot attempt a Ranged Test for a weapon you do not have the correct speciality for", save that Ranged
// (Engineering) covers Blackpowder and Explosives "without penalty", and a Crossbow or a thrown weapon can be shot on
// Ballistic Skill (it loses its Qualities and keeps its Flaws).
//
// WFRP4e 10.1.2 (WeaponModel.getSkillToUse, read on the PC 2026-12-23) finds the weapon's own skill, else any skill with
// the group in brackets (an engineer's Trade (Explosives) for a Bomb). With none it rolls any ranged weapon on Ballistic
// Skill and takes its Qualities away (the dialog's default still puts "Weapon Skill" on the card: fight.js rangedLabel).
// That is the book for a Crossbow or a thrown weapon. It is not the book for a gun or a bomb in the hands of someone with
// Ranged (Engineering), so getSkillToUse is wrapped here, in every window: asked for such a weapon with no Ranged skill of
// its own, it answers with Ranged (Engineering), and the test, its card and the weapon's Qualities (a Bomb's Blast)
// follow. Every other weapon gets the system's own answer. That an NPC with no skill cannot shoot at all is fight.js's
// (its "> Attack:" line is refused); a PC's sheet is left as the system has it.
// Loaded by narrator.js for every login. Tested in tools/test/ranged-skill.test.mjs; on the PC by
// dm-kit/build-test/fight-rules/test-fight-rules.mjs, parts g and t.

export const BUILD = "ranged weapon groups #118 (Engineering shoots Blackpowder and Explosives)";

const lc = (s) => String(s ?? "").trim().toLowerCase();
export const RANGED_SPEC = { blackpowder: "Blackpowder", bow: "Bow", crossbow: "Crossbow", engineering: "Engineering",
  entangling: "Entangling", explosives: "Explosives", sling: "Sling", throwing: "Throwing" };
const named = (skills, spec) => [...(skills ?? [])].find((k) => lc(k?.name) === lc(`Ranged (${spec})`)) ?? null;

// the Ranged (Engineering) that shoots a weapon of this group (Blackpowder, Explosives), or null
export const engineeringFor = (group, skills = []) => (["blackpowder", "explosives"].includes(lc(group)) ? named(skills, "Engineering") : null);

// May someone with these skills shoot a weapon of this group? group: the weapon's ("bow"); skills: anything with a name
// -> {ok, skill, by: own|engineering|bs|system} or {ok: false, need}
export function rangedSkill(group, skills = []) {
  const g = lc(group), spec = RANGED_SPEC[g];
  if (!spec) return { ok: true, skill: null, by: "system" };   // a group the book does not list: the system's own
  const own = named(skills, spec);
  if (own) return { ok: true, skill: own, by: "own" };
  const eng = engineeringFor(g, skills);
  if (eng) return { ok: true, skill: eng, by: "engineering" };
  if (g === "crossbow" || g === "throwing") return { ok: true, skill: null, by: "bs" };
  return { ok: false, need: `Ranged (${spec})` };
}
export const untrainedRefusal = (who, weapon, need, alts = []) => `${who} has no ${need}: a Ranged Test needs the weapon's own Specialisation (Core p. 297; only a Crossbow or a thrown weapon can be shot on Ballistic Skill without it, and Ranged (Engineering) covers Blackpowder and Explosives), so ${who} cannot shoot the ${weapon}.${alts.length ? ` ${who} can attack with: ${alts.join(", ")}.` : ""}`;

// Wrap Model.prototype.getSkillToUse (the system's WeaponModel). true when it was wrapped now.
export function wrapSkillToUse(Model) {
  const proto = Model?.prototype;
  if (typeof proto?.getSkillToUse !== "function" || proto.getSkillToUse.malusRanged) return false;
  const original = proto.getSkillToUse;
  const getSkillToUse = function (actor, ...rest) {
    const own = original.call(this, actor, ...rest);
    if (/^\s*ranged\b/i.test(own?.name ?? "")) return own;
    try {
      const a = actor || this.parent?.actor;
      return engineeringFor(this.weaponGroup?.value, a?.itemTags?.skill ?? a?.itemTypes?.skill) ?? own;
    } catch (e) { console.warn("Malus ranged | Ranged (Engineering)", e); return own; }
  };
  getSkillToUse.malusRanged = true;
  proto.getSkillToUse = getSkillToUse;
  return true;
}

// At i18nInit: the system sets its weapon model at init, and Foundry prepares every actor before it calls "setup" (v14
// game.mjs setupGame), when each weapon stores its Qualities by the skill found then. A wrap at setup would leave the
// guns and bombs already in the world untrained until something touched their owner.
globalThis.Hooks?.once?.("i18nInit", () => {
  try {
    if (!wrapSkillToUse(globalThis.CONFIG?.Item?.dataModels?.weapon)) console.warn("Malus ranged | the system's weapon model has no getSkillToUse() to wrap");
  } catch (e) { console.error("Malus ranged | could not wrap getSkillToUse", e); }
});
globalThis.MalusRangedSkill = { BUILD, rangedSkill, wrapped: () => !!globalThis.CONFIG?.Item?.dataModels?.weapon?.prototype?.getSkillToUse?.malusRanged };   // the PC step's test reads these
