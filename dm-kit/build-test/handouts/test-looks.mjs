// Papers, Build 3 (issue #28, brief project-files/briefs/handouts.md "How to check it worked", Build 3): the real test
// in Foundry, for the PC step. Run from the clone's top folder, with no player in the game, after the sync and deploy,
// the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and the Gamemaster window reloaded
// (node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale):
//   node dm-kit/build-test/handouts/test-looks.mjs
//   add --b "<login>"   the second player login (default "Sable", Miri's player)
// What it changes: as test-reading.mjs does, it copies test papers (papers3/*.json, under a new name each run) into the
// SANDBOX's handouts folder, hands them over with POST /handout-line, and removes its copies at the end; their journals
// are sandbox journals (the sandbox's own clean-up bins them). One test paper is pinned on the sandbox hub, so it puts a
// map note there; once the paper is handed over the note is taken down (kept, opening nothing). The map piece is saved
// under worlds/malus/handouts/maps/. It logs "Dustin (Player)" (A, Gundrik) and the second login (B) in from brand-new
// headless Edge profiles, which it deletes. The DM takes no turn.
// Checks:
// 17. each new look renders with its own shape (note, bill, ledger, page, a letter with a black seal) on A's window, and
//     the two handwriting fonts and Caslon Antique are loaded there (document.fonts.check);
// 18. a map handout's picture is under worlds/malus/handouts/maps/, shows on the paper, and nothing new is under the
//     DM kit's handouts art folders;
// 19. a pinned paper has its marker on the hub; A's window, its notes switch untouched, shows it and opens the paper by
//     a double-click; Gundrik is then a reader once (a second read tells the DM nothing); "> Handout for" takes it down;
// 20. "Read it to me": on A's window it plays there and on no other window; a second press makes no new clip; a
//     scrambled paper (B, a tongue Miri cannot read) and a covered one (the Gamemaster window) have no button.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const argv = process.argv.slice(2);
const opt = (f, d) => (argv.includes(f) && argv[argv.indexOf(f) + 1] ? argv[argv.indexOf(f) + 1] : d);
const BRIDGE = "http://127.0.0.1:30777";
const A = "Dustin (Player)", B = opt("--b", "Sable");
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORTS = { [A]: 9345, [B]: 9346 };
const HERE = path.resolve("dm-kit/build-test/handouts");
const SAND = path.resolve("dm-kit/sandbox/handouts");
const BUILD = 5;
const RUN = new Date().toISOString().slice(5, 16).replace(/[-T:]/g, "");
const ID = (k) => `test-look-${RUN}-${k}`;
const SID = (k) => "sandbox-" + ID(k);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
const post = async (p, body) => (await fetch(BRIDGE + p, { method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body), signal: AbortSignal.timeout(20000) })).json();
const served = async (id) => ((await (await fetch(`${BRIDGE}/handouts?mode=tutorial`, { signal: AbortSignal.timeout(10000) })).json())
  .handouts ?? []).find((h) => h.id === "sandbox-" + id);
const line = (text) => post("/handout-line", { mode: "tutorial", text });
const SETTLE = 9000;                                      // the table's window syncs every 4 s
const statusLine = (id) => { try { return fs.readFileSync(path.join(SAND, "status.md"), "utf8").split("\n").find((l) => l.includes(`**${id}**`)) ?? ""; } catch { return ""; } };

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const claude = (expr, ms = 15000) => evaluate(found.page, expr, ms);
const JOURNAL = (id) => `(() => {
  const j = game.journal.find((x) => x.getFlag("world", "handout")?.id === ${JSON.stringify("sandbox-" + id)});
  if (!j) return null;
  const lines = game.messages.filter((m) => m.getFlag("world", "paperLine")?.id === ${JSON.stringify("sandbox-" + id)})
    .map((m) => ({ to: m.whisper.map((w) => game.users.get(w)?.name), text: m.content }));
  return { uuid: j.uuid, flag: j.getFlag("world", "handout"), lines,
    pages: j.pages.map((p) => ({ name: p.name, type: p.type, html: p.text?.content ?? "", note: !!p.getFlag("world", "paperNote"),
      can: Object.fromEntries(game.users.map((u) => [u.name, p.testUserPermission(u, "OBSERVER")])) })) };
})()`;

