// The turn sheet says who an NPC is Engaged with (issue #133): the real test in Foundry, for the PC step. Run from the
// clone's top folder with Foundry up, no player in the game and no music, after the push is in, the hidden login reloaded
// (node dm-kit/panel/claude-login.mjs) and every GM window too (reload-gm.mjs --if-stale):
//   node dm-kit/build-test/engaged/test-turn-sheet.mjs           every check, then the sandbox reset
//   node dm-kit/build-test/engaged/test-turn-sheet.mjs --keep    no sandbox reset at the end
// Run it TWICE: with a Gamemaster window open (the engine runs there, covered) and with none (it runs in the hidden Claude
// login). Its first INFO line says which of the two this run was.
// In the sandbox only: fight-lib's fight on the hub (a sandbox copy a player owns against "Test Bandit"). The engine is quiet
// (its lines stay in Foundry, no DM turn), the round end too, and the dice are set, so nobody is hurt. The doors are tried
// with stand-ins that are never put on the map.
//   1  beside each other with no blow yet: in reach, Engaged with nobody
//   2  a PC's blow: the sheet under its own result line names the PC
//   3  the NPC's next Turn, a Round on: still named; a full Round with no blow: nobody
//   4  a token drawn elsewhere, as a covered window has it: the sheet goes by where it stands
//   5  one empty square between: not Engaged, and not "in reach" on the sheet
//   6  a fighter on a door's own line and one beside it: in reach, whoever is asked first; a shut door between: not
//   7  back to the start
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { F, sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart } from "../fight-engine/fight-lib.mjs";

