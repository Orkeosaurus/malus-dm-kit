// Creatures a spell calls up, Build 1 (issue #176, brief project-files/briefs/summoning.md, "How to check it worked", its
// PC checks 1 to 9 and the four things to read in Foundry). Run from the clone's top folder with no player in the game,
// after the push is in, every GM window reloaded (reload-gm.mjs) and the bridge restarted
// (node dm-kit/build-test/resume-rule/restart-bridge.mjs: do_lines.py reads "> Do: summon"):
//   node dm-kit/build-test/magic/test-summoning.mjs           every check, then the clean-up and the sandbox reset
//   node dm-kit/build-test/magic/test-summoning.mjs --keep    the same, without the reset at the end
//   node dm-kit/build-test/magic/test-summoning.mjs --cleanup bins this test's own scene (nothing deleted)
// Silent while the world setting "Background sounds" is off (../background-sounds/test-beds.mjs --switch off).
// Beside it: test-areas.mjs, test-magic-lines.mjs, test-pc-casting.mjs, test-pc-praying.mjs, ../mounts/test-mounted-fights.mjs,
// ../move-limit/test-move-limit.mjs, ../hands/ and ../sandbox/test-check.mjs (check 10).
// In the sandbox only: a free block of the hub, the copy and the "Test Bandit" of ../fight-engine's set-up (the NPC caster,
// Willpower 60, spells from the owned packs at a Casting Number of 0), one more Human to strike at, three more to raise; and
// a scene of its own, "zz Summoning test" (outdoors, flag world.summonTest), for the clock and the steed. The sandbox's own
// clock is moved, and the sandbox reset puts it back. No DM turn is spent (every line is kept quiet).
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { FOE, sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart, freeBlock } from "../fight-engine/fight-lib.mjs";
import { TARGET, j, rx, waitFor, dmState, doLine, ask, askF, askT, lineMark, linesSince, castsSince, sameBuild, pv,
  inPlayer, openPlayer, closePlayer, pressGold, casterOf, putTarget, keepOf, putBack, warns } from "./pc-lib.mjs";
import { clearHub, routinesBack, stand, fight, endFight, overRound, steps, boxes, giveItem } from "./hub-lib.mjs";

const mod = (f) => import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator", f)).href);
const E = await mod("summon-engine.js");
const BUILD = /export const BUILD = "([^"]+)"/.exec((await import("node:fs")).readFileSync("dm-kit/voice/foundry-module/malus-narrator/summon.js", "utf8"))?.[1] ?? null;
const KEEP = process.argv.includes("--keep"), FIELD = "zz Summoning test";
const DEAD = ["Test Dead 1", "Test Dead 2", "Test Dead 3"], MINE = [TARGET, ...DEAD], COLS = 9, ROWS = 5;

const binField = () => inPage(async () => {
  const folder = game.folders.find((f) => f.type === "Scene" && f.name === "Build bin") ?? (await Folder.create({ name: "Build bin", type: "Scene" })), out = [];
  for (const s of game.scenes.filter((x) => x.getFlag("world", "summonTest") && !x.getFlag("world", "buildBin"))) {
    if (s.active) { out.push(`"${s.name}" is the active scene: activate another and run --cleanup again`); continue; }
    await s.update({ name: `(bin) ${s.name}`, folder: folder.id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by: "test-summoning.mjs", at: new Date().toISOString().slice(0, 10) } });
    out.push(`binned "${s.name}"`);
  }
  return out;
});
if (process.argv.includes("--cleanup")) { info(j(await binField())); finish(); }

// ---------- 0. the table and the build ----------
const { prevScene } = await ready();
const before = await campaign();
await sameBuild();
const summons = () => ask("summons");
const st0 = await summons().catch((e) => ({ error: e.message }));
check(st0?.build === BUILD, `0. the table's window runs ${BUILD}`, st0?.build ?? st0);
check((await ev("globalThis.MalusSummon?.build ?? null")) === BUILD, "0. this login runs the same summoning");
if (st0?.build !== BUILD) finish();
const dm0 = await dmState();
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before the test changes anything", bk);
} catch (e) { fail("0. world backup", e.message); finish(); }
const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc, PC = setup.pc.token;
info(`the NPC caster: ${FOE}; the copy: ${PC}, played by ${C.player ?? "nobody"}, on ${setup.hub}`);

