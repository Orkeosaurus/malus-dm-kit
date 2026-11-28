// Token placement Build 2 (issue #2, 2026-11-27): the real test in Foundry, for the PC step.
// Brief: project-files/briefs/token-placement.md ("Build 2": the other ready maps marked; the one-time check {all: true}
// report for Dustin, R2-5). Build 1's checks are test-placement.mjs beside this file.
//
//   node dm-kit/build-test/token-placement/test-build2.mjs             every check (the test scenes are kept for a look)
//   node dm-kit/build-test/token-placement/test-build2.mjs --cleanup   bins the test scenes (after Dustin's OK)
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), nobody but GMs logged in,
// the push deployed (tools/deploy.ps1: scene-maker.js, placement.js, map-catalogue.json, sandbox.js). Run it from the
// clone's top folder: before it changes anything it backs the world up with tools/world-cli/pc.mjs backupWorld.
// 1. It builds the sandbox fresh (Sandbox setup build), so the hub "The Old Toll Inn" is made again from seven-rays-inn
//    with the pack's walls where the pack has them (the old 64, 4 px shift is gone) and its people placed again.
// 2. It opens eight newly marked maps in the sandbox as "zz Marks ..." scenes (a floor and a night picture among them,
//    each with its own marks), casts people by role and reads where they stand.
// 3. It runs check {all: true} over the sandbox and over the campaign. Nothing is moved. The campaign's answer is
//    printed as counts only, with no token's name (the report for Dustin: book scenes, no spoilers).
// It never changes a campaign scene or a real PC. Prints PASS / FAIL / INFO; exits 1 on a FAIL.
// Second run (2026-11-28): the first PC step found the keep's two horses across its painted walls (the pack scene has no
// walls). The keep and the barge's deckhouse now have their painted walls marked (solids with wall: true), and a token
// bigger than a square stands with its body in its area. Run it all again: step 1's sandbox build deletes the old
// sandbox scenes, the zz Marks ones too (they are sandbox scenes), and step 2 makes them again.

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const CDP_PORT = 9333, FOUNDRY = "http://localhost:30000";
const CLEANUP_ONLY = process.argv.includes("--cleanup");
const CAT = JSON.parse(fs.readFileSync(path.join(process.cwd(), "dm-kit", "foundry", "map-catalogue.json"), "utf8"));

// each newly marked map: how it is opened, who is cast, and the words where must give each of them
const MAPS = [
  { place: "zz Marks timber inn", map: "timber-inn", time: "day", rooms: /the taproom/, cast: [
    { label: "zz Barkeep", role: "barkeep", want: /behind the bar/ },
    { label: "zz Cook", role: "cook", want: /kitchen/ },
    { label: "zz Patron", role: "patron", count: 4, want: /(bar stools|tables), the taproom/, timed: true },
    { label: "zz Sleeper", role: "sleeper", want: /\bbed\b/ }] },
  { place: "zz Marks coaching inn upper", map: "coaching-inn", floor: "upper", time: "day", rooms: /the lord's room/, cast: [
    { label: "zz Lodger", role: "sleeper", count: 2, want: /\bbed\b/ }] },
  { place: "zz Marks barge at night", map: "river-barge", time: "night", rooms: /the foredeck/, cast: [
    { label: "zz Watcher", role: "lookout", want: /foredeck/ },
    { label: "zz Bargee", role: "patron", count: 2, want: /deck/ }] },
  { place: "zz Marks shop", map: "shop", time: "day", rooms: /the shop/, cast: [
    { label: "zz Shopkeeper", role: "merchant", want: /behind the counter/ },
    { label: "zz Captive", role: "prisoner", want: /cell/ }] },
  { place: "zz Marks monastery", map: "old-monastery", time: "day", rooms: /chapel/, cast: [
    { label: "zz Priest", role: "priest", want: /altar/ },
    { label: "zz Monk", role: "sleeper", want: /\bbed\b/ }] },
  { place: "zz Marks keep", map: "keep", time: "day", rooms: /the pen/, cast: [
    { name: "Horse", label: "zz Horse", role: "horse", count: 2, want: /pen|stable/ },
    { label: "zz Gate guard", role: "guard", want: /./ }] },
  { place: "zz Marks forest forge", map: "forest-forge", time: "day", rooms: /the smithy/, cast: [
    { label: "zz Smith", role: "smith", want: /forge|smithy/ }] },
  { place: "zz Marks river bend", map: "river-bend", time: "day", rooms: /the beach/, cast: [
    { label: "zz Scout", role: "lookout", want: /headland/ }] }
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function findGamePage() {
  let pages;
  try { pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return null; }
  return pages.find((p) => p.type === "page" && p.url.startsWith(`${FOUNDRY}/game`)) ?? null;
}
function cdp(page, method, params, timeoutMs = 900000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("CDP timeout")); }, timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id !== 1) return;
      clearTimeout(t); ws.close();
      if (m.result?.exceptionDetails) reject(new Error(m.result.exceptionDetails.exception?.description ?? "page error"));
      else resolve(m.result);
    };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}
