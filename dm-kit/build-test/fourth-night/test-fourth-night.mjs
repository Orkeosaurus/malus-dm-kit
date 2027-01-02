// What the fourth practice night broke (issues #201, #219 to #222, played 2027-01-01): the PC step's test in Foundry, in the sandbox
// only, with no player in the game. The dice are set, the engines are quiet and the bridge keeps what it is sent (no DM turn): one
// sandbox copy a player owns against a Core "Human" cast as "Test Bandit" and a second one, "Test Thug". Its helpers are the third
// and the second night's.
//   node dm-kit/build-test/fourth-night/test-fourth-night.mjs [--only hidden,which,second,alone,gone] [--keep]
// Run from the clone's top folder, after the push is in. --keep: no sandbox reset.
//   hidden   #219: an Opposed Test against a hidden side: the DM's line says who won, and no number of that side's
//   which    #220: "Stealth" for one who has two kinds of it: nothing is rolled, the DM is asked once which it is
//   second   #221: Dual Wielder's second strike: none offered with nobody left in reach; the card's own button, pressed with the dead
//            foe still targeted, rolls nothing and leaves no -10; at another foe in reach it is offered and may be rolled
//   alone    #222: a Melee Skill rolled by itself in a fight is no attack, and both are told so
//   gone     #201: Fortune on a Skill goes to the DM though an undefended foe of before has left the map (last: it takes the Thug away)
// #202, #223 and the rest of #201 are the Python tests' and the next practice night's.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { FOE, sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart } from "../fight-engine/fight-lib.mjs";
import { post } from "../fresh-conversation/lib.mjs";

const KEEP = process.argv.includes("--keep"), THUG = "Test Thug", MODE = "tutorial";
const only = process.argv.includes("--only") ? String(process.argv[process.argv.indexOf("--only") + 1] ?? "").split(",").map((s) => s.trim()) : null;
const want = (k) => !only || only.includes(k);

