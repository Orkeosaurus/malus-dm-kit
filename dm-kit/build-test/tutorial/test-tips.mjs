// Guided tutorial, Build 2 (issue #101, brief project-files/briefs/tutorial-adventure.md, "How to check it worked", step 3
// "With Build 2: each tip appears in the right window only, once"): the Tips box, the host tips, the report page, for the
// PC step. Nothing here names the tutorial's story: lessons by id.
//
//   node dm-kit/build-test/tutorial/test-tips.mjs check
//
// Needs what test-tutorial.mjs needs (Foundry up with the Malus world, the hidden "Claude" login on debug port 9333, no
// player logged in, the deploy done: tips.json beside the tutorial's data, the module files; the DM bridge running; the
// sandbox built). Back up the world first: it starts a tutorial, claims with two existing logins and ends it (the end
// bins the play copies and writes a page in Journal > Sandbox > "Tutorial reports"). The hidden login takes part in the
// tips only while this test switches it on (MalusTips.test); events are fired on it as if seen in a player's or the
// host's window, and the real hooks are checked with one door opened and shut on a tutorial map.
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed. Self-contained.

const CDP_PORT = 9333, FOUNDRY = "http://localhost:30000", BRIDGE = "http://127.0.0.1:30777";
const RELOAD_WAIT_S = 120;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function findGamePage() {
  let pages;
  try { pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return null; }
  return pages.find((p) => p.type === "page" && p.url.startsWith(`${FOUNDRY}/game`)) ?? null;
}
function evaluate(page, expression, timeoutMs = 600000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("CDP timeout")); }, timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, returnByValue: true, awaitPromise: true } }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id !== 1) return;
      clearTimeout(t); ws.close();
      if (m.result?.exceptionDetails) reject(new Error(m.result.exceptionDetails.exception?.description ?? "page error"));
      else resolve(m.result?.result?.value);
    };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}
