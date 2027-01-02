// Tests for the World CLI runner (tools/world-change.mjs, logic in tools/world-cli/runner.mjs), thread
// "Build World CLI world changes", 2026-11-20. Brief: project-files/briefs/world-cli.md, "How to check it
// worked". World CLI is a fake daemon here (world-cli-fake.mjs); the real check is the PC step's trial.
// Run anywhere with Node 20+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadRegistry, makeRules, policyAllow, expectedPolicy, comparePolicy, policySetting, validate, PINNED } from "../world-cli/rules.mjs";
import { lint, runFile, restoreRun, restorePatch, binList, createEngine, parseReadArgs, BIN, BIN_PREFIX } from "../world-cli/runner.mjs";
import { fakeWorld } from "./world-cli-fake.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const registry = loadRegistry();
const rules = makeRules(registry);
const policyJson = JSON.parse(readFileSync(path.join(ROOT, "tools/world-cli/policy.json"), "utf8"));
const livePolicy = expectedPolicy(registry, policyJson);

// WFRP4e asks "Add Basic Skills?" when an NPC is made from nothing, so a build makes one from a book stat block
const BESTIARY = { id: "wfrp4e-core.bestiary", label: "Bestiary", type: "Actor", packageName: "wfrp4e-core", entries: [{ _id: "cHuman", name: "Human", type: "npc" }] };
const npc = (id, name) => ({ id, command: "actor.import-from-compendium", params: { pack: BESTIARY.id, entryId: "cHuman", patch: { name } } });

function setup(seed = {}, { game = "off" } = {}) {
  const world = fakeWorld(registry, { policy: livePolicy, packs: [BESTIARY], ...seed });
  const files = new Map();
  let t = Date.parse("2026-11-20T10:00:00Z");
  const log = { helperStarts: 0, helperStops: 0, backups: 0 };
  const deps = {
    send: world.send,
    gameState: async () => game,
    startHelper: async () => { log.helperStarts++; return { stop: async () => { log.helperStops++; } }; },
    cliVersion: async () => "1.4.0",
    backupWorld: async () => { log.backups++; log.backupAtWrite = world.writes.length; return { path: "B", files: 1, skipped: [] }; },
    searchKit: async (ids) => (seed.kitHits ?? []).filter((h) => ids.includes(h.id)),
    writeJson: async (f, v) => { files.set(f, JSON.parse(JSON.stringify(v))); },
    readJson: async (f) => (files.has(f) ? JSON.parse(JSON.stringify(files.get(f))) : null),
    join: (...p) => p.join("/"),
    runsDir: "RUNS",
    now: () => new Date((t += 1000)),
  };
  const run = (change, mode = "run", fileName = "2026-11-20-test-change.json") => runFile({ change, fileName, registry, rules, policyJson, deps, mode });
  return { world, deps, files, log, run };
}

const base = (steps, extra = {}) => ({ build: "test", thread: "Build World CLI world changes", why: "a test", worldCli: PINNED, pcs: [], steps, check: [], ...extra });
const PARTY = {
  users: [
    { id: "uGM", name: "Gamemaster", isGM: true, character: null },
    { id: "uClaude", name: "Claude", isGM: true, character: null },
    { id: "uSable", name: "Sable", isGM: false, character: "aMiri" },
  ],
  gmPlays: "Lambert",
};
const ACTORS = [
  { id: "aMiri", name: "Miri Starling", type: "character", ownership: { default: 0, uSable: 3 } },
  { id: "aGundrik", name: "Gundrik Gimlisnev", type: "character", ownership: { default: 0, uDustinP: 3 } },
  { id: "aLambert", name: "Lambert Georgroch", type: "character", ownership: { default: 0 } },
  { id: "aGundrikT", name: "Gundrik Gimlisnev (Tutorial)", type: "character", ownership: { default: 0, uDustinP: 3 }, flags: { world: { tutorialCopy: true, tutorialOf: "aGundrik" } } },
  { id: "aMarthe", name: "Marthe Kolb", type: "npc" },
];
const USERS = [...PARTY.users, { id: "uDustinP", name: "Dustin (Player)", isGM: false, character: "aGundrik" }];

// ---------------------------------------------------------------- the two locks agree

test("policy.json is exactly the runner's list: its reads, writes, the embedded deletes of decision 7 and the snapshot", () => {
  assert.equal(policyJson.version, PINNED);
  assert.deepEqual(policyJson.allow, policyAllow(rules));
  for (const c of policyJson.allow) assert.ok(registry[c], `${c} is a ${PINNED} command`);
  for (const c of ["actor.delete", "scene.delete", "journal.delete", "item.delete", "folder.delete", "macro.execute", "setting.set", "setting.set-many", "user.role.set", "user.create", "system.reload", "file.upload", "chat.create", "canvas.capture", "scene.activate", "macro.create"])
    assert.ok(!policyJson.allow.includes(c), `${c} stays denied`);
  const s = policySetting(registry, policyJson);
  assert.equal(s.version, 1);
  assert.equal(s.overrides["actor.delete"], "deny");
  assert.equal(s.overrides["scene.wall.delete"], "allow");
  assert.ok(!Object.values(s.overrides).includes("approve"), "nothing is left on approve");
  assert.ok(!("system.info" in s.overrides), "exempt commands are not in the setting");
});

