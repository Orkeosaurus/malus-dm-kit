// Areas by code, Build 1 (issue #178, brief project-files/briefs/area-of-effect.md, "How to check it worked", its checks 1 to
// 6 and 10): spells and prayers that land on everyone inside, for real in Foundry. Run from the clone's top folder with no
// player in the game, after the push is in, every GM window reloaded (reload-gm.mjs) and the bridge restarted
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs: do_lines.py reads "> Do: area"):
//   node dm-kit/build-test/magic/test-areas.mjs           every check, then the clean-up and the sandbox reset
//   node dm-kit/build-test/magic/test-areas.mjs --keep    the same, without the reset at the end
// Silent: the world setting "Background sounds" is on since 12-30, so first
//   node dm-kit/build-test/background-sounds/test-beds.mjs --switch off     and --switch on once every test here has run
// Then, beside it: the weapon Blast and scatter tests, node dm-kit/build-test/magic/test-magic-lines.mjs, test-pc-casting.mjs
// and test-pc-praying.mjs (what magic did before still holds), and node dm-kit/build-test/sandbox/test-check.mjs.
// Needs what test-pc-casting.mjs needs (pc-lib.mjs). In the sandbox only, on a free block of the hub: the copy of
// ../fight-engine's set-up, the Core "Human" cast as "Test Bandit" (the caster) and four more, given 60 Wounds and the
// Core's and Winds of Magic's own spells with a Casting Number of 0. The casters' Willpower is 60 for the test, so an area of
// "Willpower Bonus yards" is 6 yards across: a neighbouring square is in, one two squares off is a yard outside.
// Everything made is taken off at the end and the copy put back as it was. No DM turn is spent (every line is kept quiet).
//   0. the build in this login, the table's window and the player's
//   1. an NPC's Blast on the copy: a PC-side one, a friend of the caster and the copy lose Wounds once each; the hidden one
//      is only named to the DM; the one a yard outside is untouched; a spot out of range rolls nothing
//   2. Great Fires of U'Zhul in a fight: its target, those around, the ring on the map; no damage twice; one walks in and
//      burns at the Round's end; it ends with its Rounds and leaves nothing
//   3. Firewall hurts once and on whoever walks through; Soul Vortex: a man is Broken and unhurt, an Undead hurt and Broken;
//      Twin-tailed Comet on one in a Mail Shirt: no armour or Toughness counted, Ablaze
//   4. Flock of Doom: Blinded inside, hurt at the Round's end, moved by the DM's line on a Charm Animal Test, the Blinded off
//      whoever it left; "> Do: area end"; a random vortex goes by itself at the end of its caster's turn
//   5. Dome: an arrow from outside meets a Ward of 6, one from inside and a sword do not, and no box opens in any window
//   6. a player's Blast from their own window: the gold button, the circle and names under the mouse, never the hidden
//      one's, "Out of range" and no landing past it, then a click lands it on everyone inside
//   1, 2, 4. what is seen of them (#178 Build 3): the burst as wide as the area, sent by the table's window with no error; one loop
//      in the ring on both screens, moved with it, gone with it; none ever written into the world
//   7. nothing reached the campaign's PCs; no DM turn was given; no area, token or effect is left
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { FOE, sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart, freeBlock } from "../fight-engine/fight-lib.mjs";
import { TARGET, j, rx, waitFor, dmState, doLine, ask, askF, askT, lineMark, linesSince, castsSince, sameBuild, pv,
  inPlayer, openPlayer, closePlayer, pressGold, casterOf, putTarget, keepOf, putBack } from "./pc-lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const AREAS = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator", "area.js"), "utf8"))?.[1] ?? null;
const KEEP = process.argv.includes("--keep");
const FRIEND = "Test Friend", ALLY = "Test Ally", LURKER = "Test Lurker", MINE = [TARGET, FRIEND, ALLY, LURKER];
const COLS = 9, ROWS = 5, WOUNDS = 60;

// ---------- 0. the table and the build ----------
const { prevScene } = await ready();
const before = await campaign();
await sameBuild();
const st0 = await ask("areas").catch((e) => ({ error: e.message }));
check(st0?.build === AREAS, `0. the table's window runs ${AREAS}`, st0?.build ?? st0);
check((await ev("globalThis.MalusMagic?.areas?.BUILD ?? null")) === AREAS, "0. this login runs the same areas");
if (st0?.build !== AREAS) finish();
const dm0 = await dmState();
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before the test changes anything", bk);
} catch (e) { fail("0. world backup", e.message); finish(); }

// a run that was cut off (Foundry closed under it, 12-31) left its fighters and the hub's people hidden: put back first
const left0 = await inPage(({ names }) => { const hub = window.__ft.hub(); return hub ? { ours: hub.tokens.filter((t) => names.includes(t.name)).length, hid: (hub.getFlag("world", "fightTestHid") ?? []).length } : null; }, { names: [FOE, ...MINE] });
if (left0?.ours || left0?.hid) {
  info(`an earlier run was cut off (${left0.ours} of its fighters on the hub, ${left0.hid} token(s) still hidden for it): the sandbox is put back first`);
  await backToStart(null);
}

