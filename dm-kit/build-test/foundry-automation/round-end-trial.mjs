// Issue #67 (map #60, "let the system do every rule it can"): a short trial of WFRP4e 10.1.2's round-end rules and
// four bugs #61 read in its code, in the Malus world, on sandbox tokens only, with Dustin's Gamemaster window and the
// hidden Claude login both online (it says so when only one GM is in). Brief: the issue itself; background
// project-files/research/foundry-automation/system-outside-attacks.md. Findings go to round-end-trial.md beside it.
// Everything runs in the hidden Claude login. It uses the sandbox hub only: four Core "Human" tokens cast by the Scene
// Maker ("Trial ..."), one sandbox copy for the XP card, and two test encounters it makes and ends itself.
//   0. durations outside a fight: a 1-round and a 6-second effect, then one minute of game time (#67 q6)
//   A. cards with no dialog in the way: Deafened given before any fight (bug 8), Bleeding, Poisoned, Ablaze, a plain
//      Fear status (bug 7: reminders per round), Blinded given in the fight (the countdown), a 1-round effect given in
//      the fight (q6); round by round: which login posts the cards, whether the pass throws, whether a macro can do what
//      a card's Apply button does (documents/message.js _onConditionScript, through the message's own onChatAction),
//      and whether an unpressed card does anything by itself
//   B. dialogs: Stunned and a real Fear; two rounds unanswered: which window opens them, whether they pile up, whether
//      they hold the round's cards and reminder back, whether ending the encounter closes them; a dialog in this login
//      is then answered by code to see what it let through
//   C. bug 10: a token whose actor carries a createToken script (a page counter) placed once: how often it runs
//   D. bug 1: an /exp card received for a sandbox copy, again, then again after this login is reloaded
//   then the sandbox's own reset (cast tokens off, copies back to their real sheets, the sandbox's date and encounters
//   back to the stocked start) and the scene that was active before.
// Dialogs left in the Gamemaster window are closed through the fight engine's own test call (closeTests). A closed
// test dialog leaves the script that opened it waiting for good, so the run says when that window wants a reload.
//   node dm-kit/build-test/foundry-automation/round-end-trial.mjs          (from the clone's top folder)
//   --keep          leave the sandbox as the trial left it (no reset)
//   --only A,D      run only these parts (0, A, B, C, D); the cleanup always runs
//   --reload        D reloads this login for real (by default the card is read fresh from its saved data, as a reload
//                   would load it: a real reload once left this login on the join page, PC step 2, 2026-11-25)
//   --cleanup       no trial: the sandbox reset alone (after a run that stopped before its own)
// Prints FACT / INFO lines, then the facts as one JSON line; exits 1 when a step could not run.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { fact, info, fail, finish, inPage, ev, table, reloadClaude, sleep, j } from "./lib.mjs";

// No name may start with another: the Scene Maker numbers a new token when a name on the scene starts with it
// ("Trial Fear" after "Trial Fear reminder" came out "Trial Fear 2" in the first PC step, 2026-11-25).
const N = { deaf: "Trial Deafened", cards: "Trial Conditions", remind: "Trial Reminder", fear: "Trial Fear", ct: "Trial createToken" };
const argv = process.argv.slice(2);
const KEEP = argv.includes("--keep"), RELOAD = argv.includes("--reload"), CLEANUP = argv.includes("--cleanup");
const onlyArg = argv.find((a) => a.startsWith("--only="))?.slice(7) ?? argv[argv.indexOf("--only") + 1];
const ONLY = argv.includes("--only") || argv.some((a) => a.startsWith("--only=")) ? new Set(String(onlyArg ?? "").toUpperCase().split(",").filter(Boolean)) : null;
const want = (p) => !ONLY || ONLY.has(p);
const WAIT = 7000;
const F = {};   // every fact, for the JSON line

