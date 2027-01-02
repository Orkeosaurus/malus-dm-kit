// What the fifth practice night broke (issues #230 to #235, played 2027-01-02): the PC step's test in Foundry, in the sandbox only, with no
// player in the game. The dice are set, the engines are quiet and the bridge keeps what it is sent (no DM turn): one sandbox copy a player
// owns against a Core "Human" cast as "Test Bandit", a second one, "Test Thug", that is hidden, and the copy's own player in a headless window.
//   node dm-kit/build-test/fifth-night/test-fifth-night.mjs [--only mask,played,stunned,fumble,button,window,saddle,reset] [--keep]
// Run from the clone's top folder, after the push is in. --keep: no sandbox reset, so without the part "reset".
//   mask     #233: a foe hidden as the fight starts has its own name on the tracker, and is hidden there until it is shown
//   played   #234: the table's window says up to which reply it has played the DM's fight lines, and the bridge hears it
//   stunned  #235: a Stunned character's attack is stopped before its dice, and both are told so
//   fumble   #235: a reroll in a Fumble's place takes its Oops! back; what was kept of one for the next Round comes off again
//   button   #231: the DM's words about a test that is owed make no second button
//   window   #231: nor do its words about a Critical Wound's own test, whose window stands open
//   saddle   #232: the fall from a saddle with no mount under them: nothing comes of it
//   reset    #232: a sandbox reset drops what was owed, shuts the open window with no answer, and the buttons of old cards are dead
// #230, #202 and the DM's side of #231 and #234 are the Python tests' and the next practice night's.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { FOE, sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart } from "../fight-engine/fight-lib.mjs";
import { post } from "../fresh-conversation/lib.mjs";
import { playerWindow } from "../player-window.mjs";

const KEEP = process.argv.includes("--keep"), THUG = "Test Thug", MODE = "tutorial", WHY = "the fifth night's test", ASKER = "fifth night test";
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
// the copy's attack on a foe as the gold button rolls it, its die set; reroll: then by Fortune
const attack = ({ roll, on = FOE }) => inPage(async ({ pc, on, roll }) => {
  const C = game.actors.get(pc.id), w = C.items.get(pc.weapon), prep = await MalusFight.prepare(C, w, on, { button: true });
  if (prep.why) return { error: prep.why };
  const t = await C.setupWeapon(w, { skipDialog: true, targets: prep.targets, fields: { modifier: prep.modifier ?? 0, rollMode: "publicroll" } });
  if (!t) return { stopped: true };
  t.preData.roll = roll;
  t.preData.hitloc = 50;
  await t.roll();
  return { aid: t.message?.id ?? t.context?.messageId };
}, { pc: setup.pc, on, roll });
const digest = async () => String((await post("/digest", { mode: MODE })).digest ?? "");
const wounds = () => inPage((pc) => { const a = game.actors.get(pc.id); return { w: a.system.status.wounds.value, crits: a.itemTypes.critical.length }; }, setup.pc);
async function waitFor(fn, ms = 15000) {
  for (const end = Date.now() + ms; ;) { const v = await fn(); if (v || Date.now() >= end) return v; await sleep(700); }
}

