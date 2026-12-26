// Test sandbox, build 1 (2026-11-19, thread "Finish the test sandbox in the repo"): the real test in Foundry, for the PC step.
// Brief: project-files/briefs/test-sandbox.md ("How to check it worked"); PC steps: project-files/briefs/handoff-test-sandbox.md.
//
//   node dm-kit/build-test/sandbox/test-sandbox.mjs before                     record the campaign (before the build)
//   node dm-kit/build-test/sandbox/test-sandbox.mjs build --also "<PC name>"   retire "Tutorial setup", run Sandbox setup build
//   node dm-kit/build-test/sandbox/test-sandbox.mjs check                      every automatic check; ends with a reset
//   node dm-kit/build-test/sandbox/test-sandbox.mjs check --cleanup            the same, then deletes the place THIS test made
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), nobody but GMs logged in,
// the deploy done (tools/deploy.ps1: sandbox.js, start.json, test-card.json, the "Sandbox setup" macro), the DM bridge
// running (Start Malus) for the bug and file checks. Back up the world first. It changes only sandbox things, moves the
// active scene for a while and puts it back. The "before" record goes to %TEMP%\malus-sandbox-test\before.json.
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed. Self-contained: dm-kit is a link
// to the DM's folder, so this file imports nothing from tools/.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const CDP_PORT = 9333, FOUNDRY = "http://localhost:30000", BRIDGE = "http://127.0.0.1:30777";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");                       // dm-kit (the DM's folder on the PC)
const TMP = path.join(os.tmpdir(), "malus-sandbox-test");
const STEP = process.argv[2] ?? "check";
const CLEANUP = process.argv.includes("--cleanup");
const ALSO = process.argv.flatMap((x, i, all) => (x === "--also" && all[i + 1] ? [all[i + 1]] : []));
const TEST_PLACE = "zz Sandbox test place", TEST_DEBT = "zz sandbox test debt", TEST_BUG = "zz sandbox test bug report";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function findGamePage() {
  let pages;
  try { pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return null; }
  return pages.find((p) => p.type === "page" && p.url.startsWith(`${FOUNDRY}/game`)) ?? null;
}
function evaluate(page, expression, timeoutMs = 300000) {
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

// ---------- in the Claude login's page ----------
function setup() {
  const run = async (name, a) => {
    const m = game.macros.getName(name);
    if (!m) return `(no macro "${name}")`;
    try { return String(await m.execute({ args: a }) ?? ""); } catch (e) { return `(${name} threw: ${e.message})`; }
  };
  const tableGM = (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM);
  window.__sb = {
    run, SB: (a) => run("Sandbox setup", a), DH: (a) => run("DM Helper", a), SM: (a) => run("Scene Maker", a),
    sandbox: (s) => !!s?.getFlag?.("world", "tutorial"),
    copy: (a) => !!a?.getFlag?.("world", "tutorialCopy"),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  };
  return { ready: game.ready, world: game.world.id, gm: game.user.isGM, user: game.user.name,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    tableGM: tableGM?.name ?? null, claudeIsTableGM: !!tableGM?.isSelf,
    active: game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name, sandbox: !!game.scenes.active.getFlag("world", "tutorial") } : null,
    macro: !!game.macros.getName("Sandbox setup"), oldMacro: !!game.macros.getName("Tutorial setup"),
    narrator: !!globalThis.MalusSpace };
}