test("comparePolicy sees a command loosened or tightened in the browser, and anything on approve", () => {
  assert.deepEqual(comparePolicy(livePolicy, livePolicy), []);
  const loose = { approve: [], deny: livePolicy.deny.filter((c) => c !== "actor.delete") };
  assert.match(comparePolicy(loose, livePolicy)[0], /actor\.delete/);
  assert.match(comparePolicy({ approve: ["macro.execute"], deny: livePolicy.deny }, livePolicy)[0], /approve/);
  assert.match(comparePolicy({ approve: [], deny: [...livePolicy.deny, "actor.update"] }, livePolicy)[0], /actor\.update/);
});

test("every write on the runner's list exists in the pinned release and none of them deletes", () => {
  for (const c of rules.writes) { assert.ok(registry[c]?.mutation, c); assert.doesNotMatch(c, /delete|execute|\.set-many|-many$/); }
  for (const c of rules.reads) assert.equal(registry[c].mutation, false, c);
});

// ---------------------------------------------------------------- lint

test("lint refuses every delete, macro.execute, a setting write and an unknown command", () => {
  const deletes = Object.keys(registry).filter((c) => /\.delete(-many)?$/.test(c));
  assert.ok(deletes.length > 50);
  for (const c of [...deletes, "macro.execute", "setting.set", "setting.set-many", "user.role.set", "macro.create", "system.reload", "canvas.view-scene", "actor.update-many", "no.such.command"]) {
    const r = lint(base([{ id: "x", command: c, params: {} }]), { registry, rules });
    assert.ok(r.errors.some((e) => e.startsWith(`step 1 "x"`)), `${c} refused: ${r.errors.join(" | ")}`);
  }
  const del = lint(base([{ id: "x", command: "actor.delete", params: { actorId: "a" } }]), { registry, rules });
  assert.match(del.errors.join(" "), /never deletes.*bin/);
});

test("lint checks params against the pinned schemas, the file name, pcs and the make-names rule", () => {
  const good = base([npc("a", "Test NPC")], { check: [{ read: "actor.list", params: { name: "Test NPC" }, expect: { count: 1 } }] });
  assert.deepEqual(lint(good, { registry, rules, fileName: "2026-11-20-world-cli-trial.json" }).errors, []);
  for (const type of ["npc", "creature"]) {
    const fromNothing = base([{ id: "a", command: "actor.create", params: { data: { name: "Test NPC", type } } }]);
    assert.ok(lint(fromNothing, { registry, rules }).errors.some((e) => /Add Basic Skills.*import-from-compendium/.test(e)), `${type} from nothing`);
  }
  assert.deepEqual(lint(base([{ id: "a", command: "actor.create", params: { data: { name: "Test cart", type: "vehicle" } } }]), { registry, rules }).errors, [], "a vehicle gets no starting items, so no question");
  // WFRP4e asks which specialisation a bare grouped skill is, and what an "(Any)" is, when it goes on an actor
  const skill = (entry, patch) => lint(base([{ id: "a", command: "actor.item.import-from-compendium", params: { actorId: "x", pack: "wfrp4e-core.items", entryId: { $id: { compendium: entry, pack: "wfrp4e-core.items" } }, ...(patch ? { patch } : {}) } }]), { registry, rules }).errors.filter((e) => /asks which specialisation/.test(e)).length;
  assert.deepEqual([skill("Sail ()"), skill("Sail ()", { name: "Sail" }), skill("Lore ( )", { name: "Lore (Any)" }), skill("Lore (Any)")], [1, 1, 1, 1]);
  assert.deepEqual([skill("Sail ()", { name: "Sail (Barge)" }), skill("Sail ()", { name: "Sail", system: { grouped: { value: "noSpec" } } }), skill("Melee (Basic)"), skill("Swim")], [0, 0, 0, 0]);
  // Foundry v14 keeps a scene's background and the like on its levels (World CLI refuses them on the scene)
  const onScene = base([{ id: "s", command: "scene.create", params: { data: { name: "Test scene", background: { src: "a.webp" }, backgroundColor: "#000000" } } }]);
  assert.ok(lint(onScene, { registry, rules }).errors.some((e) => /background, backgroundColor belong on a scene level.*data\.levels/.test(e)));
  const onLevel = base([{ id: "s", command: "scene.create", params: { data: { name: "Test scene", levels: [{ name: "Ground", background: { src: "a.webp", color: "#000000" } }] } } }]);
  assert.ok(!lint(onLevel, { registry, rules }).errors.some((e) => /scene level/.test(e)), "on a level it passes");
  const fog = base([{ id: "s", command: "scene.update", params: { sceneId: "x", patch: { fog: { overlay: "f.webp" } } } }]);
  assert.ok(lint(fog, { registry, rules }).errors.some((e) => /fog\.overlay.*scene\.level\.update/.test(e)));
  const exploration = base([{ id: "s", command: "scene.create", params: { data: { name: "Test scene", fog: { exploration: false } } } }]);
  assert.ok(lint(exploration, { registry, rules }).warnings.some((e) => /no fog\.exploration.*fog\.mode/.test(e)), "v14 drops it without a word: a warning, as it breaks nothing");
  assert.ok(lint(good, { registry, rules, fileName: "trial.json" }).errors.some((e) => /file name/.test(e)));
  const bad = base([{ id: "a", command: "actor.update", params: { actorId: "x", patch: { nmae: "typo" } } }]);
  assert.ok(lint(bad, { registry, rules }).errors.some((e) => /nmae.*not a field/.test(e)));
  const noName = base([{ id: "c", command: "scene.clone", params: { sceneId: "s1" } }]);
  assert.ok(lint(noName, { registry, rules }).errors.some((e) => /names it/.test(e)));
  const pcs = base([{ id: "r", read: "actor.list", params: {} }], { pcs: ["Gundrik Gimlisnev"] });
  assert.ok(lint(pcs, { registry, rules }).errors.some((e) => /pcsWord/.test(e)));
  pcs.pcsWord = { words: "rename Gundrik for the test", date: "2026-11-20" };
  assert.deepEqual(lint(pcs, { registry, rules }).errors, []);
  const dry = base([{ id: "a", command: "actor.update", params: { actorId: "x", patch: { name: "n" }, dryRun: true } }]);
  assert.ok(lint(dry, { registry, rules }).errors.some((e) => /dryRun/.test(e)));
  const active = base([{ id: "a", command: "scene.update", params: { sceneId: "s", patch: { active: true } } }]);
  assert.ok(lint(active, { registry, rules }).errors.some((e) => /activates/.test(e)));
  const from = base([{ id: "a", command: "scene.wall.create", params: { sceneId: { $from: "later.scene.id" }, data: { c: [0, 0, 1, 1] } } }, { id: "later", read: "scene.list", params: {} }]);
  assert.ok(lint(from, { registry, rules }).errors.some((e) => /not an earlier step/.test(e)));
  const remove = base([{ id: "r", remove: { actor: "x", of: "y" } }]);
  assert.ok(lint(remove, { registry, rules }).errors.some((e) => /decision 7/.test(e)));
  assert.ok(lint(base([{ id: "r", read: "scene.snapshot", params: { sceneId: "s" } }]), { registry, rules }).errors.length, "snapshot is the picture mode's, not a step's");
});