const evaluate = async (page, expression) => (await cdp(page, "Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
let page;
const inPage = (fn, arg = null) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`);

let failed = 0;
const check = (name, pass, detail = "") => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${String(detail).replace(/\n/g, " | ")})` : ""}`); };
const info = (name, detail) => console.log(`INFO  ${name}: ${String(detail).replace(/\n/g, "\n      ")}`);

// ---------- in the Claude login's page ----------
async function setup() {
  const run = async (name, a) => {
    const m = game.macros.getName(name);
    if (!m) return `(no macro "${name}")`;
    try { return String(await m.execute({ args: a }) ?? ""); } catch (e) { return `(${name} threw: ${e.message})`; }
  };
  const get = async (u) => { try { const r = await fetch(`${u}?t=${Date.now()}`, { cache: "no-store" }); return r.ok ? await r.text() : ""; } catch { return ""; } };
  window.__pt2 = {
    run,
    SM: (a) => run("Scene Maker", { space: "sandbox", ...a }),
    SS: (a) => run("Sandbox setup", a),
    byName: (n) => game.scenes.find((s) => s.name === n && !s.getFlag("world", "buildBin")) ?? null,
    timed: async (f) => { const t0 = performance.now(); const r = await f(); return { r, ms: Math.round(performance.now() - t0) }; }
  };
  const w = `worlds/${game.world.id}/dm-helper`;
  const [sm, pl, cat, sb, st] = await Promise.all([get(`${w}/scene-maker.js`), get(`${w}/placement.js`), get(`${w}/map-catalogue.json`), get(`${w}/sandbox.js`), get(`${w}/sandbox/start.json`)]);
  let maps = [];
  try { maps = JSON.parse(cat).maps.filter((m) => m.kind === "battle"); } catch (e) {}
  return { ready: game.ready, gm: game.user.isGM, user: game.user.name, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    deployed: { sceneMaker: sm.includes("function floorView"), placement: pl.includes("shortWords") && pl.includes("function standsIn"),
      sandbox: sb.includes("token placement (2026-11-26"), start: st.includes("the old 64, 4 px shift was taken out"),
      catalogue: maps.length > 0 && maps.every((m) => m.marks),
      paintedWalls: ["keep", "river-barge"].every((id) => maps.find((m) => m.id === id)?.marks?.solid?.some((s) => s.wall)) },
    marked: `${maps.filter((m) => m.marks).length} of ${maps.length} ready battle maps marked` };
}

// the sandbox built fresh: the hub from seven-rays-inn, its walls compared with the pack scene's
async function hubTest() {
  const P = window.__pt2, out = {};
  const raw = String(await P.SS({ action: "build" }) ?? "");
  // a refusal (another build's test pieces in the sandbox, a player on) changes nothing: passed on as it came
  if (/^(STOPPED|Refused)/.test(raw)) return { build: raw, error: "the sandbox build refused, nothing changed" };
  out.build = raw.split("\n").filter((l) => /^Hub|Placed|Locked|Notice board|WARNING|STOPPED|Hub people/.test(l)).join("\n");
  const hub = game.scenes.find((s) => s.getFlag("world", "tutorial") && s.getFlag("world", "sandboxFixed") === "hub") ?? game.scenes.find((s) => s.getFlag("world", "tutorial") && s.name === "The Old Toll Inn");
  if (!hub) return { ...out, error: "no hub after the build" };
  out.hub = hub.name;
  const src = hub.getFlag("world", "sceneMaker")?.source;
  const pack = src ? await fromUuid(src).catch(() => null) : null;
  if (pack) {
    const key = (c) => c.map(Math.round).join(",");
    const mine = new Set(hub.walls.map((w) => key(w.c)));
    const theirs = pack.walls.map((w) => key(w.c));
    out.walls = { pack: theirs.length, hub: hub.walls.size, same: theirs.filter((k) => mine.has(k)).length };
  } else out.walls = { error: `no pack scene for the hub's source ${src}` };
  const w = await P.timed(() => P.SM({ action: "where", place: hub.name })); out.where = w.r;
  const c = await P.timed(() => P.SM({ action: "check", place: hub.name })); out.check = c.r; out.checkMs = c.ms;
  return out;
}

