// Shared by magic's PC tests that need the sandbox hub to themselves (issue #176, test-summoning.mjs; the parts first written
// for test-areas.mjs): the hub's own people out of the way and back, fighters put on squares, a fight of this test's own,
// the end of a Round waited for. After ready() of ../fight-engine/fight-lib.mjs. Not a test itself.
import { sleep, inPage } from "../fight-engine/fight-lib.mjs";

// The hub's own people hidden and told to stay (a hireling follows without a routine of its own); backToStart shows them
// again (the hub's flags fightTestHid and fightTestWas), and the sandbox reset makes them anew. ours: names left alone
export const clearHub = (ours) => inPage(async ({ ours }) => {
  const hub = window.__ft.hub(), kept = {}, all = hub.tokens.filter((t) => !ours.includes(t.name));
  for (const t of all) {
    const st = t.getFlag("world", "malusState") ?? {};
    if (!globalThis.MalusNPC?.routineOf?.(t)) continue;
    kept[t.id] = { routine: st.routine ?? null, stay: st.stay ?? null };
    await t.setFlag("world", "malusState", { ...st, routine: null, stay: true });
  }
  await window.__ft.sleep(3000);           // a walk already under way comes to its end before a block is picked
  const seen = all.filter((t) => !t.hidden);
  await hub.setFlag("world", "fightTestHid", [...new Set([...(hub.getFlag("world", "fightTestHid") ?? []), ...seen.map((t) => t.id)])]);
  await hub.setFlag("world", "fightTestWas", { ...Object.fromEntries(seen.map((t) => [t.id, { x: t._source.x, y: t._source.y }])), ...(hub.getFlag("world", "fightTestWas") ?? {}) });
  if (seen.length) await hub.updateEmbeddedDocuments("Token", seen.map((t) => ({ _id: t.id, hidden: true })));
  return { kept, names: seen.map((t) => t.name) };
}, { ours });
export const routinesBack = (kept) => inPage(async ({ kept }) => { const hub = window.__ft.hub(); for (const [id, was] of Object.entries(kept)) { const t = hub.tokens.get(id); if (t) await t.setFlag("world", "malusState", { ...(t.getFlag("world", "malusState") ?? {}), ...was }); } return true; }, { kept });

// tokens put on squares of a block ({x, y, gs}): {name: [column, row]}; -> who did not get there. A token lent to a player is
// let through this window's guard first (hands.js allow)
export const stand = (blk, at) => inPage(async ({ at, blk }) => {
  const hub = window.__ft.hub();
  let out = [];
  for (let pass = 0; pass < 4; pass++) {
    const off = () => Object.entries(at).filter(([name, [c, r]]) => { const t = hub.tokens.find((x) => x.name === name && !x.hidden); return !t || Math.hypot(t._source.x - blk.x - c * blk.gs, t._source.y - blk.y - r * blk.gs) > 2; });
    for (const [name, [c, r]] of pass ? off() : Object.entries(at)) {
      const t = hub.tokens.find((x) => x.name === name && !x.flags?.world?.malusState?.gone);
      if (!t) continue;
      if (t.hidden) await t.update({ hidden: false });
      globalThis.MalusHands?.allow?.(t.id);
      await window.__ft.place(t, blk.x + c * blk.gs, blk.y + r * blk.gs);
    }
    await window.__ft.sleep(1200);          // the stacking watcher looks 400 ms after the last move
    out = off().map(([name, [c, r]]) => `${name} is not at ${c}, ${r}`);
    if (!out.length) break;
  }
  return out;
}, { at, blk });

// a fight of the test's own on the hub, the names in their order of Initiative
export const fight = (names) => inPage(async ({ names }) => {
  const hub = window.__ft.hub();
  for (const c of game.combats.filter((c) => c.getFlag("world", "fightTest"))) await c.delete();
  const c = await Combat.create({ scene: hub.id, active: true, flags: { world: { fightTest: true } } });
  const made = await c.createEmbeddedDocuments("Combatant", names.map((n) => hub.tokens.find((t) => t.name === n)).map((t) => ({ tokenId: t.id, sceneId: hub.id, actorId: t.actorId })));
  for (const [i, cb] of made.entries()) await c.setInitiative(cb.id, 60 - i * 5);
  await c.startCombat();
  await window.__ft.sleep(1500);
  return { id: c.id, turns: c.turns.map((t) => t.name) };
}, { names });
// (and a round counter opened over what this test did: the set-up refuses to start where one already runs)
export const endFight = () => inPage(async () => { const mine = game.combats.filter((c) => c.getFlag("world", "fightTest") || (c.scene?.id === window.__ft.hub().id && c.getFlag("malus-narrator", "counter"))); for (const c of mine) await c.delete(); await window.__ft.sleep(1000); return mine.length; });
// the tracker taken over the end of its Round; -> once the Round's own work is done
export async function overRound() {
  const r = await inPage(async () => {
    const c = game.combats.find((c) => c.getFlag("world", "fightTest")), ended = c.round;
    await c.nextRound();
    let done = false;
    for (let i = 0; i < 160 && !done; i++) { done = MalusRoundEnd.passes().some((p) => p.combatId === c.id && p.round === ended && p.done); if (!done) await window.__ft.sleep(500); }
    return { ended, done };
  }, null, 120000);
  await sleep(3500);                       // what follows on the Round's end takes its turn after it, in the table's window
  return r;
}
// one step at a time until the Round changes (or until a name, or any of these names, is up: which of a group holds its one
// turn is the tracker's to say) -> whose turns they were
export const steps = (until = null) => inPage(async ({ until }) => {
  const c = game.combats.find((c) => c.getFlag("world", "fightTest")), round = c.round, out = [c.combatant?.name];
  for (let i = 0; i < 30 && !until.includes(c.combatant?.name); i++) { await c.nextTurn(); await window.__ft.sleep(400); if (c.round !== round) break; out.push(c.combatant?.name); }
  return out;
}, { until: [].concat(until ?? []) });
export const boxes = () => inPage(() => [...(foundry.applications.instances?.values?.() ?? [])].filter((a) => a instanceof foundry.applications.api.DialogV2 || typeof a?.bypass === "function").map((a) => a.title ?? a.id));
// an item of the owned packs by name, put on an actor (uuid) as it is but for "more" -> its id | null
export const giveItem = (uuid, name, type, more = {}, as = null) => inPage(async ({ uuid, name, type, more, as }) => {
  const a = fromUuidSync(uuid), key = (s) => String(s).toLowerCase().replace(/[‘’]/g, "'").replace(/\s*\(\s*\)\s*$/, "");   // "Channelling ( )", too
  for (const p of game.packs.filter((p) => p.documentName === "Item" && /^wfrp4e-/.test(p.metadata?.packageName ?? ""))) for (const e of await p.getIndex({ fields: ["type"] })) {
    if (e.type !== type || key(e.name) !== key(name)) continue;
    const d = (await p.getDocument(e._id)).toObject(); delete d._id;
    if (as) d.name = as;
    foundry.utils.mergeObject(d, more);
    // a skill with advances they have already: the system puts the advances on that one and makes none (WFRP4e 10.1.2)
    const have = type === "skill" ? a.itemTypes.skill.find((s) => s.name === d.name) : null, was = have?.system.advances.value;
    const [m] = await a.createEmbeddedDocuments("Item", [d], { skipSpecialisationChoice: true });
    for (let i = 0; !m && have && have.system.advances.value === was && i < 20; i++) await window.__ft.sleep(100);
    return (m ?? have)?.id ?? null;
  }
  return null;
}, { uuid, name, type, more, as }, 120000);
