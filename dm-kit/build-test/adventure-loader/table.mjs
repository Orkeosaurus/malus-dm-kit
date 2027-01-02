// Adventure loader Build 1, the table half (issue #55): the PC step's check of the DM's side of a loaded adventure.
// Brief: project-files/briefs/adventure-loader.md, "How to check it worked", PC checks 4 and 5.
//
//   node dm-kit/build-test/adventure-loader/table.mjs <pack slug>
//
// On the hidden Claude login in the campaign space, with nobody playing and the bridge up (Start Malus):
//   1. reads the DM Helper journal's adventure state and offstage clocks, and counts the world's actors, scenes, items
//      and journals;
//   2. runs the DM Helper's adventure list, start, scene, status (on the pack's first prepared map), offstage list and
//      finish, and checks each answer: the pack's clocks are added hidden and tagged, finish stops them;
//   3. puts the journal's two flags back exactly as they were and tells the bridge (adventure list), then checks the
//      world's counts and the two flags equal what they were before start;
//   4. asks the bridge (GET /adventures?scene=) what the DM's next prompt would carry on each prepared map of the pack,
//      using nothing up: that map's scene notes under the DM-only header; and that the sandbox has no packs.
// Build 3 (long books by part) adds: adventure part on the started pack's first part (no clock twice), and Check
// Malus's own adventures check, run with the PC's Python on the real files while the pack is started and again after
// it is put back (a long book in its last part loaded is yellow; anything else is a plain line, or none).
// It refuses when the pack is already started for real (a real start is the DM's, at the table). Changes nothing it
// does not put back. GENERIC: it knows no adventure.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
if (!existsSync(path.join(ROOT, "tools", "world-change.mjs"))) {
  console.log("STOPPED    run this from the clone's top folder (C:\\Users\\daldr\\repos\\malus-dm-kit)");
  process.exit(2);
}
const imp = (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);
const pc = await imp("tools/world-cli/pc.mjs");
const { findGamePage, evaluate } = await imp("tools/claude-login.mjs");
const P = await imp("tools/adventure/pack.mjs");

const BRIDGE = "http://127.0.0.1:30777";
const HEADER = "[Scene notes from a loaded adventure";
const fold = (s) => P.fold(s).replace(/[^a-z0-9]+/g, " ").trim();   // as the bridge compares a map with a place (adventures.py)
const slug = process.argv[2];
const say = (s) => console.log(s);
const stop = (m) => { say(`STOPPED    ${m}`); process.exit(1); };
if (!slug || slug.startsWith("--")) stop("name a pack: node dm-kit/build-test/adventure-loader/table.mjs <pack slug>");
const dir = path.join(ROOT, "dm-kit", "adventures", slug);
const pack = P.tryJson(path.join(dir, "pack.json"));
// the pack's maps: those a load prepared, and a module's own scenes used as they are (adventure loader Build 2)
const prepare = [...(P.tryJson(path.join(dir, "prepare-maps.json")) ?? []),
  ...(P.tryJson(path.join(dir, "maps.json")) ?? []).filter((m) => m.choice === "book scene").map((m) => ({ scene: m.scene, place: m.place }))];
const clocks = P.tryJson(path.join(dir, "clocks.json")) ?? [];
if (!pack) stop(`no pack at ${dir}`);

const g = pc.gameState();
if (g !== "off") stop(`game check says "${g}": this runs while nobody plays`);
const bridge = async (q) => { const r = await fetch(BRIDGE + q); if (!r.ok) throw new Error(`bridge ${r.status}`); return r.json(); };
try { await bridge("/adventures?mode=campaign"); } catch (e) { stop(`the bridge is not up (${e.message}): Start Malus first`); }
const { page, why } = await findGamePage();
if (!page) stop(`the hidden Claude login is not up (${why})`);
const helper = (args) => evaluate(page, `(async () => String(await game.macros.getName("DM Helper").execute({ args: ${JSON.stringify({ space: "campaign", ...args })} })))()`, 120000);
const snap = () => evaluate(page, `(() => { const j = game.journal.getName("DM Helper");
  return JSON.stringify({ adv: j?.flags?.world?.dmHelperAdventures ?? null, clocks: j?.flags?.world?.dmHelperClocks ?? null,
    counts: { actors: game.actors.size, scenes: game.scenes.size, items: game.items.size, journals: game.journal.size,
      tokens: game.scenes.contents.reduce((s, x) => s + x.tokens.size, 0) } }); })()`, 30000).then(JSON.parse);

