// The GM screen beside the map (2026-11-21, issue #41, thread "Show the GM screen beside the map"; code:
// malus-narrator/gm-screen.js): the real test in Foundry, for the PC step. Run from the clone's top folder:
//   node dm-kit/build-test/gm-screen/test-beside-map.mjs              (the hidden Claude login and a player login)
//   node dm-kit/build-test/gm-screen/test-beside-map.mjs --no-player  (the hidden Claude login only)
// Needs: Foundry up with the Malus world, the hidden Claude login (Edge, CDP 9333), no player in the game, the push
// taken in (the narrator module is a link, so no deploy). It refuses to run when a player is logged in.
// 1. Reloads the hidden Claude login (so it runs the pushed module): the world setting is there and on, that login
//    shows no screen, and both pictures load; the rules side's small copy is made there, in a real Foundry page, and
//    its large view opens (and is closed) with no "show to players" control although that login is a GM.
// 2. Logs "Dustin (Player)" in from a brand-new headless Edge profile at 1920 x 1080 and checks, in that window:
//    the painted side (never the rules side) at the top of Foundry's right-hand column, beside the sidebar and not
//    over it; the small copy loaded; a screenshot of that window (a player's own view, so nothing hidden is on it)
//    saved in the temp folder for the PC step to look at; the large view is Foundry's image popout with no
//    "show to players" control; folding it, a reload (still folded), unfolding it. It keeps clear of other modules'
//    floating panels: none is over it (Calendaria's date bar and dome stood over it on 2026-11-21, so it now steps
//    down below them), nothing is drawn over the picture at 15 points, and a test panel put over it for a moment
//    (in that window only) steps it down and lets it come back. If the active scene is the GM
//    screen scene, it checks that the strip hides there, then shows it for the other checks without changing the
//    scene. Then it closes that browser and deletes its profile folder.
// It changes nothing in the world (the fold lives in that throwaway browser). The Gamemaster window is Dustin's: it
// picks the module up on its next load (F5) and shows the rules side there.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const PLAYER = "Dustin (Player)";
const PAINTED = "modules/wfrp4e-core/art/other/gm-screen.webp";
const RULES = "modules/wfrp4e-core/art/gm/gm-screen.webp";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PLAYER_PORT = 9337;
const SETTLE_MS = 6000;                                   // after "ready": the small copy is made a moment later
const SHOT = path.join(os.tmpdir(), "malus-gm-screen-player.png");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what} (at ${new Date().toTimeString().slice(0, 8)})${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));

// What a Foundry page says about the strip, read in that page.
const STATE = `(() => {
  let on = null; try { on = game.settings.get("malus-narrator", "gmScreenBeside"); } catch (e) { on = "not registered: " + e.message; }
  const el = document.getElementById("malus-gm-screen");
  const chat = document.getElementById("chat-notifications")?.getBoundingClientRect();
  return {
    ready: !!game?.ready, world: game.world?.id ?? null, self: game.user?.name ?? null, isGM: !!game.user?.isGM,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    playerId: game.users.getName(${JSON.stringify(PLAYER)})?.id ?? null,
    narrator: !!game.modules.get("malus-narrator")?.active, core: !!game.modules.get("wfrp4e-core")?.active,
    setting: on, element: !!el, parent: el?.parentElement?.id ?? null, first: el?.parentElement?.firstElementChild === el,
    marker: globalThis.MalusGmScreen ? MalusGmScreen.state() : null,
    rulesShown: [...document.images].some((i) => i.closest("#malus-gm-screen") && (i.currentSrc || i.src).includes("/art/gm/")) || !!globalThis.MalusGmScreen && MalusGmScreen.state().side === "gm",
    chat: chat ? { left: Math.round(chat.left), width: Math.round(chat.width) } : null,
    activeScene: game.scenes.active?.name ?? null, origin: performance.timeOrigin,
  };
})()`;

// One raw CDP call (the shared helper only evaluates).
function cdp(page, method, params = {}, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error(`CDP ${method} timeout`)); }, timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params }));
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id !== 1) return; clearTimeout(t); ws.close(); m.error ? reject(new Error(m.error.message)) : resolve(m.result); };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }

