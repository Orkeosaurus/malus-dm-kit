// One more strike by code (#179, brief project-files/briefs/one-more-strike.md, "How to check it worked", checks 1 to 5 and
// the probe): the real test in Foundry of a weapon with a Rune of Fury (Dwarf Player's Guide; Dual Wielder, Core p. 136)
// and of Furious Assault (Core p. 138), an NPC's by the DM's lines and a player's by their own buttons. In the sandbox
// only, the dice set, the engine quiet (its lines stay in Foundry: no DM turn), no player in the game before it starts.
// Run from the clone's top folder, after the push is in and every Gamemaster window reloaded (reload-gm.mjs --if-stale):
//   node dm-kit/build-test/fight-rules/test-one-more-strike.mjs [--only rune,furious,player] [--keep]
//   rune     an NPC's great axe: a hit opens a second strike at another foe, the roll reversed, the off-hand penalty once, -10
//            to its defences after; a third foe beside them untouched; after a miss, or without the rune, none
//   furious  an NPC's: the hit's line offers it; for 1 Advantage and for the Move; every refusal; no Move after one is paid
//   player   the sandbox copy's own window (a headless Edge): the card's Dual Wield button with one runed weapon, the note
//            with its buttons, the dialog closed (nothing paid), paid each way, the token that cannot walk, a note after a step, the
//            same said in words, a hit that Fortune makes after the tracker moved on
// Prints PASS / FAIL / INFO; exit 1 on any FAIL. The probe's answers (how a weapon carries its rune, what its scripts do,
// the empty path) are INFO lines: the scripts' words stay in this window and never go into the repo.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { sleep, pass, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart, freeBlock, F } from "../fight-engine/fight-lib.mjs";
import { playerWindow } from "../player-window.mjs";