// ---------------------------------------------------------------- in the page
function install() {
  const rt = (window.__rt = window.__rt ?? { msgs: [], errors: [] });
  rt.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  rt.hub = () => game.scenes.find((s) => s.getFlag("world", "sandboxFixed") === "hub");
  rt.tok = (name) => rt.hub()?.tokens.find((t) => t.name === name) ?? null;
  rt.strip = (h) => String(h ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  rt.since = (t) => rt.msgs.filter((m) => m.at >= t);
  rt.errSince = (t) => rt.errors.filter((e) => e.at >= t).map((e) => e.text);
  rt.dialogs = () => [...(foundry.applications.instances?.values?.() ?? [])].filter((a) => typeof a?.bypass === "function")
    .map((a) => ({ id: a.id, title: String(a.title ?? a.options?.window?.title ?? "").slice(0, 80), who: a.actor?.token?.name ?? a.actor?.name ?? null, uuid: a.actor?.uuid ?? null }));
  rt.snap = (name) => {
    const a = rt.tok(name)?.actor;
    if (!a) return null;
    return { name, wounds: Number(a.system?.status?.wounds?.value ?? 0), conds: a.effects.filter((e) => e.isCondition).map((e) => `${e.key}${Number.isFinite(e.conditionValue) ? " " + e.conditionValue : ""}`),
      other: a.effects.filter((e) => !e.isCondition).map((e) => e.name) };
  };
  // a duration in the shape this Foundry's ActiveEffect schema has
  rt.durKeys = () => Object.keys(CONFIG.ActiveEffect.documentClass.schema.fields.duration?.fields ?? {});
  rt.dur = (n, units) => (rt.durKeys().includes("units") ? { value: n, units } : (units === "rounds" ? { rounds: n } : { seconds: n }));
  rt.look = (name, id) => {
    const e = rt.tok(name)?.actor?.effects?.get(id);
    if (!e) return { gone: true };
    let live;
    try { live = JSON.parse(JSON.stringify(e.duration)); } catch { live = String(e.duration); }
    return { gone: false, source: e.toObject().duration, live, temporary: !!e.isTemporary };
  };
  // make an encounter the one this login views (the Apply button looks its combatant up in game.combat)
  rt.view = async (c) => {
    const how = [];
    try { await c.activate(); how.push("activate"); } catch (e) { how.push(`activate threw: ${String(e?.message ?? e).slice(0, 60)}`); }
    for (let i = 0; i < 8 && game.combat?.id !== c.id; i++) await rt.sleep(250);
    if (game.combat?.id !== c.id) { try { ui.combat.viewed = c; how.push("ui.combat.viewed"); } catch {} }
    if (game.combat?.id !== c.id) { try { await ui.combat?.initialize?.({ combat: c }); how.push("ui.combat.initialize"); } catch {} }
    return { viewed: game.combat?.id === c.id, how: how.join(", ") };
  };
  rt.encounter = (c) => (c ? { id: c.id, name: c.name || null, scene: c.scene?.name ?? null, started: !!c.started, combatants: c.combatants.size,
    active: !!c.active, sandbox: !!(c.getFlag?.("world", "sandbox") ?? c.getFlag?.("world", "tutorialCopy")), trial: c.getFlag?.("world", "roundTrial") ?? null } : null);
  rt.ownerOf = (doc) => {
    const lib = globalThis.warhammer?.utility?.getActiveDocumentOwner;
    if (typeof lib === "function") { try { return lib(doc)?.name ?? null; } catch {} }
    const players = game.users.contents.filter((u) => u.active && u.role <= 2);
    return (players.find((u) => u.character?.id === doc.id) ?? players.find((u) => doc.testUserPermission(u, "OWNER"))
      ?? game.users.contents.filter((u) => u.active).find((u) => u.isGM))?.name ?? null;
  };
  if (!window.__rtHooked) {
    window.__rtHooked = true;
    Hooks.on("createChatMessage", (m) => {
      try {
        rt.msgs.push({ id: m.id, at: Date.now(), author: m.author?.name ?? null, alias: m.speaker?.alias ?? null, type: m.type,
          whisper: (m.whisper ?? []).length, card: /data-action="conditionScript"/.test(m.content ?? ""),
          cond: /data-cond-id="([^"]+)"/.exec(m.content ?? "")?.[1] ?? null, text: rt.strip(m.content).slice(0, 90) });
      } catch {}
    });
    const push = (text) => { try { rt.errors.push({ at: Date.now(), text: String(text).slice(0, 300) }); } catch {} };
    window.addEventListener("error", (e) => push(e?.error?.stack ?? e?.message ?? e));
    window.addEventListener("unhandledrejection", (e) => push(`unhandled: ${e?.reason?.stack ?? e?.reason}`));
    const ce = console.error.bind(console);
    console.error = (...a) => { push(a.map((x) => x?.stack ?? (typeof x === "string" ? x : (() => { try { return JSON.stringify(x); } catch { return String(x); } })())).join(" ")); ce(...a); };
  }
  return true;
}

function who() {
  const gms = game.users.contents.filter((u) => u.active && u.isGM);
  return { list: game.users.contents.filter((u) => u.isGM).map((u) => `${u.name}${u.active ? " (online)" : ""}`), activeGM: game.users.activeGM?.name ?? null,
    firstGM: gms[0]?.name ?? null, self: game.user.name, gmsOnline: gms.map((u) => u.name), fear: game.i18n.localize("CHAT.Fear") };
}

async function setup(N) {
  const rt = window.__rt, hub = rt.hub();
  if (!hub) return { error: "no sandbox hub (the Sandbox setup build makes it)" };
  const prev = game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null;
  if (game.scenes.active?.id !== hub.id) {
    await hub.activate();
    for (let i = 0; i < 60 && !game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await rt.sleep(250);
    await rt.sleep(1500);
  }
  for (let i = 0; i < 80 && !(canvas.ready && canvas.scene?.id === hub.id); i++) await rt.sleep(250);
  const others = game.combats.filter((c) => c.scene?.id === hub.id && !c.getFlag("world", "roundTrial") && (c.started || c.combatants.size));
  if (others.length) return { error: `an encounter is already on the tracker on ${hub.name}: end it there first, then run this again`, prev };
  for (const c of game.combats.filter((c) => c.getFlag("world", "roundTrial"))) await c.delete();   // this trial's own leftovers only
  const names = [N.deaf, N.cards, N.remind, N.fear];
  const cx = Math.round(hub.width / 2), y = Math.min(hub.height - 200, Math.round(hub.height / 2) + 300);
  for (const [i, n] of names.entries()) {
    let t = rt.tok(n);
    if (!t) {
      const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Human", as: n, at: "centre", hidden: false, side: "hostile" }] } }));
      for (let k = 0; k < 20 && !(t = rt.tok(n)); k++) await rt.sleep(250);
      if (!t) return { error: `the Scene Maker put no "${n}" on ${hub.name}: ${said.slice(0, 200)}`, prev };
    }
    await t.update({ x: cx - 300 + i * 150, y, hidden: false });
  }
  return { prev, hub: { id: hub.id, name: hub.name }, durKeys: rt.durKeys(),
    tokens: names.map((n) => { const t = rt.tok(n); return { name: n, id: t.id, uuid: t.actor?.uuid, linked: !!t.actorLink, base: t.actorId, owner: rt.ownerOf(t.actor) }; }) };
}

// 0. durations outside any encounter
async function phase0(N) {
  const rt = window.__rt, a = rt.tok(N.deaf).actor;
  const noFight = !game.combat, shown = rt.encounter(game.combat);
  const made = await a.createEmbeddedDocuments("ActiveEffect", [
    { name: "Trial: 1 round (no fight)", img: "icons/svg/clockwork.svg", duration: rt.dur(1, "rounds") },
    { name: "Trial: 6 seconds (no fight)", img: "icons/svg/clockwork.svg", duration: rt.dur(6, "seconds") }]);
  // the answer does not keep the order asked for (PC step 2): find each by its name
  const r1 = made.find((e) => e.name.includes("1 round")), s6 = made.find((e) => e.name.includes("6 seconds"));
  const before = { round: rt.look(N.deaf, r1.id), seconds: rt.look(N.deaf, s6.id) };
  const t0 = game.time.worldTime, m0 = Date.now();
  await game.time.advance(60);
  await rt.sleep(5000);
  return { noFight, shown, roundTime: CONFIG.time?.roundTime ?? null, moved: game.time.worldTime - t0, before,
    after: { round: rt.look(N.deaf, r1.id), seconds: rt.look(N.deaf, s6.id) }, msgs: rt.since(m0), errors: rt.errSince(m0) };
}

// A. the encounter with cards and no dialog
async function phaseA(N) {
  const rt = window.__rt, hub = rt.hub();
  const T1 = rt.tok(N.deaf), T2 = rt.tok(N.cards), T3 = rt.tok(N.remind);
  // bug 8 is Deafened given while no encounter exists. The sandbox keeps an idle encounter that this login views (PC
  // step 2), so for this one call game.combat answers null here, as on a scene with none; then it is put back.
  const shown = rt.encounter(game.combat), own = Object.getOwnPropertyDescriptor(game, "combat");
  let hidden = false;
  try { Object.defineProperty(game, "combat", { value: null, configurable: true }); hidden = game.combat === null; } catch {}
  try { await T1.actor.addCondition("deafened"); }
  finally { try { if (own) Object.defineProperty(game, "combat", own); else delete game.combat; } catch {} }
  const d = T1.actor.hasCondition("deafened");
  const deaf = { shownBefore: shown, noFightWhenGiven: hidden, restored: rt.encounter(game.combat)?.id === shown?.id,
    flagsWfrp4e: d?.flags?.wfrp4e !== undefined, roundReceived: d?.flags?.wfrp4e?.roundReceived ?? null };
  for (const c of ["bleeding", "poisoned", "ablaze"]) await T2.actor.addCondition(c);
  await T3.actor.createEmbeddedDocuments("ActiveEffect", [{ name: "Fear (trial status, no scripts)", img: "systems/wfrp4e/icons/conditions/fear.png",
    statuses: ["fear"], flags: { wfrp4e: { fearName: "Trial source" } } }]);
  const m0 = Date.now();
  const combat = await Combat.create({ scene: hub.id, active: true, flags: { world: { roundTrial: "A" } } });
  const made = await combat.createEmbeddedDocuments("Combatant", [T1, T2, T3].map((t) => ({ tokenId: t.id, sceneId: hub.id, actorId: t.actorId })));
  for (const [i, c] of made.entries()) await combat.setInitiative(c.id, [30, 20, 10][i]);
  const view = await rt.view(combat);
  await combat.startCombat();
  await rt.sleep(2500);
  await T3.actor.addCondition("blinded");
  const b = T3.actor.hasCondition("blinded");
  const [r1] = await T3.actor.createEmbeddedDocuments("ActiveEffect", [{ name: "Trial: 1 round (in a fight)", img: "icons/svg/clockwork.svg", duration: rt.dur(1, "rounds") }]);
  return { deaf, blinded: { roundReceived: b?.flags?.wfrp4e?.roundReceived ?? null }, combat: combat.id, round: combat.round,
    turns: combat.turns.map((t) => t.name), viewed: game.combat?.id === combat.id, view, r1: r1.id, r1now: rt.look(N.remind, r1.id),
    msgs: rt.since(m0), errors: rt.errSince(m0), snaps: [N.deaf, N.cards, N.remind].map(rt.snap) };
}

// one round forward on an encounter, and what followed in this login
async function nextRound({ combatId, names, look, wait }) {
  const rt = window.__rt, c = game.combats.get(combatId);
  const m0 = Date.now();
  await c.nextRound();
  await rt.sleep(wait);
  return { round: c.round, msgs: rt.since(m0), errors: rt.errSince(m0), dialogs: rt.dialogs(), snaps: names.map(rt.snap),
    look: look ? rt.look(look.name, look.id) : null };
}

// what a macro can do in place of a card's Apply button: the message's own click handler, with the card's data
async function pressCards({ ids, name }) {
  const rt = window.__rt, out = [];
  for (const id of ids) {
    const m = game.messages.get(id);
    const html = String(m?.content ?? "");
    const comb = /data-combatant-id="([^"]+)"/.exec(html)?.[1], cond = /data-cond-id="([^"]+)"/.exec(html)?.[1];
    const before = rt.snap(name)?.wounds, viewed = rt.encounter(game.combat);
    const m0 = Date.now();
    let threw = null;
    try { m.onChatAction(new MouseEvent("click"), { dataset: { action: "conditionScript", combatantId: comb, condId: cond } }); }
    catch (e) { threw = String(e?.message ?? e); }
    await rt.sleep(3500);
    out.push({ cond, before, viewed: viewed?.trial ?? viewed?.id ?? null, after: rt.snap(name)?.wounds, threw, card: rt.strip(game.messages.get(id)?.content).slice(0, 120),
      buttonLeft: /data-action="conditionScript"/.test(game.messages.get(id)?.content ?? ""), errors: rt.errSince(m0), dialogs: rt.dialogs().length });
  }
  return out;
}

async function drop({ name, cond }) { const a = window.__rt.tok(name)?.actor; await a?.removeCondition(cond); return window.__rt.snap(name); }

async function endCombat({ combatId, names }) {
  const rt = window.__rt, c = game.combats.get(combatId);
  const m0 = Date.now();
  if (c) await c.delete();
  await rt.sleep(4000);
  return { msgs: rt.since(m0), errors: rt.errSince(m0), dialogs: rt.dialogs(), snaps: names.map(rt.snap) };
}

// B. the encounter with dialogs: Stunned on the card token, a real Fear (as applyFear makes it, without its first dialog)
async function phaseB(N) {
  const rt = window.__rt, hub = rt.hub();
  const T2 = rt.tok(N.cards), T4 = rt.tok(N.fear);
  await T2.actor.addCondition("stunned");
  const fear = foundry.utils.duplicate(game.wfrp4e.config.systemItems.fear);
  fear.system.SL.target = 2;
  foundry.utils.setProperty(fear, "flags.wfrp4e.fearName", "Trial source");
  await T4.actor.createEmbeddedDocuments("Item", [fear], { condition: true });
  const realFear = { item: T4.actor.items.filter((i) => i.type === "extendedTest").map((i) => i.name),
    asCondition: !!T4.actor.hasCondition("fear"), applied: T4.actor.appliedEffects?.filter?.((e) => e.statuses?.has?.("fear")).length ?? null };
  const m0 = Date.now();
  const combat = await Combat.create({ scene: hub.id, active: true, flags: { world: { roundTrial: "B" } } });
  const made = await combat.createEmbeddedDocuments("Combatant", [T2, T4].map((t) => ({ tokenId: t.id, sceneId: hub.id, actorId: t.actorId })));
  for (const [i, c] of made.entries()) await combat.setInitiative(c.id, [20, 10][i]);
  const view = await rt.view(combat);
  await combat.startCombat();
  await rt.sleep(2500);
  return { combat: combat.id, turns: combat.turns.map((t) => t.name), view, realFear, msgs: rt.since(m0), errors: rt.errSince(m0), dialogs: rt.dialogs(),
    snaps: [N.cards, N.fear].map(rt.snap) };
}

// answer this login's oldest test dialog as its Roll button would, and see what that lets through
async function answerOne({ names, wait }) {
  const rt = window.__rt;
  const apps = [...(foundry.applications.instances?.values?.() ?? [])].filter((a) => typeof a?.bypass === "function");
  if (!apps.length) return { none: true };
  const app = apps[0], m0 = Date.now(), was = { who: app.actor?.token?.name ?? app.actor?.name, title: String(app.title ?? "").slice(0, 80) };
  let how = "submit";
  try { await app.constructor.submit.call(app, null); }
  catch (e) {
    how = `submit threw (${String(e?.message ?? e).slice(0, 80)}), button`;
    try { app.element?.querySelector?.("button[type=submit], button[data-action=submit]")?.click(); } catch {}
  }
  await rt.sleep(wait);
  return { was, how, msgs: rt.since(m0), errors: rt.errSince(m0), dialogs: rt.dialogs(), snaps: names.map(rt.snap) };
}

async function closeHere() {
  let n = 0;
  for (const app of [...(foundry.applications.instances?.values?.() ?? [])]) {
    if (typeof app?.bypass === "function" && /^Trial /.test(app.actor?.token?.name ?? app.actor?.name ?? "")) { try { await app.close(); n++; } catch {} }
  }
  return n;
}

// C. bug 10: an unlinked token of the trial's base actor, its delta carrying an effect with a createToken script
async function phaseC(N) {
  const rt = window.__rt, hub = rt.hub(), T1 = rt.tok(N.deaf);
  const base = game.actors.get(T1.actorId);
  window.__malusCT = 0;
  const eff = { _id: foundry.utils.randomID(), name: "Trial: createToken counter", img: "icons/svg/aura.svg",
    system: { scriptData: [{ label: "Trial counter", trigger: "createToken", script: "window.__malusCT = (window.__malusCT ?? 0) + 1;" }] } };
  const td = (await base.getTokenDocument({ x: T1.x, y: T1.y + 200, name: N.ct, hidden: false, actorLink: false }, { parent: hub })).toObject();
  td.delta = { ...(td.delta ?? {}), effects: [eff] };
  const m0 = Date.now();
  const [t] = await hub.createEmbeddedDocuments("Token", [td]);
  await rt.sleep(3500);
  const e = t?.actor?.effects?.find((x) => x.name === eff.name);
  return { ran: window.__malusCT, effectThere: !!e, scripts: e?.system?.scriptData?.length ?? 0, errors: rt.errSince(m0) };
}

// D. bug 1: the XP card, for a sandbox copy
async function xpCard() {
  const rt = window.__rt, hub = rt.hub();
  const C = game.actors.find((a) => a.type === "character" && a.getFlag("world", "tutorialCopy"));
  if (!C) return { error: "no sandbox copy" };
  let ct = hub.tokens.find((t) => t.actorId === C.id);
  if (!ct) {
    const td = await C.getTokenDocument({ x: Math.round(hub.width / 2) - 300, y: Math.round(hub.height / 2), hidden: false }, { parent: hub });
    [ct] = await hub.createEmbeddedDocuments("Token", [td.toObject()]);
    await rt.sleep(1500);
  }
  const reason = `Round-end trial (#67) ${Date.now().toString(36)}`;
  CONFIG.ChatMessage.dataModels.xp.createXPMessage(5, reason);
  let m;
  for (let i = 0; i < 40 && !(m = game.messages.contents.findLast((x) => x.type === "xp" && x.system?.reason === reason)); i++) await rt.sleep(250);
  if (!m) return { error: "no XP card was posted" };
  return { copy: C.name, actor: C.id, token: ct.id, msg: m.id, xp: Number(C.system.details.experience.total) };
}

async function receive({ msg, token, actor, fresh }) {
  const rt = window.__rt, m = game.messages.get(msg), A = game.actors.get(actor);
  if (!m || !A) return { error: "the XP card or the copy is gone" };
  // fresh: the card as a reload would load it, from its saved data (this page's own list of who took it is dropped)
  let freshNote = null;
  if (fresh) { try { m.reset(); freshNote = `read fresh: receivedBy ${(m.system?.receivedBy ?? []).length}`; } catch (e) { freshNote = `reset threw: ${String(e?.message ?? e).slice(0, 60)}`; } }
  for (let i = 0; i < 40 && !(canvas.ready && canvas.tokens?.get(token)); i++) await rt.sleep(250);
  const t = canvas.tokens?.get(token);
  let how = "targeted on the canvas";
  try { canvas.tokens.setTargets([token], { mode: "replace" }); } catch { try { t?.setTarget(true, { releaseOthers: true, groupSelection: false }); } catch {} }
  const targeted = [...(game.user.targets ?? [])].some((x) => x.id === token);
  const util = globalThis.warhammer?.utility, old = util?.targetsWithFallback;
  if (!targeted) {
    how = "the card's own handler, its target list handed the copy";
    try { util.targetsWithFallback = () => [A]; } catch {}
    if (util?.targetsWithFallback === old) how = "no target could be set";
  }
  const before = Number(A.system.details.experience.total), m0 = Date.now();
  let threw = null;
  if (how !== "no target could be set") {
    try { m.onChatAction(new MouseEvent("click"), { dataset: { action: "receive" } }); } catch (e) { threw = String(e?.message ?? e); }
  }
  await rt.sleep(4000);
  if (!targeted && old) { try { util.targetsWithFallback = old; } catch {} }
  try { canvas.tokens.setTargets([], { mode: "replace" }); } catch {}
  return { how, freshNote, before, after: Number(game.actors.get(actor).system.details.experience.total), localReceivedBy: (m.system?.receivedBy ?? []).length,
    savedReceivedBy: (game.messages.get(msg)?._source?.system?.receivedBy ?? []).length, threw, errors: rt.errSince(m0), lines: rt.since(m0).map((x) => x.text).slice(0, 3) };
}

async function sweep({ prev }) {
  const rt = window.__rt;
  for (const c of game.combats.filter((c) => c.getFlag("world", "roundTrial"))) { try { await c.delete(); } catch {} }
  const left = rt.hub()?.tokens.filter((t) => /^Trial /.test(t.name)).map((t) => t.name) ?? [];
  return { left, combats: game.combats.filter((c) => c.getFlag("world", "roundTrial")).length, active: game.scenes.active?.name ?? null, prev };
}

async function leftovers() {
  const hub = window.__rt.hub();
  return { tokens: hub?.tokens.filter((t) => /^Trial /.test(t.name)).map((t) => t.name) ?? [], combats: game.combats.filter((c) => c.getFlag("world", "roundTrial")).length };
}

async function resetSandbox() { return String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })); }

