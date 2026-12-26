// A player's window for the vehicles tests (driven vehicles #131): a headless Edge logged in as a sandbox copy's player, so
// every press and every drag is that player's own, with their own rights. Two of them run side by side. The panel's
// buttons are pressed as a click; a test's gold button is rolled with a forced die.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const J = JSON.stringify;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// port: the window's own debug port; loaded: an expression that is true once this build's code runs in it
export function playerWindow(port, loaded) {
  const me = { child: null, dir: null, P: null, name: null };
  me.pv = (expr, ms = 30000) => evaluate(me.P, expr, ms);
  me.run = (fn, arg = null, ms = 60000) => me.pv(`(${fn.toString()})(${J(arg)})`, ms);
  me.open = async (name) => {
    if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
    me.name = name;
    me.dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-vehicles-test-"));
    me.child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${me.dir}`, "--mute-audio",
      "--window-size=1400,900", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore" });
    const pageAt = async (prefix) => {
      for (let i = 0; i < 60; i++) {
        try { const ps = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch { /* not up yet */ }
        await sleep(1000);
      }
      throw new Error(`the headless Edge for ${name} has no page at ${prefix}`);
    };
    const join = await pageAt(`${FOUNDRY}/join`);
    await sleep(2000);
    const joined = await evaluate(join, `(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
      const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
      if (!s) return "no join form at " + location.pathname;
      const o = [...s.options].find((o) => o.textContent.trim() === ${J(name)});
      if (!o) return "no " + ${J(name)} + " on the join form";
      if (o.disabled) return ${J(name)} + " is already logged in";
      s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(300);
      (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
      return "joining";
    })()`, 30000).catch(() => "");
    if (joined && joined !== "joining") throw new Error(joined);
    me.P = await pageAt(`${FOUNDRY}/game`);
    let ok = false;
    for (let i = 0; i < 90 && !ok; i++) { ok = await me.pv(`!!globalThis.game?.ready && !!globalThis.canvas?.ready && (${loaded})`, 5000).catch(() => false); if (!ok) await sleep(1000); }
    if (!ok) throw new Error(`${name} did not reach the game with this build loaded within 90 s`);
    await sleep(4000);
  };
  me.close = async () => {
    try {
      const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((r) => { ws.onopen = () => { ws.send(J({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
    } catch { /* closed already */ }
    try { me.child?.kill(); } catch { /* gone */ }
    me.child = null;
    await sleep(2500);
    try { if (me.dir) fs.rmSync(me.dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch { /* Edge still holds it: a temp folder */ }
  };
  // the panel's button, a click; else (no such button drawn) the same press by its API there, which answers why
  // more: {with: an animal's token, item, amount, place, value (a height)}
  me.press = (pcId, op, id, more = {}) => me.run(async ({ pcId, op, id, more }) => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), row = "#malus-dm .mdm-mount";
    const which = `${row} button[data-mount-op="${op}"][data-mount-id="${id}"]${more.with ? `[data-mount-with="${more.with}"]` : ""}`;
    let b = null;
    for (let i = 0; i < 16 && !(b = document.querySelector(which)); i++) await sleep(250);
    if (b) {
      const fill = (sel, v) => { const box = document.querySelector(`${row} ${sel}`); if (box && v !== undefined) box.value = v; };
      fill(`input[data-mount-for="${op}:${id}"]`, more.value);
      fill(`select[data-mount-item="${op}:${id}"]`, more.item);
      fill(`input[data-mount-amount="${op}:${id}"]`, more.amount);
      fill(`input[data-mount-place="${id}"]`, more.place);
      b.click(); await sleep(1500);
      return `panel: ${document.querySelector(`${row} .mdm-mount-said`)?.textContent ?? "clicked"}`;
    }
    return `api: ${await MalusMount.press(game.actors.get(pcId), op, { animal: id, ...more })}`;
  }, { pcId, op, id, more });
  // the buttons on the panel now: "op:id", "op:id:with" for a harness button
  me.ops = () => me.run(() => [...document.querySelectorAll("#malus-dm .mdm-mount button[data-mount-op]")].map((b) => [b.dataset.mountOp, b.dataset.mountId, b.dataset.mountWith].filter(Boolean).join(":")));
  me.notes = () => me.run(() => document.querySelector("#malus-dm .mdm-mount > span:not(.mdm-mount-said)")?.textContent ?? "");
  // an owed test rolled the way its gold button does, with a forced die -> "rolled ..." | why not
  me.rollOwed = (pcId, asker, roll) => me.run(async ({ id, asker, roll }) => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const done = globalThis.__rolledOwed ??= new Set();   // one just rolled stands here until the table's window has cleared it
    let e = null;
    for (let i = 0; i < 40 && !(e = MalusTests.owedFor(game.actors.get(id)).find((x) => x.asker === asker && !done.has(x.id))); i++) await sleep(500);
    if (!e) return "nothing owed here";
    const find = () => [...(foundry.applications.instances?.values?.() ?? [])].find((a) => typeof a?.bypass === "function" && a.actor?.id === id);
    for (let a; (a = find());) { try { await a.close(); } catch { break; } await sleep(200); }
    MalusTests.forced.push({ roll });
    let app = null;
    MalusTests.openOwed(e.id); for (let i = 0; i < 20 && !(app = find()); i++) await sleep(250);
    if (!app) { MalusTests.forced.pop(); return "no window opened"; }
    done.add(e.id);
    const what = `(${e.test?.skill ?? e.why}, ${e.test?.difficulty ?? "?"}${e.test?.modifier ? ` ${e.test.modifier}` : ""}${e.test?.slBonus ? `, ${e.test.slBonus} SL` : ""}: ${e.test?.why ?? e.why ?? ""})`;
    try { await app.constructor.submit.call(app, null); return `rolled ${what}`; }
    catch (x) { try { app.element?.querySelector?.("button[type=submit], button[data-action=submit]")?.click(); } catch { /* said below */ } return `rolled by its button ${what} (submit threw: ${String(x?.message ?? x).slice(0, 80)})`; }
  }, { id: pcId, asker, roll });
  // the player's own drag of a token they may move, the walls of no matter to Foundry (the code's own look at them is the test)
  // a token dragged there by this player's hand; via: the points it was led round on the way
  me.drag = (tokenId, x, y, via = []) => me.run(async ({ tokenId, x, y, via }) => {
    const t = canvas.scene?.tokens.get(tokenId);
    if (!t) return "no token";
    try { await t.move([...via, { x, y }], { method: "dragging", autoRotate: false, constrainOptions: { ignoreWalls: true, ignoreCost: true } }); }
    catch (e) { return `move threw: ${e.message}`; }
    await new Promise((r) => setTimeout(r, 2500));
    return `at ${t.x}, ${t.y}`;
  }, { tokenId, x, y, via });
  me.owns = (tokenId) => me.run((id) => { const t = canvas.scene?.tokens.get(id); return t ? !!t.isOwner : null; }, tokenId);
  // what this window's code last refused: a vehicle's way (vehicle.js), a Round's yards (move-limit.js)
  me.refused = () => me.run(() => MalusVehicle.test.refused().at(-1) ?? null);
  me.overLimit = () => me.run(() => MalusMoveLimit.refused().at(-1) ?? null);
  return me;
}