// ---------- the copy's player, in a window of their own ----------
const W = playerWindow({ port: 9352, ready: "!!globalThis.MalusOffers" });
const give = (spec) => inPage(({ pc, spec }) => MalusTests.giveTest(game.actors.get(pc.id), spec), { pc: setup.pc, spec });
const owed = () => inPage((pc) => MalusTests.owedFor(game.actors.get(pc.id)).map((e) => e.id), setup.pc);
const openHere = () => W.run((pc) => [...foundry.applications.instances.values()].filter((a) => typeof a?.bypass === "function" && a.rendered && a.actor?.id === pc.id).map((a) => a.context?.title ?? ""), setup.pc);
const shutHere = () => W.run(async (pc) => { for (const a of [...foundry.applications.instances.values()].filter((x) => typeof x?.bypass === "function" && x.actor?.id === pc.id)) { try { await a.close(); } catch {} } return true; }, setup.pc);
// a DM reply as the player's panel reads it -> the gold buttons it has then
const feed = (text) => W.run(({ text, t }) => MalusOffers.feed({ role: "dm", text, t }), { text, t: Date.now() / 1000 });
// a rule's own window, as the system opens a Critical Wound's test; window.__rule says what came of it
const ruleWindow = () => W.run(async (pc) => {
  window.__rule = "waits";
  game.actors.get(pc.id).setupSkill("Endurance", { appendTitle: " - Clean Break", skipTargets: true, fields: { difficulty: "difficult" } })
    .then((t) => { window.__rule = t ? "a test" : "an empty answer"; }, (e) => { window.__rule = `threw: ${e.message}`; });
  await new Promise((r) => setTimeout(r, 2500));
  return window.__rule;
}, setup.pc);

// ---------- the parts ----------
async function mask() {
  const r = await inPage(async ({ THUG }) => {
    const ft = window.__ft, hub = ft.hub(), c = game.combats.find((x) => x.getFlag("world", "fightTest"));
    const see = () => { const cb = c.combatants.find((x) => x.token?.name === THUG); return cb ? { name: cb.name, img: cb.img, hidden: !!cb.hidden } : null; };
    const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Human", as: THUG, at: "centre", hidden: true, side: "hostile" }] } }));
    let t = null;
    for (let i = 0; i < 20 && !(t = hub.tokens.find((x) => x.name === THUG)); i++) await ft.sleep(250);
    if (!t) return { error: said };
    try {
      await t.update({ hidden: true });
      await c.createEmbeddedDocuments("Combatant", [{ tokenId: t.id, sceneId: hub.id, actorId: t.actorId, initiative: 50 }]);
      await ft.sleep(3000);
      const unseen = see();
      await t.update({ hidden: false });
      await ft.sleep(3000);
      return { unseen, shown: see() };
    } finally { await hub.tokens.get(t.id)?.delete(); await ft.sleep(1000); }
  }, { THUG });
  if (r.error) return fail("mask. set-up: the Thug", r.error);
  check(r.unseen?.name === THUG && r.unseen.hidden === true, "mask. hidden as it joins: its own name, and hidden on the tracker", r.unseen);
  check(r.shown?.name === THUG && r.shown.hidden === false && !/unknown|mystery/i.test(r.shown.img ?? ""), "mask. shown: the same name, its own picture, no longer hidden", r.shown);
}

async function played() {
  await fresh();
  const t = Date.now() / 1000, was = (await ev(`MalusFight.ask("runState")`, 15000));
  await ev(`MalusFight.ask("run", ${JSON.stringify({ mode: MODE, t, beat: 0, orders: [{ k: "combat", line: "> Combat: next" }] })})`, 15000);
  const is = await waitFor(async () => { const s = await ev(`MalusFight.ask("runState")`, 15000); return s.done > was.done ? s : null; }, 60000);
  check(is?.played?.[MODE] === t && was.played?.[MODE] < t, "played. the run's end marks its reply as played", { was: was.played, is: is?.played, t });
  const heard = await waitFor(async () => { const s = (await (await fetch("http://127.0.0.1:30777/hand", { cache: "no-store" })).json()).table?.[MODE]; return s?.played === t ? s : null; }, 20000);
  check(!!heard, "played. and the bridge has heard it from the table's window", heard);
}

async function stunned() {
  await fresh();
  await post("/digest", { mode: MODE, clear: true });
  await inPage(async (pc) => { MalusFight.stopHere = true; await game.actors.get(pc.id).addCondition("stunned"); await window.__ft.sleep(1000); return true; }, setup.pc);
  try {
    const n = await inPage(() => game.messages.size), a = await attack({ roll: 4 });
    await sleep(2500);
    check(a.stopped && (await inPage(() => game.messages.size)) === n, "stunned. the first attack of the Round is stopped: no card and no dice", a);
    const d = await digest();
    check(/Code stopped an attack of .*they are Stunned, no Action on their Turn \(Core p\. 169\)/.test(d), "stunned. the DM's next digest says so", d);
  } finally { await inPage(() => { MalusFight.stopHere = false; return true; }); }
}

