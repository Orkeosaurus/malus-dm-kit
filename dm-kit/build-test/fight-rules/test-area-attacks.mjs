// Areas by code, Build 2 (issue #178, brief project-files/briefs/area-of-effect.md, "How to check it worked", its checks 7 to
// 10): creatures and guns that hit more than one, for real in Foundry. Run from the clone's top folder with no player in the
// game, after the push is in, every GM window reloaded (reload-gm.mjs) and the bridge restarted
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs: do_lines.py reads "> Do: whirlwind" and "> Do: breath"):
//   node dm-kit/build-test/fight-rules/test-area-attacks.mjs              every check, then the clean-up and the sandbox reset
//   node dm-kit/build-test/fight-rules/test-area-attacks.mjs --only bh    only the parts named (the letters below)
//   node dm-kit/build-test/fight-rules/test-area-attacks.mjs --keep       the same, without the reset at the end
// Silent: the world setting "Background sounds" is on since 12-30, so first
//   node dm-kit/build-test/background-sounds/test-beds.mjs --switch off     and --switch on once every test here has run
//   (the "Fight sounds" are put off by fight-lib.mjs itself; test-fight-sounds.mjs --switch on, last, puts them back)
// Then, beside it (what held before still holds): test-fight-rules.mjs --only t (thrown weapons: scatter, Blast, Incendiary),
// test-one-more-strike.mjs (it shares the attack line and its settling), ../fight-engine/test-table-rules.mjs, ../fight-engine/test-fight.mjs, ../magic/test-areas.mjs, test-magic-lines.mjs,
// test-pc-casting.mjs, test-pc-praying.mjs, test-summoning.mjs (#176) and ../sandbox/test-check.mjs.
// In the sandbox only, on a free block of the hub: the set-up of ../fight-engine, the Core "Human" cast as "Test Bandit" (it
// is given each creature's trait in turn) and four more with 60 Wounds each, one sandbox copy with its player in the game
// from a headless Edge, and a second copy played by this login (on the tracker where it takes part). Every die is set. Everything made is taken off at the end and
// the copies are put back as they were. No DM turn is spent (every line is kept quiet).
//   0. the build in this login, the table's window and the player's
//   b. a Dragon's Breath over two PCs and an NPC: 2 Advantage gone, one roll, a Dodge button alone for the player, one line
//      when the last has rolled, one on the way there in it, the hidden one only named to the DM, its Action still to come;
//      with 1 Advantage refused; two of them Prone, and the roll no easier for it. Then one of smoke: the ring, its walls stop sight and not a step, and they go with it
//   v. a Troll's Vomit: 3 Advantage, those beside its target, Stunned, 1 damage to what they wear, no box opens
//   h. a Banshee's Howl: no roll to hit, all its Advantage, everyone living in earshot, their Endurance Tests
//   s. a blunderbuss at Short range takes in those near its target, at Point Blank and Extreme its Damage goes up and down by
//      its Spread, once; a player's roll of one names who it takes in before the die is thrown
//   w. Whirlwind of Death on three: a player's, from the talent's own button, its foe picked by the DM's line; and a foe's
//   c. Corrosive Blood from a sword blow: everyone Engaged loses Wounds once, in a line of its own, the trait's card kept out
//   t. a Bear's Bite with 1 Advantage: gone, its Action still there; with none refused; no weapon named: its Weapon trait
//   m. the spell Breath: an NPC's rolled at once, a player's from their button once the DM said which sort; no trait is left
//   and for each of them (not the Bite): its picture at the size of the area played once, and a fog drifts in the smoke
//   9. nothing reached the campaign's PCs; no DM turn was given; no area, wall, token or item is left
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { F, FOE, sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart, freeBlock, giveRangedSkill } from "../fight-engine/fight-lib.mjs";
import { TARGET, j, rx, waitFor, dmState, doLine, ask, askF, askT, sameBuild, pv, inPlayer, openPlayer, closePlayer, casterOf, pressGold, putTarget, rollFor, keepOf, putBack, castsSince, linesSince as castLines } from "../magic/pc-lib.mjs";
import { standOn, clearHub, routinesBack, wholeAgain, startFight, endFight, castHumans, giveSpells, giveMagick } from "../magic/area-lib.mjs";

const KEEP = process.argv.includes("--keep");
const ONLY = process.argv.includes("--only") ? String(process.argv[process.argv.indexOf("--only") + 1] ?? "").toLowerCase() : "bvhswctm";
const want = (k) => ONLY.includes(k);
const FRIEND = "Test Friend", ALLY = "Test Ally", LURKER = "Test Lurker", MINE = [TARGET, FRIEND, ALLY, LURKER];
const COLS = 9, ROWS = 5, WOUNDS = 60;

// ---------- 0. the table and the build ----------
const { prevScene } = await ready();
const before = await campaign();
await sameBuild();
const dm0 = await dmState();
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before the test changes anything", bk);
} catch (e) { fail("0. world backup", e.message); finish(); }
const left0 = await inPage(({ names }) => { const hub = window.__ft.hub(); return hub ? { ours: hub.tokens.filter((t) => names.includes(t.name)).length, hid: (hub.getFlag("world", "fightTestHid") ?? []).length } : null; }, { names: [FOE, ...MINE] });
if (left0?.ours || left0?.hid) {
  info(`an earlier run was cut off (${left0.ours} of its fighters on the hub, ${left0.hid} token(s) still hidden for it): the sandbox is put back first`);
  await backToStart(null);
}
const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc, PC = setup.pc.token;
// the second copy: another one a player owns, on the hub (its token is made when it has none)
const two = await inPage(async ({ id }) => {
  const hub = window.__ft.hub(), a = game.actors.find((x) => x.type === "character" && x.getFlag("world", "tutorialCopy") && x.hasPlayerOwner && x.id !== id);
  if (!a) return null;
  let t = hub.tokens.find((x) => x.actorId === a.id), made = false;
  if (!t) { [t] = await hub.createEmbeddedDocuments("Token", [(await a.getTokenDocument({ x: 0, y: 0, hidden: true }, { parent: hub })).toObject()]); made = true; }
  return { id: a.id, uuid: a.uuid, token: t.name, tokenId: t.id, made };
}, { id: C.id });
if (!two) fail("0. set-up: a second sandbox copy that a player owns");
const PC2 = two?.token ?? null, PCS = [PC, PC2].filter(Boolean), ALL = [...PCS, FOE, ...MINE];
info(`the creature: ${FOE}; the copies: ${PC}, played by ${C.player ?? "nobody"}, and ${PC2}; on ${setup.hub}`);

