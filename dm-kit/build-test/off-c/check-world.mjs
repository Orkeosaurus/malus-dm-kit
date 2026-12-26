// Is the world the same after Foundry's data moved? Asks the hidden Claude login. Run from the clone's top folder:
//   node dm-kit/build-test/off-c/check-world.mjs --save    before the move: writes the counts down
//   node dm-kit/build-test/off-c/check-world.mjs           after it: the counts again, files load, and a new file lands in the new place
// It changes nothing in the world; its one file goes in Data\malus-log and is taken away again.
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const SAVED = "J:\\Malus\\off-c-world.json", OLD = "C:\\Users\\daldr\\AppData\\Local\\FoundryVTT", NEW = "B:\\Malus\\FoundryVTT";
let bad = 0;
const line = (ok, what) => { if (!ok) bad++; console.log(`${ok ? "PASS" : "FAIL"} ${what}`); };

const ASK = `(async () => {
  const count = {};
  const moving = ["ChatMessage", "Setting", "FogExploration"];            // the game writes chat and settings; fog is what this window has seen
  for (const c of game.collections) if (!moving.includes(c.documentName)) count[c.documentName] = c.size + (c.invalidDocumentIds?.size ? " and " + c.invalidDocumentIds.size + " unreadable" : "");
  count.modulesOn = game.modules.filter((m) => m.active).length;
  count.packs = game.packs.size;
  const get = async (url) => { try { const r = await fetch(foundry.utils.getRoute(url), { cache: "no-store" }); return r.status; } catch (e) { return String(e.message); } };
  const img = game.actors.map((a) => a.img).find((i) => /^modules\\//.test(i ?? "")), own = game.scenes.map((s) => s.levels?.contents?.[0]?.background?.src ?? s.background?.src).find((i) => /^(worlds|assets)\\//.test(i ?? ""));
  const files = { "world.json": await get("worlds/malus/world.json"), "a module's picture": img ? await get(img) : "none found", "a map of ours": own ? await get(own) : "none found",
    "the narrator module (a link to J:)": await get("modules/malus-narrator/module.json") };
  const name = "off-c-check.txt", F = foundry.applications.apps.FilePicker.implementation;
  let wrote = null;
  if (WRITE) { try { wrote = (await F.upload("data", "malus-log", new File(["off-c"], name, { type: "text/plain" }), {}, { notify: false }))?.path ?? "refused"; } catch (e) { wrote = String(e.message); } }
  return JSON.stringify({ count, files, wrote });
})()`;

const { page, why } = await findGamePage();
if (!page) { console.log(`FAIL the hidden Claude login is not in the world (${why})`); process.exit(1); }
const save = process.argv.includes("--save");
const now = JSON.parse(await evaluate(page, ASK.replace("WRITE", String(!save)), 60000));
console.log(JSON.stringify(now.count));
for (const [what, status] of Object.entries(now.files)) line(status === 200 || status === "none found", `${what}: ${status}`);
if (save) {
  mkdirSync(path.dirname(SAVED), { recursive: true });
  writeFileSync(SAVED, JSON.stringify(now.count));
  console.log(`saved to ${SAVED}`);
} else {
  const was = existsSync(SAVED) ? JSON.parse(readFileSync(SAVED, "utf8")) : null;
  line(was, was ? "the counts from before the move are here" : "no counts were saved before the move");
  const off = Object.keys({ ...was, ...now.count }).filter((k) => was?.[k] !== now.count[k]);
  line(!off.length, off.length ? `not as before: ${off.map((k) => `${k} ${was?.[k]} -> ${now.count[k]}`).join(", ")}` : "every count is as it was before the move");
  line(realpathSync(OLD).toLowerCase() === NEW.toLowerCase(), `${OLD} leads to ${realpathSync(OLD)}`);
  const f = `${NEW}\\Data\\malus-log\\off-c-check.txt`;
  line(existsSync(f), `a file Foundry writes lands on B: (${now.wrote})`);
  rmSync(f, { force: true });
}
process.exitCode = bad ? 1 : 0;
