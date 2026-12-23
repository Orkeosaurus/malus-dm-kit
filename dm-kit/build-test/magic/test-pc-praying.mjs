// Magic and prayers, Build 2 step 2b (issue #93, brief project-files/briefs/magic-and-prayers.md, "How to check it
// worked", step 2b's checks): a player's prayers, Sin and the Wrath of the Gods, dispelling and the same-Lore Advantage,
// for real in Foundry. Run from the clone's top folder with no player in the game, after the push is in, every GM window
// reloaded (reload-gm.mjs) and the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs):
//   node dm-kit/build-test/magic/test-pc-praying.mjs           every check, then the clean-up and the sandbox reset
//   node dm-kit/build-test/magic/test-pc-praying.mjs --keep    the same, without the reset at the end
// Then, beside it: test-pc-casting.mjs (step 2a still holds), test-magic-lines.mjs (Build 1 too) and the "Sandbox check"
// macro (../sandbox/test-check.mjs). Needs what test-pc-casting.mjs needs, and works in the sandbox only, as it does: the
// copy of ../fight-engine's set-up, a "Test Bandit" and a "Test Target"; the copy and the Bandit are given Language
// (Magick), a spell or two and (the copy) Pray and a Blessing. All of it comes off at the end, and the copies' Wounds,
// Fortune, Sin and Advantage go back. No DM turn is spent. The dice are set: malusForce (a player's cast or prayer),
// MalusMagic.forced in the window that rolls (a player's dispel, an NPC's cast and dispel).
//   1. probe: the system's two functions code wraps, in both windows; a prayer's fill; how far and in sight the Target is
//   2. a Blessing at another copy: an extra bought on the card, the gold button, one turn; not prayed again while it lasts
//   3. "> Do: sheet <copy>, sin +2": the sheet, the table, the table state. A granted prayer with a units die of 1: the
//      Wrath at once at +20, Sin 1 after, and an edit of the card takes no more; a refused one rerolled with no Wrath: none
//      rolled, Sin still 2; a refused one taken now
//   4. "> Do: praying <copy>, none": no dialog; -10: in the dialog and in the number rolled against
//   5. a Bandit's cast at the copy: two buttons, nothing lands; Dispel, won: stopped, one turn, no second offer that Round;
//      let it come: it lands; short by a hair with Fortune: 15 seconds, +1 SL stops it; lost (by the system's own Dispel):
//      it goes on with its SL less; the player gone: it goes on after a minute; the table's window reloaded: it still waits
//   6. the copy's cast at the Bandit: its dispel rolled in the open before the spell is used, won and lost, the player's
//      card still showing their roll; "> Do: dispel <Bandit>, off"; an overcast bought after Total Power, and Fortune's +1 SL
//      after one (step 2a's two faults); an overcast given back by a dispel that comes after it
//   7. a second spell of one Lore at one target in a Round: +1 Advantage, in the roll and after, for a PC and an NPC; not
//      the next Round
//   8. nothing reached the campaign's PCs; no DM turn was given
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import { FOE, sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart, freeBlock, reloadClaude, install } from "../fight-engine/fight-lib.mjs";
import { TARGET, j, rx, tens, waitFor, dmState, doLine, ask, askF, askT, lineMark, linesSince, castsSince, statusLine, postedSince, sameBuild,
  inPlayer, openPlayer, closePlayer, warns, gold, pressGold, npcCast, casterOf, rollFor, putTarget, keepOf, putBack, takeOffHub } from "./pc-lib.mjs";

const KEEP = process.argv.includes("--keep");
const PRAYED = "[Magic, from the DM Helper: a player's prayer.", CAST = "[Magic, from the DM Helper: a player's cast.";

// ---------- 0. the table and the build ----------
const { prevScene } = await ready();
const before = await campaign();
const tableIs = await sameBuild();
const dm0 = await dmState();
const owedBefore = (await askT("state")).owed;

const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc, PCT = setup.pc.token;
info(`the caster: ${C.name} (token ${PCT}), played by ${C.player ?? "nobody"}, beside ${FOE} on ${setup.hub}`);

const quietAll = async (on) => {
  await ev(`(() => { if (globalThis.MalusRoundEnd) MalusRoundEnd.quiet = ${on}; if (globalThis.MalusRounds && ${on}) MalusRounds.hold = true; return true; })()`).catch(() => {});
  await askF("quiet", on).catch(() => {});
  await askT("quiet", on).catch(() => {});
};
const statusOf = (id) => inPage(({ id }) => { const s = game.actors.get(id).system.status; return { sin: Number(s.sin?.value ?? 0), advantage: Number(s.advantage?.value ?? 0), wounds: s.wounds.value }; }, { id });
const setStatus = (id, o) => inPage(async ({ id, o }) => { const a = game.actors.get(id), { advantage, ...rest } = o;
  if (Object.keys(rest).length) await a.update(Object.fromEntries(Object.entries(rest).map(([k, v]) => [`system.status.${k}.value`, v === "max" ? a.system.status[k].max : v])));
  if (advantage !== undefined) await a.setAdvantage(advantage); return true; }, { id, o });
const woundsOf = (uuid) => inPage((u) => fromUuidSync(u)?.system?.status?.wounds?.value, uuid);
// a card as every window has it: its result, and whether its roll is hidden from the players
const cardOf = (id) => inPage((id) => { const m = game.messages.get(id), r = m?.system?.test?.result; if (!r) return null;
  const o = r.overcast ?? {};
  return { roll: r.roll, target: r.target, sl: Number(r.SL), outcome: r.castOutcome ?? r.outcome, text: r.description, wrath: r.wrath ?? null, rolled: o.originalSL ?? null, total: o.total ?? null, available: o.available ?? null,
    bought: Object.fromEntries(Object.entries(o.usage ?? {}).filter(([, u]) => u?.count).map(([k, u]) => [k, u.count])), columns: Object.keys(o.usage ?? {}), hidden: /data-hide="true"/.test(m.content ?? "") }; }, id);
