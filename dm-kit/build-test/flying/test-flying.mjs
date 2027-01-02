// Flying mounts (#214 Build 1): the real test in Foundry (brief project-files/briefs/flying-and-hops.md, "How to check it
// worked", 1 to 6). Run from the clone's top folder with Foundry up, no player in the game, both sound switches off:
//   node dm-kit/build-test/flying/test-flying.mjs                 everything, on a scene and sheets of its own; bins them
//   node dm-kit/build-test/flying/test-flying.mjs --only speed    one part: steed speed falls bolt spell journey
//   node dm-kit/build-test/flying/test-flying.mjs --cleanup       bins what a stopped run left
//   --no-reset with any of them: no sandbox reset at the end, when Dustin's own evening stands there (as-it-was.mjs, #226)
// A sandbox copy is played from a headless window logged in as its player: every move and press of the copy's is made there
// (Rule Zero). The DM's lines go through the bridge as the DM writes them. No DM turn, no sound, sandbox only.
import { sleep, info, fail, check, finish, ev, inPage, playerWindow, J, begin, end, cleanup, startFight, fresh, drag, press, where, doLine, digest, newLine, waitFor } from "./fly-lib.mjs";

const argv = process.argv.slice(2), ONLY = argv.includes("--only") ? argv[argv.indexOf("--only") + 1] : null, want = (k) => !ONLY || ONLY === k;
const RESET = { reset: !argv.includes("--no-reset") };
if (argv.includes("--cleanup")) { await end(await begin(), RESET); finish(); }
const LOADED = "!!globalThis.MalusSky?.falls && !!globalThis.MalusMount?.steed && !!globalThis.MalusMoveLimit";
const T = await begin({ flagBuild: LOADED });
const pc = T.set.pc, W = playerWindow({ port: 9351, ready: LOADED }), FIRST = pc.name.split(/\s+/)[0], SNOW = "zz Snow";
let mount = null;                    // the Pegasus: {id, token}
const both = () => [pc.token, mount.token];
const at = async (id) => (await where([id]))[0];
const pair = async () => { const [r, m] = await where(both()); return { r, m }; };

