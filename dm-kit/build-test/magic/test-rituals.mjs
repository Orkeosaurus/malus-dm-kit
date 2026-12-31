// The creatures of the Winds of Magic rituals, Build 2 (issue #176, brief project-files/briefs/summoning.md). Run from the
// clone's top folder with no player in the game, after test-summoning.mjs has passed (same readiness: GM windows reloaded,
// the bridge restarted, background sounds off):
//   node dm-kit/build-test/magic/test-rituals.mjs            every check, then the clean-up and the sandbox reset
//   node dm-kit/build-test/magic/test-rituals.mjs --keep     the same, without the reset at the end
//   node dm-kit/build-test/magic/test-rituals.mjs --cleanup  bins this test's own scene (nothing deleted)
// In the sandbox only: the hub, the copy and the "Test Bandit" of ../fight-engine's set-up, the rituals from the owned pack at
// a Casting Number of 0 (their time, Ingredients and Sacrifice are not this build's), and the scene "zz Summoning test". The
// sandbox's clock goes on by a day; the sandbox reset puts it back. No DM turn is spent (every line is kept quiet).
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { FOE, sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart, freeBlock } from "../fight-engine/fight-lib.mjs";
import { TARGET, j, waitFor, dmState, doLine, ask, askF, askT, sameBuild, pv, inPlayer, openPlayer, closePlayer, pressGold, casterOf, keepOf, putBack } from "./pc-lib.mjs";
import { clearHub, routinesBack, stand, giveItem } from "./hub-lib.mjs";
import { E, BUILD, summons, line, records, toldSince, endAll, look, boost, owned, fieldOf, tokenOn, binFields } from "./summon-lib.mjs";

const KEEP = process.argv.includes("--keep"), FIELD = "zz Summoning test";
const FIRE = "Conjuration of the Jack O' Cinders", SWAMP = "Materialize the Living Swamp", MAKE = "Create Construct", CALL = "Invocate Daemon", FAMILIAR = "Create Familiar";
if (process.argv.includes("--cleanup")) { info(j(await binFields())); finish(); }

const { prevScene } = await ready();
const before = await campaign();
await sameBuild({ MalusSummon: BUILD });
const st0 = await summons().catch((e) => ({ error: e.message }));
check(st0?.build === BUILD, `0. the table's window runs ${BUILD}`, st0?.build ?? st0);
if (st0?.build !== BUILD) finish();
const dm0 = await dmState();
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before the test changes anything", bk);
} catch (e) { fail("0. world backup", e.message); finish(); }
const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc, PC = setup.pc.token;

const sheetOf = (id) => inPage(({ id }) => { const t = game.scenes.contents.flatMap((s) => s.tokens.contents).find((x) => x.id === id), a = t?.actor; return a ? { size: a.system.details?.size?.value ?? null, width: t.width, talents: a.itemTypes.talent.map((i) => i.name), traits: a.itemTypes.trait.map((i) => i.name), days: MalusNPC.clockNow().day } : null; }, { id });
const later = (secs) => inPage(async ({ secs }) => { await game.time.advance(secs); await window.__ft.sleep(3000); return game.time.worldTime; }, { secs });
const now = () => ev("game.time.worldTime");

