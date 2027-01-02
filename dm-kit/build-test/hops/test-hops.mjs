// Hops and the mine train (#214 Build 2): the real test in Foundry (brief project-files/briefs/flying-and-hops.md, "How
// to check it worked", 7 and 8). Run from the clone's top folder with Foundry up, no player in the game, both sound
// switches off, after the push is in, every GM window reloaded and the bridge restarted (do_lines.py reads "> Do: rails"):
//   node dm-kit/build-test/hops/test-hops.mjs                  everything, on a scene and sheets of its own; bins them
//   node dm-kit/build-test/hops/test-hops.mjs --only teleport  one part: teleport shadowstep earthpool wings bridge gork npc train
//   node dm-kit/build-test/hops/test-hops.mjs --cleanup        bins what a stopped run left
//   --no-reset with any of them: no sandbox reset at the end, when Dustin's own evening stands there (as-it-was.mjs, #226)
// It stands on the flying test's ground (../flying/fly-lib.mjs): its scene "zz Flying test" (outdoors, a wall at column 20
// from the top edge down to row 14), one sandbox copy played from a headless window logged in as its player. Every click
// that moves the copy is made in that window (Rule Zero); an NPC's casts are the DM's lines. No DM turn, no sound.
// The copy's Willpower is set to 60 and put back; the spells it is given are taken off it again at the end.
import fs from "node:fs";
import { sleep, info, fail, check, finish, ev, inPage, playerWindow, J, begin, end, startFight, fresh, where, doLine, waitFor } from "../flying/fly-lib.mjs";

const argv = process.argv.slice(2), ONLY = argv.includes("--only") ? argv[argv.indexOf("--only") + 1] : null, want = (k) => !ONLY || ONLY === k;
const RESET = { reset: !argv.includes("--no-reset") };
if (argv.includes("--cleanup")) { await end(await begin(), RESET); finish(); }
const BUILD = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync("dm-kit/voice/foundry-module/malus-narrator/hop-engine.js", "utf8"))?.[1] ?? null;
const LOADED = `globalThis.MalusHop?.build === ${J(BUILD)} && !!globalThis.MalusSky?.rails`;
const T = await begin({ flagBuild: LOADED });
const pc = T.set.pc, W = playerWindow({ port: 9352, ready: LOADED }), CASTER = "zz Hop Caster", FOE = "zz Hop Foe", TRAIN = "zz Mining Carriage";
const SPELLS = ["Teleport", "Shadowstep", "Earthpool", "Grey Wings", "Bridge of Shadows", "The Hand of Gork"];
const at = async (id) => (await where([id]))[0];
const magic = (run, args) => ev(`MalusMagic.ask(${J(run)}${args !== undefined ? `, ${J(args)}` : ""})`, 120000);
const hops = () => magic("hops");
const toldSince = async (t0) => (await hops()).lines.filter((l) => l.at >= t0).map((l) => l.text);
const force = (rolls) => ev(`MalusTests.ask("force", ${J(rolls)})`, 15000).catch((e) => String(e.message));

// ---------- hands in the Claude login's page ----------
// a spell of the owned packs on an actor, cast at a Casting Number of 0 -> its id | null
const give = (tokenId, name) => inPage(async ({ tokenId, name }) => {
  const a = window.__fl.tok(tokenId).actor, key = (s) => String(s).toLowerCase().replace(/[‘’]/g, "'").replace(/\s*\([^)]*\)\s*$/, "");
  const have = a.itemTypes.spell.find((s) => key(s.name) === key(name));
  if (have) return have.id;
  for (const p of game.packs.filter((p) => p.documentName === "Item" && /^wfrp4e-/.test(p.metadata?.packageName ?? ""))) for (const e of await p.getIndex({ fields: ["type"] })) {
    if (e.type !== "spell" || key(e.name) !== key(name)) continue;
    const d = (await p.getDocument(e._id)).toObject(); delete d._id;
    foundry.utils.mergeObject(d, { system: { cn: { value: 0 }, memorized: { value: true } }, flags: { world: { hopTest: true } } });
    const [m] = await a.createEmbeddedDocuments("Item", [d]);
    return m?.id ?? null;
  }
  return null;
}, { tokenId, name }, 120000);
const willpower = (tokenId, wp) => inPage(async ({ tokenId, wp }) => { const a = window.__fl.tok(tokenId).actor, c = a.system.characteristics.wp, was = a._source.system.characteristics.wp.modifier ?? 0;
  await a.update({ "system.characteristics.wp.modifier": was + wp - c.value }); return { was, value: a.system.characteristics.wp.value, bonus: a.system.characteristics.wp.bonus }; }, { tokenId, wp });
