// Guided tutorial, Build 1 (issue #101, brief project-files/briefs/tutorial-adventure.md, "How to check it worked"):
// the real test in Foundry, for the PC step. Nothing here names the tutorial's story: lessons and beats by id.
//
//   node dm-kit/build-test/tutorial/test-tutorial.mjs check      start, claims, marks, an off-plan place, reset, end
//   ... check --remake-maps      bins the three prepared maps first, so start makes them again
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), no player logged in, the
// deploy done (tools/deploy.ps1: sandbox.js, the tutorial's json files, the module files), the DM bridge running (Start
// Malus), the sandbox built. Back up the world first (it makes the six masters once, three tutorial maps once, and play
// copies it bins at the end). It claims with two existing logins (never makes a user); the end bins their claims.
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed. Self-contained.

const CDP_PORT = 9333, FOUNDRY = "http://localhost:30000", BRIDGE = "http://127.0.0.1:30777";
const OFFPLAN = "zz Tutorial test place", RELOAD_WAIT_S = 120;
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
// what the world holds of the tutorial and the sandbox now
function look() {
  const w = (x, k) => x?.getFlag?.("world", k);
  const plays = game.actors.filter((x) => w(x, "tutorialPlay"));
  const masters = game.actors.filter((x) => w(x, "tutorialMaster"));
  const maps = game.scenes.filter((s) => String(w(s, "sandboxFixed") ?? "").startsWith("tutorial-"));
  const fixed = game.scenes.filter((s) => w(s, "tutorial") && w(s, "sandboxFixed") && !String(w(s, "sandboxFixed")).startsWith("tutorial-"));
  const m = masters[0];
  const cellar = maps.find((s) => w(s, "sandboxFixed") === "tutorial-cellar");
  const helper = game.journal.getName("DM Helper (Sandbox)");
  return {
    plays: plays.map((x) => ({ id: x.id, name: x.name, claim: w(x, "tutorialClaim") ?? null, of: w(x, "tutorialOf") })),
    masters: masters.map((x) => ({ id: x.id, name: x.name, owners: Object.entries(x.ownership ?? {}).filter(([k, v]) => k !== "default" && v >= 3 && !game.users.get(k)?.isGM).length })),
    master: m ? { skills: m.items.filter((i) => i.type === "skill").length, talents: m.items.filter((i) => i.type === "talent").length,
      career: m.items.find((i) => i.type === "career" && i.system?.current?.value)?.name ?? null, ws: m.system?.characteristics?.ws?.value ?? null,
      fate: m.system?.status?.fate?.value ?? null, img: m.img } : null,
    maps: maps.map((s) => ({ name: s.name, key: w(s, "sandboxFixed"), tokens: s.tokens.size, nav: s.navigation, active: s.active })),
    cellar: cellar ? { darkness: cellar.environment?.darknessLevel, global: !!cellar.environment?.globalLight?.enabled } : null,
    fixed: fixed.map((s) => s.name), copies: game.actors.filter((x) => w(x, "tutorialCopy") && !w(x, "tutorialPlay")).map((x) => x.name),
    run: helper?.getFlag("world", "tutorialRun") ?? null, helperRecords: Object.keys(helper?.flags?.world ?? {}).length,
    offplan: !!game.scenes.find((s) => s.name === "zz Tutorial test place" && w(s, "tutorial")),
  };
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
if (!A) { console.log("FAIL  no player login to claim with"); process.exit(1); }
let before = await inPage(look);
if (before.run) {   // a run left by an earlier test that stopped part-way: end it first (start refuses while one runs)
  info("a tutorial was still running; ended it first", await inPage(() => window.__tu.SB({ action: "tutorial", op: "end" })));
  before = await inPage(look);
  check("the leftover run ended", !before.run && before.plays.length === 0, JSON.stringify({ run: before.run, plays: before.plays.length }));
}
info("before", `masters ${before.masters.length}, play copies ${before.plays.length}, fixed sandbox maps ${before.fixed.length}, copies ${before.copies.join(", ")}`);

if (process.argv.includes("--remake-maps")) {   // the maps made by an earlier run that went wrong: bin them, start makes them again
  info("remake-maps", await inPage(() => window.__tu.SB({ action: "tutorial", op: "remake-maps" })));
}

// ---- 1. start ----
const r1 = await inPage(() => window.__tu.SB({ action: "tutorial", op: "start" }));
info("start", r1);
if (/props:/.test(r1)) check("start: the first map's props found their spot", !/no spot called|0 pieces/.test(r1), (r1.split("\n").find((l) => /props:/.test(l)) ?? "").slice(0, 200));
const a1 = await inPage(look);
check("start: six masters, nobody's", a1.masters.length === 6 && a1.masters.every((m) => m.owners === 0), JSON.stringify(a1.masters.map((m) => m.name)));
check("start: a master adds up (skills, talents, its career, its Fate, career art)", a1.master && a1.master.skills >= 20 && a1.master.talents >= 4 && !!a1.master.career && a1.master.fate >= 0 && /wfrp4e-core/.test(a1.master.img ?? ""), JSON.stringify(a1.master));
check("start: a play copy of each master, nobody's yet", a1.plays.length === 6 && a1.plays.every((p) => !p.claim), `${a1.plays.length}`);
check("start: the tutorial's three maps, nobody on them, off the scene list", a1.maps.length === 3 && a1.maps.every((m) => m.tokens === 0 && !m.nav), JSON.stringify(a1.maps));
check("start: the first map is the active scene", a1.maps.some((m) => m.key === "tutorial-town" && m.active));
check("start: the cellar is total dark", a1.cellar && a1.cellar.darkness === 1 && !a1.cellar.global, JSON.stringify(a1.cellar));
check("start: the sandbox's own fixed maps and copies untouched", a1.fixed.length === before.fixed.length && JSON.stringify(a1.copies) === JSON.stringify(before.copies));
const run1 = await bridgeGet("/tutorial");
check("start: the bridge keeps the run", run1.running === true, JSON.stringify(run1).slice(0, 200));

// ---- 2. claims ----
const [p1, p2] = a1.plays;
const c1 = await inPage((a) => window.__tu.SB({ action: "tutorial", op: "claim", user: a.u, actor: a.x }), { u: A.id, x: p1.name });
check("claim: a login takes a character", /plays/.test(c1), c1.split("\n")[0]);
if (B) {
  const c2 = await inPage((a) => window.__tu.SB({ action: "tutorial", op: "claim", user: a.u, actor: a.x }), { u: B.id, x: p1.name });
  check("claim: a character already taken is refused", /^Refused/.test(c2), c2.split("\n")[0]);
}
const host = await inPage((a) => window.__tu.SB({ action: "tutorial", op: "claim", user: a.u, actor: a.x }), { u: s.host, x: p2.name });
check("claim: the Gamemaster window takes one too", /plays/.test(host), host.split("\n")[0]);
const who = await inPage(async (a) => {
  const P = await import("/modules/malus-narrator/party.js");
  const u = game.users.get(a.u), x = game.actors.get(a.x), h = game.actors.get(a.h);
  return { pc: P.isPC(x), mine: P.sandboxPCOf(u)?.id === x.id, owner: x.testUserPermission(u, "OWNER"), hostPC: P.isPC(h), resolved: P.resolve(h.name).viaGM };
}, { u: A.id, x: p1.id, h: p2.id });
check("claim: the claimed character is that login's PC and it owns it", who.pc && who.mine && who.owner, JSON.stringify(who));
check("claim: the host's character is a PC reached through the Gamemaster window", who.hostPC && who.resolved, JSON.stringify(who));

// ---- 3. the DM's marks ----
const l1 = await inPage((a) => window.__tu.SB({ action: "tutorial", op: "lesson", id: "talk", who: a }), p1.name);
const b1 = await inPage(() => window.__tu.SB({ action: "tutorial", op: "beat", id: "town" }));
const l2 = await inPage(() => window.__tu.SB({ action: "tutorial", op: "lesson", id: "nope" }));
check("marks: a lesson and a beat are recorded", /^tutorial lesson: talk: /.test(l1) && /^tutorial beat:/.test(b1), `${l1} | ${b1}`);
check("marks: an unknown lesson fails plainly", /^FAILED/.test(l2), l2);
const rep = await bridgeGet("/tutorial");
const talk = rep.report?.lessons?.find((l) => l.id === "talk");
check("marks: the report shows the lesson told to that player", talk?.taught?.some((t) => t.who === A.name), JSON.stringify(talk));
info("status", await inPage(() => window.__tu.SB({ action: "tutorial", op: "status" })));

// ---- 4. an off-plan place, then reset ----
const mk = await inPage((n) => window.__tu.SM({ action: "make", place: n, kind: "riverbank", go: false, party: false }), OFFPLAN);
info("off-plan make", mk.split("\n")[0]);
check("off-plan: the DM's place made on the fly is a sandbox scene", (await inPage(look)).offplan, mk.split("\n")[0].slice(0, 160));
const r4 = await inPage(() => window.__tu.SB({ action: "tutorial", op: "reset" }));
info("reset", r4);
const a4 = await inPage(look);
check("reset: the place made in play is binned", !a4.offplan && /places made in play binned: [1-9]/.test(r4), (r4.split("\n").find((l) => /made in play/.test(l)) ?? "").slice(0, 160));
check("reset: fresh play copies, each login keeping its character", a4.plays.length === 6 && a4.plays.filter((p) => p.claim).length === 2
  && a4.plays.find((p) => p.claim === A.id)?.of === p1.of && !a4.plays.some((p) => p.id === p1.id), JSON.stringify(a4.plays.map((p) => [p.name, p.claim])));
const rep4 = await bridgeGet("/tutorial");
check("reset: the run's lessons start over, claims kept", rep4.running && !rep4.report?.lessons?.find((l) => l.id === "talk")?.taught?.length && Object.keys(rep4.run?.claims ?? {}).length === 2, JSON.stringify(rep4.run?.claims));
const refused = await inPage(() => window.__tu.SB({ action: "reset" }));
check("reset: the sandbox's own reset is refused while the tutorial runs", /^Refused/.test(refused), refused.split("\n")[0]);

// ---- 5. end ----
const r5 = await inPage(() => window.__tu.SB({ action: "tutorial", op: "end" }));
info("end", r5);
const a5 = await inPage(look);
check("end: the report came first", /^Tutorial report/.test(r5));
check("end: no play copy left (binned), the masters kept", a5.plays.length === 0 && a5.masters.length === 6);
check("end: the sandbox is back at its stocked start (helper records back, no run)", !a5.run && a5.helperRecords > before.helperRecords - 2 && a5.fixed.length === before.fixed.length, `records ${a5.helperRecords} (before ${before.helperRecords})`);
check("end: the bridge's run is over", (await bridgeGet("/tutorial")).running === false);
// the active scene back as it was, unless that scene went to the bin (a tutorial map remade): then the sandbox's hub
await inPage(async (id) => {
  let sc = game.scenes.get(id);
  if (!sc || sc.getFlag("world", "buildBin")) sc = game.scenes.find((x) => x.getFlag("world", "sandboxFixed") === "hub");
  if (sc && !sc.active) await sc.activate();
}, s.active);
console.log(failed ? `\n${failed} check(s) FAILED` : "\nall checks passed");
process.exit(failed ? 1 : 0);