// ---------- helpers ----------
// a cast by the DM's line, its d100 set; -> the answer. tests: the d100s of the Tests that follow (control, Charm Animal)
async function line(text, { die = 5, tests = [] } = {}) {
  const n0 = await lineMark();
  await ask("force", [{ roll: die }]);
  await askT("force", tests);
  await ask("line", { text, mode: "tutorial" });
  const said = await waitFor(async () => { const l = await linesSince(n0); return l.length ? l.join("\n") : null; }, 60000);
  await ask("force", []); await askT("force", []);
  await sleep(1000);                      // what the table wrote reaches this window
  return said ?? "(no answer)";
}
const records = async () => (await summons()).records;
const toldSince = async (t0) => (await summons()).lines.filter((l) => l.at >= t0).map((l) => l.text);
const fightLines = async (t0) => (await askF("state")).lines.filter((l) => l.at >= t0).map((l) => l.text);
const endAll = async () => { for (const r of await records()) info(`put away: ${await ask("summon", { op: "end", who: r.caster, spell: r.spell }).catch((e) => e.message)}`); };
// every token a record names, as the map has it now
const look = (rec) => inPage(({ ids }) => {
  const c = game.combats.find((c) => c.getFlag("world", "fightTest")), all = game.scenes.contents.flatMap((s) => s.tokens.contents);
  return ids.map((id) => all.find((t) => t.id === id)).filter(Boolean).map((t) => { const cb = c?.combatants.find((x) => x.tokenId === t.id); return { id: t.id, name: t.name, x: t._source.x, y: t._source.y, side: t.disposition, linked: t.actorLink, hidden: t.hidden, gone: !!t.flags?.world?.malusState?.gone,
    prone: !!t.actor?.hasCondition?.("prone"), dead: !!t.actor?.hasCondition?.("dead"), w: t.actor?.system?.status?.wounds?.value, owners: Object.entries(t.actor?.ownership ?? {}).filter(([k, v]) => k !== "default" && v === 3 && !game.users.get(k)?.isGM).map(([k]) => game.users.get(k)?.name ?? k),
    flag: t.flags?.["malus-narrator"]?.summon ?? null, sheet: t.actor?.name, traits: (t.actor?.itemTypes?.trait ?? []).filter((i) => !i.system.disabled).map((i) => i.name), ini: cb?.initiative ?? null, out: cb ? !!cb.defeated : null }; });
}, { ids: rec.tokens.map((t) => t.id) });
const squares = (toks) => new Set(toks.map((t) => `${t.x},${t.y}`)).size;
const cond = (name, k, on = true) => inPage(async ({ name, k, on }) => { const t = game.scenes.active.tokens.find((x) => x.name === name); await (on ? t.actor.addCondition(k) : t.actor.removeCondition(k)); return !!t.actor.hasCondition(k); }, { name, k, on });
const whole = (names) => inPage(async ({ names }) => { for (const n of names) { const a = window.__ft.hub().tokens.find((t) => t.name === n)?.actor; if (!a) continue;
  for (const k of ["unconscious", "prone", "dead"]) if (a.hasCondition(k)) await a.removeCondition(k, 20); await a.update({ "system.status.wounds.value": a.system.status.wounds.max }); } return true; }, { names });
const boost = (uuid, wp) => inPage(async ({ uuid, wp }) => { const a = fromUuidSync(uuid), c = a.system.characteristics.wp, was = a._source.system.characteristics.wp.modifier ?? 0; await a.update({ "system.characteristics.wp.modifier": was + wp - c.value }); return { was, bonus: a.system.characteristics.wp.bonus, int: a.system.characteristics.int.bonus }; }, { uuid, wp });
// what the last cast of that spell rolled: SL, and the system's own overcast columns (probe 1)
const lastCast = (spell) => inPage(({ spell }) => { const t = game.messages.contents.map((m) => m.system?.test).filter((t) => t?.item?.name === spell).at(-1); return t ? { sl: Number(t.result.SL), roll: t.result.roll, overcast: JSON.parse(JSON.stringify(t.result.overcast ?? null)), wom: game.settings.settings.has("wfrp4e-wom.overcasting") ? game.settings.get("wfrp4e-wom", "overcasting") : "no such setting" } : null; }, { spell });
const clockTo = (hour) => inPage(async ({ hour }) => { const c = MalusNPC.clockNow(), want = hour / 24 * c.day; await game.time.advance(Math.round(((want - c.into) % c.day + c.day) % c.day)); await window.__ft.sleep(2500); return MalusNPC.clockNow().into / 3600; }, { hour });
const LESSER = E.rowOf("Manifest Lesser Daemon").from, SWARMS = E.rowOf("Creeping Menace").from;
const owned = async (names) => JSON.parse(await inPage(async ({ names }) => String(await game.macros.getName("Scene Maker").execute({ args: { action: "summon", op: "owned", names } })), { names })).names;