// one newly marked map: opened, flagged as a test scene, its people cast by role, then where and check
async function mapTest(m) {
  const P = window.__pt2, out = { place: m.place };
  let s = P.byName(m.place);
  if (!s) {
    out.open = await P.SM({ action: "open", place: m.place, map: m.map, ...(m.floor ? { floor: m.floor } : {}), time: m.time, season: "spring", go: false, card: false, mood: null });
    s = P.byName(m.place);
  }
  if (!s) return { ...out, error: `not made: ${String(out.open).slice(0, 300)}` };
  await s.update({ "flags.world.placementTest": true, navigation: false });
  const f = s.getFlag("world", "sceneMaker") ?? {};
  out.flag = { map: f.map, floor: f.floor ?? null, source: f.source ?? null };
  out.cast = []; out.ms = {};
  for (const c of m.cast) {
    const who = [{ name: c.name ?? "Human", label: c.label, role: c.role, ...(c.count ? { count: c.count } : {}), hidden: false, side: "neutral" }];
    const r = await P.timed(() => P.SM({ action: "cast", place: m.place, who }));
    out.cast.push(r.r); out.ms[c.label] = r.ms;
  }
  out.where = await P.SM({ action: "where", place: m.place });
  out.check = await P.SM({ action: "check", place: m.place });
  return out;
}