test("validate covers the schema keywords the release uses", () => {
  const s = registry["scene.wall.create"].params;
  assert.deepEqual(validate(s, { sceneId: "s", data: { c: [1, 2, 3, 4], door: 1 } }), []);
  assert.ok(validate(s, { sceneId: "s", data: {} }).length, "minProperties");
  assert.ok(validate(s, { data: { c: [1] } }).some((e) => /sceneId is missing/.test(e)));
  assert.ok(validate(s, { sceneId: "", data: { c: [1] } }).some((e) => /shorter/.test(e)));
  assert.ok(validate(registry["actor.ownership.set"].params, { actorId: "a", default: 7 }).some((e) => /one of/.test(e)));
  assert.deepEqual(validate(s, { sceneId: { $from: "x.scene.id" }, data: { c: [1, 2, 3, 4] } }), [], "placeholders pass");
});

test("every change file in world-changes/ passes lint", () => {
  const dir = path.join(ROOT, "world-changes");
  const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  assert.ok(files.length >= 1);
  for (const f of files) {
    const r = lint(JSON.parse(readFileSync(path.join(dir, f), "utf8")), { registry, rules, fileName: f });
    assert.deepEqual(r.errors, [], f);
  }
});

// ---------------------------------------------------------------- the run

test("game on or unknown stops the run before the helper starts", async () => {
  for (const game of ["on", "unknown"]) {
    const { run, log, world } = setup({}, { game });
    const r = await run(base([npc("a", "N")]));
    assert.equal(r.ok, false); assert.equal(r.stoppedAt, "game check");
    assert.equal(log.helperStarts, 0); assert.equal(world.calls.length, 0);
  }
});

test("a wrong version, login or world, or a loosened policy, stops before any write", async () => {
  const change = base([npc("a", "N")]);
  const a = setup(); a.world.info.module.version = "1.5.0";
  let r = await a.run(change);
  assert.equal(r.stoppedAt, "connection"); assert.match(r.errors[0], /1\.5\.0/); assert.equal(a.world.writes.length, 0);
  assert.equal(a.log.helperStops, 1, "the helper is stopped after a failed run too");
  const b = setup(); b.world.info.user.name = "Gamemaster";
  r = await b.run(change); assert.match(r.errors[0], /not the hidden Claude login/);
  const c = setup({ policy: { approve: [], deny: livePolicy.deny.filter((x) => x !== "actor.delete") } });
  r = await c.run(change); assert.match(r.errors[0], /policy.*actor\.delete/); assert.equal(c.world.writes.length, 0);
});

test("a lookup with no hit, or with two, stops before any write", async () => {
  for (const docs of [[], [{ name: "Inn" }, { name: "Inn" }]]) {
    const { run, world, log } = setup({ docs: { scene: docs } });
    const r = await run(base([
      npc("w", "Fine"),
      { id: "x", command: "scene.wall.create", params: { sceneId: { $id: { scene: "Inn" } }, data: { c: [0, 0, 10, 10] } } },
    ]));
    assert.equal(r.ok, false);
    assert.equal(r.stoppedAt, "x");
    assert.match(r.steps.find((s) => s.id === "x").error.message, docs.length ? /2 matches/ : /no match/);
    assert.equal(world.writes.length, 0, "the rehearsal stops it: nothing written");
    assert.equal(log.backups, 0);
  }
});

