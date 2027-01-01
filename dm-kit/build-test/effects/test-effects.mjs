// Effects you can see, Build 1 (issue #50, brief project-files/briefs/effects-you-can-see.md, "How to check it worked",
// checks 3 to 7; check 1 is probe.mjs beside this file, check 2 switch-off-aa.mjs): the real test in Foundry, for the PC
// step. Run from the clone's top folder with no player in the game, after the push is in and every GM window reloaded (F5):
//   node dm-kit/build-test/effects/test-effects.mjs              the scripted fight, then the sandbox reset
//   node dm-kit/build-test/effects/test-effects.mjs --keep       the same, without the reset at the end
//   node dm-kit/build-test/effects/test-effects.mjs --no-shots   without the screenshots (check 7)
// Needs what dm-kit/build-test/fight-engine/test-fight.mjs needs (its fight-lib.mjs does the set-up): Foundry up with the
// Malus world and the test sandbox, Malus Narrator, Sequencer and JB2A on, the hidden Claude login (Edge, CDP 9333), the
// Scene Maker macro. The fight engine is set quiet (no DM turn is spent) and its dice set, as in test-fight.mjs.
// What it does, in the sandbox only: one sandbox copy against a Core "Human" cast as "Test Bandit", given a Core bow and
// pistol with their ammunition for the shots, then:
//   3. a melee hit with Wounds, a dodged miss, a parry, a bow hit, a bow miss, a pistol shot, a Critical Wound: each
//      attack played exactly one sequence (MalusEffects in the engine's window), with the pieces the brief lists, no
//      error playing it, and no console error from the effects on the hidden login, which draws them as another screen
//   4. the Bandit hidden: its blow on the copy shows no swing (the impact on the copy stays); the copy's blow on it
//      shows nothing at all
//   5. the time from the opposed result to the engine's line, five hits with Wounds with Effects on the map on and five off:
//      no more than 100 ms longer on average with them on (fight-engine/play-fight.mjs, run on its own in the same PC
//      step, checks the DM's requests per fight turn against its last pass)
//   6. Effects on the map off: nothing plays; the fight engine off: nothing plays
//   3h. last of all, a pistol's misfire (it hurts the Bandit and breaks the pistol)
//   Each of these attacks also carries its sounds (#174 Build 2: effects-sounds.js), one of the kind the brief lists for it;
//      "Fight sounds" is off for the run (fight-lib.mjs), so the plan names them and no window plays them
//   7. on the hidden login's map, for a human-sized pair and for a Core "Ogre" cast as "Test Ogre" against the copy:
//      every piece the engine planned (swing, impact, blood or the Critical's splash) puts pixels on the map (fx-lib.mjs
//      counts each effect's own pixels), the swing reaches the one attacked and stays near the pair, a splash sits on
//      the one attacked at a sane size; when a piece draws nothing, the same count with the tokens hidden and with the
//      vision mask off says what hid it. Screenshots for a person are saved in the temp folder beside it
// Last the sandbox reset (it takes the Bandit and the Ogre away) and a look at the campaign's PCs: untouched.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { F, FOE, sleep, pass, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart, reloadClaude, install, giveRangedSkill } from "../fight-engine/fight-lib.mjs";
import { cdp, installMeasure, SHOT_CSS, SHOT_CSS_LIST, screenFor, watchConsole, OURS } from "./fx-lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const E = await import(pathToFileURL(path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator", "effects.js")).href);
const { srcOf } = await import(pathToFileURL(path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator", "effects-sounds.js")).href);
const { findGamePage } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const KEEP = process.argv.includes("--keep");
const SHOTS = !process.argv.includes("--no-shots");
const OGRE = "Test Ogre";

const { prevScene } = await ready();
const before = await campaign();
const fx = (run, args) => ev(`MalusEffects.ask(${JSON.stringify(run)}${args !== undefined ? `, ${JSON.stringify(args)}` : ""})`, 20000);
{
  let here = await ev("globalThis.MalusEffects?.build ?? null", 5000);
  if (here !== E.BUILD) {   // the push changed only the effects: this login still runs the old ones
    info(`this login runs effects ${here ?? "none"}: reloading it`);
    if (await reloadClaude()) { await inPage(install); here = await ev("globalThis.MalusEffects?.build ?? null", 5000); }
  }
  check(here === E.BUILD, `0. this login runs effects ${E.BUILD}`, here);
  let st;
  try { st = await fx("state"); } catch (e) { st = { error: e.message }; }
  if (st?.build !== E.BUILD) { fail(`0. the engine's window runs effects ${E.BUILD} (F5 the Gamemaster window after the push)`, st); finish(); }
  pass(`0. the engine's window (${st.user}) runs effects ${E.BUILD}, Sequencer ${st.sequencer ? "there" : "MISSING"}, Automated Animations ${st.automatedAnimations ? "ON" : "off"}`);
  check(st.on === true, "0. Effects on the map is on", st.on);
  check(!st.automatedAnimations, "0. Automated Animations is off (switch-off-aa.mjs), so nothing plays twice", st.automatedAnimations);
  // each screen plays its own copy, and a window that is not seen plays nothing: this login must be seen to count
  try { await cdp((await findGamePage()).page, "Page.bringToFront"); } catch (e) { info(`0. could not bring this login to the front (${e.message})`); }
  const seen = await ev("document.visibilityState", 5000).catch((e) => e.message);
  check(seen === "visible", "0. this hidden login's page is seen (a window that is not seen plays nothing)", seen);
  info(`0. the engine's window is ${JSON.stringify(st.page ?? null)} (seen or not, every other screen keeps its own time)`);
}
const setup = await setupFight();
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const PCNAME = setup.pc.name.replace(/\s*\(Tutorial\)$/i, "").split(/\s+/)[0];
info(`the fight: ${setup.pc.token} (${setup.pc.weaponName}) against ${setup.foe.name}, on ${setup.hub}`);

// ---------- the dice, as test-fight.mjs sets them ----------
const plain = (n) => { n = Math.max(6, Math.min(95, Math.round(n))); return n % 11 === 0 ? (n < 95 ? n + 1 : n - 1) : n; };
const hitRoll = (t) => plain(t - 12);         // a success by a little
const missRoll = (t) => plain(t + 8);         // a failure by a little
const bigRoll = (t) => plain(Math.max(6, t - 35));   // a success by a lot
const lowDouble = (t) => [88, 77, 66, 55, 44, 33, 22, 11].find((d) => d <= t - 2) ?? 11;
const targets = () => inPage(({ pc, foe }) => {
  const C = game.actors.get(pc.id), B = fromUuidSync(foe.uuid), w = C.items.get(pc.weapon);
  const adv = (a) => 10 * Number(a.system?.status?.advantage?.value ?? 0);
  const opts = MalusFight.defenceOptions(B);
  const sk = (i, ch) => Number(i?.system?.skillToUse?.system?.total?.value ?? ch);
  const bw = (B.itemTypes?.weapon ?? []).find((x) => x.system?.isMelee && x.system?.isEquipped) ?? (B.itemTypes?.weapon ?? []).find((x) => x.system?.isMelee);
  const bt = (B.itemTypes?.trait ?? []).find((t) => t.system?.isMelee && t.system?.rollable?.damage);
  const shot = (n) => (B.itemTypes?.weapon ?? []).find((x) => x.name === n);
  return { pcAttack: sk(w, C.system.characteristics.ws.value) + adv(C), pcMelee: sk(w, C.system.characteristics.ws.value) + adv(C),
    pcDodge: Number((C.itemTypes.skill ?? []).find((x) => x.name === "Dodge")?.system?.total?.value ?? C.system.characteristics.ag.value) + adv(C),
    foeAttack: (bw ? sk(bw, B.system.characteristics.ws.value) : Number(B.system.characteristics.ws.value)) + adv(B),
    foeMelee: bw?.name ?? bt?.name ?? null,
    foeDodge: Number(opts.find((o) => o.kind === "dodge")?.target ?? 0) + adv(B),
    foeBest: Math.max(0, ...opts.map((o) => Number(o.target) || 0)) + adv(B),
    bow: shot("Bow") ? sk(shot("Bow"), B.system.characteristics.bs.value) + adv(B) : null,
    pistol: shot("Pistol") ? sk(shot("Pistol"), B.system.characteristics.bs.value) + adv(B) : null,
    pcShields: MalusFight.defenceOptions(C).filter((o) => o.kind === "weapon" && o.shield >= 2).map((o) => o.id) };
}, setup);
const fresh = () => inPage(async ({ pc, foe }) => {
  for (const u of [pc.uuid, foe.uuid]) await fromUuidSync(u)?.setAdvantage?.(0);
  const B = fromUuidSync(foe.uuid);
  if (B.hasCondition?.("prone")) await B.removeCondition("prone");
  await B.update({ "system.status.wounds.value": B.system.status.wounds.max });
  const C = game.actors.get(pc.id);
  await C.update({ "system.status.wounds.value": C.system.status.wounds.max });
  await window.__ft.sleep(400);
  return true;
}, setup);
const lines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0);
// until the engine has settled this attack (its line), pressing "take it now" for a held PC hit
async function settled(aid, t0, { take = false } = {}) {
  const end = Date.now() + 60000;
  let h = null, pressed = false;
  while (Date.now() < end) {
    await sleep(800);
    h = await inPage((aid) => window.__ft.handlerFor(aid), aid);
    if (h?.state === "pending" && take && !pressed && h.results) { pressed = true; await sleep(1200); await ev(`MalusFight.choose(${JSON.stringify(h.id)}, "take")`); }
    if (h && ["applied", "miss"].includes(h.state)) {
      await sleep(1200);
      const ls = await lines(t0);
      if (ls.length) return { h, line: ls.at(-1) };
    }
  }
  return { h, line: null };
}
// the plays for one attack (its handler id, or its attack message for a failed shot), once they stop coming
async function playsFor(key, ms = 12000) {
  const end = Date.now() + ms;
  let got = [];
  while (Date.now() < end) {
    await sleep(700);
    got = (await fx("state")).plays.filter((p) => p.key === key);
    if (got.length) { await sleep(1500); return (await fx("state")).plays.filter((p) => p.key === key); }
  }
  return got;
}
const partsOf = (p) => (p?.plan ?? []).filter((x) => x.part !== "sound").map((x) => x.part);
const soundsOf = (p) => (p?.plan ?? []).filter((x) => x.part === "sound");
// sounds: the kinds of its sounds in their order, each one kind or several that would do ("hit|soaked")
async function expectPlay(label, list, { has = [], not = [], missed = null, skipped = null, sounds = null } = {}) {
  check(list.length === 1, `${label}: exactly one sequence for the attack`, list.map((p) => ({ parts: partsOf(p), skipped: p.skipped })));
  const p = list[0];
  if (!p) return;
  if (skipped) { check(new RegExp(skipped).test(p.skipped ?? ""), `${label}: nothing played (${skipped})`, p); return; }
  check(!p.skipped && p.plan?.length, `${label}: it played`, p.skipped ?? p);
  check(!p.error, `${label}: Sequencer played it with no error`, p.error);
  const parts = partsOf(p);
  for (const h of has) check(parts.includes(h), `${label}: has the ${h}`, parts);
  for (const n of not) check(!parts.includes(n), `${label}: no ${n}`, parts);
  if (missed !== null) {
    const swing = p.plan.find((x) => x.part === "swing" || x.part === "shot" || x.part === "onTarget");
    check(!!swing && swing.missed === missed, `${label}: the ${swing?.part ?? "swing"} ${missed ? "misses" : "lands"}`, swing);
  }
  if (sounds) {
    const got = soundsOf(p);
    check(got.length === sounds.length && got.every((s, i) => sounds[i].split("|").includes(s.kind) && !!srcOf(s.sound)),
      `${label}: ${sounds.length ? `its sounds are the ${sounds.join(", then the ")}` : "it makes no sound"}`, got);
  }
  // since 2026-11-27 each screen plays its own copy, in its own time (a covered Gamemaster window held every piece back)
  const mine = await ev(`(globalThis.MalusEffects?.shown ?? []).filter((x) => x.key === ${JSON.stringify(p.key)})`, 5000).catch((e) => e.message);
  check(Array.isArray(mine) && mine.length === 1 && mine[0].played && !mine[0].error, `${label}: this hidden login played its own copy, once`, mine);
  info(`${label}: ${parts.join(", ")}; sounds: ${soundsOf(p).map((s) => `${s.kind} ${s.sound}`).join(", ") || "none"} (${p.startMs} ms from the engine's hook to sending it, ${p.users} user(s), shake for ${p.shakeUsers}; the engine's window: ${p.here ?? "?"}${p.pushed ? `, ${p.pushed} sent the old way` : ""})`);
}

// the copy's blow on the Bandit (the Bandit's defence set to `defRoll`, its choice of defence `defend`)
async function pcAttack(roll, defRoll, { hitloc = 50, defend = null } = {}) {
  await fresh();
  await ev(`MalusFight.ask("force", ${JSON.stringify([{ roll: defRoll }])})`, 15000);
  if (defend) await ev(`MalusFight.ask("note", ${JSON.stringify({ line: `> Test for ${PCNAME}: Attack on ${FOE}, Challenging, defend: ${defend}` })})`, 15000);
  const t0 = Date.now() - 500;
  const a = await inPage(async ({ pc, foe, roll, hitloc }) => {
    const C = game.actors.get(pc.id), w = C.items.get(pc.weapon);
    const prep = await MalusFight.prepare(C, w, foe.name, { button: true });
    if (prep.why) return { error: prep.why };
    const t = await C.setupWeapon(w, { skipDialog: true, targets: prep.targets, fields: { modifier: prep.modifier ?? 0, rollMode: "publicroll" } });
    t.preData.roll = roll;
    t.preData.hitloc = hitloc;
    await t.roll();
    return { aid: t.message?.id ?? t.context?.messageId, roll: t.result?.roll, target: t.result?.target, sl: t.result?.SL, critical: !!t.result?.critical };
  }, { pc: setup.pc, foe: setup.foe, roll, hitloc });
  if (a.error || !a.aid) return { error: a.error ?? "no attack message", a };
  const r = await settled(a.aid, t0);
  return { a, r, t0 };
}
// the Bandit's (or another NPC's) blow on the copy from a DM line; the copy's player defends as `defend` says:
// { how: "sheet" (Dodge from the sheet) | "button" (a Melee defence through the Defend button's call), roll }
async function foeAttack(line, roll, defend, { shot = false } = {}) {
  await fresh();
  await ev(`MalusFight.ask("force", ${JSON.stringify([{ roll, hitloc: 50 }])})`, 15000);
  const t0 = Date.now() - 500;
  const at = await ev(`MalusFight.ask("attack", ${JSON.stringify({ line, mode: "tutorial" })})`, 30000);
  if (!at?.messageId) return { error: "the attack was not rolled from its line", at, lines: await lines(t0) };
  let h = null;
  for (let i = 0; i < 12 && !(h = await inPage((aid) => window.__ft.handlerFor(aid), at.messageId)); i++) await sleep(500);
  if (!h) return { at, failedShot: shot, t0 };   // a shot that failed makes no attack card
  const T = await targets();
  const opposed = !shot || T.pcShields.length;
  if (opposed) {
    await inPage(async ({ pc, hid, defend, shields }) => {
      const C = game.actors.get(pc.id);
      for (let i = 0; i < 30 && C.flags?.oppose?.opposeMessageId !== hid; i++) await window.__ft.sleep(200);
      if (shields.length) { MalusFight.forceHere([{ roll: defend.roll }]); return MalusFight.defend(C, shields[0], hid); }   // only a shield stops a shot
      if (defend.how === "sheet") { const t = await C.setupSkill("Dodge", { skipDialog: true }); t.preData.roll = defend.roll; return t.roll(); }
      MalusFight.forceHere([{ roll: defend.roll }]);
      return MalusFight.defend(C, pc.weapon, hid);
    }, { pc: setup.pc, hid: h.id, defend, shields: shot ? T.pcShields : [] });
  } else {   // a shot from so near is at Point Blank, and the copy's player may oppose it (Core p. 160, #155): "Don't defend"
    await inPage(async ({ pc, hid }) => {
      const C = game.actors.get(pc.id), asked = () => C.flags?.oppose?.opposeMessageId === hid;
      for (let i = 0; i < 25 && asked(); i++) await window.__ft.sleep(200);   // (from farther off the engine ends it itself)
      if (asked()) await game.messages.get(hid).system.opposedHandler.resolveUnopposed();
      return true;
    }, { pc: setup.pc, hid: h.id });
  }
  const r = await settled(at.messageId, t0, { take: true });
  return { at, r, t0 };
}
const keyOf = (x) => x?.r?.h?.id ?? x?.at?.messageId ?? x?.a?.aid ?? null;
const textOf = (x) => String(x?.r?.line?.text ?? "");   // the engine's line for an attack ({at, mode, text})

// a Core bow and pistol, with their ammunition, in the Bandit's hands (its token's own items: the reset takes it away)
const armed = await inPage(async ({ foe }) => {
  const B = fromUuidSync(foe.uuid), pack = game.packs.get("wfrp4e-core.items");
  if (!pack) return { error: "no wfrp4e-core.items pack" };
  const idx = await pack.getIndex({ fields: ["type", "system.weaponGroup.value", "system.ammunitionType.value"] });
  const out = {};
  for (const [name, group] of [["Bow", "bow"], ["Pistol", "blackpowder"]]) {
    if ((B.itemTypes?.weapon ?? []).some((w) => w.name === name)) { out[name] = "had"; continue; }
    const e = idx.find((i) => i.type === "weapon" && i.name === name) ?? idx.find((i) => i.type === "weapon" && i.system?.weaponGroup?.value === group);
    if (!e) { out[name] = "not in the Core items"; continue; }
    const w = (await pack.getDocument(e._id)).toObject();
    delete w._id;
    const [made] = await B.createEmbeddedDocuments("Item", [w]);
    const ag = made.system?.ammunitionGroup?.value;
    let ammo = null;
    if (ag && ag !== "none") {
      const ae = idx.find((i) => i.type === "ammunition" && i.system?.ammunitionType?.value === ag);
      if (ae) { const a = (await pack.getDocument(ae._id)).toObject(); delete a._id; a.system.quantity = { value: 20 }; [ammo] = await B.createEmbeddedDocuments("Item", [a]); }
    }
    const up = { "system.equipped.value": true };
    if (made.system?.loaded !== undefined) Object.assign(up, { "system.loaded.value": true, "system.loaded.amt": 1 });   // a pistol fires loaded
    if (ammo) up["system.currentAmmo.value"] = ammo.id;
    try { await made.update(up); } catch {}
    out[name] = `${made.name}${ammo ? ` with ${ammo.name}` : ag && ag !== "none" ? ` (no ${ag} ammunition found)` : ""}`;
  }
  return out;
}, setup);
info(`the Bandit's shots: ${JSON.stringify(armed)}`);
// and the skill for each (#118: an NPC's ranged weapon with no Ranged (Specialisation) is refused, Core p. 297)
for (const g of ["bow", "blackpowder"]) info(`the Bandit's ${g} skill: ${JSON.stringify(await giveRangedSkill(setup.foe.uuid, g))}`);

const melee = (T) => (T.foeMelee ? `, ${T.foeMelee}` : "");   // the Bandit's blow, never its bow or pistol by default
// The two of them out of the melee before a shot: Engaged, a Bow is refused (Core p. 161, #85) and a Pistol's shot at the
// one it is Engaged with is opposed like a blow, which nobody answers here (PC run of 2026-12-23: 3d to 3g failed so)
const unengage = () => inPage(async ({ pc, foe }) => {
  const c = game.combats.find((x) => x.getFlag("world", "fightTest")), who = [fromUuidSync(pc.uuid), fromUuidSync(foe.uuid)];
  await c?.unsetFlag("world", "malusEngaged");
  for (let i = 0; i < 20 && who.some((a) => a?.hasCondition?.("engaged") || a?.statuses?.has?.("engaged")); i++) await window.__ft.sleep(250);
  for (const a of who) if (a?.flags?.oppose) await a.clearOpposed?.();   // (every attack before this one is over)
  return who.map((a) => !!a?.hasCondition?.("engaged"));
}, setup);
const unhide = () => inPage(async (foe) => { const t = window.__ft.hub()?.tokens.get(foe.token); if (t?.hidden) await t.update({ hidden: false }); return true; }, setup.foe);

// one case of the test: a throw ends that case alone (the first PC step lost checks 3e to 7 to one pistol shot)
async function step(label, fn) {
  try { await fn(); } catch (e) { fail(`${label} ran to its end`, String(e?.message ?? e).split("\n").slice(0, 4).join(" | ")); }
}
// when an NPC's attack errors in the engine's window (no debug port there), the same weapon rolled here with no target
// (no attack card, so the engine takes no part): this window's own stack for the same error, if it has one
async function diagnose(label, weapon) {
  const d = await inPage(async ({ foe, weapon }) => {
    const B = fromUuidSync(foe.uuid), w = (B.itemTypes?.weapon ?? []).find((x) => x.name === weapon);
    if (!w) return { error: `no ${weapon}` };
    await MalusFight.clearStaleOppose(B);   // so this roll is no one's defence
    const facts = { loading: !!w.system?.loading, loaded: w.system?.loaded ?? null, ammo: w.system?.currentAmmo?.value ?? null,
      qualities: Object.keys(w.system?.properties?.qualities ?? {}), flaws: Object.keys(w.system?.properties?.flaws ?? {}), actorType: B.type };
    try {
      const t = await B.setupWeapon(w, { skipDialog: true, fields: { rollMode: "gmroll" } });
      await t.roll();
      return { ...facts, here: "no error in this window", roll: t.result?.roll ?? null };
    } catch (e) { return { ...facts, here: String(e?.stack ?? e).split("\n").slice(0, 8).join(" | ") }; }
  }, { foe: setup.foe, weapon }).catch((e) => ({ error: e.message }));
  info(`${label}: the same ${weapon} rolled in this window with no target: ${JSON.stringify(d)}`);
}

async function fight() {
  await fx("reset");
  const consoleWatch = watchConsole((await findGamePage()).page);
  let T = await targets();
  info(`targets: ${JSON.stringify(T)}`);
  // ---------- 3. one sequence per attack, with the right pieces ----------
  // a success by a lot, so the blow lands and takes Wounds; an outcome other than the one set is a FAIL of the set-up
  await step("3a", async () => {
    const hit = await pcAttack(bigRoll(T.pcAttack), missRoll(T.foeBest), { defend: "Dodge" });
    if (hit.error) return fail("3a. the copy's blow was rolled", hit);
    const lost = /Wounds (\d+) -> (\d+)/.exec(textOf(hit));
    check(hit.r.h?.winner === "attacker" && lost && Number(lost[2]) < Number(lost[1]), "3a. the set dice gave a hit that took Wounds", textOf(hit) || hit.r?.h);
    await expectPlay("3a. a melee hit with Wounds", await playsFor(keyOf(hit)), { has: ["swing", "impact", "blood"], not: ["crit", "shake", "spark"], missed: false, sounds: ["swing", "hit"] });
  });
  await step("3b", async () => {
    const miss = await pcAttack(missRoll(T.pcAttack), hitRoll(T.foeDodge), { defend: "Dodge" });
    if (miss.error) return fail("3b. the copy's miss was rolled", miss);
    await expectPlay("3b. a dodged miss", await playsFor(keyOf(miss)), { has: ["swing"], not: ["impact", "blood", "spark"], missed: true, sounds: ["swing", "dodge"] });
  });
  await step("3c", async () => {
    T = await targets();
    const parry = await foeAttack(`> Attack: ${FOE} on ${setup.pc.token}${melee(T)}`, plain(T.foeAttack - 3), { how: "button", roll: bigRoll(T.pcMelee) });
    if (parry.error) return fail("3c. the Bandit's blow was rolled", parry);
    check(parry.r?.h?.winner === "defender", "3c. the set dice gave a parry", textOf(parry) || parry.r?.h);
    await expectPlay("3c. a parry", await playsFor(keyOf(parry)), { has: ["swing", "spark"], not: ["impact", "blood"], missed: true, sounds: ["swing", "parry|block"] });
  });
  for (const [label, weapon, has, sound] of [["3d. a bow hit", "Bow", ["shot", "impact"], "shot"], ["3f. a pistol shot", "Pistol", ["flash", "smoke", "shake", "shot", "impact"], "gun"]]) {
    await step(label.slice(0, 2), async () => {
      T = await targets();
      if (T[weapon.toLowerCase()] === null) return fail(`${label}: the Bandit holds a ${weapon}`, armed);
      await unengage();
      // a success by a lot, so a range or close-quarters modifier Foundry adds by itself still leaves a hit
      let s;
      try { s = await foeAttack(`> Attack: ${FOE} on ${setup.pc.token}, ${weapon}`, bigRoll(T[weapon.toLowerCase()]), { roll: missRoll(50) }, { shot: true }); }
      catch (e) { s = { error: String(e?.message ?? e).split("\n")[0] }; }
      if (s.error) { fail(`${label}: the shot was fired`, s); await diagnose(label, weapon); return; }
      check(!s.failedShot && s.r?.h?.winner === "attacker", `${label}: the set dice gave a hit`, s.failedShot ? "the shot failed (a modifier the test did not know)" : (textOf(s) || s.r?.h));
      await expectPlay(label, await playsFor(keyOf(s)), { has, not: ["spark"], missed: false, sounds: [sound, "hit|soaked"] });
    });
  }
  await step("3e", async () => {
    T = await targets();
    if (T.bow === null) return;
    await unengage();
    // 96 or more always fails (Core p. 151): Foundry adds point blank range by itself (+40 here, the second PC step)
    const s = await foeAttack(`> Attack: ${FOE} on ${setup.pc.token}, Bow`, 96, { roll: missRoll(50) }, { shot: true });
    if (s.error) return fail("3e. the missed shot was fired", s);
    check(s.failedShot || s.r?.h?.winner === "defender", "3e. the set dice gave a miss", textOf(s) || s.r?.h || s);
    await expectPlay(`3e. a bow miss (${s.failedShot ? "the shot failed" : "a shield or the dice"})`, await playsFor(keyOf(s)), { has: ["shot"], not: ["impact", "blood"], missed: true, sounds: ["shot", "miss|block"] });
  });
  await step("3g", async () => {
    await unengage();   // a shot left unanswered would make the copy's blow its defence
    T = await targets();
    const crit = await pcAttack(lowDouble(T.pcAttack), missRoll(T.foeBest), { defend: "Dodge" });
    if (crit.error) return fail("3g. the copy's Critical was rolled", crit);
    check(crit.a.critical && /Critical Wound/.test(textOf(crit)), "3g. the set dice gave a Critical Wound", textOf(crit) || crit.a);
    await expectPlay("3g. a Critical Wound", await playsFor(keyOf(crit)), { has: ["swing", "impact", "crit", "shake"], not: ["blood"], missed: false, sounds: ["swing", "hit", "crit"] });
  });
  // ---------- 4. hidden ----------
  await step("4", async () => {
    await inPage(async (foe) => { await window.__ft.hub().tokens.get(foe.token).update({ hidden: true }); return true; }, setup.foe);
    try {
      T = await targets();
      const ha = await foeAttack(`> Attack: ${FOE} on ${setup.pc.token}${melee(T)}`, hitRoll(T.foeAttack), { how: "sheet", roll: missRoll(T.pcDodge) });
      if (ha.error) fail("4a. the hidden Bandit's blow was rolled", ha);
      else {
        const list = await playsFor(keyOf(ha));
        check(ha.r?.h?.winner === "attacker", "4a. the set dice gave the hidden Bandit a hit", textOf(ha) || ha.r?.h);
        await expectPlay("4a. a hidden attacker's blow", list, { has: ["impact"], not: ["swing", "shot"], sounds: [] });
        const b = list[0]?.plan?.find((x) => x.part === "blood");
        check(!b?.away, "4a. and its blood does not point back at it", b);
      }
      const hd = await pcAttack(hitRoll(T.pcAttack), missRoll(T.foeBest), { defend: "Dodge" });
      if (hd.error) fail("4b. the copy's blow on the hidden Bandit was rolled", hd);
      else await expectPlay("4b. a blow on a hidden defender", await playsFor(keyOf(hd)), { skipped: "nothing to show" });
    } finally { await unhide(); }
  });
  // ---------- 5. the time it adds: hits with Wounds, the fullest plan short of a Critical ----------
  await step("5", async () => {
    const gap = async () => {
      T = await targets();
      const m = await pcAttack(bigRoll(T.pcAttack), missRoll(T.foeBest), { defend: "Dodge" });
      if (m.error || !m.r?.line || !m.r.h?.result) return null;
      const ts = await inPage((id) => game.messages.get(id)?.timestamp ?? null, m.r.h.result);
      return ts ? m.r.line.at - ts : null;
    };
    const times = { on: [], off: [] };
    try {
      for (const k of ["on", "off"]) {
        if (k === "off") await ev(`game.settings.set("malus-narrator", "fightEffects", false)`, 15000);
        for (let i = 0; i < 5; i++) { const g = await gap(); if (g !== null) times[k].push(g); }
      }
    } finally { await ev(`game.settings.set("malus-narrator", "fightEffects", true)`, 15000); }
    const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
    info(`5. from the opposed result to the engine's line, five hits each, ms: with effects ${JSON.stringify(times.on)}, without ${JSON.stringify(times.off)}`);
    check(times.on.length >= 4 && times.off.length >= 4 && mean(times.on) - mean(times.off) <= 100,
      `5. Effects on the map add no wait to a fight (${Math.round(mean(times.on))} ms on, ${Math.round(mean(times.off))} ms off)`, times);
  });
  // ---------- 6. switched off ----------
  await step("6a", async () => {
    await ev(`game.settings.set("malus-narrator", "fightEffects", false)`, 15000);
    let off;
    try { T = await targets(); off = await pcAttack(hitRoll(T.pcAttack), missRoll(T.foeBest), { defend: "Dodge" }); }
    finally { await ev(`game.settings.set("malus-narrator", "fightEffects", true)`, 15000); }
    if (off.error) return fail("6a. the blow with Effects on the map off was rolled", off);
    await expectPlay("6a. Effects on the map off", await playsFor(keyOf(off)), { skipped: "off" });
  });
  await step("6b", async () => {
    const n0 = (await fx("state")).plays.length;
    await ev(`game.settings.set("malus-narrator", "fightEngine", false)`, 15000);
    let noEngine;
    try {
      await sleep(1500);
      noEngine = await inPage(async ({ pc, foe }) => {
        const C = game.actors.get(pc.id), w = C.items.get(pc.weapon);
        const tt = window.__ft.hub().tokens.get(foe.token);
        const t = await C.setupWeapon(w, { skipDialog: true, targets: [tt.object ?? tt], fields: { rollMode: "publicroll" } });
        t.preData.roll = 10;
        await t.roll();
        await window.__ft.sleep(5000);
        await MalusFight.clearStaleOppose(fromUuidSync(foe.uuid));
        return t.message?.id ?? null;
      }, setup);
    } finally { await ev(`game.settings.set("malus-narrator", "fightEngine", true)`, 15000); }
    const n1 = (await fx("state")).plays.length;
    check(n1 === n0, "6b. the fight engine off: nothing plays (no attack is settled)", { before: n0, after: n1, attack: noEngine });
  });
  // ---------- 7. how it looks ----------
  if (SHOTS) await step("7", screenshots);
  // ---------- 3h. a misfire, last: it hurts the Bandit and takes the pistol off its sheet ----------
  await step("3h", async () => {
    T = await targets();
    if (T.pistol === null) return fail("3h. the Bandit holds a Pistol", armed);
    await unengage();
    await inPage((foe) => fromUuidSync(foe.uuid).itemTypes.weapon.find((w) => w.name === "Pistol").update({ "system.loaded.value": true, "system.loaded.amt": 1 }).then(() => true), setup.foe);   // 3f fired it
    const s = await foeAttack(`> Attack: ${FOE} on ${setup.pc.token}, Pistol`, 100, { roll: missRoll(50) }, { shot: true });
    if (s.error || !s.failedShot) return fail("3h. the set dice gave a failed shot", s);
    const list = await playsFor(keyOf(s));
    await expectPlay("3h. a pistol's misfire", list, { sounds: ["misfire", "crit"].slice(0, soundsOf(list[0]).some((x) => x.kind === "crit") ? 2 : 1) });
  });
  const seen = consoleWatch.stop();
  const ours = seen.filter((e) => OURS.test(e));   // errors and warnings (Sequencer warns of a file it cannot find)
  check(!ours.length, "3. no console error or warning from the effects on another screen (the hidden login) through the whole fight", [...new Set(ours)].slice(0, 10));
  const rest = [...new Set(seen.filter((e) => !OURS.test(e) && !e.startsWith("warning: ")))];
  if (rest.length) info(`other console errors on the hidden login during the fight (not the effects'): ${rest.slice(0, 8).join(" | ")}`);
}

// what reaches this (the hidden) login and what it puts on the map: fx-lib.mjs counts each effect's own pixels on the
// screen (the map drawn with and without it), so the check needs no one to look; the screenshots stay for a person
const DRAWN = 300;   // CSS pixels: a swing, an impact or a splash fills thousands; a stray few are noise
const grow = (b, by) => ({ x: b.x - by, y: b.y - by, w: b.w + 2 * by, h: b.h + 2 * by });
const meets = (a, b) => !!a && !!b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inside = (a, b) => !!a && !!b && a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
const join = (a, b) => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }; };
const mid = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
async function burst(label, ids, fire) {
  const page = (await findGamePage()).page;
  try { await cdp(page, "Page.bringToFront"); } catch (e) { info(`7. ${label}: could not bring the hidden login to the front (${e.message})`); }
  await inPage(installMeasure);
  const scr = await inPage(screenFor, { on: true, css: SHOT_CSS, list: SHOT_CSS_LIST });
  info(`7. ${label}: the hidden login's page is ${scr.visibility}${scr.focus ? ", focused" : ""}`);
  await ev("window.__fxm.watch()", 5000);
  const files = [];
  let counted = null, r;
  try {
    // the count runs in the page from the first effect made there; the screenshots are taken beside it
    const count = inPage((o) => window.__fxm.sample(o), { ms: 3000, every: 110, deep: true, ids, wait: 30000 }, 60000);
    const go = fire();
    const end = Date.now() + 30000;
    let seen = [];
    while (Date.now() < end && !seen.length) { await sleep(100); seen = await ev("window.__fxm.seen()", 3000).catch(() => []); }
    if (seen.length) {
      const t0 = Date.now();
      for (const ms of [500, 1000, 1500]) {
        await sleep(Math.max(0, t0 + ms - Date.now()));
        try {
          const shot = await cdp(page, "Page.captureScreenshot", { format: "png" });
          const file = path.join(os.tmpdir(), `malus-effects-${label}-${ms}ms.png`);
          fs.writeFileSync(file, Buffer.from(shot.data, "base64"));
          files.push(file);
        } catch (e) { info(`7. ${label}: no screenshot (${e.message})`); }
      }
    }
    counted = await count.catch((e) => ({ error: e.message }));
    r = await go;
  } finally { await inPage(screenFor, { on: false }).catch(() => {}); }
  const seen = counted?.seen ?? [];
  check(seen.length > 0, `7. ${label}: the effects reached another screen (this hidden login): ${seen.join(", ") || "none"}`, counted?.error ?? seen);
  const eng = await fx("state").catch(() => null);
  info(`7. ${label}: made on this screen at (ms after the first): ${(counted?.made ?? []).map((x) => `${x.file.split(".").slice(-3).join(".")} ${x.at}`).join(", ") || "none"}; the engine's window ${JSON.stringify(eng?.page ?? null)}`);
  if (files.length) info(`7. ${label}: screenshots for a person: ${files.join(" ; ")}`);
  if (!counted?.files) return r;
  const [aBox, dBox] = ids.map((id) => counted.tokens?.[id]);
  info(`7. ${label}: screen ${JSON.stringify(counted.screen)}; the tokens' art ${JSON.stringify(aBox)} (attacker) and ${JSON.stringify(dBox)} (the one attacked)`);
  for (const f of counted.files) info(`7. ${label}: ${f.file} put ${f.best} px on the map${f.best ? ` (most at ${f.at} ms, in ${JSON.stringify(f.box)})` : ""}; ${f.tokensOff} px with the tokens hidden, ${f.visionOff} px with the vision mask off; order ${JSON.stringify(f.order)}${f.error ? `; error ${f.error}` : ""}`);
  // what the engine planned for this attack, piece by piece: each one with a file must be on the map
  const play = (await fx("state")).plays.find((p) => p.key === keyOf(r));
  for (const piece of (play?.plan ?? []).filter((x) => x.file)) {
    // Sequencer names the variant it picked (".1", ".2"): every effect of that name or a variant of it, the best one
    const f = counted.files.filter((x) => x.file === piece.file || x.file.startsWith(`${piece.file}.`)).sort((a, b) => b.best - a.best)[0];
    const n = f?.best ?? 0;
    const why = !f ? "Sequencer made no such effect on this screen" : f.tokensOff >= DRAWN ? `${f.tokensOff} px with the tokens hidden: the tokens are drawn over it` : f.visionOff >= DRAWN ? `${f.visionOff} px with the vision mask off: the vision mask hides it` : `nothing either way (video ${JSON.stringify(f.media?.video ?? null)})`;
    check(n >= DRAWN, `7. ${label}: the ${piece.part} (${f?.file ?? piece.file}) is drawn on the map: ${n} px`, n >= DRAWN ? undefined : why);
    if (n < DRAWN) continue;
    // over the tokens: as much of it shows as with every token hidden (half at least; the counts are each one's best moment)
    check(n >= 0.5 * f.tokensOff, `7. ${label}: the ${piece.part} is drawn over the tokens, not under them: ${n} px of ${f.tokensOff} with the tokens hidden`, f.order);
    if (!aBox || !dBox || !f.box) continue;
    const size = Math.max(dBox.w, dBox.h);
    if (piece.part === "swing" || piece.part === "shot") {
      check(meets(f.box, grow(dBox, Math.round(size * 0.1))), `7. ${label}: the ${piece.part} reaches the one attacked`, { drawn: f.box, token: dBox });
      check(inside(f.box, grow(join(aBox, dBox), size)), `7. ${label}: the ${piece.part} stays near the two tokens (within a token's width of them)`, { drawn: f.box, pair: join(aBox, dBox) });
    } else {
      const c = mid(f.box), dc = mid(dBox), long = Math.max(f.box.w, f.box.h);
      check(Math.hypot(c.x - dc.x, c.y - dc.y) <= 1.5 * size, `7. ${label}: the ${piece.part} is on the one attacked`, { drawn: f.box, token: dBox });
      check(long >= 0.3 * size && long <= 4 * size, `7. ${label}: the ${piece.part} is a sane size: ${long} px against a ${size} px token (${(long / size).toFixed(2)} x)`, { drawn: f.box, token: dBox });
    }
  }
  return r;
}
async function screenshots() {
  // the hidden login looks at the pair, close up
  const look = (who) => inPage(async (ids) => {
    const hub = window.__ft.hub(), ts = ids.map((id) => hub.tokens.get(id)).filter(Boolean);
    const x = ts.reduce((s, t) => s + t.x + (t.width * canvas.grid.size) / 2, 0) / ts.length, y = ts.reduce((s, t) => s + t.y + (t.height * canvas.grid.size) / 2, 0) / ts.length;
    await canvas.animatePan({ x, y, scale: 1.5, duration: 0 });
    return { x: Math.round(x), y: Math.round(y), scene: canvas.scene?.name };
  }, who);
  const ct = await inPage((pc) => window.__ft.hub().tokens.find((t) => t.actorId === pc.id)?.id ?? null, setup.pc);
  info(`7. the hidden login looks at ${JSON.stringify(await look([ct, setup.foe.token]))}`);
  let T = await targets();
  const h1 = await burst("human-pair", [ct, setup.foe.token], () => pcAttack(bigRoll(T.pcAttack), missRoll(T.foeBest), { defend: "Dodge" }));
  if (h1?.r?.h) info(`7. human pair: ${h1.r.h.winner === "attacker" ? "a hit" : "a miss"}, ${partsOf((await fx("state")).plays.find((p) => p.key === keyOf(h1))).join(", ")}`);
  // a large creature against the copy
  const ogre = await inPage(async ({ pc, OGRE }) => {
    const hub = window.__ft.hub(), ct = hub.tokens.find((t) => t.actorId === pc.id);
    let o = hub.tokens.find((t) => t.name === OGRE);
    if (!o) {
      const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Ogre", as: OGRE, at: "centre", hidden: true, side: "hostile" }] } }));
      for (let i = 0; i < 20 && !(o = hub.tokens.find((t) => t.name === OGRE)); i++) await window.__ft.sleep(250);
      if (!o) return { error: `the Scene Maker put no "${OGRE}" on ${hub.name}: ${said}` };
    }
    // cast hidden, then put down past the walls and shown, as fight-lib.mjs setupFight does the Bandit: a plain update is a
    // move, which a wall stops (PC runs of 2026-12-23: the Ogre stood 11 squares off, off the screen). The camera and the
    // count need it where its document says
    await window.__ft.place(o, ct.x - o.width * canvas.grid.size, ct.y - Math.round(((o.height - 1) * canvas.grid.size) / 2));
    await window.__ft.sleep(500);
    o = hub.tokens.get(o.id);
    await o.update({ hidden: false });
    for (let i = 0; i < 20; i++) { const m = canvas.tokens.get(o.id)?.mesh; if (m && Math.abs(m.x - (o.x + (o.width * canvas.grid.size) / 2)) < 2) break; await window.__ft.sleep(150); }
    return { id: o.id, size: [o.width, o.height], name: o.name };
  }, { pc: setup.pc, OGRE });
  if (ogre.error) { fail("7. a large creature for the second look", ogre.error); return; }
  info(`7. ${OGRE}: ${ogre.size.join(" x ")} squares, drawn ${JSON.stringify(await inPage((id) => { const t = canvas.tokens.get(id), b = t?.mesh?.getBounds?.(); return t ? { w: Math.round(t.w), h: Math.round(t.h), scale: [t.document.texture?.scaleX, t.document.texture?.scaleY], onScreen: b ? [Math.round(b.width), Math.round(b.height)] : null } : null; }, ogre.id))}`);
  await look([ct, ogre.id]);
  T = await targets();
  await burst("large-creature", [ogre.id, ct], () => foeAttack(`> Attack: ${OGRE} on ${setup.pc.token}`, 10, { how: "sheet", roll: missRoll(T.pcDodge) }));
}