const { prevScene } = await ready();
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before the test changes anything", bk);
} catch (e) { console.log(`FAIL world backup: ${e.message}`); process.exit(1); }
const before = await campaign();
const setup = await setupFight();
if (setup.error) { fail("0. set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const PC = setup.pc.token;
info(`the fight: ${PC} (${setup.pc.weaponName}) against ${setup.foe.name}, on ${setup.hub}`);
const quiet = (on) => ev(`(async () => { if (globalThis.MalusRoundEnd) MalusRoundEnd.quiet = ${on}; if (globalThis.MalusTests) { MalusTests.quiet = ${on}; await MalusTests.ask("quiet", ${on}); } if (globalThis.MalusRounds) MalusRounds.hold = true; return MalusFight.ask("quiet", ${on}); })()`, 20000);
await quiet(true);
// a roll of the copy's own would reach the DM: the bridge keeps it instead
const mute = (seconds) => post("/blows", { mode: MODE, set: "code", seconds, mute: true, clear: true });
check((await mute(1500))?.ok, "0. the bridge keeps what the test rolls, no DM turn");

// ---------- page helpers ----------
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const lines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0).map((l) => l.text);
const force = (list) => ev(`MalusFight.ask("force", ${JSON.stringify(list)})`, 15000);
async function line(t0, re, ms = 60000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { await sleep(1000); const l = (await lines(t0)).find((x) => re.test(x)); if (l) { await sleep(1500); return l; } }
  return null;
}
// everybody whole, no Condition, no Advantage, nothing owed by an Oops!; the order the copy, the Thug (if cast), the Bandit; the tracker on `turn`
const fresh = ({ turn = PC, round = null } = {}) => inPage(async ({ pc, turn, round, THUG }) => {
  const ft = window.__ft, c = game.combats.find((x) => x.getFlag("world", "fightTest")), C = game.actors.get(pc.id);
  for (const cb of c.combatants) {
    const a = cb.actor;
    if (!a) continue;
    const fx = a.effects.filter((e) => e.statuses?.size).map((e) => e.id), cr = (a.itemTypes?.critical ?? []).map((i) => i.id);
    if (fx.length) await a.deleteEmbeddedDocuments("ActiveEffect", fx);
    if (cr.length) await a.deleteEmbeddedDocuments("Item", cr);
    await a.update({ "system.status.wounds.value": a.system.status.wounds.max });
    await a.setAdvantage(0);
    const own = cb.actorId === pc.id;
    await cb.update({ defeated: false, initiative: own ? 60 : cb.name === THUG ? 50 : 40 });
    if (cb.getFlag("malus-narrator", "oops")) await cb.unsetFlag("malus-narrator", "oops");
  }
  if (C.flags?.oppose?.opposeMessageId) await C.clearOpposed?.();
  for (const t of [...game.user.targets]) t.setTarget(false, { releaseOthers: true });
  // a new Round, so nobody has acted
  await c.update({ round: round ?? c.round + 1, turn: 0 });
  await ft.sleep(1500);
  const i = c.turns.findIndex((x) => x.name === turn);
  if (i > 0) await c.update({ turn: i });
  await ft.sleep(1000);
  return { round: c.round, turn: c.combatant?.name, order: c.turns.map((t) => t.name) };
}, { pc: setup.pc, turn, round, THUG });
// what the copy holds, put away: [{id, offhand}], for takeUp. A PC's hands are full by the system's own rule, which refuses one
// weapon more ("You can't equip any more weapons.", PC run 1, 2027-01-01)
const putAway = () => inPage(async (pc) => {
  const a = game.actors.get(pc.id), on = a.itemTypes.weapon.filter((w) => w.system.isEquipped).map((w) => ({ id: w.id, offhand: !!w.system.offhand?.value }));
  for (const w of on) await a.items.get(w.id).update({ "system.equipped.value": false });
  return on;
}, setup.pc);
// the secondary hand in its own update: one that touches "equipped" puts a weapon back in the primary hand
const takeUp = (held) => inPage(async ({ pc, held }) => {
  const a = game.actors.get(pc.id);
  for (const w of held) { await a.items.get(w.id)?.update({ "system.equipped.value": true }); if (w.offhand) await a.items.get(w.id)?.update({ "system.offhand.value": true }); }
  return true;
}, { pc: setup.pc, held });
// a Core item on the copy, in hand (putAway first): {id} or {error}
const give = (what) => inPage(async ({ pc, what }) => {
  const a = game.actors.get(pc.id), pack = game.packs.get("wfrp4e-core.items"), e = pack ? (await pack.getIndex({ fields: ["type"] })).find((i) => i.type === what.type && i.name === what.name) : null;
  if (!e) return { error: `no ${what.type} "${what.name}" in the Core items` };
  const d = (await pack.getDocument(e._id)).toObject();
  delete d._id;
  let [it] = await a.createEmbeddedDocuments("Item", [d]);
  if (it.type === "weapon") {
    await it.update({ "system.equipped.value": true, ...(Number(it.system?.quantity?.value ?? 1) < 5 ? { "system.quantity.value": 5 } : {}) });   // (a throw spends one)
    if (what.offhand) await a.items.get(it.id).update({ "system.offhand.value": true });
    it = a.items.get(it.id);
  }
  await window.__ft.sleep(500);
  return { id: it.id, name: it.name, offhand: !!it.system?.offhand?.value };
}, { pc: setup.pc, what });
const drop = (...ids) => inPage(async ({ pc, ids }) => { const a = game.actors.get(pc.id), there = ids.filter((id) => id && a.items.get(id)); if (there.length) await a.deleteEmbeddedDocuments("Item", there); return there.length; }, { pc: setup.pc, ids });
// the copy's attack on a foe as the gold button rolls it, its die set
const attack = ({ roll, weapon = null, on = FOE }) => inPage(async ({ pc, on, roll, weapon }) => {
  const C = game.actors.get(pc.id), w = C.items.get(weapon ?? pc.weapon), prep = await MalusFight.prepare(C, w, on, { button: true });
  if (prep.why) return { error: prep.why };
  const t = await C.setupWeapon(w, { skipDialog: true, targets: prep.targets, fields: { modifier: prep.modifier ?? 0, rollMode: "publicroll" } });
  if (!t) return { stopped: true };
  t.preData.roll = roll;
  t.preData.hitloc = 50;
  await t.roll();
  return { aid: t.message?.id ?? t.context?.messageId, dual: !!t.result?.canDualWield };
}, { pc: setup.pc, on, roll, weapon });
// the token a number of squares from the copy, on free ground with no wall between; its spot before
const putOff = (name, squares) => inPage(async ({ pc, name, squares }) => {
  const ft = window.__ft, hub = ft.hub(), s = hub.grid?.size ?? 100, me = hub.tokens.find((t) => t.actorId === pc.id), it = hub.tokens.find((t) => t.name === name);
  if (!it) return { error: `no ${name}` };
  const from = { x: it.x, y: it.y }, mx = Math.round(me.x / s) * s, my = Math.round(me.y / s) * s;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = mx + dx * s * squares, y = my + dy * s * squares, r = hub.dimensions.sceneRect;
    if (x < r.x || y < r.y || x + s > r.x + r.width || y + s > r.y + r.height) continue;
    if (hub.tokens.some((o) => o.id !== it.id && Math.abs(o.x - x) < s && Math.abs(o.y - y) < s)) continue;
    await ft.place(it, x, y);
    await ft.sleep(1200);
    const a = hub.tokens.get(me.id), b = hub.tokens.get(it.id), ap = MalusNPC.apart?.(a, b) ?? {};
    if (squares > 1 ? !MalusNPC.inReach(a, b) : MalusNPC.inReach(a, b)) return { from, yards: ap.yards ?? null };
  }
  return { error: `no free square ${squares} from ${me.name} for ${name}`, from };
}, { pc: setup.pc, name, squares });
// "Test Thug" on the map beside the copy and on the tracker
const castThug = async () => {
  const r = await inPage(async ({ THUG }) => {
    const ft = window.__ft, hub = ft.hub(), c = game.combats.find((x) => x.getFlag("world", "fightTest"));
    let t = hub.tokens.find((x) => x.name === THUG);
    if (!t) {
      const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Human", as: THUG, at: "centre", hidden: true, side: "hostile" }] } }));
      for (let i = 0; i < 20 && !(t = hub.tokens.find((x) => x.name === THUG)); i++) await ft.sleep(250);
      if (!t) return { error: said };
    }
    await t.update({ hidden: false });
    if (!c.combatants.some((cb) => cb.tokenId === t.id)) await c.createEmbeddedDocuments("Combatant", [{ tokenId: t.id, sceneId: hub.id, actorId: t.actorId, initiative: 50 }]);
    return { id: t.id };
  }, { THUG });
  if (r.error) return r;
  const at = await putOff(THUG, 1);
  return at.error ? at : r;
};
const OPEN = 93, HIT = 4;      // no doubles: no Fumble, no Critical

