// The practice fight night's slips (issues #169 to #173, played 2026-12-29): the PC step's test in Foundry, in the sandbox
// only, with no player in the game. The dice are set and the engine is quiet (no DM turn): one sandbox copy a player owns
// against a Core "Human" cast as "Test Bandit", and a second one, "Test Thug".
//   node dm-kit/build-test/fight-slips/test-fight-slips.mjs [--only late,nobody,wound,tracker,words,leave] [--keep]
// Run from the clone's top folder, after the push is in and every Gamemaster window reloaded. --keep: no sandbox reset.
//   late     #169: Fortune on a miss counts while its turn lasts; once the PC's next turn has come it changes nothing and is back
//   nobody   #170: an attack from the sheet at no target takes no Fortune, and becomes the attack on the foe targeted next
//   wound    #171: a Critical Wound undone by How Did That Miss? leaves the fight's infection record, and undo puts it back
//   tracker  #173 1 and 2: Foundry's Skip Defeated is on and "> Combat: next" passes a foe who is down; a PC's attack is their Action
//   words    #173 3: a scatter table rolled in a player's window is no typed line
//   leave    #173 4: a PC with more Advantage who steps out of a foe's reach: the line reaches the DM's next digest
// #172 (the DM's working notes) is proved by dm-kit/panel/test_working_notes.py and by the next practice night: none in it.
// Not here, the PC step reads it by hand (#173 5): what the Foundry MCP's own log says at 23:28:50 and 23:59:10 on 2026-12-29.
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
info(`the fight: ${setup.pc.token} (${setup.pc.weaponName}) against ${setup.foe.name}, on ${setup.hub}`);
const quiet = (on) => ev(`(async () => { if (globalThis.MalusRoundEnd) MalusRoundEnd.quiet = ${on}; if (globalThis.MalusRounds) MalusRounds.hold = true; return MalusFight.ask("quiet", ${on}); })()`, 20000);
await quiet(true);