// ---------- hands in the Claude login's page ----------
const made = (names) => inPage(async (names) => {       // this test's sheets, marked so the clean-up finds them
  const out = [];
  for (const a of game.actors.filter((a) => names.includes(a.name) && a.getFlag("world", "sandbox") && !a.getFlag("world", "buildBin"))) {
    if (!a.getFlag("world", "flyingTest")) await a.setFlag("world", "flyingTest", true);
    const f = a.getFlag("world", "malusMount") ?? {}, t = window.__fl.scene().tokens.find((x) => x.actorId === a.id && !x.hidden);
    out.push({ id: a.id, name: a.name, token: t?.id ?? null, owner: f.owner ?? null, how: f.how ?? null, sheet: f.sheet ?? null, wounds: a.system.status.wounds.value, max: a.system.status.wounds.max, size: a.system.details.size?.value,
      table: a.system.details.hitLocationTable?.value, traits: MalusMount.traitsOf(a), players: game.users.filter((u) => !u.isGM && a.testUserPermission(u, "OWNER")).map((u) => u.name) });
  }
  return out;
}, names);
// whole again: full Wounds, no Condition; who: token ids
const whole = (ids) => inPage(async (ids) => {
  for (const id of ids) {
    const a = window.__fl.tok(id)?.actor; if (!a) continue;
    for (const c of ["dead", "unconscious", "prone", "stunned", "broken", "fatigued", "entangled", "surprised", "ablaze", "bleeding"]) { const h = a.hasCondition?.(c); if (h) { try { await a.removeCondition(c, h.conditionValue ?? 1); } catch {} } }
    const w = a.system.status.wounds; if (w.value < w.max) await a.update({ "system.status.wounds.value": w.max });
    const cb = game.combats.find((c) => c.getFlag("world", "flyingTest"))?.combatants.find((x) => x.tokenId === id); if (cb?.defeated) await cb.update({ defeated: false });
  }
  await window.__fl.sleep(1500); return true;
}, ids);
const cond = (id, c, n = 1) => inPage(async ({ id, c, n }) => { await window.__fl.tok(id).actor.addCondition(c, n); await window.__fl.sleep(2500); return true; }, { id, c, n });
const uncond = (id, c) => inPage(async ({ id, c }) => { const a = window.__fl.tok(id).actor, h = a.hasCondition(c); if (h) await a.removeCondition(c, h.conditionValue ?? 1); await window.__fl.sleep(1200); return true; }, { id, c });
const facts = (id) => inPage((id) => { const a = window.__fl.tok(id)?.actor; return a ? { wounds: a.system.status.wounds.value, prone: !!a.hasCondition("prone"), dead: !!a.hasCondition("dead"), broken: a.hasCondition("broken")?.conditionValue ?? 0, fatigued: a.hasCondition("fatigued")?.conditionValue ?? 0, mounted: !!a.system.status.mount?.mounted, fate: a.system.status.fate?.value ?? null } : null; }, id);
const force = (rolls) => ev(`MalusTests.ask("force", ${J(rolls)})`, 15000).catch((e) => String(e.message));
const turnTo = (id) => inPage(async (id) => { const c = game.combats.find((c) => c.getFlag("world", "flyingTest")), i = c.turns.findIndex((x) => x.tokenId === id); if (i < 0) return "no line"; await c.update({ turn: i }); await window.__fl.sleep(2500); return c.combatant?.name; }, id);
const nextRound = () => inPage(async () => { const c = game.combats.find((c) => c.getFlag("world", "flyingTest")); await c.nextRound(); await window.__fl.sleep(3500); return c.round; });
const fightOver = () => inPage(async () => { for (const c of [...game.combats].filter((c) => c.getFlag("world", "flyingTest"))) await c.delete(); await window.__fl.sleep(1500); return true; });
// a creature of the books as an NPC's unlinked token
const npc = ({ sheet, name, c, r, e = 0, hurt = 0, hidden = false }) => inPage(async ({ sheet, name, c, r, e, hurt, hidden }) => {
  const fl = window.__fl, s = fl.scene();
  let hit = null;
  for (const p of game.packs.filter((p) => p.documentName === "Actor" && /^wfrp4e-(core|zoo|up-in-arms)/.test(p.collection))) { const x = [...await p.getIndex()].find((x) => x.name.toLowerCase() === sheet.toLowerCase()); if (x) { hit = await p.getDocument(x._id); break; } }
  if (!hit) return { error: `no "${sheet}"` };
  const d = hit.toObject(); delete d._id;
  Object.assign(d, { name, folder: game.folders.find((f) => f.type === "Actor" && f.name === "Sandbox")?.id ?? null, ownership: { default: 0 }, flags: { ...(d.flags ?? {}), world: { sandbox: true, flyingTest: true } } });
  d.prototypeToken = { ...(d.prototypeToken ?? {}), name, actorLink: false, disposition: -1 };
  const a = await Actor.create(d, { skipItems: true, skipSpecialisationChoice: true });
  const [t] = await s.createEmbeddedDocuments("Token", [{ ...(await a.getTokenDocument({ ...fl.px(s, c, r), hidden, elevation: e }, { parent: s })).toObject(), flags: { world: { flyingTest: true } } }]);
  if (hurt) await t.actor.update({ "system.status.wounds.value": t.actor.system.status.wounds.max - hurt });
  await fl.sleep(1000);
  return { actor: a.id, token: t.id, name, wounds: t.actor.system.status.wounds.value, size: t.actor.system.details.size?.value };
}, { sheet, name, c, r, e, hurt, hidden });
const addToFight = (id) => inPage(async (id) => { const c = game.combats.find((c) => c.getFlag("world", "flyingTest")), t = window.__fl.tok(id); await c.createEmbeddedDocuments("Combatant", [{ tokenId: id, sceneId: t.parent.id, actorId: t.actorId, initiative: 20 }]); await window.__fl.sleep(1000); return c.combatants.size; }, id);
const indoors = (on) => inPage(async (on) => { await window.__fl.scene().setFlag("world", "sceneMaker", { ...(window.__fl.scene().getFlag("world", "sceneMaker") ?? {}), indoor: on }); await window.__fl.sleep(1500); return true; }, on);