// the player buys one step on their own card, as its button does: the first of these columns it has
const buy = (id, columns) => inPlayer(async ({ id, columns }) => { const t = game.messages.get(id)?.system?.test, u = t?.result?.overcast?.usage ?? {}, c = columns.find((x) => u[x]);
  if (!c) return { error: `none of ${columns.join(", ")} on the card` };
  await t._overcast(c); return { column: c }; }, { id, columns });
const castTurns = (lines) => lines.filter((x) => x.startsWith(CAST));

let keepC = null, keepO = null, other = null, tgt = null, combatId = null;
// the second copy hidden again where it stood (backToStart shows it)
async function sendAway() {
  if (!other) return;
  await inPage(async ({ id, was }) => { const t = window.__ft.hub().tokens.get(id); if (!t) return false; await window.__ft.place(t, was.x, was.y); await window.__ft.hub().tokens.get(id).update({ hidden: was.hidden }); return true; }, other).catch(() => {});
  other = null;
}
try {
  await quietAll(true);
  keepC = await keepOf(C.id);
  const old = await ask("dropCasts", { actorId: C.id });
  if (old.length) info(`casts of the copy's still owed from an earlier run, let go: ${old.join(", ")}`);
  tgt = await putTarget();
  await setStatus(C.id, { sin: 0, fortune: 0, advantage: 0, wounds: "max" });

  // ---------- 1. the probe, and what the checks need on the sheets ----------
  const kit = await inPage(async ({ id, foe }) => {
    const A = game.actors.get(id), B = fromUuidSync(foe.uuid);
    const packs = game.packs.filter((p) => p.documentName === "Item" && (p.metadata?.packageName ?? p.metadata?.package) === "wfrp4e-core");
    const all = [];
    for (const p of packs) for (const e of await p.getIndex({ fields: ["type", "system.type.value", "system.cn.value", "system.range.value", "system.target.value", "system.target.aoe", "system.magicMissile.value"] })) all.push({ pack: p.collection, ...e });
    const doc = async (e) => (await game.packs.get(e.pack).getDocument(e._id));
    const give = async (actor, e, patch = {}) => { const d = (await doc(e)).toObject(); delete d._id; foundry.utils.mergeObject(d, patch); const [m] = await actor.createEmbeddedDocuments("Item", [d]); return m; };
    const out = { missing: [] };
    // a Blessing for someone else, its effect with no test or script of its own
    const blessings = all.filter((x) => x.type === "prayer" && (/^blessing/i.test(String(x.system?.type?.value ?? "")) || /^Blessing of /.test(x.name)) && !/^you\b/i.test(String(x.system?.target?.value ?? "")));
    for (const e of blessings.sort((a, b) => a.name.localeCompare(b.name))) {
      const d = await doc(e);
      const fx = [...(d.targetEffects ?? [])];
      if (fx.length !== 1 || fx[0].system?.transferData?.documentType === "Item" || (fx[0].system?.scriptData ?? []).length || (fx[0].system?.transferData?.avoidTest?.value ?? "none") !== "none") continue;
      out.blessing = { id: (await give(A, e)).id, name: e.name, effect: fx[0].name }; break;
    }
    if (!out.blessing) out.missing.push("a Blessing whose effect has no test or script");
    // a Petty magic missile (Casting Number 0, of no Lore), and one made the Lore of Fire's with Casting Number 0
    const missiles = all.filter((x) => x.type === "spell" && x.system?.magicMissile?.value && !x.system?.target?.aoe).sort((a, b) => Number(a.system?.cn?.value ?? 0) - Number(b.system?.cn?.value ?? 0) || a.name.localeCompare(b.name));
    const dart = missiles[0];
    if (dart) { out.dart = { id: (await give(A, dart)).id, name: dart.name, cn: Number(dart.system.cn.value) }; await give(B, dart); } else out.missing.push("a magic missile");
    for (const e of missiles.filter((x) => Number(x.system?.cn?.value) > 0)) {
      if ((await doc(e)).effects?.size) continue;   // one with an effect could still be "in effect" at the second cast
      const patch = { system: { cn: { value: 0 }, memorized: { value: true }, lore: { value: ["fire"] } } };
      out.fire = { id: (await give(A, e, patch)).id, name: e.name, lore: "fire" }; await give(B, e, patch); break;
    }
    if (!out.fire) out.missing.push("a second magic missile with no effect");
    const skill = async (actor, name, base, advances) => {   // the skill trained: its own, or the Core pack's (named for a specialisation)
      let s = actor.itemTypes.skill.find((x) => x.name === name);
      if (!s) { const e = all.find((x) => x.type === "skill" && x.name === name) ?? all.find((x) => x.type === "skill" && base.test(x.name)); if (e) s = await give(actor, e, { name, system: { advances: { value: advances } } }); }
      else if (Number(s.system?.advances?.value ?? 0) < advances) await s.update({ "system.advances.value": advances });
      return Number(actor.itemTypes.skill.find((x) => x.name === name)?.system?.total?.value) || 0;
    };
    const int = (a) => Number(a.system.characteristics.int.value) || 0;   // the copy at 60 or more, the Bandit just under it: room for +5 SL
    out.magick = await skill(A, "Language (Magick)", /^Language/, Math.max(30, 60 - int(A)));
    out.pray = await skill(A, "Pray", /^Pray$/, 30);
    out.foeMagick = await skill(B, "Language (Magick)", /^Language/, Math.max(5, out.magick - 5 - int(B)));
    const t = out.blessing ? await A.setupPrayer(A.items.get(out.blessing.id), { skipDialog: true }) : null;
    out.prayer = t ? { cls: t.constructor?.name, rollClass: t.preData?.rollClass ?? null, target: t.preData?.target ?? null, fill: t.preData?.options?.malusFill ?? null } : null;
    return out;
  }, { id: C.id, foe: setup.foe }, 180000);
  info(`1. probe: ${j(kit)}`);
  check(!kit.missing.length, "1. the Core pack gave the checks what they need", kit.missing);
  if (kit.missing.length) throw new Error(`not in the Core pack: ${kit.missing.join(", ")}`);
  const Tp = Number(kit.prayer?.target);   // what a prayer is rolled against
  check(!!kit.prayer?.fill && Tp > 0, `1. a PC's prayer carries code's fill, its number worked out as the dialog closes (${Tp}; Pray ${kit.pray})`, kit.prayer);
  await openPlayer(C.player);
  const { submit, dialog, cast, fortune } = casterOf(C, () => tgt);
  const wraps = () => { const r = game.wfrp4e?.rolls ?? {}; return { handleDispel: r.SkillTest?.prototype?.handleDispel?.malus ?? typeof r.SkillTest?.prototype?.handleDispel, addSL: r.CastTest?.prototype?.addSL?.malus ?? typeof r.CastTest?.prototype?.addSL }; };
  for (const [who, w] of [["this login", await inPage(wraps)], ["the player's window", await inPlayer(wraps)]]) check(w.handleDispel === true && w.addSL === true, `1. ${who}: the system's own dispel and +1 SL are wrapped (SkillTest.handleDispel, CastTest.addSL)`, w);
  info(`1. from the copy to ${TARGET}: ${j(await inPage(({ a, b }) => { const hub = window.__ft.hub(), s = hub.grid.size, x = hub.tokens.find((t) => t.actorId === a), y = hub.tokens.get(b);
    const at = (t) => ({ x: t.x + (t.width * s) / 2, y: t.y + (t.height * s) / 2 }), p = at(x), q = at(y);
    return { yards: Math.round(Math.hypot(p.x - q.x, p.y - q.y) * hub.grid.distance / s), units: hub.grid.units, seen: globalThis.DMHelperWatch?.clearSight?.(hub, p, q), willpower: game.actors.get(a).system.characteristics.wp.value }; }, { a: C.id, b: tgt.id }))}`);
  // the SL each of the three gets over the plain sum (a Talent's), so that a die can be set for an SL
  const sum = (lines) => { const m = lines.join(" ").match(/: (\d+) against (\d+), ([+-]\d+) SL/); return m ? { roll: +m[1], target: +m[2], sl: +m[3] } : null; };
  const extraOf = (c) => (c ? c.sl - (tens(c.target) - tens(c.roll)) : 0);
  let r = await cast(kit.dart.id, rollFor(0, kit.magick) ?? 25);
  const c1 = await cardOf(r.card?.id), dartBonus = extraOf(c1), Tc = Number(c1?.target ?? kit.magick);   // what the copy's casts are rolled against
  if (r.card?.state === "owed") { await pressGold(`${kit.dart.name}: apply`); await sleep(3000); }
  const first = await npcCast(`> Cast: ${FOE}, ${kit.dart.name} on ${TARGET}`, kit.dart.name, { die: rollFor(0, kit.foeMagick) ?? 15 });
  const n = sum(first.lines), foeBonus = extraOf(n), Tn = Number(n?.target ?? kit.foeMagick);
  info(`1. Language (Magick): the copy ${kit.magick} (casts against ${Tc}, ${dartBonus} SL on top), ${FOE} ${kit.foeMagick} (casts against ${Tn}, ${foeBonus} on top); the copy was ${first.asked ? "" : "not "}asked about the spell on ${TARGET}: ${first.lines.join(" || ")}`);
  const mine = (sl) => rollFor(sl, Tc, dartBonus);   // the copy's casts; and both sides' dispels, a plain skill test
  const theirs = (sl) => rollFor(sl, kit.magick), npcs = (sl) => rollFor(sl, kit.foeMagick);

  // ---------- 2. a Blessing at another copy ----------
  const at2 = await freeBlock(1, 1);
  other = await inPage(async ({ id, blk }) => {   // one the set-up hid (its player is away)
    const hub = window.__ft.hub(), t = hub.tokens.find((x) => x.actorId !== id && x.actor?.type === "character" && x.actor?.getFlag("world", "tutorialCopy"));
    if (!t) return null;
    const was = { x: t.x, y: t.y, hidden: t.hidden };
    if (!blk.error) await window.__ft.place(t, blk.x, blk.y);
    await hub.tokens.get(t.id).update({ hidden: false });
    return { id: t.id, actorId: t.actorId, uuid: t.actor.uuid, name: t.name, was };
  }, { id: C.id, blk: at2 });
  if (other) keepO = await keepOf(other.actorId);
  const on2 = other ?? { ...tgt, name: TARGET };
  if (!other) info(`2. no second sandbox copy on ${setup.hub}: the Blessing goes on ${TARGET}`);
  const effectOn = (uuid) => inPage(({ uuid, name }) => (fromUuidSync(uuid)?.effects ?? []).filter((e) => e.name === name).length, { uuid, name: kit.blessing.effect });
  const clearBlessing = () => inPage(async (name) => { for (const t of window.__ft.hub().tokens) { const ids = [...(t.actor?.effects ?? [])].filter((e) => e.name === name).map((e) => e.id); if (ids.length) await t.actor.deleteEmbeddedDocuments("ActiveEffect", ids); } return true; }, kit.blessing.effect);
  const pray = (die, o = {}) => cast(kit.blessing.id, die, { kind: "pray", ...o });
  r = await pray(rollFor(3, Tp) ?? 23, { target: on2.id });
  let c = await cardOf(r.card?.id);
  info(`2. the dialog ${j(r.dl)}; the card ${j(c)}`);
  const prayBonus = extraOf(c), prays = (sl, units = null) => rollFor(sl, Tp, prayBonus, units);
  check(r.card?.state === "owed" && (r.card?.waits ?? []).includes("overcast") && !r.lines.length, "2. a Blessing with extras to buy waits for the player, and the DM hears nothing yet", r);
  check((await statusLine()).includes(`${PCT}'s ${kit.blessing.name} is granted, not yet applied (waits for its extras)`), "2. the table state says so", await statusLine());
  const got = await buy(r.card?.id, ["duration", "range", "target"]);
  await sleep(1500);
  const after2 = await cardOf(r.card?.id);
  check(!got.error && after2?.available === Number(c?.available) - 1, `2. an extra bought on the card (${got.column ?? got.error}): 1 of ${c?.available} gone, and it still waits`, after2);
  info(`2. pressed: ${await pressGold(`${kit.blessing.name}: apply to ${on2.name}`)}`);
  await waitFor(async () => (await linesSince(r.n0)).length, 15000);
  await sleep(1500);
  let said = await linesSince(r.n0);
  info(`2. ${said.join(" || ")}`);
  check(said.length === 1 && said[0].startsWith(PRAYED) && /The prayer is granted\./.test(said[0]) && /Extras bought by the player: /.test(said[0]) && said[0].includes(`${on2.name}: ${kit.blessing.effect} is on them`), "2. one turn for the DM: granted, the extra, and whom it is on", said);
  check((await effectOn(on2.uuid)) === 1, `2. ${kit.blessing.effect} is on ${on2.name}'s sheet`, await effectOn(on2.uuid));
  await warns();
  r = await pray(prays(1), { target: on2.id, open: true });
  await sleep(1500);
  said = await warns();
  check(!r.dl && said.some((x) => x.startsWith(`${kit.blessing.name} is still in effect on ${on2.name}: it must end before you pray for it again`)), "2. prayed again while it lasts: no dialog, and why", { dl: r.dl, said });
  await clearBlessing();
  await sendAway();

  // ---------- 3. Sin and the Wrath of the Gods ----------
  let t0 = Date.now() - 500;
  said = await doLine(`> Do: sheet ${C.name}, sin +2, PC step oath`);
  await sleep(1000);
  check(/^ok/.test(said) && (await statusOf(C.id)).sin === 2, "3. \"> Do: sheet <copy>, sin +2\": on the sheet", { said, sheet: await statusOf(C.id) });
  check((await postedSince(t0)).some((x) => x.includes(`${PCT}'s Sin goes from 0 to 2: PC step oath.`)), "3. the table sees it, with the reason", await postedSince(t0));
  check((await statusLine()).includes(`${PCT} has 2 Sin`), "3. the table state names it", await statusLine());
  const one = prays(1, 1) ?? prays(0, 1) ?? prays(2, 1);
  r = await pray(one);
  if (r.card?.state === "owed") { await pressGold(`${kit.blessing.name}: apply`); await sleep(4000); r.lines = await linesSince(r.n0); }
  info(`3. a units die of 1 (${one}): ${r.lines.join(" || ")}`);
  check(r.lines.length === 1 && /The prayer is granted\. Wrath of the Gods, rolled in the open: rolled \d+ \+20: /.test(r.lines[0]) && /Sin was 2 at that roll \(the number its text counts by\), 1 now\./.test(r.lines[0]), "3. granted with a units die at or under their Sin: the Wrath rolled at +20, in the one turn", r.lines);
  check(!(await postedSince(r.t0)).some((x) => /is coming for/.test(x)), "3. at once: nothing rerolls a success", await postedSince(r.t0));
  check((await statusOf(C.id)).sin === 1, "3. Sin is 1 after: one point, by code, and none by the system", await statusOf(C.id));
  // an edit, as the card's own does it from a Gamemaster's window: the same card rolled again with its numbers kept
  const n3 = await lineMark();
  await inPage(async (id) => { const t = game.messages.get(id).system.test; t.context.previousResult = foundry.utils.duplicate(t.result); t.context.edited = true; t.preData.roll = t.result.roll; await t.roll(); return true; }, r.card?.id);
  await sleep(3000);
  check((await statusOf(C.id)).sin === 1 && !(await linesSince(n3)).length && !!(await cardOf(r.card?.id))?.wrath, "3. an edit of that card, its Wrath still on it: no more Sin off, no second table, no turn", { sheet: await statusOf(C.id), lines: await linesSince(n3), card: await cardOf(r.card?.id) });
  await clearBlessing();
  const bad = [91, 81, 71].find((x) => x > Tp);
  await doLine(`> Do: sheet ${C.name}, sin 2`);
  await setStatus(C.id, { fortune: 1 });
  r = await pray(bad, { wait: 6000 });
  let held = (await castsSince(r.t0)).at(-1), posted = await postedSince(r.t0);
  check(held?.state === "waiting" && posted.some((x) => /The Wrath of the Gods is coming for .*: they may reroll \(Fortune or a Dark Deal\) within 30 seconds/.test(x)), "3. refused, with a units die of 1: the Wrath waits 30 seconds for a reroll; the table sees one line", { held, posted });
  info(`3. rerolled on ${prays(1, 7) ?? prays(1)}: ${await fortune(held?.id, "reroll", prays(1, 7) ?? prays(1))}`);
  await waitFor(async () => (await castsSince(r.t0)).find((x) => x.id === held?.id)?.state === "rerolled" && (await linesSince(r.n0)).length, 15000);
  await sleep(1500);
  said = await linesSince(r.n0);
  info(`3. ${said.join(" || ")}`);
  check(said.length === 1 && /A reroll: it stands in place of the first roll/.test(said[0]) && !/Wrath/.test(said[0]) && (await statusOf(C.id)).sin === 2, "3. the reroll brings no Wrath: none is rolled and Sin is still 2", { said, sheet: await statusOf(C.id) });
  await clearBlessing();
  r = await pray(bad, { wait: 6000 });
  info(`3. taken now: ${await pressGold("take the Wrath of the Gods now")}`);
  said = await waitFor(async () => { const l = await linesSince(r.n0); return l.length ? l : null; }, 10000) ?? [];
  check(said.length === 1 && /The prayer is refused: nothing happens\. Wrath of the Gods, rolled in the open: rolled \d+ \+20: /.test(said[0]) && (await statusOf(C.id)).sin === 1, "3. not rerolled: the player's \"take it now\" rolls it at +20, and Sin is 1", { said, sheet: await statusOf(C.id) });
  await setStatus(C.id, { sin: 0, fortune: 0 });

  // ---------- 4. standing praying modifiers ----------
  await doLine(`> Do: praying ${PCT}, -10, 6 rounds, PC step`);
  r = await pray(rollFor(1, Tp - 10, prayBonus) ?? 15);
  c = await cardOf(r.card?.id);
  check(/-10 \(PC step\) \(a standing modifier\)/.test(r.dl?.notes ?? "") && c?.target === Tp - 10, `4. a standing -10: in the dialog, and rolled against (${Tp} - 10)`, { dl: r.dl, c });
  if (r.card?.state === "owed") await ask("dropCasts", { actorId: C.id });
  await clearBlessing();
  await doLine(`> Do: praying ${PCT}, off`);
  await doLine(`> Do: praying ${PCT}, none, 2 rounds, PC step gag`);
  await warns();
  r = await pray(prays(1), { open: true });
  await sleep(1500);
  said = await warns();
  check(!r.dl && said.some((x) => /cannot pray now: no praying at all \(PC step gag\)/.test(x)), "4. a standing none: no dialog, and why", { dl: r.dl, said });
  await doLine(`> Do: praying ${PCT}, off`);

  // ---------- 5. an NPC's spell at the copy, in a fight ----------
  combatId = await inPage(async ({ ids }) => {
    const hub = window.__ft.hub(), c = await Combat.create({ scene: hub.id, active: true, flags: { world: { fightTest: true } } });
    await c.createEmbeddedDocuments("Combatant", ids.map((tokenId) => ({ tokenId, sceneId: hub.id, actorId: hub.tokens.get(tokenId).actorId })));
    await c.startCombat();
    return c.id;
  }, { ids: [await inPage(({ id }) => window.__ft.hub().tokens.find((t) => t.actorId === id)?.id, C), setup.foe.token, tgt.id] });
  // the next Round, both healed (no Critical Wound on the way)
  const nextRound = async (o = {}) => {
    await inPage(async (id) => {   // and what a Round's end does itself (Advantage lost to a crowd) waited for
      const c = game.combats.get(id), ended = c.round;
      await c.nextRound();
      await window.__ft.sleep(3000);
      for (let i = 0; i < 30 && globalThis.MalusRoundEnd && !MalusRoundEnd.passes().some((p) => p.combatId === id && p.round === ended && p.done); i++) await window.__ft.sleep(500);
      return true;
    }, combatId);
    await setStatus(C.id, { wounds: "max", fortune: 0, advantage: 0, ...o });
    await inPage(async (u) => { const a = fromUuidSync(u); await a.update({ "system.status.wounds.value": a.system.status.wounds.max }); return true; }, setup.foe.uuid);
  };
  // their Dispel: the gold button, its dialog, the d100 set in their window
  const dispelIt = async (spell, die) => {
    await inPlayer((die) => { MalusMagic.forced = [{ roll: die }]; return true; }, die);
    const how = await pressGold(`Dispel ${spell} (`), dl = await waitFor(dialog, 10000);
    info(`5. ${how}; the dialog: ${dl?.title ?? "none"}; ${await submit()}`);
  };
  const atCopy = `> Cast: ${FOE}, ${kit.dart.name} on ${PCT}`, D = kit.dart.name;
  // what a spell at the copy loses to the copy itself (Magic Resistance takes SL off it), so that a die can be set for an SL
  const probed = sum((await npcCast(atCopy, D, { die: rollFor(2, Tn, foeBonus) })).lines), atMe = (sl) => rollFor(sl, Tn, extraOf(probed));
  info(`5. a spell at the copy gets ${extraOf(probed)} SL over the plain sum (${j(probed)}); the dice for +1, +2 and +3: ${[1, 2, 3].map(atMe).join(", ")}`);
  check(!!probed && [1, 2, 3].every((sl) => atMe(sl) != null), "5. the dice can be set for the SL the checks need", probed);
  await setStatus(C.id, { wounds: "max", fortune: 0, advantage: 0 });
  let w0 = (await statusOf(C.id)).wounds, seen = null;
  let run = await npcCast(atCopy, D, { die: atMe(1), pick: async () => {
    const t = Date.now();
    await sleep(4000);
    seen = { gold: await gold(), wounds: (await statusOf(C.id)).wounds, status: await statusLine(), posted: await postedSince(t - 20000), lines: (await ask("state")).lines.filter((l) => l.at >= t).length };
    await dispelIt(D, theirs(3));
  } });
  info(`5. while it waits: ${j(seen)}`);
  check(run.asked && seen.gold.includes(`Dispel ${D} (Language (Magick) against +1 SL)`) && seen.gold.includes(`${D}: let it come`), "5. a spell at the copy: \"Dispel\" and \"let it come\" on the player's gold buttons", seen?.gold);
  check(seen?.wounds === w0 && !seen?.lines && seen?.status.includes(`${FOE}'s ${D} waits on ${PCT}: dispel it, or let it come`), "5. the spell waits: nothing lands, the DM is told nothing yet, the table state names who", seen);
  check(seen?.posted.some((x) => x.includes(`${FOE} casts ${D}. ${PCT} may dispel it or let it come`)), "5. the table sees one line", seen?.posted);
  info(`5. ${run.lines.join(" || ")}`);
  check(run.lines.length === 1 && /It was cast, and dispelled: nothing happens\./.test(run.lines[0]) && new RegExp(`${rx(PCT)} dispelled it \\(Opposed Language \\(Magick\\) Test: \\d+ against ${kit.magick}, \\+3 SL, against its \\+1 SL\\)`).test(run.lines[0]) && (await statusOf(C.id)).wounds === w0, "5. Dispel, won: one turn, and nothing landed", run.lines);
  const npcCard = (t0) => inPage((t0) => game.messages.contents.filter((m) => m.timestamp >= t0 && m.flags?.["malus-narrator"]?.magicDispel).at(-1)?.id ?? null, t0);
  c = await cardOf(await npcCard(run.t0));
  check(c?.outcome === "failure" && /^Dispelled/.test(c?.text ?? ""), "5. the spell's card says it was dispelled", c);
  run = await npcCast(atCopy, D, { die: atMe(1) });
  check(!run.asked && run.lines.length === 1 && new RegExp(`It is cast\\..*${rx(PCT)}: \\d+ damage`).test(run.lines[0]), "5. a second spell the same Round: no offer, it lands", run);
  await nextRound();
  run = await npcCast(atCopy, D, { die: atMe(1) });
  check(run.asked && run.lines.length === 1 && run.lines[0].includes(`${PCT} let it come (their player's choice).`) && new RegExp(`${rx(PCT)}: \\d+ damage`).test(run.lines[0]) && !(await gold()).some((x) => x.includes(D)), "5. the next Round it is offered again; let it come: it lands, and the buttons are gone", run);
  // one SL short, with Fortune in hand
  if (kit.magick > kit.foeMagick) {
    await nextRound({ fortune: 1 });
    run = await npcCast(atCopy, D, { die: atMe(2), pick: async () => {
      const t = Date.now() - 500;
      await dispelIt(D, theirs(1));
      const waits = await waitFor(async () => (await postedSince(t)).find((x) => x.includes(`${PCT}'s dispel does not stop ${D}: they may spend Fortune on it (a reroll, or +1 SL) within 15 seconds`)), 8000);
      check(!!waits, "5. a dispel one SL short, Fortune in hand: the table is told code waits 15 seconds", await postedSince(t));
      const id = await inPage((t) => game.messages.contents.filter((m) => m.timestamp >= t && m.type === "test" && (m.system.test?.options?.malusDispel ?? m.system.test?.preData?.options?.malusDispel)).at(-1)?.id ?? null, t);
      info(`5. the player's Fortune, +1 SL on their dispel: ${await fortune(id, "addSL")}`);
    } });
    info(`5. ${run.lines.join(" || ")}`);
    check(run.lines.length === 1 && /dispelled: nothing happens\./.test(run.lines[0]) && /\+2 SL, against its \+2 SL\)/.test(run.lines[0]), "5. the +1 SL makes it a tie, and the higher skill wins it: dispelled", run.lines);
  } else info(`5. the copy's Language (Magick) is not above ${FOE}'s: the +1 SL check was skipped`);
  // lost, and by the system's own Dispel (its skill test carries the card's id as context.dispel)
  await nextRound();
  run = await npcCast(atCopy, D, { die: atMe(3), pick: async () => {
    const id = await npcCard(Date.now() - 30000);
    info(`5. the system's own Dispel: ${await inPlayer(async ({ id, actorId, die }) => { const a = game.actors.get(actorId), t = await a.setupSkill(a.itemTypes.skill.find((s) => s.name === "Language (Magick)"), { skipDialog: true, skipTargets: true, dispel: id });
      if (!t) return "no test"; t.preData.roll = die; await t.roll(); return `${t.result.roll} against ${t.result.target}, ${t.result.SL} SL (context.dispel ${t.context?.dispel ? "set" : "not set"})`; }, { id, actorId: C.id, die: theirs(1) })}`);
  } });
  info(`5. ${run.lines.join(" || ")}`);
  check(run.lines.length === 1 && new RegExp(`${rx(PCT)} tried to dispel it \\(.*\\+1 SL, against its \\+3 SL\\): it stands, at \\+2 SL\\..*${rx(PCT)}: \\d+ damage`).test(run.lines[0]), "5. a dispel that loses, made with the system's own Dispel: the spell goes on with its SL less, once", run.lines);
  c = await cardOf(await npcCard(run.t0));
  check(c?.sl === 2 && c?.outcome === "success", "5. the card has that SL (the system did not roll it again)", c);
  // the table's window reloaded while it waits (only when that is this login: Dustin's own window is left alone)
  if (tableIs === "Claude") {
    await nextRound();
    run = await npcCast(atCopy, D, { die: atMe(1), wait: 15000, pick: async () => {
      info(`5. the table's window reloaded while the spell waits: ${await reloadClaude()}`);
      await inPage(install);
      await quietAll(true);
      info(`5. then: ${await pressGold(`${D}: let it come`)}`);
    } }).catch((e) => ({ asked: null, lines: [String(e?.message ?? e)] }));
    said = await waitFor(async () => { const l = (await ask("state")).lines; return l.length ? l.map((x) => x.text) : null; }, 20000) ?? [];
    check(said.length === 1 && said[0].includes(`${PCT} let it come (their player's choice).`) && /: \d+ damage/.test(said[0]), "5. it still waited after the reload, and landed when they let it come", said);
  } else info(`5. the table's window is ${tableIs}'s: reloading it while a dispel waits was not checked`);

  // ---------- 6. the copy's spell at an NPC who may dispel ----------
  const atFoe = (die) => cast(kit.dart.id, die, { target: setup.foe.token });
  await nextRound();
  w0 = await woundsOf(setup.foe.uuid);
  await ask("force", [{ roll: npcs(3) }]);
  r = await atFoe(mine(1));
  info(`6. ${r.lines.join(" || ")}`);
  check(r.card?.state === "told" && r.lines.length === 1 && /It was cast, and dispelled: nothing happens\./.test(r.lines[0]) && new RegExp(`${rx(FOE)} dispelled it \\(Opposed Language \\(Magick\\) Test: \\d+ against ${kit.foeMagick}, `).test(r.lines[0]) && (await woundsOf(setup.foe.uuid)) === w0, `6. ${FOE} dispels the copy's spell by itself, in the open, before anything lands`, r);
  await nextRound();
  await ask("force", [{ roll: npcs(1) }]);
  r = await atFoe(mine(3));
  c = await cardOf(r.card?.id);
  check(r.card?.state === "owed" && c?.sl === 2 && c?.available === 2 - kit.dart.cn && !r.lines.length, "6. a dispel that loses: the player's card has the SL and the spare that are left, and it waits for them", { card: r.card, c });
  check(c?.hidden === false, "6. drawn again by the table's window, the player's card still shows their roll", c);
  await pressGold(`${D}: apply`);
  said = await waitFor(async () => { const l = await linesSince(r.n0); return l.length ? l : null; }, 15000) ?? [];
  check(said.length === 1 && new RegExp(`${rx(FOE)} tried to dispel it .*: it stands, at \\+2 SL\\..*${rx(FOE)}: \\d+ damage`).test(said[0]) && !/The roll changed/.test(said[0]), "6. applied: one turn, with the dispel, and no word of a changed roll", said);
  await nextRound();
  check(new RegExp(`^ok: ${rx(FOE)} dispels nothing by itself now`).test(await doLine(`> Do: dispel ${FOE}, off`)), "6. \"> Do: dispel <Bandit>, off\" is taken");
  r = await atFoe(mine(0));
  if (r.card?.state === "owed") { await pressGold(`${D}: apply`); await sleep(3000); r.lines = await linesSince(r.n0); }
  check(r.lines.length === 1 && /It is cast\./.test(r.lines[0]) && !/dispel/.test(r.lines[0]), "6. then nothing dispels it", r.lines);
  check(/^ok: /.test(await doLine(`> Do: dispel ${FOE}, on`)) && /^refused: .*Rule Zero/.test(await doLine(`> Do: dispel ${PCT}, off`)), "6. \"on\" gives its default back; a PC is refused (Rule Zero)");
  // Total Power, then an overcast bought on the card (step 2a's first fault)
  await nextRound();
  const crit = [11, 22, 33, 44].filter((x) => x <= Tc).at(-1), spare = tens(Tc) - tens(crit) + dartBonus - kit.dart.cn;
  r = await cast(kit.dart.id, crit);
  await waitFor(async () => (await gold()).some((x) => x.includes("Total Power")), 8000);
  info(`6. a Critical Casting on ${crit}: ${await pressGold(`${D}: Total Power`)}`);
  await waitFor(async () => (await cardOf(r.card?.id))?.available === spare + tens(crit), 8000);
  c = await cardOf(r.card?.id);
  check(c?.available === spare + tens(crit), `6. Total Power: ${spare} spare SL and the roll's tens die, ${tens(crit)}`, c);
  const buys = [];
  for (let i = 0; i < 2; i++) { buys.push(await buy(r.card?.id, ["damage", "range"])); await sleep(2500); buys.push((await cardOf(r.card?.id))?.available); }
  check(buys[1] < Number(c?.available) && buys[3] <= buys[1] && !(await linesSince(r.n0)).length, "6. overcasts bought after it: each only takes away, and none is taken for a new roll", { had: c?.available, buys, lines: await linesSince(r.n0) });
  check((await cardOf(r.card?.id))?.hidden === false, "6. the card still shows the player's roll", await cardOf(r.card?.id));
  await pressGold(`${D}: apply`);
  said = await waitFor(async () => { const l = await linesSince(r.n0); return l.length ? l : null; }, 15000) ?? [];
  info(`6. ${said.join(" || ")}`);
  check(castTurns(said).length === 1 && /Total Power .*the player's pick/.test(said[0]) && /Overcast by the player: /.test(said[0]) && !/The roll changed/.test(said[0]), "6. applied: one turn, with the boon and the overcasts", said);
  // Fortune's +1 SL after an overcast (the second)
  await nextRound({ fortune: 1 });
  r = await cast(kit.dart.id, mine(3));
  const b6 = await buy(r.card?.id, ["damage", "range"]);
  await sleep(1500);
  c = await cardOf(r.card?.id);
  info(`6. +3 SL, one overcast (${b6.column ?? b6.error}): ${j(c)}; Fortune: ${await fortune(r.card?.id, "addSL")}`);
  await waitFor(async () => { const x = await cardOf(r.card?.id); return (x?.rolled ?? x?.sl) === 4; }, 10000);
  await sleep(1500);
  c = await cardOf(r.card?.id);
  check((c?.rolled ?? c?.sl) === 4, "6. Fortune's +1 SL counts from the SL as rolled (+3), not from what the overcast left of it", c);
  await pressGold(`${D}: apply`);
  said = await waitFor(async () => { const l = await linesSince(r.n0); return l.length ? l : null; }, 15000) ?? [];
  check(castTurns(said).length === 1 && /, \+4 SL/.test(said[0]), "6. and the DM's one turn has that SL", said);

  // an overcast bought, and then an NPC who may dispel added as they press apply
  await nextRound();
  await ask("force", [{ roll: npcs(1) }]);
  r = await cast(kit.dart.id, mine(3));
  await buy(r.card?.id, ["damage", "range"]);
  await sleep(1500);
  await inPlayer((ids) => { for (const id of ids) canvas.tokens.get(id)?.setTarget(true, { releaseOthers: false }); return true; }, [tgt.id, setup.foe.token]);
  await warns();
  info(`6. pressed with ${FOE} targeted too: ${await pressGold(`${D}: apply`)}`);
  await waitFor(async () => (await cardOf(r.card?.id))?.sl === 2, 10000);
  await sleep(1500);
  c = await cardOf(r.card?.id);
  said = await warns();
  check(c?.sl === 2 && c?.available === 2 - kit.dart.cn && !Object.keys(c?.bought ?? { x: 1 }).length && !(await linesSince(r.n0)).length && said.some((x) => x.startsWith(`${D}: a dispel took SL off it, so what you bought is given back.`)), "6. a dispel first rolled at that click gives the overcast back: the spell waits, and the player is told to buy again", { c, said, lines: await linesSince(r.n0) });
  await pressGold(`${D}: apply`);
  said = await waitFor(async () => { const l = await linesSince(r.n0); return l.length ? l : null; }, 15000) ?? [];
  check(castTurns(said).length === 1 && said[0].includes(`${TARGET}: `) && said[0].includes(`${FOE}: `), "6. pressed again: applied to both, one turn", said);

  // ---------- 7. the same Lore on one target in a Round ----------
  const fire = (die, o = {}) => cast(kit.fire.id, die, o), sameNote = new RegExp(`\\+1 Advantage: ${rx(TARGET)} already had a spell of the same Lore`);
  const land = async (x) => { if (x.card?.state === "owed") { await pressGold(`${kit.fire.name}: apply`); await sleep(3000); x.lines = await linesSince(x.n0); } return x; };
  await nextRound();
  r = await land(await fire(mine(0)));
  check(!sameNote.test(r.dl?.notes ?? "") && r.lines.length === 1 && /It is cast\./.test(r.lines[0]), `7. the first spell of the Lore at ${TARGET} this Round: no Advantage for it`, r);
  await setStatus(C.id, { advantage: 0 });
  r = await land(await fire(rollFor(0, Tc + 10, dartBonus)));
  c = await cardOf(r.card?.id);
  check(sameNote.test(r.dl?.notes ?? "") && c?.target === Tc + 10 && sameNote.test(r.lines[0] ?? ""), `7. the second: +1 Advantage, in the dialog, in the number rolled against (${Tc} + 10) and in the DM's turn`, { dl: r.dl, c, lines: r.lines });
  check((await statusOf(C.id)).advantage === 1, "7. and they have it afterwards", await statusOf(C.id));
  run = await npcCast(`> Cast: ${FOE}, ${kit.fire.name} on ${TARGET}`, kit.fire.name, { die: rollFor(0, Tn + 10, foeBonus) });
  info(`7. ${run.lines.join(" || ")}`);
  check(run.lines.length === 1 && sameNote.test(run.lines[0]) && run.lines[0].includes(` against ${Tn + 10}, `), "7. an NPC's of the same Lore gains it too", run.lines);
  await nextRound();
  r = await land(await fire(mine(0)));
  c = await cardOf(r.card?.id);
  check(!sameNote.test(r.dl?.notes ?? "") && c?.target === Tc, "7. the next Round it is the first again", { dl: r.dl, c });

  // ---------- 5, last: the player gone while it waits ----------
  await nextRound();
  run = await npcCast(atCopy, D, { die: atMe(1), wait: 110000, pick: closePlayer });
  info(`5. ${run.lines.join(" || ")}`);
  check(run.lines.length === 1 && run.lines[0].includes(`${PCT} could have dispelled it, but their player is away.`), "5. the player gone for a minute: the spell goes on without them, and the DM's turn says why", run.lines);

  const dm1 = await dmState();
  check(!dm1.busy && dm1.count === dm0.count, "8. none of this gave the sandbox DM a turn (its lines stayed in the table's window)", { dm0, dm1 });
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e?.message ?? e));
} finally {
  await closePlayer();
  if (combatId) await inPage(async (id) => { await game.combats.get(id)?.delete(); return true; }, combatId).catch(() => {});
  await ask("force", []).catch(() => {});
  await doLine(`> Do: praying ${PCT}, off`).catch(() => {});
  const casts = await ask("dropCasts", { actorId: C.id }).catch(() => []);
  if (casts.length) info(`the copy's casts still owed at the end, let go: ${casts.join(", ")}`);
  const dropped = await inPage(async ({ id }) => (await MalusTests.dropOwed({ actor: game.actors.get(id) })).length, C).catch(() => "?");
  info(`this test's owed entries dropped at the end: ${dropped}`);
  await sendAway();
  for (const k of [keepC, keepO].filter(Boolean)) info(`put back: ${j(await putBack(k))}`);
  if (tgt?.id) info(`${TARGET}'s token taken off the hub: ${await takeOffHub(tgt.id)}`);
  await quietAll(false);
  await backToStart(prevScene, { keep: KEEP });
}

// ---------- 8. nothing reached the campaign ----------
const after = await campaign();
check(j(after) === j(before), "8. the campaign's PCs are as they were (Wounds, Advantage, items)", { before, after });
const owedAfter = (await askT("state").catch(() => ({ owed: null }))).owed;
check(j(owedAfter?.map((e) => e.id)) === j(owedBefore.map((e) => e.id)), "8. the owed list is as it was before the test", owedAfter);
finish();
