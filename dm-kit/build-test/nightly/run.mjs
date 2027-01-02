// The nightly run of the Foundry tests, started from a PC step (brief project-files/briefs/nightly-tests.md): the same as
// tools/nightly-tests.mjs, under the allow-list's spelling. Run from the clone's top folder:
//   node dm-kit/build-test/nightly/run.mjs --list
//   node dm-kit/build-test/nightly/run.mjs --dry [--ignore pc-step,idle]
//   node dm-kit/build-test/nightly/run.mjs --now --ignore pc-step,idle [--only <names>] [--minutes <n>]
//   node dm-kit/build-test/nightly/run.mjs --now ... --detached   the same run started through Windows, as the night's own is:
//                                                                 it carries on when this session sleeps
//   node dm-kit/build-test/nightly/run.mjs --watch                the last lines of a detached run, and whether it is at work
import path from "node:path";
import { pathToFileURL } from "node:url";

// dm-kit is a link on the PC, so the repo's tools are found from the clone's top folder, never by climbing out of here
const { main } = await import(pathToFileURL(path.resolve("tools/nightly-tests.mjs")).href)
  .catch((e) => { console.log(`FAIL tools/nightly-tests.mjs could not be loaded from here (run this from the clone's top folder): ${e.message}`); process.exit(1); });
process.exitCode = await main(process.argv.slice(2));
