// The load on every sheet can be counted (malus-narrator/weight.js, world-changes/2026-12-27-encumbrance-nan.json): the
// real test in Foundry, for the PC step. Run from the clone's top folder with no player in the game:
//   node dm-kit/build-test/weight/test-weight.mjs --look   reads only: every sheet whose load is no number, and the items
//                                                          that make it so. Run it before the world change file
//   node dm-kit/build-test/weight/test-weight.mjs          after the world change file: every character's load is a
//                                                          number; a new character and a new item get theirs by code
// The second makes one character of its own in the sandbox's folder and bins it (never deletes); the sandbox's reset at
// the end makes the players' copies again from the real sheets. Prints PASS / FAIL / INFO lines, exits 1 on a FAIL.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sleep, info, check, finish, ev, inPage, reloadClaude, STATE } from "../fight-engine/fight-lib.mjs";

const MODULE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "voice", "foundry-module", "malus-narrator");
const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MODULE, "weight.js"), "utf8"))[1];
const LOOK = process.argv.includes("--look");

// every character sheet outside the bin: its load as WFRP4e counts it, and the items with no number
const sheets = () => inPage(() => game.actors.filter((a) => a.type === "character" && !a.getFlag("world", "buildBin")).map((a) => {
  const enc = a.system.status.encumbrance ?? {};
  return { name: a.name, folder: a.folder?.name ?? null, load: String(enc.current), max: enc.max ?? null,
    blank: a.items.filter((i) => i.system?.encumbrance && !Number.isFinite(i.system.encumbrance.value)).map((i) => ({ name: i.name, type: i.type, value: String(i.system.encumbrance.value) })) };
}));
const line = (s) => `${s.name} (${s.folder ?? "no folder"}): load ${s.load} of ${s.max}${s.blank.length ? `; no number on ${s.blank.map((b) => `"${b.name}" (${b.type}, ${b.value})`).join(", ")}` : ""}`;

const s0 = await ev(STATE);
check(s0.world === "malus" && s0.ready && !s0.players.length, "0. the Malus world is up and no player is in", s0);
if (s0.world !== "malus" || !s0.ready || s0.players.length) finish();

if (LOOK) {
  for (const s of await sheets()) info(line(s));
  finish();
}

if ((await ev("globalThis.MalusWeight?.build ?? null")) !== BUILD) { info("this login runs an older module: reloading it"); await reloadClaude(); }
check((await ev("globalThis.MalusWeight?.build ?? null")) === BUILD, `0. this login runs ${BUILD}`);

const now = await sheets();
for (const s of now.filter((x) => !/\(Tutorial\)$/.test(x.name))) check(Number.isFinite(Number(s.load)) && !s.blank.length, `1. ${line(s)}`);

const made = await inPage(async () => {
  const thing = (name, value) => ({ name, type: "trapping", system: { trappingType: { value: "misc" }, quantity: { value: 1 }, ...(value === undefined ? {} : { encumbrance: { value } }) } });
  const a = await Actor.create({ name: "Weight Test", type: "character", flags: { world: { sandbox: true, weightTest: true } },
    items: [thing("Sling Bag containing 2 Candles"), thing("Backpack containing Tinderbox"), thing("Book"), thing("Lead ingot", 3)] }, { skipSpecialisationChoice: true });
  await new Promise((r) => setTimeout(r, 2000));
  const read = () => ({ load: String(a.system.status.encumbrance.current), items: Object.fromEntries(a.items.filter((i) => i.type === "trapping").map((i) => [i.name, i.system.encumbrance.value])) });
  const first = read();
  await a.createEmbeddedDocuments("Item", [thing("1d10 Matches")]);
  await new Promise((r) => setTimeout(r, 800));
  const then = read();
  const BIN = "Build bin", bin = game.folders.find((f) => f.type === "Actor" && f.name === BIN) ?? await Folder.create({ name: BIN, type: "Actor" });
  await a.update({ name: `(bin) ${a.name}`, folder: bin.id, "flags.world.buildBin": { name: "Weight Test", folder: null, by: "weight test", at: new Date().toISOString().slice(0, 10) } });
  return { first, then, binned: a.folder?.name === BIN };
});
check(Number(made.first.load) === 5 && made.first.items["Backpack containing Tinderbox"] === 1 && made.first.items["Sling Bag containing 2 Candles"] === 0 && made.first.items.Book === 1 && made.first.items["Lead ingot"] === 3,
  "2. a new character's trappings get the book's numbers and its load is counted (0 + 1 + 1 + 3)", made.first);
check(Number(made.then.load) === 5 && made.then.items["1d10 Matches"] === 0, "3. a new item with no number gets one as it is made", made.then);
check(made.binned, "4. the test's character is in the Build bin");

info(`sandbox reset: ${(await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })), null, 180000)).split("\n").slice(0, 3).join(" | ")}`);
await sleep(1500);
for (const s of (await sheets()).filter((x) => /\(Tutorial\)$/.test(x.name))) check(Number.isFinite(Number(s.load)) && !s.blank.length, `5. the sandbox copy ${line(s)}`);
finish();