// Check Malus's adventures line (dm-kit/panel/check_malus.py check_adventures), with the Python Start Malus uses.
const PY = P.tryJson(path.join(ROOT, "dm-kit", "panel", "check-config.json"))?.python ?? "python";
const malusLine = () => JSON.parse(execFileSync(existsSync(PY) ? PY : "python", ["-c",
  "import json, sys; sys.path.insert(0, 'dm-kit/panel'); import check_malus as cm; print(json.dumps(cm.check_adventures(cm.load_config(), {})))"],
  { cwd: ROOT, encoding: "utf8", timeout: 60000 }).trim() || "null");
const loadedNos = P.loadedParts(pack);
if (!loadedNos.length) stop(`${pack.title} has no part loaded: there is nothing to start`);
const firstNo = loadedNos[0];
const lastLoadedFirst = firstNo === Math.max(...loadedNos) && (pack.parts ?? []).some((x) => !x.loaded && x.n > firstNo);

// what the start adds: the clocks of no part and of the first part (a later part's come with "adventure part")
const firstClocks = clocks.filter((c) => !Number.isInteger(c.part) || c.part === firstNo);

let fails = 0;
const check = (ok, label, detail = "") => { say(`${ok ? "PASS" : "FAIL"}       ${label}${!ok && detail ? `\n           ${String(detail).split("\n").slice(0, 6).join("\n           ")}` : ""}`); if (!ok) fails++; };

const before = await snap();
if (before.adv?.[slug]?.state === "started") stop(`${pack.title} is started for real (${before.adv[slug].startedOn}): this check would undo the DM's start`);
say(`checking the table side of ${pack.title} (${slug}); the DM Helper journal is put back as it was at the end`);

