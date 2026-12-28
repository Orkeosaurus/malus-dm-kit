// The trailer's map tour (brief project-files/briefs/trailer.md): the hidden Claude login looks at each of the
// sandbox's fixed maps in turn and moves slowly over it, for record.mjs to film:
//   node dm-kit/build-test/trailer/record.mjs --name tour --size 1920x1080 -- node dm-kit/build-test/trailer/tour.mjs
//   node dm-kit/build-test/trailer/tour.mjs --only hub,cave      those maps alone (their sandboxFixed keys)
// No player character is filmed: their tokens are left undrawn in this window while it looks.
// It only looks: a scene is viewed in this login alone (never activated), nothing is written to the world, and the
// login goes back to the scene it was on. Left out: the Journey map (a travel map is a book's own picture) and the
// guided tutorial's maps (its story is kept from the players, so not even their names are printed).
// Needs Foundry up with the Malus world and the test sandbox, the hidden Claude login (Edge, CDP 9333), no player in.
// Prints PASS / FAIL / INFO lines and exits 1 if a map could not be shown.
import path from "node:path";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const run = (fn, arg = null, ms = 60000) => evaluate(found.page, `(${fn.toString()})(${JSON.stringify(arg)})`, ms);
const only = (() => { const i = process.argv.indexOf("--only"); return i < 0 ? null : String(process.argv[i + 1] ?? "").split(",").map((s) => s.trim()).filter(Boolean); })();

const table = await run(() => ({ world: game.world?.id ?? null,
  players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
  was: canvas.scene?.id ?? null,
  // the guided tutorial's own maps (keys "tutorial-...") never leave the page: its story is kept from the players
  maps: game.scenes.filter((s) => s.getFlag("world", "sandboxFixed") && !String(s.getFlag("world", "sandboxFixed")).startsWith("tutorial-"))
    .map((s) => ({ id: s.id, name: s.name, key: String(s.getFlag("world", "sandboxFixed")) })) }));
if (table.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
if (table.players.length) { console.log(`FAIL players are in the game (${table.players.join(", ")}): the tour waits until they leave`); process.exit(1); }
const maps = table.maps.filter((m) => !/journey/i.test(`${m.key} ${m.name}`)).filter((m) => !only || only.includes(m.key));
if (!maps.length) { console.log(`FAIL no fixed sandbox map to show (found: ${table.maps.map((m) => m.key).join(", ") || "none"})`); process.exit(1); }

let fails = 0;
try {
  for (const m of maps) {
    const r = await run(async ({ id }) => {
      const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
      const s = game.scenes.get(id);
      await s.view();
      for (let i = 0; i < 80 && !(canvas.ready && canvas.scene?.id === id); i++) await sleep(250);
      if (!(canvas.ready && canvas.scene?.id === id)) return { error: "the map did not come up" };
      canvas.tokens.releaseAll();
      // no player character is filmed (brief, decision 8): their tokens are left undrawn in this window alone, until
      // the map is drawn again; nothing is written
      let hid = 0;
      for (const t of canvas.tokens.placeables) {
        if (!(t.actor?.type === "character" || t.actor?.hasPlayerOwner)) continue;
        t.renderable = false;
        if (t.mesh) t.mesh.renderable = false;
        hid++;
      }
      const r = canvas.dimensions.sceneRect, W = window.innerWidth, H = window.innerHeight;
      const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      const whole = Math.min(W / r.width, H / r.height);
      const near = Math.max(whole * 1.2, Math.min(1.1, whole * 2.6));
      canvas.pan({ x: cx, y: cy, scale: whole });
      await sleep(3000);                                    // the whole place, still
      await canvas.animatePan({ x: r.x + r.width * 0.34, y: r.y + r.height * 0.4, scale: near, duration: 5000 });
      await canvas.animatePan({ x: r.x + r.width * 0.66, y: r.y + r.height * 0.6, scale: near, duration: 7000 });
      await canvas.animatePan({ x: cx, y: cy, scale: whole, duration: 4000 });
      await sleep(1000);
      return { tokens: s.tokens.size, hid, lights: s.lights.size, size: [Math.round(r.width), Math.round(r.height)] };
    }, { id: m.id }, 120000).catch((e) => ({ error: e.message }));
    if (r.error) { fails++; console.log(`FAIL ${m.key} ("${m.name}"): ${r.error}`); }
    else console.log(`PASS shown: ${m.key} ("${m.name}"), ${r.size[0]}x${r.size[1]}, ${r.tokens} tokens (${r.hid} player characters left undrawn), ${r.lights} lights`);
  }
} finally {
  if (table.was) await run(async ({ id }) => { const s = game.scenes.get(id); if (s && canvas.scene?.id !== id) await s.view(); return true; }, { id: table.was }).catch((e) => console.log(`INFO could not go back to the scene it was on (${e.message})`));
}
console.log(fails ? `${fails} map(s) FAILED` : "all maps shown");
process.exit(fails ? 1 : 0);
