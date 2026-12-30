// What the PC tests on water share (river boats #131 Build 3, boats at sea #132 Build 3): vehicles/test-boats.mjs and
// sailing/test-sea-map.mjs. How a boat stands on her map and on her sheet, a boat made whole again at a square, the copies put
// aboard by their own players' buttons, an attack line with its dice, the river barge's ready map as a deck, and a step that
// starts with everything set back. The start and the end of a run are vehicle-lib.mjs's.
import { sleep, fail, info, ev, inPage } from "../fight-engine/fight-lib.mjs";
import { dropOwed, endFight, forceHere, forceTable, J, look, MODE, named, put, SM, sq, still, waitFor, wheels, whole } from "./vehicle-lib.mjs";

// T: what begin() gave; KEY, DECK: the test's own keys of its water and of the deck; PLACE: the deck's name; everyone: () => the
// tokens a step mends first; only: the steps asked for by number, or null for all
export function onTheWater({ T, KEY, DECK, PLACE, everyone, only = null }) {
  const { D, H, PD, PH } = T, ids = [D.id, H.id];
  const onMap = (key, fn, arg = {}, ms) => inPage(fn, { key, ...arg }, ms);
  const onWater = (fn, arg, ms) => onMap(KEY, fn, arg, ms);
  // how a boat stands: her sheet's state and Wounds, who is aboard, what is on her sheet
  const boatOf = (id, key = KEY) => onMap(key, ({ key, id }) => {
    const v = window.__vt.scene(key).tokens.get(id), a = v.actor, w = a.system.status.wounds;
    return { name: v.name, st: MalusBoat.stateOf(a), w: Number(w.value), max: Number(w.max), t: Number(a.system.characteristics.t.value), items: a.items.map((i) => i.name), ablaze: !!a.hasCondition?.("ablaze"),
      aboard: MalusBoat.aboard(v).map((t) => t.name), driver: MalusAboard.driver(v)?.id ?? null, gone: !!v.hidden && !!v.flags?.world?.malusState?.gone };
  }, { id });
  const bodyOf = (id, key = KEY) => onMap(key, ({ key, id }) => { const t = window.__vt.scene(key).tokens.get(id), a = t.actor; return { w: Number(a.system.status.wounds.value), tb: Number(a.system.characteristics.t.bonus), aboard: t.flags?.world?.malusAboard?.craft ?? null, swim: t.flags?.world?.malusSwim ?? null }; }, { id });
  // the counter everyone sees for a boat that fills
  const counter = (name) => inPage((n) => [...(globalThis.clockDatabase?.values?.() ?? [])].filter((c) => c.name.includes(n)).map((c) => ({ value: c.value, max: c.max }))[0] ?? null, `The boat is filling (${name})`);
  // dice for what the DM Helper's travel throws, which runs in this login; wheels() sets the table's window's
  const diceHere = (dice) => ev(`MalusVehicle.test.table({ dice: ${J(dice)} }).dice`);
  // what the boats told the DM since t0, from the table's window's own log of it (aboard.js tell)
  const heard = (t0, re, ms = 30000) => waitFor(async () => ((await ev(`MalusTests.ask("state")`, 20000)).log ?? []).filter((x) => x.at >= t0 && /^aboard told /.test(x.what)).map((x) => String(x.what).slice(12)).find((x) => re.test(x)) ?? null, ms, 1000);
  const engineLines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0).map((l) => String(l.text));
  // an attack line in the table's window with its dice, and those of where the blow lands -> the engine's line
  const strike = async (line, dice, lands = []) => {
    await sleep(500);
    const t0 = Date.now();
    await wheels({ dice: lands });
    await ev(`MalusFight.ask("force", ${J(dice.map((roll) => ({ roll })))})`, 15000);
    const r = await ev(`MalusFight.ask("attack", ${J({ line, mode: MODE })})`, 60000).catch((e) => ({ error: e.message }));
    const told = await waitFor(async () => (await engineLines(t0)).find((x) => / attacked | shot at |did nothing|could not/.test(x)) ?? null, 45000, 1000) ?? "";
    await ev(`MalusFight.ask("force", [])`, 15000);
    await wheels({ dice: [] });
    info(`   ${line} (${dice.join(", ")}; ${lands.join(", ")}) -> ${told || J(r)}`);
    return told;
  };
  // a boat whole and afloat again at this square of the river, facing east; those aboard come with her
  const ready = async (id, c, r) => {
    await onWater(async ({ key, id, c, r }) => {
      const s = window.__vt.scene(key), v = s.tokens.get(id), a = v.actor, code = () => ({ malusStack: true, malusMount: true, malusAboard: true, animate: false });   // new each time: Foundry writes a token's move on them, once
      if (a.hasCondition?.("ablaze")) await a.removeCondition("ablaze", a.hasCondition("ablaze").conditionValue ?? 1);
      const crits = a.items.filter((i) => ["critical", "injury"].includes(i.type)).map((i) => i.id);
      if (crits.length) await a.deleteEmbeddedDocuments("Item", crits);
      await a.update({ "system.status.wounds.value": Number(a.system.status.wounds.max), "flags.world.-=malusBoat": null });
      await v.update({ hidden: false, "flags.world.malusState.gone": false }, code());
      await v.update(window.__vt.px(s, c, r), code());
      await MalusVehicle.test.turn(s.id, id, "e");
      await v.update(window.__vt.px(s, c, r), code());
      for (const x of [...(globalThis.clockDatabase?.values?.() ?? [])].filter((x) => x.name === `Sandbox: The boat is filling (${v.name})`)) await globalThis.clockDatabase.delete(x.id);
      await window.__vt.sleep(800);
      return true;
    }, { id, c, r });
    const l = await still(id);
    if (l.face !== "e" || J(sq(l.v)) !== J([c, r])) throw new Error(`${l.v.name} could not be made ready at ${c}, ${r}: ${J(l)}`);
    return l;
  };
  // the copies aboard a boat by the bank, by their own players' buttons: D at the oars (hand: "btiller" for the tiller, null for
  // neither), H beside
  const crewUp = async (id, { h = true, hand = "boars" } = {}) => {
    for (const [X, P, wanted, c] of [[D, PD, true, 0], [H, PH, h, 2]]) {
      const l = await look(id), on = l.people.some((t) => t.id === X.token), [bc, br] = sq(l.v);
      if (on === wanted) continue;
      if (wanted) await put(X.token, bc + c, br - 1);
      await P.press(X.id, wanted ? "getin" : "getoff", id);
    }
    if (hand && (await look(id)).driver !== D.token) await waitFor(async () => { await PD.press(D.id, hand, id); return (await look(id)).driver === D.token; }, 15000, 1000);
    const l = await waitFor(async () => { const x = await look(id); return x.people.some((t) => t.id === D.token) && x.people.some((t) => t.id === H.token) === h && (!hand || x.driver === D.token) ? x : null; }, 15000);
    if (!l) throw new Error(`the copies are not in their seats: ${J(await look(id))}`);
    await waitFor(() => PD.owns(id), 10000);
    return still(id);
  };
  const refusedOf = async (P) => (await P.refused())?.line ?? "";

  // boats' sheets that earlier casts left in the sandbox go to the bin, so that a run casts new ones by the code it tests
  const binCasts = (by) => inPage(async (by) => { const out = []; for (const a of game.actors.filter((x) => x.type === "vehicle" && x.folder?.name === "Sandbox cast" && x.getFlag("world", "sandbox") && !x.getFlag("world", "buildBin") && !x.getFlag("world", "malusVehicle")?.owner && MalusBoat.engine.boatOf(x.name))) out.push(await window.__vt.binActor(a, by)); return out; }, by);
  // everything set back before a step: nothing owed, no dice waiting, nobody hurt or in the water, no fight on
  const calm = async () => {
    await endFight();
    await wheels({ dice: [], mishaps: [] });
    await diceHere([]);
    await forceTable([]);
    await forceHere([]);
    await ev(`MalusFight.ask("force", [])`, 15000);
    const owed = await dropOwed(ids), mended = await whole(everyone());
    await onWater(async ({ key, ids }) => { for (const t of ids.map((id) => window.__vt.scene(key).tokens.get(id)).filter((t) => t?.flags?.world?.malusSwim)) await t.update({ "flags.world.-=malusSwim": null }, { malusMount: true }); return true; }, { ids: everyone() });
    if (owed.length || mended.length) info(`   set back: ${[...mended, ...owed.map((x) => `${x} dropped`)].join("; ")}`);
  };
  const step = async (n, what, fn) => {
    if (only && !only.includes(n)) return;
    info(`---------- ${n}. ${what} ----------`);
    try { await calm(); await fn(); } catch (e) { fail(`${n}. the step stopped (${what})`, String(e?.stack ?? e).slice(0, 700)); }
  };
  const cast = async (who) => { const r = await SM({ action: "cast", who: [{ hidden: false, ...who }] }); info(`   cast: ${r.split("\n")[0].slice(0, 400)}`); return waitFor(() => named(who.as), 10000); };
  // what this build's code wrote down as failed in the table's window since this run began; re: whose lines count of the tests' log
  const failures = async (re) => [...((await wheels()).log ?? []).filter((x) => x.what === "failed"), ...((await ev(`MalusTests.ask("state")`, 20000)).log ?? []).filter((x) => /failed|threw/i.test(x.what) && re.test(x.what) && !/Test/.test(x.what))].filter((x) => !(x.at < T.startedAt));
  // a skill of the Core items on an NPC's sheet, so that they can do the work
  const teach = (id, skills) => onWater(async ({ key, id, skills }) => {
    const a = window.__vt.scene(key).tokens.get(id).actor, p = game.packs.get("wfrp4e-core.items"), idx = [...await p.getIndex({ fields: ["type"] })], out = [];
    for (const [name, n] of Object.entries(skills)) {
      let i = a.itemTypes.skill.find((x) => x.name.toLowerCase().split(" (")[0] === name.toLowerCase());
      if (!i) {
        const e = idx.find((x) => x.type === "skill" && x.name.toLowerCase().split(" (")[0].trim() === name.toLowerCase());
        if (!e) return { error: `no ${name} in the Core items` };
        const d = (await p.getDocument(e._id)).toObject();
        delete d._id; d.name = name; foundry.utils.setProperty(d, "system.advances.value", n);
        [i] = await a.createEmbeddedDocuments("Item", [d], { skipSpecialisationChoice: true });
      } else await i.update({ "system.advances.value": n }, { skipExperienceChecks: true });
      out.push(`${name} +${n}`);
    }
    return out;
  }, { id, skills });

  // a ready map (a river barge's, or the one named) as this boat's deck, shown to the table, the copies on it
  async function openDeck(name, { map = "river-barge", place = PLACE, key = DECK, at = undefined } = {}) {
    const said = await inPage(async (args) => String(await game.macros.getName("Scene Maker").execute({ args })), { space: "sandbox", action: "open", place, map, boat: name, at, card: false, mood: false }, 120000);
    info(`   open: ${said.replace(/\n/g, " | ").slice(0, 700)}`);
    const got = await inPage(async ({ place, key }) => { const s = game.scenes.find((x) => x.name === place && !x.getFlag("world", "buildBin")); if (!s) return null; await s.setFlag("world", "vehiclesTest", key); await window.__vt.sleep(1500); return { active: s.active, water: s.flags.world.sceneMaker?.water?.length ?? 0 }; }, { place, key });
    if (!got) { fail(`the map ${map} opens`, said); return null; }
    return { said, ...got };
  }
  const marker = (name) => onMap(DECK, ({ key, name }) => { const s = window.__vt.scene(key), v = s.tokens.find((t) => MalusVehicle.isDeck(t) && !t.hidden && t.name.includes(name)), a = v?.actor, st = a?.system.status, mv = a?.system.details.move; return v ? { id: v.id, name: v.name, x: v._source.x, y: v._source.y, gs: s.grid.size, w: v._source.width, h: v._source.height,
    sheet: { t: Number(a.system.characteristics.t.value), wounds: Number(st.wounds.max), now: Number(st.wounds.value), carries: Number(st.carries.max), sail: Number(mv.sail?.value), gc: Number(a.system.details.price?.gc) } } : null; }, { name });
  // a token of this deck set down so many squares from the marker
  const byTiller = (m, id, dc, dr) => onMap(DECK, async ({ key, id, x, y }) => { const t = window.__vt.scene(key).tokens.get(id); await t.update({ x, y }, { malusStack: true, malusMount: true, malusAboard: true, animate: false }); await window.__vt.sleep(800); return { x: t._source.x, y: t._source.y }; }, { id, x: m.x + dc * m.gs, y: m.y + dr * m.gs });
  const onDeck = (id) => onMap(DECK, ({ key, id }) => window.__vt.box(window.__vt.of(window.__vt.scene(key), id)), { id });

  return { onMap, onWater, boatOf, bodyOf, counter, diceHere, heard, strike, ready, crewUp, refusedOf, binCasts, calm, step, failures, cast, teach, openDeck, marker, byTiller, onDeck };
}
