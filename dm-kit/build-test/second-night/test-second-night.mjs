// The second practice night's slips (issues #194 to #204, played 2026-12-30): the PC step's test in Foundry, in the sandbox
// only, with no player in the game. The dice are set and the engine is quiet (no DM turn): one sandbox copy a player owns
// against a Core "Human" cast as "Test Bandit", a second one, "Test Thug", and "Test Twin" twice.
//   node dm-kit/build-test/second-night/test-second-night.mjs [--only gone,dual,stop,reach,before,nothing,dodge,oops,blast,cast] [--keep]
// Run from the clone's top folder, after the push is in, every Gamemaster window reloaded and the Oops! table's world change
// file run (world-changes/2026-12-31-second-night-slips-oops-table.json). --keep: no sandbox reset.
//   gone     #194: the turn's attack was made with a weapon that is gone since: "> Combat: next" still goes on
//   dual     #195: a PC's first strike that opened a second one keeps their turn, and the DM is told of it
//   stop     #200: a second attack off a PC's sheet is stopped before its dice, with no error on the screen
//   reach    #197: a foe's melee attack at one out of reach is refused
//   before   #203 5: a foe attacked for before its turn is refused, or the tracker goes on when all before it are done
//   nothing  #203 3: a sheet roll at nobody whose turn ends is told as nothing
//   dodge    #203 4: a failed double on a defence is a Fumble with its Oops!
//   oops     #198, #199: the world's Oops! table by the book's numbers; acting last and the -10 kept by code
//   blast    #196, #203 9: a Blast reaches who stands there, though the one struck falls; an absent PC is spared
//   cast     #203 1 and 2: foes so many yards from a token, in its sight; a name takes its numbered ones along
// #201, #202 and #204 are proved by the Python tests and by the next practice night: none of them in it.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { FOE, sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart, giveRangedSkill } from "../fight-engine/fight-lib.mjs";
import { post } from "../fresh-conversation/lib.mjs";

const KEEP = process.argv.includes("--keep"), THUG = "Test Thug", TWIN = "Test Twin", MODE = "tutorial";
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
const quiet = (on) => ev(`(async () => { if (globalThis.MalusRoundEnd) MalusRoundEnd.quiet = ${on}; if (globalThis.MalusRounds) MalusRounds.hold = true; return MalusFight.ask("quiet", ${on}); })()`, 20000);
await quiet(true);