// ---------- page helpers ----------
const lines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0).map((l) => l.text);
const force = (list) => ev(`MalusFight.ask("force", ${JSON.stringify(list)})`, 15000);
async function line(t0, re, ms = 60000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { await sleep(1000); const l = (await lines(t0)).find((x) => re.test(x)); if (l) { await sleep(1500); return l; } }
  return null;
}
// the copy whole, no Advantage, `fortune` Fortune; the foes standing; the tracker on the copy or on the Bandit
const fresh = ({ turn = "pc", fortune = 2, adv = 0 } = {}) => inPage(async ({ pc, foe, turn, fortune, adv }) => {
  const ft = window.__ft, hub = ft.hub(), C = game.actors.get(pc.id), c = game.combats.find((x) => x.getFlag("world", "fightTest"));
  for (const a of [C, ...c.combatants.map((cb) => cb.actor).filter((a) => a && a.id !== C.id)]) {
    const fx = a.effects.filter((e) => e.statuses?.size).map((e) => e.id), cr = (a.itemTypes?.critical ?? []).map((i) => i.id);
    if (fx.length) await a.deleteEmbeddedDocuments("ActiveEffect", fx);
    if (cr.length) await a.deleteEmbeddedDocuments("Item", cr);
    await a.update({ "system.status.wounds.value": a.system.status.wounds.max });
    await a.setAdvantage(0);
  }
  for (const cb of c.combatants) if (cb.isDefeated) await cb.update({ defeated: false });
  await C.update({ "system.status.fortune.value": fortune });
  if (adv) await C.setAdvantage(adv);
  if (C.flags?.oppose?.opposeMessageId) await C.clearOpposed?.();
  for (const t of [...game.user.targets]) t.setTarget(false, { releaseOthers: true });
  const i = c.turns.findIndex((x) => (turn === "pc" ? x.actor?.id === pc.id : x.name === foe.name));
  if (i !== c.turn) await c.update({ turn: i });
  await ft.sleep(1500);
  return { round: c.round, turn: c.combatant?.name, token: hub.tokens.find((t) => t.actorId === pc.id)?.id };
}, { pc: setup.pc, foe: setup.foe, turn, fortune, adv });
// where things stand: the copy's Fortune, both sides' Advantage and the tracker
const now = () => inPage(({ pc, foe }) => {
  const c = game.combats.find((x) => x.getFlag("world", "fightTest")), C = game.actors.get(pc.id), adv = (a) => Number(a?.system?.status?.advantage?.value ?? 0);
  return { fortune: Number(C.system.status.fortune.value), adv: adv(C), foeAdv: adv(fromUuidSync(foe.uuid)), foeWounds: Number(fromUuidSync(foe.uuid)?.system?.status?.wounds?.value ?? 0), round: c.round, turn: c.combatant?.name };
}, { pc: setup.pc, foe: setup.foe });
// the copy's attack on the Bandit as the gold button rolls it, or (sheet) from the sheet at no target, its die set
const attack = ({ roll, sheet = false }) => inPage(async ({ pc, foe, roll, sheet }) => {
  const C = game.actors.get(pc.id), w = C.items.get(pc.weapon);
  let ctx = { skipDialog: true, skipTargets: true, fields: { rollMode: "publicroll" } };
  if (!sheet) {
    const prep = await MalusFight.prepare(C, w, foe.name, { button: true });
    if (prep.why) return { error: prep.why };
    ctx = { skipDialog: true, targets: prep.targets, fields: { modifier: prep.modifier ?? 0, rollMode: "publicroll" } };
  }
  const t = await C.setupWeapon(w, ctx);
  t.preData.roll = roll;
  t.preData.hitloc = 50;
  await t.roll();
  const kept = sheet ? await MalusFight.sheetRoll(t, { targets: [] }) : null;
  return { aid: t.message?.id ?? t.context?.messageId, kept };
}, { pc: setup.pc, foe: setup.foe, roll, sheet });
// the player's Fortune reroll as the roll's menu spends it, its die set
const reroll = (aid, roll) => inPage(async ({ aid, roll }) => {
  const t = game.messages.get(aid)?.system?.test;
  if (!t) return { error: "no test on the card" };
  const dice = t.rollDices.bind(t);
  t.rollDices = async function () { this.preData.roll = roll; this.preData.hitloc = 50; return dice(); };
  t.useFortune("reroll");   // the system does not wait for its own reroll
  return { ok: true };
}, { aid, roll });
const flagsOf = (aid) => inPage((aid) => { const m = game.messages.get(aid); return { ...(m?.flags?.["malus-narrator"] ?? {}), blocked: MalusLateSpend.blocked(aid) }; }, aid);
// the Thug beside the copy and on the tracker: two foes, so a roll at no target cannot say whom it was at
const castThug = () => inPage(async ({ pc, THUG }) => {
  const ft = window.__ft, hub = ft.hub(), c = game.combats.find((x) => x.getFlag("world", "fightTest"));
  let t = hub.tokens.find((x) => x.name === THUG);
  if (!t) {
    const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Human", as: THUG, at: "centre", hidden: true, side: "hostile" }] } }));
    for (let i = 0; i < 20 && !(t = hub.tokens.find((x) => x.name === THUG)); i++) await ft.sleep(250);
    if (!t) return { error: said };
  }
  const me = hub.tokens.find((x) => x.actorId === pc.id), s = hub.grid?.size ?? 100;
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0]]) {
    const x = Math.round(me.x / s) * s + dx * s, y = Math.round(me.y / s) * s + dy * s;
    if (hub.tokens.some((o) => o.id !== t.id && o.x < x + s && o.x + (o.width ?? 1) * s > x && o.y < y + s && o.y + (o.height ?? 1) * s > y)) continue;
    await ft.place(t, x, y);
    await ft.sleep(800);
    if (!MalusNPC.inReach(hub.tokens.get(me.id), hub.tokens.get(t.id))) continue;
    await hub.tokens.get(t.id).update({ hidden: false });
    if (!c.combatants.some((cb) => cb.tokenId === t.id)) { const [cb] = await c.createEmbeddedDocuments("Combatant", [{ tokenId: t.id, sceneId: hub.id, actorId: t.actorId }]); await c.rollInitiative([cb.id], { updateTurn: false }); }
    await c.unsetFlag("world", "malusEngaged");
    await ft.sleep(800);
    return { id: t.id };
  }
  return { error: `no free square beside ${me.name} for the ${THUG}` };
}, { pc: setup.pc, THUG });
const MISS = 94, DODGED = 25, HIT = 4, OPEN = 93;   // no doubles: no Fumble, no Critical; the Bandit just dodges, so a hit on 4 beats it