test("$from carries an id from a step that made something; a lookup can name a folder", async () => {
  const { run, world } = setup({ docs: { folder: [{ id: "fTrial", name: "World CLI trial", type: "Scene" }], scene: [{ id: "s1", name: "Sandbox Inn", flags: { world: { tutorial: true } } }] } });
  const r = await run(base([
    { id: "clone", command: "scene.clone", params: { sceneId: { $id: { scene: "Sandbox Inn" } }, patch: { name: "Trial Inn", folder: { $id: { folder: "World CLI trial", type: "Scene" } } } } },
    { id: "wall", command: "scene.wall.create", params: { sceneId: { $from: "clone.scene.id" }, data: { c: [0, 0, 100, 0] } } },
  ], { check: [{ read: "scene.wall.list", params: { sceneId: { $from: "clone.scene.id" } }, expect: { count: 1 } }] }));
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  const made = world.byName("scene", "Trial Inn")[0];
  assert.equal(made.folder, "fTrial");
  assert.equal(made._wall.length, 1);
  assert.equal(r.rehearsal.find((s) => s.id === "wall").status, "waits", "rehearsed when its turn comes");
  assert.equal(r.checks[0].ok, true);
});

test("an item comes from a compendium entry found by its exact name; the entry id is not taken for a thing on the actor", async () => {
  const packs = [
    { id: "wfrp4e-core.items", label: "Items", type: "Item", packageName: "wfrp4e-core", entries: [{ _id: "cRope", name: "Rope (10 yards)", type: "trapping" }, { _id: "cDagger", name: "Dagger", type: "weapon" }] },
    { id: "wfrp4e-core.talents", label: "Talents", type: "Item", packageName: "wfrp4e-core", entries: [{ _id: "cDagger2", name: "Dagger", type: "talent" }] },
  ];
  const { run, world } = setup({ packs, docs: { actor: [{ id: "aNpc", name: "Trial NPC", type: "npc" }] } });
  const step = (entry, where) => ({ id: "import", command: "actor.item.import-from-compendium",
    params: { actorId: { $id: { actor: "Trial NPC" } }, pack: "wfrp4e-core.items", entryId: { $id: { compendium: entry, ...where } } } });
  const r = await run(base([step("Rope (10 yards)", { pack: "wfrp4e-core.items" })], { check: [{ read: "actor.item.list", params: { actorId: { $id: { actor: "Trial NPC" } }, name: "Rope (10 yards)" }, expect: { count: 1 } }] }));
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  assert.deepEqual(world.find("actor", "aNpc")._item.map((i) => i.name), ["Rope (10 yards)"]);
  assert.deepEqual(r.steps[0].made, { family: "actor.item", id: world.find("actor", "aNpc")._item[0].id, parent: "aNpc" });
  assert.deepEqual(r.steps[0].targets.map((t) => t.family), ["actor"], "only the actor is a target");
  const two = await run(base([step("Dagger", { from: "wfrp4e-core" })]));
  assert.equal(two.ok, false);
  assert.match(JSON.stringify(two), /2 matches/);
  assert.equal(world.find("actor", "aNpc")._item.length, 1, "nothing made by the stopped run");
});

test("a step whose document is already there is skipped, so nothing is made twice", async () => {
  const { run, world } = setup({ docs: { actor: [{ id: "aOld", name: "Trial NPC", type: "npc", folder: null }] } });
  const r = await run(base([
    npc("npc", "Trial NPC"),
    { id: "own", command: "actor.ownership.set", params: { actorId: { $from: "npc.actor.id" }, default: 1 } },
  ]));
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  assert.equal(r.steps[0].status, "skipped");
  assert.equal(world.byName("actor", "Trial NPC").length, 1);
  assert.equal(world.find("actor", "aOld").ownership.default, 1, "$from of a skipped step still gives its id");
});

test("a step done before runs again when the document its $from names was made anew", async () => {
  const s = setup();
  const steps = (note) => [
    { ...npc("npc", "Trial NPC"), ...(note ? { note } : {}) },
    { id: "rope", command: "actor.item.create", params: { actorId: { $from: "npc.actor.id" }, data: { name: "Trial rope", type: "trapping" } } },
  ];
  let r = await s.run(base(steps()));
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  const first = s.world.byName("actor", "Trial NPC")[0];
  first.name = "(bin) Trial NPC";                               // as a bin would leave it
  r = await s.run(base(steps("made again from the stat block")));
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  assert.deepEqual(r.steps.map((x) => x.status), ["done", "done"], "the item step is not skipped for the old NPC");
  const second = s.world.byName("actor", "Trial NPC")[0];
  assert.notEqual(second.id, first.id);
  assert.deepEqual(second._item.map((i) => i.name), ["Trial rope"]);
  r = await s.run(base(steps("made again from the stat block")));
  assert.deepEqual(r.steps.map((x) => x.status), ["skipped", "skipped"], "and a third run makes nothing");
});

test("a step done before is skipped though it renamed what it looks up, or a later step took that away", async () => {
  const s = setup({ docs: { actor: [{ id: "aNpc", name: "Trial NPC", type: "npc", folder: null,
    _item: [{ id: "iWeapon", name: "Weapon", type: "trait" }, { id: "iArmour", name: "Armour", type: "trait" }] }] } });
  const item = (name) => ({ $id: { "actor.item": name, of: "Trial NPC" } });
  const actorId = { $id: { actor: "Trial NPC" } };
  const steps = [
    { id: "dagger", command: "actor.item.update", params: { actorId, itemId: item("Weapon"), patch: { name: "Weapon (Dagger)" } } },
    { id: "armour", command: "actor.item.update", params: { actorId, itemId: item("Armour"), patch: { system: { x: 1 } } } },
    { id: "no-armour", remove: { "actor.item": item("Armour"), of: "Trial NPC" } },
    { id: "second", command: "actor.item.create", params: { actorId, data: { name: "Weapon", type: "trait" } } },
  ];
  let r = await s.run(base(steps));
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  r = await s.run(base([...steps, { id: "last", command: "actor.update", params: { actorId, patch: { name: "Renamed NPC" } } }]));
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  assert.deepEqual(r.steps.map((x) => x.status), ["skipped", "skipped", "skipped", "skipped", "done"]);
  assert.deepEqual(s.world.find("actor", "aNpc")._item.map((i) => i.name), ["Weapon (Dagger)", "Weapon"], "the second Weapon is not renamed for the first");
});

