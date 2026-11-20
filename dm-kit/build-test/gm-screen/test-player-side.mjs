// The GM screen's player side (2026-11-20, thread "Have the DM use the GM screen"): the PC step's live part.
// Brief: project-files/briefs/gm-screen-quick-reference.md, "The player side".
// Run from the clone's top folder, after the world change file has made the scene:
//   node tools/world-change.mjs run world-changes/2026-11-20-gm-screen-player-side.json
//   node dm-kit/build-test/gm-screen/test-player-side.mjs            the scene checks and one DM turn
//   node dm-kit/build-test/gm-screen/test-player-side.mjs --no-turn  the scene checks only
// Needs Foundry up with the Malus world and the hidden Claude login. It only reads: it looks the scene up,
// loads its picture in that hidden window to measure it, and asks the DM (dm-turn.mjs: a fresh conversation,
// read-only tools) what it would put on the players' screens for a place played in words. It activates no
// scene and changes nothing in the world.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dmTurn } from "./dm-turn.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
const NAME = "GM Screen (player side)";
const PICTURE = "modules/wfrp4e-core/art/other/gm-screen.webp";
let fails = 0;
const pass = (what, info = "") => console.log(`PASS ${what}${info ? `: ${info}` : ""}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));

// Runs inside the hidden Claude login's Foundry page (plain browser JavaScript, sent as text over CDP).
async function inPage(name) {
  const all = game.scenes.filter((s) => s.name === name);
  const s = all[0];
  if (!s) return { found: 0 };
  // Foundry v14 keeps the background on the scene's level
  const lv = (() => { try { return s.initialLevel ?? s.levels?.contents?.[0] ?? null; } catch (e) { return null; } })();
  const src = lv?.background?.src ?? s.background?.src ?? null;
  let picture = null;
  try {
    const res = await fetch(src, { cache: "no-store" });
    const bm = res.ok ? await createImageBitmap(await res.blob()) : null;
    picture = { status: res.status, width: bm?.width ?? null, height: bm?.height ?? null };
  } catch (e) { picture = { error: String(e?.message ?? e) }; }
  const rules = game.scenes.find((x) => x.name === "GM Screen");
  return {
    found: all.length, world: game.world.id, id: s.id, navName: s.navName, navigation: s.navigation, active: s.active,
    folder: s.folder?.name ?? null, src, levels: s.levels?.size ?? null, width: s.width, height: s.height, padding: s.padding,
    gridType: s.grid?.type, tokenVision: s.tokenVision, fog: s.fog?.mode ?? s.fog?.exploration ?? null,
    tokens: s.tokens.size, walls: s.walls.size, lights: s.lights.size, tiles: s.tiles.size,
    sandbox: !!s.getFlag("world", "tutorial"), flag: s.getFlag("world", "gmScreen") ?? null,
    soundscape: s.getFlag("world", "soundscape") ?? null, playlist: s.playlist?.name ?? null, picture,
    activeScene: game.scenes.active?.name ?? null,
    rules: rules ? { active: rules.active, navigation: rules.navigation } : null,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
  };
}

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });
const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const r = await evaluate(found.page, `(${inPage.toString()})(${JSON.stringify(NAME)})`, 60000);

if (!r?.found) fail(`scene "${NAME}" is in the world`, "not found: run the world change file first");
else {
  check(r.found === 1, `one scene named "${NAME}"`, r.found);
  check(r.src === PICTURE, "its background is the screen's player side", r.src);
  check(r.picture?.status === 200 && r.picture.width === 4560 && r.picture.height === 1607,
    "the picture loads in a Foundry window, 4560 x 1607", r.picture);
  check(r.width === 4560 && r.height === 1607 && r.padding === 0, "the scene is the picture's size, no padding",
    { width: r.width, height: r.height, padding: r.padding });
  check(r.gridType === 0, "gridless", r.gridType);
  info(`levels on the scene: ${r.levels ?? "?"}`);
  // Fog of war only works with token vision (Foundry's fog manager: tokenVision && fog exploration), so with
  // token vision off the scene's fog setting does nothing. v14 dropped fog.exploration for fog.mode; the change
  // file's "fog" field was ignored (PC step, 2026-11-20) and the setting is left at its default.
  check(r.tokenVision === false, "no token vision (every player sees the whole painting)", r.tokenVision);
  info(`fog setting: ${JSON.stringify(r.fog)} (no effect without token vision)`);
  check(r.tokens === 0 && r.walls === 0 && r.lights === 0 && r.tiles === 0, "nothing stands on it",
    { tokens: r.tokens, walls: r.walls, lights: r.lights, tiles: r.tiles });
  check(r.navigation === true && r.navName === "The table", 'in the scene bar as "The table"', { navigation: r.navigation, navName: r.navName });
  check(r.sandbox === false, "a campaign scene (no sandbox flag)", r.sandbox);
  check(!r.soundscape && !r.playlist, "no sound of its own (the DM plays the place's mood)", { soundscape: r.soundscape, playlist: r.playlist });
  check(r.active === false, "not active: the test and the change file leave the table as it was", r.active);
  info(`active scene now: ${r.activeScene ?? "none"}; players in: ${r.players.join(", ") || "none"}`);
  info(r.rules ? `rules side: scene "GM Screen" is there (active ${r.rules.active}, in the scene bar ${r.rules.navigation})` : 'rules side: no scene named "GM Screen"');
}

const PROMPT =
  "[Build test of your instructions, not a game session. Do not run the before-session steps, change no file " +
  "and call nothing in Foundry.] Say what you would do in this case: the party has left the inn whose map is " +
  "still up and is talking with a toll keeper at a river crossing. No ready map fits and positions do not matter, " +
  "so you play it in words. What do you put on the players' screens? Answer in at most four short lines: the " +
  "exact tool calls in order, with the scene's exact name.";
if (process.argv.includes("--no-turn")) info("DM turn skipped (--no-turn)");
else {
  const t = dmTurn(KIT, PROMPT);
  info(`DM turn: ${t.exe} --model ${t.model}, in ${KIT}`);
  if (!t.ok) fail("DM turn ran", t.why);
  else {
    const flat = t.answer.replace(/\s+/g, " ");
    const iSwitch = flat.search(/switch-scene/i), iPlay = flat.search(/op:?\s*"?play"?|"play"/i);
    check(flat.includes(NAME) && iSwitch >= 0, `the DM switches to "${NAME}"`, flat.slice(0, 300));
    check(iPlay > iSwitch && iSwitch >= 0, "then it plays the place's mood (after the switch)", flat.slice(0, 300));
    const wrote = t.tools.filter((x) => !/^(Read|Grep|Glob) /.test(x));
    check(!wrote.length, "read-only turn", wrote.map((x) => x.slice(0, 80)).join(" | "));
    console.log("--- the DM's answer ---\n" + t.answer + "\n-----------------------");
  }
}

console.log(fails ? `${fails} check(s) FAILED` : "all checks passed");
process.exit(fails ? 1 : 0);
