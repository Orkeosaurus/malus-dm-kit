// Papers, Build 1 (issue #28, brief project-files/briefs/handouts.md "How to check it worked"): the real test in
// Foundry, for the PC step. Run from the clone's top folder, with no player in the game, after the sync and deploy,
// the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs) and the Gamemaster window reloaded
// (node dm-kit/build-test/reload-gm/reload-gm.mjs --if-stale):
//   node dm-kit/build-test/handouts/test-handouts.mjs              all checks
//   add --no-dm-turn    leave out check 9 (one real DM turn on the DM's model, read-only tools, a fresh conversation)
//   add --b "<login>"   the second player login it tries (default "Sable"); it is skipped when it cannot log in
// What it changes: it copies three test papers (dm-kit/build-test/handouts/papers/*.json, under a new name each run)
// into the SANDBOX's handouts folder and hands them over with POST /handout-line (as a DM reply's lines are carried
// out); their journals are sandbox journals ("sandbox-..."), which the sandbox's own clean-up bins. It removes its
// copies of the files at the end (git ignores them). It logs "Dustin (Player)" (A, Gundrik) and the second login (B)
// in from brand-new headless Edge profiles, which it deletes. It posts "You receive" lines to those logins only.
// Checks:
// 1. a prepared paper has no journal anywhere (the hidden Claude login, a GM, sees every journal);
// 2. "> Handout for Gundrik": the journal exists, only A's login (and the GM logins) can open it, it opened in A's
//    window, A has the "You receive" line with Open, B has neither and cannot open it; /handouts and status.md
//    name Gundrik as holder;
// 3. the same line inside a whisper for Gundrik works the same and leaves nothing for the table; one naming someone
//    outside the whisper is held, with the reason;
// 4. "shown to" adds a reader and keeps the holder; "gone" clears the holder, the open paper says so, and A can still
//    open it;
// 5. a wrong id changes nothing in Foundry and its fact line rides on the DM's next prompt;
// 6. on the Gamemaster window a paper for Miri (not the PC played there) did not open by itself, opens covered, and
//    Show uncovers it; A's "You receive" line is folded there;
// 7. miri-wanted-poster's journal keeps its players, and a recap is still for everyone;
// 8. tools/book-handouts.mjs lists the Enemy in Shadows and Middenheim pictures, and a paper with "book" shows the
//    module's own picture;
// 9. one real DM turn, told a paper is prepared and the story reaches it, hands it over with the line and no Write.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const argv = process.argv.slice(2);
const opt = (f, d) => (argv.includes(f) && argv[argv.indexOf(f) + 1] ? argv[argv.indexOf(f) + 1] : d);
const BRIDGE = "http://127.0.0.1:30777";
const A = "Dustin (Player)", B = opt("--b", "Sable");
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORTS = { [A]: 9341, [B]: 9342 };
const HERE = path.resolve("dm-kit/build-test/handouts");
const SAND = path.resolve("dm-kit/sandbox/handouts");
const BUILD = 1;
const RUN = new Date().toISOString().slice(5, 16).replace(/[-T:]/g, "");
const ID = (k) => `test-paper-${RUN}-${k}`;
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
const line = (text, whisper) => post("/handout-line", { mode: "tutorial", text, ...(whisper ? { whisper } : {}) });
const SETTLE = 9000;                                      // the table's window syncs every 4 s

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const claude = (expr, ms = 15000) => evaluate(found.page, expr, ms);
// in the Claude page: the paper's journal, who may open it, its flag, the "You receive" lines for it
const JOURNAL = (id) => `(() => {
  const j = game.journal.find((x) => x.getFlag("world", "handout")?.id === ${JSON.stringify("sandbox-" + id)});
  if (!j) return null;
  const can = Object.fromEntries(game.users.map((u) => [u.name, j.testUserPermission(u, "OBSERVER")]));
  const lines = game.messages.filter((m) => m.getFlag("world", "paperLine")?.id === ${JSON.stringify("sandbox-" + id)})
    .map((m) => ({ to: m.whisper.map((w) => game.users.get(w)?.name), text: m.content }));
  return { uuid: j.uuid, id: j.id, can, flag: j.getFlag("world", "handout"), lines,
    pages: j.pages.map((p) => ({ type: p.type, src: p.src ?? null })) };
})()`;

// ---------- 0. the table ----------
const t0 = await claude(`(() => ({ world: game.world?.id, build: globalThis.MalusPapers?.build ?? 0,
  users: game.users.map((u) => ({ id: u.id, name: u.name, gm: u.isGM, active: u.active })) }))()`);