const KEEP = process.argv.includes("--keep");
const only = process.argv.includes("--only") ? String(process.argv[process.argv.indexOf("--only") + 1] ?? "").split(",").map((s) => s.trim()) : null;
const want = (k) => !only || only.includes(k);
const J = JSON.stringify, rx = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ---------- 0. the table ----------
const { prevScene } = await ready();
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before the test changes anything", bk);
} catch (e) { console.log(`FAIL world backup: ${e.message}`); process.exit(1); }
const before = await campaign();
const setup = await setupFight();
if (setup.error) { fail("0. set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc;
info(`the fight: ${C.token} (${C.weaponName}), played by ${C.player ?? "nobody"}, against ${setup.foe.name}, on ${setup.hub}`);
const quiet = (on) => ev(`(async () => { if (globalThis.MalusRoundEnd) MalusRoundEnd.quiet = ${on}; if (globalThis.MalusRounds) MalusRounds.hold = true; return MalusFight.ask("quiet", ${on}); })()`, 20000);
await quiet(true);

// ---------- page helpers ----------
const cast = (as, [x, y], wounds) => inPage(async ({ as, x, y, wounds }) => {   // a Core "Human" put down hidden, with no walk
  const ft = window.__ft, hub = ft.hub();
  const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Human", as, at: "centre", hidden: true, side: "hostile" }] } }));
  let t = null;
  for (let i = 0; i < 20 && !(t = hub.tokens.find((k) => k.name === as)); i++) await ft.sleep(250);
  if (!t) return { error: `the Scene Maker put no "${as}" on ${hub.name}: ${said}` };
  await ft.place(t, x, y);
  await hub.tokens.get(t.id).update({ hidden: false });
  await t.actor.update({ "system.settings.autoCalc.wounds": false, "system.status.wounds.max": wounds, "system.status.wounds.value": wounds });
  return { id: t.id, uuid: t.actor.uuid, name: t.name };
}, { as, x, y, wounds });
const place = (id, [x, y]) => inPage(({ id, x, y }) => window.__ft.place(window.__ft.hub().tokens.get(id), x, y), { id, x, y });
const joinFight = (ids) => inPage(async (ids) => { const hub = window.__ft.hub(), c = game.combats.find((x) => x.getFlag("world", "fightTest"));
  await c.createEmbeddedDocuments("Combatant", ids.filter((id) => !c.combatants.find((k) => k.tokenId === id)).map((id) => ({ tokenId: id, sceneId: hub.id, actorId: hub.tokens.get(id).actorId, initiative: 1 })));
  await window.__ft.sleep(800); return c.turns.map((t) => t.name); }, ids);
// the tracker stepped FORWARD onto that fighter's next Turn (Foundry clears a path only on a step forward): a new Turn even
// for the one whose Turn it is
const turnOf = (id) => inPage(async (id) => { const c = game.combats.find((x) => x.getFlag("world", "fightTest"));
  for (let i = 0; i <= c.turns.length && (i === 0 || c.combatant?.tokenId !== id); i++) { await c.nextTurn(); await window.__ft.sleep(900); }
  await window.__ft.sleep(800);
  return { up: c.combatant?.name ?? null, round: c.round }; }, id, 90000);
const whose = () => inPage(() => game.combats.find((x) => x.getFlag("world", "fightTest"))?.combatant?.tokenId ?? null);
// a fighter whole again: no Conditions, no Critical Wounds, all its Wounds, that much Advantage
const whole = (uuid, adv = 0) => inPage(async ({ uuid, adv }) => { const a = fromUuidSync(uuid);
  const fx = a.effects.filter((e) => e.statuses?.size).map((e) => e.id), cr = (a.itemTypes?.critical ?? []).map((i) => i.id);
  if (fx.length) await a.deleteEmbeddedDocuments("ActiveEffect", fx);
  if (cr.length) await a.deleteEmbeddedDocuments("Item", cr);
  await a.update({ "system.status.wounds.value": a.system.status.wounds.max });
  await a.setAdvantage(adv);
  await window.__ft.sleep(400); return true; }, { uuid, adv });
const wounds = (uuid) => inPage((u) => window.__ft.W(fromUuidSync(u)), uuid);
const adv = (uuid) => inPage((u) => window.__ft.adv(fromUuidSync(u)), uuid);
const move = (id) => inPage((id) => { const t = window.__ft.hub().tokens.get(id);
  return { whole: MalusMoveLimit.whole(t), path: (t._source._movementHistory ?? []).length, mark: t.flags?.world?.malusMove ?? null }; }, id);
const give = (uuid, type, name, rename = null) => inPage(async ({ uuid, type, name, rename }) => { const a = fromUuidSync(uuid), pack = game.packs.get("wfrp4e-core.items");
  const e = (await pack.getIndex({ fields: ["type"] })).find((i) => i.type === type && i.name === name);
  if (!e) return { error: `no ${type} "${name}" in the Core items` };
  const d = (await pack.getDocument(e._id)).toObject(); delete d._id;
  if (rename) d.name = rename;
  const [it] = await a.createEmbeddedDocuments("Item", [d]);
  if (type === "weapon") await it.update({ "system.equipped.value": true });
  await window.__ft.sleep(400);
  return { id: it.id, name: it.name, equipped: !!a.items.get(it.id).system?.isEquipped, offhand: !!a.items.get(it.id).system?.offhand?.value }; }, { uuid, type, name, rename });
const drop = (uuid, id) => inPage(async ({ uuid, id }) => { await fromUuidSync(uuid)?.items.get(id)?.delete(); return true; }, { uuid, id });
// the Dwarf module's own rune put on a weapon: its effect, as the module keeps it there
const rune = (uuid, wid) => inPage(async ({ uuid, wid }) => { const pack = game.packs.get("wfrp4e-dwarfs.items"), e = pack && (await pack.getIndex()).find((i) => i.name === "Rune of Fury");
  if (!e) return { error: "no Rune of Fury in wfrp4e-dwarfs.items" };
  const d = (await pack.getDocument(e._id)).effects.contents[0].toObject(); delete d._id;
  const [fx] = await fromUuidSync(uuid).items.get(wid).createEmbeddedDocuments("ActiveEffect", [d]);
  await window.__ft.sleep(400); return { id: fx.id, name: fx.name }; }, { uuid, wid });
const unrune = (uuid, wid, id) => inPage(async ({ uuid, wid, id }) => { await fromUuidSync(uuid)?.items.get(wid)?.effects.get(id)?.delete(); return true; }, { uuid, wid, id });
const dual = (uuid) => inPage((u) => fromUuidSync(u).itemTypes.talent.filter((t) => t.name === game.i18n.localize("NAME.DualWielder")).map((t) => t.id), uuid);

const linesSince = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0).map((l) => l.text);
const bare = (l) => String(l ?? "(no line)").replace(F.TAG, "").trim();
async function line(t0, re, ms = 60000) {
  for (const end = Date.now() + ms; Date.now() < end;) { await sleep(1000); const l = (await linesSince(t0)).find((x) => re.test(x)); if (l) { await sleep(1500); return l; } }
  return (await linesSince(t0)).at(-1) ?? null;
}
// "> Attack:" as the DM writes it, the dice set ([the attack's, its target's defence]) -> {line, card}
async function dm(text, dice, re = /attacked|did nothing/) {
  await ev(`MalusFight.ask("force", ${J(dice)})`, 15000);
  const t0 = Date.now() - 500;
  const at = await ev(`MalusFight.ask("attack", ${J({ line: text, mode: "tutorial" })})`, 30000).catch((e) => ({ error: e.message }));
  const l = await line(t0, re);
  info(bare(l));
  return { line: l ?? "", card: at?.messageId ? await card(at.messageId) : null, at };
}
const card = (id) => inPage((id) => { const t = game.messages.get(id)?.system?.test, txt = (h) => String(h ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return t ? { roll: t.result?.roll, target: Number(t.result?.target), item: t.item?.name ?? null, dual: !!t.result?.canDualWield, title: t.context?.title ?? null,
    mods: txt(t.result?.breakdown?.modifiersBreakdown ?? t.context?.breakdown?.modifiersBreakdown).slice(0, 400) } : null; }, id);
// the target of the same attack set up and not rolled
const aim = (uuid, wid, id) => inPage(async ({ uuid, wid, id }) => { const a = fromUuidSync(uuid), td = window.__ft.hub().tokens.get(id);
  const t = await a.setupWeapon(a.items.get(wid), { skipDialog: true, targets: [td.object ?? { actor: td.actor, document: td, id: td.id, name: td.name }], fields: { rollMode: "publicroll" } });
  return Number(t?.result?.target ?? NaN); }, { uuid, wid, id });
const HIT = { roll: 34, hitloc: 50 }, DOWN = { roll: 94 };   // 34 is 43 reversed; the defender's 94 fails

// ---------- the probe: how a weapon carries its runes, what the rune's scripts do ----------
info(`the probe: ${J(await inPage(async () => {
  const S = game.wfrp4e.config.effectScripts ?? {}, out = { scripts: Object.fromEntries(["jFKnf2UdoxAQx76R", "BY4feKp244bQOWlB", "956dUb5sd6OtbWZR"].map((k) => [k, String(S[k] ?? "?").slice(0, 700)])) };
  const pack = game.packs.get("wfrp4e-dwarfs.actors");
  for (const e of pack ? await pack.getIndex() : []) {
    const a = await pack.getDocument(e._id), ws = a.items.filter((i) => i.type === "weapon" && i.effects.size);
    if (ws.length) (out.runed ??= []).push(`${a.name}: ${ws.map((w) => `${w.name} [${w.effects.map((x) => x.name).join(", ")}]${w.system.twohanded?.value ? " two-handed" : ""}`).join("; ")}`);
  }
  out.runed = out.runed?.slice(0, 12);
  return out;
}, null, 120000))}`);

const b = await freeBlock(5, 3), P = playerWindow({ port: 9351, ready: "!!globalThis.MalusOptions && !!globalThis.MalusFight && !!globalThis.MalusMoveLimit" });
const at = (c, r) => [b.x + c * b.gs, b.y + r * b.gs];
let X = null, posts = [], was = null;
const N = "Test Runesmith";
try {
  if (b.error) throw new Error(b.error);
  X = await cast(N, at(1, 1), 30);
  for (const [as, sq] of [["Test Post", at(2, 1)], ["Test Post 2", at(1, 0)], ["Test Post 3", at(0, 1)]]) posts.push(await cast(as, sq, 60));
  const bad = [X, ...posts].find((t) => t.error);
  if (bad) throw new Error(bad.error);
  const [A, B, D] = posts;
  await inPage(async (u) => { await fromUuidSync(u).update({ "system.characteristics.ws.initial": 50, "system.characteristics.ws.advances": 0 }); return true; }, X.uuid);
  info(`the order: ${(await joinFight([X.id])).join(", ")}`);
  const axe = await give(X.uuid, "weapon", "Great Axe");
  if (axe.error || !axe.equipped) throw new Error(axe.error ?? "the Great Axe is not in hand");
  const refused = async (what, text, re) => { const r = await dm(text, []); check(/did nothing/.test(r.line) && re.test(r.line), what, r.line); };

  // ---------- 1, 2. a Rune of Fury, an NPC's ----------
  if (want("rune")) {
    const fx = await rune(X.uuid, axe.id);
    if (fx.error) throw new Error(fx.error);
    await turnOf(X.id); await whole(X.uuid);
    const m0 = await move(X.id);
    check(m0.whole && !m0.path, "probe: the path of an NPC who has not moved is empty on its Turn", m0);
    const one = await dm(`> Attack: ${N} on ${A.name}`, [HIT, DOWN]);
    info(`probe: the card's Dual Wield mark with one runed two-handed weapon: ${one.card?.dual}; Dual Wielder on the sheet: ${(await dual(X.uuid)).length}`);
    check(new RegExp(`Dual Wielder \\(Core p\\. 136; a Rune of Fury makes the one weapon count as two\\): ${N} may strike again with the ${axe.name} at a foe in reach, the same roll reversed, 43`).test(one.line),
      "1. a hit with the runed Great Axe opens a second strike with the same weapon, the roll reversed (43)", one.line);
    const held = await adv(X.uuid), plain = await aim(X.uuid, axe.id, B.id), third = await wounds(D.uuid);
    const two = await dm(`> Attack: ${N} on ${B.name}, second strike`, [{ hitloc: 50 }, DOWN]);
    check(two.card?.roll === 43 && two.card?.item === axe.name, "1. it strikes another foe the DM picks, on 43, with the same axe", two.card);
    check(two.card?.target === plain - 20 - 10 * held, `1. the off-hand penalty is on it once: ${plain} less 20, less ${10 * held} for the first strike's Advantage`, two.card);
    check(/Dual Wielder's second strike \(Core p\. 136\): .*-10 until the start of its next Turn/.test(two.line)
      && await inPage((u) => !!fromUuidSync(u).hasSystemEffect?.("dualwielder"), X.uuid), "1. its defences are at -10 after", two.line);
    check(await wounds(A.uuid) < 60 && await wounds(B.uuid) < 60 && await wounds(D.uuid) === third, "1. the two foes are hurt, the third beside them is untouched", { A: await wounds(A.uuid), B: await wounds(B.uuid), D: await wounds(D.uuid) });
    await refused("1. never a third strike", `> Attack: ${N} on ${D.name}, second strike`, /no first strike that hit this Turn/);
    // 2. after a miss, and without the rune
    await turnOf(X.id); await whole(X.uuid);
    const miss = await dm(`> Attack: ${N} on ${A.name}`, [{ roll: 95 }, { roll: 4 }]);
    check(!/may strike again/.test(miss.line), "2. a first strike that misses opens none", miss.line);
    await refused("2. and its line is refused", `> Attack: ${N} on ${B.name}, second strike`, /no first strike that hit this Turn/);
    // how the talent comes and goes with the weapon in hand, as the module does it
    const seen = [];
    for (const on of [false, true, false]) { await inPage(async ({ u, w, on }) => { await fromUuidSync(u).items.get(w).update({ "system.equipped.value": on }); await window.__ft.sleep(1200); return true; }, { u: X.uuid, w: axe.id, on }); seen.push(`${on ? "in hand" : "put away"}: ${(await dual(X.uuid)).length}`); }
    info(`probe: Dual Wielder on the sheet as the runed axe goes in and out of the hand: ${seen.join("; ")}`);
    await unrune(X.uuid, axe.id, fx.id);
    for (const id of await dual(X.uuid)) await drop(X.uuid, id);
    await inPage(async ({ u, w }) => { await fromUuidSync(u).items.get(w).update({ "system.equipped.value": true }); await window.__ft.sleep(800); return true; }, { u: X.uuid, w: axe.id });
    await turnOf(X.id); await whole(X.uuid); await whole(A.uuid);
    const none = await dm(`> Attack: ${N} on ${A.name}`, [HIT, DOWN]);
    check(!/may strike again/.test(none.line), "2. the axe without its rune: a hit opens none", none.line);
    await refused("2. and its line is refused: no Dual Wielder", `> Attack: ${N} on ${B.name}, second strike`, /has no Dual Wielder talent/);
  }

  // ---------- 5. Furious Assault, an NPC's ----------
  if (want("furious")) {
    for (const p of posts) await whole(p.uuid);
    await turnOf(X.id); await whole(X.uuid);
    await dm(`> Attack: ${N} on ${A.name}`, [HIT, DOWN]);
    await refused("5. no talent: refused", `> Attack: ${N} on ${B.name}, furious assault`, /has no Furious Assault talent/);
    const fa = await give(X.uuid, "talent", "Furious Assault");
    if (fa.error) throw new Error(fa.error);
    await turnOf(X.id); await whole(X.uuid);
    await refused("5. no melee hit yet this Turn: refused", `> Attack: ${N} on ${B.name}, furious assault`, /has no melee hit this Turn/);
    const one = await dm(`> Attack: ${N} on ${A.name}`, [HIT, DOWN]);
    check(new RegExp(`Furious Assault \\(Core p\\. 138\\): ${N} may make one extra attack now at a foe in reach, for 1 Advantage: "> Attack: ${N} on <token>, furious assault"; or for its Move`).test(one.line),
      "5. the hit's line offers the extra attack, for 1 Advantage or the Move, with its words", one.line);
    const had = await adv(X.uuid);
    const two = await dm(`> Attack: ${N} on ${B.name}, furious assault`, [HIT, DOWN]);
    check(/Furious Assault for 1 Advantage/.test(two.line) && had === 1 && await adv(X.uuid) === 1, `5. taken for 1 Advantage (${had}, paid, and 1 again for its own hit)`, { line: two.line, adv: await adv(X.uuid) });
    check(!!two.card && !/Offhand/i.test(two.card.mods), "5. a full attack: no off-hand penalty", two.card);
    check(!/may make one extra attack/.test(two.line), "5. its own hit offers no other", two.line);
    await refused("5. once a Round", `> Attack: ${N} on ${A.name}, furious assault`, /has made its Furious Assault this Round/);
    check((await move(X.id)).whole, "5. its Move is still there", await move(X.id));
    // for the Move
    for (const p of posts) await whole(p.uuid);
    await turnOf(X.id); await whole(X.uuid);
    await dm(`> Attack: ${N} on ${A.name}`, [HIT, DOWN]);
    const three = await dm(`> Attack: ${N} on ${B.name}, furious assault, by move`, [HIT, DOWN]);
    const m = await move(X.id);
    check(/Furious Assault for the Move/.test(three.line) && await adv(X.uuid) === 2, "5. \"by move\": taken for the Move, both hits' Advantage kept", { line: three.line, adv: await adv(X.uuid) });
    check(m.whole === false && m.mark?.paid === true, "5. the Move is marked as spent", m);
    const no = await inPage((id) => { const t = window.__ft.hub().tokens.get(id); return MalusNPC.planMove(t, { path: [{ x: t.x, y: t.y }, { x: t.x + 100, y: t.y }], yards: 2 }, {}); }, X.id);
    check(no?.ok === false && /Furious Assault/.test(no.why ?? ""), "5. a \"> Move:\" of it is refused this Turn, with the reason", no);
    await turnOf(X.id);
    check((await move(X.id)).whole, "5. on its next Turn it has a Move again", await move(X.id));
    // after a step: only the Advantage; with neither, nothing
    await whole(X.uuid);
    await inPage(async (id) => { await MalusNPC.addMoved?.(window.__ft.hub().tokens.get(id), 2); return true; }, X.id);
    if ((await move(X.id)).whole) await place(X.id, at(1, 2)).then(() => place(X.id, at(1, 1)));
    const w = await move(X.id);
    check(!w.whole, "5. set-up: it has moved this Turn", w);
    const four = await dm(`> Attack: ${N} on ${A.name}`, [HIT, DOWN]);
    check(/for 1 Advantage \(it has no Move to give\)/.test(four.line), "5. after a step the line offers the Advantage alone", four.line);
    await refused("5. \"by move\" with the Move gone: refused", `> Attack: ${N} on ${B.name}, furious assault, by move`, /no Move to give this Round/);
    await inPage(async (u) => { await fromUuidSync(u).setAdvantage(0); await window.__ft.sleep(500); return true; }, X.uuid);
    await refused("5. neither left: refused", `> Attack: ${N} on ${B.name}, furious assault`, /no Advantage and no Move to give/);
    await drop(X.uuid, fa.id);
  }

  // ---------- 1, 3, 4. a player's, in their own window ----------
  if (want("player")) {
    if (!C.player) throw new Error("the sandbox copy has no player login");
    for (const p of posts) await whole(p.uuid);
    was = await inPage(async (C) => { const a = game.actors.get(C.id), t = window.__ft.hub().tokens.find((k) => k.actorId === C.id);
      return { token: t.id, x: t.x, y: t.y, wounds: a.system.status.wounds.value, adv: a.system.status.advantage.value, items: a.items.map((i) => i.id), fx: a.effects.map((e) => e.id), wfx: a.items.get(C.weapon).effects.map((e) => e.id),
        others: a.itemTypes.weapon.filter((w) => w.id !== C.weapon && w.system?.equipped?.value).map((w) => ({ id: w.id, offhand: !!w.system?.offhand?.value })) }; }, C);
    // its one weapon alone in hand: with one in the other hand that one strikes second, rune or not
    await inPage(async ({ C, was }) => { const a = game.actors.get(C.id); for (const w of was.others) await a.items.get(w.id).update({ "system.equipped.value": false }); return true; }, { C, was });
    await place(X.id, at(4, 2));
    await place(was.token, at(1, 1));
    const fx = await rune(C.uuid, C.weapon);
    if (fx.error) throw new Error(fx.error);
    await P.open(C.player);
    const me = await P.pv("game.user.id");
    await P.run(() => { window.__warns = []; for (const k of ["warn", "info"]) { const f = ui.notifications[k].bind(ui.notifications); ui.notifications[k] = (m, o) => { window.__warns.push(String(m)); return f(m, o); }; } return true; });
    info(`${C.player} is in from a headless Edge, their reminders: ${await P.run(async () => { await game.settings.set("malus-narrator", "optionsLevel", "matters"); return MalusOptions.level(); })}`);
    const target = (id) => P.run(async (id) => { for (const t of [...game.user.targets]) t.setTarget(false, { releaseOthers: true }); if (id) canvas.tokens.get(id)?.setTarget(true, { releaseOthers: true }); await new Promise((r) => setTimeout(r, 500)); return [...game.user.targets].map((t) => t.name); }, id);
    // the copy's attack as its player rolls it, its die set; the foe's defence fails, or rolls what foe says
    const strike = async (id, roll, foe = DOWN) => { await ev(`MalusFight.ask("force", ${J([foe])})`, 15000);
      const t0 = Date.now() - 500;
      const r = await P.run(async ({ C, id, roll }) => { const a = game.actors.get(C.id), t = await a.setupWeapon(a.items.get(C.weapon), { skipDialog: true, targets: [canvas.tokens.get(id)], fields: { rollMode: "publicroll" } });
        t.preData.roll = roll; t.preData.hitloc = 50; await t.roll(); return { id: t.message?.id ?? t.context?.messageId }; }, { C, id, roll });
      const l = await line(t0, /attacked/); info(bare(l));
      return { ...r, t0, line: l ?? "" }; };
    // the system's own dialog in their window: rolled (its Roll button) or closed -> was there one
    const dialog = (roll) => P.run(async ({ id, roll }) => { const find = () => [...(foundry.applications.instances?.values?.() ?? [])].find((x) => typeof x?.bypass === "function" && x.actor?.id === id);
      let app = null; for (let i = 0; i < 30 && !(app = find()); i++) await new Promise((r) => setTimeout(r, 250));
      if (!app) return null;
      const title = String(app.title ?? "");
      if (roll) { try { await app.constructor.submit.call(app, null); } catch { app.element?.querySelector?.("button[type=submit], button[data-action=submit]")?.click(); } } else await app.close();
      await new Promise((r) => setTimeout(r, 1500)); return title || "a dialog"; }, { id: C.id, roll });
    const notes = (t0) => P.run((t0) => game.messages.filter((m) => m.flags?.["malus-narrator"]?.optionsNote && Number(m.timestamp) >= t0 && /Furious Assault/.test(m.content)).map((m) => ({ id: m.id, whisper: m.whisper,
      text: m.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), buttons: m.flags["malus-narrator"].optionsNote.buttons.map((x) => x.label) })), t0);
    const note = async (t0) => { let n = []; for (let i = 0; i < 16 && !n.length; i++) { await sleep(500); n = await notes(t0); } return n.at(-1) ?? null; };
    // the note's button in their chat log, clicked (or, not drawn there, by the same call), left to open the dialog
    const press = (id, i) => P.run(async ({ id, i }) => { window.__warns.length = 0; const q = document.querySelector(`[data-message-id="${id}"] button[data-malus-spend="${i}"]`);
      if (q?.disabled) return "disabled"; if (q) q.click(); else MalusOptions.press(id, i); await new Promise((r) => setTimeout(r, 1200)); return q ? "clicked" : "pressed (not drawn)"; }, { id, i });
    const shut = (id, i) => P.run(({ id, i }) => !MalusOptions.possible(id, i), { id, i });
    const warned = () => P.run(() => window.__warns.join(" | "));

    // 1. the runed weapon: the card's own Dual Wield button, at a second foe they pick
    await turnOf(was.token); await whole(C.uuid);
    const m0 = await move(was.token);
    check(m0.whole && !m0.path, "probe: the path of a player's character who has not moved is empty on its Turn", m0);
    const first = await strike(A.id, 12);
    check(/Dual Wielder \(Core p\. 136; a Rune of Fury [^)]*\): .*'s player may strike again with the .* by the Dual Wield button on their card/.test(first.line), "1. a player's hit with one runed weapon: the DM hears the second strike is their player's to make", first.line);
    await sleep(4000);
    check(await whose() === was.token, "1. the tracker stays on their Turn while it is open (#195)", await whose());
    // (the engine is quiet here, so nothing would move it: what decides it at the table is that the hit is no routine blow)
    const blow = await ev(`MalusFight.ask("state")`, 15000).then((s) => (s.lines ?? []).filter((l) => l.at >= first.t0 && /attacked/.test(l.text)).at(-1)?.blow ?? null);
    check(blow?.routine === false, "1. the hit is no routine blow, which code would tell and move on from (#195)", blow);
    info(`the player targets: ${(await target(B.id)).join(", ")}`);
    const t1 = Date.now() - 500, third = await wounds(D.uuid);
    await ev(`MalusFight.ask("force", ${J([DOWN])})`, 15000);
    const btn = await P.run(async (aid) => { const h = game.messages.find((m) => m.type === "handler" && m.system?.opposedData?.attackerMessageId === aid), r = game.messages.filter((m) => m.type === "opposed" && m.system?.handlerId === h?.id).at(-1);
      let q = null; for (let i = 0; i < 20 && !q; i++) { q = document.querySelector(`[data-message-id="${r?.id}"] [data-action="rollDualWielder"]`); if (!q) await new Promise((x) => setTimeout(x, 400)); }
      if (!q) return { error: "no Dual Wield button on the result card", result: r?.id ?? null };
      q.click(); return { ok: true }; }, first.id);
    check(btn.ok === true, "1. the Dual Wield button is on their card and is clicked", btn);
    if (btn.ok) {
      const d = await dialog(true);
      const l = await line(t1, /second strike \(Core p\. 136\)/);
      info(`the dialog: ${d}; ${bare(l)}`);
      const c2 = await inPage(({ t1, id }) => { const m = game.messages.filter((k) => { try { return Number(k.timestamp) >= t1 && k.system?.test?.actor?.id === id && k.system.test.item?.type === "weapon"; } catch { return false; } }).at(-1); return m?.id ?? null; }, { t1, id: C.id });
      const k = c2 ? await card(c2) : null;
      check(k?.roll === 21 && k?.item === C.weaponName, "1. the button rolls the same runed weapon, 12 reversed (21)", k);
      check((k?.mods.match(/Offhand/g) ?? []).length === 1, "1. the off-hand penalty is on it once", k?.mods);
      check(new RegExp(rx(B.name)).test(l ?? "") && await wounds(D.uuid) === third, "1. it is at the foe they targeted; the third is untouched", l);
    }
    await unrune(C.uuid, C.weapon, fx.id);

    // 3. Furious Assault: the note, no target, the dialog closed, 1 Advantage
    const fa = await give(C.uuid, "talent", "Furious Assault");
    if (fa.error) throw new Error(fa.error);
    for (const p of posts) await whole(p.uuid);
    await turnOf(was.token); await whole(C.uuid); await target(null);
    const hit = await strike(A.id, 12);
    check(/Furious Assault \(Core p\. 138\): .*'s player may make one extra attack now, once a Round, for 1 Advantage or the Move/.test(hit.line), "3. the DM hears that it is the player's choice", hit.line);
    const n = await note(hit.t0);
    check(!!n && n.buttons.join("|") === "Furious Assault: 1 Advantage|Furious Assault: the Move" && J(n.whisper) === J([me]), "3. the player alone gets a note with a button for each way to pay", n);
    if (n) {
      const had = await adv(C.uuid);
      info(`3. with nobody targeted: ${await press(n.id, 0)}`);
      check(/Point at the foe first/.test(await warned()) && await adv(C.uuid) === had && !(await shut(n.id, 0)), "3. with nobody targeted it says so, and nothing is paid", await warned());
      await target(B.id);
      info(`3. pressed: ${await press(n.id, 0)}; the dialog closed: ${await dialog(false)}`);
      check(await adv(C.uuid) === had && !(await shut(n.id, 0)), "3. the dialog closed: the Advantage is back and the button still works", { had, now: await adv(C.uuid) });
      await ev(`MalusFight.ask("force", ${J([DOWN])})`, 15000);
      const t2 = Date.now() - 500;
      info(`3. pressed: ${await press(n.id, 0)}; the dialog rolled: ${await dialog(true)}`);
      const l = await line(t2, /attacked/); info(bare(l));
      const gain = /Advantage: [^.]*/.exec(l ?? "")?.[0];
      check(new RegExp(`attacked ${rx(B.name)} \\([^)]*Furious Assault for 1 Advantage\\)`).test(l ?? ""), `3. a second foe is struck, for 1 Advantage (${had} before; ${gain})`, l);
      check(await shut(n.id, 0) && await shut(n.id, 1), "3. both buttons are shut after it");
      check(!/may make one extra attack/.test(l ?? ""), "3. no other this Round", l);
    }
    // 4. paid with the Move: the token cannot walk; its next Turn it can. After a step: the Advantage alone
    const walk = ([x, y]) => P.run(async ({ id, x, y }) => { const t = canvas.scene.tokens.get(id), from = [t._source.x, t._source.y], t0 = Date.now();
      try { await t.move([{ x, y }], { method: "dragging", showRuler: false, animate: false }); } catch {}
      await new Promise((r) => setTimeout(r, 1200)); const r = MalusMoveLimit.refused().at(-1);
      return { moved: from[0] !== t._source.x || from[1] !== t._source.y, why: r && r.at >= t0 ? r.line : null }; }, { id: was.token, x, y });
    for (const p of posts) await whole(p.uuid);
    await turnOf(was.token); await whole(C.uuid);
    const hit2 = await strike(A.id, 12), n2 = await note(hit2.t0);
    if (!n2) fail("4. the note of the next Round", await linesSince(hit2.t0));
    else {
      await target(B.id);
      await ev(`MalusFight.ask("force", ${J([DOWN])})`, 15000);
      const t3 = Date.now() - 500;
      info(`4. pressed: ${await press(n2.id, 1)}; the dialog rolled: ${await dialog(true)}`);
      const l = await line(t3, /attacked/); info(bare(l));
      check(/Furious Assault for the Move/.test(l ?? ""), "4. paid with the Move", l);
      const w1 = await walk(at(1, 2));
      check(!w1.moved && /cannot move this Turn \(the Move went on a Furious Assault/.test(w1.why ?? ""), "4. their token cannot walk this Turn, and they are told why", w1);
      await turnOf(was.token);
      const w2 = await walk(at(1, 2));
      check(w2.moved, "4. on their next Turn it walks", w2);
      await walk(at(1, 1));
      await whole(C.uuid);
      const hit3 = await strike(A.id, 12), n3 = await note(hit3.t0);
      check(n3?.buttons.join("|") === "Furious Assault: 1 Advantage", "4. after walking first the note offers the Advantage alone", n3);
      // said in words: the DM's "> Test for <copy>: Attack on <token>, furious assault", as the player's panel rolls it (rollPreset)
      const word = (byMove) => P.run(async ({ C, on, byMove }) => { window.__warns.length = 0; const a = game.actors.get(C.id);
        const t = await a.setupWeapon(a.items.get(C.weapon), { malusPreset: { name: "Attack", on, difficulty: "challenging", modifier: 0, slBonus: 0, notes: [], furious: true, byMove }, malusButton: true, skipDialog: true });
        if (t) { t.preData.roll = 12; t.preData.hitloc = 50; await t.roll(); }
        return { rolled: !!t, warned: window.__warns.join(" | ") }; }, { C, on: B.name, byMove });
      const no = await word(true);
      check(!no.rolled && /not open now/.test(no.warned), "4. in words, by a Move already used: nothing is rolled, and they are told", no);
      await ev(`MalusFight.ask("force", ${J([DOWN])})`, 15000);
      const t4 = Date.now() - 500, yes = await word(false), l4 = await line(t4, /attacked/); info(bare(l4));
      check(yes.rolled && new RegExp(`attacked ${rx(B.name)} \\([^)]*Furious Assault for 1 Advantage\\)`).test(l4 ?? ""), "4. in words: the same attack, for 1 Advantage", l4);
      check(await shut(n3?.id, 0), "4. and the note's button is shut: once a Round");
    }
    // 4b. a miss, the tracker steps on to a foe, and Fortune's reroll of it hits: the extra attack is theirs all the same
    for (const p of posts) await whole(p.uuid);
    await turnOf(was.token); await whole(C.uuid);
    const luck = await P.run(async ({ C }) => { const a = game.actors.get(C.id), v = a.system.status.fortune.value; await a.update({ "system.status.fortune.value": 1 }); return v; }, { C });
    try {
      const miss = await strike(A.id, 95, { roll: 25 });   // no Fumble; a defence that succeeds by little, so the reroll's 12 beats it
      check(/Miss/.test(miss.line), "4b. set-up: the copy's strike misses", miss.line);
      info(`4b. the tracker steps on to ${await inPage(async () => { const c = game.combats.find((x) => x.getFlag("world", "fightTest")); await c.nextTurn(); await window.__ft.sleep(900); return c.combatant?.name; })}`);
      const t5 = Date.now() - 500;
      await P.run((aid) => { const t = game.messages.get(aid)?.system?.test, dice = t.rollDices.bind(t); t.rollDices = async function () { this.preData.roll = 12; this.preData.hitloc = 50; return dice(); }; t.useFortune("reroll"); return true; }, miss.id);
      const l5 = await line(t5, /attacked/), n5 = await note(t5); info(bare(l5));
      check(/may make one extra attack now, .* The tracker has moved on since the roll that Fortune changed/.test(l5 ?? ""), "4b. a hit by Fortune after the tracker moved on: the DM is told to hold the next one", l5);
      check(!!n5 && !(await shut(n5.id, 0)), "4b. and the player's note is open", n5);
    } finally { await P.run(({ C, luck }) => game.actors.get(C.id).update({ "system.status.fortune.value": luck }).then(() => true), { C, luck });
    }
  }
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e).slice(0, 600));
} finally {
  await P.close().catch(() => {});
  if (was) await inPage(async ({ C, was }) => { const a = game.actors.get(C.id), hub = window.__ft.hub(), t = hub.tokens.get(was.token);   // the copy as it was
    const items = a.items.map((i) => i.id).filter((i) => !was.items.includes(i)), fx = a.effects.map((e) => e.id).filter((i) => !was.fx.includes(i));
    if (items.length) await a.deleteEmbeddedDocuments("Item", items);
    if (fx.length) await a.deleteEmbeddedDocuments("ActiveEffect", fx);
    const w = a.items.get(C.weapon), wfx = w?.effects.map((e) => e.id).filter((i) => !was.wfx.includes(i)) ?? [];
    if (wfx.length) await w.deleteEmbeddedDocuments("ActiveEffect", wfx);
    for (const o of was.others) { await a.items.get(o.id)?.update({ "system.equipped.value": true }); if (o.offhand) await a.items.get(o.id)?.update({ "system.offhand.value": true }); }
    await a.update({ "system.status.wounds.value": was.wounds }); await a.setAdvantage(was.adv);
    if (t) { if (t.getFlag("world", "malusMove")) await t.unsetFlag("world", "malusMove"); await window.__ft.place(t, was.x, was.y); }
    return true; }, { C, was }).catch((e) => info(`WARNING: the copy is not put back: ${e.message}`));
  await quiet(false).catch(() => info("WARNING: the engine may still be quiet: reload its window (F5)"));
  await ev(`MalusFight.ask("force", [])`, 15000).catch(() => {});
}
await backToStart(prevScene, { keep: KEEP });
const now = await campaign();
const moved = before.filter((x) => { const n = now.find((y) => y.id === x.id); return !n || n.wounds !== x.wounds || n.adv !== x.adv || n.items !== x.items; });
if (moved.length) fail("the campaign's PCs are untouched", moved.map((x) => x.name)); else pass("the campaign's PCs are untouched (Wounds, Advantage, items as before)");
finish();
