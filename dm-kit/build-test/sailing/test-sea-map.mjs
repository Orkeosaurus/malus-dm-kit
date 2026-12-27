// The sea on a battle map, and ships that burn, fill and are boarded (sailing #132, Build 3; brief
// project-files/briefs/sailing.md, "Build 3: the map half"): the real test in Foundry, for the PC step. Run it from the clone's
// top folder with Foundry up, no player in the game and no music, the push deployed (tools/deploy.ps1: scene-maker.js,
// dm-helper.js) and every GM window reloaded (reload-gm.mjs --if-stale):
//   node dm-kit/build-test/sailing/test-sea-map.mjs              every check, then the sandbox reset and the bin
//   node dm-kit/build-test/sailing/test-sea-map.mjs --only 2,4   the set-up and those steps alone (1 to 5 share a skiff, 6 to 8 two ships)
//   node dm-kit/build-test/sailing/test-sea-map.mjs --keep       leaves the scenes, the boats and the copies as they end
//   node dm-kit/build-test/sailing/test-sea-map.mjs --cleanup    bins the scenes and the boats (nothing deleted)
//   then, as they stood before this build: test-sailing.mjs, test-big-ship.mjs, ../vehicles/test-boats.mjs and the Sandbox check
// It backs the world up first and works in the sandbox only: open water of its own under a strip of shore, and the ready maps of
// four ships' decks (pictures alone, fetch-ship-maps.py). Two sandbox copies, each played from its own headless Edge window: D, given Sail, steers the
// skiff the DM cast; H goes along. A second skiff lies in the way. A Carrack and a Wolfship from the Sea of Claws' sheets, with crews of
// NPCs, fight without a map and then on the Carrack's deck. The voyage's weather is set where a check needs it, and the dice where
// a roll decides one. Nothing is told to the DM while it runs. Prints PASS / FAIL / INFO lines; exits 1 on a FAIL. Last each of the
// four decks is opened and drawn with its walls showing, one screenshot a deck in the temp folder: a person looks whether every wall,
// door and rail lies on the one in the picture.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { sleep, fail, info, check, ev, inPage } from "../fight-engine/fight-lib.mjs";
import { cdp, screenFor, SHOT_CSS, SHOT_CSS_LIST } from "../effects/fx-lib.mjs";
import { onTheWater } from "../vehicles/boat-lib.mjs";
import {
  argv, at, begin, clearDigest, drive, dropOwed, end, endFight, first, forceHere, J, lastTest, look, moved, named, nextTurnOf, quiet, S, SM, sq,
  startFight, still, tableLine, target, waitFor, wheels, useMap
} from "../vehicles/vehicle-lib.mjs";
import { askT, CLEAR, E, drop, helpers, learn, look as sheetOf, patch, putBoats, sail, seaDice } from "./sea-lib.mjs";

const BY = "the sea on a map test (#132)", KEY = "sea", DECK = "ship", PLACE = "zz Sea test deck";
const ONLY = argv.includes("--only") ? String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number) : null;
// CALLED: what the DM calls her; SKIFF: the Sea of Claws' own name, which her sheet and her token wear
const CALLED = "Fishing Skiff", SKIFF = "Skiff", RIVER = "zz Test Ferry Skiff", MOORED = "zz Test Moored Skiff", SHIP = "zz Test Sea Carrack", FOE = "zz Test Sea Wolfship", CORSAIR = "zz Test Corsair";
const COLS = 60, ROWS = 40, SHORE = 8;                              // the water is every row from SHORE down
const WATER = [[[0, SHORE * S], [COLS * S, SHORE * S], [COLS * S, ROWS * S], [0, ROWS * S]]];