// a Core Human as an NPC's unlinked token, this test's own
const human = (name, c, r, side = -1) => inPage(async ({ name, c, r, side }) => {
  const fl = window.__fl, s = fl.scene(), have = fl.named(name);
  if (have) { await fl.put(have, c, r, 0); return have.id; }
  const pack = game.packs.get("wfrp4e-core.actors"), e = [...(await pack.getIndex())].find((x) => x.name === "Human");
  const d = (await pack.getDocument(e._id)).toObject(); delete d._id;
  Object.assign(d, { name, folder: game.folders.find((f) => f.type === "Actor" && f.name === "Sandbox")?.id ?? null, ownership: { default: 0 }, flags: { ...(d.flags ?? {}), world: { sandbox: true, flyingTest: true } } });
  d.prototypeToken = { ...(d.prototypeToken ?? {}), name, actorLink: false, disposition: side };
  const a = await Actor.create(d, { skipItems: true, skipSpecialisationChoice: true });
  const [t] = await s.createEmbeddedDocuments("Token", [{ ...(await a.getTokenDocument({ ...fl.px(s, c, r), hidden: false }, { parent: s })).toObject(), flags: { world: { flyingTest: true } } }]);
  await fl.sleep(800);
  return t.id;
}, { name, c, r, side });
const put = (id, c, r) => inPage(async ({ id, c, r }) => window.__fl.put(window.__fl.tok(id), c, r, 0), { id, c, r });
const facts = (id) => inPage((id) => { const t = window.__fl.tok(id), a = t?.actor; return a ? { hidden: t.hidden, under: !!t.flags?.["malus-narrator"]?.hopUnder, surprised: !!a.hasCondition("surprised"), advantage: a.system.status.advantage?.value ?? 0 } : null; }, id);
const clear = (ids) => inPage(async (ids) => { for (const id of ids) { const a = window.__fl.tok(id)?.actor; if (!a) continue; const h = a.hasCondition("surprised"); if (h) await a.removeCondition("surprised", h.conditionValue ?? 1); if (a.system.status.advantage?.value) await a.setAdvantage(0); } return true; }, ids);
const fightOver = () => inPage(async () => { for (const c of [...game.combats].filter((c) => c.getFlag("world", "flyingTest"))) await c.delete(); await window.__fl.sleep(1500); return true; });
const nextRound = () => inPage(async () => { const c = game.combats.find((c) => c.getFlag("world", "flyingTest")); await c.nextRound(); await window.__fl.sleep(4000); return c.round; });
const spent = (id) => inPage((id) => { const t = window.__fl.tok(id); return { legs: [...(t.movementHistory ?? [])].map((w) => w.action ?? null), refused: globalThis.MalusMoveLimit?.refused?.().length ?? 0 }; }, id);
// an NPC's cast by the DM's line, its d100 set -> the answer
async function line(text, { die = 5, tests = [] } = {}) {
  const mark = Number((await magic("state")).lines.at(-1)?.at ?? 0);
  await magic("force", [{ roll: die }]); await force(tests);
  await magic("line", { text, mode: "tutorial" });
  const said = await waitFor(async () => { const l = (await magic("state")).lines.filter((x) => x.at > mark).map((x) => x.text); return l.length ? l.join("\n") : null; }, 60000);
  await magic("force", []); await force([]);
  await sleep(1000);
  return said ?? "(no answer)";
}

