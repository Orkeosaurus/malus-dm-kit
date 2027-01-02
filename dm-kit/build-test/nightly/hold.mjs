// The PC test line's word to the nightly run of the tests (brief project-files/briefs/nightly-tests.md): "the PC is
// ours". A PC step's first command, from the clone's top folder:
//   node dm-kit/build-test/nightly/hold.mjs "<the build>"    holds the nightly run off for the next 4 hours, and waits until a
//                                                          run that is at work has stopped (it stops between two scripts)
//   node dm-kit/build-test/nightly/hold.mjs --release        the PC is free again (the hold also runs out by itself)
//   node dm-kit/build-test/nightly/hold.mjs --status         is a hold there, is a run at work
// Prints PASS when the PC is the step's, FAIL when the run had not stopped after half an hour. It changes nothing in the world.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// dm-kit is a link on the PC, so the repo's tools are found from the clone's top folder, never by climbing out of here
const { files, loadConfig, readHold, sleep } = await import(pathToFileURL(path.resolve("tools/nightly/pc.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/nightly/pc.mjs not found)"); process.exit(1); });

const cfg = loadConfig(), F = files(cfg), argv = process.argv.slice(2);
const atWork = () => { try { return JSON.parse(readFileSync(F.running, "utf8")); } catch { return null; } };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };
const run = () => { const r = atWork(); return r && alive(r.pid) ? r : null; };

if (argv[0] === "--status") {
  const h = readHold(cfg), r = run();
  console.log(`INFO hold: ${h ? `${h.why || "no name"}, since ${new Date(h.at).toLocaleTimeString()}` : "none"}; nightly run: ${r ? `at work (process ${r.pid})` : "not at work"}; switched ${cfg.on ? "ON" : "off"}`);
} else if (argv[0] === "--release") {
  rmSync(F.hold, { force: true });
  console.log("PASS the hold is off: the nightly run may begin again at its hour");
} else {
  mkdirSync(cfg.state_dir, { recursive: true });
  writeFileSync(F.hold, JSON.stringify({ at: Date.now(), why: argv[0] ?? "" }));
  let r = run();
  if (r) console.log(`INFO the nightly run is at work (process ${r.pid}): it stops after the script it is in`);
  for (const end = Date.now() + 30 * 60000; r && Date.now() < end; r = run()) await sleep(5000);
  console.log(r ? "FAIL the nightly run had not stopped after half an hour: look at it before the tests begin"
    : `PASS the PC is this step's for ${cfg.hold_hours} hours${existsSync(F.hold) ? "" : " (the hold file could not be written)"}`);
  process.exitCode = r ? 1 : 0;
}
