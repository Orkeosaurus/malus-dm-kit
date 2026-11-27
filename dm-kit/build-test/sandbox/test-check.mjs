// Test sandbox, build 2 (issue #36): the PC step's test of the Sandbox check macro, in Foundry.
// Brief: project-files/briefs/test-sandbox.md ("What to build (build 2)", done when); handoff: project-files/briefs/handoff-sandbox-check.md.
//
//   node dm-kit/build-test/sandbox/test-check.mjs            the whole test: a green run, a run with one macro renamed, the campaign
//   node dm-kit/build-test/sandbox/test-check.mjs green      only the green run
//   node dm-kit/build-test/sandbox/test-check.mjs broken     only the run with "YouTube Music" renamed (and named back)
//   add --dm to send the sandbox DM its one line in the green run (it spends a DM turn)
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), nobody but GMs logged in,
// Dustin's Gamemaster window open (it does the date switch, the Do lines, the papers, the people journal and the
// whispers), the deploy done (tools/deploy.ps1: sandbox-check.js, check.json, the "Sandbox check" macro), the DM
// bridge running (Start Malus). Back up the world first. It changes only sandbox things (the check resets the sandbox
// at its start and end), moves the active scene for a while and puts it back, renames the "YouTube Music" macro for
// one run and names it back, and takes the broken run's finding out again.
// Prints one line per check (PASS / FAIL / INFO) and exits with 1 if any check failed. Self-contained: dm-kit is a link
// to the DM's folder, so this file imports nothing from tools/.

const CDP_PORT = 9333, FOUNDRY = "http://localhost:30000", BRIDGE = "http://127.0.0.1:30777";
const STEP = ["green", "broken"].includes(process.argv[2]) ? process.argv[2] : "all";
const DM = process.argv.includes("--dm");
const MUSIC = "YouTube Music", RENAMED = "YouTube Music (renamed by the Sandbox check test)";
const RUN_MS = 45 * 60 * 1000;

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
const inPage = (fn, arg = null, ms) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`, ms);
async function bridge(path, body) {
  try {
    const r = await fetch(BRIDGE + path, body === undefined ? { signal: AbortSignal.timeout(20000) }
      : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    return await r.json();
  } catch (e) { return { error: e.message }; }
}

let failed = 0;
const check = (name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`); };
const info = (name, detail) => console.log(`INFO  ${name}: ${String(detail).replace(/\n/g, "\n      ")}`);

// ---------- in the Claude login's page ----------
function setup() {
  const table = game.users.find((u) => u.active && u.isGM && !u.isSelf);
  return { ready: game.ready, gm: game.user.isGM, user: game.user.name,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name), tableGM: table?.name ?? null,
    check: !!game.macros.getName("Sandbox check"), music: !!game.macros.getName("YouTube Music"),
    renamed: !!game.macros.getName("YouTube Music (renamed by the Sandbox check test)") };
}
// the campaign as an outsider sees it: the real PCs, the campaign's date, its helper journal, its scenes, the active one
function outside() {
  const h = (s) => { let x = 0; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) | 0; return x; };
  const sb = (x) => ["sandbox", "tutorialNPC", "tutorialCopy"].some((k) => x.getFlag?.("world", k));
  const camp = game.journal.getName("DM Helper");
  const parked = camp?.getFlag("world", "dmHelperParked");
  const flags = foundry.utils.deepClone(camp?.flags?.world ?? {}); delete flags.dmHelperParked;
  return {
    date: parked ? Number(parked.t) : game.time.worldTime,
    pcs: game.actors.filter((x) => x.type === "character" && !sb(x)).map((x) => `${x.id} ${h(JSON.stringify(x.toObject().system))} ${x.items.size}`).sort(),
    helper: h(JSON.stringify(flags)) + " " + h(JSON.stringify(camp?.pages.map((p) => p.toObject()) ?? [])),
    scenes: game.scenes.filter((s) => !s.getFlag("world", "tutorial")).map((s) => `${s.id} ${s.tokens.size}/${s.walls.size}/${s.lights.size}/${s.notes.size}`).sort(),
    active: game.scenes.active?.id ?? null,
  };
}
async function runCheck(a) {
  const m = game.macros.getName("Sandbox check");
  if (!m) return "(no Sandbox check macro)";
  try { return String(await m.execute({ args: a }) ?? ""); } catch (e) { return `(Sandbox check threw: ${e.message})`; }
}
async function rename(arg) {
  const m = game.macros.getName(arg.from);
  if (!m) return `no macro "${arg.from}"`;
  await m.update({ name: arg.to });
  return game.macros.getName(arg.to) ? "renamed" : "not renamed";
}