// the campaign as it stands: what nothing in the sandbox may change
function snapCampaign() {
  const h = (s) => { let x = 0; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return x; };
  const J = (o) => JSON.stringify(o ?? null);
  const camp = game.journal.getName("DM Helper");
  const parked = camp?.getFlag("world", "dmHelperParked") ?? null;
  const cf = foundry.utils.deepClone(camp?.flags?.world ?? {}); delete cf.dmHelperParked;
  const flagHashes = Object.fromEntries(Object.entries(cf).map(([k, v]) => [k, h(J(v))]));
  const copy = (a) => !!a?.getFlag?.("world", "tutorialCopy");
  const pcs = game.actors.filter((a) => a.type === "character" && !copy(a)).map((a) => ({ id: a.id, name: a.name,
    system: h(J(a.toObject().system)), items: h(J(a.items.map((i) => i.toObject()))), effects: a.effects.size }));
  const journals = ["Party ledger", "Places you know", "Party notes", "Places you've been", "People you've met"].map((n) => {
    const j = game.journal.getName(n); return [n, j ? h(J(j.pages.map((p) => [p.name, p.text?.content ?? ""]))) : null]; });
  const scenes = game.scenes.filter((s) => !s.getFlag("world", "tutorial")).map((s) => [s.id, s.name, s.tokens.size, s.walls.size, s.lights.size]);
  // every actor that is not the sandbox's (no sandbox flag): real PCs, NPCs, item piles; a build must lose none
  const actors = game.actors.filter((a) => !["sandbox", "tutorialNPC", "tutorialCopy"].some((k) => a.getFlag?.("world", k))).map((a) => [a.id, a.name]);
  const clocks = globalThis.clockDatabase ? [...globalThis.clockDatabase.values()].filter((c) => !/^sandbox:/i.test(c.name ?? ""))
    .map((c) => `${c.name} ${c.value}/${c.max}${c.private ? " private" : ""}`) : null;
  return { campaignTime: parked ? Number(parked.t) : game.time.worldTime, parked: !!parked,
    active: game.scenes.active && !game.scenes.active.getFlag("world", "tutorial") ? game.scenes.active.id : null,
    helperFlags: flagHashes, helperPages: h(J(camp?.pages.map((p) => p.toObject()) ?? [])), pcs, journals: Object.fromEntries(journals),
    scenes, clocks, actors, at: new Date().toISOString() };
}
function fileHashes() {
  const out = {};
  // a folder (handouts\art) is walked into, so its files count too
  const add = (rel) => {
    const p = path.join(KIT, rel);
    if (!fs.existsSync(p)) return;
    if (fs.statSync(p).isDirectory()) { for (const f of fs.readdirSync(p).sort()) add(`${rel}/${f}`); return; }
    out[rel] = crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex").slice(0, 16);
  };
  for (const rel of ["campaign-log.md", "campaign-arc.md", "npcs", "handouts"]) add(rel);
  return out;
}
function diff(a, b, where = "") {
  const out = [];
  if (JSON.stringify(a) === JSON.stringify(b)) return out;
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out.push(...diff(a[k], b[k], where ? `${where}.${k}` : k));
    return out;
  }
  return [`${where}: ${JSON.stringify(a)?.slice(0, 120)} -> ${JSON.stringify(b)?.slice(0, 120)}`];
}

async function connect() {
  page = await findGamePage();
  if (!page) { console.log("FAIL  the hidden Claude login is not in the world (start Foundry with Start Malus, or node dm-kit/panel/claude-login.mjs)"); process.exit(1); }
  const s = await inPage(setup);
  if (!s?.ready || !s.gm) { console.log(`FAIL  the Claude login is not a ready GM (${JSON.stringify(s)})`); process.exit(1); }
  return s;
}

// reload the Claude login's page, so it runs the narrator module as deployed (space.js); waits for the world.
// The old page can still answer for a moment after the reload is asked for, so the wait is for a NEW page: its
// performance.timeOrigin differs from the old one's. The narrator starts the space rule only after its ready hook has
// read the voice feed, which took 24 s on the PC (2026-11-19), so the wait is for MalusSpace itself, then 6 s more
// so space.js's load check (4 s after it starts) has run. Up to 90 s; a new page without the space rule by then
// comes back with space: false, no page at all as null.
const RELOAD_WAIT_S = 90;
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
      const r = await evaluate(page, "(() => ({ origin: performance.timeOrigin, up: performance.now(), ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in, space: !!globalThis.MalusSpace }))()", 5000);
      if (!r || r.origin === was || !r.ready) continue;
      last = r;
      if (r.space) { spaceSeen ??= Date.now(); if (Date.now() - spaceSeen >= 6000) return r; }
    } catch (e) { /* still loading */ }
  }
  return last;
}
const reloadMiss = (r) => (r ? `the page came back, but without the narrator's space rule after ${RELOAD_WAIT_S} s` : `the page did not come back in ${RELOAD_WAIT_S} s`);

// ============================================================================================================
async function stepBefore() {
  await connect();
  const r = await reloadClaude();
  check("the Claude login reloaded with the narrator module's space rule", !!r?.space, r?.space ? "" : reloadMiss(r));
  const s = await connect();
  const snap = await inPage(snapCampaign);
  snap.files = fileHashes();
  fs.mkdirSync(TMP, { recursive: true });
  fs.writeFileSync(path.join(TMP, "before.json"), JSON.stringify(snap, null, 1));
  info("recorded", `${snap.pcs.length} real PCs, ${snap.actors.length} actors outside the sandbox, ${snap.scenes.length} campaign scenes, ${Object.keys(snap.helperFlags).length} DM Helper records, ` +
    `${Object.keys(snap.files).length} campaign files; active scene ${s.active?.name ?? "none"}; to ${path.join(TMP, "before.json")}`);
}

