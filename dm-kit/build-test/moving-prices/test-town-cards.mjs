// Town cards (issue #215 Build 2, brief project-files/briefs/moving-prices.md, "PC, sandbox, Build 2"): the real test in Foundry.
// Run from the clone's top folder with no player in the game and nobody logged in but the hidden Claude login (Foundry open at
// its login page), after the push is in and deployed (towns.json in the world's dm-helper folder) and the bridge restarted
// (resume-rule/restart-bridge.mjs: a new guide part), the places' and the fights' sounds switched off first:
//   node dm-kit/build-test/moving-prices/test-town-cards.mjs            every step, after a backup of the world
//   node dm-kit/build-test/moving-prices/test-town-cards.mjs --quick    the same without the real DM turn (step 7)
//   node dm-kit/build-test/moving-prices/test-town-cards.mjs --keep     the sandbox left as the test left it
// Needs: the Malus world and the test sandbox, the DM bridge, the travel maps. In the sandbox only; its reset puts all of it
// back. One DM turn (step 7; two when the DM asks back), no other.
//   1. the cards of four listed towns, from towns.json as deployed; how many of its towns the travel maps know
//   2. what the system's trade data holds of the sea's ports (read, told, and a card when there is one)
//   3. a token dropped at a listed town: its card to the DM once, nothing in chat; a second drop in the same town: none
//   4. a drop at a named place no book lists: asked once; away and back: not again
//   5. the shop takes the town's size: `stock` with no size
//   6. a town made up once and kept; a listed town refused
//   7. a real DM turn: the player looks around the town; the DM shows it and does not read the card out
//   8. the campaign's own store is untouched; the sandbox's reset clears what was made up
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart, reloadClaude, campaign, install, player } from "../fight-engine/fight-lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), KIT = path.join(HERE, "..", "..");
const MODULE = path.join(KIT, "voice", "foundry-module", "malus-narrator");
const M = await import(pathToFileURL(path.join(MODULE, "market-engine.js")).href);
const MARKET = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MODULE, "market.js"), "utf8"))[1];
const TOWNS = JSON.parse(fs.readFileSync(path.join(KIT, "foundry", "towns.json"), "utf8")).towns;
const MODE = "tutorial", TOWN = "Kemperbad";
const KEEP = process.argv.includes("--keep"), QUICK = process.argv.includes("--quick");
const J = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };

const helper = (args) => inPage(async (a) => String(await game.macros.getName("DM Helper").execute({ args: a })), { ...args, space: "sandbox" });
const market = (o) => helper({ action: "market", ...o }), shop = (o) => helper({ action: "shop", ...o });
const store = (name = "DM Helper (Sandbox)") => inPage((n) => game.journal.getName(n)?.getFlag("world", "malusMarket") ?? null, name);
const chat = () => inPage(() => game.messages.size);
// the lines code sent to the DM's digest since the last look (DMHelperWatch.say, tapped; the real call still goes on)
const said = () => inPage(() => { const l = globalThis.__townSaid ?? []; globalThis.__townSaid = []; return l; });
// a PC's token put at a named place on a sandbox travel map, then the hook's own entry point, as the travel test does
const drop = (actorId, at, off = 0) => inPage(async ({ actorId, at, off }) => {
  const T = globalThis.MalusTravel, p = await T.resolvePoint("sandbox", at);
  if (p.error) return { error: p.error };
  let scene = T.travelScenes("sandbox").filter((s) => T.worldToScene(s, p.w)?.inside).sort((a, b) => (a.flags.world.travel.map === "reikland" ? -1 : 0) - (b.flags.world.travel.map === "reikland" ? -1 : 0))[0] ?? null;
  if (!scene) { scene = await T.sceneForMap("reikland", "sandbox", { make: true }); if (scene) await T.sync(scene); }
  if (!scene || !T.worldToScene(scene, p.w)?.inside) return { error: `no sandbox travel map shows ${at}` };
  let td = scene.tokens.find((t) => t.actorId === actorId);
  if (!td) { await T.sync(scene); td = scene.tokens.find((t) => t.actorId === actorId); }
  if (!td) return { error: `no token of that PC on ${scene.name}` };
  const gs = (scene.dimensions ?? scene.getDimensions()).size, q = T.worldToScene(scene, p.w);
  const x = Math.round(q.x + off * gs - (td.width ?? 1) * gs / 2), y = Math.round(q.y - (td.height ?? 1) * gs / 2);
  await td.update({ x, y }, { malusTravel: true, animate: false });
  const owner = game.users.find((u) => !u.isGM && u.character?.id === actorId);
  const e = await T.onDrag(td, { x, y }, { malusTravelTest: true }, owner?.id ?? game.user.id);
  return { scene: scene.name, place: e?.place ?? null, at: e?.at ?? null, ev: !!e };
}, { actorId, at, off });