// ---------- the player's hands ----------
// a cast from the copy's sheet in their own window, its d100 set -> code's record of the card
const cast = async (itemId, { die = 5, target = null } = {}) => {
  const t0 = Date.now() - 500;
  await W.run(async ({ id, itemId, die, target }) => {
    const a = game.actors.get(id), find = () => [...(foundry.applications.instances?.values?.() ?? [])].filter((x) => typeof x?.bypass === "function" && x.actor?.id === id).at(-1);
    for (let x; (x = find());) { try { await x.close(); } catch { break; } }
    for (const t of [...game.user.targets]) t.setTarget(false, { releaseOthers: false });
    if (target) canvas.tokens.get(target)?.setTarget(true, { releaseOthers: true });
    window.__hc = { done: false };
    Promise.resolve(a.setupCast(a.items.get(itemId), { malusForce: die })).then(async (t) => { if (t) await t.roll(); window.__hc.done = true; }).catch((e) => { window.__hc = { done: true, error: String(e?.message ?? e) }; });
    let app = null;
    for (let i = 0; i < 40 && !(app = find()); i++) await new Promise((r) => setTimeout(r, 250));
    if (!app) return "no dialog";
    try { await app.constructor.submit.call(app, null); } catch { try { app.element?.querySelector?.("button[type=submit], button[data-action=submit]")?.click(); } catch {} }
    for (let i = 0; i < 40 && !window.__hc.done; i++) await new Promise((r) => setTimeout(r, 250));
    return window.__hc.error ?? "rolled";
  }, { id: pc.id, itemId, die, target });
  return waitFor(async () => { const c = (await magic("pcState")).casts.filter((x) => Number(x.at) >= t0).at(-1); return c && !["new", "applying"].includes(c.state) ? c : null; }, 25000);
};
const labels = () => W.run(() => MalusMagic.offers().map((o) => o.label));
const press = (words) => W.run(async (words) => { const o = MalusMagic.offers().find((x) => x.label.includes(words)); if (!o) return "no such button"; o.run(); await new Promise((r) => setTimeout(r, 900)); return "pressed"; }, words);
// the mouse over a square in the player's own window -> the words beside it; "pointerdown" clicks there
const mouse = (c, r, kind = "pointermove") => W.run(async ({ c, r, kind }) => {
  const s = game.scenes.find((x) => x.getFlag("world", "flyingTest") && !x.getFlag("world", "buildBin")), d = s.dimensions, x = d.sceneX + (c + 0.5) * d.size, y = d.sceneY + (r + 0.5) * d.size;
  canvas.pan({ x, y, scale: 0.6 }); await new Promise((q) => setTimeout(q, 400));
  const p = canvas.clientCoordinatesFromCanvas({ x, y }), view = canvas.app.view ?? canvas.app.canvas;
  view.dispatchEvent(new PointerEvent(kind, { clientX: p.x, clientY: p.y, button: 0, bubbles: true, cancelable: true }));
  await new Promise((q) => setTimeout(q, 300));
  return { picking: MalusMapPoint.picking(), words: [...(canvas.stage.children ?? [])].flatMap((k) => k.children ?? []).map((k) => k.text).filter((t) => typeof t === "string" && t).at(-1) ?? null };
}, { c, r, kind });
const click = async (c, r) => { const over = await mouse(c, r); await mouse(c, r, "pointerdown"); await sleep(2500); return over; };
const back = () => W.run(async () => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return MalusMapPoint.picking(); });

let caster = null, foe = null, wpWas = null, mine = {};
const HOME = [5, 20];
const home = async () => { await fresh({ tokens: [pc.token], c: HOME[0], r: HOME[1], e: 0 }); await clear([pc.token, caster, foe]); };