async function stepBuild() {
  const s = await connect();
  if (s.players.length) { console.log(`FAIL  players are logged in (${s.players.join(", ")}): build only with nobody playing`); process.exit(1); }
  if (!s.macro) { console.log("FAIL  no \"Sandbox setup\" macro: run tools/deploy.ps1 first"); process.exit(1); }
  if (!fs.existsSync(path.join(TMP, "before.json"))) info("note", "no before record: run the before step first, so the check can prove the build changed nothing of the campaign");
  if (s.oldMacro) {
    const r = await inPage(async () => { const m = game.macros.getName("Tutorial setup"); if (!m) return "gone already"; await m.delete(); return "deleted"; });
    info("retired macro \"Tutorial setup\"", r);
  }
  // a dry run first: what the build would delete must all be the sandbox's own (the second build on 2026-11-19
  // deleted every actor outside a folder, the real PCs among them); checked against the before record, not the macro
  const before = fs.existsSync(path.join(TMP, "before.json")) ? JSON.parse(fs.readFileSync(path.join(TMP, "before.json"), "utf8")) : null;
  const keep = before?.actors ?? (await inPage(snapCampaign)).actors;
  const dry = String(await inPage((also) => window.__sb.SB({ action: "build", also, dry: true }), ALSO) ?? "");
  info("dry run", dry.split("\n").filter((l) => !l.startsWith("ids: ")).join(" | "));
  const would = JSON.parse(dry.split("\n").find((l) => l.startsWith("ids: "))?.slice(5) ?? "null");
  const hit = would ? keep.filter(([id]) => would.actors.includes(id)) : null;
  check("dry run: the build would delete only the sandbox's own actors", !!would && !hit.length,
    would ? hit.map(([, n]) => n).join(", ") : (dry.split("\n")[0] || "no answer"));
  if (!would || hit.length) { console.log("STOPPED before the build: nothing was deleted"); process.exit(1); }
  const out = await inPage((also) => window.__sb.SB({ action: "build", also }), ALSO);
  info("Sandbox setup build", out);
  const lost = await inPage((ids) => ids.filter(([id]) => !game.actors.get(id)).map(([, n]) => n), keep);
  check(`every actor outside the sandbox is still there (${keep.length}: real PCs, NPCs, item piles)`, !lost.length, lost.join(", "));
  check("build finished", !/STOPPED|threw|no macro/.test(out ?? ""), (out ?? "").split("\n").find((l) => /STOPPED|threw/.test(l)) ?? "");
  // a macro call that failed inside the build is a warning too ("(Scene Maker failed: Unexpected token 'with')" passed once)
  const warn = (out ?? "").split("\n").filter((l) => /WARNING|NOT MADE|NOT YET|\bfailed\b| error: |Unexpected token/.test(l));
  check("no warnings in the build", !warn.length, warn.join(" | "));
}

