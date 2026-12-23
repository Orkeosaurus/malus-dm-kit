// Magic and prayers, Build 1 (issue #93, brief project-files/briefs/magic-and-prayers.md, "How to check it worked",
// PC step checks 1 to 11): an NPC casts, channels and prays by the DM's line, for real in Foundry. Run from the clone's
// top folder with no player in the game, after the push is in, every GM window reloaded (reload-gm.mjs) and the bridge
// restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs: blows.py reads the three lines as a reply's orders):
//   node dm-kit/build-test/magic/test-magic-lines.mjs           every check, then the clean-up and the sandbox reset
//   node dm-kit/build-test/magic/test-magic-lines.mjs --keep    the same, without the reset at the end
// Then, beside it (the brief's check 12 and 13): node dm-kit/build-test/effects/test-magic.mjs (the effects still play)
// and the "Sandbox check" macro (node dm-kit/build-test/sandbox/test-check.mjs).
// Needs what ../fight-engine needs (fight-lib.mjs does the set-up): Foundry up with the Malus world and the test sandbox,
// the hidden Claude login (Edge, CDP 9333), the Scene Maker macro, the DM bridge. In the sandbox only: one sandbox copy
// beside a Core "Human" cast as "Test Bandit" (the caster) and a second Core "Human" cast as "Test Target" (an NPC
// target), each given the Core pack's spells, a prayer, a Mail Shirt and an Arcane Magic talent as a check needs them
// (their tokens' own items: the reset takes the Bandit away, the Target's token is taken off at the end). The copy's
// Wounds and the effects put on it are set back at the end. No DM turn is spent: the table's window keeps its lines
// (MalusFight "quiet": magic answers through it). Every die of a cast is set (MalusMagic "force").
//   1. probe: the cast by code with no dialog and its result fields; the system's magic card (CONFIG.ChatMessage.
//      dataModels.magic); the overcast table and the Winds of Magic settings; the Unarmed item; the spells found
//   2. "> Cast:" a damaging spell at the copy: one answer, the copy's Wounds went down by what it says
//   3. a forced failed double: a Minor Miscast, rolled once, in the answer
//   4. a forced successful double: the Minor Miscast and the boon
//   5. "overcast damage, targets" with spare SL: one step each; with 0 spare: nothing to spend
//   6. after "> Channel:", the cast that uses it: no overcast
//   7. a spell not on the sheet: refused with the sheet's list
//   8. a scripted spell with a resist test: the copy's test is owed (or its player is away), the Target's rolled
//   9. a touch spell in a fight on an unwilling NPC: the fight engine's Opposed Test first, then it lands or not
//  10. "> Pray:" with a forced Wrath and Sin 1: the Wrath rolled with +10, Sin in the answer
//  11. the caster in a Mail Shirt: -N SL for armour named; with Arcane Magic (Metal) not
//  11b. "> Do: influence on": the box ticked, a forced plain failure is a Minor Miscast; "off" clears it
//  14. nothing reached the campaign's PCs; no DM turn was given
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FOE, sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart, reloadClaude, install, freeBlock } from "../fight-engine/fight-lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODDIR = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MODDIR, "magic.js"), "utf8"))?.[1] ?? null;
const KEEP = process.argv.includes("--keep");
const BRIDGE = "http://127.0.0.1:30777";
const TARGET = "Test Target";
const j = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };
const rx = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const dmState = async () => { const s = await (await fetch(`${BRIDGE}/state?mode=tutorial&since=999999`, { cache: "no-store" })).json(); return { busy: !!s.busy, count: s.count }; };

