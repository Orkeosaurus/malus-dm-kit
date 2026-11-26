// watch.js carries a watch's "mine" (the DM's own to tell) into the alert it trips, so the roll desk never tells it
// (issue #54 Build 2, dm-kit/panel/roll_desk.py watch_route). Run: node --test tools/test/watch-mine.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const W = await import(pathToFileURL(path.join(ROOT, "dm-kit", "voice", "foundry-module", "malus-narrator", "watch.js")).href);

test("a watch marked mine says so in its alert; one that is not carries no mine at all", () => {
  const ev = {};
  W.trip(ev, { id: "w1", label: "cellar", note: "cold air", mine: true }, "Miri entered");
  W.trip(ev, { id: "w2", note: "a smell of tallow" }, "Miri entered");
  assert.deepEqual(ev.alerts, [
    { id: "w1", name: "cellar", note: "cold air", what: "Miri entered", mine: true },
    { id: "w2", name: "w2", note: "a smell of tallow", what: "Miri entered" },
  ]);
});