test("a failing step stops the run, the report names what ran, and the mended file makes nothing twice", async () => {
  const s = setup({ docs: { journal: [{ id: "j1", name: "Trial Journal", folder: null, _page: [] }] } });
  const steps = [
    npc("npc", "Trial NPC"),
    { id: "page", command: "journal.page.create", params: { journalId: { $id: { journal: "Trial Journal" } }, data: { name: "Notes", type: "text", text: { content: "<p>A &amp; B</p>" } } } },
    { id: "bad", command: "actor.update", params: { actorId: { $from: "npc.actor.id" }, patch: { system: { x: 1 } } } },
    npc("after", "Never Made"),
  ];
  s.world.fail = (c, p) => (c === "actor.update" && !p.dryRun ? { code: "INTERNAL_ERROR", message: "stored differs", details: { paths: [{ path: "system.x" }] } } : null);
  let r = await s.run(base(steps));
  assert.equal(r.ok, false); assert.equal(r.stoppedAt, "bad");
  assert.deepEqual(r.steps.map((x) => x.status), ["done", "done", "failed"]);
  assert.equal(r.steps[2].error.code, "INTERNAL_ERROR");
  assert.equal(s.world.byName("actor", "Never Made").length, 0);
  s.world.fail = {};
  // the real write failed after its dry run passed: it may be half made, so the same step stops a rerun
  r = await s.run(base(steps));
  assert.equal(r.ok, false); assert.equal(r.stoppedAt, "bad");
  assert.match(r.steps[2].error.message, /half made/);
  assert.equal(s.world.calls.filter((c) => c.command === "actor.update" && !c.params.dryRun).length, 1, "not tried again");
  // mended in the file (here: a note saying what was checked), it runs, and nothing is made twice
  const mended = steps.map((x) => (x.id === "bad" ? { ...x, note: "read back: system.x was not stored; set it again" } : x));
  r = await s.run(base(mended));
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  assert.deepEqual(r.steps.map((x) => x.status), ["skipped", "skipped", "done", "done"]);
  assert.equal(s.world.byName("actor", "Trial NPC").length, 1);
  assert.equal(s.world.find("journal", "j1")._page.length, 1, "the page is not made twice");
});

test("a step that stops before writing (a $from typo) is mended and run again with no record in the way", async () => {
  const s = setup({ docs: { journal: [{ id: "j1", name: "Trial Journal", folder: null, _page: [] }] } });
  const steps = (path) => [
    { id: "made", command: "journal.create", params: { data: { name: "Stop Journal" } } },
    { id: "page", command: "journal.page.create", params: { journalId: { $from: path }, data: { name: "Notes", type: "text", text: { content: "<p>x</p>" } } } },
    npc("after", "After"),
  ];
  let r = await s.run(base(steps("made.journal.idx")));
  assert.equal(r.ok, false); assert.equal(r.stoppedAt, "page");
  assert.deepEqual(r.steps.map((x) => x.status), ["done", "failed"]);
  r = await s.run(base(steps("made.journal.id")));
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  assert.deepEqual(r.steps.map((x) => x.status), ["skipped", "done", "done"]);
  assert.equal(s.world.byName("journal", "Stop Journal").length, 1);
});

test("the backup is taken after the rehearsal and before the first write", async () => {
  const { run, log } = setup();
  const r = await run(base([npc("a", "N")]));
  assert.equal(r.ok, true);
  assert.equal(log.backups, 1);
  assert.equal(log.backupAtWrite, 0);
});

// ---------------------------------------------------------------- player characters (decision 8)

test("a player character not in pcs stops the run; Lambert (no owner, played from the GM login) too; a sandbox copy does not", async () => {
  const seed = { users: USERS, gmPlays: PARTY.gmPlays, docs: { actor: ACTORS } };
  for (const name of ["Gundrik Gimlisnev", "Miri Starling", "Lambert Georgroch"]) {
    const { run, world, log } = setup(seed);
    const r = await run(base([{ id: "rename", command: "actor.update", params: { actorId: { $id: { actor: name } }, patch: { name: `${name} X` } } }]));
    assert.equal(r.ok, false, name);
    assert.match(r.steps[0].error.message, /player character/);
    assert.equal(world.writes.length, 0); assert.equal(log.backups, 0, "stopped before the backup");
  }
  const { run, world } = setup(seed);
  const r = await run(base([{ id: "rename", command: "actor.update", params: { actorId: { $id: { actor: "Gundrik Gimlisnev (Tutorial)" } }, patch: { name: "Gundrik (Tutorial) X" } } }]));
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  assert.equal(world.find("actor", "aGundrikT").name, "Gundrik (Tutorial) X");
});

