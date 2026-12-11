// Spend reminders (issue #99 Build 1, brief project-files/briefs/spend-reminders.md, "How to check it worked", checks 9
// to 15; check 16 is test-fight.mjs and test-round-end.mjs, run beside it): the real test in Foundry, for the PC step.
// Run from the clone's top folder with no player in the game, after the push is in and every GM window reloaded:
//   node dm-kit/build-test/spend-reminders/test-spend.mjs           all checks, then the sandbox reset
//   node dm-kit/build-test/spend-reminders/test-spend.mjs --keep    the same, without the reset at the end
// Needs: Foundry up with the Malus world and the test sandbox, the hidden Claude login (Edge, CDP 9333), the DM bridge,
// and the sandbox copy's player login without a password (it logs that player in from a brand-new headless Edge, as
// ../private-whispers/ does; the "player's window").
// What it does, in the sandbox only, with no DM turn: the fight set-up of ../fight-engine (the hub, one player's
// sandbox copy, a "Test Bandit"), the copy's Fortune, Resolve, Resilience and Fate set for the test and put back after;
// then in the player's window: a failed test (the short note, its Reroll button), "Only when it matters" (no short
// note), Stunned and Prone given by the GM (one note, two Resolve buttons, each click), Resolve 0 (no note), another
// login's press (refused), a Death (both Fate options, nothing spent), the DM's "> Do: options" by the bridge (the full
// note; nothing held), a foe's hit held on the copy (the full note, "Give me a moment" to 2 minutes, then taken), Off.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart } from "../fight-engine/fight-lib.mjs";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const KEEP = process.argv.includes("--keep");
const BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9339;

const { prevScene } = await ready();
const setup = await setupFight();
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc;
info(`the copy: ${C.name}, played by ${C.player ?? "nobody"}; the foe: ${setup.foe.name} on ${setup.hub}`);
await ev(`MalusFight.ask("quiet", true)`, 15000);          // the engine's lines stay in Foundry: no DM turn

// the copy's pools as they were, put back at the end
const was = await inPage(({ id }) => { const a = game.actors.get(id), s = a.system.status;
  return { fortune: s.fortune.value, resolve: s.resolve.value, resilience: s.resilience.value, fate: s.fate.value, wounds: s.wounds.value }; }, C);
const setPools = (p) => inPage(async ({ id, p }) => { const a = game.actors.get(id);
  await a.update(Object.fromEntries(Object.entries(p).map(([k, v]) => [`system.status.${k}.value`, v]))); return true; }, { id: C.id, p });
const clearConds = () => inPage(async ({ id }) => { const a = game.actors.get(id);
  for (const k of ["stunned", "prone", "fatigued", "bleeding", "unconscious", "dead"]) while (a.hasCondition(k)) await a.removeCondition(k, 99);
  return true; }, C);
await clearConds();
await setPools({ fortune: 2, resolve: 3, resilience: 1, fate: 1 });
await inPage(async ({ id }) => { const a = game.actors.get(id); await a.update({ "system.status.wounds.value": Math.max(1, a.system.status.wounds.max - 3) }); return true; }, C);

// ---------- the player's window ----------
let child = null, dir = null, P = null;
const pv = (expr, ms = 30000) => evaluate(P, expr, ms);
const inPlayer = (fn, arg = null, ms = 60000) => pv(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
async function openPlayer(name) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-spend-test-"));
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
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv("!!globalThis.game?.ready && !!globalThis.MalusOptions", 5000).catch(() => false); if (!ok) await sleep(1000); }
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

// the notes in the player's window since a time: [{id, text, buttons, whisper}]
const notesSince = (t0) => inPlayer((t0) => game.messages.filter((m) => m.flags?.["malus-narrator"]?.optionsNote && Number(m.timestamp) >= t0)
  .map((m) => ({ id: m.id, text: m.content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), whisper: m.whisper,
    buttons: m.flags["malus-narrator"].optionsNote.buttons.map((b) => b.label) })), t0);
const lastNote = async (t0, ms = 6000) => { for (let i = 0; i < ms / 500; i++) { const n = await notesSince(t0); if (n.length) return n.at(-1); await sleep(500); } return null; };
const pools = () => inPage(({ id }) => { const a = game.actors.get(id), s = a.system.status;
  return { fortune: s.fortune.value, resolve: s.resolve.value, fate: s.fate.value, resilience: s.resilience.value, wounds: s.wounds.value, max: s.wounds.max,
    conds: a.effects.filter((e) => e.statuses?.size).map((e) => [...e.statuses][0]) }; }, C);
