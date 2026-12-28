// Routine blows told by code (#88, brief project-files/briefs/blows-by-code.md): the PC step's scripted
// fight. In the sandbox, no player in the game: one sandbox copy a player owns against a Core "Human" cast as "Test
// Bandit", the dice set, the bridge's own test switch on (POST /blows: "code", with its mute, so what the fight engine
// sends for the holder is kept for this test and no model takes a turn). It checks what code tells and what it leaves
// to the holder, the "Told" block, runs, and the switch on "dm". Build 2 (--only sheet): an attack rolled from the
// sheet at no target is kept as the attack on the one foe it could be at (a second Human, "Test Thug", for two foes).
//   node dm-kit/build-test/blows/test-blows.mjs [--only hit,miss,told,special,button,run,stop,short,dm,sheet] [--keep]
// Run from the clone's top folder. --keep leaves the Bandit and the fight for a look; the next run takes them over.
import fs from "node:fs";
import path from "node:path";
import { F, FOE, sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart } from "../fight-engine/fight-lib.mjs";
import { get, post, state, PANEL, USAGE } from "../fresh-conversation/lib.mjs";

const MODE = "tutorial";
const KEEP = process.argv.includes("--keep");
const onlyArg = (() => { const i = process.argv.indexOf("--only"); return i > 0 ? String(process.argv[i + 1] ?? "").split(",").map((s) => s.trim()).filter(Boolean) : null; })();
const want = (name) => !onlyArg || onlyArg.includes(name);
const BLOWS_LOG = path.join(PANEL, "logs", "blows.log");

const LINES = [
  `${FOE} hits: The bandit's cudgel cracks against {pc}'s {part}.`,
  `${FOE} hits: A backhand swing from the bandit lands on {pc}'s {part}.`,
  `${FOE} hits: The bandit drives the cudgel's butt into {pc}'s {part}.`,
  `${FOE} misses: The bandit's cudgel whistles past {pc} and thuds into the dirt.`,
  `${FOE} misses: The bandit swings wide of {pc}, cursing.`,
  `${FOE} misses: The cudgel comes round too slow to find {pc}.`,
  `${FOE} is hit: The bandit grunts as the blow lands on his {part}.`,
  `${FOE} is missed: The bandit twists aside, spitting.`,
].join("\n");

// ---------- the bridge ----------
const blows = async () => (await get("/blows")).modes?.[MODE] ?? {};
const hold = (set, extra = {}) => post("/blows", { mode: MODE, set, seconds: 1800, mute: true, ...extra });
const told = async (since) => (await state(MODE, since)).history.filter((e) => e.role === "dm" && e.desk === "blow");
const tailJson = (file, t0) => {
  try { return fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); }
  catch { return []; }
};
const logSince = (n0) => tailJson(BLOWS_LOG).slice(n0).filter((r) => r.mode === MODE);
const logCount = () => tailJson(BLOWS_LOG).length;
const usageSince = (t0) => tailJson(USAGE).filter((r) => r.mode === MODE && Number(r.t ?? 0) >= t0);

// ---------- 0. the table and the fight ----------
const { prevScene } = await ready();
const before = await campaign();
let bridgeOk = true;
try {
  const r = await hold("code", { clear: true, lines: LINES });
  check(r?.ok === true && r.held === "code", "0. the bridge took the test's switch (POST /blows: code, mute)", r);
} catch (e) { bridgeOk = false; fail("0. the bridge answers POST /blows (restart it since the push?)", e?.message ?? String(e)); }
if (!bridgeOk) finish();
const setup = await setupFight();
if (setup.error) { fail("set-up", setup.error); await post("/blows", { mode: MODE, seconds: 0 }).catch(() => {}); await backToStart(prevScene, { keep: true }); finish(); }
const PC = setup.pc.token.replace(/\s*\(Tutorial\)$/i, "").split(/\s+/)[0];
info(`the fight: ${setup.pc.token} (${setup.pc.weaponName}) against ${setup.foe.name}, on ${setup.hub}`);
{
  const b = await blows();
  check(b.switch === "code" && b.held?.mute === true, "0. GET /blows shows the switch on code, muted for the test", b);
  check(Object.keys(b.lines ?? {}).length === 4 && Object.values(b.lines).reduce((a, n) => a + n, 0) === 8, "0. the set holds the test's eight blow lines, by kind", b.lines);
}