if (argv.includes("--cleanup")) { await inPage(helpers, { BY }); info(`binned: ${(await inPage(() => window.__sea.bin())).join(", ") || "no boats"}`); }
const T = await begin({ by: BY, D: [6, SHORE - 1], H: [8, SHORE - 1], scenes: [{ key: KEY, name: "zz Sea test water", cols: COLS, rows: ROWS, more: { sceneMaker: { water: WATER } } }] });
const { D, H, PD, PH } = T, DN = first(D.name), HN = first(H.name), ids = [D.id, H.id];
let boat = null, moored = null, foe = null;
const { onWater, boatOf, diceHere, heard, strike, ready, crewUp, refusedOf, binCasts, step, failures, cast, openDeck, marker, byTiller, onDeck } = onTheWater({ T, KEY, DECK, PLACE, only: ONLY, everyone: () => [D.token, H.token] });

// ---------- in the page ----------
// what the map knows of a token: whose sheet it wears, and whether that sheet is its own
const wears = (id) => onWater(({ key, id }) => { const t = window.__vt.scene(key).tokens.get(id); return { actor: t.actorId, linked: !!t.actorLink, words: MalusVehicle.paceWords(t) }; }, { id });
// the voyage's skiff steered from here round these points by D's own hand -> how she stands then
const steer = async (dc, dr, via) => {
  const { x, y } = (await look(boat.id)).v, to = ([c, r]) => ({ x: x + c * S, y: y + r * S }), end = to([dc, dr]);
  info(`   ${DN} steers her by ${J(via)} to ${dc}, ${dr}: ${await PD.drag(boat.id, end.x, end.y, via.map(to))}`);
  const l = await still(boat.id);
  if (l.v.x !== end.x || l.v.y !== end.y) info(`   she stands at ${sq(l.v)}, facing ${l.face}: ${J(await PD.refused())}; ${J(await PD.overLimit())}`);
  return l;
};
// a drag that is not to go through: she stands where she stood -> why, by the player's own window
const held = async (dc, dr) => { const l0 = await look(boat.id), l1 = await drive(PD, boat.id, dc, dr); return { stays: J(moved(l0, l1)) === "[0,0]", why: await refusedOf(PD) }; };
const wind = (w, from = "west", more = {}) => patch(SKIFF, { ...CLEAR, "weather.wind": w, wind: from, last: null, ...more });
const boatState = (name) => inPage((n) => { const a = window.__sea.boat(n); return { ...MalusBoat.stateOf(a), w: Number(a.system.status.wounds.value) }; }, name);
const inHull = (line) => [...String(line ?? "").matchAll(/takes (\d+) Damage to her hull/g)].map((m) => Number(m[1]));
// the next step of a chase between two crews of NPCs: every hand's roll the same, so that the ships' own Moves decide it
const level = () => forceHere(Array.from({ length: 12 }, () => ({ roll: 45 })));
const aboutHull = async (boat, more) => sail({ op: "hull", boat, ...more });