// ---------- page helpers ----------
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const lines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0).map((l) => l.text);
const force = (list) => ev(`MalusFight.ask("force", ${JSON.stringify(list)})`, 15000);
async function line(t0, re, ms = 60000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { await sleep(1000); const l = (await lines(t0)).find((x) => re.test(x)); if (l) { await sleep(1500); return l; } }
  return null;
}
// lines of the DM's, played by the table's window as a reply's are, and waited for
async function run(...text) {
  const orders = text.map((l) => ({ k: /combat/i.test(l) ? "combat" : "attack", line: l }));
  const st0 = await ev(`MalusFight.ask("runState")`, 15000);
  await ev(`MalusFight.ask("run", ${JSON.stringify({ mode: MODE, orders, beat: 0, wait: 45000 })})`, 15000);
  return { over: async (s = 60) => { for (let i = 0; i < s; i++) { await sleep(1000); if ((await ev(`MalusFight.ask("runState")`, 15000)).done > st0.done) return true; } return false; } };
}
const digest = async () => String((await post("/digest", { mode: MODE })).digest ?? "");
const clearDigest = () => post("/digest", { mode: MODE, clear: true });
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
const tracker = () => inPage(() => { const c = game.combats.find((x) => x.getFlag("world", "fightTest")); return { round: c.round, turn: c.combatant?.name, order: c.turns.map((t) => t.name) }; });
const steps = (n) => inPage(async (n) => { const c = game.combats.find((x) => x.getFlag("world", "fightTest")); for (let i = 0; i < n; i++) { await c.nextTurn(); await window.__ft.sleep(2000); } return { round: c.round, turn: c.combatant?.name, order: c.turns.map((t) => t.name) }; }, n);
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
// the copy's attack on the Bandit as the gold button rolls it, or (sheet) from the sheet at no target, its die set
const attack = ({ roll, sheet = false, weapon = null }) => inPage(async ({ pc, foe, roll, sheet, weapon }) => {
  const C = game.actors.get(pc.id), w = C.items.get(weapon ?? pc.weapon);
  let ctx = { skipDialog: true, skipTargets: true, fields: { rollMode: "publicroll" } };
  if (!sheet) {
    const prep = await MalusFight.prepare(C, w, foe.name, { button: true });
    if (prep.why) return { error: prep.why };
    ctx = { skipDialog: true, targets: prep.targets, fields: { modifier: prep.modifier ?? 0, rollMode: "publicroll" } };
  }
  const t = await C.setupWeapon(w, ctx);
  if (!t) return { stopped: true };
  t.preData.roll = roll;
  t.preData.hitloc = 50;
  await t.roll();
  const kept = sheet ? await MalusFight.sheetRoll(t, { targets: [] }) : null;
  return { aid: t.message?.id ?? t.context?.messageId, kept, dual: !!t.result?.canDualWield };
}, { pc: setup.pc, foe: setup.foe, roll, sheet, weapon });
// the player's defence against the attack on the copy, with Dodge; the hit is taken
const defend = (roll) => inPage(async ({ pc, roll }) => {
  const C = game.actors.get(pc.id);
  let hid = null;
  for (let i = 0; i < 80 && !hid; i++) { const id = C.flags?.oppose?.opposeMessageId, m = id ? game.messages.get(id) : null; if (m?.type === "handler" && !m.system?.opposedData?.resultMessageId) hid = id; else await window.__ft.sleep(250); }
  if (!hid) return null;
  const t = await C.setupSkill("Dodge", { skipDialog: true });
  t.preData.roll = roll;
  await t.roll();
  for (let i = 0; i < 40; i++) { await window.__ft.sleep(500); const st = game.messages.get(hid)?.getFlag("malus-narrator", "fight")?.state; if (st === "pending") { try { await MalusFight.choose(hid, "take"); } catch {} } if (["applied", "miss"].includes(st)) break; }
  return hid;
}, { pc: setup.pc, roll });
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
const MISS = 94, OPEN = 93, DODGED = 25, HIT = 4;      // no doubles: no Fumble, no Critical

async function gone() {
  const held = await putAway();
  try { await goneWith(); } finally { await takeUp(held); }
}
async function goneWith() {
  const d = await give({ type: "weapon", name: "Dagger" });
  if (d.error) return fail("gone. set-up: a Dagger", d.error);
  await fresh();
  const t0 = Date.now() - 500;
  await force([{ roll: DODGED }]);
  const a = await attack({ roll: MISS, weapon: d.id });
  check(a.aid && (await line(t0, /Miss:/)), "gone. an attack with the Dagger is told", a.error ?? (await lines(t0)));
  await drop(d.id);
  const read = await inPage((aid) => { try { const t = game.messages.get(aid)?.system?.test; return { item: t?.item?.name ?? null }; } catch (e) { return { throws: e.message }; } }, a.aid);
  info(`gone. its card, the Dagger gone: ${JSON.stringify(read)}`);
  const was = await tracker(), t1 = Date.now() - 500;
  await (await run("> Combat: next")).over();
  const is = await tracker(), bad = (await lines(t1)).filter((l) => /failed in Foundry/.test(l));
  check(was.turn !== is.turn && !bad.length, "gone. \"> Combat: next\" goes on, nothing failed", { was, is, bad });
}