// ---------- helpers ----------
let blk = null, player = false, hub = null, magickWas = null, heldPC = null;
const keeps = {}, spots = {};
const stand = async (label, at, hide = [LURKER]) => {
  const rest = Object.fromEntries(ALL.filter((n) => !at[n]).map((n, i) => [n, [i, 4]]));       // whoever has no part in it: hidden on the last row
  const off = await standOn(blk, { ...rest, ...at }, [...hide, ...Object.keys(rest)]);
  if (off.length) fail(`${label} set-up: everyone on their square`, off);
};
const whole = () => wholeAgain({ names: ALL, W: WOUNDS, pcs: PCS });
// {name: {w: Wounds, n: changes of them since whole(), conds: {id: how many}, adv}}
const look = () => inPage(({ names }) => Object.fromEntries(names.map((n) => { const a = window.__ft.hub().tokens.find((x) => x.name === n)?.actor;
  return [n, a ? { w: window.__ft.W(a), n: window.__ft.counts.get(a.uuid) ?? 0, adv: window.__ft.adv(a), conds: Object.fromEntries(a.effects.filter((e) => e.isCondition).map((e) => [e.conditionId, Number(e.conditionValue ?? 1) || 1])) } : null]; })), { names: ALL });
const setAdv = (name, n) => inPage(async ({ name, n }) => { const a = window.__ft.hub().tokens.find((t) => t.name === name).actor; if (window.__ft.adv(a) !== n) await a.setAdvantage(n); await window.__ft.sleep(500); return window.__ft.adv(a); }, { name, n });
const setChars = (name, chars) => inPage(async ({ name, chars }) => { const a = window.__ft.hub().tokens.find((t) => t.name === name).actor;
  await a.update(Object.fromEntries(Object.entries(chars).flatMap(([k, v]) => [[`system.characteristics.${k}.initial`, v], [`system.characteristics.${k}.advances`, 0]]))); return Object.fromEntries(Object.keys(chars).map((k) => [k, a.system.characteristics[k].value])); }, { name, chars });
// an item from an owned pack on one of ours, in place of what an earlier part gave them (take). -> {id, name} | {error}
const give = (name, { type, item, from = "wfrp4e-core", changes = {}, ammo = false }) => inPage(async ({ name, type, item, from, changes, ammo }) => {
  const a = window.__ft.hub().tokens.find((t) => t.name === name).actor;
  const find = async (mod, type, ok) => { for (const p of game.packs.filter((p) => p.documentName === "Item" && p.metadata?.packageName === mod)) for (const e of await p.getIndex({ fields: ["type"] })) if (e.type === type && ok(e.name)) return p.getDocument(e._id); return null; };
  const add = async (doc, more) => { const d = doc.toObject(); delete d._id; const [m] = await a.createEmbeddedDocuments("Item", [foundry.utils.mergeObject(d, more)]); return m; };
  const src = await find(from, type, (n) => n === item);
  if (!src) return { error: `no ${type} "${item}" in ${from}` };
  let it = await add(src, changes);
  if (type === "weapon") {
    const up = { "system.equipped.value": true };
    if (ammo) { const b = await find("wfrp4e-core", "ammunition", (n) => /^Bullet(s)? and Powder/i.test(n)); if (!b) return { error: "no Bullet and Powder in the Core pack" }; up["system.currentAmmo.value"] = (await add(b, { system: { quantity: { value: 20 } } })).id; }
    if (it.system?.loading) Object.assign(up, { "system.loaded.value": true, "system.loaded.amt": 1 });
    await it.update(up);
    it = a.items.get(it.id);
  }
  await window.__ft.sleep(300);
  return { id: it.id, name: it.name, uuid: a.uuid };
}, { name, type, item, from, changes, ammo });
const itemsOf = (name) => inPage(({ name }) => window.__ft.hub().tokens.find((t) => t.name === name).actor.items.map((i) => i.id), { name });
const take = (name, keep) => inPage(async ({ name, keep }) => { const a = window.__ft.hub().tokens.find((t) => t.name === name).actor, ids = a.items.filter((i) => !keep.includes(i.id)).map((i) => i.id); if (ids.length) await a.deleteEmbeddedDocuments("Item", ids); return ids.length; }, { name, keep });
// what one of ours holds, put away: [{id, offhand}] of it, for takeUp. A PC's hands are full by the system's own rule, which
// refuses one weapon more ("You can't equip any more weapons.", PC run 1, 2027-01-01); a creature's are not
const putAway = (name) => inPage(async ({ name }) => { const a = window.__ft.hub().tokens.find((t) => t.name === name).actor, on = a.itemTypes.weapon.filter((w) => w.system.isEquipped).map((w) => ({ id: w.id, offhand: !!w.system.offhand?.value }));
  for (const w of on) await a.items.get(w.id).update({ "system.equipped.value": false }); return on; }, { name });
const takeUp = (name, held) => inPage(async ({ name, held }) => { const a = window.__ft.hub().tokens.find((t) => t.name === name).actor;
  for (const w of held) { await a.items.get(w.id)?.update({ "system.equipped.value": true }); if (w.offhand) await a.items.get(w.id)?.update({ "system.offhand.value": true }); } return true; }, { name, held });
const engage = (pairs) => inPage(async ({ pairs }) => { const hub = window.__ft.hub(), c = game.combats.find((x) => x.getFlag("world", "fightTest")), t = (n) => hub.tokens.find((x) => x.name === n);
  for (const [a, b] of pairs) await MalusNPC.noteMelee(t(a), t(b), null, c); await window.__ft.sleep(600); return pairs.map(([a]) => a).filter((a, i, l) => l.indexOf(a) === i).map((a) => [a, MalusNPC.engagedWith(t(a)).map((o) => o.name)]); }, { pairs });
// has it made its Action in the fight that runs? (an older fight's are on the list until the next Action: PC run 2, 2027-01-01)
const acted = async (name) => { const at = await inPage(({ name }) => ({ id: window.__ft.hub().tokens.find((t) => t.name === name).id, c: game.combats.find((x) => x.getFlag("world", "fightTest"))?.id ?? null }), { name });
  return ((await askF("state")).acted ?? []).some(([k, ids]) => !!at.c && k.startsWith(`${at.c}:`) && ids.includes(at.id)); };
