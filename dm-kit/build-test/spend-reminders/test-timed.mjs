// Spend reminders (issue #99 Build 2, brief project-files/briefs/spend-reminders.md, "Build 2"): the two timed Resolve
// uses by a button, the real test in Foundry, for the PC step. Build 1's checks are test-spend.mjs, run beside it.
// Run from the clone's top folder with no player in the game, after the push is in and every GM window reloaded
// (reload-gm.mjs):
//   node dm-kit/build-test/spend-reminders/test-timed.mjs           all checks, then the sandbox reset
//   node dm-kit/build-test/spend-reminders/test-timed.mjs --keep    the same, without the reset at the end
// Needs: Foundry up with the Malus world and the test sandbox, the hidden Claude login (Edge, CDP 9333; it must be
// Foundry's active GM, so the round end's pass runs there), the DM bridge, and the sandbox copy's player login without
// a password (that player is logged in from a brand-new headless Edge, as test-spend.mjs does: the "player's window").
// What it does, in the sandbox only, with no DM turn (the lines stay in the windows: MalusFight, MalusPsych and
// MalusTests quiet, MalusRoundEnd.quiet): the fight set-up of ../fight-engine (the hub, one player's sandbox copy and a
// "Test Bandit" on the tracker, round 1); a Critical Wound from wfrp4e-core put on the copy (flagged world.timedTest,
// taken off at the end): its note's "ignore Critical Wound penalties" button, by the player; a Fear of the Bandit started
// on the copy, then a Psychology note's "immune to Psychology" button; a Fear started meanwhile; rounds 1, 2 and 3 ended
// (each mark ends at its round, the wound's penalty back at round 2's start, no Fear test at a round's end while immune,
// the Fear's own test back at round 3's end); a spend whose encounter is deleted; then outside a fight, the round counter
// opened by a spend alone and closed when it ends. The copy's Resolve and Wounds are put back after; a Broken's note is
// looked at too (6b: its immunity button beside its own). Issue #107 (1b): a wound whose effect stays on because it does
// more than modify (Bleeding Hand, Concussive Blow, Cleft Hand) has only its modifying scripts held while the spend runs:
// the probe reads every wound of wfrp4e-core, and one such wound (flagged world.heldTest) is put on the copy, a real roll
// window opened before, during and after the spend, the mark made and ended by code in this window, then deleted by hand.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart, reloadClaude, install } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODDIR = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const build = (f) => /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MODDIR, f), "utf8"))?.[1] ?? null;
const WANT = { mark: build("resolve-mark.js"), re: build("round-end.js"), ps: build("psych.js"), rc: build("rounds.js") };
const KEEP = process.argv.includes("--keep");
const BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9343;
const CRIT_LABEL = "Spend 1 Resolve: ignore Critical Wound penalties until the start of next round";
const PSYCH_LABEL = "Spend 1 Resolve: immune to Psychology until the end of next round";
const j = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };
const rx = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
async function waitFor(fn, ms = 15000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); }
  return v;
}

// ---------- 0. the table and the build ----------
const { prevScene } = await ready();
const builds = () => ev(`({ mark: globalThis.MalusResolve?.build ?? null, re: globalThis.MalusRoundEnd?.build ?? null,
  ps: globalThis.MalusPsych?.build ?? null, rc: globalThis.MalusRounds?.build ?? null })`);
let here = await builds();
if (Object.keys(WANT).some((k) => here[k] !== WANT[k])) {
  info(`this login runs ${j(here)}: reloading it`);
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  here = await builds();
}
for (const k of Object.keys(WANT)) check(here[k] === WANT[k], `0. this login runs ${WANT[k]}`, here[k]);
if (Object.keys(WANT).some((k) => here[k] !== WANT[k])) finish();
await inPage(install);
const gmHere = await ev("({ self: game.user.name, activeGM: game.users.activeGM?.name ?? null })");
if (gmHere.activeGM !== gmHere.self) { fail(`0. Foundry's active GM is this login (the round end's pass runs there; it is ${gmHere.activeGM})`); finish(); }
const askP = (run, args = null) => ev(`MalusPsych.ask(${JSON.stringify(run)}, ${JSON.stringify(args)})`, 120000);
const askT = (run, args = null) => ev(`MalusTests.ask(${JSON.stringify(run)}, ${JSON.stringify(args)})`, 30000);

const setup = await setupFight({ tracker: true });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc, FO = setup.foe;
info(`the copy: ${C.name} (token ${C.token}), played by ${C.player ?? "nobody"}; the foe: ${FO.name} on ${setup.hub}`);
await ev(`MalusFight.ask("quiet", true)`, 15000);
await askP("quiet", true); await askP("reset"); await askP("mute", true); await askT("quiet", true);
await ev("(MalusPsych.quiet = true, MalusTests.quiet = true, MalusRoundEnd.quiet = true, MalusRoundEnd.lines = [], MalusResolve.lines = [], true)");
const cid = await inPage(() => game.combats.find((c) => c.getFlag("world", "fightTest") && c.started)?.id ?? null);
if (!cid) { fail("set-up: the test fight is on the tracker"); await backToStart(prevScene, { keep: true }); finish(); }

