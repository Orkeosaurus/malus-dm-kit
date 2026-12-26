// Papers, Build 2 (issue #28, brief project-files/briefs/handouts.md "How to check it worked", Build 2): the real test
// in Foundry, for the PC step. Run from the clone's top folder, with no player in the game, after the sync and deploy,
// the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and the Gamemaster window reloaded
// (node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale):
//   node dm-kit/build-test/handouts/test-reading.mjs
//   add --b "<login>"   the second player login (default "Sable", Miri's player); its own-window checks need it
// What it changes: as test-handouts.mjs does, it copies test papers (papers2/*.json, under a new name each run) into
// the SANDBOX's handouts folder, hands them over with POST /handout-line, and removes its copies at the end; their
// journals are sandbox journals, binned by the sandbox's own clean-up. It logs "Dustin (Player)" (A, Gundrik) and the
// second login (B) in from brand-new headless Edge profiles, which it deletes. The DM takes no turn.
// Checks:
// 10. reading: a paper in a language neither A's nor B's PC reads is script for both player logins and plain on the
//     Gamemaster window; in the common tongue it is script or plain for each login as Polyglot says that login reads;
//     status.md says who cannot read it; "seen" is plain for everyone;
// 11. a recap is plain (no Polyglot spans);
// 12. a note for Gundrik is a page only A's login can see; adding it opened nothing on B's screen and sent B no line;
// 13. A's Show to Miri makes Miri a reader and opens it on B's screen with "Gundrik shows you"; the DM's fact comes
//     back; B, who does not hold it, is refused; A's Give moves the holder to Miri;
// 14. /papers on each login lists the right papers and posts nothing;
// 15. the DM Helper's status line names who holds which papers;
// 16. a "written" book picture in a language nobody reads is blurred for both players and not on the Gamemaster window.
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
const PORTS = { [A]: 9343, [B]: 9344 };
const HERE = path.resolve("dm-kit/build-test/handouts");
const SAND = path.resolve("dm-kit/sandbox/handouts");
const BUILD = 3;
const RUN = new Date().toISOString().slice(5, 16).replace(/[-T:]/g, "");
const ID = (k) => `test-read-${RUN}-${k}`;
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-reading-test-"));
  const port = PORTS[name];
  const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "--mute-audio",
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
const run = (page, r, args) => evaluate(page, `globalThis.MalusPapers.run(${JSON.stringify(r)}, ${JSON.stringify(args ?? {})})`, 30000)
  .catch((e) => ({ error: e.message }));
const messages = (page) => evaluate(page, "game.messages.size", 5000).catch(() => null);

// ---------- the test papers ----------
const copied = [];
const write = (k, src) => {
  const to = path.join(SAND, `${ID(k)}.json`);
  fs.writeFileSync(to, JSON.stringify(src, null, 2) + "\n");
  if (!copied.includes(to)) copied.push(to);
};
// the bridge keeps who holds what in papers.json: every run's test papers come out of it too, and an empty file goes
// (an empty state is the same as none; PC step 2026-11-27: it was left behind holding only test papers)
const STATE = path.join(SAND, "papers.json");
const cleanup = () => {
  for (const f of copied) try { fs.unlinkSync(f); } catch { /* gone */ }
  try {
    const st = JSON.parse(fs.readFileSync(STATE, "utf8"));
    for (const k of Object.keys(st.papers ?? {})) if (k.startsWith("test-read-")) delete st.papers[k];
    if (!Object.keys(st.papers ?? {}).length) fs.unlinkSync(STATE);
    else { fs.writeFileSync(STATE + ".tmp", JSON.stringify(st, null, 1) + "\n"); fs.renameSync(STATE + ".tmp", STATE); }
  } catch { /* no state file */ }
};
process.on("exit", cleanup);