let keepC = null, spotC = null, hub = null, player = false, fieldId = null, wpWas = null;
try {
  await askF("quiet", true); await askT("quiet", true);
  await ev("(MalusRoundEnd.quiet = true, true)");
  keepC = await keepOf(C.id);
  spotC = await inPage(({ pc }) => { const t = window.__ft.hub().tokens.find((x) => x.name === pc); return { x: t.x, y: t.y }; }, { pc: PC });
  await ask("dropCasts", { actorId: C.id });
  if ((await records()).length) { info("creatures of an earlier run stand yet: put away first"); await endAll(); }
  hub = await clearHub([PC, FOE, TARGET]);
  const blk = await freeBlock(9, 5);
  if (blk.error) throw new Error(blk.error);
  await stand(blk, { [FOE]: [4, 2], [PC]: [0, 4] });
  const foe = await boost(setup.foe.uuid, 10);                       // a Willpower Bonus of 1: one day
  const kit = {};
  for (const s of [FIRE, SWAMP, MAKE, CALL]) kit[s] = await giveItem(setup.foe.uuid, s, "spell", { system: { cn: { value: 0 }, memorized: { value: true } } });
  kit.talent = await giveItem(setup.foe.uuid, "Arcane Magic", "talent", {}, "Arcane Magic (Fire)");
  check(Object.values(kit).slice(0, 4).every(Boolean) && foe.bonus === 1, "set-up: the pack gave the four rituals", { kit, foe });

  // ---------- 1. every sheet the rituals bring is owned ----------
  const want = [...new Set([FIRE, SWAMP, MAKE, FAMILIAR, "Conjuration of the Bloody Hidesman", "Conjuration of the Incarnate Elemental of Death"].map((k) => E.rowOf(k).from[0]).concat(E.rowOf(FAMILIAR).from))];
  const have = await owned(want);
  check(have.length === want.length, "1. every creature the rituals bring has an owned sheet", { want, have });

  // ---------- 2. an Incarnate Elemental, held and lost ----------
  let t0 = await now(), said = await line(`> Cast: ${FOE}, ${FIRE}`, { tests: [98, 2] });      // its Strength, then their Willpower
  info(`2. ${said}`);
  let rec = (await records())[0], toks = rec ? await look(rec) : [];
  const big = toks[0] ? await sheetOf(toks[0].id) : null;
  check(/it obeys/.test(said) && rec?.hold === "full" && toks.length === 1 && toks[0].side === -1, "2. won: it stands there and is its caster's", { rec, toks });
  check(Math.abs(rec?.ends?.time - (t0 + (big?.days ?? 86400))) < 120, "2. for Willpower Bonus days (one)", { ends: rec?.ends, t0 });
  check((big?.width ?? 0) > 1, "2. as big on the map as its Size", big);
  const long = await doLine(`> Do: summon longer ${FOE}`);
  check(/^ok: .*twice as long/.test(long) && (await records())[0]?.ends?.time > rec.ends.time, "2. in Extreme Saturation the DM's line doubles its days", long);
  check(/^ok: /.test(await doLine(`> Do: summon end ${FOE}`)) && !(await records()).length, "2. its caster lets it go: it is gone");
  said = await line(`> Cast: ${FOE}, ${FIRE}`, { tests: [2, 98] });
  info(`2. ${said}`);
  rec = (await records())[0]; toks = rec ? await look(rec) : [];
  check(/attacks the nearest creature/.test(said) && rec?.hold === "feral" && toks[0]?.side === -1, "2. lost: everyone's foe, at the nearest creature", { said, side: toks[0]?.side });
  await endAll();

  // ---------- 3. the Fenbeast's one day; 4. the Construct stays ----------
  said = await line(`> Cast: ${FOE}, ${SWAMP}`);
  info(`3. ${said}`);
  const fen = (await records())[0];
  check(!!fen && !/Opposed/.test(said), "3. the Fenbeast comes and obeys with no Test", said);
  said = await line(`> Cast: ${FOE}, ${MAKE}`);
  info(`4. ${said}`);
  const built = (await records()).find((r) => r.key === "create construct");
  check(!!built && built.ends === null && /until destroyed/.test(said), "4. the Construct is there until it is destroyed", { built, said });
  t0 = Date.now();
  await later(86400 + 120);
  await waitFor(async () => !(await records()).some((r) => r.id === fen?.id), 20000);
  toks = await look(fen);
  check(!(await records()).some((r) => r.id === fen.id) && toks.every((t) => t.dead && t.flag?.remains), "3. a day later it has collapsed and lies there", { toks, told: await toldSince(t0) });
  check((await records()).some((r) => r.id === built.id), "4. and the Construct still stands", await records());
  await endAll();

  // ---------- 5. a Minor Elemental ----------
  said = await line(`> Cast: ${FOE}, ${MAKE}, bring minor elemental`, { tests: [2, 98] });
  info(`5. ${said}`);
  rec = (await records())[0]; toks = rec ? await look(rec) : [];
  const small = toks[0] ? await sheetOf(toks[0].id) : null;
  check(toks[0]?.name === "Minor Elemental" && small?.size === "sml" && small.traits.some((n) => /^Magical/.test(n)), "5. a Minor Elemental: Small and Magical", small);
  check(small?.talents.includes("Suffuse with Aqshy"), "5. suffused with its maker's Wind", small?.talents);
  check(/What it does is yours to say/.test(said), "5. loose, what it does is the DM's to say", said);
  await endAll();

  // ---------- 6. Invocate Daemon ----------
  said = await line(`> Cast: ${FOE}, ${CALL}`);
  info(`6. ${said}`);
  check(/summon daemon/.test(said) && (await records())[0]?.state === "animal", "6. nobody comes until the DM's line names it", said);
  const who = (await owned(E.rowOf(CALL).from))[0], came = await doLine(`> Do: summon daemon ${FOE}, ${who}`);
  info(`6. ${came}`);
  rec = (await records())[0]; toks = rec ? await look(rec) : [];
  check(/^ok: /.test(came) && toks[0]?.side === 0 && rec?.hold === "still" && rec.ends?.time > (await now()), "6. it stands there, on nobody's side, for its days", { rec, toks });
  await endAll();

  // ---------- 7. a player's familiar ----------
  wpWas = (await boost(C.uuid, 40)).was;
  const item = await giveItem(C.uuid, FAMILIAR, "spell", { system: { cn: { value: 0 }, memorized: { value: true } } });
  await giveItem(C.uuid, "Language", "skill", { system: { advances: { value: 25 } } }, "Language (Magick)");
  await openPlayer(C.player); player = true;
  check((await pv("globalThis.MalusSummon?.build ?? null")) === BUILD, "7. the player's window runs the same summoning");
  const { cast } = casterOf(C, () => null), r = await cast(item, 5, { target: null });
  const labels = await inPlayer(() => MalusMagic.offers().map((o) => o.label));
  check(r.card?.state === "owed" && labels.filter((x) => /^Create Familiar: (?:Power|Spell|Combat) Familiar$/.test(x)).length === 3, "7. one gold button for each kind of familiar", { state: r.card?.state, labels });
  await pressGold("Create Familiar: Combat Familiar");
  await waitFor(async () => (await records()).some((x) => x.key === "create familiar"), 20000);
  await sleep(1500);
  rec = (await records())[0]; toks = rec ? await look(rec) : [];
  check(toks.length === 1 && toks[0].owners[0] === C.player && toks[0].side === 1, "7. it is the copy's player's to move and roll", toks);
  fieldId = await fieldOf(FIELD);
  await tokenOn(fieldId, C.id);
  await waitFor(async () => (await records())[0]?.sceneId === fieldId, 20000);
  await sleep(1500);
  rec = (await records())[0]; const there = rec ? await look(rec) : [];
  check(rec?.sceneId === fieldId && there.length === 1 && !there[0].hidden && there[0].owners[0] === C.player, "7. on a new map it comes along beside them, still theirs", { rec, there });
  const old = await inPage(({ id }) => { const t = game.scenes.contents.flatMap((s) => s.tokens.contents).find((x) => x.id === id); return t ? { hidden: t.hidden, gone: !!t.flags?.world?.malusState?.gone, owners: Object.entries(t.actor.ownership).filter(([k, v]) => k !== "default" && v === 3 && !game.users.get(k)?.isGM).length } : null; }, { id: toks[0]?.id ?? "" });
  check(!old || (old.hidden && old.gone && !old.owners), "7. and the one on the old map is put away and lent to nobody", old);
  await endAll();
  await closePlayer(); player = false;

  const dm1 = await dmState();
  check(!dm1.busy && dm1.count === dm0.count, "8. none of this gave the sandbox DM a turn", { dm0, dm1 });
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e?.message ?? e));
} finally {
  if (player) await closePlayer();
  await ask("force", []).catch(() => {}); await askT("force", []).catch(() => {});
  await endAll().catch((e) => info(`the summoned at the end: ${e?.message ?? e}`));
  await inPage(async () => { const hub = window.__ft.hub(); if (game.scenes.active?.id !== hub.id) { await hub.activate(); await window.__ft.sleep(3000); } return true; }).catch(() => {});
  await ask("dropCasts", { actorId: C.id }).catch(() => []);
  await inPage(async ({ id }) => (await MalusTests.dropOwed({ actor: game.actors.get(id) })).length, C).catch(() => 0);
  if (wpWas !== null) await inPage(async ({ id, was }) => { await game.actors.get(id).update({ "system.characteristics.wp.modifier": was }); return true; }, { id: C.id, was: wpWas }).catch((e) => fail("the copy's Willpower put back", String(e?.message ?? e)));
  if (keepC) info(`the copy put back: ${j(await putBack(keepC))}`);
  if (spotC) await inPage(async ({ id, at }) => { const t = window.__ft.hub().tokens.find((x) => x.actorId === id); return t ? window.__ft.place(t, at.x, at.y) : "no token"; }, { id: C.id, at: spotC }).catch(() => {});
  if (hub) await routinesBack(hub.kept).catch((e) => fail("the hub's people have their routines back", String(e?.message ?? e)));
  const gone = await inPage(async () => { const hub = window.__ft.hub(), ids = hub.tokens.filter((t) => t.flags?.["malus-narrator"]?.summon).map((t) => t.id); if (ids.length) await hub.deleteEmbeddedDocuments("Token", ids); return ids.length; }).catch((e) => String(e?.message ?? e));
  info(`what the rituals left on the hub, taken off: ${gone}`);
  if (fieldId) info(`its own scene: ${j(await binFields().catch((e) => e.message))}`);
  await askF("quiet", false).catch(() => {}); await askT("quiet", false).catch(() => {});
  await ev("(MalusRoundEnd.quiet = false, true)").catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}

const after = await campaign();
check(j(after) === j(before), "9. the campaign's PCs are as they were (Wounds, Advantage, items)", { before, after });
finish();