// the copy's Resolve and Wounds as they were, put back at the end (a Critical Wound takes Wounds when it lands); what this
// test put on the sheet (its flagged wound, the Fears of the Test Bandit, the marks) is taken off, now and at the end
const was = await inPage(({ id }) => { const s = game.actors.get(id).system.status; return { resolve: Number(s.resolve.value), wounds: Number(s.wounds.value) }; }, C);
const setResolve = (n) => inPage(async ({ id, n }) => { await game.actors.get(id).update({ "system.status.resolve.value": n }); return true; }, { id: C.id, n });
const clean = () => inPage(async ({ id, foe }) => {
  const a = game.actors.get(id);
  for (const m of MalusResolve.marksOf(a)) await MalusResolve.end(m);
  const ids = a.items.filter((i) => i.getFlag("world", "timedTest") || i.getFlag("world", "heldTest") || (i.type === "extendedTest" && i.flags?.wfrp4e?.fearName === foe)).map((i) => i.id);
  if (ids.length) await a.deleteEmbeddedDocuments("Item", ids);
  for (const k of ["broken", "fatigued"]) for (let n = 0; n < 12 && a.hasCondition?.(k); n++) await a.removeCondition(k, 99);
  try { await MalusTests.dropOwed({ actor: a }); } catch {}
  return ids.length;
}, { id: C.id, foe: FO.name }, 60000);
info(`cleared from an earlier run: ${await clean()} item(s)`);
await setResolve(3);
await inPage(async ({ id }) => { const a = game.actors.get(id); await a.update({ "system.status.wounds.value": a.system.status.wounds.max }); return true; }, C);

// the copy's state as the checks read it: marks, the test Critical Wound's and the Fears' effects (and the scripts the
// system collects from them), Resolve
const state = () => inPage(({ id }) => {
  const a = game.actors.get(id);
  const scriptsOf = (e) => [...new Set((e.scripts ?? []).map((s) => s.trigger).filter((t) => t !== "immediate"))]
    .reduce((n, t) => n + a.getScripts(t).filter((s) => s.effect?.id === e.id).length, 0);
  const fx = (i) => [...i.effects].map((e) => ({ id: e.id, disabled: !!e.disabled, active: !!e.active, scripts: scriptsOf(e) }));
  return { resolve: Number(a.system.status.resolve.value),
    marks: MalusResolve.marksOf(a).map((m) => ({ name: m.name, ...MalusResolve.markData(m) })),
    crit: a.items.filter((i) => i.getFlag("world", "timedTest")).map((i) => ({ name: i.name, fx: fx(i) })),
    fears: a.items.filter((i) => i.type === "extendedTest" && i.flags?.wfrp4e?.fearName !== undefined).map((i) => ({ of: i.flags.wfrp4e.fearName, fx: fx(i) })) };
}, C);
const myOwed = async () => (await askT("state")).owed.filter((e) => e.actorId === C.id);
const reLines = (t) => ev(`MalusRoundEnd.lines.filter((l) => l.at >= ${t}).map((l) => l.text)`);