const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc, PC = setup.pc.token;
info(`the caster: ${FOE}; the copy: ${PC}, played by ${C.player ?? "nobody"}, on ${setup.hub}`);

// ---------- helpers ----------
const areaMark = async () => Number((await ask("areas")).lines.at(-1)?.at ?? 0);
const areaSince = async (mark) => (await ask("areas")).lines.filter((l) => l.at > mark).map((l) => l.text);
const standing = async () => (await ask("areas")).areas;
async function line(text, dice = [5]) {
  const n0 = await lineMark();
  await ask("force", dice.map((roll) => ({ roll })));
  await ask("line", { text, mode: "tutorial" });
  const said = await waitFor(async () => { const l = await linesSince(n0); return l.length ? l.join("\n") : null; }, 40000);
  await sleep(700);                       // what the table wrote reaches this window
  return said ?? "(no answer)";
}
// what the map shows (effects.js): the landings played since `at`, and the loops that run in the rings on this screen and the table's
const fxState = () => ev('MalusEffects.ask("state")', 20000);
const landings = async (at) => (await fxState()).plays.filter((p) => p.kind === "area" && p.at >= at);
const loops = async () => ({ table: (await fxState()).loops, here: await inPage(() => (Sequencer.EffectManager.getEffects({ sceneId: window.__ft.hub().id }) ?? []).map((e) => String(e?.data?.name ?? "")).filter((n) => n.startsWith("malus-area-"))) });
async function loopsAre(n, what) {
  const got = await waitFor(async () => { const l = await loops(); return l.table.length === n && l.here.length === n ? l : null; }, 12000) ?? await loops();
  check(got.table.length === n && got.here.length === n && j([...got.table].sort()) === j([...got.here].sort()), what, got);
  return got.here;
}
let blk = null, wpWas = null, keepC = null, spotC = null, player = false, hub = null;
// the fighters put on squares of the block: {name: [column, row]}; the others of ours go to its far corner's column
// (again for whoever did not get there: their square was still another's, and the stacking watcher stepped one aside)
const stand = (at, hide = [LURKER]) => inPage(async ({ at, blk, hide }) => {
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
const clearHub = () => inPage(async ({ ours }) => {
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
}, { ours: [PC, FOE, ...MINE] });
const routinesBack = (kept) => inPage(async ({ kept }) => { const hub = window.__ft.hub(); for (const [id, was] of Object.entries(kept)) { const t = hub.tokens.get(id); if (t) await t.setFlag("world", "malusState", { ...(t.getFlag("world", "malusState") ?? {}), ...was }); } return true; }, { kept });
// every one of ours whole again, no Condition or effect on them but what they came with
const whole = () => inPage(async ({ names, W, pc }) => {
  const hub = window.__ft.hub(), track = [];
  for (const n of names) {
    const a = hub.tokens.find((x) => x.name === n)?.actor;
    if (!a) continue;
    const fx = a.effects.filter((e) => !(window.__arKeep?.[n] ?? []).includes(e.id)).map((e) => e.id);
    if (fx.length) await a.deleteEmbeddedDocuments("ActiveEffect", fx);
    const crits = (a.itemTypes?.critical ?? []).map((i) => i.id);
    if (crits.length && n !== pc) await a.deleteEmbeddedDocuments("Item", crits);
    await a.update({ "system.status.wounds.value": n === pc ? a.system.status.wounds.max : W });
    track.push(a.uuid);
  }
  await window.__ft.sleep(500);
  window.__ft.track(track);
  return track.length;
}, { names: [PC, FOE, ...MINE], W: WOUNDS, pc: PC });
// {name: {w: Wounds, n: changes of them since whole(), conds}}
const look = () => inPage(({ names }) => Object.fromEntries(names.map((n) => { const a = window.__ft.hub().tokens.find((x) => x.name === n)?.actor;
  return [n, a ? { w: window.__ft.W(a), n: window.__ft.counts.get(a.uuid) ?? 0, conds: a.effects.filter((e) => e.isCondition).map((e) => e.conditionId), fx: a.effects.filter((e) => !e.isCondition && e.flags?.["malus-narrator"]?.area).map((e) => e.name) } : null]; })), { names: [PC, FOE, ...MINE] });
const rings = () => inPage(() => window.__ft.hub().regions.filter((r) => r.flags?.["malus-narrator"]?.area).map((r) => ({ id: r.id, name: r.name, kind: r.shapes?.[0]?.type ?? null, colour: String(r.color?.css ?? r.color) })));
const boxes = () => inPage(() => [...(foundry.applications.instances?.values?.() ?? [])].filter((a) => a instanceof foundry.applications.api.DialogV2).map((a) => a.title ?? a.id));
const fight = (names) => inPage(async ({ names }) => {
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
const endFight = () => inPage(async () => { const mine = game.combats.filter((c) => c.getFlag("world", "fightTest") || (c.scene?.id === window.__ft.hub().id && c.getFlag("malus-narrator", "counter"))); for (const c of mine) await c.delete(); await window.__ft.sleep(1000); return mine.length; });
// a Round ended; -> what the areas told the DM of it, once the round's own work is done
async function nextRound() {
  const n0 = await areaMark();
  const r = await inPage(async () => {
    const c = game.combats.find((c) => c.getFlag("world", "fightTest")), ended = c.round;
    await c.nextRound();
    let done = false;
    for (let i = 0; i < 160 && !done; i++) { done = MalusRoundEnd.passes().some((p) => p.combatId === c.id && p.round === ended && p.done); if (!done) await window.__ft.sleep(500); }
    return { ended, done };
  }, null, 120000);
  let lines = [], was = -1;               // the areas take their turn after the round's own work, in the table's window
  await sleep(2500);
  for (let i = 0; i < 8 && was !== lines.length; i++) { was = lines.length; await sleep(2500); lines = await areaSince(n0); }
  return { ...r, lines };
}
const lostBy = (said, name) => { const m = said.match(new RegExp(`${rx(name)}: [^.]*?(\\d+) damage[^:]*: Wounds (\\d+) -> (\\d+)`)); return m ? { amount: +m[1], from: +m[2], to: +m[3] } : null; };
const endAll = async () => { for (const a of await standing()) { const said = await ask("area", { op: "end", who: a.caster, spell: a.c?.spell ?? null }); if (!/^ok/.test(String(said))) info(`an area not ended: ${said}`); } };

try {
  await askF("quiet", true);
  await askT("quiet", true);
  await ev("(MalusRoundEnd.quiet = true, globalThis.MalusRounds && (MalusRounds.hold = true), true)");
  const gm = await ev("({ me: game.user.name, active: game.users.activeGM?.name ?? null })");
  if (gm.me !== gm.active) info(`the active GM is ${gm.active}, not this login: a Round's end may be told to the sandbox DM there`);
  keepC = await keepOf(C.id);
  spotC = await inPage(({ pc }) => { const t = window.__ft.hub().tokens.find((x) => x.name === pc); return { x: t.x, y: t.y }; }, { pc: PC });
  await ask("dropCasts", { actorId: C.id });
  hub = await clearHub();
  if (hub.names.length) info(`hidden for the test: ${hub.names.join(", ")}`);
  blk = await freeBlock(COLS, ROWS);
  if (blk.error) throw new Error(blk.error);
  await putTarget();
  const made = await inPage(async ({ names, foe, pc, W }) => {
    const hub = window.__ft.hub(), missing = names.filter((n) => !hub.tokens.some((t) => t.name === n));
    if (missing.length) await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: missing.map((n) => ({ name: "Human", as: n, at: "centre", hidden: true, side: n === "Test Ally" ? "friendly" : "hostile" })) } });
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
    window.__arKeep[pc] = hub.tokens.find((x) => x.name === pc).actor.effects.map((e) => e.id);
    return out;
  }, { names: MINE, foe: FOE, pc: PC, W: WOUNDS }, 120000);
  if (made.error) throw new Error(made.error);
  check(made[ALLY].side === 1 && made[FRIEND].side === -1 && made[FOE].max === WOUNDS, "set-up: the sides and the Wounds of the four are as asked", made);

  // the caster's Willpower, and the spells from the packs with a Casting Number of 0
  const SPELLS = [["Blast"], ["Great Fires of U'Zhul", { system: { duration: { value: "2 Rounds" } } }], ["Firewall"], ["Soul Vortex"], ["Twin-tailed Comet"], ["Flock of Doom"], ["Magma Storm"], ["Dome"]];
  const give = (id, uuid, list) => inPage(async ({ id, uuid, list }) => {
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
  const kit = await give(null, setup.foe.uuid, SPELLS);
  check(!kit.missing.length && kit.wp === 60, "set-up: the packs gave every spell and prayer the checks need, Willpower 60", kit);

  // ---------- 1. an NPC's Blast ----------
  let off = await stand({ [FOE]: [0, 2], [PC]: [4, 2], [FRIEND]: [5, 2], [ALLY]: [4, 3], [LURKER]: [3, 1], [TARGET]: [6, 2] });
  if (off.length) fail("1. set-up: everyone on their square", off);
  await whole();
  let shown = Date.now(), l0 = await look(), said = await line(`> Cast: ${FOE}, Blast on ${PC}`), l1 = await look();
  info(`1. ${said}`);
  check(/It is cast\./.test(said) && /The area: 6 yards across, on /.test(said), "1. the Blast is cast and says how big and where it is", said);
  for (const n of [PC, FRIEND, ALLY]) { const d = lostBy(said, n); check(l1[n].n === 1 && !!d && d.to === l1[n].w, `1. ${n} lost Wounds once, as the answer says (${l0[n].w} -> ${l1[n].w})`, { d, now: l1[n] }); }
  check(new RegExp(`caster's own side caught in it too: ${rx(FRIEND)}\\.`).test(said), "1. the caster's own friend is named as caught", said);
  check(l1[LURKER].n === 0 && new RegExp(`Hidden in it, no player was told, left to you: ${rx(LURKER)}\\.`).test(said), "1. the hidden one is unhurt and named to the DM alone", { said, now: l1[LURKER] });
  check(l1[TARGET].n === 0 && !said.includes(TARGET), "1. the one a yard outside is untouched and not named", l1[TARGET]);
  const told = await inPage(({ who }) => game.messages.contents.slice(-15).filter((m) => !m.whisper.length && `${m.content} ${m.flavor}`.includes(who)).length, { who: LURKER });
  check(told === 0, "1. no public card names the hidden one", told);
  await sleep(2000);
  const burst = await landings(shown), wide = Math.max(0, ...(burst[0]?.plan ?? []).filter((p) => p.part === "area").map((p) => p.px?.[0] ?? 0));
  check(burst.length === 1 && burst[0].what === "area" && !burst[0].skipped && !burst[0].error && burst[0].here === "played", "1. the Blast is seen once, as one landing, with no error", burst.map(({ plan, ...x }) => x));
  check(wide >= 3 * blk.gs && wide <= 6 * blk.gs, `1. its burst is as wide as the area: the clip is ${wide} px for 6 yards (${3 * blk.gs} px), its picture a little short of its frame`, burst[0]?.plan);
  check(!(burst[0]?.plan ?? []).some((p) => p.part === "hit" && /target:3/.test(p.at)), "1. no mark on a fourth: the hidden one is not given away", burst[0]?.plan);
  await inPage(async ({ uuid, id }) => { await fromUuidSync(uuid).items.get(id).update({ "system.range.value": "4" }); return true; }, { uuid: setup.foe.uuid, id: kit.got.Blast });
  await whole();
  said = await line(`> Cast: ${FOE}, Blast on ${PC}`);
  check(/reaches 4 yards/.test(said) && !/against \d+/.test(said) && (await look())[PC].n === 0, "1. a target out of range: said so, nothing rolled, nobody hurt", said);
  await ask("force", []);

  // ---------- 2. Great Fires of U'Zhul in a fight ----------
  off = await stand({ [FOE]: [0, 2], [TARGET]: [4, 2], [ALLY]: [5, 2], [FRIEND]: [8, 0], [LURKER]: [8, 4], [PC]: [0, 0] });
  if (off.length) fail("2. set-up: everyone on their square", off);
  await whole();
  await fight([FOE, TARGET, ALLY, FRIEND]);
  const had = await boxes();
  said = await line(`> Cast: ${FOE}, Great Fires of U'Zhul on ${TARGET}`);
  l1 = await look();
  info(`2. ${said}`);
  const dT = lostBy(said, TARGET), dA = lostBy(said, ALLY);
  check(l1[TARGET].n === 1 && l1[ALLY].n === 1, "2. its target and the one beside them lose Wounds once each", { target: l1[TARGET], ally: l1[ALLY] });
  check(new RegExp(`${rx(TARGET)}: [^.]*Ablaze x2; Prone`).test(said) && l1[TARGET].conds.includes("prone"), "2. what the spell's own script puts on its target is told: Ablaze twice and Prone", { said, now: l1[TARGET] });
  check(!!dT && !!dA && dA.amount === dT.amount - 5, "2. those around its target take 5 less than its target", { dT, dA });
  let on = await rings();
  check(on.length === 1 && /Great Fires/.test(on[0]?.name ?? "") && /stands on the map as a ring/.test(said), "2. one ring stands on the map, and the answer says so", { on, said });
  const seenIt = await inPage(async () => { await window.__ft.sleep(300); const r = window.__ft.hub().regions.find((x) => x.flags?.["malus-narrator"]?.area); return r ? { visibility: r.visibility, always: CONST.REGION_VISIBILITY.ALWAYS } : null; });
  check(!!seenIt && seenIt.visibility === seenIt.always, "2. everyone sees it", seenIt);
  await loopsAre(1, "2. one loop burns inside it, on the table's screen and on this one");
  const written = await inPage(() => [window.__ft.hub().flags?.sequencer, game.journal.getName("sequencerDatabase")?.flags?.sequencer?.effects].some((x) => JSON.stringify(x ?? null).includes("malus-area-")));
  check(written === false, "2. and nothing of it is written into the world", written);
  await stand({ [FRIEND]: [4, 3] });      // walks in
  await sleep(1500);
  check((await look())[FRIEND].n === 0, "2. walking in costs nothing by itself: it burns at the Round's end");
  let r = await nextRound();
  info(`2. the Round's end: ${j(r.lines)}`);
  const end1 = r.lines.find((x) => /End of Round 1, Great Fires/.test(x)) ?? "";
  check(r.done && [TARGET, ALLY, FRIEND].every((n) => (end1.match(new RegExp(`${rx(n)}: \\d+ damage`, "g")) ?? []).length === 1), "2. at the Round's end each one in it burns once, the one who walked in too", r);
  check(!end1.includes(LURKER) && !end1.includes(PC), "2. nobody outside it is hurt", end1);
  l1 = await look();
  check([TARGET, ALLY, FRIEND].every((n) => l1[n].conds.includes("ablaze")), "2. and they are Ablaze", l1);
  r = await nextRound();
  if (!r.lines.some((x) => /is over/.test(x))) await sleep(4000);
  on = await rings();
  check(!on.length && !(await standing()).length, "2. it ends with its 2 Rounds: no ring is left", { on, lines: r.lines });
  await loopsAre(0, "2. and its loop is gone from both screens");
  await endFight();

  // ---------- 3. the three that were wrong ----------
  off = await stand({ [FOE]: [0, 2], [TARGET]: [4, 2], [ALLY]: [7, 2], [FRIEND]: [8, 0], [LURKER]: [8, 4], [PC]: [0, 0] });
  if (off.length) fail("3. set-up: everyone on their square", off);
  await whole();
  said = await line(`> Cast: ${FOE}, Firewall on ${TARGET}`);
  l1 = await look();
  info(`3. ${said}`);
  check(l1[TARGET].n === 1 && lostBy(said, TARGET)?.to === l1[TARGET].w && l1[TARGET].conds.includes("ablaze"), "3. Firewall hurts its target once, and they are Ablaze", { said, now: l1[TARGET] });
  let n0 = await areaMark();
  await stand({ [ALLY]: [2, 2] });        // straight through the wall
  await sleep(2500);
  l1 = await look();
  check(l1[ALLY].n === 1 && l1[ALLY].conds.includes("ablaze"), "3. whoever goes through the wall is hurt once and Ablaze", { now: l1[ALLY], lines: await areaSince(n0) });
  await endAll();
  await endFight();

  await stand({ [TARGET]: [4, 2], [ALLY]: [5, 2] });
  const undead = await inPage(async ({ n }) => {
    const a = window.__ft.hub().tokens.find((t) => t.name === n).actor;
    for (const p of game.packs.filter((p) => p.documentName === "Item" && p.metadata?.packageName === "wfrp4e-core")) for (const e of await p.getIndex({ fields: ["type"] })) {
      if (e.type !== "trait" || e.name !== "Undead") continue;
      const d = (await p.getDocument(e._id)).toObject(); delete d._id;
      const [m] = await a.createEmbeddedDocuments("Item", [d]); return m.id;
    }
    return null;
  }, { n: ALLY });
  if (!undead) fail("3. set-up: the Core pack's Undead trait");
  await whole();
  said = await line(`> Cast: ${FOE}, Soul Vortex on ${TARGET}`);
  l1 = await look();
  info(`3. ${said}`);
  check(l1[TARGET].n === 0 && l1[TARGET].conds.includes("broken"), "3. Soul Vortex: the living one is Broken and loses no Wound", { said, now: l1[TARGET] });
  const dU = lostBy(said, ALLY);
  check(l1[ALLY].n === 1 && !!dU && dU.from - dU.to === dU.amount, "3. the Undead one loses Wounds once, nothing taken off for armour or Toughness", { said, now: l1[ALLY] });
  await inPage(async ({ n, id }) => { await window.__ft.hub().tokens.find((t) => t.name === n).actor.deleteEmbeddedDocuments("Item", [id]); return true; }, { n: ALLY, id: undead });

  const mail = await inPage(async ({ n }) => {
    const a = window.__ft.hub().tokens.find((t) => t.name === n).actor;
    for (const p of game.packs.filter((p) => p.documentName === "Item" && p.metadata?.packageName === "wfrp4e-core")) for (const e of await p.getIndex({ fields: ["type"] })) {
      if (e.type !== "armour" || !/^Mail Shirt$/i.test(e.name)) continue;
      const d = (await p.getDocument(e._id)).toObject(); delete d._id;
      const [m] = await a.createEmbeddedDocuments("Item", [d]);
      await m.update(typeof m.system.worn === "object" && m.system.worn !== null ? { "system.worn.value": true } : { "system.worn": true });
      return { id: m.id, body: ((a.status?.armour ?? a.system.status.armour)?.body?.layers ?? []).reduce((n, y) => n + Number(y.value ?? 0), 0), tb: a.system.characteristics.t.bonus };
    }
    return null;
  }, { n: TARGET });
  await whole();
  said = await line(`> Pray: ${FOE}, Twin-tailed Comet on ${TARGET}`);
  l1 = await look();
  info(`3. in a Mail Shirt (${j(mail)}): ${said}`);
  const dC = lostBy(said, TARGET);
  check(Number(mail?.body) > 0 && !!dC && l1[TARGET].n === 1 && dC.from - dC.to === dC.amount, "3. Twin-tailed Comet on one in mail: every point of it is a Wound", { said, now: l1[TARGET] });
  check(l1[TARGET].conds.includes("ablaze"), "3. and they are Ablaze", l1[TARGET]);

  // ---------- 4. Flock of Doom, and a vortex ----------
  off = await stand({ [FOE]: [0, 2], [TARGET]: [4, 2], [ALLY]: [8, 2], [FRIEND]: [8, 0], [LURKER]: [8, 4], [PC]: [0, 0] });
  if (off.length) fail("4. set-up: everyone on their square", off);
  await whole();
  await fight([FOE, TARGET, ALLY]);
  said = await line(`> Cast: ${FOE}, Flock of Doom on ${TARGET}`);
  l1 = await look();
  info(`4. ${said}`);
  check(l1[TARGET].n === 0 && l1[TARGET].conds.includes("blinded"), "4. Flock of Doom: Blinded inside it, no Wound yet", { said, now: l1[TARGET] });
  r = await nextRound();
  const endF = r.lines.find((x) => /End of Round 1, Flock of Doom/.test(x)) ?? "";
  check(new RegExp(`${rx(TARGET)}: \\d+ damage`).test(endF), "4. at the Round's end it hurts whoever is in it", r);
  check((await look())[TARGET].conds.includes("blinded"), "4. and the Blinded does not wear off while they stand in it");
  const [loop0] = await loopsAre(1, "4. one flock circles inside its ring, on both screens");
  await askT("force", [1]);
  let moved = await doLine(`> Do: area move ${FOE}, Flock of Doom to ${ALLY}`);
  await sleep(1500);
  await askT("force", []);
  info(`4. ${moved}`);
  l1 = await look();
  check(/^ok: .*Charm Animal.*is moved\. In it now: /.test(moved) && l1[ALLY].conds.includes("blinded"), "4. the DM's line moves it on the caster's Charm Animal Test: whoever it is on now is Blinded", { moved, now: l1[ALLY] });
  check(!l1[TARGET].conds.includes("blinded"), "4. and whoever it left sees again", l1[TARGET]);
  await sleep(1500);
  const [loop1] = await loopsAre(1, "4. the flock went with its ring: one loop, not two");
  check(!!loop1 && loop1 !== loop0, "4. and it is where the ring is now", { loop0, loop1 });
  const ended = await doLine(`> Do: area end ${FOE}, Flock of Doom`);
  await sleep(1000);
  check(/^ok/.test(ended) && !(await rings()).length && !(await look())[ALLY].conds.includes("blinded"), "4. the DM's line ends it, and its Blinded goes", ended);
  await whole();
  await stand({ [TARGET]: [2, 2], [PC]: [0, 0] }, [LURKER, PC]);   // the copy hidden: a PC at 0 Wounds gives the DM a turn
  said = await line(`> Cast: ${FOE}, Magma Storm on ${TARGET}`);
  info(`4. ${said}`);
  const v0 = (await standing())[0] ?? null;
  check(/random vortex/i.test(said) && /it goes \d+ yards/.test(said), "4. a random vortex is made beside its caster and goes its first way", said);
  if (v0) {
    await nextRound();                    // it goes once in the Round it is made: its next way is in the Round after
    n0 = await areaMark();
    await inPage(async ({ foe }) => { const c = game.combats.find((c) => c.getFlag("world", "fightTest")); for (let i = 0; i < 3 && c.combatant?.name !== foe; i++) await c.nextTurn(); await window.__ft.sleep(800); await c.nextTurn(); return true; }, { foe: FOE });
    const went = await waitFor(async () => { const l = await areaSince(n0); return l.length ? l.join(" ") : null; }, 20000);
    info(`4. ${went}`);
    const v1 = (await standing())[0] ?? null;
    check(/its vortex roll was \d+/.test(went ?? ""), "4. at the end of its caster's turn it goes on by its table", went);
    check(/blows itself out|stays where it is|off the map/.test(went ?? "") || (!!v1 && j(v1.shape.at) !== j(v0.shape.at)), "4. and the ring on the map is where it went", { v0: v0.shape, v1: v1?.shape ?? null });
  } else info("4. the vortex left the map on its first way: its second was not checked");
  await endAll();
  await endFight();

  // ---------- 5. Dome ----------
  off = await stand({ [FOE]: [2, 2], [FRIEND]: [3, 2], [ALLY]: [7, 2], [TARGET]: [8, 0], [LURKER]: [8, 4], [PC]: [0, 0] });
  if (off.length) fail("5. set-up: everyone on their square", off);
  await whole();
  said = await line(`> Cast: ${FOE}, Dome`);
  info(`5. ${said}`);
  l1 = await look();
  check(l1[FOE].fx.includes("Dome") && l1[FRIEND].fx.includes("Dome") && !l1[ALLY].fx.length, "5. the Dome is on those inside it and on nobody else", l1);
  const shots = await inPage(async ({ foe, friend, ally }) => {
    const hub = window.__ft.hub(), t = (n) => hub.tokens.find((x) => x.name === n), out = {};
    const arm = async (n, w) => { const a = t(n).actor; for (const p of game.packs.filter((p) => p.documentName === "Item" && p.metadata?.packageName === "wfrp4e-core")) for (const e of await p.getIndex({ fields: ["type"] })) {
      if (e.type !== "weapon" || e.name !== w) continue; const d = (await p.getDocument(e._id)).toObject(); delete d._id; const [m] = await a.createEmbeddedDocuments("Item", [d]); return m; } return null; };
    const strike = async (from, item) => { const A = t(from), before = window.__ft.W(t(foe).actor), sum = (s) => Number(/Damage Applied\D*(\d+)/.exec(s)?.[1] ?? 0);
      const said = await Promise.race([t(foe).actor.applyDamage(12, { sourceItem: item, sourceTest: { actor: A.actor, item, context: { speaker: { token: A.id } }, damageEffects: [] }, damageType: game.wfrp4e.config.DAMAGE_TYPE.IGNORE_ALL }), new Promise((r) => setTimeout(() => r("NO ANSWER IN 8 s: a box is waiting"), 8000))]);
      const text = String(said).replace(/data-tooltip="[^"]*"/g, " ").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
      for (let i = 0; i < 20 && sum(text) > 0 && window.__ft.W(t(foe).actor) === before; i++) await window.__ft.sleep(150);   // a token's own actor hears of it a moment later
      return { ward: /Ward/i.test(text), said: text.slice(0, 120), lost: before - window.__ft.W(t(foe).actor) }; };
    const bowOut = await arm(ally, "Bow"), sword = await arm(ally, "Hand Weapon"), bowIn = await arm(friend, "Bow");
    if (!bowOut || !sword || !bowIn) return { error: "the Core pack has no Bow or Hand Weapon" };
    out.arrow = await strike(ally, bowOut); out.within = await strike(friend, bowIn); out.sword = await strike(ally, sword);
    return out;
  }, { foe: FOE, friend: FRIEND, ally: ALLY });
  info(`5. ${j(shots)}`);
  check(shots.arrow?.ward === true && !/NO ANSWER/.test(shots.arrow.said), "5. an arrow from outside meets the Ward", shots);
  check(shots.within?.ward === false && shots.within.lost === 12, "5. an arrow from inside does not", shots);
  check(shots.sword?.ward === false && shots.sword.lost === 12, "5. nor does a sword", shots);
  const open = (await boxes()).filter((t) => !had.includes(t) && !/\bMCP\b/.test(t));   // the Foundry MCP module's own notice of an update
  check(!open.length, "5. no box opened in this window", open);
  await endAll();

  // ---------- 6. a player's Blast ----------
  const kitP = await give(C.id, null, [["Blast", { system: { range: { value: "10" } } }]]);
  wpWas = kitP.was;
  const magick = await inPage(async ({ id }) => {
    const A = game.actors.get(id);
    if (A.itemTypes.skill.some((s) => s.name === "Language (Magick)")) return "their own";
    for (const p of game.packs.filter((p) => p.documentName === "Item" && p.metadata?.packageName === "wfrp4e-core")) for (const e of await p.getIndex({ fields: ["type"] })) {
      if (e.type !== "skill" || !/^Language/.test(e.name)) continue;
      const d = (await p.getDocument(e._id)).toObject(); delete d._id; d.name = "Language (Magick)"; foundry.utils.setProperty(d, "system.advances.value", 25);
      await A.createEmbeddedDocuments("Item", [d], { skipSpecialisationChoice: true }); return "given";
    }
    return null;
  }, { id: C.id });
  check(!!kitP.got.Blast && !!magick, "6. set-up: the copy has Blast and Language (Magick)", { kitP, magick });
  off = await stand({ [PC]: [0, 2], [TARGET]: [4, 2], [ALLY]: [4, 3], [LURKER]: [3, 1], [FRIEND]: [6, 2], [FOE]: [0, 4] });
  if (off.length) fail("6. set-up: everyone on their square", off);
  await whole();
  await openPlayer(C.player);
  player = true;
  check((await pv("globalThis.MalusMagic?.areas?.BUILD ?? null")) === AREAS, "6. the player's window runs the same areas");
  const { cast } = casterOf(C, () => null);
  const t0 = Date.now() - 500;
  r = await cast(kitP.got.Blast, 5, { target: null });
  check(r.card?.state === "owed", "6. the cast is made and waits for the player", { how: r.how, card: r.card, lines: r.lines });
  const labels = await inPlayer(() => MalusMagic.offers().map((o) => o.label));
  check(labels.some((x) => /Blast: click where it lands/.test(x)), "6. their gold button asks for the spot", labels);
  info(`6. the gold button: ${await pressGold("Blast: click where it lands")}`);
  await sleep(1000);
  check(await inPlayer(() => MalusMapPoint.picking()), "6. the circle is on their mouse");
  // the mouse over a square of the block, in the player's own window; -> the words beside it
  const mouse = (c, row, kind = "pointermove") => inPlayer(async ({ x, y, kind }) => {
    if (!window.__arPan) { window.__arPan = true; canvas.pan({ x, y, scale: 0.8 }); await new Promise((r) => setTimeout(r, 500)); }
    const p = canvas.clientCoordinatesFromCanvas({ x, y }), view = canvas.app.view ?? canvas.app.canvas;
    view.dispatchEvent(new PointerEvent(kind, { clientX: p.x, clientY: p.y, button: 0, bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 200));
    const box = canvas.stage.children.at(-1);
    return { words: MalusMapPoint.picking() ? box?.children?.at?.(-1)?.text ?? null : null, picking: MalusMapPoint.picking() };
  }, { x: blk.x + (c + 0.5) * blk.gs, y: blk.y + (row + 0.5) * blk.gs, kind });
  const visible = await inPlayer(({ names }) => Object.fromEntries(names.map((n) => { const t = canvas.scene.tokens.find((x) => x.name === n); return [n, t ? !!t.object?.visible : "not in this window"]; })), { names: MINE });
  info(`6. what the player's window shows: ${j(visible)}`);
  let m = await mouse(4, 2);
  info(`6. under the mouse: ${j(m)}`);
  check(String(m.words).includes(TARGET) && String(m.words).includes(ALLY) && !String(m.words).includes(FRIEND), "6. the names of those inside are beside the circle", m);
  check(!String(m.words).includes(LURKER), "6. the hidden one, inside it too, is never named", m);
  m = await mouse(8, 2);
  check(/^Out of range: 16 of 10 yards/.test(String(m.words)), "6. past its range it says so", m);
  m = await mouse(8, 2, "pointerdown");
  check(m.picking === true && (await look())[TARGET].n === 0, "6. and a click there lands nothing", m);
  const nP = await lineMark();
  m = await mouse(4, 2, "pointerdown");
  check(m.picking === false, "6. a click inside its range is taken", m);
  const card = await waitFor(async () => { const c = (await castsSince(t0)).at(-1); return c?.state === "applied" ? c : null; }, 20000);
  await sleep(1000);
  l1 = await look();
  said = (await linesSince(nP)).join(" ");
  info(`6. ${said}`);
  check(card?.state === "applied" && l1[TARGET].n === 1 && l1[ALLY].n === 1 && l1[FRIEND].n === 0, "6. it lands on everyone inside, once each, and on nobody outside", { state: card?.state, now: l1 });
  check(l1[LURKER].n === 0 && said.includes(LURKER), "6. the hidden one is unhurt and named to the DM", { said, now: l1[LURKER] });
  const spied = await inPlayer(({ who, t0 }) => game.messages.contents.filter((x) => x.timestamp >= t0 && x.visible && `${x.content} ${x.flavor}`.includes(who)).length, { who: LURKER, t0 });
  check(spied === 0, "6. nothing the player can read names the hidden one", spied);

  // the end of a Round is told to every window: with no Gamemaster window in, this login is the table itself, so the word over
  // the socket is heard here, in the player's window (the first run, 12-31: the table's window never heard of it)
  await inPlayer(() => { window.__arEnds = []; Hooks.on("malusRoundEnd", (x) => window.__arEnds.push(x.round)); return true; });
  await fight([FOE, TARGET]);
  r = await nextRound();
  const heard = await inPlayer(() => window.__arEnds);
  check(r.done && j(heard) === "[1]", "6. another window hears that the Round has ended, once", { r, heard });
  await endFight();

  const dm1 = await dmState();
  check(!dm1.busy && dm1.count === dm0.count, "7. none of this gave the sandbox DM a turn", { dm0, dm1 });
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e?.message ?? e));
} finally {
  if (player) await closePlayer();
  await ask("force", []).catch(() => {});
  await askT("force", []).catch(() => {});
  await endAll().catch((e) => info(`the areas at the end: ${e?.message ?? e}`));
  await endFight().catch(() => {});
  const casts = await ask("dropCasts", { actorId: C.id }).catch(() => []);
  if (casts.length) info(`the copy's casts still owed at the end, let go: ${casts.join(", ")}`);
  await inPage(async ({ id }) => (await MalusTests.dropOwed({ actor: game.actors.get(id) })).length, C).catch(() => 0);
  if (wpWas !== null) await inPage(async ({ id, was }) => { await game.actors.get(id).update({ "system.characteristics.wp.modifier": was }); return true; }, { id: C.id, was: wpWas }).catch((e) => fail("the copy's Willpower put back", String(e?.message ?? e)));
  if (keepC) info(`the copy put back: ${j(await putBack(keepC))}`);
  if (spotC) await inPage(async ({ pc, at }) => { const t = window.__ft.hub().tokens.find((x) => x.name === pc); if (t.hidden) await t.update({ hidden: false }); return window.__ft.place(t, at.x, at.y); }, { pc: PC, at: spotC }).catch(() => {});
  if (hub) await routinesBack(hub.kept).catch((e) => fail("the hub's people have their routines back", String(e?.message ?? e)));
  const gone = await inPage(async ({ names }) => {
    const hub = window.__ft.hub(), ids = hub.tokens.filter((t) => names.includes(t.name)).map((t) => t.id);
    if (ids.length) await hub.deleteEmbeddedDocuments("Token", ids);
    return ids.length;
  }, { names: MINE }).catch((e) => String(e?.message ?? e));
  info(`the test's own tokens taken off the hub: ${gone}`);
  const left = await rings().catch(() => null);
  check(Array.isArray(left) && !left.length, "7. no area is left on the map", left);
  await askF("quiet", false).catch(() => {});
  await askT("quiet", false).catch(() => {});
  await ev("(MalusRoundEnd.quiet = false, true)").catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}

// ---------- 7. nothing reached the campaign ----------
{ const l = await ev('MalusEffects.ask("state")', 20000).then((s) => s.loops).catch((e) => [e.message]); check(!l.length, "7. no ring's loop is left on the map", l); }
const after = await campaign();
check(j(after) === j(before), "7. the campaign's PCs are as they were (Wounds, Advantage, items)", { before, after });
finish();