const boxes = () => inPage(() => [...(foundry.applications.instances?.values?.() ?? [])].filter((a) => a instanceof foundry.applications.api.DialogV2).map((a) => a.title ?? a.id));
// the engine's lines for the DM since a time, their tag off
const linesSince = async (t0) => (await askF("state")).lines.filter((l) => l.at >= t0).map((l) => String(l.text).replace(F.TAG, "").trim());
// every opposed card of one attack: {id, who, settled, open}
const cards = (aid) => inPage(({ aid }) => game.messages.filter((m) => m.type === "handler" && m.system?.opposedData?.attackerMessageId === aid).map((m) => ({ id: m.id, state: m.getFlag("malus-narrator", "fight")?.state ?? null,
  who: m.system.opposedHandler?.target?.name ?? null, damage: game.messages.filter((r) => r.type === "opposed" && r.system?.handlerId === m.id).at(-1)?.system?.opposedTestData?.opposeResult?.damage?.value ?? null,
  diff: game.messages.filter((r) => r.type === "opposed" && r.system?.handlerId === m.id).at(-1)?.system?.opposedTestData?.opposeResult?.differenceSL ?? null })), { aid });   // diff: the SL it won by, a defence's taken off
const cardOf = (aid) => inPage(({ aid }) => { const t = game.messages.get(aid)?.system?.test; return t ? { roll: t.result?.roll, target: Number(t.result?.target), sl: Number(t.result?.SL ?? 0), item: t.item?.name ?? null, at: (t.context?.targets ?? []).length } : null; }, { aid });
// a line written by the DM, its dice set (the attack's, then each NPC's defence); held hits are taken at once. until: how
// many lines, or words one must hold. -> {aid, t0, lines, text}
async function attack(line, dice = [], { until = 1, ms = 60000, then = null } = {}) {
  await askF("force", dice.map((roll) => ({ roll, hitloc: 50 })));
  const t0 = Date.now() - 300;
  const at = await askF("attack", { line, mode: "tutorial" }).catch((e) => ({ error: e.message }));
  const aid = at?.messageId ?? null;
  if (then) await then(aid, t0);
  return { ...(await told(aid, t0, until, ms)), at };
}
async function told(aid, t0, until = 1, ms = 60000) {
  const done = (l) => (until instanceof RegExp ? l.some((x) => until.test(x)) : l.length >= until);
  let lines = [];
  for (const end = Date.now() + ms; Date.now() < end; await sleep(700)) {
    lines = await linesSince(t0);
    if (done(lines)) break;
    if (aid) for (const c of await cards(aid)) if (c.state === "pending") await ev(`MalusFight.choose(${JSON.stringify(c.id)}, "take")`).catch(() => {});
  }
  await sleep(1500);
  lines = await linesSince(t0);
  await askF("force", []);
  return { aid, t0, lines, text: lines.join(" ") };
}
// a copy's Dodge, rolled by this login as its sheet would, on the card of this attack
const dodge = (uuid, aid, roll) => inPage(async ({ uuid, aid, roll }) => {
  const a = fromUuidSync(uuid);
  let h = null;
  for (let i = 0; i < 40 && !h; i++) { h = game.messages.find((m) => m.type === "handler" && m.system?.opposedData?.attackerMessageId === aid && m.system.opposedHandler?.target?.actor?.uuid === uuid) ?? null; if (!h) await window.__ft.sleep(500); }
  if (!h) return { error: "no card is open at them" };
  MalusFight.forceHere([{ roll }]);
  const t = await MalusFight.defend(a, "dodge", h.id);
  return { roll: t?.result?.roll, target: t?.result?.target };
}, { uuid, aid, roll });
const fightLabels = () => inPlayer(() => MalusFight.offers());
// the player's own button, its die set
const pressFight = (words, roll) => inPlayer(async ({ words, roll }) => {
  const o = MalusFight.fightOffers().find((x) => x.label.includes(words));
  if (!o) return "no such button";
  if (roll != null) MalusFight.forceHere([{ roll }]);
  const drawn = [...document.querySelectorAll(".mdm-preset button, .mdm-chat-preset button")].some((b) => !b.closest("[hidden]") && b.textContent.includes(words));
  await Promise.race([o.run(), new Promise((r) => setTimeout(r, 5000))]);
  return drawn ? "drawn and pressed" : "pressed (not drawn in this window)";
}, { words, roll });
const smokes = () => inPage(() => { const hub = window.__ft.hub(); return { rings: hub.regions.filter((r) => r.flags?.["malus-narrator"]?.area).length, walls: hub.walls.filter((w) => w.flags?.["malus-narrator"]?.smoke).length }; });
// the picture at the area's true size (Build 3, ../effects/test-magic.mjs 8m plays each one alone): once a blow, by the table's window
const shown = async (label, t0) => { const d = (await ev(`MalusEffects.ask("state")`, 20000)).plays.filter((p) => p.kind === "area blow" && p.at >= t0).map((p) => p.skipped ?? p.error ?? p.plan.length);
  check(d.length === 1 && d[0] > 0, `${label} its picture played once`, d); };
const names = (said, list) => list.every((n) => said.includes(n));
// a copy's Dodge that fails by 1 SL: they are hit, and not hard
const nearMiss = async (id) => rollFor(-1, await inPage(({ id }) => MalusFight.defenceOptions(game.actors.get(id)).find((o) => o.kind === "dodge").target, { id })) ?? 92;

