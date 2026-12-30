// A practice fight's set-up by code (second practice fight night, 2026-12-30; brief
// project-files/briefs/practice-fight-night.md, part 2). In the night of 2026-12-29 misfires, scatter, Blasts and two weapons
// never came up: the DM was asked for the weapons once the fight was on, the PCs had no skill for them (a Bomb thrown untrained
// has no Blast), and a misfire is about one shot in twenty-five. So a scenario may say what its PCs have ("kit") and what a
// player's die shows ("dice"):
//
//   "kit":  {"pc1": {"skills": {"Ranged (Blackpowder)": 20}, "talents": ["Dual Wielder"],
//                    "weapons": [{"name": "Pistol", "hand": "main"}, {"name": "Pistol", "as": "Second Pistol", "hand": "off"}]}}
//   "dice": {"pc1": [{"on": "Pistol", "rolls": [100, 88]}]}
//
// "as": one more of the same weapon under its own name: a fired pistol is empty (Reload), and the system rolls no attack with it.
//
// windows.mjs writes each function out and runs it in a browser: kitFn in the hidden Claude login's page after the run's sandbox
// reset, diceFn in the stand-in's own page. So each stands alone: nothing outside its own body is in reach. Only sandbox copies are
// touched (a reset makes them again from the real sheets), and what was set is told in the night's report, never to the DM.
// Tested in tools/test/practice-kit.test.mjs; in Foundry by dm-kit/build-test/practice/try-kit.mjs.

// id: the sandbox copy; kit: {skills, talents, weapons} -> {given: [words]} or {error}
export async function kitFn(id, kit) {
  const a = game.actors.get(id), pack = game.packs.get("wfrp4e-core.items"), given = [];
  if (!a?.getFlag("world", "tutorialCopy") || a.getFlag("world", "tutorialMaster")) return { error: `${a?.name ?? id} is no sandbox copy` };
  if (!pack) return { error: "no wfrp4e-core.items pack" };
  // no window may ask anything on the hidden login (a skill given to a copy once hung it, 2026-12-19): the system's questions
  // are skipped, and an answer that does not come is given up on
  const quiet = { skipSpecialisationChoice: true, skipExperienceChecks: true };
  const within = (p, what) => {
    let timer;
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error(`${what}: no answer in 20 seconds`)), 20000); });
    return Promise.race([p, late]).finally(() => clearTimeout(timer));
  };
  const index = [...await pack.getIndex({ fields: ["type", "system.ammunitionType.value"] })];
  const lc = (s) => String(s ?? "").trim().toLowerCase();
  const own = (type, name) => a.items.find((i) => i.type === type && lc(i.name) === lc(name));
  const make = async (entry, change) => {
    const d = (await pack.getDocument(entry._id)).toObject();
    delete d._id;
    for (const [k, v] of Object.entries(change ?? {})) foundry.utils.setProperty(d, k, v);
    const [it] = await within(a.createEmbeddedDocuments("Item", [d], quiet), d.name);
    return it;
  };
  try {
    for (const [name, advances] of Object.entries(kit.skills ?? {})) {
      const has = own("skill", name);
      if (has) {
        if (Number(has.system.advances?.value ?? 0) < advances) await within(has.update({ "system.advances.value": advances }, quiet), name);
      } else {
        const base = lc(name.split("(")[0]);
        const e = index.find((i) => i.type === "skill" && lc(i.name) === lc(name)) ?? index.find((i) => i.type === "skill" && lc(i.name.split("(")[0]) === base);
        if (!e) return { error: `no ${name} skill in the Core items` };
        await make(e, { name, "system.advances.value": advances });
      }
      const total = Number(own("skill", name)?.system?.total?.value);
      if (!Number.isFinite(total)) return { error: `${name} totals ${own("skill", name)?.system?.total?.value}` };
      given.push(`${name} ${total}`);
    }
    for (const name of kit.talents ?? []) {
      if (!own("talent", name)) {
        const e = index.find((i) => i.type === "talent" && lc(i.name) === lc(name));
        if (!e) return { error: `no ${name} talent in the Core items` };
        await make(e);
      }
      given.push(name);
    }
    const weapons = kit.weapons ?? [];
    if (weapons.some((w) => w.hand)) {                     // hands free first: the system refuses a third weapon in hand
      for (const w of a.items.filter((i) => i.type === "weapon" && i.system?.equipped?.value)) await within(w.update({ "system.equipped.value": false }), w.name);
    }
    for (const w of weapons) {
      let it = own("weapon", w.as ?? w.name);
      if (!it) {
        const e = index.find((i) => i.type === "weapon" && lc(i.name) === lc(w.name));
        if (!e) return { error: `no ${w.name} in the Core items` };
        it = await make(e, w.as ? { name: w.as } : {});
      }
      const up = {}, group = it.system?.ammunitionGroup?.value;
      if (w.quantity) up["system.quantity.value"] = w.quantity;
      if (group && group !== "none") {
        let ammo = a.items.find((i) => i.type === "ammunition" && i.system?.ammunitionType?.value === group);
        if (!ammo) {
          const e = index.find((i) => i.type === "ammunition" && i.system?.ammunitionType?.value === group);
          if (!e) return { error: `no ${group} ammunition in the Core items` };
          ammo = await make(e, { "system.quantity.value": 12 });
        }
        up["system.currentAmmo.value"] = ammo.id;
      }
      if (it.system?.loading) Object.assign(up, { "system.loaded.value": true, "system.loaded.amt": 1 });
      if (w.hand) up["system.equipped.value"] = true;
      if (Object.keys(up).length) await within(it.update(up), it.name);
      it = a.items.get(it.id);
      // the hand in its own update: an update that touches "equipped" puts the weapon back in the primary hand
      if (w.hand && !!it.system?.offhand?.value !== (w.hand === "off")) await within(it.update({ "system.offhand.value": w.hand === "off" }), w.name);
      it = a.items.get(it.id);
      if (w.hand && !(it.system?.equipped?.value && !!it.system?.offhand?.value === (w.hand === "off"))) return { error: `the ${it.name} would not go in the ${w.hand} hand` };
      given.push(`${w.quantity ? `${w.quantity} ` : ""}${it.name}${w.hand ? ` (${w.hand} hand)` : ""}`);
    }
  } catch (e) { return { error: String(e?.message ?? e) }; }
  return { given };
}