async function late() {
  await fresh();
  let t0 = Date.now() - 500;
  await force([{ roll: DODGED }]);
  const a = await attack({ roll: MISS });
  if (a.error || !a.aid) return fail("late. the copy's attack was rolled", a);
  check(await line(t0, /Miss:/), "late. the miss is told", await lines(t0));
  let f = await flagsOf(a.aid);
  check(f.turn?.who && f.turn.fortune === 2, "late. its card says which turn it was made in", f);
  // in time: the same turn still, the reroll is fought
  await inPage(async (pc) => { const c = game.combats.find((x) => x.getFlag("world", "fightTest")), i = c.turns.findIndex((x) => x.actor?.id === pc.id); if (c.turn !== i) await c.update({ turn: i }); }, setup.pc);
  t0 = Date.now() - 500;
  check((await reroll(a.aid, HIT)).ok, "late. a reroll in the same turn");
  check(await line(t0, /Hit, /), "late. in time it is fought: the hit is told", await lines(t0));
  check((await now()).fortune === 1, "late. and its Fortune point is spent (2 -> 1)", await now());
  // too late: a miss, then round to the copy's next turn
  await fresh();
  t0 = Date.now() - 500;
  await force([{ roll: DODGED }]);
  const b = await attack({ roll: MISS });
  check(await line(t0, /Miss:/), "late. a second miss is told", await lines(t0));
  await inPage(async (pc) => { const c = game.combats.find((x) => x.getFlag("world", "fightTest")), r = c.round; for (let i = 0; i < 6 && !(c.round > r && c.combatant?.actor?.id === pc.id); i++) { await c.nextTurn(); await window.__ft.sleep(1200); } return c.round; }, setup.pc);
  const was = await now();
  check(was.turn === setup.pc.token, "late. it is the copy's next turn", was);
  t0 = Date.now() - 500;
  f = await flagsOf(b.aid);
  check(f.blocked, "late. the card's menu offers no Fortune any more", f);
  await reroll(b.aid, HIT);
  await sleep(8000);
  const is = await now();
  check(is.fortune === 2, "late. the Fortune point is back", is);
  check(is.adv === was.adv && is.foeAdv === was.foeAdv && is.foeWounds === was.foeWounds, "late. nobody's Advantage or Wounds changed", { was, is });
  check(is.round === was.round && is.turn === was.turn, "late. the new turn stands: it is still the copy's", { was, is });
  check(!(await lines(t0)).some((l) => /Hit, |Miss:/.test(l)), "late. and the DM is told no second result", await lines(t0));
}

async function nobody() {
  const T = await castThug();
  if (T.error) return fail("nobody. set-up: a second foe beside the copy", T.error);
  await fresh();
  const t0 = Date.now() - 500;
  const a = await attack({ roll: HIT, sheet: true });
  check(a.kept?.case && !a.kept?.carried, "nobody. a sheet attack at no target, two foes in reach: the roll is at nobody", a);
  let f = await flagsOf(a.aid);
  check(!!f.nobody && f.blocked, "nobody. its card waits for a foe and takes no Fortune", f);
  await force([{ roll: OPEN }]);
  const at = await inPage(async (id) => {
    const hub = window.__ft.hub();
    if (canvas.scene?.id !== hub.id) { await hub.view(); await window.__ft.sleep(1500); }
    canvas.tokens?.get(id)?.setTarget(true, { releaseOthers: true });
    return [...game.user.targets].map((t) => t.name);
  }, setup.foe.token);
  check(at.length === 1 && at[0] === FOE, "nobody. set-up: this login targets the Bandit", at);
  check(await line(t0, new RegExp(`attacked ${FOE}\\b.*: ${HIT} against`)), "nobody. its player targets the Bandit: the same roll is the attack on it", await lines(t0));
  f = await flagsOf(a.aid);
  check(f.nobody === null || f.nobody === undefined, "nobody. and waits no more", f);
}