async function stepCheck() {
  const s = await connect();
  if (s.players.length) { console.log(`FAIL  players are logged in (${s.players.join(", ")}): the check moves the active scene; run it with nobody playing`); process.exit(1); }
  const before = fs.existsSync(path.join(TMP, "before.json")) ? JSON.parse(fs.readFileSync(path.join(TMP, "before.json"), "utf8")) : null;
  if (!before) info("note", "no before record: the leak check compares with the campaign as it is now instead");
  info("table GM", `${s.tableGM} (${s.claudeIsTableGM ? "this Claude login: the crash check can run" : "another GM window: the crash check is skipped"})`);

  // ---- 1. what the build made ----
  const st = await inPage(async () => {
    const sb = window.__sb;
    const fixed = game.scenes.filter((x) => sb.sandbox(x) && x.getFlag("world", "sandboxFixed"));
    const hub = fixed.find((x) => x.getFlag("world", "sandboxFixed") === "hub");
    const copies = game.actors.filter(sb.copy);
    const reals = copies.map((c) => game.actors.get(c.getFlag("world", "tutorialOf"))?.name ?? null);
    const card = game.journal.find((j) => j.getFlag("world", "sandboxCard"));
    const helper = game.journal.getName("DM Helper (Sandbox)");
    const lessons = game.journal.getName("Tutorial: A Bad Day in Brennerhof");
    const starts = [];
    for (const x of fixed) { const r = await fetch(`worlds/${game.world.id}/scene-starts/${x.id}.json?t=${Date.now()}`, { cache: "no-store" }); if (r.ok) starts.push(x.name); }
    return {
      fixed: fixed.map((x) => ({ key: x.getFlag("world", "sandboxFixed"), name: x.name, folder: x.folder?.name ?? null, start: !!x.getFlag("world", "sandboxStart") })),
      starts,
      hub: hub ? { id: hub.id, name: hub.name, people: hub.tokens.filter((t) => t.actor?.getFlag("world", "sandboxRole")).map((t) => t.name),
        horses: hub.tokens.filter((t) => /horse/i.test(t.name)).length, rat: hub.tokens.find((t) => t.name === "Giant Rat")?.hidden ?? null,
        locked: hub.walls.filter((w) => w.door && w.ds === CONST.WALL_DOOR_STATES.LOCKED).map((w) => w.getFlag("world", "dmHelperName") ?? w.id),
        dark: hub.lights.filter((l) => l.getFlag("world", "sandboxDark")).map((l) => !!l.config?.negative),
        notice: hub.notes.some((n) => n.getFlag("world", "sandboxNotice")),
        shop: hub.tokens.filter((t) => t.actor?.getFlag("item-piles", "data")?.enabled || t.getFlag("item-piles", "data")?.enabled).map((t) => t.name),
        pcs: hub.tokens.filter((t) => sb.copy(t.actor)).map((t) => t.name) } : null,
      copies: copies.map((c) => c.name), reals,
      card: card ? { pages: card.pages.size, all: card.ownership.default } : null,
      helper: helper ? { start: !!helper.getFlag("world", "sandboxStart"), time: helper.getFlag("world", "sandboxStartTime") ?? null, owners: helper.ownership.default } : null,
      oldScenes: game.scenes.filter((x) => /^Tutorial \d/.test(x.name)).map((x) => x.name),
      oldActors: game.actors.filter((a) => a.folder?.name === "Tutorial").map((a) => a.name),
      lessons: lessons ? lessons.folder?.name ?? "(no folder)" : null,
      oldMacro: !!game.macros.getName("Tutorial setup"),
      threat: globalThis.clockDatabase ? [...globalThis.clockDatabase.values()].filter((c) => /^sandbox:/i.test(c.name ?? "")).map((c) => ({ name: c.name, private: !!c.private })) : null,
    };
  });
  const keys = st.fixed.map((f) => f.key).sort().join(",");
  check("seven fixed maps, all in the scene folder Sandbox", keys === "camp,cave,hold,hub,journey,road,village" && st.fixed.every((f) => f.folder === "Sandbox"), st.fixed.map((f) => `${f.key}=${f.name} [${f.folder}]`).join("; "));
  check("each fixed map has its reset start", st.fixed.every((f) => f.start));
  check("each fixed map has a rebuild start (scene-starts)", st.starts.length === st.fixed.length, `${st.starts.length} of ${st.fixed.length}`);
  check("a copy of every PC, each pointing at its real sheet", st.copies.length >= 1 && st.reals.every(Boolean), st.copies.join(", "));
  if (!st.hub) { check("the hub exists", false); return finish(s); }
  check("the hub's standing people", st.hub.people.length === 3, st.hub.people.join(", "));
  check("horses at the stable and a hidden rat", st.hub.horses >= 2 && st.hub.rat === true, `horses ${st.hub.horses}, rat hidden ${st.hub.rat}`);
  check("both store room doors are locked (no way round)", st.hub.locked.length >= 2, st.hub.locked.join(", "));
  check("the store room is dark (a darkness source)", st.hub.dark.length === 1 && st.hub.dark[0] === true, JSON.stringify(st.hub.dark));
  check("the notice board is pinned to its handout", st.hub.notice);
  check("the pedlar's token is an Item Piles shop", st.hub.shop.length >= 1, st.hub.shop.join(", ") || "none found by flag; double-click her token to see");
  check("the party's copies are on the hub", st.hub.pcs.length === st.copies.length, st.hub.pcs.join(", "));
  check("the test card: 10 pages, every player can open it", st.card?.pages === 10 && st.card?.all >= 2, JSON.stringify(st.card));
  check("the sandbox helper journal is GM only and has its start", st.helper?.start && st.helper?.owners === 0 && Number.isFinite(st.helper?.time), JSON.stringify(st.helper));
  check("the old tutorial is gone (scenes and actors)", !st.oldScenes.length && !st.oldActors.length, [...st.oldScenes, ...st.oldActors].join(", "));
  check("the old lesson journal is not in the sandbox (binned by the tutorial's Build 2, #101)", st.lessons === null, String(st.lessons));
  check("the old \"Tutorial setup\" macro is deleted", !st.oldMacro);
  check("the threat clock exists", (st.threat ?? []).length >= 1, JSON.stringify(st.threat));

  // ---- 2. the date: parking both ways ----
  const campId = before?.active ?? s.active?.id;
  const camp0 = await inPage((id) => {
    const c = game.scenes.get(id) && !game.scenes.get(id).getFlag("world", "tutorial") ? game.scenes.get(id)
      : game.scenes.find((x) => !x.getFlag("world", "tutorial") && x.navigation) ?? game.scenes.find((x) => !x.getFlag("world", "tutorial"));
    const p = game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked");
    return c ? { id: c.id, name: c.name, time: p ? Number(p.t) : game.time.worldTime, parked: !!p } : null;
  }, campId ?? null);
  if (!camp0) { check("a campaign scene to switch back to", false); return finish(s); }
  info("campaign scene used", `${camp0.name}; campaign date ${camp0.time}${before ? ` (before the build: ${before.campaignTime})` : ""}`);
  if (before) check("the build left the campaign date as it was", camp0.time === before.campaignTime, `${before.campaignTime} -> ${camp0.time}`);
  const toHub = await inPage(async (id) => {
    const sb = window.__sb, hub = game.scenes.get(id);
    if (!game.scenes.active || game.scenes.active.id !== id) await hub.activate();
    for (let i = 0; i < 60 && !game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await sb.sleep(250);
    await sb.sleep(1500);
    const p = game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked");
    const t = game.journal.getName("DM Helper (Sandbox)")?.getFlag("world", "sandboxTime");
    const clocks = globalThis.clockDatabase ? [...globalThis.clockDatabase.values()].filter((c) => /^sandbox:/i.test(c.name ?? "")).map((c) => !!c.private) : [];
    let date = null; try { const d = CALENDARIA.api.timestampToDate(game.time.worldTime); date = CALENDARIA.api.formatDate(d) + ` ${d.hour}:${String(d.minute).padStart(2, "0")}`; } catch (e) { date = String(game.time.worldTime); }
    // where the notice board is DRAWN: the placeable's bounds on the canvas (in v14 a Tile placeable's own x,y are 0,0,
    // PC step 2026-11-19), turned into a centre; and tokens on top of each other
    const nb = hub.tiles.find((x) => x.getFlag("world", "sceneMaker")?.prop === "notice-board");
    const b = canvas?.scene?.id === id ? nb?.object?.bounds : null;
    const drawn = b && Number.isFinite(b.x) && (b.width || b.height) ? [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)] : null;
    const board = nb ? { doc: [nb.x, nb.y, nb.width, nb.height, nb.rotation], bounds: b ? [b.x, b.y, b.width, b.height].map(Math.round) : null, drawn } : null;
    const g = hub.grid.size, box = (k) => ({ n: k.name, x: k.x, y: k.y, w: (k.width ?? 1) * g, h: (k.height ?? 1) * g });
    const all = hub.tokens.map(box), stacked = [];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (ox > g * 0.25 && oy > g * 0.25) stacked.push(`${a.n} / ${b.n}`);
    }
    return { parked: p ? Number(p.t) : null, now: game.time.worldTime, sandboxT: t ? Number(t.t) : null, clocks, date, board, stacked };
  }, st.hub.id);
  // the start data says where the board's centre goes (start.json hub.noticeBoard.scene); a v14 tile's x/y is its centre
  const want = JSON.parse(fs.readFileSync(path.join(KIT, "sandbox", "start", "start.json"), "utf8")).hub?.noticeBoard?.scene ?? null;
  if (!toHub.board) check("the notice board is on the hub", false);
  else if (!toHub.board.drawn) info("notice board", `tile ${JSON.stringify(toHub.board.doc)}; not drawn on this window's canvas, so its drawn place is not measured`);
  else check("the notice board is drawn where start.json puts it", !!want && Math.hypot(toHub.board.drawn[0] - want[0], toHub.board.drawn[1] - want[1]) <= 40,
    `drawn centre ${toHub.board.drawn.join(",")} (bounds ${toHub.board.bounds.join(",")}), start.json ${want?.join(",")}, tile ${JSON.stringify(toHub.board.doc)}`);
  check("no token on the hub stands on another", !toHub.stacked.length, toHub.stacked.join(" | "));
  check("sandbox scene active: the campaign date is parked exactly", toHub.parked === camp0.time, `parked ${toHub.parked}, campaign ${camp0.time}`);
  check("sandbox scene active: the world clock is the sandbox's", toHub.now === toHub.sandboxT, `${toHub.now} vs ${toHub.sandboxT}`);
  info("sandbox date now", toHub.date);
  check("sandbox scene active: the sandbox threat clocks are shown to players", toHub.clocks.length && toHub.clocks.every((p) => !p), JSON.stringify(toHub.clocks));

  // ---- 3. play in the sandbox: things that would leak if the spaces were not apart ----
  const play = await inPage(async (a) => {
    const sb = window.__sb, out = {};
    out.pass = (await sb.DH({ action: "pass", days: 7, space: "sandbox" })).split("\n")[0];
    const off = await sb.DH({ action: "offstage", op: "list", space: "sandbox" });
    const id = /^(c\d+)\b/m.exec(off)?.[1];
    out.offstage = id ? (await sb.DH({ action: "offstage", op: "advance", id, space: "sandbox" })).split("\n")[0] : `no clock id in: ${off.split("\n")[0]}`;
    const wl = await sb.DH({ action: "wages", op: "list", space: "sandbox" });
    const wid = /^(h\d+)\b/m.exec(wl)?.[1];
    out.wages = wid ? (await sb.DH({ action: "wages", op: "paid", id: wid, amount: "1 SS", space: "sandbox" })).split("\n")[0] : `no wage id in: ${wl.split("\n")[0]}`;
    out.account = (await sb.DH({ action: "accounts", op: "add", kind: "debt", text: a.debt, who: "a test", amount: "1 BP", space: "sandbox" })).split("\n")[0];
    const c = game.actors.find(sb.copy);
    if (c) {
      const w = c.system.status?.wounds;
      await c.update({ "system.status.wounds.value": Math.max(0, Number(w?.value ?? 1) - 3), "system.status.corruption.value": Number(c.system.status?.corruption?.value ?? 0) + 1 });
      out.copy = `${c.name}: Wounds ${w?.value} -> ${c.system.status?.wounds?.value}, Corruption +1`;
    }
    out.place = (await sb.SM({ action: "make", place: a.place, kind: "clearing", go: false, party: false, space: "sandbox" })).split("\n")[0];
    const made = game.scenes.find((x) => x.name === a.place);
    out.placeFlag = !!made?.getFlag("world", "tutorial"); out.placeFolder = made?.folder?.name ?? null;
    return out;
  }, { debt: TEST_DEBT, place: TEST_PLACE });
  for (const [k, v] of Object.entries(play)) info(`sandbox ${k}`, v);
  check("a place made in the sandbox is a sandbox scene, in \"Sandbox places\"", play.placeFlag && play.placeFolder === "Sandbox places", `${play.placeFlag}, ${play.placeFolder}`);
  // a card and a handout written into the sandbox's own folders, as the DM would
  const cardFile = path.join(KIT, "sandbox", "npcs", "zz-test-person.md"), outFile = path.join(KIT, "sandbox", "handouts", "zz-sandbox-test.json");
  fs.writeFileSync(cardFile, "---\nname: Zz Test Person\nmet: true\nplace: the sandbox\n---\n## Players know\nA person the sandbox test made.\n");
  fs.writeFileSync(outFile, JSON.stringify({ title: "Zz sandbox test handout", for: ["all"], show: false, text: "Made by the sandbox test." }));
  const files = await inPage(async () => {
    const sb = window.__sb;
    let ho = null, pp = null;
    for (let i = 0; i < 40 && !(ho && pp); i++) {
      ho = game.journal.find((j) => j.getFlag("world", "handout")?.id === "sandbox-zz-sandbox-test") ?? null;
      pp = game.journal.find((j) => j.name === "People you've met (Sandbox)")?.pages.find((p) => /zz test person/i.test(p.name)) ?? null;
      await sb.sleep(1000);
    }
    return { handout: ho ? ho.folder?.name ?? "(no folder)" : null, person: !!pp,
      campPerson: !!game.journal.getName("People you've met")?.pages.find((p) => /zz test person/i.test(p.name)) };
  });
  check("a sandbox handout arrives in \"Sandbox handouts\"", files.handout === "Sandbox handouts", String(files.handout ?? "not made in 40 s: is the bridge running and a GM window open?"));
  check("a sandbox card shows in \"People you've met (Sandbox)\", not the campaign's", files.person && !files.campPerson, JSON.stringify(files));

  // ---- 4. the campaign is blind to it, and the reverse ----
  const blind = await inPage(async (a) => {
    const sb = window.__sb, hub = game.scenes.find((x) => x.getFlag("world", "sandboxFixed") === "hub");
    const cs = await sb.DH({ action: "status", space: "campaign" }), ss = await sb.DH({ action: "status", space: "sandbox" });
    const cp = await sb.SM({ action: "places", space: "campaign" }), sp = await sb.SM({ action: "places", space: "sandbox" });
    const ca = await sb.DH({ action: "accounts", op: "list", space: "campaign" }), sa = await sb.DH({ action: "accounts", op: "list", space: "sandbox" });
    const copies = game.actors.filter(sb.copy).map((c) => c.name);
    return { campStatusClean: !copies.some((n) => cs.includes(n)) && !cs.includes(hub?.name ?? "\u0000"),
      sandStatusHas: copies.some((n) => ss.includes(n)),
      campPlacesClean: !cp.includes(a.place) && !cp.includes(hub?.name ?? "\u0000"), sandPlacesHas: sp.includes(a.place),
      campAccountsClean: !ca.includes(a.debt), sandAccountsHas: sa.includes(a.debt) };
  }, { debt: TEST_DEBT, place: TEST_PLACE });
  check("campaign status shows nothing of the sandbox", blind.campStatusClean);
  check("sandbox status shows the copies", blind.sandStatusHas);
  check("campaign places show no sandbox place", blind.campPlacesClean);
  check("sandbox places show the place made there", blind.sandPlacesHas);
  check("campaign accounts show no sandbox entry", blind.campAccountsClean);
  check("sandbox accounts show the sandbox entry", blind.sandAccountsHas);

  // ---- 5. the bug command reaches the findings file (the bridge) ----
  let bug = null;
  try { bug = await (await fetch(`${BRIDGE}/bug`, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: TEST_BUG, user: "PC step test", mode: "tutorial", scene: st.hub.name }), signal: AbortSignal.timeout(8000) })).json(); }
  catch (e) { bug = { ok: false, error: e.message }; }
  const today = new Date(), ymd = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const ff = path.join(KIT, "sandbox", "findings", `${ymd}.md`);
  const ftext = fs.existsSync(ff) ? fs.readFileSync(ff, "utf8") : "";
  check("POST /bug saves a numbered finding with the scene", !!bug?.ok && ftext.includes(TEST_BUG) && ftext.includes(st.hub.name), bug?.ok ? `#${bug.n} in ${path.basename(ff)}` : JSON.stringify(bug));
  info("by hand", "the Bug button and /bug from a player login, and a tool error from the sandbox DM (brief check 8): the Claude login never reports bugs");

  // ---- 6. back to the campaign: everything as it was ----
  const back = await inPage(async (id) => {
    const sb = window.__sb;
    await game.scenes.get(id).activate();
    for (let i = 0; i < 60 && game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await sb.sleep(250);
    await sb.sleep(1500);
    const clocks = globalThis.clockDatabase ? [...globalThis.clockDatabase.values()].filter((c) => /^sandbox:/i.test(c.name ?? "")).map((c) => !!c.private) : [];
    return { parked: !!game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"), now: game.time.worldTime, clocks };
  }, camp0.id);
  check("campaign scene active: nothing parked, the campaign's own date exactly", !back.parked && back.now === camp0.time, `now ${back.now}, campaign ${camp0.time}`);
  check("campaign scene active: the sandbox threat clocks are hidden from players", back.clocks.length && back.clocks.every(Boolean), JSON.stringify(back.clocks));
  const after = await inPage(snapCampaign);
  after.files = fileHashes();
  const ref = before ?? null;
  if (ref) {
    const d = [...diff(ref.helperFlags, after.helperFlags, "DM Helper"), ...diff(ref.helperPages, after.helperPages, "DM Helper pages"),
      ...diff(ref.pcs, after.pcs, "real PCs"), ...diff(ref.journals, after.journals, "player journals"), ...diff(ref.scenes, after.scenes, "campaign scenes"),
      ...diff(ref.clocks, after.clocks, "campaign clocks"), ...diff(ref.files, after.files, "campaign files"), ...diff(ref.campaignTime, after.campaignTime, "campaign date"),
      ...(ref.actors ?? []).filter(([id]) => !after.actors.some(([x]) => x === id)).map(([, n]) => `actor lost: ${n}`)];
    check("nothing of the campaign changed since the before record (DM Helper, real PCs, player journals, scenes, clocks, files, date)", !d.length, d.slice(0, 8).join(" | "));
  }

  // ---- 7. reset: back to the stocked start ----
  const rs = await inPage(async (a) => {
    const sb = window.__sb, hub = game.scenes.find((x) => x.getFlag("world", "sandboxFixed") === "hub");
    await hub.activate();
    for (let i = 0; i < 60 && !game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await sb.sleep(250);
    await sb.sleep(1000);
    const out = await sb.SB({ action: "reset" });
    await sb.sleep(1500);
    const helper = game.journal.getName("DM Helper (Sandbox)");
    const sa = await sb.DH({ action: "accounts", op: "list", space: "sandbox" });
    const mismatch = [];
    for (const c of game.actors.filter(sb.copy)) {
      const r = game.actors.get(c.getFlag("world", "tutorialOf")); if (!r) continue;
      const pick = (x) => JSON.stringify([x.system.characteristics, x.system.status?.wounds?.value, x.system.status?.corruption?.value, x.system.status?.fortune?.value, x.system.details?.experience?.total, x.items.size]);
      if (pick(c) !== pick(r)) mismatch.push(c.name);
    }
    const place = game.scenes.find((x) => x.name === a.place);
    return { out, time: game.time.worldTime, start: helper?.getFlag("world", "sandboxStartTime") ?? null, debtGone: !sa.includes(a.debt),
      mismatch, placeKept: !!place, placeTokens: place ? place.tokens.filter((t) => !sb.copy(t.actor)).length : null,
      handoutGone: !game.journal.find((j) => j.getFlag("world", "handout")?.id === "sandbox-zz-sandbox-test") };
  }, { debt: TEST_DEBT, place: TEST_PLACE });
  info("Sandbox setup reset", rs.out);
  check("reset: the copies match their real sheets again", !rs.mismatch.length, rs.mismatch.join(", "));
  check("reset: the sandbox ledger is back to the start", rs.debtGone);
  check("reset: the sandbox date is back to its start", rs.time === rs.start, `${rs.time} vs ${rs.start}`);
  check("reset: a place made on request is kept, emptied", rs.placeKept && rs.placeTokens === 0, `kept ${rs.placeKept}, other tokens ${rs.placeTokens}`);
  check("reset: the test's card and handout files are gone", !fs.existsSync(cardFile) && !fs.existsSync(outFile) && rs.handoutGone);

  // ---- 8. a crash with a sandbox scene active heals at the next load ----
  await inPage(async (id) => { await game.scenes.get(id).activate(); for (let i = 0; i < 60 && game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await window.__sb.sleep(250); }, camp0.id);
  if (s.claudeIsTableGM) {
    // the state a crash leaves: a campaign scene active and the campaign date still parked (same time, so no clock jump)
    await inPage(async () => { const j = game.journal.getName("DM Helper"); await j.setFlag("world", "dmHelperParked", { t: game.time.worldTime, at: Date.now(), weather: null, test: true }); });
    const up = await reloadClaude();
    let healed = null;
    for (let i = 0; up?.space && i < 20 && healed !== true; i++) {   // the load check runs 4 s in; allow it 10 s more to finish
      try { healed = await evaluate(page, "!game.journal.getName('DM Helper')?.getFlag('world', 'dmHelperParked')", 5000); } catch (e) { healed = false; }
      if (healed !== true) await sleep(500);
    }
    check("after a crash with a sandbox scene active, the next load puts the campaign date back", healed === true, healed === null ? reloadMiss(up) : "");
    await inPage(setup);
  } else info("crash check", `skipped: ${s.tableGM}'s GM window does the date switch; close it and run the check again, or test by hand (brief check 2)`);
  return finish(s, camp0);
}

async function finish(s, camp0 = null) {
  // the active scene back as it was; the test's own place deleted only with --cleanup
  const r = await inPage(async (a) => {
    const sb = window.__sb, out = [];
    const want = a.active ? game.scenes.get(a.active) : null;
    if (want && game.scenes.active?.id !== want.id) { await want.activate(); out.push(`active scene back to ${want.name}`); }
    if (a.cleanup) { const p = game.scenes.find((x) => x.name === a.place && sb.sandbox(x)); if (p) { await p.delete(); out.push(`deleted ${a.place}`); } }
    return out.join("; ") || "nothing to put back";
  }, { active: s.active?.id ?? camp0?.id ?? null, cleanup: CLEANUP, place: TEST_PLACE });
  info("finish", r);
  console.log(failed ? `\n${failed} check(s) FAILED` : "\nall checks passed");
  process.exit(failed ? 1 : 0);
}

const steps = { before: stepBefore, build: stepBuild, check: stepCheck };
if (!steps[STEP]) { console.log("steps: before | build [--also \"<PC>\"] | check [--cleanup]"); process.exit(2); }
await steps[STEP]();
if (STEP !== "check") { console.log(failed ? `\n${failed} check(s) FAILED` : "\ndone"); process.exit(failed ? 1 : 0); }