test("a sheet a sandbox copy was made from is guarded, owner or not (Lambert when nobody plays him from the GM login)", async () => {
  const actors = [...ACTORS, { id: "aLambertT", name: "Lambert (Tutorial)", type: "character", ownership: { default: 0 }, flags: { world: { tutorialCopy: true, tutorialOf: "aLambert" } } }];
  const { run, world } = setup({ users: USERS, gmPlays: "", docs: { actor: actors } });
  const r = await run(base([{ id: "rename", command: "actor.update", params: { actorId: { $id: { actor: "Lambert Georgroch" } }, patch: { name: "Lambert X" } } }]));
  assert.equal(r.ok, false); assert.match(r.steps[0].error.message, /Lambert Georgroch.*player character/);
  assert.equal(world.writes.length, 0);
  const s2 = setup({ users: USERS, gmPlays: "", docs: { actor: actors } });
  const r2 = await s2.run(base([{ id: "rename", command: "actor.update", params: { actorId: { $id: { actor: "Lambert (Tutorial)" } }, patch: { name: "Lambert (Tutorial) X" } } }]));
  assert.equal(r2.ok, true, JSON.stringify(r2.steps));
});

test("a PC named in pcs (with Dustin's word) goes through; a token of a PC on a map counts as touching it", async () => {
  const seed = { users: USERS, gmPlays: PARTY.gmPlays, docs: { actor: ACTORS, scene: [{ id: "s1", name: "Sandbox Inn" }] } };
  let s = setup(seed);
  let r = await s.run(base([{ id: "tok", command: "scene.token.create", params: { sceneId: "s1", data: { actorId: "aMiri", x: 0, y: 0 } } }]));
  assert.equal(r.ok, false); assert.match(r.steps[0].error.message, /Miri/);
  s = setup(seed);
  r = await s.run(base([{ id: "tok", command: "scene.token.create", params: { sceneId: "s1", data: { actorId: "aMiri", x: 0, y: 0 } } }], { pcs: ["Miri Starling"], pcsWord: { words: "put Miri on the test map", date: "2026-11-20" } }));
  assert.equal(r.ok, true, JSON.stringify(r.steps));
});

test("if the party cannot be read, the run stops", async () => {
  const { run, world } = setup({ docs: { actor: ACTORS } });
  delete world.settings["malus-narrator.gmPlays"];
  const r = await run(base([{ id: "a", command: "actor.update", params: { actorId: "aMarthe", patch: { name: "M" } } }]));
  assert.equal(r.ok, false); assert.match(r.steps[0].error.message, /party could not be read/);
});

// ---------------------------------------------------------------- bin, unbin, remove, restore

test("bin moves a document into the flagged Build bin folder, renamed, and unbin puts it back", async () => {
  const s = setup({ docs: { folder: [{ id: "fNpc", name: "NPCs", type: "Actor" }], actor: [{ id: "aM", name: "Marthe Kolb (old)", type: "npc", folder: "fNpc" }] } });
  let r = await s.run(base([{ id: "b", bin: { actor: "Marthe Kolb (old)", in: "NPCs" } }]));
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  const a = s.world.find("actor", "aM");
  const bin = s.world.db.folder.find((f) => f.name === BIN && f.type === "Actor");
  assert.ok(bin?.flags?.world?.buildBin, "the bin folder carries its flag");
  assert.equal(a.folder, bin.id);
  assert.equal(a.name, `${BIN_PREFIX}Marthe Kolb (old)`);
  assert.deepEqual({ ...a.flags.world.buildBin, at: "d" }, { name: "Marthe Kolb (old)", folder: "fNpc", by: "test", at: "d" });
  assert.ok(!s.world.writes.some((w) => /delete/.test(w.command)), "nothing deleted");
  r = await s.run(base([{ id: "b", bin: { actor: "Marthe Kolb (old)", in: "NPCs" } }]), "run", "2026-11-20-test-again.json");
  assert.equal(r.steps[0].status, "skipped", "binning twice is a no-op");
  const list = await binList(Object.assign(createEngine({ change: base([]), registry, rules, deps: s.deps }), { mode: "look" }));
  assert.deepEqual(list.map((x) => [x.family, x.was]), [["actor", "Marthe Kolb (old)"]]);
  r = await s.run(base([{ id: "u", unbin: { actor: "Marthe Kolb (old)" } }]), "run", "2026-11-20-test-unbin.json");
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  assert.equal(a.name, "Marthe Kolb (old)"); assert.equal(a.folder, "fNpc"); assert.equal(a.flags.world.buildBin, undefined);
});

test("the active scene is never binned, and a binned actor's tokens must be accounted for", async () => {
  const s = setup({ docs: { scene: [{ id: "s1", name: "Live", active: true, _token: [{ id: "t1", name: "Marthe", actorId: "aM" }] }], actor: [{ id: "aM", name: "Marthe", type: "npc" }] } });
  let r = await s.run(base([{ id: "b", bin: { scene: "Live" } }]));
  assert.match(r.steps[0].error.message, /active scene/);
  r = await s.run(base([{ id: "b", bin: { actor: "Marthe" } }]));
  assert.match(r.steps[0].error.message, /tokens.*leave.*remove/);
  r = await s.run(base([{ id: "b", bin: { actor: "Marthe" }, tokens: "remove" }]));
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  assert.equal(s.world.find("scene", "s1")._token.length, 0);
  assert.ok(s.files.has(`RUNS/2026-11-20-test-change/${r.runDir.split("/").pop()}/before/scene-s1.json`), "the scene was saved before its token went");
});