// 7a. the player's Teleport: the distance, a taken square, past the wall, no yards used
async function teleport() {
  await home();
  await put(foe, HOME[0] + 2, HOME[1]);
  await startFight([pc.token, foe]);
  const c = await cast(mine.Teleport);
  const got = await labels();
  check(c?.state === "owed" && got.includes("Teleport: click where you appear"), "7. Teleport: the gold button asks for the click where they appear", { state: c?.state, got });
  await press("Teleport: click where you appear");
  let m = await mouse(HOME[0] + 12, HOME[1]);
  check(m.picking && /out of range/i.test(m.words ?? ""), "7. Teleport: a spot past its 6 yards is red, out of range", m);
  await mouse(HOME[0] + 12, HOME[1], "pointerdown"); await sleep(1500);
  check((await at(pc.token)).c === HOME[0], "7. Teleport: a click out of range moves nobody");
  m = await mouse(HOME[0] + 2, HOME[1]);
  check(/somebody stands there/i.test(m.words ?? ""), "7. Teleport: a square somebody stands on is red", m);
  if (!(await W.run(() => MalusMapPoint.picking()))) await press("Teleport: click where you appear");
  await click(HOME[0] + 3, HOME[1]);
  const b = await at(pc.token), s = await spent(pc.token);
  check(b.c === HOME[0] + 3 && b.r === HOME[1] && b.e === 0, "7. Teleport: code put the copy on the square they clicked, three squares off, past the one between", b);
  check(s.legs.every((a) => a === "displace" || a === null) && !(await W.run(({ id }) => { const t = canvas.scene.tokens.get(id); return globalThis.MalusMoveLimit?.state?.(t)?.spent ?? 0; }, { id: pc.token })), "7. Teleport: no yards of the Round were used", s);
  const told = (await magic("state")).lines.at(-1)?.text ?? "";
  check(/The jump: .* is 6 yards off now, moved by code/.test(told) && !/moved out of .* reach/.test(told), "7. Teleport: the DM is told where they are, and of no free attack", told);
  await fightOver();
}
// 7b. Shadowstep: Willpower yards, past the wall, the enemies it leaves and meets are Surprised
async function shadowstep() {
  await home();
  await put(foe, HOME[0] + 1, HOME[1]); await put(caster, 30, HOME[1] - 10);
  const c = await cast(mine.Shadowstep);
  check(c?.state === "owed", "7. Shadowstep: it waits for the click", c?.state);
  await press("Shadowstep: click where you appear");
  await click(29, HOME[1] - 10);                           // behind the wall at column 20, beside the caster
  const b = await at(pc.token), f = [await facts(foe), await facts(caster)];
  check(b.c === 29 && b.r === HOME[1] - 10, "7. Shadowstep: past the wall, on the square clicked", b);
  check(f[0].surprised && f[1].surprised, "7. Shadowstep: the enemy they left and the one they appear beside are Surprised", f);
}
// 7c. Earthpool: refused through the wall, under the ground until the Round ends, then up
async function earthpool() {
  await home();
  await put(foe, HOME[0] + 9, HOME[1]); await put(caster, 40, 2);
  await startFight([pc.token, foe]);
  await cast(mine.Earthpool);
  await press("Earthpool: click where you appear");
  let m = await mouse(24, 5);
  check(/wall between/i.test(m.words ?? ""), "7. Earthpool: a spot with the wall between is red (earth and water, not stone)", m);
  if (!(await W.run(() => MalusMapPoint.picking()))) await press("Earthpool: click where you appear");
  await click(HOME[0] + 8, HOME[1]);
  let b = await at(pc.token), f = await facts(pc.token);
  check(b.c === HOME[0] && f.hidden && f.under, "7. Earthpool: in a fight the copy is under the ground, hidden, where they went down", { b, f });
  check(/under the ground/.test((await hops()).status.join(" ")), "7. Earthpool: the table state says so", (await hops()).status);
  const t0 = Date.now();
  await nextRound();
  b = await waitFor(async () => { const x = await at(pc.token); return x.c === HOME[0] + 8 ? x : null; }, 15000) ?? await at(pc.token); f = await facts(pc.token);
  check(b.c === HOME[0] + 8 && !f.hidden && !f.under, "7. Earthpool: up at the spot as the next Round starts", { b, f });
  check((await facts(foe)).surprised, "7. Earthpool: the enemy beside where they come up is Surprised");
  check((await toldSince(t0)).some((x) => /up out of the ground/.test(x)), "7. Earthpool: the DM is told", await toldSince(t0));
  await fightOver();
  await inPage(async (on) => { const s = window.__fl.scene(); await s.setFlag("world", "sceneMaker", { ...(s.getFlag("world", "sceneMaker") ?? {}), underground: on }); return true; }, true);
  await home(); await cast(mine.Earthpool); await press("Earthpool: click where you appear");
  m = await mouse(HOME[0] + 3, HOME[1]);
  await mouse(HOME[0] + 3, HOME[1], "pointerdown"); await sleep(1500);
  check((!m.picking || /underground/i.test(m.words ?? "")) && (await at(pc.token)).c === HOME[0], "7. Earthpool: on a map underground no spot is taken, and nobody moves", m);
  await back();
  await inPage(async () => { const s = window.__fl.scene(); await s.setFlag("world", "sceneMaker", { ...(s.getFlag("world", "sceneMaker") ?? {}), underground: false }); return true; });
  await magic("dropCasts", { actorId: pc.id });
}
// 7d. Grey Wings: on themselves 100 yards; an NPC's on the copy waits for their Dodge and their own button
async function wings() {
  await home();
  await put(caster, HOME[0] + 6, HOME[1]); await put(foe, 45, 25);
  await cast(mine["Grey Wings"]);
  await press("Grey Wings: click where you appear");
  await click(50, 5);                                      // 90 yards and more, past the wall
  let b = await at(pc.token);
  check(b.c === 50 && b.r === 5, "7. Grey Wings: the copy's own, far past the wall", b);
  await home();
  const said = await line(`> Cast: ${CASTER}, Grey Wings on ${pc.name} to ${FOE}`);
  info(`7. ${said}`);
  b = await at(pc.token);
  check(/owes .*Dodge.* to avoid it/.test(said) && b.c === HOME[0], "7. an NPC's Grey Wings on the copy: nobody moved, their player owes the Dodge", { said, b });
  check(!(await labels()).some((x) => /carried off/.test(x)), "7. no button before the Test");
  info(`7. the Dodge: ${J(await W.rollOwed(pc.id, "hop-dodge", { sl: -2 }))}`);
  const got = await waitFor(async () => { const l = await labels(); return l.some((x) => /Grey Wings: you are carried off/.test(x)) ? l : null; }, 20000);
  check(!!got && (await at(pc.token)).c === HOME[0], "7. the Dodge failed: the button \"You are carried off\" is theirs, and still nobody moved them", got);
  const t0 = Date.now();
  await press("Grey Wings: you are carried off"); await sleep(3000);
  b = await at(pc.token);
  check(Math.abs(b.c - 45) <= 1 && Math.abs(b.r - 25) <= 1 && !(b.c === 45 && b.r === 25), "7. on their own click code set them down on the nearest free square to the place named", b);
  check((await toldSince(t0)).some((x) => /pressed "You are carried off"/.test(x)), "7. the DM is told of the click", await toldSince(t0));
}
// 7e. Bridge of Shadows: the area first, then the place; a clear line; lands as the Round ends
async function bridge() {
  await home();
  await put(foe, HOME[0] + 20, HOME[1] + 5); await put(caster, 40, 2);
  await startFight([pc.token, foe]);
  await cast(mine["Bridge of Shadows"]);
  check((await labels()).includes("Bridge of Shadows: click the area, then where they land"), "7. Bridge of Shadows: its button", await labels());
  await press("Bridge of Shadows: click the area");
  await mouse(HOME[0], HOME[1]); await mouse(HOME[0], HOME[1], "pointerdown"); await sleep(800);
  let m = await mouse(24, 5);
  check(/something solid in the way/i.test(m.words ?? ""), "7. Bridge of Shadows: a place behind the wall is red (over things, not through them)", m);
  await click(HOME[0] + 10, HOME[1]);
  let b = await at(pc.token);
  const told = (await magic("state")).lines.at(-1)?.text ?? "";
  check(b.c === HOME[0] && /lands when this Round ends/.test(told), "7. Bridge of Shadows: in a fight nobody lands before the Round ends", { b, told });
  await nextRound();
  b = await waitFor(async () => { const x = await at(pc.token); return x.c === HOME[0] + 10 ? x : null; }, 15000) ?? await at(pc.token);
  check(b.c === HOME[0] + 10 && b.r === HOME[1], "7. Bridge of Shadows: the copy lands as its Round ends", b);
  await fightOver();
}
// 7f. The Hand of Gork and a Teleport by an NPC: the DM's lines
async function npc() {
  await home();
  await put(caster, HOME[0] + 6, HOME[1]); await put(foe, HOME[0] + 7, HOME[1]);
  await startFight([pc.token, foe]);
  let said = await line(`> Cast: ${CASTER}, Teleport`);
  check(/say where/.test(said) && /Nothing was rolled/.test(said), "7. an NPC's Teleport with no place is refused before the roll", said);
  said = await line(`> Cast: ${CASTER}, Teleport to ${FOE}`);
  info(`7. ${said}`);
  let b = await at(caster);
  check(/The jump: .* moved by code/.test(said) && !(b.c === HOME[0] + 7 && b.r === HOME[1]), "7. an NPC's Teleport to a token: moved by code to a free square beside it", { said, b });
  await put(caster, HOME[0] + 6, HOME[1] + 4);
  said = await line(`> Cast: ${CASTER}, The Hand of Gork on ${FOE} to ${pc.name}`);
  info(`7. ${said}`);
  b = await at(foe);
  const f = await facts(foe), me = await at(pc.token);
  check(Math.abs(b.c - me.c) <= 1 && Math.abs(b.r - me.r) <= 1 && /\+1 Advantage/.test(said) && f.advantage >= 1, "7. The Hand of Gork sets its own down beside the copy, with +1 Advantage", { b, f, said });
  check(me.c === HOME[0] && me.r === HOME[1], "7. the copy was not moved by any of it", me);
  said = await line(`> Cast: ${CASTER}, The Hand of Gork on ${pc.name} to ${FOE}`);
  check(/is carried off: their player has a button/.test(said) && (await at(pc.token)).c === HOME[0] && (await labels()).some((x) => /The Hand of Gork: you are carried off/.test(x)),
    "7. The Hand of Gork on the copy: no Test, their own button, nobody moved yet", said);
  await fightOver();
  await sleep(1500);
}
// 8. the mine train: the book's numbers on the cast, carts, a Critical derails it, "> Do: rails" puts it back
async function train() {
  const sm = (args) => inPage(async (args) => String(await game.macros.getName("Scene Maker").execute({ args })), args, 180000);
  await inPage(async () => { const s = window.__fl.scene(); if (!s.active) { await s.activate(); await window.__fl.sleep(3000); } return true; });
  const made = await sm({ action: "cast", who: [{ name: "Mining Carriage", as: TRAIN, at: [60, 40], hidden: false, carts: 2 }] });
  info(`8. ${made}`);
  const t = await inPage(async (name) => { const fl = window.__fl; await fl.sleep(1500); const t = fl.named(name), a = t?.actor; if (!t) return null;
    await t.update({ "flags.world.flyingTest": true }); const base = game.actors.get(t.actorId); if (base && !base.getFlag("world", "flyingTest") && base.getFlag("world", "sandbox")) await base.setFlag("world", "flyingTest", true);
    return { id: t.id, t: a.system.characteristics.t?.value, tb: a.system.characteristics.t?.bonus, w: a.system.status.wounds, move: a.system.details.move?.value, carries: a.system.status.carries?.max, type: a.system.vehicleType,
      sheet: { move: base?.system.details.move?.value, carries: base?.system.status.carries?.max, max: base?.system.status.wounds.max }, img: t.texture?.src }; }, TRAIN);
  check(!!t && /pulls 2 carts: Carries 400, Move 4/.test(made), "8. a Mining Carriage is cast with two carts", { made, t });
  if (!t) return;
  check(t.t === 55 && t.w.max === 60 && t.w.value === 60 && t.type === "land", "8. the book's numbers on it: Toughness 55, 60 Wounds, whole, a land vehicle", t);
  check(t.move === 4 && t.carries === 400 && t.sheet.move === 6 && t.sheet.carries === 200, "8. two carts: Carries 400 and Move 4 on this one, 200 and 6 on its sheet", t);
  info(`8. its picture: ${t.img}`);
  const crit = await doLine(`> Damage: ${TRAIN}, 90`).catch((e) => String(e.message));   // past its 60 Wounds: a Critical (fight-harm.js)
  info(`8. ${crit}`);
  check(/off its rails \(derailed\)/.test(crit ?? "") && /derailed/.test(String(await ev("MalusMagic.statusLine(game.scenes.active)"))), "8. a Critical on it derails it, and the table state shows it", crit);
  const before = await at(t.id);
  const moved = await doLine(`> Move: ${TRAIN} to 50,40`).catch((e) => String(e.message));
  const stays = await at(t.id);
  check(stays.c === before.c && stays.r === before.r, "8. derailed, a > Move: of it moves nothing", { moved, before, stays });
  info(`8. the Move line said: ${moved}`);
  const back = await doLine(`> Do: rails ${TRAIN}`);
  check(/back on its rails/.test(back) && !/derailed/.test(String(await ev("MalusMagic.statusLine(game.scenes.active)"))), "8. > Do: rails puts it back", back);
  check(/no Mining Carriage/.test(await doLine(`> Do: rails ${FOE}`)), "8. > Do: rails on anything else is refused");
}

