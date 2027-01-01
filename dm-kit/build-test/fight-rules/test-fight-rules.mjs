// #79, the future fight test (thread "Run the group fight test", 2026-12-19; brief project-files/briefs/fight-rules-test.md):
// the real test in Foundry of what the WFRP4e system (10.1.2) and fights by code (malus-narrator/fight.js) do with the
// fight rules the issue lists, in the sandbox only, with the dice set and the engine quiet (its lines stay in Foundry for
// these checks, no DM turn). The DM's own side is test-fight-rules-dm.mjs. Deathblow and Shooting into Melee's first
// checks are ../fight-engine/test-table-rules.mjs, the Engaged group's ../engaged/test-engaged.mjs: the PC step runs
// those again beside this one.
// Run from the clone's top folder with no player in the game, after the push is in and every GM window reloaded:
//   node dm-kit/build-test/fight-rules/test-fight-rules.mjs              every part, then the sandbox reset
//   node dm-kit/build-test/fight-rules/test-fight-rules.mjs --only ms    only parts m and s (the letters below)
//   node dm-kit/build-test/fight-rules/test-fight-rules.mjs --keep       no sandbox reset at the end
//   node dm-kit/build-test/fight-rules/test-fight-rules.mjs --end-counter  first end a round counter left open on the hub
//      (the code of "> Do: round end"; it refuses while something on it still ticks). Run 1 left one there: its reset
//      let the round counter open for a Bleeding test NPC, and test-table-rules.mjs and test-engaged.mjs then refused.
// Parts:
//   m  misfires (Core p. 160): a Handgun on 88, 77, 59 and 94, a Pistol on 88 and 00, a Repeater Handgun on 88, a
//      Crossbow on 88. What the system marks on its card, the Oops! code rolls, and the misfire applied (#119: the line
//      names it, the shooter's primary arm takes its Damage, the weapon comes off the sheet). Then a PC's misfire (the
//      sandbox copy with a Pistol and Fortune): it waits; a reroll in time stands in its place; one left lands.
//   o  off-hand (p. 163): a Dagger in the primary and the secondary hand, from the sheet and from a DM line; Ambidextrous
//      once and twice (p. 132); a Main Gauche in the secondary hand (Parry, Defensive, p. 296) with and without Melee
//      (Parry), its attack and its parry; Dual Wielder (p. 136), its line and "second strike" (#122).
//   t  thrown weapons: a Throwing Axe that misses (Scatter, p. 163), a Javelin that hits, a Bomb that misses, hits (Blast,
//      p. 297) and fumbles on 88, an Incendiary that hits (p. 295). #120 and #121: the scatter by code (its dice set
//      through the force list, half the distance at most, the landing in the line), the Blast on everyone within it,
//      and (t8) an NPC with no skill for a Bomb cannot throw it (Core p. 297, #118); one with Ranged (Engineering) can,
//      without penalty: its Blast works.
//   s  Surprise (pp. 156-157, 169): a melee attack and a shot on a Surprised foe (+20 in melee only, +1 Advantage, no
//      defence), Surprise ending after the first attempt (hit or miss) or at the Round's end, a second attack defended,
//      a Surprised NPC's Turn, a PC's attack from the gold button on a Surprised NPC, a creature's melee trait (#123).
//   d  Deathblow's rest (p. 160; Size p. 341, Swarm p. 342): a kill by a shot, a Swarm's hit, a larger creature's hit, a
//      free attack's kill (Dustin 12-19, question 5: it counts).
//   r  Shooting into Melee's rest (p. 162): a Crossbow's stray shot (one bolt, unloaded after), one that hits a Large foe
//      (its SL kept), 96-00 never strays, a target whose melee partners stepped out of reach, and one whose melee was two Rounds ago.
//   f  falls in a fight (p. 166): a fall mid-fight (Prone by the rule, the line's Round and next Turn) and a fall to 0
//      Wounds (its Critical Wound).
//   g  Ranged Weapon Groups (p. 297, #118): an NPC's Bow with no Ranged (Bow) refused on its line; with it, shot on the
//      skill; a Crossbow with no skill shot on Ballistic Skill; a Pistol by Ranged (Engineering) as by Ranged (Blackpowder).
//      An NPC given a ranged weapon in the other parts gets its Ranged skill (give).
//   a  the rules audit's slips (#153 to #158, 2026-12-30): different Conditions do not stack (p. 167) and the -30 and +60
//      limit with Advantage on top (p. 162), on a blow and on a skill's roll; a shot at Point Blank opposed (p. 160); a
//      blackpowder weapon's target and a fleer hit test their nerve (pp. 297, 165), the system's own button for it gone;
//      a deflected Critical on the sandbox copy costs its Wound (p. 299). #159's Fumbles outside a fight are rolled by
//      ../disease-and-healing, ../vehicles and ../mounts: their tests run beside this one, and ../magic/test-pc-casting.mjs.
// Prints PASS / FAIL / GAP / INFO. GAP: a book rule nothing in the kit does yet, known from the system's code before the
// run (each goes to its own fix issue, which Dustin places). FAIL: something built that does not do what it should.
// Exit 1 on any FAIL.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { sleep, pass, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart, freeBlock, giveRangedSkill } from "../fight-engine/fight-lib.mjs";
import { F } from "../fight-engine/fight-lib.mjs";

