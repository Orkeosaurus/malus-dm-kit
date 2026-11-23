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
//   5. the time from the opposed result to the engine's line, five hits with Wounds with Fight effects on and five off:
//      no more than 100 ms longer on average with them on (fight-engine/play-fight.mjs, run on its own in the same PC
//      step, checks the DM's requests per fight turn against its last pass)
//   6. Fight effects off: nothing plays; the fight engine off: nothing plays
//   7. screenshots of the hidden login's map in the middle of a swing and of a splash, for a human-sized pair and for a
//      Core "Ogre" cast as "Test Ogre" against the copy, saved in the temp folder for the PC step to look at
// Last the sandbox reset (it takes the Bandit and the Ogre away) and a look at the campaign's PCs: untouched.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { F, FOE, sleep, pass, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart } from "../fight-engine/fight-lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const E = await import(pathToFileURL(path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator", "effects.js")).href);
const { findGamePage } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const KEEP = process.argv.includes("--keep");
const SHOTS = !process.argv.includes("--no-shots");
const OGRE = "Test Ogre";

const { prevScene } = await ready();
const before = await campaign();
const fx = (run, args) => ev(`MalusEffects.ask(${JSON.stringify(run)}${args !== undefined ? `, ${JSON.stringify(args)}` : ""})`, 20000);
{
  const here = await ev("globalThis.MalusEffects?.build ?? null", 5000);
  check(here === E.BUILD, `0. this login runs effects ${E.BUILD}`, here);
  let st;
  try { st = await fx("state"); } catch (e) { st = { error: e.message }; }
  if (st?.build !== E.BUILD) { fail(`0. the engine's window runs effects ${E.BUILD} (F5 the Gamemaster window after the push)`, st); finish(); }
  pass(`0. the engine's window (${st.user}) runs effects ${E.BUILD}, Sequencer ${st.sequencer ? "there" : "MISSING"}, Automated Animations ${st.automatedAnimations ? "ON" : "off"}`);
  check(st.on === true, "0. Fight effects is on", st.on);
  check(!st.automatedAnimations, "0. Automated Animations is off (switch-off-aa.mjs), so nothing plays twice", st.automatedAnimations);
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
const partsOf = (p) => (p?.plan ?? []).map((x) => x.part);
function expectPlay(label, list, { has = [], not = [], missed = null, skipped = null } = {}) {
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
  info(`${label}: ${parts.join(", ")} (${p.startMs} ms from the engine's hook to Sequencer, ${p.users} user(s), shake for ${p.shakeUsers})`);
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

const melee = (T) => (T.foeMelee ? `, ${T.foeMelee}` : "");   // the Bandit's blow, never its bow or pistol by default
const unhide = () => inPage(async (foe) => { const t = window.__ft.hub()?.tokens.get(foe.token); if (t?.hidden) await t.update({ hidden: false }); return true; }, setup.foe);
// the hidden login's console while the fight runs (it draws every effect too, as another screen): its errors and
// uncaught exceptions; the engine's own window keeps its errors on each play (p.error, checked above)
function watchConsole(page) {
  const errors = [];
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0;
  const send = (method) => ws.send(JSON.stringify({ id: ++id, method }));
  ws.onopen = () => { send("Runtime.enable"); send("Log.enable"); };
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.method === "Runtime.exceptionThrown") errors.push(String(m.params?.exceptionDetails?.exception?.description ?? m.params?.exceptionDetails?.text ?? "exception").split("\n")[0]);
    if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(m.params?.type)) errors.push(`${m.params.type}: ${(m.params.args ?? []).map((a) => a.value ?? a.description ?? "").join(" ").split("\n")[0]}`);
    if (m.method === "Log.entryAdded" && m.params?.entry?.level === "error") errors.push(String(m.params.entry.text ?? "").split("\n")[0]);
  };
  ws.onerror = () => errors.push("(the console watch lost its connection)");
  return { stop: () => { try { ws.close(); } catch {} return errors; } };
}
const OURS = /sequencer|jb2a|malus effects|effects\.js|autoanimations/i;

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
    expectPlay("3a. a melee hit with Wounds", await playsFor(keyOf(hit)), { has: ["swing", "impact", "blood"], not: ["crit", "shake", "spark"], missed: false });
  });
  await step("3b", async () => {
    const miss = await pcAttack(missRoll(T.pcAttack), hitRoll(T.foeDodge), { defend: "Dodge" });
    if (miss.error) return fail("3b. the copy's miss was rolled", miss);
    expectPlay("3b. a dodged miss", await playsFor(keyOf(miss)), { has: ["swing"], not: ["impact", "blood", "spark"], missed: true });
  });
  await step("3c", async () => {
    T = await targets();
    const parry = await foeAttack(`> Attack: ${FOE} on ${setup.pc.token}${melee(T)}`, plain(T.foeAttack - 3), { how: "button", roll: bigRoll(T.pcMelee) });
    if (parry.error) return fail("3c. the Bandit's blow was rolled", parry);
    check(parry.r?.h?.winner === "defender", "3c. the set dice gave a parry", textOf(parry) || parry.r?.h);
    expectPlay("3c. a parry", await playsFor(keyOf(parry)), { has: ["swing", "spark"], not: ["impact", "blood"], missed: true });
  });
  for (const [label, weapon, has] of [["3d. a bow hit", "Bow", ["shot", "impact"]], ["3f. a pistol shot", "Pistol", ["flash", "smoke", "shake", "shot", "impact"]]]) {
    await step(label.slice(0, 2), async () => {
      T = await targets();
      if (T[weapon.toLowerCase()] === null) return fail(`${label}: the Bandit holds a ${weapon}`, armed);
      // a success by a lot, so a range or close-quarters modifier Foundry adds by itself still leaves a hit
      let s;
      try { s = await foeAttack(`> Attack: ${FOE} on ${setup.pc.token}, ${weapon}`, bigRoll(T[weapon.toLowerCase()]), { roll: missRoll(50) }, { shot: true }); }
      catch (e) { s = { error: String(e?.message ?? e).split("\n")[0] }; }
      if (s.error) { fail(`${label}: the shot was fired`, s); await diagnose(label, weapon); return; }
      check(!s.failedShot && s.r?.h?.winner === "attacker", `${label}: the set dice gave a hit`, s.failedShot ? "the shot failed (a modifier the test did not know)" : (textOf(s) || s.r?.h));
      expectPlay(label, await playsFor(keyOf(s)), { has, not: ["spark"], missed: false });
    });
  }
  await step("3e", async () => {
    T = await targets();
    if (T.bow === null) return;
    // 96 or more always fails (Core p. 151): Foundry adds point blank range by itself (+40 here, the second PC step)
    const s = await foeAttack(`> Attack: ${FOE} on ${setup.pc.token}, Bow`, 96, { roll: missRoll(50) }, { shot: true });
    if (s.error) return fail("3e. the missed shot was fired", s);
    check(s.failedShot || s.r?.h?.winner === "defender", "3e. the set dice gave a miss", textOf(s) || s.r?.h || s);
    expectPlay(`3e. a bow miss (${s.failedShot ? "the shot failed" : "a shield or the dice"})`, await playsFor(keyOf(s)), { has: ["shot"], not: ["impact", "blood"], missed: true });
  });
  await step("3g", async () => {
    T = await targets();
    const crit = await pcAttack(lowDouble(T.pcAttack), missRoll(T.foeBest), { defend: "Dodge" });
    if (crit.error) return fail("3g. the copy's Critical was rolled", crit);
    check(crit.a.critical && /Critical Wound/.test(textOf(crit)), "3g. the set dice gave a Critical Wound", textOf(crit) || crit.a);
    expectPlay("3g. a Critical Wound", await playsFor(keyOf(crit)), { has: ["swing", "impact", "crit", "shake"], not: ["blood"], missed: false });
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
        expectPlay("4a. a hidden attacker's blow", list, { has: ["impact"], not: ["swing", "shot"] });
        const b = list[0]?.plan?.find((x) => x.part === "blood");
        check(!b?.away, "4a. and its blood does not point back at it", b);
      }
      const hd = await pcAttack(hitRoll(T.pcAttack), missRoll(T.foeBest), { defend: "Dodge" });
      if (hd.error) fail("4b. the copy's blow on the hidden Bandit was rolled", hd);
      else expectPlay("4b. a blow on a hidden defender", await playsFor(keyOf(hd)), { skipped: "nothing to show" });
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
      `5. Fight effects add no wait to a fight (${Math.round(mean(times.on))} ms on, ${Math.round(mean(times.off))} ms off)`, times);
  });
  // ---------- 6. switched off ----------
  await step("6a", async () => {
    await ev(`game.settings.set("malus-narrator", "fightEffects", false)`, 15000);
    let off;
    try { T = await targets(); off = await pcAttack(hitRoll(T.pcAttack), missRoll(T.foeBest), { defend: "Dodge" }); }
    finally { await ev(`game.settings.set("malus-narrator", "fightEffects", true)`, 15000); }
    if (off.error) return fail("6a. the blow with Fight effects off was rolled", off);
    expectPlay("6a. Fight effects off", await playsFor(keyOf(off)), { skipped: "off" });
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
  const seen = consoleWatch.stop();
  const ours = seen.filter((e) => OURS.test(e));   // errors and warnings (Sequencer warns of a file it cannot find)
  check(!ours.length, "3. no console error or warning from the effects on another screen (the hidden login) through the whole fight", [...new Set(ours)].slice(0, 10));
  const rest = [...new Set(seen.filter((e) => !OURS.test(e) && !e.startsWith("warning: ")))];
  if (rest.length) info(`other console errors on the hidden login during the fight (not the effects'): ${rest.slice(0, 8).join(" | ")}`);
}

// CDP on the hidden login's page: a screenshot
function cdp(page, method, params = {}, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error(`CDP ${method} timeout`)); }, timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params }));
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id !== 1) return; clearTimeout(t); ws.close(); m.error ? reject(new Error(m.error.message)) : resolve(m.result); };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}
// the effects as they reach this (the hidden) login: Sequencer's own hook for an effect made on this screen
const watchHere = () => inPage(() => {
  window.__fxSeen = [];
  if (!window.__fxHooked) {
    window.__fxHooked = true;
    Hooks.on("createSequencerEffect", (e) => { try { window.__fxSeen.push({ at: Date.now(), file: String(e?.data?.file ?? e?.file ?? "?") }); } catch {} });
  }
  return true;
});
// the screen for the pictures: this page in front (a page Chrome counts as hidden pauses its muted videos, and JB2A's
// effects are videos), no window or panel over the map (the second PC step's pictures showed the Party ledger, a
// welcome dialog and the DM panel), put back after
const SHOT_CSS = "#interface, #sidebar, #hotbar, #players, #navigation, #controls, #notifications, #tooltip, #malus-vn, #malus-dm, #malus-dm-toggle, .application, .window-app, #dice-box, .dice-so-nice { visibility: hidden !important; }";
const screenFor = (on) => inPage(({ on, css }) => {
  document.getElementById("malus-fx-shot")?.remove();
  if (on) { const st = document.createElement("style"); st.id = "malus-fx-shot"; st.textContent = css; document.head.append(st); }
  return { visibility: document.visibilityState, focus: document.hasFocus() };
}, { on, css: SHOT_CSS });
// what Sequencer is drawing on this screen right now, and where the two tokens are (screen pixels, PIXI bounds)
const liveNow = (ids) => inPage((ids) => {
  const M = globalThis.Sequencer?.EffectManager;
  let list = [];
  try { list = M?.getEffects?.() ?? M?.effects ?? []; } catch {}
  const box = (o) => { try { const r = o.getBounds(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; } catch { return null; } };
  return {
    visibility: document.visibilityState,
    tokens: Object.fromEntries(ids.map((id) => [id, box(canvas.tokens.get(id))])),
    effects: [...list].map((e) => ({ file: String(e?.data?.file ?? "?"), box: box(e), alpha: Math.round(100 * Number(e?.worldAlpha ?? e?.alpha ?? 0)) / 100,
      shown: e?.visible !== false && e?.renderable !== false, playing: e?.mediaIsPlaying ?? null,
      t: e?.mediaCurrentTime ?? null, of: e?.mediaDuration ?? null })),
  };
}, ids);
async function burst(label, ids, fire) {
  const page = (await findGamePage()).page;
  try { await cdp(page, "Page.bringToFront"); } catch (e) { info(`7. ${label}: could not bring the hidden login to the front (${e.message})`); }
  const scr = await screenFor(true);
  info(`7. ${label}: the hidden login's page is ${scr.visibility}${scr.focus ? ", focused" : ""}`);
  await watchHere();
  const go = fire();
  const end = Date.now() + 30000;
  let seen = [];
  const files = [], moments = [];
  try {
    while (Date.now() < end && !seen.length) { await sleep(100); seen = await ev("window.__fxSeen", 3000).catch(() => []); }
    if (seen.length) {
      const t0 = Date.now();
      for (const ms of [250, 700, 1200, 1800]) {
        await sleep(Math.max(0, t0 + ms - Date.now()));
        try { moments.push({ ms, ...(await liveNow(ids)) }); } catch (e) { moments.push({ ms, error: e.message }); }
        try {
          const shot = await cdp(page, "Page.captureScreenshot", { format: "png" });
          const file = path.join(os.tmpdir(), `malus-effects-${label}-${ms}ms.png`);
          fs.writeFileSync(file, Buffer.from(shot.data, "base64"));
          files.push(file);
        } catch (e) { info(`7. ${label}: no screenshot (${e.message})`); }
      }
    }
  } finally { await screenFor(false).catch(() => {}); }
  const r = await go;
  seen = await ev("window.__fxSeen", 3000).catch(() => []);
  check(seen.length > 0, `7. ${label}: the effects reached another screen (this hidden login): ${seen.map((x) => x.file).join(", ") || "none"}`, seen);
  for (const m of moments) info(`7. ${label} at ${m.ms} ms: ${JSON.stringify(m)}`);
  // on screen: some effect drawn, not see-through, with its video running (pixels aside)
  const drawn = moments.flatMap((m) => (m.effects ?? []).map((e) => ({ ...e, ms: m.ms })))
    .filter((e) => e.shown && e.alpha > 0.05 && (e.box?.w ?? 0) > 10 && (e.playing === true || Number(e.t) > 0));
  check(drawn.length > 0, `7. ${label}: an effect was drawn and playing on this screen`, moments.map((m) => ({ ms: m.ms, effects: (m.effects ?? []).length, visibility: m.visibility })));
  // the sizes, for the build thread to judge: the swing against the gap between the tokens, a splash against the token hit
  const [a, d] = ids.map((id) => moments.find((m) => m.tokens?.[id])?.tokens?.[id]);
  if (a && d) {
    const gap = Math.hypot(a.x + a.w / 2 - (d.x + d.w / 2), a.y + a.h / 2 - (d.y + d.h / 2));
    const first = drawn.find((e) => /melee|slash|dagger|sword|claw|bite/i.test(e.file));
    const splash = drawn.find((e) => /liquid|splash/i.test(e.file));
    info(`7. ${label}: tokens ${a.w} and ${d.w} px wide, ${Math.round(gap)} px apart; the swing ${first ? `${first.box.w} x ${first.box.h} px (${(Math.max(first.box.w, first.box.h) / Math.max(1, gap)).toFixed(2)} x the gap)` : "not caught"}; the splash ${splash ? `${splash.box.w} px (${(splash.box.w / Math.max(1, d.w)).toFixed(2)} x the token it is on)` : "not caught"}`);
  }
  if (files.length) info(`7. ${label}: screenshots to look at: ${files.join(" ; ")}`);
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
      const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Ogre", as: OGRE, at: "centre", hidden: false, side: "hostile" }] } }));
      for (let i = 0; i < 20 && !(o = hub.tokens.find((t) => t.name === OGRE)); i++) await window.__ft.sleep(250);
      if (!o) return { error: `the Scene Maker put no "${OGRE}" on ${hub.name}: ${said}` };
    }
    await o.update({ x: ct.x - o.width * canvas.grid.size, y: ct.y - Math.round(((o.height - 1) * canvas.grid.size) / 2), hidden: false });
    return { id: o.id, size: [o.width, o.height], name: o.name };
  }, { pc: setup.pc, OGRE });
  if (ogre.error) { fail("7. a large creature for the second look", ogre.error); return; }
  info(`7. ${OGRE}: ${ogre.size.join(" x ")} squares, drawn ${JSON.stringify(await inPage((id) => { const t = canvas.tokens.get(id); return t ? { w: Math.round(t.w), h: Math.round(t.h), scale: [t.document.texture?.scaleX, t.document.texture?.scaleY] } : null; }, ogre.id))}`);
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
    .catch(() => info("WARNING: set Fight effects and the fight engine back on by hand (Malus Narrator settings)"));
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
