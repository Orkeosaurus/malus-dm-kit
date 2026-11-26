// The sandbox's orc camp (2026-11-26, thread "Add an orc encampment test map"; Dustin: "try an orc encampment"): the
// real test in Foundry, for the PC step. A second sandbox map for fights, sneaking, token placement and NPC movement.
//
//   node dm-kit/build-test/sandbox/test-camp.mjs           add the camp to the sandbox (Sandbox setup add), then check it
//   node dm-kit/build-test/sandbox/test-camp.mjs check     check only (the camp is already there)
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), nobody but GMs logged in,
// the deploy done (tools/deploy.ps1: sandbox.js, start.json). Back up the world first. It changes only sandbox things:
// it makes the sandbox scene "The Tusk Camp" with its people, walks one orc and rebuilds the camp to its start (the
// Scene Maker's rebuild of that map alone). It never activates or views a scene. Prints one line per check
// (PASS / FAIL / INFO) and exits with 1 if any check failed. Self-contained: dm-kit is a link to the DM's folder, so
// this file imports nothing from tools/.

const CDP_PORT = 9333, FOUNDRY = "http://localhost:30000";
const STEP = process.argv[2] ?? "add";
const CAMP = { key: "camp", name: "The Tusk Camp", orcs: 4, goblins: 2 };   // orcs: Orc x3 + Black Orc; goblins: Forest Goblin x2 (Tribes & Tribulations)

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

page = await findGamePage();
if (!page) { console.log("FAIL  the hidden Claude login is not in the world (start Foundry with Start Malus, or node dm-kit/panel/claude-login.mjs)"); process.exit(1); }
const s = await inPage(() => ({ ready: game.ready, gm: game.user.isGM, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
  sandbox: !!game.journal.getName("DM Helper (Sandbox)"), active: game.scenes.active?.name ?? null }));
if (!s?.ready || !s.gm) { console.log(`FAIL  the Claude login is not a ready GM (${JSON.stringify(s)})`); process.exit(1); }
check("nobody but GMs is logged in", !s.players.length, s.players.join(", "));
check("the sandbox exists", s.sandbox);
if (failed) process.exit(1);

const run = (args) => inPage(async (a) => {
  const m = game.macros.getName(a.macro);
  if (!m) return `(no macro "${a.macro}")`;
  try { return String(await m.execute({ args: a.args }) ?? ""); } catch (e) { return `(${a.macro} threw: ${e.message})`; }
}, args);
const SB = (args) => run({ macro: "Sandbox setup", args });
const SM = (args) => run({ macro: "Scene Maker", args: { space: "sandbox", ...args } });

