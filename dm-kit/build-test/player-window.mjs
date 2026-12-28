// A player's window for a PC test: a headless Edge logged in as one of the world's players (the sandbox copies' own
// logins, no password), beside the hidden Claude login that runs the test. Shared by the tests written since 2026-12-23
// (sailing #132 first); the older ones carry their own copy of it. Several may run side by side, each on its own port:
//   const W = playerWindow({ port: 9347, ready: "!!globalThis.MalusSail" });   ready: what must be loaded there
//   await W.open("<player>"); await W.run((x) => ..., arg); await W.rollOwed(actorId, "sail", { sl: 2 }); await W.close();
// before: a script (its source) that runs in the game's page ahead of Foundry's own, for a test of what happens while it loads.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// a page kept told to run `source` first in every document it opens, until the answer is called
async function runFirst(page, source) {
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, no) => {
    ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Page.enable" })); ws.send(JSON.stringify({ id: 2, method: "Page.addScriptToEvaluateOnNewDocument", params: { source } })); };
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id === 2) (m.error ? no(new Error(m.error.message)) : ok()); };
    ws.onerror = () => no(new Error("CDP connection failed"));
  });
  return () => { try { ws.close(); } catch {} };
}

export function playerWindow({ port, ready = "true", before = null }) {
  let child = null, dir = null, page = null;
  const me = { name: null };
  me.pv = (expr, ms = 30000) => evaluate(page, expr, ms);
  me.page = () => page;                                  // for one DevTools call on it (a picture: ../effects/fx-lib.mjs cdp)
  me.run = (fn, arg = null, ms = 60000) => me.pv(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
  const pageAt = async (prefix) => {
    for (let i = 0; i < 60; i++) {
      try { const p = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
      await sleep(1000);
    }
    throw new Error(`the headless Edge for ${me.name} has no page at ${prefix}`);
  };
  me.open = async (name) => {
    if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
    me.name = name;
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-player-window-"));
    child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "--mute-audio",
      "--window-size=1400,900", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore" });
    const join = await pageAt(`${FOUNDRY}/join`);
    await sleep(2000);
    const done = before ? await runFirst(join, before) : () => {};
    const joined = await evaluate(join, `(async (name) => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 30 && !document.querySelector("select"); i++) await sleep(500);
      const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
      if (!s) return "no join form at " + location.pathname;
      const o = [...s.options].find((o) => o.textContent.trim() === name);
      if (!o) return "no " + name + " on the join form";
      if (o.disabled) return name + " is already logged in";
      s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(300);
      (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
      return "joining";
    })(${JSON.stringify(name)})`, 30000).catch(() => "");   // the page left while it answered: it joined
    if (joined && joined !== "joining") throw new Error(joined);
    page = await pageAt(`${FOUNDRY}/game`);
    let ok = false;
    for (let i = 0; i < 90 && !ok; i++) { ok = await me.pv(`!!globalThis.game?.ready && !!globalThis.canvas?.ready && !!globalThis.MalusTests && (${ready})`, 5000).catch(() => false); if (!ok) await sleep(1000); }
    if (!ok) throw new Error(`${name} did not reach the game, with ${ready}, within 90 s`);
    done();
    await sleep(4000);
  };
  me.close = async () => {
    if (!child) return;
    try {
      const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
    } catch {}
    try { child.kill(); } catch {}
    child = null; page = null;
    await sleep(2500);
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
  };
  // What a character owes here for one asker, once it has come: {id, step, why, skill, difficulty, modifier, slBonus} | null
  me.owes = (actorId, asker, { step = null, ms = 15000 } = {}) => me.run(async ({ actorId, asker, step, ms }) => {
    const done = globalThis.__rolledOwed ??= new Set();   // one just rolled stands here until the table's window has cleared it
    for (const end = Date.now() + ms; ;) {
      const e = MalusTests.owedFor(game.actors.get(actorId)).find((x) => x.asker === asker && (!step || x.data?.step === step) && !done.has(x.id));
      if (e) return { id: e.id, step: e.data?.step ?? null, why: e.why ?? e.test?.why ?? null, skill: e.test?.skill ?? null, difficulty: e.test?.difficulty ?? null, modifier: e.test?.modifier ?? 0, slBonus: e.test?.slBonus ?? 0 };
      if (Date.now() >= end) return null;
      await new Promise((r) => setTimeout(r, 400));
    }
  }, { actorId, asker, step, ms }, ms + 15000);
  // The owed test rolled the way its gold button does, its d100 set: {roll: 95}, or {sl: 2}, the die that gives those SL
  // with the test's own modifier and SL bonus -> {said, roll, ...what was owed}. step: that one, once it is owed.
  me.rollOwed = async (actorId, asker, { roll = null, sl = null, step = null } = {}) => {
    const owed = await me.owes(actorId, asker, { step });
    const told = (x) => { if (!/^rolled/.test(x.said)) console.log(`INFO    ${me.name}'s window, the ${step ?? asker} test: ${x.said}`); return x; };
    if (!owed) return told({ said: `owes no ${step ?? asker} test here` });
    const out = await me.run(async ({ actorId, owed, roll, sl }) => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), a = game.actors.get(actorId);
      const find = () => [...(foundry.applications.instances?.values?.() ?? [])].find((x) => typeof x?.bypass === "function" && x.actor?.id === actorId);
      let die = roll;
      if (die == null) {
        const DIFF = { veasy: 60, easy: 40, average: 20, challenging: 0, difficult: -10, hard: -20, vhard: -30 };
        const t = Number(a.itemTypes.skill.find((i) => i.name === owed.skill)?.system?.total?.value ?? 0) + DIFF[owed.difficulty] + owed.modifier;
        const tens = Math.floor(t / 10) + owed.slBonus - sl;
        die = [7, 3, 8, 2, 6, 4, 1, 9, 5, 0].map((u) => tens * 10 + u).find((r) => r > 5 && r < 96 && r % 11 && (r <= t) === (sl - owed.slBonus >= 0));
        if (die == null) return { said: `no die gives ${sl} SL against ${t}` };
      }
      for (let x; (x = find());) { try { await x.close(); } catch { break; } await sleep(200); }
      MalusTests.forced.push({ roll: die });
      let app = null;
      MalusTests.openOwed(owed.id);
      for (let i = 0; i < 20 && !(app = find()); i++) await sleep(250);
      if (!app) { MalusTests.forced.pop(); return { said: "no window opened", roll: die }; }
      (globalThis.__rolledOwed ??= new Set()).add(owed.id);
      try { await app.constructor.submit.call(app, null); return { said: "rolled", roll: die }; }
      catch (x) { try { app.element?.querySelector?.("button[type=submit], button[data-action=submit]")?.click(); } catch {} return { said: `rolled by the button (submit threw: ${String(x?.message ?? x).slice(0, 80)})`, roll: die }; }
    }, { actorId, owed, roll, sl });
    return told({ ...owed, ...out });
  };
  return me;
}
