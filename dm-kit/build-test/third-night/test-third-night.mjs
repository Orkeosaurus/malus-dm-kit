// What the third practice night broke (issues #201, #202, #204, #209 to #211, played 2027-01-01): the PC step's test in Foundry, in
// the sandbox only, with no player in the game. The dice are set, the engine is quiet and the bridge keeps what it is sent (no DM
// turn): one sandbox copy a player owns against a Core "Human" cast as "Test Bandit". Its helpers are second-night's.
//   node dm-kit/build-test/third-night/test-third-night.mjs [--only aside,word,off,reroll,dual,turn,end] [--keep]
// Run from the clone's top folder, after the push is in. --keep: no sandbox reset.
//   aside    #209: a Charm the DM asked for, Fortune on it and a test that is owed go past a blow that waits; the Dodge answers it
//   word     #209: Charm is the defence when the DM's line says so
//   off      #209: "> Attack: ..., called off" ends the blow that waits: nobody is struck, and a Dodge after it answers nothing
//   reroll   #202: Fortune on a defence is the engine's to tell, no roll of the DM's
//   dual     #204: on the card that carries the Dual Wield button the striker is found where practice.js looks
//   turn     #210: whose turn it still is, who comes after, and who begins a Round after an Oops!
//   end      #211: the next Round's first blow is not told as the Round's end; one dead and one Prone at most
// #201 and the rest of #202 and #204 are the Python tests' and the next practice night's.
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
const quiet = (on) => ev(`(async () => { if (globalThis.MalusRoundEnd) MalusRoundEnd.quiet = ${on}; if (globalThis.MalusRounds) MalusRounds.hold = true; return MalusFight.ask("quiet", ${on}); })()`, 20000);
await quiet(true);
// a roll of the copy's own (the Charm) would reach the DM: the bridge keeps it instead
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
const MISS = 94, OPEN = 93, DODGED = 25, HIT = 4;      // no doubles: no Fumble, no Critical

// ---------- this test's own ----------
const ATTACK = `> Attack: ${FOE} on ${PC}`;
// the Bandit's blow on the copy, its die set; then the card that waits for the defence
async function struck(roll) {
  await force([{ roll }]);
  await ev(`MalusFight.ask("attack", ${JSON.stringify({ line: ATTACK, mode: MODE })})`, 60000);
  return inPage(async (pc) => { for (let i = 0; i < 60; i++) { const id = game.actors.get(pc.id).flags?.oppose?.opposeMessageId; if (id) return id; await window.__ft.sleep(250); } return null; }, setup.pc);
}
// how that card stands: waits (the copy's flag still points at it), open (no result), state (the engine's mark)
const stands = (hid) => inPage(({ pc, hid }) => { const m = game.messages.get(hid); return { waits: game.actors.get(pc.id).flags?.oppose?.opposeMessageId === hid, open: !m?.system?.opposedData?.resultMessageId, state: m?.getFlag("malus-narrator", "fight")?.state ?? null }; }, { pc: setup.pc, hid });
// a Skill of the copy's, rolled with its die set; fortune: and rolled again with Fortune -> {id, engine: the fight engine tells it, defending}
const skill = (name, roll, { mark = null, fortune = false } = {}) => inPage(async ({ pc, name, roll, mark, fortune }) => {
  const C = game.actors.get(pc.id), E = await import("/modules/malus-narrator/fight.js"), took = [];
  const h = Hooks.on("wfrp4e:rollTest", (t) => { if (t.actor?.id === C.id) took.push(!!E.engineTakes(t)); });
  try {
    const t = await C.setupSkill(name, { skipDialog: true, ...(mark ? { malusAside: mark } : {}) });
    t.preData.roll = roll;
    await t.roll();
    if (fortune) { await C.update({ "system.status.fortune.value": 2 }); await (t.message?.system?.test ?? t).useFortune("reroll"); }
    await window.__ft.sleep(1000);
    return { took, defending: !!t.context?.defending };
  } catch (e) { return { error: e.message, took }; } finally { Hooks.off("wfrp4e:rollTest", h); }
}, { pc: setup.pc, name, roll, mark, fortune });
const lost = () => inPage((pc) => { const w = game.actors.get(pc.id).system.status.wounds; return w.max - w.value; }, setup.pc);