// ---------- this test's own ----------
const firstName = PC.replace(/\s*\(Tutorial\)$/, "").split(/\s+/)[0];
// a Skill of the copy's, rolled with its die set; sl: then Fortune for +1 SL -> {took: does the fight engine keep each, alone}
const skill = (name, roll, { sl = false } = {}) => inPage(async ({ pc, name, roll, sl }) => {
  const C = game.actors.get(pc.id), E = await import("/modules/malus-narrator/fight.js"), took = [];
  const h = Hooks.on("wfrp4e:rollTest", (t) => { if (t.actor?.id === C.id) { try { took.push(!!E.engineTakes(t)); } catch (e) { took.push(`threw: ${e.message}`); } } });
  try {
    const t = await C.setupSkill(name, { skipDialog: true });
    t.preData.roll = roll;
    await t.roll();
    if (sl) { await C.update({ "system.status.fortune.value": 2 }); await (t.message?.system?.test ?? t).useFortune("addSL"); }
    await window.__ft.sleep(1000);
    return { took, alone: E.aloneSkill(t, name) };
  } catch (e) { return { error: e.message, took }; } finally { Hooks.off("wfrp4e:rollTest", h); }
}, { pc: setup.pc, name, roll, sl });

async function hidden() {
  for (const foeDie of [4, 95]) {
    const r = await inPage(async ({ pc, FOE, foeDie }) => {
      const C = game.actors.get(pc.id), t0 = Date.now();
      await MalusTests.ask("force", [foeDie]);
      const t = await C.setupSkill("Cool", { skipDialog: true });
      t.preData.roll = 50;
      await t.roll();
      const offer = { line: `> Test for the copy: Cool, against ${FOE}'s Cool, hidden`, at: t0, difficulty: "challenging", against: { who: FOE, test: "Cool" }, hidden: true };
      const said = await MalusTests.opposed(t, offer, { text: "The copy rolled Cool.", fields: { skill: "Cool", src: "test" } });
      let line = null;
      for (let i = 0; i < 40 && !line; i++) { await window.__ft.sleep(500); line = ((await MalusTests.ask("state")).rolls ?? []).filter((x) => x.src === "opposed" && x.at >= t0).at(-1)?.text ?? null; }
      return { said, line };
    }, { pc: setup.pc, FOE, foeDie });
    const told = (r.line ?? "").split("\n").slice(1).join(" ");
    check(/wins/.test(told) && /\(hidden: the Claude login's alone/.test(told), `hidden. the other side's die at ${foeDie}: the line says who won`, r);
    check(!!told && !/\d/.test(told.replace(/Core p\. \d+/g, "")), "hidden. and no number of that side's", told);
  }
}

async function which() {
  const made = [];
  try {
    const had = await inPage(async (pc) => {
      const C = game.actors.get(pc.id), one = C.itemTypes.skill.find((s) => /^stealth\b/i.test(s.name)) ?? C.itemTypes.skill[0], d = one.toObject();
      delete d._id;
      const made = await C.createEmbeddedDocuments("Item", ["Stealth (Test Woods)", "Stealth (Test Streets)"].map((name) => ({ ...d, name, system: { ...d.system, advances: { ...d.system.advances, value: 10 } } })));
      return made.map((i) => ({ id: i.id, name: i.name, adv: i.system.advances.value }));
    }, setup.pc);
    made.push(...had.map((x) => x.id));
    const ask = (text) => inPage(async ({ pc, text }) => {
      const t0 = Date.now(), rolls = game.messages.size;
      MalusOffers.feed({ role: "dm", text, t: t0 / 1000 });
      MalusOffers.feed({ role: "dm", text, t: t0 / 1000 });      // (the same reply, read again)
      await window.__ft.sleep(3000);
      return { lines: [...(MalusTests.lines ?? []), ...((await MalusTests.ask("state")).lines ?? [])].filter((l) => l.at >= t0).map((l) => l.text).filter((l, i, a) => a.indexOf(l) === i), rolled: game.messages.size - rolls };
    }, { pc: setup.pc, text });
    const two = await ask(`> Test for ${firstName}: Stealth, Challenging`);
    check(two.lines.length === 1 && /does not say which: .* has Stealth \(.+\) and Stealth \(/.test(two.lines[0]) && !two.rolled, "which. the DM is asked once which Stealth it is, and nothing is rolled", { had, two });
    const one = await ask(`> Test for ${firstName}: Stealth (Test Woods), Challenging`);
    check(!one.lines.length, "which. the line that names it asks nothing", one);
  } finally { await drop(...made); }
}

async function second() {
  const made = [], held = await putAway();
  try {
    for (const x of [{ type: "weapon", name: "Hand Weapon" }, { type: "weapon", name: "Dagger", offhand: true }, { type: "talent", name: "Dual Wielder" }]) {
      const r = await give(x);
      if (r.error) return fail(`second. set-up: ${x.name}`, r.error);
      made.push(r.id);
    }
    const nearly = () => inPage(async ({ FOE }) => { const c = game.combats.find((x) => x.getFlag("world", "fightTest")); await c.combatants.find((x) => x.name === FOE).actor.update({ "system.status.wounds.value": 1 }); return true; }, { FOE });
    const open = () => inPage((pc) => { const c = game.combats.find((x) => x.getFlag("world", "fightTest")); return MalusFight.strikeToCome(c, c.combatants.find((x) => x.actorId === pc.id).tokenId); }, setup.pc);
    // nobody else in reach
    await fresh();
    await nearly();
    let t0 = Date.now() - 500;
    await force([{ roll: OPEN }]);
    await attack({ roll: HIT, weapon: made[0] });
    const last = await line(t0, /Hit, /);
    check(last && !/Dual Wielder \(Core p\. 136\)/.test(last) && (await open()) === null, "second. the last foe in reach fell: no second strike is offered, and nobody waits for one", last ?? (await lines(t0)));
    // the Thug beside the copy too
    const T = await castThug();
    if (T.error) return fail("second. set-up: a second foe in reach", T.error);
    await fresh();
    await nearly();
    t0 = Date.now() - 500;
    await force([{ roll: OPEN }]);
    const a = await attack({ roll: HIT, weapon: made[0] }), l = await line(t0, /Hit, /);
    check(new RegExp(`at another foe in reach that they pick \\(${THUG}; ${FOE} is down\\)`).test(l ?? "") && (await open()) === "second", "second. another foe in reach: it is offered, and named", l ?? (await lines(t0)));
    const pressed = await inPage(async ({ pc, aid, FOE }) => {
      const C = game.actors.get(pc.id), hub = window.__ft.hub(), dead = hub.tokens.find((t) => t.name === FOE), warned = [], was = ui.notifications.warn;
      dead.object?.setTarget(true, { releaseOthers: true });
      await window.__ft.sleep(1000);
      const from = game.messages.contents.findIndex((m) => m.id === aid), n = game.messages.size;
      const b = game.messages.contents.slice(Math.max(0, from)).flatMap((m) => [...(document.querySelector(`[data-message-id="${m.id}"]`)?.querySelectorAll("a, button") ?? [])])
        .find((x) => /dual.?wield/i.test(`${x.textContent} ${x.dataset?.action ?? ""}`));
      ui.notifications.warn = function (m, ...x) { warned.push(String(m)); return was.call(this, m, ...x); };
      try { b?.click(); await window.__ft.sleep(4000); } finally { ui.notifications.warn = was; }
      return { button: !!b, targeted: [...game.user.targets].map((t) => t.name), rolled: game.messages.size - n, warned, minus: !!C.hasSystemEffect?.("dualwielder") };
    }, { pc: setup.pc, aid: a.aid, FOE });
    check(pressed.button && pressed.targeted[0] === FOE && !pressed.rolled && pressed.warned.some((w) => w.startsWith(`${FOE} is down, so no dice were rolled`) && w.includes(THUG)), "second. the card's button at the dead foe rolls nothing and says whom to point at", pressed);
    check(!pressed.minus && (await open()) === "second", "second. no -10 to defences stays, and the strike is still theirs", pressed);
    const there = await inPage(async ({ pc, THUG, dagger }) => {
      const C = game.actors.get(pc.id), t = window.__ft.hub().tokens.find((x) => x.name === THUG);
      t.object?.setTarget(true, { releaseOthers: true });
      await window.__ft.sleep(500);
      const test = await C.setupWeapon(C.items.get(dagger), { skipDialog: true, dualWieldOffhand: true, offhandReverse: 40 });
      for (const x of [...game.user.targets]) x.setTarget(false, { releaseOthers: true });
      return { made: !!test };
    }, { pc: setup.pc, THUG, dagger: made[1] });
    check(there.made, "second. at the Thug it is set up as ever", there);
  } finally { await drop(...made); await takeUp(held); }
}

async function alone() {
  await fresh();
  const name = await inPage((pc) => game.actors.get(pc.id).itemTypes.skill.find((s) => /^melee\b/i.test(s.name))?.name ?? null, setup.pc);
  if (!name) return fail("alone. set-up: the copy has a Melee Skill");
  const r = await skill(name, 30);
  check(!r.error && r.took[0] === false && /not an attack, and it cannot become one/.test(r.alone?.fact ?? "") && r.alone.player.includes(name), "alone. a Melee Skill by itself in a fight is no attack, and both are told so", r);
  const p = await skill("Perception", 30);
  check(!p.error && p.alone === null, "alone. any other Skill goes as ever", p);
}

async function gone() {
  const T = await castThug();
  if (T.error) return fail("gone. set-up: the Thug", T.error);
  await fresh();
  const t0 = Date.now() - 500;
  await inPage(async ({ THUG }) => { await window.__ft.hub().tokens.find((t) => t.name === THUG).actor.addCondition("surprised"); await window.__ft.sleep(1000); return true; }, { THUG });
  const a = await attack({ roll: HIT, on: THUG }), l = await line(t0, /did not defend/);
  if (!l) return fail("gone. set-up: a hit that nobody defended against", a.error ?? (await lines(t0)));
  const read = await inPage(async ({ THUG }) => {      // the Thug this test cast leaves the map, as a sandbox reset takes a foe away
    await window.__ft.hub().tokens.find((t) => t.name === THUG).delete();
    await window.__ft.sleep(1000);
    const m = [...game.messages.contents].reverse().find((x) => x.type === "opposed");
    try { return { reads: !!m?.system?.opposedTest }; } catch (e) { return { throws: e.message }; }
  }, { THUG });
  info(`gone. the old result's own reading, its foe gone: ${JSON.stringify(read)}`);
  const r = await skill("Perception", 30, { sl: true });
  check(!r.error && r.took.length === 2 && r.took.every((x) => x === false), "gone. Fortune on a Skill after it is the DM's to hear, both times", r);
}

try {
  for (const [k, part] of Object.entries({ hidden, which, second, alone, gone })) {
    if (!want(k)) continue;
    try { await part(); } catch (e) { fail(`${k}. the part ran to its end`, e?.message ?? String(e)); }
  }
} finally {
  await quiet(false).catch(() => {});
  await post("/blows", { mode: MODE, set: "code", seconds: 0 }).catch(() => {});
  await post("/digest", { mode: MODE, clear: true }).catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}
const after = await campaign();
check(JSON.stringify(after) === JSON.stringify(before), "9. the campaign's own characters are as they were");
finish();