test("remove saves the whole parent first, warns when the DM kit names the id, and restore makes it again with a new id", async () => {
  const s = setup({ kitHits: [{ id: "w1", file: "dm-kit/foundry/doors-and-lights.md", line: 12 }], docs: { scene: [{ id: "s1", name: "Sandbox Inn", _wall: [{ id: "w1", c: [0, 0, 5, 5], door: 1 }, { id: "w2", c: [1, 1, 2, 2] }], _light: [{ id: "l1", x: 1, y: 1 }] }] } });
  const r = await s.run(base([{ id: "rm", remove: { "scene.wall": "w1", of: "Sandbox Inn" } }]));
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  const snap = s.files.get(`${r.runDir}/before/scene-s1.json`);
  assert.ok(snap, "parent saved");
  assert.deepEqual(snap.placeables.wall.map((w) => w.id), ["w1", "w2"]);
  assert.deepEqual(snap.placeables.light.map((w) => w.id), ["l1"]);
  const delAt = s.world.writes.findIndex((w) => w.command === "scene.wall.delete");
  assert.ok(delAt >= 0);
  assert.match(r.warnings.join(" "), /doors-and-lights\.md:12/);
  assert.deepEqual(s.world.find("scene", "s1")._wall.map((w) => w.id), ["w2"]);
  const back = await restoreRun({ runDir: r.runDir, registry, rules, policyJson, deps: s.deps });
  assert.equal(back.ok, true, JSON.stringify(back));
  const walls = s.world.find("scene", "s1")._wall;
  assert.equal(walls.length, 2);
  const again = walls.find((w) => w.id !== "w2");
  assert.notEqual(again.id, "w1");
  assert.deepEqual([again.c, again.door], [[0, 0, 5, 5], 1]);
  assert.match(back.steps[0].notes[0], /new id/);
});

test("restore patches back the fields an update changed and bins what a run made", async () => {
  const s = setup({ docs: { actor: [{ id: "aN", name: "NPC", type: "npc", system: { wounds: { value: 10, max: 12 } } }] } });
  const r = await s.run(base([
    { id: "u", command: "actor.update", params: { actorId: "aN", patch: { name: "NPC hurt", system: { wounds: { value: 3 }, extra: 1 } } } },
    { id: "m", command: "journal.create", params: { data: { name: "Trial Notes" } } },
  ]));
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  const back = await restoreRun({ runDir: r.runDir, registry, rules, policyJson, deps: s.deps });
  assert.equal(back.ok, true, JSON.stringify(back));
  const a = s.world.find("actor", "aN");
  assert.equal(a.name, "NPC"); assert.deepEqual(a.system, { wounds: { value: 10, max: 12 } });
  const j = s.world.byName("journal", `${BIN_PREFIX}Trial Notes`);
  assert.equal(j.length, 1, "what the run made goes to the bin, not deleted");
});

test("restorePatch deletes keys the step added and puts back the ones it changed", () => {
  assert.deepEqual(restorePatch({ name: "B", system: { a: 2, b: { c: 3 } } }, { name: "A", system: { a: 1 } }), { name: "A", system: { a: 1, b: { "-=c": null } } });
});

test("look writes nothing and rehearse sends only dry runs", async () => {
  const s = setup({ docs: { actor: [{ id: "aN", name: "NPC", type: "npc" }] } });
  const change = base([{ id: "u", command: "actor.update", params: { actorId: { $id: { actor: "NPC" } }, patch: { name: "N2" } } }]);
  let r = await s.run(change, "look");
  assert.equal(r.ok, true); assert.equal(r.steps[0].status, "would run"); assert.equal(r.steps[0].targets[0].name, "NPC");
  r = await s.run(change, "rehearse");
  assert.equal(r.ok, true); assert.equal(r.steps[0].status, "rehearsed");
  assert.equal(s.world.writes.length, 0);
  assert.ok(s.world.calls.some((c) => c.command === "actor.update" && c.params.dryRun === true));
  assert.equal(s.log.backups, 0);
});

test("read mode takes key=value params typed by the schema, so PowerShell needs no JSON quotes", () => {
  assert.deepEqual(parseReadArgs(registry, "actor.list", []), {});
  assert.deepEqual(parseReadArgs(registry, "actor.list", ["name=Marta Holz"]), { name: "Marta Holz" });
  assert.deepEqual(parseReadArgs(registry, "compendium.index", ["pack=wfrp4e-core.items", "name=Rope", "exact=true"]), { pack: "wfrp4e-core.items", name: "Rope", exact: true });
  assert.deepEqual(parseReadArgs(registry, "actor.list", ["name=123"]), { name: "123" }, "a string param stays a string");
  assert.deepEqual(parseReadArgs(registry, "actor.list", ['{"name":"Marta"}']), { name: "Marta" }, "one JSON argument still works (Git Bash)");
  assert.throws(() => parseReadArgs(registry, "actor.list", ["Holz"]), /not key=value/);
  assert.throws(() => parseReadArgs(registry, "actor.list", ["nmae=Marta"]), /no param "nmae"/);
  assert.throws(() => parseReadArgs(registry, "compendium.index", ["pack=p", "exact=yes"]), /true or false/);
});

test("read mode's list holds no command that changes things or acts on a screen", () => {
  for (const c of ["actor.update", "macro.execute", "setting.set", "system.reload", "scene.pull-users", "journal.show", "image.show", "canvas.pan", "chat.list", "combat.list", "scene.snapshot"]) assert.ok(!rules.reads.has(c), c);
  for (const c of ["actor.list", "actor.get", "scene.wall.list", "compendium.index", "world.references", "setting.get", "user.list"]) assert.ok(rules.reads.has(c), c);
});