let page;
const inPage = (fn, arg = null) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`);
let failed = 0;
const check = (name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
const info = (name, detail) => console.log(`INFO  ${name}: ${String(detail).replace(/\n/g, "\n      ")}`);
const bridgeGet = async (p) => { try { return await (await fetch(BRIDGE + p, { signal: AbortSignal.timeout(10000) })).json(); } catch (e) { return { error: e.message }; } };

function setup() {
  const SB = async (a) => { const m = game.macros.getName("Sandbox setup"); if (!m) return "(no Sandbox setup macro)"; try { return String(await m.execute({ args: a }) ?? ""); } catch (e) { return `(threw: ${e.message})`; } };
  const SM = async (a) => { const m = game.macros.getName("Scene Maker"); try { return String(await m.execute({ args: { space: "sandbox", ...a } }) ?? ""); } catch (e) { return `(threw: ${e.message})`; } };
  window.__tu = { SB, SM };
  return { ready: game.ready, gm: game.user.isGM, user: game.user.name, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    logins: game.users.filter((u) => !u.isGM).map((u) => ({ id: u.id, name: u.name })), host: game.users.find((u) => u.isGM && u.name !== "Claude")?.id ?? null,
    sandbox: !!game.journal.getName("DM Helper (Sandbox)"), active: game.scenes.active?.id ?? null };
}
// reload the hidden login first, so it runs the module files the deploy just brought (the first PC step, 2026-12-05,
// ran a page loaded before the deploy: party.js without sandboxPCOf); same wait as the sandbox's test-sandbox.mjs
async function reloadClaude() {
  let was = null;
  try { was = await evaluate(page, "performance.timeOrigin", 5000); } catch (e) { /* the wait below still needs a new page */ }
  try { await evaluate(page, "setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch (e) { /* the page goes away */ }
  let last = null, spaceSeen = null;
  const until = Date.now() + RELOAD_WAIT_S * 1000;
  while (Date.now() < until) {
    await sleep(1500);
    const p = await findGamePage();
    if (!p) continue;
    page = p;
    try {
      const r = await evaluate(page, "(() => ({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in, space: !!globalThis.MalusSpace }))()", 5000);
      if (!r || r.origin === was || !r.ready) continue;
      last = r;
      if (r.space) { spaceSeen ??= Date.now(); if (Date.now() - spaceSeen >= 6000) return r; }
    } catch (e) { /* still loading */ }
  }
  return last;
}


const wait = async (fn, ms = 15000) => { const until = Date.now() + ms; let v; while (Date.now() < until) { v = await fn(); if (v) return v; await sleep(700); } return v; };
const seenIn = async (lid, who) => { const r = await bridgeGet("/tutorial"); return !!r.run?.seen?.[lid]?.[who]; };

page = await findGamePage();
if (!page) { console.log("FAIL  the hidden Claude login is not in the world (Start Malus, or node tools/claude-login.mjs)"); process.exit(1); }
const up = await reloadClaude();
check("the Claude login reloaded with the narrator module's space rule", !!up?.space, up ? "" : `the page did not come back in ${RELOAD_WAIT_S} s`);
if (!up?.space) process.exit(1);
const s = await inPage(setup);
if (!s?.ready || !s.gm) { console.log(`FAIL  the Claude login is not a ready GM (${JSON.stringify(s)})`); process.exit(1); }
if (s.players.length) { console.log(`FAIL  players are logged in (${s.players.join(", ")}): test only with nobody playing`); process.exit(1); }
if (!s.sandbox) { console.log("FAIL  there is no sandbox (Sandbox setup build)"); process.exit(1); }
const A = s.logins[0], B = s.logins[1] ?? null;
if (!A || !s.host) { console.log("FAIL  needs a player login and the host's Gamemaster login to claim with"); process.exit(1); }
const loaded = await inPage(() => ({ tips: globalThis.MalusTips?.build ?? null, setting: game.settings.settings.has("malus-narrator.tutorialTips"),
  hostName: game.users.find((u) => u.isGM && u.name !== "Claude")?.name ?? null, hubIsGMWindow: !!game.users.find((u) => u.active && u.isGM && u.name !== "Claude"),
  claudeId: game.user.id }));
check("the Tips box module is loaded and its world setting registered", !!loaded.tips && loaded.setting, JSON.stringify(loaded));
if (!loaded.tips) process.exit(1);
info("the hub", loaded.hubIsGMWindow ? "the host's Gamemaster window is open: it records the marks" : "no Gamemaster window: the hidden login records the marks (test switch)");
const was = await inPage(() => game.scenes.active?.id ?? null);
if ((await bridgeGet("/tutorial")).running) info("a tutorial was still running; ended it first", (await inPage(() => window.__tu.SB({ action: "tutorial", op: "end" }))).split("\n")[0]);

// ---- start, claims, the setting mirrors the bridge ----
const st = await inPage(() => window.__tu.SB({ action: "tutorial", op: "start" }));
check("start", /^Tutorial started/.test(st), st.split("\n")[0]);
const plays = await inPage(() => game.actors.filter((x) => x.getFlag("world", "tutorialPlay")).map((x) => x.name));
await inPage((a) => window.__tu.SB({ action: "tutorial", op: "claim", user: a.u, actor: a.x }), { u: A.id, x: plays[0] });
await inPage((a) => window.__tu.SB({ action: "tutorial", op: "claim", user: a.u, actor: a.x }), { u: s.host, x: plays[1] });
await inPage(async () => { globalThis.MalusTips.test = true; await globalThis.MalusTips.reload(); await globalThis.MalusTips.mirror(); });
const run = await bridgeGet("/tutorial");
const mirrored = await wait(() => inPage(() => globalThis.MalusTips.state()).then((x) => x?.started === undefined ? null : x));
check("the world setting mirrors the bridge's run", mirrored?.started === run.run?.started, `setting ${mirrored?.started}, bridge ${run.run?.started}`);

// ---- a player's event: that player's tip, once ----
const asA = { user: A.name, plays: true, host: false, hub: false };
const m1 = await inPage((c) => globalThis.MalusTips.fire({ kind: "roll", skill: true }, c), asA);
check("a player's first test marks the test tip for that player", JSON.stringify(m1) === JSON.stringify([{ id: "test", who: A.name }]), JSON.stringify(m1));
check("the bridge records it for the report", await wait(() => seenIn("test", A.name)));
const m2 = await inPage((c) => globalThis.MalusTips.fire({ kind: "roll", skill: true }, c), asA);
check("the same thing again shows nothing (once)", Array.isArray(m2) && m2.length === 0, JSON.stringify(m2));
const vA = await wait(() => inPage((id) => globalThis.MalusTips.viewFor(id), A.id).then((v) => (v?.includes("test") ? v : null)));
check("that player's box holds the tip", !!vA?.includes("test"), JSON.stringify(vA));
if (B) check("another player's box does not", !(await inPage((id) => globalThis.MalusTips.viewFor(id), B.id))?.includes("test"));

// ---- a host event: the host's tip, never a player's or the hidden login's ----
const asHost = { user: loaded.hostName, plays: true, host: true, hub: !loaded.hubIsGMWindow };
const m3 = await inPage((c) => globalThis.MalusTips.fire({ kind: "host", what: "join" }, c), asHost);
check("a player joining marks the host's tip", m3.some((m) => m.id === "host-players"), JSON.stringify(m3));
await wait(() => seenIn("host-players", "*"));
const vH = await wait(() => inPage((id) => globalThis.MalusTips.viewFor(id), s.host).then((v) => (v?.includes("host-players") ? v : null)));
check("the host's Gamemaster window holds it", !!vH?.includes("host-players"), JSON.stringify(vH));
check("a player's window never holds a host tip", !(await inPage((id) => globalThis.MalusTips.viewFor(id), A.id)).some((t) => t.startsWith("host-")));
check("the hidden login never holds one", (await inPage((id) => globalThis.MalusTips.viewFor(id), loaded.claudeId)).length === 0);
const m4 = await inPage((c) => globalThis.MalusTips.fire({ kind: "host", what: "join" }, { ...c, host: false }), asA);
check("a player's window cannot mark a host lesson", m4.length === 0, JSON.stringify(m4));

// ---- a real hook: a door opened on a tutorial map is the doors tip for the table ----
const door = await inPage(async () => {
  for (const sc of game.scenes.filter((x) => String(x.getFlag("world", "sandboxFixed") ?? "").startsWith("tutorial-"))) {
    const w = sc.walls.find((x) => x.door && x.ds === 0);
    if (w) { await w.update({ ds: 1 }); await new Promise((r) => setTimeout(r, 800)); await w.update({ ds: 0 }); return sc.name; }
  }
  return null;
});
if (door) check("a door opened on a tutorial map marks the doors tip for the table (the real hook)", await wait(() => seenIn("doors", "*")), door);
else info("doors", "no closed door on the tutorial's maps to try");

// ---- the box itself, on this window while the test switch is on ----
const box = await inPage(async (id) => {
  const sc = game.scenes.get(id); if (sc && canvas.scene?.id !== id) await sc.view();
  await new Promise((r) => setTimeout(r, 1500));
  const el = document.getElementById("malus-tips");
  const v = globalThis.MalusTips.view();
  return { el: !!el, hidden: el?.hidden ?? null, text: el?.innerText?.slice(0, 200) ?? "", view: { shown: v.shown, why: v.why ?? null, n: v.list?.length ?? 0 },
    under: el?.previousElementSibling?.id ?? el?.parentElement?.id ?? null };
}, run.run ? (await inPage(() => game.scenes.active?.id)) : null);
check("the box shows on a sandbox map, under the GM screen, with a host tip", box.el && box.hidden === false && /Tips/.test(box.text), JSON.stringify(box));
await inPage(() => { globalThis.MalusTips.test = false; });
const off = await inPage(() => ({ v: globalThis.MalusTips.view(), hidden: document.getElementById("malus-tips")?.hidden ?? true }));
check("the hidden login shows no box once the test switch is off", off.v.shown === false && off.hidden === true, JSON.stringify(off.v));

// ---- the report page ----
const stat = await inPage(() => window.__tu.SB({ action: "tutorial", op: "status" }));
const pg1 = await inPage(() => { const j = game.journal.find((x) => x.getFlag("world", "tutorialReport")); return j ? { name: j.name, folder: j.folder?.name, pages: j.pages.map((p) => p.name), now: j.pages.find((p) => p.getFlag("world", "tutorialReportNow"))?.text?.content ?? "" } : null; });
check("status writes the report page \"Running now\" in Journal > Sandbox, with the tip seen", pg1?.folder === "Sandbox" && /<td>test \*<\/td><td>[^<]*\S[^<]*<\/td>/.test(pg1.now) && !/<td>test \*<\/td><td>-<\/td>/.test(pg1.now) && /Report page/.test(stat),
  JSON.stringify({ folder: pg1?.folder, pages: pg1?.pages, testRow: /<tr><td>test \*.*?<\/tr>/.exec(pg1?.now ?? "")?.[0] ?? null, status: /Report page.*/.exec(stat)?.[0] ?? null }));
const end = await inPage(() => window.__tu.SB({ action: "tutorial", op: "end" }));
info("end", end.split("\n").slice(0, 3).join(" | "));
const pg2 = await inPage(() => { const j = game.journal.find((x) => x.getFlag("world", "tutorialReport")); return j ? { pages: j.pages.map((p) => p.name), now: !!j.pages.find((p) => p.getFlag("world", "tutorialReportNow")) } : null; });
check("end adds an \"Ended\" page and takes \"Running now\" away", !!pg2 && !pg2.now && pg2.pages.some((n) => /^Ended /.test(n)), JSON.stringify(pg2));
await inPage(() => globalThis.MalusTips.mirror());
const cleared = await wait(() => inPage(() => globalThis.MalusTips.state()).then((x) => (!x?.started ? true : null)));
check("after the end the setting is empty: no box anywhere", !!cleared);
await inPage(async (id) => {
  let sc = game.scenes.get(id);
  if (!sc || sc.getFlag("world", "buildBin")) sc = game.scenes.find((x) => x.getFlag("world", "sandboxFixed") === "hub");
  if (sc && !sc.active) await sc.activate();
}, was);
console.log(failed ? `\n${failed} check(s) FAILED` : "\nall checks passed");
process.exit(failed ? 1 : 0);