// ---------- the page's side ----------
const targets = () => inPage(({ pc, foe }) => {
  const C = game.actors.get(pc.id), B = fromUuidSync(foe.uuid), w = C.items.get(pc.weapon);
  const best = (a) => Math.max(0, ...MalusFight.defenceOptions(a).map((o) => Number(o.target) || 0));
  const bw = (B.itemTypes?.weapon ?? []).find((x) => x.system?.isMelee && x.system?.isEquipped) ?? (B.itemTypes?.weapon ?? [])[0];
  const adv = (a) => 10 * Number(a.system?.status?.advantage?.value ?? 0);
  return { pcAttack: Number(w.system?.skillToUse?.system?.total?.value ?? C.system.characteristics.ws.value) + adv(C),
    pcDodge: Number((C.itemTypes.skill ?? []).find((x) => x.name === "Dodge")?.system?.total?.value ?? C.system.characteristics.ag.value) + adv(C),
    foeAttack: Number(bw?.system?.skillToUse?.system?.total?.value ?? B.system.characteristics.ws.value) + adv(B),
    foeDefence: best(B) + adv(B) };
}, setup);
const plain = (n) => { n = Math.max(6, Math.min(95, Math.round(n))); return n % 11 === 0 ? (n < 95 ? n + 1 : n - 1) : n; };
const hitRoll = (t) => plain(t - 12);
const missRoll = (t) => plain(t + 8);
const lowDouble = (t) => [88, 77, 66, 55, 44, 33, 22, 11].find((d) => d <= t - 2) ?? 11;
const highDouble = (t) => [11, 22, 33, 44, 55, 66, 77, 88].find((d) => d >= t + 2) ?? 99;

// both at full Wounds (or what the check sets), no Advantage, no Prone, whose turn it is
const fresh = (o = {}) => inPage(async ({ pc, foe, o }) => {
  const C = game.actors.get(pc.id), B = fromUuidSync(foe.uuid);
  for (const a of [C, B]) {
    await a.setAdvantage?.(0);
    for (const k of ["prone", "stunned", "bleeding", "fatigued", "unconscious"]) if (a.hasCondition?.(k)) { try { await a.removeCondition(k); } catch {} }
  }
  await C.update({ "system.status.wounds.value": o.pcWounds ?? C.system.status.wounds.max });
  await B.update({ "system.status.wounds.value": o.foeWounds ?? B.system.status.wounds.max });
  const c = game.combats.find((x) => x.getFlag("world", "fightTest"));
  if (c && o.turn) {
    const i = c.turns.findIndex((cb) => (o.turn === "pc" ? cb.actorId === pc.id : cb.tokenId === foe.token));
    if (i >= 0 && c.turn !== i) await c.update({ turn: i });
  }
  await window.__ft.sleep(500);
  return { pc: { wounds: C.system.status.wounds.value, max: C.system.status.wounds.max }, foe: { wounds: B.system.status.wounds.value, max: B.system.status.wounds.max },
    turn: c?.combatant?.name ?? null };
}, { pc: setup.pc, foe: setup.foe, o });
const whoseTurn = () => inPage(() => game.combats.find((x) => x.getFlag("world", "fightTest"))?.combatant?.name ?? null);
const engineLines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0);

// the PC's player defends with Dodge from the sheet, the die set, once the attack card is on the PC; then takes the
// hit at once. delay: how long the "player" thinks first (ms). -> {hid, rolledAt} or {none}
const defend = (roll, { delay = 0, wait = 60000 } = {}) => inPage(async ({ pc, roll, delay, wait }) => {
  const C = game.actors.get(pc.id), ft = window.__ft;
  let hid = null;
  for (let i = 0; i < wait / 250; i++) {
    hid = C.flags?.oppose?.opposeMessageId;
    const h = hid ? game.messages.get(hid) : null;
    if (h?.type === "handler" && !h.system?.opposedData?.resultMessageId && !(ft.defended ??= new Set()).has(hid)) break;
    hid = null;
    await ft.sleep(250);
  }
  if (!hid) return { none: true };
  ft.defended.add(hid);
  if (delay) await ft.sleep(delay);
  const t = await C.setupSkill("Dodge", { skipDialog: true });
  t.preData.roll = roll;
  const rolledAt = Date.now();
  await t.roll();
  for (let i = 0; i < 80; i++) {
    await ft.sleep(500);
    const st = game.messages.get(hid)?.getFlag("malus-narrator", "fight")?.state ?? null;
    if (st === "pending") { await ft.sleep(1200); try { await MalusFight.choose(hid, "take"); } catch {} }
    if (st === "applied" || st === "miss") break;
  }
  return { hid, rolledAt };
}, { pc: setup.pc, roll, delay, wait }, wait + 90000);