try {
  const a = await login(A);
  check(!a.error, `0. ${A} is in the game from a brand-new headless Edge (A, Gundrik's player)`, a.error);
  const b = await login(B);
  check(!b.error, `0. ${B} is in the game from a brand-new headless Edge (B, Miri's player)`, b.error);
  if (a.error || b.error) throw new Error("both player logins are needed for Build 2's checks");
  const ra = await run(a.page, "reads"), rb = await run(b.page, "reads");
  info(`0. Polyglot: ${A} reads ${JSON.stringify(ra.literate)}; ${B} reads ${JSON.stringify(rb.literate)}`);
  // a language neither PC reads, from Polyglot's own list
  const foreign = t0.langs.find(([k]) => !ra.literate?.includes(k) && !rb.literate?.includes(k) && !/^(magick|reikspiel)$/i.test(k)) ?? t0.langs[0];
  const common = (await claude(`globalThis.MalusCommonTongue?.lang ?? ""`)) || "reikspiel";
  info(`0. the foreign tongue is ${foreign[1]} (${foreign[0]}); the common tongue is ${common}`);
  for (const k of ["foreign", "common", "recap", "noted", "written"]) {
    const src = JSON.parse(fs.readFileSync(path.join(HERE, "papers2", `${k}.json`), "utf8"));
    src.title = `${src.title} (test ${RUN})`;
    if (src.language === "LANG") src.language = foreign[1];
    if (k === "noted") delete src.notes;                // the note is added later (check 12)
    write(k, src);
  }
  await sleep(SETTLE);

  // ---------- 10. reading ----------
  await line(`> Handout for Gundrik and Miri: ${ID("foreign")}\n> Handout for Gundrik and Miri: ${ID("common")}`);
  await sleep(SETTLE);
  const jf = await claude(JOURNAL(ID("foreign")));
  check(jf?.pages?.some((p) => new RegExp(`polyglot-journal" data-language="${foreign[0]}"`).test(p.html)), `10. the writing is in Polyglot's ${foreign[1]} spans`, jf?.pages?.map((p) => p.html.slice(0, 200)));
  for (const [who, page] of [[A, a.page], [B, b.page]]) {
    const v = await view(page, jf?.uuid);
    check(v?.spans > 0 && v.scrambled === v.spans, `10. ${who}: the ${foreign[1]} paper is script`, v);
  }
  const vg = await claude(`globalThis.MalusPapers.ask("view", { uuid: ${JSON.stringify(jf?.uuid)}, show: true })`, 30000).catch((e) => ({ error: e.message }));
  check(vg?.spans > 0 && vg.scrambled === 0, "10. the Gamemaster window reads it", vg);
  const jc = await claude(JOURNAL(ID("common")));
  for (const [who, page, r] of [[A, a.page, ra], [B, b.page, rb]]) {
    const v = await view(page, jc?.uuid);
    const reads = (r.literate ?? []).includes(common);
    check(v?.spans > 0 && (reads ? v.scrambled === 0 : v.scrambled === v.spans),
      `10. ${who}: the common tongue paper is ${reads ? "plain (their PC has Read/Write)" : "script (their PC lacks Read/Write)"}`, v);
  }
  await sleep(5000);
  let cantLine = statusLine(ID("foreign"));
  for (let i = 0; i < 4 && !/cannot read it: /.test(cantLine); i++) { await sleep(5000); cantLine = statusLine(ID("foreign")); }
  const cantOk = /cannot read it: .*Gundrik/.test(cantLine) && /Miri/.test(cantLine);
  check(cantOk, "10. status.md says Gundrik and Miri cannot read the foreign paper (the DM's fact line, once each)", cantLine);
  if (!cantOk) {
    const probe = await claude(`globalThis.MalusPapers.ask("literacy", { names: ["Gundrik", "Miri"] })`, 20000).catch((e) => ({ error: e.message }));
    info(`10. the table window's literacy probe: ${JSON.stringify(probe)}`);
  }
  check(jf?.pages?.some((p) => p.html.includes("mh-seen") && !/mh-seen"><span class="polyglot/.test(p.html)), "10. \"seen\" is plain, above the writing", jf?.pages?.map((p) => p.html.slice(0, 160)));

  // ---------- 11. a recap is plain ----------
  await sleep(1000);
  const jr = await claude(JOURNAL(ID("recap")));
  check(!!jr && !jr.pages.some((p) => p.html.includes("polyglot-journal")), "11. a recap has no reading rule (no Polyglot spans)", jr?.pages?.map((p) => p.html.slice(0, 160)));

  // ---------- 12. a note for A ----------
  await line(`> Handout for Gundrik: ${ID("noted")}\n> Handout shown to Miri: ${ID("noted")}`);
  await sleep(SETTLE);
  await evaluate(b.page, CLOSE(ID("noted")));
  const msgsB = await messages(b.page);
  const src = JSON.parse(fs.readFileSync(path.join(HERE, "papers2", "noted.json"), "utf8"));
  write("noted", { ...JSON.parse(fs.readFileSync(path.join(SAND, `${ID("noted")}.json`), "utf8")), notes: src.notes });
  await sleep(SETTLE);
  const jn = await claude(JOURNAL(ID("noted")));
  const note = jn?.pages?.find((p) => p.note);
  check(note?.name === "What Gundrik noticed" && note.can[A] === true && note.can[B] === false, `12. the note is a page only ${A} may see`, note);
  const na = await evaluate(a.page, MINE(ID("noted"))), nb = await evaluate(b.page, MINE(ID("noted")));
  check(na.notes.includes("What Gundrik noticed"), `12. ${A}'s window has it`, na);
  check(!nb.notes.length && !nb.open && (await messages(b.page)) === msgsB, `12. adding it showed nothing to ${B} (not opened, no new chat line)`, { nb, msgsB });
  check((jn?.lines ?? []).length === 2, "12. the note sent no new \"You receive\" line", jn?.lines);

  // ---------- 13. Show and Give ----------
  await line(`> Handout for Gundrik: ${ID("written")}`);
  await sleep(SETTLE);
  const jw = await claude(JOURNAL(ID("written")));
  const refused = await run(b.page, "move", { uuid: jw?.uuid, op: "show", to: "Lambert" });
  check(refused?.ok === false && /does not hold/.test(refused.text ?? ""), `13. ${B}, who does not hold it, is refused`, refused);
  const vpa = await view(a.page, jw?.uuid);
  check(vpa?.pass === true, `13. ${A}'s open paper has Show to... and Give to...`, vpa);
  const shown = await run(a.page, "move", { uuid: jw?.uuid, op: "show", to: "Miri" });
  check(shown?.ok && (shown.facts ?? []).some((f) => /Gundrik \(.*\) showed ".*" to Miri/.test(f)), "13. A's Show to Miri: done, and the DM's fact line came back", shown);
  await sleep(SETTLE);
  const s13 = await served(ID("written"));
  check(s13?.holder === "Gundrik" && s13.readers.some((r) => r.pc === "Miri" && r.how === "shown by Gundrik"), "13. Miri is a reader (shown by Gundrik), Gundrik still holds it", s13);
  const wb = await evaluate(b.page, MINE(ID("written")));
  check(wb.canOpen && wb.open && wb.lines.some((l) => /Gundrik shows you/.test(l)), `13. it opened on ${B}'s screen with "Gundrik shows you"`, wb);
  const given = await run(a.page, "move", { uuid: jw?.uuid, op: "give", to: "Miri" });
  check(given?.ok && (given.facts ?? []).some((f) => /gave ".*" to Miri, who holds it now/.test(f)), "13. A's Give to Miri: done, with its fact line", given);
  await sleep(SETTLE);
  check((await served(ID("written")))?.holder === "Miri", "13. Miri holds it now");
  const vpa2 = await view(a.page, jw?.uuid);
  check(vpa2?.pass === false && /In Miri's hands/.test(vpa2.where ?? ""), `13. ${A} no longer has the buttons, and reads "In Miri's hands"`, vpa2);
  info("13. with no Gamemaster window at all the button says it can't (the hidden Claude login is one, so that answer is not made here)");

  // ---------- 14. /papers ----------
  const m0a = await messages(a.page), m0b = await messages(b.page);
  const pa = await run(a.page, "papers", { sandbox: true }), pb = await run(b.page, "papers", { sandbox: true });
  check(pa?.held?.some((x) => x.includes(RUN) && /broken seal/.test(x)) && pa.read.some((x) => /strange tongue/.test(x) && x.includes(RUN)),
    `14. /papers on ${A}: the receipt in hand, the summons read before`, pa);
  check(pb?.held?.some((x) => /strange tongue/.test(x) && x.includes(RUN)) && pb.read.some((x) => /broken seal/.test(x) && x.includes(RUN)),
    `14. /papers on ${B}: the summons in hand, the receipt read before`, pb);
  check((await messages(a.page)) === m0a && (await messages(b.page)) === m0b, "14. it posts nothing");

  // ---------- 15. status ----------
  const st = await claude(`globalThis.MalusPapers.statusLine(true)`);
  check(/Papers: /.test(st ?? "") && /Miri holds \d+: .*strange tongue/.test(st) && /Gundrik holds \d+: .*broken seal/.test(st), "15. the status line names who holds which papers", st);

  // ---------- 16. a written picture ----------
  for (const [who, page] of [[A, a.page], [B, b.page]]) {
    const v = await view(page, jw?.uuid);
    check(v?.blurred > 0 && new RegExp(`Someone who reads ${foreign[1]} could`).test(v.unread ?? ""), `16. ${who}: the written book picture is blurred, with the line`, v);
  }
  const vgw = await claude(`globalThis.MalusPapers.ask("view", { uuid: ${JSON.stringify(jw?.uuid)}, show: true })`, 30000).catch((e) => ({ error: e.message }));
  check(vgw && !vgw.error && vgw.blurred === 0, "16. not blurred on the Gamemaster window", vgw);
} catch (e) {
  fail("the test ran to its end", String(e?.message ?? e));
} finally {
  await closeAll();
  cleanup();
  info("the test papers' files are removed; their sandbox journals are binned by the sandbox's own clean-up");
}
console.log(fails ? `${fails} check(s) FAILED` : "all checks passed");
process.exit(fails ? 1 : 0);
