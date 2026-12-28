// Puts a copy of the world back in place of the live one (Dustin's answer 5, 2026-12-28: "a script that runs only on
// your word, with Foundry closed, and moves the live world aside instead of deleting it"; brief game-night-safety.md;
// how and when: docs/agents/world-put-back.md). Nothing is ever deleted: the live database is moved to
// <Foundry's folder>\set-aside\malus-<date>\, which is itself a copy this script can put back.
//   node tools/world-copy/put-back.mjs                       the copies there are, newest first
//   node tools/world-copy/put-back.mjs <name or folder>      what would happen; changes nothing
//   node tools/world-copy/put-back.mjs <name or folder> --go does it. ONLY on Dustin's typed word, Foundry closed.
//   --world <folder> --aside <folder>                        another world (the PC step's test uses a throwaway one)
// A copy is its data\ and world.json; of one of Start Malus's full copies only those two are put back.
import { cpSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { COPY, madeAt, prove, stamp } from "./copy.mjs";

// { state: "ready" | "done" | "refused" | "failed", lines: [...] }. `running` says whether Foundry is up.
export function putBack({ world, copy, aside, running = false, go = false, now = Date.now(), copyTree = (a, b) => cpSync(a, b, { recursive: true }) }) {
  const lines = [], end = (state) => ({ state, lines });
  if (!existsSync(copy)) { lines.push(`no copy at ${copy}`); return end("refused"); }
  if (path.resolve(copy) === path.resolve(world)) { lines.push("that is the live world itself"); return end("refused"); }
  const p = prove(copy);
  if (!p.ok) { lines.push(`this copy does not open, so it is not put back: ${p.problems.join("; ")}`); return end("refused"); }
  lines.push(`the copy opens: ${p.docs} documents in ${Object.keys(p.collections).length} databases`);
  if (!existsSync(path.join(world, "world.json"))) { lines.push(`no world at ${world}`); return end("refused"); }
  const copyId = JSON.parse(readFileSync(path.join(copy, "world.json"), "utf8")).id;
  let liveId = null;
  try { liveId = JSON.parse(readFileSync(path.join(world, "world.json"), "utf8")).id; } catch { /* a broken world.json is a reason to put one back */ }
  if (liveId && liveId !== copyId) { lines.push(`the copy is of the world "${copyId}", the live one is "${liveId}"`); return end("refused"); }
  if (running) { lines.push("Foundry is running: close it first (its window, then the hidden Claude login), then run this again"); return end("refused"); }
  const to = path.join(aside, `malus-${stamp(new Date(now))}`);
  lines.push(`the live database moves to ${to}`, `then ${path.join(copy, "data")} and world.json are copied into ${world}`);
  if (!go) { lines.push("nothing was changed; --go does it"); return end("ready"); }
  if (existsSync(to)) { lines.push(`${to} is already there`); return end("refused"); }
  mkdirSync(to, { recursive: true });
  const live = path.join(world, "data"), had = existsSync(live);
  copyFileSync(path.join(world, "world.json"), path.join(to, "world.json"));
  try { if (had) renameSync(live, path.join(to, "data")); }
  catch (e) { lines.push(`the live database could not be moved (${e.code ?? e.message}): something still has it open. Nothing was changed.`); return end("refused"); }
  try {
    copyTree(path.join(copy, "data"), live);
    copyFileSync(path.join(copy, "world.json"), path.join(world, "world.json"));
    const after = prove(world);
    if (!after.ok || after.docs !== p.docs) throw new Error(after.ok ? `${after.docs} documents arrived, the copy holds ${p.docs}` : after.problems.join("; "));
  } catch (e) {
    // back to how it was: what arrived goes beside the set-aside database, the old one returns
    try {
      if (existsSync(live)) renameSync(live, path.join(to, "data-that-did-not-arrive"));
      if (had) renameSync(path.join(to, "data"), live);
      copyFileSync(path.join(to, "world.json"), path.join(world, "world.json"));
    } catch (e2) {
      lines.push(`it did not arrive whole (${e.message}), and the way back stopped too (${e2.code ?? e2.message}).`,
        `DO NOT START FOUNDRY. Nothing is lost: the world's database as it was is ${path.join(to, "data")}, its world.json beside it.`,
        `Close what holds ${world} open, then: node tools/world-copy/put-back.mjs "${to}" --go`);
      return end("failed");
    }
    lines.push(`it did not arrive whole (${e.message}); the live world is back as it was`);
    return end("failed");
  }
  lines.push(`done: the world is now the copy, ${p.docs} documents, opened in place`,
    `to undo: node tools/world-copy/put-back.mjs "${to}" --go`);
  return end("done");
}

function foundryUp(port) {
  return new Promise((resolve) => {
    const s = net.connect({ host: "127.0.0.1", port });
    const done = (v) => { s.destroy(); resolve(v); };
    s.setTimeout(2000, () => done(true));                    // no clear answer counts as running
    s.once("connect", () => done(true));
    s.once("error", (e) => done(e.code !== "ECONNREFUSED"));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
  const c = JSON.parse(readFileSync(path.join(REPO, "dm-kit", "panel", "check-config.json"), "utf8"));
  const args = process.argv.slice(2), opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : null);
  const liveWorld = path.resolve(c.foundry_data, "worlds", c.world), world = path.resolve(opt("--world") ?? liveWorld);
  const aside = path.resolve(opt("--aside") ?? path.join(c.foundry_data, "..", "set-aside"));
  const which = args.find((a, i) => !a.startsWith("--") && !["--world", "--aside"].includes(args[i - 1]));
  const sets = [c.play_backups, c.backups];
  if (!which) {
    for (const dir of sets) {
      const names = existsSync(dir) ? readdirSync(dir).filter((n) => COPY.test(n)).sort().reverse() : [];
      console.log(`${dir}: ${names.length}`);
      for (const n of names.slice(0, 12)) console.log(`  ${n}  ${((Date.now() - madeAt(n)) / 3600000).toFixed(1)} h ago`);
    }
    console.log("name one to see what putting it back would do");
  } else {
    const copy = [which, ...sets.map((d) => path.join(d, which))].map((p) => path.resolve(p)).find((p) => existsSync(p)) ?? path.resolve(which);
    // a throwaway world elsewhere has no Foundry on it; anything inside Foundry's own folder is asked
    const inFoundry = !path.relative(path.resolve(c.foundry_data), world).startsWith("..");
    const running = inFoundry || world === liveWorld ? await foundryUp(Number(new URL(c.foundry_url).port) || 80) : false;
    const r = putBack({ world, copy, aside, running, go: args.includes("--go") });
    for (const l of r.lines) console.log(l);
    console.log(r.state === "done" ? "PASS" : r.state === "ready" ? "READY" : r.state.toUpperCase());
    process.exitCode = r.state === "done" || r.state === "ready" ? 0 : 1;
  }
}