async function wound() {
  await fresh({ turn: "foe" });
  const t0 = Date.now() - 500;
  await force([{ roll: 11, hitloc: 50 }]);
  await ev(`MalusFight.ask("attack", ${JSON.stringify({ line: `> Attack: ${FOE} on ${setup.pc.token}`, mode: MODE })})`, 30000);
  await inPage(async ({ pc, OPEN }) => {   // the player defends with Dodge, then takes the hit
    const C = game.actors.get(pc.id);
    let hid = null;
    for (let i = 0; i < 80 && !hid; i++) { const id = C.flags?.oppose?.opposeMessageId, m = id ? game.messages.get(id) : null; if (m?.type === "handler" && !m.system?.opposedData?.resultMessageId) hid = id; else await window.__ft.sleep(250); }
    if (!hid) return null;
    const t = await C.setupSkill("Dodge", { skipDialog: true });
    t.preData.roll = OPEN;
    await t.roll();
    for (let i = 0; i < 40; i++) { await window.__ft.sleep(500); const st = game.messages.get(hid)?.getFlag("malus-narrator", "fight")?.state; if (st === "pending") { try { await MalusFight.choose(hid, "take"); } catch {} } if (["applied", "miss"].includes(st)) break; }
    return hid;
  }, { pc: setup.pc, OPEN });
  check(await line(t0, /Critical Wound to /), "wound. the Bandit's Critical wounds the copy", await lines(t0));
  await sleep(2500);
  const r = await inPage(async (pc) => {
    const hub = window.__ft.hub(), c = game.combats.find((x) => x.getFlag("world", "fightTest")), td = hub.tokens.find((t) => t.actorId === pc.id);
    const has = () => JSON.stringify(MalusSick.fightRecord(c)).includes(td.id) || JSON.stringify(MalusSick.fightRecord(c)).includes(td.actor.id);
    const owed = has(), was = await MalusSick.missed(td, []), after = has();
    if (was) await MalusSick.missedBack(was);
    return { owed, took: !!was, after, back: has(), record: MalusSick.fightRecord(c) };
  }, setup.pc);
  check(r.owed, "wound. the fight's record owes the copy an infection test for it", r);
  check(r.took && !r.after, "wound. How Did That Miss? takes it off", r);
  check(r.back, "wound. and undo puts it back", r);
}

async function tracker() {
  const T = await castThug();
  if (T.error) return fail("tracker. set-up: a second foe", T.error);
  await fresh({ turn: "foe" });
  const set = await inPage(() => ({ key: globalThis.Combat?.CONFIG_SETTING ?? null, all: (() => { try { return game.settings.get("core", globalThis.Combat?.CONFIG_SETTING ?? "combatTrackerConfig"); } catch (e) { return { error: e.message }; } })() }));
  info(`tracker. Foundry's setting ${set.key ?? "(no name on Combat)"}: ${JSON.stringify(set.all)}`);
  // as "> Combat: start" does it, whatever it was: off first, then the code's own switch
  const sw = await inPage(async () => {
    const C = await import("/modules/malus-narrator/combat.js"), key = globalThis.Combat?.CONFIG_SETTING ?? "combatTrackerConfig", was = game.settings.get("core", key);
    await game.settings.set("core", key, { ...(was.toObject?.() ?? was), skipDefeated: false });
    const did = await C.skipFallen(), now = game.settings.get("core", key);
    return { did, now: now.skipDefeated, kept: Object.keys(was).every((k) => k === "skipDefeated" || JSON.stringify(was[k]) === JSON.stringify(now[k])) };
  });
  check(sw.did && sw.now === true && sw.kept, "tracker. Skip Defeated is switched on, the other settings kept (it stays on: the DM's order counts on it)", sw);
  const r = await inPage(async (THUG) => {
    const c = game.combats.find((x) => x.getFlag("world", "fightTest")), down = c.combatants.find((cb) => cb.name === THUG);
    await down.update({ defeated: true });
    const seen = [c.combatant?.name];
    for (let i = 0; i < c.turns.length * 2; i++) { await c.nextTurn(); await window.__ft.sleep(1000); seen.push(c.combatant?.name); }
    return { seen, met: seen.slice(1).includes(THUG) };
  }, THUG);
  check(!r.met, "tracker. two Rounds round, never on the foe who is down", r.seen);
  await fresh();
  // who has acted is kept by the table's window, whichever that is: asked of the engine
  const acted = async () => {
    const at = await inPage((pc) => { const c = game.combats.find((x) => x.getFlag("world", "fightTest")); return { key: `${c.id}:${c.round}`, id: c.turns.find((x) => x.actor?.id === pc.id).tokenId }; }, setup.pc);
    const list = (await ev(`MalusFight.ask("state")`, 15000)).acted;
    return Array.isArray(list) ? list.some(([k, ids]) => k === at.key && ids.includes(at.id)) : null;
  };
  const t0 = Date.now() - 500, first = await acted();   // a Round nobody has struck in yet
  await force([{ roll: DODGED }]);
  await attack({ roll: MISS });
  await line(t0, /Miss:/);
  const then = await acted();
  check(first === false && then === true, "tracker. the copy's own attack is their Action this Round", { first, then });
}