async function dual() {
  const made = [], held = await putAway();
  try {
    for (const x of [{ type: "weapon", name: "Hand Weapon" }, { type: "weapon", name: "Dagger", offhand: true }, { type: "talent", name: "Dual Wielder" }]) {
      const r = await give(x);
      if (r.error) return fail(`dual. set-up: ${x.name}`, r.error);
      made.push(r.id);
    }
    const T = await castThug();   // a second foe in reach: with the first one down and nobody else there, no second strike is offered (#221)
    if (T.error) return fail("dual. set-up: a second foe in reach", T.error);
    await fresh();
    const t0 = Date.now() - 500;
    await force([{ roll: OPEN }]);
    const a = await attack({ roll: HIT, weapon: made[0] });
    check(a.dual, "dual. the system offers the second strike on the card", a);
    const l = await line(t0, /Hit, /);
    check(/Dual Wielder \(Core p\. 136\): .*'s player may strike again with the Dagger.*Turn is not over/.test(l ?? ""), "dual. the DM's line says that the second strike is still to come", l);
    await sleep(3000);
    check((await tracker()).turn === PC, "dual. the turn is still the copy's", await tracker());
    check((await inPage((pc) => { const c = game.combats.find((x) => x.getFlag("world", "fightTest")); return !!MalusFight.strikeToCome(c, c.turns.find((t) => t.actorId === pc.id)?.tokenId); }, setup.pc)), "dual. and code knows that a strike is open");
  } finally { await drop(...made); await takeUp(held); }
}

async function stop() {
  await fresh();
  await clearDigest();
  const t0 = Date.now() - 500;
  await inPage(() => {
    MalusFight.stopHere = true;
    window.__sn = { said: [], errors: [] };
    for (const k of ["info", "warn", "error"]) { const f = ui.notifications[k].bind(ui.notifications); window.__sn[k] = ui.notifications[k]; ui.notifications[k] = (m, ...x) => { window.__sn.said.push([k, String(m)]); return f(m, ...x); }; }
    window.__sn.onError = (e) => window.__sn.errors.push(String(e.reason?.message ?? e.message ?? e));
    window.addEventListener("error", window.__sn.onError);
    window.addEventListener("unhandledrejection", window.__sn.onError);
    return true;
  });
  try {
    await force([{ roll: DODGED }]);
    const a = await attack({ roll: MISS });
    check(a.aid && (await line(t0, /Miss:/)), "stop. the first attack is fought", a);
    const n = await inPage(() => game.messages.size), b = await attack({ roll: HIT });
    check(b.stopped, "stop. the second is stopped: no test is made", b);
    // as the sheet itself does it: a click on the weapon
    const click = await inPage(async (pc) => {
      const C = game.actors.get(pc.id), w = C.items.get(pc.weapon);
      try { const t = await C.setupWeapon(w); return { test: !!t, open: [...(foundry.applications.instances?.values?.() ?? [])].filter((x) => /WeaponDialog/i.test(x.constructor.name)).length }; } catch (e) { return { error: e.message }; }
    }, setup.pc);
    check(!click.error && !click.test && !click.open, "stop. nor does the sheet's own way open a dialog", click);
    await sleep(2500);
    const s = await inPage(() => ({ said: window.__sn.said, errors: window.__sn.errors, n: game.messages.size }));
    check(s.n === n, "stop. no card and no dice in the chat", { before: n, after: s.n });
    check(s.said.some(([, m]) => /Action this Round is made.*no dice were rolled/.test(m)), "stop. the player reads why", s.said);
    check(!s.errors.length && !s.said.some(([k]) => k === "error"), "stop. no error on the screen", s);
    const d = await digest();
    check((d.match(/Code stopped a second attack of/g) ?? []).length === 1, "stop. the DM's next digest says it, once", d);
  } finally {
    await inPage(() => {
      MalusFight.stopHere = false;
      for (const k of ["info", "warn", "error"]) ui.notifications[k] = window.__sn[k];
      window.removeEventListener("error", window.__sn.onError);
      window.removeEventListener("unhandledrejection", window.__sn.onError);
      return true;
    });
  }
}

async function reach() {
  await fresh({ turn: FOE });
  const off = await putOff(FOE, 5);
  if (off.error) return fail("reach. set-up: the Bandit 10 yards off", off.error);
  await sleep(1500);
  const t0 = Date.now() - 500;
  await (await run(`> Attack: ${FOE} on ${PC}`)).over();
  const l = (await lines(t0)).find((x) => /did nothing/.test(x));
  check(/out of reach of a melee attack/.test(l ?? ""), "reach. the attack from there is refused, with how far off", l ?? (await lines(t0)));
  info(`reach. ${l}`);
  const back = await putOff(FOE, 1);
  check(!back.error, "reach. the Bandit is beside the copy again", back);
}

async function beforeTurn() {
  const T = await castThug();
  if (T.error) return fail("before. set-up: a second foe", T.error);
  const f = await fresh({ turn: THUG });
  check(f.order.join() === [PC, THUG, FOE].join() && f.turn === THUG, "before. set-up: the copy, the Thug, the Bandit, and it is the Thug's turn", f);
  let t0 = Date.now() - 500;
  await (await run(`> Attack: ${FOE} on ${PC}`)).over();
  const l = (await lines(t0)).find((x) => /did nothing/.test(x));
  check(new RegExp(`${THUG}'s turn comes first`).test(l ?? ""), "before. the Bandit's attack on the Thug's turn is refused, naming whose turn it is", l ?? (await lines(t0)));
  check((await tracker()).turn === THUG, "before. and the tracker stands", await tracker());
  await inPage(async (THUG) => { const c = game.combats.find((x) => x.getFlag("world", "fightTest")); await c.turns.find((t) => t.name === THUG).actor.addCondition("surprised"); await window.__ft.sleep(800); return true; }, THUG);
  t0 = Date.now() - 500;
  await force([{ roll: MISS }]);
  const r = await run(`> Attack: ${FOE} on ${PC}`);
  await defend(DODGED);
  await r.over();
  check(await line(t0, new RegExp(`${FOE} attacked`), 15000), "before. with the Thug Surprised the same line is fought", await lines(t0));
  check((await tracker()).turn === FOE, "before. and the tracker has gone on to the Bandit", await tracker());
}

async function nothing() {
  const T = await castThug();
  if (T.error) return fail("nothing. set-up: a second foe beside the copy", T.error);
  await fresh();
  // Engaged with neither: code takes the one foe a fighter is Engaged with, before it counts those in reach (the part before left the Bandit's; PC run 1)
  await inPage(async () => { await game.combats.find((x) => x.getFlag("world", "fightTest")).unsetFlag("world", "malusEngaged"); await window.__ft.sleep(1000); return true; });
  await clearDigest();
  const a = await attack({ roll: MISS, sheet: true });
  check(a.kept?.case && !a.kept?.carried, "nothing. a sheet attack at no target, two foes in reach: the roll is at nobody", a);
  await steps(1);
  await sleep(2500);
  const d = await digest();
  check(new RegExp(`roll of ${MISS} on their turn was at nobody, and the turn is over: nothing came of it`).test(d), "nothing. the DM's next digest says that nothing came of it", d);
}

async function dodge() {
  await fresh();
  const t0 = Date.now() - 500;
  await force([{ roll: 99 }]);
  const a = await attack({ roll: HIT }), l = await line(t0, /Hit, /);
  check(a.aid && /defended with|dodge/i.test(l ?? ""), "dodge. the Bandit's defence is rolled: 99", l);
  const m = String(l ?? "").match(new RegExp(`${FOE} fumbled\\. Oops!, rolled (\\d+): ([^\\n]+)`));
  check(m, "dodge. it is a Fumble with its Oops! (Core p. 160)", l);
  if (m) {
    const w = await inPage(async ({ n, text }) => { const O = await import("/modules/malus-narrator/oops-engine.js"); return O.wordsFor(n, text); }, { n: Number(m[1]), text: m[2] });
    check(!w.own, `dodge. what is told is the book's result for ${m[1]}`, { told: m[2], w });
  }
}

async function oops() {
  const t = await inPage(async () => {
    const O = await import("/modules/malus-narrator/oops-engine.js"), T = game.tables.find((x) => x.getFlag("wfrp4e", "key") === "oops") ?? game.tables.getName("Oops! Table");
    if (!T) return { error: "no Oops! Table in the world" };
    return { name: T.name, rows: [10, 30, 50, 65, 75, 85, 95].map((n) => { const r = T.results.find((x) => x.range[0] <= n && n <= x.range[1]), text = String(r?.description || r?.text || r?.name || ""); return { n, right: !O.wordsFor(n, text).own, text: text.replace(/<[^>]*>/g, "").slice(0, 60) }; }) };
  });
  check(!t.error && t.rows.every((r) => r.right), "oops. the world's own Oops! table has every result at the book's numbers (the world change file)", t);
  const T = await castThug();
  if (T.error) return fail("oops. set-up: a second foe", T.error);
  const f = await fresh({ turn: THUG });
  const keep = (name, id) => inPage(async ({ name, id }) => {
    const K = await import("/modules/malus-narrator/fight.js"), hub = window.__ft.hub();
    return K.keepOops(hub.tokens.find((x) => x.name === name), id, { acted: true });
  }, { name, id });
  const k = await keep(THUG, "last");
  check(k?.round === f.round + 1, "oops. acting last is kept for the next Round", k);
  await steps(1);
  let s = await steps(1);
  await sleep(2500);
  s = await tracker();
  check(s.round === f.round + 1 && s.order.at(-1) === THUG && s.turn === PC, "oops. next Round the Thug is last on the tracker", s);
  s = await steps(3);
  await sleep(2500);
  s = await tracker();
  check(s.round === f.round + 2 && s.order.join() === f.order.join(), "oops. and the Round after it stands where it stood", s);
  const g = await fresh();
  const m = await keep(PC, "minus");
  check(m?.round === g.round + 1, "oops. the -10 is kept for the next Round's Action", m);
  const mod = () => inPage(async ({ pc, foe }) => {
    const C = game.actors.get(pc.id), w = C.items.get(pc.weapon), prep = await MalusFight.prepare(C, w, foe.name, { button: true });
    if (prep.why) return { error: prep.why };
    const t = await C.setupWeapon(w, { skipDialog: true, targets: prep.targets, fields: { rollMode: "publicroll" } });
    return { modifier: Number(t?.preData?.testModifier ?? NaN), marked: t?.preData?.options?.malusOops ?? null };   // never rolled
  }, { pc: setup.pc, foe: setup.foe });
  const a = await mod();
  await steps(3);
  const b = await mod();
  check(a.marked === null && b.marked === -10 && b.modifier === a.modifier - 10, "oops. an attack on that Turn is at -10, and this Round's was not", { now: a, next: b });
}

async function blast() {
  const T = await castThug();
  if (T.error) return fail("blast. set-up: a second foe", T.error);
  await fresh();
  const held = await putAway();
  try { await blastWith(); } finally { await takeUp(held); }
}
async function blastWith() {
  const b = await give({ type: "weapon", name: "Bomb" });
  if (b.error) return fail("blast. set-up: a Bomb", b.error);
  const had = await inPage((pc) => { const it = game.actors.get(pc.id).itemTypes.skill.find((i) => /^ranged \(explosives\)$/i.test(i.name)); return it ? { id: it.id, advances: Number(it.system?.advances?.value ?? 0) } : null; }, setup.pc);
  const k = await giveRangedSkill(setup.pc.uuid, "explosives", 40);      // (an untrained thrower's Bomb has no Blast, Core p. 294)
  if (k.error) { await drop(b.id); return fail("blast. set-up: the thrower's skill", k.error); }
  try {
    const off = await putOff(FOE, 4);      // 8 yards: the thrower stands outside the 5 yards of the Blast
    if (off.error) return fail("blast. set-up: the Bandit 8 yards off", off.error);
    // the Thug, and another player's copy who is not in the game nor on the tracker, beside the Bandit; the Bandit falls to anything
    const at = await inPage(async ({ pc, foe, THUG }) => {
      const ft = window.__ft, hub = ft.hub(), s = hub.grid?.size ?? 100, it = hub.tokens.get(foe.token), th = hub.tokens.find((t) => t.name === THUG);
      const other = hub.tokens.find((t) => t.actorId !== pc.id && t.actor?.type === "character" && t.actor?.hasPlayerOwner && !t.hidden) ?? null, home = other ? { x: other.x, y: other.y } : null;
      const beside = async (t) => {
        for (const [dx, dy] of [[0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0]]) {
          const x = Math.round(it.x / s) * s + dx * s, y = Math.round(it.y / s) * s + dy * s;
          if (hub.tokens.some((o) => o.id !== t.id && Math.abs(o.x - x) < s && Math.abs(o.y - y) < s)) continue;
          if (await ft.place(t, x, y)) return true;
        }
        return false;
      };
      const ok = await beside(th);
      if (other) await beside(other);
      await it.actor.update({ "system.status.wounds.value": 1 });
      await game.combats.find((x) => x.getFlag("world", "fightTest")).unsetFlag("world", "malusEngaged");
      await ft.sleep(1000);
      return { ok, other: other ? { id: other.id, name: other.name, home } : null };
    }, { pc: setup.pc, foe: setup.foe, THUG });
    check(at.ok, "blast. set-up: the Thug beside the Bandit", at);
    // where each token stands and where this window has it drawn, with its height, before and after the Bandit falls (#196: what moved was guessed)
    const stands = () => inPage(({ ids, THUG }) => window.__ft.hub().tokens.filter((t) => ids.includes(t.id) || t.name === THUG).map((t) => ({ name: t.name, wounds: Number(t.actor.system.status.wounds.value),
      saved: [t._source.x, t._source.y, t._source.elevation], drawn: [t.x, t.y, t.elevation] })), { ids: [setup.foe.token, at.other?.id], THUG });
    const was = await stands(), t0 = Date.now() - 500;
    await force([{ roll: OPEN }]);
    const a = await attack({ roll: HIT, weapon: b.id }), l = await line(t0, /Blast \d/, 90000);
    await sleep(2000);
    const is = await stands(), of = (list, n) => list.find((x) => x.name === n);
    info(`blast. before: ${JSON.stringify(was)}`);
    info(`blast. after: ${JSON.stringify(is)}`);
    check(a.aid && l, "blast. the Bomb strikes the Bandit and goes off", a.error ?? (await lines(t0)));
    check(of(is, FOE)?.wounds <= 0, "blast. the Bandit falls", of(is, FOE));
    check(of(is, THUG)?.wounds < of(was, THUG)?.wounds, "blast. and the Thug beside it is caught all the same", l);
    if (at.other) check(of(is, at.other.name)?.wounds === of(was, at.other.name)?.wounds && /their player is not in the game/.test(l ?? ""), `blast. ${at.other.name}, whose player is not in, is spared and named to the DM`, l);
    else info("blast. no other player's copy on the hub: the spared PC is not proved here (the cloud test does)");
    if (at.other) await inPage(async ({ id, home }) => window.__ft.place(window.__ft.hub().tokens.get(id), home.x, home.y), at.other);
  } finally {
    await drop(b.id);
    // the skill as it was: taken off only when this test put it on
    await inPage(async ({ pc, name, had }) => {
      const C = game.actors.get(pc.id), it = had ? C.items.get(had.id) : C.itemTypes.skill.find((i) => i.name === name);
      if (it && had) await it.update({ "system.advances.value": had.advances }); else if (it) await it.delete();
      return true;
    }, { pc: setup.pc, name: k.name, had });
    await putOff(FOE, 1);
  }
}

async function castNear() {
  const r = await inPage(async ({ FOE, TWIN }) => {
    const ft = window.__ft, hub = ft.hub();
    const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Human", as: TWIN, count: 2, at: { near: FOE, yards: 8 }, hidden: true, side: "hostile" }] } }));
    let mine = [];
    for (let i = 0; i < 20 && mine.length < 2; i++) { await ft.sleep(250); mine = hub.tokens.filter((t) => t.name.startsWith(TWIN)); }
    const it = hub.tokens.find((t) => t.name === FOE), C = await import("/modules/malus-narrator/combat.js");
    return { said, names: mine.map((t) => t.name), yards: mine.map((t) => Math.round(MalusNPC.gap(it, t) * 10) / 10),
      wall: mine.map((t) => !!CONFIG.Canvas.polygonBackends.sight.testCollision(it.object.center, t.object.center, { type: "sight", mode: "any" })),
      all: C.joining(hub, TWIN).map((t) => t.name), one: mine[1] ? C.joining(hub, mine[1].name).map((t) => t.name) : [] };
  }, { FOE, TWIN }, 60000);
  check(r.names.length === 2, "cast. two foes cast 8 yards from the Bandit", r.said);
  check(r.yards.every((y) => y >= 5 && y <= 11), "cast. they stand about 8 yards off", r);
  check(r.wall.every((w) => !w), "cast. with nothing between", r);
  check(r.all.length === 2, `cast. "${TWIN}" brings both into a fight`, r.all);
  check(r.one.length === 1, "cast. and a name with its number that one alone", r.one);
}

try {
  for (const [k, part] of Object.entries({ gone, stop, reach, before: beforeTurn, dual, nothing, dodge, oops, blast, cast: castNear })) {
    if (!want(k)) continue;
    try { await part(); } catch (e) { fail(`${k}. the part ran to its end`, e?.message ?? String(e)); }
  }
} finally {
  await quiet(false).catch(() => {});
  await clearDigest().catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}
const after = await campaign();
check(JSON.stringify(after) === JSON.stringify(before), "9. the campaign's own characters are as they were");
finish();
