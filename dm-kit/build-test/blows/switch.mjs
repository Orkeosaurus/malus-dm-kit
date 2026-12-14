// Routine blows told by code (#88 Build 1): the PC step's look at the bridge's blows switch, and its hold on it for a
// played fight with the DM in the loop (play-fight.mjs). Nothing here writes blows-config.json: a hold lives in the
// running bridge only and ends by itself.
//   node dm-kit/build-test/blows/switch.mjs                 what GET /blows says for the sandbox: the switch, the
//                                                           fight's blow lines (for the judge's read), what waits
//   node dm-kit/build-test/blows/switch.mjs --hold code     the sandbox's switch on "code" for 30 minutes, no mute:
//                                                           the holder still gets its turns
//   node dm-kit/build-test/blows/switch.mjs --lift          lets the hold go
import { get, post } from "../fresh-conversation/lib.mjs";

const MODE = "tutorial";
const i = process.argv.indexOf("--hold");
try {
  if (i > 0) console.log("hold:", JSON.stringify(await post("/blows", { mode: MODE, set: process.argv[i + 1] === "dm" ? "dm" : "code", seconds: 1800 })));
  if (process.argv.includes("--lift")) console.log("lift:", JSON.stringify(await post("/blows", { mode: MODE, seconds: 0 })));
  console.log(JSON.stringify((await get("/blows")).modes?.[MODE] ?? null, null, 2));
} catch (e) {
  console.log("FAIL the bridge does not answer /blows:", e?.message ?? String(e));
  process.exit(1);
}