try {
  await quiet(true);
  await clearDigest();
  await inPage(helpers, { BY });
  const table = await askT("state");
  check(await ev("globalThis.MalusSail?.build") === E.BUILD && ["sail", "boat_avoid"].every((h) => (table.handlers ?? []).includes(h)), `0. this login and the table's window have ${E.BUILD}`, table.handlers);
  await PD.open(D.player);
  await PH.open(H.player);
  await dropOwed(ids);
  await drop("sail");
  info(`${DN}: ${J(await learn(PD, D.id, { "Sail (Coastal)": 20, "Swim": 15 }))}`);
  info(`boats' cast sheets of earlier runs put in the bin: ${(await binCasts(BY)).join(", ") || "none"}`);

  // ---------------------------------------------------------------------------------------------------------------------
  // The skiff the DM cast is put to sea: by her own sheet from then on. Every step of the skiff's needs this one.
  const aSkiff = !ONLY || ONLY.some((n) => n <= 5), ships = !ONLY || ONLY.some((n) => n >= 6 && n <= 8);
  if (aSkiff) {
    info("---------- 1. a skiff the DM cast is put to sea ----------");
    const said0 = await SM({ action: "cast", who: [{ name: CALLED, as: RIVER, at: at(4, 30), hidden: false }] }), river = await waitFor(() => named(RIVER), 10000);
    if (!river) throw new Error(`no skiff on the water: ${said0}`);
    const own = await wears(river.id);
    check(/12 yards a Round/.test(said0) && !/at sea/.test(said0), "1. nobody is at sea: a skiff makes the river's 12 yards a Round", said0);
    await inPage(async (id) => { await game.actors.get(id).setFlag("world", "sailTest", true); return true; }, own.actor);
    await seaDice([1, 4, 1, 2, 1]);
    const out = await sail({ op: "out", boat: CALLED, to: "Far Haven", miles: 60, heading: "east", tiller: DN, aboard: [DN, HN], coast: true });
    check(out.startsWith(`${SKIFF} puts out for Far Haven, 60 miles to the east, sailed by ${DN}`), "1. a skiff the DM cast can put to sea", out);
    await wind("light");
    const said = await SM({ action: "cast", who: [{ name: CALLED, at: at(14, SHORE + 2), hidden: false }] });
    info(`1. ${said.split("\n").slice(0, 3).join(" | ").slice(0, 500)}`);
    boat = await waitFor(() => named(SKIFF), 10000);
    moored = await cast({ name: CALLED, as: MOORED, at: at(44, 20) });
    if (!boat || !moored) throw new Error("the skiffs are not on the water");
    const mine = await wears(boat.id), other = await wears(moored.id);
    check(mine.linked && mine.actor === own.actor && /yards a Round at sea/.test(said), "1. cast by her name she is herself, on her own sheet, and the DM is told what she makes at sea", { mine, said });
    check(!other.linked && other.actor !== own.actor, "1. another of her kind gets a sheet of its own", other);
  }

  await step(2, "her yards go by the wind", async () => {
    await wind("near", "west", { last: { sl: 2, push: 0 } });
    await ready(boat.id, 10, SHORE);
    const l0 = await crewUp(boat.id, { hand: "btiller" }), w = await wears(boat.id);
    check(l0.paces.walk === 8 && /9\.5 yards before the wind, 5 yards against it/.test(w.words), "2. Move 3 and good speed by her last Test: 8 yards a Round, 9.5 before a Near Gale and 5 against it", { paces: l0.paces, words: w.words });
    await startFight([D.token, H.token]);
    const far = await held(5, 0);
    check(far.stays, "2. ten yards before the wind are too many", { far, limit: await PD.overLimit() });
    const l1 = await drive(PD, boat.id, 4, 0);
    check(J(moved(l0, l1)) === "[4,0]" && l1.people.length === 2, "2. eight are not, and everyone aboard goes with her", moved(l0, l1));
    await nextTurnOf(D.token);
    const back = await held(-3, 0), l2 = await drive(PD, boat.id, -2, 0);
    check(back.stays && J(moved(l1, l2)) === "[-2,0]", "2. against it six are too many, four are not", { back, went: moved(l1, l2) });
    await endFight();
  });

  await step(3, "no wind, a storm, a Strong Gale across her", async () => {
    await ready(boat.id, 10, SHORE + 6);
    await crewUp(boat.id, { hand: "btiller" });
    await wind("doldrums");
    const calm = await held(3, 0);
    check(calm.stays && /there is no wind at all/.test(calm.why), "3. becalmed she does not move under sail, and her player is told why", calm);
    await wind("storm");
    const storm = await held(3, 0);
    check(storm.stays && /battened down in this storm/.test(storm.why), "3. nor in a Violent Storm", storm);
    await wind("strong");
    const across = await held(0, 5);
    check(across.stays && /cannot carry sail across a Strong Gale from the west or into it/.test(across.why), "3. a Strong Gale lets her sail only before it", across);
    const l0 = await look(boat.id), l1 = await drive(PD, boat.id, 3, 0);
    check(J(moved(l0, l1)) === "[3,0]", "3. before it she runs", moved(l0, l1));
  });

  await step(4, "steered round a boat that lay in her way", async () => {
    await wind("light");
    await ready(moored.id, 24, 20);
    await ready(boat.id, 10, SHORE);
    await crewUp(boat.id, { hand: "btiller" });
    await ready(boat.id, 10, 20);
    const b0 = await boatOf(boat.id), m0 = await boatOf(moored.id);
    let t0 = Date.now();
    const l1 = await steer(30, 4, [[0, 8]]);
    check(J(sq(l1.v)) === "[40,24]", "4. her player steers her round it", sq(l1.v));
    const asked = await heard(t0, /steers .* round .*, \d+ yards off as she began/);
    check(!!asked && asked.includes(MOORED), "4. the DM hears what lay in her way, and how far off", asked);
    const owed = await PD.rollOwed(D.id, "boat_avoid", 95), bad = await tableLine(t0, /cannot keep /);
    info(`4. ${owed}`);
    const b1 = await boatOf(boat.id), m1 = await boatOf(moored.id), hits = inHull(bad);
    check(/difficult/i.test(owed) && hits.length === 2 && b1.w < b0.w && m1.w < m0.w, "4. a Difficult Manoeuvre Test at under fifty yards; failed, both boats take the sea's sum", { bad, w: [b0.w, b1.w, m0.w, m1.w] });
    check(J(sq((await still(boat.id)).v)) === "[40,24]", "4. and code leaves her where her player steered her");
    await ready(boat.id, 10, 20);
    t0 = Date.now();
    await steer(30, 0, [[0, 8], [30, 8]]);                             // up again behind it, so that she ends turned north
    info(`4. ${await PD.rollOwed(D.id, "boat_avoid", 2)}`);
    const good = await tableLine(t0, /clear of /);
    check(!!good && !inHull(good).length && (await boatOf(boat.id)).w === b0.w, "4. passed, she is clear of it", good);
    t0 = Date.now();
    await drive(PD, boat.id, 0, -4);
    check(!(await heard(t0, /steers .* round /, 5000)), "4. a straight course asks for nothing");
  });

  await step(5, "she runs a boat down, and her sheet goes back to sea with it", async () => {
    await wind("light");
    await ready(boat.id, 10, SHORE);
    await crewUp(boat.id, { hand: "btiller" });
    await ready(boat.id, 10, 20);
    await ready(moored.id, 22, 18);
    await onWater(async ({ key, id }) => { await MalusVehicle.test.turn(window.__vt.scene(key).id, id, "n"); return true; }, { id: moored.id });
    const m = await still(moored.id);
    info(`5. the moored skiff lies across her bow at ${sq(m.v)}, facing ${m.face}; ${DN} targets ${(await target(PD, moored.id)).join()}`);
    const b0 = await boatOf(boat.id), m0 = await boatOf(moored.id), t0 = Date.now(), pressed = await PD.press(D.id, "vram", boat.id, { with: moored.id });
    info(`5. ${pressed}; ${await PD.rollOwed(D.id, "vehicle_ram", 5)}`);
    const line = await tableLine(t0, /run into each other|runs? into/), roll = await lastTest(D.id), side = { t: 40, w: 20 };
    const sum = E.collide({ from: { ...side, m: 3 }, into: side, struck: "amidships", steer: [{ sl: Math.max(0, roll?.sl ?? 0), want: "worse" }] }), hits = inHull(line), b1 = await boatOf(boat.id), m1 = await boatOf(moored.id);
    check(/amidships/.test(line ?? "") && J(hits) === J([sum.into.damage, sum.from.damage]), `5. amidships, by the sea's sum: ${sum.into.damage} Damage to the one she struck, ${sum.from.damage} to her`, { line, roll });
    check(b1.w < b0.w && m1.w < m0.w, "5. off both sheets", { w: [b0.w, b1.w, m0.w, m1.w] });
    const s = await sheetOf(SKIFF);
    check(s.w === b1.w && !!s.v, "5. what the map did to her is on the sheet that is at sea", { sheet: s.w, map: b1.w });
    await target(PD, "none");
    const home = await sail({ op: "in", at: "a quiet cove" });
    check(/is in at a quiet cove/.test(home), "5. she comes in", home);
    await ready(boat.id, 10, 20);
    check((await look(boat.id)).paces.walk === 12, "5. with nobody at sea a skiff goes by the river's rules again", (await look(boat.id)).paces);
  });

  // ---------------------------------------------------------------------------------------------------------------------
  if (ships) {
    await putBoats([["Carrack", SHIP], ["Wolfship", FOE]]);
    for (const [name, crew] of [[SHIP, "20 Sailor, 2 Officer"], [FOE, "40 Sailor, 3 Officer"]]) check((await sail({ op: "crew", boat: name, crew, party: false })).startsWith(`${name}'s crew: `), `6. ${name} has her crew, nobody of the party among them`);
  }
  await step(6, "a sea fight without a map: water, fire, bailing", async () => {
    const c0 = await sheetOf(SHIP), f0 = await sheetOf(FOE);
    check(/is holed and fills/.test(await aboutHull(SHIP, { hole: 2 })), "6. the Carrack is holed by the DM's word");
    await level();
    const one = await sail({ op: "chase", quarry: SHIP, pursuer: FOE, distance: 60, water: "open", reach: 2 }), b1 = await boatState(SHIP);
    check(/Each step is ten Rounds/.test(one) && /After 10 Rounds/.test(one) && b1.fill === 20, "6. a chase's step is ten Rounds of water in her: 20", { one, fill: b1.fill });
    check(/burns: 3 Ablaze in the hull/.test(await aboutHull(FOE, { fire: 3 })), "6. the Wolfship burns");
    await diceHere([5, 1]);                                           // Fire Intensity: it burns on
    await level();
    const two = await sail({ op: "chase" }), f2 = await boatState(FOE), b2 = await boatState(SHIP);
    check(/After 11 Rounds/.test(two) && new RegExp(`The fire takes 3 Wounds from ${FOE}`).test(two) && f2.w === f0.w - 3 && b2.fill === 22, "6. now a step is one Round: 3 Wounds off the one, 2 of water in the other", { two, f2, b2 });
    check(/Refused: a chase is on/.test(await sail({ op: "round" })), "6. a chase counts its own Rounds");
    await sail({ op: "chase", end: true });
    check(new RegExp(`The fire on ${FOE} is out`).test(await aboutHull(FOE, { fire: 0 })), "6. the fire is put out by the DM's word");
    await seaDice([3, 12, 28, 60, 97]);
    const baled = await sail({ op: "bail", boat: SHIP, hands: 5 }), b3 = await boatState(SHIP), left = Number(/(\d+) out of her/.exec(baled)?.[1]);
    check(/5 hands of .* bail for ten Rounds: [1-4] of 5 Strength Tests passed/.test(baled) && left > 0 && b3.fill === 42 - left, "6. five hands bail for ten Rounds: twenty more come in, and what they passed goes out", { baled, fill: b3.fill });
    const slow = await sheetOf(SHIP);
    check(b3.fill * 2 < c0.hull.sail.t || slow.hull.sail.m < c0.hull.sail.m, "6. half full she loses a Move", { fill: b3.fill, m: [c0.hull.sail.m, slow.hull.sail.m] });
    const on = await sail({ op: "round", boat: [SHIP, FOE], rounds: 2 }), b4 = await boatState(SHIP);
    check(/^2 Rounds on\./.test(on) && b4.fill === b3.fill + 4, "6. outside a chase the DM counts the Rounds", { on, fill: b4.fill });
  });

  await step(7, "boarded, on her own deck, and one that goes down", async () => {
    await inPage(async (names) => { for (const n of names) { const a = window.__sea.boat(n); await a.update({ "flags.world.-=malusBoat": null }); await a.update({ "system.status.wounds.value": Number(a.system.status.wounds.max) }); } return true; }, [SHIP, FOE]);
    const by = await sail({ op: "board", by: FOE, into: SHIP });
    check(/lies alongside/.test(by) && /40 Sailor/.test(by) && /20 Sailor/.test(by) && by.includes(`map: "ship-tartane", boat: "${SHIP}"`), "7. alongside: both crews' numbers, and how a Carrack's deck is opened", by);
    await aboutHull(SHIP, { hole: 2 });
    await aboutHull(FOE, { hole: 1 });
    const o = await openDeck(SHIP, { map: "ship-tartane" }), m = o && await marker(SHIP);
    if (!m) throw new Error("no marker on her deck");
    check(/stands for the deck of/.test(o.said) && m.w === 1 && m.h === 1 && m.sheet.t === 55 && m.sheet.wounds === 90, "7. a small trader's map stands for her deck, her marker one square on her own sheet: T 55, 90 Wounds", { said: o.said, m });
    useMap(DECK);
    const dt = await onDeck(D.id);
    if (!dt) throw new Error("the party is not on her deck");
    await SM({ action: "cast", who: [{ name: "Human", as: CORSAIR, at: "the deck", hidden: false }] });
    foe = await waitFor(() => named(CORSAIR), 10000);
    if (!foe) throw new Error("no corsair on the deck");
    await byTiller(m, foe.id, 0, -1);
    await startFight([dt.id, foe.id]);
    check(/Refused: the fight on the map counts their Rounds/.test(await sail({ op: "round" })), "7. the fight on her deck counts both ships' Rounds");
    await nextTurnOf(dt.id);
    const filled = await waitFor(async () => { const s = [(await boatState(SHIP)).fill, (await boatState(FOE)).fill]; return J(s) === "[2,1]" ? s : null; }, 15000) ?? [(await boatState(SHIP)).fill, (await boatState(FOE)).fill];
    check(J(filled) === "[2,1]", "7. a Round: 2 in the one, 1 in the one alongside", filled);
    const w0 = (await boatState(SHIP)).w, hit = await strike(`> Attack: ${CORSAIR} on ${m.name}, +40 a clear swing`, [12], [50]), w1 = (await boatState(SHIP)).w;
    // by the book's Size table no Human harms a ship this big: her sheet is asked, and says so
    check(hit.includes(`too small to harm a boat of ${SHIP}'s Size`) && w1 === w0, "7. a blow at the marker is a blow at the ship, by her own Size", { hit, w: [w0, w1] });
    await endFight();
    check(/are clear of each other/.test(await sail({ op: "board", end: "the ropes are cut" })), "7. the boarding ends");
    check(/or in 2 Rounds of a chase or a fight/.test(await aboutHull(FOE, { hole: 70 })), "7. a hole of 70: two Rounds, the DM hears");
    const warned = await sail({ op: "round", boat: FOE, rounds: 5 }), last = await boatState(FOE);
    check(/^1 Round on of the 5.* is going down \(\d+ of 65\): at this Round's end/.test(warned) && !last.sunk, "7. the Round before the last one stops there and warns", { warned, last });
    const down = await sail({ op: "round", boat: FOE }), gone = await boatState(FOE);
    check(/goes down/.test(down) && gone.sunk, "7. the next one has her down", { down, gone });
    check(/Refused: .* has gone down/.test(await sail({ op: "board", by: FOE, into: SHIP })), "7. and lies alongside nobody");
  });

  await step(8, "the four ships' decks, each a picture with walls of its own", async () => {
    const { findGamePage } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href), page = (await findGamePage()).page;
    const maps = JSON.parse(fs.readFileSync("dm-kit/foundry/map-catalogue.json", "utf8")).maps.filter((m) => /^ship-/.test(m.id));
    await inPage(async (names) => { for (const n of names) await window.__sea.boat(n).update({ "flags.world.-=malusBoat": null }); return true; }, [SHIP]);
    await cdp(page, "Page.bringToFront").catch((e) => info(`could not bring the hidden login to the front (${e.message})`));
    await inPage(screenFor, { on: true, css: SHOT_CSS, list: SHOT_CSS_LIST });
    try {
      for (const { id, source: src, marks } of maps) {
        const o = await openDeck(SHIP, { map: id, place: `zz Sea test ${id}`, key: id });
        if (!o) continue;
        const got = await inPage(async ({ id, src }) => {
          const s = window.__vt.scene(id), tex = await foundry.canvas.loadTexture(src.img).catch(() => null), d = s.dimensions;
          const shown = (s.initialLevel ?? s.levels?.contents?.[0])?.background?.src ?? s.background?.src;
          const eng = globalThis.MalusPlacement, wet = s.flags.world.sceneMaker?.water ?? [];
          const mid = (t) => ({ x: t._source.x + t._source.width * d.size / 2, y: t._source.y + t._source.height * d.size / 2 });
          for (let i = 0; i < 40 && (canvas.scene?.id !== s.id || !canvas.ready); i++) await window.__vt.sleep(250);
          return { shown, here: canvas.scene?.id === s.id, tex: tex && [tex.width, tex.height], dims: [d.sceneX, d.sceneY, d.sceneWidth, d.sceneHeight, d.size, s.grid.type], walls: s.walls.size, doors: s.walls.filter((w) => w.door).length, open: s.walls.filter((w) => w.ds === 1).length,
            tokens: s.tokens.map((t) => ({ name: t.name, deck: MalusVehicle.isDeck(t), at: mid(t), wet: wet.some((p) => eng.inPoly(mid(t), p.map(([x, y]) => ({ x, y })))) })) };
        }, { id, src });
        const lines = marks.walls.reduce((n, w) => n + w.line.length - 1, 0), doors = marks.walls.filter((w) => w.door).length, open = marks.walls.filter((w) => w.open).length;
        check(got.here && got.shown === src.img && J(got.tex) === J([src.width, src.height]) && J(got.dims) === J([0, 0, src.width, src.height, src.grid, 1]), `8. ${id}: her picture is shown at its own size, on squares`, got);
        check(got.walls === lines && got.doors === doors && got.open === open, `8. ${id}: ${lines} walls, ${doors} of them doors`, got);
        const crew = got.tokens.filter((t) => !t.deck);
        check(got.tokens.some((t) => t.deck) && crew.length >= 2 && !crew.some((t) => t.wet), `8. ${id}: her marker at the tiller, the party on her deck and nobody in the sea`, got.tokens);
        const said = await SM({ action: "check" });
        check(/nothing in a wrong place/.test(said), `8. ${id}: nobody on a wall or a gun`, said);
        await inPage(async ({ w, h }) => { canvas.tokens.releaseAll(); canvas.walls.activate(); await canvas.animatePan({ x: w / 2, y: h / 2, scale: Math.min(window.innerWidth / w, window.innerHeight / h) * 0.98, duration: 0 }); await window.__vt.sleep(1500); return true; }, { w: src.width, h: src.height });
        try {
          const file = path.join(os.tmpdir(), `malus-deck-${id}.png`);
          fs.writeFileSync(file, Buffer.from((await cdp(page, "Page.captureScreenshot", { format: "png" })).data, "base64"));
          info(`8. look: ${file}`);
        } catch (e) { info(`8. ${id}: no screenshot (${e.message})`); }
        await inPage(() => { canvas.tokens.activate(); return true; });
      }
    } finally { await inPage(screenFor, { on: false }).catch(() => null); }
  });

  await step(9, "nothing of the sea's code failed in the table's window", async () => {
    const bad = await failures(/boat|sail/i);
    check(!bad.length, "9. nothing threw there", bad);
  });
} catch (e) {
  fail("the run stopped", String(e?.stack ?? e).slice(0, 900));
} finally {
  await forceHere([]).catch(() => null);
  for (const there of [false, true]) await seaDice([], there).catch(() => null);
  await drop("sail").catch(() => null);
  await sail({ op: "in" }).catch(() => null);
  await inPage(async () => { try { await game.journal.getName("DM Helper (Sandbox)")?.unsetFlag("world", "malusSeaJobs"); } catch { /* none kept */ } return true; }).catch(() => null);
  await wheels({ dice: [], mishaps: [] }).catch(() => null);
  if (!argv.includes("--keep")) info(`binned: ${(await inPage(() => window.__sea.bin()).catch((e) => [e.message])).join(", ") || "nothing"}`);
  await sleep(500);
  await end({ by: BY, ...T });
}