const KEEP = process.argv.includes("--keep");
const END_COUNTER = process.argv.includes("--end-counter");
const ONLY = process.argv.includes("--only") ? String(process.argv[process.argv.indexOf("--only") + 1] ?? "").toLowerCase() : "motsdrfga";
const want = (k) => ONLY.includes(k);
let gaps = 0;
const gap = (what, got) => { gaps++; console.log(`GAP ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const book = (ok, what, got) => (ok ? pass(what) : gap(what, got));   // a book rule nothing in the kit does yet

// ---------- 0. the table ----------
const { prevScene } = await ready();
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before the test changes anything", bk);
  info(`backup: ${bk?.path} (${bk?.files} files)`);
} catch (e) { console.log(`FAIL world backup: ${e.message}`); process.exit(1); }
const here = await inPage(() => ({ self: game.user.name, activeGM: game.users.activeGM?.name ?? null, roundEnd: !!globalThis.MalusRoundEnd,
  autoFail: (() => { try { return game.settings.get("wfrp4e", "automaticFailure"); } catch { return null; } })() }));
const ROUNDS = here.activeGM === here.self;   // the round end runs in the active GM's window: only then is it kept quiet here
if (!ROUNDS) info(`Foundry's active GM is ${here.activeGM}, not this login: the checks that end a Round are skipped (they would tell the DM)`);
const before = await campaign();
// the round counter on the hub: this run ends only one it opened itself (or, with --end-counter, one left there before)
const counterId = () => inPage(() => globalThis.MalusRounds?.counterOn?.(window.__ft.hub()) ?? null);
const endCounter = () => inPage(async () => String(await MalusRounds.line({ op: "end", sceneId: window.__ft.hub().id })));
if (END_COUNTER && await counterId()) info(`--end-counter: the round counter left open on the hub: ${await endCounter()}`);
const counterAtStart = await counterId();
const setup = await setupFight();
if (setup.error) { fail("0. set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
info(`the fight: ${setup.pc.token} (${setup.pc.weaponName}) against ${setup.foe.name}, on ${setup.hub}`);
const quietAll = () => ev(`(async () => { if (globalThis.MalusRoundEnd) MalusRoundEnd.quiet = true; if (globalThis.MalusRounds) MalusRounds.hold = true; return MalusFight.ask("quiet", true); })()`, 20000);

// ---------- page helpers (as ../fight-engine/test-table-rules.mjs has them) ----------
// one Core "Human" on the hub as `as`, its centre at cx, cy; maxW: its Wounds (the sheet's auto-calculation off). Cast
// hidden and put down with no walk (a cast seen by a PC walks in from a way in, and the GM window plays that walk late).
const cast = (as, cx, cy, maxW = null) => inPage(async ({ as, cx, cy, maxW }) => {
  const ft = window.__ft, hub = ft.hub();
  let t = hub.tokens.find((x) => x.name === as);
  if (!t) {
    const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Human", as, at: "centre", hidden: true, side: "hostile" }] } }));
    for (let i = 0; i < 20 && !(t = hub.tokens.find((x) => x.name === as)); i++) await ft.sleep(250);
    if (!t) return { error: `the Scene Maker put no "${as}" on ${hub.name}: ${said}` };
  }
  const s = hub.grid?.size ?? 100, x = Math.round(cx - (t.width * s) / 2), y = Math.round(cy - (t.height * s) / 2);
  await ft.place(hub.tokens.get(t.id) ?? t, x, y);
  await (hub.tokens.get(t.id) ?? t).update({ hidden: false });
  const a = t.actor;
  if (maxW) await a.update({ "system.settings.autoCalc.wounds": false, "system.status.wounds.max": maxW, "system.status.wounds.value": maxW });
  return { id: t.id, uuid: a.uuid, name: t.name, wounds: ft.W(a), max: Number(a.system?.status?.wounds?.max ?? 0),
    tb: Number(a.system?.characteristics?.t?.bonus ?? 0), wsb: Number(a.system?.characteristics?.ws?.bonus ?? 0) };
}, { as, cx, cy, maxW });
// the centre of square (c, r) of a free block
const sq = (b, c, r) => [b.x + c * b.gs + b.gs / 2, b.y + r * b.gs + b.gs / 2];
// a token moved to square (c, r) of a block, walls or not, with no walk
const moveTo = (X, b, c, r) => inPage(async ({ X, x, y }) => window.__ft.place(window.__ft.hub().tokens.get(X.id), x, y), { X, x: b.x + c * b.gs, y: b.y + r * b.gs });
// an actor back on its feet: no Conditions, no Critical Wounds, Wounds w (or its max), no Advantage
const revive = (X, w = null) => inPage(async ({ uuid, w }) => {
  const a = fromUuidSync(uuid);
  const fx = a.effects.filter((e) => e.statuses?.size).map((e) => e.id);
  if (fx.length) await a.deleteEmbeddedDocuments("ActiveEffect", fx);
  const cr = (a.itemTypes?.critical ?? []).map((i) => i.id);
  if (cr.length) await a.deleteEmbeddedDocuments("Item", cr);
  await a.update({ "system.status.wounds.value": w ?? a.system.status.wounds.max });
  await a.setAdvantage?.(0);
  const cb = game.combats.find((c) => c.getFlag("world", "fightTest"))?.combatants.find((c) => c.actor?.uuid === uuid);
  if (cb?.isDefeated) await cb.update({ defeated: false });
  await window.__ft.sleep(300);
  return window.__ft.snap(uuid);
}, { uuid: X.uuid, w });
const snap = (X) => inPage((uuid) => window.__ft.snap(uuid), X.uuid);
const adv = (X) => inPage((u) => Number(fromUuidSync(u)?.system?.status?.advantage?.value ?? 0), X.uuid);
const fresh = (X) => inPage(async (u) => { const a = fromUuidSync(u); if (Number(a?.system?.status?.advantage?.value ?? 0)) { await a.setAdvantage(0); await window.__ft.sleep(800); } return true; }, X.uuid);
const setChar = (X, k, v) => inPage(async ({ u, k, v }) => { const a = fromUuidSync(u); await a.update({ [`system.characteristics.${k}.initial`]: v, [`system.characteristics.${k}.advances`]: 0 }); return Number(a.system.characteristics[k].value); }, { u: X.uuid, k, v });
const has = (X, id) => inPage(({ u, id }) => !!fromUuidSync(u)?.hasCondition?.(id), { u: X.uuid, id });
const cond = (X, id, on = true) => inPage(async ({ u, id, on }) => {
  const a = fromUuidSync(u);
  if (on && !a.hasCondition(id)) await a.addCondition(id);
  if (!on && a.hasCondition(id)) await a.removeCondition(id);
  await window.__ft.sleep(600);
  return !!a.hasCondition(id);
}, { u: X.uuid, id, on });
const fightId = () => inPage(() => game.combats.find((c) => c.getFlag("world", "fightTest"))?.id ?? null);
// the test's fight forgets who fought whom (the Engaged record), and the Engaged icons go with it
const unengage = () => inPage(async () => { const c = game.combats.find((x) => x.getFlag("world", "fightTest")); await c?.unsetFlag("world", "malusEngaged"); await window.__ft.sleep(1500); return true; });
const engagedNames = (X) => inPage((id) => (globalThis.MalusNPC?.engagedWith?.(window.__ft.hub().tokens.get(id)) ?? []).map((o) => o.name).sort(), X.id);
const noteMelee = (A, B) => inPage(async ({ a, b }) => { const hub = window.__ft.hub(), c = game.combats.find((x) => x.getFlag("world", "fightTest"));
  await MalusNPC.noteMelee(hub.tokens.get(a), hub.tokens.get(b), null, c); await window.__ft.sleep(400); return true; }, { a: A.id, b: B.id });
const lines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0).map((l) => l.text);
const force = (list) => ev(`MalusFight.ask("force", ${JSON.stringify(list)})`, 15000);
// the engine's line for this attack (the handler settled), or, for a shot with no handler (a miss), the first new line
async function told(aid, t0, { want = null, ms = 90000 } = {}) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    await sleep(1000);
    const h = aid ? await inPage((aid) => window.__ft.handlerFor(aid), aid) : null;
    if (h?.state === "pending" && h.results) await ev(`MalusFight.choose(${JSON.stringify(h.id)}, "take")`).catch(() => {});
    const ls = await lines(t0);
    const hit = want ? ls.find((l) => want.test(l)) : (h && ["applied", "miss"].includes(h.state) ? ls.at(-1) : ls[0]);
    if (hit) { await sleep(1200); return { line: hit, lines: await lines(t0), h }; }
  }
  return { line: null, lines: await lines(t0), h: null };
}
const say = (label, r) => info(`${label}: ${String(r?.line ?? "(no line)").replace(F.TAG, "").trim()}`);
// an NPC's attack from its DM line, the dice set: [its roll, then its target's defence]
async function npcLine(line, dice) {
  await force(dice);
  const t0 = Date.now() - 500;
  const at = await ev(`MalusFight.ask("attack", ${JSON.stringify({ line, mode: "tutorial" })})`, 30000).catch((e) => ({ error: e.message }));
  return { at, t0 };
}
// what the system put on an attack's card
const card = (aid) => inPage((aid) => {
  const t = game.messages.get(aid)?.system?.test;
  if (!t) return null;
  const txt = (h) => String(h ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return { roll: t.result?.roll, target: Number(t.result?.target), outcome: t.result?.outcome, sl: Number(t.result?.SL ?? 0),
    fumble: !!t.result?.fumble, critical: !!t.result?.critical, misfire: t.result?.misfire ?? null, misfireDamage: t.result?.misfireDamage ?? null,
    scatter: t.result?.scatter ?? null, tables: Object.keys(t.result?.tables ?? {}), other: txt((t.result?.other ?? []).join(" ")).slice(0, 300),
    canDualWield: !!t.result?.canDualWield, engaged: t.preData?.options?.engagedModifier ?? null, mod: Number(t.preData?.testModifier ?? 0),
    mods: txt(t.result?.breakdown?.modifiersBreakdown ?? t.context?.breakdown?.modifiersBreakdown).slice(0, 300), item: t.item?.name ?? null,
    char: txt(t.result?.breakdown?.characteristic ?? t.context?.breakdown?.characteristic), qualities: Object.keys(t.item?.system?.properties?.qualities ?? {}),
    at: (t.context?.targets ?? []).map((sp) => game.scenes.get(sp.scene)?.tokens?.get(sp.token)?.name ?? null) };
}, aid);
// a test set up as the sheet would (the system's own dialog skipped) and not rolled: its target and modifier
const aim = (X, wid, T, extra = {}) => inPage(async ({ X, wid, T, extra }) => {
  const a = fromUuidSync(X.uuid), w = a.items.get(wid), td = window.__ft.hub().tokens.get(T.id);
  const ctx = { skipDialog: true, targets: [td.object ?? { actor: td.actor, document: td, id: td.id, name: td.name }], fields: { rollMode: "publicroll" }, ...extra };
  const t = w?.type === "trait" ? await a.setupTrait(w, ctx) : await a.setupWeapon(w, ctx);
  if (!t) return { error: "the system made no test" };
  return { target: Number(t.result?.target), mod: Number(t.preData?.testModifier ?? 0), engaged: t.preData?.options?.engagedModifier ?? null };
}, { X, wid, T, extra });
// a Core item on a cast token's own actor, found by name (or made once): a weapon equipped, in the secondary hand or not,
// with its ammunition, loaded and five of it; a talent or a trait. fresh: a second copy even when it has one.
// An NPC given a ranged weapon gets its Ranged skill too, at 0 advances (#118: an NPC's "> Attack:" with a ranged weapon
// it has no Ranged (Specialisation) for is refused, Core p. 297); untrained: true leaves it without. A PC copy never
// (its sheet is its player's; the hidden login hung adding a skill to a copy, 12-19).
const give = async (X, what) => {
  const r = await giveIn(X, what);
  if (!r?.error && r.type === "weapon" && r.ranged && !r.pc && !what.untrained) {
    r.skill = await giveRangedSkill(X.uuid, r.group, 0);
    if (r.skill?.error && !/no Ranged Specialisation/.test(r.skill.error)) info(`set-up: ${X.name}'s skill for the ${r.name}: ${r.skill.error}`);
  }
  return r;
};
const giveIn = (X, what) => inPage(async ({ X, what }) => {
  const a = fromUuidSync(X.uuid), pack = game.packs.get("wfrp4e-core.items");
  if (!pack) return { error: "no wfrp4e-core.items pack" };
  const idx = await pack.getIndex({ fields: ["type", "system.ammunitionType.value"] });
  const names = [what.name, ...(what.or ?? [])];
  let it = what.fresh ? null : a.items.find((i) => i.type === what.type && names.includes(i.name));
  if (!it) {
    const e = names.map((n) => idx.find((i) => i.type === what.type && i.name === n)).find(Boolean);
    if (!e) return { error: `no ${what.type} "${names.join('" or "')}" in the Core items` };
    const d = (await pack.getDocument(e._id)).toObject(); delete d._id;
    if (what.spec != null) foundry.utils.setProperty(d, "system.specification.value", what.spec);
    [it] = await a.createEmbeddedDocuments("Item", [d]);
  }
  const out = { id: it.id, name: it.name, type: it.type, pc: a.type === "character", ranged: !!it.system?.isRanged };
  if (it.type === "weapon") {
    const ag = it.system?.ammunitionGroup?.value;
    let ammo = null;
    if (ag && ag !== "none") {
      ammo = (a.itemTypes?.ammunition ?? []).find((x) => x.system?.ammunitionType?.value === ag) ?? null;
      if (!ammo) {
        const ae = idx.find((i) => i.type === "ammunition" && i.system?.ammunitionType?.value === ag);
        if (!ae) return { error: `no ${ag} ammunition in the Core items` };
        const d = (await pack.getDocument(ae._id)).toObject(); delete d._id; d.system.quantity = { value: 20 };
        [ammo] = await a.createEmbeddedDocuments("Item", [d]);
      }
    }
    const up = { "system.equipped.value": true };   // the secondary hand in its own update below: WFRP4e 10.1.2's weapon
    // _preUpdate puts a weapon back in the primary hand whenever an update touches system.equipped (PC run 1, 12-19)
    if (ammo) up["system.currentAmmo.value"] = ammo.id;
    if (it.system?.loading) Object.assign(up, { "system.loaded.value": true, "system.loaded.amt": 1 });
    if (Number(it.system?.quantity?.value ?? 1) < 5) up["system.quantity.value"] = 5;
    await it.update(up);
    it = a.items.get(it.id);
    if (!!it.system?.offhand?.value !== !!what.offhand) { await it.update({ "system.offhand.value": !!what.offhand }); it = a.items.get(it.id); }
    Object.assign(out, { ammo: ammo?.id ?? null, ammoName: ammo?.name ?? null, group: it.system?.weaponGroup?.value ?? null,
      loading: !!it.system?.loading, damage: it.system?.Damage ?? null, dangerous: !!it.system?.properties?.flaws?.dangerous,
      offhand: !!it.system?.offhand?.value, range: it.system?.range?.value ?? null,
      qualities: (it.system?.qualities?.value ?? []).map((q) => `${q.name}${q.value ? ` ${q.value}` : ""}`).join(", ") });
  }
  if (what.advances != null) await it.update({ "system.advances.value": what.advances });
  await window.__ft.sleep(300);
  return out;
}, { X, what });
const drop = (X, ids) => inPage(async ({ u, ids }) => { const a = fromUuidSync(u); const there = ids.filter((id) => a.items.get(id)); if (there.length) await a.deleteEmbeddedDocuments("Item", there); return there.length; }, { u: X.uuid, ids });
const holds = (X, wid) => inPage(({ u, wid }) => !!fromUuidSync(u)?.items?.get(wid), { u: X.uuid, wid });
// how many of that weapon X carries (its stack's quantity; 0 once off the sheet)
const count = (X, wid) => inPage(({ u, wid }) => { const i = fromUuidSync(u)?.items?.get(wid); return i ? Number(i.system?.quantity?.value ?? 1) : 0; }, { u: X.uuid, wid });
const load = (X, wid) => inPage(async ({ u, wid }) => { const w = fromUuidSync(u).items.get(wid); if (w?.system?.loading) await w.update({ "system.loaded.value": true, "system.loaded.amt": 1 }); return true; }, { u: X.uuid, wid });
const woundsOf = (xs) => inPage((us) => us.map((u) => window.__ft.W(fromUuidSync(u))), xs.map((x) => x.uuid));
// the chat cards posted since t0 whose text matches (the scatter table, a Blast)
const chatSince = (t0, re) => inPage(({ t0, src }) => { const re = new RegExp(src, "i"); return game.messages.filter((m) => (m.timestamp ?? 0) >= t0 && re.test(String(m.content ?? ""))).map((m) => String(m.content ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160)); }, { t0, src: re.source });
// a roll with no double (no Critical or Fumble) and no units 0 (Impale)
const plain = (n) => { n = Math.max(6, Math.min(95, Math.round(n))); while (n % 11 === 0 || n % 10 === 0) n += n < 95 ? 1 : -1; return n; };
const room = async (label, cols, rows) => { const b = await freeBlock(cols, rows); if (b.error) fail(`${label} set-up: room on the hub`, b.error); return b.error ? null : b; };
const castAll = async (label, list) => {
  const out = [];
  for (const [as, [cx, cy], w] of list) { const x = await cast(as, cx, cy, w); if (x.error) { fail(`${label} set-up: ${as} is cast`, x.error); return null; } out.push(x); }
  return out;
};

// ---------- m. misfires (Core p. 160) ----------
async function misfires() {
  const b = await room("m.", 7, 2); if (!b) return;
  const cs = await castAll("m.", [["Test Gunner", sq(b, 0, 0), 40], ["Test Mark", sq(b, 5, 0), 40]]); if (!cs) return;
  const [G, T] = cs;
  info(`m. ${G.name}'s Ballistic Skill set to 20, so every roll below fails: ${await setChar(G, "bs", 20)}`);
  const kit = {};
  for (const [k, name, optional] of [["handgun", "Handgun"], ["pistol", "Pistol"], ["repeater", "Repeater Handgun", true], ["crossbow", "Crossbow"]]) {
    const w = await give(G, { type: "weapon", name });
    if (w.error) { if (optional) info(`m. no ${name}: ${w.error}`); else fail(`m. set-up: ${G.name} has a ${name}`, w.error); continue; }
    kit[k] = w;
    info(`m. ${w.name}: group ${w.group}, Damage ${w.damage}${w.dangerous ? ", Dangerous" : ""}${w.ammoName ? `, ${w.ammoName}` : ""}`);
  }
  const cases = [
    ["handgun", 88, true, true, "a Handgun fails on 88 (an even double)"],
    ["handgun", 77, true, false, "a Handgun fails on 77 (an odd double)"],
    ["handgun", 59, true, false, "a Handgun fails on 59 (Dangerous: the 9 makes it a Fumble; odd)"],
    ["handgun", 94, true, true, "a Handgun fails on 94 (Dangerous makes it a Fumble; even: the literal reading misfires)"],
    ["pistol", 88, true, true, "a Pistol (not Dangerous) fails on 88"],
    ["pistol", 100, true, true, "a Pistol fails on 00"],
    ["repeater", 88, true, true, "a Repeater Handgun (Engineering) fails on 88"],
    ["crossbow", 88, true, false, "a Crossbow fails on 88"],
  ];
  for (const [k, roll, fumble, misfire, what] of cases) {
    const w = kit[k];
    if (!w) continue;
    await revive(G, 40);
    await load(G, w.id);
    const W0 = (await snap(G)).wounds, Q0 = await count(G, w.id);
    const { at, t0 } = await npcLine(`> Attack: ${G.name} on ${T.name}, ${w.name}`, [{ roll, hitloc: 50 }]);
    const c = at?.messageId ? await card(at.messageId) : null;
    if (!c) { fail(`m. ${what}: the shot was rolled`, at); continue; }
    const r = await told(null, t0);
    say(`m. ${w.name} on ${roll}`, r);
    if (c.outcome !== "failure") { fail(`m. ${what}: set-up, the roll fails (target ${c.target})`, c); continue; }
    check(c.fumble === fumble, `m. ${what}: the system marks ${fumble ? "a Fumble" : "no Fumble"}`, c);
    check(!!c.misfire === misfire, `m. ${what}: the system marks ${misfire ? `a misfire (Damage ${c.misfireDamage}: the units die and the weapon's Damage ${w.damage})` : "no misfire"}`, c);
    if (fumble) check(/fumbled\. Oops!, rolled/.test(r.line ?? ""), `m. ${what}: the line rolls Oops! for the Fumble (Dustin's answer 1: a misfire rolls it too)`, r.line);
    if (!misfire) continue;
    await sleep(1500);
    const s = await snap(G);
    const Q1 = await count(G, w.id);
    check(/misfired \(Core p\. 160\)/.test(r.line ?? ""), `m. ${what}: the line to the DM names the misfire`, r.line);
    check(new RegExp(`${c.misfireDamage} damage to their right arm`).test(r.line ?? ""), `m. ${what}: its ${c.misfireDamage} Damage (the units die and the weapon's Damage) goes to the primary arm`, r.line);
    check(s.wounds < W0, `m. ${what}: the shooter loses Wounds, less Toughness Bonus and that arm's armour`, { before: W0, after: s.wounds });
    check(Q1 === Q0 - 1, `m. ${what}: the weapon is destroyed: one off the sheet (${Q0} carried)`, { before: Q0, after: Q1 });
    check(/destroyed: (one )?off .*'s sheet/.test(r.line ?? ""), `m. ${what}: the line says the weapon is gone`, r.line);
    kit[k] = await give(G, { type: "weapon", name: w.name });   // its stack back to 5 (or a new one)
  }
  await pcMisfire();
}

// m2, m3. a PC's misfire (#119, Dustin's answer 2): the sandbox copy, Fortune 2, a Pistol, at the fight's Bandit beside it
async function pcMisfire() {
  const P = { uuid: setup.pc.uuid }, Bd = { uuid: setup.foe.uuid, id: setup.foe.token, name: setup.foe.name };
  const before = await inPage((u) => { const a = fromUuidSync(u); return { fortune: Number(a.system.status.fortune?.value ?? 0), wounds: window.__ft.W(a),
    adv: Number(a.system.status.advantage?.value ?? 0), items: a.items.map((i) => i.id), fx: a.effects.map((e) => e.id),
    arms: a.itemTypes.weapon.map((w) => ({ id: w.id, equipped: !!w.system?.equipped?.value, offhand: !!w.system?.offhand?.value })) }; }, P.uuid);
  const restore = () => inPage(async ({ u, b }) => {   // the copy as it was: Fortune, Wounds, Advantage, its own weapons in hand
    const a = fromUuidSync(u);
    const added = a.items.map((i) => i.id).filter((id) => !b.items.includes(id));   // only what this part gave it: the Pistol, its shot, a Critical Wound
    if (added.length) await a.deleteEmbeddedDocuments("Item", added);
    const fx = a.effects.filter((e) => e.statuses?.size && !b.fx.includes(e.id)).map((e) => e.id);
    if (fx.length) await a.deleteEmbeddedDocuments("ActiveEffect", fx);
    await a.update({ "system.status.fortune.value": b.fortune, "system.status.wounds.value": b.wounds });
    await a.setAdvantage?.(b.adv);
    for (const x of b.arms) { const w = a.items.get(x.id); if (w && !!w.system?.equipped?.value !== x.equipped) await w.update({ "system.equipped.value": x.equipped }); }
    for (const x of b.arms) { const w = a.items.get(x.id); if (w && !!w.system?.offhand?.value !== x.offhand) await w.update({ "system.offhand.value": x.offhand }); }
    return true;
  }, { u: P.uuid, b: before });
  const shoot = (wid, roll) => inPage(async ({ pc, wid, on, roll }) => {   // the player's own shot, as the gold button rolls it
    const C = game.actors.get(pc.id), w = C.items.get(wid);
    const prep = await MalusFight.prepare(C, w, on, { button: true });
    if (prep.why) return { error: prep.why };
    const t = await C.setupWeapon(w, { skipDialog: true, targets: prep.targets, fields: { modifier: prep.modifier ?? 0, rollMode: "publicroll" } });
    if (!t) return { error: "the system made no test" };
    t.preData.roll = roll;
    t.preData.hitloc = 50;
    await t.roll();
    return { aid: t.message?.id ?? t.context?.messageId };
  }, { pc: setup.pc, wid, on: Bd.name, roll });
  const waiting = async (aid, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { if ((await ev(`MalusFight.ask("misfires")`, 15000)).includes(aid)) return true; await sleep(500); } return false; };
  let gun = null;
  try {
    // the copy's hands free first (WFRP4e refuses a third weapon in hand, PC step 12-20); restore() puts them back
    await inPage(async (u) => { for (const w of fromUuidSync(u).itemTypes.weapon) if (w.system?.equipped?.value) await w.update({ "system.equipped.value": false }); return true; }, P.uuid);
    gun = await give(P, { type: "weapon", name: "Pistol", fresh: true });   // its own, never one the copy carries
    if (gun.error) { fail("m2. set-up: the copy has a Pistol", gun.error); return; }
    await revive(Bd);
    await inPage(async ({ u, wid }) => { const a = fromUuidSync(u); await a.update({ "system.status.fortune.value": 2 });
      await a.items.get(wid).update({ "system.quantity.value": 1 }); }, { u: P.uuid, wid: gun.id });   // one Pistol: the misfire takes it off the sheet
    // m2. the misfire waits for the player's Fortune, and a reroll in time stands in its place
    let t0 = Date.now() - 500;
    const a = await shoot(gun.id, 88);
    if (a?.error || !a?.aid) { fail("m2. the copy's shot was rolled", a); return; }
    const c = await card(a.aid);
    info(`m2. the copy's Pistol on 88: ${c?.roll} against ${c?.target}, ${c?.outcome}${c?.misfire ? `, a misfire (${c.misfireDamage})` : ""}`);
    if (c?.outcome !== "failure" || !c?.misfire) { fail("m2. set-up: the shot fails and misfires", c); return; }
    check(await waiting(a.aid), "m2. a PC's misfire waits for their Fortune (Dustin's answer 2)");
    check(!(await lines(t0)).some((l) => /misfire/i.test(l)), "m2. while it waits the DM is told nothing of it", await lines(t0));
    const W1 = (await snap(P)).wounds;
    t0 = Date.now() - 500;
    const rr = await inPage(async (aid) => {   // the player's Fortune reroll, as the roll's menu spends it (test.useFortune), its die set: 87 fails, no double
      const t = game.messages.get(aid)?.system?.test;
      if (!t) return { error: "no test on the shot's card" };
      const dice = t.rollDices.bind(t);
      t.rollDices = async function () { this.preData.roll = 87; this.preData.hitloc = 50; return dice(); };
      t.useFortune("reroll");   // the system does not wait for its own reroll
      return { ok: true };
    }, a.aid);
    if (rr?.error) { fail("m2. the reroll was rolled", rr); return; }
    const r = await told(null, t0);
    say("m2. the reroll on 87", r);
    await sleep(3000);
    const all = await lines(t0);
    check(!(await ev(`MalusFight.ask("misfires")`, 15000)).includes(a.aid), "m2. the reroll ends the wait");
    check(!all.some((l) => /misfire/i.test(l)), "m2. the rerolled shot's misfire never lands or is told", all);
    check((await snap(P)).wounds === W1, "m2. the copy loses no Wounds", { before: W1, after: (await snap(P)).wounds });
    check(await inPage((u) => Number(fromUuidSync(u).system.status.fortune?.value ?? 0), P.uuid) === 1, "m2. the reroll spent one Fortune (2 -> 1)");
    check(await holds(P, gun.id), "m2. the Pistol stays on the sheet");
    // m3. a misfire whose wait runs out lands (the test ends the wait at once in place of 30 seconds)
    await load(P, gun.id);
    t0 = Date.now() - 500;
    const b = await shoot(gun.id, 88);
    if (b?.error || !b?.aid) { fail("m3. the copy's second shot was rolled", b); return; }
    check(await waiting(b.aid), "m3. the second misfire waits too");
    const W2 = (await snap(P)).wounds;
    check(await ev(`MalusFight.ask("landMisfire", ${JSON.stringify({ id: b.aid })})`, 15000), "m3. its wait ends");
    const r3 = await told(null, t0, { want: /misfired/ });
    say("m3. the misfire that landed", r3);
    await sleep(1500);
    check(/misfired \(Core p\. 160\)/.test(r3.line ?? ""), "m3. the line names the misfire", r3.line);
    check(/fumbled\. Oops!, rolled/.test(r3.line ?? ""), "m3. the misfire rolls Oops! too (Dustin's answer 1)", r3.line);
    check((await snap(P)).wounds < W2, "m3. the copy's primary arm takes the hit", { before: W2, after: (await snap(P)).wounds });
    check(!(await holds(P, gun.id)), "m3. the Pistol is off the copy's sheet");
    check(await inPage((aid) => !!game.messages.get(aid)?.flags?.["malus-narrator"]?.landed, b.aid), "m3. the shot's Fortune entries are closed (its card marked landed)");
  } finally {
    await ev(`MalusFight.ask("dropHolds")`, 15000).catch(() => {});
    await restore();
    await revive(Bd);
  }
}

// ---------- o. off-hand (Core p. 163) ----------
async function offhand() {
  const b = await room("o.", 4, 2); if (!b) return;
  const cs = await castAll("o.", [["Test Fencer", sq(b, 0, 0), 20], ["Test Dummy", sq(b, 1, 0), 40]]); if (!cs) return;
  const [X, D] = cs;
  const hand = (wid, off) => inPage(async ({ u, wid, off }) => { const w = fromUuidSync(u).items.get(wid); await w.update({ "system.offhand.value": off }); await window.__ft.sleep(300); return !!fromUuidSync(u).items.get(wid).system.offhand.value; }, { u: X.uuid, wid, off });
  const dag = await give(X, { type: "weapon", name: "Dagger" });
  if (dag.error) { fail("o. set-up: a Dagger", dag.error); return; }
  await fresh(X);
  await hand(dag.id, false);
  const p = await aim(X, dag.id, D);
  check(await hand(dag.id, true), "o. set-up: the Dagger is in the secondary hand");
  const o = await aim(X, dag.id, D);
  info(`o1. the Dagger at ${D.name}: target ${p.target} (modifier ${p.mod}) in the primary hand, ${o.target} (modifier ${o.mod}) in the secondary`);
  check(p.target - o.target === 20, `o1. from the sheet: the Dagger in the secondary hand is 20 lower (${o.target} against ${p.target})`, { primary: p, offhand: o });

  // o2. a DM line that names the off-hand weapon
  let { at, t0 } = await npcLine(`> Attack: ${X.name} on ${D.name}, Dagger`, [{ roll: 5, hitloc: 50 }, { roll: 94 }]);
  let c = at?.messageId ? await card(at.messageId) : null;
  let r = await told(at?.messageId, t0);
  say("o2", r);
  check(c?.target === o.target, `o2. "> Attack: ${X.name} on ${D.name}, Dagger": the same ${o.target} (the system's -20)`, c);
  check(new RegExp(`\\b5 against ${o.target}\\b`).test(r.line ?? ""), "o2. the line to the DM shows the lower target", r.line);
  await revive(D, 40); await fresh(X);

  // o3. Ambidextrous (Core p. 132): -10 once, nothing twice
  const amb = await give(X, { type: "talent", name: "Ambidextrous" });
  if (amb.error) fail("o3. set-up: the Ambidextrous talent", amb.error);
  else {
    const a1 = await aim(X, dag.id, D);
    check(a1.target === p.target - 10, `o3. Ambidextrous once: -10 (${a1.target} against ${p.target})`, a1);
    await give(X, { type: "talent", name: "Ambidextrous", advances: 2 });
    const a2 = await aim(X, dag.id, D);
    let two = null, a3 = null;
    if (a2.target !== p.target) { two = await give(X, { type: "talent", name: "Ambidextrous", fresh: true }); a3 = two.error ? null : await aim(X, dag.id, D); }
    info(`o3. Ambidextrous taken twice: as one talent at 2 advances ${a2.target}${a3 ? `, as two talents ${a3.target}` : ""} (no penalty is ${p.target})`);
    book(a2.target === p.target || a3?.target === p.target, "o3. Ambidextrous twice: no penalty, on the sheet the way a player takes it twice", { advances2: a2.target, twoItems: a3?.target ?? null, primary: p.target });
    await drop(X, [amb.id, two?.id].filter(Boolean));
  }

  // o4. a Main Gauche (Parry, Defensive) in the secondary hand (Core p. 296; #122). Without Melee (Parry) it is used with
  // Weapon Skill and none of its Qualities (Core p. 294), so the -20 stands on an attack and a parry alike: WFRP4e 10.1.2
  // drops the Qualities itself (run 3's GAP: the Test Fencer had no Melee (Parry)). With Melee (Parry) it parries with no
  // -20 (the system's own) and still attacks at -20 (code's, #122: the system leaves it off). Attack targets are read from
  // rolled cards (code's -20 goes on after the set-up).
  const mg = await give(X, { type: "weapon", name: "Main Gauche", offhand: true });
  if (mg.error) fail("o4. set-up: a Main Gauche", mg.error);
  else {
    const swing = async (label) => {   // the Fencer's attack with it at the Dummy, rolled (95 against the Dummy's 05: a miss)
      await fresh(X);
      const { at: a4, t0: t4 } = await npcLine(`> Attack: ${X.name} on ${D.name}, ${mg.name}`, [{ roll: 95, hitloc: 50 }, { roll: 5 }]);   // the Dummy parries: no harm
      const c4 = a4?.messageId ? await card(a4.messageId) : null;
      await told(a4?.messageId, t4);
      info(`${label}: the card ${c4?.roll} against ${c4?.target}${c4?.mods ? `; modifiers: ${c4.mods}` : ""}`);
      return c4;
    };
    const mgOpt = () => inPage((u) => (MalusFight.defenceOptions(fromUuidSync(u)) ?? []).map((o) => ({ name: o.name, target: o.target })), X.uuid);
    const wsOf = () => inPage((u) => Number(fromUuidSync(u).system.characteristics.ws.value), X.uuid);
    // untrained
    const u1 = await swing("o4. untrained, the secondary hand");
    await hand(mg.id, false);
    const u2 = await swing("o4. untrained, the primary hand");
    check(u1?.target === u2?.target - 20, `o4. no Melee (Parry): the Main Gauche (${mg.group}; qualities: ${mg.qualities || "none read"}) attacks from the secondary hand at -20 (${u1?.target}; ${u2?.target} in the primary)`, { offhand: u1, primary: u2 });
    await hand(mg.id, true);
    const ws = await wsOf();
    let os = await mgOpt();
    check(os.find((o) => o.name === mg.name)?.target === ws - 20, `o4. no Melee (Parry): a parry with it is offered at Weapon Skill -20 (${ws - 20}), Core p. 294`, os);
    // trained
    const pk = await inPage(async ({ u }) => {
      const a = fromUuidSync(u);
      let sk = a.itemTypes.skill.find((i) => i.name === "Melee (Parry)");
      if (!sk) {
        const pack = game.packs.get("wfrp4e-core.items"), idx = await pack.getIndex({ fields: ["type"] });
        const e = idx.find((i) => i.type === "skill" && i.name === "Melee (Parry)") ?? idx.find((i) => i.type === "skill" && /^Melee \(/.test(i.name));
        if (!e) return { error: "no Melee skill in the Core items" };
        const d = (await pack.getDocument(e._id)).toObject(); delete d._id; d.name = "Melee (Parry)";
        [sk] = await a.createEmbeddedDocuments("Item", [d]);
      }
      await sk.update({ "system.advances.value": 30 });
      await window.__ft.sleep(300);
      return { id: sk.id, total: Number(a.items.get(sk.id).system.total.value) };
    }, { u: X.uuid });
    if (pk.error) fail("o4. set-up: Melee (Parry)", pk.error);
    else {
      info(`o4. ${X.name} now has Melee (Parry) at ${pk.total}`);
      // the hand changed before each swing: an update reads the weapon's Qualities afresh (the system keeps them in a cache
      // counted by Qualities and Flaws only, so a skill gained since would not show)
      await hand(mg.id, false);
      const t2 = await swing("o4. Melee (Parry), the primary hand");
      await hand(mg.id, true);
      const t1 = await swing("o4. Melee (Parry), the secondary hand");
      check(t2?.target === pk.total, `o4. Melee (Parry): the Main Gauche attacks from the primary hand at its skill, ${pk.total}`, t2);
      check(t1?.target === t2?.target - 20, `o4. Melee (Parry): its attack from the secondary hand still takes -20 (${t1?.target}; ${t2?.target} in the primary), code's (#122)`, { offhand: t1, primary: t2 });
      check(/Offhand \(Core p\. 162\)/.test(t1?.mods ?? ""), "o4. the card names code's -20 among its modifiers", t1?.mods);
      os = await mgOpt();
      check(os.find((o) => o.name === mg.name)?.target === pk.total, `o4. Melee (Parry): a parry with it is offered with no -20 (${pk.total}), Core p. 296`, os);
      // a real parry: the Dummy attacks, the engine picks the Fencer's best defence (the Main Gauche, highest)
      await fresh(D);
      const { at: a5, t0: t5 } = await npcLine(`> Attack: ${D.name} on ${X.name}`, [{ roll: 50, hitloc: 50 }, { roll: 20 }]);
      const r5 = await told(a5?.messageId, t5);
      say("o4. the parry", r5);
      const pm = (r5.line ?? "").match(new RegExp(`${X.name} defended with ${mg.name}: (\\d+) against (\\d+)`));
      check(!!pm && Number(pm[2]) === pk.total, `o4. ${X.name} parries with the Main Gauche in the secondary hand at ${pk.total}, no -20 (Core p. 296)`, r5.line);
      await revive(X, 20);
      await drop(X, [pk.id]);
    }
    await drop(X, [mg.id]);   // the Dagger stays the one weapon in the secondary hand, for o5's Dual Wielder
  }

  // o5. Dual Wielder (Core p. 136): the system's second strike, the first roll reversed, at the off-hand target and without
  // the Advantage the first strike gave ("no Advantage ... unless both attacks hit", code's, #122). An NPC's line says it
  // may strike again; "> Attack: <NPC> on <token>, second strike" takes it once (#122).
  const dw = await give(X, { type: "talent", name: "Dual Wielder" });
  const hw = await give(X, { type: "weapon", name: "Hand Weapon" });
  if (dw.error || hw.error) { fail("o5. set-up: Dual Wielder and a Hand Weapon", dw.error ?? hw.error); return; }
  await hand(hw.id, false);
  await fresh(X);
  const firstStrike = async (label) => {   // the Hand Weapon hits with 34 (the Dummy's 94 fails)
    const { at: a1, t0: s1 } = await npcLine(`> Attack: ${X.name} on ${D.name}, ${hw.name}`, [{ roll: 34, hitloc: 50 }, { roll: 94 }]);
    const c1 = a1?.messageId ? await card(a1.messageId) : null;
    const r1 = await told(a1?.messageId, s1);
    say(label, r1);
    return { c1, r1, gained: await adv(X) };
  };
  const one = await firstStrike("o5");
  check(!!one.c1?.canDualWield, "o5. Dual Wielder: the system offers the second strike on the card", one.c1);
  check(new RegExp(`Dual Wielder \\(Core p\\. 136\\): ${X.name} may strike again with the ${dag.name}.*reversed, 43`).test(one.r1.line ?? ""),
    "o5. the line to the DM says the NPC may strike again with its off-hand weapon, the roll reversed (43), and how (#122)", one.r1.line);
  info(`o5. ${X.name}'s Advantage after the first strike: ${one.gained}`);
  ({ at, t0 } = await npcLine(`> Attack: ${X.name} on ${D.name}, ${hw.name}, second strike`, []));
  r = await told(at?.messageId, t0);
  check(new RegExp(`the ${hw.name} is not in ${X.name}'s secondary hand: its second strike is with the ${dag.name}`).test(r.line ?? ""),
    "o5. a second strike that names the primary hand's weapon is refused, and names the one it would be", r.line);
  // the DM takes it: the off-hand target less the first strike's Advantage
  const want3 = await aim(X, dag.id, D);
  ({ at, t0 } = await npcLine(`> Attack: ${X.name} on ${D.name}, second strike`, [{ hitloc: 50 }, { roll: 94 }]));
  c = at?.messageId ? await card(at.messageId) : null;
  r = await told(at?.messageId, t0);
  say("o5. the second strike by line", r);
  check(c?.roll === 43 && c?.target === want3.target - 10 * one.gained && c?.item === dag.name,
    `o5. "second strike" (after a refused one): the ${dag.name} rolls 43 (34 reversed) at the off-hand target ${want3.target} less ${10 * one.gained} for the first strike's Advantage`, { card: c, aimed: want3.target, gained: one.gained });
  if (one.gained) check(/Dual Wielder: the first strike's Advantage, only if both hit/.test(c?.mods ?? ""), "o5. the card names the Advantage it leaves out among its modifiers", c?.mods);
  check(/Dual Wielder's second strike \(Core p\. 136\): .*-10 until the start of its next Turn/.test(r.line ?? ""), "o5. its line says the -10 to its defences", r.line);
  check(await inPage((u) => !!fromUuidSync(u)?.hasSystemEffect?.("dualwielder"), X.uuid), `o5. ${X.name} carries the system's Dual Wielder effect (-10 to defences until its next Turn)`);
  ({ at, t0 } = await npcLine(`> Attack: ${X.name} on ${D.name}, second strike`, []));
  r = await told(at?.messageId, t0);
  check(/no first strike that hit this Turn/.test(r.line ?? ""), "o5. a second \"second strike\" is refused: once", r.line);
  ({ at, t0 } = await npcLine(`> Attack: ${D.name} on ${X.name}, second strike`, []));
  r = await told(at?.messageId, t0);
  check(/has no Dual Wielder talent/.test(r.line ?? ""), "o5. an NPC with no Dual Wielder: refused", r.line);
  // a free attack is not its Action ("you may attack with both for your Action"): no second strike after it
  await revive(D, 40); await fresh(X);
  ({ at, t0 } = await npcLine(`> Attack: ${X.name} on ${D.name}, ${hw.name}, free`, [{ roll: 34, hitloc: 50 }]));
  r = await told(at?.messageId, t0);
  say("o5. a free attack", r);
  check(!/may strike again/.test(r.line ?? ""), "o5. a free attack's hit opens no second strike", r.line);
  ({ at, t0 } = await npcLine(`> Attack: ${X.name} on ${D.name}, second strike`, []));
  r = await told(at?.messageId, t0);
  check(/no first strike that hit this Turn/.test(r.line ?? ""), "o5. so \"second strike\" after it is refused", r.line);
  // a PC's player clicks the card's Dual Wield button: the system's own route (setupWeapon with dualWieldOffhand), after a
  // first strike that hit; code leaves the first strike's Advantage out of it the same way
  await revive(D, 40); await fresh(X);
  const two = await firstStrike("o5. the first strike, again");
  const want2 = await aim(X, dag.id, D);
  await force([{ roll: 94 }]);
  t0 = Date.now() - 500;
  const s2 = await inPage(async ({ X, wid, T }) => {
    const a = fromUuidSync(X.uuid), td = window.__ft.hub().tokens.get(T.id);
    const t = await a.setupWeapon(a.items.get(wid), { skipDialog: true, targets: [td.object ?? { actor: td.actor, document: td, id: td.id, name: td.name }],
      fields: { rollMode: "publicroll" }, appendTitle: " (Offhand)", dualWieldOffhand: true, offhandReverse: 43 });
    await t.roll();
    return { aid: t.message?.id ?? t.context?.messageId };
  }, { X, wid: dag.id, T: D });
  c = s2?.aid ? await card(s2.aid) : null;
  r = await told(s2?.aid, t0);
  say("o5. the system's second strike", r);
  check(c?.roll === 43 && c?.target === want2.target - 10 * two.gained,
    `o5. the system's second strike rolls 43 (34 reversed) at the off-hand target ${want2.target} less ${10 * two.gained} for the first strike's Advantage`, { card: c, aimed: want2.target, gained: two.gained });
}

// ---------- t. thrown weapons: Scatter (Core p. 163), Blast (p. 297) ----------
// #120 and #121 (thread "Fix scatter and Blast fight rules"): code scatters a missed throw (its 1d10 and 2d10 set here
// through the force list, rolled in the open on a card), no more than half the distance to the target, and lands a
// Blast on everyone within its yards, the thrower too (SL + Damage on a hit, the weapon's Damage after a scatter; an
// Incendiary's 1+SL Ablaze). The thrower is trained in Ranged (Throwing) and Ranged (Explosives): an untrained user's
// weapon has no Qualities in WFRP4e 10.1.2 (so run 2's Bomb had no Blast).
// Squares are 2 yards: the thrower at column 0, the Post 4 yards off at column 2, Stander 2 yards past it at column 3,
// Stander 2 one square above the Post.
// The skill's every number is given: a skill made with no modifier totals NaN in WFRP4e 10.1.2 (modifier + advances +
// characteristic), and every throw then rolled against no target (PC run 1 of this build, 12-20)
const skill = (X, name) => inPage(async ({ u, name }) => {
  const a = fromUuidSync(u);
  let it = a.items.find((i) => i.type === "skill" && i.name === name);
  if (!it) [it] = await a.createEmbeddedDocuments("Item", [{ name, type: "skill", system: { characteristic: { value: "bs" },
    advanced: { value: "adv" }, grouped: { value: "isSpec" }, advances: { value: 0, costModifier: 0, force: false }, modifier: { value: 0 } } }], { skipSpecialisationChoice: true });
  await window.__ft.sleep(300);
  it = a.items.get(it?.id);
  const total = Number(it?.system?.total?.value);
  return !it ? { error: `no ${name} made` } : !Number.isFinite(total) ? { error: `${name} totals ${it.system?.total?.value}` } : { id: it.id, name: it.name, total };
}, { u: X.uuid, name });
const ablazeOn = (xs) => inPage((us) => us.map((u) => { const c = fromUuidSync(u)?.hasCondition?.("ablaze"); return c ? Number(c.conditionValue ?? 1) || 1 : 0; }), xs.map((x) => x.uuid));
async function thrown() {
  const b = await room("t.", 5, 3); if (!b) return;
  const cs = await castAll("t.", [["Test Thrower", sq(b, 0, 1), 40], ["Test Post", sq(b, 2, 1), 60], ["Test Stander", sq(b, 3, 1), 40], ["Test Stander 2", sq(b, 2, 0), 40]]);
  if (!cs) return;
  const [H, P, S1, S2] = cs;
  info(`t. ${H.name}'s Ballistic Skill set to 40: ${await setChar(H, "bs", 40)}; ${P.name} 4 yards off, ${S1.name} and ${S2.name} 2 yards from it`);
  const trained = {};
  for (const n of ["Ranged (Throwing)", "Ranged (Explosives)"]) {
    const k = await skill(H, n);
    if (k.error) { fail(`t. set-up: ${n}`, k.error); return; }
    trained[n] = k.id;
    info(`t. ${H.name} trained in ${n}: total ${k.total}`);
  }
  const throwAt = async (w, roll, label, more = {}) => {
    await fresh(H);
    const { at, t0 } = await npcLine(`> Attack: ${H.name} on ${P.name}, ${w.name}`, [{ roll, hitloc: 50, ...more }]);
    const c = at?.messageId ? await card(at.messageId) : null;
    const r = await told(at?.messageId && roll < 50 ? at.messageId : null, t0);
    say(label, r);
    if (c) info(`${label}: the card ${c.roll} against ${c.target}, ${c.outcome}${c.scatter ? `, ${c.scatter}` : ""}${c.misfire ? `, ${c.misfire}` : ""}; tables ${c.tables.join(", ") || "none"}${c.other ? `; ${c.other}` : ""}`);
    return { c, r, t0 };
  };
  const names = [P, S1, S2, H].map((x) => x.name).join(", ");

  const axe = await give(H, { type: "weapon", name: "Throwing Axe" });
  if (axe.error) fail("t1. set-up: a Throwing Axe", axe.error);
  else {
    // 1d10 = 2 (straight past the target), 2d10 = 12 yards: capped at half the 4 yards, 2 yards past the Post
    const { c, r, t0 } = await throwAt(axe, 76, "t1. a Throwing Axe misses", { scatter: [2, 12] });
    if (c?.outcome !== "failure") fail("t1. set-up: 76 misses", c);
    else {
      check(!!c.scatter && c.tables.includes("scatter"), "t1. the system marks the missed throw to Scatter (a table on its card)", c);
      const cards = await chatSince(t0, /Scatter/);
      check(cards.some((x) => /Scatter \(Core p\. 163\): Test Thrower's Throwing Axe missed Test Post\. 1d10 = 2: straight past the target.*2d10 = 12 yards/.test(x)),
        "t1. the 1d10 and the 2d10 are rolled where the table sees them (#120: a card of code's own)", cards);
      check(/The Throwing Axe scattered \(Core p\. 163; 1d10 = 2, 2d10 = 12 yards.*\): it landed 2 yards from Test Post, straight past the target, away from the thrower/.test(r.line ?? ""),
        "t1. the line to the DM says where the axe landed", r.line);
      check(/no more than half the 4 yards to Test Post: 2\)/.test(r.line ?? ""), "t2. the half-distance cap: 12 yards rolled, 2 at most (half the 4 yards to the target)", r.line);
      check(!/Blast/.test(r.line ?? ""), "t1. a Throwing Axe has no Blast: nobody else is hit", r.line);
    }
  }
  const jav = await give(H, { type: "weapon", name: "Javelin" });
  if (jav.error) fail("t3. set-up: a Javelin", jav.error);
  else {
    const { c, r } = await throwAt(jav, 5, "t3. a Javelin hits");
    check(c?.outcome === "success" && !c.scatter, "t3. a thrown weapon that hits does not scatter", c);
    check(!/scattered/.test(r?.line ?? ""), "t3. and its line says none", r?.line);
  }
  await revive(P, 60);

  const bomb = await give(H, { type: "weapon", name: "Bomb" });
  if (bomb.error) info(`t4-t6. no Bomb: ${bomb.error}`);
  else {
    info(`t4. the Bomb: group ${bomb.group}, Damage ${bomb.damage}, range ${bomb.range}, qualities ${bomb.qualities || "none read"}`);
    // 1d10 = 7 (back towards the thrower), 2d10 = 3 yards: capped at 2, one square short of the Post, between the two
    let w0 = await woundsOf([P, S1, S2, H]);
    let { c, r, t0 } = await throwAt(bomb, 76, "t4. a Bomb misses", { scatter: [7, 3], blastLoc: 50 });
    await sleep(2000);
    let w1 = await woundsOf([P, S1, S2, H]);
    info(`t4. Wounds of ${names}: ${w0.join(", ")} before, ${w1.join(", ")} after`);
    if (c?.outcome !== "failure") fail("t4. set-up: 76 misses", c);
    else {
      check(/The Bomb scattered \(Core p\. 163; 1d10 = 7, 2d10 = 3 yards, no more than half the 4 yards to Test Post: 2\): it landed 2 yards from Test Post, short of the target, straight back towards the thrower/.test(r.line ?? ""),
        "t4. a missed Bomb scatters (Dustin's answer 2), half the distance at most", r.line);
      check(/Blast 5 \(Core p\. 297\): everyone within 5 yards of where it landed is caught, with no test to avoid it: \d+ damage each \(the weapon's Damage, no SL, after a scatter\)/.test(r.line ?? ""),
        "t4. its Blast goes off where it landed: the weapon's Damage, no SL (Dustin's answer 4)", r.line);
      check(w1.every((x, i) => x < w0[i]), `t4. everyone within 5 yards of where it landed loses Wounds (${names}, the thrower 2 yards off)`, { before: w0, after: w1 });
      check([P, S1, S2, H].every((x) => new RegExp(`${x.name}(?: \\(a PC\\))?, [\\d.]+ yards off: \\d+ damage to the`).test(r.line ?? "")), "t4. the line names each one caught and their harm", r.line);
      const locs = await chatSince(t0, /Blast<\/b>: hit location/);
      check(locs.length === 4, "t4. a hit location rolled in the open for each of the four", locs);
      try {
        const fx = await ev(`MalusEffects.ask("state")`, 20000);
        const boom = (fx?.plays ?? []).filter((p) => (p.at ?? 0) >= t0).flatMap((p) => p.plan ?? []).find((x) => x.part === "explosion");
        info(`t4. the map effect: the explosion at ${JSON.stringify(boom?.at ?? null)} (a spot, {point}, where code landed it)`);
      } catch (e) { info(`t4. the map effect: not read (${e.message})`); }
    }
    for (const x of [P, S1, S2, H]) await revive(x);
    await give(H, { type: "weapon", name: "Bomb" });
    w0 = await woundsOf([P, S1, S2, H]);
    ({ c, r, t0 } = await throwAt(bomb, 5, "t5. a Bomb hits", { blastLoc: 50 }));
    await sleep(2000);
    w1 = await woundsOf([P, S1, S2, H]);
    info(`t5. Wounds of ${names}: ${w0.join(", ")} before, ${w1.join(", ")} after`);
    if (c?.outcome !== "success") fail("t5. set-up: 5 hits", c);
    else {
      info(`t5. the system's card ${/yard Blast/i.test(c.other ?? "") ? "carries" : "does not carry"} the Blast's template button (the thrower is trained now): ${c.other || "nothing"}`);
      check(new RegExp(`Blast 5 \\(Core p\\. 297\\): everyone within 5 yards of ${P.name} is caught, with no test to avoid it: \\d+ damage each \\(the weapon's Damage \\+ ${c.sl} SL\\)`).test(r.line ?? ""),
        "t5. the line names the Blast at the struck target, SL + Damage", r.line);
      check(w1[0] < w0[0], `t5. ${P.name}, struck, takes the attack's own hit`, { before: w0[0], after: w1[0] });
      check(w1[1] < w0[1] && w1[2] < w0[2], `t5. everyone within 5 yards of the struck point takes the Damage (${S1.name} and ${S2.name}, 2 yards off)`, { before: w0, after: w1 });
      check(w1[3] < w0[3], `t5. the thrower too, when within the Blast (${H.name}, 4 yards off)`, { before: w0[3], after: w1[3] });
      const once = (String(r.line ?? "").match(new RegExp(`${P.name}, [\\d.]+ yards off`, "g")) ?? []).length;
      check(once === 0, `t5. ${P.name} is not hit a second time by the Blast`, r.line);
    }
    for (const x of [P, S1, S2, H]) await revive(x);
    await give(H, { type: "weapon", name: "Bomb" });
    const Q0 = await count(H, bomb.id), WH = (await snap(H)).wounds;
    ({ c, r } = await throwAt(bomb, 88, "t6. a Bomb fails on 88", { scatter: [2, 4] }));
    check(c?.outcome === "failure" && !!c.misfire, "t6. an Explosive weapon that fumbles on an even roll: the system marks a misfire", c);
    if (c?.misfire) {   // #119: it blows up in the thrower's hand
      await sleep(1500);
      check(/misfired \(Core p\. 160\)/.test(r?.line ?? ""), "t6. the line names the Bomb's misfire", r?.line);
      check(!/scattered|Blast \d/.test(r?.line ?? ""), "t6. a misfired Bomb does not scatter: it blew up in the hand", r?.line);
      check((await snap(H)).wounds < WH, `t6. ${H.name} takes its Damage on the primary arm`, { before: WH, after: (await snap(H)).wounds });
      const Q1 = await count(H, bomb.id);
      check(Q1 === Q0 - 1, `t6. one Bomb is gone, not two (${Q0} carried: the throw spent the one that blew up)`, { before: Q0, after: Q1 });
    check(/the one thrown, spent by the throw/.test(r?.line ?? ""), "t6. the line says the Bomb that blew up was the one thrown", r?.line);
    }
    await revive(H);
  }
  const inc = await give(H, { type: "weapon", name: "Incendiary" });
  if (inc.error) info(`t7. no Incendiary: ${inc.error}`);
  else {
    info(`t7. the Incendiary: group ${inc.group}, Damage ${inc.damage}, qualities ${inc.qualities || "none read"}`);
    const w0 = await woundsOf([P, S1, S2, H]);
    const { c, r } = await throwAt(inc, 5, "t7. an Incendiary hits", { blastLoc: 50 });
    await sleep(2000);
    const ab = await ablazeOn([P, S1, S2, H]), w1 = await woundsOf([P, S1, S2, H]);
    info(`t7. Ablaze on ${names}: ${ab.join(", ")} (SL ${c?.sl ?? "?"}); Wounds ${w0.join(", ")} before, ${w1.join(", ")} after`);
    if (c?.outcome !== "success") fail("t7. set-up: 5 hits", c);
    else {
      const want = 1 + Math.max(0, c.sl);
      check(ab[1] === want && ab[2] === want, `t7. every one within 4 yards gets 1+SL Ablaze, ${want} (${S1.name} and ${S2.name})`, ab);
      check(ab[3] === want, `t7. the thrower too, 4 yards off (${H.name})`, ab[3]);
      check(ab[0] === want, `t7. ${P.name}, struck, gets the same ${want}, not twice`, ab[0]);
      check(w1[1] === w0[1] && w1[2] === w0[2] && w1[3] === w0[3], "t7. an Incendiary does no damage of its own to those caught (Damage: Special)", { before: w0, after: w1 });
      check(w1[0] === w0[0], `t7. ${P.name}, struck, loses no Wounds either: the hit is its Ablaze alone (Core p. 295; Dustin's answer)`, { before: w0[0], after: w1[0] });
      check(/Hit, [^.]*: the Incendiary does no damage of its own \(Core p\. 295/.test(r?.line ?? ""), "t7. the line says the hit did no damage of its own", r?.line);
      check(new RegExp(`Blast 4 \\(Core p\\. 297\\).*${want} Ablaze each \\(Core p\\. 295, 1\\+SL\\)`).test(r?.line ?? ""), "t7. the line names the Blast and its Ablaze", r?.line);
    }
  }
  for (const x of [P, S1, S2, H]) await revive(x);
  // no Ranged (Explosives): an NPC's Bomb is refused on its line (Core p. 297, #118). With Ranged (Engineering) it is thrown
  // "without penalty": the Bomb keeps its Qualities, so its Blast works (ranged-skill.js). A PC's untrained throw, which
  // the system lets through with no Qualities, is told by blast.test.mjs alone
  if (!bomb.error && trained["Ranged (Explosives)"]) {
    await drop(H, [trained["Ranged (Explosives)"]]);
    await give(H, { type: "weapon", name: "Bomb", untrained: true });
    let w0 = await woundsOf([P, S1, S2, H]);
    const n = await throwAt(bomb, 5, "t8. a Bomb with no skill for it", { blastLoc: 50 });
    const said = (await lines(n.t0)).join(" | ");
    let w1 = await woundsOf([P, S1, S2, H]);
    check(!n.c && /has no Ranged \(Explosives\): a Ranged Test needs the weapon's own Specialisation \(Core p\. 297.*cannot shoot the Bomb\./.test(said),
      "t8. an NPC with no Ranged (Explosives) cannot throw a Bomb (Core p. 297), and the line says why", said.slice(0, 600));
    check(w1.every((x, i) => x === w0[i]), "t8. and nobody is hurt", { before: w0, after: w1 });
    await force([]);
    const eng = await skill(H, "Ranged (Engineering)");
    if (eng.error) fail("t8. set-up: Ranged (Engineering)", eng.error);
    else {
      w0 = await woundsOf([P, S1, S2, H]);
      const { c, r } = await throwAt(bomb, 5, "t8. a Bomb by Ranged (Engineering)", { blastLoc: 50 });
      await sleep(2000);
      w1 = await woundsOf([P, S1, S2, H]);
      if (c?.outcome !== "success") fail("t8. set-up: 5 hits", c);
      else {
        check(/Blast 5 \(Core p\. 297\): everyone within 5 yards of/.test(r?.line ?? ""), "t8. a Bomb thrown by Ranged (Engineering) keeps its Blast (Core p. 297: without penalty)", { line: r?.line, qualities: c.qualities });
        check(w1.every((x, i) => x < w0[i]), `t8. everyone within it is hurt (${names})`, { before: w0, after: w1 });
      }
      await drop(H, [eng.id]);
    }
    for (const x of [P, S1, S2, H]) await revive(x);
  }
}

// ---------- s. Surprise (Core pp. 156-157, 169) ----------
// The +1 Advantage for attacking a Surprised foe (p. 164) is given before the roll, like a charge's: the system counts it
// +10 on the test (autoFillAdvantage). The bases below are aimed at 0 Advantage, so a card on a Surprised foe is the base
// + 10 for that Advantage, + 20 more in melee only (the system's own Surprised Condition, once: #123).
const SURPRISE_ADV = 10;
async function surprise() {
  const b = await room("s.", 6, 3); if (!b) return;
  const cs = await castAll("s.", [["Test Ambusher", sq(b, 0, 0), 20], ["Test Sleeper", sq(b, 1, 0), 60], ["Test Shooter", sq(b, 5, 0), 20]]);
  if (!cs) return;
  const [A, S, Sh] = cs;
  const mw = await give(A, { type: "weapon", name: "Hand Weapon" });   // a Core "Human" fights with its Weapon trait: no item
  const bow = await give(Sh, { type: "weapon", name: "Bow" });
  if (mw.error || bow.error) { fail("s. set-up: the Ambusher's Hand Weapon and the Shooter's bow", { mw: mw.error, bow: bow.error }); return; }
  await unengage();

  // s1. a melee attack on a Surprised foe: +20 once, +1 Advantage, no defence, and Surprise ends
  await fresh(A);
  const base = await aim(A, mw.id, S);
  check(await cond(S, "surprised"), `s1. set-up: ${S.name} is Surprised`);
  let { at, t0 } = await npcLine(`> Attack: ${A.name} on ${S.name}, ${mw.name}`, [{ roll: 15, hitloc: 50 }]);
  let c = at?.messageId ? await card(at.messageId) : null;
  let r = await told(at?.messageId, t0);
  say("s1", r);
  info(`s1. the card: target ${c?.target} (${base.target} at a foe not Surprised), modifier ${c?.mod}; ${c?.mods || "(no modifier list)"}`);
  check(c?.target === base.target + 20 + SURPRISE_ADV, `s1. a melee attack on a Surprised foe: +20, counted once, and +10 for the Advantage (${c?.target} against ${base.target})`, c);
  check(/did not defend \(Surprised\)/.test(r.line ?? ""), "s1. no defence roll", r.line);
  check((await adv(A)) >= 1, `s1. ${A.name} gains +1 Advantage for attacking a Surprised foe`, await adv(A));
  check(!(await has(S, "surprised")), "s1. Surprise ends after the first attack on it", true);

  // s2. a second attack the same Round: no bonus, and the target defends
  await fresh(A);
  ({ at, t0 } = await npcLine(`> Attack: ${A.name} on ${S.name}, ${mw.name}`, [{ roll: 15, hitloc: 50 }, { roll: 94 }]));
  c = at?.messageId ? await card(at.messageId) : null;
  r = await told(at?.messageId, t0);
  say("s2", r);
  check(c?.target === base.target && !/did not defend/.test(r.line ?? ""), `s2. a second attack that Round: no bonus (${c?.target}) and ${S.name} defends`, { card: c, line: r.line });
  await revive(S, 60);

  // s3. a shot at a Surprised foe: no defence, +1 Advantage, and no +20 (melee only, Core p. 169)
  await moveTo(A, b, 0, 2);   // out of the Sleeper's reach: no melee for the shot to go into
  await unengage();
  await fresh(Sh);
  const baseShot = await aim(Sh, bow.id, S);
  await cond(S, "surprised");
  ({ at, t0 } = await npcLine(`> Attack: ${Sh.name} on ${S.name}, ${bow.name}`, [{ roll: 5, hitloc: 50 }]));
  c = at?.messageId ? await card(at.messageId) : null;
  r = await told(at?.messageId, t0);
  say("s3", r);
  info(`s3. the card: target ${c?.target} (${baseShot.target} at a foe not Surprised), modifier ${c?.mod}; ${c?.mods || "(no modifier list)"}`);
  check(c?.target === baseShot.target + SURPRISE_ADV, `s3. a shot at a Surprised foe: no +20, the bonus is for melee only; +10 for the Advantage (${c?.target} against ${baseShot.target})`, c);
  check(/did not defend \(Surprised\)/.test(r.line ?? ""), "s3. no defence roll", r.line);
  check((await adv(Sh)) >= 1, `s3. ${Sh.name} gains +1 Advantage for attacking a Surprised foe`, await adv(Sh));
  check(!(await has(S, "surprised")), "s3. Surprise ends after the shot", true);
  await revive(S, 60);

  // s4. a missed shot, then a missed blow: Surprise ends after the first attempt, hit or miss
  await cond(S, "surprised");
  await fresh(Sh);
  ({ at, t0 } = await npcLine(`> Attack: ${Sh.name} on ${S.name}, ${bow.name}`, [{ roll: 96, hitloc: 50 }]));
  r = await told(null, t0);
  say("s4. a missed shot", r);
  check(!(await has(S, "surprised")), "s4. Surprise ends after a shot that missed", true);
  await moveTo(A, b, 0, 0);
  await cond(S, "surprised");
  await fresh(A);
  ({ at, t0 } = await npcLine(`> Attack: ${A.name} on ${S.name}, ${mw.name}`, [{ roll: 96, hitloc: 50 }]));
  r = await told(at?.messageId, t0);
  say("s4. a missed blow", r);
  check(!(await has(S, "surprised")), "s4. Surprise ends after a blow that missed", true);

  // s5. a Surprised NPC's Turn: no Move, no Action (Core p. 169)
  await cond(S, "surprised");
  const al = await inPage((u) => MalusNPC.allowanceOf(fromUuidSync(u)), S.uuid);
  check(al?.move === "none" && al?.action === false, `s5. a Surprised NPC's Turn: no Move and no Action`, al);

  // s6. Surprise ends at the end of the Round
  if (!ROUNDS) info("s6. skipped: the round end would run in another GM's window");
  else {
    const cid = await fightId();
    await inPage(async ({ cid, S }) => { const c = game.combats.get(cid), hub = window.__ft.hub(); if (!c.combatants.find((k) => k.tokenId === S.id)) await c.createEmbeddedDocuments("Combatant", [{ tokenId: S.id, sceneId: hub.id, actorId: hub.tokens.get(S.id).actorId }]); return true; }, { cid, S });
    check(await has(S, "surprised"), "s6. set-up: the Sleeper is Surprised and on the tracker");
    await inPage(async (cid) => { await game.combats.get(cid).nextRound(); return true; }, cid);
    let gone = false;
    for (let i = 0; i < 20 && !gone; i++) { await sleep(1000); gone = !(await has(S, "surprised")); }
    check(gone, "s6. Surprise ends at the end of the Round", "still Surprised 20 s after the Round ended");
  }
  await revive(S, 60);

  // s8. a creature's attack trait on a Surprised foe: the system's +20 reaches a trait too (code adds none since #123)
  const tr = await inPage((u) => { const t = fromUuidSync(u).items.find((i) => i.type === "trait" && i.system?.rollable?.damage && i.system?.isMelee); return t ? { id: t.id, name: t.name } : null; }, A.uuid);
  if (!tr) info(`s8. skipped: ${A.name} has no melee attack trait`);
  else {
    await moveTo(A, b, 0, 0);
    await fresh(A);
    const baseTr = await aim(A, tr.id, S);
    await cond(S, "surprised");
    ({ at, t0 } = await npcLine(`> Attack: ${A.name} on ${S.name}, ${tr.name}`, [{ roll: 15, hitloc: 50 }]));
    c = at?.messageId ? await card(at.messageId) : null;
    r = await told(at?.messageId, t0);
    say("s8", r);
    info(`s8. the card: ${c?.item} target ${c?.target} (${baseTr.target} at a foe not Surprised); ${c?.mods || "(no modifier list)"}`);
    check(c?.item === tr.name && c?.target === baseTr.target + 20 + SURPRISE_ADV, `s8. a melee trait (${tr.name}) on a Surprised foe: +20 once, and +10 for the Advantage (${c?.target} against ${baseTr.target})`, c);
    await revive(S, 60);
  }

  // s7. a PC's attack from the gold button on a Surprised NPC (the fight's Bandit beside the copy)
  const Bd = { uuid: setup.foe.uuid, id: setup.foe.token, name: setup.foe.name };
  await revive(Bd);
  await fresh({ uuid: setup.pc.uuid });
  const pcBase = await aim({ uuid: setup.pc.uuid }, setup.pc.weapon, Bd);
  await cond(Bd, "surprised");
  await force([]);
  t0 = Date.now() - 500;
  const p = await inPage(async ({ pc, on }) => {
    const C = game.actors.get(pc.id), w = C.items.get(pc.weapon);
    const prep = await MalusFight.prepare(C, w, on, { button: true });
    if (prep.why) return { error: prep.why };
    const t = await C.setupWeapon(w, { skipDialog: true, targets: prep.targets, fields: { modifier: prep.modifier ?? 0, rollMode: "publicroll" } });
    t.preData.roll = 15;
    t.preData.hitloc = 50;
    await t.roll();
    return { aid: t.message?.id ?? t.context?.messageId, prep: prep.modifier ?? 0 };
  }, { pc: setup.pc, on: Bd.name });
  if (p?.error || !p?.aid) { fail("s7. the PC's attack was rolled", p); return; }
  c = await card(p.aid);
  r = await told(p.aid, t0);
  say("s7", r);
  info(`s7. the card: target ${c?.target} (${pcBase.target} at a foe not Surprised; the button's own modifier ${p.prep}); ${c?.mods || "(no modifier list)"}`);
  check(c?.target === pcBase.target + 20 + SURPRISE_ADV, `s7. a PC's attack from the gold button on a Surprised NPC: +20, counted once, and +10 for the Advantage (${c?.target} against ${pcBase.target})`, c);
  check(/did not defend \(Surprised\)/.test(r.line ?? ""), "s7. no defence roll", r.line);
  check((await adv({ uuid: setup.pc.uuid })) >= 1, "s7. the PC gains +1 Advantage", await adv({ uuid: setup.pc.uuid }));
  await revive(Bd);
  await fresh({ uuid: setup.pc.uuid });
}

// ---------- d. Deathblow's rest (Core p. 160; Size p. 341, Swarm p. 342) ----------
const DB = /Deathblow \(Core p\. 160/;
async function deathblows() {
  const b = await room("d.", 8, 6); if (!b) return;
  // the Slayer has room to grow to Large (2 by 2) at (5, 2); the Hulk is cast beside it once it has
  const cs = await castAll("d.", [["Test Deadeye", sq(b, 0, 5), 20], ["Test Prey", sq(b, 0, 0), 3], ["Test Swarm", sq(b, 2, 0), 20], ["Test Bulk", sq(b, 3, 0), 60],
    ["Test Slayer", sq(b, 5, 2), 20], ["Test Prey 2", sq(b, 4, 2), 3]]);
  if (!cs) return;
  const [E, V, Sw, Bk, Sl, V2] = cs;
  const bow = await give(E, { type: "weapon", name: "Bow" });
  if (bow.error) fail("d1. set-up: a bow", bow.error);
  else {
    await fresh(E);
    const { at, t0 } = await npcLine(`> Attack: ${E.name} on ${V.name}, ${bow.name}`, [{ roll: 5, hitloc: 50 }]);
    const r = await told(at?.messageId, t0);
    say("d1", r);
    const v = await snap(V);
    if (!(v.wounds === 0 || v.dead)) fail(`d1. set-up: ${V.name} fell to the arrow`, v);
    else check(r.line && !DB.test(r.line), "d1. a kill by a shot: no Deathblow (melee only)", r.line);
  }
  const sw = await give(Sw, { type: "trait", name: "Swarm" });
  if (sw.error) fail("d2. set-up: the Swarm trait", sw.error);
  else {
    await fresh(Sw);
    const { at, t0 } = await npcLine(`> Attack: ${Sw.name} on ${Bk.name}`, [{ roll: 4, hitloc: 50 }, { roll: 94 }]);
    const r = await told(at?.messageId, t0);
    say("d2", r);
    check(/a Swarm's strike \(p\. 342\)/.test(r.line ?? "") && DB.test(r.line ?? ""), "d2. a Swarm's hit activates the Deathblow without a kill", r.line);
    await revive(Bk, 60);
  }
  // d3. a larger creature (Size, p. 341): the Slayer made Large, a Human cast beside it once it has grown
  const big = await give(Sl, { type: "trait", name: "Size", spec: "Large" });
  if (big.error) fail("d3. set-up: the Size trait", big.error);
  else {
    await sleep(1500);
    const sz = await inPage((a) => { const A = window.__ft.hub().tokens.get(a); return { a: A.actor?.system?.details?.size?.value, n: Number(A.actor?.sizeNum ?? NaN), w: Number(A.width ?? 1) }; }, Sl.id);
    const Hk = await cast("Test Hulk", ...sq(b, 5 + Math.max(1, Math.round(sz.w)), 2), 60);
    if (Hk.error) fail("d3. set-up: the Hulk is cast", Hk.error);
    else {
      const hs = await inPage(({ a, d }) => { const hub = window.__ft.hub(), A = hub.tokens.get(a), D = hub.tokens.get(d);
        return { d: D.actor?.system?.details?.size?.value, n: Number(D.actor?.sizeNum ?? NaN), reach: !!globalThis.MalusNPC?.inReach?.(A, D) }; }, { a: Sl.id, d: Hk.id });
      info(`d3. ${Sl.name} is size ${sz.a} (${sz.n}; token ${sz.w} squares wide), ${Hk.name} ${hs.d} (${hs.n}); in reach ${hs.reach}`);
      await fresh(Sl);
      const { at, t0 } = await npcLine(`> Attack: ${Sl.name} on ${Hk.name}`, [{ roll: 4, hitloc: 50 }, { roll: 94 }]);
      const r = await told(at?.messageId, t0);
      say("d3", r);
      check(/a strike on a smaller foe \(Size, p\. 341\)/.test(r.line ?? "") && DB.test(r.line ?? ""), "d3. a larger creature's hit activates the Deathblow without a kill", r.line);
    }
    await drop(Sl, [big.id]);
    await sleep(1500);
  }
  // d4. a free attack that kills (Dustin 12-19, question 5: it counts)
  const sp = await inPage(({ a, d }) => { const hub = window.__ft.hub(); return !!globalThis.MalusNPC?.inReach?.(hub.tokens.get(a), hub.tokens.get(d)); }, { a: Sl.id, d: V2.id });
  if (!sp) info(`d4. ${V2.name} is not in ${Sl.name}'s reach after the Size trait came off`);
  await fresh(Sl);
  const { at, t0 } = await npcLine(`> Attack: ${Sl.name} on ${V2.name}, free`, [{ roll: 4, hitloc: 50 }]);
  const r = await told(at?.messageId, t0);
  say("d4", r);
  const v2 = await snap(V2);
  if (!(v2.wounds === 0 || v2.dead)) fail(`d4. set-up: ${V2.name} fell to the free attack`, v2);
  else check(DB.test(r.line ?? "") && r.line.includes(`${V2.name} fell to a single blow`), "d4. a free attack that kills in one blow offers the Deathblow", r.line);
}

// ---------- r. Shooting into Melee's rest (Core p. 162) ----------
async function shooting() {
  const b = await room("r.", 8, 6); if (!b) return;
  const cs = await castAll("r.", [["Test Crossbowman", sq(b, 5, 5), 20], ["Test Target", sq(b, 5, 0), 40], ["Test Brawler", sq(b, 6, 0), 40], ["Test Brawler 2", sq(b, 4, 0), 40]]);
  if (!cs) return;
  const [X, T, R, R2] = cs;
  const xb = await give(X, { type: "weapon", name: "Crossbow" });
  if (xb.error) { fail("r. set-up: a Crossbow", xb.error); return; }
  await unengage();
  await noteMelee(T, R); await noteMelee(T, R2);
  const eng = await engagedNames(T);
  check(eng.join() === [R.name, R2.name].sort().join(), `r. set-up: ${T.name} is Engaged with ${R.name} and ${R2.name}`, eng);
  const state = () => inPage(({ u, wid, ammo }) => { const a = fromUuidSync(u), w = a.items.get(wid); return { loaded: !!w?.system?.loaded?.value, amt: Number(w?.system?.loaded?.amt ?? 0), bolts: Number(a.items.get(ammo)?.system?.quantity?.value ?? NaN) }; }, { u: X.uuid, wid: xb.id, ammo: xb.ammo });

  // r1. a Crossbow's stray shot: one bolt for both, unloaded after one shot. Its target from a first shot's card, as
  // test-table-rules.mjs 2b takes it (run 2: the aim's unrolled test showed 50 while the line's shot had 30)
  await fresh(X); await load(X, xb.id);
  const p1 = await npcLine(`> Attack: ${X.name} on ${T.name}, ${xb.name}`, [{ roll: 7, hitloc: 50 }]);
  const pc = p1.at?.messageId ? await card(p1.at.messageId) : null;
  say("r1. the first shot", await told(p1.at?.messageId ?? null, p1.t0));
  if (!pc) { fail("r1. set-up: a first shot to read the target from", p1.at); return; }
  const t20 = pc.target;
  info(`r1. ${X.name}'s Crossbow at ${T.name}, Engaged with two: target ${t20} on the first shot's card, the system's -20 field ${pc.engaged}; ${pc.mods || "(no modifier list)"}`);
  for (const x of [T, R, R2]) await revive(x, 40);
  await noteMelee(T, R); await noteMelee(T, R2);
  await fresh(X); await load(X, xb.id);
  const stray = plain(t20 + 10);
  if (!(stray > t20 && stray <= t20 + 20 && stray < 96)) fail("r1. set-up: a roll that misses only by the -20", { t20, stray });
  else {
    const s0 = await state();
    const { at, t0 } = await npcLine(`> Attack: ${X.name} on ${T.name}, ${xb.name}`, [{ roll: stray, hitloc: 50 }]);
    const r = await told(null, t0, { want: /Shooting into Melee \(Core p\. 162/ });
    say("r1", r);
    const c1 = at?.messageId ? await card(at.messageId) : null;
    await sleep(1500);
    const s1 = await state();
    check(/so it hit one of those Engaged with/.test(r.line ?? ""), `r1. ${stray} against ${t20} missed only by the -20: it hits one of the two`,
      r.line ?? { card: c1, lines: await lines(t0), chat: await chatSince(t0, /Shooting into|stray|Engaged|Crossbow/i) });
    check(s0.bolts - s1.bolts === 1, "r1. one bolt for the shot and its stray hit together", { before: s0, after: s1 });
    check(!s1.loaded, "r1. the Crossbow is unloaded after the one shot (Reload)", s1);
  }
  for (const x of [T, R, R2]) await revive(x, 40);

  // r1b. the one a stray shot hits is Large: its Size is no part of the number the shot was rolled against (the aimed-at
  // one's is), so the hit keeps its SL; +0 SL is only for a hit the Size itself made (Core p. 162; #118's review)
  const lg = stray > t20 && stray < 96 ? await give(R, { type: "trait", name: "Size", spec: "Large" }) : { error: "no roll to stray with" };
  if (lg.error) fail("r1b. set-up: a Large foe in the melee", lg.error);
  else {
    await sleep(1500);
    await unengage(); await noteMelee(T, R);
    await fresh(X); await load(X, xb.id);
    const { t0 } = await npcLine(`> Attack: ${X.name} on ${T.name}, ${xb.name}`, [{ roll: stray, hitloc: 50 }]);
    say("r1b", await told(null, t0, { want: /Shooting into Melee \(Core p\. 162/ }));
    const id = await inPage(({ t0, name }) => game.messages.contents.filter((m) => m.timestamp >= t0 && m.system?.test?.context?.targets?.some((sp) => game.scenes.get(sp.scene)?.tokens?.get(sp.token)?.name === name)).at(-1)?.id ?? null, { t0, name: R.name });
    const c = id ? await card(id) : null;
    info(`r1b. the stray shot's card on ${R.name}: ${JSON.stringify(c)}`);
    check(c?.outcome === "success" && c.roll === stray && c.sl >= 1, `r1b. a stray shot that hits a Large foe keeps its SL (${stray} against ${t20 + 20}: ${c?.sl} SL)`, c);
    check(!!c && !/engaged|Large/i.test(c.mods ?? ""), "r1b. #129: its card lists the first shot's modifiers, with no -20 and no Size of the one it hit", c?.mods);
    await drop(R, [lg.id]);
    await sleep(1500);
  }
  for (const x of [T, R, R2]) await revive(x, 40);

  // r2. 96-00 always misses and never strays: a shot that would pass even with the -20
  await setChar(X, "bs", 120);
  await fresh(X); await load(X, xb.id);
  await noteMelee(T, R); await noteMelee(T, R2);
  const hi = (await aim(X, xb.id, T)).target;
  info(`r2. ${X.name}'s target at ${T.name} with the -20: ${hi}; the system's "96-00 fails" setting: ${here.autoFail}`);
  {
    const w0 = await woundsOf([T, R, R2]);
    const { t0 } = await npcLine(`> Attack: ${X.name} on ${T.name}, ${xb.name}`, [{ roll: 97, hitloc: 50 }]);
    const r = await told(null, t0);
    say("r2", r);
    const all = await lines(t0);
    const w1 = await woundsOf([T, R, R2]);
    check(!all.some((l) => /Shooting into Melee/.test(l)) && w1.join() === w0.join(), "r2. a 97 misses and never strays, though the target was over 97", { lines: all, before: w0, after: w1 });
  }
  await setChar(X, "bs", 30);

  // r3. the melee partners stepped out of reach: no longer Engaged, no -20
  await moveTo(R, b, 7, 2); await moveTo(R2, b, 2, 2);
  await sleep(1000);
  const e3 = await engagedNames(T);
  await load(X, xb.id);   // run 1: an aim with the Crossbow unloaded after r2 timed out
  const a3 = await aim(X, xb.id, T);
  check(!e3.length && !a3.engaged, `r3. ${T.name}'s melee partners out of reach: Engaged with nobody, and a shot at it has no -20`, { engaged: e3, aim: a3 });

  // r4. a melee two Rounds ago, back in reach: no longer Engaged (a melee attack this Round or last)
  await moveTo(R, b, 6, 0); await moveTo(R2, b, 4, 0);
  await unengage();
  await noteMelee(T, R);
  if (!ROUNDS) info("r4. skipped: the round end would run in another GM's window");
  else {
    const cid = await fightId();
    for (let i = 0; i < 2; i++) { await inPage(async (cid) => { await game.combats.get(cid).nextRound(); return true; }, cid); await sleep(4000); }
    const e4 = await engagedNames(T);
    check(!e4.includes(R.name), `r4. a melee two Rounds ago: ${T.name} and ${R.name} are no longer Engaged, though side by side`, e4);
  }
}

// ---------- f. falls in a fight (Core p. 166) ----------
async function falls() {
  const b = await room("f.", 3, 2); if (!b) return;
  const cs = await castAll("f.", [["Test Faller", sq(b, 0, 0), 12]]); if (!cs) return;
  const [L] = cs;
  const cid = await fightId();
  await inPage(async ({ cid, L }) => { const c = game.combats.get(cid), hub = window.__ft.hub(); if (!c.combatants.find((k) => k.tokenId === L.id)) await c.createEmbeddedDocuments("Combatant", [{ tokenId: L.id, sceneId: hub.id, actorId: hub.tokens.get(L.id).actorId }]); return true; }, { cid, L });
  await inPage(async (u) => { await fromUuidSync(u).setAdvantage(2); return true; }, L.uuid);
  const s0 = await snap(L);
  let t0 = Date.now() - 500;
  await ev(`MalusFight.ask("damage", ${JSON.stringify({ line: `> Damage: ${L.name}, fall of 2 yards`, mode: "tutorial" })})`, 60000);
  let r = await told(null, t0, { want: /fall/i });
  say("f1", r);
  await sleep(1500);
  const s1 = await snap(L);
  const lost = s0.wounds - s1.wounds;
  info(`f1. ${L.name}: ${s0.wounds} -> ${s1.wounds} Wounds (Toughness Bonus ${L.tb}), Advantage ${s0.adv} -> ${s1.adv}, Prone ${s1.prone}`);
  check(s1.prone === (lost > L.tb), `f1. a fall mid-fight: Prone exactly when the Wounds lost (${lost}) are more than Toughness Bonus (${L.tb})`, s1);
  if (s1.prone) check(s1.adv === 0, "f1. Prone (a Condition) takes all Advantage (Core p. 164)", s1);
  check(/Round \d+/.test(r.line ?? "") && /Next:/.test(r.line ?? ""), "f1. the fall's line names the Round and whose Turn is next", r.line);
  await revive(L, 6);
  t0 = Date.now() - 500;
  await ev(`MalusFight.ask("damage", ${JSON.stringify({ line: `> Damage: ${L.name}, fall of 10 yards`, mode: "tutorial" })})`, 60000);
  r = await told(null, t0, { want: /fall/i });
  say("f2", r);
  await sleep(2500);
  const s2 = await snap(L);
  check(s2.wounds === 0 && (s2.crits > 0 || /Critical/i.test(r.line ?? "")), `f2. a fall to 0 Wounds: its Critical Wound, at a rolled hit location`, { snap: s2, line: r.line });
}

// ---------- g. Ranged Weapon Groups (Core p. 297, #118) ----------
// A Core "Human" has no Ranged skill. Its Weapon Skill and Ballistic Skill are set apart (25 and 45), so a shot rolled on
// the wrong one shows in its card's target, and one that only says the wrong one in its card's words. Every shot is a set miss (94, no double) at 8 yards (Short Range for each).
async function groups() {
  const b = await room("g.", 6, 2); if (!b) return;
  // a shooter of its own: a part before this one gives its "Test Shooter" a Bow and Ranged (Bow), and a cast reuses a
  // token of the same name (PC run 1 of #118: g1 passed alone and failed in the full run)
  const cs = await castAll("g.", [["Test Marksman", sq(b, 0, 0), 40], ["Test Butt", sq(b, 4, 0), 40]]); if (!cs) return;
  const [X, T] = cs;
  info(`g. ${X.name}'s Weapon Skill ${await setChar(X, "ws", 25)}, Ballistic Skill ${await setChar(X, "bs", 45)}`);
  const shot = async (label, w) => {
    await fresh(X); await load(X, w.id);
    const p = await npcLine(`> Attack: ${X.name} on ${T.name}, ${w.name}`, [{ roll: 94, hitloc: 50 }]);
    const c = p.at?.messageId ? await card(p.at.messageId) : null;
    const r = await told(p.at?.messageId ?? null, p.t0, { ms: 30000 });
    info(`${label}: ${c ? `target ${c.target}, modifier ${c.mod}, "${c.char}"; ${c.mods || "(no modifier list)"}; qualities ${c.qualities.join(", ") || "none"}` : `no shot (${JSON.stringify(p.at)})`}`);
    await force([]);
    return { c, r, p };
  };
  // g1. a Bow with no Ranged (Bow): its line does nothing and says why, by the book, and what it can attack with
  const bow = await give(X, { type: "weapon", name: "Bow", untrained: true });
  if (bow.error) { fail("g. set-up: a Bow", bow.error); return; }
  const g1 = await shot("g1. the Bow with no skill", bow);
  const l1 = (await lines(g1.p.t0)).join(" | ");
  check(!g1.c && /has no Ranged \(Bow\): a Ranged Test needs the weapon's own Specialisation \(Core p\. 297.*cannot shoot the Bow\./.test(l1),
    "g1. an NPC's Bow with no Ranged (Bow) is refused on its line (Core p. 297), with the reason", { at: g1.p.at, lines: l1.slice(0, 600) });
  // g2. with Ranged (Bow) 5: shot on the skill (Ballistic Skill 45 + 5), never on Weapon Skill
  info(`g2. ${JSON.stringify(await giveRangedSkill(X.uuid, "bow", 5))}`);
  const g2 = await shot("g2. the Bow with Ranged (Bow) 5", bow);
  check(!!g2.c && g2.c.target - g2.c.mod === 50, "g2. with Ranged (Bow) 5 the Bow is shot on the skill, 50 before its modifiers (Ballistic Skill 45 + 5, not Weapon Skill 25)", g2.c);
  check((await inPage(() => globalThis.MalusRangedSkill?.wrapped?.() ?? null)) === true, "g. the system's choice of a weapon's skill is wrapped in this window (ranged-skill.js)");
  // g3, g4. a Crossbow with no skill is shot on Ballistic Skill (p. 297), nothing added, and its card says so; it loses its
  // Qualities, which Ranged (Crossbow) gives back (so the two targets are compared before their modifiers)
  const xb = await give(X, { type: "weapon", name: "Crossbow", untrained: true });
  if (xb.error) { fail("g. set-up: a Crossbow", xb.error); return; }
  const g3 = await shot("g3. the Crossbow with no skill", xb);
  info(`g4. ${JSON.stringify(await giveRangedSkill(X.uuid, "crossbow", 0))}`);
  const g4 = await shot("g4. the Crossbow with Ranged (Crossbow) 0", xb);
  check(!!g3.c && !!g4.c && g3.c.target - g3.c.mod === 45 && g4.c.target - g4.c.mod === 45,
    "g3. a Crossbow with no skill is shot on Ballistic Skill 45 before its modifiers, as with Ranged (Crossbow) at 0 advances", { g3: g3.c, g4: g4.c });
  check(g3.c?.char === "45 (Ballistic Skill)", "g3. and its card says Ballistic Skill, not Weapon Skill", g3.c?.char);
  // g5, g6. a Pistol with Ranged (Engineering) 5 (p. 297: Blackpowder without penalty): as with Ranged (Blackpowder) 5
  const pis = await give(X, { type: "weapon", name: "Pistol", untrained: true });
  if (pis.error) { fail("g. set-up: a Pistol", pis.error); return; }
  info(`g5. ${JSON.stringify(await giveRangedSkill(X.uuid, "engineering", 5))}`);
  const g5 = await shot("g5. the Pistol by Ranged (Engineering) 5", pis);
  info(`g6. ${JSON.stringify(await giveRangedSkill(X.uuid, "blackpowder", 5))}`);
  const g6 = await shot("g6. the Pistol by Ranged (Blackpowder) 5", pis);
  check(!!g5.c && !!g6.c && g5.c.target === g6.c.target && g5.c.target - g5.c.mod === 50,
    `g5. a Pistol by Ranged (Engineering) 5 is shot as by Ranged (Blackpowder) 5: ${g5.c?.target} and ${g6.c?.target}, 50 before the modifiers`, { g5: g5.c, g6: g6.c });
  check(!!g5.c?.qualities.length && g5.c.qualities.sort().join() === g6.c?.qualities.sort().join(), "g5. and it keeps the Pistol's Qualities (Core p. 297: without penalty)", { g5: g5.c?.qualities, g6: g6.c?.qualities });
}

// ---------- a. the rules audit's slips (#153 to #158) ----------
async function audit() {
  const b = await room("a.", 12, 2); if (!b) return;
  const cs = await castAll("a.", [["Test Striker", sq(b, 0, 0), 40], ["Test Target", sq(b, 1, 0), 60]]); if (!cs) return;
  const [X, T] = cs;
  const kit = await inPage(() => ({ held: !!game.wfrp4e?.rolls?.TestWFRP?.prototype?.rollDices?.malusLimits, shock: !!game.wfrp4e?.config?.propertyEffects?.blackpowder,
    word: game.i18n.localize("Modifier"), psych: typeof globalThis.MalusPsych?.nerve }));
  check(kit.held, "a0. every roll goes through limits.js in this window", kit);
  check(!kit.shock, "a0. the system's own Blackpowder Shock is off: code gives the Cool Test", kit);
  check(kit.psych === "function", "a0. psych.js takes the nerve tests", kit);
  const mw = await give(X, { type: "weapon", name: "Hand Weapon" });
  if (mw.error) { fail("a. set-up: a Hand Weapon", mw.error); return; }
  await setChar(X, "ws", 60); await unengage(); await fresh(X);
  const blow = async (label, extra = "", dice = [{ roll: 5, hitloc: 50 }, { roll: 94 }]) => {
    await unengage();
    const { at, t0 } = await npcLine(`> Attack: ${X.name} on ${T.name}, ${mw.name}${extra}`, dice);
    const c = at?.messageId ? await card(at.messageId) : null, r = await told(at?.messageId, t0);
    say(label, r);
    info(`${label}: target ${c?.target}, modifier ${c?.mod}; ${c?.mods || "(no modifier list)"}`);
    await revive(T, 60);
    return { c, r };
  };

  // a1. Fatigued and Prone (Core p. 167: "you would suffer a -20 penalty"), on a blow and on a skill's roll
  const base = (await blow("a1. nothing on it")).c?.mod ?? 0;
  for (const k of ["fatigued", "prone"]) check(await cond(X, k), `a1. set-up: ${X.name} is ${k}`);
  await fresh(X);
  const a1 = await blow("a1. Fatigued and Prone");
  check(a1.c?.mod === base - 20, `a1. Fatigued and Prone attack at -20, not -30 (${a1.c?.mod} against ${base})`, a1.c);
  check(/do not stack \(Core p\. 167\) \(\+10/.test(a1.c?.mods ?? ""), "a1. the card's list names the +10 put back", a1.c?.mods);
  check(/do not stack: only the highest penalty counts, \+10 put back/.test(a1.r.line ?? ""), "a1. and so does the line to the DM", a1.r.line);
  await fresh(X);   // (that blow hit: its Advantage would add its +10 to the Dodge, PC run of 2027-01-01)
  const skill = await inPage(async (u) => { const a = fromUuidSync(u), t = await a.setupSkill(game.i18n.localize("NAME.Dodge"), { skipDialog: true, skipTargets: true, fields: { rollMode: "gmroll" } });
    if (!t) return { error: "no test" };
    t.preData.roll = 50; await t.roll();
    return { mod: Number(t.preData.testModifier), say: t.preData.options?.malusLimits?.say ?? null }; }, X.uuid);
  check(skill.mod === -20 && /do not stack/.test(skill.say ?? ""), "a1. a Dodge rolled by itself is at -20 too", skill);
  await revive(X, 40);

  // a2. the limit (Core p. 162), Advantage on top (Dustin, 2026-12-29)
  const low = await blow("a2. -20 and -20", ", -20 darkness, -20 fog");
  check(low.c?.mod === -30, `a2. -40 by the line is held at -30 (${low.c?.mod})`, low.c);
  check(/penalties together are held at -30, \+10 \(Core p\. 162\)/.test(low.r.line ?? ""), "a2. the line says so", low.r.line);
  const two = await blow("a2. a free attack's +20 beside -20 and -20", ", free, -20 darkness, -20 fog"), freeAdv = Number(/Advantage \(\+(\d+)/.exec(two.c?.mods ?? "")?.[1] ?? 0);
  check(two.c?.mod === -10 + freeAdv, `a2. the +20 counts beside penalties held at -30, not inside them (${two.c?.mod}, Advantage +${freeAdv})`, two.c);
  await fresh(X);
  await inPage(async (u) => { await fromUuidSync(u).setAdvantage(2); await window.__ft.sleep(600); return true; }, X.uuid);
  const high = await blow("a2. +40 and +40 with 2 Advantage", ", +40 aiming, +40 from behind");
  const advLine = Number(/Advantage \(\+(\d+)/.exec(high.c?.mods ?? "")?.[1] ?? 0);
  check(advLine > 0 && high.c?.mod === 60 + advLine, `a2. +80 is held at +60 and the Advantage's +${advLine} goes on top (${high.c?.mod})`, high.c);
  await fresh(X);

  // a3. a shot at Point Blank may be opposed, one from farther off not (Core p. 160; Range / 10, p. 297)
  const xb = await give(X, { type: "weapon", name: "Crossbow" });
  if (xb.error) fail("a3. set-up: a Crossbow", xb.error);
  else {
    const shot = async (label, col, item) => {
      await moveTo(T, b, col, 0); await unengage(); await fresh(X); await load(X, item.id);
      const { at, t0 } = await npcLine(`> Attack: ${X.name} on ${T.name}, ${item.name}`, [{ roll: 5, hitloc: 50 }, { roll: 94 }, { roll: 94 }, { roll: 94 }]);
      const r = await told(at?.messageId, t0);
      say(label, r);
      await revive(T, 60);
      return { at, r };
    };
    info(`a3. the Crossbow's Range ${xb.range}`);
    const near = await shot("a3. 4 yards", 2, xb), far = await shot("a3. 22 yards", 11, xb);
    check(new RegExp(`${T.name} defended with`).test(near.r.line ?? ""), "a3. shot at from 4 yards, Point Blank: the target defends", near.r.line);
    check(/did not defend \(no defence against a shot without a shield\)/.test(far.r.line ?? ""), "a3. from 22 yards: no defence", far.r.line);
    check(!/nerve breaks/.test(near.r.line ?? ""), "a3. a crossbow tests nobody's nerve", near.r.line);

    // a4. a blackpowder weapon aimed at somebody: an Average (+20) Cool Test, a fail is Broken (Core p. 297)
    const gun = await give(X, { type: "weapon", name: "Pistol" });
    if (gun.error) fail("a4. set-up: a Pistol", gun.error);
    else {
      await setChar(T, "wp", 5);   // so that a nerve test fails, whatever is rolled above 25
      const t4 = Date.now() - 500, hit = await shot("a4. a Pistol from 8 yards", 4, gun);
      info(`a4. the target's nerve: ${/nerve breaks[^.]*\./.exec(hit.r.line ?? "")?.[0] ?? "held (nothing is said of a passed test)"}`);
      const button = await inPage((aid) => /blackpowder|shock/i.test(document.querySelector(`[data-message-id="${aid}"]`)?.querySelector("button, a.apply-target, .card-buttons")?.parentElement?.textContent ?? ""), hit.at?.messageId ?? "");
      check(!button, "a4. the gun's card has no Blackpowder Shock button", button);
      const asked = await chatSince(t4, /Cool/);
      check(asked.length > 0, "a4. a Cool Test was rolled in the open for the one aimed at", asked);
    }
  }

  // a5. one who flees, hit by the free attack: a Challenging (+0) Cool Test, a fail is Broken and one more a SL below 0 (Core p. 165)
  await moveTo(T, b, 1, 0);
  await setChar(T, "wp", 5);
  const t5 = Date.now() - 500, flee = await blow("a5. a free attack", ", free");
  const cool = await chatSince(t5, /Cool/);
  check(cool.length > 0, "a5. the fleer who was hit tested Cool in the open", { cool, line: flee.r.line });
  info(`a5. ${/nerve breaks[^.]*\./.exec(flee.r.line ?? "")?.[0] ?? "the nerve held"}`);
  await revive(T, 60);
  await deflected();
}

// a6. Critical Deflection on the sandbox copy (Core p. 299): the armour loses its AP before the Wounds are counted. A copy
// with no armour wears a Core Mail Coat (2 AP) for it, and starts at all its Wounds, so that the blow does not floor it
async function deflected() {
  const P = { uuid: setup.pc.uuid, name: setup.pc.token }, Bd = { uuid: setup.foe.uuid, id: setup.foe.token, name: setup.foe.name };
  const first = await inPage((u) => { const a = fromUuidSync(u); return { wounds: window.__ft.W(a), items: a.items.map((i) => i.id),
    bare: !(a.physicalNonDamagedArmourAtLocation?.("body") ?? []).length }; }, P.uuid);
  const coat = first.bare ? await giveIn(P, { type: "armour", name: "Mail Coat", fresh: true }) : null;
  if (coat?.error) { fail("a6. set-up: a Mail Coat for the copy", coat.error); return; }
  await inPage(async ({ u, id }) => { const a = fromUuidSync(u); if (id) await a.items.get(id).update({ "system.equipped.value": true });
    await a.update({ "system.status.wounds.value": Number(a.system.status.wounds.max) }); await window.__ft.sleep(800); return true; }, { u: P.uuid, id: coat?.id ?? null });
  const was = await inPage((u) => { const a = fromUuidSync(u);
    const at = ["head", "lArm", "rArm", "body", "lLeg", "rLeg"].find((k) => (a.physicalNonDamagedArmourAtLocation?.(k) ?? []).length);
    return { at: at ?? null, ap: at ? Number(a.system.status.armour?.[at]?.value ?? 0) : 0, tb: Number(a.system.characteristics.t.bonus), wounds: window.__ft.W(a),
      damage: a.itemTypes.armour.map((i) => ({ id: i.id, was: foundry.utils.deepClone(i._source.system.APdamage ?? null) })) }; }, P.uuid);
  const loc = { head: 5, lArm: 15, rArm: 35, body: 50, lLeg: 85, rLeg: 95 }[was.at];
  try {
    if (!was.at) { fail("a6. set-up: the copy wears armour", { coat, was }); return; }
    await setChar(Bd, "ws", 40); await fresh(Bd);
    check(await cond(P, "surprised"), "a6. set-up: the copy is Surprised, so it does not defend");
    const { at, t0 } = await npcLine(`> Attack: ${Bd.name} on ${P.name}, extra`, [{ roll: 22, hitloc: loc }]);   // (extra: its turn may not have come, #203)
    let h = null;
    for (let i = 0; i < 30 && !(h?.state === "pending" && h.results); i++) { await sleep(500); h = at?.messageId ? await inPage((aid) => window.__ft.handlerFor(aid), at.messageId) : null; }
    if (!(h?.state === "pending" && h.results)) { fail("a6. a Critical Hit on armour waits for the copy's player", { at, h, lines: await lines(t0) }); return; }
    await ev(`MalusFight.choose(${JSON.stringify(h.id)}, "deflect")`);
    const r = await told(null, t0, { want: /Critical Deflection/ });
    say("a6. deflected", r);
    const now = await inPage(({ u, k }) => { const a = fromUuidSync(u); return { wounds: window.__ft.W(a), ap: Number(a.system.status.armour?.[k]?.value ?? 0) }; }, { u: P.uuid, k: was.at });
    info(`a6. ${was.at}: damage ${h.damage}, Toughness Bonus ${was.tb}, AP ${was.ap} then ${now.ap}; Wounds ${was.wounds} then ${now.wounds}`);
    check(now.ap === was.ap - 1, "a6. the armour there lost 1 AP", now);
    check(was.wounds - now.wounds === Math.max(1, h.damage - was.tb - now.ap), "a6. the Wounds are counted against the AP that is left (Core p. 299)", { h, was, now });
  } finally {
    await ev(`MalusFight.ask("dropHolds")`, 15000).catch(() => {});
    await inPage(async ({ u, w, had, list }) => { const a = fromUuidSync(u); for (const x of list) await a.items.get(x.id)?.update({ "system.APdamage": x.was });
      const added = a.items.map((i) => i.id).filter((id) => !had.includes(id));   // only what this part gave it: the coat, a Critical Wound
      if (added.length) await a.deleteEmbeddedDocuments("Item", added);
      await a.update({ "system.status.wounds.value": w }); return true; }, { u: P.uuid, w: first.wounds, had: first.items, list: was.damage });
    await cond(P, "surprised", false);
    await revive(Bd);
  }
}

await quietAll();
try {
  for (const [k, part, name] of [["m", misfires, "misfires"], ["o", offhand, "off-hand"], ["t", thrown, "thrown weapons"], ["s", surprise, "Surprise"],
    ["d", deathblows, "Deathblow"], ["r", shooting, "Shooting into Melee"], ["f", falls, "falls"], ["g", groups, "Ranged Weapon Groups"], ["a", audit, "the rules audit's slips"]]) {
    if (!want(k)) continue;
    console.log(`---------- ${k}. ${name} ----------`);
    try { await part(); } catch (e) { fail(`${k}. the ${name} checks ran to their end`, e?.message ?? String(e)); }
  }
} finally {   // the engine and the round end talk to the DM again, and no set dice are left for a roll in play. The round counter
  // stays held until the reset is done (run 1: released here, the reset's end of the test fight opened one for a Bleeding
  // test NPC and left it on the hub)
  await ev(`(async () => { if (globalThis.MalusRoundEnd) MalusRoundEnd.quiet = false; await MalusFight.ask("quiet", false); await MalusFight.ask("force", []); MalusFight.forceHere([]); return true; })()`, 15000)
    .catch(() => info("WARNING: the engine may still be quiet or hold set dice: reload its window (F5)"));
}

// ---------- back to the start ----------
await backToStart(prevScene, { keep: KEEP });
if (!KEEP) {
  const left = await inPage(() => window.__ft.hub()?.tokens.filter((t) => /^Test /.test(t.name)).map((t) => t.name) ?? []);
  check(!left.length, "the reset took the cast tokens away", left);
  await sleep(3000);
  const opened = await counterId();
  if (opened && opened !== counterAtStart) info(`a round counter this run opened on the hub: ${await endCounter()}`);
  const after = await counterId();
  check(!after || after === counterAtStart, "no round counter this run opened is left on the hub", after);
}
await ev(`(() => { if (globalThis.MalusRounds) MalusRounds.hold = false; return true; })()`, 15000)
  .catch(() => info("WARNING: the round counter may still be held in this window: reload it (F5)"));
const now = await campaign();
const moved = before.filter((x) => { const n = now.find((y) => y.id === x.id); return !n || n.wounds !== x.wounds || n.adv !== x.adv || n.items !== x.items; });
check(!moved.length, "the campaign's PCs are untouched (Wounds, Advantage, items as before)", moved.map((x) => x.name));
console.log(gaps ? `${gaps} gap(s): book rules nothing in the kit does yet (each goes to its own fix issue)` : "no gaps");
finish();
