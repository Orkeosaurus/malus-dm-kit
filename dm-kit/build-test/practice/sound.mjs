// The sound of the window you sit at (a Gamemaster's, or the owner's seat, #168), off or back, the way a practice night does it (practice.js mute(): the core
// volumes go to 0 and are kept to put back, and Foundry Tube's music is stopped every 20 seconds while it is muted).
// For Dustin, when he wants Foundry quiet outside a night (12-15: "remute foundry please"). Run from the clone's top
// folder on the PC, with the hidden Claude login in the world and that window open:
//
//   node dm-kit/build-test/practice/sound.mjs mute      sound off (Foundry Tube stopped too)
//   node dm-kit/build-test/practice/sound.mjs unmute    the volumes kept at the mute put back
//   node dm-kit/build-test/practice/sound.mjs ask       the volumes now, changing nothing
//
// A mute holds until "unmute", or until that window loads again with no practice login in the game: practice.js puts
// the sound back then. Prints the window's answer; exits 1 when no such window answered.
import path from "node:path";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
const what = process.argv[2] ?? "ask";
if (!["mute", "unmute", "ask"].includes(what)) {
  console.log("usage: node dm-kit/build-test/practice/sound.mjs mute | unmute | ask");
  process.exit(2);
}
const { page, why } = await findGamePage();
if (!page) { console.log(`NOT DONE: ${why} (start it with node tools/start-foundry.mjs)`); process.exit(1); }

const fn = async (w) => {
  if (!globalThis.MalusPractice?.sound) return { error: "the narrator module's practice hands are not on the Claude login" };
  MalusPractice.sound(w);
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 500));
    const h = MalusPractice.heard();
    if (h.length) return { answers: h };
  }
  return { error: "no window with speakers answered in 10 seconds (is it open?)" };
};
const got = await evaluate(page, `(${fn})(${JSON.stringify(what)})`, 30000).catch((e) => ({ error: e.message }));
if (got?.error) { console.log(`NOT DONE: ${got.error}`); process.exit(1); }
for (const a of got.answers) {
  console.log(`${a.by}'s window: ${a.muted ? "muted" : "sound on"}, volumes ${JSON.stringify(a.practiceVolumes)}`);
}
console.log(what === "ask" ? "ASKED" : `DONE: ${what}`);
