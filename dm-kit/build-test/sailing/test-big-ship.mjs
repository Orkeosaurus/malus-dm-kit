// Big ships with a crew (sailing #132, Build 2; brief project-files/briefs/sailing.md, "Build 2's PC step"): the real test
// in Foundry, for the PC step. Run it after test-sailing.mjs has passed, from the clone's top folder, on the same terms
// (Foundry up, no player in the game, no music, the push deployed, every GM window reloaded, the bridge restarted):
//   node dm-kit/build-test/sailing/test-big-ship.mjs            every check, then the sandbox reset and the bin
//   node dm-kit/build-test/sailing/test-big-ship.mjs --keep     the same, leaving the ships and the copies as they end
//   node dm-kit/build-test/sailing/test-big-ship.mjs --cleanup  bins the test's ships (nothing deleted)
// It backs the world up first and works in the sandbox only: a Carrack and a Wolfship from the Sea of Claws sheets, an
// Ironclad from the Dwarfs book's, and the three sandbox copies, each played from its own headless Edge window: one is
// Captain, one has the helm (given Sail for the test), one the guns (given Ranged (Blackpowder)). Dice are forced where a
// roll decides a check. The sandbox clock moves about two weeks. Prints PASS / FAIL / INFO; exits 1 on a FAIL. Takes about
// ten minutes: a Crew Test somebody failed waits twenty seconds for Fortune, as at the table.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { sleep, fail, info, check, inPage } from "../fight-engine/fight-lib.mjs";
import { playerWindow } from "../player-window.mjs";
import { E, DH, J, atEight, begin, drawnIn, end, learn, look, mark, mend, messages, putBoats, sail, seaDice, toHub, told, waitFor } from "./sea-lib.mjs";

const S = await import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator/ship-engine.js")).href);
const SHIP = "zz Test Carrack", FOE = "zz Test Wolfship", IRON = "zz Test Ironclad", TO = "Far Haven", ASK = "ship";
const ship = () => look(SHIP), sl = (text) => Number(/([+-]?\d+) SL in all/.exec(text ?? "")?.[1]);
const put = (name, o) => inPage(async ({ name, o }) => { await window.__sea.boat(name).update(o); return true; }, { name, o });

const start = await begin({ BY: "big ships test (#132)", asker: ASK });
const crew = [];   // {id, name, first, player, W: their window, role}
// Everyone's part of the Crew Test that is on, each rolled in their own window. how: {<first name>: {roll} | {sl}}; whoever is
// not named rolls a 3 -> what each owed and rolled
async function parts(name = SHIP, how = {}) {
  const out = [];
  for (let i = 0; i < 12; i++) {
    const t = (await look(name))?.t, w = t?.wait.find((x) => x.given) ?? t?.wait[0];
    if (!w) break;
    const c = crew.find((x) => x.id === w.id);
    if (!c) throw new Error(`${w.name} owes a part and has no window here`);
    out.push({ who: c.first, role: w.role, ...(await c.W.rollOwed(c.id, ASK, how[c.first] ?? { roll: 3 })) });
    await waitFor(async () => { const now = (await look(name))?.t; return !now || now.id !== t.id || !now.wait.some((x) => x.id === w.id && x.role === w.role); }, 15000);
  }
  return out;
}
// a Crew Test the DM's words started: rolled, and the line its sum came with (after the time for Fortune when one failed)
async function crewRolls(how = {}, re = /SL in all/, name = SHIP) { const m = await mark(), rolled = await parts(name, how); return { rolled, line: await told(m, re, 40000) }; }