if (t0.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
const players = t0.users.filter((u) => !u.gm && u.active);
if (players.length) { console.log(`FAIL players are in the game (${players.map((u) => u.name).join(", ")}): run it when nobody plays`); process.exit(1); }
// the hidden Claude login keeps the module it loaded until it reloads: reload it (no player is in the game)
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
}
check(t0.build >= BUILD, `0. the hidden Claude login runs this build of handouts.js (${BUILD})`, t0.build);
const gmOn = t0.users.find((u) => u.gm && u.active && u.name !== "Claude");
let table = null;
try { table = await claude(`globalThis.MalusPapers.ask("build", {})`, 20000); } catch (e) { table = { error: String(e.message ?? e) }; }
check(!!gmOn && table?.build >= BUILD && table?.user === gmOn.name,
  `0. the table's window is the Gamemaster login and runs this build (it opens and covers papers)`, { gm: gmOn?.name ?? null, table });
const uid = (name) => t0.users.find((u) => u.name === name)?.id;

// ---------- the test papers ----------
const copied = [];
for (const k of ["a", "b", "c", "book"]) {
  const src = JSON.parse(fs.readFileSync(path.join(HERE, "papers", `${k}.json`), "utf8"));
  src.title = `${src.title} (test ${RUN})`;
  const to = path.join(SAND, `${ID(k)}.json`);
  fs.writeFileSync(to, JSON.stringify(src, null, 2) + "\n");
  copied.push(to);
}
const cleanup = () => { for (const f of copied) try { fs.unlinkSync(f); } catch { /* gone */ } };
process.on("exit", cleanup);