const { prevScene } = await ready();
const build = () => ev("globalThis.MalusMarket?.BUILD ?? null");
if ((await build()) !== MARKET) {
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  await inPage(install);                                   // the reload took fight-lib's helpers with it
}
check((await build()) === MARKET, `0. this login runs ${MARKET}`, await build());
const tableHere = await inPage(async () => (await import("/modules/malus-narrator/table.js")).tableGM());
check(tableHere, "0. the hidden login is the table (nobody is logged in as Gamemaster)", await ev("game.users.filter((u) => u.active).map((u) => u.name)"));
if (!tableHere || (await build()) !== MARKET) finish();

const backup = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
info(`the world is backed up first: ${J(backup).slice(0, 200)}`);
const before = await campaign(), ownBefore = await store("DM Helper");
const setup = await setupFight({ tracker: false });
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const A = setup.pc;
// what an earlier run with --keep left (a stay, a made-up town) would change what the drops bring: the sandbox's own store starts empty
await inPage(async () => { await game.journal.getName("DM Helper (Sandbox)")?.unsetFlag("world", "malusMarket"); return true; });
await inPage(() => {
  globalThis.__townSaid = [];
  const W = globalThis.DMHelperWatch;
  if (W?.say && !W.__townTap) { const orig = W.say.bind(W); W.say = (line, mode) => { globalThis.__townSaid.push([mode, String(line)]); return orig(line, mode); }; W.__townTap = true; }
  return true;
});