try {
  await W.open(pc.player);
  info(`${pc.player}'s window is in`);
  check((await W.pv("globalThis.MalusHop?.build ?? null")) === BUILD, `0. the player's window runs ${BUILD}`);
  await ev(`MalusTests.ask("quiet", true)`, 15000).catch(() => null);
  await ev(`MalusFight.ask("quiet", true)`, 15000).catch(() => null);      // hop.js tells the DM nothing while it is on
  await ev("(MalusRoundEnd.quiet = true, true)").catch(() => null);
  await fresh({ tokens: [pc.token], c: HOME[0], r: HOME[1], e: 0 });
  caster = await human(CASTER, 40, 2); foe = await human(FOE, HOME[0] + 2, HOME[1]);
  wpWas = (await willpower(pc.token, 60)).was;
  const cw = await willpower(caster, 60);
  for (const s of SPELLS) { mine[s] = await give(pc.token, s); await give(caster, s); }
  check(SPELLS.every((s) => mine[s]) && cw.bonus === 6, "set-up: the owned packs gave the six spells; Willpower 60 for both casters", { mine, cw });
  const PARTS = { teleport, shadowstep, earthpool, wings, bridge, gork: npc, train };
  for (const [k, part] of Object.entries(PARTS)) {
    if (!want(k) && !(k === "gork" && want("npc"))) continue;
    info(`---------- ${k}`);
    try { await part(); } catch (e) { fail(`the ${k} part stopped`, String(e?.stack ?? e).slice(0, 500)); }
    await fightOver().catch(() => null); await force([]); await magic("force", []).catch(() => null);
    await magic("dropCasts", { actorId: pc.id }).catch(() => null);
  }
} catch (e) { fail("the run stopped", String(e?.stack ?? e).slice(0, 600)); }
finally {
  await force([]);
  await fightOver().catch(() => null);
  await magic("dropCasts", { actorId: pc.id }).catch(() => null);
  await inPage(async ({ id }) => (await MalusTests.dropOwed({ actor: game.actors.get(id) })).length, pc).catch(() => 0);
  // the copy as it was: its Willpower, and the spells this test gave it taken off again
  const put0 = await inPage(async ({ id, was }) => { const a = game.actors.get(id); if (was !== null) await a.update({ "system.characteristics.wp.modifier": was });
    const ids = a.items.filter((i) => i.getFlag("world", "hopTest")).map((i) => i.id); if (ids.length) await a.deleteEmbeddedDocuments("Item", ids);
    const h = a.hasCondition("surprised"); if (h) await a.removeCondition("surprised", h.conditionValue ?? 1);
    for (const s of game.scenes) { const l = s.getFlag("malus-narrator", "hops"); if (Array.isArray(l) && l.length && s.getFlag("world", "flyingTest")) await s.setFlag("malus-narrator", "hops", []); }
    return { spells: ids.length, wp: a.system.characteristics.wp.value }; }, { id: pc.id, was: wpWas }).catch((e) => String(e?.message ?? e));
  info(`the copy put back: ${J(put0)}`);
  await ev(`MalusTests.ask("quiet", false)`, 15000).catch(() => null);
  await ev(`MalusFight.ask("quiet", false)`, 15000).catch(() => null);
  await ev("(MalusRoundEnd.quiet = false, true)").catch(() => null);
  await W.close();
  await end(T, RESET);
}
info("then the tests of what it touched: magic/test-summoning.mjs, magic/test-areas.mjs, magic/test-pc-casting.mjs, flying/test-flying.mjs, mounts/test-skycraft.mjs, move-limit/test-move-limit.mjs");
finish();