async function afterReset({ copy }) {
  const rt = window.__rt, hub = rt.hub();
  const C = game.actors.get(copy), real = game.actors.get(C?.getFlag("world", "tutorialOf"));
  return { left: hub?.tokens.filter((t) => /^Trial /.test(t.name)).map((t) => t.name) ?? [], combats: game.combats.filter((c) => c.getFlag("world", "roundTrial")).length,
    copyXP: C ? Number(C.system.details.experience.total) : null, realXP: real ? Number(real.system.details.experience.total) : null };
}

async function backTo({ id }) {
  const s = game.scenes.get(id);
  if (!s || game.scenes.active?.id === id) return game.scenes.active?.name ?? null;
  await s.activate();
  for (let i = 0; i < 60 && game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await new Promise((r) => setTimeout(r, 250));
  return game.scenes.active?.name ?? null;
}

// ---------------------------------------------------------------- the run
const kinds = (msgs, fearAlias) => ({
  cards: msgs.filter((m) => m.card).map((m) => `${m.cond} by ${m.author}`),
  reminders: msgs.filter((m) => m.alias === fearAlias).map((m) => m.author),
  other: msgs.filter((m) => !m.card && m.alias !== fearAlias).map((m) => `${m.author}${m.whisper ? " (whisper)" : ""}: ${m.text}`),
});
const say = (id, r, fearAlias) => {
  const k = kinds(r.msgs ?? [], fearAlias);
  fact(id, `cards posted: ${k.cards.length}${k.cards.length ? ` (${k.cards.join(", ")})` : ""}; Fear reminders: ${k.reminders.length}${k.reminders.length ? ` (by ${k.reminders.join(", ")})` : ""}`);
  if (k.other.length) fact(id, `other chat: ${k.other.slice(0, 6).join(" | ")}`);
  if (r.dialogs) fact(id, `test dialogs open in this login: ${r.dialogs.length}${r.dialogs.length ? ` (${r.dialogs.map((d) => `${d.who}: ${d.title}`).join("; ")})` : ""}`);
  if (r.errors?.length) fact(id, `errors in this login: ${r.errors.slice(0, 4).join(" || ")}`);
  if (r.snaps) fact(id, `tokens: ${r.snaps.filter(Boolean).map((s) => `${s.name} W${s.wounds} [${s.conds.join(", ")}]`).join("; ")}`);
  return k;
};
const closeThere = async (uuid) => { try { return await ev(`MalusFight.ask("closeTests", ${JSON.stringify({ actorUuid: uuid })})`, 30000); } catch (e) { return `(${e.message})`; } };

const s = await table();
info(`world ${s.world}; this login ${s.self}; GMs in: ${s.gms.join(", ")}; players in: none; active scene: ${s.active?.name ?? "none"}`);
// workflow rule 4: a world backup before the world is changed (World CLI's own live copy, the five newest kept); found
// from the clone's top folder, as dm-kit is a link on the PC
try {
  const { backupWorld } = await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href);
  const b = backupWorld();
  info(`world backup ${b.path} (${b.files} files, a live copy)`);
} catch (e) { console.log(`FAIL no world backup, so the trial does not start (${e.message})`); process.exit(1); }
await inPage(install);
const W = await inPage(who);
F.who = W;
fact("0.u", `GM users ${W.list.join(", ")}; game.users.activeGM = ${W.activeGM}; first online GM in the list = ${W.firstGM}; this login = ${W.self}`);
if (W.gmsOnline.length < 2) info("only one GM login is online: the window questions are answered for this login alone");
let engine = null;
try { engine = await ev(`MalusFight.ask("state")`, 20000); } catch (e) { engine = { error: e.message }; }
F.engineWindow = engine?.user ?? engine?.error ?? null;
info(`the fight engine's test call answers from the window of ${engine?.user ?? `nobody (${engine?.error})`}: dialogs there are closed through it`);