try {
  // ---------- 1. the listed towns ----------
  for (const [name, want] of [[TOWN, /a town of 9,600, prosperous\. .*Ferry\./], ["Altdorf", /a city of 1,000,000/], ["Middenheim", /a shilling a leg/], ["bogenhafen", /a town of 10,500 \(or about 10,000\)/]]) {
    const c = await market({ op: "town", name });
    check(c.startsWith("Town card, ") && want.test(c) && c.split("\n")[0].length <= M.CARD_MAX && /never read it out/.test(c), `1. ${name}'s card`, c);
  }
  const onMaps = await inPage(async (names) => { const out = []; for (const n of names) { const r = await MalusTravel.resolvePoint("sandbox", n).catch(() => null); if (r?.w && r.name?.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") === n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")) out.push(n); } return out; }, TOWNS.map((t) => t.name));
  info(`1. ${onMaps.length} of the ${TOWNS.length} listed towns are named on the travel maps; not on them: ${TOWNS.map((t) => t.name).filter((n) => !onMaps.includes(n)).join(", ") || "none"}`);
  check(onMaps.includes(TOWN), `1. the travel maps know ${TOWN}`, onMaps.slice(0, 20));

  // ---------- 2. the sea's ports ----------
  const sea = await inPage(() => { const T = game.wfrp4e?.trade, l = T?.gazetteers?.maritime; return { keys: Object.keys(T?.gazetteers ?? {}), n: Array.isArray(l) ? l.length : null, first: Array.isArray(l) ? l[0] ?? null : null, labels: Object.keys(T?.tradeData?.maritime?.cargoTypes ?? {}).length }; });
  info(`2. the system's trade data: gazetteers ${J(sea.keys)}, ${sea.n ?? "no"} sea ports, ${sea.labels} cargo names; the first as it is held: ${J(sea.first)}`);
  if (sea.n) {
    const c = await market({ op: "town", name: sea.first.name });
    check(c.startsWith(`Town card, ${sea.first.name} (you alone): `) && c.includes("[Sea of Claws, by the system's trade data]"), "2. a sea port's card comes from that data", c);
    info(`2. ${c.split("\n")[0]}`);
  } else {
    check(/No sea port is listed/.test(await market({ op: "town", name: "zz No Such Port" })), "2. no sea port is held, and the answer says none is listed");
  }

  // ---------- 3. a drop at a listed town ----------
  await inPage(() => MalusTravel.set("sandbox", { who: "party", at: "Weissbruck", why: "the town cards test" }));
  await said();
  const chat0 = await chat();
  const d3 = await drop(A.id, TOWN), l3 = await said();
  check(!d3.error && d3.place === TOWN, `3. ${A.name}'s token dropped at ${TOWN}`, d3);
  check(l3.length === 1 && l3[0][0] === MODE && l3[0][1].startsWith(`Town card, ${TOWN} (you alone): `), "3. its card goes to the sandbox's DM, once", l3);
  const d3b = await drop(A.id, TOWN, 2), l3b = await said();
  if (d3b.ev && d3b.place === TOWN) check(l3b.length === 0, "3. a second drop in the same town brings no card", [d3b, l3b]);
  else info(`3. a second drop in the same town could not be tried (two squares off is ${d3b.ev ? `at ${d3b.place ?? "no named place"}` : "a nudge, not a drop"}): ${J(d3b)}`);
  check((await chat()) === chat0, "3. and nothing was posted in chat: no player sees a card", [chat0, await chat()]);
  info(`3. the card: ${l3[0]?.[1] ?? "(none)"}`);

  // ---------- 5. the town's size (before the party leaves it) ----------
  await inPage((at) => MalusTravel.set("sandbox", { who: "party", at, why: "the town cards test" }), TOWN);   // the shop asks where the party is, not one PC
  const s5 = await shop({ op: "stock", item: "Rations, 1 day" });
  check(/in a town/.test(s5), `5. stock with no size, in ${TOWN}: a town`, s5);

  // ---------- 4. a place no book lists ----------
  const open = await inPage(async (cands) => { for (const n of cands) { const r = await MalusTravel.resolvePoint("sandbox", n).catch(() => null); if (r?.w && !(await MalusMarket.cardAt("sandbox", [r.name])) && MalusTravel.travelScenes("sandbox").some((s) => MalusTravel.worldToScene(s, r.w)?.inside)) return r.name; } return null; },
    ["Nuln", "Helmgart", "Carroburg", "Wissenburg", "Delberz", "Grissenwald", "Kreutzhofen", "Marienburg", "Talabheim", "Averheim"]);
  if (!open) fail("4. a named place on the sandbox's travel maps that no book lists", "none of the ten tried");
  else {
    const d4 = await drop(A.id, open), l4 = await said();
    check(!d4.error && l4.length === 1 && l4[0][1].startsWith(`Town card: "${d4.place}" is in no gazetteer you own`), `4. a drop at ${open}: the DM is asked to make it up`, [d4, l4]);
    await drop(A.id, TOWN); await said();
    const d4b = await drop(A.id, open), l4b = await said();
    check(!d4b.error && l4b.length === 0, "4. away and back: not asked again", [d4b, l4b]);

    // ---------- 6. made up once ----------
    const made = await market({ op: "town", name: d4.place, size: "town", wealth: 3, makes: "wine, trade", ruler: "its own council" });
    check(made.startsWith(`Kept. Town card, ${d4.place} (you alone): a town, bustling, made up by you.`), "6. a town no book lists is made up and kept", made);
    check(/^Refused: .* was made up before and is kept/.test(await market({ op: "town", name: d4.place, size: "city", wealth: 5, makes: "gold" })), "6. once: a second making is refused");
    check((await store())?.towns?.length === 1, "6. it is kept on the sandbox's own journal", await store());
    await drop(A.id, TOWN); await said();
    await drop(A.id, open);
    check((await said())[0]?.[1]?.startsWith(`Town card, ${d4.place} (you alone): a town, bustling, made up by you`), "6. and the next arrival brings its card");
  }
  check(/^Refused: Altdorf is a listed town/.test(await market({ op: "town", name: "Altdorf", size: "village", wealth: 1, makes: "mud" })), "6. a listed town cannot be made up");

  // ---------- 7. the DM shows the town ----------
  if (QUICK) info("7. the DM turn left out (--quick)");
  else {
    await drop(A.id, "Weissbruck"); await said();
    await inPage(async (id) => { await window.__ft.hub()?.tokens.get(id)?.delete(); return true; }, setup.foe.token);   // no Bandit beside a PC who walks into town
    const d7 = await drop(A.id, TOWN), l7 = await said();
    check(!d7.error && l7.length === 1, "7. the arrival's card is in the DM's next digest", [d7, l7]);
    const T = player(setup, MODE);
    const r = await T.nextReply(await T.say(`We have reached ${TOWN}. I walk in from the landing and look around: what do I see, and what is this place known for?`));
    const text = r?.text ?? "(no reply)";
    info(`7. the DM: ${text}`);
    check(!/Town card|you alone|9,600|\[Death on the Reik|Death on the Reik Companion|prosperous\. Makes/i.test(text), "7. the DM does not read the card out", text);
    check(/brandy|wine|ferry|arms|armour|smith|council|free town|trade|merchant|wharf|barge/i.test(text), "7. and shows the town from it", text);
  }

  // ---------- 8. the campaign's ----------
  check(J(await store("DM Helper")) === J(ownBefore), "8. the campaign's own prices and towns are untouched");
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e));
} finally {
  await backToStart(prevScene, { keep: KEEP });
  if (!KEEP) { const s = await store(); check(!s?.towns?.length && !s?.marks?.length && !s?.stay, "the sandbox's reset cleared its towns", s); }
  check(J(await campaign()) === J(before), "the campaign's characters are untouched");
}
finish();