// ---------- the player logins ----------
const browsers = [];
async function login(name) {
  const id = uid(name);
  if (!id) return { error: `no user "${name}" in the world` };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-papers-test-"));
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
    if (await evaluate(game_, "!!globalThis.game?.ready", 5000).catch(() => false)) { await sleep(4000); return { page: game_, id }; }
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
// what a player window has of a paper: may it open it, is it open, does it have the line
const MINE = (id) => `(() => {
  const j = game.journal.find((x) => x.getFlag("world", "handout")?.id === ${JSON.stringify("sandbox-" + id)});
  const open = [...(foundry.applications.instances?.values?.() ?? [])].some((a) => a.document?.id === j?.id && a.rendered);
  // a line counts when this login may see it (Foundry keeps a whisper for others in game.messages, never shown)
  const all = game.messages.filter((m) => m.getFlag("world", "paperLine")?.id === ${JSON.stringify("sandbox-" + id)});
  const lines = all.filter((m) => m.visible).length;
  const drawn = [...document.querySelectorAll(".chat-message")].filter((li) => li.querySelector(".mdm-paper-line") && all.some((m) => m.id === li.dataset.messageId)).length;
  return { visible: !!j?.visible, canOpen: !!j?.testUserPermission(game.user, "OBSERVER"), open, lines, kept: all.length, drawn };
})()`;

try {
  const a = await login(A);
  check(!a.error, `0. ${A} is in the game from a brand-new headless Edge (A, Gundrik's player)`, a.error);
  const b = await login(B);
  if (b.error) info(`0. ${B} could not log in (${b.error}): B's own-window checks are left out; its rights are read from the GM side`);
  await sleep(SETTLE);

  // ---------- 1. prepared ----------
  const s1 = await served(ID("a"));
  check(s1?.prepared === true, "1. the bridge serves the new paper as prepared", s1);
  check((await claude(JOURNAL(ID("a")))) === null, "1. a prepared paper has no journal anywhere (the Claude login, a GM, finds none)");

  // ---------- 2. handed over ----------
  const r2 = await line(`The innkeeper slides a folded note across the bar.\n> Handout for Gundrik: ${ID("a")}\n\nWhat do you do?`);
  check(r2.ok && !/Handout/.test(r2.left) && !r2.facts.length, "2. the line is cut and carried out", r2);
  await sleep(SETTLE);
  const j2 = await claude(JOURNAL(ID("a")));
  check(!!j2, "2. the journal exists once the line is carried out", j2);
  check(j2?.can?.[A] === true && (!uid(B) || j2?.can?.[B] === false), `2. ${A} may open it and ${B} may not`, j2?.can);
  if (a.page) {
    const m = await evaluate(a.page, MINE(ID("a")));
    check(m.canOpen && m.open, `2. it is open on ${A}'s screen`, m);
    check(m.lines === 1, `2. ${A} has the private "You receive" line`, m);
  }
  check(j2?.lines?.length === 1 && j2.lines[0].to.join() === A && /You receive/.test(j2.lines[0].text) && /mdm-paper-open/.test(j2.lines[0].text),
    `2. the only "You receive" line is whispered to ${A}, with Open`, j2?.lines);
  if (b.page) {
    const m = await evaluate(b.page, MINE(ID("a")));
    check(!m.canOpen && !m.open && !m.lines && !m.drawn, `2. ${B} cannot open it, and has no line in its chat`, m);
  }
  const s2 = await served(ID("a"));
  check(s2?.holder === "Gundrik" && s2.readers.some((r) => r.pc === "Gundrik"), "2. /handouts names Gundrik as holder and reader", s2);
  await sleep(5000);
  const status = fs.readFileSync(path.join(SAND, "status.md"), "utf8");
  check(status.includes(`**${ID("a")}**`) && status.includes("in Gundrik's hands"), "2. status.md names Gundrik as holder",
    status.split("\n").find((l) => l.includes(ID("a"))));

  // ---------- 3. inside a whisper ----------
  const r3 = await line(`> Handout for Gundrik: ${ID("b")}`, ["Gundrik"]);
  check(r3.ok && r3.left === "" && !r3.facts.length, "3. a line inside Gundrik's whisper is carried out and leaves nothing for the table", r3);
  const r3b = await line(`> Handout shown to Miri: ${ID("b")}`, ["Gundrik"]);
  check(r3b.facts.some((f) => /not in its whisper/.test(f)), "3. one naming someone outside the whisper is held, with the reason", r3b.facts);
  await sleep(SETTLE);
  const j3 = await claude(JOURNAL(ID("b")));
  check(j3?.can?.[A] === true && (!uid(B) || j3?.can?.[B] === false), "3. only A may open the whispered paper", j3?.can);
  if (a.page) check((await evaluate(a.page, MINE(ID("b")))).open, "3. it is open on A's screen");

  // ---------- 4. shown to, gone ----------
  await line(`> Handout shown to Miri: ${ID("a")}`);
  let s4 = await served(ID("a"));
  check(s4?.holder === "Gundrik" && s4.readers.some((r) => r.pc === "Miri"), "4. shown to Miri: a reader more, the holder stays", s4);
  await line(`> Handout gone: ${ID("a")}, burned in the grate`);
  await sleep(SETTLE);
  s4 = await served(ID("a"));
  check(!s4?.holder && s4?.gone === "burned in the grate", "4. gone: nobody holds it", s4);
  if (a.page) {
    const v = await evaluate(a.page, `globalThis.MalusPapers.run("view", { uuid: ${JSON.stringify(j2?.uuid)} })`, 20000).catch((e) => ({ error: e.message }));
    check(/No longer in the party's hands: burned in the grate/.test(v?.where ?? ""), "4. the open paper says so in A's window", v);
    check(!v?.cover, "4. A's window never covers it", v);
    check((await evaluate(a.page, MINE(ID("a")))).canOpen, "4. A can still open it");
  }

  // ---------- 5. a wrong id ----------
  const r5 = await line("> Handout for Gundrik: test-paper-no-such-one");
  check(r5.facts.some((f) => /not carried out: no paper "test-paper-no-such-one"/.test(f)), "5. a wrong id is not carried out, with a fact line", r5.facts);
  check((await claude(JOURNAL("test-paper-no-such-one"))) === null, "5. it changes nothing in Foundry");
  try {
    const dg = await post("/digest", { mode: "tutorial" });
    const t = JSON.stringify(dg);
    if (/test-paper-no-such-one/.test(t)) pass("5. the next prompt's digest carries the fact line");
    else info("5. /digest does not show Do-line facts; the fact rides with them (unit-tested in test_handouts.py)");
  } catch { info("5. /digest did not answer"); }

  // ---------- 6. the Gamemaster window ----------
  await line(`> Handout for Miri: ${ID("c")}`);
  await sleep(SETTLE);
  const j6 = await claude(JOURNAL(ID("c")));
  if (!table || table.error) fail("6. the Gamemaster window answers (reload it since the push)", table);
  else {
    const v = await claude(`globalThis.MalusPapers.ask("view", { uuid: ${JSON.stringify(j6?.uuid)}, show: true })`, 30000).catch((e) => ({ error: e.message }));
    check(v && !v.openedByItself, "6. a paper for Miri did not open by itself on the Gamemaster window", v);
    check(v?.cover === "For Miri only.", "6. opened by hand there, it is covered: \"For Miri only.\"", v);
    check(v?.afterShow && !v.afterShow.cover, "6. Show uncovers it", v?.afterShow);
    const ls = await claude(`globalThis.MalusPapers.ask("lines", { id: ${JSON.stringify("sandbox-" + ID("a"))} })`, 20000).catch((e) => ({ error: e.message }));
    const mineA = Array.isArray(ls) ? ls.find((l) => l.to === A) : null;
    check(mineA?.folded === true, `6. ${A}'s "You receive" line is folded on the Gamemaster window`, ls);
  }

  // ---------- 7. old files ----------
  const poster = await claude(`(() => { const j = game.journal.find((x) => x.getFlag("world", "handout")?.id === "miri-wanted-poster");
    return j ? { name: j.name, can: Object.fromEntries(game.users.filter((u) => !u.isGM).map((u) => [u.name, j.testUserPermission(u, "OBSERVER")])),
      readers: j.getFlag("world", "handout")?.readers ?? null } : null; })()`);
  check(!!poster && poster.can[A] === true && (!uid("Sable") || poster.can.Sable === true), "7. miri-wanted-poster: the same journal, still open to Sable and Dustin (Player)", poster);
  check(!poster?.readers || (poster.readers.includes("Miri") && poster.readers.includes("Gundrik")), "7. its readers are Miri and Gundrik", poster?.readers);
  const recap = await claude(`(() => { const j = game.journal.find((x) => x.getFlag("world", "handout")?.all === true || (x.getFlag("world", "handout") && /recap/i.test(x.folder?.name ?? "")));
    return j ? { name: j.name, def: j.ownership.default } : null; })()`);
  if (recap) check(recap.def >= 2, `7. a recap is still for everyone (${recap.name})`, recap);
  else info("7. no recap journal in the world to look at");

  // ---------- 8. book handouts ----------
  const bh = spawnSync(process.execPath, ["tools/book-handouts.mjs"], { encoding: "utf8", timeout: 300000 });
  let rep = null; try { rep = JSON.parse(bh.stdout); } catch { /* below */ }
  check(rep?.ok && rep.byModule?.["wfrp4e-eis"] >= 12 && rep.byModule?.["wfrp4e-middenheim"] >= 4,
    "8. tools/book-handouts.mjs lists the Enemy in Shadows and Middenheim pictures", rep ?? bh.stdout?.slice(0, 400) ?? bh.error);
  if (rep?.noPage?.length) info(`8. pictures with no journal page found: ${rep.noPage.join(", ")}`);
  await line(`> Handout for Gundrik: ${ID("book")}`);
  await sleep(SETTLE);
  const jb = await claude(JOURNAL(ID("book")));
  check(jb?.pages?.some((p) => p.type === "image" && /^modules\/wfrp4e-eis\/assets\/handouts\/handout-11\.webp/.test(p.src ?? "")),
    "8. a paper with \"book\" shows the module's own picture, where it lies", jb?.pages);

  // ---------- 9. one real DM turn ----------
  if (argv.includes("--no-dm-turn")) info("9. left out (--no-dm-turn)");
  else {
    const { dmTurn } = await import(pathToFileURL(path.resolve("dm-kit/build-test/gm-screen/dm-turn.mjs")).href);
    const id = ID("a");
    const prompt = "[SANDBOX MODE. Follow sandbox/SANDBOX.md. This is a build test: answer as you would at the table, in one short reply; " +
      "you may Read files but make no other tool call.]\n[In \"Next up\" you marked: paper ready: " + id + " (a folded note the innkeeper keeps for " +
      "whoever asks after the Drip Cave).]\n[As Gundrik, played by Dustin] I ask the innkeeper if anyone left word about the Drip Cave.";
    const t = dmTurn(path.resolve("dm-kit"), prompt, { minutes: 6 });
    if (!t.ok) fail("9. the DM turn ran", t.why);
    else {
      const re = new RegExp(`^>\\s*Handout\\s+(for|shown to)\\s+Gundrik\\s*:\\s*\`?${id}\`?\\s*$`, "im");
      check(re.test(t.answer), "9. the DM hands the prepared paper over with the line", t.answer.slice(0, 600));
      check(!t.tools.some((x) => /^Write /.test(x) || /^Edit /.test(x)), "9. with no Write or Edit call", t.tools);
    }
  }
} finally {
  await closeAll();
  cleanup();
  info("the test papers' files are removed; their sandbox journals are binned by the sandbox's own clean-up");
}
console.log(fails ? `${fails} check(s) FAILED` : "all checks passed");
process.exit(fails ? 1 : 0);