test("nth picks one of several things of one name inside a document (the rehearsal sees them all, so every step on that name uses it); without it two stop the run", async () => {
  const items = () => [{ id: "iA1", name: "Armour", type: "trait", system: { specification: { value: "1" } } },
    { id: "iA2", name: "Armour", type: "trait", system: { specification: { value: "2" } } }, { id: "iW", name: "Weapon", type: "trait" }];
  const ref = (nth) => ({ $id: { "actor.item": "Armour", of: "Trial NPC", ...(nth === undefined ? {} : { nth }) } });
  const { run, world } = setup({ docs: { actor: [{ id: "aNpc", name: "Trial NPC", type: "npc", _item: items() }] } });
  const r = await run(base([
    { id: "extra", remove: { "actor.item": ref(1), of: "Trial NPC" } },
    { id: "value", command: "actor.item.update", params: { actorId: { $id: { actor: "Trial NPC" } }, itemId: ref(0), patch: { system: { specification: { value: "3" } } } } },
  ]));
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  assert.deepEqual(world.find("actor", "aNpc")._item.map((i) => [i.id, i.system?.specification?.value ?? null]), [["iA1", "3"], ["iW", null]]);
  const { run: run2 } = setup({ docs: { actor: [{ id: "aNpc", name: "Trial NPC", type: "npc", _item: items() }] } });
  const two = await run2(base([{ id: "value", command: "actor.item.update", params: { actorId: { $id: { actor: "Trial NPC" } }, itemId: ref(), patch: { system: { specification: { value: "3" } } } } }]));
  assert.equal(two.ok, false);
  assert.match(JSON.stringify(two), /2 matches/);
  const none = await run2(base([{ id: "x", remove: { "actor.item": ref(5), of: "Trial NPC" } }]));
  assert.match(JSON.stringify(none), /nth 5: 2 of that name/);
  assert.ok(lint(base([{ id: "x", remove: { "actor.item": { $id: { "actor.item": "Armour", of: "Trial NPC", nth: -1 } }, of: "Trial NPC" } }]), { registry, rules }).errors.some((e) => /"nth" is a whole number/.test(e)));
  assert.ok(lint(base([{ id: "x", command: "actor.update", params: { actorId: { $id: { actor: "Trial NPC", nth: 0 } }, patch: { name: "X" } } }]), { registry, rules }).errors.some((e) => /"nth" is for things inside/.test(e)));
});

test("entryType picks one of several entries of one name in one pack (Frenzy the trait, the talent and the psychology)", async () => {
  const packs = [{ id: "wfrp4e-core.items", label: "Items", type: "Item", packageName: "wfrp4e-core", entries: [
    { _id: "cFrP", name: "Frenzy", type: "psychology" }, { _id: "cFrT", name: "Frenzy", type: "talent" }, { _id: "cFrX", name: "Frenzy", type: "trait" }] }];
  const step = (extra) => ({ id: "import", command: "actor.item.import-from-compendium",
    params: { actorId: { $id: { actor: "Trial NPC" } }, pack: "wfrp4e-core.items", entryId: { $id: { compendium: "Frenzy", pack: "wfrp4e-core.items", ...extra } } } });
  const { run, world } = setup({ packs, docs: { actor: [{ id: "aNpc", name: "Trial NPC", type: "npc" }] } });
  const three = await run(base([step({})]));
  assert.equal(three.ok, false);
  assert.match(JSON.stringify(three), /3 matches .*name its entryType/);
  const r = await run(base([step({ entryType: "trait" })]));
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  assert.deepEqual(world.find("actor", "aNpc")._item.map((i) => [i.name, i.type]), [["Frenzy", "trait"]]);
  assert.ok(lint(base([step({ entryType: "" })]), { registry, rules }).errors.some((e) => /"entryType" is the entry's own type/.test(e)));
});

test("the map folder file: a place whose name begins another's passes its check, and a rerun after the move skips", async () => {
  const { mapFolderChange } = await import("../adventure/build-change.mjs");
  const places = ["The Made-up Toll", "The Made-up Toll, cellar"];
  const s = setup({ docs: {
    folder: [{ id: "fPlaces", name: "Places", type: "Scene", folder: null }],
    scene: places.map((name, i) => ({ id: `s${i}`, name, folder: "fPlaces" })),
  } });
  const prepare = places.map((place) => ({ scene: place, place, call: { action: "make", place, kind: "cave", go: false } }));
  const { change, file } = mapFolderChange({ pack: { slug: "made-up-toll", title: "The Made-up Toll Adventure" }, prepare, date: "2026-11-24" });
  let r = await s.run(change, "run", file);
  assert.equal(r.ok, true, JSON.stringify([r.steps, r.checks]));
  assert.deepEqual(r.checks.map((c) => c.ok), [true, true]);
  const title = s.world.byName("folder", "The Made-up Toll Adventure")[0];
  assert.equal(title.folder, "fPlaces");
  assert.ok(places.every((n) => s.world.byName("scene", n)[0].folder === title.id));
  r = await s.run(change, "run", file);
  assert.equal(r.ok, true, JSON.stringify([r.steps, r.checks]));
  assert.deepEqual(r.steps.map((x) => x.status), ["skipped", "skipped", "skipped", "skipped"]);
});