const ask = (run, args) => ev(`MalusMagic.ask(${JSON.stringify(run)}${args !== undefined ? `, ${JSON.stringify(args)}` : ""})`, 120000);
const askF = (run, args) => ev(`MalusFight.ask(${JSON.stringify(run)}${args !== undefined ? `, ${JSON.stringify(args)}` : ""})`, 30000);
// the DM's lines since a mark, the last line's time: the window keeps its last 30, so a count finds nothing new once it is full
const lineMark = async () => Number((await ask("state")).lines.at(-1)?.at ?? 0);
const linesSince = async (mark) => (await ask("state")).lines.filter((l) => l.at > mark).map((l) => l.text);
// one line through the table's window, with the dice set; -> the answer it gave the DM (its last line)
async function line(text, dice = []) {
  const n0 = await lineMark();
  await ask("force", dice.map((roll) => ({ roll })));
  await ask("line", { text, mode: "tutorial" });
  for (let i = 0; i < 60; i++) {
    const said = await linesSince(n0);
    if (said.length) return said.join("\n");
    await sleep(500);
  }
  return "(no answer)";
}
const tens = (n) => Math.floor(Number(n) / 10);
const testOf = (said) => { const m = String(said).match(/: (\d+) against (\d+), ([+-]\d+) SL/); return m ? { roll: +m[1], target: +m[2], sl: +m[3] } : null; };

// ---------- 0. the table and the build ----------
const { prevScene } = await ready();
const before = await campaign();
let here = await ev("globalThis.MalusMagic?.build ?? null");
if (here !== BUILD) {
  info(`this login runs magic ${here ?? "none"}: reloading it`);
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  await inPage(install);
  here = await ev("globalThis.MalusMagic?.build ?? null");
}
check(here === BUILD, `0. this login runs ${BUILD}`, here);
let st0;
try { st0 = await ask("state"); } catch (e) { st0 = { error: e.message }; }
if (st0?.build !== BUILD) { fail(`0. the table's window runs ${BUILD} (reload-gm.mjs after the push)`, st0); finish(); }
info(`0. the table's window is ${st0.user}`);
const dm0 = await dmState();

const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const PC = setup.pc.token, CASTER = FOE;
info(`the caster: ${CASTER} beside ${PC}, on ${setup.hub}`);