let keepC = null, spotC = null, hub = null, player = false, blk = null, fieldId = null, wpWas = null;
try {
  await askF("quiet", true); await askT("quiet", true);
  await ev("(MalusRoundEnd.quiet = true, globalThis.MalusRounds && (MalusRounds.hold = true), true)");
  keepC = await keepOf(C.id);
  spotC = await inPage(({ pc }) => { const t = window.__ft.hub().tokens.find((x) => x.name === pc); return { x: t.x, y: t.y }; }, { pc: PC });
  await ask("dropCasts", { actorId: C.id });
  if ((await records()).length) { info("creatures of an earlier run stand yet: put away first"); await endAll(); }
  hub = await clearHub([PC, FOE, ...MINE]);
  if (hub.names.length) info(`hidden for the test: ${hub.names.join(", ")}`);
  blk = await freeBlock(COLS, ROWS);
  if (blk.error) throw new Error(blk.error);
  await putTarget();
  await inPage(async ({ names }) => { const hub = window.__ft.hub(), miss = names.filter((n) => !hub.tokens.some((t) => t.name === n));
    if (miss.length) await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: miss.map((n) => ({ name: "Human", as: n, at: "centre", hidden: true, side: "hostile" })) } });
    for (let i = 0; i < 40 && names.some((n) => !hub.tokens.some((t) => t.name === n)); i++) await window.__ft.sleep(250); return true; }, { names: DEAD }, 120000);
  const foe = await boost(setup.foe.uuid, 60);
  const kit = {};
  for (const s of ["Raise Dead", "Reanimate", "Manifest Lesser Daemon", "Creeping Menace"]) kit[s] = await giveItem(setup.foe.uuid, s, "spell", { system: { cn: { value: 0 }, memorized: { value: true } } });
  for (const [n, as] of [["Channelling", "Channelling (Dhar)"], ["Charm Animal", null]]) kit[as ?? n] = await giveItem(setup.foe.uuid, n, "skill", { system: { advances: { value: 20 } } }, as);
  check(Object.values(kit).slice(0, 4).every(Boolean) && foe.bonus === 6, "set-up: the packs gave the four spells, Willpower 60", { kit, foe });
  await inPage(async ({ n }) => { await window.__ft.hub().tokens.find((t) => t.name === n).update({ disposition: 1 }); return true; }, { n: TARGET });

  // ---------- 1. an NPC's Raise Dead in a fight ----------
  let off = await stand(blk, { [FOE]: [0, 2], [TARGET]: [5, 2], [PC]: [0, 0] });
  if (off.length) fail("1. set-up: everyone on their square", off);
  await fight([FOE, TARGET]);
  let t0 = Date.now(), said = await line(`> Cast: ${FOE}, Raise Dead at ${TARGET}`), got = await lastCast("Raise Dead");
  info(`1. ${said}`);
  info(`probe 1. the system's overcast of Raise Dead: ${j(got)}`);
  let rec = (await records())[0], want = E.countOf(E.rowOf("Raise Dead"), { sl: got?.sl }, 0).all;
  check(rec?.state === "rising" && rec.n === want && /rise/.test(said), `1. they are announced for the end of the Round, ${want} by the spell's SL`, { rec, said });
  let r = await overRound();
  rec = (await records())[0];
  let toks = rec ? await look(rec) : [];
  info(`1. ${(await toldSince(t0)).join(" | ")}`);
  check(r.done && toks.length === want && toks.every((t) => t.prone && !t.linked && !t.hidden && t.side === -1), "1. at the Round's end that many Skeletons lie Prone on the map, on their caster's side, each with a sheet of its own", { n: toks.length, first: toks[0] });
  check(squares(toks) === toks.length, "1. each on a square of its own", toks.map((t) => [t.name, t.x, t.y]));
  check(toks.every((t) => t.ini !== null && t.ini === toks[0]?.ini), "1. all are on the tracker at one Initiative", toks.map((t) => t.ini));
  const turns = await steps();
  check(turns.filter((n) => /^Skeleton/.test(n ?? "")).length === 1 && turns.includes(TARGET), "1. the tracker gives the group one turn a Round", turns);
  await inPage(async ({ ids }) => { const hub = window.__ft.hub(); for (const id of ids) await hub.tokens.get(id).actor.removeCondition("prone"); return true; }, { ids: toks.map((t) => t.id) });
  const four = toks.slice(0, 4).map((t) => t.name);
  off = await stand(blk, Object.fromEntries(four.map((n, i) => [n, [[4, 2], [6, 2], [5, 1], [5, 3]][i]])));
  if (off.length) info(`1. not on their square: ${off.join("; ")}`);
  await steps(four[0]);
  t0 = Date.now();
  await ev(`(() => { MalusFight.ask("attack", ${j({ line: `> Attack: the Skeletons of ${FOE} on ${TARGET}`, mode: "tutorial" })}).catch(() => {}); return true; })()`);
  said = await waitFor(async () => (await fightLines(t0)).find((l) => /strikes? at/.test(l)) ?? null, 90000);
  info(`1. ${said}`);
  check(new RegExp(`${rx(FOE)}'s Skeletons strike at ${rx(TARGET)}: 4 blows`).test(said ?? "") && (await fightLines(t0)).length === 1, "1. one line makes all in reach strike, and one line tells it", { said, all: (await fightLines(t0)).length });
  // probe 4 is read on the daemon (5); here: their caster falls
  t0 = Date.now();
  await cond(FOE, "unconscious");
  await waitFor(async () => !(await records()).length, 20000);
  await sleep(1500);
  toks = await look(rec);
  check(!(await records()).length && toks.length === want && toks.every((t) => t.dead && t.prone && !t.hidden && t.flag?.remains), "1. their caster falls: all collapse at once and stay as remains", { left: await records(), toks: toks.map((t) => [t.name, t.dead, t.hidden]) });
  check(toks.every((t) => t.out === true), "1. and they are out of the fight on the tracker", toks.map((t) => t.out));
  info(`1. ${(await toldSince(t0)).join(" | ")}`);
  await endFight();
  await whole([FOE, TARGET]);

  // ---------- 4. Reanimate ----------
  const bones = toks.map((t) => t.id);
  await inPage(async ({ ids }) => { const hub = window.__ft.hub(); await hub.deleteEmbeddedDocuments("Token", ids.filter((id) => hub.tokens.get(id))); return true; }, { ids: bones });   // this test's own remains: bones a Reanimate would raise too
  off = await stand(blk, { [FOE]: [0, 2], [TARGET]: [8, 0], [DEAD[0]]: [3, 1], [DEAD[1]]: [4, 3], [DEAD[2]]: [6, 2], [PC]: [2, 4] });
  if (off.length) fail("4. set-up: everyone on their square", off);
  for (const n of [...DEAD, PC]) await cond(n, "dead");
  const said1 = [await doLine(`> Do: summon rites ${DEAD[1]}`), await doLine(`> Do: summon bodies 2 skeletons at ${TARGET}`)];
  check(said1.every((s) => /^ok/.test(s)), "4. the DM's lines take Morr's rites and the bodies described", said1);
  said = await line(`> Cast: ${FOE}, Reanimate`);
  got = await lastCast("Reanimate");
  info(`4. ${said}`);
  info(`probe 1. the system's overcast of Reanimate: ${j(got?.overcast)}`);
  rec = (await records())[0];
  toks = rec ? await look(rec) : [];
  const names = toks.map((t) => t.name).sort();
  check(toks.length === 4 && names.filter((n) => /^Zombie Test Dead [13]$/.test(n)).length === 2 && names.filter((n) => /Skeleton/.test(n)).length === 2, "4. two of the dead rise as Zombies and the two described as Skeletons; the one given the rites does not", { names, said });
  check(toks.filter((t) => /Zombie/.test(t.name)).every((t) => t.prone), "4. they rise Prone", toks.map((t) => [t.name, t.prone]));
  check(new RegExp(`${rx(PC)}[^.]* dead in its range`).test(said) && /summon raise/.test(said) && !names.some((n) => n.includes(PC)), "4. the copy, dead too, is named and not raised", said);
  const up = await doLine(`> Do: summon raise ${PC}`);
  info(`4. ${up}`);
  rec = (await records())[0];
  check(/^ok: /.test(up) && (await look(rec)).some((t) => t.name.includes(PC)), "4. until the DM's line does it", up);
  const sheetC = await inPage(({ id }) => ({ dead: game.actors.get(id).hasCondition("dead") ? true : false, type: game.actors.get(id).type }), { id: C.id });
  check(sheetC.dead && sheetC.type === "character", "4. the copy's own sheet is untouched", sheetC);
  await endAll();
  await inPage(async ({ ids }) => { const hub = window.__ft.hub(); await hub.deleteEmbeddedDocuments("Token", ids.filter((id) => hub.tokens.get(id))); return true; }, { ids: rec.tokens.map((t) => t.id) });
  await inPage(async ({ pc, id }) => { const hub = window.__ft.hub(); let t = hub.tokens.find((x) => x.actorId === id); if (!t) return "no token"; const st = { ...(t.flags?.world?.malusState ?? {}) }; delete st.gone; await t.update({ hidden: false, "flags.world.malusState": foundry.data?.operators?.ForcedReplacement ? new foundry.data.operators.ForcedReplacement(st) : st }); return pc; }, { pc: PC, id: C.id });
  await whole([PC, FOE]);

  // ---------- 5. Manifest Lesser Daemon ----------
  const daemons = await owned(LESSER);
  info(`5. owned Lesser Daemons: ${daemons.join(", ") || "none"}`);
  if (!daemons.length) fail("5. no owned Lesser Daemon sheet", LESSER);
  else {
    await stand(blk, { [FOE]: [2, 2], [TARGET]: [8, 0], [PC]: [0, 4] });
    said = await line(`> Cast: ${FOE}, Manifest Lesser Daemon, bring ${daemons[0]}`, { tests: [98, 2] });   // the daemon's Willpower, then the caster's Channelling
    info(`5. ${said}`);
    rec = (await records())[0];
    check(/it obeys/.test(said) && rec?.hold === "order", "5. won: it waits for its one command", { said, rec });
    toks = await look(rec);
    const order = [await doLine(`> Do: summon order ${toks[0]?.name}, guard the door`), await doLine(`> Do: summon done ${toks[0]?.name}`)];
    await sleep(1500);
    toks = await look(rec);
    check(order.every((s) => /^ok/.test(s)) && !(await records()).length && toks.every((t) => t.gone || t.hidden), "5. its command noted, carried out, and it is gone", { order, toks });
    said = await line(`> Cast: ${FOE}, Manifest Lesser Daemon, bring ${daemons[0]}`, { tests: [2, 98] });
    info(`5. ${said}`);
    rec = (await records())[0];
    toks = rec ? await look(rec) : [];
    check(new RegExp(`It attacks ${rx(FOE)} first`).test(said) && rec?.hold === "feral" && toks[0]?.side !== -1, "5. lost: it is nobody's friend and goes for its summoner first", { said, side: toks[0]?.side });
    const zero = await inPage(async ({ id }) => { const t = window.__ft.hub().tokens.get(id), a = t.actor, was = a.effects.map((e) => e.name), n = game.messages.size; await a.update({ "system.status.wounds.value": 0 }); await window.__ft.sleep(3000);
      return { traits: a.itemTypes.trait.filter((i) => /^(Unstable|Daemonic)/.test(i.name)).map((i) => i.name), before: was, after: a.effects.map((e) => e.name), wounds: a.system.status.wounds.value, cards: game.messages.contents.slice(n).map((m) => String(m.content).replace(/<[^>]+>/g, " ").slice(0, 120)), there: !!window.__ft.hub().tokens.get(id) }; }, { id: toks[0]?.id ?? "" }).catch((e) => e.message);
    info(`probe 4. what the system does by itself at 0 Wounds (Unstable, Daemonic): ${j(zero)}`);
    await sleep(1500);
    check(!(await records()).length, "5. destroyed, its spell is over", await records());
  }

  // ---------- 6. Creeping Menace ----------
  const vermin = await owned(SWARMS);
  if (!vermin.length) fail("6. no owned sheet for a swarm", SWARMS);
  else {
    const low = await boost(setup.foe.uuid, 20);              // Willpower Bonus 2: two Rounds
    await whole([FOE, TARGET, DEAD[0]]);
    await inPage(async ({ n }) => { const t = window.__ft.hub().tokens.find((x) => x.name === n), st = { ...(t.flags?.world?.malusState ?? {}) }; delete st.gone; await t.update({ hidden: false, "flags.world.-=malusState": null }); return !!t; }, { n: DEAD[2] }).catch(() => {});
    await stand(blk, { [FOE]: [0, 2], [TARGET]: [4, 2], [DEAD[1]]: [7, 2], [PC]: [0, 0] });
    await whole([DEAD[1]]);
    await fight([FOE, TARGET, DEAD[1]]);
    t0 = Date.now();
    said = await line(`> Cast: ${FOE}, Creeping Menace on ${TARGET}, bring ${vermin[0]}`);
    info(`6. ${said}`);
    rec = (await records())[0];
    toks = rec ? await look(rec) : [];
    check(toks.length === 1 && toks[0].traits.some((n) => /^Swarm/.test(n)) && /Engaged with its target at once/.test(said), `6. one swarm (${toks[0]?.name}) is on its target at once, with the Swarm trait`, { said, toks, wpb: low.bonus });
    const eng = await inPage(({ n }) => MalusNPC.engagedWith(window.__ft.hub().tokens.find((t) => t.name === n)).map((t) => t.name), { n: TARGET });
    check(eng.includes(toks[0]?.name), "6. and Engaged with it", eng);
    t0 = Date.now();
    await inPage(async ({ n }) => { const c = game.combats.find((c) => c.getFlag("world", "fightTest")); for (let i = 0; i < 6 && c.combatant?.name !== n; i++) { await c.nextTurn(); await window.__ft.sleep(500); } return c.combatant?.name; }, { n: toks[0]?.name });
    said = await waitFor(async () => (await fightLines(t0)).find((l) => /Their turn is done/.test(l)) ?? null, 60000);
    info(`6. ${said}`);
    check(/strikes? at Test Target: 1 blow/.test(said ?? ""), "6. its turn is played by code, and the tracker goes on", said);
    await askT("force", [1]);
    const sent = await doLine(`> Do: summon send ${FOE} at ${DEAD[1]}`);
    await askT("force", []);
    info(`6. ${sent}`);
    const to = await inPage(({ n }) => window.__ft.hub().tokens.find((t) => t.name === n).id, { n: DEAD[1] });
    check(/^ok: .*Charm Animal/.test(sent) && (await records())[0]?.tokens?.[0]?.target === to, "6. the caster's Charm Animal Test sends it at another", { sent, rec: (await records())[0]?.tokens });
    for (let i = 0; i < 3 && (await records()).length; i++) await overRound();
    toks = await look(rec);
    check(!(await records()).length && toks.every((t) => t.gone || t.hidden), "6. gone when its Rounds are over", toks);
    await endFight();
    await boost(setup.foe.uuid, 60);
  }

  // ---------- 2. a player's Raise Dead, 3. whose they are ----------
  wpWas = (await boost(C.uuid, 60)).was;
  const mine = { raise: await giveItem(C.uuid, "Raise Dead", "spell", { system: { cn: { value: 0 }, memorized: { value: true }, range: { value: "20" } } }), steed: await giveItem(C.uuid, "Shadowsteed", "spell", { system: { cn: { value: 0 }, memorized: { value: true } } }), mount: await giveItem(C.uuid, "Summon Mount", "spell", { system: { cn: { value: 0 }, memorized: { value: true } } }) };
  const magick = await inPage(({ id }) => game.actors.get(id).itemTypes.skill.some((s) => s.name === "Language (Magick)"), { id: C.id }) || await giveItem(C.uuid, "Language", "skill", { system: { advances: { value: 25 } } }, "Language (Magick)");
  check(!!mine.raise && !!magick, "2. set-up: the copy knows Raise Dead and Language (Magick)", { mine, magick });
  await whole([TARGET, PC]);
  off = await stand(blk, { [PC]: [0, 2], [TARGET]: [6, 2], [FOE]: [8, 4] });
  if (off.length) fail("2. set-up: everyone on their square", off);
  await fight([PC, TARGET]);
  await openPlayer(C.player); player = true;
  check((await pv("globalThis.MalusSummon?.build ?? null")) === BUILD, "2. the player's window runs the same summoning");
  const { cast } = casterOf(C, () => null);
  t0 = Date.now() - 500;
  r = await cast(mine.raise, 5, { target: null });
  let labels = await inPlayer(() => MalusMagic.offers().map((o) => o.label));
  info(`2. the player's buttons: ${j(labels)}`);
  check(r.card?.state === "owed" && labels.some((x) => /^Raise Dead: click where they rise/.test(x)), "2. the gold button asks for a place, never for a target", { state: r.card?.state, labels });
  await pressGold("Raise Dead: click where they rise");
  await sleep(1000);
  const mouse = (c, row, kind = "pointermove") => inPlayer(async ({ x, y, kind }) => {
    if (!window.__arPan) { window.__arPan = true; canvas.pan({ x, y, scale: 0.8 }); await new Promise((r) => setTimeout(r, 500)); }
    const p = canvas.clientCoordinatesFromCanvas({ x, y }), view = canvas.app.view ?? canvas.app.canvas;
    view.dispatchEvent(new PointerEvent(kind, { clientX: p.x, clientY: p.y, button: 0, bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 200));
    return MalusMapPoint.picking();
  }, { x: blk.x + (c + 0.5) * blk.gs, y: blk.y + (row + 0.5) * blk.gs, kind });
  await mouse(3, 2); await mouse(3, 2, "pointerdown");
  await waitFor(async () => (await castsSince(t0)).at(-1)?.state === "applied", 20000);
  await overRound();
  rec = (await records())[0];
  toks = rec ? await look(rec) : [];
  check(toks.length > 0 && toks.length === rec?.n && toks.every((t) => t.side === 1 && t.prone), "2. they rise at the Round's end near the spot, on the copy's side", { rec, toks: toks.map((t) => [t.name, t.x, t.y, t.side]) });
  check(toks.every((t) => t.owners.length === 1 && t.owners[0] === C.player), "2. each is lent to the copy's player (probe 2)", toks.map((t) => t.owners));
  // 3. a lent creature is nobody's character
  const pcs = await inPage(async ({ ids }) => { const P = await import("/modules/malus-narrator/party.js"), hub = window.__ft.hub(); return ids.map((id) => hub.tokens.get(id)).map((t) => ({ pc: P.isPC(t.actor), npcPC: MalusNPC.isPCToken(t), looks: Object.keys(t.flags?.world ?? {}).filter((k) => /look|mask|stranger/i.test(k)) })); }, { ids: toks.map((t) => t.id) });
  check(pcs.every((x) => !x.pc && !x.npcPC && !x.looks.length), "3. a creature lent to a player is no player character to code: no token look either", pcs);
  const strips = await inPlayer(() => [...document.querySelectorAll('[id^="malus-"] *')].filter((e) => !e.children.length && /strip|fortune|food/i.test(e.className?.baseVal ?? e.className ?? "") && /Skeleton/.test(e.textContent)).map((e) => e.textContent.trim()).slice(0, 5));
  check(!strips.length, "3. no strip, food or Fortune line names one of them", strips);
  // their turn: standing up, the walls of a Run, the refusals
  await steps(toks[0]?.name);
  labels = await inPlayer(() => MalusMagic.offers().map((o) => o.label));
  info(`2. on their turn: ${j(labels)}`);
  check(labels.some((x) => /stand up/.test(x)) && labels.some((x) => /target a foe/.test(x)), "2. on their turn their player has a button to stand them up and one to attack with all", labels);
  await pressGold("stand up");
  await sleep(2000);
  check((await look(rec)).every((t) => !t.prone), "2. they stand");
  const refusals = [await doLine(`> Move: ${toks[0]?.name} to ${TARGET}`)];
  t0 = Date.now();
  await askF("attack", { line: `> Attack: ${toks[0]?.name} on ${TARGET}`, mode: "tutorial" }).catch(() => {});
  refusals.push((await fightLines(t0)).join(" "));
  check(refusals.every((s) => /player's to move and strike with/.test(s)), "2. the DM's > Move: and > Attack: of one of them are refused", refusals);
  await pressGold(": done");
  await sleep(1500);
  await steps(PC); await overRound(); await steps(toks[0]?.name);      // a turn of theirs with a Move unspent
  // probe: tell which are still up; one is dragged a square, then past its Run
  const drag = (id, yards) => inPlayer(async ({ id, yards }) => { const t = canvas.scene.tokens.get(id), from = { x: t.x, y: t.y }; await t.move([{ x: t.x + yards * 50, y: t.y }], { method: "dragging", constrainOptions: { ignoreWalls: true } }).catch(() => {}); await new Promise((r) => setTimeout(r, 1500)); return Math.round((t._source.x - from.x) / 50); }, { id, yards });
  await warns();
  const d1 = await drag(toks[0]?.id, 2), d2 = await drag(toks[0]?.id, 60), w = await warns();
  check(d1 === 2 && d2 === 0, "2. their player drags one, and is refused past its Run", { d1, d2, w });
  await whole([TARGET]);
  const near = toks.slice(0, 3).map((t) => t.name);
  await stand(blk, { [near[0]]: [5, 2], [near[1]]: [7, 2], ...(near[2] ? { [near[2]]: [6, 1] } : {}) });
  const aimAt = (name) => inPlayer(({ name }) => { const t = canvas.tokens.placeables.find((x) => x.name === name); for (const o of [...game.user.targets]) o.setTarget(false, { releaseOthers: false }); t?.setTarget(true, { releaseOthers: true }); return !!t; }, { name });
  await aimAt(TARGET);
  await sleep(800);
  t0 = Date.now();
  const alone = await inPlayer(async ({ id, foe }) => { const a = canvas.scene.tokens.get(id).actor, w = a.itemTypes.weapon.find((x) => x.system.isEquipped) ?? a.itemTypes.weapon[0] ?? a.itemTypes.trait.find((x) => x.system.rollable?.damage); const t = await (w.type === "trait" ? a.setupTrait(w, { skipDialog: true }) : a.setupWeapon(w, { skipDialog: true })); await t?.roll(); return { weapon: w?.name, rolled: t?.result?.roll ?? null, foe }; }, { id: toks[0]?.id, foe: TARGET }).catch((e) => e.message);
  said = await waitFor(async () => (await fightLines(t0)).at(-1) ?? null, 40000);
  info(`2. one alone (${j(alone)}): ${said}`);
  check(new RegExp(rx(near[0])).test(said ?? ""), "2. one of them attacks from its own sheet", { alone, said });
  await sleep(1500);
  await aimAt(TARGET);
  labels = await inPlayer(() => MalusMagic.offers().map((o) => o.label));
  t0 = Date.now();
  info(`2. ${j(labels)}: ${await pressGold(`attack ${TARGET}`)}`);
  said = await waitFor(async () => (await fightLines(t0)).find((l) => /strikes? at/.test(l)) ?? null, 90000);
  info(`2. ${said}`);
  check(new RegExp(`Skeletons? .*strikes? at ${rx(TARGET)}: ${near.length - 1} blow`).test(said ?? "") || new RegExp(`Skeletons strike at ${rx(TARGET)}: ${near.length - 1} blows`).test(said ?? ""), "2. the button makes the others in reach strike, all in one line", { said, near });
  await inPage(({ id }) => game.actors.get(id).addCondition("unconscious").then(() => true), { id: C.id });
  await waitFor(async () => !(await records()).length, 20000);
  await sleep(2000);
  toks = await look(rec);
  check(!(await records()).length && toks.every((t) => t.dead && !t.owners.length), "2. the copy falls: all of them collapse, and none is the player's any more (probe 2)", { left: await records(), toks: toks.map((t) => [t.name, t.dead, t.owners]) });
  await endFight();
  await inPage(async ({ ids }) => { const hub = window.__ft.hub(); await hub.deleteEmbeddedDocuments("Token", ids.filter((id) => hub.tokens.get(id))); return true; }, { ids: toks.map((t) => t.id) });
  await whole([PC, FOE, TARGET]);

  // ---------- 8. a sunrise with the caster on another map; 7. the steed ----------
  await stand(blk, { [FOE]: [0, 2], [PC]: [0, 4] });
  await clockTo(20);
  await line(`> Cast: ${FOE}, Raise Dead`);
  const night = (await records())[0];
  check(!!night && night.state === "here", "8. out of a fight they rise at once", night);
  fieldId = await inPage(async ({ name }) => { let s = game.scenes.find((x) => x.getFlag("world", "summonTest") && !x.getFlag("world", "buildBin"));
    s ??= await Scene.create({ name, width: 2400, height: 1600, padding: 0, backgroundColor: "#6f7a52", tokenVision: false, navigation: false, grid: { type: CONST.GRID_TYPES.SQUARE, size: 100, distance: 2, units: "yd" }, flags: { world: { tutorial: true, summonTest: true, sceneMaker: { place: name } } } });
    await s.activate(); await window.__ft.sleep(3000); return s.id; }, { name: FIELD }, 60000);
  const ctok = await inPage(async ({ sid, id }) => { const s = game.scenes.get(sid), a = game.actors.get(id), have = s.tokens.find((t) => t.actorId === id); if (have) return have.id; const td = await a.getTokenDocument({ x: 1000, y: 800, hidden: false }, { parent: s }); const [t] = await s.createEmbeddedDocuments("Token", [td.toObject()]); return t.id; }, { sid: fieldId, id: C.id });
  await waitFor(() => pv(`globalThis.canvas?.scene?.id === ${j(fieldId)}`), 30000);
  await sleep(3000);
  t0 = Date.now() - 500;
  r = await cast(mine.steed, 5, { target: null });
  labels = await inPlayer(() => MalusMagic.offers().map((o) => o.label));
  if (r.card?.state === "owed") info(`7. ${await pressGold("Shadowsteed")}`);
  await waitFor(async () => (await records()).some((x) => x.key === "shadowsteed"), 20000);
  const ride = (await records()).find((x) => x.key === "shadowsteed");
  check(!!ride?.steed, "7. Shadowsteed: a steed of the copy's own stands beside them", { card: r.card?.state, labels, ride });
  const steed = await inPage(({ id }) => { const a = game.actors.get(id); return a ? { name: a.name, dark: a.itemTypes.trait.filter((i) => !i.system.disabled).map((i) => i.name), beside: game.scenes.active.tokens.some((t) => t.actorId === id && !t.hidden) } : null; }, { id: ride?.steed ?? "" });
  check(!!steed?.beside && ["Ethereal", "Fear", "Dark Vision"].every((n) => steed.dark.some((x) => x.startsWith(n))), "7. by night it has its dark traits", steed);
  const mounted = await inPlayer(async ({ id, steed }) => { const pc = game.actors.get(id), said = await MalusMount.press(pc, "mount", { animal: steed }); await new Promise((r) => setTimeout(r, 2500)); return { said, on: pc.system.status.mount.mounted }; }, { id: C.id, steed: ride?.steed });
  check(mounted.on === true, "7. they ride it by the panel's Mount", mounted);
  t0 = Date.now();
  const h = await clockTo(6.5);
  await waitFor(async () => !(await records()).length, 30000);
  await sleep(2500);
  info(`7. at ${h}: ${(await toldSince(t0)).join(" | ")}`);
  const fell = await inPage(({ id, steed }) => ({ mounted: game.actors.get(id).system.status.mount.mounted, prone: !!game.actors.get(id).hasCondition("prone"), steed: game.actors.get(steed)?.name ?? null, on: game.scenes.active.tokens.some((t) => t.actorId === steed && !t.hidden) }), { id: C.id, steed: ride?.steed ?? "" });
  check(!fell.mounted && !fell.on && /^\(bin\)/.test(fell.steed ?? "(bin)") && (fell.prone || /falls|thrown|Dodge|Athletics/i.test((await toldSince(t0)).join(" "))), "7. past 06:00 it is gone and its rider falls; its sheet is in the Build bin", fell);
  toks = await look(night);
  check(!(await records()).length && toks.length === night.tokens.length && toks.every((t) => t.dead), "8. the sun came up over the Skeletons on the other map too: all of them are remains", { left: (await records()).map((x) => x.spell), toks: toks.map((t) => [t.name, t.dead]) });
  await inPage(async ({ ids }) => { const hub = window.__ft.hub(); await hub.deleteEmbeddedDocuments("Token", ids.filter((id) => hub.tokens.get(id))); return true; }, { ids: toks.map((t) => t.id) });
  await inPage(async ({ id }) => { const a = game.actors.get(id); for (const k of ["prone", "unconscious"]) if (a.hasCondition(k)) await a.removeCondition(k, 10); await a.update({ "system.status.wounds.value": a.system.status.wounds.max }); await MalusTests.dropOwed({ actor: a }); return true; }, C);
  // Summon Mount waits for the DM's animal
  r = await cast(mine.mount, 5, { target: null });
  if (r.card?.state === "owed") await pressGold("Summon Mount");
  await waitFor(async () => (await records()).some((x) => x.key === "summon mount"), 20000);
  const wait0 = (await records()).find((x) => x.key === "summon mount");
  check(wait0?.state === "animal", "7. Summon Mount waits for the DM's animal", { wait0, card: r.card?.state });
  const horse = await doLine(`> Do: summon animal ${PC}, Riding Horse`);
  info(`7. ${horse}`);
  check(/^ok: .*Riding Horse/.test(horse) && !!(await records()).find((x) => x.key === "summon mount")?.steed, "7. and the DM's line brings it", horse);
  await endAll();
  await closePlayer(); player = false;
  void ctok;

  // ---------- 9. a Necromancer on demand ----------
  await inPage(async () => { await window.__ft.hub().activate(); await window.__ft.sleep(3000); return true; });
  const had = await boxes();
  const made = await inPage(async () => String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: window.__ft.hub().name, who: [{ name: "Necromancer", as: "Test Necromancer", career: 3, at: "centre", hidden: true, side: "hostile" }] } })), null, 180000);
  info(`9. ${made}`);
  const nec = await inPage(async () => { await window.__ft.sleep(1500); const t = window.__ft.hub().tokens.find((t) => t.name === "Test Necromancer"), a = t?.actor; return a ? { careers: a.itemTypes.career.map((i) => `${i.name} (${i.system.level?.value}${i.system.current?.value ? ", current" : ""})`), spells: a.itemTypes.spell.map((i) => `${i.name} CN ${i.system.cn.value}`), skills: a.itemTypes.skill.filter((i) => i.system.advances.value > 0).map((i) => `${i.name} ${i.system.total?.value}`), talents: a.itemTypes.talent.map((i) => i.name), wp: a.system.characteristics.wp.value, wounds: a.system.status.wounds } : null; });
  check(!!nec && nec.careers.length === 3 && nec.spells.some((s) => /^Raise Dead/.test(s)) && nec.skills.some((s) => /^Channelling/.test(s)), "9. a Necromancer of the third career level: its careers, skills and spells on the sheet", nec);
  const open = (await boxes()).filter((t) => !had.includes(t) && !/\bMCP\b/.test(t));
  check(!open.length, "9. no window opened by itself (probe 3)", open);
  if (nec) { await inPage(async () => { await window.__ft.hub().tokens.find((t) => t.name === "Test Necromancer").update({ hidden: false }); return true; }); said = await line("> Cast: Test Necromancer, Raise Dead"); info(`9. ${said}`); check(/against \d+/.test(said), "9. > Cast: rolls it", said); }
  await endAll();

  const dm1 = await dmState();
  check(!dm1.busy && dm1.count === dm0.count, "10. none of this gave the sandbox DM a turn", { dm0, dm1 });
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e?.message ?? e));
} finally {
  if (player) await closePlayer();
  await ask("force", []).catch(() => {}); await askT("force", []).catch(() => {});
  await endAll().catch((e) => info(`the summoned at the end: ${e?.message ?? e}`));
  await inPage(async () => { const hub = window.__ft.hub(); if (game.scenes.active?.id !== hub.id) { await hub.activate(); await window.__ft.sleep(3000); } return true; }).catch(() => {});
  await endFight().catch(() => {});
  await ask("dropCasts", { actorId: C.id }).catch(() => []);
  await inPage(async ({ id }) => (await MalusTests.dropOwed({ actor: game.actors.get(id) })).length, C).catch(() => 0);
  if (wpWas !== null) await inPage(async ({ id, was }) => { await game.actors.get(id).update({ "system.characteristics.wp.modifier": was }); return true; }, { id: C.id, was: wpWas }).catch((e) => fail("the copy's Willpower put back", String(e?.message ?? e)));
  if (keepC) info(`the copy put back: ${j(await putBack(keepC))}`);
  if (spotC) await inPage(async ({ id, at }) => { const t = window.__ft.hub().tokens.find((x) => x.actorId === id); if (!t) return "no token"; if (t.hidden) await t.update({ hidden: false }); return window.__ft.place(t, at.x, at.y); }, { id: C.id, at: spotC }).catch(() => {});
  if (hub) await routinesBack(hub.kept).catch((e) => fail("the hub's people have their routines back", String(e?.message ?? e)));
  // this test's own tokens, and what its spells left on the hub
  const gone = await inPage(async ({ names }) => { const hub = window.__ft.hub(), ids = hub.tokens.filter((t) => names.includes(t.name) || t.name === "Test Necromancer" || t.flags?.["malus-narrator"]?.summon).map((t) => t.id); if (ids.length) await hub.deleteEmbeddedDocuments("Token", ids); await hub.unsetFlag("malus-narrator", "bodies"); return ids.length; }, { names: MINE }).catch((e) => String(e?.message ?? e));
  info(`the test's own tokens taken off the hub: ${gone}`);
  if (fieldId) info(`its own scene: ${j(await binField().catch((e) => e.message))}`);
  await askF("quiet", false).catch(() => {}); await askT("quiet", false).catch(() => {});
  await ev("(MalusRoundEnd.quiet = false, true)").catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}

// ---------- 10. nothing reached the campaign ----------
const after = await campaign();
check(j(after) === j(before), "10. the campaign's PCs are as they were (Wounds, Advantage, items)", { before, after });
finish();