// check {all: true} in both spaces; the campaign's answer comes back as counts, with no token's name
async function checkAll() {
  const P = window.__pt2, out = {};
  const t0 = performance.now();
  out.sandbox = await P.run("Scene Maker", { space: "sandbox", action: "check", all: true });
  const raw = await P.run("Scene Maker", { space: "campaign", action: "check", all: true });
  out.ms = Math.round(performance.now() - t0);
  const names = game.scenes.filter((s) => !s.getFlag("world", "tutorial") && s.tokens.size).map((s) => s.name).sort((a, b) => b.length - a.length);
  const kind = (r) => /^half off the map/.test(r) ? "half off the map" : /^off the map/.test(r) ? "off the map" : /^on a wall/.test(r) ? "on a wall"
    : /^in a (closed |locked )?doorway/.test(r) ? "in a doorway" : /^on furniture/.test(r) ? "on furniture" : /^walled in/.test(r) ? "walled in"
    : /^across a wall/.test(r) ? "a prop across a wall" : /^under /.test(r) ? "a prop under a token" : /^on /.test(r) ? "on another token" : "other";
  out.campaign = [];
  const lines = raw.split("\n");
  out.head = lines[0];
  for (const line of lines.slice(1)) {
    const name = names.find((n) => line.startsWith(`${n}: `));
    if (!name) { out.campaign.push({ scene: "(a line not read)", tokens: 0, wrong: 0, counts: {}, notMarked: false }); continue; }
    const sc = game.scenes.find((s) => s.name === name && !s.getFlag("world", "tutorial"));
    let rest = line.slice(name.length + 2);
    const notMarked = / \(not marked\)$/.test(rest);
    rest = rest.replace(/ \(not marked\)$/, "");
    const row = { scene: name, tokens: sc?.tokens.size ?? 0, wrong: 0, pcs: 0, counts: {}, notMarked, notChecked: /^not checked/.test(rest) };
    if (rest !== "clean" && !row.notChecked) {
      for (const f of rest.split("; ")) {
        const i = f.indexOf(": "); if (i < 0) continue;
        row.wrong++;
        if (/\(a player's token\)$/.test(f.slice(0, i))) row.pcs++;
        const why = f.slice(i + 2), j = why.lastIndexOf(" (");
        for (const r of (j > 0 ? why.slice(0, j) : why).split(", ")) row.counts[kind(r)] = (row.counts[kind(r)] ?? 0) + 1;
      }
    }
    out.campaign.push(row);
  }
  return out;
}

async function cleanup({ by }) {
  const out = [], BIN = "Build bin", at = new Date().toISOString().slice(0, 10);
  const folder = async (type) => game.folders.find((f) => f.type === type && f.name === BIN) ?? await Folder.create({ name: BIN, type });
  for (const s of game.scenes.filter((x) => x.getFlag("world", "placementTest") && !x.getFlag("world", "buildBin"))) {
    if (s.active) { out.push(`"${s.name}" is the active scene: activate another and run --cleanup again`); continue; }
    const own = s.tokens.map((t) => t.id);
    if (own.length) await s.deleteEmbeddedDocuments("Token", own);
    await s.update({ name: `(bin) ${s.name}`, folder: (await folder("Scene")).id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by, at } });
    out.push(`binned scene "${s.name}"${own.length ? ` (its ${own.length} test token(s) taken off first)` : ""}`);
  }
  return out.length ? out : ["no test scenes left"];
}

// ---------- the run ----------
page = await findGamePage();
if (!page) { console.log("FAIL  the hidden Claude login is not in the world (Edge on port 9333)"); process.exit(1); }
const env = await inPage(setup);
check("the Claude login is a GM in the world", env.ready && env.gm, JSON.stringify(env));
if (env.players?.length) { console.log(`FAIL  players are logged in (${env.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
check("deployed: scene-maker.js reads floors, placement.js, sandbox.js, start.json's doors, every ready battle map marked",
  Object.values(env.deployed).every(Boolean), `${JSON.stringify(env.deployed)}; ${env.marked}`);
if (!Object.values(env.deployed).every(Boolean)) process.exit(1);

try {
  const pcm = path.join(process.cwd(), "tools", "world-cli", "pc.mjs");
  if (!fs.existsSync(pcm)) throw new Error("run this from the clone's top folder (tools/world-cli/pc.mjs not found)");
  const bk = (await import(pathToFileURL(pcm).href)).backupWorld();
  check("world backed up before the test changes anything", !!bk?.path, `${bk?.path} (${bk?.files} files)`);
} catch (e) { console.log(`FAIL  world backup: ${e.message}`); process.exit(1); }

if (CLEANUP_ONLY) {
  info("clean-up", (await inPage(cleanup, { by: "token placement Build 2 test" })).join("\n"));
  process.exit(failed ? 1 : 0);
}

// 1. the sandbox, built fresh. First: the build deletes every sandbox scene, the test ones too
const Hb = await inPage(hubTest);
if (Hb.error) check("sandbox build", false, `${Hb.error}: ${Hb.build}`);
else {
  info("sandbox build", Hb.build);
  check("hub: every wall where the pack scene has it (no shift)", !Hb.walls.error && Hb.walls.pack > 0 && Hb.walls.same === Hb.walls.pack, JSON.stringify(Hb.walls));
  check("hub: the store room door and its back door found and locked", /Locked: "store room door"/.test(Hb.build) && /Locked: "store room back door"/.test(Hb.build) && !/WARNING[^\n]*door/.test(Hb.build),
    Hb.build.split("\n").filter((l) => /Locked|door/.test(l)).join(" | "));
  const hw = (name) => (Hb.where.match(new RegExp(`${name}[^:]*: ([^\\[]*)\\[`)) ?? [])[1] ?? "";
  check("hub: Marta behind the bar", /behind the bar/.test(hw("Marta Holz")) || /Marta[^\n]*behind the bar/.test(Hb.build), hw("Marta Holz"));
  check("hub: both horses in the pen", (Hb.build.match(/Horse[^.;]*pen/g) ?? []).length >= 2 || (Hb.where.match(/Horse[^:]*: [^\[]*pen/g) ?? []).length >= 2, Hb.build);
  check("hub: the notice board flat on a wall", /flat on the wall/.test(Hb.build), Hb.build.split("\n").find((l) => /Notice board/.test(l)));
  check("hub: check is clean", /nothing in a wrong place/.test(Hb.check), Hb.check);
  check("hub: check under two seconds", Hb.checkMs < 2000, `${Hb.checkMs} ms`);
  info("where on the hub", Hb.where);
}

// 2. the newly marked maps
const made = [];
for (const m of MAPS) {
  const r = await inPage(mapTest, m);
  const tag = `${m.map}${m.floor ? ` (${m.floor} floor)` : m.time === "night" ? " (night picture)" : ""}`;
  if (r.error) { check(`${tag}: opened`, false, r.error); continue; }
  made.push(m.place);
  if (m.floor) check(`${tag}: the scene keeps its floor, so its own marks are read`, r.flag.floor === m.floor, JSON.stringify(r.flag));
  if (m.time === "night") {
    const night = CAT.maps.find((x) => x.id === m.map)?.variants?.time?.night;
    check(`${tag}: opened on the night picture`, !!night?.id && String(r.flag.source ?? "").endsWith(night.id), `${r.flag.source} (the catalogue's night picture: ${night?.id})`);
  }
  check(`${tag}: where reads the marks (rooms and areas named, not "not marked")`, m.rooms.test(r.where) && !/not marked/.test(r.where), r.where.split("\n").filter((l) => /^(Rooms|Areas)|not marked/.test(l)).join(" | "));
  for (const c of m.cast) {
    const n = c.count ?? 1, labels = n > 1 ? Array.from({ length: n }, (_, i) => `${c.label} ${i + 1}`) : [c.label];
    // "zz Patron 1 (stranger; no card): at the tables, the taproom [12, 30]": the label, its looks and sight words, then where
    const words = labels.map((l) => (r.where.match(new RegExp(`${l}(?: \\([^)]*\\))*: ([^\\[;]*)\\[`)) ?? [])[1]?.trim() ?? "(not found)");
    check(`${tag}: ${c.role} ${n > 1 ? `x${n} ` : ""}placed right`, words.every((w) => w !== "(not found)" && c.want.test(w)), words.join(" / "));
    if (c.timed) check(`${tag}: a cast of ${n} stays under a second`, r.ms[c.label] < 1000, `${r.ms[c.label]} ms`);
  }
  check(`${tag}: check is clean after the casts`, /nothing in a wrong place/.test(r.check), r.check);
  info(`${tag}: cast`, r.cast.join("\n"));
}

// 3. check {all: true}: nothing moved; the campaign's answer as counts only
const A = await inPage(checkAll);
info("check {all: true} in the sandbox", A.sandbox);
check("check {all: true} answers in both spaces and moves nothing", /^Every sandbox scene with tokens \(nothing moved\)/.test(A.sandbox) && /^Every campaign scene with tokens \(nothing moved\)/.test(A.head),
  `${A.head}; ${A.ms} ms`);
check("every campaign line read (the report below names no token)", !A.campaign.some((x) => x.scene === "(a line not read)"), `${A.campaign.length} scenes`);
console.log("INFO  check {all: true} in the campaign, for Dustin (counts only, no token named):");
for (const x of A.campaign) {
  const what = x.notChecked ? "not checked" : x.wrong ? `${x.wrong} in a wrong place (${Object.entries(x.counts).map(([k, v]) => `${v} ${k}`).join(", ")})${x.pcs ? `, ${x.pcs} of them player tokens` : ""}` : "clean";
  console.log(`      ${x.scene}: ${x.tokens} token(s), ${what}${x.notMarked ? "; not marked" : ""}`);
}

const look = ["The Old Toll Inn", ...made.slice(0, 3), made.find((n) => /keep/.test(n))].filter(Boolean);
console.log(`INFO  now look at the pictures: ${look.map((n) => `node tools/world-change.mjs picture "${n}"`).join("  and  ")}` +
  "  (nobody on a wall or furniture; Marta behind the bar and both hub horses inside the pen wall; on the timber inn the barkeep behind the bar and the patrons at the stools and tables)");
console.log("INFO  the test scenes stay for that look; after Dustin's OK: node dm-kit/build-test/token-placement/test-build2.mjs --cleanup");
process.exit(failed ? 1 : 0);