try {
  await askF("quiet", true);
  await askT("quiet", true);
  await ev("(MalusRoundEnd.quiet = true, globalThis.MalusRounds && (MalusRounds.hold = true), true)");
  for (const a of [C, two].filter(Boolean)) keeps[a.id] = await keepOf(a.id);
  for (const n of PCS) spots[n] = await inPage(({ n }) => { const t = window.__ft.hub().tokens.find((x) => x.name === n); return { x: t.x, y: t.y, hidden: t.hidden }; }, { n });
  await ask("dropCasts", { actorId: C.id });
  hub = await clearHub(ALL);
  if (hub.names.length) info(`hidden for the test: ${hub.names.join(", ")}`);
  blk = await freeBlock(COLS, ROWS);
  if (blk.error) throw new Error(blk.error);
  await putTarget();
  const made = await castHumans({ names: MINE, foe: FOE, pcs: PCS, friends: [ALLY], W: WOUNDS });
  if (made.error) throw new Error(made.error);
  info(`${FOE}'s numbers for the test: ${j(await setChars(FOE, { ws: 60, bs: 60, s: 35, t: 35, i: 40 }))}`);
  for (const n of [TARGET, FRIEND, ALLY]) await setChars(n, { ag: 30, t: 30, ws: 30 });
  const own = await itemsOf(FOE), ownT = await itemsOf(TARGET);
  await openPlayer(C.player);
  player = true;
  check((await pv("globalThis.MalusFight?.build ?? null")) === F.BUILD, "0. the player's window runs the same fights by code");
  const had = await boxes();
  const DODGE_BAD = 92;                   // no double, and a miss for everyone here

  // ---------- b. Breath ----------
  if (want("b")) {
    const fire = await give(FOE, { type: "trait", item: "Breath", changes: { flags: { wfrp4e: { breath: "fire" } }, system: { specification: { value: "4" } } } });
    if (fire.error) throw new Error(fire.error);
    await stand("b.", { [FOE]: [0, 2], [ALLY]: [3, 2], [PC]: [6, 2], ...(PC2 ? { [PC2]: [6, 3] } : {}), [TARGET]: [7, 2], [LURKER]: [6, 1], [FRIEND]: [6, 0] }, [LURKER]);
    await whole();
    // the second copy is on the tracker: a PC whose player is not in the game is left out of a Breath unless the DM put them there (#203)
    await startFight([FOE, TARGET, ALLY, PC2].filter(Boolean));
    await setAdv(FOE, 1);
    let r = await attack(`> Attack: ${FOE}, Breath on ${PC}`, [], { ms: 20000 });
    info(`b. with 1 Advantage: ${r.text}`);
    check(/did nothing: .* has 1 Advantage and its Breath takes 2\./.test(r.text) && !r.aid && (await look())[FOE].adv === 1, "b. with 1 Advantage it is refused, and nothing is rolled or paid", r);
    await setAdv(FOE, 2);
    // two of those in it lie Prone: that eases a blow in melee, and must not ease the one roll at them all
    await inPage(async ({ names }) => { for (const n of names) await window.__ft.hub().tokens.find((t) => t.name === n).actor.addCondition("prone"); await window.__ft.sleep(500); }, { names: [ALLY, TARGET] });
    let mid = null, labels = null, pressed = null, second = null, early = null;
    r = await attack(`> Attack: ${FOE}, Breath on ${PC}`, [51, DODGE_BAD, DODGE_BAD], { until: /it takes in/, then: async (aid, t0) => {
      mid = await waitFor(async () => { const c = await cards(aid); return c.length >= 3 + (PC2 ? 1 : 0) ? { cards: c.map((x) => x.who), adv: (await look())[FOE].adv } : null; }, 20000);
      labels = await waitFor(async () => { const l = await fightLabels(); return l.some((x) => /^Defend with/.test(x)) ? l.filter((x) => /^Defend with/.test(x)) : null; }, 15000);
      pressed = await pressFight("Defend with Dodge", await nearMiss(C.id));
      await sleep(3000);
      early = await linesSince(t0);
      if (two) second = await dodge(two.uuid, aid, await nearMiss(two.id));
    } });
    info(`b. ${r.text}`);
    const rolled = r.aid ? await cardOf(r.aid) : null, n1 = await look(), IN = [...PCS, TARGET, ALLY];
    const bs = await inPage(({ n }) => window.__ft.hub().tokens.find((t) => t.name === n).actor.system.characteristics.bs.value, { n: FOE });
    check(mid?.adv === 0, "b. 2 Advantage are gone as it breathes", mid);
    check(j([...(mid?.cards ?? [])].sort()) === j([...IN].sort()), "b. one roll, a card at each one it takes in: the two PCs, the NPC beside them and the one on the way", { mid, rolled });
    check(rolled?.target === bs && rolled?.at === IN.length, `b. it is rolled on the creature's own ${bs}, whoever lies Prone in it, at all ${IN.length} of them`, rolled);
    check(labels?.length === 1 && labels[0].startsWith("Defend with Dodge"), "b. the player's window has a Dodge button, and no other defence", labels);
    info(`b. ${PC}'s player: ${pressed}; ${PC2} (this login): ${j(second)}`);
    if (two) check(!(early ?? []).some((l) => /it takes in/.test(l)), "b. nothing is told while one of them has yet to roll", early);
    const told1 = r.lines.filter((l) => /it takes in/.test(l));
    check(told1.length === 1 && new RegExp(`one roll against each of the ${IN.length} it takes in`).test(told1[0]) && names(told1[0], IN), "b. one line tells the lot", r.lines);
    for (const n of IN) check(n1[n].n === 1 && new RegExp(`${rx(n)} Wounds \\d+ -> ${n1[n].w}\\b`).test(r.text) && !!n1[n].conds.ablaze, `b. ${n} lost Wounds once, as the line says, and is Ablaze`, n1[n]);
    check(n1[LURKER].n === 0 && new RegExp(`Hidden in it, no player was told, left to you: [^.]*${rx(LURKER)}`).test(r.text), "b. the hidden one is unhurt and named to the DM alone", { said: r.text, now: n1[LURKER] });
    check(n1[FRIEND].n === 0 && !r.text.includes(FRIEND), "b. the one four yards from its target is untouched", n1[FRIEND]);
    check(!(await acted(FOE)), "b. it was a Free Attack: its Action is still to come");
    await shown("b.", r.t0);
    const spied = await inPlayer(({ who, t0 }) => game.messages.contents.filter((x) => x.timestamp >= t0 && x.visible && `${x.content} ${x.flavor}`.includes(who)).length, { who: LURKER, t0: r.t0 });
    check(spied === 0, "b. nothing the player can read names the hidden one", spied);

    // smoke: seen by the player's own window
    await take(FOE, own);
    await give(FOE, { type: "trait", item: "Breath", changes: { flags: { wfrp4e: { breath: "smoke" } }, system: { specification: { value: "1" } } } });
    await whole();
    await setAdv(FOE, 2);
    await stand("b.", { [FOE]: [0, 2], [TARGET]: [4, 2], [PC]: [8, 2] });
    r = await attack(`> Attack: ${FOE}, Breath on ${TARGET}`, [41, DODGE_BAD], { until: /it takes in/ });
    info(`b. ${r.text}`);
    const s0 = await waitFor(async () => { const s = await smokes(); return s.walls ? s : null; }, 10000);
    check(s0?.rings === 1 && s0?.walls === 16, "b. a Breath of smoke leaves one ring on the map, with its walls", s0);
    const loop = await waitFor(async () => { const l = (await ev(`MalusEffects.ask("state")`, 20000)).loops ?? []; return l.length ? l : null; }, 15000);
    check(loop?.length === 1, "b. and its fog drifts in it", loop);
    const through = (a, b) => inPlayer(async ({ a, b, blk }) => { await new Promise((r) => setTimeout(r, 1000)); const p = ([c, r]) => ({ x: blk.x + (c + 0.5) * blk.gs, y: blk.y + (r + 0.5) * blk.gs }), B = CONFIG.Canvas.polygonBackends;
      return { sight: !!B.sight.testCollision(p(a), p(b), { type: "sight", mode: "any" }), move: !!B.move.testCollision(p(a), p(b), { type: "move", mode: "any" }) }; }, { a, b, blk });
    const t1 = await through([8, 2], [0, 2]);
    check(t1.sight === true && t1.move === false, "b. in the player's window nobody sees through it, and nobody is stopped by it", t1);
    const ended = await ask("area", { op: "end", who: FOE, spell: null });
    await sleep(2000);
    const s1 = await smokes(), t2 = await through([8, 2], [0, 2]);
    check(!s1.rings && !s1.walls && t2.sight === false, "b. when it is over the ring and its walls are gone, and they see again", { ended, s1, t2 });
    await endFight();
    await take(FOE, own);
  }

  // ---------- v. Vomit ----------
  if (want("v")) {
    await give(FOE, { type: "trait", item: "Vomit" });
    const blade = await give(TARGET, { type: "weapon", item: "Hand Weapon" });
    await stand("v.", { [FOE]: [0, 2], [TARGET]: [1, 2], [ALLY]: [2, 2], [FRIEND]: [5, 2] });
    await whole();
    await startFight([FOE, TARGET, ALLY]);
    await setAdv(FOE, 3);
    const r = await attack(`> Attack: ${FOE}, Vomit on ${TARGET}`, [41, DODGE_BAD, DODGE_BAD], { until: /it takes in/ });
    const n = await look();
    info(`v. ${r.text}`);
    await shown("v.", r.t0);
    // 1 and not 0: the blow it wins gains it 1, as any does
    check(n[FOE].adv === 1 && /for 3 Advantage/.test(r.text) && /each of the 2 it takes in/.test(r.text), "v. 3 Advantage gone and 1 won by the blow, one roll at the two within 2 yards", { r: r.lines, adv: n[FOE].adv });
    for (const x of [TARGET, ALLY]) check(n[x].n === 1 && n[x].conds.stunned === 1, `v. ${x} lost Wounds once and is Stunned once`, n[x]);
    check(n[FRIEND].n === 0, "v. whoever stands farther off is untouched", n[FRIEND]);
    const worn = await inPage(({ name, id }) => window.__ft.hub().tokens.find((t) => t.name === name).actor.items.get(id)?.system?.damageToItem?.value ?? null, { name: TARGET, id: blade.id });
    check(worn === 1 && /The acid does 1 damage to [^.]*Hand Weapon/.test(r.text), "v. the acid does 1 damage to the weapon in hand, and the line says so", { worn, blade });
    await endFight();
    await take(FOE, own); await take(TARGET, ownT);
  }

  // ---------- h. the Howl ----------
  if (want("h")) {
    await give(FOE, { type: "trait", item: "Ghostly Howl" });
    await stand("h.", { [FOE]: [0, 2], [TARGET]: [3, 2], [ALLY]: [6, 2], [FRIEND]: [8, 0] });
    await whole();
    await startFight([FOE, TARGET, ALLY, FRIEND]);
    await setAdv(FOE, 4);
    await askT("force", [91, 91, 91]);
    const cards0 = await inPage(() => game.messages.size);
    const r = await attack(`> Attack: ${FOE}, Ghostly Howl`, [], { until: /howled/, ms: 90000 });
    await askT("force", []);
    const n = await look();
    info(`h. ${r.text}`);
    await shown("h.", r.t0);
    check(n[FOE].adv === 0 && /for 4 Advantage\): it reaches everyone living within 40 yards/.test(r.text), "h. all its Advantage is gone, and it reaches its Initiative in yards", r.lines);
    for (const x of [TARGET, ALLY, FRIEND]) check(n[x].n === 1 && n[x].conds.deafened === 3 && !!n[x].conds.broken, `h. ${x} lost Wounds once, is Deafened three times, and Broken on a failed Endurance Test`, n[x]);
    const attacks = await inPage(({ from }) => game.messages.contents.slice(from).filter((m) => m.type === "handler").length, { from: cards0 });
    check(attacks === 0, "h. nobody rolls to hit or to avoid it", attacks);
    check(n[FOE].n === 0, "h. its own howl does it no harm", n[FOE]);
    await setAdv(FOE, 1);
    const no = await attack(`> Attack: ${FOE}, Ghostly Howl`, [], { ms: 20000 });
    check(/did nothing: .* has 1 Advantage and its Ghostly Howl takes all it has, 2 at the least/.test(no.text), "h. with 1 Advantage it is refused", no.lines);
    await endFight();
    await take(FOE, own);
  }

  // ---------- s. Spread ----------
  if (want("s")) {
    const gun = await give(FOE, { type: "weapon", item: "Blunderbuss", from: "wfrp4e-up-in-arms", ammo: true, changes: { system: { range: { value: "20" } } } });
    if (gun.error) throw new Error(gun.error);
    const trained = await giveRangedSkill(gun.uuid, "blackpowder", 5);
    if (trained.error) throw new Error(trained.error);
    // the same gun at a target in each band: its range cut short for the far one, since the block is 18 yards long
    const shoot = async (label, col, range, extra = {}) => {
      await inPage(async ({ uuid, id, range }) => { const w = fromUuidSync(uuid).items.get(id); await w.update({ "system.range.value": String(range), "system.loaded.value": true, "system.loaded.amt": 1 }); return true; }, { uuid: gun.uuid, id: gun.id, range });
      await stand("s.", { [FOE]: [0, 2], [TARGET]: [col, 2], ...extra }, [LURKER]);
      await whole();
      await setAdv(FOE, 0);
      await startFight([FOE, TARGET, ALLY]);
      const r = await attack(`> Attack: ${FOE} on ${TARGET}, Blunderbuss`, [21, DODGE_BAD], { until: /Blunderbuss|did nothing/ });   // (at Point Blank its target may oppose the shot, Core p. 160, #155)
      const c = r.aid ? await cardOf(r.aid) : null, cs = r.aid ? await cards(r.aid) : [], n = await look();
      info(`s. ${label}: ${r.text}`);
      await shown(`s. ${label}:`, r.t0);
      await endFight();
      return { r, c, cs, n, over: (({ damage, diff } = {}) => (damage != null && diff != null ? damage - diff : null))(cs.find((x) => x.who === TARGET)) };
    };
    const short = await shoot("Short", 4, 20, { [ALLY]: [5, 2], [FRIEND]: [4, 3], [LURKER]: [5, 3] });
    check(/each of the 3 it takes in/.test(short.r.text) && [TARGET, ALLY, FRIEND].every((x) => short.n[x].n === 1), "s. at Short range one roll hits the target and the two near it, once each", { r: short.r.lines, cards: short.cs });
    check(short.n[LURKER].n === 0, "s. never one nobody sees", short.n[LURKER]);
    const plain = await shoot("Normal, alone", 7, 20), pb = await shoot("Point Blank", 1, 20, { [ALLY]: [2, 2] }), far = await shoot("Extreme", 7, 5);
    check(pb.r.text.includes("at Point Blank, all of it into one target: +3 Damage") && pb.n[ALLY].n === 0 && pb.c?.at === 1, "s. at Point Blank it is all in one target", { r: pb.r.lines, at: pb.c?.at });
    check(plain.over !== null && pb.over === plain.over + 3, "s. and its Damage there is 3 higher, counted once", { plain: plain.over, pb: pb.over });
    check(far.r.text.includes("at Extreme range: -3 Damage") && far.over === plain.over - 3, "s. at Extreme range it is 3 lower, counted once", { plain: plain.over, far: far.over, r: far.r.lines });
    await take(FOE, own);

    // a player's: the roll's own window says who else it is at, before the die
    heldPC = await putAway(PC);
    // trained in it: an untrained user's weapon has no Qualities (Core p. 294), so no Spread either (PC run 2, 2027-01-01)
    const able = await giveRangedSkill(await inPage(({ id }) => game.actors.get(id).uuid, { id: C.id }), "blackpowder", 5);
    if (able.error) throw new Error(able.error);
    const mine = await give(PC, { type: "weapon", item: "Blunderbuss", from: "wfrp4e-up-in-arms", ammo: true });
    await stand("s.", { [PC]: [0, 2], [TARGET]: [4, 2], [ALLY]: [5, 2] });
    const title = await inPlayer(async ({ id, item, target }) => {
      const a = game.actors.get(id), t = canvas.tokens.placeables.find((x) => x.name === target);
      for (const x of [...game.user.targets]) x.setTarget(false, { releaseOthers: false });
      t?.setTarget(true, { releaseOthers: true });
      a.setupWeapon(a.items.get(item), {}).catch(() => {});
      let app = null;
      for (let i = 0; i < 40 && !app; i++) { await new Promise((r) => setTimeout(r, 250)); app = [...foundry.applications.instances.values()].filter((x) => typeof x?.bypass === "function" && x.actor?.id === id).at(-1) ?? null; }
      const said = app ? { title: app.title, targets: (app.data?.targets ?? app.context?.targets ?? []).length } : null;
      await app?.close();
      for (const x of [...game.user.targets]) x.setTarget(false, { releaseOthers: false });
      return said;
    }, { id: C.id, item: mine.id, target: TARGET });
    check(String(title?.title ?? "").includes(`also at ${ALLY}`), "s. a player's roll names who else the shot takes in, before the die", { title, mine });
    await inPage(async ({ id, item }) => { await game.actors.get(id).items.get(item)?.delete(); return true; }, { id: C.id, item: mine.id });
    await takeUp(PC, heldPC);
    heldPC = null;
  }

  // ---------- w. Whirlwind of Death ----------
  if (want("w")) {
    const talent = await give(PC, { type: "talent", item: "Whirlwind of Death", from: "wfrp4e-dwarfs" });
    if (talent.error) throw new Error(talent.error);
    await stand("w.", { [PC]: [4, 2], [FOE]: [3, 2], [TARGET]: [5, 2], [FRIEND]: [4, 1] });
    await whole();
    await inPage(async ({ id }) => { const a = game.actors.get(id); await a.update({ "system.status.fortune.value": 2 }); await a.setAdvantage(0); return true; }, { id: C.id });
    await startFight([PC, FOE, TARGET, FRIEND]);
    info(`w. Engaged: ${j(await engage([[PC, FOE], [PC, TARGET], [PC, FRIEND]]))}`);
    const t0 = Date.now() - 300;
    await askF("force", [{ roll: DODGE_BAD }]);
    // the talent's own button, its dialog passed over and its die set
    const spun = await inPlayer(async ({ id, talent }) => {
      const a = game.actors.get(id), t = a.items.get(talent), s = [...t.effects].flatMap((e) => e.manualScripts ?? [])[0], proto = Object.getPrototypeOf(a);
      if (!s) return { error: "the talent has no button of its own" };
      a.setupWeapon = function (w, c = {}, o) { return proto.setupWeapon.call(this, w, { ...c, skipDialog: true, malusForce: 21 }, o); };
      try { await s.execute({ actor: a }); } catch (e) { return { error: String(e?.message ?? e) }; } finally { delete a.setupWeapon; }
      await new Promise((r) => setTimeout(r, 1500));
      return { fortune: a.system.status.fortune.value };
    }, { id: C.id, talent: talent.id });
    const asks = (await told(null, t0, /spins into a Whirlwind of Death/, 20000)).text;
    info(`w. ${asks}`);
    check(spun.fortune === 1 && names(asks, [FOE, TARGET, FRIEND]) && /Which of them opposes it is yours to pick/.test(asks), "w. the talent's own button: a Fortune point, one roll at nobody yet, and the DM is asked which of the three opposes it", { spun, asks });
    await askF("force", [{ roll: DODGE_BAD }]);
    const t1 = Date.now() - 300, picked = await doLine(`> Do: whirlwind ${TARGET}`);
    const r = await told(null, t1, /The same blow on/, 40000), n = await look();
    info(`w. ${picked} | ${r.text}`);
    await shown("w.", t1);
    check(/^ok: /.test(picked), "w. the DM's line picks the one who opposes it", picked);
    const dealt = [...r.text.matchAll(/The same blow on ([^:]+): (\d+) damage/g)].map((m) => [m[1], +m[2]]), first = +(/Hit, [^:]+: (\d+) damage/.exec(r.text)?.[1] ?? NaN);
    check(dealt.length === 2 && dealt.every(([, d]) => d === first) && [FOE, TARGET, FRIEND].every((x) => n[x].n === 1), "w. the same Damage falls on all three, once each", { dealt, first, now: n });
    await endFight();

    const theirs = await give(FOE, { type: "talent", item: "Whirlwind of Death", from: "wfrp4e-dwarfs" }), sword = await give(FOE, { type: "weapon", item: "Hand Weapon" });
    await stand("w.", { [FOE]: [4, 2], [TARGET]: [5, 2], [ALLY]: [3, 2] });
    await whole();
    await startFight([FOE, TARGET, ALLY]);
    await engage([[FOE, TARGET], [FOE, ALLY]]);
    const q = await attack(`> Attack: ${FOE}, whirlwind on ${TARGET}`, [21, DODGE_BAD], { until: /The same blow on|did nothing/ }), m = await look();
    info(`w. ${q.text}`);
    await shown("w. a foe's:", q.t0);
    check(q.text.includes(`The same blow on ${ALLY}`) && m[TARGET].n === 1 && m[ALLY].n === 1, "w. a foe's: the one named opposes it, and everyone Engaged with it is struck once", { r: q.lines, theirs, sword });
    check(await acted(FOE), "w. and it was its Action");
    await endFight();
    await take(FOE, own);
  }

  // ---------- c. Corrosive Blood ----------
  if (want("c")) {
    await give(TARGET, { type: "trait", item: "Corrosive Blood" });
    await give(FOE, { type: "weapon", item: "Hand Weapon" });
    await stand("c.", { [FOE]: [3, 2], [TARGET]: [4, 2], [ALLY]: [5, 2], [FRIEND]: [8, 2] });
    await whole();
    await startFight([FOE, TARGET, ALLY]);
    await engage([[TARGET, FOE], [TARGET, ALLY]]);
    const r = await attack(`> Attack: ${FOE} on ${TARGET}, Hand Weapon`, [21, DODGE_BAD], { until: /sprays everyone Engaged/, ms: 40000 }), n = await look();
    info(`c. ${j(r.lines)}`);
    await shown("c.", r.t0);
    check(r.lines.filter((l) => /sprays everyone Engaged with it, 1d10 Damage each/.test(l)).length === 1, "c. the blow's line, then one line for its blood", r.lines);
    check([FOE, ALLY].every((x) => n[x].n === 1) && n[TARGET].n >= 1 && n[FRIEND].n === 0, "c. everyone Engaged with it loses Wounds once, nobody else", n);
    const asked = await inPage(({ t0 }) => game.messages.contents.filter((m) => m.timestamp >= t0 && /targets engaged with/i.test(String(m.content))).length, { t0: r.t0 });
    check(asked === 0, "c. the trait's own card, which asks the table to roll it, does not come", asked);
    await endFight();
    await take(FOE, own); await take(TARGET, ownT);
  }

  // ---------- t. a Bite beside the Action ----------
  if (want("t")) {
    // a Bear carries nothing: its Weapon and Bite traits alone, whatever the Human was cast with put away for this part
    const away = await putAway(FOE);
    await give(FOE, { type: "trait", item: "Bite", changes: { system: { specification: { value: "5" } } } });
    await give(FOE, { type: "trait", item: "Weapon", changes: { system: { specification: { value: "4" } } } });
    await stand("t.", { [FOE]: [3, 2], [TARGET]: [4, 2] });
    await whole();
    await startFight([FOE, TARGET]);
    await setAdv(FOE, 1);
    let r = await attack(`> Attack: ${FOE} on ${TARGET}, Bite`, [91, 21], { until: /\(Bite\)|did nothing/ }), n = await look();
    info(`t. ${r.text}`);
    check(/attacked .* \(Bite\)/.test(r.text) && n[FOE].adv === 0, "t. a Bite with 1 Advantage is made, and the Advantage is gone", r.lines);
    check(!(await acted(FOE)), "t. its Action is still there");
    await setAdv(FOE, 0);
    r = await attack(`> Attack: ${FOE} on ${TARGET}, Bite`, [], { ms: 20000 });
    check(/did nothing: .* has 0 Advantage and its Bite takes 1\./.test(r.text) && !r.aid, "t. with none it is refused", r.lines);
    r = await attack(`> Attack: ${FOE} on ${TARGET}`, [91, 21], { until: /attacked|did nothing/ });
    info(`t. ${r.text}`);
    check(/attacked .* \(Weapon/.test(r.text) && (await acted(FOE)), "t. a line that names no weapon is its Weapon trait, and its Action", r.lines);
    await endFight();
    await take(FOE, own);
    await takeUp(FOE, away);
  }

  // ---------- m. the spell Breath ----------
  if (want("m")) {
    const uuid = await inPage(({ name }) => window.__ft.hub().tokens.find((t) => t.name === name).actor.uuid, { name: FOE });
    const kit = await giveSpells(null, uuid, [["Breath"]]), items0 = await itemsOf(FOE);
    check(!kit.missing.length, "m. set-up: the packs have the spell Breath", kit);
    await stand("m.", { [FOE]: [0, 2], [TARGET]: [1, 2], [ALLY]: [2, 2] });
    await whole();
    await startFight([FOE, TARGET, ALLY]);
    await ask("force", [{ roll: 5 }]);
    await askF("force", [{ roll: 41, hitloc: 50 }, { roll: DODGE_BAD }, { roll: DODGE_BAD }]);
    const t0 = Date.now() - 300;
    await ev(`(() => { MalusMagic.ask("line", ${JSON.stringify({ text: `> Cast: ${FOE}, Breath on ${TARGET}, fire`, mode: "tutorial" })}).catch(() => {}); return true; })()`);
    const r = await told(null, t0, /it takes in|breathed/, 60000), n = await look();
    info(`m. ${r.text} | the cast: ${j((await ask("state")).lines.at(-1)?.text ?? null)}`);
    check(new RegExp(`${rx(FOE)} breathed fire at ${rx(TARGET)} \\(Breath`).test(r.text) && n[TARGET].n === 1 && !!n[TARGET].conds.ablaze, "m. an NPC's Breath spell is rolled at once, at everyone in it, fire as the line said", { r: r.lines, now: n[TARGET] });
    await shown("m.", t0);
    check(j(await itemsOf(FOE)) === j(items0), "m. the trait it is rolled as is on nobody's sheet");
    await ask("force", []);
    await endFight();

    const kitP = await giveSpells(C.id, null, [["Breath"]]);
    magickWas = kitP.was;
    const magick = await giveMagick(C.id);
    check(!!kitP.got.Breath && !!magick, "m. set-up: the copy has Breath and Language (Magick)", { kitP, magick });
    await stand("m.", { [PC]: [0, 2], [TARGET]: [1, 2], [ALLY]: [2, 2] });
    await whole();
    await startFight([PC, TARGET, ALLY]);
    const target = await inPage(({ n }) => window.__ft.hub().tokens.find((t) => t.name === n).id, { n: TARGET });
    const { cast } = casterOf(C, () => null);
    const c = await cast(kitP.got.Breath, 5, { target });
    if (c.card?.state === "owed") {       // SL to spare: theirs to spend first, or to let it come as it is, from the gold button
      const let1 = await pressGold("Breath: apply");
      c.card = await waitFor(async () => { const k = (await castsSince(c.t0)).at(-1); return k && !["owed", "applying"].includes(k.state) ? k : null; }, 15000) ?? c.card;
      await sleep(800);
      c.lines = await castLines(c.n0);
      info(`m. SL to spare, let be: ${let1}`);
    }
    info(`m. ${j(c.lines)}`);
    check(c.card?.state === "breath" && /Which sort suits their magic is yours to say/.test((c.lines ?? []).join(" ")), "m. a player's: cast, and the DM is asked which sort of Breath it is", { how: c.how, card: c.card, lines: c.lines });
    const sort = await doLine(`> Do: breath ${PC}, fire`);
    check(/^ok: .* is fire/.test(sort), "m. the DM's line says it", sort);
    const t1 = Date.now() - 300;
    // the roll the button makes: its dialog passed over and its die set, on this one actor's own copy of the call
    await inPlayer(({ id }) => { const a = game.actors.get(id), proto = Object.getPrototypeOf(a); a.setupTrait = async function (w, c = {}, o) { const t = await proto.setupTrait.call(this, w, { ...c, skipDialog: true }, o); if (t?.preData) t.preData.roll = 21; return t; }; return true; }, { id: C.id });
    await askF("force", [{ roll: DODGE_BAD }, { roll: DODGE_BAD }]);
    await sleep(1000);
    const gold = await pressGold("Breath: breathe fire"), p = await told(null, t1, /it takes in|breathed/, 40000), k = await look();
    await inPlayer(({ id }) => { delete game.actors.get(id).setupTrait; return true; }, { id: C.id });
    info(`m. the gold button: ${gold}. ${p.text}`);
    await shown("m. a player's:", t1);
    check(new RegExp(`breathed fire at ${rx(TARGET)} \\(Breath\\)`).test(p.text) && k[TARGET].n === 1, "m. their gold button rolls it, and one line tells what it did", { r: p.lines, now: k[TARGET] });
    await endFight();
  }

  const open = (await boxes()).filter((t) => !had.includes(t) && !/\bMCP\b/.test(t));   // the Foundry MCP module's own notice of an update
  check(!open.length, "9. no box opened in this window", open);
  const dm1 = await dmState();
  check(!dm1.busy && dm1.count === dm0.count, "9. none of this gave the sandbox DM a turn", { dm0, dm1 });
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e?.message ?? e));
} finally {
  if (player) await closePlayer();
  await ask("force", []).catch(() => {});
  await askF("force", []).catch(() => {});
  await askT("force", []).catch(() => {});
  for (const a of await ask("areas").then((x) => x.areas, () => [])) await ask("area", { op: "end", who: a.caster, spell: a.c?.spell ?? null }).catch((e) => info(`an area not ended: ${e?.message ?? e}`));
  await endFight().catch(() => {});
  const casts = await ask("dropCasts", { actorId: C.id }).catch(() => []);
  if (casts.length) info(`the copy's casts still owed at the end, let go: ${casts.join(", ")}`);
  for (const a of [C, two].filter(Boolean)) await inPage(async ({ id }) => (await MalusTests.dropOwed({ actor: game.actors.get(id) })).length, a).catch(() => 0);
  if (magickWas !== null) await inPage(async ({ id, was }) => { await game.actors.get(id).update({ "system.characteristics.wp.modifier": was }); return true; }, { id: C.id, was: magickWas }).catch((e) => fail("the copy's Willpower put back", String(e?.message ?? e)));
  for (const k of Object.values(keeps)) info(`a copy put back: ${j(await putBack(k))}`);
  if (heldPC) await takeUp(PC, heldPC).catch((e) => fail("the copy holds its own weapons again", String(e?.message ?? e)));
  for (const [n, at] of Object.entries(spots)) await inPage(async ({ n, at }) => { const t = window.__ft.hub().tokens.find((x) => x.name === n); if (t.hidden !== at.hidden) await t.update({ hidden: at.hidden }); return window.__ft.place(t, at.x, at.y); }, { n, at }).catch(() => {});
  if (two?.made) await inPage(async ({ id }) => { await window.__ft.hub().deleteEmbeddedDocuments("Token", [id]); return true; }, { id: two.tokenId }).catch(() => {});
  if (hub) await routinesBack(hub.kept).catch((e) => fail("the hub's people have their routines back", String(e?.message ?? e)));
  const gone = await inPage(async ({ names }) => {
    const hub = window.__ft.hub(), ids = hub.tokens.filter((t) => names.includes(t.name)).map((t) => t.id);
    if (ids.length) await hub.deleteEmbeddedDocuments("Token", ids);
    return ids.length;
  }, { names: MINE }).catch((e) => String(e?.message ?? e));
  info(`the test's own tokens taken off the hub: ${gone}`);
  const left = await smokes().catch(() => null);
  check(!!left && !left.rings && !left.walls, "9. no area and no wall of smoke is left on the map", left);
  await askF("quiet", false).catch(() => {});
  await askT("quiet", false).catch(() => {});
  await ev("(MalusRoundEnd.quiet = false, true)").catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}

// ---------- 9. nothing reached the campaign ----------
const after = await campaign();
check(j(after) === j(before), "9. the campaign's PCs are as they were (Wounds, Advantage, items)", { before, after });
finish();