const failTest = () => inPlayer(async ({ id }) => {
  const a = game.actors.get(id);
  const t = await a.setupCharacteristic("int", { skipDialog: true, skipTargets: true });
  t.preData.roll = 97;                                 // 96-00 always fails; not a double
  await t.roll();
  return { id: t.context?.messageId ?? t.message?.id, failed: !!t.failed, target: t.result?.target };
}, C);
// press a note's button as the player would: the button in the chat log, else the same call
const press = (msgId, i) => inPlayer(async ({ msgId, i }) => {
  const b = document.querySelector(`[data-message-id="${msgId}"] button[data-malus-spend="${i}"]`);
  if (b && !b.disabled) { b.click(); return "clicked"; }
  await MalusOptions.press(msgId, i);
  return b ? "disabled in the chat" : "pressed (not drawn in the chat log)";
}, { msgId, i });
const setLevel = (v) => inPlayer(async (v) => { await game.settings.set("malus-narrator", "optionsLevel", v); return MalusOptions.level(); }, v);

try {
  if (!C.player) throw new Error("the sandbox copy has no player login");
  await openPlayer(C.player);
  const me = await pv("game.user.id");
  info(`9. ${C.player} is in the game from a headless Edge; their level: ${await setLevel("all")}`);

  // ---------- 9. a failed test: the short note in that player's window only; Reroll by the button ----------
  let t0 = Date.now() - 500;
  const ft = await failTest();
  const short = await lastNote(t0);
  check(!!short && /^Failed, 97 against \d+\. Fortune 2:/.test(short.text), "9. a failed test brings the short note", short);
  check(short && JSON.stringify(short.whisper) === JSON.stringify([me]), "9. the note is whispered to that player alone", short?.whisper);
  check(short && short.buttons.join("|") === "Reroll|+1 SL", "9. it carries Reroll and +1 SL", short?.buttons);
  if (short) {
    const before = (await pools()).fortune;
    const t1 = Date.now() - 500;
    info(`9. Reroll: ${await press(short.id, 0)}`);
    await sleep(4000);
    const after = await pools();
    check(after.fortune === before - 1, `9. Fortune one lower by the button (${before} -> ${after.fortune})`, after);
    const reroll = await inPage(({ id, t1 }) => game.messages.filter((m) => { if (Number(m.timestamp) < t1) return false; try { return m.system?.test?.actor?.id === id; } catch { return false; } }).length, { id: C.id, t1 });
    check(reroll >= 1, "9. the new result is on a card", reroll);
    check(!(await inPlayer(({ id }) => MalusOptions.possible(id, 0), { id: short.id })), "9. the spent button is no longer available");
  }

  // ---------- 15a. Only when it matters: no short note ----------
  await setLevel("matters");
  t0 = Date.now() - 500;
  await failTest();
  await sleep(4000);
  check((await notesSince(t0)).length === 0, "15. at Only when it matters, a failed test brings no note");
  await setLevel("all");

  // ---------- 11. Stunned and Prone: one note, two buttons, each click ----------
  t0 = Date.now() - 500;
  await inPage(async ({ id }) => { const a = game.actors.get(id); await a.addCondition("stunned"); await a.addCondition("prone"); return true; }, C);
  await sleep(3500);
  const cn = await notesSince(t0);
  check(cn.length === 1, "11. a Stunned and a Prone together make one note", cn.map((n) => n.text));
  const cond = cn.at(-1);
  check(cond && cond.buttons.includes("Spend 1 Resolve: drop one Stunned") && cond.buttons.includes("Spend 1 Resolve: drop one Prone"),
    "11. it has a Resolve button for each", cond?.buttons);
  // the DM's fact: caught here when this login is the table's GM window, else it rides on that window's digest
  const here = await ev(`(() => { const t = (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.isSelf;
    if (t && globalThis.DMHelperWatch && !window.__spendSay) { const s = DMHelperWatch.say; window.__spendSaid = []; window.__spendSay = s;
      DMHelperWatch.say = (l, m) => { window.__spendSaid.push(l); return s.call(DMHelperWatch, l, m); }; } return !!t; })()`);
  if (cond) {
    const b4 = await pools();
    const t2 = Date.now() - 500;
    info(`11. Stunned: ${await press(cond.id, cond.buttons.indexOf("Spend 1 Resolve: drop one Stunned"))}`);
    await sleep(4000);
    const a1 = await pools();
    check(a1.resolve === b4.resolve - 1 && !a1.conds.includes("stunned"), `11. 1 Resolve and the Stunned came off (${b4.resolve} -> ${a1.resolve}; ${a1.conds.join(", ")})`, a1);
    const line = await inPage((t2) => game.messages.filter((m) => m.flags?.world?.malusSpend && Number(m.timestamp) >= t2).map((m) => m.content), t2);
    check(line.length === 1 && /spends a Resolve point: one Stunned drops/.test(line[0]), "11. the table sees one line", line);
    check((await notesSince(t2)).length === 0 || !(await notesSince(t2)).some((n) => n.id !== cond.id), "11. no new note for what the system added (Fatigued)", await notesSince(t2));
    if (here) {
      const said = await ev("window.__spendSaid ?? []");
      check(said.some((l) => /^\[Spend, from the DM Helper: .+ spent 1 Resolve \(\d+ left\) and dropped one Stunned .+Done by code: change nothing\.\]$/.test(l)),
        "11. the DM's next prompt carries the fact (DMHelperWatch.say)", said);
    } else info("11. the DM's fact went to the Gamemaster window's digest (not checked from here)");
    info(`11. Prone: ${await press(cond.id, cond.buttons.indexOf("Spend 1 Resolve: drop one Prone"))}`);
    await sleep(4000);
    const a2 = await pools();
    check(a2.resolve === a1.resolve - 1 && !a2.conds.includes("prone") && a2.wounds === a1.wounds + 1,
      `11. Prone came off for 1 Resolve, and 1 Wound came back (${a1.wounds} -> ${a2.wounds})`, a2);
    check(!(await inPlayer(({ id, i }) => MalusOptions.possible(id, i), { id: cond.id, i: 0 })), "11. a second click does nothing (the button is spent)");
  }
  await ev("(() => { if (window.__spendSay) { DMHelperWatch.say = window.__spendSay; delete window.__spendSay; } return true; })()");

  // ---------- 12. Resolve 0: no Resolve line; another login's press changes nothing ----------
  await clearConds();
  await setPools({ resolve: 0 });
  t0 = Date.now() - 500;
  await inPage(async ({ id }) => { await game.actors.get(id).addCondition("stunned"); return true; }, C);
  await sleep(4000);
  check((await notesSince(t0)).length === 0, "12. at Resolve 0 a Condition brings no note");
  await clearConds();
  if (cond) check(!(await ev(`MalusOptions.possible(${JSON.stringify(cond.id)}, 0)`)), "12. the hidden Claude login may not press the player's button");

  // ---------- 13. a Death: both Fate options, nothing spent ----------
  t0 = Date.now() - 500;
  await ev(`MalusOptions.tellPlayer({ actorUuid: ${JSON.stringify(C.uuid)}, kind: "death", why: "the PC step's test" })`);
  const death = await lastNote(t0);
  check(!!death && /Die Another Day/.test(death.text) && /How Did That Miss\?/.test(death.text) && death.buttons.length === 0,
    "13. a Death brings both Fate options, as words with no button", death);
  check((await pools()).fate === 1, "13. no Fate was spent");

  // ---------- 14. the DM's > Do: options, by the bridge; then with nothing held ----------
  await failTest();
  await sleep(1500);
  t0 = Date.now() - 500;
  const r1 = await (await fetch(`${BRIDGE}/do`, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "tutorial", lines: [`> Do: options ${C.name}`] }), signal: AbortSignal.timeout(60000) })).json();
  const a14 = JSON.stringify(r1.results ?? r1);
  check(/shown the full note/.test(a14), "14. > Do: options answers what was shown", a14);
  const marked = await lastNote(t0);
  check(!!marked && /The DM marks this failure as costly/.test(marked.text) && marked.buttons.includes("Reroll"), "14. the player gets the full note", marked);
  await setPools({ fortune: 0, resilience: 0 });
  const r2 = await (await fetch(`${BRIDGE}/do`, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "tutorial", lines: [`> Do: options ${C.name}`] }), signal: AbortSignal.timeout(60000) })).json();
  check(/holds nothing to spend/.test(JSON.stringify(r2.results ?? r2)), "14. with nothing held, the answer says so", r2);
  await setPools({ fortune: 2, resilience: 1, resolve: 3 });

  // ---------- 10. a foe's hit held on the copy: the full note, Give me a moment, then taken ----------
  t0 = Date.now() - 500;
  await ev(`MalusFight.ask("force", ${JSON.stringify([{ roll: 12, hitloc: 50 }])})`, 15000);
  const at = await ev(`MalusFight.ask("attack", ${JSON.stringify({ line: `> Attack: ${setup.foe.name} on ${C.token}`, mode: "tutorial" })})`, 30000);
  if (!at?.ok || !at.messageId) fail("10. the Bandit's attack was rolled from its line", at);
  else {
    const hid = await inPlayer(async (aid) => { for (let i = 0; i < 40; i++) { const h = game.messages.find((m) => m.type === "handler" && m.system?.opposedData?.attackerMessageId === aid); if (h) return h.id; await new Promise((r) => setTimeout(r, 500)); } return null; }, at.messageId);
    const d = await inPlayer(async ({ id, hid }) => {
      const a = game.actors.get(id);
      for (let i = 0; i < 30 && a.flags?.oppose?.opposeMessageId !== hid; i++) await new Promise((r) => setTimeout(r, 200));
      const t = await a.setupSkill("Dodge", { skipDialog: true });
      t.preData.roll = 94;
      await t.roll();
      return { roll: t.result?.roll, sl: t.result?.SL, failed: !!t.failed };
    }, { id: C.id, hid });
    info(`10. the copy's Dodge: ${JSON.stringify(d)}`);
    const held = await lastNote(t0, 20000);
    check(!!held && /^A hit is about to land on /.test(held.text) && /\+1 SL on your defence (turns this hit aside|takes 1 off the damage)/.test(held.text),
      "10. the held hit brings the full note, with what +1 SL would do", held);
    const offers = await inPlayer(() => MalusFight.fightOffers().map((o) => o.label));
    check(offers.includes("Give me a moment"), "10. the hit's buttons have Give me a moment", offers);
    await inPlayer(() => { MalusFight.fightOffers().find((o) => o.label === "Give me a moment")?.run(); return true; });
    await sleep(2500);
    const st = await ev(`MalusFight.ask("state")`, 15000);
    const rec = (st.recs ?? []).find((x) => x.id === hid) ?? null;   // this test's own hit (the engine keeps older ones)
    const left = rec?.until ? Math.round((rec.until - Date.now()) / 1000) : null;
    check(rec?.extended && left > 100, `10. the wait is now about 2 minutes (${left} s left)`, rec);
    // +1 SL inside the hold (an open question of the build): does the engine read the new defence when the hit lands?
    const sli = held?.buttons?.findIndex((b) => /\+1 SL/.test(b)) ?? -1;
    if (sli >= 0) {
      info(`10. +1 SL during the hold: ${await press(held.id, sli)}`);
      await sleep(4000);
      const after = await inPage((hid) => { const h = game.messages.get(hid); const r = h?.system?.opposedHandler?.resultMessage?.system ?? null;
        let dsl = null; try { dsl = game.messages.get(h?.system?.opposedData?.defenderMessageId)?.system?.test?.result?.SL ?? null; } catch {}
        return { defenceSL: dsl, fight: h?.getFlag("malus-narrator", "fight") ?? null, result: r ? JSON.stringify(r).slice(0, 300) : null }; }, hid);
      info(`10. after +1 SL: ${JSON.stringify(after)}`);
      check(after.defenceSL !== null && Number(after.defenceSL) === Number(d.sl) + 1, `10. +1 SL raised the defence's SL (${d.sl} -> ${after.defenceSL})`, after);
    } else info("10. no +1 SL button on the held note (none possible)");
    const offers2 = await inPlayer(() => MalusFight.fightOffers().map((o) => o.label));
    check(!offers2.includes("Give me a moment") && offers2.some((l) => /take it now/.test(l)), "10. once only; take it now is still there", offers2);
    await inPlayer(() => { MalusFight.fightOffers().find((o) => /take it now/.test(o.label))?.run(); return true; });
    let state = null;
    for (let i = 0; i < 30; i++) { state = await inPage((hid) => game.messages.get(hid)?.getFlag("malus-narrator", "fight")?.state ?? null, hid); if (state === "applied") break; await sleep(1000); }
    check(state === "applied", "10. the hit lands when taken", state);
  }

  // ---------- 15b. Off: nothing ----------
  await setLevel("off");
  t0 = Date.now() - 500;
  await inPage(async ({ id }) => { await game.actors.get(id).addCondition("stunned"); return true; }, C);
  await failTest();
  await sleep(4000);
  check((await notesSince(t0)).length === 0, "15. at Off, no note at all");
  await setLevel("all");
} catch (e) {
  fail("the test ran to its end", String(e?.message ?? e));
} finally {
  await closePlayer();
  info("the headless player browser is closed");
  await clearConds().catch(() => {});
  await setPools({ fortune: was.fortune, resolve: was.resolve, resilience: was.resilience, fate: was.fate, wounds: was.wounds }).catch(() => {});
  info(`the copy's pools are back: ${JSON.stringify(was)}`);
  await ev(`MalusFight.ask("quiet", false)`, 15000).catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}
finish();