async function aside() {
  await fresh({ turn: FOE });
  const t0 = Date.now() - 500, hid = await struck(30);
  if (!hid) return fail("aside. set-up: the Bandit's blow waits for the copy", await lines(t0));
  const charm = await skill("Charm", 12, { mark: "asked", fortune: true });
  check(!charm.error && charm.took.length === 2 && !charm.took.some(Boolean) && !charm.defending, "aside. a Charm the DM asked for, and Fortune on it, are the DM's to hear", charm);
  const a = await stands(hid);
  check(a.waits && a.open, "aside. and the blow still waits for a defence", a);
  const owed = await skill("Endurance", 90, { mark: "owed" }), b = await stands(hid);
  check(!owed.error && !owed.took.some(Boolean) && b.waits && b.open, "aside. so it does past a test that is owed", { owed, b });
  await defend(DODGED);
  check(/defended with Dodge: 25 against/.test((await line(t0, /defended with/)) ?? ""), "aside. the Dodge after them answers it", await lines(t0));
}

async function word() {
  await fresh({ turn: FOE });
  const t0 = Date.now() - 500, hid = await struck(30);
  if (!hid) return fail("word. set-up: the Bandit's blow waits for the copy", await lines(t0));
  const charm = await skill("Charm", 4, { mark: "defence" });
  check(!charm.error && charm.took[0] === true, "word. \"as a defence\" in the DM's line: the Charm is the engine's", charm);
  const l = await line(t0, /defended with|waits/, 40000);
  check(/defended with Charm: 4 against/.test(l ?? ""), "word. and it opposes the blow", l ?? await lines(t0));
  await ev(`MalusFight.ask("dropHolds")`, 15000);
}

async function off() {
  await fresh({ turn: FOE });
  const t0 = Date.now() - 500, hid = await struck(4);
  if (!hid) return fail("off. set-up: the Bandit's blow waits for the copy", await lines(t0));
  await ev(`MalusFight.ask("off", ${JSON.stringify({ line: `${ATTACK}, called off`, mode: MODE })})`, 30000);
  const l = await line(t0, /called off/, 15000), a = await stands(hid);
  check(/is called off: it strikes nobody/.test(l ?? ""), "off. the DM's line calls it off", l ?? await lines(t0));
  check(!a.waits && a.state === "dropped", "off. nothing waits for the copy any more", a);
  const dodge = await skill("Dodge", 20);
  check(!dodge.error && !dodge.took.some(Boolean) && !dodge.defending, "off. a Dodge after it answers nothing", dodge);
  check((await lost()) === 0, "off. and the copy is unhurt", await lost());
  await ev(`MalusFight.ask("off", ${JSON.stringify({ line: `${ATTACK}, called off`, mode: MODE })})`, 30000);
  check(await line(t0, /did nothing: no attack of .* waits/, 15000), "off. a second time it did nothing, and says so", await lines(t0));
}

async function reroll() {
  await fresh({ turn: FOE });
  const t0 = Date.now() - 500, hid = await struck(4);
  if (!hid) return fail("reroll. set-up: the Bandit's blow waits for the copy", await lines(t0));
  const d = await skill("Dodge", OPEN, { fortune: true });
  check(!d.error && d.took.length === 2 && d.took.every(Boolean), "reroll. the defence and Fortune on it are both the engine's, no roll of the DM's", d);
  for (let i = 0; i < 40; i++) { const s = await stands(hid); if (s.state === "pending") await inPage(async (h) => { try { await MalusFight.choose(h, "take"); } catch {} return true; }, hid); if (["applied", "miss"].includes(s.state)) break; await sleep(500); }
  const said = (await lines(t0)).filter((x) => /defended with Dodge/.test(x));
  check(said.length === 1, "reroll. one line tells how it ended", await lines(t0));
}

async function dual() {
  const made = [], held = await putAway();
  try {
    for (const x of [{ type: "weapon", name: "Hand Weapon" }, { type: "weapon", name: "Dagger", offhand: true }, { type: "talent", name: "Dual Wielder" }]) {
      const r = await give(x);
      if (r.error) return fail(`dual. set-up: ${x.name}`, r.error);
      made.push(r.id);
    }
    await fresh();
    const t0 = Date.now() - 500;
    await force([{ roll: OPEN }]);
    const a = await attack({ roll: HIT, weapon: made[0] });
    await line(t0, /Hit, /);
    const cards = await inPage(async ({ pc, aid }) => {
      await window.__ft.sleep(2000);
      const from = game.messages.contents.findIndex((m) => m.id === aid), out = [];
      for (const m of game.messages.contents.slice(Math.max(0, from))) {
        const el = document.querySelector(`[data-message-id="${m.id}"]`);
        if (!el || ![...el.querySelectorAll("a, button")].some((b) => /dual.?wield/i.test(`${b.textContent} ${b.dataset?.action ?? ""}`))) continue;
        out.push({ type: m.type, speaker: m.speaker?.actor === pc.id ? "the striker" : m.speaker?.alias ?? null, striker: m.system?.opposedTest?.attackerTest?.actor?.id === pc.id });
      }
      return out;
    }, { pc: setup.pc, aid: a.aid });
    check(cards.length > 0, "dual. a card of the strike carries the Dual Wield button", { a, cards });
    check(cards.every((c) => c.striker || c.speaker === "the striker"), "dual. and its striker is found where the practice window looks", cards);
  } finally { await drop(...made); await takeUp(held); }
}