async function words() {
  const r = await inPage(async (pc) => {
    const K = await import("/modules/malus-narrator/chat-kind.js"), C = game.actors.get(pc.id);
    const html = await game.wfrp4e.tables.formatChatRoll("scatter", {});
    const m = await ChatMessage.create({ content: String(html ?? ""), speaker: ChatMessage.getSpeaker({ actor: C }) });
    const typed = { speaker: m.speaker, content: "At their feet!", flags: { "malus-narrator": { by: "typed" } } };
    const out = { html: String(html ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 80), by: m.flags?.["malus-narrator"]?.by ?? null, machine: K.machinePost(m, m.author), typed: K.machinePost(typed, m.author) };
    await m.delete();
    return out;
  }, setup.pc);
  check(r.by === "code" && r.machine === true, "words. a scatter table posted under a PC's name is no typed line", r);
  check(r.typed === false, "words. the same words typed are", r);
}

async function leave() {
  await fresh({ adv: 2 });
  await post("/digest", { mode: MODE, clear: true });
  const r = await inPage(async ({ pc, foe }) => {
    const ft = window.__ft, hub = ft.hub(), c = game.combats.find((x) => x.getFlag("world", "fightTest")), me = hub.tokens.find((t) => t.actorId === pc.id), it = hub.tokens.get(foe.token), s = hub.grid?.size ?? 100;
    await MalusNPC.noteMelee(me, it, c.round, c);
    const from = { x: me.x, y: me.y };
    for (const [dx, dy] of [[-3, 0], [3, 0], [0, 3], [0, -3], [-3, -3], [3, 3]]) {
      const x = Math.round(me.x / s) * s + dx * s, y = Math.round(me.y / s) * s + dy * s;
      if (x < 0 || y < 0 || hub.tokens.some((o) => o.id !== me.id && Math.abs(o.x - x) < s && Math.abs(o.y - y) < s)) continue;
      await ft.place(me, x, y);
      if (!MalusNPC.inReach(hub.tokens.get(me.id), hub.tokens.get(it.id))) break;
    }
    await ft.sleep(3000);
    const out = !MalusNPC.inReach(hub.tokens.get(me.id), hub.tokens.get(it.id));
    return { out, from };
  }, { pc: setup.pc, foe: setup.foe });
  const d = await post("/digest", { mode: MODE });
  check(r.out, "leave. set-up: the copy stands out of the Bandit's reach", r);
  check(new RegExp(`moved out of ${FOE}'s reach while Engaged with it.*That is a Disengage.*> Do: advantage`).test(d.digest ?? ""), "leave. the DM's next digest has the line, with what it costs and what to write", d.digest);
  await post("/digest", { mode: MODE, clear: true });
}

try {
  for (const [k, part] of Object.entries({ late, nobody, wound, tracker, words, leave })) {
    if (!want(k)) continue;
    try { await part(); } catch (e) { fail(`${k}. the part ran to its end`, e?.message ?? String(e)); }
  }
} finally {
  await quiet(false).catch(() => {});
  await post("/digest", { mode: MODE, clear: true }).catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}
const after = await campaign();
check(JSON.stringify(after) === JSON.stringify(before), "7. the campaign's own characters are as they were");
finish();