// ---- 1. add the camp ----
if (STEP === "add") {
  const t0 = Date.now();
  const r = await SB({ action: "add", key: CAMP.key });
  info("Sandbox setup add", `${r}\n(${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  check("add made the camp, or it was there already", /^Added the fixed map|already has/m.test(r) && !/STOPPED|WARNING/.test(r), r.split("\n").find((l) => /STOPPED|WARNING/.test(l)) ?? "");
}

// ---- 2. the camp as it is now ----
const look = () => inPage((c) => {
  const sc = game.scenes.find((x) => x.getFlag("world", "tutorial") && x.getFlag("world", "sandboxFixed") === c.key);
  if (!sc) return null;
  const toks = sc.tokens.map((t) => ({ id: t.id, name: t.name, x: t.x, y: t.y, hidden: t.hidden, actorSandbox: !!t.actor?.getFlag("world", "sandbox"),
    source: t.actor?.getFlag("world", "sceneMaker")?.source ?? null, state: t.flags?.world?.malusState?.doing ?? null }));
  return { id: sc.id, name: sc.name, folder: sc.folder?.name ?? null, active: sc.active, start: !!sc.getFlag("world", "sandboxStart"),
    made: !!sc.getFlag("world", "sceneMaker")?.make, bg: sc.background?.src ?? null, w: sc.width, h: sc.height, walls: sc.walls.size,
    doors: sc.walls.filter((w) => w.door).length, lights: sc.lights.size, tiles: sc.tiles.size, tokens: toks };
}, CAMP);
const camp = await look();
check(`the sandbox has the fixed map "${CAMP.name}"`, !!camp && camp.name === CAMP.name, camp ? camp.name : "none");
if (!camp) { console.log(`\n${failed} check(s) FAILED`); process.exit(1); }
info("the camp", `${camp.w} x ${camp.h} px, ${camp.walls} walls (${camp.doors} doors), ${camp.lights} lights, ${camp.tiles} tiles; picture ${camp.bg}`);
check("it is in the scene folder Sandbox, made by the Scene Maker, not active", camp.folder === "Sandbox" && camp.made && !camp.active, `folder ${camp.folder}, made ${camp.made}, active ${camp.active}`);
check("its start is saved for reset", camp.start);
const starts = await inPage(async (id) => (await fetch(`worlds/${game.world.id}/scene-starts/${id}.json?t=${Date.now()}`, { cache: "no-store" })).ok, camp.id);
check("its rebuild start is kept (scene-starts)", starts);
const orcs = camp.tokens.filter((t) => /^(Black )?Orc\b/.test(t.name)), gobs = camp.tokens.filter((t) => /^(Forest )?Goblin\b/.test(t.name));
info("people", camp.tokens.map((t) => `${t.name}${t.hidden ? " (hidden)" : ""}${t.state ? `: ${t.state}` : ""}`).join("; ") || "none");
check(`${CAMP.orcs} orcs (one a Black Orc) and ${CAMP.goblins} goblins, nobody else`, orcs.length === CAMP.orcs && gobs.length === CAMP.goblins && camp.tokens.length === CAMP.orcs + CAMP.goblins,
  `${orcs.length} orcs, ${gobs.length} goblins, ${camp.tokens.length} tokens`);
check("all of them hidden", camp.tokens.every((t) => t.hidden));
check("all of them the sandbox's own actors, from Tribes & Tribulations", camp.tokens.every((t) => t.actorSandbox && /wfrp4e-tribes/.test(t.source ?? "")),
  camp.tokens.filter((t) => !t.actorSandbox || !/wfrp4e-tribes/.test(t.source ?? "")).map((t) => `${t.name}: ${t.source}`).join("; "));
const chk = await SM({ action: "check", place: CAMP.name });
check("nobody stands on a wall, furniture or another token (Scene Maker check)", /nothing in a wrong place/.test(chk), chk);
const where = await SM({ action: "where", place: CAMP.name });
info("where", where);

// ---- 3. an orc walks, and a rebuild puts the camp back as it started ----
const walker = orcs.find((t) => /^Orc\b/.test(t.name)) ?? orcs[0];
if (walker) {
  const mv = await SM({ action: "move", place: CAMP.name, who: walker.id, to: "the trampled track" });
  info(`move ${walker.name} to the way in`, mv);
  const moved = (await look()).tokens.find((t) => t.id === walker.id);
  check(`${walker.name} walked to the way in`, !!moved && Math.hypot(moved.x - walker.x, moved.y - walker.y) > 200, moved ? `${Math.round(Math.hypot(moved.x - walker.x, moved.y - walker.y))} px` : "token gone");
  const rb = await SM({ action: "rebuild", scene: CAMP.name });
  info("rebuild", rb);
  const back = await look();
  const again = back.tokens.find((t) => t.name === walker.name);
  check("rebuild: the camp's people are back where they started, hidden", back.tokens.length === camp.tokens.length && back.tokens.every((t) => t.hidden) &&
    !!again && Math.hypot(again.x - walker.x, again.y - walker.y) < 5, again ? `${walker.name} ${Math.round(Math.hypot(again.x - walker.x, again.y - walker.y))} px from its start; ${back.tokens.length} tokens` : `no ${walker.name}`);
}

const after = await inPage(() => game.scenes.active?.name ?? null);
check("the active scene did not change", after === s.active, `${s.active} -> ${after}`);
console.log(failed ? `\n${failed} check(s) FAILED` : "\nall checks passed");
process.exit(failed ? 1 : 0);