async function fumble() {
  await fresh();
  let t0 = Date.now() - 500;
  await force([{ roll: 93 }]);
  const a = await attack({ roll: 99 }), l = await line(t0, /Oops!/, 90000);
  if (!l) return fail("fumble. set-up: a 99 is a Fumble with its Oops!", a.error ?? (await lines(t0)));
  t0 = Date.now() - 500;
  const again = await inPage(async ({ pc, aid }) => {
    const C = game.actors.get(pc.id), n = game.messages.size;
    await C.update({ "system.status.fortune.value": 2 });
    await game.messages.get(aid).system.test.useFortune("reroll");
    await window.__ft.sleep(1500);
    return { roll: game.messages.contents.slice(n).map((m) => { try { return m.system?.test?.actor?.id === pc.id ? m.system.test.result.roll : null; } catch { return null; } }).find((x) => x != null) ?? null };
  }, { pc: setup.pc, aid: a.aid });
  const back = await line(t0, /no longer stands, and its Oops!/, 90000);
  if (again.roll === 99) info("fumble. the reroll came up 99 again: this part proves nothing, run it once more");
  else check(!!back, `fumble. rolled again by Fortune (${again.roll}): the DM hears that the Oops! no longer stands`, { again, lines: await lines(t0) });
  const kept = await inPage(async ({ pc }) => {
    const K = await import("/modules/malus-narrator/fight.js"), hub = window.__ft.hub(), c = game.combats.find((x) => x.getFlag("world", "fightTest"));
    const due = () => c.combatants.find((x) => x.actorId === pc.id).getFlag("malus-narrator", "oops") ?? null;
    for (const cb of c.combatants) if (cb.getFlag("malus-narrator", "oops")) await cb.unsetFlag("malus-narrator", "oops");
    const k = await K.keepOops(hub.tokens.find((x) => x.actorId === pc.id), "minus", { acted: true }), on = due();
    const undone = await k?.undo?.();
    return { round: k?.round ?? null, on, undone, off: due() };
  }, { pc: setup.pc });
  check(kept.on?.minus === kept.round && kept.undone === true && !kept.off?.minus, "fumble. the -10 kept for the next Round comes off again", kept);
}

async function button() {
  await shutHere();
  const g = await give({ skill: "Endurance", difficulty: "difficult", why: WHY, asker: ASKER });
  check(g?.state === "owed", "button. set-up: an Endurance Test is owed", g);
  await waitFor(async () => (await openHere()).length, 15000);
  await shutHere();
  try {
    const b = (await feed(`${setup.pc.player}, the Endurance Test is yours to roll. It is Difficult (-10).`)).filter((x) => /Endurance/.test(x));
    check(b.length === 1 && b[0].includes(WHY), "button. the DM's words about it make no second button: the owed one alone", b);
  } finally { await inPage(async (id) => { await MalusTests.dropOwed({ id }); return true; }, g?.id ?? ""); await W.run(() => { MalusOffers.clear(); return true; }); }
}

async function ownWindow() {
  await shutHere();
  await fresh();
  const state = await ruleWindow();
  check(state === "waits" && (await openHere()).some((t) => /Endurance.* - Clean Break/.test(t)), "window. set-up: the Clean Break's own test stands open at the player's", { state, open: await openHere() });
  const b = (await feed(`${setup.pc.player}, the Endurance Test is yours to roll. It is Difficult (-10).`)).filter((x) => /Endurance/.test(x));
  check(b.length === 1 && /Clean Break/.test(b[0]), "window. the DM's words lead to that window: one button, with its name", b);
  const press = await W.run(async () => {
    const n = game.messages.size, had = foundry.applications.instances.size;
    [...document.querySelectorAll(".mdm-preset button, .mdm-chat-preset button")].find((x) => /Clean Break/.test(x.textContent))?.click();
    await new Promise((r) => setTimeout(r, 2000));
    return { rolled: game.messages.size - n, windows: foundry.applications.instances.size - had, rule: window.__rule };
  });
  check(!press.rolled && !press.windows && press.rule === "waits", "window. pressed: no loose roll and no second window", press);
  await shutHere();
  await W.run(() => { MalusOffers.clear(); return true; });
}