try {
  // ---------- 1. the probe: the tables, the profiles, the ships' sheets, the calendar ----------
  await putBoats([["Carrack", SHIP], ["Wolfship", FOE], ["Ironclad", IRON, "wfrp4e-dwarfs.actors"]]);
  const probe = await inPage(async (names) => {
    const CAL = globalThis.CALENDARIA?.api ?? globalThis.Calendaria?.api ?? null, out = { tables: {}, ships: {} };
    for (const key of ["shipboard-events", "port-stay-events", "quick-voyage"]) { const t = game.wfrp4e?.tables?.findTable?.(key); out.tables[key] = t ? { name: t.name, rows: [...(t.results?.contents ?? t.results ?? [])].length } : null; }
    out.named = ["Critical Hits - Hull", "Critical Hits - Rigging", "Critical Hits - Fixtures", "Critical Hits - Cargo", "Critical Hits - Oars", "Fire Intensity", "Steam Malfunction"].filter((n) => !game.tables.find((t) => t.name.toLowerCase() === n.toLowerCase()));
    for (const n of names) { const b = window.__sea.boat(n), d = b.system.details, st = b.system.status; out.ships[n] = { move: d.move, length: d.length, man: d.man, t: b.system.characteristics.t, wounds: st.wounds, carries: st.carries, morale: st.morale ?? null, mood: st.mood ?? null, from: b._stats?.compendiumSource ?? null,
      items: b.items.map((i) => `${i.type}: ${i.name}`), tests: b.items.filter((i) => i.type === "vehicleTest").slice(0, 2).map((i) => ({ name: i.name, system: i.system })) }; }
    try { out.calendar = { day: CAL?.getCurrentDateTime?.() ?? null, moon: CAL?.getMoonPhase?.(0) ?? null }; } catch (e) { out.calendar = { error: String(e.message ?? e) }; }
    return out;
  }, [SHIP, FOE, IRON]);
  info(`1. the probe: ${J(probe)}`);
  check(Object.values(probe.tables).every((t) => t?.rows > 3), "1. the voyage's tables are read by their keys", probe.tables);
  check(!probe.named.length, "1. every table the DM is told to draw stands under its name", `missing: ${probe.named}`);
  const c0 = await ship(), f0 = await look(FOE), i0 = await look(IRON);
  check(c0.hull.sail.base === 5 && c0.hull.sail.crew === 10 && c0.max === 90 && c0.hull.sail.t === 55, "1. the Carrack's sheet is read as printed: Move 5 with at least 10 hands, Toughness 55, 90 Wounds", c0);
  check(f0.hull.sail.base === 7 && f0.hull.oars.base === 4 && f0.max === 180, "1. the Wolfship's too: Move 7 under sail, 4 at the oars, 180 Wounds", f0);
  check(i0.hull.engine.dwarf && i0.hull.engine.ram && i0.hull.engine.base === 6 && i0.hull.engine.crew === 75, "1. the Ironclad is known for a Dwarf ship: Move 6 by her engine, a steel ram and 75 hands by the book's table, which her sheet leaves out", i0);

  const copies = await toHub(ASK);
  if (copies.length < 3) throw new Error(`need three copies with a player each: ${J(copies)}`);
  const seated = copies.slice(0, 3).sort((a, b) => b.sail - a.sail);   // the one with Sail, if any, has the helm
  for (const [i, role] of ["helm", "captain", "gunner"].entries()) crew.push({ ...seated[i], role, W: playerWindow({ port: 9347 + i, ready: `globalThis.MalusSail?.build === ${J(E.BUILD)} && !!globalThis.MalusShip` }) });
  const [HELM, CAPTAIN, GUNNER] = crew;
  for (const c of crew) await c.W.open(c.player);
  info(crew.map((c) => `${c.name} (${c.player}): ${c.role}`).join("; "));
  const taught = [await learn(HELM.W, HELM.id, { "Sail (Coastal)": 20 }), await learn(CAPTAIN.W, CAPTAIN.id, { Leadership: 20 }), await learn(GUNNER.W, GUNNER.id, { "Ranged (Blackpowder)": 20 })];
  check(taught.every((t) => Array.isArray(t) && t[0].advances >= 20), "1. each has 20 advances in what their job asks", taught);
  for (const c of crew) await inPage(async (id) => { const a = game.actors.get(id); await a.update({ "system.status.wounds.value": Number(a.system.status.wounds.max), "system.status.fortune.value": 0 }); return true; }, c.id);
  await atEight();

  // ---------- 2. signing on: hands by the book's profiles, jobs by each player's own click ----------
  const on = await sail({ op: "crew", boat: SHIP, crew: "20 Sailor, 2 Officer" });
  const s2 = (await ship()).s;
  check(on.startsWith(`${SHIP}'s crew: 20 Sailor and 2 Officer.`) && s2.kinds.every((k) => k.jobs.deckhand && k.w > 5 && k.tb >= 2) && s2.kinds[0].jobs.helm && s2.kinds[1].officer, "2. twenty Sailors and two Officers sign on, with their profiles' own skills", s2.kinds);
  check(crew.every((c) => on.includes(c.first)) && /No job yet: /.test(on), "2. the party is aboard with no job until each picks one", on);
  const card = (c) => c.W.run(() => { const r = document.querySelector("#malus-dm .mdm-ship"); return r && !r.hidden ? { text: r.textContent.replace(/\s+/g, " ").trim(), jobs: [...r.querySelectorAll("button[data-ship-job]")].map((b) => b.dataset.shipJob), on: [...r.querySelectorAll("button.on")].map((b) => b.dataset.shipJob) } : null; });
  for (const c of crew) {
    const got = await waitFor(async () => { const x = await card(c); return x?.jobs.includes(c.role) ? x : null; }, 12000);
    check(!!got && got.jobs.includes("deckhand") && !/Mood/i.test(got.text), `2. ${c.first}'s panel shows My job aboard, ${c.role} among the jobs their sheet can do, and no word of the Mood`, got ?? await card(c));
    await c.W.run((role) => { document.querySelector(`#malus-dm .mdm-ship button[data-ship-job="${role}"]`)?.click(); return true; }, c.role);
  }
  check(!!(await waitFor(async () => { const p = (await ship()).s.people; return crew.every((c) => p.find((x) => x.id === c.id)?.roles.includes(c.role)); }, 12000)), "2. each player's own click gives them the job", (await ship()).s.people);
  check((await waitFor(async () => (await card(GUNNER))?.on.join() === "gunner", 8000)) === true, "2. and their panel marks it", await card(GUNNER));

  const hired = await DH({ action: "wages", op: "employ", who: SHIP, employer: CAPTAIN.name, per: "week" });
  check(/^Employed the crew of zz Test Carrack \(h\d+\)/.test(hired) && /\d+ (?:GC|SS|BP).* a week/.test(hired) && !/follows/.test(hired), "2. her whole crew is one line on the wage ledger, at the book's rates", hired);
  await DH({ action: "wages", op: "left", id: /\((h\d+)\)/.exec(hired)?.[1] ?? "", note: "the test is over" });

  // ---------- 3. a Manoeuvre test: two owe at once, the crew rolls the rest, the helm counts double ----------
  await seaDice([40, 40, 40, 40]);
  const owes3 = await sail({ op: "test", kind: "manoeuvre", why: "coming about under a lee shore" }), t3 = (await ship()).t;
  check(t3.wait.length === 2 && t3.wait.every((w) => w.given) && J(t3.rolls.map((r) => r.role).sort()) === J(["deckhand", "navigator"]) && t3.rolls.every((r) => !r.id), "3. the Captain and the Helm owe their parts at once; the Navigator's and the Deckhand's are the crew's, rolled already (no Sailor and no Officer of the book sings)", { owes3, t3 });
  const both = [await HELM.W.owes(HELM.id, ASK), await CAPTAIN.W.owes(CAPTAIN.id, ASK)];
  check(/^Sail/.test(both[0]?.skill ?? "") && both[1]?.skill === "Leadership" && !(await GUNNER.W.owes(GUNNER.id, ASK, { ms: 0 })), "3. each by their own skill, in their own window; the Gunner owes nothing", both);
  const r3 = await crewRolls({ [HELM.first]: { sl: 3 }, [CAPTAIN.first]: { sl: 1 } });
  const npc3 = t3.rolls.reduce((n, r) => n + r.sl, 0), man = c0.hull.sail.man, want3 = npc3 + 3 * 2 + 1 + man;
  check(sl(r3.line) === want3 && /Helm \+3 \(counts double: \+6\)/.test(r3.line ?? ""), `3. the sum: the crew's ${npc3}, the Helm's 3 twice, the Captain's 1${man ? `, her handling ${man}` : ""}: ${want3} SL`, r3);
  const seen3 = (await messages(Date.now() - 60000)).filter((m) => /SL in all/.test(m.text));
  check(seen3.length > 0 && seen3.every((m) => !m.whisper.length), "3. the sum lies on the table on a card everyone sees", seen3);

  // ---------- 4. Fortune: a failed part may be rolled again before the sum stands ----------
  await inPage(async (id) => { await game.actors.get(id).update({ "system.status.fortune.value": 2 }); return true; }, CAPTAIN.id);
  await seaDice([40, 40, 40, 40]);
  await sail({ op: "test", kind: "manoeuvre" });
  const npc4 = (await ship()).t.rolls.reduce((n, r) => n + r.sl, 0);
  let m = await mark();
  await parts(SHIP, { [CAPTAIN.first]: { roll: 95 }, [HELM.first]: { sl: 1 } });
  const held = (await ship()).t;
  check(!!held?.due && held.rolls.length === 4, "4. everyone has rolled, the Captain failed and has Fortune: the sum is held", held);
  check(/^Refused: everyone has rolled/.test(await sail({ op: "test", kind: "perception" })), "4. and nothing else is asked of the crew until it stands");
  const again = await CAPTAIN.W.run(async (id) => {
    const msg = [...game.messages].reverse().find((x) => x.system?.test?.actor?.id === id && x.system.test.result?.roll === 95), t = msg?.system.test;
    if (!t) return "no card with that roll";
    // the system's own reroll, on its own die: a 3 (Foundry: face = ceil((1 - u) * faces)), once
    const was = CONFIG.Dice.randomUniform;
    CONFIG.Dice.randomUniform = () => { CONFIG.Dice.randomUniform = was; return 1 - 2.5 / 100; };
    await t.useFortune("reroll");
    return "rerolled";
  }, CAPTAIN.id);
  const l4 = await told(m, /SL in all/, 40000);
  const cap4 = /Captain ([+-]?\d+)/.exec(l4 ?? "");
  check(again === "rerolled" && Number(cap4?.[1]) > 0 && sl(l4) === npc4 + 2 + Number(cap4[1]) + man, "4. a Fortune reroll in the Captain's own window takes the failed roll's place in the sum", { again, l4 });
  check((await inPage((id) => Number(game.actors.get(id).system.status.fortune.value), CAPTAIN.id)) === 1, "4. and costs its one point");
  for (const c of crew) await inPage(async (id) => { await game.actors.get(id).update({ "system.status.fortune.value": 0 }); return true; }, c.id);

  // ---------- 5. short hands, two jobs, Morale's rows ----------
  await sail({ op: "crew", boat: SHIP, crew: "5 Sailor, 1 Officer" });   // with three of the party aboard: 9 of 10
  await sail({ op: "crew", boat: SHIP, need: 20 });
  await sail({ op: "crew", boat: SHIP, jobs: { [HELM.first]: ["Helm", "Lookout"] } });
  await sail({ op: "test", kind: "perception" });
  const two = await HELM.W.owes(HELM.id, ASK), r5 = await crewRolls();
  const short = S.shortHanded({ have: 9, need: 20 }).sl;
  check(two?.difficulty === "hard", "5. two jobs in one test: both two steps harder", two);
  check(r5.rolled.filter((x) => x.who === HELM.first).length === 2, "5. both of them owed, one after the other", r5.rolled);
  check(new RegExp(`short hands ${short}`).test(r5.line ?? ""), `5. nine of the twenty she needs: ${short} SL`, r5.line);
  await sail({ op: "crew", boat: SHIP, crew: "20 Sailor, 2 Officer", need: 10, jobs: { [HELM.first]: "Helm" } });
  for (const n of [101, 80, 60, 40]) {
    const said = await sail({ op: "morale", set: n }), band = S.moraleBand(n);
    await sail({ op: "test", kind: "perception" });
    const r = await crewRolls();
    check(new RegExp(`Morale ${n}\\b`).test(said) && (band.crew ? new RegExp(`Morale \\${band.crew > 0 ? "+" : ""}${band.crew}\\b`).test(r.line ?? "") : !/; Morale/.test(r.line ?? "")), `5. Morale ${n}: ${band.crew} SL on a Crew Test`, { said, line: r.line });
  }
  await sail({ op: "morale", set: S.MORALE_START });

  // ---------- 6. ten days at sea: an event on its day, stores running low, the week's end ----------
  await DH({ action: "food", op: "off", why: "the ship's stores" });
  const heads = 22 + 3;
  await sail({ op: "stores", water: heads * 9, tack: heads * 30, set: true });
  await seaDice([1, 5, 1, 2, 1]);
  const out6 = await sail({ op: "out", boat: SHIP, to: TO, miles: 4000, heading: "east" });
  check(/puts out for Far Haven, 4000 miles to the east, sailed by her crew/.test(out6), "6. she puts out with no tiller and no navigator named", out6);
  await put(SHIP, { "flags.world.malusShip.event": { next: 3, gone: 0 } });
  const t0 = Date.now();
  // days on until the DM is told to pass: whatever test the weather asks is rolled
  const sailDays = async (n) => {
    // rough weather asks for one test after the other, and the next is often asked and rolled before this one's line is read: the line looked
    // for is the last one, "Now pass", whenever it came since she sailed on (a gale on 2026-12-30 lost it)
    const m = await mark();
    let said = await sail({ op: "day", days: n });
    for (let i = 0; i < 8 && !/Now pass \{/.test(said ?? ""); i++) { await parts(SHIP, {}); said = await told(m, /Now pass \{/, 15000) ?? said; }
    info(`   ${String(said).slice(0, 700)}`);
    const h = /Now pass \{(?:days: (\d+))?(?:, )?(?:hours: ([\d.]+))?/.exec(said ?? "");
    await drain();
    if (h) await DH({ action: "pass", days: Number(h[1] ?? 0), hours: Number(h[2] ?? 0) });
    return said ?? "";
  };
  // what is owed at the end of a run of days: the bearings, and a first voyage's sea sickness for whoever has no Sail
  const sick = [];
  const drain = async () => {
    for (let i = 0; i < 3 && (await ship())?.t; i++) await crewRolls({}, /SL in all|believe|course/i);
    for (const c of crew) for (let i = 0; i < 3 && (await c.W.owes(c.id, "sail", { ms: 0 })); i++) { const r = await c.W.rollOwed(c.id, "sail", { roll: 3 }); sick.push(`${c.first}: ${r.step}`); await sleep(1500); }
  };
  const run1 = await sailDays(10);
  check(/is 3 days on: /.test(run1) && /10 days asked for: something comes first/.test(run1) && /A SHIPBOARD EVENT, yours alone/.test(run1), "6. ten days asked for: she stops on the third, where an event comes, with its row read out to the DM", run1);
  check(sick.every((x) => /: (?:sick|cure)$/.test(x)), `6. aboard a big ship nobody is tested for tiredness, heat or cold; a first voyage's sea sickness still is (${sick.join(", ") || "nobody"})`, sick);
  const all6 = await messages(t0), open6 = all6.filter((x) => !x.whisper.length), dark = /Shipboard|Manann|Mood/i;
  check(!open6.some((x) => dark.test(x.text)) && all6.some((x) => /Shipboard Events/.test(x.text) && J(x.whisper) === J(["Claude"])), "6. the event's dice went to the hidden login alone", open6.filter((x) => dark.test(x.text)));
  const mood = await sail({ op: "mood", did: ["hat overboard"], change: "-1d10", why: "an oath" });
  check(/yours alone: -\d+/.test(mood) && /hat overboard -5/.test(mood) && /Counted already/.test(await sail({ op: "mood", did: ["hat overboard"] })), "6. the Mood: the book's thing counts once, the DM's own ruling beside it", mood);
  for (const c of crew) {
    const chat = await drawnIn(c.W, t0, /Mood/), panel = await c.W.run(() => /Mood/i.test(document.querySelector("#malus-dm")?.textContent ?? ""));
    check(chat.hits === 0 && chat.others > 0 && !panel, `6. nothing of the Mood is drawn in ${c.first}'s window, chat or panel`, { chat, panel });
  }
  await put(SHIP, { "flags.world.malusShip.event": { next: 9, gone: 0 } });
  const low = await sailDays(7);
  check(/Stores are running low: water for 3 days more/.test(low), "6. nine days of water: the DM hears of it with three days left", low);
  await sail({ op: "stores", water: heads * 60 });
  let week = "";
  for (let i = 0; i < 4 && !/A week at sea/.test(week); i++) { await put(SHIP, { "flags.world.malusShip.event": { next: 9, gone: 0 } }); week = await sailDays(8); }
  check(/A week at sea\. Morale: /.test(week), "6. eight days at sea: the week's end asks for Morale and the Endeavours", week);
  const s6 = (await ship()).s, was = s6.morale, wk = await sail({ op: "morale", was: ["regular pay"] });
  const parts6 = [...(/week's Morale: (.*?)\. Morale \d/.exec(wk)?.[1] ?? "").matchAll(/ ([+-]\d+)/g)];
  check(/The week's Morale: regular pay \+\d/.test(wk) && /hard tack only -\d/.test(wk) && (await ship()).s.morale === was + parts6.reduce((n, m) => n + Number(m[1]), 0) && parts6.length > 2 && !(await ship()).s.week.due, "6. the week's Morale: the DM's word, and what code sees by itself, on one line", wk);

  // ---------- 7. an Endeavour: teaching the crew ----------
  await learn(CAPTAIN.W, CAPTAIN.id, { "Sail (Coastal)": 10 });
  const teach = await sail({ op: "week", who: CAPTAIN.first, do: "train", skill: "Sail" });
  const l7 = await CAPTAIN.W.owes(CAPTAIN.id, ASK);
  check(/owes a Leadership test/.test(teach) && l7?.skill === "Leadership" && l7.difficulty === "hard", "7. the Captain's Endeavour, teaching: a Hard Leadership test in their own window", { teach, l7 });
  m = await mark();
  await CAPTAIN.W.rollOwed(CAPTAIN.id, ASK, { roll: 3 });
  await told(m, /Next: /);
  m = await mark();
  await CAPTAIN.W.rollOwed(CAPTAIN.id, ASK, { roll: 2 });
  const done7 = await told(m, /The crew's .* better|teach/);
  check(/The crew's Sail.* is \d+ better from now on/.test(done7 ?? "") && Object.values((await ship()).s.trained)[0] > 0, "7. then the Skill itself: the crew is better at it from now on", { done7, trained: (await ship()).s.trained });
  check(/^Refused: .* has no Endeavour open/.test(await sail({ op: "week", who: CAPTAIN.first, do: "train", skill: "Sail" })), "7. one each, a week");

  // ---------- 8. a port, shore leave, and a voyage in one roll ----------
  const in8 = await sail({ op: "in", at: "a quiet port" });
  check(/hours of docking, yours alone \(-?\d+ on Port Stay Events\)/.test(in8) && !(await ship()).v && !!(await ship()).s, "8. in port: its own event for the DM alone, the voyage closed, the crew kept", in8);
  const ashore = await sail({ op: "leave", given: true });
  check(/shore leave granted\. (?:They all come back|Lost from the crew)/.test(ashore), "8. shore leave: a d100 a hand by Morale's row", ashore);
  const quick = await sail({ op: "quick", to: "Another Port", miles: 1500 });
  const r8 = await crewRolls({}, /Quick Voyage/), told8 = r8.line ?? quick;
  check(/Yours alone, -?\d+ on Quick Voyage: /.test(told8) && /Now pass \{days: \d+\}/.test(told8), "8. a voyage nobody plays: one Hard Going test, the toll by the book's table", told8);
  await sail({ op: "crew", boat: SHIP, crew: "20 Sailor, 2 Officer" });
  await mend(SHIP);

  // ---------- 9. a fight: the Wolfship closes from five hundred yards ----------
  const foe = await sail({ op: "crew", boat: FOE, crew: "40 Sailor, 3 Officer", party: false });
  check(foe.startsWith(`${FOE}'s crew: 40 Sailor and 3 Officer`) && !(await look(FOE)).s.people.length, "9. the enemy's crew signs on with nobody of the party", foe);
  await sail({ op: "guns", boat: FOE, set: ["Ballista bow", "Cannon (large) bow", "Mortar bow", "Swivel Gun any"], ballast: true });
  const all9 = Object.fromEntries((await look(FOE)).s.guns.map((g) => [g.name, [g.range, g.damage, g.powder]]));
  check(J(all9) === J({ Ballista: [100, 12, false], "Cannon (large)": [150, 16, true], Mortar: [100, 0, true], "Swivel Gun": [30, 14, true] }), "9. every gun of the book by its own item: reach, Damage, and which of them take powder", (await look(FOE)).s.guns);
  const armed = await sail({ op: "guns", boat: SHIP, set: ["3 Cannon (medium) port", "3 Cannon (medium) starboard", "1 Cannon (small) stern"], ballast: true });
  const g9 = (await ship()).s.guns;
  check(g9.length === 7 && g9[0].range === 75 && g9[0].damage === 14 && g9[0].need >= 1 && g9[0].reload >= 1 && g9[0].powder, "9. the guns are read from the book's items: range 75, Damage 14, their crew and reload", { armed, gun: g9[0] });
  await seaDice([1, 5, 1, 2, 1]);
  await sail({ op: "out", boat: SHIP, to: TO, miles: 900, heading: "east" });
  await sail({ op: "chase", quarry: SHIP, pursuer: FOE, distance: 50, water: "open", reach: 22 });
  const chase = await crewRolls({}, /yards apart|away|alongside/);
  check(/After \d+ Rounds? they are \d+ yards apart|away|alongside/.test(chase.line ?? ""), "9. a chase of two crews: ours owed, theirs rolled, one step", chase.line);
  await sail({ op: "chase", end: true });
  await sail({ op: "battery", boat: SHIP, at: FOE, yards: 60, side: "port" });
  const lay = await GUNNER.W.owes(GUNNER.id, ASK);
  check(/Blackpowder/.test(lay?.skill ?? "") && lay.modifier === 60 && !(await HELM.W.owes(HELM.id, ASK, { ms: 0 }))?.modifier, "9. Fire Battery: the range and her size stand on the Gunner's roll alone", lay);
  await seaDice([30, 70, 33], true);   // the double last: its Splinters draw who they strike by these same dice
  const w0 = (await look(FOE)).w, fire = await crewRolls({}, /gun|touches/), w1 = (await look(FOE)).w;
  check(/Every gun hits/.test(fire.line ?? "") && w1 < w0 && /Critical Hits? to draw|Critical/.test(fire.line ?? ""), "9. a broadside: every gun that bears hits a part of its own, off her sheet, and a double is a Critical", { line: fire.line, w0, w1 });
  check((await ship()).s.guns.filter((g) => g.load > 0).length === 3 && /^Refused: the guns to port are not loaded yet/.test(await sail({ op: "battery", boat: SHIP, at: FOE, yards: 60, side: "port" })), "9. and is empty until it is loaded");
  // a gun's crew all need its Skill (Up in Arms, "Crewed"), and no Sailor and no Officer of the book has it: the party's Gunner leads
  const none9 = await sail({ op: "load", boat: SHIP }), load = [];
  check(none9.startsWith(`Refused: none of ${SHIP}'s hands can serve a gun: who: "${GUNNER.first}"`), "9. none of her hands can load: the DM is told who can, the party's Gunner", none9);
  for (let i = 0; i < 6 && (await ship()).s.guns.some((g) => g.load); i++) {
    await sail({ op: "load", boat: SHIP, who: GUNNER.first });
    m = await mark();
    await GUNNER.W.rollOwed(GUNNER.id, ASK, { sl: 4 });
    load.push(await told(m, /Every gun is loaded|Still to load/));
  }
  check(load.length > 1 && /Still to load/.test(load[0] ?? "") && /Every gun is loaded/.test(load.at(-1) ?? "") && (await ship()).s.guns.every((g) => !g.load), "9. Rounds of loading, one roll of hers each, until they are ready again", load);
  await seaDice([25, 1]);   // the 25th on deck is one of the party (22 hands before them)
  const hurt0 = await inPage((ids) => ids.map((id) => Number(game.actors.get(id).system.status.wounds.value)), crew.map((c) => c.id));
  const splinters = await sail({ op: "struck", boat: SHIP, n: 2, damage: 9 });
  const hurt1 = await inPage((ids) => ids.map((id) => Number(game.actors.get(id).system.status.wounds.value)), crew.map((c) => c.id));
  check(/is struck for 9 Damage, \d+ Wounds?/.test(splinters) && hurt1.some((w, i) => w < hurt0[i]), "9. Splinters: dice draw who on deck is struck, one of the party among them, off their sheet", { splinters, hurt0, hurt1 });
  await sail({ op: "battery", boat: SHIP, at: FOE, yards: 60, side: "starboard", modifier: -60 });   // or an 88 would hit at this range
  const burst = await crewRolls({ [GUNNER.first]: { roll: 88 } }, /gun|touches/);
  check(/A misfire \(the Gunner's 88\): Cannon \(medium\) bursts/.test(burst.line ?? "") && (await ship()).s.guns.length === 6, "9. a failed even double bursts a gun: it is gone, and those at it are struck", burst.line);

  // ---------- 10. an Ironclad: sealed, turrets, a ram ----------
  await sail({ op: "crew", boat: IRON, crew: "10 Sailor, 1 Officer", party: false });
  const turrets = await sail({ op: "guns", boat: IRON, set: ["2 Cannon (medium)"], ballast: true });
  check(/2 Cannon \(medium\) that bear any way/.test(turrets) && /She is sealed/.test(await sail({ op: "crew", boat: IRON })), "10. an Ironclad's guns stand in turrets and her hull is sealed, by her own sheet", turrets);
  await mend(FOE); await mend(IRON);
  const f1 = await look(FOE), i1 = await look(IRON);
  const ram = await sail({ op: "ram", by: { boat: IRON, move: 6 }, into: FOE, where: "amidships" }), f2 = await look(FOE), i2 = await look(IRON);
  check(/'s ram takes the shock: no harm to her/.test(ram) && i2.w === i1.w && f2.w < f1.w, "10. her ram strikes the Wolfship amidships and she takes no harm by it", { ram, wolfship: [f1.w, f2.w], ironclad: [i1.w, i2.w] });
  await sail({ op: "in", at: "a quiet cove" });
  const off = await sail({ op: "crew", boat: SHIP, crew: "none" });
  check(/paid off/.test(off) && !(await ship()).s && (await waitFor(async () => !(await card(HELM)), 8000)) === true, "10. paid off: the ship is a boat again, and My job aboard is gone from the panels", off);
  info("a fire, a hole, bailing and a boarding are test-sea-map.mjs's");
} catch (e) {
  fail("the run stopped", String(e?.stack ?? e).slice(0, 900));
}
await sleep(500);
await end({ ...start, asker: ASK, windows: crew.map((c) => c.W), copies: crew });