let combatOn = false, copyWas = null;
try {
  await askF("quiet", true);
  copyWas = await inPage((pc) => { const C = game.actors.get(pc.id); return { wounds: C.system.status.wounds.value, effects: C.effects.map((e) => e.id), sin: null }; }, setup.pc);
  // the Test Target: a second Core Human on a free square two away from the copy
  const blk = await freeBlock(2, 1);
  const tgt = await inPage(async ({ TARGET, blk }) => {
    const hub = window.__ft.hub();
    let t = hub.tokens.find((x) => x.name === TARGET);
    if (!t) {
      const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Human", as: TARGET, at: "centre", hidden: true, side: "hostile" }] } }));
      for (let i = 0; i < 20 && !(t = hub.tokens.find((x) => x.name === TARGET)); i++) await window.__ft.sleep(250);
      if (!t) return { error: said };
    }
    if (!blk.error) await window.__ft.place(t, blk.x, blk.y);
    await hub.tokens.get(t.id).update({ hidden: false });
    return { id: t.id, uuid: t.actor.uuid };
  }, { TARGET, blk });
  if (tgt.error) throw new Error(`no ${TARGET}: ${tgt.error}`);

  // ---------- 1. the probe: the Core pack's magic in the caster's hands ----------
  const probe = await inPage(async ({ foe, tgt }) => {
    const B = fromUuidSync(foe.uuid), T = fromUuidSync(tgt.uuid);
    const packs = game.packs.filter((p) => p.documentName === "Item" && (p.metadata?.packageName ?? p.metadata?.package) === "wfrp4e-core");
    const all = [];
    for (const p of packs) for (const e of await p.getIndex({ fields: ["type", "system.lore.value", "system.cn.value", "system.range.value", "system.damage.value", "system.magicMissile.value", "system.target.aoe"] })) all.push({ pack: p.collection, ...e });
    const doc = async (e) => (await game.packs.get(e.pack).getDocument(e._id));
    const give = async (actor, e, name = null) => { const d = (await doc(e)).toObject(); delete d._id; if (name) d.name = name; const [m] = await actor.createEmbeddedDocuments("Item", [d]); return m; };
    const spells = all.filter((x) => x.type === "spell" && !x.system?.target?.aoe);
    const byCn = (a, b) => Number(a.system?.cn?.value ?? 0) - Number(b.system?.cn?.value ?? 0) || a.name.localeCompare(b.name);
    const out = { missing: [] };
    const missile = spells.filter((x) => x.system?.magicMissile?.value).sort(byCn);
    const dart = missile[0], bolt = missile.find((x) => Number(x.system?.cn?.value) > 0);
    if (dart) out.dart = { id: (await give(B, dart)).id, name: dart.name, cn: dart.system.cn.value }; else out.missing.push("a magic missile");
    if (bolt && bolt !== dart) out.bolt = { id: (await give(B, bolt)).id, name: bolt.name, cn: bolt.system.cn.value }; else out.missing.push("a magic missile with CN above 0");
    // a scripted spell whose effect asks its target for a custom test (Cool, Endurance, Willpower ...)
    for (const e of spells.filter((x) => !/^touch/i.test(String(x.system?.range?.value ?? ""))).sort(byCn)) {
      const d = await doc(e);
      const fx = [...(d.targetEffects ?? [])].find((f) => f.system?.transferData?.avoidTest?.value === "custom" && f.system?.transferData?.avoidTest?.prevention && f.system?.transferData?.documentType !== "Item");
      if (fx) { out.resist = { id: (await give(B, e)).id, name: e.name, cn: Number(e.system?.cn?.value ?? 0), effect: fx.name, avoid: fx.system.transferData.avoidTest }; break; }
    }
    if (!out.resist) {   // no Core spell outside touch has one (PC step 12-15): a copy of one with a target effect, its test made a Willpower Test
      for (const e of spells.filter((x) => !/^touch/i.test(String(x.system?.range?.value ?? "")) && !x.system?.magicMissile?.value).sort(byCn)) {
        const d = await doc(e);
        // aimed at the actor: one aimed at items is refused by the system when the target has none to work on (PC step 12-15, Rot)
        const fx = [...(d.targetEffects ?? [])].find((f) => f.system?.transferData?.avoidTest && f.system?.transferData?.documentType !== "Item"
          && !(f.system?.scriptData ?? []).length);   // and no script of its own: Twitch's opens a Dexterity Test dialog nobody answers here
        if (!fx) continue;
        const data = d.toObject(); delete data._id;
        const ef = data.effects.find((x) => x._id === fx.id);
        Object.assign(ef.system.transferData.avoidTest, { value: "custom", prevention: true, skill: "", characteristic: "wp", difficulty: "average", opposed: false, reversed: false });
        const [m] = await B.createEmbeddedDocuments("Item", [data]);
        out.resist = { id: m.id, name: m.name, cn: Number(e.system?.cn?.value ?? 0), effect: fx.name, avoid: ef.system.transferData.avoidTest, made: true };
        break;
      }
    }
    if (!out.resist) out.missing.push("a spell whose effect has its own test");
    for (const e of spells.filter((x) => /^touch/i.test(String(x.system?.range?.value ?? ""))).sort(byCn)) {
      out.touch = { id: (await give(B, e)).id, name: e.name, cn: e.system.cn.value }; break;
    }
    if (!out.touch) out.missing.push("a touch spell");
    const pr = all.filter((x) => x.type === "prayer").sort((a, b) => a.name.localeCompare(b.name))[0];
    if (pr) out.prayer = { id: (await give(B, pr)).id, name: pr.name }; else out.missing.push("a prayer");
    const mail = all.find((x) => x.type === "armour" && /^mail shirt$/i.test(x.name)) ?? all.find((x) => x.type === "armour" && /mail/i.test(x.name));
    out.mail = mail ? { pack: mail.pack, id: mail._id, name: mail.name } : null;
    const arcane = all.find((x) => x.type === "talent" && /^arcane magic\b/i.test(x.name));
    out.arcane = arcane ? { pack: arcane.pack, id: arcane._id } : null;
    const cfg = game.wfrp4e?.config ?? {};
    out.model = !!CONFIG.ChatMessage?.dataModels?.magic?.create;
    out.unarmed = !!cfg.systemItems?.unarmed;
    out.wom = { overcast: game.settings.get("wfrp4e", "useWoMOvercast"), influence: game.settings.get("wfrp4e", "useWoMInfluences"),
      channelling: game.settings.get("wfrp4e", "useWoMChannelling") };
    out.table = !!cfg.overCastTable;
    out.armourShape = Object.keys(B.status?.armour ?? {});
    out.targetHas = T.items.size;
    return out;
  }, { foe: setup.foe, tgt }, 180000);
  info(`1. probe: ${j(probe)}`);
  check(!probe.missing.length, "1. the Core pack gave every spell the checks need", probe.missing);
  check(probe.model, "1. the system's magic card can be made by code (CONFIG.ChatMessage.dataModels.magic)", probe.model);
  check(probe.unarmed, "1. the system has an Unarmed item for a touch's Brawling", probe.unarmed);
  check(probe.wom.overcast && probe.wom.influence, "1. Winds of Magic overcasting and Malignant Influences are on in this world", probe.wom);
  check(probe.armourShape.includes("body"), "1. the caster's armour reads by location (actor.status.armour)", probe.armourShape);

  // ---------- 2. a damaging spell at the copy ----------
  if (probe.dart) {
    const w0 = await inPage((pc) => game.actors.get(pc.id).system.status.wounds.value, setup.pc);
    const said = await line(`> Cast: ${CASTER}, ${probe.dart.name} on ${PC}`, [5]);
    info(`2. ${said}`);
    const w1 = await inPage((pc) => game.actors.get(pc.id).system.status.wounds.value, setup.pc);
    const m = said.match(new RegExp(`${rx(PC)}: (\\d+) damage[^:]*: Wounds (\\d+) -> (\\d+)`));
    check(/It is cast\./.test(said), "2. the cast is made by code with no dialog, and said", said);
    check(!!m && Number(m[2]) === w0 && Number(m[3]) === w1, `2. the copy's Wounds went ${w0} -> ${w1}, as the answer says`, said);
    check(said.split("[Magic, from the DM Helper.").length === 2, "2. one answer", said);
    const card = await inPage(() => game.messages.contents.slice(-8).some((m) => m.type === "magic"));
    check(card, "2. the system's magic card is in the chat (\"Use\")", card);
    var T0 = testOf(said);
  }
  // ---------- 3. and 4. doubles ----------
  if (probe.dart) {
    const said3 = await line(`> Cast: ${CASTER}, ${probe.dart.name} on ${TARGET}`, [99]);
    info(`3. ${said3}`);
    check(/The casting failed/.test(said3) && (said3.match(/Miscast, rolled in the open/g) ?? []).length === 1, "3. a failed double: a miscast rolled once, in the open", said3);
    const said4 = await line(`> Cast: ${CASTER}, ${probe.dart.name} on ${TARGET}`, [11]);
    info(`4. ${said4}`);
    check(/It is cast\./.test(said4) && /Minor Miscast, rolled in the open/.test(said4) && /A Critical Casting: /.test(said4), "4. a successful double: the Minor Miscast and the boon", said4);
  }
  // ---------- 5. overcast ----------
  if (probe.dart && T0) {
    const said = await line(`> Cast: ${CASTER}, ${probe.dart.name} on ${TARGET}, overcast damage, targets`, [Math.max(1, (tens(T0.target) - 3) * 10 + 1)]);
    info(`5. ${said}`);
    const m = said.match(/bought from (\d+) spare SL/);
    check(!!m && (Number(m[1]) < 2 || /damage \(1 SL\) and targets \(1 SL\)|damage \(1 SL\)/.test(said)), "5. spare SL spent on the named columns, one step each, in order", said);
    const zero = await line(`> Cast: ${CASTER}, ${probe.dart.name} on ${TARGET}, overcast damage`, [Math.min(T0.target, tens(T0.target) * 10 + 1)]);
    info(`5. ${zero}`);
    check(/Overcast: nothing spare to spend\.|bought from 0 spare/.test(zero) || /SL spare/.test(zero), "5. with no spare SL nothing is spent", zero);
  }
  // ---------- 6. channel, then no overcast ----------
  if (probe.bolt) {
    const ch = await line(`> Channel: ${CASTER}, ${probe.bolt.name}`, [5]);
    info(`6. ${ch}`);
    check(/channelled for .*Power held: \d+ of \d+ SL/.test(ch), "6. the channel says the power held", ch);
    const c = await line(`> Cast: ${CASTER}, ${probe.bolt.name} on ${TARGET}, overcast damage`, [5]);
    info(`6. ${c}`);
    check(/No overcast: channelled power cannot overcast/.test(c) || /casting failed/.test(c), "6. after a channel no overcast is spent", c);
  }
  // ---------- 7. not on the sheet ----------
  {
    const said = await line(`> Cast: ${CASTER}, Zz No Such Spell on ${PC}`);
    check(/has no spell "Zz No Such Spell" on the sheet \(has: /.test(said), "7. a spell not on the sheet is refused with the sheet's list", said);
  }
  // ---------- 8. an effect's own test ----------
  if (probe.resist) {
    const said = await line(`> Cast: ${CASTER}, ${probe.resist.name} on ${PC} and ${TARGET}${probe.resist.cn ? `, +${probe.resist.cn} SL so the cast is sure (the check is the effect's test)` : ""}`, [5]);   // Starcrossed is CN 7 (PC step 12-15)
    info(`8. ${said}`);
    check(new RegExp(`${rx(PC)}: ${rx(probe.resist.effect)} (?:waits on their|not applied: their player is away)`).test(said), "8. the copy's test is owed in its player's window (or its player is away)", said);
    check(new RegExp(`${rx(TARGET)}: (?:resisted|did not resist) ${rx(probe.resist.effect)} \\(\\d+ against \\d+`).test(said), "8. the Target's test is rolled in the open", said);
    await ev(`MalusTests.ask("state").then((s) => s.owed.filter((e) => e.asker === "spell-resist").length)`).then((n) => info(`8. owed spell tests now: ${n}`)).catch(() => {});
  }
  // ---------- 9. a touch in a fight ----------
  if (probe.touch) {
    await inPage(async ({ foe, tgt }) => {
      const hub = window.__ft.hub(), a = hub.tokens.find((t) => t.actor?.uuid === foe.uuid), b = hub.tokens.get(tgt.id);
      // the Target beside the caster, so the touch is in reach
      const s = hub.grid?.size ?? 100;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const x = a.x + dx * s, y = a.y + dy * s;
        if (hub.tokens.some((o) => o.id !== b.id && o.x === x && o.y === y)) continue;
        await window.__ft.place(b, x, y); break;
      }
      const c = await Combat.create({ scene: hub.id, active: true, flags: { world: { fightTest: true } } });
      await c.createEmbeddedDocuments("Combatant", [{ tokenId: a.id, sceneId: hub.id, actorId: a.actorId }, { tokenId: b.id, sceneId: hub.id, actorId: b.actorId }]);
      await c.rollAll(); await c.startCombat();
      return true;
    }, { foe: setup.foe, tgt });
    combatOn = true;
    const n0 = await lineMark();
    await askF("force", [{ roll: 5 }]);   // the caster's Brawling
    const said = await line(`> Cast: ${CASTER}, ${probe.touch.name} on ${TARGET}, unwilling`, [5]);
    info(`9. ${said}`);
    const all = (await linesSince(n0)).join("\n");
    check(new RegExp(`${rx(TARGET)}: the touch (?:landed|missed) \\(Brawling`).test(all), "9. the touch went through the fight engine's Opposed Test first", all);
  }
  // ---------- 10. a prayer's Wrath ----------
  if (probe.prayer) {
    await inPage((foe) => fromUuidSync(foe.uuid).update({ "system.status.sin.value": 1 }), setup.foe);
    const said = await line(`> Pray: ${CASTER}, ${probe.prayer.name} on ${TARGET}`, [91]);
    info(`10. ${said}`);
    check(/The prayer is refused/.test(said) && /Wrath of the Gods, rolled in the open: rolled \d+ \+10/.test(said), "10. a forced Wrath with Sin 1 is rolled with +10", said);
    check(/Sin is \d+ now\./.test(said), "10. the answer names the Sin as the sheet has it", said);
  }
  // ---------- 11. armour, Metal, influence ----------
  if (probe.dart && probe.mail) {
    await inPage(async ({ foe, mail }) => {
      const B = fromUuidSync(foe.uuid), d = (await game.packs.get(mail.pack).getDocument(mail.id)).toObject();
      delete d._id; d.system.worn = { value: true }; if (d.system.equipped) d.system.equipped.value = true;
      await B.createEmbeddedDocuments("Item", [d]);
      return true;
    }, { foe: setup.foe, mail: probe.mail });
    const said = await line(`> Cast: ${CASTER}, ${probe.dart.name} on ${TARGET}`, [5]);
    info(`11. ${said}`);
    check(/-\d+ SL for armour \(\d+ Armour Points? on the /.test(said), "11. a caster in mail: -1 SL a point on the most armoured location, named", said);
    if (probe.arcane) {
      await inPage(async ({ foe, arcane }) => {
        const B = fromUuidSync(foe.uuid), d = (await game.packs.get(arcane.pack).getDocument(arcane.id)).toObject();
        delete d._id; d.name = "Arcane Magic (Metal)"; await B.createEmbeddedDocuments("Item", [d]); return true;
      }, { foe: setup.foe, arcane: probe.arcane });
      const m = await line(`> Cast: ${CASTER}, ${probe.dart.name} on ${TARGET}`, [5]);
      info(`11. ${m}`);
      check(!/-\d+ SL for armour/.test(m) || /metal armour does not count/.test(m), "11. with Arcane Magic (Metal) the metal armour does not count", m);
    }
  }
  {
    const on = String(await ask("influence", { on: true, why: "a test shard" }));
    check(/^ok: Malignant Influence is on/.test(on), "11b. \"> Do: influence on\" sets it on the players' map", on);
    if (probe.dart && T0) {
      const fail1 = await line(`> Cast: ${CASTER}, ${probe.dart.name} on ${TARGET}`, [97 - (97 % 11 === 0 ? 1 : 0)]);
      info(`11b. ${fail1}`);
      check(/Malignant Influence here/.test(fail1) && /Minor Miscast, rolled in the open/.test(fail1), "11b. the box ticked: a plain failure is a Minor Miscast", fail1);
    }
    await ask("influence", { on: false });
    check(!(await ask("state")).influence, "11b. \"> Do: influence off\" clears it", (await ask("state")).influence);
  }
  const dm1 = await dmState();
  check(!dm1.busy && dm1.count === dm0.count, "14. none of this gave the sandbox DM a turn (its lines stayed in the table's window)", { dm0, dm1 });
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e?.message ?? e));
} finally {
  await ask("force", []).catch(() => {});
  await ask("influence", { on: false }).catch(() => {});
  if (combatOn) await inPage(async () => { for (const c of game.combats.filter((x) => x.getFlag("world", "fightTest"))) await c.delete(); return true; }).catch(() => {});
  if (copyWas) {
    const back = await inPage(async ({ pc, was }) => {
      const C = game.actors.get(pc.id);
      const added = C.effects.filter((e) => !was.effects.includes(e.id)).map((e) => e.id);
      if (added.length) await C.deleteEmbeddedDocuments("ActiveEffect", added);
      await C.update({ "system.status.wounds.value": was.wounds });
      return { effects: added.length, wounds: C.system.status.wounds.value };
    }, { pc: setup.pc, was: copyWas }).catch((e) => String(e?.message ?? e));
    info(`the copy set back: ${j(back)}`);
  }
  const off = await inPage(async (TARGET) => { const hub = window.__ft.hub(); const ids = hub.tokens.filter((t) => t.name === TARGET).map((t) => t.id); if (ids.length) await hub.deleteEmbeddedDocuments("Token", ids); return ids.length; }, TARGET).catch(() => 0);
  info(`the ${TARGET}'s token taken off the hub: ${off}`);
  await askF("quiet", false).catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}

// ---------- 14. nothing reached the campaign ----------
const after = await campaign();
check(j(after) === j(before), "14. the campaign's PCs are as they were (Wounds, Advantage, items)", { before, after });
finish();