async function saddle() {
  await shutHere();
  await fresh();
  const was = await wounds(), t0 = Date.now() - 500;
  const g = await give({ skill: "Cool", difficulty: "challenging", why: "Broken Tack: stay in the saddle or fall", asker: "mountMishap", data: { animal: "none", yards: 3 } });
  check(g?.state === "owed", "saddle. set-up: a fall from the saddle is owed, with no mount", g);
  const r = await W.rollOwed(setup.pc.id, "mountMishap", { roll: 95 });
  const told = await waitFor(async () => ((await ev(`MalusTests.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0).map((l) => l.text).find((x) => /Owed test rolled/.test(x)) ?? null, 30000);
  check(/rides it no more: nothing comes of it, no fall/.test(told ?? ""), "saddle. rolled and failed: the DM hears that nothing comes of it", told ?? r);
  await sleep(2000);
  const is = await wounds();
  check(is.w === was.w && is.crits === was.crits, "saddle. and no Wound is lost", { was, is });
}

let back = false;
async function reset() {
  await shutHere();
  await fresh();
  const g = await give({ skill: "Cool", difficulty: "average", why: WHY, asker: ASKER });
  await waitFor(async () => (await openHere()).length, 15000);
  await shutHere();
  const a = await attack({ roll: 93 });
  const rule = await ruleWindow();
  check(g?.state === "owed" && (await owed()).includes(g.id) && !!a.aid && rule === "waits", "reset. set-up: a test owed, an attack's card in the chat, a Critical Wound's window open at the player's", { g, a, rule });
  back = true;
  await backToStart(prevScene, { keep: false });
  await sleep(3000);
  check((await inPage(() => MalusTests.owed().filter((e) => e.space === "sandbox").length)) === 0, "reset. nothing of the sandbox is owed any more");
  const at = { open: await openHere(), rule: await W.run(() => window.__rule) };
  check(!at.open.length && at.rule === "waits", "reset. the window is shut, and the rule that waited on it got no answer", at);
  const old = await inPage((aid) => { const m = document.querySelectorAll(`[data-message-id="${aid}"] button, [data-message-id="${aid}"] a[data-action]`); return { there: !!game.messages.get(aid), buttons: m.length, live: [...m].filter((b) => !b.disabled && b.style.pointerEvents !== "none").length }; }, a.aid);
  check(!old.live, `reset. no button of the old card works (${old.buttons} on it)`, old);
}

const AT_PLAYERS = { button, window: ownWindow, saddle, reset };
try {
  for (const [k, part] of Object.entries({ mask, played, stunned, fumble, ...AT_PLAYERS })) {
    if (!want(k)) continue;
    if (k === "reset" && KEEP) { info("reset. left out: --keep"); continue; }
    try {
      if (AT_PLAYERS[k] && !W.name) await W.open(setup.pc.player);
      await part();
    } catch (e) { fail(`${k}. the part ran to its end`, e?.message ?? String(e)); }
  }
} finally {
  await W.close().catch(() => {});
  await quiet(false).catch(() => {});
  await post("/blows", { mode: MODE, set: "code", seconds: 0 }).catch(() => {});
  await post("/digest", { mode: MODE, clear: true }).catch(() => {});
  if (!back) await backToStart(prevScene, { keep: KEEP });
}
const after = await campaign();
check(JSON.stringify(after) === JSON.stringify(before), "9. the campaign's own characters are as they were");
finish();
