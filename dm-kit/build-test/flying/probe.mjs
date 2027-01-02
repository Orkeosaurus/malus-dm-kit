// Flying mounts (#214): what Foundry does with a flying mount TODAY, read before the build changes it (brief
// project-files/briefs/flying-and-hops.md, "To read in Foundry before coding", questions 1 to 3; 4 is Build 2's). Run from the
// clone's top folder with Foundry up and nobody logged in but the hidden Claude login (Dustin's window may be open at the
// login page), both sound switches off:
//   node dm-kit/build-test/flying/probe.mjs             measures, puts everything back, bins what it made
//   node dm-kit/build-test/flying/probe.mjs --cleanup   bins what a stopped run left
// It changes no setting and no code. A sandbox copy rides a Core Pegasus in a fight on a scene of its own, and its player's
// window moves it: how far on the ground and 10 yards up, and what a wall does. INFO lines are the answers; FAIL only when
// the set-up broke. Every line is wanted back as printed.
import { sleep, info, fail, check, finish, inPage, playerWindow, J, begin, end, cleanup, makeSteed, startFight, fresh, drag, press, where } from "./fly-lib.mjs";

if (process.argv.includes("--cleanup")) { await end(await begin()); finish(); }
const T = await begin();
const pc = T.set.pc, W = playerWindow({ port: 9351, ready: "!!globalThis.MalusMoveLimit && !!globalThis.MalusSky && !!globalThis.MalusMount" });
try {
  const P = await makeSteed({ pc: pc.id, sheet: "Pegasus", c: 6, r: 20 });
  if (P.error) throw new Error(P.error);
  info(`the mount: ${J(P)}`);
  await W.open(pc.player);
  info(`${pc.player}'s window is in`);
  await fresh({ tokens: [pc.token], c: 5, r: 20, e: 0 });
  info(`Mount: ${await W.run(async ({ pc, id }) => MalusMount.press(game.actors.get(pc), "mount", { animal: id }), { pc: pc.id, id: P.id })}`);
  await sleep(2500);
  const both = [pc.token, P.token];
  check(await inPage((id) => !!game.actors.get(id).system.status.mount.mounted, pc.id), "set-up: the copy rides the Pegasus", await where(both));
  await startFight([pc.token]);
  const st = () => W.run((id) => { const t = game.scenes.active.tokens.get(id); return MalusMoveLimit.state(t); }, pc.token);
  info(`its move on the ground, as the move limit has it: ${J(await st())}`);

  // ---------- 1. how far ----------
  const go = async (what, { e = 0, sq, who = pc.token, r = 20, dr = 0, c = 3, ...more }) => {
    await fresh({ tokens: both, c, r, e });
    const d = await drag(W, who, sq, dr, more);
    await sleep(800);
    info(`1. ${what}: asked ${d.asked} yd, went ${d.went} yd${d.refused ? `; refused: ${d.refused}` : ""}; ${J({ e: d.e, constrain: d.constrain, threw: d.threw })}; both stand ${J((await where(both)).map((b) => [b.c, b.r, b.e]))}`);
    return d;
  };
  await go("on the ground, 24 squares (its Run, 48 yd)", { sq: 24 });
  await go("on the ground, 25 squares", { sq: 25 });
  info(`1. Fly: ${await press(W, pc.id, "flyup", P.token, "10")}; now ${J(await where(both))}`);
  info(`1. its move 10 yards up, as the move limit has it: ${J(await st())}`);
  const up24 = await go("10 yards up, 24 squares", { e: 10, sq: 24 });
  const up25 = await go("10 yards up, 25 squares (50 yd: past its Run, inside its Flight)", { e: 10, sq: 25 });
  const up50 = await go("10 yards up, 50 squares (100 yd: its Flight)", { e: 10, sq: 50 });
  await go("10 yards up, 51 squares", { e: 10, sq: 51 });
  await go("10 yards up, 50 squares, the rider's token moved by \"fly\"", { e: 10, sq: 50, action: "fly" });
  await go("10 yards up, 50 squares, the Pegasus's own token moved", { e: 10, sq: 50, who: P.token });
  await go("10 yards up, 50 squares, the Pegasus's own token moved by \"fly\"", { e: 10, sq: 50, who: P.token, action: "fly" });
  info(`1. THE ANSWER: a mount in the air ${up25.went >= 49 || up50.went >= 99 ? "is NOT held to its ground Run" : up24.went >= 47 ? "IS held to its ground Run" : "could not be read: see the lines above"}`);

  // ---------- walls ----------
  const wall = (what, more) => go(`a wall across the way, ${what}`, { c: 17, r: 5, sq: 6, ...more });
  await wall("on the ground", {});
  await wall("10 yards up", { e: 10 });
  await wall("10 yards up, by \"fly\" on the Pegasus's token", { e: 10, who: P.token, action: "fly" });
  await wall("10 yards up, the player's window asking to ignore walls", { e: 10, opts: { ignoreWalls: true, ignoreCost: false } });
  await wall("10 yards up, by the arrow keys' method, asking to ignore walls", { e: 10, opts: { ignoreWalls: true, ignoreCost: false }, method: "keyboard" });

  // ---------- 2. the path and its heights ----------
  await fresh({ tokens: both, c: 3, r: 20, e: 0 });
  await drag(W, pc.token, 3, 0);
  await press(W, pc.id, "flyup", P.token, "10");
  await drag(W, pc.token, 4, 0);
  await press(W, pc.id, "flyheight", P.token, "20");
  await drag(W, pc.token, 5, 0);
  for (const [who, id] of [["the rider", pc.token], ["the Pegasus", P.token]]) {
    info(`2. ${who}'s recorded path (3 squares on foot, up to 10, 4 squares, up to 20, 5 squares): ${J(await W.run((id) => { const t = game.scenes.active.tokens.get(id), h = [...(t.movementHistory ?? [])], m = t.measureMovementPath(h);
      return h.map((w, i) => ({ x: w.x, y: w.y, e: w.elevation, a: w.action, explicit: w.explicit, d: Math.round((m.waypoints?.[i]?.backward?.distance ?? 0) * 10) / 10, spaces: m.waypoints?.[i]?.backward?.spaces })); }, id))}`);
  }
  const move = await W.run((id) => { const m = game.scenes.active.tokens.get(id).movement ?? {}; const cut = (s) => ({ distance: s?.distance, cost: s?.cost, n: s?.waypoints?.length, last: s?.waypoints?.at?.(-1) ?? null });
    return { keys: Object.keys(m), origin: m.origin, destination: m.destination, method: m.method, passed: cut(m.passed), pending: cut(m.pending), history: { recorded: cut(m.history?.recorded), unrecorded: cut(m.history?.unrecorded) } }; }, pc.token);
  info(`2. a move as the hooks get it: ${J(move).slice(0, 2500)}`);

  // ---------- 3. Flight on a PC's own sheet ----------
  const fl = await inPage(async (id) => {
    const a = game.actors.get(id), sleep = window.__fl.sleep, traits = () => a.items.filter((i) => /^flight/i.test(i.name)).map((i) => ({ name: i.name, spec: i.system.specification?.value ?? null, flags: i.flags?.wfrp4e ?? null, disabled: i.system.disabled ?? null }));
    const ef = (await fromUuid("Compendium.wfrp4e-core.items.Item.9wmmln3DunIqGXM2")).effects.contents[0], data = ef.convertToApplied(), had = new Set(a.effects.map((e) => e.id));
    foundry.utils.mergeObject(data, { duration: { value: 1, units: "rounds" } });
    await CONFIG.ActiveEffect.documentClass.create([data], { parent: a });
    await sleep(3000);
    const made = a.effects.find((e) => !had.has(e.id) && /flight/i.test(e.name));
    const on = { ag: a.system.characteristics.ag.value, traits: traits(), effect: made ? { id: made.id, name: made.name, duration: made.duration, start: made.start ?? null, temporary: made.isTemporary } : null, allowance: MalusMoveLimit.state(window.__fl.scene().tokens.find((t) => t.actorId === id)) };
    return on;
  }, pc.id, 60000);
  info(`3. the Flight spell's effect on the copy for 1 Round: ${J(fl)}`);
  const rounds = await inPage(async (id) => {
    const a = game.actors.get(id), c = game.combats.find((c) => c.getFlag("world", "flyingTest")), out = [], look = (at) => out.push({ at, round: c.round, traits: a.items.filter((i) => /^flight/i.test(i.name)).length, effect: a.effects.filter((e) => /flight/i.test(e.name)).map((e) => ({ remaining: e.duration?.remaining ?? null, expired: e.duration?.expired ?? null, label: e.duration?.label ?? null })) });
    look("before");
    for (let i = 0; i < 3; i++) { await c.nextRound(); await window.__fl.sleep(3500); look(`a Round on (${i + 1})`); }
    return out;
  }, pc.id, 60000);
  info(`3. as the Rounds go by: ${J(rounds)}`);
  await inPage(async (id) => { const a = game.actors.get(id); for (const e of a.effects.filter((e) => /flight/i.test(e.name))) await e.delete(); await window.__fl.sleep(1000); const left = a.items.filter((i) => /^flight/i.test(i.name)); if (left.length) await a.deleteEmbeddedDocuments("Item", left.map((i) => i.id)); return left.length; }, pc.id);

  // ---------- 4. the owned sheets a flying mount can come from (the "steed" line) ----------
  const sheets = await inPage(async () => {
    const out = [], want = /pegasus|gr[iy]ff?on|gryph|hippogr|wyvern|manticore|riding horse|warhorse/i;
    for (const p of game.packs.filter((p) => p.documentName === "Actor" && /^wfrp4e-/.test(p.collection))) {
      const all = [...await p.getIndex({ fields: ["type"] })], hits = all.filter((e) => want.test(e.name));
      if (!hits.length) { if (/zoo|core/.test(p.collection)) out.push({ pack: p.collection, sheets: all.length, hits: 0 }); continue; }
      for (const e of hits.slice(0, 8)) {
        const d = (await p.getDocument(e._id)).toObject();
        out.push({ pack: p.collection, name: d.name, type: d.type, size: d.system?.details?.size?.value, move: d.system?.details?.move?.value, hit: d.system?.details?.hitLocationTable?.value, excluded: d.system?.excludedTraits?.length ?? null,
          traits: d.items.filter((i) => i.type === "trait" && /trained|flight|skittish|size/i.test(i.name)).map((i) => `${i.name}|${i.system?.specification?.value ?? ""}|${(d.system?.excludedTraits ?? []).includes(i._id) || i.system?.disabled ? "off" : "on"}|fx ${i.effects?.length ?? 0}`) });
      }
    }
    return out;
  }, null, 60000);
  for (const x of sheets) info(`4. a sheet: ${J(x)}`);

  // ---------- how Foundry decides about walls, for the build (names and the lines that speak of them) ----------
  const src = await W.run(() => {
    const classes = { Token: foundry.canvas.placeables.Token, TokenDocument: foundry.documents.TokenDocument, TokenLayer: foundry.canvas.layers.TokenLayer }, re = /ignoreWalls|unconstrainedMovement|_getDragConstrainOptions|testCollision|checkCollision/;
    return Object.entries(classes).map(([n, k]) => { const l = String(k).split("\n"); return { n, lines: l.length, hits: l.map((x, i) => (re.test(x) ? `${i}: ${x.trim().slice(0, 170)}` : null)).filter(Boolean).slice(0, 40) }; });
  });
  for (const s of src) info(`walls in ${s.n} (${s.lines} lines): ${s.hits.length ? `\n       ${s.hits.join("\n       ")}` : "none"}`);
  info(`the movement actions and whether they stop at walls: ${J(await W.run(() => Object.fromEntries(Object.entries(CONFIG.Token.movement.actions).map(([k, v]) => [k, { walls: v.walls ?? null, measure: v.measure ?? null, teleport: v.teleport ?? null }]))))}`);
} catch (e) { fail("the probe stopped", String(e?.stack ?? e).slice(0, 600)); }
finally {
  await W.close();
  await end(T);
}
info("then: the sound switches back on (test-beds.mjs --switch on, test-fight-sounds.mjs --switch on) unless another test follows");
finish();
