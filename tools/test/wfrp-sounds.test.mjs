// The WFRP4e - Sounds pack's installer (tools/wfrp-sounds/install.mjs): what it lets a zip hold.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { judge } from "../wfrp-sounds/install.mjs";

const PIN = JSON.parse(readFileSync(new URL("../wfrp-sounds/pin.json", import.meta.url), "utf8"));
const CATS = ["combat", "hit", "item", "magic", "opposed", "prayer", "skill", "weapon"];
// a list shaped like the pack that was read: the pinned number of sounds, plus its four other files
function pack() {
  const ogg = [];
  for (let i = 0; ogg.length < PIN.oggFiles; i++) {
    const cat = CATS[i % CATS.length];
    ogg.push(i % 4 === 3 ? `sounds/${cat}/funny/sound_${i}.ogg` : `sounds/${cat}/sound_${i}.ogg`);
  }
  return [...ogg, "lang/en.json", "lang/ru.json", "module.json", "sounds.js"];
}

test("the pin counts the pack's files", () => {
  assert.equal(PIN.files, PIN.oggFiles + 4);
  assert.match(PIN.zipSha256, /^[0-9a-f]{64}$/);
  assert.match(PIN.zip, /\/13\.2\.2\/wfrp4e-sounds\.zip$/);
  assert.equal(PIN.version, "13.2.2");
});

test("the pack as it was read passes", () => {
  assert.deepEqual(judge(pack(), PIN), []);
});

test("a script, a sound outside sounds/, or a missing sound stops the install", () => {
  assert.ok(judge([...pack(), "extra.js"], PIN).some((b) => b.includes("extra.js")));
  assert.ok(judge([...pack(), "scripts/run.mjs"], PIN).length > 0);
  assert.ok(judge([...pack().slice(1), "../evil.ogg"], PIN).some((b) => b.includes("../evil.ogg")));
  assert.ok(judge(pack().slice(1), PIN).some((b) => b.includes(".ogg files")));
  assert.ok(judge([...pack().slice(1), "sounds/hit/deep/er/x.ogg"], PIN).length > 0);
});