// ---------- 0. the table ----------
const t0 = await claude(`(() => ({ world: game.world?.id, build: globalThis.MalusPapers?.build ?? 0,
  langs: Object.entries(game.polyglot?.provider?.languages ?? {}).map(([k, l]) => [k, l?.label ?? k]),
  users: game.users.map((u) => ({ id: u.id, name: u.name, gm: u.isGM, active: u.active })) }))()`);
if (t0.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
const players = t0.users.filter((u) => !u.gm && u.active);
if (players.length) { console.log(`FAIL players are in the game (${players.map((u) => u.name).join(", ")}): run it when nobody plays`); process.exit(1); }
if (t0.build < BUILD) {
  info("0. the hidden Claude login runs an older handouts.js: reloading it");
  const was = await claude("performance.timeOrigin").catch(() => null);
  await claude("setTimeout(() => location.reload(), 100), 'reloading'", 5000).catch(() => {});
  for (let i = 0; i < 60; i++) {
    await sleep(1500);
    const p = await findGamePage();
    if (!p.page) continue;
    const r = await evaluate(p.page, "(() => ({ o: performance.timeOrigin, ready: !!globalThis.game?.ready && !!globalThis.MalusTable?.state().in, b: globalThis.MalusPapers?.build ?? 0 }))()", 5000).catch(() => null);
    if (r && r.o !== was && r.ready) { found.page = p.page; t0.build = r.b; await sleep(5000); break; }
  }
  // the module sets MalusPapers a moment after "ready" (PC step 2026-11-27 read 0 straight after the reload)
  t0.build = (await claude("globalThis.MalusPapers?.build ?? 0").catch(() => 0)) || t0.build;
}
check(t0.build >= BUILD, `0. the hidden Claude login runs this build of handouts.js (${BUILD})`, t0.build);
check(t0.langs.length > 0, "0. Polyglot's languages are read", t0.langs);
const gmOn = t0.users.find((u) => u.gm && u.active && u.name !== "Claude");
let table = null;
try { table = await claude(`globalThis.MalusPapers.ask("build", {})`, 20000); } catch (e) { table = { error: String(e.message ?? e) }; }
check(!!gmOn && table?.build >= BUILD && table?.user === gmOn.name, "0. the table's window is the Gamemaster login and runs this build", { gm: gmOn?.name ?? null, table });
const uid = (name) => t0.users.find((u) => u.name === name)?.id;

// ---------- the player logins (as test-handouts.mjs) ----------
const browsers = [];
async function login(name) {
  const id = uid(name);
  if (!id) return { error: `no user "${name}" in the world` };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-looks-test-"));
  const port = PORTS[name];
  const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "--mute-audio", "--autoplay-policy=no-user-gesture-required",
    "--window-size=1280,800", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore", detached: false });
  browsers.push({ child, dir, port });
  const pageAt = async (prefix) => {
    for (let i = 0; i < 60; i++) {
      try { const ps = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
      await sleep(1000);
    }
    return null;
  };
  const join = await pageAt(`${FOUNDRY}/join`);
  if (!join) return { error: "the headless Edge has no join page" };
  await sleep(2000);
  const joined = await evaluate(join, `(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
    const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
    if (!s) return "no join form at " + location.pathname;
    const o = [...s.options].find((o) => o.value === ${JSON.stringify(id)});
    if (!o) return "not on the join form";
    if (o.disabled) return "already logged in";
    s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(300);
    (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
    return "joining";
  })()`, 30000).catch((e) => String(e.message ?? e));
  if (joined !== "joining") return { error: joined };
  const game_ = await pageAt(`${FOUNDRY}/game`);
  if (!game_) return { error: "did not reach the game (a password?)" };
  for (let i = 0; i < 90; i++) {
    if (await evaluate(game_, "!!globalThis.game?.ready", 5000).catch(() => false)) { await sleep(6000); return { page: game_, id }; }
    await sleep(1000);
  }
  return { error: "not ready within 90 s" };
}
async function closeAll() {
  for (const b of browsers) {
    try {
      const v = await (await fetch(`http://127.0.0.1:${b.port}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
    } catch { /* gone */ }
    try { b.child.kill(); } catch {}
  }
  await sleep(2000);
  for (const b of browsers) try { fs.rmSync(b.dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
}
const MINE = (id) => `(() => {
  const j = game.journal.find((x) => x.getFlag("world", "handout")?.id === ${JSON.stringify("sandbox-" + id)});
  const open = [...(foundry.applications.instances?.values?.() ?? [])].some((a) => a.document?.id === j?.id && a.rendered);
  const lines = game.messages.filter((m) => m.getFlag("world", "paperLine")?.id === ${JSON.stringify("sandbox-" + id)} && m.visible);
  return { canOpen: !!j?.testUserPermission(game.user, "OBSERVER"), open, lines: lines.map((m) => m.content),
    notes: (j?.pages ?? []).filter((p) => p.getFlag("world", "paperNote") && p.testUserPermission(game.user, "OBSERVER")).map((p) => p.name) };
})()`;
const CLOSE = (id) => `(async () => { for (const a of [...(foundry.applications.instances?.values?.() ?? [])])
  if (a.document?.getFlag?.("world", "handout")?.id === ${JSON.stringify("sandbox-" + id)}) await a.close(); return true; })()`;
const view = (page, uuid, show = false) => evaluate(page, `globalThis.MalusPapers.run("view", { uuid: ${JSON.stringify(uuid)}, show: ${show} })`, 20000)
  .catch((e) => ({ error: e.message }));
// a real press in the page (CDP Input, which the browser trusts as a person's): a click from script does not
// lift Foundry's sound lock (PC step run 2, 2026-11-27: "locked": true), a player's first real click does
function cdp(page, method, params, ms = 15000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("CDP timeout")); }, ms);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params }));
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id !== 1) return; clearTimeout(t); ws.close(); resolve(m.result); };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}
async function realClick(page) {
  for (const type of ["mousePressed", "mouseReleased"])
    await cdp(page, "Input.dispatchMouseEvent", { type, x: 640, y: 300, button: "left", clickCount: 1 });
}
const run = (page, r, args, ms = 30000) => evaluate(page, `globalThis.MalusPapers.run(${JSON.stringify(r)}, ${JSON.stringify(args ?? {})})`, ms)
  .catch((e) => ({ error: e.message }));
const messages = (page) => evaluate(page, "game.messages.size", 5000).catch(() => null);

const DATA = process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "FoundryVTT", "Data") : null;
const ART = [path.resolve("dm-kit/handouts/art"), path.resolve("dm-kit/sandbox/handouts/art")];
const listing = () => ART.flatMap((d) => { try { return fs.readdirSync(d).map((f) => path.join(d, f)); } catch { return []; } });

// ---------- the test papers ----------
const copied = [];
const write = (k, src) => {
  const to = path.join(SAND, `${ID(k)}.json`);
  fs.writeFileSync(to, JSON.stringify(src, null, 2) + "\n");
  if (!copied.includes(to)) copied.push(to);
};
const STATE = path.join(SAND, "papers.json");
const cleanup = () => {
  for (const f of copied) try { fs.unlinkSync(f); } catch { /* gone */ }
  try {
    const st = JSON.parse(fs.readFileSync(STATE, "utf8"));
    for (const k of Object.keys(st.papers ?? {})) if (k.startsWith("test-look-")) delete st.papers[k];
    if (!Object.keys(st.papers ?? {}).length) fs.unlinkSync(STATE);
    else { fs.writeFileSync(STATE + ".tmp", JSON.stringify(st, null, 1) + "\n"); fs.renameSync(STATE + ".tmp", STATE); }
  } catch { /* no state file */ }
};
process.on("exit", cleanup);
const artBefore = new Set(listing());

try {
  const a = await login(A);
  check(!a.error, `0. ${A} is in the game from a brand-new headless Edge (A, Gundrik's player)`, a.error);
  const b = await login(B);
  check(!b.error, `0. ${B} is in the game from a brand-new headless Edge (B, Miri's player)`, b.error);
  if (a.error || b.error) throw new Error("both player logins are needed for Build 3's checks");
  const ra = await run(a.page, "reads"), rb = await run(b.page, "reads");
  const foreign = t0.langs.find(([k]) => !ra.literate?.includes(k) && !rb.literate?.includes(k) && !/^(magick|reikspiel)$/i.test(k)) ?? t0.langs[0];
  // the hub (the sandbox's scene with the notice board) and a travel map to cut from
  const hub = await claude(`(() => { const s = game.scenes.find((x) => x.notes.some((n) => n.getFlag("world", "sandboxNotice")));
    return s ? { name: s.name, id: s.id } : null; })()`);
  check(!!hub, "0. the sandbox hub is there (its notice board note)", hub);
  const where = hub ? String(await claude(`(async () => { const m = game.macros.getName("Scene Maker"); const a = { action: "where", place: ${JSON.stringify(hub.name)} }; return String(await m.execute({ args: a, ...a })); })()`, 30000)) : "";
  const way = (/^Ways in:\s*([^\[,]+?)\s*\[/m.exec(where) ?? [])[1] ?? null;
  info(`0. the hub is "${hub?.name}"; its first way in is ${way ? `"${way}"` : "none named (the pin goes at yards)"}`);
  const tmap = await claude(`(async () => { const ch = await globalThis.MalusTravel.loadChain(); const m = ch.maps.find((x) => Array.isArray(x.m) && x.kind === "region") ?? ch.maps.find((x) => Array.isArray(x.m)); return m ? m.title : null; })()`, 30000);
  info(`0. the map piece is cut from "${tmap}"; the foreign tongue is ${foreign[1]}`);
  const load = (k) => { const src = JSON.parse(fs.readFileSync(path.join(HERE, "papers3", `${k}.json`), "utf8")); src.title = `${src.title} (test ${RUN})`; return src; };
  for (const k of ["note", "ledger", "page", "letter"]) write(k, load(k));
  write("foreign", { ...load("foreign"), language: foreign[1] });
  const m = load("map"); m.map.of = tmap; write("map", m);
  write("bill", { ...load("bill"), pin: { scene: hub?.name, at: way ?? [10, 10], label: `Notice (test ${RUN})` } });
  await sleep(SETTLE);

  // ---------- 17. the looks ----------
  await line(["note", "ledger", "page", "letter"].map((k) => `> Handout for Gundrik: ${ID(k)}`).join("\n"));
  await sleep(SETTLE);
  const want = { note: /malus-note mh-hand-rough/, ledger: /malus-ledger/, page: /malus-page/, letter: /^malus-handout mh-hand-neat$/ };
  for (const [k, rx] of Object.entries(want)) {
    const j = await claude(JOURNAL(ID(k)));
    const v = await view(a.page, j?.uuid);
    const extra = k === "ledger" ? v?.rows === 3 : k === "letter" ? v?.seal === true : true;
    check(v?.looks?.some((c) => rx.test(c)) && extra, `17. ${A}: the ${k} renders with its own shape`, { looks: v?.looks, rows: v?.rows, seal: v?.seal, fonts: v?.fonts });
  }
  const fa = await run(a.page, "fonts");
  check(fa?.neat && fa.rough, `17. ${A}: the two handwriting fonts are loaded`, fa);
  check(fa?.caslon, `17. ${A}: the system's Caslon Antique is loaded`, fa);

  // ---------- 18. a map handout ----------
  await line(`> Handout for Gundrik: ${ID("map")}`);
  await sleep(SETTLE + 6000);
  const jm = await claude(JOURNAL(ID("map")));
  const src = jm?.flag?.mapSrc ?? null;
  check(!!src && src.startsWith("worlds/malus/handouts/maps/") && jm.pages.some((p) => p.type === "image"), "18. the map piece is a picture page saved under worlds/malus/handouts/maps/", { src, pages: jm?.pages?.map((p) => p.type), status: statusLine(ID("map")) });
  if (DATA && src) check(fs.existsSync(path.join(DATA, src.split("?")[0])), "18. its file is in Foundry's Data folder", src);
  const vm = await view(a.page, jm?.uuid);
  check((vm?.images ?? []).some((s) => s?.includes("handouts/maps/")), `18. ${A} sees the piece on the paper`, vm?.images);
  const artNew = listing().filter((f) => !artBefore.has(f));
  check(!artNew.length, "18. nothing new under the DM kit's handouts art folders", artNew);
  info("18. the marks (an ink X at the centre, labelled) are for the eye: look at the picture once");

  // ---------- 19. a pinned paper ----------
  const sb = await served(ID("bill"));
  check(sb?.pinned === true && !sb.prepared && !sb.holder, "19. the pinned paper is out (not prepared, no holder)", sb);
  const jb = await claude(JOURNAL(ID("bill")));
  check(!!jb && jb.lines.length === 0, "19. its journal is made and it popped up for nobody (no chat line)", jb?.lines);
  const onHub = await claude(`(() => { const s = game.scenes.get(${JSON.stringify(hub?.id)}); return s ? s.notes.filter((n) => n.getFlag("world", "paperPin")?.id === ${JSON.stringify(SID("bill"))}).map((n) => ({ x: n.x, y: n.y, entry: n.entryId, gone: !!n.getFlag("world", "paperPin").gone, global: n.global })) : null; })()`);
  check(onHub?.length === 1 && !onHub[0].gone && onHub[0].entry, "19. its marker is on the hub", onHub);
  // the check is for a login whose notes switch is off (Foundry's default); this test login's may be on (PC step
  // 2026-11-27: it read true, kept per user), so it is set off for the check and put back after
  const wasToggled = await evaluate(a.page, `game.settings.get("core", "notesDisplayToggle")`, 5000).catch(() => null);
  if (wasToggled) { info(`19. ${A}'s notes switch was on: set off for this check, put back after`); await evaluate(a.page, `game.settings.set("core", "notesDisplayToggle", false).then(() => true)`, 10000).catch(() => null); await sleep(1500); }
  const pa = await run(a.page, "pins", { scene: hub?.name, open: SID("bill") });
  if (wasToggled) await evaluate(a.page, `game.settings.set("core", "notesDisplayToggle", true).then(() => true)`, 10000).catch(() => null);
  const mine = (pa?.pins ?? []).find((p) => p.paper === SID("bill"));
  check(pa?.toggled === false, `19. ${A}'s notes switch is off, as Foundry has it by default`, pa?.toggled);
  check(pa?.scene === hub?.name && mine?.visible && pa.layerShown && pa.clickable, `19. ${A} sees the marker and can click it`, pa);
  check(pa?.opened === true, `19. a double-click on it opens the paper on ${A}'s screen`, pa?.opened);
  check((pa?.others ?? []).every((n) => !n.visible), `19. the hub's other notes stay hidden on ${A}'s screen, as the switch has them`, pa?.others);
  await sleep(SETTLE);
  const sb2 = await served(ID("bill"));
  const rd = (sb2?.readers ?? []).filter((r) => r.pc === "Gundrik");
  check(rd.length === 1 && rd[0].self && /pinned/.test(rd[0].how), "19. Gundrik is a reader, by reading it where it was pinned", sb2?.readers);
  const again = await post("/handout-read", { id: SID("bill"), pc: "Gundrik", player: A });
  check(again?.ok && (again.facts ?? []).length === 0, "19. a second read tells the DM nothing (the line went once)", again);
  await line(`> Handout for Gundrik: ${ID("bill")}`);
  await sleep(SETTLE);
  const after = await claude(`(() => game.scenes.get(${JSON.stringify(hub?.id)})?.notes.filter((n) => n.getFlag("world", "paperPin")?.id === ${JSON.stringify(SID("bill"))}).map((n) => ({ entry: n.entryId, gone: !!n.getFlag("world", "paperPin").gone })))()`);
  check(after?.length === 1 && after[0].gone && !after[0].entry, "19. \"> Handout for\" takes the pin down (kept, opening nothing)", after);
  const pa2 = await run(a.page, "pins", { scene: hub?.name });
  check(!(pa2?.pins ?? []).some((p) => p.paper === SID("bill")), `19. ${A} no longer sees it on the hub`, pa2?.pins);

  // ---------- 20. Read it to me ----------
  const jl = await claude(JOURNAL(ID("letter")));
  await realClick(a.page).catch((e) => info(`20. the real click on ${A}'s window failed: ${e.message}`));
  await sleep(500);
  const h1 = await run(a.page, "hear", { uuid: jl?.uuid }, 170000);
  if (h1?.heard?.error && /voice is switched off|not set up/.test(h1.heard.error)) {
    info(`20. the voice is off on this PC: the button says "${h1.heard.error}" and nothing else happens`);
    check(!h1.playing, "20. with the voice off nothing plays", h1);
  } else {
    check(h1?.button && h1.heard?.src && h1.playing === h1.heard.src, `20. ${A}: Read it to me plays the letter in that window`, h1);
    if (!h1?.heard?.src) throw new Error("no clip came back, so the rest of check 20 cannot run");
    const pb = await run(b.page, "playing"), pg = await claude(`globalThis.MalusPapers.ask("playing", {})`, 20000).catch((e) => ({ error: e.message }));
    check(!pb?.playing && !(pb?.sounds ?? []).length && !pg?.playing && !(pg?.sounds ?? []).length, "20. it plays on no other window", { pb, pg });
    // the clip file's write time tells the presses apart ("made" is false whenever a poll finds the file there)
    const clip = DATA ? path.join(DATA, h1.heard.src.split("?")[0]) : null;
    const t1 = clip && fs.existsSync(clip) ? fs.statSync(clip).mtimeMs : null;
    // the letter still plays, so its button says Stop: press Stop first, or the second press only stops it (PC step run 3)
    const stopped = await evaluate(a.page, `(() => { const b = document.querySelector('.mdm-paper-hear button[data-state="playing"]');
      if (b) b.click(); return !!b; })()`, 10000).catch(() => false);
    if (!stopped) info(`20. no Stop button showed on ${A}'s window before the second press`);
    await sleep(1000);
    const h2 = await run(a.page, "hear", { uuid: jl?.uuid, stop: true }, 170000);
    const t2 = clip && fs.existsSync(clip) ? fs.statSync(clip).mtimeMs : null;
    check(h2?.heard?.src === h1.heard.src && h2.heard.made === false && (t1 === null || t1 === t2),
      "20. a second press makes no new clip (same file, not written again)", { h2, written: [t1, t2] });
  }
  await run(a.page, "playing");
  await line(`> Handout for Miri: ${ID("foreign")}`);
  await sleep(SETTLE);
  const jf = await claude(JOURNAL(ID("foreign")));
  const vb = await view(b.page, jf?.uuid);
  check(vb && vb.scrambled > 0 && !vb.hear, `20. ${B}: the ${foreign[1]} note is script and has no Read button`, vb);
  const vg = await claude(`globalThis.MalusPapers.ask("view", { uuid: ${JSON.stringify(jf?.uuid)} })`, 30000).catch((e) => ({ error: e.message }));
  if (vg?.cover) check(!vg.hear, "20. the covered paper on the Gamemaster window has no Read button", vg);
  else info(`20. the Gamemaster window plays Miri, so it is not covered there (${JSON.stringify(vg)})`);
  const vp = await view(a.page, jm?.uuid);
  check(vp && !vp.hear, `20. ${A}: the map (a picture) has no Read button`, vp);
} catch (e) {
  fail("the test ran to its end", String(e?.message ?? e));
} finally {
  await closeAll();
  cleanup();
  info("the test papers' files are removed; their sandbox journals are binned by the sandbox's own clean-up; the hub's taken-down test note stays (it opens nothing)");
}
console.log(fails ? `${fails} check(s) FAILED` : "all checks passed");
process.exit(fails ? 1 : 0);
