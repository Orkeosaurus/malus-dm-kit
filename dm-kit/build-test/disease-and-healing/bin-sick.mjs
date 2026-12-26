// The disease and healing tests' clean-up of their throwaway people ("zz Sick Test NPC", flagged world.sickTest): into
// the Build bin, never deleted. test-sick.mjs and test-sick-b2.mjs run it at their end. Alone, for what a run left:
//   node dm-kit/build-test/disease-and-healing/bin-sick.mjs
// (from the clone's top folder, no player in the game, the hidden Claude login up; it backs the world up first).
// Until 2026-12-25 the tests gave them the bin's name and flag and no folder. "Sandbox setup" build counts a piece as
// binned only in the "Build bin" folder, so it took 13 of them for a test still running and refused to build.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// (runs in the page) every one that is not in the folder yet, the ones an earlier run only flagged too
export async function binSick({ by }) {
  const at = new Date().toISOString().slice(0, 10), out = [];
  const bin = game.folders.find((f) => f.type === "Actor" && f.name === "Build bin");
  const left = game.actors.filter((x) => x.getFlag("world", "sickTest") && !(x.folder && x.folder.id === bin?.id));
  if (!left.length) return ["nothing of the disease tests to bin"];
  const folder = bin ?? await Folder.create({ name: "Build bin", type: "Actor" });
  let n = 0;
  for (const x of left) {
    const was = x.getFlag("world", "buildBin") ?? { name: x.name, folder: x.folder?.id ?? null, by, at };
    try { await x.update({ name: `(bin) ${was.name}`, folder: folder.id, "flags.world.buildBin": was }); n++; }
    catch (e) { out.push(`NOT binned: "${was.name}" (${x.id}): ${e.message}`); }
  }
  return [`binned ${n} of the disease tests' people`, ...out];
}

// run alone, not imported (both as real paths: on the PC dm-kit is a link to J:, and node names this file by its place there)
const real = (p) => { try { return fs.realpathSync(p); } catch { return null; } };
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) {
  const { info, fail, finish, inPage, table } = await import("../foundry-automation/lib.mjs");
  await table();
  try {
    const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
    if (!bk?.path) throw new Error("no backup was made");
    info(`world backed up: ${bk.path}`);
  } catch (e) { fail("world backup: nothing changed", e.message); finish("clean-up"); }
  for (const line of await inPage(binSick, { by: "disease and healing clean-up" })) (line.startsWith("NOT") ? fail : info)(line);
  finish("clean-up");
}