let S = null, A = {}, B = {}, uuids = [];
try {
  // what an earlier run left (a run that stopped before its own reset): the sandbox's own reset first
  const lo = await inPage(leftovers);
  if (lo.tokens.length || lo.combats) {
    info(`an earlier run left ${lo.tokens.join(", ") || "no tokens"} and ${lo.combats} trial encounter(s): the sandbox reset runs first`);
    const rs = await inPage(resetSandbox, null, 240000);
    info(`sandbox reset: ${rs.split("\n").slice(0, 5).join(" | ")}`);
    const lo2 = await inPage(leftovers);
    if (lo2.tokens.length || lo2.combats) { fail("the reset left trial tokens or encounters", lo2); throw new Error("setup"); }
  }
  if (CLEANUP) { info("--cleanup: no trial, only the cleanup below"); throw new Error("setup"); }
  if (ONLY) info(`--only: parts ${[...ONLY].join(", ")}`);
  S = await inPage(setup, N, 120000);
  if (S.error) { fail("setup", S.error); throw new Error("setup"); }
  F.setup = S;
  uuids = S.tokens.map((t) => t.uuid);
  info(`on ${S.hub.name}: ${S.tokens.map((t) => `${t.name} (${t.linked ? "linked" : "unlinked"}, owner-only scripts run in ${t.owner})`).join("; ")}; effect duration fields: ${S.durKeys.join(", ")}`);

  // 0
  if (want("0")) {
    const P0 = await inPage(phase0, N, 60000);
    F.phase0 = P0;
    fact("0.d", `no encounter: ${P0.noFight}${P0.shown ? ` (this login views ${j(P0.shown)})` : ""}; game time moved ${P0.moved} s (a round is ${P0.roundTime} s)`);
    fact("0.d", `1-round effect before: ${j(P0.before.round)}; after: ${j(P0.after.round)}`);
    fact("0.d", `6-second effect before: ${j(P0.before.seconds)}; after: ${j(P0.after.seconds)}`);
    if (P0.errors.length) fact("0.d", `errors: ${P0.errors.slice(0, 3).join(" || ")}`);
  }

  // A
  if (want("A")) {
    A.start = await inPage(phaseA, N, 60000);
    F.A = A;
    const dz = A.start.deaf;
    fact("A.0", `Deafened given while game.combat answered null: ${dz.noFightWhenGiven} (this login viewed ${j(dz.shownBefore)} before, and again after: ${dz.restored}); its flags.wfrp4e exists: ${dz.flagsWfrp4e}; roundReceived: ${dz.roundReceived}`);
    fact("A.0", `encounter A: order ${A.start.turns.join(", ")}; round ${A.start.round}; this login views it: ${A.start.viewed} (${A.start.view?.how}); Blinded given in round 1, roundReceived ${A.start.blinded.roundReceived}`);
    say("A.0", A.start, W.fear);
    const namesA = [N.deaf, N.cards, N.remind];
    const look = { name: N.remind, id: A.start.r1 };
    let pressed = false;
    for (let r = 2; r <= 5; r++) {
      const R = await inPage(nextRound, { combatId: A.start.combat, names: namesA, look, wait: WAIT }, 60000);
      A[`r${r}`] = R;
      say(`A.r${R.round}`, R, W.fear);
      fact(`A.r${R.round}`, `1-round effect given in round 1: ${j(R.look)}`);
      const cards = (R.msgs ?? []).filter((m) => m.card);
      if (!pressed && cards.length) {
        const P = await inPage(pressCards, { ids: cards.map((m) => m.id), name: N.cards }, 60000);
        A.pressed = P;
        pressed = true;
        for (const p of P) fact(`A.r${R.round}`, `Apply by macro, ${p.cond} (this login views encounter ${p.viewed}): Wounds ${p.before} -> ${p.after}; threw: ${p.threw ?? "no"}; the card now reads "${p.card}"${p.buttonLeft ? " (button still there)" : ""}; dialogs opened here: ${p.dialogs}${p.errors.length ? `; errors: ${p.errors.slice(0, 2).join(" || ")}` : ""}`);
        // the next round's set is left unpressed
      } else if (pressed) {
        const w0 = R.snaps.find((x) => x?.name === N.cards)?.wounds;
        await sleep(5000);
        const again = await inPage((n) => window.__rt.snap(n), N.cards);
        A.unpressed = { cards: cards.length, before: w0, after: again?.wounds };
        fact(`A.r${R.round}`, `${cards.length} cards left unpressed: Wounds ${w0} -> ${again?.wounds} after 5 more seconds`);
        break;
      } else if (!cards.length && R.snaps.find((x) => x?.name === N.deaf)?.conds.some((c) => c.startsWith("deafened"))) {
        const D = await inPage(drop, { name: N.deaf, cond: "deafened" });
        A.deafDropped = D;
        fact(`A.r${R.round}`, `no cards: Deafened taken off ${N.deaf} by hand for the next round (${j(D?.conds)})`);
      }
    }
    A.end = await inPage(endCombat, { combatId: A.start.combat, names: namesA }, 30000);
    say("A.end", A.end, W.fear);
  }

  // B
  if (want("B")) {
    B.start = await inPage(phaseB, N, 60000);
    F.B = B;
    fact("B.0", `real Fear on ${N.fear}: item ${j(B.start.realFear.item)}; counts as the "fear" condition on the actor: ${B.start.realFear.asCondition}; applied fear effects: ${B.start.realFear.applied}`);
    fact("B.0", `encounter B: order ${B.start.turns.join(", ")}; this login views it: ${B.start.view?.viewed} (${B.start.view?.how})`);
    say("B.0", B.start, W.fear);
    const namesB = [N.cards, N.fear];
    for (let r = 2; r <= 3; r++) {
      const R = await inPage(nextRound, { combatId: B.start.combat, names: namesB, look: null, wait: WAIT }, 60000);
      B[`r${r}`] = R;
      say(`B.r${R.round}`, R, W.fear);
    }
    if ((B.r3?.dialogs ?? []).length) {
      B.answered = await inPage(answerOne, { names: namesB, wait: WAIT }, 60000);
      fact("B.ans", `answered this login's oldest dialog (${B.answered.was?.who}: ${B.answered.was?.title}) by ${B.answered.how}; after it:`);
      say("B.ans", B.answered, W.fear);
    } else fact("B.ans", "no dialog in this login to answer");
    B.end = await inPage(endCombat, { combatId: B.start.combat, names: namesB }, 30000);
    say("B.end", B.end, W.fear);
    B.closedHere = await inPage(closeHere);
    B.closedThere = {};
    for (const t of S.tokens) B.closedThere[t.name] = await closeThere(t.uuid);
    fact("B.end", `after the encounter ended: closed ${B.closedHere} trial dialog(s) still open in this login; through the engine's window (${F.engineWindow}): ${j(B.closedThere)}`);
    F.gmWindowHeld = Object.values(B.closedThere).reduce((n, x) => n + (Number(x) || 0), 0);
  }

  // C
  if (want("C")) {
    const C = await inPage(phaseC, N, 30000);
    F.C = C;
    fact("C", `createToken script ran ${C.ran} time(s) for one token placed by this login (the effect is on the token's actor: ${C.effectThere}, ${C.scripts} script)${C.errors.length ? `; errors: ${C.errors.slice(0, 2).join(" || ")}` : ""}`);
  }

  // D
  if (want("D")) {
    const X = await inPage(xpCard, null, 30000);
    F.D = { card: X };
    if (X.error) fail("D. the XP card", X.error);
    else {
      const r1 = await inPage(receive, X, 30000);
      const r2 = await inPage(receive, X, 30000);
      F.D.first = r1; F.D.second = r2;
      fact("D.1", `${X.copy}: Receive (${r1.how}): XP ${r1.before} -> ${r1.after}; receivedBy here ${r1.localReceivedBy}, saved ${r1.savedReceivedBy}${r1.errors.length ? `; errors here: ${r1.errors.slice(0, 2).join(" || ")}` : ""}`);
      fact("D.2", `Receive again, same page: XP ${r2.before} -> ${r2.after}; ${r2.lines.join(" | ") || "no chat line"}`);
      if (RELOAD) {
        if (!(await reloadClaude(S.hub.id))) fail("D.3 the hidden login did not come back after a reload");
        else {
          await inPage(install);
          const r3 = await inPage(receive, X, 30000);
          F.D.afterReload = r3;
          fact("D.3", `after reloading this login, Receive again: XP ${r3.before} -> ${r3.after}; receivedBy saved on the card: ${r3.savedReceivedBy}`);
        }
      } else {
        const r3 = await inPage(receive, { ...X, fresh: true }, 30000);
        F.D.fresh = r3;
        fact("D.3", `the card read fresh from its saved data, as a reload loads it (${r3.freshNote}), Receive again: XP ${r3.before} -> ${r3.after}; ${r3.lines.join(" | ") || "no chat line"}${r3.errors.length ? `; errors here: ${r3.errors.slice(0, 1).join(" || ")}` : ""}`);
      }
    }
  }
} catch (e) {
  if (e.message !== "setup") fail("the trial stopped", e.message);
} finally {
  // the cleanup always runs, in a page that is in the world (a reload can leave it on the join page: lib.mjs joins again)
  try {
    let up = false;
    try { up = await ev("!!(globalThis.game?.ready && game.combats)", 5000); } catch {}
    if (!up) {
      info("this login is not in the world before the cleanup: it is reloaded and joined again first");
      if (!(await reloadClaude())) throw new Error("the hidden login is not in the world, so the sandbox was not reset: once it is back, run this again with --cleanup");
    }
    await inPage(install);
    const left = await inPage(closeHere);
    if (left) info(`closed ${left} trial dialog(s) left in this login`);
    // a closed dialog leaves its script waiting in this page: reload it unless D already did after B
    if ((left || Number(B.closedHere) > 0) && !F.D?.afterReload) {
      const back = await reloadClaude();
      info(back ? "reloaded this login, so no trial script is left waiting in it" : "this login did not come back after a reload: the next PC test reloads it");
      if (back) await inPage(install);
    }
    if (B.closedThere === undefined && uuids.length) {
      const there = {};
      for (const u of uuids) there[u] = await closeThere(u);
      F.gmWindowHeld = Object.values(there).reduce((n, x) => n + (Number(x) || 0), 0);
      info(`closed through the engine's window: ${j(there)}`);
    }
    const sw = await inPage(sweep, { prev: S?.prev ?? null }, 60000);
    if (!KEEP) {
      const rs = await inPage(resetSandbox, null, 240000);
      info(`sandbox reset: ${rs.split("\n").slice(0, 5).join(" | ")}`);
      const ar = await inPage(afterReset, { copy: F.D?.card?.actor ?? null }, 30000);
      F.after = ar;
      fact("end", `after the reset: trial tokens left ${ar.left.length ? ar.left.join(", ") : "none"}; trial encounters left ${ar.combats}${ar.copyXP !== null ? `; the copy's XP ${ar.copyXP} (its real sheet ${ar.realXP})` : ""}`);
      if (ar.left.length || ar.combats) fail("the reset left trial tokens or encounters on the hub", ar);
    } else info(`--keep: the sandbox is left as the trial left it (trial tokens: ${sw.left.join(", ") || "none"})`);
    if (S?.prev?.id) info(`the table is back on ${await inPage(backTo, { id: S.prev.id }, 60000)}`);
    if (F.gmWindowHeld > 0 && F.engineWindow && F.engineWindow !== s.self)
      info(`the Gamemaster window (${F.engineWindow}) held ${F.gmWindowHeld} trial dialog(s): their scripts wait for good, so reload it (node dm-kit/build-test/reload-gm/reload-gm.mjs)`);
  } catch (e) { fail("the cleanup", e.message); }
}

console.log("\n----- the facts, as one line -----");
// the chat lists are in the FACT lines above; the line keeps the rest
console.log(JSON.stringify(F, (k, v) => (k === "msgs" ? undefined : v)));
finish("trial");