// one attack by the Bandit from its line, the PC's Dodge set. -> what came of it
async function foeAttack(roll, dodge) {
  const since = (await state(MODE)).count, n0 = logCount(), t0 = Date.now() - 300, u0 = Date.now() / 1000 - 1;
  await ev(`MalusFight.ask("force", ${JSON.stringify([{ roll, hitloc: 50 }])})`, 15000);
  const d = defend(dodge);
  const at = await ev(`MalusFight.ask("attack", ${JSON.stringify({ line: `> Attack: ${setup.foe.name} on ${setup.pc.token}`, mode: MODE })})`, 30000);
  if (!at?.ok) { fail("the Bandit's attack was rolled from its line", at); return null; }
  await d;
  return after({ since, n0, t0, u0 });
}
// one attack by the PC, as the gold button rolls it; the Bandit's defence die set
async function pcAttack(roll, defRoll) {
  const since = (await state(MODE)).count, n0 = logCount(), t0 = Date.now() - 300, u0 = Date.now() / 1000 - 1;
  await ev(`MalusFight.ask("force", ${JSON.stringify([{ roll: defRoll }])})`, 15000);
  const a = await inPage(async ({ pc, foe, roll }) => {
    const C = game.actors.get(pc.id), w = C.items.get(pc.weapon);
    const prep = await MalusFight.prepare(C, w, foe.name, { button: true });
    if (prep.why) return { error: prep.why };
    const t = await C.setupWeapon(w, { skipDialog: true, targets: prep.targets, fields: { modifier: prep.modifier ?? 0, rollMode: "publicroll" } });
    t.preData.roll = roll;
    t.preData.hitloc = 50;
    await t.roll();
    return { aid: t.message?.id ?? t.context?.messageId };
  }, { pc: setup.pc, foe: setup.foe, roll });
  if (a.error || !a.aid) { fail("the PC's attack was rolled", a); return null; }
  return after({ since, n0, t0, u0 });
}
// ---------- Build 2: an attack rolled from the sheet ----------
const THUG = "Test Thug";
// the test fight's Engaged record: cleared, then the PC with these tokens (a melee this Round, as the engine notes one)
const engage = (names) => inPage(async ({ pc, names }) => {
  const c = game.combats.find((x) => x.getFlag("world", "fightTest")), hub = window.__ft.hub();
  await c.unsetFlag("world", "malusEngaged");
  const me = hub.tokens.find((t) => t.actorId === pc.id);
  for (const n of names) await MalusNPC.noteMelee(me, hub.tokens.find((t) => t.name === n), c.round, c);
  return MalusNPC.engagedWith(hub.tokens.get(me.id)).map((t) => t.name).sort();
}, { pc: setup.pc, names });
// a second foe beside the copy, cast hidden (no walk-in) as setupFight casts the Bandit, then shown
const castThug = () => inPage(async ({ pc, THUG }) => {
  const ft = window.__ft, hub = ft.hub();
  let tt = hub.tokens.find((t) => t.name === THUG);
  if (!tt) {
    const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Human", as: THUG, at: "centre", hidden: true, side: "hostile" }] } }));
    for (let i = 0; i < 20 && !(tt = hub.tokens.find((t) => t.name === THUG)); i++) await ft.sleep(250);
    if (!tt) return { error: `the Scene Maker put no "${THUG}" on ${hub.name}: ${said}` };
  }
  const ct = hub.tokens.find((t) => t.actorId === pc.id), s = hub.grid?.size ?? 100, px = Math.round(ct.x / s) * s, py = Math.round(ct.y / s) * s;
  const taken = (x, y) => hub.tokens.some((o) => o.id !== tt.id && o.x < x + s && o.x + (o.width ?? 1) * s > x && o.y < y + s && o.y + (o.height ?? 1) * s > y);
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0]]) {
    const x = px + dx * s, y = py + dy * s;
    if (taken(x, y)) continue;
    await ft.place(tt, x, y);
    await ft.sleep(1000);
    if (MalusNPC.inReach(hub.tokens.get(ct.id), hub.tokens.get(tt.id))) { await hub.tokens.get(tt.id).update({ hidden: false }); await ft.sleep(800); return { ok: true }; }
  }
  return { error: `no free square beside ${ct.name} for the ${THUG}` };
}, { pc: setup.pc, THUG });
// one PC attack as a sheet rolls it: no gold button, no offer, no target at the roll (skipTargets: the system opens
// nothing itself); then what panel.js's hook does with it (MalusFight.sheetRoll), targets standing in for the player's
const sheetAttack = (roll, targets = null) => inPage(async ({ pc, roll, targets }) => {
  const C = game.actors.get(pc.id), w = C.items.get(pc.weapon);
  const t = await C.setupWeapon(w, { skipDialog: true, skipTargets: true, fields: { rollMode: "publicroll" } });
  t.preData.roll = roll;
  t.preData.hitloc = 50;
  await t.roll();
  const r = await MalusFight.sheetRoll(t, { targets });
  const m = game.messages.get(t.context.messageId);
  const hids = m?.system?.test?.context?.opposedMessageIds ?? [];
  const h = hids.length ? game.messages.get(hids[0]) : null;
  return { r, aid: m?.id ?? null, hids, attackerOf: h?.system?.opposedData?.attackerMessageId ?? h?.system?.opposedHandler?.data?.attackerMessageId ?? null,
    on: h?.system?.opposedHandler?.target?.name ?? null };
}, { pc: setup.pc, roll, targets });
const mark = async () => ({ since: (await state(MODE)).count, n0: logCount(), t0: Date.now() - 300, u0: Date.now() / 1000 - 1 });