// the copy's player is not in the game, so nobody would hold the turn: for this part somebody does
const held = (on) => inPage((on) => { const H = globalThis.MalusHands; if (on) { H.__noTurn ??= H.noTurn; H.noTurn = () => false; } else if (H.__noTurn) { H.noTurn = H.__noTurn; delete H.__noTurn; } return true; }, on);
async function turn() {
  await held(true);
  try {
    const still = new RegExp(`Round \\d+\\. It is still ${esc(PC)}'s turn, until their player ends it; after it comes ${esc(FOE)}\\.`);
    await fresh();
    let t0 = Date.now() - 500;
    await force([{ roll: DODGED }]);
    await attack({ roll: 99 });
    const fumble = await line(t0, /fumbled/);
    check(still.test(fumble ?? ""), "turn. after a Fumble of the copy's the line says that it is still its turn", fumble ?? await lines(t0));
    await fresh();
    t0 = Date.now() - 500;
    await force([{ roll: DODGED }]);
    await attack({ roll: MISS });
    const plain = await line(t0, /Miss:/);
    check(new RegExp(`Next: ${esc(FOE)}'s turn\\.`).test(plain ?? ""), "turn. after a plain miss it says Next, as code moves the tracker on", plain ?? await lines(t0));
    const next = await inPage(async ({ pc, FOE }) => {
      const c = game.combats.find((x) => x.getFlag("world", "fightTest")), hub = window.__ft.hub(), i = c.turns.findIndex((t) => t.name === FOE), first = c.turns[0];
      await c.update({ turn: i });
      await window.__ft.sleep(1000);
      const plainly = MalusFight.roundAndNext(hub, c.turns[i].tokenId).next;
      await first.setFlag("malus-narrator", "oops", { last: c.round + 1 });
      const late = MalusFight.roundAndNext(hub, c.turns[i].tokenId).next;
      await first.unsetFlag("malus-narrator", "oops");
      return { order: c.turns.map((t) => t.name), last: i === c.turns.length - 1, first: first.name, plainly, late };
    }, { pc: setup.pc, FOE });
    check(next.last && next.plainly === next.first && next.late !== next.first, "turn. one who acts last in the next Round is not its first", next);
  } finally { await held(false); }
}

async function end() {
  await fresh({ turn: FOE });
  const r = await inPage(async ({ FOE }) => {
    const c = game.combats.find((x) => x.getFlag("world", "fightTest")), cb = c.combatants.find((x) => x.name === FOE), a = cb.actor;
    await a.addCondition("bleeding", 1);
    await window.__ft.sleep(1000);
    const round = c.round, n = MalusRoundEnd.lines.length;
    await c.nextRound();
    await window.__ft.sleep(1500);
    await MalusFight.damage(`> Damage: ${FOE}, 60`);
    for (let i = 0; i < 80 && MalusRoundEnd.lines.length === n; i++) await window.__ft.sleep(500);
    await window.__ft.sleep(1500);
    const count = (k) => a.effects.filter((e) => e.statuses?.has(k)).length;
    return { round, active: MalusRoundEnd.activeGM?.() ?? null, lines: MalusRoundEnd.lines.slice(n).map((l) => l.text), wounds: a.system.status.wounds.value, dead: count("dead"), prone: count("prone"), unconscious: count("unconscious") };
  }, { FOE }, 120000);
  const l = r.lines[0] ?? "";
  check(r.wounds === 0, "end. the blow after the Round's end put the Bandit at 0 Wounds", r);
  check(/Bleeding/.test(l) && !/Unconscious|Prone|died|dead/.test(l), "end. the Round's end tells the Bleeding, and nothing of the blow after it", r);
  check(r.dead <= 1 && r.prone <= 1 && r.unconscious <= 1, "end. no Condition stands on it twice", r);
}

try {
  for (const [k, part] of Object.entries({ aside, word, off, reroll, dual, turn, end })) {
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