// ---------- the player's window (as test-spend.mjs) ----------
let child = null, dir = null, P = null;
const pv = (expr, ms = 30000) => evaluate(P, expr, ms);
const inPlayer = (fn, arg = null, ms = 60000) => pv(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
async function openPlayer(name) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-timed-test-"));
  child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1400,900", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore" });
  const pageAt = async (prefix) => {
    for (let i = 0; i < 60; i++) {
      try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
      await sleep(1000);
    }
    throw new Error(`the headless Edge has no page at ${prefix}`);
  };
  const join = await pageAt(`${FOUNDRY}/join`);
  await sleep(2000);
  const joined = await evaluate(join, `(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
    const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
    if (!s) return "no join form at " + location.pathname;
    const o = [...s.options].find((o) => o.textContent.trim() === ${JSON.stringify(name)});
    if (!o) return "no ${name} on the join form";
    if (o.disabled) return "${name} is already logged in";
    s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(300);
    (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
    return "joining";
  })()`, 30000).catch(() => "");
  if (joined && joined !== "joining") throw new Error(joined);
  P = await pageAt(`${FOUNDRY}/game`);
  let ok = false;
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv("!!globalThis.game?.ready && !!globalThis.MalusOptions && !!globalThis.MalusResolve", 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error(`${name} did not reach the game (with the options note loaded) within 90 s`);
  await sleep(4000);
}
async function closePlayer() {
  try {
    const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const ws = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
  } catch {}
  try { child?.kill(); } catch {}
  await sleep(2000);
  try { if (dir) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
}
const notesSince = (t0) => inPlayer((t0) => game.messages.filter((m) => m.flags?.["malus-narrator"]?.optionsNote && Number(m.timestamp) >= t0)
  .map((m) => ({ id: m.id, text: m.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
    buttons: m.flags["malus-narrator"].optionsNote.buttons.map((b) => b.label) })), t0);
const noteWith = (t0, label, ms = 12000) => waitFor(async () => (await notesSince(t0)).find((n) => n.buttons.includes(label)) ?? null, ms);
const press = (msgId, i) => inPlayer(async ({ msgId, i }) => {
  const b = document.querySelector(`[data-message-id="${msgId}"] button[data-malus-spend="${i}"]`);
  if (b && !b.disabled) { b.click(); return "clicked"; }
  await MalusOptions.press(msgId, i);
  return b ? "disabled in the chat" : "pressed (not drawn in the chat log)";
}, { msgId, i });
const pressLabel = (n, label) => press(n.id, n.buttons.indexOf(label));
const dialogs = () => inPlayer(({ id }) => [...(foundry.applications.instances?.values?.() ?? [])]
  .filter((a) => typeof a?.bypass === "function" && a.actor?.id === id).map((a) => String(a.title ?? "").slice(0, 120)), C);
const closeDialogs = () => inPlayer(async ({ id }) => { let n = 0;
  for (const a of [...(foundry.applications.instances?.values?.() ?? [])]) if (typeof a?.bypass === "function" && a.actor?.id === id) { try { await a.close(); n++; } catch {} }
  return n; }, C);
const spendLines = (t0) => inPage((t0) => game.messages.filter((m) => m.flags?.world?.malusSpend && Number(m.timestamp) >= t0).map((m) => m.content.replace(/<[^>]+>/g, "")), t0);
// the DM's fact: caught here when this login is the table's GM window, else it rides on that window's digest
const hookSay = () => ev(`(() => { const t = (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;
  if (t && globalThis.DMHelperWatch && !window.__timedSay) { const s = DMHelperWatch.say; window.__timedSaid = []; window.__timedSay = s;
    DMHelperWatch.say = (l, m) => { window.__timedSaid.push(l); return s.call(DMHelperWatch, l, m); }; } return !!t; })()`);
const said = () => ev("window.__timedSaid ?? []");
// one round forward on an encounter, and the pass done for it
async function endRound(id) {
  const t = Date.now();
  const ended = await inPage(async (id) => { const c = game.combats.get(id); const r = c.round; await c.nextRound(); return r; }, id);
  const done = await waitFor(() => ev(`MalusRoundEnd.passes().some((p) => p.combatId === ${JSON.stringify(id)} && p.round === ${ended} && p.done)`), 60000, 1000);
  await sleep(2000);
  return { ended, done: !!done, lines: await reLines(t - 500) };
}
const fearOn = (rating) => askP("line", { op: "start", kind: "fear", rating, source: FO.name, on: [C.token] });

try {
  // ---------- 1. the probe: a Critical Wound of wfrp4e-core whose effects code can switch off ----------
  const pick = await inPage(async () => {
    const pack = game.packs.get("wfrp4e-core.items");
    if (!pack) return { error: "no wfrp4e-core.items pack" };
    const idx = await pack.getIndex({ fields: ["type"] });
    const list = [];
    for (const e of idx.filter((i) => i.type === "critical")) {
      const d = await pack.getDocument(e._id);
      const fx = [...d.effects].map((x) => { const plan = MalusResolve.spendPlan(x, "crit"), sd = x.system?.scriptData ?? [];
        return { ename: x.name, type: x.system?.transferData?.type ?? null, docType: x.system?.transferData?.documentType ?? null,
          off: plan === "off", plan, disabled: !!x.disabled, statuses: [...(x.statuses ?? [])], own: [undefined, null, "", "document"].includes(x.system?.transferData?.type),
          triggers: sd.map((s) => s.trigger), held: Array.isArray(plan) ? plan.map((n) => sd[n]?.trigger) : [], changes: (x.changes ?? []).length }; });
      const wounds = String(d.system?.wounds?.value ?? "");
      list.push({ id: e._id, name: d.name, wounds, fx, all: fx.length > 0 && fx.every((x) => x.off),
        dialog: fx.some((x) => x.off && (x.triggers.includes("dialog") || x.changes > 0)), immediate: fx.some((x) => x.triggers.includes("immediate")) });
    }
    const fits = list.filter((x) => x.all && /^\d+$/.test(x.wounds) && Number(x.wounds) <= 3);
    const best = fits.find((x) => x.dialog && !x.immediate) ?? fits.find((x) => !x.immediate) ?? null;
    // what the trigger rule leaves on: wounds with an effect that does more than modify (their words are the DM's)
    const kept = list.filter((x) => x.fx.some((f) => !f.off && !f.statuses.length)).map((x) => `${x.name}: ${[...new Set(x.fx.flatMap((f) => f.triggers))].join("/")}`);
    // #107: in every effect that stays on (its own, no Condition), a script that only modifies (not an immediate one) is
    // held; what is left live, and what a kept effect changes by its changes (a penalty code would leave on)
    const HOLDS = [...MalusResolve.HOLDS];
    const stays = (f) => !f.off && !f.disabled && !f.statuses.length && f.own;
    const heldWounds = list.filter((x) => x.fx.some((f) => f.held.length)).map((x) => ({ id: x.id, name: x.name, wounds: x.wounds, immediate: x.immediate,
      held: x.fx.flatMap((f) => f.held), kept: [...new Set(x.fx.filter(stays).flatMap((f) => f.triggers.filter((t) => !HOLDS.includes(t))))] }));
    const live = list.filter((x) => x.fx.some((f) => stays(f) && f.triggers.some((t, n) => HOLDS.includes(t) && !f.held.includes(t)))).map((x) => x.name);
    const changed = list.filter((x) => x.fx.some((f) => stays(f) && f.changes > 0)).map((x) => x.name);
    const heldBest = heldWounds.find((x) => x.name === "Bleeding Hand" && !x.immediate) ?? heldWounds.find((x) => !x.immediate && /^\d+$/.test(x.wounds) && Number(x.wounds) <= 3)
      ?? heldWounds.find((x) => !x.immediate) ?? null;
    // the brief's question 5: what the system's own "Immunity to Psychology" trait does (its effects, from the compendium)
    let imm = null;
    try { const t = await game.wfrp4e.utility.findItem("Immunity to Psychology", "trait");
      imm = t ? { name: t.name, effects: [...t.effects].map((x) => ({ name: x.name, triggers: (x.system?.scriptData ?? []).map((q) => `${q.trigger}: ${String(q.label ?? "").slice(0, 60)}`), changes: (x.changes ?? []).length })) } : null; } catch {}
    // the three wounds #107 names, effect by effect: where each one's dialog script sits and what the spend does to it
    const named = Object.fromEntries(["Concussive Blow", "Cleft Hand", "Bleeding Hand"].map((n) => [n, list.find((x) => x.name === n)?.fx ?? null]));
    return { crits: list.length, switchable: list.filter((x) => x.fx.some((f) => f.off)).length, kept: kept.slice(0, 12), keptCount: kept.length, best, imm,
      heldWounds, live, changed, heldBest, named };
  }, null, 180000);
  info(`1. probe: ${j({ crits: pick.crits, switchable: pick.switchable, best: pick.best })}`);
  info(`1. wounds with an effect left on (it does more than modify; ${pick.keptCount}): ${j(pick.kept)}`);
  info(`1. the system's Immunity to Psychology trait: ${j(pick.imm)}`);
  if (!pick.best) throw new Error(`no Critical Wound in wfrp4e-core with an effect code can switch off and no immediate script (${pick.error ?? `${pick.crits} read`})`);
  check(!!pick.best, `1. a Critical Wound to test with: ${pick.best.name}`, pick);

  // ---------- 1b. #107: a wound whose effect stays on has only its modifying scripts held, and gets them back ----------
  info(`1b. wounds with an effect kept on and scripts held (${pick.heldWounds.length}): ${j(pick.heldWounds.map((x) => `${x.name}: held ${x.held.join("/")}, still runs ${x.kept.join("/") || "nothing else"}`))}`);
  // each of the three wounds #107 names: every dialog script it has sits in an effect the spend switches off whole, or
  // is held; one in an effect the spend leaves alone (a Condition, one already off, one that reaches others) is named
  for (const [n, fx] of Object.entries(pick.named ?? {})) {
    if (!fx) { fail(`1b. ${n} is in wfrp4e-core`); continue; }
    info(`1b. ${n}, effect by effect: ${j(fx.map((f) => ({ name: f.ename, type: f.type, doc: f.docType, disabled: f.disabled, statuses: f.statuses, triggers: f.triggers, plan: f.plan })))}`);
    const where = fx.flatMap((f) => f.triggers.flatMap((t, i) => (t !== "dialog" ? [] : [f.plan === "off" ? "off" : Array.isArray(f.plan) && f.plan.includes(i) ? "held"
      : `left on (${f.disabled ? "already off" : f.statuses.length ? `status ${f.statuses.join("/")}` : !f.own ? `reaches ${f.type}` : "not covered"})`])));
    check(where.length > 0 && where.every((w) => w === "off" || w === "held"), `1b. ${n}: during the spend no dialog script of it is live (${where.join(", ") || "none"})`, fx);
  }
  check(pick.live.length === 0, "1b. no wound keeps a script that only modifies live during the spend", pick.live);
  if (pick.changed.length) info(`1b. NOTE wounds whose kept effect changes the sheet by its changes (left on during the spend): ${j(pick.changed)}`);
  else info("1b. no kept effect carries changes: nothing of a wound's numbers stays on");
  const HB = pick.heldBest;
  if (!HB) fail("1b. a wound to test with: an effect kept on with a script held, and no immediate script", pick.heldWounds);
  else {
    // one step per call, each short (the PC step of 12-19 lost a whole run to one call that never came back): the wound
    // put on the copy; its effects as the system sees them; a real roll window (a WS test, opened unrolled, read, closed)
    let hid = null;
    const fxOf = () => inPage(({ id, item }) => {
      const a = game.actors.get(id), it = a.items.get(item);
      const H = MalusResolve.HELD, base = (t) => (String(t).startsWith(H) ? String(t).slice(H.length) : String(t));
      return [...it.effects].map((e) => {
        const sd = foundry.utils.deepClone(e._source?.system?.scriptData ?? []);
        const got = {};
        for (const t of new Set(sd.map((x) => base(x.trigger)).filter((t) => t !== "immediate"))) got[t] = a.getScripts(t).filter((s) => s.effect?.id === e.id).length;
        const plan = MalusResolve.spendPlan(e, "crit");
        return { id: e.id, disabled: !!e.disabled, plan: Array.isArray(plan) ? plan : plan ?? null, sd, triggers: sd.map((x) => x.trigger), got,
          buttons: (() => { try { return (e.manualScripts ?? []).length; } catch (x) { return `error: ${x?.message ?? x}`; } })() };
      });
    }, { id: C.id, item: hid }, 20000);
    const rollWindows = (close = false) => inPage(({ id, close }) => {
      const mine = [...(foundry.applications.instances?.values?.() ?? [])].filter((w) => typeof w?.bypass === "function" && w.actor?.id === id);
      if (close) { for (const w of mine) { try { w.close({ animate: false }); } catch {} } return mine.length; }
      return mine.map((w) => ({ scripts: (w.data?.scripts ?? []).map((s) => ({ effect: s.effect?.id ?? null, label: String(s.Label ?? s.label ?? "?") })) }));
    }, { id: C.id, close }, 15000);
    async function roll(effectIds) {
      await rollWindows(true);
      await waitFor(async () => ((await rollWindows()).length === 0 ? true : null), 5000);
      await inPage(({ id }) => { Promise.resolve().then(() => game.actors.get(id).setupCharacteristic("ws", {})).catch(() => {}); return true; }, { id: C.id }, 15000);
      const ws = await waitFor(async () => { const x = await rollWindows(); return x.length ? x : null; }, 15000);
      await rollWindows(true);
      if (!ws) return null;
      const all = ws[0].scripts;
      return { scripts: all.length, from: all.filter((s) => effectIds.includes(s.effect)).map((s) => s.label) };
    }
    const look = async () => { const fx = await fxOf(); return { fx, roll: await roll(fx.map((e) => e.id)) }; };
    // the windows open in this login (anything that could wait on an answer), so what 1b opens is seen and closed
    const windows = () => inPage(() => [...(foundry.applications.instances?.values?.() ?? []), ...Object.values(globalThis.ui?.windows ?? {})]
      .filter((w) => w?.rendered !== false).map((w) => ({ id: String(w.id ?? w.appId), cls: w.constructor?.name ?? "?", title: String(w.title ?? w.options?.title ?? "").slice(0, 80) })), null, 15000);
    const before = new Set((await windows().catch(() => [])).map((w) => w.id));
    try {
      // the wound with a location given (a hand: with none, WFRP4e 10.1.2's critical asks "Left or Right" in a
      // DialogV2 before it is made, and nobody answers it in this login; the PC step of 12-19 found that), and with only
      // its own effects that carry a script: its "Bleeding" effect (no script; the Condition) is not what #107 is about
      hid = await inPage(async ({ id, crit }) => {
        const d = await game.packs.get("wfrp4e-core.items").getDocument(crit);
        const data = d.toObject(); delete data._id;
        const a = game.actors.get(id);
        data.system = { ...(data.system ?? {}), location: { ...(data.system?.location ?? {}), key: a.secondaryArmLoc ?? "lArm" } };
        data.effects = (data.effects ?? []).filter((e) => (e.system?.scriptData ?? []).some((x) => x?.trigger));
        data.flags = { ...(data.flags ?? {}), world: { ...(data.flags?.world ?? {}), heldTest: true } };
        const [it] = await game.actors.get(id).createEmbeddedDocuments("Item", [data]);
        return it.id;
      }, { id: C.id, crit: HB.id }, 30000);
      info(`1b. ${HB.name} is on the copy (${hid}), on the off hand, its scripted effects only`);
      const h0 = await look();
      info(`1b. before: ${j(h0)}`);
      const heldFx = h0.fx.filter((e) => Array.isArray(e.plan));     // the effects the spend will hold (spendPlan, before it)
      check(heldFx.length > 0 && heldFx.every((e) => !e.disabled && e.got.dialog > 0), `1b. before: ${HB.name}'s effect is on and its dialog script collected`, h0.fx);
      check(!!h0.roll && h0.roll.from.length > 0, `1b. before: a roll window lists ${HB.name}'s script (${j(h0.roll?.from)})`, h0.roll);
      const made = await inPage(async ({ id }) => { const r = await MalusResolve.make(game.actors.get(id), "crit"); return { ...r, mark: MalusResolve.markData(MalusResolve.markOf(game.actors.get(id), "crit")) }; }, C, 30000);
      info(`1b. the spend's mark (made by code here): ${j(made)}`);
      check(made.held.includes(HB.name) && !made.off.includes(HB.name) && made.mark?.off?.some((o) => o.itemId === hid && o.held?.length), `1b. the mark holds ${HB.name}'s scripts (named as held, not off)`, made);
      const h1 = await look();
      info(`1b. during: ${j(h1)}`);
      const by = (h, e) => h.fx.find((x) => x.id === e.id);
      const HELD = await ev("MalusResolve.HELD");
      check(heldFx.every((e) => !by(h1, e).disabled), `1b. during: ${HB.name}'s effect stays on`, h1.fx);
      check(heldFx.every((e) => by(h1, e).triggers.every((t, n) => (e.plan.includes(n) ? t === HELD + e.triggers[n] : t === e.triggers[n]))),
        `1b. during: only the held triggers are renamed (${j(heldFx.map((e) => by(h1, e).triggers))})`, h1.fx);
      const heldOf = (e) => [...new Set(e.plan.map((n) => e.triggers[n]))];
      check(heldFx.every((e) => heldOf(e).every((t) => !by(h1, e).got[t])), `1b. during: no ${HB.held.join("/")} script of ${HB.name} is collected`, h1.fx);
      check(heldFx.every((e) => Object.keys(e.got).filter((t) => !heldOf(e).includes(t)).every((t) => by(h1, e).got[t] === e.got[t]) && by(h1, e).buttons === e.buttons),
        `1b. during: its other scripts are still collected and its sheet buttons stay (${j(heldFx.map((e) => ({ got: by(h1, e).got, buttons: by(h1, e).buttons })))})`, { before: heldFx, now: h1.fx });
      check(!!h1.roll && h1.roll.from.length === 0, `1b. during: a roll window lists nothing of ${HB.name}`, h1.roll);
      await inPage(async ({ id }) => { const a = game.actors.get(id); await MalusResolve.end(MalusResolve.markOf(a, "crit")); return true; }, C, 30000);
      const h2 = await look();
      check(j(h2.fx.map((e) => e.sd)) === j(h0.fx.map((e) => e.sd)) && h2.fx.every((e, n) => e.disabled === h0.fx[n].disabled && j(e.got) === j(h0.fx[n].got)),
        `1b. ended: ${HB.name}'s scripts are back exactly as before and collected again`, { before: h0.fx, now: h2.fx });
      check(!!h2.roll && j(h2.roll.from) === j(h0.roll?.from), `1b. ended: a roll window lists ${HB.name}'s script again`, h2.roll);
      // the DM deletes the mark on the sheet: what it held comes back in the window that deleted it
      await inPage(async ({ id }) => { const a = game.actors.get(id); await MalusResolve.make(a, "crit"); await MalusResolve.markOf(a, "crit").delete(); return true; }, C, 30000);
      const h3 = await waitFor(async () => { const x = await fxOf(); return j(x.map((e) => e.sd)) === j(h0.fx.map((e) => e.sd)) ? x : null; }, 10000);
      check(!!h3, `1b. the mark deleted by hand: ${HB.name}'s scripts are back`, h3 ?? await fxOf());
    } catch (e) {
      fail("1b. ran to its end (the rest of the test goes on)", String(e?.message ?? e));
      const opened = (await windows().catch(() => [])).filter((w) => !before.has(w.id));
      info(`1b. windows opened in this login meanwhile: ${j(opened)}`);
    }
    // the wound off the copy again, its Wounds full, any spend this step left ended (the Build 2 checks start clean)
    await inPage(async ({ id }) => { const a = game.actors.get(id);
      for (const m of MalusResolve.marksOf(a)) await MalusResolve.end(m);
      const ids = a.items.filter((i) => i.getFlag("world", "heldTest")).map((i) => i.id);
      if (ids.length) await a.deleteEmbeddedDocuments("Item", ids);
      await a.update({ "system.status.wounds.value": a.system.status.wounds.max }); return true; }, { id: C.id }, 60000).catch((e) => fail("1b. the wound taken off the copy again", String(e?.message ?? e)));
    await rollWindows(true).catch(() => {});
    // whatever 1b opened in this login is closed (a window waiting on an answer would hold the checks after it)
    const left = (await windows().catch(() => [])).filter((w) => !before.has(w.id));
    if (left.length) {
      info(`1b. closing what it left open: ${j(left)}`);
      await inPage((ids) => { for (const w of [...(foundry.applications.instances?.values?.() ?? []), ...Object.values(globalThis.ui?.windows ?? {})])
        if (ids.includes(String(w.id ?? w.appId))) { try { w.close({ animate: false, force: true }); } catch {} } return true; }, left.map((w) => w.id), 15000).catch(() => {});
    }
  }

  if (!C.player) throw new Error("the sandbox copy has no player login");
  await openPlayer(C.player);
  check((await pv("globalThis.MalusResolve?.build ?? null")) === WANT.mark, `0. the player's window runs ${WANT.mark}`);
  const tableHere = await hookSay();

  // ---------- 2. the crit button: the point, the mark, the wound's penalties off ----------
  let t0 = Date.now() - 500;
  await inPage(async ({ id, crit }) => {
    const d = await game.packs.get("wfrp4e-core.items").getDocument(crit);
    const data = d.toObject(); delete data._id;
    data.flags = { ...(data.flags ?? {}), world: { ...(data.flags?.world ?? {}), timedTest: true } };
    await game.actors.get(id).createEmbeddedDocuments("Item", [data]);
    return true;
  }, { id: C.id, crit: pick.best.id });
  const cn = await noteWith(t0, CRIT_LABEL);
  check(!!cn && /A Critical Wound lands on/.test(cn.text) && /Resolve 3: ignore every Critical Wound's penalties until the start of next round\./.test(cn.text),
    "2. the wound's note carries the Resolve line with its button", cn ?? await notesSince(t0));
  let s = await state();
  const critFx = s.crit[0]?.fx ?? [];
  check(critFx.length && critFx.every((e) => !e.disabled), `2. before: the wound's effects are on (${j(critFx)})`, s.crit);
  if (cn) {
    t0 = Date.now() - 500;
    info(`2. the crit button: ${await pressLabel(cn, CRIT_LABEL)}`);
    s = await waitFor(async () => { const x = await state(); return x.marks.some((m) => m.use === "crit") ? x : null; }, 10000) ?? await state();
    const mk = s.marks.find((m) => m.use === "crit");
    check(s.resolve === 2, `2. 1 Resolve taken (3 -> ${s.resolve})`, s.resolve);
    check(mk?.name === "Resolve: Critical Wound penalties ignored to the start of round 2" && mk?.until === 1 && mk?.combatId === cid,
      "2. the mark on the copy: spent in round 1, to the start of round 2, on the test fight", mk);
    check(s.crit[0]?.fx.every((e) => e.disabled && !e.active && e.scripts === 0), `2. the wound's effects are off, no script of theirs is collected (${j(s.crit[0]?.fx)})`, s.crit);
    const tl = await spendLines(t0);
    check(tl.length === 1 && /spends a Resolve point: Critical Wound penalties are ignored until the start of round 2\./.test(tl[0]), "2. the table sees one line", tl);
    if (tableHere) {
      const f = await waitFor(async () => (await said()).find((l) => /every Critical Wound's penalties are ignored until the start of round 2/.test(l)), 8000);
      check(!!f && new RegExp(`Code switched off what ${rx(pick.best.name)} adds? and puts it back then\\.`).test(f) && /Done by code: change nothing\.\]$/.test(f),
        "2. the DM's next prompt carries the fact, naming the wound", f ?? await said());
    } else info("2. the DM's fact went to the Gamemaster window's digest (not checked from here)");
    check(!(await inPlayer(({ id, i }) => MalusOptions.possible(id, i), { id: cn.id, i: cn.buttons.indexOf(CRIT_LABEL) })), "2. a second click does nothing (one spend runs)");
  }

  // ---------- 3. the psych button: the Fear held off, the owed test dropped, a Fear started meanwhile skips the copy ----------
  let said3 = String(await fearOn(2));
  info(`3. a Fear of ${FO.name} on the copy: ${said3}`);
  await waitFor(async () => ((await dialogs()).length ? true : null), 15000);
  await closeDialogs();
  s = await state();
  const fearFx = s.fears[0]?.fx ?? [];
  check(s.fears.length === 1 && fearFx.length && fearFx.every((e) => !e.disabled && e.scripts > 0), `3. before: the copy's Fear is on, its scripts collected (${j(s.fears)})`, s.fears);
  check((await myOwed()).length === 1, "3. before: its Cool Test is owed", await myOwed());
  t0 = Date.now() - 500;
  await ev(`MalusOptions.tellPlayer({ actorUuid: ${JSON.stringify(C.uuid)}, kind: "psych", what: "Fear" })`);
  const pn = await noteWith(t0, PSYCH_LABEL);
  check(!!pn && /Resolve 2: immune to Psychology until the end of next round\./.test(pn.text), "3. a failed Fear's note carries the Resolve line with its button", pn ?? await notesSince(t0));
  if (pn) {
    t0 = Date.now() - 500;
    info(`3. the psych button: ${await pressLabel(pn, PSYCH_LABEL)}`);
    s = await waitFor(async () => { const x = await state(); return x.marks.some((m) => m.use === "psych") ? x : null; }, 10000) ?? await state();
    const mk = s.marks.find((m) => m.use === "psych");
    check(s.resolve === 1, `3. 1 Resolve taken (2 -> ${s.resolve})`, s.resolve);
    check(mk?.name === "Resolve: immune to Psychology to the end of round 2" && mk?.until === 2, "3. the mark: spent in round 1, to the end of round 2", mk);
    check(s.fears[0]?.fx.every((e) => e.disabled && e.scripts === 0), `3. the Fear's effect is off: no -1 SL, no round-end test (${j(s.fears[0]?.fx)})`, s.fears);
    check((await waitFor(async () => ((await myOwed()).length === 0 ? "gone" : null), 10000)) === "gone", "3. the owed Cool Test was dropped", await myOwed());
    const tl = await spendLines(t0);
    check(tl.length === 1 && /spends a Resolve point: immune to Psychology until the end of round 2\./.test(tl[0]), "3. the table sees one line", tl);
    if (tableHere) {
      const f = await waitFor(async () => (await said()).find((l) => /immune to Psychology until the end of round 2 \(Core p\. 171\)/.test(l)), 8000);
      check(!!f && new RegExp(`Fear of ${rx(FO.name)} until then`).test(f) && /dropped the owed/.test(f) && /skips .+ in any Fear or Terror that starts/.test(f),
        "3. the DM's fact: the Fear held off, the owed test dropped, skipped in any that starts", f ?? await said());
    } else info("3. the DM's fact went to the Gamemaster window's digest (not checked from here)");
  }
  said3 = String(await fearOn(3));
  info(`3. a Fear started meanwhile: ${said3}`);
  check(new RegExp(`${rx(C.token)} is immune until the end of round 2 \\(Resolve\\)`).test(said3), "3. a Fear started meanwhile skips the copy, and says why", said3);
  await sleep(3000);
  check((await dialogs()).length === 0 && (await myOwed()).length === 0 && (await state()).fears.length === 1, "3. no test window, nothing owed, no second Fear", { d: await dialogs(), o: await myOwed() });

  // ---------- 4. round 1 ends: the wound's penalties come back at round 2's start; the immunity stays ----------
  let r = await endRound(cid);
  info(`4. round ${r.ended} ended (pass done: ${r.done}): ${j(r.lines)}`);
  s = await state();
  check(!s.marks.some((m) => m.use === "crit") && s.crit[0]?.fx.every((e) => !e.disabled), `4. the crit mark is gone and the wound's effects are back on (${j(s.crit[0]?.fx)})`, s);
  check(s.crit[0]?.fx.every((e) => e.scripts === critFx.find((x) => x.id === e.id)?.scripts), "4. the system collects the wound's scripts again, as before the spend", { now: s.crit[0]?.fx, before: critFx });
  check(r.lines.some((l) => /has Critical Wound penalties again \(the Resolve spend ended\)/.test(l)), "4. the round end's line says so", r.lines);
  check(s.marks.some((m) => m.use === "psych") && s.fears[0]?.fx.every((e) => e.disabled), "4. the immunity runs on through round 2", s);
  check((await dialogs()).length === 0, "4. no Fear test opened at round 1's end", await dialogs());
  said3 = String(await fearOn(3));
  check(new RegExp(`${rx(C.token)} is immune until the end of round 2 \\(Resolve\\)`).test(said3), `4. in round 2 a Fear that starts still skips the copy (${said3})`, said3);

  // ---------- 5. round 2 ends: the immunity ends with it; no Fear test at that end ----------
  r = await endRound(cid);
  info(`5. round ${r.ended} ended (pass done: ${r.done}): ${j(r.lines)}`);
  s = await state();
  check(!s.marks.length && s.fears[0]?.fx.every((e) => !e.disabled && e.scripts === fearFx.find((x) => x.id === e.id)?.scripts),
    `5. the psych mark is gone and the Fear is back on, its scripts collected again (${j(s.fears[0]?.fx)})`, s);
  check(r.lines.some((l) => new RegExp(`is no longer immune to Psychology \\(the Resolve spend ended\\): the Fear of ${rx(FO.name)} is back`).test(l)), "5. the round end's line says so", r.lines);
  check((await dialogs()).length === 0, "5. no Fear test opened at round 2's end (still immune then)", await dialogs());

  // ---------- 6. round 3 ends: the Fear's own round-end test is back ----------
  r = await endRound(cid);
  const d6 = await waitFor(async () => { const d = await dialogs(); return d.length ? d : null; }, 20000);
  info(`6. round ${r.ended} ended: windows ${j(d6)}; ${j(r.lines)}`);
  check(d6?.length >= 1, "6. at round 3's end the Fear's Cool Test opens for the player again", d6);
  await closeDialogs();

  // ---------- 6b. a Broken brings the immunity button beside its own ----------
  t0 = Date.now() - 500;
  await inPage(async ({ id }) => { await game.actors.get(id).addCondition("broken"); return true; }, C);
  const bn = await noteWith(t0, PSYCH_LABEL);
  check(!!bn && bn.buttons.includes("Spend 1 Resolve: drop one Broken"), "6b. a Broken's note: drop one Broken, and immune to Psychology", bn ?? await notesSince(t0));
  await inPage(async ({ id }) => { const a = game.actors.get(id); for (const k of ["broken", "fatigued"]) for (let n = 0; n < 12 && a.hasCondition(k); n++) await a.removeCondition(k, 99); return true; }, C);

  // ---------- 7. a spend whose encounter ends with none taking the copy on (the counter is held off here) ----------
  t0 = Date.now() - 500;
  await ev(`MalusOptions.tellPlayer({ actorUuid: ${JSON.stringify(C.uuid)}, kind: "crit", crit: { name: ${JSON.stringify(pick.best.name)}, loc: "", penalty: true } })`);
  const cn7 = await noteWith(t0, CRIT_LABEL);
  if (cn7) {
    info(`7. the crit button in round 4: ${await pressLabel(cn7, CRIT_LABEL)}`);
    s = await waitFor(async () => { const x = await state(); return x.marks.length ? x : null; }, 10000) ?? await state();
    check(s.marks[0]?.until === 4 && s.resolve === 0, "7. spent in round 4, Resolve 0", s);
    await inPage(async (id) => { await game.combats.get(id)?.delete(); return true; }, cid);
    s = await waitFor(async () => { const x = await state(); return x.marks.length ? null : x; }, 15000) ?? await state();
    check(!s.marks.length && s.crit[0]?.fx.every((e) => !e.disabled), "7. the encounter deleted: the mark ended with it, the wound's effects back on", s);
    const ln = await ev("MalusResolve.lines.map((l) => l.text)");
    check(ln.some((l) => /^\[Spend, from the DM Helper: the encounter ended with no round counted after it\. .*has Critical Wound penalties again \(the Resolve spend ended with the encounter\)\./.test(l)),
      "7. the DM is told (kept here: the test is quiet)", ln);
  } else fail("7. the crit note came again in round 4", await notesSince(t0));

  // ---------- 8. outside a fight: a spend alone opens the round counter, its end closes it ----------
  await inPage(async ({ id, foe }) => { const a = game.actors.get(id); const ids = a.items.filter((i) => i.type === "extendedTest" && i.flags?.wfrp4e?.fearName === foe).map((i) => i.id);
    if (ids.length) await a.deleteEmbeddedDocuments("Item", ids); return true; }, { id: C.id, foe: FO.name });
  for (const c of await inPage(() => game.combats.filter((c) => c.getFlag("world", "fightTest")).map((c) => c.id))) await inPage(async (id) => { await game.combats.get(id)?.delete(); return true; }, c);
  const ticks = await ev(`MalusRounds.ticking("sandbox") ?? null`);
  const busy = await inPage(() => game.combats.filter((c) => c.scene?.id === window.__ft.hub().id && c.started).length);
  if (ticks || busy) info(`8. skipped: something already ticks or counts rounds on the hub (${j({ ticks, busy })})`);
  else {
    await setResolve(2);
    await ev("(MalusRounds.hold = false, MalusRounds.lines = [], true)");
    t0 = Date.now() - 500;
    await ev(`MalusOptions.tellPlayer({ actorUuid: ${JSON.stringify(C.uuid)}, kind: "crit", crit: { name: ${JSON.stringify(pick.best.name)}, loc: "", penalty: true } })`);
    const cn8 = await noteWith(t0, CRIT_LABEL);
    check(!!cn8, "8. with no encounter, on the players' map, the note still offers the button", await notesSince(t0));
    if (cn8) {
      info(`8. the crit button outside a fight: ${await pressLabel(cn8, CRIT_LABEL)}`);
      const counter = await waitFor(() => inPage(() => { const c = game.combats.find((x) => x.flags?.["malus-narrator"]?.counter && x.scene?.id === window.__ft.hub().id);
        return c ? { id: c.id, round: c.round, on: c.combatants.map((cb) => cb.name) } : null; }), 20000, 1000);
      s = await state();
      check(s.marks[0]?.until === 1, `8. the mark covers round 1 (${s.marks[0]?.name})`, s.marks);
      check(!!counter && counter.on.includes(C.token), "8. the round counter opened on the hub with the copy on it", counter);
      const rc = await ev("MalusRounds.lines.map((l) => l.text ?? l)");
      check(rc.some((l) => new RegExp(`because .*has spent Resolve for a round`).test(String(l)) && !/Fair warning first/.test(String(l))), "8. its line says why, with no warning of a cost", rc);
      if (counter) {
        const t8 = Date.now() - 500;
        const n = await (await fetch(`${BRIDGE}/do`, { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "tutorial", lines: ["> Do: round next"] }), signal: AbortSignal.timeout(60000) })).json();
        info(`8. > Do: round next: ${j(n.results ?? n)}`);
        const gone = await waitFor(() => inPage((id) => !game.combats.get(id), counter.id), 60000, 1000);
        s = await state();
        check(!s.marks.length && s.crit[0]?.fx.every((e) => !e.disabled), "8. round 1 ended: the mark is gone, the wound's effects back on", s);
        check((await reLines(t8)).some((l) => /has Critical Wound penalties again \(the Resolve spend ended\)/.test(l)), "8. the round end's line says so", await reLines(t8));
        check(!!gone, "8. nothing ticks any more: the counter closed by itself", gone);
      }
    }
  }
} catch (e) {
  fail("the test ran to its end", String(e?.message ?? e));
} finally {
  await closePlayer();
  info("the headless player browser is closed");
  await ev("(() => { if (window.__timedSay) { DMHelperWatch.say = window.__timedSay; delete window.__timedSay; } return true; })()").catch(() => {});
  await clean().catch(() => {});
  await setResolve(was.resolve).catch(() => {});
  await inPage(async ({ id, w }) => { await game.actors.get(id).update({ "system.status.wounds.value": w }); return true; }, { id: C.id, w: was.wounds }).catch(() => {});
  info(`the copy's Resolve and Wounds are back: ${j(was)}`);
  for (const c of await inPage(() => game.combats.filter((c) => c.flags?.["malus-narrator"]?.counter && c.scene?.id === window.__ft.hub()?.id).map((c) => c.id)).catch(() => []))
    await inPage(async (id) => { await game.combats.get(id)?.delete(); return true; }, c).catch(() => {});
  await ev("(MalusPsych.quiet = false, MalusTests.quiet = false, MalusRoundEnd.quiet = false, true)").catch(() => {});
  await askP("quiet", false).catch(() => {}); await askP("mute", false).catch(() => {}); await askT("quiet", false).catch(() => {});
  await ev(`MalusFight.ask("quiet", false)`, 15000).catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}
finish();
