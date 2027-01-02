// The Isometric Perspective module's world switch, off or on. On, it sets every drawn tile's anchor to its middle on
// flat maps too, so a bought map's tiles whose anchor is their corner are drawn half their size off (found 2027-01-02,
// project-memory/adventure-packs-outage-build.md; tiles.mjs beside this file measures it).
//
//   node dm-kit/build-test/adventure-loader/flat-maps.mjs            how it stands, and how many scenes are isometric
//   node dm-kit/build-test/adventure-loader/flat-maps.mjs --off      switch it off (refused while a scene is isometric)
//   node dm-kit/build-test/adventure-loader/flat-maps.mjs --on       put it back
//
// A script on the hidden Claude login because World CLI does not write a module's settings. Only on Dustin's yes, with
// nobody playing. The module reads the switch when a page loads: this reloads the hidden login, and the Gamemaster
// window with dm-kit/build-test/reload-gm/reload-gm.mjs afterwards.
import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const say = (s) => console.log(s);
const stop = (m) => { say(`STOPPED    ${m}`); process.exit(1); };
if (!existsSync(path.join(ROOT, "tools", "world-change.mjs"))) stop("run this from the clone's top folder");
const imp = (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);
const pc = await imp("tools/world-cli/pc.mjs");
const { findGamePage, evaluate } = await imp("tools/claude-login.mjs");

const arg = process.argv[2] ?? "";
if (!["", "--off", "--on"].includes(arg)) stop("node dm-kit/build-test/adventure-loader/flat-maps.mjs [--off|--on]");
const g = pc.gameState();
if (g !== "off") stop(`game check says "${g}": this runs while nobody plays`);
const { page, why } = await findGamePage();
if (!page) stop(`the hidden Claude login is not up (${why})`);
const read = () => evaluate(page, `JSON.stringify({ on: game.modules.get("isometric-perspective")?.active ? game.settings.get("isometric-perspective", "worldIsometricFlag") : null,
  iso: game.scenes.filter((s) => s.flags?.["isometric-perspective"]?.isometricEnabled).length, all: game.scenes.size })`).then(JSON.parse);
const was = await read();
if (was.on === null) stop("the Isometric Perspective module is not active in this world");
say(`now        ${was.on ? "on" : "off"}; ${was.iso} of ${was.all} scenes are isometric`);
if (!arg) process.exit(0);
const want = arg === "--on";
if (!want && was.iso) stop(`${was.iso} scene(s) are isometric and would go flat: nothing changed`);
if (was.on !== want) await evaluate(page, `game.settings.set("isometric-perspective", "worldIsometricFlag", ${want}).then(() => true)`);
const now = await read();
if (now.on !== want) stop(`the switch still reads ${now.on ? "on" : "off"}`);
await evaluate(page, "setTimeout(() => location.reload(), 300), true");
say(`OK         the switch is ${want ? "on" : "off"}; the hidden login is loading again: wait half a minute, then tiles.mjs on a map or two`);
process.exit(0);