// ---------- the steps ----------
const reds = (text) => [...String(text).matchAll(/^RED (\S+) \(/gm)].map((m) => m[1]);
const nums = (text) => [...(/each red line is a finding \(([^)]*)\)/.exec(String(text))?.[1] ?? "").matchAll(/#(\d+)/g)].map((m) => Number(m[1]));

async function green() {
  const t = await inPage(runCheck, { action: "run", dm: DM }, RUN_MS);
  info("the green run", t);
  check("the run-through is all green", /^Sandbox check: all \d+ lines green\./.test(t), reds(t).join(", "));
  const st = await bridge("/sandbox-check");
  check("its record (logs\\sandbox-check-last.json) says all green and the campaign untouched",
    st.last && st.last.red === 0 && st.last.campaign_ok === true, JSON.stringify(st.last ?? st));
  if (reds(t).length) {   // a red line in the green run is a real finding: it stays for the cloud thread
    info("the findings it wrote (left for the cloud thread)", nums(t).map((n) => `#${n}`).join(", ") || "none");
  }
}

async function broken() {
  const r = await inPage(rename, { from: MUSIC, to: RENAMED });
  check(`"${MUSIC}" renamed for one run`, r === "renamed", r);
  if (r !== "renamed") return;
  let t = "";
  try {
    t = await inPage(runCheck, { action: "run" }, RUN_MS);
  } finally {
    const back = await inPage(rename, { from: RENAMED, to: MUSIC });
    check(`"${MUSIC}" named back`, back === "renamed", back);
  }
  info("the run with the macro renamed", t);
  const red = reds(t);
  check("it goes red on that line only (yt-status)", red.length === 1 && red[0] === "yt-status", red.join(", ") || "no red line");
  check("the campaign comparison still passes", !red.includes("campaign"));
  // the findings come in the order of the red lines: only the broken-on-purpose line's is taken out, any other stays
  const n = nums(t), x = n[red.indexOf("yt-status")];
  check("each red line was written as a finding", n.length === red.length && x !== undefined, `${red.join(", ")}: ${n.map((k) => `#${k}`).join(", ")}`);
  if (x !== undefined) {
    const c = await bridge("/sandbox-check", { op: "finding-clear", n: x });
    check(`finding #${x} (the broken-on-purpose line) taken out again`, c.removed === true, JSON.stringify(c));
  }
  const others = n.filter((k) => k !== x);
  if (others.length) info("the other findings it wrote (left for the cloud thread)", others.map((k) => `#${k}`).join(", "));
}

page = await findGamePage();
if (!page) { console.log("FAIL  the hidden Claude login is not in the world (start Foundry with Start Malus, or node dm-kit/panel/claude-login.mjs)"); process.exit(1); }
const s = await inPage(setup);
if (!s?.ready || !s.gm) { console.log(`FAIL  the Claude login is not a ready GM (${JSON.stringify(s)})`); process.exit(1); }
if (s.players.length) { console.log(`FAIL  players are logged in (${s.players.join(", ")}): the check runs only with nobody playing`); process.exit(1); }
if (!s.check) { console.log("FAIL  no \"Sandbox check\" macro: run tools/deploy.ps1 first"); process.exit(1); }
if (s.renamed && !s.music) {        // an earlier test stopped before it named the macro back
  check(`"${MUSIC}" named back after an earlier test`, (await inPage(rename, { from: RENAMED, to: MUSIC })) === "renamed");
}
info("logins", `the check runs as ${s.user}; the table's Gamemaster window: ${s.tableGM ?? "NOT OPEN (the date switch, Do lines, papers and whispers need it)"}`);
const status = await bridge("/sandbox-check");
check("the bridge answers GET /sandbox-check", "campaign_player_seconds" in status, JSON.stringify(status));
info("the campaign DM's last player line", status.campaign_player_seconds == null ? "none" : `${Math.round(status.campaign_player_seconds / 60)} min ago`);
const list = await inPage(runCheck, { action: "list" });
check("the macro lists its lines", /^Sandbox check: \d+ tool lines and \d+ bridge endpoints/.test(list), list.split("\n")[0]);

const before = await inPage(outside);
if (STEP !== "broken") await green();
if (STEP !== "green") await broken();
const after = await inPage(outside);
for (const k of Object.keys(before)) check(`the campaign from outside: ${k} the same before and after`, JSON.stringify(before[k]) === JSON.stringify(after[k]),
  JSON.stringify(before[k]) === JSON.stringify(after[k]) ? "" : `${JSON.stringify(before[k]).slice(0, 200)} -> ${JSON.stringify(after[k]).slice(0, 200)}`);
const page2 = await fetch(`${BRIDGE}/sandbox-check-page`).then((r) => r.text()).catch((e) => e.message);
check("the green and red page is served", /<title>Sandbox check<\/title>/.test(page2));
console.log(failed ? `${failed} check(s) FAILED` : "All checks passed");
process.exit(failed ? 1 : 0);