await ev(`MalusFight.ask("quiet", true)`, 15000);
try { await fight(); } catch (e) { fail("the scripted fight ran to its end", e?.message ?? String(e)); }
finally {
  await ev(`MalusFight.ask("quiet", false).then(() => MalusFight.ask("force", [])).then(() => MalusFight.forceHere([]))`, 15000)
    .catch(() => info("WARNING: the engine may still be quiet or hold set dice: reload its window (F5)"));
  await ev(`Promise.all([game.settings.set("malus-narrator", "fightEffects", true), game.settings.set("malus-narrator", "fightEngine", true)])`, 15000)
    .catch(() => info("WARNING: set Effects on the map and the fight engine back on by hand (Malus Narrator settings)"));
  await unhide().catch(() => {});
}
await backToStart(prevScene, { keep: KEEP });
if (!KEEP) {
  const left = await inPage((OGRE) => window.__ft.hub()?.tokens.filter((t) => t.name === OGRE).length ?? 0, OGRE);
  check(left === 0, `the reset took the ${OGRE} away`, left);
}
const now = await campaign();
const moved = before.filter((b) => { const n = now.find((x) => x.id === b.id); return !n || n.wounds !== b.wounds || n.adv !== b.adv || n.items !== b.items; });
check(!moved.length, "the campaign's PCs are untouched (Wounds, Advantage, items as before)", moved.map((b) => b.name));
finish();