const KEEP = process.argv.includes("--keep");
const J = (x) => JSON.stringify(x);
const N_BUILD = (await import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator/npc.js")).href)).BUILD;

// ---------- 0. the table ----------
const { prevScene, st: engine } = await ready();
const here = await inPage(() => ({ npc: globalThis.MalusNPC?.BUILD ?? null, self: game.user.name, activeGM: game.users.activeGM?.name ?? null }));
info(`the engine runs in the window of ${engine.user}: this run is the one ${engine.user === "Claude" ? "with NO Gamemaster window" : "WITH a Gamemaster window"}`);
check(here.npc === N_BUILD, `0. this login runs ${N_BUILD}`, here.npc);
if (here.npc !== N_BUILD) finish();
if (here.activeGM !== here.self) { console.log(`FAIL Foundry's active GM is ${here.activeGM}, not this login: the round end runs there and would tell the DM`); process.exit(1); }
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before the test changes anything", bk);
} catch (e) { console.log(`FAIL world backup: ${e.message}`); process.exit(1); }
const before = await campaign();
const setup = await setupFight();
if (setup.error) { fail("0. set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const PC = setup.pc.token.split(/\s*\(/)[0].trim(), FOE = setup.foe.name;       // the sheet leaves "(Tutorial)" out of a PC's name
info(`the fight: ${setup.pc.token} (${setup.pc.weaponName}) against ${FOE}, on ${setup.hub}`);
const combatId = await inPage(() => game.combats.find((c) => c.getFlag("world", "fightTest"))?.id ?? null);

const look = () => ev(`MalusFight.ask("look", ${J({ target: FOE })})`, 20000);   // the bandit as the engine's window sees it
const named = (sheet) => new RegExp(`Engaged with: ${PC}\\.`).test(sheet ?? "");
const nobody = (sheet) => /Engaged with: nobody\./.test(sheet ?? "");
const near = (sheet) => new RegExp(`${PC} 0(?: yd)? \\(in reach\\)`).test(sheet ?? "");
// one Round forward on the test's fight, the round end's pass waited for, and the tracker put on the bandit's Turn
const nextTurn = () => inPage(async ({ id, foe }) => {
  const c = game.combats.get(id), R = globalThis.MalusRoundEnd, ended = c.round;
  await c.nextRound();
  await window.__ft.sleep(3000);
  for (let i = 0; i < 160 && R && !R.passes().some((p) => p.combatId === id && p.round === ended && p.done); i++) await window.__ft.sleep(500);
  await c.update({ turn: c.turns.findIndex((t) => t.tokenId === foe) });
  await window.__ft.sleep(1500);
  return { round: c.round, up: c.combatant?.name ?? null };
}, { id: combatId, foe: setup.foe.token }, 150000);

async function checks() {
  let l = await look();
  info(`1. ${l.sheet}`);
  if (l.late?.length) info(`1. drawn late in the engine's window: ${J(l.late)}`);
  check(l.canvas === true, "1. the engine's window has the hub drawn, so its walls count", l);
  check(near(l.sheet) && nobody(l.sheet), `1. ${FOE} beside ${PC}, no blow yet: in reach, Engaged with nobody`, l.sheet);

  // 2. the PC's own roll, as the gold button makes it, its dice set to miss; the bandit's defence set too
  await ev(`MalusFight.ask("force", ${J([{ roll: 20 }])})`, 15000);
  const t0 = Date.now() - 500;
  const swing = await inPage(async ({ pc, on }) => {
    const C = game.actors.get(pc.id), w = C.items.get(pc.weapon), prep = await MalusFight.prepare(C, w, on, { button: true });
    if (prep.why) return { error: prep.why };
    const t = await C.setupWeapon(w, { skipDialog: true, targets: prep.targets, fields: { rollMode: "publicroll" } });
    t.preData.roll = 94;
    await t.roll();
    return { roll: t.result?.roll };
  }, { pc: setup.pc, on: FOE }).catch((e) => ({ error: e.message }));
  if (swing.error) { fail(`2. ${PC}'s blow was rolled`, swing.error); return; }
  let line = null;
  for (let i = 0; i < 90 && !line; i++) {
    await sleep(1000);
    line = ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((x) => x.at >= t0).map((x) => x.text).find((x) => x.includes(` attacked ${FOE} (`)) ?? null;
  }
  info(`2. ${String(line ?? "(no line)").replace(F.TAG, "").trim()}`);
  const own = (line ?? "").split("\n").find((x) => x.startsWith(`${FOE}: Wounds`)) ?? null;
  check(!!own, `2. the result line carries ${FOE}'s turn sheet (its Turn is next)`, line);
  check(named(own) && near(own), `2. and that sheet says it is Engaged with ${PC}, in reach`, own);
  l = await look();
  check(named(l.sheet), "2. so does the sheet made a moment later", { sheet: l.sheet, record: l.record, round: l.round });

  // 4. drawn elsewhere: the prepared x and y three squares off, the stored place untouched (read at once, then put back)
  const drawn = await inPage(({ foe }) => {
    const t = window.__ft.hub().tokens.get(foe), s = t.parent.grid.size, was = [t.x, t.y];
    try { t.x = was[0] + 3 * s; return { moved: t.x !== t._source.x, sheet: MalusNPC.turnSheet(t) }; } finally { [t.x, t.y] = was; }
  }, { foe: setup.foe.token });
  info(`4. ${J(drawn)}`);
  check(drawn.moved && named(drawn.sheet) && near(drawn.sheet), `4. ${FOE} drawn three squares off: its sheet still goes by where it stands`, drawn);

  // 3. the next Turn, and the Round after
  let r = await nextTurn();
  l = await look();
  info(`3. Round ${r.round}, ${r.up}'s Turn: ${l.sheet}`);
  check(r.up === FOE && named(l.sheet) && near(l.sheet), `3. on its next Turn the sheet still names ${PC}`, { r, sheet: l.sheet });
  r = await nextTurn();
  l = await look();
  check(nobody(l.sheet) && near(l.sheet), "3. a full Round with no blow between them: Engaged with nobody, still in reach", { r, sheet: l.sheet });

  // 5. one empty square between: the ruling's record is there, the reach is not
  await inPage(({ id, pc, foe }) => { const hub = window.__ft.hub(); return MalusNPC.noteMelee(hub.tokens.find((t) => t.actorId === pc), hub.tokens.get(foe), null, game.combats.get(id)); },
    { id: combatId, pc: setup.pc.id, foe: setup.foe.token });
  const gone = await inPage(async ({ pc, foe }) => {
    const hub = window.__ft.hub(), s = hub.grid.size, p = hub.tokens.find((t) => t.actorId === pc), f = hub.tokens.get(foe), was = { x: f._source.x, y: f._source.y };
    const col = Math.round(p._source.x / s), row = Math.round(p._source.y / s), R = hub.dimensions.sceneRect;
    const clear = (x, y) => x >= R.x && y >= R.y && x + s <= R.x + R.width && y + s <= R.y + R.height
      && !hub.tokens.some((o) => o.id !== f.id && Math.abs(o._source.x - x) < s && Math.abs(o._source.y - y) < s);
    for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 1], [-2, 1], [2, -1], [-2, -1], [2, 2], [-2, -2], [2, -2], [-2, 2]]) {
      const x = (col + dx) * s, y = (row + dy) * s;
      if (!clear(x, y)) continue;
      await window.__ft.place(f, x, y);
      await window.__ft.sleep(1500);
      const n = hub.tokens.get(foe);
      if (Math.abs(n._source.x - x) < 2 && Math.abs(n._source.y - y) < 2) return { was, at: [dx, dy] };
    }
    return { was, error: `no free square two off from ${p.name}` };
  }, { pc: setup.pc.id, foe: setup.foe.token });
  if (gone.error) info(`5. NOT CHECKED: ${gone.error}`);
  else {
    l = await look();
    info(`5. ${J(gone.at)} squares off: ${l.sheet}`);
    check(nobody(l.sheet) && !/in reach/.test(l.sheet) && new RegExp(`${PC} [23] yd \\(walk`).test(l.sheet), "5. one empty square between: Engaged with nobody, and a step away on the sheet", l.sheet);
    await inPage(async ({ foe, was }) => { await window.__ft.place(window.__ft.hub().tokens.get(foe), was.x, was.y); await window.__ft.sleep(1500); return true; }, { foe: setup.foe.token, was: gone.was });
    l = await look();
    check(named(l.sheet) && near(l.sheet), `5. back beside ${PC} inside the Round: Engaged again`, l.sheet);
  }

  // 6. the doors of the hub: a stand-in on the door's own line and one on the square beside it, then one each side of it
  const doors = await inPage(() => {
    const hub = window.__ft.hub(), s = hub.grid.size, back = CONFIG.Canvas.polygonBackends.move, out = [];
    const at = (id, x, y) => ({ id, parent: hub, x, y, width: 1, height: 1, elevation: 0 });
    const mid = (t) => ({ x: t.x + s / 2, y: t.y + s / 2 }), raw = (a, b) => !!back.testCollision(mid(a), mid(b), { type: "move", mode: "any" });
    for (const w of hub.walls.filter((x) => x.door && x.ds !== CONST.WALL_DOOR_STATES.OPEN)) {
      const [x1, y1, x2, y2] = w.c, flat = y1 === y2;
      if ((!flat && x1 !== x2) || Math.hypot(x2 - x1, y2 - y1) !== s) continue;    // one square wide, on the grid
      const a = Math.min(x1, x2), b = Math.min(y1, y2);
      if (a % s || b % s) continue;
      const on = flat ? at("on", a, b - s / 2) : at("on", a - s / 2, b), by = flat ? at("by", a - s, b) : at("by", a, b - s);
      const one = at("one", a, b), other = flat ? at("other", a, b - s) : at("other", a - s, b);
      out.push({ door: w.id, raw: [raw(on, by), raw(by, on)], line: [MalusNPC.inReach(on, by), MalusNPC.inReach(by, on)], shut: [MalusNPC.inReach(one, other), MalusNPC.inReach(other, one)] });
    }
    return out;
  });
  const oneWay = doors.filter((d) => d.raw[0] !== d.raw[1]);
  info(`6. ${doors.length} shut doors tried; Foundry's own wall test answers one way only at ${oneWay.length} of them`);
  check(oneWay.length > 0, "6. the hub has a door where the December fault shows", doors.slice(0, 6));
  check(oneWay.every((d) => d.line[0] && d.line[1]), "6. there a fighter on the door's line and the one beside it are in reach of each other, whoever is asked", oneWay.filter((d) => !d.line[0] || !d.line[1]));
  check(doors.length > 0 && doors.every((d) => !d.shut[0] && !d.shut[1]), "6. a shut door between two neighbours still keeps them apart", doors.filter((d) => d.shut[0] || d.shut[1]));
}

const quiet = (on) => ev(`(async () => { if (globalThis.MalusRoundEnd) MalusRoundEnd.quiet = ${on}; if (globalThis.MalusRounds) MalusRounds.hold = ${on}; await MalusFight.ask("force", []); return MalusFight.ask("quiet", ${on}); })()`, 20000);
try {
  await quiet(true);
  await sleep(1500);
  await checks();
} catch (e) { fail("the checks ran to their end", e?.stack ?? e?.message ?? String(e)); }
finally { await quiet(false).catch(() => info("WARNING: the engine may still be quiet or hold set dice: reload its window (F5)")); }

// ---------- 7. back to the start ----------
await backToStart(prevScene, { keep: KEEP });
const now = await campaign();
const moved = before.filter((b) => { const n = now.find((x) => x.id === b.id); return !n || n.wounds !== b.wounds || n.adv !== b.adv || n.items !== b.items; });
check(!moved.length, "7. the campaign's PCs are untouched (Wounds, Advantage, items as before)", moved.map((b) => b.name));
finish();