// ---------- the player's hands ----------
const whispers = (re) => W.run((src) => { const re = new RegExp(src, "i"); return [...game.messages.contents].slice(-25).reverse().map((m) => String(m.content ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).find((x) => re.test(x)) ?? null; }, re.source);
// the same words may stand in the chat from a part before: how many there are now tells a new one
const countOf = (re) => W.run((src) => { const re = new RegExp(src, "i"); return game.messages.contents.filter((m) => re.test(String(m.content ?? ""))).length; }, re.source);
const newWhisper = async (n, re) => waitFor(async () => ((await countOf(re)) > n ? whispers(re) : null), 20000, 1000);
// a fall that kills the Pegasus is for good (mount.js: marked dead, its rider's link cleared): a part that needs one gets another
let foals = 0;
const alive = async () => {
  if (!(await inPage((id) => !!game.actors.get(id)?.getFlag("world", "malusMount")?.dead, mount.id))) return;
  await inPage(async ({ id, name }) => {
    for (const t of window.__fl.scene().tokens.filter((t) => t.actorId === id)) await t.update({ name, hidden: true });
    await game.actors.get(id).update({ name });
    await window.__fl.sleep(1000); return true;
  }, { id: mount.id, name: `zz Old Snow ${++foals}` });
  const r = await doLine(`> Do: steed ${pc.name}, Pegasus, "${SNOW}", another foal for the test`), [s] = await made([SNOW]);
  if (!s?.token) throw new Error(`no new Pegasus: ${r}`);
  mount = { id: s.id, token: s.token };
  info("the Pegasus died of its fall: another is the copy's now");
};
const ride = async () => { await alive(); await whole(both()); const f = await facts(pc.token); if (!f.mounted) { await fresh({ tokens: both(), c: 5, r: 20, e: 0 }); info(`Mount: ${await press(W, pc.id, "mount", mount.id)}`); await waitFor(async () => (await facts(pc.token)).mounted, 10000); } };
// the test's fight, shown in the player's window: Foundry keeps a token's path, and so its yards, only for the fight a window shows
const begun = async (tokens) => {
  const id = await startFight(tokens), shown = async () => W.run(() => game.combat?.id ?? null);
  if (!(await waitFor(async () => (await shown()) === id, 10000))) fail("the player's window shows another fight than the test's: no yards are counted there", { id, shown: await shown() });
};
const fly = (yards) => press(W, pc.id, "flyup", mount.token, String(yards));

// ---------- the parts ----------
// 5. one of your own
async function steed() {
  const r = await doLine(`> Do: steed ${pc.name}, Pegasus, "${SNOW}", a foal reared for the test`);
  check(/^ok: .+ is theirs: "zz Snow" was made from the Core Rulebook sheet, Trained \(Broken, Mount\), owned by their player.+How it came: a foal reared for the test/.test(r), "5. steed: a Pegasus from its Core sheet is the copy's", r);
  const [s] = await made([SNOW]);
  check(!!s && s.owner === pc.id && s.players.includes(pc.player) && s.traits.filter((t) => /^trained/i.test(t)).length === 1 && /broken/i.test(s.traits.join()) && /mount/i.test(s.traits.join()) && !/\bwar\b/i.test(s.traits.join()), "5. its sheet: theirs, their player its Owner, Trained (Broken, Mount), one trait", s);
  check(!!s?.token && Math.abs((await at(s.token)).c - (await at(pc.token)).c) <= 3, "5. it stands beside them on the map", s?.token ? [await at(s.token), await at(pc.token)] : null);
  check(!!(await waitFor(() => whispers(/zz Snow is yours/), 10000)), "5. its player is told, privately");
  mount = s ? { id: s.id, token: s.token } : null;
  if (ONLY && ONLY !== "steed") return;
  // the Imperial Zoo's sheets count for this line, and undo takes the newest back
  const z = await doLine(`> Do: steed ${pc.name}, Great Eagle, "zz Aquila", war, an egg hatched for the test`);
  check(/^ok: .+ was made from the Imperial Zoo sheet, Trained \(Broken, Mount, War\)/.test(z), "5. steed: a Great Eagle from the Imperial Zoo, trained for war", z);
  info(`5. its sheet: ${J(await made(["zz Aquila"]))}`);
  const u = await doLine(`> Do: steed undo ${pc.name}`);
  check(/^ok: zz Aquila is no longer/.test(u) && !(await made(["zz Aquila"])).length, "5. steed undo bins the newest, the Pegasus stays", { u, left: (await made([SNOW])).length });
  // that very creature, off the map: its Wounds kept, and its token back again when undone
  const beak = await npc({ sheet: "Griffon", name: "zz Old Beak", c: 12, r: 24, hurt: 7 });
  const b = await doLine(`> Do: steed ${pc.name}, zz Old Beak, "zz Beak", won over for the test`);
  const [own] = await made(["zz Beak"]);
  check(/^ok: .+ was made from zz Old Beak on the map, its Wounds and Conditions kept/.test(b) && own?.wounds === beak.wounds, "5. steed from a token: that very Griffon, its lost Wounds kept", { b, beak, own });
  const gone = await at(beak.token), here = own?.token ? await at(own.token) : null;
  check(gone?.hidden && !!here && here.c === 12 && here.r === 24, "5. the creature's own token is put away and the copy's stands in its place", { gone, here });
  const ub = await doLine(`> Do: steed undo ${pc.name}`);
  check(/^ok: /.test(ub) && !(await at(beak.token)).hidden, "5. undone: the creature stands on its map again", { ub, token: await at(beak.token) });
  const no = await doLine(`> Do: steed ${pc.name}, Giant Rat, for the test`), none = await doLine(`> Do: steed ${pc.name}, Cloud Whale of Nowhere, for the test`);
  check(/^refused: .+ smaller than/.test(no), "5. a small beast is refused", no);
  check(/^refused: no owned book/.test(none), "5. a creature no owned book has is refused", none);
}

// 1. speed
async function speed() {
  await ride();
  await begun([pc.token]);
  const go = async (what, { e = 0, sq, c = 3, r = 20, keep = false, ...more }, ok) => {
    if (!keep) await fresh({ tokens: both(), c, r, e });
    const d = await drag(W, more.who ?? pc.token, sq, 0, more), p = await pair();
    check(ok(d, p), `1. ${what}`, { asked: d.asked, went: d.went, refused: d.refused, threw: d.threw, pair: [[p.r.c, p.r.r, p.r.e], [p.m.c, p.m.r, p.m.e]] });
    return d;
  };
  const together = (p) => p.r.c === p.m.c && p.r.r === p.m.r && p.r.e === p.m.e, all = (d, p) => d.went === d.asked && !d.refused && together(p), none = (d) => d.went === 0 && /too far/.test(d.refused ?? "");
  await go("on the ground a Pegasus goes its Run of 48 yards", { sq: 24 }, all);
  await go("and no further", { sq: 25 }, none);
  const said = await fly(10);
  check(/takes to the air/.test(said) && /fall is 1d10 \+ 30/.test(said), "1. Fly says what a fall from there does", said);
  check((await pair()).m.e === 10 && (await pair()).r.e === 10, "1. both are 10 yards up", await pair());
  const st = await W.run((id) => MalusMoveLimit.state(game.scenes.active.tokens.get(id)), pc.token);
  check(st.limit === 100 && st.spent === 0, "1. going up cost no yards, and its move is its Flight of 100", st);
  await go("in the air it goes its Flight of 100 yards", { e: 10, sq: 50 }, all);
  await go("and no further", { e: 10, sq: 51 }, none);
  await go("the mount's own token dragged: the same 100 yards", { e: 10, sq: 50, who: mount.token }, all);
  // half its Run on the ground, then the air: half its Flight is left
  await go("half its Run on the ground", { sq: 12 }, all);
  await fly(10);
  await go("then up: not past half its Flight", { sq: 26, keep: true }, none);
  await go("half its Flight is left", { sq: 25, keep: true }, all);
  // over things
  await go("on the ground a wall stops it", { c: 17, r: 5, sq: 6 }, (d) => d.went < 12);
  await go("in the air outdoors it goes over the wall", { c: 17, r: 5, e: 10, sq: 6 }, all);
  await go("by the arrow keys too", { c: 19, r: 5, e: 10, sq: 1, method: "keyboard" }, (d, p) => all(d, p));
  await indoors(true);
  await go("indoors a wall stops it in the air too", { c: 17, r: 5, e: 10, sq: 6 }, (d) => d.went < 12);
  await indoors(false);
  // an NPC's charge by air
  await fresh({ tokens: both(), c: 30, r: 20, e: 0 });
  const g = await npc({ sheet: "Griffon", name: "zz Griffon", c: 5, r: 20, e: 20 });
  await addToFight(g.token); info(`1. the turn: ${await turnTo(g.token)}`);
  const ch = await doLine(`> Move: zz Griffon to ${pc.name}, charge`);
  const after = await waitFor(async () => { const t = await at(g.token); return t.e === 0 && t.c > 20 ? t : null; }, 25000) ?? await at(g.token);
  check(after.e === 0 && Math.abs(after.c - 30) <= 4 && Math.abs(after.r - 20) <= 4, "1. a Griffon 20 yards up charges by air and lands beside its foe, 50 yards off", { ch, after });
  check(/Charge: \+1 Advantage/.test(ch), "1. the Charge is told with its Advantage", ch);
  info(`1. ${ch}`);
  // the same with somebody on its back, by the rider's name
  const k = await npc({ sheet: "Goblin", name: "zz Rider", c: after.c, r: after.r - 1 });
  await addToFight(k.token); info(`1. ${await doLine("> Do: mount zz Rider on zz Griffon")}`); await nextRound(); await turnTo(k.token);
  const rose = await doLine("> Move: zz Rider to here, 10 yards up"), high = [await at(k.token), await at(g.token)];
  check(/its rider with it/.test(rose) && high.every((t) => t.e === 10), "1. a mounted NPC goes up with its mount, by the rider's name", { rose, high });
  await fresh({ tokens: [k.token, g.token], c: 5, r: 20, e: 10 });
  const rode = await doLine(`> Move: zz Rider to ${pc.name}, charge`);
  const near = await waitFor(async () => { const t = [await at(k.token), await at(g.token)]; return t.every((x) => x.e === 0 && x.c > 20) ? t : null; }, 25000) ?? [await at(k.token), await at(g.token)];
  check(near.every((t) => t.e === 0 && Math.abs(t.c - 30) <= 4), "1. and the pair charges by air and lands", { rode, near });
  await fightOver();
}

// 2. falls
async function falls() {
  await ride(); await begun([pc.token]);
  await fresh({ tokens: both(), c: 8, r: 20, e: 0 }); await fly(30);
  const w0 = await facts(pc.token), m0 = await facts(mount.token);
  const sound = await doLine(`> Do: falls ${SNOW}, all the way`), lifted = await doLine(`> Move: ${SNOW} to here, land`);
  check(/^refused: .+ can still fly/.test(sound) && /^(?:refused|failed): .*player's own hand/.test(lifted) && (await pair()).m.e === 30, "2. no line of the DM's brings a sound mount down under its player", { sound, lifted });
  let d = await digest();
  await cond(mount.token, "unconscious");
  const l = await newLine(d, /cannot fly: /), p = await pair();
  check(!!l && /30 yards up/.test(l) && /How far it falls is yours/.test(l), "2. the mount drops: the DM is told who, how high and why, and asked how far", l);
  check(p.m.e === 30 && p.r.e === 30, "2. nothing has fallen before the DM's line", p);
  const land = await press(W, pc.id, "flydown", mount.token);
  check(/how far it falls is the DM's to say/.test(land) && (await pair()).m.e === 30, "2. Land does not save a mount that cannot fly", land);
  const part = await doLine(`> Do: falls ${SNOW}, 10 yards`), p2 = await pair(), m1 = await facts(mount.token);
  check(/^ok: .+ fell 10 yards, .+ with it: 20 yards up now\. No harm yet/.test(part) && p2.m.e === 20 && p2.r.e === 20 && m1.wounds === m0.wounds, "2. part of the way: both 20 yards up, nobody hurt", { part, p2, m1 });
  let n = await countOf(/is falling 30 yards/);
  const down = await doLine(`> Do: falls ${SNOW}, all the way`), p3 = await pair(), w1 = await facts(pc.token), m2 = await facts(mount.token);
  check(/^ok: .+ fell 20 yards to the ground \(30 yards in all\)/.test(down) && p3.m.e === 0 && p3.r.e === 0, "2. all the way: both tokens are on the ground", { down, p3 });
  check(m2.wounds < m0.wounds || m2.dead, "2. the mount's fall was rolled by code", { m0, m2 });
  check(w1.wounds === w0.wounds && !w1.mounted && /Their player chooses, never you/.test(down), "2. the copy's fall waits for its player: not a Wound yet", { w0, w1, down });
  check(!!(await newWhisper(n, /is falling 30 yards/)), "2. the player is asked for the whole fall, privately: the fall, or a Fate point");
  info(`2. ${down}`);
  const fate = await doLine(`> Do: fate ${pc.name}, missed`);
  info(`2. the DM's Fate line: ${fate}; ${J(await facts(pc.token))}`);
  check(/^ok/.test(fate), "2. a Fate point and the fall misses", fate);
  await fightOver();
  // out of the saddle, the mount still flying
  await ride(); await begun([pc.token]); await fresh({ tokens: both(), c: 8, r: 20, e: 0 }); await fly(30);
  d = await digest(); n = await countOf(/is falling 30 yards/);
  await cond(pc.token, "prone");
  const t = await newLine(d, / falls from .+30 yards up/), p4 = await pair(), w2 = await facts(pc.token);
  check(!!t && /still in the air, riderless/.test(t), "2. thrown 30 yards up: the DM is told the whole height", t);
  check(p4.r.e === 0 && p4.m.e === 30 && !w2.mounted, "2. the rider's token is on the ground, the mount still up", p4);
  check(!!(await newWhisper(n, /is falling 30 yards/)), "2. and their player is asked");
  await fresh({ tokens: [mount.token], c: 8, r: 20, e: 0 });
  // no Move at the start of its Turn
  await fightOver(); await ride(); await begun([pc.token]); await fresh({ tokens: both(), c: 8, r: 20, e: 0 }); await fly(12);
  await cond(mount.token, "entangled");
  d = await digest(); await nextRound();
  const e = await newLine(d, /cannot fly: /, 20000);
  check(!!e && /12 yards up/.test(e), "2. Entangled as the Turn starts: it cannot fly, the DM is told", e ?? (await digest()).slice(-5));
  const low = await doLine(`> Do: falls ${SNOW}, all the way`); info(`2. ${low}`);
  const grounded = await doLine(`> Do: falls ${SNOW}, all the way`);
  check(/^refused: .+ is on the ground/.test(grounded), "2. on the ground there is nothing to fall from", grounded);
  await fightOver();
}

// 3. a mount that panics up there
async function bolt() {
  await ride(); await begun([pc.token]);
  const foe = await npc({ sheet: "Goblin", name: "zz Goblin", c: 24, r: 5 });
  await addToFight(foe.token);
  await fresh({ tokens: both(), c: 22, r: 5, e: 0 }); await fly(20);
  await turnTo(foe.token); await cond(mount.token, "broken", 5);
  await force([99]);
  let d = await digest();
  await turnTo(pc.token);
  check(!!(await newLine(d, /is Broken \d+ under /)), "3. a Broken Pegasus 20 yards up: its Cool is rolled on its rider's Turn", (await digest()).slice(-4));
  // Jump off up there asks twice; not jumped here
  const j1 = await W.run(async ({ pc, id }) => MalusMount.press(game.actors.get(pc), "jump", { animal: id }), { pc: pc.id, id: mount.id });
  check(/press jump off again/i.test(j1) && /1d10 \+ 60/.test(j1) && (await facts(pc.token)).mounted, "3. Jump off up there says the fall first, and nobody has jumped", j1);
  info(`3. Calm: ${await press(W, pc.id, "calm", mount.id)}`);
  const owed = await W.owes(pc.id, "mountCalm");
  info(`3. the Calm test: ${J(owed)}`);
  await W.rollOwed(pc.id, "mountCalm", { roll: 99 });
  d = await digest();
  const ran = await waitFor(async () => { const t = await at(mount.token); return t.c < 15 ? t : null; }, 45000);
  await sleep(3000);
  const q = await pair(), yards = Math.hypot(q.m.c - 22, q.m.r - 5) * 2;
  check(!!ran && yards > 30 && q.m.e === 20, "3. it bolts through the air at its height, over the wall, away from the goblin", { from: [22, 5], now: q.m, yards });
  check(q.r.c === q.m.c && q.r.r === q.m.r && q.r.e === 20 && (await facts(pc.token)).mounted, "3. its rider with it", q);
  info(`3. the line: ${(await digest()).filter((x) => /bolted/.test(x)).at(-1) ?? "none in the digest"}`);
  // Calm stops it
  await uncond(mount.token, "broken"); await fresh({ tokens: both(), c: 22, r: 5, e: 20 });
  await nextRound();                                  // one try to calm it a Turn
  await turnTo(foe.token); await cond(mount.token, "broken", 1); await force([99]); await turnTo(pc.token); await sleep(3000);
  info(`3. Calm again: ${await press(W, pc.id, "calm", mount.id)}`);
  await W.rollOwed(pc.id, "mountCalm", { roll: 2 }); await sleep(6000);
  await turnTo(foe.token); await sleep(4000);
  const c = await pair();
  check((await facts(mount.token)).broken === 0 && c.m.c === 22, "3. a passed Calm: Broken no more, and it stays where it is", { now: c.m, ...(await facts(mount.token)) });
  await fightOver();
}

// 4. the Flight spell
async function spell() {
  if (mount) { await whole(both()); if ((await facts(pc.token)).mounted) { await fresh({ tokens: both(), c: 8, r: 20, e: 0 }); info(`Dismount: ${await press(W, pc.id, "dismount", mount.id)}`); } }
  await whole([pc.token]); await begun([pc.token]);
  await fresh({ tokens: [pc.token], c: 5, r: 24, e: 0 });
  const given = await inPage(async (id) => {
    const a = game.actors.get(id), e = (await fromUuid("Compendium.wfrp4e-core.items.Item.9wmmln3DunIqGXM2")).effects.contents[0], data = e.convertToApplied();
    foundry.utils.mergeObject(data, { duration: { value: 2, units: "rounds" } });
    await CONFIG.ActiveEffect.documentClass.create([data], { parent: a });
    await window.__fl.sleep(3000);
    const t = a.items.find((i) => /^flight/i.test(i.name)), m = a.effects.find((e) => /flight/i.test(e.name));
    return { trait: t ? `${t.name} (${t.system.specification?.value})` : null, ag: a.system.characteristics.ag.value, remaining: m?.duration?.remaining ?? null, units: m?.duration?.units ?? null };
  }, pc.id, 60000);
  info(`4. the Flight spell on the copy for 2 Rounds: ${J(given)}`);
  const ops = await waitFor(() => W.run((id) => { const l = MalusSky.buttonsFor(game.actors.get(id), game.scenes.active) ?? []; const ops = [...l].map((b) => b.op); return ops.includes("flyup") ? ops : null; }, pc.id), 10000);
  check(!!ops, "4. the copy's panel offers Fly, riding nothing", ops);
  const up = await press(W, pc.id, "flyup", pc.token, "12");
  check((await at(pc.token)).e === 12 && /1d10 \+ 36/.test(up), "4. Fly: 12 yards up, and the fall from there told", { up, at: await at(pc.token) });
  const st = await W.run((id) => MalusMoveLimit.state(game.scenes.active.tokens.get(id)), pc.token);
  check(st.limit === Number(given.ag), "4. their move in the air is the spell's Flight (Agility)", { st, ag: given.ag });
  const sq = Math.floor(given.ag / 2), m = await drag(W, pc.token, sq, 0), m2 = await drag(W, pc.token, 2, 0);
  check(m.went === sq * 2 && m2.went === 0, "4. they fly that far and no further", { m, m2 });
  info(`4. Height: ${await press(W, pc.id, "flyheight", pc.token, "8")}`);
  check((await at(pc.token)).e === 8, "4. Height: 8 yards up", await at(pc.token));
  const d = await digest(), n = await countOf(/Flight ends within a Round/);
  await nextRound();
  check(!!(await newLine(d, /'s Flight ends within a Round/, 20000)), "4. a Round before it ends the DM is told");
  check(!!(await newWhisper(n, /Flight ends within a Round/)), "4. and the player");
  const d2 = await digest();
  await nextRound();
  const gone = await newLine(d2, /cannot fly: /, 30000);
  check(!!gone && /8 yards up/.test(gone) && (await at(pc.token)).e === 8, "4. ended up there: the DM is asked how far they fall, and nothing has moved", { gone, at: await at(pc.token) });
  const fall = await doLine(`> Do: falls ${pc.name}, all the way`);
  check(/Their player chooses, never you/.test(fall) && (await at(pc.token)).e === 0, "4. the fall waits for the player", fall);
  await fightOver();
}

// 6. a journey
async function journey() {
  const go = (args) => inPage(async (args) => String(await game.macros.getName("DM Helper").execute({ args })), { action: "travel", space: "sandbox", ...args }, 120000);
  await alive(); await whole(both());
  const plan = await go({ miles: 80, by: SNOW, actors: [pc.name] });
  check(/80 miles in a straight line/.test(plan) && /8 miles an hour/.test(plan) && /48 miles a day/.test(plan) && /2 days/.test(plan), "6. 80 straight miles by Pegasus: 8 miles an hour, 48 a day, two days", plan);
  info(`6. ${plan}`);
  // (nobody named: only those whose players are logged in, and here that is the rider alone)
  const other = await inPage((id) => game.actors.find((a) => a.type === "character" && a.getFlag("world", "tutorialCopy") && !a.getFlag("world", "buildBin") && a.id !== id)?.name, pc.id);
  const all = await go({ miles: 80, by: SNOW, actors: [pc.name, other] });
  check(/no flying mount/.test(all) && /actors/.test(all), "6. the others have no flying mount: only those who do fly", all);
  const long = await go({ miles: 80, by: SNOW, actors: [pc.name], hours: 8 });
  check(/8 hours flown today: 64 miles/.test(long) && /2 hours pushed past 6/.test(long), "6. eight hours in a day: 64 miles, two of them pushed", long);
  const f = await facts(mount.token);
  info(`6. ${long}`);
  check(f.fatigued >= 1, "6. the pushed hours told on the mount", f);
  await whole(both());
}

try {
  await W.open(pc.player);
  info(`${pc.player}'s window is in`);
  await fresh({ tokens: [pc.token], c: 5, r: 20, e: 0 });
  const PARTS = { steed, speed, falls, bolt, spell, journey };
  if (!want("steed")) await steed();                 // every part needs the Pegasus
  for (const [k, part] of Object.entries(PARTS)) {
    if (!want(k)) continue;
    info(`---------- ${k}`);
    try { await part(); } catch (e) { fail(`the ${k} part stopped`, String(e?.stack ?? e).slice(0, 500)); await fightOver().catch(() => null); await force([]); }
  }
} catch (e) { fail("the run stopped", String(e?.stack ?? e).slice(0, 600)); }
finally {
  await force([]);
  await fightOver().catch(() => null);
  await made([SNOW, "zz Aquila", "zz Beak"]).catch(() => null);
  await W.close();
  await end(T, RESET);
}
info("then the tests of what it touched: test-mounts.mjs, test-mounted-fights.mjs, test-skycraft.mjs, test-summon-steeds (see the brief), and the Sandbox check");
finish();