// list: [{on, rolls}], the d100s this window's next tests of that skill or weapon show, in order; [] takes them all away.
// A defence with that weapon, and a roll the system set itself (Dual Wielder's second strike), stay as they are. Only the die is
// set: Foundry rolls it as ever, so the card, the target and all that follows are the game's own. -> how many roll classes heed it
export function diceFn(list) {
  const S = globalThis.MalusSetDice ??= { left: [], used: [], rolling: new WeakSet(), classes: 0 };
  S.left = (list ?? []).map((x) => ({ on: String(x.on).toLowerCase(), rolls: [...x.rolls] }));
  S.used = [];
  for (const C of Object.values(game.wfrp4e?.rolls ?? {})) {
    for (let p = C?.prototype; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) {
      if (!Object.prototype.hasOwnProperty.call(p, "rollDices") || p.rollDices.malusSet) continue;
      const own = p.rollDices;
      const rollDices = async function (...args) {
        const what = [this.item?.name, this.skill?.name, this.preData?.skillName, this.context?.title].filter(Boolean).join(" | ").toLowerCase();
        const mine = S.rolling.has(this) || this.context?.defending || this.actor?.isOpposing || Number.isFinite(parseFloat(this.preData?.roll)) ? null
          : S.left.find((x) => x.rolls.length && what.includes(x.on));
        if (!mine) return own.apply(this, args);
        const n = mine.rolls[0], was = CONFIG.Dice.randomUniform;
        CONFIG.Dice.randomUniform = () => { CONFIG.Dice.randomUniform = was; return 1 - (n - 0.5) / 100; };   // Foundry: face = ceil((1 - u) * faces)
        S.rolling.add(this);
        try { return await own.apply(this, args); }
        finally {
          CONFIG.Dice.randomUniform = was;
          S.rolling.delete(this);
          if (Number(this.result?.roll) === n) { mine.rolls.shift(); S.used.push({ on: this.item?.name ?? mine.on, roll: n, t: Date.now() / 1000 }); }
        }
      };
      rollDices.malusSet = true;
      p.rollDices = rollDices;
      S.classes++;
    }
  }
  return S.classes;
}

// the set dice that were rolled since the last look: [{on, roll, t}]. Each is told once: a window serves more than one run
export function diceUsedFn() {
  const S = globalThis.MalusSetDice, used = S?.used ?? [];
  if (S) S.used = [];
  return used;
}