async function waitReady(getPage, was) {
  const end = Date.now() + 90000;
  while (Date.now() < end) {
    await sleep(1500);
    const p = await getPage();
    if (!p) continue;
    try {
      const r = await evaluate(p, "(() => ({ origin: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in }))()", 5000);
      if (!r || r.origin === was || !r.ready) continue;
      await sleep(SETTLE_MS);
      return p;
    } catch { /* still loading */ }
  }
  return null;
}
async function reload(page, getPage) {
  let was = null;
  try { was = await evaluate(page, "performance.timeOrigin", 5000); } catch { /* the wait below still needs a new page */ }
  try { await evaluate(page, "setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch { /* the page goes away */ }
  return waitReady(getPage, was);
}

// ---------- 1. the table, and the hidden Claude login ----------
const before = await evaluate(found.page, STATE, 10000);
console.log(`world ${before.world}, this login ${before.self}, players: ${before.players.join(", ") || "none"}, active scene: ${before.activeScene ?? "none"}`);
if (before.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (before.players.length) { console.log("FAIL players are in the game: test later (workflow rule 4)"); process.exit(1); }
if (!before.narrator) { console.log("FAIL Malus Narrator is not active in the world"); process.exit(1); }
if (!before.core) { console.log("FAIL the WFRP4e Core module is not active, so there are no screen pictures"); process.exit(1); }

const claude = await reload(found.page, async () => (await findGamePage()).page);
if (!claude) { console.log("FAIL the hidden Claude login did not come back within 90 s of its reload"); process.exit(1); }
found.page = claude;
const c = await evaluate(claude, STATE, 10000);
check(c.setting === true, '1. the world setting "GM screen beside the map" is registered and on', c.setting);
check(!c.element && !c.marker, "1. the hidden Claude login shows no screen", { element: c.element, marker: !!c.marker });
const pics = await evaluate(claude, `(async () => {
  const out = {};
  for (const [k, src] of Object.entries({ painted: ${JSON.stringify(PAINTED)}, rules: ${JSON.stringify(RULES)} })) {
    try { const r = await fetch(src, { cache: "no-store" }); const b = r.ok ? await createImageBitmap(await r.blob()) : null; out[k] = { status: r.status, width: b?.width ?? null, height: b?.height ?? null }; b?.close?.(); }
    catch (e) { out[k] = { error: String(e?.message ?? e) }; }
  }
  const m = await import("/modules/malus-narrator/gm-screen.js");
  const small = await m.smallCopy(m.SIDES.gm.src);
  if (small.small) URL.revokeObjectURL(small.url);
  out.rulesSmall = { small: small.small, width: small.width ?? null, height: small.height ?? null, why: small.why ?? null };
  // the large view as a Gamemaster window opens it (this login is a GM, so a "show" control would be visible here)
  const app = m.enlarge("gm");
  await new Promise((r) => setTimeout(r, 2500));
  out.big = { open: !!app?.rendered, src: app?.options?.src ?? null, title: app?.options?.window?.title ?? null,
    controls: app ? [...app._headerControlButtons()].map((c) => c.action) : null };
  await app?.close?.();
  return out;
})()`, 60000);
check(pics.painted?.status === 200 && pics.painted.width === 4560 && pics.painted.height === 1607, "1. the painted side loads in Foundry, 4560 x 1607", pics.painted);
check(pics.rules?.status === 200 && pics.rules.width === 10205 && pics.rules.height === 3319, "1. the rules side loads in Foundry, 10205 x 3319", pics.rules);
check(pics.rulesSmall?.small === true && pics.rulesSmall.width === 900, "1. the rules side's small copy for a Gamemaster window is made (900 px across)", pics.rulesSmall);
check(pics.big?.open && pics.big.src === RULES, "1. a Gamemaster's click shows the rules side large in Foundry's own image popout", pics.big);
check(pics.big?.open && Array.isArray(pics.big.controls) && !pics.big.controls.includes("shareImage"),
  '1. that large view has no "show to players" control, even for a Gamemaster', pics.big);

// ---------- 2. a player's window ----------
if (process.argv.includes("--no-player")) info("2. the player check was skipped (--no-player)");
else await player().catch((e) => fail("2. the player check ran", String(e?.message ?? e)));

console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
process.exit(fails ? 1 : 0);

async function player() {
  if (!before.playerId) throw new Error(`no user "${PLAYER}" in the world`);
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-gm-screen-test-"));
  const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PLAYER_PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1920,1080", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore", detached: false });
  try {
    const pageAt = async (prefix, tries = 60) => {
      for (let i = 0; i < tries; i++) {
        try { const ps = await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
        await sleep(1000);
      }
      return null;
    };
    const join = await pageAt(`${FOUNDRY}/join`);
    if (!join) throw new Error(`the headless Edge has no page at ${FOUNDRY}/join`);
    await sleep(2000);
    // Foundry v14's join form, filled as the welcome-quiet and music-fit tests do (those work)
    const joined = await evaluate(join, `(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
      const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
      if (!s) return "no join form at " + location.pathname;
      const o = [...s.options].find((o) => o.value === ${JSON.stringify(before.playerId)} || o.textContent.trim() === ${JSON.stringify(PLAYER)});
      if (!o) return "no ${PLAYER} on the join form";
      if (o.disabled) return "${PLAYER} is already logged in";
      s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(300);
      (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
      return "joining";
    })()`, 30000);
    if (joined !== "joining") throw new Error(joined);
    let game_ = await waitReady(() => pageAt(`${FOUNDRY}/game`, 1), null);
    if (!game_) throw new Error(`${PLAYER} did not reach the game within 90 s`);

    let p = await evaluate(game_, STATE, 10000);
    check(p.self === PLAYER && !p.isGM, `2. a brand-new headless Edge is in the game as ${PLAYER}`, p.self);
    check(!!p.marker, "2. the player's window runs the pushed module (gm-screen.js)", p.marker);
    if (!p.marker) return;
    check(p.marker.side === "players" && p.marker.src === PAINTED, "2. a player gets the painted side", { side: p.marker.side, src: p.marker.src });
    check(p.rulesShown === false, "2. the rules side is nowhere in the player's window", p.rulesShown);
    check(p.parent === "ui-right-column-1" && p.first, "2. it is the first thing in Foundry's right-hand column (above the chat notifications)", { parent: p.parent, first: p.first });
    check(p.marker.folded === false, "2. a fresh browser starts unfolded", p.marker.folded);
    if (p.marker.screenScene) {
      check(!p.marker.shown, `2. the active scene "${p.activeScene}" is the GM screen itself, so the strip hides there`, p.marker);
      await evaluate(game_, "MalusGmScreen.onScene(null), true", 5000);                  // show it for the checks below
      await sleep(500);
      p = await evaluate(game_, STATE, 10000);
    }
    const m = p.marker, b = m.box ?? {};
    check(m.shown, "2. it shows in the player's window", m);
    check(m.picture?.small === true && m.loaded && m.natural?.width === 900, "2. its small copy (900 px across) is loaded", { picture: m.picture, loaded: m.loaded, natural: m.natural });
    info(`2. its box: ${JSON.stringify(b)}, the sidebar's left edge ${m.sidebarLeft}, the chat notifications ${JSON.stringify(p.chat)}, window ${JSON.stringify(m.view)}`);
    const hud = await evaluate(game_, `(() => { const h = document.getElementById("calendaria-hud"); if (!h) return null;
      const r = h.getBoundingClientRect(), d = h.querySelector(".dome")?.getBoundingClientRect();
      const box = (x) => x && { left: Math.round(x.left), top: Math.round(x.top), width: Math.round(x.width), height: Math.round(x.height) };
      return { bar: box(r), dome: box(d), opacity: getComputedStyle(h).opacity }; })()`, 5000);
    info(`2. Calendaria's HUD in this window: ${hud ? JSON.stringify(hud) : "none"}; floating panels the screen keeps clear of: ${JSON.stringify(m.panels)}; it stepped down ${m.shift} px`);
    check(b.top >= 0 && b.top - (m.shift ?? 0) <= 40 && b.top <= (m.view?.height ?? 1080) / 3,
      m.shift ? "2. it stands at the top of the window, just below a floating panel there" : "2. it stands at the top of the window", { box: b, shift: m.shift });
    const over = (p) => p.left < b.left + b.width && p.right > b.left && p.top < b.top + b.height && p.bottom > b.top;
    check(Array.isArray(m.panels) && !m.panels.some(over), "2. no floating panel (Calendaria's date bar and dome, for one) is over it", { box: b, panels: m.panels });
    const hits = await evaluate(game_, `(() => { const r = document.querySelector("#malus-gm-screen .mgs-picture").getBoundingClientRect(), out = [];
      for (const fx of [0.05, 0.25, 0.5, 0.75, 0.95]) for (const fy of [0.1, 0.5, 0.9]) {
        const x = Math.round(r.left + fx * r.width), y = Math.round(r.top + fy * r.height), e = document.elementFromPoint(x, y);
        if (!e?.closest("#malus-gm-screen")) out.push({ x, y, top: e ? (e.id ? "#" + e.id : e.tagName.toLowerCase() + "." + [...e.classList].join(".")) + " in " + (e.closest("[id]")?.id ?? "?") : null });
      } return out; })()`, 5000);
    check(hits.length === 0, "2. nothing is drawn over the picture (15 points across it, each one the picture itself)", hits);
    check(m.sidebarLeft !== null && b.left + b.width <= m.sidebarLeft + 1 && b.left + b.width >= m.sidebarLeft - 60, "2. it stands beside the sidebar and not over it", { box: b, sidebarLeft: m.sidebarLeft });
    check(b.width >= 200 && b.width <= 600 && Math.abs(b.width / b.height - 4560 / 1607) < 0.15, "2. it keeps the picture's shape at about the sidebar's width", b);
    try {
      const shot = await cdp(game_, "Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(SHOT, Buffer.from(shot.data, "base64"));
      info(`2. a screenshot of the player's window: ${SHOT} (look at it: the screen at the top right, beside the sidebar)`);
    } catch (e) { info(`2. no screenshot: ${e.message}`); }

    // a floating panel coming and going: a frameless app put over the screen steps it down within a second; gone, it comes back
    const moved = await evaluate(game_, `(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const top = () => Math.round(document.getElementById("malus-gm-screen").getBoundingClientRect().top);
      const was = top(), r = document.getElementById("malus-gm-screen").getBoundingClientRect();
      const f = document.createElement("div"); f.id = "malus-gm-screen-test-panel"; f.className = "application";
      Object.assign(f.style, { position: "fixed", left: (r.left - 40) + "px", top: (r.top + 20) + "px", width: "200px", height: "40px", zIndex: 100, background: "#400" });
      document.body.append(f); await sleep(1600);
      const under = top(), bottom = Math.round(f.getBoundingClientRect().bottom);
      f.remove(); await sleep(1600);
      return { was, under, panelBottom: bottom, back: top() };
    })()`, 15000);
    check(moved.under >= moved.panelBottom + 6 && Math.abs(moved.back - moved.was) <= 2,
      "2. a floating panel put over it steps it down below the panel within a second, and it comes back when the panel goes", moved);

    // the large view
    const big = await evaluate(game_, `(async () => {
      const ok = MalusGmScreen.enlarge();
      await new Promise((r) => setTimeout(r, 2500));
      const apps = [...(foundry.applications?.instances?.values?.() ?? [])].filter((a) => a.constructor?.name === "ImagePopout" && a.rendered);
      const a = apps.find((x) => String(x.options?.src).includes("gm-screen"));
      const out = { ok, open: !!a, src: a?.options?.src ?? null, title: a?.options?.window?.title ?? null,
        controls: a ? [...a._headerControlButtons()].map((c) => c.action) : null, width: Math.round(a?.position?.width ?? 0) };
      await a?.close?.();
      return out;
    })()`, 20000);
    check(big.ok && big.open && big.src === PAINTED, "2. a click shows it large in Foundry's own image popout", big);
    check(big.open && Array.isArray(big.controls) && !big.controls.includes("shareImage"), '2. the large view has no "show to players" control', big);

    // fold, reload, unfold
    await evaluate(game_, "MalusGmScreen.fold(), true", 5000);
    p = await evaluate(game_, STATE, 10000);
    check(p.marker.folded && !p.marker.shown && p.marker.saved?.folded === true && (p.marker.box?.height ?? 99) <= 40,
      "2. folding leaves one small button, saved in this browser", { folded: p.marker.folded, saved: p.marker.saved, box: p.marker.box });
    game_ = await reload(game_, () => pageAt(`${FOUNDRY}/game`, 1));
    if (!game_) throw new Error("the player's window did not come back within 90 s of its reload");
    p = await evaluate(game_, STATE, 10000);
    check(p.marker?.folded === true, "2. after a reload (F5) it is still folded", p.marker);
    await evaluate(game_, "MalusGmScreen.unfold(), true", 5000);
    p = await evaluate(game_, STATE, 10000);
    check(p.marker.folded === false && p.marker.saved?.folded === false, "2. unfolding brings it back, saved", { folded: p.marker.folded, saved: p.marker.saved });
  } finally {
    try {
      const v = await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
    } catch { /* already gone */ }
    try { child.kill(); } catch {}
    await sleep(2000);
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); info("2. the headless player browser is closed and its profile folder deleted"); }
    catch { info(`2. the headless player browser is closed; its profile folder stays in the temp folder: ${dir}`); }
  }
}