// wait for the engine's result line, then for what the bridge did with it
async function after({ since, n0, t0, u0 }) {
  let res = null;
  for (let i = 0; i < 120 && !res; i++) {
    await sleep(500);
    res = (await engineLines(t0)).find((l) => l.blow || /^\[Fight, from the DM Helper/.test(l.text)) ?? null;
  }
  if (!res) { fail("the engine settled the attack and sent its line", await engineLines(t0)); return null; }
  let entries = [], log = [];
  for (let i = 0; i < 16; i++) {
    await sleep(250);
    entries = await told(since);
    log = logSince(n0);
    if (entries.length || log.some((r) => r.did === "to the holder")) break;
  }
  await sleep(1200);                       // the engine's own follow-up (a foe to act: the holder's line)
  return { res, entries: await told(since), log: logSince(n0), usage: usageSince(u0), muted: (await blows()).muted ?? [], t0, since };
}

// ---------- the checks ----------
async function toldCheck(label, r, { kind, lineRe, factsRe }) {
  if (!r) return;
  const e = r.entries[0];
  check(r.res.blow?.routine === true, `${label}: the engine called it routine`, r.res.blow ?? r.res.text);
  check(r.entries.length === 1, `${label}: code told it to the table, once`, { entries: r.entries.map((x) => x.text), log: r.log, why: r.res.blow?.why });
  if (!e) return;
  const secs = e.t - r.res.at / 1000;
  check(secs <= 2, `${label}: told within 2 seconds of the result (${secs.toFixed(2)} s)`, secs);
  check(lineRe.test(e.text) && !/[{}]/.test(e.text), `${label}: in a ${kind} line from the set, its gaps filled`, e.text);
  check(factsRe ? factsRe.test(e.text) : !/^> /m.test(e.text), `${label}: ${factsRe ? "with the facts in one plain sentence" : "a miss told by its line carries no facts sentence"}`, e.text);
  const kinds = r.usage.map((u) => u.kind);
  check(kinds.includes("blow") && kinds.every((k) => k === "blow"), `${label}: usage.jsonl has a "blow" line and no model turn`, kinds);
  info(`${label}: "${e.text.replace(/\n+/g, " / ")}"`);
}
async function holderCheck(label, r, whyRe, lineRe) {
  if (!r) return;
  check(r.res.blow && r.res.blow.routine === false && whyRe.test(r.res.blow.why), `${label}: the engine says why it is not routine (${r.res.blow?.why})`, r.res.blow ?? r.res.text);
  check(r.entries.length === 0, `${label}: code told nothing`, r.entries.map((x) => x.text));
  check(r.log.some((x) => x.did === "to the holder" && whyRe.test(x.why ?? "")), `${label}: blows.log sends it to the holder, with why`, r.log);
  check(r.muted.some((t) => lineRe.test(t)), `${label}: the holder's line carries it`, r.muted.slice(-2));
}

async function run() {
  let T = await targets();
  info(`targets: ${JSON.stringify(T)}`);

  if (want("hit")) {
    await fresh({ turn: "foe" });
    T = await targets();
    const r = await foeAttack(hitRoll(T.foeAttack), missRoll(T.pcDodge));
    await toldCheck("1. a routine hit on a PC", r, { kind: "hits", lineRe: new RegExp(`\\b${PC}'s (?!\\{)\\w`), factsRe: new RegExp(`^> ${PC}, .+: (?:\\d+ Wounds? lost|no Wounds lost[^,]*), \\d+ left\\.$`, "m") });
  }
  if (want("miss")) {
    await fresh({ turn: "foe" });
    T = await targets();
    const r = await foeAttack(missRoll(T.foeAttack), hitRoll(T.pcDodge));
    await toldCheck("2. a routine miss", r, { kind: "misses", lineRe: new RegExp(`\\b${PC}\\b`), factsRe: null });
  }
  if (want("told")) {
    const b = await blows();
    check(/^\[Told to the table by code, blows:/.test(b.waiting ?? ""), "3. the Told block waits for the holder's next prompt", b.waiting);
    const n = (String(b.waiting ?? "").match(/Result: \[Fight, from the DM Helper/g) ?? []).length;
    check(n === b.told_waiting && n >= 1, `3. with each telling and the engine's full result line (${n})`, b.waiting);
    check(!/Turn sheets/.test(b.waiting ?? ""), "3. and no turn sheets in it", b.waiting);
  }
  if (want("special")) {
    await fresh({ turn: "foe" });
    T = await targets();
    let r = await foeAttack(highDouble(T.foeAttack), hitRoll(T.pcDodge));
    await holderCheck("4a. a Fumble", r, /Fumble|Oops/, /fumbled|Fumble|Oops!/);
    const max = (await fresh({ turn: "foe" })).pc.max, third = Math.max(1, Math.floor(max / 3));
    await fresh({ turn: "foe", pcWounds: Math.min(max, third + 3) });   // room for the hit to leave them above 0 (a hit to 0 is "a Critical Wound", as good a reason)
    T = await targets();
    r = await foeAttack(hitRoll(T.foeAttack), missRoll(T.pcDodge));
    if (r && r.res.blow?.lost === 0) info("4b. the hit cost no Wounds (armour and Toughness took it): a third of the Wounds was not reached");
    else await holderCheck("4b. a PC at a third of their Wounds or less", r, /third|0 Wounds|Critical Wound/, /Wounds \d+ -> \d+/);
    await fresh({ turn: "foe" });
    T = await targets();
    r = await foeAttack(lowDouble(T.foeAttack), missRoll(T.pcDodge));
    await holderCheck("4c. a Critical", r, /Critical/, /Critical/);
    await ev(`MalusFight.ask("closeTests", ${JSON.stringify({ actorUuid: setup.pc.uuid })})`, 15000).catch(() => 0);
  }
  if (want("button")) {
    await fresh({ turn: "pc" });
    T = await targets();
    const r = await pcAttack(hitRoll(T.pcAttack), missRoll(T.foeDefence));
    if (r && r.res.blow && !r.res.blow.hit) info("5. the dice gave no hit (Foundry added a modifier the test did not know)");
    await toldCheck("5. a PC's routine attack from the gold button", r, { kind: "is hit", lineRe: /bandit/i, factsRe: new RegExp(`^> ${FOE}, .+: (?:\\d+ Wounds? lost|no Wounds lost[^.]*)\\.$`, "m") });
    if (r?.entries[0]) {
      check(!/ left\./.test(r.entries[0].text), "5. a foe's Wounds left are never told", r.entries[0].text);
      const turn = await whoseTurn();
      check(turn === setup.foe.name, "5. code moved the tracker on to the Bandit", turn);
      check(r.muted.some((t) => /moved the tracker on/.test(t) && t.includes(`It is ${setup.foe.name}'s turn: play it.`)), "5. and the holder gets its turn for the Bandit, with fresh turn sheets", r.muted.slice(-2));
    }
  }
  if (want("run")) {
    await fresh({ turn: "foe" });
    T = await targets();
    const since = (await state(MODE)).count, t0 = Date.now() - 300, m0 = ((await blows()).muted ?? []).length;
    const atk = `> Attack: ${setup.foe.name} on ${setup.pc.token}, extra`;   // (one foe, so each past its one Action a Round is an extra one: #141)
    await ev(`MalusFight.ask("force", ${JSON.stringify([{ roll: missRoll(T.foeAttack), hitloc: 50 }, { roll: hitRoll(T.foeAttack), hitloc: 50 }, { roll: missRoll(T.foeAttack), hitloc: 50 }])})`, 15000);
    const st0 = await ev(`MalusFight.ask("runState")`, 15000);
    await ev(`MalusFight.ask("run", ${JSON.stringify({ mode: MODE, orders: [{ k: "attack", line: atk }, { k: "attack", line: atk }, { k: "attack", line: atk }, { k: "combat", line: "> Combat: next" }] })})`, 15000);
    // Rule Zero: the first defence is the player's, and the run waits for it (8 s of thinking here)
    const d1p = defend(hitRoll(T.pcDodge), { delay: 8000 });
    await sleep(6000);
    const early = (await engineLines(t0)).filter((l) => l.blow).length;
    const d1 = await d1p;
    check(!d1.none && early === 0, "6. the run waited for the PC's own defence: no result before the player rolled it", { early, d1 });
    await defend(missRoll(T.pcDodge));
    await defend(hitRoll(T.pcDodge));
    let st = null;
    for (let i = 0; i < 60; i++) { await sleep(1000); st = await ev(`MalusFight.ask("runState")`, 15000); if (st.done > st0.done) break; }
    check(st?.done > st0.done && st.last?.told === 3 && st.last?.stopped === false, "6. a run of three attacks played to its end, each told by code", st);
    const es = await told(since);
    check(es.length === 3, "6. three tellings at the table, in order", es.map((e) => e.text));
    if (es.length === 3) {
      const gaps = [es[1].t - es[0].t, es[2].t - es[1].t];
      check(gaps.every((g) => g >= 1.5), `6. with a beat between them (${gaps.map((g) => g.toFixed(1)).join(" s, ")} s)`, gaps);
      check(/misses|wide|past|slow/i.test(es[0].text) && /^> /m.test(es[1].text) && !/^> /m.test(es[2].text), "6. miss, hit, miss as the dice fell", es.map((e) => e.text));
    }
    const turn = await whoseTurn();
    check(turn === setup.pc.token, "6. the run's \"> Combat: next\" came last: it is the PC's turn on the tracker", turn);
    const more = ((await blows()).muted ?? []).slice(m0);
    check(more.length === 0, "6. the run ended on a PC's turn with no turn for the holder", more);
  }
  if (want("stop")) {
    await fresh({ turn: "foe" });
    T = await targets();
    const since = (await state(MODE)).count, m0 = ((await blows()).muted ?? []).length;
    const atk = `> Attack: ${setup.foe.name} on ${setup.pc.token}, extra`;   // (one foe, so each past its one Action a Round is an extra one: #141)
    await ev(`MalusFight.ask("force", ${JSON.stringify([{ roll: missRoll(T.foeAttack), hitloc: 50 }, { roll: lowDouble(T.foeAttack), hitloc: 50 }, { roll: missRoll(T.foeAttack), hitloc: 50 }])})`, 15000);
    const st0 = await ev(`MalusFight.ask("runState")`, 15000);
    await ev(`MalusFight.ask("run", ${JSON.stringify({ mode: MODE, orders: [{ k: "attack", line: atk }, { k: "attack", line: atk }, { k: "attack", line: atk }, { k: "combat", line: "> Combat: next" }] })})`, 15000);
    await defend(hitRoll(T.pcDodge));
    await defend(missRoll(T.pcDodge));
    let st = null;
    for (let i = 0; i < 60; i++) { await sleep(1000); st = await ev(`MalusFight.ask("runState")`, 15000); if (st.done > st0.done) break; }
    check(st?.done > st0.done && st.last?.stopped === true && st.last?.i === 1 && st.last?.told === 1, "7. a run with a Critical second stopped there", st);
    const es = await told(since);
    check(es.length === 1, "7. only the first blow was told by code; the third attack was never rolled", es.map((e) => e.text));
    const more = ((await blows()).muted ?? []).slice(m0), last = more.find((t) => /The run stopped here/.test(t)) ?? "";
    check(/Critical/.test(last) && last.includes(`${atk} | > Combat: next`), "7. the holder's line has the Critical and the lines not played, word for word", more);
    const turn = await whoseTurn();
    check(turn === setup.foe.name, "7. the tracker stayed on the Bandit: its \"> Combat: next\" was dropped", turn);
    await ev(`MalusFight.ask("closeTests", ${JSON.stringify({ actorUuid: setup.pc.uuid })})`, 15000).catch(() => 0);
  }
  if (want("short")) {
    // use the miss lines up, then one more miss: the facts alone, and the next prompt asks for a top-up
    let last = null;
    for (let i = 0; i < 5; i++) {
      const left = (await blows()).lines?.[`${FOE} misses`] ?? 0;
      await fresh({ turn: "foe" });
      T = await targets();
      last = await foeAttack(missRoll(T.foeAttack), hitRoll(T.pcDodge));
      if (!left) break;
    }
    const e = last?.entries?.[0];
    check(e && e.text === `> ${FOE}'s attack on ${PC} misses.`, "8. a used-up kind is told by its facts alone", e?.text ?? last);
    const b = await blows();
    check((b.notice_waiting?.short ?? []).includes(`${FOE} misses`), "8. and the holder's next prompt will ask for more lines of that kind", b.notice_waiting);
    const all = (await state(MODE, 0)).history.filter((x) => x.role === "dm" && x.desk === "blow" && x.t >= started).map((x) => x.text.split("\n")[0]).filter((t) => !t.startsWith("> "));
    check(new Set(all).size === all.length, `8. no line of the set was told twice (${all.length} told)`, all);
  }
  if (want("sheet")) {
    // a. one foe targeted after the roll, none Engaged: the same die becomes the attack on it
    await fresh({ turn: "pc" });
    T = await targets();
    check((await engage([])).length === 0, "12. the Engaged record is clear for the first sheet roll", null);
    let m0 = await mark();
    await ev(`MalusFight.ask("force", ${JSON.stringify([{ roll: missRoll(T.foeDefence) }])})`, 15000);
    const a = await sheetAttack(hitRoll(T.pcAttack), [setup.foe.name]);
    check(a.r?.case === true && a.r.carried === setup.foe.name && a.r.by === "target", "12. a sheet roll with one foe targeted is kept as the attack on it", a);
    check(a.hids.length === 1 && a.attackerOf === a.aid && a.on === setup.foe.name, "12. one attack opened, on the sheet roll's own card: the same die, no second roll", a);
    let res = await after(m0);
    check(!!res?.res?.blow && res.res.blow.attacker?.name && res.res.blow.defender?.name === setup.foe.name, "12. the engine settled it like any attack, with its facts", res?.res ?? null);
    // none targeted and nobody Engaged yet, the Bandit the only foe in reach (#147)
    await fresh({ turn: "pc" });
    T = await targets();
    await engage([]);
    m0 = await mark();
    await ev(`MalusFight.ask("force", ${JSON.stringify([{ roll: missRoll(T.foeDefence) }])})`, 15000);
    const near = await sheetAttack(hitRoll(T.pcAttack));
    check(near.r?.case === true && near.r.carried === setup.foe.name && near.r.by === "beside", "12b. a sheet roll at no target, nobody Engaged: kept as the attack on the only foe in reach", near);
    res = await after(m0);
    check(!!res?.res?.blow, "12b. the engine settled it like any attack", res?.res ?? null);
    // b. none targeted, the Bandit the only foe Engaged
    await fresh({ turn: "pc" });
    T = await targets();
    const e1 = await engage([setup.foe.name]);
    check(e1.length === 1 && e1[0] === setup.foe.name, "13. the PC is Engaged with the Bandit alone", e1);
    m0 = await mark();
    await ev(`MalusFight.ask("force", ${JSON.stringify([{ roll: missRoll(T.foeDefence) }])})`, 15000);
    const b = await sheetAttack(hitRoll(T.pcAttack));
    check(b.r?.case === true && b.r.carried === setup.foe.name && b.r.by === "engaged", "13. a sheet roll at no target is kept as the attack on the only foe Engaged", b);
    check(b.hids.length === 1 && b.attackerOf === b.aid, "13. on the sheet roll's own card: the same die", b);
    res = await after(m0);
    check(!!res?.res?.blow, "13. the engine settled it like any attack", res?.res ?? null);
    // c. two foes Engaged, none targeted: nothing opened, the DM gets the roll with both named
    const th = await castThug();
    if (th.error) fail("14. a second foe beside the copy", th.error);
    else {
      await fresh({ turn: "pc" });
      const e2 = await engage([setup.foe.name, THUG]);
      check(e2.length === 2, "14. the PC is Engaged with the Bandit and the Thug", e2);
      const c = await sheetAttack(hitRoll(T.pcAttack));
      check(c.r?.case === true && !c.r.carried && c.hids.length === 0, "14. two foes Engaged: no attack opened", c);
      check(new RegExp(`Could be meant: (${setup.foe.name} or ${THUG}|${THUG} or ${setup.foe.name}), each Engaged with`).test(c.r?.fact ?? ""), "14. the roll's line names both foes for the DM", c.r?.fact);
      info(`14. the fact: "${c.r?.fact ?? ""}"`);
    }
    // d. off the PC's turn: as before the build
    await fresh({ turn: "foe" });
    await engage([setup.foe.name]);
    const d = await sheetAttack(hitRoll(T.pcAttack));
    check(d.r?.case === false && d.r.why === "not the PC's turn" && d.hids.length === 0, "15. a sheet roll off the PC's turn: unchanged", d);
    await ev(`MalusFight.ask("force", [])`, 15000).catch(() => 0);
  }
  if (want("dm")) {
    await hold("dm");
    await fresh({ turn: "foe" });
    T = await targets();
    const r = await foeAttack(missRoll(T.foeAttack), hitRoll(T.pcDodge));
    if (r) {
      check(r.res.blow?.routine === true && r.entries.length === 0, "9. the switch on dm: a routine miss is not told by code", { blow: r.res.blow, entries: r.entries.map((x) => x.text) });
      check(r.log.some((x) => x.did === "to the holder" && /switch is on dm/.test(x.why ?? "")), "9. blows.log: to the holder, the switch is on dm", r.log);
      check(r.muted.some((t) => /^\[Fight, from the DM Helper/.test(t) && /Miss:/.test(t)), "9. the holder gets the result line as before the build", r.muted.slice(-2));
    }
    await hold("code");
  }
}

const started = Date.now() / 1000 - 2;
try { await run(); } catch (e) { fail("the scripted fight ran to its end", e?.stack ?? e?.message ?? String(e)); }
finally {
  await ev(`MalusFight.ask("force", []).then(() => MalusFight.forceHere([]))`, 15000).catch(() => info("WARNING: the engine may still hold set dice: reload its window (F5)"));
  const r = await post("/blows", { mode: MODE, set: "code", seconds: 1, clear: true, mute: true }).catch(() => null);   // what waited goes: no holder ever sees the test's blows
  await sleep(1200);
  const off = await post("/blows", { mode: MODE, seconds: 0 }).catch((e) => ({ error: e?.message }));
  check(r?.ok && off?.ok === true && off.held === null, "10. the test's switch is lifted and nothing of the test waits for the holder", { r, off });
  const b = await blows().catch(() => ({}));
  check(b.held === null && b.told_waiting === 0, "10. GET /blows: the file's switch again, no telling waiting", b);
}

// ---------- back to the start ----------
await backToStart(prevScene, { keep: KEEP });
if (!KEEP && want("sheet")) {
  const thugs = await inPage((THUG) => window.__ft.hub()?.tokens.filter((t) => t.name === THUG).length ?? 0, THUG);
  check(thugs === 0, `16. the reset took the ${THUG} away`, thugs);
}
const now = await campaign();
const moved = before.filter((x) => { const n = now.find((y) => y.id === x.id); return !n || n.wounds !== x.wounds || n.adv !== x.adv || n.items !== x.items; });
check(!moved.length, "11. the campaign's PCs are untouched (Wounds, Advantage, items as before)", moved.map((x) => x.name));
finish();
