// Shared by the PC tests of what hits more than one (issue #178): test-areas.mjs (spells and prayers, Build 1) and
// ../fight-rules/test-area-attacks.mjs (creatures and guns, Build 2): the hub cleared, the test's own fighters put on the
// squares of a free block and made whole again, a fight on the tracker for them, spells from the packs with a Casting
// Number of 0. Run the scripts from the clone's top folder.
import { inPage } from "../fight-engine/fight-lib.mjs";

// the fighters put on squares of the block: {name: [column, row]}; the others of ours go to its far corner's column
// (again for whoever did not get there: their square was still another's, and the stacking watcher stepped one aside)
export const standOn = (blk, at, hide = []) => inPage(async ({ at, blk, hide }) => {
  const hub = window.__ft.hub();
  let out = [];
  for (let pass = 0; pass < 4; pass++) {
    const off = () => Object.entries(at).filter(([name, [c, r]]) => { const t = hub.tokens.find((x) => x.name === name); return !t || Math.hypot(t._source.x - blk.x - c * blk.gs, t._source.y - blk.y - r * blk.gs) > 2; });
    for (const [name, [c, r]] of pass ? off() : Object.entries(at)) {
      const t = hub.tokens.find((x) => x.name === name);
      if (!t) continue;
      if (t.hidden !== hide.includes(name)) await t.update({ hidden: hide.includes(name) });
      await window.__ft.place(t, blk.x + c * blk.gs, blk.y + r * blk.gs);
    }
    await window.__ft.sleep(1200);          // the watcher looks 400 ms after the last move
    out = off().map(([name, [c, r]]) => `${name} is not at ${c}, ${r}`);
    if (!out.length) break;
  }
  return out;
}, { at, blk, hide });
// The hub's own people out of the way: a hireling follows the copy into the block, and a vortex goes over whoever stands
// there. Hidden and told to stay (a hireling follows without a routine of its own; "stay" holds them all); backToStart
// shows them again (the hub's flags fightTestHid and fightTestWas), and the sandbox reset makes them anew.
export const clearHub = (ours) => inPage(async ({ ours }) => {
  const hub = window.__ft.hub(), kept = {}, all = hub.tokens.filter((t) => !ours.includes(t.name));
  for (const t of all) {
    const st = t.getFlag("world", "malusState") ?? {};
    if (!globalThis.MalusNPC?.routineOf?.(t)) continue;
    kept[t.id] = { routine: st.routine ?? null, stay: st.stay ?? null };
    await t.setFlag("world", "malusState", { ...st, routine: null, stay: true });
  }
  await window.__ft.sleep(3000);           // a walk already under way comes to its end before the block is picked
  const seen = all.filter((t) => !t.hidden);
  await hub.setFlag("world", "fightTestHid", [...new Set([...(hub.getFlag("world", "fightTestHid") ?? []), ...seen.map((t) => t.id)])]);
  await hub.setFlag("world", "fightTestWas", { ...Object.fromEntries(seen.map((t) => [t.id, { x: t._source.x, y: t._source.y }])), ...(hub.getFlag("world", "fightTestWas") ?? {}) });
  if (seen.length) await hub.updateEmbeddedDocuments("Token", seen.map((t) => ({ _id: t.id, hidden: true })));
  return { kept, names: seen.map((t) => t.name) };
}, { ours });
export const routinesBack = (kept) => inPage(async ({ kept }) => { const hub = window.__ft.hub(); for (const [id, was] of Object.entries(kept)) { const t = hub.tokens.get(id); if (t) await t.setFlag("world", "malusState", { ...(t.getFlag("world", "malusState") ?? {}), ...was }); } return true; }, { kept });
// every one of ours whole again, no Condition or effect on them but what they came with
export const wholeAgain = ({ names, W, pcs }) => inPage(async ({ names, W, pcs }) => {
  const hub = window.__ft.hub(), track = [];
  for (const n of names) {
    const a = hub.tokens.find((x) => x.name === n)?.actor;
    if (!a) continue;
    const fx = a.effects.filter((e) => !(window.__arKeep?.[n] ?? []).includes(e.id)).map((e) => e.id);
    if (fx.length) await a.deleteEmbeddedDocuments("ActiveEffect", fx);
    const crits = (a.itemTypes?.critical ?? []).map((i) => i.id);
    if (crits.length && !pcs.includes(n)) await a.deleteEmbeddedDocuments("Item", crits);
    await a.update({ "system.status.wounds.value": pcs.includes(n) ? a.system.status.wounds.max : W });
    track.push(a.uuid);
  }
  await window.__ft.sleep(500);
  window.__ft.track(track);
  return track.length;
}, { names, W, pcs });
// a fight on the tracker for these, in this order. -> {id, turns}
export const startFight = (names) => inPage(async ({ names }) => {
  const hub = window.__ft.hub();
  for (const c of game.combats.filter((c) => c.getFlag("world", "fightTest"))) await c.delete();
  const c = await Combat.create({ scene: hub.id, active: true, flags: { world: { fightTest: true } } });
  const toks = names.map((n) => hub.tokens.find((t) => t.name === n));
  const made = await c.createEmbeddedDocuments("Combatant", toks.map((t) => ({ tokenId: t.id, sceneId: hub.id, actorId: t.actorId })));
  for (const [i, cb] of made.entries()) await c.setInitiative(cb.id, 40 - i * 5);
  await c.startCombat();
  await window.__ft.sleep(1500);
  return { id: c.id, turns: c.turns.map((t) => t.name) };
}, { names });
// (and a round counter opened over what this test did: the set-up refuses to start where one already runs)
export const endFight = () => inPage(async () => { const mine = game.combats.filter((c) => c.getFlag("world", "fightTest") || (c.scene?.id === window.__ft.hub().id && c.getFlag("malus-narrator", "counter"))); for (const c of mine) await c.delete(); await window.__ft.sleep(1000); return mine.length; });
// the test's own people on the hub beside the foe: Core "Human"s cast hidden, W Wounds each, and what effects they came with
// kept for wholeAgain (window.__arKeep). -> {name: {side, max}} or {error}
export const castHumans = ({ names, foe, pcs, friends, W }) => inPage(async ({ names, foe, pcs, friends, W }) => {
  const hub = window.__ft.hub(), missing = names.filter((n) => !hub.tokens.some((t) => t.name === n));
  if (missing.length) await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: missing.map((n) => ({ name: "Human", as: n, at: "centre", hidden: true, side: friends.includes(n) ? "friendly" : "hostile" })) } });
  for (let i = 0; i < 40 && names.some((n) => !hub.tokens.some((t) => t.name === n)); i++) await window.__ft.sleep(250);
  window.__arKeep = {};
  const out = {};
  for (const n of [foe, ...names]) {
    const t = hub.tokens.find((x) => x.name === n);
    if (!t) { out.error = `no ${n} on the hub`; return out; }
    await t.actor.update({ "system.settings.autoCalc.wounds": false, "system.status.wounds.max": W, "system.status.wounds.value": W });
    window.__arKeep[n] = t.actor.effects.map((e) => e.id);
    out[n] = { side: t.disposition, max: t.actor.system.status.wounds.max };
  }
  for (const pc of pcs) window.__arKeep[pc] = hub.tokens.find((x) => x.name === pc).actor.effects.map((e) => e.id);
  return out;
}, { names, foe, pcs, friends, W }, 120000);
// spells and prayers by name from the Core and Winds of Magic packs, memorized, Casting Number 0, on an actor whose
// Willpower is made 60. list: [[name, changes]]. -> {got: {name: item id}, wp, was: its Willpower modifier before, missing}
export const giveSpells = (id, uuid, list) => inPage(async ({ id, uuid, list }) => {
  const a = id ? game.actors.get(id) : fromUuidSync(uuid), key = (s) => String(s).toLowerCase().replace(/[\u2018\u2019]/g, "'"), got = {};
  const wp = a.system.characteristics.wp, was = a._source.system.characteristics.wp.modifier ?? 0;
  await a.update({ "system.characteristics.wp.modifier": was + 60 - wp.value });
  for (const p of game.packs.filter((p) => p.documentName === "Item" && ["wfrp4e-core", "wfrp4e-wom"].includes(p.metadata?.packageName))) {
    for (const e of await p.getIndex({ fields: ["type"] })) {
      const one = list.find(([n]) => key(n) === key(e.name));
      if (!one || got[one[0]] || !["spell", "prayer"].includes(e.type)) continue;
      const d = (await p.getDocument(e._id)).toObject(); delete d._id;
      foundry.utils.mergeObject(d, { system: { ...(e.type === "spell" ? { cn: { value: 0 }, memorized: { value: true } } : {}) } });
      foundry.utils.mergeObject(d, one[1] ?? {});
      const [m] = await a.createEmbeddedDocuments("Item", [d]);
      got[one[0]] = m.id;
    }
  }
  return { got, wp: a.system.characteristics.wp.value, was, missing: list.map(([n]) => n).filter((n) => !got[n]) };
}, { id, uuid, list }, 180000);
// a caster needs Language (Magick). -> "their own" | "given" | null (none in the Core pack)
export const giveMagick = (id) => inPage(async ({ id }) => {
  const A = game.actors.get(id);
  if (A.itemTypes.skill.some((s) => s.name === "Language (Magick)")) return "their own";
  for (const p of game.packs.filter((p) => p.documentName === "Item" && p.metadata?.packageName === "wfrp4e-core")) for (const e of await p.getIndex({ fields: ["type"] })) {
    if (e.type !== "skill" || !/^Language/.test(e.name)) continue;
    const d = (await p.getDocument(e._id)).toObject(); delete d._id; d.name = "Language (Magick)"; foundry.utils.setProperty(d, "system.advances.value", 25);
    await A.createEmbeddedDocuments("Item", [d], { skipSpecialisationChoice: true }); return "given";
  }
  return null;
}, { id });
