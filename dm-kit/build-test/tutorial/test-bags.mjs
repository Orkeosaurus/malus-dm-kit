// The ready-made tutorial characters start packed and under their limit (dm-kit/foundry/sandbox.js packMaster,
// characters.json "worn" and "in"): the real test in Foundry, for the PC step. Run from the clone's top folder with no
// player in the game and no tutorial running, after the deploy (the Sandbox setup macro and characters.json):
//   node dm-kit/build-test/tutorial/test-bags.mjs --look   reads only: each master's load, and how its things are kept
//   node dm-kit/build-test/tutorial/test-bags.mjs          after a backup of the world it takes itself: packs the
//                                                          masters (Sandbox setup, tutorial, masters) and checks them
// It makes one play copy of the Pedlar the way a tutorial's start does, to see the bags survive the copy, and bins it.
// Nothing here names the tutorial's story. Prints PASS / FAIL / INFO lines, exits 1 on a FAIL.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { info, check, finish, ev, inPage, STATE } from "../fight-engine/fight-lib.mjs";
// dm-kit is a link on the PC, so tools/ is found from the folder this is run in, not from this file
const { backupWorld } = await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href);

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SPEC = JSON.parse(fs.readFileSync(path.join(HERE, "..", "..", "sandbox", "tutorial", "characters.json"), "utf8")).characters;
const LOOK = process.argv.includes("--look");
const J = (x) => JSON.stringify(x);

// the masters (or one other sheet by id): load, limit, and each thing that weighs or holds something
const read = (id = null) => inPage((id) => game.actors.filter((a) => (id ? a.id === id : a.getFlag("world", "tutorialMaster"))).map((a) => ({
  id: a.id, name: a.name, key: a.getFlag("world", "tutorialKey"), packed: !!a.getFlag("world", "tutorialPacked"),
  load: Number(a.system.status.encumbrance.current), max: Number(a.system.status.encumbrance.max), over: a.system.status.encumbrance.state ?? null,
  ap: Object.fromEntries(Object.entries(a.system.status.armour ?? {}).filter(([, v]) => Number(v?.value) > 0).map(([k, v]) => [k, v.value])),
  items: a.items.filter((i) => i.system?.encumbrance).map((i) => { const s = i.toObject().system; const L = i.system.location?.value;
    return { name: i.name, type: i.type, qty: Number(i.system.quantity?.value ?? 1), enc: s.encumbrance?.value ?? null, worn: s.worn ?? null, equipped: s.equipped ?? null, isEquipped: i.system.isEquipped ?? null,
      in: L ? (a.items.get(L)?.name ?? `(gone: ${L})`) : null, carries: s.carries?.value ?? null }; }) })), id);
const line = (m) => `${m.name}: load ${m.load} of ${m.max}${Object.keys(m.ap).length ? `, Armour Points ${J(m.ap)}` : ""}`;

const s0 = await ev(STATE);
check(s0.world === "malus" && s0.ready && !s0.players.length, "0. the Malus world is up and no player is in", s0);
const running = await inPage(() => game.actors.filter((a) => a.getFlag("world", "tutorialPlay") && !a.getFlag("world", "buildBin")).map((a) => a.name));
check(!running.length, "0. no tutorial is running", running);
if (s0.world !== "malus" || !s0.ready || s0.players.length || running.length) finish();

const before = await read();
check(before.length === SPEC.length, `0. the ${SPEC.length} masters are there`, before.map((m) => m.name));
for (const m of before) { info(line(m)); info(`   ${m.items.map((i) => J(i)).join("\n        ")}`); }
if (LOOK || before.length !== SPEC.length) finish();

const bk = backupWorld();
info(`world backup: ${bk?.path ?? J(bk)}`);
const masters = () => inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "tutorial", op: "masters" } })), null, 120000);
const said = await masters();
check(!/WARNING/.test(said), "1. Sandbox setup packs the masters without a warning", said);

const sound = (m, c, at) => {
  check(m.load <= m.max, `${at} ${line(m)}`);
  const wrong = c.items.filter((x) => x.worn || x.in).filter((x) => { const i = m.items.find((k) => k.name === x.name); return !i || (x.in ? i.in !== x.in : !(i.isEquipped ?? i.worn?.value ?? i.worn)); }).map((x) => x.name);
  check(!wrong.length, `${at} ${m.name} wears and packs what characters.json says`, wrong.map((n) => m.items.find((i) => i.name === n) ?? n));
  const full = m.items.filter((b) => b.carries !== null).map((b) => ({ bag: b.name, holds: m.items.filter((i) => i.in === b.name).reduce((n, i) => n + Number(i.enc ?? 0) * i.qty, 0), of: Number(b.carries) })).filter((b) => b.holds > b.of);
  check(!full.length, `${at} no bag of ${m.name}'s is too full`, full);
};
const after = await read();
for (const m of after) sound(m, SPEC.find((c) => c.key === m.key), "2.");
const same = (list) => J(list.map((m) => [m.name, m.items.map((i) => [i.name, i.type, i.qty, i.enc])]));
check(same(after) === same(before), "3. nothing was added, lost or changed in weight");
await masters();
check(J(await read()) === J(after), "4. asked again, it changes nothing");

// the copy a tutorial's start makes (sandbox.js makePlay): the things are still in the copy's own bag
const ped = after.find((m) => m.key === "pedlar");
const copy = await inPage(async (id) => {
  const d = game.actors.get(id).toObject();
  d._id = foundry.utils.randomID(); d.name = "Bag Test";
  d.flags.world = { sandbox: true, bagTest: true };
  return (await Actor.create(d, { keepId: true })).id;
}, ped.id);
const [c] = await read(copy);
check(c.load === ped.load, `5. a play copy carries the same: ${c.load} of ${c.max}`, ped.load);
check(J(c.items.map((i) => [i.name, i.in])) === J(ped.items.map((i) => [i.name, i.in])), "5. and its things are in its own bag", c.items.filter((i) => i.in));
const binned = await inPage(async (id) => {
  const a = game.actors.get(id), BIN = "Build bin", bin = game.folders.find((f) => f.type === "Actor" && f.name === BIN) ?? await Folder.create({ name: BIN, type: "Actor" });
  await a.update({ name: `(bin) ${a.name}`, folder: bin.id, "flags.world.buildBin": { name: "Bag Test", folder: null, by: "bag test", at: new Date().toISOString().slice(0, 10) } });
  return a.folder?.name === BIN;
}, copy);
check(binned, "6. the test's copy is in the Build bin");
finish();
