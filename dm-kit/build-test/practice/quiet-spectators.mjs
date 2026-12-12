// Practice players (#100), one-off world setting (Dustin, 2026-12-12, card "Turn it off"): the WFRP4e GM Toolkit's
// red "Spectators: no character assigned to Ansel, Bo, Mara." banner, raised at every Gamemaster window load for any
// Player user with no character. The practice logins have none between nights on purpose, so it fired at every reload.
// This switches on the toolkit's own world setting wfrp4e-gm-toolkit.suppressSpectatorNotice (it still logs the names
// to the console). Why a script and not a World CLI change file: a module setting is not a document World CLI changes.
// Run from the clone's top folder with Foundry running and no player in:  node dm-kit/build-test/practice/quiet-spectators.mjs
// It backs up the world first; "--check" only reads the setting.
import path from "node:path";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder"); process.exit(1); });
const KEY = "suppressSpectatorNotice", MOD = "wfrp4e-gm-toolkit";
const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const read = () => evaluate(found.page, `(() => {
  const players = game.users.filter((u) => u.active && !u.isGM && !u.getFlag("world", "practice")).map((u) => u.name);
  const known = game.settings.settings.has("${MOD}.${KEY}");
  return { players, known, on: known ? game.settings.get("${MOD}", "${KEY}") : null };
})()`, 30000);
let s = await read();
if (!s.known) { console.log(`FAIL the setting ${MOD}.${KEY} is not registered (module off or renamed)`); process.exit(1); }
if (!process.argv.includes("--check") && !s.on) {
  if (s.players.length) { console.log(`FAIL a player is in the game (${s.players.join(", ")}): run this with nobody in`); process.exit(1); }
  const { backupWorld } = await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href);
  const b = backupWorld();
  console.log(`INFO world backed up: ${b.path} (${b.files} files)`);
  await evaluate(found.page, `game.settings.set("${MOD}", "${KEY}", true).then(() => true)`, 30000);
  s = await read();
}
console.log(`${s.on ? "PASS" : "FAIL"} ${MOD}.${KEY} is ${s.on ? "on: no spectator banner" : "off"}`);
process.exit(s.on ? 0 : 1);