let restored = false;
try {
  const list = await helper({ action: "adventure", op: "list" });
  check(new RegExp(`${slug} "`).test(list) && /waiting|finished/.test(list), "adventure list names the pack, not started", list);
  const start = await helper({ action: "adventure", op: "start", slug });
  check(/^Started "/.test(start), "adventure start", start);
  check(firstClocks.length === 0 || /hidden from every player/.test(start), `its ${firstClocks.length} clock(s) added hidden`, start);
  const mid = await snap();
  const mine = (mid.clocks ?? []).filter((c) => c.adventure === slug);
  check(mine.length === firstClocks.length && mine.every((c) => !c.finished), `${mine.length} of ${firstClocks.length} clock(s) tagged ${slug} and running`);
  const part = await helper({ action: "adventure", op: "part", slug, n: firstNo });
  check(new RegExp(`is at part ${firstNo} of ${(pack.parts ?? []).length}`).test(part) && !/clocks added/.test(part), `adventure part ${firstNo} again adds no clock`, part);
  check(lastLoadedFirst === /last part loaded/.test(part), lastLoadedFirst ? "  ... and says it is the last part loaded" : "  ... and says nothing of a next part", part);
  const again = await snap();
  check((again.clocks ?? []).filter((c) => c.adventure === slug).length === firstClocks.length,
    "only the first part's clocks are running");
  let line = null;
  try { line = malusLine(); } catch (e) { line = { state: "error", detail: e.message }; }
  // only this pack's own words are checked: another started adventure may turn the line yellow by itself
  const said = String(line?.detail ?? "");
  check(lastLoadedFirst ? line?.state === "warn" && said.includes(`The next part of ${pack.title} is not loaded`)
    : !said.includes(`The next part of ${pack.title}`) && said.includes(`${pack.title}, part ${firstNo} of ${(pack.parts ?? []).length || 1}`),
  `Check Malus's adventures line while started: ${lastLoadedFirst ? "yellow, the next part not loaded" : "names it, its part, and no next part"}`, JSON.stringify(line));
  const sceneId = P.tryJson(path.join(dir, "maps.json"))?.[0]?.scene ?? null;
  const firstScene = (await bridge("/adventures?mode=campaign")).packs.find((p) => p.slug === slug)?.scenes?.[0]?.id;
  const sc = await helper({ action: "adventure", op: "scene", slug, id: sceneId ?? firstScene });
  check(/marked visited/.test(sc), "adventure scene marks one visited", sc);
  const state = (await bridge("/adventures?mode=campaign")).state?.[slug];
  check(state?.state === "started" && (state.visited ?? []).length === 1, "the bridge holds the start and the visit", JSON.stringify(state));
  if (prepare[0]) {
    const status = await helper({ action: "status", scene: prepare[0].place });
    check(new RegExp(`Adventure "${pack.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`).test(status), "status has the adventure's line", status);
  }
  const off = await helper({ action: "offstage", op: "list" });
  check(firstClocks.every((c) => off.includes(`"${c.name}"`)), "offstage list shows its clocks", off);
  const fin = await helper({ action: "adventure", op: "finish", slug });
  check(/finished on/.test(fin) && /stay where they are/.test(fin), "adventure finish", fin);
  const after = await snap();
  check((after.clocks ?? []).filter((c) => c.adventure === slug).every((c) => c.finished), "finish stopped its clocks");
} finally {
  await evaluate(page, `(async () => { const j = game.journal.getName("DM Helper"); const b = ${JSON.stringify(before)};
    const u = {};
    for (const [k, v] of [["dmHelperAdventures", b.adv], ["dmHelperClocks", b.clocks]]) {
      if (v === null) u["flags.world.-=" + k] = null; else u["flags.world." + k] = v;
    }
    if (j?.flags?.world?.dmHelperAdventures) await j.update({ "flags.world.-=dmHelperAdventures": null });
    await j?.update(u); return "ok"; })()`, 30000);
  restored = true;
  await helper({ action: "adventure", op: "list" });     // the bridge's copy back as the journal has it
}
const end = await snap();
check(restored && JSON.stringify(end.adv) === JSON.stringify(before.adv) && JSON.stringify(end.clocks) === JSON.stringify(before.clocks),
  "the DM Helper journal is as it was before start");
check(JSON.stringify(end.counts) === JSON.stringify(before.counts), "the world's counts are as they were", `${JSON.stringify(before.counts)} -> ${JSON.stringify(end.counts)}`);
let lineAfter = null;
try { lineAfter = malusLine(); } catch (e) { lineAfter = { state: "error", detail: e.message }; }
check(lineAfter?.state !== "error" && !(lineAfter?.detail ?? "").includes(pack.title), "Check Malus's adventures line no longer names it once put back", JSON.stringify(lineAfter));

// the hand-over, as the DM's next prompt would get it on each prepared map (nothing used up)
const packScenes = (await bridge("/adventures?mode=campaign")).packs.find((p) => p.slug === slug)?.scenes ?? [];
for (const place of [...new Set(prepare.map((x) => x.place))]) {
  const got = await bridge(`/adventures?mode=campaign&scene=${encodeURIComponent(place)}`);
  const ids = packScenes.filter((s) => fold(s.place) === fold(place)).map((s) => s.id);
  check((got.notes ?? "").includes(HEADER), `on "${place}" the DM gets its notes`, got.notes || "(nothing)");
  check(ids.some((id) => (got.notes ?? "").includes(`scene: ${id}`)), `  ... the notes of ${ids.join(" or ")}`);
}
const sb = await bridge("/adventures?mode=tutorial");
check(Array.isArray(sb.packs) && sb.packs.length === 0, "the sandbox has no packs");
say(fails ? `${fails} check(s) FAILED` : "all checks passed");
process.exit(fails ? 1 : 0);
